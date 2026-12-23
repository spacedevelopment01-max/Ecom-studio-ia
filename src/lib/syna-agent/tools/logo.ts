/**
 * Les outils du logo, méthode des graphistes (24 novembre 2026, plan accepté par le chef d'orchestre).
 *  - logo.choisir : gratuit. Le client choisit ses esquisses (au plus N : 2, 3 ou 4 selon son forfait ; moins est permis).
 *    Un numéro inconnu ou refusé est refusé. Couvert par l'accord de l'étape « La marque », il lance les finalisations.
 *  - logo.autre : « un autre logo » après le choix, c'est d'abord une autre des esquisses déjà montrées (seule la
 *    finalisation est payée). Sur son budget, avec une carte. Une fois les planches faites, le logo fini se pose sur la
 *    planche dite (`planche`), jamais redessiné ensuite.
 *  - logo.pistes : « d'autres pistes » : de nouvelles planches avec « Évite ces pistes déjà présentées : … », la
 *    numérotation continue. Sur son budget, avec une carte. Avec `planche` : la recherche se fait pour le nom de cette
 *    planche-là (les anciens projets, dont chaque planche a son propre nom, passent aussi par ici : une seule façon de
 *    faire un logo, l'ancienne série est retirée).
 *  Une planche à laquelle il manque son logo se finit par ces deux outils à la charge du Studio (« À ma charge : 0 % ») :
 *  c'est une reprise du travail de SINA, jamais comptée au client.
 *  - logo.couleurs : un changement de couleur demandé par le client lui-même, une fois les logos finis : une retouche sur
 *    sa demande, sur son budget, avec une carte.
 *  La phrase sous le nom (24 novembre 2026 au soir, « si le client veux le slogan de la 5 et le logo 1, sina doit pouvoir
 *  le faire ») : logo.choisir (`phrases`) et logo.autre (`phrase`) prennent, pour un logo, la phrase d'une autre esquisse
 *  (seulement si son orthographe est sûre), aucune phrase, ou la sienne, qui doit figurer mot pour mot dans ses messages.
 *  Sans rien de lui, la règle d'avant reste.
 * Aucun outil ne pose de question sur le contenu d'un logo (règle du 23 novembre 2026, toujours vraie).
 */
import { z } from "zod";
import { L } from "../../i18n-server";
import { enqueue, pendingJob } from "../../jobs";
import type { AgentTool, ToolContext, ToolResult } from "../types";
import { enPlat, entendu } from "../cerveau/paroles";
import { journeyOf, planchesIncompletes, updateJourney, type Journey } from "../journey";
import { nameIssues, ROUTE_KEYS } from "../brand-routes";
import { project } from "./common";
import { lastMessages } from "../store";
import { phraseVoulue, type PhraseChoisie } from "../phrase-sous-le-nom";
import { controleDesPhrases, type PhraseDuClient, controleDuChoix, devisDeLaRecherche, devisDesFinalisations, devisDesPistes, devisDUneAutreEsquisse, devisDesAmeliorations, esquissesAChoisir, messageDuChoix, type EtatGraphistes } from "../logo-graphistes";
import { planOfProject } from "../../plan-gates";
import { lancerLesPlanches, LOGO_GRAPHISTES_JOB } from "../logo-graphistes-tache";
import { dejaFini } from "../logo-ameliore";
import { devisDesPlanchesDeMarque } from "../planche-de-marque-tache";
import { memeNomQue, nomDessine, nomPourLaPlanche, numeroDeSonLogo, plancheDuLogo } from "../planche-qui-suit";
import { devisDePlanchesNeuves, lotDeCote, lotDesLogos, mettreDeCote, nomDuMoment, remettre, resteDeLAccord } from "../planches-de-cote";
import { SINA_BRAND_JOB } from "../brand-chain";

const etatDe = (ctx: ToolContext) => journeyOf(ctx.conversationId).graphistes;
const PAS_D_ESQUISSES = { ok: false, summary: L("Il n'y a pas encore d'esquisses de logo à choisir.", "There are no logo sketches to choose yet.") };

function lancer(ctx: ToolContext, payload: Record<string, unknown>, label: string, cle: string) {
  const p = project(ctx);
  if (pendingJob(p.id, LOGO_GRAPHISTES_JOB)) return null;
  return enqueue({ userId: ctx.user.id, projectId: p.id, type: LOGO_GRAPHISTES_JOB, label, payload: { projectId: p.id, conversationId: ctx.conversationId, ...payload }, maxAttempts: 1, idempotencyKey: `syna:${ctx.runId}:logo:${cle}` });
}
const DEJA = { ok: false, summary: L("Un travail sur ton logo est déjà en cours : attends-le.", "A logo job is already running.") };

/** Ce qui est noté pour la phrase de chaque logo, dit simplement (vide sans choix du client). */
function resumeDesPhrases(phrases: Record<string, PhraseChoisie>): string {
  const parts = Object.entries(phrases).sort(([x], [y]) => Number(x) - Number(y)).map(([logo, p]) => "aucune" in p
    ? L(`le logo ${logo} sans phrase`, `logo ${logo} with no line`)
    : "de" in p ? L(`le logo ${logo} avec la phrase de l'esquisse ${p.de}, « ${p.texte} »`, `logo ${logo} with the line from sketch ${p.de}, “${p.texte}”`)
      : L(`le logo ${logo} avec ta phrase, mot pour mot : « ${p.texte} »`, `logo ${logo} with your line, word for word: “${p.texte}”`));
  return parts.length ? ` ${L("Noté aussi :", "Also noted:")} ${parts.join(" ; ")}.` : "";
}

/** Les derniers messages du client, pour vérifier que sa phrase à lui est reprise mot pour mot. */
const motsDuClient = (ctx: ToolContext): string[] => lastMessages(ctx.conversationId, 40).filter((m) => m.role === "user").map((m) => String(m.content?.text ?? ""));

