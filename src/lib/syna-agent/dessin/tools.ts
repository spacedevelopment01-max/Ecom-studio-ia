/**
 * LES OUTILS DU SITE DESSINÉ : la façon de faire le site d'un client (23 décembre 2026 : « tous les nouveaux thèmes des clients seront
 * montés grâce aux images et au codage »). Un seul outil, trois temps, une carte de prix à chaque temps : les dessins de son accueil, les
 * dessins de toutes ses autres pages, puis le vrai site. Entre deux temps, il regarde et répond ; un changement ne refait que les dessins
 * concernés. Rien ne part sans sa réponse.
 */
import { z } from "zod";
import { L } from "../../i18n-server";
import { one, run as runSql } from "../../db";
import { enqueue, pendingJob, retryJob } from "../../jobs";
import type { Project } from "../../projects";
import type { AgentTool, CostEstimate, ToolContext, ToolResult } from "../types";
import { project } from "../tools/common";
import { activityGaps, activityPlan } from "../activity";
import { acquisMicro, refusPhotosProduits, refusPreuves, refusRefaireSansAvis, RELANCE_JOURS, RefusInterne, siteAChanger } from "../custom-theme/site-job";
import { rappelCarte } from "../custom-theme/photos-produits";
import { produitsSansPhoto } from "../custom-theme/site-job";
import { clientNotes } from "../custom-theme/site-facts";
import { allSections, loadCustomTheme } from "../custom-theme/theme";
import { jobSpentMicro } from "../budget";
import { acquis, etapeDesAnglesPassee, horsDuChemin, journeyOf, setStep, updateJourney } from "../journey";
import { produitsDEssai, produitsDuDessin } from "./dossier";
import { dessinsQuote, pagesQuote, PHOTOS_ACCUEIL, regardQuote, retoucheQuote, siteCodeQuote } from "./couts";
import { dessinsMontres, ongletDuSite, siteDessine, tempsSuivant, TEMPS, type SiteDessine, type Temps } from "./etat";
import { matiereDuSite } from "./matiere";
import { pagesDuSite } from "./pages";
import { SINA_DESSIN_JOB, type DessinPayload, type DessinPhase } from "./job";
import type { SiteFait } from "./site";

const PHASE: Record<Temps, DessinPhase> = { accueil: "dessins", pages: "pages", site: "site" };
const TEMPS_DE: Record<DessinPhase, Temps> = { dessins: "accueil", pages: "pages", site: "site", regard: "site" };
/** Les images d'essai à créer (studio d'essai seulement, `produitsDessinesALEssai`) : une par produit sans photo ; 0 ailleurs. */
export const imagesDEssaiACreer = (p: Project, conversationId: string | null | undefined) => produitsDEssai(produitsDuDessin(p, conversationId)).length;

/** Le prix de chaque temps, d'après ce qu'il y a vraiment à faire pour LUI. */
export function quoteDuTemps(p: Project, temps: Temps, o: { conversationId?: string | null; s?: SiteDessine | null } = {}): CostEstimate {
  const s = o.s === undefined ? siteDessine(p.id) : o.s;
  if (temps === "accueil") return dessinsQuote();
  const m = matiereDuSite(p);
  if (temps === "pages") return pagesQuote(pagesDuSite(m.metier).dessinees);
  const autres = s?.pages?.liste ?? [], sections = [...(s?.accueil.plan.sections ?? []).filter((x) => x.photo && !x.sienne && !x.retiree).slice(0, PHOTOS_ACCUEIL), ...autres.flatMap((x) => x.sections.filter((y) => y.photo && !y.sienne && !y.retiree))];
  return siteCodeQuote({ pages: autres.length, photos: sections.length, mises: sections.filter((x) => x.produit).length, autresProduits: Math.max(0, m.produits.length - 1), imagesDEssai: imagesDEssaiACreer(p, o.conversationId) });
}
const nombreDeDessins = (s: SiteDessine) => s.accueil.dessins.length + (s.pages?.liste ?? []).reduce((n, x) => n + x.dessins.length, 0);

