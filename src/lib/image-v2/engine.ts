import { saveAsset,getAsset,assetData } from "../library";
import sharp from "sharp";
/**
 * Image & Search Engine V2 (phase 5A) — moteur central.
 *
 * PROJECT BRAIN → VISUAL INTENT → ART DIRECTION → SEARCH OR GENERATION → QUALITY GATE → SELECTION → ASSET LIBRARY → REUSE
 *
 *  - réutilisation d'abord : une image FINAL faite pour le même brief n'est ni recherchée ni regénérée ;
 *  - recherche dans les banques (gratuite, Pixabay d'abord) avant toute génération payante ;
 *  - image du produit réel : décor vide d'une banque, produit réel posé par le studio (pixels d'origine), relu ;
 *    un décor n'est généré par l'IA qu'à défaut ;
 *  - seuls les meilleurs candidats sont contrôlés ; un candidat déjà refusé pour ce brief n'est ni retéléchargé ni
 *    recontrôlé ;
 *  - génération routée (Router V2), avec reprises CIBLÉES et limitées (jamais deux fois la même consigne) ; un produit
 *    transformé arrête la transformation (la photo d'origine reste la référence) ; une scène hors sujet change de
 *    direction artistique ;
 *  - plafond de dépense réel par tâche (vérifié avant chaque appel payant) ;
 *  - chaque essai laisse une trace : verdict (quality_checks), candidat (image_candidates), coût (ai_calls).
 */
import crypto from "node:crypto";
import { imagePolicy } from "./policy";
import { brainView } from "../brain/facade";
import type { JobContext } from "../jobs";
import { JobCancelled, JobPaused, UserFacingError } from "../jobs";
import { aiActiveFor } from "../ai/access";
import { all, one as sqlOne } from "../db";
import { CostCapReached, currentTrace, withCandidate, withTrace } from "../ai/trace";
import { brainSnapshot } from "../brain/snapshot";
import { gateSave, saveCheck } from "../quality/store";
import type { GateDecision } from "../quality/gate";
import { POLICIES } from "../quality/policies";
import { loadProject, type Project } from "../projects";
import { produitRepere } from "../products/produit-repere";
import { orderReferences } from "../syna-agent/visual-memory";
import { validCutouts } from "../engine/cutouts";
import { EUR } from "../billing";
import { buildBrief, briefHash, generationRequestPrompt, type BriefRequest } from "./brief";
import { loadWordingRules } from "../client-wording";
import { rejectedDirections } from "./direction";
import { frameTo } from "./formats";
import { PRODUCT_KINDS, stagesFor } from "./intent";
import { mentionsPour } from "../atelier/mentions";
import { gateImage, localImageCheck,dHash } from "./quality";
import { candidateKey, searchCandidates, shortlist, type SearchStats, type TypedSearch } from "./search";
import { typedQueries, typedWords } from "../stock/typed-search";
import { emptyBankPhotoDiag, noPhotoMessage, silhouetteBrief, stockFlagsNote, type BankPhotoDiag } from "../media/bank-photo";
import { creditLine } from "./sources";
import { memoOf, projectHashes, rejectedKeys, remember, reusableFor, saveImageV2, usedStockKeys, briefSummary } from "./assets";
import { realImageDeps, type ImageV2Deps } from "./deps";
import type { ArtDirectionId, ImageOutcome, ImageReview, VisualBrief } from "./types";
import {resolveImageBinding,boundReusableImage,type ImageBinding} from './request-binding';
import {L} from '../i18n-server';
import {withQuotedImageRoute} from '../ai/media-providers';

export const IMAGE_V2_VERSION = "5a.1";

export type ImageRequestV2 = BriefRequest & {
  /** Le produit du Catalogue à montrer (clé de `subjectOptions`) ; absent : le produit principal du projet. */
  productKey?: string;
  /** Raccordement versionné ; absent : comportement historique conservé. */
  binding?: ImageBinding;
  /** Un accord peut autoriser moins de reprises que la politique générale, jamais davantage. */
  attemptLimit?: 1 | 2;
  allowDirectionChange?: boolean;
  singleReviewCall?: boolean;
  quotedRoutes?:{image:{provider:string;model:string};review:NonNullable<import('../ai/llm').LlmCall['expectedRoute']>};
  quotedReviewEnvelope?:Pick<import('../ai/llm').LlmCall,'context'|'volatile'|'reference'>;
  reuseAsset?:import('zod').infer<typeof import('./request-binding').ImageAssetPinSchema>;
  reuseOnly?:boolean;
  preserveOriginal?: boolean;
  /** Nombre d'images (série diversifiée) ; 1 par défaut. */
  count?: number;
  /** Génération permise en dernier recours (sinon recherche seule). */
  allowGenerate?: boolean;
  /** Aucune photo de banque (Pixabay…) : image générée seulement (publicités créées par l'IA, choix du propriétaire). */
  noStock?: boolean;
  /** Plafond de dépense RÉEL de la tâche, en euros (vérifié avant chaque appel payant). */
  maxCostEur?: number;
  /** Emplacement du site (meta.slot) et nom de fichier. */
  slot?: string | null;
  themePlacement?:import("../theme/placement-request").ThemePlacement;
  name?: string;
  /** Contrôles payants au plus par image voulue (photos de banque). */
  maxControls?: number;
  /**
   * Recherche demandée par le client dans la banque d'images (« Chercher des photos libres ») : son texte cherché tel
   * quel, recherche élargie, silhouettes acceptées. Sans aucune photo retenue, la tâche dit pourquoi (jamais muette).
   */
  bankSearch?: { typed?: string | null; broad?: boolean; silhouettes?: boolean };
};

