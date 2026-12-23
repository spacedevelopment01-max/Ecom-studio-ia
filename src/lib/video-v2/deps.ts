/**
 * Outils du Video Engine V2 : rédaction du script (IA), contrôle des plans et de la vidéo (IA de vision), images
 * (Image Engine V2), génération des plans (Router V2 → Veo / fal.ai, avec leurs barrières de coût), voix OpenAI choisie explicitement (Kokoro historique conservé), inventaire de la bibliothèque.
 * Injectables : le studio et le benchmark utilisent `realVideoDeps` ; les tests, des outils simulés (aucun appel).
 */
import { skillReference } from "../ai/skills";
import sharp from "sharp";
import {execFileSync} from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { tmpDir,storagePath } from "../storage";
import { llmConfigured, llmJson } from "../ai/llm";
import { brainView } from "../ai/context";
import { activeProviderKey, routeFor } from "../ai/config";
import { aiClip,wanTextClip } from "../ai/media-providers";
import { selectMedia, usageNeed, usagePrimary, type MediaUsage } from "../ai/media-routing";
import { all, json,run } from "../db";
import type { JobContext } from "../jobs";
import { assetData, getAsset, type Asset } from "../library";
import type { Project } from "../projects";
import { validCutouts } from "../engine/cutouts";
import { activityPhotos, realActivityPhotos } from "../engine/service-media";
import { isAutoUsable, usableByRole } from "../quality/usable";
import { L } from "../i18n-server";
import { peopleAllowedFor, personCheckFr } from "../people-policy";
import type { ImageRequestV2 } from "../image-v2/engine";
import { ScriptSchema, type ScriptDraft } from "./script";
import { ShotReviewSchema, VIDEO_REVIEW_SYSTEM, VideoReviewSchema } from "./quality";
import type { Inventory } from "./storyboard";
import { findStockClip, type StockClipRequest } from "../stock/stock-clip";
import { projectVoice, voiceAvailable, synthLine } from "./voice";
import { acquiredVoice, isOpenAIVoice } from "./openai-voice";
import { loadCreativeMemory } from "./creative-memory";
import { mixAnimatedModel } from "./melange";
import {videoShotReviewImages,videoShotReviewRequest,VIDEO_REVIEW_OUTPUT_TOKENS,VIDEO_REVIEW_ROUTING} from "./shot-review-request";
import type { ShotReview, VideoReview } from "./types";

export type ClipRequest = { provider: string; model: string; image: Buffer|null; prompt: string; aspect: "16:9" | "9:16"; seconds: number; people: boolean };

export type VideoV2Deps = {
  /** Rédaction IA disponible (sinon : script local). */
  canWrite: boolean;
  /** Contrôle IA de vision disponible : sans lui, AUCUN plan n'est généré (il ne pourrait pas être validé). */
  canReview: boolean;
  /** Génération média permise pour ce compte (forfait, budget, IA active). */
  generationAllowed: boolean;
  writeScript: (system: string, prompt: string, key: string) => Promise<ScriptDraft>;
  reviewShot: (frames: Buffer[], refs: { product: Buffer | null; character: Buffer | null }, text: string, key: string) => Promise<ShotReview>;
  reviewVideo: (frames: Buffer[], text: string, key: string) => Promise<VideoReview>;
  image: (req: ImageRequestV2) => Promise<{ assetId: string; data: Buffer } | null>;
  generateClip: (req: ClipRequest, key: string) => Promise<Buffer>;
  /** Voix off : null quand aucun fournisseur de synthèse vocale n'est configuré (cas actuel du studio). */
  voiceId?:string|null;
  voice: null | ((text: string, voiceId: string | null, key: string) => Promise<{ data: Buffer; mime: string; assetId?:string }>);
  available: (provider: string) => boolean;
  preferred: { provider: string; model: string } | null;
  /**
   * Modèle animé du mélange (rapport 09, point 3) : celui réglé dans l'administration pour « Vidéos produit » ; null :
   * aucun réglé, la vidéo reste en plans sûrs. Absent (essais simulés) : le moins cher compatible.
   */
  animated?: { provider: string; model: string } | null;
  /** Essais simulés seulement : droits sur les photos tenus pour confirmés (le Studio réel lit l'accord daté du client). */
  rightsChecked?: boolean;
  /** Modèle préféré selon l'usage du plan (vidéo produit, ou UGC quand une personne est à l'image). */
  preferredFor?: (people: boolean) => { provider: string; model: string } | null;
  /** Estimation du coût d'un plan (EUR micro) ; par défaut, le tarif de l'administration. */
  estimate?: (provider: string, model: string, seconds: number) => number | null;
  inventory: () => Inventory;
  /** Données d'un asset de la bibliothèque du projet. */
  data: (assetId: string) => Buffer | null;
  /**
   * Plan vidéo libre de droits (Pixabay d'abord) pour un moment de la vidéo, en rapport avec le métier ou le produit,
   * jamais déjà utilisé (`exclude` : plans déjà pris dans cette vidéo). Gratuit. Absent : aucun plan libre.
   */
  stockClip?: (req: StockClipRequest, exclude: Set<string>) => Promise<{ assetId: string; durationS: number } | null>;
  /**
   * Musique libre de droits (banque Openverse, licence commerciale enregistrée) pour l'humeur et la durée voulues.
   * Absente ou sans résultat : la musique composée par le studio.
   */
  music?: (mood: "calm" | "pulse" | "warm", durationS: number, style?: import("../media/song").SongStyle) => Promise<{ assetId: string; licence: string; credit: string; startS?: number } | null>;
};

