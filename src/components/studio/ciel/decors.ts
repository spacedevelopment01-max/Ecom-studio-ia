/**
 * Les décors du ciel, dessinés en lumière dans le style du ciel : l'heure (aube, jour, crépuscule, nuit), l'aurore des
 * grands moments, et les grands moments de l'année (le traîneau du Père Noël et la neige d'étoiles en décembre, le feu
 * d'artifice du 31, le cœur de la Saint-Valentin, les fleurs du printemps, le bouquet et la cravate des fêtes des mères
 * et des pères, la pluie d'étoiles du 12 août, la lune orange d'Halloween, la comète des soldes).
 *
 * Tout est fabriqué ici par le navigateur, sans image ni fichier. Avec « moins d'animations », chaque décor reste
 * visible, immobile. Sur un téléphone modeste, moins de particules.
 */
import type { Heure, Moment } from "@/lib/ciel/moments";

export type Ambiance = {
  heure: Heure;
  moments: Moment[];
  /** Une aurore boréale : la mise en ligne, la première vente (si le client le veut), la naissance rejouée. */
  aurore: boolean;
  /** Le mot de la comète des soldes, dans la langue du client. */
  motSoldes?: string;
};
export const SANS_AMBIANCE: Ambiance = { heure: "nuit", moments: [], aurore: false };

type X = CanvasRenderingContext2D;
type O = { calme: boolean; leger: boolean };
const fr = (k: number) => { const v = Math.sin(k * 12.9898) * 43758.5453; return v - Math.floor(v); };
const cycle = (t: number, periode: number, calme: boolean, fige = 0.45) => (calme ? fige : (t % periode) / periode);

function etoile(x: X, px: number, py: number, r: number, couleur: string, alpha = 1) {
  const g = x.createRadialGradient(px, py, 0, px, py, r * 4);
  g.addColorStop(0, `rgba(255,255,255,${alpha})`); g.addColorStop(0.25, `rgba(${couleur},${alpha * 0.8})`); g.addColorStop(1, `rgba(${couleur},0)`);
  x.fillStyle = g; x.beginPath(); x.arc(px, py, r * 4, 0, 7); x.fill();
}
function trait(x: X, pts: [number, number][], couleur: string, alpha: number, l = 1) {
  x.strokeStyle = `rgba(${couleur},${alpha})`; x.lineWidth = l; x.beginPath();
  pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke();
}

/** L'heure : une lumière douce posée sur la nuit, jamais au point de cacher les étoiles. */
function heure(x: X, W: number, H: number, h: Heure) {
  if (h === "nuit") return;
  const g = x.createLinearGradient(0, H, 0, 0);
  // Toujours discret : le ciel reste une nuit étoilée, l'heure n'en change que la lueur à l'horizon.
  if (h === "aube") { g.addColorStop(0, "rgba(255,150,120,.22)"); g.addColorStop(0.3, "rgba(255,190,160,.07)"); g.addColorStop(0.6, "rgba(120,140,255,0)"); }
  else if (h === "jour") { g.addColorStop(0, "rgba(90,150,255,.10)"); g.addColorStop(0.5, "rgba(60,110,220,.03)"); g.addColorStop(1, "rgba(60,110,220,0)"); }
  else { g.addColorStop(0, "rgba(255,120,90,.18)"); g.addColorStop(0.35, "rgba(170,90,200,.07)"); g.addColorStop(0.7, "rgba(60,40,120,0)"); }
  x.globalCompositeOperation = "screen"; x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalCompositeOperation = "source-over";
}

/** L'aurore boréale : des voiles verts et bleus qui ondulent en haut du ciel, aux bords fondus. */
function aurore(x: X, W: number, H: number, t: number, o: O) {
  x.save(); x.globalCompositeOperation = "lighter";
  if (!o.leger) x.filter = "blur(10px)";
  const voiles = o.leger ? 2 : 3, pas = o.leger ? 24 : 12;
  for (let v = 0; v < voiles; v++) {
    const base = H * (0.16 + v * 0.07), teinte = v === 1 ? "120,190,255" : "90,255,180", tt = o.calme ? 1 + v : t;
    const bas = (px: number) => base + Math.sin(px * 0.006 + tt * 0.5 + v * 1.7) * 26 + Math.sin(px * 0.017 + tt * 0.9 + v) * 10;
    const haut = (px: number) => bas(px) - (70 + 60 * (0.5 + 0.5 * Math.sin(px * 0.009 + v * 2 + tt * 0.3)));
    x.beginPath();
    for (let px = -pas; px <= W + pas; px += pas) (px === -pas ? x.moveTo(px, haut(px)) : x.lineTo(px, haut(px)));
    for (let px = W + pas; px >= -pas; px -= pas) x.lineTo(px, bas(px) + 10);
    x.closePath();
    const g = x.createLinearGradient(0, base - 150, 0, base + 40);
    g.addColorStop(0, `rgba(${teinte},0)`); g.addColorStop(0.65, `rgba(${teinte},.13)`); g.addColorStop(1, `rgba(${teinte},.03)`);
    x.fillStyle = g; x.fill();
  }
  x.restore();
}

