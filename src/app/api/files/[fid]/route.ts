import {changeFileMetadata,restoreFileMetadata} from '@/lib/library-local-change';
import { fluxDuFichier } from "@/lib/flux-fichier";
import fs from "node:fs";
import { oublierLeRefus, recordMediaRejection } from "@/lib/brain/rejections";
import { z } from "zod";
import { all, json, now, one, run } from "@/lib/db";
import { body, handle, ok, parseRange } from "@/lib/http";
import { HttpError, ownedProject, requireUser } from "@/lib/auth";
import { getAsset, publicAssetSummary, usagesOf, type Asset } from "@/lib/library";
import { ouPoserLeFichier, ouSertLeFichier } from "@/lib/fichiers-utilises";
import { nomAuTelechargement } from "@/lib/nom-de-fichier";
import { storagePath } from "@/lib/storage";
import { L, uiLang } from "@/lib/i18n-server";
import { assertAssetScope } from "@/lib/project-security";

export const runtime = "nodejs";

async function assetOf(ctx: { params: Promise<{ fid: string }> }) {
  const user = await requireUser();
  const { fid } = await ctx.params;
  const a = getAsset(fid);
  if (!a) throw new HttpError(404, L("Fichier introuvable.", "File not found."));
  ownedProject(user, a.project_id);
  assertAssetScope(a);
  return a;
}

/** Envoi du fichier avec prise en charge des requêtes partielles (lecture vidéo). */
export const GET = handle(async (req: Request, ctx: { params: Promise<{ fid: string }> }) => {
  const a = await assetOf(ctx);
  const u = new URL(req.url).searchParams;
  if (u.get("info") === "1") {
    const versions = all<Asset>("SELECT * FROM assets WHERE project_id = ? AND user_id=? AND (id = ? OR version_of = ? OR id = ?) ORDER BY version", a.project_id,a.user_id, a.version_of ?? a.id, a.version_of ?? a.id, a.version_of ?? "");
    const derived = all<Asset>("SELECT * FROM assets WHERE source_asset_id = ? AND project_id = ? AND user_id = ? AND deleted_at IS NULL", a.id, a.project_id, a.user_id);
    const candidate = a.source_asset_id ? getAsset(a.source_asset_id) : null;
    const source = candidate?.project_id === a.project_id && candidate?.user_id === a.user_id ? candidate : null;
    return ok({ asset: publicAssetSummary(a), usages: usagesOf(a.id), sert: ouSertLeFichier({ id: a.project_id }, a.id), places: ouPoserLeFichier({ id: a.project_id }, a.kind), versions: versions.map(publicAssetSummary), derived: derived.map(publicAssetSummary), source: source ? publicAssetSummary(source) : null });
  }
  const key = u.get("thumb") === "1" && a.thumb_key ? a.thumb_key : a.storage_key;
  const file = storagePath(key);
  const stat = fs.statSync(file);
  const mime = key === a.thumb_key ? "image/webp" : a.mime;
  const headers: Record<string, string> = {
    "Content-Type": mime,
    "Cache-Control": "private, no-store",
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
  };
  if (mime === "image/svg+xml") headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'";
  // XML et autres documents actifs : aucun script exécuté (bac à sable).
  else if (/xml|html/.test(mime)) headers["Content-Security-Policy"] = "default-src 'none'; sandbox";
  if (u.get("download") === "1") headers["Content-Disposition"] = `attachment; filename*=UTF-8''${encodeURIComponent(nomAuTelechargement(a, uiLang(), a.storage_key))}`;
  const range = key === a.storage_key ? parseRange(req.headers.get("range"), stat.size) : null;
  if (range === "unsatisfiable") return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${stat.size}` } });
  if (range) {
    const { start, end } = range;
    return new Response(fluxDuFichier(file, { start, end }), { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${stat.size}`, "Content-Length": String(end - start + 1) } });
  }
  return new Response(fluxDuFichier(file), { headers: { ...headers, "Content-Length": String(stat.size) } });
});

const META = "CASE WHEN json_valid(meta) THEN meta ELSE '{}' END";

export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ fid: string }> }) => {
  const a = await assetOf(ctx);
  const b = await body(req, z.object({ name: z.string().trim().min(1).max(200).optional(), folderId: z.string().nullable().optional(), status: z.enum(["ready", "review", "approved", "rejected"]).optional(), starred: z.boolean().optional(), restore: z.boolean().optional() }));
  if (b.name !== undefined || b.folderId !== undefined) changeFileMetadata({assetId:a.id,projectId:a.project_id,userId:a.user_id},{name:b.name,folderId:b.folderId});
  if (b.status) run("UPDATE assets SET status = ? WHERE id = ?", b.status, a.id);
  // Média créatif écarté par le client : refus mémorisé pour les prochains visuels et photos (Project Brain).
  if (b.status === "rejected" && a.status !== "rejected") { const refus = recordMediaRejection(a.project_id, a); if (refus) run(`UPDATE assets SET meta=json_set(${META},'$.refusGarde',?) WHERE id=?`, refus, a.id); }
  // Remis ou validé après un refus : l'image sert de nouveau partout, et ce refus-là ne pèse plus sur les prochaines.
  if (b.status && b.status !== "rejected") { oublierLeRefus(json<{ refusGarde?: string }>(a.meta, {}).refusGarde); run(`UPDATE assets SET meta=json_remove(${META},'$.userRejected','$.refusGarde') WHERE id=?`, a.id); }
  if (b.starred !== undefined) run("UPDATE assets SET starred = ? WHERE id = ?", b.starred ? 1 : 0, a.id);
  if (b.restore) restoreFileMetadata({assetId:a.id,projectId:a.project_id,userId:a.user_id});
  return ok({ asset: publicAssetSummary(getAsset(a.id)!) });
});

/**
 * Mise à la corbeille (restaurable). Avec `?prevenir=1`, un fichier qui sert quelque part ne part pas : la réponse
 * porte la liste, l'écran la montre, et la seconde demande va au bout. Le fichier reste lisible là où il est déjà posé, il quitte seulement la bibliothèque.
 */
export const DELETE = handle(async (req: Request, ctx: { params: Promise<{ fid: string }> }) => {
  const a = await assetOf(ctx);
  if (a.role === "original" && json<any>(a.meta, {}).protected) throw new HttpError(409, L("Original protégé.", "Protected original."));
  if (one("SELECT 1 FROM asset_usages u JOIN posts p ON p.id=u.target_id WHERE u.asset_id=? AND u.target_type='post' AND p.status IN ('scheduled','publishing')", a.id)) throw new HttpError(409, L("Ce média part bientôt avec une publication programmée : retirez-le d'abord de la publication.", "This media is about to go out with a scheduled post: remove it from the post first."));
  const sert = ouSertLeFichier({ id: a.project_id }, a.id);
  if (sert.length && new URL(req.url).searchParams.get("prevenir") === "1") return ok({ aConfirmer: true, sert });
  run("UPDATE assets SET deleted_at = ? WHERE id = ?", now(), a.id);
  return ok({ sert, usages: sert.length });
});
