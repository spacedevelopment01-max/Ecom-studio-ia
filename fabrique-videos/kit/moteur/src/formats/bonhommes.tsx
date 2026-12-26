// Les explications en bonhommes et en mèmes (style `bonhommes`).
// Un bonhomme bâton très expressif (poses, humeurs, bouche qui bouge avec la voix) explique un sujet avec humour, devant des
// schémas « dessinés à la main » qui se tracent à l'écran, des bulles, des pictos et des mèmes dessinés.
// Tout se place dans un <PlanBh> (le papier, le crayon, la caméra) ; les temps sont ceux du plan (0 = début du plan).
// Coordonnées : l'écran fait 1080 × 1920 ; garde tout au-dessus de y = 1350 (les sous-titres sont dessous).
import React from 'react';
import {AbsoluteFill, Easing} from 'remotion';
import {BALOO, Crayon, Trace, Fleche, useTA, useTempsVideo, boucheA, usePolicesA, val, etat, Anime, Suite, ressortA, entreA, hasard, lignesA, insec} from './trait';
import {pousse} from '../mouvement';
import {Decor, Particules, borne, clarte, doux, file, mele, pose, rebond, siClair, tonsDe, useArrivee, useDureePlan, useTempsFilm} from '../vie';

// ---------- les papiers (thèmes) ----------
export type ThemeBh = {papier: string; encre: string; tete: string; accent: string; surligne: string; doux: string; motif: 'points' | 'carreaux' | 'lignes' | 'craie' | 'aucun'};
export const PAPIERS_BH: Record<string, ThemeBh> = {
	papier: {papier: '#fbf6ea', encre: '#1d1d1f', tete: '#ffffff', accent: '#e63946', surligne: '#ffd84d', doux: '#b9b2a2', motif: 'points'},
	cahier: {papier: '#fdfdf6', encre: '#1f2a44', tete: '#ffffff', accent: '#e4572e', surligne: '#a8ecd0', doux: '#9fb0c8', motif: 'carreaux'},
	ardoise: {papier: '#22372e', encre: '#f2efe4', tete: '#22372e', accent: '#ffb0a3', surligne: '#d9c34a', doux: '#6f8a7e', motif: 'craie'},
	kraft: {papier: '#e8d1aa', encre: '#2a1d12', tete: '#fff8ea', accent: '#c0392b', surligne: '#fff09a', doux: '#b0946a', motif: 'aucun'},
	nuit: {papier: '#141a2e', encre: '#eef1ff', tete: '#1d2542', accent: '#ff7a90', surligne: '#6c5cff', doux: '#4a5680', motif: 'points'},
	rose: {papier: '#ffeef1', encre: '#2b1b22', tete: '#ffffff', accent: '#7b2cbf', surligne: '#ffc2d4', doux: '#d7a9b5', motif: 'lignes'},
	plan: {papier: '#1d4b86', encre: '#eaf3ff', tete: '#1d4b86', accent: '#ffd23f', surligne: '#3f7fd0', doux: '#6f9ad0', motif: 'carreaux'},
};
const ThemeCtx = React.createContext<ThemeBh>(PAPIERS_BH.papier);
export const useThemeBh = () => React.useContext(ThemeCtx);

const Motif: React.FC<{th: ThemeBh}> = ({th}) => {
	const t = useTA();
	if (th.motif === 'points') return <AbsoluteFill style={{backgroundImage: `radial-gradient(${th.encre}10 1.3px, transparent 1.4px)`, backgroundSize: '26px 26px'}} />;
	if (th.motif === 'carreaux') return <AbsoluteFill style={{backgroundImage: `linear-gradient(${th.doux}33 2px, transparent 2px), linear-gradient(90deg, ${th.doux}33 2px, transparent 2px)`, backgroundSize: '54px 54px'}} />;
	if (th.motif === 'lignes') return <AbsoluteFill style={{backgroundImage: `linear-gradient(${th.doux}55 2px, transparent 2px)`, backgroundSize: '100% 62px', backgroundPosition: '0 30px'}}><div style={{position: 'absolute', left: 120, top: 0, bottom: 0, width: 3, background: '#ff8fa8aa'}} /></AbsoluteFill>;
	if (th.motif === 'craie') return (
		<AbsoluteFill style={{background: `radial-gradient(900px 700px at 30% 25%, #ffffff0d, transparent 70%), radial-gradient(800px 900px at 80% 80%, #ffffff0a, transparent 70%)`}}>
			<AbsoluteFill style={{boxShadow: 'inset 0 0 160px rgba(0,0,0,.45)', opacity: 0.9 + 0.1 * Math.sin(t)}} />
		</AbsoluteFill>
	);
	return null;
};

/**
 * 3.34 : le lavis. Un bonhomme bâton seul sur une page blanche laissait un grand vide : de larges coups de pinceau, de la couleur du papier,
 * se peignent derrière lui quand le plan commence. Quatre gestes différents, qui alternent d'un plan à l'autre.
 */
const COUPS: string[][] = [
	['M -160 1120 L 1240 560', 'M -160 860 L 1240 300', 'M -160 1390 L 1240 830'],
	['M 540 1085 A 215 215 0 0 1 540 655 A 215 215 0 0 1 540 1085 A 215 215 0 0 1 480 1076'],   // un grand rond, refermé avec un petit recouvrement
	['M -140 520 L 1220 470 M 1240 760 L -160 800 M -140 1100 L 1220 1050'],
	['M -200 1250 C 200 1070 860 1070 1280 1250', 'M 100 1180 L 100 860 A 440 420 0 0 1 980 860 L 980 1180'],   // une colline, et une arche qui encadre la scène
];
const Lavis: React.FC<{th: ThemeBh; n: number; deja: boolean}> = ({th, n, deja}) => {
	const t = useTA(), clair = clarte(th.papier) > 0.6, C = COUPS[n % 4], ton = mele(th.papier, th.surligne, clair ? 0.5 : 0.17), poils = mele(th.papier, th.surligne, clair ? 0.24 : 0.08);
	const larg = n % 4 === 1 ? 430 : n % 4 === 3 ? 380 : 250;
	return (
		<g fill="none">
			{C.map((d, i) => {
				const p = deja ? 1 : pose((t - 0.04 - i * 0.11) / 0.75), l = i && n % 4 === 3 ? 120 : larg;
				return p <= 0 ? null : <g key={i}>
					<path d={d} stroke={ton} strokeWidth={l} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} strokeLinecap="butt" />
					{n % 4 !== 1 && n % 4 !== 3 && [-0.46, -0.3, 0.12, 0.33, 0.47].map((k, j) => <path key={j} d={d} stroke={poils} strokeWidth={5 + 9 * hasard(i * 7 + j)} pathLength={1} strokeDasharray={`${0.1 + 0.32 * hasard(j + i * 3)} 1`} strokeDashoffset={-(0.62 + 0.2 * hasard(j * 5 + i)) * p} transform={`translate(0 ${k * l})`} />)}
				</g>;
			})}
		</g>
	);
};

/** le titre du plan, en haut, avec un mot surligné au feutre (il se surligne de gauche à droite) */
const TitreBh: React.FC<{texte: string; surligne?: string; debut: number; th: ThemeBh; y: number; taille: number}> = ({texte, surligne, debut, th, y, taille}) => {
	const t = useTA(), k = ressortA(t, debut, 170, 14), p = entreA(t, debut + 0.3, debut + 0.75);
	const morceaux = surligne && texte.includes(surligne) ? texte.split(surligne) : [texte];
	const ligne = (s: string, i: number) => <span key={i}>{insec(s).split('\n').map((x, j) => <React.Fragment key={j}>{j > 0 && <br />}{x}</React.Fragment>)}</span>;
	return (
		<AbsoluteFill style={{alignItems: 'center', paddingTop: y, pointerEvents: 'none'}}>
			<div style={{width: 940, textAlign: 'center', fontFamily: BALOO, fontWeight: 800, fontSize: taille, lineHeight: 1.04, letterSpacing: -1, color: th.encre, transform: `translateY(${(1 - k) * -40}px) rotate(${(1 - k) * -3}deg)`, opacity: Math.min(1, k * 1.6)}}>
				{morceaux.length > 1 ? <>{ligne(morceaux[0], 0)}<span style={{background: `linear-gradient(180deg, transparent 52%, ${th.surligne} 52%, ${th.surligne} 92%, transparent 92%) no-repeat`, backgroundSize: `${p * 100}% 100%`, padding: '0 10px'}}>{surligne}</span>{ligne(morceaux.slice(1).join(surligne), 2)}</> : ligne(texte, 0)}
			</div>
		</AbsoluteFill>
	);
};

/**
 * Le plan : papier, crayon vivant, caméra qui respire (et zoome si `zoom` est donné), titre fixe en haut.
 * Les enfants sont des éléments SVG (Bonhomme, Trace, Fleche, BulleBh, NoteBh, PictoBh…) en coordonnées 1080 × 1920.
 */
export const PlanBh: React.FC<{fond?: string | ThemeBh; titre?: string; surligne?: string; titreDebut?: number; titreY?: number; titreTaille?: number; zoom?: Anime; vers?: [number, number]; secousses?: number[]; deco?: boolean; lavis?: boolean; children?: React.ReactNode}> = ({fond = 'papier', titre, surligne, titreDebut = 0, titreY = 190, titreTaille = 92, zoom, vers = [540, 820], secousses = [], deco = true, lavis = true, children}) => {
	usePolicesA();
	const t = useTA();
	const th = typeof fond === 'string' ? (PAPIERS_BH[fond] || PAPIERS_BH.papier) : fond;
	// 3.34 : chaque plan est une feuille qu'on fait glisser sur la pile, puis la caméra s'approche ; le monde du sujet est crayonné au bas de la page
	const film = useTempsFilm(), arr = useArrivee(0.6), long = useDureePlan(), clair = clarte(th.papier) > 0.6;
	// sans `zoom`, la caméra se rapproche et recule d'un coup sec toutes les 2,2 s, comme au montage (jamais dans la dernière seconde du plan)
	const pas = 2.2, der = Math.max(0, Math.floor((long - 1) / pas)), ic = Math.min(der, Math.floor(t / pas)), CADRES = [1, 1.055, 1.012, 1.065], ca = CADRES[Math.max(0, ic - 1) % 4], cb = CADRES[ic % 4];
	const z = zoom === undefined ? (ca + (cb - ca) * (ic ? pose((t - ic * pas) / 0.4) : 1)) * (1 + pousse(t, 0.012, 0.03)) : val(zoom, t, 1, 0.6) * (1 + pousse(t, 0.024, 0.075));
	const tons = clair ? tonsDe([th.papier, th.papier, mele(th.doux, th.encre, 0.3)]) : {loin: mele(th.papier, th.doux, 0.18), moyen: mele(th.papier, th.doux, 0.3), pres: mele(th.papier, '#000000', 0.22), vif: th.doux, lueur: th.encre};
	let sx = Math.sin(t * 0.8) * 5, sy = Math.cos(t * 0.6) * 4;
	for (const s of secousses) if (t >= s && t < s + 0.4) { const a = (1 - (t - s) / 0.4) * 18; sx += (hasard(Math.floor(t * 30)) - 0.5) * a * 2; sy += (hasard(Math.floor(t * 30) + 7) - 0.5) * a * 2; }
	return (
		<ThemeCtx.Provider value={th}>
			<AbsoluteFill {...siClair(clair)} style={{background: th.papier}}>
				<Motif th={th} />
				{deco && <><Decor tons={tons} bas={150} /><Particules type="signes" t={film} nombre={24} couleur={mele(th.papier, th.doux, 0.6)} force={0.9} /></>}
				{lavis && <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}><g transform={`translate(${(540 + sx * 0.5 + (1 - arr.k) * 420 * arr.sens).toFixed(2)} ${(820 + sy * 0.5).toFixed(2)}) scale(${(1 + (z - 1) * 0.5).toFixed(5)}) translate(-540 -820)`}><Lavis th={th} n={Math.round((film - arr.f) * 3.7)} deja={arr.premier} /></g></svg>}
				<svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
					<defs><Crayon id="crayon-bh" force={6} /><Crayon id="crayon-bh-fort" force={10} /></defs>
					<g transform={`translate(${(vers[0] + sx + (1 - arr.k) * 760 * arr.sens).toFixed(2)} ${(vers[1] + sy).toFixed(2)}) scale(${z.toFixed(5)}) rotate(${((1 - arr.k) * 10 * arr.sens).toFixed(3)}) translate(${-vers[0]} ${-vers[1]})`}>{children}</g>
				</svg>
				{titre && <TitreBh texte={titre} surligne={surligne} debut={titreDebut} th={th} y={titreY} taille={titreTaille} />}
			</AbsoluteFill>
		</ThemeCtx.Provider>
	);
};

