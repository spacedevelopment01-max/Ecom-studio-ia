/**
 * Étape « Les angles » du parcours SINA (lot 3, 16 novembre 2026) : proposer les trois angles, puis enregistrer celui
 * que le client choisit. Une seule façon de faire : la chaîne de `angles-chain.ts` (trois stratèges séparées, un juge
 * à part, un lecteur qui ne sait rien), en tâche de fond. Un seul accord du client pour toute l'étape.
 */
import { z } from "zod";
import { enqueue, pendingJob } from "../../jobs";
import { L } from "../../i18n-server";
import type { AgentTool, ToolContext } from "../types";
import { acquis, journeyOf, setStep, updateJourney } from "../journey";
import { brandStudyOf, chooseAngle, type SinaAngles } from "../angles";
import { ANGLE_ROLE_LABEL, roleOf, shownAngles } from "../angle-roles";
import { MIN_QUOTES, SINA_ANGLES_JOB, anglesQuote } from "../angles-chain";
import { project } from "./common";
import { anglesV2Allume } from "../angles-v2/reglage";
import { devisDesAnglesV2 } from "../angles-v2/devis";
import { lireDossier } from "../angles-v2/dossier";
import { SINA_ANGLES_V2_JOB } from "../angles-v2/chaine";
import { ficheDesAngles } from "../angles-v2/consignes";
import { explicationDesAngles } from "../angles-v2/explication";
import { coutProbableTu } from "../../ai/budget-pct";
import { loadProject } from "../../projects";
import { activeStrategy, publicationsHorsAngle, retirerLAngle } from "../../marketing-strategy";
import { rouvrir } from "../verrous";
import { marquePrete } from "../construction";
import { siteDuClient } from "../custom-theme/site-du-client";
import { siteDessine } from "../dessin/etat";
import { groupesCrees } from "../posts-plan";

/**
 * Ce que SINA dit de ses angles après leur relecture : un angle dont elle doute est montré avec son doute, à la
 * première personne ; ce qu'elle n'a pas pu vérifier est dit aussi. Jamais « le juge », jamais « la stratège ».
 */
export function anglesDoubtHint(angles: SinaAngles): string {
  const doubts = shownAngles(angles).filter((a) => a.doubt);
  const out: string[] = [];
  if (doubts.length) out.push(`Tu doutes de ${doubts.length > 1 ? "ces angles" : "cet angle"} et tu le dis franchement au client, à la première personne, sans jamais parler de juge ni de relecteur : ${doubts.map((a) => `« ${a.title} » (${a.doubt})`).join(" ; ")}. Propose-lui de le reprendre s'il le veut. Le choix reste le sien.`);
  if (angles.issues?.length) out.push(`À dire honnêtement au client, en mots simples : ${angles.issues.join(" ; ")}`);
  return out.length ? ` ${out.join(" ")}` : "";
}

/** Ce que SINA lit de ses trois angles (les cartes sont affichées au client par le fil). */
function readyResult(angles: SinaAngles) {
  const shown = shownAngles(angles), role = (id: string) => { const r = roleOf(angles, id); return r ? `${ANGLE_ROLE_LABEL[r].fr.toLowerCase()} ` : ""; };
  const recommended = shown.find((a) => a.id === angles.recommendedId);
  return {
    ok: true,
    summary: L(`${shown.length} angles prêts : ${shown.map((a) => `${role(a.id)}« ${a.title} »`).join(" ; ")}.${recommended ? ` Recommandé : « ${recommended.title} ».` : ""}`, "Angles ready."),
    hint: `Identifiants pour angles.choose : ${shown.map((a) => `${a.id} = « ${a.title} »`).join(" ; ")}.${angles.reserve?.length ? ` ${angles.reserve.length} autre(s) angle(s) gardé(s) restent en réserve pour ses publications et ses publicités : ne les propose pas comme choix.` : ""}${anglesDoubtHint(angles)}`,
    data: { angles: shown.map((a) => ({ id: a.id, role: roleOf(angles, a.id), titre: a.title, client: a.client?.name, personne: a.person ?? a.audience, accroche: a.message, emotion: a.emotion, promesse: a.promise, aConfirmer: a.proofsToConfirm, ...(a.doubt ? { doute: a.doubt } : {}) })), recommande: angles.recommendedId, pourquoi: angles.recommendation },
  };
}

type ProposeArgs = { redo?: string };

// ---------------------------------------------------------------- méthode retenue (réglage sina.angles.v2)