/** La neige d'étoiles : des flocons de lumière en croix qui tombent en se balançant. */
function neige(x: X, W: number, H: number, t: number, o: O) {
  const n = Math.round((o.leger ? 50 : 110) * Math.min(1.4, Math.max(0.6, W / 900)));
  x.save(); x.globalCompositeOperation = "lighter";
  for (let i = 0; i < n; i++) {
    const v = 16 + fr(i + 3) * 28, y = ((fr(i) * H + (o.calme ? 0 : t * v)) % (H + 20)) - 10, xx = fr(i + 7) * W + Math.sin((o.calme ? 0 : t * 0.6) + i) * 16, r = 0.9 + fr(i + 11) * 1.9, a = 0.5 + fr(i + 5) * 0.45;
    x.fillStyle = `rgba(240,246,255,${a})`; x.beginPath(); x.arc(xx, y, r, 0, 7); x.fill();
    if (r > 1.5) {
      x.strokeStyle = `rgba(240,246,255,${a * 0.7})`; x.lineWidth = 0.8; x.beginPath();
      for (let k = 0; k < 3; k++) { const ang = (k * Math.PI) / 3 + i; x.moveTo(xx - Math.cos(ang) * r * 2.6, y - Math.sin(ang) * r * 2.6); x.lineTo(xx + Math.cos(ang) * r * 2.6, y + Math.sin(ang) * r * 2.6); }
      x.stroke();
    }
  }
  x.restore();
}

/** Le traîneau du Père Noël, dessiné en lumière : rennes et traîneau en petites étoiles reliées, une traînée de
 * poussière d'étoiles derrière. Il traverse tout le ciel, d'un bord à l'autre, puis revient. */
function traineau(x: X, W: number, H: number, t: number, o: O) {
  // Dix-huit secondes pour traverser, quatre de repos ; avec « moins d'animations », il reste au milieu, immobile.
  const q = o.calme ? 0.5 : ((t - 1 + 22) % 22) / 18;
  if (q > 1) return;
  const s = Math.max(0.9, Math.min(1.5, W / 800)), largeur = 230 * s;
  const sx = W + largeur * 0.25 - q * (W + largeur * 1.5), sy = H * 0.24 - Math.sin(q * Math.PI) * H * 0.07;
  const pt = (dx: number, dy: number): [number, number] => [sx + dx * s, sy + dy * s];
  x.save(); x.globalCompositeOperation = "lighter";
  // La traînée : de la poussière d'étoiles qui s'éteint derrière le traîneau.
  const nb = o.leger ? 26 : 60;
  for (let i = 0; i < nb; i++) {
    const d = i / nb, px = sx + (50 + d * 240) * s + (fr(i) - 0.5) * 10 * s, py = sy + (6 - d * 34 + Math.sin(d * 9 + (o.calme ? 0 : t * 2)) * 5) * s;
    x.globalAlpha = (1 - d) * (0.35 + 0.4 * fr(i + 7)); x.fillStyle = "rgb(255,236,200)";
    x.beginPath(); x.arc(px, py, (1 - d) * 1.4 + 0.3, 0, 7); x.fill();
  }
  x.globalAlpha = 1;
  const relie = (pts: [number, number][], a = 0.28) => { x.strokeStyle = `rgba(220,230,255,${a})`; x.lineWidth = 0.7; x.beginPath(); pts.forEach(([u, v], i) => (i ? x.lineTo(u, v) : x.moveTo(u, v))); x.stroke(); };
  const astre = (p: [number, number], r: number, col: string, a = 1) => etoile(x, p[0], p[1], r * s, col, a);
  // Le traîneau : un patin recourbé et un dossier, en étoiles reliées ; le Père Noël, une étoile chaude.
  const patin: [number, number][] = [pt(0, 12), pt(14, 13), pt(28, 13), pt(40, 12), pt(48, 5)];
  const caisse: [number, number][] = [pt(4, 10), pt(6, 0), pt(30, 0), pt(38, -10)];
  relie(patin, 0.4); relie(caisse, 0.4);
  [...patin, ...caisse].forEach((p, i) => astre(p, 0.9, i % 3 ? "220,230,255" : "255,236,214", 0.8));
  astre(pt(20, -6), 2.4, "255,150,140"); astre(pt(20, -13), 1.5, "255,245,235", 0.9);
  // Les quatre rennes, devant, en file : chacun une petite constellation (corps, cou, tête, bois, pattes qui galopent).
  for (let r = 0; r < 4; r++) {
    const ox = -(34 + r * 32), oy = -(6 + r * 4) + Math.sin((o.calme ? r : t * 6 + r) * 1.3) * 2, pa = Math.sin(o.calme ? r : t * 9 + r) * 4;
    const R = (dx: number, dy: number) => pt(ox + dx, oy + dy);
    const corps = [R(12, 0), R(0, 0)], tete = [R(0, 0), R(-5, -6), R(-8, -11)], bois1 = [R(-6, -9), R(-4, -14)], bois2 = [R(-8, -11), R(-12, -14)];
    const pattes = [[R(2, 0), R(2 - pa, 8)], [R(11, 0), R(11 + pa, 8)]];
    relie([pt(6, 2), R(10, 2)], 0.16);
    for (const l of [corps, tete, bois1, bois2, ...pattes]) relie(l as [number, number][], 0.34);
    for (const p of [...corps, ...tete, bois1[1], bois2[1], pattes[0][1], pattes[1][1]]) astre(p as [number, number], 0.8, "220,230,255", 0.75);
    if (r === 3) astre(R(-5, -6), 1.6, "255,120,110");
  }
  x.restore();
}

