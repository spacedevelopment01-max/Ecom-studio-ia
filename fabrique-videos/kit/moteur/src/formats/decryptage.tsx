// Clap 3.29, refait en 3.34 : le style « Le décryptage » (`decryptage`), noir et or : une règle, une institution ou un événement public expliqué avec
// ses pièces. Tout y est une vraie matière : le marbre noir, le cuir noir ou grenat, des lettres et des plaques de laiton, du papier officiel, un panneau à
// palettes, une assemblée, un livre, une grande porte. Aucune lueur : c'est le métal qui prend la lumière, et elle bouge avec la caméra.
// Un cadre fixe (le sujet en haut, les chapitres et la source de chaque image en bas), et des plans qui montrent.
// Dans plans.tsx :  import {PlanDecryptage, …} from '../formats/decryptage';
// Recette : recettes/styles/decryptage.md. Exemple complet : exemples/styles/decryptage.tsx.
// Chaque composant prend son temps dans le plan (0 = début du plan), avec useT(). Les visages ne sont jamais touchés.
import React, {createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {AbsoluteFill, Easing, Img, continueRender, delayRender, staticFile} from 'remotion';
import {media, useT} from './base';
import {attendreImages, imagePrete} from '../pate';
import {colorer, toileDe} from '../relief';
import {PIECES} from '../pieces';
import {CoupDeTampon, Mots, Toile} from '../toile';
import {Maquette, regarder, sommet, useLieu, type VueDuCiel} from '../maquette';
import {adressePapier, adressesOutil, auHasard, feuille, graineDe, ombreFeuille, outil, plis, uneToile, type Pinceau} from '../papiers';
import {cadreMetal, couper, fondre, graver, laqueNoire, lettres, lettresVives, lier, marge, mesurer, plaqueGravee, plaqueMetal, refletDe, tenir, vis, type Ecriture, type Fonte, type Gravure, type LettresVives, type PieceMetal} from '../metal';
import {pose, secousse, useArrivee, useDureePlan} from '../vie';

/* ---------- les couleurs et les polices du style (toujours les mêmes : c'est la signature du décryptage) ---------- */
export const DEC = {or: '#d9b25f', orVif: '#f3d58c', orSombre: '#7a6230', nuit: '#060607', creme: '#efe6d2',
	serre: 'Oswald, Impact, sans-serif', serif: 'Caladea, Georgia, serif', texte: 'Inter, sans-serif'};
const {or: OR, orVif: OR_VIF, orSombre: OR_SOMBRE, nuit: NUIT, creme: CREME, serre: SERRE, serif: SERIF, texte: TEXTE} = DEC;
const ENCRE = '#1c150d';

let polices: Promise<void> | null = null;
const chargerPolices = () => polices || (polices = Promise.all([
	new FontFace('Oswald', `url(${staticFile('polices/Oswald-variable.ttf')})`, {weight: '200 700'}).load(),
	new FontFace('Caladea', `url(${staticFile('polices/Caladea-700.ttf')})`, {weight: '700'}).load(),
	new FontFace('Caladea', `url(${staticFile('polices/Caladea-700-italique.ttf')})`, {weight: '700', style: 'italic'}).load(),
].map((p) => p.then((f) => { (document.fonts as any).add(f); }).catch(() => {}))).then(() => {}));
const usePret = () => {
	const [pret, setPret] = useState(false);
	const [h] = useState(() => delayRender('décryptage : polices'));
	useEffect(() => { chargerPolices().then(() => { setPret(true); requestAnimationFrame(() => continueRender(h)); }); }, [h]);
	return pret;
};

/* ---------- temps : courbes et images clés ---------- */
export type V3 = [number, number, number];
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const doux = Easing.inOut(Easing.cubic);
/** de 0 à 1 entre a et b, adouci */
export const prog = (t: number, a: number, b: number) => doux(clamp((t - a) / (b - a)));
/** images clés de la caméra : kf(t, [[t0, [x,y,z]], [t1, [x,y,z]], …]) */
export function kf(t: number, cles: [number, V3][]): V3 {
	if (t <= cles[0][0]) return cles[0][1];
	for (let i = 0; i < cles.length - 1; i++) {
		const [a, va] = cles[i], [b, vb] = cles[i + 1];
		if (t <= b) { const k = doux((t - a) / (b - a)); return [va[0] + (vb[0] - va[0]) * k, va[1] + (vb[1] - va[1]) * k, va[2] + (vb[2] - va[2]) * k]; }
	}
	return cles[cles.length - 1][1];
}

/* ---------- les matières et la façon dont une pièce se pose ---------- */
const ADR = (n: string) => staticFile(`objets/${n}.webp`);
/** `film` : ce plan ouvre la vidéo : sa pièce est déjà là, à l'image 0 */
const Arrivee = createContext<{premier: boolean; sens: number}>({premier: false, sens: 1});
/** le temps d'une pièce qui doit déjà être posée à la première image de la vidéo */
const useDepart = () => { const t = useT(), {premier} = useContext(Arrivee); return premier ? t + 1.2 : t; };
/** le fond d'un plan : une vraie matière, vue d'en haut */
const Fond: React.FC<{nom: 'marbre' | 'cuir' | 'grenat'}> = ({nom}) => <Img src={ADR(`bureau-dec_${nom}`)} style={{position: 'absolute', left: -40, top: -71, width: 1160, height: 2062}} />;
type Geste = 'tombe' | 'pose' | 'gauche' | 'droite' | 'bas' | 'aucun';
/** une pièce peinte une fois : (x, y) = son milieu ; elle arrive à `a` avec du poids, et s'en va à `fin` */
const Pose: React.FC<{p: PieceMetal; x: number; y: number; t: number; a?: number; fin?: number; geste?: Geste; angle?: number; haut?: number; duree?: number; pivot?: string; /** repeint la pièce quand `cran` change (son reflet a bougé) */ vive?: (g: Pinceau) => void; cran?: string; children?: React.ReactNode}> = ({p, x, y, t, a = 0, fin = 999, geste = 'pose', angle = 0, haut = 1, duree, pivot, vive, cran = '', children}) => {
	const u = t - a; if (u < 0 || t > fin + 0.28) return null;
	const D = duree || (geste === 'tombe' ? 0.2 : geste === 'pose' ? 0.32 : 0.5), k = clamp(u / D), v = u - D, part = Math.pow(clamp((t - fin) / 0.28), 2); let dx = 0, dy = 0, z = 1, o = 1, r = angle;
	if (geste === 'tombe') { z = 1 + 1.15 * haut * (1 - Math.pow(k, 2.2)) + (v > 0 ? 0.035 * Math.exp(-v / 0.09) * Math.cos(v * 34) : 0); o = clamp(u / 0.07); }
	else if (geste === 'pose') { const e = 1 - pose(k); z = 1 + 0.14 * haut * e; dy = -46 * haut * e; o = clamp(u / 0.09); }
	else if (geste !== 'aucun') { const e = 1 - pose(k); if (geste === 'bas') dy = (1920 - y + p.h) * e; else { dx = (geste === 'gauche' ? -1 : 1) * (p.l + 400) * e; r += (geste === 'gauche' ? -5 : 5) * e; } }
	const L = p.c.width, H = p.c.height, ox = p.x + p.l / 2, oy = p.y + p.h / 2, bouge = z !== 1 || dx || dy || r;
	return (
		<div style={{position: 'absolute', left: Math.round(x - ox), top: Math.round(y - oy), width: L, height: H, opacity: o * (1 - part), transformOrigin: pivot || `${ox}px ${oy}px`, transform: bouge || part ? `translate(${dx.toFixed(1)}px, ${(dy + 60 * part).toFixed(1)}px) rotate(${r.toFixed(3)}deg) scale(${z.toFixed(4)})` : undefined}}>
			<Toile local x={0} y={0} l={L} h={H} cle={p.cle + cran} peindre={(g) => (vive ? vive(g) : g.drawImage(p.c, 0, 0))} />{children}
		</div>
	);
};
/** quatre vis qui se vissent l'une après l'autre dans les coins d'une plaque de l × h */
const Vis: React.FC<{l: number; h: number; ox: number; oy: number; r: number; u: number; graine: number}> = ({l, h, ox, oy, r, u, graine}) => {
	const d = r * 1.95; return <>{[[d, d], [l - d, d], [d, h - d], [l - d, h - d]].map(([X, Y], i) => { const k = pose((u - 0.22 - i * 0.07) / 0.5); return u > 0.22 + i * 0.07 && <div key={i} style={{position: 'absolute', left: ox + X - r - 4, top: oy + Y - r - 4, width: 2 * r + 8, height: 2 * r + 8, transform: k < 1 ? `rotate(${((1 - k) * -640).toFixed(0)}deg) scale(${(1 + 0.9 * (1 - k)).toFixed(3)})` : undefined}}><Toile local x={0} y={0} l={2 * r + 8} h={2 * r + 8} cle={`vis|${r}|${graine}|${i}`} peindre={(g) => vis(g, r + 4, r + 4, r, 'laiton', auHasard(graine * 7 + i) * 3.1)} /></div>; })}</>;
};
const texteDe = (G: Gravure[], l: number, h: number, x: number, y: number) => G.map((q, i) => { const c = (q.aligne || 'centre') === 'centre', w = mesurer(q.texte, q.e).l; return <Mots key={i} x={x - l / 2 + (c ? q.x : q.aligne === 'droite' ? q.x - w / 2 : q.x + w / 2)} y={y - h / 2 + q.y - q.e.taille * 0.36} texte={q.texte} police={q.e.police} taille={q.e.taille} graisse={q.e.graisse || 600} />; });
/** une plaque de métal gravée, vissée si `r` > 0 : (x, y) = son milieu */
const Plaque: React.FC<{t: number; a?: number; fin?: number; x: number; y: number; l: number; h: number; G: Gravure[]; f?: Fonte & {rayon?: number}; r?: number; geste?: Geste; angle?: number}> = ({t, a = 0, fin = 999, x, y, l, h, G, f, r = 0, geste = 'pose', angle = 0}) => {
	if (t < a || t > fin + 0.28) return null; const graine = graineDe(G.map((q) => q.texte).join()) % 97, p = plaqueGravee(l, h, G, {ep: 9, biseau: 4, brosse: 0.8, ombre: 16, rayon: 5, ...f});
	return <><Pose p={p} x={x} y={y} t={t} a={a} fin={fin} geste={geste} angle={angle}>{r > 0 && <Vis l={p.l} h={p.h} ox={p.x} oy={p.y} r={r} u={t - a} graine={graine} />}</Pose>{t < fin && texteDe(G, l, h, x, y)}</>;
};
/** l'écriture des plaques et des lettres : la même partout */
const ecrire = (taille: number, graisse = 600, serre = Math.round(taille * 0.07)): Ecriture => ({police: SERRE, taille, graisse, serre});
/** une petite plaque à la taille de son texte */
const plaqueDe = (texte: string, taille: number, max = 900, marges = 34) => { const e = tenir(texte, ecrire(taille), max - 2 * marges), m = mesurer(texte, e), l = Math.round(m.l + 2 * marges), h = Math.round(m.haut + taille * 0.92); return {l, h, G: [{texte, x: l / 2, y: (h + m.haut) / 2, e}] as Gravure[]}; };
/** les mêmes lignes, mais de longueurs voisines : jamais un mot tout seul sur la dernière */
const equilibrees = (texte: string, e: Ecriture, largeur: number) => { const L = couper(texte, e, largeur); if (L.length < 2) return L; let bon = L; for (let l = largeur - 20; l > largeur * 0.45; l -= 20) { const q = couper(texte, e, l); if (q.length > L.length || q.some((z) => z.l > l)) break; bon = q; } return bon; };
/** des mots en lettres de laiton posées une à une, ligne par ligne : `y` = le haut des capitales de la première ligne */
const MotsDeLaiton: React.FC<{t: number; a: number; fin?: number; texte: string; e: Ecriture; largeur: number; x?: number; y: number; pas?: number; f?: Fonte; gauche?: boolean; ecart?: number}> = ({t, a, fin = 999, texte, e, largeur, x = 540, y, pas = 1.2, f, gauche, ecart = 0.075}) => {
	const L = couper(texte, e, largeur), haut = mesurer('H', e).haut, F: Fonte = {ep: Math.max(3, e.taille * 0.075), biseau: Math.max(2.4, e.taille * 0.05), ombre: e.taille * 0.12, brosse: 0.12, ...f}; let n = 0;
	return <>{L.map((q, j) => q.mots.map((m, i) => { const p = lettres(m.texte, e, F), dep = a + ecart * n++; return <Pose key={`${j}|${i}`} p={p} t={t} a={dep} fin={fin} geste="tombe" haut={0.55} x={(gauche ? x : x - q.l / 2) + m.x + p.l / 2} y={y + j * e.taille * pas + p.h / 2} />; }))}
		{t >= a && t < fin && <Mots x={gauche ? x + Math.max(...L.map((q) => q.l)) / 2 : x} y={y + haut / 2 + ((L.length - 1) * e.taille * pas) / 2} texte={L.map((q) => q.mots.map((m) => m.texte).join(' ')).join('\n')} police={SERRE} taille={e.taille} graisse={e.graisse} pas={pas} />}</>;
};

/* ---------- le cadre (toujours là) ---------- */
export type CadreDec = {
	/** le sujet, écrit en haut de la première à la dernière image (« L'ARTICLE 49.3 ») */
	sujet: string;
	/** les chapitres de la vidéo (3 à 6, deux mots au plus chacun) : leur barre avance en bas */
	chapitres: string[];
};
const Cadre: React.FC<CadreDec & {chapitre: number; image: number; tag?: string; credit: string}> = ({sujet, chapitres, chapitre, image, tag, credit}) => {
	const {premier} = useContext(Arrivee), t = useT(), haut = laqueNoire(1008, 74, {filet: 4, vis: 7, ep: 8, ombre: 18}), bas = laqueNoire(1008, 116, {filet: 4, vis: 7, graine: 3, ep: 8, ombre: 18});
	const e = ecrire(26, 600, 5), lt = tag ? Math.round(mesurer(tag, e).l) + 40 : 0, L = 924, pas = L / chapitres.length;
	return (
		<>
			<Pose p={haut} x={540} y={188} t={1} geste="aucun" />
			<div style={{position: 'absolute', left: 78, right: tag ? 1080 - 1004 + lt + 26 : 78, top: 165, fontFamily: SERRE, fontWeight: 500, fontSize: 30, letterSpacing: 6, color: OR, whiteSpace: 'nowrap', overflow: 'hidden'}}>
				DÉCRYPTAGE <span style={{color: OR_SOMBRE}}>//</span> <span style={{color: CREME}}>{sujet}</span>
			</div>
			{tag && <Plaque t={premier ? 9 : t} x={1008 - lt / 2 - 4} y={186} l={lt} h={44} G={[{texte: tag, x: lt / 2, y: 33, e}]} f={{ep: 4, ombre: 7, biseau: 3}} geste="droite" />}
			<Pose p={bas} x={540} y={1590} t={1} geste="aucun" />
			<Toile x={70} y={1540} l={940} h={30} cle={`barres|${chapitres.length}|${chapitre}`} peindre={(g) => chapitres.forEach((_, i) => { const x = 78 + i * pas, l = Math.round(pas - 10); if (i <= chapitre) { const p = plaqueMetal(l, 9, {metal: i === chapitre ? 'laiton' : 'bronze', ep: 3, biseau: 2, ombre: 4, brosse: 0.2, rayon: 2}); g.drawImage(p.c, x - p.x, 1551 - p.y); } else { g.fillStyle = '#030302'; g.fillRect(x, 1551, l, 10); g.fillStyle = 'rgba(217,178,95,.42)'; g.fillRect(x, 1560, l, 1.6); } })} />
			<div style={{position: 'absolute', left: 78, width: L, top: 1569, display: 'flex'}}>
				{chapitres.map((c, i) => <div key={c} style={{width: pas - 10, marginRight: 10, fontFamily: SERRE, fontWeight: 500, fontSize: chapitres.length > 5 ? 15 : 18, letterSpacing: 2, color: i === chapitre ? OR_VIF : 'rgba(239,230,210,.5)', whiteSpace: 'nowrap', overflow: 'hidden'}}>{String(i + 1).padStart(2, '0')} · {c}</div>)}
			</div>
			<div style={{position: 'absolute', left: 78, right: 78, top: 1609, display: 'flex', justifyContent: 'space-between', gap: 20, fontFamily: TEXTE, fontSize: 17, letterSpacing: 1.2, color: 'rgba(239,230,210,.66)'}}>
				<span style={{overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis'}}>{credit}</span><span style={{fontFamily: SERRE, letterSpacing: 4, color: OR, whiteSpace: 'nowrap'}}>IMAGE {String(image).padStart(4, '0')}</span>
			</div>
		</>
	);
};
/**
 * Un plan du décryptage : le contenu, puis le cadre par-dessus (le titre du sujet en haut, l'étiquette du plan, les chapitres et leur barre,
 * la source de l'image et le numéro d'image).
 * `credit` est obligatoire : la source de ce qu'on voit (« Photo : auteur, licence, Wikimedia Commons », « Source : … »,
 * « Illustration : Clap »).
 */
export const PlanDecryptage: React.FC<CadreDec & {chapitre: number; image: number; tag?: string; credit: string; children: React.ReactNode}> = ({children, ...cadre}) => {
	const t = useT(), pret = usePret(), d = useDureePlan(), {k, sens, premier} = useArrivee(0.5), ici = useMemo(() => ({premier, sens}), [premier, sens]);
	if (!pret) return <AbsoluteFill style={{background: NUIT}} />;
	// la caméra glisse au-dessus de la table, par points entiers : la matière et ce qui est posé dessus bougent ensemble
	const long = Math.min(1, t / Math.max(2.5, Math.min(d, 9))), x = Math.round(sens * (38 * (1 - k) - 9 * long)), y = Math.round(-15 * long);
	return (
		<Arrivee.Provider value={ici}>
			<AbsoluteFill style={{background: NUIT, overflow: 'hidden'}}>
				<AbsoluteFill style={x || y ? {transform: `translate(${x}px, ${y}px)`} : undefined}>{children}</AbsoluteFill>
				<Cadre {...cadre} />
			</AbsoluteFill>
		</Arrivee.Provider>
	);
};

/** l'enjeu à l'écran : des lettres de laiton posées sur une plaque de laque noire ; il arrive à `a` et repart à `b` */
export const TitreDec: React.FC<{a?: number; b?: number; texte: string; sous?: string; y?: number; taille?: number}> = ({a = 0, b = 999, texte, sous, y = 270, taille = 74}) => {
	const t = useT(); if (t < a || t > b + 0.3) return null;
	const net = texte.replace(/\*/g, ''), e = ecrire(taille, 700, 3), L = equilibrees(net, e, 850), haut = mesurer('H', e).haut, pas = 1.2, l = Math.round(Math.max(...L.map((q) => q.l)) + 88), h = Math.round(haut + (L.length - 1) * taille * pas + 60), p = laqueNoire(l, h, {filet: 6}), s = sous ? plaqueDe(sous, 28, 900) : null;
	return (
		<>
			<Pose p={p} x={540} y={y + h / 2} t={t} a={a} fin={b} />
			<MotsDeLaiton t={t} a={a + 0.14} fin={b} texte={net} e={e} largeur={Math.max(...L.map((q) => q.l)) + 1} y={y + 30} pas={pas} />
			{s && <Plaque t={t} a={a + 0.4} fin={b} x={540} y={y + h + 18 + s.h / 2} {...s} />}
		</>
	);
};

/* ---------- le lieu vu du ciel : la vraie photo, et ses vrais bâtiments qui sortent de terre, en laiton ---------- */
/** où la caméra garde le lieu sur l'écran : au-dessus de sa plaque */
const MILIEU = 850;
/**
 * `lieu` : le nom court donné par outils/lieu.py (medias/carte/<lieu>.json) : en France, les vrais bâtiments, à leur vraie forme.
 * Sans `lieu` (l'ancienne façon) : `image` (une photo du ciel, outils/carte.py), `contour` (les points du lieu sur cette image) et `centre`.
 * `contour` marche aussi avec `lieu`, hors de France : le lieu sort de terre d'un seul bloc ; sans contour, un repère de laiton se plante au milieu.
 */
export const CarteDuCiel: React.FC<{lieu?: string; image?: string; contour?: [number, number][]; centre?: [number, number]; taille?: number; nom: string; sous?: string; d?: number}> = ({lieu, image, contour, centre, taille, nom, sous, d = 3}) => {
	const t = useT(), {premier} = useContext(Arrivee), fiche = useLieu(lieu ? media(`medias/carte/${lieu}.json`) : null), u = media(lieu ? `medias/carte/${lieu}.jpg` : image || 'medias/carte/lieu.jpg'), loin = lieu ? media(`medias/carte/${lieu}-loin.jpg`) : null, [, vu] = useState(0), im = imagePrete(u);
	useLayoutEffect(() => { if (!im) attendreImages([u], () => vu((n) => n + 1)); });
	const L = im ? im.naturalWidth : 2048, HI = im ? im.naturalHeight : 2048, e0 = lieu || !taille ? 1 : L / taille, C: [number, number] = centre ? [centre[0] * e0, centre[1] * e0] : fiche ? [fiche.cote / 2, fiche.cote / 2] : [L / 2, HI / 2];
	const M = useMemo(() => { const p = contour?.map(([x, y]) => [x * e0, y * e0] as [number, number]), r = p ? Math.max(...p.map(([x, y]) => Math.hypot(x - C[0], y - C[1]))) : 0; return p ? {metre: r / 60, rayon: r, batiments: [{h: 17, p}], loin: 4} : fiche ? {metre: fiche.metre, rayon: fiche.rayon, batiments: fiche.batiments, loin: fiche.loin, flou: fiche.flou} : lieu ? null : {metre: 1, rayon: 0, batiments: [], loin: 4}; }, [fiche, lieu, L, contour?.join()]);
	const ta = premier ? t + 2 : t, e = tenir(nom, ecrire(50, 700, 3), 800), en = mesurer(nom, e), es = sous ? tenir(sous, ecrire(26, 500, 4), 800) : null, l = Math.round(Math.max(en.l, es ? mesurer(sous!, es).l : 0) + 84), h = Math.round(en.haut + (sous ? 118 : 72)), py = 1172;
	const k = prog(t, 0, d + 0.5), plonge = premier ? 0 : 1 - pose(t / 0.95), haut = M && M.batiments.length ? Math.max(...M.batiments.map((b) => b.h)) * M.metre : 0, r = M && M.rayon ? M.rayon : 200;
	// un lieu bas et étendu est un peu relevé (jamais plus de 1,7 fois) ; une tour reste à sa vraie hauteur, et la caméra recule pour la garder entière
	const forcer = haut ? clamp((0.30 * r) / haut, 1, 1.7) : 1, zoom = Math.min(2.6, 372 / Math.max(r, haut * forcer * 0.72)) * (0.94 + 0.20 * k - 0.24 * plonge), tour = -20 + 26 * k - 14 * plonge + Math.sin(t * 0.55) * 1.4, pente = 40 + 11 * k - 18 * plonge, y = MILIEU + Math.min(170, 0.34 * haut * forcer * zoom), vue: VueDuCiel = {zoom, tour, pente, x: 540, y};
	const voir = regarder(vue, C[0], C[1]), S = M ? sommet(M, forcer) : null, monte = (i: number) => (premier ? 0.62 : 0.06) + (premier ? 0.38 : 0.94) * pose((t - 0.06 * Math.min(i, 10)) / (premier ? 1.5 : 1.15)), m = S ? voir(S.x, S.y, S.z * monte(0)) : voir(C[0], C[1], 0), tige = pose((ta - 0.55) / 0.5);
	return (
		<AbsoluteFill style={{background: NUIT, overflow: 'hidden'}}>
			{im && M && <Maquette image={u} loin={loin} largeur={L} hauteur={HI} centre={C} lieu={M} vue={vue} monte={monte} forcer={forcer} cle={lieu || image || ''} />}
			<svg width={1080} height={1200} style={{position: 'absolute', left: 0, top: 0}}>
				{tige > 0 && [['rgba(0,0,0,.45)', 7, 5], ['#7c571d', 6, 0], ['#f2d58f', 2.2, -1.2]].map(([c, w, o]) => <line key={c} x1={150 + (o as number)} y1={py} x2={150 + (m.x - 150) * tige + (o as number)} y2={py + (m.y - py) * tige} stroke={c as string} strokeWidth={w as number} strokeLinecap="round" />)}
				{tige >= 0.98 && <g transform={`translate(${m.x.toFixed(1)} ${m.y.toFixed(1)}) scale(${S ? 1 : 1.7})`}><circle cx={5} cy={8} r={15} fill="rgba(0,0,0,.45)" /><circle r={14} fill="#a87a30" /><circle cx={-1.5} cy={-2} r={11} fill="#dcb35c" /><circle cx={-4.5} cy={-5.5} r={4.2} fill="#fff3cf" /></g>}
			</svg>
			{/* le bout de la photo, tout au loin, reste dans l'ombre */}
			<div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 330, background: `linear-gradient(180deg, ${NUIT} 0%, rgba(6,6,7,.82) 30%, rgba(6,6,7,0) 100%)`}} />
			<Pose p={laqueNoire(l, h, {filet: 5, vis: 7})} x={70 + l / 2} y={py + h / 2} t={ta} a={0.25} geste="gauche" />
			<MotsDeLaiton t={ta} a={0.5} texte={nom} e={e} largeur={820} x={112} y={py + 36} gauche />
			{sous && es && ta > 0.7 && <div style={{position: 'absolute', left: 112, top: py + 36 + en.haut + 16, fontFamily: SERRE, fontWeight: 500, fontSize: es.taille, letterSpacing: es.serre, color: CREME, whiteSpace: 'nowrap', lineHeight: 1.2}}>{sous}</div>}
		</AbsoluteFill>
	);
};

/* ---------- le grand numéro (« 49.3 », « ARTICLE 16 ») : des lettres de laiton massif qui tombent sur le marbre ---------- */
/** la lampe tourne lentement : le reflet glisse sur le métal */
const lampe = (t: number): [number, number] => [Math.sin(t * 1.15 - 0.9), 0.35 * Math.cos(t * 0.8)];
const LettreVive: React.FC<{p: LettresVives; x: number; y: number; t: number; a: number; lum: [number, number]}> = ({p, x, y, t, a, lum}) => { const [dx, dy] = lum.map((v) => Math.round(v * 26) / 26); return <Pose p={p} vive={(g) => p.eclairer(g, dx, dy)} cran={`${dx}|${dy}`} x={x} y={y} t={t} a={a} geste="tombe" />; };
export const GrandNumero: React.FC<{texte: string; sous?: string; sous2?: string; a?: number; taille?: number}> = ({texte, sous, sous2, a = 0.6, taille}) => {
	const t = useT(), u = useDepart(), e = tenir(texte, {police: SERRE, taille: taille || Math.min(430, Math.floor(2100 / Math.max(3, texte.length))), graisse: 700, serre: 6}, 930), m = mesurer(texte, e), parts = texte.length > 6 || texte.includes(' ') ? texte.split(/(?<= )/) : [...texte], F: Fonte = {ep: Math.round(e.taille * 0.075), biseau: Math.round(e.taille * 0.03), ombre: Math.round(e.taille * 0.09), brosse: 0.3};
	const s1 = sous ? tenir(sous, ecrire(50, 700, 5), 760) : null, s2 = sous2 ? tenir(sous2, ecrire(27, 600, 4), 760) : null, l = Math.round(Math.max(s1 ? mesurer(sous!, s1).l : 0, s2 ? mesurer(sous2!, s2).l : 0) + 130), h = s1 && s2 ? 156 : 104, G: Gravure[] = [], y = 790, dt = u - 0.2 - 0.11 * (parts.length - 1); let av = '';
	if (s1) G.push({texte: sous!, x: l / 2, y: s2 ? 78 : 70, e: s1}); if (s2) G.push({texte: sous2!, x: l / 2, y: s1 ? 122 : 64, e: s2});
	return (
		<AbsoluteFill>
			<Fond nom="marbre" />
			<AbsoluteFill style={{transform: secousse(dt, 0.7) || undefined}}>
				{parts.map((c, i) => { const net = c.trimEnd(), x = mesurer(av + net, e).l - mesurer(net, e).l; av += c; const p = lettresVives(net, e, F); return <LettreVive key={i} p={p} x={540 - m.l / 2 + x + p.l / 2} y={y} t={u} a={0.11 * i} lum={lampe(t)} />; })}
			</AbsoluteFill>
			{u > 0.05 && <Mots x={540} y={y} texte={texte} police={SERRE} taille={e.taille} graisse={700} />}
			{G.length > 0 && <Plaque t={t} a={a} x={540} y={1130 + h / 2} l={l} h={h} G={G} f={{ep: 11, biseau: 5, ombre: 20}} r={12} />}
		</AbsoluteFill>
	);
};

/* ---------- le texte officiel, ses mots surlignés pour de vrai, puis le tampon ---------- */
/** un morceau du texte : [texte] ou [texte, a] (surligné à `a` secondes) */
export type Morceau = [string, number?];
type Bout = {texte: string; x: number; l: number; m: number};
/** met le texte en lignes ; chaque mot se souvient de son morceau */
const composer = (M: Morceau[], police: string, largeur: number): Bout[][] => {
	const g = uneToile('mesure-metal', 4, 4, () => undefined).getContext('2d')!; g.font = police; (g as unknown as {letterSpacing: string}).letterSpacing = '0px'; const mots: {c: string; m: number}[][] = []; let ici: {c: string; m: number}[] = [];
	for (const q of M.flatMap(([x], m) => [...lier(x)].map((c) => ({c, m})))) if (q.c === ' ' || q.c === '\n') { if (ici.length) mots.push(ici); ici = []; } else ici.push(q); if (ici.length) mots.push(ici);
	const W = (x: string) => g.measureText(x).width, esp = W(' '), R: Bout[][] = [[]]; let x = 0;
	for (const w of mots) { const l = W(w.map((q) => q.c).join('')); if (x > 0 && x + l > largeur) { R.push([]); x = 0; } for (let i = 0; i < w.length;) { let j = i; while (j < w.length && w[j].m === w[i].m) j++; const av = W(w.slice(0, i).map((q) => q.c).join('')); R[R.length - 1].push({texte: w.slice(i, j).map((q) => q.c).join(''), x: x + av, l: W(w.slice(0, j).map((q) => q.c).join('')) - av, m: w[i].m}); i = j; } x += l + esp; }
	return R;
};
/** un coin de laiton plié sur l'angle d'une feuille (0 en haut à gauche, puis dans le sens des aiguilles) */
const coinDeLaiton = (c: number, i: number): PieceMetal => { const f: Fonte = {ep: 5, biseau: 3, ombre: 9, brosse: 0.6}, M = marge(f), cle = `coin|${c}|${i}`; return {cle, c: uneToile(cle, c + M.g + M.d, c + M.h + M.b, (g) => { const a = toileDe(g.canvas.width, g.canvas.height), x = a.getContext('2d', {willReadFrequently: true})!, P = [[0, 0], [c, 0], [c, c], [0, c]]; x.fillStyle = '#fff'; x.beginPath(); [P[i], P[(i + 1) % 4], P[(i + 3) % 4]].forEach(([X, Y], k) => (k ? x.lineTo(X + M.g, Y + M.h) : x.moveTo(X + M.g, Y + M.h))); x.closePath(); x.fill(); g.drawImage(fondre(a, f), 0, 0); }), x: M.g, y: M.h, l: c, h: c}; };
const SURLIGNEUR = '#f7cf45', PAS_FEUTRE = 9;
/**
 * Le texte exact (loi, article, décision), recopié mot pour mot de sa source officielle ; seuls quelques mots se surlignent,
 * au moment où la voix les dit. `tampon` : un mot qui tombe comme un coup de tampon (« SANS VOTE »), à poser avec le son
 * `tampon` au même instant.
 */
export const TexteOfficiel: React.FC<{numero: string; titre: string; morceaux: Morceau[]; tampon?: {texte: string; a: number}; taille?: number}> = ({numero, titre, morceaux, tampon, taille}) => {
	const t = useT(), u = useDepart(), L = 944, marges = 66, avant = useRef<number[]>([]);
	// l'en-tête : le numéro en grand, le nom du texte à côté ; s'il n'a plus la place d'être lu, il passe dessous
	const en = tenir(numero, {police: SERRE, taille: 126, graisse: 700, serre: 0}, L - 2 * marges), ln = mesurer(numero, en).l, cote = L - 2 * marges - ln - 30, dessous = cote < 60 || tenir(titre, ecrire(40, 500, 5), cote).taille < 28, et = tenir(titre, ecrire(40, 500, 5), dessous ? L - 2 * marges : cote), tete = dessous ? 290 : 232;
	// un texte court s'écrit gros, un texte long plus petit : la feuille s'arrête toujours au-dessus des sous-titres
	const page = useMemo(() => { for (let q = taille || 80; ; q -= 2) { const T = composer(morceaux, `700 ${q}px ${SERIF}`, L - 2 * marges), h = tete + T.length * q * 1.42 + (tampon ? 150 : 62); if (h <= (taille || q < 50 ? 1090 : 860) || q <= 26) return {q, T, h: Math.round(h)}; } }, [morceaux.map((m) => m[0]).join('|'), taille, tete, !tampon]);
	const {q, T, h} = page, pas = q * 1.42, y0 = Math.round(268 + Math.max(0, 1090 - h) * 0.42), X = marges, Y = tete + q * 1.02;
	// chaque passage surligné : ses bandes, une par ligne, et combien le feutre en a déjà couvert
	const S = morceaux.map((m, i) => { if (m[1] === undefined) return null; const B = T.flatMap((ligne, j) => { const Q = ligne.filter((b) => b.m === i); return Q.length ? [{j, x: Q[0].x - 7, l: Q[Q.length - 1].x + Q[Q.length - 1].l - Q[0].x + 14}] : []; }), long = B.reduce((s, b) => s + b.l, 0), d = clamp(long / 1100, 0.45, 1.25), k = clamp((t - m[1]) / d); return {a: m[1], d, B, long, fait: Math.round((long * (1 - Math.pow(1 - k, 1.4))) / PAS_FEUTRE)}; });
	const total = S.reduce((s, x) => s + (x ? x.fait : 0), 0), ou = (s: NonNullable<(typeof S)[number]>, n: number) => { let r = Math.min(s.long, n * PAS_FEUTRE); for (const b of s.B) { if (r <= b.l) return [X + b.x + r, Y + b.j * pas - q * 0.30] as const; r -= b.l; } const b = s.B[s.B.length - 1]; return [X + b.x + b.l, Y + b.j * pas - q * 0.30] as const; };
	const actif = S.find((s) => s && t > s.a - 0.14 && t < s.a + s.d + 0.22), dt = tampon ? t - tampon.a - 0.05 : -9, arrive = pose(u / 0.55), incline = -0.7;
	const peindre = (g: Pinceau, depuis: number) => {
		if (depuis < 0) {
			avant.current = S.map(() => 0); g.save(); g.translate(L / 2 + 60, h / 2 + 60); const o = ombreFeuille('officiel', L, h, 0.9); g.drawImage(o.c, o.x, o.y, o.l, o.h); feuille(g, {l: L, h, graine: graineDe(titre) % 50, coins: 3}, 'note', '#fff7e6'); plis(g, L, h, 2, 3, 0.45); g.restore();
			g.save(); g.translate(60, 60); g.fillStyle = ENCRE; g.textBaseline = 'alphabetic'; g.font = `700 ${en.taille}px ${SERRE}`; g.fillText(numero, X, 158); g.font = `500 ${et.taille}px ${SERRE}`; g.letterSpacing = `${et.serre}px`; g.fillText(titre, dessous ? X : X + ln + 28, dessous ? 218 : 158); g.letterSpacing = '0px'; g.fillRect(X, tete - 46, L - 2 * marges, 5); g.fillRect(X, tete - 37, L - 2 * marges, 1.6);
			g.font = `700 ${q}px ${SERIF}`; T.forEach((ligne, j) => ligne.forEach((b) => g.fillText(b.texte, X + b.x, Y + j * pas))); g.restore();
		}
		g.save(); g.translate(60, 60); g.globalCompositeOperation = 'multiply'; g.fillStyle = SURLIGNEUR; g.globalAlpha = 0.9;
		S.forEach((s, i) => { if (!s) return; const a = (avant.current[i] || 0) * PAS_FEUTRE, b = Math.min(s.long, s.fait * PAS_FEUTRE); let r = 0; for (const B of s.B) { const p = Math.max(a, r), v = Math.min(b, r + B.l); if (v > p) g.fillRect(X + B.x + p - r, Y + B.j * pas - q * 0.84, v - p, q * 1.12); r += B.l; } avant.current[i] = s.fait; }); g.restore();
	};
	const P = actif ? ou(actif, actif.fait) : null, vient = actif ? 1 - clamp((t - actif.a + 0.14) / 0.14) : 0, part = actif ? clamp((t - actif.a - actif.d) / 0.22) : 0;
	return (
		<AbsoluteFill>
			<Fond nom="cuir" />
			<div style={{position: 'absolute', left: 540 - L / 2 - 60, top: y0 - 60, width: L + 120, height: h + 120, transform: `translateY(${(1700 * (1 - arrive)).toFixed(1)}px) ${secousse(dt, 0.5)} rotate(${(incline + 5 * (1 - arrive)).toFixed(3)}deg)`}}>
				<Toile local x={0} y={0} l={L + 120} h={h + 120} cle={`officiel|${numero}|${titre}|${q}|${morceaux.map((m) => m[0]).join('')}`} images={[adressePapier('note')]} suite={total} peindre={peindre} />
				{[0, 1, 2, 3].map((i) => { const c = coinDeLaiton(78, i); return <Pose key={i} p={c} x={60 + (i === 1 || i === 2 ? L - 33 : 33)} y={60 + (i > 1 ? h - 33 : 33)} t={1} geste="aucun" />; })}
			</div>
			{u > 0.3 && <><Mots x={540 - L / 2 + X} y={y0 + 112} texte={numero} police={SERRE} taille={126} graisse={700} centre={false} angle={incline} /><Mots x={540} y={y0 + Y + ((T.length - 1) * pas) / 2 - q * 0.3} texte={T.map((l) => l.map((b, i) => (i && b.x - l[i - 1].x - l[i - 1].l > 2 ? ' ' : '') + b.texte).join('')).join('\n')} police={SERIF} taille={q} pas={1.42} graisse={700} largeur={L - 2 * marges} angle={incline} /></>}
			{P && part < 1 && <Toile local x={540 - L / 2 + P[0] - 90 + vient * 260 + part * part * 640} y={y0 + P[1] - 480 + vient * 120 - part * part * 150} l={560} h={560} images={adressesOutil('feutre')} cle={`feutre|${vient > 0 || part > 0 ? 1 : 0}`} peindre={(g) => outil(g, 'feutre', 90, 480, {haut: vient > 0 || part > 0 ? 34 : 5, teinte: '#e8b52c'})} />}
			{tampon && <CoupDeTampon t={t} a={tampon.a} texte={tampon.texte} x={660} y={y0 + h - 106} taille={tampon.texte.length > 11 ? 78 : 104} couleur="#a11d16" angle={-9} />}
		</AbsoluteFill>
	);
};

/* ---------- l'assemblée : de vrais gradins, de vrais fauteuils ---------- */
/** la même salle et le même œil que dans l'atelier (atelier3d/archives.py) : c'est ce qui pose chaque fauteuil sur son gradin */
const RANGS: Record<number, [number, number]> = {11: [2.30, 5.30], 8: [2.40, 5.20], 5: [2.60, 4.90]}, HAUTEUR = 1.55, OEIL: V3 = [0, -9.8, 14.4], VISE: V3 = [0, -0.58, 0], FOYER = (45 / 36) * 1160;
const moins = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], scal = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], croix = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unite = (a: V3): V3 => { const n = Math.hypot(...a); return [a[0] / n, a[1] / n, a[2] / n]; };
const AVANT = unite(moins(VISE, OEIL)), COTE = unite(croix(AVANT, [0, 0, 1])), DESSUS = croix(COTE, AVANT);
/** un point de la salle sur l'écran, et combien de points d'écran y mesure une unité */
const enSalle = (p: V3) => { const d = moins(p, OEIL), z = scal(d, AVANT); return {x: 540 + (FOYER * scal(d, COTE)) / z, y: 960 - (FOYER * scal(d, DESSUS)) / z, e: FOYER / z}; };
const placerSieges = (total: number) => {
	const salle = total > 400 ? 11 : total > 150 ? 8 : 5, [r0, r1] = RANGS[salle], ecart = (r1 - r0) / (salle - 1), tous = Array.from({length: salle}, (_, i) => i), rangs = total <= 24 ? [2] : total <= 48 ? [1, 3] : total <= 80 ? [0, 2, 4] : tous;
	const L: {x: number; y: number; s: number; ang: number; vue: number}[] = [], rayons = rangs.map((i) => r0 + ecart * i), somme = rayons.reduce((s, r) => s + r, 0), large = Math.min((Math.PI * somme) / total * 0.94, ecart * (rangs.length < salle ? 1.7 : 1.04), 1.05);
	rayons.forEach((r, i) => { const n = i === rayons.length - 1 ? total - L.length : Math.round((total * r) / somme), z = (HAUTEUR * rangs[i]) / (salle - 1) + 0.10; for (let j = 0; j < n; j++) { const ang = Math.PI * ((j + 0.5) / n), p = enSalle([-Math.cos(ang) * r, Math.sin(ang) * r, z + 0.46 * large]); L.push({x: p.x, y: p.y, s: 1.75 * large * p.e, ang, vue: Math.min(14, Math.floor((ang / Math.PI) * 15))}); } });
	// « melange » : toujours le même ordre, sans dire qui (le dessin ne montre jamais un groupe politique) ; « balayage » : de gauche à droite
	const melange = L.map((_, i) => i).sort((p, q) => auHasard(p + 1) - auHasard(q + 1)), balayage = L.map((_, i) => i).sort((p, q) => L[p].ang - L[q].ang);
	return {L, melange, balayage, salle, fond: L.map((_, i) => i).sort((p, q) => L[p].y - L[q].y)};
};
/** des chiffres de laiton qui comptent : chaque chiffre est coulé une fois, puis seulement posé */
const Nombre: React.FC<{valeur: string; e: Ecriture; f?: Fonte; x: number; y: number; saut?: number; droite?: boolean}> = ({valeur, e, f, x, y, saut = 0, droite}) => {
	const F: Fonte = {ep: Math.round(e.taille * 0.07), biseau: Math.max(3, Math.round(e.taille * 0.035)), ombre: Math.round(e.taille * 0.09), brosse: 0.2, ...f}, M = marge(F), large = Math.max(...'0123456789'.split('').map((c) => mesurer(c, e).l)) + (e.serre || 0), W = (c: string) => (/\d/.test(c) ? large : mesurer(c, e).l + (e.serre || 0) + e.taille * 0.04), l = [...valeur].reduce((s, c) => s + W(c), 0), haut = Math.ceil(mesurer('0', e).haut), x0 = Math.round(droite ? x - l : x - l / 2);
	return <div style={{position: 'absolute', left: x0 - M.g - 6, top: y - 30, transformOrigin: `${droite ? '100%' : '50%'} 70%`, transform: saut ? `scale(${(1 + saut).toFixed(4)})` : undefined}}><Toile local x={0} y={0} l={Math.ceil(l) + M.g + M.d + 12} h={haut + 60 + M.b + M.h} cle={`nombre|${valeur}|${JSON.stringify(e)}`} peindre={(g) => { let q = M.g + 6; for (const c of valeur) { if (c.trim()) { const p = lettres(c, e, F); g.drawImage(p.c, q + (W(c) - p.l) / 2 - p.x, 30 - p.y); } q += W(c); } }} /></div>;
};
/**
 * Une assemblée : ses fauteuils passent du cuir noir à l'or. `allumes` sur `total` ; `remplir` : quand ; `ligneMilieu` : la barre de la majorité ;
 * `compte` : le vote en chiffres (« 278 / 287 ») ; `verdict` : la plaque qui tombe à la fin (« IL A MANQUÉ 9 VOIX »). Les sièges ne disent jamais qui a voté quoi.
 */
