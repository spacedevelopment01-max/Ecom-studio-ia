/**
 * Formats et cadrage (Image V2). Le format est choisi dès le brief : recherche dans la bonne orientation, génération
 * au bon rapport. Le recadrage n'est qu'un ajustement : il suit la zone la plus importante de l'image (attention) et
 * il est REFUSÉ quand il couperait trop (une image carrée ne devient pas une bannière 4:1).
 */
import sharp from "sharp";
import type { AspectId, FormatSpec, Support, VisualKind } from "./types";

export const FORMATS: Record<AspectId, FormatSpec> = {
  "1:1": { aspect: "1:1", width: 1080, height: 1080, label: "carré", textZone: "none" },
  "4:5": { aspect: "4:5", width: 1080, height: 1350, label: "portrait 4:5", textZone: "bottom" },
  "2:3": { aspect: "2:3", width: 1080, height: 1620, label: "portrait 2:3", textZone: "top" },
  "3:2": { aspect: "3:2", width: 1620, height: 1080, label: "paysage 3:2", textZone: "left" },
  "9:16": { aspect: "9:16", width: 1080, height: 1920, label: "vertical 9:16", textZone: "top" },
  "16:9": { aspect: "16:9", width: 1920, height: 1080, label: "paysage 16:9", textZone: "left" },
  "1.91:1": { aspect: "1.91:1", width: 1200, height: 628, label: "paysage 1,91:1", textZone: "left" },
  "3:1": { aspect: "3:1", width: 2400, height: 800, label: "bannière 3:1", textZone: "left" },
  "4:1": { aspect: "4:1", width: 2400, height: 600, label: "bannière large 4:1", textZone: "left" },
};

/** Format personnalisé (largeur × hauteur) ramené au rapport connu le plus proche. */
export function nearestAspect(w: number, h: number): AspectId {
  const r = w / h;
  return (Object.values(FORMATS) as FormatSpec[]).reduce((best, f) => (Math.abs(Math.log(f.width / f.height / r)) < Math.abs(Math.log(FORMATS[best].width / FORMATS[best].height / r)) ? f.aspect : best), "1:1" as AspectId);
}

/** Format par défaut d'un support et d'une intention (le module peut toujours le préciser). */
export function defaultAspect(support: Support, kind: VisualKind): AspectId {
  if (kind === "banner" || support === "banner") return "3:1";
  if (support === "social") return kind === "social_image" ? "4:5" : "1:1";
  if (support === "ad") return "4:5";
  if (support === "video") return "9:16";
  if (support === "product_page" || kind === "packshot") return "1:1";
  if (support === "service_page") return "4:5";
  if (support === "blog") return "16:9";
  return "16:9";
}

export const orientationOf = (a: AspectId): "landscape" | "portrait" | "square" => {
  const f = FORMATS[a];
  return f.width > f.height * 1.1 ? "landscape" : f.height > f.width * 1.1 ? "portrait" : "square";
};

/** Rapport demandé à la génération (le même que le format voulu, sauf les bandeaux) : le cadrage est pensé avant de générer. */
export function generationAspect(a: AspectId): "1:1" | "4:5" | "2:3" | "3:2" | "9:16" | "16:9" {
  return a === "1:1" || a === "4:5" || a === "2:3" || a === "3:2" || a === "9:16" ? a : "16:9";
}

// ------------------------------------------------------------------ le vrai format d'une photo retouchée (23 décembre 2026)

/** Largeur et hauteur telles qu'on VOIT la photo : l'orientation écrite par un téléphone est appliquée (sinon un portrait passe pour un paysage). */
export async function dimensionsDroites(data: Buffer): Promise<{ w: number; h: number }> {
  const m = await sharp(data, { failOn: "none" }).metadata(), w = m.width ?? 1, h = m.height ?? 1;
  return (m.orientation ?? 1) >= 5 ? { w: h, h: w } : { w, h };
}

/**
 * LES TAILLES LIBRES D'OPENAI (règles recopiées dans docs/sina-savoir/publications-images-par-ia.md, partie 2) : côtés
 * multiples de 16, au plus 3 840 px, proportion entre 1:3 et 3:1, entre 655 360 et 8 294 400 points.
 */
export function tailleLibrePermise(taille: string): boolean {
  const [w, h] = taille.split("x").map(Number);
  return w > 0 && h > 0 && w % 16 === 0 && h % 16 === 0 && Math.max(w, h) <= 3840 && Math.max(w, h) <= 3 * Math.min(w, h) && w * h >= 655_360 && w * h <= 8_294_400;
}

