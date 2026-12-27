// Format « Les explications en bonhommes et en mèmes » (refait en 3.34) : une animation image par image, filmée d'en haut. Une vraie feuille
// est posée sur un vrai bureau ; les schémas s'y tracent au feutre (à la craie sur une ardoise), et un petit personnage en volume vit
// l'explication dessus, avec les vrais objets dont on parle. Rien ne brille derrière les choses : ce sont les matières qui font l'image.
// Tout est en SVG dans <PlanBh> (1080 × 1920) : le « sculpteur » (argile.js) donne son volume à chaque forme, dans la matière de la chaîne ;
// ce qui est écrit ou tracé sur la feuille reste de l'encre (`data-argile="encre"`, ou "craie"). La recette : recettes/styles/bonhommes.md.
import React, {useContext} from 'react';
import {AbsoluteFill, Easing, staticFile, useCurrentFrame} from 'remotion';
import {BALOO, Crayon, EncreCtx, Fleche, MANUSCRITE, Trace, boucheA, entreA, etat, hasard, insec, lignesA, ressortA, useTA, useTempsVideo, usePolicesA, val, voyelleA, type Anime, type Suite} from './trait';
import {poserTitre} from '../gestes';
import {POLICE_TITRE} from '../identite';
import {pousse} from '../mouvement';
import {Argile, ObjetDessin} from '../pate';
import {fichierEmo, melange, ombree, usePolice} from '../relief';
import {OBJETS} from '../univers';
import {borne, clarte, doux, file, motsForts, pose, rebond, siClair, useArrivee, useDureePlan, useTempsFilm} from '../vie';
import {choisi, signaler} from '../absents';

// ---------- les papiers et leurs bureaux ----------
export type ThemeBh = {papier: string; encre: string; tete: string; accent: string; surligne: string; doux: string; motif: 'points' | 'carreaux' | 'lignes' | 'craie' | 'aucun'};
export const PAPIERS_BH: Record<string, ThemeBh> = {
	papier: {papier: '#fbf6ea', encre: '#1d1d1f', tete: '#fff8ec', accent: '#e63946', surligne: '#ffd84d', doux: '#b9b2a2', motif: 'points'},
	cahier: {papier: '#fdfdf6', encre: '#1f2a44', tete: '#fff8ec', accent: '#e4572e', surligne: '#a8ecd0', doux: '#9fb0c8', motif: 'carreaux'},
	ardoise: {papier: '#22372e', encre: '#f2efe4', tete: '#fff5e4', accent: '#ffb0a3', surligne: '#d9c34a', doux: '#6f8a7e', motif: 'craie'},
	kraft: {papier: '#e8d1aa', encre: '#2a1d12', tete: '#fff8ea', accent: '#c0392b', surligne: '#fff09a', doux: '#b0946a', motif: 'aucun'},
	nuit: {papier: '#141a2e', encre: '#eef1ff', tete: '#fff6ea', accent: '#ff7a90', surligne: '#6c5cff', doux: '#4a5680', motif: 'points'},
	rose: {papier: '#ffeef1', encre: '#2b1b22', tete: '#fff8f2', accent: '#7b2cbf', surligne: '#ffc2d4', doux: '#d7a9b5', motif: 'lignes'},
	plan: {papier: '#1d4b86', encre: '#eaf3ff', tete: '#fff8ec', accent: '#ffd23f', surligne: '#3f7fd0', doux: '#6f9ad0', motif: 'carreaux'},
};
const ThemeCtx = React.createContext<ThemeBh>(PAPIERS_BH.papier);
export const useThemeBh = () => useContext(ThemeCtx);
/** le visage est toujours clair (un blanc chaud : ses ombres restent vivantes, jamais grises) et ses traits toujours sombres, quel que soit le papier */
const NOIR = '#1d1d1f', BRUN = '#5b3524', peau = (th: ThemeBh) => melange(clarte(th.tete) > 0.6 ? th.tete : '#fff5e4', '#ffd3a0', 0.5), fonce = (th: ThemeBh) => (clarte(th.encre) > 0.6 ? NOIR : th.encre);

/** chaque papier est posé sur son bureau à lui (public/objets/bureau-*.webp, une vraie photo de l'atelier 3D). `d` : le contour de la feuille, en points
 *  de l'écran, pour la faire glisser ; `dessus` : ce qui est posé dessus et ne bouge pas avec elle ; `haut` : un cahier à spirale, sa page se tourne */
const bord = (x0: number, y0: number, x1: number, y1: number) => `M${x0} ${y0}H${x1}V${y1}H${x0}Z`, cercle = (x: number, y: number, r: number) => `M${x - r} ${y}A${r} ${r} 0 1 1 ${x + r} ${y}A${r} ${r} 0 1 1 ${x - r} ${y}Z`;
const FEUILLES: Record<string, {d: string; dessus?: string; haut?: number}> = {
	papier: {d: bord(27, 103, 1053, 1560), dessus: cercle(1094, -30, 222)},
	cahier: {d: bord(27, 138, 1053, 1560), haut: 138},
	ardoise: {d: bord(9, 71, 1071, 1592)},
	kraft: {d: `${bord(25, 102, 1055, 1560)}M113 48L153 91L27 210L-13 168ZM921 91L960 48L1094 168L1054 210ZM20 1457L152 1576L112 1616L-16 1499ZM1050 1457L1095 1499L960 1616L922 1576Z`},
	nuit: {d: bord(27, 103, 1053, 1560), dessus: cercle(216, 96, 42)},
	rose: {d: bord(27, 103, 1053, 1560)},
	plan: {d: bord(21, 56, 1059, 1610)},
};
const NOMS = new Map(Object.entries(PAPIERS_BH).map(([n, th]) => [th, n]));
/** le bureau d'un papier ; un papier donné par le client prend le plus proche, teinté à sa couleur */
const bureauDe = (th: ThemeBh) => NOMS.get(th) || (clarte(th.papier) > 0.6 ? (th.motif === 'carreaux' ? 'cahier' : th.motif === 'lignes' ? 'rose' : 'papier') : th.motif === 'craie' ? 'ardoise' : th.motif === 'carreaux' ? 'plan' : 'nuit');
/** où poser un objet du sujet sur chaque bureau (le milieu, la taille, l'angle) : sur le bois, jamais sur ce qui est écrit */
const POSES_OBJETS: Record<string, [number, number, number, number][]> = {
	papier: [[1000, 1640, 190, 14], [84, 1618, 180, -16]], cahier: [[92, 1770, 190, -12], [540, 1836, 180, 9]], ardoise: [[560, 1690, 170, 10], [60, 1680, 180, -12]], kraft: [[540, 1700, 190, -9], [930, 1760, 190, 14]],
	nuit: [[540, 1812, 190, 8], [64, 1626, 170, -14]], rose: [[540, 1672, 180, -9], [70, 1640, 170, 12]], plan: [[92, 1690, 180, -12], [540, 1850, 170, 10]],
};
const Bureau: React.FC<{nom: string}> = ({nom}) => <image data-argile="plat" href={staticFile(`objets/bureau-${nom}.webp`)} x={-40} y={-71} width={1160} height={2062} preserveAspectRatio="none" />;

/** le titre d'un plan, en lettres modelées posées sur la feuille ; le bout surligné reçoit un coup de feutre fluo dessous. Il ne suit pas la caméra */
const TitreBh: React.FC<{texte: string; surligne?: string; debut: number; y: number; taille: number}> = ({texte, surligne, debut, y, taille}) => {
	usePolice(POLICE_TITRE);
	const f = useCurrentFrame() / 30, film = useTempsFilm(), th = useThemeBh(), encre = useContext(EncreCtx), craie = encre === 'craie';
	// le premier plan de la vidéo : le titre est déjà écrit en entier à l'image 0 (c'est elle qu'on voit avant de lancer)
	const t = f - debut + (film - f < 0.02 && debut < 0.32 ? 2 : 0), S = insec(texte).split('\n').map((l) => l.split(/\s+/).filter(Boolean)).filter((l) => l.length), n = S.length > 1 ? 1 : texte.length > 24 ? 2 : 1;
	if (t < 0 || !S.length) return null;
	let px = taille; for (const M of S) px = Math.min(px, poserTitre(M, taille, 936, n).px); if (S.length === 1 && px < 72 && n === 1) px = Math.min(taille, poserTitre(S[0], taille, 936, 2).px);
	const tout = S.flat(), F = motsForts(tout, surligne ? [surligne] : []); let rang = 0, r = 0;
	const L = S.flatMap((M) => { const a = rang; rang += M.length; return poserTitre(M, px, 936, 3).L.map((l) => ({y: y + (r++ + 0.86) * px * 1.12, l: l.map((o) => ({...o, i: o.i + a, m: M[o.i], fort: F.has(o.i + a)}))})); });
	return <>{L.map((l, k) => {
		const G: {x0: number; x1: number; i: number}[] = []; for (const o of l.l) if (o.fort) { const D = G[G.length - 1]; if (D && D.i === o.i - 1) { D.x1 = o.x + o.l / 2; D.i = o.i; } else G.push({x0: o.x - o.l / 2, x1: o.x + o.l / 2, i: o.i}); }
		return <g key={k} transform={`translate(540 ${l.y.toFixed(1)})`}>
			{G.map((g, j) => { const p = doux((t - 0.24 - 0.05 * l.l[0].i) / 0.38), a = g.x0 - px * 0.16, b = g.x1 + px * 0.18; return p > 0 && <path key={j} data-argile={encre || 'plat'} transform={`translate(${a.toFixed(1)} 0) scale(${p.toFixed(3)} 1)`} d={`M0 ${-px * 0.6}L${b - a} ${-px * 0.66}L${b - a + px * 0.07} ${px * 0.1}L${-px * 0.05} ${px * 0.17}Z`} fill={th.surligne} opacity={craie ? 0.62 : 1} />; })}
			{l.l.map((o) => { const u = t - o.i * 0.05; if (u < 0) return null; const q = rebond(u / 0.4, 1.8); return <text key={o.i} textAnchor="middle" fontFamily={POLICE_TITRE} fontSize={px} fill={th.encre} transform={`translate(${o.x.toFixed(1)} ${((1 - q) * px * 0.45).toFixed(1)}) rotate(${((1 - q) * (o.i % 2 ? 8 : -8)).toFixed(2)}) scale(${(0.35 + 0.65 * q).toFixed(3)})`}>{o.m}</text>; })}
		</g>;
	})}</>;
};

/**
 * Un plan dessiné : une feuille sur un bureau. Les enfants sont en SVG (coordonnées 1080 × 1920). `titre` en haut, `surligne` = le bout à surligner.
 * `zoom` : la caméra (1, ou des images clés [[temps, valeur], …]) ; `vers` : le point sur lequel elle avance. `secousses` : secondes où l'image tremble.
 * Un nouveau plan = une nouvelle feuille qui glisse par-dessus la précédente (une page qui se tourne pour `cahier`) ; le bureau, lui, ne bouge pas.
 * `deco={false}` : pas d'objet du sujet posé à côté de la feuille. (`lavis`, du temps des fonds peints, ne sert plus.)
 */