export const Hemicycle: React.FC<{total?: number; allumes: number; remplir?: [number, number]; ordre?: 'melange' | 'balayage'; ligneMilieu?: boolean;
	haut?: string; titre?: string; sous?: string; compte?: {sur: number; legende?: string; a: number}; verdict?: {texte: string; a: number}}> = ({total = 577, allumes, remplir = [0.2, 1.8], ordre = 'melange', ligneMilieu, haut, titre, sous, compte, verdict}) => {
	const t = useT(), S = useMemo(() => placerSieges(total), [total]), O = ordre === 'balayage' ? S.balayage : S.melange, k = clamp((t - remplir[0]) / Math.max(0.1, remplir[1] - remplir[0])), n = Math.round(allumes * (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2)), u = ADR('decor-dec_sieges');
	const rang = useMemo(() => { const R = new Map<number, number>(); O.forEach((x, q) => R.set(x, q)); return R; }, [O]), [, vue] = useState(0), pret = !!imagePrete(u); useLayoutEffect(() => { if (!pret) attendreImages([u], () => vue((x) => x + 1)); });
	const depuis = n < allumes ? 0 : t - remplir[1], vol = depuis < 0.3 && n > 0 ? Math.min(n, Math.max(3, Math.round(allumes * 0.05))) : 0, poses = n - vol, siege = (g: Pinceau, i: number, or: boolean, z = 1, dy = 0) => { const s = S.L[i], im = imagePrete(u); if (im) g.drawImage(im, s.vue * 128, or ? 128 : 0, 128, 128, s.x - (s.s * z) / 2, s.y - (s.s * z) / 2 - dy, s.s * z, s.s * z); };
	const y0 = Math.floor(Math.min(...S.L.map((s) => s.y - s.s)) - 26), y1 = Math.ceil(Math.max(...S.L.map((s) => s.y + s.s)) + 6), haute = haut ? plaqueDe(haut, 30, 940) : null, m0 = enSalle([0, RANGS[S.salle][0] - 0.35, 0.1]), m1 = enSalle([0, RANGS[S.salle][1] + 0.5, HAUTEUR + 0.35]), milieu = ligneMilieu ? pose((t - 0.15) / 0.6) : 0;
	const eg = ecrire(29, 600, 2.4), leg = compte?.legende ? equilibrees(compte.legende, eg, 780) : [], ll = Math.round(Math.max(0, ...leg.map((q) => q.l)) + 84), saut = n && n < allumes ? 0.02 + 0.02 * Math.sin(t * 40) : 0.07 * Math.exp(-Math.max(0, t - remplir[1]) / 0.13) * (k >= 1 ? 1 : 0), dv = verdict ? t - verdict.a - 0.2 : -9;
	return (
		<AbsoluteFill>
			<Img src={ADR(`bureau-dec_assemblee_${S.salle}`)} style={{position: 'absolute', left: -40, top: -71, width: 1160, height: 2062}} />
			<Toile x={0} y={y0} l={1080} h={y1 - y0} cle={`sieges|${total}|${ordre}`} suite={poses} images={[u]} peindre={(g, av) => { if (av < 0) S.fond.forEach((i) => siege(g, i, (rang.get(i) || 0) < poses)); else for (let q = av; q < poses; q++) { const i = O[q], s = S.L[i]; siege(g, i, true); void s; } }} />
			{vol > 0 && <Toile x={0} y={y0} l={1080} h={y1 - y0} cle={`vol|${n}|${t.toFixed(2)}`} images={[u]} peindre={(g) => { for (let q = poses; q < n; q++) { const v = depuis > 0 ? clamp(1 - (n - q) / vol + depuis / 0.3) : (n - q) / (vol + 1), e = 1 - pose(v); siege(g, O[q], true, 1 + 0.7 * e, 22 * e); } }} />}
			{milieu > 0 && <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>{[['rgba(0,0,0,.5)', 9, 5], ['#7c571d', 9, 0], ['#dcb35c', 6, 0], ['#fdf0c9', 1.8, -1.6]].map(([c, w, o]) => <line key={c} x1={m0.x + (o as number)} y1={m0.y} x2={m0.x + (o as number)} y2={m0.y + (m1.y - m0.y) * milieu} stroke={c as string} strokeWidth={w as number} strokeLinecap="round" />)}</svg>}
			{haute && <Plaque t={t} a={0} x={540} y={296} {...haute} r={6} />}
			{titre && !compte && <TitreDec a={0.8} texte={titre} sous={sous} y={1040} taille={68} />}
			{compte && (
				<>
					<Nombre valeur={String(n)} e={{police: SERRE, taille: 200, graisse: 700, serre: 4}} x={compte.sur > 99 ? 400 : 420} y={1000} saut={saut} />
					<Nombre valeur={`/ ${compte.sur}`} e={{police: SERRE, taille: 104, graisse: 600, serre: 3}} f={{metal: t > compte.a ? 'laiton' : 'bronze'}} x={722} y={1078} saut={0.1 * Math.exp(-Math.max(0, t - compte.a) / 0.13) * (t > compte.a ? 1 : 0)} />
					<Mots x={540} y={1084} texte={`${n} / ${compte.sur}`} police={SERRE} taille={150} graisse={700} />
					{leg.length > 0 && <Plaque t={t} a={compte.a} x={540} y={1196 + (leg.length * 40 + 34) / 2} l={ll} h={leg.length * 40 + 34} G={leg.map((q, i) => ({texte: q.mots.map((w) => w.texte).join(' '), x: ll / 2, y: 49 + 40 * i, e: eg}))} />}
				</>
			)}
			{verdict && <AbsoluteFill style={{transform: secousse(dv, 0.6) || undefined}}><Verdict t={t} a={verdict.a} texte={verdict.texte} y={leg.length > 1 ? 1386 : 1350} /></AbsoluteFill>}
		</AbsoluteFill>
	);
};
const Verdict: React.FC<{t: number; a: number; texte: string; y: number}> = ({t, a, texte, y}) => { const e = tenir(texte, ecrire(58, 700, 4), 800), m = mesurer(texte, e), l = Math.round(m.l + 120), h = Math.round(m.haut + 52); return <Plaque t={t} a={a} x={540} y={y} l={l} h={h} G={[{texte, x: l / 2, y: (h + m.haut) / 2, e}]} f={{ep: 13, biseau: 6, ombre: 26, brosse: 0.6}} r={9} geste="tombe" />; };