/**
 * Le dernier temps lancé, s'il s'est arrêté en route (essai réel du 20 novembre 2026, Braise : la machine a redémarré pendant les photos ;
 * SINA a lancé une nouvelle création, qui aurait repayé le plan et les dessins). Sans IA.
 */
export function dessinCoupe(projectId: string): { id: string; payload: DessinPayload; etapes: string[] } | null {
  const j = one<{ id: string; status: string; payload: string; finished_at: number | null; checkpoint: string | null }>("SELECT id, status, payload, finished_at, checkpoint FROM jobs WHERE project_id = ? AND type = ? ORDER BY created_at DESC LIMIT 1", projectId, SINA_DESSIN_JOB);
  if (!j || j.status !== "failed" || !j.finished_at || Date.now() - j.finished_at > RELANCE_JOURS * 86_400_000) return null;
  // Arrêtée EN ROUTE, quelle qu'en soit la cause (coupure, appel interrompu, panne du Studio) : au moins une étape est faite, donc il y a
  // de quoi reprendre.
  const etapes = (() => { try { return Object.keys(JSON.parse(j.checkpoint ?? "{}") ?? {}); } catch { return []; } })();
  if (!etapes.length) return null;
  try { return { id: j.id, payload: JSON.parse(j.payload) as DessinPayload, etapes }; } catch { return null; }
}
/** Ce qui est déjà fait et gardé, dit simplement (pour dire au client où sa création s'est arrêtée). */
export function ouArrete(etapes: string[]): string {
  const a = (re: RegExp) => etapes.some((e) => re.test(e)), faites = [a(/^plan$|^plan-pages/) && "le plan des pages", a(/^juge/) && "sa relecture", a(/^retouche$/) && "ton changement compris", a(/^dessin:/) && "des dessins", a(/^photo:/) && "des photos", a(/^code:home$/) && "le code de l'accueil", a(/^code:(?!home)/) && "le code d'autres pages", a(/^regard:/) && "le regard sur les pages", a(/^corriger:/) && "des corrections"].filter(Boolean) as string[];
  return faites.length ? `déjà fait et gardé : ${faites.join(", ")}` : "rien de gardé";
}
/** Le prix de la reprise : celui du temps, moins ce qui est payé et repris (au moins un cinquième du prix probable). */
export function repriseDessinQuote(full: CostEstimate, acquis: number): CostEstimate {
  const probable = full.probableMicro ?? full.maxMicro, reste = Math.max(Math.round(probable * 0.2), probable - acquis);
  return { probableMicro: reste, maxMicro: Math.max(Math.round(reste * 1.6), full.maxMicro - acquis), label: L("la suite de ton site, là où il s'était arrêté : ce qui était déjà fait est repris sans être repayé", "the rest of your site, from where it stopped") };
}
const pagesDe = (s: SiteDessine | null) => 1 + (s?.pages?.liste.length ?? 0);
/** Son vrai site est posé, mais rien n'avait pu l'afficher pour le regarder avant la livraison : il reste cela à faire, et rien d'autre. */
function resteARegarder(ctx: ToolContext, projectId: string): boolean {
  const j = (() => { try { return journeyOf(ctx.conversationId); } catch { return null; } })();
  return !!j?.siteReviewPending && !!j.site?.dessine && j.steps[6]?.status === "review" && !!siteDessine(projectId)?.site;
}
const quoteDeLaTache = (p: Project, a: DessinPayload, conversationId?: string | null): CostEstimate => { const s = siteDessine(p.id); return a.phase === "regard" ? regardQuote(pagesDe(s)) : a.change && s ? retoucheQuote(nombreDeDessins(s)) : quoteDuTemps(p, TEMPS_DE[a.phase ?? "dessins"], { conversationId, s }); };

