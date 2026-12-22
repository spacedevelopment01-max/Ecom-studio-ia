import { L } from "@/lib/i18n-server";
import{HttpError}from '../auth';
import{imageBindingHash,pinImageAsset}from '../image-v2/request-binding';import{acquiredPublicationCopyReview}from './publication-copy-policy';
import{matchesPostAspect,postVisualAspect}from './post-aspect';
import {nativeSocialSubject}from './native-subject';
import {loadProject}from '../projects';
import { assertContentAlignment } from "../marketing-strategy";
import { angleDeSina } from "../marketing-strategy/types";
import { contentStrategy, withCommunicationStrategy, strategyContent } from "../strategy-consumption";
/**
 * NIVEAU 2 — PRODUCTION (progressive, par lots) : médias des publications choisies.
 *  - IMAGES (règle du propriétaire, guide du moteur d'images) : toute image de publication est CRÉÉE par l'IA
 *    (« ai_post » : composition, décor, lumière, textes exacts, logo du projet en référence, contrôle). Jamais un
 *    gabarit, une affiche montée par le studio ni une photo de banque avec un texte posé. IA indisponible, estimation
 *    non acceptée, budget atteint ou essais refusés : la publication ATTEND son visuel et c'est dit (« none » + note),
 *    jamais de bascule silencieuse. Une image finale déjà créée par l'IA pour le projet peut être reprise (bibliothèque).
 *  - VIDÉOS : bibliothèque, puis Video V2 (règles du moteur vidéo inchangées).
 *  Génération payante SEULEMENT si le client l'a autorisée, dans le plafond du lot, après estimation.
 * Une publication modifiée par le client garde ses médias (jamais remplacés sans sa demande).
 */
import { all, json, now, run,tx } from "../db";
import { addUsage, getAsset, type Asset } from "../library";
import type { Project } from "../projects";
import { isAutoUsable } from "../quality/usable";
import { EUR } from "../billing";
import { afterEdit } from "./approval";
import { JobCancelled, JobPaused } from "../jobs";
import type { MediaResult, PostBrief, SocialCostKind, SocialDeps } from "./deps";
import { budgetPctText, retryNotice } from "../ai/budget-pct";
import { creativeContract, publicationUnits, type Editorial } from "./creative-contract";
import { stableHash } from "../brain/hash";
import { causePourLeClient } from "../ai/phrase-pour-le-client";

export type ProduceMethod = "library" | "local" | "image_v2" | "ads_v2" | "video_v2" | "ai_post" | "none";
/** Coût probable d'une production (devis montré au client) ; à défaut, le plafond. */
export const probableOf = (deps: Pick<SocialDeps, "estimate" | "probable">, kind: SocialCostKind) => (deps.probable ? deps.probable(kind) : deps.estimate(kind));

export type EstimateLine = { postId: string; method: ProduceMethod; paid: boolean; estimateMicro: number };
/** `estimateMicro` : coût probable (devis montré en % du budget) ; `capMicro` : plafond conseillé (reprises comprises). */
export type ProductionEstimate = { posts: number; free: number; paid: number; estimateMicro: number; capMicro: number; lines: EstimateLine[]; notes: string[] };

type Row = PostBrief & { project_id: string; plan_id: string | null; media: string; status: string; user_edited: number; brief: string; engine: string };

const VIDEO_FORMATS = new Set(["video", "reel", "short"]);
const needsVideo = (r: Row) => VIDEO_FORMATS.has(r.format);
const PRODUCIBLE = new Set(["planned", "draft", "review", "approved", "failed"]);

