/** Fichiers, images (bibliothèque et génération native devisée), vidéos (montage local au rythme voulu, rendu). */
import { z } from "zod";
import { HttpError } from "../../auth";
import { all, id as newId, json, now, one, run, tx } from "../../db";
import { fileMetadataFingerprint } from "../../library-local-change";
import { createFolder, listFolders } from "../../library";
import { enqueue } from "../../jobs";
import { NativeImageRequestSchema, quoteNativeImageGeneration, checkedNativeImageApproval, nativeImageJobKey } from "../../image-v2/native-approval";
import { imageBindingHash } from "../../image-v2/request-binding";
import { conversationMotionDocument } from "../../video-v2/conversation-motion";
import { latestVideo, listVideoVersions, saveVideoVersion } from "../../video-v2/store";
import { assertAdvertising } from "../../job-entitlements";
import { L, uiLang } from "../../i18n-server";
import { nomMontre } from "../../nom-de-fichier";
import { ouSertLeFichier } from "../../fichiers-utilises";
import { docMontageFini } from "../../video-v2/montage-fini";
import { imagesDuMontage } from "../../video-v2/montage-photos";
import type { SongStyle } from "../../media/song-styles";
import type { AgentTool, ToolContext, ToolResult } from "../types";
import { project, short } from "./common";
import { currentStep, horsDuChemin, journeyOf, setStep, stepReady, updateJourney } from "../journey";

const filesTool: AgentTool<{ assetId?: string; kind?: "image" | "video" | "archive" | "document"; limit?: number }> = {
  name: "files.list", module: "fichiers", kind: "read", needsProject: true,
  description: "Médias avec assetId, version, origine, rôle, dimensions et dossier.",
  args: z.object({ assetId: z.string().min(1).max(40).optional(), kind: z.enum(["image", "video", "archive", "document"]).optional(), limit: z.number().int().min(1).max(200).default(60) }).strict(),
  run: (ctx, a) => {
    const p = project(ctx);
    const rows = all<any>(`SELECT * FROM assets WHERE project_id=? AND deleted_at IS NULL ${a.assetId ? "AND id=?" : ""} ${a.kind ? "AND kind=?" : ""} ORDER BY created_at DESC LIMIT ?`, p.id, ...(a.assetId ? [a.assetId] : []), ...(a.kind ? [a.kind] : []), a.limit);
    return { ok: true, summary: L(`${rows.length} média(s).`, `${rows.length} media.`), data: rows.map((r) => { const m = json<any>(r.meta, {}); return { assetId: r.id, version: fileMetadataFingerprint(r), name: nomMontre(r, uiLang()), kind: r.kind, role: r.role, origin: r.origin, folderId: r.folder_id, width: m.width, height: m.height, duration: m.duration, at: r.created_at, ...(a.assetId ? { sertA: ouSertLeFichier(p, r.id).map((x) => `${x.type} : ${x.label}`) } : {}) }; }) };
  },
};

const folderTool: AgentTool<{ name: string; parentId?: string | null }> = {
  name: "files.folder", module: "fichiers", kind: "write", needsProject: true,
  description: "Crée un dossier dans les Fichiers du projet.",
  args: z.object({ name: z.string().min(1).max(80), parentId: z.string().max(40).nullable().optional() }).strict(),
  run: (ctx, a) => {
    const p = project(ctx), f: any = createFolder(p.id, a.name, a.parentId ?? null), ok = listFolders(p.id).some((x: any) => x.id === f.id);
    return { ok, summary: L(`Dossier « ${a.name} » créé.`, `Folder "${a.name}" created.`), data: { folderId: f.id }, changes: [{ module: "fichiers", object: a.name, summary: L("dossier créé", "folder created"), verified: ok }] };
  },
};

