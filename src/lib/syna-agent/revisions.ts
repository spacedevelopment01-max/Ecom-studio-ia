import { z } from "zod";
import { HttpError } from "../auth";
import { stableHash } from "../brain/hash";
import { all, id, json, now, one, run, tx } from "../db";
import { L } from "../i18n-server";
import { getAsset } from "../library";
import { changeFileMetadata, fileMetadataFingerprint } from "../library-local-change";
import { getProduct, updateProduct, variantSchema, type StudioProduct } from "../products/catalog";
import { loadProject, saveBrand, saveServices, type Project } from "../projects";
import type { PostRowV2 } from "../social-v2/approval";
import { editPostV2 } from "../social-v2/engine";
import { readCalendar } from "./calendar";
import type { AgentTool, ToolContext } from "./types";
import { refusVerrou } from "./verrous";
import { project } from "./tools/common";

type Post = PostRowV2 & { updated_at: number; approved_at: number | null; lock_token: string | null; remote_id: string | null; publish_job_id: string | null };
export const postVersion = (r: Post) => stableHash("sina-post", r);
const hash = (x: unknown) => stableHash("sina-revision", x);
const stale = () => new HttpError(409, L("Cet élément a changé ou est protégé. Relis-le avant toute modification.", "This item changed or is protected. Read it again first."));
const unavailable = () => new HttpError(404, L("Cette version n’est pas disponible dans ce projet.", "This version is unavailable in this project."));
function check(ok: boolean) { if (!ok) throw stale(); }
function asset(p: Project, target: string) {
  const x = getAsset(target);
  if (!x || x.project_id !== p.id || x.user_id !== p.userId || x.deleted_at != null) throw unavailable();
  return x;
}
export function draft(p: Project, target: string) {
  const r = one<Post>("SELECT * FROM posts WHERE project_id=? AND id=?", p.id, target);
  if (!r) throw unavailable();
  if (r.engine !== "v2" || !["draft", "review"].includes(r.status) || r.scheduled_at != null || r.approved_hash || r.approved_at ||
      r.remote_id || r.publish_job_id || r.lock_token || readCalendar(p.id)?.entries.some((e) => e.kind === "publication" && e.ref === r.id)) throw stale();
  return r;
}
export const postFields = (r: Post) => ({ title: r.title, caption: r.caption, hashtags: r.hashtags, media: json<string[]>(r.media, []) });
const productFields = (p: StudioProduct) => ({ ...p.data, status: p.status, variants: p.variants.map((v) => variantSchema.parse(v)) });
const serviceFields = (s: Project["services"]) => ({
  ...s, services: s.services.map(({ key, contentAliases, ...fields }) => fields),
});

type Backup =
  | { kind: "file"; fields: { name: string; folderId: string | null } }
  | { kind: "post"; fields: ReturnType<typeof postFields> }
  | { kind: "product"; fields: ReturnType<typeof productFields> }
  | { kind: "brand"; fields: NonNullable<Project["brand"]> }
  | { kind: "services"; fields: Project["services"] };
type Revision = { id: string; created_at: number; target: string; tool: string; label: string; before_json: string; after_hash: string; restored_at: number | null };

function store(ctx: ToolContext, tool: string, target: string, label: string, before: Backup, afterHash: string) {
  // Les anciens appels hors agent, sans fil, ne créent pas un journal orphelin.
  if (!one("SELECT 1 FROM agent_conversations WHERE id=? AND user_id=? AND project_id=?", ctx.conversationId, ctx.user.id, ctx.projectId)) return;
  run("INSERT INTO syna_revisions(id,conversation_id,run_id,tool,target,label,before_json,after_hash,created_at) VALUES(?,?,?,?,?,?,?,?,?)",
    id(), ctx.conversationId, ctx.runId, tool, target, label.slice(0, 180), JSON.stringify(before), afterHash, now());
}

export function saveProductPoint(ctx: ToolContext, tool: string, before: StudioProduct, after: StudioProduct) {
  // La disparition d'une variante peut casser des références. Ne pas promettre un retour dans ce cas.
  if (hash(before.variants.map((v) => v.id)) !== hash(after.variants.map((v) => v.id))) return;
  if (hash(productFields(before)) === hash(productFields(after))) return;
  store(ctx, tool, after.id, after.data.title, { kind: "product", fields: productFields(before) }, hash(after));
}
export function saveProfilePoint(ctx: ToolContext, before: Project, after: Project, kind: "services" | "brand") {
  if (kind === "brand" && before.brand && after.brand && hash(before.brand) !== hash(after.brand)) {
    store(ctx, "brand.save", after.id, after.brand.name, { kind, fields: before.brand }, hash([after.brand, after.name]));
  }
  if (kind === "services" && hash(before.services) !== hash(after.services)) {
    store(ctx, "services.profile", after.id, L("Profil des prestations", "Service profile"), { kind, fields: before.services }, hash([after.services, after.servicesVersion]));
  }
}

