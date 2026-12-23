import { assertCanSpend } from "../billing";
import { assertAiAllowed } from "../ai/access";
import { saveDirectionPreview } from "./direction-preview";
import { currentSeries, directionSeries, reserveDirectionSeries, updateDirectionSeries, DirectionIdentitySchema, directionSetIssues, directionNamingBrand } from "./direction-series";
import { directionSeriesPaletteIssues } from "./direction-palette";
import {acceptedDirections,directionBrief} from './accepted-directions';
import { imageUnavailableReason, mediaRouteFor } from "../ai/media-providers";
/**
 * Brand & Logo Engine V2 (phase 4A) : DÉCOUVERTE → TERRITOIRES → CONSTRUCTION → BARRIÈRE V2 → REPRISE CIBLÉE /
 * ABANDON → PROPOSITIONS. Aucun mockup, aucune déclinaison ni charte avant le choix du client (choose.ts).
 *
 * Chaque étape payante est un point de reprise de la tâche (une reprise ne repaie rien). Le plafond de dépense
 * (trace.costCapMicro) arrête proprement la série : ce qui est déjà contrôlé reste.
 */
import crypto from "node:crypto";
import type { JobContext } from "../jobs";
import { JobCancelled, JobPaused, UserFacingError, PermanentError } from "../jobs";
import { redact } from "../redact";
import { loadProject, remember } from "../projects";
import { saveAsset } from "../library";
import { logoPng } from "../media/logo";
import { traceSymbol } from "../media/trace-symbol";
import { saveCheck } from "../quality/store";
import { llmConfigured } from "../ai/llm";
import { CostCapReached, currentTrace, withCandidate, withTrace } from "../ai/trace";
import { all, one } from "../db";
import { ARTWORK_SERIES, BUILT_SERIES, logoRedrawQuote, logoSeriesQuote } from "./quote";
import { liveTracker, type LiveTracker } from "./live";
import { C, L } from "../i18n-server";
import { realLogoV2Ai, type LogoV2Ai } from "./ai";
import { brandDiscovery } from "./discovery";
import { buildCandidate, cleanSymbol, expectedText, fontsFor, reviewBoard, type SymbolInput } from "./construct";
import { gateCandidate } from "./quality";
import { MIN_DISTANCE, defaultStyle, localTerritories, selectTerritories, territoryDistance, type TerritoryDraft } from "./territories";
import { POLICIES } from "../quality/policies";
import { decide } from "../quality/gate";
import { mediaProgress, type MediaProgress } from "../ai/openai-images";
import { hashDistance, isPlaceholderShape, SAME_LOGO_BITS, visualHash } from "./identity";
import { ARTWORK_NEVER, artworkBoard, artworkText, cleanArtwork, correctArtworkText, gateArtwork } from "./artwork";
import type { ArtworkReview, BrandBrief, Candidate, EngineRun, LogoReview, LogoStyle, ProposalResult, Territory } from "./types";

export type EngineOptions = {
  /** Trois propositions IA acquises avant le devis, fournies par le serveur ; aucun appel territoires supplémentaire. */
  acceptedTerritories?: TerritoryDraft[];
  /** Contrat de série complet aussi avec un fournisseur injecté dans une vérification isolée. */
  completeSeries?: boolean;
  expectedSeriesId?: string | null;
  renew?: boolean;
  correction?: string;
  instructions?: string;
  /** IA injectée (tests) ; null = sans IA ; absent = IA réelle si active pour le compte. */
  ai?: LogoV2Ai | null;
  /** Territoires construits (par défaut 4). */
  territories?: number;
  /** Territoires déjà montrés (« nouvelles directions ») : à ne pas reprendre. */
  avoid?: string[];
  /** Style choisi par le client (« auto » ou absent : l'IA propose plusieurs styles adaptés). */
  style?: LogoStyle | "auto";
  /** Plafond de la série (micro-euros) ; par défaut, le devis de la série. */
  capMicro?: number;
};

const stopping = (e: unknown) => e instanceof JobCancelled || e instanceof JobPaused || e instanceof CostCapReached;
const uncertain = (e: unknown) => (e as { uncertain?: boolean })?.uncertain === true || /résultat incertain|uncertain result/i.test((e as Error)?.message ?? "");

/**
 * LOGO COMPLET par le modèle d'images (phase LA) : une seule image payée par territoire, gardée telle quelle
 * (livrable principal) ; relecture avec les critères du style. Seule reprise automatique : le nom mal écrit est
 * RÉÉCRIT par le studio (vraie police, même endroit), sans redessiner l'illustration ni payer une nouvelle image.
 * Une nouvelle version dessinée ne se fait qu'à la demande du client (« Nouvelle version », avec accord du coût).
 */