// ---------- le bonhomme ----------
export type PoseBh = 'repos' | 'explique' | 'montre' | 'montre_bas' | 'bras_leves' | 'choc' | 'pense' | 'haussement' | 'bras_croises' | 'tete_mains' | 'salut' | 'poing' | 'marche' | 'court' | 'saute';
export type HumeurBh = 'content' | 'neutre' | 'choc' | 'triste' | 'fache' | 'malin' | 'perdu' | 'rire' | 'blase' | 'amoureux' | 'ko' | 'peur';
export type TenueBh = {cheveux?: 'aucun' | 'meche' | 'pics' | 'longs' | 'chignon' | 'boucles'; chapeau?: 'aucun' | 'casquette' | 'beret' | 'haut_de_forme' | 'couronne' | 'toque' | 'bonnet'; lunettes?: boolean; noeud?: boolean; couleur?: string};
// angles en degrés : 0 = vers le bas, 90 = vers la droite de l'écran, 180 = vers le haut, -90 = vers la gauche.
// d / g = bras droit / gauche de l'écran : [haut du bras, avant-bras] ; jd / jg = jambes ; pench = le corps penche ; tete = la tête penche
type Angles = {d: [number, number]; g: [number, number]; jd: number; jg: number; pench: number; tete: number};
const A = (d: [number, number], g: [number, number], o: Partial<Angles> = {}): Angles => ({d, g, jd: 16, jg: -16, pench: 0, tete: 0, ...o});
const POSES: Record<PoseBh, Angles> = {
	repos: A([18, 8], [-18, -8]),
	explique: A([75, 128], [-40, 59]),
	montre: A([122, 124], [-40, 59], {tete: 6}),
	montre_bas: A([70, 72], [-40, 59], {tete: -4}),
	bras_leves: A([152, 172], [-152, -172], {jd: 22, jg: -22}),
	choc: A([112, 172], [-112, -172], {pench: -5, jd: 20, jg: -20}),
	pense: A([55, -155], [-25, -6], {tete: 8}),
	haussement: A([52, 118], [-52, -118], {tete: -7}),
	bras_croises: A([25, -82], [-25, 82], {tete: -4}),
	tete_mains: A([130, -165], [-130, 165], {tete: 0}),
	salut: A([150, 160], [-18, -8]),
	poing: A([100, 175], [-20, -10], {pench: 3}),
	marche: A([18, 8], [-18, -8]),
	court: A([60, 150], [-50, 20], {pench: 10}),
	saute: A([150, 170], [-150, -170], {jd: 30, jg: -30}),
};
const lerpA = (a: Angles, b: Angles, k: number): Angles => ({
	d: [a.d[0] + (b.d[0] - a.d[0]) * k, a.d[1] + (b.d[1] - a.d[1]) * k], g: [a.g[0] + (b.g[0] - a.g[0]) * k, a.g[1] + (b.g[1] - a.g[1]) * k],
	jd: a.jd + (b.jd - a.jd) * k, jg: a.jg + (b.jg - a.jg) * k, pench: a.pench + (b.pench - a.pench) * k, tete: a.tete + (b.tete - a.tete) * k,
});
/** 3.34 : un geste prend un peu d'élan en arrière, file, dépasse, puis se pose (0 = la pose d'avant, 1 = la nouvelle) */
const elan = (t: number, d = 0.5) => { const u = t / d; if (u <= 0) return 0; if (u >= 1) return 1; if (u < 0.18) return -0.1 * Math.sin((u / 0.18) * Math.PI); const v = (u - 0.18) / 0.82; return 1 - Math.exp(-5.2 * v) * Math.cos(v * 8.2); };
const rad = (d: number) => (d * Math.PI) / 180;
const vec = (a: number, l: number): [number, number] => [Math.sin(rad(a)) * l, Math.cos(rad(a)) * l];

