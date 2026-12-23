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
import { siteDuClient } from "../custom-theme/site-du-client";
import { ficheValidee, type AjoutDemande } from "./ajout";
import { FICHES_ECRITES, PHOTOS_PAR_FICHE } from "./code";
import { ajoutQuote, ajoutSiteQuote, dessinsQuote, fichesQuote, pagesQuote, PHOTOS_ACCUEIL, regardQuote, retoucheQuote, siteCodeQuote } from "./couts";
import { plat } from "./dossier";
import { ajoutEnAttente, dessinsDuTemps, dessinsMontres, garderSiteDessine, nomDeLAjout, ongletDuSite, pagesVoulues, siteDessine, tempsSuivant, TEMPS, type AjoutDessine, type SiteDessine, type Temps } from "./etat";
import { matiereDuSite } from "./matiere";
import { cleDUnePage, pageEnPlus, pagesDuSite, type PageVoulue } from "./pages";
import { SINA_DESSIN_JOB, type DessinPayload, type DessinPhase } from "./job";
import type { SiteFait } from "./site";

const PHASE: Record<Temps, DessinPhase> = { accueil: "dessins", pages: "pages", site: "site" };
const TEMPS_DE: Record<DessinPhase, Temps> = { dessins: "accueil", pages: "pages", site: "site", regard: "site", ajout: "site" };
/** Les images d'essai à créer (studio d'essai seulement, `produitsDessinesALEssai`) : une par produit sans photo ; 0 ailleurs. */
export const imagesDEssaiACreer = (p: Project, conversationId: string | null | undefined) => produitsDEssai(produitsDuDessin(p, conversationId)).length;

/** Le prix de chaque temps, d'après ce qu'il y a vraiment à faire pour LUI. */
export function quoteDuTemps(p: Project, temps: Temps, o: { conversationId?: string | null; s?: SiteDessine | null; enPlus?: readonly PageVoulue[] } = {}): CostEstimate {
  const s = o.s === undefined ? siteDessine(p.id) : o.s, ajout = temps === "site" ? ajoutEnAttente(s) : null;
  if (temps === "accueil") return dessinsQuote();
  // Son site est construit : seule la page ou la partie qu'il ajoute se construit.
  if (ajout) return ajoutSiteQuote(ajout.page.sections.filter((x) => x.photo && !x.sienne && !x.retiree).length, ajout.genre);
  const m = matiereDuSite(p);
  if (temps === "pages") return pagesQuote([...pagesDuSite(m.metier).dessinees, ...pagesVoulues(s, o.enPlus).map((x) => pageEnPlus(x))]);
  const autres = s?.pages?.liste ?? [], sections = [...(s?.accueil.plan.sections ?? []).filter((x) => x.photo && !x.sienne && !x.retiree).slice(0, PHOTOS_ACCUEIL), ...autres.flatMap((x) => x.sections.filter((y) => y.photo && !y.sienne && !y.retiree))];
  return siteCodeQuote({ pages: autres.length, photos: sections.length, autresProduits: Math.max(0, m.produits.length - 1), imagesDEssai: imagesDEssaiACreer(p, o.conversationId) });
}
const nombreDeDessins = (s: SiteDessine) => s.accueil.dessins.length + (s.pages?.liste ?? []).reduce((n, x) => n + x.dessins.length, 0);
/** Les dessins qu'un changement peut toucher : ceux de son site, ou, une fois son site construit, ceux de ce qu'il ajoute. */
const dessinsQuIlRegarde = (s: SiteDessine) => ajoutEnAttente(s)?.page.dessins.length ?? nombreDeDessins(s);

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
  const a = (re: RegExp) => etapes.some((e) => re.test(e)), faites = [a(/^plan$|^plan-pages/) && "le plan des pages", a(/^plan-ajout/) && "le plan de ce que tu ajoutes", a(/^juge/) && "sa relecture", a(/^retouche$/) && "ton changement compris", a(/^dessin:/) && "des dessins", a(/^photo:/) && "des photos", a(/^code:home$/) && "le code de l'accueil", a(/^code:(?!home)/) && "le code d'autres pages", a(/^regard:/) && "le regard sur les pages", a(/^corriger:/) && "des corrections"].filter(Boolean) as string[];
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
const quoteDeLaTache = (p: Project, a: DessinPayload, conversationId?: string | null): CostEstimate => { const s = siteDessine(p.id); return a.fiches?.length ? fichesQuote(a.fiches.length, a.fiches.length * PHOTOS_PAR_FICHE) : a.phase === "regard" ? regardQuote(pagesDe(s)) : a.change && s ? retoucheQuote(dessinsQuIlRegarde(s)) : a.phase === "ajout" ? ajoutQuote(a.ajout?.genre ?? "page") : quoteDuTemps(p, TEMPS_DE[a.phase ?? "dessins"], { conversationId, s, enPlus: a.enPlus }); };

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

type DessinArgs = { temps?: Temps; consigne?: string; retouches?: string; relancer?: boolean; ajout?: { quoi: string; nom?: string; page?: string; apres?: string }; laisser?: boolean; fiches?: string[] };
/** « page » pour la fiche de tous ses produits à la fois. */
const TOUTES_LES_FICHES = /^(?:toutes (?:les |ses |mes )?)?fiches(?: produits?)?$/;
/** Les pages pratiques, faites par le Studio : rien ne s'y ajoute. */
const SANS_AJOUT = /^(?:cart|compte|legal|404)$/;
/**
 * CE QU'IL VEUT AJOUTER, ET LE CHEMIN QUI VA AVEC (23 décembre 2026), selon où en est son site : pas encore dessiné, sa page viendra avec
 * les autres ; seulement dessiné, une partie est un changement sur ses dessins et une page se dessine à côté d'eux ; déjà construit, elle se
 * dessine puis se construit seule. Sans IA.
 */
