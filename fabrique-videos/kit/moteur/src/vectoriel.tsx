// Le dessin vectoriel « explication » (3.21, lot C de l'audit) : des personnages aux vraies proportions (environ 7 têtes),
// sans contour noir, en aplats à deux tons (la lumière vient d'en haut à gauche, l'ombre tombe à droite), des mains, des
// poses (debout, montrer, expliquer, bras croisés, téléphone, mains en l'air, poings sur les hanches, saluer, marcher, assis
// derrière un bureau), et des décors complets (bureau, désert, ville la nuit), avec le titre en bandes empilées.
// Tout est dessiné ici en SVG : gratuit, aucune image générée, aucun personnage réel ni connu.
import React from 'react';
import {ACCENT, SUR_ACCENT, POLICE_TITRE} from './identite';
import {largeurDe, usePolice} from './relief';

// ——— outils ———
export function nuance(hex: string, k: number) {   // k < 0 : plus foncé, k > 0 : plus clair
	const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
	const f = c.map((v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))));
	return '#' + f.map((v) => v.toString(16).padStart(2, '0')).join('');
}
const r1 = (n: number) => Math.round(n * 10) / 10;
type P = [number, number];
/** un tirage toujours le même pour une même graine */
export const hasard = (g: number) => { const x = Math.sin(g * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const useIdSvg = () => 'v' + React.useId().replace(/[^a-zA-Z0-9]/g, '');

/** le coude : la main va vers sa cible, le bras plie du côté demandé (sens = 1 ou -1) */
function coude(e: P, cible: P, l1: number, l2: number, sens: number): [P, P] {
	let dx = cible[0] - e[0], dy = cible[1] - e[1];
	let d = Math.hypot(dx, dy) || 1;
	const max = (l1 + l2) * 0.999;
	if (d > max) { dx *= max / d; dy *= max / d; d = max; }
	const a = Math.atan2(dy, dx);
	const b = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
	const c: P = [e[0] + l1 * Math.cos(a + sens * b), e[1] + l1 * Math.sin(a + sens * b)];
	return [c, [e[0] + dx, e[1] + dy]];
}

/** un membre effilé (bras, jambe, manche) : un polygone le long des points, et des ronds aux articulations */
function membre(pts: P[], w0: number, w1: number) {
	const n = pts.length, ws = pts.map((_, i) => w0 + (w1 - w0) * (i / (n - 1)));
	const gauche: P[] = [], droite: P[] = [];
	for (let i = 0; i < n; i++) {
		const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
		const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
		const nx = -dy / L, ny = dx / L, w = ws[i] / 2;
		gauche.push([pts[i][0] + nx * w, pts[i][1] + ny * w]);
		droite.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
	}
	const d = 'M ' + [...gauche, ...droite.reverse()].map((p) => `${r1(p[0])} ${r1(p[1])}`).join(' L ') + ' Z';
	return {d, ronds: pts.map((p, i) => [p[0], p[1], ws[i] / 2] as [number, number, number])};
}
/** le membre et son ombre : la même forme, plus étroite, décalée vers le côté sans lumière (en bas à droite) */
const Membre: React.FC<{pts: P[]; w0: number; w1: number; c: string; ombre?: number; bouts?: boolean}> = ({pts, w0, w1, c, ombre = 0.22, bouts = true}) => {
	const m = membre(pts, w0, w1);
	const dx = pts[pts.length - 1][0] - pts[0][0], dy = pts[pts.length - 1][1] - pts[0][1], L = Math.hypot(dx, dy) || 1;
	let nx = -dy / L, ny = dx / L;
	if (nx + ny * 0.6 < 0) { nx = -nx; ny = -ny; }
	const o = membre(pts.map(([x, y], i) => [x + nx * (w0 + (w1 - w0) * i / (pts.length - 1)) * 0.27, y + ny * (w0 + (w1 - w0) * i / (pts.length - 1)) * 0.27] as P), w0 * 0.46, w1 * 0.46);
	return (
		<g>
			<path d={m.d} fill={c} />
			{m.ronds.slice(bouts ? 0 : 1, bouts ? undefined : -1).map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={c} />)}
			<path d={o.d} fill={nuance(c, -ombre)} />
			{o.ronds.slice(1, -1).map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={nuance(c, -ombre)} />)}
		</g>
	);
};

// ——— le personnage ———
export type Pose = 'debout' | 'montre' | 'explique' | 'bras_croises' | 'telephone' | 'mains_en_l_air' | 'poings_hanches' | 'salue' | 'marche' | 'assis_bureau' | 'pense';
export type Coiffure = 'courts' | 'raie' | 'rases' | 'chauve' | 'longs' | 'queue' | 'chignon' | 'boucles' | 'degarni';
export type Haut = 'costume' | 'chemise' | 'tshirt' | 'pull' | 'uniforme' | 'blouse' | 'robe' | 'veste_sport';
export type Gens = {
	peau?: string; cheveux?: string; coiffure?: Coiffure; haut?: Haut; couleur?: string; bas?: string; cravate?: string;
	chaussures?: string; barbe?: 'aucune' | 'courte' | 'barbe' | 'moustache'; lunettes?: 'aucune' | 'rondes' | 'carrees' | 'soleil';
	chapeau?: 'aucun' | 'casquette' | 'bonnet' | 'casque'; femme?: boolean;
};
const PEAUX = ['#f3d2b8', '#e9b996', '#d39c72', '#b67a52', '#8c5634', '#5e3822'];
/** une personne inventée tirée d'une graine (toujours la même pour la même graine) : pour les foules et les figurants */
export const gensAuHasard = (g: number): Gens => {
	const h = (k: number) => hasard(g * 13 + k);
	const femme = h(1) < 0.5;
	const coiff: Coiffure[] = femme ? ['longs', 'queue', 'chignon', 'boucles', 'courts'] : ['courts', 'raie', 'rases', 'chauve', 'boucles', 'degarni'];
	const hauts: Haut[] = femme ? ['chemise', 'pull', 'robe', 'veste_sport', 'tshirt'] : ['chemise', 'pull', 'tshirt', 'veste_sport', 'costume'];
	const couleurs = ['#3e6fb0', '#c8473f', '#3f8f6b', '#d9a23a', '#6d5aa8', '#2f3b4f', '#b55d84', '#4aa3b5', '#8a5a3c'];
	return {
		femme, peau: PEAUX[Math.floor(h(2) * PEAUX.length)], cheveux: ['#2a1d17', '#4a2f1f', '#7a4d2a', '#c9a15a', '#9a9590', '#1c1c22'][Math.floor(h(3) * 6)],
		coiffure: coiff[Math.floor(h(4) * coiff.length)], haut: hauts[Math.floor(h(5) * hauts.length)], couleur: couleurs[Math.floor(h(6) * couleurs.length)],
		bas: ['#2c3445', '#3b3f4a', '#5a4a3a', '#26303f', '#6a6f7a'][Math.floor(h(7) * 5)], barbe: !femme && h(8) < 0.3 ? (h(9) < 0.5 ? 'courte' : 'barbe') : 'aucune',
		lunettes: h(10) < 0.2 ? 'carrees' : 'aucune',
	};
};