/* ---------- les vrais visages ---------- */
/** la photo d'une personne publique, telle quelle, dans un cadre de laiton : on ne touche jamais au visage */
export const FichePersonne: React.FC<{
	/** le fichier dans medias/ (« borne.jpg »), photo libre : son auteur et sa licence vont dans `credit` du plan */
	photo: string; nom: string; fonction: string; lignes?: [string, string, number][];
	/** « ARCHIVE » : la photo passe en noir et blanc (seulement la couleur : le visage ne change pas) */
	archive?: string; cadrage?: string;
}> = ({photo, nom, fonction, lignes = [], archive, cadrage = '50% 22%'}) => {
	const t = useT(), u = useDepart(), {premier} = useContext(Arrivee), src = photo.includes('/') ? media(photo) : media(`medias/${photo}`), H = clamp(766 - 82 * (lignes.length - 1), 400, 860), L = H > 740 ? 780 : 700, ep = 34, y = 250 + ep + H / 2, arrive = premier ? 1 : pose(t / 0.55), cadre = cadreMetal(L + 2 * ep, H + 2 * ep, ep, {ep: 12, ombre: 26});
	const e = tenir(nom, ecrire(58, 700, 4), 780), m = mesurer(nom, e), ef = tenir(fonction, ecrire(28, 600, 4), 780), l = Math.round(Math.max(m.l, mesurer(fonction, ef).l) + 120), y1 = 324 + H;
	return (
		<AbsoluteFill>
			<Fond nom="grenat" />
			<div style={{position: 'absolute', inset: 0, transform: arrive < 1 ? `translate(${(-1100 * (1 - arrive)).toFixed(1)}px, 0) rotate(${(-4 * (1 - arrive)).toFixed(2)}deg)` : undefined}}>
				<div style={{position: 'absolute', left: 540 - L / 2, top: y - H / 2, width: L, height: H, overflow: 'hidden', background: '#1a1814'}}>
					<Img src={src} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: cadrage, transform: `scale(${(1 + 0.045 * Math.min(1, t / 7)).toFixed(4)})`, transformOrigin: cadrage, filter: archive ? 'grayscale(1)' : undefined}} />
					{/* l'ombre du cadre sur la photo, en haut et à gauche : elle est derrière la vitre */}
					<div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 22, background: 'linear-gradient(180deg, rgba(0,0,0,.5), rgba(0,0,0,0))'}} /><div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: 20, background: 'linear-gradient(90deg, rgba(0,0,0,.42), rgba(0,0,0,0))'}} />
				</div>
				<Pose p={cadre} x={540} y={y} t={1} geste="aucun" />
				{archive && <Plaque t={u} a={0.42} {...plaqueDe(archive, 30, 420)} x={540 + L / 2 - 90} y={y - H / 2 + 34} r={6} geste="tombe" angle={4} />}
			</div>
			<Plaque t={u} a={0.34} x={540} y={y1 + 66} l={l} h={132} G={[{texte: nom, x: l / 2, y: 68, e}, {texte: fonction, x: l / 2, y: 108, e: ef}]} f={{ep: 11, biseau: 5, ombre: 20}} r={11} />
			{lignes.map(([cle, valeur, a], i) => {
				if (t < a) return null; const yy = y1 + 192 + i * 82, ec = ecrire(25, 600, 4), lc = Math.round(mesurer(cle, ec).l + 52), ev = tenir(valeur, ecrire(40, 700, 2), 900 - lc), lv = Math.round(mesurer(valeur, ev).l + 60), tout = lc + lv + 10, x0 = 540 - tout / 2;
				return <React.Fragment key={cle}>
					<Pose p={laqueNoire(lv + 24, 64, {filet: 4, ep: 7, ombre: 14})} x={x0 + lc + (lv + 24) / 2 - 14} y={yy + 32} t={t} a={a + 0.06} geste="droite" />
					<Plaque t={t} a={a} x={x0 + lc / 2} y={yy + 32} l={lc} h={64} G={[{texte: cle, x: lc / 2, y: 43, e: ec}]} f={{metal: 'bronze', ep: 7, ombre: 12}} geste="gauche" />
					<MotsDeLaiton t={t} a={a + 0.3} texte={valeur} e={ev} largeur={1000} gauche x={x0 + lc + 22} y={yy + 32 - mesurer('H', ev).haut / 2} ecart={0.06} />
				</React.Fragment>;
			})}
		</AbsoluteFill>
	);
};