export const PlanBh: React.FC<{fond?: string | ThemeBh; titre?: string; surligne?: string; titreDebut?: number; titreY?: number; titreTaille?: number; zoom?: Anime; vers?: [number, number]; secousses?: number[]; deco?: boolean; lavis?: boolean; children?: React.ReactNode}> = ({fond = 'papier', titre, surligne, titreDebut = 0, titreY = 190, titreTaille = 92, zoom, vers = [540, 820], secousses = [], deco = true, children}) => {
	usePolicesA();
	const th = typeof fond === 'string' ? choisi('PlanBh', PAPIERS_BH, fond, 'papier') : fond, nom = bureauDe(th), F = FEUILLES[nom], t = useTA(), long = useDureePlan(), arr = useArrivee(0.6), clair = clarte(th.papier) > 0.6, film = useTempsFilm(), f = useCurrentFrame() / 30;
	// 3.34 : sans `zoom`, le plan se recadre tout seul toutes les 2 secondes, avec une lente avancée ; avec `zoom`, la caméra demandée garde une petite dérive
	const pas = 2.2, der = Math.max(0, Math.floor((long - 1) / pas)), ic = Math.min(der, Math.floor(t / pas)), CADRES = [1, 1.055, 1.012, 1.065], ca = CADRES[Math.max(0, ic - 1) % 4], cb = CADRES[ic % 4];
	const z = Math.max(1, zoom === undefined ? (ca + (cb - ca) * (ic ? pose((t - ic * pas) / 0.4) : 1)) * (1 + pousse(t, 0.012, 0.03)) : val(zoom, t, 1, 0.6) * (1 + pousse(t, 0.024, 0.075)));
	let sx = Math.sin(t * 0.8) * 5, sy = Math.cos(t * 0.6) * 4;
	for (const s of secousses) if (t >= s && t < s + 0.4) { const a = (1 - (t - s) / 0.4) * 18; sx += (hasard(Math.floor(t * 30)) - 0.5) * a * 2; sy += (hasard(Math.floor(t * 30) + 7) - 0.5) * a * 2; }
	const e = 1 - arr.k, bouge = e > 0.002, glisse = bouge && !F.haut, dx = 1080 * e * arr.sens, sien = !NOMS.has(th), N = Math.round((film - f) * 3), P = POSES_OBJETS[nom], q = P[N % P.length];
	const teinte = sien ? <path data-argile={clair ? 'encre' : 'plat'} d={F.d} fill={th.papier} opacity={clair ? 1 : 0.82} /> : null;
	return (
		<ThemeCtx.Provider value={th}><EncreCtx.Provider value={clair ? 'encre' : 'craie'}>
			<AbsoluteFill {...siClair(clair)} style={{background: th.papier}}>
				<Argile viewBox="0 0 1080 1920" largeur={1080} hauteur={1920} fixe fond={th.papier}>
					<defs>
						<Crayon id="crayon-bh" force={6} vivant={false} /><Crayon id="crayon-bh-fort" force={10} vivant={false} />
						<clipPath id="bh-feuille"><path d={F.d} /></clipPath>{F.dessus && <clipPath id="bh-dessus"><path d={F.dessus} /></clipPath>}<clipPath id="bh-coin"><path d={bord(20, 60, 240, 236)} /></clipPath>
					</defs>
					<g transform={`translate(${(vers[0] + sx).toFixed(2)} ${(vers[1] + sy).toFixed(2)}) scale(${z.toFixed(4)}) translate(${-vers[0]} ${-vers[1]})`}>
						<Bureau nom={nom} />{!glisse && teinte}
						{deco && OBJETS.length > 0 && <g data-bloc="20" transform={`translate(${q[0]} ${q[1]}) rotate(${q[3]})`}><ObjetDessin e={OBJETS[N % OBJETS.length]} x={0} y={0} taille={q[2]} /></g>}
						<g transform={glisse ? `translate(${(540 + dx).toFixed(1)} 900) rotate(${(7 * e * arr.sens).toFixed(2)}) translate(-540 -900)` : undefined}>
							{glisse && <>
								<path data-argile="plat" d={bord(30, 116, 1062, 1582)} fill="#1a0a08" opacity={0.34} style={{filter: 'blur(11px)'}} />
								<g clipPath="url(#bh-feuille)"><Bureau nom={nom} />{nom === 'papier' && <g transform="matrix(-1 0 0 1 1080 0)"><g clipPath="url(#bh-coin)"><Bureau nom={nom} /></g></g>}{teinte}</g>
							</>}
							{children}
						</g>
						{glisse && F.dessus && <g clipPath="url(#bh-dessus)"><Bureau nom={nom} /></g>}
						{bouge && F.haut && <>
							<path data-argile="plat" d={bord(30, F.haut, 1050, F.haut + (1560 - F.haut) * e + 34)} fill="#1a0a08" opacity={0.3} style={{filter: 'blur(12px)'}} />
							<g transform={`translate(0 ${F.haut}) scale(1 ${e.toFixed(4)}) translate(0 ${-F.haut})`}><g clipPath="url(#bh-feuille)"><Bureau nom={nom} />{teinte}</g><path data-argile="plat" d={F.d} fill="#2a1a10" opacity={0.2 * (1 - e)} /></g>
						</>}
					</g>
					{titre && <TitreBh texte={titre} surligne={surligne} debut={titreDebut} y={titreY} taille={titreTaille} />}
				</Argile>
			</AbsoluteFill>
		</EncreCtx.Provider></ThemeCtx.Provider>
	);
};

// ---------- les poses et les humeurs ----------
export type PoseBh = 'repos' | 'explique' | 'montre' | 'montre_bas' | 'bras_leves' | 'choc' | 'pense' | 'haussement' | 'bras_croises' | 'tete_mains' | 'salut' | 'poing' | 'marche' | 'court' | 'saute';
export type HumeurBh = 'content' | 'neutre' | 'choc' | 'triste' | 'fache' | 'malin' | 'perdu' | 'rire' | 'blase' | 'amoureux' | 'ko' | 'peur';
export type TenueBh = {cheveux?: 'aucun' | 'meche' | 'pics' | 'longs' | 'chignon' | 'boucles'; chapeau?: 'aucun' | 'casquette' | 'beret' | 'haut_de_forme' | 'couronne' | 'toque' | 'bonnet'; lunettes?: boolean; noeud?: boolean; couleur?: string};
// angles en degrés : 0 = vers le bas, 90 = vers la droite de l'écran, 180 = vers le haut, -90 = vers la gauche.
// d / g = bras droit / gauche de l'écran : [haut du bras, avant-bras] ; jd / jg = jambes ; pench = le corps penche ; tete = la tête penche
type Angles = {d: [number, number]; g: [number, number]; jd: number; jg: number; pench: number; tete: number};
const A = (d: [number, number], g: [number, number], o: Partial<Angles> = {}): Angles => ({d, g, jd: 16, jg: -16, pench: 0, tete: 0, ...o});
const POSES: Record<PoseBh, Angles> = {
	repos: A([18, 8], [-18, -8]),
	explique: A([75, 128], [-55, 43]),
	montre: A([118, 120], [-55, 43], {tete: 6}),
	montre_bas: A([72, 76], [-55, 43], {tete: -4}),
	bras_leves: A([142, 168], [-142, -168], {jd: 22, jg: -22}),
	choc: A([118, 184], [-118, -184], {pench: -5, jd: 20, jg: -20}),
	pense: A([58, -142], [-25, -6], {tete: 8}),
	haussement: A([52, 118], [-52, -118], {tete: -7}),
	bras_croises: A([25, -84], [-25, 78], {tete: -4}),
	tete_mains: A([130, -165], [-130, 165], {tete: 0}),
	salut: A([150, 160], [-18, -8]),
	poing: A([100, 175], [-20, -10], {pench: 3}),
	marche: A([18, 8], [-18, -8]),
	court: A([60, 150], [-50, 20], {pench: 10}),
	saute: A([146, 168], [-146, -168], {jd: 30, jg: -30}),
};
const lerpA = (a: Angles, b: Angles, k: number): Angles => ({
	d: [a.d[0] + (b.d[0] - a.d[0]) * k, a.d[1] + (b.d[1] - a.d[1]) * k], g: [a.g[0] + (b.g[0] - a.g[0]) * k, a.g[1] + (b.g[1] - a.g[1]) * k],
	jd: a.jd + (b.jd - a.jd) * k, jg: a.jg + (b.jg - a.jg) * k, pench: a.pench + (b.pench - a.pench) * k, tete: a.tete + (b.tete - a.tete) * k,
});
/** 3.34 : un geste prend un peu d'élan en arrière, file, dépasse, puis se pose (0 = la pose d'avant, 1 = la nouvelle) */
const elan = (t: number, d = 0.5) => { const u = t / d; if (u <= 0) return 0; if (u >= 1) return 1; if (u < 0.18) return -0.1 * Math.sin((u / 0.18) * Math.PI); const v = (u - 0.18) / 0.82; return 1 - Math.exp(-5.2 * v) * Math.cos(v * 8.2); };
const rad = (d: number) => (d * Math.PI) / 180;
const vec = (a: number, l: number): [number, number] => [Math.sin(rad(a)) * l, Math.cos(rad(a)) * l];