export type ImageRunResult = {
  runId: string;
  outcomes: (ImageOutcome & { brief: ReturnType<typeof briefSummary>; artDirection: ArtDirectionId })[];
  search: SearchStats[];
  stats: { reused: number; candidatesSeen: number; controls: number; controlsSkippedByMemo: number; generations: number; retries: number; directionChanges: number };
  stoppedByCostCap: boolean;
  costMicro: number;
  notes: string[];
  /** Recherche du client (bankSearch) : ce qui a été trouvé puis écarté, pour lui dire pourquoi rien n'est retenu. */
  bank?: BankPhotoDiag;
};

/** Plafond par défaut d'une tâche d'images (euros) quand le module n'en donne pas. */
export const DEFAULT_IMAGE_CAP_EUR = 2;

type Plan = { action: "regenerate" | "change_direction" | "abandon" | "stop"; instruction: string | null };

/** Correction ciblée à partir du verdict et de la relecture : jamais une reprise « à l'aveugle ». */
export function targetedCorrection(d: GateDecision, r: ImageReview | null, brief: VisualBrief): Plan {
  const codes = [...d.fatalCodes, ...d.blockingCodes];
  if (brief.productFidelity && (codes.includes("product_altered") || codes.includes("wrong_product")))
    return { action: "abandon", instruction: L("le produit a été déformé : la transformation est abandonnée, votre photo reste la bonne", "the product was altered: the change is dropped, your photo stays the right one") };
  // Produit ressemblant aux détails près : pas de nouvelle génération payante pour un détail (gardée « à vérifier »).
  if (brief.productFidelity && r?.fix.target === "product") return { action: "stop", instruction: null };
  if (codes.includes("off_topic") || r?.fix.target === "direction") return { action: "change_direction", instruction: r?.fix.instruction || "scène hors sujet : changer de direction artistique" };
  if (d.verdict !== "RETRY" || d.action !== "regenerate") return { action: "stop", instruction: null };
  const target = r?.fix.target ?? "none";
  const map: Record<string, string> = {
    lighting: "corriger l'éclairage",
    composition: "ajuster la composition",
    background: "remplacer le fond",
    crop: "recadrer pour le format demandé",
  };
  const instruction = [map[target], r?.fix.instruction, d.feedback].filter(Boolean).join(" — ");
  return instruction ? { action: "regenerate", instruction } : { action: "stop", instruction: null };
}

/** Ce qu'il faut réussir cette fois, dit en positif : nommer un défaut le fait revenir. */
const CETTE_FOIS: Record<string, string> = {
  off_topic: "le sujet demandé se voit en entier, net, au premier plan", brief_mismatch: "la demande du client est suivie à la lettre", bad_crop: "le sujet entier tient dans le cadre, avec de l'air autour", deformed: "chaque objet a une forme nette et réaliste",
  text_in_image: "toutes les surfaces sont lisses et nues", artifacts: "un rendu net et propre jusque dans les détails", low_resolution: "une image nette et détaillée", weak_aesthetics: "une lumière travaillée, des matières riches, un seul point d'attention", brand_mismatch: "les couleurs et l'ambiance de la marque se reconnaissent",
  unauthorized_person: "la scène ne contient que des lieux et des objets", product_altered: "le produit est exactement celui de la référence", product_changed: "le produit est exactement celui de la référence", wrong_product: "le produit est exactement celui de la référence", duplicate: "une scène nettement différente des images déjà faites",
};
const AUTREMENT = ["", "autre angle de vue", "autre lumière", "autre distance", "autre moment de la journée"];
const apresUnRefus = (codes: string[], n: number) => [...new Set(codes.map((c) => CETTE_FOIS[c]).filter(Boolean)), ...(AUTREMENT[n] ? [AUTREMENT[n]] : codes.some((c) => CETTE_FOIS[c]) ? [] : ["une proposition nettement différente"])].join(" ; ");

