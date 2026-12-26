// Les modèles du corps (3.34) : ce qu'on a sous la peau, ouvert en deux comme les vieux modèles d'école, posé sur son socle. Chacun bouge pour de vrai avec
// un chiffre de 0 à 1 (`poil`, `serre`, `souffle`, `son`…) : c'est la voix qui dit quand. Du SVG, à poser dans <DessinQuotidien> : le sculpteur en fait
// des volumes dans la matière de la chaîne. Les formes sont celles des planches d'anatomie, simplifiées, jamais inventées. Rien de sanglant.
import React, {useId} from 'react';
import {borne, doux, pose} from '../vie';
import {pointSur} from '../formes';
import {ObjetDessin} from '../pate';
import {melange} from '../relief';
import {useT} from './base';

type Place = {x?: number; y?: number; s?: number; r?: number; /** à quelle hauteur de l'écran est la table où le modèle est posé ; false : pas de socle */ pied?: number | false};
const n1 = (v: number) => v.toFixed(1), pas = (v: number, n = 24) => Math.round(v * n) / n;
export const CHAIR = '#e8a583', NERF = '#ffcf3a', SANG = '#e2323f', VEINE = '#4a6fd0', OS = '#fff1d8', EAU = '#5cc4f5';
/** le socle en bois et sa tige de laiton, de `haut` (le bas du modèle) à la table */
export const Socle: React.FC<{x: number; haut: number; sol?: number; l?: number}> = ({x, haut, sol = 1326, l = 300}) => sol - haut < 40 ? null : (
	<g>
		<ellipse cx={x + 16} cy={sol + 2} rx={l * 0.6} ry={22} fill="#1a0a06" opacity={0.42} data-argile="plat" style={{filter: 'blur(9px)'}} />
		<g data-bloc="16">
			<path d={`M ${x} ${haut - 40} V ${sol - 44}`} stroke="#d9a545" strokeWidth={22} strokeLinecap="round" data-argile="verre" />
			<rect x={x - l / 2} y={sol - 40} width={l} height={42} rx={19} fill="#8a5230" data-matiere="bois" /><rect x={x - l * 0.36} y={sol - 66} width={l * 0.72} height={32} rx={15} fill="#a9683c" data-matiere="bois" />
			<rect x={x - 34} y={sol - 84} width={68} height={24} rx={11} fill="#d9a545" data-argile="verre" />
		</g>
	</g>
);
/** la place d'un modèle à l'écran, avec son socle ; `bas` = où finit le modèle, dans ses propres mesures */
const Modele: React.FC<Place & {bas: number; l?: number; cx?: number; children: React.ReactNode}> = ({x = 540, y = 800, s = 1, r = 0, pied = 1326, bas, l, cx = 0, children}) => (
	<>{pied !== false && <Socle x={x + cx * s} haut={y + bas * s} sol={pied} l={l} />}<g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`} strokeLinecap="round" strokeLinejoin="round">{children}</g></>
);
/** un message qui court le long d'un nerf : une bille claire et sa traîne ; `k` de 0 à 1 */
export const Message: React.FC<{d: string; k: number; r?: number; couleur?: string}> = ({d, k, r = 20, couleur = '#fffbe6'}) => k <= 0 || k >= 1 ? null : <>{[0.09, 0.045, 0].map((q, i) => { const u = k - q; if (u <= 0) return null; const [x, y] = pointSur(d, u); return <g key={i} transform={`translate(${n1(x)} ${n1(y)})`}><circle r={r * (0.5 + 0.25 * i)} fill={i === 2 ? couleur : '#ffe27a'} data-argile={i === 2 ? 'verre' : undefined} /></g>; })}</>;
/** des billes qui suivent un chemin sans s'arrêter (l'air, le sang, la nourriture) ; `force` de 0 à 1 */
export const Courant: React.FC<{d: string; n?: number; vitesse?: number; r?: number; couleur?: string; force?: number}> = ({d, n = 6, vitesse = 0.35, r = 12, couleur = '#bfe9ff', force = 1}) => { const t = useT(); return force <= 0.02 ? null : <>{Array.from({length: n}).map((_, i) => { const u = (t * vitesse + i / n) % 1, k = Math.min(1, u * 9, (1 - u) * 9) * force; if (k < 0.08) return null; const [x, y] = pointSur(d, u); return <g key={i} transform={`translate(${n1(x)} ${n1(y)}) scale(${pas(k, 10)})`}><circle r={r} fill={couleur} data-argile="verre" /></g>; })}</>; };
const goutte = (r: number) => `M 0 ${-r * 1.5} C ${r * 0.2} ${-r * 0.7} ${r} ${-r * 0.1} ${r} ${r * 0.4} A ${r} ${r} 0 1 1 ${-r} ${r * 0.4} C ${-r} ${-r * 0.1} ${-r * 0.2} ${-r * 0.7} 0 ${-r * 1.5} Z`;
/** une goutte d'eau (la pointe en haut) */
export const Goutte: React.FC<{x?: number; y?: number; r?: number; couleur?: string; rot?: number; k?: number}> = ({x = 0, y = 0, r = 26, couleur = EAU, rot = 0, k = 1}) => k <= 0.02 ? null : <g transform={`translate(${n1(x)} ${n1(y)}) rotate(${n1(rot)}) scale(${k.toFixed(3)})`}><path d={goutte(r)} fill={couleur} data-argile="verre" /></g>;

/**
 * Un morceau de peau, coupé : la couche du dessus, l'épaisseur vivante, la graisse ; trois poils et leur petit muscle, une glande à sueur, les vaisseaux, un nerf.
 * `poil` : les poils se dressent et la peau se bosse (la chair de poule) ; `sueur` : la goutte monte et perle ; `rouge` : les vaisseaux s'ouvrent (rougir, avoir chaud) ; `serre` : ils se
 * ferment (avoir froid) ; `signal` : le message part de la peau vers le cerveau.
 */
export const PeauCoupe: React.FC<Place & {poil?: number; sueur?: number; rouge?: number; serre?: number; signal?: number; peau?: string; cheveu?: string}> = ({poil = 0, sueur = 0, rouge = 0, serre = 0, signal = 0, peau = CHAIR, cheveu = '#4a2c1c', ...place}) => {
	const t = useT(), p = pas(poil), X = [-236, 0, 236], v = 13 + 15 * pas(rouge, 12) - 8 * pas(serre, 12), B = 26 * p, bosse = (x: number) => `C ${x - 74} -150 ${x - 46} ${-150 - B} ${x + 6} ${-150 - B} C ${x + 58} ${-150 - B} ${x + 86} -150`;
	const haut = `M -390 -150 ${X.map((x) => `L ${x - 104} -150 ${bosse(x)} ${x + 112} -150`).join(' ')} L 390 -150`, nerf = 'M -118 -72 C -150 -20 -92 40 -126 100 C -150 150 -118 220 -118 330';
	return (
		<Modele {...place} bas={330} l={420}>
			<g data-bloc="30">
				<path d="M -390 -150 L -330 -236 L 330 -236 L 390 -150 Z" fill={peau} />
				<rect x={-390} y={170} width={780} height={176} rx={26} fill="#f3b84e" />{[-338, -262, -186, -110, -34, 42, 118, 194, 270, 344].map((x, i) => <circle key={x} cx={x} cy={236 + 36 * (i % 2)} r={42} fill={i % 3 ? '#ffd778' : '#f9c95e'} />)}{[-300, -148, 4, 156, 306].map((x) => <circle key={x} cx={x} cy={312} r={30} fill="#ffe09a" />)}
				<rect x={-390} y={-116} width={780} height={308} rx={22} fill="#f2958a" />
			</g>
			<path d={`${haut} L 390 -94 Q 330 -70 270 -92 T 150 -92 T 30 -92 T -90 -92 T -210 -92 T -330 -92 T -390 -94 Z`} fill={peau} /><path d="M -384 -108 Q -330 -90 -270 -106 T -150 -106 T -30 -106 T 90 -106 T 210 -106 T 330 -106 T 384 -108" fill="none" stroke="#c97f5f" strokeWidth={7} data-argile="creux" />
			<g fill="none"><path d="M -376 146 C -250 122 -120 170 0 146 S 250 122 376 146" stroke={SANG} strokeWidth={v} /><path d="M -376 176 C -250 152 -120 200 0 176 S 250 152 376 176" stroke={VEINE} strokeWidth={v * 0.9} />{[-330, -52, 330].map((x) => <path key={x} d={`M ${x} 146 C ${x - 6} 90 ${x - 30} 40 ${x - 18} -20 C ${x - 12} -64 ${x + 22} -64 ${x + 22} -20 C ${x + 20} 40 ${x + 8} 100 ${x + 14} 174`} stroke={SANG} strokeWidth={v * 0.62} />)}</g>
			<path d={nerf} fill="none" stroke={NERF} strokeWidth={15} /><path d="M -118 -72 l -18 -14 M -118 -72 l 6 -20 M -118 -72 l 24 -8" fill="none" stroke={NERF} strokeWidth={10} />
			{X.map((x, i) => { const bx = x - 78 + 62 * p, by = 122, px = x + 6, py = -150 - B, k = 1 - 0.3 * p, mx = (px + bx) / 2 + 12, my = 24; return (
				<g key={x}>
					<path d={`M ${n1(mx)} ${my} Q ${n1(mx + 40)} ${n1(-6 - 10 * p)} ${x + 122} ${-96}`} fill="none" stroke="#b5384a" strokeWidth={n1(22 + 13 * p)} />
					<path d={`M ${n1(px)} ${n1(py + 8)} Q ${n1((px + bx) / 2 + 6)} ${n1((py + by) / 2 - 20)} ${n1(bx)} ${by}`} fill="none" stroke="#ffd9c4" strokeWidth={40} /><ellipse cx={n1(bx)} cy={by + 8} rx={30} ry={34} fill="#ffd9c4" />
					<path d={`M ${n1(bx)} ${by + 4} Q ${n1((px + bx) / 2 + 6)} ${n1((py + by) / 2 - 20)} ${n1(px)} ${n1(py)} Q ${n1(px + 34 * k - 22 * p)} ${n1(py - 90)} ${n1(px + 104 * k - 78 * p + 5 * Math.sin(t * 1.6 + i))} ${n1(py - 150 - 34 * p)}`} fill="none" stroke={cheveu} strokeWidth={15} />
				</g>); })}
			<g fill="none"><path d="M 112 206 c -34 -4 -34 -40 0 -40 c 40 0 44 48 4 50 c -48 2 -56 -62 -6 -70 c 34 -4 24 -40 4 -62 c -18 -22 20 -40 4 -66 c -14 -24 16 -40 2 -70 L 118 -148" stroke="#c987d8" strokeWidth={22} /></g>
			{sueur > 0.02 && <><Courant d="M 112 156 c 34 -4 24 -40 4 -62 c -18 -22 20 -40 4 -66 c -14 -24 16 -40 2 -70 L 118 -148" couleur={EAU} n={5} vitesse={0.7} r={10} force={borne(sueur * 3)} /><Goutte x={118} y={-172 + 14 * (1 - sueur)} r={44 * pose((sueur - 0.25) / 0.75)} /></>}
			<Message d={nerf} k={signal} />
		</Modele>
	);
};

// une courbe lisse qui passe par tous les points : [x, y, longueur parcourue]
type Pt = [number, number, number];
const lisse = (P: [number, number][], n = 14): Pt[] => {
	const L: Pt[] = []; let long = 0;
	for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < n; j++) {
		const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)], u = j / n;
		const c = (k: 0 | 1) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u * u + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * u * u * u);
		const q: [number, number] = [c(0), c(1)], d = L[L.length - 1]; if (d) long += Math.hypot(q[0] - d[0], q[1] - d[1]); L.push([q[0], q[1], long]);
	}
	return L;
};
const trace = (L: number[][]) => 'M ' + L.map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(' L ');
const PEAUX = lisse([[-116, 430], [-108, 330], [-98, 296], [-132, 236], [-168, 120], [-164, -10], [-124, -128], [-46, -196], [40, -196], [104, -146], [134, -50], [140, 60], [130, 200], [128, 330], [136, 430]], 22);
const D_NERF = trace(lisse([[-16, 430], [-18, 340], [-44, 220], [-62, 110], [-60, 0], [-34, -84]])), D_VEINE = trace(lisse([[-66, 430], [-62, 340], [-92, 230], [-116, 110], [-110, -10], [-76, -100], [-20, -142]]));
/** les vaisseaux fins du doigt, et la même chose pour la lumière du sang */
const CAPILLAIRES = ['M -88 236 q -34 -10 -40 -34 q 8 -20 34 -10', 'M -112 142 q -38 -8 -42 -32 q 8 -20 40 -10', 'M -114 46 q -38 -10 -40 -34 q 8 -18 42 -8', 'M -98 -50 q -34 -18 -30 -40 q 12 -14 38 4'];
/**
 * Le bout d'un doigt, ouvert en deux : la pulpe à gauche, l'ongle à droite, les os, le vaisseau rouge, le nerf jaune.
 * `serre` : le vaisseau rétrécit ; `plisse` : la peau de la pulpe se plisse (le bain) ; `signal` : le message court dans le nerf (il monte ; `descend` : il descend) ; `coupe` : le nerf est coupé, le message s'y arrête.
 */
export const DoigtCoupe: React.FC<Place & {serre?: number; plisse?: number; signal?: number; descend?: boolean; coupe?: boolean; peau?: string}> = ({serre = 0, plisse = 0, signal = 0, descend, coupe, peau = CHAIR, ...place}) => {
	const t = useT(), S = pas(serre), P = pas(plisse), long = PEAUX[PEAUX.length - 1][2];
	// la peau se creuse de plis du côté de la pulpe seulement, de l'articulation au bout du doigt
	const bord = (dedans: number, amp: number) => PEAUX.map((q, i) => { const g = PEAUX[Math.max(0, i - 1)], d = PEAUX[Math.min(PEAUX.length - 1, i + 1)], n = Math.hypot(d[0] - g[0], d[1] - g[1]) || 1, nx = -(d[1] - g[1]) / n, ny = (d[0] - g[0]) / n, v = q[2] / long, zone = doux((v - 0.1) / 0.05) * (1 - doux((v - 0.52) / 0.06)), c = dedans + amp * zone * (0.5 + 0.5 * Math.sin(q[2] / 7.4)) ** 2.6; return [q[0] + nx * c, q[1] + ny * c]; });
	const l = pas(34 - 22 * S + 3 * Math.sin(t * 6.5) * (1 - S), 1), s = coupe ? Math.min(0.42, signal) : signal, k = descend ? 1 - s : s, fente = (d: number[][]) => `${trace(d)} Z`;
	return (
		<Modele {...place} bas={430} cx={(place.r || 0) * -7.4}>
			<path d={fente(bord(0, 26 * P))} fill={peau} /><path d={fente(bord(24 + 8 * S, 14 * P))} fill="#f58a7e" /><path d={fente(bord(46 + 10 * S, 5 * P))} fill="#ffc3b4" />
			<g data-bloc="16"><path d="M 14 -238 C 118 -214 186 -104 184 50 C 176 74 146 74 136 52 C 136 -60 96 -150 8 -196 C -4 -214 0 -236 14 -238 Z" fill="#ffc9c2" data-argile="verre" /><path d="M 14 -238 C 52 -230 86 -210 112 -180 L 76 -150 C 56 -170 34 -184 8 -196 C -4 -214 0 -236 14 -238 Z" fill="#fffdf6" data-argile="verre" /></g>
			<g data-bloc="16"><path d="M 34 -92 C 6 -92 -6 -66 0 -36 C 10 40 6 120 -12 200 C -14 232 88 234 88 202 C 74 120 70 40 72 -34 C 74 -70 62 -92 34 -92 Z" fill={OS} /><path d="M -12 268 C -8 250 84 250 90 268 C 80 340 78 390 84 430 L -4 430 C 2 390 0 340 -12 268 Z" fill={OS} /></g>
			<g fill="none"><path d={D_VEINE} stroke={SANG} strokeWidth={l} />{CAPILLAIRES.map((d) => <path key={d} d={d} stroke={SANG} strokeWidth={14 - 8 * S} />)}</g>
			<path d={D_NERF} fill="none" stroke={NERF} strokeWidth={17} />
			{coupe && <g transform="translate(-34 262) rotate(14)"><rect x={-30} y={-22} width={60} height={44} fill="#ffc3b4" data-argile="plat" /><path d="M -34 -26 L 34 -26 M -34 26 L 34 26" stroke="#ffffff" strokeWidth={13} /></g>}
			<Message d={D_NERF} k={coupe && signal > 0.42 ? 0 : k} r={24} />
		</Modele>
	);
};

/**
 * L'œil, ouvert en deux et vu de côté : l'iris et sa pupille à gauche, la lentille, le fond de l'œil, le nerf qui part au cerveau, la glande des larmes dessus.
 * `pupille` : de fermée (0) à grande ouverte (1) ; `lumiere` : elle entre et touche le fond ; `signal` : l'image part au cerveau ; `larme` : les larmes coulent ; `ferme` : la paupière se ferme ;
 * `ombres` : les petits filaments qui flottent.
 */
export const OeilCoupe: React.FC<Place & {pupille?: number; lumiere?: number; signal?: number; larme?: number; ferme?: number; ombres?: boolean; iris?: string; peau?: string}> = ({pupille = 0.45, lumiere = 0, signal = 0, larme = 0, ferme = 0, ombres, iris = '#3f8f7a', peau = CHAIR, ...place}) => {
	const t = useT(), id = useId().replace(/:/g, ''), P = pas(pupille), g = 20 + 58 * P, nerf = 'M 268 48 C 330 62 390 96 440 150', L = borne(lumiere), F = pas(ferme, 12);
	const rayon = (y: number) => `M -470 ${y} L -196 ${n1(y * 0.62)} L -120 ${n1(y * 0.4)} L 226 ${n1(-y * 0.72)}`;
	return (
		<Modele {...place} bas={262} cx={30}>
			<g data-bloc="20"><path d="M 60 -236 C 190 -300 330 -250 452 -196 L 440 -140 C 320 -190 200 -230 90 -196 Z" fill="#d9584a" /><path d="M 60 236 C 190 300 330 270 452 236 L 440 180 C 320 200 200 230 90 196 Z" fill="#d9584a" /><path d={nerf} fill="none" stroke="#ffe08a" strokeWidth={62} /></g>
			<g data-bloc="30"><circle cx={30} cy={0} r={262} fill="#fbf4ea" /><circle cx={30} cy={0} r={232} fill="#c23a33" /><circle cx={30} cy={0} r={216} fill="#f59a5c" /></g>
			<circle cx={30} cy={0} r={196} fill="#a9d8ee" data-argile="creux" />
			<clipPath id={`${id}c`}><circle cx={30} cy={0} r={194} /></clipPath>
			{ombres && <g clipPath={`url(#${id}c)`}><g fill="none" stroke="#5b7f94" strokeWidth={8}>{[[-20, -90, 0], [60, 20, 1.4], [-60, 70, 2.8], [120, -60, 4]].map(([x, y, d], i) => <g key={i} transform={`translate(${n1(x + 34 * Math.sin(t * 0.5 + d))} ${n1(y + 22 * Math.cos(t * 0.42 + d))}) rotate(${n1(24 * Math.sin(t * 0.3 + d))})`}><path d="M -40 0 q 18 -26 36 0 t 40 -4" /></g>)}</g></g>}
			{L > 0 && <g fill="none" stroke="#ffd23f" strokeWidth={13} data-argile="verre">{[-58, 0, 58].map((y) => <path key={y} d={rayon(y)} pathLength={1} strokeDasharray={`${L.toFixed(3)} 1`} />)}</g>}
			{/* la cornée bombée, l'iris de part et d'autre du trou, la lentille et ses fils */}
			<path d="M -178 -160 C -290 -120 -304 120 -178 160" fill="none" stroke="#dff3fb" strokeWidth={26} data-argile="verre" />
			<g stroke="#e9d3c4" strokeWidth={6} fill="none"><path d="M -150 -168 L -118 -86 M -128 -178 L -106 -90 M -150 168 L -118 86 M -128 178 L -106 90" /></g>
			<g fill={iris}><path d={`M -186 -158 C -206 -120 -206 -80 -198 ${n1(-g)} C -190 ${n1(-g + 10)} -176 ${n1(-g + 8)} -174 ${n1(-g - 4)} C -166 -90 -158 -130 -156 -168 Z`} /><path d={`M -186 158 C -206 120 -206 80 -198 ${n1(g)} C -190 ${n1(g - 10)} -176 ${n1(g - 8)} -174 ${n1(g + 4)} C -166 90 -158 130 -156 168 Z`} /></g>
			<ellipse cx={-112} cy={0} rx={44} ry={92} fill="#e9f8ff" data-argile="verre" />
			{L > 0.96 && <g transform="translate(222 0)"><ellipse rx={13} ry={46} fill="#fff0a8" data-argile="verre" /></g>}
			<Message d={nerf} k={signal} r={26} />
			{/* les deux paupières, leurs cils, et la glande des larmes au-dessus */}
			<g data-bloc="22"><path d={`M -96 -300 C -200 -316 -330 -250 -352 ${n1(-138 + 118 * F)} C -354 ${n1(-112 + 118 * F)} -322 ${n1(-104 + 118 * F)} -308 ${n1(-120 + 116 * F)} C -280 ${n1(-196 + 120 * F)} -200 -238 -108 -244 Z`} fill={peau} /><path d={`M -352 ${n1(-124 + 118 * F)} q -40 -6 -62 -34 M -342 ${n1(-146 + 112 * F)} q -36 -14 -50 -46`} fill="none" stroke="#3a2418" strokeWidth={9} /></g>
			<g data-bloc="22"><path d="M -96 300 C -200 316 -318 240 -334 146 C -334 122 -304 118 -294 136 C -270 200 -200 238 -108 244 Z" fill={peau} /></g>
			<g fill="#f0a0b4">{[[-96, -322, 32], [-58, -342, 34], [-16, -326, 32], [-72, -300, 30], [-32, -300, 28]].map(([cx, cy, r]) => <circle key={cx + '' + cy} cx={cx} cy={cy} r={r} />)}</g>
			{larme > 0.02 && <><Courant d="M -70 -296 C -190 -276 -262 -180 -290 -70 C -312 30 -306 90 -300 140" couleur={EAU} n={6} vitesse={0.55} r={13} force={borne(larme * 2)} />{[0, 1].map((i) => { const u = (t * 0.55 + i / 2) % 1; return <Goutte key={i} x={-322 - 10 * u} y={150 + 300 * u * u} r={24} k={borne(u * 6) * borne((1 - u) * 5) * borne(larme * 1.6)} />; })}</>}
		</Modele>
	);
};