// ---------- la tête ----------
type P2 = [number, number];
/** le morceau d'une courbe entre `a` et `b` (de 0 à 1) : la langue suit le bord de la bouche, une manche suit le bras */
const morceau = (P: P2[], a: number, b: number): P2[] => {
	const fleur = (U: number[]) => { let Q = P; for (const u of U) Q = Q.slice(1).map((q, i) => [Q[i][0] + (q[0] - Q[i][0]) * u, Q[i][1] + (q[1] - Q[i][1]) * u] as P2); return Q[0]; };
	const n = P.length - 1; return Array.from({length: n + 1}, (_, i) => fleur([...Array(n - i).fill(a), ...Array(i).fill(b)]));
};
const pt = (p: P2) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
/** la bouche de chaque humeur : sa hauteur, sa demi-largeur, la lèvre du haut et celle du bas au repos, ce qu'elle ouvre en parlant ; `trait` = la bouche fermée */
const BOUCHES: Record<HumeurBh, {y: number; l: number; h: number; b: number; ouvre: number; trait?: string}> = {
	content: {y: 23, l: 33, h: -7, b: 25, ouvre: 28}, amoureux: {y: 24, l: 28, h: -6, b: 22, ouvre: 24}, rire: {y: 15, l: 41, h: -8, b: 62, ouvre: 12},
	choc: {y: 38, l: 15, h: 19, b: 25, ouvre: 9}, peur: {y: 38, l: 17, h: 12, b: 18, ouvre: 12}, triste: {y: 45, l: 20, h: 13, b: 1, ouvre: 18, trait: 'M-24 46Q0 27 24 46'},
	neutre: {y: 32, l: 20, h: 3, b: 5, ouvre: 30, trait: 'M-20 33Q0 41 20 33'}, malin: {y: 30, l: 27, h: -6, b: 9, ouvre: 26, trait: 'M-25 35Q8 47 29 22'}, perdu: {y: 38, l: 15, h: 5, b: 5, ouvre: 20, trait: 'M-27 39q9-10 18 0t18 0t18 0'},
	blase: {y: 36, l: 18, h: 2, b: 4, ouvre: 20, trait: 'M-21 37L21 33'}, ko: {y: 36, l: 20, h: 5, b: 6, ouvre: 16, trait: 'M-25 37q8-9 16 0t16 0t16 0'}, fache: {y: 24, l: 31, h: 0, b: 0, ouvre: 0},
};
const noms = <T extends string>(liste: Record<T, unknown>) => Object.fromEntries(Object.keys(liste).map((n) => [n, n])) as Record<string, T>;
const NOMS_HUMEURS = noms(BOUCHES), NOMS_POSES = noms(POSES);   // une pose ou une humeur inconnue est dite, puis remplacée partout de la même façon
const SOURCILS: Record<HumeurBh, [string, string]> = {
	content: ['M-50-46Q-32-57-13-48', 'M13-48Q32-57 50-46'], rire: ['M-50-46Q-32-59-13-48', 'M13-48Q32-59 50-46'], amoureux: ['M-48-50Q-32-59-14-50', 'M14-50Q32-59 48-50'],
	choc: ['M-53-60Q-32-74-13-62', 'M13-62Q32-74 53-60'], peur: ['M-54-46L-15-62', 'M15-62L54-46'], triste: ['M-49-37L-15-50', 'M15-50L49-37'], fache: ['M-52-46L-11-27', 'M11-27L52-46'],
	malin: ['M-51-47Q-32-56-12-47', 'M12-34L49-45'], perdu: ['M-55-55Q-32-70-11-57', 'M14-34L45-39'], blase: ['M-47-37L-13-36', 'M13-36L47-37'], neutre: ['M-47-45L-15-47', 'M15-47L47-45'], ko: ['M-50-38L-16-46', 'M16-46L50-38'],
};
const COEUR = 'M0 14C-26-3-21-24-9-22C-3-21 0-15 0-11C0-15 3-21 9-22C21-24 26-3 0 14Z', LARME = 'M0-14C0-14-10 2-10 8C-10 14-5 18 0 18C5 18 10 14 10 8C10 2 0-14 0-14Z';
/** les cheveux : derrière la tête, puis dessus */
const CHEVEUX: Record<string, {fond?: string; dessus?: string; boucles?: P2[]}> = {
	meche: {dessus: 'M-40-73C-62-100-38-134-2-130C34-128 48-100 29-88C25-101 9-107 0-97C10-95 17-86 12-77C-4-69-24-68-40-73Z'},
	pics: {dessus: 'M-85-14L-104-48L-79-54L-92-93L-56-85L-50-124L-19-95L4-134L25-95L58-119L62-82L95-86L80-52L104-42L85-12C76-48 44-64 0-64C-44-64-76-48-85-14Z'},
	longs: {fond: 'M-88-20C-104 58-100 112-70 122C-46 126-46 98-52 64L52 64C46 98 46 126 70 122C100 112 104 58 88-20C88-116-88-116-88-20Z', dessus: 'M-87-10C-92-108 92-108 87-10C78-42 54-60 22-63C-2-42-52-38-87-10Z'},
	chignon: {fond: 'M-34-112A34 34 0 1 1 34-112A34 34 0 1 1-34-112Z', dessus: 'M-87-14C-92-108 92-108 87-14C64-56-64-56-87-14Z'},
	boucles: {boucles: [[-80, -28], [-74, -56], [-56, -80], [-30, -97], [0, -103], [30, -97], [56, -80], [74, -56], [80, -28], [-46, -58], [-18, -72], [16, -73], [45, -59]]},
};
/** la tête : une boule de pâte au visage vivant, centrée en (0,0), d'un rayon de 85 ; `o` = la bouche ouverte (0 à 1), `cligne` = les yeux fermés (0 à 1), `regard` = où il regarde (-1 à 1),
 *  `ronde` = la forme de la bouche (-1 étirée, 1 ronde), `depuis` = secondes depuis que l'humeur a changé (ses yeux et ses sourcils sursautent) */
