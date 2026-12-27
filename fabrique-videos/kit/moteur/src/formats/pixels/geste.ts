/* geste.ts : ce qui se passe à l'instant t pendant la découpe : combien de coups, de combien le pavé s'ouvre, la vague qui le traverse, où est la lame. */
import type {Geste} from './carres';
import {entree, ombreDe, poseA, type Pose} from './lame';
import {bords, borne, contact, COTE, doux, faits, FIN, place, type Etape} from './table';

/** combien de lames sont déjà entrées dans le pavé (le dessin suit la lame, le compteur attend qu'elle touche la table) */
export const entres = (E: Etape[], t: number) => { let a = 0, b = E.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (t >= entree(E[m])) a = m; else b = m - 1; } return a; };
export type Instant = {i: number; k: number; coupes: number; pixels: number; G: Geste; pose: Pose | null; dy: number};
export const instant = (E: Etape[], t: number): Instant => {
  const i = entres(E, t), e = E[i], c = faits(E, t), pose = E.length > 1 ? poseA(E, t) : null, ombre = pose ? ombreDe(pose) : null; if (!i) return {i, k: 1, coupes: 0, pixels: 1, G: {axe: 'x', c: 0, o: 0, houle: 0, dt: 0, ombre}, pose, dy: 0};
  const b = bords(E, i)[e.axe!], j = b.indexOf(e.cut!), w = Math.min(b[j] - b[j - 1], b[j + 1] - b[j]) / FIN * COTE, dure = contact(e) - entree(e), u = t - entree(e), max = Math.min(.055, w * .2), o = u < dure ? max * (1 - (1 - u / dure) ** 2) : max * Math.exp(-(u - dure) / .075), d = e.d || .3, dt = u - dure, fort = borne((d - .05) / .5);
  // chaque coup fait un peu sauter la table : fort au début, puis de moins en moins
  const dy = dt >= 0 && dt < .25 ? Math.round((1 + 6 * fort) * Math.exp(-dt / .045) * Math.cos(dt * 60)) : 0;
  return {i, k: doux(u / (dure + .05)), coupes: E[c].coupes, pixels: E[c].pixels, G: {axe: e.axe!, c: place(e.cut!), o: o > .0012 ? o : 0, houle: dt > 0 ? .05 * fort : 0, dt: Math.max(0, dt), ombre}, pose, dy};
};
