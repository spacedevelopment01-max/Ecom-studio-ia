/**
 * Chaîne de création de la marque par SINA (décisions du propriétaire du 12 novembre 2026 ; méthode en sept temps :
 * `docs/sina-savoir/methode-creation-de-marque.md`). Elle remplace « trois identités en un seul appel » :
 *
 *   1. comprendre le marché (recherche sur le web : paroles réelles de clients avec leur source, concurrents, usages) ;
 *   2. l'aveu et l'adversaire, 3. les idées de marque (deux épreuves : le contraire, nous seuls) ;
 *   4. les noms, par équipes SÉPARÉES qui suivent chacune un seul chemin ;
 *      puis un premier jugement compose les routes (une idée + un nom), avec les noms du propriétaire comme mesure ;
 *   5. la vérification des noms (web seulement, dit au client) ;
 *   6. la voix, 7. les signes et les situations : la planche de chaque route ;
 *   enfin le directeur de création relit, exige une reprise, et RELIT LA REPRISE (leçon du premier essai).
 *
 * Tâche de fond : chaque appel payant est un point de reprise (une relance ne repaie rien) ; un plafond de dépense
 * borne la tâche entière ; rien n'est inventé (une parole de client que le Studio ne retrouve pas dans l'extrait de sa
 * page est supprimée ; ce qui n'est pas vérifié est écrit dans « ce qui reste à prouver »).
 */
import { ficheTexte, goutsPour, notesDuProjet } from "./fiche";
import { faitsDuProjet, faitsPermisDuProjet } from "./faits-a-montrer";
import { DEFAULT_MODELS } from "./models";
import { z } from "zod";
import { domainDeps, domainLine, findDomains, type NameDomains } from "./brand-domains";
import { UserFacingError, getJob, type JobContext } from "../jobs";
import { L } from "../i18n-server";
import { loadProject } from "../projects";
import { assetData, getAsset } from "../library";
import { getJsonSetting } from "../settings";
import { callCostBoundMicro, estimateCallMicro, llmJson, reponseInexploitable } from "../ai/llm";
import { aLaChargeDuStudio } from "../billing";
import { LOGO_ROUTE, aiBoardLogo, aiPublicationMethode, aiSiteImageHd, photoRequestMaxMicro, publicationMethodeMaxMicro, withQuotedImageRoute } from "../ai/media-providers";
import { CostCapReached, withTrace } from "../ai/trace";
import { consigneUneFamille, webResearch, webSearchQuote, type ResearchCategory, type WebFinding } from "../ai/web-search";
import { safeFetch } from "../engine/import-link";
import { planOfProject } from "../plan-gates";
import { json as parseJson, one } from "../db";
import { CREATED_SLOTS, FINISH_SLOTS, PROPOSAL_SLOTS, SLOT_ASPECT, SLOT_REFERENCES, boardImageRoute, brandImagesOn, clientLogoOf, manqueDeLaPlanche, phrasePlancheGardee, proposalImagery, runBoardImages, type ImageAspect, type ImageSlot } from "./brand-images";
import { BoardSchema, WordmarkSchema, type Board } from "./brand-board";
import { brandKnowledgeReady } from "./brand-knowledge";
import * as P from "./brand-prompts";
import { NAME_REFUSALS } from "./brand-references";
import { RouteSchema, clientFacts, isReferenceName, nameIssues, routeCountFor, routeIssues, routeKeys, safeWordmark, withHonestProofs, type Route, type RouteKey } from "./brand-routes";
import { FONT_CHARACTER, IdentitySchema, briefFromJourney, keepConstraints, nameKindsFor, normText, prepareIdentities } from "./identities";
import { journeyOf, phraseDesNomsNonVerifies, planchesIncompletes, setStep, updateJourney, type Journey, type PourquoiNonVerifie, type VerificationDesNomsMontres } from "./journey";
import { marquesRecentes, varierIdentites, varieteMarquesBrief } from "./variete-marques";
import { consigneDeLaPoliceDuLogo, ligneDesCouleursDuLogo, remettreLesCouleursDuLogo } from "./couleurs-du-logo";
import sharp from "sharp";
import { annonceLesChiffres, corrigeCeQuiSeMesure } from "./brand-corrections";
import { loadWordingRules } from "../client-wording";
import { peopleAllowed } from "../people-policy";
import { FORMAT_DES_PLACES, PHOTOS_MAX, estUnePlaceDePublication, methodeActive } from "./publications-methode";
import { paysDuProjet } from "./pays-du-projet";
import { avecLesReprises, TAUX_DES_REPRISES } from "./reprises-comptees";
import { REPRISES_MAX } from "./reprises";

export const SINA_BRAND_JOB = "syna.brand";

// ---------------------------------------------------------------- réglages et devis

type Tier = "strong" | "craft";
export type ChainModel = { provider: "anthropic"; model: string; effort: string };
export type ChainSettings = { teams: number; strong: ChainModel; craft: ChainModel };
/**
 * Réglage « économe » (avis donné au propriétaire le 12 novembre 2026, à mesurer sur un essai réel) : le modèle le
 * plus fort là où il trouve l'idée, compose, dessine la planche et juge ; un modèle moins coûteux pour l'étude, les
 * équipes de noms et la vérification. Modifiable sans code : réglage `sina.brand_chain`.
 */
export const DEFAULT_CHAIN: ChainSettings = {
  teams: 4,
  strong: DEFAULT_MODELS.strong,
  craft: DEFAULT_MODELS.craft,
};
export function chainSettings(): ChainSettings {
  const s = getJsonSetting<Partial<ChainSettings>>("sina.brand_chain", {});
  const teams = Number.isFinite(s.teams) ? Math.min(6, Math.max(2, Math.round(s.teams!))) : DEFAULT_CHAIN.teams;
  return { teams, strong: { ...DEFAULT_CHAIN.strong, ...(s.strong ?? {}) }, craft: { ...DEFAULT_CHAIN.craft, ...(s.craft ?? {}) } };
}

/**
 * Déroulé de chaque appel de la chaîne, en jetons (23 novembre 2026, après la panne de l'essai réel de Nadia : une
 * équipe de noms a réfléchi puis écrit jusqu'à sa limite de 16 000 jetons, réponse coupée, marque tombée) :
 *  - input : l'entrée habituelle ; output : la sortie habituelle, réflexion comprise (le coût probable) ;
 *  - reflexion : la réflexion prévue AU PLUS avec l'effort du réglage (mesurée quand elle l'a été, sinon estimée) ;
 *  - reponse : la réponse attendue AU PLUS, calculée champ par champ sur la forme demandée (3,5 signes par jeton, plus
 *    la ponctuation du JSON) ;
 *  - max : la limite de sortie envoyée. Elle couvre TOUJOURS la réflexion plus la réponse, avec de la marge (essai
 *    `tests/marque-equipe-coupee.test.ts`). Une limite plus haute ne coûte rien de plus : seuls les jetons écrits sont
 *    payés ; elle ne relève que le prix « au plus ».
 */
export const BRAND_CALLS = {
  // 40 paroles (500 signes et l'adresse : 190 jetons), 20 concurrents (130), 20 faits (155), le moule et le reste (1 600).
  study: { tier: "craft", input: 30_000, output: 7_000, reflexion: 5_000, reponse: 15_000, max: 22_000 },
  // 4 aveux (100), 14 idées de neuf phrases de 240 signes au plus (610 chacune), le « travail » (115).
  strategy: { tier: "strong", input: 22_000, output: 12_000, reflexion: 12_000, reponse: 9_800, max: 26_000 },
  // Premier tour : 40 noms au plus (TEAM_ASK) de 127 jetons (nom 12, détail 46, deuxième lecture 46, idée et JSON 23).
  // Réflexion mesurée chez Nadia : environ 14 000 jetons avant 7 007 signes de réponse.
  team: { tier: "craft", input: 12_000, output: 10_000, reflexion: 14_000, reponse: 5_100, max: 24_000 },
  // Reprise d'une équipe coupée : 20 noms au plus, effort bas, réflexion brève demandée.
  teamShort: { tier: "craft", input: 12_000, output: 5_000, reflexion: 5_000, reponse: 2_600, max: 10_000, effort: "low" },
  // 10 routes au plus, de dix champs (885 jetons chacune).
  shortlist: { tier: "strong", input: 26_000, output: 9_000, reflexion: 12_000, reponse: 8_900, max: 24_000 },
  // Le juge des noms : il lit tous les noms des équipes et ne rend que ceux qu'il garde (épreuves du propriétaire) :
  // 12 gardés (190 jetons), 6 presque (110).
  judge: { tier: "strong", input: 16_000, output: 3_000, reflexion: 9_000, reponse: 2_900, max: 14_000 },
  // 12 noms vérifiés (adresse et note : 150 jetons).
  verify: { tier: "craft", input: 12_000, output: 2_500, reflexion: 4_000, reponse: 1_800, max: 8_000 },
  // La planche entière d'une route (idée, voix, signes, objet, site, publications, couleurs, polices, ton).
  direction: { tier: "strong", input: 18_000, output: 10_000, reflexion: 12_000, reponse: 8_000, max: 24_000 },
  // 4 routes, dix corrections de 400 signes au plus (1 300 jetons chacune), la série (170).
  review: { tier: "strong", input: 26_000, output: 6_000, reflexion: 9_000, reponse: 5_400, max: 16_000 },
  fix: { tier: "strong", input: 22_000, output: 10_000, reflexion: 12_000, reponse: 8_000, max: 24_000 },
  // 4 routes, huit remarques de 400 signes au plus (940 jetons chacune).
  recheck: { tier: "strong", input: 30_000, output: 4_000, reflexion: 5_000, reponse: 3_800, max: 12_000 },
  // Le lecteur qui ne sait rien : il ne lit que les phrases courtes des planches, six par route, 4 routes (225 jetons).
  reader: { tier: "strong", input: 2_500, output: 2_500, reflexion: 3_000, reponse: 5_400, max: 10_000 },
  // Images de la planche (réglage `sina.brand_images`) : la direction artistique écrit les consignes (17 900 signes au plus).
  imagery: { tier: "strong", input: 7_000, output: 6_000, reflexion: 7_000, reponse: 5_200, max: 14_000 },
  // Le relecteur des images : le modèle le plus fort, effort élevé, une image à la fois (21 novembre 2026), avec les
  // images jointes pour comparer : 3 avis de 1 250 jetons au plus.
  look: { tier: "strong", input: 9_000, output: 2_500, reflexion: 6_000, reponse: 3_800, max: 12_000 },
} as const satisfies Record<string, { tier: Tier; input: number; output: number; reflexion: number; reponse: number; max: number; effort?: string }>;
const CALLS = BRAND_CALLS;
type CallId = keyof typeof CALLS;
/** Les appels d'une équipe de noms (le tour normal et sa reprise plus courte). */
const EQUIPES = new Set<CallId>(["team", "teamShort"]);
const RESEARCHES = 3;
/** Recherches au plus par recherche sur le web de la marque : une seule famille de pages chacune (voir web-search.ts). */
export const BRAND_SEARCHES = 5;
/** Pages lues par l'étude (les extraits sont raccourcis) : borne l'entrée de l'appel, donc son coût. */
const MAX_STUDY_PAGES = 45;
/** Pages relues par le Studio pour vérifier les paroles de clients (lecture gratuite). */
const MAX_PAGES_REREAD = 16;

/** Nombre d'appels de chaque sorte selon le travail demandé (série complète, ou reprise de quelques routes). */
function callCounts(routes: number, teams: number, fresh: boolean, images = false): Record<CallId, number> {
  // strategy : un second tour d'idées quand trop peu passent les deux épreuves ; fix : une reprise OU un remplacement par route.
  // teamShort : une reprise plus courte au plus par équipe coupée (comptée au plafond seulement).
  return { study: fresh ? 1 : 0, strategy: fresh ? 2 : 0, team: fresh ? teams : 0, teamShort: fresh ? teams : 0, shortlist: 1, judge: 1, verify: 1, direction: routes, review: 1, fix: routes, recheck: 1, reader: 1, imagery: images ? routes : 0, look: images ? routes : 0 };
}

/** Une étape enregistrée d'une tâche de la marque : ce qu'elle a déjà fait et payé (relu, jamais repayé). */
const fait = (done: readonly string[], re: RegExp) => done.filter((k) => re.test(k)).length;

/** repriseMicro / repriseProbableMicro : ce qu'un essai de ce qui se reprend coûte (images et relectures), pour la borne du Studio. */
export type ChainQuote = { maxMicro: number; probableMicro?: number; repriseMicro?: number; repriseProbableMicro?: number };
/**
 * Devis de la chaîne. Plafond : la somme des coûts MAXIMAUX de tous ses appels (aucun appel ne part au-delà).
 * Coût probable : le déroulé habituel, avec la reprise d'une route sur deux. Mesure du 12 novembre 2026 (essai réel,
 * 3 identités, 20 appels, 14 minutes) : 2,88 € dépensés pour un plafond de 7,83 €.
 *
 * `done` (reprise d'une création coupée, 23 novembre 2026) : les étapes déjà enregistrées de la tâche. Elles sont relues
 * sans être repayées, donc le devis ne compte que ce qui reste à faire (essai réel de Nadia : une reprise annoncée
 * 17,21 € au plus, sans prix probable, alors que l'étude, la stratégie et sept équipes sur huit étaient acquises).
 */
export function chainQuote(o: { routes: number; fresh?: boolean; settings?: ChainSettings; images?: boolean; /** Noms choisis par le client : ni recherche, ni juge. */ imposed?: boolean; done?: readonly string[] }): ChainQuote {
  const s = o.settings ?? chainSettings(), fresh = o.fresh !== false, images = o.images ?? brandImagesOn(), n = callCounts(o.routes, s.teams, fresh, images);
  if (o.imposed) { n.team = 0; n.teamShort = 0; n.judge = 0; }
  // La direction artistique et la relecture des images sont comptées avec les images (boardImagesQuote), une seule fois.
  if (images) { n.imagery = 0; n.look = 0; }
  // Second tour de noms (une fois au plus, quand trop peu de noms passent le juge) : compté dans le plafond seulement.
  let second = { team: o.imposed ? 0 : s.teams, teamShort: o.imposed ? 0 : s.teams, judge: o.imposed ? 0 : 1 };
  let searches = (fresh ? RESEARCHES : 0) + 1;
  // La recherche des noms refaite une fois, autrement formulée, quand la première ne rend aucune page (`verifierLesNoms`,
  // 26 novembre 2026) : comptée au plafond seulement.
  let rechercheRefaite = 1;
  const done = o.done ?? [];
  if (done.length) {
    const has = (re: RegExp) => fait(done, re) > 0;
    if (has(/^brand:study$/)) { n.study = 0; searches -= fresh ? RESEARCHES : 0; }
    n.strategy = Math.max(0, n.strategy - fait(done, /^brand:strategy(:2)?$/));
    // Une équipe faite (en entier ou par sa reprise plus courte) ne coûte plus rien, ni sa reprise.
    const equipes1 = new Set(done.filter((k) => /^brand:team:[a-z]+(:court)?$/.test(k)).map((k) => k.split(":")[2])).size;
    const equipes2 = new Set(done.filter((k) => /^brand:team:[a-z]+:\d+:2(:court)?$/.test(k)).map((k) => k.split(":")[2])).size;
    n.team = Math.max(0, n.team - equipes1); n.teamShort = Math.max(0, n.teamShort - equipes1);
    second = { team: Math.max(0, second.team - equipes2), teamShort: Math.max(0, second.teamShort - equipes2), judge: has(/^brand:judge:\d+:2$/) ? 0 : second.judge };
    if (has(/^brand:judge:\d+$/)) n.judge = 0;
    if (has(/^brand:shortlist:/)) n.shortlist = 0;
    if (has(/^brand:verify:/)) { n.verify = 0; searches -= 1; rechercheRefaite = 0; }
    n.direction = Math.max(0, n.direction - fait(done, /^brand:direction:/));
    if (has(/^brand:review:/)) n.review = 0;
    n.fix = Math.max(0, n.fix - fait(done, /^brand:(fix|replace):/));
    if (has(/^brand:recheck:/)) n.recheck = 0;
    if (has(/^brand:reader:/)) n.reader = 0;
  }
  const web = webSearchQuote(s.craft, { maxSearches: BRAND_SEARCHES });
  let max = web.maxMicro * (searches + rechercheRefaite), probable: number | null = web.probableMicro * searches;
  const boundOf = {} as Record<CallId, number>;
  for (const id of Object.keys(CALLS) as CallId[]) {
    const c = CALLS[id], m = modelOf(s, id);
    const bound = callCostBoundMicro(m.provider, m.model, c.input * 1.5, c.max, m.effort);
    const usual = estimateCallMicro(m.provider, m.model, c.input, c.output);
    boundOf[id] = bound ?? (usual ?? 0) * 4;
    max += boundOf[id] * n[id];
    // La reprise courte d'une équipe coupée est comptée au plafond seulement (elle reste rare).
    const habituel = id === "teamShort" ? 0 : id === "fix" ? Math.ceil(n[id] / 2) : n[id];
    probable = probable == null || usual == null ? null : probable + usual * habituel;
  }
  max += boundOf.team * second.team + boundOf.teamShort * second.teamShort + boundOf.judge * second.judge;
  if (images) {
    const q = boardImagesQuote(o.routes, s, PROPOSAL_SLOTS, done);
    max += q.maxMicro; probable = probable == null || q.probableMicro == null ? null : probable + q.probableMicro;
  }
  return { maxMicro: Math.ceil(max), ...(probable ? { probableMicro: Math.ceil(Math.min(probable, max)) } : {}) };
}

/** Le modèle d'un appel : celui de son niveau, avec l'effort propre à l'appel s'il en a un (reprise courte d'une équipe). */
function modelOf(s: ChainSettings, id: CallId): ChainModel {
  const c: { tier: Tier; effort?: string } = CALLS[id];
  return id === "look" ? { ...s.strong, effort: "high" } : { ...s[c.tier], ...(c.effort ? { effort: c.effort } : {}) };
}

/**
 * Devis de l'aperçu des noms seuls sur un projet déjà étudié (l'étude, les idées et les noms déjà trouvés ne sont pas
 * repayés) : le juge des noms, puis, compté comme probable, le second tour de recherche et son juge.
 */
export function namesPreviewQuote(settings?: ChainSettings): ChainQuote {
  const s = settings ?? chainSettings();
  let max = 0, probable: number | null = 0;
  for (const [id, times] of [["judge", 2], ["team", s.teams], ["teamShort", s.teams]] as const) {
    const c = CALLS[id], m = modelOf(s, id);
    const bound = callCostBoundMicro(m.provider, m.model, c.input * 1.5, c.max, m.effort), usual = estimateCallMicro(m.provider, m.model, c.input, c.output);
    max += (bound ?? (usual ?? 0) * 4) * times;
    probable = probable == null || usual == null ? null : probable + usual * (id === "teamShort" ? 0 : times);
  }
  return { maxMicro: Math.ceil(max), ...(probable ? { probableMicro: Math.ceil(probable) } : {}) };
}

