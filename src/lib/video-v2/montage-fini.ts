/**
 * LA FINITION DU MONTAGE GRATUIT (23 décembre 2026, une vidéo regardée image par image). Le montage posait ses mots au même endroit quelle
 * que soit la photo (en travers du fauteuil), et une photo carrée sur une bande bleue unie. Ici, le Studio regarde chaque image avant de
 * poser quoi que ce soit : une phrase va sur sa partie la plus calme, sombre sur un fond clair et claire sur un fond sombre ; une photo qui ne
 * remplit pas l'écran est montrée entière sur les couleurs de ses propres bords, comme si le studio photo continuait ; la marque a sa vraie
 * image de fin. Aucun appel à l'IA. Le même montage sert à l'onglet Vidéos, à SINA et aux publications.
 */
import sharp from "sharp";
import { palette, brandTypo } from "../engine/images";
import { C } from "../i18n-server";
import { assetData, type Asset } from "../library";
import type { Project } from "../projects";
import { frame, imageLayer, overlayText, rectLayer, textLayer, buttonLayer } from "./doc";
import { avecMentionObligatoire } from "./ops";
import { docMontage, remplitLeCadre, type DemandeMontage } from "./montage-photos";
import type { CameraMove, Clip, VideoDocument } from "./types";

type Bande = { /** Ce qui bouge dans cette partie de l'image : plus c'est bas, plus elle est calme. */ remue: number; /** 0 (noir) à 255 (blanc). */ clair: number };
export type Regard = { haut: Bande; bas: Bande; bords: { haut: string; bas: string } };

const hex = (r: number, g: number, b: number) => `#${[r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0")).join("")}`;
const lum = (h: string) => /^#[0-9a-f]{6}$/i.test(h) ? parseInt(h.slice(1, 3), 16) * 0.299 + parseInt(h.slice(3, 5), 16) * 0.587 + parseInt(h.slice(5, 7), 16) * 0.114 : 128;

/** Ce que le Studio voit d'une image : ses deux bandes de texte possibles, et la couleur de ses bords. `null` : illisible. */
export async function regarder(a: Asset, w: number, h: number, safe: VideoDocument["safe"]): Promise<Regard | null> {
  try {
    const brut = assetData(a), W = 108, H = Math.round((W * h) / w);
    const g = await sharp(brut).flatten({ background: "#ffffff" }).resize(W, H, { fit: "cover" }).greyscale().raw().toBuffer();
    const bande = (y0: number, y1: number): Bande => {
      let remue = 0, clair = 0, n = 0;
      for (let y = Math.max(1, Math.round(y0)); y < Math.min(H, Math.round(y1)); y++) for (let x = 6; x < W - 6; x++) { const i = y * W + x, v = g[i]; remue += Math.abs(v - g[i - 1]) + Math.abs(v - g[i - W]); clair += v; n++; }
      return n ? { remue: remue / n, clair: clair / n } : { remue: 255, clair: 128 };
    };
    const haut = (safe.top / h) * H, bas = H - (safe.bottom / h) * H, part = H * 0.17;
    const petit = await sharp(brut).flatten({ background: "#ffffff" }).resize(48, 48, { fit: "fill" }).removeAlpha().raw().toBuffer();
    const rangee = (de: number) => { let r = 0, v = 0, b = 0; for (let y = de; y < de + 2; y++) for (let x = 0; x < 48; x++) { const i = (y * 48 + x) * 3; r += petit[i]; v += petit[i + 1]; b += petit[i + 2]; } return hex(r / 96, v / 96, b / 96); };
    return { haut: bande(haut, haut + part), bas: bande(bas - part, bas), bords: { haut: rangee(0), bas: rangee(46) } };
  } catch { return null; }
}

/** Taille d'une phrase à l'écran, selon sa longueur : l'accroche en grand, jamais plus de trois lignes. */
const taille = (t: string, ouverture: boolean, court: number) => Math.round(court * (ouverture ? (t.length <= 22 ? 0.12 : t.length <= 40 ? 0.1 : 0.084) : t.length <= 24 ? 0.094 : t.length <= 42 ? 0.084 : 0.076));

