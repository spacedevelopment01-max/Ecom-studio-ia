// La mini-série (style `miniserie`) : une histoire en épisodes d'environ une minute, des personnages qui reviennent (même
// dessin, même voix d'un épisode à l'autre), et chaque épisode coupe net sur un suspense (« À suivre… Épisode 2 »).
// Fiction assumée, personnages inventés : chacun vient de la bible de la série (rangée par Clap) ; le présentateur
// du client n'y entre jamais.
// 3.34 : tournée comme une série de marionnettes. Les personnages, la maison, les portes et les meubles sont modelés en volume (argile.js), dans la matière
// de la chaîne ; la nuit, tout prend la lumière de la lune ; la caméra est à hauteur des yeux et le lieu se floute derrière un gros plan.
// Les temps donnés aux composants sont ceux du plan (0 = début du plan), sauf les `repliques` de `episode()` (temps de la vidéo).
// Zones (1080 × 1920) : générique et heure 250-430, image 0-1920, sous-titres 1350-1510 (laisse cette bande libre de texte).
import React, {createContext, useContext} from 'react';
import {AbsoluteFill, Freeze, useCurrentFrame, Easing} from 'remotion';
import {dessinerPersonnage, anglesPose, estGeste, etatGeste, ignores, GesteQuotidien} from '../personnage/dessin';
import {BRICOLAGE, CALADEA, FPS_A, useTA, useTempsVideo, usePolicesA, val, Anime, etat, Suite, ressortA, entreA, boucheA, hasard, insec, MOTS_A, Mot, COUVERTURE_A, BAS_ST, tailleLigne} from './trait';
import {grouperMots} from '../groupes';
import {enRoute, pousse} from '../mouvement';
import {borne, corps, useArrivee, useTempsFilm} from '../vie';
import {POLICE_TITRE} from '../identite';
import {Argile, EnMatiere, ObjetDessin, type Matiere} from '../pate';
import {CamCtx, Couche} from '../scene';
import {Bloc, DECORS_PATE, DecorPate, SallePate, tonDedans, type HeurePate, type NomDecorPate} from '../decors-pate';
import {PiecePate as P} from '../pieces-pate';
import {largeurDe, melange, usePolice} from '../relief';
import {signaler} from '../absents';

export type PoseMs = 'repos' | 'parle' | 'montre' | 'explique' | 'bras_ouverts' | 'index' | 'pouce' | 'reflechit' | 'haussement' | GesteQuotidien;
export type ExpressionMs = 'neutre' | 'sourire' | 'content' | 'etonne' | 'rire' | 'serieux' | 'malicieux' | 'inquiet';
export type DecorMs = 'maison' | 'couloir' | 'cuisine' | 'chambre' | 'salon' | 'cave' | 'rue' | 'noir' | NomDecorPate;
export type LumiereMs = 'jour' | 'matin' | 'soir' | 'nuit' | 'lampe';
export type CadreMs = 'pied' | 'genoux' | 'buste' | 'gros' | 'visage';

/** un personnage de la série, tel qu'il est rangé dans la bible : son nom affiché, sa couleur (étiquette des sous-titres), son dessin */
export type Fiche = {nom: string; couleur: string; config: Record<string, string>; voix?: string};
/** [début de la réplique (temps de la vidéo, d'après phrases.txt), qui la dit : une clé de `acteurs`, ou 'narration'] */
export type Replique = [number, string];
/** les couleurs d'un lieu : ses murs, puis ses meubles (ou sa porte) */
export type CouleursMs = [string?, string?];

// ---------- l'épisode : la distribution et qui parle quand (appelé une fois, en haut de plans.tsx) ----------
type Episode = {serie: string; numero: number; acteurs: Record<string, Fiche>; repliques: Replique[]; couleurs?: Record<string, CouleursMs>; matiere?: Matiere};
let EP: Episode = {acteurs: {}, repliques: [], serie: '', numero: 1};
/** déclare la série, le numéro de l'épisode, les personnages (de la bible) et le début de chaque réplique ; `couleurs` = celles des lieux de la série
 *  ({cuisine: ['#e9d9b8', '#3f8a8a']}), `matiere` = de quoi elle est faite (sans elle, la matière de la chaîne) : les mêmes à chaque épisode */
export const episode = (e: Episode) => {
	EP = {...e, repliques: [...e.repliques].sort((a, b) => a[0] - b[0])};
	for (const [cle, a] of Object.entries(e.acteurs)) for (const [quoi, demande, mis] of ignores(a.config)) signaler(`personnage « ${a.nom || cle} », ${quoi}`, demande, mis);
};
/** qui parle au temps tv (temps de la vidéo) : la dernière réplique commencée */
export const quiParle = (tv: number): string | null => {
	let q: string | null = null;
	for (const [s, k] of EP.repliques) { if (tv >= s - 0.06) q = k; else break; }
	return q;
};

// Freeze (la coupe nette) remet le temps à zéro pour ce qu'il fige : la scène figée lit le vrai temps de la vidéo ici
const FigeCtx = createContext<number | null>(null);
const useTv = () => { const fige = useContext(FigeCtx), tv = useTempsVideo(); return fige ?? tv; };

// ---------- la lumière ----------
const LumCtx = createContext<LumiereMs>('jour');
/** l'heure du lieu, sa lumière (`lieu`) et celle des personnages (`eux`, un peu plus claire : on lit toujours leur visage) */
const JOURNEE: Record<LumiereMs, {h: HeurePate; lieu?: string; eux?: string}> = {
	jour: {h: 'jour'}, matin: {h: 'jour', lieu: '#ffe9c6', eux: '#fff3dd'}, soir: {h: 'soir', lieu: tonDedans('soir'), eux: '#ffe6cd'},
	nuit: {h: 'nuit', lieu: tonDedans('nuit'), eux: '#d6d8f6'}, lampe: {h: 'soir', lieu: tonDedans('soir'), eux: '#fff0d4'},
};
const nombre = (x: number) => x.toFixed(1), L = (c: string, k: number) => melange(c, '#fff4dc', k), F = (c: string, k: number) => melange(c, '#1c1030', k);