/**
 * La phrase de chaque logo, dite en court à SINA (clé : le logo) : un numéro = la phrase de cette esquisse, toutes ses
 * lignes dans l'ordre ; « 5:1 » ou « 5:1,3 » = seulement ces lignes-là de sa phrase (25 novembre 2026 : le texte sous le nom peut
 * avoir plusieurs lignes) ; « aucune » = sans phrase ; tout autre texte = ses mots à lui, mot pour mot, « / » entre ses
 * lignes. Traduit ici dans la forme contrôlée par le code.
 */
const PhraseCourte = z.union([z.number().int(), z.string()]);
const PhrasesCourtes = z.record(z.string(), PhraseCourte);
type PhraseCourteDite = z.infer<typeof PhraseCourte>;
/** « 5:1 » ou « 5:1,3 » : les lignes 1 (et 3) de la phrase de l'esquisse 5. */
const DES_LIGNES = /^\s*(\d+)\s*:\s*(\d+(?:\s*,\s*\d+)*)\s*$/;
export function phrasesDites(p: Record<string, PhraseCourteDite> | undefined): PhraseDuClient[] {
  return Object.entries(p ?? {}).map(([logo, v]) => {
    const l = typeof v === "string" ? DES_LIGNES.exec(v) : null;
    return { logo: Number(logo), ...(typeof v === "number" ? { de: v } : l ? { de: Number(l[1]), lignes: l[2].split(",").map(Number) } : /^aucune$/i.test(v.trim()) ? { aucune: true as const } : { texte: v }) };
  });
}

/** Ses esquisses choisies qui n'ont pas encore leur logo fini (un logo amélioré l'est déjà). */
const aFinirParmi = (etat: EtatGraphistes, choix: readonly number[]): number[] => choix.filter((n) => !dejaFini(etat.logos?.find((l) => l.numero === n), phraseVoulue(etat.phrases?.[String(n)])));
/**
 * Ce que son choix coûte. L'accord de l'étape couvre ses logos finis et leurs planches, une fois ; ensuite (« en fait je prends le 4
 * et le 9 », ses planches déjà là), les nouveaux logos et leurs planches ont leur prix, dit avant (22 décembre 2026 : ils repartaient
 * sans carte, et les nouvelles planches n'arrivaient jamais).
 */
function devisDuChoix(j: Journey, choix: readonly number[]): { finalisationsMicro: number; planchesMicro: number; planchesStudioMicro: number; maxMicro: number; probableMicro: number; aFinir: number[] } | null {
  const etat = j.graphistes, reste = resteDeLAccord(j);
  if (!etat || !reste) return null;
  const aFinir = aFinirParmi(etat, choix), f = devisDesFinalisations(Math.max(1, aFinir.length)), n = reste.planches ? null : devisDePlanchesNeuves(choix.length, j.nomsDeLaMarque?.atelier);
  if (reste.planches && aFinir.length <= reste.logos) return null;
  const logos = aFinir.length ? f : { maxMicro: 0, probableMicro: 0 };
  return { finalisationsMicro: logos.maxMicro, planchesMicro: n?.planchesMicro ?? j.accordGraphistes!.planchesMicro, planchesStudioMicro: n?.planchesStudioMicro ?? j.accordGraphistes!.planchesStudioMicro ?? 0, maxMicro: logos.maxMicro + (n?.planchesMicro ?? 0), probableMicro: logos.probableMicro + (n?.probableMicro ?? 0), aFinir };
}