/** la tête seule (visage, humeur, coiffure) : centre (0, 0), rayon 85. `o` = ouverture de la bouche (0 à 1), `cligne` = 0 à 1 */
export const TeteBh: React.FC<{humeur?: HumeurBh; o?: number; cligne?: number; regard?: number; tenue?: TenueBh; t?: number; encre?: string; fond?: string; accent?: string}> = ({humeur = 'content', o = 0, cligne = 0, regard = 0, tenue = {}, t = 0, encre, fond, accent}) => {
	const th = useThemeBh();
	const E = encre || th.encre, F = fond || th.tete, R = accent || th.accent, C = tenue.couleur || th.accent;
	const W = 7;
	const px = regard * 6;
	const oeil = (x: number, rayon = 16, pup = 7, dy = 0) => {
		const h = Math.max(0.08, 1 - cligne);
		return (
			<g key={x} transform={`translate(${x} ${-8 + dy}) scale(1 ${h})`}>
				<circle r={rayon} fill="#fff" stroke={E} strokeWidth={5} />
				<circle cx={px + (humeur === 'peur' ? Math.sin(t * 40) * 2 : 0)} cy={3} r={pup} fill={E} />
			</g>
		);
	};
	let yeux: React.ReactNode, sourcils: React.ReactNode = null, bouche: React.ReactNode, extra: React.ReactNode = null;
	const parle = o > 0.02;
	const ouvert = (ry: number, rx = 18, dy = 34) => <ellipse cx={0} cy={dy} rx={rx} ry={Math.max(3, ry)} fill={E} stroke={E} strokeWidth={4} />;
	switch (humeur) {
		case 'rire': yeux = <g stroke={E} strokeWidth={W} fill="none" strokeLinecap="round"><path d="M -42 -6 Q -28 -26 -14 -6" /><path d="M 14 -6 Q 28 -26 42 -6" /></g>; break;
		case 'ko': yeux = <g stroke={E} strokeWidth={W} strokeLinecap="round"><path d="M -40 -20 L -18 2 M -18 -20 L -40 2" /><path d="M 18 -20 L 40 2 M 40 -20 L 18 2" /></g>; break;
		case 'amoureux': yeux = <g fill={R} stroke={E} strokeWidth={4}>{[-28, 28].map((x) => <path key={x} transform={`translate(${x} -8) scale(${1 + 0.12 * Math.sin(t * 9)})`} d="M 0 12 C -22 -2 -18 -20 -8 -18 C -3 -17 0 -12 0 -9 C 0 -12 3 -17 8 -18 C 18 -20 22 -2 0 12 Z" />)}</g>; break;
		case 'blase': yeux = <g>{[-28, 28].map((x) => <g key={x}><circle cx={x} cy={-8} r={16} fill="#fff" stroke={E} strokeWidth={5} /><circle cx={x + px} cy={-3} r={6} fill={E} /><path d={`M ${x - 18} -10 L ${x + 18} -10 L ${x + 18} -26 L ${x - 18} -26 Z`} fill={F} /><path d={`M ${x - 17} -10 L ${x + 17} -10`} stroke={E} strokeWidth={5} strokeLinecap="round" /></g>)}</g>; break;
		case 'malin': yeux = <g>{oeil(-28)}<circle cx={28} cy={-8} r={16} fill="#fff" stroke={E} strokeWidth={5} /><circle cx={28 + px} cy={-4} r={6} fill={E} /><path d="M 10 -12 L 46 -12 L 46 -28 L 10 -28 Z" fill={F} /><path d="M 11 -12 L 45 -12" stroke={E} strokeWidth={5} strokeLinecap="round" /></g>; break;
		case 'perdu': yeux = <g>{oeil(-30, 20, 6, -3)}{oeil(28, 12, 5, 2)}</g>; break;
		case 'choc': case 'peur': yeux = <g>{oeil(-30, 21, 5)}{oeil(30, 21, 5)}</g>; break;
		default: yeux = <g>{oeil(-28)}{oeil(28)}</g>;
	}
	switch (humeur) {
		case 'content': case 'rire': case 'amoureux': sourcils = <path d="M -50 -44 Q -32 -54 -12 -46 M 12 -46 Q 32 -54 50 -44" stroke={E} strokeWidth={W} fill="none" strokeLinecap="round" />; break;
		case 'choc': sourcils = <path d="M -52 -54 Q -32 -68 -12 -56 M 12 -56 Q 32 -68 52 -54" stroke={E} strokeWidth={W} fill="none" strokeLinecap="round" />; break;
		case 'peur': sourcils = <path d="M -52 -40 L -14 -56 M 14 -56 L 52 -40" stroke={E} strokeWidth={W} fill="none" strokeLinecap="round" />; break;
		case 'triste': sourcils = <path d="M -48 -34 L -14 -46 M 14 -46 L 48 -34" stroke={E} strokeWidth={W} fill="none" strokeLinecap="round" />; break;
		case 'fache': sourcils = <path d="M -50 -46 L -12 -30 M 12 -30 L 50 -46" stroke={E} strokeWidth={W + 1} fill="none" strokeLinecap="round" />; break;
		case 'malin': sourcils = <path d="M -50 -44 Q -32 -52 -12 -44 M 12 -36 L 48 -44" stroke={E} strokeWidth={W} fill="none" strokeLinecap="round" />; break;
		case 'perdu': sourcils = <path d="M -54 -50 Q -32 -64 -10 -52 M 14 -34 L 44 -38" stroke={E} strokeWidth={W} fill="none" strokeLinecap="round" />; break;
		case 'blase': sourcils = <path d="M -46 -38 L -12 -38 M 12 -38 L 46 -38" stroke={E} strokeWidth={W} fill="none" strokeLinecap="round" />; break;
		case 'neutre': sourcils = <path d="M -46 -42 L -14 -44 M 14 -44 L 46 -42" stroke={E} strokeWidth={W} fill="none" strokeLinecap="round" />; break;
	}
	switch (humeur) {
		case 'content': case 'amoureux': bouche = <path d={`M -34 24 Q 0 ${44 + o * 26} 34 24 Z`} fill={E} stroke={E} strokeWidth={6} strokeLinejoin="round" />; break;
		case 'rire': bouche = <g><path d={`M -40 18 Q 0 ${70 + o * 14} 40 18 Z`} fill={E} stroke={E} strokeWidth={6} strokeLinejoin="round" /><path d="M -14 44 Q 0 36 14 44 Q 8 56 0 56 Q -8 56 -14 44 Z" fill="#ff6b81" /></g>; break;
		case 'choc': case 'peur': bouche = ouvert(16 + o * 8, 15 + o * 3, 38); break;
		case 'triste': bouche = parle ? ouvert(4 + o * 12, 16, 42) : <path d="M -24 44 Q 0 26 24 44" stroke={E} strokeWidth={W} fill="none" strokeLinecap="round" />; break;
		case 'fache': bouche = <g><rect x={-30} y={26} width={60} height={14 + o * 14} rx={6} fill="#fff" stroke={E} strokeWidth={5} /><path d={`M -30 ${33 + o * 7} L 30 ${33 + o * 7} M -10 26 L -10 ${40 + o * 14} M 10 26 L 10 ${40 + o * 14}`} stroke={E} strokeWidth={3} /></g>; break;
		case 'malin': bouche = parle ? <path d={`M -26 30 Q 4 ${44 + o * 16} 30 22 Z`} fill={E} stroke={E} strokeWidth={5} strokeLinejoin="round" /> : <path d="M -24 34 Q 6 44 30 22" stroke={E} strokeWidth={W} fill="none" strokeLinecap="round" />; break;
		case 'perdu': bouche = parle ? ouvert(4 + o * 10, 14, 38) : <path d="M -26 38 q 9 -9 17 0 t 17 0 t 17 0" stroke={E} strokeWidth={W - 1} fill="none" strokeLinecap="round" />; break;
		case 'blase': bouche = parle ? ouvert(3 + o * 7, 16, 36) : <path d="M -22 36 L 22 34" stroke={E} strokeWidth={W} strokeLinecap="round" />; break;
		case 'ko': bouche = <g><path d="M -24 36 Q 0 30 24 36" stroke={E} strokeWidth={W} fill="none" strokeLinecap="round" /><path d="M 2 36 q 2 22 14 18 q 8 -4 2 -18" fill="#ff6b81" stroke={E} strokeWidth={4} /></g>; break;
		default: bouche = parle ? ouvert(4 + o * 14, 18, 34) : <path d="M -22 32 Q 0 40 22 32" stroke={E} strokeWidth={W} fill="none" strokeLinecap="round" />;
	}
	switch (humeur) {
		case 'triste': { const p = (t * 0.7) % 1; extra = <path transform={`translate(-34 ${14 + p * 70})`} d="M 0 -12 C 0 -12 -9 2 -9 7 C -9 12 -5 15 0 15 C 5 15 9 12 9 7 C 9 2 0 -12 0 -12 Z" fill="#7cc8ff" stroke={E} strokeWidth={3} opacity={1 - p} />; break; }
		case 'choc': case 'peur': extra = <g><path transform={`translate(72 ${-50 + ((t * 0.9) % 1) * 30})`} d="M 0 -14 C 0 -14 -10 2 -10 8 C -10 14 -5 18 0 18 C 5 18 10 14 10 8 C 10 2 0 -14 0 -14 Z" fill="#9fd8ff" stroke={E} strokeWidth={3} /><path d="M -96 -70 L -116 -92 M -104 -40 L -132 -46 M 96 -70 L 116 -92" stroke={E} strokeWidth={5} strokeLinecap="round" opacity={0.5 + 0.5 * Math.abs(Math.sin(t * 10))} /></g>; break;
		case 'fache': extra = <g transform={`translate(58 -62) scale(${1 + 0.15 * Math.abs(Math.sin(t * 8))})`} stroke={R} strokeWidth={6} strokeLinecap="round" fill="none"><path d="M -12 -4 Q -4 -4 -4 -12 M 12 -4 Q 4 -4 4 -12 M -12 4 Q -4 4 -4 12 M 12 4 Q 4 4 4 12" /></g>; break;
		case 'perdu': extra = <text x={70 + Math.sin(t * 3) * 6} y={-100} fontFamily={BALOO} fontWeight={800} fontSize={70} fill={E} transform={`rotate(${10 + Math.sin(t * 2) * 8} 70 -100)`}>?</text>; break;
		case 'amoureux': extra = <g fill={R}>{[0, 1, 2].map((i) => { const p = (t * 0.6 + i / 3) % 1; return <path key={i} transform={`translate(${60 + i * 18 + Math.sin(p * 9) * 8} ${-60 - p * 110}) scale(${0.6 * (1 - p) + 0.2})`} d="M 0 12 C -22 -2 -18 -20 -8 -18 C -3 -17 0 -12 0 -9 C 0 -12 3 -17 8 -18 C 18 -20 22 -2 0 12 Z" opacity={1 - p} />; })}</g>; break;
		case 'rire': extra = <g fill="#9fd8ff" stroke={E} strokeWidth={3}>{[-1, 1].map((k) => <ellipse key={k} cx={k * 58} cy={8 + ((t * 2) % 1) * 20} rx={6} ry={10} />)}</g>; break;
		case 'ko': extra = <g>{[0, 1, 2].map((i) => { const a = t * 3 + (i * Math.PI * 2) / 3; return <text key={i} x={Math.cos(a) * 80} y={-110 + Math.sin(a) * 18} textAnchor="middle" fontSize={34} fill="#ffd84d" stroke={E} strokeWidth={2} fontFamily={BALOO} fontWeight={800}>★</text>; })}</g>; break;
	}
	const ch = tenue.cheveux || 'aucun', chap = tenue.chapeau || 'aucun';
	return (
		<g>
			{ch === 'longs' && <path d="M -78 -40 C -96 30 -90 90 -70 120 M 78 -40 C 96 30 90 90 70 120 M -60 -70 C -30 -100 30 -100 60 -70" stroke={E} strokeWidth={W} fill="none" strokeLinecap="round" />}
			{ch === 'chignon' && <circle cx={0} cy={-104} r={30} fill={C} stroke={E} strokeWidth={W} />}
			<circle r={85} fill={F} stroke={E} strokeWidth={10} />
			<path d="M 70 -28 A 75 75 0 0 1 -16 73" stroke={E} strokeWidth={12} strokeLinecap="round" fill="none" opacity={0.09} />
			{(humeur === 'content' || humeur === 'rire' || humeur === 'amoureux' || humeur === 'malin') && <g fill="#ff8fa3" opacity={0.6}><ellipse cx={-55} cy={18} rx={13} ry={8} /><ellipse cx={55} cy={18} rx={13} ry={8} /></g>}
			{ch === 'meche' && <path d="M -10 -84 C -20 -120 20 -130 30 -110 C 36 -98 22 -92 16 -102" stroke={E} strokeWidth={W} fill="none" strokeLinecap="round" />}
			{ch === 'pics' && <path d="M -60 -62 L -66 -104 L -36 -80 L -24 -120 L 0 -86 L 20 -122 L 34 -82 L 66 -104 L 60 -62" stroke={E} strokeWidth={W} fill={C} strokeLinejoin="round" />}
			{ch === 'boucles' && <g stroke={E} strokeWidth={W - 1} fill="none" strokeLinecap="round">{[-60, -30, 0, 30, 60].map((x, i) => <path key={i} d={`M ${x - 14} ${-74 + Math.abs(x) * 0.25} a 14 14 0 1 1 18 -6`} />)}</g>}
			{sourcils}{yeux}{bouche}
			{tenue.lunettes && <g stroke={E} strokeWidth={5} fill="#ffffff22"><circle cx={-28} cy={-8} r={26} /><circle cx={28} cy={-8} r={26} /><path d="M -2 -10 L 2 -10 M -54 -12 L -84 -20 M 54 -12 L 84 -20" /></g>}
			{chap === 'casquette' && <g stroke={E} strokeWidth={W} strokeLinejoin="round"><path d="M -80 -40 C -80 -110 80 -110 80 -40 Z" fill={C} /><path d="M 40 -44 L 140 -40 Q 140 -26 70 -28 Z" fill={C} /></g>}
			{chap === 'beret' && <g stroke={E} strokeWidth={W}><ellipse cx={-6} cy={-74} rx={92} ry={30} fill={C} transform="rotate(-10 -6 -74)" /><path d="M -6 -102 l 4 -18" strokeLinecap="round" /></g>}
			{chap === 'haut_de_forme' && <g stroke={E} strokeWidth={W} strokeLinejoin="round"><path d="M -100 -66 L 100 -66" strokeLinecap="round" /><path d="M -58 -68 L -54 -190 L 54 -190 L 58 -68 Z" fill={E} /><path d="M -56 -96 L 56 -96" stroke={C} strokeWidth={14} /></g>}
			{chap === 'couronne' && <path d="M -60 -66 L -66 -136 L -32 -102 L 0 -146 L 32 -102 L 66 -136 L 60 -66 Z" fill="#ffd84d" stroke={E} strokeWidth={W} strokeLinejoin="round" />}
			{chap === 'toque' && <g stroke={E} strokeWidth={W} strokeLinejoin="round" fill="#fff"><path d="M -56 -70 L -56 -110 L 56 -110 L 56 -70 Z" /><path d="M -56 -108 C -100 -120 -90 -180 -40 -170 C -30 -210 30 -210 40 -170 C 90 -180 100 -120 56 -108 Z" /></g>}
			{chap === 'bonnet' && <g stroke={E} strokeWidth={W} strokeLinejoin="round"><path d="M -82 -46 C -82 -150 82 -150 82 -46 Z" fill={C} /><rect x={-88} y={-60} width={176} height={26} rx={12} fill="#fff" /><circle cx={0} cy={-136} r={20} fill="#fff" /></g>}
			{extra}
		</g>
	);
};

/**
 * Le bonhomme bâton. Pieds en (x, y). `pose` et `humeur` acceptent une suite [[temps, valeur], …] pour changer pendant le plan.
 * `parle` : true = sa bouche suit la voix (par défaut), false = bouche fermée, ou des intervalles [[début, fin], …] du plan.
 * `x`, `y`, `s`, `regard` acceptent des images clés [[temps, valeur], …]. `baguette` : il tient une baguette de prof.
 */