export async function developArtwork(ctx: JobContext, ai: LogoV2Ai, t: Territory, brief: BrandBrief, notes: string[], opts: { feedback?: string; provider?: string | null; keyTag?: string; live?: LiveTracker; relay?: boolean } = {}): Promise<ProposalResult | null> {
  const expected = artworkText(t, brief);
  const family = fontsFor(t, brief)[0] ?? "Inter";
  // Construction typographique du studio : base de la version simplifiée (favicon, tampon, broderie) après le choix.
  const spec = buildCandidate(t, brief, { family, attempt: 0, symbol: null }).spec;
  const tag = opts.keyTag ?? "";
  let raw: Buffer;
  let billedMicro: number | null = null;
  try {
    // Avancement de la génération (envoi, aperçus du flux, réception) écrit en direct pour l'interface.
    const onProgress = (p: MediaProgress) => (p.phase === "billed" ? (billedMicro = p.costMicro ?? null) : opts.live?.dir(t.id, { progress: { phase: p.phase, partials: p.partials, atMs: p.atMs, streamed: p.streamed } }));
    const b64 = await withCandidate(`logo-v2:${t.id}${tag}`, 0, () => ctx.step(`v2:${t.id}${tag}:art:0`, () => mediaProgress.run(onProgress, async () => (await (opts.relay ? ai.drawArtworkRelay! : ai.drawArtwork!)(t, brief, opts.feedback)).toString("base64"))));
    raw = Buffer.from(b64, "base64");
    // Image enregistrée comme point de reprise de la tâche (et original conservé par le moteur multimédia).
    const prev = opts.live?.state.directions.find((d) => d.id === t.id)?.progress;
    opts.live?.dir(t.id, { progress: { phase: "saved", partials: prev?.partials, atMs: prev?.atMs, streamed: prev?.streamed } });
  } catch (e) {
    if (stopping(e) || uncertain(e)) throw e;
    const reason = (e as Error).message.slice(0, 300);
    notes.push(`${t.name} : logo complet non dessiné (${reason})`);
    opts.live?.dir(t.id, { status: "failed", reason: `image non dessinée : ${reason}` });
    return null;
  }
  opts.live?.dir(t.id, { status: "checking" });
  const png = await cleanArtwork(raw);
  let cand: Candidate = { territoryId: t.id, attempt: 0, spec, change: opts.relay ? `relais OpenAI : le contrôle a jugé insuffisant le logo du modèle principal${opts.feedback ? ` (${opts.feedback.slice(0, 140)})` : ""}` : opts.feedback ? `nouvelle version demandée : ${opts.feedback.slice(0, 160)}` : null, symbolSource: "artwork", artwork: { png, originalPng: raw, expected, textBox: null, textCorrected: false, provider: opts.provider ?? null, costMicro: billedMicro, hash: await visualHash(png) } };
  // Forme de remplissage (disque, carré, triangle plein d'une couleur au-dessus du nom) : jamais présentée comme un
  // logo, et aucune relecture payée pour elle. L'image reste visible parmi les essais écartés.
  if (await isPlaceholderShape(png)) {
    const d = decide("logo_artwork", { checker: "local", score: null, codes: ["placeholder_shape"] }, { attempt: POLICIES.logo_artwork.maxRetries });
    const checkId = saveCheck(d, { userId: loadProject(brief.projectId).userId, projectId: brief.projectId, jobId: ctx.job.id, candidateId: `logo-v2:${t.id}${tag}`, previousCheckId: null });
    return { territory: t, candidate: cand, verdict: "REJECTED", score: null, reason: L("le dessin n'est qu'une forme simple, pas un logo ; aucune nouvelle image sans votre accord", "the drawing is only a basic shape, not a logo; no new image without your agreement"), codes: ["placeholder_shape"], attempts: 1, checkId, artworkReview: null };
  }
  let previousCheckId: string | null = null;
  const userId = loadProject(brief.projectId).userId;
  const check = async (c: Candidate): Promise<{ result: ProposalResult; review: ArtworkReview | null }> => {
    const board = await artworkBoard(c.artwork!.png, t.style);
    let review: ArtworkReview | null = null;
    let d;
    try {
      review = await withCandidate(`logo-v2:${t.id}${tag}`, c.attempt, () => ctx.step(`v2:${t.id}${tag}:art-review:${c.attempt}`, () => ai.reviewArtwork!(board, t, brief, expected)));
      d = gateArtwork(review, t, expected, c.attempt);
    } catch (e) {
      // Plafond atteint au moment de la relecture : l'image déjà payée est gardée (essai non contrôlé), jamais perdue.
      if (e instanceof JobCancelled || e instanceof JobPaused || uncertain(e)) {
        // Le dessin est déjà acquis. L'arrêt conserve un diagnostic et son original sans le valider,
        // sans poursuivre la série et sans transformer un coût incertain en réponse connue.
        const reason=L("La vérification s'est arrêtée en route : l'image est gardée, mais elle n'est pas proposée. Rien d'autre n'est dessiné tout seul.","The check stopped partway: the image is kept but not offered. Nothing else is drawn on its own.");
        try {
          await ctx.step(`v2:${t.id}${tag}:interrupted-review:${c.attempt}`,async()=>{
            const decision=decide("logo_artwork",{checker:"ai",score:null,error:reason},{attempt:POLICIES.logo_artwork.maxRetries});
            const checkId=saveCheck(decision,{userId,projectId:brief.projectId,jobId:ctx.job.id,candidateId:`logo-v2:${t.id}${tag}`,previousCheckId});
            return saveProposal(ctx,userId,brief.projectId,{territory:t,candidate:c,verdict:"REJECTED",score:null,reason,codes:[...decision.fatalCodes,...decision.blockingCodes,"review_interrupted"],attempts:c.attempt+1,checkId,artworkReview:null},{diagnosticOnly:true,unreviewed:true});
          });
        }catch(saveError){
          throw new PermanentError(L(`${(e as Error).message||reason} ${L("L'image est créée, mais elle n'a pas pu être rangée dans vos fichiers :","The image is created, but it couldn't be saved to your files:")} ${redact(String((saveError as Error)?.message??saveError)).slice(0,160)}`, `${(e as Error).message||reason} ${L("L'image est créée, mais elle n'a pas pu être rangée dans vos fichiers :","The image is created, but it couldn't be saved to your files:")} ${redact(String((saveError as Error)?.message??saveError)).slice(0,160)}`));
        }
        throw e;
      }
      if (e instanceof CostCapReached) notes.push(`${t.name} : relecture non faite (${e.message})`);
      d = decide("logo_artwork", { checker: "ai", score: null, error: (e as Error).message.slice(0, 200) }, { attempt: c.attempt });
    }
    previousCheckId = saveCheck(d, { userId, projectId: brief.projectId, jobId: ctx.job.id, candidateId: `logo-v2:${t.id}${tag}`, previousCheckId });
    return { review, result: { territory: t, candidate: c, verdict: d.verdict, score: d.score, reason: d.reason, codes: [...d.fatalCodes, ...d.blockingCodes, ...d.weakCriteria.map((k) => `weak_${k}`)], attempts: c.attempt + 1, checkId: previousCheckId, artworkReview: review } };
  };
  let { result, review } = await check(cand);
  cand.artwork!.textBox = review?.nameBox ?? null;
  // Nom mal écrit, zone connue : réécrit par le studio (gratuit), puis relu une fois.
  if (result.verdict === "RETRY" && result.codes.includes("name_mismatch") && review?.nameBox) {
    const fixed = await correctArtworkText(png, review.nameBox, t, brief);
    if (fixed) {
      cand = { ...cand, attempt: 1, change: `nom réécrit par le studio (police ${family}) — l'illustration n'est pas redessinée`, artwork: { ...cand.artwork!, png: fixed, textCorrected: true } };
      const second = await check(cand);
      second.result.artworkReview = second.review ?? review;
      result = second.result;
    } else notes.push(`${t.name} : zone du nom inexploitable — texte non corrigé`);
  }
  // Aucune nouvelle image payée sans accord : un RETRY restant devient le verdict final de la politique.
  if (result.verdict === "RETRY") {
    const r = result.artworkReview;
    const d = r ? gateArtwork(r, t, expected, POLICIES.logo_artwork.maxRetries) : decide("logo_artwork", { checker: "ai", score: null, error: result.reason }, { attempt: POLICIES.logo_artwork.maxRetries });
    const verdict = d.verdict === "RETRY" ? "REJECTED" : d.verdict;
    result = { ...result, verdict, reason: verdict === "FINAL" ? d.reason : `${d.reason} ; ${L("aucune nouvelle image sans votre accord", "no new image without your agreement")}` };
  }
  return result;
}

