import { imageCostUsd, videoCostUsd } from "./price-catalogue";
import { bflSize } from "./bfl";
import { publicDownload } from "../public-download";
import { assertStrategyInputsCurrent } from "../strategy-consumption";
import { falVideoRequest } from "./fal-video-request";
import { createHash } from "node:crypto";
import type { AspectId } from "../image-v2/types";
import { dimensionsDroites, tailleLibrePermise, type RapportCommun } from "../image-v2/formats";
import { LOGO_MODELS, modelePermisPour, PERMISSION_DE_LA_PLANCHE, PERMISSION_DE_LA_PLANCHE_EN_VRAI, PERMISSION_DES_PUBLICATIONS, permisPourLaPlanche, permisPourLaPlancheEnVrai, permisPourLesPublications, REQUIRED_LOGO_MODEL, REQUIRED_LOGO_PROVIDER } from "./logo-policy";
/**
 * Fournisseurs de génération d'images et de vidéo.
 * Principe de fidélité : le produit n'est jamais « réinventé ».
 *  - OpenAI : retouche par masque — seul le décor autour du produit est peint,
 *    puis les pixels d'origine du produit sont replacés par-dessus.
 *  - Gemini : génération d'un décor vide (sans produit), sur lequel le
 *    détourage réel est composé.
 *  - Vidéo (Veo / fal) : plans d'ambiance générés à partir d'une scène
 *    contenant le produit réel ; ils sont vérifiés puis intégrés au montage.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import OpenAI, { toFile } from "openai";
import { emitMediaProgress, messageAvecCause, openaiBackground, openaiClient, openaiImage, openaiImageSansFlux, openaiStreams, OPENAI_PARTIAL_IMAGES, OPENAI_PARTIAL_TOKENS } from "./openai-images";
import {COTE_DE_LA_PHOTO_RETOUCHEE,photoEditRequest,type PhotoEditInput} from "../image-v2/edit-request";
export {photoEditRequest,editPhotoPrompt,type PhotoEditInput} from "../image-v2/edit-request";
import sharp from "sharp";
import { claimOperationRecovery, cleDeRelance, EUR, existingOperation, operationReceipt, finishOperationRecovery, operationPending, recordUsage, reconcileReservation, release, requestHash, reserve, saveOperationResult, saveProviderReceipt, settleUncertain } from "../billing";
import { assertAiAllowed, currentAiUser, currentQuotaScope, currentUserHasAiCredits } from "./access";
import { assertQuota, consumeQuota, refundQuota, userPlan } from "../quotas";
import { all, logError } from "../db";
import { PLANS } from "../plans";
import { PermanentError, UserFacingError } from "../jobs";
import { activeProviderKey, bearer, falAuth, FX_SAFETY, requirePrice, routeFor, usdToEur } from "./config";
import { assertUnderCostCap, chargeDuStudio, recordCall, redact } from "./trace";
import { L } from "../i18n-server";
import { getJsonSetting, getSetting, setSetting } from "../settings";
import { fileExists, putFile, readFile } from "../storage";
import { route, type InputType, type RouteDecision } from "../orchestrator/router";
import { balance } from "../billing";
import { incompatibility, mediaBackup, mediaPrimary, mediaStatus, shutDown, modelForProvider, routeDesImagesDeSina, selectMedia, USAGE_INFO, usageBackup, usageExplicit, usageOff, usagePrimary, type MediaChoice, type MediaNeed, type MediaUsage } from "./media-routing";
import { outilChoisiParLeClient, REQUIRED_SOCIAL_IMAGE_PROVIDER } from "./social-image-policy";
import { mediaModel, type MediaKind } from "./media-models";
import { alibabaBase, alibabaError, alibabaHeaders, qwenImageBody, qwenSize, qwenImageUrl, wanTask, wanVideoBody } from "./alibaba";
import { DIRECT_ORIGINS, DIRECT_VIDEO_PROVIDERS, directPoll, directRead, directStart, directTask, hashedEndUser, type DirectVideoProvider } from "./video-direct";
import { randomUUID } from "node:crypto";

/** brain : contexte du Brain d'où vient la consigne de la génération (portée, empreinte, version), tracé dans ai_calls. */
type Ctx = { userId: string; projectId: string; jobId?: string | null; usageKey?: string; brain?: { scope: string; hash: string; version: string } };
const brainCols = (c?: Ctx) => ({ brainScope: c?.brain?.scope ?? null, brainHash: c?.brain?.hash ?? null, brainVersion: c?.brain?.version ?? null });
/** Raison, repli et escalade du Router V2 pour la génération en cours. */
const routingCols = (t?: MediaTrace) => (t?.routing ? { routingReason: t.routing.reason, fallback: t.routing.fallback, escalation: t.routing.escalation } : {});

/**
 * Quota en nombre concerné par une génération : aucun depuis les forfaits V2 (images, vidéos et UGC ne sont limités
 * que par le budget IA du projet et les droits de son forfait). Conservé pour les décomptes déjà faits.
 */
function quotaFor(_media: "image" | "video"): "visuals" | "aiVideos" | null {
  return null;
}

/**
 * Trace d'une génération (observabilité) : ouverte par `traced()`, complétée par `gate()` (fournisseur, modèle,
 * départ du chronomètre) puis par `recordMedia()` (succès) ; une génération partie puis échouée (refus, délai
 * dépassé) est tracée aussi. Aucune image ni consigne n'est enregistrée.
 */
type MediaTrace = { task: "image_generation" | "video_generation"; ctx?: Ctx; provider?: string; model?: string; unit?: "image" | "video_second" | "tokens"; started?: number; recorded?: boolean; reservation?: string; sent?: boolean; rejected?: boolean; routing?: { reason: string; fallback: boolean; escalation: boolean }; choice?: MediaChoice; usage?: MediaUsage; callId?: string | null; requestHash?: string; previous?: ReturnType<typeof existingOperation> };
const mediaTrace = new AsyncLocalStorage<MediaTrace>();

function traced<A extends [Ctx, ...any[]], R>(task: MediaTrace["task"], fn: (...a: A) => Promise<R>): (...a: A) => Promise<R> {
  return (...args: A) => {
    let ctx = args[0];
    const fingerprint = requestHash({ adapter: fn.name, input: args.slice(1) });
    let previous = existingOperation(ctx.userId, { task, projectId: ctx.projectId, usageKey: ctx.usageKey, requestHash: fingerprint });
    // Relance accordée par le client : l'image coupée en plein milieu (sans reçu) se renvoie une fois, sous sa clé de relance.
    const relance = cleDeRelance(previous, ctx.usageKey);
    if (relance) { ctx = { ...ctx, usageKey: relance }; args[0] = ctx; previous = existingOperation(ctx.userId, { task, projectId: ctx.projectId, usageKey: relance, requestHash: fingerprint }); }
    if (previous?.result) {
      const saved = JSON.parse(previous.result) as { file?: string };
      if (saved.file && fileExists(saved.file)) return Promise.resolve(readFile(saved.file) as R);
    }
    if (previous && (!previous.provider_receipt || !claimOperationRecovery(previous.id))) operationPending();
    const t: MediaTrace = { task, ctx, requestHash: fingerprint, previous };
    return mediaTrace.run(t, async () => {
      try {
        // Garde central (22 novembre 2026) : aucune photo du client mise de côté (pas encore vérifiée, ou refusée) ne
        // part vers un appel payant ; rien n'est envoyé, rien n'est compté.
        if (!previous?.provider_receipt) { const v = await import("../atelier/verification-photos"); await v.gardePhotosDeCote(ctx.projectId, v.imagesDans(args.slice(1))); }
        // Image synchrone déjà produite et facturée, téléchargement interrompu : lecture seule.
        const receipt = previous?.provider_receipt ? JSON.parse(previous.provider_receipt) : null;
        if (receipt?.downloadUrl && previous) {
          t.reservation = previous.id;
          if (receipt.usage) recordMedia(receipt.usage);
          else if (previous.status === "uncertain" || previous.status === "held") operationPending();
          else t.recorded = true;
          const response = await publicDownload(receipt.downloadUrl);
          // Le client lit la phrase de SINA ; le détail (téléchargement refusé, reçu gardé) reste au journal du Studio.
          if (!response.ok) {
            logError(`media:recuperation:${task}`, new Error(L(`Votre création est faite, mais elle n'a pas pu être téléchargée (réponse ${response.status}). Rien n'est recréé : elle sera récupérée au prochain essai.`, `Your creation is done, but it couldn't be downloaded (response ${response.status}). Nothing is created again: it will be fetched on the next try.`)), { userId: ctx.userId, projectId: ctx.projectId ?? undefined, details: { reservation: previous.id } });
            throw new PermanentError(L("Ta création est bien faite, mais je n'ai pas pu la récupérer pour l'instant. Je ne la refais pas, pour ne rien compter deux fois sur ton budget IA : dis-moi quand tu veux que je réessaie de la récupérer.", "Your creation is done, but I couldn't retrieve it for now. I won't make it again, so nothing is counted twice on your AI budget: tell me whenever you want me to try fetching it again."));
          }
          const file = `ai-results/${previous.id}.bin`, data = Buffer.from(await response.arrayBuffer());
          putFile(file, data);
          saveOperationResult(previous.id, { file });
          return data as R;
        }
        const out = await fn(...args);
        keepPaidImage(t, out);
        if (t.reservation && Buffer.isBuffer(out)) {
          const file = `ai-results/${t.reservation}.bin`;
          putFile(file, out);
          saveOperationResult(t.reservation, { file });
        }
        return out;
      } catch (e0) {
        let e = e0;
        // Réservation du coût maximal : rendue si rien n'est parti ou si le fournisseur a refusé la demande ; sinon
        // (délai dépassé, coupure, erreur après acceptation ou réponse), coût maximal retenu par prudence.
        if (t.reservation && !t.recorded) {
          const status = (e as { status?: unknown })?.status;
          if (!t.sent) release(t.reservation, "aucune demande envoyée au fournisseur");
          else if (t.rejected || refused(status)) release(t.reservation, `refus du fournisseur${typeof status === "number" ? ` (${status})` : ""}`);
          else {
            settleUncertain(t.reservation, redact(String((e as Error)?.message ?? e)).slice(0, 160));
            // Résultat incertain (5xx, coupure, réponse sans image) : l'appel a pu être facturé. Règle du propriétaire :
            // jamais relancé tout seul — erreur définitive (la file de tâches ne réessaie pas), raison dite au client.
            if (!(e instanceof PermanentError)) e = uncertainMediaError(e, t);
          }
          // Rien n'a été facturé (réservation rendue) : un secours compatible peut prendre le relais sans double coût.
          // Une erreur 5xx (ex. « 502 upstream request failed » d'un proxy) ou une coupure du flux n'en fait pas partie :
          // la génération a pu avoir lieu et être facturée → coût maximal retenu, jamais de seconde génération.
          if (!t.sent || t.rejected || refused(status)) markReleased(e, t);
        }
        // Échec après le départ de la demande au fournisseur : l'appel a eu lieu, il est tracé (coût inconnu = 0, signalé).
        if (t.provider && !t.recorded) {
          // Le journal de l'appel garde la cause du réseau (« Connection error. » seul ne dit pas ce qui a coupé) ; le
          // message montré au client, lui, ne change pas.
          const msg = messageAvecCause(e0);
          recordCall({ userId: t.ctx!.userId, projectId: t.ctx!.projectId, jobId: t.ctx!.jobId, task, provider: t.provider, requestedModel: t.model ?? "", unit: t.unit ?? "image", latencyMs: t.started ? Date.now() - t.started : null, usageKey: t.ctx!.usageKey ?? null, estimated: true, status: /délai|timeout|timed out/i.test(msg) ? "timeout" : "error", errorKind: `${(e as Error)?.name ?? "Error"}: ${redact(msg).slice(0, 400)}` , ...brainCols(t.ctx), ...routingCols(t) });
        }
        throw e;
      } finally {
        if (t.reservation) finishOperationRecovery(t.reservation);
        else if (previous) finishOperationRecovery(previous.id);
      }
    });
  };
}

/**
 * Erreur définitive d'une génération au résultat incertain : le coût maximal est retenu, aucune nouvelle tentative
 * automatique (ni par la file de tâches, ni par un secours). Ce texte reste au Studio ; le client lit la phrase de SINA
 * (`phrase-pour-le-client.ts`), sans fournisseur, modèle ni consigne.
 */
export function uncertainMediaError(e: unknown, t: Pick<MediaTrace, "provider" | "model"> & Partial<Pick<MediaTrace, "task">>): PermanentError {
  const why = redact(String((e as Error)?.message ?? e)).slice(0, 200);
  const who = t.provider ? `${t.provider}${t.model ? `:${t.model}` : ""}` : "fournisseur";
  const out = new PermanentError(L(`Résultat incertain chez ${who} (${why}) : impossible de savoir si ce travail est terminé. Par prudence, le coût maximal est retenu et rien n'est relancé tout seul. À vérifier chez ${who} avant de recommencer.`, `Uncertain result at ${who} (${why}): we can't tell whether this work is finished. To be safe, the maximum cost is kept and nothing restarts on its own. Check with ${who} before trying again.`));
  const status = (e as { status?: unknown })?.status;
  // La nature de l'appel (image ou vidéo) : la phrase de SINA au client le dit, sans rien de technique.
  return Object.assign(out, { cause: e, uncertain: true, nature: t.task === "video_generation" ? "video" : "image", ...(typeof status === "number" ? { status } : {}) });
}

/** Refus net du fournisseur (4xx hors délai) : rien n'a été produit ni facturé. 5xx, 408 et coupures : incertain. */
const refused = (status: unknown) => typeof status === "number" && status >= 400 && status < 500 && status !== 408;

/** Clé de stockage de l'image d'origine d'un appel payé (diagnostic) : ai-originals/<projet>/<appel>.<ext>. */
export function paidImageKey(projectId: string, callId: string, data: Buffer): string {
  const ext = data.subarray(0, 4).toString("hex") === "89504e47" ? ".png" : data.subarray(0, 3).toString("hex") === "ffd8ff" ? ".jpg" : data.subarray(8, 12).toString("ascii") === "WEBP" ? ".webp" : ".bin";
  return `ai-originals/${projectId.replace(/[^\w-]/g, "_")}/${callId}${ext}`;
}

/**
 * Toute image PAYÉE est conservée telle que le fournisseur l'a renvoyée, sous l'identifiant de son appel (ai_calls),
 * avant vectorisation, retouche ou contrôle qualité — même si elle est rejetée ensuite. Elle n'entre pas dans la
 * bibliothèque du client (jamais réutilisée automatiquement) : elle sert au diagnostic. Ne fait jamais échouer la
 * génération déjà payée.
 */
function keepPaidImage(t: MediaTrace, out: unknown) {
  if (t.task !== "image_generation" || !t.recorded || !t.callId || !t.ctx?.projectId || !Buffer.isBuffer(out)) return;
  try {
    putFile(paidImageKey(t.ctx.projectId, t.callId, out), out);
  } catch (e) {
    console.warn("[images] original payé non conservé :", (e as Error).message);
  }
}

/** Échec sans coût (réservation rendue) : le secours peut être tenté ; on retient le modèle qui a échoué. */
function markReleased(e: unknown, t: MediaTrace) {
  if (e && typeof e === "object") Object.assign(e as object, { mediaReleased: true, mediaFailed: t.provider && t.model ? `${t.provider}:${t.model}` : null });
}

/**
 * Relais en cours : modèle en échec écarté, et SEUL le secours choisi par l'administration peut être appelé.
 * `force` : relais de QUALITÉ (logos) — le modèle `only` est appelé directement s'il est utilisable et compatible.
 */
const mediaExclude = new AsyncLocalStorage<{ exclude: string[]; only: string; force?: boolean;quoted?:boolean }>();

/** Secours utilisable pour cet usage (sinon ce type) : confirmé, tarifé, clé active, adaptateur réel (coût couvert). */
function usableBackup(kind: MediaKind, usage?: MediaUsage): { provider: string; model: string } | null {
  if (usage === "logo") return null;
  const b = usage ? usageBackup(usage) : mediaBackup(kind);
  const m = b ? mediaModel(b.provider, b.model) : null;
  return b && m && mediaStatus(m).usable ? b : null;
}

/**
 * Secours en cas d'échec SANS COÛT du principal (refus ou panne du fournisseur, réservation rendue) : la même
 * génération est relancée une fois, le modèle en échec étant écarté. Le secours passe par sa propre réservation
 * (son coût maximal est couvert avant l'envoi). Un résultat incertain (coût retenu) n'est jamais relancé.
 */
function withMediaBackup<A extends [Ctx, ...any[]], R>(kind: MediaKind, fn: (...a: A) => Promise<R>, opts: { usage?: (...a: A) => MediaUsage | undefined; providers?: string[] } = {}): (...a: A) => Promise<R> {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (e) {
      const failed = (e as { mediaReleased?: boolean; mediaFailed?: string | null }) ?? {};
      // Secours de l'USAGE de la génération (logo, image produit…), sinon celui du type.
      const backup = usableBackup(kind, opts.usage?.(...args));
      if (!failed.mediaReleased || !failed.mediaFailed || !backup || `${backup.provider}:${backup.model}` === failed.mediaFailed || mediaExclude.getStore()) throw e;
      // Chemin branché pour certains fournisseurs seulement (retouche par masque : OpenAI).
      if (opts.providers && !opts.providers.includes(backup.provider)) throw e;
      try {
        return await mediaExclude.run({ exclude: [failed.mediaFailed], only: `${backup.provider}:${backup.model}` }, () => fn(...args));
      } catch (e2) {
        // Secours inutilisable pour cette demande (aucun appel parti) : l'erreur réelle du principal est gardée,
        // jamais remplacée par un « aucun fournisseur » trompeur.
        if (!(e2 as { mediaReleased?: boolean }).mediaReleased && !(e2 as { mediaFailed?: string }).mediaFailed) throw e;
        throw e2;
      }
    }
  };
}

/** Reste du budget IA du compte (micro-euros) pour le mode automatique, null si inconnu. */
function budgetLeft(userId?: string): number | null {
  try {
    return userId ? balance(userId).available : null;
  } catch {
    return null;
  }
}

/** Modèle à appeler chez ce fournisseur pour la génération en cours (choix tracé, sinon modèle historique). */
function pickModel(provider: string, kind: MediaKind): string {
  const t = mediaTrace.getStore();
  if (kind === "image" && t?.usage === "logo") { if (provider !== REQUIRED_LOGO_PROVIDER) throw new PermanentError(L("Ce service d'IA n'a pas le droit de dessiner les logos.", "This AI service isn't allowed to draw logos.")); return REQUIRED_LOGO_MODEL; }
  return modelForProvider(provider, kind, t?.choice ?? null, t?.usage);
}

/** Intervalles d'interrogation des générations longues (réduits dans les tests). */
export const mediaPoll = { veoMs: 10_000, falVideoMs: 6000, falImageMs: 3000, wanMs: 8000, directMs: 8000 };

/** Marge prudente sur le coût d'une génération (jetons d'image variables selon la taille et la qualité). */
const MEDIA_MAX_FACTOR = 1.25;
/** Même borne que la réservation native ; les devis ne peuvent pas promettre un plafond inférieur. */
export const mediaReservationMaxMicro=(micro:number)=>Math.ceil(micro*MEDIA_MAX_FACTOR*FX_SAFETY*Math.max(1,getJsonSetting<number>("billing.markup",1)));

/**
 * Avant une génération : quota du forfait (message clair s'il est épuisé), plafond de la tâche, puis réservation
 * atomique du coût MAXIMAL sur le budget du compte. Rien ne part si le maximum ne peut pas être couvert.
 */
function gate(ctx: Ctx, micro: number, media: "image" | "video", provider: string, model: string) {
  const t = mediaTrace.getStore();
  if (!t) throw new PermanentError("génération hors suivi de réservation");
  if (t.previous) {
    if (t.previous.provider !== provider || t.previous.model !== model) operationPending();
    Object.assign(t, { reservation: t.previous.id, provider, model, unit: media === "video" ? "video_second" : "image", started: Date.now(), sent: true });
    return;
  }
  // Une ancienne tâche déjà facturée reste récupérable. Une nouvelle réservation doit utiliser un modèle en service.
  const mm = mediaModel(provider, model);
  if (mm && shutDown(mm)) throw new PermanentError(L(`Le modèle ${model} n'existe plus chez son service d'IA. Choisissez-en un autre dans l'administration.`, `The ${model} model no longer exists at its AI service. Choose another one in the administration.`));
  if (mm?.adapter === "direct_video" && mm.adminConfirm && !mediaStatus(mm).confirmed)
    throw new PermanentError(L(`Modèle vidéo à confirmer dans l’administration : ${model}.`, `Confirm the video model in administration: ${model}.`));
  assertStrategyInputsCurrent(ctx.projectId);
  // Droits du compte vérifiés à chaque génération (forfait, budget), dans une tâche de fond ou non.
  assertAiAllowed(ctx.userId, ctx.projectId);
  const q = quotaFor(media);
  if (q) assertQuota(ctx.userId, q);
  const max = mediaReservationMaxMicro(micro);
  // Une image refaite à la charge du Studio ne regarde que la borne du Studio de la tâche (deux plafonds).
  assertUnderCostCap(max, chargeDuStudio());
  // Hors trace (appel direct, jamais en pratique) : la génération serait sans suivi de réservation — refusée.
  t.reservation = reserve(ctx.userId, max, { task: t.task, provider, model, jobId: ctx.jobId, projectId: ctx.projectId, usageKey: ctx.usageKey, requestHash: t.requestHash });
  const priced = requirePrice(provider, model);
  Object.assign(t, { provider, model, unit: media === "video" ? "video_second" : priced.unit === "tokens" ? "tokens" : "image", started: Date.now() });
}

/** La demande part chez le fournisseur (à partir d'ici, un échec sans réponse d'erreur est incertain). */
function sent() {
  const t = mediaTrace.getStore();
  if (t) t.sent = true;
}
const providerFetch: typeof fetch = (input, init) => {
  const url=new URL(typeof input==="string"?input:input instanceof URL?input.href:input.url);
  const headers=new Headers(init?.headers??(input instanceof Request?input.headers:undefined));
  if(headers.has("x-goog-api-key")&&url.origin!=="https://generativelanguage.googleapis.com"&&!DIRECT_ORIGINS.vertex.test(url.origin))throw new PermanentError(L("L'adresse envoyée par le service d'IA n'est pas sûre : elle a été refusée.", "The address sent by the AI service isn't safe: it was refused."));
  if(/^Key /i.test(headers.get("authorization")??"")&&url.origin!=="https://queue.fal.run")throw new PermanentError(L("L'adresse envoyée par le service d'IA n'est pas sûre : elle a été refusée.", "The address sent by the AI service isn't safe: it was refused."));
  sent();
  return fetch(input, {...init,redirect:"error"});
};
/** Refus explicite du fournisseur (clé, requête, quota) : rien n'a été produit, la réservation est rendue. */
function refusal<E extends Error>(e: E): E {
  const t = mediaTrace.getStore();
  if (t) t.rejected = true;
  return e;
}