export const Bonhomme: React.FC<{x?: Anime; y?: Anime; s?: Anime; pose?: Suite<PoseBh>; humeur?: Suite<HumeurBh>; parle?: boolean | [number, number][]; regard?: Anime; tenue?: TenueBh; baguette?: boolean; flip?: boolean; entree?: 'pop' | 'gauche' | 'droite' | 'bas' | 'aucune'; debut?: number; rot?: Anime; graine?: number; ombre?: boolean}> = ({x = 300, y = 1320, s = 1, pose: poseBh = 'explique', humeur = 'content', parle = true, regard = 0, tenue = {}, baguette, flip, entree = 'pop', debut = 0, rot = 0, graine = 0, ombre = true}) => {
	const t = useTA(), tv = useTempsVideo(), th = useThemeBh();
	const E = th.encre;
	if (t < debut - 0.01 && entree !== 'aucune') return null;
	const [p1, p0, tp] = etat(poseBh, t + 0.09, 'explique');   // l'élan part juste avant le mot : la pose tombe dessus
	const [h1, , th1] = etat(humeur, t, 'content');
	// le haut du bras part le premier, l'avant-bras et l'autre bras suivent, la tête arrive la dernière
	const u = t + 0.09 - tp, L0 = POSES[p0], L1 = POSES[p1], k1 = lerpA(L0, L1, elan(u)), k2 = lerpA(L0, L1, elan(u - 0.05)), k3 = lerpA(L0, L1, elan(u - 0.03));
	let a: Angles = {...k1, d: [k1.d[0], k2.d[1]], g: [k3.g[0], k2.g[1]], tete: k2.tete};
	// la bouche suit la voix
	const actif = parle === true ? true : parle === false ? false : parle.some(([u, v]) => t >= u && t <= v);
	const o = actif ? boucheA(tv) : 0;
	const vit = 1 + graine * 0.13;
	// gestes vivants : quand il parle, ses bras accompagnent la parole
	const geste = actif && o > 0 ? 1 : 0.35;
	a = {...a, d: [a.d[0] + Math.sin(t * 4.1 * vit + graine) * 5 * geste, a.d[1] + Math.sin(t * 5.3 * vit + graine) * 12 * geste], g: [a.g[0] - Math.sin(t * 3.3 * vit) * 3 * geste, a.g[1] - Math.sin(t * 4.4 * vit) * 6 * geste]};
	let dy = Math.sin(t * 3.2 * vit + graine) * 4 - o * 6;   // chaque syllabe le soulève un peu
	let sol = 1;
	if (p1 === 'salut') a = {...a, d: [a.d[0], 160 + Math.sin(t * 12) * 22]};
	if (p1 === 'marche' || p1 === 'court') {
		const v = p1 === 'court' ? 13 : 8, amp = p1 === 'court' ? 34 : 22, ph = Math.sin(t * v);
		a = {...a, jd: ph * amp, jg: -ph * amp, d: p1 === 'marche' ? [-ph * 22, -ph * 14] : [a.d[0] - ph * 30, a.d[1] - ph * 30], g: p1 === 'marche' ? [ph * 22, ph * 14] : [a.g[0] + ph * 30, a.g[1] + ph * 30]};
		dy += -Math.abs(Math.cos(t * v)) * (p1 === 'court' ? 16 : 8);
	}
	if (p1 === 'saute') { const h = Math.abs(Math.sin(t * 5)); dy += -h * 95; sol = h < 0.3 ? 1 - 0.16 * (1 - h / 0.3) : 1 + 0.06 * h; a = {...a, jd: 34 - h * 18, jg: -34 + h * 18}; }
	if (h1 === 'peur') dy += Math.sin(t * 50) * 2;
	// clignement (toutes les 3 à 4 s)
	const per = 3.1 + (graine % 3) * 0.4, ph = ((t + graine * 0.7) % per) / per;
	const cligne = ph > 0.96 ? Math.sin(((ph - 0.96) / 0.04) * Math.PI) : 0;
	// petite surprise à chaque changement d'humeur (il se tasse puis rebondit)
	const surprise = t - th1, ecrase = sol * (surprise >= 0 && surprise < 0.5 ? 1 - 0.13 * Math.exp(-6 * surprise) * Math.sin(surprise * 19) : 1);
	// entrée
	// `pop` : il jaillit du sol, s'étire, se tasse, se pose ; `gauche` / `droite` : il arrive en courant et freine
	const ue = entree === 'aucune' ? 99 : t - debut, ke = pose(ue / 0.62), cote = entree === 'gauche' ? -1 : entree === 'droite' ? 1 : 0;
	let ex = 0, ey = 0, es = 1, etire = 0, frein = 0;
	if (entree === 'pop') { es = pose(ue / 0.34); etire = ue < 0.8 ? 0.3 * Math.exp(-5.5 * ue) * Math.cos(ue * 15) : 0; }
	else if (cote) { ex = cote * (1 - ke) * 900; frein = ue < 1 ? cote * 15 * Math.exp(-4.5 * ue) * Math.cos(ue * 9) : 0; if (ue < 0.4) { const ph = Math.sin(t * 24); a = {...a, jd: ph * 36, jg: -ph * 36}; } }
	else if (entree === 'bas') ey = (1 - rebond(ue / 0.5)) * 700;
	const X = val(x, t, 300) + ex, Y = val(y, t, 1320) + ey, S = val(s, t, 1) * es;
	const HANCHE: [number, number] = [0, -150], EPAULE: [number, number] = [0, -255];
	const corps = (pt: [number, number]): [number, number] => { const r = rad(-a.pench); return [pt[0] * Math.cos(r) - pt[1] * Math.sin(r), pt[0] * Math.sin(r) + pt[1] * Math.cos(r)]; };
	const ep = corps(EPAULE), cou = corps([0, -285]), tete = corps([0, -370]);
	const bras = (b: [number, number]) => { const c = vec(b[0], 92); const coude: [number, number] = [ep[0] + c[0], ep[1] + c[1]]; const m = vec(b[1], 86); return [coude, [coude[0] + m[0], coude[1] + m[1]] as [number, number]] as const; };
	const [cd, md] = bras(a.d), [cg, mg] = bras(a.g);
	const jambe = (ang: number): [number, number] => { const v = vec(ang, 150); return [HANCHE[0] + v[0], HANCHE[1] + v[1]]; };
	const pd = jambe(a.jd), pg = jambe(a.jg);
	const genou = (ang: number, pied: [number, number]): [number, number] => { const v = vec(ang * 0.6, 76); return [HANCHE[0] + v[0] + (p1 === 'court' || p1 === 'marche' ? Math.max(0, Math.sin(ang / 10)) * 8 : 0), HANCHE[1] + v[1]]; };
	const gd = genou(a.jd, pd), gg = genou(a.jg, pg);
	const bag = baguette ? (() => { const dir = [md[0] - cd[0], md[1] - cd[1]], l = Math.hypot(dir[0], dir[1]) || 1; return [md[0] + (dir[0] / l) * 170, md[1] + (dir[1] / l) * 170]; })() : null;
	const L = (p: [number, number], q: [number, number]) => `M ${p[0]} ${p[1]} L ${q[0]} ${q[1]}`;
	return (
		<g transform={`translate(${X} ${Y}) rotate(${val(rot, t, 0) + frein}) scale(${(flip ? -1 : 1) * S * (1 - etire * 0.7) * (2 - ecrase)} ${S * ecrase * (1 + etire)}) translate(0 ${dy})`}>
			{ombre && <ellipse cx={0} cy={6 - dy} rx={96 + Math.min(0, dy) * 0.35} ry={15 + Math.min(0, dy) * 0.05} fill={E} opacity={0.13} />}
			<g filter="url(#crayon-bh)" stroke={E} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" fill="none">
				<path d={`${L(HANCHE, gd)} L ${pd[0]} ${pd[1]} ${L(HANCHE, gg)} L ${pg[0]} ${pg[1]}`} />
				{([[pd, 1], [pg, -1]] as [[number, number], number][]).map(([p, c], i) => <path key={i} transform={`translate(${p[0]} ${p[1]}) scale(${c} 1)`} d="M -12 6 C -14 -14 4 -18 14 -10 C 30 -6 36 0 34 6 Z" fill={tenue.couleur || th.accent} strokeWidth={6} />)}
				<path d={L(cou, corps(HANCHE))} />
				{tenue.noeud && <path transform={`translate(${cou[0]} ${cou[1] + 18})`} d="M 0 0 L -22 -12 L -22 12 Z M 0 0 L 22 -12 L 22 12 Z" fill={tenue.couleur || th.accent} strokeWidth={5} />}
				{bag && <path d={`M ${md[0]} ${md[1]} L ${bag[0]} ${bag[1]}`} stroke="#8a5a2b" strokeWidth={7} />}
				<path d={`${L(ep, cd)} L ${md[0]} ${md[1]}`} />
				<path d={`${L(ep, cg)} L ${mg[0]} ${mg[1]}`} />
				{(p1 === 'montre' || p1 === 'montre_bas') && !baguette && <path d={L(md, [md[0] + ((md[0] - cd[0]) / 86) * 34, md[1] + ((md[1] - cd[1]) / 86) * 34])} strokeWidth={9} />}
				<circle cx={md[0]} cy={md[1]} r={p1 === 'poing' ? 19 : 14} fill={th.tete} strokeWidth={7} /><circle cx={mg[0]} cy={mg[1]} r={14} fill={th.tete} strokeWidth={7} />
			</g>
			<g transform={`translate(${tete[0]} ${tete[1]}) rotate(${a.tete + Math.sin(t * 1.7 + graine) * 2.5 + (flip ? 0 : 0)})`} filter="url(#crayon-bh)">
				<g transform={flip ? 'scale(-1 1)' : undefined}><TeteBh humeur={h1} o={o} cligne={cligne} regard={(flip ? -1 : 1) * val(regard, t, 0)} tenue={tenue} t={t} /></g>
			</g>
		</g>
	);
};

// ---------- bulles, notes, onomatopées ----------
/** une bulle de parole (ou de pensée) qui apparaît avec un petit rebond ; le texte peut s'écrire lettre par lettre */
export const BulleBh: React.FC<{x: number; y: number; w?: number; texte: string; debut?: number; fin?: number; queue?: [number, number]; taille?: number; ecrire?: number; pensee?: boolean; fond?: string; couleur?: string}> = ({x, y, w = 560, texte, debut = 0, fin, queue, taille = 46, ecrire = 0, pensee, fond = '#fff', couleur}) => {
	const t = useTA(), th = useThemeBh(), E = th.encre === '#f2efe4' || th.encre === '#eef1ff' || th.encre === '#eaf3ff' ? '#1d1d1f' : th.encre;
	if (t < debut) return null;
	const k0 = ressortA(t, debut, 220, 13), k = (k0 > 1 ? 1 + (k0 - 1) * 0.3 : k0) * (fin !== undefined ? 1 - entreA(t, fin, fin + 0.25) : 1);
	if (k <= 0.001) return null;
	const max = Math.max(8, Math.floor((w - 70) / (taille * 0.5)));
	const L = lignesA(insec(texte), max), h = 50 + L.length * taille * 1.1;
	const n = ecrire > 0 ? Math.floor(entreA(t, debut + 0.15, debut + 0.15 + ecrire, 0, texte.length + 1, Easing.linear)) : 99999;
	let reste = n;
	const cx = x + w / 2, q = queue || [x + 60, y + h + 70];
	return (
		<g transform={`translate(${q[0]} ${q[1]}) scale(${k}) rotate(${(1 - Math.min(1, k)) * -14 + Math.sin(t * 1.7) * 0.7}) translate(${-q[0]} ${-q[1]})`}>
			<g filter="url(#crayon-bh)">
				{pensee ? <>
					{[0.35, 0.6].map((u, i) => <circle key={i} cx={q[0] + (cx - q[0]) * u * 0.6} cy={q[1] + (y + h - q[1]) * u * 0.9} r={10 + i * 8} fill={fond} stroke={E} strokeWidth={5} />)}
					<rect x={x} y={y} width={w} height={h} rx={h / 2.2} fill={fond} stroke={E} strokeWidth={6} />
				</> : <>
					<rect x={x + 8} y={y + 8} width={w} height={h} rx={42} fill={E} />
					<path d={`M ${x + w * 0.22} ${y + h - 4} L ${q[0]} ${q[1]} L ${x + w * 0.38} ${y + h - 4}`} fill={fond} stroke={E} strokeWidth={6} strokeLinejoin="round" />
					<rect x={x} y={y} width={w} height={h} rx={42} fill={fond} stroke={E} strokeWidth={6} />
					<path d={`M ${x + w * 0.22 + 6} ${y + h - 3} L ${x + w * 0.38 - 6} ${y + h - 3}`} stroke={fond} strokeWidth={8} />
				</>}
			</g>
			{L.map((l, i) => { const vis = l.slice(0, Math.max(0, reste)); reste -= l.length + 1; return <text key={i} x={x + 36} y={y + 26 + taille * 0.95 + i * taille * 1.1} fontFamily={BALOO} fontWeight={800} fontSize={taille} fill={couleur || E}>{vis}</text>; })}
		</g>
	);
};