/** Son site existe-t-il déjà, écrit pour lui ? Le refaire se dit d'abord : ce qui ne lui plaît pas. */
const siteEcrit = (projectId: string) => { const t = loadCustomTheme(projectId); return !!t && allSections(t).some((x) => x.s.clientTexts); };
/** Ce qui empêche de commencer son site, avant toute carte de prix : mêmes garde-fous que depuis le lot 4. */
function pasEncore(ctx: ToolContext, temps: Temps): string | null {
  const p = project(ctx);
  if (!p.brand?.logo?.assetId) return "Il faut d'abord le logo de la marque (étape de la marque).";
  const s = siteDessine(p.id);
  if (temps === "pages" && !s) return "Ses autres pages se dessinent dans l'allure de son accueil : dessine d'abord l'accueil (temps:\"accueil\"), et attends sa réponse.";
  if (temps === "site" && !s?.pages) return s ? "Les autres pages ne sont pas encore dessinées : temps:\"pages\" d'abord, une fois l'accueil validé par lui." : "Rien n'est encore dessiné : temps:\"accueil\" d'abord.";
  if (temps === "accueil") return refusPreuves(ctx) ?? refusPhotosProduits(ctx) ?? refusRefaireSansAvis({ refaire: true, siteExiste: siteEcrit(p.id), avis: siteAChanger(clientNotes(p.id)) });
  return null;
}
/** Ce que le parcours demande avant le site (l'angle passé, son activité en place) : dit au lancement. */
function etapesAvant(ctx: ToolContext): ToolResult | null {
  const p = project(ctx), j = (() => { try { return journeyOf(ctx.conversationId); } catch { return null; } })();
  if (!j) return null;
  if (!etapeDesAnglesPassee(j)) return { ok: false, summary: L("L'angle doit être choisi avant le site (ou ton choix de ne pas en faire).", "Choose the angle first.") };
  if (!acquis(j, 5)) return { ok: false, summary: L("L'activité (produits ou prestations, coordonnées) doit être validée avant le site.", "Validate the activity first."), hint: "Finis d'abord l'étape de l'activité avec le client." };
  // Un projet qui existait avant elle n'a pas franchi ces étapes : ce dont le site a besoin se vérifie sur le projet lui-même.
  if (horsDuChemin(j) && j.steps[5]?.status !== "done") {
    const manque = [...(p.brand?.name ? [] : ["sa marque (nom, logo, couleurs) : identity.propose, ou brand.save s'il l'a déjà"]), ...activityGaps(activityPlan(p.id, j))];
    if (manque.length) return { ok: false, internal: true, summary: `Avant de dessiner son site, il manque : ${manque.join(" ; ")}. Règle-le avec lui (activity.plan, activity.company, catalogue.create, services.profile), puis relance.` };
  }
  return null;
}

type DessinArgs = { temps?: Temps; consigne?: string; retouches?: string; relancer?: boolean };
/** Le temps visé par l'appel : celui qu'elle dit, sinon la suite logique. */
const vise = (p: Project, a: DessinArgs | undefined): Temps => a?.temps ?? ((s) => (s === "fini" ? "accueil" : s))(tempsSuivant(siteDessine(p.id)));
/** Il demande un changement sur des dessins qu'il a vus (et pas une remarque jointe au vrai site). */
const estUnChangement = (p: Project, a: DessinArgs | undefined): boolean => !!a?.retouches?.trim() && a.temps !== "site" && !!siteDessine(p.id);

