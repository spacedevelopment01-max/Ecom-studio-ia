// Ce qui fait vivre l'image dans tous les styles (3.34, « je veux que tu apportes ces améliorations à tous les styles ») : le fond qui
// a une lumière, un décor et une matière, la caméra qui repart à chaque plan, les passages entre deux plans, les textes qui arrivent
// avec du poids, les fêtes et les éclats. Tout est calculé d'après le temps du film : le rendu est le même à chaque fois, et rien ne
// saute quand deux plans se suivent sur le même fond. Léger exprès : des dégradés et des formes simples, jamais un flou plein écran.
import React, {createContext, useContext} from 'react';
import {AbsoluteFill, Freeze, Internals, Sequence, interpolate, useCurrentFrame} from 'remotion';
import {DECORS, hasard, type Tons} from './decors';
import {REGLAGE, SIGNES, UNIV, type Grains, type PassageUnivers} from './univers';
import {ACCENT} from './identite';

export {hasard} from './decors';
const N = (n: number) => Array.from({length: n}, (_, i) => i);
export const borne = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
/** arrive vite et se pose (la courbe de presque tout) */
export const pose = (x: number) => { const u = borne(x); return u >= 1 ? 1 : 1 - Math.pow(2, -10 * u); };
/** prend de l'élan, puis file */
export const file = (x: number) => { const u = borne(x); return u * u * u; };
export const doux = (x: number) => { const u = borne(x); return u * u * (3 - 2 * u); };
/** dépasse un peu, puis revient */
export const rebond = (x: number, d = 1.9) => { const u = borne(x) - 1; return 1 + (d + 1) * u * u * u + d * u * u; };

