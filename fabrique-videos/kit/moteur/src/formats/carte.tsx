// Carte animée : la carte du monde, des pays en couleur, un trajet qui se dessine, des points nommés, une caméra qui voyage.
// Les pays se nomment en anglais comme dans « world-atlas » (ex. « France », « Germany », « United States of America »).
// 3.34 : les contours se calculent une seule fois, la caméra se déplace au-dessus (avant : 240 pays recalculés à chaque image). Elle
// plonge sur le lieu, suit le bout du trajet, et vole d'une vue à l'autre avec `vues`. La terre est ronde : un trajet qui traverse le
// Pacifique passe d'un bord à l'autre sans se couper, et la dernière image montre le trajet entier.
import React, {useMemo} from 'react';
import {AbsoluteFill} from 'remotion';
import {geoGraticule10, geoInterpolate, geoMercator, geoPath} from 'd3-geo';
import {PAYS_GEO} from './pays';
import {INTER, useT} from './base';
import {TitreVivant, borne, doux, pose, rebond} from '../vie';

const PAYS: any[] = PAYS_GEO;   // la Crimée avec l'Ukraine (formats/pays.ts)
type Point = {nom: string; lon: number; lat: number; t?: number};
type Vue = {t: number; centre: [number, number]; zoom: number};
const PLAT = geoMercator().scale(260).translate([0, 0]), DEMI = 260 * Math.PI, TOUR = 2 * DEMI, xy = (p: [number, number]) => (PLAT(p) || [0, 0]) as [number, number];
let CONTOURS: {nom: string; d: string; b: [[number, number], [number, number]]}[] | null = null, GRILLE = '';
const contours = () => {
	if (!CONTOURS) { const g = geoPath(PLAT); CONTOURS = PAYS.map((f) => ({nom: String(f.properties?.name || '').toLowerCase(), d: g(f) || '', b: g.bounds(f)})); GRILLE = g(geoGraticule10()) || ''; }
	return CONTOURS;
};
const NUAGES = [[-300, -420, 1.2], [420, 160, 1.5], [-520, 520, 1.1], [240, 760, 1.3]];
const AVION = 'M50 2c4 0 7 6 7 16v18l38 24v9L57 57v22l12 10v7l-19-6-19 6v-7l12-10V57L5 69v-9l38-24V18C43 8 46 2 50 2Z', BATEAU = 'M50 4l26 44H54v10h34L76 84H24L12 58h34V48H24Z';
export const Carte: React.FC<{centre: [number, number]; zoom?: number; zoomFin?: number; duree?: number; pays?: string[]; couleur?: string; trajet?: [number, number][]; trajetDebut?: number; trajetDuree?: number; points?: Point[]; titre?: string; vues?: Vue[]; suivre?: boolean; vehicule?: 'point' | 'avion' | 'bateau'}> = ({centre, zoom = 1, zoomFin, duree = 6, pays = [], couleur = '#ffc23f', trajet, trajetDebut = 0.8, trajetDuree = 3, points = [], titre, vues = [], suivre = true, vehicule = 'point'}) => {
	const t = useT(), C = contours(), choisis = useMemo(() => pays.map((p) => p.toLowerCase()), [pays.join('|')]);
	// ---- le trajet, une fois pour toutes ----
	const pts = useMemo(() => { const L: [number, number][] = []; if (trajet) for (let i = 0; i < trajet.length - 1; i++) { const f = geoInterpolate(trajet[i], trajet[i + 1]); for (let s = i ? 1 : 0; s <= 40; s++) { const q = xy(f(s / 40) as [number, number]), a = L[L.length - 1]; L.push(a ? [q[0] + TOUR * Math.round((a[0] - q[0]) / TOUR), q[1]] : q); } } return L; }, [JSON.stringify(trajet)]);
	const ou = (q: number): [number, number] => { const i = borne(q) * (pts.length - 1), a = Math.floor(i), b = Math.min(pts.length - 1, a + 1), k = i - a; return [pts[a][0] + (pts[b][0] - pts[a][0]) * k, pts[a][1] + (pts[b][1] - pts[a][1]) * k]; };
	const part = (x: number) => doux((x - trajetDebut) / trajetDuree), p = part(t);
	// ---- la caméra ----
	let [cx, cy] = xy(centre), z = zoomFin ? zoom + (zoomFin - zoom) * doux(t / duree) : zoom * (1 + 0.05 * borne(t / duree));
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
		const X = pts.map((q) => q[0]), Y = pts.map((q) => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), zt = Math.min(z, 740 / Math.max(1, x1 - x0), 760 / Math.max(1, y1 - y0)), k = doux((t - trajetDebut - trajetDuree - 0.1) / 1.3);
		if (k > 0) { const w = z; z = Math.exp(Math.log(w) * (1 - k) + Math.log(zt) * k); cx += ((x0 + x1) / 2 - cx) * k; cy += ((y0 + y1) / 2 - cy) * k; }
	}
	z *= 0.86 + 0.14 * pose((t + 0.1) / 0.9);
	const ecran = ([x, y]: [number, number]): [number, number] => [540 + (x - cx) * z, 1000 + (y - cy) * z];
	// les tours de terre visibles : la carte se répète à droite et à gauche, il n'y a jamais de bord
	const tours: number[] = []; for (let n = Math.floor((cx - 560 / z + DEMI) / TOUR); n <= Math.floor((cx + 560 / z + DEMI) / TOUR); n++) tours.push(n);
	const vu = (b: [[number, number], [number, number]], n = 0) => { const [x0, y0] = ecran([b[0][0] + n * TOUR, b[0][1]]), [x1, y1] = ecran([b[1][0] + n * TOUR, b[1][1]]); return x1 > -20 && x0 < 1100 && y1 > -20 && y0 < 1940; };
	const plan = (n: number) => `translate(${(540 - (cx - n * TOUR) * z).toFixed(2)} ${(1000 - cy * z).toFixed(2)}) scale(${z.toFixed(5)})`;
	// un point se montre dans le tour où passe le trajet, sinon dans celui qui est à l'écran
	const pres = (q: [number, number]): [number, number] => { let m: [number, number] = [q[0] + TOUR * Math.round((cx - q[0]) / TOUR), q[1]], d = 60; for (const a of pts) { const n = Math.round((a[0] - q[0]) / TOUR), e = Math.hypot(a[0] - q[0] - n * TOUR, a[1] - q[1]); if (e < d) { d = e; m = [q[0] + n * TOUR, q[1]]; } } return m; };
	let trace = null;
	if (pts.length > 1 && p > 0) {
		const bout = ou(p), n = Math.floor(p * (pts.length - 1)) + 1, L = [...pts.slice(0, n), bout].map(ecran), B = L[L.length - 1], A = ecran(ou(Math.max(0, p - 0.012))), angle = (Math.atan2(B[1] - A[1], B[0] - A[0]) * 180) / Math.PI;
		const d = L.map((q, i) => (i === 0 ? 'M' : 'L') + q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(''), bat = (t * 1.3) % 1;
		trace = <>
			<path d={d} fill="none" stroke={couleur} strokeWidth={26} strokeLinecap="round" strokeLinejoin="round" opacity={0.28} />
			<path d={d} fill="none" stroke="#fff" strokeWidth={13} strokeLinecap="round" strokeDasharray="2 26" strokeDashoffset={(-t * 34).toFixed(1)} />
			<g transform={`translate(${B[0].toFixed(1)} ${B[1].toFixed(1)})`}>
				<circle r={22 + 46 * bat} fill="none" stroke={couleur} strokeWidth={7 * (1 - bat)} opacity={1 - bat} />
				{vehicule === 'point' ? <circle r={21} fill={couleur} stroke="#fff" strokeWidth={6} />
					: <g transform={`rotate(${vehicule === 'avion' ? angle + 90 : 0}) scale(${vehicule === 'bateau' && Math.abs(angle) > 90 ? -1 : 1} 1)`}><path d={vehicule === 'avion' ? AVION : BATEAU} transform="translate(-46 -46) scale(0.92)" fill="#fff" stroke="#0b2338" strokeWidth={5} strokeLinejoin="round" /></g>}
			</g>
		</>;
	}
	return (
		<AbsoluteFill style={{background: 'radial-gradient(1300px 1300px at 50% 45%, #1f5c8d 0%, #0b2338 75%)'}}>
			<svg width={1080} height={1920}>
				{tours.map((n) => <g key={n} transform={plan(n)}>
					<path d={GRILLE} fill="none" stroke="#9fd0f5" strokeWidth={1.4} vectorEffect="non-scaling-stroke" opacity={0.14} />
					{/* sans l'Antarctique : sa bande blanche passait sous les sous-titres, avec un bord coupé net */}
					{C.map((f, i) => ((f.nom !== 'antarctica' || choisis.includes(f.nom)) && vu(f.b, n) ? <path key={i} d={f.d} fill="#e9e3d4" fillOpacity={0.93} stroke="#0b2338" strokeWidth={1.2} vectorEffect="non-scaling-stroke" /> : null))}
				</g>)}
				{/* les pays choisis se soulèvent de la carte, l'un après l'autre */}
				{tours.map((n) => C.filter((f) => choisis.includes(f.nom) && vu(f.b, n)).map((f) => { const k = rebond(borne((t - 0.05 - choisis.indexOf(f.nom) * 0.22) / 0.5)), h = 11 * k; return k <= 0 ? null : (
					<g key={n + f.nom}>
						<g transform={`translate(0 ${(h * 0.6).toFixed(2)})`}><path d={f.d} transform={plan(n)} fill="#061624" opacity={0.5} /></g>
						{[0, 0.5].map((e) => <g key={e} transform={`translate(0 ${(-h * e).toFixed(2)})`}><path d={f.d} transform={plan(n)} fill={couleur} /><path d={f.d} transform={plan(n)} fill="#000" opacity={0.42} /></g>)}
						<g transform={`translate(0 ${(-h).toFixed(2)})`}><path d={f.d} transform={plan(n)} fill={couleur} fillOpacity={borne(k * 1.6)} stroke="#fff" strokeOpacity={0.55 + 0.35 * Math.sin(t * 4)} strokeWidth={3} vectorEffect="non-scaling-stroke" strokeLinejoin="round" /></g>
					</g>); }))}
				{trace}
				{points.map((pt, i) => {
					const q = ecran(pres(xy([pt.lon, pt.lat]))), u = t - (pt.t ?? 0.2 + i * 0.4), chute = borne((u + 0.08) / 0.26); if (u < -0.08 || q[0] < -30 || q[0] > 1110) return null;
					const k = rebond(borne((u - 0.14) / 0.35)), w = pt.nom.length * 24 + 56, bas = q[1] > 860, dx = borne(q[0], w / 2 + 40, (bas ? 940 : 1040) - w / 2) - q[0], onde = u > 0.18 ? ((u - 0.18) * 0.7) % 1 : -1;
					return <g key={i} transform={`translate(${q[0].toFixed(1)} ${q[1].toFixed(1)})`}>
						{onde >= 0 && <ellipse rx={18 + 62 * onde} ry={(18 + 62 * onde) * 0.62} fill="none" stroke="#ff5d5d" strokeWidth={8 * (1 - onde)} opacity={1 - onde} />}
						<g transform={`translate(0 ${(-420 * (1 - chute * chute)).toFixed(1)})`}><circle r={18} fill="#ff5d5d" stroke="#fff" strokeWidth={6} /></g>
						<g transform={`translate(${dx.toFixed(1)} -46) scale(${k.toFixed(4)})`}><rect x={-w / 2} y={-40} width={w} height={70} rx={22} fill="rgba(8,14,28,.86)" />
							<text textAnchor="middle" y={9} fontFamily={INTER} fontWeight={800} fontSize={42} fill="#fff">{pt.nom}</text></g>
					</g>;
				})}
				{/* des nuages passent entre la caméra et la carte : plus près, donc plus vite */}
				<defs><radialGradient id="nuage-carte"><stop offset="0" stopColor="#fff" stopOpacity={0.2} /><stop offset="0.6" stopColor="#fff" stopOpacity={0.07} /><stop offset="1" stopColor="#fff" stopOpacity={0} /></radialGradient></defs>
				{NUAGES.map(([x, y, s], i) => <ellipse key={i} cx={((x + t * 38 - cx * z * 0.5 + 900 + 4000) % 2000) - 460} cy={960 + y - cy * z * 0.4} rx={420 * s} ry={150 * s} fill="url(#nuage-carte)" />)}
			</svg>
			<AbsoluteFill style={{background: 'radial-gradient(95% 70% at 50% 50%, transparent 55%, rgba(4,12,24,.55) 100%)'}} />
			{titre && <AbsoluteFill style={{alignItems: 'center', paddingTop: 190}}><div style={{background: 'rgba(0,0,0,.6)', borderRadius: 28, padding: '18px 36px', maxWidth: 960, textAlign: 'center', fontFamily: INTER, fontWeight: 900, fontSize: 60, lineHeight: 1.12, color: '#fff'}}><TitreVivant texte={titre} t={t + 0.25} /></div></AbsoluteFill>}
		</AbsoluteFill>
	);
};