/** Ce que SINA dit du téléphone (30 novembre 2026, décision du propriétaire) : un seul écran dessiné, le reste vérifié sur le vrai site. */
export const PHRASE_DU_TELEPHONE = "Sur téléphone, je t'ai dessiné le premier écran pour te montrer l'allure ; tout le reste du téléphone, je le vérifie sur le vrai site, une fois codé.";
export const CONSIGNE_DU_TELEPHONE = `Un seul écran du téléphone est dessiné (le premier, l'en-tête et l'ouverture) : dis-lui en une phrase que le reste du téléphone sera vérifié sur le vrai site, par exemple : « ${PHRASE_DU_TELEPHONE} »`;
const DIT: Record<Temps, { label: () => string; lance: (services: boolean) => string; hint: string }> = {
  accueil: { label: () => L("Les dessins de ton accueil (SINA)", "Your home page drawings"),
    lance: () => L("C'est parti pour les dessins de ton accueil (5 à 8 minutes) : je réfléchis à toute la page, je fais relire chaque fait, puis je la dessine sur ordinateur, avec le premier écran sur téléphone. Je te les montre avant d'aller plus loin.", "Drawing your home page (5 to 8 minutes)."),
    hint: "À la fin, le Studio te joint lui-même ses dessins (site.dessin.voir), affichés au client : sans rappeler l'outil, dis franchement ce qui est réussi et ce qui ne l'est pas, puis demande-lui s'ils lui vont ou ce qu'il veut changer. Rien d'autre ne part sans sa réponse." },
  pages: { label: () => L("Les dessins de toutes tes pages (SINA)", "The drawings of all your pages"),
    lance: () => L("C'est parti pour toutes tes autres pages (6 à 10 minutes) : je les pense ensemble pour qu'elles ne se répètent pas, je fais relire chaque fait, puis je les dessine dans l'allure de ton accueil. Je te les montre avant de coder quoi que ce soit.", "Drawing all your other pages (6 to 10 minutes)."),
    hint: "À la fin, le Studio te joint lui-même ses dessins, page par page : regarde-les, dis franchement ce que tu en penses, puis demande-lui s'ils lui vont ou ce qu'il veut changer. Le vrai site ne part qu'après sa réponse." },
  site: { label: () => L("Ton site : photos, code et contrôles (SINA)", "Your site: photos, code and checks"),
    lance: (services) => L(`Je fais ton vrai site d'après tes dessins (20 à 30 minutes) : je crée les photos, je code chaque page, je la regarde sur téléphone, tablette et ordinateur, et je corrige ce qui ne me plaît pas. Il t'attendra dans ${ongletDuSite(services)}.`, "Building your real site from your drawings (20 to 30 minutes)."),
    hint: "Pendant ce temps, reste disponible et profite de l'attente pour lui demander ce qui manque encore à son site (un prix, un délai, ses horaires, une photo). N'annonce jamais qu'il est prêt avant la fin de la tâche." },
};