const specHash = (c: Candidate) => crypto.createHash("sha256").update(JSON.stringify({ ...c.spec, custom: c.spec.custom ? JSON.stringify(c.spec.custom) : null })).digest("hex").slice(0, 16);
const needsSymbol = (t: Territory) => (t.markType === "symbol_wordmark" || t.markType === "abstract_mark" || (t.markType === "emblem" && !!t.symbolIdea));

/**
 * Symbole d'un territoire :
 *  1. CONCEPT graphique par le modèle d'images choisi pour l'usage « Logos » (Administration › Images & Vidéos) ;
 *  2. vectorisation automatique du concept, nettoyée et testée en petite taille ;
 *  3. sinon FINALISATION vectorielle du concept par la tâche « logo_symbol » (le concept lui est montré) ;
 *  4. sans modèle d'images utilisable : symbole conçu en vectoriel par la tâche « logo_symbol » — écrit dans les notes.
 * Une image n'est jamais livrée telle quelle ; à défaut de symbole propre, le territoire reste sans symbole.
 */
async function territorySymbol(ctx: JobContext, ai: LogoV2Ai | null, t: Territory, brief: BrandBrief, notes: string[], feedback?: string, attempt = 0): Promise<SymbolInput> {
  if (!ai || !needsSymbol(t)) return null;
  const accent = brief.palette[t.colorRole.accent];
  let concept: Buffer | null = null;
  const route = ai.conceptRoute?.() ?? null;
  if (route && "unavailable" in route) notes.push(`${t.name} : aucun modèle d'images utilisable pour les logos (${route.unavailable}) — symbole conçu en vectoriel par l'IA de texte`);
  else if (t.symbolIdea) {
    try {
      const img = await withCandidate(`logo-v2:${t.id}`, attempt, () => ctx.step(`v2:${t.id}:concept:${attempt}`, async () => (await ai.exploreSymbol(t, brief, feedback))?.toString("base64") ?? null));
      concept = img ? Buffer.from(img, "base64") : null;
      if (!concept) notes.push(`${t.name} : aucun concept d'image produit — symbole conçu en vectoriel par l'IA de texte`);
    } catch (e) {
      if (e instanceof JobCancelled || e instanceof JobPaused || e instanceof CostCapReached) throw e;
      notes.push(`${t.name} : concept d'image indisponible (${(e as Error).message.slice(0, 160)}) — symbole conçu en vectoriel par l'IA de texte`);
    }
    if (concept) {
      const used = route ? ` (${route.provider}:${route.model})` : "";
      const tr = await traceSymbol(concept);
      if (tr.ok) {
        const c2 = cleanSymbol(tr.svg, accent);
        if (c2.ok) {
          notes.push(`${t.name} : concept du modèle d'images${used}, vectorisé`);
          return { symbol: c2.symbol, source: "ai_image_traced" };
        }
        notes.push(`${t.name} : concept${used} vectorisé mais refusé (${c2.reason}) — finalisation vectorielle`);
      } else notes.push(`${t.name} : concept${used} non vectorisable automatiquement (${tr.reason}) — finalisation vectorielle`);
    }
  }
  const drawn = await withCandidate(`logo-v2:${t.id}`, attempt, () => ctx.step(`v2:${t.id}:symbol:${attempt}${concept ? ":c" : ""}`, () => ai.drawSymbol(t, brief, feedback, concept)));
  const clean = cleanSymbol(drawn.svg, accent);
  if (clean.ok) return { symbol: clean.symbol, source: concept ? "ai_image_finalized" : "ai_svg" };
  notes.push(`${t.name} : symbole SVG refusé (${clean.reason})`);
  return null;
}

/**
 * Reprise CIBLÉE : la partie désignée par le contrôle est retravaillée, le reste est gardé. Renvoie null quand rien
 * de pertinent ne peut changer (on ne relance pas un contrôle sur la même proposition).
 */
async function targetedChange(
  ctx: JobContext,
  ai: LogoV2Ai | null,
  t: Territory,
  brief: BrandBrief,
  cur: Candidate,
  state: { fonts: string[]; fontIndex: number; symbol: SymbolInput },
  review: LogoReview | null,
  codes: string[],
  notes: string[],
): Promise<Candidate | null> {
  const target = codes.includes("name_mismatch") || codes.includes("text_unreadable") ? "typography" : codes.includes("cliche") ? "symbol" : (review?.fix.target ?? "none");
  const next = cur.attempt + 1;
  const base = { attempt: next, symbol: state.symbol };
  if (target === "typography" || (target === "none" && codes.includes("weak_typography"))) {
    if (state.fontIndex + 1 < state.fonts.length) {
      state.fontIndex++;
      const family = state.fonts[state.fontIndex];
      return buildCandidate(t, brief, { ...base, family, layout: cur.spec.layout, change: `typographie : ${cur.spec.family} → ${family}${review?.fix.instruction ? ` (${review.fix.instruction})` : ""}` });
    }
    const weight = cur.spec.weight >= 700 ? 400 : 800;
    return buildCandidate(t, brief, { ...base, family: cur.spec.family, weight, layout: cur.spec.layout, change: `graisse : ${cur.spec.weight} → ${weight}` });
  }
  if (target === "symbol" && ai && needsSymbol(t)) {
    const feedback = [review?.fix.instruction, ...(review?.issues ?? [])].filter(Boolean).join(" ; ") || codes.join(", ");
    const sym = await territorySymbol(ctx, ai, t, brief, notes, feedback, next);
    if (!sym) return null;
    state.symbol = sym;
    return buildCandidate(t, brief, { ...base, symbol: sym, family: cur.spec.family, layout: cur.spec.layout, change: `symbole redessiné (${feedback.slice(0, 120)})` });
  }
  if (target === "composition" && cur.spec.custom) {
    const layout = cur.spec.layout === "lockup" ? "vertical" : "lockup";
    return buildCandidate(t, brief, { ...base, family: cur.spec.family, layout, change: `composition : ${cur.spec.layout} → ${layout}` });
  }
  if (target === "spacing") {
    const tracking = cur.spec.tracking >= 0.1 ? 0.03 : cur.spec.tracking + 0.08;
    return buildCandidate(t, brief, { ...base, family: cur.spec.family, layout: cur.spec.layout, tracking, change: `interlettrage : ${cur.spec.tracking} → ${tracking}` });
  }
  if (target === "color") {
    const swapped: Territory = { ...t, colorRole: { ...t.colorRole, accent: t.colorRole.ink } };
    return buildCandidate(swapped, brief, { ...base, family: cur.spec.family, layout: cur.spec.layout, change: "couleur : accent ramené à l'encre (une couleur)" });
  }
  return null;
}