const NEZ_POUMONS = 'M -372 26 C -300 -6 -200 -34 -70 -20 C 10 -10 40 40 34 120 C 30 200 -2 240 -14 300 L -14 430', BOUCHE_POUMONS = 'M -400 98 C -300 88 -160 34 -60 60 C 20 84 36 130 30 190 C 22 240 -6 260 -14 300 L -14 430', GORGE_VENTRE = 'M -400 98 C -300 88 -160 34 -60 60 C 20 84 44 140 44 210 C 46 280 42 340 42 430';
const CHEMINS: Record<string, string> = {nez: 'M -250 -10 C -220 -60 -170 -96 -110 -120 C -60 -140 -10 -150 40 -160', palais: 'M -170 40 C -120 0 -110 -60 -120 -130 C -128 -190 -100 -230 -50 -250', oreille: 'M 210 60 C 190 10 150 -40 90 -70 C 50 -90 20 -110 0 -140', oeil: 'M -204 -98 C -140 -104 -60 -90 20 -80 C 110 -70 190 -90 236 -130', gorge: 'M 20 -40 C 60 10 84 60 86 130 C 88 220 88 320 88 430'};
/**
 * La tête, ouverte en deux et vue de côté (elle regarde à gauche) : le cerveau et ses plis, le nez, la bouche, la langue, la gorge, le tuyau de l'air (devant) et celui de la nourriture (derrière).
 * `air` : l'air entre par le nez (`parBouche` : par la bouche) ; `mange` : la bouchée descend ; `bouche` : la mâchoire s'ouvre (bâiller, parler) ; `signal` et `de` : un message part du 'nez', du
 * 'palais', de l'oreille ou de l'œil ('oeil') vers le cerveau, ou descend dans la 'gorge' ; `reflechit` : le cerveau travaille ; `froid` : le palais gelé et la grosse veine au-dessus de lui.
 */