/** une étiquette écrite à la main (elle s'écrit de gauche à droite), avec une flèche facultative vers `vers` */
export const NoteBh: React.FC<{x: number; y: number; texte: string; debut?: number; taille?: number; couleur?: string; align?: 'start' | 'middle' | 'end'; rot?: number; vers?: [number, number]; courbe?: number; max?: number}> = ({x, y, texte, debut = 0, taille = 42, couleur, align = 'start', rot = 0, vers, courbe = 0.25, max = 18}) => {
	const t = useTA(), th = useThemeBh(), c = couleur || th.encre;
	if (t < debut) return null;
	const L = lignesA(insec(texte), max), p = entreA(t, debut, debut + 0.2 + Math.min(0.6, texte.length * 0.018), 0, 1, Easing.linear);
	const larg = Math.max(...L.map((l) => l.length)) * taille * 0.52 + 20, haut = L.length * taille * 1.05;
	const x0 = align === 'start' ? x : align === 'middle' ? x - larg / 2 : x - larg;
	const id = `note-${Math.round(x)}-${Math.round(y)}-${Math.round(debut * 10)}`;
	let depart: [number, number] | null = null;
	if (vers) { const bas = vers[1] > y + haut / 2, droite = vers[0] > x0 + larg; depart = [droite ? x0 + larg + 8 : vers[0] < x0 ? x0 - 8 : x0 + larg / 2, bas ? y + haut + 4 : y - taille * 0.2]; if (droite || vers[0] < x0) depart[1] = y + haut / 2 - taille * 0.4; }
	return (
		<g transform={`rotate(${rot} ${x} ${y})`}>
			<defs><clipPath id={id}><rect x={x0 - 10} y={y - taille * 1.1} width={(larg + 20) * p} height={haut + taille} /></clipPath></defs>
			<g clipPath={`url(#${id})`}>{L.map((l, i) => <text key={i} x={align === 'start' ? x : align === 'middle' ? x : x} y={y + i * taille * 1.05} textAnchor={align} fontFamily={BALOO} fontWeight={800} fontSize={taille} fill={c}>{l}</text>)}</g>
			{vers && depart && <Fleche de={depart} a={vers} courbe={courbe} debut={debut + 0.15} duree={0.45} couleur={c} epaisseur={5} filtre="crayon-bh" />}
		</g>
	);
};

/** une onomatopée dans une étoile (« HIC ! », « BAM », « PAF ») qui claque à l'écran */
export const OnomatopeeBh: React.FC<{x: number; y: number; texte: string; debut?: number; taille?: number; couleur?: string; rot?: number; fin?: number}> = ({x, y, texte, debut = 0, taille = 1, couleur, rot = -10, fin}) => {
	const t = useTA(), th = useThemeBh();
	if (t < debut || (fin !== undefined && t > fin + 0.2)) return null;
	const k = ressortA(t, debut, 320, 10) * (fin !== undefined ? 1 - entreA(t, fin, fin + 0.2) : 1);
	const pts: string[] = [];
	for (let i = 0; i < 14; i++) { const r = i % 2 ? 58 : 92 + hasard(i) * 14, a = (i / 14) * Math.PI * 2; pts.push(`${Math.cos(a) * r * 1.25},${Math.sin(a) * r}`); }
	const w = Math.sin(t * 14) * 2, u = t - debut, enc = th.encre;
	return (
		<g transform={`translate(${x} ${y}) rotate(${rot + w}) scale(${k * taille * 1.3})`}>
			{u < 0.4 && <g stroke={enc} strokeWidth={8} strokeLinecap="round" opacity={1 - borne((u - 0.2) / 0.2)}>{Array.from({length: 10}).map((_, i) => { const an = (i / 10) * Math.PI * 2 + 0.3, r = 105 + 75 * pose(u / 0.28), l = 34 * (1 - borne(u / 0.4)); return <path key={i} d={`M ${Math.cos(an) * r * 1.2} ${Math.sin(an) * r} l ${Math.cos(an) * l} ${Math.sin(an) * l}`} />; })}</g>}
			<polygon points={pts.join(' ')} fill={couleur || '#ffd84d'} stroke={th.encre === '#f2efe4' ? '#1d1d1f' : th.encre} strokeWidth={6} strokeLinejoin="round" filter="url(#crayon-bh)" />
			<text x={0} y={14} textAnchor="middle" fontFamily="Lilita, sans-serif" fontSize={Math.min(44, 300 / Math.max(3, texte.length))} fill="#1d1d1f">{texte}</text>
		</g>
	);
};

/** entoure une zone d'un trait de feutre (comme un prof qui entoure la bonne réponse) */
export const EntoureBh: React.FC<{x: number; y: number; rx: number; ry: number; debut?: number; couleur?: string; epaisseur?: number}> = ({x, y, rx, ry, debut = 0, couleur, epaisseur = 8}) => {
	const th = useThemeBh(), N = 40, pts: string[] = [];
	for (let i = 0; i <= N; i++) { const a = -2.2 + (i / N) * Math.PI * 2.25, k = 1 + 0.06 * Math.sin(i * 0.9); pts.push(`${x + Math.cos(a) * rx * k} ${y + Math.sin(a) * ry * k}`); }
	return <Trace d={'M ' + pts.join(' L ')} debut={debut} duree={0.5} couleur={couleur || th.accent} epaisseur={epaisseur} filtre="crayon-bh" />;
};
/** barre une zone d'une grande croix */
export const BarreBh: React.FC<{x: number; y: number; w: number; h: number; debut?: number; couleur?: string}> = ({x, y, w, h, debut = 0, couleur}) => {
	const th = useThemeBh(), c = couleur || th.accent;
	return <g><Trace d={`M ${x} ${y} L ${x + w} ${y + h}`} debut={debut} duree={0.22} couleur={c} epaisseur={14} filtre="crayon-bh" /><Trace d={`M ${x + w} ${y} L ${x} ${y + h}`} debut={debut + 0.2} duree={0.22} couleur={c} epaisseur={14} filtre="crayon-bh" /></g>;
};
/** une grande coche (c'est juste !) */
export const CocheBh: React.FC<{x: number; y: number; s?: number; debut?: number; couleur?: string}> = ({x, y, s = 1, debut = 0, couleur = '#2f9e44'}) => (
	<g transform={`translate(${x} ${y}) scale(${s})`}><Trace d="M -60 0 L -15 45 L 70 -60" debut={debut} duree={0.35} couleur={couleur} epaisseur={18} filtre="crayon-bh" /></g>
);
/** souligne d'un trait ondulé */
export const SouligneBh: React.FC<{x: number; y: number; w: number; debut?: number; couleur?: string}> = ({x, y, w, debut = 0, couleur}) => {
	const th = useThemeBh(); let d = `M ${x} ${y}`;
	for (let i = 0; i < Math.round(w / 40); i++) d += ` q 10 -10 20 0 t 20 0`;
	return <Trace d={d} debut={debut} duree={0.4} couleur={couleur || th.accent} epaisseur={7} filtre="crayon-bh" />;
};