// ---------- la caméra : partagée par le lieu, les personnages et tes dessins ----------
type Cam = {k: number; x: number; y: number};
const CamSerie = createContext<Cam | null>(null);
const enSvg = (m: Cam) => `translate(${m.x.toFixed(2)} ${m.y.toFixed(2)}) scale(${m.k.toFixed(5)})`;

// ---------- ce qui sert à l'histoire ----------
/** une porte (avec une plaque `texte`) : elle tremble (`tremble` : 0 à 1, coups frappés de l'autre côté), s'ouvre vers nous (`ouverte` : 0 à 1) sur un escalier qui
 *  descend, et une clé tourne dans sa serrure (`cle` = nombre de tours). `balance` : la plaque qui se balance (en degrés) */
export const Porte: React.FC<{x: number; y: number; w?: number; h?: number; texte?: string; tremble?: number; couleur?: string; t?: number; ouverte?: number; cle?: number; balance?: number}> = ({x, y, w = 360, h = 820, texte, tremble = 0, couleur = '#a5452f', t = 0, ouverte = 0, cle, balance = 0}) => {
	const dx = tremble ? Math.sin(t * 90) * 7 * tremble : 0, o = borne(ouverte), c = 1 - o * 0.75, p = 44 * o, LAITON = '#e2ad45';
	// le battant ouvert vers nous : plus étroit, et son bord libre un peu plus grand que la porte
	const pt = (u: number, v: number) => `${nombre(x + w * c * u)} ${nombre(y + h * v + (v - 0.46) * 2 * p * u)}`, pan = (a: number, b: number, d: number, e: number) => `M${pt(a, b)}L${pt(d, b)}L${pt(d, e)}L${pt(a, e)}Z`;
	const sx = x + w * c * (1 - 46 / w), sy = y + h * 0.52, bordure = {strokeLinejoin: 'round' as const, strokeWidth: 14};
	return <g>
		<g data-bloc="16"><rect x={x - 54} y={y - 56} width={w + 108} height={h + 56} rx={12} fill="#f3e4c8" /><rect x={x - 78} y={y - 92} width={w + 156} height={50} rx={16} fill="#fff0d6" /></g>
		<rect x={x} y={y} width={w} height={h} fill="#1d1626" data-argile="fin" />
		{o > 0.04 && <g>{[0, 1, 2, 3].map((i) => <rect key={'m' + i} x={x + w - 128 + (i % 2) * 26} y={y + 70 + i * 128} width={120 - (i % 2) * 26} height={112} rx={18} fill={melange('#5d5266', '#1d1626', 0.16 + i * 0.2)} />)}
			{[3, 2, 1, 0].map((i) => <rect key={'e' + i} x={x + 6 + i * 13} y={y + h - 54 - i * 46} width={w - 12 - i * 26} height={i ? 40 : 54} rx={9} fill={melange('#a08a7c', '#1d1626', i * 0.27)} />)}</g>}
		<g transform={`translate(${dx.toFixed(1)} 0)`}>
			<g data-bloc="22">
				<path d={pan(0, 0, 1, 1)} fill={couleur} stroke={couleur} {...bordure} strokeWidth={8} />
				{o > 0.04 && <path d={`M${pt(1, 0)}l${nombre(26 * o)} 8V${nombre(y + h + 1.08 * p - 8)}L${pt(1, 1)}Z`} fill={F(couleur, 0.34)} stroke={F(couleur, 0.34)} {...bordure} strokeWidth={6} />}
				{([[0.11, 0.05, 0.46, 0.43], [0.54, 0.05, 0.89, 0.43], [0.11, 0.58, 0.46, 0.94], [0.54, 0.58, 0.89, 0.94]] as [number, number, number, number][]).map((q, i) => <path key={i} d={pan(...q)} fill={L(couleur, 0.13)} stroke={L(couleur, 0.13)} {...bordure} />)}
				<rect x={sx - 31} y={sy - 44} width={62} height={150} rx={24} fill={LAITON} /><circle cx={sx} cy={sy} r={31} fill={L(LAITON, 0.24)} /><path d={`M${nombre(sx)} ${nombre(sy + 54)}V${nombre(sy + 80)}`} stroke="#2a1c22" strokeWidth={15} strokeLinecap="round" data-argile="plat" />
			</g>
			{cle !== undefined && o < 0.5 && <g data-bloc="16" transform={`rotate(${(cle * 360).toFixed(1)} ${nombre(sx)} ${nombre(sy + 60)})`}><path d={`M${nombre(sx)} ${nombre(sy + 60)}V${nombre(sy + 116)}`} stroke="#f3cf73" strokeWidth={22} strokeLinecap="round" /><circle cx={sx} cy={sy + 146} r={34} fill="none" stroke="#f3cf73" strokeWidth={20} /></g>}
			{texte && <g data-bloc="16" transform={`rotate(${(-3 + balance).toFixed(2)} ${nombre(x + w * c * 0.5)} ${nombre(y + 74)})`}><path d={`M${nombre(x + w * c * 0.5 - 84 * c)} ${nombre(y + 104)}L${nombre(x + w * c * 0.5)} ${nombre(y + 74)}L${nombre(x + w * c * 0.5 + 84 * c)} ${nombre(y + 104)}`} stroke="#8b97a4" strokeWidth={8} fill="none" strokeLinejoin="round" /><circle cx={x + w * c * 0.5} cy={y + 72} r={11} fill={LAITON} />
				<g transform={`translate(${nombre(x + w * c * 0.5)} 0) scale(${c.toFixed(3)} 1)`}><rect x={-128} y={y + 100} width={256} height={96} rx={18} fill="#fff3dc" /><text x={0} y={y + 168} textAnchor="middle" fontFamily={BRICOLAGE} fontWeight={800} fontSize={Math.min(60, 1150 / Math.max(4, texte.length) / 4.6 * 1.05)} fill="#3a2433" letterSpacing={3}>{texte}</text></g></g>}
		</g>
	</g>;
};
/** un plateau de petit-déjeuner (bol, tasse, croissant), pour poser sur un meuble */
export const Plateau: React.FC<{x: number; y: number; s?: number}> = ({x, y, s = 1}) => (
	<g transform={`translate(${x} ${y}) scale(${s})`} data-bloc="18">
		<rect x={-166} y={-6} width={332} height={34} rx={16} fill="#3f7a8a" /><rect x={-190} y={-22} width={40} height={36} rx={14} fill="#2f6272" /><rect x={150} y={-22} width={40} height={36} rx={14} fill="#2f6272" />
		<path d="M-122 -84H2Q-2 -8 -60 -8T-122 -84Z" fill="#fff6e6" /><ellipse cx={-60} cy={-84} rx={62} ry={13} fill="#e9c79a" data-argile="fin" /><path d="M-114 -52Q-60 -40 -6 -52" stroke="#4f8fc8" strokeWidth={11} fill="none" strokeLinecap="round" />
		<path d="M92 -62q40 2 34 28t-40 22" fill="none" stroke="#d9402f" strokeWidth={15} strokeLinecap="round" /><rect x={26} y={-80} width={74} height={72} rx={16} fill="#d9402f" /><ellipse cx={63} cy={-80} rx={36} ry={9} fill="#5a2f22" data-argile="fin" />
		<ObjetDessin e="🥐" x={-4} y={-40} taille={78} r={-8} />
	</g>
);
/** la table de la cuisine, devant nous : les plateaux y sont posés, et sa nappe cache les jambes de ceux qui sont derrière */
const TableMs: React.FC<{n: number; c?: string}> = ({n, c = '#d9573b'}) => <>
	<g data-bloc="26"><path d="M-260 1196H1340L1480 1330H-400Z" fill={L(c, 0.12)} stroke={L(c, 0.12)} strokeWidth={24} strokeLinejoin="round" /><path d={`M-420 1318H1500V2300H-420Z`} fill={c} />{Array.from({length: 13}, (_, i) => <path key={i} d={`M${-400 + i * 150} 1340V2300`} stroke={L(c, 0.3)} strokeWidth={70} opacity={0.5} data-argile="plat" />)}{[1450, 1600, 1750, 1900, 2050].map((y) => <path key={y} d={`M-420 ${y}H1500`} stroke={L(c, 0.3)} strokeWidth={70} opacity={0.5} data-argile="plat" />)}<rect x={-420} y={1310} width={1920} height={40} rx={18} fill="#fff3dc" /></g>
	{Array.from({length: n}, (_, i) => <Plateau key={i} x={n === 1 ? 330 : 250 + i * 330} y={1240} s={1.02} />)}