export const TeteCoupe: React.FC<Place & {air?: number; parBouche?: boolean; mange?: number; bouche?: number; signal?: number; de?: 'nez' | 'palais' | 'oreille' | 'oeil' | 'gorge'; reflechit?: number; froid?: number; peau?: string}> = ({air = 0, parBouche, mange = 0, bouche = 0, signal = 0, de = 'nez', reflechit = 0, froid = 0, peau = CHAIR, ...place}) => {
	const t = useT(), O = pas(bouche, 16), F = pas(froid, 12), bat = 1 + 0.022 * reflechit * Math.sin(t * 7), glace = (a: string) => F > 0.5 ? '#8fd0ee' : a;
	return (
		<Modele {...place} bas={430} cx={52}>
			{/* la mâchoire : elle tourne sur son articulation, sous l'oreille */}
			<g transform={`rotate(${n1(-15 * O)} 130 70)`}><path d="M -272 98 C -296 104 -300 126 -276 140 C -286 160 -296 190 -276 222 C -250 256 -180 262 -90 268 L 120 250 L 150 90 L -120 60 Z" fill={peau} data-bloc="26" /><path d="M -236 116 C -240 170 -224 214 -190 224 C -160 222 -170 160 -178 116 Z" fill={OS} data-bloc="12" />
				<path d="M -214 118 C -206 74 -120 62 -52 92 C 6 120 30 190 10 244 C -40 262 -120 240 -166 196 C -190 170 -206 150 -214 118 Z" fill="#e2566a" data-bloc="20" /><path d="M -186 120 C -140 96 -70 104 -20 150" fill="none" stroke="#b83a52" strokeWidth={7} data-argile="creux" /><path d="M -246 116 l 26 0 l -5 -36 q -8 -10 -16 0 Z" fill="#fffaf0" data-argile="verre" /></g>
			{/* la peau et le cou, puis l'os du crâne, puis le cerveau */}
			<path d="M 44 -372 C -84 -376 -194 -316 -222 -214 C -234 -176 -226 -150 -240 -118 C -258 -80 -300 -34 -336 -2 C -350 18 -332 34 -296 34 C -290 46 -300 54 -304 66 C -308 84 -290 90 -262 88 L -120 76 L -96 150 L -92 430 L 196 430 C 194 340 204 280 252 210 C 318 130 348 30 344 -74 C 336 -250 212 -368 44 -372 Z" fill={peau} data-bloc="30" />
			<path d="M 44 -340 C -72 -342 -168 -290 -192 -200 C -200 -160 -196 -120 -170 -96 C -110 -60 -40 -52 30 -44 C 60 -30 80 0 96 34 C 170 60 240 20 276 -40 C 326 -140 300 -260 200 -312 C 150 -334 100 -340 44 -340 Z" fill={OS} data-bloc="16" />
			<g data-bloc="18" transform={`translate(50 -180) scale(${bat.toFixed(4)}) translate(-50 180)`}><path d="M 56 -30 C 74 20 82 80 84 150 L 88 430 L 122 430 C 122 320 124 200 128 110 C 130 50 120 0 110 -40 Z" fill="#ffe3b0" />
				<path d="M 120 -30 C 150 40 220 30 252 -20 C 268 -60 230 -84 180 -84 C 140 -84 116 -64 120 -30 Z" fill="#e98a9c" /><path d="M 140 -20 Q 190 -40 244 -36 M 146 0 Q 190 -14 232 -10 M 142 -44 Q 190 -64 240 -58" fill="none" stroke="#b85a70" strokeWidth={6} data-argile="creux" />
				<path d="M 46 -316 C -56 -318 -146 -270 -168 -196 C -184 -140 -156 -104 -100 -92 C -50 -80 -10 -84 24 -68 C 60 -50 110 -60 160 -72 C 230 -76 280 -110 282 -170 C 280 -256 180 -316 46 -316 Z" fill="#f7a8b0" />
				<g fill="none" stroke="#cf6a80" strokeWidth={10} data-argile="creux"><path d="M -136 -170 C -100 -210 -80 -150 -44 -186 S -20 -260 26 -240" /><path d="M -110 -116 C -70 -140 -50 -104 -6 -128 S 40 -190 84 -160 S 130 -100 176 -128" /><path d="M -90 -262 C -60 -240 -70 -210 -30 -220" /><path d="M 60 -300 C 50 -260 90 -250 78 -210 S 130 -190 140 -226 S 190 -270 210 -244" /><path d="M 160 -290 C 150 -262 170 -250 196 -262" /><path d="M 262 -196 C 230 -200 220 -164 190 -170 S 160 -200 150 -186" /></g></g>
			{/* le nez et la bouche, creusés ; le palais entre les deux ; la gorge et ses deux tuyaux */}
			<path d="M -306 22 C -270 -4 -240 -60 -170 -76 C -90 -70 -20 -52 40 -34 C 66 0 70 60 66 130 L 62 210 L -28 210 C -20 150 10 90 -14 44 C -60 26 -220 28 -306 30 Z" fill="#a8434f" data-argile="creux" /><g data-bloc="12" fill="#ee8f96"><path d="M -196 -46 C -150 -56 -80 -48 -34 -30 C -70 -18 -160 -22 -196 -46 Z" /><path d="M -220 -12 C -160 -20 -80 -12 -30 8 C -80 18 -180 14 -220 -12 Z" /></g>
			<path d="M -270 44 C -190 34 -90 36 -22 50 C 6 60 20 86 12 112 C 0 92 -20 80 -40 76 L -258 68 Z" fill={glace('#f7b0a6')} data-bloc="14" /><path d="M -250 66 l 28 0 l -6 34 q -8 8 -16 0 Z" fill="#fffaf0" data-argile="verre" />
			<g fill="none"><path d="M -14 226 L -14 396" stroke="#7fb8d6" strokeWidth={62} /><path d="M -14 226 L -14 402" stroke="#2f5f7d" strokeWidth={30} data-argile="creux" />{[256, 296, 336, 376].map((y) => <path key={y} d={`M -44 ${y} q -10 12 0 24`} stroke="#dff1fa" strokeWidth={13} />)}<path d="M 46 226 L 46 404" stroke="#d86a62" strokeWidth={46} /><path d="M 46 226 L 46 406" stroke="#8d3036" strokeWidth={14} data-argile="creux" /></g>
			<path d={`M 4 232 C -10 200 -40 178 -62 172 C -50 202 -34 228 -22 240 Z`} fill="#f2a08c" transform={`rotate(${mange > 0.42 && mange < 0.8 ? 62 : 0} 0 236)`} />
			{F > 0.02 && <><path d="M -60 60 C -110 30 -150 -40 -140 -110 C -130 -190 -80 -240 -10 -262" fill="none" stroke={SANG} strokeWidth={n1(12 + 20 * F)} />{[-230, -170, -110].map((x, i) => <g key={x} transform={`translate(${x} ${30 + 3 * Math.sin(t * 9 + i)}) scale(${F})`}><path d="M 0 -20 V 20 M -17 -10 L 17 10 M 17 -10 L -17 10" stroke="#e8f8ff" strokeWidth={8} /></g>)}</>}
			<g transform="translate(-206 -104)"><path d="M -14 -26 C 24 -30 44 -12 44 4 C 40 26 8 32 -16 24 C -26 8 -26 -12 -14 -26 Z" fill="#fffdf8" data-argile="verre" /><circle cx={-8} cy={0} r={15} fill="#3a2418" data-argile="plat" /><path d="M -24 -32 C 6 -44 42 -30 54 -2" fill="none" stroke={peau} strokeWidth={16} /></g>
			<Courant d={parBouche ? BOUCHE_POUMONS : NEZ_POUMONS} force={air} n={8} vitesse={0.42} r={15} />
			{mange > 0 && mange < 1 && (() => { const [x, y] = pointSur(GORGE_VENTRE, mange); return <g transform={`translate(${n1(x)} ${n1(y)})`}><circle r={26} fill="#c98a3f" /></g>; })()}
			{signal > 0 && <path d={CHEMINS[de]} fill="none" stroke={NERF} strokeWidth={13} />}<Message d={CHEMINS[de]} k={signal} r={22} />
		</Modele>
	);
};