/** Inventaire de la bibliothèque : seulement ce qui est réutilisable automatiquement (jamais un refusé). */
export function projectInventory(p: Project): Inventory {
  const services = p.business === "services";
  const cut = services ? undefined : validCutouts(p.id)[0];
  const logoId = p.brand?.logo?.assetId;
  const logo = logoId ? getAsset(logoId) : undefined;
  // Un projet fait avec SINA n'a que ses photos et celles de son site (23 décembre 2026) : sans elles, la vidéo ne montrait rien de lui.
  const duSite = usableByRole(p.id, "site", 6), siennes = usableByRole(p.id, "original", 6).filter((a) => a.origin === "upload");
  const photos: Asset[] = services ? [...realActivityPhotos(p.id), ...activityPhotos(p.id), ...duSite] : [...usableByRole(p.id, "lifestyle", 6), ...usableByRole(p.id, "scene", 4), ...usableByRole(p.id, "detail", 3), ...siennes, ...duSite];
  const seen = new Set<string>();
  const videos = all<Asset>("SELECT * FROM assets WHERE project_id = ? AND kind = 'video' AND role IN ('clip','video-source') AND deleted_at IS NULL AND status != 'rejected' ORDER BY created_at DESC LIMIT 12", p.id).filter(isAutoUsable);
  const screens = all<Asset>("SELECT * FROM assets WHERE project_id = ? AND role IN ('screenshot','screen') AND deleted_at IS NULL AND status != 'rejected' ORDER BY created_at DESC LIMIT 6", p.id);
  return {
    cutout: cut ? { id: cut.id } : null,
    logo: logo && !logo.deleted_at ? { id: logo.id } : null,
    photos: photos.filter((a) => a.kind === "image" && !seen.has(a.id) && seen.add(a.id)).map((a) => ({ id: a.id, role: a.role ?? "", origin: a.origin ?? "" })),
    videos: videos.flatMap((a) => {
      const meta=json<any>(a.meta as any,{});let durationS=Number(meta.durationS??0);
      if(!(durationS>0))try{durationS=Number(execFileSync("ffprobe",["-v","error","-show_entries","format=duration","-of","default=nw=1:nk=1",storagePath(a.storage_key)],{timeout:4000,encoding:"utf8",stdio:["ignore","pipe","ignore"]}).trim());if(durationS>0)run("UPDATE assets SET meta=json_set(COALESCE(meta,'{}'),'$.durationS',?) WHERE id=?",durationS,a.id);}catch{durationS=0;}
      return durationS>0?[{id:a.id,durationS,role:a.role??""}]:[];
    }),
    screens: screens.map((a) => ({ id: a.id })),
  };
}