/**
 * Réponse HTTP en erreur d'une génération SYNCHRONE (image Gemini). 4xx (sauf 408) = refus net, rien n'est facturé :
 * la réservation est rendue. 5xx ou 408 = résultat INCERTAIN (un relais peut couper après la facturation) : aucun
 * repli automatique, coût maximal retenu puis rendu après réconciliation — même règle que pour OpenAI.
 */
async function providerHttpError(r: Response, label: string): Promise<Error> {
  const detail = (await r.text().catch(() => "")).slice(0, 200);
  if (r.status >= 500 || r.status === 408) return new Error(`${label} ${r.status}${L(" (résultat incertain) : ", " (uncertain result): ")}${detail}`);
  return refusal(new Error(`${label} ${r.status}${L(" : ", ": ")}${detail}`));
}

/** Après une génération : consommation réelle (budget caché) et décompte du quota. */
function recordMedia(u: Parameters<typeof recordUsage>[0] & { /** Détails de mesure d'une image (taille, qualité, images jointes). */ details?: Record<string, unknown> },reportedModel:string|null=null) {
  const t = mediaTrace.getStore();
  const billed = recordUsage(u, { reservationId: t?.reservation ?? null });
  if (t) t.recorded = true;
  const callId = recordCall({ userId: u.userId, projectId: u.projectId, jobId: u.jobId, task: u.task, provider: u.provider, requestedModel: t?.model ?? u.model, servedModel: reportedModel, unit: u.unit as "tokens" | "image" | "video_second", inputTokens: u.unit === "tokens" ? u.inputUnits : 0, outputTokens: u.unit === "tokens" ? u.outputUnits : 0, quantity: u.quantity, latencyMs: t?.started ? Date.now() - t.started : null, costMicro: u.costMicro, estimated: u.estimated, usageKey: u.idempotencyKey ?? null, usageEventId: billed.eventId, billingDedup: billed.dedup, status: "ok" , details: u.details ?? null, ...brainCols(t?.ctx), ...routingCols(t) });
  if (t) t.callId = callId;
  const q = quotaFor(u.task === "video_generation" ? "video" : "image");
  if (q) consumeQuota(u.userId, q, 1, u.idempotencyKey ? `${q}:${u.idempotencyKey}` : null);
}

/**
 * Image générée puis écartée (contrôle de fidélité non concluant, erreur avant l'enregistrement) : jamais montrée
 * au client, elle ne lui coûte pas de visuel. Rend les décomptes faits sous la clé `key` (préfixe des appels).
 * Le coût réel (budget caché) reste comptabilisé.
 */
export function refundMediaQuota(userId: string, key: string, quota: "visuals" | "aiVideos" = "visuals"): number {
  const esc = (v: string) => v.replace(/[\\%_]/g, (c) => `\\${c}`);
  const refs = all<{ ref: string }>("SELECT ref FROM quota_events WHERE user_id = ? AND (ref = ? OR ref LIKE ? ESCAPE '\\')", userId, `${quota}:${key}`, `${quota}:${esc(key)}:%`);
  let n = 0;
  for (const r of refs) if (refundQuota(userId, r.ref)) n++;
  return n;
}

/** Pendant une tâche, un compte sans forfait (découverte gratuite) ne crée ni images ni vidéos par l'IA. */
function mediaAllowed() {
  const u = currentAiUser();
  return currentUserHasAiCredits() && (!u || !!userPlan(u));
}

export function cost(provider: string, model: string, units: { input?: number; output?: number; imageIn?: number; imageOut?: number; images?: number; seconds?: number; draft?: boolean; videoTokens?: number; referenceMP?: number; pixels?: number; references?: number }) {
  // Sans tarif connu, la génération est refusée (sinon elle serait comptée 0 € hors enveloppe).
  const p = requirePrice(provider, model);
  let usd = 0;
  if (p.unit === "tokens") usd = ((units.input ?? 0) * p.inputPerM + (units.imageIn ?? 0) * (p.imageInputPerM ?? p.inputPerM) + (units.output ?? 0) * p.outputPerM + (units.imageOut ?? 0) * (p.imageOutputPerM ?? p.outputPerM)) / 1e6;
  // Image au forfait (Gemini) : prix de l'image produite + jetons d'entrée (texte, images de référence).
  // Image comptée aux jetons réels quand le fournisseur les rend (OpenAI) ; sinon au forfait (Gemini, Alibaba).
  const auJeton = p.unit === "image" && p.outputPerM != null && (units.imageOut ?? 0) > 0;
  if (p.unit === "image") usd = auJeton
    ? ((units.input ?? 0) * (p.inputPerM ?? 0) + (units.imageIn ?? 0) * (p.imageInputPerM ?? p.inputPerM ?? 0) + (units.imageOut ?? 0) * p.outputPerM!) / 1e6
    : imageCostUsd(p, units);
  if (p.unit === "video_second") {
    const bill = videoCostUsd(provider, p, units);
    return { micro: Math.round(bill.usd * usdToEur() * EUR), estimated: bill.estimated };
  }
  return { micro: Math.round(usd * usdToEur() * EUR), estimated: p.unit !== "tokens" && !auJeton };
}

/**
 * Bornes documentées des générations (coût MAXIMAL réservé) :
 *  - OpenAI gpt-image-1 : jetons de sortie par taille et qualité (tableau du fournisseur, au plus 6 240 en « high »),
 *    jetons d'image d'entrée ≤ 1 500 par image (85 + 170 par tuile de 512 px après mise à l'échelle 2 048 / 768),
 *    jetons de texte ≤ octets du texte ; une seule image demandée (`n: 1`).
 *  - Gemini : une image au forfait + entrée ≤ octets du texte + 1 300 jetons par image de référence (tuiles 768 px).
 *  - Veo : facturé à la seconde de vidéo produite ; Veo 3 produit 8 s par défaut → au moins 8 s réservées et comptées.
 *  - fal Kling : durée 5 ou 10 s seulement → arrondie au-dessus, la même valeur est demandée, réservée et comptée.
 */
const OPENAI_OUT_TOKENS: Record<string, Record<string, number>> = {
  high: { "1024x1024": 4160, "1024x1536": 6240, "1536x1024": 6208 },
  medium: { "1024x1024": 1056, "1024x1536": 1584, "1536x1024": 1568 },
};
const OPENAI_IMAGE_IN_TOKENS = 1500;
const GEMINI_IMAGE_IN_TOKENS = 1300;
export const VEO_MIN_BILLED_SECONDS = 8;
const bytes = (t: string) => Buffer.byteLength(t, "utf8");

/**
 * La taille demandée à OpenAI. Pour GPT Image 2.6, le 16:9, le 9:16 et le 4:5 se dessinent directement en 1824 × 1024,
 * 1152 × 2048 et 1088 × 1360 (22 novembre 2026, guide officiel : image plus nette, aucun recadrage ; le 4:5 le 23 décembre
 * 2026, il revenait en 2:3 et perdait un sixième de sa hauteur) ; sinon la taille 3:2 ou 2:3 la plus proche, recadrée
 * ensuite. `taille` : la taille libre d'une photo retouchée (`tailleLibre`), pour les modèles qui les acceptent.
 */
export function openaiSize(model: string, aspect: string, taille?: string | null): string {
  if (taille && /^gpt-image-2\.(5|6)/.test(model) && tailleLibrePermise(taille)) return taille;
  const [aw, ah] = aspect.split(":").map(Number);
  if (/^gpt-image-2\.6/.test(model) && aspect === "16:9") return "1824x1024";
  if (/^gpt-image-2\.6/.test(model) && aspect === "9:16") return "1152x2048";
  if (/^gpt-image-2\.6/.test(model) && aspect === "4:5") return "1088x1360";
  return aw > ah ? "1536x1024" : aw === ah ? "1024x1024" : "1024x1536";
}

/**
 * LA FORMULE OFFICIELLE des jetons d'une image produite par GPT Image 2.5 et 2.6 (calculateur du guide d'OpenAI, recopié
 * le 22 novembre 2026 : docs/studio/couts/03-couts-des-images.md, partie 1.2) : chaque qualité a un nombre de base (low 16,
 * medium 24, high 48, xhigh 64, max 96) ; le grand côté le reçoit, le petit côté ce nombre divisé par le rapport des côtés ;
 * on multiplie les deux, puis par (2 millions + nombre de points) ÷ 4 millions ; pour la 2.6 seulement, encore par 4,2 en
 * « low », 3,3 en « medium », 1 au-delà. « auto » : la plus chère des trois tailles que le modèle peut choisir. null : un
 * autre modèle.
 */
export function jetonsDeSortieGptImage(model: string, size: string, quality: string): number | null {
  const v = /^gpt-image-2\.(5|6)(-|$)/.exec(model);
  if (!v) return null;
  if (size === "auto") return Math.max(...["1024x1024", "1024x1536", "1536x1024"].map((t) => jetonsDeSortieGptImage(model, t, quality) ?? 0));
  const base = ({ low: 16, medium: 24, high: 48, xhigh: 64, max: 96 } as Record<string, number>)[quality];
  const [w, h] = size.split("x").map(Number);
  if (!base || !w || !h) return null;
  const long = Math.max(w, h), court = Math.min(w, h), mult = v[1] === "6" ? (({ low: 4.2, medium: 3.3 } as Record<string, number>)[quality] ?? 1) : 1;
  return Math.ceil(base * Math.ceil(base / (long / court)) * ((2_000_000 + w * h) / 4_000_000) * mult);
}
/** Tarif aux jetons d'un modèle d'images (texte, image jointe, sortie) : la formule officielle s'applique. */
const auxJetons = (p: ReturnType<typeof requirePrice>) => p.unit === "image" ? p.outputPerM != null : p.unit === "tokens";

export function openaiImageMax(model: string, o: { prompt: string; images: number; size: string; quality: "medium" | "high" }) {
  const p = requirePrice("openai", model);
  // GPT Image 2.5 et 2.6 : la formule officielle des jetons, au tarif aux jetons (texte, images jointes, sortie).
  const officiels = auxJetons(p) ? jetonsDeSortieGptImage(model, o.size, o.quality) : null;
  if (officiels != null) return cost("openai", model, { input: bytes(o.prompt), imageIn: OPENAI_IMAGE_IN_TOKENS * o.images, imageOut: officiels + (openaiStreams(model) ? OPENAI_PARTIAL_IMAGES * OPENAI_PARTIAL_TOKENS : 0) }).micro;
  // Tarif « par image » saisi dans l'administration : borne directe (une image demandée).
  // Avec le flux, les aperçus s'ajoutent (≈ 2 × 100 jetons, < 5 % d'une image haute qualité) : +5 % sur le tarif par image.
  if (p.unit === "image") return Math.ceil(cost("openai", model, { images: 1, input: bytes(o.prompt) }).micro * (openaiStreams(model) && OPENAI_PARTIAL_IMAGES > 0 ? 1.05 : 1));
  // Au jeton : seulement pour le modèle dont la table officielle des jetons de sortie est connue.
  // gpt-image-1.5 : mêmes jetons de sortie par taille et qualité (page officielle du modèle : « medium » 1024² = 1 056 ;
  // mesuré en réel : « high » 1024×1536 ≈ 6 240 + aperçus).
  if (model !== "gpt-image-1" && model !== "gpt-image-1.5") throw new PermanentError(L(`Le tarif d'une image avec ${model} n'est pas connu : enregistrez un tarif par image dans l'administration. En attendant, rien n'est créé avec ce modèle.`, `The price of an image with ${model} isn't known: save a price per image in the administration. Until then, nothing is created with this model.`));
  const out = OPENAI_OUT_TOKENS[o.quality]?.[o.size];
  if (!out) throw new PermanentError(L(`Taille d'image ${o.size} sans borne de coût connue : génération bloquée.`, `Image size ${o.size} has no known cost bound: generation blocked.`));
  // Réponse en flux : chaque image partielle est facturée en plus (≈ 100 jetons de sortie).
  const partials = openaiStreams(model) ? OPENAI_PARTIAL_IMAGES * OPENAI_PARTIAL_TOKENS : 0;
  return cost("openai", model, { input: bytes(o.prompt), imageIn: OPENAI_IMAGE_IN_TOKENS * o.images, imageOut: out + partials }).micro;
}

export function geminiImageMax(model: string, o: { prompt: string; images: number }) {
  return cost("google", model, { images: 1, input: bytes(o.prompt) + GEMINI_IMAGE_IN_TOKENS * o.images }).micro;
}

/**
 * Secondes facturées par Veo : Veo 3 produit toujours 8 s (au moins 8 s réservées et comptées) ; Veo 3.1 accepte
 * 4, 6 ou 8 s (`durationSeconds`) : la plus courte qui couvre la demande est demandée, réservée et comptée.
 */
export const veoBilledSeconds = (requested?: number, model = "veo-3.0-generate-001") => {
  const d = mediaModel("google", model)?.durations;
  if (d && d.length > 1) return d.find((x) => x >= Math.ceil(requested ?? 8)) ?? d[d.length - 1];
  return Math.max(VEO_MIN_BILLED_SECONDS, Math.ceil(requested ?? VEO_MIN_BILLED_SECONDS));
};

/** Durée Kling (5 ou 10 s) ; autre modèle fal : durée non bornée de façon fiable → bloqué. */
export function falBilledSeconds(model: string, requested?: number) {
  // Durées acceptées par le modèle (catalogue) : la plus courte qui couvre la demande, sinon la plus longue.
  const d = mediaModel("fal", model)?.durations;
  if (d?.length) return d.find((x) => x >= Math.ceil(requested ?? 5)) ?? d[d.length - 1];
  if (!model.startsWith("fal-ai/kling-video/")) throw new PermanentError(L(`Modèle vidéo fal ${model} sans borne de durée connue : génération bloquée.`, `fal video model ${model} has no known duration bound: generation blocked.`));
  return (requested ?? 5) <= 5 ? 5 : 10;
}

/**
 * Fournisseur d'une génération média choisi par le Router V2 : route de l'administration si sa clé est active, sinon
 * le fournisseur par défaut, sinon un fournisseur de repli qui a VRAIMENT la capacité demandée (image, édition par
 * masque, vidéo). La barrière de qualité reste la même. La décision est attachée à la trace de la génération.
 */
export function routeMedia(task: "image_generation" | "video_generation", inputType?: InputType, need?: Partial<MediaNeed>): RouteDecision | null {
  const d = routeMediaChoisi(task, inputType, need) ?? (task === "image_generation" ? autreFournisseurRegle(need?.usage) : null);
  // Images de SINA : OpenAI seulement (règle du propriétaire : « Images créées par OpenAI pour tout ce que fait SINA »).
  // Seul un outil choisi par le client lui-même dans l'atelier échappe à la règle.
  if (!d || task !== "image_generation" || d.provider === REQUIRED_SOCIAL_IMAGE_PROVIDER || outilChoisiParLeClient()) return d;
  // Une route confirmée par devis ou un secours désigné hors d'OpenAI : refusés, jamais remplacés en silence (leur prix
  // n'est pas celui d'OpenAI).
  if (mediaExclude.getStore()) return null;
  const r = routeDesImagesDeSina(), m = mediaModel(r.provider, r.model), usage = need?.usage;
  const n = { ...(usage ? USAGE_INFO[usage].need : {}), kind: "image", mask: inputType === "mask", ...need } as MediaNeed;
  if (!m || !m.adapter || !mediaStatus(m).usable || incompatibility(m, n)) return null;
  const reason = `images de SINA par OpenAI (règle du propriétaire)${usage ? ` [${usage}]` : ""}`;
  const t = mediaTrace.getStore();
  if (t) { t.choice = { provider: m.provider, model: m.model, role: "primary", reason }; t.routing = { reason, fallback: false, escalation: false }; }
  return { mode: "image", provider: m.provider, model: m.model, tier: "strong", reason, fallback: false, escalation: false, qualityTarget: null };
}
/**
 * Une image dont le réglage vise un autre fournisseur qu'OpenAI, même incapable de la faire : il est de toute façon remplacé
 * (`routeMedia`), il n'empêche donc pas l'image. Avec une clé Alibaba active, une retouche à trois photos jointes était refusée
 * (Qwen-Image n'en prend que deux) alors qu'OpenAI sait la faire. Un modèle d'OpenAI réglé et inutilisable reste respecté : null.
 */
function autreFournisseurRegle(usage?: MediaUsage): RouteDecision | null {
  if (!mediaAllowed() || outilChoisiParLeClient() || usage === "logo" || (usage && usageOff(usage))) return null;
  const { provider, model } = usage ? usagePrimary(usage) : mediaPrimary("image");
  return provider === REQUIRED_SOCIAL_IMAGE_PROVIDER ? null : { mode: "image", provider, model, tier: "strong", reason: "réglage d'un autre fournisseur", fallback: false, escalation: false, qualityTarget: null };
}
function routeMediaChoisi(task: "image_generation" | "video_generation", inputType?: InputType, need?: Partial<MediaNeed>): RouteDecision | null {
  const recovering = mediaTrace.getStore()?.previous;
  if (recovering) {
    const reason = "reprise du résultat déjà engagé";
    const t = mediaTrace.getStore()!;
    t.choice = { provider: recovering.provider, model: recovering.model, role: "primary", reason } as MediaChoice;
    return { mode: task === "video_generation" ? "video" : "image", provider: recovering.provider, model: recovering.model, tier: "strong", reason, fallback: false, escalation: false, qualityTarget: null } as RouteDecision;
  }
  if (!mediaAllowed()) return null;
  const kind: MediaKind = task === "video_generation" ? "video" : "image";
  const t = mediaTrace.getStore();
  const relay = mediaExclude.getStore();
  const exclude = relay?.exclude ?? [];
  const usage = need?.usage;
  if (t && usage) t.usage = usage;
  // Usage coupé par l'administration (retouches produit) : aucun modèle, pas de repli historique.
  if (usage && usageOff(usage)) return null;
  // Usage logo verrouillé : ni secours, ni route historique, ni substitution par une autre génération.
  if (usage === "logo") {
    const m = mediaModel(REQUIRED_LOGO_PROVIDER, REQUIRED_LOGO_MODEL);
    const n = { kind: "image", text: true, ...need } as MediaNeed;
    if (!m?.adapter || !mediaStatus(m).usable || !mediaStatus(m).enabled || incompatibility(m, n)) return null;
    const reason = "modèle logo imposé par le propriétaire";
    if (t) { t.choice = { provider: m.provider, model: m.model, role: "primary", reason }; t.routing = { reason, fallback: false, escalation: false }; }
    return { mode: kind, provider: m.provider, model: m.model, tier: "strong", reason, fallback: false, escalation: false, qualityTarget: null };
  }
  // Le devis, le choix automatique et le secours doivent vérifier le même besoin.
  // L'usage text_video fixe imageToVideo à false même sans autre paramètre.
  const n: MediaNeed = { ...(usage ? USAGE_INFO[usage].need : {}), kind, mask: inputType === "mask", ...need };
  // Relais de qualité (logos) : le modèle désigné, s'il est utilisable (clé, tarif) et capable — sinon rien.
  if (relay?.force||relay?.quoted) {
    const [fp, ...fm] = relay.only.split(":");
    const m = mediaModel(fp, fm.join(":"));
    if (!m || !m.adapter || !mediaStatus(m).usable || relay.quoted&&!mediaStatus(m).enabled || incompatibility(m, n)) return null;
    const choice: MediaChoice = { provider: m.provider, model: m.model, role:relay.quoted?'primary':"backup", reason: `${relay.quoted?'route confirmée par devis':'relais de qualité'}${usage ? ` [${usage}]` : ""}` };
    if (t) {
      t.choice = choice;
      t.routing = { reason: choice.reason, fallback: !relay.quoted, escalation: false };
    }
    return { mode: kind, provider: m.provider, model: m.model, tier: "strong", reason: choice.reason, fallback: !relay.quoted, escalation: false, qualityTarget: null };
  }
  // Routage multimédia : principal de l'administration, secours compatible et couvert, ou mode automatique.
  const choice = selectMedia(n, { exclude, budgetLeftMicro: budgetLeft(t?.ctx?.userId ?? currentAiUser() ?? undefined), mode: relay ? "manual" : undefined });
  // Relais : uniquement le secours désigné (jamais un autre modèle de repli, dont le coût n'aurait pas été validé).
  if (relay && (!choice || `${choice.provider}:${choice.model}` !== relay.only)) return null;
  if (choice) {
    if (t) {
      t.choice = choice;
      t.routing = { reason: choice.reason, fallback: choice.role === "backup" || exclude.length > 0, escalation: false };
    }
    return { mode: kind, provider: choice.provider, model: choice.model, tier: "strong", reason: choice.reason, fallback: choice.role === "backup", escalation: false, qualityTarget: null };
  }
  // Usage réglé explicitement : son choix (principal, secours) est respecté — aucun autre modèle en silence.
  if (usage && usageExplicit(usage)) return null;
  // Vidéo (23 novembre 2026, « le moins cher qui suffit par défaut ») : le défaut du Studio (Veo 3.1 Lite par Vertex) ou
  // ce que l'administration a réglé, jamais l'ancien repli du routeur (il prenait Veo 3.0 de l'API Gemini, ou un autre
  // fournisseur dont la clé se trouvait là). Rien d'utilisable : aucun plan animé, le plan sûr le remplace.
  if (kind === "video") return null;
  // Besoin précis (nom écrit dans l'image, références, son, personnes) : l'ancien routeur ne connaît que « image »
  // ou « vidéo » et pourrait choisir un modèle incapable (ex. un logo payé avec un nom illisible). Aucun repli.
  if (need && (need.text || (need.references ?? 0) > 0 || need.audio || need.people)) return null;
  // Aucun modèle du catalogue ne convient : comportement historique du Router V2 (repli vers un fournisseur capable).
  const custom = getJsonSetting<Partial<Record<string, unknown>>>("ai.routes", {});
  const d = route({ task, inputType, aiActive: true, allowLocal: false, available: (p) => !!activeProviderKey(p) && !exclude.some((x) => x.startsWith(`${p}:`)), overrides: custom[task] ? { [task]: routeFor(task) } : undefined });
  if (d.mode === "none") return null;
  if (t) t.routing = { reason: d.reason, fallback: d.fallback, escalation: d.escalation };
  return d;
}

export function imageProviderAvailable(need?: Partial<MediaNeed>): "openai" | "google" | "fal" | "alibaba" | "bfl" | null {
  const d = routeMedia("image_generation", undefined, need);
  return d && (d.provider === "openai" || d.provider === "google" || d.provider === "fal" || d.provider === "alibaba" || d.provider === "bfl") ? d.provider : null;
}