/** Les trois stratégies sont-elles à créer (payant) ? La recherche n'est comptée que si l'étude n'est pas déjà gardée. */
function aCreerV2(ctx: ToolContext, a: ProposeArgs | undefined) {
  const j = journeyOf(ctx.conversationId), v2 = j.angles?.methode === "v2" && !!j.angles.shown?.length;
  return { j, create: !v2 || !!a?.redo };
}
function estimateV2(ctx: ToolContext, a: ProposeArgs | undefined) {
  const { create } = aCreerV2(ctx, a);
  if (!create) return { maxMicro: 0, label: L("lecture de tes stratégies", "reading your strategies") };
  const d = devisDesAnglesV2({ avecRecherche: !ctx.projectId || !lireDossier(ctx.projectId).etude });
  if (!d) return { maxMicro: 0, label: L("tes 3 angles marketing (indisponible)", "your 3 marketing angles (unavailable)") };
  return { maxMicro: d.maxMicro, probableMicro: d.probableMicro, label: a?.redo ? L("3 nouveaux angles marketing", "3 new marketing angles") : L("tes 3 angles marketing", "your 3 marketing angles") };
}
function runV2(ctx: ToolContext, a: ProposeArgs) {
  const p = project(ctx);
  const { j, create } = aCreerV2(ctx, a);
  if (!marquePrete(ctx.projectId, j)) return { ok: false, summary: L("La marque doit être validée avant les angles.", "Validate the brand first.") };
  if (pendingJob(p.id, SINA_ANGLES_V2_JOB)) return { ok: false, summary: L("Tes angles sont déjà en cours de création : attends-les.", "Your angles are already being created.") };
  if (!create) return { ok: true, summary: L(`Tes trois stratégies sont prêtes : ${j.angles!.list.map((x) => `« ${x.title} »`).join(" ; ")}.`, "Your three strategies are ready."), hint: `Identifiants pour angles.choose : ${j.angles!.list.map((x) => `${x.id} = « ${x.title} »`).join(" ; ")}.` };
  // Avant toute dépense, le client sait ce qu'est un angle marketing (demande du propriétaire du 28 novembre 2026).
  if (!j.anglesExpliques && !a.redo) return { ok: false, summary: L("Explique-lui d'abord ce qu'est un angle marketing.", "Explain first what a marketing angle is."), hint: "Appelle angles.expliquer (gratuit), dis-lui l'explication, et laisse-le choisir d'en faire ou non avant de lancer quoi que ce soit.", internal: true };
  if (j.steps[4]?.status === "done" && !a.redo) return { ok: false, summary: L("L'angle est déjà choisi.", "The angle is already chosen."), hint: "Pour en changer : angles.choose avec une autre des trois stratégies, ou une nouvelle proposition (angles.propose avec redo = les mots du client)." };
  const d = devisDesAnglesV2({ avecRecherche: !lireDossier(p.id).etude });
  if (!d) return { ok: false, summary: L("La création de tes angles n'est pas disponible pour l'instant (un réglage du Studio manque). Rien n'a été décompté.", "Angle creation is unavailable for now.") };
  const round = (j.angles?.methode === "v2" ? j.angles.round ?? 0 : 0) + 1;
  const job = enqueue({
    userId: ctx.user.id, projectId: p.id, type: SINA_ANGLES_V2_JOB, label: L("3 angles marketing (SINA)", "3 marketing angles (SINA)"),
    payload: { projectId: p.id, conversationId: ctx.conversationId, capMicro: d.maxMicro, round, ...(a.redo ? { guidance: a.redo } : {}) },
    maxAttempts: 1, idempotencyKey: `syna:${ctx.runId}:angles-v2:${round}`,
  });
  updateJourney(ctx.conversationId, (x) => { x.sansAngle = undefined; setStep(x, 4, "doing"); });
  return { ok: true, jobs: [job.id], data: {}, summary: L("Création de tes trois angles lancée (une dizaine de minutes : je fais une vraie recherche sur ton marché, je vérifie ce qu'elle dit, j'imagine trois façons de vendre ta marque, puis je les relis). Je reprends quand c'est prêt.", "Creating your three angles (about ten minutes).") };
}