const choisirTool: AgentTool<{ esquisses: number[]; phrases?: Record<string, PhraseCourteDite> }> = {
  name: "logo.choisir", module: "marque", kind: "write", needsProject: true,
  description: "Esquisses PAR LE CLIENT (de 2 au max du forfait). phrases s'il le dit : n° d'esquisse, 5:1 (ligne 1), « aucune », ses mots (/ en lignes). Gratuit ; lance les logos.",
  args: z.object({ esquisses: z.array(z.number().int().min(1)).min(1).max(8), phrases: PhrasesCourtes.optional() }).strict(),
  gratuitDOrdinaire: true,
  estimate: (ctx, a) => {
    const j = journeyOf(ctx.conversationId), etat = j.graphistes, choix = [...new Set(a.esquisses)].sort((x, y) => x - y), gratuit = { maxMicro: 0, label: L("le choix de tes esquisses", "your sketch choice") };
    if (!etat?.esquisses.length || etat.planche || j.identityChoice || controleDuChoix(etat, choix) || lotDesLogos(j, etat.nom, choix)) return gratuit;
    const d = devisDuChoix(j, choix);
    if (!d) return gratuit;
    return { maxMicro: d.maxMicro, probableMicro: d.probableMicro, label: resteDeLAccord(j)!.planches
      ? L(`${d.aFinir.length > 1 ? "les logos finis des esquisses" : "le logo fini de l'esquisse"} ${d.aFinir.join(" et ")}`, "the finished logos of these sketches")
      : L(`de nouvelles planches de marque avec les esquisses ${choix.join(" et ")} : leurs logos finis, puis une planche chacun. Celles d'aujourd'hui sont rangées de côté, tu peux y revenir gratuitement`, "new brand boards with these sketches; today's boards are kept aside") };
  },
  run: (ctx, a) => {
    const j = journeyOf(ctx.conversationId), etat = j.graphistes, p = project(ctx);
    if (!etat?.esquisses.length) return PAS_D_ESQUISSES;
    // Une recherche pour une seule planche : son esquisse se finit par logo.autre (elle devient le logo de cette planche).
    if (etat.planche) return { ok: false, internal: true, summary: `Ces esquisses sont pour la planche ${etat.planche} : le client en choisit une, finis-la avec logo.autre (esquisse = son numéro, planche = ${etat.planche}).` };
    if (j.identityChoice) return { ok: false, internal: true, summary: "Sa marque est déjà choisie : une autre de ses esquisses devient son logo avec logo.autre (esquisse = son numéro), et sa planche se refait avec lui." };
    const faute = controleDuChoix(etat, a.esquisses);
    if (faute) return { ok: false, summary: faute };
    const choix = [...new Set(a.esquisses)].sort((x, y) => x - y), planchesLa = !!j.identities?.list.length;
    // La phrase sous le nom, au choix du client : celle d'une autre esquisse (orthographe sûre), aucune, ou la sienne mot pour mot.
    const dites = phrasesDites(a.phrases);
    const ph = controleDesPhrases(etat, choix, dites, dites.some((x) => x.texte != null) ? motsDuClient(ctx) : []);
    if (!ph.ok) return { ok: false, summary: ph.faute, ...(ph.interne ? { internal: true } : {}) };
    if (planchesLa && [...(etat.choix ?? [])].sort((x, y) => x - y).join() === choix.join() && !dites.length) return { ok: true, summary: L("Tes planches sont déjà faites avec ces esquisses : elles sont juste au-dessus.", "Your boards already use these sketches.") };
    if ((planchesLa || j.accordGraphistes?.planchesLancees) && (pendingJob(p.id, SINA_BRAND_JOB) || pendingJob(p.id, LOGO_GRAPHISTES_JOB))) return { ok: false, internal: true, summary: "Ses planches se préparent encore : son nouveau choix se lance quand elles sont là." };
    // Il revient à deux esquisses dont les planches sont faites : elles reviennent, sans rien repayer.
    const lot = planchesLa ? lotDesLogos(j, etat.nom, choix) : undefined;
    if (lot) { updateJourney(ctx.conversationId, (x) => remettre(x, lot)); return { ok: true, data: { remis: "planches" }, summary: L(`Tes planches avec les esquisses ${choix.join(" et ")} étaient déjà faites : je te les ai remises, telles quelles.`, "These boards were already made: they are back.") }; }
    const d = devisDuChoix(j, choix);
    updateJourney(ctx.conversationId, (x) => {
      const g = x.graphistes!;
      if (d) {
        if (planchesLa) mettreDeCote(x, true);
        x.identities = undefined;
        x.accordGraphistes = { ...x.accordGraphistes!, count: choix.length, nomsMicro: 0, rechercheMicro: 0, finalisationsMicro: d.finalisationsMicro, planchesMicro: d.planchesMicro, planchesStudioMicro: d.planchesStudioMicro, logosFinis: 0, planchesLancees: undefined, at: Date.now() };
      }
      x.graphistes = { ...g, choix, phrases: ph.phrases, ...(d ? { finalisationsAccordees: d.finalisationsMicro } : {}), at: Date.now() };
    });
    const devis = devisDesFinalisations(choix.length), couvert = !!d || (etat.finalisationsAccordees ?? 0) >= devis.maxMicro;
    // Tous ses logos sont déjà finis (il les a fait améliorer) : ses planches partent tout de suite.
    const direct = d && !d.aFinir.length ? lancerLesPlanches({ userId: ctx.user.id, projectId: p.id }, ctx.conversationId) : null;
    const job = direct ? { id: direct } : couvert ? lancer(ctx, { phase: "finalisation", numeros: choix, capMicro: d ? d.finalisationsMicro : etat.finalisationsAccordees, studioCapMicro: devis.studioMaxMicro }, L("Logos finis (SINA)", "Finished logos (SINA)"), `finalisation:${choix.join("-")}`) : null;
    return {
      ok: true, data: { choix, message: messageDuChoix(choix), ...(Object.keys(ph.phrases).length ? { phrases: ph.phrases } : {}) },
      summary: `${direct ? L(`${messageDuChoix(choix)} : c'est noté. Leurs logos sont déjà finis, je prépare leurs planches.`, "Noted. Preparing their boards.") : job ? L(`${messageDuChoix(choix)} : c'est noté. Je finis ${choix.length > 1 ? "ces logos" : "ce logo"} et je les relis avant de te les montrer.`, "Noted. I am finishing the logos.") : L(`${messageDuChoix(choix)} : c'est noté.`, "Noted.")}${resumeDesPhrases(ph.phrases)}`,
      ...(job ? { jobs: [job.id] } : couvert ? { hint: "Un travail sur son logo est déjà en cours : ses logos finis partiront quand il sera fini (relance logo.choisir avec les mêmes numéros)." } : { hint: "Les logos finis partent avec l'accord de l'étape « La marque » ; s'il n'est pas encore donné, la carte de cette étape le demande." }),
    };
  },
};

/**
 * La planche à laquelle il manque son logo (planche gardée de côté, ou marque finie sans logo). La finir est une reprise
 * du travail de SINA, comptée au client avec une carte, comme le reste (30 novembre 2026 : plus rien n'est à la charge du
 * Studio) ; seule la carte le dit (« finir ta planche »).
 */
export function logoAFinir(j: Journey, planche: string | undefined): boolean {
  if (!planche) return false;
  if (planchesIncompletes(j).some((x) => x.key === planche && x.manque.includes("logo"))) return true;
  return j.identityChoice?.key === planche && !!j.brandFinish?.manque?.includes("logo");
}
/** La planche qui recevra le logo fini : celle dite, sinon celle de la recherche, sinon l'identité choisie. */
const plancheVisee = (j: Journey, planche: string | undefined): string | undefined => planche ?? j.graphistes?.planche ?? (j.identities?.list.length ? j.identityChoice?.mix?.logo ?? j.identityChoice?.key : undefined);
/** Sa planche de marque montre déjà un logo : un autre posé dessus demande de la refaire, comprise dans la même carte. */
const plancheARefaire = (j: Journey, planche: string | undefined) => (planche && j.identities?.list.find((x) => x.key === planche)?.board?.planche?.image ? devisDesPlanchesDeMarque(1) : null);
const SANS_PLANCHE = { ok: false as const, internal: true, summary: "Les planches sont déjà faites : dis sur quelle planche poser le logo (planche = A, B, C ou D)." };
const PLANCHE = z.enum(ROUTE_KEYS).optional();

