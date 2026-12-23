/**
 * CE QUE SINA REGARDE (22 décembre 2026). Elle voit tout ce que le client voit, une fois : quand une création arrive, ses
 * images sont jointes d'elles-mêmes au résultat, puis restent dans le fil. Pour revoir une image, ou la voir de plus près,
 * elle la demande (`images.regarder`). Une photo gardée de côté, refusée ou retirée par le client ne lui est jamais montrée.
 */
import fs from "node:fs";
import sharp from "sharp";
import { json, one } from "../../db";
import { L, uiLang } from "../../i18n-server";
import { assetData, getAsset, type Asset } from "../../library";
import { textesDeLImage } from "../../media/textes-graves";
import { nomMontre } from "../../nom-de-fichier";
import { verificationDe } from "../../atelier/verification-photos";
import { attachmentsOf, journeyImages, photoDeCote } from "../attachments";
import { planchesCachees, type Journey } from "../journey";
import { createdPosts } from "../tools/posts";
import { garderUneVue, type ImageVue } from "./fil";

/** `assetId` : le fichier du projet d'où vient l'image, quand il y en a un (pour en faire une nouvelle à partir d'elle). */
export type AVoir = { data: Buffer; label: string; assetId?: string };

/** Il reconnaît une image à ce qui est écrit dessus ; sinon au nom qu'il lit partout dans le Studio, jamais au nom du fichier. */
export function nomDUneImage(a: Pick<Asset, "name" | "meta" | "role" | "kind" | "origin">): string {
  const lu = textesDeLImage(json(a.meta, {})).find((x) => x.trim())?.trim().slice(0, 70);
  return `« ${lu || nomMontre(a, uiLang())} »`;
}

