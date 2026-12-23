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
import { assetData, getAsset, type Asset } from "../library";
import type { Layer } from "../ad-doc/types";
import type { Project } from "../projects";
import { frame, imageLayer, overlayText, RAPPROCHEMENT, rectLayer, textLayer, buttonLayer } from "./doc";
import { avecMentionObligatoire } from "./ops";
import { docMontage, remplitLeCadre, type DemandeMontage } from "./montage-photos";
import { motsAuCalme } from "./mots-au-calme";
import { reformatVideoDoc } from "./reformat";
import type { CameraMove, Clip, VideoAspect, VideoDocument } from "./types";

type Bande = { /** Ce qui bouge dans cette partie de l'image : plus c'est bas, plus elle est calme. */ remue: number; /** 0 (noir) à 255 (blanc). */ clair: number };
export type Regard = { haut: Bande; bas: Bande; bords: { haut: string; bas: string }; /** La part vide de la photo avant le produit, à gauche ou à droite (la plus petite des deux). */ vide: number };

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
    // Une colonne est vide quand rien ne s'y dessine : un fond doux ou une ombre, oui ; le bord d'un produit ou une matière, non.
    const l = 480, { data: c, info } = await sharp(brut).flatten({ background: "#ffffff" }).resize(l).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const dessine = (x: number) => { let n = 0; for (let y = 1; y < info.height && n < 3; y++) { const i = (y * l + x) * 3; if ([0, 1, 2].some((k) => Math.max(Math.abs(c[i + k] - c[i + k - l * 3]), Math.abs(c[i + k] - c[i + k + 3])) > 14)) n++; } return n > 2; };
    let vide = 0; while (vide < l * 0.06 && !dessine(vide) && !dessine(l - 2 - vide)) vide++;
    return { haut: bande(haut, haut + part), bas: bande(bas - part, bas), bords: { haut: rangee(0), bas: rangee(46) }, vide: vide / l };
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

type Cadre = { W: number; H: number; safe: VideoDocument["safe"]; /** La hauteur gardée pour les mots, au-dessus de la photo. */ hTexte: number; /** La part de la largeur que la photo prend au plus. */ part?: number };
/** La place d'une photo sous ses mots, aussi grande que la partie visible le permet ; `y0` : la hauteur où les mots commencent. */
function placeSousLesMots(ratio: number, { W, H, safe, hTexte, part = 1 }: Cadre) {
  const ecart = hTexte ? Math.round(H * 0.035) : 0, zone = H - safe.top - Math.round(safe.bottom * 0.55);
  const hMax = zone - hTexte - ecart, w = Math.min(W * part, hMax * ratio), h = w / ratio;
  const y0 = Math.round(safe.top + Math.max(0, zone - hTexte - ecart - h) * 0.42);
  return { y0, x: Math.round((W - w) / 2), y: y0 + hTexte + ecart, w, h };
}

/** Une caméra qui glisse agrandit l'image et la déplace : la photo reste assez petite pour que rien d'elle ne sorte de l'écran, du début à la fin. */
const PART_DE_LA_LARGEUR: Partial<Record<CameraMove, number>> = { pan_left: 0.836, pan_right: 0.836, tilt_up: 0.909 };

