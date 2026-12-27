import type { Point } from "@/lib/ciel/forme";

export type Zone = { x: number; y: number; w: number; h: number; /** Un point du dessin, sans mots : faute de toute place libre, un nom s'écrit dessus plutôt que sur un autre nom. */ point?: boolean };
export const zoneAutour = (p: Point, r: number): Zone => ({ x: p.x - r, y: p.y - r, w: r * 2, h: r * 2 });

/** Le chiffre posé en haut à droite d'une petite étoile (`.ciel-sat > i`, ciel.css), avec deux points d'air autour. */
export const zoneDeLaPastille = (p: Point, w: number): Zone => ({ x: p.x + 1, y: p.y - 21, w: Math.max(w, 16) + 4, h: 20 });

/** La place du nom du projet, écrit sous le cœur : sa vraie largeur (avant, 90 points pour tous : « Maison & Horizon » cachait l'état d'une étoile). */
export const zoneDuNom = (coeur: Point, rayon: number, w: number, h: number): Zone => ({ x: coeur.x - Math.max(w, 90) / 2, y: coeur.y + rayon, w: Math.max(w, 90), h: Math.max(h + 18, 42) });

/** Un nom ancré dans le ciel (la constellation du mois, un amas) glisse vers l'intérieur quand le bord de l'écran le couperait ; son étoile sortie de l'écran, il part avec elle. */
export function dansLeCadre(x: number, demi: number, largeur: number): number {
  const marge = demi + 8;
  if (!demi || marge * 2 >= largeur) return x;
  if (x < marge) return x >= 0 ? marge : marge + x * 2;
  if (x > largeur - marge) return x <= largeur ? largeur - marge : largeur - marge + (x - largeur) * 2;
  return x;
}

const seTouchent = (a: Zone, b: Zone) => a.x < b.x + b.w + 4 && b.x < a.x + a.w + 4 && a.y < b.y + b.h + 3 && b.y < a.y + a.h + 3;
const COTES = ["dessous", "dessus", "droite", "gauche"];
/** Un nom à poser près de son étoile, vue de loin. `cote` : le côté qu'il avait, gardé tant qu'il y tient (il ne saute pas quand le ciel bouge). */
export type NomVuDeLoin = { x: number; y: number; rayon: number; w: number; h: number; cote?: string };
/**
 * Les noms de « Tes constellations », du plus important au moins important : chacun sous son étoile s'il y a la place, sinon au-dessus ou à côté. Jamais sur un autre nom, sur
 * le titre ou sur un bouton, jamais coupé par le bord ; il laisse voir le cœur des autres étoiles quand il le peut. Sans aucune place libre, il attend (null) qu'on
 * s'approche : son étoile, elle, reste.
 */
export function placerDeLoin(noms: readonly NomVuDeLoin[], fixes: readonly Zone[], largeur: number, hauteur: number): ({ x: number; y: number; cote: string } | null)[] {
  const prises = [...fixes], coeurs = noms.map((n) => zoneAutour(n, n.rayon + 3));
  return noms.map((n, i) => {
    if (n.x < 0 || n.x > largeur || n.y < 0 || n.y > hauteur) return null;
    const cotes = n.cote ? [n.cote, ...COTES.filter((c) => c !== n.cote)] : COTES;
    for (const laisseVoir of [true, false]) for (const cote of cotes) {
      const x = cote === "droite" ? n.x + n.rayon + 10 : cote === "gauche" ? n.x - n.rayon - 10 - n.w : dansLeCadre(n.x, n.w / 2, largeur) - n.w / 2;
      const y = cote === "dessous" ? n.y + n.rayon + 16 : cote === "dessus" ? n.y - n.rayon - 14 - n.h : n.y - n.h / 2, z = { x, y, w: n.w, h: n.h };
      if (x < 4 || x + n.w > largeur - 4 || y < 4 || y + n.h > hauteur - 4 || prises.some((p) => seTouchent(z, p)) || (laisseVoir && coeurs.some((c, j) => j !== i && seTouchent(z, c)))) continue;
      prises.push(z);
      return { x, y, cote };
    }
    return null;
  });
}
/** De combien descend (ou monte) un nom ancré dans le ciel pour ne rien recouvrir ; null : aucune place, il attend. */
export function decalageLibre(z: Zone, prises: readonly Zone[], hauteur: number): number | null {
  for (const d of [0, 20, -20, 40, -40, 60, -60, 84, -84]) { const b = { ...z, y: z.y + d }; if (b.y >= 4 && b.y + b.h <= hauteur - 4 && !prises.some((p) => seTouchent(b, p))) return d; }
  return null;
}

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
        if (y < a.y + a.h + 3 && a.y < y + h + 3) cout += a.point ? 300 : 1000;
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