</>;

// ---------- les lieux ----------
type LieuProps = {t: number; h: HeurePate; lumiere: LumiereMs; c?: string; c2?: string; porte?: string; tremble: number; balance: number; ouverte: number; cle?: number};
/** la lumière d'une fenêtre qu'on ne voit pas, posée sur le mur : quatre carreaux, bords nets */
const Carreaux: React.FC<{x: number; y: number; s?: number; c: string; o: number}> = ({x, y, s = 1, c, o}) => <g transform={`translate(${x} ${y}) scale(${s})`} opacity={o} data-ton="rien">{[0, 1, 2, 3].map((i) => <path key={i} d="M0 0L128 -26V168L0 200Z" transform={`translate(${(i % 2) * 146} ${(i % 2) * -30 + (i > 1 ? 222 : 0)})`} fill={c} data-argile="plat" />)}</g>;
const Couloir: React.FC<LieuProps> = ({t, h, lumiere, c = '#4f7f78', c2 = '#a5452f', porte, tremble, balance, ouverte, cle}) => <Couche d={0.92}>
	<g transform="translate(540 1600) scale(1.3) translate(-540 -1180)"><SallePate heure={h} mur={c} motif="rayures" sol="#b9c6ce" lambris={F(melange(c2, '#3d4a57', 0.62), 0.1)} plinthe="#e8d2ab"><P nom="cadre" x={216} y={420} s={1.28} c="#e0a93f" /><P nom="cadre" x={452} y={352} s={0.86} c="#2f3a44" c2="#ffd9b0" /><P nom="cadre" x={456} y={588} s={0.74} c="#fff3df" /></SallePate></g>
	{lumiere === 'nuit' && <Carreaux x={36} y={560} s={1.24} c="#c4d0ff" o={0.3} />}{lumiere === 'matin' && <Carreaux x={36} y={560} s={1.24} c="#fff0b8" o={0.4} />}
	<Bloc><P nom="tapis" x={430} y={1790} s={1.5} c={c2} /><P nom="commode" x={150} y={1668} s={0.84} /></Bloc><P nom="lampe" x={96} y={1344} s={0.86} etat={lumiere === 'soir' ? 'allume' : 'eteint'} /><P nom="plante" x={236} y={1350} s={0.42} t={t} />
	<Porte x={600} y={760} w={360} h={840} texte={porte} tremble={tremble} balance={balance} t={t} ouverte={ouverte} cle={cle} couleur={c2} />
</Couche>;
/** la maison de la série, vue de dehors ; la nuit, le soupirail de la cave est allumé et vacille */
const Dehors: React.FC<LieuProps> = ({t, h, c, c2}) => { const nuit = h === 'nuit' || h === 'soir', feu = ['#ffb13d', '#ffc45c', '#f79a2c', '#ffbb4d'][Math.floor(t * 7.3) % 4]; return <>
	<DecorPate nom="campagne" t={t} heure={h} />
	<Bloc ton={nuit ? tonDedans(h) : undefined}><P nom="maison" x={560} y={1276} s={1.16} etat={nuit ? h : 'jour'} c={c} c2={c2} /><rect x={290} y={1196} width={158} height={76} rx={14} fill="#8f8a94" /></Bloc>
	<g data-ton={nuit ? 'rien' : undefined}><rect x={306} y={1210} width={126} height={50} rx={6} fill={nuit ? feu : '#3a3348'} data-argile="fin" /></g>
	<g data-bloc="10" data-ton={nuit ? tonDedans(h) : undefined}>{[338, 369, 400].map((x) => <path key={x} d={`M${x} 1204V1266`} stroke="#3a3348" strokeWidth={11} strokeLinecap="round" />)}</g>
</>; };
const LieuMs: React.FC<LieuProps & {decor: DecorMs}> = ({decor, ...p}) => { if (decor !== 'maison' && decor !== 'couloir' && !DECORS_PATE[decor]) signaler('Scene', decor, 'couloir'); return decor === 'maison' ? <Dehors {...p} /> : decor !== 'couloir' && DECORS_PATE[decor] ? <DecorPate nom={decor as NomDecorPate} t={p.t} heure={p.h} c={p.c} c2={p.c2} /> : <Couloir {...p} />; };

