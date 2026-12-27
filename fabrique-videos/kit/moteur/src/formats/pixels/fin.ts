/* fin.ts : la réponse. Les carrés sautent et se retournent en vague, du milieu vers les coins, et montrent la photo nette ; quelques-uns s'envolent et
   retombent sur la table. Et les miettes que chaque coup de couteau fait tomber à côté du pavé. Tout ne dépend que de l'instant. */
import {peindrePave, ZONE} from './carres';
import type {Matiere} from './lumiere';
import {auHasard, bords, borne, CE, contact, COTE, FIN, HAUT, ligne, mele, moyenne, place, projeter, type Etape} from './table';

/** la vague part de `revele` - AVANCE, met VAGUE à toucher les coins, et chaque carré met TOUR à se retourner */
export const AVANCE = .12, VAGUE = .55, TOUR = .40, FINI = VAGUE + TOUR;
export type Fin = {A: Uint32Array; B: Uint32Array; xa: Int16Array; ya: Int16Array; ou: Float32Array; bas: number};
const DEMI = COTE / 2, L = ZONE.l;
/** la photo (1024 × 1024) posée sur le pavé, dans la lumière de la table */
export const preparerFin = (E: Etape[], couleurs: Uint32Array, photo: Uint32Array, cote: number, m: Matiere): Fin => {
  const n = L * ZONE.h, der = bords(E, E.length - 1), repos = {axe: 'x' as const, c: 0, o: 0, houle: 0, dt: 0}, A = new Uint32Array(n), W = new Uint32Array(n), N = new Uint32Array(n), B = new Uint32Array(n), un = {bx: [0, FIN], bz: [0, FIN]};
  peindrePave(A, m, {bx: der.x, bz: der.z, C: couleurs}, repos); peindrePave(W, m, {...un, C: new Uint32Array([0xC8C8C8])}, repos); peindrePave(N, m, {...un, C: new Uint32Array([0])}, repos);
  const Yd = projeter(0, HAUT, DEMI)[1], lire = (x: number, y: number, c: number) => { const X = borne(x, 0, cote - 1.001), Y = borne(y, 0, cote - 1.001), i = X | 0, j = Y | 0, u = X - i, v = Y - j, s = c * 8, p = j * cote + i; return ((photo[p] >>> s & 255) * (1 - u) + (photo[p + 1] >>> s & 255) * u) * (1 - v) + ((photo[p + cote] >>> s & 255) * (1 - u) + (photo[p + cote + 1] >>> s & 255) * u) * v; };
  for (let y = 0; y < ZONE.h; y++) for (let x = 0; x < L; x++) {
    const p = y * L + x, w = W[p]; if (!(w >>> 24)) continue; const Y = ZONE.y + y + .5, devant = Y > Yd, [z, k] = ligne(Math.min(Y, Yd)); let o = w & 0xFF000000; const u = ((ZONE.x + x + .5 - 540) / k + DEMI) / COTE * cote - .5, v = (z + DEMI) / COTE * cote - .5, pas = cote / COTE / k / 4;
    for (let c = 0; c < 3; c++) { const a = devant ? (lire(u, cote * .955, c) + lire(u, cote * .985, c)) / 2 : (lire(u - pas, v - pas * 1.13, c) + lire(u + pas, v - pas * 1.13, c) + lire(u - pas, v + pas * 1.13, c) + lire(u + pas, v + pas * 1.13, c)) / 4, e = N[p] >>> c * 8 & 255, q = a * ((w >>> c * 8 & 255) - e) / 200 + e; o |= Math.min(255, Math.max(0, Math.round(q))) << c * 8; } B[p] = o >>> 0;
  }
  // chaque carré : son rectangle à l'écran, et sa distance au milieu (1 = le coin)
  const xa = new Int16Array(FIN * (FIN + 1)), ya = new Int16Array(FIN + 1), ou = new Float32Array(FIN * FIN); for (let r = 0; r <= FIN; r++) ya[r] = Math.round(projeter(0, HAUT, place(r))[1] - ZONE.y);
  for (let r = 0; r < FIN; r++) { const k = projeter(0, HAUT, place(r + .5))[2]; for (let c = 0; c <= FIN; c++) xa[r * (FIN + 1) + c] = Math.round(540 + place(c) * k - ZONE.x); for (let c = 0; c < FIN; c++) ou[r * FIN + c] = Math.hypot(c - 63.5, r - 63.5) / 90 + (auHasard(c, r, 5) - .5) * .05; }
  return {A, B, xa, ya, ou, bas: Math.min(ZONE.h, Math.ceil(projeter(0, 0, DEMI)[1] - ZONE.y) + 1)};
};
/** u : depuis le début de la vague */
export const peindreFin = (O: Uint32Array, F: Fin, u: number) => {
  if (u >= FINI) { O.set(F.B); return; } O.set(F.A); if (u <= 0) return; const {A, B, xa, ya, ou} = F, vol: number[] = [];
  for (let r = 0; r < FIN; r++) for (let c = 0; c < FIN; c++) {
    const a = (u - ou[r * FIN + c] * VAGUE) / TOUR; if (a <= 0) continue; const i = r * (FIN + 1) + c, x0 = xa[i], x1 = xa[i + 1], y0 = ya[r], y1 = r === FIN - 1 && a > .5 ? F.bas : ya[r + 1];
    if (a >= 1) for (let y = y0; y < y1; y++) { const l = y * L; for (let x = x0; x < x1; x++) O[l + x] = B[l + x]; }
    else { for (let y = y0; y < y1; y++) { const l = y * L; for (let x = x0; x < x1; x++) { const p = B[l + x]; O[l + x] = y < ya[r + 1] ? (p >>> 2 & 0x3F3F3F) | 0xFF000000 : p; } } vol.push(r, c); }
  }
  // ceux qui sont en l'air, de l'arrière vers l'avant
  for (let q = 0; q < vol.length; q += 2) {
    const r = vol[q], c = vol[q + 1], a = (u - ou[r * FIN + c] * VAGUE) / TOUR, e = a < .5 ? 2 * a * a : 1 - 2 * (1 - a) ** 2, w = Math.PI * e, co = Math.cos(w), si = Math.sin(w), i = r * (FIN + 1) + c, x0 = xa[i], x1 = xa[i + 1], y0 = ya[r], h = ya[r + 1] - y0, H = Math.max(1, Math.round((h + 1.6 * si) * Math.abs(co))), T = co > 0 ? A : B, f = Math.round(256 * (co > 0 ? 1 - .34 * si : 1 + .20 * si)), y = Math.round((y0 + ya[r + 1]) / 2 - si * (22 + 26 * auHasard(c, r, 9)) - H / 2);
    for (let j = 0; j < H; j++) { const Y = y + j; if (Y < 0) continue; const l = Y * L, s = (y0 + Math.min(h - 1, (j + .5) / H * h | 0)) * L; for (let x = x0; x < x1; x++) { const p = T[s + x]; let R = (p & 255) * f >> 8, V = (p >>> 8 & 255) * f >> 8, b = (p >>> 16 & 255) * f >> 8; if (R > 255) R = 255; if (V > 255) V = 255; if (b > 255) b = 255; O[l + x] = 0xFF000000 | b << 16 | V << 8 | R; } }
  }
};

