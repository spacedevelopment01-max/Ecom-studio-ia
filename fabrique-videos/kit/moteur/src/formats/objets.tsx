// Les objets qui parlent (style `objets`) : un objet du quotidien raconte SA vie, à la première personne, avec humour et des
// faits vrais. Le format lui donne un visage vivant (yeux qui clignent et regardent, sourcils, bouche calée sur la voix),
// des humeurs, des mouvements (rebond, penche, tremble, saute), un décor où il vit, et de quoi illustrer les faits
// (souvenir sépia, pancarte, grand chiffre, tampon, émoji, étiquette). Les temps sont ceux du plan (0 = début du plan).
// Zones (1080 × 1920) : titre 190-340 ; scène 340-1400 (l'objet est posé sur le sol du décor, y = 1330) ; sous-titres 1410-1510.
import React, {useId} from 'react';
import {AbsoluteFill, Easing} from 'remotion';
import {BALOO, BRICOLAGE, INSTRUMENT, CALADEA, useTA, useTempsVideo, usePolicesA, val, Anime, etat, Suite, ressortA, entreA, boucheA, hasard, insec, SousTitresA} from './trait';
import {estAnnee} from './base';
import {pousse} from '../mouvement';
import {Eclat, Particules, Reflet as Passe, borne, pose, secousse, siClair, useArrivee, useTempsFilm} from '../vie';

export type HumeurObjet = 'neutre' | 'content' | 'rire' | 'choc' | 'fatigue' | 'vexe' | 'colere' | 'malicieux';
export type MouvementObjet = 'repos' | 'rebond' | 'penche' | 'tremble' | 'saute' | 'fier' | 'danse';
export type DecorObjet = 'cuisine' | 'salle_de_bain' | 'chambre' | 'salon' | 'placard' | 'pluie' | 'bureau' | 'studio';
export const SOL_OBJET = 1330;
const ENCRE = '#2a1d1a';

// ---------------------------------------------------------------------------------------------------------------------
// Le visage : il se pose sur n'importe quel objet (coordonnées de l'objet, origine au centre des deux yeux).
// ---------------------------------------------------------------------------------------------------------------------
type ParamsHumeur = {front: number; sourcil: [number, number]; paupiere: number; sourire: number; largeur: number; o: number; joues: number; pupille: number; regardY: number};
const HUMEURS: Record<HumeurObjet, ParamsHumeur> = {
	neutre: {front: -82, sourcil: [0, 0], paupiere: 0.12, sourire: 0.3, largeur: 70, o: 0, joues: 0.25, pupille: 1, regardY: 0},
	content: {front: -86, sourcil: [4, 4], paupiere: 0.05, sourire: 0.85, largeur: 92, o: 0, joues: 0.6, pupille: 1.05, regardY: 0},
	rire: {front: -90, sourcil: [6, 6], paupiere: 0, sourire: 1, largeur: 112, o: 0, joues: 0.95, pupille: 1, regardY: 0},
	choc: {front: -108, sourcil: [10, 10], paupiere: 0, sourire: 0, largeur: 56, o: 1, joues: 0.1, pupille: 0.62, regardY: 0},
	fatigue: {front: -78, sourcil: [14, 14], paupiere: 0.55, sourire: -0.15, largeur: 60, o: 0, joues: 0.1, pupille: 0.95, regardY: 0.35},
	vexe: {front: -74, sourcil: [-14, -14], paupiere: 0.32, sourire: -0.55, largeur: 66, o: 0, joues: 0.15, pupille: 0.9, regardY: 0},
	colere: {front: -68, sourcil: [-24, -24], paupiere: 0.22, sourire: -0.85, largeur: 88, o: 0, joues: 0.5, pupille: 0.85, regardY: 0},
	malicieux: {front: -84, sourcil: [-12, 14], paupiere: 0.3, sourire: 0.65, largeur: 84, o: 0, joues: 0.4, pupille: 1, regardY: 0},
};
const mel = (a: number, b: number, k: number) => a + (b - a) * k;
const melH = (a: ParamsHumeur, b: ParamsHumeur, k: number): ParamsHumeur => ({
	front: mel(a.front, b.front, k), sourcil: [mel(a.sourcil[0], b.sourcil[0], k), mel(a.sourcil[1], b.sourcil[1], k)], paupiere: mel(a.paupiere, b.paupiere, k),
	sourire: mel(a.sourire, b.sourire, k), largeur: mel(a.largeur, b.largeur, k), o: mel(a.o, b.o, k), joues: mel(a.joues, b.joues, k), pupille: mel(a.pupille, b.pupille, k), regardY: mel(a.regardY, b.regardY, k),
});

/** Le visage seul. `bouche` = ouverture 0 à 1 (la voix), `yeux` = 1 ouverts, 0 fermés (clignement), `regard` = -1 (à gauche) à 1. */
export const VisageObjet: React.FC<{h: ParamsHumeur; rire?: boolean; bouche: number; yeux: number; regard: number; ecart?: number; paupiere?: string; joue?: string; id: string}> = ({h, rire, bouche, yeux, regard, ecart = 62, paupiere = '#d9d4cc', joue = '#ff7b7b', id}) => {
	const ferme = Math.max(h.paupiere, 1 - yeux);
	const oeil = (cote: -1 | 1) => {
		const cx = cote * ecart;
		if (rire) return <path d={`M ${cx - 34} 8 Q ${cx} -34 ${cx + 34} 8`} fill="none" stroke={ENCRE} strokeWidth={11} strokeLinecap="round" />;
		const px = cx + regard * 15, py = h.regardY * 16 + 4;
		return (
			<g>
				<clipPath id={`${id}o${cote}`}><ellipse cx={cx} cy={0} rx={40} ry={48} /></clipPath>
				<ellipse cx={cx} cy={0} rx={40} ry={48} fill="#fff" />
				<g clipPath={`url(#${id}o${cote})`}>
					<circle cx={px} cy={py} r={19 * h.pupille} fill={ENCRE} />
					<circle cx={px + 7} cy={py - 8} r={6.5 * h.pupille} fill="#fff" />
					<rect x={cx - 44} y={-52} width={88} height={100 * ferme + 0.5} fill={paupiere} />
					{ferme > 0.04 && <path d={`M ${cx - 42} ${-50 + 100 * ferme} H ${cx + 42}`} stroke={ENCRE} strokeWidth={7} />}
				</g>
				<ellipse cx={cx} cy={0} rx={40} ry={48} fill="none" stroke={ENCRE} strokeWidth={7} />
			</g>
		);
	};
	const sourcil = (cote: -1 | 1) => {
		const leve = h.sourcil[cote < 0 ? 0 : 1], cx = cote * ecart;
		const yInt = h.front - leve, yExt = h.front + leve * 0.35;
		return <path d={`M ${cx + cote * 34} ${yExt} Q ${cx} ${(yInt + yExt) / 2 - 10} ${cx - cote * 30} ${yInt}`} fill="none" stroke={ENCRE} strokeWidth={13} strokeLinecap="round" />;
	};
	// la bouche : une forme sombre dont le bas descend quand la voix parle ; en « choc », un O
	const W = h.largeur / 2, s = h.sourire, ouv = Math.max(bouche, h.o * 0.55);
	const by = 92;
	let bouchePath: React.ReactNode;
	if (h.o > 0.5) {
		const ry = 26 + 26 * bouche, rx = 24 + 6 * bouche;
		bouchePath = <g><ellipse cx={0} cy={by + 6} rx={rx} ry={ry} fill="#5a1d1d" stroke={ENCRE} strokeWidth={7} /><ellipse cx={0} cy={by + 6 + ry * 0.45} rx={rx * 0.6} ry={ry * 0.35} fill="#ff8a8a" /></g>;
	} else if (ouv < 0.06) {
		bouchePath = <path d={`M ${-W} ${by - s * 12} Q 0 ${by + s * 22} ${W} ${by - s * 12}`} fill="none" stroke={ENCRE} strokeWidth={9} strokeLinecap="round" />;
	} else {
		const H = 18 + 62 * ouv, haut = `M ${-W} ${by - s * 12} Q 0 ${by + s * 18} ${W} ${by - s * 12}`;
		const forme = `${haut} Q ${W * 0.55} ${by + s * 10 + H} 0 ${by + s * 10 + H} Q ${-W * 0.55} ${by + s * 10 + H} ${-W} ${by - s * 12} Z`;
		bouchePath = <g>
			<clipPath id={`${id}b`}><path d={forme} /></clipPath>
			<path d={forme} fill="#5a1d1d" />
			<g clipPath={`url(#${id}b)`}>
				<ellipse cx={0} cy={by + s * 10 + H + 6} rx={W * 0.62} ry={H * 0.42} fill="#ff8a8a" />
				{ouv > 0.3 && <rect x={-W} y={by - s * 12 - 30} width={W * 2} height={30 + s * 10 + 13} fill="#fff" />}
			</g>
			<path d={forme} fill="none" stroke={ENCRE} strokeWidth={7} strokeLinejoin="round" />
		</g>;
	}
	return (
		<g>
			{h.joues > 0.02 && [-1, 1].map((c) => <ellipse key={c} cx={c * (ecart + 26)} cy={62} rx={30} ry={17} fill={joue} opacity={h.joues * 0.55} />)}
			{oeil(-1)}{oeil(1)}
			{sourcil(-1)}{sourcil(1)}
			{bouchePath}
		</g>
	);
};