const key = z.string().min(1).max(40);
const fileArgs = z.object({ assetId: key, version: z.string().min(1).max(100),
  name: z.string().trim().min(1).max(200).optional(), folderId: key.nullable().optional(),
}).strict().refine((a) => a.name !== undefined || a.folderId !== undefined);
const fileTool: AgentTool<z.infer<typeof fileArgs>> = {
  name: "files.edit", module: "fichiers", kind: "write", needsProject: true,
  description: "Nom ou dossier du fichier (version de files.list, folderId de files.folders ou null pour racine).",
  args: fileArgs,
  run: (ctx, { assetId, version, ...fields }) => tx(() => {
    const p = project(ctx), a = asset(p, assetId);
    check(fileMetadataFingerprint(a) === version);
    const before = { name: a.name, folderId: a.folder_id };
    changeFileMetadata({ projectId: p.id, userId: p.userId, assetId }, fields, version);
    const read = asset(p, assetId), after = { name: read.name, folderId: read.folder_id };
    check(hash(after) === hash({ ...before, ...fields }));
    if (hash(after) === hash(before)) return { ok: true, summary: L("Ce fichier était déjà à jour.", "This file was already up to date.") };
    store(ctx, "files.edit", assetId, read.name, { kind: "file", fields: before }, fileMetadataFingerprint(read));
    const summary = L("Nom et dossier vérifiés.", "Name and folder verified.");
    return { ok: true, summary, data: { assetId, version: fileMetadataFingerprint(read), ...after }, changes: [{ module: "fichiers", object: read.name, summary, before, after, verified: true }] };
  }),
};
const folders: AgentTool = {
  name: "files.folders", module: "fichiers", kind: "read", needsProject: true, args: z.object({}).strict(),
  description: "Dossiers du projet.",
  run: (ctx) => ({ ok: true, summary: L("Dossiers relus.", "Folders checked."), data: all("SELECT id AS folderId,name,parent_id AS parentId FROM folders WHERE project_id=? ORDER BY name LIMIT 100", project(ctx).id) }),
};
const postArgs = z.object({ postId: key, version: z.string().min(1).max(100), title: z.string().max(200).optional(), caption: z.string().max(12000).optional(),
  hashtags: z.string().max(500).optional(), media: z.array(key).max(10).optional(),
}).strict().refine((a) => [a.title, a.caption, a.hashtags, a.media].some((x) => x !== undefined));
export function applyPost(p: Project, r: Post, fields: Partial<ReturnType<typeof postFields>>) {
  for (const aid of fields.media ?? []) asset(p, aid);
  editPostV2(p, r.id, fields);
  const read = draft(p, r.id);
  check(hash(postFields(read)) === hash({ ...postFields(r), ...fields }));
  return read;
}
const postTool: AgentTool<z.infer<typeof postArgs>> = {
  name: "posts.edit", module: "publications", kind: "write", needsProject: true,
  description: "Retouche un brouillon non validé hors calendrier (id et version de posts.list). Ne publie rien.",
  args: postArgs,
  run: (ctx, { postId, version, ...fields }) => tx(() => {
    const p = project(ctx), r = draft(p, postId);
    check(postVersion(r) === version);
    const before = postFields(r);
    if (hash({ ...before, ...fields }) === hash(before)) return { ok: true, summary: L("Le brouillon était déjà à jour.", "The draft was already up to date.") };
    const read = applyPost(p, r, fields);
    store(ctx, "posts.edit", postId, read.title || read.network, { kind: "post", fields: before }, postVersion(read));
    const summary = L("Brouillon modifié et relu, sans publication.", "Draft edited and verified. Nothing published.");
    return { ok: true, summary, data: { postId, version: postVersion(read) }, changes: [{ module: "publications", object: read.title || read.network, summary, after: Object.keys(fields), verified: true }] };
  }),
};