/** L'image d'un fichier du projet, si le client et la vérification le permettent ; sinon la raison. */
export function imageDuProjet(assetId: string, projectId: string | null): Asset | string {
  const a = getAsset(assetId);
  if (!a || a.deleted_at || (projectId && a.project_id !== projectId)) return L("ce fichier n'existe pas dans son projet", "this file is not in the project");
  if (!/^image\//.test(a.mime)) return L("ce fichier n'est pas une image", "this file is not an image");
  if (a.status === "rejected") return L("cette image a été refusée", "this image was rejected");
  if (one("SELECT 1 FROM syna_visual_choices WHERE project_id=? AND asset_id=? AND choice='exclude'", a.project_id, a.id)) return L("il a demandé de ne plus se servir de cette image", "the client excluded this image");
  const v = verificationDe(json(a.meta, {}));
  if (v && v.etat !== "verifiee") return L("cette photo est gardée de côté tant qu'elle n'est pas vérifiée", "this photo is set aside until checked");
  return a;
}
const lire = (assetId: string | undefined | null, projectId: string | null): Buffer | null => {
  const a = assetId ? imageDuProjet(assetId, projectId) : null;
  try { return a && typeof a !== "string" ? assetData(a) : null; } catch { return null; }
};

/**
 * Les images du moment, celles que le client a sous les yeux : esquisses, logos finis, planches, marque, site, publications.
 * Les captures de son site changent à chaque retouche : elles ne sont jointes que lorsqu'il vient d'arriver (`site`).
 */
export async function imagesDuMoment(j: Journey, projectId: string | null, o: { site?: boolean } = {}): Promise<AVoir[]> {
  const out: AVoir[] = [];
  const g = j.graphistes, planches = !!j.identities?.list.length;
  if (g && !planches) {
    const contact = lire(g.contactAssetId, projectId);
    if (contact) out.push({ data: contact, label: `Les ${g.esquisses.length} esquisses de logo montrées au client, numérotées` });
  }
  for (const l of g?.logos ?? []) if (l.ok && !planches) {
    const data = lire(l.assetId, projectId);
    if (data) out.push({ data, label: `Le logo fini tiré de l'esquisse ${l.numero}` });
  }
  out.push(...(await journeyImages(j, projectId, { sansCaptures: !o.site }).catch(() => [])).map((x) => ({ data: x.data, label: x.label ?? "Une image du projet" })));
  if (projectId && j.posts?.created && j.steps[9]?.status !== "done") for (const [i, x] of createdPosts(projectId, j.posts.created.postIds).entries()) {
    const data = lire(x.media[0], projectId);
    if (data) out.push({ data, label: `Publication ${i + 1} (${x.network}) « ${x.title} », montrée au client` });
  }
  return out;
}

/** Celles que SINA n'a encore jamais vues, rangées et prêtes à joindre ; `reste` : combien d'autres attendent. */
export async function nouvellesVues(cid: string, images: readonly AVoir[], vues: readonly string[], max = 6): Promise<{ images: ImageVue[]; reste: number }> {
  const deja = new Set(vues), out: ImageVue[] = [];
  let reste = 0;
  for (const im of images) {
    let empreinte: string;
    try { empreinte = await garderUneVue(cid, im.data); } catch { continue; }
    if (deja.has(empreinte)) continue;
    deja.add(empreinte);
    if (out.length < max) out.push({ empreinte, label: im.label }); else reste++;
  }
  return { images: out, reste };
}

const POUR_REGARDER = L("un fichier (son identifiant), une pièce jointe (son identifiant), « esquisse 3 », « logo 3 », « planche B », « marque », « publication 2 », « site »", "a file id, an attachment id, \"esquisse 3\", \"logo 3\", \"planche B\", \"marque\", \"publication 2\", \"site\"");
const court = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Une désignation écrite par SINA (« esquisse 3 », un identifiant…) → les images qu'elle désigne, ou ce qui l'en empêche. */
export async function trouverUneImage(ref: string, o: { cid: string; projectId: string | null; j: Journey }): Promise<AVoir[] | string> {
  const { cid, projectId, j } = o, r = court(ref);
  const un = (id: string | undefined | null, label: string): AVoir[] | string => {
    if (!id) return L(`${ref} : cette image n'existe pas encore`, `${ref}: this image does not exist yet`);
    const a = imageDuProjet(id, projectId);
    if (typeof a === "string") return `${ref} : ${a}`;
    try { return [{ data: assetData(a), label, assetId: a.id }]; } catch { return L(`${ref} : cette image ne s'ouvre plus`, `${ref}: this image can no longer be opened`); }
  };
  let m = /^(?:l'?)?esquisse (?:n ?° ?|numero )?(\d+)$/.exec(r);
  if (m) return un(j.graphistes?.esquisses.find((e) => e.numero === Number(m![1]))?.assetId, `L'esquisse ${m[1]}`);
  m = /^(?:le )?logo (?:n ?° ?|numero )?(\d+)$/.exec(r);
  if (m) {
    const n = Number(m[1]), fini = j.graphistes?.logos?.find((l) => l.numero === n && l.ok)?.assetId;
    return fini ? un(fini, `Le logo fini tiré de l'esquisse ${n}`) : un(j.graphistes?.esquisses.find((e) => e.numero === n)?.assetId, `L'esquisse ${n} (son logo n'est pas encore fini)`);
  }
  if (/^(?:les )?esquisses$/.test(r)) return un(j.graphistes?.contactAssetId, "Toutes les esquisses numérotées");
  m = /^(?:la )?(?:planche|identite) ([a-d])$/.exec(r);
  if (m) {
    const k = m[1].toUpperCase(), x = j.identities?.list.find((y) => y.key === k);
    if (!x || planchesCachees(j as never).has(k)) return L(`${ref} : cette planche n'est pas montrée au client`, `${ref}: this board is not shown to the client`);
    const board = x.board as { planche?: { image?: { id: string } }; images?: Record<string, { id: string } | undefined> } | undefined;
    if (board?.planche?.image) return un(board.planche.image.id, `Identité ${k} « ${x.name} », sa planche de marque`);
    const out = ([["logo", "son logo"], ["hero", "sa grande scène"], ["site", "le haut de son site"]] as const).flatMap(([slot, what]) => { const v = un(board?.images?.[slot]?.id, `Identité ${k} « ${x.name} », ${what}`); return typeof v === "string" ? [] : v; });
    return out.length ? out : L(`${ref} : aucune image pour cette planche`, `${ref}: no image for this board`);
  }
  if (/^(?:sa |la )?(?:marque|charte|planche de marque)$/.test(r)) {
    if (j.brandKit?.boardId) return un(j.brandKit.boardId, "Sa planche de marque");
    const im = (j.brandFinish?.images ?? {}) as Record<string, { id: string } | undefined>;
    const out = ([["logo", "son logo"], ["hero", "sa grande scène"], ["object", "l'objet qui porte son logo"], ["signs", "les signes de sa marque"]] as const).flatMap(([slot, what]) => { const v = im[slot] ? un(im[slot]!.id, `Sa marque, ${what}`) : ""; return typeof v === "string" ? [] : v; });
    return out.length ? out : L(`${ref} : sa marque n'est pas encore finie`, `${ref}: the brand is not finished yet`);
  }
  m = /^(?:la )?publication (?:n ?° ?|numero )?(\d+)$/.exec(r);
  if (m) {
    const x = projectId && j.posts?.created ? createdPosts(projectId, j.posts.created.postIds)[Number(m[1]) - 1] : undefined;
    return un(x?.media[0], `Publication ${m[1]}${x ? ` (${x.network}) « ${x.title} »` : ""}`);
  }
  if (/^(?:son |le )?(?:site|accueil|theme|boutique)$/.test(r)) {
    if (!projectId) return L("Il n'a pas encore de projet.", "No project yet.");
    const { customThemeShots } = await import("../custom-theme/shots");
    const vues = await customThemeShots(projectId).catch(() => []);
    if (!vues.length) return L(`${ref} : je n'ai pas pu prendre son site en photo (il n'existe pas encore, ou l'aperçu ne s'ouvre pas)`, `${ref}: the site could not be captured`);
    const out: AVoir[] = [];
    // Le téléphone d'abord : c'est là que ses clients le verront.
    for (const v of [...vues].sort((a) => (a.view === "ordinateur" ? 1 : -1))) {
      const meta = await sharp(v.data).metadata().catch(() => null);
      if (!meta?.width || !meta.height) continue;
      const bande = v.view === "ordinateur" ? 1600 : 1400;
      for (let i = 0; i * bande < meta.height && i < 3; i++) {
        const height = Math.min(bande, meta.height - i * bande);
        if (height < 160) break;
        out.push({ data: await sharp(v.data).extract({ left: 0, top: i * bande, width: meta.width, height }).jpeg({ quality: 82 }).toBuffer(), label: `Son site sur ${v.view === "ordinateur" ? "ordinateur" : "téléphone"}, partie ${i + 1} de haut en bas` });
      }
    }
    return out;
  }
  const piece = attachmentsOf(cid).find((a) => a.id === ref.trim());
  if (piece) {
    if (piece.kind === "image") {
      if (photoDeCote(piece)) return L(`${ref} : cette photo est gardée de côté tant qu'elle n'est pas vérifiée`, `${ref}: this photo is set aside until checked`);
      return fs.existsSync(piece.path) ? [{ data: fs.readFileSync(piece.path), label: `Sa photo « ${piece.name} »`, ...(piece.assetId ? { assetId: piece.assetId } : {}) }] : L(`${ref} : ce fichier n'est plus là`, `${ref}: file missing`);
    }
    const images = ((piece.analysis as { frames?: { file: string; t: number }[] } | null)?.frames ?? []).filter((f) => fs.existsSync(f.file)).slice(0, 6);
    return images.length ? images.map((f) => ({ data: fs.readFileSync(f.file), label: `Sa vidéo « ${piece.name} », à ${f.t} s` })) : L(`${ref} : rien à regarder dans ce document, lis-le avec attachment.read`, `${ref}: nothing to look at in this document`);
  }
  const a = getAsset(ref.trim());
  if (a) return un(a.id, nomDUneImage(a));
  return L(`« ${ref} » ne désigne aucune image. Tu peux regarder : ${POUR_REGARDER}.`, `"${ref}" is not an image. You can look at: ${POUR_REGARDER}.`);
}