/** Écart de deux proportions (0 : les mêmes). */
export const ecartDeProportion = (w: number, h: number, w2: number, h2: number) => Math.abs(Math.log(w / Math.max(1, h) / (w2 / Math.max(1, h2))));

/**
 * La taille à demander pour une photo de `w` × `h` : sa vraie proportion d'abord, puis à peu près ses points, entre un carré
 * de 1024 et la plus grande taille que le Studio demande déjà (1152 × 2048). Une retouche revient ainsi au format de la
 * photo : rien n'est coupé au retour (avant, une photo 3:4 revenait en 2:3 et le produit perdait ses bords).
 */
export function tailleLibre(w: number, h: number): string {
  const r = Math.min(3, Math.max(1 / 3, w / Math.max(1, h))), vise = Math.min(1152 * 2048, Math.max(1024 * 1024, w * h));
  let choix = { taille: "1024x1024", ecart: Infinity, points: Infinity };
  for (let l = 16; l <= 3840; l += 16) {
    const t = Math.round(l / r / 16) * 16, taille = `${l}x${t}`, points = Math.abs(Math.log((l * t) / vise));
    // Un écart de proportion de moins d'un demi pour cent est le même ; on garde alors le nombre de points le plus proche.
    const ecart = Math.round(ecartDeProportion(l, t, r, 1) * 200);
    if (!tailleLibrePermise(taille) || points > 0.16) continue;
    if (ecart < choix.ecart || (ecart === choix.ecart && points < choix.points)) choix = { taille, ecart, points };
  }
  return choix.taille;
}

/** Les rapports que comprennent les autres outils d'images (Gemini, Flux) : le plus proche de la photo, jamais recadré ensuite. */
export const RAPPORTS_COMMUNS = ["1:1", "4:5", "5:4", "3:4", "4:3", "2:3", "3:2", "9:16", "16:9"] as const;
export type RapportCommun = (typeof RAPPORTS_COMMUNS)[number];
export function rapportLePlusProche(w: number, h: number): RapportCommun {
  const e = (x: RapportCommun) => { const [a, b] = x.split(":").map(Number); return ecartDeProportion(a, b, w, h); };
  return [...RAPPORTS_COMMUNS].sort((a, b) => e(a) - e(b))[0];
}

/** Part de l'image source gardée par un recadrage au format visé (1 = rien de coupé). */
export function keptShare(w: number, h: number, a: AspectId): number {
  const target = FORMATS[a].width / FORMATS[a].height;
  const src = w / h;
  return src > target ? target / src : src / target;
}

/**
 * Recadrage refusé en dessous de cette part gardée : l'image ne convient pas à ce format. Une photo 3:2 donne une
 * bannière 3:1 (moitié gardée, zone importante suivie) ; un carré ne devient jamais une bannière (un tiers gardé).
 */
export const MIN_KEPT_SHARE = 0.5;

/** L'image convient-elle au format (résolution et recadrage raisonnable) ? Raison lisible sinon. */
export function fitsFormat(w: number, h: number, a: AspectId): { ok: boolean; reason: string | null } {
  const f = FORMATS[a];
  const kept = keptShare(w, h, a);
  if (kept < MIN_KEPT_SHARE) return { ok: false, reason: `recadrage trop fort pour ${f.label} (${Math.round(kept * 100)} % gardé)` };
  // Côté utile après recadrage : au moins 60 % de la taille de sortie (agrandir davantage dégrade l'image).
  const usefulW = w > h * (f.width / f.height) ? h * (f.width / f.height) : w;
  if (usefulW < f.width * 0.6) return { ok: false, reason: `résolution insuffisante pour ${f.label} (${Math.round(usefulW)} px utiles)` };
  return { ok: true, reason: null };
}

/** Recadre en gardant la zone la plus importante (stratégie « attention » de sharp), ou null si le format ne convient pas. */
export async function frameTo(img: Buffer, a: AspectId): Promise<Buffer | null> {
  const m = await sharp(img, { failOn: "none" }).metadata();
  if (!m.width || !m.height || !fitsFormat(m.width, m.height, a).ok) return null;
  const f = FORMATS[a];
  return sharp(img, { failOn: "none" }).rotate().resize(f.width, f.height, { fit: "cover", position: sharp.strategy.attention, withoutEnlargement: false }).jpeg({ quality: 88 }).toBuffer();
}
