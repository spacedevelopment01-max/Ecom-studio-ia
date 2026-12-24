import { L } from "../i18n-server";
import { strategyVisibilitySql } from "../marketing-strategy/visibility";
import { strategyContent, strategyStamp } from "../strategy-consumption";
/**
 * Versions des documents publicitaires : chaque enregistrement crée une version (historique), restaurer recopie une
 * version ancienne en nouvelle version (rien n'est perdu), dupliquer crée une nouvelle lignée. Les choix du client
 * (source « user ») ne sont jamais écrasés en silence par une régénération : le moteur vérifie `userOwned`.
 */
import crypto from "node:crypto";
import {HttpError} from "../auth";
import { z } from "zod";
import { all, id, json, now, one, run, tx } from "../db";
import { assetData, getAsset, saveAsset } from "../library";
import { loadDocImages, renderDocToBuffer } from "./server";
import { IMAGE_FILTER_RE, type AdDocument } from "./types";

export type DocVersion = { id: string; docKey: string; version: number; source: AdDocument["meta"]["source"]; note: string; renderedAssetId: string | null; createdAt: number };

/** Lignée stable d'une création du moteur (concept × plateforme × format). */
export const engineDocKey = (projectId: string, conceptId: string, platform: string, aspect: string) => `ad:${crypto.createHash("sha256").update(`${projectId}|${conceptId}|${platform}|${aspect}`).digest("hex").slice(0, 20)}`;

// ---------------------------------------------------------------- validation (document reçu du navigateur)

const num = z.number().finite();
const fill = z.union([z.string().max(64), z.object({ type: z.enum(["linear", "radial"]), angle: num, stops: z.array(z.object({ offset: num, color: z.string().max(64) })).max(8) })]);
const shadow = z.object({ color: z.string().max(64), blur: num, x: num, y: num }).nullable();
const fontS = z.object({ family: z.string().max(60), weight: num, size: num.min(4).max(800), italic: z.boolean() });
const baseS = { id: z.string().min(1).max(40), name: z.string().max(80), role: z.enum(["background", "image", "product", "title", "subtitle", "body", "cta", "logo", "shape", "decor", "scrim"]), x: num, y: num, w: num.min(0), h: num.min(0), rotation: num, opacity: num.min(0).max(1), visible: z.boolean(), locked: z.boolean(), anchor: z.object({ h: z.enum(["left", "center", "right", "stretch"]), v: z.enum(["top", "middle", "bottom", "stretch"]) }), userEdited: z.boolean().optional(), anim: z.object({ in: z.enum(["rise", "drop", "left", "right", "grow", "pop", "fade", "none"]), delay: num.min(0).max(30), dur: num.min(0.05).max(5).optional(), loop: z.enum(["pulse", "float", "none"]).optional() }).optional() };
export const LayerSchema = z.discriminatedUnion("kind", [
  z.object({ ...baseS, kind: z.literal("image"), assetId: z.string().max(40).nullable(), fit: z.enum(["cover", "contain"]), crop: z.object({ x: num, y: num, w: num, h: num }).nullable(), radius: num, shadow, contactShadow: z.boolean().optional(), reflection: num.min(0).max(1).optional(), filter: z.string().max(160).regex(IMAGE_FILTER_RE).nullable().optional(), duotone: z.object({ dark: z.string().max(64), light: z.string().max(64) }).nullable().optional() }),
  z.object({ ...baseS, kind: z.literal("text"), text: z.string().max(600), font: fontS, color: z.string().max(64), align: z.enum(["left", "center", "right"]), lineHeight: num, letterSpacing: num, uppercase: z.boolean(), autoFit: z.object({ minSize: num }).nullable(), shadow, balance: z.boolean().optional() }),
  z.object({ ...baseS, kind: z.literal("shape"), shape: z.enum(["rect", "ellipse", "line", "waves", "icon"]), path: z.string().max(6000).regex(/^[MmLlHhVvCcSsQqTtAaZz0-9 .,\-eE]*$/).optional(), fill: fill.nullable(), stroke: z.object({ color: z.string().max(64), width: num }).nullable(), radius: num, shadow }),
  z.object({ ...baseS, kind: z.literal("button"), text: z.string().max(80), font: fontS, fill, color: z.string().max(64), radius: num, stroke: z.object({ color: z.string().max(64), width: num }).nullable(), shadow }),
]);
export const AdDocumentSchema = z.object({
  version: num,
  width: num.min(100).max(4000),
  height: num.min(100).max(4000),
  background: z.string().max(64),
  safe: z.object({ top: num, bottom: num, side: num }),
  format: z.object({ platform: z.string().max(40).nullable(), aspect: z.string().max(10) }),
  layers: z.array(LayerSchema).max(60),
  brand: z.object({ palette: z.record(z.string(), z.string().max(64)), fonts: z.object({ heading: z.string().max(60), body: z.string().max(60) }), name: z.string().max(120) }),
  meta: z.object({
    conceptId: z.string().max(40).nullable(),
    source: z.enum(["engine", "user", "ai_local", "ai"]),
    createdFrom: z.string().max(60).nullable(),
    recipe: z.object({ layout: z.string().max(60), art: z.record(z.string(), z.unknown()), palette: z.record(z.string(), z.string().max(30)), typo: z.object({ heading: z.string().max(60), body: z.string().max(60), headingWeight: z.number().optional(), uppercase: z.boolean().optional() }), brand: z.string().max(120), eyebrow: z.string().max(120).nullable(), logo: z.string().max(60).nullable(), logoLight: z.string().max(60).nullable(), variant: z.object({ treatment: z.string().max(20).optional(), logo: z.string().max(20).optional(), scheme: z.string().max(20).optional() }).optional() }).optional(),
  }),
});