/** la lampe torche : tout est noir, sauf son rond de lumière et l'anneau plus sombre qui l'entoure, aux bords nets comme découpés */
const Torche: React.FC<{x: number; y: number}> = ({x, y}) => <div style={{position: 'absolute', left: -860, top: -1340, width: 2800, height: 4600, willChange: 'transform', transform: `translate(${Math.round(x - 540)}px, ${Math.round(y - 960)}px)`, background: 'radial-gradient(circle at 1400px 2300px, rgba(6,7,22,0) 540px, rgba(6,7,22,.58) 543px, rgba(6,7,22,.58) 640px, rgba(6,7,22,.95) 643px)'}} />;

// ---------- les personnages ----------
const lisse = (f: (t: number) => number, t: number) => (f(t) + f(t - 1 / 30) * 0.6 + f(t - 2 / 30) * 0.3) / 1.9;
/** pour chaque cadre : la largeur du dessin, son haut, la hauteur des yeux à l'écran, la taille du lieu derrière, le grossissement du couloir et son flou */
const CADRES: Record<CadreMs, {w: number; y: number; yeux: number; lieu: number; fond: number; flou: number}> = {
	pied: {w: 640, y: 630, yeux: 897, lieu: 1.3, fond: 1, flou: 0}, genoux: {w: 980, y: 330, yeux: 738, lieu: 1.45, fond: 1, flou: 0}, buste: {w: 1400, y: 180, yeux: 763, lieu: 1.6, fond: 1.1, flou: 3},
	gros: {w: 1900, y: -90, yeux: 702, lieu: 1.8, fond: 1.22, flou: 6}, visage: {w: 2700, y: -600, yeux: 525, lieu: 2, fond: 1.35, flou: 9},
};
type ActeurProps = {qui: string; cadre?: CadreMs; x?: number; decale?: number; pose?: Suite<PoseMs>; expression?: Suite<ExpressionMs>; regard?: Anime; regardY?: number; entre?: 'gauche' | 'droite'; muet?: boolean; ombre?: number};
/** un personnage dans le plan : `cadre` = en pied, aux genoux, en buste, en gros plan, le visage seul ; `x` = son milieu à l'écran ; il parle tout seul
 *  quand c'est sa réplique (sauf `muet`) ; `entre` = il arrive par ce côté ; `ombre` = 0 à 1, resté dans le noir */
export const Acteur: React.FC<ActeurProps> = ({qui, cadre = 'buste', x = 540, decale = 0, pose = 'repos', expression = 'neutre', regard = 0, regardY = 0, entre, muet, ombre = 0}) => {
	const t = useTA(), tv = useTv(), cam = useContext(CamSerie), jour = JOURNEE[useContext(LumCtx)].eux;
	const f = EP.acteurs[qui];
	if (!f) return null;
	const [p1, p0, d] = etat<PoseMs>(pose, t, 'repos');
	const k = entreA(t, d, d + 0.38, 0, 1, Easing.inOut(Easing.cubic));
	const rg = val(regard, t, 0, 0.3), cote = rg >= 0 ? 1 : -1;
	// une pose de parole ou un geste du quotidien (cuisiner, lire, conduire…) : les bras passent de l'un à l'autre en douceur
	const brasDe = (p: string) => estGeste(p) ? etatGeste(f.config, p, tv + qui.length).bras : anglesPose(p, cote, tv);
	const a0 = brasDe(p0), a1 = brasDe(p1);
	const geste = estGeste(p1) ? p1 : estGeste(p0) ? p0 : undefined, gesteK = estGeste(p1) ? (estGeste(p0) ? 1 : k) : 1 - k;
	const mix = (u: any[], v: any[]) => [u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k, k < 0.5 ? u[2] : v[2]];
	const [ex, , de] = etat<ExpressionMs>(expression, t, 'neutre');
	const sienne = !muet && quiParle(tv) === qui;
	const bouche = sienne ? Math.min(1, lisse(boucheA, tv) * 0.95) : 0;
	const per = 2.9 + hasard(Math.floor(tv / 4.1) + qui.length) * 1.9, ph = (tv + qui.length * 0.7) % per;
	const yeux = tv < 0.6 ? 1 : ph < 0.07 ? 0.25 : ph < 0.14 ? 0.05 : ph < 0.2 ? 0.45 : 1;
	// une vraie marionnette : douze bouches et quelques regards, modelés une fois, qu'on échange d'une image à l'autre
	const svg = dessinerPersonnage(f.config, {bouche: Math.round(bouche * 12) / 12, yeux, expression: ex, regard: Math.round(rg * 12) / 12, regardY, cote, t: tv + qui.length, bras: {gauche: mix(a0.gauche, a1.gauche), droit: mix(a0.droit, a1.droit)}, id: 'ms' + qui, geste, gesteK});
	const C = CADRES[cadre], s = C.w / 600, h = 1000 * s, bx = x + (entre ? (1 - entreA(t, 0, 0.55, 0, 1, Easing.out(Easing.cubic))) * (entre === 'gauche' ? -900 : 900) : 0), by = C.y + decale;
	// la caméra est dans le dessin : la toile garde la taille de l'écran, elle s'affiche bien plus vite qu'une toile agrandie
	const c = cam || {k: 1, x: 0, y: 0}, M = new DOMMatrix().translate(c.x, c.y).scale(c.k).translate(bx, by + 0.8 * h).multiply(new DOMMatrix(corps(tv, bouche, de > 0.05 ? t - de : 9, qui.length))).translate(-C.w / 2, -0.8 * h).scale(s);
	const ton = ombre ? melange(jour || '#ffffff', '#120c22', ombre * 0.6) : jour;
	return <Argile viewBox="0 0 1080 1920" largeur={1080} hauteur={1920} fixe html={`<g${ton ? ` data-ton="${ton}"` : ''} transform="matrix(${[M.a, M.b, M.c, M.d, M.e, M.f].map((v) => v.toFixed(5)).join(' ')})">${svg}</g>`} />;
};
/** ton propre dessin dans la scène (l'objet de l'histoire, une lettre, un animal…) : modelé comme le reste, dans la même lumière, il suit la caméra.
 *  Mêmes unités que l'écran (1080 × 1920) ; écrit avant un <Acteur>, il est derrière lui, après, il est devant */
