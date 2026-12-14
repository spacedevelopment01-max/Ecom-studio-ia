// x et y dans la vue au repos (0 à 1000). z est une fraction de la distance focale (z < 1).
// Plus z est élevé, plus l'étoile paraît proche, lumineuse et sensible aux mouvements de caméra.
// Le projet est le seul centre. Les étapes peuvent se ramifier vers leurs propres créations.
export type Point = readonly [x: number, y: number, z: number];
type Arm = {
  at: Point;
  satellites: readonly (readonly Point[])[];
};
/** La carte d'une constellation : son cœur et ses neuf bras. Chaque projet a la sienne (src/lib/ciel/geometrie.ts). */
export type Geometry = { core: Point; arms: Record<number, Arm> };

export const core: Point = [500, 500, 0.06];
export const arms: Record<number, Arm> = {
  1: {
    at: [113, 207, -0.35],
    satellites: [
      [
        [61, 129, -0.33],
        [100, 91, -0.44],
      ],
      [[57, 266, -0.31]],
    ],
  },
  2: {
    at: [401, 322, 0.2],
    satellites: [
      [
        [413, 201, 0.09],
        [382, 115, -0.06],
        [410, 62, -0.09],
      ],
      [[286, 272, 0.1]],
    ],
  },
  3: {
    at: [151, 451, -0.14],
    satellites: [
      [
        [74, 526, -0.2],
        [116, 596, -0.09],
        [189, 561, 0.04],
      ],
    ],
  },
  4: {
    at: [672, 456, -0.09],
    satellites: [
      [
        [756, 414, -0.13],
        [827, 429, -0.19],
      ],
      [[839, 457, -0.12]],
    ],
  },
  5: {
    at: [639, 108, 0.14],
    satellites: [
      [
        [704, 71, 0.09],
        [772, 112, -0.23],
      ],
      [[778, 157, 0.03]],
    ],
  },
  6: { at: [889, 249, -0.39], satellites: [[[950, 345, -0.34]]] },
  7: {
    at: [690, 754, 0.38],
    satellites: [
      [
        [784, 789, 0.22],
        [864, 862, -0.06],
        [939, 800, -0.04],
      ],
      [[704, 889, 0.19]],
    ],
  },
  8: {
    at: [923, 581, -0.14],
    satellites: [
      [
        [876, 496, -0.18],
        [938, 468, -0.27],
      ],
      [[954, 651, -0.28]],
    ],
  },
  9: {
    at: [78, 846, 0.24],
    satellites: [
      [
        [159, 670, 0.05],
        [52, 602, -0.23],
      ],
      [[290, 830, 0.19]],
    ],
  },
};

/** La carte de départ, quand un projet n'a pas encore la sienne. */
export const defaultGeometry: Geometry = { core, arms };

// Une création fait apparaître une étoile. Chaque ramification part de son
// étape et conserve ses positions quand le projet grandit.
export function satellitePaths(n: number, size: number, g: Geometry = defaultGeometry) {
  const { at, satellites } = g.arms[n];
  const paths: Point[][] = [];
  for (const group of satellites) {
    if (size <= 0) break;
    const visible = group.slice(0, size);
    paths.push([at, ...visible]);
    size -= visible.length;
  }
  return paths;
}

export type Camera = { x: number; y: number };
export const still: Camera = { x: 0, y: 0 };

// La caméra se déplace latéralement en restant braquée sur le projet.
// À l'arrêt, tout l'espace du cadrage initial est disponible, quelle que soit la largeur.
function parallax(z: number) {
  return (z - core[2]) / (1 - z);
}
export function projectPoint([x, y, z]: Point, view: Camera): [number, number] {
  return [x + 80 * parallax(z) * view.x, y + 56 * parallax(z) * view.y];
}
export function pathThrough(points: readonly Point[], view: Camera) {
  return (
    "M" +
    points
      .map((p) =>
        projectPoint(p, view)
          .map((n) => Number(n.toFixed(2)))
          .join(" "),
      )
      .join(" L")
  );
}

export function routeTo(n: number, g: Geometry = defaultGeometry): Point[] {
  return g.arms[n] ? [g.core, g.arms[n].at] : [g.core];
}

// SINA revient par le centre pour changer d’étape, sans visiter une autre étoile.
export function routeBetween(from: number, to: number, g: Geometry = defaultGeometry): Point[] {
  const start = g.arms[from]?.at ?? g.core,
    end = g.arms[to]?.at ?? g.core;
  if (start === end) return [start];
  if (start === g.core || end === g.core) return [start, end];
  return [start, g.core, end];
}

// Une durée proportionnelle à la distance parcourue, bornée pour les trajets extrêmes.
export function travelTime(path: readonly Point[]) {
  let length = 0;
  for (let i = 1; i < path.length; i++) {
    length += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  }
  return Math.round(Math.max(750, Math.min(2100, length * 1.65)));
}