const hash = (s: string) => crypto.createHash("sha256").update(s).digest("hex").slice(0, 16);

export async function runImageEngineV2(ctx: JobContext | null, projectId: string, req: ImageRequestV2, injected?: ImageV2Deps): Promise<ImageRunResult> {
  if(req.themePlacement)await (await import("../theme/placement-request")).checkedPlacementRequest(projectId,req.themePlacement);
  if(req.kind==="ad_image"||req.support==="ad")(await import("../job-entitlements")).assertAdvertising(projectId);
  req = imagePolicy(req);
  if(req.nativeEdit&&!req.binding?.edit)throw new UserFacingError(L("Choisissez d'abord l'image à retoucher. Rien n'a été lancé.","First choose the image to edit. Nothing was started."),'image_edit_binding_missing');
  const loaded = loadProject(projectId);
  const resolved=req.binding?resolveImageBinding(loaded,req.binding):null;
  if(resolved)for(const reference of resolved.pins){try{await sharp(assetData(getAsset(reference.assetId)!),{failOn:'error'}).stats();}catch{throw new UserFacingError(L('La photo de référence est illisible. Aucun appel de génération lancé.','Reference photo is unreadable. No generation request started.'),'image_reference_unreadable');}}
  const p=resolved?.project??(req.productKey?await (await import("../atelier/produits")).projetDuProduit(loaded,req.productKey):loaded);
  if(resolved)req={...req,references:resolved.references,peopleAllowed:false,bindingDigest:resolved.digest,...(resolved.binding.product?{productFidelity:true}:{}),...(resolved.service?{service:resolved.service}:{}),...(resolved.nativeEdit?{nativeEdit:resolved.nativeEdit,attemptLimit:1,allowDirectionChange:false,singleReviewCall:true,noStock:true}:{} )};
  brainView(p, "image"); // Précontrôle avant tout appel, même si un adaptateur lit ensuite un brief local.
  const jobId = ctx?.job.id ?? null;
  const aiActive = aiActiveFor(p.userId, p.id);
  const deps = injected ?? realImageDeps(p, { jobId, aiActive,singleReviewCall:req.singleReviewCall,reviewRoute:req.quotedRoutes?.review,reviewEnvelope:req.quotedReviewEnvelope });
  // Plafond de CETTE tâche d'images : ce que la tâche de fond a déjà dépensé avant (autres étapes d'un plan) n'est pas
  // compté contre lui. Un plafond plus strict déjà posé par l'appelant (benchmark) est conservé.
  const before = jobId ? (all<{ c: number }>("SELECT COALESCE(SUM(cost), 0) c FROM ai_calls WHERE job_id = ?", jobId)[0]?.c ?? 0) : 0;
  const own = before + Math.round((req.maxCostEur ?? DEFAULT_IMAGE_CAP_EUR) * EUR);
  const cur = currentTrace();
  const capMicro = cur.costCapMicro != null ? Math.min(cur.costCapMicro, own) : own;
  const run = () => req.quotedRoutes?withQuotedImageRoute(req.quotedRoutes.image,()=>engine(ctx,p,req,deps)):engine(ctx,p,req,deps);
  return withTrace({ ...(jobId ? { jobId } : {}), projectId, ...(cur.intent ? {} : { intent: req.nativeEdit||PRODUCT_KINDS.includes(req.kind) ? "GENERATE_IMAGE" : "FIND_STOCK_IMAGE" }), costCapMicro: capMicro }, run);
}