export const Dessin: React.FC<{children: React.ReactNode}> = ({children}) => {
	const cam = useContext(CamSerie), ton = JOURNEE[useContext(LumCtx)].eux;
	return <Argile viewBox="0 0 1080 1920" largeur={1080} hauteur={1920} fixe><g data-ton={ton} transform={enSvg(cam || {k: 1, x: 0, y: 0})}>{children}</g></Argile>;
};

// ---------- la scène ----------
/** les enfants d'une scène, à plat (un fragment n'est pas un enfant) */
const aPlat = (n: React.ReactNode): React.ReactNode[] => React.Children.toArray(n).flatMap((e) => React.isValidElement(e) && e.type === React.Fragment ? aPlat((e.props as {children?: React.ReactNode}).children) : [e]);
const est = (e: React.ReactNode, ...T: unknown[]) => React.isValidElement(e) && T.includes(e.type);
/**
 * Un plan de l'épisode : un lieu, sa lumière, la caméra, et dedans les personnages (et l'heure, le générique).
 * `decor` : un des lieux de la série, ou n'importe quel lieu de la réserve ; `couleurs` : [ses murs, ses meubles ou sa porte] ; `lumiere` : l'heure
 * (« lampe » = le rond d'une lampe torche, au point `lampe`) ; `camera` : 1 = large, 1,2 = plus près, ou des clés ; `vise` : le point vers lequel elle
 * avance ; `porte`, `tremble`, `ouverte`, `cle` : la porte du couloir ; `plateaux` : la table devant nous ; `flou` : 0 à 13, le lieu derrière.
 */
export const Scene: React.FC<{decor: DecorMs; lumiere?: LumiereMs; lampe?: [number, number]; camera?: Anime; vise?: [number, number]; bouge?: number; couleurs?: CouleursMs; matiere?: Matiere; porte?: string; tremble?: Anime; ouverte?: Anime; cle?: Anime; plateaux?: number; flou?: number; sousTitres?: boolean; children?: React.ReactNode}> = ({decor, lumiere = 'jour', lampe = [540, 900], camera, vise = [540, 960], bouge = 0.4, couleurs, matiere, porte, tremble, ouverte, cle, plateaux = 0, flou = 0, sousTitres = true, children}) => {
	usePolicesA();
	const t = useTA(), im = useCurrentFrame(), nf = Math.round(useTempsFilm() * 30), arr = useArrivee(0.45), J = JOURNEE[lumiere], tr = val(tremble, t, 0, 0.05);
	const L0 = aPlat(children), eux = L0.filter((e) => est(e, Acteur)).map((e) => (e as React.ReactElement<ActeurProps>).props), grand = eux.reduce<ActeurProps | null>((a, b) => !a || CADRES[b.cadre || 'buste'].w > CADRES[a.cadre || 'buste'].w ? b : a, null), C = CADRES[(grand && grand.cadre) || (grand ? 'buste' : 'pied')];
	// la caméra se pose, puis avance ; tant qu'elle glisse doucement, le lieu (plus loin) la suit par pas de quatre images : il n'est pas repeint pour rien
	const vue = (d: number) => { const u = enRoute((im - d) / 30), f = (nf - d) / 30; return {z: val(camera, u, 1, 0.5) * (1 + pousse(u, 0.02, 0.09)) * (1 + 0.055 * (1 - arr.k)), x: Math.sin(f * 0.9) * 9 * bouge + Math.sin(f * 2.3) * 3 * bouge, y: Math.cos(f * 0.7) * 8 * bouge}; };
	const net = vue(0), calme = arr.k >= 1 && im > 3 && Math.abs(val(camera, t, 1, 0.5) - val(camera, t - 0.1, 1, 0.5)) < 0.0004, retard = calme ? nf % 4 : 0, lent = retard ? vue(retard) : net, tl = (nf - retard) / 30;
	const plan = (e: number, p: number, v: {x: number; y: number}): Cam => ({k: e, x: v.x * p + vise[0] * (1 - e), y: v.y * p + vise[1] * (1 - e)}), devant = plan(net.z, 1, net), fond = plan(1 + (lent.z - 1) * 0.8, 0.6, lent);
	// à hauteur des yeux : le lieu se place derrière le personnage ; en gros plan, il est plus proche, flou, et chacun a son côté (champ, contrechamp)
	const chezNous = decor === 'couloir' || decor === 'maison' || (decor !== 'noir' && !DECORS_PATE[decor]), cote = grand && C.flou ? (Object.keys(EP.acteurs).indexOf(grand.qui) % 2 ? 1 : -1) : 0;
	const pose = chezNous ? {k: C.fond, x: 540 * (1 - C.fond) + (decor === 'couloir' ? 60 : 110) * cote, y: 900 * (1 - C.fond)} : {k: C.lieu, x: 540 * (1 - C.lieu) + 170 * cote, y: C.yeux - 880 * C.lieu};
	const voile = Math.min(13, Math.round(Math.max(flou, grand ? C.flou : 0))), xs = ((540 - fond.x) / fond.k - pose.x) / pose.k, ys = ((960 - fond.y) / fond.k - pose.y) / pose.k;
	const [c1, c2] = couleurs || EP.couleurs?.[decor] || [], tl2 = tr ? t : tl, elle = val(ouverte, t, 0, 0.5);
	return (
		<EnMatiere m={matiere || EP.matiere}><LumCtx.Provider value={lumiere}>
			<AbsoluteFill style={{background: '#07070c', overflow: 'hidden'}}>
				{decor !== 'noir' && <Argile viewBox="0 0 1080 1920" largeur={1080} hauteur={1920} fixe fond="#07070c">
					<g data-decor="" transform={`${enSvg(fond)} ${enSvg(pose)}`} data-ton={chezNous || lumiere === 'matin' ? J.lieu : undefined} style={voile ? {filter: `blur(${voile}px)`} : undefined}>
						<CamCtx.Provider value={{z: fond.k, x: 540 - xs, y: 960 - ys}}><LieuMs decor={decor} t={tl2} h={J.h} lumiere={lumiere} c={c1} c2={c2} porte={porte} tremble={tr} balance={secouee(tremble, t)} ouverte={elle} cle={cle === undefined ? undefined : val(cle, t, 0, 0.35)} /></CamCtx.Provider>
					</g>
				</Argile>}
				<CamSerie.Provider value={devant}>
					{L0.filter((e) => !est(e, Generique, Heure, Precedemment)).map((e, i) => est(e, Acteur, Dessin) ? e
						: <CamSerie.Provider key={'autre' + i} value={null}><div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, transformOrigin: '0 0', transform: `translate(${devant.x.toFixed(2)}px, ${devant.y.toFixed(2)}px) scale(${devant.k.toFixed(5)})`}}>{e}</div></CamSerie.Provider>)}
					{plateaux > 0 && <Dessin><TableMs n={plateaux} c={c2} /></Dessin>}
				</CamSerie.Provider>
				{lumiere === 'lampe' && <Torche x={devant.k * lampe[0] + devant.x} y={devant.k * lampe[1] + devant.y} />}
				{L0.filter((e) => est(e, Generique, Heure, Precedemment))}
				{sousTitres && <SousTitresSerie />}
			</AbsoluteFill>
		</LumCtx.Provider></EnMatiere>
	);
};
/** la plaque d'une porte qu'on vient de frapper : elle se balance encore, de moins en moins (en degrés) */
const secouee = (v: Anime | undefined, t: number): number => {
	if (!Array.isArray(v)) return 0;
	let u = 99; for (const [ti, vi] of v) if (vi > 0 && t >= ti) u = t - ti;
	return u > 2.6 ? 0 : 7 * Math.exp(-1.7 * u) * Math.sin(u * 11);
};


