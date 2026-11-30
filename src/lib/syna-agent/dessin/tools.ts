/**
 * Les outils de SINA pour la méthode « dessiner puis coder » (19 novembre 2026) : lancer l'accueil réfléchi, dessiné
 * puis codé (payant, une carte de prix, un accord), et montrer au client les dessins et le code affiché.
 * Rien n'est posé sur le site du client : c'est un essai de méthode, à côté de son site actuel.
 */
import { z } from "zod";
import { L } from "../../i18n-server";
import { one, run as runSql } from "../../db";
import { enqueue, pendingJob, retryJob } from "../../jobs";
import type { CostEstimate } from "../types";
import type { AgentTool } from "../types";
import { project } from "../tools/common";
import { acquisMicro, RELANCE_JOURS, RefusInterne } from "../custom-theme/site-job";
import { jobSpentMicro } from "../budget";
import { dessinsQuote, PHOTOS_ACCUEIL, produitsDEssai, produitsDuDessin, quoteDeLaPhase, resultatDessin, SINA_DESSIN_JOB, suiteQuote, type DessinPayload } from "./job";
import type { Project } from "../../projects";

/** Une photo créée par section qui en prévoit une (décision du propriétaire du 19 novembre 2026). */
const photosACreer = (_projectId: string, _business: string) => PHOTOS_ACCUEIL;
/** Les images d'essai à créer (studio d'essai seulement, `produitsDessinesALEssai`) : une par produit sans photo ; 0 ailleurs. */
export const imagesDEssaiACreer = (p: Project, conversationId: string | null | undefined) => produitsDEssai(produitsDuDessin(p, conversationId)).length;

/**
 * Le dernier accueil dessiné du projet, s'il s'est arrêté en route (essai réel du 20 novembre 2026, Braise : la machine a
 * redémarré pendant les photos ; SINA a lancé une nouvelle création, qui aurait repayé le plan et les dessins). Sans IA.
 */
export function dessinCoupe(projectId: string): { id: string; payload: DessinPayload; etapes: string[] } | null {
  const j = one<{ id: string; status: string; payload: string; finished_at: number | null; checkpoint: string | null }>("SELECT id, status, payload, finished_at, checkpoint FROM jobs WHERE project_id = ? AND type = ? ORDER BY created_at DESC LIMIT 1", projectId, SINA_DESSIN_JOB);
  if (!j || j.status !== "failed" || !j.finished_at || Date.now() - j.finished_at > RELANCE_JOURS * 86_400_000) return null;
  // Arrêtée EN ROUTE, quelle qu'en soit la cause (coupure, appel interrompu, panne du Studio : essai réel du 20 novembre
  // 2026, le contrôle d'affichage a planté après le code) : au moins une étape est faite, donc il y a de quoi reprendre.
  const etapes = (() => { try { return Object.keys(JSON.parse(j.checkpoint ?? "{}") ?? {}); } catch { return []; } })();
  if (!etapes.length) return null;
  try { return { id: j.id, payload: JSON.parse(j.payload) as DessinPayload, etapes }; } catch { return null; }
}
/** Les étapes d'un accueil dessiné, dans l'ordre, dites simplement (pour dire au client où sa création s'est arrêtée). */
export function ouArrete(etapes: string[]): string {
  const faites = [etapes.includes("plan") && "le plan de la page", etapes.includes("juge") && "sa relecture", etapes.some((e) => e.startsWith("dessin:")) && "les dessins", etapes.includes("photos") && "les photos", etapes.includes("code") && "le code", etapes.includes("juge-code") && "la relecture du code"].filter(Boolean) as string[];
  return faites.length ? `déjà fait et gardé : ${faites.join(", ")}` : "rien de gardé";
}
/** Le prix de la reprise : celui de l'accueil, moins ce qui est payé et repris (au moins un cinquième du prix probable). */
export function repriseDessinQuote(full: CostEstimate, acquis: number): CostEstimate {
  const probable = full.probableMicro ?? full.maxMicro;
  const reste = Math.max(Math.round(probable * 0.2), probable - acquis);
  return { probableMicro: reste, maxMicro: Math.max(Math.round(reste * 1.6), full.maxMicro - acquis), label: L("la suite de ton accueil, là où sa création s'était arrêtée : ce qui était déjà fait est repris sans être repayé", "the rest of your home page, from where it stopped") };
}