/** Médias validés de la bibliothèque, du moins au plus utilisé (diversité, aucune image repayée). */
function libraryPool(projectId: string, kind: "image" | "video"): Asset[] {
  const rows = all<Asset & { uses: number }>(
    `SELECT a.*, (SELECT COUNT(*) FROM posts p WHERE p.project_id = a.project_id AND p.media LIKE '%' || a.id || '%' AND p.status != 'cancelled') uses
       FROM assets a WHERE a.project_id = ? AND a.kind = ? AND a.deleted_at IS NULL AND a.status != 'rejected'
        AND COALESCE(a.role, '') NOT IN ('logo','cutout','subtitles','video-poster','screenshot','favicon','ad')
        -- Visuels publicitaires (Publicités) : jamais repris pour une publication organique.
        AND NOT (a.kind = 'video' AND (COALESCE(json_extract(a.meta, '$.videoV2.intent'), '') IN ('video_ad','ugc') OR COALESCE(json_extract(a.meta, '$.kind'), '') = 'ugc'))
        -- Banque du thème (images libres de droits, vidéos du site) : jamais reprise dans une publication.
        AND json_extract(a.meta, '$.bank') IS NULL AND NOT (a.kind = 'image' AND json_extract(a.meta, '$.stock') IS NOT NULL)
      ORDER BY uses ASC, a.created_at DESC LIMIT 60`,
    projectId,
    kind,
  );
  return rows.filter(isAutoUsable).filter((a) => a.uses < 3);
}

/** Image finale déjà créée par l'IA pour ce projet (publication IA validée) : seule image reprenable telle quelle. */
const aiFinal = (a: Asset) => {
  const m = json<{ aiPost?: unknown; finalImage?: unknown }>(a.meta, {});
  return a.origin === "generated" && (!!m.aiPost || !!m.finalImage);
};

function pick(r: Row, opts: { allowPaid: boolean; ai?: boolean; bg?: boolean }, pools: { image: Asset[]; video: Asset[] }): { method: ProduceMethod; paid: boolean } {
  // Initial slots belong to their own consent, cap and receipts. Generic batch must not race or repay them.
  if(r.editorialData?.initialCreative)return {method:"none",paid:false};
  if (needsVideo(r)) return pools.video.length ? { method: "library", paid: false } : { method: "video_v2", paid: opts.allowPaid };
  // Image : toujours créée par l'IA (publication complète) ; sinon une image IA déjà validée du projet ; sinon rien.
  if (opts.allowPaid) return { method: "ai_post", paid: true };
  if (pools.image.some(a=>aiFinal(a)&&matchesEditorial(a,r))) return { method: "library", paid: false };
  return { method: "none", paid: false };
}

function matchesNativeOffer(a:Asset,r:PostBrief,p:Project){if(!r.nativeBinding)return true;const meta=json<any>(a.meta,{}),b=meta.aiPost?.nativeBinding;if(!b)return false;return stableHash('native-offer',{product:b.product,service:b.service})===stableHash('native-offer',{product:r.nativeBinding.product,service:r.nativeBinding.service})&&stableHash('native-identity',meta.aiPost?.brand)===stableHash('native-identity',p.brand);}

/** Acquis explicitement désigné : mêmes textes/offre/identité/ratio, sans chercher une autre image. */
export function pinAcquiredSocialImage(p:Project,post:PostBrief,assetId:string,instruction=post.request??''){
 const a=getAsset(assetId),effective={...post,request:instruction};
 if(!a||a.project_id!==p.id||a.user_id!==p.userId||a.kind!=='image'||!['ready','approved'].includes(a.status)||!isAutoUsable(a)||!aiFinal(a)||!matchesEditorial(a,effective)||!matchesNativeOffer(a,effective,p))throw new HttpError(409,L("Cette image ne correspond plus à la publication. Rien n'est racheté : choisissez-en une autre ou refaites-la.", "This image no longer matches the post. Nothing is bought again: choose another or redo it."));
 const own=p.business==='services'?contentStrategy(p.id,'post',post.id):null;if(own&&!mediaAngleMatches(a,p.id,own))throw new HttpError(409,L("Cette image a été faite pour un autre angle : relisez-la avant de la reprendre.", "This image was made for another angle: review it before reusing it."));
 const target=nativeSocialSubject(p,effective,false),copy=acquiredPublicationCopyReview(target?.project??p,json(a.meta,{}));if(copy.status!=='supported')throw new HttpError(409,L("Les textes de cette image sont à relire pour cette offre. Rien n'est racheté.", "This image's text needs reviewing for this offer. Nothing is bought again."));
 return pinImageAsset(p.userId,p.id,a.id,a.version);
}

function matchesEditorial(a:Asset,r:PostBrief) {
  if(!matchesPostAspect(a,r))return false;
  const m=json<any>(a.meta,{});
  if(r.format==="carousel")return m.carousel?.postId===r.id && m.carousel.assetIds?.length>=2;
  try{return m.finalImage?.purpose==="post" && m.finalImage?.editorialFingerprint===stableHash("editorial",creativeContract(r,"organic"));}catch{return false;}
}