// ---------- les sous-titres : la réplique en cours, avec le nom de celui qui parle ----------
// 3.33 : 4 mots au plus, sur une seule ligne (5 mots en faisaient deux, qui descendaient à y = 1700, sous la légende des applications)
const GROUPES_S: Mot[][] = grouperMots(MOTS_A, 'bas', 4);
/** les sous-titres de la série (posés par `Scene`) : groupe de mots en blanc, le mot dit en jaune, et l'étiquette du personnage */
export const SousTitresSerie: React.FC<{bas?: number}> = ({bas = BAS_ST}) => {
	const tv = useTempsVideo();
	if (useContext(FigeCtx) !== null) return null;   // rien ne s'écrit sur l'image figée
	if (COUVERTURE_A) return null;   // la couverture se fait sans sous-titres
	const i = GROUPES_S.findIndex((g, k) => tv >= g[0].s - 0.05 && tv < (GROUPES_S[k + 1] ? Math.min(GROUPES_S[k + 1][0].s - 0.05, g[g.length - 1].e + 0.6) : g[g.length - 1].e + 0.6));
	if (i < 0) return null;
	const g = GROUPES_S[i], qui = quiParle(g[0].s + 0.01), f = qui ? EP.acteurs[qui] : undefined;
	const k = entreA(tv, g[0].s - 0.05, g[0].s + 0.08, 0, 1);   // 3.33 : plein dès sa première image (jamais en fondu)
	const recit = !f, mots = g.map((m) => insec(m.w.replace(/[.,:;]$/, ''))), taille = tailleLigne(mots, recit ? CALADEA : BRICOLAGE, recit ? 'italic 700' : 800, recit ? 76 : 80, 0.28);
	return (
		<div data-sous-titres style={{position: 'absolute', left: 0, right: 0, bottom: 1920 - bas, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, pointerEvents: 'none', transform: `translateY(${(1 - k) * 8}px)`}}>
			{f && <span style={{fontFamily: BRICOLAGE, fontWeight: 800, fontSize: 34, letterSpacing: 2, lineHeight: 1.15, textTransform: 'uppercase', color: '#fff', background: f.couleur, padding: '6px 22px', borderRadius: 14, boxShadow: '0 6px 0 rgba(0,0,0,.35)'}}>{f.nom}</span>}
			<div style={{maxWidth: 850, textAlign: 'center', lineHeight: 1.08}}>
				{g.map((m, j) => { const dit = tv >= m.s - 0.04 && tv <= m.e + 0.05;
					return <span key={j} style={{display: 'inline-block', margin: '0 11px', fontFamily: recit ? CALADEA : BRICOLAGE, fontStyle: recit ? 'italic' : 'normal', fontWeight: 800, fontSize: taille, letterSpacing: recit ? 0 : -1, color: dit ? '#ffd43b' : '#fff',
						WebkitTextStroke: '11px #0a0a12', paintOrder: 'stroke fill', textShadow: '0 8px 26px rgba(0,0,0,.65)', transform: `scale(${dit ? 1.05 : 1})`} as React.CSSProperties}>{mots[j]}</span>; })}
			</div>
		</div>
	);
};

// ---------- le générique, l'heure, le rappel, la carte de suspense ----------
/** le générique court (3.17) : une petite plaque « NOM DE LA SÉRIE · ÉP. N » en haut à gauche, sous la zone des onglets de l'application (250 px du haut), là dès l'image 0, qui laisse
 *  toute la scène visible (avant 3.17, le nom en très grand prenait tout le haut de l'écran pendant les 3 premières secondes) */