async function engine(ctx: JobContext | null, p: Project, req: ImageRequestV2, deps: ImageV2Deps): Promise<ImageRunResult> {
  const runId = crypto.randomUUID();
  const jobId = ctx?.job.id ?? null;
  const notes: string[] = [];
  const result: ImageRunResult = { runId, outcomes: [], search: [], stats: { reused: 0, candidatesSeen: 0, controls: 0, controlsSkippedByMemo: 0, generations: 0, retries: 0, directionChanges: 0 }, stoppedByCostCap: false, costMicro: 0, notes };
  const memory = brainSnapshot(p).memory;
  const rejectedDirs = rejectedDirections(memory);
  const stages:ReturnType<typeof stagesFor> = req.nativeEdit?['reuse','generate']:req.noStock ? stagesFor(req.kind).filter((s) => s !== "search") : stagesFor(req.kind);
  const count = Math.max(1, Math.min(8, req.count ?? 1));
  const seriesHashes: string[] = [];
  // Détourage valide du produit (référence obligatoire pour toute image du produit).
  const refs = req.references ?? (PRODUCT_KINDS.includes(req.kind) && p.business === "products" ? productReferences(p.id,req.topic ?? "") : []);
  const refsUsed = refs.length ? refs : undefined;

  try {
    for (let i = 0;i < count;i++) {
      if(req.binding&&resolveImageBinding(loadProject(p.id),req.binding).digest!==req.bindingDigest)throw new UserFacingError(L("Vos informations ont changé depuis cette demande. Vos images sont gardées ; relancez la demande quand vous voulez.","Your information changed since this request. Your images are kept; send the request again whenever you like."),'image_binding_changed');
      let brief = buildBrief(p, { ...req, references: refsUsed, variant: count > 1 ? i : (req.variant ?? null) }, { rejectedDirections: rejectedDirs, peopleAllowed: req.peopleAllowed });
      const out = await one(ctx, p, req, deps, brief, stages, seriesHashes, result);
      if (out.outcome.verdict === "REJECTED" && out.changeDirection && stages.includes("generate") && req.allowDirectionChange!==false) {
        // Scène hors sujet : une seule nouvelle direction, choisie localement (refus de celle-ci ajouté).
        result.stats.directionChanges++;
        brief = buildBrief(p, { ...req, references: refsUsed, variant: count > 1 ? i : (req.variant ?? null) }, { rejectedDirections: [...rejectedDirs, brief.artDirection], peopleAllowed: req.peopleAllowed });
        notes.push(`image ${i + 1} : direction changée (${out.outcome.reason})`);
        const second = await one(ctx, p, req, deps, brief, stages.filter((s) => s !== "search" && s !== "reuse"), seriesHashes, result);
        result.outcomes.push({ ...second.outcome, brief: briefSummary(brief), artDirection: brief.artDirection });
      } else result.outcomes.push({ ...out.outcome, brief: briefSummary(brief), artDirection: brief.artDirection });
      if(result.stoppedByCostCap)break;
    }
  } catch (e) {
    if (!(e instanceof CostCapReached)) throw e;
    result.stoppedByCostCap = true;
    notes.push(`arrêt au plafond de dépense : ${e.message}`);
  }
  if (jobId) result.costMicro = all<{ c: number }>("SELECT COALESCE(SUM(cost), 0) c FROM ai_calls WHERE job_id = ?", jobId)[0]?.c ?? 0;
  // Recherche du client sans aucune photo retenue : la raison est dite (nombre trouvé, pourquoi écartées, cases à cocher).
  if (req.bankSearch && result.bank && !result.stoppedByCostCap && !result.outcomes.some((o) => o.assetId)) {
    const vendu = produitRepere(p), topic = req.bankSearch.typed?.trim() || [vendu.category, vendu.name].filter(Boolean)[0] || p.name;
    throw new UserFacingError(noPhotoMessage(result.bank, topic, !!req.bankSearch.broad, !!req.bankSearch.silhouettes));
  }
  return result;
}

