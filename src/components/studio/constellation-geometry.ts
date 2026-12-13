// x et y dans la vue au repos (0 à 1000). z est une fraction de la distance focale (z < 1).
// Plus z est élevé, plus l'étoile paraît proche, lumineuse et sensible aux mouvements de caméra.
// 0 représente le projet. Un embranchement peut passer par une étoile non interactive.
export type Point = readonly [x: number, y: number, z: number];
type Arm = {
  from: number;
  at: Point;
  via?: readonly Point[];
  // Les petites étoiles n'existent que lorsque le projet possède les éléments correspondants.
  satellites: readonly Point[];
};

export const core: Point = [386, 497, 0.06];
export const arms: Record<number, Arm> = {
  1: {
    from: 2,
    at: [117, 151, -0.43],
    via: [[97, 229, -0.28]],
    satellites: [
      [67, 125, -0.31],
      [48, 85, -0.58],
      [153, 65, -0.16],
    ],
  },
  2: {
    from: 0,
    at: [267, 327, 0.31],
    satellites: [
      [307, 207, 0.12],
      [404, 216, -0.17],
      [445, 112, -0.41],
      [516, 144, -0.52],
    ],
  },
  3: {
    from: 2,
    at: [107, 525, -0.14],
    satellites: [
      [45, 549, -0.33],
      [79, 609, -0.21],
      [152, 584, 0.04],
    ],
  },
  4: {
    from: 0,
    at: [619, 349, -0.25],
    satellites: [
      [663, 277, -0.14],
      [622, 207, -0.39],
      [704, 202, -0.21],
      [738, 230, -0.28],
    ],
  },
  5: {
    from: 4,
    at: [658, 127, 0.19],
    via: [[495, 243, 0.02]],
    satellites: [
      [759, 131, -0.12],
      [844, 53, -0.42],
      [881, 121, -0.21],
      [907, 60, 0.12],
    ],
  },
  6: { from: 5, at: [887, 201, -0.46], satellites: [] },
  7: {
    from: 0,
    at: [682, 682, 0.38],
    via: [[552, 521, 0.24]],
    satellites: [
      [722, 767, 0.06],
      [707, 834, -0.21],
      [814, 864, -0.26],
      [895, 821, 0.11],
    ],
  },
  8: {
    from: 7,
    at: [894, 737, -0.2],
    satellites: [
      [952, 547, -0.32],
      [833, 475, -0.17],
      [865, 364, 0.1],
    ],
  },
  9: {
    from: 7,
    at: [135, 738, 0.24],
    via: [
      [561, 831, -0.08],
      [239, 681, -0.38],
    ],
    satellites: [
      [69, 655, 0.03],
      [38, 690, -0.26],
      [77, 784, 0.07],
    ],
  },
};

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

export function routeTo(n: number): Point[] {
  const arm = arms[n];
  return arm ? [...routeTo(arm.from), ...(arm.via ?? []), arm.at] : [core];
}

// On traverse leur dernier point commun une seule fois, même si les deux
// étapes sont sur une même branche. Le zéro représente le cœur du projet.
export function routeBetween(from: number, to: number): Point[] {
  const start = routeTo(from),
    end = routeTo(to);
  let split = 0;
  while (split < start.length && start[split] === end[split]) split++;
  return [...start.slice(split).reverse(), ...end.slice(split - 1)];
}

// Une durée proportionnelle à la distance parcourue, bornée pour les trajets extrêmes.
export function travelTime(path: readonly Point[]) {
  let length = 0;
  for (let i = 1; i < path.length; i++) {
    length += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  }
  return Math.round(Math.max(750, Math.min(2100, length * 1.65)));
}
