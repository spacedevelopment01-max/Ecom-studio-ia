// Le présentateur (style `presentateur`) : le personnage de la chaîne, créé par le client dans l'atelier du personnage
// (src/courante/personnage.json), présente la vidéo en grand, debout dans un vrai lieu, à côté d'un tableau où apparaissent les
// exemples. Sa bouche suit la voix (minutage.json), il cligne des yeux, il change de geste (montre, explique, lève l'index…)
// et d'expression ; ses paroles s'écrivent dans une bulle. Les temps sont ceux du plan (0 = début du plan).
// 3.34 : tout est modelé (le lieu, le tableau, lui, la bulle, le titre) et les objets du tableau sont en 3D.
// Zones (1080 × 1920) : titre 190-400, tableau dessous (côté opposé au personnage), bulle qui finit à 1510, personnage 620-1900.
import React, {createContext, useContext} from 'react';
import {AbsoluteFill, Img, staticFile, Easing, useCurrentFrame} from 'remotion';
import personnageCourant from '../courante/personnage.json';
import {dessinerPersonnage, anglesPose, estGeste, etatGeste, GesteQuotidien} from '../personnage/dessin';
import {BALOO, BRICOLAGE, INSTRUMENT, useTA, useTempsVideo, usePolicesA, val, Anime, etat, Suite, ressortA, entreA, boucheA, hasard, insec, GROUPES_A, BAS_ST, tailleLigne} from './trait';
import {estAnnee} from './base';
import {LARGE} from '../groupes';
import {corps, siClair, useArrivee, useTempsFilm} from '../vie';
import {enRoute, pousse} from '../mouvement';
import {Argile, EnMatiere, type Matiere} from '../pate';
import {CamCtx, Couche} from '../scene';
import {A_PLAT, Emo, OmbreSol, fichierEmo, largeurDe, lch, melange} from '../relief';
import {fondsChaine} from '../identite';
import {Bloc, DECORS_PATE, DecorPate, type HeurePate} from '../decors-pate';
import {SallePate, tonDedans} from '../decors-pate-dedans';
import {PiecePate as P} from '../pieces-pate';
import {TitreHaut, basTitre} from '../gestes';
import {signaler} from '../absents';

export type PosePres = 'repos' | 'parle' | 'montre' | 'explique' | 'bras_ouverts' | 'index' | 'pouce' | 'reflechit' | 'haussement' | GesteQuotidien;
export type ExpressionPres = 'neutre' | 'sourire' | 'content' | 'etonne' | 'rire' | 'serieux' | 'malicieux' | 'inquiet';
/** sa pièce à lui, ou n'importe quel lieu de la réserve (`foret`, `musee`, `fond_marin`… : recettes/styles/dessin.md) */
export type DecorPres = 'classe' | 'labo' | 'studio' | 'magasin' | 'cuisine' | 'bureau' | 'salon' | 'exterieur' | (string & {});

// ---------- le tableau qui va avec chaque lieu (craie, feutre, écran, panneau) ----------
type Genre = 'ardoise' | 'blanc' | 'ecran' | 'panneau' | 'papier' | 'bois' | 'chevalet';
type Tableau = {genre: Genre; fond: string; bord: string; encre: string; accent: string; police: string; ecran?: boolean};
const TABLEAUX: Record<string, Tableau> = {
	classe: {genre: 'ardoise', fond: '#2f5142', bord: '#a8683a', encre: '#f8f4e8', accent: '#ffd96a', police: BALOO},
	labo: {genre: 'blanc', fond: '#f7f8fa', bord: '#aab4c2', encre: '#1f4f9a', accent: '#d8343f', police: BRICOLAGE},
	studio: {genre: 'ecran', fond: '#16204a', bord: '#2b2f3d', encre: '#ffffff', accent: '#ffd23f', police: BRICOLAGE, ecran: true},
	magasin: {genre: 'panneau', fond: '#ffd23f', bord: '#d8343f', encre: '#2a1a1e', accent: '#c4202f', police: BALOO},
	cuisine: {genre: 'ardoise', fond: '#33343a', bord: '#b9824e', encre: '#f8f4ea', accent: '#ffb347', police: BALOO},
	bureau: {genre: 'papier', fond: '#fffdf6', bord: '#5d6675', encre: '#22304a', accent: '#d8343f', police: BRICOLAGE},
	salon: {genre: 'ecran', fond: '#17202e', bord: '#2e3138', encre: '#ffffff', accent: '#7ee0a0', police: BRICOLAGE, ecran: true},
	exterieur: {genre: 'bois', fond: '#fff4de', bord: '#a8703f', encre: '#3a2415', accent: '#c8402c', police: BALOO},
};
/** dehors, un panneau de bois planté dans le sol ; dedans, une ardoise sur son chevalet */
/** les décors qu'on retourne : ce qu'ils ont de haut (un jet d'eau, un phare…) passe derrière le tableau, jamais derrière la tête de celui qui parle */
const RETOURNES = new Set(['jardin', 'salle_de_bain']);
const DEHORS = new Set(['campagne', 'foret', 'montagne', 'desert', 'savane', 'plage', 'mer', 'fond_marin', 'espace', 'banquise', 'ferme', 'jardin', 'village', 'rue', 'ville', 'marche', 'gare', 'chateau', 'grotte']);
const tableauDe = (d: string): Tableau => TABLEAUX[d] || (DEHORS.has(d) ? TABLEAUX.exterieur : DECORS_PATE[d] ? {...TABLEAUX.classe, genre: 'chevalet'} : TABLEAUX.classe);
const TabCtx = createContext<Tableau>(TABLEAUX.classe);
export const useTableau = () => useContext(TabCtx);
/** ce qui est pris en bas du tableau, en coordonnées du tableau, sous `y` : sa tête, de son côté, jusqu'à `x` ; et, à droite de l'écran, les boutons de l'application (`bord`) */
type Cache = {y: number; x: number; bord: number; droite: boolean};
const CacheCtx = createContext<Cache | null>(null);
/** rend [de, à] : la place où se lit en entier ce qui descend jusqu'à `bas` */
const useLibre = () => { const C = useContext(CacheCtx); return (bas: number): [number, number] => (C && bas > C.y ? (C.droite ? [40, Math.min(560, C.x)] : [Math.max(40, C.x), Math.min(560, C.bord)]) : [40, 560]); };
const useBas = () => { const C = useContext(CacheCtx); return C ? C.y : 612; };