/** Une reprise du worker doit conserver les mêmes références et le même devis signé. */
const imagesTool: AgentTool<z.infer<typeof NativeImageRequestSchema>> = {
  name: "images.generate", module: "images", kind: "generate", needsProject: true,
  description: "1 à 4 images dans Fichiers, libres de droits en priorité, sinon génération contrôlée après accord. Reprise automatique.",
  args: NativeImageRequestSchema,
  estimate: async (ctx, a) => {
    const p = project(ctx), operationId = "syna-" + newId();
    const q = await quoteNativeImageGeneration(ctx.user,p.id,operationId,a);
    tx(() => {
      run("DELETE FROM syna_image_quotes WHERE expires_at < ?",now());
      run("INSERT OR REPLACE INTO syna_image_quotes(run_id,operation_id,request_hash,token,expires_at) VALUES(?,?,?,?,?)",
        ctx.runId,operationId,imageBindingHash({tool:"images.generate",args:a}),q.approvalToken,q.expiresAt);
    });
    const n=a.count??1,sujet=a.topic?.trim().replace(/[.\s]+$/,"").slice(0,90);
    return {maxMicro:q.maximumMicro,probableMicro:q.estimateMicro,label:L(`${n>1?`${n} images`:"une image"}${sujet?` : « ${sujet} »`:""}, contrôlée${n>1?"s":""} avant de t'être montrée${n>1?"s":""}`,`${n>1?`${n} images`:"one image"}${sujet?`: “${sujet}”`:""}, checked before you see ${n>1?"them":"it"}`)};
  },
  run: async (ctx, a) => {
    const p = project(ctx);
    const q = one<{operationId:string;token:string;approved:number}>(
      "SELECT q.operation_id operationId,q.token,(json_extract(r.pending_json,'$.tool')='images.generate' AND json_extract(r.pending_json,'$.approved')=1) approved " +
      "FROM syna_image_quotes q JOIN syna_runs r ON r.id=q.run_id WHERE q.run_id=? AND r.conversation_id=? AND r.project_id=? AND r.user_id=? AND q.request_hash=? AND q.expires_at>=?",
      ctx.runId,ctx.conversationId,p.id,ctx.user.id,imageBindingHash({tool:"images.generate",args:a}),now());
    if (!q) throw new HttpError(409,L("Le devis des images a changé ou expiré. Demande une nouvelle proposition.", "Request a fresh image quote."));
    const approval = await checkedNativeImageApproval(ctx.user, p.id, q.operationId, a, q.token, true);
    if (approval.cost.capMicro > 0 && !q.approved) throw new HttpError(409,L("Ton accord est nécessaire.", "Your approval is required."));
    const job = enqueue({ userId: ctx.user.id, projectId: p.id, type: "image.v2", idempotencyKey: nativeImageJobKey(ctx.user.id, p.id, q.operationId, a), maxAttempts: 1, label: L("Images : création demandée à SINA", "Images: created with SINA"), payload: { projectId: p.id, request: a, costCapMicro: approval.cost.capMicro, nativeImageQuote: { operationId: q.operationId, requestHash: imageBindingHash(a), token: q.token } } });
    run("DELETE FROM syna_image_quotes WHERE run_id=? AND operation_id=?",ctx.runId,q.operationId);
    return { ok: true, summary: L("Création d'images lancée ; SINA relira les images obtenues.", "Image creation started."), jobs: [job.id] };
  },
};

