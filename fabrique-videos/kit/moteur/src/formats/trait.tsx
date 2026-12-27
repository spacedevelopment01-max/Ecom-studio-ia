// Outils communs aux formats racontés et dessinés (bonhommes, astuce, etsi, peur) : leurs polices, le temps de la vidéo
// entière (pour la bouche qui suit la voix et les sous-titres propres à un format), un trait qui se dessine tout seul,
// des flèches, l'effet « crayon » qui fait vivre les traits, et des valeurs qui changent dans le temps (images clés).
// Ce fichier n'est pas exporté par formats/index.ts : chaque format l'importe lui-même.
import React, {createContext, useContext, useEffect, useState} from 'react';
import {Internals, continueRender, delayRender, staticFile, useCurrentFrame, interpolate, Easing, spring, getInputProps} from 'remotion';
export const COUVERTURE_A = Boolean(((typeof window === 'undefined' ? {} : getInputProps()) as {couverture?: boolean})?.couverture);   // la couverture se fait sans sous-titres
import minutage from '../courante/minutage.json';
import {insecable, motsEntiers} from '../insecable';
import {LARGE, grouperMots, motsEcrits} from '../groupes';
import {enRoute} from '../mouvement';

export const FPS_A = 30;
export const BALOO = 'Baloo2, Lilita, Inter, sans-serif';
export const BRICOLAGE = 'Bricolage, Inter, sans-serif';
export const INSTRUMENT = 'Instrument, Inter, sans-serif';
export const CALADEA = 'Caladea, Georgia, serif';
/** l'écriture à la main, au feutre ou à la craie (étroite : une lettre fait un gros tiers de sa taille) */
export const MANUSCRITE = 'CaveatBrush, Baloo2, Inter, sans-serif';

// ---------- les polices (fichiers dans public/polices, licence OFL à côté) ----------
const POLICES: [string, string, string, string?][] = [
	['Baloo2', 'Baloo2-800.ttf', '800'],
	['Bricolage', 'Bricolage-600.ttf', '600'], ['Bricolage', 'Bricolage-800.ttf', '800'],
	['Instrument', 'Instrument-400.ttf', '400'], ['Instrument', 'Instrument-700.ttf', '700'],
	['Caladea', 'Caladea-700.ttf', '700'], ['Caladea', 'Caladea-700-italique.ttf', '700', 'italic'],
	['CaveatBrush', 'CaveatBrush-400.ttf', '400'],
];
let pretes: Promise<void> | null = null;
export const chargerPolicesA = () => pretes || (pretes = Promise.all(POLICES.map(([nom, f, w, s]) =>
	new FontFace(nom, `url(${staticFile('polices/' + f)})`, {weight: w, style: s || 'normal'}).load()
		.then((ff) => { (document.fonts as any).add(ff); }).catch(() => {}))).then(() => {}));
/** à appeler dans chaque composant « plein écran » d'un format : le rendu attend que les polices soient là */
export const usePolicesA = () => {
	const [h] = useState(() => delayRender('polices des formats')), [pret, setPret] = useState(false);
	// 3.33 : l'image n'est prise qu'une fois le format redessiné avec les vraies polices (les sous-titres se mesurent avec elles)
	useEffect(() => { chargerPolicesA().then(() => setPret(true)); }, []);
	useEffect(() => { if (pret) continueRender(h); }, [pret, h]);
	return pret;
};

