// Exemple complet du style « fondhypnotique » : l'histoire en haut, une petite merveille mécanique en bas.
// Fabrication (dossier de la vidéo = D) :
//   1. texte.txt, puis la voix : outils/voix.py D --oui et outils/prepare.py D
//      (pour un essai sans rien payer : python3 outils/physique/voix_muette.py D)
//   2. python3 outils/physique/fond.py D --graine auto --compte <compte>    -> medias/fond.json, medias/fond.bin
//   3. ce fichier en plans.tsx (les temps des plans viennent de phrases.txt), config.json avec "sousTitres": "aucun"
//   4. python3 outils/rendu.py D
// La place du haut : le titre va de 185 à 255 (322 sur deux lignes), les sous-titres de 760 à 850 : ce qui compte tient entre 340 et 740.
// Ici, le haut est un dessin animé en pâte : <Haut> contient un <Plan>, avec les mêmes décors et les mêmes pièces que le style dessin. Tout est
// filmé à hauteur de chien : des gens, on ne voit que les jambes et les manteaux. Avec de vraies images, chaque plan devient
// <Haut><Media src="medias/….jpg" /></Haut>.
import React from 'react';
import minutage from './minutage.json';
import {FondHypnotique, Haut, SousTitresHaut} from '../formats';
import {Plan} from '../scene';
import {borne, doux, pose, rebond} from '../gestes';
import {DecorPate, PiecePate, VOIE_PATE, ton, type HeurePate} from '../decors-pate';

const DUREE = 26.6, N = (k: number) => Array.from({length: k}, (_, i) => i), al = (i: number) => { const x = Math.sin(i * 91.7 + 17.3) * 43758.5453; return x - Math.floor(x); }, n = (x: number) => x.toFixed(1);
/** la caméra à hauteur de chien : `x` au milieu, et le sol toujours juste au-dessus des sous-titres */
const vue = (z: number, x = 540) => ({z, x: 540 - x, y: 255 / z - 210});
/** de `a` à `b` entre les secondes `t0` et `t1` */
const va = (t: number, t0: number, t1: number, a: number, b: number) => a + (b - a) * doux((t - t0) / (t1 - t0));

/* ---------- le chien ---------- */
type ChienP = {x: number; y?: number; s?: number; t: number; miroir?: boolean; tete?: number; baisse?: number; oreilles?: number; queue?: number; gueule?: number; ravi?: number; triste?: number; age?: number; neige?: boolean; bronze?: boolean; photo?: boolean};
/** un akita assis, vu de trois quarts, tourné vers la droite (`miroir` : vers la gauche). `tete` : penchée, en degrés ; `baisse` : la tête descend (0 à 1) ;
 *  `oreilles` : 0 dressées, 1 couchées ; `queue` : la force avec laquelle elle bat ; `gueule` : 0 fermée, 1 ouverte ; `ravi`, `triste` : le regard (0 à 1) */