/** Pourquoi aucune image IA ne peut être faite maintenant (affiché au client et dans le diagnostic). */
export function imageUnavailableReason(usage?: MediaUsage): string | null {
  if (imageProviderAvailable(usage ? { usage } : undefined)) return null;
  if (usage === "logo") return L("Le modèle logo demandé est en attente : vérifier clé OpenAI active, modèle autorisé et plafond par image vérifié. Aucun remplacement automatique.", "Required logo model is pending: verify active OpenAI key, model access and verified per-image bound. No automatic substitute.");
  if (!currentUserHasAiCredits()) return L("IA non active pour ce compte (forfait ou budget IA épuisé)", "AI not active for this account (plan or AI budget used up)");
  const u = currentAiUser();
  if (u && !userPlan(u)) return L("aucun forfait actif : les images IA sont réservées aux forfaits", "no active plan: AI images come with the plans");
  if (usage && usageExplicit(usage)) return L(`le modèle choisi pour « ${USAGE_INFO[usage].label.fr} » (et son secours) n'est pas utilisable : clé, tarif, confirmation ou capacité — voir Administration › Images & Vidéos`, `the model chosen for "${USAGE_INFO[usage].label.en}" (and its backup) is not usable: key, price, confirmation or capability — see Admin › Images & videos`);
  return L("aucun modèle d'images utilisable : la clé OpenAI, qui fait toutes les images du Studio, est absente ou désactivée, ou son tarif manque (Administration › Fournisseurs IA)", "no usable image model: the OpenAI key, which makes all the Studio's images, is missing or disabled, or its price is missing (Admin › AI providers)");
}

/**
 * Parcours d'une image qui montre le produit RÉEL : une vraie photographie publicitaire générée À PARTIR de la photo
 * du produit (référence), le produit intégré à la scène (même lumière, ombre de contact, échelle réelle), comme les
 * publicités de référence du propriétaire. Le produit n'est plus jamais découpé puis collé sur un décor (photo libre
 * ou décor vide généré) : rendu « produit posé devant une photo floue », refusé par le propriétaire.
 * La fidélité au vrai produit est vérifiée ensuite par le contrôle visuel (photo de référence à l'appui).
 *  - modèle choisi pour « Retouches produit » (images produit) ou pour l'usage lui-même (publicités) ;
 *  - seulement un modèle qui accepte une image de référence (OpenAI, Gemini, fal selon le modèle) ;
 *  - null : aucun modèle utilisable (rien n'est généré, la raison est dite ; jamais de gabarit à la place).
 */
export function productImagePath(usage: "product_image" | "ad_visual"): { path: "reference_scene"; usage: MediaUsage } | null {
  const editUsage: MediaUsage = usage === "product_image" ? "product_edit" : usage;
  for (const u of [editUsage, usage] as MediaUsage[]) if (routeMedia("image_generation", undefined, { usage: u, references: 1 })) return { path: "reference_scene", usage: u };
  return null;
}

/** Fournisseur et modèle que prendra une génération de cet usage (affichage, notes de la tâche), null si aucun. */
export function mediaRouteFor(usage: MediaUsage, need: Partial<MediaNeed> = {}): { provider: string; model: string; reason: string } | null {
  const d = routeMedia(USAGE_INFO[usage].kind === "video" ? "video_generation" : "image_generation", need.mask ? "mask" : undefined, { ...need, usage });
  return d ? { provider: d.provider, model: d.model, reason: d.reason } : null;
}

/** Même route native que le devis ; aucun relais automatique hors de son accord. */
export function withQuotedImageRoute<T>(route:{provider:string;model:string},fn:()=>T):T{
  return mediaExclude.run({exclude:[],only:`${route.provider}:${route.model}`,quoted:true},fn);
}
/** Même verrou natif pour les clips : la route consentie interdit tout secours hors de son devis. */
export function withQuotedVideoRoute<T>(route:{provider:string;model:string},fn:()=>T):T{
  return mediaExclude.run({exclude:[],only:`${route.provider}:${route.model}`,quoted:true},fn);
}

type DemandeDePhoto={prompt:string;references:number;aspect:string;quality?:"medium"|"high";/** Taille libre (retouche, cadre agrandi) : la même au devis et à l'envoi. */taille?:string|null};
/** Le prix d'une photographie avant toute marge : la formule de sa réservation, avec le nombre de jetons du texte donné. */
function photoMicro(route:{provider:string;model:string},input:DemandeDePhoto,jetonsTexte:number):number{
  // Qwen (Alibaba) se paie selon la taille demandée et le nombre d'images jointes : comme dans `alibabaImage`, jamais moins.
  const qwen=route.provider==='alibaba'?{pixels:qwenSize(input.aspect).split('*').map(Number).reduce((w,h)=>w*h),references:input.references}:{};
  const texte='x'.repeat(Math.max(0,Math.round(jetonsTexte)));
  return route.provider==='openai'?openaiImageMax(route.model,{prompt:texte,images:input.references,size:openaiSize(route.model,input.aspect,input.taille),quality:input.quality??'high'}):route.provider==='google'?geminiImageMax(route.model,{prompt:texte,images:input.references}):cost(route.provider,route.model,{images:1,input:texte.length,...qwen}).micro;
}
/** Borne d'UNE photographie, mêmes formules que sa réservation native. Aucune grille de prix parallèle. */
export function photoRequestMaxMicro(route:{provider:string;model:string},input:DemandeDePhoto):number{
  return mediaReservationMaxMicro(photoMicro(route,input,Buffer.byteLength(input.prompt,'utf8')));
}
/**
 * Ce que coûte VRAIMENT cette photographie, d'habitude (le « coût probable » montré au client) : la même formule, avec le
 * texte compté en jetons (environ un pour quatre lettres) et sans la marge de la réservation, le coefficient de
 * l'administration compris comme au débit réel. Jamais plus que la borne.
 */
export function photoRequestProbableMicro(route:{provider:string;model:string},input:DemandeDePhoto):number{
  return Math.min(photoRequestMaxMicro(route,input),Math.ceil(photoMicro(route,input,Buffer.byteLength(input.prompt,'utf8')/4)*getJsonSetting<number>("billing.markup",1)));
}

/** Texte d'acheminement réellement ajouté à chaque demande ; inclus aussi dans sa borne de coût. */
export function imageReferencePrompt(text:string,roles:readonly string[]):string{
 // « avoid » : une image montrée pour ne PAS la refaire (les logos déjà créés pour un client). Essai réel du 16 novembre
 // 2026 : jointe comme une référence ordinaire, elle était annoncée « à reproduire fidèlement », et chaque logo sortait
 // comme une copie du précédent.
 return text+(roles.length?'\nTRANSMITTED REFERENCES (ordered): '+roles.map((role,i)=>role==='avoid'?`image ${i+1}: logos already made, shown ONLY so that the new one is completely different (not a model: do not reproduce, retouch or imitate it)`:role==='examples'?`image ${i+1} : exemples de logos que j'aime, seulement comme exemples : n'en recopie aucun`:role==='suite'?`image ${i+1} : la partie de la même page DÉJÀ dessinée, jointe seulement pour garder la même allure (largeur, marges, polices, couleurs) : n'en redessine aucune section`:role.startsWith('depart:')?`image ${i+1} : ${role.slice(7)}, l'image de départ dont parle la demande`:role==='allure'?`image ${i+1} : la même page sur ordinateur, jointe seulement pour les couleurs, les polices et l'allure des photos : n'en reprends jamais la mise en page ni les colonnes`:role==='accueil'?`image ${i+1} : le haut de l'accueil du même site, DÉJÀ dessiné et validé, joint pour ses polices, ses boutons, ses marges et ses couleurs : n'en reprends ni la mise en page, ni les textes, ni les photos`:`image ${i+1}: ${role} (essential, reproduce faithfully)`).join('; '):'');
}

/** Fournisseur du plan vidéo de cet usage (fabricants en direct compris : Vertex, le défaut du Studio), null si aucun. */
export function videoProviderAvailable(usage?: MediaUsage): "google" | "fal" | "alibaba" | "vertex" | "kling" | "byteplus" | "runware" | null {
  const d = routeMedia("video_generation", undefined, usage ? { usage } : undefined);
  return d && (["google", "fal", "alibaba", "vertex", "kling", "byteplus", "runware"] as const).find((x) => x === d.provider) || null;
}

/**
 * Décor peint autour du produit (OpenAI, retouche par masque).
 * `composite` : image PNG du cadre avec le produit déjà placé ;
 * `productMask` : PNG de même taille, opaque là où se trouve le produit ;
 * `consigneEntiere` : la consigne part telle quelle (agrandir le cadre d'une photo), sans la phrase d'un produit posé
 * dans un décor, qui la contredisait (« le produit repose sur la surface… » pour une photo d'intérieur).
 */
async function openaiSceneImpl(ctx: Ctx, input: { composite: Buffer; productMask: Buffer; prompt: string; size: string; usage?: MediaUsage; consigneEntiere?: boolean }) {
  const key = activeProviderKey("openai");
  if (!key) throw new UserFacingError(L("Aucune clé OpenAI configurée pour la génération d'images.", "No OpenAI key configured for image generation."));
  // Router V2 : capacité vérifiée pour l'usage (retouches produit, publicités), décision tracée avec la génération.
  const d = routeMedia("image_generation", "mask", { usage: input.usage ?? "product_edit" });
  if (mediaExclude.getStore() && d?.provider !== "openai") throw new PermanentError(L("Aucun secours capable de retoucher par masque.", "No backup able to do mask editing."));
  const model = pickModel("openai", "image");
  const scenePrompt = input.consigneEntiere ? input.prompt : `${input.prompt} Keep the existing product exactly as it is (shape, colours, label, proportions); only paint the surrounding environment, surface and lighting. The product stands on the surface with a natural contact shadow, the camera height and perspective match the product photo. No text, no extra products.`;
  gate(ctx, openaiImageMax(model, { prompt: scenePrompt, images: 2, size: input.size, quality: "high" }), "image", "openai", model);
  // Le masque OpenAI : zones transparentes = zones à peindre. On rend donc
  // transparent tout ce qui n'est pas le produit.
  const { data, info } = await sharp(input.productMask).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const mask = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0; i < info.width * info.height; i++) {
    const a = data[i * 4 + 3];
    mask[i * 4] = mask[i * 4 + 1] = mask[i * 4 + 2] = 0;
    mask[i * 4 + 3] = a > 8 ? 255 : 0;
  }
  const maskPng = await sharp(mask, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
  const client = openaiClient(key);
  let res: Awaited<ReturnType<typeof openaiImage>>;
  try {
    res = await openaiImage(client, "edit", {
      model,
      image: await toFile(input.composite, "scene.png", { type: "image/png" }),
      mask: await toFile(maskPng, "mask.png", { type: "image/png" }),
      prompt: scenePrompt,
      size: input.size,
      quality: "high",
      n: 1,
      ...openaiBackground({ transparentCap: false }),
    }, sent);
  } catch (e: any) {
    if (e?.status === 401) throw refusal(new PermanentError(L("Clé OpenAI refusée : vérifiez-la dans l'administration.", "OpenAI key rejected: check it in the admin panel.")));
    if (e?.status === 400) throw refusal(new PermanentError(L(`Génération d'image refusée par OpenAI : ${e.message}`, `Image generation rejected by OpenAI: ${e.message}`)));
    throw e;
  }
  const b64 = res.b64;
  if (!b64) throw new Error(L("Réponse d'image vide.", "Empty image response."));
  const u = res.usage ?? {};
  const c = cost("openai", model, { input: u.input_tokens_details?.text_tokens ?? 0, imageIn: u.input_tokens_details?.image_tokens ?? 0, imageOut: u.output_tokens ?? 0 });
  recordMedia({ userId: ctx.userId, projectId: ctx.projectId, jobId: ctx.jobId, task: "image_generation", provider: "openai", model, unit: "tokens", inputUnits: u.input_tokens ?? 0, outputUnits: u.output_tokens ?? 0, quantity: 1, costMicro: c.micro, estimated: !res.usage || cost("openai", model, { input: 0, imageIn: 0, imageOut: u.output_tokens ?? 0 }).estimated, idempotencyKey: ctx.usageKey });
  return Buffer.from(b64, "base64");
}

/**
 * Retouche d'une maquette de site (demande du propriétaire du 8 novembre : « on ne doit pas refaire les maquettes
 * autant de fois, attention à modifier que les détails demandés ») : l'image est envoyée avec la demande ; le Studio
 * recolle ensuite les seules zones demandées sur l'image d'origine (rien d'autre ne bouge). Sans masque : essai réel du
 * 8 novembre, GPT Image 2.5 Flare voyait les zones masquées comme des rectangles noirs et redessinait le reste.
 * `model` : le modèle des maquettes (même route que leur devis, aucun relais).
 */
async function mockupMaskEditImpl(ctx: Ctx, input: { image: Buffer; mask?: Buffer | null; prompt: string; model: string; size: "1024x1024" | "1024x1536" | "1536x1024" }) {
  const key = activeProviderKey("openai");
  if (!key) throw new UserFacingError(L("Aucune clé OpenAI configurée pour la génération d'images.", "No OpenAI key configured for image generation."));
  gate(ctx, openaiImageMax(input.model, { prompt: input.prompt, images: input.mask ? 2 : 1, size: input.size, quality: "high" }), "image", "openai", input.model);
  const client = openaiClient(key);
  let res: Awaited<ReturnType<typeof openaiImage>>;
  try {
    res = await openaiImage(client, "edit", { model: input.model, image: await toFile(input.image, "maquette.png", { type: "image/png" }), ...(input.mask ? { mask: await toFile(input.mask, "mask.png", { type: "image/png" }) } : {}), prompt: input.prompt, size: input.size, quality: "high", n: 1, ...openaiBackground({ transparentCap: false }) }, sent);
  } catch (e: any) {
    if (e?.status === 401) throw refusal(new PermanentError(L("Clé OpenAI refusée : vérifiez-la dans l'administration.", "OpenAI key rejected: check it in the admin panel.")));
    if (e?.status === 400) throw refusal(new PermanentError(L(`Retouche refusée par OpenAI : ${e.message}`, `Edit rejected by OpenAI: ${e.message}`)));
    throw e;
  }
  if (!res.b64) throw new Error(L("Réponse d'image vide.", "Empty image response."));
  const u = res.usage ?? {};
  const c = cost("openai", input.model, { input: u.input_tokens_details?.text_tokens ?? 0, imageIn: u.input_tokens_details?.image_tokens ?? 0, imageOut: u.output_tokens ?? 0 });
  recordMedia({ userId: ctx.userId, projectId: ctx.projectId, jobId: ctx.jobId, task: "image_generation", provider: "openai", model: input.model, unit: "tokens", inputUnits: u.input_tokens ?? 0, outputUnits: u.output_tokens ?? 0, quantity: 1, costMicro: c.micro, estimated: !res.usage || cost("openai", input.model, { imageOut: u.output_tokens ?? 0 }).estimated, idempotencyKey: ctx.usageKey });
  return Buffer.from(res.b64, "base64");
}
/** Borne d'une retouche localisée de maquette (image + masque), mêmes formules que sa réservation. */
export function mockupMaskEditMaxMicro(model: string): number {
  return mediaReservationMaxMicro(openaiImageMax(model, { prompt: "x".repeat(PUBLICATION_PROMPT_MAX_BYTES), images: 2, size: "1024x1536", quality: "high" }));
}

/**
 * Décor vide généré par le modèle de l'usage (images produit, publicités), quel que soit le fournisseur ; le produit
 * réel est composé ensuite par le studio. Aucune image du produit n'est envoyée : les modèles d'image la redessinent
 * presque toujours dans le décor, ce qui donnerait un second produit (réinventé) à côté du vrai.
 */
async function productPlateImpl(ctx: Ctx, input: { prompt: string; aspect: "1:1" | "4:5" | "9:16" | "16:9" | "2:3" | "3:2"; usage?: MediaUsage }) {
  const text = `Photographie d'un décor de prise de vue produit vide, ${input.prompt}. Le centre du premier plan reste vide, plat et dégagé, vu à hauteur d'œil légèrement en plongée (un vrai produit y sera posé plus tard, debout sur cette surface). Format ${input.aspect}. Aucun texte, aucune lettre, aucun logo, aucun produit, aucun emballage, aucune bouteille, aucun appareil, aucune personne, aucune main.`;
  return generateImageImpl(ctx, { text, aspect: input.aspect, reference: null, quality: "high", usage: input.usage ?? "product_image" });
}

/**
 * Photographie publicitaire du produit réel, générée à partir de sa photo (référence) : le produit reproduit à
 * l'identique, intégré à la scène décrite, avec un espace libre pour le titre (ajouté ensuite par le studio).
 * `reference` : photo du produit (détourage posé sur fond blanc, ou packshot).
 */
async function productSceneImpl(ctx: Ctx, input: { prompt: string; aspect: "1:1" | "4:5" | "9:16" | "16:9" | "2:3" | "3:2"; reference: Buffer; textZone?: string | null; usage?: MediaUsage }) {
  const text = productScenePrompt(input);
  const reference = await sharp(input.reference).rotate().flatten({ background: "#FFFFFF" }).jpeg({ quality: 90 }).toBuffer();
  // La vraie photo part à 1536 px, comme pour une retouche : à 768, l'étiquette perdait ses petits mots.
  return generateImageImpl(ctx, { text, aspect: input.aspect, reference, refMax: COTE_DE_LA_PHOTO_RETOUCHEE, quality: "high", usage: input.usage ?? "product_image" });
}

/** Consigne d'une photographie publicitaire du produit réel (référence jointe à la demande). */
export function productScenePrompt(input: { prompt: string; aspect: string; textZone?: string | null }): string {
  // Consigne complète selon la structure du propriétaire (photo du vrai produit) : envoyée telle quelle.
  if (/Aucun objet supplémentaire\.$/.test(input.prompt.trim())) return input.prompt.trim();
  return `Photographie publicitaire professionnelle pour la campagne d'une marque haut de gamme. Scène : ${input.prompt.replace(/\.\s*$/, "")}.
Le produit de l'image de référence est le héros de la photo : le reproduire exactement tel qu'il est (même forme, mêmes proportions, mêmes matières, mêmes couleurs, mêmes détails, même étiquette, même logo, mêmes inscriptions) ; ne pas le redessiner, ne pas changer sa couleur, ne pas ajouter un second produit ni de copie.
Le produit ENTIER est dans le cadre : aucune partie coupée, cachée ou manquante (ex. une montre : le bracelet complet, ses deux brins et la boucle).
Si la photo de référence montre le produit porté, tenu ou dans une scène plus large, ne reprendre que le produit lui-même, posé dans la nouvelle scène.
Ne jamais écrire sur le produit un nom de marque, un mot ou un logo absent de la référence.
Le produit est posé naturellement dans la scène, à sa taille réelle, net, éclairé par la même lumière que la scène, avec une vraie ombre de contact sur la surface où il repose ; faible profondeur de champ derrière lui, jamais un aspect découpé et collé.
Garder un espace dégagé et calme (surface unie) ${input.textZone ? `${input.textZone}` : "d'un côté"}.
Image purement photographique : rien n'est écrit ni ajouté sur l'image.${/présence humaine/i.test(input.prompt) ? "" : " Scène sans aucune présence humaine."} Format ${input.aspect}.`;
}

/**
 * Publication entièrement conçue par l'IA d'images (mise en page, typographie, bouton, produit réel dans sa scène) :
 * le visuel complet d'une publication de réseau social, comme le ferait un directeur artistique. Les textes à écrire
 * sont donnés mot pour mot (vérifiés ensuite par le contrôle) ; `reference` : photo du vrai produit (fidélité).
 */
/**
 * Étape 2 des publications et publicités (choix du propriétaire) : sur la PHOTO déjà créée sans texte,
 * l'IA de l'usage « Texte et logo » (seulement s'il est réglé) pose les textes exacts, le bouton et le vrai logo.
 * La photo est envoyée en grand (1536 px) pour que le produit ne perde rien ; le logo suit en seconde image.
 */
export async function aiTextLayout(ctx: Ctx, input: { prompt: string; aspect: AspectId; image: Buffer; logo?: Buffer | null; people?:boolean }) {
  let receipt:ImageRequestReceipt|undefined;
  const result=await generateImage(ctx, { onRequest:r=>{receipt=r;}, text: publicationPrompt(input.prompt), aspect: input.aspect, reference: null, refMax: 1536, references: [{role:"scene",data:input.image,essential:true},...(input.logo?[{role:"logo" as const,data:input.logo,essential:true}]:[])], quality: "high", strictQuality: true, usage: "text_layout", need: { text: true, people:!!input.people, references: input.logo ? 2 : 1 } });
  if (receipt) imageReceipts.set(result,receipt);
  return result;
}

/** Coût maximal d'une pose de texte et de logo (étape 2), null si aucun modèle n'est utilisable. */
export function textLayoutMaxMicro(): number | null {
  const r = mediaRouteFor("text_layout", { text: true, references: 2 });
  if (!r) return null;
  const prompt = "x".repeat(PUBLICATION_PROMPT_MAX_BYTES);
  const micro = r.provider === "openai" ? openaiImageMax(r.model, { prompt, images: 2, size: "1024x1536", quality: "high" }) : r.provider === "google" ? geminiImageMax(r.model, { prompt, images: 2 }) : cost(r.provider, r.model, { images: 1 }).micro;
  return mediaReservationMaxMicro(micro);
}

/**
 * Maquette de site par l'IA d'images : UNE grande planche (portrait) montrant toutes les pages d'une direction
 * graphique. Le logo et la photo du produit sont envoyés en références (reproduits, jamais réinventés).
 * Même circuit que les autres images : route de l'usage « texte et logo sur les images », réservation, facturation.
 */
export async function aiSiteMockup(ctx: Ctx, input: { prompt: string; logo?: Buffer | null; product?: Buffer | null }) {
  const references = [...(input.logo ? [{ role: "logo" as const, data: input.logo, essential: true }] : []), ...(input.product ? [{ role: "product" as const, data: input.product, essential: true }] : [])];
  return generateImage(ctx, { text: input.prompt, aspect: "2:3", reference: null, refMax: 1024, references, quality: "high", strictQuality: true, usage: "text_layout", need: { text: true, references: references.length } });
}

/**
 * Maquette d'UNE page du site, dessinée en plusieurs images qui se suivent de haut en bas (méthode « dessiner puis
 * coder », essai du 19 novembre 2026, d'après le thème que le propriétaire a fait faire à ChatGPT) : le logo, les
 * photos du site et les morceaux déjà dessinés de la page sont joints en références. Même circuit que les autres images.
 */
export async function aiSitePageMockup(ctx: Ctx, input: { prompt: string; references: { role: "logo" | "scene" | "style" | "suite" | "allure" | "accueil" | `depart:${string}`; data: Buffer }[]; /** L'ordinateur en 2:3 ; le téléphone en portrait étroit (9:16, 29 novembre 2026) ; une seule partie d'une page, en largeur (3:2). */ aspect?: "2:3" | "9:16" | "3:2" }) {
  return generateImage(ctx, { text: input.prompt, aspect: input.aspect ?? "2:3", reference: null, refMax: 1024, references: input.references.map((r) => ({ ...r, essential: true })), quality: "high", strictQuality: true, usage: "text_layout", need: { text: true, references: input.references.length } });
}