// ---------- le temps ----------
/** temps du plan (0 = début du plan), en secondes */
export const useTA = () => enRoute(useCurrentFrame() / FPS_A);
/** temps de la vidéo entière (celui de minutage.json), même à l'intérieur d'un plan */
export const useTempsVideo = () => {
	const f = useCurrentFrame();
	const c = useContext(Internals.SequenceContext);
	return (f + (c ? c.cumulatedFrom + c.relativeFrom : 0)) / FPS_A;
};
export type Mot = {w: string; s: number; e: number};
// comme dans Film.tsx : la ponctuation seule, les milliers et les signes se collent au mot d'avant
export const MOTS_A: Mot[] = motsEcrits(((minutage as any).mots || []).map((m: Mot) => ({...m, w: m.w.replace(/[«»]/g, '')})));
/** le mot dit au temps t (temps de la vidéo), ou null */
export const motA = (t: number): Mot | null => {
	let a = 0, b = MOTS_A.length - 1;
	while (a <= b) {
		const m = (a + b) >> 1, x = MOTS_A[m];
		if (t < x.s - 0.02) b = m - 1; else if (t > x.e + 0.02) a = m + 1; else return x;
	}
	return null;
};
/** ouverture de la bouche (0 à 1) d'après la voix : elle s'ouvre et se ferme à chaque syllabe du mot dit */
export const boucheA = (t: number) => {
	const m = motA(t);
	if (!m) return 0;
	const syll = Math.max(1, (m.w.toLowerCase().match(/[aeiouyàâäéèêëîïôöûùüœ]+/g) || []).length);
	const p = Math.min(1, Math.max(0, (t - m.s) / Math.max(0.06, m.e - m.s)));
	return 0.25 + 0.75 * Math.abs(Math.sin(p * Math.PI * syll));
};
/** la forme de la bouche au temps t, d'après la voyelle qui est en train d'être dite : de -1 (étirée : « i », « é ») à 1 (ronde : « ou », « o ») */
const SONS_A: [RegExp, number][] = [[/^(ou|oû|où|o|ô|œ|u|û|ü|eu|au|eau)/, 1], [/^(on|om|un|um)/, 0.75], [/^(oi|oî)/, 0.3], [/^(i|î|ï|y|é|è|ê|ai|aî|ei|in|im)/, -1]];
export const voyelleA = (t: number) => {
	const m = motA(t); if (!m) return 0;
	const mot = m.w.toLowerCase().replace(/[^a-zàâäéèêëîïôöûùüœ]+$/, ''), court = mot.replace(/e(s|nt)?$/, ''), V = ((/[aeiouyàâäéèêëîïôöûùüœ]/.test(court) ? court : mot).match(/eau|ou|oû|où|oi|oî|on|om|un|um|au|ai|aî|ei|eu|an|am|en|em|in|im|[aeiouyàâäéèêëîïôöûùüœ]/g) || ['a']).map((v) => (SONS_A.find(([r]) => r.test(v)) || [null, 0])[1]);
	// le « e » muet de la fin d'un mot ne se dit pas
	const u = Math.min(V.length - 1, Math.max(0, ((t - m.s) / Math.max(0.06, m.e - m.s)) * V.length - 0.5)), i = Math.min(V.length - 1, Math.floor(u)), k = V[i] + ((V[i + 1] ?? V[i]) - V[i]) * (u - i);
	return Math.round(k * 4) / 4;   // par crans : une même bouche n'est sculptée qu'une fois
};

// ---------- valeurs qui changent dans le temps ----------
/** un nombre, ou des images clés [[temps, valeur], …] (temps du plan) : la valeur glisse d'une clé à l'autre */
export type Anime = number | [number, number][];
export const val = (v: Anime | undefined, t: number, defaut = 0, duree = 0.45): number => {
	if (v === undefined) return defaut;
	if (typeof v === 'number') return v;
	if (!v.length) return defaut;
	let r = v[0][1];
	for (let i = 1; i < v.length; i++) {
		const [ti, vi] = v[i];
		if (t >= ti) r = interpolate(t, [ti, ti + duree], [v[i - 1][1], vi], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic)});
	}
	return r;
};
/** un choix (pose, humeur, étape…) ou des clés [[temps, choix], …] : renvoie [choix actuel, choix d'avant, temps du changement] */
export type Suite<T extends string> = T | [number, T][];
export const etat = <T extends string>(v: Suite<T> | undefined, t: number, defaut: T): [T, T, number] => {
	if (v === undefined) return [defaut, defaut, -99];
	if (typeof v === 'string') return [v, v, -99];
	let cur = v[0] ? v[0][1] : defaut, prev = cur, depuis = -99;
	for (let i = 1; i < v.length; i++) if (t >= v[i][0] && v[i][1] !== cur) { prev = cur; cur = v[i][1]; depuis = v[i][0]; }
	return [cur, prev, depuis];
};
export const ressortA = (t: number, debut = 0, raideur = 160, amorti = 13) =>
	spring({frame: Math.round((t - debut) * FPS_A), fps: FPS_A, config: {stiffness: raideur, damping: amorti}});