export const Generique: React.FC<{fin?: number; couleur?: string}> = ({fin = 2.8, couleur = '#e8423f'}) => {
	usePolice(BRICOLAGE);
	const t = useTA(), sort = entreA(t, fin, fin + 0.35, 0, 1, Easing.in(Easing.cubic));
	if (sort >= 1) return null;
	const k = ressortA(t, 0.05, 220, 14), nom = insec(EP.serie), ep = largeurDe(`ÉP. ${EP.numero}`, BRICOLAGE, 36, 800, 2) + 48, px = Math.min(42, (880 - ep - 56) / (largeurDe(nom, BRICOLAGE, 100, 800) / 100)), w = Math.round(largeurDe(nom, BRICOLAGE, px, 800) + 60);
	return (
		<div style={{position: 'absolute', left: 48, top: 250, width: w + ep, height: 84, transform: `translateX(${Math.round(-sort * (w + ep + 90))}px) scale(${0.85 + 0.15 * k})`, transformOrigin: '0 50%', pointerEvents: 'none'}}>
			<Argile viewBox={`0 0 ${w + ep} 84`} largeur={w + ep} hauteur={84} marge={36}><rect x={w - 22} y={3} width={ep + 18} height={78} rx={20} fill={couleur} data-bloc="16" /><rect x={0} y={0} width={w} height={84} rx={22} fill="#fff3dc" data-bloc="18" /></Argile>
			<span style={{position: 'absolute', left: 0, top: 0, width: w, height: 84, lineHeight: '82px', textAlign: 'center', fontFamily: BRICOLAGE, fontWeight: 800, fontSize: px, color: '#33203a', whiteSpace: 'nowrap'}}>{nom}</span>
			<span style={{position: 'absolute', left: w, top: 0, width: ep - 6, height: 84, lineHeight: '82px', textAlign: 'center', fontFamily: BRICOLAGE, fontWeight: 800, fontSize: 36, letterSpacing: 2, color: '#fff', whiteSpace: 'nowrap'}}>ÉP. {EP.numero}</span>
		</div>
	);
};
/** l'heure ou le lieu, tapé en haut à gauche comme dans une série (« 3 h 00 du matin », « Le lendemain ») : une petite horloge se met à l'heure écrite ;
 *  sans heure, un soleil, une lune ou un calendrier */