/* ---------- les miettes, et les carrés qui s'envolent ---------- */
/** elle part de `de` à l'instant t0, retombe en `a` après T, en montant de h ; puis elle reste là */
export type Miette = {t0: number; T: number; de: [number, number, number]; a: [number, number]; h: number; taille: number; tour: [number, number]; c: [number, number, number]};
export const lesMiettes = (E: Etape[], som: Float64Array, revele: number): Miette[] => {
  const M: Miette[] = [], couleur = (x: number, z: number): [number, number, number] => { const i = Math.round(borne((x / COTE + .5) * FIN - 4, 0, FIN - 8)), j = Math.round(borne((z / COTE + .5) * FIN - 4, 0, FIN - 8)); return [0, 1, 2].map((q) => Math.round(moyenne(som, i, i + 8, j, j + 8, q))) as [number, number, number]; };
  for (let k = 1; k < E.length; k++) {
    const e = E[k], v = place(e.cut!), n = k < 7 ? 8 : k < 15 ? 5 : k < 63 ? 3 : 1, q = k < 15 ? .056 : k < 63 ? .042 : .030; for (let i = 0; i < n; i++) {
      const g = (s: number) => auHasard(k, i, s), devant = e.axe === 'x' || g(1) < .35, sens = g(2) < .5 ? -1 : 1, x = e.axe === 'x' ? v : devant ? (g(3) - .5) * 2.6 : sens * DEMI, z = e.axe === 'x' ? DEMI : devant ? DEMI : v;     // une colonne laisse tomber ses miettes devant, une ligne sur les côtés
      M.push({t0: contact(e), T: .24 + .22 * g(4), de: [x, HAUT, z], a: devant ? [borne(x + (g(5) - .5) * 1.5, -1.9, 1.9), 1.84 + 1.5 * g(6) ** 1.7] : [sens * (1.72 + .22 * g(5)), borne(z + (g(6) - .5) * .7, -1.6, 1.7)], h: .16 + .30 * g(7), taille: q * (.7 + .7 * g(8)), tour: [g(9) * 6.3, (g(10) - .5) * 14], c: couleur(e.axe === 'x' ? v : sens * 1.5, e.axe === 'x' ? 1.4 : v)});
    }
  }
  for (let i = 0; i < 95; i++) {     // à la fin, quelques carrés s'envolent avec la vague
    const g = (s: number) => auHasard(i, 777, s), w = g(1) * 6.283, d = 1.5 * Math.sqrt(g(2)), x = d * Math.cos(w), z = d * Math.sin(w), devant = g(3) < .72, sens = x < 0 ? -1 : 1; M.push({t0: revele - AVANCE + VAGUE * Math.hypot(x, z) / 2.26 + .06, T: .55 + .35 * g(4), de: [x, HAUT, z], a: devant ? [(g(5) - .5) * 3.7, 1.86 + 1.6 * g(6)] : [sens * (1.74 + .3 * g(5)), (g(6) - .5) * 3.0], h: .7 + 1.2 * g(7), taille: .075 + .045 * g(8), tour: [g(9) * 6.3, (g(10) - .5) * 20], c: couleur(x, z)});
  }
  return M;
};
/** g est au repère de la vidéo. Au repos, chaque miette est un petit carré avec son ombre ; en l'air, elle tourne sur elle-même */
export const peindreMiettes = (g: CanvasRenderingContext2D, M: Miette[], t: number, brille: boolean) => {
  for (const m of M) {
    if (t < m.t0) continue; const k = Math.min(1, (t - m.t0) / m.T), x = mele(m.de[0], m.a[0], k), z = mele(m.de[2], m.a[1], k), y = mele(m.de[1], 0, k * k) + 4 * m.h * k * (1 - k), w = m.tour[0] + m.tour[1] * k, [X, Y, e] = projeter(x, y + m.taille * .5, z), c = m.taille * e, vole = k < 1, pli = vole ? .35 + .65 * Math.abs(Math.cos(w * 1.7)) : 1; if (Y > 1960) continue;
    const [ox, oy] = projeter(x + .76 * y, 0, z + .70 * y); if (x + .76 * y < -DEMI || x + .76 * y > DEMI || z + .70 * y > DEMI) { g.fillStyle = `rgba(30,14,16,${(vole ? .16 : .34).toFixed(2)})`; g.beginPath(); g.ellipse(ox + c * .22, oy + c * .24, c * .72, c * .52, .5, 0, 7); g.fill(); }
    g.save(); g.translate(X, Y); g.rotate(w); const f = (q: number) => `rgb(${m.c.map((v) => Math.min(255, Math.round(v * q + (q > 1 ? 10 : 0)))).join(',')})`, h = c * .30; g.scale(1, pli * .9); g.fillStyle = f(.52); g.beginPath(); g.roundRect(-c / 2 + h * Math.sin(w) * .8, -c / 2 + h * Math.cos(w) * .8, c, c, c * .2); g.fill(); g.fillStyle = f(1.10); g.beginPath(); g.roundRect(-c / 2, -c / 2, c, c, c * .2); g.fill(); if (brille && c > 11) { g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.roundRect(-c * .34, -c * .34, c * .16, c * .5, c * .08); g.fill(); } g.restore();
  }
};
