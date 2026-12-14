/**
 * La carte de la constellation du projet, tirée de sa forme : le cœur au milieu, les neuf étoiles là où la forme du
 * projet les pose (jamais deux projets pareils, jamais symétrique), une profondeur pour chacune, et les petites étoiles
 * qui naîtront de son travail, déjà placées pour ne jamais bouger quand le projet grandit.
 *
 * Coordonnées de la carte : 0 à 1000 en largeur et en hauteur, le cœur en (500, 500). z est une profondeur (z < 1) :
 * plus il est grand, plus l'étoile paraît proche.
 */
import { graine, silhouette, type Forme } from "./forme";

export type Point = readonly [x: number, y: number, z: number];
export type Bras = { at: Point; satellites: readonly (readonly Point[])[] };
export type Geometrie = { core: Point; arms: Record<number, Bras> };

const CORE: Point = [500, 500, 0.06];
/** Le cadre : aucune étoile ne s'approche du bord à moins de cette marge (place des noms). */
export const MARGE = 60;
/** Deux étoiles (étapes ou petites étoiles) ne sont jamais plus proches que cela. */
export const ECART_ETOILES = 34;

const arrondi = (v: number) => Math.round(v * 10) / 10;

/** La carte d'une forme. `graineTexte` tire les profondeurs et les petites étoiles (le numéro du projet). */
export function geometrieDe(forme: Forme, graineTexte: string): Geometrie {
  const pts = silhouette(forme);
  const r = graine(`carte:${graineTexte}`);
  // La forme est agrandie pour remplir la carte, sans déformer ses proportions au-delà d'un peu d'étirement.
  const mx = Math.max(0.3, ...pts.map((p) => Math.abs(p.x))), my = Math.max(0.3, ...pts.map((p) => Math.abs(p.y)));
  const sx = (500 - MARGE - 40) / mx, sy = (500 - MARGE - 30) / my, k = Math.min(sx, sy), ex = Math.min(sx, k * 1.25), ey = Math.min(sy, k * 1.25);
  const places: Point[] = pts.map((p, i) => [arrondi(500 + p.x * ex), arrondi(500 + p.y * ey), arrondi(Math.max(-0.4, Math.min(0.38, (forme[i].s - 1.1) * 0.55 + (r() - 0.5) * 0.25)) * 100) / 100]);
  const occupe: { x: number; y: number }[] = [{ x: 500, y: 500 }, ...places.map(([x, y]) => ({ x, y }))];
  const libre = (x: number, y: number, mini = ECART_ETOILES) => x > MARGE / 2 + 1 && x < 1000 - MARGE / 2 - 1 && y > MARGE / 2 + 1 && y < 1000 - MARGE / 2 - 1 && occupe.every((o) => Math.hypot(o.x - x, o.y - y) >= mini);
  const arms: Record<number, Bras> = {};
  places.forEach((at, i) => {
    // Les petites étoiles partent de l'étoile, vers l'extérieur, en une ou deux branches de une à trois étoiles.
    const dehors = Math.atan2(at[1] - 500, at[0] - 500), groupes: Point[][] = [], nb = 1 + (forme[i].tw >= 2 ? 1 : 0);
    for (let g = 0; g < nb; g++) {
      const branche: Point[] = [];
      let base = { x: at[0], y: at[1] }, a = dehors + (g ? -1 : 1) * (0.5 + r() * 0.8);
      const longueur = g ? 1 + Math.floor(r() * 2) : 2 + Math.floor(r() * 2);
      for (let s = 0; s < longueur; s++) {
        let pose: { x: number; y: number } | null = null;
        for (let essai = 0; essai < 14 && !pose; essai++) {
          const d = 42 + r() * 30, aa = a + (r() - 0.5) * (0.6 + essai * 0.25), x = base.x + Math.cos(aa) * d, y = base.y + Math.sin(aa) * d;
          if (libre(x, y)) { pose = { x, y }; a = aa; }
        }
        if (!pose) break;
        occupe.push(pose);
        branche.push([arrondi(pose.x), arrondi(pose.y), arrondi(Math.max(-0.45, Math.min(0.36, at[2] + (r() - 0.5) * 0.2)) * 100) / 100]);
        base = pose;
      }
      if (branche.length) groupes.push(branche);
    }
    arms[i + 1] = { at, satellites: groupes };
  });
  return { core: CORE, arms };
}

/**
 * De petites étoiles autour d'une étape : les produits autour de « L'activité », « Les demandes » près de « Dans la
 * durée ». Toujours la même place pour un même élément, à l'écart des autres étoiles (et de celles déjà posées).
 * Au plus `max` : les autres restent dans leur espace du Studio.
 */
export function placesAutour(g: Geometrie, n: number, ids: string[], max = 8, deja: Point[] = []): { id: string; at: Point }[] {
  const centre = g.arms[n]?.at;
  if (!centre) return [];
  const occupe = [g.core, ...deja, ...Object.values(g.arms).flatMap((b) => [b.at, ...b.satellites.flat()])].map(([x, y]) => ({ x, y }));
  const out: { id: string; at: Point }[] = [];
  const dehors = Math.atan2(centre[1] - 500, centre[0] - 500);
  for (const id of ids.slice(0, max)) {
    const r = graine(`autour:${n}:${id}`);
    let pose: { x: number; y: number } | null = null;
    for (let essai = 0; essai < 40 && !pose; essai++) {
      const a = dehors + (r() - 0.5) * Math.PI * 1.6, d = 46 + r() * 34 + essai * 2, x = centre[0] + Math.cos(a) * d, y = centre[1] + Math.sin(a) * d;
      if (x > MARGE / 2 + 1 && x < 1000 - MARGE / 2 - 1 && y > MARGE / 2 + 1 && y < 1000 - MARGE / 2 - 1 && occupe.every((o) => Math.hypot(o.x - x, o.y - y) >= 26)) pose = { x, y };
    }
    if (!pose) continue;
    occupe.push(pose);
    out.push({ id, at: [arrondi(pose.x), arrondi(pose.y), centre[2]] });
  }
  return out;
}

/**
 * Les petites étoiles de la croissance : chaque mois de vrai travail en ajoute quelques-unes, en couronne autour de la
 * constellation. Toujours à la même place pour un mois donné.
 */
export function placesDeCroissance(graineTexte: string, mois: { mois: string; etoiles: number }[]): { mois: string; x: number; y: number; s: number }[] {
  const out: { mois: string; x: number; y: number; s: number }[] = [];
  for (const m of mois) {
    const r = graine(`croissance:${graineTexte}:${m.mois}`);
    for (let i = 0; i < m.etoiles; i++) {
      const a = r() * Math.PI * 2, d = 300 + r() * 170;
      out.push({ mois: m.mois, x: arrondi(500 + Math.cos(a) * d), y: arrondi(500 + Math.sin(a) * d * 0.92), s: arrondi(0.5 + r() * 0.8) });
    }
  }
  return out.filter((p) => p.x > 8 && p.x < 992 && p.y > 8 && p.y < 992);
}
