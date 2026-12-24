import { strategyContent, strategyStamp } from "./strategy-consumption";
/**
 * Bibliothèque de fichiers : dossiers, sous-dossiers, médias, versions et
 * usages. Les originaux ne sont jamais écrasés : une retouche crée une
 * nouvelle version liée (version_of / source_asset_id).
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { all, id, json, now, one, run, tx } from "./db";
import { EXT_BY_MIME, kindFromMime, putFile, readFile, storagePath, tmpDir } from "./storage";
import { L, uiLang } from "./i18n-server";
import { nomMontre } from "./nom-de-fichier";
import { HttpError } from "./auth";
import { execTool } from "./exec-tool";
import { assertAssetScope, assetWithinScope, assertProjectOwner } from "./project-security";
import { checkedUpload, assertStaticSvg } from "./upload-security";
import { provenanceState } from "./media/provenance";
import { getSetting, setSetting } from "./settings";

const exec = execTool;

export type Asset = {
  id: string;
  project_id: string;
  user_id: string;
  folder_id: string | null;
  name: string;
  kind: string;
  role: string | null;
  mime: string;
  size: number;
  width: number | null;
  height: number | null;
  duration: number | null;
  storage_key: string;
  thumb_key: string | null;
  origin: string;
  meta: string;
  source_asset_id: string | null;
  version_of: string | null;
  version: number;
  status: string;
  starred: number;
  deleted_at: number | null;
  created_at: number;
};

export type Folder = { id: string; project_id: string; parent_id: string | null; name: string; system_key: string | null; created_at: number };

/** Arborescence initiale. Les clés système servent au rangement automatique. */
export const DEFAULT_TREE: { key: string; name: string; en: string; children?: { key: string; name: string; en: string }[] }[] = [
  { key: "product", name: "01 · Produit", en: "01 · Product", children: [
    { key: "product.originals", name: "Photos originales", en: "Original photos" },
    { key: "product.cutouts", name: "Détourages", en: "Cutouts" },
    { key: "product.catalog", name: "Catalogue (autres produits)", en: "Catalog (other products)" },
  ] },
  { key: "brand", name: "02 · Marque", en: "02 · Brand", children: [
    { key: "brand.logos", name: "Logos", en: "Logos" },
    { key: "brand.guide", name: "Charte & palette", en: "Guidelines & palette" },
  ] },
  { key: "images", name: "03 · Images", en: "03 · Images", children: [
    { key: "images.packshots", name: "Packshots", en: "Packshots" },
    { key: "images.details", name: "Détails produit", en: "Product details" },
    { key: "images.scenes", name: "Scènes & usages", en: "Scenes & use cases" },
    { key: "images.banners", name: "Bannières boutique", en: "Store banners" },
    { key: "images.social", name: "Réseaux sociaux", en: "Social media" },
    { key: "images.ads", name: "Publicités", en: "Ads" },
  ] },
  { key: "videos", name: "04 · Vidéos", en: "04 · Videos", children: [
    { key: "videos.ads", name: "Publicités", en: "Ads" },
    { key: "videos.social", name: "Réseaux sociaux", en: "Social media" },
    { key: "videos.shop", name: "Boutique", en: "Store" },
  ] },
  { key: "shop", name: "05 · Boutique", en: "05 · Store", children: [{ key: "shop.exports", name: "Exports de thèmes", en: "Theme exports" }] },
  { key: "content", name: "06 · Contenus", en: "06 · Content", children: [
    { key: "content.texts", name: "Textes", en: "Copy" },
    { key: "content.calendar", name: "Calendrier", en: "Calendar" },
  ] },
  { key: "docs", name: "07 · Documents", en: "07 · Documents" },
  { key: "imports", name: "08 · Imports externes", en: "08 · External imports", children: [
    { key: "imports.canva", name: "Canva", en: "Canva" },
    { key: "imports.capcut", name: "CapCut", en: "CapCut" },
    { key: "imports.site", name: "Mon site actuel", en: "My current website" },
  ] },
];

