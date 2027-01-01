// Ce qui fait vivre l'image dans tous les styles (3.34, « je veux que tu apportes ces améliorations à tous les styles ») : les courbes
// du mouvement, le temps du film, les passages entre deux plans, les textes qui arrivent avec du poids, les secousses et les corps qui
// respirent. Tout est calculé d'après le temps du film : le rendu est le même à chaque fois, et rien ne saute quand deux plans se suivent.
// Aucun halo, aucun rayon, aucune poussière lumineuse ici (règle du propriétaire) : une image est belle par ce qu'on y voit.
import React, {createContext, useContext} from 'react';
import {AbsoluteFill, Freeze, Internals, Sequence, interpolate, useCurrentFrame} from 'remotion';
import {OBJETS, REGLAGE, SIGNES, UNIV, type PassageUnivers} from './univers';
import {Emo, fichierEmo} from './relief';
import {ACCENT} from './identite';

/** un nombre entre 0 et 1, toujours le même pour le même `n` */
export const hasard = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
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
/** un motif qui se répète (points, lignes, grille, rayures obliques) et qui glisse sans fin : peint UNE fois, une case plus grand que sa place, puis seulement déplacé.
 *  `pas` = la case qui se répète, en pixels ; `vx`, `vy` = sa vitesse par seconde. Des rayures obliques se répètent en largeur tous les `largeur / sin(angle)`. */
export const Trame: React.FC<{t: number; pas: [number, number]; vx?: number; vy?: number; opacity?: number; style: React.CSSProperties}> = ({t, pas: [px, py], vx = 0, vy = 0, opacity, style}) => {
	const reste = (a: number, n: number) => (((a % n) + n) % n).toFixed(2);
	return <div style={{position: 'absolute', left: -px, top: -py, right: 0, bottom: 0, opacity, pointerEvents: 'none', willChange: 'transform', transform: `translate(${reste(vx * t, px)}px, ${reste(vy * t, py)}px)`, ...style}} />;
};
/** un fond clair se signale (`data-clair`) : le grain de toute l'image (Film.tsx) y est quatre fois plus léger, sinon il s'y voit et alourdit le fichier */
export const siClair = (c: string | boolean): {'data-clair'?: string} => (c === true || (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) && clarte(c) > 0.6) ? {'data-clair': ''} : {});
/** les tons d'un passage, tirés des trois couleurs du fond ; sur un fond clair, ils sont plus foncés que lui */
export type Tons = {loin: string; moyen: string; pres: string; vif: string};
export const tonsDe = ([a, b, c]: [string, string, string]): Tons => clarte(a) > 0.6
	? {loin: mele(a, c, 0.22), moyen: mele(a, c, 0.34), pres: mele(mele(a, c, 0.5), '#3a2414', 0.12), vif: c}
	: {loin: mele(b, c, 0.24), moyen: mele(a, b, 0.62), pres: mele(a, '#000000', 0.34), vif: mele(c, UNIV.lumiere, 0.3)};

// ---------- le temps et la caméra du film ----------
/** le temps de la vidéo entière, même à l'intérieur d'un plan */
export const useTempsFilm = () => { const f = useCurrentFrame(), c = useContext(Internals.SequenceContext); return (f + (c ? c.cumulatedFrom + c.relativeFrom : 0)) / 30; };
/** la durée de la vidéo entière, même à l'intérieur d'un plan (`useVideoConfig` y donne celle du plan) */
export const useDureeFilm = () => { const v = Internals.useVideo(); return (v ? v.durationInFrames : 900) / 30; };
/** la durée du plan où l'on est, en secondes (très longue hors d'une vidéo : un essai, une image seule) */
export const useDureePlan = () => { const d = useContext(DureeDuPlan), v = Internals.useUnsafeVideoConfig(); return d ?? (v ? v.durationInFrames / 30 : 999); };
/** cette durée, écrite par Film.tsx autour de chaque plan. 3.36 : le fond plein écran du moteur vidéo (AbsoluteFill) se fait passer pour une séquence
 *  de toute la vidéo : un plan de 3 s dans une vidéo de 40 s croyait durer 40 s, sa caméra n'avançait presque pas et sa sortie ne venait jamais */
export const DureeDuPlan = createContext<number | null>(null);
/** les moments où l'image change (écrits par Film.tsx) */
export const Coupes = createContext<number[]>([]);

// ---------- les passages entre deux plans ----------
export type Passage = 'coupe' | 'elan' | 'signature' | 'enchaine';
/** les styles faits de vraies images : une matière dessinée y serait posée comme un autocollant. L'image d'avant s'approche et s'efface sur la suivante */
const VRAIES_IMAGES = new Set(['reel', 'histoire_ecran', 'avantapres']);
export {OBJETS} from './univers';
export type Lien = {t: number; genre: Passage; sens: number};
/** ces styles ont leurs propres passages (la caméra du dessin animé, la page tournée, la carte qui vole), un titre qui ne bouge pas,
 *  ou une image calculée : le film n'y ajoute rien */