/** Une ligne du devis des noms vérifiés : un appel (ou une recherche sur le web), combien de fois, sa borne et son probable. */
export type LigneDesNomsVerifies = {
  /** recherches (les trois de l'étude), study, strategy, strategy:2, team, teamShort, judge, team:2, teamShort:2, judge:2, recherche:verify, recherche:verify:2 (la même recherche autrement formulée, quand la première ne rend aucune page), verify. */
  id: string;
  appel: CallId | "web";
  modele: ChainModel;
  fois: number;
  /** Toujours fait dans le déroulé habituel (sinon : un second tour ou une reprise, comptés au plafond). */
  toujours: boolean;
  maxMicro: number;
  probableMicro: number;
};
/**
 * LE devis de la tâche des noms (méthode des graphistes : `runSinaBrandJob` avec `jusquAuxNoms`), appel par appel, jusqu'aux
 * noms VÉRIFIÉS : les trois recherches et l'étude, les deux tours d'idées, les équipes et leur reprise courte, le juge, le
 * second tour des équipes (et sa reprise) et son juge, puis la recherche sur le web des noms gardés (refaite une fois, autrement formulée, si elle ne rend aucune page) et leur vérification.
 * Son plafond est la somme des maxima de TOUS ces appels : il ne compte jamais sur ce qu'un appel précédent n'a pas
 * dépensé (décision du 26 novembre 2026 : l'accord de l'étape ne donnait que 8,66 € à la tâche, sans la vérification).
 * Une seule source pour l'accord du Studio (`accordGraphistes`) et le script d'essai des noms.
 *
 * `web` : la borne et le probable d'une recherche sur le web ; par défaut ceux du Studio (`webSearchQuote`, 0 sans clé).
 * `fresh` à faux (atelier repris) : ni recherches de l'étude, ni étude, ni idées, ni premier tour des équipes.
 */
export function devisDesNomsVerifies(o: { settings?: ChainSettings; fresh?: boolean; /** « D'autres noms » : la même étude, de nouvelles équipes avec ses mots, un seul passage du juge. */ autres?: boolean; web?: { maxMicro: number; probableMicro: number } } = {}): { lignes: LigneDesNomsVerifies[]; maxMicro: number; probableMicro: number } {
  const s = o.settings ?? chainSettings(), fresh = o.fresh !== false;
  const web = o.web ?? webSearchQuote(s.craft, { maxSearches: BRAND_SEARCHES });
  const lignes: LigneDesNomsVerifies[] = [];
  const recherche = (id: string, fois: number, toujours = true) => lignes.push({ id, appel: "web", modele: s.craft, fois, toujours, maxMicro: web.maxMicro * fois, probableMicro: web.probableMicro * fois });
  const appel = (id: string, call: CallId, fois: number, toujours: boolean) => {
    const c = CALLS[call], m = modelOf(s, call);
    const bound = callCostBoundMicro(m.provider, m.model, c.input * 1.5, c.max, m.effort), usual = estimateCallMicro(m.provider, m.model, c.input, c.output) ?? 0;
    lignes.push({ id, appel: call, modele: m, fois, toujours, maxMicro: (bound ?? usual * 4) * fois, probableMicro: usual * fois });
  };
  if (fresh) {
    recherche("recherches", RESEARCHES);
    appel("study", "study", 1, true);
    appel("strategy", "strategy", 1, true);
    appel("strategy:2", "strategy", 1, false);
    appel("team", "team", s.teams, true);
    appel("teamShort", "teamShort", s.teams, false);
  }
  if (!o.autres) appel("judge", "judge", 1, true);
  appel("team:2", "team", s.teams, !!o.autres);
  appel("teamShort:2", "teamShort", s.teams, false);
  appel("judge:2", "judge", 1, !!o.autres);
  recherche("recherche:verify", 1);
  // Refaite une fois, autrement formulée, quand la première ne rend aucune page (26 novembre 2026) : au plafond seulement.
  recherche("recherche:verify:2", 1, false);
  appel("verify", "verify", 1, true);
  const somme = (k: "maxMicro" | "probableMicro", f: (l: LigneDesNomsVerifies) => boolean = () => true) => lignes.filter(f).reduce((t, l) => t + l[k], 0);
  return { lignes, maxMicro: Math.ceil(somme("maxMicro")), probableMicro: Math.ceil(somme("probableMicro", (l) => l.toujours)) };
}

/**
 * Borne d'UNE image de planche : la formule de sa réservation (tarif inconnu : une erreur, jamais un prix deviné). Le
 * logo (et le symbole tiré du logo) au prix du modèle des logos (logo-policy.ts), les autres images à celui des images de SINA.
 */
const imageUnitMax = (aspect: ImageAspect, references: number, logo = false) => photoRequestMaxMicro(logo ? LOGO_ROUTE : boardImageRoute(), { prompt: "x".repeat(6000), references, aspect, quality: "high" });
/**
 * Borne d'UNE image d'une place de la planche. Méthode des publications allumée : une publication (post0 à post2) au prix
 * de son chemin direct, à son format, avec le logo et les photos du produit jointes au plus. Éteinte : rien ne change.
 */
const uniteDeLaPlace = (slot: ImageSlot): number => methodeActive() && estUnePlaceDePublication(slot) ? publicationMethodeMaxMicro(FORMAT_DES_PLACES[slot], 1 + PHOTOS_MAX) : imageUnitMax(SLOT_ASPECT[slot], SLOT_REFERENCES[slot]);
/**
 * Devis des images de planche SEULES (direction artistique, six images, relecture, par planche). Le coût probable
 * d'une image est sa borne sans la marge de réservation (un quart) ; une image refusée à la relecture est payée.
 */

export function boardImagesQuote(routes: number, settings?: ChainSettings, slots?: readonly ImageSlot[], /** Étapes déjà enregistrées (reprise) : relues, jamais repayées. */ done: readonly string[] = []): ChainQuote {
  const s = settings ?? chainSettings();
  let max = 0, probable: number | null = 0;
  const list: ImageSlot[] = slots?.length ? CREATED_SLOTS.filter((x) => slots.includes(x)) : [...CREATED_SLOTS];
  // Le logo ne se dessine jamais avec les images de la planche (méthode des graphistes) : rien à compter sans autre image.
  if (!list.length) return { maxMicro: 0, repriseMicro: 0, repriseProbableMicro: 0 };
  // Images déjà créées (premier essai, sans reprise) : une par planche et par place.
  const faites = (slot: ImageSlot) => new Set(done.filter((k) => !/:r\d+$/.test(k)).map((k) => /^brand:image:\d+:([A-D]):([a-z0-9]+)(?::[a-z0-9+]+)?$/.exec(k)).filter((m) => m?.[2] === slot).map((m) => m![1])).size;
  // Ce qui se reprend (deux plafonds) : chaque image et sa relecture, une fois par planche ; jamais la direction
  // artistique, écrite une seule fois.
  let reprise = 0, repriseProbable = 0;
  for (const slot of list) { const unit = uniteDeLaPlace(slot), reste = Math.max(0, routes - faites(slot)); max += unit * reste; probable += (unit / 1.25) * reste; reprise += unit * routes; repriseProbable += (unit / 1.25) * routes; }
  for (const id of ["imagery", "look"] as const) {
    // La relecture se fait image par image : une relecture par image.
    const c = CALLS[id], m = modelOf(s, id), n = id === "look" ? Math.max(1, list.length) : 1;
    const deja = id === "imagery" ? fait(done, /^brand:imagery:/) : fait(done, /^brand:imagecheck:/);
    const fois = Math.max(0, routes * n - deja);
    const bound = callCostBoundMicro(m.provider, m.model, c.input * 1.5, c.max, m.effort), usual = estimateCallMicro(m.provider, m.model, c.input, c.output);
    max += (bound ?? (usual ?? 0) * 4) * fois;
    probable = probable == null || usual == null ? null : probable + usual * fois;
    if (id === "look") { reprise += (bound ?? (usual ?? 0) * 4) * routes * n; repriseProbable += (usual ?? 0) * routes * n; }
  }
  // Les reprises de qualité, COMPTÉES AU CLIENT depuis le 30 novembre 2026 (`reprises-comptees.ts`) : chaque image refusée
  // refaite et relue au plus `REPRISES_MAX` fois (le plafond les compte toutes), au probable à sa part
  // (`TAUX_DES_REPRISES.imageDeLaMarque`). La borne du Studio, calculée sur `repriseMicro`, ne sert plus qu'aux pannes.
  const q = avecLesReprises({ maxMicro: Math.ceil(max), probableMicro: Math.ceil(probable ?? 0) }, { max: reprise, probable: repriseProbable }, { reprises: REPRISES_MAX, taux: TAUX_DES_REPRISES.imageDeLaMarque.taux });
  return { maxMicro: q.maxMicro, ...(probable ? { probableMicro: q.probableMicro } : {}), repriseMicro: Math.ceil(reprise), repriseProbableMicro: Math.ceil(repriseProbable) };
}

/**
 * Devis de la marque FINIE pour l'identité choisie : les images qui lui manquent (par défaut l'objet, les signes et les
 * trois publications), leur relecture, et la direction artistique si elle doit être réécrite. Le logo adopté, ses
 * déclinaisons et la charte sont rendus par le Studio, sans IA.
 */
export function finishQuote(slots: readonly ImageSlot[] = FINISH_SLOTS, settings?: ChainSettings): ChainQuote {
  const q = boardImagesQuote(1, settings, slots, []);
  // Le symbole seul, tiré du logo : une image carrée avec le logo en référence (sa relecture est déjà comptée avec celle des images).
  const unit = imageUnitMax("1:1", 1, true);
  // Le symbole refait après un refus : compté au client (30 novembre 2026), comme les autres images.
  const s = avecLesReprises({ maxMicro: q.maxMicro + unit, probableMicro: Math.ceil((q.probableMicro ?? 0) + unit / 1.25) }, { max: unit, probable: unit / 1.25 }, { reprises: REPRISES_MAX, taux: TAUX_DES_REPRISES.imageDeLaMarque.taux });
  return { maxMicro: s.maxMicro, ...(q.probableMicro ? { probableMicro: s.probableMicro } : {}), repriseMicro: (q.repriseMicro ?? 0) + unit, repriseProbableMicro: Math.ceil((q.repriseProbableMicro ?? 0) + unit / 1.25) };
}

// ---------------------------------------------------------------- formes rendues par les spécialistes

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const StudySchema = z.object({
  quotes: z.array(z.object({ text: z.string().min(1).max(600), url: z.string().max(2000) })).max(60).default([]),
  competitors: z.array(z.object({ name: z.string().min(1).max(80), url: z.string().max(2000).default(""), codes: z.string().max(300).default("") })).max(20).default([]),
  mould: z.string().max(600).default(""),
  substitutes: z.array(z.string().max(240)).max(10).default([]),
  facts: z.array(z.object({ text: z.string().min(1).max(400), url: z.string().max(2000) })).max(20).default([]),
  notFound: z.array(z.string().max(240)).max(10).default([]),
});
export type Study = z.infer<typeof StudySchema> & { sources: number; dropped: number; lecture?: LectureDeLEtude };

/**
 * Ce que l'étude a lu et pourquoi chaque parole de client écartée l'a été (essai réel du 27 novembre 2026 : « 0 parole
 * réelle de clients trouvée », sans savoir où elles s'étaient perdues). Un compte rendu pour le propriétaire, gardé dans
 * l'état de la tâche : il ne change rien à ce qui est gardé, et rien n'en part vers l'IA.
 */
export type LectureDeLEtude = {
  /** Les pages trouvées par les recherches, par famille, avec la longueur de leur extrait. */
  pages: { url: string; famille: ResearchCategory; extrait: number }[];
  /** Les paroles rendues par l'étude, avant les deux relectures. */
  proposees: number;
  /** Chaque parole écartée (texte coupé à 160 caractères) et pourquoi. */
  ecartees: { text: string; url: string; pourquoi: "hors_extrait" | "page_illisible" | "pas_relue" | "pas_sur_la_page" }[];
};

const StrategySchema = z.object({
  job: z.string().max(400).default(""),
  confessions: z.array(z.object({ text: z.string().min(1).max(300), quotes: z.array(z.number().int().min(0)).max(40).default([]) })).min(1).max(5),
  ideas: z.array(z.object({
    id: z.string().min(1).max(8), belief: z.string().min(1).max(300), confession: z.number().int().min(0).default(0),
    enemy: z.string().min(1).max(300), proof: z.string().min(1).max(300), cost: z.string().min(1).max(300),
    opposite: z.string().max(300).default(""), onlyUs: z.string().max(300).default(""), tone: z.string().max(160).default(""), strong: z.boolean().default(true),
  })).min(4).max(14),
});
export type Strategy = z.infer<typeof StrategySchema>;

const TeamSchema = z.object({ names: z.array(z.object({ name: z.string().min(1).max(60), detail: z.string().max(240).default(""), second: z.string().max(240).default(""), idea: z.string().max(8).default("") })).min(5).max(80) });
export type PoolName = z.infer<typeof TeamSchema>["names"][number] & { team: string };

const GROUNDS = ["blanc", "degrade", "sombre", "uni"] as const;
const ShortlistSchema = z.object({
  routes: z.array(z.object({
    idea: z.string().min(1).max(8), name: z.string().min(1).max(40), detail: z.string().max(240).default(""), second: z.string().max(240).default(""),
    why: z.string().max(400).default(""), trials: z.string().max(400).default(""), risks: z.array(z.string().max(240)).max(5).default([]),
    tone: z.string().max(160).default(""), ground: z.enum(GROUNDS), hue: z.string().max(60).default(""), type: z.string().max(80).default(""), reserve: z.boolean().default(false),
  })).min(1).max(10),
});
type Pick = z.infer<typeof ShortlistSchema>["routes"][number];
/**
 * La note sur 10 que le juge donne à un nom gardé ou presque gardé (26 novembre 2026 : le propriétaire veut toujours voir
 * ce que SINA écarte, et pourquoi). Elle n'est qu'écrite au compte rendu, jamais utilisée pour trier : une note absente
 * ou illisible (« 8/10 », un mot) ne fait jamais refuser la réponse du juge.
 */
const NoteDuJuge = z.preprocess((v) => {
  const n = typeof v === "string" ? Number.parseFloat(v.replace(",", ".")) : v;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 10 ? n : undefined;
}, z.number().min(0).max(10).optional());
export const JudgeSchema = z.object({
  kept: z.array(z.object({ name: z.string().min(1).max(60), seen: z.string().max(260).default(""), why: z.string().max(260).default(""), note: NoteDuJuge })).max(12).default([]),
  almost: z.array(z.object({ name: z.string().min(1).max(60), why: z.string().max(260).default(""), note: NoteDuJuge })).max(6).default([]),
});
export type VerdictDuJuge = z.infer<typeof JudgeSchema>;

const VerifySchema = z.object({ checks: z.array(z.object({ name: z.string().max(60), taken: z.boolean().default(false), url: z.string().max(2000).default(""), note: z.string().max(300).default(""), metierDuClient: z.string().max(200).default("") })).max(12).default([]) });

/** Route telle que la rend la direction artistique : la planche avec ses pictogrammes encore en SVG brut. */
const DraftBoard = BoardSchema.omit({ nameCheck: true, domains: true, signs: true, wordmark: true, idea: true, hero: true, object: true, site: true, posts: true, images: true }).extend({
  idea: BoardSchema.shape.idea.omit({ confessionSupport: true }),
  signs: z.array(BoardSchema.shape.signs.element.omit({ symbol: true, art: true }).extend({ symbolSvg: z.string().max(6000).default("") })).min(3).max(5),
  // Aucun dessin en code dans ce brouillon (lettre remplacée comprise) : les images de la planche sont créées à part.
  // « cut » (la vague qui coupe le nom) est le geste de « Pulpe » : jamais redonné à une nouvelle marque (retour du
  // propriétaire du 14 novembre 2026 : « Pelage et Coussinet, le logo c'est la même conception que Pulpe »).
  wordmark: WordmarkSchema.omit({ symbol: true, swap: true, cut: true }).extend({ symbolSvg: z.string().max(6000).default("") }),
  object: BoardSchema.shape.object.omit({ art: true }),
  site: BoardSchema.shape.site.omit({ art: true }),
  posts: z.array(BoardSchema.shape.posts.element.omit({ art: true })).length(3),
});
const DraftSchema = IdentitySchema.pick({ name: true, slogan: true, promise: true, territory: true, ground: true, gradient: true, palette: true, fonts: true, tone: true }).extend({
  nameWhy: z.string().max(400).default(""), nameAnchor: z.string().max(120).default(""), nameExpression: z.string().max(200).default(""),
  sloganTone: z.string().max(160).default(""), paletteFamily: z.string().max(120).default(""), fontStyle: z.string().max(120).default(""), why: z.string().max(500).default(""),
  board: DraftBoard,
});
type Draft = z.infer<typeof DraftSchema>;

export const ReaderSchema = z.object({ texts: z.array(z.object({ id: z.string().max(12), understood: z.string().max(400).default(""), clear: z.boolean().catch(true), why: z.string().max(300).default("") })).max(40).default([]) });
/** Les phrases courtes d'une planche que lisent les clients de la marque (jamais un texte gardé mot pour mot du client). */
export function readerTexts(x: Route, keptSlogan = false): { id: string; label: string; text: string }[] {
  const b = x.board;
  return [
    ...(keptSlogan ? [] : [{ id: `${x.key}-s`, label: "la signature", text: x.slogan }]),
    { id: `${x.key}-t`, label: "le titre du site", text: b.site.headline }, { id: `${x.key}-b`, label: "le bouton du site", text: b.site.button },
    ...b.posts.map((q, i) => ({ id: `${x.key}-p${i + 1}`, label: `la publication ${i + 1}`, text: q.text })),
  ].filter((t) => t.text?.trim());
}
const ReviewSchema = z.object({
  routes: z.array(z.object({
    key: z.string().max(2), score: z.number().min(0).max(10).default(0), verdict: z.enum(["garder", "reprendre"]).catch("reprendre"), fixes: z.array(z.string().max(400)).max(10).default([]),
    /** Le nom lui-même ne tient pas : une réserve déjà vérifiée le remplace (jamais un nom changé pendant une reprise). */
    replaceName: z.boolean().default(false).catch(false), nameDoubt: z.string().max(400).default(""),
  })).max(4).default([]),
  series: z.string().max(600).default(""),
});
const RecheckSchema = z.object({ routes: z.array(z.object({ key: z.string().max(2), better: z.boolean().default(true), remaining: z.array(z.string().max(400)).max(8).default([]), score: z.number().min(0).max(10).default(0) })).max(4).default([]) });

// ---------------------------------------------------------------- accès aux modèles (remplaçable par les tests)

export type ChainAi = {
  /** Recherche sur le web : les pages trouvées (liens vérifiés, places de marché exclues). */
  research: (id: string, query: string, /** La seule famille de pages cherchée. */ famille?: ResearchCategory) => Promise<WebFinding[]>;
  /** Appel d'un spécialiste, réponse contrôlée par son schéma. */
  ask: <S extends z.ZodType>(id: string, call: { system: string; prompt: string; schema: S; kind: CallId; prepare?: (raw: unknown) => unknown; /** Images jointes (le logo fini, pour la direction artistique). */ images?: { data: Buffer; label?: string }[] }) => Promise<z.infer<S>>;
  /** Création d'UNE image par le modèle d'images du Studio (route des images de SINA), avec ses images de référence. */
  draw: (id: string, call: { prompt: string; aspect: ImageAspect; logo?: Buffer | null; scene?: Buffer | null; /** Les vraies photos du produit du client, à reproduire fidèlement. */ product?: Buffer | null; /** « logo » : le symbole tiré du logo, par le modèle imposé des logos. */ usage?: "logo" }) => Promise<Buffer>;
  /**
   * UNE publication de la méthode validée (publications-methode.ts) : le texte assemblé par le code, la taille demandée,
   * le logo officiel puis les vraies photos du produit. Rend l'image brute (le recadrage exact se fait ensuite).
   */
  publier?: (id: string, call: { texte: string; taille: string; logo: { assetId: string | null; data: Buffer }; photos: { assetId: string | null; data: Buffer }[] }) => Promise<Buffer>;
  /** Relecture par un modèle qui voit : des images et une consigne, réponse contrôlée par son schéma. */
  /**
   * Le résumé du client, le même pour toute la chaîne (22 novembre 2026) : une demande qui commence par lui l'envoie à
   * part, gardé en mémoire chez le fournisseur après la consigne, au lieu de le relire au plein prix à chaque appel.
   */
  partage?: (brief: string) => void;
  look: <S extends z.ZodType>(id: string, call: { system: string; prompt: string; schema: S; images: { data: Buffer; label?: string }[]; /** Images identiques pour tous les clients (planche des logos aimés) : en tête, gardées en mémoire. */ fixes?: { data: Buffer; label?: string }[] }) => Promise<z.infer<S>>;
};
export const brandChainDeps: { ai?: (ctx: JobContext) => ChainAi } = {};
/** Le contrôle des noms de domaine interroge le registre : sous une IA simulée (essais), seulement si le test fournit aussi le registre. */
const domainsOn = () => !brandChainDeps.ai || !!domainDeps.lookup;

