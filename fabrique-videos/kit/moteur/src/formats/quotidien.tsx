// « Le pourquoi du quotidien » (`lepourquoi`, 3.18, refait en 3.34) : une chose que tout le monde a, vit ou connaît (la paupière qui saute, les fourmis dans
// la jambe, le brainrot, les frissons), expliquée étape par étape comme une leçon de choses. La scène est l'endroit où la chose arrive vraiment (la salle de
// bain, le lit, la cuisine…), avec une vraie table ; dessus, des modèles ouverts en deux (anatomie.tsx), un grand visage vivant, des casiers, une chaîne où une
// bille déclenche chaque cause, une vraie loupe. Un titre ne quitte jamais le haut de l'écran : la question, la même du début à la fin. Tout ce qui est dessiné
// est sculpté dans la matière de la chaîne. Mode d'emploi : recettes/styles/lepourquoi.md ; exemple complet : exemples/styles/lepourquoi.tsx.
import React, {createContext, useContext, useId} from 'react';
import {AbsoluteFill} from 'remotion';
import {useT, ressort, LILITA} from './base';
import {ID, ACCENT, SUR_ACCENT, fondsChaine} from '../identite';
import {borne, doux, pose, useArrivee, useDureeFilm, useTempsFilm} from '../vie';
import {pousse} from '../mouvement';
import {Argile, ObjetDessin} from '../pate';
import {Piece, dedans, fichierEmo, largeurDe, lch, melange, ton, useCadre, usePolice} from '../relief';
import {pointSur} from '../formes';
import {DecorObjets, tenir, type DecorObjet, type Vue} from './objets';
import {Goutte, Socle} from './anatomie';
import {etat, val, type Anime, type Suite} from './trait';
import {choisi} from '../absents';

const DEFAUT: [string, string, string] = ['#170d2e', '#3a2272', '#ffd23f'], ENCRE = '#1d1430', CREME = '#fff4dc', SOL = 1326;
/** le bord du fond de la table de chaque pièce : c'est derrière lui que passe quelqu'un */
const BORDS: Partial<Record<DecorObjet, number>> = {frigo: 1259, jardin: 1263, pluie: 1268, piscine: 1259, baignoire: 1265, douche: 1265, plage: 1262}, bordDe = (d: DecorObjet) => BORDS[d] ?? 1254;
const n1 = (v: number) => v.toFixed(1), cran = (v: number, n = 12) => Math.round(v * n) / n;
/** les couleurs de la chaîne, assez vives pour un décor et pour un meuble */
const teintes = (palette?: string) => { const [, b] = (palette && fondsChaine(palette)) || (ID ? fondsChaine('') : null) || DEFAUT, gris = lch(b)[1] < 0.03; return {studio: gris ? '#5b3cc4' : ton(b, 0.5, 1.3), meuble: gris ? '#4a3590' : ton(b, 0.4, 1.2), plaque: gris ? '#2b1c5c' : ton(b, 0.28, 1.1)}; };

// ---------- la caméra du plan : la table, le modèle et ce qui est posé avancent ensemble ----------
type Cam = {z: number; x: number; y: number; ox: number; oy: number; /** ce que tout le plan a déjà glissé, en points entiers */ dx: number; dy: number; meuble: string; plaque: string; decor: DecorObjet};
const CamQ = createContext<Cam>({z: 1, x: 0, y: 0, ox: 540, oy: 900, dx: 0, dy: 0, meuble: '#4a3590', plaque: '#2b1c5c', decor: 'studio'}), DansDessin = createContext(false);
/** où tombe un point du dessin à l'écran, la caméra comprise */
const vu = (c: Cam, x: number, y: number): [number, number] => [c.ox + c.x + (x - c.ox) * c.z, c.oy + c.y + (y - c.oy) * c.z];

/** un dessin plein cadre (SVG, repère 0-1080 × 0-1920 ; la table est à y = 1326) : le sculpteur en fait des volumes dans la matière de la chaîne. Dedans, tout se pose ensemble : <Tete>, les modèles du corps, <Etapes>… */
export const DessinQuotidien: React.FC<{children?: React.ReactNode; /** il ne suit pas la caméra */ fixe?: boolean}> = ({children, fixe}) => {
	const c = useContext(CamQ); if (useContext(DansDessin)) return <g>{children}</g>;
	// la toile, elle, ne glisse pas avec le plan : elle couvre toujours tout l'écran (sinon une eau ou un mur qui va d'un bord à l'autre laissait voir un trait du fond)
	return <DansDessin.Provider value><Argile viewBox={`${-c.dx} ${-c.dy} 1080 1920`} largeur={1080} hauteur={1920} fixe style={{position: 'absolute', left: -c.dx, top: -c.dy}}>{fixe ? children : <g transform={`translate(${(c.ox + c.x).toFixed(2)} ${(c.oy + c.y).toFixed(2)}) scale(${c.z.toFixed(5)}) translate(${-c.ox} ${-c.oy})`}>{children}</g>}</Argile></DansDessin.Provider>;
};

// ---------- les mots : coupés au bon endroit, mesurés pour de vrai ----------
type Coupe = {T: number; L: string[]; w: number};
const COUPES = new Map<string, Coupe>();
/** la plus grande taille qui tient dans `l` points de large, sur une ligne si elle reste assez grande, sinon sur deux lignes équilibrées */
const couper = (texte: string, l: number, max: number, lignes = 2, prete = 0): Coupe => {
	const cle = [texte, l, max, lignes, prete].join('|'), deja = COUPES.get(cle); if (deja) return deja;
	const w = (s: string) => largeurDe(s, LILITA, 100) / 100, mots = texte.trim().split(/ +/), T1 = Math.min(max, l / Math.max(0.1, w(texte))); let R: Coupe = {T: T1, L: [texte], w: w(texte) * T1};
	if (lignes > 1 && T1 < max * 0.86) { let ecart = 1e9; for (let i = 1; i < mots.length; i++) { const a = mots.slice(0, i).join(' '), b = mots.slice(i).join(' '), wa = w(a), wb = w(b), T = Math.min(max, l / Math.max(wa, wb)), d = Math.abs(wa - wb); if (T > R.T + 0.4 || (T > R.T - 0.4 && d < ecart)) { ecart = d; R = {T, L: [a, b], w: Math.max(wa, wb) * T}; } } }
	if (COUPES.size > 300) COUPES.clear(); COUPES.set(cle, R); return R;
};
/** des mots nets posés sur une plaque (`x` = le milieu ou le bord gauche, `y` = le milieu du bloc) */
const Mots: React.FC<{c: Coupe; x: number; y: number; couleur: string; gauche?: boolean; relief?: boolean; haut?: number}> = ({c, x, y, couleur, gauche, relief, haut = 1.04}) => (
	<g fontFamily={LILITA} fontSize={c.T} fill={couleur} textAnchor={gauche ? 'start' : 'middle'} data-argile={relief ? undefined : 'plat'}>{c.L.map((l, i) => <text key={i} x={x} y={n1(y + (i - (c.L.length - 1) / 2) * c.T * haut + c.T * 0.35)} fontFamily={LILITA} fontSize={c.T}>{l + (i < c.L.length - 1 ? ' ' : '')}</text>)}</g>
);
/** un objet 3D (un émoji) ou un dessin à toi (du SVG centré en 0, 0, dans un carré de -100 à 100) */
const Chose: React.FC<{e: React.ReactNode; x: number; y: number; taille: number; r?: number}> = ({e, x, y, taille, r = 0}) => typeof e === 'string' ? <ObjetDessin e={e} x={x} y={y} taille={taille} r={r} /> : <g transform={`translate(${n1(x)} ${n1(y)}) rotate(${n1(r)}) scale(${(taille / 200).toFixed(4)})`}>{e}</g>;
const Ombre: React.FC<{x: number; y: number; rx: number; ry?: number; f?: number}> = ({x, y, rx, ry = 18, f = 0.34}) => <ellipse cx={n1(x)} cy={n1(y)} rx={n1(rx)} ry={ry} fill="#1a0a06" opacity={f} data-argile="plat" style={{filter: 'blur(8px)'}} />;

/** le décor seul : la pièce, ou le plateau aux couleurs de la chaîne */
export const FondQuotidien: React.FC<{palette?: string; decor?: DecorObjet; vue?: Vue}> = ({palette, decor = 'studio', vue}) => <DecorObjets decor={decor} t={useTempsFilm()} couleur={teintes(palette).studio} vue={vue} />;