/** Le feu d'artifice : des gerbes d'étoiles qui s'ouvrent, laissent une traîne, retombent et s'éteignent. */
function artifice(x: X, W: number, H: number, t: number, o: O) {
  const COUL = ["255,215,140", "255,140,170", "150,200,255", "190,255,210", "255,255,255"];
  const gerbes = o.leger ? 3 : 5, part = o.leger ? 26 : 44, R0 = Math.max(46, Math.min(W, H) / 4.2);
  x.save(); x.globalCompositeOperation = "lighter";
  for (let g = 0; g < gerbes; g++) {
    const periode = 2.4 + g * 0.41, phase = (t / periode + g * 0.37), n = o.calme ? g : Math.floor(phase), k = o.calme ? 0.3 + g * 0.08 : phase % 1;
    const cx = (0.12 + fr(n * 7 + g) * 0.76) * W, cy = (0.1 + fr(n * 3 + g) * 0.34) * H, col = COUL[Math.floor(fr(n + g * 9) * COUL.length)], R = R0 * (0.75 + fr(n + g) * 0.5);
    const vif = Math.pow(1 - k, 0.6);
    for (let i = 0; i < part; i++) {
      const a = (i / part) * Math.PI * 2 + g, d = R * Math.sqrt(k), px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d + k * k * 36;
      const d2 = R * Math.sqrt(Math.max(0, k - 0.08)), qx = cx + Math.cos(a) * d2, qy = cy + Math.sin(a) * d2 + (k - 0.08) * (k - 0.08) * 36;
      x.strokeStyle = `rgba(${col},${vif * 0.45})`; x.lineWidth = 1.2; x.beginPath(); x.moveTo(qx, qy); x.lineTo(px, py); x.stroke();
      x.fillStyle = `rgba(${col},${vif})`; x.beginPath(); x.arc(px, py, 1.8, 0, 7); x.fill();
    }
    if (k < 0.25) etoile(x, cx, cy, 4 * (1 - k * 4), col, 1 - k * 4);
  }
  x.restore();
}

/** Deux étoiles dessinent un cœur, chacune de son côté, puis le cœur brille un moment. */
function coeur(x: X, W: number, H: number, t: number, o: O) {
  const k = o.calme ? 1 : Math.min(1, cycle(t, 9, false) * 1.6), cx = W * 0.78, cy = H * 0.24, s = Math.max(4, Math.min(W, H) / 80);
  const p = (u: number) => [cx + s * 16 * Math.pow(Math.sin(u), 3), cy - s * (13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u))] as [number, number];
  x.save(); x.globalCompositeOperation = "lighter";
  for (const sens of [1, -1]) {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 40; i++) pts.push(p(Math.PI + sens * (i / 40) * Math.PI * k));
    trait(x, pts, "255,150,180", 0.75, 1.5);
    etoile(x, pts[pts.length - 1][0], pts[pts.length - 1][1], 2.6, "255,170,200");
  }
  x.restore();
}