const autreTool: AgentTool<{ esquisse: number; planche?: (typeof ROUTE_KEYS)[number]; phrase?: PhraseCourteDite }> = {
  name: "logo.autre", module: "marque", kind: "generate", needsProject: true,
  description: "« Un autre logo » : finit une esquisse montrée. planche = celle qui le reçoit, planches faites. phrase : comme logo.choisir. Payant (carte), aussi si son logo manque.",
  args: z.object({ esquisse: z.number().int().min(1), planche: PLANCHE, phrase: PhraseCourte.optional() }).strict(),
  estimate: (ctx, a) => {
    // Un logo amélioré à sa demande est déjà fini : le poser ne coûte rien. Sa planche, une image, se refait avec lui, sur la même carte.
    const g = etatDe(ctx), j = journeyOf(ctx.conversationId), p = plancheARefaire(j, plancheVisee(j, a?.planche));
    if (a?.phrase == null && dejaFini(g?.logos?.find((l) => l.numero === a?.esquisse), phraseVoulue(g?.phrases?.[String(a?.esquisse)]))) return p ? { maxMicro: p.maxMicro, probableMicro: p.probableMicro, studioMaxMicro: p.studioMaxMicro, label: L("ta planche de marque refaite avec ce logo, déjà fini", "your brand board redone with this finished logo") } : { maxMicro: 0, probableMicro: 0, label: L("poser ce logo, déjà fini", "use this finished logo") };
    const d = devisDUneAutreEsquisse(), aFinir = logoAFinir(j, plancheVisee(j, a?.planche));
    if (p) return { maxMicro: d.maxMicro + p.maxMicro, probableMicro: d.probableMicro + p.probableMicro, studioMaxMicro: d.studioMaxMicro + p.studioMaxMicro, label: L("un autre logo, tiré d'une esquisse déjà vue, et ta planche de marque refaite avec lui", "another logo from a sketch already seen, and your brand board redone with it") };
    return { maxMicro: d.maxMicro, probableMicro: d.probableMicro, studioMaxMicro: d.studioMaxMicro, label: aFinir ? L("finir ta planche : son logo, tiré de l'esquisse choisie", "finish your board: its logo") : L("un autre logo, tiré d'une esquisse déjà vue", "another logo from a sketch already seen") };
  },
  run: (ctx, a) => {
    const j = journeyOf(ctx.conversationId), etat = j.graphistes;
    if (!etat?.esquisses.length) return { ...PAS_D_ESQUISSES, hint: "Sans esquisses : logo.pistes (avec planche = la planche, une fois les planches faites) cherche d'abord les pistes de son logo." };
    if (!etat.esquisses.some((e) => e.numero === a.esquisse)) return { ok: false, summary: L(`L'esquisse ${a.esquisse} n'a pas été montrée.`, "Unknown sketch.") };
    const planche = plancheVisee(j, a.planche);
    if (j.identities?.list.length && !planche) return SANS_PLANCHE;
    if (planche && j.identities?.list.length && !j.identities.list.some((x) => x.key === planche)) return { ok: false, summary: L(`Il n'y a pas de planche ${planche}.`, "Unknown board.") };
    // Une esquisse d'avant son nouveau nom se refait d'abord avec lui : finie telle quelle, elle porterait l'ancien.
    const nom = planche && j.identityChoice ? nomPourLaPlanche(j, planche) : undefined, dessine = nomDessine(etat, a.esquisse);
    if (nom && !memeNomQue(nom, dessine) && memeNomQue(nom, project(ctx).brand?.name)) return { ok: false, internal: true, summary: `L'esquisse ${a.esquisse} porte le nom « ${dessine} », et sa marque s'appelle « ${nom} » : logo.ameliorer (esquisses : ${a.esquisse}) la refait avec le bon nom en gardant son idée.` };
    const d = devisDUneAutreEsquisse(), refaite = plancheARefaire(j, planche);
    // La phrase sous le nom, s'il l'a dite : mêmes choix et mêmes contrôles que logo.choisir ; sinon ce qu'il a dit avant reste.
    if (a.phrase != null) {
      const dites = phrasesDites({ [String(a.esquisse)]: a.phrase });
      const ph = controleDesPhrases(etat, [a.esquisse], dites, dites.some((p) => p.texte != null) ? motsDuClient(ctx) : []);
      if (!ph.ok) return { ok: false, summary: ph.faute, ...(ph.interne ? { internal: true } : {}) };
      if (pendingJob(project(ctx).id, LOGO_GRAPHISTES_JOB)) return DEJA;
      updateJourney(ctx.conversationId, (x) => { if (x.graphistes) x.graphistes = { ...x.graphistes, phrases: { ...(x.graphistes.phrases ?? {}), ...ph.phrases } }; });
    }
    const job = lancer(ctx, { phase: "finalisation", numeros: [a.esquisse], capMicro: d.maxMicro, studioCapMicro: d.studioMaxMicro, ...(planche && j.identities?.list.length ? { planche } : {}), ...(refaite ? { plancheMicro: refaite.maxMicro, plancheStudioMicro: refaite.studioMaxMicro } : {}) }, L("Un autre logo (SINA)", "Another logo (SINA)"), `autre:${a.esquisse}:${planche ?? ""}`);
    if (!job) return DEJA;
    // Un logo amélioré est déjà fini : il se pose, il ne se refait pas.
    if (a.phrase == null && dejaFini(etat.logos?.find((l) => l.numero === a.esquisse), phraseVoulue(etat.phrases?.[String(a.esquisse)]))) return { ok: true, jobs: [job.id], summary: L(`Je pose le logo ${a.esquisse} sur ta marque${refaite ? ", puis je refais ta planche avec lui" : ""}.`, `Putting logo ${a.esquisse} on your brand${refaite ? ", then redoing your board with it" : ""}.`) };
    return { ok: true, jobs: [job.id], summary: L(`Je fais ton logo à partir de l'esquisse ${a.esquisse}, puis je le relis.`, "Making your logo from that sketch.") };
  },
};