/** La photo entière, sur les couleurs de ses propres bords, sous ses mots. */
function poserEntiere(p: Project, a: Asset, r: Regard, o: Omit<Cadre, "part"> & { animate: "fade" | "none"; camera: CameraMove }): { y0: number; source: Clip["source"] } {
  const { W, H } = o, ratio = (a.width ?? 1) / (a.height ?? 1);
  let place = placeSousLesMots(ratio, { ...o, part: PART_DE_LA_LARGEUR[o.camera] }), ampleur = 1;
  // Une caméra qui s'approche ne mange que le vide autour du produit : elle s'approche moins quand il touche presque les bords ; quand il n'y a
  // pas de vide, la photo se pose un peu plus petite. Avant, un produit photographié de près perdait ses deux bouts à la fin du plan.
  if ((o.camera === "push_in" || o.camera === "pull_out") && place.w * (1 + RAPPROCHEMENT) > W) {
    ampleur = Math.min(1, (W / (place.w * (1 - 2 * r.vide)) - 1) / RAPPROCHEMENT);
    if (ampleur < 0.3) { place = placeSousLesMots(ratio, { ...o, part: 0.9 }); ampleur = 1; }
  }
  const { y0, x, y: yPhoto, w, h } = place, bordABord = w >= W * 0.985;
  const fond = rectLayer("bg", C("Fond", "Background"), "background", { x: 0, y: 0, w: W, h: H }, { type: "linear", angle: 90, stops: [{ offset: 0, color: r.bords.haut }, { offset: Math.min(0.98, yPhoto / H), color: r.bords.haut }, { offset: Math.min(0.99, (yPhoto + h) / H), color: r.bords.bas }, { offset: 1, color: r.bords.bas }] });
  const photo = { ...imageLayer("product", C("Photo", "Photo"), "product", { x, y: yPhoto, w: Math.round(w), h: Math.round(h) }, a.id, "cover"), radius: bordABord ? 0 : Math.round(Math.min(W, H) * 0.022) };
  // D'un bord à l'autre, la photo se fond dans son décor : aucune couture en haut ni en bas.
  const fondu = Math.round(h * 0.07), vers = (c: string, alpha: number) => `rgba(${[1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).join(",")},${alpha})`;
  const coutures = bordABord ? [
    rectLayer("fondu-haut", C("Fondu", "Fade"), "decor", { x: 0, y: yPhoto - 1, w: W, h: fondu }, { type: "linear", angle: 90, stops: [{ offset: 0, color: vers(r.bords.haut, 1) }, { offset: 1, color: vers(r.bords.haut, 0) }] }),
    rectLayer("fondu-bas", C("Fondu", "Fade"), "decor", { x: 0, y: Math.round(yPhoto + h) - fondu + 1, w: W, h: fondu }, { type: "linear", angle: 90, stops: [{ offset: 0, color: vers(r.bords.bas, 0) }, { offset: 1, color: vers(r.bords.bas, 1) }] }),
  ] : [];
  return { y0, source: { kind: "doc", doc: frame(W, H, palette(p), brandTypo(p), p.brand?.name ?? "", [fond, photo, ...coutures], r.bords.haut), animate: o.animate, camera: o.camera, ...(ampleur < 1 ? { ampleur: Math.round(ampleur * 100) / 100 } : {}) } };
}

/**
 * UN PRODUIT ENTIER, ET JAMAIS UN MOT DESSUS : pour la photo animée de la vidéo guidée, et pour l'avant et l'après. Une photo d'une autre forme
 * que l'écran est montrée entière, comme dans le montage gratuit ; un produit détouré prend la place qui reste. Les mots passent au-dessus :
 * le titre, puis à la fin la marque, sa phrase et le bouton à la place du titre. Avant (vu à l'écran le 23 décembre 2026), une photo carrée
 * perdait 44 % d'elle-même dans une vidéo verticale, et le titre, la phrase et le bouton se posaient sur le produit, illisibles.
 * Une photo de la même forme que l'écran le remplit, sauf `toujours` (un autre format : ses mots sont déjà au-dessus d'elle).
 * `garderLeTitre` : une offre reste écrite jusqu'au bout, la date et le bouton arrivent dessous.
 */