export const dessinTool: AgentTool<DessinArgs> = {
  name: "site.dessiner", module: "site", kind: "generate", needsProject: true,
  description: "LA façon de faire son site, en TROIS TEMPS (PAYANT, une carte à chaque temps, rien ne part sans sa réponse). temps:\"accueil\" : son accueil est pensé en entier (8 à 10 sections pour CE métier et CE client), relu par un juge, dessiné (ordinateur en trois morceaux, premier écran du téléphone), et ça S'ARRÊTE. temps:\"pages\", quand il a validé son accueil : toutes ses autres pages sont pensées ensemble, relues, dessinées dans la même allure, et ça s'arrête encore. temps:\"site\", quand il a validé ses pages : photos créées, chaque page codée d'après ses dessins, vérifiée sur téléphone, tablette et ordinateur, corrigée, puis posée dans son onglet Boutique, où il peut tout modifier au clic. Sans temps, la suite logique part. IL VEUT CHANGER QUELQUE CHOSE sur des dessins qu'il a vus : retouches = ses mots, mot pour mot (sans temps:\"site\") ; seuls les dessins concernés sont refaits, sur une petite carte. Une dernière remarque en validant ses pages : temps:\"site\" avec retouches. consigne = ce qu'il veut dès le départ, avec ses mots. relancer:true quand un temps s'est arrêté en route : il reprend là où il en était, ce qui est fait n'est pas repayé. REFAIRE un site déjà fait : demande et note d'abord ce qui ne lui plaît pas, puis temps:\"accueil\". Cet outil ne change ni son logo, ni ses prix, ni ses produits.",
  args: z.object({ temps: z.enum(TEMPS as [Temps, ...Temps[]]).optional(), consigne: z.string().max(1500).optional(), retouches: z.string().max(1500).optional(), relancer: z.boolean().optional() }).strict(),
  estimate: (ctx, a) => {
    const p = project(ctx);
    if (a?.relancer) {
      const c = dessinCoupe(p.id);
      if (!c && resteARegarder(ctx, p.id)) return regardQuote(pagesDe(siteDessine(p.id)));
      if (!c) throw new RefusInterne("Rien d'arrêté en route à relancer (la dernière création a réussi, ou date de plus de sept jours) : lance site.dessiner sans relancer.");
      return repriseDessinQuote(quoteDeLaTache(p, c.payload, ctx.conversationId), acquisMicro(c.id));
    }
    if (estUnChangement(p, a)) return retoucheQuote(nombreDeDessins(siteDessine(p.id)!));
    const temps = vise(p, a), refus = pasEncore(ctx, temps);
    if (refus) throw new RefusInterne(refus);
    return quoteDuTemps(p, temps, { conversationId: ctx.conversationId });
  },
  preview: (ctx, a) => {
    const p = (() => { try { return project(ctx); } catch { return null; } })(), temps = p ? vise(p, a) : "accueil";
    if (a?.relancer && p && !dessinCoupe(p.id) && resteARegarder(ctx, p.id)) return L("La vérification de ton site, page par page, tel qu'il est aujourd'hui. Rien n'est recréé.", "Checking your site, page by page, as it is today. Nothing is rebuilt.");
    if (a?.relancer) return L("Ton site reprend là où il s'était arrêté. Ce qui est déjà fait n'est pas repayé.", "Your site resumes where it stopped. What is done is not paid for again.");
    if (p && estUnChangement(p, a)) return L("Ton changement sur tes dessins : je refais seulement ceux qu'il touche, les autres ne bougent pas.", "Your change to the drawings: only the ones it affects are redrawn.");
    if (temps === "site") return L("Ton vrai site, d'après les dessins que tu as validés : les photos, le code de chaque page, puis la vérification sur téléphone, tablette et ordinateur. Personne ne le voit tant que tu ne le mets pas en ligne.", "Your real site, from the drawings you approved. Nobody sees it until you publish it.");
    if (temps === "pages") return L("Les dessins de toutes tes autres pages, dans l'allure de ton accueil. Je te les montre avant de coder quoi que ce soit.", "The drawings of all your other pages, shown to you before anything is coded.");
    return [L("Les dessins de ton accueil : je réfléchis à toute la page, je fais relire chaque fait, puis je la dessine sur ordinateur, avec le premier écran sur téléphone. Je te les montre avant d'aller plus loin.", "Your home page drawings, shown to you before anything goes further."), p ? rappelCarte(produitsSansPhoto(p.id, p.business)) : ""].filter(Boolean).join(" ");
  },
  run: (ctx, a) => {
    const p = project(ctx);
    if (pendingJob(p.id, SINA_DESSIN_JOB)) return { ok: false, summary: L("Ton site est déjà en cours : attends la fin de ce temps-là.", "Your site is already in progress.") };
    const enCours = () => { try { updateJourney(ctx.conversationId, (x) => { if (x.steps[6]?.status !== "done") setStep(x, 6, "doing"); }); } catch { /* fil sans parcours */ } };
    // Reprise d'une création coupée : la même tâche repart (mêmes étapes, mêmes clés : ce qui est payé est repris tel quel), avec sa consigne
    // d'alors ; seul l'appel coupé en plein milieu est renvoyé, une fois, avec cet accord.
    if (a.relancer) {
      const c = dessinCoupe(p.id);
      if (!c && resteARegarder(ctx, p.id)) {
        const q = regardQuote(pagesDe(siteDessine(p.id))), payload: DessinPayload = { projectId: p.id, userId: ctx.user.id, conversationId: ctx.conversationId, runId: ctx.runId, capMicro: q.maxMicro, studioCapMicro: 0, phase: "regard" };
        const job = enqueue({ userId: ctx.user.id, projectId: p.id, type: SINA_DESSIN_JOB, label: L("La vérification de ton site (SINA)", "Checking your site"), payload, maxAttempts: 2, idempotencyKey: `syna:${ctx.runId}:dessin-regard` });
        return { ok: true, jobs: [job.id], data: {}, summary: L("Je regarde ton site page par page, tel qu'il est aujourd'hui (3 à 6 minutes).", "Looking at your site page by page (3 to 6 minutes)."), hint: "Rien n'est recréé. À la fin, dis-lui franchement ce que tu as vu, corrige ce qui est gratuit (custom.edit, custom.structure), puis demande-lui s'il valide." };
      }
      if (!c) return { ok: false, internal: true, summary: "Rien d'arrêté en route à relancer : lance site.dessiner sans relancer." };
      const q = repriseDessinQuote(quoteDeLaTache(p, c.payload, ctx.conversationId), acquisMicro(c.id));
      const payload: DessinPayload = { ...c.payload, conversationId: ctx.conversationId, runId: ctx.runId, relance: (c.payload.relance ?? 0) + 1, capMicro: jobSpentMicro(c.id) + q.maxMicro };
      runSql("UPDATE jobs SET payload = ? WHERE id = ? AND status = 'failed'", JSON.stringify(payload), c.id);
      retryJob(c.id); enCours();
      return { ok: true, jobs: [c.id], data: {}, summary: L("Ton site reprend là où il s'était arrêté : ce qui était déjà fait est repris sans être repayé. Je reviens quand c'est prêt.", "Your site resumes from where it stopped."),
        hint: `Reprise : ${ouArrete(c.etapes)}. Dis-lui que ce qui était fait est repris sans être repayé. À la fin, le Studio te joint lui-même le résultat : montre-le-lui sans rappeler l'outil${c.payload.phase === "site" ? "" : ", puis attends sa réponse avant toute suite"}.` };
    }
    const avant = etapesAvant(ctx);
    if (avant) return avant;
    // Un changement sur ses dessins : seuls ceux qu'il touche sont refaits, à partir de ce qu'il a vu.
    if (estUnChangement(p, a)) {
      const s = siteDessine(p.id)!, q = retoucheQuote(nombreDeDessins(s));
      const payload: DessinPayload = { projectId: p.id, userId: ctx.user.id, conversationId: ctx.conversationId, runId: ctx.runId, capMicro: q.maxMicro, studioCapMicro: 0, phase: s.pages ? "pages" : "dessins", change: true, retouches: a.retouches!.trim() };
      const job = enqueue({ userId: ctx.user.id, projectId: p.id, type: SINA_DESSIN_JOB, label: L("Ton changement sur tes dessins (SINA)", "Your change to the drawings"), payload, maxAttempts: 2, idempotencyKey: `syna:${ctx.runId}:dessin-change` });
      return { ok: true, jobs: [job.id], data: {}, summary: L("Je reprends tes dessins avec ton changement (2 à 5 minutes). Les autres ne bougent pas. Je te les montre dès que c'est prêt.", "Redrawing with your change (2 to 5 minutes)."),
        hint: "À la fin, le Studio te joint lui-même les dessins à jour : regarde si son changement y est VRAIMENT, tel qu'il l'a demandé, dis-le-lui franchement, puis demande-lui si c'est bon." };
    }
    const temps = vise(p, a), refus = pasEncore(ctx, temps);
    if (refus) return { ok: false, internal: true, summary: refus };
    const q = quoteDuTemps(p, temps, { conversationId: ctx.conversationId }), aChanger = temps === "accueil" && siteEcrit(p.id) ? siteAChanger(clientNotes(p.id)) : null;
    const consigne = [a.consigne?.trim(), aChanger ? `Il refait son site. Ce qui ne lui plaisait pas dans l'actuel (à changer) : « ${aChanger} »` : ""].filter(Boolean).join("\n") || null;
    const payload: DessinPayload = { projectId: p.id, userId: ctx.user.id, conversationId: ctx.conversationId, runId: ctx.runId, capMicro: q.maxMicro, studioCapMicro: 0, phase: PHASE[temps], consigne, retouches: a.retouches?.trim() || null };
    const job = enqueue({ userId: ctx.user.id, projectId: p.id, type: SINA_DESSIN_JOB, label: DIT[temps].label(), payload, maxAttempts: 2, idempotencyKey: `syna:${ctx.runId}:dessin-${temps}` });
    enCours();
    return { ok: true, jobs: [job.id], data: { temps }, summary: DIT[temps].lance(p.business === "services"), hint: DIT[temps].hint };
  },
};

