// Style « Le dessin qui prend vie » (dessinvie) : sur une feuille de papier, une plume trace chaque dessin trait par trait,
// pendant que la voix raconte ; puis la couleur arrive comme un lavis d'aquarelle ; puis le dessin s'anime vraiment (il bat
// des ailes, respire, l'eau coule) et la caméra plonge dans la scène pour passer au dessin suivant.
// Recette : recettes/styles/dessinvie.md. Exemple complet : exemples/styles/dessinvie.tsx.
// Coordonnées 1080 × 1920. Le format dessine ses propres sous-titres (à l'encre, en bas) : "sousTitres": "aucun".
import React, {createContext, useContext, useId, useMemo} from 'react';
import {AbsoluteFill, Easing, interpolate} from 'remotion';
import {usePolicesA, useTA, useTempsVideo, val, Anime, entreA, hasard, CALADEA, MOTS_A, insec, COUVERTURE_A, BAS_ST, tailleLigne} from './trait';
import type {Mot} from './trait';
import {grouperMots} from '../groupes';
import {pousse} from '../mouvement';
import {Decor, Particules, clarte, mele, siClair, tonsDe} from '../vie';
import {UNIV} from '../univers';

// ---------- les papiers ----------
export type PapierDv = {papier: string; bord: string; encre: string; accent: string; grain: number; nuit?: boolean};
export const PAPIERS_DV: Record<string, PapierDv> = {
	creme: {papier: '#f3e8d2', bord: '#d9c49c', encre: '#33251a', accent: '#b5562b', grain: 0.16},
	aquarelle: {papier: '#f6f2e9', bord: '#ddd3bf', encre: '#2c2f36', accent: '#2f6f9f', grain: 0.2},
	kraft: {papier: '#d8b98e', bord: '#b8925f', encre: '#2a1b10', accent: '#f6efe2', grain: 0.22},
	bleu: {papier: '#e9eff2', bord: '#c9d6dd', encre: '#22303b', accent: '#c4472f', grain: 0.14},
	nuit: {papier: '#1d2431', bord: '#10151e', encre: '#f2e9d6', accent: '#f3c969', grain: 0.12, nuit: true},
};
const PapierCtx = createContext<PapierDv>(PAPIERS_DV.creme);
export const usePapierDv = () => useContext(PapierCtx);

// ---------- mesurer un chemin (longueur, point, boîte) : le navigateur du rendu le fait pour nous ----------
const NS = 'http://www.w3.org/2000/svg';
let svgMesure: SVGSVGElement | null = null;
const CACHE = new Map<string, {p: SVGPathElement; L: number; b: {x: number; y: number; w: number; h: number}}>();
export const mesurerDv = (d: string) => {
	const c = CACHE.get(d);
	if (c) return c;
	if (!svgMesure) {
		svgMesure = document.createElementNS(NS, 'svg') as SVGSVGElement;
		svgMesure.setAttribute('style', 'position:absolute;left:-9999px;top:0;width:10px;height:10px;overflow:hidden;visibility:hidden');
		document.body.appendChild(svgMesure);
	}
	const p = document.createElementNS(NS, 'path') as SVGPathElement;
	p.setAttribute('d', d);
	svgMesure.appendChild(p);
	let L = 0, b = {x: 0, y: 0, w: 0, h: 0};
	try { L = p.getTotalLength(); const bb = p.getBBox(); b = {x: bb.x, y: bb.y, w: bb.width, h: bb.height}; } catch {}
	const r = {p, L, b};
	CACHE.set(d, r);
	return r;
};
export const pointDv = (d: string, k: number): [number, number, number] => {
	const m = mesurerDv(d), l = Math.max(0, Math.min(1, k)) * m.L;
	try {
		const a = m.p.getPointAtLength(l), b = m.p.getPointAtLength(Math.min(m.L, l + 2)), a0 = m.p.getPointAtLength(Math.max(0, l - 2));
		return [a.x, a.y, Math.atan2(b.y - a0.y, b.x - a0.x)];
	} catch { return [0, 0, 0]; }
};

/** un chemin lisse qui passe par des points [[x, y], …] (fermé ou non) : pratique pour dessiner une côte, un relief, un corps */
export const lisseDv = (pts: [number, number][], ferme = true, tension = 0.5): string => {
	const n = pts.length;
	if (n < 2) return '';
	const P = (i: number) => ferme ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
	let d = `M ${P(0)[0]} ${P(0)[1]}`;
	const fin = ferme ? n : n - 1;
	for (let i = 0; i < fin; i++) {
		const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
		const c1 = [p1[0] + (p2[0] - p0[0]) * tension / 3, p1[1] + (p2[1] - p0[1]) * tension / 3];
		const c2 = [p2[0] - (p3[0] - p1[0]) * tension / 3, p2[1] - (p3[1] - p1[1]) * tension / 3];
		d += ` C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`;
	}
	return ferme ? d + ' Z' : d;
};
/** une ellipse en chemin (pour un trait qui se dessine) */
export const ovaleDv = (cx: number, cy: number, rx: number, ry: number, depart = -90) => {
	const a = (depart * Math.PI) / 180, x0 = cx + rx * Math.cos(a), y0 = cy + ry * Math.sin(a), x1 = cx - rx * Math.cos(a), y1 = cy - ry * Math.sin(a);
	return `M ${x0} ${y0} A ${rx} ${ry} 0 1 1 ${x1} ${y1} A ${rx} ${ry} 0 1 1 ${x0} ${y0}`;
};

// ---------- la plume ----------
/** la plume qui trace : sa pointe est en (0, 0) ; elle penche vers la droite, comme tenue par une main droite */
export const PlumeDv: React.FC<{x: number; y: number; s?: number; op?: number; nuit?: boolean}> = ({x, y, s = 1, op = 1, nuit}) => (
	<g transform={`translate(${x} ${y}) scale(${s}) rotate(32)`} opacity={op}>
		<ellipse cx={34} cy={-150} rx={26} ry={180} fill="#000" opacity={0.13} transform="translate(26 26)" />
		<path d="M 0 0 L -10 -46 L -14 -78 L 14 -78 L 10 -46 Z" fill={nuit ? '#e8c66a' : '#c9a24a'} stroke="#6b4f16" strokeWidth={2} />
		<path d="M 0 -2 L 0 -52" stroke="#6b4f16" strokeWidth={2} />
		<circle cx={0} cy={-54} r={3.2} fill="#6b4f16" />
		<path d="M -14 -78 L -17 -110 L 17 -110 L 14 -78 Z" fill="#2b2b2e" />
		<path d="M -17 -110 C -21 -200 -20 -300 -15 -360 L 15 -360 C 20 -300 21 -200 17 -110 Z" fill={nuit ? '#2c3a52' : '#1f3b2d'} />
		<path d="M -9 -120 C -12 -210 -11 -290 -8 -350" stroke="#fff" strokeOpacity={0.22} strokeWidth={5} fill="none" strokeLinecap="round" />
		<rect x={-18} y={-238} width={36} height={10} rx={3} fill="#c9a24a" />
		<path d="M -15 -360 C -12 -380 12 -380 15 -360 Z" fill="#2b2b2e" />
	</g>
);

// ---------- un dessin qui se trace, se colore, puis vit ----------
// 3.34 : une seule plume à la fois sur la page. Quand plusieurs dessins se tracent ensemble, la première à écrire garde la plume
// (avant, trois ou quatre plumes volaient en même temps).
const LA_PLUME = {t: NaN, id: ''};
export type TraitDv = string | {d: string; ep?: number; c?: string; op?: number};
export type LavisDv = {d: string; c: string; op?: number; depuis?: [number, number]};
const dTrait = (t: TraitDv) => (typeof t === 'string' ? t : t.d);