/** Les images d'un document ne peuvent venir que de la bibliothèque de CE projet (aucune adresse externe). */
export function foreignAssets(projectId: string, doc: AdDocument): string[] {
  const ids = doc.layers.flatMap((l) => (l.kind === "image" && l.assetId ? [l.assetId] : []));
  return ids.filter((x) => {
    const a = getAsset(x);
    return !a || a.project_id !== projectId || !!a.deleted_at;
  });
}

// ---------------------------------------------------------------- versions

export function saveVersion(projectId: string, docKey: string, doc: AdDocument, o: { strategyStamp?: import("../strategy-consumption").StrategyStamp | null; note?: string; renderedAssetId?: string | null } = {}): DocVersion {
  const previous = doc.meta.source === "user" ? one<{doc_json:string}>(`SELECT doc_json FROM ad_documents WHERE project_id=? AND doc_key=? AND ${strategyVisibilitySql(projectId,"ad","ad_documents.id")} ORDER BY version DESC LIMIT 1`, projectId, docKey) : null;
  const preserved = previous ? json<{meta:{marketingStrategy?: import("../strategy-consumption").StrategyStamp | null}}>(previous.doc_json, { meta: {} }).meta.marketingStrategy ?? null : null;
  const strategy = o.strategyStamp !== undefined ? o.strategyStamp : doc.meta.source === "user" ? preserved : strategyStamp(projectId);
  const { marketingStrategy: _untrustedStamp, ...meta } = doc.meta;
  doc = { ...doc, meta: { ...meta, ...(strategy ? { marketingStrategy: strategy } : {}) } };
  return tx(() => {
  const version = (one<{ v: number }>("SELECT MAX(version) v FROM ad_documents WHERE project_id = ? AND doc_key = ?", projectId, docKey)?.v ?? 0) + 1;
  const vid = id();
  run("INSERT INTO ad_documents (id, project_id, doc_key, version, source, note, doc_json, rendered_asset_id, created_at) VALUES (?,?,?,?,?,?,?,?,?)", vid, projectId, docKey, version, doc.meta.source, (o.note ?? "").slice(0, 200), JSON.stringify(doc), o.renderedAssetId ?? null, now());
  strategyContent(projectId, "ad", vid, { stamp: strategy, protected: doc.meta.source === "user" });
  return { id: vid, docKey, version, source: doc.meta.source, note: o.note ?? "", renderedAssetId: o.renderedAssetId ?? null, createdAt: now() };
  });
}