// ---------- les lieux : vus quand il se tient à droite, retournés quand il est à gauche. La place du tableau reste libre ----------
type Lieu = {t: number; h: HeurePate; c?: string; c2?: string};
const Meubles: React.FC<{h: HeurePate; children: React.ReactNode}> = ({h, children}) => <Bloc ton={tonDedans(h)}>{children}</Bloc>;
const FONDS = fondsChaine('presentateur') || ['#33245c'];
const LIEUX: Record<string, React.FC<Lieu>> = {
	classe: ({h, t, c = '#e9cf98', c2 = '#5f9484'}) => <><Couche d={0.88}><SallePate heure={h} mur={c} sol="#bd8450" lambris={c2}><P nom="fenetre" x={908} y={470} s={0.9} etat={h} c2="#e2574f" /></SallePate></Couche>
		<Meubles h={h}><P nom="bibliotheque" x={-200} y={1260} s={0.9} /><P nom="commode" x={236} y={1296} s={0.62} /><P nom="globe" x={170} y={1140} s={0.62} /><P nom="papiers" x={330} y={1140} s={0.6} /></Meubles></>,
	labo: ({h, t, c = '#4f8f9a', c2 = '#e9ecf0'}) => <><Couche d={0.88}><SallePate heure={h} mur={c} motif="carreaux" sol="#8a94a6" dalle="carreaux" plinthe={c2}><P nom="fenetre" x={908} y={420} s={0.8} etat={h} c="#e9ecf0" c2="#e9ecf0" /></SallePate></Couche>
		<Meubles h={h}><P nom="comptoir" x={230} y={1300} s={0.62} c="#5a6c86" c2="#c9ced8" /><P nom="microscope" x={60} y={1062} s={0.62} /><P nom="eprouvettes" x={380} y={1062} s={0.5} /></Meubles></>,
	studio: ({h, t, c = '#3f4a7a', c2 = '#ff8a4a'}) => <><Couche d={0.88}><SallePate heure={h} mur={c} motif="panneaux" sol="#6a5a78" plinthe={c2} /></Couche>
		<Meubles h={h}><P nom="fauteuil" x={190} y={1330} s={0.76} c={c2} /></Meubles><g data-ton={tonDedans(h)}><P nom="projecteur" x={830} y={60} s={1.05} etat="allume" t={t} /><P nom="projecteur" x={1010} y={60} s={0.9} miroir etat="allume" t={t + 1} /></g></>,
	magasin: ({h, t, c = '#e2a75c', c2 = '#3f8a7a'}) => <><Couche d={0.88}><SallePate heure={h} mur={c} motif="rayures" sol="#d8c9b0" dalle="carreaux" lambris={c2}>{[430, 640].map((y, r) => <g key={y}><rect x={690} y={y} width={620} height={28} rx={10} fill="#8a5632" />{[0, 1, 2, 3, 4, 5].map((i) => { const k = ['#d9573b', '#e0a93f', '#5d8ac8', '#fff3df', '#8a5a9a', '#5d8a4a'][(i * 5 + r * 3) % 6], x = 740 + i * 100, b = 74 + ((i * 7 + r * 5) % 4) * 18; return i % 3 === r ? <circle key={i} cx={x} cy={y - 42} r={40} fill={k} /> : <rect key={i} x={x - 38} y={y - b} width={76} height={b} rx={12} fill={k} />; })}</g>)}</SallePate></Couche>
		<Meubles h={h}><P nom="comptoir" x={230} y={1300} s={0.62} c="#8a5632" /><P nom="caisse_enregistreuse" x={150} y={1062} s={0.66} /></Meubles></>,
	cuisine: ({h, t, c = '#e9d9b8', c2 = '#3f8a8a'}) => <><Couche d={0.88}><SallePate heure={h} mur={c} motif="carreaux" sol="#c8694a" dalle="carreaux" plinthe="#fff8ea"><P nom="placard" x={920} y={600} s={0.94} c={c2} /></SallePate></Couche>
		<Meubles h={h}><P nom="cuisine" x={150} y={1300} s={0.62} c={c2} /><P nom="casserole" x={270} y={1062} s={0.5} /><P nom="plante" x={-30} y={1062} s={0.34} /></Meubles></>,
	bureau: ({h, t, c = '#4a6a8a', c2 = '#e0a93f'}) => <><Couche d={0.88}><SallePate heure={h} mur={c} sol="#a5744a" lambris="#8a5a3a"><P nom="fenetre" x={908} y={470} s={0.9} etat={h} c2={c2} /></SallePate></Couche>
		<Meubles h={h}><P nom="bibliotheque" x={-220} y={1250} s={0.94} /></Meubles><g data-ton={tonDedans(h)}><P nom="plante" x={36} y={1330} s={0.9} t={t} /></g></>,
	salon: ({h, t, c = '#3f7a78', c2 = '#d9573b'}) => <><Couche d={0.88}><SallePate heure={h} mur={c} motif="rayures" sol="#b98250" lambris="#f0e2c8"><P nom="cadre" x={800} y={420} s={0.9} /><P nom="cadre" x={1000} y={560} s={0.74} c="#8a5632" c2="#ffd9b0" /></SallePate></Couche>
		<Meubles h={h}><P nom="tapis" x={560} y={1500} s={1.3} c={c2} /><P nom="commode" x={330} y={1290} s={0.7} /></Meubles><g data-ton={tonDedans(h)}><P nom="plante" x={-20} y={1330} s={0.9} t={t} /></g></>,
	exterieur: ({h, t, c, c2}) => <DecorPate nom="campagne" t={t} heure={h} c={c} c2={c2} />,
};
const Lieu: React.FC<Lieu & {nom: string}> = ({nom, ...p}) => { const X = LIEUX[nom]; if (!X && !DECORS_PATE[nom]) signaler('PlanPresentateur', nom, 'classe'); return X ? <X {...p} /> : DECORS_PATE[nom] ? <DecorPate nom={nom} t={p.t} heure={p.h} c={p.c} c2={p.c2} /> : <LIEUX.classe {...p} />; };

