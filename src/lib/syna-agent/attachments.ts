/**
 * Pièces jointes du fil SINA : photos, vidéos, documents. Contrôle des octets par le validateur natif ; les photos
 * et vidéos d'un projet sont aussi rangées dans la bibliothèque native (Fichiers / Images) pour que les outils du
 * Studio les réutilisent. Analyse locale gratuite à l'import (dimensions, plans et rythme d'une vidéo, texte d'un
 * document) ; la lecture visuelle est faite par le modèle (vision) dans le fil, sur le budget autorisé.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import sharp from "sharp";
import { unzipSync, strFromU8 } from "fflate";
import { HttpError, type User } from "../auth";
import { DATA_DIR, all, id, json, now, one, run } from "../db";
import { checkedUpload } from "../upload-security";
import { saveAsset } from "../library";
import { ouSertLeFichier } from "../fichiers-utilises";
import { lireXlsx } from "../tableur";
import { requirePlan } from "../plan-gates";
import { L } from "../i18n-server";
import type { LlmImage } from "../ai/llm";
import type { SynaMessage } from "./store";
import { phraseVerification, verificationDe, verifierImage, type Verification } from "../atelier/verification-photos";

export const MAX_ATTACHMENT_BYTES = { image: 30 * 1048576, video: 300 * 1048576, document: 30 * 1048576 } as const;
export type AttachmentKind = "image" | "video" | "document";
export type Attachment = { id: string; kind: AttachmentKind; name: string; mime: string; path: string; assetId: string | null; analysis: any; createdAt: number };

const dirOf = (cid: string) => path.join(DATA_DIR, "storage", "syna", cid);

export function attachmentsOf(cid: string): Attachment[] {
  return all<any>("SELECT * FROM syna_attachments WHERE conversation_id=? ORDER BY created_at", cid)
    .map((a) => ({ id: a.id, kind: a.kind, name: a.name, mime: a.mime, path: a.path, assetId: a.asset_id, analysis: json(a.analysis_json, null), createdAt: a.created_at }));
}

function kindOf(mime: string, name: string): AttachmentKind {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime === "application/pdf" || /^text\//.test(mime) || /\.(docx|xlsx|md|txt|csv)$/i.test(name) || mime === "application/json") return "document";
  throw new HttpError(415, L("Type de fichier non pris en charge : photo, vidéo (MP4, MOV, WebM), PDF, Word (.docx), tableur (.xlsx, .csv) ou texte.", "Unsupported file type: photo, video (MP4, MOV, WebM), PDF, Word (.docx), spreadsheet (.xlsx, .csv) or text."));
}

export async function saveAttachment(user: User, cid: string, file: { name: string; type: string; data: Buffer }, discussion = false): Promise<Attachment> {
  const c = one<{ user_id: string; project_id: string | null }>("SELECT user_id,project_id FROM agent_conversations WHERE id=?", cid);
  if (!c || c.user_id !== user.id) throw new HttpError(404, L("Conversation introuvable.", "Conversation not found."));
  if (c.project_id) requirePlan(user, c.project_id);
  if (/\.(html?|xhtml|xml|js|mjs|exe|sh|bat|cmd|php|svg)$/i.test(file.name)) throw new HttpError(415, L("Ce fichier ne peut pas être joint : envoyez une photo, un PDF, un texte ou un tableau.", "This file can't be attached: send a photo, a PDF, a text or a spreadsheet."));
  const mime = await checkedUpload(file.data, file.name, file.type || "application/octet-stream");
  const kind = kindOf(mime, file.name);
  if (!file.data.length || file.data.length > MAX_ATTACHMENT_BYTES[kind]) throw new HttpError(413, L("Fichier vide ou trop volumineux.", "File empty or too large."));
  const aid = id(), dir = dirOf(cid);
  fs.mkdirSync(dir, { recursive: true });
  const ext = path.extname(file.name).toLowerCase().replace(/[^.a-z0-9]/g, "") || "";
  const p = path.join(dir, `${aid}${ext}`);
  fs.writeFileSync(p, file.data);
  let assetId: string | null = null, verification: Verification | null = null;
  // En discussion, la pièce reste dans le fil. Aucune entrée dans la bibliothèque du projet.
  if (!discussion && c.project_id && (kind === "image" || kind === "video")) {
    const asset = await saveAsset({ projectId: c.project_id, userId: user.id, name: file.name, mime, data: file.data, role: "original", origin: "upload", meta: { uploadedAt: now(), synaAttachment: { conversationId: cid, attachmentId: aid } } });
    assetId = asset.id;
    verification = verificationDe(json(asset.meta, {}));
  } else if (kind === "image") verification = await verifierImage(file.data);
  // Toute photo jointe est vérifiée (gratuit) ; pas vérifiée ou refusée : gardée, mais SINA ne la lit pas (appel payant).
  const analysis = { ...(await analyzeLocally(kind, p, aid, dir)), ...(discussion ? { discussion: true } : {}), ...(verification ? { verification } : {}) };
  run("INSERT INTO syna_attachments(id,conversation_id,user_id,kind,name,mime,path,asset_id,analysis_json,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)", aid, cid, user.id, kind, file.name, mime, p, assetId, JSON.stringify(analysis), now());
  return attachmentsOf(cid).find((a) => a.id === aid)!;
}

/**
 * Il retire une pièce avant de l'envoyer (24 décembre 2026) : elle disparaissait de l'écran seulement, et SINA s'en servait quand même comme photo de son produit.
 * Elle quitte le fil, et sa bibliothèque (corbeille) si rien ne s'en sert déjà. Partie dans un message, elle y reste.
 */
