// Carte animée : la carte du monde, des pays en couleur, un trajet qui se dessine, des points nommés, une caméra qui voyage.
// Les pays se nomment en anglais comme dans « world-atlas » (ex. « France », « Germany », « United States of America »).
// 26 décembre 2026 (« une nette amélioration visuelle dans tout ») : une vraie carte en relief, posée sur la table du capitaine et vue de biais.
// Les montagnes et les fonds marins sont les vrais (ETOPO1, GMTED2010 et Natural Earth, domaine public : atelier3d/monde.py). Les pays
// choisis se soulèvent, le trajet est un fil de laine tendu d'une épingle à l'autre, l'avion et le bateau ont leur ombre. Aucun halo.
// La carte se peint une fois (d'ensemble, puis de près là où la caméra passe) ; à chaque image, elle ne fait que se déplacer.
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import {AbsoluteFill, staticFile} from 'remotion';
import {geoGraticule10, geoInterpolate, geoMercator, geoPath} from 'd3-geo';
import {ACCENT} from '../identite';
import {Emo, OmbreSol, fichierEmo, imageDe, lch, tailleQuiTient, toileDe, ton, useImages} from '../relief';
import {borne, doux, pose, rebond, useDureePlan} from '../vie';
import {PAYS_GEO} from './pays';
import {INTER, useT} from './base';
import {PieceLibre, Plaque} from './jeu';

const PAYS: any[] = PAYS_GEO;   // la Crimée avec l'Ukraine (formats/pays.ts)
type Point = {nom: string; lon: number; lat: number; t?: number};
type Vue = {t: number; centre: [number, number]; zoom: number};
type XY = [number, number];
const PLAT = geoMercator().scale(260).translate([0, 0]), TOUR = 2 * 260 * Math.PI, xy = (p: XY) => (PLAT(p) || [0, 0]) as XY;
/** la planche : du haut du Groenland au bas de l'Amérique, un tour complet */
const HAUT = -772, BAS = 366, BORD = 20;
let CONTOURS: {nom: string; d: Path2D; b: [XY, XY]}[] | null = null, GRILLE: Path2D | null = null;
const contours = () => {
	if (!CONTOURS) { const g = geoPath(PLAT); CONTOURS = PAYS.map((f) => ({nom: String(f.properties?.name || '').toLowerCase(), d: new Path2D(g(f) || ''), b: g.bounds(f) as [XY, XY]})); GRILLE = new Path2D(g(geoGraticule10()) || ''); }
	return CONTOURS;
};

// ---------- la table vue de biais : un point de la carte → l'écran ----------
const PENCHE = 32, SIN = Math.sin((PENCHE * Math.PI) / 180), COS = Math.cos((PENCHE * Math.PI) / 180), LOIN = 2200, MX = 540, MY = 1000;
/** `h` : sa hauteur au-dessus de la carte, en points d'écran ; `s` : sa taille à cet endroit (1 au milieu, plus petit au loin) */
const vers = (x: number, y: number, h = 0) => { const s = LOIN / (LOIN - y * SIN - h * COS); return {x: MX + x * s, y: MY + (y * COS - h * SIN) * s, s}; };