const explainTool: AgentTool<Record<string, never>> = {
  name: "angles.expliquer", module: "stratégie", kind: "read", needsProject: true,
  description: "Angles, avant toute dépense (gratuit) : l'explication d'un angle marketing appliquée à son activité, avec le coût probable. Dis-la en mots simples, puis il choisit : angles.propose ou angles.passer.",
  args: z.object({}).strict(),
  run: (ctx) => {
    if (!anglesV2Allume()) return { ok: false, summary: L("Cette façon de présenter les angles n'est pas encore ouverte.", "Not available yet."), internal: true };
    const p = project(ctx), j = journeyOf(ctx.conversationId);
    if (!marquePrete(ctx.projectId, j)) return { ok: false, summary: L("La marque doit être validée avant les angles.", "Validate the brand first.") };
    const d = devisDesAnglesV2({ avecRecherche: !lireDossier(p.id).etude });
    const cout = d ? coutProbableTu(ctx.user.id, d.probableMicro, p.id) : L("une part de ton budget IA du mois", "a share of your monthly AI budget");
    const texte = explicationDesAngles(ficheDesAngles(j, p.id), cout);
    updateJourney(ctx.conversationId, (x) => { x.anglesExpliques = { at: Date.now() }; });
    return {
      ok: true, summary: texte, data: { explication: texte, coutProbable: cout, choix: [L("Je veux mes trois angles", "I want my three angles"), L("Je ne veux pas d'angle", "I don't want angles")] },
      hint: "Dis-lui cette explication (tu peux la raccourcir, jamais ajouter un exemple tiré d'un autre projet), puis pose UNE question avec ces deux choix. S'il veut ses angles : angles.propose. S'il n'en veut pas : angles.passer avec ses mots.",
    };
  },
};

/**
 * CE QUI PARLE ENCORE À SES CLIENTS D'AVANT (23 décembre 2026) : il change d'angle, ou y renonce, et son site, ses publications et ses
 * publicités restent écrits pour les autres. SINA le lui dit et propose par quoi commencer ; rien ne se refait sans son accord.
 */
function dejaFaitPourEux(projectId: string, j: ReturnType<typeof journeyOf>): { liste: string[]; suite: string } {
  const site = !!siteDuClient(projectId), dessins = !site && !!siteDessine(projectId), reste = (j.posts?.groups.length ?? 0) - groupesCrees(j.posts).length;
  const pretes = (() => { try { return publicationsHorsAngle(projectId).size; } catch { return 0; } })();
  const liste = [site ? "son site" : dessins ? "les dessins de son site" : "", reste > 0 ? "son plan de publications" : "", pretes ? `${pretes > 1 ? `${pretes} publications déjà prêtes, qui attendront` : "une publication déjà prête, qui attendra"} qu'il les relise avant de partir` : "", j.ads?.count ? "ses publicités préparées" : ""].filter(Boolean);
  const suite = [reste > 0 ? "Son plan de publications se réécrit (posts.plan) ou se reprend, gratuitement (posts.corriger)." : "", site ? "Sur son site, commence par le haut de l'accueil et les titres." : dessins ? "Ses dessins se retouchent (site.dessiner, retouches)." : ""].filter(Boolean).join(" ");
  return { liste, suite };
}