/**
 * Photo d'une section du site, créée pour elle (méthode « dessiner puis coder », décision du propriétaire du 19 novembre
 * 2026 : « sina doit forcément faire toutes les images du site en dehors de celle du produit ») : la vraie photo d'un
 * produit mis en scène (à reproduire fidèlement) et le dessin de la page (modèle d'allure) en références.
 */
export async function aiSitePhoto(ctx: Ctx, input: { prompt: string; references: { role: "product" | "style"; data: Buffer }[]; aspect: "1:1" | "2:3" | "3:2" }) {
  // Les images de SINA sont créées par OpenAI (règle du propriétaire) : l'appelant impose la route (withQuotedImageRoute).
  return generateImage(ctx, { text: input.prompt, aspect: input.aspect, reference: null, refMax: 1024, references: input.references.map((r) => ({ ...r, essential: true })), quality: "high", strictQuality: true, usage: "scene", need: { references: input.references.length } });
}

/**
 * UNE DEMANDE D'IMAGE DU CLIENT, PORTÉE TELLE QUELLE (22 décembre 2026, d'après ses mots du 27 novembre : « si elle a l'API
 * d'OpenAI, elle a juste à lui demander […] qu'il va le faire »). Ses mots partent sans rien d'ajouté, avec les images dont
 * il parle, chacune annoncée par son nom. Route des images de SINA (OpenAI), imposée par l'appelant.
 */
export async function aiImageDemandee(ctx: Ctx, input: { demande: string; images: { nom: string; data: Buffer }[]; aspect: AspectId; /** La vraie proportion de l'image de départ. */ taille?: string }) {
  return generateImage(ctx, { text: input.demande, aspect: input.aspect, ...(input.taille ? { taille: input.taille } : {}), reference: null, refMax: 1536, references: input.images.map((im) => ({ role: `depart:${im.nom.replace(/[\r\n;]+/g, " ").slice(0, 80)}` as const, data: im.data, essential: true })), quality: "high", strictQuality: true, usage: "scene", need: { ...(input.images.length ? { references: input.images.length } : {}) } });
}

/**
 * Photo du site recréée en haute définition d'après la maquette choisie (demande du propriétaire du 8 novembre :
 * « OpenAI devra refaire toutes les images du thème en haute résolution pour les inclure, et que ce soit comme les
 * maquettes »). Références : la photo découpée sur la maquette (à reproduire), le logo (s'il figure sur un emballage),
 * la photo du produit (s'il figure sur la photo). Route des maquettes, sans relais (withQuotedImageRoute).
 */
export async function aiSiteImageHd(ctx: Ctx, input: { prompt: string; scene?: Buffer | null; logo?: Buffer | null; product?: Buffer | null; aspect: "1:1" | "4:5" | "9:16" | "16:9" | "2:3" }) {
  // Sans photo de maquette (maquettes en code, 8 novembre) : la photo est créée d'après sa seule description.
  const references = [...(input.scene ? [{ role: "scene" as const, data: input.scene, essential: true }] : []), ...(input.product ? [{ role: "product" as const, data: input.product, essential: true }] : []), ...(input.logo ? [{ role: "logo" as const, data: input.logo, essential: true }] : [])];
  return generateImage(ctx, { text: input.prompt, aspect: input.aspect, reference: null, refMax: 1024, references, quality: "high", strictQuality: true, usage: "scene", need: { references: references.length } });
}

/** La route du dessin des logos : celle de la politique du propriétaire (logo-policy.ts), sans secours. */
export const LOGO_ROUTE: { provider: string; model: string } = { provider: REQUIRED_LOGO_PROVIDER, model: REQUIRED_LOGO_MODEL };

/**
 * Le symbole tiré du logo de la marque (le logo lui-même vient de la méthode des graphistes : aiLogoPlanche, aiLogoFinalise) :
 * usage « logo », donc le modèle imposé par le propriétaire, sans secours ni autre route ; il reçoit seulement le logo dont
 * il est tiré.
 */
export async function aiBoardLogo(ctx: Ctx, input: { prompt: string; logo?: Buffer | null; aspect: "1:1" }) {
  const references = input.logo ? [{ role: "logo" as const, data: input.logo, essential: true }] : [];
  return withQuotedImageRoute(LOGO_ROUTE, () => generateImage(ctx, { text: input.prompt, aspect: input.aspect, reference: null, refMax: 1024, references, quality: "high", strictQuality: true, usage: "logo", need: { text: true, references: references.length } }));
}

// ---------------------------------------------------------------- la méthode des graphistes (24 novembre 2026)

/**
 * Ce qui est gardé avec chaque image de la méthode des graphistes (règle du plan accepté : « le texte envoyé, le modèle,
 * l'identifiant de requête et la consommation sont gardés avec l'image »). Lu par `recuDuLogo(png)` juste après l'appel.
 */
export type RecuDuLogo = { endpoint: string; modele: string; texteEnvoye: string; reglages: Record<string, unknown>; requestId: string | null; usage: unknown; coutMicro: number; dureeMs: number; /** Ce qu'OpenAI dit avoir rendu : qualité, taille, fond, format. */ renvoye?: import("./openai-images").ImageRenvoyee };
const recusDuLogo = new WeakMap<Buffer, RecuDuLogo>();
export const recuDuLogo = (png: Buffer): RecuDuLogo | null => recusDuLogo.get(png) ?? null;

/**
 * LA DEMANDE EXACTE d'une planche de recherche (preuves : docs/studio/essais-logos-api/methode-graphiste-…/phase1.py,
 * six projets, 24 novembre 2026). Mêmes réglages pour les deux modèles, « complexity » seulement pour 2.6 Flare.
 */
export function requeteDePlanche(model: string, prompt: string): Record<string, unknown> & { model: string } {
  const commun = { model, prompt, size: "1536x1024", quality: "medium", background: "opaque", output_format: "png", n: 1 };
  return model === "gpt-image-2.6-flare" ? { ...commun, complexity: "medium" } : commun;
}
/** LA DEMANDE EXACTE d'une finalisation (preuve : finalisation-sans-proprietaire/finaliser.py) ; l'esquisse part dans image[]. */
export function champsDeFinalisation(prompt: string): Record<string, unknown> & { model: string } {
  return { model: LOGO_MODELS.finalisation, prompt, quality: "high", size: "auto", background: "opaque", output_format: "png", n: 1 };
}

/**
 * Borne d'une image de la méthode des graphistes : la formule officielle des jetons (planche « medium » en 1536 × 1024 :
 * 343 jetons sur 2.5 Sunburst, mesuré ; logo fini « high » en taille libre : la plus chère des trois tailles), au tarif aux
 * jetons. Un tarif saisi seulement par image : ce prix-là.
 */
const borneLogo = (model: string, prompt: string, images: number, temps: "recherche" | "finalisation"): number => {
  const p = requirePrice("openai", model), corps = temps === "finalisation" ? champsDeFinalisation(prompt) : requeteDePlanche(model, prompt);
  const sortie = auxJetons(p) ? jetonsDeSortieGptImage(model, String(corps.size), String(corps.quality)) : null;
  return sortie == null ? cost("openai", model, { images: 1, input: bytes(prompt) }).micro : cost("openai", model, { input: bytes(prompt), imageIn: OPENAI_IMAGE_IN_TOKENS * images, imageOut: sortie }).micro;
};
/** Taille au plus d'un texte de logo (planche ou finalisation) : borne le devis. */
export const LOGO_TEXTE_MAX_OCTETS = 6000;
/** Coût MAXIMAL d'une planche de recherche (même calcul que sa réservation), avec la marge de réservation. */
export const logoPlancheMaxMicro = (model: string): number => mediaReservationMaxMicro(borneLogo(model, "x".repeat(LOGO_TEXTE_MAX_OCTETS), 0, "recherche"));
/** Coût MAXIMAL d'une finalisation (une esquisse jointe). */
export const logoFinalisationMaxMicro = (): number => mediaReservationMaxMicro(borneLogo(LOGO_MODELS.finalisation, "x".repeat(LOGO_TEXTE_MAX_OCTETS), 1, "finalisation"));

const erreurOpenAI = (e: any): never => {
  if (e?.status === 401 || e?.status === 403) throw refusal(new PermanentError(L("Clé OpenAI refusée : vérifiez-la dans l'administration.", "OpenAI key rejected: check it in the admin panel.")));
  if (e?.status === 400) throw refusal(new PermanentError(L(`Requête refusée par OpenAI : ${String(e?.message ?? "").slice(0, 300)}`, `Request rejected by OpenAI: ${String(e?.message ?? "").slice(0, 300)}`)));
  // Panne, coupure, délai : résultat incertain, JAMAIS relancé tout seul (le parcours le dit au client).
  throw e;
};

async function logoDirectImpl(ctx: Ctx, input: { temps: "recherche" | "finalisation"; model: string; prompt: string; esquisse?: Buffer }): Promise<Buffer> {
  if (!modelePermisPour(input.temps, "openai", input.model)) throw new PermanentError(L(`Modèle ${input.model} non permis pour la ${input.temps} du logo (logo-policy.ts).`, `Model ${input.model} not allowed for logo ${input.temps}.`));
  if (Buffer.byteLength(input.prompt, "utf8") > LOGO_TEXTE_MAX_OCTETS) throw new PermanentError(L("Texte du logo trop long : rien n'est envoyé.", "Logo text too long: nothing sent."));
  const key = activeProviderKey("openai");
  if (!key) throw new UserFacingError(L("Aucune clé OpenAI configurée pour la génération d'images.", "No OpenAI key configured for image generation."));
  const t = mediaTrace.getStore();
  if (t) t.usage = "logo";
  const fin = input.temps === "finalisation";
  const corps = fin ? champsDeFinalisation(input.prompt) : requeteDePlanche(input.model, input.prompt);
  gate(ctx, borneLogo(input.model, input.prompt, fin ? 1 : 0, input.temps), "image", "openai", input.model);
  const client = openaiClient(key);
  let res: Awaited<ReturnType<typeof openaiImage>>;
  try {
    res = fin
      // multipart : l'esquisse dans image[] (le client OpenAI nomme ainsi un tableau de fichiers), le texte tel quel.
      ? await openaiImage(client, "edit", { ...corps, ...openaiBackground({ transparentCap: false }), image: [await toFile(input.esquisse!, "esquisse.png", { type: "image/png" })] }, sent)
      : await openaiImage(client, "generate", { ...corps, ...openaiBackground({ transparentCap: false }) }, sent);
  } catch (e) { return erreurOpenAI(e); }
  if (!res.b64) throw new Error(L("OpenAI n'a pas renvoyé d'image.", "OpenAI returned no image."));
  const u = res.usage ?? {};
  const billed = cost("openai", input.model, { input: u.input_tokens_details?.text_tokens ?? 0, imageIn: u.input_tokens_details?.image_tokens ?? 0, imageOut: u.output_tokens ?? 0 }).micro;
  recordMedia({ userId: ctx.userId, projectId: ctx.projectId, jobId: ctx.jobId, task: "image_generation", provider: "openai", model: input.model, unit: "tokens", inputUnits: u.input_tokens ?? 0, outputUnits: u.output_tokens ?? 0, quantity: 1, costMicro: billed, estimated: !res.usage, idempotencyKey: ctx.usageKey,
    // Le détail de l'usage (jetons de texte et d'image, en entrée et en sortie) et ce qu'OpenAI dit avoir rendu (qualité,
    // taille, fond, format) : de quoi vérifier le coût après coup. Rien de secret.
    details: { temps: input.temps, texteEnvoye: input.prompt, requestId: res.requestId, reglages: { ...corps, prompt: undefined }, jointes: fin ? 1 : 0, usage: res.usage ?? null, renvoye: res.renvoye } });
  const png = Buffer.from(res.b64, "base64");
  const { prompt: _p, ...reglages } = corps;
  recusDuLogo.set(png, { endpoint: fin ? "POST /v1/images/edits (multipart, image[])" : "POST /v1/images/generations", modele: input.model, texteEnvoye: input.prompt, reglages, requestId: res.requestId, usage: res.usage ?? null, coutMicro: billed, dureeMs: res.ms, renvoye: res.renvoye });
  return png;
}
const logoDirect = traced("image_generation", logoDirectImpl);

/** Une planche de recherche (six esquisses) : POST /v1/images/generations, la demande exacte, sans secours. */
export function aiLogoPlanche(ctx: Ctx, input: { model: string; prompt: string }): Promise<Buffer> {
  return logoDirect(ctx, { temps: "recherche", model: input.model, prompt: input.prompt });
}
/** Le logo fini d'une esquisse choisie : POST /v1/images/edits en multipart, l'esquisse dans image[], le texte tel quel. */
export function aiLogoFinalise(ctx: Ctx, input: { esquisse: Buffer; prompt: string }): Promise<Buffer> {
  return logoDirect(ctx, { temps: "finalisation", model: LOGO_MODELS.finalisation, prompt: input.prompt, esquisse: input.esquisse });
}

// ---------------------------------------------------------------- la méthode des publications (24 novembre 2026)

/**
 * Ce qui est gardé pour refaire une publication de la méthode : l'adresse appelée, les champs envoyés (texte compris), les
 * images jointes (rôle, identifiant, empreinte), la taille reçue, l'identifiant de requête, la consommation, ce qu'OpenAI
 * dit avoir rendu, le coût et la durée. Lu par `recuDePublication(png)` juste après l'appel.
 */
export type RecuDePublication = { adresse: string; champs: Record<string, unknown>; jointes: { role: string; assetId: string | null; sha256: string; octets: number }[]; tailleRecue: string | null; requestId: string | null; usage: unknown; renvoye: import("./openai-images").ImageRenvoyee; coutMicro: number; dureeMs: number };
const recusDePublication = new WeakMap<Buffer, RecuDePublication>();
export const recuDePublication = (png: Buffer): RecuDePublication | null => recusDePublication.get(png) ?? null;
export const ADRESSE_DES_PUBLICATIONS = "POST https://api.openai.com/v1/images/edits (multipart)";
/** LES CHAMPS EXACTS des requêtes de preuve (24 novembre 2026), dans leur ordre ; les images partent dans image[]. */
export function champsDePublication(texte: string, taille: string): Record<string, unknown> & { model: string } {
  return { model: PERMISSION_DES_PUBLICATIONS.model, prompt: texte, quality: "high", size: taille, background: "opaque", output_format: "png", n: 1 };
}
/** Une image jointe est comptée au plus à ce nombre de jetons d'entrée (même borne que les autres images d'OpenAI). */
const jetonsMaxDUneJointe = OPENAI_IMAGE_IN_TOKENS;
const bornePublication = (texte: string, taille: string, jointes: number): number => {
  const sortie = jetonsDeSortieGptImage(PERMISSION_DES_PUBLICATIONS.model, taille, "high");
  if (sortie == null) throw new PermanentError(L("Taille de publication sans borne de coût connue : rien n'est envoyé.", "Post size without a known cost bound: nothing sent."));
  return cost("openai", PERMISSION_DES_PUBLICATIONS.model, { input: bytes(texte), imageIn: jetonsMaxDUneJointe * jointes, imageOut: sortie }).micro;
};
/** Coût MAXIMAL d'une publication de la méthode (même calcul que sa réservation, marge comprise), au texte le plus long permis. */
export function publicationMethodeMaxMicro(format: "1:1" | "4:5" | "9:16", jointes: number): number {
  const taille = ({ "1:1": "1088x1088", "4:5": "1088x1360", "9:16": "1088x1936" } as const)[format];
  return mediaReservationMaxMicro(bornePublication("x".repeat(PUBLICATION_METHODE_TEXTE_MAX_OCTETS), taille, jointes));
}
export const PUBLICATION_METHODE_TEXTE_MAX_OCTETS = 4000;
const TAILLES_DES_PUBLICATIONS = ["1088x1088", "1088x1360", "1088x1936"];

async function publicationMethodeImpl(ctx: Ctx, input: { texte: string; taille: string; logo: { assetId: string | null; data: Buffer }; photos: { assetId: string | null; data: Buffer }[] }): Promise<Buffer> {
  const { provider, model, chemin } = PERMISSION_DES_PUBLICATIONS;
  if (!permisPourLesPublications(chemin, provider, model)) throw new PermanentError(L("Modèle non permis pour les publications (logo-policy.ts).", "Model not allowed for posts."));
  if (!TAILLES_DES_PUBLICATIONS.includes(input.taille)) throw new PermanentError(L(`Taille ${input.taille} hors de la méthode des publications : rien n'est envoyé.`, `Size ${input.taille} outside the post method: nothing sent.`));
  if (!input.logo?.data?.length) throw new PermanentError(L("Aucun logo validé : aucune publication n'est envoyée.", "No approved logo: no post is sent."));
  if (Buffer.byteLength(input.texte, "utf8") > PUBLICATION_METHODE_TEXTE_MAX_OCTETS) throw new PermanentError(L("Texte de la publication trop long : rien n'est envoyé.", "Post text too long: nothing sent."));
  const key = activeProviderKey("openai");
  if (!key) throw new UserFacingError(L("Aucune clé OpenAI configurée pour la génération d'images.", "No OpenAI key configured for image generation."));
  const t = mediaTrace.getStore();
  if (t) t.usage = "social_image";
  const images = [{ role: "logo", ...input.logo }, ...input.photos.map((p) => ({ role: "produit", ...p }))];
  const corps = champsDePublication(input.texte, input.taille);
  gate(ctx, bornePublication(input.texte, input.taille, images.length), "image", provider, model);
  const files = await Promise.all(images.map((im, i) => toFile(im.data, `${i === 0 ? "logo" : `produit-${i}`}.png`, { type: im.data[0] === 137 ? "image/png" : "image/jpeg" })));
  let res: Awaited<ReturnType<typeof openaiImageSansFlux>>;
  // Sans flux, sans complexité, une seule image, aucune reprise automatique (une panne n'est jamais relancée).
  try { res = await openaiImageSansFlux(openaiClient(key), "edit", { ...corps, image: files }, sent); } catch (e) { return erreurOpenAI(e); }
  if (!res.b64) throw new Error(L("OpenAI n'a pas renvoyé d'image.", "OpenAI returned no image."));
  const u = res.usage ?? {};
  const billed = cost("openai", model, { input: u.input_tokens_details?.text_tokens ?? 0, imageIn: u.input_tokens_details?.image_tokens ?? 0, imageOut: u.output_tokens ?? 0 }).micro;
  const jointes = images.map((im) => ({ role: im.role, assetId: im.assetId, sha256: createHash("sha256").update(im.data).digest("hex"), octets: im.data.length }));
  const { prompt: _p, ...reglages } = corps;
  recordMedia({ userId: ctx.userId, projectId: ctx.projectId, jobId: ctx.jobId, task: "image_generation", provider, model, unit: "tokens", inputUnits: u.input_tokens ?? 0, outputUnits: u.output_tokens ?? 0, quantity: 1, costMicro: billed, estimated: !res.usage, idempotencyKey: ctx.usageKey,
    details: { methode: "publications", texteEnvoye: input.texte, requestId: res.requestId, reglages, jointes, usage: res.usage ?? null, renvoye: res.renvoye } });
  const png = Buffer.from(res.b64, "base64");
  const m = await sharp(png).metadata().catch(() => ({ width: undefined, height: undefined }));
  recusDePublication.set(png, { adresse: ADRESSE_DES_PUBLICATIONS, champs: corps, jointes, tailleRecue: m.width && m.height ? `${m.width}x${m.height}` : null, requestId: res.requestId, usage: res.usage ?? null, renvoye: res.renvoye, coutMicro: billed, dureeMs: res.ms });
  return png;
}
const publicationMethode = traced("image_generation", publicationMethodeImpl);
/**
 * UNE publication de la méthode validée : POST /v1/images/edits en multipart, image[] = le logo officiel en premier, puis
 * les vraies photos du produit ; les champs exacts des requêtes de preuve ; plafond, garde-fou et comptage comme toute
 * image ; aucune relance automatique. Rend l'image BRUTE (le recadrage exact se fait ensuite, publications-methode.ts).
 */
export function aiPublicationMethode(ctx: Ctx, input: { texte: string; taille: string; logo: { assetId: string | null; data: Buffer }; photos: { assetId: string | null; data: Buffer }[] }): Promise<Buffer> {
  return publicationMethode(ctx, input);
}

// ---------------------------------------------------------------- la planche de marque (24 novembre 2026)

/**
 * Ce qui est gardé pour refaire une planche de marque : l'adresse, les champs envoyés (texte compris), les images jointes
 * (rôle, identifiant, empreinte), la taille reçue, l'identifiant de requête, la consommation, ce qu'OpenAI dit avoir rendu,
 * le coût et la durée. Lu par `recuDeLaPlanche(png)` juste après l'appel.
 */
export type RecuDeLaPlanche = RecuDePublication;
const recusDeLaPlanche = new WeakMap<Buffer, RecuDeLaPlanche>();
export const recuDeLaPlanche = (png: Buffer): RecuDeLaPlanche | null => recusDeLaPlanche.get(png) ?? null;
export const ADRESSE_DE_LA_PLANCHE = "POST https://api.openai.com/v1/images/edits (multipart)";
/**
 * LES CHAMPS EXACTS des requêtes de preuve (planche-tenon-xhigh, planche-racine-xhigh), dans leur ordre ; image[] = le logo
 * fini choisi, puis la disposition, et rien d'autre.
 */
export function champsDeLaPlanche(texte: string): Record<string, unknown> & { model: string } {
  return { model: PERMISSION_DE_LA_PLANCHE.model, prompt: texte, quality: "xhigh", size: "1536x2304", background: "opaque", output_format: "png", n: 1 };
}
/** Le texte d'une planche (environ 4,8 ko, raisons d'une reprise comprises) : un texte plus long n'est jamais envoyé. */
export const PLANCHE_TEXTE_MAX_OCTETS = 7000;
/** Une image jointe à la planche est comptée au plus à ce nombre de jetons (3 057 mesurés pour les deux : 1 529 chacune). */
const JETONS_MAX_D_UNE_JOINTE_DE_PLANCHE = 2000;
const bornePlanche = (texte: string): number => {
  const sortie = jetonsDeSortieGptImage(PERMISSION_DE_LA_PLANCHE.model, "1536x2304", "xhigh");
  if (sortie == null) throw new PermanentError(L("Planche sans borne de coût connue : rien n'est envoyé.", "Board without a known cost bound: nothing sent."));
  return cost("openai", PERMISSION_DE_LA_PLANCHE.model, { input: bytes(texte), imageIn: JETONS_MAX_D_UNE_JOINTE_DE_PLANCHE * 2, imageOut: sortie }).micro;
};
/** Coût MAXIMAL d'une planche de marque (même calcul que sa réservation, marge comprise), au texte le plus long permis. */
export const plancheDeMarqueMaxMicro = (): number => mediaReservationMaxMicro(bornePlanche("x".repeat(PLANCHE_TEXTE_MAX_OCTETS)));