/**
 * Travail en différé pour les textes de la chaîne (lot 2) : moitié prix chez Anthropic, avec une attente bornée (voir
 * `ai/llm.ts`). Les images n'en profitent pas : le modèle d'images n'a pas de tarif différé. Réglage `sina.differe`
 * (allumé par défaut ; « false » pour comparer avec le direct pendant un essai).
 */
export const deferredOn = (): boolean => getJsonSetting<boolean>("sina.differe", true) !== false;

/** Les appels de la chaîne qui reviennent, l'un après l'autre, avec la même consigne (un par route). */
const REPETES = new Set<CallId>(["direction", "fix", "imagery", "team", "teamShort"]);
/** Les appels de la chaîne dont la consigne ne sert qu'une fois par projet : aucun point de mémoire. */
const UNIQUES = new Set<CallId>(["study", "shortlist", "verify", "reader"]);

/** Une demande qui commence par le résumé du client, coupée en deux : le résumé à part (gardé en mémoire), le reste. */
export function coupeLeResume(commun: string, kind: CallId, prompt: string): { context?: string; prompt: string } {
  return commun && REPETES.has(kind) && prompt.startsWith(`${commun}\n\n`) ? { context: commun, prompt: prompt.slice(commun.length + 2) } : { prompt };
}

function realAi(ctx: JobContext, who: { userId: string; projectId: string; /** Pays du client pour l'outil de recherche web (France par défaut). */ pays?: string }, s: ChainSettings, capMicro: number, direct = false): ChainAi {
  const scope = (step: string) => ({ jobId: ctx.job.id, projectId: who.projectId, step, costCapMicro: capMicro });
  // Une retouche ou la fin de la marque part en direct : le client attend devant, et le différé n'y fait gagner que
  // quelques centimes pour un quart d'heure d'attente (essai réel : vingt minutes pour quatre logos).
  const deferred = deferredOn() && !direct;
  let commun = "";
  /** La demande coupée en deux : le résumé du client à part (gardé en mémoire), le reste propre à l'appel. */
  // Seulement pour les appels qui reviennent plusieurs fois avec la même consigne (un par route) : la mise
  // en mémoire se paie à l'écriture, elle ne rapporte que si elle est relue.
  const coupe = (kind: CallId, prompt: string) => coupeLeResume(commun, kind, prompt);
  return {
    partage: (brief) => { commun = brief.length >= 400 ? brief : ""; },
    research: async (id, query, famille) => (await withTrace(scope(`brand-${id}`), () => webResearch({ userId: who.userId, projectId: who.projectId, jobId: ctx.job.id, usageKey: `${ctx.job.id}:brand:web:${id}`, prefer: s.craft, maxSearches: BRAND_SEARCHES, ...(famille ? { consigne: consigneUneFamille(famille) } : {}), ...(who.pays ? { pays: who.pays } : {}) }, query))).findings,
    ask: (id, c) => withTrace(scope(`brand-${id}`), () => llmJson({
      task: "strategy", userId: who.userId, projectId: who.projectId, jobId: ctx.job.id, system: c.system, ...coupe(c.kind, c.prompt), ...(UNIQUES.has(c.kind) ? { teteUnique: true } : {}), ...(c.images?.length ? { images: c.images } : {}), promptKey: `syna-brand-${c.kind}-1`,
      prepare: c.prepare, maxTokens: CALLS[c.kind].max, usageKey: `${ctx.job.id}:brand:${id}`, deferred,
      // Une demande changée depuis un appel coupé (limites du 23 novembre 2026) part sous une clé neuve, jamais refusée.
      nouvelleSiChangee: true,
      // Une équipe de noms coupée n'est pas redemandée telle quelle avec plus de place : la chaîne la reprend, une
      // fois, avec moins de noms (runSinaBrandJob). Les autres appels gardent leur reprise avec plus de place.
      ...(EQUIPES.has(c.kind) ? { maxOutputTokens: CALLS[c.kind].max, sansRelanceCoupee: true } : { maxOutputTokens: CALLS[c.kind].max + 6000 }),
      routing: { difficulty: CALLS[c.kind].tier === "strong" ? "complex" : "standard", prefer: modelOf(s, c.kind) },
    }, c.schema)),
    // Route imposée (celle du devis), aucun relais vers un autre modèle ; le plafond de la tâche vaut aussi pour les images.
    // Un logo passe par l'usage « logo » (politique du propriétaire du 18 octobre, logo-policy.ts) ; jamais par celui des photos.
    draw: (id, c) => withTrace(scope(`brand-${id}`), () => c.usage === "logo"
      ? aiBoardLogo({ userId: who.userId, projectId: who.projectId, jobId: ctx.job.id, usageKey: `${ctx.job.id}:brand:${id}` }, { prompt: c.prompt, aspect: "1:1", logo: c.logo ?? null })
      : withQuotedImageRoute(boardImageRoute(), () => aiSiteImageHd({ userId: who.userId, projectId: who.projectId, jobId: ctx.job.id, usageKey: `${ctx.job.id}:brand:${id}` }, { prompt: c.prompt, aspect: c.aspect, logo: c.logo ?? null, scene: c.scene ?? null, product: c.product ?? null }))),
    // Le seul chemin direct des publications de la méthode (logo-policy.ts) ; le plafond de la tâche vaut aussi pour lui.
    publier: (id, c) => withTrace(scope(`brand-${id}`), () => aiPublicationMethode({ userId: who.userId, projectId: who.projectId, jobId: ctx.job.id, usageKey: `${ctx.job.id}:brand:${id}` }, c)),
    look: (id, c) => withTrace(scope(`brand-${id}`), () => llmJson({
      task: "quality_control", userId: who.userId, projectId: who.projectId, jobId: ctx.job.id, system: c.system, prompt: c.prompt, images: c.images, ...(c.fixes?.length ? { imagesFixes: c.fixes } : {}), promptKey: "syna-brand-look-1",
      maxTokens: CALLS.look.max, maxOutputTokens: CALLS.look.max + 2000, usageKey: `${ctx.job.id}:brand:${id}`, deferred, nouvelleSiChangee: true, routing: { difficulty: "complex", prefer: modelOf(s, "look") },
    }, c.schema)),
  };
}

// ---------------------------------------------------------------- contrôles gratuits des temps de la chaîne

/**
 * Un texte comparé « mot pour mot », sans ce qui ne change aucun mot : la casse, les guillemets, la forme des apostrophes et
 * des tirets, les espaces. Aussi, depuis l'essai réel de la maroquinerie (27 novembre 2026, aucune parole de client gardée) :
 * la forme Unicode des accents (une page en lettres décomposées, NFD, ne se lisait jamais comme la parole recopiée), les
 * caractères invisibles (trait d'union conditionnel, espace sans chasse), les ligatures œ et æ, et l'espace de la
 * typographie française avant « ! ? ; : % » (« super ! » sur la page, « super! » recopié). Appliqué aux deux côtés : aucun
 * mot différent ne passe.
 */