const pistesTool: AgentTool<{ planche?: (typeof ROUTE_KEYS)[number] }> = {
  name: "logo.pistes", module: "marque", kind: "generate", needsProject: true,
  description: "« D'autres pistes » de logo : nouvelles esquisses numérotées. planche = celle visée, planches faites (pistes pour son nom). Payant (carte), aussi si son logo manque.",
  args: z.object({ planche: PLANCHE }).strict(),
  estimate: (ctx, a) => {
    const j = journeyOf(ctx.conversationId), w = travailDesPistes(j, a?.planche), d = w.neuve ? devisDeLaRecherche() : devisDesPistes();
    return { maxMicro: d.maxMicro, probableMicro: d.probableMicro, studioMaxMicro: d.studioMaxMicro, label: w.aFinir ? L("finir ta planche : les pistes de son logo", "finish your board: its logo directions") : L("d'autres pistes de logo", "other logo directions") };
  },
  run: (ctx, a) => {
    const j = journeyOf(ctx.conversationId), etat = j.graphistes, w = travailDesPistes(j, a.planche);
    if (w.refus) return w.refus;
    if (!w.neuve && !etat?.metier) return PAS_D_ESQUISSES;
    const d = w.neuve ? devisDeLaRecherche() : devisDesPistes();
    const job = lancer(ctx, { phase: w.neuve ? "recherche" : "pistes", ...(w.neuve ? { nom: w.nom } : {}), ...(w.planche ? { planche: w.planche } : {}), capMicro: d.maxMicro, studioCapMicro: d.studioMaxMicro }, L("D'autres pistes de logo (SINA)", "Other logo directions (SINA)"), `pistes:${w.planche ?? ""}:${w.neuve ? 1 : (etat?.recherches ?? 0) + 1}`);
    if (!job) return DEJA;
    // Une recherche pour une autre planche (un autre nom) repart de zéro : ses esquisses, sa numérotation.
    if (w.neuve) updateJourney(ctx.conversationId, (x) => { x.graphistes = undefined; });
    return { ok: true, jobs: [job.id], summary: w.neuve && w.planche ? L(`Je cherche les pistes du logo de « ${w.nom} » ; je te montre les esquisses numérotées, et tu choisis la tienne.`, "Looking for the logo directions.") : L("Je cherche d'autres pistes, différentes de celles que tu as vues ; je te montre les nouvelles esquisses à la suite.", "Looking for other directions.") };
  },
};

/**
 * Ce que fait logo.pistes : une première recherche pour le nom d'une planche (ancien projet, ou planche d'un autre nom),
 * ou d'autres pistes à la suite de la recherche en cours (même nom). Gratuit, sans IA.
 */
export function travailDesPistes(j: Journey, planche0: string | undefined): { neuve: boolean; nom?: string; planche?: string; /** Son logo manque (`logoAFinir`) : la carte dit « finir ta planche » (sur son budget, 30 novembre 2026). */ aFinir: boolean; refus?: { ok: false; internal?: boolean; summary: string } } {
  const list = j.identities?.list ?? [], etat = j.graphistes;
  const planche = list.length ? plancheVisee(j, planche0) : undefined;
  if (list.length && !planche) return { neuve: false, aFinir: false, refus: SANS_PLANCHE };
  if (!planche) return { neuve: false, aFinir: false };
  const x = list.find((y) => y.key === planche);
  if (!x) return { neuve: false, aFinir: false, refus: { ok: false, summary: L(`Il n'y a pas de planche ${planche}.`, "Unknown board.") } };
  // Le nom que porte sa marque aujourd'hui : rebaptisée, un nouveau logo se cherche pour le nouveau.
  const nom = nomPourLaPlanche(j, planche) ?? x.name, meme = !!etat?.metier && memeNomQue(etat.nom, nom);
  return { neuve: !meme, nom, planche, aFinir: logoAFinir(j, planche) };
}