/**
 * Un dessin : `traits` = les traits de plume dans l'ordre (chemins SVG, coordonnées locales), tracés un à un de `debut` à
 * `debut + duree` (temps du plan) ; `lavis` = les zones de couleur, posées ensuite comme une aquarelle qui s'étale (depuis le
 * centre de la zone, ou `depuis`) ; `vie` = l'animation une fois le dessin fini : (secondes depuis qu'il vit, montée 0→1)
 * → transformation SVG (voir battreDv, respirerDv, balancerDv, flotterDv). `x, y, s, rot` placent le dessin.
 * Les `children` (autres dessins, parties qui bougent) sont dans le même repère.
 */
export const DessinDv: React.FC<{x?: number; y?: number; s?: number; rot?: number; debut?: number; duree?: number; traits?: TraitDv[]; lavis?: LavisDv[]; lavisDebut?: number; lavisDuree?: number; ep?: number; encre?: string; plume?: boolean; vie?: (tv: number, k: number) => string; vivantA?: number; op?: number; miroir?: boolean; couvre?: boolean; children?: React.ReactNode}> = ({x = 0, y = 0, s = 1, rot = 0, debut = 0, duree, traits = [], lavis = [], lavisDebut, lavisDuree = 0.8, ep = 5, encre, plume = true, vie, vivantA, op = 1, miroir, couvre = true, children}) => {
	const t = useTA(), pap = usePapierDv(), id = useId().replace(/[^a-zA-Z0-9]/g, '');
	const E = encre || pap.encre;
	const mes = useMemo(() => traits.map((tr) => mesurerDv(dTrait(tr)).L || 1), [traits]);
	const total = mes.reduce((a, b) => a + b, 0) * s;
	const D = duree ?? Math.max(0.5, Math.min(4, total / 1500 + traits.length * 0.04));
	// chaque trait reçoit un temps proportionnel à sa longueur, avec un petit lever de plume entre deux traits
	const pause = traits.length > 1 ? Math.min(0.06, D * 0.15 / traits.length) : 0;
	const utile = D - pause * (traits.length - 1);
	const somme = mes.reduce((a, b) => a + b, 0) || 1;
	const debuts: number[] = [];
	let c = debut;
	mes.forEach((m) => { debuts.push(c); c += (m / somme) * utile + pause; });
	const finTrace = debut + D;
	const lD = lavisDebut ?? finTrace - 0.1;
	const vA = vivantA ?? (lavis.length ? lD + lavisDuree * 0.7 : finTrace);
	const tv = t - vA, kv = entreA(t, vA, vA + 0.5);
	const tf = vie && t >= vA ? vie(tv, kv) : '';
	// la plume : sur le trait en cours
	let pl: [number, number] | null = null, plOp = 0;
	if (plume && traits.length && t >= debut && t < finTrace + 0.12) {
		let k = traits.findIndex((_, i) => t < debuts[i] + (mes[i] / somme) * utile);
		if (k < 0) k = traits.length - 1;
		const dur = (mes[k] / somme) * utile, p = Math.max(0, Math.min(1, (t - debuts[k]) / dur));
		const [px, py] = traits.length ? pointDv(dTrait(traits[k]), p) : [0, 0];
		if (LA_PLUME.t !== t) { LA_PLUME.t = t; LA_PLUME.id = id; }
		pl = LA_PLUME.id === id ? [miroir ? -px : px, py] : null;
		plOp = Math.min(entreA(t, debut, debut + 0.12), 1 - entreA(t, finTrace, finTrace + 0.12));
	}
	// 3.34 : l'esquisse au crayon. Une seconde avant la plume, la forme est déjà là, à peine posée : la page ne s'ouvre plus vide,
	// et la plume repasse sur le trait. Elle s'efface une fois le dessin encré.
	const kE = traits.length ? entreA(t, debut - 1.15, debut - 0.75) * (1 - entreA(t, finTrace + 0.2, finTrace + 0.9)) : 0;
	if (kE <= 0 && t < debut - 0.3 && t < lD) return null;
	return (
		<g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`} opacity={op}>
			<g transform={`${miroir ? 'scale(-1 1) ' : ''}${tf}`}>
				{kE > 0 && traits.map((tr, i) => {
					const dt = dTrait(tr), o = typeof tr === 'string' ? 0.94 : tr.op ?? 0.94;
					return <g key={'es' + i} fill="none" stroke={E} strokeLinecap="round" strokeLinejoin="round" strokeOpacity={o * kE * (pap.nuit ? 0.24 : 0.2)}>
						<path d={dt} strokeWidth={2.6 / s} transform={`translate(${2.4 / s} ${-1.8 / s})`} />
						<path d={dt} strokeWidth={1.8 / s} transform={`translate(${-2.2 / s} ${2 / s}) rotate(0.5)`} />
					</g>;
				})}
				{lavis.map((l, i) => {
					const k = entreA(t, lD + i * 0.08, lD + i * 0.08 + lavisDuree, 0, 1, Easing.out(Easing.quad));
					if (k <= 0) return null;
					const b = mesurerDv(l.d).b, cx = l.depuis ? l.depuis[0] : b.x + b.w / 2, cy = l.depuis ? l.depuis[1] : b.y + b.h / 2;
					const R = Math.hypot(Math.max(cx - b.x, b.x + b.w - cx), Math.max(cy - b.y, b.y + b.h - cy)) * 1.15 + 10;
					const mid = `lv${id}${i}`;
					return (
						<g key={i}>
							<mask id={mid} maskUnits="userSpaceOnUse" x={b.x - 60} y={b.y - 60} width={b.w + 120} height={b.h + 120}>
								<circle cx={cx} cy={cy} r={R * k} fill="#fff" filter="url(#bord-dv)" />
							</mask>
							{couvre && <path d={l.d} fill={pap.papier} fillRule="evenodd" mask={`url(#${mid})`} />}
							<g mask={`url(#${mid})`} style={{mixBlendMode: pap.nuit ? 'screen' : 'multiply'}}>
								<path d={l.d} fill={l.c} fillRule="evenodd" opacity={(l.op ?? 0.82) * (0.55 + 0.45 * k)} filter="url(#aqua-dv)" />
								<path d={l.d} fill="none" stroke={l.c} strokeWidth={5 / s} opacity={0.35} filter="url(#aqua-dv)" />
							</g>
							{/* quelques gouttes sautent du pinceau quand la couleur arrive */}
							{i < 2 && R * s > 60 && [0, 1, 2, 3, 4, 5].map((j) => { const a = (hasard(j + 13 * i + 3) + j) * 1.05, dist = R * (0.75 + 0.5 * hasard(j * 7 + i + 1)) * Math.min(1, k * 1.5); return <circle key={'g' + j} cx={cx + Math.cos(a) * dist} cy={cy + Math.sin(a) * dist} r={(4 + 10 * hasard(j + i * 5 + 2)) / s * Math.min(1, k * 2)} fill={l.c} opacity={0.42 * (1 - 0.45 * k)} />; })}
						</g>
					);
				})}
				{traits.map((tr, i) => {
					const dur = (mes[i] / somme) * utile, p = entreA(t, debuts[i], debuts[i] + dur, 0, 1, Easing.linear);
					if (p <= 0) return null;
					const o: {c?: string; ep?: number; op?: number} = typeof tr === 'string' ? {} : tr;
					const sw = (o.ep ?? ep) / Math.sqrt(s), d = dTrait(tr), en = encreDv(d, sw, `en${id}${i}`, t);
					return <g key={i}>{en.def}<path d={d} fill="none" stroke={o.c || E} strokeWidth={sw} strokeOpacity={o.op ?? 0.94} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} filter={en.filter} /></g>;
				})}
				{children}
			</g>
			{pl && plOp > 0 && <g transform={`translate(${pl[0]} ${pl[1]}) scale(${1 / s}) rotate(${-rot})`}><PlumeDv x={0} y={0} op={plOp} nuit={pap.nuit} /></g>}
		</g>
	);
};