// ---------- la peinture : un morceau de carte, une fois pour toutes ----------
const TEX = 8192, T0 = 128, DENS = TEX / TOUR;   // les images : 8 192 points par tour, à partir de la ligne 128
type Zone = {x0: number; y0: number; x1: number; y1: number; d: number};
const morceaux = (z: Zone): string[] => {
	if (z.d <= 2.7) return ['objets/monde-tout.webp'];
	const L = new Set<string>(); for (let i = Math.floor(((z.x0 / TOUR + 0.5) * TEX) / 2048); i <= Math.floor(((z.x1 / TOUR + 0.5) * TEX - 1) / 2048); i++) for (let j = Math.max(0, Math.floor((z.y0 * DENS + TEX / 2 - T0) / 2048)); j <= Math.min(2, Math.floor((z.y1 * DENS + TEX / 2 - T0 - 1) / 2048)); j++) L.add(`objets/monde-${((i % 4) + 4) % 4}-${j}.webp`);
	return [...L];
};
const relief = (x: CanvasRenderingContext2D, z: Zone) => {
	x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; const haut = (T0 - TEX / 2) / DENS;
	if (z.d <= 2.7) { const i = imageDe('objets/monde-tout.webp'); if (i) for (let n = Math.floor((z.x0 + TOUR / 2) / TOUR); n <= Math.floor((z.x1 + TOUR / 2) / TOUR); n++) x.drawImage(i, -TOUR / 2 + n * TOUR, haut, TOUR, (6144 / TEX) * TOUR); return; }
	const c = TOUR / 4; for (let i = Math.floor((z.x0 + TOUR / 2) / c); i <= Math.floor((z.x1 + TOUR / 2) / c); i++) for (let j = 0; j < 3; j++) { const m = imageDe(`objets/monde-${((i % 4) + 4) % 4}-${j}.webp`); if (m) x.drawImage(m, -TOUR / 2 + i * c - 0.15 / z.d, haut + j * c - 0.15 / z.d, c + 0.6 / z.d, c + 0.6 / z.d); }
};
const vus = (z: Zone, choix?: string[]): [Path2D, number, string][] => contours().flatMap((f) => { if (choix ? !choix.includes(f.nom) : f.nom === 'antarctica') return []; const L: [Path2D, number, string][] = []; for (let n = -2; n <= 2; n++) if (f.b[1][0] + n * TOUR > z.x0 - 2 && f.b[0][0] + n * TOUR < z.x1 + 2 && f.b[1][1] > z.y0 - 2 && f.b[0][1] < z.y1 + 2) L.push([f.d, n * TOUR, f.nom]); return L; });
const PEINTES = new Map<string, HTMLCanvasElement>();
const garder = (cle: string, faire: () => HTMLCanvasElement) => { let c = PEINTES.get(cle); if (c) { PEINTES.delete(cle); PEINTES.set(cle, c); return c; } c = faire(); PEINTES.set(cle, c);
	// on garde de quoi peindre deux vues et leurs pays, pas plus (la mémoire de l'ordinateur)
	let total = 0; for (const q of PEINTES.values()) total += q.width * q.height; for (const [k, q] of PEINTES) { if (total < 45e6 || k === cle) break; total -= q.width * q.height; PEINTES.delete(k); }
	return c; };
