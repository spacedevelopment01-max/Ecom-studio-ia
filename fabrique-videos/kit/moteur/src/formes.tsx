// Les formes en relief : n'importe quel contour (une forme, une flèche, une icône, une part de graphique) devient un objet épais, éclairé
// d'en haut à gauche, avec sa tranche et son ombre portée. Jamais une lueur. Calculées une fois, puis seulement déplacées (../relief).
import React, {useLayoutEffect, useRef, useState} from 'react';
import {Relief, mouler, toileDe} from './relief';
import type {Matiere, Volume} from './relief';

type Moule = {c: HTMLCanvasElement; x: number; y: number; res: number};
type Boite = [number, number, number, number];
const MOULES = new Map<string, Moule>(), borne = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const cleDe = (v: Volume) => [v.couleur, v.cote, v.ep, v.biseau, v.matiere, v.ombre].join(',');
/** une silhouette dessinée par `dessiner` (en blanc, dans `boite` = x, y, largeur, hauteur) et son volume. `res` : 1 = au point près ;
 *  `garder` : faux pour une forme qui change à chaque image */
export const moule = (cle: string, boite: Boite, dessiner: (x: CanvasRenderingContext2D) => void, v: Volume, res = 1, garder = true): Moule => {
	const nom = `${cle}|${boite.map((q) => q.toFixed(1)).join(',')}|${cleDe(v)}|${res}`, deja = MOULES.get(nom); if (deja) return deja;
	const ep = v.ep ?? 12, ombre = v.ombre ?? 14, m = 6, l = Math.ceil((boite[2] + 2 * m + ombre * 1.5) * res), h = Math.ceil((boite[3] + 2 * m + ep + ombre * 1.7 + 8) * res), a = toileDe(l, h), x = a.getContext('2d', {willReadFrequently: true})!;
	x.setTransform(res, 0, 0, res, (m - boite[0]) * res, (m - boite[1]) * res); x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = x.lineJoin = 'round'; dessiner(x); x.setTransform(1, 0, 0, 1, 0, 0);
	const R = {c: mouler(a, {...v, ep: ep * res, ombre: ombre * res, biseau: (v.biseau ?? 8) * res}, m * res, boite[3] * res), x: boite[0] - m, y: boite[1] - m, res}; if (garder) MOULES.set(nom, R); return R;
};

// ---------- mesurer un tracé (le « d » d'un chemin SVG) ----------
type Mesure = {p: SVGPathElement; L: number; b: Boite};
const MESURES = new Map<string, Mesure>();
export const mesurer = (d: string): Mesure => {
	const deja = MESURES.get(d); if (deja) return deja;
	const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); const L = p.getTotalLength(), n = 180; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
	for (let i = 0; i <= n; i++) { const q = p.getPointAtLength((L * i) / n); x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
	const R: Mesure = {p, L, b: [x0, y0, x1 - x0, y1 - y0]}; if (MESURES.size > 400) MESURES.clear(); MESURES.set(d, R); return R;
};
/** le point atteint quand un tracé est fait à `k` (de 0 à 1) */
export const pointSur = (d: string, k: number): [number, number] => { const M = mesurer(d), q = M.p.getPointAtLength(M.L * borne(k)); return [q.x, q.y]; };
const union = (B: Boite[], g: number): Boite => { const x0 = Math.min(...B.map((b) => b[0])) - g, y0 = Math.min(...B.map((b) => b[1])) - g, x1 = Math.max(...B.map((b) => b[0] + b[2])) + g, y1 = Math.max(...B.map((b) => b[1] + b[3])) + g; return [x0, y0, x1 - x0, y1 - y0]; };

/** une bille pleine (la tête d'un trait, un point, un clou) */
export const bille = (r: number, couleur: string, ombre = r * 0.5) => moule(`bille${r}`, [-r, -r, 2 * r, 2 * r], (x) => { x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); }, {couleur, ep: r * 0.16, biseau: r * 0.96, ombre});
/** pose un moule sur une toile */
const montrer = (c: HTMLCanvasElement | null, M: Moule) => { if (!c) return; c.width = M.c.width; c.height = M.c.height; c.style.left = `${M.x}px`; c.style.top = `${M.y}px`; c.style.width = `${M.c.width / M.res}px`; c.style.height = `${M.c.height / M.res}px`; c.getContext('2d')!.drawImage(M.c, 0, 0); };
const TOILE: React.CSSProperties = {position: 'absolute', pointerEvents: 'none', maxWidth: 'none'};