export const entreA = (t: number, a: number, b: number, de = 0, vers = 1, ease = Easing.out(Easing.cubic)) =>
	interpolate(t, [a, b], [de, vers], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease});
/** hasard fixe (le même à chaque rendu) */
export const hasard = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ---------- texte sur plusieurs lignes (SVG) ----------
/** coupe un texte en lignes d'environ `max` caractères */
export const lignesA = (texte: string, max = 22): string[] => {
	const L: string[] = []; let l = '';
	for (const w of motsEntiers(texte)) {
		if (l && (l + ' ' + w).length > max) { L.push(l); l = w; } else l = l ? l + ' ' + w : w;
	}
	if (l) L.push(l);
	return L;
};
/** remplace l'espace avant « ? ! : ; » par une espace insécable (la ponctuation ne part jamais seule à la ligne) */
export const insec = insecable;

// ---------- le crayon ----------
/** filtre « crayon » : les traits tremblent un peu, et changent légèrement toutes les 4 images (effet dessin animé fait main) */
export const Crayon: React.FC<{id?: string; force?: number; vivant?: boolean}> = ({id = 'crayon', force = 6, vivant = true}) => {
	const f = useCurrentFrame();
	const graine = vivant ? 1 + (Math.floor(f / 4) % 3) : 4;
	return (
		<filter id={id} x="-10%" y="-10%" width="120%" height="120%">
			<feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves={2} seed={graine} />
			<feDisplacementMap in="SourceGraphic" scale={force} />
		</filter>
	);
};

/** 3.34 : avec quoi sont faits les traits d'une feuille : `encre` (un feutre), `craie` (sur une ardoise). Sans rien, un trait a du volume comme le reste du dessin */
export const EncreCtx = createContext<'encre' | 'craie' | undefined>(undefined);
/** un trait qui se dessine tout seul entre `debut` et `debut + duree` (temps du plan) */
export const Trace: React.FC<{d: string; debut?: number; duree?: number; couleur?: string; epaisseur?: number; remplir?: string; remplirApres?: number; opacite?: number; tirets?: boolean; filtre?: string; rond?: boolean}> = ({d, debut = 0, duree = 0.6, couleur = '#1d1d1f', epaisseur = 7, remplir = 'none', remplirApres, opacite = 1, tirets, filtre, rond = true}) => {
	const t = useTA(), p = entreA(t, debut, debut + duree, 0, 1, Easing.inOut(Easing.quad)), encre = useContext(EncreCtx);
	if (p <= 0) return null;
	const fr = remplir !== 'none' ? entreA(t, remplirApres ?? debut + duree * 0.7, (remplirApres ?? debut + duree * 0.7) + 0.25) : 0, reste = encre && fr > 0 ? 1 - fr : undefined;   // sur une feuille, le trait de feutre s'efface pendant que la forme coloriée prend son volume
	return (
		<g filter={filtre ? `url(#${filtre})` : undefined} opacity={opacite}>
			{remplir !== 'none' && <path d={d} fill={remplir} opacity={fr} stroke="none" />}
			{tirets
				? <path data-argile={encre} d={d} fill="none" stroke={couleur} strokeWidth={epaisseur} strokeLinecap="round" strokeDasharray={`${epaisseur * 2} ${epaisseur * 1.8}`} opacity={reste === undefined ? p : p * reste} />
				: <path data-argile={encre} d={d} fill="none" stroke={couleur} strokeWidth={epaisseur} strokeLinecap={rond ? 'round' : 'butt'} strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} opacity={reste} />}
		</g>
	);
};