/** Pourquoi une publication attend son visuel (affiché au client, jamais remplacé par un gabarit). */
const WAITING_AI = "visuel en attente : les images des publications sont créées par l'IA (IA indisponible, estimation non acceptée ou budget atteint) — aucun gabarit à la place";

const selectRows = (projectId: string, ids: string[]) =>
  ids.length
    ? all<Row>(`SELECT * FROM posts WHERE project_id = ? AND id IN (${ids.map(() => "?").join(",")}) ORDER BY scheduled_at`, projectId, ...ids).map((r) => {
        const b = json<{ headline?: string; subject?: PostBrief["subject"]; request?: string; editorial?:Editorial } & Record<string,unknown>>(r.brief, {});
        return { ...r, headline: b.headline ?? r.title, subject: b.subject ?? null, request: b.request ?? null,editorial:b.editorial,aspect:b.aspect as PostBrief["aspect"],nativeBinding:b.nativeBinding as PostBrief["nativeBinding"],editorialData:b,entryPoint:"publications" as const };
      })
    : [];

export const productionPost=(pid:string,postId:string)=>selectRows(pid,[postId])[0]??null;

/** Empreintes natives figées lors de la confirmation HTTP, avant l’attente du worker. */
const productionInputToken=(p:Project,row:Row)=>stableHash('social-production-confirmed-input-1',{row,context:row.nativeBinding?nativeSocialSubject(p,row,false)?.digest:{identity:p.brand,settings:p.settings,strategy:p.strategy,business:p.business,product:p.product,catalog:p.catalog,services:p.services}});
export const productionInputVersions=(projectId:string,ids:string[])=>{const p=loadProject(projectId);return Object.fromEntries(selectRows(projectId,ids).map(row=>[row.id,productionInputToken(p,row)]));};

/**
 * Une seule image par format dans un groupe (22 novembre 2026, audit des coûts) : les adaptations d'une même
 * publication pour d'autres réseaux (même `group_id`) qui demandent le même format (Instagram et Facebook en 4:5)
 * reçoivent la même image, payée et contrôlée une fois ; chacune garde son propre texte. Les textes posés sur l'image
 * (titre, points) doivent être les mêmes ; sinon chaque réseau a la sienne.
 */
export function cleDePartage(r: PostBrief & { group_id?: string | null }): string | null {
  if (!r.group_id || r.format !== "image") return null;
  // Une publication qui désigne son produit (sa vraie photo, 29 novembre 2026) partage aussi son image, avec la même photo.
  return stableHash("image-partagee-1", { groupe: r.group_id, format: postVisualAspect(r), titre: r.headline, demande: r.request ?? null, sujet: r.subject ?? null, editorial: r.editorial ?? null, ...(r.nativeBinding ? { produit: r.nativeBinding } : {}) });
}

/** Les `n` premières publications en image (dans l'ordre du calendrier) : celles dont le visuel est fait par l'IA. */
export function aiImageIds(rows: { id: string; format: string }[], n: number | null | undefined): Set<string> {
  return new Set(n ? rows.filter((r) => !VIDEO_FORMATS.has(r.format)).slice(0, n).map((r) => r.id) : []);
}

