/**
 * LA GRANDE CONSTELLATION DU MOIS (référence, partie 15 ; 23 décembre 2026) : dans le ciel partagé, une étoile par client qui a
 * atteint son objectif ce mois-ci. Le serveur n'envoie qu'un nombre (ciel-commun.ts) : ni nom, ni couleur, ni projet, ni date. Ses
 * étoiles sont donc tirées du mois et de leur rang, jamais de quelqu'un ; celle d'avant ne bouge pas quand une nouvelle s'allume.
 */
import { graine, type Point } from "./forme";

/** Au-delà, les étoiles se toucheraient : on n'en dessine pas plus, et le nombre écrit reste le vrai. */
export const GRANDE_MAX = 240;
export type EtoileDuMois = Point & { /** L'étoile déjà allumée à laquelle elle se relie. */ de: number | null };

/** Les étoiles du mois : la première au milieu, chaque suivante près de celles qui brillent déjà, jamais collée à une autre. */
export function etoilesDuMois(month: string, n: number): EtoileDuMois[] {
  const r = graine(`la constellation de ${month}`), out: EtoileDuMois[] = [];
  for (let i = 0; i < Math.min(n, GRANDE_MAX); i++) {
    let choix: EtoileDuMois = { x: 0, y: 0, de: null }, meilleur = -Infinity;
    for (let k = 0; k < 20; k++) {
      const a = r() * Math.PI * 2, l = 0.7 + r() * 0.75, u = r();
      if (!i) continue;
      const o = out[Math.floor(u * i)], p = { x: o.x + Math.cos(a) * l * 1.25, y: o.y + Math.sin(a) * l * 0.85 }, d = out.map((e) => Math.hypot(e.x - p.x, e.y - p.y)), proche = Math.min(...d);
      const note = Math.min(proche, 0.8) * 2 - (proche < 0.55 ? 3 : 0) - Math.hypot(p.x / 1.35, p.y) * 0.2;
      if (note > meilleur) { meilleur = note; choix = { ...p, de: d.indexOf(proche) }; }
    }
    out.push(choix);
  }
  return out;
}

/** Dans le ciel : une constellation bien plus grande que les autres, posée en haut quand il y a la place, jamais sur un projet. */
export function poserLaGrande(o: { month: string; n: number; miens: Point[]; autres: Point[] }): { x: number; y: number; rayon: number; etoiles: EtoileDuMois[] } {
  const l = etoilesDuMois(o.month, o.n), xs = l.map((e) => e.x), ys = l.map((e) => e.y), mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
  const etendue = Math.max(0.6, ...l.map((e) => Math.hypot(e.x - mx, e.y - my))), unite = Math.min(240, 780 / etendue), rayon = etendue * unite;
  const bord = Math.max(0, ...o.miens.map((p) => Math.hypot(p.x, p.y))), libre = (p: Point) => Math.min(Math.hypot(p.x, p.y) - rayon - 420, ...o.miens.map((m) => Math.hypot(m.x - p.x, m.y - p.y) - rayon - 330), ...o.autres.map((m) => Math.hypot(m.x - p.x, m.y - p.y) - rayon - 360));
  let place: Point = { x: 0, y: -(bord + rayon + 480) }, mieux = -Infinity;
  recherche: for (let k = 0; k < 14; k++) for (const deg of [-90, -65, -115, -40, -140, -15, -165, 15, 165, 45, 135, 90]) {
    const d = rayon + 430 + bord * 0.5 + k * 230, a = (deg * Math.PI) / 180, p = { x: Math.cos(a) * d * 1.15, y: Math.sin(a) * d }, m = libre(p);
    if (m > mieux) { mieux = m; place = p; }
    if (m >= 0) break recherche;
  }
  return { ...place, rayon, etoiles: l.map((e) => ({ x: place.x + (e.x - mx) * unite, y: place.y + (e.y - my) * unite, de: e.de })) };
}

/** « de décembre », « d'août ». */
export const deCeMois = (mois: string) => (/^[aeiouyéèêâîôû]/i.test(mois) ? `d'${mois}` : `de ${mois}`);