// ---------- le tableau : son intérieur va de (0, 0) à (600, 640) ----------
const Montants: React.FC<{c: string; e?: number}> = ({c, e = 34}) => <><rect x={-e} y={-e + 4} width={e} height={640 + 2 * e - 8} rx={10} fill={c} /><rect x={600} y={-e + 4} width={e} height={640 + 2 * e - 8} rx={10} fill={c} /><rect x={-e - 6} y={-e} width={612 + 2 * e} height={e} rx={10} fill={melange(c, '#fff4dc', 0.08)} /><rect x={-e - 6} y={640} width={612 + 2 * e} height={e} rx={10} fill={melange(c, '#fff4dc', 0.08)} /></>;
const CadreTableau: React.FC<{T: Tableau}> = ({T: {genre: g, fond, bord}}) => (
	<g data-bloc="">
		{g === 'chevalet' && <path d="M150 -120L40 1010M450 -120L560 1010M300 -120V940" stroke="#8a5632" strokeWidth={30} strokeLinecap="round" fill="none" />}
		{g === 'bois' && <path d="M110 560V1130M490 560V1130" stroke={bord} strokeWidth={54} strokeLinecap="round" fill="none" />}
		{g === 'papier' && <path d="M70 600L10 1010M530 600L590 1010" stroke={bord} strokeWidth={22} strokeLinecap="round" fill="none" />}
		{g === 'panneau' && <path d="M90 0V-1100M510 0V-1100" stroke="#c9a26a" strokeWidth={14} fill="none" />}
		{(g === 'ardoise' || g === 'chevalet') && <><rect x={-6} y={-6} width={612} height={652} fill={fond} data-argile="fin" /><Montants c={bord} />
			<rect x={-20} y={668} width={640} height={26} rx={12} fill={melange(bord, '#1c1030', 0.18)} /><rect x={60} y={648} width={74} height={22} rx={11} fill="#fffaf0" /><rect x={150} y={650} width={52} height={20} rx={10} fill="#ffd96a" /><rect x={430} y={636} width={104} height={34} rx={9} fill="#d9573b" /><rect x={430} y={656} width={104} height={14} rx={6} fill="#fff3df" /></>}
		{g === 'blanc' && <><rect x={-28} y={-28} width={656} height={696} rx={34} fill={bord} /><rect x={0} y={0} width={600} height={640} rx={14} fill={fond} data-argile="verre" /><rect x={90} y={654} width={420} height={26} rx={12} fill={melange(bord, '#1c1030', 0.2)} />{['#d8343f', '#1f4f9a', '#2f8a5b'].map((c, i) => <g key={c}><rect x={130 + i * 110} y={638} width={84} height={20} rx={10} fill="#fffaf0" /><rect x={196 + i * 110} y={636} width={34} height={24} rx={10} fill={c} /></g>)}</>}
		{g === 'papier' && <><rect x={10} y={8} width={592} height={650} rx={6} fill="#e6dfd0" /><rect x={4} y={4} width={594} height={644} rx={6} fill="#f2ecdf" /><rect x={0} y={0} width={600} height={636} rx={6} fill={fond} data-argile="fin" /><rect x={-30} y={-44} width={660} height={54} rx={20} fill={bord} /><circle cx={110} cy={-17} r={15} fill="#c9ced8" /><circle cx={490} cy={-17} r={15} fill="#c9ced8" /></>}
		{g === 'panneau' && <><rect x={-34} y={-34} width={668} height={708} rx={40} fill={bord} /><rect x={-2} y={-2} width={604} height={644} rx={22} fill={fond} data-argile="fin" />{[[-8, -8], [608, -8], [-8, 648], [608, 648]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r={13} fill="#fff3df" />)}</>}
		{g === 'ecran' && <><path d="M230 660H370L400 760H200Z" fill={melange(bord, '#ffffff', 0.12)} /><rect x={150} y={744} width={300} height={30} rx={15} fill={melange(bord, '#ffffff', 0.12)} /><rect x={-32} y={-32} width={664} height={708} rx={44} fill={bord} /><rect x={0} y={0} width={600} height={640} rx={20} fill={fond} data-argile="verre" /><circle cx={300} cy={658} r={8} fill="#ff5d5d" /></>}
		{g === 'bois' && <>{[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={-48 + 9 * Math.sin(i * 2.3)} y={-50 + i * 124} width={696 - 10 * Math.cos(i * 3.1)} height={120} rx={16} fill={melange(bord, i % 2 ? '#fff4dc' : '#3a2010', 0.1 + 0.05 * (i % 3))} />)}<rect x={0} y={0} width={600} height={640} rx={8} fill={fond} data-argile="fin" />{[[18, 18], [582, 18], [18, 622], [582, 622]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r={11} fill="#5a4030" />)}</>}
	</g>
);