export const TeteBh: React.FC<{humeur?: HumeurBh; o?: number; cligne?: number; regard?: number; tenue?: TenueBh; t?: number; encre?: string; fond?: string; accent?: string; ronde?: number; depuis?: number}> = ({humeur: voulue = 'content', o = 0, cligne = 0, regard = 0, tenue = {}, t = 0, encre, fond, accent, ronde = 0, depuis = 99}) => {
	const humeur = choisi('humeur du bonhomme', NOMS_HUMEURS, voulue, 'content'), th = useThemeBh(), E = encre && clarte(encre) < 0.6 ? encre : NOIR, H = fond || peau(th), R = accent || th.accent, C = tenue.couleur || R, K = CHEVEUX[tenue.cheveux || ''] || {}, coiffe = tenue.chapeau && tenue.chapeau !== 'aucun';
	const choque = humeur === 'choc' || humeur === 'peur', sursaut = depuis < 0.7 ? Math.exp(-6 * depuis) * Math.cos(depuis * 16) : 0, yeux = Math.max(0.1, 1 - cligne) * (1 + 0.22 * sursaut), rx = borne(Math.abs(regard)) * Math.sign(regard);
	// les yeux : deux perles noires qui brillent, ou ce que l'humeur en fait
	const perle = (x: number, y = -8, k = 1, i = 0) => <g key={i} data-bloc="3" transform={`translate(${(x + rx * 9).toFixed(1)} ${y}) scale(${k} ${(k * yeux).toFixed(3)})`}><ellipse rx={12.5} ry={17.5} fill={E} data-argile="verre" /><circle cx={-4} cy={-6.5} r={4.4} fill="#fff" data-argile="plat" /><circle cx={4} cy={6} r={2} fill="#fff" fillOpacity={0.75} data-argile="plat" /></g>;
	const demi = (x: number, i: number) => <g key={i} transform={`translate(${(x + rx * 7).toFixed(1)} -5)`}><path d="M-14-3H14C14 12 8 16 0 16C-8 16-14 12-14-3Z" fill={E} data-argile="plat" transform={cligne > 0.5 ? 'scale(1 .3)' : undefined} /><path d="M-18-4H18" stroke={E} strokeWidth={7} strokeLinecap="round" data-argile="plat" /><circle cx={-4} cy={3} r={3.4} fill="#fff" data-argile="plat" /></g>;
	const globe = (x: number, i: number) => { const tr = humeur === 'peur' ? Math.sin(t * 46 + i) * 1.6 : 0; return <g key={i} transform={`translate(${x} -10) scale(${(1 + 0.16 * sursaut).toFixed(3)})`}><g data-bloc="7" transform={cligne > 0.55 ? 'scale(1 .12)' : undefined}><circle r={24} fill="#fff" stroke={E} strokeWidth={4.5} data-argile="verre" /></g>{cligne <= 0.55 && <circle cx={(rx * 9 + tr).toFixed(1)} cy={1} r={humeur === 'peur' ? 5 : 7.5} fill={E} data-argile="plat" />}</g>; };
	const arc = (x: number, i: number) => <path key={i} d={`M${x - 15}-4Q${x}-27 ${x + 15}-4`} fill="none" stroke={E} strokeWidth={8.5} strokeLinecap="round" data-argile="plat" />;
	const oeils = humeur === 'rire' ? [arc(-29, 0), arc(29, 1)] : humeur === 'ko' ? [-29, 29].map((x, i) => <path key={i} d={`M${x - 11}-19L${x + 11} 3M${x + 11}-19L${x - 11} 3`} fill="none" stroke={E} strokeWidth={8.5} strokeLinecap="round" data-argile="plat" />)
		: humeur === 'amoureux' ? [-30, 30].map((x, i) => <g key={i} data-bloc="7" transform={`translate(${x} -6) scale(${(1.12 + 0.12 * Math.sin(t * 9)).toFixed(3)})`}><path d={COEUR} fill="#ff3d63" data-argile="verre" /></g>)
			: choque ? [globe(-30, 0), globe(30, 1)] : humeur === 'blase' ? [demi(-29, 0), demi(29, 1)] : humeur === 'malin' ? [perle(-29), demi(29, 1)] : humeur === 'perdu' ? [perle(-30, -11, 1.16), perle(29, -5, 0.78, 1)] : [perle(-29, humeur === 'fache' ? -3 : -8), perle(29, humeur === 'fache' ? -3 : -8, 1, 1)];
	// la bouche : elle s'ouvre avec la voix (12 crans) et prend la forme de la voyelle
	const B = BOUCHES[humeur], v = Math.round(o * 12) / 12, r = o > 0.04 ? ronde : 0, l = B.l * (1 - 0.36 * Math.max(0, r) + 0.12 * Math.max(0, -r)), ht = B.h + 9 * Math.max(0, r) * v, bs = (B.b + B.ouvre * v) * (1 - 0.24 * Math.max(0, -r));
	const haut: P2[] = [[-l, B.y], [-l * 0.5, B.y - ht], [l * 0.5, B.y - ht], [l, B.y]], bas: P2[] = [[l, B.y], [l * 0.92, B.y + bs], [-l * 0.92, B.y + bs], [-l, B.y]], fermee = B.trait && o <= 0.04, langue = bs + ht > 24;
	const chemin = (P: P2[]) => `C${pt(P[1])} ${pt(P[2])} ${pt(P[3])}`, L = langue ? morceau(bas, 0.2, 0.8) : null, D = humeur === 'rire' ? morceau(haut, 0.1, 0.9) : null;
	const dents = humeur === 'fache' ? 17 + 13 * v : 0;
	return (
		<g strokeLinecap="round" strokeLinejoin="round" fill="none">
			{K.fond && !(coiffe && tenue.cheveux === 'chignon') && <g data-bloc="22"><path d={K.fond} fill={BRUN} /></g>}
			<g data-bloc="30"><circle r={85} fill={H} /></g>
			{(humeur === 'content' || humeur === 'rire' || humeur === 'amoureux' || humeur === 'malin') && [-56, 56].map((x) => <ellipse key={x} cx={x} cy={20} rx={15} ry={10} fill="#ff7d92" fillOpacity={0.5} data-argile="plat" />)}
			{oeils}
			{fermee ? <path d={B.trait} stroke={E} strokeWidth={7.5} data-argile="plat" /> : humeur === 'fache' ? <g transform={`translate(0 ${24 + dents / 2})`}><rect x={-34} y={-dents / 2 - 3.5} width={68} height={dents + 7} rx={9} fill={E} data-argile="plat" /><rect x={-29} y={-dents / 2} width={58} height={dents} rx={5} fill="#fff" data-argile="plat" /><path d={`M-15 ${-dents / 2}V${dents / 2}M0 ${-dents / 2}V${dents / 2}M15 ${-dents / 2}V${dents / 2}M-29 0H29`} stroke={E} strokeWidth={3} data-argile="plat" /></g>
				: <g><path d={`M${pt(haut[0])}${chemin(haut)}${chemin(bas)}Z`} fill="#4a1424" stroke="#4a1424" strokeWidth={5} data-argile="plat" />{L && <path d={`M${pt(L[0])}${chemin(L)}Q0 ${(L[3][1] - (bs + ht) * 0.22).toFixed(1)} ${pt(L[0])}Z`} fill="#ff6f86" data-argile="plat" />}{D && <path d={`M${pt(D[0])}${chemin(D)}`} transform="translate(0 5)" stroke="#fff" strokeWidth={9} strokeLinecap="butt" data-argile="plat" />}</g>}
			{humeur === 'ko' && <g data-bloc="4"><path d="M3 38q1 24 13 20q9-4 3-19Z" fill="#ff6f86" /></g>}
			{K.dessus && !coiffe && <g data-bloc="18"><path d={K.dessus} fill={BRUN} stroke={BRUN} strokeWidth={5} /></g>}
			{K.dessus && coiffe && (tenue.cheveux === 'longs' || tenue.cheveux === 'chignon') && <g data-bloc="12"><path d={K.dessus} fill={BRUN} /></g>}
			{K.boucles && K.boucles.filter((b) => !coiffe || b[1] > -58).map(([x, y], i) => <g key={i} data-bloc="12" transform={`translate(${x} ${y})`}><circle r={23} fill={BRUN} /></g>)}
			<g transform={`translate(0 ${(-5 * sursaut - 3 * v).toFixed(1)})`}>{SOURCILS[humeur].map((d, i) => <g key={i} data-bloc="4"><path d={d} stroke={BRUN} strokeWidth={10} /></g>)}</g>
			{tenue.lunettes && <g data-bloc="6"><path d="M-3-12Q0-15 3-12M-55-13L-83-20M55-13L83-20" stroke={C} strokeWidth={7} /><circle cx={-29} cy={-8} r={27} stroke={C} strokeWidth={7.5} /><circle cx={29} cy={-8} r={27} stroke={C} strokeWidth={7.5} /></g>}
			{tenue.chapeau === 'casquette' && <g data-bloc="20"><path d="M-86-32C-88-122 88-122 86-32C50-52-50-52-86-32Z" fill={C} /><path d="M30-52C70-56 128-54 146-38C150-28 142-24 132-25C100-32 62-34 28-34Z" fill={ombree(C, 0.38)} /><circle cx={0} cy={-100} r={8} fill={ombree(C, 0.38)} /></g>}
			{tenue.chapeau === 'beret' && <g data-bloc="20"><path d="M-4-112L2-134" stroke={ombree(C, 0.38)} strokeWidth={9} /><path d="M-106-58C-104-100-40-122 20-112C74-104 98-78 88-54C40-70-50-70-106-58Z" fill={C} transform="rotate(-6)" /></g>}
			{tenue.chapeau === 'haut_de_forme' && <g data-bloc="20"><path d="M-60-68L-55-192Q0-202 55-192L60-68Q0-60-60-68Z" fill="#2a2430" /><path d="M-59-92Q0-84 59-92L60-68Q0-60-60-68Z" fill={C} /><path d="M-106-66Q0-46 106-66Q110-56 100-52Q0-34-100-52Q-110-56-106-66Z" fill="#2a2430" /></g>}
			{tenue.chapeau === 'couronne' && <g data-bloc="16"><path d="M-64-58L-74-132L-36-98L0-148L36-98L74-132L64-58Q0-44-64-58Z" fill="#ffc53d" stroke="#ffc53d" strokeWidth={6} data-argile="verre" /><circle cx={-74} cy={-134} r={9} fill="#ff5470" data-argile="verre" /><circle cx={0} cy={-150} r={10} fill="#ff5470" data-argile="verre" /><circle cx={74} cy={-134} r={9} fill="#ff5470" data-argile="verre" /></g>}
			{tenue.chapeau === 'toque' && <g data-bloc="20"><path d="M-54-104C-104-118-96-184-42-172C-32-214 32-214 42-172C96-184 104-118 54-104Z" fill="#fdfbf5" /><path d="M-60-60L-58-116Q0-106 58-116L60-60Q0-46-60-60Z" fill="#fdfbf5" /></g>}
			{tenue.chapeau === 'bonnet' && <g data-bloc="20"><path d="M-84-38C-84-152 84-152 84-38Z" fill={C} /><rect x={-92} y={-62} width={184} height={32} rx={15} fill="#fdfbf5" /><circle cx={0} cy={-134} r={23} fill="#fdfbf5" /></g>}
			{humeur === 'triste' && [0, 0.5].map((d) => { const p = (t * 0.7 + d) % 1; return <g key={d} data-bloc="4" transform={`translate(${d ? 34 : -34} ${(12 + 66 * p).toFixed(1)}) scale(${(p < 0.15 ? p / 0.15 : 1).toFixed(2)})`} opacity={p > 0.85 ? (1 - p) / 0.15 : 1}><path d={LARME} fill="#5cb8ff" data-argile="verre" transform="scale(.8)" /></g>; })}
			{choque && <><g data-bloc="5" transform={`translate(74 ${(-54 + 26 * ((t * 0.9) % 1)).toFixed(1)})`} opacity={1 - ((t * 0.9) % 1) ** 4}><path d={LARME} fill="#5cb8ff" data-argile="verre" /></g>
				{[['M-100-66L-124-90', 0], ['M-108-34L-140-42', 1], ['M100-66L124-90', 2], ['M108-34L140-42', 3]].map(([d, i]) => <path key={i} data-argile={clarte(th.papier) > 0.6 ? 'encre' : 'craie'} d={String(d)} stroke={th.encre} strokeWidth={8} opacity={0.72 + 0.28 * Math.sin(t * 9 + Number(i))} />)}</>}
			{humeur === 'fache' && <g data-bloc="5" transform={`translate(56 -60) scale(${(1 + 0.12 * Math.sin(t * 13)).toFixed(3)})`}><path d="M-13-4Q-4-4-4-13M13-4Q4-4 4-13M-13 4Q-4 4-4 13M13 4Q4 4 4 13" stroke="#e01f3d" strokeWidth={6} /></g>}
			{humeur === 'perdu' && <text x={0} y={0} textAnchor="middle" transform={`translate(${(82 + Math.sin(t * 3) * 5).toFixed(1)} -92) rotate(${(12 + 8 * Math.sin(t * 2.3)).toFixed(1)})`} fontFamily={POLICE_TITRE} fontSize={78} fill={R}>?</text>}
			{humeur === 'amoureux' && [0, 1, 2].map((i) => { const u = (t * 0.6 + i / 3) % 1; return <g key={i} data-bloc="5" transform={`translate(${(64 + i * 18 + 6 * Math.sin(u * 7)).toFixed(1)} ${(-62 - u * 105).toFixed(1)}) scale(${(0.34 + 0.4 * Math.min(1, u * 3)).toFixed(2)})`} opacity={Math.min(1, (1 - u) * 3)}><path d={COEUR} fill="#ff3d63" data-argile="verre" /></g>; })}
			{humeur === 'rire' && [-1, 1].map((c) => { const u = (t * 2) % 1; return <g key={c} data-bloc="4" transform={`translate(${c * (58 + 26 * u)} ${(2 - 30 * Math.sin(u * Math.PI) + 14 * u).toFixed(1)}) rotate(${c * 50 * (1 - u)}) scale(.62)`} opacity={Math.min(1, (1 - u) * 3)}><path d={LARME} fill="#5cb8ff" data-argile="verre" /></g>; })}
			{humeur === 'ko' && [0, 1, 2].map((i) => { const a = t * 3 + (i / 3) * Math.PI * 2; return <g key={i} data-bloc="5" transform={`translate(${(Math.cos(a) * 84).toFixed(1)} ${(-108 + Math.sin(a) * 20).toFixed(1)}) rotate(${(t * 90).toFixed(0)}) scale(${(0.92 + 0.16 * Math.sin(a)).toFixed(2)})`}><path d="M0-17L5-6L17-5L8 4L11 16L0 9L-11 16L-8 4L-17-5L-5-6Z" fill="#ffc53d" stroke="#ffc53d" strokeWidth={4} /></g>; })}
		</g>
	);
};

// ---------- le bonhomme ----------
type FormeMain = 'ouverte' | 'index' | 'poing' | 'repos';
/** ce que fait chaque main dans chaque pose : [à droite de l'écran, à gauche] */
const MAINS: Record<PoseBh, [FormeMain, FormeMain]> = {
	repos: ['repos', 'repos'], explique: ['ouverte', 'poing'], montre: ['index', 'poing'], montre_bas: ['index', 'poing'], bras_leves: ['ouverte', 'ouverte'], choc: ['ouverte', 'ouverte'], pense: ['index', 'repos'], haussement: ['ouverte', 'ouverte'],
	bras_croises: ['repos', 'repos'], tete_mains: ['ouverte', 'ouverte'], salut: ['ouverte', 'repos'], poing: ['poing', 'poing'], marche: ['poing', 'poing'], court: ['poing', 'poing'], saute: ['ouverte', 'ouverte'],
};
const DOIGTS: Record<FormeMain, [string, number][]> = {
	ouverte: [['M-10-9L-17-32M0-12L-1-39M10-9L16-33', 13.5], ['M12 5L30-8', 12.5]], index: [['M-5-10L-6-46', 14.5], ['M11 7L19-8', 12.5]], poing: [], repos: [['M-9-9L-10-21M1-10V-25M10-8L11-20', 13], ['M13 5L22-7', 12]],
};
/** une main de dessin animé : la paume en (0,0), les doigts vers le haut ; `c` : 1 celle de droite, -1 celle de gauche */
const MainBh: React.FC<{forme: FormeMain; couleur: string; c: number}> = ({forme, couleur, c}) => (
	<g data-bloc="8" transform={`scale(${-c} 1)`}>
		{DOIGTS[forme].map(([d, w], i) => <path key={i} d={d} stroke={couleur} strokeWidth={w} />)}
		<rect x={forme === 'poing' ? -20 : -18} y={forme === 'poing' ? -20 : -17} width={forme === 'poing' ? 40 : 36} height={forme === 'poing' ? 38 : 34} rx={17} fill={couleur} />
		{(forme === 'index' || forme === 'poing') && <path d="M-6-12V3M6-12V3" stroke="#c9b79c" strokeWidth={3} data-argile="creux" />}
	</g>
);
/**
 * Le bonhomme : une boule de pâte au visage vivant, un petit pull, des bras et des jambes souples. Pieds en (x, y), environ 490 px de haut à `s` = 1. `pose` et `humeur` acceptent une suite [[temps, valeur], …] pour changer pendant le plan.
 * `parle` : true = sa bouche suit la voix (par défaut), false = bouche fermée, ou des intervalles [[début, fin], …] du plan.
 * `x`, `y`, `s`, `regard` acceptent des images clés [[temps, valeur], …]. `baguette` : il tient une baguette de prof.
 */