/**
 * Le buste, ouvert : les poumons, le cœur, le diaphragme (le muscle plat sous les poumons), le foie, l'estomac, l'intestin.
 * `souffle` : les poumons se remplissent et le diaphragme descend ; `hoquet` : le diaphragme se contracte d'un coup ; `coeur` : ses battements par seconde ; `gargouille` : l'estomac et l'intestin se tordent, les bulles
 * passent ; `signal` : le message descend du cou vers le diaphragme .
 */
export const BusteCoupe: React.FC<Place & {souffle?: number; hoquet?: number; coeur?: number; gargouille?: number; signal?: number; peau?: string}> = ({souffle = 0.3, hoquet = 0, coeur = 1.15, gargouille = 0, signal = 0, peau = CHAIR, ...place}) => {
	const t = useT(), H = pas(hoquet, 16), S = borne(pas(souffle, 20) + H * 0.6), u = (t * coeur) % 1, bat = 1 + 0.085 * Math.exp(-((u - 0.1) ** 2) / 0.004) + 0.05 * Math.exp(-((u - 0.32) ** 2) / 0.005), G = pas(gargouille, 12), dy = 10 + 58 * S + 24 * H, g = (a: number, d: number) => G * a * Math.sin(t * 5.2 + d);
	const nerfG = 'M -34 -400 C -60 -300 -36 -200 -60 -110 C -76 -50 -90 10 -96 70', nerfD = 'M 34 -400 C 60 -300 66 -220 104 -140 C 130 -80 124 10 110 70', poumon = 1 + 0.12 * S;
	return (
		<Modele {...place} bas={410}>
			<path d="M -76 -440 L -74 -330 C -96 -282 -250 -278 -306 -206 C -336 -150 -320 40 -304 180 C -294 280 -300 350 -286 410 L 286 410 C 300 350 294 280 304 180 C 320 40 336 -150 306 -206 C 250 -278 96 -282 74 -330 L 76 -440 Z" fill={peau} data-bloc="34" />
			<path d="M -44 -300 C -90 -250 -206 -240 -246 -180 C -268 -120 -258 40 -244 180 C -238 280 -226 340 -196 366 L 196 366 C 226 340 238 280 244 180 C 258 40 268 -120 246 -180 C 206 -240 90 -250 44 -300 Z" fill="#7d2c30" data-argile="creux" />
			<g fill="none"><path d="M 0 -440 L 0 -196" stroke="#8cc4e0" strokeWidth={46} />{[-410, -370, -330, -290, -250].map((y) => <path key={y} d={`M -20 ${y} q 20 10 40 0`} stroke="#e4f4fb" strokeWidth={12} />)}<path d="M 0 -204 C -20 -170 -60 -160 -84 -140 M 0 -204 C 20 -170 60 -160 84 -140" stroke="#8cc4e0" strokeWidth={30} /></g>
			{/* le ventre, sous le diaphragme */}
			<g data-bloc={G > 0 ? undefined : '18'}><path d="M -196 340 L -200 190 C -190 160 -150 176 -120 176 L 120 176 C 160 172 200 170 200 200 L 196 330" fill="none" stroke="#dc8a74" strokeWidth={50} />{[[-150, 226, 0], [-150, 272, 1.2], [-150, 318, 2.4]].map(([x, y, d]) => <path key={y} d={`M ${x} ${n1(y + g(7, d))} q 40 ${n1(-30 + g(20, d))} 76 0 t 76 0 t 76 0 t 72 0`} fill="none" stroke="#f6b7a0" strokeWidth={42} />)}</g>
			<g data-bloc="20" transform={`translate(0 ${n1((dy - 10) * 0.45)})`}><path d="M -232 96 C -220 50 -120 26 -20 58 C 30 74 44 100 10 120 C -60 160 -170 190 -224 160 C -240 140 -240 120 -232 96 Z" fill="#9b3b30" /></g>
			<g transform={`translate(0 ${n1((dy - 10) * 0.4)})`}><path d={`M 60 60 C ${n1(110 + g(10, 0))} ${n1(40 + g(8, 1))} ${n1(196 + g(8, 2))} 60 ${n1(212 + g(8, 3))} 120 C ${n1(216 + g(10, 4))} 190 130 ${n1(222 + g(10, 5))} 56 ${n1(196 + g(8, 6))} C 20 180 24 156 58 160 C ${n1(104 + g(9, 1))} 164 128 140 ${n1(110 + g(9, 2))} 112 C 98 92 70 90 60 60 Z`} fill="#f4a582" />{G > 0 && <Courant d="M 150 90 C 190 130 160 190 90 184" couleur="#ffe2cf" n={4} vitesse={0.5} r={13} force={G} />}</g>
			{/* les poumons se gonflent ; le cœur bat entre les deux */}
			<g transform={`translate(-128 -60) scale(${poumon.toFixed(3)}) translate(128 60)`}><path d="M -58 -176 C -110 -236 -196 -190 -218 -96 C -234 -30 -238 40 -222 74 C -180 60 -120 30 -62 24 C -50 -40 -40 -120 -58 -176 Z" fill="#f79aa8" /><path d="M -218 -40 C -170 -70 -110 -60 -54 -84" fill="none" stroke="#cc6378" strokeWidth={8} data-argile="creux" /></g>
			<g transform={`translate(128 -60) scale(${poumon.toFixed(3)}) translate(-128 60)`}><path d="M 58 -176 C 110 -236 196 -190 218 -96 C 234 -30 238 40 222 74 C 180 60 150 40 110 30 C 126 -10 90 -40 62 -70 C 50 -100 44 -140 58 -176 Z" fill="#f79aa8" /><path d="M 226 -20 C 170 -50 130 -60 74 -92" fill="none" stroke="#cc6378" strokeWidth={8} data-argile="creux" /></g>
			<g transform={`translate(26 -50) scale(${bat.toFixed(4)})`}><path d="M 26 -76 C 20 -130 -24 -128 -22 -84" fill="none" stroke={SANG} strokeWidth={30} /><path d="M -46 -120 L -44 -40" stroke={VEINE} strokeWidth={26} fill="none" /><path d="M -58 -44 C -52 -92 0 -92 14 -66 C 46 -90 92 -60 86 -8 C 78 40 40 76 10 92 C -26 66 -66 20 -58 -44 Z" fill="#d5303f" /><path d="M 10 -60 C 22 -20 16 30 10 70" fill="none" stroke="#8f1d2c" strokeWidth={8} data-argile="creux" /></g>
			{/* le diaphragme : une voûte qui s'aplatit quand on inspire */}
			<path d={`M -244 ${n1(100 + dy * 0.6)} C -200 ${n1(14 + dy)} -90 ${n1(-4 + dy)} 0 ${n1(12 + dy)} C 90 ${n1(-4 + dy)} 200 ${n1(14 + dy)} 244 ${n1(100 + dy * 0.6)}`} fill="none" stroke={H > 0.3 ? '#e2323f' : '#c4524a'} strokeWidth={30 + 8 * H} />
			{signal > 0 && <g fill="none" stroke={NERF} strokeWidth={13}><path d={nerfG} /><path d={nerfD} /></g>}<Message d={nerfG} k={signal} /><Message d={nerfD} k={signal} />
		</Modele>
	);
};