const neuve = (z: Zone, bord = 0) => { const c = toileDe((z.x1 - z.x0) * z.d + 2 * bord, (z.y1 - z.y0) * z.d + 2 * bord), x = c.getContext('2d')!; x.setTransform(z.d, 0, 0, z.d, bord - z.x0 * z.d, bord - z.y0 * z.d); return [c, x] as const; };
const cle = (z: Zone) => [z.x0, z.y0, z.x1, z.y1, z.d].map((v) => v.toFixed(2)).join();
/** le monde : la mer et ses fonds, puis les terres posées dessus, avec leur tranche, leur ombre et les frontières */
const peindreMonde = (z: Zone, fondu: boolean) => garder(cle(z), () => {
	const [c, x] = neuve(z), e = 1 / z.d, L = vus(z), terre = new Path2D(); L.forEach(([p, dx]) => terre.addPath(p, new DOMMatrix([1, 0, 0, 1, dx, 0]))); relief(x, z);
	x.strokeStyle = 'rgba(255,255,255,.17)'; x.lineWidth = 1.3 * e; for (let n = -1; n <= 1; n++) { x.save(); x.translate(n * TOUR, 0); x.stroke(GRILLE!); x.restore(); }
	x.save(); x.shadowColor = 'rgba(3,20,38,.62)'; x.shadowBlur = 9; x.shadowOffsetX = 5; x.shadowOffsetY = 9; x.fillStyle = '#6d5030'; x.fill(terre); x.restore();
	x.fillStyle = '#7b5c38'; for (let k = 4; k > 0; k--) { x.save(); x.translate(0, k * e); x.fill(terre); x.restore(); }
	x.save(); x.clip(terre); relief(x, z); x.lineJoin = 'round'; x.lineWidth = 3.4 * e; x.strokeStyle = 'rgba(255,252,235,.62)'; x.translate(0.9 * e, 0.9 * e); x.stroke(terre); x.translate(-2.2 * e, -2.2 * e); x.strokeStyle = 'rgba(60,34,8,.30)'; x.stroke(terre); x.restore();
	x.lineJoin = 'round'; x.strokeStyle = 'rgba(66,38,12,.60)'; x.lineWidth = 1.5 * e; L.forEach(([p, dx]) => { x.save(); x.translate(dx, 0); x.stroke(p); x.restore(); });
	// les bords d'une vue de près se fondent dans la vue d'ensemble
	if (fondu) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'destination-out'; const m = 90; for (const [ax, ay, bx, by, l, h, X, Y] of [[0, 0, m, 0, m, c.height, 0, 0], [c.width, 0, c.width - m, 0, m, c.height, c.width - m, 0], [0, 0, 0, m, c.width, m, 0, 0], [0, c.height, 0, c.height - m, c.width, m, 0, c.height - m]]) { const g = x.createLinearGradient(ax, ay, bx, by); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(X, Y, l, h); } }
	return c;
});
/** un pays choisi : sa face peinte de la couleur (le relief reste), et sa silhouette pour la tranche et l'ombre */
const PARTIES = new Map<string, [XY, XY][]>();
/** la place de chaque morceau d'un pays (la France et la Guyane, l'Espagne et les Canaries) : on ne peint que ceux qu'on voit */
const parties = (nom: string) => { let L = PARTIES.get(nom); if (!L) { const f = PAYS.find((q) => String(q.properties?.name || '').toLowerCase() === nom), g = geoPath(PLAT), G = f?.geometry; L = !G ? [] : G.type === 'MultiPolygon' ? G.coordinates.map((c: any) => g.bounds({type: 'Polygon', coordinates: c} as any) as [XY, XY]) : [g.bounds(f) as [XY, XY]]; PARTIES.set(nom, L!); } return L!; };
const peindrePays = (vue: Zone, nom: string, couleur: string) => {
	const L = vus(vue, [nom]), B = L.flatMap(([, dx]) => parties(nom).filter((b) => b[1][0] + dx > vue.x0 && b[0][0] + dx < vue.x1 && b[1][1] > vue.y0 && b[0][1] < vue.y1).map((b) => [b[0][0] + dx, b[0][1], b[1][0] + dx, b[1][1]])); if (!B.length) return null;
	const z: Zone = {x0: Math.max(vue.x0, Math.min(...B.map((b) => b[0])) - 2), y0: Math.max(vue.y0, Math.min(...B.map((b) => b[1])) - 2), x1: Math.min(vue.x1, Math.max(...B.map((b) => b[2])) + 2), y1: Math.min(vue.y1, Math.max(...B.map((b) => b[3])) + 2), d: vue.d}, e = 1 / z.d, forme = new Path2D(); L.forEach(([p, dx]) => forme.addPath(p, new DOMMatrix([1, 0, 0, 1, dx, 0])));
	const face = garder(cle(z) + nom + couleur, () => { const [c, x] = neuve(z, 24); x.save(); x.clip(forme); x.fillStyle = couleur; x.fillRect(z.x0 - 30, z.y0 - 30, z.x1 - z.x0 + 60, z.y1 - z.y0 + 60); x.globalCompositeOperation = 'multiply'; x.filter = 'grayscale(1) brightness(1.36) contrast(1.7)'; relief(x, z); x.filter = 'none'; x.globalCompositeOperation = 'screen'; x.globalAlpha = 0.16; x.filter = 'grayscale(1) contrast(1.9) brightness(.8)'; relief(x, z); x.restore(); x.lineJoin = 'round'; x.strokeStyle = '#fffdf2'; x.lineWidth = 4 * e; x.stroke(forme); return c; });
	const flanc = garder(cle(z) + nom + couleur + 'f', () => { const [c, x] = neuve(z, 24); x.fillStyle = x.strokeStyle = ton(couleur, Math.max(0.2, lch(couleur)[0] - 0.3), 0.95); x.lineWidth = 4 * e; x.lineJoin = 'round'; x.fill(forme); x.stroke(forme); return c; });
	const ombre = garder(cle(z) + nom + 'o', () => { const [c, x] = neuve(z, 24); x.filter = 'blur(7px)'; x.fillStyle = 'rgba(4,14,26,.55)'; x.fill(forme); return c; });
	return {z, face, flanc, ombre};
};
type Camera = [number, number, number];
/** une toile peinte, posée à sa place sur la carte (en vrais points d'écran : agrandie par une transformation, elle deviendrait floue) */
const Morceau: React.FC<{z: Zone; c: HTMLCanvasElement; cam: Camera; bord?: number; x?: number; y?: number; o?: number}> = ({z, c, cam: [cx, cy, k], bord = 0, x = 0, y = 0, o = 1}) => {
	const ref = useRef<HTMLCanvasElement>(null); useLayoutEffect(() => { const q = ref.current; if (!q) return; q.width = c.width; q.height = c.height; q.getContext('2d')!.drawImage(c, 0, 0); }, [c]);
	return <canvas ref={ref} style={{position: 'absolute', left: (z.x0 - bord / z.d - cx) * k + x, top: (z.y0 - bord / z.d - cy) * k + y, width: (c.width / z.d) * k, height: (c.height / z.d) * k, opacity: o}} />;
};