export const Bonhomme: React.FC<{x?: Anime; y?: Anime; s?: Anime; pose?: Suite<PoseBh>; humeur?: Suite<HumeurBh>; parle?: boolean | [number, number][]; regard?: Anime; tenue?: TenueBh; baguette?: boolean; flip?: boolean; entree?: 'pop' | 'gauche' | 'droite' | 'bas' | 'aucune'; debut?: number; rot?: Anime; graine?: number; ombre?: boolean}> = ({x = 300, y = 1320, s = 1, pose: poseBh = 'explique', humeur = 'content', parle = true, regard = 0, tenue = {}, baguette, flip, entree = 'pop', debut = 0, rot = 0, graine = 0, ombre = true}) => {
	const t = useTA(), tv = useTempsVideo(), th = useThemeBh(), encre = useContext(EncreCtx);
	const E = th.encre;
	if (t < debut - 0.01 && entree !== 'aucune') return null;
	const [voulue1, voulue0, tp] = etat(poseBh, t + 0.09, 'explique'), p1 = choisi('pose du bonhomme', NOMS_POSES, voulue1, 'explique'), p0 = choisi('pose du bonhomme', NOMS_POSES, voulue0, 'explique');   // l'élan part juste avant le mot : la pose tombe dessus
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
	const cligne = t > 0.6 && ph > 0.96 ? Math.sin(((ph - 0.96) / 0.04) * Math.PI) : 0;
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
	const ANCRE: [number, number] = [0, -150];
	const corps = (q: P2): P2 => { const r = rad(-a.pench); return [q[0] * Math.cos(r) - q[1] * Math.sin(r), q[0] * Math.sin(r) + q[1] * Math.cos(r)]; };
	const tete = corps([0, -370]), C = tenue.couleur || th.accent, H = peau(th);
	// un bras part de son épaule et passe par son coude, souple ; une jambe part de sa hanche
	const bras = (b: [number, number], c: number) => { const e = corps([24 * c, -258]), u = vec(b[0], 92), k: P2 = [e[0] + u[0], e[1] + u[1]], m = vec(b[1], 86), f: P2 = [k[0] + m[0], k[1] + m[1]]; return {P: [e, [2 * k[0] - (e[0] + f[0]) / 2, 2 * k[1] - (e[1] + f[1]) / 2], f] as P2[], main: f, sens: (Math.atan2(m[0], -m[1]) * 180) / Math.PI}; };
	const D = bras(a.d, 1), G = bras(a.g, -1);
	const jambe = (ang: number, c: number) => {
		const h: P2 = [ANCRE[0] + 13 * c, ANCRE[1] - 4], v = vec(ang, 146), p: P2 = [ANCRE[0] + v[0], ANCRE[1] + v[1]], g = vec(ang * 0.6, 76), k: P2 = [ANCRE[0] + g[0] + 6 * c + (p1 === 'court' || p1 === 'marche' ? Math.max(0, Math.sin(ang / 10)) * 14 : 0), ANCRE[1] + g[1]];
		return {P: [h, [2 * k[0] - (h[0] + p[0]) / 2, 2 * k[1] - (h[1] + p[1]) / 2], p] as P2[], p, r: -ang * 0.55};
	};
	const jd = jambe(a.jd, 1), jg = jambe(a.jg, -1), Q = (P: P2[]) => `M${pt(P[0])}Q${pt(P[1])} ${pt(P[2])}`;
	// une main par bout de bras : elle suit l'avant-bras, s'ouvre, montre ou se ferme selon la pose
	const [md, mg] = baguette && (p1 === 'montre' || p1 === 'montre_bas' || p1 === 'explique') ? ['poing' as const, MAINS[p1][1]] : MAINS[p1], casse = p1 === 'haussement' ? 40 : p1 === 'explique' ? 18 : p1 === 'salut' ? Math.sin(t * 12) * 16 : 0;
	const membre = (B: {P: P2[]; main: P2; sens: number}, c: number, forme: FormeMain, baton: boolean) => (
		<g>
			<path data-argile="cordon" d={Q(morceau(B.P, 0.3, 1))} stroke={E} strokeWidth={20} />
			<path data-argile="cordon" d={Q(morceau(B.P, 0, 0.4))} stroke={C} strokeWidth={33} strokeLinecap="butt" />
			<g transform={`translate(${pt(B.main)}) rotate(${(B.sens + casse * c).toFixed(1)})`}>{baton && <g data-bloc="7"><path d="M0 26V-186" stroke="#a9713c" strokeWidth={10} data-matiere="bois" /></g>}<MainBh forme={forme} couleur={H} c={c} /></g>
		</g>
	);
	// sans consigne, son regard bouge tout seul, par petits coups, comme celui de quelqu'un qui réfléchit
	const pas = t / 1.7 + graine * 0.37, ip = Math.floor(pas), au = (i: number) => (hasard(i * 7 + graine * 3 + 5) - 0.5) * 1.3, oeil = regard === 0 ? au(ip - 1) + (au(ip) - au(ip - 1)) * pose(((pas - ip) * 1.7) / 0.14) : val(regard, t, 0);
	return (
		<g transform={`translate(${X.toFixed(2)} ${Y.toFixed(2)}) rotate(${(val(rot, t, 0) + frein).toFixed(3)}) scale(${((flip ? -1 : 1) * S * (1 - etire * 0.7) * (2 - ecrase)).toFixed(4)} ${(S * ecrase * (1 + etire)).toFixed(4)}) translate(0 ${dy.toFixed(2)})`} strokeLinecap="round" strokeLinejoin="round" fill="none">
			{ombre && <g transform={`translate(0 ${(-dy).toFixed(2)}) scale(${(1 + Math.min(0, dy) * 0.004).toFixed(3)} 1)`}><path data-argile={encre || 'plat'} d="M-78 10L52 5M-46 22L88 16M-20 34L58 30" stroke={th.doux} strokeWidth={5.5} /></g>}
			<path data-argile="cordon" d={`${Q(jd.P)}${Q(jg.P)}`} stroke={E} strokeWidth={21} />
			{([[jd, 1], [jg, -1]] as [typeof jd, number][]).map(([j, c]) => <g key={c} data-bloc="10" transform={`translate(${pt(j.p)}) rotate(${j.r.toFixed(1)}) scale(${c} 1)`}><path d="M-16 4C-19-17 3-23 14-13C31-9 41-3 38 5Z" fill={C} /><path d="M-17 5H38" stroke="#fdfaf2" strokeWidth={8} /></g>)}
			<g transform={a.pench ? `rotate(${(-a.pench).toFixed(2)})` : undefined}>
				<path d="M0-268V-300" stroke={H} strokeWidth={24} data-argile="plat" />
				<g data-bloc="24"><path d="M-26-281C-36-283-41-275-40-262L-34-160C-33-148-27-143-17-143H17C27-143 33-148 34-160L40-262C41-275 36-283 26-281C14-273-14-273-26-281Z" fill={C} /><path d="M-22-277Q0-262 22-277" stroke={ombree(C, 0.4)} strokeWidth={5} data-argile="creux" /><path d="M-31-156Q0-149 31-156" stroke={ombree(C, 0.4)} strokeWidth={4} data-argile="creux" /></g>
			</g>
			<g transform={`translate(${pt(tete)}) rotate(${(a.tete + Math.sin(t * 1.7 + graine) * 2.5).toFixed(2)})`}>
				<g transform={flip ? 'scale(-1 1)' : undefined}><TeteBh humeur={h1} o={o} ronde={o > 0 ? voyelleA(tv) : 0} depuis={t - th1} cligne={cligne} regard={(flip ? -1 : 1) * oeil} tenue={tenue} t={t} /></g>
			</g>
			{tenue.noeud && <g data-bloc="10" transform={`translate(${pt(corps([0, -271]))})`}><path d="M0 0L-29-16Q-36 0-29 16ZM0 0L29-16Q36 0 29 16Z" fill={tenue.chapeau === 'haut_de_forme' ? C : ombree(C, 0.45)} /><circle r={8} fill={ombree(C, 0.45)} /></g>}
			{membre(G, -1, mg, false)}
			{membre(D, 1, md, Boolean(baguette))}
		</g>
	);
};

// ---------- bulles, notes, onomatopées ----------
/** une bulle de papier découpé : son contour d'un seul tenant, la pointe sort du côté de celui qui parle */
const contourBulle = (x: number, y: number, w: number, h: number, q: [number, number]) => {
	const X = x + w, Y = y + h, b = 40, cote = q[1] <= Y && q[1] >= y, r = Math.min(cote ? 30 : 40, h / (cote ? 3.6 : 2)), coin = (dx: number, dy: number) => `a${r} ${r} 0 0 1 ${dx * r} ${dy * r}`;
	const bas = q[1] > Y, haut = !bas && q[1] < y, droite = !bas && !haut && q[0] > x + w / 2, gauche = !bas && !haut && !droite;
	const px = Math.min(X - r - b - 6, Math.max(x + r + b + 6, q[0] + (x + w / 2 - q[0]) * 0.35)), py = Math.min(Y - r, Math.max(y + r, q[1]));
	const pointe = (ax: number, ay: number, bx: number, by: number) => { const mx = (ax + bx) / 2, my = (ay + by) / 2, cx = mx + (q[0] - mx) * 0.4 + (q[1] - my) * 0.06, cy = my + (q[1] - my) * 0.4 - (q[0] - mx) * 0.06; return `L${ax} ${ay}Q${(ax + (cx - ax) * 0.55).toFixed(1)} ${(ay + (cy - ay) * 0.95).toFixed(1)} ${q[0]} ${q[1]}Q${(bx + (cx - bx) * 0.55).toFixed(1)} ${(by + (cy - by) * 0.95).toFixed(1)} ${bx} ${by}`; };
	return `M${x + r} ${y}${haut ? pointe(px - b, y, px + b, y) : ''}H${X - r}${coin(1, 1)}${droite ? pointe(X, py - Math.min(b, h / 2 - r), X, py + Math.min(b, h / 2 - r)) : ''}V${Y - r}${coin(-1, 1)}${bas ? pointe(px + b, Y, px - b, Y) : ''}H${x + r}${coin(-1, -1)}${gauche ? pointe(x, py + Math.min(b, h / 2 - r), x, py - Math.min(b, h / 2 - r)) : ''}V${y + r}${coin(1, -1)}Z`;
};
/** un nuage de pensée, fait de bosses tout autour */
const contourNuage = (x: number, y: number, w: number, h: number) => {
	const nx = Math.max(3, Math.round(w / 120)), ny = Math.max(1, Math.round(h / 110)), a = w / nx, b = h / ny, s = (dx: number, dy: number, L: number) => `a${(L * 0.54).toFixed(1)} ${(L * 0.54).toFixed(1)} 0 0 1 ${dx.toFixed(1)} ${dy.toFixed(1)}`;
	return `M${x} ${y}${s(a, 0, a).repeat(nx)}${s(0, b, b).repeat(ny)}${s(-a, 0, a).repeat(nx)}${s(0, -b, b).repeat(ny)}Z`;
};
/** une bulle de parole (ou de pensée) qui apparaît avec un petit rebond ; le texte peut s'écrire lettre par lettre */
export const BulleBh: React.FC<{x: number; y: number; w?: number; texte: string; debut?: number; fin?: number; queue?: [number, number]; taille?: number; ecrire?: number; pensee?: boolean; fond?: string; couleur?: string}> = ({x, y, w = 560, texte, debut = 0, fin, queue, taille = 46, ecrire = 0, pensee, fond = '#fffdf6', couleur}) => {
	const t = useTA(), th = useThemeBh(), E = fonce(th);
	if (t < debut) return null;
	const k0 = ressortA(t, debut, 220, 13), k = (k0 > 1 ? 1 + (k0 - 1) * 0.3 : k0) * (fin !== undefined ? 1 - entreA(t, fin, fin + 0.25) : 1);
	if (k <= 0.001) return null;
	const max = Math.max(8, Math.floor((w - 70) / (taille * 0.5)));
	const L = lignesA(insec(texte), max), h = 50 + L.length * taille * 1.1;
	const n = ecrire > 0 ? Math.floor(entreA(t, debut + 0.15, debut + 0.15 + ecrire, 0, texte.length + 1, Easing.linear)) : 99999;
	let reste = n;
	const cx = x + w / 2, q: [number, number] = queue || [x + 60, y + h + 70];
	return (
		<g transform={`translate(${q[0]} ${q[1]}) scale(${k.toFixed(4)}) rotate(${((1 - Math.min(1, k)) * -14 + Math.sin(t * 1.7) * 0.7).toFixed(3)}) translate(${-q[0]} ${-q[1]})`}>
			{pensee && [0.3, 0.62].map((u, i) => <g key={i} data-bloc="12" data-matiere="papier"><circle cx={q[0] + (cx - q[0]) * u * 0.6} cy={q[1] + (y + h - q[1]) * u * 0.9} r={12 + i * 9} fill={fond} /></g>)}
			<g data-bloc="18" data-matiere="papier"><path d={pensee ? contourNuage(x, y, w, h) : contourBulle(x, y, w, h, q)} fill={fond} /></g>
			{L.map((l, i) => { const vis = l.slice(0, Math.max(0, reste)); reste -= l.length + 1; return <text key={i} data-argile="plat" x={x + 36} y={y + 26 + taille * 0.95 + i * taille * 1.1} fontFamily={BALOO} fontWeight={800} fontSize={taille} fill={couleur || E}>{vis}</text>; })}
		</g>
	);
};