/**
 * Les dessins de l'accueil qui attendent la réponse du client (premier temps fini, rien de codé depuis) : la dernière
 * création réussie du projet, si c'est celle des dessins. Sans IA.
 */
export function dessinsAValider(projectId: string): { id: string; payload: DessinPayload } | null {
  const j = one<{ id: string; payload: string; result: string | null }>("SELECT id, payload, result FROM jobs WHERE project_id = ? AND type = ? AND status = 'done' ORDER BY created_at DESC LIMIT 1", projectId, SINA_DESSIN_JOB);
  if (!j?.result) return null;
  try { return (JSON.parse(j.result) as { etape?: string }).etape === "dessins" ? { id: j.id, payload: JSON.parse(j.payload) as DessinPayload } : null; } catch { return null; }
}

/**
 * Ce que SINA dit du téléphone quand un seul écran est dessiné (30 novembre 2026, décision du propriétaire) : en une
 * phrase, le reste du téléphone est vérifié sur le vrai site, à 390 px, une fois codé.
 */
export const PHRASE_DU_TELEPHONE = "Sur téléphone, je t'ai dessiné le premier écran pour te montrer l'allure ; tout le reste du téléphone, je le vérifie sur le vrai site, une fois codé.";
export const CONSIGNE_DU_TELEPHONE = `Un seul écran du téléphone est dessiné (le premier, l'en-tête et l'ouverture) : dis-lui en une phrase que le reste du téléphone sera vérifié sur le vrai site, par exemple : « ${PHRASE_DU_TELEPHONE} »`;