/** La phrase d'une image, posée en haut ou en bas de la partie visible. */
function phrase(texte: string, o: { W: number; H: number; safe: VideoDocument["safe"]; typo: ReturnType<typeof brandTypo>; ouverture: boolean; couleur: string; y: "haut" | "bas" | number }) {
  const court = Math.min(o.W, o.H), px = taille(texte, o.ouverture, court), largeur = o.W - o.safe.side * 2;
  const parLigne = Math.max(8, Math.floor(largeur / (px * 0.47))), lignes = Math.min(3, Math.max(1, Math.ceil(texte.length / parLigne))), h = Math.round(lignes * px * 1.1 + px * 0.25);
  const y = o.y === "haut" ? o.safe.top : o.y === "bas" ? o.H - o.safe.bottom - h : o.y;
  return { h, calques: overlayText({ w: o.W, h: o.H, safe: o.safe, typo: o.typo, text: texte, place: "top", px, lineHeight: 1.06, color: o.couleur, anim: { in: "rise", delay: 0.2, dur: 0.5 } }).map((l) => ({ ...l, y, h, ...(l.kind === "text" ? { balance: true } : {}) })) };
}

export async function docMontageFini(p: Project, d: DemandeMontage, images: Asset[]): Promise<VideoDocument> {
  const base = docMontage(p, d, images), { width: W, height: H, safe } = base, pal = palette(p), typo = brandTypo(p), court = Math.min(W, H);
  const regards = await Promise.all(images.map((a) => regarder(a, W, H, safe)));
  const encre = lum(pal.dark) < 110 ? pal.dark : "#1A1A1A";
  const finS = Math.round(Math.min(2.2, Math.max(1.2, d.secondes * 0.16)) * 100) / 100, planS = Math.round(((d.secondes - finS) / images.length) * 1000) / 1000;
  const clips: Clip[] = base.clips.map((c, k) => {
    const a = images[k], r = regards[k], texte = d.images[k].titre?.trim() ?? "", camera: CameraMove = (["push_in", "pan_right", "pull_out", "pan_left"] as const)[k % 4];
    if (!r) return { ...c, durationS: planS, overlays: c.overlays.filter((l) => !l.id.startsWith("closing-")) };
    if (remplitLeCadre(a, W, H)) {
      // Plein écran : la phrase va du côté le plus calme ; un voile très doux seulement si ce côté est chargé ou entre deux teintes.
      const enHaut = r.haut.remue <= r.bas.remue * 1.15, b = enHaut ? r.haut : r.bas, clair = b.clair >= 150, couleur = clair ? encre : "#FFFFFF", trouble = b.remue > 9 || (b.clair > 105 && b.clair < 185);
      const t = texte ? phrase(texte, { W, H, safe, typo, ouverture: k === 0, couleur, y: enHaut ? "haut" : "bas" }) : null;
      const teinte = clair ? "255,255,255" : "0,0,0", fort = clair ? 0.55 : 0.5, hv = Math.round((enHaut ? safe.top : safe.bottom) + (t?.h ?? 0) + H * 0.1);
      const voile = rectLayer("voile-mots", C("Voile", "Veil"), "shape", { x: 0, y: enHaut ? 0 : H - hv, w: W, h: hv }, { type: "linear", angle: 90, stops: enHaut ? [{ offset: 0, color: `rgba(${teinte},${fort})` }, { offset: 0.55, color: `rgba(${teinte},${fort * 0.7})` }, { offset: 1, color: `rgba(${teinte},0)` }] : [{ offset: 0, color: `rgba(${teinte},0)` }, { offset: 0.45, color: `rgba(${teinte},${fort * 0.7})` }, { offset: 1, color: `rgba(${teinte},${fort})` }] });
      return { ...c, durationS: planS, source: { kind: "image", assetId: a.id, motion: k === 0 ? "push_in" : camera, crop: null }, overlays: t ? [...(trouble ? [voile] : []), ...t.calques] : [] };
    }
    // Entière : la phrase au-dessus, la photo dessous, sur les couleurs de ses propres bords.
    const clair = lum(r.bords.haut) >= 140, t = texte ? phrase(texte, { W, H, safe, typo, ouverture: k === 0, couleur: clair ? encre : "#FFFFFF", y: 0 }) : null;
    const ecart = t ? Math.round(H * 0.035) : 0, zone = H - safe.top - Math.round(safe.bottom * 0.55), ratio = (a.width ?? 1) / (a.height ?? 1);
    const hMax = zone - (t?.h ?? 0) - ecart, w = Math.min(W, hMax * ratio), h = w / ratio, bordABord = w >= W * 0.985;
    const y0 = Math.round(safe.top + Math.max(0, zone - (t?.h ?? 0) - ecart - h) * 0.42), yPhoto = y0 + (t?.h ?? 0) + ecart;
    const fond = rectLayer("bg", C("Fond", "Background"), "background", { x: 0, y: 0, w: W, h: H }, { type: "linear", angle: 90, stops: [{ offset: 0, color: r.bords.haut }, { offset: Math.min(0.98, yPhoto / H), color: r.bords.haut }, { offset: Math.min(0.99, (yPhoto + h) / H), color: r.bords.bas }, { offset: 1, color: r.bords.bas }] });
    const photo = { ...imageLayer("product", C("Photo", "Photo"), "product", { x: Math.round((W - w) / 2), y: yPhoto, w: Math.round(w), h: Math.round(h) }, a.id, "cover"), radius: bordABord ? 0 : Math.round(court * 0.022) };
    // D'un bord à l'autre, la photo se fond dans son décor : aucune couture en haut ni en bas.
    const fondu = Math.round(h * 0.07), vers = (x: string, alpha: number) => `rgba(${[1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)).join(",")},${alpha})`;
    const coutures = bordABord ? [
      rectLayer("fondu-haut", C("Fondu", "Fade"), "decor", { x: 0, y: yPhoto - 1, w: W, h: fondu }, { type: "linear", angle: 90, stops: [{ offset: 0, color: vers(r.bords.haut, 1) }, { offset: 1, color: vers(r.bords.haut, 0) }] }),
      rectLayer("fondu-bas", C("Fondu", "Fade"), "decor", { x: 0, y: Math.round(yPhoto + h) - fondu + 1, w: W, h: fondu }, { type: "linear", angle: 90, stops: [{ offset: 0, color: vers(r.bords.bas, 0) }, { offset: 1, color: vers(r.bords.bas, 1) }] }),
    ] : [];
    return { ...c, durationS: planS, source: { kind: "doc", doc: frame(W, H, pal, typo, p.brand?.name ?? "", [fond, photo, ...coutures], r.bords.haut), animate: "fade", camera: k % 2 ? "push_in" : "pull_out" }, overlays: t ? t.calques.map((l) => ({ ...l, y: y0 })) : [] };
  });
  return avecMentionObligatoire({ ...base, clips: [...clips, imageDeFin(p, d, base, finS)], meta: { ...base.meta, ending: undefined } });
}