const Chien: React.FC<ChienP> = ({x, y = 1330, s = 0.84, t, miroir, tete = 0, baisse = 0, oreilles = 0, queue = 0, gueule = 0, ravi = 0, triste = 0, age = 0, neige, bronze: metal, photo}) => {
	const bronze = metal || photo;   // une photo imprimée n'a que des bruns, comme le bronze
	const poil = bronze ? '#8d6236' : age > 0.5 ? '#e8b987' : '#e8994a', creme = bronze ? '#a97a46' : '#fdebd0', loin = bronze ? '#74502b' : age > 0.5 ? '#d3a06c' : '#cf7f35', encre = bronze ? '#4d3319' : '#2a1a1f';
	const souffle = bronze ? 1 : 1 + 0.01 * Math.sin(t * 2.6), bat = queue * 15 * Math.sin(t * 13), clin = !bronze && Math.sin(t * 1.9 + 0.7) > 0.985 ? 0.12 : 1, o = oreilles * 44, halete = gueule > 0.5 ? 3 * Math.sin(t * 17) : 0;
	return (
		<g transform={`translate(${n(x)} ${n(y)}) scale(${miroir ? -s : s} ${s})`} data-matiere={metal ? 'vinyle' : undefined}>
			<g transform={`rotate(${n(bat)} -92 -84)`}><path d="M-92 -84C-196 -84 -238 -176 -184 -232C-144 -272 -84 -250 -90 -204C-94 -174 -132 -170 -144 -196" stroke={poil} strokeWidth={56} strokeLinecap="round" fill="none" /><path d="M-206 -150C-204 -190 -168 -222 -140 -216" stroke={creme} strokeWidth={20} strokeLinecap="round" fill="none" /></g>
			<path d="M92 -168V-26" stroke={loin} strokeWidth={50} strokeLinecap="round" /><ellipse cx={102} cy={-17} rx={36} ry={19} fill={creme} />
			<g transform={`scale(1 ${souffle.toFixed(4)})`}>
				<path d="M-8 -336C-96 -312 -146 -200 -142 -98C-140 -26 -104 0 -44 0H52C92 -4 110 -62 106 -154C102 -240 86 -312 44 -340Z" fill={poil} />
				<path d="M20 -322C-34 -270 -40 -190 -20 -136L-4 -148L10 -112L28 -140L46 -106L60 -138L80 -116C106 -176 100 -268 68 -322Z" fill={creme} />
			</g>
			<path d="M26 -160V-28" stroke={poil} strokeWidth={56} strokeLinecap="round" /><ellipse cx={36} cy={-17} rx={42} ry={21} fill={creme} /><path d="M30 -8V-20M48 -8V-20" stroke={loin} strokeWidth={5} strokeLinecap="round" data-argile="fin" />
			<ellipse cx={-70} cy={-80} rx={80} ry={76} fill={poil} /><ellipse cx={-28} cy={-17} rx={58} ry={20} fill={creme} />
			{!bronze && <><path d="M-54 -306Q14 -250 92 -304" stroke="#c8322f" strokeWidth={25} fill="none" strokeLinecap="round" /><circle cx={20} cy={-256} r={19} fill="#f2c14e" /></>}
			<g transform={`translate(0 ${n(baisse * 46)}) rotate(${n(tete)} 24 -320)`}>
				<g transform={`rotate(${n(-o)} -40 -448)`}><path d="M-86 -428L-74 -548Q-66 -568 -46 -554L20 -474Z" fill={poil} /><path d="M-64 -452L-58 -522L-14 -474Z" fill={bronze ? loin : '#f6b9a0'} /></g>
				<g transform={`rotate(${n(o * 0.9)} 98 -448)`}><path d="M48 -478L98 -556Q114 -570 122 -550L136 -432Z" fill={poil} /><path d="M78 -474L106 -526L114 -456Z" fill={bronze ? loin : '#f6b9a0'} /></g>
				<path d="M-94 -386C-96 -462 -36 -500 26 -500C92 -500 146 -462 144 -386C142 -322 94 -286 26 -286C-44 -286 -92 -322 -94 -386Z" fill={poil} />
				<path d="M-90 -356C-56 -384 -14 -372 14 -352C44 -372 92 -384 141 -358C134 -312 92 -284 28 -284C-40 -284 -82 -312 -90 -356Z" fill={creme} />
				{gueule > 0.5 && <><path d={`M22 -326Q58 -310 98 -326Q94 ${n(-268 + halete)} 60 ${n(-266 + halete)}Q26 ${n(-268 + halete)} 22 -326Z`} fill="#6f2430" /><ellipse cx={60} cy={-284 + halete} rx={19} ry={17} fill="#f0818a" /></>}
				<ellipse cx={58} cy={-344} rx={58} ry={gueule > 0.5 ? 34 : 42} fill={bronze ? creme : '#fff6e6'} />
				{gueule <= 0.5 && <path d={triste > 0.5 ? 'M62 -352V-338Q46 -330 30 -318M62 -338Q80 -330 94 -318' : 'M62 -352V-336Q42 -316 22 -330M62 -336Q82 -316 102 -332'} stroke={bronze ? loin : '#6b3b2c'} strokeWidth={7} strokeLinecap="round" fill="none" data-argile="fin" />}
				<ellipse cx={64} cy={-370} rx={22} ry={16} fill={encre} />
				{([[8, -1], [112, 1]] as [number, number][]).map(([ex, k]) => <g key={k}>
					<ellipse cx={ex} cy={-440} rx={18} ry={11} transform={`rotate(${n(k * (14 + 26 * triste))} ${ex} -440)`} fill={creme} />
					{ravi > 0.5 ? <path d={`M${ex - 16} -398Q${ex} -420 ${ex + 16} -398`} stroke={encre} strokeWidth={9} strokeLinecap="round" fill="none" data-argile="fin" />
						: <g transform={`translate(${ex} -402) scale(1 ${clin})`}><ellipse rx={14} ry={16} fill={encre} />{!bronze && <circle cx={-4} cy={-6} r={5.5} fill="#ffffff" data-argile="plat" />}{triste > 0.5 && <path d={k < 0 ? 'M-20 -2L20 -20V-30H-20Z' : 'M20 -2L-20 -20V-30H20Z'} fill={poil} data-argile="fin" />}</g>}
				</g>)}
				{neige && <path d="M-46 -486C-20 -524 74 -526 98 -484C70 -470 52 -486 26 -474C2 -486 -22 -468 -46 -486Z" fill="#ffffff" />}
			</g>
			{neige && <path d="M-142 -150C-150 -190 -120 -214 -96 -196C-84 -176 -112 -164 -118 -146C-126 -134 -138 -136 -142 -150Z" fill="#ffffff" />}
		</g>
	);
};

