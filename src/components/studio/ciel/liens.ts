/**
 * Ce qui relie les constellations entre elles, dessiné entre le fond du ciel et les astres : les ponts de lumière des partenaires, et
 * la lueur de la constellation à la une. Appelé par `moteur.ts` en une ligne ; sans React, comme lui.
 */
type P2 = { x: number; y: number };
export type LiensDuCiel = {
  /** Deux constellations reliées (leurs identifiants dans le ciel). Les miens brillent plus. */
  ponts?: { a: string; b: string; mien: boolean }[];
  /** La constellation à la une cette semaine. */
  une?: string | null;
};
type Reglage = { t: number; /** Rayon d'une constellation, en pixels. */ rayon: number; W: number; H: number; calme: boolean; leger: boolean };

/** Une arche entre deux points, du côté du haut : le pont se lit comme un pont, jamais comme un trait de la constellation. La même de près et de loin. */
function arche(a: P2, b: P2): P2 {
  const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, creux = l * 0.2, nx = dy / l, ny = -dx / l, haut = ny <= 0 ? 1 : -1;
  return { x: (a.x + b.x) / 2 + nx * creux * haut, y: (a.y + b.y) / 2 + ny * creux * haut };
}
const sur = (a: P2, c: P2, b: P2, k: number): P2 => ({ x: (1 - k) * (1 - k) * a.x + 2 * (1 - k) * k * c.x + k * k * b.x, y: (1 - k) * (1 - k) * a.y + 2 * (1 - k) * k * c.y + k * k * b.y });

export function dessinerLiens(x: CanvasRenderingContext2D, liens: LiensDuCiel, lieu: (id: string) => P2 | null, o: Reglage): void {
  x.save();
  x.globalCompositeOperation = "lighter";
  for (const p of liens.ponts ?? []) {
    const a = lieu(p.a), b = lieu(p.b);
    if (!a || !b) continue;
    const c = arche(a, b), x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), y0 = Math.min(a.y, b.y, c.y), y1 = Math.max(a.y, b.y, c.y);
    if (x1 < -20 || x0 > o.W + 20 || y1 < -20 || y0 > o.H + 20) continue;
    const force = p.mien ? 1 : 0.55, epais = Math.max(0.8, Math.min(1.7, o.rayon / 130)), g = x.createLinearGradient(a.x, a.y, b.x, b.y);
    // Il naît doucement de chaque cœur : d'or d'un côté, bleu de l'autre.
    g.addColorStop(0, "rgba(255,214,140,0)"); g.addColorStop(0.07, "rgba(255,214,140,1)"); g.addColorStop(0.5, "rgba(255,240,214,1)"); g.addColorStop(0.93, "rgba(160,186,255,1)"); g.addColorStop(1, "rgba(160,186,255,0)");
    x.strokeStyle = g; x.lineCap = "round";
    // Des traits l'un dans l'autre : la lueur, large et presque éteinte, puis le fil de lumière.
    for (const [l, alpha] of [[24, 0.03], [11, 0.05], [4, 0.09], [1, 0.5]] as const) { if (o.leger && l > 10) continue; x.globalAlpha = alpha * force; x.lineWidth = l * epais; x.beginPath(); x.moveTo(a.x, a.y); x.quadraticCurveTo(c.x, c.y, b.x, b.y); x.stroke(); }
    // Des grains de lumière passent d'une constellation à l'autre, dans les deux sens ; immobiles quand on a demandé moins d'animations.
    const n = o.leger ? 2 : 5;
    for (let i = 0; i < n; i++) {
      const avance = o.calme ? (i + 0.5) / n : (o.t * 0.055 + i / n) % 1, q = sur(a, c, b, i % 2 ? 1 - avance : avance), r = (1.2 + (i % 3) * 0.5) * epais;
      x.globalAlpha = 0.85 * force * Math.sin(Math.PI * avance);
      x.fillStyle = "#ffffff"; x.beginPath(); x.arc(q.x, q.y, r, 0, 7); x.fill();
      x.globalAlpha *= 0.25; x.beginPath(); x.arc(q.x, q.y, r * 3.2, 0, 7); x.fill();
    }
  }
  const u = liens.une ? lieu(liens.une) : null;
  if (u && u.x > -400 && u.x < o.W + 400 && u.y > -400 && u.y < o.H + 400) {
    // La une : une couronne d'or, et de petits éclats qui tournent lentement autour d'elle.
    const r = Math.max(26, o.rayon * 1.28), h = x.createRadialGradient(u.x, u.y, r * 0.2, u.x, u.y, r * 1.25);
    h.addColorStop(0, "rgba(255,214,140,.16)"); h.addColorStop(0.7, "rgba(255,206,128,.07)"); h.addColorStop(1, "rgba(255,206,128,0)");
    x.globalAlpha = 1; x.fillStyle = h; x.beginPath(); x.arc(u.x, u.y, r * 1.25, 0, 7); x.fill();
    x.strokeStyle = "#ffdf9e"; x.globalAlpha = 0.42; x.lineWidth = 1; x.beginPath(); x.arc(u.x, u.y, r, 0, 7); x.stroke();
    const tour = o.calme ? 0 : o.t * 0.09;
    for (let i = 0; i < 12; i++) { const a = tour + (i / 12) * Math.PI * 2, gros = i % 3 === 0; x.globalAlpha = gros ? 0.95 : 0.5; x.fillStyle = "#fff0cf"; x.beginPath(); x.arc(u.x + Math.cos(a) * r, u.y + Math.sin(a) * r, gros ? 2.1 : 1, 0, 7); x.fill(); }
  }
  x.restore();
}