/** une étiquette écrite à la main sur la feuille (elle s'écrit de gauche à droite), avec une flèche facultative vers `vers` */
export const NoteBh: React.FC<{x: number; y: number; texte: string; debut?: number; taille?: number; couleur?: string; align?: 'start' | 'middle' | 'end'; rot?: number; vers?: [number, number]; courbe?: number; max?: number}> = ({x, y, texte, debut = 0, taille = 42, couleur, align = 'start', rot = 0, vers, courbe = 0.25, max = 18}) => {
	const t = useTA(), th = useThemeBh(), encre = useContext(EncreCtx), c = couleur || th.encre;
	if (t < debut) return null;
	const L = lignesA(insec(texte), max), p = entreA(t, debut, debut + 0.2 + Math.min(0.6, texte.length * 0.018), 0, 1, Easing.linear);
	const larg = Math.max(...L.map((l) => l.length)) * taille * 0.52 + 20, haut = L.length * taille * 1.05;
	const x0 = align === 'start' ? x : align === 'middle' ? x - larg / 2 : x - larg;
	const id = `note-${Math.round(x)}-${Math.round(y)}-${Math.round(debut * 10)}`;
	let depart: [number, number] | null = null;
	if (vers) { const bas = vers[1] > y + haut / 2, droite = vers[0] > x0 + larg; depart = [droite ? x0 + larg + 8 : vers[0] < x0 ? x0 - 8 : x0 + larg / 2, bas ? y + haut + 4 : y - taille * 0.2]; if (droite || vers[0] < x0) depart[1] = y + haut / 2 - taille * 0.4; }
	const lignes = L.map((l, i) => <text key={i} data-argile={encre || 'plat'} x={x} y={y + i * taille * 1.05} textAnchor={align} fontFamily={MANUSCRITE} fontSize={taille * 1.32} fill={c}>{l}</text>);
	return (
		<g transform={rot ? `rotate(${rot} ${x} ${y})` : undefined}>
			{p < 1 ? <><defs><clipPath id={id}><rect x={x0 - 10} y={y - taille * 1.1} width={(larg + 20) * p} height={haut + taille} /></clipPath></defs><g clipPath={`url(#${id})`}>{lignes}</g></> : lignes}
			{vers && depart && <Fleche de={depart} a={vers} courbe={courbe} debut={debut + 0.15} duree={0.45} couleur={c} epaisseur={6} />}
		</g>
	);
};