export const Carte: React.FC<{centre: XY; zoom?: number; zoomFin?: number; duree?: number; pays?: string[]; couleur?: string; trajet?: XY[]; trajetDebut?: number; trajetDuree?: number; points?: Point[]; titre?: string; vues?: Vue[]; suivre?: boolean; vehicule?: string}> = ({centre, zoom = 1, zoomFin, duree = 6, pays = [], couleur = ACCENT, trajet, trajetDebut = 0.8, trajetDuree = 3, points = [], titre, vues = [], suivre = true, vehicule = 'point'}) => {
	const t = useT(), long = Math.min(useDureePlan(), 60), choisis = useMemo(() => pays.map((p) => p.toLowerCase()), [pays.join('|')]);
	// ---- le trajet, une fois pour toutes (il longe le bord de la carte au lieu de sortir sur la table, quand il passe près d'un pôle) ----
	const pts = useMemo(() => { const L: XY[] = []; if (trajet) for (let i = 0; i < trajet.length - 1; i++) { const f = geoInterpolate(trajet[i], trajet[i + 1]); for (let s = i ? 1 : 0; s <= 40; s++) { const q = xy(f(s / 40) as XY), a = L[L.length - 1], y = borne(q[1], HAUT + 28, BAS - 28); L.push([a ? q[0] + TOUR * Math.round((a[0] - q[0]) / TOUR) : q[0], y]); } } return L; }, [JSON.stringify(trajet)]);
	const ou = (q: number): XY => { const i = borne(q) * (pts.length - 1), a = Math.floor(i), b = Math.min(pts.length - 1, a + 1), k = i - a; return [pts[a][0] + (pts[b][0] - pts[a][0]) * k, pts[a][1] + (pts[b][1] - pts[a][1]) * k]; };
	const part = (x: number) => doux((x - trajetDebut) / trajetDuree), p = part(t), bx = useMemo(() => pts.map((q) => q[0]), [pts]);
	// ---- la caméra ----
	const camera = (t: number): Camera => {
		let [cx, cy] = xy(centre), z = zoomFin ? zoom + (zoomFin - zoom) * doux(t / duree) : zoom * (1 + 0.05 * borne(t / duree));
		if (pts.length) cx += TOUR * Math.round((pts[0][0] - cx) / TOUR);
		for (const v of vues) {
			if (t < v.t) break;
			const k = doux((t - v.t) / 1.25), [nx, ny] = xy(v.centre), loin = Math.hypot(nx - cx, ny - cy) * Math.min(z, v.zoom);
			cx += (nx - cx) * k; cy += (ny - cy) * k; z = Math.exp(Math.log(z) * (1 - k) + Math.log(v.zoom) * k) * (1 - Math.min(0.45, loin / 2600) * Math.sin(Math.PI * k));
		}
		if (suivre && pts.length > 1 && !vues.length) {
			let mx = 0, my = 0; for (let i = 0; i < 12; i++) { const q = ou(part(t - i * 0.08)); mx += q[0] / 12; my += q[1] / 12; }
			const f = 0.45 * doux(t / 1); cx += borne((mx - cx) * f, -110 / z, 110 / z); cy += borne((my - cy) * f, -130 / z, 130 / z);
			// le voyageur ne sort jamais de l'image
			cx += mx - cx - borne(mx - cx, -300 / z, 300 / z); cy += my - cy - borne(my - cy, -330 / z, 330 / z);
			// arrivé : la caméra recule juste assez pour montrer le trajet entier, du départ à l'arrivée
			const X = bx, Y = pts.map((q) => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), zt = Math.min(z, 720 / Math.max(1, x1 - x0), 700 / Math.max(1, y1 - y0)), k = doux((t - trajetDebut - trajetDuree - 0.1) / 1.3);
			if (k > 0) { const w = z; z = Math.exp(Math.log(w) * (1 - k) + Math.log(zt) * k); cx += ((x0 + x1) / 2 - cx) * k; cy += ((y0 + y1) / 2 - cy) * k; }
		}
		return [cx, cy, z * (0.86 + 0.14 * pose((t + 0.1) / 0.9))];
	};
	const cam = camera(t), [cx, cy, z] = cam, boite = (x: number, y: number, l: number, h: number): React.CSSProperties => ({position: 'absolute', left: (x - cx) * z, top: (y - cy) * z, width: l * z, height: h * z});
	// la planche fait un tour de terre, autour de ce que la vidéo montre : jamais un trajet coupé
	const gauche = useMemo(() => (pts.length ? (Math.min(...bx) + Math.max(...bx)) / 2 : xy(centre)[0]) - TOUR / 2, [pts, centre.join()]), [g0, g1] = [gauche, gauche + TOUR];
	const tout: Zone = {x0: g0, y0: HAUT, x1: g1, y1: BAS, d: 2};
	// ---- les vues de près : là où la caméra passe, la carte se peint à sa vraie finesse (au plus 9 millions de points chacune) ----
	const zones = useMemo(() => {
		const L: (Zone & {t: number})[] = []; let fin: Zone | null = null;
		for (let s = 0; s <= long + 0.05; s += 0.1) {
			const [x, y, q] = camera(s); if (q < 2.1) { fin = null; continue; }
			const v = {x0: Math.max(g0, x - 760 / q), x1: Math.min(g1, x + 760 / q), y0: Math.max(HAUT, y - 1660 / q), y1: Math.min(BAS, y + 870 / q)};
			if (fin && v.x0 >= fin.x0 - 1 && v.x1 <= fin.x1 + 1 && v.y0 >= fin.y0 - 1 && v.y1 <= fin.y1 + 1 && q <= fin.d * 1.5) continue;
			let zm = q; for (let u = s; u < Math.min(long, s + 2.5); u += 0.25) zm = Math.max(zm, camera(u)[2]);
			const d = Math.min(zm, 7), [ex, ey] = camera(Math.min(long, s + 1.6)), mx = borne(ex - x, -500 / d, 500 / d) / 2, my = borne(ey - y, -500 / d, 500 / d) / 2, X = x + mx, Y = y + my, l = Math.min(1320 / d, 760 / q + 260 / d), h = Math.min(2150 / d, 1660 / q + 220 / d), b = Math.min(1200 / d, 870 / q + 220 / d);
			fin = {x0: Math.max(g0, X - l), x1: Math.min(g1, X + l), y0: Math.max(HAUT, Y - h), y1: Math.min(BAS, Y + b), d}; L.push({...fin, t: s});
		}
		return L;
	}, [centre.join(), zoom, zoomFin, duree, JSON.stringify(vues), pts, trajetDebut, trajetDuree, suivre, long, g0]);
	let actuelle: Zone | null = null; if (z >= 1.9) for (const q of zones) if (q.t <= t + 0.001 || !actuelle) actuelle = q;
	const pret = useImages(useMemo(() => ['objets/monde-tout.webp', ...(actuelle ? morceaux(actuelle) : [])], [actuelle && cle(actuelle)])); contours();
	// la vue de près suffit quand elle couvre tout l'écran
	const seule = !!actuelle && z / actuelle.d > 0.47 && ([[-760, -1650], [760, -1650], [-560, 870], [560, 870]] as XY[]).every(([x, y]) => { const a = actuelle!, m = 92 / a.d, X = cx + x / z, Y = cy + y / z; return (X > a.x0 + m || a.x0 <= g0) && (X < a.x1 - m || a.x1 >= g1) && (Y > a.y0 + m || a.y0 <= HAUT) && (Y < a.y1 - m || a.y1 >= BAS); });
	const fond = pret && !seule ? peindreMonde(tout, false) : null, pres = pret && actuelle ? peindreMonde(actuelle, true) : null, zp: Zone = actuelle || tout;
	const ecran = (q: XY, h = 0) => vers((q[0] - cx) * z, (q[1] - cy) * z, h);
	// un point se montre là où passe le trajet, sinon au plus près du milieu de l'écran
	const pose3 = (q: XY): XY => { let m: XY = [q[0] + TOUR * Math.round((cx - q[0]) / TOUR), q[1]], d = 60; for (const a of pts) { const n = Math.round((a[0] - q[0]) / TOUR), e = Math.hypot(a[0] - q[0] - n * TOUR, a[1] - q[1]); if (e < d) { d = e; m = [q[0] + n * TOUR, q[1]]; } } return m; };
	// ---- le fil de laine ----
	const fil: React.ReactNode[] = []; let mobile: React.ReactNode = null; const K = 13 * Math.min(1.25, 0.8 + 0.12 * z);
	if (pts.length > 1 && p > 0) {
		const n = Math.floor(p * (pts.length - 1)) + 1, L = [...pts.slice(0, n), ou(p)].map((q) => ecran(q, 3)), d = L.map((q, i) => (i ? 'L' : 'M') + q.x.toFixed(1) + ',' + q.y.toFixed(1)).join(''), s = L[L.length - 1].s;
		const trait = (c: string, l: number, plus: React.SVGProps<SVGPathElement> = {}) => <path key={c + l} d={d} fill="none" stroke={c} strokeWidth={l * s} strokeLinecap="round" strokeLinejoin="round" {...plus} />;
		fil.push(trait('rgba(5,18,32,.42)', K * 1.1, {transform: 'translate(7 11)'}), trait('#8e1220', K * 1.12), trait('#e5313f', K * 0.86), trait('#ff8f8a', K * 0.26, {strokeDasharray: `${K * 0.5} ${K * 0.62}`, strokeLinecap: 'butt', transform: `translate(${-K * 0.13} ${-K * 0.16})`}));
		const B = ou(p), A = ou(Math.max(0, p - 0.012)), a0 = ecran(A), h = vehicule === 'avion' ? 120 : vehicule === 'point' ? 34 : 0, sol = ecran(B), q = ecran(B, h * (p < 1 ? 1 : vehicule === 'point' ? 0 : 0.3)), angle = (Math.atan2(sol.y - a0.y, sol.x - a0.x) * 180) / Math.PI, roule = p > 0 && p < 1, T = (vehicule === 'point' ? 120 : 190) * q.s;
		const e = vehicule === 'avion' ? '✈️' : vehicule === 'bateau' ? '⛵' : vehicule;
		const pris = Math.min(1, ...points.filter((pt, i) => t > (pt.t ?? 0.2 + i * 0.4) + 0.05).map((pt) => { const o = ecran(pose3(xy([pt.lon, pt.lat]))); return Math.hypot(o.x - sol.x, o.y - sol.y) / 70; }));
		mobile = vehicule === 'point' ? <div style={{position: 'absolute', left: 0, top: 0, transform: `translate(${q.x.toFixed(2)}px, ${q.y.toFixed(2)}px) scale(${(0.72 * q.s * pris).toFixed(4)})`}}><PieceLibre nom="epingle" teintes={['#e5313f', '#dfe5ee']} style={{position: 'absolute', left: -140, top: -252.4}} /></div>
			: <>
				<OmbreSol l={T * (vehicule === 'avion' ? 0.62 : 0.82)} h={T * 0.2} force={vehicule === 'avion' ? 0.42 : 0.5} style={{left: sol.x - T * (vehicule === 'avion' ? 0.31 : 0.41) + (vehicule === 'avion' ? 26 : 0), top: sol.y - T * 0.08 + (vehicule === 'avion' ? 30 : 0)}} />
				{fichierEmo(e) ? <Emo e={e} taille={T} style={{position: 'absolute', left: q.x - T / 2, top: q.y - T * (vehicule === 'avion' ? 0.5 : 0.9), transformOrigin: vehicule === 'avion' ? '50% 50%' : '50% 92%', transform: vehicule === 'avion' ? `rotate(${(angle + 45).toFixed(2)}deg)` : `scaleX(${Math.abs(angle) > 90 && vehicule !== 'bateau' ? -1 : 1}) translateY(${roule ? (-5 * Math.abs(Math.sin(t * 7))).toFixed(1) : 0}px) rotate(${(roule ? 5 * Math.sin(t * 5) : 1.5 * Math.sin(t * 1.6)).toFixed(2)}deg)`}} /> : null}
			</>;
	}
	const mil = g0 + TOUR / 2, OBJ: [string, number, number, number][] = [['📚', -430, 250, 330], ['🧭', -70, 290, 250], ['🔍', 330, 230, 250], ['🕯️', 600, 210, 250], ['📜', -760, 330, 260], ['🗝️', 170, 480, 200], ['🌍', -600, HAUT - BAS - 90, 260], ['⏳', 560, HAUT - BAS - 80, 220]];
	const H = 15, plaques: {x: number; y: number; w: number}[] = [];
	return (
		<AbsoluteFill style={{background: '#241207', overflow: 'hidden'}}>
			<div style={{position: 'absolute', left: MX, top: MY, width: 0, height: 0, transformOrigin: '0 0', transform: `perspective(${LOIN}px) rotateX(${PENCHE}deg)`}}>
				{z < 2.6 && <div style={{...boite(g0 - 1500, HAUT - 1700, TOUR + 3000, 4200), background: `url(${staticFile('objets/bois-table.webp')}) 0 0 / ${(900 * z).toFixed(2)}px ${(900 * z).toFixed(2)}px`}} />}
				{/* le cadre de la planche, sa tranche et son ombre sur la table */}
				<div style={{...boite(g0 - BORD, HAUT - BORD, TOUR + 2 * BORD, BAS - HAUT + 2 * BORD + 16), borderRadius: 8 * z, background: '#5b3413', boxShadow: '14px 26px 34px rgba(0,0,0,.6)'}} />
				<div style={{...boite(g0 - BORD, HAUT - BORD, TOUR + 2 * BORD, BAS - HAUT + 2 * BORD), borderRadius: 7 * z, background: 'linear-gradient(180deg, #f0cf86, #c9973f 4%, #b98431 50%, #c9973f 96%, #dcb565)', boxShadow: 'inset 0 0 0 1.5px rgba(255,240,200,.65)'}} />
				<div style={{...boite(g0 - 4, HAUT - 4, TOUR + 8, BAS - HAUT + 8), background: '#3c2208'}} />
				{fond && <Morceau z={tout} c={fond} cam={cam} />}
				{pres && actuelle && <Morceau z={actuelle} c={pres} cam={cam} o={borne((z / actuelle.d - 0.3) / 0.16)} />}
				{/* les pays choisis se soulèvent de la carte, l'un après l'autre */}
				{pret && choisis.map((nom, i) => { const k = rebond(borne((t + 0.12 - i * 0.22) / 0.5)); if (k <= 0 || !vus(zp, [nom]).length) return null; const q = peindrePays(zp, nom, couleur), e = H * k; return !q ? null : (
					<React.Fragment key={nom}>
						<Morceau z={q.z} c={q.ombre} cam={cam} bord={24} x={e * 0.8} y={e * 1.1} />
						{[0, 0.2, 0.4, 0.6, 0.8].map((v) => <Morceau key={v} z={q.z} c={q.flanc} cam={cam} bord={24} y={-e * v} />)}
						<Morceau z={q.z} c={q.face} cam={cam} bord={24} y={-e} o={borne(k * 1.6)} />
					</React.Fragment>); })}
			</div>
			{z < 2 && OBJ.map(([e, x, y, T], i) => { const q = ecran([mil + x, BAS + y]), l = T * z * q.s; return q.x < -l || q.x > 1080 + l || q.y > 1920 + l ? null : <React.Fragment key={i}><OmbreSol l={l * 0.86} h={l * 0.22} force={0.7} style={{left: q.x - l * 0.38, top: q.y - l * 0.11}} /><Emo e={e} taille={l} style={{position: 'absolute', left: q.x - l / 2, top: q.y - l * 0.94}} /></React.Fragment>; })}
			<svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>{fil}</svg>
			{points.map((pt, i) => { const q = ecran(pose3(xy([pt.lon, pt.lat])), 3), u = t - (pt.t ?? 0.2 + i * 0.4), c = borne((u + 0.08) / 0.24); if (u < -0.08 || q.x < -30 || q.x > 1110) return null; const v = u - 0.16, plie = v > 0 ? 9 * Math.exp(-v * 7) * Math.sin(v * 34) : 0; return (
				<div key={i} style={{position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', transform: `translate(${q.x.toFixed(2)}px, ${(q.y - 900 * (1 - c * c)).toFixed(2)}px) rotate(${plie.toFixed(2)}deg) scale(${(0.92 * q.s).toFixed(4)})`}}><PieceLibre nom="epingle" teintes={[couleur === '#e5313f' ? '#ffd23f' : couleur, '#dfe5ee']} style={{position: 'absolute', left: -140, top: -252.4}} /></div>); })}
			{mobile}
			{points.map((pt, i) => {
				const q = ecran(pose3(xy([pt.lon, pt.lat])), 3), u = t - (pt.t ?? 0.2 + i * 0.4); if (u < 0.1 || q.x < -30 || q.x > 1110) return null;
				const w = Math.min(620, pt.nom.length * 27 + 74), tete = q.y - 139 * q.s, borneX = (x: number, y: number) => borne(x, w / 2 + 40, (y > 800 ? 940 : 1040) - w / 2), sommet = titre ? 345 : 196;
				const ici: XY[] = [[borneX(q.x + 14, tete - 130), tete - 128], [q.x + 66 * q.s + w / 2, tete - 40], [q.x - 66 * q.s - w / 2, tete - 40], [borneX(q.x + 14, q.y + 34), q.y + 26], [borneX(q.x + 14, tete - 230), tete - 230]];
				const libre = ([x, y]: XY) => y >= sommet && x - w / 2 >= 36 && x + w / 2 <= (y > 800 ? 944 : 1044) && !plaques.some((o) => Math.abs(o.x - x) < (o.w + w) / 2 + 8 && Math.abs(o.y - y) < 96) && !points.some((o, j) => { if (j === i) return false; const v = ecran(pose3(xy([o.lon, o.lat])), 3); return Math.abs(v.x - x) < w / 2 + 44 && v.y - 185 * v.s < y + 88 && v.y > y; });
				const [x, y0] = ici.find(libre) || ici[0], y = Math.max(sommet, y0); plaques.push({x, y, w});
				return <div key={i} style={{position: 'absolute', left: x, top: y, width: 0, display: 'flex', justifyContent: 'center', transformOrigin: '0 150%', transform: `scale(${rebond(borne((u - 0.1) / 0.36)).toFixed(4)})`}}><Plaque teinte="#ffffff" e={0.4} contenu={{padding: '10px 28px 15px', whiteSpace: 'nowrap', fontFamily: INTER, fontWeight: 900, fontSize: tailleQuiTient(pt.nom, 560, 46, 1), lineHeight: 1.05, color: '#13202e'}}>{pt.nom}</Plaque></div>;
			})}
			{titre && <div style={{position: 'absolute', left: 0, width: 1080, top: 196, display: 'flex', justifyContent: 'center', transform: `translateY(${(-260 * (1 - pose((t + 0.4) / 0.5))).toFixed(1)}px)`}}><Plaque teinte="#12283c" contenu={{padding: '20px 44px 27px', maxWidth: 960, boxSizing: 'border-box', whiteSpace: 'normal', textAlign: 'center', textWrap: 'balance', fontFamily: INTER, fontWeight: 900, fontSize: tailleQuiTient(titre, 860, 62, 2), lineHeight: 1.12, color: '#fff'} as React.CSSProperties}>{titre}</Plaque></div>}
		</AbsoluteFill>
	);
};