const skipTool: AgentTool<{ mots: string }> = {
  name: "angles.passer", module: "stratégie", kind: "write", needsProject: true,
  description: "Angles (gratuit) : il ne veut pas d'angle, ou plus de celui choisi. Enregistre son choix (mots = ses mots exacts) ; tu continues avec sa marque seule ; il pourra les demander plus tard. Jamais à sa place.",
  args: z.object({ mots: z.string().min(2).max(500) }).strict(),
  run: (ctx, a) => {
    if (!anglesV2Allume()) return { ok: false, summary: L("Cette façon de passer les angles n'est pas encore ouverte.", "Not available yet."), internal: true };
    const p = project(ctx), j = journeyOf(ctx.conversationId);
    if (!marquePrete(ctx.projectId, j)) return { ok: false, summary: L("La marque doit être validée avant les angles.", "Validate the brand first.") };
    // Il en avait choisi un et n'en veut plus : ses mots, tels quels, rouvrent l'étape ; l'angle n'est plus suivi nulle part.
    const avant = j.angleChoice ? j.angles?.list.find((x) => x.id === j.angleChoice!.id)?.title ?? j.angleChoice.id : null;
    if (avant) {
      const r = rouvrir(ctx.conversationId, "angle", a.mots);
      if (!r.ok) return { ok: false, internal: true, summary: r.raison };
      retirerLAngle(p.id);
    }
    updateJourney(ctx.conversationId, (x) => { x.sansAngle = { at: Date.now(), mots: a.mots.trim() }; x.angleChoice = undefined; setStep(x, 4, "skipped"); if (x.steps[5]?.status !== "done") setStep(x, 5, "todo"); });
    if (avant) return {
      ok: true, summary: L(`C'est noté : plus d'angle marketing. « ${avant} » n'est plus suivi ; je continue avec ta marque seule.`, "Noted: no marketing angle any more."),
      hint: (() => { const f = dejaFaitPourEux(p.id, journeyOf(ctx.conversationId)); return `Ce qui est déjà fait (${f.liste.join(", ") || "son site, ses publications"}) garde les mots écrits pour cette clientèle : dis-le-lui en une phrase et propose de relire ce qui s'adressait à elle.${f.suite ? ` ${f.suite}` : ""} Ses stratégies restent gardées : il peut en reprendre une quand il veut.`; })(),
      changes: [{ module: "stratégie", object: L("angle marketing", "marketing angle"), summary: L(`« ${avant} » retiré, à la demande du client`, "removed, at the client's request"), before: avant, after: { sansAngle: true }, verified: !journeyOf(ctx.conversationId).angleChoice }],
    };
    return {
      ok: true, summary: L("C'est noté : pas d'angle marketing pour l'instant. Je continue avec ta marque seule, et tu pourras me demander tes angles quand tu veux.", "Noted: no marketing angle for now."),
      changes: [{ module: "stratégie", object: L("angles marketing", "marketing angles"), summary: L("pas d'angle, à la demande du client", "no angle, at the client's request"), after: { sansAngle: true }, verified: journeyOf(ctx.conversationId).steps[4]?.status === "skipped" }],
    };
  },
};
/** Les trois angles sont-ils à créer (payant), ou déjà prêts (lecture gratuite) ? */
const toCreate = (ctx: ToolContext, a: ProposeArgs | undefined) => { const j = journeyOf(ctx.conversationId); return { j, create: !j.angles?.shown?.length || !!a?.redo }; };

const proposeTool: AgentTool<ProposeArgs> = {
  name: "angles.propose", module: "stratégie", kind: "generate", needsProject: true,
  description: "Étape des angles : crée les trois angles marketing du client, pour trois clientèles différentes, avec la même marque et la même offre ; chacun est relu avant d'être montré. Tâche de fond de quelques minutes. Payant : la carte d'accord montre le prix ; un seul accord pour l'étape. Angles prêts : sans argument, cet outil les relit gratuitement. redo = sa demande, avec SES mots, pour une nouvelle proposition (payant ; la recherche n'est pas refaite).",
  args: z.object({ redo: z.string().min(8).max(1500).optional() }).strict(),
  estimate: (ctx, a) => {
    if (anglesV2Allume()) return estimateV2(ctx, a);
    const { j, create } = toCreate(ctx, a);
    // Lire des angles prêts est gratuit et ne demande jamais d'accord.
    if (!create) return { maxMicro: 0, label: L("lecture de tes angles", "reading your angles") };
    const listen = (brandStudyOf(j)?.quotes.length ?? 0) < MIN_QUOTES;
    return { ...anglesQuote({ listen }), label: a?.redo ? L("3 nouveaux angles marketing", "3 new marketing angles") : L("tes 3 angles marketing", "your 3 marketing angles") };
  },
  preview: (_ctx, a) => anglesV2Allume() ? (a.redo ? L("Trois nouvelles stratégies, d'après ta demande (ta recherche n'est pas refaite).", "Three new strategies, as you asked.") : L("Une vraie recherche sur ton marché, vérifiée, puis trois stratégies pour trois clientèles différentes.", "Real market research, checked, then three strategies for three different kinds of customers.")) : (a.redo ? L("Trois nouveaux angles, d'après ta demande.", "Three new angles, as you asked.") : L("Tes trois angles : un sûr, un d'émotion, un audacieux.", "Your three angles: a safe one, an emotional one, a bold one.")),
  run: (ctx, a) => {
    if (anglesV2Allume()) return runV2(ctx, a);
    const p = project(ctx);
    const { j, create } = toCreate(ctx, a);
    if (!marquePrete(ctx.projectId, j)) return { ok: false, summary: L("La marque doit être validée avant les angles.", "Validate the brand first.") };
    if (pendingJob(p.id, SINA_ANGLES_JOB)) return { ok: false, summary: L("Tes angles sont déjà en cours de création : attends-les.", "Your angles are already being created.") };
    if (!create) return readyResult(j.angles!);
    if (j.steps[4]?.status === "done" && !a.redo) return { ok: false, summary: L("L'angle est déjà choisi.", "The angle is already chosen."), hint: "Pour en changer : angles.choose avec un autre des trois angles, ou une nouvelle proposition (angles.propose avec redo = les mots du client)." };
    const quote = anglesQuote(), round = (j.angles?.round ?? 0) + 1;
    const job = enqueue({
      userId: ctx.user.id, projectId: p.id, type: SINA_ANGLES_JOB, label: L("3 angles marketing (SINA)", "3 marketing angles (SINA)"),
      payload: { projectId: p.id, conversationId: ctx.conversationId, capMicro: quote.maxMicro, ...(a.redo ? { guidance: a.redo } : {}) },
      maxAttempts: 1, idempotencyKey: `syna:${ctx.runId}:angles:${round}`,
    });
    updateJourney(ctx.conversationId, (x) => setStep(x, 4, "doing"));
    return { ok: true, jobs: [job.id], data: {}, summary: L("Création de tes trois angles lancée (quelques minutes : je relis ce que disent tes acheteurs, j'écris les angles, puis je les relis un par un). Je reprends quand c'est prêt.", "Creating your three angles (a few minutes).") };
  },
};