// ---------- le personnage ----------
const lisse = (f: (t: number) => number, t: number) => (f(t) + f(t - 1 / 30) * 0.6 + f(t - 2 / 30) * 0.3) / 1.9;
export const Personnage: React.FC<{config?: Record<string, string>; pose?: Suite<PosePres>; expression?: Suite<ExpressionPres>; cote: number; x: number; y: number; largeur: number; regard?: Anime; parle?: boolean; camera?: {k: number; x: number; y: number}}> = ({config, pose = 'parle', expression = 'sourire', cote, x, y, largeur, regard, parle = true, camera}) => {
	const t = useTA(), tv = useTempsVideo();
	const [p1, p0, d] = etat<PosePres>(pose, t, 'parle');
	const k = entreA(t, d, d + 0.38, 0, 1, Easing.inOut(Easing.cubic));
	// une pose de parole ou un geste du quotidien (cuisiner, lire, conduire…) : les bras passent de l'un à l'autre en douceur
	const brasDe = (p: string) => estGeste(p) ? etatGeste(config || personnageCourant, p, tv).bras : anglesPose(p, cote, tv);
	const a0 = brasDe(p0), a1 = brasDe(p1);
	const geste = estGeste(p1) ? p1 : estGeste(p0) ? p0 : undefined, gesteK = estGeste(p1) ? (estGeste(p0) ? 1 : k) : 1 - k;
	const mix = (u: any[], v: any[]) => [u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k, k < 0.5 ? u[2] : v[2]];
	const brasG = mix(a0.gauche, a1.gauche), brasD = mix(a0.droit, a1.droit);
	const [ex, , de] = etat<ExpressionPres>(expression, t, 'sourire');
	// la bouche : elle s'ouvre à chaque syllabe du mot dit (lissée pour ne pas claquer)
	const bouche = parle ? Math.min(1, lisse(boucheA, tv) * 0.9) : 0;
	// les yeux : un clignement toutes les 3 à 5 secondes, jamais à la première image
	const per = 3.1 + hasard(Math.floor(tv / 4.3)) * 1.8, ph = (tv + 1.4) % per;
	const yeux = ph < 0.07 ? 0.25 : ph < 0.14 ? 0.05 : ph < 0.2 ? 0.45 : 1;
	const rg = val(regard, t, p1 === 'montre' ? cote * 0.85 : Math.sin(tv * 0.37) * 0.15, 0.3);
	// comme une vraie marionnette de pâte : douze bouches et quelques regards, modelés une fois, qu'on échange d'une image à l'autre
	const svg = dessinerPersonnage(config || personnageCourant, {bouche: Math.round(bouche * 12) / 12, yeux, expression: ex, regard: Math.round(rg * 12) / 12, regardY: p1 === 'montre' ? -0.4 : 0, cote, t: tv, bras: {gauche: brasG, droit: brasD}, id: 'pres', geste, gesteK});
	const h = largeur * 1000 / 600, vie = corps(tv, bouche, de > 0.05 ? t - de : 9);
	// avec la caméra d'un plan, elle est dans le dessin : la toile reste à la taille de l'écran (elle s'affiche bien plus vite qu'une toile agrandie)
	if (camera) { const M = new DOMMatrix().translate(camera.x, camera.y).scale(camera.k).translate(x, y + h).multiply(new DOMMatrix(vie)).translate(-largeur / 2, -h).scale(largeur / 600); return <Argile viewBox="0 0 1080 1920" largeur={1080} hauteur={1920} fixe html={`<g transform="matrix(${[M.a, M.b, M.c, M.d, M.e, M.f].map((v) => v.toFixed(5)).join(' ')})">${svg}</g>`} />; }
	return <Argile viewBox="0 0 600 1000" largeur={largeur} hauteur={h} marge={[150, 210, 40, 210]} html={svg} style={{left: x - largeur / 2, top: y, transform: vie, transformOrigin: '50% 100%'}} />;
};

// ---------- les paroles dans une bulle, groupe par groupe ----------
/** 3.33 : elle finit à `bas` (1510, au-dessus de la légende des applications) et grandit vers le haut ; un mot trop long pour elle rétrécit.
 *  3.34 : une bulle de papier découpé, avec son épaisseur et son ombre */
const Bulle: React.FC<{gauche: number; largeur: number; bas: number; versX: number; versY: number}> = ({gauche, largeur, bas, versX, versY}) => {
	const tv = useTempsVideo();
	const i = GROUPES_A.findIndex((g, k) => tv >= g[0].s - 0.05 && tv < (GROUPES_A[k + 1] ? Math.min(GROUPES_A[k + 1][0].s - 0.05, g[g.length - 1].e + 0.8) : g[g.length - 1].e + 0.8));
	if (i < 0) return null;
	const g = GROUPES_A[i], k = entreA(tv, g[0].s - 0.05, g[0].s + 0.12, 0, 1, Easing.out(Easing.back(1.6)));   // 3.33 : pleine dès sa première image (jamais en fondu)
	const mots = g.map((m) => m.w.replace(/[.,:;]$/, '')), taille = Math.min(...mots.map((m) => tailleLigne([m], BRICOLAGE, 800, 66, 0, LARGE - (largeur - 96))));
	// les lignes sont comptées ici : la bulle a toujours la taille de ses mots
	const L: number[][] = [[]]; let x = 0; mots.forEach((m, j) => { const w = largeurDe(m, BRICOLAGE, taille, 800, -1) + 28; if (x && x + w > largeur - 60) { L.push([j]); x = w; } else { L[L.length - 1].push(j); x += w; } });
	const ligne = taille * 1.12, H = Math.round(Math.max(140, L.length * ligne + 64)), haut = bas - H, droite = versX > gauche + largeur / 2, q = droite ? largeur - 120 : 120, px = versX - gauche, py = versY - haut;
	return (
		<div style={{position: 'absolute', left: gauche, top: haut, width: largeur, height: H, transform: `scale(${(0.94 + 0.06 * k).toFixed(4)})`, transformOrigin: `${q}px 0px`, pointerEvents: 'none'}}>
			<Argile viewBox={`0 0 ${largeur} ${H}`} largeur={largeur} hauteur={H} marge={[Math.max(30, -py + 20), Math.max(24, px - largeur + 20), 40, Math.max(24, 20 - px)]} matiere="papier" ombre={0.5} style={{left: 0, top: 0}}>
				<path d={`M46 0H${q - 44}L${px} ${py}L${q + 44} 0H${largeur - 46}Q${largeur} 0 ${largeur} 46V${H - 46}Q${largeur} ${H} ${largeur - 46} ${H}H46Q0 ${H} 0 ${H - 46}V46Q0 0 46 0Z`} fill="#fffaf0" />
			</Argile>
			<div data-sous-titres style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center'}}>
				{L.map((l, r) => <div key={r} style={{display: 'flex', justifyContent: 'center', height: ligne, alignItems: 'center'}}>{l.map((j) => { const m = g[j], dit = tv >= m.s - 0.04 && tv <= m.e + 0.05;
					return <span key={j} style={{fontFamily: BRICOLAGE, fontWeight: 800, fontSize: taille, lineHeight: 1.05, letterSpacing: -1, margin: '0 13px', color: dit ? '#d8343f' : '#2a1f3a', transform: `scale(${dit ? 1.08 : 1})`, display: 'inline-block', whiteSpace: 'nowrap'}}>{mots[j]}</span>; })}</div>)}
			</div>
		</div>
	);
};