/** Le résultat d'un temps fini, lu dans sa tâche (sinon : l'état du site dessiné). */
function resultatDe(projectId: string, jobId?: string): { etape: "dessins" | "pages" | "site"; change?: boolean; compris?: string; refaits?: string[]; gardees?: string[]; relecture?: { nom: string; defauts: string[] }[]; juge?: { corrections: number; avis: string } } & Partial<Omit<SiteFait, "etape">> | null {
  const row = jobId ? one<{ result: string | null }>("SELECT result FROM jobs WHERE id = ? AND project_id = ? AND type = ?", jobId, projectId, SINA_DESSIN_JOB)
    : one<{ result: string | null }>("SELECT result FROM jobs WHERE project_id = ? AND type = ? AND status = 'done' ORDER BY created_at DESC LIMIT 1", projectId, SINA_DESSIN_JOB);
  try { return row?.result ? JSON.parse(row.result) : null; } catch { return null; }
}
/** Ce que SINA montre au client : ses dessins (ceux du temps qui vient de finir), leurs défauts dits, ce qui a changé. */
export function resultatDessin(projectId: string, jobId?: string) {
  const s = siteDessine(projectId), r = resultatDe(projectId, jobId);
  if (!s || !r) return null;
  if (r.etape === "site") return { etape: "site" as const, resultat: { ...r, etape: "site" } as SiteFait };
  const tout = dessinsMontres(s, r.change ? undefined : r.etape === "pages" ? "pages" : "accueil"), images = r.change ? tout.filter((x) => r.refaits?.includes(x.dessin)) : tout;
  return { etape: r.etape, change: !!r.change, compris: r.compris ?? null, gardees: r.gardees ?? [], images: images.map((x) => ({ href: x.href, label: `${x.label}${x.defauts.length ? L(` — encore à reprendre : ${x.defauts.join(" ; ")}`, ` — still to fix: ${x.defauts.join("; ")}`) : ""}`, appareil: x.appareil, page: x.nom, dessin: x.dessin, defauts: x.defauts })), restes: images.filter((x) => x.defauts.length).map((x) => ({ nom: x.label, defauts: x.defauts })), juge: r.juge ?? null, s };
}