export async function photosEntieres(p: Project, doc: VideoDocument, { toujours = false, garderLeTitre = false } = {}): Promise<VideoDocument> {
  const { width: W, height: H, safe } = doc, pal = palette(p), encre = lum(pal.dark) < 110 ? pal.dark : "#1A1A1A";
  const clips = await Promise.all(doc.clips.map(async (c): Promise<Clip> => {
    const titre = c.overlays.find((l) => l.id === "ov-text" && l.kind === "text"), t = titre?.kind === "text" ? titre : null, fin = c.overlays.filter((l) => l.id.startsWith("closing-"));
    // Une seule ligne ne réserve pas la place de deux : la photo reste aussi grande que possible.
    const hTitre = !t ? 0 : t.text.length <= Math.floor(t.w / (t.font.size * 0.55)) ? Math.round(t.font.size * ((t.lineHeight ?? 1.1) + 0.3)) : Math.round(t.h);
    const yFin = Math.min(...fin.map((l) => l.y)), hFin = fin.length ? Math.round(Math.max(...fin.map((l) => l.y + l.h)) - yFin) : 0, sousLeTitre = garderLeTitre && hTitre && hFin ? hTitre + Math.round(H * 0.015) : 0, hTexte = Math.max(hTitre, sousLeTitre + hFin), cadre = { W, H, safe, hTexte };
    let pose: { y0: number; source: Clip["source"] } | null = null, fond = "";
    if (c.source.kind === "image") {
      // Plus strict que le montage gratuit (un cinquième de la photo peut y sortir de l'écran) : ici, c'est le produit qu'on vend.
      const a = getAsset(c.source.assetId), forme = ((a?.width ?? 1) / (a?.height ?? 1)) * (H / W), r = a && (toujours || Math.min(forme, 1 / forme) < 0.94) ? await regarder(a, W, H, safe) : null;
      if (a && r) { pose = poserEntiere(p, a, r, { ...cadre, animate: "none", camera: c.source.motion }); fond = r.bords.haut; }
    } else if (c.source.kind === "doc" && c.source.doc.layers.every((l) => l.id === "bg" || l.id === "product")) {
      const s = c.source, produit = s.doc.layers.find((l) => l.id === "product"), a = produit?.kind === "image" && produit.assetId ? getAsset(produit.assetId) : null;
      if (a?.width && a.height) {
        const { y0, x, y, w, h } = placeSousLesMots(a.width / a.height, { ...cadre, part: 0.74 }); fond = s.doc.background;
        // Le dégradé de la marque commence sous les mots : ils se lisent sur une seule couleur.
        const degrade = (l: Layer): Layer => (l.id === "bg" && l.kind === "shape" && l.fill && typeof l.fill === "object" && l.fill.type === "linear" ? { ...l, x: 0, y: 0, w: W, h: H, fill: { ...l.fill, stops: [{ offset: 0, color: fond }, { offset: Math.min(0.9, y / H), color: fond }, { offset: 1, color: l.fill.stops.at(-1)!.color }] } } : l);
        pose = { y0, source: { ...s, doc: { ...s.doc, layers: s.doc.layers.map((l) => (l === produit ? { ...l, x, y, w: Math.round(w), h: Math.round(h) } : degrade(l))) } } };
      }
    }
    if (!pose) return c;
    const { y0, source } = pose, clair = lum(fond) >= 140;
    const lisible = <T extends { shadow: { color: string; blur: number; x: number; y: number } | null }>(l: T) => ({ ...l, color: clair ? encre : "#FFFFFF", shadow: { ...(l.shadow ?? { blur: 12, x: 0, y: 0 }), color: clair ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.65)", y: clair ? 0 : l.shadow?.y ?? 2 } });
    // Le titre s'efface sous la couleur du fond juste avant que la marque prenne sa place.
    const voile = t && fin[0]?.anim && !sousLeTitre ? [{ ...rectLayer("fin-voile", C("Fond", "Background"), "shape", { x: 0, y: y0, w: W, h: hTexte }, fond), anim: { ...fin[0].anim, delay: Math.max(0, fin[0].anim.delay - 0.25) } }] : [];
    return {
      ...c, source,
      overlays: [
        ...c.overlays.filter((l) => !fin.includes(l)).map((l) => (l === titre && t ? { ...lisible(t), y: y0 + (sousLeTitre ? 0 : Math.round((hTexte - hTitre) / 2)), h: hTitre } : l)),
        ...voile,
        ...fin.map((l) => ({ ...(l.kind === "text" ? lisible(l) : l), y: y0 + sousLeTitre + l.y - yFin })),
      ],
    };
  }));
  return { ...doc, clips };
}

/**
 * La même vidéo dans un autre format. Une photo posée entière ou un produit détouré est reposé pour la nouvelle forme, avec ses mots au-dessus :
 * déplacés comme de simples calques, ils laissaient le fond en colonne au milieu de l'écran.
 */
export async function dansUnAutreFormat(p: Project, src: VideoDocument, aspect: VideoAspect): Promise<VideoDocument> {
  // Une offre gardée jusqu'au bout n'a pas de voile : elle le reste dans l'autre format.
  const garderLeTitre = src.clips.some((c) => ["ov-text", "closing-"].every((x) => c.overlays.some((l) => l.id.startsWith(x))) && !c.overlays.some((l) => l.id === "fin-voile"));
  const d = reformatVideoDoc({ ...src, clips: src.clips.map((c) => ({ ...c, overlays: c.overlays.filter((l) => l.id !== "fin-voile") })) }, aspect);
  const pose = await photosEntieres(p, { ...d, clips: d.clips.map((c): Clip => {
    const photo = c.source.kind === "doc" ? c.source.doc.layers.find((l) => l.id === "product" && l.kind === "image" && l.fit === "cover") : null;
    return c.source.kind === "doc" && photo?.kind === "image" && photo.assetId && c.source.doc.layers.some((l) => l.id === "bg") ? { ...c, source: { kind: "image", assetId: photo.assetId, motion: c.source.camera ?? "static", crop: null } } : c;
  }) }, { toujours: true, garderLeTitre });
  await motsAuCalme(p.id, pose);
  return pose;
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
    const { y0, source } = poserEntiere(p, a, r, { W, H, safe, hTexte: t?.h ?? 0, animate: "fade", camera: k % 2 ? "push_in" : "pull_out" });
    return { ...c, durationS: planS, source, overlays: t ? t.calques.map((l) => ({ ...l, y: y0 })) : [] };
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