/** Une image : réutilisation → recherche → génération (avec reprises ciblées). */
async function one(ctx: JobContext | null, p: Project, req: ImageRequestV2, deps: ImageV2Deps, brief: VisualBrief, stages: ReturnType<typeof stagesFor>, seriesHashes: string[], result: ImageRunResult): Promise<{ outcome: ImageOutcome; changeDirection: boolean }> {
  const bh = briefHash(brief);
  const jobId = ctx?.job.id ?? null;
  const base = { userId: p.userId, projectId: p.id, jobId };
  const none = (reason: string, extra: Partial<ImageOutcome> = {}): ImageOutcome => ({ briefHash: bh, verdict: "REJECTED", score: null, codes: [], reason, origin: "none", assetId: null, attempts: 0, candidateKey: null, ...extra });

  // 1. Réutilisation : même brief, image FINAL, réutilisable automatiquement.
  if (stages.includes("reuse")) {
    const prev = req.reuseAsset?boundReusableImage(p,bh,req.reuseAsset):reusableFor(p.id, bh);
    // Images 100 % IA : seule une image GÉNÉRÉE peut être reprise (jamais une photo de banque au même brief).
    const previousMeta = prev ? JSON.parse(prev.meta || "{}") : {};
    if (prev && (!req.noStock || (prev.origin === "generated" && !previousMeta.stock && previousMeta.imageV2?.origin !== "stock"))) {
      result.stats.reused++;
      seriesHashes.push(String((JSON.parse(prev.meta || "{}") as any).imageV2?.phash ?? ""));
      return { outcome: { briefHash: bh, verdict: "FINAL", score: null, codes: [], reason: "image FINAL réutilisée (même brief)", origin: "reused", assetId: prev.id, attempts: 0, candidateKey: null }, changeDirection: false };
    }
  }
  if(req.reuseOnly)return{outcome:none('L’acquis annoncé manque ; aucune nouvelle génération autorisée par ce devis.'),changeDirection:false};
  const editReferenceHashes=brief.nativeEdit?await Promise.all([brief.nativeEdit.sourceAssetId,brief.nativeEdit.styleAssetId].filter((v):v is string=>!!v).map(assetId=>dHash(assetData(getAsset(assetId)!)))):[];
  // Une correction volontairement proche de sa source/style n'est pas un doublon indésirable.
  // Les autres acquis gardent leur contrôle ; l'application de la demande et les changements hors périmètre sont relus.
  const projectH = projectHashes(p.id).filter(h=>!editReferenceHashes.includes(h));
  let lastReason = L("aucune image retenue", "no image kept");

  // 2. Recherche (banques d'images). Recherche du client : son texte tel quel, élargie et silhouettes s'il les a cochées.
  const bank = req.bankSearch;
  const typedText = bank?.typed?.trim() ?? "";
  const typed: TypedSearch | null = bank ? { queries: typedQueries(typedText, !!bank.broad), words: typedText ? typedWords(typedText) : [], broad: !!bank.broad, silhouettes: !!bank.silhouettes } : null;
  if (stages.includes("search") && (brief.queries.length || typed?.queries.length)) {
    const exclude = new Set([...usedStockKeys(p.id), ...rejectedKeys(p.id, bh)]);
    const { ranked, stats } = await searchCandidates(brief, deps.providers, { exclude, fallbackFr: p.business === "services" ? (p.product.category || null) : null, typed });
    result.search.push(stats);
    result.stats.candidatesSeen += ranked.length;
    const short = shortlist(ranked, deps.canReview, req.maxControls ?? 4);
    // Diagnostic de cette recherche (le dernier compte : c'est celui de l'image qui n'a rien trouvé).
    const diag: BankPhotoDiag | null = bank ? { ...emptyBankPhotoDiag(), noKey: !deps.providers.some((pr) => pr.available()), found: ranked.length + (stats.excluded ?? 0), already: stats.excluded ?? 0, errors: stats.errors, people: ranked.filter((c) => c.personBlocked).length } : null;
    if (diag) {
      const eligible = shortlist(ranked, deps.canReview, Number.POSITIVE_INFINITY).length;
      diag.offTopic = Math.max(0, ranked.length - diag.people - eligible);
      diag.untried = Math.max(0, eligible - short.length);
      result.bank = diag;
    }
    for (const c of short) {
      const key = candidateKey(c);
      const memo = memoOf(p.id, key, bh);
      if (memo && memo.verdict === "REJECTED") {
        result.stats.controlsSkippedByMemo++;
        if (diag) diag.rejected++;
        continue;
      }
      let raw: Buffer;
      try {
        raw = await deps.download(c);
      } catch {
        remember(p.id, key, "*", { verdict: "REJECTED", codes: ["corrupt"] });
        if (diag) diag.rejected++;
        continue;
      }
      const img = await frameTo(raw, brief.format.aspect);
      if (!img) {
        remember(p.id, key, bh, { verdict: "REJECTED", codes: ["bad_crop"] });
        if (diag) diag.rejected++;
        continue;
      }
      // Silhouette acceptée par le client : relue avec un brief qui l'autorise (un visage visible reste refusé).
      const cBrief = c.silhouette ? silhouetteBrief(brief) : brief;
      const local = await localImageCheck(img, cBrief, [...projectH, ...seriesHashes]);
      let review: ImageReview | null = null;
      let reviewError: string | null = null;
      if (local.ok && deps.canReview) {
        result.stats.controls++;
        try {
          review = await withCandidate(`img2:${bh}:${key}`, 0, () => deps.review(cBrief, img, null, `${jobId ?? "img2"}:img2:review:${bh}:${key}`, "stock"));
        } catch (e) {
          if (e instanceof JobCancelled || e instanceof JobPaused || e instanceof CostCapReached) throw e;
          reviewError = (e as Error).message;
        }
      }
      const d = gateImage({ brief: cBrief, origin: "stock", local, review, reviewError, metadataMatch: c.metadataMatch, attempt: 0 });
      const usable = d.verdict === "FINAL" || (d.verdict === "PROVISIONAL" && d.provisional?.use === "auto");
      if (!usable) {
        const checkId = saveCheck(d, { ...base, candidateId: key });
        // Contrôle en panne : rien n'est mémorisé (il pourra être refait) ; sinon le refus est retenu pour ce brief.
        if (d.checked) remember(p.id, key, bh, { verdict: d.verdict === "RETRY" ? "REJECTED" : d.verdict, score: d.score, codes: [...d.fatalCodes, ...d.blockingCodes], check_id: checkId, phash: local.hash });
        lastReason = d.reason;
        if (diag) diag.rejected++;
        continue;
      }
      const g = gateSave({ ...base, candidateId: key }, d);
      const asset = await saveImageV2({
        projectId: p.id,
        userId: p.userId,
        img,
        name: `${req.name ?? `${brief.kind}-${(brief.variant?.index ?? 0) + 1}`}.jpg`,
        business: p.business,
        brief,
        meta: { version: IMAGE_V2_VERSION, origin: "stock", provider: c.source, model: null, briefHash: bh, brief: briefSummary(brief), score: d.score, verdict: d.verdict, codes: [], license: c.license, productRef: null, corrections: [], phash: local.hash, attempts: 1 },
        gate: g,
        stock: { source: c.source, id: c.id, page: c.page, author: c.author, license: c.license.name, ...(c.aiGenerated ? { aiGenerated: true } : {}), ...(c.silhouette ? { silhouette: true } : {}) },
        recipe: `${creditLine(c)}${stockFlagsNote(c)}`,
        status: "review",
        slot: req.slot ?? null,
        service: req.service?.name ?? null,
      });
      remember(p.id, key, bh, { verdict: d.verdict, score: d.score, check_id: g.meta.gate.checkId, asset_id: asset.id, phash: local.hash });
      seriesHashes.push(local.hash);
      return { outcome: { briefHash: bh, verdict: d.verdict, score: d.score, codes: [], reason: d.reason, origin: "stock", assetId: asset.id, attempts: 1, candidateKey: key }, changeDirection: false };
    }
  }

  // Produit réel : jamais posé sur une photo libre de droits (ancienne étape « décor » retirée : rendu « produit
  // collé devant une photo floue », refusé par le propriétaire). La photo publicitaire est générée à partir de la
  // photo du produit ; sinon rien n'est créé et la raison est dite (jamais de gabarit à la place).
  // 3. Génération (dernier recours pour le métier ; seul parcours pour le produit réel).
  if (!stages.includes("generate") || req.allowGenerate === false) return { outcome: none(lastReason), changeDirection: false };
  if (!deps.canGenerate) return { outcome: none(L(`${lastReason} ; la création par l'IA n'est pas disponible pour l'instant`, `${lastReason}; AI creation isn't available right now`)), changeDirection: false };
  // Une image générée n'est utilisable qu'après son contrôle : sans contrôle IA possible, elle ne serait jamais
  // validée — elle serait payée pour rien. Aucune génération payante dans ce cas.
  if (!deps.canReview) return { outcome: none(L(`${lastReason} ; rien n'a été créé ni compté : le contrôle de l'image n'est pas disponible pour l'instant`, `${lastReason}; nothing was created or counted: the image check isn't available right now`)), changeDirection: false };
  const path = deps.path(brief);
  if (path === "none") return { outcome: none(brief.productFidelity ? L("il faut une photo de votre produit : le Studio ne l'invente jamais", "a photo of your product is needed: the Studio never invents it") : L("la création d'images n'est pas disponible pour l'instant", "image creation isn't available right now")), changeDirection: false };
  const reference = brief.references[0] ? deps.reference(brief.references[0]) : null;
  if (brief.productFidelity && !reference) return { outcome: none(L("la photo de votre produit est introuvable", "the photo of your product can't be found")), changeDirection: false };

  const maxAttempts = Math.min(POLICIES.image_v2.maxRetries + 1,req.attemptLimit??Infinity);
  const commande = jobId ? sqlOne<{ t: number }>("SELECT created_at t FROM jobs WHERE id = ?", jobId)?.t ?? null : null;
  const wording = loadWordingRules(p.id);
  const prompts = new Set<string>();
  const corrections: string[] = [];
  let correction: string | null = null;
  let last: ImageOutcome = none(lastReason);
  for (let attempt = 0;attempt < maxAttempts;attempt++) {
    if(req.binding&&resolveImageBinding(loadProject(p.id),req.binding).digest!==req.bindingDigest)throw new UserFacingError(L("Vos informations ont changé depuis cette demande. Vos images sont gardées ; relancez la demande quand vous voulez.","Your information changed since this request. Your images are kept; send the request again whenever you like."),'image_binding_changed');
    // Vocabulaire du client (ex. ARVEN : « montre », jamais « chronographe ») : appliqué à chaque consigne.
    let prompt = generationRequestPrompt(brief,wording,correction), ph = hash(prompt);
    // Redemandée après un refus : elle repart de ce qui n'allait pas, jamais avec la même consigne. Une tâche reprise après une coupure, elle, ne repaie rien.
    if (attempt === 0 && commande) for (let n = 0, m = memoOf(p.id, `gen:${ph}`, bh); n < 5 && m?.verdict === "REJECTED" && (m.created_at ?? Infinity) < commande; n++, m = memoOf(p.id, `gen:${ph}`, bh)) {
      correction = apresUnRefus(m.codes, n); prompt = generationRequestPrompt(brief,wording,correction); ph = hash(prompt);
    }
    // Jamais deux fois la même consigne (une reprise identique ne changerait rien, et se paierait).
    if (prompts.has(ph) || memoOf(p.id, `gen:${ph}`, bh)?.verdict === "REJECTED") break;
    prompts.add(ph);
    const key = `${jobId ?? "img2"}:img2:gen:${bh}:${attempt}:${ph}`;
    result.stats.generations++;
    if (attempt > 0) result.stats.retries++;
    const gen = await withCandidate(`img2:${bh}`, attempt, () => deps.generate(brief, prompt, reference, key));
    const img = (await frameTo(gen.img, brief.format.aspect)) ?? gen.img;
    const local = await localImageCheck(img, brief, [...projectH, ...seriesHashes]);
    let review: ImageReview | null = null;
    let reviewError: string | null = null;
    let reviewCap:CostCapReached|null=null;
    if (local.ok && deps.canReview) {
      result.stats.controls++;
      try {
        review = await withCandidate(`img2:${bh}`, attempt, () => deps.review(brief, img, reference, `${key}:review`, "generated"));
      } catch (e) {
        if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
        if(e instanceof CostCapReached)reviewCap=e;
        reviewError = (e as Error).message;
      }
    }
    let d = gateImage({ brief, origin: "generated", local, review, reviewError, attempt });
    // Le contrôle gratuit de fidélité (studio photo, recherche 08 point 6) : une image retenue dont le produit a changé
    // (forme, proportions, couleur) est dite ratée et n'est jamais montrée. Elle n'est PAS refaite toute seule : une
    // nouvelle image se paierait, c'est au client de la redemander.
    const fidelite = d.verdict !== "REJECTED" && d.checked && !d.fatalCodes.length && brief.productFidelity && !brief.nativeEdit && reference && deps.fidelity
      ? await deps.fidelity(reference, img).catch(() => null) : null;
    const infidele = !!fidelite && !fidelite.fidele;
    if (infidele) d = { ...d, verdict: "REJECTED", fatal: true, action: "none", fatalCodes: [...d.fatalCodes, "product_changed"], reason: L(`Image ratée : ${fidelite!.ecarts.join(", ")} (contrôle de fidélité au produit). Elle n'est pas refaite toute seule.`, `Failed image: ${fidelite!.ecarts.join(", ")} (product fidelity check). It is not remade automatically.`) };
    const g = gateSave({ ...base, candidateId: `img2:${bh}` }, d);
    const plan = targetedCorrection(d, review, brief);
    // Dernier essai (ou plus de correction utile) : une image payée correcte (contrôlée, sans défaut rédhibitoire, note
    // ≥ plancher « à vérifier ») est gardée et utilisée, marquée à vérifier — jamais jetée pour un détail.
    const stopping = plan.action === "stop" || !plan.instruction || attempt >= maxAttempts - 1;
    const floor = POLICIES.image_v2.provisional?.floor ?? Infinity;
    const keep = d.verdict === "PROVISIONAL" || (stopping && plan.action !== "abandon" && plan.action !== "change_direction" && d.verdict === "RETRY" && d.checked && !d.fatalCodes.length && (d.score ?? 0) >= floor);
    // Image payée : gardée (refusée ou à vérifier) pour le diagnostic ; seule une FINAL est réutilisable automatiquement.
    const asset = await saveImageV2({
      projectId: p.id,
      userId: p.userId,
      img,
      name: `${req.name ?? `${brief.kind}-${(brief.variant?.index ?? 0) + 1}`}${attempt ? `-essai-${attempt + 1}` : ""}.jpg`,
      business: p.business,
      brief,
      meta: { version: IMAGE_V2_VERSION, origin: brief.nativeEdit||brief.productFidelity ? "edited" : "generated", provider: gen.provider, model: gen.model, briefHash: d.verdict === "FINAL" ? bh : `trial:${bh}`, brief: briefSummary(brief), score: d.score, verdict: d.verdict, codes: [...d.fatalCodes, ...d.blockingCodes], license: null, productRef: brief.nativeEdit?.productAssetId??brief.references[0] ?? null, corrections: [...corrections], phash: local.hash, attempts: attempt + 1,...(req.binding?{binding:req.binding}:{}) },
      gate: g,
      status: d.verdict === "FINAL" || keep ? "review" : "rejected",
      slot: req.slot ?? null,
      service: req.service?.name ?? null,
      sourceAssetId: brief.references[0] ?? null,
      versionOf:brief.nativeEdit?(getAsset(brief.nativeEdit.sourceAssetId)?.version_of??brief.nativeEdit.sourceAssetId):null,
      // Une personne que la relecture a vue sur une image créée : permise par le client, elle porte la mention de la loi.
      mentions: mentionsPour({ personneCreee: !brief.nativeEdit && brief.people !== false && review?.personVisible === true }),
    });
    if (req.preserveOriginal) {
      const format = (await sharp(gen.img).metadata()).format;
      const ext = format === "jpeg" ? "jpg" : format;
      if (!["png", "jpg", "webp"].includes(ext ?? "")) throw new Error(L("Le format de l'image reçue n'est pas reconnu : elle n'est pas proposée au téléchargement.", "The format of the image received isn't recognized: it isn't offered for download."));
      await saveAsset({ projectId: p.id, userId: p.userId, data: gen.img, name: `${req.slot?.replaceAll(":", "-") || "image"}-original.${ext}`, mime: format === "jpeg" ? "image/jpeg" : `image/${format}`, origin: "generated", role: "image-original", folderKey: "images.scenes", sourceAssetId: asset.id, status: "review", meta: { provider: gen.provider, model: gen.model, original: true, attempt } });
    }
    remember(p.id, `gen:${ph}`, bh, { verdict: d.verdict === "FINAL" ? "FINAL" : "REJECTED", score: d.score, codes: [...d.fatalCodes, ...d.blockingCodes], check_id: g.meta.gate.checkId, asset_id: asset.id, phash: local.hash });
    last = { briefHash: bh, verdict: d.verdict, score: d.score, codes: [...d.fatalCodes, ...d.blockingCodes], reason: d.reason, origin: "generated", assetId: d.verdict === "FINAL" ? asset.id : null,...(d.verdict!=='FINAL'&&!keep?{diagnosticAssetId:asset.id}:{}), attempts: attempt + 1, candidateKey: `gen:${ph}` };
    if (infidele) { result.notes.push(d.reason); return { outcome: { ...last, verdict: "REJECTED" }, changeDirection: false }; }
    if(reviewCap){result.stoppedByCostCap=true;result.notes.push(`arrêt du contrôle au plafond : ${reviewCap.message}`);return{outcome:last,changeDirection:false};}
    if (d.verdict === "FINAL") {
      seriesHashes.push(local.hash);
      return { outcome: last, changeDirection: false };
    }
    if (keep) return { outcome: { ...last, verdict: "PROVISIONAL", assetId: asset.id, reason: `${d.reason} ; ${L("gardée, à vérifier", "kept, to check")}` }, changeDirection: false };
    if (plan.action === "abandon") return { outcome: { ...last, verdict: "REJECTED", reason: plan.instruction ?? d.reason }, changeDirection: false };
    if (plan.action === "change_direction") return { outcome: { ...last, verdict: "REJECTED" }, changeDirection: true };
    if (plan.action !== "regenerate" || !plan.instruction) break;
    // Contrôle en panne : on ne repaie pas une image pour refaire un contrôle.
    if (!d.checked) break;
    correction = plan.instruction;
    corrections.push(plan.instruction);
  }
  return { outcome: { ...last, verdict: last.verdict === "FINAL" ? "FINAL" : last.verdict === "PROVISIONAL" ? "PROVISIONAL" : "REJECTED" }, changeDirection: false };
}


