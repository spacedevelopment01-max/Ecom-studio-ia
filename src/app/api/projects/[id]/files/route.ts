import { derniereVersionSql } from "@/lib/media/compte";
import { avertissementsDe } from "@/lib/atelier/verification-photos";
import { strategyVisibilitySql } from "@/lib/marketing-strategy/visibility";
import { all, one } from "@/lib/db";
import { handle, ok, readForm } from "@/lib/http";
import { HttpError } from "@/lib/auth";
import { listFolders, publicAssetSummary, saveAsset, usagesOf, type Asset } from "@/lib/library";
import { kindFromMime, mimeFromName } from "@/lib/storage";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { L, uiLang } from "@/lib/i18n-server";
import { checkedUpload } from "@/lib/upload-security";
import { rateTake } from "@/lib/rate-limit";
import { jugerPhoto } from "@/lib/suivi/studio-photo";
import { motsCherches } from "@/lib/recherche";

export const runtime = "nodejs";

export const GET = handle(async (req: Request, ctx: Ctx) => {
  const { project: p } = await projectFromCtx(ctx);
  const u = new URL(req.url).searchParams;
  const folder = u.get("folder");
  const q = u.get("q")?.trim();
  const kind = u.get("kind");
  const role = u.get("role");
  const trash = u.get("trash") === "1";
  const where: string[] = ["project_id = ?","user_id = ?", trash ? "deleted_at IS NOT NULL" : "deleted_at IS NULL"];
  const args: unknown[] = [p.id,p.userId];
  where.push(strategyVisibilitySql(p.id,"asset","assets.id"));
  if (folder && !q) {
    where.push(folder === "root" ? "folder_id IS NULL" : "folder_id = ?");
    if (folder !== "root") args.push(folder);
  }
  if (q) {
    // Comme on tape : sans accents ni majuscules, les mots dans n'importe quel ordre.
    for (const mot of motsCherches(q)) {
      where.push("instr(sans_accents(name || ' ' || nom_montre(name, role, origin, meta, ?) || ' ' || COALESCE(meta, '') || ' ' || COALESCE(role, '')), ?) > 0");
      args.push(uiLang(), mot);
    }
  }
  if (kind) {
    where.push("kind = ?");
    args.push(kind);
  }
  if (role) {
    where.push(`role IN (${role.split(",").map(() => "?").join(",")})`);
    args.push(...role.split(","));
  }
  const status = u.get("status");
  if (status && ["ready", "review", "approved", "rejected"].includes(status)) {
    where.push("status = ?");
    args.push(status);
  }
  // Dernière version seulement : une image refaite (changement de modèle, éditeur) remplace la précédente dans la
  // liste (même lignée de versions, ou même création modifiable) ; les anciennes restent dans la fiche.
  if (u.get("latest") === "1" && !trash)
    where.push(derniereVersionSql(p.id));
  const assets = all<Asset>(`SELECT * FROM assets WHERE ${where.join(" AND ")} ORDER BY created_at DESC LIMIT 400`, ...args);
  const folderList = listFolders(p.id);
  const total = (fid: string): number => (counts[fid] ?? 0) + folderList.filter((x) => x.parent_id === fid).reduce((n, x) => n + total(x.id), 0);
  const counts: Record<string, number> = Object.fromEntries(all<{ folder_id: string; n: number }>(`SELECT folder_id, COUNT(*) n FROM assets WHERE project_id = ? AND user_id=? AND deleted_at IS NULL AND ${strategyVisibilitySql(p.id,"asset","assets.id")} GROUP BY folder_id`, p.id,p.userId).map((r) => [r.folder_id ?? "root", r.n]));
  return ok({
    folders: folderList.map((f) => ({ id: f.id, name: f.name, parentId: f.parent_id, system: !!f.system_key, key: f.system_key, count: counts[f.id] ?? 0, total: total(f.id) })),
    assets: assets.map((a) => ({ ...publicAssetSummary(a), usages: usagesOf(a.id) })),
    rootCount: counts.root ?? 0,
  });
});

const MAX = 200 * 1024 * 1024;

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx);
  // L'écran envoie les fichiers un par un (chacun a sa réponse) : 300 envois en dix minutes, moins qu'avant en fichiers (60 lots de 30).
  if (!rateTake([{ key: `upload:${user.id}`, max: 300, windowMs: 10 * 60_000 }])) throw new HttpError(429, L("Trop d’envois rapprochés. Réessayez dans quelques minutes.", "Too many uploads. Please try again in a few minutes."));
  const form = await readForm(req, 600 * 1048576);
  const folderId = (form.get("folderId") as string) || null;
  if (folderId && !one("SELECT 1 FROM folders WHERE id = ? AND project_id = ?", folderId, p.id)) throw new HttpError(404, L("Dossier introuvable.", "Folder not found."));
  const role = (form.get("role") as string) || null;
  const files = form.getAll("files").filter((f): f is File => typeof f !== "string" && f.size > 0);
  if (!files.length) throw new HttpError(400, L("Aucun fichier reçu.", "No file received."));
  if (files.length > 30) throw new HttpError(413, L("30 fichiers au maximum par envoi.", "At most 30 files per upload."));
  // Valider tout le lot avant la première sauvegarde : aucun succès partiel dissimulé.
  const checked = [];
  for (const f of files) {
    if (f.size > MAX) throw new HttpError(413, L("Un fichier dépasse 200 Mo.", "A file exceeds 200 MB."));
    const data = Buffer.from(await f.arrayBuffer());
    checked.push({ f, data, mime: await checkedUpload(data, f.name, f.type || mimeFromName(f.name)) });
  }
  const out = [], conseils: { id: string; nom: string; conseil: string }[] = [];
  for (const { f, data, mime } of checked) {
    if (f.size > MAX) throw new HttpError(413, L(`« ${f.name} » dépasse 200 Mo.`, `"${f.name}" exceeds 200 MB.`));
    // Types exécutables par un navigateur ou un système : refusés (le SVG reste accepté, servi sans script).
    if (/html|javascript|ecmascript|x-msdownload|x-sh|x-httpd|xml(?!.*svg)/.test(mime) || /\.(html?|xhtml|xml|js|mjs|exe|sh|bat|cmd|php)$/i.test(f.name)) throw new HttpError(415, L(`Type de fichier refusé pour « ${f.name} ».`, `File type not allowed for "${f.name}".`));
    const image = kindFromMime(mime) === "image", quoi = role ?? (image && !folderId ? "original" : null) ?? undefined;
    // Sa photo, jugée dès l'import (taille, lumière, netteté), sans appel payant : un conseil pour la refaire, jamais un refus.
    const conseil = image && !/svg/.test(mime) && (quoi === "original" || quoi === "lifestyle") ? await jugerPhoto(data).then((j) => j.conseil, () => null) : null;
    const a = await saveAsset({
      projectId: p.id,
      userId: user.id,
      data,
      name: f.name,
      mime,
      role: quoi,
      // Photos en situation : rangées avec les scènes.
      ...(role === "lifestyle" && !folderId ? { folderKey: "images.scenes" } : { folderId }),
      origin: "upload",
      meta: { uploadedAt: Date.now(), ...(conseil ? { conseilPhoto: conseil } : {}) },
    });
    out.push(publicAssetSummary(a));
    if (conseil) conseils.push({ id: a.id, nom: f.name, conseil });
  }
  // Une photo gardée de côté (pas encore vérifiée, ou refusée) : la phrase claire, montrée au client.
  return ok({ assets: out, avertissements: avertissementsDe(out.map((a) => a.meta)), conseils });
});