export const loose = (s: string) => s.normalize("NFC").toLowerCase()
  .replace(/[\u00AD\u200B-\u200D\u2060\uFEFF]/g, "").replace(/œ/g, "oe").replace(/æ/g, "ae")
  .replace(/[’‘‛ʼ′`´]/g, "'").replace(/[«»“”„‟"]/g, " ").replace(/[‐‑‒–—]/g, "-")
  .replace(/\s+([!?;:%])/g, "$1").replace(/\s+/g, " ").trim();
/**
 * La même page, quelle que soit la façon dont son adresse est écrite : sans ancre ni paramètres, sans « / » final, sans
 * « www. », http ou https, nom de domaine sans casse, lettres accentuées encodées (« %C3%A9 ») ou non. Une parole citée avec
 * l'adresse de sa page écrite autrement que dans la recherche était écartée « hors extrait » sans avoir été comparée.
 */
const cleDeLAdresse = (u: string) => {
  const sans = u.trim().replace(/[#?].*$/, "").replace(/\/+$/, "");
  let d = sans;
  try { d = decodeURI(sans); } catch { /* adresse mal encodée : comparée telle quelle */ }
  return d.replace(/^https?:\/\//i, "").replace(/^([^/]*)/, (h) => h.toLowerCase().replace(/^www\./, "")).normalize("NFC");
};
export const sameUrl = (a: string, b: string) => cleDeLAdresse(a) === cleDeLAdresse(b);

/**
 * Paroles de clients réellement lues : seules restent celles dont le texte se retrouve MOT POUR MOT dans l'extrait de
 * la page citée (les morceaux séparés par « … » sont cherchés un par un). Une parole réécrite ou imaginée disparaît.
 */
export function verifiedQuotes(quotes: { text: string; url: string }[], findings: WebFinding[]): { kept: { text: string; url: string }[]; dropped: number } {
  const kept = quotes.filter((q) => {
    const page = findings.find((f) => sameUrl(f.url, q.url));
    if (!page) return false;
    const text = loose(page.excerpt), parts = q.text.split(/…|\[\.\.\.\]|\.\.\./).map(loose).filter((p) => p.length >= 8);
    return parts.length > 0 && parts.every((p) => text.includes(p));
  });
  return { kept, dropped: quotes.length - kept.length };
}

/**
 * Les lettres accentuées écrites en entités nommées (« &eacute; », « &ccedil; », « &oelig; »), fréquentes sur les forums et
 * les vieux sites français (essai réel de la maroquinerie, 27 novembre 2026 : aucune parole de client gardée) : sans elles,
 * une parole recopiée avec ses accents ne se retrouvait jamais sur sa page.
 */
const ENTITES_NOMMEES: Record<string, string> = (() => {
  const m: Record<string, string> = { oelig: "œ", OElig: "Œ", aelig: "æ", AElig: "Æ", szlig: "ß", euro: "€", ndash: "–", mdash: "—", sbquo: "‚", bdquo: "„", thinsp: " ", ensp: " ", emsp: " ", shy: "", deg: "°", middot: "·", bull: "•" };
  // La lettre décomposée (NFD) donne le nom de l'accent : « é » = « e » + accent aigu → « eacute » et « Eacute ».
  const ACCENT: Record<string, string> = { "̀": "grave", "́": "acute", "̂": "circ", "̃": "tilde", "̈": "uml", "̊": "ring", "̧": "cedil" };
  for (const l of "àáâãäåèéêëìíîïòóôõöùúûüýÿñç") {
    const [base, marque] = [...l.normalize("NFD")];
    m[`${base}${ACCENT[marque]}`] = l;
    m[`${base.toUpperCase()}${ACCENT[marque]}`] = l.toUpperCase();
  }
  return m;
})();

/** Texte lisible d'une page (balises retirées, entités et échappements décodés) : sert à y retrouver une parole citée. */
export function pageText(html: string): string {
  return html
    .replace(/\\u([0-9a-fA-F]{4})/g, (_m, h: string) => String.fromCharCode(parseInt(h, 16))).replace(/\\[nrt]/g, " ").replace(/\\(["'/])/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, h: string) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_m, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&apos;|&rsquo;|&lsquo;/g, "'").replace(/&laquo;|&raquo;|&ldquo;|&rdquo;/g, '"').replace(/&hellip;/g, "…").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&([a-zA-Z]{2,8});/g, (tout, nom: string) => ENTITES_NOMMEES[nom] ?? tout)
    .replace(/\s+/g, " ").trim();
}

/**
 * Le texte d'une page téléchargée, dans son vrai jeu de caractères : celui que disent l'en-tête de la réponse ou la page
 * elle-même (« charset=… »), sinon l'UTF-8. Une page en ISO-8859-1 ou en windows-1252 (vieux forums français) lue comme de
 * l'UTF-8 perdait tous ses accents, et aucune parole citée ne s'y retrouvait.
 */
export function texteDeLaPage(body: Buffer, contentType = ""): string {
  const tete = body.subarray(0, 4096).toString("latin1");
  const dit = (contentType.match(/charset\s*=\s*["']?([\w-]+)/i) ?? tete.match(/<meta[^>]+charset\s*=\s*["']?([\w-]+)/i))?.[1]?.toLowerCase() ?? "utf-8";
  const jeu = /^(iso-?8859-?1|latin-?1|windows-?1252|cp1252|iso-?8859-?15)$/.test(dit) ? "windows-1252" : "utf-8";
  try { return new TextDecoder(jeu).decode(body); } catch { return body.toString("utf8"); }
}

/** Téléchargement d'une page citée (gratuit, adresse publique seulement) ; null si elle ne se laisse pas lire. Remplaçable par les tests. */
export const brandPageDeps: { read?: (url: string) => Promise<string | null> } = {};
async function readPage(url: string): Promise<string | null> {
  try {
    const html = brandPageDeps.read ? await brandPageDeps.read(url) : await (async () => { const r = await safeFetch(url, { maxBytes: 2_500_000, timeoutMs: 12_000 }); return r.status < 400 ? texteDeLaPage(r.body, r.type) : null; })();
    return html == null ? null : pageText(html);
  } catch { return null; }
}

/** La parole se lit-elle vraiment, mot pour mot, dans le texte de la page ? (morceaux séparés par « … » cherchés un par un) */
export function quoteOnPage(quote: string, text: string): boolean {
  const page = loose(text), parts = quote.split(/…|\[\.\.\.\]|\.\.\./).map(loose).filter((p) => p.length >= 8);
  return parts.length > 0 && parts.every((p) => page.includes(p));
}

/**
 * Relecture des PAGES elles-mêmes : la recherche rapporte des extraits, qu'un modèle a écrits ; une parole de client
 * n'est gardée comme « réelle » que si le Studio la retrouve, mot pour mot, en relisant la page citée. Une page qui ne
 * se laisse pas relire (avis chargés après coup, accès refusé) fait écarter ses paroles : c'est dit, jamais maquillé.
 */
export async function quotesReadOnPages(quotes: { text: string; url: string }[]): Promise<{
  kept: { text: string; url: string }[]; unread: number;
  /** Pourquoi chaque parole écartée l'a été (compte rendu de l'essai, aucun effet sur ce qui est gardé). */
  ecartees: { text: string; url: string; pourquoi: "page_illisible" | "pas_relue" | "pas_sur_la_page" }[];
}> {
  const urls = [...new Set(quotes.map((q) => q.url))].slice(0, MAX_PAGES_REREAD);
  const texts = new Map(await Promise.all(urls.map(async (u) => [u, await readPage(u)] as const)));
  const kept: { text: string; url: string }[] = [], ecartees: { text: string; url: string; pourquoi: "page_illisible" | "pas_relue" | "pas_sur_la_page" }[] = [];
  for (const q of quotes) {
    const t = texts.get(q.url);
    if (t && quoteOnPage(q.text, t)) kept.push(q);
    else ecartees.push({ ...q, pourquoi: !texts.has(q.url) ? "pas_relue" : !t ? "page_illisible" : "pas_sur_la_page" });
  }
  return { kept, unread: quotes.length - kept.length, ecartees };
}

/**
 * Un nom bâti sur un nom déjà montré n'est pas un autre nom (essai réel du 13 novembre 2026 : « Pulpe Vive » gardé par
 * le juge alors que « Pulpe » avait déjà sa planche) : il n'est jamais reproposé. Comparaison mot à mot, sans la casse.
 */
export function builtOnShown(name: string, shown: string[]): boolean {
  const words = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const n = words(name);
  return shown.some((s) => {
    const w = words(s);
    if (!w.length || w.length > n.length) return false;
    for (let i = 0; i + w.length <= n.length; i++) if (w.every((x, k) => n[i + k] === x)) return true;
    return false;
  });
}

/** Réserve de noms : toutes les équipes réunies, sans les noms mal formés, recopiés, déjà montrés ou d'un concurrent. */
export function namePool(teams: { team: string; names: z.infer<typeof TeamSchema>["names"] }[], opts: { competitors?: string[]; shown?: string[] } = {}): PoolName[] {
  return namePoolDetaille(teams, opts).pool;
}

/** Un nom écarté par un contrôle gratuit du code, avec la raison dite en clair (compte rendu, jamais montré au client). */
export type NomEcarteParLeCode = { nom: string; equipe: string; raison: string };

/**
 * La réserve de noms ET ce qu'elle écarte, avec la raison (26 novembre 2026 : le propriétaire veut toujours voir ce que
 * SINA écarte, et pourquoi). Le tri est exactement celui de `namePool`, dont c'est le seul code. Un nom donné deux fois
 * n'est pas écarté (il reste une fois dans la réserve) ; `premierTour` ne sert qu'à écrire « déjà trouvé au premier
 * tour » au lieu de « déjà montré au client ».
 */
export function namePoolDetaille(teams: { team: string; names: z.infer<typeof TeamSchema>["names"] }[], opts: { competitors?: string[]; shown?: string[]; premierTour?: string[] } = {}): { pool: PoolName[]; ecartes: NomEcarteParLeCode[] } {
  const concurrents = new Set((opts.competitors ?? []).map(normText)), premier = new Set((opts.premierTour ?? []).map(normText));
  const banned = new Set([...(opts.competitors ?? []), ...(opts.shown ?? [])].map(normText));
  const seen = new Set<string>(), dejaEcartes = new Set<string>(), out: PoolName[] = [], ecartes: NomEcarteParLeCode[] = [];
  const montre = (cle: string) => (premier.has(cle) ? "déjà trouvé au premier tour" : "déjà montré au client");
  // Une équipe après l'autre, à tour de rôle : aucune ne remplit la réserve à elle seule.
  const longest = Math.max(0, ...teams.map((t) => t.names.length));
  for (let i = 0; i < longest; i++) for (const t of teams) {
    const n = t.names[i];
    if (!n) continue;
    const key = normText(n.name);
    if (key && seen.has(key)) continue;
    const raison = !key ? "nom vide"
      : banned.has(key) ? (concurrents.has(key) ? "nom d'un concurrent trouvé par l'étude" : montre(key))
      : builtOnShown(n.name, opts.shown ?? []) ? (() => { const base = (opts.shown ?? []).find((x) => builtOnShown(n.name, [x])) ?? ""; return `construit sur « ${base} », ${montre(normText(base))}`; })()
      : nameIssues(n.name).length ? `nom mal formé : ${nameIssues(n.name)[0].replace(/\.$/, "")}`
      : isReferenceName(n.name) ? "un des noms d'exemple du cahier de SINA, jamais recopié"
      : null;
    if (raison) { if (!dejaEcartes.has(key)) { dejaEcartes.add(key); ecartes.push({ nom: n.name.trim(), equipe: t.team, raison }); } continue; }
    seen.add(key);
    out.push({ ...n, name: n.name.trim(), team: t.team });
  }
  for (const n of out.slice(240)) ecartes.push({ nom: n.name, equipe: n.team, raison: "au-delà des 240 premiers noms de la réserve (la liste est bornée)" });
  return { pool: out.slice(0, 240), ecartes };
}

/**
 * Ce que le juge garde d'une liste : seuls des noms réellement présents dans la liste comptent (le juge ne trouve pas de
 * noms, il trie), chacun une fois. Rend aussi les noms qu'il a rendus sans qu'ils soient dans la liste : ils sont ignorés.
 */
export function verdictSurLaListe(list: PoolName[], r: VerdictDuJuge, judged: VerdictDuJuge["kept"], almost: VerdictDuJuge["almost"]): { inconnus: string[] } {
  const known = (name: string) => list.some((n) => normText(n.name) === normText(name));
  judged.push(...r.kept.filter((k) => known(k.name) && !judged.some((x) => normText(x.name) === normText(k.name))));
  almost.push(...r.almost.filter((k) => known(k.name) && !almost.some((x) => normText(x.name) === normText(k.name))));
  return { inconnus: [...r.kept, ...r.almost].map((k) => k.name).filter((name) => !known(name)) };
}

/**
 * Les noms permis après le juge : ceux qu'il garde ; trop peu, même après le second tour : les « presque », puis les
 * premiers trouvés, avec le doute dit.
 */
export function nomsPermisApresLeJuge(o: { first: PoolName[]; second: PoolName[]; judged: VerdictDuJuge["kept"]; almost: VerdictDuJuge["almost"]; todo: number }): { allowed: PoolName[]; doubts: Map<string, string> } {
  const doubts = new Map<string, string>();
  const found = (name: string) => [...o.first, ...o.second].find((n) => normText(n.name) === normText(name));
  const allowed = o.judged.map((k) => found(k.name)).filter((n): n is PoolName => !!n);
  for (const k of o.almost) { if (allowed.length >= o.todo) break; const n = found(k.name); if (n && !allowed.includes(n)) { allowed.push(n); doubts.set(normText(n.name), k.why.replace(/\.+$/, "")); } }
  for (const n of o.first) { if (allowed.length >= o.todo) break; if (!allowed.includes(n)) { allowed.push(n); doubts.set(normText(n.name), L("il n'a pas passé mon contrôle le plus sévère", "it did not pass my strictest check")); } }
  return { allowed, doubts };
}

/**
 * Pourquoi un nom de la réserve n'est pas envoyé au juge (null : il l'est). Le contrôle gratuit d'avant le juge : un nom
 * mal formé, recopié des exemples, déjà refusé par le propriétaire, ou bâti sur un nom déjà montré.
 */
export function raisonDuNomPasLibre(name: string, shown: string[]): string | null {
  const issues = nameIssues(name);
  if (issues.length) return `nom mal formé : ${issues[0].replace(/\.$/, "")}`;
  if (isReferenceName(name)) return "un des noms d'exemple du cahier de SINA, jamais recopié";
  if (NAME_REFUSALS.some((r) => normText(r.name) === normText(name))) return "un nom que le propriétaire a déjà refusé";
  if (builtOnShown(name, shown)) return "construit sur un nom déjà montré au client";
  return null;
}

/** La clé, dans l'état de la tâche des noms, de ses noms écartés (suivie du numéro de la proposition). */
export const CLE_DES_NOMS_ECARTES = "ecartes:noms";

/** Un nom écarté, à quel tour, à quelle étape, et pourquoi (compte rendu pour le propriétaire, jamais montré au client). */
export type NomEcarte = {
  tour: 1 | 2;
  /** « controle » : les contrôles gratuits du code ; « juge » : le juge des noms ; « verification » : la vérification. */
  etape: "controle" | "juge" | "verification";
  nom: string; equipe?: string; raison: string;
  /** La note sur 10 du juge, quand il en a donné une (seulement pour les noms presque gardés). */
  note?: number | null;
  /** « presque » : presque gardé par le juge, avec sa raison ; « refuse » : refusé sans raison écrite ; « ignore » : rendu par le juge sans être dans la liste. */
  verdict?: "presque" | "refuse" | "ignore";
};
export type NomsEcartes = {
  tours: { tour: 1 | 2; trouves: number; ecartesParLeCode: number; juges: number; gardesParLeJuge: number }[];
  ecartes: NomEcarte[];
  /** Les noms permis après le juge (doutes compris), puis ceux envoyés à la vérification et ceux qu'elle laisse. */
  permis: string[]; verifies: string[]; libres: string[];
  /**
   * La vérification sur le web a-t-elle comparé des pages aux noms (false : les noms sont montrés comme non vérifiés,
   * jamais « vérifiés » ; null : pas encore faite). `pourquoiNonVerifie` dit pourquoi rien n'a été comparé.
   */
  verificationFaite: boolean | null;
  pourquoiNonVerifie?: PourquoiNonVerifie | null;
};
type EquipesDeNoms = { team: string; names: z.infer<typeof TeamSchema>["names"] }[];
/**
 * Ce que la vérification des noms gardés a rendu. `compare` : des pages trouvées sur le web ont été comparées aux noms
 * (une tâche d'avant le 26 novembre 2026 ne l'a pas : la comparaison se lit alors à `preuves`, posé seulement après elle,
 * ou à un nom trouvé pris ; sans l'un ni l'autre, rien ne prouve qu'une page ait été comparée : non vérifié).
 */
type VerificationDesNoms = {
  done: boolean; compare?: boolean; taken: string[]; preuves?: { name: string; url: string; note: string }[];
  /**
   * Les noms dits « pris » en les comparant à un AUTRE métier que celui de la fiche (essai réel du 27 novembre 2026 : un
   * nom écarté parce que « c'est le même secteur que ton projet de vêtements », pour une maroquinerie) : ce résultat ne
   * compte pas ; le nom n'est pas écarté, mais il n'est pas dit « vérifié » non plus.
   */
  aRevoir?: { name: string; url: string; note: string; metier: string }[];
};

/** Les mots d'un texte qui comptent (quatre lettres au moins), sans accents ni casse. */
const motsQuiComptent = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^a-z0-9]+/).filter((m) => m.length >= 4);
/** Les mots qui ne disent aucun métier (« ton projet de … », « une boutique qui vend … »). */
const MOTS_SANS_METIER = new Set(["dans", "pour", "avec", "sans", "leur", "leurs", "cette", "celui", "celle", "comme", "plus", "tout", "tous", "toutes", "autre", "autres", "vend", "vends", "vendre", "vente", "ligne", "fabrique", "fabriquer", "propose", "proposer", "projet", "metier", "activite", "secteur", "client", "clients", "marque", "boutique", "entreprise", "produits", "produit", "services", "service", "prestations", "prestation", "france", "francais", "francaise"]);
/** Un mot est-il dans la fiche, au singulier ou au pluriel près ? */
const dansLaFiche = (mot: string, fiche: Set<string>) => fiche.has(mot) || fiche.has(mot.replace(/[sx]$/, "")) || fiche.has(`${mot}s`) || fiche.has(`${mot}x`);

/**
 * Le métier que le vérificateur des noms prête au client, quand ce n'est pas celui de sa fiche (contrôle gratuit) : le
 * métier qu'il a recopié (`metierDuClient`), sinon celui que sa note lui prête (« ton projet de … », « ta boutique de … »).
 * Un seul mot de métier absent de la fiche suffit : la comparaison n'a pas été faite avec CE client. null : rien à redire.
 */
export function metierPreteAuClient(c: { note?: string; metierDuClient?: string }, fiche: string): string | null {
  const mots = new Set(motsQuiComptent(fiche));
  const etranger = (t: string) => motsQuiComptent(t).filter((m) => !MOTS_SANS_METIER.has(m)).some((m) => !dansLaFiche(m, mots));
  const recopie = (c.metierDuClient ?? "").trim();
  if (recopie && etranger(recopie)) return recopie;
  const m = (c.note ?? "").match(/(?:^|[^\p{L}])(?:ton|ta|tes)\s+(?:propre\s+)?(?:projet|métier|metier|activité|activite|secteur|boutique|marque|entreprise|commerce|atelier)s?\s+(?:de\s+|d['’]\s*|du\s+|des\s+|en\s+)?([^,.;:()«»"]{2,80})/iu);
  if (m && etranger(m[1])) return m[1].trim();
  return null;
}

/**
 * L'état de la vérification des noms : « verifie » seulement si des pages ont été comparées aux noms (décision du
 * 26 novembre 2026 : un nom n'est jamais marqué « vérifié » si rien n'a été comparé) ; sinon « non_verifie », avec la raison.
 */
export function etatDeLaVerification(v: VerificationDesNoms | null | undefined): { verification: VerificationDesNomsMontres; pourquoi: PourquoiNonVerifie | null } {
  if (!v || !v.done) return { verification: "non_verifie", pourquoi: "recherche_impossible" };
  return (v.compare ?? (Array.isArray(v.preuves) || v.taken.length > 0)) ? { verification: "verifie", pourquoi: null } : { verification: "non_verifie", pourquoi: "rien_trouve" };
}

/**
 * LA vérification des noms sur le web, la seule (la tâche des noms et l'ancien chemin des routes l'appellent toutes les
 * deux) : une recherche des noms ; sans aucune page, elle est refaite UNE fois, autrement formulée (essai réel du
 * torréfacteur, 26 novembre 2026 : les noms étaient dits vérifiés après une seule recherche vide), comptée au devis ;
 * toujours rien, rien n'est comparé et les noms seront dits « non vérifiés » (`etatDeLaVerification`). Avec des pages, le
 * vérificateur les compare ; un nom n'est dit « pris » que sur une page réellement trouvée. `id` : celui des appels
 * (la recherche refaite prend `${id}-2`). Une recherche impossible : `done` faux (le plafond atteint arrête la tâche).
 */
export async function verifierLesNoms(ai: { research: ChainAi["research"]; ask: ChainAi["ask"] }, id: string, noms: string[], brief: string): Promise<VerificationDesNoms> {
  try {
    let findings = await ai.research(id, P.verifyQuery(noms, brief), "competitors");
    if (!findings.length) findings = await ai.research(`${id}-2`, P.verifyQueryAutrement(noms, brief), "competitors");
    if (!findings.length) return { done: true, compare: false, taken: [] };
    // La fiche du client part AVEC les pages (essai réel du 27 novembre 2026 : sans elle, le vérificateur devinait le
    // métier du client d'après les pages et l'a pris pour un autre).
    const r = await ai.ask(id, { kind: "verify", system: P.VERIFY_SYSTEM, schema: VerifySchema, prompt: P.verifyPrompt(noms, brief, findings) });
    // `preuves` : ce que la vérification a vu, et où (le compte rendu des noms écartés, les noms pris des routes). Un nom
    // dit pris en le comparant à un autre métier que celui de la fiche n'est pas une preuve (`metierPreteAuClient`).
    const preuves: NonNullable<VerificationDesNoms["preuves"]> = [], aRevoir: NonNullable<VerificationDesNoms["aRevoir"]> = [];
    for (const c of r.checks.filter((x) => x.taken && findings.some((f) => sameUrl(f.url, x.url)))) {
      const metier = metierPreteAuClient(c, brief);
      if (metier) aRevoir.push({ name: c.name, url: c.url, note: c.note, metier });
      else preuves.push({ name: c.name, url: c.url, note: c.note });
    }
    return { done: true, compare: true, taken: preuves.map((c) => c.name), preuves, ...(aRevoir.length ? { aRevoir } : {}) };
  } catch (e) { if (e instanceof CostCapReached) throw e; return { done: false, compare: false, taken: [] }; }
}

/**
 * Les noms écartés à chaque tour, avec la raison et, quand le juge en donne une, la note (26 novembre 2026 : le
 * propriétaire veut toujours voir ce que SINA écarte, et pourquoi). Refait exactement le tri de la tâche des noms avec ses
 * propres morceaux (`namePoolDetaille`, `raisonDuNomPasLibre`, `verdictSurLaListe`, `nomsPermisApresLeJuge`), à partir de
 * ce que les équipes, le juge et la vérification ont rendu : aucun appel, aucune dépense.
 */
export function nomsEcartes(o: { equipes1: EquipesDeNoms; equipes2?: EquipesDeNoms | null; concurrents: string[]; dejaMontres: string[]; juge1?: VerdictDuJuge | null; juge2?: VerdictDuJuge | null; todo: number; verification?: VerificationDesNoms | null }): NomsEcartes {
  const ecartes: NomEcarte[] = [], tours: NomsEcartes["tours"] = [];
  const judged: VerdictDuJuge["kept"] = [], almost: VerdictDuJuge["almost"] = [];
  const unTour = (tour: 1 | 2, equipes: EquipesDeNoms, shown: string[], premierTour?: string[], juge?: VerdictDuJuge | null) => {
    const { pool, ecartes: parLeCode } = namePoolDetaille(equipes, { competitors: o.concurrents, shown, ...(premierTour ? { premierTour } : {}) });
    ecartes.push(...parLeCode.map((e) => ({ tour, etape: "controle" as const, nom: e.nom, equipe: e.equipe, raison: e.raison })));
    const liste: PoolName[] = [];
    for (const n of pool) { const raison = raisonDuNomPasLibre(n.name, o.dejaMontres); if (raison) ecartes.push({ tour, etape: "controle", nom: n.name, equipe: n.team, raison }); else liste.push(n); }
    const avant = judged.length;
    if (liste.length && juge) for (const nom of verdictSurLaListe(liste, juge, judged, almost).inconnus) ecartes.push({ tour, etape: "juge", nom, raison: "rendu par le juge alors qu'il n'est pas dans la liste reçue (recopié de travers ?) : ignoré", verdict: "ignore" });
    tours.push({ tour, trouves: pool.length + parLeCode.length, ecartesParLeCode: parLeCode.length + pool.length - liste.length, juges: liste.length, gardesParLeJuge: judged.length - avant });
    return { pool, liste, jugee: !!juge };
  };
  const t1 = unTour(1, o.equipes1, o.dejaMontres, undefined, o.juge1);
  const t2 = o.equipes2 ? unTour(2, o.equipes2, [...o.dejaMontres, ...t1.pool.map((n) => n.name)], t1.pool.map((n) => n.name), o.juge2) : null;
  const { allowed } = nomsPermisApresLeJuge({ first: t1.liste, second: t2?.liste ?? [], judged, almost, todo: o.todo });
  const permis = new Set(allowed.map((n) => normText(n.name)));
  for (const [tour, t] of [[1, t1], [2, t2]] as const) {
    if (!t) continue;
    for (const n of t.liste) {
      if (permis.has(normText(n.name))) continue;
      const presque = almost.find((k) => normText(k.name) === normText(n.name));
      ecartes.push(presque
        ? { tour, etape: "juge", nom: n.name, equipe: n.team, raison: presque.why || "presque gardé, sans raison écrite", note: presque.note ?? null, verdict: "presque" }
        : { tour, etape: "juge", nom: n.name, equipe: n.team, raison: t.jugee ? "refusé par le juge, sans raison écrite (il n'écrit une raison et une note que pour les noms presque gardés)" : "pas jugé (le juge n'a pas rendu de réponse pour ce tour)", note: null, verdict: "refuse" });
    }
  }
  const tourDe = (name: string): 1 | 2 => (t1.liste.some((n) => normText(n.name) === normText(name)) ? 1 : 2);
  const candidats = allowed.map((n) => n.name).slice(0, 12);
  for (const n of allowed.slice(12)) ecartes.push({ tour: tourDe(n.name), etape: "verification", nom: n.name, equipe: n.team, raison: "au-delà des 12 noms envoyés à la vérification" });
  const v = o.verification ?? null;
  const pris = (name: string) => !!v?.taken.some((t) => normText(t) === normText(name));
  for (const name of candidats) {
    if (!pris(name)) continue;
    const p = v?.preuves?.find((x) => normText(x.name) === normText(name));
    ecartes.push({ tour: tourDe(name), etape: "verification", nom: name, equipe: allowed.find((n) => n.name === name)?.team, raison: `déjà porté par une marque du même secteur${p?.note ? ` : ${p.note.replace(/\.+$/, "")}` : ""}${p?.url ? ` (${p.url})` : " (page trouvée par la recherche)"}` });
  }
  // Dans l'ordre du travail : tour par tour, les contrôles, puis le juge ; la vérification à la fin.
  const rang = (x: NomEcarte) => (x.etape === "verification" ? 10 : x.tour * 2 + (x.etape === "juge" ? 1 : 0));
  ecartes.sort((a, b) => rang(a) - rang(b));
  const etat = v ? etatDeLaVerification(v) : null;
  return { tours, ecartes, permis: allowed.map((n) => n.name), verifies: candidats, libres: candidats.filter((n) => !pris(n)), verificationFaite: etat ? etat.verification === "verifie" : null, ...(etat ? { pourquoiNonVerifie: etat.pourquoi } : {}) };
}

/**
 * Les noms écartés d'une tâche des noms déjà faite, relus dans son état (ses points de reprise), sans aucun appel :
 * d'abord ce que la tâche a gardé (`CLE_DES_NOMS_ECARTES`), sinon refait à partir de ce que les équipes, le juge et la
 * vérification ont rendu (une tâche d'avant le 26 novembre 2026). null : les équipes n'y sont pas.
 */
export function nomsEcartesDuPointDeReprise(cp: Record<string, unknown>, o: { kind: "produits" | "services"; count: number }): (NomsEcartes & { relu: "garde" | "refait" }) | null {
  const round = typeof cp["brand:round"] === "number" ? (cp["brand:round"] as number) : 1;
  const garde = cp[`${CLE_DES_NOMS_ECARTES}:${round}`] as NomsEcartes | undefined;
  if (garde && Array.isArray(garde.ecartes)) return { ...garde, relu: "garde" };
  const lire = (cle: string) => { const r = TeamSchema.safeParse(cp[cle]); return r.success ? r.data.names : null; };
  // Les équipes dans l'ordre de leurs chemins (celui de la tâche), puis toute autre équipe trouvée dans l'état.
  const ordre = P.teamPathsFor(o.kind, 6).map((p) => p.id);
  const ids = [...new Set(Object.keys(cp).map((k) => /^brand:team:([a-z]+)(?::court)?$/.exec(k)?.[1]).filter((x): x is string => !!x))].sort((a, b) => (ordre.indexOf(a) + 99 * Number(!ordre.includes(a))) - (ordre.indexOf(b) + 99 * Number(!ordre.includes(b))));
  const equipes = (suffixe: string) => ids.flatMap((id) => { const names = lire(`brand:team:${id}${suffixe}`) ?? lire(`brand:team:${id}${suffixe}:court`); return names ? [{ team: id, names }] : []; });
  const equipes1 = equipes("");
  if (!equipes1.length) return null;
  const second = Object.keys(cp).some((k) => new RegExp(`^brand:team:[a-z]+:${round}:2(:court)?$`).test(k));
  const juge = (cle: string) => { const r = JudgeSchema.safeParse(cp[cle]); return r.success ? r.data : null; };
  const etude = cp["brand:study"] as { competitors?: { name?: string }[] } | undefined;
  const v = cp[`brand:verify:noms:${round}`] as VerificationDesNoms | undefined;
  return {
    ...nomsEcartes({
      equipes1, equipes2: second ? equipes(`:${round}:2`) : null,
      concurrents: (etude?.competitors ?? []).map((c) => c?.name ?? "").filter(Boolean), dejaMontres: Array.isArray(cp["brand:shown"]) ? (cp["brand:shown"] as string[]) : [],
      juge1: juge(`brand:judge:${round}`), juge2: juge(`brand:judge:${round}:2`), todo: o.count,
      verification: v && typeof v.done === "boolean" && Array.isArray(v.taken) ? v : null,
    }),
    relu: "refait",
  };
}

/** Brouillon de la direction artistique → route complète et sûre (clé, pictogrammes nettoyés, lignes d'honnêteté). */
export function finishRoute(draft: Draft, key: RouteKey, o: { support: number; nameCheck: Board["nameCheck"]; ownName?: boolean }): Route {
  const d = draft.board;
  const board = withHonestProofs({
    ...d,
    idea: { ...d.idea, confessionSupport: o.support },
    nameCheck: o.nameCheck,
    // Aucun pictogramme dessiné en code (règle du propriétaire) : ce qu'un ancien brouillon en rendrait est jeté.
    signs: d.signs.map(({ symbolSvg: _s, ...s }) => s),
    wordmark: (() => { const { symbolSvg: _s, ...w } = d.wordmark; return safeWordmark(w, draft.name); })(),
  }, { ownName: o.ownName });
  return RouteSchema.parse({
    key, name: draft.name.trim(), nameStyle: "", nameWhy: draft.nameWhy, nameAnchor: draft.nameAnchor, nameTest: "", nameExpression: draft.nameExpression, nameCandidates: [],
    slogan: draft.slogan.trim(), sloganTone: draft.sloganTone, promise: draft.promise, territory: draft.territory, ground: draft.ground,
    ...(draft.ground === "degrade" && draft.gradient ? { gradient: draft.gradient } : {}),
    palette: draft.palette, paletteFamily: draft.paletteFamily, fonts: draft.fonts, fontStyle: draft.fontStyle, tone: draft.tone,
    logoStyle: "lettrage", logoIdea: "", why: draft.why, board,
  });
}

/** Tolérance de forme : polices données par leur nom de famille, comme pour les anciennes identités. */
const prepareDraft = (raw: any) => { const one = prepareIdentities({ identities: [raw?.route ?? raw] })?.identities?.[0]; return pruneDraft(one ?? raw); };

/**
 * Champs facultatifs rendus vides par le modèle (« note »: "", « tilt »: []) : retirés, pour qu'un geste non utilisé
 * ne fasse pas refuser toute la planche. Les dessins éventuels du brouillon sont retirés aussi : une planche ne porte
 * plus de dessin en code, ses images sont créées à part (`brand-images.ts`).
 */
export function pruneDraft(raw: any): any {
  const b = raw?.board;
  if (!b || typeof b !== "object") return raw;
  const blank = (v: unknown) => v == null || (typeof v === "string" && !v.trim()) || (Array.isArray(v) && !v.length);
  const drop = (o: any, keys: string[]) => { if (o && typeof o === "object") for (const k of keys) if (k in o && blank(o[k])) delete o[k]; };
  const strip = (o: any, keys: string[]) => { if (o && typeof o === "object") for (const k of keys) delete o[k]; };
  drop(b, ["descriptor"]); strip(b, ["hero", "images"]);
  delete b.parcel; // le ruban du colis n'est plus affiché ni demandé (audit du 22 novembre 2026, 2.12)
  if (b.voice && typeof b.voice === "object") {
    if (Array.isArray(b.voice.is)) b.voice.is = b.voice.is.filter((x: unknown) => !blank(x)).slice(0, 4);
    if (Array.isArray(b.voice.micro)) b.voice.micro = b.voice.micro.filter((m: any) => m && !blank(m.where) && !blank(m.text)).slice(0, 4);
    drop(b.voice, ["is", "micro"]);
  }
  const w = b.wordmark;
  if (w && typeof w === "object") {
    drop(w, ["note", "scale", "tilt", "accentWords", "lines"]); strip(w, ["swap"]);
    if (w.cut && !(typeof w.cut.at === "number")) delete w.cut;
    if (w.underline === false) delete w.underline;
    // Un geste, deux au plus : la ligne qui coupe le nom ne se cumule pas avec le trait sous le nom.
    if (w.cut && w.underline) delete w.underline;
  }
  if (b.object && typeof b.object === "object") { drop(b.object, ["note"]); strip(b.object, ["art"]); }
  strip(b.site, ["art"]);
  for (const q of Array.isArray(b.posts) ? b.posts : []) { drop(q, ["note", "ground", "objectif"]); strip(q, ["art"]); if (q && typeof q.objectif === "string" && q.objectif.length > 480) delete q.objectif; }
  for (const g of Array.isArray(b.signs) ? b.signs : []) { drop(g, ["sample", "ground"]); strip(g, ["art"]); if (g && g.hand === false) delete g.hand; }
  return raw;
}

// ---------------------------------------------------------------- ce que lisent les spécialistes

const numbered = (lines: string[]) => lines.map((l, i) => `${i}. ${l}`).join("\n");
function studyDigest(st: Study): string {
  return [
    `Paroles réelles de clients (${st.quotes.length}, mot pour mot, lues sur le web) :`, st.quotes.length ? numbered(st.quotes.map((q) => `« ${q.text} »`)) : "aucune trouvée : tout aveu est une hypothèse.",
    "", `Concurrents : ${st.competitors.map((c) => `${c.name}${c.codes ? ` (${c.codes})` : ""}`).join(" ; ") || "non trouvé"}.`,
    `Le moule de la catégorie : ${st.mould || "non trouvé"}`,
    `Ce que font les gens à la place : ${st.substitutes.join(" ; ") || "non trouvé"}.`,
    `Faits d'usage du marché (ce ne sont PAS des promesses du client) : ${st.facts.map((f) => f.text).join(" ; ") || "non trouvé"}.`,
    ...(st.notFound.length ? [`Cherché et non trouvé : ${st.notFound.join(" ; ")}.`] : []),
  ].join("\n");
}
/** Les mots du client cités dans une consigne de SINA (« Le client a dit : « … » ») ; rien de ce qu'elle y ajoute. */
export const clientWords = (guidance?: string): string => [...(guidance ?? "").matchAll(/client a dit\s*:\s*«\s*([^»]+?)\s*»/gi)].map((m) => m[1]).join(" ");
/** Le dossier de chaque création de la marque : la fiche ENTIÈRE du client (le socle, 21 novembre 2026), puis la refonte. */
const briefBlock = (j: Journey, projectId: string, guidance?: string) => [ficheTexte({ j, notes: notesDuProjet(projectId), projectId, faits: faitsDuProjet(projectId) }), "", "# Existant et refonte", keepConstraints(j), ...(guidance ? ["", "# Ce que le client demande pour cette nouvelle proposition (ses mots)", guidance] : [])].join("\n");
/** Ce que le client a dit de l'image qu'il veut : sa réponse de départ, et ses goûts et refus de sa fiche qui valent pour le logo ou les images de la marque. */
/** Le logo fini d'une esquisse (méthode des graphistes) posé sur la planche, tel quel : il devient le logo de la planche. */
export async function poserLeLogoFini(x: Route, assetId: string): Promise<Route> {
  // Un logo fini introuvable : la planche reste sans logo (elle n'est pas montrée), rien n'est dessiné à sa place.
  const asset = (() => { try { return getAsset(assetId); } catch { return undefined; } })();
  if (!asset) return x;
  const meta = await sharp(assetData(asset)).metadata().catch(() => ({ width: 1024, height: 1024 }));
  const images = { ...(x.board.images ?? {}), logo: { id: assetId, w: meta.width ?? 1024, h: meta.height ?? 1024 } };
  return { ...x, board: { ...x.board, images } as Route["board"] };
}

