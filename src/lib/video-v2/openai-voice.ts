/**
 * LA VOIX DES VIDÉOS, AU CHOIX DU CLIENT (nova, shimmer, onyx), lue par OpenAI. Aucun choix Kokoro migré, aucune relance cachée.
 *
 * 23 décembre 2026 : OpenAI arrête le 6 janvier 2027 toutes ses voix « texte vers parole » (`tts-1`, `tts-1-hd` et aussi
 * `gpt-4o-mini-tts` : https://developers.openai.com/api/docs/deprecations). Le modèle sans date d'arrêt qui lit un texte et rend
 * un fichier son est `gpt-audio-1.5` (`POST /v1/chat/completions`, `modalities: ["text","audio"]`) ; le remplaçant que la page
 * conseille ne marche qu'en direct (Realtime). Les trois voix y existent encore sous le même nom.
 *
 * C'est un modèle qui parle, pas un lecteur : il pourrait changer un mot. Il rend ce qu'il a dit, comparé au texte lettre par
 * lettre (`lueMotPourMot`) ; une lecture qui change un mot n'est jamais montée, et elle est rendue au client. Il ne connaît pas la vitesse :
 * elle est réglée sur place, gratuitement. Une phrase déjà payée à l'ancienne voix se relit, jamais rachetée.
 */
import fs from "node:fs";
import path from "node:path";
import { L } from "@/lib/i18n-server";
import { activeProviderKey, isGatewayKey, usdToEur, assertPricesFresh, priceFor, priceValid } from "../ai/config";
import { openaiClient } from "../ai/openai-images";
import { mediaReservationMaxMicro } from "../ai/media-providers";
import { assertAiAllowed } from "../ai/access";
import { currentTrace, recordCall } from "../ai/trace";
import { EUR, existingOperation, operationPending, recordUsage, release, rendreAuClient, requestHash, reserve, saveOperationResult, settleUncertain } from "../billing";
import { assetMeta, getAsset, saveAsset, type Asset } from "../library";
import { createHash } from "node:crypto";
import { fileExists, putFile, readFile, tmpDir } from "../storage";
import { PermanentError } from "../jobs";
import { requireCreationPlan } from "../plan-gates";
import { assertStrategyInputsCurrent } from "../strategy-consumption";
import { getJsonSetting, setJsonSetting } from "../settings";
import { execTool } from "../exec-tool";

export const OPENAI_VOICE_MODEL = "gpt-audio-1.5";
/** La voix d'avant (arrêtée le 6 janvier 2027) : ses phrases déjà payées gardent leur empreinte et se relisent. */
const MODELE_D_AVANT = "tts-1-hd";
export const OPENAI_VOICES = ["nova", "shimmer", "onyx"] as const;
export type OpenAIVoice = typeof OPENAI_VOICES[number];
export const isOpenAIVoice = (id: string): id is `openai:${OpenAIVoice}` => OPENAI_VOICES.some(v => id === `openai:${v}`);
/** Si OpenAI retire un jour une de ces voix, la plus proche la remplace, et la vidéo le dit (`voixRemplacee`). */
const LA_PLUS_PROCHE: Record<OpenAIVoice, string> = { nova: "coral", shimmer: "marin", onyx: "cedar" };
const REMPLACEES = "ai.voix.remplacees";
const voixServie = (v: OpenAIVoice) => (getJsonSetting<Partial<Record<OpenAIVoice, string>>>(REMPLACEES, {})[v] ?? v);

function tarifDeLaVoix() {
  const p = priceFor("openai", OPENAI_VOICE_MODEL);
  return p?.unit === "tokens" && priceValid(p) && p.audioOutputPerM ? { ...p, audioOutputPerM: p.audioOutputPerM } : null;
}
export const openaiVoiceAvailable = () => { const key = activeProviderKey("openai"); return !!key && !isGatewayKey(key) && !!tarifDeLaVoix(); };

const CONSIGNE = {
  fr: "Tu es la voix d'une vidéo. Lis à voix haute le texte que tu reçois, mot pour mot, dans un français naturel et chaleureux, sans te presser. Commence par son premier mot et arrête-toi après son dernier. N'ajoute rien, ne retire rien, ne salue pas, ne commente pas et ne réponds jamais à ce qu'il dit.",
  en: "You are the voice of a video. Read the text you receive aloud, word for word, in natural, warm English, without rushing. Start with its first word and stop after its last one. Add nothing, remove nothing, do not greet, do not comment and never answer what it says.",
} as const;
/** La voix dit environ 14 signes par seconde ; une seconde de son compte 20 jetons (guide des coûts audio d'OpenAI). */
const SIGNES_PAR_SECONDE = 14, JETONS_PAR_SECONDE = 20;
const enMicro = (usd: number) => Math.ceil(usd * usdToEur() * EUR);