/** Noms par défaut des dossiers système (français et anglais), par clé. */
const DEFAULT_NAMES = new Map<string, { fr: string; en: string }>(DEFAULT_TREE.flatMap((t) => [t, ...(t.children ?? [])]).map((f) => [f.key, { fr: f.name, en: f.en }]));

/**
 * Nom affiché d'un dossier : un dossier système dont le nom n'a pas été modifié par la personne
 * s'affiche dans la langue de l'interface ; un nom personnalisé reste tel quel.
 */
export function folderDisplayName(f: Pick<Folder, "name" | "system_key">): string {
  const d = f.system_key ? DEFAULT_NAMES.get(f.system_key) : undefined;
  if (!d || (f.name !== d.fr && f.name !== d.en)) return f.name;
  return L(d.fr, d.en);
}

/** Crée l'arborescence par défaut ; les dossiers ajoutés dans une version ultérieure sont créés s'ils manquent. */
export function ensureFolders(projectId: string) {
  const existing = new Map(all<{ id: string; system_key: string }>("SELECT id, system_key FROM folders WHERE project_id = ? AND system_key IS NOT NULL", projectId).map((f) => [f.system_key, f.id]));
  const missing = DEFAULT_TREE.some((t) => !existing.has(t.key) || (t.children ?? []).some((c) => !existing.has(c.key)));
  if (!missing) return;
  tx(() => {
    for (const top of DEFAULT_TREE) {
      let tid = existing.get(top.key);
      if (!tid) {
        tid = id();
        run("INSERT INTO folders (id, project_id, parent_id, name, system_key, created_at) VALUES (?,?,?,?,?,?)", tid, projectId, null, top.name, top.key, now());
      }
      for (const c of top.children ?? []) {
        if (existing.has(c.key)) continue;
        run("INSERT INTO folders (id, project_id, parent_id, name, system_key, created_at) VALUES (?,?,?,?,?,?)", id(), projectId, tid, c.name, c.key, now());
      }
    }
  });
}

export function folderByKey(projectId: string, key: string): string | null {
  ensureFolders(projectId);
  return one<{ id: string }>("SELECT id FROM folders WHERE project_id = ? AND system_key = ?", projectId, key)?.id ?? null;
}

/** Le rangement à la livraison et la commande Fichiers utilisent les mêmes dossiers. */
export function folderForAsset(a: Pick<Asset, "kind" | "role" | "name">) {
  const k = ((a.role ?? "") + " " + a.name).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const ad = /(?:^|[^a-z])(?:ads?|pub|publicite|campaign)(?:[^a-z]|$)/.test(k);
  if (a.kind === "video") return ad ? "videos.ads" : /site|boutique|shop|hero/.test(k) ? "videos.shop" : "videos.social";
  if (/theme[-_ ]?export|export[-_ ]?theme|shopify.*zip|\.zip$/.test(k) && /theme|export|shopify/.test(k)) return "shop.exports";
  if (a.kind === "logo" || /logo|favicon|symbole/.test(k)) return "brand.logos";
  if (/charte|planche|palette|brand[-_ ]?(kit|board|guide|envrai)/.test(k)) return "brand.guide";
  // Le site : ses dessins et ses captures vont avec la boutique, ses photos avec les bannières.
  if (/^(?:dessin|mockup|site-capture)\b/.test(a.role ?? "")) return "shop";
  if (a.role === "site") return "images.banners";
  if (/^(?:creation|produit-essai)/.test(a.role ?? "")) return "images.scenes";
  if (/calendrier|calendar/.test(k)) return "content.calendar";
  if (/blog|article|copywriting/.test(k)) return "content.texts";
  if (ad) return "images.ads";
  if (/social|post/.test(k)) return "images.social";
  if (/cutout|detour/.test(k)) return "product.cutouts";
  if (/packshot/.test(k)) return "images.packshots";
  if (/detail/.test(k)) return "images.details";
  if (/scene/.test(k)) return "images.scenes";
  if (/banner|banniere|hero/.test(k)) return "images.banners";
  return a.kind === "image" ? "product.originals" : "docs";
}