/** une onomatopée dans une étoile de papier (« HIC ! », « BAM », « PAF ») qui claque à l'écran */
export const OnomatopeeBh: React.FC<{x: number; y: number; texte: string; debut?: number; taille?: number; couleur?: string; rot?: number; fin?: number}> = ({x, y, texte, debut = 0, taille = 1, couleur, rot = -10, fin}) => {
	const t = useTA(), th = useThemeBh(), encre = useContext(EncreCtx);
	if (t < debut || (fin !== undefined && t > fin + 0.2)) return null;
	const k = ressortA(t, debut, 320, 10) * (fin !== undefined ? 1 - entreA(t, fin, fin + 0.2) : 1);
	const etoile = (n: number, g: number, p: number) => 'M' + Array.from({length: n * 2}, (_, i) => { const r = i % 2 ? p : g + hasard(i) * 16, a = (i / (n * 2)) * Math.PI * 2; return `${(Math.cos(a) * r * 1.25).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; }).join('L') + 'Z';
	const w = Math.sin(t * 14) * 2, u = t - debut, jaune = couleur || '#ffc928', px = Math.min(50, 330 / Math.max(3, texte.length));
	return (
		<g transform={`translate(${x} ${y}) rotate(${(rot + w).toFixed(2)}) scale(${(k * taille * 1.3).toFixed(4)})`} strokeLinejoin="round">
			{u < 0.4 && <g stroke={th.encre} strokeWidth={8} strokeLinecap="round" fill="none" opacity={1 - borne((u - 0.2) / 0.2)}>{Array.from({length: 10}).map((_, i) => { const an = (i / 10) * Math.PI * 2 + 0.3, r = 118 + 75 * pose(u / 0.28), l = 34 * (1 - borne(u / 0.4)); return <path key={i} data-argile={encre || 'plat'} d={`M${Math.cos(an) * r * 1.2} ${Math.sin(an) * r}l${Math.cos(an) * l} ${Math.sin(an) * l}`} />; })}</g>}
			<g data-bloc="16"><path d={etoile(9, 98, 66)} fill="#ff4d3d" stroke="#ff4d3d" strokeWidth={8} transform="rotate(11)" /></g>
			<g data-bloc="10"><path d={etoile(9, 80, 54)} fill={jaune} stroke={jaune} strokeWidth={6} /></g>
			<text x={0} y={px * 0.35} textAnchor="middle" fontFamily="Lilita, Inter, sans-serif" fontSize={px} fill={NOIR}>{texte}</text>
		</g>
	);
};

/** entoure une zone d'un trait de feutre (comme un prof qui entoure la bonne réponse) */
export const EntoureBh: React.FC<{x: number; y: number; rx: number; ry: number; debut?: number; couleur?: string; epaisseur?: number}> = ({x, y, rx, ry, debut = 0, couleur, epaisseur = 9}) => {
	const th = useThemeBh(), N = 40, pts: string[] = [];
	for (let i = 0; i <= N; i++) { const a = -2.2 + (i / N) * Math.PI * 2.18, k = 1 + 0.045 * Math.sin(i * 0.55) + 0.06 * (i / N); pts.push(`${(x + Math.cos(a) * rx * k).toFixed(1)} ${(y + Math.sin(a) * ry * k).toFixed(1)}`); }
	return <Trace d={'M' + pts.join('L')} debut={debut} duree={0.5} couleur={couleur || th.accent} epaisseur={epaisseur} />;
};
/** barre une zone d'une grande croix */
export const BarreBh: React.FC<{x: number; y: number; w: number; h: number; debut?: number; couleur?: string}> = ({x, y, w, h, debut = 0, couleur}) => {
	const th = useThemeBh(), c = couleur || th.accent;
	return <g><Trace d={`M${x} ${y}Q${x + w * 0.52} ${y + h * 0.42} ${x + w} ${y + h}`} debut={debut} duree={0.22} couleur={c} epaisseur={15} /><Trace d={`M${x + w} ${y}Q${x + w * 0.46} ${y + h * 0.42} ${x} ${y + h}`} debut={debut + 0.2} duree={0.22} couleur={c} epaisseur={15} /></g>;
};
/** une grande coche (c'est juste !) */
export const CocheBh: React.FC<{x: number; y: number; s?: number; debut?: number; couleur?: string}> = ({x, y, s = 1, debut = 0, couleur}) => {
	const vert = couleur || (clarte(useThemeBh().papier) > 0.6 ? '#2f9e44' : '#8be37f');
	return <g transform={`translate(${x} ${y}) scale(${s})`}><Trace d="M-60 0L-15 45L70-60" debut={debut} duree={0.35} couleur={vert} epaisseur={19} /></g>;
};
/** souligne d'un trait ondulé */
export const SouligneBh: React.FC<{x: number; y: number; w: number; debut?: number; couleur?: string}> = ({x, y, w, debut = 0, couleur}) => {
	const th = useThemeBh(); let d = `M ${x} ${y}`;
	for (let i = 0; i < Math.round(w / 40); i++) d += ` q 10 -10 20 0 t 20 0`;
	return <Trace d={d} debut={debut} duree={0.4} couleur={couleur || th.accent} epaisseur={8} />;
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
/** l'objet en vrai volume que montre chaque picto (les autres, et ceux à qui l'on donne une `couleur`, sont modelés d'après leur dessin) */
const OBJETS_BH: Record<string, string> = {
	coeur: '❤️', cerveau: '🧠', ampoule: '💡', loupe: '🔍', eclair: '⚡', goutte: '💧', etoile: '⭐', soleil: '☀️', nuage: '☁️', maison: '🏠', terre: '🌍', telephone: '📱', livre: '📖', argent: '💵', interrogation: '❓', exclamation: '❗',
	poumons: '🫁', os: '🦴', dent: '🦷', microbe: '🦠', fusee: '🚀', arbre: '🌳', cafe: '☕', lit: '🛏️', cadenas: '🔒', pizza: '🍕', feu: '🔥', zzz: '💤', oeil: '👁️', note: '🎵', sablier: '⏳', thermometre: '🌡️', batterie: '🔋', pomme: '🍎', bulles: '🫧', cible: '🎯',
};
/** ceux dont les traits du dedans sont creusés (les autres : un fil de pâte posé dessus) */
const GRAVES = new Set(['cerveau', 'livre', 'argent', 'dent']);
/** un objet posé sur la feuille : un nom de PICTOS_BH (« coeur », « horloge »…) ou n'importe quel émoji (« 🦷 »), en vrai volume ; `s` = 1 → environ 200 px */
export const PictoBh: React.FC<{nom: string; x: number; y: number; s?: number; debut?: number; duree?: number; rot?: number; flotte?: boolean; couleur?: string}> = ({nom, x, y, s = 1, debut = 0, duree = 0.7, rot = 0, flotte = true, couleur}) => {
	const t = useTA(), th = useThemeBh(), parts = PICTOS_BH[nom], e = couleur ? null : OBJETS_BH[nom] || (parts ? null : fichierEmo(nom) ? nom : null);
	if (!parts && !e) signaler('PictoBh', nom);
	if ((!parts && !e) || t < debut) return null;
	// il est lâché sur la feuille : il arrive d'un peu plus haut (donc plus gros), se tasse, puis se pose. Ensuite il vit, à peine, comme une chose qu'on déplace d'une image à l'autre
	const u = t - debut, k = u < 0.12 ? 1.34 - 0.34 * (u / 0.12) ** 2 : 1 - 0.13 * Math.exp(-9 * (u - 0.12)) * Math.sin((u - 0.12) * 21), r = rot + (flotte ? Math.sin(t * 1.6 + y) * 2.6 : 0) + (u < 0.5 ? -9 * Math.exp(-7 * u) * Math.cos(u * 16) : 0), E = fonce(th), vive = couleur || th.accent, seul = !parts?.some((p) => p.f && p.f !== NOIR);
	return (
		<g transform={`translate(${x} ${y}) rotate(${r.toFixed(2)}) scale(${(s * k).toFixed(4)})`} opacity={u < 0.05 ? (u + 0.02) / 0.07 : undefined}>
			{e ? <g data-bloc="22"><ObjetDessin e={e} x={0} y={0} taille={208} /></g> : (
				<g transform="translate(-100 -100)" strokeLinecap="round" strokeLinejoin="round" fill="none">
					<g data-bloc="16">{parts.map((p, i) => <path key={i} d={p.d} fill={p.f === NOIR ? (seul ? vive : E) : i === 0 && couleur ? couleur : p.f} stroke={p.c || (p.f ? undefined : seul ? vive : E)} strokeWidth={p.c || !p.f ? p.w || 7 : undefined} data-argile={!p.f && !p.c && GRAVES.has(nom) ? 'creux' : undefined} />)}</g>
					{nom === 'horloge' && <><g data-bloc="5" transform={`translate(100 100) rotate(${(t * 340).toFixed(1)})`}><path d="M0 8V-50" stroke={E} strokeWidth={9} /></g><g data-bloc="5" transform={`translate(100 100) rotate(${(t * 29).toFixed(1)})`}><path d="M0 6V-34" stroke={E} strokeWidth={10} /></g></>}
					{nom === 'reveil' && <><g data-bloc="5" transform={`translate(100 110) rotate(${(t * 290).toFixed(1)})`}><path d="M0 7V-36" stroke={E} strokeWidth={8} /></g><g data-bloc="5"><path d="M100 114V84" stroke={E} strokeWidth={9} /></g></>}
				</g>)}
		</g>
	);
};

// ---------- schémas ----------
/** ce qui circule d'un point à l'autre d'un schéma (un signal, du sang, de l'argent) : des billes qui roulent le long de la même courbe que `Fleche` */
export const FluxBh: React.FC<{de: [number, number]; a: [number, number]; courbe?: number; debut?: number; fin?: number; nombre?: number; duree?: number; couleur?: string; taille?: number}> = ({de, a, courbe = 0.25, debut = 0, fin = 999, nombre = 3, duree = 0.9, couleur, taille = 17}) => {
	const t = useTA(), th = useThemeBh(), c = couleur || th.accent;
	if (t < debut || t > fin) return null;
	const cx = (de[0] + a[0]) / 2 - (a[1] - de[1]) * courbe, cy = (de[1] + a[1]) / 2 + (a[0] - de[0]) * courbe;
	return <g>{Array.from({length: nombre}).map((_, i) => {
		const u = (t - debut) / duree - i / nombre; if (u < 0) return null;
		const p = doux(u % 1), q = 1 - p, x = q * q * de[0] + 2 * q * p * cx + p * p * a[0], y = q * q * de[1] + 2 * q * p * cy + p * p * a[1], g = Math.min(1, Math.sin((u % 1) * Math.PI) * 2.2);
		return g > 0.05 && <g key={i} data-bloc="16" transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(g * 1.25).toFixed(2)})`}><circle r={taille} fill={c} data-argile="verre" /></g>;
	})}</g>;
};
/** le feutre qui dessine : sa pointe en (x, y) */
const FeutreBh: React.FC<{x: number; y: number; r?: number; couleur: string}> = ({x, y, r = 30, couleur}) => (
	<g data-bloc="26" transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r.toFixed(2)})`}>
		<path d="M-4 0L-8-22H8L4 0Q0 4-4 0Z" fill={couleur} /><path d="M-8-20L-17-52H17L8-20Z" fill="#f4f1ea" /><rect x={-19} y={-206} width={38} height={158} rx={9} fill="#f4f1ea" /><rect x={-20} y={-150} width={40} height={64} rx={5} fill={couleur} /><rect x={-18} y={-226} width={36} height={24} rx={8} fill={couleur} />
	</g>
);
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
			<Trace d={`M${x} ${y - 20}V${y + h}H${x + w + 20}`} debut={debut} duree={0.4} couleur={th.encre} epaisseur={8} />
			<Trace d={d} debut={debut + 0.35} duree={duree} couleur={c} epaisseur={13} />
			{axeY && <NoteBh x={x + 20} y={y - 10} texte={axeY} debut={debut + 0.2} taille={42} couleur={melange(th.doux, th.encre, 0.45)} />}
			{axeX && <NoteBh x={x + w} y={y + h + 56} texte={axeX} debut={debut + 0.3} taille={42} couleur={melange(th.doux, th.encre, 0.45)} align="end" />}
			{court && !coureur && <FeutreBh x={ptx} y={pty} r={30 + Math.sin(t * 22) * 4} couleur={c} />}
			{coureur && pt > 0 && <Bonhomme x={ptx} y={pty - 8} s={0.62} pose={[[0, 'court'], [debut + 0.35 + duree, 'bras_leves']]} humeur={[[0, 'content'], [debut + 0.35 + duree, 'rire']]} rot={Math.max(-26, Math.min(26, pente * 0.45)) * (court ? 1 : 0)} tenue={coureur} parle={false} entree="aucune" ombre={false} />}
			{point && kp > 0.02 && <><g data-bloc="12" transform={`translate(${fin[0]} ${fin[1]}) scale(${kp.toFixed(3)})`}><circle r={20} fill={c} data-argile="verre" /></g><NoteBh x={fin[0] + (coureur ? 40 : 0)} y={fin[1] + (coureur ? 72 : -40)} texte={point} debut={debut + 0.35 + duree} taille={52} align={coureur ? 'end' : 'middle'} couleur={c} /></>}
		</g>
	);
};
/** des barres qui sortent de la ligne l'une après l'autre, en gros blocs */
export const BarresBh: React.FC<{x: number; y: number; w: number; h: number; valeurs: {nom: string; valeur: number; couleur?: string; pose?: PoseBh; humeur?: HumeurBh}[]; debut?: number; unite?: string; tenue?: TenueBh; ecart?: number}> = ({x, y, w, h, valeurs, debut = 0, unite = '', tenue, ecart = 0.35}) => {
	const t = useTA(), th = useThemeBh(), encre = useContext(EncreCtx), max = Math.max(...valeurs.map((v) => v.valeur)), n = valeurs.length, bw = (w / n) * 0.66, gens = valeurs.some((v) => v.pose), sg = Math.min(0.72, bw / 300), sol = y + h;
	const C = [th.accent, th.surligne, '#7cc8ff', '#9be38f', '#c9a8ff'], id = `barres-${Math.round(x)}-${Math.round(y)}`;
	return (
		<g>
			<defs><clipPath id={id}><rect x={x - 60} y={y - 400} width={w + 120} height={h + 400} /></clipPath></defs>
			{valeurs.map((v, i) => {
				const p = entreA(t, debut + 0.3 + i * ecart, debut + 0.9 + i * ecart, 0, 1, Easing.out(Easing.back(1.3))), plein = Math.max(16, (v.valeur / max) * (h - (gens ? 480 * sg + 90 : 70))), bh = plein * p, dedans = plein > 96, c = v.couleur || C[i % C.length], bx = x + (i + 0.5) * (w / n) - bw / 2;
				return p > 0 && <g key={i}>
					<g clipPath={`url(#${id})`}><g data-bloc="26" transform={`translate(${bx.toFixed(1)} ${(sol - bh).toFixed(1)})`}><rect width={bw} height={plein * 1.2 + 30} rx={22} fill={c} /></g></g>
					<text data-argile={dedans ? 'plat' : encre || 'plat'} x={bx + bw / 2} y={dedans ? sol - bh + 84 : sol - bh - 22} textAnchor="middle" fontFamily={BALOO} fontWeight={800} fontSize={62} fill={dedans ? (clarte(c) > 0.55 ? NOIR : '#ffffff') : th.encre} opacity={(gens && !dedans) || p < 0.35 ? 0 : 1}>{Math.round(v.valeur * Math.min(1, p))}{unite}</text>
					{v.pose && <Bonhomme x={bx + bw / 2} y={sol - bh - 2} s={sg} pose={v.pose} humeur={v.humeur || 'content'} tenue={tenue} parle={false} debut={debut + 0.3 + i * ecart} graine={i * 2} ombre={false} />}
				</g>;
			})}
			<Trace d={`M${x - 14} ${sol}H${x + w + 14}`} debut={debut} duree={0.3} couleur={th.encre} epaisseur={9} />
			{valeurs.map((v, i) => t > debut + 0.3 + i * ecart && <text key={i} data-argile={encre || 'plat'} x={x + (i + 0.5) * (w / n)} y={sol + 62} textAnchor="middle" fontFamily={MANUSCRITE} fontSize={Math.min(62, ((w / n) / Math.max(4, v.nom.length)) * 2.3)} fill={th.encre}>{v.nom}</text>)}
		</g>
	);
};