export const Heure: React.FC<{texte: string; debut?: number; duree?: number}> = ({texte, debut = 0.1, duree = 2.4}) => {
	usePolice(BRICOLAGE);
	const t = useTA(); if (t < debut || t > debut + duree + 0.3) return null;
	const u = t - debut, dit = insec(texte), n = Math.floor(u * 26), sort = entreA(t, debut + duree, debut + duree + 0.3, 0, 1, Easing.in(Easing.cubic)), k = ressortA(t, debut, 230, 15);
	const m = /(\d{1,2})\s*h(?:eures?)?\s*(\d{2})?/i.exec(texte), midi = /\bmidi\b|\bminuit\b/i.test(texte), h = m ? +m[1] + (m[2] ? +m[2] / 60 : 0) : midi ? 12 : null, signe = /nuit|soir/i.test(texte) ? '🌙' : /matin|aube|midi/i.test(texte) ? '☀️' : '📅';
	const px = Math.min(48, 640 / (largeurDe(dit, BRICOLAGE, 100, 800) / 100)), w = Math.round(largeurDe(dit, BRICOLAGE, px, 800) + 150), va = entreA(t, debut, debut + 0.7, 0, 1), min = h === null ? 0 : (h % 1) * 360 + 720 * (va - 1), hr = h === null ? 0 : (h % 12) * 30 + 60 * (va - 1);
	return (
		<div style={{position: 'absolute', left: 48, top: 250, width: w, height: 104, transform: `translateX(${Math.round(-sort * (w + 130))}px) scale(${(0.6 + 0.4 * k).toFixed(4)})`, transformOrigin: '60px 50%', pointerEvents: 'none'}}>
			<Argile viewBox={`0 0 ${w} 104`} largeur={w} hauteur={104} marge={[40, 40, 50, 40]}>
				<rect x={40} y={10} width={w - 40} height={84} rx={24} fill="#2f2547" data-bloc="18" />
				{h === null ? <ObjetDessin e={signe} x={58} y={52} taille={118} /> : <>
					<g data-bloc="16"><circle cx={58} cy={52} r={60} fill="#e8423f" /><circle cx={58} cy={52} r={47} fill="#fff6e4" data-argile="fin" />{[0, 90, 180, 270].map((a) => <path key={a} d="M58 13V21" stroke="#33203a" strokeWidth={6} strokeLinecap="round" transform={`rotate(${a} 58 52)`} data-argile="plat" />)}</g>
					<path d="M58 52V29" stroke="#33203a" strokeWidth={10} strokeLinecap="round" transform={`rotate(${hr.toFixed(1)} 58 52)`} data-argile="plat" /><path d="M58 52V16" stroke="#33203a" strokeWidth={6} strokeLinecap="round" transform={`rotate(${min.toFixed(1)} 58 52)`} data-argile="plat" /><circle cx={58} cy={52} r={7} fill="#e8423f" data-argile="plat" /></>}
			</Argile>
			<span style={{position: 'absolute', left: 134, top: 0, height: 104, lineHeight: '102px', fontFamily: BRICOLAGE, fontWeight: 800, fontSize: px, color: '#fff', whiteSpace: 'nowrap'}}>{[...dit].slice(0, n).join('')}</span>
		</div>
	);
};
/** le rappel de l'épisode précédent (épisode 2 et suivants), en début de vidéo, pendant que la narratrice le résume : une feuille où les phrases s'écrivent */
export const Precedemment: React.FC<{lignes: string[]; fin: number}> = ({lignes, fin}) => {
	usePolice(CALADEA);
	const t = useTA(), sort = entreA(t, fin - 0.3, fin, 0, 1, Easing.in(Easing.cubic));
	if (sort >= 1) return null;
	const PX = 54, dites = lignes.map((l) => insec(l)), hauts = dites.map((l) => { let n = 1, x = 0; for (const m of l.split(/\s+/)) { const w = largeurDe(m + ' ', CALADEA, PX, 700) * 1.03; if (x && x + w > 780) { n++; x = w; } else x += w; } return n * 60 + 20; }), H = 150 + hauts.reduce((a, b) => a + b, 0), k = ressortA(t, -0.12, 150, 15);
	return (
		<div style={{position: 'absolute', left: 80, top: 250, width: 900, height: H, transform: `translateY(${Math.round((1 - k) * -120 - sort * (H + 340))}px) rotate(-1.2deg)`, transformOrigin: '50% 0', pointerEvents: 'none'}}>
			<Argile viewBox={`0 0 900 ${H}`} largeur={900} hauteur={H} marge={50} matiere="papier" ombre={0.5}><rect x={0} y={0} width={900} height={H} rx={14} fill="#fff8ea" /><g transform="rotate(-2 230 62)"><rect x={36} y={26} width={430} height={76} rx={12} fill="#e8423f" data-bloc="10" /></g></Argile>
			<div style={{position: 'absolute', left: 36, top: 26, width: 430, height: 76, lineHeight: '74px', textAlign: 'center', transform: 'rotate(-2deg)', fontFamily: BRICOLAGE, fontWeight: 800, fontSize: 42, letterSpacing: 2, color: '#fff'}}>Précédemment</div>
			<div style={{position: 'absolute', left: 50, top: 126, width: 810}}>
				{dites.map((l, i) => { const d = 0.3 + i * Math.max(0.6, (fin - 1) / Math.max(1, lignes.length)), n = Math.floor((t - d) * 46); if (n <= 0) return null;
					return <div key={i} style={{fontFamily: CALADEA, fontStyle: 'italic', fontWeight: 700, fontSize: PX, lineHeight: '60px', color: '#33203a', marginBottom: 20, height: hauts[i] - 20}}>{l.slice(0, n)}</div>; })}
			</div>
		</div>
	);
};
/** le panneau de la fin : une planche tombe au bout de ses deux cordes, se balance, et un ticket « ÉPISODE 2 » s'y accroche */
const Suspense: React.FC<{u: number; appel: string}> = ({u, appel}) => {
	usePolice(POLICE_TITRE); usePolice(BRICOLAGE);
	const k = ressortA(u, 0.02, 170, 13), v = Math.max(0, u - 0.18), a = 5.2 * Math.exp(-1.15 * v) * Math.sin(v * 5.2) + 0.5 * Math.sin(u * 1.4), kt = u < 0.62 ? 0 : ressortA(u, 0.62, 240, 12), at = a * 0.7 + 7 * Math.exp(-1.6 * Math.max(0, u - 0.62)) * Math.sin(Math.max(0, u - 0.62) * 8), ka = u < 0.95 ? 0 : ressortA(u, 0.95, 200, 16), suite = `ÉPISODE ${EP.numero + 1}`, serie = insec(EP.serie), pa = Math.min(46, 800 / (largeurDe(insec(appel), BRICOLAGE, 100, 800) / 100)), wa = largeurDe(insec(appel), BRICOLAGE, pa, 800) + 80, pt = Math.min(60, 700 / (largeurDe(serie, BRICOLAGE, 100, 800) / 100));
	return <>
		<Argile viewBox="0 0 1080 1920" largeur={1080} hauteur={1920} fixe ombre={0.55}>
			<g transform={`translate(0 ${((1 - k) * -900).toFixed(1)}) rotate(${a.toFixed(3)} 540 -260)`}>
				<g data-bloc="30"><path d="M250 -340V540M830 -340V540" stroke="#d9b98a" strokeWidth={20} strokeLinecap="round" /><rect x={112} y={496} width={856} height={250} rx={40} fill="#7a2436" /><rect x={138} y={520} width={804} height={202} rx={28} fill="#a5304a" data-argile="fin" /><path d="M176 574H904M170 640H470M560 676H910" stroke="#7a2436" strokeWidth={7} strokeLinecap="round" opacity={0.55} data-argile="plat" />{[[182, 560], [898, 560], [182, 684], [898, 684]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={15} fill="#f1d9a8" />)}
					<text x={540} y={668} textAnchor="middle" fontFamily={POLICE_TITRE} fontSize={152} fill="#fff6e2" stroke="#3d0f1c" strokeWidth={10} strokeLinejoin="round" style={{paintOrder: 'stroke'}}>À suivre…</text></g>
				{kt > 0 && <g transform={`translate(540 746) rotate(${(at - a).toFixed(2)}) scale(${kt.toFixed(4)})`}><g data-bloc="22"><path d="M-150 -14V56M150 -14V56" stroke="#d9b98a" strokeWidth={13} strokeLinecap="round" /><rect x={-262} y={40} width={524} height={112} rx={28} fill="#e8423f" /><text x={0} y={119} textAnchor="middle" fontFamily={BRICOLAGE} fontWeight={800} fontSize={66} letterSpacing={4} fill="#fff">{suite}</text></g></g>}
			</g>
			{ka > 0 && <g transform={`translate(540 1052) scale(${(0.5 + 0.5 * ka).toFixed(4)})`}><rect x={-wa / 2} y={-44} width={wa} height={88} rx={44} fill="#fff3dc" data-bloc="20" /></g>}
		</Argile>
		{ka > 0 && <div style={{position: 'absolute', left: 0, right: 0, top: 1008, height: 88, lineHeight: '86px', textAlign: 'center', fontFamily: BRICOLAGE, fontWeight: 800, fontSize: pa, color: '#33203a', transform: `scale(${(0.5 + 0.5 * ka).toFixed(4)})`, whiteSpace: 'nowrap'}}>{insec(appel)}</div>}
		{u > 1.25 && <div style={{position: 'absolute', left: 60, right: 60, top: 1160, textAlign: 'center', fontFamily: BRICOLAGE, fontWeight: 800, fontSize: pt, lineHeight: 1.1, color: '#fff3dc', transform: `translateY(${Math.round((1 - ressortA(u, 1.25, 190, 17)) * 40)}px)`}}>{serie}</div>}
	</>;
};
/**
 * La coupe nette au pire moment : à `a` (temps du plan), l'image se fige, devient sombre, et le panneau « À suivre… » tombe,
 * avec le numéro de l'épisode suivant et l'appel à revenir (`appel`). Les enfants = la scène qui sera figée.
 */
export const CoupeNette: React.FC<{a: number; appel?: string; children: React.ReactNode}> = ({a, appel = 'Abonne-toi : la suite arrive demain', children}) => {
	const t = useTA(), tv = useTempsVideo(), fige = t >= a;
	return <AbsoluteFill>
		{fige ? <FigeCtx.Provider value={tv - t + a}><Freeze frame={Math.round(a * FPS_A)}>{children}</Freeze></FigeCtx.Provider> : children}
		{fige && <EnMatiere m={EP.matiere}><AbsoluteFill style={{background: `rgba(9,5,18,${(0.6 * entreA(t, a, a + 0.25, 0, 1)).toFixed(3)})`}} /><Suspense u={t - a} appel={appel} /></EnMatiere>}
	</AbsoluteFill>;
};