export function retirerPiece(user: User, cid: string, aid: string): void {
  const a = one<{ path: string; asset_id: string | null; project_id: string | null }>("SELECT a.path, a.asset_id, c.project_id FROM syna_attachments a JOIN agent_conversations c ON c.id=a.conversation_id WHERE a.id=? AND a.conversation_id=? AND c.user_id=?", aid, cid, user.id);
  if (!a) throw new HttpError(404, L("Cette pièce jointe n'est plus là.", "This attachment is no longer there."));
  if (one("SELECT 1 FROM syna_messages WHERE conversation_id=? AND role='user' AND EXISTS (SELECT 1 FROM json_each(content_json,'$.attachments') WHERE value=?)", cid, aid)) return;
  run("DELETE FROM syna_attachments WHERE id=?", aid);
  if (a.asset_id && a.project_id && !ouSertLeFichier({ id: a.project_id }, a.asset_id).length) run("UPDATE assets SET deleted_at=? WHERE id=? AND deleted_at IS NULL", now(), a.asset_id);
  fs.rmSync(a.path, { force: true });
  fs.rmSync(path.join(dirOf(cid), `${aid}-frames`), { recursive: true, force: true });
}

/** La vérification d'une photo jointe : celle de la bibliothèque quand elle y est rangée (revérifiée là), sinon la sienne. */
export function verificationActuelle(a: Attachment): Verification | null {
  if (a.assetId) { const r = one<{ meta: string }>("SELECT meta FROM assets WHERE id=?", a.assetId); if (r) return verificationDe(json(r.meta, {})); }
  return verificationDe(a.analysis);
}
/** Photo jointe mise de côté (pas encore vérifiée, ou refusée) : SINA ne la lit pas. */
export const photoDeCote = (a: Attachment) => { const v = verificationActuelle(a); return !!v && v.etat !== "verifiee"; };

/** Analyse locale, gratuite et reproductible. */
export async function analyzeLocally(kind: AttachmentKind, file: string, aid: string, dir: string): Promise<any> {
  if (kind === "image") {
    const m = await sharp(file).metadata();
    return { width: m.width, height: m.height, format: m.format };
  }
  if (kind === "video") return analyzeVideo(file, path.join(dir, `${aid}-frames`));
  return analyzeDocument(file);
}