const chooseTool: AgentTool<{ angleId: string }> = {
  name: "angles.choose", module: "stratégie", kind: "write", needsProject: true,
  description: "Étape des angles : enregistre l'angle CHOISI PAR LE CLIENT (jamais à sa place), parmi ceux montrés (angleId = l'identifiant de la carte). Il devient le fil conducteur de son site, de ses publications et de ses publicités ; les autres restent en réserve. Il peut changer d'avis plus tard. Gratuit.",
  args: z.object({ angleId: z.string().min(1).max(40) }).strict(),
  run: (ctx, a) => {
    const p = project(ctx);
    const j = journeyOf(ctx.conversationId);
    const choosable = j.angles ? shownAngles(j.angles) : [];
    const angle = choosable.find((x) => x.id === a.angleId);
    if (!angle) return { ok: false, summary: L(`Angle inconnu : ${a.angleId} ; choisis parmi ${choosable.map((x) => x.id).join(", ") || "(aucun angle encore)"}.`, "Unknown angle.") };
    // L'angle suivi jusqu'ici (une nouvelle proposition efface son choix du parcours, jamais la stratégie en service).
    const avant = (() => { try { return activeStrategy(p.id)?.angle.title ?? null; } catch { return null; } })();
    const dejaLoin = ["done", "skipped"].includes(j.steps[5]?.status ?? "");
    const r = chooseAngle(p.id, j, angle.id, `syna-${ctx.runId}-angle-${j.angles?.round ?? 1}-${angle.id}`);
    if (r.ok) updateJourney(ctx.conversationId, (x) => { x.angleChoice = { id: angle.id, ids: [angle.id], at: Date.now() }; setStep(x, 4, "done"); if (x.steps[5]?.status !== "done") setStep(x, 5, "todo"); });
    return {
      ok: r.ok,
      summary: r.ok
        ? L(`Angle choisi : « ${angle.title} ».${dejaLoin ? "" : " L'étape des angles est validée. Prochaine étape : l'activité."}`, "Angle chosen.")
        : L(`L'angle n'a pas pu être enregistré${r.error ? ` (${r.error})` : ""}.`, "The angle could not be saved."),
      ...((): { hint?: string } => {
        const f = r.ok && avant !== angle.title ? dejaFaitPourEux(p.id, journeyOf(ctx.conversationId)) : null, dits = [
          f?.liste.length ? `Ce qui est déjà fait ne parle pas encore à ces clients-là${avant ? ` (il visait « ${avant} »)` : ""} : ${f.liste.join(", ")}. Dis-le-lui en une phrase et propose par quoi commencer ; rien ne se refait sans son accord.${f.suite ? ` ${f.suite}` : ""}` : "",
          r.ok && angle.proofsToConfirm.length ? `Cet angle a des informations à confirmer : ${angle.proofsToConfirm.join(" ; ")}. Demande-les au client quand tu en auras besoin (une à la fois) ; rien de cela n'est écrit sans sa réponse.` : ""].filter(Boolean);
        return dits.length ? { hint: dits.join(" ") } : {};
      })(),
      changes: [{ module: "stratégie", object: L("angle marketing", "marketing angle"), summary: angle.title, after: [angle.id], verified: r.ok }],
    };
  },
};

export const angleTools: AgentTool[] = [explainTool, proposeTool, chooseTool, skipTool];