/**
 * Logo complet d'un territoire, avec le RELAIS DE QUALITÉ (règle du propriétaire) : le modèle principal (Qwen-Image)
 * dessine ; si le contrôle juge le rendu insuffisant (ou si l'image n'a pas pu être dessinée), le modèle d'OpenAI
 * redessine le même logo, avec la critique du contrôle. Renvoie les essais, le meilleur en premier (FINAL d'abord,
 * puis la meilleure note) ; l'autre reste parmi les essais écartés (image gardée, jamais perdue).
 */
async function artworkWithRelay(ctx: JobContext, ai: LogoV2Ai, t: Territory, brief: BrandBrief, notes: string[], art: { provider: string }, live?: LiveTracker, o: { feedback?: string; keyTag?: string } = {}): Promise<ProposalResult[]> {
  const first = await developArtwork(ctx, ai, t, brief, notes, { provider: art.provider, live, feedback: o.feedback, keyTag: o.keyTag });
  if (first?.verdict === "FINAL") return [first];
  const route = ai.relayRoute?.();
  if (!route || !ai.drawArtworkRelay || "unavailable" in route) {
    if (route && "unavailable" in route) notes.push(`${t.name} : ${route.unavailable} — logo du modèle principal gardé`);
    return first ? [first] : [];
  }
  if (art.provider === `${route.provider}:${route.model}`) return first ? [first] : [];
  const rv = first?.artworkReview;
  const feedback = [rv?.fix?.target !== "none" ? rv?.fix?.instruction : "", ...(rv?.issues ?? []).slice(0, 4)].filter(Boolean).join(" ; ");
  ctx.progress(ctx.job.progress ?? 0.5, L(`Relais OpenAI pour « ${t.name} »`, `OpenAI relay for "${t.name}"`));
  notes.push(`${t.name} : ${first ? `logo du modèle principal écarté par le contrôle (${first.score ?? "?"}/10)` : "logo du modèle principal non dessiné"} — relais ${route.provider}:${route.model}`);
  live?.dir(t.id, { status: "drawing", progress: undefined });
  let second: ProposalResult | null = null;
  try {
    second = await developArtwork(ctx, ai, t, brief, notes, { provider: `${route.provider}:${route.model}`, live, relay: true, keyTag: `${o.keyTag ?? ""}:relais`, feedback: [o.feedback, feedback].filter(Boolean).join(". ") || undefined });
  } catch (e) {
    if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
    if (!(e instanceof CostCapReached)) throw e;
    notes.push(`${t.name} : relais non fait (${e.message})`);
  }
  const all = [first, second].filter((x): x is ProposalResult => !!x);
  // Les deux essais d'un même territoire sont enregistrés séparément (identifiant distinct pour le relais).
  if (second) second.territory = { ...second.territory, id: `${t.id}-relais` };
  return all.sort((a, b) => (b.verdict === "FINAL" ? 1 : 0) - (a.verdict === "FINAL" ? 1 : 0) || (b.score ?? -1) - (a.score ?? -1));
}

/** Construit, contrôle et reprend (de façon ciblée) un territoire ; abandonne une direction faible. */
async function developTerritory(ctx: JobContext, ai: LogoV2Ai | null, t: Territory, brief: BrandBrief, notes: string[], art: { provider: string } | null, live?: LiveTracker): Promise<ProposalResult[]> {
  if (ai && art) return artworkWithRelay(ctx, ai, t, brief, notes, art, live);
  const built = await developBuilt(ctx, ai, t, brief, notes);
  return built ? [built] : [];
}

/** Logo construit avec de vraies polices (sans modèle d'images capable d'écrire), contrôlé et repris de façon ciblée. */
async function developBuilt(ctx: JobContext, ai: LogoV2Ai | null, t: Territory, brief: BrandBrief, notes: string[]): Promise<ProposalResult | null> {
  const fonts = fontsFor(t, brief);
  if (!fonts.length) {
    notes.push(`${t.name} : aucune police du style ${t.typography.style} n'écrit exactement « ${brief.name} » — territoire écarté`);
    return null;
  }
  const state = { fonts, fontIndex: 0, symbol: await territorySymbol(ctx, ai, t, brief, notes) };
  let cand: Candidate | null = buildCandidate(t, brief, { family: fonts[0], attempt: 0, symbol: state.symbol });
  const seen = new Set<string>();
  let best: ProposalResult | null = null;
  let previousCheckId: string | null = null;
  const max = POLICIES.logo_v2.maxRetries;
  while (cand && cand.attempt <= max) {
    const h = specHash(cand);
    if (seen.has(h)) break; // aucun contrôle répété sans changement
    seen.add(h);
    const board = await reviewBoard(cand.spec);
    const c = cand;
    const review = ai ? await withCandidate(`logo-v2:${t.id}`, c.attempt, () => ctx.step(`v2:${t.id}:review:${c.attempt}`, () => ai.review(board, t, brief, expectedText(c.spec)))) : null;
    const d = gateCandidate(c, t, brief, review, c.attempt);
    const checkId = saveCheck(d, { userId: loadProject(brief.projectId).userId, projectId: brief.projectId, jobId: ctx.job.id, candidateId: `logo-v2:${t.id}`, previousCheckId });
    previousCheckId = checkId;
    const result: ProposalResult = { territory: t, candidate: c, verdict: d.verdict, score: d.score, reason: d.reason, codes: [...d.fatalCodes, ...d.blockingCodes, ...d.weakCriteria.map((k) => `weak_${k}`)], attempts: c.attempt + 1, checkId };
    if (!best || (result.score ?? -1) > (best.score ?? -1) || result.verdict === "FINAL") best = result;
    if (d.verdict !== "RETRY") break; // FINAL, PROVISIONAL ou REJECTED (direction abandonnée : aucune génération brûlée)
    cand = await targetedChange(ctx, ai, t, brief, c, state, review, result.codes, notes);
  }
  return best;
}

/**
 * Plafond d'une série : le devis (logoSeriesQuote) — ce que la tâche a déjà dépensé avant (autres étapes d'un plan)
 * n'est pas compté contre lui ; un plafond plus strict déjà posé (devis accepté du Pilote, benchmark) est conservé.
 */
function withSeriesCap<T>(ctx: JobContext, quoteMicro: number, capMicro: number | undefined, fn: () => Promise<T>): Promise<T> {
  const before = one<{ c: number }>("SELECT COALESCE(SUM(cost), 0) c FROM ai_calls WHERE job_id = ?", ctx.job.id)?.c ?? 0;
  const own = before + (capMicro ?? quoteMicro);
  const cur = currentTrace();
  return withTrace({ jobId: ctx.job.id, costCapMicro: cur.costCapMicro != null ? Math.min(cur.costCapMicro, own) : own }, fn);
}