const couleursTool: AgentTool<{ esquisse: number; demande: string }> = {
  name: "logo.couleurs", module: "marque", kind: "generate", needsProject: true,
  description: "Change les couleurs d'un logo fini, sur demande du client (ses mots). Payant (carte).",
  args: z.object({ esquisse: z.number().int().min(1), demande: z.string().min(1).max(600) }).strict(),
  estimate: (ctx, a) => {
    const d = devisDesFinalisations(1), j = journeyOf(ctx.conversationId), p = a?.esquisse ? plancheARefaire(j, plancheDuLogo(j, a.esquisse)) : null;
    if (p) return { maxMicro: d.maxMicro + p.maxMicro, probableMicro: d.probableMicro + p.probableMicro, studioMaxMicro: d.studioMaxMicro + p.studioMaxMicro, label: L("changer les couleurs de ton logo, et refaire ta planche de marque avec lui", "change your logo colours, and redo your brand board with it") };
    return { maxMicro: d.maxMicro, probableMicro: d.probableMicro, studioMaxMicro: d.studioMaxMicro, label: L("changer les couleurs de ton logo", "change your logo colours") };
  },
  run: (ctx, a) => {
    const etat = etatDe(ctx);
    if (!etat?.logos?.some((l) => l.numero === a.esquisse && l.ok)) return { ok: false, summary: L("Ce logo n'est pas encore fini.", "This logo is not finished yet.") };
    const d = devisDesFinalisations(1), j = journeyOf(ctx.conversationId), refaite = plancheARefaire(j, plancheDuLogo(j, a.esquisse));
    const job = lancer(ctx, { phase: "couleurs", numero: a.esquisse, demande: a.demande, capMicro: d.maxMicro, studioCapMicro: d.studioMaxMicro, ...(refaite ? { plancheMicro: refaite.maxMicro, plancheStudioMicro: refaite.studioMaxMicro } : {}) }, L("Couleurs du logo (SINA)", "Logo colours (SINA)"), `couleurs:${a.esquisse}:${a.demande.length}`);
    if (!job) return DEJA;
    return { ok: true, jobs: [job.id], summary: L("Je change les couleurs de ton logo, sans toucher à son dessin, puis je le relis.", "Changing your logo colours.") };
  },
};

/** Les logos à reprendre : ceux qu'il dit, dans son ordre à lui, sinon celui de sa marque. */
const lesquels = (j: Journey, dits: number[] | undefined): number[] => { const n = dits?.length ? dits : [numeroDeSonLogo(j)].filter((x): x is number => x !== undefined); return [...new Set(n)]; };
/** Sa marque a changé de nom depuis ces logos : celui à écrire ; sinon rien, le leur ne bouge pas. */
function nouveauNomPour(ctx: ToolContext, j: Journey, numeros: number[]): string | undefined {
  const g = j.graphistes, nom = j.identityChoice ? project(ctx).brand?.name?.trim() : undefined;
  return g && nom && numeros.some((n) => !memeNomQue(nomDessine(g, n), nom)) ? nom : undefined;
}

/**
 * « J'aime le 3 et le 6, mais améliore-les » (22 décembre 2026) : l'idée gardée, ses mots envoyés tels quels, le résultat
 * numéroté à la suite des esquisses et déjà fini. Un geste du nouveau cerveau (`natif`).
 */
const ameliorerTool: AgentTool<{ esquisses?: number[]; demande: string; defaut?: string; versions?: number }> = {
  name: "logo.ameliorer", module: "marque", kind: "generate", needsProject: true, natif: true,
  description: "Améliore un ou plusieurs logos qu'il aime en gardant leur idée (« j'aime le 3 et le 6, mais améliore-les », « le 4 en plus épais »). esquisses = leurs numéros, esquisse ou logo fini ; sans numéro, le logo de sa marque. Sa marque a changé de nom : le logo est refait avec le nouveau. demande = ce qu'il a dit, avec ses mots, sans rien y ajouter. defaut = seulement un défaut que tu constates, toi, en regardant l'image (« le trait du R disparaît en petit »), jamais un style ni une envie. versions = combien d'essais différents par logo : 1 d'ordinaire, jusqu'à 3 s'il veut comparer. Chaque résultat est relu puis devient une nouvelle esquisse numérotée, déjà finie ; celle de départ ne bouge pas.",
  args: z.object({ esquisses: z.array(z.number().int().min(1)).min(1).max(4).optional(), demande: z.string().trim().min(3).max(600), defaut: z.string().trim().min(6).max(300).optional(), versions: z.number().int().min(1).max(3).optional() }).strict(),
  estimate: (ctx, a) => {
    const j = journeyOf(ctx.conversationId), nums = lesquels(j, a.esquisses), d = devisDesAmeliorations(Math.max(1, nums.length) * (a.versions ?? 1)), nouveau = nouveauNomPour(ctx, j, nums), plusieurs = nums.length > 1, v = a.versions ?? 1;
    const lesquelsDits = nums.join(", ").replace(/, (?=[^,]*$)/, L(" et ", " and ")), idee = plusieurs ? "leurs idées" : "son idée";
    return { maxMicro: d.maxMicro, probableMicro: d.probableMicro, studioMaxMicro: d.studioMaxMicro, label: nouveau
      ? L(`refaire ${plusieurs ? `les logos ${lesquelsDits}` : "ton logo"} avec le nom « ${nouveau} »${v > 1 ? `, en ${v} versions` : ""}, en gardant ${idee}`, `redo your logo with the name “${nouveau}”, keeping its idea`)
      : v > 1 ? L(`${v} versions améliorées ${plusieurs ? "de chacun des logos" : "du logo"} ${lesquelsDits}, en gardant ${idee}`, `${v} improved versions of ${plusieurs ? "each of logos" : "logo"} ${lesquelsDits}, keeping the idea`)
      : L(`améliorer ${plusieurs ? "les logos" : "le logo"} ${lesquelsDits} en gardant ${idee}`, "improve the logos you like, keeping their idea") };
  },
  run: (ctx, a) => {
    const etat = etatDe(ctx), j = journeyOf(ctx.conversationId), numeros = lesquels(j, a.esquisses).sort((x, y) => x - y), versions = a.versions ?? 1;
    if (!etat?.esquisses.length || !etat.metier) return { ...PAS_D_ESQUISSES, hint: "Son logo n'est pas venu de cette recherche (il l'avait déjà, ou c'est un ancien projet) : images.demander garde l'image de départ et porte sa demande." };
    if (!numeros.length) return { ok: false, internal: true, summary: "Dis lequel : le logo de sa marque ne vient pas d'une esquisse numérotée." };
    const inconnus = numeros.filter((n) => !etat.esquisses.some((e) => e.numero === n));
    if (inconnus.length) return { ok: false, summary: L(`Le numéro ${inconnus.join(", ")} n'a pas été montré.`, `Number ${inconnus.join(", ")} was not shown.`) };
    const d = devisDesAmeliorations(numeros.length * versions), nouveau = nouveauNomPour(ctx, j, numeros);
    const job = lancer(ctx, { phase: "amelioration", numeros, demande: a.demande, ...(a.defaut ? { defaut: a.defaut } : {}), ...(nouveau ? { nom: nouveau } : {}), versions, capMicro: d.maxMicro, studioCapMicro: d.studioMaxMicro }, L("Logos améliorés (SINA)", "Improved logos (SINA)"), `mieux:${numeros.join("-")}:${versions}:${a.demande.length}${nouveau ? `:${nouveau.length}` : ""}`);
    if (!job) return DEJA;
    if (nouveau) return { ok: true, jobs: [job.id], summary: L(`Je refais ${numeros.length > 1 ? "ces logos" : "ton logo"} avec « ${nouveau} » en gardant ${numeros.length > 1 ? "leurs idées" : "son idée"}, puis je relis avant de te montrer.`, `Redoing your logo with “${nouveau}”, keeping its idea.`) };
    return { ok: true, jobs: [job.id], summary: L(`J'améliore ${numeros.length > 1 ? `les logos ${numeros.join(", ").replace(/, (?=[^,]*$)/, " et ")}` : `le logo ${numeros[0]}`} en gardant ${numeros.length > 1 ? "leurs idées" : "son idée"}, puis je relis avant de te montrer.`, "Improving the logos you like, keeping their idea.") };
  },
};