async function plancheDeMarqueImpl(ctx: Ctx, input: { logo: { assetId: string | null; data: Buffer }; disposition: { nom: string; data: Buffer }; prompt: string }): Promise<Buffer> {
  const { provider, model, chemin } = PERMISSION_DE_LA_PLANCHE;
  if (!permisPourLaPlanche(chemin, provider, model)) throw new PermanentError(L("Modèle non permis pour la planche de marque (logo-policy.ts).", "Model not allowed for the brand board."));
  if (!input.logo?.data?.length) throw new PermanentError(L("Aucun logo fini : aucune planche n'est envoyée.", "No finished logo: no board is sent."));
  if (!input.disposition?.data?.length) throw new PermanentError(L("Disposition manquante : aucune planche n'est envoyée.", "Layout missing: no board is sent."));
  if (Buffer.byteLength(input.prompt, "utf8") > PLANCHE_TEXTE_MAX_OCTETS) throw new PermanentError(L("Texte de la planche trop long : rien n'est envoyé.", "Board text too long: nothing sent."));
  const key = activeProviderKey("openai");
  if (!key) throw new UserFacingError(L("Aucune clé OpenAI configurée pour la génération d'images.", "No OpenAI key configured for image generation."));
  const t = mediaTrace.getStore();
  if (t) t.usage = "logo";
  const corps = champsDeLaPlanche(input.prompt);
  gate(ctx, bornePlanche(input.prompt), "image", provider, model);
  // image[] : le logo, puis la disposition, et rien d'autre (ordre des requêtes de preuve).
  const images = [{ role: "logo", assetId: input.logo.assetId, data: input.logo.data, nom: "logo.png" }, { role: "disposition", assetId: input.disposition.nom, data: input.disposition.data, nom: "disposition.png" }];
  const files = await Promise.all(images.map((im) => toFile(im.data, im.nom, { type: im.data[0] === 137 ? "image/png" : "image/jpeg" })));
  let res: Awaited<ReturnType<typeof openaiImageSansFlux>>;
  // Sans flux, sans complexité, une seule image, aucune reprise automatique (une panne n'est jamais relancée), aucun secours.
  try { res = await openaiImageSansFlux(openaiClient(key), "edit", { ...corps, image: files }, sent); } catch (e) { return erreurOpenAI(e); }
  if (!res.b64) throw new Error(L("OpenAI n'a pas renvoyé d'image.", "OpenAI returned no image."));
  const u = res.usage ?? {};
  const billed = cost("openai", model, { input: u.input_tokens_details?.text_tokens ?? 0, imageIn: u.input_tokens_details?.image_tokens ?? 0, imageOut: u.output_tokens ?? 0 }).micro;
  const jointes = images.map((im) => ({ role: im.role, assetId: im.assetId, sha256: createHash("sha256").update(im.data).digest("hex"), octets: im.data.length }));
  const { prompt: _p, ...reglages } = corps;
  recordMedia({ userId: ctx.userId, projectId: ctx.projectId, jobId: ctx.jobId, task: "image_generation", provider, model, unit: "tokens", inputUnits: u.input_tokens ?? 0, outputUnits: u.output_tokens ?? 0, quantity: 1, costMicro: billed, estimated: !res.usage, idempotencyKey: ctx.usageKey,
    details: { methode: "planche-de-marque", texteEnvoye: input.prompt, requestId: res.requestId, reglages, jointes, usage: res.usage ?? null, renvoye: res.renvoye } });
  const png = Buffer.from(res.b64, "base64");
  const m = await sharp(png).metadata().catch(() => ({ width: undefined, height: undefined }));
  recusDeLaPlanche.set(png, { adresse: ADRESSE_DE_LA_PLANCHE, champs: corps, jointes, tailleRecue: m.width && m.height ? `${m.width}x${m.height}` : null, requestId: res.requestId, usage: res.usage ?? null, renvoye: res.renvoye, coutMicro: billed, dureeMs: res.ms });
  return png;
}
const plancheDeMarque = traced("image_generation", plancheDeMarqueImpl);
/**
 * UNE planche de marque (accord écrit du propriétaire du 24 novembre 2026) : POST /v1/images/edits en multipart, les champs
 * exacts des requêtes de preuve (2.5 Sunburst, xhigh, 1536x2304, fond opaque, png, n 1), image[] = le logo fini choisi puis
 * la disposition ; plafond, garde-fou et comptage comme toute image ; aucun secours ; aucune relance après une panne.
 */
export function aiPlancheDeMarque(ctx: Ctx, input: { logo: { assetId: string | null; data: Buffer }; disposition: { nom: string; data: Buffer }; prompt: string }): Promise<Buffer> {
  return plancheDeMarque(ctx, input);
}

// ---------------------------------------------------------------- la planche en vrai (25 novembre 2026)

/** Ce qui est gardé pour refaire une image de la planche en vrai (même reçu que la planche de marque). */
export type RecuDElementDeLaPlanche = RecuDePublication;
const recusDesElements = new WeakMap<Buffer, RecuDElementDeLaPlanche>();
export const recuDElementDeLaPlanche = (png: Buffer): RecuDElementDeLaPlanche | null => recusDesElements.get(png) ?? null;
/** Les tailles des preuves (lancer.py, refaire-elements.py) : aucune autre n'est envoyée. */
export const TAILLES_DE_LA_PLANCHE_EN_VRAI = ["1088x1088", "1088x1360", "1088x1936", "2048x768", "2304x768", "1520x1024", "768x1712", "912x1088", "1344x1024", "1024x912"] as const;
/** LES CHAMPS EXACTS des requêtes de preuve (lancer.py) : 2.5 Sunburst, high, la taille de l'élément, fond opaque, png, n 1. */
export function champsDElementDeLaPlanche(texte: string, taille: string): Record<string, unknown> & { model: string } {
  return { model: PERMISSION_DE_LA_PLANCHE_EN_VRAI.model, prompt: texte, quality: "high", size: taille, background: "opaque", output_format: "png", n: 1 };
}
export const ELEMENT_TEXTE_MAX_OCTETS = 3000;
/** Une image jointe est comptée au plus à 2 000 jetons (1 793 à 1 884 mesurés pour l'aperçu et le logo ensemble). */
const JETONS_MAX_D_UNE_JOINTE_D_ELEMENT = 2000;
/** La borne d'une image : la formule officielle des jetons, `jetonsDeSortieGptImage(taille, "high")`, au tarif aux jetons. */
const borneElement = (texte: string, taille: string, jointes: number): number => {
  const sortie = jetonsDeSortieGptImage(PERMISSION_DE_LA_PLANCHE_EN_VRAI.model, taille, "high");
  if (sortie == null) throw new PermanentError(L("Image de la planche sans borne de coût connue : rien n'est envoyé.", "Board image without a known cost bound: nothing sent."));
  return cost("openai", PERMISSION_DE_LA_PLANCHE_EN_VRAI.model, { input: bytes(texte), imageIn: JETONS_MAX_D_UNE_JOINTE_D_ELEMENT * jointes, imageOut: sortie }).micro;
};
/** Coût MAXIMAL d'une image de la planche en vrai (même calcul que sa réservation, marge comprise), au texte le plus long. */
export const elementDeLaPlancheMaxMicro = (taille: string, jointes = 3): number => mediaReservationMaxMicro(borneElement("x".repeat(ELEMENT_TEXTE_MAX_OCTETS), taille, jointes));

/**
 * UNE IMAGE JOINTE ALLÉGÉE SANS PERTE (26 novembre 2026, essai réel du torréfacteur, étape 5 : trois coupures de connexion
 * dans le conteneur d'essai, envois de 0,87 à 1,12 Mo, dont 0,72 Mo pour le logo joint à 13 images sur 17). Le PNG est
 * réécrit en compression la plus forte ; il n'est gardé que si chaque point est identique à l'original (même taille, mêmes
 * canaux, mêmes valeurs) et s'il est plus léger. Sinon, l'original part tel quel. Ce que voit le dessinateur ne change pas :
 * seuls les octets envoyés diminuent (de 20 à 35 % mesurés sur les jointes de l'essai). Une image qui n'est pas un PNG part
 * telle quelle.
 */
export async function jointeAllegeeSansPerte(data: Buffer): Promise<Buffer> {
  if (data.length < 8 || data[0] !== 137 || data[1] !== 80) return data;
  try {
    const legere = await sharp(data).png({ compressionLevel: 9, adaptiveFiltering: true, palette: false }).toBuffer();
    if (legere.length >= data.length) return data;
    const [a, b] = await Promise.all([sharp(data).raw().toBuffer({ resolveWithObject: true }), sharp(legere).raw().toBuffer({ resolveWithObject: true })]);
    const memes = a.info.width === b.info.width && a.info.height === b.info.height && a.info.channels === b.info.channels && a.data.equals(b.data);
    return memes ? legere : data;
  } catch { return data; }
}
type JointeDElement = { role: "apercu" | "logo" | "symbole" | "produit"; assetId: string | null; data: Buffer };
async function elementDeLaPlancheImpl(ctx: Ctx, input: { element: string; texte: string; taille: string; jointes: JointeDElement[] }): Promise<Buffer> {
  const { provider, model, chemin } = PERMISSION_DE_LA_PLANCHE_EN_VRAI;
  if (!permisPourLaPlancheEnVrai(chemin, provider, model)) throw new PermanentError(L("Modèle non permis pour la planche en vrai (logo-policy.ts).", "Model not allowed for the full-resolution board."));
  if (!(TAILLES_DE_LA_PLANCHE_EN_VRAI as readonly string[]).includes(input.taille)) throw new PermanentError(L(`Taille ${input.taille} hors des preuves : rien n'est envoyé.`, `Size ${input.taille} not allowed: nothing sent.`));
  if (input.jointes[0]?.role !== "apercu" || !input.jointes[0].data.length) throw new PermanentError(L("L'aperçu doit être la première image : rien n'est envoyé.", "The preview must come first: nothing sent."));
  if (input.jointes.length > 3) throw new PermanentError(L("Trop d'images jointes : rien n'est envoyé.", "Too many images: nothing sent."));
  if (Buffer.byteLength(input.texte, "utf8") > ELEMENT_TEXTE_MAX_OCTETS) throw new PermanentError(L("Texte trop long : rien n'est envoyé.", "Text too long: nothing sent."));
  const key = activeProviderKey("openai");
  if (!key) throw new UserFacingError(L("Aucune clé OpenAI configurée pour la génération d'images.", "No OpenAI key configured for image generation."));
  const t = mediaTrace.getStore();
  if (t) t.usage = "logo";
  const corps = champsDElementDeLaPlanche(input.texte, input.taille);
  gate(ctx, borneElement(input.texte, input.taille, input.jointes.length), "image", provider, model);
  // Les jointes allégées sans perte (mêmes points, moins d’octets) : ce sont elles qui partent et qui sont comptées au reçu.
  const envoyees = await Promise.all(input.jointes.map(async (im) => ({ ...im, avant: im.data.length, data: await jointeAllegeeSansPerte(im.data) })));
  const files = await Promise.all(envoyees.map((im) => toFile(im.data, `${im.role}.png`, { type: im.data[0] === 137 ? "image/png" : "image/jpeg" })));
  let res: Awaited<ReturnType<typeof openaiImageSansFlux>>;
  // Sans flux, une seule image, aucune reprise automatique (une panne n'est jamais relancée), aucun secours.
  try { res = await openaiImageSansFlux(openaiClient(key), "edit", { ...corps, image: files }, sent); } catch (e) { return erreurOpenAI(e); }
  if (!res.b64) throw new Error(L("OpenAI n'a pas renvoyé d'image.", "OpenAI returned no image."));
  const u = res.usage ?? {};
  const billed = cost("openai", model, { input: u.input_tokens_details?.text_tokens ?? 0, imageIn: u.input_tokens_details?.image_tokens ?? 0, imageOut: u.output_tokens ?? 0 }).micro;
  const jointes = envoyees.map((im) => ({ role: im.role, assetId: im.assetId, sha256: createHash("sha256").update(im.data).digest("hex"), octets: im.data.length, ...(im.avant !== im.data.length ? { octetsAvantAllegement: im.avant } : {}) }));
  const { prompt: _p, ...reglages } = corps;
  recordMedia({ userId: ctx.userId, projectId: ctx.projectId, jobId: ctx.jobId, task: "image_generation", provider, model, unit: "tokens", inputUnits: u.input_tokens ?? 0, outputUnits: u.output_tokens ?? 0, quantity: 1, costMicro: billed, estimated: !res.usage, idempotencyKey: ctx.usageKey,
    details: { methode: "planche-en-vrai", element: input.element, texteEnvoye: input.texte, requestId: res.requestId, reglages, jointes, usage: res.usage ?? null, renvoye: res.renvoye } });
  const png = Buffer.from(res.b64, "base64");
  const m = await sharp(png).metadata().catch(() => ({ width: undefined, height: undefined }));
  // Le reçu complet : l'adresse, les champs, les jointes, la taille reçue, l'identifiant, la consommation, le coût, la durée.
  recusDesElements.set(png, { adresse: ADRESSE_DE_LA_PLANCHE, champs: corps, jointes, tailleRecue: m.width && m.height ? `${m.width}x${m.height}` : null, requestId: res.requestId, usage: res.usage ?? null, renvoye: res.renvoye, coutMicro: billed, dureeMs: res.ms });
  return png;
}
const elementDeLaPlanche = traced("image_generation", elementDeLaPlancheImpl);
/**
 * UNE image de la planche en vrai : POST /v1/images/edits en multipart, image[] = l'aperçu, puis le logo s'il y est, puis
 * la photo du produit ; 2.5 Sunburst, high, la taille de l'élément, fond opaque, png, n 1 ; plafond, garde-fou et comptage
 * comme toute image ; aucun secours ; aucune relance après une panne. Rend l'image BRUTE (le format final est fait ensuite).
 */
export function aiElementDeLaPlanche(ctx: Ctx, input: { element: string; texte: string; taille: string; jointes: JointeDElement[] }): Promise<Buffer> {
  return elementDeLaPlanche(ctx, input);
}

/** Coût maximal d'une maquette de site (une planche), null si aucun modèle n'est utilisable. */
export function siteMockupMaxMicro(references = 2): number | null {
  const r = mediaRouteFor("text_layout", { text: true, references });
  if (!r) return null;
  const prompt = "x".repeat(PUBLICATION_PROMPT_MAX_BYTES);
  const micro = r.provider === "openai" ? openaiImageMax(r.model, { prompt, images: references, size: "1024x1536", quality: "high" }) : r.provider === "google" ? geminiImageMax(r.model, { prompt, images: references }) : cost(r.provider, r.model, { images: 1 }).micro;
  return mediaReservationMaxMicro(micro);
}

export const prepareImageReference=(data:Buffer,max=768)=>sharp(data).rotate().resize(max,max,{fit:"inside",withoutEnlargement:true}).png().toBuffer();

export const PUBLICATION_PROMPT_MAX_BYTES=24000;

export type ImageRequestReceipt = {provider:string;requestedModel:string;aspect:string;quality:string;nativeSize:string|null;prompt:string;references:{role:string;sha256:string;bytes:number}[]};
const imageReceipts=new WeakMap<Buffer,ImageRequestReceipt>();
export const imageRequestReceipt=(b:Buffer)=>imageReceipts.get(b);
const referenceDataUri=(b:Buffer)=>`data:image/${b[0]===137?"png":"jpeg"};base64,${b.toString("base64")}`;

function publicationPrompt(prompt: string) {
  if (bytes(prompt) > PUBLICATION_PROMPT_MAX_BYTES-2048) throw new UserFacingError(L("La description de l'image est trop longue. Raccourcissez-la avant de lancer : rien n'a été coupé ni envoyé.", "The image description is too long. Shorten it before starting: nothing was cut or sent."));
  return prompt;
}

export async function aiPostImage(ctx: Ctx, input: { prompt: string; aspect: AspectId; reference: Buffer | null; logo?: Buffer | null; previous?: Buffer | null; people?:boolean; photoOnly?:boolean }) {
  // Logo de la marque transmis en seconde image de référence : l'IA le reproduit au lieu de l'inventer.
  let receipt:ImageRequestReceipt|undefined;
  const result=await generateImage(ctx, { onRequest:r=>{receipt=r;}, text: publicationPrompt(input.prompt), aspect: input.aspect, reference: null, references: [...(input.reference ? [{role:"product" as const,data:input.reference,essential:true}]:[]),...(input.logo?[{role:"logo" as const,data:input.logo,essential:true}]:[]),...(input.previous?[{role:"style" as const,data:input.previous,essential:true}]:[])], quality: "high", strictQuality: true, usage: "social_image", need: { text: !input.photoOnly,people:!!input.people } });
  if (receipt) imageReceipts.set(result,receipt);
  return result;
}

/**
 * Retouche par l'IA d'une photo déjà livrée (publicité, publication) : la photo est envoyée telle quelle avec la
 * demande du client ; seul ce qui est demandé change (composition, produit, lumière gardés). Même format que la
 * photo d'origine : le cadrage de la création reste valable.
 */
async function editPhotoImpl(ctx:Ctx,input:PhotoEditInput){return generateImageImpl(ctx,photoEditRequest(input));}

/**
 * Produit incomplet sur la photo du client (partie hors cadre, perdue dans l'ombre, cachée) : l'IA d'images refait le
 * MÊME produit en entier, de face ou du même angle, sur un fond clair uni — seule la partie manquante est ajoutée,
 * dans la continuité exacte de ce qui se voit (formes, matières, couleurs, coutures, inscriptions).
 */