/* ---------- les gens, vus à hauteur de chien ---------- */
/** un pas qui marche : `pas` avance d'un tour tous les deux pas, `marche` 0 = debout, immobile */
const Passant: React.FC<{x: number; y?: number; s?: number; pas: number; marche?: number; manteau: string; jambes: string; robe?: boolean; miroir?: boolean; sac?: string}> = ({x, y = 1330, s = 1.42, pas, marche = 1, manteau, jambes, robe, miroir, sac}) => (
	<g transform={`translate(${n(x)} ${n(y - marche * 10 * Math.abs(Math.sin(pas * 6.283)))}) scale(${miroir ? -s : s} ${s})`}>
		{[0, 1].map((k) => { const a = marche * 25 * Math.sin((pas + k / 2) * 6.283); return <g key={k} transform={`translate(${k ? 24 : -24} -300) rotate(${n(a)})`}><path d="M0 0V262" stroke={jambes} strokeWidth={robe ? 26 : 50} strokeLinecap="round" /><path d="M-26 300V272Q-26 254 -6 254H12Q26 256 34 274L58 284Q66 300 52 300Z" fill="#2f2328" /></g>; })}
		<path d={robe ? 'M-76 -660H76L108 -180Q0 -152 -108 -180Z' : 'M-84 -660H84L96 -210Q0 -188 -96 -210Z'} fill={manteau} /><path d="M0 -650V-204" stroke="#1c1030" strokeOpacity={0.25} strokeWidth={6} />{[-560, -470, -380].map((q) => <circle key={q} cx={18} cy={q} r={9} fill="#f1d9a8" />)}
		{sac && <g transform={`translate(-116 -330) rotate(${n(marche * 8 * Math.sin(pas * 6.283))})`}><path d="M0 -250V6" stroke={manteau} strokeWidth={50} strokeLinecap="round" /><circle cy={20} r={27} fill="#f2c39d" /><path d="M-28 52Q0 14 28 52" stroke="#4a2c1c" strokeWidth={11} fill="none" /><rect x={-74} y={48} width={148} height={104} rx={16} fill={sac} /><rect x={-14} y={84} width={28} height={22} rx={6} fill="#f2c14e" /></g>}
	</g>
);
/** une plaque émaillée pendue à deux chaînes ; elle se balance quand le train passe */
const Plaque: React.FC<{x: number; y: number; l: number; texte: string; r?: number; taille?: number; fond?: string; encre?: string; chaines?: number}> = ({x, y, l, texte, r = 0, taille = 74, fond = '#fff6e2', encre = '#7a2320', chaines = 300}) => (
	<g transform={`translate(${n(x)} ${n(y)}) rotate(${n(r)} 0 ${-chaines})`}>{chaines > 0 && <path d={`M${-l * 0.36} -46V${-chaines}M${l * 0.36} -46V${-chaines}`} stroke="#5b524c" strokeWidth={9} />}
		<g data-bloc={18}><rect x={-l / 2} y={-62} width={l} height={124} rx={24} fill={encre} /><rect x={-l / 2 + 13} y={-49} width={l - 26} height={98} rx={15} fill={fond} data-argile="fin" /></g>
		<text x={0} y={taille * 0.36} textAnchor="middle" fontFamily="Lilita, Inter, sans-serif" fontSize={taille} fill={encre}>{texte}</text></g>
);