/** Les fleurs de lumière du printemps : des corolles qui respirent doucement. */
function fleurs(x: X, W: number, H: number, t: number, o: O) {
  const n = o.leger ? 4 : 7;
  x.save(); x.globalCompositeOperation = "lighter";
  for (let i = 0; i < n; i++) {
    const cx = (0.08 + fr(i + 21) * 0.84) * W, cy = (0.1 + fr(i + 41) * 0.8) * H, r = 10 + fr(i + 61) * 12, petales = 5 + (i % 3), tour = o.calme ? i : t * 0.08 + i, souffle = o.calme ? 1 : 0.85 + 0.15 * Math.sin(t * 0.8 + i);
    const col = ["255,190,220", "255,230,170", "200,220,255"][i % 3];
    for (let p = 0; p < petales; p++) {
      const a = tour + (p / petales) * Math.PI * 2;
      x.strokeStyle = `rgba(${col},.45)`; x.lineWidth = 1; x.beginPath();
      x.ellipse(cx + Math.cos(a) * r * 0.55 * souffle, cy + Math.sin(a) * r * 0.55 * souffle, r * 0.5, r * 0.22, a, 0, 7); x.stroke();
    }
    etoile(x, cx, cy, 1.8, col);
  }
  x.restore();
}

/** Une constellation en forme : le bouquet de la fête des mères, la cravate de la fête des pères. */
function figure(x: X, W: number, H: number, t: number, o: O, quoi: "bouquet" | "cravate") {
  const cx = W * 0.82, cy = H * 0.28, s = Math.max(1, Math.min(W, H) / 520), pulse = o.calme ? 1 : 0.8 + 0.2 * Math.sin(t * 1.2);
  const P = (a: number, b: number): [number, number] => [cx + a * s, cy + b * s];
  const lignes: [number, number][][] = quoi === "bouquet"
    ? [[P(0, 60), P(-14, 0)], [P(0, 60), P(0, -6)], [P(0, 60), P(16, 2)], [P(-8, 44), P(8, 44)], [P(-14, 0), P(-30, -14)], [P(0, -6), P(0, -30)], [P(16, 2), P(32, -12)]]
    : [[P(-10, -40), P(10, -40), P(6, -28), P(-6, -28), P(-10, -40)], [P(-6, -28), P(-14, 30), P(0, 48), P(14, 30), P(6, -28)]];
  const points: [number, number][] = quoi === "bouquet" ? [P(-30, -14), P(0, -30), P(32, -12), P(-14, 0), P(16, 2), P(0, -6), P(0, 60)] : [P(-10, -40), P(10, -40), P(-14, 30), P(14, 30), P(0, 48)];
  x.save(); x.globalCompositeOperation = "lighter";
  for (const l of lignes) trait(x, l, "220,228,255", 0.45 * pulse, 1);
  points.forEach((p, i) => etoile(x, p[0], p[1], quoi === "bouquet" && i < 3 ? 3 : 1.8, quoi === "bouquet" && i < 3 ? ["255,170,200", "255,220,160", "200,190,255"][i] : "220,230,255", pulse));
  x.restore();
}

/** La pluie d'étoiles filantes du mois d'août : elles partent toutes du même coin du ciel. */
function pluie(x: X, W: number, H: number, t: number, o: O) {
  const n = o.calme ? 6 : o.leger ? 5 : 9;
  x.save(); x.globalCompositeOperation = "lighter";
  for (let i = 0; i < n; i++) {
    const per = 1.6 + fr(i) * 1.8, k = o.calme ? 0.4 + i * 0.05 : ((t + fr(i + 3) * per) % per) / per, num = o.calme ? i : Math.floor((t + fr(i + 3) * per) / per);
    const a = 0.45 + fr(num * 5 + i) * 0.6, l = 160 + fr(num + i * 3) * 160, ox = W * (0.05 + fr(num * 3 + i) * 0.35), oy = H * (0.02 + fr(num * 7 + i) * 0.2);
    const hx = ox + Math.cos(a) * l * k, hy = oy + Math.sin(a) * l * k, g = x.createLinearGradient(hx, hy, hx - Math.cos(a) * 70, hy - Math.sin(a) * 70);
    g.addColorStop(0, `rgba(255,255,255,${0.9 * (1 - k)})`); g.addColorStop(1, "rgba(255,255,255,0)");
    x.strokeStyle = g; x.lineWidth = 1.3; x.beginPath(); x.moveTo(hx, hy); x.lineTo(hx - Math.cos(a) * 70, hy - Math.sin(a) * 70); x.stroke();
  }
  x.restore();
}