type CheminDAjout = { refus: string } | { par: "retouche"; mots: string } | { par: "pages"; enPlus: PageVoulue[] } | { par: "ajout"; ajout: AjoutDemande; page: string };
export function cheminDeLAjout(p: Project, a: NonNullable<DessinArgs["ajout"]>, s: SiteDessine | null = siteDessine(p.id)): CheminDAjout {
  const site = siteDuClient(p.id), quoi = a.quoi.trim();
  if (!s) return { refus: site ? "Son site a été monté avec l'ancienne façon, sans dessins : une page ou une partie s'y ajoute avec custom.structure." : "Rien n'est encore dessiné : son accueil d'abord (temps:\"accueil\"). Dis-lui que cette page viendra avec les autres, et redemande-la à ce moment-là (temps:\"pages\", avec ajout)." };
  const construit = !!s.site && !!site, pages = construit ? site.pages.map((x) => ({ cle: x.key, nom: x.label, suit: !!x.suit && !!x.product })) : [{ cle: "home", nom: "Accueil", suit: false }, ...(s.pages?.liste ?? []).map((x) => ({ cle: x.cle, nom: x.nom, suit: false }))];
  // « Sur toutes mes fiches » : la fiche commune la porte, celles qui sont écrites la reçoivent aussi.
  const toutes = TOUTES_LES_FICHES.test(plat(a.page ?? "")) && pages.some((x) => x.cle === "product"), la = toutes ? pages.find((x) => x.cle === "product")! : a.page ? pages.find((x) => x.cle === a.page || plat(x.nom) === plat(a.page!)) : null, liste = pages.filter((x) => !SANS_AJOUT.test(x.cle) && !x.suit).map((x) => `${x.cle} (${x.nom})`).join(", ");
  if (a.page && !la) return { refus: `La page « ${a.page} » n'existe pas sur son site. Ses pages : ${liste}${pages.some((x) => x.cle === "product") ? " ; fiches (la fiche de tous ses produits)" : ""}. Pour une page neuve, ajout sans page.` };
  if (la && SANS_AJOUT.test(la.cle)) return { refus: `« ${la.nom} » est une page pratique, faite par le Studio : rien ne s'y ajoute. Ses autres pages : ${liste}.` };
  if (la) {
    if (!construit) return { par: "retouche", mots: `Ajoute une partie à ${toutes ? "la fiche produit, vraie pour tous ses produits" : `la page « ${la.nom} »`}${a.nom ? `, « ${a.nom} »` : ""} : ${quoi}` };
    if (a.apres && !site.pages.find((x) => x.key === la.cle)?.sections.some((x) => x.uid === a.apres)) return { refus: `La partie ${a.apres} n'est pas sur la page « ${la.nom} » : lis ses parties avec custom.show, ou n'indique pas apres (elle trouvera sa place).` };
    return { par: "ajout", ajout: { genre: "partie", quoi, nom: a.nom ?? null, page: la.cle, apres: a.apres ?? null, ...(toutes ? { toutes: true } : {}) }, page: toutes ? L("toutes tes fiches produit", "all your product pages") : la.nom };
  }
  const meme = a.nom ? pages.find((x) => plat(x.nom) === plat(a.nom!)) : null;
  if (meme) return { refus: `Il a déjà une page « ${meme.nom} » (${meme.cle}). ${meme.suit ? `C'est la fiche simple d'un produit : pour l'écrire dans la mise en page de sa fiche dessinée, fiches:["${meme.nom}"]. ` : ""}Pour y ajouter une partie : ajout avec page:"${meme.cle}". Pour y changer quelque chose : ${construit ? "custom.edit" : "retouches"}.` };
  if (!s.pages && !a.nom?.trim()) return { refus: "Donne-lui un nom (nom : deux ou trois mots, ceux du menu) : cette page rejoint le menu de son site avec les autres." };
  if (!s.pages) return { par: "pages", enPlus: [{ cle: cleDUnePage(a.nom!, pages.map((x) => x.cle)), nom: a.nom!.trim(), quoi }] };
  return { par: "ajout", ajout: { genre: "page", quoi, nom: a.nom ?? null }, page: a.nom ?? "" };
}
/**
 * LA FICHE DE PRODUITS AJOUTÉS DEPUIS SON SITE : ils en ont une simple, faite toute seule (`fiches-du-catalogue.ts`) ; ici, elle s'écrit
 * pour eux dans la mise en page de celle qu'il a validée. Quatre au plus à la fois. Sans IA.
 */
export function cheminDesFiches(p: Project, noms: readonly string[]): { refus: string } | { produits: { handle: string; titre: string }[]; photos: number; reste: string[] } {
  const s = siteDessine(p.id), site = siteDuClient(p.id), validee = s?.site && site ? ficheValidee(site, s) : null;
  if (!s?.site || !site || !validee) return { refus: s && !s.site ? "Son vrai site n'est pas encore construit : ses fiches s'écrivent avec lui." : "Son site n'a pas de fiche produit dessinée à suivre : une partie s'ajoute à une fiche avec ajout." };
  const m = matiereDuSite(p, site), trouves = noms.map((n) => ({ n, x: m.produits.find((x) => x.handle === n || plat(x.titre) === plat(n)) ?? m.produits.find((x) => site.pages.some((y) => y.key === n && y.product === x.handle)) ?? m.produits.find((x) => plat(x.titre).includes(plat(n))) }));
  const inconnus = trouves.filter((y) => !y.x).map((y) => y.n), simples = site.pages.filter((y) => y.suit && y.product).map((y) => y.label);
  if (inconnus.length) return { refus: `${inconnus.map((x) => `« ${x} »`).join(", ")} : pas de produit en vente de ce nom. Fiches simples à écrire : ${simples.join(", ") || "aucune"}.` };
  const l = [...new Map(trouves.map((y) => [y.x!.handle, y.x!])).values()], ecrites = l.filter((x) => !site.pages.some((y) => y.product === x.handle && y.suit));
  if (ecrites.length) return { refus: `${ecrites.map((x) => `« ${x.titre} »`).join(", ")} : la fiche est déjà écrite pour lui. La changer : custom.edit, gratuit ; une partie de plus : ajout avec page. Fiches simples à écrire : ${simples.join(", ") || "aucune"}.` };
  // Une photo au plus par fiche, quand la mise en page en demande une et que le produit a la sienne pour modèle.
  const enPhoto = validee.sections.some((x, i) => !x.retiree && !!x.photo && (x.propre !== false || !!x.produit) && validee.rangees.some((r) => r.n === i + 1)), garde = l.slice(0, FICHES_ECRITES);
  return { produits: garde.map((x) => ({ handle: x.handle, titre: x.titre })), photos: enPhoto ? garde.filter((x) => x.photos.length === 1).length * PHOTOS_PAR_FICHE : 0, reste: l.slice(FICHES_ECRITES).map((x) => x.titre) };
}
const nomsDits = (l: readonly { titre: string }[]) => l.map((x) => `« ${x.titre} »`).join(", ").replace(/, (?=[^,]*$)/, " et ");
/** Le temps visé par l'appel : celui qu'elle dit, sinon la suite logique. */
const vise = (p: Project, a: DessinArgs | undefined): Temps => a?.temps ?? ((s) => (s === "fini" ? "accueil" : s))(tempsSuivant(siteDessine(p.id)));
/** Il demande un changement sur des dessins qu'il a vus (et pas une remarque jointe au vrai site). */
const estUnChangement = (p: Project, a: DessinArgs | undefined): boolean => !!a?.retouches?.trim() && a.temps !== "site" && !!siteDessine(p.id);
/** Son vrai site est construit et rien n'attend : ses dessins sont du passé, un changement se fait sur le site lui-même. */
const changementSansObjet = (p: Project): string | null => { const s = siteDessine(p.id); return s?.site && !ajoutEnAttente(s) ? "Son vrai site est construit : ses dessins ne servent plus. Change le site lui-même (custom.section, puis custom.edit ; custom.photo pour une photo). Une page ou une partie de plus : site.dessiner avec ajout. Tout refaire : note d'abord ce qui lui déplaît, puis temps:\"accueil\"." : null; };

/**
 * Son site validé est verrouillé : le redessiner attend qu'il le demande (`verrous.ts`). Y ajouter une page ou une partie, reprendre son
 * dessin, la construire ou la laisser de côté ne refait rien de ce qu'il a validé (23 décembre 2026).
 */
function ajouteSeulement(projectId: string, a: DessinArgs): boolean {
  if (a.ajout || a.laisser || a.fiches?.length) return true;
  if (a.relancer) { const c = dessinCoupe(projectId)?.payload; return !!c && (c.phase === "ajout" || !!c.ajoutSeul || !!c.fiches?.length || (!!c.change && !!ajoutEnAttente(siteDessine(projectId)))); }
  return (a.temps ?? "site") === "site" && !!ajoutEnAttente(siteDessine(projectId));
}

/** Ce que SINA dit du téléphone (30 novembre 2026, décision du propriétaire) : un seul écran dessiné, le reste vérifié sur le vrai site. */
export const PHRASE_DU_TELEPHONE = "Sur téléphone, je t'ai dessiné le premier écran pour te montrer l'allure ; tout le reste du téléphone, je le vérifie sur le vrai site, une fois codé.";
export const CONSIGNE_DU_TELEPHONE = `Un seul écran du téléphone est dessiné (le premier, l'en-tête et l'ouverture) : dis-lui en une phrase que le reste du téléphone sera vérifié sur le vrai site, par exemple : « ${PHRASE_DU_TELEPHONE} »`;
const DIT: { ajout: { hint: string } } & Record<Temps, { label: () => string; lance: (services: boolean) => string; hint: string }> = {
  accueil: { label: () => L("Les dessins de ton accueil (SINA)", "Your home page drawings"),
    lance: () => L("C'est parti pour les dessins de ton accueil (5 à 8 minutes) : je réfléchis à toute la page, je fais relire chaque fait, puis je la dessine sur ordinateur, avec le premier écran sur téléphone. Je te les montre avant d'aller plus loin.", "Drawing your home page (5 to 8 minutes)."),
    hint: "À la fin, le Studio te joint lui-même ses dessins (site.dessin.voir), affichés au client : sans rappeler l'outil, dis franchement ce qui est réussi et ce qui ne l'est pas, puis demande-lui s'ils lui vont ou ce qu'il veut changer. Rien d'autre ne part sans sa réponse." },
  pages: { label: () => L("Les dessins de toutes tes pages (SINA)", "The drawings of all your pages"),
    lance: () => L("C'est parti pour toutes tes autres pages (6 à 10 minutes) : je les pense ensemble pour qu'elles ne se répètent pas, je fais relire chaque fait, puis je les dessine dans l'allure de ton accueil. Je te les montre avant de coder quoi que ce soit.", "Drawing all your other pages (6 to 10 minutes)."),
    hint: "À la fin, le Studio te joint lui-même ses dessins, page par page : regarde-les, dis franchement ce que tu en penses, puis demande-lui s'ils lui vont ou ce qu'il veut changer. Le vrai site ne part qu'après sa réponse." },
  ajout: { hint: "À la fin, le Studio te joint lui-même le dessin, affiché au client : regarde-le à côté du reste de son site, dis franchement ce que tu en penses, puis demande-lui s'il lui va ou ce qu'il veut changer. Elle ne se construit qu'après sa réponse." },
  site: { label: () => L("Ton site : photos, code et contrôles (SINA)", "Your site: photos, code and checks"),
    lance: (services) => L(`Je fais ton vrai site d'après tes dessins (20 à 30 minutes) : je crée les photos, je code chaque page, je la regarde sur téléphone, tablette et ordinateur, et je corrige ce qui ne me plaît pas. Il t'attendra dans ${ongletDuSite(services)}.`, "Building your real site from your drawings (20 to 30 minutes)."),
    hint: "Pendant ce temps, reste disponible et profite de l'attente pour lui demander ce qui manque encore à son site (un prix, un délai, ses horaires, une photo). N'annonce jamais qu'il est prêt avant la fin de la tâche." },
};

export const dessinTool: AgentTool<DessinArgs> = {
  name: "site.dessiner", module: "site", kind: "generate", needsProject: true,
  description: "LA façon de faire son site, en TROIS TEMPS (PAYANT, une carte à chaque temps, rien ne part sans sa réponse). temps:\"accueil\" : son accueil est pensé en entier (8 à 10 sections pour CE métier et CE client), relu par un juge, dessiné (ordinateur en trois morceaux, premier écran du téléphone), et ça S'ARRÊTE. temps:\"pages\", quand il a validé son accueil : toutes ses autres pages sont pensées ensemble, relues, dessinées dans la même allure, et ça s'arrête encore. temps:\"site\", quand il a validé ses pages : photos créées, chaque page codée d'après ses dessins, vérifiée sur téléphone, tablette et ordinateur, corrigée, puis posée dans son onglet Boutique, où il peut tout modifier au clic. Sans temps, la suite logique part. IL VEUT CHANGER QUELQUE CHOSE sur des dessins qu'il a vus : retouches = ses mots, mot pour mot (sans temps:\"site\") ; seuls les dessins concernés sont refaits, sur une petite carte. Une dernière remarque en validant ses pages : temps:\"site\" avec retouches. consigne = ce qu'il veut dès le départ, avec ses mots. relancer:true quand un temps s'est arrêté en route : il reprend là où il en était, ce qui est fait n'est pas repayé. UNE PAGE OU UNE PARTIE DE PLUS (« ajoute une page pour mes ateliers », « il manque la livraison ») : ajout, avec quoi (ses mots et ce qu'elle doit dire), nom (celui de la page au menu) et, pour une partie, page (la clé de la page qui la reçoit) et apres (le repère de la partie qu'il a montrée) ; sur un site construit, elle se dessine, il la regarde, puis temps:\"site\" la construit seule sans toucher au reste ; laisser:true quand il n'en veut plus ; page:\"fiches\" met la partie sur la fiche de tous ses produits. UN PRODUIT AJOUTÉ DEPUIS a déjà une fiche simple, faite toute seule ; fiches (son nom, quatre au plus) l'écrit pour lui dans la mise en page de la fiche validée, sans nouveau dessin. REFAIRE un site déjà fait : demande et note d'abord ce qui ne lui plaît pas, puis temps:\"accueil\". Cet outil ne change ni son logo, ni ses prix, ni ses produits.",
  args: z.object({ temps: z.enum(TEMPS as [Temps, ...Temps[]]).optional(), consigne: z.string().max(1500).optional(), retouches: z.string().max(1500).optional(), relancer: z.boolean().optional(),
    ajout: z.object({ quoi: z.string().min(3).max(1500), nom: z.string().min(2).max(40).optional(), page: z.string().max(60).optional(), apres: z.string().max(12).optional() }).strict().optional(), laisser: z.boolean().optional(),
    fiches: z.array(z.string().min(2).max(120)).min(1).max(12).optional() }).strict(),
  neRefaitRien: (ctx, a) => ajouteSeulement(project(ctx).id, a),
  estimate: (ctx, a) => {
    const p = project(ctx);
    if (a?.laisser) return { probableMicro: 0, maxMicro: 0, label: L("laisser ce dessin de côté", "leaving this drawing aside") };
    if (a?.relancer) {
      const c = dessinCoupe(p.id);
      if (!c && resteARegarder(ctx, p.id)) return regardQuote(pagesDe(siteDessine(p.id)));
      if (!c) throw new RefusInterne("Rien d'arrêté en route à relancer (la dernière création a réussi, ou date de plus de sept jours) : lance site.dessiner sans relancer.");
      return repriseDessinQuote(quoteDeLaTache(p, c.payload, ctx.conversationId), acquisMicro(c.id));
    }
    if (a?.fiches?.length) { const c = cheminDesFiches(p, a.fiches); if ("refus" in c) throw new RefusInterne(c.refus); return fichesQuote(c.produits.length, c.photos); }
    if (a?.ajout) {
      const c = cheminDeLAjout(p, a.ajout);
      if ("refus" in c) throw new RefusInterne(c.refus);
      return c.par === "ajout" ? ajoutQuote(c.ajout.genre) : c.par === "pages" ? quoteDuTemps(p, "pages", { conversationId: ctx.conversationId, enPlus: c.enPlus }) : retoucheQuote(nombreDeDessins(siteDessine(p.id)!));
    }
    if (estUnChangement(p, a)) { const refus = changementSansObjet(p); if (refus) throw new RefusInterne(refus); return retoucheQuote(dessinsQuIlRegarde(siteDessine(p.id)!)); }
    const temps = vise(p, a), refus = pasEncore(ctx, temps);
    if (refus) throw new RefusInterne(refus);
    return quoteDuTemps(p, temps, { conversationId: ctx.conversationId });
  },
  preview: (ctx, a) => {
    const p = (() => { try { return project(ctx); } catch { return null; } })(), temps = p ? vise(p, a) : "accueil";
    if (a?.relancer && p && !dessinCoupe(p.id) && resteARegarder(ctx, p.id)) return L("La vérification de ton site, page par page, tel qu'il est aujourd'hui. Rien n'est recréé.", "Checking your site, page by page, as it is today. Nothing is rebuilt.");
    if (a?.relancer) return L("Ton site reprend là où il s'était arrêté. Ce qui est déjà fait n'est pas repayé.", "Your site resumes where it stopped. What is done is not paid for again.");
    if (p && a?.fiches?.length) {
      const c = cheminDesFiches(p, a.fiches);
      if (!("refus" in c)) return L(`${c.produits.length > 1 ? "Les fiches de" : "La fiche de"} ${nomsDits(c.produits)}, dans la mise en page de celle que tu as validée : ${c.produits.length > 1 ? "leurs mots, relus un par un contre leur fiche" : "ses mots, relus un par un contre sa fiche"}${c.photos ? ", et une photo" + (c.photos > 1 ? " chacun" : "") : ""}. Le reste de ton site ne bouge pas.`, `${c.produits.length > 1 ? "The pages of" : "The page of"} ${nomsDits(c.produits)}, in the layout you approved. Nothing else on your site changes.`);
    }
    if (p && a?.ajout) {
      const c = cheminDeLAjout(p, a.ajout);
      if (!("refus" in c) && c.par === "ajout") return c.ajout.genre === "page" ? L(`${c.page ? `Ta page « ${c.page} »` : "Ta nouvelle page"}, dessinée dans l'allure de ton site, après relecture de chaque fait. Je te la montre avant de la construire, et le reste de ton site ne bouge pas.`, "Your new page, drawn in the style of your site and shown to you before it is built.") : L(`Une partie de plus pour ${c.ajout.toutes ? c.page : `ta page « ${c.page} »`}, dessinée dans l'allure de ton site, après relecture de chaque fait. Je te la montre avant de la construire, et le reste ne bouge pas.`, `One more section for your "${c.page}" page, drawn and shown to you before it is built.`);
      if (!("refus" in c) && c.par === "pages") return L(`Les dessins de toutes tes autres pages, avec « ${c.enPlus[0].nom} » en plus, dans l'allure de ton accueil. Je te les montre avant de coder quoi que ce soit.`, "The drawings of all your other pages, with the extra one, shown to you before anything is coded.");
    }
    if (p && (a?.ajout || estUnChangement(p, a))) return L("Ton changement sur tes dessins : je refais seulement ceux qu'il touche, les autres ne bougent pas.", "Your change to the drawings: only the ones it affects are redrawn.");
    const ajoute = p && temps === "site" ? ajoutEnAttente(siteDessine(p.id)) : null;
    if (ajoute) return ajoute.genre === "page" ? L(`Ta page « ${ajoute.page.nom} », construite d'après le dessin que tu as vu, puis posée dans ton site et dans ton menu : ses photos, son code, sa vérification sur téléphone, tablette et ordinateur. Le reste de ton site ne bouge pas.`, `Your "${ajoute.page.nom}" page, built from the drawing you saw and added to your site. Nothing else changes.`) : L(`Ta nouvelle partie, construite d'après le dessin que tu as vu, puis posée dans ${ajoute.toutes ? "toutes tes fiches produit" : `ta page « ${ajoute.page.nom} »`} : sa photo, son code, sa vérification sur téléphone, tablette et ordinateur. Le reste ne bouge pas.`, `Your new section, built from the drawing you saw and added to your "${ajoute.page.nom}" page. Nothing else changes.`);
    if (temps === "site") return L("Ton vrai site, d'après les dessins que tu as validés : les photos, le code de chaque page, puis la vérification sur téléphone, tablette et ordinateur. Personne ne le voit tant que tu ne le mets pas en ligne.", "Your real site, from the drawings you approved. Nobody sees it until you publish it.");
    const plus = p && temps === "pages" ? pagesVoulues(siteDessine(p.id)) : [];
    if (temps === "pages") return L(`Les dessins de toutes tes autres pages${plus.length ? `, avec ${plus.map((x) => `« ${x.nom} »`).join(", ")} comme sur ton site d'avant` : ""}, dans l'allure de ton accueil. Je te les montre avant de coder quoi que ce soit.`, "The drawings of all your other pages, shown to you before anything is coded.");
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
    if (a.laisser) {
      const s = siteDessine(p.id), x = ajoutEnAttente(s);
      if (!s || !x) return { ok: false, internal: true, summary: "Aucune page ni partie dessinée n'attend sa réponse." };
      garderSiteDessine(p.id, { ...s, ajout: null });
      return { ok: true, data: {}, summary: L(`« ${nomDeLAjout(x)} » est laissée de côté : ton site reste tel qu'il est.`, `"${nomDeLAjout(x)}" is left aside: your site stays as it is.`), hint: "Dis-le-lui en une phrase. Il pourra la redemander quand il voudra." };
    }
    const avant = etapesAvant(ctx);
    if (avant) return avant;
    if (a.fiches?.length) {
      const c = cheminDesFiches(p, a.fiches);
      if ("refus" in c) return { ok: false, internal: true, summary: c.refus };
      const q = fichesQuote(c.produits.length, c.photos), payload: DessinPayload = { projectId: p.id, userId: ctx.user.id, conversationId: ctx.conversationId, runId: ctx.runId, capMicro: q.maxMicro, studioCapMicro: 0, phase: "site", fiches: c.produits.map((x) => x.handle) };
      const job = enqueue({ userId: ctx.user.id, projectId: p.id, type: SINA_DESSIN_JOB, label: c.produits.length > 1 ? L("Les fiches de tes produits (SINA)", "Your products' pages") : L(`La fiche de « ${c.produits[0].titre} » (SINA)`, `The page of "${c.produits[0].titre}"`), payload, maxAttempts: 2, idempotencyKey: `syna:${ctx.runId}:dessin-fiches` });
      return { ok: true, jobs: [job.id], data: {}, summary: L(`J'écris ${c.produits.length > 1 ? "les fiches" : "la fiche"} de ${nomsDits(c.produits)} (2 à 4 minutes), je relis chaque phrase, puis je ${c.produits.length > 1 ? "les" : "la"} pose dans ton site.`, "Writing these product pages (2 to 4 minutes), then adding them to your site."), hint: `Pendant ce temps, reste disponible.${c.reste.length ? ` Quatre fiches au plus à la fois : ${c.reste.join(", ")} viendront après, propose-le à ce moment-là.` : ""}` };
    }
    // Une page ou une partie de plus : dessinée d'abord, montrée, puis construite seule.
    let enPlus: PageVoulue[] | undefined;
    if (a.ajout) {
      const c = cheminDeLAjout(p, a.ajout);
      if ("refus" in c) return { ok: false, internal: true, summary: c.refus };
      if (c.par === "retouche") a = { retouches: c.mots };
      else if (c.par === "pages") { enPlus = c.enPlus; a = { ...a, temps: "pages" }; }
      else {
        const q = ajoutQuote(c.ajout.genre), page = c.ajout.genre === "page";
        const payload: DessinPayload = { projectId: p.id, userId: ctx.user.id, conversationId: ctx.conversationId, runId: ctx.runId, capMicro: q.maxMicro, studioCapMicro: 0, phase: "ajout", ajout: c.ajout };
        const job = enqueue({ userId: ctx.user.id, projectId: p.id, type: SINA_DESSIN_JOB, label: page ? L(c.page ? `Le dessin de ta page « ${c.page} » (SINA)` : "Le dessin de ta nouvelle page (SINA)", "The drawing of your new page") : L(`Le dessin de ta nouvelle partie, ${c.ajout.toutes ? c.page : `page « ${c.page} »`} (SINA)`, "The drawing of your new section"), payload, maxAttempts: 2, idempotencyKey: `syna:${ctx.runId}:dessin-ajout` });
        return { ok: true, jobs: [job.id], data: {}, summary: L(`Je pense ${page ? "ta page" : "cette partie"} avec ton site sous les yeux, je fais relire chaque fait, puis je la dessine (3 à 6 minutes). Je te la montre avant de la construire.`, "Planning it with your site in view, then drawing it (3 to 6 minutes). I show it to you before building it."), hint: DIT.ajout.hint };
      }
    }
    // Un changement sur ses dessins : seuls ceux qu'il touche sont refaits, à partir de ce qu'il a vu.
    if (estUnChangement(p, a)) {
      const trop = changementSansObjet(p);
      if (trop) return { ok: false, internal: true, summary: trop };
      const s = siteDessine(p.id)!, q = retoucheQuote(dessinsQuIlRegarde(s));
      const payload: DessinPayload = { projectId: p.id, userId: ctx.user.id, conversationId: ctx.conversationId, runId: ctx.runId, capMicro: q.maxMicro, studioCapMicro: 0, phase: s.pages ? "pages" : "dessins", change: true, retouches: a.retouches!.trim() };
      const job = enqueue({ userId: ctx.user.id, projectId: p.id, type: SINA_DESSIN_JOB, label: L("Ton changement sur tes dessins (SINA)", "Your change to the drawings"), payload, maxAttempts: 2, idempotencyKey: `syna:${ctx.runId}:dessin-change` });
      return { ok: true, jobs: [job.id], data: {}, summary: L("Je reprends tes dessins avec ton changement (2 à 5 minutes). Les autres ne bougent pas. Je te les montre dès que c'est prêt.", "Redrawing with your change (2 to 5 minutes)."),
        hint: "À la fin, le Studio te joint lui-même les dessins à jour : regarde si son changement y est VRAIMENT, tel qu'il l'a demandé, dis-le-lui franchement, puis demande-lui si c'est bon." };
    }
    const temps = vise(p, a), refus = pasEncore(ctx, temps);
    if (refus) return { ok: false, internal: true, summary: refus };
    // Son site est construit : seul ce qu'il vient de voir dessiné s'y ajoute.
    const seul = temps === "site" ? ajoutEnAttente(siteDessine(p.id)) : null;
    if (seul) {
      const q = quoteDuTemps(p, "site"), payload: DessinPayload = { projectId: p.id, userId: ctx.user.id, conversationId: ctx.conversationId, runId: ctx.runId, capMicro: q.maxMicro, studioCapMicro: 0, phase: "site", ajoutSeul: true, retouches: a.retouches?.trim() || null };
      const job = enqueue({ userId: ctx.user.id, projectId: p.id, type: SINA_DESSIN_JOB, label: seul.genre === "page" ? L(`Ta page « ${seul.page.nom} » : photos, code et contrôles (SINA)`, `Your "${seul.page.nom}" page: photos, code and checks`) : L(`Ta nouvelle partie, ${seul.toutes ? "toutes tes fiches produit" : `page « ${seul.page.nom} »`} : photo, code et contrôles (SINA)`, "Your new section: photo, code and checks"), payload, maxAttempts: 2, idempotencyKey: `syna:${ctx.runId}:dessin-ajout-site` });
      return { ok: true, jobs: [job.id], data: { temps }, summary: L(`Je la construis d'après ton dessin (4 à 8 minutes) : ses photos, son code, puis je la regarde sur téléphone, tablette et ordinateur. Elle rejoindra ton site toute seule, et rien d'autre n'y bouge.`, "Building it from your drawing (4 to 8 minutes), then adding it to your site. Nothing else changes."), hint: "Pendant ce temps, reste disponible. N'annonce jamais qu'elle est sur son site avant la fin de la tâche." };
    }
    const q = quoteDuTemps(p, temps, { conversationId: ctx.conversationId, enPlus }), aChanger = temps === "accueil" && siteEcrit(p.id) ? siteAChanger(clientNotes(p.id)) : null;
    const consigne = [a.consigne?.trim(), aChanger ? `Il refait son site. Ce qui ne lui plaisait pas dans l'actuel (à changer) : « ${aChanger} »` : ""].filter(Boolean).join("\n") || null;
    const payload: DessinPayload = { projectId: p.id, userId: ctx.user.id, conversationId: ctx.conversationId, runId: ctx.runId, capMicro: q.maxMicro, studioCapMicro: 0, phase: PHASE[temps], consigne, ...(enPlus ? { enPlus } : {}), retouches: a.retouches?.trim() || null };
    const job = enqueue({ userId: ctx.user.id, projectId: p.id, type: SINA_DESSIN_JOB, label: DIT[temps].label(), payload, maxAttempts: 2, idempotencyKey: `syna:${ctx.runId}:dessin-${temps}` });
    enCours();
    return { ok: true, jobs: [job.id], data: { temps }, summary: DIT[temps].lance(p.business === "services"), hint: DIT[temps].hint };
  },
};

/** Le résultat d'un temps fini, lu dans sa tâche (sinon : l'état du site dessiné). */
function resultatDe(projectId: string, jobId?: string): { etape: "dessins" | "pages" | "ajout" | "site"; pleines?: string[]; change?: boolean; compris?: string; refaits?: string[]; gardees?: string[]; relecture?: { nom: string; defauts: string[] }[]; juge?: { corrections: number; avis: string } } & Partial<Omit<SiteFait, "etape">> | null {
  const row = jobId ? one<{ result: string | null }>("SELECT result FROM jobs WHERE id = ? AND project_id = ? AND type = ?", jobId, projectId, SINA_DESSIN_JOB)
    : one<{ result: string | null }>("SELECT result FROM jobs WHERE project_id = ? AND type = ? AND status = 'done' ORDER BY created_at DESC LIMIT 1", projectId, SINA_DESSIN_JOB);
  try { return row?.result ? JSON.parse(row.result) : null; } catch { return null; }
}
/** Ce que SINA montre au client : ses dessins (ceux du temps qui vient de finir), leurs défauts dits, ce qui a changé. */
export function resultatDessin(projectId: string, jobId?: string) {
  const s = siteDessine(projectId), r = resultatDe(projectId, jobId);
  if (!s || !r) return null;
  if (r.etape === "site") return { etape: "site" as const, resultat: { ...r, etape: "site" } as SiteFait };
  const images = dessinsDuTemps(s, r);
  if (!images.length) return null;
  return { etape: r.etape, change: !!r.change, compris: r.compris ?? null, gardees: r.gardees ?? [], pleines: r.pleines ?? [], images: images.map((x) => ({ href: x.href, label: `${x.label}${x.defauts.length ? L(` — encore à reprendre : ${x.defauts.join(" ; ")}`, ` — still to fix: ${x.defauts.join("; ")}`) : ""}`, appareil: x.appareil, page: x.nom, dessin: x.dessin, defauts: x.defauts })), restes: images.filter((x) => x.defauts.length).map((x) => ({ nom: x.label, defauts: x.defauts })), juge: r.juge ?? null, s };
}

const CHANGE_DEPUIS = " Il a changé quelque chose depuis le dessin (depuisLeDessin) : c'est la valeur d'aujourd'hui qui est écrite, dis-le-lui en une phrase.";
export const dessinVoirTool: AgentTool<{ tache?: string }> = {
  name: "site.dessin.voir", module: "site", kind: "read", needsProject: true,
  description: "Montre au client les derniers dessins de son site (gratuit), page par page, avec ce qui reste à reprendre dessus. Une fois le vrai site fait : où il en est, ce que tu en as pensé en le regardant, ce qui reste à régler (custom.show l'affiche).",
  args: z.object({ tache: z.string().max(40).optional() }).strict(),
  run: (ctx, a) => {
    const p = project(ctx), r = resultatDessin(p.id, a.tache);
    if (!r) return { ok: false, summary: L("Aucun dessin de ton site n'est encore prêt.", "No drawing of your site is ready yet.") };
    if (r.etape === "site" && r.resultat.fiches?.length) {
      const x = r.resultat, l = x.fiches!, onglet = ongletDuSite(p.business === "services"), noms = l.map((y) => `« ${y.nom} »`).join(", ").replace(/, (?=[^,]*$)/, " et ");
      return { ok: true, data: { etape: "site", fichesEcrites: l, resteARegler: x.reste, pret: x.pret },
        summary: l.length > 1 ? L(`Les fiches de ${noms} sont écrites, dans la mise en page de celle que tu as validée. Tu les vois dans ${onglet}.`, `The pages of ${noms} are written. See them in ${onglet}.`) : L(`La fiche de ${noms} est écrite, dans la mise en page de celle que tu as validée. Tu la vois dans ${onglet}.`, `The page of ${noms} is written. See it in ${onglet}.`),
        hint: `Montre-lui son site avec custom.show, et dis franchement ce que tu en penses : les captures te sont jointes. Une partie qui n'avait rien de vrai à dire sur un produit n'est pas sur sa fiche : si la fiche est courte, demande-lui, en une question, ce qui manque (matière, taille, usage, une seconde photo).${x.reste.length ? " Ce qui reste à régler (resteARegler) se demande simplement." : ""} Le reste de son site n'a pas bougé ; custom.undo revient à la fiche simple. S'il est déjà en ligne, propose de le mettre à jour.` };
    }
    if (r.etape === "site" && r.resultat.ajout) {
      const x = r.resultat, n = x.ajout!, page = n.genre === "page", note = x.pages[0]?.note ?? null, onglet = ongletDuSite(p.business === "services");
      return { ok: true, data: { etape: "site", ajoutee: n, regards: x.regards, photos: x.photos, resteARegler: x.reste, ...(x.depuisLeDessin ? { depuisLeDessin: x.depuisLeDessin } : {}), pret: x.pret },
        summary: page ? L(`Ta page « ${n.nom} » est sur ton site${n.dansLeMenu ? ", et dans ton menu" : ", et dans ton pied de page (ton menu est déjà plein)"}. Tu la vois dans ${onglet}.`, `Your "${n.nom}" page is on your site${n.dansLeMenu ? " and in your menu" : " and in your footer (your menu is full)"}. See it in ${onglet}.`) : L(`« ${n.nom} » est sur ${n.toutes ? n.page : `ta page « ${n.page} »`}. Tu la vois dans ${onglet}.`, `"${n.nom}" is on your "${n.page}" page. See it in ${onglet}.`),
        hint: `Montre-la-lui avec custom.show, et dis franchement ce que tu en penses (regards : ta note et ta phrase).${note != null && note < 7 ? " Elle n'est pas encore au niveau : dis-le-lui et propose de la reprendre." : ""}${page ? " Si une autre page en parle déjà, propose d'y poser un lien vers elle (custom.edit, gratuit)." : ""}${x.depuisLeDessin ? CHANGE_DEPUIS : ""}${x.reste.length ? " Ce qui reste à régler (resteARegler) se demande simplement." : ""} Le reste de son site n'a pas bougé ; custom.undo l'enlève. S'il est déjà en ligne, ses visiteurs la verront quand il le mettra à jour : propose-le.` };
    }
    if (r.etape === "site") {
      const x = r.resultat, mauvaises = x.pages.filter((y) => y.note != null && y.note < 7);
      return { ok: true, data: { etape: "site", pages: x.pages, regards: x.regards, photos: x.photos, resteARegler: x.reste, ...(x.depuisLeDessin ? { depuisLeDessin: x.depuisLeDessin } : {}), pret: x.pret },
        summary: L(`Ton site est fait, d'après tes dessins : ${x.pages.length} pages, ${x.photos.creees + x.photos.dejaLa} photos. Il t'attend dans ${ongletDuSite(p.business === "services")}.`, `Your site is built from your drawings: ${x.pages.length} pages. It is waiting in ${ongletDuSite(p.business === "services")}.`),
        hint: `Montre-le-lui avec custom.show, puis dis franchement ce que tu en penses, page par page si besoin : ce que tu as vu en le regardant est dans regards (une note sur 10 et une phrase).${mauvaises.length ? ` ${mauvaises.map((y) => `« ${y.nom} »`).join(", ")} ${mauvaises.length > 1 ? "ne sont" : "n'est"} pas encore au niveau : dis-le-lui et propose de la reprendre.` : ""}${x.depuisLeDessin ? CHANGE_DEPUIS : ""}${x.reste.length ? " Ce qui reste à régler (resteARegler) se demande en une fois, simplement : ce sont surtout des informations que lui seul peut donner." : ""} Il peut tout modifier en cliquant dessus dans son onglet, ou te le demander.` };
    }
    const defautsDits = r.restes.length ? `Le relecteur a refusé ${r.restes.length === 1 ? "un dessin" : `${r.restes.length} dessins`}, refait${r.restes.length === 1 ? "" : "s"} une fois, et ${r.restes.length === 1 ? "il garde" : "ils gardent"} un défaut : dis-le-lui honnêtement, avec des mots simples (${r.restes.map((x) => `${x.nom} : ${x.defauts.join(" ; ")}`).join(" / ")}). ` : "";
    // Une page ou une partie de plus, son site déjà construit : elle seule attend sa réponse.
    const plus = r.etape === "ajout" ? r.s.ajout : null;
    if (plus) {
      const page = plus.genre === "page", nom = page ? plus.page.nom : plus.page.sections[0]?.nom ?? "";
      return { ok: true, data: { etape: "ajout", images: r.images, ajout: { genre: plus.genre, nom, page: plus.page.nom, idee: plus.page.idee, parties: plus.page.sections.filter((x) => !x.retiree).map((x) => x.nom), sesMots: plus.mots }, ceQueTuAsCompris: r.compris, encoreAReprendre: r.restes },
        summary: r.change ? L(`Ton dessin est à jour : ${r.compris ?? ""} Dis-moi si c'est bon.`, "Your drawing is up to date. Tell me if it works for you.") : page ? L(`Le dessin de ta page « ${nom} ». Rien n'est encore construit : dis-moi si c'est bon, ou ce que tu veux changer, avec tes mots.`, `The drawing of your "${nom}" page. Nothing is built yet: tell me if it works for you, or what to change.`) : L(`Le dessin de ta nouvelle partie, « ${nom} », pour ${plus.toutes ? "toutes tes fiches produit" : `ta page « ${plus.page.nom} »`}. Rien n'est encore construit : dis-moi si c'est bon, ou ce que tu veux changer, avec tes mots.`, `The drawing of your new section for the "${plus.page.nom}" page. Nothing is built yet: tell me if it works for you, or what to change.`),
        hint: `${defautsDits}${r.change ? `Son changement : ${r.compris} Regarde s'il y est VRAIMENT. ` : ""}Le dessin t'est joint : regarde-le toi-même avant d'en parler, à côté de ce qu'il a demandé (« ${plus.mots.slice(0, 200)} »), et dis franchement ce qui ne va pas. Puis demande-lui, en une question, s'il lui va ou ce qu'il veut changer. D'accord : site.dessiner avec temps:"site" (elle seule est construite, sur une nouvelle carte ; le reste de son site ne bouge pas). Un changement : site.dessiner avec retouches et ses mots. Il n'en veut plus : site.dessiner avec laisser:true. Ne dis jamais « maquette ».` };
    }
    const restes = r.restes, quoi = r.etape === "pages" ? "ses pages" : "son accueil", telephone = r.images.some((x) => x.appareil === "telephone");
    const pages = [...new Set(r.images.map((x) => x.page))];
    return { ok: true, data: { etape: r.etape, images: r.images, ...(r.change ? { ceQueTuAsCompris: r.compris, sectionsGardees: r.gardees } : {}), ...(r.etape === "pages" ? { pages: r.s.pages?.liste.map((x) => ({ page: x.nom, idee: x.idee, parties: x.sections.filter((y) => !y.retiree).map((y) => y.nom) })) } : { idee: r.s.accueil.plan.idee, sections: r.s.accueil.plan.sections.filter((x) => !x.retiree).map((x) => x.nom) }), juge: r.juge, encoreAReprendre: restes },
      hint: `${telephone ? `${CONSIGNE_DU_TELEPHONE} ` : ""}${defautsDits}${r.change ? `Son changement : ${r.compris} Regarde s'il y est VRAIMENT.${r.gardees.length ? ` Tu as gardé ${r.gardees.map((x) => `« ${x} »`).join(", ")}, sinon la page n'aurait plus assez de parties : dis-le-lui.` : ""}${r.pleines.length ? ` La page est pleine : ${r.pleines.map((x) => `« ${x} »`).join(", ")} n'y est pas entrée. Dis-le-lui, et propose de remplacer une partie ou de lui donner sa page.` : ""} ` : ""}Tous les dessins te sont joints : regarde-les toi-même avant d'en parler, et dis franchement ce qui ne va pas (texte illisible, photo qui coupe le sujet, phrase qui promet ce qu'il ne fait pas). Puis demande-lui, en une question, si ${quoi} ${r.etape === "pages" ? "lui vont" : "lui va"} ou ce qu'il veut changer. S'il veut changer quelque chose : site.dessiner avec retouches et ses mots, seuls les dessins concernés sont refaits. S'il est d'accord : site.dessiner avec ${r.etape === "pages" ? "temps:\"site\" (les photos, le code et la vérification)" : "temps:\"pages\" (toutes ses autres pages)"}. Ne dis jamais « maquette » : ce sont les dessins de son site. Un dessin a parfois une faute de lettre : les textes du vrai site viennent du plan relu, pas du dessin.`,
      summary: r.change ? L(`Tes dessins sont à jour : ${r.compris ?? ""} Dis-moi si c'est bon.`, "Your drawings are up to date. Tell me if they work for you.")
        : r.etape === "pages" ? L(`Les dessins de tes autres pages : ${pages.join(", ")}. Rien n'est encore codé : dis-moi si c'est bon, ou ce que tu veux changer, avec tes mots.`, `The drawings of your other pages: ${pages.join(", ")}. Nothing is coded yet: tell me if they work for you, or what to change.`)
          : L(`Les dessins de ton accueil : ${r.s.accueil.plan.sections.filter((x) => !x.retiree).length} sections, sur ordinateur et sur téléphone.${telephone ? ` ${PHRASE_DU_TELEPHONE}` : ""}${restes.length ? ` ${restes.length === 1 ? "Un dessin garde un défaut" : `${restes.length} dessins gardent un défaut`} après une reprise : ${restes.map((x) => x.defauts.join(" ; ")).join(" ; ").replace(/[.\s]+$/, "")}.` : ""} Dis-moi si c'est bon, ou ce que tu veux changer, avec tes mots.`, "Your home page drawings, desktop and phone. Tell me if they work for you, or what to change.") };
  },
};

export const dessinTools: AgentTool[] = [dessinTool, dessinVoirTool];