export const dessinVoirTool: AgentTool<{ tache?: string }> = {
  name: "site.dessin.voir", module: "site", kind: "read", needsProject: true,
  description: "Montre au client les derniers dessins de son site (gratuit), page par page, avec ce qui reste à reprendre dessus. Une fois le vrai site fait : où il en est, ce que tu en as pensé en le regardant, ce qui reste à régler (custom.show l'affiche).",
  args: z.object({ tache: z.string().max(40).optional() }).strict(),
  run: (ctx, a) => {
    const p = project(ctx), r = resultatDessin(p.id, a.tache);
    if (!r) return { ok: false, summary: L("Aucun dessin de ton site n'est encore prêt.", "No drawing of your site is ready yet.") };
    if (r.etape === "site") {
      const x = r.resultat, mauvaises = x.pages.filter((y) => y.note != null && y.note < 7);
      return { ok: true, data: { etape: "site", pages: x.pages, regards: x.regards, photos: x.photos, resteARegler: x.reste, pret: x.pret },
        summary: L(`Ton site est fait, d'après tes dessins : ${x.pages.length} pages, ${x.photos.creees + x.photos.dejaLa} photos. Il t'attend dans ${ongletDuSite(p.business === "services")}.`, `Your site is built from your drawings: ${x.pages.length} pages. It is waiting in ${ongletDuSite(p.business === "services")}.`),
        hint: `Montre-le-lui avec custom.show, puis dis franchement ce que tu en penses, page par page si besoin : ce que tu as vu en le regardant est dans regards (une note sur 10 et une phrase).${mauvaises.length ? ` ${mauvaises.map((y) => `« ${y.nom} »`).join(", ")} ${mauvaises.length > 1 ? "ne sont" : "n'est"} pas encore au niveau : dis-le-lui et propose de la reprendre.` : ""}${x.reste.length ? " Ce qui reste à régler (resteARegler) se demande en une fois, simplement : ce sont surtout des informations que lui seul peut donner." : ""} Il peut tout modifier en cliquant dessus dans son onglet, ou te le demander.` };
    }
    const restes = r.restes, quoi = r.etape === "pages" ? "ses pages" : "son accueil", telephone = r.images.some((x) => x.appareil === "telephone");
    const pages = [...new Set(r.images.map((x) => x.page))];
    return { ok: true, data: { etape: r.etape, images: r.images, ...(r.change ? { ceQueTuAsCompris: r.compris, sectionsGardees: r.gardees } : {}), ...(r.etape === "pages" ? { pages: r.s.pages?.liste.map((x) => ({ page: x.nom, idee: x.idee, parties: x.sections.filter((y) => !y.retiree).map((y) => y.nom) })) } : { idee: r.s.accueil.plan.idee, sections: r.s.accueil.plan.sections.filter((x) => !x.retiree).map((x) => x.nom) }), juge: r.juge, encoreAReprendre: restes },
      hint: `${telephone ? `${CONSIGNE_DU_TELEPHONE} ` : ""}${restes.length ? `Le relecteur a refusé ${restes.length === 1 ? "un dessin" : `${restes.length} dessins`}, refait${restes.length === 1 ? "" : "s"} une fois, et ${restes.length === 1 ? "il garde" : "ils gardent"} un défaut : dis-le-lui honnêtement, avec des mots simples (${restes.map((x) => `${x.nom} : ${x.defauts.join(" ; ")}`).join(" / ")}). ` : ""}${r.change ? `Son changement : ${r.compris} Regarde s'il y est VRAIMENT.${r.gardees.length ? ` Tu as gardé ${r.gardees.map((x) => `« ${x} »`).join(", ")}, sinon la page n'aurait plus assez de parties : dis-le-lui.` : ""} ` : ""}Tous les dessins te sont joints : regarde-les toi-même avant d'en parler, et dis franchement ce qui ne va pas (texte illisible, photo qui coupe le sujet, phrase qui promet ce qu'il ne fait pas). Puis demande-lui, en une question, si ${quoi} ${r.etape === "pages" ? "lui vont" : "lui va"} ou ce qu'il veut changer. S'il veut changer quelque chose : site.dessiner avec retouches et ses mots, seuls les dessins concernés sont refaits. S'il est d'accord : site.dessiner avec ${r.etape === "pages" ? "temps:\"site\" (les photos, le code et la vérification)" : "temps:\"pages\" (toutes ses autres pages)"}. Ne dis jamais « maquette » : ce sont les dessins de son site. Un dessin a parfois une faute de lettre : les textes du vrai site viennent du plan relu, pas du dessin.`,
      summary: r.change ? L(`Tes dessins sont à jour : ${r.compris ?? ""} Dis-moi si c'est bon.`, "Your drawings are up to date. Tell me if they work for you.")
        : r.etape === "pages" ? L(`Les dessins de tes autres pages : ${pages.join(", ")}. Rien n'est encore codé : dis-moi si c'est bon, ou ce que tu veux changer, avec tes mots.`, `The drawings of your other pages: ${pages.join(", ")}. Nothing is coded yet: tell me if they work for you, or what to change.`)
          : L(`Les dessins de ton accueil : ${r.s.accueil.plan.sections.filter((x) => !x.retiree).length} sections, sur ordinateur et sur téléphone.${telephone ? ` ${PHRASE_DU_TELEPHONE}` : ""}${restes.length ? ` ${restes.length === 1 ? "Un dessin garde un défaut" : `${restes.length} dessins gardent un défaut`} après une reprise : ${restes.map((x) => x.defauts.join(" ; ")).join(" ; ").replace(/[.\s]+$/, "")}.` : ""} Dis-moi si c'est bon, ou ce que tu veux changer, avec tes mots.`, "Your home page drawings, desktop and phone. Tell me if they work for you, or what to change.") };
  },
};

export const dessinTools: AgentTool[] = [dessinTool, dessinVoirTool];
