/**
 * SA MARQUE, PRÊTE À ÊTRE IMPRIMÉE (23 décembre 2026) : son logo (en contours quand le Studio en a une version fidèle, sinon en image), ses
 * couleurs avec le rôle que chacune tient sur le papier, ses deux polices. Rien n'est choisi à sa place : tout est lu dans sa marque.
 * Sur un fond sombre, le logo est toujours clair (règle du propriétaire) ; sur une couleur où une partie se perdrait, cette partie change.
 */
import sharp from "sharp";
// @ts-expect-error — module sans types
import ImageTracer from "imagetracerjs";
import type { Font } from "opentype.js";
import { contrast, hexToRgb, hsl, luminance, mix, onColor, rgbToHex } from "../color";
import { all, one } from "../db";
import { assetData, getAsset, type Asset } from "../library";
import { faithfulSvg } from "../logo-v2/artwork";
import type { Project } from "../projects";
import { fontFace } from "../syna-agent/identities";
import { avecLesPolicesDeLaMarque } from "../syna-agent/polices-du-projet";
import { FONT_FILES } from "../theme/render";
import { boiteDe, boucles, dedans, deplacer, ligneEnTraces, lireSvg, police, type Boite, type Calage, type Cmd, type Page, type Photo, type Place, type Trace } from "./dessin";

export type MarqueImprimee = {
  nom: string;
  /** `papier` et `encre` : le clair et le foncé ; `forte` : la couleur des grands aplats ; `douce` : un fond calme ; `accent` : les petits signes. */
  couleurs: { papier: string; encre: string; forte: string; douce: string; accent: string };
  titre: Font; texte: Font; gras: Font;
  /** Une police de titre très grasse ou en capitales étroites se compose plus serrée. */
  logo: { trace: Trace | null; image: Photo | null; clair: Photo | null; unie: boolean };
  /** Le symbole de la marque, sinon la première lettre de son nom : il s'agrandit derrière le texte, ton sur ton. */
  signe: { c: Cmd[]; boite: Boite; pair: boolean };
};

const HEX = /^#[0-9a-f]{6}$/i;
const fichierDe = (poignee: string | undefined, secours: string): string => { try { return (poignee && fontFace(poignee)?.file) || secours; } catch { return secours; } };
/** La même police, plus grasse : pour un numéro de téléphone ou un prix. */
function grasse(poignee: string | undefined, secours: string): string {
  const f = Object.values(FONT_FILES).find((x) => x.family === (poignee ? fontFace(poignee)?.family : null));
  const g = f && Object.keys(f.files).map(Number).sort((a, b) => Math.abs(a - 650) - Math.abs(b - 650))[0];
  return f && g ? f.files[g] : secours;
}

const dernier = (pid: string, ...roles: string[]): Asset | undefined => all<Asset>(`SELECT * FROM assets WHERE project_id=? AND role IN (${roles.map(() => "?").join(",")}) AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1`, pid, ...roles)[0];
async function enPhoto(a: Asset | undefined): Promise<Photo | null> {
  if (!a) return null;
  try {
    const png = await sharp(assetData(a), { density: 300 }).ensureAlpha().trim({ threshold: 4 }).png().toBuffer({ resolveWithObject: true });
    return { octets: png.data, l: png.info.width, h: png.info.height };
  } catch { return null; }
}
const enTrace = (a: Asset | undefined): Trace | null => { try { return a ? lireSvg(assetData(a).toString("utf8")) : null; } catch { return null; } };