type DessinArgs = { consigne?: string; relancer?: boolean; suite?: boolean; retouches?: string };
const SANS_DESSINS = "Aucun dessin de son accueil n'attend sa réponse (pas encore dessiné, ou déjà codé) : site.dessin.voir pour voir où il en est, ou site.dessiner sans suite pour de nouveaux dessins.";
export const dessinTool: AgentTool<DessinArgs> = {
  name: "site.dessiner", module: "site", kind: "generate", needsProject: true,
  description: "Méthode « dessiner puis coder », en DEUX temps (PAYANT, une carte à chaque temps). PREMIER TEMPS (sans suite), l'ACCUEIL selon ton cahier « Dessiner puis coder une page » : tu penses toute la page (8 à 10 sections pour CE métier et CE client, textes exacts), un juge relit chaque fait, puis elle est dessinée (ordinateur en trois morceaux, premier écran du téléphone), et ça S'ARRÊTE : aucune photo du site ni code. 5 à 8 minutes. Le Studio joint ensuite site.dessin.voir ; attends sa réponse. SECOND TEMPS (suite:true), seulement après sa réponse aux dessins (« c'est bon », ou ses retouches) : photos du site, code en thème Shopify responsive et contrôles du Studio ; le plan, le juge et les dessins ne sont ni refaits ni repayés. retouches = ses mots, mot pour mot ; le dessin n'est pas redessiné, le code prend ses retouches (dis-le-lui). Rien n'est posé sur son site actuel. Ce que l'outil NE fait PAS (ne le promets jamais) : changer le logo ou la marque, retoucher ses photos, redessiner, vérifier chaque photo contre le produit. consigne = ses mots. relancer:true quand la création de son accueil s'est arrêtée en route : elle reprend là où elle était, ce qui est fait n'est pas repayé ; sans relancer:true, c'est une NOUVELLE création, qui refait et repaie tout (sauf suite:true, qui part des dessins validés).",
  args: z.object({ consigne: z.string().max(1500).optional(), relancer: z.boolean().optional(), suite: z.boolean().optional(), retouches: z.string().max(1500).optional() }).strict(),
  estimate: (ctx, a) => {
    const p = project(ctx);
    if (a?.relancer) {
      const c = dessinCoupe(p.id);
      if (!c) throw new RefusInterne("Aucune création de l'accueil arrêtée en route à relancer (elle a réussi, ou date de plus de sept jours) : lance site.dessiner sans relancer.");
      return repriseDessinQuote(quoteDeLaPhase(c.payload.phase, photosACreer(p.id, p.business), imagesDEssaiACreer(p, ctx.conversationId)), acquisMicro(c.id));
    }
    if (a?.suite) {
      if (!dessinsAValider(p.id)) throw new RefusInterne(SANS_DESSINS);
      return suiteQuote(photosACreer(p.id, p.business), imagesDEssaiACreer(p, ctx.conversationId));
    }
    return dessinsQuote();
  },
  preview: (_ctx, a) => a?.suite
    ? L("À partir des dessins de ton accueil que tu as validés : je crée ses photos, je le code, puis je vérifie l'affichage sur téléphone et sur ordinateur. Le plan et les dessins ne sont pas refaits. Ton site actuel ne change pas.", "From your approved drawings: photos, code and display checks. Your current site does not change.")
    : L("Les dessins de ton accueil : je réfléchis à toute la page, je fais relire chaque fait, puis je la dessine sur ordinateur, avec le premier écran sur téléphone. Je te les montre avant d'aller plus loin : rien n'est codé tant que tu ne les as pas validés. Ton site actuel ne change pas.", "Your home page drawings, shown to you before anything is coded. Your current site does not change."),
  run: (ctx, a) => {
    const p = project(ctx);
    if (!p.brand?.logo?.assetId) return { ok: false, summary: L("Il faut d'abord le logo de la marque.", "The brand logo is needed first.") };
    if (pendingJob(p.id, SINA_DESSIN_JOB)) return { ok: false, summary: L("Ton accueil est déjà en cours : attends-le.", "Already in progress.") };
    // Reprise d'une création coupée : la même tâche repart (mêmes étapes, mêmes clés : ce qui est payé est repris tel
    // quel), avec sa consigne d'alors ; seul l'appel coupé en plein milieu est renvoyé, une fois, avec cet accord.
    if (a.relancer) {
      const c = dessinCoupe(p.id);
      if (!c) return { ok: false, internal: true, summary: "Aucune création de l'accueil arrêtée en route à relancer : lance site.dessiner sans relancer." };
      const q = repriseDessinQuote(quoteDeLaPhase(c.payload.phase, photosACreer(p.id, p.business), imagesDEssaiACreer(p, ctx.conversationId)), acquisMicro(c.id));
      const payload: DessinPayload = { ...c.payload, conversationId: ctx.conversationId, runId: ctx.runId, relance: (c.payload.relance ?? 0) + 1, capMicro: jobSpentMicro(c.id) + q.maxMicro };
      runSql("UPDATE jobs SET payload = ? WHERE id = ? AND status = 'failed'", JSON.stringify(payload), c.id);
      retryJob(c.id);
      return { ok: true, jobs: [c.id], data: {},
        summary: L("Création de ton accueil relancée, là où elle s'était arrêtée : ce qui était déjà fait est repris sans être repayé. Je reprends quand c'est prêt.", "Your home page creation was restarted from where it stopped."),
        hint: `Reprise : ${ouArrete(c.etapes)}. Dis-lui que ce qui était fait est repris sans être repayé. À la fin, le Studio te joint lui-même le résultat de site.dessin.voir : montre-le-lui sans rappeler l'outil${c.payload.phase === "dessins" ? ", puis attends sa réponse aux dessins avant toute suite" : ""}.` };
    }
    // Second temps : à partir des dessins validés (le plan, le juge et les dessins repris de leur tâche, jamais repayés).
    if (a.suite) {
      const src = dessinsAValider(p.id);
      if (!src) return { ok: false, internal: true, summary: SANS_DESSINS };
      const q = suiteQuote(photosACreer(p.id, p.business), imagesDEssaiACreer(p, ctx.conversationId));
      const payload: DessinPayload = { projectId: p.id, userId: ctx.user.id, conversationId: ctx.conversationId, runId: ctx.runId, capMicro: q.maxMicro, consigne: src.payload.consigne ?? null, phase: "suite", depuis: src.id, retouches: a.retouches?.trim() || null };
      const job = enqueue({ userId: ctx.user.id, projectId: p.id, type: SINA_DESSIN_JOB, label: L("Ton accueil : photos et code, d'après tes dessins (SINA)", "Your home page: photos and code, from your drawings"), payload, maxAttempts: 2, idempotencyKey: `syna:${ctx.runId}:dessin-suite` });
      return { ok: true, jobs: [job.id], data: {},
        summary: L(`C'est parti, à partir de tes dessins${payload.retouches ? ", avec tes retouches" : ""} : je crée les photos de ton accueil, je le code, puis je vérifie l'affichage (10 minutes environ). Le plan et les dessins ne sont pas refaits. Je reprends quand c'est prêt.`, "Starting from your drawings: photos, code, then display checks."),
        hint: `À la fin de la tâche, le Studio te joint lui-même le résultat de site.dessin.voir (le code affiché et les contrôles) : sans rappeler l'outil, dis honnêtement ce qui est réussi et ce qui ne l'est pas (contrôle de Shopify, débordements, faits corrigés par le juge).${payload.retouches ? " Ses retouches ont été prises par le code, sans redessiner : regarde si elles y sont et dis-le-lui." : ""}` };
    }
    const q = dessinsQuote();
    const payload: DessinPayload = { projectId: p.id, userId: ctx.user.id, conversationId: ctx.conversationId, runId: ctx.runId, capMicro: q.maxMicro, studioCapMicro: q.studioMaxMicro, consigne: a.consigne?.trim() || null, phase: "dessins" };
    const job = enqueue({ userId: ctx.user.id, projectId: p.id, type: SINA_DESSIN_JOB, label: L("Les dessins de ton accueil (SINA)", "Your home page drawings"), payload, maxAttempts: 2, idempotencyKey: `syna:${ctx.runId}:dessin` });
    return { ok: true, jobs: [job.id], data: {},
      summary: L("C'est parti pour les dessins de ton accueil (5 à 8 minutes) : je réfléchis à toute la page, je fais relire chaque fait, puis je la dessine sur ordinateur, avec le premier écran sur téléphone. Je te les montre avant d'aller plus loin. Je reprends quand c'est prêt.", "Drawing your home page."),
      hint: "À la fin de la tâche, le Studio te joint lui-même le résultat de site.dessin.voir (ses dessins, affichés au client) : sans rappeler l'outil, dis franchement ce qui est réussi et ce qui ne l'est pas, puis demande-lui s'ils lui vont ou ce qu'il veut changer. Rien d'autre ne part sans sa réponse : ni photo, ni code." };
  },
};