export function completeProductPrompt(missing?: string | null): string {
  return `Retouche de photographie produit. La photo jointe montre un vrai produit qui n'est PAS entièrement visible : ${missing?.trim() ? `partie manquante : ${missing.replace(/"/g, "'").slice(0, 200)}` : "une partie sort du cadre, se perd dans l'ombre ou est cachée"}.
Refaire exactement le même produit, complet et entièrement visible : même angle de prise de vue et même position que sur la photo, l'objet entier dans le cadre avec de larges marges, sur un fond clair neutre et uni, lumière douce de studio, ombre douce et naturelle dessous.
Garder chaque détail visible exactement comme sur la photo (forme, proportions, matières, couleurs, couleur et finition du métal, coutures, chiffres, marquages et inscriptions) ; un métal poli garde sa couleur (un acier argenté ne devient jamais noir ni gris anthracite). Ajouter seulement la partie manquante, dessinée dans la continuité naturelle de ce qui se voit, y compris sa partie de fermeture (pour une montre : le bracelet fermé en boucle comme porté, avec sa boucle ou son fermoir visible ; pour un sac : les deux anses…). Ne pas redessiner, ni restyler, ni simplifier le produit, ne changer aucune couleur, n'inventer aucun logo, nom de marque ni mot, n'ajouter ni second produit, ni accessoire, ni texte, ni main, ni personne. Photoréaliste. Format carré.`;
}

async function completeProductImpl(ctx: Ctx, input: { image: Buffer; missing?: string | null }) {
  return generateImageImpl(ctx, { text: completeProductPrompt(input.missing), aspect: "1:1", reference: input.image, quality: "high", usage: "product_edit" });
}

/** Consigne de retouche d'une photo livrée : la demande du client, rien d'autre ne bouge. */

/**
 * Image d'ambiance d'une activité de services (texte vers image) : lieu, gestes, matériaux, lumière.
 * Consignes d'honnêteté ajoutées à chaque demande : aucun visage identifiable présenté comme un client,
 * aucun texte, logo, diplôme, certificat ni récompense. `reference` : photo réelle de l'activité (ambiance seulement).
 */
/**
 * Consigne d'une image d'ambiance (texte vers image). Formulation POSITIVE (essai réel ARVEN du 16/10 : énumérer
 * « aucune personne, aucune main, aucun visage… aucun diplôme, aucun badge » a fait apparaître une personne et du faux
 * texte) : on décrit ce qui doit être vu ; ce qui est exclu passe par le négatif du modèle.
 */
export function ambiancePrompt(input: { prompt: string; aspect: string; reference?: boolean }): string {
  // Nature morte complète (structure du propriétaire, phrase finale comprise) : envoyée telle quelle.
  if (/Aucun objet supplémentaire\.$/.test(input.prompt.trim())) return input.prompt.trim();
  const closed = /liste fermée/.test(input.prompt);
  return `${input.prompt}
${closed ? "Photographie réaliste et haut de gamme." : "Photographie éditoriale réaliste et haut de gamme, lumière naturelle : le lieu, les objets, les matériaux et la lumière racontent l'histoire."} Image purement photographique : objets et surfaces vierges, rien n'est écrit sur l'image.${/présence humaine/i.test(input.prompt) ? "" : " Scène sans aucune présence humaine."} Format ${input.aspect}.${input.reference ? " La photo de référence montre la vraie activité : s'en servir seulement pour l'ambiance, les couleurs et le genre de lieu." : ""}`;
}

export async function ambianceImage(ctx: Ctx, input: { prompt: string; aspect: "1:1" | "4:5" | "9:16" | "16:9" | "2:3" | "3:2"; reference?: Buffer | null; usage?: MediaUsage; /** Exclusions propres à la scène (négatif technique : le produit lui-même). */ negative?: string }) {
  const text = ambiancePrompt({ prompt: input.prompt, aspect: input.aspect, reference: !!input.reference });
  return generateImage(ctx, { text, aspect: input.aspect, reference: input.reference ?? null,...(input.reference?{references:[{role:'style' as const,data:input.reference,essential:true}]}:{}), quality: "high", usage: input.usage ?? "scene", ...(input.negative ? { negative: input.negative } : {}) });
}

/**
 * Symbole de logo dessiné par l'IA d'images (meilleure en dessin que le modèle de texte) : forme plate d'une seule
 * couleur sur fond blanc, sans texte, pensée pour être vectorisée. `reference` : photo du produit (silhouette à styliser).
 */
export async function logoSymbolImage(ctx: Ctx, input: { concept: string; reference?: Buffer | null }) {
  // Consigne en français (règle du propriétaire pour les modèles d'images), concrète, sans texte à écrire.
  const text = `Dessine un seul symbole de logo, à plat, façon vectorielle (signe de la marque) : ${input.concept}
Règles : une seule forme noire pleine (ou trois formes noires épaisses au plus) sur un fond blanc pur, centrée, avec des marges généreuses. Des formes géométriques simples et franches, reconnaissables à 16 pixels : traits épais, aucun trait fin, aucun dégradé, aucune ombre, aucune texture, aucun cadre autour de l'image, aucun relief 3D, aucune maquette. Absolument aucun texte, aucune lettre, aucun chiffre, aucun mot. Pense comme un designer de marques confirmé : un signe porteur de sens, tiré de l'idée ; un objet du métier est bienvenu s'il est stylisé avec intention, jamais en image de banque. Intemporel, singulier.${input.reference ? " La photo de référence sert seulement de contexte : ne la recopie pas." : ""}`;
  return generateImage(ctx, { text, aspect: "1:1", reference: input.reference ?? null, quality: "medium", usage: "logo" });
}

/**
 * Logo complet (symbole + nom) dessiné par l'IA d'images, d'après le brief détaillé du directeur artistique.
 * Fond transparent (OpenAI) ; avec Gemini, fond blanc retiré ensuite.
 */
export async function fullLogoImage(ctx: Ctx, input: { brief: string; name: string; descriptor?: string; tagline?: string; colors?: string[] }) {
  // Consigne en français (règle du propriétaire) ; seuls les textes à écrire dans le logo sont entre guillemets.
  const text = `Dessine un logo complet et professionnel, tel qu'une grande agence de branding le livrerait (le dessin du logo seul, pas une maquette) : ${input.brief}
${input.colors?.length ? `Couleurs : UNIQUEMENT celles de la marque, ${input.colors.join(", ")} (plus du blanc ou un presque noir si besoin) ; le logo suit la charte graphique.
` : ""}Texte du logo, écrit EXACTEMENT, accents compris : le nom « ${input.name} »${input.descriptor ? ` et, plus petite, la ligne d'activités « ${input.descriptor} »` : ""}${input.tagline ? ` et, en plus petit encore, le slogan de la marque « ${input.tagline} »` : ""}. Aucun autre mot${input.tagline ? "" : ", aucun slogan"}, aucune fausse lettre.
Niveau attendu : un logo moderne et professionnel pour une vraie petite entreprise, original, fait pour cette marque seulement, jamais la copie d'un logo existant. Suis la composition et le style choisis dans le brief. Contours nets, logo centré, marges généreuses, sur un fond transparent ou blanc pur. Aucune maquette, aucun papier, aucun mur, aucune photo en fond, aucun cadre autour de l'image.`;
  return generateImage(ctx, { text, aspect: "1:1", reference: null, quality: logoQuality(), strictQuality: true, usage: "logo", need: { text: true } });
}

/**
 * Logo V2 — logo complet d'un territoire (illustré, minimaliste, typographique, monogramme, emblème, texturé,
 * dégradé…) dessiné par le modèle d'images de l'usage « Logos ». La demande complète vient du moteur Logo V2
 * (style, texte exact) ; haute qualité, fond transparent quand le modèle le permet.
 */
/**
 * Qualité des dessins de logo (décision du propriétaire, 06/11/2026) : « medium » par défaut, environ 4 fois moins cher
 * que « high » ; l'administration peut repasser en haute qualité (`ai.media.quality` → `logo: "high"`).
 */
export function logoQuality(): "medium" | "high" {
  return getJsonSetting<Partial<Record<string, string>>>("ai.media.quality", {}).logo === "high" ? "high" : "medium";
}

export async function logoArtworkImage(ctx: Ctx, input: { prompt: string }) {
  return generateImage(ctx, { text: clampBytes(input.prompt, LOGO_PROMPT_MAX_BYTES), aspect: "1:1", reference: null, quality: logoQuality(), strictQuality: true, usage: "logo", need: { text: true } });
}

/** L'ancien relais de qualité des logos : toujours vide depuis que leurs modèles sont imposés (`logo-policy.ts`). */
export function logoQualityRelay(): { provider: string; model: string } | null {
  return null; // Aucun autre modèle autorisé pour le dessin du logo.

}

/** Logo complet redessiné par le relais de qualité (OpenAI) : même demande, réservation et plafond propres. */
export async function logoArtworkRelayImage(ctx: Ctx, input: { prompt: string }) {
  const relay = logoQualityRelay();
  if (!relay) throw new PermanentError(L("Relais OpenAI indisponible pour les logos (clé OpenAI absente ou désactivée, ou tarif inconnu).", "OpenAI relay unavailable for logos (OpenAI key missing or disabled, or unknown price)."));
  const primary = mediaRouteFor("logo", { text: true });
  return mediaExclude.run({ exclude: primary ? [`${primary.provider}:${primary.model}`] : [], only: `${relay.provider}:${relay.model}`, force: true }, () => logoArtworkImage(ctx, input));
}

/**
 * COMPARATIF DE MODÈLES pour les logos (essai demandé par le propriétaire, 7 novembre 2026) : la MÊME consigne qu'un
 * logo du parcours, dessinée par le modèle désigné, en qualité haute, sur sa route confirmée (aucun relais). Jamais
 * utilisé par le parcours : le dessin des logos reste sur le modèle imposé (logo-policy.ts).
 */
export async function logoComparisonImage(ctx: Ctx, input: { prompt: string; route: { provider: string; model: string } }) {
  return withQuotedImageRoute(input.route, () => generateImage(ctx, { text: clampBytes(input.prompt, LOGO_PROMPT_MAX_BYTES), aspect: "1:1", reference: null, quality: "high", strictQuality: true, usage: "text_layout", need: { text: true } }));
}

/** Coût MAXIMAL d'un logo redessiné par le relais OpenAI (même calcul que sa réservation). null : aucun relais. */
export function logoRelayMaxMicro(): number | null {
  const r = logoQualityRelay();
  if (!r) return null;
  const micro = openaiImageMax(r.model, { prompt: "x".repeat(LOGO_PROMPT_MAX_BYTES), images: 0, size: "1024x1024", quality: "high" });
  return mediaReservationMaxMicro(micro);
}

/** Taille maximale d'une demande de logo complet : borne le coût maximal du devis (jamais dépassé). */
export const LOGO_PROMPT_MAX_BYTES = 3800;
const clampBytes = (t: string, max: number) => {
  if (Buffer.byteLength(t, "utf8") <= max) return t;
  let out = t;
  while (Buffer.byteLength(out, "utf8") > max) out = out.slice(0, -40);
  return out;
};

/**
 * Coût MAXIMAL d'un logo complet, calculé exactement comme la réservation faite avant l'appel (même modèle choisi
 * pour « Logos », même borne de la demande, même majoration) : sert au devis et au plafond de la série. null : aucun
 * modèle d'images utilisable (aucun logo complet possible).
 */
export function logoArtworkMaxMicro(opts: { text?: boolean } = { text: true }): number | null {
  const r = mediaRouteFor("logo", opts.text === false ? {} : { text: true });
  if (!r) return null;
  const prompt = "x".repeat(LOGO_PROMPT_MAX_BYTES);
  const model = r.model;
  const micro = r.provider === "openai" ? openaiImageMax(model, { prompt, images: 0, size: "1024x1024", quality: logoQuality() }) : r.provider === "google" ? geminiImageMax(model, { prompt, images: 0 }) : cost(r.provider, model, { images: 1 }).micro;
  return mediaReservationMaxMicro(micro);
}

/** Coût MAXIMAL d'une publication conçue par l'IA (même calcul que la réservation faite avant l'appel). null : aucun modèle. */
export function aiPostMaxMicro(references = 2,photoOnly=false): number | null {
  const r = mediaRouteFor("social_image", { text: !photoOnly, references });
  if (!r) return null;
  const prompt = "x".repeat(PUBLICATION_PROMPT_MAX_BYTES);
  const micro = r.provider === "openai" ? openaiImageMax(r.model, { prompt, images: references, size: "1024x1536", quality: "high" }) : r.provider === "google" ? geminiImageMax(r.model, { prompt, images: references }) : cost(r.provider, r.model, { images: 1 }).micro;
  return mediaReservationMaxMicro(micro);
}

/**
 * Fond transparent demandé à OpenAI seulement si le modèle le permet (catalogue) : sinon la demande est refusée
 * (ex. GPT Image 2). Le fond blanc est alors retiré par le studio après coup.
 */
const openaiTransparent = (model: string) => !!mediaModel("openai", model)?.caps.transparent;

/** Génération d'image par le fournisseur d'images configuré (Gemini ou OpenAI), décomptée et facturée. */
/**
 * Qualité des images d'un usage (administration : `ai.media.quality`). Publicités : « medium » par défaut — tarif
 * officiel GPT Image 1.5 ≈ 0,05 $ l'image portrait au lieu de ≈ 0,20 $ en « high », pour un rendu publicitaire
 * jugé suffisant (texte et bouton posés ensuite par le studio).
 */
export function imageQuality(usage: MediaUsage | undefined, asked: "medium" | "high"): "medium" | "high" {
  const set = getJsonSetting<Partial<Record<MediaUsage, string>>>("ai.media.quality", {});
  const v = usage ? (set[usage] ?? (usage === "ad_visual" ? "medium" : undefined)) : undefined;
  return v === "medium" || v === "high" ? v : asked;
}

async function generateImageImpl(ctx: Ctx, input0: { text: string; aspect: AspectId | RapportCommun; /** Taille libre demandée à OpenAI (la vraie proportion d'une photo retouchée) ; un autre outil reçoit `aspect`. */ taille?: string | null; reference: Buffer | null; /** Taille maximale de la référence envoyée (768 px par défaut ; photo à mettre en page : plus grande). */ refMax?: number; /** Images de référence en plus (logo de la marque), pour les modèles qui en acceptent plusieurs. */ onRequest?: (receipt:ImageRequestReceipt)=>void; extraRefs?: Buffer[]; references?: { role: "product" | "logo" | "scene" | "style" | "avoid" | "examples" | "suite" | "allure" | "accueil" | `depart:${string}`; data: Buffer; essential: boolean }[]; quality: "medium" | "high"; transparent?: boolean; usage?: MediaUsage; need?: Partial<MediaNeed>; /** Qualité demandée gardée (publication complète conçue par l'IA : texte net). */ strictQuality?: boolean; /** Exclusions en plus pour le négatif du modèle (Qwen-Image). */ negative?: string }) {
  const input = { ...input0, quality: input0.strictQuality ? input0.quality : imageQuality(input0.usage, input0.quality) };
  const typed = input.references ?? [...(input.reference ? [{ role: "product" as const, data: input.reference, essential: true }] : []), ...(input.extraRefs ?? []).map(data => ({ role: "logo" as const, data, essential: true }))];
  // Every supplied reference is required. Routing may reject a model, never silently discard a client's logo.
  const provider = imageProviderAvailable({ ...(input.usage ? { usage: input.usage } : {}), ...input.need, references: typed.length });
  if (!provider) throw new UserFacingError(L("Aucun service d'IA n'est réglé pour créer les images (Google Gemini, OpenAI ou fal.ai).", "No AI service is set up to create images (Google Gemini, OpenAI or fal.ai)."));
  const text = imageReferencePrompt(input.text,typed.map(r=>r.role));
  const rm = input.refMax ?? 768;
  const refs = await Promise.all(typed.map(r => prepareImageReference(r.data,rm)));
  const ref = refs[0] ?? null;
  const extras = refs.slice(1);
  const selected = pickModel(provider, "image");
  const max = mediaModel(provider, selected)?.caps.references ?? 0;
  if (refs.length > max) throw new UserFacingError(`Le modèle ${selected} ne peut pas recevoir les ${refs.length} références essentielles. Aucune référence supprimée.`);
  const [aw, ah] = input.aspect.split(":").map(Number);
  const nativeSize=provider==="openai"?openaiSize(pickModel("openai","image"),input.aspect,input.taille):provider==="alibaba"?qwenSize(input.aspect):null;
  input.onRequest?.({provider,requestedModel:selected,aspect:input.aspect,quality:input.quality,nativeSize,prompt:text,references:refs.map((b,i)=>({role:typed[i].role,sha256:createHash("sha256").update(b).digest("hex"),bytes:b.length}))});
  if (provider === "fal") return falImage(ctx, selected, text, refs, input.aspect);
  if (provider === "bfl") return bflImage(ctx, selected, text, refs, input.aspect);
  if (provider === "alibaba") return alibabaImage(ctx, selected, text, refs, input.aspect, !!input.need?.people, !input.need?.text && !refs.length, input.negative);
  if (provider === "google") {
    const key = activeProviderKey("google")!;
    const model = pickModel("google", "image");
    const gmax = geminiImageMax(model, { prompt: text, images: refs.length });
    gate(ctx, gmax, "image", "google", model);
    const parts: any[] = [{ text }];
    for (const r of refs) parts.push({ inline_data: { mime_type: "image/png", data: r.toString("base64") } });
    const r = await providerFetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: input.aspect, ...(model.startsWith("gemini-3") ? { imageSize: "1K" } : {}) } } }),
    });
    if (r.status === 401 || r.status === 403) throw refusal(new PermanentError(L("Clé Google refusée : vérifiez-la dans l'administration.", "Google key rejected: check it in the admin panel.")));
    if (r.status === 400) throw refusal(new PermanentError(L("Requête refusée par Gemini : ", "Request rejected by Gemini: ") + (await r.text()).slice(0, 300)));
    if (!r.ok) throw await providerHttpError(r, "Gemini");
    const j: any = await r.json();
    const img = j.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData || p.inline_data);
    const b64 = img?.inlineData?.data ?? img?.inline_data?.data;
    if (!b64) throw new Error(L("Gemini n'a pas renvoyé d'image (contenu filtré ou indisponible).", "Gemini returned no image (content filtered or unavailable)."));
    recordMedia({ userId: ctx.userId, projectId: ctx.projectId, jobId: ctx.jobId, task: "image_generation", provider: "google", model, unit: "image", quantity: 1, costMicro: gmax, estimated: true, idempotencyKey: ctx.usageKey },typeof j.modelVersion==="string"?j.modelVersion:null);
    return Buffer.from(b64, "base64");
  }
  const key = activeProviderKey("openai")!;
  const model = pickModel("openai", "image");
  const size = openaiSize(model, input.aspect, input.taille);
  const oaExtras = ref ? extras : [];
  gate(ctx, openaiImageMax(model, { prompt: text, images: ref ? 1 + oaExtras.length : 0, size, quality: input.quality }), "image", "openai", model);
  const client = openaiClient(key);
  // Fond plein pour toute photo, y compris en retouche avec images jointes (panne de transparence du 21 novembre 2026).
  const background = openaiBackground({ transparent: input.transparent, transparentCap: openaiTransparent(model), logo: input.usage === "logo" });
  let res: Awaited<ReturnType<typeof openaiImage>>;
  try {
    res = ref
      ? await openaiImage(client, "edit", { model, image: [await toFile(ref, "reference.png", { type: "image/png" }), ...(await Promise.all(oaExtras.map((b, i) => toFile(b, `reference-${i + 2}.png`, { type: "image/png" }))))], prompt: text, size, quality: input.quality, n: 1, ...background }, sent)
      : await openaiImage(client, "generate", { model, prompt: text, size, quality: input.quality, n: 1, ...background }, sent);
  } catch (e: any) {
    if (e?.status === 401 || e?.status === 403) throw refusal(new PermanentError(L("Clé OpenAI refusée : vérifiez-la dans l'administration.", "OpenAI key rejected: check it in the admin panel.")));
    if (e?.status === 400) throw refusal(new PermanentError(L(`Requête refusée par OpenAI : ${String(e?.message ?? "").slice(0, 300)}`, `Request rejected by OpenAI: ${String(e?.message ?? "").slice(0, 300)}`)));
    throw e;
  }
  const b64 = res.b64;
  if (!b64) throw new Error(L("OpenAI n'a pas renvoyé d'image.", "OpenAI returned no image."));
  const u = res.usage ?? {};
  const billed = cost("openai", model, { input: u.input_tokens_details?.text_tokens ?? 0, imageIn: u.input_tokens_details?.image_tokens ?? 0, imageOut: u.output_tokens ?? 0 }).micro;
  recordMedia({ userId: ctx.userId, projectId: ctx.projectId, jobId: ctx.jobId, task: "image_generation", provider: "openai", model, unit: "tokens", inputUnits: u.input_tokens ?? 0, outputUnits: u.output_tokens ?? 0, quantity: 1, costMicro: billed, estimated: !res.usage || cost("openai", model, { input: 0, imageIn: 0, imageOut: u.output_tokens ?? 0 }).estimated, idempotencyKey: ctx.usageKey, details: { taille: size, qualite: input.quality, jointes: ref ? 1 + oaExtras.length : 0, jetonsImagesJointes: u.input_tokens_details?.image_tokens ?? 0, jetonsTexte: u.input_tokens_details?.text_tokens ?? 0, usage: res.usage ?? null, renvoye: res.renvoye } });
  // Coût réel de cette image transmis au moteur qui l'a demandée (affiché sur la carte de la proposition).
  if (res.usage && !cost("openai", model, { imageOut: u.output_tokens ?? 0 }).estimated) emitMediaProgress({ phase: "billed", atMs: res.ms, streamed: res.streamed, costMicro: billed });
  return Buffer.from(b64, "base64");
}

/**
 * Plan vidéo image-vers-vidéo (Veo via l'API Gemini). Retourne un MP4.
 * `people` : plan avec une personne (UGC) — le prompt est transmis tel quel et Veo 3 génère aussi la voix et le son.
 */
/** Équivalent « rapide » d'un modèle Veo (forfait en qualité standard). */
const FAST_VEO: Record<string, string> = { "veo-3.0-generate-001": "veo-3.0-fast-generate-001", "veo-3.1-generate-preview": "veo-3.1-fast-generate-preview" };

async function veoClipImpl(ctx: Ctx, input: { image: Buffer; prompt: string; aspect: "16:9" | "9:16"; seconds?: number; people?: boolean; model?: string; usage?: MediaUsage }, onWait?: (msg: string) => void) {
  const key = activeProviderKey("google");
  if (!key) throw new UserFacingError(L("Aucune clé Google configurée pour la vidéo.", "No Google key configured for video."));
  // Router V2 : usage (vidéo produit ou UGC), capacité vérifiée, décision tracée.
  routeMedia("video_generation", undefined, { usage: input.usage ?? (input.people ? "ugc_video" : "product_video"), audio: !!input.people, people: !!input.people });
  // Modèle explicite (Video Engine V2, s'il est bien un modèle Veo du catalogue), sinon le choix du routage.
  const chosen = input.model && mediaModel("google", input.model)?.adapter === "veo" ? input.model : pickModel("google", "video");
  // Forfait « Créer » : vidéos en qualité standard (modèle rapide) ; les autres forfaits gardent le modèle réglé.
  const plan = userPlan(ctx.userId, ctx.projectId);
  const model = plan && PLANS[plan].videoQuality === "fast" ? (FAST_VEO[chosen] ?? chosen) : chosen;
  // Veo facture la durée produite : Veo 3 = 8 s (au moins 8 s réservées) ; Veo 3.1 = 4, 6 ou 8 s demandées.
  // Durée TOUJOURS envoyée (rapport 09, point 4) : celle qui est réservée est celle qui est demandée et facturée.
  const seconds = veoBilledSeconds(input.seconds, model);
  gate(ctx, cost("google", model, { seconds }).micro, "video", "google", model);
  const trace = mediaTrace.getStore()!;
  const previous = trace.previous?.provider_receipt ? JSON.parse(trace.previous.provider_receipt) : null;
  let name = previous?.name;
  if (!name) {
    if (trace.previous) operationPending();
    const jpeg = await sharp(input.image).jpeg({ quality: 90 }).toBuffer();
    const start = await providerFetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:predictLongRunning`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        instances: [{ prompt: input.people ? input.prompt : `${input.prompt}. The product must remain exactly identical (shape, label, colors); slow, elegant camera movement; no people in frame; no text overlay.`, image: { bytesBase64Encoded: jpeg.toString("base64"), mimeType: "image/jpeg" } }],
        // Veo 3 n'accepte que « allow_adult » à partir d'une image (« dont_allow » est refusé) : l'absence de personnes passe par la consigne.
        parameters: { aspectRatio: input.aspect, personGeneration: veoPersonGeneration(model, !!input.people), durationSeconds: seconds },
      }),
    });
    if (!start.ok) {
      const err = new PermanentError(L("Veo a refusé la demande : ", "Veo rejected the request: ") + (await start.text()).slice(0, 300));
      throw refused(start.status) ? refusal(err) : err;
    }
    name = (await start.json()).name;
    if (!name) throw new Error("Missing video tracking receipt");
    saveProviderReceipt(trace.reservation!, { name });
  }
  for (let i = 0; i < 90; i++) {
    await new Promise((r) => setTimeout(r, mediaPoll.veoMs));
    onWait?.(L(`Génération du plan vidéo par Veo (${(i + 1) * 10} s)…`, `Veo is generating the video shot (${(i + 1) * 10} s)…`));
    const s = await providerFetch(`https://generativelanguage.googleapis.com/v1beta/${name}`, { headers: { "x-goog-api-key": key } });
    const j: any = await s.json();
    if (j.error) throw new PermanentError(L(`Veo : ${j.error.message}`, `Veo: ${j.error.message}`));
    if (j.done) {
      const uri = j.response?.generateVideoResponse?.generatedSamples?.[0]?.video?.uri;
      if (!uri) throw new PermanentError(L("Veo n'a renvoyé aucune vidéo (contenu filtré).", "Veo returned no video (content filtered)."));
      const c = cost("google", model, { seconds });
      recordMedia({ userId: ctx.userId, projectId: ctx.projectId, jobId: ctx.jobId, task: "video_generation", provider: "google", model, unit: "video_second", quantity: seconds, costMicro: c.micro, estimated: true, idempotencyKey: ctx.usageKey });
      // Garder le nom d'opération permet de retrouver une URL signée sans stocker la clé Google.
      const v = await providerFetch(uri, { headers: { "x-goog-api-key": key } });
      if (!v.ok) throw new Error(L(`Téléchargement Veo impossible (${v.status}).`, `Couldn't download the Veo video (${v.status}).`));
      return Buffer.from(await v.arrayBuffer());
    }
  }
  throw new Error(L("Délai dépassé pour la génération Veo.", "Veo generation timed out."));
}

/**
 * Image d'ouverture d'un plan UGC : une personne générée tient ou utilise le produit réel.
 * Le détourage du produit est fourni en référence (forme, étiquette, couleurs à conserver) ;
 * `persona` (image du premier plan) garde la même personne et le même décor d'un plan à l'autre.
 */