export function realVideoDeps(ctx: JobContext | null, p: Project, aiActive: boolean): VideoV2Deps {
  const base = { userId: p.userId, projectId: p.id, jobId: ctx?.job.id ?? null };
  const ai = aiActive && llmConfigured();
  const chosenVoice = projectVoice(loadCreativeMemory(p.id,p).preferences);
  const small = (b: Buffer) => sharp(b).resize(768, 768, { fit: "inside" }).jpeg({ quality: 82 }).toBuffer();
  // Usage du plan (Images & Vidéos) : principal ou choix automatique de « Vidéos produit » ou « Vidéos UGC ».
  const prefer = (u: MediaUsage) => {
    const c = selectMedia(usageNeed(u));
    if (c) return { provider: c.provider, model: c.model };
    const p = usagePrimary(u);
    return p.inherited ? (routeFor("video_generation") ?? p) : p;
  };
  const preferred = { product: prefer("product_video"), ugc: prefer("ugc_video") };
  return {
    canWrite: ai,
    canReview: ai,
    generationAllowed: aiActive,
    writeScript: (system, prompt, key) => llmJson({ task: "video_direction", ...base, usageKey: key, promptKey: "video-v2-script", routing: { difficulty: "complex", deliverable: "video_v2" }, system, context: brainView(p, "video").stable, reference: skillReference("video_ad"), prompt, maxTokens: 3000 }, ScriptSchema),
    async reviewShot(frames, refs, text, key) {
      const images=await videoShotReviewImages(frames,refs);
      return await llmJson(videoShotReviewRequest(p,{...base,usageKey:key},images,text),ShotReviewSchema) as ShotReview;
    },
    async reviewVideo(frames, text, key) {
      const images = (await Promise.all(frames.map(small))).map((data, k) => ({ data, label: L(`image clé ${k + 1}`, `key frame ${k + 1}`) }));
      const review = (await llmJson({ task: "quality_control", ...base, usageKey: key, promptKey: "video-v2-review", routing: { ...VIDEO_REVIEW_ROUTING, deliverable: "video_v2" }, system: VIDEO_REVIEW_SYSTEM, context: brainView(p, "video").stable, images, prompt: `${text}\n${personCheckFr(peopleAllowedFor(p))}\nRéponds { "criteria": { "relevance": 0, "narrative": 0, "visual": 0, "continuity": 0, "product_fidelity": 0, "brand": 0, "realism": 0, "motion": 0, "editing": 0, "audio": 0, "sync": 0, "subtitles": 0, "commercial": 0 }, "issues": [], "personVisible": false, "fix": { "target": "shot|audio|subtitles|editing|script|none", "shotId": null, "instruction": "…" } }.`, maxTokens: VIDEO_REVIEW_OUTPUT_TOKENS }, VideoReviewSchema)) as VideoReview;
      return {...review,unchecked:["continuous_motion","audio_naturalness","word_alignment"]};
    },
    async image(req) {
      const { runImageEngineV2 } = await import("../image-v2/engine");
      const r = await runImageEngineV2(ctx, p.id, req);
      const o = r.outcomes.find((x) => x.assetId && (x.verdict === "FINAL" || x.verdict === "PROVISIONAL"));
      const a = o?.assetId ? getAsset(o.assetId) : undefined;
      return a ? { assetId: a.id, data: assetData(a) } : null;
    },
    async generateClip(req, key) {
      // Barrières existantes : forfait, budget IA, plafond de la tâche, tarif connu — vérifiées AVANT l'envoi.
      const usage = { ...base, usageKey: key };
      // Modèle choisi par le moteur (catalogue) ; relais vers le secours compatible si le principal échoue sans coût.
      if(!req.image){if(req.provider!=="alibaba"||req.people)throw new Error(L("Ce modèle ne sait pas filmer sans personne. Rien n'est lancé.", "This model can't film without a person. Nothing is started."));return wanTextClip(usage,{prompt:req.prompt,aspect:req.aspect,seconds:req.seconds,model:req.model,usage:"text_video"});}
      if (["google", "fal", "alibaba", "vertex", "kling", "byteplus", "runware"].includes(req.provider)) return aiClip(req.provider, usage, { image: req.image, prompt: req.prompt, aspect: req.aspect, seconds: req.seconds, people: req.people, model: req.model, usage: req.people ? "ugc_video" : "product_video" }, (m) => ctx?.progress(ctx.job.progress ?? 0.5, m));
      throw new Error(L(`Le Studio ne sait pas utiliser ce service de vidéo : ${req.provider}`, `The Studio can't use this video service: ${req.provider}`));
    },
    // Choix explicite uniquement : nouveaux timbres OpenAI ou synthèse locale historique.
    voiceId: chosenVoice ? isOpenAIVoice(chosenVoice) ? chosenVoice : `kokoro:${chosenVoice}` : null,
    voice: chosenVoice ? async(text,_id,key)=>{
      if(!voiceAvailable(chosenVoice)) throw new Error(L("La voix du projet n'est pas disponible : la vidéo n'est pas faite sans elle.", "The project's voice isn't available: the video isn't made without it."));
      if(isOpenAIVoice(chosenVoice)){const asset=await acquiredVoice(base,text,{voice:chosenVoice,lang:p.settings?.language==="en"?"en":"fr",speed:1});return {data:assetData(asset),mime:"audio/wav",assetId:asset.id};}
      const voice=chosenVoice;
      const dir=tmpDir("voice-v2");
      try {const out=path.join(dir,"voice.wav");await synthLine(text,out,{voice,lang:p.settings?.language==="en"?"en":"fr",speed:1});return {data:fs.readFileSync(out),mime:"audio/wav"};}
      finally {fs.rmSync(dir,{recursive:true,force:true});}
    } : null,
    stockClip: (req, exclude) => findStockClip(base, p, req, exclude),
    // Musique : la bibliothèque du studio (morceaux choisis par le propriétaire) d'abord, puis la banque Openverse.
    music: async (mood, durationS, style) =>
      (style ? await (await import("../music-library")).libraryMusicForProject(p, style, mood, durationS) : null) ?? (await import("../stock/music")).projectMusic(p, mood, durationS, new Set(), style),
    available: (provider) => !!activeProviderKey(provider as never),
    preferred: preferred.product,
    animated: mixAnimatedModel(),
    preferredFor: (people) => (people ? preferred.ugc : preferred.product),
    inventory: () => projectInventory(p),
    data: (assetId) => {
      const a = getAsset(assetId);
      return a && a.project_id === p.id && !a.deleted_at ? assetData(a) : null;
    },
  };
}