// ---------- les couleurs ----------
const lire = (c: string): [number, number, number] => { const h = c.replace('#', ''), v = h.length === 3 ? h.split('').map((x) => x + x).join('') : h; const n = parseInt(v.slice(0, 6), 16); return Number.isFinite(n) ? [n >> 16, (n >> 8) & 255, n & 255] : [20, 24, 48]; };
export const mele = (a: string, b: string, k: number) => { const A = lire(a), B = lire(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
export const voile = (c: string, o: number) => `rgba(${lire(c).join(',')},${o})`;
export const clarte = (c: string) => { const [r, g, b] = lire(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
/** les tons d'un décor, tirés des trois couleurs du fond ; sur un fond clair, le décor est plus foncé que le fond */
/** un motif qui se répète (points, lignes, grille, rayures obliques) et qui glisse sans fin : peint UNE fois, une case plus grand que sa place, puis seulement déplacé.
 *  `pas` = la case qui se répète, en pixels ; `vx`, `vy` = sa vitesse par seconde. Des rayures obliques se répètent en largeur tous les `largeur / sin(angle)`. */
export const Trame: React.FC<{t: number; pas: [number, number]; vx?: number; vy?: number; opacity?: number; style: React.CSSProperties}> = ({t, pas: [px, py], vx = 0, vy = 0, opacity, style}) => {
	const reste = (a: number, n: number) => (((a % n) + n) % n).toFixed(2);
	return <div style={{position: 'absolute', left: -px, top: -py, right: 0, bottom: 0, opacity, pointerEvents: 'none', willChange: 'transform', transform: `translate(${reste(vx * t, px)}px, ${reste(vy * t, py)}px)`, ...style}} />;
};
/** la matière d'une pellicule ancienne, posée sur tout l'écran : peinte UNE fois, plus grande que l'écran, puis seulement déplacée `rythme` fois par seconde.
 *  (Un bruit recalculé en plein écran à chaque image prenait à lui seul près de la moitié du temps de montage.) `teinte` : rouge, vert, bleu de 0 à 1 */
export const Pellicule: React.FC<{id: string; teinte: [number, number, number]; dose: number; force: number; rythme?: number; frequence?: number}> = ({id, teinte, dose, force, rythme = 12, frequence = 0.9}) => {
	const h = Math.imul(Math.floor(useTempsFilm() * rythme) + 1, 2654435761) >>> 0;
	return (
		<svg width={1280} height={2048} style={{position: 'absolute', left: 0, top: 0, maxWidth: 'none', opacity: force, pointerEvents: 'none', willChange: 'transform', transform: `translate(${-(h % 190)}px, ${-((h >>> 9) % 120)}px)`}}>
			<filter id={id} x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency={frequence} numOctaves={2} seed={3} /><feColorMatrix values={`0 0 0 0 ${teinte[0]}  0 0 0 0 ${teinte[1]}  0 0 0 0 ${teinte[2]}  0 0 0 ${dose} 0`} /></filter>
			<rect width={1280} height={2048} filter={`url(#${id})`} />
		</svg>
	);
};
/** un fond clair se signale (`data-clair`) : le grain de toute l'image (Film.tsx) y est quatre fois plus léger, sinon il s'y voit et alourdit le fichier */
export const siClair = (c: string | boolean): {'data-clair'?: string} => (c === true || (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) && clarte(c) > 0.6) ? {'data-clair': ''} : {});
export const tonsDe = ([a, b, c]: [string, string, string]): Tons => clarte(a) > 0.6
	? {loin: mele(a, c, 0.22), moyen: mele(a, c, 0.34), pres: mele(mele(a, c, 0.5), '#3a2414', 0.12), vif: c, lueur: mele(UNIV.lumiere, '#ffffff', 0.4)}
	: {loin: mele(b, c, 0.24), moyen: mele(a, b, 0.62), pres: mele(a, '#000000', 0.34), vif: mele(c, UNIV.lumiere, 0.3), lueur: UNIV.lumiere};

// ---------- le temps et la caméra du film ----------
/** le temps de la vidéo entière, même à l'intérieur d'un plan */
export const useTempsFilm = () => { const f = useCurrentFrame(), c = useContext(Internals.SequenceContext); return (f + (c ? c.cumulatedFrom + c.relativeFrom : 0)) / 30; };
/** la durée de la vidéo entière, même à l'intérieur d'un plan (`useVideoConfig` y donne celle du plan) */
export const useDureeFilm = () => { const v = Internals.useVideo(); return (v ? v.durationInFrames : 900) / 30; };
/** la durée du plan où l'on est, en secondes (très longue hors d'une vidéo : un essai, une image seule) */
export const useDureePlan = () => { const v = Internals.useUnsafeVideoConfig(); return v ? v.durationInFrames / 30 : 999; };
/** les moments où l'image change (écrits par Film.tsx) : la caméra du décor repart à chacun d'eux */
export const Coupes = createContext<number[]>([]);
const place = (i: number) => (i <= 0 ? 0 : Math.sin(i * 2.4) * 92);
export const voyage = (t: number, C: number[]) => { let i = 0; while (i < C.length && C[i] <= t + 1e-3) i++; return i ? place(i - 1) + (place(i) - place(i - 1)) * pose((t - C[i - 1]) / 0.95) : 0; };

// ---------- les particules ----------
const roule = (v: number, l: number) => ((v % l) + l) % l;
/** les particules du sujet : `t` = le temps du film. `force` : 1 dans un fond, 0,6 par-dessus une vraie image */
export const Particules: React.FC<{type?: Grains; t: number; nombre?: number; couleur?: string; force?: number; signe?: string}> = ({type = UNIV.grains, t, nombre = 24, couleur = UNIV.lumiere, force = 1, signe = UNIV.signe || 'etoile'}) => {
	const id = `grain-${type}`, I = N(type === 'signes' ? Math.round(nombre * 0.42) : type === 'pluie' ? nombre * 2 : nombre);
	const un = (i: number): React.ReactNode => {
		const a = hasard(i + 1), b = hasard(i + 40), c = hasard(i + 90), x0 = a * 1240 - 80;
		switch (type) {
			case 'braises': { const y = 1990 - roule(t * (90 + 150 * c) + b * 2100, 2100), x = x0 + Math.sin(t * (0.8 + b) + i) * 46; return <circle key={i} cx={x} cy={y} r={(2.5 + 6 * b)} fill={i % 3 ? couleur : '#fff2c4'} opacity={force * (0.35 + 0.5 * Math.abs(Math.sin(t * (4 + 5 * c) + i))) * borne((y + 60) / 700)} />; }
			case 'neige': { const y = roule(t * (60 + 90 * c) + b * 2000, 2000) - 40, x = x0 + Math.sin(t * 0.7 + i) * 40; return <circle key={i} cx={x} cy={y} r={2.5 + 6 * c * c} fill="#fff" opacity={force * (0.28 + 0.4 * b)} />; }
			case 'cendres': { const y = roule(t * (34 + 50 * c) + b * 2000, 2000) - 40, x = roule(x0 + t * (18 + 30 * b), 1240) - 80; return <path key={i} d="M-4 -2L2 -4 5 1 -1 4z" transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(t * 40 * (a - 0.5) + i * 40).toFixed(1)}) scale(${(0.6 + 1.3 * c).toFixed(2)})`} fill={mele(couleur, '#c9c9d2', 0.7)} opacity={force * (0.2 + 0.34 * b)} />; }
			case 'bulles': { const y = 1990 - roule(t * (70 + 90 * c) + b * 2100, 2100), r = 6 + 24 * a * a, x = x0 + Math.sin(t * (0.9 + b) + i * 2) * 26; return <g key={i} opacity={force * (0.24 + 0.34 * c)}><circle cx={x} cy={y} r={r} fill={voile(couleur, 0.16)} stroke={mele(couleur, '#ffffff', 0.4)} strokeWidth={2.4} /><path d={`M${x - r * 0.55} ${y - r * 0.1}a${r * 0.6} ${r * 0.6} 0 0 1 ${r * 0.45} ${-r * 0.45}`} stroke="#fff" strokeWidth={3} fill="none" strokeLinecap="round" /></g>; }
			case 'feuilles': { const y = roule(t * (70 + 70 * c) + b * 2050, 2050) - 70, x = x0 + Math.sin(t * 0.9 + i * 1.3) * 90; return <path key={i} d={SIGNES.feuille} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(Math.sin(t * 1.1 + i) * 60 + i * 50).toFixed(1)}) scale(${(0.16 + 0.3 * c).toFixed(2)} ${(0.3 * Math.cos(t * 1.6 + i) + 0.12).toFixed(3)})`} fill={couleur} opacity={force * (0.2 + 0.25 * a)} />; }
			case 'etoiles': { const y = b * 1500, s = 1.5 + 4 * c * c; return <circle key={i} cx={x0} cy={y} r={s} fill="#fff" opacity={force * (0.25 + 0.6 * Math.abs(Math.sin(t * (0.6 + 1.6 * a) + i * 2)))} />; }
			case 'lucioles': { const x = x0 + Math.sin(t * (0.5 + 0.5 * b) + i * 2) * 90, y = 500 + b * 1300 + Math.cos(t * (0.4 + 0.5 * c) + i) * 80, o = Math.max(0, Math.sin(t * (1.1 + a) + i * 1.7)); return <g key={i} opacity={force * o * 0.8}><circle cx={x} cy={y} r={26 + 12 * c} fill={`url(#${id})`} /><circle cx={x} cy={y} r={3.4 + 2 * c} fill="#fffbe0" /></g>; }
			case 'pluie': { const y = roule(t * (1500 + 700 * c) + b * 2300, 2300) - 160, x = x0 + 60 - y * 0.12; return <path key={i} d={`M${x.toFixed(1)} ${y.toFixed(1)}l${-(7 + 5 * c).toFixed(1)} ${(62 + 50 * c).toFixed(1)}`} stroke={mele(couleur, '#ffffff', 0.5)} strokeWidth={2 + c} opacity={force * (0.1 + 0.16 * b)} strokeLinecap="round" />; }
			case 'carres': { const y = 1980 - roule(t * (50 + 90 * c) + b * 2100, 2100), s = 8 + 16 * a * a; return <rect key={i} x={Math.round(x0 / 12) * 12} y={y} width={s} height={s} rx={2} fill={i % 4 ? couleur : ACCENT} opacity={force * (0.12 + 0.3 * b) * (Math.sin(t * 3 + i * 5) > -0.7 ? 1 : 0.3)} />; }
			case 'etincelles': { const T = 1.5 + 1.6 * a, u = roule(t / T + b, 1), n = Math.floor(t / T + b), x = hasard(i * 7 + n) * 1080, y = hasard(i * 13 + n * 3) * 1820, k = Math.sin(Math.PI * borne(u * 1.7)); return k > 0.02 ? <path key={i} d="M0 -20C2 -6 6 -2 20 0 6 2 2 6 0 20 -2 6 -6 2 -20 0 -6 -2 -2 -6 0 -20z" transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(u * 60).toFixed(1)}) scale(${(k * (0.4 + 0.9 * c)).toFixed(3)})`} fill={i % 3 ? couleur : '#fff'} opacity={force * 0.7} /> : null; }
			case 'papiers': { const y = roule(t * (80 + 90 * c) + b * 2050, 2050) - 70, x = x0 + Math.sin(t * 0.8 + i * 1.7) * 60; return <rect key={i} x={-9} y={-6} width={18} height={12} rx={2} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(t * 60 * (a - 0.5) + i * 40).toFixed(1)}) scale(${(0.8 + c).toFixed(2)} ${((0.8 + c) * Math.cos(t * (2 + 2 * b) + i)).toFixed(3)})`} fill={[couleur, ACCENT, '#ffffff'][i % 3]} opacity={force * (0.2 + 0.22 * b)} />; }
			case 'signes': { const y = 2020 - roule(t * (26 + 30 * c) + (i / I.length) * 2200, 2200), s = 0.4 + 0.72 * c, x = 60 + ((i * 0.382) % 1) * 960 + Math.sin(t * 0.5 + i) * 30; return <path key={i} d={SIGNES[signe] || SIGNES.etoile} fillRule="evenodd" transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(Math.sin(t * 0.4 + i * 1.9) * 24).toFixed(1)}) scale(${s.toFixed(2)}) translate(-50 -50)`} fill={mele(couleur, '#ffffff', 0.15)} opacity={force * (0.055 + 0.075 * a)} />; }
			case 'vitesse': { const l = 130 + 330 * c, x = roule(t * (900 + 900 * b) + a * 2400, 2400) - 600; return <rect key={i} x={x} y={b * 1900} width={l} height={2 + 4 * c} rx={3} fill={mele(couleur, '#ffffff', 0.4)} opacity={force * (0.05 + 0.11 * a)} />; }
			case 'vapeur': { const u = roule(t * (0.1 + 0.07 * c) + b, 1), x = 100 + a * 880 + Math.sin(u * 5 + i) * 60; return i < 12 ? <circle key={i} cx={x} cy={1850 - 900 * u} r={60 + 150 * u} fill={`url(#${id})`} opacity={force * 0.34 * Math.sin(Math.PI * u)} /> : null; }
			default: { const y = roule(b * 2000 - t * (12 + 20 * c), 2000) - 40, x = x0 + Math.sin(t * 0.35 + i) * 50, gros = i % 6 === 0; return <circle key={i} cx={x} cy={y} r={gros ? 26 + 26 * c : 2 + 3.4 * c} fill={gros ? `url(#${id})` : mele(couleur, '#ffffff', 0.5)} opacity={force * (gros ? 0.3 : 0.2 + 0.4 * Math.abs(Math.sin(t * 0.8 + i * 2)))} />; }
		}
	};
	return (
		<svg viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none'}}>
			{(type === 'lucioles' || type === 'vapeur' || type === 'poussiere') && <defs><radialGradient id={id}><stop offset="0" stopColor={type === 'vapeur' ? '#ffffff' : couleur} stopOpacity={type === 'vapeur' ? 0.34 : 0.75} /><stop offset="1" stopColor={type === 'vapeur' ? '#ffffff' : couleur} stopOpacity={0} /></radialGradient></defs>}
			{I.map(un)}
		</svg>
	);
};