// ---------- les animations de vie (à passer dans `vie`) ----------
/** des ailes qui battent : écrase le dessin sur l'axe x (autour de x = 0) ; `vitesse` = battements par seconde */
export const battreDv = (vitesse = 2.2, amplitude = 0.7) => (tv: number, k: number) => `scale(${1 - k * amplitude * (0.5 - 0.5 * Math.cos(tv * vitesse * 2 * Math.PI))} 1)`;
/** une respiration (gonfle doucement autour du point (cx, cy)) */
export const respirerDv = (cx = 0, cy = 0, amplitude = 0.035, vitesse = 0.9) => (tv: number, k: number) => { const z = 1 + k * amplitude * Math.sin(tv * vitesse * 2 * Math.PI); return `translate(${cx} ${cy}) scale(${z}) translate(${-cx} ${-cy})`; };
/** un balancement (arbre, fleur, bateau) autour du point (cx, cy) */
export const balancerDv = (cx = 0, cy = 0, degres = 4, vitesse = 0.5) => (tv: number, k: number) => `rotate(${k * degres * Math.sin(tv * vitesse * 2 * Math.PI)} ${cx} ${cy})`;
/** flotte de haut en bas (nuage, bateau, ballon) */
export const flotterDv = (amplitude = 12, vitesse = 0.4) => (tv: number, k: number) => `translate(0 ${k * amplitude * Math.sin(tv * vitesse * 2 * Math.PI)})`;
/** avance tout droit (nuage qui passe, poisson qui nage) de `vx, vy` pixels par seconde */
export const avancerDv = (vx = 40, vy = 0) => (tv: number, k: number) => `translate(${tv * vx * k} ${tv * vy * k})`;
/** combine plusieurs animations */
export const ensembleDv = (...f: ((tv: number, k: number) => string)[]) => (tv: number, k: number) => f.map((g) => g(tv, k)).join(' ');

// ---------- un dessin qui voyage le long d'un chemin ----------
/** fait voyager ses `children` (dessinés autour de 0, 0) le long du chemin `d`, de `debut` à `debut + duree` ; `tourne` = suit la pente */
export const VoyageDv: React.FC<{d: string; debut?: number; duree?: number; tourne?: boolean; boucle?: boolean; children: React.ReactNode}> = ({d, debut = 0, duree = 3, tourne, boucle, children}) => {
	const t = useTA();
	let k = (t - debut) / duree;
	if (boucle) k = ((k % 1) + 1) % 1; else k = Math.max(0, Math.min(1, k));
	const e = boucle ? k : Easing.inOut(Easing.sin)(k);
	const [x, y, a] = pointDv(d, e);
	return <g transform={`translate(${x} ${y}) rotate(${tourne ? (a * 180) / Math.PI : 0})`}>{children}</g>;
};

/** 3.18 (essai du croissant) : le filtre d'encre posé sur un trait. Le filtre commun prend 10 % autour de la boîte du tracé,
 * sans compter son épaisseur : un trait parfaitement droit (boîte de largeur ou de hauteur nulle : la barre d'un « ! », un mât)
 * disparaissait, et un trait presque droit perdait son épaisseur. Pour ces traits-là, la même encre a sa zone à elle, mesurée
 * sur le trait et son épaisseur. */
export const encreDv = (d: string, ep: number, cle: string, t: number): {filter: string; def: React.ReactNode} => {
	const b = mesurerDv(d).b, m = ep + 6;
	if (b.w * 0.1 >= m && b.h * 0.1 >= m) return {filter: 'url(#encre-dv)', def: null};
	return {
		filter: `url(#${cle})`,
		def: (
			<filter id={cle} filterUnits="userSpaceOnUse" x={b.x - m} y={b.y - m} width={b.w + 2 * m} height={b.h + 2 * m}>
				<feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={2} seed={1 + (Math.floor(t * 30 / 5) % 3)} />
				<feDisplacementMap in="SourceGraphic" scale={2.6} />
			</filter>
		),
	};
};

/** un chemin en pointillés qui se dessine (une route, une migration, un trajet) */
export const CheminDv: React.FC<{d: string; debut?: number; duree?: number; couleur?: string; ep?: number; pas?: number}> = ({d, debut = 0, duree = 1.5, couleur, ep = 6, pas = 22}) => {
	const t = useTA(), pap = usePapierDv(), id = useId().replace(/[^a-zA-Z0-9]/g, '');
	const p = entreA(t, debut, debut + duree, 0, 1, Easing.inOut(Easing.quad));
	if (p <= 0) return null;
	const b = mesurerDv(d).b, en = encreDv(d, ep, `che${id}`, t);
	return (
		<g>
			{en.def}
			<mask id={`ch${id}`} maskUnits="userSpaceOnUse" x={b.x - 50} y={b.y - 50} width={b.w + 100} height={b.h + 100}>
				<path d={d} fill="none" stroke="#fff" strokeWidth={ep * 4} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} />
			</mask>
			<path d={d} fill="none" stroke={couleur || pap.accent} strokeWidth={ep} strokeLinecap="round" strokeDasharray={`${ep * 0.2} ${pas}`} mask={`url(#ch${id})`} filter={en.filter} />
		</g>
	);
};

/** une étiquette écrite à la main, qui s'écrit de gauche à droite ; `souligne` = un trait dessous */
export const EcritDv: React.FC<{x: number; y: number; texte: string; taille?: number; debut?: number; duree?: number; couleur?: string; align?: 'start' | 'middle' | 'end'; rot?: number; souligne?: boolean}> = ({x, y, texte, taille = 56, debut = 0, duree, couleur, align = 'middle', rot = -2, souligne}) => {
	const t = useTA(), pap = usePapierDv(), id = useId().replace(/[^a-zA-Z0-9]/g, '');
	const D = duree ?? Math.max(0.4, texte.length * 0.045);
	const p = entreA(t, debut, debut + D, 0, 1, Easing.linear);
	if (p <= 0) return null;
	const w = texte.length * taille * 0.5 + 40;
	const x0 = align === 'middle' ? x - w / 2 : align === 'end' ? x - w : x;
	const C = couleur || pap.encre;
	const ps = entreA(t, debut + D, debut + D + 0.35);
	return (
		<g transform={`rotate(${rot} ${x} ${y})`}>
			<clipPath id={`ec${id}`}><rect x={x0 - 20} y={y - taille * 1.2} width={(w + 40) * p} height={taille * 1.8} /></clipPath>
			<text x={x} y={y} textAnchor={align} clipPath={`url(#ec${id})`} style={{fontFamily: CALADEA, fontStyle: 'italic', fontWeight: 700, fontSize: taille, fill: C}}>{insec(texte)}</text>
			{souligne && ps > 0 && <path d={`M ${x0 + 20} ${y + taille * 0.28} q ${w * 0.25} ${-8} ${w * 0.5} 2 t ${w * 0.45} -4`} fill="none" stroke={pap.accent} strokeWidth={6} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - ps} />}
		</g>
	);
};

// ---------- la page ----------
/** la feuille et ses fibres : peintes une fois par plan, sur leur propre couche (recalculées à chaque image, elles prenaient la moitié du montage) */
const Grain: React.FC<{pap: PapierDv}> = ({pap}) => (
	<svg width={1080} height={1920} style={{position: 'absolute', inset: 0, willChange: 'transform'}}>
		<defs>
			<filter id="grain-dv" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={3} seed={7} /><feColorMatrix type="saturate" values="0" /></filter>
			<filter id="fibres-dv" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.05" numOctaves={4} seed={3} /><feColorMatrix type="saturate" values="0" /></filter>
			<radialGradient id="vign-dv" cx="0.5" cy="0.45" r="0.78"><stop offset="0.55" stopColor={pap.bord} stopOpacity={0} /><stop offset="1" stopColor={pap.bord} stopOpacity={pap.nuit ? 0.9 : 0.85} /></radialGradient>
		</defs>
		<rect width={1080} height={1920} fill={pap.papier} />
		<rect width={1080} height={1920} filter="url(#fibres-dv)" opacity={pap.grain * 0.9} style={{mixBlendMode: pap.nuit ? 'screen' : 'multiply'}} />
		<rect width={1080} height={1920} filter="url(#grain-dv)" opacity={pap.grain} style={{mixBlendMode: pap.nuit ? 'screen' : 'multiply'}} />
		<rect width={1080} height={1920} fill="url(#vign-dv)" />
	</svg>
);