/** le titre fixe (la question de la vidéo : c'est l'accroche à l'écran, en grand, sur deux lignes au plus), sous les onglets des applications ; dessous, une bille avance dans sa rainure, de la question à la réponse. `debut` = le début du plan */
export const TitreQuotidien: React.FC<{texte: string; debut: number; palette?: string}> = ({texte, debut, palette}) => {
	// 3.34 : la durée de toute la vidéo (elle prenait celle du plan : la barre était pleine dès le deuxième plan)
	const t = useT(), p = borne((debut + t) / useDureeFilm()), prete = usePolice(LILITA), c = couper(texte, 850, texte.length <= 27 ? 72 : 66, 2, prete), l = Math.max(420, c.w + 92), bloc = c.T * (1 + 1.04 * (c.L.length - 1)), h = bloc + 58, haut = 194, plaque = teintes(palette).plaque;
	return (
		<>
			<Argile viewBox="0 0 1080 1920" largeur={1080} hauteur={1920} fixe style={{position: 'absolute', left: 0, top: 0}}>
				<g data-bloc="22"><rect x={540 - l / 2} y={haut} width={l} height={h} rx={34} fill={plaque} /></g>
				<rect x={540 - l / 2 + 34} y={haut + h - 30} width={l - 68} height={13} rx={6.5} fill={melange(plaque, '#000000', 0.45)} data-argile="creux" />
				<Mots c={c} x={540} y={haut + 14 + bloc / 2} couleur="#fff8ea" relief />
			</Argile>
			<Argile viewBox={`${540 - l / 2} ${haut + h - 60} ${l} 80`} largeur={l} hauteur={80} style={{position: 'absolute', left: 540 - l / 2, top: haut + h - 60}}>
				{p > 0.004 && <path d={`M ${n1(540 - l / 2 + 41)} ${n1(haut + h - 23.5)} h ${n1((l - 82) * p)}`} stroke={ACCENT} strokeWidth={13} strokeLinecap="round" fill="none" data-argile="cordon" />}
				<g transform={`translate(${n1(540 - l / 2 + 41 + (l - 82) * p)} ${n1(haut + h - 23.5)})`}><circle r={15} fill={ACCENT} data-argile="verre" /></g>
			</Argile>
		</>
	);
};

/**
 * un plan du style : la pièce (`decor` : cuisine, salle_de_bain, chambre, salon, bureau, placard, frigo, classe, magasin, jardin, atelier, pluie, piscine, baignoire, douche (la baignoire, l'eau ouverte), plage ; sans rien, un plateau aux couleurs de la chaîne),
 * le titre fixe et sa bille, puis ce qu'on y montre. `cadrage` : la caméra s'approche ([[0, 1], [1.2, 1.15]]).
 */
export const PlanQuotidien: React.FC<{titre: string; debut: number; decor?: DecorObjet; palette?: string; cadrage?: Anime; vers?: [number, number]; children?: React.ReactNode}> = ({titre, debut, decor = 'studio', palette, cadrage, vers = [540, 820], children}) => {
	// 3.34 : le titre ne bouge jamais ; dessous, chaque plan glisse à sa place, et la caméra s'approche lentement : la table et ce qu'elle porte avancent ensemble, le fond de la pièce, plus loin, bouge moins
	const t = useT(), film = useTempsFilm(), arr = useArrivee(0.5), C = teintes(palette), [ox, oy] = vers, z = val(cadrage, t, 1, 0.6) * (1 + pousse(t, 0.013, 0.05)) * (1 + 0.13 * (1 - arr.k)), zd = 1.02 + (z - 1) * 0.55;
	const mx = tenir(Math.sin(film * 0.62) * 6 + (1 - arr.k) * 100 * arr.sens, z, ox), my = Math.cos(film * 0.47) * 5, ix = Math.round(mx), iy = Math.round(my);
	return (
		<AbsoluteFill>
			<DecorObjets decor={decor} t={film} couleur={C.studio} vue={{z, zd, x: mx, y: my, ox, oy}} />
			<CamQ.Provider value={{z, x: mx - ix, y: my - iy, ox, oy, dx: ix, dy: iy, decor, meuble: C.meuble, plaque: C.plaque}}><AbsoluteFill style={{transform: `translate(${ix}px, ${iy}px)`}}>{children}</AbsoluteFill></CamQ.Provider>
			<TitreQuotidien texte={titre} debut={debut} palette={palette} />
		</AbsoluteFill>
	);
};

/** la légende d'un mécanisme : une fiche posée sur la table, devant le modèle, une phrase courte à la fois (celle que dit la voix), avec son numéro ; ses onglets disent où on en est. Elle se tourne comme une page. `y` = le haut de la fiche */
export const Etapes: React.FC<{etapes: [number, string][]; y?: number; taille?: number}> = ({etapes, y = 1206, taille = 60}) => {
	const t = useT(), prete = usePolice(LILITA), cam = useContext(CamQ), i = Math.max(0, etapes.filter(([t0]) => t >= t0).length - 1), k0 = pose((t - etapes[0][0]) / 0.4), H = 138, L = 900;
	if (t < etapes[0][0]) return null;
	// elle suit la table quand la caméra s'approche, sans jamais grandir : son texte ne sort pas de l'écran et ne descend pas sur les sous-titres
	y = Math.round(Math.min(y + 36, vu(cam, 540, y)[1]));
	const u = t - etapes[i][0], tourne = i === 0 ? 1 : pose(borne((u + 0.02) / 0.24)), c = couper(etapes[i][1], L - 210, taille, 2, prete);
	return (
		<DessinQuotidien fixe>
			<g transform={`translate(0 ${n1((1 - k0) * 240)})`}>
				<Ombre x={552} y={y + H + 2} rx={L * 0.5} ry={16} f={0.4} />
				{etapes.map((_, j) => <g key={j} transform={`translate(${540 - L / 2 + 66 + j * 78} ${n1(y + (j === i ? -8 : 4))})`}><rect x={-32} y={-22} width={64} height={60} rx={15} fill={j === i ? ACCENT : j < i ? melange(ACCENT, '#8a5a1c', 0.4) : '#d9ccb0'} /></g>)}
				<g transform={`translate(0 ${y}) scale(1 ${Math.max(0.03, tourne).toFixed(3)}) translate(0 ${-y})`}>
					<g data-bloc="20"><rect x={540 - L / 2} y={y} width={L} height={H} rx={32} fill={CREME} /></g>
					<circle cx={540 - L / 2 + 78} cy={y + H / 2} r={46} fill={ACCENT} /><text x={540 - L / 2 + 78} y={y + H / 2 + 22} textAnchor="middle" fontFamily={LILITA} fontSize={62} fill={SUR_ACCENT} data-argile="plat">{i + 1}</text>
					<Mots c={c} x={540 - L / 2 + 150} y={y + H / 2} couleur={ENCRE} gauche />
				</g>
			</g>
		</DessinQuotidien>
	);
};

const TONS: Record<string, [string, string]> = {clair: [CREME, ENCRE], vif: [ACCENT, SUR_ACCENT], alerte: ['#ef4f4f', '#ffffff'], ok: ['#22b88c', '#04241a']};
export type TonQuotidien = keyof typeof TONS;
/** l'étiquette de la partie (« ça a un nom », « la vraie raison », « le détail fou ») : elle tombe sous le titre, pendue à deux cordons, et se balance. Ailleurs (`x`, `y`) : une plaque libre */
export const Rubrique: React.FC<{texte: string; ton?: TonQuotidien; t0?: number; x?: number; y?: number; taille?: number}> = ({texte, ton: quoi = 'clair', t0 = 0, x = 540, y = 366, taille = 42}) => {
	const t = useT(), u = t - t0, prete = usePolice(LILITA), [f, c] = TONS[quoi] || TONS.clair, m = couper(texte.toLocaleUpperCase('fr'), 860, taille * 1.08, 1, prete), pendue = x === 540 && y <= 380, haut = pendue ? 394 : y, h = m.T * 1.62, l = m.w + m.T * 1.5;
	if (u < 0) return null;
	const k = pose(u / 0.3), a = 15 * Math.exp(-u * 3.1) * Math.cos(u * 9.5) + 0.7 * Math.sin(t * 1.7), pivot = pendue ? 330 : haut;
	return (
		<DessinQuotidien fixe>
			<g transform={`rotate(${a.toFixed(2)} ${x} ${pivot}) translate(0 ${n1((1 - k) * (pendue ? -150 : 60))})`}>
				{pendue && <g stroke="#3b2a1a" strokeWidth={8} fill="none" strokeLinecap="round" data-argile="cordon"><path d={`M ${n1(x - l * 0.34)} 330 V ${haut + 16}`} /><path d={`M ${n1(x + l * 0.34)} 330 V ${haut + 16}`} /></g>}
				<g data-bloc="16"><rect x={n1(x - l / 2)} y={haut} width={n1(l)} height={n1(h)} rx={n1(h * 0.34)} fill={f} /></g><Mots c={m} x={x} y={haut + h / 2} couleur={c} />
			</g>
		</DessinQuotidien>
	);
};

/** un mot en très grand, en lettres épaisses qui arrivent mot à mot (le nom savant de la chose, « LA MYOKYMIE » ; un chiffre court). `y` = le haut */
export const GrosMot: React.FC<{texte: string; t0?: number; y?: number; taille?: number; couleur?: string}> = ({texte, t0 = 0, y = 520, taille = 132, couleur = ACCENT}) => {
	const t = useT(), prete = usePolice(LILITA), {plaque} = useContext(CamQ), c = couper(texte, 910, taille, 2, prete), mots = c.L.map((l) => l.split(' ')); let n = 0;
	if (t < t0) return null;
	return (
		<DessinQuotidien>
			{mots.map((ligne, i) => { const W = (s: string) => largeurDe(s, LILITA, c.T), total = W(ligne.join(' ')); let x = 540 - total / 2; return ligne.map((m) => { const rang = n++, u = t - t0 - rang * 0.09, k = pose(u / 0.32), e = Math.sin(Math.PI * borne((u - 0.2) / 0.22)), cx = x + W(m) / 2, by = y + c.T * (0.92 + i * 1.02); x += W(m + ' '); return u < 0 ? null : <g key={rang} transform={`translate(${n1(cx)} ${n1(by - (1 - k) * 90)}) scale(${((0.4 + 0.6 * k) * (1 + 0.08 * e)).toFixed(3)} ${((0.4 + 0.6 * k) * (1 - 0.14 * e)).toFixed(3)}) rotate(${n1((1 - k) * (rang % 2 ? 14 : -14))})`}><g data-bloc="18"><text textAnchor="middle" fontFamily={LILITA} fontSize={c.T} fill={plaque} stroke={plaque} strokeWidth={n1(c.T * 0.2)} strokeLinejoin="round">{m}</text></g><text textAnchor="middle" fontFamily={LILITA} fontSize={c.T} fill={couleur}>{m}</text></g>; }); })}
		</DessinQuotidien>
	);
};