/** Halloween : une lune orange et des chauves-souris de poussière d'étoiles. */
function halloween(x: X, W: number, H: number, t: number, o: O) {
  const mx = W * 0.84, my = H * 0.2, mr = Math.max(26, Math.min(W, H) * 0.07);
  x.save();
  const g = x.createRadialGradient(mx, my, mr * 0.2, mx, my, mr * 3);
  g.addColorStop(0, "rgba(255,170,80,.95)"); g.addColorStop(0.33, "rgba(255,140,60,.55)"); g.addColorStop(0.36, "rgba(255,140,60,.18)"); g.addColorStop(1, "rgba(255,120,40,0)");
  x.fillStyle = g; x.beginPath(); x.arc(mx, my, mr * 3, 0, 7); x.fill();
  x.globalCompositeOperation = "lighter";
  for (let b = 0; b < (o.leger ? 3 : 5); b++) {
    const k = o.calme ? 0.3 + b * 0.12 : ((t * 0.05 + b * 0.21) % 1), bx = mx - k * W * 0.7 + Math.sin(b * 3 + k * 9) * 30, by = my + Math.sin(k * 7 + b) * 40 + b * 12, aile = o.calme ? 0.5 : Math.sin(t * 10 + b) * 0.5 + 0.5, s = 7 + b;
    for (const sens of [-1, 1]) {
      const pts: [number, number][] = [];
      for (let i = 0; i <= 6; i++) { const u = i / 6; pts.push([bx + sens * u * s * 1.6, by - Math.sin(u * Math.PI) * s * (0.3 + aile * 0.6) + (i % 2 ? 2 : 0)]); }
      pts.forEach(([px, py]) => { x.fillStyle = "rgba(255,210,170,.55)"; x.beginPath(); x.arc(px, py, 0.9, 0, 7); x.fill(); });
    }
  }
  x.restore();
}

/** La comète des soldes : elle traverse le ciel avec son mot. */
function soldes(x: X, W: number, H: number, t: number, o: O, mot: string) {
  const k = cycle(t, 18, o.calme, 0.5), q = o.calme ? 0.5 : k / 0.55;
  if (q > 1) return;
  const hx = W * (0.1 + q * 0.8), hy = H * (0.18 + Math.sin(q * Math.PI) * -0.06);
  x.save(); x.globalCompositeOperation = "lighter";
  const g = x.createLinearGradient(hx, hy, hx - 200, hy + 40);
  g.addColorStop(0, "rgba(255,230,160,.9)"); g.addColorStop(1, "rgba(255,180,120,0)");
  x.strokeStyle = g; x.lineWidth = 3; x.beginPath(); x.moveTo(hx, hy); x.lineTo(hx - 200, hy + 40); x.stroke();
  etoile(x, hx, hy, 3.4, "255,220,150");
  x.globalCompositeOperation = "source-over";
  x.font = "600 13px system-ui, sans-serif"; x.fillStyle = "rgba(255,236,200,.95)"; x.textAlign = "left"; x.fillText(mot, hx + 12, hy + 4);
  x.restore();
}

/** Dessine l'ambiance (dans le repère de l'écran, en pixels CSS). */
export function dessinerAmbiance(x: X, W: number, H: number, t: number, a: Ambiance, o: O) {
  x.save();
  heure(x, W, H, a.heure);
  if (a.aurore) aurore(x, W, H, t, o);
  for (const m of a.moments) {
    if (m === "noel") { neige(x, W, H, t, o); traineau(x, W, H, t, o); }
    else if (m === "nouvelAn") artifice(x, W, H, t, o);
    else if (m === "saintValentin") coeur(x, W, H, t, o);
    else if (m === "printemps") fleurs(x, W, H, t, o);
    else if (m === "feteDesMeres") figure(x, W, H, t, o, "bouquet");
    else if (m === "feteDesPeres") figure(x, W, H, t, o, "cravate");
    else if (m === "perseides") pluie(x, W, H, t, o);
    else if (m === "halloween") halloween(x, W, H, t, o);
    else if (m === "soldes") soldes(x, W, H, t, o, a.motSoldes ?? "Soldes");
  }
  x.restore();
}