// ---------- les pictos dessinés ----------
type Part = {d: string; f?: string; w?: number; c?: string};
const etoile = (() => { const p: string[] = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 34 : 80, a = -Math.PI / 2 + (i * Math.PI) / 5; p.push(`${100 + Math.cos(a) * r} ${105 + Math.sin(a) * r}`); } return 'M ' + p.join(' L ') + ' Z'; })();
const rond = (cx: number, cy: number, r: number) => `M ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} Z`;
export const PICTOS_BH: Record<string, Part[]> = {
	coeur: [{d: 'M100 170 C 40 125 18 95 30 62 C 42 32 82 30 100 62 C 118 30 158 32 170 62 C 182 95 160 125 100 170 Z', f: '#ff6b81'}],
	cerveau: [{d: 'M60 150 C 25 150 15 115 30 95 C 15 75 30 45 55 45 C 60 25 90 20 105 35 C 120 20 150 25 155 45 C 180 45 190 75 175 95 C 190 115 175 150 145 150 C 130 165 115 160 100 150 C 85 160 70 162 60 150 Z', f: '#ffb4c2'}, {d: 'M100 38 L100 150 M55 75 C 70 70 75 85 65 95 M140 70 C 128 72 125 88 138 95 M50 120 C 65 112 78 125 70 135 M150 118 C 135 112 125 125 132 135', w: 5}],
	ampoule: [{d: 'M100 25 C 60 25 45 55 50 80 C 55 105 75 115 78 135 L 122 135 C 125 115 145 105 150 80 C 155 55 140 25 100 25 Z', f: '#ffe066'}, {d: 'M80 147 L120 147 M83 160 L117 160 M92 173 L108 173 M88 112 L95 86 L100 104 L105 86 L112 112', w: 6}],
	horloge: [{d: rond(100, 100, 75), f: '#ffffff'}, {d: 'M100 32 L100 44 M168 100 L156 100 M100 168 L100 156 M32 100 L44 100', w: 6}],
	reveil: [{d: rond(100, 110, 62), f: '#ff8a65'}, {d: 'M40 62 C 30 45 50 25 68 38 M160 62 C 170 45 150 25 132 38 M62 168 L50 185 M138 168 L150 185', w: 8}, {d: rond(100, 110, 46), f: '#ffffff', w: 5}],
	loupe: [{d: rond(85, 85, 55), f: '#cfefff'}, {d: 'M125 125 L175 175', w: 18}],
	eclair: [{d: 'M115 15 L55 110 L95 110 L80 185 L150 85 L108 85 L130 15 Z', f: '#ffd84d'}],
	goutte: [{d: 'M100 20 C 100 20 45 95 45 130 C 45 162 70 182 100 182 C 130 182 155 162 155 130 C 155 95 100 20 100 20 Z', f: '#7cc8ff'}],
	etoile: [{d: etoile, f: '#ffd84d'}],
	soleil: [{d: rond(100, 100, 40), f: '#ffd84d'}, {d: 'M100 20 L100 42 M100 158 L100 180 M20 100 L42 100 M158 100 L180 100 M43 43 L59 59 M141 141 L157 157 M157 43 L141 59 M59 141 L43 157', w: 8}],
	nuage: [{d: 'M55 145 C 22 145 18 108 45 98 C 40 66 76 52 96 72 C 106 44 148 46 152 78 C 182 76 188 114 166 128 C 172 142 158 148 146 145 Z', f: '#ffffff'}],
	maison: [{d: 'M55 90 L55 165 L145 165 L145 90', f: '#ffe8c2'}, {d: 'M35 100 L100 40 L165 100', w: 9}, {d: 'M88 165 L88 125 L112 125 L112 165 Z', f: '#c97b4a'}],
	terre: [{d: rond(100, 100, 75), f: '#5ab0f0'}, {d: 'M60 60 C 80 50 95 70 85 85 C 75 100 95 110 90 130 C 80 145 60 130 55 110 C 45 90 45 70 60 60 Z M120 45 C 140 50 160 70 155 90 C 140 95 125 80 120 65 Z M125 120 C 140 115 150 130 140 145 C 128 150 118 135 125 120 Z', f: '#57c27a', w: 5}],
	telephone: [{d: 'M65 20 H135 Q150 20 150 35 V165 Q150 180 135 180 H65 Q50 180 50 165 V35 Q50 20 65 20 Z', f: '#2b2d42'}, {d: 'M62 40 H138 V150 H62 Z', f: '#9fd8ff', w: 4}, {d: 'M92 165 L108 165', w: 6, c: '#ffffff'}],
	livre: [{d: 'M100 55 C 80 40 45 40 25 50 L25 155 C 45 145 80 145 100 160 C 120 145 155 145 175 155 L175 50 C 155 40 120 40 100 55 Z', f: '#ffffff'}, {d: 'M100 55 L100 160 M45 75 L82 72 M45 95 L82 92 M118 72 L155 75 M118 92 L155 95', w: 5}],
	euro: [{d: 'M140 55 C 125 40 95 35 75 55 C 55 75 55 125 75 145 C 95 165 125 160 140 145 M40 90 L118 90 M40 112 L112 112', w: 12}],
	argent: [{d: 'M25 60 H175 V145 H25 Z', f: '#a8e6a1'}, {d: rond(100, 102, 24), f: '#d9f5d4', w: 5}, {d: 'M42 75 L58 75 M142 130 L158 130', w: 5}],
	interrogation: [{d: 'M62 68 C 62 36 92 24 112 30 C 138 38 142 66 126 82 C 110 96 100 102 100 128', w: 14}, {d: rond(100, 162, 10), f: '#1d1d1f'}],
	exclamation: [{d: 'M100 28 L100 128', w: 16}, {d: rond(100, 162, 11), f: '#1d1d1f'}],
	poumons: [{d: 'M90 30 L90 85 Q90 95 75 100 M110 30 L110 85 Q110 95 125 100', w: 7}, {d: 'M75 95 C 45 80 25 110 25 140 C 25 170 45 178 70 175 C 88 172 92 160 92 140 C 92 115 90 100 75 95 Z', f: '#ffb4c2'}, {d: 'M125 95 C 155 80 175 110 175 140 C 175 170 155 178 130 175 C 112 172 108 160 108 140 C 108 115 110 100 125 95 Z', f: '#ffb4c2'}],
	estomac: [{d: 'M92 25 L92 58 C 92 75 72 80 66 100 C 56 140 88 178 130 162 C 166 148 172 106 152 96 C 136 88 126 104 116 100 C 106 96 110 70 110 55 L110 25', f: '#ffb4a2'}],
	os: [{d: 'M60 70 C 40 50 60 30 75 45 C 80 30 105 35 95 58 L 140 105 C 162 95 170 120 155 125 C 170 130 165 155 145 150 C 140 172 115 165 122 142 L 75 95 C 55 110 35 95 50 80 C 35 75 45 55 60 70 Z', f: '#fff8e6'}],
	dent: [{d: 'M60 50 C 60 30 85 30 100 40 C 115 30 140 30 140 50 C 140 85 130 100 128 140 C 126 170 112 170 108 140 C 105 120 95 120 92 140 C 88 170 74 170 72 140 C 70 100 60 85 60 50 Z', f: '#ffffff'}],
	microbe: [{d: 'M100 40 C 135 35 165 65 160 100 C 165 140 130 165 100 160 C 62 165 35 135 40 100 C 35 65 65 38 100 40 Z', f: '#9be38f'}, {d: 'M100 40 L100 18 M160 100 L182 100 M100 160 L100 182 M40 100 L18 100 M58 58 L42 42 M142 58 L158 42 M58 142 L42 158 M142 142 L158 158', w: 7}, {d: 'M75 90 L90 98 M125 90 L110 98 M80 125 Q100 112 120 125', w: 6}],
	fusee: [{d: 'M100 20 C 130 45 140 90 132 140 L 68 140 C 60 90 70 45 100 20 Z', f: '#ffffff'}, {d: rond(100, 82, 16), f: '#7cc8ff', w: 5}, {d: 'M68 112 L45 150 L70 145 M132 112 L155 150 L130 145', f: '#e63946', w: 6}, {d: 'M85 145 Q100 185 115 145', f: '#ffb02e', w: 5}],
	arbre: [{d: 'M90 185 L92 120 L108 120 L110 185', f: '#a0703a'}, {d: 'M100 20 C 140 20 165 55 155 85 C 175 105 160 140 130 135 C 115 150 85 150 70 135 C 40 140 25 105 45 85 C 35 55 60 20 100 20 Z', f: '#57c27a'}],
	cafe: [{d: 'M50 80 L60 160 Q62 172 75 172 H125 Q138 172 140 160 L150 80 Z', f: '#ffffff'}, {d: 'M148 95 C 182 95 182 138 142 138', w: 8}, {d: 'M80 30 C 70 45 90 52 80 68 M105 25 C 95 42 115 50 105 66 M128 30 C 118 45 138 52 128 68', w: 6}],
	lit: [{d: 'M25 150 L25 70 M175 150 L175 110 M25 120 H175 V140 H25 Z', f: '#9fd8ff'}, {d: 'M35 98 C 35 85 70 85 70 98 C 70 110 35 110 35 98 Z', f: '#ffffff', w: 5}],
	cadenas: [{d: 'M65 90 V65 C 65 25 135 25 135 65 V90', w: 12}, {d: 'M50 90 H150 V175 H50 Z', f: '#ffd84d'}, {d: 'M100 120 V145', w: 10}],
	pizza: [{d: 'M30 50 Q100 20 170 50 L100 185 Z', f: '#ffd27a'}, {d: 'M30 50 Q100 20 170 50', w: 14, c: '#d9883b'}, {d: rond(90, 75, 11) + ' ' + rond(120, 100, 10) + ' ' + rond(95, 125, 9), f: '#e63946', w: 4}],
	feu: [{d: 'M100 20 C 120 60 160 80 150 130 C 145 165 120 182 100 182 C 70 182 50 160 52 130 C 54 100 75 90 80 60 C 90 80 95 90 100 95 C 105 70 100 45 100 20 Z', f: '#ff8a3d'}, {d: 'M100 110 C 115 130 125 140 120 160 C 116 172 108 176 100 176 C 88 176 80 168 82 156 C 84 140 96 136 100 110 Z', f: '#ffd84d', w: 4}],
	zzz: [{d: 'M50 120 H90 L50 160 H90 M105 70 H135 L105 100 H135 M145 30 H170 L145 55 H170', w: 9}],
	oeil: [{d: 'M20 100 C 60 45 140 45 180 100 C 140 155 60 155 20 100 Z', f: '#ffffff'}, {d: rond(100, 100, 28), f: '#5ab0f0', w: 5}, {d: rond(100, 100, 12), f: '#1d1d1f', w: 2}],
	note: [{d: 'M98 150 L98 45 L152 32 L152 128', w: 9}, {d: rond(80, 150, 20) + ' ' + rond(134, 128, 20), f: '#1d1d1f', w: 4}],
	sablier: [{d: 'M55 25 H145 M55 175 H145', w: 10}, {d: 'M65 25 C 65 75 95 85 100 100 C 105 115 135 125 135 175 M135 25 C 135 75 105 85 100 100 C 95 115 65 125 65 175', w: 7}, {d: 'M78 60 H122 Q110 85 100 92 Q90 85 78 60 Z M72 170 Q100 130 128 170 Z', f: '#ffd27a', w: 3}],
	thermometre: [{d: 'M88 30 C 88 18 112 18 112 30 V120 C 132 132 130 172 100 174 C 70 172 68 132 88 120 Z', f: '#ffffff'}, {d: 'M100 60 V140', w: 12, c: '#e63946'}, {d: rond(100, 148, 16), f: '#e63946', w: 3}],
	batterie: [{d: 'M30 65 H160 V140 H30 Z', f: '#ffffff'}, {d: 'M160 88 H175 V117 H160', w: 8}, {d: 'M45 80 H85 V125 H45 Z', f: '#e63946', w: 4}],
	pomme: [{d: 'M100 60 C 70 40 30 55 35 100 C 40 150 75 180 100 165 C 125 180 160 150 165 100 C 170 55 130 40 100 60 Z', f: '#ff5d5d'}, {d: 'M100 60 C 98 45 102 32 112 22 M104 45 C 118 30 140 32 146 40 C 132 50 115 50 104 45 Z', f: '#57c27a', w: 6}],
	verre: [{d: 'M55 30 L68 175 H132 L145 30 Z', f: '#e6f7ff'}, {d: 'M60 80 L140 80 L132 172 H68 Z', f: '#7cc8ff', w: 3}],
	bulles: [{d: rond(70, 140, 22) + ' ' + rond(120, 95, 16) + ' ' + rond(90, 55, 11) + ' ' + rond(140, 40, 8), f: '#dff4ff', w: 5}],
	cible: [{d: rond(100, 100, 75), f: '#ffffff'}, {d: rond(100, 100, 50), f: '#e63946', w: 5}, {d: rond(100, 100, 25), f: '#ffffff', w: 5}],
};
/** un picto dessiné à la main (voir PICTOS_BH) qui se trace puis se colorie ; `s` = 1 → environ 200 px */
export const PictoBh: React.FC<{nom: string; x: number; y: number; s?: number; debut?: number; duree?: number; rot?: number; flotte?: boolean; couleur?: string}> = ({nom, x, y, s = 1, debut = 0, duree = 0.7, rot = 0, flotte = true, couleur}) => {
	const t = useTA(), th = useThemeBh();
	const parts = PICTOS_BH[nom];
	if (!parts || t < debut) return null;
	const uf = t - debut - duree, k = (0.85 + 0.15 * ressortA(t, debut, 200, 10)) * (uf > 0 && uf < 0.8 ? 1 + 0.13 * Math.exp(-6 * uf) * Math.sin(uf * 17) : 1);
	const dy = flotte ? Math.sin(t * 2.2 + x) * 6 : 0;
	const enc = th.encre;
	return (
		<g transform={`translate(${x} ${y + dy}) rotate(${rot + (flotte ? Math.sin(t * 1.6 + y) * 2 : 0)}) scale(${s * k}) translate(-100 -100)`}>
			{nom === 'ampoule' && t > debut + duree && <g stroke="#ffd84d" strokeWidth={8} strokeLinecap="round" opacity={0.6 + 0.4 * Math.sin(t * 8)}><path d="M100 -5 L100 8 M30 30 L42 42 M170 30 L158 42 M5 85 L20 85 M195 85 L180 85" /></g>}
			{parts.map((p, i) => {
				const n = parts.length, a = debut + (i / n) * duree, dd = duree / n + 0.1;
				const fill = p.f === '#1d1d1f' ? enc : i === 0 && couleur ? couleur : p.f;
				return <Trace key={i} d={p.d} debut={a} duree={dd} couleur={p.c || enc} epaisseur={p.w || 7} remplir={fill} remplirApres={a + dd * 0.6} filtre="crayon-bh" />;
			})}
			{nom === 'horloge' && t > debut + duree * 0.6 && <g stroke={enc} strokeWidth={8} strokeLinecap="round"><path d={`M100 100 L ${100 + Math.sin(t * 6) * 48} ${100 - Math.cos(t * 6) * 48}`} /><path d={`M100 100 L ${100 + Math.sin(t * 0.5) * 32} ${100 - Math.cos(t * 0.5) * 32}`} /></g>}
			{nom === 'reveil' && t > debut + duree * 0.6 && <g stroke={enc} strokeWidth={7} strokeLinecap="round"><path d={`M100 110 L ${100 + Math.sin(t * 5) * 34} ${110 - Math.cos(t * 5) * 34}`} /><path d="M100 110 L100 82" /></g>}
		</g>
	);
};