async function ugcFrameImpl(ctx: Ctx, input: { prompt: string; product: Buffer; persona?: Buffer; aspect: "9:16" | "16:9"; subject?: "product" | "service" }) {
  // Image de départ d'un plan UGC : usage « Images produit » (photo du produit réel en référence, une personne).
  const provider = imageProviderAvailable({ usage: "product_image", references: input.persona ? 2 : 1, people: true });
  if (!provider) throw new UserFacingError(L("Aucun service d'IA n'est réglé pour créer la personne de la vidéo (Google Gemini, OpenAI ou fal.ai).", "No AI service is set up to create the person in the video (Google Gemini, OpenAI or fal.ai)."));
  const product = await sharp(input.product).flatten({ background: "#ffffff" }).resize(1024, 1024, { fit: "contain", background: "#ffffff" }).jpeg({ quality: 90 }).toBuffer();
  const persona = input.persona ? await sharp(input.persona).resize(768, 768, { fit: "inside" }).jpeg({ quality: 85 }).toBuffer() : null;
  // Entreprise de services : la première image n'est qu'une référence d'ambiance (lieu, couleurs), pas un produit à tenir.
  const subject = input.subject === "service"
    ? "The first reference image only gives the mood, colors and kind of place of the business: do not copy any person from it, add no text, logo, diploma or certificate. The presenter is not a customer."
    : "The product shown in the first reference image must appear exactly as it is: same shape, proportions, label, logo, text and colors; do not redesign it, do not add another product.";
  const text = `${input.prompt}
${subject}${persona ? " Keep the same person, outfit and room as in the second reference image." : ""}
Authentic smartphone video still, natural light, realistic skin and hands, no text overlay, no watermark. Aspect ratio ${input.aspect}.`;
  if (provider === "fal") return falImage(ctx, pickModel("fal", "image"), text, persona ? [product, persona] : [product], input.aspect);
  if (provider === "alibaba") return alibabaImage(ctx, pickModel("alibaba", "image"), text, persona ? [product, persona] : [product], input.aspect, true);
  if (provider === "google") {
    const key = activeProviderKey("google")!;
    const model = pickModel("google", "image");
    const gmax = geminiImageMax(model, { prompt: text, images: persona ? 2 : 1 });
    gate(ctx, gmax, "image", "google", model);
    const parts: any[] = [{ text }, { inline_data: { mime_type: "image/jpeg", data: product.toString("base64") } }];
    if (persona) parts.push({ inline_data: { mime_type: "image/jpeg", data: persona.toString("base64") } });
    const r = await providerFetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: input.aspect, ...(model.startsWith("gemini-3") ? { imageSize: "1K" } : {}) } } }),
    });
    if (r.status === 401 || r.status === 403) throw refusal(new PermanentError(L("Clé Google refusée : vérifiez-la dans l'administration.", "Google key rejected: check it in the admin panel.")));
    if (r.status === 400) throw refusal(new PermanentError(L("Requête refusée par Gemini : ", "Request rejected by Gemini: ") + (await r.text()).slice(0, 300)));
    if (!r.ok) throw await providerHttpError(r, "Gemini");
    const j: any = await r.json();
    const img = j.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData || p.inline_data);
    const b64 = img?.inlineData?.data ?? img?.inline_data?.data;
    if (!b64) throw new Error(L("Gemini n'a pas renvoyé d'image (contenu filtré ou indisponible).", "Gemini returned no image (content filtered or unavailable)."));
    recordMedia({ userId: ctx.userId, projectId: ctx.projectId, jobId: ctx.jobId, task: "image_generation", provider: "google", model, unit: "image", quantity: 1, costMicro: gmax, estimated: true, idempotencyKey: ctx.usageKey },typeof j.modelVersion==="string"?j.modelVersion:null);
    return Buffer.from(b64, "base64");
  }
  const key = activeProviderKey("openai")!;
  const model = pickModel("openai", "image");
  const ugcSize = input.aspect === "9:16" ? "1024x1536" : "1536x1024";
  gate(ctx, openaiImageMax(model, { prompt: text, images: persona ? 2 : 1, size: ugcSize, quality: "high" }), "image", "openai", model);
  // Même client que les autres images OpenAI (flux, relais réseau) : une connexion silencieuse n'est plus coupée.
  const client = openaiClient(key);
  const images = [await toFile(product, "produit.jpg", { type: "image/jpeg" })];
  if (persona) images.push(await toFile(persona, "personne.jpg", { type: "image/jpeg" }));
  let res: Awaited<ReturnType<typeof openaiImage>>;
  try {
    res = await openaiImage(client, "edit", { model, image: images as any, prompt: text, size: ugcSize, quality: "high", n: 1, ...openaiBackground({ transparentCap: false }) }, sent);
  } catch (e: any) {
    if (e?.status === 401 || e?.status === 403) throw refusal(new PermanentError(L("Clé OpenAI refusée : vérifiez-la dans l'administration.", "OpenAI key rejected: check it in the admin panel.")));
    if (e?.status === 400) throw refusal(new PermanentError(L(`Requête refusée par OpenAI : ${String(e?.message ?? "").slice(0, 300)}`, `Request rejected by OpenAI: ${String(e?.message ?? "").slice(0, 300)}`)));
    throw e;
  }
  const b64 = res.b64;
  if (!b64) throw new Error(L("OpenAI n'a pas renvoyé d'image.", "OpenAI returned no image."));
  const u = res.usage ?? {};
  recordMedia({ userId: ctx.userId, projectId: ctx.projectId, jobId: ctx.jobId, task: "image_generation", provider: "openai", model, unit: "tokens", inputUnits: u.input_tokens ?? 0, outputUnits: u.output_tokens ?? 0, quantity: 1, costMicro: cost("openai", model, { input: u.input_tokens_details?.text_tokens ?? 0, imageIn: u.input_tokens_details?.image_tokens ?? 0, imageOut: u.output_tokens ?? 0 }).micro, estimated: !res.usage || cost("openai", model, { input: 0, imageIn: 0, imageOut: u.output_tokens ?? 0 }).estimated, idempotencyKey: ctx.usageKey });
  return Buffer.from(b64, "base64");
}

/** Réglage « personnes » de Veo en image → vidéo : Veo 3 n'accepte que « allow_adult ». */
export function veoPersonGeneration(model: string, people: boolean): "allow_adult" | "dont_allow" {
  return people || /^veo-3/.test(model) ? "allow_adult" : "dont_allow";
}

/** Plan vidéo via fal.ai (file d'attente officielle). */
async function falClipImpl(ctx: Ctx, input: { image: Buffer; prompt: string; seconds?: number; model?: string; usage?: MediaUsage }, onWait?: (msg: string) => void) {
  const key = activeProviderKey("fal");
  if (!key) throw new UserFacingError(L("Aucune clé fal.ai configurée.", "No fal.ai key configured."));
  routeMedia("video_generation", undefined, { usage: input.usage ?? "product_video" }); // Router V2 : usage et capacité vérifiés, décision tracée.
  const model = input.model && mediaModel("fal", input.model)?.adapter === "fal_video" ? input.model : pickModel("fal", "video");
  // Durées acceptées par le modèle (Kling 2.1 : 5 ou 10 s ; Kling 3 : 3 à 15 s) : la durée retenue est demandée,
  // réservée et comptée (jamais moins que facturé).
  const seconds = falBilledSeconds(model, input.seconds);
  const headers = { ...falAuth(key), "Content-Type": "application/json" };
  // Plan déjà terminé (et payé) chez fal mais pas encore récupéré (téléchargement coupé) : on le reprend, sans
  // nouvelle génération ni nouveau coût.
  const trace = mediaTrace.getStore()!;
  const previous = trace.previous?.provider_receipt ? JSON.parse(trace.previous.provider_receipt) : null;
  gate(ctx, cost("fal", model, { seconds }).micro, "video", "fal", model);
  if (previous?.completed) return falDownload(await (await providerFetch(previous.response_url, { headers })).json());
  let q: { status_url: string; response_url: string } = previous;
  if (!q) {
    if (trace.previous) operationPending();
    const dataUri = `data:image/jpeg;base64,${(await sharp(input.image).jpeg({ quality: 90 }).toBuffer()).toString("base64")}`;
    const r = await providerFetch(`https://queue.fal.run/${model}`, { method: "POST", headers, body: JSON.stringify(falVideoRequest(model,{prompt:input.prompt,image:dataUri,seconds})) });
    if (r.status === 401 || r.status === 403) throw refusal(new PermanentError(falRefusal(r.status, await r.text().catch(() => ""))));
    if (!r.ok) {
      const err = new PermanentError(L("fal.ai a refusé la demande : ", "fal.ai rejected the request: ") + (await r.text()).slice(0, 300));
      throw refused(r.status) ? refusal(err) : err;
    }
    q = await r.json();
    if (!q.status_url || !q.response_url) throw new Error("Missing video tracking receipt");
    saveProviderReceipt(trace.reservation!, q);
  }
  for (let i = 0; i < 120; i++) {
    await new Promise((res) => setTimeout(res, mediaPoll.falVideoMs));
    onWait?.(L(`Génération du plan vidéo (${(i + 1) * 6} s)…`, `Generating the video shot (${(i + 1) * 6} s)…`));
    const st: any = await (await providerFetch(q.status_url, { headers })).json();
    if (st.status === "COMPLETED") {
      // Plan terminé = plan facturé par fal : coût enregistré AVANT le téléchargement, et adresse du résultat gardée
      // pour une reprise sans repayer si le téléchargement échoue.
      const c = cost("fal", model, { seconds });
      recordMedia({ userId: ctx.userId, projectId: ctx.projectId, jobId: ctx.jobId, task: "video_generation", provider: "fal", model, unit: "video_second", quantity: seconds, costMicro: c.micro, estimated: true, idempotencyKey: ctx.usageKey });
      saveProviderReceipt(trace.reservation!, { ...q, completed: true });
      return falDownload(await (await providerFetch(q.response_url, { headers })).json());
    }
    if (st.status === "FAILED" || st.status === "ERROR") throw new PermanentError(L("La génération fal.ai a échoué.", "fal.ai generation failed."));
  }
  throw new Error(L("Délai dépassé pour la génération fal.ai.", "fal.ai generation timed out."));
}

/** Téléchargement du plan terminé ; le reçu natif reste disponible après la récupération du fichier. */
async function falDownload(out: any): Promise<Buffer> {
  const url = out?.video?.url;
  if (!url) throw new PermanentError(L("fal.ai n'a renvoyé aucune vidéo.", "fal.ai returned no video."));
  let data: Buffer;
  try {
    const v = await publicDownload(url);
    if (!v.ok) throw new Error(`HTTP ${v.status}`);
    data = Buffer.from(await v.arrayBuffer());
  } catch (e) {
    throw new PermanentError(L(`La vidéo est prête chez fal.ai, mais elle n'a pas pu être téléchargée (${new URL(url).host}). Réessayez : elle sera récupérée sans être payée une seconde fois.`, `The video is ready at fal.ai, but it couldn't be downloaded (${new URL(url).host}). Try again: it will be fetched without being paid twice.`) + ` ${redact(String((e as Error)?.message ?? e)).slice(0, 120)}`);
  }
  return data;
}

/**
 * Image via fal.ai (file d'attente officielle) : endpoints « edit » à partir d'images de référence. Tarif « par image »
 * obligatoire (coût maximal = une image) ; paramètres d'entrée à valider au premier essai réel (une demande refusée
 * par fal ne coûte rien : la réservation est rendue).
 */
// Unités arrondies par image. Les fichiers sources restent inchangés.
async function referenceMegapixels(refs: Buffer[]) {
  const size = await Promise.all(refs.map(async (b) => {
    const { width, height } = await sharp(b).metadata();
    if (!width || !height) throw new PermanentError(L("Image de référence illisible.", "Unreadable reference image."));
    return Math.ceil(width * height / 1_048_576);
  }));
  return size.reduce((sum, n) => sum + n, 0);
}

async function falImage(ctx: Ctx, model: string, prompt: string, refs: Buffer[], aspect: string) {
  const key = activeProviderKey("fal");
  if (!key) throw new UserFacingError(L("Aucune clé fal.ai configurée.", "No fal.ai key configured."));
  if (mediaModel("fal", model)?.needsReference && !refs.length) throw new PermanentError(L(`${model} exige une image de référence.`, `${model} requires a reference image.`));
  const p = requirePrice("fal", model);
  if (p.unit !== "image") throw new PermanentError(L(`Tarif « par image » attendu pour fal:${model} : coût maximal non borné, génération bloquée.`, `A per-image price is expected for fal:${model}: maximum cost not bounded, generation blocked.`));
  const referenceMP = p.perReferenceMP ? await referenceMegapixels(refs) : 0;
  const max = cost("fal", model, { images: 1, referenceMP }).micro;
  gate(ctx, max, "image", "fal", model);
  const headers = { ...falAuth(key), "Content-Type": "application/json" };
  const trace = mediaTrace.getStore()!;
  let q: { status_url: string; response_url: string } | null = trace.previous?.provider_receipt ? JSON.parse(trace.previous.provider_receipt) : null;
  if (!q) {
    if (trace.previous) operationPending();
  const r = await providerFetch(`https://queue.fal.run/${model}`, { method: "POST", headers, body: JSON.stringify({ prompt, image_urls: refs.map(referenceDataUri), num_images: 1, output_format: "png", ...(model.includes("/klein/") ? { image_size: bflSize(aspect) } : { aspect_ratio: aspect, resolution: "1K" }) }) });
    if (r.status === 401 || r.status === 403) throw refusal(new PermanentError(falRefusal(r.status, await r.text().catch(() => ""))));
    if (!r.ok) {
      const err = new PermanentError(L("fal.ai a refusé la demande : ", "fal.ai rejected the request: ") + (await r.text()).slice(0, 300));
      throw refused(r.status) ? refusal(err) : err;
    }
    q = await r.json();
    if (!q?.status_url || !q.response_url) throw new Error("Missing image tracking receipt");
    saveProviderReceipt(trace.reservation!, q);
  }
  for (let i = 0; i < 100; i++) {
    await new Promise((res) => setTimeout(res, mediaPoll.falImageMs));
    const st: any = await (await providerFetch(q.status_url, { headers })).json();
    if (st.status === "COMPLETED") {
      const out: any = await (await providerFetch(q.response_url, { headers })).json();
      const url = out.images?.[0]?.url ?? out.image?.url;
      if (!url) throw new PermanentError(L("fal.ai n'a renvoyé aucune image.", "fal.ai returned no image."));
      recordMedia({ userId: ctx.userId, projectId: ctx.projectId, jobId: ctx.jobId, task: "image_generation", provider: "fal", model, unit: "image", quantity: 1, costMicro: max, estimated: true, idempotencyKey: ctx.usageKey });
      saveProviderReceipt(trace.reservation!, { downloadUrl: url });
      const img = await publicDownload(url);
      if (!img.ok) throw new PermanentError(L("Image produite mais téléchargement impossible. Une reprise récupérera ce résultat sans nouvelle génération.", "Image produced but download failed. A retry will retrieve it without generating again."));
      return Buffer.from(await img.arrayBuffer());
    }
    if (st.status === "FAILED" || st.status === "ERROR") throw new PermanentError(L("La génération fal.ai a échoué.", "fal.ai generation failed."));
  }
  throw new Error(L("Délai dépassé pour la génération fal.ai.", "fal.ai generation timed out."));
}


/**
 * Image Flux en direct (Black Forest Labs, accordé ; rapport 10, points 5 et 8). Tarif « par image » obligatoire : le
 * coût maximal est réservé avant l'envoi ; l'adresse de suivi est gardée (une reprise relit le résultat sans repayer) ;
 * l'image est copiée tout de suite (Black Forest Labs ne la garde que dix minutes). Écrit d'après la documentation,
 * jamais encore appelé avec une vraie clé.
 */
async function bflRun(ctx: Ctx, model: string, request: (key: string) => import("./bfl").BflRequest, refs: Buffer[] = []) {
  const { bflSubmitted, bflPoll, bflPollRequest } = await import("./bfl");
  const key = activeProviderKey("bfl");
  if (!key) throw new UserFacingError(L("Aucune clé Black Forest Labs configurée.", "No Black Forest Labs key configured."));
  const p = requirePrice("bfl", model);
  if (p.unit !== "image") throw new PermanentError(L(`Tarif « par image » attendu pour bfl:${model} : coût maximal non borné, génération bloquée.`, `A per-image price is expected for bfl:${model}: maximum cost not bounded, generation blocked.`));
  const referenceMP = p.perReferenceMP ? await referenceMegapixels(refs.slice(0, 8)) : 0;
  const max = cost("bfl", model, { images: 1, referenceMP }).micro;
  gate(ctx, max, "image", "bfl", model);
  const trace = mediaTrace.getStore()!;
  let q: { id: string; pollingUrl: string } | null = trace.previous?.provider_receipt ? JSON.parse(trace.previous.provider_receipt) : null;
  if (!q) {
    if (trace.previous) operationPending();
    const req = request(key);
    const r = await providerFetch(req.url, { method: req.method, headers: req.headers, body: JSON.stringify(req.body) });
    if (r.status === 401 || r.status === 403) throw refusal(new PermanentError(L("Clé Black Forest Labs refusée : vérifiez-la dans l'administration.", "Black Forest Labs key rejected: check it in the admin panel.")));
    if (!r.ok) {
      const err = new PermanentError(L("Black Forest Labs a refusé la demande : ", "Black Forest Labs rejected the request: ") + (await r.text()).slice(0, 300));
      throw refused(r.status) ? refusal(err) : err;
    }
    q = bflSubmitted(await r.json());
    saveProviderReceipt(trace.reservation!, q);
  }
  for (let i = 0; i < 100; i++) {
    await new Promise((res) => setTimeout(res, mediaPoll.falImageMs));
    const pr = bflPollRequest(key, q.pollingUrl);
    const st = bflPoll(await (await providerFetch(pr.url, { headers: pr.headers })).json());
    if (st.state === "done") {
      recordMedia({ userId: ctx.userId, projectId: ctx.projectId, jobId: ctx.jobId, task: "image_generation", provider: "bfl", model, unit: "image", quantity: 1, costMicro: max, estimated: true, idempotencyKey: ctx.usageKey });
      const img = await publicDownload(st.imageUrl);
      if (!img.ok) throw new PermanentError(L("Image produite mais téléchargement impossible.", "Image produced but download failed."));
      return Buffer.from(await img.arrayBuffer());
    }
    if (st.state === "failed") throw new PermanentError(st.message);
  }
  throw new Error(L("Délai dépassé pour la génération Black Forest Labs.", "Black Forest Labs generation timed out."));
}

async function bflImage(ctx: Ctx, model: string, prompt: string, refs: Buffer[], aspect: string) {
  const { bflImageRequest } = await import("./bfl");
  if (mediaModel("bfl", model)?.needsReference && !refs.length) throw new PermanentError(L(`${model} exige une image de référence.`, `${model} requires a reference image.`));
  return bflRun(ctx, model, (key) => bflImageRequest(key, model as import("./bfl").BflModel, { prompt, references: refs.map((r) => r.toString("base64")), aspect }), refs);
}

/** Agrandir le cadre par Flux Expand (version story ou carrée) : la photo reste intacte au centre. */
async function bflExpandImpl(ctx: Ctx, input: { image: Buffer; cible: "9:16" | "1:1"; prompt: string }) {
  const { bflExpandRequest, margesPour } = await import("./bfl");
  const modele = mediaModel("bfl", "flux-pro-1.0-expand");
  const etat = modele ? mediaStatus(modele) : null;
  if (!etat?.usable || !etat.enabled) throw new UserFacingError(L("Flux Agrandir n'est pas encore ouvert (clé ou accord de l'administration manquant). Rien n'a été lancé.", "Flux Expand is not open yet (key or admin approval missing). Nothing was started."));
  // Droite et à une taille raisonnable : les marges de Flux s'arrêtent à 2 048 px de chaque côté.
  const png = await sharp(input.image, { failOn: "none" }).rotate().resize(1536, 1536, { fit: "inside", withoutEnlargement: true }).png().toBuffer();
  const { w, h } = await dimensionsDroites(png);
  const marges = margesPour(w, h, input.cible);
  return bflRun(ctx, "flux-pro-1.0-expand", (key) => bflExpandRequest(key, { image: png.toString("base64"), ...marges, prompt: input.prompt }));
}

/**
 * Image Qwen-Image (Alibaba Cloud Model Studio, point d'accès synchrone). Tarif « par image » obligatoire : le coût
 * maximal (une image) est réservé avant l'envoi. Aucune personne ajoutée sans photo du client (consigne + negative
 * prompt). Une demande refusée (clé, région, contenu, droits) ne coûte rien : la réservation est rendue.
 */
async function alibabaImage(ctx: Ctx, model: string, prompt: string, refs: Buffer[], aspect: string, people: boolean, noText = false, extraNegative?: string) {
  const key = activeProviderKey("alibaba");
  if (!key) throw new UserFacingError(L("Aucune clé Alibaba Cloud configurée.", "No Alibaba Cloud key configured."));
  if (mediaModel("alibaba", model)?.needsReference && !refs.length) throw new PermanentError(L(`${model} exige une image de référence.`, `${model} requires a reference image.`));
  const p = requirePrice("alibaba", model);
  if (p.unit !== "image") throw new PermanentError(L(`Tarif « par image » attendu pour alibaba:${model} : coût maximal non borné, génération bloquée.`, `A per-image price is expected for alibaba:${model}: maximum cost not bounded, generation blocked.`));
  const [width, height] = qwenSize(aspect).split("*").map(Number);
  const max = cost("alibaba", model, { images: 1, pixels: width * height, references: refs.length }).micro;
  gate(ctx, max, "image", "alibaba", model);
  const { base } = alibabaBase();
  const body = qwenImageBody({ model, prompt, aspect, references: refs.map(referenceDataUri), people, noText, extraNegative });
  const r = await providerFetch(`${base}/services/aigc/multimodal-generation/generation`, { method: "POST", headers: alibabaHeaders(key), body: JSON.stringify(body) });
  if (!r.ok) {
    const e = alibabaError(r.status, await r.text().catch(() => ""));
    throw e.refused ? refusal(new PermanentError(e.message)) : new Error(e.message);
  }
  const url = qwenImageUrl(await r.json());
  // Réponse sans image : résultat incertain (jamais compté comme un refus gratuit).
  if (!url) throw new Error(L("Alibaba Cloud n'a renvoyé aucune image (contenu filtré ou indisponible).", "Alibaba Cloud returned no image (content filtered or unavailable)."));
  const usage = { userId: ctx.userId, projectId: ctx.projectId, jobId: ctx.jobId, task: "image_generation", provider: "alibaba", model, unit: "image" as const, quantity: 1, costMicro: max, estimated: true, idempotencyKey: ctx.usageKey };
  saveProviderReceipt(mediaTrace.getStore()!.reservation!, { downloadUrl: url, usage });
  recordMedia(usage);
  const img = await publicDownload(url);
  if (!img.ok) throw new PermanentError(L(`Image produite par Alibaba Cloud mais impossible à télécharger (${img.status}).`, `Image produced by Alibaba Cloud but could not be downloaded (${img.status}).`));
  return Buffer.from(await img.arrayBuffer());
}

/** Coût maximal (micro-euros) d'un plan Wan de `seconds` secondes (tarif de l'administration, durée facturée). */
export const wanClipMaxMicro = (seconds: number, model = "wan2.6-i2v-flash") => cost("alibaba", model, { seconds: wanBilledSeconds(model, seconds) }).micro;