/** La marque, seule sur son fond clair : son logo, sa phrase de fin, et le bouton d'une publicité. */
function imageDeFin(p: Project, d: DemandeMontage, base: VideoDocument, durationS: number): Clip {
  const { width: W, height: H, safe } = base, pal = palette(p), typo = brandTypo(p), court = Math.min(W, H), logo = p.brand?.logo?.assetId ?? null, encre = lum(pal.dark) < 110 ? pal.dark : "#1A1A1A";
  const contact = d.publicite && p.business === "services" ? (p.services.phone || p.services.email).trim() : "", ligne = [d.fin?.trim(), contact].filter(Boolean).join(" · "), cote = court * 0.52;
  const yLogo = H * 0.46 - cote * (ligne || d.appel ? 0.72 : 0.5);
  const layers = [
    rectLayer("bg", C("Fond", "Background"), "background", { x: 0, y: 0, w: W, h: H }, pal.light),
    logo ? imageLayer("logo", "Logo", "logo", { x: (W - cote) / 2, y: yLogo, w: cote, h: cote }, logo, "contain")
      : textLayer("brand", C("Marque", "Brand"), "title", { x: safe.side, y: H * 0.36, w: W - safe.side * 2, h: court * 0.2 }, p.brand?.name ?? p.name, { family: typo.heading, weight: typo.headingWeight ?? 600, size: Math.round(court * 0.12), color: encre, uppercase: typo.uppercase }),
    ...(ligne ? [textLayer("line", C("Phrase de fin", "Closing line"), "subtitle", { x: safe.side * 1.5, y: yLogo + cote + court * 0.03, w: W - safe.side * 3, h: court * 0.17 }, ligne, { family: typo.heading, weight: typo.headingWeight ?? 600, size: Math.round(court * 0.06), color: encre })] : []),
    ...(d.appel?.trim() ? [buttonLayer("cta", { x: W * 0.5 - court * 0.31, y: yLogo + cote + court * (ligne ? 0.22 : 0.06), w: court * 0.62, h: court * 0.115 }, d.appel.trim(), { family: typo.body, size: Math.round(court * 0.046), fill: pal.primary, color: lum(pal.primary) > 150 ? "#111111" : "#FFFFFF" })] : []),
  ];
  return { id: "end-card", shotId: "end-card", label: C("Image de fin", "End card"), part: null, durationS, source: { kind: "doc", doc: frame(W, H, pal, typo, p.brand?.name ?? "", layers, pal.light), animate: "fade", camera: "push_in" }, overlays: [], transitionIn: { kind: "fade", durationS: 0.4 }, generated: false } as Clip;
}