// ---------------------------------------------------------------------------------------------------------------------
// Le grand visage : quelqu'un à qui ça arrive, derrière la table (ou un buste sur son socle, sur le plateau de la chaîne)
// ---------------------------------------------------------------------------------------------------------------------
type Humeur = 'neutre' | 'sourire' | 'surpris' | 'inquiet' | 'fatigue' | 'ravi' | 'grimace' | 'degoute' | 'dort';
type Effet = 'aucun' | 'tic' | 'eclairs' | 'zzz' | 'sueur' | 'question' | 'idee' | 'frisson' | 'baille' | 'hoquet' | 'rougit' | 'pleure' | 'eternue';
type GesteTete = 'aucun' | 'table' | 'joues' | 'menton' | 'bouche' | 'montre' | 'gratte';
type Coiffure = 'boucles' | 'meche' | 'longs' | 'chignon' | 'courts' | 'afro' | 'chauve';
/** lid : la paupière (0 ouverte, 1 fermée) ; bas : celle du bas ; g, d : les sourcils qui montent ; p : leur pente (+ fâché, - inquiet) ; s : le sourire ; w : la largeur de la bouche ; o : ouverte en rond ; ouv : ouverte ; pup, ry : la pupille, sa hauteur ; j : les joues */
type Traits = {lid: number; bas: number; g: number; d: number; p: number; s: number; w: number; o: number; ouv: number; pup: number; ry: number; j: number};
const HUM: Record<Humeur, Traits> = {
	neutre: {lid: 0.16, bas: 0, g: 0, d: 0, p: 0, s: 0.4, w: 62, o: 0, ouv: 0, pup: 1, ry: 0, j: 0.4}, sourire: {lid: 0.1, bas: 0, g: 9, d: 9, p: 0, s: 1, w: 82, o: 0, ouv: 0.42, pup: 1.05, ry: 0, j: 0.8},
	surpris: {lid: 0, bas: 0, g: 32, d: 32, p: -4, s: 0, w: 40, o: 1, ouv: 0.62, pup: 0.76, ry: 0, j: 0.3}, inquiet: {lid: 0.12, bas: 0, g: 13, d: 13, p: -17, s: -0.8, w: 56, o: 0, ouv: 0, pup: 0.88, ry: 0, j: 0.2},
	fatigue: {lid: 0.56, bas: 0.22, g: -3, d: 1, p: -9, s: -0.3, w: 46, o: 0, ouv: 0, pup: 0.95, ry: 0.4, j: 0.2}, ravi: {lid: 0, bas: 0, g: 16, d: 16, p: 0, s: 1, w: 92, o: 0, ouv: 0.86, pup: 1, ry: 0, j: 1},
	grimace: {lid: 0.3, bas: 0.55, g: -7, d: 3, p: 12, s: 0, w: 62, o: 0, ouv: 0, pup: 0.85, ry: 0, j: 0.5}, degoute: {lid: 0.34, bas: 0.5, g: -8, d: 15, p: 8, s: -0.9, w: 58, o: 0, ouv: 0.3, pup: 0.9, ry: 0.2, j: 0.2},
	dort: {lid: 1, bas: 0, g: 2, d: 2, p: -3, s: 0.6, w: 46, o: 0, ouv: 0, pup: 1, ry: 0.4, j: 0.6},
};
/** la main : la paume autour de (0, 0), les doigts vers le haut ; `c` : de quel côté est le pouce */
const MainTete: React.FC<{f: 'ouverte' | 'index' | 'posee' | 'poing'; peau: string; c: -1 | 1}> = ({f, peau, c}) => {
	const d = (p: string, l = 36) => <path d={p} fill="none" stroke={peau} strokeWidth={l} strokeLinecap="round" />, creux = melange(peau, '#8c3f28', 0.42);
	if (f === 'posee') return <g><path d="M -58 -34 C -62 -62 62 -62 58 -34 L 54 10 L -54 10 Z" fill={peau} />{[-45, -15, 15, 45].map((x, i) => <g key={x}>{d(`M ${x} -4 L ${x * 1.05} ${[40, 50, 49, 38][i]}`, 33)}<path d={`M ${n1(x * 1.05 - 9)} ${[44, 54, 53, 42][i]} q 9 7 18 0 v 9 q -9 9 -18 0 Z`} fill={melange(peau, '#ffffff', 0.5)} /></g>)}{d(`M ${-c * 56} -18 L ${-c * 82} 18`, 32)}</g>;
	return <g>
		{f === 'ouverte' && <>{d('M -40 -30 L -54 -112')}{d('M -13 -38 L -17 -132')}{d('M 15 -38 L 20 -126')}{d('M 40 -28 L 54 -98', 33)}</>}
		{f === 'index' && <>{d(`M ${-c * 30} -26 L ${-c * 34} -140`, 38)}</>}
		<rect x={-56} y={-52} width={112} height={114} rx={46} fill={peau} />{d(`M ${-c * 46} 18 L ${-c * (f === 'ouverte' ? 92 : 60)} ${f === 'ouverte' ? -26 : -16}`, 37)}
		{(f === 'index' || f === 'poing') && <g fill="none" stroke={creux} strokeWidth={6} strokeLinecap="round" data-argile="creux"><path d="M -26 -34 V 8 M 0 -36 V 10 M 26 -34 V 8" /></g>}
	</g>;
};
const CHEVEUX: Record<Coiffure, {derriere?: (c: string) => React.ReactNode; devant?: (c: string) => React.ReactNode}> = {
	boucles: {derriere: (c) => <g fill={melange(c, '#000000', 0.18)}>{[[-168, -40, 58], [-150, -110, 66], [150, -112, 66], [170, -40, 58], [0, -176, 84], [-86, -164, 74], [86, -164, 74]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>, devant: (c) => <g fill={c}>{[[-136, -116, 52], [-84, -158, 58], [-24, -176, 60], [40, -174, 58], [96, -150, 54], [140, -108, 48], [-60, -118, 40], [2, -128, 42], [62, -118, 40]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>},
	afro: {derriere: (c) => <g fill={c}>{Array.from({length: 17}, (_, i) => { const a = Math.PI * (0.86 + (1.28 * i) / 16); return <circle key={i} cx={n1(214 * Math.cos(a))} cy={n1(-44 + 206 * Math.sin(a))} r={62 + 8 * (i % 3)} />; })}<ellipse cx={0} cy={-90} rx={206} ry={170} /></g>, devant: (c) => <g fill={c}>{[[-120, -124, 44], [-62, -146, 50], [0, -152, 52], [62, -146, 50], [120, -124, 44]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>},
	meche: {devant: (c) => <g><path d="M -186 -8 C -214 -150 -120 -226 10 -222 C 128 -222 204 -140 186 -6 C 176 -52 158 -84 132 -104 C 108 -66 20 -58 -34 -124 C -74 -76 -150 -70 -186 -8 Z" fill={c} /><path d="M -150 -80 C -110 -150 -40 -190 30 -190 M -34 -124 C 0 -160 60 -176 110 -168" fill="none" stroke={melange(c, '#000000', 0.3)} strokeWidth={8} strokeLinecap="round" data-argile="creux" /></g>},
	courts: {devant: (c) => <g><path d="M -184 -20 C -204 -140 -120 -214 0 -214 C 120 -214 204 -140 184 -20 C 172 -70 156 -98 134 -112 C 90 -122 40 -100 -20 -114 C -70 -122 -110 -124 -138 -106 C -160 -92 -174 -62 -184 -20 Z" fill={c} /><path d="M -96 -196 C -70 -160 -60 -140 -20 -114 M 30 -206 C 40 -170 70 -140 110 -122" fill="none" stroke={melange(c, '#000000', 0.3)} strokeWidth={8} strokeLinecap="round" data-argile="creux" /></g>},
	longs: {derriere: (c) => <path d="M -150 -170 C -246 -120 -232 110 -244 300 C -200 330 -130 326 -96 300 L 96 300 C 130 326 200 330 244 300 C 232 110 246 -120 150 -170 Z" fill={melange(c, '#000000', 0.16)} />, devant: (c) => <g><path d="M -190 60 C -226 -120 -130 -226 0 -226 C 130 -226 226 -120 190 60 C 184 -20 160 -80 118 -112 C 60 -66 -20 -84 -52 -138 C -96 -96 -172 -50 -190 60 Z" fill={c} /><path d="M -160 -60 C -130 -140 -70 -186 -10 -196 M 60 -200 C 110 -180 146 -140 160 -80" fill="none" stroke={melange(c, '#000000', 0.3)} strokeWidth={8} strokeLinecap="round" data-argile="creux" /></g>},
	chignon: {derriere: (c) => <g><circle cx={0} cy={-236} r={70} fill={c} /><path d="M -40 -262 C -10 -290 40 -270 40 -232 C 36 -206 -8 -204 -14 -232" fill="none" stroke={melange(c, '#000000', 0.3)} strokeWidth={8} strokeLinecap="round" data-argile="creux" /></g>, devant: (c) => <g><path d="M -186 -14 C -204 -140 -118 -214 0 -214 C 118 -214 204 -140 186 -14 C 160 -96 90 -132 0 -132 C -90 -132 -160 -96 -186 -14 Z" fill={c} /><path d="M -130 -110 C -100 -160 -50 -190 -20 -196 M 130 -110 C 100 -160 50 -190 20 -196 M -60 -128 C -40 -160 -20 -180 -4 -192 M 60 -128 C 40 -160 20 -180 4 -192" fill="none" stroke={melange(c, '#000000', 0.3)} strokeWidth={7} strokeLinecap="round" data-argile="creux" /></g>},
	chauve: {},
};
/**
 * Le visage qui vit la chose. `humeur` et `geste` changent quand on veut dans le plan ([[0, 'surpris'], [1.4, 'ravi']]). `effet` : tic (l'œil droit qui saute), baille, hoquet, eternue, pleure, rougit, frisson, sueur, eclairs (ça pique),
 * zzz, question, idee. `geste` : table (les mains posées), joues, menton, bouche, montre, gratte. `coiffure` : boucles, meche, courts, longs, chignon, afro, chauve ; `barbe`, `lunettes`. `habit` : la couleur du pull ; "nu" : les épaules nues (le bain, la plage, le lit). (`x`, `y`) = le milieu du visage ;
 * `s` = 1 : 400 points de large. Dans une pièce, il est derrière la table ; sur le plateau, c'est un buste sur son socle. `t0` : il arrive d'en bas (négatif : déjà là à la première image).
 */
export const Tete: React.FC<{x?: number; y?: number; s?: number; humeur?: Suite<Humeur>; effet?: Suite<Effet>; geste?: Suite<GesteTete>; peau?: string; cheveux?: string; coiffure?: Coiffure; barbe?: boolean; lunettes?: boolean; t0?: number; regard?: number; buste?: boolean; habit?: string}> = ({
	habit = ACCENT, x = 540, y = 800, s = 1, humeur = 'neutre', effet = 'aucun', geste = 'aucun', peau = '#e0a878', cheveux = '#3a2418', coiffure = 'boucles', barbe, lunettes, t0 = -1, regard = 0}) => {
	const t = useT(), id = useId().replace(/:/g, ''), cam = useContext(CamQ), piece = cam.decor !== 'studio', bord = bordDe(cam.decor), nu = habit === 'nu', [hum, avant, depuis] = etat(humeur, t, 'neutre'), [eff, , effDepuis] = etat(effet, t, 'aucun'), [ges, , gesDepuis] = etat(geste, t, 'aucun');
	if (t < t0) return null;
	const kh = doux((t - depuis) / 0.24), A = choisi('humeur de la tête', HUM, avant, 'neutre'), B = choisi('humeur de la tête', HUM, hum, 'neutre'), H = Object.fromEntries((Object.keys(B) as (keyof Traits)[]).map((q) => [q, A[q] + (B[q] - A[q]) * kh])) as Traits, ue = effDepuis < 0 ? t + 0.4 : t - effDepuis;
	// ce que l'effet fait au visage, en ce moment même
	const cloche = (u: number, a: number, b: number, c: number, d: number) => doux((u - a) / (b - a)) * (1 - doux((u - c) / (d - c)));
	const bail = eff === 'baille' ? cloche(ue % 3.6, 0.15, 0.95, 1.9, 2.5) : 0, uh = ue % 1.55, hoq = eff === 'hoquet' ? cloche(uh, 0.05, 0.12, 0.17, 0.42) : 0, ut = ue % 2.5, inspire = eff === 'eternue' ? cloche(ut, 0.05, 0.85, 0.95, 1.02) : 0, atch = eff === 'eternue' ? cloche(ut, 0.95, 1.03, 1.12, 1.6) : 0;
	const rouge = eff === 'rougit' ? cran(doux(ue / 1.1), 8) : 0, pleure = eff === 'pleure' ? borne(ue / 0.5) : 0, tic = eff === 'tic' && Math.sin(t * 38) > 0.15 && t % 1.5 < 0.95, froid = eff === 'frisson';
	const pasR = t / 1.15, vers = [0, 0.75, -0.6, 0.1, -0.85, 0.5], v0 = vers[Math.floor(pasR + 5) % 6], v1 = vers[Math.floor(pasR + 6) % 6], oeilX = cran(regard || (v0 + (v1 - v0) * pose((pasR % 1) * 5)));
	const cligne = hum !== 'dort' && (t + 0.6) % 3.7 > 3.56 ? 1 : 0, ferme = cran(Math.max(H.lid, cligne, bail, inspire * 0.75, atch), 16), lev = 18 * bail + 24 * inspire - 10 * atch + 16 * hoq, rire = hum === 'ravi' && kh > 0.5 && bail < 0.1 && !atch;
	const chair = melange(peau, '#e4464a', 0.5 * rouge), nezC = melange(melange(peau, '#e8695a', 0.3), '#e4464a', 0.35 * rouge + (froid ? 0.35 : 0)), pli = melange(peau, '#8c3f28', 0.42), pau = melange(chair, '#a8552f', 0.2), levre = melange(chair, '#b83a40', 0.5);

	const oeil = (c: -1 | 1) => {
		const cx = c * 74, px = cx + oeilX * 15, saute = c === 1 && tic ? 0.42 : 0, f = cran(Math.max(ferme, saute), 16), bas = cran(Math.max(H.bas, saute), 8), pe = cran(-H.p * c * 0.55, 1), yb = -54 + 108 * f;
		if (rire) return <path key={c} d={`M ${cx - 38} 12 Q ${cx} -42 ${cx + 38} 12`} fill="none" stroke="#2b1712" strokeWidth={16} strokeLinecap="round" />;
		if (f > 0.96) return <g key={c}><ellipse cx={cx} cy={2} rx={45} ry={47} fill={pau} /><path d={`M ${cx - 38} 18 Q ${cx} 46 ${cx + 38} 18`} fill="none" stroke="#2b1712" strokeWidth={11} strokeLinecap="round" /></g>;
		return <g key={c}>
			<ellipse cx={cx} cy={0} rx={42} ry={hum === 'surpris' ? 56 : 51} fill="#fffdf8" /><clipPath id={`${id}o${c}`}><ellipse cx={cx} cy={0} rx={42} ry={hum === 'surpris' ? 56 : 51} /></clipPath>
			<g clipPath={`url(#${id}o${c})`} data-argile="plat"><circle cx={px} cy={n1(4 + cran(H.ry, 6) * 16)} r={n1(26 * cran(H.pup, 16))} fill="#6b3f22" /><circle cx={px} cy={n1(4 + cran(H.ry, 6) * 16)} r={n1(18.5 * cran(H.pup, 16))} fill="#170d0b" /><circle cx={px + 9} cy={n1(-7 + cran(H.ry, 6) * 16)} r={8} fill="#ffffff" /></g>
			{f > 0.02 && <path d={`M ${cx - 46} ${n1(Math.min(yb - pe, 50) - 2)} C ${cx - 48} -36 ${cx - 28} -57 ${cx} -57 C ${cx + 28} -57 ${cx + 48} -36 ${cx + 46} ${n1(Math.min(yb + pe, 50) - 2)} Q ${cx} ${n1(yb + 13 * (1 - Math.abs(f - 0.5)))} ${cx - 46} ${n1(Math.min(yb - pe, 50) - 2)} Z`} fill={pau} />}
			{bas > 0.05 && <path d={`M ${cx - 45} ${n1(50 - bas * 20)} Q ${cx} ${n1(42 - bas * 34)} ${cx + 45} ${n1(50 - bas * 20)} Q ${cx + 32} 61 ${cx} 61 Q ${cx - 32} 61 ${cx - 45} ${n1(50 - bas * 20)} Z`} fill={pau} />}
			{hum === 'fatigue' && <path d={`M ${cx - 34} 66 Q ${cx} 84 ${cx + 34} 66`} fill="none" stroke={melange(peau, '#5b3c78', 0.45)} strokeWidth={9} strokeLinecap="round" data-argile="creux" />}
		</g>;
	};
	const sourcil = (c: -1 | 1) => { const m = cran((c < 0 ? H.g : H.d) + lev, 1), p = cran(H.p - 10 * inspire, 1), cx = c * 76, ye = -84 - m, yi = -88 - m + p; return <path key={c} d={`M ${cx + c * 42} ${n1(ye + 6)} Q ${cx + c * 6} ${n1((ye + yi) / 2 - 15)} ${cx - c * 36} ${n1(yi)}`} fill="none" stroke={melange(cheveux, '#000000', 0.12)} strokeWidth={19} strokeLinecap="round" />; };
	const bouche = () => {
		const by = 106, G = '#4a121b', L = '#ec6f80', o = Math.max(H.o * (1 - bail), bail, atch, hoq), W = cran(H.w / 2, 1), S = cran(H.s, 12), O = cran(H.ouv, 12);
		if (hum === 'grimace' && o < 0.1) return <g><rect x={-58} y={by - 24} width={116} height={50} rx={22} fill={levre} /><rect x={-48} y={by - 15} width={96} height={32} rx={12} fill="#fffaf0" /><path d={`M -48 ${by + 1} H 48 M -24 ${by - 14} V ${by + 16} M 0 ${by - 14} V ${by + 16} M 24 ${by - 14} V ${by + 16}`} fill="none" stroke="#c9b9a2" strokeWidth={4} data-argile="creux" /></g>;
		if (o > 0.12) {
			const rx = cran(20 + 14 * o + 22 * bail + 18 * atch, 1), ry = cran(14 + 20 * o + 44 * bail + 6 * atch - 6 * hoq, 1), cy = by + 6 + cran(18 * bail, 1);
			return <g><ellipse cx={0} cy={cy} rx={rx + 5} ry={ry + 5} fill={G} stroke={levre} strokeWidth={13} /><ellipse cx={0} cy={cy} rx={rx} ry={ry} fill={G} data-argile="plat" /><clipPath id={`${id}b`}><ellipse cx={0} cy={cy} rx={rx} ry={ry} /></clipPath><g clipPath={`url(#${id}b)`}><ellipse cx={0} cy={cy + ry * 0.92} rx={rx * 0.86} ry={ry * 0.56} fill={L} />{bail > 0.3 && <path d={`M ${-rx * 0.62} ${cy - ry - 8} H ${n1(rx * 0.62)} V ${n1(cy - ry + 17)} Q 0 ${n1(cy - ry + 26)} ${n1(-rx * 0.62)} ${n1(cy - ry + 17)} Z`} fill="#fffaf0" />}</g></g>;
		}
		if (O < 0.08) return <path d={`M ${-W} ${n1(by - S * 13)} Q 0 ${n1(by + S * 26)} ${W} ${n1(by - S * 13)}`} fill="none" stroke="#5a2320" strokeWidth={13} strokeLinecap="round" />;
		const h = 18 + 66 * O, forme = `M ${-W * 1.1} ${n1(by - S * 13)} Q 0 ${n1(by + S * 17)} ${n1(W * 1.1)} ${n1(by - S * 13)} Q ${n1(W * 0.72)} ${n1(by + S * 10 + h)} 0 ${n1(by + S * 10 + h)} Q ${n1(-W * 0.72)} ${n1(by + S * 10 + h)} ${n1(-W * 1.1)} ${n1(by - S * 13)} Z`;
		return <g><path d={forme} fill={G} stroke={levre} strokeWidth={13} strokeLinejoin="round" /><path d={forme} fill={G} data-argile="plat" /><clipPath id={`${id}b`}><path d={forme} /></clipPath><g clipPath={`url(#${id}b)`}><ellipse cx={0} cy={n1(by + S * 10 + h + 6)} rx={n1(W * 0.74)} ry={n1(h * 0.46)} fill={L} />{S > 0 && <path d={`M ${n1(-W * 0.92)} ${n1(by - S * 7 - 24)} H ${n1(W * 0.92)} V ${n1(by - S * 2)} Q 0 ${n1(by + S * 16 + 13)} ${n1(-W * 0.92)} ${n1(by - S * 2)} Z`} fill="#fffaf0" />}</g>{hum === 'degoute' && <path d={`M -20 ${n1(by + h * 0.55)} C -24 ${n1(by + h + 34)} 24 ${n1(by + h + 34)} 20 ${n1(by + h * 0.55)} Z`} fill={L} />}</g>;
	};

	// la tête penche et respire ; à l'arrivée elle monte de derrière la table, s'écrase puis se redresse
	const ka = t0 > -0.6 ? ressort(t, t0, 150, 13) : 1, vit = hum === 'ravi' ? 2 : hum === 'fatigue' || hum === 'dort' ? 0.45 : 1, trem = froid ? Math.sin(t * 50) * 4.5 : 0, C = choisi('coiffure', CHEVEUX, coiffure, 'boucles');
	const inc = 2.8 * vit * Math.sin(t * 0.95) + (eff === 'question' ? 5 : 0) + (hum === 'dort' ? 9 : 0) - 7 * bail - 9 * inspire + 15 * atch + (ges === 'menton' ? 4 : 0), leve = -6 * vit * Math.abs(Math.sin(t * 1.7 * vit)) - 24 * hoq - 10 * inspire + 26 * atch;
	const bas = piece ? Math.max(480, (bord + 40 - y) / s) : 470, tissu = nu ? peau : habit, hS = melange(tissu, nu ? '#a8552f' : '#000000', 0.16), clip = `${id}t`;
	const kg = gesDepuis < 0 ? 1 : pose((t - gesDepuis) / 0.34), yT = (bord - y) / s, gr = Math.sin(t * 13) * 7;
	/** un avant-bras, de sa manche à sa main */
	const bras = (c: -1 | 1, de: [number, number], a: [number, number], r: number, f: 'ouverte' | 'index' | 'posee' | 'poing') => { const px = a[0] - Math.sin((r * Math.PI) / 180) * 58, py = a[1] + Math.cos((r * Math.PI) / 180) * 58; return <g key={c} transform={`translate(0 ${n1((1 - kg) * 420)})`}><path d={`M ${c * de[0]} ${de[1]} L ${n1(c * px)} ${n1(py)}`} fill="none" stroke={hS} strokeWidth={86} strokeLinecap="round" /><path d={`M ${n1(c * (px * 0.86 + de[0] * 0.14))} ${n1(py * 0.86 + de[1] * 0.14)} L ${n1(c * px)} ${n1(py)}`} fill="none" stroke={tissu} strokeWidth={98} strokeLinecap="round" /><g transform={`translate(${n1(c * a[0])} ${n1(a[1])}) rotate(${n1(c * r)})`}><MainTete f={f} peau={peau} c={c} /></g></g>; };
	const bolt = 'M 8 -52 L -30 8 L -6 8 L -16 52 L 30 -14 L 6 -14 L 22 -52 Z', zed = 'M -20 -22 H 20 L -20 22 H 20';
	return (
		<DessinQuotidien>
			{!piece && y + bas * s < SOL - 40 && <Socle x={x} haut={y + bas * s - 20} l={320 * Math.min(1.1, Math.max(0.6, s))} />}
			{piece && <clipPath id={clip}><rect x={-600} y={-400} width={2280} height={bord + 400} /></clipPath>}
			<g clipPath={piece ? `url(#${clip})` : undefined}>
				<g transform={`translate(${n1(x + trem)} ${n1(y + (1 - ka) * (piece ? bord + 260 - y : 200))}) scale(${s})`}>
					<g transform={`translate(0 ${n1(leve * 0.35)})`}>
						{coiffure === 'longs' && C.derriere?.(cheveux)}
						<g data-bloc="26"><path d={`M -54 130 L -58 250 C -30 296 30 296 58 250 L 54 130 Z`} fill={melange(melange(peau, '#e4464a', 0.28 * rouge), '#a8552f', 0.16)} /><path d={`M -262 ${n1(bas)} C -262 350 -190 272 -80 244 C -52 296 52 296 80 244 C 190 272 262 350 262 ${n1(bas)} ${piece ? '' : `Q 0 ${n1(bas + 34)} -262 ${n1(bas)}`} Z`} fill={tissu} /></g>
						{nu ? <path d="M -96 306 Q -52 322 -18 346 M 96 306 Q 52 322 18 346" fill="none" stroke={pli} strokeWidth={9} strokeLinecap="round" data-argile="creux" /> : <path d="M -80 244 C -52 300 52 300 80 244" fill="none" stroke={hS} strokeWidth={30} strokeLinecap="round" />}<path d={`M -196 ${n1(bas - 6)} C -200 430 -196 392 -186 366 M 196 ${n1(bas - 6)} C 200 430 196 392 186 366`} fill="none" stroke={hS} strokeWidth={9} strokeLinecap="round" data-argile="creux" />
					</g>
					<g transform={`translate(0 ${n1(leve)}) rotate(${inc.toFixed(2)} 0 170) scale(1 ${(1 + 0.008 * Math.sin(t * 2.4)).toFixed(4)})`}>
						{coiffure !== 'longs' && C.derriere && <g data-bloc="16">{C.derriere(cheveux)}</g>}
						<g data-bloc="24">{[-1, 1].map((c) => <ellipse key={c} cx={c * 184} cy={12} rx={34} ry={44} fill={melange(chair, '#e4464a', 0.25 * rouge)} />)}<path d="M 0 -186 C 112 -186 184 -110 182 -4 C 180 108 104 186 0 188 C -104 186 -180 108 -182 -4 C -184 -110 -112 -186 0 -186 Z" fill={chair} /></g>
						<g fill="none" stroke={pli} strokeWidth={8} strokeLinecap="round" data-argile="creux"><path d="M -194 -8 q -14 18 0 38 M 194 -8 q 14 18 0 38" /></g>
						{(H.j > 0.15 || rouge > 0) && [-1, 1].map((c) => <ellipse key={c} cx={c * 122} cy={58} rx={n1(38 + 12 * rouge)} ry={n1(24 + 10 * rouge)} fill="#ff6f6a" opacity={cran(0.42 * H.j + 0.4 * rouge, 16)} data-argile="plat" />)}
						{barbe && <path d="M -178 26 C -172 120 -100 198 0 200 C 100 198 172 120 178 26 C 150 70 116 78 84 74 C 40 56 -40 56 -84 74 C -116 78 -150 70 -178 26 Z" fill={cheveux} data-bloc="14" />}
						{C.devant && <g data-bloc="18">{C.devant(cheveux)}</g>}
						<g transform="translate(0 -16)">{oeil(-1)}{oeil(1)}</g>{sourcil(-1)}{sourcil(1)}
						{lunettes && <g fill="none" stroke="#2b2230" strokeWidth={11}><circle cx={-74} cy={-14} r={62} /><circle cx={74} cy={-14} r={62} /><path d="M -14 -22 Q 0 -32 14 -22 M -134 -22 L -178 -30 M 134 -22 L 178 -30" /></g>}
						{bouche()}<ellipse cx={0} cy={42} rx={31} ry={25} fill={nezC} data-bloc="8" />
						{pleure > 0 && [-1, 1].map((c) => <g key={c}><path d={`M ${c * 78} 34 C ${c * 90} 80 ${c * 100} 120 ${c * 98} ${n1(34 + 132 * pleure)}`} fill="none" stroke="#7ccdf7" strokeWidth={17} strokeLinecap="round" data-argile="verre" />{[0, 1].map((i) => { const u = (t * 0.7 + i / 2 + (c > 0 ? 0.25 : 0)) % 1; return <Goutte key={i} x={c * (98 + 8 * u)} y={164 + 190 * u * u} r={19} k={borne(u * 6) * borne((1 - u) * 5) * pleure} />; })}</g>)}
						{eff === 'sueur' && [0, 1, 2].map((i) => { const u = (t * 0.42 + i / 3) % 1, c = i === 1 ? -1 : 1; return <Goutte key={i} x={c * (150 + 22 * Math.sin(u * 2 + i))} y={-96 + 200 * u * u + 20 * i} r={20} k={borne(u * 5) * borne((1 - u) * 5)} />; })}
						{tic && <g fill="none" stroke={ACCENT} strokeWidth={13} strokeLinecap="round"><path d="M 142 -62 q 18 26 4 54" /><path d="M 170 -78 q 28 40 6 84" /></g>}
						{atch > 0.02 && [0, 1, 2, 3, 4, 5].map((i) => { const u = borne((ut - 0.98) / 0.62), a = 0.5 + i * 0.42; return <Goutte key={i} x={Math.cos(a) * (40 + 330 * u) * (i % 2 ? 1 : -1)} y={120 + Math.sin(a) * (30 + 220 * u)} r={15 + 5 * (i % 3)} k={1 - u} />; })}
					</g>
					{froid && [-1, 1].map((c) => <path key={c} d={`M ${c * 236} -70 q ${c * 20} 22 0 44 q ${c * -20} 22 0 44 q ${c * 20} 22 0 44`} fill="none" stroke="#bfe6ff" strokeWidth={14} strokeLinecap="round" opacity={0.95} />)}
				</g>
			</g>
			<g transform={`translate(${n1(x + trem)} ${n1(y)}) scale(${s})`}>
				{ges === 'table' && [-1, 1].map((c) => <g key={c} transform={`translate(${c * 168} ${n1(yT + (1 - kg) * 160)})`}><ellipse cx={0} cy={-22} rx={74} ry={36} fill={hS} /><g transform="translate(0 26)"><MainTete f="posee" peau={peau} c={c as -1 | 1} /></g></g>)}
				{ges === 'joues' && ([-1, 1] as const).map((c) => bras(c, [236, 520], [172, 118], -14, 'ouverte'))}
				{ges === 'menton' && bras(1, [220, 540], [70, 232], -24, 'index')}
				{ges === 'bouche' && bras(1, [250, 540], [34, 158 + 20 * bail], -58, 'ouverte')}
				{ges === 'montre' && bras(1, [262, 540], [262, 96 + 8 * Math.sin(t * 3)], 6, 'index')}
				{ges === 'gratte' && bras(1, [330, 330], [150 + gr, -168], -46 + gr, 'ouverte')}
				{eff === 'question' && <g transform={`translate(222 -236) rotate(${n1(10 + 7 * Math.sin(t * 2.3))}) scale(${ressort(t, Math.max(effDepuis, t0) + 0.15, 190, 10).toFixed(3)})`}><ObjetDessin e="❓" x={0} y={0} taille={176} /></g>}
				{eff === 'idee' && <g transform={`translate(0 -330) rotate(${n1(5 * Math.sin(t * 2.6))}) scale(${ressort(t, Math.max(effDepuis, t0) + 0.1, 190, 9).toFixed(3)})`}><ObjetDessin e="💡" x={0} y={0} taille={190} />{[-64, -32, 32, 64].map((a) => <path key={a} d="M 0 -122 V -152" transform={`rotate(${a})`} stroke="#ffcf3a" strokeWidth={15} strokeLinecap="round" />)}</g>}
				{eff === 'zzz' && [0, 1, 2].map((i) => { const u = (t * 0.42 + i / 3) % 1, k = borne(u * 5) * borne((1 - u) * 4); return k > 0.05 && <g key={i} transform={`translate(${n1(178 + 110 * u + 16 * Math.sin(u * 7))} ${n1(-120 - 230 * u)}) rotate(${n1(-10 + 20 * u)}) scale(${((0.8 + 0.9 * u) * k).toFixed(3)})`}><path d={zed} fill="none" stroke="#ffffff" strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" /></g>; })}
				{eff === 'eclairs' && [[-236, -150, -16], [246, -136, 14], [262, 70, 30]].map(([bx, by, r], i) => { const u = (t * 1.5 + i / 3) % 1, k = Math.sin(Math.PI * borne(u * 1.25)); return k > 0.05 && <g key={i} transform={`translate(${bx} ${by}) rotate(${r}) scale(${(1.15 * k).toFixed(3)})`}><path d={bolt} fill="#ffcf3a" /></g>; })}
				{eff === 'hoquet' && uh > 0.06 && uh < 0.85 && <g transform={`translate(250 ${n1(20 - 60 * uh)}) rotate(10) scale(${(pose((uh - 0.06) / 0.16) * (1 - doux((uh - 0.62) / 0.22))).toFixed(3)})`}><g data-bloc="14"><text textAnchor="middle" fontFamily={LILITA} fontSize={112} fill={ACCENT}>Hic !</text></g></g>}
			</g>
		</DessinQuotidien>
	);
};

/** un objet en grand (un émoji de la réserve 3D, ou un dessin à toi), en volume : il flotte, ou il est posé sur la table (`pose`). `effet` : pulse (il bat), eclairs (ça pique autour), tourne (il pivote), zzz. (`halo` : gardé pour les anciennes vidéos, il n'y en a plus) */
export const Icone: React.FC<{e: React.ReactNode; x?: number; y?: number; taille?: number; t0?: number; effet?: 'aucun' | 'pulse' | 'eclairs' | 'tourne' | 'zzz'; pose?: boolean; halo?: boolean}> = ({e, x = 540, y = 760, taille = 300, t0 = -1, effet = 'aucun', pose: posee}) => {
	const t = useT(), C = useCadre(typeof e === 'string' ? e : ''), u = t - t0, k = t0 > -0.6 ? ressort(t, t0, 190, 11) : 1; if (u < 0) return null;
	const bat = effet === 'pulse' ? 1 + 0.07 * Math.max(0, Math.sin(t * 8)) : 1, rot = effet === 'tourne' ? Math.sin(t * 1.4) * 14 : 1.6 * Math.sin(t * 1.1 + x), T = taille * 1.12, cy = posee ? SOL - (C.y + C.h - 0.5) * T : y + 7 * Math.sin(t * 1.5 + x), h = SOL - (cy + T / 2), s = (0.3 + 0.7 * k) * bat;
	return (
		<DessinQuotidien>
			<Ombre x={x + 12} y={SOL - 2} rx={T * (posee ? 0.4 : 0.34) * k * Math.max(0.35, 1 - Math.max(0, h) / 1500)} ry={posee ? 20 : 13} f={posee ? 0.42 : 0.26 * Math.max(0.3, 1 - Math.max(0, h) / 900)} />
			<g transform={`translate(${n1(x)} ${n1(cy + (posee ? T * 0.4 : 0))}) scale(${s.toFixed(3)}) translate(0 ${posee ? n1(-T * 0.4) : 0}) rotate(${n1(rot + (1 - k) * -30)})`}><Chose e={e} x={0} y={0} taille={T} /></g>
			{effet === 'eclairs' && [0, 1, 2, 3].map((i) => { const v = (t * 1.6 + i / 4) % 1, q = Math.sin(Math.PI * borne(v * 1.3)), a = i * 1.57 + 0.7; return q > 0.05 && <g key={i} transform={`translate(${n1(x + Math.cos(a) * T * 0.62)} ${n1(cy + Math.sin(a) * T * 0.58)}) rotate(${i * 40 - 50}) scale(${n1(q * 10) === '0.0' ? 0.01 : (q * T / 280).toFixed(3)})`}><path d="M 8 -52 L -30 8 L -6 8 L -16 52 L 30 -14 L 6 -14 L 22 -52 Z" fill="#ffcf3a" /></g>; })}
			{effet === 'zzz' && [0, 1, 2].map((i) => { const v = (t * 0.42 + i / 3) % 1, q = borne(v * 5) * borne((1 - v) * 4); return q > 0.05 && <g key={i} transform={`translate(${n1(x + T * 0.4 + 90 * v)} ${n1(cy - T * 0.3 - 190 * v)}) scale(${((0.7 + 0.9 * v) * q).toFixed(3)})`}><path d="M -20 -22 H 20 L -20 22 H 20" fill="none" stroke="#ffffff" strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" /></g>; })}
		</DessinQuotidien>
	);
};

/** le meuble qui porte des casiers ou des plaques, posé sur la table */
const Meuble: React.FC<{x: number; y: number; l: number; h: number; couleur: string}> = ({x, y, l, h, couleur}) => {
	const bas = y + h, pied = bas < SOL - 6;
	return <>
		<Ombre x={x + l / 2 + 12} y={Math.max(SOL, bas) + 2} rx={l * 0.52} ry={20} f={0.46} />
		<g data-bloc="30">{pied && [0.16, 0.84].map((k) => <path key={k} d={`M ${n1(x + l * k)} ${bas - 20} V ${SOL - 26}`} stroke="#d9a545" strokeWidth={30} strokeLinecap="round" data-argile="verre" />)}{pied && [0.16, 0.84].map((k) => <rect key={k} x={n1(x + l * k - 82)} y={SOL - 34} width={164} height={38} rx={17} fill={melange(couleur, '#000000', 0.2)} />)}<rect x={x} y={y} width={l} height={h} rx={46} fill={couleur} /></g>
	</>;
};

/** des casiers posés sur la table (les causes, les symptômes, les exemples), qui se remplissent au moment où la voix les dit : [temps, émoji ou dessin, texte]. Un casier vide se voit : il reste quelque chose à découvrir. `e` accepte un dessin à toi (SVG centré, carré de -100 à 100). */
export const Tuiles: React.FC<{items: [number, React.ReactNode, string][]; y?: number; colonnes?: 2 | 3}> = ({items, y, colonnes = 2}) => {
	const t = useT(), prete = usePolice(LILITA), {meuble} = useContext(CamQ), rangs = Math.ceil(items.length / colonnes), L = colonnes === 3 ? 290 : 420, gap = colonnes === 3 ? 26 : 34, H = rangs === 1 ? (colonnes === 3 ? 430 : 560) : rangs === 2 ? (colonnes === 3 ? 380 : 400) : 262, larg = colonnes * L + (colonnes - 1) * gap, total = rangs * H + (rangs - 1) * gap, haut = y ?? SOL - 26 - total, x0 = (1080 - larg) / 2;
	return (
		<DessinQuotidien>
			<Meuble x={x0 - 28} y={haut - 28} l={larg + 56} h={total + 56} couleur={meuble} />
			{items.map(([t0, e, texte], i) => {
				const u = t - t0, k = ressort(t, t0, 210, 12), suite = Math.min(...items.map((it) => it[0]).filter((v) => v > t0), 1e9), actif = u >= 0 ? 1 - doux((t - suite) / 0.35) : 0, rang = Math.floor(i / colonnes), dansRang = Math.min(colonnes, items.length - rang * colonnes), x = x0 + (i % colonnes) * (L + gap) + ((colonnes - dansRang) * (L + gap)) / 2, yi = haut + rang * (H + gap), petit = H < 300, c = couper(texte, L - 48, petit ? 40 : 52, 2, prete), bh = c.L.length > 1 ? c.T * 2.04 + 34 : petit ? 66 : 84, T = Math.min(L * 0.82, (H - bh) * 0.92), cy = yi + (H - bh) / 2 + 4, saut = Math.sin(Math.PI * borne((u - 0.1) / 0.42));
				return (
					<g key={i} data-casier={u < 0 ? 'vide' : 'plein'}>
						<rect x={x} y={yi} width={L} height={H} rx={32} fill={CREME} data-argile="creux" />
						{u < 0 && <g stroke="#d3c19a" fill="none" strokeWidth={16} strokeLinecap="round" data-argile="creux"><path d={`M ${n1(x + L / 2 - 34)} ${n1(yi + H / 2 - 32)} c 0 -52 72 -50 70 2 c -2 34 -36 32 -36 62`} /><path d={`M ${n1(x + L / 2)} ${n1(yi + H / 2 + 72)} v 1`} strokeWidth={22} /></g>}
						{u >= 0 && <>
							<Ombre x={x + L / 2 + 10} y={cy + T * 0.44} rx={T * 0.34 * Math.min(1, k)} ry={14} f={0.26} />
							<g transform={`translate(${n1(x + L / 2)} ${n1(cy - 26 * saut)}) scale(${((0.25 + 0.75 * k) * (1 + 0.05 * actif)).toFixed(3)}) rotate(${n1((1 - Math.min(1, k)) * -24 + 4 * actif * Math.sin(t * 4 + i))})`}><Chose e={e} x={0} y={0} taille={T} /></g>
							<g transform={`translate(0 ${n1((1 - pose(u / 0.3)) * 60)})`}><rect x={x + 14} y={yi + H - bh - 6} width={L - 28} height={bh - 8} rx={26} fill={melange('#f0dfb8', ACCENT, 0.35 + 0.65 * cran(actif, 8))} data-bloc="10" /><Mots c={c} x={x + L / 2} y={yi + H - bh / 2 - 10} couleur={ENCRE} haut={0.98} /></g>
						</>}
					</g>);
			})}
		</DessinQuotidien>
	);
};

/** la chaîne des causes (ce qui se passe, dans l'ordre) : une bille part de la première, roule jusqu'à la suivante et la déclenche.
 *  Le cœur du style : c'est là qu'on comprend POURQUOI. 3 ou 4 étapes, chacune en 1 à 3 mots. */
export const Chaine: React.FC<{etapes: [number, React.ReactNode, string][]; y?: number}> = ({etapes, y}) => {
	const t = useT(), prete = usePolice(LILITA), {meuble} = useContext(CamQ), n = etapes.length, F = 62, place = SOL - 30 - (y ?? 486), H = Math.min(n <= 3 ? 212 : 176, (place - (n - 1) * F) / n), total = n * H + (n - 1) * F, haut = y ?? SOL - 30 - total, L = 790;
	const ou = (i: number) => ({x: i % 2 ? 196 : 94, y: haut + i * (H + F)});
	/** la gouttière qui mène d'une plaque à la suivante, par la droite puis par la gauche */
	const voie = (i: number) => { const a = ou(i), b = ou(i + 1), d = i % 2 === 0, xa = d ? a.x + L - 20 : a.x + 20, xb = d ? b.x + L - 70 : b.x + 70, xm = d ? 1002 : 78; return `M ${xa} ${n1(a.y + H * 0.5)} C ${xm} ${n1(a.y + H * 0.5)} ${xm + (d ? 6 : -6)} ${n1(b.y - F * 0.3)} ${xb} ${n1(b.y + 14)}`; };
	return (
		<DessinQuotidien>
			<Meuble x={38} y={haut - 34} l={1004} h={total + 64} couleur={meuble} />
			{etapes.slice(0, -1).map((_, i) => <g key={i} fill="none" strokeLinecap="round"><path d={voie(i)} stroke={melange(meuble, '#ffffff', 0.5)} strokeWidth={42} /><path d={voie(i)} stroke={melange(meuble, '#000000', 0.42)} strokeWidth={24} data-argile="creux" /></g>)}
			{etapes.map(([t0, e, texte], i) => {
				const {x, y: yi} = ou(i), u = t - t0, k = i === 0 && t0 < 0.05 ? 1 : ressort(t, t0, 200, 13), fin = i === n - 1, suite = etapes[i + 1]?.[0] ?? 1e9, actif = u >= 0 ? 1 - doux((t - suite + 0.15) / 0.35) : 0, c = couper(texte, L - H - 70, 64, 2, prete), T = H * 0.84, cx = x + L / 2, cy = yi + H / 2, z = (0.72 + 0.28 * k) * (1 + 0.03 * actif);
				return (
					<g key={i} data-casier={u < 0 ? 'vide' : 'plein'}>
						<rect x={x + 6} y={yi + 6} width={L - 12} height={n1(H - 12)} rx={36} fill={melange(meuble, '#000000', 0.3)} data-argile="creux" />
						{u >= 0 && <g transform={`translate(${cx} ${n1(cy)}) scale(${z.toFixed(4)}) translate(${-cx} ${n1(-cy)})`}>
							<g data-bloc="20"><rect x={x} y={n1(yi)} width={L} height={n1(H)} rx={38} fill={fin ? ACCENT : CREME} /></g>
							<g transform={`translate(${n1(x + H * 0.6)} ${n1(cy)}) scale(${(1 + 0.16 * Math.sin(Math.PI * borne((u - 0.1) / 0.45))).toFixed(3)}) rotate(${n1(5 * actif * Math.sin(t * 5))})`}><Chose e={e} x={0} y={0} taille={T} /></g>
							<Mots c={{...c, T: Math.min(c.T, (H - 26) / (c.L.length * 1.04))}} x={x + H * 1.16 + 6} y={cy} couleur={fin ? SUR_ACCENT : ENCRE} gauche />
						</g>}
					</g>);
			})}
			{etapes.slice(1).map(([t0], i) => { const u = (t - t0 + 0.55) / 0.55, w = ((t - t0) % 1.7) / 0.9, suivante = etapes[i + 2]?.[0] ?? 1e9, q = u < 1 ? u : t < suivante - 0.5 ? w : 2; if (u <= 0 || q >= 1) return null; const [bx, by] = pointSur(voie(i), q < 1 ? q * q * 0.5 + q * 0.5 : 1); return <g key={i} transform={`translate(${n1(bx)} ${n1(by)})`}><circle r={u < 1 ? 21 : 15} fill={u < 1 ? ACCENT : '#ffffff'} data-argile="verre" /></g>; })}
		</DessinQuotidien>
	);
};

/** une vraie loupe : elle arrive depuis la chose regardée (`vers`), un fil l'y relie, et montre un détail sous son verre (un émoji `e`, ou ton dessin en `children` : du SVG centré en 0, 0). (`x`, `y`) = le milieu du verre, `r` son rayon */
export const LoupeQuotidien: React.FC<{e?: string; children?: React.ReactNode; x?: number; y?: number; r?: number; t0?: number; vers?: [number, number]; legende?: string; fond?: string}> = ({e, children, x = 700, y = 640, r = 190, t0 = 0, vers, legende, fond = '#fff6e2'}) => {
	const t = useT(), u = t - t0, prete = usePolice(LILITA), cam = useContext(CamQ), D1 = dedans('loupe', 740, 740, 1), taille = (2 * r * 740) / D1.l, ech = taille / 740, D = dedans('loupe', taille, taille, ech), k = t0 > -0.6 ? ressort(t, t0, 150, 14) : 1; if (u < 0) return null;
	const v = vers && vu(cam, vers[0], vers[1]), px = v ? v[0] + (x - v[0]) * k : x, py = (v ? v[1] + (y - v[1]) * k : y) + 6 * Math.sin(t * 1.6), s = 0.2 + 0.8 * k, d = v ? Math.hypot(px - v[0], py - v[1]) : 0, c = legende ? couper(legende, 560, 54, 2, prete) : null, lh = c ? c.L.length * c.T * 1.04 + 34 : 0, lx = c ? Math.max(c.w / 2 + 74, Math.min(1000 - c.w / 2, x)) : x, zoom = 1 + 0.2 * pose((u - 0.3) / 1.6);
	return (
		<>
			{v && d > r * s + 30 && <DessinQuotidien fixe><g fill="none" strokeLinecap="round"><path d={`M ${n1(v[0] + ((px - v[0]) * 34) / d)} ${n1(v[1] + ((py - v[1]) * 34) / d)} L ${n1(px - ((px - v[0]) * r * s) / d)} ${n1(py - ((py - v[1]) * r * s) / d)}`} stroke={ACCENT} strokeWidth={13} data-argile="cordon" /><circle cx={n1(v[0])} cy={n1(v[1])} r={34} stroke={ACCENT} strokeWidth={13} /></g></DessinQuotidien>}
			<div data-loupe="1" style={{position: 'absolute', left: px - D.x - D.l / 2, top: py - D.y - D.h / 2, width: taille, height: taille, transform: `scale(${s.toFixed(4)}) rotate(${(2.4 * Math.sin(t * 1.2)).toFixed(2)}deg)`, transformOrigin: `${D.x + D.l / 2}px ${D.y + D.h / 2}px`}}>
				<div style={{position: 'absolute', left: D.x - 4, top: D.y - 4, width: D.l + 8, height: D.h + 8, borderRadius: '50%', overflow: 'hidden', background: fond}}>
					<Argile viewBox={`${-r} ${-r} ${2 * r} ${2 * r}`} largeur={D.l + 8} hauteur={D.h + 8}><g transform={`scale(${zoom.toFixed(3)})`}>{children || <ObjetDessin e={e || '🔍'} x={0} y={0} taille={r * 1.35} />}</g></Argile>
				</div>
				<Piece nom="loupe" l={taille} h={taille} teintes={['#2a2c34', '#e2b25a']} e={ech} style={{position: 'absolute', left: 0, top: 0}} />
			</div>
			{c && <DessinQuotidien fixe><g transform={`translate(0 ${n1((1 - pose((u - 0.25) / 0.35)) * 60)}) `} opacity={u > 0.25 ? 1 : 0}><rect x={n1(lx - c.w / 2 - 34)} y={y + r + 40} width={n1(c.w + 68)} height={n1(lh)} rx={26} fill={CREME} data-bloc="16" /><Mots c={c} x={lx} y={y + r + 40 + lh / 2} couleur={ENCRE} /></g></DessinQuotidien>}
		</>
	);
};

/** le gros tampon rond : une coche (« c'est normal », « vrai ») ou une croix (« faux ») ; il s'abat, s'écrase et se redresse */
export const Coche: React.FC<{ok?: boolean; t0?: number; x?: number; y?: number; taille?: number}> = ({ok = true, t0 = 0, x = 540, y = 600, taille = 220}) => {
	const t = useT(), u = t - t0, k = pose(u / 0.16), e = Math.sin(Math.PI * borne((u - 0.12) / 0.26)), c = ok ? '#22b88c' : '#ef4f4f'; if (u < 0) return null;
	return (
		<DessinQuotidien>
			<g transform={`translate(${x} ${y}) rotate(${n1(-8 + (1 - k) * 30)}) scale(${((taille / 220) * (2.3 - 1.3 * k) * (1 + 0.1 * e)).toFixed(3)} ${((taille / 220) * (2.3 - 1.3 * k) * (1 - 0.1 * e)).toFixed(3)})`}>
				<g data-bloc="24"><circle r={104} fill={c} /></g><circle r={82} fill="none" stroke={melange(c, '#000000', 0.3)} strokeWidth={7} data-argile="creux" />
				<path d={ok ? 'M -44 4 L -12 38 L 48 -30' : 'M -36 -36 L 36 36 M 36 -36 L -36 36'} fill="none" stroke="#ffffff" strokeWidth={29} strokeLinecap="round" strokeLinejoin="round" />
			</g>
		</DessinQuotidien>
	);
};

/** la fin : le visage qui se pose la question au spectateur, des bulles qui montent, et l'appel à répondre en commentaire (jamais « abonne-toi », sauf
 *  dans une série) */
export const FinQuotidien: React.FC<{question?: string; sous?: string; tete?: React.ComponentProps<typeof Tete>; /** ce qui passe devant le visage (l'eau du bain, le bureau) */ devant?: React.ReactNode}> = ({question = 'Ça t’arrive aussi ?', sous = 'Dis-le en commentaire', tete, devant}) => {
	const t = useT(), prete = usePolice(LILITA), c = couper(sous, 640, 60, 1, prete), k = ressort(t, 0.15, 190, 12), l = c.w + 250, y = 1204;
	return (
		<>
			<DessinQuotidien>{[0, 1, 2, 3].map((i) => { const u = ((t + 0.5 + i * 0.85) % 3.4) / 3.4, cote = i % 2 ? 1 : -1, q = borne(u * 5) * borne((1 - u) * 5); return q > 0.04 && <g key={i} transform={`translate(${540 + cote * (i > 1 ? 412 : 350)} ${n1(1090 - 560 * u)}) rotate(${n1(cote * 7 + 4 * Math.sin(t * 2 + i))}) scale(${((0.75 + 0.3 * u) * q).toFixed(3)})`}><g data-bloc="14"><path d="M -76 -52 H 76 C 98 -52 108 -40 108 -22 V 22 C 108 40 98 52 76 52 H 12 L -22 88 L -20 52 H -76 C -98 52 -108 40 -108 22 V -22 C -108 -40 -98 -52 -76 -52 Z" fill={i % 3 ? CREME : ACCENT} transform={cote > 0 ? undefined : 'scale(-1 1)'} />{[-42, 0, 42].map((a, j) => <circle key={a} cx={a} cy={n1(-9 * Math.max(0, Math.sin(t * 6 - j * 0.7)))} r={13} fill={ENCRE} data-argile="plat" />)}</g></g>; })}</DessinQuotidien>
			<Tete y={840} s={1.06} humeur="surpris" effet="question" {...tete} />{devant}
			<Rubrique texte={question} ton="alerte" t0={-0.2} taille={52} />
			<DessinQuotidien><g transform={`translate(540 ${y + 66}) scale(${((0.6 + 0.4 * k) * (1 + 0.02 * Math.max(0, Math.sin(t * 5)))).toFixed(4)}) translate(-540 ${-y - 66})`}><Ombre x={552} y={y + 134} rx={l * 0.5} ry={16} f={0.42} /><g data-bloc="20"><rect x={n1(540 - l / 2)} y={y} width={n1(l)} height={132} rx={62} fill={CREME} /></g><ObjetDessin e="💬" x={540 - l / 2 + 92} y={y + 64} taille={132} /><Mots c={c} x={540 - l / 2 + 178} y={y + 66} couleur={ENCRE} gauche /></g></DessinQuotidien>
		</>
	);
};
