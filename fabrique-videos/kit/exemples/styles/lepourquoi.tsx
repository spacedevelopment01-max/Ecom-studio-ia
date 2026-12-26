// Exemple complet du style « lepourquoi » (« Le pourquoi du quotidien ») : tout ce que le format sait faire, plan par plan (27 s).
// Une vraie vidéo suit recettes/styles/lepourquoi.md : UNE chose que tout le monde a vécue, la réponse que presque personne ne
// connaît, expliquée étape par étape ; un titre fixe en haut, de la première à la dernière image ; chaque fait vérifié.
// Ce qui fait la qualité : la chose se VOIT (une vraie main fripée, un doigt en coupe), et le mécanisme est calculé image par image
// (`serre`, `plisse`…), jamais remplacé par une rangée d'émojis. config.json : "sousTitres": "bas".
import React from 'react';
import {PlanQuotidien, DessinQuotidien, Etapes, Rubrique, GrosMot, Tete, Icone, Tuiles, Chaine, LoupeQuotidien, Coche, FinQuotidien, useT} from '../formats';
import {Arrive, Lueur, borne, doux, file, pose, hasard} from '../gestes';

const T = 'Pourquoi tes doigts se fripent dans l’eau ?';
// debut = le début du plan dans la vidéo : la barre sous le titre avance de la question à la réponse
const P: React.FC<{debut: number; children: React.ReactNode}> = ({debut, children}) => <PlanQuotidien titre={T} debut={debut}>{children}</PlanQuotidien>;

const PEAU = '#e0a878', OMBRE = '#a9683f', CLAIR = '#f6cfa8';
const entreA = (t: number, a: number, d = 0.8) => doux((t - a) / d);   // va de 0 à 1 à partir de `a`, en `d` secondes