export function latestDoc(projectId: string, docKey: string): { doc: AdDocument; version: DocVersion } | null {
  const r = one<any>(`SELECT * FROM ad_documents WHERE project_id = ? AND doc_key = ? AND ${strategyVisibilitySql(projectId,"ad","ad_documents.id")} ORDER BY version DESC LIMIT 1`, projectId, docKey);
  return r ? { doc: json<AdDocument>(r.doc_json, null as never), version: rowVersion(r) } : null;
}

export function versionDoc(projectId: string, docKey: string, version: number): AdDocument | null {
  const r = one<{ doc_json: string }>("SELECT doc_json FROM ad_documents WHERE project_id = ? AND doc_key = ? AND version = ?", projectId, docKey, version);
  return r ? json<AdDocument>(r.doc_json, null as never) : null;
}

export function listVersions(projectId: string, docKey: string): DocVersion[] {
  return all<any>("SELECT id, doc_key, version, source, note, rendered_asset_id, created_at FROM ad_documents WHERE project_id = ? AND doc_key = ? ORDER BY version DESC", projectId, docKey).map(rowVersion);
}

const rowVersion = (r: any): DocVersion => ({ id: r.id, docKey: r.doc_key, version: r.version, source: r.source, note: r.note, renderedAssetId: r.rendered_asset_id, createdAt: r.created_at });

/** Le client a-t-il modifié cette création ? (Une régénération ne doit alors jamais l'écraser.) */
export function userOwned(projectId: string, docKey: string): boolean {
  return !!one("SELECT 1 FROM ad_documents WHERE project_id = ? AND doc_key = ? AND source IN ('user','ai_local','ai')", projectId, docKey);
}

/** Restaure une version : elle devient la nouvelle version courante (l'historique est conservé). */
export function restoreVersion(projectId: string, docKey: string, version: number): DocVersion {
  const doc = versionDoc(projectId, docKey, version);
  if (!doc) throw new Error("version introuvable");
  return saveVersion(projectId, docKey, { ...doc, meta: { ...doc.meta, source: "user" } }, { note: `restauration de la version ${version}`, strategyStamp: doc.meta.marketingStrategy ?? null });
}