// ---------- le fond ----------
/** le décor du sujet, dans les tons du fond ; `bas` : de combien il descend (pixels) quand le bas de l'image est occupé */
export const Decor: React.FC<{tons: Tons; nom?: string; bas?: number; force?: number}> = ({tons, nom = UNIV.decor, bas = 0, force = 1}) => {
	const t = useTempsFilm(), C = useContext(Coupes), D = DECORS[nom] || DECORS.collines;
	return <svg viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none'}} opacity={force}><defs><radialGradient id="halo-decor"><stop offset="0" stopColor={tons.lueur} stopOpacity={0.3} /><stop offset="0.5" stopColor={tons.lueur} stopOpacity={0.1} /><stop offset="1" stopColor={tons.lueur} stopOpacity={0} /></radialGradient></defs><g transform={`translate(0 ${bas})`}>{D(tons, t, voyage(t, C))}</g></svg>;
};
/** un fond entier : deux lumières qui se déplacent, le motif de la chaîne, le décor et les particules du sujet, les bords assombris */
export const FondVivant: React.FC<{tons: [string, string, string]; motif?: React.ReactNode; decor?: string | false; grains?: Grains | false; bas?: number}> = ({tons, motif, decor, grains, bas = 0}) => {
	const t = useTempsFilm(), [a, b, c] = tons, k = tonsDe(tons), clair = clarte(a) > 0.6;
	// deux lueurs qui dérivent. Chacune est peinte UNE fois, puis déplacée (`calque`) : un dégradé recalculé à chaque image coûtait cher en temps de montage
	const x1 = 540 + 140 * Math.sin(t * 0.31), y1 = 326 + 96 * Math.cos(t * 0.27), x2 = 540 - 367 * Math.sin(t * 0.19 + 1), y2 = 1114 + 173 * Math.cos(t * 0.23);
	const lueur = (x: number, y: number, rx: number, ry: number, couleur: string, eteint: string): React.CSSProperties => ({position: 'absolute', left: -rx, top: -ry, width: 2 * rx, height: 2 * ry, background: `radial-gradient(50% 50% at 50% 50%, ${couleur} 0%, ${eteint} 100%)`, transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`, willChange: 'transform'});
	return (
		<AbsoluteFill {...siClair(clair)} style={{overflow: 'hidden', background: `linear-gradient(180deg, ${a} 0%, ${mele(a, b, clair ? 0.4 : 0.34)} 58%, ${mele(a, clair ? c : '#000000', clair ? 0.12 : 0.2)} 100%)`}}>
			<div style={lueur(x2, y2, 590, 547, voile(mele(c, UNIV.lumiere, 0.5), 0.2), voile(c, 0))} />
			<div style={lueur(x1, y1, 851, 725, b, voile(b, 0))} />
			{motif}
			{decor !== false && <Decor tons={k} nom={decor || undefined} bas={bas} />}
			{grains !== false && <Particules t={t} type={grains || undefined} />}
			{!clair && <AbsoluteFill style={{background: 'radial-gradient(115% 78% at 50% 44%, rgba(0,0,0,0) 56%, rgba(0,0,0,.36) 100%)', willChange: 'transform'}} />}
		</AbsoluteFill>
	);
};

// ---------- les passages entre deux plans ----------
export type Passage = 'coupe' | 'elan' | 'signature' | 'enchaine';
/** les styles faits de vraies images : une matière dessinée y serait posée comme un autocollant. L'image d'avant s'approche et s'efface sur la suivante */
const VRAIES_IMAGES = new Set(['reel', 'histoire_ecran', 'avantapres']);
export type Lien = {t: number; genre: Passage; sens: number};
/** ces styles ont leurs propres passages (la caméra du dessin animé, la page tournée, la carte qui vole), un titre qui ne bouge pas,
 *  ou une image calculée : le film n'y ajoute rien */
const SANS_PASSAGE = new Set(['dessin', 'motion', 'dessinvie', 'chaquepays', 'cheztoi', 'dossier', 'lepourquoi', 'illusion', 'echappe', 'course', 'descente', 'decoupe', 'pixels', 'fondhypnotique', 'objets', 'miniserie', 'presentateur', 'corps3d', 'decryptage']);
/** ceux-ci gardent leur titre immobile d'un plan à l'autre : seule la signature passe, aux fins de phrase ; entre-temps, c'est leur dessin qui glisse (useArrivee) */
const SIGNATURE_SEULE = new Set(['astuce', 'etsi', 'peur', 'bonhommes']);
/** la matière qui va avec le style, quel que soit le sujet : la fumée pour ce qui fait peur, la page du cahier pour les bonshommes,
 *  les paupières pour un point de vue (« POV » : c'est toi qui clignes des yeux) */
const PASSAGE_DU_STYLE: Record<string, PassageUnivers> = {peur: 'fumee', bonhommes: 'page', pov: 'paupieres'};
/** dans ces styles, la « signature » du sujet passe une fois par question ou par place, sinon aux fins de phrase */
const SIGNATURE_MIN = 5.5;
export const liens = (coupes: number[], mots: {w: string; s: number; e: number}[], duree: number): Lien[] => {
	const style = String(REGLAGE.style || ''), mode = REGLAGE.passages || 'auto';
	if (mode === 'aucun' || (mode === 'auto' && SANS_PASSAGE.has(style))) return coupes.map((t) => ({t, genre: 'coupe', sens: 1}));
	let der = -1;
	return coupes.map((t, i) => {
		// une fin de phrase : le dernier mot dit porte un point, ou un blanc d'au moins 0,28 s dans la voix (sans voix, toutes les coupes)
		const av = mots.filter((m) => m.s < t - 0.02).pop(), ap = mots.find((m) => m.s >= t - 0.02), blanc = !mots.length || !av || !ap || /[.!?…]$/.test(av.w) || ap.s - av.e >= 0.28;
		const ok = blanc && t > 2.4 && t < duree - 2.2 && (der < 0 || t - der >= SIGNATURE_MIN);
		if (ok) der = t;
		return {t, genre: !ok ? (SIGNATURE_SEULE.has(style) ? 'coupe' : 'elan') : VRAIES_IMAGES.has(style) ? 'enchaine' : 'signature', sens: i % 2 ? -1 : 1};
	});
};
/** l'élan d'un plan : il arrive un peu plus grand et se pose, il repart en accélérant. Jamais à la première image de la vidéo */
export const Elan: React.FC<{avant?: Lien; apres?: Lien; duree: number; children: React.ReactNode}> = ({avant, apres, duree, children}) => {
	const f = useCurrentFrame();
	const e = avant && avant.genre !== 'coupe' ? 1 - pose((f + 1) / (avant.genre === 'elan' ? 11 : 15)) : 0, s = apres && apres.genre === 'elan' ? file((f - (duree - 5)) / 5) : 0;
	const z = 1 + (avant && avant.genre !== 'elan' ? 0.13 : 0.075) * e + 0.05 * s, x = (avant ? avant.sens : 1) * 26 * e - (apres ? apres.sens : 1) * 20 * s;
	return <AbsoluteFill style={{isolation: 'isolate', transform: `translateX(${x.toFixed(2)}px) scale(${z.toFixed(5)})`}}>{children}</AbsoluteFill>;
};

/** l'enchaînement de deux vraies images : celle d'avant (figée sur sa dernière image, sans son) s'approche et s'efface sur la suivante */
export const DUREE_ENCHAINE = 9;
export const Muet = createContext(false);
export const Enchaine: React.FC<{duree: number; children: React.ReactNode}> = ({duree, children}) => {
	const f = useCurrentFrame() - duree, k = borne((f + 1) / DUREE_ENCHAINE);
	if (f < 0) return null;
	return (
		<AbsoluteFill style={{opacity: 1 - doux(k), transform: `scale(${(1 + 0.34 * file(k) + 0.06 * k).toFixed(4)})`}}>
			<Muet.Provider value={true}><Freeze frame={Math.max(0, duree - 1)}><Sequence durationInFrames={duree}>{children}</Sequence></Freeze></Muet.Provider>
			<AbsoluteFill style={{background: `radial-gradient(90% 60% at 50% 45%, ${voile(mele(UNIV.lumiere, '#ffffff', 0.35), 0.5)}, ${voile(UNIV.lumiere, 0)})`, opacity: Math.sin(Math.PI * k)}} />
		</AbsoluteFill>
	);
};
const bord = (x0: number, g: number, a: number, pas = 60) => N(Math.ceil(2100 / pas) + 1).map((i) => [x0 + a * (hasard(g + i) - 0.5) * 2 + a * 0.8 * Math.sin(i * 0.7 + g), -90 + i * pas] as [number, number]);
/** le même ruban, aux bords ronds (l'encre, les feuillages) */
const courbe = (L: [number, number][]) => L.slice(1, -1).map(([x, y], i) => `Q${x.toFixed(1)} ${y.toFixed(1)} ${((x + L[i + 2][0]) / 2).toFixed(1)} ${((y + L[i + 2][1]) / 2).toFixed(1)}`).join('') + `L${L[L.length - 1].map((v) => v.toFixed(1)).join(' ')}`;
const rubanRond = (g: [number, number][], d: [number, number][]) => `M${g[0].map((v) => v.toFixed(1)).join(' ')}${courbe(g)}L${d[d.length - 1].map((v) => v.toFixed(1)).join(' ')}${courbe(d.slice().reverse())}Z`;
const ruban = (g: [number, number][], d: [number, number][]) => 'M' + g.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L') + 'L' + d.slice().reverse().map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L') + 'Z';
export const PASSAGE_AVANT = 6, PASSAGE_APRES = 11;
/** la signature du sujet : une matière traverse l'image et cache le changement de plan (6 images avant la coupe, 11 après) */
export const SignaturePassage: React.FC<{type?: PassageUnivers; sens?: number; tons: [string, string, string]}> = ({type = PASSAGE_DU_STYLE[String(REGLAGE.style || '')] || UNIV.passage, sens = 1, tons: donnes}) => {
	const noirceur = REGLAGE.style === 'peur', tons: [string, string, string] = noirceur ? ['#04060a', '#121824', '#2b3547'] : donnes;   // une histoire qui fait peur : une fumée noire, sans signe ni couleur
	const f = useCurrentFrame(), u = doux((f + 1) / (PASSAGE_AVANT + 1)), v = f < PASSAGE_AVANT ? 0 : 1 - Math.pow(1 - borne((f - PASSAGE_AVANT + 0.8) / PASSAGE_APRES), 2.4), k = tonsDe(tons), noir = mele(tons[0], '#000000', 0.45), T = f / 30;
	const COUL = [ACCENT, k.vif, k.moyen, noir];
	const signes = (n: number, taille = 150, coul: string[] = [mele(UNIV.lumiere, '#ffffff', 0.25), ACCENT, '#ffffff']) => N(n).map((i) => { const p = f / (PASSAGE_AVANT + PASSAGE_APRES), x = -420 + 1500 * (p * (0.9 + 0.5 * hasard(i + 3)) + (hasard(i * 3 + 11) - 0.5) * 0.85 + 0.12), y = 120 + (i + 0.5) * (1700 / n) - 260 * (p - 0.4) * (hasard(i) - 0.3), s = (taille / 100) * (0.6 + 0.9 * hasard(i + 21)); return <path key={'s' + i} d={SIGNES[UNIV.signe || 'etoile']} fillRule="evenodd" transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(p * 260 * (hasard(i + 5) - 0.5) + i * 33).toFixed(1)}) scale(${s.toFixed(2)}) translate(-50 -50)`} fill={coul[i % coul.length]} opacity={0.92 * Math.sin(Math.PI * borne(p * 1.05))} />; });
	const balaye = (bords: number, n = 4, pas = 60, trace = ruban) => N(n).map((i) => { const de = -260 - (n - i) * 40, tete = de + (1080 + 640 + (n - i) * 90) * borne(u * 1.12 - i * 0.05), queue = -420 + (1080 + 900) * borne(v * 1.1 - (n - 1 - i) * 0.055); return <path key={i} d={trace(bord(v ? queue : -600, 7 + i * 3, bords, pas), bord(u >= 1 || v ? 1900 : tete, 31 + i * 5, bords, pas))} fill={COUL[COUL.length - n + i]} />; });
	const corps = (): React.ReactNode => {
		switch (type) {
			case 'vague': return <g>{N(3).map((i) => { const h = 2150 - 2500 * borne(u * 1.1 - i * 0.05), b = v ? 2150 - 2600 * borne(v * 1.08 - (2 - i) * 0.05) : 2300; const L = (y: number, d: number) => N(28).map((j) => [-60 + j * 45, y + 46 * Math.sin(j * 0.55 + T * 14 + d) + 20 * Math.sin(j * 1.3 + d)] as [number, number]); return <path key={i} d={ruban(L(u >= 1 || v ? -300 : h, i), L(b, i + 4)).replace(/^M/, 'M')} fill={[mele(UNIV.lumiere, '#ffffff', 0.55), k.vif, k.moyen][i]} />; })}{N(16).map((i) => <circle key={'b' + i} cx={hasard(i) * 1080} cy={2050 - 2500 * borne(f / 17 + hasard(i + 4) * 0.25 - 0.1)} r={12 + 40 * hasard(i + 8)} fill="none" stroke="#fff" strokeWidth={6} opacity={0.7 * Math.sin(Math.PI * borne(f / 17))} />)}</g>;
			case 'encre': return <g>{balaye(110, 2, 120, rubanRond)}{N(16).map((i) => <circle key={i} cx={-200 + (1500 * (v ? 0.2 + v * 1.1 : u)) + 260 * (hasard(i) - 0.3)} cy={hasard(i + 7) * 1920} r={14 + 74 * hasard(i + 3) * Math.sin(Math.PI * borne(f / 17))} fill={noir} />)}</g>;
			// des volutes aux bords fondus : elles s'épaississent, l'image se perd dedans, puis elles montent et se défont
			case 'fumee': { const C3 = noirceur ? ['#0a0d14', '#171d2a', '#05070b'] : [k.loin, k.moyen, mele(k.loin, UNIV.lumiere, 0.22)]; return <g>
				<defs>{C3.map((c, i) => <radialGradient key={i} id={`fumee${i}`}><stop offset="0" stopColor={c} /><stop offset="0.42" stopColor={c} stopOpacity={0.9} /><stop offset="0.74" stopColor={c} stopOpacity={0.38} /><stop offset="1" stopColor={c} stopOpacity={0} /></radialGradient>)}</defs>
				<rect x={-60} y={-60} width={1200} height={2040} fill={mele(C3[0], C3[1], 0.4)} opacity={v ? Math.pow(1 - v, 2) : Math.pow(u, 2.6)} />
				{N(26).map((i) => { const x = (i % 5) * 270 - 10 + 160 * (hasard(i) - 0.5), y = Math.floor(i / 5) * 380 + 90 * hasard(i + 3), d = 0.3 * hasard(i + 9), p = borne(u * 1.3 - d), r = 520 * (0.35 + 0.65 * doux(p)) * (1 + 0.45 * v); return <ellipse key={i} cx={x + 200 * v * (hasard(i) - 0.5)} cy={y + 130 * (1 - p) - (200 + 260 * hasard(i + 5)) * v} rx={r} ry={r * (0.62 + 0.3 * hasard(i + 12))} fill={`url(#fumee${i % 3})`} opacity={p * Math.pow(1 - v, 1.1)} />; })}
			</g>; }
			case 'carres': return <g>{N(66).map((i) => { const cx = i % 6, cy = Math.floor(i / 6), d = (sens > 0 ? cx : 5 - cx) * 0.055 + cy * 0.022 + hasard(i) * 0.1, a = v ? 1 - borne(v * 1.35 - d) : borne(u * 1.45 - d), s = 184 * (a >= 0.98 ? 1.01 : doux(a)); return s > 1 ? <rect key={i} x={cx * 180 + 90 - s / 2} y={cy * 180 + 60 - s / 2} width={s} height={s} fill={[noir, k.moyen, k.moyen, k.loin, k.vif][Math.floor(hasard(i + 3) * 4.4)]} /> : null; })}</g>;
			case 'iris': { const R = v ? 1240 * v : 1240 * (1 - u); return <g><path fillRule="evenodd" fill={noir} d={`M-50 -50H1130V1970H-50zM${540 - R} 860a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0z`} /><circle cx={540} cy={860} r={R + 14} fill="none" stroke={ACCENT} strokeWidth={26 * (1 - v)} /><circle cx={540} cy={860} r={R + 60} fill="none" stroke={k.vif} strokeWidth={14 * (1 - v)} opacity={0.7} /></g>; }
			case 'vitesse': return <g>{N(20).map((i) => { const d = hasard(i + 2) * 0.32, tete = -200 + 1700 * borne(u * 1.36 - d), queue = v ? -260 + 1700 * borne(v * 1.36 - d) : -300; return <path key={i} transform="translate(0 -40) skewX(-10)" d={`M${queue} ${i * 101 - 20}H${(u >= 1 || v ? 1700 : tete) + 200}v104H${queue}z`} fill={COUL[[3, 2, 3, 1, 2, 3, 0][i % 7]]} />; })}</g>;
			case 'feuilles': return <g>{balaye(90, 3, 130, rubanRond)}{N(22).map((i) => { const p = f / 17, x = -380 + 1750 * borne(p * 1.15 + (hasard(i) - 0.5) * 0.24), y = (i / 22) * 1980 - 60; return <path key={i} d={i % 3 ? SIGNES.feuille : SIGNES.fougere} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(p * 200 * (hasard(i + 2) - 0.4) + i * 47).toFixed(1)}) scale(${(2.2 + 2.6 * hasard(i + 6)).toFixed(2)}) translate(-50 -50)`} fill={[k.moyen, k.loin, noir, mele(k.vif, noir, 0.3)][i % 4]} />; })}</g>;
			case 'page': { const papier = mele('#f3e4c4', tons[1], 0.1); return <g><g transform={sens < 0 ? 'translate(1080 0) scale(-1 1)' : undefined}>{N(2).map((i) => { const tete = -260 + 1800 * borne(u * 1.1 - i * 0.08), queue = v ? -400 + 1900 * borne(v * 1.1 - (1 - i) * 0.07) : -600; return <path key={i} d={ruban(bord(queue, 5 + i, 15, 24), bord(u >= 1 || v ? 1900 : tete, 17 + i, 15, 24))} fill={i ? papier : mele(papier, '#5a3a1a', 0.42)} />; })}</g>{N(9).map((i) => <path key={'l' + i} d={`M${120 + 40 * hasard(i)} ${430 + i * 120}h${620 + 200 * hasard(i + 3)}`} stroke={mele(papier, '#4a2f16', 0.45)} strokeWidth={9} strokeLinecap="round" opacity={0.5 * Math.max(0, 1 - Math.abs(f - PASSAGE_AVANT) / 3)} />)}</g>; }
			case 'rideau': { const l = v ? 560 * (1 - v) : 560 * u; return <g>{[0, 1].map((s) => <g key={s} transform={s ? 'translate(1080 0) scale(-1 1)' : undefined}>{N(8).map((i) => { const p = l / 8; return <path key={i} d={`M${i * p - 6} -20Q${i * p + p * 0.2 + 14 * Math.sin(T * 9 + i)} 960 ${i * p - 6 - 20 * (1 - l / 560)} 1960H${(i + 1) * p + 2 - 20 * (1 - l / 560)}Q${(i + 1) * p + 14 * Math.sin(T * 9 + i + 1)} 960 ${(i + 1) * p + 2} -20z`} fill={[k.moyen, mele(k.moyen, k.vif, 0.36), k.moyen, noir][i % 4]} />; })}<rect x={l - 16} y={-20} width={l > 4 ? 16 : 0} height={1980} fill={ACCENT} /></g>)}</g>; }
			// l'accélération entre les étoiles : le vide se referme, les étoiles s'étirent, le plan suivant s'ouvre au bout du tunnel
			case 'etoiles': { const p = Math.max(0, 1 - Math.abs(f - PASSAGE_AVANT + 0.5) / 11), R = v ? 1500 * Math.pow(v, 1.5) : 0, nuit = mele(tons[0], '#02030a', 0.6); return <g><defs><radialGradient id="tunnel" gradientUnits="userSpaceOnUse" cx={540} cy={860} r={1200}><stop offset="0" stopColor={v ? k.moyen : k.vif} /><stop offset="0.22" stopColor={mele(nuit, k.moyen, 0.55)} /><stop offset="1" stopColor={nuit} /></radialGradient></defs>
				<path fillRule="evenodd" fill="url(#tunnel)" opacity={v ? 1 : Math.pow(u, 0.8)} d={`M-50 -50H1130V1970H-50z${R > 1 ? `M${540 - R} 860a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0z` : ''}`} />
				{R > 1 && v < 0.98 && <circle cx={540} cy={860} r={R} fill="none" stroke={mele(UNIV.lumiere, '#ffffff', 0.5)} strokeWidth={30 * (1 - v)} opacity={1 - v} />}
				{N(60).map((i) => { const an = hasard(i) * Math.PI * 2, d = 70 + 1350 * Math.pow(borne(f / 15 + hasard(i + 5) * 0.55 - 0.1), 1.5), l = 40 + 420 * p * Math.min(1, d / 600); return <path key={i} d={`M${540 + Math.cos(an) * d} ${860 + Math.sin(an) * d}l${Math.cos(an) * l} ${Math.sin(an) * l}`} stroke={i % 3 ? '#ffffff' : i % 2 ? k.vif : UNIV.lumiere} strokeWidth={2 + 8 * hasard(i + 2) * Math.min(1, d / 500)} strokeLinecap="round" opacity={0.95 * Math.min(1, p * 1.6)} />; })}</g>; }
			case 'lumiere': { const p = Math.max(0, 1 - Math.abs(f - PASSAGE_AVANT + 0.5) / (f < PASSAGE_AVANT ? 6 : 10)); return <g><defs><radialGradient id="eclair" gradientUnits="userSpaceOnUse" cx={540 + sens * 260} cy={420} r={1700}><stop offset="0" stopColor="#ffffff" /><stop offset="0.4" stopColor={mele(UNIV.lumiere, '#ffffff', 0.4)} /><stop offset="1" stopColor={mele(UNIV.lumiere, '#ff9d3c', 0.12)} /></radialGradient></defs><rect x={-10} y={-10} width={1100} height={1940} fill="url(#eclair)" opacity={Math.pow(p, 1.15) * 0.96} /></g>; }
			// les paupières se ferment, puis se rouvrent sur le plan suivant (le bord est doux, comme quand on cligne vraiment)
			case 'paupieres': return <g>{N(4).map((i) => { const h = 1130 * (v ? 1 - v : u) - 46 * i, r = 250 - 150 * (v ? 1 - v : u); return h + r > -20 ? <path key={i} fill="#050305" opacity={[1, 0.62, 0.36, 0.16][3 - i]} d={`M-20 -20H1100V${h - r}Q540 ${h + r} -20 ${h - r}ZM-20 1940H1100V${1920 - h + r}Q540 ${1920 - h - r} -20 ${1920 - h + r}Z`} /> : null; })}</g>;
			default: return <g transform="translate(-60 0) skewX(-9) translate(200 0)">{balaye(0, 4, 700)}</g>;
		}
	};
	const nu = type === 'lumiere' || type === 'etoiles' || type === 'iris' || type === 'carres' || type === 'rideau';
	return (
		<AbsoluteFill style={{pointerEvents: 'none'}}>
			<svg viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0, width: '100%', height: '100%', transform: sens < 0 && !['page', 'carres', 'paupieres'].includes(type) ? 'scaleX(-1)' : undefined}}>{corps()}{!noirceur && type !== 'feuilles' && type !== 'vague' && type !== 'paupieres' && signes(nu ? 7 : 9, nu ? 120 : 150)}</svg>
		</AbsoluteFill>
	);
};

/** l'arrivée d'un plan dont le titre ne bouge pas : `k` va de 0 à 1, `sens` change à chaque plan ; le tout premier plan est déjà posé */
export const useArrivee = (duree = 0.55) => {
	const f = useCurrentFrame() / 30, debut = useTempsFilm() - f, C = useContext(Coupes), n = C.filter((c) => c <= debut + 0.02).length, premier = debut < 0.02;
	return {f, premier, sens: n % 2 ? 1 : -1, k: premier ? 1 : pose((f + 0.05) / duree)};
};

// ---------- les gestes que tous les formats partagent ----------
/** la vie au repos : un élément posé ne se fige jamais tout à fait (quelques pixels, lents, différents pour chaque `n`) */
export const repos = (t: number, n = 0, a = 1) => `translate(${(Math.sin(t * 0.9 + n * 1.7) * 3.2 * a).toFixed(2)}px, ${(Math.sin(t * 1.25 + n * 2.3) * 5.5 * a).toFixed(2)}px) rotate(${(Math.sin(t * 0.8 + n) * 0.45 * a).toFixed(3)}deg)`;
/** l'impact : ce qui arrive avec du poids fait trembler l'image un instant (`t` = temps depuis l'impact) */
export const secousse = (t: number, a = 1) => { if (t < 0 || t > 0.45) return ''; const d = Math.pow(1 - t / 0.45, 2) * a; return `translate(${(Math.sin(t * 92) * 13 * d).toFixed(2)}px, ${(Math.cos(t * 78) * 16 * d).toFixed(2)}px) rotate(${(Math.sin(t * 70) * 0.7 * d).toFixed(3)}deg)`; };
/** un éclat autour d'un point : un anneau qui s'ouvre, des traits et des confettis (bonne réponse, record, chiffre qui tombe) */
export const Eclat: React.FC<{t: number; x?: number; y?: number; taille?: number; couleurs?: string[]; confettis?: boolean; ici?: boolean}> = ({t, ici = false, x = ici ? 0 : 540, y = ici ? 0 : 800, taille = 1, couleurs = [ACCENT, '#ffffff', UNIV.lumiere, '#ff5d73', '#3ddc97'], confettis = true}) => {
	if (t < 0 || t > 2.4) return null;
	const a = pose(t / 0.55), o = 1 - doux((t - 0.12) / 0.4);
	return (
		// `ici` : autour du milieu de l'élément qui le contient (une réponse, une carte), au lieu d'un point de l'image
		<svg {...(ici ? {width: 1, height: 1} : {viewBox: '0 0 1080 1920'})} style={ici ? {position: 'absolute', left: '50%', top: '50%', pointerEvents: 'none', overflow: 'visible', zIndex: 3} : {position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible'}}>
			{o > 0 && <><circle cx={x} cy={y} r={(70 + 400 * a) * taille} fill="none" stroke={couleurs[0]} strokeWidth={46 * o * taille} opacity={o} />{N(14).map((i) => { const an = (i / 14) * Math.PI * 2 + 0.2, r0 = (150 + 330 * a) * taille, l = 130 * o * taille; return <path key={i} d={`M${x + Math.cos(an) * r0} ${y + Math.sin(an) * r0}l${Math.cos(an) * l} ${Math.sin(an) * l}`} stroke={couleurs[(i % 2) + 1]} strokeWidth={13 * taille * o} strokeLinecap="round" />; })}</>}
			{confettis && N(34).map((i) => { const an = -Math.PI / 2 + (hasard(i) - 0.5) * 3.6, v = (620 + 900 * hasard(i + 9)) * taille, px = x + Math.cos(an) * v * t * Math.exp(-t * 0.75), py = y + Math.sin(an) * v * t * Math.exp(-t * 0.75) + 760 * t * t; return <rect key={'c' + i} x={-13} y={-8} width={26} height={16} rx={i % 3 ? 3 : 8} transform={`translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${(t * 520 * (hasard(i + 4) - 0.5) + i * 40).toFixed(1)}) scale(${(taille * (0.8 + 0.7 * hasard(i + 2))).toFixed(2)} ${(Math.cos(t * (7 + 6 * hasard(i + 6)) + i) * taille).toFixed(3)})`} fill={couleurs[i % couleurs.length]} opacity={1 - doux((t - 1.5) / 0.9)} />; })}
		</svg>
	);
};
/** un reflet qui passe sur une carte : à poser dedans, la carte coupe ce qui dépasse (`t` = temps depuis le départ) */
export const Reflet: React.FC<{t: number; duree?: number; force?: number}> = ({t, duree = 0.8, force = 0.34}) => (t < 0 || t > duree ? null : <div style={{position: 'absolute', inset: '-30% auto -30% 0', width: '46%', transform: `translateX(${(-130 + 400 * doux(t / duree)).toFixed(1)}%) rotate(16deg)`, background: `linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,${force}), rgba(255,255,255,0))`, pointerEvents: 'none'}} />);
/** un nombre qui roule jusqu'à sa valeur, vite puis doucement, et finit juste */
export const roulement = (t: number, vers: number, duree = 1.1, de = 0) => { const u = borne(t / duree); return u >= 1 ? vers : de + (vers - de) * (1 - Math.pow(1 - u, 4)); };
const M_RETARD = (x: string) => x.split(' ').length;
/** un mot sans sa ponctuation : « km/h » et « 20 heures » se retrouvent, quelle que soit l'espace entre les deux */
const cle = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}%€]/gu, '');
/** les mots d'un titre qui sont « forts » : la suite de mots demandée, et elle seule (« la peur » ne colore pas tous les « la ») */
export const motsForts = (M: string[], forts: string[]) => {
	const C = M.map(cle), S = new Set<number>();
	for (const x of forts.map(cle)) if (x) for (let a = 0; a < M.length; a++) { let s = ''; if (C[a]) for (let b = a; b < M.length && s.length < x.length; b++) { s += C[b]; if (s === x) for (let i = a; i <= b; i++) S.add(i); } }
	return S;
};
/** deux mots qui ne se séparent jamais au bout d'une ligne : un nombre et son unité (« 20 heures »), un mot et sa ponctuation (« quoi ? ») */
export const motsColles = (M: string[]) => { let l = 0; return M.map((m, i) => { const a = M[i - 1] || '', ok = i > 0 && (/^[?!:;»%€]+$/.test(m) || a === '«' || (/\d$/.test(a) && (/^\d{3}(\D|$)/.test(m) || /^[\p{L}%€°]/u.test(m)) && l + 1 + m.length <= 13)); l = ok ? l + 1 + m.length : m.length; return ok; }); };
/** les mots d'un titre arrivent un par un, d'en bas, derrière un bord invisible, et se posent (`t` = temps depuis le départ). Les mots
 *  `forts` prennent la couleur vive, avec un trait de surligneur qui se tire dessous */
export const TitreVivant: React.FC<{texte: string; t: number; pas?: number; forts?: string[]; couleur?: string; vive?: string; trait?: boolean; style?: React.CSSProperties}> = ({texte = '', t, pas = 0.055, forts = [], couleur = '#fff', vive = ACCENT, trait = true, style}) => {
	// le premier plan de la vidéo : ce qui doit entrer tout de suite est déjà écrit en entier à l'image 0 (c'est elle qu'on voit avant de lancer)
	const f = useCurrentFrame() / 30, film = useTempsFilm(); if (film - f < 0.02 && f - t < 0.32) t += 0.6 + M_RETARD(texte) * pas;
	const M = texte.split(' '), F = motsForts(M, forts), G = motsColles(M), groupes = M.reduce<number[][]>((L, _, i) => { if (G[i]) L[L.length - 1].push(i); else L.push([i]); return L; }, []);
	const mot = (i: number) => { const k = pose((t - i * pas) / 0.42), fort = F.has(i); return (
		<span key={i} style={{display: 'inline-block', position: 'relative', whiteSpace: 'nowrap', color: fort ? vive : undefined, transform: `translateY(${((1 - k) * 62).toFixed(2)}%) rotate(${((1 - k) * (i % 2 ? 5 : -5)).toFixed(2)}deg) scale(${(0.86 + 0.14 * k).toFixed(4)})`, transformOrigin: '50% 100%', opacity: borne((t - i * pas) / 0.1)}}>
			{fort && trait && <span style={{position: 'absolute', left: '-2%', bottom: '0.02em', height: '0.16em', width: `${(104 * doux((t - i * pas - 0.28) / 0.35)).toFixed(1)}%`, background: vive, opacity: 0.38, borderRadius: 99, transform: 'rotate(-1.2deg)'}} />}{M[i]}
		</span>); };
	return (
		<span style={{display: 'inline', color: couleur, ...style}}>
			{groupes.map((g, n) => <React.Fragment key={n}>{n > 0 && ' '}{g.length > 1 ? <span style={{whiteSpace: 'nowrap'}}>{g.map((i, p) => <React.Fragment key={i}>{p > 0 && ' '}{mot(i)}</React.Fragment>)}</span> : mot(g[0])}</React.Fragment>)}
		</span>
	);
};
/** des rayons de lumière qui tournent derrière un chiffre, un défi, une révélation */
export const Rayons: React.FC<{t: number; x?: number; y?: number; r?: number; couleur?: string; force?: number; n?: number}> = ({t, x = 540, y = 800, r = 1150, couleur = ACCENT, force = 1, n = 12}) => {
	const id = `rayons-${Math.round(x)}-${Math.round(y)}-${couleur.replace(/[^a-z0-9]/gi, '')}`, l = Math.PI / n;
	return (
		<svg viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', opacity: force}}>
			<defs><radialGradient id={id} gradientUnits="userSpaceOnUse" cx={0} cy={0} r={r}><stop offset="0" stopColor={couleur} stopOpacity={0.42} /><stop offset="0.45" stopColor={couleur} stopOpacity={0.13} /><stop offset="1" stopColor={couleur} stopOpacity={0} /></radialGradient></defs>
			<g transform={`translate(${x} ${y}) rotate(${(t * 7).toFixed(2)})`} fill={`url(#${id})`}>{N(n).map((i) => { const a = (i / n) * Math.PI * 2, b = a + l * (0.8 + 0.4 * hasard(i + 5)); return <path key={i} d={`M0 0L${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}L${(Math.cos(b) * r).toFixed(1)} ${(Math.sin(b) * r).toFixed(1)}Z`} />; })}</g>
		</svg>
	);
};
/** la tension d'un compte à rebours : à chaque seconde, les bords de l'image se resserrent ; la dernière seconde vire au rouge */
export const Tension: React.FC<{t: number; debut: number; duree: number}> = ({t, debut, duree}) => {
	const u = t - debut; if (u < 0 || u >= duree) return null;
	const bat = Math.pow(1 - (u % 1), 2.4), fin = u > duree - 1;
	return <AbsoluteFill style={{pointerEvents: 'none', background: `radial-gradient(78% 62% at 50% 45%, rgba(0,0,0,0) 52%, ${fin ? 'rgba(255,38,56,' : 'rgba(0,0,0,'}${(0.12 + (fin ? 0.5 : 0.42) * bat).toFixed(3)}) 100%)`}} />;
};
export const mapT = (t: number, a: [number, number], b: [number, number]) => interpolate(t, a, b, {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
/** un personnage debout qui vit : il respire, se balance, appuie ses mots, et sursaute quand son expression change (`u` = le temps depuis ce changement) */
export const corps = (tv: number, bouche = 0, u = 9, g = 0) => {
	const s = u < 0 || u > 0.42 ? 0 : u < 0.11 ? -0.036 * Math.sin((u / 0.11) * Math.PI) : 0.032 * Math.sin(((u - 0.11) / 0.31) * Math.PI);
	return `translateY(${(-5 * bouche).toFixed(2)}px) rotate(${(0.8 * Math.sin(tv * 1.3 + g) + 0.9 * bouche * Math.sin(tv * 4.7 + g)).toFixed(3)}deg) scale(${(1 - s * 0.5).toFixed(4)}, ${(1 + 0.007 * Math.sin(tv * 2.1 + g) + 0.01 * bouche + s).toFixed(4)})`;
};