/**
 * L'oreille, ouverte : le pavillon à gauche, le conduit, le tympan, les trois petits os, la trompe qui descend vers la gorge, la spirale où naît le son et son nerf.
 * `son` : l'onde entre et fait vibrer le tympan ; `pression` : elle pousse le tympan (de -1 à 1) ; `trompe` : la trompe s'ouvre et laisse passer l'air ; `signal` : le message part au cerveau ; `cire` : un bouchon de cire.
 */
export const OreilleCoupe: React.FC<Place & {son?: number; pression?: number; trompe?: number; signal?: number; cire?: boolean; peau?: string}> = ({son = 0, pression = 0, trompe = 0, signal = 0, cire, peau = CHAIR, ...place}) => {
	const t = useT(), v = son > 0.02 ? son * 9 * Math.sin(t * 34) : 0, b = pression * 46 + v, nerf = 'M 316 40 C 360 60 400 60 452 40', tuyau = 'M 128 70 C 112 160 60 230 20 336';
	return (
		<Modele {...place} bas={330} cx={60}>
			<g data-bloc="30"><rect x={-206} y={-318} width={640} height={650} rx={60} fill="#f2a28f" /><rect x={-240} y={-318} width={70} height={650} rx={34} fill={peau} /><path d="M -160 -230 C -90 -236 20 -236 60 -206 C 120 -240 270 -256 380 -214 C 414 -120 414 130 376 190 C 300 230 210 190 172 128 C 110 112 60 96 30 80 C -40 66 -100 74 -160 84 Z" fill={OS} /></g>
			<g data-bloc="26"><path d="M -196 -196 C -230 -290 -352 -304 -412 -214 C -462 -132 -430 -40 -396 34 C -372 90 -384 150 -366 204 C -346 262 -272 268 -250 212 C -236 172 -214 130 -196 96 Z" fill={peau} /></g>
			<path d="M -214 -186 C -252 -254 -346 -254 -382 -182 C -410 -112 -384 -44 -356 12" fill="none" stroke="#c97f5f" strokeWidth={20} data-argile="creux" /><path d="M -340 -92 C -330 -150 -270 -168 -226 -128" fill="none" stroke="#c97f5f" strokeWidth={15} data-argile="creux" /><path d="M -196 -84 C -262 -104 -330 -74 -330 -10 C -330 50 -296 92 -246 86 C -222 80 -206 64 -196 48 Z" fill="#a85a44" data-argile="creux" />
			<path d="M -250 -62 C -150 -74 -60 -44 40 -62 C 50 -30 54 20 46 52 C -40 40 -130 60 -246 44 C -262 10 -262 -30 -250 -62 Z" fill="#8f3a36" data-argile="creux" />
			{cire && <path d="M -150 -66 C -100 -76 -60 -56 -46 -46 C -30 -10 -36 30 -56 46 C -100 50 -130 48 -150 44 C -136 10 -138 -30 -150 -66 Z" fill="#e2a33a" />}
			<path d="M 60 -118 C 130 -158 214 -124 222 -30 C 226 60 180 108 126 102 C 84 96 60 70 56 44 C 66 0 62 -60 60 -118 Z" fill="#8f3a36" data-argile="creux" />
			<g fill="none"><path d={tuyau} stroke="#ffd3c4" strokeWidth={56} /><path d={tuyau} stroke="#8f3a36" strokeWidth={n1(9 + 22 * pas(trompe, 12))} data-argile="creux" /></g>
			{/* le marteau, l'enclume et l'étrier suivent le tympan */}
			<g transform={`translate(${n1(b * 0.5)} 0)`} fill={OS}><path d="M 60 24 C 66 -20 74 -54 84 -84 C 76 -112 112 -126 118 -98 C 120 -84 108 -76 100 -72 C 88 -40 80 -10 72 26 C 70 34 60 34 60 24 Z" /><path d="M 112 -108 C 134 -124 160 -112 160 -88 C 160 -74 152 -66 152 -52 L 148 -8 C 146 4 134 2 134 -10 L 136 -58 C 120 -62 104 -92 112 -108 Z" /><path d="M 142 -8 C 158 -34 194 -30 208 -12 M 142 -4 C 158 22 194 20 208 4 M 210 -32 V 26" fill="none" stroke={OS} strokeWidth={13} /></g>
			<path d={`M 40 -66 Q ${n1(56 + b)} -6 50 56`} fill="none" stroke="#fff3ee" strokeWidth={17} />
			<g data-bloc="16" fill="none" stroke="#9c86ea" transform="translate(12 0)"><path d="M 226 -60 C 180 -160 240 -220 280 -170 C 300 -140 270 -90 246 -56 M 250 -70 C 300 -190 370 -180 360 -120 C 350 -80 300 -60 262 -50 M 240 -50 C 300 -110 372 -90 356 -46 C 340 -20 290 -30 258 -36" strokeWidth={22} /><path d="M 212 -8 C 240 -40 330 -40 356 20 C 376 90 310 140 256 118 C 208 96 214 34 260 26 C 306 22 324 72 292 86 C 270 92 262 70 276 62" strokeWidth={34} /></g>
			<path d={nerf} fill="none" stroke={NERF} strokeWidth={34} />
			{son > 0.02 && [0, 1, 2, 3].map((i) => { const u = (t * 0.9 + i / 4) % 1, x = -560 + 580 * u, k = borne(u * 5) * borne((1 - u) * 5) * son; return k > 0.1 && <g key={i} transform={`translate(${n1(x)} -8) scale(${pas(k, 8)})`}><path d={`M -12 -54 Q 22 0 -12 54`} fill="none" stroke="#ffe27a" strokeWidth={17} /></g>; })}
			<Courant d="M 20 336 C 60 230 112 160 128 70" n={5} vitesse={0.6} r={11} force={trompe > 0.4 ? trompe : 0} /><Message d={nerf} k={signal} />
		</Modele>
	);
};