const SANS_PASSAGE = new Set(['dessin', 'motion', 'dessinvie', 'chaquepays', 'cheztoi', 'dossier', 'lepourquoi', 'illusion', 'echappe', 'course', 'descente', 'decoupe', 'pixels', 'fondhypnotique', 'objets', 'miniserie', 'presentateur', 'corps3d', 'decryptage', 'mannequins', 'combat']);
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
			case 'vitesse': return <g>{N(20).map((i) => { const d = hasard(i + 2) * 0.32, tete = -200 + 1700 * borne(u * 1.36 - d), queue = v ? -260 + 1700 * borne(v * 1.36 - d) : -300; return <path key={i} transform="translate(0 -40) skewX(-10)" d={`M${queue} ${i * 101 - 20}H${(u >= 1 || v ? 1700 : tete) + 200}v104H${queue}z`} fill={COUL[[3, 2, 3, 1, 2, 3, 0][i % 7]]} />; })}</g>;
			case 'feuilles': return <g>{balaye(90, 3, 130, rubanRond)}{N(22).map((i) => { const p = f / 17, x = -380 + 1750 * borne(p * 1.15 + (hasard(i) - 0.5) * 0.24), y = (i / 22) * 1980 - 60; return <path key={i} d={i % 3 ? SIGNES.feuille : SIGNES.fougere} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(p * 200 * (hasard(i + 2) - 0.4) + i * 47).toFixed(1)}) scale(${(2.2 + 2.6 * hasard(i + 6)).toFixed(2)}) translate(-50 -50)`} fill={[k.moyen, k.loin, noir, mele(k.vif, noir, 0.3)][i % 4]} />; })}</g>;
			case 'page': { const papier = mele('#f3e4c4', tons[1], 0.1); return <g><g transform={sens < 0 ? 'translate(1080 0) scale(-1 1)' : undefined}>{N(2).map((i) => { const tete = -260 + 1800 * borne(u * 1.1 - i * 0.08), queue = v ? -400 + 1900 * borne(v * 1.1 - (1 - i) * 0.07) : -600; return <path key={i} d={ruban(bord(queue, 5 + i, 15, 24), bord(u >= 1 || v ? 1900 : tete, 17 + i, 15, 24))} fill={i ? papier : mele(papier, '#5a3a1a', 0.42)} />; })}</g>{N(9).map((i) => <path key={'l' + i} d={`M${120 + 40 * hasard(i)} ${430 + i * 120}h${620 + 200 * hasard(i + 3)}`} stroke={mele(papier, '#4a2f16', 0.45)} strokeWidth={9} strokeLinecap="round" opacity={0.5 * Math.max(0, 1 - Math.abs(f - PASSAGE_AVANT) / 3)} />)}</g>; }
			case 'rideau': { const l = v ? 560 * (1 - v) : 560 * u; return <g>{[0, 1].map((s) => <g key={s} transform={s ? 'translate(1080 0) scale(-1 1)' : undefined}>{N(8).map((i) => { const p = l / 8; return <path key={i} d={`M${i * p - 6} -20Q${i * p + p * 0.2 + 14 * Math.sin(T * 9 + i)} 960 ${i * p - 6 - 20 * (1 - l / 560)} 1960H${(i + 1) * p + 2 - 20 * (1 - l / 560)}Q${(i + 1) * p + 14 * Math.sin(T * 9 + i + 1)} 960 ${(i + 1) * p + 2} -20z`} fill={[k.moyen, mele(k.moyen, k.vif, 0.36), k.moyen, noir][i % 4]} />; })}<rect x={l - 16} y={-20} width={l > 4 ? 16 : 0} height={1980} fill={ACCENT} /></g>)}</g>; }
			// les paupières se ferment, puis se rouvrent sur le plan suivant (le bord est doux, comme quand on cligne vraiment)
			case 'paupieres': return <g>{N(4).map((i) => { const h = 1130 * (v ? 1 - v : u) - 46 * i, r = 250 - 150 * (v ? 1 - v : u); return h + r > -20 ? <path key={i} fill="#050305" opacity={[1, 0.62, 0.36, 0.16][3 - i]} d={`M-20 -20H1100V${h - r}Q540 ${h + r} -20 ${h - r}ZM-20 1940H1100V${1920 - h + r}Q540 ${1920 - h - r} -20 ${1920 - h + r}Z`} /> : null; })}</g>;
			default: return <g transform="translate(-60 0) skewX(-9) translate(200 0)">{balaye(0, 4, 700)}</g>;
		}
	};
	const avalanche = !noirceur && ['lumiere', 'etoiles', 'iris', 'carres'].includes(type), L = OBJETS.filter((e) => fichierEmo(e)), objets = !noirceur && type !== 'paupieres' && L.length > 0;
	// une planche épaisse de la couleur de la chaîne tombe avec les objets du sujet, cache l'écran une image, puis repart vers le bas
	const chute = v ? 2230 * file(v) : -2230 * (1 - u), pleine = mele(k.moyen, k.vif, 0.35), tasse = v ? 0 : 0.5 - 0.5 * Math.cos(Math.PI * u);
	return (
		<AbsoluteFill style={{pointerEvents: 'none', overflow: 'hidden'}}>
			{avalanche ? <div style={{position: 'absolute', left: -30, width: 1140, top: -110, height: 2140, transform: `translateY(${chute.toFixed(1)}px)`, background: `linear-gradient(160deg, ${mele(pleine, '#ffffff', 0.1)}, ${pleine} 40%, ${mele(pleine, '#0a0518', 0.22)})`, borderBottom: `54px solid ${mele(pleine, '#0a0518', 0.42)}`, borderTop: `26px solid ${mele(pleine, '#ffffff', 0.3)}`, boxShadow: '0 60px 60px rgba(10,5,24,.35)', boxSizing: 'border-box'}} />
				: <svg viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0, width: '100%', height: '100%', transform: sens < 0 && !['page', 'paupieres'].includes(type) ? 'scaleX(-1)' : undefined}}>{corps()}</svg>}
			{objets && N(avalanche ? 20 : 9).map((i) => {
				const n = avalanche ? 20 : 9, t0 = 0.34 * hasard(i + 13), kk = (avalanche ? 380 : 300) * (0.72 + 0.66 * hasard(i + 4)), e = L[(i + 3 * Math.floor(i / L.length)) % L.length];
				// l'avalanche tombe et rebondit ; les autres passages emportent les objets avec eux, de côté
				const a = borne((u - t0) / (1 - t0)), x = avalanche ? 90 + (i % 4) * 300 + 130 * (hasard(i) - 0.5) : -360 + 1800 * borne((f + 2) / 18 * (1.05 + 0.3 * hasard(i + 3)) - 0.12 * hasard(i + 8)), y = avalanche ? 130 + Math.floor(i / 4) * 390 + 150 * (hasard(i + 7) - 0.5) + (v ? 2500 * file(borne(v * 1.25 - 0.18 * hasard(i + 2))) - 60 * Math.sin(Math.PI * borne(v * 2.4)) : -2300 * (1 - a * a)) : 120 + (i + 0.5) * (1700 / n) - 190 * Math.sin(Math.PI * borne(f / 17)) * hasard(i + 5);
				const tour = (hasard(i + 6) - 0.5) * 60 + (avalanche ? (v ? 130 * v : 46 * (1 - a)) : 260 * (f / 17)) * (hasard(i + 9) > 0.5 ? 1 : -1), xs = sens < 0 && !avalanche ? 1080 - x : x;
				return <div key={i} style={{position: 'absolute', left: 0, top: 0, width: 0, height: 0, transform: `translate(${xs.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${tour.toFixed(1)}deg) scale(${(1 + 0.08 * tasse * (avalanche ? 1 : 0)).toFixed(3)})`}}><Emo e={e} taille={kk} style={{position: 'absolute', left: -kk / 2, top: -kk / 2, filter: undefined}} /></div>;
			})}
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
export const secousse = (t: number, a = 1) => { if (t < 0 || t > 0.45) return ''; const d = Math.pow(1 - t / 0.45, 2) * a; return `translate(${(Math.sin(t * 92) * 13 * d).toFixed(2)}px, ${(Math.cos(t * 78) * 16 * d).toFixed(2)}px) rotate(${(Math.sin(t * 70) * 0.7 * d).toFixed(3)}deg) scale(${(1 + 0.048 * Math.min(d, 2)).toFixed(4)})`; };   // l'image grossit d'autant : la secousse ne découvre jamais le bord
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
export const mapT = (t: number, a: [number, number], b: [number, number]) => interpolate(t, a, b, {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
/** un personnage debout qui vit : il respire, se balance, appuie ses mots, et sursaute quand son expression change (`u` = le temps depuis ce changement) */
export const corps = (tv: number, bouche = 0, u = 9, g = 0) => {
	const s = u < 0 || u > 0.42 ? 0 : u < 0.11 ? -0.036 * Math.sin((u / 0.11) * Math.PI) : 0.032 * Math.sin(((u - 0.11) / 0.31) * Math.PI);
	return `translateY(${(-5 * bouche).toFixed(2)}px) rotate(${(0.8 * Math.sin(tv * 1.3 + g) + 0.9 * bouche * Math.sin(tv * 4.7 + g)).toFixed(3)}deg) scale(${(1 - s * 0.5).toFixed(4)}, ${(1 + 0.007 * Math.sin(tv * 2.1 + g) + 0.01 * bouche + s).toFixed(4)})`;
};