/** le titre écrit à la main en haut de la page, souligné */
export const TitreDv: React.FC<{texte: string; debut?: number; y?: number; taille?: number}> = ({texte, debut = -1, y = 262, taille = 76}) => {
	const pap = usePapierDv();
	const lignes = texte.split('\n');
	return (
		<svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
			{lignes.map((l, i) => <EcritDv key={i} x={540} y={y + i * taille * 1.12} texte={l} taille={taille} debut={debut + i * 0.4} couleur={pap.encre} rot={-1.5} souligne={i === lignes.length - 1} />)}
		</svg>
	);
};

/**
 * Une page : `fond` (creme, aquarelle, kraft, bleu, nuit), la caméra qui respire et peut plonger (`zoom` en images clés +
 * `vers`), `entree` = 'zoom' (on sort du dessin précédent) ou 'page' (une page qui tourne) ou 'aucune', `sortie` = le temps
 * (du plan) où la caméra plonge dans le dessin vers `sortieVers` pour passer au plan suivant (0,7 s ; mets-le 0,7 s avant la
 * fin du plan). `titre` = un titre écrit à la main en haut (visible dès l'image 0 avec titreDebut={-1}).
 */
export const PageDv: React.FC<{fond?: string | PapierDv; titre?: string; titreDebut?: number; titreY?: number; zoom?: Anime; vers?: [number, number]; entree?: 'zoom' | 'page' | 'aucune'; sortie?: number; sortieVers?: [number, number]; sousTitres?: boolean; children?: React.ReactNode}> = ({fond = 'creme', titre, titreDebut = -1, titreY = 262, zoom, vers = [540, 820], entree = 'zoom', sortie, sortieVers = [540, 800], sousTitres = true, children}) => {
	usePolicesA();
	const t = useTA();
	const pap = typeof fond === 'string' ? (PAPIERS_DV[fond] || PAPIERS_DV.creme) : fond;
	let z = val(zoom, t, 1, 0.8) * (1 + pousse(t, 0.018, 0.12));
	let cx = vers[0], cy = vers[1];
	const ke = entree === 'zoom' ? 1 - entreA(t, 0, 0.6, 0, 1, Easing.out(Easing.cubic)) : 0;
	z *= 1 + 0.35 * ke;
	const ks = sortie !== undefined ? entreA(t, sortie, sortie + 0.7, 0, 1, Easing.in(Easing.cubic)) : 0;
	if (ks > 0) { z *= 1 + 3.2 * ks; cx = cx + (sortieVers[0] - cx) * Math.min(1, ks * 1.6); cy = cy + (sortieVers[1] - cy) * Math.min(1, ks * 1.6); }
	const sx = Math.sin(t * 0.7) * 8, sy = Math.cos(t * 0.55) * 6, r = Math.sin(t * 0.4) * 0.5;
	// 3.18 : l'entrée « zoom » ne voile plus la page. Avant, elle la couvrait de papier pendant 0,25 s : collée au voile de la
	// sortie du plan d'avant, ça faisait un écran vide de 0,3 s à chaque passage (vu sur la vidéo du croissant, 4 fois). La
	// page arrive maintenant déjà dessinée, un peu grossie, et recule à sa place.
	const voile = entreA(t, (sortie ?? 999) + 0.45, (sortie ?? 999) + 0.7);
	// la page est déjà à moitié tournée à la première image (jamais une page blanche), et finit de tourner en 0,4 s
	const kp = entree === 'page' ? entreA(t, -0.3, 0.42, 0, 1, Easing.inOut(Easing.cubic)) : 1;
	return (
		<PapierCtx.Provider value={pap}>
			<AbsoluteFill {...siClair(!pap.nuit)} style={{background: pap.papier, overflow: 'hidden'}}>
				<Grain pap={pap} />
				{/* 3.34 : le monde du sujet, comme un lavis très pâle, tient le bas de la page ; quelques grains flottent dans la lumière */}
				<AbsoluteFill style={{opacity: pap.nuit ? 0.5 : 0.42, transform: `scale(${(1 + (z - 1) * 0.35).toFixed(4)})`, transformOrigin: '50% 100%'}}><Decor tons={tonsDe([mele(pap.papier, pap.encre, 0.3), mele(pap.papier, pap.accent, 0.3), pap.papier])} bas={60} force={0.75} /></AbsoluteFill>
				<Particules type={UNIV.grains === 'signes' ? 'signes' : 'poussiere'} t={useTempsVideo()} nombre={9} couleur={mele(pap.papier, pap.encre, 0.55)} force={0.4} signe={UNIV.signe} />
				<svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
					<defs>
						<filter id="encre-dv" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={2} seed={1 + (Math.floor(t * 30 / 5) % 3)} /><feDisplacementMap in="SourceGraphic" scale={2.6} /></filter>
						<filter id="aqua-dv" x="-15%" y="-15%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves={3} seed={11} /><feDisplacementMap in="SourceGraphic" scale={11} /><feGaussianBlur stdDeviation={1.2} /></filter>
						<filter id="bord-dv" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves={3} seed={5} /><feDisplacementMap in="SourceGraphic" scale={60} /><feGaussianBlur stdDeviation={4} /></filter>
					</defs>
					<g transform={`translate(${cx + sx} ${cy + sy}) rotate(${r}) scale(${z}) translate(${-cx} ${-cy})`}>{children}</g>
				</svg>
				{titre && <TitreDv texte={titre} debut={titreDebut} y={titreY} />}
				{sousTitres && <SousTitresDv />}
				{voile > 0 && <AbsoluteFill style={{background: pap.papier, opacity: Math.min(1, voile)}} />}
				{kp < 1 && <PageTourne k={kp} pap={pap} />}
			</AbsoluteFill>
		</PapierCtx.Provider>
	);
};

/** la page précédente qui se soulève et part vers la gauche (k de 0 à 1) */
const PageTourne: React.FC<{k: number; pap: PapierDv}> = ({k, pap}) => {
	const bord = 1080 - k * 1500;       // le bord de la page qui part
	const pli = 120 + 160 * Math.sin(k * Math.PI);
	return (
		<svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
			<defs>
				<linearGradient id="pli-dv" x1="0" x2="1"><stop offset="0" stopColor={pap.bord} /><stop offset="0.55" stopColor={pap.papier} /><stop offset="1" stopColor="#fff" stopOpacity={0.6} /></linearGradient>
				<linearGradient id="ombre-dv" x1="0" x2="1"><stop offset="0" stopColor="#000" stopOpacity={0.28} /><stop offset="1" stopColor="#000" stopOpacity={0} /></linearGradient>
			</defs>
			<rect x={bord} y={0} width={180} height={1920} fill="url(#ombre-dv)" />
			<path d={`M -10 -10 L ${bord} -10 Q ${bord - pli * 0.3} 960 ${bord} 1930 L -10 1930 Z`} fill={pap.papier} />
			<path d={`M ${bord} -10 Q ${bord - pli * 0.3} 960 ${bord} 1930 L ${bord - pli} 1930 Q ${bord - pli * 1.2} 960 ${bord - pli} -10 Z`} fill="url(#pli-dv)" opacity={0.95} />
		</svg>
	);
};

// les morceaux de sous-titres : 3 mots au plus, découpés comme partout (../groupes : un nombre reste avec ce qu'il compte)
const GROUPES_DV: Mot[][] = grouperMots(MOTS_A, 'bas', 3);