// 1. « Chaque soir, ce chien attendait le même train. »
const P1: React.FC = () => <Haut><Plan debut={0} fin={2.5} cam={(t) => vue(1.02 + 0.05 * t, 560)}>{(t) => <>
	<DecorPate nom="gare" heure="soir" t={t} />
	<Chien x={560} t={t} miroir tete={va(t, 1.1, 1.5, 0, 9)} queue={0.35 + va(t, 1.2, 1.8, 0, 0.5)} />
</>}</Plan></Haut>;

// 2. « Il s'appelait Hachiko, et son maître rentrait par la gare de Shibuya, à Tokyo. »
const P2: React.FC = () => <Haut><Plan debut={2.5} fin={6.75} cam={(t) => vue(va(t, 4.6, 6.6, 1.02, 1.14), va(t, 4.4, 5.4, 560, 520))}>{(t) => {
	const k = borne((t - 2.5) / 1.9), arrive = 2300 - 1700 * (1 - (1 - k) ** 2.4), la = va(t, 4.7, 5.55, 0, 1), marche = t < 5.52 ? 1 : 0, main = va(t, 5.5, 5.85, 0, 1), caresse = main * Math.sin((t - 5.5) * 7);
	return <>
		<DecorPate nom="gare" heure="soir" t={t}><PiecePate nom="train" x={arrive} y={VOIE_PATE} s={0.92} etat={t > 4.5 ? 'ouvert' : 'soir'} /></DecorPate>
		<g data-ton={ton('soir')}><path d="M752 1000V1300M948 1000V1300" stroke="#5b524c" strokeWidth={20} strokeLinecap="round" /><Plaque x={850} y={1000} l={330} texte="SHIBUYA" chaines={0} taille={70} /></g>
		{t > 4.72 && <Passant x={936 - 656 * la} y={1262 + 68 * la} s={1.24 + 0.2 * la} pas={la * 2} marche={marche} manteau="#4a5a78" jambes="#3b3f52" sac="#8a5632" miroir />}
		<Chien x={600} t={t} miroir tete={main > 0.5 ? 6 + 5 * caresse : va(t, 2.6, 3.2, 9, -4)} queue={t > 4.7 ? 1.25 : 0.7} gueule={t > 4.9 ? 1 : 0} ravi={main} />
		{main > 0 && <g transform={`translate(${n(330 + 150 * main + 26 * caresse)} ${n(700 + 214 * main - 6 * caresse)}) rotate(${n(8 * caresse)})`}><path d="M-190 -250Q-130 -80 -40 -20" stroke="#4a5a78" strokeWidth={74} strokeLinecap="round" fill="none" /><path d="M-36 -14Q24 0 82 26" stroke="#f2c39d" strokeWidth={48} strokeLinecap="round" fill="none" /><path d="M30 -22Q74 -14 102 8M22 34Q62 46 92 52" stroke="#f2c39d" strokeWidth={25} strokeLinecap="round" fill="none" /></g>}
		{t > 3.02 && t < 4.75 && <g transform={`translate(262 1010) scale(${(rebond((t - 3.02) / 0.45) * (1 - va(t, 4.55, 4.75, 0, 0.999))).toFixed(3)}) rotate(${n(-5 + 2 * Math.sin(t * 2.4))})`}><Plaque x={0} y={0} l={330} texte="Hachiko" chaines={0} fond="#ffd35a" encre="#5c2a16" /></g>}
	</>; }}</Plan></Haut>;