/** Estimation AVANT tout envoi : nombre de contenus, part gratuite, part payante et coût estimé. */
export function estimateProduction(p: Project, ids: string[], deps: Pick<SocialDeps, "estimate" | "probable" | "aiActive">, opts: { allowPaid: boolean; aiImages?: number | null; aiBackground?: boolean; replace?: boolean }): ProductionEstimate {
  const rows = selectRows(p.id, ids).filter((r) => PRODUCIBLE.has(r.status) && (opts.replace || r.media === "[]"));
  const pools = { image: libraryPool(p.id, "image"), video: libraryPool(p.id, "video") };
  const allowPaid = opts.allowPaid && deps.aiActive;
  const aiIds = aiImageIds(rows, opts.aiImages);
  const partages = new Set<string>();
  const lines = rows.map((r) => {
    const own=p.business==='services'?contentStrategy(p.id,'post',r.id):null;
    const scopedPools=own?{image:pools.image.filter(a=>mediaAngleMatches(a,p.id,own)),video:pools.video.filter(a=>mediaAngleMatches(a,p.id,own))}:pools,ownPools={image:scopedPools.image.filter(a=>matchesNativeOffer(a,r,p)),video:scopedPools.video.filter(a=>matchesNativeOffer(a,r,p))};
    // The quote and execution use the same angle-compatible stock; no false free reuse.
    const m0 = pick(r, { allowPaid: allowPaid && (!opts.aiImages || aiIds.has(r.id)), ai: aiIds.has(r.id), bg: opts.aiBackground }, ownPools);
    // Même image qu'une adaptation déjà payée du même groupe, au même format : rien de plus à payer.
    const cle = m0.method === "ai_post" ? cleDePartage(r) : null, partagee = !!cle && partages.has(cle);
    if (cle) partages.add(cle);
    const m = partagee ? { method: "library" as const, paid: false } : m0;
    const kind = m.method === "video_v2" ? "video" : m.method === "ads_v2" ? "ad" : m.method === "ai_post" ? "ai_post" : "image";
    let units=1;try{units=publicationUnits(r);}catch{units=0;}
    return { postId: r.id, method: m.method, paid: m.paid, estimateMicro: m.paid ? units*probableOf(deps, kind) : 0, capMicro: m.paid ? units*deps.estimate(kind) : 0 };
  });
  const notes: string[] = [];
  if (!deps.aiActive) notes.push("IA non disponible pour ce compte : aucune image de publication ne peut être créée (elles sont toutes faites par l'IA) ; seules les images IA déjà validées du projet peuvent être reprises");
  return { posts: lines.length, free: lines.filter((l) => !l.paid).length, paid: lines.filter((l) => l.paid).length, estimateMicro: lines.reduce((s, l) => s + l.estimateMicro, 0), capMicro: lines.reduce((s, l) => s + l.capMicro, 0), lines: lines.map(({ capMicro: _c, ...l }) => l), notes };
}

/** Native numeric approval: recheck the current server estimate before queueing and execution.
 * The targeted SINA path has its own bound publicationQuote; this does not replace that contract.
 */
export function assertProductionEstimate(p: Project, ids: string[], deps: Pick<SocialDeps, "estimate" | "probable" | "aiActive">, o: { allowPaid: boolean; approvedEstimateMicro?: number | null; aiImages?: number | null; aiBackground?: boolean; replace?: boolean }) {
  if (!o.allowPaid || !deps.aiActive) return;
  const quote = estimateProduction(p, ids, deps, o);
  if (quote.estimateMicro > 0 && (o.approvedEstimateMicro == null || o.approvedEstimateMicro < quote.estimateMicro)) {
    throw new HttpError(409, "Prix à accepter avant de lancer (il a pu changer) : vérifiez-le puis relancez.");
  }
}

/** `notice` : message au client (reprise débitée, annoncée en % du budget IA). */
export type ProductionResult = { produced: number; skipped: number; failed: number; spentMicro: number; stoppedByCap: boolean; notes: string[]; byMethod: Record<string, number>; notice?: string };

/**
 * Production d'un lot. `approvedEstimateMicro` : estimation vue et acceptée par le client — une production
 * payante n'est lancée que si elle a été acceptée et seulement dans le plafond `maxCostEur`.
 */
