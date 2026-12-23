import type { Point } from "@/lib/ciel/forme";

type Zone = { x: number; y: number; w: number; h: number };
export const zoneAutour = (p: Point, r: number): Zone => ({ x: p.x - r, y: p.y - r, w: r * 2, h: r * 2 });

/** La place du nom du projet, écrit sous le cœur : sa vraie largeur (avant, 90 points pour tous : « Maison & Horizon » cachait l'état d'une étoile). */
export const zoneDuNom = (coeur: Point, rayon: number, w: number, h: number): Zone => ({ x: coeur.x - Math.max(w, 90) / 2, y: coeur.y + rayon, w: Math.max(w, 90), h: Math.max(h + 18, 42) });

/** Place un nom près de son étoile, sans masquer les points de la carte. Toutes les mesures sont en pixels. */
export function placerNom(p: Point, centre: Point, w: number, h: number, largeur: number, hauteur: number, obstacles: Zone[]) {
  const etroit = largeur < 720;
  const dx = p.x - centre.x, dy = p.y - centre.y;
  const horizontal = Math.abs(dx) > Math.hypot(dx, dy) * (etroit ? 0.6 : 0.3);
  const cote = dx >= 0 ? "droite" : "gauche", vertical = dy >= 0 ? "dessous" : "dessus";
  const directions = [horizontal ? cote : vertical, horizontal ? vertical : cote,
    dy >= 0 ? "dessus" : "dessous", dx >= 0 ? "gauche" : "droite"];
  const ecart = etroit ? 13 : 18;
  let meilleur = { x: p.x, y: p.y, w, h, cote: directions[0] }, min = Infinity;
  for (let i = 0; i < directions.length; i++) {
    const dir = directions[i];
    const x0 = dir === "droite" ? p.x + ecart : dir === "gauche" ? p.x - ecart - w : p.x - w / 2;
    const y0 = dir === "dessus" ? p.y - ecart - h : dir === "dessous" ? p.y + ecart : p.y - h / 2;
    const x = Math.max(6, Math.min(largeur - w - 6, x0));
    // À fort zoom, un nom hors champ reste avec son étoile.
    if (p.x < 0 || p.x > largeur || p.y < 0 || p.y > hauteur) return { x: x0, y: y0, w, h, cote: dir };
    const bas = hauteur - (etroit ? 94 : 120) - h;
    const limite = (y: number) => Math.max(54, Math.min(bas, y));
    const voisins = obstacles.filter((a) => x < a.x + a.w + 3 && a.x < x + w + 3);
    const essais = [limite(y0)];
    for (const a of voisins) essais.push(limite(a.y - h - 4), limite(a.y + a.h + 4));
    for (const y of essais) {
      const distance = Math.abs(y - y0) + Math.abs(x - x0) + i * 10;
      if (distance >= min) continue;
      let cout = distance;
      for (const a of voisins) {
        if (y < a.y + a.h + 3 && a.y < y + h + 3) cout += 1000;
      }
      if (cout < min) {
        meilleur = { x, y, w, h, cote: dir };
        min = cout;
        if (!cout) return meilleur;
      }
    }
  }
  return meilleur;
}

/** Du centre d'une étoile au bord de son nom, comme ciel.css le pose : à côté, puis au-dessus ou en dessous. Un essai compare les deux. */
export const ecartsDuNom = (etroit: boolean) => (etroit ? { cote: 8, haut: 8 } : { cote: 18, haut: 16 });
export type Boite = { x0: number; x1: number; y: number; h: number; /** Le titre du ciel, le nom du projet : ils gardent leur place. */ fixe?: boolean };
/** Deux noms ne se recouvrent jamais : celui du dessous descend un peu. Rend la descente de chacun, dans l'ordre reçu. */
export function descentes(boites: readonly Boite[]): number[] {
  const l = boites.map((b, i) => ({ ...b, i, y0: b.y })).sort((a, b) => Number(!!b.fixe) - Number(!!a.fixe) || a.y - b.y);
  for (let passe = 0; passe < 4; passe++) for (let i = 0; i < l.length; i++) if (!l[i].fixe) for (let j = 0; j < i; j++) {
    const A = l[j], B = l[i];
    if (A.x0 < B.x1 + 6 && B.x0 < A.x1 + 6 && B.y < A.y + A.h + 3 && B.y + B.h > A.y - 3) B.y = A.y + A.h + 3;
  }
  const out = boites.map(() => 0);
  for (const b of l) out[b.i] = b.y - b.y0;
  return out;
}