// 3. « Un jour de mai 1925, le maître n'est pas rentré. Il était mort au travail. »
const P3: React.FC = () => <Haut><Plan debut={6.75} fin={11.45} cam={(t) => vue(va(t, 8.8, 11.3, 1.02, 1.3), va(t, 8.8, 11.3, 560, 600))}>{(t) => {
	const part = va(t, 8.4, 10.6, 0, 1) ** 1.6, seul = va(t, 9.2, 10, 0, 1);
	return <>
		<DecorPate nom="gare" heure="nuit" t={t}><PiecePate nom="train" x={560 - 1900 * part} y={VOIE_PATE} s={0.92} etat="nuit" /></DecorPate>
		{t < 8.6 && [0, 1].map((i) => <Passant key={i} x={[300, 940][i] - (t - 6.75) * [330, 430][i]} y={1290} s={1.3} pas={(t - 6.75) * 1.1 + i * 0.3} manteau={['#6d4a5c', '#3f5a5a'][i]} jambes={['#e3c3a4', '#33384a'][i]} robe={!i} miroir />)}
		<Chien x={600} t={t} miroir tete={va(t, 7.4, 8, 0, -10) + va(t, 8.6, 9.2, 0, 14)} oreilles={seul} triste={seul} baisse={seul} />
		{t < 9 && <g transform={`translate(${n(890)} ${n(980 - 420 * (1 - pose((t - 7.05) / 0.5)))}) rotate(${n(3 + 3 * Math.sin(t * 2))})`}><g data-bloc={18}><rect x={-112} y={-128} width={224} height={250} rx={24} fill="#fff6e2" data-matiere="papier" /><path d="M-112 -62V-104Q-112 -128 -88 -128H88Q112 -128 112 -104V-62Z" fill="#c8322f" />{[-62, 62].map((k) => <rect key={k} x={k - 9} y={-150} width={18} height={44} rx={9} fill="#aab0ba" />)}</g>
			<text y={-76} textAnchor="middle" fontFamily="Lilita, Inter, sans-serif" fontSize={48} fill="#fff6e2">MAI</text><text y={62} textAnchor="middle" fontFamily="Lilita, Inter, sans-serif" fontSize={92} fill="#3a2320">1925</text></g>}
	</>; }}</Plan></Haut>;

// 4. « Le lendemain, Hachiko est revenu l'attendre. Et le jour d'après. Pendant presque dix ans, il est revenu, chaque soir, à la même heure. »
// Le chien ne bouge pas d'un pixel : autour de lui, le temps saute d'une saison à l'autre.
const SAISONS: [number, HeurePate, string][] = [[11.45, 'soir', ''], [13.55, 'pluie', ''], [15.1, 'neige', '1926'], [15.75, 'jour', '1927'], [16.3, 'soir', '1928'], [16.85, 'neige', '1930'], [17.4, 'jour', '1932'], [17.95, 'neige', '1934']];
const P4: React.FC = () => <Haut><Plan debut={11.45} fin={18.75} cam={(t) => vue(1.06 + 0.022 * (t - 11.45), 580)}>{(t) => {
	const i = SAISONS.reduce((a, q, k) => (t >= q[0] ? k : a), 0), [t0, heure, an] = SAISONS[i], u = t - t0;
	return <>
		<DecorPate nom="gare" heure={heure} t={t} />
		<Chien x={600} t={t} miroir age={i > 4 ? 1 : 0} tete={i === 0 ? va(t, 12.2, 12.8, 14, 0) : 3 * Math.sin(t * 1.3)} oreilles={i === 0 ? va(t, 12.2, 12.7, 1, 0) : heure === 'pluie' ? 0.5 : 0.1} triste={i === 0 && t < 12.4 ? 1 : heure === 'pluie' ? 1 : 0} neige={heure === 'neige'} queue={0.16} />
		{heure === 'soir' && i > 0 && N(9).map((k) => { const y = 560 + ((al(k) * 900 + t * 210) % 900); return <path key={k} d="M0 -22Q24 -4 0 24Q-24 -4 0 -22Z" fill={k % 2 ? '#d9622b' : '#eda93a'} transform={`translate(${n(60 + al(k + 9) * 980 + 40 * Math.sin(t * 2 + k))} ${n(y)}) rotate(${n(t * 90 + k * 50)})`} />; })}
		{an && <g transform={`translate(890 ${n(1000 + 10 * Math.exp(-u * 7) * Math.cos(u * 30))}) scale(${n(1 + 0.16 * Math.exp(-u * 9))})`}><Plaque x={0} y={0} l={280} texte={an} chaines={0} taille={92} fond="#fff6e2" encre="#7a2320" /></g>}
	</>; }}</Plan></Haut>;