/** les sous-titres du format : à l'encre, en italique, sur une bande de papier en bas ; le mot dit prend la couleur d'accent */
export const SousTitresDv: React.FC<{bas?: number; taille?: number}> = ({bas = BAS_ST, taille: taille0 = 70}) => {
	const pap = usePapierDv(), tv = useTempsVideo();
	if (COUVERTURE_A) return null;   // essai « Le dessin qui prend vie » : la couverture se fait sans sous-titres
	const i = GROUPES_DV.findIndex((g, k) => tv >= g[0].s - 0.05 && tv < (GROUPES_DV[k + 1] ? Math.min(GROUPES_DV[k + 1][0].s - 0.05, g[g.length - 1].e + 0.7) : g[g.length - 1].e + 0.7));
	if (i < 0) return null;
	const g = GROUPES_DV[i], mots = g.map((m) => m.w.replace(/[,:;]$/, '')), taille = tailleLigne(mots, CALADEA, 'italic 700', taille0, 0.32, 52);
	// 3.34 : sur le papier kraft, la couleur vive est celle du papier : le mot dit disparaissait. On le teinte alors de brique.
	const accentLisible = !pap.nuit && Math.abs(clarte(pap.accent) - clarte(pap.encre)) > 0.55 ? '#a8431c' : pap.accent;
	const k0 = entreA(tv, g[0].s - 0.05, g[0].s + 0.15);   // 3.33 : plein dès sa première image (jamais en fondu)
	return (
		<div style={{position: 'absolute', left: 0, right: 0, bottom: 1920 - bas, display: 'flex', justifyContent: 'center', pointerEvents: 'none'}}>
			{/* essai « frites » (juge : sous-titres gris sur beige, illisibles) : une plaque sous les mots, et les mots à venir bien visibles */}
			<div data-sous-titres style={{maxWidth: 864, textAlign: 'center', lineHeight: 1.12, transform: `translateY(${(1 - k0) * 10}px)`, background: pap.nuit ? 'rgba(6,10,20,.62)' : 'rgba(255,252,244,.82)', borderRadius: 26, padding: '10px 26px'}}>
				{g.map((m, k) => {
					const dit = tv >= m.s - 0.04 && tv <= m.e + 0.05, vu = tv >= m.s - 0.04;
					return (
						<span key={k} style={{display: 'inline-block', margin: `0 ${taille * 0.16}px`, fontFamily: CALADEA, fontStyle: 'italic', fontWeight: 700, fontSize: taille, color: dit ? accentLisible : pap.encre, opacity: vu ? 1 : 0.6, textShadow: pap.nuit ? '0 2px 14px rgba(0,0,0,.6)' : `0 0 18px ${pap.papier}, 0 0 8px ${pap.papier}`}}>
							{mots[k]}
						</span>
					);
				})}
			</div>
		</div>
	);
};

// ====================================================================================================================
// La bibliothèque : des dessins prêts, chacun tracé dans un ordre naturel (le contour, puis les détails), coloré, vivant.
// Tous se placent avec x, y (leur point d'appui), s (taille), debut (temps du plan) et duree (temps du tracé).
// ====================================================================================================================
type Base = {x?: number; y?: number; s?: number; rot?: number; debut?: number; duree?: number; vivant?: boolean; couleur?: string};

