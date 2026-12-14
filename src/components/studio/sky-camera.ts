import { defaultGeometry, type Geometry } from "./constellation-geometry";

export type XY = { x: number; y: number };
/** Le cadre de la carte, et la carte de la constellation qu'il montre. */
export type Frame = { width: number; height: number; geometry?: Geometry };
export type Pose = XY & { zoom: number; angle: number };
export const home: Pose = { x: 0, y: 0, zoom: 1, angle: 0 };
export const minZoom = 0.65,
  maxZoom = 3.5;
export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
export const turn = Math.PI / 8;

export function rotate(p: XY, angle: number, k = 1): XY {
  const c = Math.cos(angle) * k,
    s = Math.sin(angle) * k;
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

// Garder les neuf étoiles principales dans le cadre pendant un tour à 100 %.
// Les calculs se font en pixels pour éviter de déformer le ciel sur les écrans étroits.
export function fit(angle: number, { width, height, geometry = defaultGeometry }: Frame) {
  let factor = 1;
  for (const {
    at: [x, y],
  } of Object.values(geometry.arms)) {
    const p = rotate({ x: (x / 1000 - 0.5) * width, y: (y / 1000 - 0.5) * height }, angle);
    factor = Math.min(factor, (0.456 * width) / Math.max(1, Math.abs(p.x)), (0.456 * height) / Math.max(1, Math.abs(p.y)));
  }
  return factor;
}

export function projectSky(p: XY, pose: Pose, scale: number): XY {
  const v = rotate(p, pose.angle, scale);
  return { x: v.x + pose.x, y: v.y + pose.y };
}

// Le point sous les doigts suit leur milieu, même pendant une rotation et un zoom simultanés.
export function changeView(
  pose: Pose,
  frame: Frame,
  factor: number,
  rotation: number,
  start: XY = home,
  end: XY = start,
): Pose {
  const zoom = clamp(pose.zoom * factor, minZoom, maxZoom);
  const angle = pose.angle + rotation;
  if (zoom <= 1) return { ...home, angle, zoom };
  const ratio = (zoom * fit(angle, frame)) / (pose.zoom * fit(pose.angle, frame));
  const relative = rotate({ x: start.x - pose.x, y: start.y - pose.y }, rotation, ratio);
  // Limiter le déplacement pour qu’un geste ne perde jamais la constellation.
  const extent = Math.min(0.5 * zoom, zoom - 1);
  return {
    angle,
    zoom,
    x: clamp(end.x - relative.x, -frame.width * extent, frame.width * extent),
    y: clamp(end.y - relative.y, -frame.height * extent, frame.height * extent),
  };
}

// Le retour au centre prend toujours le chemin le plus court, même après plusieurs tours.
export const shortAngle = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

export function pairGesture(a: XY, b: XY) {
  const x = b.x - a.x,
    y = b.y - a.y;
  return {
    center: { x: (b.x + a.x) / 2, y: (b.y + a.y) / 2 },
    distance: Math.max(4, Math.hypot(x, y)),
    angle: Math.atan2(y, x),
  };
}