export async function produceBatch(p: Project, ids: string[], deps: SocialDeps, o: { onAcquired?:(postId:string,assetIds:string[])=>void;beforeDispatch?:()=>void;publicationQuote?:import('./bounded-production-quote').NativePublicationQuote;expectedInputs?:Record<string,string>;allowPaid: boolean; maxCostEur: number; approvedEstimateMicro?: number | null; batchSize?: number; /** Nombre d'images différentes voulu pour les publications du calendrier (vide : une par publication). */ distinctImages?: number | null; /** Les N premières publications en image : visuel entièrement créé par l'IA (payant, dans le plafond). */ aiImages?: number | null; /** Image de fond par l'IA, mise en page du studio (payant, dans le plafond). */ aiBackground?: boolean; /** Remplacer le visuel déjà posé (l'ancien reste dans la bibliothèque). */ replace?: boolean; /** Image de la banque choisie par le client comme fond des publications en image (gratuit). */ background?: Asset | null; /** Remplacement accepté : médias de chaque publication au moment de l'accord. Une publication dont le média a déjà changé (refaite, ou modifiée entre-temps) est sautée : jamais refaite ni repayée par une reprise de la tâche. */ replaceFrom?: Record<string, string> | null; /** Suivi visible : une publication à la fois (tâche de fond). */ progress?: (done: number, total: number) => void }): Promise<ProductionResult> {
  const cap = Math.round(o.maxCostEur * EUR);
  const allowPaid = o.allowPaid && deps.aiActive && o.approvedEstimateMicro != null && o.approvedEstimateMicro <= cap;
  const notes: string[] = [];
  if (o.allowPaid && !allowPaid) notes.push(deps.aiActive ? "estimation non acceptée ou au-delà du plafond : les images attendent leur création par l'IA" : "IA non disponible : les images attendent leur création par l'IA (vidéos de la bibliothèque seulement)");
  const selected=selectRows(p.id,ids),changed=new Set(o.expectedInputs?ids.filter(id=>{const row=selected.find(r=>r.id===id);if(!row||!o.expectedInputs![id])return true;try{return productionInputToken(p,row)!==o.expectedInputs![id];}catch{return true;}}):[]);
  const rows = selected.filter(r=>!changed.has(r.id)).filter((r) => PRODUCIBLE.has(r.status) && (o.replace || r.media === "[]") && (!o.replace || !o.replaceFrom || o.replaceFrom[r.id] === r.media)).slice(0, o.batchSize ?? 30);
  if (!o.publicationQuote && o.approvedEstimateMicro != null) assertProductionEstimate(p, rows.map(r => r.id), deps, o);
  const pools = { image: libraryPool(p.id, "image"), video: libraryPool(p.id, "video") };
  const used = new Map<string, number>();
  const aiIds = aiImageIds(rows, o.aiImages);
  /** Image déjà créée et gardée pour une adaptation du même groupe, au même format (`cleDePartage`). */
  const partagees = new Map<string, string>();
  const res: ProductionResult = { produced: 0, skipped: 0, failed: 0, spentMicro: 0, stoppedByCap: false, notes, byMethod: {} };
  if(changed.size){res.failed=changed.size;notes.push('Un brouillon a changé ou disparu depuis la confirmation. Aucune acquisition pour cette ancienne version.');}
  let done = 0;
  for (const r of rows) {
    let native:ReturnType<typeof nativeSocialSubject>=null;let forGeneration=false;
    const inputVersion=stableHash('social-production-input-1',r),assertCurrent=()=>{o.beforeDispatch?.();const current=selectRows(p.id,[r.id])[0];if(!current||stableHash('social-production-input-1',current)!==inputVersion)throw new Error(L("Ce brouillon a changé pendant la préparation. Vos fichiers sont gardés ; rien n'est remplacé ni relancé.", "This draft changed during preparation. Your files are kept; nothing is replaced or restarted."));if(o.expectedInputs&&productionInputToken(loadProject(p.id),current)!==o.expectedInputs[r.id])throw new Error('Le contexte confirmé a changé ; aucun nouvel appel ni attache à la nouvelle version.');if(native){const fresh=nativeSocialSubject(loadProject(p.id),o.publicationQuote&&forGeneration?{...r,request:o.publicationQuote.instruction,nativeBinding:o.publicationQuote.binding}:r,forGeneration);if(!fresh||fresh.digest!==native.digest)throw new Error(L("Votre offre ou votre marque ont changé entre-temps. Ce qui est fait est gardé ; rien n'est remplacé ni relancé.", "Your offer or your brand changed in the meantime. What's done is kept; nothing is replaced or restarted."));}};
    o.progress?.(done++, rows.length);
    const own= p.business==='services'?contentStrategy(p.id,"post",r.id):null;
    const scopedPools=own?{image:pools.image.filter(a=>mediaAngleMatches(a,p.id,own)),video:pools.video.filter(a=>mediaAngleMatches(a,p.id,own))}:pools,ownPools={image:scopedPools.image.filter(a=>matchesNativeOffer(a,r,p)),video:scopedPools.video.filter(a=>matchesNativeOffer(a,r,p))};
    const exact=o.publicationQuote?.reused?o.publicationQuote.reuse:undefined;const m=exact?{method:"library" as const,paid:false}:pick(r, { allowPaid: allowPaid && (!o.aiImages || aiIds.has(r.id)), ai: aiIds.has(r.id), bg: o.aiBackground }, ownPools);
    let out: MediaResult | null = null;
    try {
      assertCurrent();
      if(o.publicationQuote&&o.publicationQuote.postId!==r.id)throw new Error('Le devis ne désigne pas ce brouillon.');
      if(r.nativeBinding){if(needsVideo(r)||r.format==='text')throw new Error(L("Ici, on prépare seulement les images et les carrousels. Les textes et les vidéos se font dans leur propre création.", "Only images and carousels are prepared here. Text and videos have their own creation."));forGeneration=m.method==='ai_post';native=nativeSocialSubject(loadProject(p.id),o.publicationQuote&&forGeneration?{...r,request:o.publicationQuote.instruction,nativeBinding:o.publicationQuote.binding}:r,forGeneration);}
      assertContentAlignment(p.id, "post", r.id);
      const cle = !exact && !o.publicationQuote && m.method === "ai_post" ? cleDePartage(r) : null, deja = cle ? partagees.get(cle) : undefined, dejaAsset = deja ? getAsset(deja) : null;
      if (dejaAsset && !dejaAsset.deleted_at && dejaAsset.status !== "rejected" && matchesPostAspect(dejaAsset, r)) {
        out = { assetId: dejaAsset.id, costMicro: 0, by: "library" };
      } else if (m.method === "none") {
        out = { assetId: null, costMicro: 0, by: "local", note: r.editorialData?.initialCreative ? "Publication initiale : utilisez le suivi des vingt créations pour reprendre les seules créations manquantes, sans doublon." : `publication ${r.id.slice(0, 6)} : ${WAITING_AI}` };
      } else if (m.method === "library") {
        const pool = needsVideo(r) ? ownPools.video : ownPools.image.filter(a=>aiFinal(a)&&matchesEditorial(a,r));
        let a:Asset|undefined;if(exact){const pin=pinAcquiredSocialImage(loadProject(p.id),r,exact.assetId,o.publicationQuote!.instruction);if(imageBindingHash(pin)!==imageBindingHash(exact))throw new Error(L("Le fichier a changé entre-temps. Aucun autre n'est mis à sa place.", "The file changed in the meantime. No other is put in its place."));a=getAsset(pin.assetId);}else a=[...pool].sort((x, y) => (used.get(x.id) ?? 0) - (used.get(y.id) ?? 0))[0];
        out = a ? { assetId: a.id,assetIds:r.format==="carousel"?json<any>(a.meta,{}).carousel.assetIds:undefined, costMicro: 0, by: "library" } : null;
      } else {
        const kind = m.method === "video_v2" ? "video" : m.method === "ads_v2" ? "ad" : m.method === "ai_post" ? "ai_post" : "image";
        const est = m.paid ? o.publicationQuote?.capMicro??deps.estimate(kind)*publicationUnits(r) : 0;
        if (m.paid && res.spentMicro + est > cap) {
          res.stoppedByCap = true;
          notes.push(`plafond atteint (${budgetPctText(p.userId, cap, p.id)}) : production arrêtée, les publications suivantes attendent leur visuel IA (aucun gabarit à la place)`);
          out = null;
        } else {
          const opts = { allowPaid: m.paid, maxCostEur: Math.max(0, (cap - res.spentMicro) / EUR),assertCurrent,publicationQuote:o.publicationQuote };
          // Image : publication entièrement créée par l'IA (jamais une affiche montée par le studio).
          out = await withCommunicationStrategy(p.id,()=>m.method === "video_v2" ? deps.video(p, r, opts) : deps.aiPost ? deps.aiPost(native?.project??p,native?{...r,...(o.publicationQuote?{request:o.publicationQuote.instruction}:{}),nativeBinding:native.binding}:r, opts) : null,own?{strategyId:own.id}:{});
          // Rien d'exploitable : visuel IA refusé après ses essais (ou blocage). Ce qui a été payé reste compté ; la
          // publication attend son visuel, dit clairement — aucun gabarit ni rendu local à la place.
          if (!out?.assetId && m.method !== "video_v2") {
            notes.push(`publication ${r.id.slice(0, 6)} : visuel IA non validé par le contrôle, à refaire (aucun gabarit à la place)`);
          }
        }
      }
    } catch (e) {
      // Tâche annulée ou mise en pause par le client : on s'arrête là (jamais une création de plus après l'arrêt).
      if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
      notes.push(`publication ${r.id.slice(0, 6)} : ${(e as Error).message.slice(0, 120)}`);
      res.failed++;
      continue;
    }
    res.spentMicro += out?.costMicro ?? 0;
    if (!out?.assetId) {
      res.skipped++;
      if (out?.note) notes.push(out.note);
      continue;
    }
    used.set(out.assetId, (used.get(out.assetId) ?? 0) + 1);
    { const cle = m.method === "ai_post" ? cleDePartage(r) : null; if (cle && !partagees.has(cle)) partagees.set(cle, out.assetId); }
    const media=out.assetIds??[out.assetId];
    if(r.format==="carousel" && (media.length<2 || new Set(media).size!==media.length)){res.failed++;notes.push("Carrousel incomplet : plusieurs images distinctes et ordonnées sont requises.");continue;}
    if(media.some(aid=>{const a=getAsset(aid);return !a||a.project_id!==p.id||a.deleted_at||a.status==="rejected";})){res.failed++;notes.push("Média indisponible : version précédente conservée.");continue;}
    if(media.some(aid=>!matchesPostAspect(getAsset(aid)!,r))){res.failed++;notes.push("Le visuel acquis ne respecte pas le ratio confirmé. Fichier conservé, aucune attache ni nouvelle génération automatique.");continue;}
    o.onAcquired?.(r.id,media); // Reçu du fichier complet avant une attache pouvant être refusée.
    try{tx(()=>{
      assertCurrent();
      const updated=run("UPDATE posts SET media = ?, production = ?, status = CASE WHEN status IN ('planned','draft','failed') THEN 'review' ELSE status END, updated_at = ? WHERE id = ? AND project_id=? AND (media = '[]' OR ?)", JSON.stringify(media), JSON.stringify({ by: out.by, costMicro: out.costMicro, at: now() }), now(), r.id,p.id, o.replace ? 1 : 0);
      if(updated.changes!==1)throw new Error(L("La publication n'a pas pu être mise à jour. L'image est gardée dans vos fichiers.", "The post couldn't be updated. The image is kept in your files."));
      for(const aid of media)addUsage(aid, "post", r.id, "Publication (Social V2)");
      afterEdit(r.id);
      run("UPDATE posts SET user_edited = ? WHERE id = ?", r.user_edited, r.id);
      strategyContent(p.id, "post", r.id,own?{stamp:own}:{});
    });}catch(error){if(error instanceof JobCancelled||error instanceof JobPaused)throw error;res.failed++;notes.push(causePourLeClient(error));continue;}
    res.produced++;
    res.byMethod[out.by] = (res.byMethod[out.by] ?? 0) + 1;
    // Reprise payée (1er essai refusé par le contrôle) : annoncée au client, jamais en silence.
    const notice = retryNotice(p.userId, p.id, out.attempts ?? 1, out.costMicro);
    if (notice) res.notice = res.notice ? `${res.notice} ${notice}` : notice;
  }
  o.progress?.(rows.length, rows.length);
  return res;
}

export const postsOfPlan = (planId: string) => all<{ id: string }>("SELECT id FROM posts WHERE plan_id = ? ORDER BY scheduled_at", planId).map((r) => r.id);
export const nextPosts = (projectId: string, n: number) => all<{ id: string }>("SELECT id FROM posts WHERE project_id = ? AND engine = 'v2' AND status IN ('planned','review','approved') AND scheduled_at >= ? ORDER BY scheduled_at LIMIT ?", projectId, now(), n).map((r) => r.id);

function mediaAngleMatches(asset:Asset,projectId:string,selected:NonNullable<ReturnType<typeof contentStrategy>>){
 const row=all<{angle_id:string;input_digest:string}>("SELECT angle_id,input_digest FROM marketing_strategy_contents WHERE project_id=? AND module='asset' AND content_id=?",projectId,asset.id)[0];
 return row?.angle_id===selected.angleId&&(angleDeSina(selected.angleId)||row.input_digest===selected.inputDigest);
}