/** en pleine mer, on présente debout sur un ponton de bois, pas sur l'eau */
const Ponton: React.FC = () => <g data-bloc="26">{[[1470, 70], [1546, 86], [1638, 104], [1748, 124], [1880, 150]].map(([y, h], i) => [-1, 0, 1].map((k) => <rect key={`${i}${k}`} x={-260 + (k + 1) * 560 + (i % 2) * 240 - 120} y={y} width={552} height={h} rx={16} fill={['#a5734a', '#b5835a', '#9a6a44'][(i * 2 + k + 1) % 3]} />))}</g>;

// ---------- le plan ----------
/**
 * Un plan du présentateur. `decor` = son lieu (une de ses pièces, ou n'importe quel lieu de la réserve), `heure` = sa lumière.
 * `cote` = où se tient le personnage ('droite' : le tableau est à gauche). `pose`, `expression` : une valeur ou des clés
 * [[temps, valeur], …]. `cadrage` = 1 (plan large) à 1.7 (gros plan sur lui), ou des clés.
 * Les enfants vont SUR le tableau (coordonnées du tableau : 0 à 600 de large, 0 à 640 de haut) ; `tableau={false}` le retire.
 */
export const PlanPresentateur: React.FC<{decor?: DecorPres; heure?: HeurePate; couleurs?: [string?, string?]; cote?: 'gauche' | 'droite'; pose?: Suite<PosePres>; expression?: Suite<ExpressionPres>; regard?: Anime; titre?: string; accent?: string; cadrage?: Anime; tableau?: boolean; titreTableau?: string; sousTitres?: boolean; personnage?: Record<string, string>; children?: React.ReactNode}> = ({decor = 'classe', heure = 'jour', couleurs = [], cote = 'droite', pose = 'parle', expression = 'sourire', regard, titre, accent, cadrage, tableau = true, titreTableau, sousTitres = true, personnage, children}) => {
	usePolicesA();
	const t = useTA(), T = tableauDe(decor), droite = cote === 'droite', cx = droite ? 832 : 248, versTableau = droite ? -1 : 1;
	// la caméra se pose puis avance ; le lieu, le tableau et lui ne sont pas à la même distance
	const im = useCurrentFrame(), nf = Math.round(useTempsFilm() * 30), arr = useArrivee(0.5), vue = (d: number) => { const u = enRoute((im - d) / 30), f = (nf - d) / 30, z = val(cadrage, u, 1, 0.6) * (1 + pousse(u, 0.008, 0.04)) * (1 + 0.09 * (1 - arr.k)); return {z, x: Math.sin(f * 0.55) * 8 + (1 - arr.k) * 70 * arr.sens, y: Math.cos(f * 0.43) * 5}; };
	// tant que la caméra glisse doucement, le lieu et le tableau la suivent par pas de quatre images (moins d'un demi-point à l'écran) et le vent souffle une image sur
	// deux : leur toile n'est pas repeinte pour rien. Dès que la caméra part, ils suivent toutes les images
	const net = vue(0), calme = arr.k >= 1 && im > 3 && Math.abs(val(cadrage, t, 1, 0.6) - val(cadrage, t - 0.1, 1, 0.6)) < 0.0004, retard = calme ? nf % 4 : 0, lent = retard ? vue(retard) : net, z = net.z, tl = (nf - (calme ? nf % 2 : 0)) / 30;
	const plan = (e: number, p: number, v = lent) => ({k: e, x: v.x * p + cx * (1 - e), y: v.y * p + 1060 * (1 - e)}), css = (m: {k: number; x: number; y: number}): React.CSSProperties => ({position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, transformOrigin: '0 0', transform: `translate(${m.x.toFixed(2)}px, ${m.y.toFixed(2)}px) scale(${m.k.toFixed(5)})`});
	const fond = plan(1.04 + (lent.z - 1) * 0.6, 0.4), milieu = plan(1 + (lent.z - 1) * 0.86, 0.72), devant = plan(z, 1, net), svg = (m: {k: number; x: number; y: number}) => `translate(${m.x.toFixed(2)} ${m.y.toFixed(2)}) scale(${m.k.toFixed(5)})`;
	// le tableau descend sous le titre ; sans titre, il est plus haut et plus grand
	const mots = titre && accent && titre.includes(accent) ? titre.replace(accent, `*${accent.trim()}*`) : titre || '', bt = titre ? basTitre(mots, 92, 210) : 0, kt = titre ? Math.min(1.06, (1130 - bt) / 740) : 1.1, tabY = titre ? bt + 92 : 300, tabL = 600 * kt, tabX = droite ? 58 : 1022 - tabL, envers = droite === RETOURNES.has(decor);
	const cache: Cache | null = tableau ? {droite, y: (850 - tabY) / kt, x: ((droite ? cx - 308 : cx + 308) - tabX) / kt, bord: (944 - tabX) / kt} : null;
	const cam = {z: fond.k, x: ((fond.x - 540) / fond.k + 540) * (envers ? -1 : 1), y: (fond.y - 960) / fond.k + 960};
	// le lieu, le tableau, le titre et lui sont faits de la même matière : celle que le client a choisie pour son présentateur (une chaîne en 2D l'a en 2D aussi)
	return (
		<EnMatiere m={A_PLAT ? 'plat' : ((personnage || personnageCourant) as Record<string, string> | null)?.matiere as Matiere | undefined}><TabCtx.Provider value={T}>
			<AbsoluteFill {...siClair(true)} style={{background: '#000', overflow: 'hidden'}}>
				<Argile viewBox="0 0 1080 1920" largeur={1080} hauteur={1920} fixe fond="#2a2036">
					<g data-decor="" transform={svg(fond)}><CamCtx.Provider value={cam}><g transform={envers ? 'translate(1080 0) scale(-1 1)' : undefined}><Lieu nom={decor} t={tl} h={heure} c={couleurs[0]} c2={couleurs[1]} /></g></CamCtx.Provider></g>
					{decor === 'mer' && <g data-decor="" transform={svg(milieu)}><Ponton /></g>}
					{tableau && <g transform={`${svg(milieu)} translate(${tabX.toFixed(1)} ${tabY.toFixed(1)}) scale(${kt.toFixed(4)})`}><CadreTableau T={T} /></g>}
				</Argile>
				{tableau && (
					<div data-gros-plan={z > 1.15 ? 1 : undefined} style={css(milieu)}>
						<div style={{position: 'absolute', left: tabX, top: tabY, width: 600, height: 640, transformOrigin: '0 0', transform: `scale(${kt.toFixed(4)})`}}>
							{titreTableau && <TitreTableau texte={titreTableau} />}
							<div style={{position: 'absolute', inset: 0}}><CacheCtx.Provider value={cache}>{children}</CacheCtx.Provider></div>
						</div>
					</div>
				)}
				<div data-gros-plan={z > 1.15 ? 1 : undefined} style={css(devant)}>
					<OmbreSol l={620} h={120} force={0.62} style={{left: cx - 310, top: 1826}} />
				</div>
				<Personnage config={personnage} pose={pose} expression={expression} regard={regard} cote={versTableau} x={cx} y={730} largeur={700} camera={devant} />
				{titre && <TitreHaut texte={mots.replace(/\s+/g, ' ')} y={210} taille={92} plaque={lch(FONDS[0])[0] < 0.45 ? FONDS[0] : '#33245c'} />}
				{sousTitres && <Bulle gauche={droite ? 40 : 432} largeur={droite ? 560 : 548} bas={BAS_ST} versX={droite ? 716 : 364} versY={1236} />}
			</AbsoluteFill>
		</TabCtx.Provider></EnMatiere>
	);
};
const TitreTableau: React.FC<{texte: string}> = ({texte}) => {
	const t = useTA(), T = useTableau(), px = Math.min(56, 520 / (largeurDe(texte, T.police, 100, 800, 1) / 100)), w = largeurDe(texte, T.police, px, 800, 1), k = entreA(t, 0.05, 0.4, 0, 1);
	return <div style={{position: 'absolute', left: 0, right: 0, top: 30, textAlign: 'center', fontFamily: T.police, fontWeight: 800, fontSize: px, lineHeight: 1, color: T.accent, letterSpacing: 1, whiteSpace: 'nowrap'}}>{insec(texte)}<svg width={w + 20} height={18} style={{position: 'absolute', left: 300 - w / 2 - 10, top: px + 6, overflow: 'visible'}}><path d={`M6 9Q${w * 0.3} 3 ${w * 0.55} 8T${w + 14} 6`} stroke={T.encre} strokeOpacity={0.75} strokeWidth={5} strokeLinecap="round" fill="none" pathLength={1} strokeDasharray="1 1.1" strokeDashoffset={(1 - k).toFixed(3)} /></svg></div>;
};