// ---------------------------------------------------------------------------------------------------------------------
// Les objets : chacun est dessiné avec son origine au sol, sous son centre (y négatif = vers le haut).
// ---------------------------------------------------------------------------------------------------------------------
export type DessinObjet = {
	/** hauteur à peu près (pour cadrer et pour l'ombre) */
	hauteur: number;
	/** largeur de l'ombre au sol */
	largeur: number;
	/** où se pose le visage : centre entre les deux yeux, taille (1 = yeux de 80 px), écart des yeux */
	visage: {x: number; y: number; taille: number; ecart?: number};
	/** couleur des paupières (la couleur de l'objet autour des yeux) et des joues */
	paupiere: string;
	joue?: string;
	/** le dessin, derrière le visage. `action` = 0 à 1 (ce que l'objet fait : tartines qui sautent, ampoule allumée…) */
	dessin: (o: {t: number; action: number; variante?: string; id: string}) => React.ReactNode;
	/** ce qui passe devant le visage (rare) */
	devant?: (o: {t: number; action: number; variante?: string; id: string}) => React.ReactNode;
};

const Reflet: React.FC<{d: string; o?: number}> = ({d, o = 0.5}) => <path d={d} fill="#fff" opacity={o} />;

const tartine = (x: number, y: number, brule: boolean, k: string) => (
	<g key={k} transform={`translate(${x} ${y})`}>
		<path d="M -62 0 V -150 Q -78 -150 -78 -178 Q -78 -222 -30 -222 Q -14 -236 0 -236 Q 14 -236 30 -222 Q 78 -222 78 -178 Q 78 -150 62 -150 V 0 Z" fill={brule ? '#3b2312' : '#c9823e'} stroke={ENCRE} strokeWidth={7} strokeLinejoin="round" />
		<path d="M -48 -6 V -150 Q -62 -152 -62 -176 Q -62 -208 -26 -208 Q -12 -220 0 -220 Q 12 -220 26 -208 Q 62 -208 62 -176 Q 62 -152 48 -150 V -6 Z" fill={brule ? '#5b3a1f' : '#f4cf86'} />
		{!brule && [[-20, -170], [18, -140], [-8, -110], [26, -186]].map(([a, b], i) => <circle key={i} cx={a} cy={b} r={4} fill="#d9a35a" />)}
		{brule && [[-24, -175], [14, -130], [-6, -95]].map(([a, b], i) => <circle key={i} cx={a} cy={b} r={12} fill="#22140a" opacity={0.6} />)}
	</g>
);