type Cibles = {g: P; d: P; sg: number; sd: number; main_g?: 'ouverte' | 'poing' | 'index'; main_d?: 'ouverte' | 'poing' | 'index'};
function cibles(pose: Pose, t: number): Cibles {
	const ond = Math.sin(t * 6);
	switch (pose) {
		case 'montre': return {g: [-96, -330], d: [300, -620 + Math.sin(t * 2) * 6], sg: 1, sd: 1, main_d: 'index'};
		case 'explique': return {g: [-100, -335], d: [150, -545 + Math.sin(t * 3) * 14], sg: 1, sd: 1, main_d: 'ouverte'};
		case 'bras_croises': return {g: [62, -452], d: [-62, -462], sg: 1, sd: -1, main_g: 'poing', main_d: 'poing'};
		case 'telephone': return {g: [-98, -332], d: [46, -638], sg: 1, sd: -1, main_d: 'poing'};
		case 'mains_en_l_air': return {g: [-170, -790 + ond * 6], d: [170, -790 - ond * 6], sg: 1, sd: -1, main_g: 'ouverte', main_d: 'ouverte'};
		case 'poings_hanches': return {g: [-58, -372], d: [58, -372], sg: 1, sd: -1, main_g: 'poing', main_d: 'poing'};
		case 'salue': return {g: [-96, -330], d: [150 + ond * 25, -800], sg: 1, sd: -1, main_d: 'ouverte'};
		case 'pense': return {g: [44, -455], d: [22, -600], sg: 1, sd: -1, main_g: 'poing', main_d: 'poing'};
		case 'assis_bureau': return {g: [-96, -352 + Math.max(0, Math.sin(t * 5)) * 6], d: [100, -350], sg: 1, sd: -1, main_g: 'poing', main_d: 'poing'};
		case 'marche': return {g: [-92 - Math.sin(t * 7) * 30, -332], d: [92 + Math.sin(t * 7) * 30, -332], sg: 1, sd: -1};
		default: return {g: [-94, -330], d: [94, -330], sg: 1, sd: -1};
	}
}

const Main: React.FC<{p: P; dir: number; peau: string; type?: 'ouverte' | 'poing' | 'index'}> = ({p, dir, peau, type = 'ouverte'}) => {
	const a = dir * 180 / Math.PI;
	const o = nuance(peau, -0.18);
	return (
		<g transform={`translate(${r1(p[0])} ${r1(p[1])}) rotate(${r1(a)})`}>
			{type === 'index' && <><rect x={6} y={-9} width={42} height={12} rx={6} fill={peau} /><rect x={6} y={-3} width={40} height={6} rx={3} fill={o} /></>}
			{type === 'ouverte' && [-10, -3, 4, 11].map((y, i) => <rect key={i} x={10} y={y - 3.5} width={i === 0 || i === 3 ? 26 : 32} height={8} rx={4} fill={i > 1 ? o : peau} />)}
			<ellipse cx={8} cy={0} rx={type === 'poing' ? 17 : 16} ry={type === 'poing' ? 16 : 14} fill={peau} />
			<path d="M 0 4 Q 10 18 22 6" fill={o} opacity={0.9} />
			<ellipse cx={4} cy={-13} rx={10} ry={6} fill={peau} transform="rotate(-25 4 -13)" />
		</g>
	);
};

/** une personne, les pieds en (x, y), haute de h pixels (environ 700 par défaut) ; assise (assis, ou la pose « assis_bureau »),
 *  (x, y) est le bord avant du plateau du bureau à poser devant elle */