export function sortProjectFiles(projectId: string, userId: string) {
  return tx(() => {
    const folders = new Map(listFolders(projectId).map((f) => [f.system_key, f.id]));
    const loose = all<Pick<Asset, "id" | "name" | "kind" | "role">>(
      "SELECT id,name,kind,role FROM assets WHERE project_id=? AND user_id=? AND folder_id IS NULL AND deleted_at IS NULL",
      projectId, userId);
    let moved = 0;
    for (const asset of loose) {
      const folder = folders.get(folderForAsset(asset));
      if (folder) moved += run("UPDATE assets SET folder_id=? WHERE id=? AND project_id=? AND user_id=? AND folder_id IS NULL AND deleted_at IS NULL",
        folder, asset.id, projectId, userId).changes;
    }
    return { moved, mode: "local_rules" as const };
  });
}

/** Une seule fois par Studio : les fichiers restés en vrac avant que chacun ne se range à sa création. Rien n'est supprimé ni renommé. */
export function rangerLesAnciensFichiers(): number {
  if (getSetting("fichiers.anciens_ranges")) return 0;
  let n = 0;
  for (const p of all<{ project_id: string; user_id: string }>("SELECT DISTINCT a.project_id, a.user_id FROM assets a JOIN projects p ON p.id=a.project_id WHERE a.folder_id IS NULL AND a.deleted_at IS NULL")) n += sortProjectFiles(p.project_id, p.user_id).moved;
  setSetting("fichiers.anciens_ranges", String(now()));
  return n;
}

