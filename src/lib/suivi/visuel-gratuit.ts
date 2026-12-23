/**
 * UN VISUEL AUX COULEURS DE SA MARQUE, SANS IA (engagement 2 : « prépare la publication et la story aux formats de chaque réseau »). En
 * haut, sur la couleur claire de sa charte : son logo, un titre et, s'il reste de la place, une phrase, dans les polices de sa marque.
 * Dessous, sa photo entière, jamais coupée : bord à bord jusqu'en bas quand elle le permet, sinon encadrée. Rien n'est posé sur la photo,
 * et dans une story le texte reste sous ce que le réseau recouvre. Le même moteur que l'éditeur des visuels, donc le même rendu.
 */
import { createCanvas } from "@napi-rs/canvas";
import sharp from "sharp";
import { DOC_VERSION, type AdDocument, type ImageLayer, type Layer, type TextLayer } from "../ad-doc/types";
import { loadDocImages, renderDocToBuffer, serverFont } from "../ad-doc/server";
import { layoutText } from "../ad-doc/render";
import { contrast } from "../color";
import { brandTypo, palette } from "../engine/images";
import { assetData, getAsset, type Asset } from "../library";
import { ensureFonts } from "../media/fonts";
import type { Project } from "../projects";
import { platformSpec, type Platform } from "../social-v2/platforms";

export type FormatDuVisuel = { w: number; h: number; /** Ce que le réseau recouvre en haut d'une story. */ haut: number; aspect: string; story: boolean };
export const STORY: FormatDuVisuel = { w: 1080, h: 1920, haut: 250, aspect: "9:16", story: true };
/** La taille d'une image sur ce réseau ; null : il n'accepte que des vidéos. */
export function formatPour(network: Platform): FormatDuVisuel | null {
  const s = platformSpec(network), d = s.dims.image ?? (s.formats.includes("pin") ? s.dims.pin : undefined);
  return d ? { ...d, haut: 0, story: false } : null;
}

type Bloc = { h: number; poser: (y: number) => Layer };
const calque = (id: string, name: string, role: Layer["role"], x: number, y: number, w: number, h: number) => ({ id, name, role, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), rotation: 0, opacity: 1, visible: true, locked: false, anchor: { h: "stretch" as const, v: "stretch" as const } });