/**
 * Référence du produit réel pour une image du produit : le détourage validé ; à défaut (détourage refusé), la photo
 * d'origine du client si c'est un packshot propre (produit seul sur fond uni : rien d'autre à reproduire). Une photo
 * où le produit est porté ou mis en scène n'est jamais une référence (une personne ou un décor seraient recopiés).
 */
export function productReferences(projectId: string, subject = ""): string[] {
  const cut = validCutouts(projectId).map((a) => a.id);
  const plain = all<{ id: string }>(
    `SELECT id FROM assets WHERE project_id = ? AND kind = 'image' AND deleted_at IS NULL AND status != 'rejected' AND origin = 'upload' AND role = 'original'
        AND (COALESCE(json_extract(meta, '$.triage.plain'), 0) = 1 OR json_extract(meta, '$.triage.kind') = 'packshot') ORDER BY created_at`,
    projectId,
  );
  // Produit recadré dans la photo du client par le module publicités (photo où le produit est porté) : le produit
  // seul, sans la personne, sert de référence.
  const cropped = all<{ id: string }>("SELECT id FROM assets WHERE project_id = ? AND role = 'product-ref' AND deleted_at IS NULL AND status != 'rejected' ORDER BY created_at DESC", projectId);
  return orderReferences(projectId, [...cut, ...plain.map((a) => a.id), ...cropped.map((a) => a.id)],subject).slice(0,1);
}