/**
 * Un muscle et le nerf qui le commande. `contracte` : il se raccourcit et gonfle ; `tremble` : un seul paquet de fibres saute tout seul (la paupière qui tremble, la crampe qui vient) ; `signal` : le message arrive par le nerf
 * (`rafale` : ils arrivent en rafale) ; `ecrase` : quelque chose appuie sur le nerf, le message ne passe plus (la jambe endormie).
 */
export const MuscleNerf: React.FC<Place & {contracte?: number; tremble?: number; signal?: number; rafale?: boolean; ecrase?: number}> = ({contracte = 0, tremble = 0, signal = 0, rafale, ecrase = 0, ...place}) => {
	const t = useT(), C = pas(contracte, 20), E = pas(ecrase, 16), T = tremble > 0.02 ? tremble * Math.max(0, Math.sin(t * 40)) * (Math.sin(t * 5) > -0.2 ? 1 : 0.1) : 0, l = 330 - 70 * C, h = 150 + 56 * C, nerf = 'M -430 -350 C -330 -350 -290 -270 -200 -270 C -110 -270 -60 -250 -20 -176', bout = 0.98;
	const fuseau = (y: number, k: number, dl = 0) => `M ${n1(-l + dl)} ${n1(y * 0.35)} C ${n1(-l * 0.6)} ${n1(y - k)} ${n1(l * 0.6)} ${n1(y - k)} ${n1(l - dl)} ${n1(y * 0.35)} C ${n1(l * 0.6)} ${n1(y + k)} ${n1(-l * 0.6)} ${n1(y + k)} ${n1(-l + dl)} ${n1(y * 0.35)} Z`;
	return (
		<Modele {...place} bas={150 + 40 * C}>
			<g data-bloc="20">{[-1, 1].map((c) => <path key={c} d={`M ${c * 420} -190 C ${c * 366} -196 ${c * 356} -150 ${c * 384} -116 L ${c * 384} 116 C ${c * 356} 150 ${c * 366} 196 ${c * 420} 190 C ${c * 436} 202 ${c * 474} 190 ${c * 468} 150 C ${c * 462} 130 ${c * 452} 120 ${c * 452} 100 L ${c * 452} -100 C ${c * 452} -120 ${c * 462} -130 ${c * 468} -150 C ${c * 474} -190 ${c * 436} -202 ${c * 420} -190 Z`} fill={OS} />)}</g>
			<path d={`M -414 0 L ${n1(-l + 40)} 0 M 414 0 L ${n1(l - 40)} 0`} stroke="#fff8ea" strokeWidth={54} fill="none" />
			<g>{[[-h * 0.68, 46, 40], [h * 0.68, 46, 40], [-h * 0.34, 56, 14], [h * 0.34, 56, 14]].map(([y, k, dl], i) => <g key={i}><path d={fuseau(y, k * (1 + 0.24 * C), dl)} fill={['#bf3539', '#bf3539', '#d8463f', '#d2423d'][i]} /><path d={`M ${n1(-l * 0.58)} ${n1(y * 0.69)} Q 0 ${n1(y * 0.98)} ${n1(l * 0.58)} ${n1(y * 0.69)}`} fill="none" stroke="#8f1f2a" strokeWidth={6} data-argile="creux" /></g>)}<g transform={`translate(0 ${n1(-12 * T)}) scale(${(1 - 0.04 * T).toFixed(3)} ${(1 + 0.5 * T).toFixed(3)})`}><path d={fuseau(0, 44 * (1 + 0.24 * C), 0)} fill={tremble > 0.02 ? '#ff7a5c' : '#e85c52'} /></g></g>
			<g fill="none" stroke={NERF}><path d={nerf} strokeWidth={30} /><path d="M -20 -176 C -40 -136 -90 -120 -112 -84 M -20 -176 C -14 -130 0 -100 4 -66 M -20 -176 C 20 -136 84 -122 108 -84" strokeWidth={17} /></g>{[[-114, -78], [4, -58], [110, -80]].map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx={23} ry={15} fill={NERF} />)}
			{E > 0 && <g transform={`translate(-246 ${n1(-340 - 120 * (1 - E))})`}><rect x={-74} y={-84} width={148} height={84} rx={24} fill="#7d8aa5" /><path d="M -60 64 H 60" stroke="#7d8aa5" strokeWidth={34} transform={`translate(0 ${n1(44 + 60 * (1 - E))})`} /></g>}
			{rafale ? [0, 1, 2, 3].map((i) => <Message key={i} d={nerf} k={((t * 1.5 + i / 4) % 1) * (E > 0.6 ? 0.55 : bout)} r={17} />) : <Message d={nerf} k={E > 0.6 ? Math.min(signal, 0.56) : signal} />}
		</Modele>
	);
};