/** Vidéo : durée, format, son, découpage en plans (changements de scène) et images clés pour la vision. */
export function analyzeVideo(file: string, framesDir: string) {
  const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-print_format", "json", "-show_streams", "-show_format", file], { maxBuffer: 8 << 20 }).toString());
  const v = probe.streams.find((s: any) => s.codec_type === "video");
  const duration = Number(probe.format?.duration ?? v?.duration ?? 0);
  const [num, den] = String(v?.avg_frame_rate ?? "0/1").split("/").map(Number);
  // showinfo écrit sur la sortie d'erreur : c'est elle qui porte les instants de changement de plan.
  const scan = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-filter:v", "select='gt(scene,0.3)',showinfo", "-an", "-f", "null", "-"], { maxBuffer: 64 << 20, encoding: "utf8" });
  const cuts = [...String(scan.stderr ?? "").matchAll(/pts_time:([0-9.]+)/g)].map((x) => Number(Number(x[1]).toFixed(2))).filter((t) => t > 0.05 && t < duration - 0.05);
  const bounds = [0, ...cuts, duration];
  const shots = bounds.slice(1).map((end, i) => Number((end - bounds[i]).toFixed(2))).filter((d) => d > 0);
  fs.mkdirSync(framesDir, { recursive: true });
  const times = keyTimes(duration, cuts);
  const frames: { t: number; file: string }[] = [];
  for (const [i, t] of times.entries()) {
    const out = path.join(framesDir, `f${i}.jpg`);
    try { execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-ss", String(t), "-i", file, "-frames:v", "1", "-vf", "scale='min(768,iw)':-2", out]); if (fs.existsSync(out)) frames.push({ t, file: out }); } catch { /* image ignorée */ }
  }
  const avg = shots.length ? shots.reduce((a, b) => a + b, 0) / shots.length : duration;
  return {
    duration: Number(duration.toFixed(2)), width: v?.width ?? null, height: v?.height ?? null, fps: den ? Number((num / den).toFixed(2)) : null,
    audio: probe.streams.some((s: any) => s.codec_type === "audio"),
    shots, cuts, shotCount: shots.length, averageShot: Number(avg.toFixed(2)),
    rhythm: avg < 1.2 ? "très rapide" : avg < 2.5 ? "rapide" : avg < 5 ? "modéré" : "lent",
    frames,
  };
}

function keyTimes(duration: number, cuts: number[]): number[] {
  if (!(duration > 0)) return [];
  const mids = [0, ...cuts, duration].slice(1).map((end, i, arr) => { const start = i === 0 ? 0 : arr[i - 1]; return Number(((start + end) / 2).toFixed(2)); });
  const picked = mids.length <= 8 ? mids : Array.from({ length: 8 }, (_, i) => mids[Math.floor((i * mids.length) / 8)]);
  return picked.length ? picked : [Number((duration / 2).toFixed(2))];
}

/** Document : texte intégral (PDF via pdftotext, Word .docx et tableur .xlsx via leur XML, texte brut). */
export function analyzeDocument(file: string) {
  let text = "", tableau: string | undefined;
  if (/\.pdf$/i.test(file)) {
    try { text = execFileSync("pdftotext", ["-layout", "-enc", "UTF-8", file, "-"], { maxBuffer: 64 << 20 }).toString(); }
    catch { text = ""; }
    if (!text.trim()) return { text: "", pages: null, note: L("Texte du PDF non lisible (document scanné ?).", "PDF text unreadable (scanned document?).") };
  } else if (/\.docx$/i.test(file)) {
    const files = unzipSync(fs.readFileSync(file));
    const xml = files["word/document.xml"] ? strFromU8(files["word/document.xml"]) : "";
    text = xml.replace(/<\/w:p>/g, "\n").replace(/<w:tab\/>/g, "\t").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'");
  } else if (/\.xlsx$/i.test(file)) {
    let feuilles: ReturnType<typeof lireXlsx> = [];
    try { feuilles = lireXlsx(fs.readFileSync(file)); } catch { /* fichier abîmé ou protégé : dit plus bas */ }
    if (!feuilles.length) return { text: "", note: L("Tableur vide, protégé par un mot de passe ou illisible.", "Spreadsheet empty, password-protected or unreadable.") };
    // La première feuille telle quelle : c'est elle que reprend une liste de produits (`catalogue.liste`).
    tableau = feuilles[0].csv.slice(0, 200_000);
    text = feuilles.length > 1 ? feuilles.map((f) => `Feuille « ${f.nom} »\n${f.csv}`).join("\n\n") : feuilles[0].csv;
  } else text = fs.readFileSync(file, "utf8");
  text = text.replace(/\u0000/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  return { text: text.slice(0, 200_000), characters: text.length, truncated: text.length > 200_000, ...(tableau ? { tableau } : {}) };
}

/** Images à montrer au modèle : photos et images clés des vidéos jointes au dernier message du client. */
export function attachmentImages(cid: string, history: SynaMessage[]): LlmImage[] {
  const lastUser = [...history].reverse().find((m) => m.role === "user");
  const ids: string[] = lastUser?.content?.attachments ?? [];
  const out: LlmImage[] = [];
  for (const a of attachmentsOf(cid).filter((x) => ids.includes(x.id))) {
    if (a.kind === "image" && photoDeCote(a)) continue;
    if (a.kind === "image" && fs.existsSync(a.path)) out.push({ data: fs.readFileSync(a.path), label: `Pièce jointe ${a.id} — ${a.name}` });
    if (a.kind === "video") for (const f of (a.analysis?.frames ?? []).slice(0, 6)) if (fs.existsSync(f.file)) out.push({ data: fs.readFileSync(f.file), label: `Vidéo ${a.id} — image à ${f.t} s` });
  }
  return out.slice(0, 12);
}

/** Ligne de contexte (le texte intégral d'un document se lit avec l'outil attachment.read). */
export function describeAttachment(a: Attachment): string {
  const x = a.analysis ?? {};
  if (a.kind === "image") return `- ${a.id} : photo « ${a.name} » ${x.width}×${x.height}${a.assetId ? `, rangée dans la bibliothèque (asset ${a.assetId})` : ""}${photoDeCote(a) ? ` — GARDÉE DE CÔTÉ (${verificationDe(x)?.etat === "refusee" ? "refusée par la vérification" : "pas encore vérifiée"}) : tu ne la vois pas et elle ne sert à aucune création ; dis-le-lui avec cette phrase : « ${phraseVerification(verificationActuelle(a), L("fr", "en") as "fr" | "en")} »` : ""}`;
  if (a.kind === "video") return `- ${a.id} : vidéo « ${a.name} » ${x.duration} s, ${x.width}×${x.height}, ${x.shotCount} plans (moyenne ${x.averageShot} s, rythme ${x.rhythm}), durées des plans [${(x.shots ?? []).join(", ")}], son : ${x.audio ? "oui" : "non"}${a.assetId ? `, asset ${a.assetId}` : ""}`;
  return `- ${a.id} : document « ${a.name} », ${x.characters ?? 0} caractères. Début : ${String(x.text ?? "").slice(0, 600).replace(/\s+/g, " ")}`;
}

/**
 * Images du parcours que SINA doit VOIR pour en parler (demande du propriétaire du 7 novembre : « SINA doit lire les
 * images ») : les planches proposées puis la marque finie, et la planche de marque de la charte tant que la marque
 * n'est pas validée. Réduites (512 px, planche 1024 px) : quelques millièmes d'euro par réponse.
 */
type BoardShot = { id: string } | null | undefined;
type BoardShots = { logo?: BoardShot; hero?: BoardShot; site?: BoardShot; object?: BoardShot; signs?: BoardShot; posts?: BoardShot[] };
export async function journeyImages(j: { keep?: readonly string[]; steps: Record<number, { status: string } | undefined>; brandKit?: { boardId: string | null }; siteMode?: { mode: string }; customChosenAt?: number; site?: { at?: number };
  identities?: { list: { key: string; name: string; board?: { images?: BoardShots; planche?: { image?: { id: string } } } }[]; incompletes?: { key: string }[] }; identityChoice?: unknown; brandFinish?: { at?: number; images?: BoardShots; manque?: string[] } }, projectId?: string | null, o: { /** Sans les captures du site : elles changent à chaque retouche, et SINA les demande quand elle en a besoin (`cerveau/regards.ts`). */ sansCaptures?: boolean } = {}): Promise<LlmImage[]> {
  const { getAsset, assetData } = await import("../library");
  const sharp = (await import("sharp")).default;
  const excluded = new Set(projectId ? all<{asset_id:string}>("SELECT asset_id FROM syna_visual_choices WHERE project_id=? AND choice='exclude'",projectId).map((r) => r.asset_id) : []);
  const small = async (id: string, size: number) => {
    const a = getAsset(id);
    if (!a || a.deleted_at || a.status === "rejected" || (projectId && a.project_id !== projectId) ||
        excluded.has(id) || (a.source_asset_id && excluded.has(a.source_asset_id))) return null;
    const v = verificationDe(json(a.meta,{}));
    if (v && v.etat !== "verifiee") return null;
    return sharp(assetData(a)).resize(size, size, { fit: "inside", withoutEnlargement: true }).png().toBuffer();
  };
  const out: LlmImage[] = [];
  // Étape « La marque » : les planches proposées (le logo et la grande scène de chacune) tant que le client n'a pas
  // choisi ; puis sa marque finie (logo, scène, objet, signes, publications) tant qu'il ne l'a pas validée.
  // Tant que la marque n'est pas finie, SINA garde les planches sous les yeux, même après le choix (essai réel du
  // 15 novembre 2026 : après le choix, elle disait au client « je ne vois pas les images moi-même ici »).
  // Une planche gardée de côté (une image y manque) n'est montrée ni au client ni à SINA (jamais une planche incomplète).
  // Chaque image porte le verdict du relecteur : c'est ce que SINA en dit (essai réel de Nadia, 23 novembre 2026).
  const { phraseDuVerdict, verdictDuRelecteur } = await import("./journey");
  const { planchesCachees } = await import("./journey");
  const cachees = planchesCachees(j);
  if (j.identities?.list.length && !j.brandFinish?.at) {
    // La planche de marque (nouveaux projets) : l'image entière, réduite à 1 024 px, avec le verdict de son relecteur.
    for (const x of j.identities.list.filter((y) => !cachees.has(y.key) && y.board?.planche?.image)) {
      const id = x.board!.planche!.image!.id, data = await small(id, 1024).catch(() => null);
      if (data) out.push({ data, label: `Identité ${x.key} « ${x.name} » — sa planche de marque entière, montrée au client — relecture : ${phraseDuVerdict(verdictDuRelecteur(id))}` });
    }
    for (const x of j.identities.list.filter((y) => !cachees.has(y.key) && !y.board?.planche)) for (const [slot, what] of [["logo", "le logo"], ["hero", "la grande scène"], ["site", "la maquette du haut de son site, sur téléphone"]] as const) {
      const id = x.board?.images?.[slot]?.id, data = id ? await small(id, 512).catch(() => null) : null;
      if (data) out.push({ data, label: `Identité ${x.key} « ${x.name} » — ${what}, montré au client sur sa planche — relecture : ${phraseDuVerdict(verdictDuRelecteur(id))}` });
    }
  }
  // Une marque à laquelle il manque encore le logo n'est pas montrée comme finie (jamais une planche incomplète).
  if (j.identityChoice && j.brandFinish?.at && !j.brandFinish.manque?.length && j.steps[3]?.status !== "done") {
    const im = j.brandFinish.images ?? {};
    const shown: [string | undefined, string][] = [[im.logo?.id, "son logo"], [im.hero?.id, "la grande scène"], [im.object?.id, "l'objet qui porte le logo"], [im.signs?.id, "les signes de la marque"], ...((im.posts ?? []).map((q, i) => [q?.id, `publication ${i + 1}`] as [string | undefined, string]))];
    for (const [id, what] of shown) { const data = id ? await small(id, 512).catch(() => null) : null; if (data) out.push({ data, label: `Marque du client — ${what}, montré au client` }); }
  }
  // Méthode « dessiner puis coder » (essai réel du 19 novembre 2026 : « les dessins et les captures ne me sont pas
  // montrés à moi : je ne peux donc pas juger de leur beauté ») : l'accueil fait dans les deux dernières heures, ses
  // trois dessins sur ordinateur et le code affiché (téléphone puis ordinateur, découpés en bandes lisibles).
  // Dix au plus : les trois de l'ordinateur et jusqu'à six écrans du téléphone (29 novembre 2026, le téléphone écran par écran).
  if (projectId) for (const im of await accueilDessineImages(projectId).catch(() => [])) if (out.length < 10) out.push(im);
  if (j.brandKit?.boardId && j.steps[3]?.status !== "done") { const data = await small(j.brandKit.boardId, 1024).catch(() => null); if (data) out.push({ data, label: "Planche de marque montrée au client" }); }
  // Étape 6 : les images de maquette déjà créées (consigne du propriétaire : « SINA doit lire les images » ; essai réel
  // du 8 novembre : « je n'ai pas de rendu à te décrire, je ne le vois pas ici »). Trois au plus, la plus récente de
  // chaque maquette.
  if (projectId && j.steps[6]?.status !== "done") {
    const { loadMockupSet } = await import("./mockup-code/mockup-set");
    const set = loadMockupSet(projectId);
    // La plus RÉCENTE de chaque maquette (date de création de l'image, pas l'ordre du plan : essai réel du 8 novembre,
    // l'accueil téléphone refait n'était pas celle que SINA regardait), la plus récente de toutes en premier et en
    // pleine définition (1536 px) pour en lire les textes.
    // Toutes les images créées ces 20 dernières minutes (essai réel : deux paniers refaits, SINA n'en voyait qu'un), sinon
    // la plus récente de chaque maquette.
    const all = (set?.directions ?? []).flatMap((d) => d.images.filter((i) => i.status === "ready" && i.assetId).map((img) => ({ d, img, at: getAsset(img.assetId!)?.created_at ?? 0 }))).sort((x, y) => y.at - x.at);
    const recent = all.filter((x) => Date.now() - x.at < 20 * 60_000).slice(0, 4);
    const latest = recent.length ? recent : (set?.directions ?? []).map((d) => all.find((x) => x.d.key === d.key)).filter((x): x is NonNullable<typeof x> => !!x);
    for (const [n, { d, img, at }] of latest.entries()) {
      if (out.length >= 6) break;
      const data = await small(img.assetId!, n === 0 || recent.length ? 1536 : 1024).catch(() => null);
      const fresh = Date.now() - at < 15 * 60_000;
      if (data) out.push({ data, label: `Maquette ${d.key} « ${d.name} », image ${img.id} — ${img.pages.join(", ")} (${img.viewport === "desktop" ? "ordinateur" : "téléphone"})${fresh ? ", créée il y a quelques minutes" : ""}, montrée au client${img.check ? (img.check.ok ? " ; contrôle automatique de la mise en page : rien à signaler" : ` ; RATÉE au contrôle automatique : ${img.check.problems.join(" ; ")}`) : ""}` });
    }
  }
  // Étape 6, thème sur mesure (audit du 10 novembre 2026 : SINA ne voyait rien du thème qu'elle retouche) : l'accueil
  // sur ordinateur et sur téléphone, capturés par le Studio (gratuit, une fois par version du thème).
  // Découpées en bandes (ordinateur : 1 600 px de haut, téléphone : 1 200 px) : une capture entière serait réduite par le
  // modèle au point de rendre les textes illisibles.
  // Dès que SINA a créé le site (lot 4), pendant les retouches AVANT la validation aussi (audit du 22 novembre 2026 : elle
  // retouchait sans voir).
  if (projectId && (j.siteMode?.mode === "mockup" || j.customChosenAt || j.site?.at) && j.steps[7]?.status !== "done") {
    // Photos du thème sur mesure créées ces 20 dernières minutes (custom.photo, montage) : SINA les vérifie elle-même
    // avant d'en parler (sujet entier, aucun texte, fidèle au produit), en pleine définition, les plus récentes d'abord.
    const { all } = await import("../db");
    const recent = all<{ id: string; name: string; meta: string | null }>("SELECT id, name, meta FROM assets WHERE project_id=? AND deleted_at IS NULL AND role='site' AND origin='generated' AND created_at>? AND meta LIKE '%\"direction\":\"custom\"%' ORDER BY created_at DESC LIMIT 3", projectId, Date.now() - 20 * 60_000);
    for (const a of recent) {
      const data = await small(a.id, 1024).catch(() => null);
      let what = "";
      try { what = String(JSON.parse(a.meta ?? "{}").synaPhoto?.description ?? "").slice(0, 160); } catch { what = ""; }
      if (data) out.push({ data, label: `Thème sur mesure du client — photo créée il y a quelques minutes (${a.name}${what ? ` : ${what}` : ""}), à vérifier toi-même` });
    }
    // Galerie produit créée ces 20 dernières minutes (essai du 10 novembre 2026 : SINA disait ne pas la voir) : réduite
    // en planche de vignettes carrées, pour qu'elle vérifie elle-même chaque image (produit, textes, format).
    const gal = all<{ id: string; meta: string | null }>("SELECT id, meta FROM assets WHERE project_id=? AND deleted_at IS NULL AND origin='generated' AND created_at>? AND meta LIKE '%synaGallery%' ORDER BY created_at ASC LIMIT 9", projectId, Date.now() - 20 * 60_000);
    if (gal.length) {
      const tiles = (await Promise.all(gal.map((g) => small(g.id, 512).catch(() => null)))).filter((x) => !!x).map((x) => x!);
      if (tiles.length) {
        const cols = Math.min(3, tiles.length), rows = Math.ceil(tiles.length / cols);
        const sheet = await sharp({ create: { width: cols * 512, height: rows * 512, channels: 3, background: "#ffffff" } })
          .composite(await Promise.all(tiles.map(async (t, i) => ({ input: await sharp(t).resize(512, 512, { fit: "contain", background: "#ffffff" }).toBuffer(), left: (i % cols) * 512, top: Math.floor(i / cols) * 512 })))).jpeg({ quality: 82 }).toBuffer();
        out.push({ data: sheet, label: `Galerie produit créée il y a quelques minutes (${tiles.length} image(s), dans l'ordre), à vérifier toi-même : produit fidèle et entier, textes exacts, format carré` });
      }
    }
    const { customThemeShots } = await import("./custom-theme/shots");
    for (const shot of o.sansCaptures ? [] : await customThemeShots(projectId).catch(() => [])) {
      const meta = await sharp(shot.data).metadata().catch(() => null);
      if (!meta?.width || !meta.height) continue;
      const band = shot.view === "ordinateur" ? 1600 : 1200, parts = Math.ceil(meta.height / band);
      for (let i = 0; i < parts && out.length < 10; i++) {
        const top = i * band, height = Math.min(band, meta.height - top);
        if (height < 120) break;
        const data = await sharp(shot.data).extract({ left: 0, top, width: meta.width, height }).jpeg({ quality: 72 }).toBuffer().catch(() => null);
        if (data) out.push({ data, label: `Thème sur mesure du client — accueil (${shot.view}), partie ${i + 1}/${parts} de haut en bas, tel qu'il le voit dans l'onglet Boutique` });
      }
    }
  }
  // Étape 7 : captures du site codé, chacune à côté de l'image de maquette de la même page (essai réel du 8 novembre :
  // SINA ne voyait pas le rendu et ne parlait ni des couleurs ni des sections manquantes).
  if (projectId && j.steps[7]?.status !== "done" && j.steps[6]?.status === "done") {
    const { all } = await import("../db");
    const row = all<{ value: string }>("SELECT value FROM memory WHERE project_id=? AND kind='artifact' AND key='syna.step7.report' AND state='active' ORDER BY updated_at DESC LIMIT 1", projectId)[0];
    let r: { captures?: { page: string; viewport: string; assetId: string }[]; direction?: string } | null = null;
    try { r = row ? JSON.parse(row.value) : null; } catch { r = null; }
    const { loadMockupSet } = await import("./mockup-code/mockup-set");
    const d = loadMockupSet(projectId)?.directions.find((x) => x.key === r?.direction);
    for (const c of (r?.captures ?? []).slice(0, 4)) {
      if (out.length >= 8) break;
      const mock = d?.images.find((i) => i.status === "ready" && i.assetId && i.viewport === c.viewport && i.pages.includes(c.page));
      const m = mock ? await small(mock.assetId!, 1024).catch(() => null) : null;
      if (m) out.push({ data: m, label: `Maquette ${d!.key} — ${c.page} (${c.viewport === "desktop" ? "ordinateur" : "téléphone"}), la référence` });
      const data = await small(c.assetId, 1536).catch(() => null);
      if (data) out.push({ data, label: `Site codé (étape 7) — ${c.page} (${c.viewport === "desktop" ? "ordinateur" : "téléphone"}), capture de l'aperçu : compare-la à la maquette` });
    }
  }
  return out;
}

/** Fenêtre pendant laquelle SINA garde sous les yeux les dessins (ou le site) qu'elle vient de faire. */
export const ACCUEIL_DESSINE_FENETRE_MS = 2 * 60 * 60_000;
/** Le côté le plus long d'un écran du téléphone joint à SINA (pixels). */
export const ECRAN_DU_TELEPHONE_POUR_SINA = 768;
/** Dessins joints à chaque réponse, au plus (les pages d'un site entier en font sept ou huit). */
export const DESSINS_POUR_SINA = 8;
/**
 * Ce que SINA garde sous les yeux pour parler du site qu'elle vient de faire (moins de deux heures) : les dessins du dernier temps fini,
 * ou, une fois le vrai site fait, ses captures sur ordinateur et sur téléphone, telles que le client le voit. Sans elles, elle en parlait
 * de mémoire.
 */
export async function accueilDessineImages(projectId: string): Promise<LlmImage[]> {
  const { one } = await import("../db");
  const { getAsset, assetData } = await import("../library");
  const { dessinsDuTemps, siteDessine } = await import("./dessin/etat");
  const sharp = (await import("sharp")).default;
  const job = one<{ result: string | null; finished_at: number | null }>("SELECT result, finished_at FROM jobs WHERE project_id = ? AND type = 'syna.dessin' AND status = 'done' ORDER BY created_at DESC LIMIT 1", projectId);
  if (!job?.result || !job.finished_at || Date.now() - job.finished_at > ACCUEIL_DESSINE_FENETRE_MS) return [];
  const r = JSON.parse(job.result) as { etape?: string; change?: boolean; refaits?: string[]; ajout?: { genre: string }; captures?: { page: string; appareil: string; assetId: string }[] }, s = siteDessine(projectId), out: LlmImage[] = [];
  const data = (id: string) => { const a = getAsset(id); return a && !a.deleted_at ? assetData(a) : null; };
  if (r.etape === "site") { for (const c of r.captures ?? []) { const d = data(c.assetId); if (d) out.push({ data: d, label: `Le vrai site — page « ${c.page} » sur ${c.appareil}, découpée en colonnes à lire de haut en bas puis de gauche à droite, telle que le client la voit${r.ajout?.genre === "partie" ? " (la pastille rouge marque la partie neuve : ses visiteurs ne la voient pas)" : ""} : regarde-la toi-même avant d'en parler` }); } return out; }
  if (!s) return [];
  const montres = dessinsDuTemps(s, r).slice(0, DESSINS_POUR_SINA);
  for (const x of montres) {
    const d = data(/\/([\w-]+)$/.exec(x.href)?.[1] ?? ""), cote = x.appareil === "telephone" ? ECRAN_DU_TELEPHONE_POUR_SINA : 1024;
    if (d) out.push({ data: await sharp(d).resize(cote, cote, { fit: "inside" }).png().toBuffer(), label: x.appareil === "telephone" ? "Dessin de son site — accueil, le premier écran du téléphone seul (l'allure ; le reste du téléphone est vérifié sur le site codé), montré au client" : `Dessin de son site — ${x.label}, sur ordinateur (l'allure ; les textes du vrai site viennent du plan relu), montré au client, rien n'est encore codé` });
  }
  return out;
}