export const Personne: React.FC<{x: number; y: number; h?: number; gens?: Gens; pose?: Pose; t?: number; flip?: boolean; humeur?: 'neutre' | 'sourire' | 'inquiet' | 'choc' | 'fache'; parle?: boolean; regard?: number; assis?: boolean}> = ({
	x, y, h = 700, gens = {}, pose = 'debout', t = 0, flip, humeur = 'neutre', parle, regard = 0, assis: assisDemande,
}) => {
	const id = useIdSvg();
	const g: Required<Gens> = {
		peau: '#e9b996', cheveux: '#3a2a20', coiffure: 'courts', haut: 'chemise', couleur: '#3e6fb0', bas: '#2c3445', cravate: '#b8333a',
		chaussures: '#1f1a1a', barbe: 'aucune', lunettes: 'aucune', chapeau: 'aucun', femme: false, ...gens,
	} as Required<Gens>;
	const s = h / 700;
	// assis derrière un bureau : avec la pose « assis_bureau » (les poings sur le plateau) ou avec n'importe quel geste (assis)
	const assis = pose === 'assis_bureau' || !!assisDemande;
	const respire = Math.sin(t * 2.2) * 2.5;
	const peauO = nuance(g.peau, -0.2);
	const veste = g.haut === 'costume' || g.haut === 'blouse' || g.haut === 'veste_sport';
	const cHaut = g.haut === 'blouse' ? '#f2f1ec' : g.couleur;
	const cBras = cHaut;
	const manchesCourtes = g.haut === 'tshirt' || g.haut === 'robe';
	const robe = g.haut === 'robe';
	const largeEp = g.femme ? 66 : 76, largeTaille = g.femme ? 50 : 58, largeHanche = g.femme ? 66 : 60;
	const yEp = -556 + respire;
	const c = cibles(pose, t);
	// les jambes
	const pas = pose === 'marche' ? Math.sin(t * 7) : 0;
	const jambes: P[][] = assis ? [] : [
		[[-30, -335], [-33 - pas * 40, -172 + Math.abs(pas) * 6], [-36 - pas * 70, -18]],
		[[30, -335], [33 + pas * 40, -172 + Math.abs(pas) * 6], [36 + pas * 70, -18]],
	];
	// le torse
	const torse = `M ${-largeEp} ${yEp + 8} Q ${-largeEp} ${yEp - 6} ${-largeEp + 22} ${yEp - 10} L ${largeEp - 22} ${yEp - 10} Q ${largeEp} ${yEp - 6} ${largeEp} ${yEp + 8} `
		+ `L ${largeTaille + 4} -400 Q ${largeHanche} -360 ${largeHanche} -318 L ${-largeHanche} -318 Q ${-largeHanche} -360 ${-largeTaille - 4} -400 Z`;
	const robeD = `M ${-largeTaille} -400 L ${largeTaille} -400 L 104 -150 Q 0 -134 -104 -150 Z`;
	// les bras
	const epG: P = [-largeEp + 10, yEp + 12], epD: P = [largeEp - 10, yEp + 12];
	const [cg, mg] = coude(epG, c.g, 128, 118, c.sg), [cd, md] = coude(epD, c.d, 128, 118, c.sd);
	const dirG = Math.atan2(mg[1] - cg[1], mg[0] - cg[0]), dirD = Math.atan2(md[1] - cd[1], md[0] - cd[0]);
	const brasDevant = pose === 'bras_croises' || pose === 'pense';
	const bras = (ep: P, co: P, ma: P, dir: number, type: Cibles['main_g'], k: string) => (
		<g key={k}>
			<Membre pts={[ep, co]} w0={g.femme ? 34 : 40} w1={g.femme ? 30 : 34} c={cBras} />
			{manchesCourtes
				? <><Membre pts={[co, ma]} w0={26} w1={22} c={g.peau} /><Membre pts={[ep, [ep[0] + (co[0] - ep[0]) * 0.45, ep[1] + (co[1] - ep[1]) * 0.45]]} w0={g.femme ? 38 : 44} w1={g.femme ? 36 : 42} c={cBras} /></>
				: <><Membre pts={[co, ma]} w0={g.femme ? 30 : 34} w1={g.femme ? 26 : 30} c={cBras} />
					{veste && g.haut !== 'blouse' && <circle cx={ma[0] - Math.cos(dir) * 8} cy={ma[1] - Math.sin(dir) * 8} r={14} fill="#f4f2ee" />}</>}
			<Main p={ma} dir={dir} peau={g.peau} type={type} />
		</g>
	);
	const yeuxY = -650, ty = regard * 3;
	const cligne = t > 0.7 && (Math.floor(t * 30) % 97) < 3;   // jamais les yeux fermés sur la première image d'un plan (l'accroche, la couverture)
	const bouche = parle ? 3 + Math.abs(Math.sin(t * 17)) * 9 : 0;
	const tete = (
		<g>
			{/* les cheveux derrière la tête */}
			{(g.coiffure === 'longs' || g.coiffure === 'boucles') && <path d={g.coiffure === 'longs' ? 'M -52 -680 Q -64 -600 -58 -540 L 58 -540 Q 64 -600 52 -680 Z' : 'M -56 -690 Q -78 -640 -60 -585 L 60 -585 Q 78 -640 56 -690 Z'} fill={nuance(g.cheveux, -0.12)} />}
			{g.coiffure === 'queue' && <path d="M 34 -690 Q 78 -660 66 -590 Q 58 -560 44 -585 Q 56 -640 30 -672 Z" fill={nuance(g.cheveux, -0.1)} />}
			{/* le cou */}
			<rect x={-16} y={-606} width={32} height={56} fill={g.peau} />
			<path d="M -16 -598 Q 0 -578 16 -598 L 16 -586 Q 0 -566 -16 -586 Z" fill={peauO} />
			{/* les oreilles */}
			<ellipse cx={-42} cy={-646} rx={9} ry={14} fill={g.peau} /><ellipse cx={42} cy={-646} rx={9} ry={14} fill={peauO} />
			{/* le visage, avec son ombre à droite */}
			<clipPath id={`${id}t`}><path d="M -42 -662 Q -42 -706 0 -706 Q 42 -706 42 -662 L 40 -630 Q 34 -598 0 -592 Q -34 -598 -40 -630 Z" /></clipPath>
			<path d="M -42 -662 Q -42 -706 0 -706 Q 42 -706 42 -662 L 40 -630 Q 34 -598 0 -592 Q -34 -598 -40 -630 Z" fill={g.peau} />
			<g clipPath={`url(#${id}t)`}>
				<path d="M 18 -720 Q 34 -650 14 -588 L 60 -588 L 60 -720 Z" fill={peauO} opacity={0.85} />
				{g.barbe === 'courte' && <path d="M -44 -640 Q -40 -596 0 -590 Q 40 -596 44 -640 L 44 -582 L -44 -582 Z" fill={g.cheveux} opacity={0.35} />}
				{g.barbe === 'barbe' && <path d="M -44 -648 Q -42 -590 0 -584 Q 42 -590 44 -648 L 30 -632 Q 0 -614 -30 -632 Z" fill={g.cheveux} />}
			</g>
			{g.barbe === 'barbe' && <path d="M -30 -632 Q 0 -606 30 -632 Q 26 -592 0 -586 Q -26 -592 -30 -632 Z" fill={g.cheveux} />}
			{/* les sourcils, les yeux, le nez, la bouche */}
			{(() => {
				const fr = humeur === 'fache' ? 5 : humeur === 'inquiet' ? -5 : 0;
				return <g fill="none" stroke={nuance(g.cheveux, -0.15)} strokeWidth={4.5} strokeLinecap="round">
					<path d={`M -24 ${-668 - (humeur === 'choc' ? 6 : 0) + (fr < 0 ? 0 : 0)} L -8 ${-668 + fr - (humeur === 'choc' ? 6 : 0)}`} />
					<path d={`M 24 ${-668 - (humeur === 'choc' ? 6 : 0)} L 8 ${-668 + fr - (humeur === 'choc' ? 6 : 0)}`} />
				</g>;
			})()}
			{cligne
				? <g stroke="#2a1d1a" strokeWidth={3.5} strokeLinecap="round"><path d={`M -21 ${yeuxY} L -9 ${yeuxY}`} /><path d={`M 9 ${yeuxY} L 21 ${yeuxY}`} /></g>
				: <g fill="#241a18">
					<ellipse cx={-15 + ty} cy={yeuxY} rx={humeur === 'choc' ? 6 : 4.8} ry={humeur === 'choc' ? 7.5 : 6.2} />
					<ellipse cx={15 + ty} cy={yeuxY} rx={humeur === 'choc' ? 6 : 4.8} ry={humeur === 'choc' ? 7.5 : 6.2} />
				</g>}
			<path d="M 3 -652 Q -5 -636 -3 -628 Q 4 -624 10 -628" fill="none" stroke={peauO} strokeWidth={4} strokeLinecap="round" />
			{g.barbe === 'moustache' && <path d="M -16 -618 Q 0 -628 16 -618 Q 8 -612 0 -615 Q -8 -612 -16 -618 Z" fill={g.cheveux} />}
			{bouche > 0
				? <ellipse cx={0} cy={-608} rx={9} ry={bouche / 2 + 1} fill="#6e2a2a" />
				: humeur === 'sourire' ? <path d="M -13 -612 Q 0 -600 13 -612" fill="none" stroke="#7a3a32" strokeWidth={4} strokeLinecap="round" />
				: humeur === 'choc' ? <ellipse cx={0} cy={-607} rx={7} ry={9} fill="#6e2a2a" />
				: humeur === 'inquiet' || humeur === 'fache' ? <path d="M -11 -604 Q 0 -612 11 -604" fill="none" stroke="#7a3a32" strokeWidth={4} strokeLinecap="round" />
				: <path d="M -10 -608 L 10 -608" stroke="#7a3a32" strokeWidth={4} strokeLinecap="round" />}
			{/* les cheveux devant */}
			{g.coiffure === 'courts' && <path d="M -44 -652 Q -50 -716 0 -718 Q 50 -716 44 -652 Q 40 -684 22 -690 Q -10 -680 -30 -690 Q -42 -680 -44 -652 Z" fill={g.cheveux} />}
			{g.coiffure === 'raie' && <path d="M -44 -650 Q -50 -720 4 -720 Q 52 -716 44 -650 Q 42 -690 20 -694 Q -16 -700 -26 -682 Q -38 -676 -44 -650 Z" fill={g.cheveux} />}
			{g.coiffure === 'rases' && <path d="M -43 -660 Q -44 -710 0 -712 Q 44 -710 43 -660 Q 36 -694 0 -696 Q -36 -694 -43 -660 Z" fill={g.cheveux} opacity={0.75} />}
			{g.coiffure === 'degarni' && <><path d="M -44 -640 Q -46 -676 -36 -684 L -30 -660 Q -36 -650 -40 -632 Z" fill={g.cheveux} /><path d="M 44 -640 Q 46 -676 36 -684 L 30 -660 Q 36 -650 40 -632 Z" fill={g.cheveux} /></>}
			{(g.coiffure === 'longs' || g.coiffure === 'queue' || g.coiffure === 'chignon') && <path d="M -46 -630 Q -54 -722 4 -722 Q 56 -718 46 -630 Q 40 -680 16 -694 Q -14 -688 -34 -676 Q -44 -660 -46 -630 Z" fill={g.cheveux} />}
			{g.coiffure === 'chignon' && <circle cx={0} cy={-728} r={22} fill={g.cheveux} />}
			{g.coiffure === 'boucles' && Array.from({length: 9}).map((_, i) => { const a = Math.PI * (1 + i / 8); return <circle key={i} cx={Math.cos(a) * 44} cy={-664 + Math.sin(a) * 50} r={17} fill={g.cheveux} />; })}
			{g.coiffure !== 'chauve' && g.coiffure !== 'rases' && <path d="M -30 -708 Q -6 -716 14 -712" fill="none" stroke={nuance(g.cheveux, 0.25)} strokeWidth={4} strokeLinecap="round" opacity={0.6} />}
			{g.coiffure === 'chauve' && <ellipse cx={-14} cy={-694} rx={14} ry={6} fill="#fff" opacity={0.25} />}
			{/* les lunettes, le chapeau */}
			{g.lunettes !== 'aucune' && <g fill={g.lunettes === 'soleil' ? '#1d1f26' : 'none'} stroke="#1d1f26" strokeWidth={3.5}>
				{g.lunettes === 'rondes' ? <><circle cx={-15} cy={yeuxY} r={11} /><circle cx={15} cy={yeuxY} r={11} /></> : <><rect x={-28} y={yeuxY - 9} width={24} height={18} rx={4} /><rect x={4} y={yeuxY - 9} width={24} height={18} rx={4} /></>}
				<path d={`M -4 ${yeuxY} L 4 ${yeuxY}`} fill="none" />
			</g>}
			{g.chapeau === 'casquette' && <><path d="M -46 -664 Q -46 -726 0 -726 Q 46 -726 46 -664 Z" fill={g.couleur} /><path d="M -10 -668 Q 40 -676 74 -660 L 70 -652 Q 30 -662 -10 -660 Z" fill={nuance(g.couleur, -0.25)} /></>}
			{g.chapeau === 'bonnet' && <><path d="M -46 -660 Q -48 -738 0 -738 Q 48 -738 46 -660 Z" fill={g.couleur} /><rect x={-48} y={-672} width={96} height={16} rx={6} fill={nuance(g.couleur, -0.2)} /></>}
			{g.chapeau === 'casque' && (g.haut === 'uniforme'
				? <><path d="M -54 -668 Q -52 -734 0 -734 Q 52 -734 54 -668 Z" fill={nuance(g.couleur, -0.16)} /><path d="M -78 -662 Q -60 -682 0 -684 Q 60 -682 78 -662 Q 0 -650 -78 -662 Z" fill={nuance(g.couleur, -0.3)} /></>   // le casque d'un soldat, de la couleur de son uniforme
				: <><path d="M -50 -664 Q -50 -742 0 -742 Q 50 -742 50 -664 Z" fill="#e8b830" /><rect x={-58} y={-670} width={116} height={12} rx={5} fill="#c99a1e" /><path d="M -4 -740 L -4 -668 L 4 -668 L 4 -740 Z" fill="#c99a1e" /></>)}
		</g>
	);
	const cJambes = robe ? g.peau : g.bas;
	return (
		<g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
			{/* l'ombre au sol */}
			{!assis && <ellipse cx={0} cy={0} rx={110} ry={16} fill="#000" opacity={0.18} />}
			{/* assis : (x, y) est le bord avant du plateau du bureau ; le dossier du fauteuil dépasse derrière lui */}
			{assis && <g transform="translate(0 300)"><path d="M -120 -330 L -112 -640 Q -110 -690 -60 -694 L 60 -694 Q 110 -690 112 -640 L 120 -330 Z" fill="#3a2a26" /><path d="M 40 -694 L 60 -694 Q 110 -690 112 -640 L 120 -330 L 70 -330 Z" fill="#000" opacity={0.22} /></g>}
			<g transform={assis ? 'translate(0 300)' : undefined}>
				{jambes.map((j, i) => <g key={i}>
					<Membre pts={j} w0={robe ? 28 : 52} w1={robe ? 24 : 40} c={i === 0 ? cJambes : nuance(cJambes, -0.04)} />
					<path d={`M ${j[2][0] - 26} ${j[2][1] + 4} Q ${j[2][0] - 26} ${j[2][1] - 14} ${j[2][0]} ${j[2][1] - 14} Q ${j[2][0] + (i ? 40 : 20)} ${j[2][1] - 10} ${j[2][0] + (i ? 44 : 24)} ${j[2][1] + 10} L ${j[2][0] + (i ? 44 : 24)} ${j[2][1] + 18} L ${j[2][0] - 26} ${j[2][1] + 18} Z`} fill={g.chaussures} transform={i ? undefined : `translate(${2 * j[2][0]} 0) scale(-1 1)`} />
				</g>)}
				{!brasDevant && bras(epG, cg, mg, dirG, c.main_g, 'g')}
				{/* le torse et son ombre */}
				<clipPath id={`${id}c`}><path d={torse} />{robe && <path d={robeD} />}</clipPath>
				<path d={torse} fill={cHaut} />
				{robe && <path d={robeD} fill={cHaut} />}
				<g clipPath={`url(#${id}c)`}>
					{g.haut === 'costume' && <><path d={`M -22 ${yEp - 10} L 0 -440 L 22 ${yEp - 10} Z`} fill="#f4f2ee" /><path d={`M -7 ${yEp - 4} L 7 ${yEp - 4} L 10 -455 L 0 -438 L -10 -455 Z`} fill={g.cravate} /></>}
					{g.haut === 'blouse' && <><path d={`M -22 ${yEp - 10} L 0 -470 L 22 ${yEp - 10} Z`} fill="#8fb4d8" /></>}
					{g.haut === 'veste_sport' && <path d={`M -3 ${yEp - 10} L 3 ${yEp - 10} L 3 -318 L -3 -318 Z`} fill={nuance(cHaut, -0.3)} />}
					{veste && <><path d={`M -22 ${yEp - 10} L -3 -440 L -8 -318 L -2 -318 L 0 -440 Z`} fill={nuance(cHaut, -0.18)} />
						<path d={`M -22 ${yEp - 10} L -36 -500 L -14 -486 L 0 -440 Z`} fill={nuance(cHaut, 0.12)} /><path d={`M 22 ${yEp - 10} L 36 -500 L 14 -486 L 0 -440 Z`} fill={nuance(cHaut, -0.08)} /></>}
					{g.haut === 'chemise' && <><path d={`M -24 ${yEp - 10} L 0 ${yEp + 18} L 24 ${yEp - 10} L 14 ${yEp + 26} L 0 ${yEp + 14} L -14 ${yEp + 26} Z`} fill={nuance(cHaut, 0.2)} />
						{[0, 1, 2, 3].map((i) => <circle key={i} cx={0} cy={yEp + 50 + i * 48} r={3.5} fill={nuance(cHaut, -0.3)} />)}</>}
					{g.haut === 'pull' && <><path d={`M -26 ${yEp - 10} Q 0 ${yEp + 22} 26 ${yEp - 10}`} fill="none" stroke={nuance(cHaut, -0.2)} strokeWidth={9} /><rect x={-70} y={-340} width={140} height={22} fill={nuance(cHaut, -0.14)} /></>}
					{(g.haut === 'tshirt' || g.haut === 'robe') && <path d={`M -24 ${yEp - 10} Q 0 ${yEp + 20} 24 ${yEp - 10} Z`} fill={g.peau} />}
					{g.haut === 'uniforme' && <><rect x={-48} y={yEp + 40} width={36} height={30} rx={4} fill={nuance(cHaut, -0.14)} /><rect x={12} y={yEp + 40} width={36} height={30} rx={4} fill={nuance(cHaut, -0.14)} />
						<rect x={-70} y={-352} width={140} height={18} fill="#3a3024" /><rect x={-10} y={-355} width={20} height={24} fill="#c9a24a" /><path d={`M -24 ${yEp - 10} L 0 ${yEp + 22} L 24 ${yEp - 10}`} fill={nuance(cHaut, 0.18)} /></>}
					{/* l'ombre de droite, et le pli sous la poitrine */}
					<path d={`M 26 ${yEp - 20} Q 44 -460 30 -300 L 120 -300 L 120 ${yEp - 20} Z`} fill="#000" opacity={0.16} />
					<path d={`M -40 -470 Q -10 -462 20 -474`} fill="none" stroke="#000" strokeWidth={4} opacity={0.12} strokeLinecap="round" />
					{!robe && <path d={`M -${largeHanche} -330 L ${largeHanche} -330 L ${largeHanche} -318 L -${largeHanche} -318 Z`} fill="#000" opacity={0.15} />}
					{robe && <path d={`M 40 -400 L 110 -150 L 60 -150 L 30 -400 Z`} fill="#000" opacity={0.14} />}
				</g>
				{tete}
				{!brasDevant && bras(epD, cd, md, dirD, c.main_d, 'd')}
				{brasDevant && <>{bras(epD, cd, md, dirD, c.main_d, 'd')}{bras(epG, cg, mg, dirG, c.main_g, 'g')}</>}
			</g>
		</g>
	);
};

