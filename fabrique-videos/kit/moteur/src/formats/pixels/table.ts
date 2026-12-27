/* table.ts : la table de « Devine l'image en pixels », vue d'en haut. La caméra est fixe, la même que celle de l'atelier
   (fabrique-videos/atelier3d/carres.py), qui a photographié les tables, les couteaux et la lumière au bord d'un carré. */

/** x vers la droite, y vers le haut, z vers nous ; le pavé fait COTE de côté et HAUT de haut, posé au milieu de la table */
export const DIST = 12, PXU = 275, ZO = .3, HAUT = .42, COTE = 3.2, FIN = 128;
export const CE = Math.cos(62 * Math.PI / 180), SE = Math.sin(62 * Math.PI / 180), PD = PXU * DIST;
export const borne = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), doux = (x: number) => { const t = borne(x); return t * t * (3 - 2 * t); }, mele = (a: number, b: number, k: number) => a + (b - a) * k;

/** un point de la table -> sa place dans la vidéo, et combien de points y fait une unité */
export const projeter = (x: number, y: number, z: number): [number, number, number] => { const Z = z - ZO, Q = y - HAUT, k = PD / (DIST - Z * CE - Q * SE); return [540 + x * k, 960 + (Z * SE - Q * CE) * k, k]; };
/** la ligne Y de la vidéo, sur le plan à la hauteur y : sa profondeur z, et combien de points y fait une unité */
export const ligne = (Y: number, y = HAUT): [number, number] => { const b = (Y - 960) / PD, Q = y - HAUT, Z = (b * (DIST - Q * SE) + Q * CE) / (SE + b * CE); return [Z + ZO, PD / (DIST - Z * CE - Q * SE)]; };

/* ---------- les coups de couteau (mêmes valeurs que outils/physique/pixels.py, qui calcule le son) ---------- */
/** la lame glisse jusqu'à sa bande, descend, traverse le pavé (TRAVERSE de son coup, le temps du son qui tranche), touche la table à CONTACT, puis remonte */
export const GLISSE = .3, CONTACT = .65, TRAVERSE = .2;
export type Etape = {nx: number; nz: number; coupes: number; pixels: number; t: number; d?: number; axe?: 'x' | 'z'; cut?: number};
export const contact = (e: Etape) => e.t + (e.d || 0) * CONTACT;
/** combien de coups sont finis à l'instant t */
export const faits = (E: Etape[], t: number) => { let a = 0, b = E.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (t >= contact(E[m])) a = m; else b = m - 1; } return a; };
/** la place d'une coupe, en unités depuis le milieu */
export const place = (cut: number) => (cut / FIN - .5) * COTE;
/** les bords des bandes après i coups, en 128es : les colonnes de gauche à droite, les lignes du haut vers le bas */
export const bords = (E: Etape[], i: number) => { const x = [0, FIN], z = [0, FIN]; for (let k = 1; k <= i; k++) (E[k].axe === 'x' ? x : z).push(E[k].cut!); const tri = (a: number, b: number) => a - b; return {x: x.sort(tri), z: z.sort(tri)}; };

/* ---------- les couleurs ---------- */
/** les sommes de la photo en 128 × 128 : la couleur moyenne de n'importe quel rectangle en quatre lectures */
export const sommes = (o: Uint8Array) => { const W = FIN + 1, s = new Float64Array(W * W * 3); for (let z = 0; z < FIN; z++) for (let x = 0; x < FIN; x++) for (let c = 0; c < 3; c++) { const i = ((z + 1) * W + x + 1) * 3 + c; s[i] = o[(z * FIN + x) * 3 + c] + s[(z * W + x + 1) * 3 + c] + s[((z + 1) * W + x) * 3 + c] - s[(z * W + x) * 3 + c]; } return s; };
export const moyenne = (s: Float64Array, x0: number, x1: number, z0: number, z1: number, c: number) => { const W = FIN + 1; return (s[(z1 * W + x1) * 3 + c] - s[(z0 * W + x1) * 3 + c] - s[(z1 * W + x0) * 3 + c] + s[(z0 * W + x0) * 3 + c]) / ((x1 - x0) * (z1 - z0)); };
/** un hasard qui ne dépend que de la place du carré : il garde sa nuance tant qu'on ne le coupe pas */
export const auHasard = (x: number, z: number, g = 0) => { let h = Math.imul(x + 1, 374761393) ^ Math.imul(z + 1, 668265263) ^ Math.imul(g + 1, 974711); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