export const logoTools: AgentTool[] = [choisirTool, autreTool, pistesTool, couleursTool, ameliorerTool];
/** Tous les outils du logo et du nom, dans le registre commun. */
export const outilsDuLogo = (): AgentTool[] => [nomTool, ...logoTools];

/**
 * LE POINT 0 (« Oui » du propriétaire, 24 novembre 2026 : « Le client choisit d'abord son nom, puis les logos ») : la chaîne de la marque
 * s'arrête après les noms vérifiés (`noms`), le client choisit son nom, et la recherche des esquisses part pour ce nom,
 * couverte par l'accord unique de l'étape « La marque » (la part des N finalisations y est réservée). Les N identités
 * partagent ensuite ce nom, chacune avec son logo.
 */
const memeNom = (a: string, b: string) => a.normalize("NFC").toLowerCase() === b.normalize("NFC").toLowerCase();
/**
 * Le nom demandé : un de ceux montrés (sa casse et ses accents exacts, jamais une autre écriture), ou le sien. « En fait je
 * veux l'appeler comme ça » se dit tout le temps devant une liste ; c'est son nom, et le Studio répondait qu'il n'était pas
 * dans la liste (22 décembre 2026). Il doit l'avoir écrit lui-même, et il n'est jamais dit vérifié.
 */
function leNomVoulu(ctx: ToolContext, brut: string): { nom: string; sien: boolean } | { refus: ToolResult } {
  const nom = brut.trim().replace(/\s+/g, " "), j = journeyOf(ctx.conversationId), montre = (j.nomsVerifies ?? []).find((n) => memeNom(n, nom));
  if (montre) return { nom: montre, sien: false };
  if (!ctx.natif) return { refus: { ok: false, summary: L("Ce nom n'est pas parmi ceux que je t'ai montrés.", "This name is not among the names shown.") } };
  if (!j.nomsDeLaMarque?.list.length) return { refus: { ok: false, internal: true, summary: "Aucun nom ne lui a encore été montré : un nom qu'il apporte lui-même s'enregistre avec start.keep (keep : nom ; name : le nom exact), et la création de sa marque part avec lui." } };
  const paroles = entendu(ctx.conversationId);
  if (paroles && !paroles.texte.includes(enPlat(nom))) return { refus: { ok: false, internal: true, summary: `« ${nom} » n'est ni un des noms montrés, ni un nom qu'il a écrit. Les noms à sa portée : ${(j.nomsVerifies ?? []).map((n) => `« ${n} »`).join(", ")}.` } };
  const defauts = nameIssues(nom);
  if (defauts.length) return { refus: { ok: false, summary: L(`Ce nom ne peut pas servir tel quel : ${defauts[0]}`, `This name cannot be used as is: ${defauts[0]}`) } };
  return { nom, sien: true };
}
/** Une recherche de logo a déjà été faite, pour un autre nom : la nouvelle n'est plus comprise dans l'accord de l'étape. */
const logosDUnAutreNom = (j: Journey, nom: string): boolean => !!j.graphistes?.esquisses.length && !memeNom(j.graphistes.nom, nom);
/**
 * Ce qu'un autre nom fait refaire : ses esquisses ; puis ses logos finis et ses planches, si l'accord de l'étape les a déjà payés une
 * fois (devant ses planches : « finalement je préfère Lisière »). Rien n'est perdu : ce qu'il avait se range de côté.
 */
function devisDuNouveauNom(j: Journey, n: number) {
  const reste = resteDeLAccord(j), r = devisDeLaRecherche(), planchesLa = !!j.identities?.list.length;
  const f = reste && reste.logos < n ? devisDesFinalisations(n) : null, p = reste && !reste.planches ? devisDePlanchesNeuves(n, j.nomsDeLaMarque?.atelier) : null;
  return { recherche: r, finalisations: f, planches: p, planchesLa, maxMicro: r.maxMicro + (f?.maxMicro ?? 0) + (p?.planchesMicro ?? 0), probableMicro: r.probableMicro + (f?.probableMicro ?? 0) + (p?.probableMicro ?? 0) };
}
const combienDeLogos = (ctx: ToolContext, j: Journey): number => j.accordGraphistes?.count ?? esquissesAChoisir(planOfProject(project(ctx).id));