// ---------- ce qui s'écrit ou apparaît sur le tableau ----------
/** des lignes qui s'écrivent lettre à lettre, comme à la craie ou au feutre */
export const Ecrit: React.FC<{lignes: string[]; debut?: number; vitesse?: number; taille?: number; y?: number; accent?: number}> = ({lignes, debut = 0.2, vitesse = 26, taille = 58, y = 120, accent = -1}) => {
	const t = useTA(), T = useTableau(), libre = useLibre(), outil = T.ecran ? T.accent : T.genre === 'blanc' || T.genre === 'papier' ? T.encre : '#fffaf0', large = (x: string) => largeurDe(insec(x), T.police, 100, 800) / 100;
	// une phrase trop longue se coupe en deux ; puis le bloc prend la taille où chaque ligne se lit en entier, à côté de sa tête
	const L = lignes.flatMap((l, i) => { const m = l.split(' '); if (m.length < 2 || large(l) * taille < 680) return [{l, i}]; const c = m.slice(1).map((_, j) => Math.abs(large(m.slice(0, j + 1).join(' ')) - large(m.slice(j + 1).join(' ')))), j = c.indexOf(Math.min(...c)) + 1; return [{l: m.slice(0, j).join(' '), i}, {l: m.slice(j).join(' '), i}]; });
	const haut = Math.min(taille, ((612 - y) / L.length) / 1.32), pas = haut * 1.32, [x0] = libre(y + L.length * pas - haut * 0.24), px = Math.min(haut, ...L.map(({l}, j) => (libre(y + (j + 1) * pas - haut * 0.24)[1] - x0) / Math.max(0.1, large(l))));
	let reste = Math.max(0, (t - debut) * vitesse);
	return <>{L.map(({l, i}, j) => { const n = Math.min(l.length, Math.floor(reste)); reste -= l.length + (L[j + 1] && L[j + 1].i === i ? 1 : 4);
		return <div key={j} style={{position: 'absolute', left: x0, top: y + j * pas, whiteSpace: 'nowrap', fontFamily: T.police, fontWeight: 800, fontSize: px, lineHeight: 1.08, color: i === accent ? T.accent : T.encre}}>{insec(l.slice(0, n))}{n > 0 && n < l.length && <span style={{display: 'inline-block', width: px * 0.24, height: px * 0.74, marginLeft: 8, borderRadius: px * 0.12, background: `linear-gradient(90deg, ${melange(outil, '#ffffff', 0.5)}, ${outil} 45%, ${melange(outil, '#1c1030', 0.35)})`, transform: `rotate(${(28 + 16 * Math.sin(t * 40)).toFixed(1)}deg)`, boxShadow: '5px 8px 10px rgba(20,10,30,.35)'}} />}</div>; })}</>;
};
const FLECHES = /^[\u2190-\u21ff\u2794\u279c\u27a1\u27a4\u2192]\ufe0f?$/u;
/** ce qu'on pose devant le tableau : l'objet en 3D de la réserve, ou un signe modelé (une flèche, « = », « + ») */
const Chose: React.FC<{e: string; taille: number}> = ({e, taille}) => {
	const T = useTableau(), v = e.trim();
	if (fichierEmo(v)) return <div style={{position: 'relative', width: taille, height: taille, flex: 'none'}}><OmbreSol l={taille * 0.92} h={taille * 0.7} force={0.34} style={{left: taille * 0.12, top: taille * 0.3}} /><Emo e={v} taille={taille} /></div>;
	if (FLECHES.test(v)) return <Argile viewBox="-60 -60 120 120" largeur={taille} hauteur={taille} marge={12} style={{position: 'relative', flex: 'none'}}><path d="M-46 0H26M4 -30L42 0L4 30" stroke={T.accent} strokeWidth={24} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Argile>;
	const w = Math.max(1, largeurDe(v, T.police, 100, 800) / 100), px = Math.min(96, 112 / w); return <Argile viewBox="-60 -60 120 120" largeur={taille} hauteur={taille} marge={12} style={{position: 'relative', flex: 'none'}}><text x={0} y={px * 0.34} textAnchor="middle" fontFamily={T.police} fontWeight={800} fontSize={px} fill={T.accent}>{v}</text></Argile>;
};
/** un grand nombre modelé qui compte jusqu'à sa valeur */
export const GrosChiffre: React.FC<{valeur: number; avant?: string; apres?: string; legende?: string; debut?: number; duree?: number; y?: number; annee?: boolean}> = ({valeur, avant = '', apres = '', legende, debut = 0.2, duree = 1.2, y = 170, annee = estAnnee(valeur, avant, apres)}) => {
	const t = useTA(), T = useTableau(), libre = useLibre(), k = ressortA(t, debut, 200, 12);
	if (t < debut - 0.05) return null;
	const v = Math.round(valeur * entreA(t, debut, debut + duree, annee ? 0.9 : 0, 1, Easing.out(Easing.cubic))), dit = (n: number) => `${avant}${annee ? n : n.toLocaleString('fr-FR')}${apres}`.replace(/\s+/g, '\u00a0'), px = Math.min(230, 490 / (largeurDe(dit(valeur), T.police, 100, 800) / 100));
	const fini = t - debut - duree, coup = fini > 0 && fini < 0.3 ? 0.14 * Math.sin((fini / 0.3) * Math.PI) : 0, bord = T.genre === 'ardoise' || T.genre === 'chevalet' || T.ecran ? '#1d1433' : '#fffaf0', dessus = y - (px - 150) * 0.4, [x0, x1] = libre(dessus + px * 1.08 + 64);
	return <div style={{position: 'absolute', left: 0, right: 0, top: dessus, textAlign: 'center', transform: `scale(${(k * (1 + coup)).toFixed(4)})`}}>
		<Argile viewBox={`-300 0 600 ${(px * 1.08).toFixed(0)}`} largeur={600} hauteur={px * 1.08} marge={30} style={{position: 'relative'}}><text x={0} y={(px * 0.86).toFixed(1)} textAnchor="middle" fontFamily={T.police} fontWeight={800} fontSize={px.toFixed(1)} fill={T.accent} stroke={bord} strokeWidth={(px * 0.1).toFixed(1)} strokeLinejoin="round" style={{paintOrder: 'stroke'}}>{dit(v)}</text></Argile>
		{legende && <div style={{fontFamily: T.police, fontWeight: 800, fontSize: 46, lineHeight: 1.1, color: T.encre, marginTop: 10, padding: `0 ${600 - x1}px 0 ${x0}px`}}>{insec(legende)}</div>}
	</div>;
};
/** des objets en 3D qui sortent du tableau l'un après l'autre */
export const Emojis: React.FC<{liste: string[]; debut?: number; ecart?: number; taille?: number; y?: number}> = ({liste, debut = 0.2, ecart = 0.35, taille = [270, 220, 165][liste.length - 1] || 130, y = liste.length > 2 ? 170 : 130}) => {
	const t = useTA(), g = Math.min(20, 300 / liste.length), tl = Math.min(taille * 1.16, (580 - g * (liste.length - 1)) / Math.min(liste.length, 4));
	return <div style={{position: 'absolute', left: -20, right: -20, top: y - (tl - taille) / 2, display: 'flex', justifyContent: 'center', gap: g, flexWrap: 'wrap'}}>
		{liste.map((e, i) => { const u = t - debut - i * ecart, k = ressortA(t, debut + i * ecart, 220, 11); return <div key={i} style={{transform: `translateY(${(-6 * Math.sin(t * 2.1 + i * 1.3)).toFixed(2)}px) scale(${(u < 0 ? 0 : k).toFixed(4)}) rotate(${(Math.sin(t * 1.7 + i) * 4 + (1 - Math.min(1, k)) * (i % 2 ? 40 : -40)).toFixed(2)}deg)`}}><Chose e={e} taille={tl} /></div>; })}
	</div>;
};
const DEBUT_EMO = /^(\p{Extended_Pictographic}(?:\ufe0f|\u200d\p{Extended_Pictographic}|[\u{1f3fb}-\u{1f3ff}])*)\s*/u;
/** une liste qui arrive ligne à ligne : chaque ligne porte son objet en 3D (l'émoji qui la commence) ou une coche */
export const Liste: React.FC<{items: string[]; debut?: number; ecart?: number; y?: number; taille?: number}> = ({items, debut = 0.2, ecart = 0.8, y = 120, taille = 52}) => {
	const t = useTA(), T = useTableau(), libre = useLibre(), n = items.length, fin = Math.min(600, Math.max(useBas(), y + n * 88)), c = Math.min(112, (fin - y) / n - 10), pas = c + Math.max(10, Math.min(26, (fin - y - n * c) / n));
	return <div style={{position: 'absolute', left: 30, right: 24, top: y, display: 'grid', gap: pas - c}}>
		{items.map((x, i) => { const d = debut + i * ecart, k = ressortA(t, d, 200, 14), m = DEBUT_EMO.exec(x), e = m && fichierEmo(m[1]) ? m[1] : null, [x0, x1] = libre(y + i * pas + c - 8); if (t < d - 0.05) return <div key={i} style={{height: c}} />;
			return <div key={i} style={{display: 'flex', alignItems: 'center', gap: 20, height: c, paddingLeft: x0 - 40, paddingRight: Math.max(0, 576 - x1 - 16), transform: `translateX(${((1 - k) * -80).toFixed(1)}px)`}}>
				<div style={{transform: `scale(${k.toFixed(4)}) rotate(${(Math.sin(t * 1.6 + i * 2) * 4).toFixed(2)}deg)`}}>{e ? <Chose e={e} taille={c} /> : <Argile viewBox="-60 -60 120 120" largeur={c * 0.8} hauteur={c * 0.8} marge={14} style={{position: 'relative'}}><path d="M-34 4L-8 32L40 -30" stroke={T.accent} strokeWidth={24} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Argile>}</div>
				<Rang texte={e && m ? x.slice(m[0].length) : x} l={x1 - x0 - c + 6} h={c} taille={taille} /></div>; })}
	</div>;
};
/** le texte d'une ligne de la liste : une ligne, ou deux si elle est longue, à la taille qui tient dans sa place */
const Rang: React.FC<{texte: string; l: number; h: number; taille: number}> = ({texte, l, h, taille}) => {
	const T = useTableau(), w = largeurDe(insec(texte), T.police, 100, 800) / 100, mot = Math.max(...insec(texte).split(' ').map((m) => largeurDe(m, T.police, 100, 800) / 100)), une = Math.min(taille, l / w), deux = Math.min(taille, h / 2.16, l / Math.max(mot, w * 0.56)), px = une >= taille * 0.86 || une >= deux ? une : deux;
	return <span style={{fontFamily: T.police, fontWeight: 800, fontSize: px, color: T.encre, lineHeight: 1.05, width: l, whiteSpace: px === une ? 'nowrap' : 'normal'}}>{insec(texte)}</span>;
};
/** une photo (fichier dans medias/ de la vidéo) : un vrai tirage, tenu par une punaise */
export const Photo: React.FC<{src: string; legende?: string; debut?: number; rot?: number}> = ({src, legende, debut = 0.2, rot = -4}) => {
	const t = useTA(), k = ressortA(t, debut, 180, 12), h = Math.max(220, 360 - Math.max(0, 566 - useBas()));
	if (t < debut - 0.05) return null;
	return <div style={{position: 'absolute', left: 64, top: 84, width: 472, padding: '20px 20px 76px', boxSizing: 'border-box', background: 'linear-gradient(135deg, #ffffff, #f1ece1)', borderRadius: 4, boxShadow: '0 1px 0 #d8d0c0, 6px 10px 14px rgba(20,10,30,.34), 18px 30px 46px rgba(20,10,30,.26)', transform: `rotate(${(rot + 0.6 * Math.sin(t * 1.3)).toFixed(2)}deg) scale(${k.toFixed(4)})`, transformOrigin: '50% 0'}}>
		<Img src={staticFile(src)} style={{width: '100%', height: h, objectFit: 'cover', display: 'block'}} />
		{legende && <div style={{position: 'absolute', left: 12, right: 12, bottom: 18, textAlign: 'center', fontFamily: INSTRUMENT, fontWeight: 700, fontSize: 38, lineHeight: 1.05, color: '#2a2a2a'}}>{insec(legende)}</div>}
		<Argile viewBox="-30 -30 60 60" largeur={60} hauteur={60} marge={16} style={{left: 206, top: -26}}><circle cx={0} cy={0} r={20} fill="#d8343f" /><circle cx={0} cy={-3} r={11} fill="#e2574f" /></Argile>
	</div>;
};
/** deux colonnes face à face : « avant / après », « mythe / vrai », « lui / elle » */
export const Compare: React.FC<{gauche: {titre: string; texte: string; emoji?: string}; droite: {titre: string; texte: string; emoji?: string}; debut?: number; ecart?: number}> = ({gauche, droite, debut = 0.2, ecart = 0.9}) => {
	const t = useTA(), T = useTableau(), k0 = entreA(t, debut - 0.1, debut + 0.4, 0, 1), objet = Math.max(110, Math.min(212, 212 - (484 - useBas())));
	// les deux titres ont la même taille : la plus grande où le plus long tient dans sa colonne
	const tt = Math.min(60, 25000 / Math.max(...[gauche, droite].map((c) => largeurDe(insec(c.titre), T.police, 100, 800)))), tx = Math.min(50, 25000 / Math.max(...[gauche, droite].flatMap((c) => c.texte.split(/\s+/)).map((m) => largeurDe(m, T.police, 100, 800))));
	const col = (c: {titre: string; texte: string; emoji?: string}, d: number, i: number) => { const k = ressortA(t, d, 200, 13); if (t < d - 0.05) return <div key={i} />;
		return <div key={i} style={{textAlign: 'center', display: 'grid', justifyItems: 'center', alignContent: 'start', transform: `scale(${k.toFixed(4)})`}}>{c.emoji && <div style={{transform: `rotate(${(4 * Math.sin(t * 1.8 + i * 2)).toFixed(2)}deg)`, marginBottom: 14}}><Chose e={c.emoji} taille={objet} /></div>}<div style={{fontFamily: T.police, fontWeight: 800, fontSize: tt, lineHeight: 1.05, color: T.accent}}>{insec(c.titre)}</div><div style={{fontFamily: T.police, fontWeight: 800, fontSize: tx, color: T.encre, marginTop: 8, lineHeight: 1.08}}>{insec(c.texte)}</div></div>; };
	return <div style={{position: 'absolute', left: 24, right: 24, top: 124, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20}}>{col(gauche, debut, 0)}{col(droite, debut + ecart, 1)}<div style={{position: 'absolute', left: '50%', top: 0, width: 7, height: (218 + objet) * k0, marginLeft: -3, borderRadius: 4, background: T.encre, opacity: 0.5}} /></div>;
};