export async function composerLeVisuel(p: Project, x: { photo: Asset; titre: string; phrase?: string | null; format: FormatDuVisuel }): Promise<{ jpg: Buffer; doc: AdDocument }> {
  ensureFonts();
  const { w: W, h: H, haut, aspect, story } = x.format, k = W / 1080, marge = Math.round(80 * k), w = W - 2 * marge;
  const droite = await sharp(assetData(x.photo), { failOn: "none" }).rotate().resize(W * 2, H * 2, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 93 }).toBuffer({ resolveWithObject: true });
  const pal = palette(p), typo = brandTypo(p), ratio = droite.info.width / droite.info.height, entiere = W / ratio;
  const fond = pal.light, encre = contrast(pal.dark, fond) >= 4.5 ? pal.dark : "#161310", ctx = createCanvas(8, 8).getContext("2d");
  const texte = (id: string, nom: string, role: Layer["role"], dit: string, o: { taille: number; min: number; lignes: number; poids: number; police: string; inter: number; majuscules?: boolean }): Bloc | null => {
    const base = { text: dit, font: { family: o.police, weight: o.poids, size: o.taille, italic: false }, w, h: 9_999, lineHeight: o.inter, uppercase: !!o.majuscules, autoFit: null, letterSpacing: 0, balance: true };
    for (let taille = o.taille; taille >= o.min; taille -= 4) {
      const l = layoutText(ctx as never, { ...base, font: { ...base.font, size: taille } }, { font: serverFont });
      if (l.lines.length > o.lignes) continue;
      const h = Math.ceil(l.lines.length * taille * o.inter);
      return { h, poser: (y) => ({ ...calque(id, nom, role, marge, y, w, h), kind: "text", ...base, h, font: { ...base.font, size: taille }, color: encre, align: "center", shadow: null }) as TextLayer };
    }
    return null;
  };
  const marque = p.brand?.logo?.assetId ? getAsset(p.brand.logo.assetId) : null, sources = new Map<string, Buffer>([[x.photo.id, droite.data]]);
  const logoDe = (h: number): Bloc | null => (marque && !marque.deleted_at && /^image\/(png|jpeg|webp)$/.test(marque.mime) ? { h, poser: (y) => ({ ...calque("logo", "Logo", "logo", W / 2 - 230 * k, y, 460 * k, h), kind: "image", assetId: marque.id, fit: "contain", crop: null, radius: 0, shadow: null }) as ImageLayer } : null);
  if (logoDe(1)) sources.set(marque!.id, assetData(marque!));
  // Du plus généreux au plus serré : le premier qui laisse la photo entière toucher les bords est pris. Le logo est toujours là.
  const air = Math.round((story ? 56 : 48) * k), sous = Math.round(26 * k);
  const mise = (taille: number, lignes: number, phrase: boolean, logo: number) => {
    const blocs: { b: Bloc; apres: number }[] = [], t = x.titre.trim() ? texte("titre", "Titre", "title", x.titre.trim(), { taille: Math.round(taille * k), min: Math.round(48 * k), lignes, poids: typo.headingWeight ?? 600, police: typo.heading, inter: 1.06, majuscules: typo.uppercase }) : null;
    const f = phrase && x.phrase?.trim() ? texte("phrase", "Phrase", "subtitle", x.phrase.trim(), { taille: Math.round(44 * k), min: Math.round(34 * k), lignes: 3, poids: 400, police: typo.body, inter: 1.34 }) : null, l = logoDe(Math.round(logo * k));
    if (l) blocs.push({ b: l, apres: Math.round(logo * 0.42 * k) });
    if (t) blocs.push({ b: t, apres: sous });
    if (f) blocs.push({ b: f, apres: 0 });
    if (blocs.length) blocs.at(-1)!.apres = 0;
    return { blocs, h: blocs.reduce((s, b) => s + b.b.h + b.apres, 0) };
  };
  const essais = [mise(story ? 116 : 92, 3, true, 104), mise(story ? 92 : 80, 3, true, 92), mise(story ? 84 : 72, 2, false, 84), mise(64, 2, false, 72)];
  const place = (m: { h: number }) => H - haut - m.h - (haut ? 1 : 2) * air;
  const plein = essais.find((m) => entiere <= place(m)), choisi = plein ?? essais[2];
  const bas = plein ? 0 : Math.round(56 * k), hp = plein ? entiere : Math.min(place(choisi) - bas, (W - 2 * bas) / ratio), wp = hp * ratio, yp = H - bas - hp;
  let y = haut + (haut ? 0 : air) + Math.max(0, (yp - air - haut - (haut ? 0 : air) - choisi.h) / 2);
  const layers: Layer[] = [{ ...calque("photo", "Photo", "image", (W - wp) / 2, yp, wp, hp), kind: "image", assetId: x.photo.id, fit: "contain", crop: null, radius: 0, shadow: null } as ImageLayer];
  for (const { b, apres } of choisi.blocs) { layers.push(b.poser(y)); y += b.h + apres; }
  const doc: AdDocument = { version: DOC_VERSION, width: W, height: H, background: fond, safe: { top: haut / H, bottom: story ? 340 / H : 0, side: marge / W }, format: { platform: story ? "meta_story" : "meta_feed", aspect: aspect as AdDocument["format"]["aspect"] }, layers, brand: { palette: pal, fonts: { heading: typo.heading, body: typo.body }, name: p.brand?.name ?? p.name }, meta: { conceptId: null, source: "engine", createdFrom: x.photo.id } };
  return { jpg: await renderDocToBuffer(doc, await loadDocImages(sources), "jpeg"), doc };
}