/** une flèche (droite ou courbe) qui se dessine de `de` vers `a`, la pointe arrive à la fin */
export const Fleche: React.FC<{de: [number, number]; a: [number, number]; courbe?: number; debut?: number; duree?: number; couleur?: string; epaisseur?: number; filtre?: string; pointe?: number}> = ({de, a, courbe = 0.25, debut = 0, duree = 0.5, couleur = '#1d1d1f', epaisseur = 7, filtre, pointe = 1}) => {
	const t = useTA(), encre = useContext(EncreCtx);
	const mx = (de[0] + a[0]) / 2, my = (de[1] + a[1]) / 2, dx = a[0] - de[0], dy = a[1] - de[1];
	const cx = mx - dy * courbe, cy = my + dx * courbe;
	const d = `M ${de[0]} ${de[1]} Q ${cx} ${cy} ${a[0]} ${a[1]}`;
	const ang = Math.atan2(a[1] - cy, a[0] - cx), L = (18 + epaisseur * 2.2) * pointe;
	const kp = entreA(t, debut + duree * 0.85, debut + duree + 0.12);
	const p1 = [a[0] - L * Math.cos(ang - 0.5), a[1] - L * Math.sin(ang - 0.5)], p2 = [a[0] - L * Math.cos(ang + 0.5), a[1] - L * Math.sin(ang + 0.5)];
	return (
		<g filter={filtre ? `url(#${filtre})` : undefined}>
			<Trace d={d} debut={debut} duree={duree} couleur={couleur} epaisseur={epaisseur} />
			{kp > 0 && <path data-argile={encre} d={`M ${p1[0]} ${p1[1]} L ${a[0]} ${a[1]} L ${p2[0]} ${p2[1]}`} fill="none" stroke={couleur} strokeWidth={epaisseur} strokeLinecap="round" strokeLinejoin="round" opacity={kp} />}
		</g>
	);
};

// ---------- des sous-titres mot par mot, dessinés par un format (quand config.json dit "sousTitres": "aucun") ----------
export const GROUPES_A: Mot[][] = grouperMots(MOTS_A, 'bas', 3);
/** 3.33 : la place des sous-titres d'un format, la même que celle des grands sous-titres (Film.tsx) : le bas jamais sous 1510 (dessous,
 * les applications écrivent la légende) et 830 px de large au plus (à droite, leurs boutons). Avant, chaque format avait la sienne :
 * quatre descendaient sous la légende, et ceux de « astuce » s'écrivaient sur le texte de la carte. */
export const BAS_ST = 1510;
let regle: CanvasRenderingContext2D | null = null;
const tailles = new Map<string, number>();
/** la taille d'une ligne de sous-titres : elle rétrécit juste ce qu'il faut pour tenir sur une ligne, jamais sous 72 % (elle passe alors
 * sur deux lignes, qui montent). `marge` = l'espace autour d'un mot, en part de la taille ; `cadre` = les bords de la pastille, en pixels */
export const tailleLigne = (mots: string[], police: string, poids: number | string, taille: number, marge = 0.28, cadre = 0, grossit = 1) => {
	const cle = [document.fonts?.size, police, poids, taille, marge, cadre, grossit, ...mots].join('|'), vue = tailles.get(cle);   // une police de plus : on remesure
	if (vue) return vue;
	regle = regle || document.createElement('canvas').getContext('2d'); if (!regle) return taille;
	regle.font = `${poids} ${taille}px ${police}`;
	const large = mots.reduce((s, m) => s + regle!.measureText(m).width + marge * taille, 0) + (grossit > 1 ? Math.max(...mots.map((m) => m.length)) * taille * 0.55 * (grossit - 1) : 0);
	const k = Math.max(0.7, Math.min(1, (LARGE - cadre) / large)), t = k < 1 ? Math.floor(taille * k) : taille;
	tailles.set(cle, t); return t;
};
/** 3.34 : où passer à la ligne, une fois pour toutes, avec la place du mot qui grossit : avant, un groupe tout juste assez court tenait sur une
 *  ligne, puis sautait sur deux à chaque mot dit, et revenait */