const Scene = z.object({ assetId: z.string().max(40), durationS: z.number().min(0.8).max(60).default(3), camera: z.enum(["static", "push_in", "pull_out", "pan_left", "pan_right", "tilt_up"]).default("push_in"), title: z.string().max(40).default(""), titleColor: z.string().regex(/^#[a-fA-F0-9]{6}$/).default("#FFFFFF"), place: z.enum(["top", "lower"]).default("lower") }).strict();

const MUSIQUES: Record<"none" | "calm" | "warm" | "pulse", SongStyle | null> = { none: null, calm: "calm", warm: "acoustic", pulse: "pop" };
type Montage = { purpose: "ad" | "organic"; aspect: "9:16" | "16:9" | "1:1" | "4:5"; scenes: z.infer<typeof Scene>[]; line: string; cta: string; music: "none" | "calm" | "warm" | "pulse"; rhythmFromAttachmentId?: string };
type MontagePret = { refus: string } | { scenes: Montage["scenes"]; rhythm: number[] | null; doc: ReturnType<typeof conversationMotionDocument> };
/** Regarde les images et compose le film : rien n'est encore écrit. */
async function preparerLeMontage(ctx: ToolContext, a: Montage): Promise<MontagePret> {
  const p = project(ctx);
  if (a.purpose === "ad") assertAdvertising(p.id);
  let scenes = a.scenes;
  let rhythm: number[] | null = null;
  if (a.rhythmFromAttachmentId) {
    const at = ctx.attachment(a.rhythmFromAttachmentId) as any;
    if (!at || at.kind !== "video") return { refus: L("Vidéo de référence introuvable dans ce fil.", "Reference video not found.") };
    const shots: number[] = (at.analysis?.shots ?? []).filter((x: number) => x > 0);
    if (!shots.length) return { refus: L("La vidéo de référence n'a pas de plans mesurables.", "No measurable shots.") };
    rhythm = scenes.map((_, i) => Math.min(60, Math.max(0.8, Number(shots[i % shots.length].toFixed(2)))));
    scenes = scenes.map((s, i) => ({ ...s, durationS: rhythm![i] }));
  }
  const plan: any = { tool: "videos.motion", aspect: a.aspect, purpose: a.purpose, scenes: scenes.map((s) => ({ durationS: s.durationS, camera: s.camera, title: s.title, titleColor: s.titleColor, place: s.place })), line: a.line, cta: a.cta, music: a.music };
  // Sans vidéo de référence, le même montage que l'onglet Vidéos : le produit entier, des mots toujours lisibles, la marque à la fin.
  const doc = ctx.natif && !rhythm
    ? await docMontageFini(p, { images: scenes.map((s) => ({ assetId: s.assetId, titre: s.title })), aspect: a.aspect, secondes: Math.min(30, Math.max(3 * scenes.length, Math.round(scenes.reduce((n, s) => n + s.durationS, 0)))), musique: MUSIQUES[a.music], fin: a.line, appel: a.cta, publicite: a.purpose === "ad" }, imagesDuMontage(p.id, scenes.map((s) => s.assetId)))
    : conversationMotionDocument(p, plan, scenes.map((s) => s.assetId));
  return { scenes, rhythm, doc };
}
/** Enregistre le film composé et lance son montage, d'un seul trait. */
function ecrireLeMontage(ctx: ToolContext, a: Montage, m: MontagePret): ToolResult {
  if ("refus" in m) return { ok: false, summary: m.refus };
  const p = project(ctx), { scenes, rhythm, doc } = m;
  const docKey = `vid:${newId()}`;
  const v = saveVideoVersion(p.id, docKey, doc, { note: rhythm ? `montage SINA au rythme de la vidéo de référence (${rhythm.join(" / ")} s)` : "montage SINA" } as any);
  const read = latestVideo(p.id, docKey);
  const job = enqueue({ userId: ctx.user.id, projectId: p.id, type: "video.v2.render", label: L("Vidéo : montage SINA", "Video: SINA edit"), payload: { projectId: p.id, docKey, expectedVersionId:v.id, request: { as: a.purpose === "ad" ? "ad" : "post" }, costCapMicro: 0 }, maxAttempts: 1 });
  const step = a.purpose === "ad" ? 10 : 9;
  if (read && stepReady(step) && currentStep(journeyOf(ctx.conversationId)) === step) {
    updateJourney(ctx.conversationId, (j) => {
      if (horsDuChemin(j) || currentStep(j) !== step) return;
      const films = j.films ??= {};
      films[a.purpose] = [...(films[a.purpose] ?? []), job.id];
      setStep(j, step, "doing");
    });
  }
  const secondes = scenes.reduce((n, s) => n + s.durationS, 0).toLocaleString(uiLang() === "en" ? "en-GB" : "fr-FR", { maximumFractionDigits: 1 });
  return { ok: !!read, summary: L(`Ta vidéo${a.purpose === "ad" ? " publicitaire" : ""} se prépare : ${scenes.length} plan${scenes.length > 1 ? "s" : ""}, ${secondes} secondes${rhythm ? ", au rythme de ta vidéo de référence" : ""}.`, `Your ${a.purpose === "ad" ? "ad video" : "video"} is on its way: ${scenes.length} shot(s), ${secondes} seconds${rhythm ? ", at your reference video's pace" : ""}.`), jobs: [job.id], data: { docKey, version: (v as any).version ?? (v as any).number, durations: scenes.map((s) => s.durationS) },
    changes: [{ module: "vidéos", object: L("montage", "edit"), summary: `${scenes.length} plans : ${scenes.map((s) => s.durationS).join(" / ")} s`, after: { docKey, durations: scenes.map((s) => s.durationS) }, verified: !!read }] };
}
const montageTool: AgentTool<Montage> = {
  name: "video.montage", module: "vidéos", kind: "write", needsProject: true,
  description: "Montage LOCAL gratuit des images du projet, 1 à 6 scènes et musique synthétique. rhythmFromAttachmentId reprend les durées des plans dans l’ordre (0,8–60 s). MP4 en arrière-plan dans Vidéos, aucune prise filmée générée.",
  args: z.object({ purpose: z.enum(["ad", "organic"]), aspect: z.enum(["9:16", "16:9", "1:1", "4:5"]), scenes: z.array(Scene).min(1).max(6), line: z.string().max(70).default(""), cta: z.string().max(80).default(""), music: z.enum(["none", "calm", "warm", "pulse"]).default("pulse"), rhythmFromAttachmentId: z.string().max(40).optional() }).strict(),
  prepare: preparerLeMontage,
  run: (ctx, a, pret) => (pret ? ecrireLeMontage(ctx, a, pret as MontagePret) : preparerLeMontage(ctx, a).then((m) => ecrireLeMontage(ctx, a, m))),
};

const videosTool: AgentTool<{ docKey?: string }> = {
  name: "videos.list", module: "vidéos", kind: "read", needsProject: true,
  description: "Vidéos, versions, durées et MP4 par docKey.",
  args: z.object({ docKey: z.string().max(80).optional() }).strict(),
  run: (ctx, a) => {
    const p = project(ctx);
    const keys = a.docKey ? [a.docKey] : all<{ doc_key: string }>("SELECT DISTINCT doc_key FROM video_documents WHERE project_id=? ORDER BY created_at DESC LIMIT 20", p.id).map((r) => r.doc_key);
    const out = keys.map((k) => { const l = latestVideo(p.id, k); return l ? { docKey: k, version: l.version.version, note: l.version.note, clips: (l.doc as any).clips?.map((c: any) => ({ id: c.id, durationS: c.durationS, source: c.source?.kind })), renderedAssetId: l.version.renderedAssetId, versions: listVideoVersions(p.id, k).length } : null; }).filter(Boolean);
    return { ok: true, summary: L(`${out.length} vidéo(s).`, `${out.length} video(s).`), data: out };
  },
};

export const mediaTools: AgentTool[] = [filesTool, folderTool, imagesTool, montageTool, videosTool];
export const _m = { short };