// ---------- les dessins de cette vidéo ----------
// les rides d'un bout de doigt : des plis courbes, un trait sombre et sa lumière juste dessous ; `fripe` de 0 à 1
const Rides: React.FC<{l: number; fripe: number}> = ({l, fripe}) => <g fill="none" strokeLinecap="round">{[12, 31, 50, 70, 92].map((y, i) => {
	const w = l * (i ? 0.41 : 0.3) * (0.82 + 0.18 * hasard(i + 3)), d = `M ${-w} ${y} q ${w * 0.35} ${-9 - 3 * (i % 2)} ${w * 0.72} ${1} t ${w * 0.68} ${-2} t ${w * 0.6} ${2}`, k = pose(fripe * 1.6 - i * 0.12);
	return k > 0.01 && <g key={i} opacity={Math.min(1, k * 1.4)}><path d={d} transform="translate(0 6)" stroke={CLAIR} strokeWidth={6} opacity={0.8} pathLength={1} strokeDasharray={`${k} 1`} /><path d={d} stroke={OMBRE} strokeWidth={6.5} pathLength={1} strokeDasharray={`${k} 1`} /></g>;
})}</g>;
// une main levée, la paume vers nous : (x, y) = le milieu de la paume
const DOIGTS: [number, number, number, number, number][] = [[-104, -70, -150, -318, 74], [-34, -92, -44, -384, 80], [40, -90, 62, -362, 78], [106, -66, 162, -268, 68], [-120, 70, -262, -78, 78]];
const Main: React.FC<{x: number; y: number; s?: number; fripe?: number}> = ({x, y, s = 1, fripe = 1}) => {
	const t = useT();
	return (
		<g transform={`translate(${x} ${y}) rotate(${2.4 * Math.sin(t * 1.3)}) scale(${s})`} strokeLinecap="round">
			<path d="M -148 -70 C -176 60 -140 170 -96 240 L -92 620 L 104 620 L 104 240 C 152 160 166 50 148 -70 Z" fill={PEAU} stroke={PEAU} strokeWidth={14} strokeLinejoin="round" />
			{DOIGTS.map(([ax, ay, bx, by, l], i) => {
				const v = 5 * Math.sin(t * 1.9 + i * 0.8), ang = Math.atan2(by - ay, bx + v - ax) * 180 / Math.PI + 90;
				return <g key={i}><path d={`M ${ax} ${ay} L ${bx + v} ${by}`} stroke={PEAU} strokeWidth={l} /><path d={`M ${ax + l * 0.3} ${ay + 20} L ${bx + v + l * 0.3} ${by + 6}`} stroke={OMBRE} strokeWidth={l * 0.2} opacity={0.28} /><g transform={`translate(${bx + v} ${by}) rotate(${ang}) translate(0 ${-l / 2})`}><ellipse cx={-l * 0.08} cy={l * 0.52} rx={l * 0.3} ry={l * 0.4} fill={CLAIR} opacity={0.55} /><Rides l={l} fripe={fripe} /></g></g>;
			})}
			<g fill="none" stroke={OMBRE} strokeWidth={8} opacity={0.5}><path d="M -112 20 C -40 -30 60 -26 128 -8" /><path d="M -96 90 C -30 60 50 66 118 44" /><path d="M -40 -20 C -92 60 -80 150 -48 214" /></g>
		</g>
	);
};
// l'eau du bain, devant tout le monde : deux vagues et leur mousse
const Bain: React.FC<{y: number}> = ({y}) => {
	const t = useT(), v = (x: number, d: number) => Math.sin(x / 150 + t * 1.6 + d) * 15 + Math.sin(x / 70 - t * 2.1) * 6, ligne = (d: number, dy: number) => 'M -60 1980 ' + Array.from({length: 26}).map((_, i) => `L ${-60 + i * 48} ${y + dy + v(-60 + i * 48, d)}`).join(' ') + ' L 1200 1980 Z';
	return (
		<g>
			<defs><linearGradient id="eau-bain" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#38a6e0" /><stop offset="1" stopColor="#0f4f8a" /></linearGradient></defs>
			<path d={ligne(0, 0)} fill="#6cc9f2" /><path d={ligne(2, 74)} fill="url(#eau-bain)" />
			{Array.from({length: 9}).map((_, i) => { const u = (t * 0.22 + hasard(i)) % 1, x = 40 + 1000 * hasard(i + 3); return <path key={i} d={`M ${x} ${y + 190 + i * 62} q 45 ${-16 + 32 * u} 90 0 t 90 0`} fill="none" stroke="#bfe9ff" strokeWidth={8} strokeLinecap="round" opacity={0.3 * Math.sin(Math.PI * u)} />; })}
			{Array.from({length: 17}).map((_, i) => { const x = -30 + i * 70 + 26 * hasard(i), r = 34 + 40 * hasard(i + 9); return <g key={i} transform={`translate(${x} ${y + 26 + v(x, 0) + 26 * hasard(i + 4)}) scale(${1 + 0.05 * Math.sin(t * 2.2 + i * 1.7)})`}><circle r={r} fill="#ffffff" opacity={0.95} /><circle cx={-r * 0.3} cy={-r * 0.34} r={r * 0.2} fill="#cfeeff" /></g>; })}
		</g>
	);
};
const goutte = (r: number) => `M 0 ${-r * 1.5} C ${r * 0.2} ${-r * 0.7} ${r} ${-r * 0.1} ${r} ${r * 0.4} A ${r} ${r} 0 1 1 ${-r} ${r * 0.4} C ${-r} ${-r * 0.1} ${-r * 0.2} ${-r * 0.7} 0 ${-r * 1.5} Z`;

// une courbe lisse qui passe par tous les points, échantillonnée : [x, y, longueur parcourue]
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