/** Durée Wan demandée : la plus courte acceptée qui couvre la demande (la même est réservée et comptée). */
export function wanBilledSeconds(model: string, requested?: number) {
  const d = mediaModel("alibaba", model)?.durations ?? [5];
  return d.find((x) => x >= Math.ceil(requested ?? 5)) ?? d[d.length - 1];
}

/**
 * Plan vidéo Wan (Alibaba Cloud Model Studio, tâche ASYNCHRONE) : image vers vidéo (image fournie) ou texte vers
 * vidéo (image null). Garde-fous :
 *  - coût maximal (durée × tarif 720P) réservé avant l'envoi ;
 *  - identifiant de la tâche gardé dès sa création (`alibaba.task.<clé d'usage>`) : une reprise (page rechargée,
 *    serveur redémarré, tâche relancée) reprend le SUIVI de la même tâche, jamais une nouvelle génération ;
 *  - vidéo terminée : coût enregistré avant le téléchargement, adresse gardée pour un nouvel essai sans repayer
 *    (adresse valable environ 24 h selon la documentation) ;
 *  - tâche en échec chez le fournisseur : non facturée (documentation), réservation rendue, secours possible.
 */
async function wanClipImpl(ctx: Ctx, input: { image: Buffer | null; prompt: string; aspect?: "16:9" | "9:16"; seconds?: number; people?: boolean; model?: string; usage?: MediaUsage }, onWait?: (msg: string) => void) {
  const key = activeProviderKey("alibaba");
  if (!key) throw new UserFacingError(L("Aucune clé Alibaba Cloud configurée pour la vidéo.", "No Alibaba Cloud key configured for video."));
  routeMedia("video_generation", undefined, { usage: input.usage ?? (input.people ? "ugc_video" : "product_video"), people: !!input.people, ...(input.image ? {} : { imageToVideo: false }) });
  const model = input.model && mediaModel("alibaba", input.model)?.adapter === "alibaba_video" ? input.model : pickModel("alibaba", "video");
  const mm = mediaModel("alibaba", model);
  if (!mm) throw new PermanentError(L(`Modèle vidéo Alibaba inconnu : ${model}.`, `Unknown Alibaba video model: ${model}.`));
  if (input.image && !mm.caps.imageToVideo) throw new PermanentError(L(`${mm.label} ne fait pas l'image vers vidéo.`, `${mm.label} doesn't do image-to-video.`));
  if (!input.image && !mm.caps.textToVideo) throw new PermanentError(L(`${mm.label} ne fait pas le texte vers vidéo.`, `${mm.label} doesn't do text-to-video.`));
  const seconds = wanBilledSeconds(model, input.seconds);
  const { base } = alibabaBase();
  const trace = mediaTrace.getStore()!;
  type Saved = { taskId: string; model: string; seconds: number; at: number; videoUrl?: string };
  const prev: Saved | null = trace.previous?.provider_receipt ? JSON.parse(trace.previous.provider_receipt) : null;
  gate(ctx, cost("alibaba", model, { seconds }).micro, "video", "alibaba", model);
  const download = async (url: string) => {
    const v = await publicDownload(url);
    if (!v.ok) throw new PermanentError(L(`Vidéo terminée chez Alibaba Cloud mais impossible à télécharger (${v.status}). Un nouvel essai la récupérera sans la repayer (adresse valable environ 24 h).`, `Video finished at Alibaba Cloud but could not be downloaded (${v.status}). A retry will fetch it without paying again (address valid about 24 h).`));
    return Buffer.from(await v.arrayBuffer());
  };
  if (prev?.videoUrl) return download(prev.videoUrl);
  let taskId = prev?.taskId ?? null;
  if (taskId) onWait?.(L("Reprise du suivi de la vidéo déjà lancée chez Alibaba Cloud…", "Resuming the video already started at Alibaba Cloud…"));
  else {
    if (trace.previous) operationPending();
    const image = input.image ? `data:image/jpeg;base64,${(await sharp(input.image).jpeg({ quality: 90 }).toBuffer()).toString("base64")}` : null;
    const start = await providerFetch(`${base}/services/aigc/video-generation/video-synthesis`, { method: "POST", headers: alibabaHeaders(key, { async: true }), body: JSON.stringify(wanVideoBody({ model, prompt: input.prompt, image, seconds, people: !!input.people })) });
    if (!start.ok) {
      const err = new PermanentError(alibabaError(start.status, await start.text().catch(() => "")).message);
      throw refused(start.status) ? refusal(err) : err;
    }
    taskId = wanTask(await start.json()).id;
    if (!taskId) throw new Error(L("Alibaba Cloud n'a pas donné le numéro de suivi de cette création (résultat incertain).", "Alibaba Cloud didn't give a tracking number for this creation (uncertain result)."));
    saveProviderReceipt(trace.reservation!, { taskId, model, seconds, at: Date.now() } satisfies Saved);
  }
  for (let i = 0; i < 150; i++) {
    await new Promise((r) => setTimeout(r, mediaPoll.wanMs));
    onWait?.(L(`Génération de la vidéo par Wan (${Math.round(((i + 1) * mediaPoll.wanMs) / 1000)} s)…`, `Wan is generating the video (${Math.round(((i + 1) * mediaPoll.wanMs) / 1000)} s)…`));
    const s = await providerFetch(`${base}/tasks/${encodeURIComponent(taskId)}`, { headers: alibabaHeaders(key) });
    if (!s.ok) {
      // Suivi momentanément impossible : la tâche continue chez le fournisseur, on réessaie (jamais relancée).
      if (s.status >= 500 || s.status === 429) continue;
      throw new Error(alibabaError(s.status, await s.text().catch(() => "")).message);
    }
    const t = wanTask(await s.json());
    if (t.status === "SUCCEEDED") {
      if (!t.videoUrl) throw new Error(L("Tâche Wan terminée sans vidéo (résultat incertain).", "Wan task finished without a video (uncertain result)."));
      recordMedia({ userId: ctx.userId, projectId: ctx.projectId, jobId: ctx.jobId, task: "video_generation", provider: "alibaba", model, unit: "video_second", quantity: seconds, costMicro: cost("alibaba", model, { seconds }).micro, estimated: true, idempotencyKey: ctx.usageKey });
      saveProviderReceipt(trace.reservation!, { taskId, model, seconds, at: Date.now(), videoUrl: t.videoUrl } satisfies Saved);
      return download(t.videoUrl);
    }
    if (t.status === "FAILED" || t.status === "CANCELED") {
      throw refusal(new PermanentError(L(`La génération Wan a échoué chez Alibaba Cloud (non facturée) : ${t.message ?? t.status}`, `Wan generation failed at Alibaba Cloud (not billed): ${t.message ?? t.status}`)));
    }
    if (t.status === "UNKNOWN") {
      throw new Error(L("Tâche Wan introuvable ou expirée chez Alibaba Cloud (résultat incertain).", "Wan task not found or expired at Alibaba Cloud (uncertain result)."));
    }
  }
  // Délai dépassé : l'identifiant reste gardé, la prochaine tentative reprend le suivi (jamais une nouvelle tâche).
  throw new Error(L("Délai dépassé pour la vidéo Wan : la tâche continue chez Alibaba Cloud, un nouvel essai reprendra son suivi.", "Wan video timed out: the task continues at Alibaba Cloud, a retry will resume tracking it."));
}

/** Durée demandée à un fabricant en direct : la plus courte acceptée qui couvre la demande (la même est réservée et comptée). */
export function directBilledSeconds(provider: string, model: string, requested?: number) {
  const d = mediaModel(provider, model)?.durations ?? [];
  if (!d.length) throw new PermanentError(L(`Modèle vidéo ${provider}:${model} sans durée connue : génération bloquée.`, `Video model ${provider}:${model} has no known duration: generation blocked.`));
  return d.find((x) => x >= Math.ceil(requested ?? 5)) ?? d[d.length - 1];
}
export const isDirectVideoProvider = (p: string): p is DirectVideoProvider => (DIRECT_VIDEO_PROVIDERS as string[]).includes(p);

/**
 * Plan vidéo chez un fabricant en direct (Vertex, Kling, BytePlus) ou chez Runware (secours) — une seule façon pour
 * les quatre (rapport 09, point 4). Mêmes garde-fous que Wan : coût maximal réservé avant l'envoi, identifiant de la
 * tâche gardé dès sa création (une reprise suit la même tâche, jamais une nouvelle génération), coût enregistré quand
 * la vidéo est prête, AVANT le téléchargement ; la vidéo est copiée chez nous tout de suite (Kling ne la garde que
 * 30 jours). Une tâche refusée ou en échec chez le fournisseur n'est pas facturée : la réservation est rendue.
 * Coût : Runware renvoie le coût exact (`includeCost`) ; les autres, le tarif de l'administration.
 */
async function directClipImpl(ctx: Ctx, input: { provider: DirectVideoProvider; image: Buffer | null; lastImage?: Buffer | null; prompt: string; aspect: "16:9" | "9:16"; seconds?: number; people?: boolean; model: string; draft?: boolean; fromDraftTaskId?: string | null; usage?: MediaUsage }, onWait?: (msg: string) => void): Promise<Buffer> {
  const { provider } = input;
  const key = activeProviderKey(provider);
  if (!key) throw new UserFacingError(L(`Aucune clé ${provider} configurée pour la vidéo.`, `No ${provider} key configured for video.`));
  const mm = mediaModel(provider, input.model);
  if (!mm || mm.adapter !== "direct_video") throw new PermanentError(L(`Modèle vidéo inconnu : ${provider}:${input.model}.`, `Unknown video model: ${provider}:${input.model}.`));
  // Aucun de ces modèles n'est proposé pour une personne (règle du propriétaire : jamais sans photo ou accord écrit).
  const trace = mediaTrace.getStore()!;
  if (input.people || (!trace.previous && input.usage === "ugc_video")) throw new PermanentError(L(`${mm.label} ne sert qu'aux plans sans personne.`, `${mm.label} is only used for shots without people.`));
  // Une tâche déjà lancée reste récupérable. Une finale Seedance peut repartir du brouillon.
  const fromDraft = provider === "byteplus" && mm.draft && input.fromDraftTaskId?.trim();
  if (!trace.previous && (input.usage === "text_video" || (!input.image?.length && !fromDraft))) {
    throw new PermanentError(L(`${mm.label} a besoin d'une photo de départ.`, `${mm.label} needs a starting photo.`));
  }
  routeMedia("video_generation", undefined, { usage: input.usage ?? "product_video" });
  const seconds = directBilledSeconds(provider, input.model, input.seconds);
  const project = provider === "vertex" ? getSetting("provider.vertex.project")?.trim() || null : null;
  type Saved = { taskId: string; model: string; seconds: number; at: number; videoUrl?: string; costUsd?: number | null };
  const prev: Saved | null = trace.previous?.provider_receipt ? JSON.parse(trace.previous.provider_receipt) : null;
  const draft = !!input.draft && !!mm.draft && !input.fromDraftTaskId;
  gate(ctx, cost(provider, input.model, { seconds, draft }).micro, "video", provider, input.model);
  const record = (costUsd: number | null, videoTokens?: number) => {
    const billed = cost(provider, input.model, { seconds, draft, videoTokens });
    const exact = costUsd != null && costUsd > 0 ? Math.round(costUsd * usdToEur() * EUR) : null;
    recordMedia({ userId: ctx.userId, projectId: ctx.projectId, jobId: ctx.jobId, task: "video_generation", provider, model: input.model, unit: "video_second", quantity: seconds, costMicro: exact ?? billed.micro, estimated: exact == null && billed.estimated, idempotencyKey: ctx.usageKey });
  };
  const download = async (url: string) => {
    const v = await publicDownload(url);
    if (!v.ok) throw new PermanentError(L(`Vidéo terminée chez ${provider} mais impossible à télécharger (${v.status}). Un nouvel essai la récupérera sans la repayer.`, `Video finished at ${provider} but could not be downloaded (${v.status}). A retry will fetch it without paying again.`));
    return Buffer.from(await v.arrayBuffer());
  };
  if (prev?.videoUrl) return download(prev.videoUrl);
  let taskId = prev?.taskId ?? null;
  if (taskId) onWait?.(L(`Reprise du suivi de la vidéo déjà lancée chez ${provider}…`, `Resuming the video already started at ${provider}…`));
  else {
    if (trace.previous) operationPending();
    const b64 = async (b: Buffer | null | undefined) => (b ? (await sharp(b).jpeg({ quality: 90 }).toBuffer()).toString("base64") : null);
    const taskUUID = randomUUID();
    const req = directStart(provider, { model: input.model, prompt: input.prompt, image: await b64(input.image), lastImage: mm.lastFrame ? await b64(input.lastImage) : null, aspect: input.aspect, seconds, people: false, endUser: hashedEndUser(ctx.userId), draft, fromDraftTaskId: input.fromDraftTaskId ?? null }, key, { project, taskUUID });
    const start = await providerFetch(req.url, { method: req.method, headers: req.headers, body: JSON.stringify(req.body) });
    const text = await start.text().catch(() => "");
    if (!start.ok) {
      const err = new PermanentError(L(`${mm.label} a refusé la demande : `, `${mm.label} rejected the request: `) + redact(text).slice(0, 300));
      throw refused(start.status) ? refusal(err) : err;
    }
    let j: unknown = null;
    try { j = JSON.parse(text); } catch { /* lu plus bas : identifiant absent */ }
    taskId = directTask(provider, j, taskUUID);
    if (!taskId) throw new Error(L(`${mm.label} n'a pas donné le numéro de suivi de cette création (résultat incertain).`, `${mm.label} didn't give a tracking number for this creation (uncertain result).`));
    saveProviderReceipt(trace.reservation!, { taskId, model: input.model, seconds, at: Date.now() } satisfies Saved);
  }
  for (let i = 0; i < 150; i++) {
    await new Promise((r) => setTimeout(r, mediaPoll.directMs));
    onWait?.(L(`Génération du plan vidéo par ${mm.label} (${Math.round(((i + 1) * mediaPoll.directMs) / 1000)} s)…`, `${mm.label} is generating the video shot (${Math.round(((i + 1) * mediaPoll.directMs) / 1000)} s)…`));
    const q = directPoll(provider, input.model, taskId, key, project);
    const s = await providerFetch(q.url, { method: q.method, headers: q.headers, ...(q.body ? { body: JSON.stringify(q.body) } : {}) });
    if (!s.ok) {
      // Suivi momentanément impossible : la tâche continue chez le fournisseur, on réessaie (jamais relancée).
      if (s.status >= 500 || s.status === 429) continue;
      throw new Error(L(`Suivi impossible chez ${provider} (${s.status}) : résultat incertain.`, `Tracking failed at ${provider} (${s.status}): uncertain result.`));
    }
    const r = directRead(provider, await s.json().catch(() => null));
    if (r.state === "running") continue;
    if (r.state === "failed") throw refusal(new PermanentError(L(`La génération a échoué chez ${mm.label} (non facturée) : ${r.message}`, `Generation failed at ${mm.label} (not billed): ${r.message}`)));
    if (r.state === "unknown") throw new Error(L(`Tâche introuvable chez ${mm.label} (résultat incertain) : ${r.message}`, `Task not found at ${mm.label} (uncertain result): ${r.message}`));
    record(r.costUsd, r.outputTokens);
    if (r.videoBase64) return Buffer.from(r.videoBase64, "base64");
    if (!r.videoUrl || !/^https:\/\//.test(r.videoUrl)) throw new PermanentError(L(`Vidéo terminée chez ${mm.label} mais livrée hors d'une adresse lisible : à récupérer dans sa console, sans la repayer.`, `Video finished at ${mm.label} but delivered outside a readable address: fetch it from its console without paying again.`));
    saveProviderReceipt(trace.reservation!, { taskId, model: input.model, seconds, at: Date.now(), videoUrl: r.videoUrl, costUsd: r.costUsd } satisfies Saved);
    return download(r.videoUrl);
  }
  throw new Error(L(`Délai dépassé chez ${mm.label} : la tâche continue, un nouvel essai reprendra son suivi.`, `Timed out at ${mm.label}: the task continues, a retry will resume tracking it.`));
}
export const directClip = traced("video_generation", directClipImpl);

/**
 * Brouillon avant la version finale (rapport 09, point 6 ; Seedance 2.5 « Draft », 480p au prix du 480p) : après un
 * `directClip` avec `draft: true`, l'identifiant de la tâche du brouillon, à repasser en `fromDraftTaskId` pour tirer la
 * version finale du brouillon validé (sans regénérer). null : aucun brouillon payé sous cette clé.
 */
export function directDraftTask(userId: string, projectId: string, usageKey: string): string | null {
  return operationReceipt<{ taskId?: string }>(userId, { task: "video_generation", projectId, usageKey })?.taskId ?? null;
}

/**
 * Plan vidéo IA chez le fournisseur choisi, avec relais vers le secours compatible si le principal échoue sans coût.
 * `provider` : celui annoncé à l'appelant (videoProviderAvailable / Video Engine V2). `lastImage` : l'image d'arrivée, seulement
 * pour un plan qui revient à son point de départ ; envoyée d'office, elle obligeait une boîte ouverte à se refermer.
 */
export async function aiClip(provider: string, ctx: Ctx, input: { image: Buffer; lastImage?: Buffer | null; prompt: string; aspect: "16:9" | "9:16"; seconds?: number; people?: boolean; model?: string; usage?: MediaUsage }, onWait?: (msg: string) => void): Promise<Buffer> {
  const usage: MediaUsage = input.usage ?? (input.people ? "ugc_video" : "product_video");
  const run = (p: string, model?: string) => (isDirectVideoProvider(p) ? directClip(ctx, { provider: p, image: input.image, lastImage: input.lastImage ?? null, prompt: input.prompt, aspect: input.aspect, seconds: input.seconds, people: input.people, model: model ?? pickModel(p, "video"), usage }, onWait) : p === "google" ? veoClip(ctx, { ...input, usage, model }, onWait) : p === "alibaba" ? wanClip(ctx, { ...input, usage, model }, onWait) : falClip(ctx, { image: input.image, prompt: input.prompt, seconds: input.seconds, usage, model }, onWait));
  try {
    return await run(provider, input.model);
  } catch (e) {
    const f = e as { mediaReleased?: boolean; mediaFailed?: string | null };
    const b = usableBackup("video", usage);
    const bm = b ? mediaModel(b.provider, b.model) : null;
    // Secours seulement s'il est compatible (son natif pour l'UGC) et différent du modèle en échec.
    if (mediaExclude.getStore()?.quoted || !f?.mediaReleased || !b || !bm || `${b.provider}:${b.model}` === f.mediaFailed || (input.people && !bm.caps.audio && provider === "google")) throw e;
    return mediaExclude.run({ exclude: [f.mediaFailed ?? ""], only: `${b.provider}:${b.model}` }, () => run(b.provider, b.model));
  }
}

/** Vérification de clé depuis l'administration (appel léger, sans génération). */
export async function pingProvider(p: "openai" | "google" | "fal" | "alibaba"): Promise<string> {
  const { checkProviderAccess } = await import("./provider-access");
  const result = await checkProviderAccess(p);
  if (!result.ok) throw new Error(result.message);
  return result.message;
}

/** Une clé fal.ai a la forme « identifiant:secret » : sans les deux-points, elle a été copiée en partie. */
export function falKeyShapeProblem(key: string): string | null {
  return /^[^:\s]+:[^:\s]+$/.test(key) ? null : L("Clé fal.ai incomplète : elle contient deux parties séparées par « : ». Recopiez-la en entier depuis fal.ai (page des clés), ou créez-en une nouvelle.", "Incomplete fal.ai key: it has two parts separated by \":\". Copy it in full from fal.ai (keys page), or create a new one.");
}

/** Raison d'un refus de fal.ai, en clair : crédit épuisé (compte bloqué) ou clé invalide, avec le message de fal.ai. */
export function falRefusal(status: number, body: string): string {
  let detail = body;
  try { const j = JSON.parse(body); detail = typeof j.detail === "string" ? j.detail : JSON.stringify(j.detail ?? j); } catch { /* texte brut */ }
  detail = detail.replace(/\s+/g, " ").trim().slice(0, 200);
  if (/balance|locked|billing|credit|payment/i.test(detail))
    return L(`Clé fal.ai reconnue, mais le compte fal.ai est bloqué faute de crédit. Ajoutez du crédit sur fal.ai › Billing, puis testez à nouveau. (fal.ai : ${detail})`, `fal.ai key recognised, but the fal.ai account is locked for lack of credit. Add credit in fal.ai › Billing, then test again. (fal.ai: ${detail})`);
  return L(`Clé fal.ai refusée (${status}${detail ? ` : ${detail}` : ""}). Vérifiez qu'elle est copiée en entier et qu'elle n'a pas été supprimée sur fal.ai.`, `fal.ai key rejected (${status}${detail ? `: ${detail}` : ""}). Check it is copied in full and has not been deleted on fal.ai.`);
}

export const mockupMaskEdit = traced("image_generation", mockupMaskEditImpl);
export const openaiScene = withMediaBackup("image", traced("image_generation", openaiSceneImpl), { usage: (_c, i) => i.usage ?? "product_edit", providers: ["openai"] });
export const productPlate = withMediaBackup("image", traced("image_generation", productPlateImpl), { usage: (_c, i) => i.usage ?? "product_image" });
export const productScene = withMediaBackup("image", traced("image_generation", productSceneImpl), { usage: (_c, i) => i.usage ?? "product_image" });
export const editPhoto = withMediaBackup("image", traced("image_generation", editPhotoImpl), { usage: (_c, i) => i.usage ?? "ad_visual" });
/** Atelier : version story ou carrée par Flux Expand (choix du client), sans secours vers un autre fournisseur. */
export const bflExpand = traced("image_generation", bflExpandImpl);
/** Produit incomplet sur la photo : reconstruit en entier (même produit), payant, compté comme toute image. */
export const completeProductImage = withMediaBackup("image", traced("image_generation", completeProductImpl), { usage: () => "product_edit" });
/** Ancien nom (décor vide) : même génération, par le modèle de l'usage. */
export const geminiPlate = productPlate;
export const veoClip = traced("video_generation", veoClipImpl);
export const ugcFrame = withMediaBackup("image", traced("image_generation", ugcFrameImpl), { usage: () => "product_image" });
export const falClip = traced("video_generation", falClipImpl);
export const wanClip = traced("video_generation", wanClipImpl);
/** Texte vers vidéo Wan (vidéo publicitaire, motion design) : prêt pour les moteurs, aucune image de départ. */
export const wanTextClip = traced("video_generation", (ctx: Ctx, input: { prompt: string; aspect?:"16:9"|"9:16";seconds?: number; model?: string; usage?: MediaUsage }, onWait?: (msg: string) => void) => wanClipImpl(ctx, { ...input, image: null, usage: input.usage ?? "text_video" }, onWait));
const generateImage = withMediaBackup("image", traced("image_generation", generateImageImpl), { usage: (_c, i) => i.usage });