/** Série complète de propositions pour un projet (tâche de fond « brand.logo.v2 »), dans la limite de son devis. */
export async function runLogoEngineV2(ctx: JobContext, projectId: string, opts: EngineOptions = {}): Promise<EngineRun> {
  if(opts.ai===undefined)await (await import('./native-consent')).assertGuidedLogoAuthorization(ctx,projectId);
  if(opts.acceptedTerritories){const p=loadProject(projectId);acceptedDirections(opts.acceptedTerritories,brandDiscovery({...p,brand:directionNamingBrand(projectId)},{style:opts.style,instructions:opts.instructions}));}
  if (opts.ai === undefined || opts.completeSeries) {
    const { stateOf, assertFresh } = await import("../preparation/engine");
    const preparation = stateOf(projectId);
    if (preparation?.stages.brand) assertFresh(projectId, preparation, "brand");
  }
  const receipt = ctx.checkpoint["logo:uncertain"] as { reservationIds?: string[] } | undefined;
  const reconciled = !!receipt?.reservationIds?.length && receipt.reservationIds.every(rid => one<{ status: string }>("SELECT status FROM ai_reservations WHERE id=? AND project_id=?", rid, projectId)?.status === "reconciled");
  if ((receipt && !reconciled) || one("SELECT id FROM ai_reservations WHERE project_id=? AND status='uncertain' AND job_id IN (SELECT id FROM jobs WHERE project_id=? AND (type LIKE 'brand.logo%' OR (type='project.prepare' AND json_extract(payload,'$.action')='logo'))) LIMIT 1", projectId, projectId)) throw new UserFacingError(L("Impossible de savoir si un logo a été créé (résultat incertain). Rien d'autre n'est lancé tant que ce n'est pas vérifié.", "We can't tell whether a logo was created (uncertain result). Nothing else is started until it's checked."));
  if (opts.ai === undefined && !mediaRouteFor("logo", { text: true })) throw new UserFacingError(imageUnavailableReason("logo") || "Dessin du logo en attente.");
  let quote: ReturnType<typeof logoSeriesQuote>;
  try {
    quote = logoSeriesQuote({ allowLocal: opts.ai !== undefined });
  } catch (e) {
    // Devis impossible (tarif manquant…) : écrit comme échec de la série, avec sa raison.
    liveTracker(projectId, ctx.job.id).set({ stage: "failed", error: (e as Error).message.slice(0, 500) });
    throw e;
  }
  if (opts.ai === undefined || opts.completeSeries) {
    const p = loadProject(projectId);
    assertAiAllowed(p.userId, projectId);
    assertCanSpend(p.userId, opts.capMicro ?? quote.maxMicro, projectId);
    if (opts.ai === undefined && !llmConfigured()) throw new UserFacingError(L("La création de logos n'est pas disponible pour l'instant. Rien n'a été utilisé sur votre forfait.", "Logo creation isn't available right now. Nothing was used on your plan."));
    if (opts.ai === undefined && quote.mode !== "artwork") throw new UserFacingError("Dessin du logo en attente : aucun logo local de remplacement.");
    reserveDirectionSeries(projectId, ctx.job.id, { renew: opts.renew ?? ctx.payload.renew, correction: opts.correction ?? ctx.payload.correction, ...("expectedSeriesId" in opts ? { expectedId: opts.expectedSeriesId } : "expectedSeriesId" in ctx.payload ? { expectedId: ctx.payload.expectedSeriesId } : {}) });
  }
  return withSeriesCap(ctx, quote.maxMicro, opts.capMicro, () => seriesRun(ctx, projectId, opts));
}

async function seriesRun(ctx: JobContext, projectId: string, opts: EngineOptions): Promise<EngineRun> {
  const live = liveTracker(projectId, ctx.job.id);
  try {
    return await seriesSteps(ctx, projectId, opts, live);
  } catch (e) {
    // Pause et annulation : la tâche reprendra ou s'arrête à la demande du client (pas une erreur).
    if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
    if (uncertain(e)) ctx.save("logo:uncertain", { at: Date.now(), reason: (e as Error).message.slice(0, 400), reservationIds: all<{ id: string }>("SELECT id FROM ai_reservations WHERE project_id=? AND job_id=? AND status='uncertain'", projectId, ctx.job.id).map(r => r.id) });
    // Toute autre interruption est ÉCRITE (étape « échec » et raison) avant de remonter : jamais une barre qui disparaît.
    live.set({ stage: "failed", error: (e as Error).message.slice(0, 500) });
    for (const d of live.state.directions) if (d.status === "waiting" || d.status === "drawing" || d.status === "checking") live.dir(d.id, { status: "failed", reason: "série interrompue" });
    throw e;
  }
}