export function listFolders(projectId: string): Folder[] {
  ensureFolders(projectId);
  return all<Folder>("SELECT * FROM folders WHERE project_id = ?", projectId)
    .map((f) => ({ ...f, name: folderDisplayName(f) }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
}

export function createFolder(projectId: string, name: string, parentId: string | null): Folder {
  if (parentId && !one("SELECT 1 FROM folders WHERE id = ? AND project_id = ?", parentId, projectId)) throw new HttpError(404, L("Dossier parent introuvable.", "Parent folder not found."));
  const fid = id();
  run("INSERT INTO folders (id, project_id, parent_id, name, system_key, created_at) VALUES (?,?,?,?,?,?)", fid, projectId, parentId, name.slice(0, 120), null, now());
  return one<Folder>("SELECT * FROM folders WHERE id = ?", fid)!;
}

/** Empêche de déplacer un dossier dans l'un de ses descendants. */
export function isDescendant(projectId: string, folderId: string, maybeChild: string | null): boolean {
  let cur = maybeChild;
  const visited = new Set<string>();
  while (cur && !visited.has(cur)) {
    visited.add(cur);
    if (cur === folderId) return true;
    cur = one<{ parent_id: string | null }>("SELECT parent_id FROM folders WHERE id = ? AND project_id = ?", cur, projectId)?.parent_id ?? null;
  }
  return false;
}

export type SaveAssetInput = {
  projectId: string;
  userId: string;
  data: Buffer;
  name: string;
  mime: string;
  role?: string;
  kind?: string;
  folderKey?: string;
  folderId?: string | null;
  /** « site » : repris du site existant du client (meta.source = adresse d'origine). */
  origin: "upload" | "generated" | "import" | "export" | "link" | "site";
  meta?: Record<string, unknown>;
  sourceAssetId?: string | null;
  versionOf?: string | null;
  status?: string;
};

async function probeVideo(file: string): Promise<{ width?: number; height?: number; duration?: number }> {
  try {
    const { stdout } = await exec("ffprobe", ["-protocol_whitelist", "file,pipe", "-v", "error", "-print_format", "json", "-show_streams", "-show_format", file]);
    const j = JSON.parse(stdout);
    const v = (j.streams || []).find((s: any) => s.codec_type === "video");
    return { width: v?.width, height: v?.height, duration: Number(j.format?.duration) || undefined };
  } catch {
    return {};
  }
}

const SAFE_EXT = new Set(["png", "jpg", "jpeg", "webp", "gif", "avif", "heic", "heif", "svg", "mp4", "mov", "webm", "m4v", "mp3", "wav", "m4a", "ogg", "pdf", "zip", "csv", "txt", "json", "md", "docx", "xlsx", "pptx", "ttf", "otf", "woff", "woff2", "psd", "ai", "eps"]);

/** Optional synchronous SERVER callback, never an HTTP field: participates in the existing asset transaction. */
export async function saveAsset(input: SaveAssetInput, commit?: (asset: Asset) => undefined): Promise<Asset> {
  if(commit&&(typeof commit!=="function"||commit.constructor.name==='AsyncFunction'))throw new Error('Asset commit must be synchronous');
  assertProjectOwner(input.userId, input.projectId);
  if (!assetWithinScope({ user_id: input.userId, project_id: input.projectId })) throw new HttpError(404, L("Média introuvable.", "Media not found."));
  for (const ref of [input.sourceAssetId, input.versionOf]) {
    if (ref && !one("SELECT 1 FROM assets WHERE id=? AND project_id=? AND user_id=?", ref, input.projectId, input.userId)) throw new HttpError(404, L("Média introuvable.", "Media not found."));
  }
  if (input.folderId && !one("SELECT 1 FROM folders WHERE id=? AND project_id=?", input.folderId, input.projectId)) throw new HttpError(404, L("Dossier introuvable.", "Folder not found."));
  // La bibliothèque est commune aux autres points d'entrée (démarrage, logo, import), pas seulement à l'onglet Fichiers.
  if (input.origin === "upload") input = { ...input, mime: await checkedUpload(input.data, input.name, input.mime) };
  if (input.mime === "image/svg+xml" || input.mime.startsWith("image/") && /^[\uFEFF\s]*</.test(input.data.subarray(0,1024).toString("utf8"))) assertStaticSvg(input.data);
  if (input.mime.startsWith("video/")) await checkedUpload(input.data, "video." + (EXT_BY_MIME[input.mime] ?? "bin"), input.mime);
  const strategy = input.origin === "generated" ? strategyStamp(input.projectId) : null;
  const { marketingStrategy: _untrustedStamp, verification: _untrustedCheck, ...meta } = input.meta ?? {};
  // Toute photo du client passe par la vérification gratuite d'OpenAI (22 novembre 2026). Impossible : la photo est
  // gardée quand même (jamais perdue), mise de côté, et ne sert à rien de payant tant qu'elle n'est pas vérifiée.
  if (input.origin !== "generated" && (await import("./atelier/verification-photos")).aVerifier(input)) meta.verification = await (await import("./atelier/verification-photos")).verifierImage(input.data);
  const aid = id();
  // Extension du fichier stocké : celle du type, sinon celle du nom SEULEMENT si elle est connue et inoffensive
  // (jamais « .m3u8 », « .ffconcat »… qu'un outil comme ffmpeg interpréterait comme une liste de lecture).
  const fromName = (input.name.split(".").pop() ?? "").toLowerCase();
  const ext = EXT_BY_MIME[input.mime] || (SAFE_EXT.has(fromName) ? fromName : "bin");
  const key = `${input.userId}/${input.projectId}/${aid}.${ext}`;
  putFile(key, input.data);
  const kind = input.kind || kindFromMime(input.mime);
  let width: number | null = null;
  let height: number | null = null;
  let duration: number | null = null;
  let thumbKey: string | null = null;

  if (kind === "image" || kind === "logo") {
    try {
      const img = sharp(input.data, { failOn: "none" });
      const m = await img.metadata();
      width = m.width ?? null;
      height = m.height ?? null;
      thumbKey = `${input.userId}/${input.projectId}/${aid}.thumb.webp`;
      putFile(thumbKey, await sharp(input.data, { failOn: "none" }).rotate().resize(640, 640, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer());
    } catch {
      thumbKey = null;
    }
  } else if (kind === "video") {
    const file = storagePath(key);
    const p = await probeVideo(file);
    width = p.width ?? null;
    height = p.height ?? null;
    duration = p.duration ?? null;
    try {
      const dir = tmpDir("poster");
      const poster = path.join(dir, "poster.jpg");
      await exec("ffmpeg", ["-y", "-protocol_whitelist", "file,pipe", "-ss", String(Math.min(1.2, (duration ?? 2) / 2)), "-i", file, "-frames:v", "1", "-q:v", "3", poster]);
      thumbKey = `${input.userId}/${input.projectId}/${aid}.thumb.webp`;
      putFile(thumbKey, await sharp(poster).resize(640, 640, { fit: "inside" }).webp({ quality: 80 }).toBuffer());
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      thumbKey = null;
    }
  }

  // Rien n'est laissé en vrac (22 décembre 2026) : sans dossier donné, le fichier va dans celui de son rôle. « null » écrit exprès reste à la racine.
  const folderId = input.folderId !== undefined ? input.folderId : folderByKey(input.projectId, input.folderKey ?? folderForAsset({ kind, role: input.role ?? null, name: input.name }));
  try { return tx(() => {
  let version = 1;
  if (input.versionOf) {
    version = (one<{ v: number }>("SELECT MAX(version) v FROM assets WHERE version_of = ? OR id = ?", input.versionOf, input.versionOf)?.v ?? 1) + 1;
  }
  run(
    `INSERT INTO assets (id, project_id, user_id, folder_id, name, kind, role, mime, size, width, height, duration, storage_key, thumb_key, origin, meta, source_asset_id, version_of, version, status, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    aid,
    input.projectId,
    input.userId,
    folderId,
    input.name.slice(0, 200),
    kind,
    input.role ?? null,
    input.mime,
    input.data.length,
    width,
    height,
    duration,
    key,
    thumbKey,
    input.origin,
    JSON.stringify({ ...meta, ...(strategy ? { marketingStrategy: strategy } : {}) }),
    input.sourceAssetId ?? null,
    input.versionOf ?? null,
    version,
    input.status ?? "ready",
    now(),
  );
  if (input.origin === "generated") strategyContent(input.projectId, "asset", aid, { stamp: strategy });
  const asset=getAsset(aid)!;
  const result:unknown=commit?.(asset);
  if(result&&typeof (result as {then?:unknown}).then==='function')throw new Error('Asset commit must be synchronous');
  return asset;
  }); } catch(error) {
    // Only private files allocated by THIS failed attempt; acquired files and aliases are never removed.
    if(commit)for(const created of [key,thumbKey])if(created){try{fs.rmSync(storagePath(created),{force:true});}catch{}}
    throw error;
  }
}

export function getAsset(assetId: string): Asset | undefined {
  const a = one<Asset>("SELECT * FROM assets WHERE id = ?", assetId);
  return a && assetWithinScope(a) ? a : undefined;
}

export function projectAsset(projectId: string, assetId: string): Asset {
  const a = one<Asset>("SELECT * FROM assets WHERE id = ? AND project_id = ?", assetId, projectId);
  if (!a) throw new Error(L("Média introuvable dans ce projet.", "Media not found in this project."));
  assertAssetScope(a);
  return a;
}

export function assetData(a: Asset): Buffer {
  assertAssetScope(a);
  return readFile(a.storage_key);
}

export function assetMeta<T = Record<string, unknown>>(a: Asset): T {
  return json<T>(a.meta, {} as T);
}

export function addUsage(assetId: string, targetType: string, targetId: string, label = "") {
  const asset=getAsset(assetId);
  if(!asset)throw new HttpError(404,L("Média introuvable.","Media not found."));
  assertAssetScope(asset);
  if(targetType==="post"&&!one("SELECT 1 FROM posts WHERE id=? AND project_id=?",targetId,asset.project_id)||targetType==="brand"&&targetId!==asset.project_id)throw new HttpError(404,L("Destination introuvable.","Target not found."));
  run(
    "INSERT INTO asset_usages (asset_id, target_type, target_id, label, created_at) VALUES (?,?,?,?,?) ON CONFLICT DO UPDATE SET label = excluded.label",
    assetId,
    targetType,
    targetId,
    label,
    now(),
  );
}

export function removeUsages(targetType: string, targetId: string) {
  run("DELETE FROM asset_usages WHERE target_type = ? AND target_id = ?", targetType, targetId);
}

export function usagesOf(assetId: string) {
  const a=getAsset(assetId);if(!a)return[];
  return all<{ target_type: string; target_id: string; label: string }>("SELECT target_type, target_id, label FROM asset_usages WHERE asset_id = ?", assetId).filter(u=>u.target_type==="post"?!!one("SELECT 1 FROM posts WHERE id=? AND project_id=?",u.target_id,a.project_id):u.target_type==="brand"?u.target_id===a.project_id:u.target_type==="campaign"?!!one("SELECT 1 FROM campaigns WHERE id=? AND project_id=?",u.target_id,a.project_id):u.target_type==="theme_section");
}

/** URL authentifiée servie par l'application. */
/** Un fichier refait a sa nouvelle version : l'ancienne reste dans sa fiche, elle n'est plus montrée ni corrigée (condition SQL sur « assets »). */
export const DERNIERE_VERSION = "NOT EXISTS (SELECT 1 FROM assets n WHERE n.project_id=assets.project_id AND n.deleted_at IS NULL AND n.version>assets.version AND n.version_of=COALESCE(assets.version_of,assets.id))";

export const assetUrl = (a: { id: string }, opts: { thumb?: boolean; download?: boolean } = {}) =>
  `/api/files/${a.id}${opts.thumb ? "?thumb=1" : opts.download ? "?download=1" : ""}`;

export function publicAssetSummary(a: Asset) {
  assertAssetScope(a);
  const meta = assetMeta(a);
  const localRef = (ref: string | null) => ref && one("SELECT 1 FROM assets WHERE id=? AND user_id=? AND project_id=?", ref, a.user_id, a.project_id) ? ref : null;
  return {
    id: a.id,
    // Ce que le client lit (« Planche A, symbole ») ; le nom enregistré reste à part, pour ce qui s'y repère.
    name: nomMontre(a, uiLang()),
    fileName: a.name,
    kind: a.kind,
    role: a.role,
    mime: a.mime,
    size: a.size,
    width: a.width,
    height: a.height,
    duration: a.duration,
    folderId: a.folder_id && one("SELECT 1 FROM folders WHERE id=? AND project_id=?",a.folder_id,a.project_id) ? a.folder_id : null,
    origin: a.origin,
    status: a.status,
    starred: !!a.starred,
    ...(a.deleted_at ? { corbeille: true } : {}),
    version: a.version,
    versionOf: localRef(a.version_of),
    sourceAssetId: localRef(a.source_asset_id),
    createdAt: a.created_at,
    url: assetUrl(a),
    thumbUrl: a.thumb_key ? assetUrl(a, { thumb: true }) : a.kind === "image" ? assetUrl(a) : null,
    downloadUrl: assetUrl(a, { download: true }),
    meta,
    provenance: provenanceState(a.origin,meta),
  };
}