export const goutsDuClient = (j: Journey, projectId: string, ...more: (string | null | undefined)[]): string | null => [j.start.image?.value, ...goutsPour(notesDuProjet(projectId), ["logo", "images"]), ...more].filter((v): v is string => !!v?.trim()).join("\n") || null;
const ideaBlock = (i: Strategy["ideas"][number], s: Strategy) => `Idée ${i.id} : ${i.belief} | aveu : ${s.confessions[i.confession]?.text ?? s.confessions[0].text} | adversaire : ${i.enemy} | preuve dans l'objet : ${i.proof} | ce qu'elle coûte : ${i.cost} | ton : ${i.tone}`;
const routeText = (x: Route) => JSON.stringify({ ...x, board: (({ hero: _h, images: _i, ...b }) => ({
  ...b, signs: b.signs.map(({ symbol: _s, art: _a, ...s }) => s), wordmark: (({ symbol: _s, swap: _w, ...w }) => w)(b.wordmark),
  object: (({ art: _a, ...o }) => o)(b.object), site: (({ art: _a, ...o }) => o)(b.site), posts: b.posts.map(({ art: _a, ...q }) => q),
}))(x.board) });

/**
 * Contrôle gratuit : deux identités d'une série n'ont jamais le même haut de site (même place du titre, même menu et
 * même suite). La seconde est reprise ; une identité sans composition choisie est reprise aussi.
 */
export function layoutIssues(list: Route[]): string[] {
  const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
  // La manière d'ouvrir en mots libres ; à défaut (planches d'avant), la place du titre, le menu et la suite.
  const sig = (x: Route) => { const l = x.board.site.layout; return !l ? "" : l.opening ? norm(l.opening) : l.title && l.menu && l.next ? `${l.title}|${l.menu}|${l.next}` : ""; };
  const out: string[] = [];
  for (const [i, x] of list.entries()) {
    if (!sig(x)) { out.push(`Identité ${x.key} : la manière d'ouvrir le haut de son site (board.site.layout.opening) n'est pas choisie ; choisis-la d'après sa planche.`); continue; }
    const twin = list.slice(0, i).find((o) => sig(o) === sig(x));
    if (twin) out.push(`Identité ${x.key} : le haut de son site s'ouvre de la même manière que celui de ${twin.key} ; choisis une autre manière d'ouvrir, d'après sa planche.`);
  }
  return out;
}

// ---------------------------------------------------------------- la tâche

const Payload = z.object({
  projectId: z.string(), conversationId: z.string(), capMicro: z.number().int().positive(),
  count: z.number().int().min(2).max(4), guidance: z.string().max(1500).optional(),
  redo: z.array(z.enum(["A", "B", "C", "D"])).optional(), namesOnly: z.boolean().optional(),
  /**
   * Noms choisis par le client (par exemple dans l'aperçu des noms) : un par route à faire, dans l'ordre. Aucune
   * recherche ni jugement de noms : chaque route reprend son nom lettre pour lettre.
   */
  names: z.array(z.string().min(1).max(40)).min(1).max(4).optional(),
  /** Aperçu des noms seuls : la tâche s'arrête après le juge des noms, sans vérification ni planche (rien n'est enregistré dans le parcours). */
  namesPreview: z.boolean().optional(),
  /** Images de planche créées par le modèle d'images (par défaut : le réglage `sina.brand_images`). */
  images: z.boolean().optional(),
  /** Seulement les images, sur les planches déjà écrites (celles de `redo`, ou toutes) : rien d'autre n'est refait. */
  imagesOnly: z.boolean().optional(),
  /** Avec `imagesOnly` : seulement ces images (ex. le logo et l'objet qui le porte) ; les autres images gardées restent. */
  slots: z.array(z.enum([...CREATED_SLOTS, "planche"] as const)).min(1).optional(),
  /** La marque finie de l'identité CHOISIE : logo adopté, images manquantes (ou `slots` à refaire), charte. */
  finish: z.boolean().optional(),
  siteFirst: z.boolean().optional(),
  /** Avec `imagesOnly` : finir une planche gardée de côté (une image y manque), à la charge du Studio. */
  studio: z.boolean().optional(),
  /** La borne des reprises à la charge du Studio, écrite par le devis (deux plafonds) ; lue par le moteur commun. */
  studioCapMicro: z.number().int().nonnegative().optional(),
  /** Avec `imagesOnly`, sur une carte commune : les planches à finir, faites à la charge du Studio ; le reste est au client. */
  studioKeys: z.array(z.enum(["A", "B", "C", "D"])).optional(),
  /**
   * Méthode des graphistes (point 0, « Oui » du propriétaire le 24 novembre 2026 : le client choisit d'abord son nom, puis
   * les logos) : la tâche s'arrête après les noms vérifiés, qui sont enregistrés pour le choix du client (identity.nom).
   */
  jusquAuxNoms: z.boolean().optional(),
  /**
   * « Aucun ne me plaît, montre-m'en d'autres » (22 décembre 2026), avec `jusquAuxNoms` et l'atelier de la liste d'avant :
   * même étude, mêmes idées, de nouvelles équipes avec ses mots. Un nom déjà montré ne revient jamais.
   */
  autresNoms: z.boolean().optional(),
  /**
   * Méthode des graphistes : les logos finis des esquisses choisies, un par identité, dans l'ordre (A, B, C, D). Chaque
   * planche reçoit son logo tel quel (jamais redessiné) ; ses couleurs sont imposées à la direction artistique, qui voit
   * le logo pour choisir sa police de titres.
   */
  logosGraphistes: z.array(z.object({ assetId: z.string(), palette: z.object({ dark: z.string(), primary: z.string(), secondary: z.string(), accent: z.string(), light: z.string() }).optional() })).max(4).optional(),
  /** L'atelier de la tâche arrêtée après les noms : étude, idées et noms repris tels quels, jamais repayés. */
  atelier: z.string().optional(),
  /**
   * LA PLANCHE DE MARQUE PAR OPENAI (accord écrit du propriétaire du 24 novembre 2026), posée par `lancerLesPlanches` pour
   * les nouveaux projets : avec `logosGraphistes`, chaque identité reçoit une planche entière à la place de la grande
   * scène et du haut du site. Sans elle (tâches d'avant), l'ancien code reste.
   */
  plancheDeMarque: z.boolean().optional(),
});
export type BrandJobPayload = z.infer<typeof Payload>;

/** Les places d'images d'une demande (« planche » à part : la planche de marque se refait entière, par son propre chemin). */
const imagesDesPlaces = (slots?: readonly string[]): ImageSlot[] | undefined => {
  const l = (slots ?? []).filter((s): s is ImageSlot => (CREATED_SLOTS as readonly string[]).includes(s));
  return l.length ? l : undefined;
};