/**
 * Une articulation (un doigt, un genou) : deux os, leur bout lisse, la poche de liquide. `tire` : les os s'écartent ; `bulle` : la bulle de gaz naît dans le liquide (le « crac » des doigts) ; `plie` : elle se plie.
 */
export const Articulation: React.FC<Place & {tire?: number; bulle?: number; plie?: number}> = ({tire = 0, bulle = 0, plie = 0, ...place}) => {
	const t = useT(), T = pas(tire, 20), B = pas(bulle, 16), e = 14 + 30 * T;
	const os = 'M -62 330 C -56 220 -60 160 -112 96 C -140 56 -132 8 -84 0 C -46 -6 -30 14 0 14 C 30 14 46 -6 84 0 C 132 8 140 56 112 96 C 60 160 56 220 62 330 Z', bout = 'M -122 62 C -136 20 -118 -4 -84 -4 C -46 -6 -30 14 0 14 C 30 14 46 -6 84 -4 C 118 -4 136 20 122 62 C 90 34 60 40 0 46 C -60 40 -90 34 -122 62 Z';
	return (
		<Modele {...place} bas={350}>
			<path d={`M -150 ${n1(-120 - e)} C -210 -60 -210 60 -150 ${n1(120 + e)} L 150 ${n1(120 + e)} C 210 60 210 -60 150 ${n1(-120 - e)} Z`} fill="#f2a28f" /><path d={`M -122 ${n1(-90 - e)} C -166 -50 -166 50 -122 ${n1(90 + e)} L 122 ${n1(90 + e)} C 166 50 166 -50 122 ${n1(-90 - e)} Z`} fill="#8fd0ee" data-argile="verre" />
			<g transform={`translate(0 ${n1(e)})`}><g data-bloc="22"><path d={os} fill={OS} /><path d={bout} fill="#cfe4ea" /></g></g>
			<g transform={`rotate(${n1(40 * plie)} 0 0) translate(0 ${n1(-e)}) scale(1 -1)`}><g data-bloc="22"><path d={os} fill={OS} /><path d={bout} fill="#cfe4ea" /></g></g>
			{B > 0 && [[0, 0, 34], [-54, 6, 17], [50, -8, 20], [-92, -6, 12], [94, 8, 13]].map(([x, y, r], i) => <g key={x} transform={`translate(${n1(x + 3 * Math.sin(t * 5 + i))} ${n1(y + 3 * Math.cos(t * 4 + i))}) scale(${n1(borne(B * 1.6 - i * 0.12) * 10 / 10)})`}><circle r={r * 0.8} fill="#f2fbff" data-argile="verre" /></g>)}
		</Modele>
	);
};