const couperLignes = (mots: string[], police: string, poids: number | string, taille: number, marge: number, cadre: number, grossit: number) => {
	const L: number[][] = [[]]; let large = 0, plus = 0;
	if (regle) regle.font = `${poids} ${taille}px ${police}`;
	mots.forEach((m, i) => {
		const l = (regle ? regle.measureText(m).width - m.length : m.length * taille * 0.58) + marge * taille, g = m.length * taille * 0.55 * (grossit - 1);
		if (L[L.length - 1].length && large + l + Math.max(plus, g) > LARGE + 8 - cadre / 2) { L.push([]); large = 0; plus = 0; }
		L[L.length - 1].push(i); large += l; plus = Math.max(plus, g);
	});
	return L;
};
/**
 * Des sous-titres par groupes de 3 mots au plus. `centre` = leur milieu (490 : sous une carte qui laisse la place des boutons). `unParUn` = les mots apparaissent quand ils sont dits ; `grossit` = le mot
 * dit grossit (1 = non) ; `actif` = la couleur du mot dit ; `contour` = contour épais (ou rien) ; `fond` = une pastille derrière.
 */
export const SousTitresA: React.FC<{y?: number; centre?: number; police?: string; poids?: number; taille?: number; couleur?: string; actif?: string; contour?: string; fond?: string; unParUn?: boolean; grossit?: number}> = ({y = 1390, centre = 540, police = 'Inter, sans-serif', poids = 900, taille = 84, couleur = '#ffd400', actif = '#ffd400', contour, fond, unParUn, grossit = 1}) => {
	const tv = useTempsVideo();
	if (COUVERTURE_A) return null;
	const i = GROUPES_A.findIndex((g, k) => tv >= g[0].s - 0.05 && tv < (GROUPES_A[k + 1] ? Math.min(GROUPES_A[k + 1][0].s - 0.05, g[g.length - 1].e + 0.7) : g[g.length - 1].e + 0.7));
	if (i < 0) return null;
	const g = GROUPES_A[i], mots = g.map((m) => m.w.replace(/[.,:;]$/, '')), cadre = fond ? 52 : 0;
	const bas = Math.min(BAS_ST, Math.round(y + taille * 1.1 + (fond ? 20 : 0)));   // `y` = le haut d'une ligne ; deux lignes montent
	taille = tailleLigne(mots, police, poids, taille, 0.28, cadre, grossit);
	const k0 = entreA(tv, g[0].s - 0.05, g[0].s + 0.1);   // 3.33 : il grandit à peine, et reste plein dès sa première image (un fondu à chaque groupe de mots le rendait pâle, puis illisible au changement de phrase)
	return (
		<div style={{position: 'absolute', left: centre - 540, width: 1080, bottom: 1920 - bas, display: 'flex', justifyContent: 'center', pointerEvents: 'none'}}>
			<div data-sous-titres style={{maxWidth: LARGE + 8 + cadre / 2, textAlign: 'center', lineHeight: 1.1, ...(fond ? {background: fond, borderRadius: 26, padding: '10px 26px', boxShadow: '0 10px 30px rgba(0,0,0,.18)', transform: `scale(${0.94 + 0.06 * k0})`} : {})}}>
				{couperLignes(mots, police, poids, taille, 0.28, cadre, grossit).map((ligne, n) => <div key={n} style={{whiteSpace: 'nowrap'}}>{ligne.map((k) => {
					const m = g[k], vu = !unParUn || tv >= m.s - 0.04, dit = tv >= m.s - 0.04 && tv <= m.e + 0.05 && !(g[k + 1] && tv >= g[k + 1].s - 0.04);   // un seul mot à la fois : deux mots grossis ensemble passaient la ligne, le temps de deux images
					const kk = unParUn ? entreA(tv, m.s - 0.04, m.s + 0.1, 0, 1, Easing.out(Easing.back(2))) : 1;
					return (
						<span key={k} style={{display: 'inline-block', margin: `0 ${taille * 0.14 + (dit && grossit > 1 ? mots[k].length * taille * 0.55 * (grossit - 1) / 2 : 0)}px`, fontFamily: police, fontWeight: poids, fontSize: taille, letterSpacing: -1, color: dit ? actif : couleur, opacity: vu ? 1 : 0, transform: `scale(${(dit ? grossit : 1) * (0.6 + 0.4 * kk)})`,
							...(contour ? {WebkitTextStroke: `${Math.round(taille / 7)}px ${contour}`, paintOrder: 'stroke fill', textShadow: '0 6px 24px rgba(0,0,0,.7)'} : {})} as React.CSSProperties}>
							{mots[k]}
						</span>
					);
				})}</div>)}
			</div>
		</div>
	);
};