async function seriesSteps(ctx: JobContext, projectId: string, opts: EngineOptions, live: LiveTracker): Promise<EngineRun> {
  const loaded = loadProject(projectId);
  const p = opts.ai === undefined || opts.completeSeries ? { ...loaded, brand: directionNamingBrand(projectId) } : loaded;
  const brief = brandDiscovery(p, { style: opts.style, instructions:opts.instructions });
  const ai = opts.ai !== undefined ? opts.ai : llmConfigured() ? realLogoV2Ai(ctx, { userId: p.userId, projectId }) : null;
  const notes: string[] = [];
  // Logo complet par le modèle d'images quand il sait écrire le nom (3 créations) ; sinon construction avec de vraies
  // polices (4 directions).
  let art: { provider: string } | null = null;
  if (ai?.artworkRoute && ai.drawArtwork && ai.reviewArtwork) {
    const r = ai.artworkRoute();
    if ("unavailable" in r) notes.push(`logo complet par l'IA d'images indisponible (${r.unavailable}) — logos construits avec de vraies polices`);
    else art = { provider: `${r.provider}:${r.model}` };
  }
  const strict = opts.ai === undefined || !!opts.completeSeries;
  if (strict && (!ai || !art)) throw new UserFacingError("Directions IA en attente : texte/vision ou dessin du modèle demandé indisponible. Aucun remplacement local.");
  const series = strict ? currentSeries(projectId) : null;
  const n = strict ? 3 : opts.territories ?? (art ? ARTWORK_SERIES : BUILT_SERIES);
  live.set({ stage: "prepare", art: art?.provider ?? null });
  let aiState: EngineRun["ai"] = ai ? "used" : "off";
  let stoppedByCostCap = false;
  // 1. Territoires (un seul appel) — concept AVANT toute image.
  ctx.progress(0.1, L("Territoires créatifs", "Creative territories"));
  let drafts: (TerritoryDraft & { source?: Territory["source"] })[] | null = null;
  if (ai && !series?.territories.length) {
    try {
      drafts = await ctx.step("v2:territories", () => opts.acceptedTerritories?Promise.resolve(acceptedDirections(opts.acceptedTerritories,brief)):ai.territories(brief, strict ? 3 : n + 2, [...(opts.avoid ?? []), ...(strict ? directionSeries(projectId).filter(s => s.id !== series?.id).flatMap(s => s.directions.map(d => `${d.label} : ${d.concept}`)) : [])]));
    } catch (e) {
      if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
      if (e instanceof CostCapReached) stoppedByCostCap = true;
      notes.push(`territoires IA indisponibles : ${(e as Error).message}`);
      aiState = "unavailable";
      // Logos par l'IA d'images prévus (devis accepté) : jamais remplacés en silence par des logos construits.
      // La série s'arrête avant toute image, avec la vraie raison.
      if (art && !stoppedByCostCap) {
        const why = (e as Error).message.slice(0, 300);
        throw new UserFacingError(L(`Directions de logo impossibles : ${why} Aucune image n'a été demandée ; seules les dépenses déjà tracées sont dues.`, `Logo directions failed: ${why} No image was requested; only the spending already traced is due.`));
      }
    }
  }
  const sel = series?.territories.length ? { kept: series.territories, rejected: [] } : selectTerritories(drafts ?? localTerritories(brief).map((d) => ({ ...d, source: "local" as const })), brief, n);
  // Pas assez de territoires distincts : la version du studio complète, toujours avec la règle de diversité.
  if (!strict && sel.kept.length < 2 && drafts) {
    for (const d of localTerritories(brief)) {
      const t: Territory = { ...d, id: `t${sel.kept.length + 1}`, source: "local", symbolIdea: d.symbolIdea ?? null };
      if (sel.kept.length < n && sel.kept.every((k) => territoryDistance(k, t) >= MIN_DISTANCE)) sel.kept.push(t);
    }
  }
  if (series) {
    if (sel.kept.length !== 3 || sel.kept.some(t => !DirectionIdentitySchema.safeParse(t.identity).success)) throw new UserFacingError("Série incomplète : trois directions complètes et distinctes sont nécessaires avant le dessin. Aucun remplissage local.");
    const identityIssues = directionSetIssues(sel.kept);
    if (identityIssues.length) throw new UserFacingError(`Identités à revoir avant tout dessin : ${identityIssues.join(" ")} Vos propositions et votre identité active restent conservées.`);
    const paletteIssues = directionSeriesPaletteIssues(sel.kept.map(t => t.identity!));
    if (paletteIssues.length) throw new UserFacingError(`Palettes à revoir avant tout dessin : ${paletteIssues.join(" ")} Aucun dessin conservé n'est supprimé ; aucune recoloration automatique.`);
    if (!series.territories.length) updateDirectionSeries(projectId, series.id, s => { s.territories = sel.kept; });
  }
  // 2. Construction, contrôle, reprises ciblées — territoire par territoire.
  live.directions(sel.kept.map((t) => ({ id: t.id, name: t.name, style: t.style ?? null })));
  live.set({ stage: "images" });
  const results: ProposalResult[] = [];
  for (const [i, t] of sel.kept.entries()) {
    const kept = series?.directions.find(d => d.id === t.id);
    if (kept) {
      live.dir(t.id, { status: "done", verdict: "FINAL", assetId: kept.logoId, reason: "Direction contrôlée réutilisée, aucun nouveau dessin.", progress: { phase: "saved" } });
      continue; // Réparation : aucun dessin déjà accepté repayé.
    }

    if (stoppedByCostCap) {
      live.dir(t.id, { status: "failed", reason: "non faite : plafond de dépense atteint" });
      continue;
    }
    const useArt = t.source !== "local" && !!art;
    ctx.progress(0.2 + (0.6 * i) / Math.max(1, sel.kept.length), useArt ? L(`Image de « ${t.name} » (IA d'images)`, `Image for "${t.name}" (image AI)`) : L(`Direction « ${t.name} »`, `Direction "${t.name}"`));
    live.dir(t.id, { status: "drawing" });
    try {
      const perDirectionBrief=directionBrief(brief,t,sel.kept,!!opts.acceptedTerritories);
      const rs = await developTerritory(ctx, t.source === "local" ? null : ai, t, perDirectionBrief, notes, t.source === "local" ? null : art, live);
      const r = rs[0];
      if (r) {
        // Le meilleur essai du territoire est sa proposition ; un essai moins bon (relais) reste parmi les écartés.
        for (const x of rs.slice(1)) if (x.verdict === "FINAL" || x.verdict === "PROVISIONAL") Object.assign(x, { verdict: "REJECTED", reason: `${x.reason} — un autre essai de la même direction a été retenu` });
        results.push(...rs);
        live.dir(t.id, { status: "done", verdict: r.verdict, score: r.score, reason: r.reason });
        if (series) {
          const h = r.candidate.artwork?.hash;
          const previousHashes = all<{ h: string }>("SELECT json_extract(meta,'$.artwork.hash') h FROM assets WHERE project_id=? AND role='logo-v2' AND deleted_at IS NULL AND status!='rejected' AND json_extract(meta,'$.gate.verdict')='FINAL'", projectId).map(x => x.h).filter(Boolean);
          if (h && previousHashes.some(prior => hashDistance(prior, h) <= SAME_LOGO_BITS)) {
            Object.assign(r, { verdict: "REJECTED", codes: [...r.codes, "duplicate"], reason: "Copie quasi identique d’une direction déjà conservée : pas une création distincte." });
            live.dir(t.id, { verdict: "REJECTED", reason: r.reason });
          }
          // Chaque réponse est enregistrée AVANT la prochaine génération : une
          // interruption ultérieure ne fait pas perdre ni racheter les bons dessins.
          for (const [j, result] of rs.entries()) result.assetId = await ctx.step(`v2:save:${t.id}:${j}`, () => saveProposal(ctx, p.userId, projectId, result));
          if (r.verdict === "FINAL" && r.assetId && t.identity) {
            const direction = { id: t.id, logoId: r.assetId, label: t.name, concept: t.concept, identity: t.identity, territory: t, version: 1 };
            const previewId = await ctx.step(`direction-preview:${t.id}`, () => saveDirectionPreview(projectId, p.userId, series.name, direction));
            updateDirectionSeries(projectId, series.id, s => { if (!s.directions.some(d => d.id === direction.id)) s.directions.push({ ...direction, previewId }); });
          }
        }
      } else if (live.state.directions.find((d) => d.id === t.id)?.status !== "failed") live.dir(t.id, { status: "failed", reason: notes.filter((x) => x.startsWith(`${t.name} :`)).at(-1)?.slice(t.name.length + 3) ?? "aucune proposition construite" });
    } catch (e) {
      if (e instanceof CostCapReached) {
        stoppedByCostCap = true;
        notes.push((e as Error).message);
        live.dir(t.id, { status: "failed", reason: `plafond de dépense atteint : ${(e as Error).message}` });
        continue;
      }
      throw e;
    }
  }
  const priorHashes = strict ? all<{ h: string }>("SELECT json_extract(meta,'$.artwork.hash') h FROM assets WHERE project_id=? AND role='logo-v2' AND deleted_at IS NULL AND status!='rejected' AND json_extract(meta,'$.gate.verdict')='FINAL' AND json_extract(meta,'$.run')!=?", projectId, ctx.job.id).map(r => r.h).filter(Boolean) : [];
  // Copies : une image quasi identique à une autre de la série n'est jamais présentée comme une création distincte.
  for (const [i, r] of results.entries()) {
    if (series) continue; // Contrôle fait avant la sauvegarde progressive de chaque direction.
    const h = r.candidate.artwork?.hash;
    const twin = h ? results.slice(0, i).find((o) => o.candidate.artwork?.hash && hashDistance(o.candidate.artwork.hash, h) <= SAME_LOGO_BITS) : null;
    if (!twin && !(h && priorHashes.some(prior => hashDistance(prior, h) <= SAME_LOGO_BITS))) continue;
    Object.assign(r, { verdict: "REJECTED", codes: [...r.codes, "duplicate"], reason: `copie quasi identique de « ${twin?.territory.name ?? "direction déjà conservée"} » : pas une création distincte` });
    live.dir(r.territory.id, { status: "done", verdict: "REJECTED", score: r.score, reason: r.reason });
  }
  // JAMAIS AUCUNE DIRECTION (règle du propriétaire) : sans proposition validée, le MEILLEUR logo obtenu est présenté
  // (clairement signalé comme non validé, avec sa note) ; sans aucune image présentable (fournisseurs en panne, nom
  // faux partout…), des versions du studio sont construites avec de vraies polices (gratuit) — jamais un écran vide.
  let bestFallback: string | null = null;
  if (!strict && !results.some((r) => r.verdict === "FINAL" || r.verdict === "PROVISIONAL")) {
    const pickable = results.filter((r) => r.candidate.artwork && !r.codes.some((c) => ARTWORK_NEVER.includes(c))).sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
    if (pickable[0]) {
      bestFallback = pickable[0].territory.id;
      notes.push(`aucun logo validé par le contrôle : meilleur logo obtenu présenté (« ${pickable[0].territory.name} », ${pickable[0].score ?? "?"}/10), signalé comme non validé`);
    } else {
      notes.push("aucun logo dessiné présentable : versions du studio construites avec de vraies polices (gratuit)");
      for (const d of localTerritories(brief).slice(0, 2)) {
        const lt: Territory = { ...d, id: `s${results.length + 1}`, source: "local", symbolIdea: d.symbolIdea ?? null };
        const b = await developBuilt(ctx, null, lt, brief, notes).catch(() => null);
        if (b) results.push(b);
      }
    }
  }
  // 3. Enregistrement : propositions FINALES, versions du studio, essais écartés (image gardée) et échecs.
  ctx.progress(0.9, L("Enregistrement des propositions", "Saving the proposals"));
  live.set({ stage: "save" });
  const shown = results.filter((r) => r.verdict === "FINAL");
  const studio = results.filter((r) => r.verdict === "PROVISIONAL");
  const discarded = results.filter((r) => r.verdict !== "FINAL" && r.verdict !== "PROVISIONAL");
  const ids = await ctx.step("v2:save", async () => {
    const out: Record<string, string> = {};
    for (const r of results) out[r.territory.id] = r.assetId ?? await saveProposal(ctx, p.userId, projectId, r);
    return out;
  });
  for (const r of results) {
    r.assetId = ids[r.territory.id];
    live.dir(r.territory.id, { assetId: r.assetId });
  }
  const failures = live.state.directions.filter((d) => d.status === "failed").map((d) => ({ id: d.id, name: d.name, style: d.style, reason: d.reason ?? "" }));
  const best = bestFallback ? (ids[bestFallback] ?? null) : null;
  const run: EngineRun = { runId: ctx.job.id, territories: sel.kept, shown, studio, discarded, territoryRejections: sel.rejected, ai: aiState, stoppedByCostCap, notes, best };
  remember(projectId, { kind: "artifact", key: "logo_v2_run", value: JSON.stringify({ runId: run.runId, at: Date.now(), style: brief.style, territories: run.territories.map((t) => ({ id: t.id, name: t.name, markType: t.markType, style: t.style, source: t.source })), shown: shown.map((r) => r.assetId), studio: studio.map((r) => r.assetId), discarded: discarded.map((r) => r.assetId), rejected: sel.rejected, failures, ai: aiState, art: art?.provider ?? null, stoppedByCostCap, best, notes: notes.slice(0, 20) }), source: ai ? "ai" : "local" });
  if (series) {
    for (const r of shown) if (r.assetId && r.territory.identity) {
      const territory = sel.kept.find(t => r.territory.id === t.id || r.territory.id === `${t.id}-relais`)!;
      const direction = { id: territory.id, logoId: r.assetId, label: territory.name, concept: territory.concept, identity: territory.identity!, territory, version: 1 };
      const previewId = await ctx.step(`direction-preview:${direction.id}`, () => saveDirectionPreview(projectId, p.userId, series.name, direction));
      updateDirectionSeries(projectId, series.id, s => { if (!s.directions.some(d => d.id === direction.id)) s.directions.push({ ...direction, previewId }); });
    }
  }
  const completed = !series || currentSeries(projectId)?.status === "complete";
  live.set({ stage: completed ? "done" : "failed", ...(!completed ? { error: "Série partielle : seules les directions contrôlées sont conservées. Reprise ciblée nécessaire." } : {}) });
  return run;
}