const FOURMIS = ['M 10 380 C -60 240 60 120 -10 20 C -40 -60 -40 -180 -40 -300', 'M -40 390 C 60 260 -80 150 70 60 C 110 0 60 -120 48 -276', 'M 40 390 C -40 300 -120 180 -90 100 C -60 0 -100 -110 -118 -246'];
/** la pulpe d'un doigt : ses doigts vont vers le haut ; des rides en vagues, creusées, d'autant plus profondes que `k` monte */
const Rides: React.FC<{x: number; y: number; r: number; l: number; k: number; couleur: string}> = ({x, y, r, l, k, couleur}) => k < 0.1 ? null : <g transform={`translate(${n1(x)} ${n1(y)}) rotate(${n1(r)})`} fill="none" stroke={couleur} strokeWidth={n1(3 + 5 * k)} strokeLinecap="round" data-argile="creux">{[-6, 14, 34, 54, 76].slice(0, k > 0.55 ? 5 : 3).map((v, i) => { const w = l * [0.27, 0.36, 0.38, 0.36, 0.3][i], h = 5 + 5 * k; return <path key={v} d={`M ${n1(-w)} ${v} q ${n1(w * 0.33)} ${n1(-h)} ${n1(w * 0.66)} 0 t ${n1(w * 0.66)} 0 t ${n1(w * 0.66)} 0`} />; })}</g>;
/**
 * Une grande main ouverte, la paume vers nous (tout ce qui arrive aux mains) : `plis` (le bout des doigts se fripe), `sueur` (les gouttes perlent dans la paume), `rouge`,
 * `froid` (elle bleuit et tremble), `fourmis` (de vraies fourmis s'y promènent : « j'ai des fourmis »). `plie` : les doigts se ferment à moitié. Avec `pied={false}`, c'est la main de quelqu'un.
 */
export const MainOuverte: React.FC<Place & {plis?: number; sueur?: number; rouge?: number; froid?: number; fourmis?: number; peau?: string}> = ({plis = 0, sueur = 0, rouge = 0, froid = 0, fourmis = 0, peau = CHAIR, x = 540, ...place}) => {
	const t = useT(), q = (v: number) => pas(borne(v), 8), c = melange(melange(peau, '#e4464a', 0.3 * q(rouge)), '#7fb0e6', 0.42 * q(froid)), creux = melange(c, '#7a3320', 0.5), clair = melange(c, '#fff2e0', 0.1), k = q(plis), D: [number, number, number, number, number][] = [[-94, -40, -118, -246, 64], [-32, -60, -40, -300, 68], [36, -56, 48, -276, 64], [98, -34, 130, -200, 56], [-104, 96, -222, -46, 68]], tr = froid > 0.05 ? 5 * froid * Math.sin(t * 47) : 0;
	return (
		<Modele {...place} x={x + tr} bas={410} l={320}>
			<g data-bloc="24"><path d="M 0 170 L 0 400" stroke={c} strokeWidth={158} fill="none" />{D.map(([a, b, e, f, l], i) => <path key={i} d={`M ${a} ${b} L ${e} ${f}`} stroke={c} strokeWidth={l} fill="none" />)}<path d="M -134 -40 C -146 60 -128 170 -76 214 L 76 214 C 134 166 146 60 134 -40 C 104 -88 -104 -88 -134 -40 Z" fill={c} /></g>
			<ellipse cx={-70} cy={132} rx={54} ry={76} transform="rotate(22 -70 132)" fill={clair} /><ellipse cx={82} cy={112} rx={40} ry={82} transform="rotate(-6 82 112)" fill={clair} />
			<g fill="none" stroke={creux} strokeWidth={7} strokeLinecap="round" data-argile="creux"><path d="M -122 8 C -70 -24 30 10 60 -36" /><path d="M 126 26 C 60 60 -40 56 -88 22" /><path d="M -110 20 C -34 44 -2 120 -16 206" />{D.map(([a, b, e, f, l], i) => { const L = Math.hypot(e - a, f - b), ux = (e - a) / L, uy = (f - b) / L; return (i === 4 ? [0.62] : [0.36, 0.68]).map((v) => <path key={v} d={`M ${n1(a + (e - a) * v + uy * l * 0.3)} ${n1(b + (f - b) * v - ux * l * 0.3)} L ${n1(a + (e - a) * v - uy * l * 0.3)} ${n1(b + (f - b) * v + ux * l * 0.3)}`} />); })}</g>
			{D.map(([a, b, e, f, l], i) => <Rides key={i} x={e} y={f} r={(Math.atan2(e - a, b - f) * 180) / Math.PI} l={l} k={k} couleur={creux} />)}
			{sueur > 0.05 && [[-60, 40, 19], [10, 96, 22], [62, 24, 17], [-14, 6, 14], [-76, 134, 16], [70, 132, 18], [-40, -190, 13], [48, -170, 13]].map(([gx, gy, r], i) => { const u = borne(sueur * 1.6 - i * 0.08), g = i < 6 ? (t * 0.22 + i * 0.37) % 1 : 0; return <Goutte key={i} x={gx} y={gy + 70 * g * g} r={r} k={u * (i < 6 ? borne((1 - g) * 5) * borne(g * 8 + 0.4) : 1)} />; })}
			{fourmis > 0.05 && [0, 1, 2, 3, 4, 5].slice(0, Math.max(1, Math.round(6 * borne(fourmis)))).map((i) => { const d = FOURMIS[i % 3], u = (t * (0.11 + 0.02 * i) + i * 0.31) % 1, [ax, ay] = pointSur(d, u), [bx, by] = pointSur(d, Math.min(1, u + 0.02)), g = bx < ax ? 1 : -1; return <g key={i} transform={`translate(${n1(ax)} ${n1(ay)}) rotate(${n1(Math.max(-70, Math.min(70, (Math.atan2(by - ay, Math.abs(bx - ax)) * 180) / Math.PI)) * (g > 0 ? -1 : 1) + 5 * Math.sin(t * 26 + i))}) scale(${(g * borne(u * 9) * borne((1 - u) * 9)).toFixed(3)} ${(borne(u * 9) * borne((1 - u) * 9)).toFixed(3)})`}><ObjetDessin e="🐜" x={0} y={0} taille={92} /></g>; })}
		</Modele>
	);
};