// le doigt vu de profil, ouvert en deux : la pulpe à gauche, l'ongle à droite
const PEAUX = lisse([[-112, 700], [-114, 480], [-108, 330], [-98, 296], [-132, 236], [-168, 120], [-164, -10], [-124, -128], [-46, -196], [40, -196], [104, -146], [134, -50], [140, 60], [130, 200], [128, 330], [134, 480], [134, 700]]);
const NERF = lisse([[-6, 700], [-14, 480], [-18, 340], [-44, 220], [-62, 110], [-60, 0], [-34, -84]]), VEINE = lisse([[-58, 700], [-66, 480], [-62, 340], [-92, 230], [-116, 110], [-110, -10], [-76, -100], [-20, -142]]);
const CAPILLAIRES = ['M -88 236 q -34 -10 -40 -34 q 8 -20 34 -10', 'M -112 142 q -38 -8 -42 -32 q 8 -20 40 -10', 'M -114 46 q -38 -10 -40 -34 q 8 -18 42 -8', 'M -98 -50 q -34 -18 -30 -40 q 12 -14 38 4'];
/** tout se calcule : `serre` (les vaisseaux rétrécissent), `plisse` (la peau, devenue trop grande, se plisse du côté de la pulpe), `signal` (le message qui descend le nerf), `coupe` (le nerf coupé) */
const Doigt: React.FC<{x: number; y: number; s?: number; r?: number; serre?: number; plisse?: number; signal?: number; coupe?: boolean}> = ({x, y, s = 1, r = -13, serre = 0, plisse = 0, signal = 0, coupe}) => {
	const t = useT(), id = `bas-${Math.round(x)}`, long = PEAUX[PEAUX.length - 1][2];
	// la peau se rapproche du centre de `dedans`, et se creuse de plis sur la pulpe seulement (de l'articulation au bout du doigt)
	const peau = (dedans: number, amp: number) => PEAUX.map((q, i) => { const g = PEAUX[Math.max(0, i - 1)], d = PEAUX[Math.min(PEAUX.length - 1, i + 1)], n = Math.hypot(d[0] - g[0], d[1] - g[1]) || 1, nx = -(d[1] - g[1]) / n, ny = (d[0] - g[0]) / n, v = q[2] / long, zone = doux((v - 0.225) / 0.05) * (1 - doux((v - 0.55) / 0.06)), c = dedans + amp * zone * (0.5 + 0.5 * Math.sin(q[2] / 6.3)); return [q[0] + nx * c, q[1] + ny * c]; });
	const bat = 0.5 + 0.5 * Math.sin(t * 6.5), l = 34 - 23 * serre + 4 * bat * (1 - serre), veine = trace(VEINE), nerf = trace(NERF), q = coupe ? Math.min(0.52, signal) : signal, bille = NERF[Math.round((1 - Math.min(1, Math.max(0, q))) * (NERF.length - 1))];
	return (
		<g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`} strokeLinecap="round" strokeLinejoin="round">
			<defs><linearGradient id={`d${id}`} gradientUnits="userSpaceOnUse" x1={0} y1={470} x2={0} y2={660}><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#000" /></linearGradient><mask id={id} maskUnits="userSpaceOnUse" x={-300} y={-300} width={600} height={1000}><rect x={-300} y={-300} width={600} height={1000} fill={`url(#d${id})`} /></mask></defs>
			<g mask={`url(#${id})`}>
				<path d={trace(peau(0, 26 * plisse))} fill={PEAU} stroke={OMBRE} strokeWidth={8} />
				<path d={trace(peau(24 + 8 * serre, 14 * plisse))} fill="#ff9488" />
				<path d={trace(peau(46 + 10 * serre, 5 * plisse))} fill="#ffc0b2" />
				{/* l'ongle : c'est lui qui dit « doigt » au premier regard */}
				<path d="M 40 -204 C 104 -188 150 -96 154 40 C 148 58 128 58 122 42 C 120 -60 92 -138 34 -176 Z" fill="#ffe9e3" stroke="#c98f7d" strokeWidth={6} /><path d="M 40 -204 C 62 -198 82 -184 98 -164 L 70 -150 C 60 -160 48 -168 34 -176 Z" fill="#ffffff" stroke="#c98f7d" strokeWidth={5} />
				<path d="M 34 -92 C 6 -92 -6 -66 0 -36 C 10 40 6 120 -12 200 C -14 232 88 234 88 202 C 74 120 70 40 72 -34 C 74 -70 62 -92 34 -92 Z" fill="#fff3dc" stroke="#dcc497" strokeWidth={6} /><path d="M -12 268 C -8 250 84 250 90 268 C 78 350 74 480 88 700 L -8 700 C 4 480 2 350 -12 268 Z" fill="#fff3dc" stroke="#dcc497" strokeWidth={6} />
				<g fill="none"><path d={veine} stroke="#8f1d2c" strokeWidth={l + 12} /><path d={veine} stroke="#ef3f50" strokeWidth={l} />{CAPILLAIRES.map((d, i) => <path key={i} d={d} stroke="#d9303f" strokeWidth={13 - 8.5 * serre} />)}<path d={veine} stroke="#ffd4d4" strokeWidth={Math.max(3, l * 0.32)} strokeDasharray="1 42" strokeDashoffset={t * (150 - 105 * serre)} /></g>
				<path d={nerf} fill="none" stroke="#7a5a00" strokeWidth={19} /><path d={nerf} fill="none" stroke="#ffd23f" strokeWidth={11} />
				{coupe && <g transform="translate(-20 330) rotate(-8)"><rect x={-26} y={-26} width={52} height={52} fill="#ffc0b2" /><path d="M -44 -34 L 44 -34 M -44 34 L 44 34" stroke="#ffffff" strokeWidth={10} /></g>}
				{signal > 0 && signal < 1 && <g opacity={coupe && signal > 0.52 ? Math.max(0, 1 - (signal - 0.52) * 4) : 1}><circle cx={bille[0]} cy={bille[1]} r={50} fill="#fff2a8" opacity={0.5} /><circle cx={bille[0]} cy={bille[1]} r={25} fill="#ffffff" /></g>}
			</g>
		</g>
	);
};

// ce qu'on croit : l'éponge avale les gouttes et gonfle
const Eponge: React.FC = () => {
	const t = useT(), G: [number, number, number][] = [[190, 480, 0.2], [890, 520, 0.42], [170, 920, 0.64], [910, 900, 0.86], [390, 520, 1.08], [760, 500, 1.3]], bu = G.reduce((k, g) => k + doux((t - g[2] - 0.4) / 0.16), 0);
	return (
		<>
			<div style={{position: 'absolute', inset: 0, transformOrigin: '540px 760px', transform: `scale(${1 + 0.045 * bu}, ${1 + 0.035 * bu})`}}><Icone e="🧽" y={760} taille={330} t0={-0.3} /></div>
			<DessinQuotidien>{G.map(([x, y, a], i) => { const u = (t - a) / 0.5; if (u < -0.4 || u > 1) return null; const k = Math.max(0, u) ** 2; return <g key={i} transform={`translate(${x + (540 - x) * k} ${y + (760 - y) * k}) scale(${pose((u + 0.4) / 0.4) * (1 - 0.45 * k)}) rotate(${Math.atan2(x - 540, 760 - y) * 57.3})`}><path d={goutte(46)} fill="#5cc4f5" /><circle cx={-15} cy={12} r={11} fill="#dff5ff" /></g>; })}</DessinQuotidien>
		</>
	);
};

// le mécanisme, sur sa ligne de temps : chaque étape commence sur le mot de la voix
const Mecanisme: React.FC = () => {
	const t = useT(), serre = entreA(t, 2.75, 0.9), plisse = entreA(t, 4.0, 0.9), z = 1 + 0.13 * pose((t - 2.6) / 0.6) - 0.08 * pose((t - 3.95) / 0.6);
	return (
		<DessinQuotidien>
			<Lueur x={540} y={760} r={560} couleur="#66c8ff" force={0.6} />
			{Array.from({length: 11}).map((_, i) => { const u = ((t + hasard(i) * 2.4) / 2.4) % 1; return <circle key={i} cx={70 + 940 * hasard(i + 5)} cy={1250 - 800 * u} r={8 + 16 * hasard(i + 2)} fill="none" stroke="#bfe9ff" strokeWidth={5} opacity={0.6 * Math.sin(Math.PI * u)} />; })}
			<g transform={`translate(420 760) scale(${z}) translate(-420 -760)`}>
				<Doigt x={520} y={745} s={1.12} serre={serre} plisse={plisse} signal={(t - 1.45) / 0.95} />
				{/* l'eau arrive sur la pulpe : six gouttes qui filent et s'écrasent */}
				{[[330, 560], [300, 700], [330, 860], [400, 500], [310, 780], [310, 630]].map(([x, y], i) => { const u = (t - 0.1 - i * 0.17) / 0.4, v = u - 1, r = 420 * (1 - file(borne(u))), a = -2.6 + i * 0.13; return u < 0 || v > 0.8 ? null : v < 0 ? <g key={i} transform={`translate(${x + r * Math.cos(a)} ${y + r * Math.sin(a)}) rotate(${a * 57.3 + 90})`}><path d={goutte(26)} fill="#5cc4f5" transform="rotate(180)" /></g> : <circle key={i} cx={x} cy={y} r={16 + 60 * pose(v / 0.6)} fill="none" stroke="#9fe0ff" strokeWidth={11 * (1 - v / 0.8)} />; })}
			</g>
			{/* le message monte au cerveau, l'ordre redescend : on voit la cause avant l'effet */}
			{t > 1.35 && <g fill="none" strokeLinecap="round"><path d="M 562 1070 C 670 1160 880 1130 892 968" stroke="#7a5a00" strokeWidth={17} pathLength={1} strokeDasharray={`${pose((t - 1.35) / 0.5)} 1`} /><path d="M 562 1070 C 670 1160 880 1130 892 968" stroke={t < 2.55 ? '#ffd23f' : '#ff6b6b'} strokeWidth={9} strokeDasharray="22 20" strokeDashoffset={(t < 2.55 ? -1 : 1) * t * 190} opacity={borne((t - 1.6) / 0.3)} /></g>}
		</DessinQuotidien>
	);
};

// la preuve : deux doigts dans l'eau, un seul a encore son nerf
const DeuxDoigts: React.FC = () => {
	const t = useT(), f = entreA(t, 1.1, 1.1);
	return (
		<DessinQuotidien>
			<Lueur x={300} y={800} r={420} couleur="#66c8ff" force={0.5} /><Lueur x={780} y={800} r={420} couleur="#ffd23f" force={0.4} />
			<Doigt x={330} y={690} s={0.98} r={-6} serre={f} plisse={f} signal={(t - 0.4) / 0.8} />
			<Arrive de="droite" a={0.1} x={800} y={760}><Doigt x={815} y={690} s={0.98} r={-6} coupe signal={(t - 0.4) / 0.8} /></Arrive>
		</DessinQuotidien>
	);
};

// les deux tuiles : un pneu qui chasse l'eau, un doigt fripé qui tient un galet mouillé (dessinés dans un carré de -100 à 100)
const Pneu: React.FC = () => {
	const t = useT();
	return (
		<g strokeLinecap="round">
			<g transform={`translate(8 -6) rotate(${t * 210})`}><circle r={78} fill="#1d1e26" /><circle r={78} fill="none" stroke="#4a4d5c" strokeWidth={13} strokeDasharray="15 10.7" /><circle r={48} fill="#cfd5e2" /><circle r={37} fill="#767d92" />{[0, 1, 2, 3, 4].map((i) => <path key={i} d="M 0 0 L 0 -42" stroke="#eef1f8" strokeWidth={13} transform={`rotate(${i * 72})`} />)}<circle r={12} fill="#30323e" /></g>
			<path d={`M -110 82 q 27 ${8 * Math.sin(t * 9)} 55 0 t 55 0 t 55 0 t 55 0`} fill="none" stroke="#5cc4f5" strokeWidth={14} />
			{[0, 1, 2, 3, 4, 5].map((i) => { const u = (t * 2.1 + i / 6) % 1; return <circle key={i} cx={-40 - 74 * u} cy={70 - (70 + 24 * hasard(i)) * u + 74 * u * u} r={9 * (1 - 0.6 * u)} fill="#bfe9ff" opacity={1 - u * u} />; })}
		</g>
	);
};
const DoigtMouille: React.FC = () => {
	const t = useT(), app = 5 * Math.sin(t * 3.2);
	return (
		<g strokeLinecap="round">
			<ellipse cx={0} cy={66} rx={98} ry={36} fill="#6f7891" /><ellipse cx={-6} cy={56} rx={88} ry={28} fill="#98a2bb" />
			<ellipse cx={0} cy={50} rx={64 + app} ry={13} fill="#5cc4f5" opacity={0.85} />
			<g transform={`translate(0 ${app - 4})`}><path d="M -40 -130 L -40 4 A 40 42 0 0 0 40 4 L 40 -130 Z" fill={PEAU} stroke={OMBRE} strokeWidth={5} /><g transform="translate(0 44) rotate(180)"><Rides l={84} fripe={1} /></g></g>
			{[0, 1, 2, 3, 4, 5].map((i) => { const u = (t * 1.5 + i / 6) % 1, c = i % 2 ? 1 : -1; return <circle key={i} cx={c * (44 + 62 * u)} cy={42 - 60 * u + 74 * u * u} r={8 * (1 - 0.5 * u)} fill="#bfe9ff" opacity={1 - u * u} />; })}
		</g>
	);
};

export const PLANS: [number, number, React.FC][] = [
	// l'accroche : on est dans le bain dès l'image 0, la main fripée en grand ; la loupe va voir le bout du doigt
	[0, 3, () => (
		<P debut={0}>
			<Rubrique texte="Tout le monde l’a vu" t0={-0.3} />
			<Tete x={262} y={990} s={1.05} humeur="surpris" regard={1} />
			<DessinQuotidien><Lueur x={740} y={820} r={420} force={0.55} /><Main x={745} y={975} s={1.08} /><Bain y={1185} /></DessinQuotidien>
			<LoupeQuotidien x={282} y={640} r={165} t0={1.4} vers={[700, 580]}><rect x={-170} y={-170} width={340} height={340} fill={PEAU} /><g transform="translate(0 -96) scale(3.1)"><Rides l={96} fripe={1} /></g></LoupeQuotidien>
		</P>
	)],
	// ce qu'on croit… et la croix
	[3, 6.5, () => (
		<P debut={3}>
			<Rubrique texte="Ce qu’on croit" ton="alerte" />
			<Eponge />
			<GrosMot texte="La peau boit l’eau ?" y={1075} taille={92} couleur="#ffffff" t0={0.5} />
			<Coche ok={false} x={800} y={600} taille={250} t0={2} />
		</P>
	)],
	// la vraie raison, étape par étape : le cœur de la vidéo, un vrai doigt ouvert en deux
	[6.5, 12, () => (
		<P debut={6.5}>
			<Rubrique texte="La vraie raison" ton="vif" />
			<Mecanisme />
			<Icone e="🧠" x={890} y={850} taille={200} t0={1.35} effet="pulse" />
			<Etapes y={1165} etapes={[[0.2, 'L’eau touche ta peau'], [1.4, 'Le nerf prévient'], [2.6, 'Les vaisseaux se serrent'], [3.9, 'La peau se plisse']]} />
		</P>
	)],
	// le détail fou : la preuve, côte à côte
	[12, 16, () => (
		<P debut={12}>
			<Rubrique texte="Le détail fou" ton="alerte" />
			<DeuxDoigts />
			<Rubrique texte="Nerf intact" ton="ok" y={1185} t0={0.3} taille={46} x={290} />
			<Rubrique texte="Nerf coupé" ton="clair" y={1185} t0={1.3} taille={46} x={775} />
		</P>
	)],
	// pourquoi ça existe : l'idée des chercheurs, avec ses mots justes
	[16, 20.5, () => (
		<P debut={16}>
			<Rubrique texte="À quoi ça sert ?" ton="vif" />
			<Tuiles y={490} items={[[0, <Pneu />, 'Comme un pneu de pluie'], [1.5, <DoigtMouille />, 'Mieux tenir le mouillé']]} />
			<GrosMot texte="Une piste sérieuse" y={1010} taille={84} couleur="#ffffff" t0={2.8} />
		</P>
	)],
	// tout le mécanisme en une image, dans l'ordre
	[20.5, 24, () => (
		<P debut={20.5}>
			<Rubrique texte="Donc" ton="ok" />
			<Chaine y={500} etapes={[[0, '🧠', 'Ton cerveau décide'], [1, '🩸', 'Les vaisseaux se serrent'], [1.8, '🖐️', 'La peau se plisse']]} />
		</P>
	)],
	// la fin : on revient dans le bain du début, la question passe au spectateur
	[24, 27, () => (
		<P debut={24}>
			<DessinQuotidien><Main x={745} y={945} s={1.02} /></DessinQuotidien>
			<FinQuotidien question="Tu le savais ?" tete={{x: 275, y: 930, regard: 0}} />
			<DessinQuotidien><Bain y={1120} /></DessinQuotidien>
		</P>
	)],
];