/** une personne allongée, vue de côté (elle regarde l'horizon aux jumelles), la tête vers la droite ; (x, y) = le sol sous la poitrine */
export const PersonneAllongee: React.FC<{x: number; y: number; h?: number; gens?: Gens; flip?: boolean; t?: number}> = ({x, y, h = 700, gens = {}, flip, t = 0}) => {
	const g = {peau: '#d39c72', cheveux: '#2a1d17', couleur: '#8a7a52', bas: '#6b5d40', chaussures: '#2a2420', ...gens};
	const s = h / 700, o = nuance(g.couleur, -0.2);
	const souffle = Math.sin(t * 2) * 2;
	return (
		<g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
			<ellipse cx={-120} cy={4} rx={360} ry={18} fill="#000" opacity={0.18} />
			<Membre pts={[[-150, -40], [-330, -36], [-470, -26]]} w0={54} w1={42} c={g.bas} />
			<Membre pts={[[-150, -54], [-320, -60], [-460, -56]]} w0={50} w1={40} c={nuance(g.bas, 0.06)} />
			<path d="M -500 -78 L -462 -78 L -462 -10 L -500 -10 Z" fill={g.chaussures} /><path d="M -490 -94 L -456 -94 L -456 -40 L -490 -40 Z" fill={nuance(g.chaussures, 0.1)} />
			<path d={`M -170 ${-96 - souffle} Q -40 ${-118 - souffle} 70 -96 L 90 -20 L -170 -14 Z`} fill={g.couleur} />
			<path d="M -170 -40 Q -40 -30 90 -40 L 90 -20 L -170 -14 Z" fill={o} />
			<rect x={-150} y={-60} width={40} height={36} rx={4} fill={o} />
			<Membre pts={[[40, -84], [130, -40], [200, -62]]} w0={36} w1={30} c={nuance(g.couleur, -0.06)} />
			<ellipse cx={128} cy={-104} rx={46} ry={40} fill={g.peau} />
			<path d="M 92 -112 Q 100 -150 140 -148 Q 170 -144 172 -120 Q 140 -132 110 -104 Z" fill={g.cheveux} />
			<path d="M 140 -148 Q 176 -150 178 -118 L 170 -112 Q 168 -136 140 -140 Z" fill={g.couleur} />
			<g transform="translate(176 -104) rotate(-6)">
				<rect x={-6} y={-22} width={48} height={20} rx={6} fill="#24262c" /><rect x={-6} y={2} width={48} height={20} rx={6} fill="#24262c" />
				<rect x={38} y={-20} width={8} height={16} rx={2} fill="#4a7aa8" opacity={0.8} /><rect x={38} y={4} width={8} height={16} rx={2} fill="#4a7aa8" opacity={0.8} />
			</g>
			<Main p={[200, -64]} dir={-0.4} peau={g.peau} type="poing" />
		</g>
	);
};