/** Les pixels pleins d'une image, en petit : sa couleur moyenne, si elle est d'une seule couleur, et si elle a un fond. */
async function regarder(p: Photo) {
  const { data, info } = await sharp(p.octets).resize(160, 160, { fit: "inside" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const pleins: number[][] = [];
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 200) pleins.push([data[i], data[i + 1], data[i + 2]]);
  const m = [0, 1, 2].map((k) => pleins.reduce((s, c) => s + c[k], 0) / Math.max(1, pleins.length)), loin = pleins.filter((c) => Math.hypot(c[0] - m[0], c[1] - m[1], c[2] - m[2]) > 60).length;
  return { pleins, moyenne: rgbToHex([m[0], m[1], m[2]]), unie: loin < pleins.length * 0.04, detoure: pleins.length < info.width * info.height * 0.97 };
}

/** Relue seulement quand sa marque ou un de ses logos a changé : un tracé se calcule une fois. */
const lues = new Map<string, { cle: string; m: Promise<MarqueImprimee> }>();
export function marqueImprimee(p: Project): Promise<MarqueImprimee> {
  const b = p.brand, cle = JSON.stringify([b?.name ?? p.name, b?.palette, b?.fonts, b?.logo?.assetId, b?.logo?.markAssetId, one("SELECT COUNT(*) n, MAX(created_at) d FROM assets WHERE project_id=? AND role LIKE 'logo%' AND deleted_at IS NULL", p.id)]), deja = lues.get(p.id);
  if (deja?.cle === cle) return deja.m;
  if (lues.size > 60) lues.clear();
  const m = lireLaMarque(p);
  lues.set(p.id, { cle, m });
  m.catch(() => lues.delete(p.id));
  return m;
}
async function lireLaMarque(p0: Project): Promise<MarqueImprimee> {
  const p = avecLesPolicesDeLaMarque(p0), b = p.brand, lue = (c: string | undefined, sinon: string) => (c && HEX.test(c) ? c.toUpperCase() : sinon);
  const pal = b?.palette, clairs = [lue(pal?.light, "#FFFFFF"), lue(pal?.dark, "#1B1B1F")].sort((x, y) => luminance(y) - luminance(x));
  const papier = luminance(clairs[0]) > 0.72 ? clairs[0] : "#FFFFFF", encre = luminance(clairs[1]) < 0.16 ? clairs[1] : "#1B1B1F", primaire = lue(pal?.primary, encre), second = lue(pal?.secondary, papier), a = lue(pal?.accent, primaire);
  // Un aplat trop pâle ne porte pas une affiche : la couleur foncée de la marque le remplace.
  const forte = luminance(primaire) < 0.62 || hsl(primaire)[1] > 0.55 ? primaire : encre, douce = luminance(second) > 0.62 && second !== papier ? second : mix(papier, forte, 0.09);
  const nom = b?.name?.trim() || p.name;

  const principal = b?.logo?.assetId ? getAsset(b.logo.assetId) : undefined, logo = principal && !principal.deleted_at ? principal : dernier(p.id, "logo");
  const image = logo?.mime === "image/svg+xml" ? null : await enPhoto(logo), vu = image && (await regarder(image));
  // Un logo fourni en image est tracé quand ses couleurs sont franches et que le tracé lui est fidèle : il s'agrandit alors sans perte.
  const fidele = async () => { const f = image && (await faithfulSvg(image.octets).catch(() => null)); return f?.ok ? lireSvg(f.svg) : null; };
  const trace = enTrace(logo?.mime === "image/svg+xml" ? logo : logo ? all<Asset>("SELECT * FROM assets WHERE project_id=? AND role='logo-svg' AND source_asset_id=? AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1", p.id, logo.id)[0] : undefined) ?? (await fidele());
  if (trace && vu) recolorer(trace, vu.pleins);
  const symbole = b?.logo?.markAssetId ? getAsset(b.logo.markAssetId) : dernier(p.id, "logo-mark"), marque = symbole && !symbole.deleted_at ? await silhouette(await enPhoto(symbole)) : null;
  const titre = police(fichierDe(b?.fonts?.heading, "Montserrat-700.ttf")), texte = police(fichierDe(b?.fonts?.body, "DMSans-400.ttf"));
  const lettre = ligneEnTraces((nom.match(/[\p{L}\d]/u)?.[0] ?? "•").toLocaleUpperCase("fr-FR"), { police: titre, taille: 300, couleur: encre }).c;
  const c = marque ?? lettre;
  return {
    nom, couleurs: { papier, encre, forte, douce, accent: a }, titre, texte, gras: police(grasse(b?.fonts?.body, "DMSans-700.ttf")),
    logo: { trace, image, clair: vu?.detoure ? await enPhoto(dernier(p.id, "logo-light")) : null, unie: vu?.unie ?? false },
    signe: { c, boite: boiteDe(c), pair: !!marque },
  };
}

/** La forme du symbole, en un seul tracé : assez pour l'agrandir ton sur ton. null : il a un fond, ou rien ne s'y découpe. */
async function silhouette(p: Photo | null): Promise<Cmd[] | null> {
  if (!p || !(await regarder(p)).detoure) return null;
  const { data, info } = await sharp(p.octets).ensureAlpha().resize(600, 600, { fit: "inside", withoutEnlargement: true }).extend({ top: 4, bottom: 4, left: 4, right: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } }).raw().toBuffer({ resolveWithObject: true });
  const m = new Uint8ClampedArray(data.length);
  for (let i = 0; i < data.length; i += 4) { const v = data[i + 3] >= 128 ? 0 : 255; m[i] = m[i + 1] = m[i + 2] = v; m[i + 3] = 255; }
  const svg: string = ImageTracer.imagedataToSVG({ width: info.width, height: info.height, data: m }, { numberofcolors: 2, colorsampling: 0, pal: [{ r: 0, g: 0, b: 0, a: 255 }, { r: 255, g: 255, b: 255, a: 255 }], ltres: 0.6, qtres: 0.6, pathomit: 12, roundcoords: 1, blurradius: 0, viewbox: true, desc: false });
  const d = [...svg.matchAll(/<path fill="rgb\(0,0,0\)"[^>]*\sd="([^"]+)"/g)].map((x) => x[1]).join(" "), t = d && lireSvg(`<path fill="#000000" d="${d}"/>`);
  return t && t.boite.l > 0 ? t.formes[0].c : null;
}