// ---------- schémas ----------
/** ce qui circule d'un point à l'autre d'un schéma (un signal, du sang, de l'argent) : des points lumineux qui suivent la même courbe que `Fleche` */
export const FluxBh: React.FC<{de: [number, number]; a: [number, number]; courbe?: number; debut?: number; fin?: number; nombre?: number; duree?: number; couleur?: string; taille?: number}> = ({de, a, courbe = 0.25, debut = 0, fin = 999, nombre = 3, duree = 0.9, couleur, taille = 17}) => {
	const t = useTA(), th = useThemeBh(), c = couleur || th.accent;
	if (t < debut || t > fin) return null;
	const cx = (de[0] + a[0]) / 2 - (a[1] - de[1]) * courbe, cy = (de[1] + a[1]) / 2 + (a[0] - de[0]) * courbe;
	return <g>{Array.from({length: nombre}).map((_, i) => {
		const u = (t - debut) / duree - i / nombre; if (u < 0) return null;
		const p = doux(u % 1), q = 1 - p, x = q * q * de[0] + 2 * q * p * cx + p * p * a[0], y = q * q * de[1] + 2 * q * p * cy + p * p * a[1], g = Math.sin((u % 1) * Math.PI);
		return <g key={i} transform={`translate(${x} ${y}) scale(${0.35 + 0.65 * g})`}><circle r={taille * 2.1} fill={c} opacity={0.22} /><circle r={taille} fill={c} stroke={th.encre} strokeWidth={5} /></g>;
	})}</g>;
};
/** une courbe qui se dessine sur deux axes (« ton énergie pendant la journée ») ; `points` = valeurs de 0 à 1 */
export const CourbeBh: React.FC<{x: number; y: number; w: number; h: number; points: number[]; debut?: number; duree?: number; axeX?: string; axeY?: string; couleur?: string; point?: string; coureur?: TenueBh}> = ({x, y, w, h, points, debut = 0, duree = 1.4, axeX, axeY, couleur, point, coureur}) => {
	const t = useTA(), th = useThemeBh(), c = couleur || th.accent;
	const P = points.map((v, i) => [x + (i / (points.length - 1)) * w, y + h - v * h] as [number, number]);
	let d = `M ${P[0][0]} ${P[0][1]}`;
	for (let i = 1; i < P.length; i++) { const [x0, y0] = P[i - 1], [x1, y1] = P[i], mx = (x0 + x1) / 2; d += ` C ${mx} ${y0} ${mx} ${y1} ${x1} ${y1}`; }
	const fin = P[P.length - 1], kp = ressortA(t, debut + 0.35 + duree);
	// la pointe du tracé : où elle est, et la pente à cet endroit
	const S: [number, number, number][] = [[P[0][0], P[0][1], 0]];
	for (let i = 1; i < P.length; i++) for (let j = 1; j <= 24; j++) {
		const u = j / 24, q = 1 - u, [x0, y0] = P[i - 1], [x1, y1] = P[i], mx = (x0 + x1) / 2, D = S[S.length - 1];
		const X = q * q * q * x0 + 3 * q * u * mx + u * u * u * x1, Y = (q * q * q + 3 * q * q * u) * y0 + (3 * q * u * u + u * u * u) * y1; S.push([X, Y, D[2] + Math.hypot(X - D[0], Y - D[1])]);
	}
	const pt = entreA(t, debut + 0.35, debut + 0.35 + duree, 0, 1, Easing.inOut(Easing.quad)), loin = pt * S[S.length - 1][2], js = Math.max(1, S.findIndex((s) => s[2] >= loin - 0.01)), A0 = S[js - 1], A1 = S[js], us = A1[2] > A0[2] ? (loin - A0[2]) / (A1[2] - A0[2]) : 1;
	const ptx = A0[0] + (A1[0] - A0[0]) * us, pty = A0[1] + (A1[1] - A0[1]) * us, pente = Math.atan2(A1[1] - A0[1], A1[0] - A0[0]) * 180 / Math.PI, court = pt > 0 && pt < 1;
	return (
		<g>
			<Trace d={`M ${x} ${y - 20} L ${x} ${y + h} L ${x + w + 20} ${y + h}`} debut={debut} duree={0.4} couleur={th.encre} epaisseur={7} filtre="crayon-bh" />
			<Trace d={d} debut={debut + 0.35} duree={duree} couleur={c} epaisseur={11} filtre="crayon-bh" />
			{axeY && <NoteBh x={x + 20} y={y - 10} texte={axeY} debut={debut + 0.2} taille={42} couleur={mele(th.doux, th.encre, 0.35)} />}
			{axeX && <NoteBh x={x + w} y={y + h + 56} texte={axeX} debut={debut + 0.3} taille={42} couleur={mele(th.doux, th.encre, 0.35)} align="end" />}
			{court && !coureur && <g transform={`translate(${ptx} ${pty}) rotate(${28 + Math.sin(t * 22) * 4})`} stroke={th.encre} strokeWidth={5} strokeLinejoin="round"><path d="M 0 0 L -15 -36 L -15 -170 L 15 -170 L 15 -36 Z" fill={th.surligne} /><path d="M 0 0 L -15 -36 L 15 -36 Z" fill={th.tete} /><path d="M -15 -170 L -15 -192 L 15 -192 L 15 -170 Z" fill="#ff8fa3" /></g>}
			{coureur && pt > 0 && <Bonhomme x={ptx} y={pty - 4} s={0.62} pose={[[0, 'court'], [debut + 0.35 + duree, 'bras_leves']]} humeur={[[0, 'content'], [debut + 0.35 + duree, 'rire']]} rot={Math.max(-26, Math.min(26, pente * 0.45)) * (court ? 1 : 0)} tenue={coureur} parle={false} entree="aucune" ombre={false} />}
			{point && <g transform={`translate(${fin[0]} ${fin[1]}) scale(${kp})`}><circle r={16} fill={c} stroke={th.encre} strokeWidth={5} /><text x={coureur ? 40 : 0} y={coureur ? 62 : -34} textAnchor={coureur ? 'end' : 'middle'} fontFamily={BALOO} fontWeight={800} fontSize={48} fill={c}>{point}</text></g>}
		</g>
	);
};
/** des barres dessinées qui montent l'une après l'autre */
export const BarresBh: React.FC<{x: number; y: number; w: number; h: number; valeurs: {nom: string; valeur: number; couleur?: string; pose?: PoseBh; humeur?: HumeurBh}[]; debut?: number; unite?: string; tenue?: TenueBh; ecart?: number}> = ({x, y, w, h, valeurs, debut = 0, unite = '', tenue, ecart = 0.35}) => {
	const t = useTA(), th = useThemeBh(), max = Math.max(...valeurs.map((v) => v.valeur)), n = valeurs.length, bw = (w / n) * 0.66, gens = valeurs.some((v) => v.pose), sg = Math.min(0.72, bw / 300);
	const C = [th.accent, th.surligne, '#7cc8ff', '#9be38f', '#c9a8ff'];
	return (
		<g>
			<Trace d={`M ${x - 10} ${y + h} L ${x + w + 10} ${y + h}`} debut={debut} duree={0.3} couleur={th.encre} epaisseur={7} filtre="crayon-bh" />
			{valeurs.map((v, i) => {
				const p = entreA(t, debut + 0.3 + i * ecart, debut + 0.9 + i * ecart, 0, 1, Easing.out(Easing.back(1.3))), bh = (v.valeur / max) * (h - (gens ? 480 * sg + 90 : 70)) * p, dedans = gens && bh > 90;
				const bx = x + (i + 0.5) * (w / n) - bw / 2;
				return <g key={i} opacity={p > 0 ? 1 : 0}>
					<path d={`M ${bx} ${y + h} L ${bx} ${y + h - bh} L ${bx + bw} ${y + h - bh} L ${bx + bw} ${y + h}`} fill={v.couleur || C[i % C.length]} stroke={th.encre} strokeWidth={7} strokeLinejoin="round" filter="url(#crayon-bh)" />
					<text x={bx + bw / 2} y={dedans ? y + h - bh + 74 : y + h - bh - 20} textAnchor="middle" fontFamily={BALOO} fontWeight={800} fontSize={60} fill={dedans && clarte(th.encre) > 0.6 ? '#1d1d1f' : th.encre} opacity={gens && !dedans ? 0 : 1}>{Math.round(v.valeur * Math.min(1, p))}{unite}</text>
					<text x={bx + bw / 2} y={y + h + 56} textAnchor="middle" fontFamily={BALOO} fontWeight={800} fontSize={Math.min(46, (w / n) / Math.max(4, v.nom.length) * 1.75)} fill={th.encre}>{v.nom}</text>
					{v.pose && <Bonhomme x={bx + bw / 2} y={y + h - bh - 6} s={sg} pose={v.pose} humeur={v.humeur || 'content'} tenue={tenue} parle={false} debut={debut + 0.3 + i * ecart} graine={i * 2} ombre={false} />}
				</g>;
			})}
		</g>
	);
};