/* ---------- le grand chiffre : un panneau à palettes, comme dans les vieilles gares ---------- */
/** une palette laquée noire, son chiffre peint, coupée en deux au milieu */
const palette = (c: string, l: number, h: number, moitie: 0 | 1, gris = false): HTMLCanvasElement => uneToile(`palette|${c}|${l}|${h}|${moitie}|${gris}`, l, h / 2, (g) => {
	const D = g.createLinearGradient(0, 0, 0, h / 2); D.addColorStop(0, moitie ? '#1a1917' : '#2b2a27'); D.addColorStop(1, moitie ? '#24231f' : '#1b1a18'); g.beginPath(); g.roundRect(0, moitie ? -30 : 0, l, h / 2 + (moitie ? 30 : 30), 18); g.clip(); g.fillStyle = D; g.fillRect(0, 0, l, h / 2);
	g.fillStyle = 'rgba(255,255,255,.16)'; if (!moitie) g.fillRect(0, 0, l, 2.5); g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, moitie ? 0 : h / 2 - 3, l, 3); if (moitie) { g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(0, 3, l, 1.6); }
	if (!c.trim()) return; const e: Ecriture = {police: SERRE, taille: h * 0.80, graisse: 700}, m = mesurer(c, e), y = h / 2 + m.haut / 2 - (moitie ? h / 2 : 0), q = g.createLinearGradient(0, y - m.haut, 0, y); (gris ? ['#8a7f6a', '#6d634f', '#7b705b'] : ['#f1d48c', '#c99a45', '#e0b765']).forEach((x, i) => q.addColorStop(i / 2, x)); g.font = `700 ${e.taille}px ${SERRE}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = 'rgba(0,0,0,.6)'; g.fillText(c, l / 2 + 3, y + 5); g.fillStyle = q; g.fillText(c, l / 2, y);
});
const CASIER = '0123456789';
/** un casier de palettes : il tourne de l'ancien signe au nouveau, entre a et b */
const Palettes: React.FC<{t: number; de: string; vers: string; a: number; b: number; x: number; y: number; l: number; h: number}> = ({t, de, vers, a, b, x, y, l, h}) => {
	// les signes qui passent : quelques chiffres au vol, le dernier est le bon
	const S = useMemo(() => { if (de === vers) return [vers]; const n = 6, i0 = CASIER.indexOf(vers); return [de, ...Array.from({length: n - 1}, (_, i) => (i0 < 0 ? vers : CASIER[(i0 + 10 - (n - 1 - i)) % 10])), vers]; }, [de, vers]), k = de === vers ? 0 : clamp((t - a) / Math.max(0.1, b - a)), q = (1 - Math.pow(1 - k, 1.7)) * (S.length - 1), i = Math.min(S.length - 1, Math.floor(q)), p = Math.round((q - i) * 12) / 12, ici = S[i], suite = S[Math.min(S.length - 1, i + 1)], pli = p * 180;
	return (
		<Toile x={x} y={y} l={l} h={h} cle={`palettes|${ici}|${suite}|${p}`} peindre={(g) => {
			g.drawImage(palette(suite, l, h, 0), x, y); g.drawImage(palette(ici, l, h, 1), x, y + h / 2);
			// la palette qui tombe : la moitié haute de l'ancien, puis la moitié basse du nouveau, vues de plus en plus de face
			if (p > 0) { const v = Math.cos((pli * Math.PI) / 180), H = (h / 2) * Math.abs(v), large = 1 + 0.05 * Math.sin((pli * Math.PI) / 180), L = l * large, X = x - (L - l) / 2; if (v > 0) { g.drawImage(palette(ici, l, h, 0), X, y + h / 2 - H, L, H); g.fillStyle = `rgba(0,0,0,${(0.55 * (1 - v)).toFixed(3)})`; g.fillRect(X, y + h / 2 - H, L, H); } else { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x, y + h / 2, l, Math.min(h / 2, H + 16)); g.drawImage(palette(suite, l, h, 1), X, y + h / 2, L, H); g.fillStyle = `rgba(255,255,255,${(0.12 * (1 + v)).toFixed(3)})`; g.fillRect(X, y + h / 2, L, H); } }
			// l'axe, et ses deux charnières
			g.fillStyle = '#070707'; g.fillRect(x, y + h / 2 - 2, l, 4); for (const q2 of [x + 5, x + l - 17]) { g.fillStyle = '#5d4316'; g.fillRect(q2, y + h / 2 - 17, 12, 34); g.fillStyle = '#d9b25f'; g.fillRect(q2 + 2, y + h / 2 - 15, 5, 30); }
		}} />
	);
};
/** un chiffre géant (« 62 » puis « 64 »), avec sa légende : les palettes tournent quand la voix le dit */
export const GrandChiffre: React.FC<{de: number; vers?: number; quand?: [number, number]; unite?: string; haut?: string; legende?: string}> = ({de, vers, quand = [0.5, 1.3], unite, haut, legende}) => {
	const t = useT(), u = useDepart(), but = vers ?? de, dit = (n: number) => (Number.isInteger(n) && n >= 1500 && n < 2100 ? String(n) : n.toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ')), A = dit(de), B = dit(but), n = Math.max(A.length, B.length), C1 = A.padStart(n, ' '), C2 = B.padStart(n, ' '), cases = [...C2].map((c, i) => ({de: C1[i], vers: c, mince: !/\d/.test(c) && !/\d/.test(C1[i])})), large = 900, unites = cases.reduce((s, c) => s + (c.mince ? 0.36 : 1), 0), l = Math.min(290, Math.floor((large - 16 * (n - 1) - 64) / unites)), h = Math.round(l * 1.5), W = cases.reduce((s, c) => s + (c.mince ? l * 0.36 : l), 0) + 16 * (n - 1), y = 830 - h / 2, p = haut ? plaqueDe(haut, 34, 920) : null, q = legende ? plaqueDe(legende, 44, 920, 46) : null, boite = laqueNoire(Math.round(W + 76), h + 76, {filet: 8, vis: 10, ep: 16, ombre: 30}), fini = t - quand[1], eu = unite ? tenir(unite, ecrire(84, 700, 6), 700) : null; let x = 540 - W / 2;
	return (
		<AbsoluteFill>
			<Fond nom="grenat" />
			{p && <Plaque t={u} a={0} x={540} y={420} {...p} r={7} />}
			<AbsoluteFill style={{transform: vers !== undefined && fini > 0 ? secousse(fini, 0.35) || undefined : undefined}}>
				<Pose p={boite} x={540} y={830} t={u} a={0} geste="pose" />
				{u > 0.12 && cases.map((c, i) => { const w = c.mince ? Math.round(l * 0.36) : l, X = Math.round(x); x += w + 16; return <Palettes key={i} t={vers === undefined ? u - 0.1 : t} de={vers === undefined ? ' ' : c.de} vers={c.vers} a={(vers === undefined ? 0 : quand[0]) + 0.09 * (n - 1 - i)} b={vers === undefined ? 0.7 + 0.05 * i : quand[1] - 0.04 * i} x={X} y={y} l={w} h={h} />; })}
				<Mots x={540} y={830} texte={t >= quand[0] || vers === undefined ? B : A} police={SERRE} taille={Math.round(h * 0.8)} graisse={700} />
			</AbsoluteFill>
			{eu && <MotsDeLaiton t={u} a={0.2} texte={unite!} e={eu} largeur={800} y={830 + h / 2 + 66} f={{ep: 7}} />}
			{q && <Plaque t={vers !== undefined ? t : u} a={vers !== undefined ? quand[0] : 0.35} x={540} y={830 + h / 2 + (eu ? 190 : 80) + q.h / 2} {...q} r={8} />}
			{vers !== undefined && t > quand[1] + 0.12 && q && <Avant t={t - quand[1] - 0.12} texte={`${A}${unite ? ` ${unite}` : ''}`} y={830 + h / 2 + (eu ? 190 : 80) + q.h + 52} />}
		</AbsoluteFill>
	);
};
/** l'ancien chiffre, sur sa petite plaque de bronze, rayé d'un coup de burin */
const Avant: React.FC<{t: number; texte: string; y: number}> = ({t, texte, y}) => { const p = plaqueDe(texte, 38, 500, 40), k = pose((t - 0.24) / 0.3); return <><Plaque t={t} a={0} x={540} y={y} {...p} f={{metal: 'bronze', ep: 7, ombre: 13}} />{t > 0.24 && <svg width={1080} height={120} style={{position: 'absolute', left: 0, top: y - 60}}>{[['rgba(40,18,4,.85)', 8, 0], ['rgba(255,226,170,.65)', 2.2, 4.6]].map(([c, w, d]) => <line key={c} x1={540 - p.l / 2 + 20} y1={66 + (d as number)} x2={540 - p.l / 2 + 20 + (p.l - 40) * k} y2={66 + (d as number) - 13 * k} stroke={c as string} strokeWidth={w as number} strokeLinecap="round" />)}</svg>}</>; };

/* ---------- le compteur : une case par fois, un lingot dans chacune ---------- */
export type LigneCompteur = {nom: string; n: number; unite?: string; a: number; duree?: number; note?: string};
export const Compteur: React.FC<{titre: string; lignes: LigneCompteur[]; max?: number}> = ({titre, lignes, max}) => {
	const t = useT(), u = useDepart(), n = Math.min(40, max || Math.max(...lignes.map((l) => l.n))), seul = lignes.length === 1, rang = seul ? (n > 24 ? Math.ceil(n / (n > 32 ? 3 : 2)) : n > 12 ? Math.ceil(n / 2) : n) : n > 30 ? 20 : n, etages = Math.ceil(n / rang), notes = lignes.some((l) => l.note), HL = Math.min(392, Math.floor(922 / lignes.length)), tN = seul ? 250 : clamp(Math.round(HL * 0.3), 56, 104), pas = Math.min(seul ? 92 : 104, Math.floor((seul ? 900 : 826) / rang)), lb = Math.max(10, pas - 9), hb = seul ? (etages > 2 ? 92 : etages > 1 ? 126 : 190) : clamp(Math.floor((HL - Math.round(tN * 1.08) - 50 - (notes ? 58 : 0) - (etages - 1) * 10) / etages), 26, etages > 1 ? 62 : 118), W = pas * rang + 9, x0 = seul ? Math.round(540 - W / 2) : 122, droite = 952, HB = etages * hb + (etages - 1) * 10 + 22, T = plaqueDe(titre, 44, 920, 50);
	const f: Fonte = {ep: 6, biseau: 3, ombre: 7, brosse: 0.5}, bac = uneToile(`bac|${W}|${HB}|${n}|${rang}|${lb}`, W + 40, HB + 40, (g) => {
		// un bac creusé dans le mur de cuir : son bord de laiton, et une case vide pour chaque fois
		const p = plaqueMetal(W + 14, HB + 14, {ep: 6, ombre: 14, biseau: 5, brosse: 0.3, rayon: 7}); g.drawImage(p.c, 13 - p.x, 13 - p.y); g.fillStyle = '#0d0a07'; g.beginPath(); g.roundRect(20, 20, W, HB, 4); g.fill(); g.save(); g.clip(); g.shadowColor = 'rgba(0,0,0,.95)'; g.shadowBlur = 16; g.shadowOffsetX = 7; g.shadowOffsetY = 9; g.strokeStyle = '#000'; g.lineWidth = 6; g.strokeRect(17, 17, W + 6, HB + 6); g.restore();
		for (let i = 0; i < n; i++) { const x = 20 + 9 + (i % rang) * pas, y = 20 + 11 + Math.floor(i / rang) * (hb + 10); g.fillStyle = '#1b150f'; g.beginPath(); g.roundRect(x, y, lb, hb, 3); g.fill(); g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(x, y, lb, 5); g.fillRect(x, y, 3, hb); g.fillStyle = 'rgba(217,178,95,.30)'; g.fillRect(x + 2, y + hb - 1.6, lb - 3, 1.6); }
	}), lingot = plaqueMetal(lb, hb, {...f, rayon: 3}), pret = (l: LigneCompteur) => Math.min(l.n, Math.round(clamp((t - l.a) / (l.duree ?? 1.5)) * l.n));
	return (
		<AbsoluteFill>
			<Fond nom="grenat" />
			<Plaque t={u} a={0} x={540} y={286 + T.h / 2} {...T} r={9} f={{ep: 11, biseau: 5, ombre: 20}} />
			{lignes.map((l, j) => {
				const y = 470 + j * HL, d = l.duree ?? 1.5, fini = pret(l), un = l.unite ? ecrire(seul ? 74 : 38, 600, 4) : null, eN: Ecriture = {police: SERRE, taille: tN, graisse: 700, serre: 2}, hN = mesurer('0', eN).haut, yb = seul ? 868 - Math.round(HB / 2) + 88 : y + Math.round(tN * 1.08), saut = l.a < 0 ? 0 : fini < l.n ? 0.03 : 0.08 * Math.exp(-Math.max(0, t - l.a - d) / 0.12), lu = un ? mesurer(l.unite!, un).l : 0, en = tenir(l.nom, ecrire(seul ? 62 : clamp(Math.round(HL * 0.15), 30, 44), 700, 4), seul ? 900 : 790 - mesurer(String(l.n), eN).l - (un ? lu + 18 : 0)), ln = mesurer(String(l.n), eN).l, bord = seul ? 540 + (ln + (un ? lu + 34 : 0)) / 2 - (un ? lu + 34 : 0) : droite - (un ? lu + 18 : 0);
				return (
					<div key={l.nom}>
						{/* une seule ligne : le nombre prend toute la place ; plusieurs : il se range au bout de chaque ligne */}
						<MotsDeLaiton t={u} a={j === 0 || l.a < 0 ? 0.1 : l.a} texte={l.nom} e={en} largeur={940} gauche={!seul} x={seul ? 540 : x0} y={seul ? 448 : y - 4 + Math.round((hN - mesurer('H', en).haut) / 2)} />
						<Nombre valeur={String(fini)} e={eN} x={bord} y={seul ? 548 : y - 4} saut={saut} droite />
						{un && <MotsDeLaiton t={9} a={0} texte={l.unite!} e={un} largeur={500} gauche x={bord + (seul ? 34 : 18)} y={(seul ? 548 + hN : y - 4 + hN) - mesurer('H', un).haut} />}
						<Mots x={bord - mesurer(String(fini), eN).l / 2} y={(seul ? 548 : y - 4) + hN / 2} texte={String(fini)} police={SERRE} taille={Math.round(tN * 0.9)} graisse={700} />
						<Toile x={x0 - 20} y={yb - 20} l={W + 40} h={HB + 40} cle={`bac|${j}|${n}|${l.n}`} suite={Math.max(0, fini - (t < l.a + d + 0.2 && l.a >= 0 ? 2 : 0))} peindre={(g, av) => { if (av < 0) g.drawImage(bac, x0 - 20, yb - 20); for (let i = Math.max(0, av); i < Math.max(0, fini - (t < l.a + d + 0.2 && l.a >= 0 ? 2 : 0)); i++) g.drawImage(lingot.c, x0 + 9 + (i % rang) * pas - lingot.x, yb + 11 + Math.floor(i / rang) * (hb + 10) - lingot.y); }} />
						{l.a >= 0 && t < l.a + d + 0.2 && [fini - 2, fini - 1].filter((i) => i >= 0).map((i) => { const ne = l.a + ((i + 0.5) / l.n) * d; return <Pose key={i} p={lingot} x={x0 + 9 + (i % rang) * pas + lb / 2} y={yb + 11 + Math.floor(i / rang) * (hb + 10) + hb / 2} t={t} a={Math.min(t, ne)} geste="tombe" haut={0.8} duree={0.13} />; })}
						{l.note && (t > l.a + 0.2 || l.a < 0) && <Plaque t={l.a < 0 ? 9 : t} a={l.a < 0 ? 0 : l.a + 0.2} {...plaqueDe(l.note, seul ? 34 : 27, 900, seul ? 36 : 26)} x={seul ? 540 : x0 + plaqueDe(l.note, 27, 900, 26).l / 2} y={yb + HB + (seul ? 74 : 44)} f={{metal: 'bronze', ep: 5, ombre: 10}} />}
					</div>
				);
			})}
		</AbsoluteFill>
	);
};

/* ---------- la date et ses points : des plaques gravées qui se vissent, cochées d'un trait de laiton ---------- */
/** la coche de laiton, coulée une fois */
const coche = (h: number): PieceMetal => { const f: Fonte = {ep: 5, biseau: 4, ombre: 8, brosse: 0.15}, M = marge(f), l = Math.round(h * 1.15), cle = `coche|${h}`; return {cle, c: uneToile(cle, l + M.g + M.d, h + M.h + M.b, (g) => { const a = toileDe(g.canvas.width, g.canvas.height), x = a.getContext('2d', {willReadFrequently: true})!; x.strokeStyle = '#fff'; x.lineWidth = h * 0.27; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(M.g + h * 0.16, M.h + h * 0.56); x.lineTo(M.g + h * 0.42, M.h + h * 0.82); x.lineTo(M.g + h * 0.98, M.h + h * 0.18); x.stroke(); g.drawImage(fondre(a, f), 0, 0); }), x: M.g, y: M.h, l, h}; };
export const ListeCoches: React.FC<{grand: string; sous?: string; lignes: [string, number][]; signe?: string}> = ({grand, sous, lignes, signe = '✓'}) => {
	const t = useT(), u = useDepart(), e = tenir(grand, {police: SERRE, taille: grand.length > 6 ? 150 : 250, graisse: 700, serre: 6}, 900), haut = mesurer('0', e).haut, s = sous ? plaqueDe(sous, 34, 900) : null, y0 = 300, yl = Math.round(y0 + haut + (s ? s.h + 100 : 70)), F: Fonte = {ep: Math.round(e.taille * 0.075), biseau: Math.max(4, Math.round(e.taille * 0.032)), ombre: Math.round(e.taille * 0.09), brosse: 0.3}, m = mesurer(grand, e), gros = lignes.length <= 2 ? 58 : lignes.length === 3 ? 50 : 43, pas = Math.round(gros * 1.27), et = ecrire(gros, 700, 2), hc = mesurer('H', et).haut; let av = '', yy = yl;
	return (
		<AbsoluteFill>
			<Fond nom="marbre" />
			<AbsoluteFill style={{transform: secousse(u - 0.2 - 0.1 * (grand.length - 1), 0.5) || undefined}}>
				{(grand.length > 6 ? grand.split(/(?<= )/) : [...grand]).map((c, i) => { const net = c.trimEnd(), x = mesurer(av + net, e).l - mesurer(net, e).l; av += c; const p = lettresVives(net, e, F); return <LettreVive key={i} p={p} x={540 - m.l / 2 + x + p.l / 2} y={y0 + haut / 2} t={u} a={0.1 * i} lum={lampe(t)} />; })}
			</AbsoluteFill>
			<Mots x={540} y={y0 + haut / 2} texte={grand} police={SERRE} taille={e.taille} graisse={700} />
			{s && <Plaque t={u} a={0.3} x={540} y={y0 + haut + 52 + s.h / 2} {...s} r={7} />}
			{lignes.map(([texte, a], i) => {
				const L = equilibrees(texte.replace(/\*/g, ''), et, 720), h = Math.round(hc + (L.length - 1) * pas + gros * 1.5), y = yy; yy += h + 34; if (t < a) return null;
				const case_ = plaqueMetal(92, 92, {ep: 8, biseau: 4, ombre: 14, brosse: 0.7, rayon: 7, metal: 'bronze'}), c = coche(58), autre = signe !== '✓';
				return (
					<React.Fragment key={texte}>
						<Pose p={laqueNoire(808, h, {filet: 5, vis: 7, graine: i + 1, ep: 9, ombre: 20})} x={610} y={y + h / 2} t={t} a={a} geste="droite" />
						<Pose p={case_} x={136} y={y + h / 2} t={t} a={a + 0.05} geste="gauche" />
						{L.map((q, j) => <MotsDeLaiton key={j} t={t} a={a + 0.24 + 0.08 * j} texte={q.mots.map((w) => w.texte).join(' ')} e={et} largeur={2000} gauche x={246} y={y + Math.round(gros * 0.75) + j * pas} ecart={0.05} />)}
						{autre ? <MotsDeLaiton t={t} a={a + 0.42} texte={signe} e={ecrire(60, 700, 0)} largeur={300} x={136} y={y + h / 2 - 22} /> : <Pose p={c} x={138} y={y + h / 2} t={t} a={a + 0.42} geste="tombe" />}
					</React.Fragment>
				);
			})}
		</AbsoluteFill>
	);
};

/* ---------- la citation : une vraie coupure, entre deux grands guillemets de laiton ---------- */
const guillemet = (fermant: boolean): PieceMetal => lettres(fermant ? '»' : '«', {police: SERIF, taille: 290, graisse: 700}, {ep: 13, biseau: 8, ombre: 24, brosse: 0.2});
/** une phrase dite ou écrite par quelqu'un dans la presse, mot pour mot, avec sa source et sa date écrites en dessous (obligatoires) */
export const Citation: React.FC<{texte: string; qui?: string; source: string; date: string; a?: number}> = ({texte, qui, source, date, a = 0}) => {
	const t0 = useT(), {premier} = useContext(Arrivee), t = a <= 0 && premier ? t0 + 1.2 : t0, dep = Math.max(0, a), L = 916, marges = 78, taille = texte.length > 150 ? 50 : texte.length > 90 ? 58 : 70, pas = 1.26;
	const T = useMemo(() => composer([[texte]], `italic 700 ${taille}px ${SERIF}`, L - 2 * marges), [texte, taille]), h = Math.round(178 + T.length * taille * pas + 60), y = Math.round(690 - h / 2 + 40), mots = T.map((l) => l.flatMap((b) => { const W: {c: string; x: number}[] = []; W.push({c: b.texte, x: b.x}); return W; })), total = mots.reduce((s, l) => s + l.length, 0), n = clamp(Math.floor((t - dep - 0.35) / Math.min(0.09, 1.9 / total)) + 1, 0, total);
	const incline = -1.1, k = pose((t - dep) / 0.55), g1 = guillemet(false), g2 = guillemet(true), P: Gravure[] = [], eq = qui ? tenir(qui, ecrire(44, 700, 4), 800) : null, bas = `${source} · ${date}`.toUpperCase(), es = tenir(bas, ecrire(28, 600, 4), 800), l = Math.round(Math.max(eq ? mesurer(qui!, eq).l : 0, mesurer(bas, es).l) + 110), hp = eq ? 142 : 84; if (eq) P.push({texte: qui!, x: l / 2, y: 66, e: eq}); P.push({texte: bas, x: l / 2, y: eq ? 112 : 53, e: es});
	if (t < dep) return <AbsoluteFill><Fond nom="cuir" /></AbsoluteFill>;
	return (
		<AbsoluteFill>
			<Fond nom="cuir" />
			<div style={{position: 'absolute', left: 540 - L / 2 - 60, top: y - 60, width: L + 120, height: h + 120, transform: `translateY(${(1500 * (1 - k)).toFixed(1)}px) rotate(${(incline + 6 * (1 - k)).toFixed(3)}deg)`}}>
				<Toile local x={0} y={0} l={L + 120} h={h + 120} cle={`citation|${texte}|${source}|${date}`} suite={n} images={[adressePapier('note')]} peindre={(g, av) => {
					if (av < 0) { g.save(); g.translate(L / 2 + 60, h / 2 + 60); const o = ombreFeuille('citation', L, h, 1); g.drawImage(o.c, o.x, o.y, o.l, o.h); feuille(g, {l: L, h, graine: graineDe(texte) % 60, dechire: ['haut', 'bas', 'gauche', 'droite']}, 'note', '#f3ead6'); plis(g, L, h, 2, 2, 0.4); g.restore(); g.fillStyle = ENCRE; g.textBaseline = 'alphabetic'; g.font = `700 38px ${SERIF}`; g.textAlign = 'left'; const js = tenir(source, {police: SERIF, taille: 38, graisse: 700}, 470); g.font = `700 ${js.taille}px ${SERIF}`; g.fillText(source, 60 + marges, 60 + 92); g.textAlign = 'right'; g.font = `700 28px ${SERIF}`; g.fillText(date, 60 + L - marges, 60 + 92); g.fillRect(60 + marges, 60 + 108, L - 2 * marges, 4.5); g.fillRect(60 + marges, 60 + 116, L - 2 * marges, 1.5); }
					g.fillStyle = ENCRE; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = `italic 700 ${taille}px ${SERIF}`; let i = 0; T.forEach((ligne, j) => mots[j].forEach((m) => { if (i >= Math.max(0, av) && i < n) g.fillText(m.c, 60 + marges + m.x, 60 + 178 + taille * 0.86 + j * taille * pas); i++; void ligne; }));
				}} />
			</div>
			{n > 0 && <Mots x={540} y={y + 178 + (T.length * taille * pas) / 2} texte={T.map((l2) => l2.map((b) => b.texte).join(' ')).join('\n')} police={SERIF} taille={taille} pas={pas} graisse={700} angle={incline} largeur={L - 2 * marges} />}
			<Pose p={g1} x={112} y={y - 58} t={t} a={dep + 0.3} geste="tombe" angle={-4} /><Pose p={g2} x={960} y={y + h + 16} t={t} a={dep + 0.42} geste="tombe" angle={3} />
			<Plaque t={t} a={dep + 0.55} x={540} y={Math.min(1330, y + h + 118 + hp / 2)} l={l} h={hp} G={P} r={10} f={{ep: 10, biseau: 5, ombre: 18}} />
		</AbsoluteFill>
	);
};

/* ---------- le grand livre : sur ses marches de marbre, le titre doré à chaud sur le cuir ---------- */
/** la place d'un point (0 à 1, 0 à 1) de la couverture sur l'image : `q` = ses quatre coins (perspective vraie) */
const surFace = (q: number[]) => {
	const [x0, y0, x1, y1, x2, y2, x3, y3] = q, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3, ax = x1 - x2, ay = y1 - y2, bx = x3 - x2, by = y3 - y2, d = ax * by - bx * ay, g = (sx * by - bx * sy) / d, h = (ax * sy - sx * ay) / d, a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, c = y1 - y0 + g * y1, e = y3 - y0 + h * y3;
	return (u: number, v: number): [number, number] => { const w = g * u + h * v + 1; return [(a * u + b * v + x0) / w, (c * u + e * v + y0) / w]; };
};
const LIVRE = {l: 1450, h: 2578};
/** les titres du livre, dorés, dans l'image du livre : on les peint à plat puis on les couche sur la couverture, bande par bande */
const titresDuLivre = (q: number[], lignes: {texte: string; v: number; taille: number; graisse: number; serif?: boolean; serre?: number}[]): {c: HTMLCanvasElement; x: number; y: number} => {
	const xs = [q[0], q[2], q[4], q[6]], ys = [q[1], q[3], q[5], q[7]], X = Math.floor(Math.min(...xs)), Y = Math.floor(Math.min(...ys)), l = Math.ceil(Math.max(...xs)) - X, h = Math.ceil(Math.max(...ys)) - Y, cle = `livre|${lignes.map((x) => x.texte + x.v).join('|')}|${q.join()}`;
	return {x: X, y: Y, c: uneToile(cle, l, h, (g) => {
		const A = 1000, B = 1360, plat = toileDe(A, B), p = plat.getContext('2d')!, or = p.createLinearGradient(0, 0, A, B); ['#f7dfa0', '#c89743', '#f0cf86', '#b98635', '#ecc981'].forEach((c, i) => or.addColorStop(i / 4, c));
		p.textAlign = 'center'; p.textBaseline = 'middle';
		for (const x of lignes) { if (!x.texte) continue; let k = x.taille; p.font = `${x.graisse} ${k}px ${x.serif ? SERIF : SERRE}`; p.letterSpacing = `${x.serre || 0}px`; const w = p.measureText(x.texte).width; if (w > 700) { k *= 700 / w; p.font = `${x.graisse} ${k}px ${x.serif ? SERIF : SERRE}`; } const yy = B * x.v; p.fillStyle = 'rgba(0,0,0,.6)'; p.fillText(x.texte, A / 2 - 1.6, yy - 2.2); p.fillStyle = 'rgba(255,240,205,.28)'; p.fillText(x.texte, A / 2 + 1.6, yy + 2.4); p.fillStyle = or; p.fillText(x.texte, A / 2, yy); }
		p.letterSpacing = '0px'; const F = surFace(q), N = 170; g.imageSmoothingQuality = 'high';
		for (let i = 0; i < N; i++) { const v0 = i / N, v1 = (i + 1.6) / N, [ax, ay] = F(0, v0), [bx, by] = F(1, v0), [, cy] = F(0, v1); g.setTransform((bx - ax) / A, (by - ay) / A, 0, 1, ax - X, ay - Y); g.drawImage(plat, 0, v0 * B, A, (v1 - v0) * B, 0, 0, A, Math.max(1, cy - ay)); }
		g.setTransform(1, 0, 0, 1, 0, 0);
	})};
};
/** la caméra s'approche ou s'éloigne : les positions de `cles` donnent le grossissement (1 = l'image entière) */
const grossir = (p: V3, cible: V3, loin: number, haut = 1.34) => clamp(loin / Math.max(0.6, Math.hypot(p[0] - cible[0], p[1] - cible[1], p[2] - cible[2])), 1, haut);
/** le titre du livre, sur 1 à 4 lignes : assez gros pour se lire, jamais plus large que la couverture ; `v` : la place de chaque ligne sur la couverture */
const titreDuLivre = (titre: string): {lignes: {texte: string; v: number; taille: number}[]; bas: number} => {
	const T = titre.toUpperCase(), essai = (taille: number) => equilibrees(T, {police: SERIF, taille, graisse: 700, serre: 6}, 740); let taille = 112, L = essai(taille);
	for (const [n, q] of [[1, 112], [2, 94], [3, 82], [4, 72], [4, 62], [4, 52], [9, 44]]) { taille = q; L = essai(q); if (L.length <= n) break; }
	const pas = (taille * 1.2) / 1360, v0 = (L.length > 2 ? 0.17 + 0.015 * L.length : 0.19) - ((L.length - 1) / 2) * pas; return {lignes: L.map((x, i) => ({texte: x.mots.map((m) => m.texte).join(' '), v: v0 + i * pas, taille})), bas: v0 + (L.length - 1) * pas};
};
/** un grand livre de cuir sur ses marches de marbre ; `titre`, `sous` et `grand` sont dorés sur la couverture */
export const LivreSalle: React.FC<{titre: string; sous?: string; grand?: string; bas?: string; couverture?: string; cles?: [number, V3][]; cible?: V3}> = ({titre, sous, grand, bas, couverture = '#14213a', cles = [[0, [3.6, 3.2, 4.6]], [4, [2.3, 2.5, 3.2]]], cible = [0, 0.5, 0]}) => {
	const t = useT(), im = ADR('decor-dec_livre'), masque = ADR('decor-dec_livre-r'), q = PIECES['decor-dec_livre'].q!, dists = cles.map(([, v]) => Math.hypot(v[0] - cible[0], v[1] - cible[1], v[2] - cible[2])), z = grossir(kf(t, cles), cible, Math.max(...dists)), k = z * (1080 / 1240), cx = (q[0] + q[2] + q[4] + q[6]) / 4, cy = (q[1] + q[3] + q[5] + q[7]) / 4;
	// le livre reste au même endroit de l'écran pendant que la caméra approche ; l'image couvre toujours l'écran
	const X = clamp(540 - cx * k + Math.sin(t * 0.5) * 5, 1080 - LIVRE.l * k, 0), Y = clamp(730 - cy * k, 1920 - LIVRE.h * k, 0), TL = titreDuLivre(titre), F = surFace(q), large = ((q[2] - q[0]) * k) / 1000, L = [...TL.lignes.map((x) => ({...x, graisse: 700, serif: true, serre: 6})), {texte: sous || '', v: TL.bas + 0.1, taille: 50, graisse: 700, serif: true}, {texte: grand || '', v: 0.54, taille: 330, graisse: 700}, {texte: bas || '', v: 0.83, taille: 58, graisse: 700, serif: true}];
	return (
		<AbsoluteFill style={{overflow: 'hidden', background: NUIT}}>
			<div style={{position: 'absolute', left: 0, top: 0, width: LIVRE.l, height: LIVRE.h, transformOrigin: '0 0', transform: `translate(${X.toFixed(2)}px, ${Y.toFixed(2)}px) scale(${k.toFixed(5)})`}}>
				<Toile local opaque x={0} y={0} l={LIVRE.l} h={LIVRE.h} cle={`livre|${titre}|${sous}|${grand}|${bas}|${couverture}`} images={[im, masque]} peindre={(g) => { const a = imagePrete(im), b = imagePrete(masque); if (!a) return; g.drawImage(b ? colorer(a, b, couverture) : a, 0, 0, LIVRE.l, LIVRE.h); const T = titresDuLivre(q, L); g.drawImage(T.c, T.x, T.y); }} />
			</div>
			{L.filter((x) => x.texte).map((x) => { const [a, b] = F(0.5, x.v), m = mesurer(x.texte, {police: x.serif ? SERIF : SERRE, taille: x.taille, graisse: 700, serre: 'serre' in x ? 6 : 0}).l; return <Mots key={x.v} x={X + a * k} y={Y + b * k} texte={x.texte} police={x.serif ? SERIF : SERRE} taille={x.taille * large * Math.min(1, 700 / m)} graisse={700} />; })}
		</AbsoluteFill>
	);
};

/* ---------- la grande porte : elle s'ouvre vraiment, sur une vraie salle ---------- */
/** la zone de l'image où bougent les battants, et le fronton où se visse la plaque (points de l'image) */
const PORTE = {x: 385, y: 750, l: 680, h: 1310}, FRONTON = {x: 726, y: 686, l: 704, h: 174}, VUES = 16;
/** le nom sur la plaque du fronton : une ligne, ou deux quand il est long */
const surLeFronton = (x: string): {e: Ecriture; N: string[]} => {
	const e0: Ecriture = {police: SERIF, taille: 66, graisse: 700, serre: 4}, l = FRONTON.l - 110, un = tenir(x, e0, l); if (un.taille >= 48 || !x.includes(' ')) return {e: un, N: [x]};
	for (let q = 50; ; q -= 2) { const e = {...e0, taille: q}, L = equilibrees(x, e, l); if ((L.length <= 2 && L.every((z) => z.l <= l)) || q <= 24) return {e, N: L.slice(0, 2).map((z) => z.mots.map((m) => m.texte).join(' '))}; }
};
/** une grande porte à deux battants dans une salle haute ; elle s'ouvre entre `ouvre` et `ouvre + 1,3` s ; `plaque` : ce qui est gravé au-dessus */
export const PorteSalle: React.FC<{plaque: string; ouvre?: number}> = ({plaque, ouvre = 1}) => {
	const t = useT(), d = useDureePlan(), im = ADR('decor-dec_porte'), U = Array.from({length: VUES}, (_, i) => ADR(`decor-dec_porte_${String(i).padStart(2, '0')}`)), o = clamp((t - ouvre) / 1.3), vue = Math.round((o < 0.5 ? 2 * o * o : 1 - Math.pow(-2 * o + 2, 2) / 2) * (VUES - 1)), avance = prog(t, 0, Math.max(2.4, Math.min(d, 6))), z = 0.88 + 0.07 * avance + 0.17 * prog(t, ouvre + 0.2, ouvre + 2.2);
	const X = clamp(540 - 726 * z, 1080 - LIVRE.l * z, 0), Y = clamp(900 - 1190 * z, 1920 - LIVRE.h * z, 0), {e, N} = surLeFronton(plaque.toUpperCase()), hm = mesurer('H', e).haut, p = plaqueGravee(FRONTON.l - 40, FRONTON.h - 50, N.map((texte, i) => ({texte, x: (FRONTON.l - 40) / 2, y: (FRONTON.h - 50 + hm) / 2 + (i - (N.length - 1) / 2) * e.taille * 1.16, e})), {ep: 8, biseau: 5, ombre: 14, brosse: 0.8, rayon: 5, vis: 8});
	return (
		<AbsoluteFill style={{overflow: 'hidden', background: NUIT, transform: secousse(t - ouvre, 0.35) || undefined}}>
			<div style={{position: 'absolute', left: 0, top: 0, width: LIVRE.l, height: LIVRE.h, transformOrigin: '0 0', transform: `translate(${X.toFixed(2)}px, ${Y.toFixed(2)}px) scale(${z.toFixed(5)})`}}>
				<Toile local opaque x={0} y={0} l={LIVRE.l} h={LIVRE.h} cle={`porte|${plaque}`} images={[im]} peindre={(g) => { const a = imagePrete(im); if (a) g.drawImage(a, 0, 0, LIVRE.l, LIVRE.h); g.drawImage(p.c, FRONTON.x - p.l / 2 - p.x, FRONTON.y - p.h / 2 - p.y); }} />
				{vue > 0 && <Toile local x={PORTE.x} y={PORTE.y} l={PORTE.l} h={PORTE.h} cle={`battants|${vue}`} images={U} peindre={(g) => { const a = imagePrete(U[vue]); if (a) g.drawImage(a, 0, 0, PORTE.l, PORTE.h); }} />}
			</div>
			<Mots x={X + FRONTON.x * z} y={Y + FRONTON.y * z} texte={N.join('\n')} police={SERIF} taille={Math.round(e.taille * z)} pas={1.16} graisse={700} />
		</AbsoluteFill>
	);
};