export const Bille: React.FC<{r: number; couleur: string; ombre?: number; style?: React.CSSProperties}> = ({r, couleur, ombre, style}) => {
	const ref = useRef<HTMLCanvasElement>(null); useLayoutEffect(() => montrer(ref.current, bille(r, couleur, ombre)), [r, couleur, ombre]);
	return <div style={{position: 'absolute', width: 0, height: 0, ...style}}><canvas ref={ref} style={TOILE} /></div>;
};
/** une forme épaisse : `d` = son contour (centré sur 0, 0), `echelle` = combien de points vaut 1 ; `tourne` : sa rotation, sans que la
 *  lumière tourne avec elle ; `change` : vrai tant que le contour change à chaque image */
export const FormeRelief: React.FC<{d: string; echelle?: number; v: Volume; tourne?: number; change?: boolean; style?: React.CSSProperties; children?: React.ReactNode}> = ({d, echelle = 1, v, tourne = 0, change = false, style, children}) => {
	const ref = useRef<HTMLCanvasElement>(null), res = change ? 0.6 : 1;
	useLayoutEffect(() => {
		const b = mesurer(d).b, r = Math.hypot(Math.max(Math.abs(b[0]), Math.abs(b[0] + b[2])), Math.max(Math.abs(b[1]), Math.abs(b[1] + b[3]))) * echelle, B: Boite = tourne ? [-r, -r, 2 * r, 2 * r] : [b[0] * echelle, b[1] * echelle, b[2] * echelle, b[3] * echelle];
		montrer(ref.current, moule(`f${d}|${echelle}|${tourne.toFixed(1)}`, B, (x) => { x.rotate(tourne * Math.PI / 180); x.scale(echelle, echelle); x.fill(new Path2D(d), 'evenodd'); }, v, res, !change));
	}, [d, echelle, cleDe(v), tourne, res]);
	return <div style={{position: 'absolute', width: 0, height: 0, ...style}}><canvas ref={ref} style={TOILE} />{children}</div>;
};
/** un trait épais (une corde, un tube) qui se pose le long d'un ou de plusieurs tracés : `k` = où il en est, de 0 à 1, tracé par tracé.
 *  Pendant qu'il avance, une bille roule à sa tête. `echelle` : combien de points vaut 1 dans les tracés */