/** Duplique une création : nouvelle lignée, même contenu. */
export function duplicateDoc(projectId: string, docKey: string): { docKey: string; version: DocVersion } {
  const cur = latestDoc(projectId, docKey);
  if (!cur) throw new Error("création introuvable");
  const key = `ad:${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
  return { docKey: key, version: saveVersion(projectId, key, { ...cur.doc, meta: { ...cur.doc.meta, source: "user", createdFrom: docKey } }, { note: `copie de ${docKey}` }) };
}

/** Images du document lues dans la bibliothèque du projet. */
export async function docImages(projectId: string, doc: AdDocument) {
  const map = new Map<string, Buffer>();
  for (const l of doc.layers) {
    if (l.kind !== "image" || !l.assetId || map.has(l.assetId)) continue;
    const a = getAsset(l.assetId);
    if (a && a.project_id === projectId && !a.deleted_at) map.set(l.assetId, assetData(a));
  }
  return loadDocImages(map);
}

/** Export fidèle (même moteur que l'aperçu) : PNG, JPEG, ou le document éditable (JSON). */
export async function exportDoc(projectId: string, doc: AdDocument, format: "png" | "jpeg" | "json"): Promise<{ data: Buffer; mime: string; ext: string }> {
  if (format === "json") return { data: Buffer.from(JSON.stringify(doc, null, 2)), mime: "application/json", ext: "json" };
  const data = await renderDocToBuffer(doc, await docImages(projectId, doc), format);
  return { data, mime: format === "png" ? "image/png" : "image/jpeg", ext: format === "png" ? "png" : "jpg" };
}

/** Native row version, distinct from AdDocument.version (the document schema). expected0 is trusted creation only. */
export type DocWriteGuard={expectedVersion:number;source?:{docKey:string;expectedVersion:number};strategyStamp?:import("../strategy-consumption").StrategyStamp|null;operation?:{jobId:string;proposalId:string;sourceDigest:string;resultDigest:string;baseVersion:number};validate?:()=>undefined;commit?:(version:DocVersion,sha256:string)=>undefined};
export function assertDocVersion(projectId:string,docKey:string,expectedVersion:number){
 const actual=one<{v:number}>("SELECT COALESCE(MAX(version),0) v FROM ad_documents WHERE project_id=? AND doc_key=?",projectId,docKey)!.v;
 if(actual!==expectedVersion)throw new HttpError(409,L("Cette image a été changée ailleurs entre-temps. Il faut recharger la version enregistrée avant de réessayer.", "This image was changed elsewhere in the meantime. Reload the saved version before trying again."),"ad_doc_version_conflict");
}
export function guardedForkKey(projectId:string,userId:string,docKey:string,expectedVersion:number,operationId:string,action:string,format:unknown){return 'ad:'+crypto.createHash('sha256').update(JSON.stringify([projectId,userId,docKey,expectedVersion,operationId,action,format])).digest('hex').slice(0,24);}
/** Same renderer and native library; the final version/asset commit is one synchronous SQLite transaction. */
export async function saveAndRender(projectId:string,userId:string,docKey:string,doc:AdDocument,note="",guard?:DocWriteGuard):Promise<DocVersion>{
 const check=()=>{if(guard){const checked:unknown=guard.validate?.();if(checked&&typeof (checked as {then?:unknown}).then==='function')throw new Error("Document validation must be synchronous");assertDocVersion(projectId,docKey,guard.expectedVersion);if(guard.source)assertDocVersion(projectId,guard.source.docKey,guard.source.expectedVersion);}};
 check();
 const {data}=await exportDoc(projectId,doc,"jpeg"),post=docKey.startsWith("post:");
 const prevId=latestDoc(projectId,docKey)?.version.renderedAssetId??null,prev=prevId?one<{id:string;version_of:string|null}>("SELECT id,version_of FROM assets WHERE id=?",prevId):null;
 let saved:DocVersion|undefined;
 await saveAsset({projectId,userId,data,versionOf:prev?(prev.version_of??prev.id):null,name:`${post?"publication":"pub"}-modifiee-${doc.format.aspect.replace(":","x")}.jpg`,mime:"image/jpeg",role:post?"social":"ad",folderKey:post?"images.social":"images.ads",origin:"generated",status:"review",meta:{adDoc:{docKey,source:doc.meta.source,...(guard?.operation?{operation:{...guard.operation,renderSha256:crypto.createHash("sha256").update(data).digest("hex"),version:guard.expectedVersion+1}}:{})},format:doc.format.aspect,...(post?{poster:{docKey,layout:doc.meta.recipe?.layout??null}}:{})}},asset=>{
  check();saved=saveVersion(projectId,docKey,doc,{note,renderedAssetId:asset.id,strategyStamp:guard?.strategyStamp});
  const committed:unknown=guard?.commit?.(saved,crypto.createHash("sha256").update(data).digest("hex"));
  if(committed&&typeof (committed as {then?:unknown}).then==='function')throw new Error("Document commit must be synchronous");
 });
 return saved!;
}

/** Trusted first-version lineage, never the editable document sent by the browser.
 * The shared layer editor also serves organic posts, which must not require the advertising plan. */
export function organicDocument(projectId:string,docKey:string):boolean {
  const seen=new Set<string>();let key:string|null=docKey;
  while(key&&!seen.has(key)&&seen.size<30){
    seen.add(key);
    const row:{doc_json:string}|undefined=one<{doc_json:string}>('SELECT doc_json FROM ad_documents WHERE project_id=? AND doc_key=? ORDER BY version ASC LIMIT 1',projectId,key);
    if(!row)return false;
    if(key.startsWith('post:'))return true;
    const data:AdDocument|null=json<AdDocument|null>(row.doc_json,null);key=data?.meta.createdFrom??null;
  }
  return false;
}
