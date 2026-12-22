import { z } from "zod";
import { applyOps } from "../../ad-doc/ops";
import { assertDocVersion, latestDoc, organicDocument, saveAndRender, saveVersion } from "../../ad-doc/store";
import type { AdDocument, Layer } from "../../ad-doc/types";
import { applyVideoOps } from "../../video-v2/ops";
import { latestVideo, referencedAssets, saveVideoVersion } from "../../video-v2/store";
import type { VideoDocument } from "../../video-v2/types";
import { one, tx } from "../../db";
import { enqueue } from "../../jobs";
import { assertAdvertising } from "../../job-entitlements";
import { fileMetadataFingerprint } from "../../library-local-change";
import { L } from "../../i18n-server";
import type { Project } from "../../projects";
import { DocOpSchema } from "../tools/commerce";
import type { AgentTool } from "../types";
import { change, hash, key, media, usable, requireThat, rows, scoped, type Restore, type Target } from "./core";
const videoOperation = z.discriminatedUnion("op", [
  z.object({ op: z.literal("text"), clipId: key, layerId: key, text: z.string().max(2000) }).strict(),
  z.object({ op: z.literal("subtitle_text"), cueId: key, text: z.string().trim().min(1).max(500) }).strict(),
  z.object({ op: z.literal("duration"), clipId: key, durationS: z.number().min(0.8).max(60) }).strict(),
  z.object({ op: z.literal("reorder"), clipId: key, index: z.number().int().min(0).max(119) }).strict(),
  z
    .object({
      op: z.literal("transition"),
      clipId: key,
      kind: z.enum(["cut", "fade", "slide", "zoom", "wipe"]),
      durationS: z.number().min(0).max(1.2).optional(),
    })
    .strict(),
  z
    .object({
      op: z.literal("replace_media"),
      clipId: key,
      media: z.object({ kind: z.literal("image"), assetId: key }).strict(),
    })
    .strict(),
]);
export const creativeEdits = [
  z.object({ kind: z.literal("visual"), docKey: key, ops: z.array(DocOpSchema).min(1).max(16) }).strict(),
  z.object({ kind: z.literal("video"), docKey: key, ops: z.array(videoOperation).min(1).max(16) }).strict(),
] as const;
const creative = z.discriminatedUnion("kind", creativeEdits);
type Pair = [string, unknown, unknown];
function describeLayers(p: Project, a: Layer[], b: Layer[]) {
  const pairs: Pair[] = [];
  function image(id: string | null) {
    return id ? media(p, id, "logo").name + " (" + id + ")" : "—";
  }
  for (const l of a) {
    const k = b.find((x) => x.id === l.id);
    requireThat(k);
    if (hash(l) === hash(k)) continue;
    const name = l.name || l.role || l.id;
    if ((l.kind === "text" || l.kind === "button") && (k.kind === "text" || k.kind === "button"))
      pairs.push([name, l.text, k.text], [name + " · couleur", l.color, k.color]);
    if (l.kind === "image" && k.kind === "image") pairs.push([name, image(l.assetId), image(k.assetId)]);
    pairs.push(
      [name + " · position", [l.x, l.y], [k.x, k.y]],
      [name, l.visible ? "visible" : "masqué", k.visible ? "visible" : "masqué"],
    );
  }
  return rows(pairs);
}
const clipLayers = (c: VideoDocument["clips"][number]) => [
  ...(c.source.kind === "doc" ? c.source.doc.layers : []),
  ...c.overlays,
];
export function videoDetail(doc: VideoDocument, start: number) {
  return {
    aspect: doc.aspect,
    count: doc.clips.length,
    clips: doc.clips.slice(start, start + 6).map((c, i) => ({
      id: c.id,
      index: start + i,
      label: c.label,
      durationS: c.durationS,
      source: c.source.kind,
      transition: c.transitionIn,
      layers: clipLayers(c).map((l) => ({ id: l.id, locked: l.locked, ...("text" in l ? { text: l.text } : {}) })),
      subtitles: doc.subtitles.cues.filter((q) => q.clipId === c.id).map((q) => ({ cueId: q.id, text: q.text })),
    })),
  };
}
function describeVideo(p: Project, a: VideoDocument, b: VideoDocument) {
  const describeSource = (v: VideoDocument["clips"][number]["source"]) =>
    "assetId" in v ? media(p, v.assetId).name + " (" + v.assetId + ")" : v.kind;
  return a.clips
    .map((c, i) => {
      const j = b.clips.findIndex((x) => x.id === c.id),
        k = b.clips[j];
      requireThat(k);
      const transition = (x: typeof c) => x.transitionIn.kind + " " + x.transitionIn.durationS + " s";
      const pairs: Pair[] = [
        ["Plan", i + 1, j + 1],
        ["Durée", c.durationS + " s", k.durationS + " s"],
        ["Transition", transition(c), transition(k)],
        ["Média", describeSource(c.source), describeSource(k.source)],
      ];
      for (const s of a.subtitles.cues.filter((x) => x.clipId === c.id)) {
        const t = b.subtitles.cues.find((x) => x.id === s.id);
        pairs.push(["Sous-titre", s.text, t?.text]);
      }
      const lines = [rows(pairs), describeLayers(p, c.overlays, k.overlays)];
      if (c.source.kind === "doc" && k.source.kind === "doc")
        lines.push(describeLayers(p, c.source.doc.layers, k.source.doc.layers));
      const result = lines.filter(Boolean).join("\n");
      return result ? "Plan " + (i + 1) + " · " + result : "";
    })
    .filter(Boolean)
    .join("\n");
}
function visualAssets(p: Project, doc: AdDocument) {
  return doc.layers.flatMap((l) =>
    l.kind === "image" && l.assetId ? [fileMetadataFingerprint(media(p, l.assetId, "logo"))] : [],
  );
}
function videoAssets(p: Project, doc: VideoDocument) {
  if (doc.meta.intent === "video_ad" || doc.meta.promo) assertAdvertising(p.id);
  return referencedAssets(doc).map((id) => fileMetadataFingerprint(media(p, id)));
}
function visual(p: Project, key: string) {
  const current = latestDoc(p.id, key);
  requireThat(current);
  assertDocVersion(p.id, key, current.version.version);
  if (!organicDocument(p.id, key)) assertAdvertising(p.id);
  return current;
}
function video(p: Project, key: string) {
  const current = latestVideo(p.id, key);
  requireThat(
    current &&
      one<{ n: number }>("SELECT max(version) AS n FROM video_documents WHERE project_id=? AND doc_key=?", p.id, key)?.n ===
        current.version.version,
  );
  requireThat(
    !one("SELECT 1 FROM jobs WHERE project_id=? AND type LIKE 'video.v2%' AND status IN ('queued','running','paused')", p.id),
    L("Un montage est en cours.", "Video work is in progress."),
  );
  return current;
}
const editable = <T extends AdDocument | VideoDocument>(d: T): T => ({ ...d, meta: { ...d.meta, source: "user" } });
export function creativeTarget(p: Project, e: z.infer<typeof creative>, restore?: Restore): Target {
  const docKey = e.docKey,
    note = restore ? "Restauration SINA" : "Retouche SINA";
  const key = e.kind + ":" + docKey;
  if (e.kind === "visual") {
    const item = visual(p, docKey);
    if (!restore) for (const op of e.ops) if (op.op === "image") usable(p, op.assetId, "image");
    function read() {
      const value = editable(visual(p, docKey).doc);
      return { value, guard: visualAssets(p, value) };
    }
    const before = read().value;
    const after = restore ? (restore.previous as AdDocument) : editable(applyOps(before, e.ops));
    const organic = organicDocument(p.id, docKey);
    return change({
      key,
      source: organic ? "posts.edit" : "ads.edit",
      module: organic ? "publications" : "publicités",
      label: organic ? L("L'image d'une publication", "A post's image") : L(`Publicité au format ${item.doc.format.aspect}`, `Ad, ${item.doc.format.aspect}`),
      before,
      restore,
      read,
      dependencies: [item.version.id, visualAssets(p, after)],
      next: () => after,
      describe: (a, b) => describeLayers(p, a.layers, b.layers),
      write(v) {
        saveVersion(p.id, docKey, v, { note });
      },
    });
  }
  const item = video(p, docKey);
  function read() {
    const value = editable(video(p, docKey).doc);
    return { value, guard: videoAssets(p, value) };
  }
  const before = read().value;
  if (!restore)
    for (const op of e.ops) {
      if (op.op === "replace_media") usable(p, op.media.assetId, "image");
      if (op.op === "reorder") requireThat(op.index < before.clips.length);
    }
  const after = restore ? (restore.previous as VideoDocument) : applyVideoOps(before, e.ops);
  if (!restore)
    for (const op of e.ops) {
      if (op.op === "subtitle_text") {
        const cue = after.subtitles.cues.find((c) => c.id === op.cueId);
        if (cue) delete cue.words;
      }
    }
  return change({
    key,
    source: "videos.edit",
    module: "vidéos",
    label: L(`Vidéo au format ${item.doc.aspect}`, `Video, ${item.doc.aspect}`),
    before,
    read,
    restore,
    dependencies: [item.version.id, videoAssets(p, after)],
    next: () => after,
    describe: (a, b) => describeVideo(p, a, b),
    write(v) {
      saveVideoVersion(p.id, docKey, v, { note });
    },
  });
}
const renderArgs = z.object({ kind: z.enum(["visual", "video"]), docKey: key, version: z.number().int().positive() }).strict();
export const renderTool: AgentTool<z.infer<typeof renderArgs>> = {
  name: "studio.render",
  module: "créations",
  kind: "write",
  needsProject: true,
  args: renderArgs,
  description:
    "Rendu local d’une version enregistrée (ads.list ou videos.list). Pour une vidéo, attendre la tâche et vérifier le MP4. Aucun envoi.",
  async run(ctx, { kind, docKey, version }) {
    const p = scoped(ctx);
    if (kind === "video")
      return tx(() => {
        const cur = video(p, docKey);
        requireThat(cur.version.version === version);
        videoAssets(p, cur.doc);
        const job = enqueue({
          userId: p.userId,
          projectId: p.id,
          type: "video.v2.render",
          label: L("Vidéo créée par SINA", "Video created by SINA"),
          payload: { projectId: p.id, docKey, expectedVersionId: cur.version.id, costCapMicro: 0 },
          maxAttempts: 1,
        });
        return {
          ok: true,
          summary: L("La création du fichier vidéo est lancée. Attends la fin du travail.", "Creating the video file has started. Wait for the work to finish."),
          jobs: [job.id],
          data: { docKey, version },
        };
      });
    const cur = visual(p, docKey);
    requireThat(cur.version.version === version);
    const fingerprint = hash(visualAssets(p, cur.doc));
    const out = await saveAndRender(p.id, p.userId, docKey, editable(cur.doc), "Rendu SINA", {
      expectedVersion: version,
      validate: () => {
        const fresh = scoped(ctx);
        requireThat(fingerprint === hash(visualAssets(fresh, visual(fresh, docKey).doc)));
        return undefined;
      },
    });
    requireThat(out.renderedAssetId && latestDoc(p.id, docKey)?.version.id === out.id);
    const result = media(p, out.renderedAssetId, "image");
    return {
      ok: true,
      summary: L("L'image est faite et rangée dans tes fichiers.", "The image is done and stored in your files."),
      data: { docKey, version: out.version, assetId: result.id },
      changes: [{ module: "fichiers", object: result.name, summary: L("Image créée", "Image created"), verified: true }],
    };
  },
};