/**
 * Enregistre une proposition : logo complet → l'image de l'IA (fond retiré, dessin intact), et à part le fichier
 * ORIGINAL reçu du fournisseur, tel quel ; logo construit → rendu PNG de sa construction. Les essais écartés gardent aussi
 * leur image (diagnostic, jamais perdue).
 */
export async function saveProposal(ctx: JobContext, userId: string, projectId: string, r: ProposalResult, extraMeta: Record<string, unknown> = {}): Promise<string> {
  const art = r.candidate.artwork;
  const png = art ? art.png : await logoPng(r.candidate.spec, 900);
  const role = r.verdict === "FINAL" ? "logo-v2" : r.verdict === "PROVISIONAL" ? "logo-v2-studio" : "logo-v2-trial";
  const rv = r.artworkReview;
  const a = await saveAsset({
    projectId,
    userId,
    data: png,
    name: C(`logo-v2-${r.territory.id}.png`, `logo-v2-${r.territory.id}.png`),
    mime: "image/png",
    // FINAL : proposition ; PROVISIONAL (version du studio, sans relecture IA) : proposée à part, jamais comme finale ;
    // le reste : essai écarté (diagnostic, image gardée).
    role,
    folderKey: "brand.logos",
    origin: "generated",
    status: r.verdict === "FINAL" || r.verdict === "PROVISIONAL" ? "review" : "rejected",
    meta: {
      engine: "logo-v2",
      run: ctx.job.id,
      territory: r.territory,
      spec: r.candidate.spec,
      change: r.candidate.change,
      symbolSource: r.candidate.symbolSource,
      ...(art ? { artwork: { expected: art.expected, textBox: art.textBox, textCorrected: art.textCorrected, provider: art.provider, costMicro: art.costMicro ?? null, hash: art.hash ?? null, fix: rv?.fix && rv.fix.target !== "none" && rv.fix.instruction ? rv.fix : null, aiGenerated: true, needsSimplifiedMark: rv?.needsSimplifiedMark ?? true, criteria: rv?.criteria ?? null, issues: rv?.issues ?? [] } } : {}),
      gate: { verdict: r.verdict, score: r.score, reason: r.reason, codes: r.codes, attempts: r.attempts, checkId: r.checkId },
      ...extraMeta,
    },
  });
  if (art?.originalPng) {
    await saveAsset({ projectId, userId, data: art.originalPng, name: C(`logo-v2-${r.territory.id}-original.png`, `logo-v2-${r.territory.id}-original.png`), mime: "image/png", role: "logo-v2-original", folderKey: "brand.logos", origin: "generated", status: "review", sourceAssetId: a.id, meta: { engine: "logo-v2", run: ctx.job.id, original: true, note: "fichier reçu du fournisseur, tel quel (avant nettoyage du fond et réécriture éventuelle du nom)" } });
  }
  return a.id;
}