// --- le papillon (monarque par défaut : orange, nervures noires, points blancs), centre = le corps ---
const AILE_AV = 'M 8 -30 C 60 -125 185 -212 292 -206 C 304 -150 286 -84 244 -38 C 176 -12 84 -6 10 -6 Z';
const AILE_AR = 'M 10 0 C 92 -6 200 12 226 72 C 242 132 192 192 122 202 C 70 206 30 152 12 42 Z';
const NERV_AV = ['M 14 -14 C 92 -64 184 -146 276 -196', 'M 14 -10 C 112 -44 196 -84 256 -66', 'M 70 -60 C 124 -72 172 -46 206 -24', 'M 120 -112 C 170 -120 212 -110 246 -96'];
const NERV_AR = ['M 14 8 C 80 40 128 104 150 186', 'M 14 6 C 102 22 170 52 212 94', 'M 14 12 C 58 62 78 132 92 192'];
const POINTS_AV: [number, number][] = [[270, -186], [282, -160], [278, -130], [262, -100], [240, -70], [210, -44]];
const POINTS_AR: [number, number][] = [[210, 120], [196, 156], [168, 184], [132, 194], [96, 190]];
const pointsLavis = (pts: [number, number][], r = 6) => pts.map(([x, y]) => ({d: ovaleDv(x, y, r, r), c: '#ffffff', op: 0.95}));
const Aile: React.FC<{debut: number; duree: number; couleur: string; battre: boolean; miroir?: boolean; phase?: number}> = ({debut, duree, couleur, battre, miroir, phase = 0}) => (
	<DessinDv debut={debut} duree={duree} ep={16} miroir={miroir}
		traits={[AILE_AV, AILE_AR, ...NERV_AV.map((d) => ({d, ep: 5})), ...NERV_AR.map((d) => ({d, ep: 5}))]}
		lavis={[{d: AILE_AV, c: couleur, depuis: [40, -40], op: 0.9}, {d: AILE_AR, c: couleur, depuis: [40, 40], op: 0.9}]}
		vie={battre ? (tv, k) => `scale(${1 - k * 0.72 * (0.5 - 0.5 * Math.cos((tv + phase) * 2.3 * 2 * Math.PI))} 1)` : undefined}>
		<DessinDv debut={debut + duree} plume={false} couvre={false} lavisDebut={debut + duree + 0.35} lavisDuree={0.5} lavis={[...pointsLavis(POINTS_AV, 5.5), ...pointsLavis(POINTS_AR, 5)]} />
	</DessinDv>
);
export const PapillonDv: React.FC<Base & {battre?: boolean; phase?: number}> = ({x = 540, y = 800, s = 1, rot = 0, debut = 0, duree = 2.4, couleur = '#ef8a1f', battre = true, phase = 0}) => {
	const d = duree / 2.6;
	return (
		<g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
			<Aile debut={debut} duree={d} couleur={couleur} battre={battre} phase={phase} />
			<Aile debut={debut + d} duree={d} couleur={couleur} battre={battre} miroir phase={phase} />
			<DessinDv debut={debut + d * 2} duree={d * 0.6} ep={6}
				traits={['M 0 -62 C 12 -62 13 -30 11 0 C 10 40 6 92 0 112 C -6 92 -10 40 -11 0 C -13 -30 -12 -62 0 -62 Z', ovaleDv(0, -76, 15, 15), 'M -5 -88 C -18 -130 -36 -152 -56 -170', 'M 5 -88 C 18 -130 36 -152 56 -170']}
				lavis={[{d: 'M 0 -62 C 12 -62 13 -30 11 0 C 10 40 6 92 0 112 C -6 92 -10 40 -11 0 C -13 -30 -12 -62 0 -62 Z', c: '#2a1d14', op: 0.9}, {d: ovaleDv(0, -76, 15, 15), c: '#2a1d14', op: 0.9}, {d: ovaleDv(-57, -171, 7, 7), c: '#2a1d14'}, {d: ovaleDv(57, -171, 7, 7), c: '#2a1d14'}]} />
		</g>
	);
};
/** un petit papillon déjà dessiné qui vole (pour un essaim) : `vole` = battements */
export const PapillonVolDv: React.FC<{x?: number; y?: number; s?: number; rot?: number; couleur?: string; phase?: number; op?: number}> = ({x = 0, y = 0, s = 0.15, rot = 0, couleur = '#ef8a1f', phase = 0, op = 1}) => {
	const t = useTA(), pap = usePapierDv();
	const b = 1 - 0.75 * (0.5 - 0.5 * Math.cos((t + phase) * 3.1 * 2 * Math.PI));
	const aile = (m: number) => (
		<g transform={`scale(${m * b} 1)`}>
			<path d={AILE_AV} fill={couleur} stroke={pap.encre} strokeWidth={12} strokeLinejoin="round" />
			<path d={AILE_AR} fill={couleur} stroke={pap.encre} strokeWidth={12} strokeLinejoin="round" />
		</g>
	);
	return <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`} opacity={op}>{aile(1)}{aile(-1)}<path d="M 0 -62 C 12 -62 13 -30 11 0 C 10 40 6 92 0 112 C -6 92 -10 40 -11 0 C -13 -30 -12 -62 0 -62 Z" fill={pap.encre} /></g>;
};

// --- la chenille : segments rayés qui ondulent ---
export const ChenilleDv: React.FC<Base> = ({x = 540, y = 800, s = 1, rot = 0, debut = 0, duree = 1.6, vivant = true}) => {
	const segs = Array.from({length: 9}, (_, i) => i);
	return (
		<DessinDv x={x} y={y} s={s} rot={rot} debut={debut} duree={duree} ep={6}
			traits={[...segs.map((i) => ovaleDv(-200 + i * 50, 0, 34, 38)), 'M 210 -30 C 230 -70 250 -80 262 -86', 'M 196 -34 C 200 -76 214 -94 226 -104']}
			lavis={[...segs.map((i) => ({d: ovaleDv(-200 + i * 50, 0, 34, 38), c: i % 3 === 0 ? '#f5d33b' : i % 3 === 1 ? '#2a2420' : '#f4f1e8', op: 0.9}))]}
			vie={vivant ? (tv, k) => `translate(${k * 18 * Math.sin(tv * 3)} ${k * -10 * Math.abs(Math.sin(tv * 3))})` : undefined} />
	);
};

// --- la chrysalide : vert jade, perles dorées, qui se balance au bout de son fil ---
export const ChrysalideDv: React.FC<Base> = ({x = 540, y = 700, s = 1, rot = 0, debut = 0, duree = 1.2, vivant = true}) => {
	const corps = 'M 0 0 C 46 10 60 70 52 120 C 44 170 20 200 0 206 C -20 200 -44 170 -52 120 C -60 70 -46 10 0 0 Z';
	return (
		<DessinDv x={x} y={y} s={s} rot={rot} debut={debut} duree={duree} ep={6}
			traits={['M 0 -80 L 0 0', corps, 'M -48 64 C -16 78 16 78 48 64']}
			lavis={[{d: corps, c: '#5fb37a'}, ...[-30, -10, 10, 30].map((px) => ({d: ovaleDv(px, 70, 5, 5), c: '#d8b13a', op: 1}))]}
			vie={vivant ? balancerDv(0, -80, 5, 0.6) : undefined} />
	);
};

// --- le sapin (étages de branches), avec option grappes de papillons serrés sous les branches ---
const GrappesDv: React.FC<{n: number; debut: number}> = ({n, debut}) => {
	const t = useTA(), pap = usePapierDv();
	return (
		<g>
			{Array.from({length: n}, (_, i) => {
				const e = i % 4, h = -128 - e * 150, w = (300 - e * 58) * (0.18 + 0.62 * hasard(i + 3)) * (hasard(i) > 0.5 ? 1 : -1);
				const k = entreA(t, debut + i * 0.07, debut + i * 0.07 + 0.35, 0, 1, Easing.out(Easing.back(1.6)));
				if (k <= 0) return null;
				const nb = 9 + Math.floor(hasard(i + 9) * 6);
				return (
					<g key={i} transform={`translate(${w} ${h}) scale(${k})`}>
						{Array.from({length: nb}, (_, j) => {
							const r = Math.sqrt(j / nb), a = j * 2.4;
							const px = Math.cos(a) * r * 26, py = Math.abs(Math.sin(a)) * r * 46 + j * 1.5;
							const ouvre = 0.55 + 0.45 * Math.abs(Math.sin((t - debut) * 2.2 + i + j * 0.7));
							return <ellipse key={j} cx={px} cy={py} rx={7 * ouvre} ry={12} transform={`rotate(${(hasard(i * 7 + j) - 0.5) * 50} ${px} ${py})`} fill={j % 3 ? '#d9781e' : '#a8561a'} stroke={pap.encre} strokeWidth={1.6} />;
						})}
					</g>
				);
			})}
		</g>
	);
};
export const SapinDv: React.FC<Base & {grappes?: number; neige?: boolean}> = ({x = 540, y = 1200, s = 1, rot = 0, debut = 0, duree = 1.8, vivant = true, grappes = 0, neige}) => {
	const etages = [0, 1, 2, 3, 4];
	const branche = (i: number) => { const h = -120 - i * 150, w = 330 - i * 58; return `M ${-w} ${h} C ${-w * 0.6} ${h - 40} ${-w * 0.25} ${h - 110} 0 ${h - 200} C ${w * 0.25} ${h - 110} ${w * 0.6} ${h - 40} ${w} ${h} C ${w * 0.5} ${h - 20} ${-w * 0.5} ${h - 20} ${-w} ${h} Z`; };
	const neiges = neige ? etages.map((i) => { const h = -120 - i * 150, w = 330 - i * 58; return {d: `M ${-w} ${h} C ${-w * 0.5} ${h - 34} ${w * 0.5} ${h - 34} ${w} ${h} C ${w * 0.5} ${h - 16} ${-w * 0.5} ${h - 16} ${-w} ${h} Z`, c: '#ffffff', op: 0.95}; }) : [];
	return (
		<DessinDv x={x} y={y} s={s} rot={rot} debut={debut} duree={duree} ep={6}
			traits={['M -26 0 L -22 -140 M 26 0 L 22 -140', ...etages.map(branche)]}
			lavis={[{d: 'M -26 0 L -22 -140 L 22 -140 L 26 0 Z', c: '#6b4a2f'}, ...etages.map((i) => ({d: branche(i), c: '#2f6b4f', op: 0.88})), ...neiges]}
			vie={vivant ? balancerDv(0, 0, 1.2, 0.35) : undefined}>
			{grappes > 0 && <GrappesDv n={grappes} debut={debut + duree + 0.5} />}
		</DessinDv>
	);
};

// --- des montagnes (une chaîne de 3 sommets), neige au sommet ---
export const MontagnesDv: React.FC<Base & {neige?: boolean}> = ({x = 540, y = 1100, s = 1, rot = 0, debut = 0, duree = 1.4, couleur = '#7d8fa3', neige = true}) => {
	const m = 'M -460 0 L -250 -300 L -150 -180 L 20 -420 L 190 -200 L 280 -290 L 460 0 Z';
	return (
		<DessinDv x={x} y={y} s={s} rot={rot} debut={debut} duree={duree} ep={6}
			traits={[m, 'M 20 -420 L -10 -250 M 20 -420 L 70 -300', 'M -250 -300 L -270 -180']}
			lavis={[{d: m, c: couleur, op: 0.75}, ...(neige ? [{d: 'M 20 -420 L -46 -326 L -10 -304 L 20 -330 L 50 -300 L 90 -330 Z', c: '#ffffff', op: 0.95}, {d: 'M -250 -300 L -296 -234 L -262 -244 L -236 -228 L -210 -246 Z', c: '#ffffff', op: 0.95}] : [])]} />
	);
};

// --- le soleil (rayons qui tournent doucement) ---
export const SoleilDv: React.FC<Base> = ({x = 840, y = 420, s = 1, debut = 0, duree = 1, vivant = true}) => (
	<DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={6}
		traits={[ovaleDv(0, 0, 80, 80), ...Array.from({length: 10}, (_, i) => { const a = (i / 10) * Math.PI * 2; return `M ${Math.cos(a) * 110} ${Math.sin(a) * 110} L ${Math.cos(a) * 160} ${Math.sin(a) * 160}`; })]}
		lavis={[{d: ovaleDv(0, 0, 80, 80), c: '#f4c542', op: 0.9}]}
		vie={vivant ? (tv, k) => `rotate(${k * tv * 8}) scale(${1 + k * 0.03 * Math.sin(tv * 2)})` : undefined} />
);

// --- le nuage (dérive) ---
export const NuageDv: React.FC<Base & {vx?: number}> = ({x = 300, y = 420, s = 1, debut = 0, duree = 0.9, vivant = true, vx = 22}) => {
	const n = 'M -150 30 C -190 30 -190 -30 -140 -30 C -140 -90 -60 -100 -30 -60 C -10 -110 80 -110 90 -50 C 150 -60 170 20 120 30 Z';
	return <DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={6} traits={[n]} lavis={[{d: n, c: '#cfe0ec', op: 0.8}]} vie={vivant ? avancerDv(vx, 0) : undefined} />;
};

// --- l'oiseau (un « v » qui bat des ailes et traverse) ---
export const OiseauDv: React.FC<Base & {vx?: number}> = ({x = 300, y = 500, s = 1, debut = 0, duree = 0.5, vivant = true, vx = 120}) => (
	<DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={6} traits={['M -60 -10 Q -30 -30 0 0 Q 30 -30 60 -10']}
		vie={vivant ? (tv, k) => `translate(${tv * vx * k} ${-tv * 10 * k}) scale(1 ${1 - 0.9 * k * (0.5 - 0.5 * Math.cos(tv * 9))})` : undefined} />
);

// --- la mer : des vagues qui coulent vraiment ---
export const MerDv: React.FC<Base & {largeur?: number}> = ({x = 540, y = 1250, s = 1, debut = 0, duree = 1.2, vivant = true, largeur = 1300, couleur = '#4f8fba'}) => {
	const n = Math.ceil(largeur / 160) + 3;
	const ligne = (dy: number, a: number) => `M ${-largeur / 2 - 320} ${dy} ` + Array.from({length: n}, () => `q 40 ${-a} 80 0 t 80 0`).join(' ');
	const zone = `M ${-largeur / 2 - 400} 0 L ${largeur / 2 + 400} 0 L ${largeur / 2 + 400} 400 L ${-largeur / 2 - 400} 400 Z`;
	return (
		<DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={6} traits={[ligne(0, 22), ligne(60, 16), ligne(120, 12)]} lavis={[{d: zone, c: couleur, op: 0.55, depuis: [0, 0]}]}
			vie={vivant ? (tv, k) => `translate(${((tv * 60) % 160) * k} 0)` : undefined} />
	);
};

// --- un arbre rond (feuillage qui respire) ---
export const ArbreDv: React.FC<Base> = ({x = 540, y = 1200, s = 1, debut = 0, duree = 1.4, vivant = true, couleur = '#5c9a4f'}) => {
	const f = 'M -170 -300 C -230 -380 -180 -500 -80 -500 C -50 -590 80 -590 110 -500 C 210 -500 240 -380 180 -310 C 220 -230 140 -170 60 -200 C 20 -170 -60 -170 -90 -210 C -170 -190 -220 -250 -170 -300 Z';
	const tr = 'M -30 0 C -24 -80 -26 -150 -30 -210 M 30 0 C 26 -80 28 -150 32 -210 M 0 -160 C 30 -190 60 -210 80 -240';
	return <DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={6} traits={[tr, f]} lavis={[{d: 'M -30 0 L -30 -210 L 32 -210 L 30 0 Z', c: '#7a5232'}, {d: f, c: couleur, op: 0.85}]} vie={vivant ? respirerDv(0, -350, 0.03, 0.5) : undefined} />;
};

// --- une fleur (qui se balance) ---
export const FleurDv: React.FC<Base> = ({x = 540, y = 1200, s = 1, debut = 0, duree = 1.2, vivant = true, couleur = '#e0607e'}) => {
	const petales = Array.from({length: 6}, (_, i) => { const a = (i / 6) * 360; return `M 0 -300 C ${-40} -360 ${-30} -420 0 -430 C 30 -420 40 -360 0 -300 Z`.replace(/^/, '') + `|${a}`; });
	return (
		<DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={6}
			traits={['M 0 0 C 10 -100 -10 -200 0 -300', 'M 0 -120 C 40 -150 80 -150 100 -130 C 70 -110 30 -110 0 -120', ...petales.map((p) => { const [d, a] = p.split('|'); return rotD(d, +a, 0, -300); }), ovaleDv(0, -300, 30, 30)]}
			lavis={[...petales.map((p) => { const [d, a] = p.split('|'); return {d: rotD(d, +a, 0, -300), c: couleur, op: 0.85}; }), {d: ovaleDv(0, -300, 30, 30), c: '#f4c542'}, {d: 'M 0 -120 C 40 -150 80 -150 100 -130 C 70 -110 30 -110 0 -120 Z', c: '#5c9a4f'}]}
			vie={vivant ? balancerDv(0, 0, 4, 0.45) : undefined} />
	);
};
/** tourne un chemin fait de nombres (x y) autour de (cx, cy) : pratique pour répéter un pétale, une plume, un rayon */
export const rotD = (d: string, deg: number, cx = 0, cy = 0) => {
	const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
	const n: number[] = [];
	const out = d.replace(/-?\d+(\.\d+)?/g, (m) => { n.push(+m); return '§'; });
	let i = 0;
	return out.replace(/§ §/g, () => { const x = n[i++] - cx, y = n[i++] - cy; return `${(cx + x * c - y * s).toFixed(1)} ${(cy + x * s + y * c).toFixed(1)}`; });
};

// --- une maison, un bateau, la lune, une étoile, un cadre ovale ---
export const MaisonDv: React.FC<Base> = ({x = 540, y = 1200, s = 1, debut = 0, duree = 1.4, couleur = '#e9c9a0'}) => {
	const murs = 'M -200 0 L -200 -260 L 200 -260 L 200 0 Z', toit = 'M -240 -250 L 0 -440 L 240 -250 Z';
	return <DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={6} traits={[murs, toit, 'M -40 0 L -40 -130 L 40 -130 L 40 0', 'M -160 -200 L -80 -200 L -80 -130 L -160 -130 Z', 'M 80 -200 L 160 -200 L 160 -130 L 80 -130 Z']} lavis={[{d: murs, c: couleur}, {d: toit, c: '#b5562b'}, {d: 'M -40 0 L -40 -130 L 40 -130 L 40 0 Z', c: '#6b4a2f'}]} />;
};
export const BateauDv: React.FC<Base> = ({x = 540, y = 1200, s = 1, debut = 0, duree = 1.2, vivant = true, couleur = '#c4472f'}) => {
	const coque = 'M -220 -40 L 220 -40 L 160 40 L -160 40 Z', voile = 'M 10 -60 L 10 -360 L 190 -70 Z';
	return <DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={6} traits={[coque, 'M 0 -40 L 0 -380', voile, 'M -10 -80 L -10 -300 L -170 -80 Z']} lavis={[{d: coque, c: couleur}, {d: voile, c: '#f6efe2'}, {d: 'M -10 -80 L -10 -300 L -170 -80 Z', c: '#f6efe2'}]} vie={vivant ? ensembleDv(balancerDv(0, 0, 3, 0.4), flotterDv(8, 0.5)) : undefined} />;
};
export const LuneDv: React.FC<Base> = ({x = 800, y = 420, s = 1, debut = 0, duree = 0.9}) => {
	const l = 'M 40 -100 C -40 -90 -90 -20 -70 50 C -50 110 20 130 70 100 C 0 90 -30 30 -20 -20 C -10 -60 10 -90 40 -100 Z';
	return <DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={6} traits={[l]} lavis={[{d: l, c: '#f3d77a'}]} vie={flotterDv(6, 0.3)} />;
};
export const EtoileDv: React.FC<Base> = ({x = 540, y = 400, s = 1, debut = 0, duree = 0.6}) => {
	const e = 'M 0 -60 L 16 -18 L 60 -18 L 24 8 L 38 52 L 0 26 L -38 52 L -24 8 L -60 -18 L -16 -18 Z';
	return <DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={5} traits={[e]} lavis={[{d: e, c: '#f4c542'}]} vie={(tv, k) => `scale(${1 + k * 0.12 * Math.sin(tv * 4)})`} />;
};
/** un cadre ovale de portrait (pour une famille, un personnage), à remplir avec un autre dessin */

// --- la carte de l'Amérique du Nord : un vrai contour (Alaska, baie d'Hudson, île de Baffin, Grands Lacs, Floride, golfe du
// Mexique, Basse-Californie, Yucatán, jusqu'au Panama), calculé depuis les latitudes et longitudes puis lissé à main levée.
// Le centre de la carte est son point (0, 0) ; elle mesure 900 de large et 1086 de haut à s = 1.
// lieuAmeriqueDv(latitude, longitude) donne la position d'un lieu sur cette carte (à multiplier par s et ajouter à x, y).
const AN_CONTOUR: [number, number][] = [[-332, -524], [-279, -543], [-239, -532], [-217, -526], [-201, -484], [-177, -453], [-137, -425], [-70, -377], [8, -372], [63, -356], [103, -376], [127, -348], [127, -316], [99, -293], [80, -255], [83, -218], [102, -193], [147, -176], [192, -176], [215, -140], [236, -124], [240, -147], [237, -193], [223, -242], [207, -272], [198, -300], [238, -299], [266, -293], [295, -271], [305, -294], [306, -309], [342, -287], [366, -263], [426, -253], [444, -226], [424, -184], [390, -152], [398, -143], [402, -116], [442, -119], [450, -116], [419, -61], [398, -71], [371, -42], [383, -18], [365, 1], [346, 20], [344, 47], [344, 59], [339, 82], [352, 108], [320, 141], [306, 163], [294, 205], [310, 231], [324, 270], [314, 284], [295, 264], [283, 246], [260, 218], [224, 217], [204, 221], [190, 244], [150, 239], [111, 247], [75, 272], [79, 302], [71, 360], [98, 405], [124, 419], [162, 410], [184, 389], [197, 364], [235, 358], [227, 404], [219, 445], [267, 438], [302, 446], [305, 507], [376, 519], [342, 543], [286, 532], [241, 495], [183, 486], [161, 471], [117, 456], [39, 443], [-1, 423], [-43, 382], [-58, 341], [-98, 297], [-117, 261], [-141, 216], [-163, 192], [-149, 239], [-126, 290], [-114, 320], [-110, 341], [-141, 308], [-174, 255], [-181, 217], [-192, 175], [-205, 147], [-229, 133], [-242, 76], [-253, 29], [-241, -11], [-221, -59], [-218, -95], [-238, -138], [-235, -207], [-256, -262], [-257, -287], [-267, -316], [-297, -353], [-342, -367], [-387, -372], [-450, -382], [-421, -385], [-378, -392], [-386, -436], [-381, -476], [-338, -498]];
const AN_BAFFIN: [number, number][] = [[129, -462], [161, -458], [204, -441], [254, -413], [272, -377], [279, -337], [249, -336], [214, -347], [204, -373], [181, -393], [157, -408], [113, -410], [89, -439]];
const AN_LACS: [number, number][][] = [
	[[124, -29], [141, -37], [175, -36], [205, -40], [198, -61], [167, -70], [150, -61], [134, -46]],
	[[195, -28], [177, -10], [178, 22], [187, 41], [198, 30], [191, 4], [204, -23]],
	[[213, -33], [223, -19], [222, 4], [241, 10], [248, -16], [240, -28], [239, -42], [218, -39]],
	[[234, 33], [251, 34], [270, 17], [280, 1], [262, 11], [244, 24]],
	[[269, -1], [300, -11], [305, -23], [280, -17], [271, -8]],
];
export const AMERIQUE_NORD_DV = lisseDv(AN_CONTOUR, true, 0.42);
export const BAFFIN_DV = lisseDv(AN_BAFFIN, true, 0.45);
export const GRANDS_LACS_DV = AN_LACS.map((l) => lisseDv(l, true, 0.4));
export const lieuAmeriqueDv = (lat: number, lon: number): [number, number] => {
	const r = Math.PI / 180, p = lat * r, l = lon * r, p0 = 48 * r, l0 = -100 * r;
	const k = Math.sqrt(2 / (1 + Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l - l0)));
	const X = k * Math.cos(p) * Math.sin(l - l0), Y = -k * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l - l0));
	return [Math.round((X - (-0.041555)) * 911.067), Math.round((Y - (0.051352)) * 911.067)];
};
/** la carte qui se trace (la côte, Baffin, puis les Grands Lacs), puis se colore : terre verte, lacs bleus */
export const CarteAmeriqueDv: React.FC<Base & {terre?: string; eau?: string; ep?: number}> = ({x = 540, y = 860, s = 1, debut = 0, duree = 2.2, terre = '#c8d6a0', eau = '#7fb0d0', ep = 6}) => (
	<DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={ep} traits={[AMERIQUE_NORD_DV, BAFFIN_DV, ...GRANDS_LACS_DV]}
		lavis={[{d: AMERIQUE_NORD_DV, c: terre, op: 0.85}, {d: BAFFIN_DV, c: terre, op: 0.85}, ...GRANDS_LACS_DV.map((l) => ({d: l, c: eau, op: 0.9}))]} />
);
export const CadreDv: React.FC<Base & {rx?: number; ry?: number; children?: React.ReactNode}> = ({x = 540, y = 800, s = 1, debut = 0, duree = 0.9, rx = 160, ry = 200, couleur = '#c9a24a', children}) => (
	<DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={6} traits={[ovaleDv(0, 0, rx + 26, ry + 26), ovaleDv(0, 0, rx, ry)]} lavis={[{d: `${ovaleDv(0, 0, rx + 26, ry + 26)} ${ovaleDv(0, 0, rx, ry)}`, c: couleur, op: 0.8}, {d: ovaleDv(0, 0, rx, ry), c: '#fbf6ea', op: 0.7}]}>{children}</DessinDv>
);
/** une flèche dessinée à la plume, de `de` vers `a` (coordonnées de la page) */
export const FlecheDv: React.FC<{de: [number, number]; a: [number, number]; debut?: number; duree?: number; courbe?: number; couleur?: string; ep?: number}> = ({de, a, debut = 0, duree = 0.6, courbe = 0.2, couleur, ep = 7}) => {
	const mx = (de[0] + a[0]) / 2, my = (de[1] + a[1]) / 2, dx = a[0] - de[0], dy = a[1] - de[1];
	const cx = mx - dy * courbe, cy = my + dx * courbe, ang = Math.atan2(a[1] - cy, a[0] - cx), L = 34;
	const p1 = [a[0] - L * Math.cos(ang - 0.5), a[1] - L * Math.sin(ang - 0.5)], p2 = [a[0] - L * Math.cos(ang + 0.5), a[1] - L * Math.sin(ang + 0.5)];
	return <DessinDv debut={debut} duree={duree} ep={ep} encre={couleur} plume={false} traits={[`M ${de[0]} ${de[1]} Q ${cx} ${cy} ${a[0]} ${a[1]}`, `M ${p1[0]} ${p1[1]} L ${a[0]} ${a[1]} L ${p2[0]} ${p2[1]}`]} />;
};

/** l'interrogation ou l'exclamation tracée en grand */
export const SigneDv: React.FC<Base & {signe?: '?' | '!'}> = ({x = 540, y = 700, s = 1, debut = 0, duree = 0.8, signe = '?', couleur}) => (
	<DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={16} encre={couleur}
		traits={signe === '?' ? ['M -70 -120 C -70 -200 70 -200 70 -120 C 70 -60 0 -50 0 10 L 0 40', ovaleDv(0, 100, 6, 6)] : ['M 0 -190 L 0 30', ovaleDv(0, 100, 6, 6)]}
		vie={(tv, k) => `rotate(${k * 6 * Math.sin(tv * 3)})`} />
);

/** utile pour un plan : un mot ou un chiffre qui « tombe » sur la page et rebondit, écrit à la main */
export const TamponDv: React.FC<{x: number; y: number; texte: string; debut?: number; taille?: number; couleur?: string; rot?: number}> = ({x, y, texte, debut = 0, taille = 96, couleur, rot = -6}) => {
	const t = useTA(), pap = usePapierDv();
	const k = interpolate(t, [debut, debut + 0.25], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.back(2.2))});
	if (k <= 0) return null;
	return <text x={x} y={y} textAnchor="middle" transform={`rotate(${rot} ${x} ${y}) translate(${x} ${y}) scale(${0.4 + 0.6 * k}) translate(${-x} ${-y})`} opacity={k} style={{fontFamily: CALADEA, fontStyle: 'italic', fontWeight: 700, fontSize: taille, fill: couleur || pap.accent}}>{insec(texte)}</text>;
};