/** le bureau, vu de face : le plateau (son bord avant à y), ses objets ; à poser devant une personne « assis_bureau » */
export const Bureau: React.FC<{x: number; y: number; l?: number; bois?: string; objets?: boolean; t?: number}> = ({x, y, l = 760, bois = '#6b4430', objets = true, t = 0}) => {
	const fonce = nuance(bois, -0.28), clair = nuance(bois, 0.16);
	return (
		<g transform={`translate(${x} ${y})`}>
			<path d={`M ${-l / 2 + 40} -70 L ${l / 2 - 40} -70 L ${l / 2} 0 L ${-l / 2} 0 Z`} fill={clair} />
			<path d={`M ${-l / 2 + 40} -70 L ${l / 2 - 40} -70 L ${l / 2 - 36} -64 L ${-l / 2 + 36} -64 Z`} fill="#fff" opacity={0.18} />
			<rect x={-l / 2} y={0} width={l} height={22} fill={nuance(bois, -0.1)} />
			<rect x={-l / 2 + 10} y={22} width={l - 20} height={420} fill={bois} />
			<rect x={-l / 2 + 10} y={22} width={l - 20} height={18} fill="#000" opacity={0.18} />
			{[-1, 1].map((k) => <g key={k}>
				<rect x={k * l / 4 - 130} y={70} width={260} height={150} rx={6} fill={nuance(bois, 0.05)} />
				<rect x={k * l / 4 - 130} y={240} width={260} height={150} rx={6} fill={nuance(bois, 0.05)} />
				<rect x={k * l / 4 - 40} y={135} width={80} height={12} rx={6} fill={fonce} /><rect x={k * l / 4 - 40} y={305} width={80} height={12} rx={6} fill={fonce} />
			</g>)}
			<path d={`M ${l / 2 - 10} 22 L ${l / 2 - 10} 442 L ${l / 2 - 60} 442 L ${l / 2 - 60} 22 Z`} fill="#000" opacity={0.15} />
			{objets && <>
				{/* les papiers, la tasse fumante, la lampe, le téléphone */}
				<g transform="translate(-230 -40) rotate(-4)"><rect x={-60} y={-14} width={120} height={30} fill="#f3f0e6" /><rect x={-54} y={-22} width={120} height={30} fill="#fbf9f2" /><path d="M -40 -12 L 40 -12 M -40 -2 L 30 -2" stroke="#b9b4a6" strokeWidth={3} /></g>
				<g transform="translate(250 -52)"><path d="M -22 -40 L 22 -40 L 18 0 L -18 0 Z" fill="#e9e4da" /><path d="M -22 -40 L 22 -40 L 21 -30 L -21 -30 Z" fill="#5a3a24" /><path d="M 22 -32 Q 40 -24 20 -10" fill="none" stroke="#e9e4da" strokeWidth={6} />
					{[0, 1].map((i) => <path key={i} d={`M ${-6 + i * 12} -48 Q ${-14 + i * 12 + Math.sin(t * 3 + i) * 6} -70 ${-4 + i * 12} -92`} fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" opacity={0.35} />)}</g>
				<g transform={`translate(${-l / 2 + 70} -60)`}><rect x={-34} y={-10} width={68} height={14} rx={5} fill="#2a2c33" /><path d="M -4 -10 L 26 -150 L 36 -146 L 6 -8 Z" fill="#2a2c33" /><path d="M 10 -170 L 90 -150 L 70 -110 L 0 -130 Z" fill="#c8473f" /></g>
			</>}
		</g>
	);
};

// ——— les décors (1080 × 1920) ———

/** un bureau d'affaires : fenêtre à stores et lumière, bibliothèque, tableau, horloge, parquet ; mur = sa couleur */
export const DecorBureau: React.FC<{t?: number; mur?: string; sol?: number; nuit?: boolean}> = ({t = 0, mur = '#3a4a63', sol = 1450, nuit}) => {
	const murC = nuance(mur, 0.06), murF = nuance(mur, -0.18);
	return (
		<g>
			<rect x={-400} y={-400} width={1880} height={sol + 400} fill={mur} />
			<rect x={-400} y={-400} width={1880} height={260} fill={murF} opacity={0.5} />
			{/* les lambris */}
			<rect x={-400} y={sol - 420} width={1880} height={420} fill={murF} />
			{[-200, 120, 440, 760, 1080].map((x, i) => <rect key={i} x={x} y={sol - 380} width={260} height={330} rx={6} fill={nuance(murF, 0.06)} />)}
			<rect x={-400} y={sol - 430} width={1880} height={16} fill={murC} />
			{/* la fenêtre et ses stores */}
			<g transform="translate(60 260)">
				<rect x={-16} y={-16} width={392} height={612} fill="#e9e2d4" />
				<linearGradient id="vb-ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={nuit ? '#0f1830' : '#8fc0e6'} /><stop offset="1" stopColor={nuit ? '#2a3a62' : '#e6f1f6'} /></linearGradient>
				<rect x={0} y={0} width={360} height={580} fill="url(#vb-ciel)" />
				{!nuit && [0, 1, 2].map((i) => <rect key={i} x={30 + i * 110} y={330 - i * 60} width={80} height={250 + i * 60} fill="#b9cddd" />)}
				{nuit && [0, 1, 2, 3].map((i) => <circle key={i} cx={50 + i * 90} cy={60 + (i % 2) * 70} r={2.5} fill="#fff" />)}
				{Array.from({length: 22}).map((_, i) => <rect key={i} x={0} y={i * 26.5} width={360} height={14} fill={nuance('#d8cfbe', i % 2 ? -0.03 : 0)} opacity={0.92} />)}
				<rect x={176} y={0} width={8} height={580} fill="#e9e2d4" />
			</g>
			{/* le tableau et l'horloge */}
			<g transform="translate(560 330)">
				<rect x={0} y={0} width={240} height={180} fill="#b88a4a" /><rect x={14} y={14} width={212} height={152} fill="#8bb0c8" />
				<path d="M 14 120 L 80 70 L 130 110 L 170 80 L 226 130 L 226 166 L 14 166 Z" fill="#5f8a5a" /><circle cx={180} cy={46} r={16} fill="#f3e2a4" />
			</g>
			<g transform="translate(920 330)">
				<circle r={62} fill="#efe9dc" /><circle r={62} fill="none" stroke="#2a2c33" strokeWidth={10} />
				{Array.from({length: 12}).map((_, i) => <rect key={i} x={-2.5} y={-52} width={5} height={10} fill="#2a2c33" transform={`rotate(${i * 30})`} />)}
				<rect x={-4} y={-34} width={8} height={38} rx={4} fill="#2a2c33" transform="rotate(300)" />
				<rect x={-3} y={-48} width={6} height={52} rx={3} fill="#c8473f" transform={`rotate(${t * 6})`} />
			</g>
			{/* la bibliothèque */}
			<g transform="translate(700 620)">
				<rect x={0} y={0} width={380} height={560} fill="#5a3a28" /><rect x={14} y={14} width={352} height={532} fill="#3e2719" />
				{[0, 1, 2, 3].map((r) => <g key={r}>
					<rect x={14} y={14 + (r + 1) * 133 - 12} width={352} height={12} fill="#6b4632" />
					{Array.from({length: 11}).map((_, i) => {
						const hh = 70 + hasard(r * 31 + i) * 46, w = 22 + hasard(r * 7 + i * 3) * 12;
						const col = ['#b8483e', '#3f6f8f', '#d9a23a', '#4d7a52', '#7a5aa0', '#c9c2b0', '#2f3b4f'][Math.floor(hasard(r * 11 + i * 5) * 7)];
						const xx = 24 + i * 31;
						return xx + w < 360 ? <g key={i}><rect x={xx} y={14 + (r + 1) * 133 - 12 - hh} width={w} height={hh} fill={col} /><rect x={xx + w * 0.62} y={14 + (r + 1) * 133 - 12 - hh} width={w * 0.38} height={hh} fill="#000" opacity={0.15} /><rect x={xx + 4} y={14 + (r + 1) * 133 - 12 - hh + 14} width={w - 8} height={6} fill="#fff" opacity={0.35} /></g> : null;
					})}
				</g>)}
			</g>
			{/* le parquet */}
			<rect x={-400} y={sol} width={1880} height={1200} fill="#7a5238" />
			{Array.from({length: 12}).map((_, i) => <path key={i} d={`M ${540 + (i - 6) * 70} ${sol} L ${540 + (i - 6) * 330} ${sol + 900}`} stroke="#5e3c28" strokeWidth={4} />)}
			{[60, 170, 330].map((d, i) => <rect key={i} x={-400} y={sol + d} width={1880} height={3} fill="#5e3c28" />)}
			<rect x={-400} y={sol} width={1880} height={30} fill="#000" opacity={0.22} />
			{/* la plante */}
			<g transform={`translate(80 ${sol})`}>
				{Array.from({length: 7}).map((_, i) => { const a = -150 + i * 20 + Math.sin(t * 1.5 + i) * 2; return <ellipse key={i} cx={Math.cos(a * Math.PI / 180) * 90} cy={-210 + Math.sin(a * Math.PI / 180) * 120} rx={26} ry={64} fill={i % 2 ? '#3f8a5a' : '#2f6e47'} transform={`rotate(${a + 90} ${Math.cos(a * Math.PI / 180) * 90} ${-210 + Math.sin(a * Math.PI / 180) * 120})`} />; })}
				<path d="M -60 -130 L 60 -130 L 44 0 L -44 0 Z" fill="#c9714a" /><path d="M 20 -130 L 60 -130 L 44 0 L 14 0 Z" fill="#000" opacity={0.15} />
			</g>
		</g>
	);
};

/** le désert : ciel, soleil, montagnes lointaines, dunes en trois plans avec leur côté à l'ombre, rochers, buissons */
export const DecorDesert: React.FC<{t?: number; soir?: boolean; sol?: number}> = ({t = 0, soir, sol = 1250}) => {
	const ciel = soir ? ['#3b2a5a', '#d9705a', '#f6c27a'] : ['#6fa8d8', '#bfdcea', '#f4e2bf'];
	return (
		<g>
			<linearGradient id="vd-ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={ciel[0]} /><stop offset=".6" stopColor={ciel[1]} /><stop offset="1" stopColor={ciel[2]} /></linearGradient>
			<rect x={-400} y={-400} width={1880} height={sol + 600} fill="url(#vd-ciel)" />
			<circle cx={soir ? 300 : 820} cy={soir ? sol - 260 : 300} r={soir ? 96 : 62} fill={soir ? '#ffcf7a' : '#fffbe8'} />
			{[0, 1, 2].map((i) => <path key={i} d={`M ${120 + i * 300 + ((t * 8) % 60)} ${220 + i * 50} q 12 -10 24 0 q 12 -10 24 0`} fill="none" stroke={soir ? '#2a1a2a' : '#3a4a5a'} strokeWidth={4} opacity={0.6} />)}
			<path d={`M -400 ${sol - 260} L -150 ${sol - 420} L 60 ${sol - 300} L 300 ${sol - 470} L 560 ${sol - 320} L 820 ${sol - 450} L 1100 ${sol - 300} L 1480 ${sol - 380} L 1480 ${sol} L -400 ${sol} Z`} fill={soir ? '#7a4a5a' : '#c9a98a'} />
			<path d={`M 300 ${sol - 470} L 380 ${sol - 300} L 560 ${sol - 320} Z M 820 ${sol - 450} L 900 ${sol - 300} L 1100 ${sol - 300} Z M -150 ${sol - 420} L -60 ${sol - 300} L 60 ${sol - 300} Z`} fill="#000" opacity={0.12} />
			<path d={`M -400 ${sol - 120} Q 100 ${sol - 260} 520 ${sol - 140} Q 900 ${sol - 40} 1480 ${sol - 200} L 1480 ${sol + 200} L -400 ${sol + 200} Z`} fill={soir ? '#c57a52' : '#e2b678'} />
			<path d={`M 520 ${sol - 140} Q 900 ${sol - 40} 1480 ${sol - 200} L 1480 ${sol - 120} Q 900 ${sol + 20} 560 ${sol - 110} Z`} fill="#000" opacity={0.1} />
			<rect x={-400} y={sol} width={1880} height={1000} fill={soir ? '#d18a5a' : '#e9c288'} />
			<path d={`M -400 ${sol + 60} Q 300 ${sol - 20} 800 ${sol + 80} Q 1100 ${sol + 130} 1480 ${sol + 40} L 1480 ${sol + 900} L -400 ${sol + 900} Z`} fill={soir ? '#c4794c' : '#dfae6c'} />
			<path d={`M 800 ${sol + 80} Q 1100 ${sol + 130} 1480 ${sol + 40} L 1480 ${sol + 160} Q 1100 ${sol + 230} 820 ${sol + 150} Z`} fill="#000" opacity={0.1} />
			{Array.from({length: 9}).map((_, i) => <path key={i} d={`M ${-100 + i * 150} ${sol + 300 + (i % 3) * 120} q 40 -14 80 0`} fill="none" stroke="#000" strokeWidth={4} opacity={0.08} />)}
			{/* les rochers */}
			{[[60, sol + 380, 1.2], [930, sol + 250, 0.8], [400, sol + 620, 0.7]].map(([x, y, k], i) => <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
				<path d="M -110 0 L -80 -90 L -10 -130 L 60 -100 L 110 -20 L 100 0 Z" fill="#9a6e48" />
				<path d="M -10 -130 L 60 -100 L 110 -20 L 100 0 L 20 0 L 10 -80 Z" fill="#7a5236" /><path d="M -80 -90 L -10 -130 L 10 -80 Z" fill="#b88a5e" />
				<ellipse cx={0} cy={6} rx={130} ry={14} fill="#000" opacity={0.15} />
			</g>)}
			{[[220, sol + 140], [760, sol + 470]].map(([x, y], i) => <g key={i} transform={`translate(${x} ${y})`}>{Array.from({length: 6}).map((_, j) => <path key={j} d={`M 0 0 Q ${(j - 2.5) * 14} -40 ${(j - 2.5) * 26} -70`} fill="none" stroke="#7a7a3a" strokeWidth={6} strokeLinecap="round" />)}</g>)}
			{!soir && Array.from({length: 4}).map((_, i) => <path key={i} d={`M -200 ${sol - 40 + i * 24} Q 200 ${sol - 50 + i * 24 + Math.sin(t * 3 + i) * 6} 600 ${sol - 40 + i * 24} T 1400 ${sol - 40 + i * 24}`} fill="none" stroke="#fff" strokeWidth={3} opacity={0.12} />)}
		</g>
	);
};

/** la ville la nuit : ciel, lune, trois rangées d'immeubles aux fenêtres allumées, rue, trottoir, réverbères */
export const DecorVille: React.FC<{t?: number; sol?: number}> = ({t = 0, sol = 1500}) => (
	<g>
		<linearGradient id="vv-ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0d1428" /><stop offset=".7" stopColor="#2a3560" /><stop offset="1" stopColor="#5a4a72" /></linearGradient>
		<rect x={-400} y={-400} width={1880} height={sol + 400} fill="url(#vv-ciel)" />
		{Array.from({length: 40}).map((_, i) => <circle key={i} cx={-300 + hasard(i) * 1680} cy={-300 + hasard(i + 50) * 800} r={1.5 + hasard(i + 9) * 2} fill="#fff" opacity={0.4 + 0.5 * Math.abs(Math.sin(t * 2 + i))} />)}
		<circle cx={820} cy={240} r={70} fill="#f4ecd6" />
		{[0, 1, 2].map((rang) => {
			const n = 9 - rang * 2, base = sol - 30 + rang * 20, coul = ['#232c4a', '#1b2238', '#121828'][rang];
			return <g key={rang}>{Array.from({length: n}).map((_, i) => {
				const w = 1880 / n, x = -400 + i * w + hasard(rang * 40 + i) * 20, hh = (380 + hasard(rang * 13 + i * 7) * 520) * (1 - rang * 0.12) + rang * 120;
				return <g key={i}>
					<rect x={x} y={base - hh} width={w - 14} height={hh} fill={coul} />
					<rect x={x + (w - 14) * 0.65} y={base - hh} width={(w - 14) * 0.35} height={hh} fill="#000" opacity={0.18} />
					{Array.from({length: Math.floor(hh / 60)}).map((_, r) => Array.from({length: Math.max(2, Math.floor((w - 40) / 46))}).map((_, k) => {
						const allume = hasard(rang * 1000 + i * 100 + r * 10 + k) < 0.42;
						return <rect key={`${r}-${k}`} x={x + 14 + k * 46} y={base - hh + 24 + r * 60} width={26} height={34} fill={allume ? '#ffd27a' : '#2e3a5c'} opacity={allume ? 0.55 + rang * 0.15 : 0.6} />;
					}))}
				</g>;
			})}</g>;
		})}
		<rect x={-400} y={sol} width={1880} height={70} fill="#4a4f5c" /><rect x={-400} y={sol} width={1880} height={8} fill="#6a7080" />
		<rect x={-400} y={sol + 70} width={1880} height={900} fill="#2a2d36" />
		{Array.from({length: 7}).map((_, i) => <rect key={i} x={-300 + i * 260} y={sol + 300} width={140} height={14} fill="#d9d2b0" opacity={0.7} />)}
		{[120, 960].map((x, i) => <g key={i} transform={`translate(${x} ${sol + 40})`}>
			<path d="M -8 0 L -8 -520 Q -8 -560 30 -560 L 90 -560 L 90 -548 L 30 -548 Q 4 -548 4 -520 L 4 0 Z" fill="#1c1f26" />
			<path d="M 60 -556 L 120 -556 L 110 -536 L 70 -536 Z" fill="#2a2d36" /><ellipse cx={90} cy={-534} rx={20} ry={6} fill="#ffe6a6" />
		</g>)}
	</g>
);

/** le titre en bandes empilées (comme les grandes chaînes d'explication) : chaque ligne sur sa bande, légèrement penchée.
 *  Couleurs : celles de la chaîne (sa couleur vive, puis le rouge), ou données ligne par ligne. Visible dès la première image. */
export const TitreBandes: React.FC<{lignes: (string | {texte: string; fond?: string; couleur?: string})[]; x?: number; y?: number; taille?: number; t?: number; incline?: number}> = ({
	lignes, x = 540, y = 220, taille = 92, t = 0, incline = -2.5,
}) => {
	const fonds = [ACCENT, '#d7263d', '#ffffff', '#1d2a44'];
	const textes = [SUR_ACCENT, '#ffffff', '#141821', '#ffffff'];
	const k = 1 + Math.sin(t * 2.4) * 0.008;
	const plusLongue = Math.max(...lignes.map((l, i) => (typeof l === 'string' ? l : l.texte).length * (i === 0 ? 1 : 0.86)));
	taille = Math.min(taille, 940 / (plusLongue * 0.54 + 0.6));
	return (
		<div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, 0) rotate(${incline}deg) scale(${k})`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6}}>
			{lignes.map((l, i) => {
				const L = typeof l === 'string' ? {texte: l} : l;
				return <div key={i} style={{background: L.fond || fonds[i % fonds.length], color: L.couleur || textes[i % textes.length], fontFamily: POLICE_TITRE, fontSize: taille * (i === 0 ? 1 : 0.86),
					lineHeight: 1.04, padding: `${taille * 0.08}px ${taille * 0.28}px ${taille * 0.12}px`, textTransform: 'uppercase', whiteSpace: 'nowrap', letterSpacing: 1,
					transform: `rotate(${i % 2 ? 1.6 : -0.6}deg) translateX(${i % 2 ? 14 : -10}px)`, boxShadow: '0 10px 0 rgba(0,0,0,.28)'}}>{L.texte}</div>;
			})}
		</div>
	);
};

/** le titre en bandes dans un plan SVG (dans <Ecran> pour qu'il reste fixe quand la caméra bouge) */
export const TitreBandesPlan: React.FC<React.ComponentProps<typeof TitreBandes>> = ({lignes, x = 540, y = 220, taille = 92, t = 0, incline = -2.5}) => {
	usePolice(POLICE_TITRE);
	const fonds = [ACCENT, '#d7263d', '#ffffff', '#1d2a44'], textes = [SUR_ACCENT, '#ffffff', '#141821', '#ffffff'], L = lignes.map((l) => { const o = typeof l === 'string' ? {texte: l} : l; return {...o, texte: o.texte.toUpperCase()}; });
	const T = Math.min(taille, ...L.map((l, i) => (900 / (largeurDe(l.texte, POLICE_TITRE, 100, 400, 1) * (i ? 0.86 : 1) + 56)) * 100));
	let haut = 0;
	return (
		<g transform={`translate(${x} ${y}) rotate(${incline}) scale(${(1 + Math.sin(t * 2.4) * 0.008).toFixed(4)})`}>
			{L.map((l, i) => {
				const s = T * (i ? 0.86 : 1), w = largeurDe(l.texte, POLICE_TITRE, s, 400, 1) + s * 0.62, h = s * 1.26, y0 = haut; haut += h + 4;
				return (
					<g key={i} transform={`translate(${i % 2 ? 14 : -10} ${(y0 + h / 2).toFixed(1)}) rotate(${i % 2 ? 1.6 : -0.6})`}>
						<rect x={-w / 2} y={-h / 2} width={w} height={h} rx={s * 0.14} fill={l.fond || fonds[i % fonds.length]} />
						<text x={0} y={s * 0.36} textAnchor="middle" fontFamily={POLICE_TITRE} fontSize={s} letterSpacing={1} fill={l.couleur || textes[i % textes.length]}>{l.texte}</text>
					</g>
				);
			})}
		</g>
	);
};