// 5. « En 1932, un journal a raconté son histoire. Tout le Japon l'a connue. »
const Journal: React.FC<{x: number; y: number; r: number; s?: number; t: number; date?: boolean}> = ({x, y, r, s = 1, t, date}) => (
	<g transform={`translate(${n(x)} ${n(y)}) rotate(${n(r)}) scale(${n(s * 100) as unknown as number / 100})`} data-matiere="papier">
		<g data-bloc={12}><rect x={-260} y={-330} width={520} height={660} rx={8} fill="#f4ead4" /><rect x={-232} y={-300} width={464} height={78} rx={6} fill="#3a2f33" data-argile="fin" /><rect x={-232} y={-196} width={250} height={270} rx={6} fill="#d8c6a0" data-argile="fin" />{N(9).map((i) => <rect key={i} x={40} y={-192 + i * 31} width={i % 4 === 3 ? 120 : 192} height={13} rx={6} fill="#b5a68a" data-argile="plat" />)}{N(7).map((i) => <rect key={'b' + i} x={-232} y={104 + i * 31} width={i % 3 === 2 ? 300 : 464} height={13} rx={6} fill="#b5a68a" data-argile="plat" />)}</g>
		<g data-argile="plat"><Chien x={-112} y={66} s={0.44} t={0} photo /></g>{date && <text y={-242} textAnchor="middle" fontFamily="Lilita, Inter, sans-serif" fontSize={62} fill="#f4ead4">1932</text>}
	</g>
);
const P5: React.FC = () => <Haut><Plan debut={18.75} fin={23.15} cam={(t) => ({z: 1 + 0.03 * (t - 18.75) - va(t, 21.7, 22.2, 0, 0.13), x: 0, y: 0})}>{(t) => <>
	<rect x={-700} y={-200} width={2500} height={2900} fill="#7a4a30" data-matiere="bois" />{N(9).map((i) => <rect key={i} x={-700} y={520 + i * 150} width={2500} height={9} fill="#5a3421" data-argile="creux" />)}
	{([[150, 1010, -14, 21.8], [936, 1040, 12, 21.98], [170, 1440, 9, 22.16], [920, 1470, -10, 22.34]] as number[][]).map(([x, y, r, d], i) => { const k = borne((t - d) / 0.24); return k > 0 && <Journal key={i} x={x} y={y - 500 * (1 - k) ** 2} r={r + 16 * (1 - k)} s={0.78 + 0.3 * (1 - k)} t={t} date={i > 1} />; })}
	<Journal x={540} y={1204 - 420 * (1 - pose((t - 18.7) / 0.5))} r={-3 + 9 * (1 - pose((t - 18.7) / 0.6))} s={0.84} t={t} date />
</>}</Plan></Haut>;

// 6. « Aujourd'hui, sa statue attend toujours devant la gare. »
const P6: React.FC = () => <Haut><Plan debut={23.15} fin={DUREE} cam={(t) => vue(1.06 - 0.02 * (t - 23.15), 540)}>{(t) => <>
	<DecorPate nom="ville" heure="jour" t={t} c="#5b8f8a" />
	<Passant x={1500 - (t - 23.15) * 330} y={1290} s={1.1} pas={(t - 23.15) * 0.95} manteau="#e2574f" jambes="#e3c3a4" robe miroir />
	<g data-bloc={20}><rect x={318} y={1360} width={444} height={90} rx={16} fill="#9b948c" /><rect x={350} y={1210} width={380} height={170} rx={16} fill="#b3aca3" /><rect x={332} y={1186} width={416} height={40} rx={14} fill="#c6bfb5" /></g><rect x={396} y={1238} width={288} height={84} rx={12} fill="#c99a4b" />
	<text x={540} y={1298} textAnchor="middle" fontFamily="Lilita, Inter, sans-serif" fontSize={54} fill="#4d3319">HACHIKO</text>
	<Chien x={532} y={1188} s={0.55} t={t} bronze />
	<PiecePate nom="fleurs" x={262} y={1420} s={0.72} t={t} /><PiecePate nom="fleurs" x={820} y={1424} s={0.72} c="#ffffff" t={t} />
	{N(12).map((k) => <path key={k} d="M0 -13Q15 -2 0 14Q-15 -2 0 -13Z" fill={k % 3 ? '#ffc4d4' : '#fff0f4'} transform={`translate(${n(((al(k) * 1200 + t * 70) % 1240) - 60)} ${n(620 + ((al(k + 30) * 900 + t * 130) % 900))}) rotate(${n(t * 70 + k * 40)})`} data-argile="fin" />)}
</>}</Plan></Haut>;

export const PLANS: [number, number, React.FC][] = [
	[0, DUREE, () => <FondHypnotique />],
	[0, 2.5, P1],
	[2.5, 6.75, P2],
	[6.75, 11.45, P3],
	[11.45, 18.75, P4],
	[18.75, 23.15, P5],
	[23.15, DUREE, P6],
	[0, DUREE, () => <SousTitresHaut mots={minutage.mots} titre="Le chien qui attendait à la gare" />],
];