// ---------- les mèmes dessinés ----------
type Case = {legende: string; texte?: string; humeur?: HumeurBh; pose?: PoseBh; picto?: string; tenue?: TenueBh};
/** une feuille posée devant ce qui n'est pas encore montré : hachurée, un « ? » qui s'impatiente, puis elle s'arrache d'un coup et tombe */
const FeuilleBh: React.FC<{x: number; y: number; w: number; h: number; arrache: number; n?: number}> = ({x, y, w, h, arrache, n = 0}) => {
	const t = useTA(), th = useThemeBh(), u = t - arrache;
	if (u > 0.75) return null;
	const part = u <= 0 ? 0 : file(u / 0.75), im = u > -0.7 && u <= 0 ? (u + 0.7) / 0.7 : 0, cx = x + w / 2, cy = y + h / 2, tr = Math.sin(t * 46) * 7 * im, c = n % 2 ? -1 : 1, clair = clarte(th.papier) > 0.6;
	return (
		<g transform={`translate(${cx + tr + c * 520 * part} ${cy + 1500 * part}) rotate(${c * 38 * part + tr * 0.12})`}>
			<path d={`M ${-w / 2} ${-h / 2} L ${w / 2} ${-h / 2 + 5} L ${w / 2 - 4} ${h / 2 - 2} L ${-w / 2 + 4} ${h / 2 - 5} Z`} fill={mele(th.papier, th.encre, clair ? 0.06 : 0.1)} stroke={th.encre} strokeWidth={7} strokeDasharray="26 18" strokeLinecap="round" />
			<g stroke={th.doux} strokeWidth={5} opacity={0.42}>{Array.from({length: Math.floor((w + h) / 74)}).map((_, i) => { const a = -w / 2 + 30 + i * 74, x0 = Math.min(w / 2 - 26, a), y0 = -h / 2 + 26 + Math.max(0, a - x0), y1 = Math.min(h / 2 - 26, y0 + (x0 + w / 2 - 26)); return y1 > y0 + 6 ? <path key={i} d={`M ${x0} ${y0} L ${x0 - (y1 - y0)} ${y1}`} /> : null; })}</g>
			<circle r={Math.min(118, h * 0.36)} fill={th.papier} stroke={th.encre} strokeWidth={7} />
			<text y={Math.min(118, h * 0.36) * 0.42} textAnchor="middle" fontFamily={BALOO} fontWeight={800} fontSize={Math.min(170, h * 0.5)} fill={th.encre} transform={`rotate(${Math.sin(t * 3 + n) * 9}) scale(${1 + 0.18 * im})`}>?</text>
		</g>
	);
};
/** « Ce que tu crois / La réalité » : deux cases de BD l'une sous l'autre ; la seconde est là dès le début, cachée sous une feuille qui s'arrache à `revele` */
export const MemeDeuxCases: React.FC<{haut: Case; bas: Case; revele?: number; fond?: string; tenue?: TenueBh}> = ({haut, bas, revele = 1.8, fond = 'papier', tenue}) => {
	const t = useTA();
	const cas = (c: Case, y0: number, debut: number, couleur: string, i: number) => {
		const k = i ? 1 : ressortA(t, debut, 170, 14), vu = i ? t >= debut : true;
		return (
			<g transform={`translate(540 ${y0 + 290}) scale(${0.9 + 0.1 * k}) translate(-540 ${-(y0 + 290)})`} opacity={i ? 1 : Math.min(1, k * 1.5)}>
				<path d={`M 60 ${y0} L 1020 ${y0 + 6} L 1016 ${y0 + 570} L 64 ${y0 + 566} Z`} fill="#ffffff" stroke="#1d1d1f" strokeWidth={9} strokeLinejoin="round" filter="url(#crayon-bh)" />
				{vu && <>
					<circle cx={250} cy={y0 + 330} r={205 * (i ? rebond((t - debut) / 0.5) : 1)} fill={couleur} opacity={0.5} />
					<g transform={`translate(84 ${y0 + 28}) rotate(-2)`}><rect width={c.legende.length * 25 + 60} height={74} rx={18} fill={couleur} stroke="#1d1d1f" strokeWidth={5} /><text x={30} y={52} fontFamily={BALOO} fontWeight={800} fontSize={44} fill="#1d1d1f">{c.legende.toUpperCase()}</text></g>
					<Bonhomme x={250} y={y0 + 548} s={0.84} pose={c.pose || 'repos'} humeur={i ? c.humeur || 'content' : [[0, c.humeur || 'content'], [revele + 0.3, 'perdu']]} parle={false} entree={i ? 'pop' : 'aucune'} debut={i ? debut : 0} tenue={c.tenue || tenue} graine={i * 3} />
					{c.texte && <NoteBh x={478} y={y0 + (c.picto ? 178 : 262)} texte={c.texte} debut={debut + (i ? 0.2 : 0.3)} taille={66} max={14} />}
					{c.picto && <PictoBh nom={c.picto} x={840} y={y0 + 425} s={1.15} debut={debut + 0.5} />}
				</>}
			</g>
		);
	};
	return (
		<PlanBh fond={fond} secousses={[revele + 0.05]}>
			{cas(haut, 184, 0, '#a8ecd0', 0)}
			{cas(bas, 784, revele, '#ffd84d', 1)}
			<FeuilleBh x={60} y={784} w={960} h={570} arrache={revele} />
		</PlanBh>
	);
};
/** « Le cerveau qui grandit » : 3 ou 4 niveaux d'idées ; le même cerveau tombe de niveau en niveau, plus gros et plus lumineux à chaque fois */
export const MemeCerveau: React.FC<{niveaux: string[]; ecart?: number; fond?: string}> = ({niveaux, ecart = 1.6, fond = 'papier'}) => {
	const t = useTA(), n = niveaux.length, H = 1180 / n, taille = (i: number) => (0.62 + 0.62 * (i / Math.max(1, n - 1))) * Math.min(1, H / 330), ic = Math.min(n - 1, Math.max(0, Math.floor(t / ecart)));
	const milieu = (i: number) => 184 + i * H + H / 2 - 4;
	return (
		<PlanBh fond={fond} secousses={niveaux.map((_, i) => i * ecart + 0.3).slice(1)}>
			{niveaux.map((txt, i) => {
				const debut = i * ecart, y0 = 184 + i * H, L = lignesA(txt, 14), dernier = i === n - 1, ouvert = t >= debut;
				return (
					<g key={i}>
						<path d={`M 50 ${y0 + 4} L 1030 ${y0} L 1026 ${y0 + H - 18} L 54 ${y0 + H - 14} Z`} fill={dernier ? '#fff3b0' : '#ffffff'} stroke="#1d1d1f" strokeWidth={8} strokeLinejoin="round" filter="url(#crayon-bh)" />
						{ouvert && <NoteBh x={92} y={y0 + H / 2 - (L.length - 1) * (dernier ? 39 : 36) + 16} texte={txt} debut={debut + 0.15} taille={dernier ? 74 : 68} max={14} />}
						{ouvert && i < ic && <g opacity={0.32}><PictoBh nom="cerveau" x={808} y={milieu(i)} s={taille(i)} debut={-9} flotte={false} /></g>}
					</g>
				);
			})}
			{niveaux.map((_, i) => i ? <FeuilleBh key={i} x={50} y={184 + i * H} w={980} h={H - 16} arrache={i * ecart} n={i} /> : null)}
			{(() => {
				// le cerveau du moment : il tombe du niveau d'avant, s'écrase un peu, et s'allume
				const debut = ic * ecart, u = t - debut, chute = ic ? borne(u / 0.3) : 1, y = ic ? milieu(ic - 1) + (milieu(ic) - milieu(ic - 1)) * chute * chute : milieu(0), s = ic ? taille(ic - 1) + (taille(ic) - taille(ic - 1)) * pose(u / 0.5) : taille(0) * pose((u + 0.1) / 0.4);
				const v = u - 0.3, ec = ic && v > 0 && v < 0.9 ? 0.24 * Math.exp(-5 * v) * Math.cos(v * 16) : 0, lum = ic / Math.max(1, n - 1), feu = ic ? borne(v / 0.25) : 0, R0 = 118 * s;
				return (
					<g transform={`translate(808 ${y})`}>
						{feu > 0 && <circle r={R0 * (1.1 + 0.34 * lum) * feu * (1 + 0.05 * Math.sin(t * 6))} fill="#ffd84d" opacity={0.3 + 0.4 * lum} />}
						{feu > 0 && lum > 0.45 && Array.from({length: 12}).map((_, j) => { const a = (j / 12) * Math.PI * 2 + t * 0.7, r = R0 * (1.32 + 0.1 * Math.sin(t * 7 + j * 2)), l = R0 * (0.22 + 0.24 * lum) * feu; return <path key={j} d={`M ${Math.cos(a) * r} ${Math.sin(a) * r} l ${Math.cos(a) * l} ${Math.sin(a) * l}`} stroke="#ffb02e" strokeWidth={9} strokeLinecap="round" />; })}
						<g transform={`scale(${1 + ec * 0.8} ${1 - ec})`}><PictoBh nom="cerveau" x={0} y={0} s={s} debut={-9} flotte={false} /></g>
					</g>
				);
			})()}
		</PlanBh>
	);
};
/** la tête en très gros, avec une légende de mème en haut (« QUAND… ») et une en bas : la réaction qui fait rire */
export const MemeReaction: React.FC<{haut: string; bas?: string; humeur?: HumeurBh; tenue?: TenueBh; fond?: string; basDebut?: number; parle?: boolean}> = ({haut, bas, humeur = 'choc', tenue, fond = 'papier', basDebut = 1, parle = false}) => {
	const t = useTA(), tv = useTempsVideo(), th = PAPIERS_BH[fond] || PAPIERS_BH.papier, k = ressortA(t, 0, 260, 11), kb = ressortA(t, basDebut, 260, 12), ub = bas ? t - basDebut : -1, ec = ub > 0 && ub < 0.8 ? 0.12 * Math.exp(-6 * ub) * Math.sin(ub * 20) : 0;
	const texte = (s: string, y: number, kk: number) => (
		<AbsoluteFill style={{alignItems: 'center', paddingTop: y, pointerEvents: 'none'}}>
			<div style={{width: y > 800 ? 830 : 980, textAlign: 'center', fontFamily: 'Inter, sans-serif', fontWeight: 900, fontSize: 78, lineHeight: 1.05, textTransform: 'uppercase', color: '#fff', WebkitTextStroke: '9px #111', paintOrder: 'stroke fill', letterSpacing: 1, transform: `scale(${0.8 + 0.2 * kk})`, opacity: Math.min(1, kk * 1.5)} as React.CSSProperties}>{insec(s)}</div>
		</AbsoluteFill>
	);
	return (
		<AbsoluteFill>
			<PlanBh fond={fond} zoom={[[0, 1.18], [0.2, 1], [basDebut, bas ? 1.07 : 1]]} vers={[540, 860]} secousses={bas ? [0.05, basDebut] : [0.05]} lavis={false}>
				<g transform={`translate(540 905) rotate(${t * 5})`} fill={mele(th.papier, th.surligne, clarte(th.papier) > 0.6 ? 0.62 : 0.2)}>{Array.from({length: 14}).map((_, i) => { const a = (i / 14) * Math.PI * 2, b = a + 0.2; return <path key={i} d={`M ${Math.cos(a) * 250} ${Math.sin(a) * 250} L ${Math.cos(a - 0.03) * 1500} ${Math.sin(a - 0.03) * 1500} L ${Math.cos(b + 0.03) * 1500} ${Math.sin(b + 0.03) * 1500} L ${Math.cos(b) * 250} ${Math.sin(b) * 250} Z`} />; })}</g>
				<g transform={`translate(540 905) scale(${2.7 * (0.7 + 0.3 * k) * (1 + ec)} ${2.7 * (0.7 + 0.3 * k) * (1 - ec)}) rotate(${Math.sin(t * 2) * 2 + ec * 40})`} filter="url(#crayon-bh)">
					<TeteBh humeur={humeur} tenue={tenue} t={t} o={parle ? boucheA(tv) : 0} />
				</g>
			</PlanBh>
			{texte(haut, 190, k)}
			{bas && t >= basDebut && texte(bas, 1184, kb)}
		</AbsoluteFill>
	);
};