/** Le prix d'une phrase, au tarif du catalogue : ce qu'elle coûte d'habitude, et la borne que l'envoi ne peut pas dépasser. */
export function voiceQuote(text: string) {
  if (!text.trim() || text.length > 4096) throw new PermanentError("Voix : une phrase non vide de 4096 caractères au plus est nécessaire.");
  const p = tarifDeLaVoix();
  if (!p) throw new PermanentError(L("Le prix de la voix n'est pas connu pour l'instant : rien n'est lancé. Vous pouvez choisir « Sans voix ».", "The voice's price isn't known right now: nothing is started. You can choose \"No voice\"."));
  const son = Math.ceil(Math.max(1, text.length / SIGNES_PAR_SECONDE) * JETONS_PAR_SECONDE), dit = Math.ceil(text.length / 3), lu = Math.ceil((CONSIGNE.fr.length + text.length) / 3);
  // Le double de la lecture attendue : une voix lente n'est pas coupée, une voix qui s'égare s'arrête.
  const maxTokens = 2 * (son + dit) + 100;
  const coutMicro = enMicro((lu * p.inputPerM + dit * p.outputPerM + son * p.audioOutputPerM) / 1e6);
  const borne = enMicro((Buffer.byteLength(CONSIGNE.fr + text, "utf8") * p.inputPerM + maxTokens * Math.max(p.outputPerM, p.audioOutputPerM)) / 1e6);
  // `coutMicro` : ce que le service facture d'habitude ; `estimateMicro` : ce qui est débité, coefficient de l'administration compris.
  return { model: OPENAI_VOICE_MODEL, characters: text.length, maxTokens, coutMicro, estimateMicro: Math.ceil(coutMicro * Math.max(1, getJsonSetting<number>("billing.markup", 1))), capMicro: mediaReservationMaxMicro(borne), estimated: true as const };
}
/** Le coût réel d'une lecture, d'après les jetons que le service rend (null : il ne les a pas rendus). */
function coutReel(u: { prompt_tokens?: number; completion_tokens?: number; completion_tokens_details?: { audio_tokens?: number } } | null | undefined): number | null {
  const p = tarifDeLaVoix(), son = u?.completion_tokens_details?.audio_tokens;
  if (!p || !u || typeof son !== "number" || !u.completion_tokens) return null;
  return enMicro(((u.prompt_tokens ?? 0) * p.inputPerM + Math.max(0, u.completion_tokens - son) * p.outputPerM + son * p.audioOutputPerM) / 1e6);
}

const lettres = (s: string) => s.toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/**
 * Ce que la voix a dit est-il le texte, mot pour mot ? Les lettres se comparent sans la ponctuation, les accents ni les espaces ; un
 * nombre, un prix ou un signe s'écrit en chiffres et se dit en lettres : seule sa place est vérifiée.
 */