export const TraitRelief: React.FC<{traits: string[]; k: number[]; epaisseur: number; v: Volume; echelle?: number; tete?: boolean; style?: React.CSSProperties}> = ({traits, k, epaisseur, v, echelle = 1, tete = true, style}) => {
	const ref = useRef<HTMLCanvasElement>(null), ici = k.map((q) => borne(q).toFixed(4)).join(',');
	useLayoutEffect(() => {
		const c = ref.current; if (!c) return; const e = epaisseur / echelle, B = union(traits.map((d) => mesurer(d).b), e / 2).map((q) => q * echelle) as Boite, ep = v.ep ?? 12, ombre = v.ombre ?? 14;
		const M = moule(`t${traits.join('~')}|${epaisseur}|${echelle}`, B, (x) => { x.scale(echelle, echelle); x.lineWidth = e; traits.forEach((d) => x.stroke(new Path2D(d))); }, v, 1);
		if (traits.every((_, i) => (k[i] ?? 1) >= 1)) { montrer(c, M); return; }
		c.width = M.c.width; c.height = M.c.height; c.style.left = `${M.x}px`; c.style.top = `${M.y}px`; c.style.width = `${M.c.width}px`; c.style.height = `${M.c.height}px`;
		const y = c.getContext('2d')!, large = (epaisseur + 2 * (ep + ombre * 1.3)) / echelle, T: [number, number][] = []; y.setTransform(echelle, 0, 0, echelle, -M.x, -M.y); y.strokeStyle = y.fillStyle = '#fff'; y.lineJoin = 'round';
		traits.forEach((d, i) => {
			const q = borne(k[i] ?? 1); if (q <= 0) return; const m = mesurer(d), n = m.L * q; if (q >= 1) { y.lineCap = 'round'; y.lineWidth = large; y.setLineDash([]); y.stroke(new Path2D(d)); return; }
			const p = m.p.getPointAtLength(n), o = m.p.getPointAtLength(0); T.push([p.x, p.y]);
			if (n > large / 2) { y.lineCap = 'round'; y.lineWidth = large; y.setLineDash([Math.max(0.001, n - large / 2), m.L * 3]); y.stroke(new Path2D(d)); } else { y.beginPath(); y.arc(o.x, o.y, Math.min(large / 2, n + e * 0.52), 0, 7); y.fill(); }
		});
		y.setTransform(1, 0, 0, 1, 0, 0); y.setLineDash([]); y.globalCompositeOperation = 'source-in'; y.drawImage(M.c, 0, 0); y.globalCompositeOperation = 'source-over';
		if (tete) { const b = bille(epaisseur * 0.66, v.couleur, ombre * 0.6); T.forEach(([a, z]) => y.drawImage(b.c, a * echelle - M.x + b.x, z * echelle - M.y + b.y)); }
	}, [traits.join('~'), ici, epaisseur, echelle, cleDe(v), tete]);
	return <canvas ref={ref} style={{...TOILE, ...style}} />;
};
/** un chapelet de billes le long d'un tracé (le pointillé) : elles arrivent une par une */
export const Chapelet: React.FC<{d: string; k: number; r: number; pas?: number; couleur: string; decale?: number; style?: React.CSSProperties}> = ({d, k, r, pas = r * 3.6, couleur, decale = 0, style}) => {
	const ref = useRef<HTMLCanvasElement>(null);
	useLayoutEffect(() => {
		const c = ref.current; if (!c) return; const M = mesurer(d), B = union([M.b], r * 2.4), b = bille(r, couleur), n = Math.max(1, Math.round(M.L / pas)); c.width = Math.ceil(B[2]); c.height = Math.ceil(B[3]); c.style.left = `${B[0]}px`; c.style.top = `${B[1]}px`; const y = c.getContext('2d')!;
		for (let i = 0; i <= n; i++) { const u = (i + ((decale % 1) + 1) % 1) / n, a = borne((k * (n + 2) - i) / 2); if (a <= 0 || u > 1) continue; const p = M.p.getPointAtLength(M.L * u), z = a < 1 ? a * (1 + 0.5 * Math.sin(a * Math.PI)) : 1; y.drawImage(b.c, p.x - B[0] + b.x * z, p.y - B[1] + b.y * z, b.c.width * z, b.c.height * z); }
	});
	return <canvas ref={ref} style={{...TOILE, ...style}} />;
};
/** une plaque épaisse derrière ce qui la contient (le mot fort, une étiquette) : elle prend sa taille toute seule */
export const PlaqueDerriere: React.FC<{v: Volume; rayon?: number; marge?: [number, number]; penche?: number; k?: number; style?: React.CSSProperties}> = ({v, rayon = 22, marge = [22, 4], penche = 0, k = 1, style}) => {
	const boite = useRef<HTMLSpanElement>(null), ref = useRef<HTMLCanvasElement>(null), [T, dit] = useState<[number, number]>([0, 0]);
	useLayoutEffect(() => { const e = boite.current?.parentElement; if (!e) return undefined; const voir = () => { const l = e.offsetWidth, h = e.offsetHeight; dit((a) => (Math.abs(a[0] - l) > 0.5 || Math.abs(a[1] - h) > 0.5 ? [l, h] : a)); }; voir(); if (typeof ResizeObserver === 'undefined') return undefined; const o = new ResizeObserver(voir); o.observe(e); return () => o.disconnect(); }, []);
	useLayoutEffect(() => {
		const [l, h] = T; if (!l || !h) return; const L = l + 2 * marge[0], H = h + 2 * marge[1], q = Math.tan((penche * Math.PI) / 180) * H, r = Math.min(rayon, H / 2);
		montrer(ref.current, moule(`p${L}x${H}|${r}|${penche}`, [-marge[0] - Math.abs(q), -marge[1], L + 2 * Math.abs(q), H], (x) => { x.transform(1, 0, -Math.tan((penche * Math.PI) / 180), 1, (q * (H / 2 - marge[1])) / H, 0); x.beginPath(); x.roundRect(-marge[0], -marge[1], L, H, r); x.fill(); }, v));
	}, [T[0], T[1], cleDe(v), rayon, marge[0], marge[1], penche]);
	return <span ref={boite} data-decor="" style={{position: 'absolute', left: 0, top: 0, width: 0, height: 0, zIndex: -1, transform: `scale(${k.toFixed(4)})`, transformOrigin: `${(T[0] / 2).toFixed(1)}px ${(T[1] / 2).toFixed(1)}px`, visibility: k > 0.001 ? 'visible' : 'hidden', ...style}}><canvas ref={ref} style={TOILE} /></span>;
};
/** un nombre en relief qui peut défiler : chaque chiffre est sculpté une fois, tous ont la même largeur, rien ne tremble */
export const NombreRelief: React.FC<{texte: string; taille: number; couleur?: string; cote?: string; police?: string; matiere?: Matiere; ep?: number; fixe?: boolean; style?: React.CSSProperties}> = ({texte, taille, couleur, cote, police, matiere, ep, fixe = false, style}) => (
	<span style={{display: 'inline-flex', alignItems: 'baseline', whiteSpace: 'pre', ...style}}>
		{[...texte].map((c, i) => (/\s/.test(c) ? <span key={i} style={{fontSize: taille, width: taille * 0.2}}>{c}</span>
			: <span key={i} style={{display: 'inline-flex', justifyContent: 'center', width: /\d/.test(c) && !fixe ? taille * 0.585 : undefined, position: 'relative', zIndex: texte.length - i}}><Relief texte={c} taille={taille} couleur={couleur} cote={cote} police={police} matiere={matiere} ep={ep} /></span>))}
	</span>
);