/** Le tracé arrondit ses couleurs : chacune reprend la vraie, mesurée sur le logo. */
function recolorer(t: Trace, pleins: number[][]) {
  const couleurs = [...new Set(t.formes.map((f) => f.couleur))], sommes = new Map(couleurs.map((c) => [c, [0, 0, 0, 0]])), rvb = couleurs.map((c) => [c, hexToRgb(c)] as const);
  for (const q of pleins) {
    let proche = "", ecart = 60;
    for (const [c, v] of rvb) { const d = Math.hypot(q[0] - v[0], q[1] - v[1], q[2] - v[2]); if (d < ecart) { ecart = d; proche = c; } }
    const s = sommes.get(proche);
    if (s) { s[0] += q[0]; s[1] += q[1]; s[2] += q[2]; s[3]++; }
  }
  for (const f of t.formes) { const s = sommes.get(f.couleur)!; if (s[3]) f.couleur = rgbToHex([s[0] / s[3], s[1] / s[3], s[2] / s[3]]); }
}

/** L'encre qui se lit sur ce fond : le clair ou le foncé de la marque, sinon le blanc ou le noir. */
export function encreSur(m: Pick<MarqueImprimee, "couleurs">, fond: string): string {
  const { papier, encre } = m.couleurs, l = [papier, encre].sort((a, b) => contrast(b, fond) - contrast(a, fond))[0];
  return contrast(l, fond) >= 4.5 ? l : onColor(fond, "#111111");
}
/** La couleur d'accent si elle se voit sur ce fond, sinon l'encre. */
export const accentSur = (m: Pick<MarqueImprimee, "couleurs">, fond: string, mini = 2.2): string => [m.couleurs.accent, m.couleurs.forte].find((c) => contrast(c, fond) >= mini) ?? encreSur(m, fond);

const caler = (b: Boite, l: number, h: number, place: Place, calage: Calage) => ({ x: b.x + (place === "gauche" ? 0 : place === "droite" ? b.l - l : (b.l - l) / 2), y: b.y + (calage === "haut" ? 0 : calage === "bas" ? b.h - h : (b.h - h) / 2) });