export const OBJETS: Record<string, DessinObjet> = {
	// le grille-pain chromé : action 0 = il grille (manette en bas), 1 = les tartines ont sauté ; variante 'brule'
	grille_pain: {hauteur: 400, largeur: 520, paupiere: '#cdd5dd', visage: {x: 0, y: -196, taille: 1.08, ecart: 70},
		dessin: ({action, variante, id}) => {
			const brule = variante === 'brule', saut = action * 165;
			return <g>
				<defs>
					<linearGradient id={`${id}gp`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f6f9fb" /><stop offset=".5" stopColor="#c8d1da" /><stop offset="1" stopColor="#8c97a4" /></linearGradient>
					<linearGradient id={`${id}gh`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".7" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
				</defs>
				{tartine(-98, -205 - saut, brule, 'a')}{tartine(98, -205 - saut * 0.92, brule, 'b')}
				<rect x={-238} y={-352} width={476} height={346} rx={78} fill={`url(#${id}gp)`} stroke={ENCRE} strokeWidth={8} />
				<rect x={-210} y={-346} width={420} height={38} rx={19} fill="#eef2f5" />
				<rect x={-172} y={-338} width={148} height={20} rx={10} fill="#262a31" /><rect x={24} y={-338} width={148} height={20} rx={10} fill="#262a31" />
				<rect x={-178} y={-300} width={44} height={260} rx={22} fill={`url(#${id}gh)`} opacity={0.9} />
				<rect x={-238} y={-62} width={476} height={56} rx={28} fill="#7d8896" opacity={0.55} />
				<rect x={232} y={-280} width={20} height={200} rx={10} fill="#3a3f48" />
				<rect x={238} y={-110 - action * 150} width={64} height={34} rx={14} fill="#262a31" stroke={ENCRE} strokeWidth={5} />
				<circle cx={-176} cy={-96} r={24} fill="#262a31" /><path d={`M -176 -96 L ${-176 + 14 * Math.cos(-0.8)} ${-96 + 14 * Math.sin(-0.8)}`} stroke="#fff" strokeWidth={6} strokeLinecap="round" />
				<rect x={-200} y={-12} width={60} height={16} rx={6} fill="#262a31" /><rect x={140} y={-12} width={60} height={16} rx={6} fill="#262a31" />
				{action < 0.2 && <rect x={-172} y={-328} width={344} height={8} rx={4} fill="#ff7a2a" opacity={0.65 - action * 3} />}
			</g>;
		}},
	// la chaussette à rayures (le pied vers la droite) ; variante 'trou' : un trou au bout
	chaussette: {hauteur: 540, largeur: 460, paupiere: '#f6f1e6', visage: {x: 0, y: -335, taille: 0.92, ecart: 54},
		dessin: ({variante, id}) => {
			const forme = 'M -112 -530 H 112 V -205 Q 114 -142 178 -130 L 300 -112 Q 372 -100 368 -42 Q 364 0 302 0 L -36 0 Q -112 0 -112 -82 Z';
			return <g>
				<defs><clipPath id={`${id}cs`}><path d={forme} /></clipPath>
					<linearGradient id={`${id}co`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity=".25" /><stop offset=".6" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".18" /></linearGradient></defs>
				<path d={forme} fill="#f6f1e6" />
				<g clipPath={`url(#${id}cs)`}>
					{[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={-130} y={-470 + i * 44} width={260} height={22} fill={i % 2 ? '#2bb3a3' : '#e8432e'} />)}
					<rect x={-130} y={-530} width={260} height={62} fill="#e8432e" />
					{Array.from({length: 13}).map((_, i) => <rect key={i} x={-108 + i * 17} y={-526} width={6} height={54} fill="#b92f20" opacity={0.6} />)}
					<circle cx={-110} cy={-10} r={92} fill="#e8432e" />
					<circle cx={350} cy={-46} r={88} fill="#e8432e" />
					<rect x={-130} y={-560} width={560} height={600} fill={`url(#${id}co)`} />
				</g>
				{variante === 'trou' && <g><ellipse cx={330} cy={-54} rx={22} ry={16} fill="#3a2a22" /><path d="M 312 -66 l -8 -6 M 350 -66 l 8 -7 M 330 -72 v -9" stroke="#e8432e" strokeWidth={4} strokeLinecap="round" /></g>}
				<path d={forme} fill="none" stroke={ENCRE} strokeWidth={8} strokeLinejoin="round" />
			</g>;
		}},
	// la brosse à dents : un manche turquoise, une touffe qui ondule ; action = mousse de dentifrice
	brosse_a_dents: {hauteur: 820, largeur: 200, paupiere: '#5fd0de', visage: {x: 0, y: -360, taille: 0.72, ecart: 42},
		dessin: ({t, action, id}) => <g>
			<defs><linearGradient id={`${id}bm`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#7fe0ec" /><stop offset=".55" stopColor="#3cc6d8" /><stop offset="1" stopColor="#1f8aa8" /></linearGradient></defs>
			<path d="M -64 -10 Q -72 -300 -66 -420 Q -50 -560 -30 -610 L -30 -700 Q -30 -716 -14 -716 H 14 Q 30 -716 30 -700 L 30 -610 Q 50 -560 66 -420 Q 72 -300 64 -10 Q 60 6 40 6 H -40 Q -60 6 -64 -10 Z" fill={`url(#${id}bm)`} stroke={ENCRE} strokeWidth={8} strokeLinejoin="round" />
			<rect x={-50} y={-200} width={100} height={150} rx={40} fill="#fff" opacity={0.85} />{[0, 1, 2].map((i) => <rect key={i} x={-34} y={-178 + i * 40} width={68} height={14} rx={7} fill="#9fe6ee" />)}
			<rect x={-40} y={-650} width={14} height={560} rx={7} fill="#fff" opacity={0.35} />
			<path d={`M -46 -706 L -54 -800 Q -52 -826 -24 -824 L 24 -824 Q 52 -826 54 -800 L 46 -706 Z`} fill="#fdfdfd" stroke={ENCRE} strokeWidth={7} strokeLinejoin="round" />
			{Array.from({length: 6}).map((_, i) => { const x = -38 + i * 15.2, w = Math.sin(t * 3 + i) * 3; return <path key={i} d={`M ${x} -716 L ${x + w} -812`} stroke={i % 2 ? '#7ad3ff' : '#cfeaf6'} strokeWidth={6} strokeLinecap="round" />; })}
			{action > 0.02 && <g opacity={action}>{[[-30, -810, 30], [6, -828, 36], [36, -806, 26], [-8, -790, 24]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y + Math.sin(t * 2 + i) * 4} r={r} fill="#fff" stroke="#bfe8f5" strokeWidth={4} />)}</g>}
		</g>},
	// l'ampoule : action = allumée (elle brille et chauffe)
	ampoule: {hauteur: 640, largeur: 300, paupiere: '#e6f2fb', visage: {x: 0, y: -428, taille: 1.08, ecart: 70},
		dessin: ({t, action, id}) => <g>
			<defs>
				<radialGradient id={`${id}ah`}><stop offset="0" stopColor="#fff3a0" stopOpacity=".95" /><stop offset=".45" stopColor="#ffd94a" stopOpacity=".45" /><stop offset="1" stopColor="#ffd94a" stopOpacity="0" /></radialGradient>
				<radialGradient id={`${id}av`} cx=".35" cy=".3" r=".8"><stop offset="0" stopColor={action > 0.5 ? '#fffbe0' : '#ffffff'} /><stop offset="1" stopColor={action > 0.5 ? '#ffe07a' : '#cfe6f6'} /></radialGradient>
			</defs>
			{action > 0.02 && <g opacity={action}><circle cx={0} cy={-420} r={420 + 14 * Math.sin(t * 6)} fill={`url(#${id}ah)`} />{Array.from({length: 12}).map((_, i) => { const a = i / 12 * Math.PI * 2 + t * 0.3; return <path key={i} d={`M ${Math.cos(a) * 270} ${-420 + Math.sin(a) * 270} L ${Math.cos(a) * 330} ${-420 + Math.sin(a) * 330}`} stroke="#ffd23f" strokeWidth={12} strokeLinecap="round" />; })}</g>}
			<path d="M -82 -175 Q -84 -240 -140 -300 Q -224 -380 -212 -470 Q -196 -640 0 -650 Q 196 -640 212 -470 Q 224 -380 140 -300 Q 84 -240 82 -175 Z" fill={`url(#${id}av)`} stroke={ENCRE} strokeWidth={8} strokeLinejoin="round" />
			<Reflet d="M -150 -470 Q -150 -580 -60 -606 Q -120 -560 -126 -460 Z" o={0.8} />
			<path d="M -40 -190 L -40 -250 M 40 -190 L 40 -250" stroke="#8a7f70" strokeWidth={6} />
			<path d="M -40 -250 L -28 -270 L -14 -250 L 0 -270 L 14 -250 L 28 -270 L 40 -250" fill="none" stroke={action > 0.5 ? '#ff9a1f' : '#8a7f70'} strokeWidth={action > 0.5 ? 9 : 6} strokeLinejoin="round" />
			{[0, 1, 2, 3].map((i) => <rect key={i} x={-90 + (i % 2) * 4} y={-178 + i * 36} width={180 - (i % 2) * 8} height={30} rx={14} fill={i % 2 ? '#a9b2bc' : '#d3d9df'} stroke={ENCRE} strokeWidth={6} />)}
			<path d="M -44 -34 Q 0 6 44 -34 Z" fill="#262a31" stroke={ENCRE} strokeWidth={6} />
		</g>},
	// le réveil rouge à cloches : action = il sonne (cloches qui tremblent, ondes)
	reveil: {hauteur: 620, largeur: 440, paupiere: '#fff8ec', visage: {x: 0, y: -312, taille: 1, ecart: 64},
		dessin: ({t, action, id}) => {
			const tr = action * Math.sin(t * 70) * 9;
			return <g>
				<defs><radialGradient id={`${id}rv`} cx=".35" cy=".3" r=".85"><stop offset="0" stopColor="#ff8a7a" /><stop offset=".55" stopColor="#ef3b2f" /><stop offset="1" stopColor="#b52219" /></radialGradient></defs>
				<path d="M -120 -90 L -170 0 M 120 -90 L 170 0" stroke={ENCRE} strokeWidth={22} strokeLinecap="round" />
				{[-1, 1].map((c) => <g key={c} transform={`rotate(${c * 32 + tr * c} ${c * 150} -470)`}><path d={`M ${c * 150 - 92} -470 Q ${c * 150 - 92} -575 ${c * 150} -575 Q ${c * 150 + 92} -575 ${c * 150 + 92} -470 Z`} fill="#ffcf4a" stroke={ENCRE} strokeWidth={8} /><rect x={c * 150 - 100} y={-478} width={200} height={20} rx={10} fill="#e0a92a" stroke={ENCRE} strokeWidth={6} /></g>)}
				<rect x={-10} y={-590} width={20} height={70} fill="#8a7f70" /><rect x={-60} y={-604 + tr} width={120} height={22} rx={11} fill="#ffcf4a" stroke={ENCRE} strokeWidth={6} />
				<circle cx={0} cy={-300} r={238} fill={`url(#${id}rv)`} stroke={ENCRE} strokeWidth={9} />
				<circle cx={0} cy={-300} r={192} fill="#fff8ec" stroke={ENCRE} strokeWidth={7} />
				{Array.from({length: 12}).map((_, i) => { const a = i / 12 * Math.PI * 2; const l = i % 3 === 0 ? 26 : 14; return <path key={i} d={`M ${Math.sin(a) * 176} ${-300 - Math.cos(a) * 176} L ${Math.sin(a) * (176 - l)} ${-300 - Math.cos(a) * (176 - l)}`} stroke={ENCRE} strokeWidth={i % 3 === 0 ? 9 : 5} strokeLinecap="round" />; })}
				<Reflet d="M -180 -380 Q -160 -500 -60 -528 Q -150 -470 -162 -372 Z" o={0.45} />
				{action > 0.05 && <g opacity={action} stroke="#ffcf4a" strokeWidth={10} strokeLinecap="round" fill="none">{[-1, 1].map((c) => [0, 1].map((j) => <path key={c + '' + j} d={`M ${c * (290 + j * 50)} ${-560 + j * 10} q ${c * 26} 40 0 80`} opacity={0.5 + 0.5 * Math.abs(Math.sin(t * 9 + j))} />))}</g>}
			</g>;
		}},
	// le parapluie : action 0 = ouvert, 1 = fermé ; variante 'retourne' : le vent l'a retourné
	parapluie: {hauteur: 760, largeur: 640, paupiere: '#ffcf4a', visage: {x: 0, y: -520, taille: 0.92, ecart: 60},
		dessin: ({action, variante, id}) => {
			const o = 1 - 0.72 * action, R = 330 * o, top = -700, bas = -460, inv = variante === 'retourne';
			const bord = Array.from({length: 6}).map((_, i) => { const x0 = -R + (i * 2 * R) / 6, x1 = -R + ((i + 1) * 2 * R) / 6; return `Q ${(x0 + x1) / 2} ${bas - (inv ? -46 : 46)} ${x1} ${bas}`; }).join(' ');
			const haut = inv ? top + 150 : top;
			const contour = `M ${-R} ${bas} ${bord} Q ${R} ${haut} 0 ${haut} Q ${-R} ${haut} ${-R} ${bas} Z`;
			return <g>
				<defs><clipPath id={`${id}pp`}><path d={contour} /></clipPath>
					<linearGradient id={`${id}pl`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".3" /><stop offset="1" stopColor="#000" stopOpacity=".15" /></linearGradient></defs>
				<path d={`M 0 ${haut - 40} V -90 Q 0 0 70 0 Q 128 0 128 -62`} fill="none" stroke="#6b4a2a" strokeWidth={22} strokeLinecap="round" />
				<path d={contour} fill="#ffcf4a" />
				<g clipPath={`url(#${id}pp)`}>{[1, 3, 5].map((i) => { const x0 = -R + (i * 2 * R) / 6, x1 = -R + ((i + 1) * 2 * R) / 6; return <path key={i} d={`M 0 ${haut} L ${x0 - 10} ${bas + 60} L ${x1 + 10} ${bas + 60} Z`} fill="#2f6fdd" />; })}</g>
				<path d={contour} fill={`url(#${id}pl)`} stroke={ENCRE} strokeWidth={8} strokeLinejoin="round" />
				{[1, 2, 3, 4, 5].map((i) => <path key={i} d={`M 0 ${haut + 4} Q ${(-R + (i * 2 * R) / 6) * 0.6} ${haut + 60} ${-R + (i * 2 * R) / 6} ${bas}`} fill="none" stroke={ENCRE} strokeWidth={5} opacity={0.6} />)}
				<circle cx={0} cy={haut - 44} r={14} fill="#6b4a2a" stroke={ENCRE} strokeWidth={5} />
			</g>;
		}},
	// la tasse : action = la vapeur
	tasse: {hauteur: 460, largeur: 420, paupiere: '#f0855a', visage: {x: -14, y: -214, taille: 1, ecart: 62},
		dessin: ({t, action, id}) => <g>
			<defs><linearGradient id={`${id}tc`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ffa57a" /><stop offset=".55" stopColor="#ec7246" /><stop offset="1" stopColor="#c2512b" /></linearGradient></defs>
			{action > 0.02 && <g opacity={action * 0.8} fill="none" stroke="#fff" strokeWidth={16} strokeLinecap="round">{[-70, 0, 70].map((x, i) => <path key={i} d={`M ${x} -420 q ${30 * Math.sin(t * 2 + i)} -50 0 -100 q ${-30 * Math.sin(t * 2 + i)} -50 0 -100`} opacity={0.4 + 0.3 * Math.sin(t * 3 + i * 2)} />)}</g>}
			<path d="M 168 -320 Q 300 -320 300 -200 Q 300 -90 160 -96" fill="none" stroke={ENCRE} strokeWidth={50} strokeLinecap="round" /><path d="M 168 -320 Q 300 -320 300 -200 Q 300 -90 160 -96" fill="none" stroke="#ec7246" strokeWidth={34} strokeLinecap="round" />
			<path d="M -178 -400 L -160 -40 Q -156 0 -110 0 H 110 Q 156 0 160 -40 L 178 -400 Z" fill={`url(#${id}tc)`} stroke={ENCRE} strokeWidth={8} strokeLinejoin="round" />
			<ellipse cx={0} cy={-400} rx={178} ry={36} fill="#fbe2d2" stroke={ENCRE} strokeWidth={8} /><ellipse cx={0} cy={-396} rx={150} ry={24} fill="#5a3218" />
			<rect x={-150} y={-90} width={300} height={22} rx={11} fill="#fff" opacity={0.55} />
			<path d="M -140 -360 L -126 -120" stroke="#fff" strokeWidth={16} strokeLinecap="round" opacity={0.35} />
		</g>},
};

// ---------------------------------------------------------------------------------------------------------------------
// Les décors : le sol (plan de travail, table de nuit, tapis…) est à y = SOL_OBJET.
// ---------------------------------------------------------------------------------------------------------------------
export const DecorObjets: React.FC<{decor: DecorObjet; t: number; couleur?: string; sol?: number}> = ({decor, t, couleur = '#5b3cc4', sol = SOL_OBJET}) => {
	const id = useId().replace(/:/g, '');
	const comptoir = (dessus: string, bord: string, face: string, poignee: string) => <g>
		<rect x={0} y={sol} width={1080} height={1920 - sol} fill={face} />
		<rect x={-10} y={sol - 6} width={1100} height={58} rx={10} fill={dessus} /><rect x={-10} y={sol + 40} width={1100} height={12} fill={bord} />
		{[0, 1, 2].map((i) => <g key={i}><rect x={30 + i * 350} y={sol + 92} width={320} height={460} rx={18} fill="#000" opacity={0.1} /><rect x={62 + i * 350} y={sol + 150} width={256} height={380} rx={12} fill="none" stroke="#fff" strokeOpacity=".14" strokeWidth={6} /><rect x={150 + i * 350} y={sol + 112} width={80} height={14} rx={7} fill={poignee} /></g>)}
		<rect x={0} y={sol + 52} width={1080} height={40} fill="#000" opacity={0.12} />
	</g>;
	const vignette = <><radialGradient id={`${id}vg`} cx=".5" cy=".45" r=".75"><stop offset=".55" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".38" /></radialGradient><rect width={1080} height={1920} fill={`url(#${id}vg)`} /></>;
	const halo = (c: string, o = 0.55) => <><radialGradient id={`${id}ha`} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor={c} stopOpacity={o} /><stop offset="1" stopColor={c} stopOpacity="0" /></radialGradient><ellipse cx={540} cy={sol - 330} rx={560} ry={520} fill={`url(#${id}ha)`} /></>;
	let fond: React.ReactNode;
	switch (decor) {
		case 'salle_de_bain': fond = <g>
			<rect width={1080} height={1920} fill="#d7eef4" />
			{Array.from({length: 24}).map((_, r) => Array.from({length: 9}).map((_, c) => <rect key={r + '-' + c} x={c * 124 + 4} y={r * 84 + 4} width={116} height={76} rx={10} fill={(r + c) % 7 === 0 ? '#bfe3ec' : '#e8f6fa'} />))}
			<ellipse cx={270} cy={620} rx={200} ry={260} fill="#f3f7f8" stroke="#9fb6be" strokeWidth={14} /><ellipse cx={270} cy={620} rx={176} ry={236} fill="#c6e4ee" /><path d={`M 170 520 L 260 430 M 190 600 L 330 460`} stroke="#fff" strokeWidth={18} strokeLinecap="round" opacity={0.7} />
			<rect x={860} y={330} width={30} height={420} rx={15} fill="#c8a37a" /><path d="M 820 380 H 1080 V 780 Q 950 820 820 780 Z" fill="#ff8fa3" /><path d="M 820 420 H 1080" stroke="#fff" strokeWidth={12} opacity={0.6} />
			{halo('#ffffff', 0.6)}
			{comptoir('#f4f4f2', '#cfd6d9', '#eaeef0', '#9fb6be')}
			{vignette}</g>; break;
		case 'chambre': fond = <g>
			<linearGradient id={`${id}cn`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1b2350" /><stop offset="1" stopColor="#3a2f6e" /></linearGradient>
			<rect width={1080} height={1920} fill={`url(#${id}cn)`} />
			<rect x={600} y={330} width={380} height={500} rx={20} fill="#0f1535" stroke="#6a5a9a" strokeWidth={16} /><circle cx={860} cy={460} r={60} fill="#fff6c8" /><circle cx={884} cy={444} r={56} fill="#0f1535" />
			{Array.from({length: 16}).map((_, i) => <circle key={i} cx={620 + hasard(i) * 340} cy={350 + hasard(i + 7) * 460} r={2 + hasard(i + 3) * 4} fill="#fff" opacity={0.3 + 0.6 * Math.abs(Math.sin(t * 1.7 + i))} />)}
			<path d="M 600 580 H 980 M 790 330 V 830" stroke="#6a5a9a" strokeWidth={12} />
			<ellipse cx={170} cy={sol - 420} rx={320} ry={300} fill="#ffcf7a" opacity={0.18 + 0.02 * Math.sin(t * 3)} />
			<path d="M 100 520 L 240 520 L 280 640 L 60 640 Z" fill="#ffcf7a" stroke="#6b4a2a" strokeWidth={8} /><rect x={160} y={640} width={20} height={sol - 640} fill="#6b4a2a" />
			{comptoir('#8a5a3a', '#6b4429', '#5a3a26', '#d8b36a')}
			{vignette}</g>; break;
		case 'salon': fond = <g>
			<rect width={1080} height={1920} fill="#f1dcc4" />{Array.from({length: 14}).map((_, i) => <rect key={i} x={i * 80} y={0} width={36} height={sol} fill="#ebd2b6" />)}
			<rect x={90} y={380} width={300} height={220} rx={10} fill="#7fb5d8" stroke="#8a5a3a" strokeWidth={18} /><path d="M 100 590 L 200 470 L 260 530 L 320 450 L 380 590 Z" fill="#4f8a4a" /><circle cx={320} cy={440} r={28} fill="#ffe27a" />
			<rect x={700} y={440} width={240} height={300} rx={10} fill="#e8a05a" stroke="#8a5a3a" strokeWidth={18} /><circle cx={820} cy={590} r={70} fill="#c4512b" />
			<path d={`M 980 ${sol} Q 940 ${sol - 260} 1000 ${sol - 420} M 1000 ${sol - 300} Q 1060 ${sol - 380} 1080 ${sol - 360} M 990 ${sol - 220} Q 920 ${sol - 300} 900 ${sol - 290}`} stroke="#3f7a3a" strokeWidth={26} strokeLinecap="round" fill="none" />
			{halo('#fff3d6', 0.7)}
			{comptoir('#b07a4a', '#8a5a33', '#7a4f2e', '#e8c07a')}
			{vignette}</g>; break;
		case 'placard': fond = <g>
			<linearGradient id={`${id}pl`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a1c14" /><stop offset="1" stopColor="#4a3020" /></linearGradient>
			<rect width={1080} height={1920} fill={`url(#${id}pl)`} />{Array.from({length: 9}).map((_, i) => <rect key={i} x={i * 124} y={0} width={4} height={1920} fill="#000" opacity={0.25} />)}
			<path d="M 540 0 V 300" stroke="#111" strokeWidth={6} /><circle cx={540} cy={330} r={34} fill="#fff3b0" /><path d={`M 540 330 L ${540 - 520} ${sol} H ${540 + 520} Z`} fill="#fff3b0" opacity={0.12 + 0.02 * Math.sin(t * 9)} />
			{halo('#fff3b0', 0.35)}
			<rect x={0} y={sol} width={1080} height={1920 - sol} fill="#3a2618" /><rect x={0} y={sol - 6} width={1080} height={30} fill="#5a3c26" />
			{vignette}</g>; break;
		case 'pluie': fond = <g>
			<linearGradient id={`${id}pr`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a4a66" /><stop offset="1" stopColor="#6f86a6" /></linearGradient>
			<rect width={1080} height={1920} fill={`url(#${id}pr)`} />
			{[[0, 520, 220], [220, 420, 180], [420, 600, 240], [680, 380, 200], [880, 520, 200]].map(([x, y, w], i) => <g key={i}><rect x={x} y={y} width={w} height={sol - y} fill="#2c3850" />{Array.from({length: 6}).map((_, j) => <rect key={j} x={(x as number) + 24 + (j % 2) * 80} y={(y as number) + 40 + Math.floor(j / 2) * 110} width={50} height={70} fill={hasard(i * 9 + j) > 0.45 ? '#ffd77a' : '#41506c'} opacity={0.9} />)}</g>)}
			<rect x={0} y={sol} width={1080} height={1920 - sol} fill="#2a3346" />{[0, 1, 2].map((i) => <ellipse key={i} cx={200 + i * 340} cy={sol + 120 + i * 40} rx={90 + 30 * ((t * 1.3 + i * 0.4) % 1)} ry={16 + 6 * ((t * 1.3 + i * 0.4) % 1)} fill="none" stroke="#9fb6d6" strokeWidth={4} opacity={1 - ((t * 1.3 + i * 0.4) % 1)} />)}
			{Array.from({length: 70}).map((_, i) => { const x = hasard(i) * 1180 - 50, v = 1500 + hasard(i + 3) * 600, y = ((hasard(i + 9) * 1920 + t * v) % 1920); return <path key={i} d={`M ${x} ${y} l -14 60`} stroke="#cfe0f6" strokeWidth={4} opacity={0.55} />; })}
			{vignette}</g>; break;
		case 'bureau': fond = <g>
			<rect width={1080} height={1920} fill="#e3e8ef" />
			<rect x={640} y={330} width={360} height={440} rx={14} fill="#a8d8ff" stroke="#5d6675" strokeWidth={14} />{[[680, 150], [750, 230], [820, 180], [890, 270], [950, 130]].map(([x, h], i) => <rect key={i} x={x} y={770 - h} width={52} height={h} fill="#7d8aa6" />)}
			<rect x={80} y={420} width={420} height={60} rx={8} fill="#b07a4a" />{['#e8432e', '#2f6fdd', '#2bb3a3', '#ffcf4a', '#8a5ad8'].map((c, i) => <rect key={i} x={110 + i * 70} y={300 + (i % 2) * 20} width={52} height={120 - (i % 2) * 20} rx={6} fill={c} />)}
			{halo('#ffffff', 0.6)}
			{comptoir('#d9dde3', '#aab2bd', '#c6ccd5', '#7d8896')}
			{vignette}</g>; break;
		case 'studio': fond = <g>
			<radialGradient id={`${id}st`} cx=".5" cy=".42" r=".8"><stop offset="0" stopColor={couleur} stopOpacity=".55" /><stop offset="1" stopColor="#0d0b1a" /></radialGradient>
			<rect width={1080} height={1920} fill="#0d0b1a" /><rect width={1080} height={1920} fill={`url(#${id}st)`} />
			{Array.from({length: 26}).map((_, i) => <circle key={i} cx={hasard(i) * 1080} cy={hasard(i + 40) * 1300} r={3 + hasard(i + 5) * 6} fill="#fff" opacity={0.08 + 0.18 * Math.abs(Math.sin(t * 1.4 + i))} />)}
			<ellipse cx={540} cy={sol + 30} rx={520} ry={90} fill={couleur} opacity={0.45} /><ellipse cx={540} cy={sol + 20} rx={340} ry={50} fill="#fff" opacity={0.12} />
			</g>; break;
		default: fond = <g>
			<rect width={1080} height={1920} fill="#f6efe2" />
			{Array.from({length: 20}).map((_, r) => Array.from({length: 7}).map((_, c) => <rect key={r + '-' + c} x={c * 160 + (r % 2) * 80 - 76} y={r * 72 + 4} width={152} height={64} rx={8} fill="#fffaf2" stroke="#e6dccb" strokeWidth={3} />))}
			<rect x={600} y={300} width={400} height={470} rx={16} fill="#bfe6ff" stroke="#c9a37a" strokeWidth={22} /><path d="M 800 300 V 770 M 600 535 H 1000" stroke="#c9a37a" strokeWidth={14} />
			<path d={`M 600 300 L 160 ${sol} L 640 ${sol} L 1000 300 Z`} fill="#fff6d6" opacity={0.28} />
			<rect x={60} y={500} width={360} height={18} rx={8} fill="#a8743f" />{[['#e86f4a', 110], ['#5ad1a0', 210], ['#ffd23f', 310]].map(([c, x], i) => <g key={i}><rect x={(x as number) - 34} y={410} width={68} height={90} rx={16} fill={c as string} stroke="#6b4a2a" strokeWidth={5} /><rect x={(x as number) - 22} y={392} width={44} height={22} rx={6} fill="#6b4a2a" /></g>)}
			{[[180, 0], [250, 1], [320, 2]].map(([x, k]) => <g key={k}><path d={`M ${x} 700 V 780`} stroke="#6b4a2a" strokeWidth={6} /><circle cx={x} cy={800 + Math.sin(t * 1.5 + k) * 3} r={24} fill="#9aa6b2" stroke="#6b4a2a" strokeWidth={5} /></g>)}<rect x={140} y={690} width={220} height={14} rx={7} fill="#6b4a2a" />
			{halo('#fff7e0', 0.65)}
			{comptoir('#d59a62', '#a8743f', '#3f6e60', '#e8d2a8')}
			{vignette}</g>;
	}
	return <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>{fond}</svg>;
};

// ---------------------------------------------------------------------------------------------------------------------
// L'objet vivant : le dessin, le visage, l'ombre et le mouvement.
// ---------------------------------------------------------------------------------------------------------------------
const lisse = (f: (t: number) => number, t: number) => (f(t) + f(t - 1 / 30) * 0.6 + f(t - 2 / 30) * 0.3) / 1.9;

/**
 * Un objet qui vit. `objet` = un id de OBJETS ou un dessin à toi (type DessinObjet). `x`, `sol` = où il est posé ; `taille` =
 * son échelle ; `humeur`, `mouvement` : une valeur ou des clés [[temps, valeur], …] ; `regard` = -1 à 1 (ou des clés) ;
 * `action` = 0 à 1 (ou des clés) ; `parle` = la bouche suit la voix ; `entree` = il arrive en sautant au début du plan.
 */
export const ObjetVivant: React.FC<{objet: string | DessinObjet; x?: number; sol?: number; taille?: Anime; humeur?: Suite<HumeurObjet>; mouvement?: Suite<MouvementObjet>; regard?: Anime; action?: Anime; variante?: string; parle?: boolean; entree?: boolean; ombre?: boolean}> = ({objet, x = 540, sol = SOL_OBJET, taille = 1, humeur = 'neutre', mouvement = 'repos', regard, action = 0, variante, parle = true, entree = false, ombre = true}) => {
	const t = useTA(), tv = useTempsVideo();
	const id = 'ob' + useId().replace(/:/g, '');
	const O = typeof objet === 'string' ? (OBJETS[objet] || OBJETS.grille_pain) : objet;
	const [h1, h0, dh] = etat<HumeurObjet>(humeur, t, 'neutre');
	const kh = entreA(t, dh, dh + 0.22, 0, 1, Easing.inOut(Easing.cubic));
	const H = melH(HUMEURS[h0] || HUMEURS.neutre, HUMEURS[h1] || HUMEURS.neutre, kh);
	const [m1, , dm] = etat<MouvementObjet>(mouvement, t, 'repos');
	const bouche = parle ? Math.min(1, lisse(boucheA, tv) * 0.95) : 0;
	const per = 2.9 + hasard(Math.floor(tv / 4.1)) * 1.9, ph = (tv + 1.4) % per;   // jamais un clignement à la première image
	const yeux = ph < 0.06 ? 0.2 : ph < 0.12 ? 0 : ph < 0.18 ? 0.5 : 1;
	const rg = val(regard, t, Math.sin(tv * 0.41) * 0.18 + (hasard(Math.floor(tv * 0.7)) - 0.5) * 0.25, 0.25);
	const ac = val(action, t, 0, 0.35), s = val(taille, t, 1, 0.5);
	// le corps : respiration, rebond de la parole, et le mouvement demandé
	let dx = 0, dy = 0, rot = 0, sx = 1, sy = 1 + 0.012 * Math.sin(tv * 2.3);
	sy += 0.045 * bouche; sx -= 0.024 * bouche; rot += 1.5 * Math.sin(tv * 2.1) + 1.6 * bouche * Math.sin(tv * 5.3);
	// 3.34 : quand son humeur change, il se ramasse puis se redresse d'un coup, comme un personnage de dessin animé
	const uh = t - dh; if (dh > 0.05 && uh >= 0 && uh < 0.42) { const c = uh < 0.12 ? -Math.sin((uh / 0.12) * Math.PI) * 0.11 : Math.sin(((uh - 0.12) / 0.3) * Math.PI) * 0.09; sy *= 1 + c; sx *= 1 - c * 0.7; dy -= c > 0 ? c * 260 : 0; }
	const u = t - dm;
	if (m1 === 'rebond') { const p = Math.abs(Math.sin(u * 5.2)); dy = -p * 46; const c = 1 - p; sy *= 1 - 0.09 * c * c; sx *= 1 + 0.07 * c * c; }
	if (m1 === 'penche') rot = 7 * Math.sin(u * 1.7);
	if (m1 === 'tremble') { dx = (hasard(Math.floor(tv * 30)) - 0.5) * 16; rot = (hasard(Math.floor(tv * 30) + 5) - 0.5) * 4; }
	if (m1 === 'danse') { rot = 9 * Math.sin(u * 4.4); dy = -Math.abs(Math.sin(u * 4.4)) * 26; }
	if (m1 === 'fier') { const k = entreA(u, 0, 0.35); rot = -4 * k; sx *= 1 + 0.04 * k; sy *= 1 + 0.06 * k; }
	if (m1 === 'saute') {
		const d = 0.62, p = Math.min(1, Math.max(0, u / d));
		if (u < d) { dy = -Math.sin(p * Math.PI) * 190; rot = Math.sin(p * Math.PI * 2) * 8; }
		const ecrase = u < 0.08 ? u / 0.08 : u > d && u < d + 0.18 ? 1 - (u - d) / 0.18 : 0;
		sy *= 1 - 0.14 * ecrase; sx *= 1 + 0.1 * ecrase;
	}
	if (entree) { const k = ressortA(t, 0, 170, 11); dy += (1 - k) * -600; }
	const v = O.visage;
	return (
		<svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
			{ombre && <ellipse cx={x + dx} cy={sol + 6} rx={(O.largeur / 2) * s * (1 + dy / 900)} ry={26 * s * (1 + dy / 900)} fill="#000" opacity={0.22 * (1 + dy / 700)} />}
			<g transform={`translate(${x + dx} ${sol + dy}) rotate(${rot}) scale(${s * sx} ${s * sy})`}>
				{O.dessin({t: tv, action: ac, variante, id})}
				<g transform={`translate(${v.x} ${v.y}) scale(${v.taille})`}>
					<VisageObjet h={H} rire={h1 === 'rire' && kh > 0.5} bouche={bouche} yeux={yeux} regard={rg} ecart={v.ecart} paupiere={O.paupiere} joue={O.joue} id={id} />
				</g>
				{O.devant && O.devant({t: tv, action: ac, variante, id})}
			</g>
		</svg>
	);
};

// ---------------------------------------------------------------------------------------------------------------------
// Le plan
// ---------------------------------------------------------------------------------------------------------------------
const TitreObjet: React.FC<{texte: string; accent?: string}> = ({texte, accent}) => {
	const parts = accent && texte.includes(accent) ? texte.split(accent) : [texte];
	return (
		<div style={{position: 'absolute', left: 40, right: 40, top: 180, textAlign: 'center'}}>{/* 3.17 (audit) : sous les onglets de l'application */}
			<span style={{display: 'inline-block', padding: '16px 34px 20px', background: '#fff', border: `7px solid ${ENCRE}`, borderRadius: 34, boxShadow: '0 12px 0 rgba(42,29,26,.28)', position: 'relative', transform: `rotate(${(0.7 * Math.sin(useTA() * 1.5)).toFixed(3)}deg)`, fontFamily: BRICOLAGE, fontWeight: 800, fontSize: texte.length > 34 ? 60 : 72, lineHeight: 1.02, letterSpacing: -2, color: ENCRE, whiteSpace: 'pre-line'}}>
				{parts.length > 1 ? <>{insec(parts[0])}<span style={{color: '#e8432e'}}>{insec(accent!)}</span>{insec(parts[1])}</> : insec(texte)}
			</span>
		</div>
	);
};

/**
 * Un plan des objets qui parlent : le décor, l'objet vivant, ce qui illustre (les enfants : SouvenirObjet, PancarteObjet, ChiffreObjet,
 * TamponObjet, EmojisObjet, EtiquetteObjet… en coordonnées de l'écran 1080 × 1920), le titre et les sous-titres. `cadrage` = 1 (plan
 * large) à 1.8 (gros plan sur son visage), ou des clés. `x` = où se tient l'objet (540 au milieu ; 300 ou 780 pour laisser de
 * la place à une illustration). `derriere` = ce qui passe derrière l'objet.
 */
export const PlanObjet: React.FC<{decor?: DecorObjet; couleur?: string; objet: string | DessinObjet; x?: number; taille?: Anime; humeur?: Suite<HumeurObjet>; mouvement?: Suite<MouvementObjet>; regard?: Anime; action?: Anime; variante?: string; parle?: boolean; entree?: boolean; cadrage?: Anime; titre?: string; accent?: string; sousTitres?: boolean; derriere?: React.ReactNode; children?: React.ReactNode}> = ({decor = 'cuisine', couleur, objet, x = 540, taille = 1, humeur, mouvement, regard, action, variante, parle = true, entree, cadrage, titre, accent, sousTitres = true, derriere, children}) => {
	usePolicesA();
	const t = useTA();
	const O = typeof objet === 'string' ? (OBJETS[objet] || OBJETS.grille_pain) : objet;
	const s0 = val(taille, 0, 1);
	const fy = SOL_OBJET + (O.visage.y) * s0;
	// 3.34 : la caméra tombe sur l'objet puis avance ; le décor, plus loin, bouge moins que lui (et se floute sur un gros plan) ; la
	// lumière se promène et la poussière flotte dedans
	const film = useTempsFilm(), arr = useArrivee(0.5), z = val(cadrage, t, 1, 0.5) * (1 + pousse(t, 0.022, 0.085)) * (1 + 0.13 * (1 - arr.k)), zd = 1.04 + (z - 1) * 0.62;
	const mx = Math.sin(film * 0.62) * 9 + (1 - arr.k) * 90 * arr.sens, my = Math.cos(film * 0.47) * 6, flou = borne((z - 1.3) / 0.35) * 5, vers = `${x + O.visage.x * s0}px ${fy}px`;
	return (
		<AbsoluteFill {...siClair(true)} style={{background: '#000', overflow: 'hidden'}}>
			<div style={{position: 'absolute', inset: 0, transform: `translate(${(mx * 0.45).toFixed(2)}px, ${(my * 0.45).toFixed(2)}px) scale(${zd.toFixed(5)})`, transformOrigin: vers, filter: flou > 0.4 ? `blur(${flou.toFixed(1)}px)` : undefined}}><DecorObjets decor={decor} t={t} couleur={couleur} /></div>
			<AbsoluteFill style={{background: `radial-gradient(760px 980px at ${(720 + 170 * Math.sin(film * 0.31)).toFixed(0)}px ${(520 + 60 * Math.cos(film * 0.23)).toFixed(0)}px, rgba(255,240,200,.3), rgba(255,240,200,0) 70%)`}} />
			<Particules type="poussiere" t={film} nombre={16} couleur="#fff3d0" force={0.7} />
			<div style={{position: 'absolute', inset: 0, transform: `translate(${mx.toFixed(2)}px, ${my.toFixed(2)}px) scale(${z.toFixed(5)})`, transformOrigin: vers}}>
				{derriere}
				<ObjetVivant objet={objet} x={x} taille={taille} humeur={humeur} mouvement={mouvement} regard={regard} action={action} variante={variante} parle={parle} entree={entree} />
			</div>
			<div style={{position: 'absolute', inset: 0}}>{children}</div>
			{titre && <TitreObjet texte={titre} accent={accent} />}
			{sousTitres && <SousTitresA y={1417} police={BRICOLAGE} poids={800} taille={66} couleur={ENCRE} actif="#e8432e" fond="rgba(255,255,255,.95)" />}
		</AbsoluteFill>
	);
};

// ---------------------------------------------------------------------------------------------------------------------
// Ce qui illustre les faits (coordonnées de l'écran)
// ---------------------------------------------------------------------------------------------------------------------
/** un souvenir : une photo sépia dessinée (enfants en SVG, 600 × 440) avec sa légende, qui arrive en tournant */
export const SouvenirObjet: React.FC<{x?: number; y?: number; largeur?: number; rot?: number; legende?: string; debut?: number; sepia?: boolean; children?: React.ReactNode}> = ({x = 540, y = 600, largeur = 640, rot = -4, legende, debut = 0.1, sepia = true, children}) => {
	const t = useTA(), k = ressortA(t, debut, 170, 13);
	if (t < debut - 0.02) return null;
	const h = largeur * 0.74 + 90;
	return (
		<div style={{position: 'absolute', left: x - largeur / 2, top: y - h / 2, width: largeur, height: h, background: '#fbf6ea', borderRadius: 10, boxShadow: '0 22px 40px rgba(0,0,0,.35)', transform: `translateY(${((1 - k) * -260).toFixed(1)}px) rotate(${(rot * k + (1 - k) * 18 + 1.6 * Math.sin((t - debut) * 1.9)).toFixed(3)}deg) scale(${(0.3 + 0.7 * k).toFixed(4)})`, opacity: Math.min(1, k * 1.6), padding: 22, boxSizing: 'border-box', transformOrigin: '50% 0'}}>
			<svg viewBox="0 0 600 440" width={largeur - 44} height={(largeur - 44) * 440 / 600} style={{display: 'block', borderRadius: 4, filter: sepia ? 'sepia(.55) saturate(1.1) contrast(1.02)' : undefined}}>
				<rect width={600} height={440} fill="#f3e2c0" /><g transform={`translate(300 220) scale(${(1 + pousse(t - debut, 0.045, 0.16)).toFixed(4)}) translate(-300 -220)`}>{children}</g>
				<rect width={600} height={440} fill="none" stroke="#000" strokeOpacity=".12" strokeWidth={10} />
			</svg>
			{legende && <div style={{position: 'absolute', left: 0, right: 0, bottom: 14, textAlign: 'center', fontFamily: CALADEA, fontStyle: 'italic', fontWeight: 700, fontSize: 46, color: '#4a3424'}}>{insec(legende)}</div>}
			<div style={{position: 'absolute', inset: 22, overflow: 'hidden', borderRadius: 4}}><Passe t={t - debut - 0.35} duree={0.7} force={0.55} /></div>
			<div style={{position: 'absolute', left: '50%', top: -18, width: 150, height: 40, marginLeft: -75, background: 'rgba(255,240,180,.75)', transform: 'rotate(-3deg)'}} />
		</div>
	);
};
/** une pancarte (un post-it géant) avec 1 à 3 lignes */
export const PancarteObjet: React.FC<{lignes: string[]; x?: number; y?: number; rot?: number; debut?: number; couleur?: string; accent?: number; taille?: number}> = ({lignes, x = 540, y = 560, rot = 3, debut = 0.1, couleur = '#ffe066', accent = -1, taille = 74}) => {
	const t = useTA(), k = ressortA(t, debut, 210, 12);
	if (t < debut - 0.02) return null;
	return (
		<div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) rotate(${(rot + 1.2 * Math.sin(t * 2.1)).toFixed(3)}deg) scale(${k.toFixed(4)})`, background: couleur, padding: '30px 44px 36px', boxShadow: '0 18px 30px rgba(0,0,0,.28)', borderRadius: 6, textAlign: 'center', minWidth: 360}}>
			{lignes.map((l, i) => { const kl = ressortA(t, debut + 0.1 + i * 0.16, 260, 13); return <div key={i} style={{fontFamily: BALOO, fontWeight: 800, fontSize: taille, lineHeight: 1.04, color: i === accent ? '#e8432e' : ENCRE, whiteSpace: 'nowrap', opacity: Math.min(1, kl * 2), transform: `scale(${(0.6 + 0.4 * kl).toFixed(4)})`}}>{insec(l)}</div>; })}
		</div>
	);
};
/** un grand nombre qui compte jusqu'à sa valeur (une date, une durée), avec sa légende */
export const ChiffreObjet: React.FC<{valeur: number; avant?: string; apres?: string; legende?: string; x?: number; y?: number; debut?: number; duree?: number; annee?: boolean; couleur?: string}> = ({valeur, avant = '', apres = '', legende, x = 540, y = 520, debut = 0.1, duree = 0.55, annee = estAnnee(valeur, avant, apres), couleur = '#ffcf3a'}) => {
	const t = useTA(), k = ressortA(t, debut, 200, 12);
	if (t < debut - 0.02) return null;
	const v = Math.round(valeur * entreA(t, debut, debut + duree, annee ? 0.9 : 0, 1, Easing.out(Easing.cubic))), fini = t - debut - duree, coup = fini > 0 && fini < 0.3 ? 0.14 * Math.sin((fini / 0.3) * Math.PI) : 0;
	return (
		<div style={{position: 'absolute', left: 0, right: 0, top: y, textAlign: 'center', transform: `translateX(${x - 540}px) rotate(${(-2 + 1.1 * Math.sin(t * 1.7)).toFixed(3)}deg) scale(${(k * (1 + coup)).toFixed(4)})`}}>
			<div style={{position: 'absolute', left: '50%', top: 100}}><Eclat t={fini} ici taille={0.9} couleurs={[couleur, '#ffffff', '#e8432e']} /></div>
			<div style={{fontFamily: BALOO, fontWeight: 800, fontSize: 210, lineHeight: 0.95, color: couleur, WebkitTextStroke: `14px ${ENCRE}`, paintOrder: 'stroke fill', textShadow: '0 14px 0 rgba(0,0,0,.25)'} as React.CSSProperties}>{avant}{annee ? String(v) : v.toLocaleString('fr-FR')}{apres}</div>
			{legende && <div style={{display: 'inline-block', position: 'relative', opacity: borne((t - debut - 0.3) / 0.15), transform: `translateY(${(30 * (1 - ressortA(t, debut + 0.3, 200, 14))).toFixed(1)}px)`, marginTop: 10, padding: '8px 26px', background: ENCRE, color: '#fff', borderRadius: 18, fontFamily: BRICOLAGE, fontWeight: 800, fontSize: 46}}>{insec(legende)}</div>}
		</div>
	);
};
/** un tampon qui s'écrase sur l'écran (« FAUX ! », « CANULAR », « 100 % VRAI ») */
export const TamponObjet: React.FC<{texte: string; x?: number; y?: number; rot?: number; debut?: number; couleur?: string}> = ({texte, x = 540, y = 640, rot = -12, debut = 0.2, couleur = '#e8432e'}) => {
	const t = useTA();
	if (t < debut - 0.02) return null;
	const k = entreA(t, debut, debut + 0.16, 0, 1, Easing.in(Easing.cubic));
	return (
		<div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) ${secousse(t - debut - 0.16, 0.9)} rotate(${rot}deg) scale(${(3.1 - 2.1 * k + (t > debut + 0.16 ? 0.07 * Math.sin(Math.min(1, (t - debut - 0.16) / 0.25) * Math.PI) : 0)).toFixed(4)})`, opacity: Math.min(1, k * 1.6), border: `12px solid ${couleur}`, borderRadius: 22, padding: '10px 36px', fontFamily: BALOO, fontWeight: 800, fontSize: 118, letterSpacing: 4, color: couleur, background: 'rgba(255,255,255,.82)', whiteSpace: 'nowrap', boxShadow: '0 10px 30px rgba(0,0,0,.25)'}}>{insec(texte)}</div>
	);
};
/** des émojis posés dans la scène (coordonnées de l'écran), qui arrivent l'un après l'autre et flottent */
export const EmojisObjet: React.FC<{liste: {e: string; x: number; y: number; taille?: number; t?: number; rot?: number}[]; debut?: number; ecart?: number}> = ({liste, debut = 0.1, ecart = 0.25}) => {
	const t = useTA();
	return <>{liste.map((m, i) => { const d = m.t ?? debut + i * ecart; if (t < d - 0.02) return null; const k = ressortA(t, d, 220, 11), ta = m.taille ?? 150;
		return <div key={i} style={{position: 'absolute', left: m.x - ta / 2, top: m.y - ta / 2 + Math.sin(t * 2 + i) * 8, width: ta, height: ta, fontSize: ta * 0.86, lineHeight: `${ta}px`, textAlign: 'center', transform: `scale(${k}) rotate(${(m.rot ?? 0) + Math.sin(t * 1.6 + i) * 5}deg)`, filter: 'drop-shadow(0 10px 12px rgba(0,0,0,.25))'}}>{m.e}</div>; })}</>;
};
/** une étiquette avec une flèche qui montre un endroit de l'écran (une partie de l'objet) */
export const EtiquetteObjet: React.FC<{texte: string; x: number; y: number; versX: number; versY: number; debut?: number}> = ({texte, x, y, versX, versY, debut = 0.2}) => {
	const t = useTA(), k = ressortA(t, debut, 200, 13), p = entreA(t, debut + 0.1, debut + 0.45);
	if (t < debut - 0.02) return null;
	return <>
		<svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}><path d={`M ${x} ${y} Q ${(x + versX) / 2} ${Math.min(y, versY) - 60} ${versX} ${versY}`} fill="none" stroke="#fff" strokeWidth={12} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} /><circle cx={versX} cy={versY} r={14 * p} fill="#fff" stroke={ENCRE} strokeWidth={5} /></svg>
		<div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${k})`, padding: '12px 28px', background: ENCRE, color: '#fff', borderRadius: 20, fontFamily: BRICOLAGE, fontWeight: 800, fontSize: 48, whiteSpace: 'nowrap'}}>{insec(texte)}</div>
	</>;
};

/** pour les souvenirs : quelques éléments dessinés prêts (en coordonnées du souvenir, 600 × 440) */
export const FeuObjet: React.FC<{x?: number; y?: number; s?: number}> = ({x = 300, y = 400, s = 1}) => {
	const t = useTA();
	return <g transform={`translate(${x} ${y}) scale(${s})`}>
		<path d="M -110 0 L 110 -30 M -110 -30 L 110 0" stroke="#6b3a1a" strokeWidth={26} strokeLinecap="round" />
		{[0, 1, 2].map((i) => { const w = Math.sin(t * 7 + i * 2) * 10; return <path key={i} d={`M ${-70 + i * 70} -20 Q ${-100 + i * 70 + w} -90 ${-70 + i * 70 + w * 1.5} ${-170 + i * 10} Q ${-30 + i * 70 + w} -90 ${-60 + i * 70 + 50} -20 Z`} fill={i === 1 ? '#ffb21f' : '#ff6a1f'} opacity={0.95} />; })}
		<path d="M -20 -20 Q -40 -70 0 -110 Q 30 -70 20 -20 Z" fill="#ffe27a" />
	</g>;
};
/** de la fumée qui monte (coordonnées de l'écran) : du pain qui brûle, une tasse trop chaude, une machine qui surchauffe */
export const FumeeObjet: React.FC<{x: number; y: number; largeur?: number; force?: number; debut?: number; couleur?: string}> = ({x, y, largeur = 260, force = 1, debut = 0, couleur = '#5b5560'}) => {
	const t = useTA();
	if (t < debut) return null;
	const k = entreA(t, debut, debut + 0.6);
	return <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
		{Array.from({length: 14}).map((_, i) => { const p = ((t - debut) * 0.55 + hasard(i)) % 1, dx = (hasard(i + 4) - 0.5) * largeur + Math.sin(t * 1.5 + i) * 30 * p;
			return <circle key={i} cx={x + dx} cy={y - p * 520 * force} r={(34 + p * 90) * force} fill={couleur} opacity={k * 0.55 * (1 - p) * Math.min(1, p * 6)} />; })}
	</svg>;
};