// ---------- les mèmes dessinés ----------
type Case = {legende: string; texte?: string; humeur?: HumeurBh; pose?: PoseBh; picto?: string; tenue?: TenueBh};
/** une feuille posée devant ce qui n'est pas encore montré : un « ? » qui s'impatiente, puis elle s'arrache d'un coup et tombe */
const FeuilleBh: React.FC<{x: number; y: number; w: number; h: number; arrache: number; n?: number; couleur?: string}> = ({x, y, w, h, arrache, n = 0, couleur = '#ffd84d'}) => {
	const t = useTA(), u = t - arrache;
	if (u > 0.75) return null;
	const part = u <= 0 ? 0 : file(u / 0.75), im = u > -0.7 && u <= 0 ? (u + 0.7) / 0.7 : 0, cx = x + w / 2, cy = y + h / 2, tr = Math.sin(t * 46) * 7 * im, c = n % 2 ? -1 : 1, r = Math.min(118, h * 0.36), fond = melange(couleur, '#ffffff', 0.2), raye = melange(couleur, '#ffffff', 0.42), pas = 86;
	return (
		<g transform={`translate(${(cx + tr + c * 520 * part).toFixed(1)} ${(cy + 1500 * part).toFixed(1)}) rotate(${(c * 38 * part + tr * 0.12).toFixed(2)})`}>
			<g data-bloc="16" data-matiere="papier">
				<path d={`M${-w / 2} ${-h / 2}L${w / 2} ${-h / 2 + 5}L${w / 2 - 4} ${h / 2 - 2}L${-w / 2 + 4} ${h / 2 - 5}Z`} fill={fond} />
				<path data-argile="plat" stroke={raye} strokeWidth={34} fill="none" d={Array.from({length: Math.ceil((w + h) / pas)}, (_, i) => { const a = -w / 2 + 30 + i * pas, x0 = Math.min(w / 2 - 24, a), y0 = -h / 2 + 22 + Math.max(0, a - x0), y1 = Math.min(h / 2 - 24, y0 + (x0 + w / 2 - 24)); return y1 > y0 + 6 ? `M${x0.toFixed(1)} ${y0.toFixed(1)}L${(x0 - (y1 - y0)).toFixed(1)} ${y1.toFixed(1)}` : ''; }).join('')} />
			</g>
			<g data-bloc="16" data-matiere="papier"><circle r={r} fill="#fffdf6" /></g>
			<g transform={`rotate(${(Math.sin(t * 3 + n) * 9).toFixed(2)}) scale(${(1 + 0.18 * im).toFixed(3)})`}><text y={r * 0.46} textAnchor="middle" fontFamily={POLICE_TITRE} fontSize={r * 1.36} fill="#e63946">?</text></g>
		</g>
	);
};
const CARTE = '#fffdf6';
/** « Ce que tu crois / La réalité » : deux cartes l'une sous l'autre ; la seconde est là dès le début, cachée sous une feuille qui s'arrache à `revele` */
export const MemeDeuxCases: React.FC<{haut: Case; bas: Case; revele?: number; fond?: string; tenue?: TenueBh}> = ({haut, bas, revele = 1.8, fond = 'papier', tenue}) => {
	const t = useTA();
	const cas = (c: Case, y0: number, debut: number, couleur: string, i: number) => {
		const k = i ? 1 : ressortA(t, debut, 170, 14), vu = i ? t >= debut : true, leg = c.legende.toUpperCase();
		return (
			<g transform={k === 1 ? undefined : `translate(540 ${y0 + 290}) scale(${(0.9 + 0.1 * k).toFixed(4)}) translate(-540 ${-(y0 + 290)})`}>
				<g data-bloc="14" data-matiere="papier">
					<path d={`M60 ${y0}L1020 ${y0 + 6}L1016 ${y0 + 570}L64 ${y0 + 566}Z`} fill={CARTE} />
					<path d={`M86 ${y0 + 122}H436V${y0 + 544}H86Z`} fill={couleur} data-argile="fin" />
				</g>
				{vu && <ThemeCtx.Provider value={PAPIERS_BH.papier}><EncreCtx.Provider value="encre">
					<g data-bloc="10" data-matiere="papier" transform={`translate(80 ${y0 + 26}) rotate(-2)`}><rect width={leg.length * 25 + 62} height={76} rx={10} fill={melange(couleur, '#2a1208', 0.72)} /><text data-argile="plat" x={30} y={53} fontFamily={BALOO} fontWeight={800} fontSize={44} fill="#fffdf6">{leg}</text></g>
					<Bonhomme x={258} y={y0 + 540} s={0.8} pose={c.pose || 'repos'} humeur={i ? c.humeur || 'content' : [[0, c.humeur || 'content'], [revele + 0.3, 'perdu']]} parle={false} entree={i ? 'pop' : 'aucune'} debut={i ? debut : 0} tenue={c.tenue || tenue} graine={i * 3} ombre={false} />
					{c.texte && <NoteBh x={478} y={y0 + (c.picto ? 178 : 262)} texte={c.texte} debut={debut + (i ? 0.2 : 0.3)} taille={66} max={14} />}
					{c.picto && <PictoBh nom={c.picto} x={840} y={y0 + 425} s={1.15} debut={debut + 0.5} />}
				</EncreCtx.Provider></ThemeCtx.Provider>}
			</g>
		);
	};
	return (
		<PlanBh fond={fond} secousses={[revele + 0.05]} deco={false}>
			{cas(haut, 184, 0, '#8fd9b6', 0)}
			{cas(bas, 784, revele, '#ffb74a', 1)}
			<FeuilleBh x={60} y={784} w={960} h={570} arrache={revele} />
		</PlanBh>
	);
};
/** « Le cerveau qui grandit » : 3 ou 4 niveaux d'idées ; le même cerveau tombe de niveau en niveau, plus gros à chaque fois ; au dernier, il est couronné */
export const MemeCerveau: React.FC<{niveaux: string[]; ecart?: number; fond?: string}> = ({niveaux, ecart = 1.6, fond = 'papier'}) => {
	const t = useTA(), n = niveaux.length, H = 1180 / n, taille = (i: number) => (0.72 + 0.66 * (i / Math.max(1, n - 1))) * Math.min(1, H / 330), ic = Math.min(n - 1, Math.max(0, Math.floor(t / ecart)));
	const milieu = (i: number) => 184 + i * H + H / 2 - 4, teinte = (i: number) => melange(CARTE, '#ffb938', 0.55 * (i / Math.max(1, n - 1)));
	return (
		<PlanBh fond={fond} secousses={niveaux.map((_, i) => i * ecart + 0.3).slice(1)} deco={false}>
			<ThemeCtx.Provider value={PAPIERS_BH.papier}><EncreCtx.Provider value="encre">
				{niveaux.map((txt, i) => {
					const debut = i * ecart, y0 = 184 + i * H, L = lignesA(txt, 14), dernier = i === n - 1, ouvert = t >= debut;
					return (
						<g key={i}>
							<g data-bloc="14" data-matiere="papier"><path d={`M50 ${y0 + 4}L1030 ${y0}L1026 ${y0 + H - 18}L54 ${y0 + H - 14}Z`} fill={teinte(i)} /></g>
							{ouvert && <NoteBh x={92} y={y0 + H / 2 - (L.length - 1) * (dernier ? 39 : 36) + 16} texte={txt} debut={debut + 0.15} taille={dernier ? 74 : 68} max={14} />}
						</g>
					);
				})}
				{niveaux.map((_, i) => i ? <FeuilleBh key={i} x={50} y={184 + i * H} w={980} h={H - 16} arrache={i * ecart} n={i} couleur={['#8fd9b6', '#ffd84d', '#9ecbff'][i % 3]} /> : null)}
				{(() => {
					// le cerveau du moment : il tombe du niveau d'avant et s'écrase un peu
					const debut = ic * ecart, u = t - debut, chute = ic ? borne(u / 0.3) : 1, y = ic ? milieu(ic - 1) + (milieu(ic) - milieu(ic - 1)) * chute * chute : milieu(0), s = ic ? taille(ic - 1) + (taille(ic) - taille(ic - 1)) * pose(u / 0.5) : taille(0) * pose((u + 0.1) / 0.4);
					const v = u - 0.3, ec = ic && v > 0 && v < 0.9 ? 0.24 * Math.exp(-5 * v) * Math.cos(v * 16) : 0, roi = ic === n - 1 && ic > 0 ? ressortA(t, debut + 0.55, 260, 11) : 0, bat = 1 + 0.02 * Math.sin(t * 5) * (1 + ic);
					return (
						<g transform={`translate(808 ${y.toFixed(1)}) scale(${(bat * (1 + ec * 0.8)).toFixed(4)} ${(bat * (1 - ec)).toFixed(4)})`}>
							<PictoBh nom="cerveau" x={0} y={roi * 16 * s} s={s} debut={-9} flotte={false} />
							{roi > 0.02 && <g data-bloc="16" transform={`translate(${-6 * s} ${(-96 * s - 260 * (1 - Math.min(1, roi))).toFixed(1)}) rotate(-7) scale(${(s * Math.min(1.1, roi)).toFixed(3)})`}><ObjetDessin e="👑" x={0} y={0} taille={128} /></g>}
							{ic > 0 && v > 0 && ic < n - 1 && [-1, 1].map((c) => <g key={c} data-bloc="10" transform={`translate(${c * 122 * s} ${-54 * s}) rotate(${c * 20 + 6 * Math.sin(t * 11 + c)}) scale(${(s * ressortA(t, debut + 0.35, 300, 10)).toFixed(3)})`}><ObjetDessin e="⚡" x={0} y={0} taille={84} /></g>)}
						</g>
					);
				})()}
			</EncreCtx.Provider></ThemeCtx.Provider>
		</PlanBh>
	);
};
/** le bonhomme en très gros, avec une légende de mème en haut (« QUAND… ») et une en bas : la réaction qui fait rire */
export const MemeReaction: React.FC<{haut: string; bas?: string; humeur?: HumeurBh; tenue?: TenueBh; fond?: string; basDebut?: number; parle?: boolean}> = ({haut, bas, humeur: voulue = 'choc', tenue, fond = 'papier', basDebut = 1, parle = false}) => {
	const humeur = choisi('humeur du bonhomme', NOMS_HUMEURS, voulue, 'choc'), t = useTA(), k = ressortA(t, 0, 260, 11), kb = ressortA(t, basDebut, 260, 12), ub = bas ? t - basDebut : -1, ec = ub > 0 && ub < 0.8 ? 0.1 * Math.exp(-6 * ub) * Math.sin(ub * 20) : 0;
	// le corps joue la même humeur que le visage ; à la seconde légende, il en rajoute
	const [p0, p1]: [PoseBh, PoseBh] = ({choc: ['choc', 'tete_mains'], peur: ['choc', 'tete_mains'], rire: ['bras_leves', 'saute'], content: ['salut', 'bras_leves'], fache: ['poing', 'bras_croises'], triste: ['repos', 'tete_mains'], perdu: ['pense', 'haussement'], blase: ['bras_croises', 'haussement'], malin: ['bras_croises', 'montre'], amoureux: ['bras_leves', 'bras_croises'], ko: ['repos', 'tete_mains'], neutre: ['repos', 'haussement']} as Record<HumeurBh, [PoseBh, PoseBh]>)[humeur];
	const texte = (s: string, y: number, kk: number) => (
		<AbsoluteFill style={{alignItems: 'center', paddingTop: y, pointerEvents: 'none'}}>
			<div style={{width: y > 800 ? 830 : 980, textAlign: 'center', fontFamily: 'Inter, sans-serif', fontWeight: 900, fontSize: 78, lineHeight: 1.05, textTransform: 'uppercase', color: '#fff', WebkitTextStroke: '9px #111', paintOrder: 'stroke fill', letterSpacing: 1, transform: `scale(${0.8 + 0.2 * kk})`, opacity: Math.min(1, kk * 1.5)} as React.CSSProperties}>{insec(s)}</div>
		</AbsoluteFill>
	);
	return (
		<AbsoluteFill>
			<PlanBh fond={fond} zoom={[[0, 1.56], [0.2, 1.36], [basDebut, bas ? 1.44 : 1.36]]} vers={[540, 800]} secousses={bas ? [0.05, basDebut] : [0.05]} deco={false}>
				<g transform={`translate(540 1645) scale(${((0.8 + 0.2 * k) * (1 + ec)).toFixed(4)} ${((0.8 + 0.2 * k) * (1 - ec)).toFixed(4)})`}>
					<Bonhomme x={0} y={0} s={2.04} pose={bas ? [[0, p0], [basDebut, p1]] : p0} humeur={humeur} tenue={tenue} parle={parle} entree="aucune" ombre={false} />
				</g>
			</PlanBh>
			{texte(haut, 190, k)}
			{bas && t >= basDebut && texte(bas, 1184, kb)}
		</AbsoluteFill>
	);
};