export const nomTool: AgentTool<{ nom: string }> = {
  name: "identity.nom", module: "marque", kind: "write", needsProject: true,
  description: "Le nom choisi PAR LE CLIENT parmi les noms montrés ; lance la recherche de son logo. Gratuit.",
  args: z.object({ nom: z.string().min(1).max(60) }).strict(),
  gratuitDOrdinaire: true,
  estimate: (ctx, a) => {
    const v = leNomVoulu(ctx, a.nom), j = journeyOf(ctx.conversationId), gratuit = { maxMicro: 0, label: L("le choix de ton nom", "your name choice") };
    if ("refus" in v || j.identityChoice || !logosDUnAutreNom(j, v.nom) || lotDeCote(j, v.nom)) return gratuit;
    const d = devisDuNouveauNom(j, combienDeLogos(ctx, j));
    return { maxMicro: d.maxMicro, probableMicro: d.probableMicro, label: d.planches
      ? L(`« ${v.nom} » à la place de « ${nomDuMoment(j)} » : de nouvelles esquisses de logo, puis leurs logos finis et leurs planches. Celles d'aujourd'hui sont rangées de côté, tu peux y revenir gratuitement`, `“${v.nom}” instead: new sketches, logos and boards; today's boards are kept aside`)
      : L(`de nouvelles esquisses de logo pour « ${v.nom} » : celles d'avant portent l'ancien nom`, `new logo sketches for “${v.nom}”`) };
  },
  run: (ctx, a) => {
    const v = leNomVoulu(ctx, a.nom);
    if ("refus" in v) return v.refus;
    const p = project(ctx), j = journeyOf(ctx.conversationId), n = combienDeLogos(ctx, j), exact = v.nom;
    if (j.identityChoice) return { ok: false, internal: true, summary: "Sa marque est déjà choisie : son nom se change avec brand.save (une carte lui montre le changement), puis son logo et sa planche se refont avec le nouveau (logo.ameliorer)." };
    if (j.graphistes?.esquisses.length && memeNom(j.graphistes.nom, exact)) return { ok: true, summary: j.identities?.list.length ? L(`« ${exact} » est déjà ton nom, et tes planches sont faites avec lui.`, "This is already your name.") : L(`« ${exact} » est déjà ton nom, et tes esquisses de logo sont faites pour lui.`, "This is already your name.") };
    if (pendingJob(p.id, SINA_BRAND_JOB)) return { ok: false, internal: true, summary: "Une création de sa marque est encore en cours : son nouveau nom se lance quand elle est finie, ou arrêtée par lui." };
    // Il revient à un nom dont les logos sont déjà dessinés : tout revient, sans rien repayer.
    const lot = lotDeCote(j, exact);
    if (lot) {
      if (pendingJob(p.id, LOGO_GRAPHISTES_JOB)) return DEJA;
      updateJourney(ctx.conversationId, (x) => remettre(x, lot));
      return { ok: true, data: { remis: lot.planches ? "planches" : "esquisses" }, summary: lot.planches ? L(`« ${lot.nom} » redevient ton nom : je t'ai remis tes planches et tes logos, tels quels.`, "Your boards and logos are back.") : L(`« ${lot.nom} » redevient ton nom : je t'ai remis tes esquisses, telles quelles.`, "Your sketches are back.") };
    }
    const autre = logosDUnAutreNom(j, exact), d = devisDuNouveauNom(j, n), f = devisDesFinalisations(n), acc = j.accordGraphistes;
    // Chaque part déjà dépensée de l'accord de l'étape est comprise dans la carte de ce nom ; les autres restent couvertes.
    const finalisations = autre && d.finalisations ? d.finalisations.maxMicro : acc?.finalisationsMicro ?? f.maxMicro;
    const job = lancer(ctx, { phase: "recherche", nom: exact, capMicro: autre ? d.recherche.maxMicro : acc?.rechercheMicro ?? d.recherche.maxMicro, studioCapMicro: d.recherche.studioMaxMicro, finalisationsAccordees: finalisations }, L("Recherche de ton logo (SINA)", "Your logo research (SINA)"), `recherche:${exact}`);
    if (!job) return DEJA;
    updateJourney(ctx.conversationId, (x) => {
      // Son nom à lui rejoint la liste, tel quel, sans jamais être dit vérifié.
      if (v.sien && x.nomsDeLaMarque) { x.nomsDeLaMarque.list = [...x.nomsDeLaMarque.list, { name: exact, why: "le nom qu'il a donné lui-même", detail: "", doute: null, verification: "non_verifie" }]; x.nomsVerifies = [...(x.nomsVerifies ?? []), exact]; }
      mettreDeCote(x);
      if (x.nomsDeLaMarque) x.nomsDeLaMarque.choisi = exact;
      x.graphistes = undefined;
      if (autre && x.accordGraphistes && (d.finalisations || d.planches)) x.accordGraphistes = { ...x.accordGraphistes, count: n, finalisationsMicro: finalisations, logosFinis: 0, ...(d.planches ? { planchesMicro: d.planches.planchesMicro, planchesStudioMicro: d.planches.planchesStudioMicro, planchesLancees: undefined } : {}), at: Date.now() };
      if (d.planchesLa) x.steps[1] = { status: "doing", at: Date.now() };
    });
    return { ok: true, jobs: [job.id], summary: L(`« ${exact} » : c'est noté. Je cherche les pistes de ton logo et je te montre les esquisses numérotées.${d.planchesLa ? " Tes planches d'avant sont rangées de côté : tu peux y revenir." : ""}`, "Noted. Looking for your logo directions."), ...(v.sien ? { hint: "C'est son nom à lui : personne n'a vérifié qu'il est libre. Regarde s'il est déjà pris (web.chercher) et dis-lui ce que tu trouves avant qu'il s'y attache." } : {}) };
  },
};