/** Son logo dans cette place, lisible sur ce fond ; sans logo, son nom dans sa police de titre. Rend la place prise. */
export async function poserLogo(page: Page, m: MarqueImprimee, b: Boite, fond: string, o: { place?: Place; calage?: Calage } = {}): Promise<Boite> {
  const place = o.place ?? "gauche", calage = o.calage ?? "milieu", { trace, image, clair, unie } = m.logo;
  if (trace) {
    const e = Math.min(b.l / trace.boite.l, b.h / trace.boite.h), l = trace.boite.l * e, h = trace.boite.h * e, a = caler(b, l, h, place, calage), encre = encreSur(m, fond);
    // Une petite touche pâle reste ce qu'elle est tant que le reste se lit. Une couleur qui se confond avec le fond passe à l'encre ; prise
    // dans une forme qui se lit, elle devient un trou, et le fond la dessine.
    const formes = trace.formes.map((f) => ({ ...f, ecart: contrast(f.couleur, fond), b: boucles(f.c) })), aire = (l: typeof formes) => l.reduce((s, f) => s + f.b.reduce((q, x) => q + x.aire, 0), 0);
    const lues = formes.filter((f) => f.ecart >= 1.9), tient = aire(lues) > aire(formes) * 0.5, autour = lues.flatMap((f) => f.b);
    for (const f of formes) {
      const garde = f.ecart >= 1.9 || (tient && f.ecart >= 1.22), pris = garde ? f.c : f.b.filter((x) => { const b = boiteDe(x.c); return !autour.some((y) => y.aire > x.aire * 1.6 && dedans(b.x + b.l / 2, b.y + b.h / 2, y.points)); }).flatMap((x) => x.c);
      if (pris.length) page.trace(deplacer(pris, e, a.x - trace.boite.x * e, a.y - trace.boite.y * e), garde ? f.couleur : encre, { pair: f.pair });
    }
    return { ...a, l, h };
  }
  if (image) {
    const vu = await regarder(image), lisible = contrast(vu.moyenne, fond) >= 2.4;
    const prise = lisible || !vu.detoure ? image : clair && luminance(fond) < 0.3 ? clair : unie ? await teindre(image, encreSur(m, fond)) : null;
    // Un logo de plusieurs couleurs qui se perdrait sur ce fond garde les siennes, sur une plaque claire.
    const plaque = !prise || (!vu.detoure && contrast(vu.moyenne, fond) > 1.2), bord = plaque ? Math.min(b.l, b.h) * 0.12 : 0, p = prise ?? image;
    const e = Math.min((b.l - 2 * bord) / p.l, (b.h - 2 * bord) / p.h), l = p.l * e, h = p.h * e, a = caler(b, l + 2 * bord, h + 2 * bord, place, calage);
    if (plaque) page.rect(a.x, a.y, l + 2 * bord, h + 2 * bord, "#FFFFFF", bord);
    page.ops.push({ k: "photo", photo: p, part: { x: 0, y: 0, l: 1, h: 1 }, boite: { x: a.x + bord, y: a.y + bord, l, h }, sur: plaque ? "#FFFFFF" : fond });
    return { ...a, l: l + 2 * bord, h: h + 2 * bord };
  }
  return page.bloc(m.nom, b, { police: m.titre, taille: b.h / 0.36, couleur: encreSur(m, fond), interligne: 1.05 }, { mini: 6, place, calage, lignes: 2 });
}
async function teindre(p: Photo, couleur: string): Promise<Photo> {
  const alpha = await sharp(p.octets).ensureAlpha().extractChannel(3).raw().toBuffer(), [r, g, b] = hexToRgb(couleur);
  return { ...p, octets: await sharp({ create: { width: p.l, height: p.h, channels: 3, background: { r, g, b } } }).joinChannel(alpha, { raw: { width: p.l, height: p.h, channels: 1 } }).png().toBuffer() };
}

/** Le signe de la marque en très grand, ton sur ton, coupé par le bord de sa zone : le même papier ne ressemble à celui de personne. */
export function poserSigne(page: Page, m: MarqueImprimee, zone: Boite, o: { cx: number; cy: number; hauteur: number; fond: string; force?: number }) {
  const { c, boite, pair } = m.signe, e = Math.min(o.hauteur / boite.h, (o.hauteur * 1.5) / boite.l), t = mix(o.fond, encreSur(m, o.fond), o.force ?? 0.09), f = page.o.fondPerdu;
  const g = zone.x <= 0.01 ? f : 0, h = zone.y <= 0.01 ? f : 0, d = zone.x + zone.l >= page.l - 0.01 ? f : 0, b = zone.y + zone.h >= page.h - 0.01 ? f : 0;
  const coupe: Cmd[] = [["M", zone.x - g, zone.y - h], ["L", zone.x + zone.l + d, zone.y - h], ["L", zone.x + zone.l + d, zone.y + zone.h + b], ["L", zone.x - g, zone.y + zone.h + b], ["Z"]];
  page.trace(deplacer(c, e, o.cx - (boite.x + boite.l / 2) * e, o.cy - (boite.y + boite.h / 2) * e), t, { pair, coupe });
}