export const dessinVoirTool: AgentTool<{ tache?: string }> = {
  name: "site.dessin.voir", module: "site", kind: "read", needsProject: true,
  description: "Montre le dernier accueil de site.dessiner (gratuit) : après le premier temps, ses dessins en grand ; après le second, le code affiché et les contrôles.",
  args: z.object({ tache: z.string().max(40).optional() }).strict(),
  run: (ctx, a) => {
    const p = project(ctx);
    const r = resultatDessin(p.id, a.tache);
    if (!r) return { ok: false, summary: L("Aucun accueil dessiné n'est encore prêt.", "No drawn home page yet.") };
    if (r.etape === "dessins") return { ok: true, data: { etape: "dessins", images: r.images, idee: r.plan.idee, sections: r.plan.sections, juge: r.juge, encoreAReprendre: r.restes },
      hint: `${r.ecransDuTelephone === 1 ? `${CONSIGNE_DU_TELEPHONE} ` : ""}${r.restes.length ? `Le relecteur a refusé ${r.restes.length === 1 ? "un dessin" : `${r.restes.length} dessins`}, refait${r.restes.length === 1 ? "" : "s"} une fois, et ${r.restes.length === 1 ? "il garde" : "ils gardent"} un défaut : dis-le-lui honnêtement, avec des mots simples, avant toute autre chose (${r.restes.map((x) => `${x.nom} : ${x.defauts.join(" ; ")}`).join(" / ")}). ` : ""}Tous les dessins te sont joints (ordinateur, puis ${r.ecransDuTelephone === 1 ? "le premier écran du téléphone" : "chaque écran du téléphone"}) : regarde-les toi-même avant d'en parler, et dis franchement ce qui ne va pas (texte illisible, photo qui coupe le sujet, élément qui gêne, phrase qui promet ce que le client ne fait pas). Puis demande-lui, en une question, s'ils lui vont ou ce qu'il veut changer. Rien n'est codé : avec sa réponse, site.dessiner avec suite:true (une nouvelle carte : les photos et le code) et, s'il demande des changements, retouches avec ses mots ; le dessin n'est pas redessiné, le code prend ses retouches. Ne dis jamais « maquette » : ce sont les dessins de son accueil.`,
      summary: L(`Les dessins de ton accueil : ${r.plan.sections.length} sections (${r.plan.sections.join(", ")}), sur ordinateur et sur téléphone.${r.ecransDuTelephone === 1 ? ` ${PHRASE_DU_TELEPHONE}` : ""}${r.restes.length ? ` ${r.restes.length === 1 ? "Un dessin garde un défaut" : `${r.restes.length} dessins gardent un défaut`} après une reprise : ${r.restes.map((x) => x.defauts.join(" ; ")).join(" ; ").replace(/[.\s]+$/, "")}.` : ""} Rien n'est encore codé : dis-moi si c'est bon, ou ce que tu veux changer, avec tes mots.`, `Your home page drawings: ${r.plan.sections.length} sections, desktop and phone. Nothing is coded yet: tell me if they work for you, or what to change.`) };
    const c = r.controle, boutique = p.business !== "services", defauts = c.captures.filter((x) => x.debordement || x.horsEcran.length || x.manquantes || (boutique && x.panier === false) || (!boutique && x.panier === true) || x.produitsAbsents?.length || x.photosRecadrees?.length);
    return { ok: true, data: { images: r.images, idee: r.plan.idee, sections: r.plan.sections, juge: r.juge, controle: { erreursShopify: c.erreurs, avertissements: c.avertissements, exemples: c.exemples, ...(c.logo ? { logo: c.logo.length ? c.logo : "les vrais fichiers du logo, dans l'en-tête et dans le pied de page" } : {}), affichage: c.captures.map((x) => ({ appareil: x.appareil, debordement: x.debordement, horsEcran: x.horsEcran, imagesManquantes: x.manquantes, photosTropRecadrees: x.photosRecadrees ?? [], ...(boutique ? { panierDansEnTete: x.panier !== false, produitsAbsents: x.produitsAbsents ?? [] } : { panierEnTropDansEnTete: x.panier === true }) })) }, notes: r.notes },
      hint: `Les dessins et le code affiché (téléphone, ordinateur) te sont joints : regarde-les toi-même avant d'en parler, et dis franchement ce qui ne va pas (photo qui coupe le sujet, texte illisible, élément qui gêne, phrase qui promet ce que le client ne fait pas).${c.logo?.length ? " Le contrôle du logo a trouvé un défaut (controle.logo) : dis-le-lui simplement, son logo validé ne change pas." : ""}`,
      summary: L(`Ton accueil : ${r.plan.sections.length} sections (${r.plan.sections.join(", ")}). Contrôle de Shopify : ${c.erreurs ? `${c.erreurs} erreur(s)` : "aucune erreur"}. ${c.logo?.length ? `Logo à revoir : ${c.logo.join(" ; ")}. ` : ""}${r.photosRefusees?.length ? `Photos refusées au contrôle de fidélité (vraie photo posée à la place) : ${r.photosRefusees.length}. ` : ""}Affichage : ${defauts.length ? `à revoir sur ${defauts.map((x) => x.appareil).join(", ")}` : "rien ne déborde sur téléphone, tablette et ordinateur"}.`, "Your home page.") };
  },
};

export const dessinTools: AgentTool[] = [dessinTool, dessinVoirTool];