export async function runSinaBrandJob(ctx: JobContext) {
  const a = Payload.parse(ctx.payload);
  const p = loadProject(a.projectId);
  const j = journeyOf(a.conversationId);
  const ready = brandKnowledgeReady();
  if (!ready.ok) throw new UserFacingError(L("La création de la marque ne peut pas commencer : un cahier de métier de SINA manque. Rien n'a été décompté.", "Brand creation cannot start: a knowledge file is missing. Nothing was charged."));
  const settings = chainSettings();
  const ai = brandChainDeps.ai ? brandChainDeps.ai(ctx) : realAi(ctx, { userId: p.userId, projectId: p.id, pays: paysDuProjet(j) }, settings, a.capMicro, !!a.imagesOnly || !!a.finish);
  const kind = nameKindsFor(j), keys = routeKeys(a.count), notes: string[] = [];
  // Méthode des publications allumée (et seulement alors) : chaque publication de la planche reçoit son objectif, écrit
  // dans l'appel qui écrit déjà leurs textes (aucun appel de plus). Éteinte : la consigne ne change pas.
  const consigneDirection = methodeActive() ? { objectifs: { personnes: peopleAllowed(p.id) } } : {};
  // Refonte : le nom ou le slogan gardés par le client sont repris mot pour mot, quoi que rende un spécialiste.
  const keptName = j.keep.includes("nom") ? (j.keptValues?.name || j.imported[0]?.name || "").trim() : "";
  const keptSlogan = j.keep.includes("slogan") ? (j.keptValues?.slogan || j.imported[0]?.tagline || "").trim() : "";
  const previous = (j.identities?.list ?? []).filter((x): x is Route => !!x.board);
  const redo = (a.redo?.length ? keys.filter((k) => a.redo!.includes(k)) : keys).filter((k) => a.redo?.length ? previous.some((x) => x.key === k) : true);
  const partial = !!a.redo?.length && redo.length < keys.length && previous.length === keys.length;
  const kept = partial ? previous.filter((x) => !redo.includes(x.key)) : [];
  const todo = partial ? redo : keys;
  const namesOnly = !!a.namesOnly && previous.length === keys.length;
  // Noms choisis par le client : un par route à faire. Un nom mal formé est refusé avant toute dépense.
  const imposed = (a.names ?? []).map((n) => n.trim()).filter(Boolean);
  if (imposed.length) {
    if (keptName) throw new UserFacingError(L("Tu gardes déjà ton nom : je ne peux pas en imposer un autre. Rien n'a été décompté.", "You are keeping your name already. Nothing was charged."));
    if (imposed.length !== todo.length) throw new UserFacingError(L(`Il me faut un nom par proposition à faire (${todo.length}) ; j'en ai reçu ${imposed.length}. Rien n'a été décompté.`, `One name per route is needed (${todo.length}); got ${imposed.length}. Nothing was charged.`));
    const bad = imposed.flatMap((n) => nameIssues(n));
    if (bad.length) throw new UserFacingError(L(`Ce nom ne peut pas servir tel quel : ${bad[0]} Rien n'a été décompté.`, `This name cannot be used as is: ${bad[0]} Nothing was charged.`));
  }
  const brief = briefBlock(j, p.id, a.guidance);
  ai.partage?.(brief);

  // La marque finie de l'identité choisie (second temps) : rien d'autre n'est refait.
  if (a.finish) {
    const finir = async () => (await import("./brand-finish")).runBrandFinish({ ctx, ai, projectId: p.id, userId: p.userId, conversationId: a.conversationId, brief, kind, slots: imagesDesPlaces(a.slots), guidance: a.guidance, ...((a as { enVraiProduits?: boolean }).enVraiProduits ? { produitsEnVrai: true } : {}) });
    // Ce qui porte le logo qui manquait à la marque finie (posé depuis par la méthode des graphistes) : une reprise du
    // travail de SINA, à la charge du Studio.
    return a.studio && j.brandFinish?.studio ? aLaChargeDuStudio(finir) : finir();
  }
  // Logo gardé par le client : jamais redessiné ; il est posé tel quel sur ce qui le porte.
  const clientLogo = j.keep.includes("logo") ? await clientLogoOf(p.id) : null;

  // Seulement les images : les planches déjà écrites sont gardées telles quelles, chacune reçoit ses images.
  if (a.imagesOnly) {
    if (!previous.length) throw new UserFacingError(L("Il n'y a pas encore de planche à mettre en images. Rien n'a été décompté.", "There is no board to illustrate yet. Nothing was charged."));
    const targets = a.redo?.length ? previous.filter((x) => a.redo!.includes(x.key)) : previous, round = j.identities?.round ?? 1;
    let list = (j.identities?.list ?? []) as Route[];
    const said: string[] = [], siteGardes: string[] = [];
    const held = new Map<string, string[]>();
    const gouts = goutsDuClient(j, p.id);
    for (const x of targets) {
      // La direction artistique de la proposition ressert telle quelle (audit du 22 novembre 2026, 2.3) : elle n'est
      // réécrite que si le client dit ce qu'il veut de différent.
      const reprise = !a.guidance ? proposalImagery(j, x) : undefined;
      // Une planche gardée de côté, finie par le Studio : ses images manquantes sont une reprise de son propre travail,
      // jamais comptée au client (LE-STUDIO-DE-A-A-Z, partie 13 : « une erreur de SINA est toujours corrigée sans rien compter »).
      const places = imagesDesPlaces(a.slots);
      // La planche de marque par OpenAI (nouveaux projets) : refaite entière, avec son logo fini et les valeurs déjà écrites.
      const refairePlanche = !!a.slots?.includes("planche") && !!x.board.planche;
      const faire = async (): Promise<Awaited<ReturnType<typeof runBoardImages>>> => {
        const route0 = list.find((o) => o.key === x.key) ?? x;
        if (refairePlanche && route0.board.planche) {
          const T = await import("./planche-de-marque-tache");
          const plancheAi = T.plancheDeps.ai ? T.plancheDeps.ai(ctx.job.id) : T.vraisAppelsDeLaPlanche({ userId: p.userId, projectId: p.id, jobId: ctx.job.id });
          const personnes = peopleAllowed(p.id), metier = j.graphistes?.metier?.metier ?? "";
          // Les valeurs du métier déjà écrites par la tâche qui a fait les planches : reprises telles quelles, jamais repayées.
          const avant = j.identities?.chainJobId ? parseJson<Record<string, unknown>>(getJob(j.identities.chainJobId)?.checkpoint ?? "{}", {}) : {};
          for (const [k, v] of Object.entries(avant)) if (k.startsWith("brand:planche:valeurs:") && !(k in ctx.checkpoint)) ctx.save(k, v);
          const faits = faitsPermisDuProjet(p.id);
          const valeurs = metier ? await T.valeursDuClient(ctx, plancheAi, { nom: route0.name, metier, fiche: ficheTexte({ j, notes: notesDuProjet(p.id), projectId: p.id, faits: faitsDuProjet(p.id) }), personnes, kind, faits }) : { ok: false as const, raison: L("le métier n'est pas encore écrit", "the trade is not written yet"), notes: [] };
          // La phrase choisie par le client sous ce logo, reprise mot pour mot sur la planche refaite.
          const phrase = (await import("./planche-de-marque")).phraseDuLogoFini(j.graphistes, route0.board.planche.logo);
          const r = await T.plancheDeLaRoute({ ctx, ai: plancheAi, who: { userId: p.userId, projectId: p.id }, route: route0, round, valeurs, logoAssetId: route0.board.planche.logo, personnes, ...(phrase ? { phrase } : {}), faits });
          return { route: r.route, made: r.route.board.planche?.image ? 1 : 0, rejected: r.route.board.planche?.image ? 0 : 1, notes: [...valeurs.notes, ...r.notes], issues: r.issues, manque: manqueDeLaPlanche(r.route, !!clientLogo) };
        }
        return runBoardImages({ ctx, ai, who: { userId: p.userId, projectId: p.id }, brief, kind, route: route0, round, slots: places, clientLogo, gouts, ...(reprise ? { imagery: reprise } : {}) });
      };
      const r = (a.studio || a.studioKeys?.includes(x.key as never)) && planchesIncompletes(j).some((y) => y.key === x.key) ? await aLaChargeDuStudio(faire) : await faire();
      list = list.map((o) => (o.key === x.key ? r.route : o));
      if (r.siteGarde) siteGardes.push(x.key);
      const manque = manqueDeLaPlanche(r.route, !!clientLogo);
      if (manque.includes("planche")) { said.push(...r.issues); held.set(x.key, manque); }
      else if (manque.length) { said.push(phrasePlancheGardee(r.route, manque, r.issues)); held.set(x.key, manque); } else said.push(...r.issues);
      notes.push(...r.notes);
    }
    const seul: string[] = [], refaite = (a.slots ?? []).includes("site") ? targets.map((x) => x.key).filter((k) => !siteGardes.includes(k)) : [];
    updateJourney(a.conversationId, (y) => { if (y.identities) { y.identities.list = list; y.identities.issues = [...new Set([...y.identities.issues, ...said])]; y.identities.at = Date.now(); y.identities.siteAncienLogo = [...new Set([...(y.identities.siteAncienLogo ?? []), ...seul, ...siteGardes])].filter((k) => !(refaite as string[]).includes(k));
      // Une planche gardée de côté et finie redevient visible ; une planche reprise à laquelle il manque une image ne l'est plus.
      const autres = (y.identities.incompletes ?? []).filter((z) => !targets.some((t) => t.key === z.key)), inc = [...autres, ...[...held].map(([key, manque]) => ({ key, manque }))];
      if (inc.length) y.identities.incompletes = inc; else delete y.identities.incompletes;
      // Les anciennes phrases d'une planche finie depuis ne sont plus vraies.
      const finies = targets.map((t) => t.key).filter((k) => !held.has(k));
      y.identities.issues = y.identities.issues.filter((l) => !finies.some((k) => l.startsWith(`Identité ${k} « `) && /je ne te montre pas cette planche/.test(l)));
    } });
    return { routes: list.map((x) => ({ key: x.key, name: x.name, slogan: x.slogan })), issues: said, notes, images: list.reduce((n, x) => n + Object.values(x.board?.images ?? {}).flat().filter((v) => v && typeof v === "object").length, 0) };
  }

  // Atelier d'une proposition précédente (étude, idées, réserve de noms) : repris tel quel, jamais repayé.
  const atelierId = a.atelier ?? j.identities?.chainJobId;
  const before = atelierId ? parseJson<Record<string, unknown>>(getJob(atelierId)?.checkpoint ?? "{}", {}) : {};
  // Une nouvelle proposition sans les mots du client reprend aussi l'atelier, s'il a moins d'un mois (audit, partie 3).
  const atelierRecent = !!j.identities?.chainJobId && Date.now() - (getJob(j.identities.chainJobId)?.created_at ?? 0) < 30 * 24 * 3600 * 1000;
  if ((a.redo?.length || a.namesOnly || a.guidance || atelierRecent || a.atelier) && before["brand:strategy"]) for (const [k, v] of Object.entries(before)) if (/^brand:(study|strategy|team:)/.test(k) && !(k in ctx.checkpoint)) ctx.save(k, v);

  // 1. Comprendre : trois recherches, puis l'étude. Une recherche qui échoue est dite, jamais remplacée ni relancée.
  ctx.progress(0.03, L("J'étudie ton marché", "Studying your market"));
  const study = await ctx.step("brand:study", async (): Promise<Study> => {
    // Trois recherches indépendantes, une famille chacune, en même temps (la marque arrive plus tôt) ; une page trouvée
    // deux fois n'est lue qu'une fois.
    const parFamille: Record<string, ResearchCategory> = { paroles: "customers", concurrents: "competitors", usages: "offer" };
    const lots = await Promise.all(P.researchQueries(briefFromJourney(j)).map(async (q) => {
      try { return await ai.research(q.id, q.query, parFamille[q.id]); } catch (e) { if (e instanceof CostCapReached) throw e; notes.push(`recherche « ${q.id} » sans résultat`); return []; }
    }));
    const findings: WebFinding[] = [];
    for (const f of lots.flat()) if (!findings.some((x) => sameUrl(x.url, f.url))) findings.push(f);
    if (!findings.length) return { quotes: [], competitors: [], mould: "", substitutes: [], facts: [], notFound: [L("La recherche sur le web n'a rien donné : je n'ai lu aucune parole réelle de clients.", "Web research returned nothing.")], sources: 0, dropped: 0, lecture: { pages: [], proposees: 0, ecartees: [] } };
    // Lecture bornée (coût maîtrisé) : les pages de paroles de clients d'abord et en plus long, 45 pages au plus.
    const shownPages = [...findings].sort((x, y) => Number(y.category === "customers") - Number(x.category === "customers")).slice(0, MAX_STUDY_PAGES);
    const pages = shownPages.map((f, i) => `[page ${i}] ${f.url}\n${f.title}\n${f.excerpt.slice(0, f.category === "customers" ? 2400 : 1000)}`).join("\n\n");
    const raw = await ai.ask("study", { kind: "study", system: P.STUDY_SYSTEM, schema: StudySchema, prompt: `${brief}\n\n# Pages trouvées (${shownPages.length})\n${pages}` });
    // Deux relectures gratuites : la parole est dans l'extrait de la recherche, PUIS dans la page elle-même.
    const q = verifiedQuotes(raw.quotes, findings);
    const read = await quotesReadOnPages(q.kept);
    const urls = (u: string) => findings.some((f) => sameUrl(f.url, u));
    const notFound = [...raw.notFound, ...(read.unread ? [L(read.unread > 1 ? `${read.unread} paroles rapportées par ma recherche : je n'ai pas pu les relire sur leur page, je ne les ai pas gardées.` : "1 parole rapportée par ma recherche : je n'ai pas pu la relire sur sa page, je ne l'ai pas gardée.", `${read.unread} reported quote(s) could not be re-read on their page and were dropped.`)] : [])].slice(0, 10);
    // Le compte rendu de la lecture : les pages par famille, et pourquoi chaque parole écartée l'a été (rien d'autre ne change).
    const court = (t: string) => (t.length > 160 ? `${t.slice(0, 159)}…` : t);
    const lecture: LectureDeLEtude = {
      pages: findings.slice(0, 60).map((f) => ({ url: f.url, famille: f.category, extrait: f.excerpt.length })),
      proposees: raw.quotes.length,
      ecartees: [
        ...raw.quotes.filter((x) => !q.kept.includes(x)).map((x) => ({ text: court(x.text), url: x.url, pourquoi: "hors_extrait" as const })),
        ...read.ecartees.map((x) => ({ text: court(x.text), url: x.url, pourquoi: x.pourquoi })),
      ].slice(0, 60),
    };
    return { ...raw, notFound, quotes: read.kept.slice(0, 40), facts: raw.facts.filter((f) => urls(f.url)), competitors: raw.competitors.map((c) => ({ ...c, url: urls(c.url) ? c.url : "" })), sources: new Set(findings.map((f) => f.url)).size, dropped: q.dropped + read.unread, lecture };
  });
  if (study.quotes.length < 10) notes.push(`${study.quotes.length} parole(s) réelle(s) de clients trouvée(s) : moins de dix`);

  // 2 et 3. L'aveu, l'adversaire, les idées.
  ctx.progress(0.2, L("Je cherche l'idée de ta marque", "Looking for your brand idea"));
  const first = await ctx.step("brand:strategy", () => ai.ask("strategy", { kind: "strategy", system: P.strategySystem(), schema: StrategySchema, prompt: `${brief}\n\n# Étude\n${studyDigest(study)}` }));
  // Trop peu d'idées passent les deux épreuves pour composer des routes différentes (essai réel du 12 novembre 2026 : une
  // seule sur huit) : on en cherche d'AUTRES, une fois. Une idée écartée n'est jamais reformulée pour passer.
  let strategy: Strategy = first;
  if (first.ideas.filter((i) => i.strong).length < Math.min(4, keys.length + 1)) {
    const more = await ctx.step("brand:strategy:2", () => ai.ask("strategy-2", { kind: "strategy", system: P.strategySystem(), schema: StrategySchema, prompt: `${brief}\n\n# Étude\n${studyDigest(study)}\n\n# Idées déjà trouvées (ne les reprends pas, ne les reformule pas)\n${first.ideas.map((i) => `- ${i.belief} (${i.strong ? "forte" : "écartée : elle ne passe pas les deux épreuves"})`).join("\n")}\n\nCherche huit AUTRES idées, par des postures que tu n'as pas encore prises. Numérote-les à partir de i${first.ideas.length + 1}. Rends les aveux auxquels elles répondent (ceux d'avant peuvent resservir : réécris-les alors tels quels).` }));
    const offset = first.confessions.length, used = new Set(first.ideas.map((i) => i.id));
    strategy = { job: first.job, confessions: [...first.confessions, ...more.confessions], ideas: [...first.ideas, ...more.ideas.map((i, n) => ({ ...i, id: used.has(i.id) ? `j${n + 1}` : i.id, confession: i.confession + offset }))] };
  }
  const support = (idea: Strategy["ideas"][number]) => (strategy.confessions[idea.confession]?.quotes ?? []).filter((n) => n < study.quotes.length).length;
  const ideas = strategy.ideas.filter((i) => i.strong).length >= Math.min(todo.length, 2) ? strategy.ideas.filter((i) => i.strong) : strategy.ideas;

  // 4. Les noms : une équipe par chemin, chacune seule (elle ne voit pas le travail des autres).
  const paths = P.teamPathsFor(kind, settings.teams), teams: { team: string; names: z.infer<typeof TeamSchema>["names"] }[] = [];
  const teamPrompt = `${brief}\n\n# Idées de marque\n${ideas.map((i) => ideaBlock(i, strategy)).join("\n")}\n\n# Le moule de la catégorie (à ne pas refaire)\n${study.mould || "non trouvé"}\n\n# Noms des concurrents (jamais repris)\n${study.competitors.map((c) => c.name).join(", ") || "non trouvé"}`;
  const equipe = (path: P.TeamPath, step: string, id: string, prompt: string, ask: P.TeamAsk) => equipeDeNoms({ ctx, ai, kind, path, step, id, prompt, ask, notes });
  // Les équipes ne se voient pas : elles cherchent en même temps (une seule attente au lieu de quatre).
  if (!j.keep.includes("nom") && !imposed.length) {
    ctx.progress(0.3, L("Je cherche des noms", "Looking for names"));
    const found = await Promise.all(paths.map((path) => equipe(path, `brand:team:${path.id}`, `team-${path.id}`, `${teamPrompt}\n\n${P.teamPathBlock(path)}`, P.TEAM_ASK.premier)));
    for (const [i, path] of paths.entries()) { const names = found[i]; if (names) teams.push({ team: path.id, names }); }
    // Aucune équipe n'a rendu de réponse lisible : on s'arrête proprement, rien d'acquis n'est perdu ni repayé.
    if (paths.length && !teams.length) throw new UserFacingError(L("Mes équipes de noms n'ont rendu aucune réponse lisible, même avec une demande plus courte : la création de ta marque s'arrête ici. Ce qui est déjà fait est gardé et ne sera pas repayé.", "None of my naming teams returned a readable answer, even with a shorter request: your brand creation stops here. What is done is kept and will not be paid again."));
  }
  // Noms déjà montrés AVANT cette tâche, fixés une fois : une relance après coup n'écarte pas ses propres noms.
  const shown = await ctx.step("brand:shown", async () => [...new Set((j.identities?.shownNames ?? []).concat(previous.map((x) => x.name), a.jusquAuxNoms ? [...(j.nomsMontres ?? []), ...(j.nomsDeLaMarque?.list ?? []).map((x) => x.name)] : []))]);
  const pool = namePool(teams, { competitors: study.competitors.map((c) => c.name), shown });
  // Numéro de la proposition, fixé une fois pour la tâche : une relance après coup retrouve ses points de reprise.
  const round = await ctx.step("brand:round", async () => (j.identities?.round ?? 0) + 1);

  // 4 bis. Le juge des noms (retours du propriétaire du 12 novembre 2026 : « Tintamarre, c'est nul », « Morceaux
  // Choisis, ça représente rien et c'est moche, tu appellerais ton site comme ça toi ? »). Il lit TOUS les noms des
  // équipes AVANT qu'une route soit composée (essai réel : jugé après la composition, il ne voyait que 7 noms sur 178,
  // et de meilleurs noms n'arrivaient jamais devant lui). Les routes ne se composent qu'avec les noms qu'il garde ; si
  // trop peu tiennent, les équipes repartent chercher UNE fois ; un nom pris faute de mieux l'est avec le doute dit.
  const freeName = (name: string) => !raisonDuNomPasLibre(name, shown);
  let doubts = new Map<string, string>();
  const judged: VerdictDuJuge["kept"] = [], almost: VerdictDuJuge["almost"] = [];
  // Ce que chaque tour a rendu, gardé pour le compte rendu des noms écartés (jamais montré au client).
  const verdicts: { juge1?: VerdictDuJuge; juge2?: VerdictDuJuge; equipes2?: typeof teams } = {};
  let allowed: PoolName[] = pool, searched = 0;
  // Noms choisis par le client : ce sont les seuls noms permis, sans passer par le juge (il a déjà choisi).
  if (imposed.length) allowed = imposed.map((name) => pool.find((n) => normText(n.name) === normText(name)) ?? { name, detail: "", second: "", idea: "", team: "client" });
  if (!j.keep.includes("nom") && !imposed.length) {
    // Une proposition refaite sans nouveaux mots du client reprend l'étude, les idées et les noms : les verdicts du juge
    // sur ces mêmes noms resservent aussi (audit du 22 novembre 2026, 2.13). Les noms déjà montrés sont écartés avant
    // lui ; seuls des noms nouveaux (second tour) sont jugés.
    const verdictsAvant = !a.guidance && (a.redo?.length || a.namesOnly || atelierRecent) ? Object.entries(before).filter(([k]) => /^brand:judge:\d+(:2)?$/.test(k)).map(([, v]) => JudgeSchema.safeParse(v)).flatMap((r) => (r.success ? [r.data] : [])) : [];
    const judge = async (tag: string, list: PoolName[]) => {
      if (!list.length) return;
      const r = tag === "" && verdictsAvant.length ? { kept: verdictsAvant.flatMap((v) => v.kept), almost: verdictsAvant.flatMap((v) => v.almost) } : await ctx.step(`brand:judge:${round}${tag}`, () => ai.ask(`judge-${round}${tag.replace(":", "-")}`, { kind: "judge", system: P.nameJudgeSystem(kind), schema: JudgeSchema, prompt: `${brief}\n\n# Noms trouvés par les équipes (${list.length})\n${list.map((n) => `- ${n.name} | détail réel : ${n.detail} | deuxième lecture : ${n.second}`).join("\n")}` }));
      if (tag === "") verdicts.juge1 = r; else verdicts.juge2 = r;
      // Seuls des noms réellement présents dans la liste comptent : le juge ne trouve pas de noms, il trie.
      verdictSurLaListe(list, r, judged, almost);
    };
    ctx.progress(0.52, L("Je passe tous les noms à mon contrôle le plus sévère", "Putting every name through my strictest check"));
    const first = pool.filter((n) => freeName(n.name));
    searched = first.length;
    // Il demande d'autres noms : la réserve de la première liste a déjà été jugée, les équipes repartent avec ses mots.
    if (!a.autresNoms) await judge("", first);
    let second: PoolName[] = [];
    if (judged.length < todo.length && paths.length) {
      ctx.progress(0.54, a.autresNoms ? L("Je cherche d'autres noms, avec tes mots", "Looking for other names, with your words") : L("Trop peu de noms sont au niveau : je repars en chercher", "Too few names are good enough: searching again"));
      const level = judged.length ? `Noms gardés par le juge (le niveau à atteindre, à ne pas redonner) : ${judged.map((k) => k.name).join(", ")}` : "Le juge n'a gardé AUCUN nom du premier tour.";
      const near = almost.length ? `\nPresque gardés, avec ce qui leur manque :\n${almost.map((k) => `- ${k.name} : ${k.why}`).join("\n")}` : "";
      const more: typeof teams = [];
      const again = await Promise.all(paths.map((path) => equipe(path, `brand:team:${path.id}:${round}:2`, `team-${path.id}-2`, `${teamPrompt}\n\n# Second tour\n${a.autresNoms ? `Le client a vu ces noms et en veut d'autres, vraiment différents : ${shown.join(", ")}.${a.guidance ? ` Ses mots : « ${a.guidance} »` : ""}` : `Les noms du premier tour n'ont pas suffi. ${level}${near}`}\n\nCette fois, chaque nom doit tenir SEUL sur l'objet : on doit voir le produit ou son moment sans aucune explication, et le fondateur doit avoir envie de le porter.\n\nNoms déjà trouvés par les équipes (ne les redonne pas) : ${pool.slice(0, 260).map((n) => n.name).join(", ")}\n\n${P.teamPathBlock(path)}`, P.TEAM_ASK.second)));
      for (const [i, path] of paths.entries()) { const names = again[i]; if (names) more.push({ team: path.id, names }); }
      // Second tour sans aucune réponse lisible : on garde les noms du premier tour (les « presque », puis les premiers trouvés).
      if (!more.length) notes.push("second tour de noms sans réponse lisible : je garde les meilleurs noms du premier tour");
      verdicts.equipes2 = more;
      second = namePool(more, { competitors: study.competitors.map((c) => c.name), shown: [...shown, ...pool.map((n) => n.name)] }).filter((n) => freeName(n.name));
      searched += second.length;
      await judge(":2", second);
    }
    // Trop peu de noms gardés, même après le second tour : les « presque », puis les premiers trouvés, avec le doute dit.
    ({ allowed, doubts } = nomsPermisApresLeJuge({ first, second, judged, almost, todo: todo.length }));
  }
  // Méthode des graphistes : la chaîne s'arrête après les noms VÉRIFIÉS (point 0, « Oui » du 24 novembre 2026). Le
  // client choisit son nom (identity.nom) ; la recherche de son logo part pour ce nom, puis ses identités le partagent.
  if (a.jusquAuxNoms) {
    const candidats = allowed.map((n) => n.name).slice(0, 12);
    const pris = await ctx.step(`brand:verify:noms:${round}`, () => verifierLesNoms(ai, `verify-noms-${round}`, candidats, briefFromJourney(j)));
    const etat = etatDeLaVerification(pris);
    if (!pris.done) notes.push("vérification des noms sur le web impossible : les noms sont montrés sans être vérifiés, et c'est dit");
    else if (etat.verification === "non_verifie") notes.push("vérification des noms sur le web : deux recherches sans aucune page, rien n'a été comparé ; les noms sont montrés comme non vérifiés, et c'est dit");
    // Les noms écartés à chaque tour, avec la raison et la note du juge (le propriétaire veut toujours voir ce que SINA
    // écarte, et pourquoi, 26 novembre 2026) : gardés dans l'état de la tâche (ses points de reprise), jamais dans son
    // résultat, que SINA relit : ni elle ni le client ne les voient. Le script d'essai des noms les écrit au rapport.
    // Un compte rendu : il ne fait jamais tomber la tâche.
    if (!j.keep.includes("nom") && !imposed.length && typeof ctx.save === "function") {
      try { ctx.save(`${CLE_DES_NOMS_ECARTES}:${round}`, nomsEcartes({ equipes1: teams, equipes2: verdicts.equipes2 ?? null, concurrents: study.competitors.map((c) => c.name), dejaMontres: shown, juge1: verdicts.juge1 ?? null, juge2: verdicts.juge2 ?? null, todo: todo.length, verification: pris })); }
      catch { /* rien : seul le compte rendu manque */ }
    }
    // Un nom comparé à un autre métier que celui de la fiche n'est ni écarté ni dit « vérifié » ; c'est écrit aux notes.
    for (const x of pris.aRevoir ?? []) notes.push(`« ${x.name} » : la vérification l'a comparé à un autre métier que celui de la fiche (« ${x.metier} ») ; ce résultat ne compte pas : le nom n'est pas écarté, mais il n'est pas dit vérifié`);
    const aRevoir = new Set((pris.aRevoir ?? []).map((x) => normText(x.name)));
    const libres = candidats.filter((n) => !pris.taken.some((t) => normText(t) === normText(n)));
    if (!libres.length) throw new UserFacingError(L("Aucun des noms gardés n'est libre : dis-moi ce que tu veux de différent et je recommence.", "None of the kept names is free."));
    const avecPourquoi = libres.map((name) => { const k = judged.find((x) => normText(x.name) === normText(name)); const n = allowed.find((x) => normText(x.name) === normText(name)); return { name, why: k?.why ?? doubts.get(normText(name)) ?? "", detail: n?.detail ?? "", doute: doubts.get(normText(name)) ?? null, verification: aRevoir.has(normText(name)) ? ("non_verifie" as const) : etat.verification }; });
    const verifies = etat.verification === "verifie";
    updateJourney(a.conversationId, (x) => {
      // Les noms des listes d'avant restent à sa portée (« finalement, le premier me plaisait ») ; un nom choisi entre-temps aussi.
      const d = x.nomsDeLaMarque, avant = d ? [...new Set([...(d.avant ?? []), ...d.list.map((n) => n.name)])].filter((n) => !libres.includes(n)) : [];
      x.nomsVerifies = [...libres, ...avant];
      x.nomsMontres = [...new Set([...(x.nomsMontres ?? []), ...avant, ...libres])].slice(-80);
      x.nomsDeLaMarque = { list: avecPourquoi, verifies, verification: etat.verification, ...(etat.pourquoi ? { pourquoiNonVerifie: etat.pourquoi } : {}), atelier: ctx.job.id, count: a.count, at: Date.now(), ...(avant.length ? { avant } : {}), ...(d?.choisi ? { choisi: d.choisi } : {}) };
    });
    // La phrase à dire au client vient en tête du résultat (SINA le relit, raccourci) : jamais « vérifié » sans comparaison.
    const aDire = etat.pourquoi ? phraseDesNomsNonVerifies(etat.pourquoi) : null;
    return { ...(aDire ? { aDireAuClient: aDire } : {}), verification: etat.verification, verifies, noms: avecPourquoi, notes };
  }
  // Aperçu des noms seuls : rien n'est vérifié, aucune planche n'est faite, le parcours ne change pas.
  if (a.namesPreview) {
    const full = (name: string) => allowed.find((n) => normText(n.name) === normText(name));
    // Le nom de domaine de chaque nom gardé (gratuit) : l'exact, sinon une adresse libre qui garde le nom.
    const domains: Record<string, NameDomains> = {};
    if (domainsOn()) for (const k of judged) { try { domains[k.name] = await ctx.step(`brand:domains:${round}:${normText(k.name)}`, () => findDomains(k.name)); } catch { /* contrôle impossible : rien n'est affirmé */ } }
    return { preview: judged.map((k) => ({ name: k.name, seen: k.seen, why: k.why, detail: full(k.name)?.detail ?? "", second: full(k.name)?.second ?? "", ...(domains[k.name] ? { domains: domains[k.name], domaine: domainLine(domains[k.name]) } : {}) })), almost, searched, notes };
  }

  // Premier jugement : les routes (une idée + un nom), composées seulement avec les noms permis.
  ctx.progress(0.55, L("Je prépare les pistes de ta marque", "I'm preparing the directions for your brand"));
  const shortlistPromptFor = (pool: PoolName[]) => [
    brief, "", "# Étude", studyDigest(study), "", "# Idées de marque", ...ideas.map((i) => ideaBlock(i, strategy)), "",
    j.keep.includes("nom") ? "# Nom : le client garde son nom. Chaque route le reprend mot pour mot (name) ; compose des routes aux idées différentes." : `# Noms gardés par le juge des noms (${pool.length}) : les SEULS noms permis\n${pool.map((n) => `- ${n.name} | détail : ${n.detail} | deuxième lecture : ${n.second}${n.idea ? ` | idée ${n.idea}` : ""}`).join("\n")}`,
    ...(kept.length ? ["", `# Routes GARDÉES par le client (ne les refais pas ; les nouvelles doivent en différer : autre idée, autre moule de nom, autre fond, autre teinte, autre police)`, ...kept.map((x) => `- ${x.key} « ${x.name} » : ${x.board.idea.belief} (fond ${x.ground}, bouton ${x.palette.primary}, titres ${x.fonts.heading})`)] : []),
    ...(namesOnly ? ["", "# Le client veut SEULEMENT de nouveaux noms : garde l'idée de chaque route, change le nom.", ...previous.filter((x) => todo.includes(x.key)).map((x) => `- ${x.key} : idée « ${x.board.idea.belief} », fond ${x.ground} ; ancien nom « ${x.name} » (à ne pas reproposer)`)] : []),
    ...(imposed.length ? ["", `# Noms CHOISIS par le client : compose une route par nom, dans cet ordre, en reprenant chaque nom lettre pour lettre (trouve à chacun son détail réel et sa deuxième lecture) ; aucune réserve : ${imposed.map((n) => `« ${n} »`).join(", ")}`] : shown.length ? ["", `# Noms déjà montrés au client (jamais reproposés) : ${[...new Set(shown)].join(", ")}`] : []),
    "", `Compose ${todo.length} route(s) pour ${todo.length > 1 ? "les clés" : "la clé"} ${todo.join(", ")}, dans cet ordre, puis jusqu'à 6 réserves (autant que les noms permis le permettent).`,
  ].join("\n");
  const shortlist = await ctx.step(`brand:shortlist:${round}`, () => ai.ask("shortlist", { kind: "shortlist", system: P.shortlistSystem(kind, todo.length), schema: ShortlistSchema, prompt: shortlistPromptFor(allowed) }));
  // Un nom que la composition aurait pris hors des noms permis est écarté : aucune planche sur un nom non gardé.
  const usable = (r: Pick) => j.keep.includes("nom") || allowed.some((n) => normText(n.name) === normText(r.name));
  const sound = shortlist.routes.filter(usable).filter((r, i, all) => all.findIndex((x) => normText(x.name) === normText(r.name)) === i || j.keep.includes("nom"));
  let picks = sound.filter((r) => !r.reserve).slice(0, todo.length);
  const reserves = sound.filter((r) => !picks.includes(r));
  // Noms choisis par le client : une route par nom, dans son ordre, le nom repris lettre pour lettre ; aucune réserve.
  if (imposed.length) {
    // Méthode des graphistes : les identités partagent le nom choisi ; chacune garde sa propre route (son idée, son fond).
    const memeNom = imposed.every((n) => normText(n) === normText(imposed[0]));
    picks = imposed.map((name, i) => ({ ...((memeNom ? shortlist.routes[i] : shortlist.routes.find((r) => normText(r.name) === normText(name))) ?? shortlist.routes[i] ?? shortlist.routes[0]), name, reserve: false }));
    reserves.length = 0;
  }
  if (picks.length < todo.length) picks = [...picks, ...reserves.splice(0, todo.length - picks.length)];
  if (picks.length < todo.length) throw new UserFacingError(L("Je n'ai pas trouvé assez de pistes solides pour ta marque. Dis-moi ce que tu veux de différent et je recommence.", "I didn't find enough solid directions for your brand. Tell me what you want to be different and I'll start again."));

  // 5. Vérifier les noms : une marque du même secteur porte-t-elle déjà ce nom ? (web seulement, dit au client)
  ctx.progress(0.62, L("Je vérifie que les noms sont libres", "Checking the names are free"));
  let nameCheck: Board["nameCheck"] = "rien_trouve";
  let aDireDesNoms: string | null = null;
  const taken = new Map<string, string>();
  if (!j.keep.includes("nom")) {
    const candidates = [...picks, ...reserves].map((r) => r.name);
    // La même vérification que la tâche des noms (`verifierLesNoms`) : une seule façon de faire. Une tâche d'avant le
    // 26 novembre 2026 a gardé `checks` : relue telle quelle, sans comparaison prouvée si elle n'a rien trouvé de pris.
    const lu = await ctx.step(`brand:verify:${round}`, () => verifierLesNoms(ai, `verify-${round}`, candidates, briefFromJourney(j)));
    const ancien = (lu as { checks?: { name: string; url: string; note?: string }[] }).checks;
    const check: VerificationDesNoms = Array.isArray(ancien) ? { done: lu.done, taken: ancien.map((c) => c.name), ...(ancien.length ? { preuves: ancien.map((c) => ({ name: c.name, url: c.url, note: c.note ?? "" })) } : {}) } : lu;
    const etat = etatDeLaVerification(check);
    if (etat.verification === "non_verifie") {
      // Un nom n'est jamais dit « vérifié » si rien n'a été comparé (26 novembre 2026) : SINA le dit au client.
      nameCheck = "non_verifie";
      aDireDesNoms = phraseDesNomsNonVerifies(etat.pourquoi ?? "recherche_impossible");
      notes.push(check.done ? "vérification des noms sur le web : deux recherches sans aucune page, rien n'a été comparé ; les noms sont montrés comme non vérifiés, et c'est dit" : "vérification des noms sur le web impossible");
    }
    for (const c of check.preuves ?? []) taken.set(normText(c.name), c.url);
    // Un nom déjà pris est écarté : une réserve libre prend sa place et garde le fond, la teinte et la police prévus.
    picks = picks.map((r) => {
      if (!taken.has(normText(r.name))) return r;
      const spare = reserves.findIndex((s) => !taken.has(normText(s.name)) && !picks.some((x) => normText(x.name) === normText(s.name)));
      if (spare < 0) return r;
      const [s] = reserves.splice(spare, 1);
      return { ...s, ground: r.ground, hue: r.hue, type: r.type, reserve: false, ...(namesOnly ? { idea: r.idea } : {}) };
    });
  } else nameCheck = "non_verifie";

  // 6 et 7. La voix, les signes, les situations : la planche de chaque route.
  // Une identité vraiment différente pour chaque marque (demande du propriétaire du 17 novembre 2026) : les polices de
  // titres et les fonds clairs des dernières marques du Studio, lus une fois pour la tâche (une relance retrouve les
  // mêmes), sont donnés à chaque planche ; ce qui en serait repris quand même est corrigé par le Studio, sans IA,
  // avant les images (`variete-marques.ts`). Le client qui garde tout sauf le nom garde aussi ses polices et ses couleurs.
  const recent = await ctx.step("brand:recent", async () => marquesRecentes(p.id));
  const recentBlock = namesOnly ? "" : varieteMarquesBrief(recent);
  const vary = (brut: Route, others: Route[]): Route => {
    // Ce qui se mesure est corrigé par le code avant le directeur (audit du 22 novembre 2026, 2.8) : il ne juge plus
    // que le talent, et aucune reprise payée ne part pour un blanc pas pur ou un contraste trop faible.
    const corrige = namesOnly ? annonceLesChiffres(brut, j) : corrigeCeQuiSeMesure(brut, others, j, kind);
    notes.push(...corrige.changes.map((c) => `corrigé par le Studio : ${c}`));
    const x = corrige.route;
    if (namesOnly) return x;
    const r = varierIdentites([...others, x], recent, { modifiables: [x.key], j, ...(a.logosGraphistes?.length ? { couleursDuLogo: true } : {}) });
    notes.push(...r.changes);
    return r.list[r.list.length - 1];
  };
  const ideaOf = (r: Pick) => strategy.ideas.find((i) => i.id === r.idea) ?? ideas[0];
  /** Ce qu'une route doit savoir des autres pour s'en écarter (couleurs, police, phrases, bouton). */
  const seen = (x: Route) => `- ${x.key} « ${x.name} » : fond ${x.ground}, bouton ${x.palette.primary}, titres ${x.fonts.heading} (police de titres déjà prise), signature « ${x.slogan} », titre du site « ${x.board.site.headline} », bouton du site « ${x.board.site.button} »${x.board.site.layout?.opening ? `, manière d'ouvrir son site : ${x.board.site.layout.opening} (la tienne doit en différer)` : ""}`;
  const routePrompt = (r: Pick, idea: Strategy["ideas"][number], others: Route[], old?: Route) => [
    brief, "", "# Étude", studyDigest(study), "", "# La route à mettre en planche",
    `Nom : ${r.name}${j.keep.includes("nom") ? " (nom gardé par le client)" : ""}`, `Détail réel : ${r.detail}`, `Deuxième lecture : ${r.second}`, `Logique dite au client : ${r.why}`, `Risques connus : ${r.risks.join(" ; ") || "aucun relevé"}`,
    ideaBlock(idea, strategy), `Ton de la route : ${r.tone || idea.tone}`, `Fond de page : ${r.ground}`, `Teinte du bouton : ${r.hue}`, `Caractère de la police de titres : ${r.type}`,
    ...(others.length ? ["", "# Les autres routes de la série (reste nettement différente : autre teinte de bouton, AUTRE police de titres, autres images, autres phrases)", ...others.map(seen)] : []),
    ...(namesOnly && old ? ["", "# Le client garde TOUT de cette route sauf le nom : reprends à l'identique son fond, son dégradé, sa palette, ses polices, son ton, ses curseurs de voix, ses signes et son objet ; réécris le nom, sa logique, la signature et les phrases qui citaient l'ancien nom.", routeText(old)] : []),
    ...(recentBlock ? ["", recentBlock] : []),
  ].join("\n");
  /** Le logo fini (méthode des graphistes) de la n-ième identité à faire, s'il y en a un. */
  const logoDeLIdentite = (n: number) => a.logosGraphistes?.[keys.indexOf(todo[n])] ?? null;
  const planOf = new Map(todo.map((k, n) => [k, picks[n]] as const));
  const drafted: Route[] = [];
  for (const [n, key] of todo.entries()) {
    ctx.progress(0.66 + (0.16 * n) / todo.length, L(`Je prépare la planche ${key}`, `Preparing board ${key}`));
    const r = picks[n], idea = ideaOf(r), old = previous.find((x) => x.key === key);
    // Le logo d'abord (méthode des graphistes) : le logo fini de cette identité est joint ; ses couleurs sont imposées et
    // remises par le code si le modèle les change ; la police de titres est choisie au plus près de ses lettres.
    const logoG = logoDeLIdentite(n), logoPng = logoG ? (() => { try { const x = getAsset(logoG.assetId); return x ? assetData(x) : null; } catch { return null; } })() : null;
    const prompt = routePrompt(r, idea, [...kept, ...drafted], old) + (logoG?.palette ? `\n\n# Le logo de cette identité (joint)\n${ligneDesCouleursDuLogo(logoG.palette)}\n${consigneDeLaPoliceDuLogo(FONT_CHARACTER, [...kept, ...drafted].map((x) => x.fonts.heading))}` : "");
    const draft = await ctx.step(`brand:direction:${round}:${key}`, () => ai.ask(`direction-${round}-${key}`, { kind: "direction", system: P.directionSystem(kind, consigneDirection), schema: DraftSchema, prepare: prepareDraft, prompt, ...(logoPng ? { images: [{ data: logoPng, label: "logo de la marque" }] } : {}) }));
    const avecLogo: Draft = logoG?.palette ? (() => { const rc = remettreLesCouleursDuLogo(draft.palette, logoG.palette); notes.push(...rc.changes.map((c) => `identité ${key} : ${c}`)); return { ...draft, palette: rc.palette }; })() : draft;
    const forced: Draft = namesOnly && old ? { ...draft, ground: old.ground, gradient: old.gradient, palette: old.palette, paletteFamily: old.paletteFamily, fonts: old.fonts, fontStyle: old.fontStyle, tone: old.tone } : avecLogo;
    drafted.push(vary(finishRoute({ ...forced, name: keptName || r.name, ...(keptSlogan ? { slogan: keptSlogan } : {}) }, key, { support: support(idea), nameCheck: taken.has(normText(r.name)) ? "non_verifie" : nameCheck, ownName: !!keptName }), [...kept, ...drafted]));
  }
  const assemble = (fresh: Route[]) => keys.map((k) => fresh.find((x) => x.key === k) ?? kept.find((x) => x.key === k)).filter((x): x is Route => !!x);
  let list = assemble(drafted);
  // Le lecteur qui ne sait rien lit les phrases courtes des planches neuves, sans rien connaître de la marque : ce qu'il
  // ne comprend pas du premier coup est repris avant la création des images. Sans réponse, la création continue.
  const readerIssues: string[] = [];
  if (drafted.length) try {
    const asked = drafted.flatMap((x) => readerTexts(x, !!keptSlogan).map((t) => ({ ...t, key: x.key, sells: x.board.descriptor || "" })));
    const read = await ctx.step(`brand:reader:${round}`, () => ai.ask(`reader-${round}`, { kind: "reader", system: P.readerSystem(), schema: ReaderSchema, prompt: asked.map((t) => `- id ${t.id} | l'entreprise vend : ${t.sells || "non précisé"} | phrase : « ${t.text} »`).join("\n") }));
    for (const r of read.texts.filter((v) => !v.clear)) {
      const t = asked.find((a) => a.id === r.id); if (!t) continue;
      readerIssues.push(`Identité ${t.key} : ${t.label} « ${t.text} » n'est pas comprise du premier coup par quelqu'un qui ne connaît pas la marque (${(r.why || "pas claire").replace(/\.+$/, "")} ; il comprend : « ${r.understood.replace(/\.+$/, "") || "rien"} »). Réécris-la : claire d'abord, belle ensuite.`);
    }
    if (readerIssues.length) notes.push(`lecteur qui ne sait rien : ${readerIssues.length} phrase(s) à reprendre`);
  } catch (e) { if (e instanceof CostCapReached) throw e; notes.push(`lecture des phrases impossible : ${String((e as Error)?.message ?? e).slice(0, 120)}`); }
  const wording = loadWordingRules(p.id);
  const firstIssues = [...routeIssues(list, j, keys.length, wording), ...layoutIssues(list), ...readerIssues];

  // Le directeur de création relit, exige une reprise, puis relit la reprise. Plafond atteint : dit, jamais caché.
  const remaining: string[] = [];
  let series = "";
  try {
    ctx.progress(0.84, L("Je relis tout avant de te le montrer", "Reviewing everything before showing you"));
    const review = await ctx.step(`brand:review:${round}`, () => ai.ask(`review-${round}`, { kind: "review", system: P.reviewSystem(kind), schema: ReviewSchema, prompt: `${brief}\n\n# Routes à relire (${todo.join(", ")})\n${drafted.map(routeText).join("\n\n")}${kept.length ? `\n\n# Routes gardées par le client (pour comparer, à ne pas corriger)\n${kept.map(routeText).join("\n\n")}` : ""}${firstIssues.length ? `\n\n# Points relevés par le contrôle du Studio\n${firstIssues.map((f) => `- ${f}`).join("\n")}` : ""}` }));
    series = review.series;
    const mine = (x: Route, f: string) => f.includes(`Identité ${x.key}`) || new RegExp(`Identités [A-D]?/?${x.key}\\b`).test(f) || f.includes(`« ${x.name} »`);
    // Points de série sans identité nommée (« deux identités ont la même signature ») : la première garde, les suivantes s'écartent.
    const shared = firstIssues.filter((f) => !list.some((x) => mine(x, f)));
    const verdictOf = (x: Route) => review.routes.find((r) => r.key === x.key);
    const fixesOf = (x: Route) => [...(verdictOf(x)?.verdict === "reprendre" ? verdictOf(x)!.fixes : []), ...firstIssues.filter((f) => mine(x, f)), ...(x.key === drafted[0]?.key ? [] : shared)].filter(Boolean);
    const redone: Route[] = [], asked = new Map<string, string[]>();
    const current = () => assemble(drafted.map((x) => redone.find((f) => f.key === x.key) ?? x));
    const tag = (key: string, f: string) => (f.startsWith("Identité") ? f : `Identité ${key} : ${f}`);

    // Nom refusé par le directeur de création : une réserve déjà vérifiée prend sa place, avec une nouvelle planche
    // (essai réel du 12 novembre 2026 : la reprise avait changé le nom dans les textes seulement, la planche ne tenait plus).
    const refused = keptName ? [] : drafted.filter((x) => verdictOf(x)?.replaceName);
    for (const x of refused) {
      const doubt = (verdictOf(x)?.nameDoubt || L("il ne tient pas à côté des autres", "it does not hold up")).replace(/\.+$/, "");
      const at = reserves.findIndex((sp) => !taken.has(normText(sp.name)) && !current().some((o) => normText(o.name) === normText(sp.name)));
      if (at < 0) { remaining.push(tag(x.key, L(`je trouve le nom « ${x.name} » fragile (${doubt}), et je n'avais plus de nom de réserve pour le remplacer.`, `the name "${x.name}" is fragile (${doubt}) and no spare name was left.`))); continue; }
      const [spare] = reserves.splice(at, 1), plan = planOf.get(x.key);
      const r: Pick = { ...spare, ground: x.ground, hue: plan?.hue ?? spare.hue, type: plan?.type ?? spare.type, reserve: false };
      ctx.progress(0.87, L(`Je refais la planche ${x.key} avec un autre nom`, `Redoing board ${x.key} with another name`));
      const draft = await ctx.step(`brand:replace:${round}:${x.key}`, () => ai.ask(`replace-${round}-${x.key}`, { kind: "direction", system: P.directionSystem(kind, consigneDirection), schema: DraftSchema, prepare: prepareDraft, prompt: routePrompt(r, ideaOf(r), current().filter((o) => o.key !== x.key)) }));
      redone.push(finishRoute({ ...draft, name: r.name, ...(keptSlogan ? { slogan: keptSlogan } : {}) }, x.key, { support: support(ideaOf(r)), nameCheck }));
      asked.set(x.key, [L(`Nom « ${x.name} » refusé : ${doubt}. Nouvelle piste avec le nom de réserve « ${r.name} ».`, `Name "${x.name}" refused: ${doubt}. New direction with the backup name "${r.name}".`)]);
    }

    const toFix = drafted.filter((x) => !asked.has(x.key) && fixesOf(x).length);
    for (const [n, x] of toFix.entries()) {
      ctx.progress(0.88 + (0.06 * n) / toFix.length, L(`Je reprends la planche ${x.key}`, `Reworking board ${x.key}`));
      const others = current().filter((o) => o.key !== x.key);
      const draft = await ctx.step(`brand:fix:${round}:${x.key}`, () => ai.ask(`fix-${round}-${x.key}`, { kind: "fix", system: P.fixSystem(kind, consigneDirection), schema: DraftSchema, prepare: prepareDraft, prompt: `${brief}\n\n# Reprise\n${P.FIX_HEAD}\n\n# Ta route\n${routeText(x)}\n\n# Ce qui ne change pas\nLe nom « ${x.name} » (déjà jugé et vérifié) et le fond de page « ${x.ground} » (fixé pour la série) restent tels quels.\n\n# Corrections exigées\n${fixesOf(x).map((f) => `- ${f}`).join("\n")}${series ? `\n\n# Sur l'ensemble de la série\n${series}` : ""}${others.length ? `\n\n# Les autres routes de la série (ne reprends ni leurs phrases, ni leur bouton, ni leurs images, ni leur police de titres)\n${others.map(seen).join("\n")}` : ""}${recentBlock ? `\n\n${recentBlock}` : ""}` }));
      // Une reprise qui change le nom ou le fond de la série n'est pas une reprise : la première version reste, et c'est dit.
      if (normText(draft.name) !== normText(x.name) || (draft.ground !== x.ground && !namesOnly)) {
        notes.push(`reprise de ${x.key} écartée : elle changeait ${normText(draft.name) !== normText(x.name) ? "le nom" : "le fond de page"}`);
        remaining.push(...fixesOf(x).slice(0, 3).map((f) => tag(x.key, f)));
        continue;
      }
      redone.push(finishRoute({ ...draft, name: x.name, ...(keptSlogan ? { slogan: keptSlogan } : {}) }, x.key, { support: x.board.idea.confessionSupport, nameCheck: x.board.nameCheck, ownName: !!keptName }));
      asked.set(x.key, fixesOf(x));
    }

    if (redone.length) {
      const before = (key: string) => drafted.find((x) => x.key === key)!;
      const recheck = await ctx.step(`brand:recheck:${round}`, () => ai.ask(`recheck-${round}`, { kind: "recheck", system: P.recheckSystem(kind), schema: RecheckSchema, prompt: redone.map((f) => `# Route ${f.key}\n## Avant\n${routeText(before(f.key))}\n## Corrections demandées\n${(asked.get(f.key) ?? []).map((l) => `- ${l}`).join("\n")}\n## Après la reprise\n${routeText(f)}`).join("\n\n") }));
      // La reprise (ou le remplacement) n'est gardée que si le directeur de création la juge meilleure ; sinon la première version reste.
      const better = redone.filter((f) => recheck.routes.find((r) => r.key === f.key)?.better !== false);
      list = assemble(drafted.map((x) => better.find((f) => f.key === x.key) ?? x));
      for (const r of recheck.routes.filter((x) => redone.some((f) => f.key === x.key))) {
        if (r.better === false) remaining.push(...(asked.get(r.key) ?? []).slice(0, 3).map((f) => tag(r.key, f)));
        else remaining.push(...r.remaining.filter(Boolean).slice(0, 3).map((f) => tag(r.key, f)));
      }
    }
  } catch (e) {
    if (!(e instanceof CostCapReached)) throw e;
    notes.push("plafond de dépense atteint avant la fin de la relecture");
    remaining.push(L("Je n'ai pas pu finir ma relecture : le plafond annoncé était atteint. Regarde ces propositions d'un œil critique.", "I could not finish my review: the announced cap was reached."));
  }
  // Dernier contrôle de la variété, sans IA, sur la série finale (une reprise a pu revenir à une police ou à un fond
  // déjà pris) : avant toute image payante, puisque le logo et la planche montrent la police et les couleurs.
  if (!namesOnly) {
    const v = varierIdentites(list, recent, { modifiables: todo, j });
    list = v.list; notes.push(...v.changes);
  }
  // Premier temps des images : le logo et la grande scène de chaque planche neuve, créés par OpenAI et relus. Une
  // image non gardée n'est pas montrée, et c'est dit. Le reste (objet, signes, publications) est créé pour la seule
  // identité que le client choisit (`brand-finish.ts`).
  // Jamais une planche incomplète (règle du propriétaire ; essai réel de Nadia, 23 novembre 2026 : des planches sans logo
  // lui ont été montrées) : une planche à laquelle il manque encore une image après les reprises est gardée de côté.
  const imagesFaites = a.images ?? brandImagesOn();
  const raisonsDe = new Map<string, string[]>();
  // LA PLANCHE DE MARQUE PAR OPENAI (nouveaux projets ; accord écrit du propriétaire du 24 novembre 2026) : avec les logos
  // des graphistes, chaque identité reçoit son logo fini tel quel, puis UNE planche entière faite à partir de ce logo et de
  // la disposition, relue, à la place de la grande scène et du haut du site. Les anciens projets gardent l'ancien code.
  const parLaPlanche = imagesFaites && !!a.plancheDeMarque && !!a.logosGraphistes?.length;
  if (parLaPlanche) {
    const T = await import("./planche-de-marque-tache");
    const { phraseDuLogoFini, phraseDeLaPlancheNonMontree } = await import("./planche-de-marque");
    const plancheAi = T.plancheDeps.ai ? T.plancheDeps.ai(ctx.job.id) : T.vraisAppelsDeLaPlanche({ userId: p.userId, projectId: p.id, jobId: ctx.job.id });
    const personnes = peopleAllowed(p.id), metier = j.graphistes?.metier?.metier ?? "";
    const premier = list.find((y) => todo.includes(y.key));
    // Les valeurs du métier : UN appel pour le client (ses planches partagent le nom et le métier), jamais repayé.
    // Les faits à montrer de sa fiche (27 novembre 2026) : les mentions vraies qu'il a données, ce qu'il ne veut pas montrer.
    const faits = faitsPermisDuProjet(p.id);
    const valeurs = premier && metier ? await T.valeursDuClient(ctx, plancheAi, { nom: premier.name, metier, fiche: ficheTexte({ j, notes: notesDuProjet(p.id), projectId: p.id, faits: faitsDuProjet(p.id) }), personnes, kind, faits }).catch((e) => { if (e instanceof CostCapReached) return { ok: false as const, raison: L("le plafond annoncé a été atteint", "the announced cap was reached"), notes: [] }; throw e; })
      : { ok: false as const, raison: L("le métier n'est pas encore écrit", "the trade is not written yet"), notes: [] };
    notes.push(...valeurs.notes);
    for (const x of list.filter((y) => todo.includes(y.key))) {
      const lg = a.logosGraphistes?.[keys.indexOf(x.key as RouteKey)];
      if (!lg) continue;
      // Chaque planche est indépendante (essai réel d'Écume, 25 novembre 2026 : l'échec de A avait empêché B) : une erreur
      // inattendue autour d'une planche la laisse sans image (jamais montrée), signalée au Studio, et la suivante part.
      try {
        const route = await poserLeLogoFini(x, lg.assetId);
        // La phrase choisie par le client sous ce logo (méthode des graphistes), reprise mot pour mot sur sa planche.
        const phrase = phraseDuLogoFini(j.graphistes, lg.assetId);
        const r = await T.plancheDeLaRoute({ ctx, ai: plancheAi, who: { userId: p.userId, projectId: p.id }, route, round, valeurs, logoAssetId: lg.assetId, personnes, ...(phrase ? { phrase } : {}), faits });
        list = list.map((o) => (o.key === x.key ? r.route : o));
        raisonsDe.set(x.key, r.issues); notes.push(...r.notes);
      } catch (e) {
        const plafond = e instanceof CostCapReached, message = String((e as Error)?.message ?? e).slice(0, 400);
        // La planche reste sans image : elle manque (« planche »), n'est jamais montrée, et SINA le dit.
        const raison = plafond ? L("le plafond annoncé a été atteint avant la fin de la planche", "the announced cap was reached before the board was finished") : L(`la planche s'est arrêtée en erreur (${message.slice(0, 160)})`, "the board stopped with an error");
        list = list.map((o) => (o.key === x.key ? { ...o, board: { ...o.board, planche: { logo: lg.assetId, domaine: null, statut: "a_verifier" as const, annee: T.anneeEnCours(), essais: 0, ...(plafond ? {} : { erreur: true }), raison, at: Date.now() } } } : o));
        notes.push(`planche ${x.key} non faite : ${message.slice(0, 160)}`);
        raisonsDe.set(x.key, [phraseDeLaPlancheNonMontree(x.name, x.key)]);
        if (!plafond) await T.signalerAuStudio({ userId: p.userId, projectId: p.id, key: x.key, nom: x.name, message, e });
      }
    }
  } else if (imagesFaites) {
    for (const x of list.filter((y) => todo.includes(y.key))) {
      try {
        // Le logo vient de la méthode des graphistes (une seule façon de faire) : le logo fini de cette identité est posé
        // tel quel, jamais redessiné ; une planche refaite sous le même nom garde le sien. Sans logo, la planche reste de
        // côté (il viendra par logo.pistes) ; seules la grande scène et, avec un logo, le haut du site sont créés.
        const lg = a.logosGraphistes?.[keys.indexOf(x.key as RouteKey)];
        const sienAvant = !lg ? previous.find((o) => o.key === x.key && normText(o.name) === normText(x.name))?.board.images?.logo : undefined;
        const route = lg ? await poserLeLogoFini(x, lg.assetId) : sienAvant ? await poserLeLogoFini(x, sienAvant.id) : x;
        const r = await runBoardImages({ ctx, ai, who: { userId: p.userId, projectId: p.id }, brief, kind, route, round, slots: [...PROPOSAL_SLOTS], clientLogo, gouts: goutsDuClient(j, p.id) });
        list = list.map((o) => (o.key === x.key ? r.route : o));
        raisonsDe.set(x.key, r.issues); notes.push(...r.notes);
      } catch (e) {
        if (e instanceof CostCapReached) { notes.push("plafond de dépense atteint avant la fin des images"); raisonsDe.set(x.key, [L("le plafond annoncé a été atteint avant la fin de ses images", "the announced cap was reached")]); break; }
        notes.push(`images de ${x.key} non faites : ${String((e as Error)?.message ?? e).slice(0, 120)}`);
      }
    }
  }
  const incompletes = imagesFaites ? list.filter((y) => todo.includes(y.key)).map((y) => ({ key: y.key, manque: manqueDeLaPlanche(y, !!clientLogo) as string[] })).filter((y) => y.manque.length) : [];
  for (const x of list.filter((y) => todo.includes(y.key))) {
    const held = incompletes.find((y) => y.key === x.key);
    // Une planche de marque refusée deux fois : sa phrase est déjà dite (raisonsDe), SINA propose de la finir à sa charge.
    if (held && held.manque.includes("planche")) { remaining.push(...(raisonsDe.get(x.key) ?? [])); notes.push(`planche ${x.key} gardée de côté : il lui manque ${held.manque.join(", ")}`); }
    else if (held) { remaining.push(phrasePlancheGardee(x, held.manque, raisonsDe.get(x.key) ?? [])); notes.push(`planche ${x.key} gardée de côté : il lui manque ${held.manque.join(", ")}`); }
    else remaining.push(...(raisonsDe.get(x.key) ?? []));
  }

  // Le nom de domaine de chaque planche neuve (gratuit, sans IA) : le domaine exact, sinon une adresse libre qui garde
  // le nom entier (« pulpefrance.fr »). Un contrôle impossible n'affirme rien.
  // Une planche de marque a déjà vérifié son domaine avant le dessin : rien n'est revérifié ici.
  if (domainsOn()) for (const x of list.filter((y) => todo.includes(y.key) && !y.board.planche)) {
    try {
      const d = await ctx.step(`brand:domains:${round}:${x.key}:${normText(x.name)}`, () => findDomains(x.name, x.board.descriptor));
      list = list.map((o) => (o.key === x.key ? { ...o, board: { ...o.board, domains: d } } : o));
    } catch (e) { notes.push(`nom de domaine de ${x.key} non vérifié : ${String((e as Error)?.message ?? e).slice(0, 100)}`); }
  }

  for (const [name, url] of taken) if (list.some((x) => normText(x.name) === name)) remaining.push(L(`Le nom « ${list.find((x) => normText(x.name) === name)!.name} » semble déjà porté par une marque de ton secteur (${url}) : je te déconseille de le choisir.`, "This name seems already used in your sector."));

  // Un nom gardé faute de mieux : le doute du juge est dit franchement au client, jamais caché.
  for (const x of list.filter((y) => todo.includes(y.key))) {
    const doubt = doubts.get(normText(x.name));
    if (doubt) remaining.push(L(`Identité ${x.key} : je ne suis pas convaincue par le nom « ${x.name} » (${doubt}). Je te le montre faute de mieux : dis-moi si tu veux que je reparte en chercher.`, `Identity ${x.key}: I am not convinced by the name "${x.name}" (${doubt}).`));
  }
  const issues = [...new Set([...routeIssues(list, j, keys.length, wording), ...remaining])];
  updateJourney(a.conversationId, (x) => {
    x.identities = {
      list, issues, comparison: series, at: Date.now(), round, chainJobId: ctx.job.id,
      // Une planche refaite seule garde l'état des autres ; les planches de cette tâche prennent le leur.
      ...((() => { const kept = (x.identities?.incompletes ?? []).filter((y) => !(todo as string[]).includes(y.key) && list.some((o) => o.key === y.key)), all = [...kept, ...incompletes]; return all.length ? { incompletes: all } : {}; })()),
      shownNames: [...new Set([...(x.identities?.shownNames ?? []), ...(x.identities?.list ?? []).map((i) => i.name), ...list.map((i) => i.name)])].slice(-60),
      study: { quotes: study.quotes.slice(0, 8), quoteCount: study.quotes.length, sources: study.sources, competitors: study.competitors.slice(0, 8).map((c) => c.name), mould: study.mould, substitutes: study.substitutes.slice(0, 4), notFound: study.notFound.slice(0, 4) },
      ...(firstIssues.length ? { corrected: firstIssues } : {}), ...(a.guidance ? { guidance: a.guidance } : {}),
    };
    setStep(x, 1, "review");
    // Nouvelle proposition demandée APRÈS un choix : l'ancien choix ne désigne plus ces planches. Tout ce qui en
    // dépendait (images de la marque, logo, charte) repart ; la marque du projet reste jusqu'au nouveau choix.
    if (x.identityChoice) { x.identityChoice = undefined; x.brandFinish = { prepaidMicro: 0 }; x.logos = undefined; x.logoChoice = undefined; x.brandKit = undefined; if (x.steps[2]?.status !== "skipped") setStep(x, 2, "todo"); setStep(x, 3, "todo"); }
  });
  return { ...(aDireDesNoms ? { aDireAuClient: aDireDesNoms } : {}), routes: list.map((x) => ({ key: x.key, name: x.name, slogan: x.slogan })), issues, notes, quotes: study.quotes.length, sources: study.sources, facts: clientFacts(j).length > 0 };
}

/**
 * Une équipe de noms (essai réel de Nadia, 23 novembre 2026 : une seule équipe coupée faisait tomber toute la marque).
 * Réponse coupée ou illisible : UNE reprise de cette équipe seule, avec moins de noms et une réflexion brève, à la
 * charge du Studio (c'est sa faute) ; encore coupée, la création continue sans elle (null), avec les noms des autres.
 * Tout appel déjà payé est relu sous sa clé, jamais repayé : une relance de la tâche relit la réponse coupée, puis la
 * reprise déjà faite. Une autre erreur (plafond atteint, panne du fournisseur) remonte telle quelle.
 */
export async function equipeDeNoms(o: { ctx: { step: JobContext["step"] }; ai: { ask: ChainAi["ask"] }; kind: "produits" | "services"; path: P.TeamPath; step: string; id: string; prompt: string; ask: P.TeamAsk; notes: string[] }): Promise<z.infer<typeof TeamSchema>["names"] | null> {
  try { return (await o.ctx.step(o.step, () => o.ai.ask(o.id, { kind: "team", system: P.teamSystem(o.kind, o.path, o.ask), schema: TeamSchema, prompt: o.prompt }))).names; }
  catch (e) { if (!reponseInexploitable(e)) throw e; }
  try { return (await aLaChargeDuStudio(() => o.ctx.step(`${o.step}:court`, () => o.ai.ask(`${o.id}-court`, { kind: "teamShort", system: P.teamSystem(o.kind, o.path, P.TEAM_ASK.reprise), schema: TeamSchema, prompt: o.prompt })))).names; }
  catch (e) { if (!reponseInexploitable(e)) throw e; }
  o.notes.push(`équipe de noms « ${o.path.label} » sans réponse lisible, même plus courte : la création continue avec les noms des autres équipes`);
  return null;
}

/** Nombre de routes à proposer pour ce projet (forfait du projet). */
export const routeCountOfProject = (projectId: string): number => routeCountFor(planOfProject(projectId));