export function revision(ctx: ToolContext, revisionId: string) {
  return one<Revision>(`SELECT r.* FROM syna_revisions r JOIN agent_conversations c ON c.id=r.conversation_id
    WHERE r.conversation_id=? AND r.id=? AND c.user_id=? AND c.project_id=? AND r.restored_at IS NULL`,
    ctx.conversationId, revisionId, ctx.user.id, ctx.projectId);
}
const history: AgentTool = {
  name: "project.history", module: "projet", kind: "read", needsProject: true,
  description: "Points de retour par élément et runId, 10 par page. studio.apply se restaure avec studio.undo, les autres avec project.undo.",
  args: z.object({ offset:z.number().int().min(0).max(1000000).optional() }).strict(),
  run(ctx, {offset=0}) {
    const p = project(ctx);
    if (!one("SELECT 1 FROM agent_conversations WHERE id=? AND user_id=? AND project_id=?", ctx.conversationId, ctx.user.id, p.id)) throw unavailable();
    const revisions = all("SELECT id AS revisionId,run_id AS runId,tool,label,target,created_at AS date FROM syna_revisions WHERE conversation_id=? AND restored_at IS NULL ORDER BY created_at DESC,rowid DESC LIMIT 10 OFFSET ?", ctx.conversationId, offset);
    const changes = all("SELECT run_id AS runId,tool,module,substr(object,1,100) AS object,substr(summary,1,160) AS summary,created_at AS date FROM syna_changes WHERE conversation_id=? AND verified=1 ORDER BY created_at DESC,rowid DESC LIMIT 10 OFFSET ?", ctx.conversationId, offset);
    return { ok: true, summary: L("Historique relu.", "History checked."), data: { revisions, changes } };
  },
};
const undo: AgentTool<{ revisionId: string }> = {
  name: "project.undo", module: "projet", kind: "write", needsProject: true, sensitive: true,
  description: "Annule une modification de project.history sauf studio.apply (utiliser studio.undo).",
  args: z.object({ revisionId: key }).strict(),
  preview(ctx, { revisionId }) {
    const r = revision(ctx, revisionId);
    if (r?.tool === "studio.apply") throw new HttpError(409, L("Utilise studio.undo pour cette sélection.", "Use studio.undo for this selection."));
    return r ? L(`Revenir à la version précédente de « ${r.label} » ? Modification du ${new Date(r.created_at).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}.`, `Restore the version of “${r.label}” before the change at ${new Date(r.created_at).toISOString()}?`) : L("Version indisponible.", "Version unavailable.");
  },
  run: (ctx, { revisionId }) => tx(() => {
    const p = project(ctx), r = revision(ctx, revisionId);
    if (!r) throw unavailable();
    const locked = refusVerrou(ctx.conversationId, r.tool);
    if (locked) return locked;
    const b = JSON.parse(r.before_json) as Backup;
    if (b.kind === "product") {
      const current = getProduct(p.id, r.target);
      check(hash(current) === r.after_hash);
      updateProduct(p.id, r.target, { ...b.fields, version: current.version });
      check(hash(productFields(getProduct(p.id, r.target))) === hash(b.fields));
    } else if (b.kind === "file") {
      check(fileMetadataFingerprint(asset(p, r.target)) === r.after_hash);
      changeFileMetadata({ assetId: r.target, projectId: p.id, userId: p.userId }, b.fields, r.after_hash);
      const read = asset(p, r.target);
      check(read.name === b.fields.name && read.folder_id === b.fields.folderId);
    } else if (b.kind === "post") {
      const current = draft(p, r.target);
      check(postVersion(current) === r.after_hash);
      applyPost(p, current, b.fields);
    } else if (b.kind === "services") {
      check(hash([p.services, p.servicesVersion]) === r.after_hash);
      saveServices(p.id, b.fields, p.servicesVersion);
      check(hash(serviceFields(loadProject(p.id).services)) === hash(serviceFields(b.fields)));
    } else if (b.kind === "brand") {
      check(hash([p.brand, p.name]) === r.after_hash);
      saveBrand(p.id, b.fields);
      check(hash(loadProject(p.id).brand) === hash(b.fields));
    } else throw unavailable();
    check(run("UPDATE syna_revisions SET restored_at=? WHERE id=? AND restored_at IS NULL", now(), r.id).changes === 1);
    const summary = L("Version précédente restaurée et vérifiée.", "Previous version restored and verified.");
    return { ok: true, summary, data: { restoredTool: r.tool }, changes: [{ module: "projet", object: r.label, summary, verified: true }] };
  }),
};

export const revisionTools = [fileTool, folders, postTool, history, undo];