/**
 * NOUVELLE VERSION d'un logo complet, à la demande du client (bouton « Nouvelle version », coût confirmé avant) :
 * une seule image payée pour ce territoire, avec ses remarques éventuelles ; la version précédente reste dans la
 * série (jamais remplacée ni supprimée). Rien n'est relancé automatiquement.
 */
export async function redrawArtwork(ctx: JobContext, projectId: string, assetId: string, opts: { feedback?: string; ai?: LogoV2Ai | null; capMicro?: number } = {}): Promise<{ assetId: string | null; verdict: string | null; notes: string[] }> {
  if(opts.ai===undefined)throw new UserFacingError(L("Regardez le coût d'une nouvelle version et confirmez-le avant de lancer. Rien n'a été lancé.", "Look at the cost of a new version and confirm it before starting. Nothing was started."));
  const p = loadProject(projectId);
  const { getAsset } = await import("../library");
  const { json } = await import("../db");
  const src = getAsset(assetId);
  const meta = src && src.project_id === projectId ? json<any>(src.meta as any, {}) : null;
  if (!meta?.artwork || !meta.territory) throw new UserFacingError(L("Logo complet introuvable.", "Full logo not found."));
  if (directionSeries(projectId).some(s => s.requestKeys.includes(meta.run))) throw new UserFacingError("Utilisez la reprise des seules directions manquantes ou le renouvellement de série. Un dessin isolé ne remplace pas une direction complète.");
  const ai = opts.ai !== undefined ? opts.ai : llmConfigured() ? realLogoV2Ai(ctx, { userId: p.userId, projectId }) : null;
  const route = ai?.artworkRoute?.();
  if (!ai?.drawArtwork || !ai.reviewArtwork || !route || "unavailable" in route) throw new UserFacingError(L(`Nouvelle version impossible : ${route && "unavailable" in route ? route.unavailable : "la création d'images n'est pas disponible"}.`, `New version not possible: ${route && "unavailable" in route ? route.unavailable : "image creation isn't available"}.`));
  const brief = brandDiscovery(p);
  const t: Territory = { ...meta.territory, style: meta.territory.style ?? defaultStyle(meta.territory), descriptor: meta.territory.descriptor ?? null };
  const notes: string[] = [];
  ctx.progress(0.2, L(`Nouvelle version de « ${t.name} »`, `New version of "${t.name}"`));
  // Nouvelle version : les remarques du client ET la critique du contrôle sur la version précédente (défauts, correction
  // proposée) — pour corriger réellement le concept au lieu de refaire presque la même image.
  const critique = [meta.artwork.fix?.instruction ? `correction — ${meta.artwork.fix.instruction}` : "", (meta.artwork.issues ?? []).length ? `défauts de la version précédente à corriger — ${(meta.artwork.issues as string[]).slice(0, 4).join("; ")}` : ""].filter(Boolean).join(". ");
  const feedback = [opts.feedback?.trim(), critique].filter(Boolean).join(". ") || "a genuinely new interpretation of the same direction";
  const quote = logoRedrawQuote();
  let rs: ProposalResult[];
  try {
    // Relais de qualité aussi pour une nouvelle version : si le contrôle l'écarte, OpenAI la redessine.
    rs = await withSeriesCap(ctx, quote?.maxMicro ?? 0, opts.capMicro, () => artworkWithRelay(ctx, ai, t, brief, notes, { provider: `${route.provider}:${route.model}` }, undefined, { feedback, keyTag: `:v${ctx.job.id.slice(0, 8)}` }));
  } catch (e) {
    if (!(e instanceof CostCapReached)) throw e;
    notes.push(e.message);
    return { assetId: null, verdict: null, notes };
  }
  const r = rs[0];
  if (!r) return { assetId: null, verdict: null, notes };
  for (const x of rs.slice(1)) if (x.verdict === "FINAL") Object.assign(x, { verdict: "REJECTED", reason: `${x.reason} — un autre essai a été retenu` });
  const ids = await ctx.step("v2:redraw:save", async () => {
    const out: string[] = [];
    for (const x of rs) out.push(await saveProposal(ctx, p.userId, projectId, x, { run: meta.run, previous: assetId }));
    return out;
  });
  return { assetId: ids[0], verdict: r.verdict, notes };
}