export function lueMotPourMot(texte: string, dite: string): boolean {
  const motif = lettres(texte).split(/\s+/).map(m => /[\d€$£%°+&=×/]/.test(m) ? "#" : m.replace(/[^\p{L}]/gu, "")).join("").replace(/#+/g, "#");
  return new RegExp(`^${motif.split("#").join("[\\p{L}\\d]{1,90}")}$`, "u").test(lettres(dite).replace(/[^\p{L}\d]/gu, ""));
}

type Context = { userId: string; projectId: string; jobId?: string | null };
type Options = { voice: string; speed: number; lang: "fr" | "en" };
/** Stable across jobs: a new montage must not buy the same unchanged phrase again. */
export function voiceOperation(text: string, o: Options, model: string = OPENAI_VOICE_MODEL) {
  return requestHash({ model, text, voice: o.voice, speed: o.speed, lang: o.lang, format: "wav" });
}
/** La phrase d'une ancienne vidéo est-elle bien celle-ci (lue par la voix d'aujourd'hui ou par celle d'avant) ? */
export const memeVoix = (operation: string | undefined, text: string, o: Options) => !!operation && [OPENAI_VOICE_MODEL, MODELE_D_AVANT].some(m => operation === voiceOperation(text, o, m));

type Recu = { file?: string; assetId?: string; /** Un mot changé : jamais montée, rendue au client. */ malLue?: true };
const ESSAIS_MAX = 3;
/**
 * Le reçu de cette phrase : celui de la voix d'aujourd'hui, sinon celui de l'ancienne ; sinon la place libre pour l'acheter. Une phrase
 * mal lue n'occupe pas sa place : la demande suivante du client en prend une autre (trois au plus).
 */
function recuDeLaVoix(ctx: Context, text: string, o: Options) {
  const fingerprint = voiceOperation(text, o), meta = (model: string, f: string, n = 1) => ({ task: "voice_generation", projectId: ctx.projectId, jobId: ctx.jobId ?? currentTrace().jobId, provider: "openai", model, usageKey: `voice:${f}${n > 1 ? `~${n}` : ""}`, requestHash: f });
  const lire = (m: ReturnType<typeof meta>) => { const op = existingOperation(ctx.userId, m); let recu: Recu | null = null, illisible = false; if (op?.result) { try { recu = JSON.parse(op.result) as Recu; } catch { illisible = true; } } return op ? { op, recu, illisible } : null; };
  for (let n = 1; n <= ESSAIS_MAX; n++) {
    const m = meta(OPENAI_VOICE_MODEL, fingerprint, n), r = lire(m);
    if (r?.recu?.malLue) continue;
    if (r) return { fingerprint, meta: m, ...r };
    if (n === 1) { const ancienne = voiceOperation(text, o, MODELE_D_AVANT), a = meta(MODELE_D_AVANT, ancienne), avant = lire(a); if (avant) return { fingerprint, meta: a, ...avant }; }
    return { fingerprint, meta: m, op: null, recu: null, illisible: false };
  }
  return { fingerprint, meta: null, op: null, recu: null, illisible: false };
}
const choixValable = (o: Options) => isOpenAIVoice(o.voice) && Number.isFinite(o.speed) && o.speed >= .25 && o.speed <= 4;
const estWav = (b: Buffer) => b.length >= 44 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WAVE";
const PHRASE_JAMAIS_BIEN_LUE = () => L("Une phrase n'est pas lue mot pour mot, même après trois essais : changez un peu son texte, ou choisissez « Sans voix ». Rien n'est compté pour ces essais.", "One sentence isn't read word for word, even after three tries: change its text a little, or choose \"No voice\". These tries aren't counted.");

/** Devis/réemploi : lecture seule du reçu natif, même identité que l’achat réel.
 * Aucun tarif, clé, réserve, transfert ou appel fournisseur n’est nécessaire pour lire un acquis.
 * Un reçu incomplet ne devient jamais une permission de racheter sa phrase.
 */
export function voiceAcquisitionInfo(ctx:Context,text:string,o:Options){
  if(!choixValable(o))throw new PermanentError(L("Choisissez une voix et une vitesse. Rien n'a été lancé.", "Choose a voice and a speed. Nothing was started."));
  const{fingerprint,meta,op:old,recu:saved,illisible}=recuDeLaVoix(ctx,text,o);
  if(!meta)return{state:"blocked" as const,fingerprint,reason:"VOICE_MISREAD" as const};
  if(!old)return{state:"new" as const,fingerprint};
  if(illisible)return{state:"blocked" as const,fingerprint,reason:"VOICE_RECEIPT_INVALID" as const};
  const asset=saved?.assetId?getAsset(saved.assetId):null;
  const own=asset&&asset.project_id===ctx.projectId&&asset.user_id===ctx.userId&&!asset.deleted_at&&asset.kind==="audio"&&asset.role==="voice";
  if(own&&asset.status==="rejected")return{state:"blocked" as const,fingerprint,reason:"VOICE_ASSET_REJECTED" as const};
  const assetFile=own&&fileExists(asset.storage_key)?asset.storage_key:null;
  const file=assetFile??(saved?.file&&fileExists(saved.file)&&["settled","reconciled"].includes(old.status)?saved.file:null);
  if(!file)return{state:"blocked" as const,fingerprint,reason:old.status==="uncertain"||old.status==="held"?"VOICE_RESULT_PENDING" as const:"VOICE_FILE_MISSING" as const};
  let bytes:Buffer;try{bytes=readFile(file);}catch{return{state:"blocked" as const,fingerprint,reason:"VOICE_FILE_MISSING" as const};}
  if(!estWav(bytes))return{state:"blocked" as const,fingerprint,reason:"VOICE_FILE_UNREADABLE" as const};
  const sha256=createHash("sha256").update(bytes).digest("hex");
  return assetFile&&asset?{state:"asset" as const,fingerprint,assetId:asset.id,version:asset.version,sha256}:{state:"receipt-file" as const,fingerprint,sha256};
}

/** La vitesse voulue, réglée sur place (le modèle ne la connaît pas) ; la hauteur de la voix ne change pas. */
async function aLaVitesse(wav: Buffer, speed: number): Promise<Buffer> {
  if (Math.abs(speed - 1) < .01) return wav;
  const pas: number[] = []; let reste = speed;
  while (reste > 2) { pas.push(2); reste /= 2; }
  while (reste < .5) { pas.push(.5); reste /= .5; }
  const dir = tmpDir("vitesse-voix"), a = path.join(dir, "a.wav"), b = path.join(dir, "b.wav");
  try { fs.writeFileSync(a, wav); await execTool("ffmpeg", ["-y", "-v", "error", "-i", a, "-filter:a", [...pas, reste].map(x => `atempo=${x.toFixed(4)}`).join(","), b]); return fs.readFileSync(b); }
  finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

export async function acquiredVoice(ctx: Context, text: string, o: Options): Promise<Asset> {
  if (!choixValable(o)) throw new PermanentError(L("Choisissez une voix et une vitesse. Votre choix précédent est gardé.", "Choose a voice and a speed. Your previous choice is kept."));
  const { fingerprint, meta, op: old, recu: saved } = recuDeLaVoix(ctx, text, o), choisie = o.voice.slice(7) as OpenAIVoice;
  if (!meta) throw new PermanentError(PHRASE_JAMAIS_BIEN_LUE());
  let file: string, reservation: string, servie = voixServie(choisie);
  if (old) {
    const asset = saved?.assetId ? getAsset(saved.assetId) : null;
    if (asset && asset.project_id === ctx.projectId && asset.user_id === ctx.userId && !asset.deleted_at && fileExists(asset.storage_key)) return asset;
    if (!saved?.file || !fileExists(saved.file) || !["settled", "reconciled"].includes(old.status)) operationPending();
    file = saved!.file!; reservation = old.id;
  } else {
    const q = voiceQuote(text);
    const key = activeProviderKey("openai");
    if (!key || isGatewayKey(key)) throw new PermanentError(L("La voix n'est pas disponible pour l'instant : rien n'est lancé.", "The voice isn't available right now: nothing is started."));
    requireCreationPlan(null,ctx.projectId,"videos");
    assertAiAllowed(ctx.userId, ctx.projectId);
    assertPricesFresh();
    assertStrategyInputsCurrent(ctx.projectId);
    // Construct client before reservation; fixed official endpoint, native proxy, no SDK retries.
    const client = openaiClient(key).withOptions({ baseURL: "https://api.openai.com/v1", timeout: 120_000, maxRetries: 0 });
    reservation = reserve(ctx.userId, q.capMicro, meta);
    const start = Date.now();
    let received = false, appels = 0;
    const lire = (voice: string) => { appels++; return client.chat.completions.create({ model: OPENAI_VOICE_MODEL, modalities: ["text", "audio"], audio: { voice, format: "wav" }, messages: [{ role: "system", content: CONSIGNE[o.lang] }, { role: "user", content: text }], max_completion_tokens: q.maxTokens, store: false }); };
    let bien = true;
    try {
      let r: Awaited<ReturnType<typeof lire>>;
      try { r = await lire(servie); }
      catch (e) {
        // Refusée par son nom (demande non servie, donc non facturée) : la voix la plus proche prend sa place, et c'est dit.
        const { status, param, message } = e as { status?: number; param?: string | null; message?: string };
        if (status !== 400 || !/voice/i.test(`${param ?? ""} ${message ?? ""}`) || servie === LA_PLUS_PROCHE[choisie]) throw e;
        servie = LA_PLUS_PROCHE[choisie];
        setJsonSetting(REMPLACEES, { ...getJsonSetting(REMPLACEES, {}), [choisie]: servie });
        r = await lire(servie);
      }
      received = true;
      const audio = r.choices?.[0]?.message?.audio, data = Buffer.from(audio?.data ?? "", "base64");
      // The paid original is persisted BEFORE any duration/quality rejection.
      file = `ai-results/${reservation}.wav`;
      putFile(file, data);
      const costMicro = coutReel(r.usage) ?? q.coutMicro, estimated = coutReel(r.usage) == null;
      const usage = recordUsage({ ...ctx, task: meta.task, provider: "openai", model: OPENAI_VOICE_MODEL, unit: "request", inputUnits: text.length, outputUnits: r.usage?.completion_tokens ?? 0, quantity: 1, costMicro, estimated, idempotencyKey: meta.usageKey }, { reservationId: reservation });
      bien = lueMotPourMot(text, audio?.transcript ?? "");
      saveOperationResult(reservation, { file, ...(bien ? {} : { malLue: true }) } satisfies Recu);
      recordCall({ ...ctx, task: meta.task, provider: "openai", requestedModel: OPENAI_VOICE_MODEL, servedModel: r.model ?? null, unit: "request", quantity: 1, latencyMs: Date.now() - start, httpAttempts: appels, usageKey: meta.usageKey, usageEventId: usage.eventId, costMicro, estimated, status: "ok", details: { voix: servie, ...(bien ? {} : { malLue: true, dite: (audio?.transcript ?? "").slice(0, 400) }) } });
    } catch (e) {
      const status = (e as { status?: number }).status;
      const refused = !received && typeof status === "number" && status >= 400 && status < 500 && status !== 408;
      if (refused) release(reservation, "refus vocal fournisseur");
      else settleUncertain(reservation, "résultat vocal incertain ; aucune relance automatique");
      recordCall({ ...ctx, task: meta.task, provider: "openai", requestedModel: OPENAI_VOICE_MODEL, unit: "request", httpAttempts: appels, latencyMs: Date.now() - start, usageKey: meta.usageKey, estimated: true, status: "error", errorKind: refused ? `VOICE_REFUSED_${status}` : "VOICE_RESULT_UNCERTAIN" });
      throw new PermanentError(refused ? L("La voix n'a pas pu être créée : l'outil a refusé la demande. Rien n'est compté, rien n'est relancé tout seul, et ce qui est fait est gardé.", "The voice couldn't be created: the tool refused the request. Nothing is counted, nothing restarts on its own, and what's done is kept.") : L("La voix n'est pas arrivée jusqu'au Studio : rien n'est relancé tout seul, pour ne rien compter deux fois. Ce qui est fait est gardé.", "The voice didn't reach the Studio: nothing restarts on its own, so nothing is counted twice. What's done is kept."));
    }
    if (!bien) {
      // Raté par l'outil : la lecture est gardée au journal, jamais montée, et rendue au client.
      rendreAuClient(ctx.userId, meta, "voix qui n'a pas lu le texte mot pour mot");
      throw new PermanentError(L(`La voix n'a pas lu « ${text.slice(0, 80)}${text.length > 80 ? "…" : ""} » mot pour mot : elle est écartée et rien ne vous est compté. Relancez la vidéo : seule cette phrase sera relue, le reste est gardé.`, `The voice didn't read "${text.slice(0, 80)}${text.length > 80 ? "…" : ""}" word for word: it's set aside and you're charged nothing. Restart the video: only this sentence is read again, the rest is kept.`));
    }
  }
  const brut = readFile(file!);
  if (!estWav(brut)) throw new PermanentError(L("La voix enregistrée est illisible. L'originale est gardée ; rien n'est refait tout seul.", "The recorded voice can't be read. The original is kept; nothing is redone on its own."));
  // La voix d'avant recevait la vitesse dans sa demande : son fichier l'a déjà.
  const data = meta.model === OPENAI_VOICE_MODEL ? await aLaVitesse(brut, o.speed) : brut;
  const asset = await saveAsset({ ...ctx, data, name: "voix-synthetique.wav", mime: "audio/wav", role: "voice", folderKey: "videos.ads", origin: "generated", meta: { voice: { engine: "openai", model: meta.model, id: o.voice, ...(servie !== choisie ? { servie } : {}), consent: "synthetic", operation: fingerprint, speed:o.speed,lang:o.lang, alignment: "measured_phrase_proportional_chunks", estimated: true } } });
  saveOperationResult(reservation!, { file, assetId: asset.id } satisfies Recu);
  return asset;
}

/** Ce qui est dit au client quand sa voix n'existe plus chez OpenAI et que la plus proche a lu cette phrase (null : c'est bien la sienne). */
export function voixRemplacee(a: Asset): string | null {
  const v = assetMeta<{ voice?: { id?: string; servie?: string } }>(a).voice, voice = v?.id ?? "";
  if (!v?.servie || !isOpenAIVoice(voice)) return null;
  const nom = ({ nova: ["claire", "clear"], shimmer: ["douce", "soft"], onyx: ["grave", "deep"] } as const)[voice.slice(7) as OpenAIVoice];
  return L(`La voix ${nom[0]} que vous aviez choisie n'existe plus : la voix la plus proche a lu vos textes.`, `The ${nom[1]} voice you had chosen no longer exists: the closest one read your texts.`);
}
