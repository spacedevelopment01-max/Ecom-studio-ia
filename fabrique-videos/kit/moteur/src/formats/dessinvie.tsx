// Style « Le dessin qui prend vie » (dessinvie) : un vrai carnet d'artiste ouvert sur sa table. Un crayon trace chaque dessin trait par
// trait pendant que la voix raconte ; un pinceau y pose la couleur, comme une aquarelle ; puis le dessin sort de la page, en relief, et
// vit (il bat des ailes, respire, vogue) au-dessus de sa trace restée sur le papier. La caméra plonge dedans pour passer au suivant.
// Recette : recettes/styles/dessinvie.md. Exemple complet : exemples/styles/dessinvie.tsx.
// Coordonnées 1080 × 1920. Le format dessine ses propres sous-titres (sur une bande de papier, en bas) : "sousTitres": "aucun".
import React, {createContext, useContext, useId, useMemo} from 'react';
import {AbsoluteFill, Easing, Freeze, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {usePolicesA, useTA, useTempsVideo, val, Anime, entreA, hasard, CALADEA, MANUSCRITE, MOTS_A, insec, COUVERTURE_A, BAS_ST, tailleLigne} from './trait';
import type {Mot} from './trait';
import {Argile, ObjetDessin} from '../pate';
import {DecorPate} from '../decors-pate';
import type {HeurePate} from '../decors-pate';
import {grouperMots} from '../groupes';
import {pousse} from '../mouvement';
import {borne, clarte, mele, siClair} from '../vie';
import {PIECES} from '../pieces';
import {SIGNES, UNIV} from '../univers';
import {choisi} from '../absents';

// ---------- les papiers ----------
export type PapierDv = {papier: string; bord: string; encre: string; accent: string; grain: number; nuit?: boolean};
export const PAPIERS_DV: Record<string, PapierDv> = {
	creme: {papier: '#f3e8d2', bord: '#d9c49c', encre: '#33251a', accent: '#b5562b', grain: 0.16},
	aquarelle: {papier: '#f6f2e9', bord: '#ddd3bf', encre: '#2c2f36', accent: '#2f6f9f', grain: 0.2},
	kraft: {papier: '#d8b98e', bord: '#b8925f', encre: '#2a1b10', accent: '#f6efe2', grain: 0.22},
	bleu: {papier: '#e9eff2', bord: '#c9d6dd', encre: '#22303b', accent: '#c4472f', grain: 0.14},
	nuit: {papier: '#1d2431', bord: '#10151e', encre: '#f2e9d6', accent: '#f3c969', grain: 0.12, nuit: true},
};
/** les cinq carnets modélisés (image 1160 × 2062, posée en -40, -71) : ce que tient la main de l'artiste, et comment son papier prend la couleur */
const CARNETS: Record<string, {outil: 'crayon' | 'plume' | 'blanc'; pose: 'clair' | 'couvrant' | 'nuit'}> = {creme: {outil: 'crayon', pose: 'clair'}, aquarelle: {outil: 'crayon', pose: 'clair'}, kraft: {outil: 'crayon', pose: 'couvrant'}, bleu: {outil: 'plume', pose: 'clair'}, nuit: {outil: 'blanc', pose: 'nuit'}};
const rgb = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : [240, 230, 210]);
/** le carnet d'un papier : le sien, ou le plus proche pour un papier composé à la main */
const carnetDe = (fond: string | PapierDv) => { if (typeof fond === 'string') return CARNETS[fond] ? fond : 'creme'; if (fond.nuit || clarte(fond.papier) < 0.42) return 'nuit'; const a = rgb(fond.papier); let nom = 'creme', m = 1e9; for (const n of ['creme', 'aquarelle', 'kraft', 'bleu']) { const b = rgb(PAPIERS_DV[n].papier), e = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (e < m) { m = e; nom = n; } } return nom; };
const PapierCtx = createContext<PapierDv>(PAPIERS_DV.creme), CarnetCtx = createContext('creme');
export const usePapierDv = () => useContext(PapierCtx);
/** 1 quand le dessin est parti en voyage (`VoyageDv`) : sa trace ne le suit pas */
const PartiCtx = createContext(0);

// ---------- mesurer un chemin (longueur, point, boîte) : le navigateur du rendu le fait pour nous ----------
const NS = 'http://www.w3.org/2000/svg';
let svgMesure: SVGSVGElement | null = null;
const CACHE = new Map<string, {p: SVGPathElement; L: number; b: {x: number; y: number; w: number; h: number}}>();
export const mesurerDv = (d: string) => {
	const c = CACHE.get(d);
	if (c) return c;
	if (!svgMesure) {
		svgMesure = document.createElementNS(NS, 'svg') as SVGSVGElement;
		svgMesure.setAttribute('style', 'position:absolute;left:-9999px;top:0;width:10px;height:10px;overflow:hidden;visibility:hidden');
		document.body.appendChild(svgMesure);
	}
	const p = document.createElementNS(NS, 'path') as SVGPathElement;
	p.setAttribute('d', d);
	svgMesure.appendChild(p);
	let L = 0, b = {x: 0, y: 0, w: 0, h: 0};
	try { L = p.getTotalLength(); const bb = p.getBBox(); b = {x: bb.x, y: bb.y, w: bb.width, h: bb.height}; } catch {}
	const r = {p, L, b};
	CACHE.set(d, r);
	return r;
};
export const pointDv = (d: string, k: number): [number, number, number] => {
	const m = mesurerDv(d), l = Math.max(0, Math.min(1, k)) * m.L;
	try {
		const a = m.p.getPointAtLength(l), b = m.p.getPointAtLength(Math.min(m.L, l + 2)), a0 = m.p.getPointAtLength(Math.max(0, l - 2));
		return [a.x, a.y, Math.atan2(b.y - a0.y, b.x - a0.x)];
	} catch { return [0, 0, 0]; }
};

/** un chemin lisse qui passe par des points [[x, y], …] (fermé ou non) : pratique pour dessiner une côte, un relief, un corps */
export const lisseDv = (pts: [number, number][], ferme = true, tension = 0.5): string => {
	const n = pts.length;
	if (n < 2) return '';
	const P = (i: number) => ferme ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
	let d = `M ${P(0)[0]} ${P(0)[1]}`;
	const fin = ferme ? n : n - 1;
	for (let i = 0; i < fin; i++) {
		const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
		const c1 = [p1[0] + (p2[0] - p0[0]) * tension / 3, p1[1] + (p2[1] - p0[1]) * tension / 3];
		const c2 = [p2[0] - (p3[0] - p1[0]) * tension / 3, p2[1] - (p3[1] - p1[1]) * tension / 3];
		d += ` C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`;
	}
	return ferme ? d + ' Z' : d;
};
/** une ellipse en chemin (pour un trait qui se dessine) */
export const ovaleDv = (cx: number, cy: number, rx: number, ry: number, depart = -90) => {
	const a = (depart * Math.PI) / 180, x0 = cx + rx * Math.cos(a), y0 = cy + ry * Math.sin(a), x1 = cx - rx * Math.cos(a), y1 = cy - ry * Math.sin(a);
	return `M ${x0} ${y0} A ${rx} ${ry} 0 1 1 ${x1} ${y1} A ${rx} ${ry} 0 1 1 ${x0} ${y0}`;
};

// ---------- un dessin qui se trace, se colore, puis sort de la page ----------
export type TraitDv = string | {d: string; ep?: number; c?: string; op?: number};
export type LavisDv = {d: string; c: string; op?: number; depuis?: [number, number]};
const dTrait = (t: TraitDv) => (typeof t === 'string' ? t : t.d);
/** la main arrive un peu avant le premier trait */
const AVANT = 0.42, secondes = (v: number) => Math.round(v * 1000) / 1000;
/** le dessin quitte la page : il se soulève d'un coup, dépasse un peu, et se pose à sa hauteur. Il ne commence à vivre (battre des ailes, tanguer…) que `LEVE` secondes plus tard : on le voit d'abord sortir, entier */
const LEVE = 0.3, souleve = (u: number) => (u <= 0 ? 0 : 1 - Math.exp(-6.5 * u) * Math.cos(9.5 * u));

/** ce que croquis.ts trace et colore : `tp` et `tl` = les secondes depuis le début du tracé et de la couleur */
const Page: React.FC<{tp: number; dp: number; tl: number; dl: number; force: number; ebauche?: number; ep?: number; mine?: string; outil?: boolean; couvre?: boolean; op?: number; cadre?: string; children: React.ReactNode}> = ({tp, dp, tl, dl, force, ebauche = 0, ep = 5, mine, outil = true, couvre = true, op = 1, cadre, children}) => {
	const pap = usePapierDv(), C = CARNETS[useContext(CarnetCtx)];
	return <g data-croquis={[tp, dp, tl, dl, force, ebauche].map(secondes).join(' ')} data-papier={C.pose} data-mine={mine || pap.encre} data-ep={secondes(ep)} data-outil={outil ? C.outil : undefined} data-couvre={couvre ? '' : undefined} data-cadre={cadre} opacity={op < 1 ? op : undefined}>{children}</g>;
};

/** un dessin tel qu'il sort de la page : ses zones de couleur modelées dans la matière de la chaîne, ses traits en fins cordons */
const PateDv: React.FC<{traits?: TraitDv[]; lavis?: LavisDv[]; ep?: number; encre?: string; s?: number; op?: number; ombre?: boolean}> = ({traits = [], lavis = [], ep = 5, encre, s = 1, op = 1, ombre = true}) => {
	const pap = usePapierDv(), E = encre || pap.encre, zones = new Set(lavis.map((l) => l.d)), k = Math.sqrt(s), w = ep / k;
	return (
		<g data-bloc={ombre ? Math.max(6, Math.round(54 / k)) : ''} opacity={op}>
			{lavis.map((l, i) => <path key={'l' + i} d={l.d} fill={(l.op ?? 0.9) >= 0.7 ? l.c : mele(pap.papier, l.c, Math.min(1, (l.op ?? 0.9) + 0.15))} fillRule="evenodd" />)}
			{traits.map((tr, i) => { const o = typeof tr === 'string' ? {} as {c?: string; ep?: number; op?: number} : tr; return zones.has(dTrait(tr)) && (o.ep ?? ep) < 10 ? null : <path key={'t' + i} d={dTrait(tr)} fill="none" stroke={o.c || E} strokeWidth={Math.max(w, (o.ep ?? ep) / k)} strokeOpacity={o.op ?? 1} strokeLinecap="round" strokeLinejoin="round" data-argile="cordon" />; })}
		</g>
	);
};

/**
 * Un dessin : `traits` = les traits de crayon dans l'ordre (chemins SVG, coordonnées locales), tracés un à un de `debut` à
 * `debut + duree` (temps du plan) ; `lavis` = les zones de couleur, posées ensuite au pinceau ; puis il sort de la page en relief
 * (`relief={false}` : il reste dessiné sur le papier) ; `vie` = l'animation une fois sorti : (secondes depuis qu'il vit, montée 0→1)
 * → transformation SVG (voir battreDv, respirerDv, balancerDv, flotterDv). `x, y, s, rot` placent le dessin.
 * `releve` = ce qui sort à sa place quand ses morceaux ne bougent pas ensemble (deux ailes) ; `cadre` = [x, y, l, h] : peint dans un bord laissé à la main.
 * Les `children` (autres dessins, parties qui bougent) sont dans le même repère, et bougent avec lui.
 */
export const DessinDv: React.FC<{x?: number; y?: number; s?: number; rot?: number; debut?: number; duree?: number; traits?: TraitDv[]; lavis?: LavisDv[]; lavisDebut?: number; lavisDuree?: number; ep?: number; encre?: string; plume?: boolean; vie?: (tv: number, k: number) => string; vivantA?: number; op?: number; miroir?: boolean; couvre?: boolean; relief?: boolean; releve?: (tv: number, k: number) => React.ReactNode; cadre?: [number, number, number, number]; children?: React.ReactNode}> = ({x = 0, y = 0, s = 1, rot = 0, debut = 0, duree, traits = [], lavis = [], lavisDebut, lavisDuree = 1, ep = 5, encre, plume = true, vie, vivantA, op = 1, miroir, couvre = true, relief, releve, cadre, children}) => {
	const t = useTA(), pap = usePapierDv(), parti = useContext(PartiCtx), E = encre || pap.encre;
	const mes = useMemo(() => traits.map((tr) => mesurerDv(dTrait(tr)).L || 1), [traits]), total = mes.reduce((a, b) => a + b, 0) * s;
	const D = duree ?? Math.max(0.5, Math.min(4, total / 1500 + traits.length * 0.04)), finTrace = debut + D, lD = lavisDebut ?? finTrace + 0.04;
	const vA = vivantA ?? (lavis.length ? lD + lavisDuree * 0.7 : finTrace), u = t - vA, uv = Math.max(0, u - LEVE), kv = entreA(t, vA + LEVE, vA + LEVE + 0.5), tf = vie && t >= vA ? vie(uv, kv) : '';
	// l'esquisse : une seconde avant le crayon, la forme est déjà là, à peine posée (les lignes de construction). La page ne s'ouvre jamais vide
	const kE = traits.length ? entreA(t, debut - 1.15, debut - 0.75) * (1 - entreA(t, finTrace + 0.2, finTrace + 0.9)) : 0;
	if (kE <= 0 && t < debut - AVANT && t < lD - AVANT) return null;
	const sort = relief ?? (lavis.length > 0 || Boolean(vie)), force = (sort ? 1 - 0.62 * borne((u - 0.08) / 0.5) : 1) * (1 - parti), h = sort ? souleve(u) : 0, w = ep / Math.sqrt(s), zones = new Set(lavis.map((l) => l.d));
	return (
		<g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
			{force > 0.01 && (kE > 0 || t > debut - AVANT || t > lD - AVANT) && (
				<g transform={miroir ? 'scale(-1 1)' : undefined}>
					<Page tp={Math.min(9, t - debut)} dp={D} tl={lavis.length ? Math.min(9, t - lD) : -1} dl={lavisDuree} force={force} ebauche={kE} ep={ep} mine={E} outil={plume} couvre={couvre} op={op} cadre={cadre && cadre.join(' ')}>
						{lavis.map((l, i) => <path key={'l' + i} d={l.d} fill={l.c} fillRule="evenodd" fillOpacity={Math.max(0.35, l.op ?? 0.9)} data-trait="lavis" />)}
						{traits.map((tr, i) => { const o = typeof tr === 'string' ? {} as {c?: string; ep?: number; op?: number} : tr; return <path key={'t' + i} d={dTrait(tr)} fill="none" stroke={o.c || E} strokeWidth={(o.ep ?? ep) / Math.sqrt(s)} strokeOpacity={o.op ?? 1} strokeLinecap="round" strokeLinejoin="round" data-trait="mine" />; })}
					</Page>
				</g>
			)}
			<g transform={`${miroir ? 'scale(-1 1) ' : ''}${tf}`}>
				{sort && u > 0 && (
					<g transform={`translate(${secondes((miroir ? 7 : -7) * h / s)} ${secondes(-18 * h / s)}) scale(${secondes(1 + 0.03 * h)})`} opacity={releve ? secondes(borne(u / 0.2) * op) : undefined}>
						{releve ? releve(uv, kv) : <PateDv traits={traits} lavis={lavis} ep={ep} encre={E} s={s} op={secondes(borne(u / 0.2) * op)} />}
					</g>
				)}
				{children}
			</g>
		</g>
	);
};

/**
 * N'importe quel dessin déjà fait, tracé et coloré par l'artiste : un émoji (`e="🦋"`, il devient son objet en relief), une pièce de la réserve
 * (`<PiecePate …>`), un personnage, ou tes propres formes, données en `children` autour de (0, 0). Il se trace au crayon (`duree`), se
 * colore au pinceau (`couleur` = combien de temps), puis sort de la page en relief et vit (`vie`), ou reste peint sur le papier (`relief={false}`).
 */
export const CroquisDv: React.FC<{x?: number; y?: number; s?: number; rot?: number; e?: string; taille?: number; debut?: number; duree?: number; couleur?: number; ep?: number; plume?: boolean; relief?: boolean; vie?: (tv: number, k: number) => string; vivantA?: number; op?: number; miroir?: boolean; couvre?: boolean; children?: React.ReactNode}> = ({x = 540, y = 800, s = 1, rot = 0, e, taille = 520, debut = 0, duree = 1.4, couleur = 1.1, ep = 5, plume = true, relief = true, vie, vivantA, op = 1, miroir, couvre = true, children}) => {
	const t = useTA(), parti = useContext(PartiCtx), lD = debut + duree + 0.04, vA = vivantA ?? lD + couleur * 0.75, u = t - vA, tf = vie && relief && u >= 0 ? vie(Math.max(0, u - LEVE), borne((u - LEVE) / 0.5)) : '', force = (relief ? 1 - 0.62 * borne((u - 0.08) / 0.5) : 1) * (1 - parti), h = relief ? souleve(u) : 0, kE = entreA(t, debut - 1.15, debut - 0.75) * (1 - entreA(t, debut + duree + 0.2, debut + duree + 0.9));
	if (kE <= 0 && t < debut - AVANT) return null; const quoi = <>{e && <ObjetDessin e={e} x={0} y={0} taille={taille} />}{children}</>;
	return (
		<g transform={`translate(${x} ${y}) rotate(${rot}) scale(${miroir ? -s : s} ${s})`}>
			{/* le modèle ne bouge pas pendant qu'on le dessine */}
			{force > 0.01 && <Page tp={Math.min(9, t - debut)} dp={duree} tl={Math.min(9, t - lD)} dl={couleur} force={force} ebauche={kE} ep={ep} outil={plume} couvre={couvre} op={op}><Freeze frame={0}>{quoi}</Freeze></Page>}
			{relief && u > 0 && <g transform={tf || undefined}><g transform={`translate(${secondes(-7 * h / s)} ${secondes(-18 * h / s)}) scale(${secondes(1 + 0.03 * h)})`}><g data-bloc={Math.max(6, Math.round(54 / Math.sqrt(s)))} opacity={secondes(borne(u / 0.2) * op)}>{quoi}</g></g></g>}
		</g>
	);
};

/** un grand fond peint sur la page (une mer autour d'une carte, un ciel), dans un `cadre` [x, y, largeur, hauteur] aux bords laissés au pinceau */
export const FondPeintDv: React.FC<{couleur: string; cadre?: [number, number, number, number]; debut?: number; duree?: number; op?: number}> = ({couleur, cadre = [66, 330, 930, 1060], debut = 0, duree = 1, op = 0.8}) => {
	const [x, y, l, h] = cadre; return <DessinDv debut={debut - 0.02} duree={0.02} lavisDebut={debut} lavisDuree={duree} lavis={[{d: `M ${x - 30} ${y - 30} H ${x + l + 30} V ${y + h + 30} H ${x - 30} Z`, c: couleur, op}]} cadre={cadre} relief={false} couvre={false} />;
};

/**
 * Un paysage peint sur la page : l'un des 38 décors de la réserve (« foret », « village », « fond_marin »…), esquissé au crayon puis peint à l'aquarelle, dans un
 * cadre `[x, y, largeur, hauteur]` aux bords laissés à la main. Il reste sur le papier : ce qui vit sort de la page devant lui. `sol` : où tombe son sol sur la page.
 */
export const PaysageDv: React.FC<{nom: string; cadre?: [number, number, number, number]; sol?: number; x?: number; s?: number; debut?: number; duree?: number; couleur?: number; heure?: HeurePate; plume?: boolean; op?: number}> = ({nom, cadre = [66, 420, 930, 880], sol, x = 540, s = 0.86, debut = 0, duree = 1.6, couleur = 1.6, heure = 'jour', plume = true, op = 1}) => {
	const t = useTA(), [cx, cy, cl, ch] = cadre, pied = sol ?? cy + ch - 60, lD = debut + duree * 0.7, kE = entreA(t, debut - 1.15, debut - 0.75) * (1 - entreA(t, debut + duree + 0.2, debut + duree + 0.9)); if (kE <= 0 && t < debut - AVANT) return null;
	return (
		<g transform={`translate(${x} ${pied}) scale(${s}) translate(-540 -1330)`}>
			<Page tp={Math.min(9, t - debut)} dp={duree} tl={Math.min(9, t - lD)} dl={couleur} force={1} ebauche={kE} ep={4} outil={plume} couvre={false} op={op} cadre={[(cx - x) / s + 540, (cy - pied) / s + 1330, cl / s, ch / s].map(Math.round).join(' ')}><Freeze frame={0}><DecorPate nom={nom} t={0} heure={heure} /></Freeze></Page>
		</g>
	);
};

// ---------- les animations de vie (à passer dans `vie`) ----------
/** des ailes qui battent : écrase le dessin sur l'axe x (autour de x = 0) ; `vitesse` = battements par seconde */
export const battreDv = (vitesse = 2.2, amplitude = 0.7) => (tv: number, k: number) => `scale(${1 - k * amplitude * (0.5 - 0.5 * Math.cos(tv * vitesse * 2 * Math.PI))} 1)`;
/** une respiration (gonfle doucement autour du point (cx, cy)) */
export const respirerDv = (cx = 0, cy = 0, amplitude = 0.035, vitesse = 0.9) => (tv: number, k: number) => { const z = 1 + k * amplitude * Math.sin(tv * vitesse * 2 * Math.PI); return `translate(${cx} ${cy}) scale(${z}) translate(${-cx} ${-cy})`; };
/** un balancement (arbre, fleur, bateau) autour du point (cx, cy) */
export const balancerDv = (cx = 0, cy = 0, degres = 4, vitesse = 0.5) => (tv: number, k: number) => `rotate(${k * degres * Math.sin(tv * vitesse * 2 * Math.PI)} ${cx} ${cy})`;
/** flotte de haut en bas (nuage, bateau, ballon) */
export const flotterDv = (amplitude = 12, vitesse = 0.4) => (tv: number, k: number) => `translate(0 ${k * amplitude * Math.sin(tv * vitesse * 2 * Math.PI)})`;
/** avance tout droit (nuage qui passe, poisson qui nage) de `vx, vy` pixels par seconde */
export const avancerDv = (vx = 40, vy = 0) => (tv: number, k: number) => `translate(${tv * vx * k} ${tv * vy * k})`;
/** combine plusieurs animations */
export const ensembleDv = (...f: ((tv: number, k: number) => string)[]) => (tv: number, k: number) => f.map((g) => g(tv, k)).join(' ');

// ---------- un dessin qui voyage le long d'un chemin ----------
/** fait voyager ses `children` (dessinés autour de 0, 0) le long du chemin `d`, de `debut` à `debut + duree` ; `tourne` = suit la pente. Sa trace au crayon reste où il est né */
export const VoyageDv: React.FC<{d: string; debut?: number; duree?: number; tourne?: boolean; boucle?: boolean; children: React.ReactNode}> = ({d, debut = 0, duree = 3, tourne, boucle, children}) => {
	const t = useTA(); let k = (t - debut) / duree; if (boucle) k = ((k % 1) + 1) % 1; else k = Math.max(0, Math.min(1, k));
	const e = boucle ? k : Easing.inOut(Easing.sin)(k), [x, y, a] = pointDv(d, e);
	return <PartiCtx.Provider value={boucle ? 1 : borne((t - debut) / 0.35)}><g transform={`translate(${x} ${y}) rotate(${tourne ? (a * 180) / Math.PI : 0})`}>{children}</g></PartiCtx.Provider>;
};

/** un chemin en petites billes posées une à une sur la page (une route, une migration, un trajet) ; `pas` = l'écart entre deux billes */
export const CheminDv: React.FC<{d: string; debut?: number; duree?: number; couleur?: string; ep?: number; pas?: number}> = ({d, debut = 0, duree = 1.5, couleur, ep = 6, pas = 22}) => {
	const t = useTA(), pap = usePapierDv(), p = entreA(t, debut, debut + duree, 0, 1, Easing.inOut(Easing.quad)), P = useMemo(() => { const L = mesurerDv(d).L, n = Math.max(2, Math.round(L / Math.max(pas, ep * 2.6))); return Array.from({length: n + 1}, (_, i) => pointDv(d, i / n)); }, [d, pas, ep]);
	if (p <= 0) return null; const r = Math.max(5, ep * 1.05);
	return <g fill={couleur || pap.accent} data-argile="fin">{P.map(([x, y], i) => { const k = borne((p * (P.length + 3) - i) / 3); return k > 0 ? <circle key={i} r={r} transform={`translate(${secondes(x)} ${secondes(y)}) scale(${secondes(k < 1 ? souleve(k * 0.5) : 1)})`} /> : null; })}</g>;
};

/** une étiquette écrite à la main, qui s'écrit de gauche à droite sous la pointe du crayon ; `souligne` = un trait dessous */
export const EcritDv: React.FC<{x: number; y: number; texte: string; taille?: number; debut?: number; duree?: number; couleur?: string; align?: 'start' | 'middle' | 'end'; rot?: number; souligne?: boolean}> = ({x, y, texte, taille = 56, debut = 0, duree, couleur, align = 'middle', rot = -2, souligne}) => {
	const t = useTA(), pap = usePapierDv(), nuit = Boolean(pap.nuit), id = useId().replace(/[^a-zA-Z0-9]/g, ''), D = duree ?? Math.max(0.4, texte.length * 0.045), p = entreA(t, debut, debut + D, 0, 1, Easing.linear); if (p <= 0 && t < debut - AVANT) return null;
	const corps = taille * 1.1, w = tailleTexte(texte, corps) + 24, x0 = align === 'middle' ? x - w / 2 : align === 'end' ? x - w : x, C = couleur || pap.encre, ps = entreA(t, debut + D, debut + D + 0.35), mode = nuit || clarte(C) > 0.72 ? 'craie' : 'encre';
	const guide = `M ${x0} ${y - taille * 0.1} ` + Array.from({length: Math.max(2, texte.length)}, (_, i) => { const a = w / Math.max(2, texte.length); return `q ${secondes(a / 2)} ${i % 2 ? taille * 0.34 : -taille * 0.62} ${secondes(a)} 0`; }).join(' ');
	return (
		<g transform={`rotate(${rot} ${x} ${y})`}>
			{p > 0 && <>
				<clipPath id={`ec${id}`}><rect x={x0 - 30} y={y - taille * 1.3} width={(w + 60) * p} height={taille * 1.95} /></clipPath>
				<text x={x} y={y} textAnchor={align} clipPath={p < 1 ? `url(#ec${id})` : undefined} data-argile={mode} style={{fontFamily: MANUSCRITE, fontWeight: 400, fontSize: corps, fill: C}}>{insec(texte)}</text>
				{souligne && ps > 0 && <path d={`M ${x0 + 14} ${y + taille * 0.3} q ${w * 0.25} ${-8} ${w * 0.5} 2 t ${w * 0.45} -4`} fill="none" stroke={pap.accent} strokeWidth={8} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - ps} data-argile={nuit || clarte(pap.accent) > 0.72 ? 'craie' : 'encre'} />}
			</>}
			{t < debut + D + 0.3 && <Page tp={t - debut} dp={D} tl={-1} dl={1} force={1} couvre={false}><path d={guide} fill="none" stroke="#000" strokeWidth={2} data-trait="guide" /></Page>}
		</g>
	);
};
/** la largeur d'un mot écrit à la main (mesurée une fois) */
const LARGEURS = new Map<string, number>(); let regle: CanvasRenderingContext2D | null = null;
const tailleTexte = (texte: string, corps: number) => { if (typeof document === 'undefined') return texte.length * corps * 0.46; const pret = document.fonts.check(`400 50px CaveatBrush`), cle = texte + corps + pret; let v = LARGEURS.get(cle); if (v === undefined) { regle = regle || document.createElement('canvas').getContext('2d')!; regle.font = `400 ${corps}px ${MANUSCRITE}`; v = regle.measureText(insec(texte)).width; LARGEURS.set(cle, v); } return v; };

// ---------- la page ----------
/** le titre écrit à la main en haut de la page, souligné */
export const TitreDv: React.FC<{texte: string; debut?: number; y?: number; taille?: number}> = ({texte, debut = -1, y = 262, taille = 76}) => {
	const pap = usePapierDv(), lignes = texte.split('\n'), corps = Math.min(taille, ...lignes.map((l) => (taille * 860) / Math.max(1, tailleTexte(l, taille * 1.1)))), pas = Math.min(0.4, debut < 0 ? 0.1 : 0.4);
	// un titre commencé avant la première image y est déjà écrit en entier
	return <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>{lignes.map((l, i) => <EcritDv key={i} x={540} y={y + i * corps * 1.12} texte={l} taille={corps} debut={debut + i * pas} duree={debut < 0 ? Math.min(Math.max(0.4, l.length * 0.045), Math.max(0.05, -debut - i * pas - 0.05)) : undefined} couleur={pap.encre} rot={-1.5} souligne={i === lignes.length - 1} />)}</svg>;
};
/** le carnet sur sa table */
const Carnet: React.FC<{nom: string; sol?: boolean}> = ({nom, sol}) => <image data-argile="plat" data-sol={sol ? (nom === 'aquarelle' ? '52 119 978 1426' : '-20 97 1058 1466') : undefined} href={staticFile(`objets/bureau-dv_${nom}.webp`)} x={-40} y={-71} width={1160} height={2062} preserveAspectRatio="none" />;
/** ce que l'artiste a griffonné dans les coins : le signe du sujet, au crayon, tout petit */
const COINS: [number, number, number, number][] = [[24, 128, 62, -14], [958, 132, 58, 11], [20, 1462, 56, 9]];
const Coins: React.FC = () => <>{COINS.map(([x, y, l, r], i) => <g key={i} transform={`translate(${x} ${y}) rotate(${r} ${l / 2} ${l / 2}) scale(${l / 100})`}><Page tp={9} dp={1} tl={-1} dl={1} force={0.36} ep={3} outil={false} couvre={false}><path d={SIGNES[UNIV.signe] || SIGNES.etoile} fill="#777" fillRule="evenodd" /></Page></g>)}</>;
/** la page d'avant finit de tourner autour de la reliure, à gauche : elle se cintre, s'assombrit en se levant, et fait de l'ombre sur la nouvelle. Sur la planche d'aquarelle, la feuille est retirée d'un geste. */
const PageTourne: React.FC<{t: number; nom: string}> = ({t, nom}) => {
	const id = useId().replace(/[^a-zA-Z0-9]/g, ''), clair = mele(usePapierDv().papier, '#ffffff', 0.55), k = borne(t / 0.42), sombre = (o: number, a: number) => <stop offset={o} stopColor="#1a0d06" stopOpacity={a} />;
	if (k >= 1) return null;
	if (nom === 'aquarelle') return (
		<g transform={`translate(${-420 - 1000 * k * k} ${-60 * k}) rotate(${-7 - 9 * k} 540 830)`}>
			<clipPath id={`pa${id}`}><path d="M52 119H1030V1545H52Z" /></clipPath>
			<linearGradient id={`po${id}`} gradientUnits="userSpaceOnUse" x1={1030} x2={1110} y1={0} y2={0}>{sombre(0, 0.5)}{sombre(0.4, 0.17)}{sombre(1, 0)}</linearGradient>
			<linearGradient id={`pc${id}`} gradientUnits="userSpaceOnUse" x1={0} x2={0} y1={1545} y2={1625}>{sombre(0, 0.5)}{sombre(0.4, 0.17)}{sombre(1, 0)}</linearGradient>
			<path d="M1030 150L1110 230V1625L1030 1545Z" fill={`url(#po${id})`} data-argile="plat" /><path d="M80 1545H1030L1110 1625H160Z" fill={`url(#pc${id})`} data-argile="plat" />
			<g clipPath={`url(#pa${id})`}><Carnet nom={nom} /></g>
		</g>
	);
	const e = 0.62 * (1 - k) ** 1.3, x = -20 + 1058 * e, lev = 30 + 74 * (1 - e), haut = 97 - lev, bas = 1563 + lev * 0.6, c = 24 + 60 * e, m = (a: number) => -20 + (x + 20) * a;
	const feuille = `M-20 97C${m(0.25)} ${97 - lev * 0.15} ${m(0.6)} ${haut} ${x} ${haut}Q${x + c} 830 ${x} ${bas}C${m(0.6)} ${bas} ${m(0.25)} ${1563 + lev * 0.1} -20 1563Z`;
	return (
		<g>
			<clipPath id={`pa${id}`}><path d={feuille} /></clipPath>
			<linearGradient id={`po${id}`} gradientUnits="userSpaceOnUse" x1={x} x2={x + 250} y1={0} y2={0}>{sombre(0, 0.52)}{sombre(0.4, 0.17)}{sombre(1, 0)}</linearGradient>
			<linearGradient id={`pc${id}`} gradientUnits="userSpaceOnUse" x1={-20} x2={x + c * 0.5} y1={0} y2={0}>{sombre(0, 0.44)}{sombre(0.16, 0.1)}{sombre(0.42, 0)}{sombre(0.72, 0.13)}{sombre(0.92, 0.36)}{sombre(1, 0.2)}</linearGradient>
			<path d={`M${x - 20} 97H${Math.min(1038, x + 250)}V1563H${x - 20}Z`} fill={`url(#po${id})`} data-argile="plat" />
			<g clipPath={`url(#pa${id})`}><g transform={`translate(0 830) scale(1 ${secondes((bas - haut) / 1440)}) translate(0 -830)`}><Carnet nom={nom} /></g></g>
			<path d={feuille} fill={`url(#pc${id})`} data-argile="plat" />
			<path d={`M${x} ${haut}Q${x + c} 830 ${x} ${bas}`} fill="none" stroke={clair} strokeOpacity={0.8} strokeWidth={4} data-argile="plat" />
		</g>
	);
};

/**
 * Une page du carnet : `fond` (creme, aquarelle, kraft, bleu, nuit), la caméra qui respire et peut plonger (`zoom` en images clés +
 * `vers`), `entree` = 'zoom' (on sort du dessin précédent) ou 'page' (une page qui tourne) ou 'aucune', `sortie` = le temps
 * (du plan) où la caméra plonge dans le dessin vers `sortieVers` pour passer au plan suivant (0,7 s ; mets-le 0,7 s avant la
 * fin du plan). `titre` = un titre écrit à la main en haut (visible dès l'image 0 avec titreDebut={-1}).
 */
export const PageDv: React.FC<{fond?: string | PapierDv; titre?: string; titreDebut?: number; titreY?: number; zoom?: Anime; vers?: [number, number]; entree?: 'zoom' | 'page' | 'aucune'; sortie?: number; sortieVers?: [number, number]; sousTitres?: boolean; children?: React.ReactNode}> = ({fond = 'creme', titre, titreDebut = -1, titreY = 262, zoom, vers = [540, 820], entree = 'zoom', sortie, sortieVers = [540, 800], sousTitres = true, children}) => {
	usePolicesA(); const t = useTA(), pap = typeof fond === 'string' ? choisi('PageDv', PAPIERS_DV, fond, 'creme') : fond, nom = carnetDe(fond);
	// la caméra au repos (sa lente approche, et le `zoom` demandé), puis ce qui ne dure qu'un instant : on recule en arrivant, on plonge en partant
	const z0 = Math.max(0.95, val(zoom, t, 1, 0.8)) * (1 + pousse(t, 0.018, 0.12)), ke = entree === 'zoom' ? 1 - entreA(t, 0, 0.6, 0, 1, Easing.out(Easing.cubic)) : 0, ks = sortie !== undefined ? entreA(t, sortie, sortie + 0.7, 0, 1, Easing.in(Easing.cubic)) : 0;
	const [vx, vy] = vers, z = z0 * (1 + 0.35 * ke) * (1 + 3.2 * ks), va = Math.min(1, ks * 1.6), cx = vx + (sortieVers[0] - vx) * va, cy = vy + (sortieVers[1] - vy) * va, sx = Math.sin(t * 0.7) * 8, sy = Math.cos(t * 0.55) * 6, q = z / z0;
	const elan: [number, number, number] | null = ke > 0.001 || ks > 0 ? [q, -q * (vx + sx) + z * (vx - cx) + cx + sx, -q * (vy + sy) + z * (vy - cy) + cy + sy] : null;
	// 3.34 : plus aucun voile entre deux pages (il laissait un écran vide) : on plonge dans le dessin, et la page suivante arrive déjà dessinée, un peu grossie, puis recule à sa place.
	return (
		<PapierCtx.Provider value={pap}><CarnetCtx.Provider value={nom}>
			<AbsoluteFill {...siClair(!pap.nuit)} style={{background: pap.papier, overflow: 'hidden'}}>
				<Argile viewBox="0 0 1080 1920" largeur={1080} hauteur={1920} fixe fond={pap.papier} gros={42} elan={elan}>
					<g transform={`translate(${cx + sx} ${cy + sy}) scale(${z}) translate(${-cx} ${-cy})`}>
						<Carnet nom={nom} sol />
						<Coins />
						{children}
						{entree === 'page' && <PageTourne t={t} nom={nom} />}
					</g>
					{titre && <g transform={ks > 0 && elan ? `translate(${elan[1]} ${elan[2]}) scale(${elan[0]})` : undefined}><TitreDv texte={titre} debut={titreDebut} y={titreY} /></g>}
				</Argile>
				{sousTitres && <SousTitresDv />}
			</AbsoluteFill>
		</CarnetCtx.Provider></PapierCtx.Provider>
	);
};

// les morceaux de sous-titres : 3 mots au plus, découpés comme partout (../groupes : un nombre reste avec ce qu'il compte)
const GROUPES_DV: Mot[][] = grouperMots(MOTS_A, 'bas', 3);

/** les sous-titres du format : à l'encre, sur une bande de papier posée en bas de la page ; le mot dit prend la couleur d'accent */
export const SousTitresDv: React.FC<{bas?: number; taille?: number}> = ({bas = BAS_ST, taille: taille0 = 70}) => {
	const pap = usePapierDv(), tv = useTempsVideo();
	if (COUVERTURE_A) return null;   // essai « Le dessin qui prend vie » : la couverture se fait sans sous-titres
	const i = GROUPES_DV.findIndex((g, k) => tv >= g[0].s - 0.05 && tv < (GROUPES_DV[k + 1] ? Math.min(GROUPES_DV[k + 1][0].s - 0.05, g[g.length - 1].e + 0.7) : g[g.length - 1].e + 0.7));
	if (i < 0) return null;
	const g = GROUPES_DV[i], mots = g.map((m) => m.w.replace(/[,:;]$/, '')), taille = tailleLigne(mots, CALADEA, 'italic 700', taille0, 0.32, 52);
	// 3.34 : sur le papier kraft, la couleur vive est celle du papier : le mot dit disparaissait. On le teinte alors de brique.
	const accentLisible = !pap.nuit && Math.abs(clarte(pap.accent) - clarte(pap.encre)) > 0.55 ? '#a8431c' : pap.accent;
	const k0 = entreA(tv, g[0].s - 0.05, g[0].s + 0.15);   // 3.33 : plein dès sa première image (jamais en fondu)
	return (
		<div style={{position: 'absolute', left: 0, right: 0, bottom: 1920 - bas, display: 'flex', justifyContent: 'center', pointerEvents: 'none'}}>
			{/* essai « frites » (juge : sous-titres gris sur beige, illisibles) : une bande de papier sous les mots, et les mots à venir bien visibles */}
			<div data-sous-titres style={{maxWidth: 864, textAlign: 'center', lineHeight: 1.12, transform: `translateY(${(1 - k0) * 10}px)`, background: pap.nuit ? '#2f3a4f' : '#fffaf0', borderRadius: 7, padding: '10px 28px', boxShadow: '0 5px 9px rgba(40,22,8,.34)'}}>
				{g.map((m, k) => {
					const dit = tv >= m.s - 0.04 && tv <= m.e + 0.05, vu = tv >= m.s - 0.04;
					return (
						<span key={k} style={{display: 'inline-block', margin: `0 ${taille * 0.16}px`, fontFamily: CALADEA, fontStyle: 'italic', fontWeight: 700, fontSize: taille, color: dit ? accentLisible : pap.encre, opacity: vu ? 1 : 0.6}}>
							{mots[k]}
						</span>
					);
				})}
			</div>
		</div>
	);
};

// ====================================================================================================================
// La bibliothèque : des dessins prêts, chacun tracé dans un ordre naturel (le contour, puis les détails), coloré, vivant.
// Tous se placent avec x, y (leur point d'appui), s (taille), debut (temps du plan) et duree (temps du tracé).
// ====================================================================================================================
type Base = {x?: number; y?: number; s?: number; rot?: number; debut?: number; duree?: number; vivant?: boolean; couleur?: string};

// --- le papillon (monarque par défaut : orange, nervures noires, points blancs), centre = le corps ---
const AILE_AV = 'M 8 -30 C 60 -125 185 -212 292 -206 C 304 -150 286 -84 244 -38 C 176 -12 84 -6 10 -6 Z';
const AILE_AR = 'M 10 0 C 92 -6 200 12 226 72 C 242 132 192 192 122 202 C 70 206 30 152 12 42 Z';
const NERV_AV = ['M 14 -14 C 92 -64 184 -146 276 -196', 'M 14 -10 C 112 -44 196 -84 256 -66', 'M 70 -60 C 124 -72 172 -46 206 -24', 'M 120 -112 C 170 -120 212 -110 246 -96'];
const NERV_AR = ['M 14 8 C 80 40 128 104 150 186', 'M 14 6 C 102 22 170 52 212 94', 'M 14 12 C 58 62 78 132 92 192'];
const POINTS_AV: [number, number][] = [[270, -186], [282, -160], [278, -130], [262, -100], [240, -70], [210, -44]];
const POINTS_AR: [number, number][] = [[210, 120], [196, 156], [168, 184], [132, 194], [96, 190]];
const pointsLavis = (pts: [number, number][], r = 6) => pts.map(([x, y]) => ({d: ovaleDv(x, y, r, r), c: '#ffffff', op: 0.95}));
/** le même chemin vu dans un miroir (chemins en coordonnées absolues : M, L, C, Q, S, T, Z) : pour la deuxième moitié d'un animal, d'une feuille, d'un visage */
export const miroirDv = (d: string) => d.replace(/(-?\d*\.?\d+)[\s,]+(-?\d*\.?\d+)/g, (_, x, y) => `${-Number(x)} ${y}`);
const CORPS_PAP = 'M 0 -62 C 12 -62 13 -30 11 0 C 10 40 6 92 0 112 C -6 92 -10 40 -11 0 C -13 -30 -12 -62 0 -62 Z', TETE_PAP = ovaleDv(0, -76, 15, 15), ANTENNE = 'M 5 -88 C 18 -130 36 -152 56 -170';
const TRAITS_AILE: TraitDv[] = [AILE_AV, AILE_AR, ...NERV_AV.map((d) => ({d, ep: 5})), ...NERV_AR.map((d) => ({d, ep: 5}))], enFace = (T: TraitDv[]): TraitDv[] => T.map((v) => (typeof v === 'string' ? miroirDv(v) : {...v, d: miroirDv(v.d)}));
const TRAITS_PAP: TraitDv[] = [...TRAITS_AILE, ...enFace(TRAITS_AILE), {d: CORPS_PAP, ep: 5}, {d: TETE_PAP, ep: 5}, {d: miroirDv(ANTENNE), ep: 6}, {d: ANTENNE, ep: 6}];
const lavisAile = (c: string): LavisDv[] => [{d: AILE_AV, c}, {d: AILE_AR, c}], POINTS: LavisDv[] = [...pointsLavis(POINTS_AV, 6.5), ...pointsLavis(POINTS_AR, 6)];
const CORPS: LavisDv[] = [{d: CORPS_PAP, c: '#2a1d14'}, {d: TETE_PAP, c: '#2a1d14'}, {d: ovaleDv(-57, -171, 7, 7), c: '#2a1d14'}, {d: ovaleDv(57, -171, 7, 7), c: '#2a1d14'}];
export const PapillonDv: React.FC<Base & {battre?: boolean; phase?: number; plume?: boolean}> = ({x = 540, y = 800, s = 1, rot = 0, debut = 0, duree = 2.4, couleur = '#ef8a1f', vivant = true, battre = true, phase = 0, plume = true}) => {
	const nuit = Boolean(usePapierDv().nuit), gros = Math.max(12.6 * s, 5) / Math.sqrt(s), lavis = useMemo(() => { const A = lavisAile(couleur); return [...A, ...A.map((l) => ({...l, d: miroirDv(l.d)})), ...CORPS]; }, [couleur]);
	const aile = (tv: number, k: number, m: 1 | -1) => <g transform={`scale(${(m * (1 - (battre && vivant ? k * 0.72 * (0.5 - 0.5 * Math.cos((tv + phase) * 2.3 * 2 * Math.PI)) : 0))).toFixed(4)} 1)`}><PateDv traits={TRAITS_AILE} lavis={[...lavisAile(couleur), ...POINTS]} ep={gros} encre="#2a1d14" s={s} /></g>;
	return <DessinDv x={x} y={y} s={s} rot={rot} debut={debut} duree={duree} plume={plume} ep={gros * (nuit ? 0.5 : 0.88)} traits={TRAITS_PAP} lavis={lavis} lavisDuree={0.8} releve={(tv, k) => <>{aile(tv, k, 1)}{aile(tv, k, -1)}<PateDv traits={[{d: miroirDv(ANTENNE), ep: 6}, {d: ANTENNE, ep: 6}]} lavis={CORPS} encre="#2a1d14" s={s} /></>} />;
};
/** un petit papillon déjà dessiné qui vole (pour un essaim) : `vole` = battements */
export const PapillonVolDv: React.FC<{x?: number; y?: number; s?: number; rot?: number; couleur?: string; phase?: number; op?: number}> = ({x = 0, y = 0, s = 0.15, rot = 0, couleur = '#ef8a1f', phase = 0, op = 1}) => {
	const t = useTA(), b = 1 - 0.75 * (0.5 - 0.5 * Math.cos((t + phase) * 3.1 * 2 * Math.PI)), grand = s > 0.3, aile = (m: number) => <g transform={`scale(${(m * b).toFixed(4)} 1)`}><PateDv traits={grand ? TRAITS_AILE : [AILE_AV, AILE_AR]} lavis={grand ? [...lavisAile(couleur), ...POINTS] : lavisAile(couleur)} ep={16} encre="#2a1d14" s={s} ombre={grand} /></g>;
	return <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`} opacity={op}>{aile(1)}{aile(-1)}<PateDv lavis={CORPS.slice(0, 2)} s={s} ombre={false} /></g>;
};

// --- la chenille : segments rayés qui ondulent ---
export const ChenilleDv: React.FC<Base> = ({x = 540, y = 800, s = 1, rot = 0, debut = 0, duree = 1.6, vivant = true}) => {
	const segs = Array.from({length: 9}, (_, i) => i), pattes = segs.slice(1, 8).map((i) => ovaleDv(-202 + i * 50, 38, 9, 14)), oeil = [ovaleDv(206, -12, 9, 11), ovaleDv(228, -12, 8, 10)];
	return (
		<DessinDv x={x} y={y} s={s} rot={rot} debut={debut} duree={duree} ep={6}
			traits={[...segs.map((i) => ovaleDv(-200 + i * 50, 0, 34, 38)), 'M 210 -34 C 222 -70 242 -84 262 -86', 'M 196 -36 C 200 -76 214 -94 226 -104', 'M 204 12 Q 216 22 228 10']}
			lavis={[...pattes.map((d) => ({d, c: '#2a2420'})), ...segs.map((i) => ({d: ovaleDv(-200 + i * 50, 0, 34, 38), c: i % 3 === 0 ? '#f5d33b' : i % 3 === 1 ? '#2a2420' : '#f4f1e8', op: 0.9})), {d: ovaleDv(206, 0, 38, 41), c: '#f5d33b'}, {d: oeil[0], c: '#20160f'}, {d: oeil[1], c: '#20160f'}, {d: ovaleDv(262, -88, 7, 7), c: '#2a2420'}, {d: ovaleDv(226, -106, 7, 7), c: '#2a2420'}]}
			vie={vivant ? (tv, k) => `translate(${k * 18 * Math.sin(tv * 3)} ${k * -10 * Math.abs(Math.sin(tv * 3))}) scale(${1 + k * 0.05 * Math.sin(tv * 6)} ${1 - k * 0.05 * Math.sin(tv * 6)})` : undefined} />
	);
};

// --- la chrysalide : vert jade, perles dorées, qui se balance au bout de son fil ---
export const ChrysalideDv: React.FC<Base> = ({x = 540, y = 700, s = 1, rot = 0, debut = 0, duree = 1.2, vivant = true}) => {
	const corps = 'M 0 0 C 46 10 60 70 52 120 C 44 170 20 200 0 206 C -20 200 -44 170 -52 120 C -60 70 -46 10 0 0 Z';
	return (
		<DessinDv x={x} y={y} s={s} rot={rot} debut={debut} duree={duree} ep={6}
			traits={['M 0 -80 L 0 0', corps, 'M -48 64 C -16 78 16 78 48 64']}
			lavis={[{d: corps, c: '#5fb37a'}, ...[-30, -10, 10, 30].map((px) => ({d: ovaleDv(px, 70, 5, 5), c: '#d8b13a', op: 1}))]}
			vie={vivant ? balancerDv(0, -80, 5, 0.6) : undefined} />
	);
};

// --- le sapin (étages de branches), avec option grappes de papillons serrés sous les branches ---
const GrappesDv: React.FC<{n: number; debut: number}> = ({n, debut}) => {
	const t = useTA(), pap = usePapierDv();
	return (
		<g>
			{Array.from({length: n}, (_, i) => {
				const e = i % 4, h = -128 - e * 150, w = (300 - e * 58) * (0.18 + 0.62 * hasard(i + 3)) * (hasard(i) > 0.5 ? 1 : -1);
				const k = entreA(t, debut + i * 0.07, debut + i * 0.07 + 0.35, 0, 1, Easing.out(Easing.back(1.6)));
				if (k <= 0) return null;
				const nb = 9 + Math.floor(hasard(i + 9) * 6);
				return (
					<g key={i} transform={`translate(${w} ${h}) scale(${k})`}>
						{Array.from({length: nb}, (_, j) => {
							const r = Math.sqrt(j / nb), a = j * 2.4;
							const px = Math.cos(a) * r * 26, py = Math.abs(Math.sin(a)) * r * 46 + j * 1.5;
							const ouvre = 0.55 + 0.45 * Math.abs(Math.sin((t - debut) * 2.2 + i + j * 0.7));
							return <ellipse key={j} cx={px} cy={py} rx={7 * ouvre} ry={12} transform={`rotate(${(hasard(i * 7 + j) - 0.5) * 50} ${px} ${py})`} fill={j % 3 ? '#d9781e' : '#a8561a'} stroke={pap.encre} strokeWidth={1.6} />;
						})}
					</g>
				);
			})}
		</g>
	);
};
export const SapinDv: React.FC<Base & {grappes?: number; neige?: boolean}> = ({x = 540, y = 1200, s = 1, rot = 0, debut = 0, duree = 1.8, vivant = true, grappes = 0, neige}) => {
	const etages = [0, 1, 2, 3, 4], tronc = 'M -26 0 L -22 -140 L 22 -140 L 26 0 Z';
	const branche = (i: number) => { const h = -120 - i * 150, w = 330 - i * 58; return `M ${-w} ${h} C ${-w * 0.6} ${h - 40} ${-w * 0.25} ${h - 110} 0 ${h - 200} C ${w * 0.25} ${h - 110} ${w * 0.6} ${h - 40} ${w} ${h} C ${w * 0.5} ${h - 20} ${-w * 0.5} ${h - 20} ${-w} ${h} Z`; };
	const neiges = neige ? etages.map((i) => { const h = -120 - i * 150, w = 330 - i * 58; return {d: `M ${-w} ${h} C ${-w * 0.5} ${h - 34} ${w * 0.5} ${h - 34} ${w} ${h} C ${w * 0.5} ${h - 16} ${-w * 0.5} ${h - 16} ${-w} ${h} Z`, c: '#ffffff', op: 0.95}; }) : [];
	return (
		<DessinDv x={x} y={y} s={s} rot={rot} debut={debut} duree={duree} ep={6}
			traits={[tronc, ...etages.map(branche)]}
			lavis={[{d: tronc, c: '#6b4a2f'}, ...etages.map((i) => ({d: branche(i), c: '#2f6b4f', op: 0.88})), ...neiges]}
			vie={vivant ? balancerDv(0, 0, 1.2, 0.35) : undefined}>
			{grappes > 0 && <GrappesDv n={grappes} debut={debut + duree + 0.5} />}
		</DessinDv>
	);
};

// --- des montagnes (une chaîne de 3 sommets), neige au sommet ---
const pic = (x: number, h: number, l: number, c: string, neige: boolean): {t: TraitDv[]; l: LavisDv[]} => {
	const tout = `M ${x - l} 0 L ${x - l * 0.52} ${-h * 0.5} L ${x - l * 0.4} ${-h * 0.56} L ${x} ${-h} L ${x + l * 0.36} ${-h * 0.58} L ${x + l * 0.5} ${-h * 0.54} L ${x + l} 0 Z`, ombre = `M ${x} ${-h} L ${x + l * 0.36} ${-h * 0.58} L ${x + l * 0.5} ${-h * 0.54} L ${x + l} 0 L ${x + l * 0.2} 0 L ${x + l * 0.02} ${-h * 0.36} L ${x + l * 0.14} ${-h * 0.6} Z`;
	const blanc = `M ${x} ${-h} L ${x - l * 0.27} ${-h * 0.7} L ${x - l * 0.15} ${-h * 0.72} L ${x - l * 0.07} ${-h * 0.6} L ${x + l * 0.04} ${-h * 0.71} L ${x + l * 0.15} ${-h * 0.61} L ${x + l * 0.19} ${-h * 0.72} L ${x + l * 0.29} ${-h * 0.67} Z`;
	return {t: [tout, {d: ombre, ep: 4}, ...(neige ? [{d: blanc, ep: 4}] : [])], l: [{d: tout, c}, {d: ombre, c: mele(c, '#1d2b45', 0.3)}, ...(neige ? [{d: blanc, c: '#ffffff', op: 0.98}] : [])]};
};
export const MontagnesDv: React.FC<Base & {neige?: boolean}> = ({x = 540, y = 1100, s = 1, rot = 0, debut = 0, duree = 1.4, couleur = '#7d8fa3', neige = true}) => {
	const P = useMemo(() => [pic(-270, 300, 230, mele(couleur, '#ffffff', 0.12), neige), pic(280, 290, 215, mele(couleur, '#ffffff', 0.08), neige), pic(10, 430, 330, couleur, neige)], [couleur, neige]);
	return <DessinDv x={x} y={y} s={s} rot={rot} debut={debut} duree={duree} ep={6} traits={P.flatMap((v) => v.t)} lavis={P.flatMap((v) => v.l)} />;
};

// --- le soleil (douze rayons pleins, qui tournent doucement) ---
const RAYONS_DV = Array.from({length: 12}, (_, i) => { const a = (i / 12) * Math.PI * 2, l = i % 2 ? 142 : 168, p = (r: number, d: number) => `${(Math.cos(a + d) * r).toFixed(1)} ${(Math.sin(a + d) * r).toFixed(1)}`; return `M ${p(102, -0.13)} L ${p(l, 0)} L ${p(102, 0.13)} Z`; });
export const SoleilDv: React.FC<Base> = ({x = 840, y = 420, s = 1, debut = 0, duree = 1, vivant = true, couleur = '#f4c542'}) => (
	<DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={6} traits={[ovaleDv(0, 0, 84, 84), ...RAYONS_DV]} lavis={[{d: ovaleDv(0, 0, 84, 84), c: couleur}, ...RAYONS_DV.map((d) => ({d, c: mele(couleur, '#e2701a', 0.35)}))]}
		vie={vivant ? (tv, k) => `rotate(${k * tv * 8}) scale(${1 + k * 0.03 * Math.sin(tv * 2)})` : undefined} />
);

// --- le nuage (dérive) ---
export const NuageDv: React.FC<Base & {vx?: number}> = ({x = 300, y = 420, s = 1, debut = 0, duree = 0.9, vivant = true, vx = 22}) => {
	const n = 'M -150 30 C -190 30 -190 -30 -140 -30 C -140 -90 -60 -100 -30 -60 C -10 -110 80 -110 90 -50 C 150 -60 170 20 120 30 Z';
	return <DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={6} traits={[n]} lavis={[{d: n, c: '#cfe0ec', op: 0.8}]} vie={vivant ? avancerDv(vx, 0) : undefined} />;
};

// --- l'oiseau au loin (sa silhouette, qui bat des ailes et traverse) ---
const LOIN_DV = 'M -72 -14 C -50 -40 -20 -34 0 -4 C 20 -34 50 -40 72 -14 C 48 -24 24 -16 8 10 C 3 17 -3 17 -8 10 C -24 -16 -48 -24 -72 -14 Z';
export const OiseauDv: React.FC<Base & {vx?: number}> = ({x = 300, y = 500, s = 1, debut = 0, duree = 0.5, vivant = true, vx = 120, couleur}) => {
	const pap = usePapierDv();
	return <DessinDv x={x} y={y} s={s} debut={debut} duree={duree} lavisDuree={0.3} ep={5} traits={[LOIN_DV]} lavis={[{d: LOIN_DV, c: couleur || mele(pap.encre, pap.papier, 0.12)}]}
		vie={vivant ? (tv, k) => `translate(${tv * vx * k} ${-tv * 10 * k}) scale(1 ${1 - 0.72 * k * (0.5 - 0.5 * Math.cos(tv * 9))})` : undefined} />;
};

// --- la mer : peinte sur la page, puis des rangs de vagues découpés qui se croisent, comme dans un théâtre de papier ---
export const MerDv: React.FC<Base & {largeur?: number}> = ({x = 540, y = 1250, s = 1, debut = 0, duree = 1.2, vivant = true, largeur = 1300, couleur = '#4f8fba'}) => {
	// elle ne sort jamais de la feuille
	const g = Math.max(-largeur / 2, (78 - x) / s), d = Math.min(largeur / 2, (984 - x) / s), bas = Math.max(120, Math.min(400, (1536 - y) / s)), n = Math.max(2, Math.floor((d - g - 60) / 80)), a0 = (g + d) / 2 - n * 40, rangs = Math.max(2, Math.round((bas - 50) / 74));
	const creux = (dy: number, a: number) => `M ${a0} ${dy} ` + Array.from({length: n}, (_, i) => `q 40 ${i % 2 ? a : -a} 80 0`).join(' '), lignes = Array.from({length: rangs}, (_, i) => ({dy: i * 74, a: 24 - (10 * i) / rangs, c: i ? mele(couleur, '#0a2744', (0.3 * (i - 1)) / rangs) : mele(couleur, '#ffffff', 0.28)}));
	return (
		<DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={6} cadre={[g, -46, d - g, bas + 46]} traits={lignes.map(({dy, a}) => creux(dy, a))} lavis={[{d: `${creux(0, 24)} L ${d + 60} 0 L ${d + 60} ${bas + 60} L ${g - 60} ${bas + 60} L ${g - 60} 0 Z`, c: couleur, op: 0.7}]}
			releve={(tv, k) => lignes.map(({dy, a, c}, i) => { const q = vivant ? k : 0, h = Math.min(118, bas - dy); return (
				<g key={i} data-bloc="10" transform={`translate(${secondes(q * 22 * Math.sin(tv * 1.5 + i * 2.1))} ${secondes(q * 5 * Math.cos(tv * 1.9 + i * 1.6))})`}>
					<path d={`${creux(dy, a)} l 0 ${h - 24} q 0 24 -24 24 l ${48 - n * 80} 0 q -24 0 -24 -24 Z`} fill={c} />
					<path d={creux(dy + 20, a)} fill="none" stroke="#ffffff" strokeOpacity={0.8} strokeWidth={6} strokeLinecap="round" data-argile="cordon" />
				</g>); })} />
	);
};

// --- un arbre rond (feuillage qui respire) ---
export const ArbreDv: React.FC<Base> = ({x = 540, y = 1200, s = 1, debut = 0, duree = 1.4, vivant = true, couleur = '#5c9a4f'}) => {
	const f = 'M -170 -300 C -230 -380 -180 -500 -80 -500 C -50 -590 80 -590 110 -500 C 210 -500 240 -380 180 -310 C 220 -230 140 -170 60 -200 C 20 -170 -60 -170 -90 -210 C -170 -190 -220 -250 -170 -300 Z', tr = 'M -34 0 C -24 -80 -26 -150 -40 -230 L 40 -230 C 26 -150 26 -80 34 0 Z';
	const touffes: [string, string][] = [[ovaleDv(-86, -400, 82, 72), mele(couleur, '#ffffff', 0.16)], [ovaleDv(70, -440, 92, 78), mele(couleur, '#ffffff', 0.24)], [ovaleDv(30, -300, 96, 66), mele(couleur, '#ffffff', 0.08)]];
	return <DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={6} traits={[tr, f, ...touffes.map(([d]) => ({d, ep: 4})), {d: 'M -8 -20 C -4 -80 -6 -130 -2 -180', ep: 4}]} lavis={[{d: tr, c: '#7a5232'}, {d: f, c: couleur}, ...touffes.map(([d, c]) => ({d, c}))]} vie={vivant ? respirerDv(0, -350, 0.03, 0.5) : undefined} />;
};

// --- une fleur (qui se balance) ---
export const FleurDv: React.FC<Base> = ({x = 540, y = 1200, s = 1, debut = 0, duree = 1.2, vivant = true, couleur = '#e0607e'}) => {
	const petales = Array.from({length: 6}, (_, i) => { const a = (i / 6) * 360; return `M 0 -300 C ${-40} -360 ${-30} -420 0 -430 C 30 -420 40 -360 0 -300 Z`.replace(/^/, '') + `|${a}`; });
	return (
		<DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={6}
			traits={['M 0 0 C 10 -100 -10 -200 0 -300', 'M 0 -120 C 40 -150 80 -150 100 -130 C 70 -110 30 -110 0 -120', ...petales.map((p) => { const [d, a] = p.split('|'); return rotD(d, +a, 0, -300); }), ovaleDv(0, -300, 30, 30)]}
			lavis={[...petales.map((p) => { const [d, a] = p.split('|'); return {d: rotD(d, +a, 0, -300), c: couleur, op: 0.85}; }), {d: ovaleDv(0, -300, 30, 30), c: '#f4c542'}, {d: 'M 0 -120 C 40 -150 80 -150 100 -130 C 70 -110 30 -110 0 -120 Z', c: '#5c9a4f'}]}
			vie={vivant ? balancerDv(0, 0, 4, 0.45) : undefined} />
	);
};
/** tourne un chemin fait de nombres (x y) autour de (cx, cy) : pratique pour répéter un pétale, une plume, un rayon */
export const rotD = (d: string, deg: number, cx = 0, cy = 0) => {
	const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
	const n: number[] = [];
	const out = d.replace(/-?\d+(\.\d+)?/g, (m) => { n.push(+m); return '§'; });
	let i = 0;
	return out.replace(/§ §/g, () => { const x = n[i++] - cx, y = n[i++] - cy; return `${(cx + x * c - y * s).toFixed(1)} ${(cy + x * s + y * c).toFixed(1)}`; });
};

// --- une maison, un bateau, la lune, une étoile, un cadre ovale ---
export const MaisonDv: React.FC<Base> = ({x = 540, y = 1200, s = 1, debut = 0, duree = 1.4, couleur = '#e9c9a0'}) => {
	const murs = 'M -200 0 L -200 -260 L 200 -260 L 200 0 Z', toit = 'M -240 -250 L 0 -440 L 240 -250 Z', porte = 'M -42 0 L -42 -120 C -42 -160 42 -160 42 -120 L 42 0 Z', cheminee = 'M 96 -340 L 96 -440 L 150 -440 L 150 -300 Z', vitre = (a: number) => `M ${a} -205 L ${a + 84} -205 L ${a + 84} -125 L ${a} -125 Z`, croix = (a: number) => `M ${a + 42} -205 L ${a + 42} -125 M ${a} -165 L ${a + 84} -165`;
	const tuiles = [0, 1, 2].map((i) => { const y0 = -282 - i * 46, l = 200 - i * 58, n = 7 - i * 2; return `M ${-l} ${y0} ` + Array.from({length: n}, () => `q ${l / n} 26 ${(2 * l) / n} 0`).join(' '); });
	return <DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={6} traits={[murs, cheminee, toit, porte, vitre(-166), vitre(82), ...[-166, 82].map((a) => ({d: croix(a), ep: 4, c: '#fbf6ea'})), ...tuiles.map((d) => ({d, ep: 5, c: '#7f3317'}))]} lavis={[{d: cheminee, c: '#a8674a'}, {d: murs, c: couleur}, {d: toit, c: '#b5562b'}, {d: porte, c: '#2f6b7a'}, {d: ovaleDv(24, -66, 6, 6), c: '#f3c969'}, {d: vitre(-166), c: '#a9d8ea'}, {d: vitre(82), c: '#a9d8ea'}]} />;
};
export const BateauDv: React.FC<Base> = ({x = 540, y = 1200, s = 1, debut = 0, duree = 1.2, vivant = true, couleur = '#c4472f'}) => {
	const coque = 'M -230 -44 C -120 -30 120 -30 236 -52 C 220 10 190 40 160 46 L -160 46 C -200 30 -220 0 -230 -44 Z', bande = 'M -214 0 C -110 16 110 16 216 -6 L 202 14 C 110 32 -110 32 -204 18 Z', voile = 'M 12 -64 L 12 -366 C 90 -270 150 -160 196 -74 Z', foc = 'M -12 -84 L -12 -310 C -70 -240 -130 -150 -174 -84 Z', fanion = 'M 2 -396 L 62 -380 L 2 -362 Z';
	return <DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={6} traits={[coque, {d: 'M 0 -40 L 0 -400', ep: 12, c: '#6b4a2f'}, voile, foc, fanion, {d: 'M 14 -190 L 128 -190 M 14 -270 L 78 -270', ep: 4}]} lavis={[{d: voile, c: '#f6efe2'}, {d: foc, c: '#ecdcc0'}, {d: fanion, c: couleur}, {d: coque, c: couleur}, {d: bande, c: '#f6efe2'}]} vie={vivant ? ensembleDv(balancerDv(0, 0, 3, 0.4), flotterDv(8, 0.5)) : undefined} />;
};
export const LuneDv: React.FC<Base> = ({x = 800, y = 420, s = 1, debut = 0, duree = 0.9}) => {
	const l = 'M 40 -100 C -40 -90 -90 -20 -70 50 C -50 110 20 130 70 100 C 0 90 -30 30 -20 -20 C -10 -60 10 -90 40 -100 Z', trous = [ovaleDv(-48, 6, 11, 14), ovaleDv(-30, 58, 13, 11), ovaleDv(-24, -46, 9, 11)];
	return <DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={6} traits={[l, ...trous.map((d) => ({d, ep: 4}))]} lavis={[{d: l, c: '#f3d77a'}, ...trous.map((d) => ({d, c: '#d9b04c'}))]} vie={flotterDv(6, 0.3)} />;
};
export const EtoileDv: React.FC<Base> = ({x = 540, y = 400, s = 1, debut = 0, duree = 0.6}) => {
	const e = 'M 0 -60 L 16 -18 L 60 -18 L 24 8 L 38 52 L 0 26 L -38 52 L -24 8 L -60 -18 L -16 -18 Z';
	return <DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={5} traits={[e]} lavis={[{d: e, c: '#f4c542'}]} vie={(tv, k) => `scale(${1 + k * 0.12 * Math.sin(tv * 4)})`} />;
};
/** un cadre ovale de portrait (pour une famille, un personnage), à remplir avec un autre dessin */

// --- la carte de l'Amérique du Nord : un vrai contour (Alaska, baie d'Hudson, île de Baffin, Grands Lacs, Floride, golfe du
// Mexique, Basse-Californie, Yucatán, jusqu'au Panama), calculé depuis les latitudes et longitudes puis lissé à main levée.
// Le centre de la carte est son point (0, 0) ; elle mesure 900 de large et 1086 de haut à s = 1.
// lieuAmeriqueDv(latitude, longitude) donne la position d'un lieu sur cette carte (à multiplier par s et ajouter à x, y).
const AN_CONTOUR: [number, number][] = [[-332, -524], [-279, -543], [-239, -532], [-217, -526], [-201, -484], [-177, -453], [-137, -425], [-70, -377], [8, -372], [63, -356], [103, -376], [127, -348], [127, -316], [99, -293], [80, -255], [83, -218], [102, -193], [147, -176], [192, -176], [215, -140], [236, -124], [240, -147], [237, -193], [223, -242], [207, -272], [198, -300], [238, -299], [266, -293], [295, -271], [305, -294], [306, -309], [342, -287], [366, -263], [426, -253], [444, -226], [424, -184], [390, -152], [398, -143], [402, -116], [442, -119], [450, -116], [419, -61], [398, -71], [371, -42], [383, -18], [365, 1], [346, 20], [344, 47], [344, 59], [339, 82], [352, 108], [320, 141], [306, 163], [294, 205], [310, 231], [324, 270], [314, 284], [295, 264], [283, 246], [260, 218], [224, 217], [204, 221], [190, 244], [150, 239], [111, 247], [75, 272], [79, 302], [71, 360], [98, 405], [124, 419], [162, 410], [184, 389], [197, 364], [235, 358], [227, 404], [219, 445], [267, 438], [302, 446], [305, 507], [376, 519], [342, 543], [286, 532], [241, 495], [183, 486], [161, 471], [117, 456], [39, 443], [-1, 423], [-43, 382], [-58, 341], [-98, 297], [-117, 261], [-141, 216], [-163, 192], [-149, 239], [-126, 290], [-114, 320], [-110, 341], [-141, 308], [-174, 255], [-181, 217], [-192, 175], [-205, 147], [-229, 133], [-242, 76], [-253, 29], [-241, -11], [-221, -59], [-218, -95], [-238, -138], [-235, -207], [-256, -262], [-257, -287], [-267, -316], [-297, -353], [-342, -367], [-387, -372], [-450, -382], [-421, -385], [-378, -392], [-386, -436], [-381, -476], [-338, -498]];
const AN_BAFFIN: [number, number][] = [[129, -462], [161, -458], [204, -441], [254, -413], [272, -377], [279, -337], [249, -336], [214, -347], [204, -373], [181, -393], [157, -408], [113, -410], [89, -439]];
const AN_LACS: [number, number][][] = [
	[[124, -29], [141, -37], [175, -36], [205, -40], [198, -61], [167, -70], [150, -61], [134, -46]],
	[[195, -28], [177, -10], [178, 22], [187, 41], [198, 30], [191, 4], [204, -23]],
	[[213, -33], [223, -19], [222, 4], [241, 10], [248, -16], [240, -28], [239, -42], [218, -39]],
	[[234, 33], [251, 34], [270, 17], [280, 1], [262, 11], [244, 24]],
	[[269, -1], [300, -11], [305, -23], [280, -17], [271, -8]],
];
export const AMERIQUE_NORD_DV = lisseDv(AN_CONTOUR, true, 0.42);
export const BAFFIN_DV = lisseDv(AN_BAFFIN, true, 0.45);
export const GRANDS_LACS_DV = AN_LACS.map((l) => lisseDv(l, true, 0.4));
export const lieuAmeriqueDv = (lat: number, lon: number): [number, number] => {
	const r = Math.PI / 180, p = lat * r, l = lon * r, p0 = 48 * r, l0 = -100 * r;
	const k = Math.sqrt(2 / (1 + Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l - l0)));
	const X = k * Math.cos(p) * Math.sin(l - l0), Y = -k * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l - l0));
	return [Math.round((X - (-0.041555)) * 911.067), Math.round((Y - (0.051352)) * 911.067)];
};
/** la carte qui se trace (la côte, Baffin, puis les Grands Lacs), puis se colore : terre verte, lacs bleus */
export const CarteAmeriqueDv: React.FC<Base & {terre?: string; eau?: string; ep?: number}> = ({x = 540, y = 860, s = 1, debut = 0, duree = 2.2, terre = '#c8d6a0', eau = '#7fb0d0', ep = 6}) => (
	<DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={ep} traits={[AMERIQUE_NORD_DV, BAFFIN_DV, ...GRANDS_LACS_DV]}
		lavis={[{d: AMERIQUE_NORD_DV, c: terre, op: 0.85}, {d: BAFFIN_DV, c: terre, op: 0.85}, ...GRANDS_LACS_DV.map((l) => ({d: l, c: eau, op: 0.9}))]} />
);
export const CadreDv: React.FC<Base & {rx?: number; ry?: number; children?: React.ReactNode}> = ({x = 540, y = 800, s = 1, debut = 0, duree = 0.9, rx = 160, ry = 200, couleur = '#c9a24a', children}) => (
	<DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={6} traits={[ovaleDv(0, 0, rx + 26, ry + 26), ovaleDv(0, 0, rx, ry)]} lavis={[{d: `${ovaleDv(0, 0, rx + 26, ry + 26)} ${ovaleDv(0, 0, rx, ry)}`, c: couleur, op: 0.8}, {d: ovaleDv(0, 0, rx, ry), c: '#fbf6ea', op: 0.7}]}>{children}</DessinDv>
);
/** une flèche dessinée à la plume, de `de` vers `a` (coordonnées de la page) */
export const FlecheDv: React.FC<{de: [number, number]; a: [number, number]; debut?: number; duree?: number; courbe?: number; couleur?: string; ep?: number}> = ({de, a, debut = 0, duree = 0.6, courbe = 0.2, couleur, ep = 7}) => {
	const mx = (de[0] + a[0]) / 2, my = (de[1] + a[1]) / 2, dx = a[0] - de[0], dy = a[1] - de[1];
	const cx = mx - dy * courbe, cy = my + dx * courbe, ang = Math.atan2(a[1] - cy, a[0] - cx), L = 34;
	const p1 = [a[0] - L * Math.cos(ang - 0.5), a[1] - L * Math.sin(ang - 0.5)], p2 = [a[0] - L * Math.cos(ang + 0.5), a[1] - L * Math.sin(ang + 0.5)];
	return <DessinDv debut={debut} duree={duree} ep={ep} encre={couleur} plume={false} traits={[`M ${de[0]} ${de[1]} Q ${cx} ${cy} ${a[0]} ${a[1]}`, `M ${p1[0]} ${p1[1]} L ${a[0]} ${a[1]} L ${p2[0]} ${p2[1]}`]} />;
};

/** le contour d'une ligne épaissie (une lettre, une route, une rivière, un tuyau) : un chemin fermé aux bouts ronds, à tracer et à colorer comme n'importe quelle forme */
export const epaissirDv = (d: string, largeur = 44): string => {
	const L = mesurerDv(d).L, n = Math.max(2, Math.round(L / Math.max(8, largeur * 0.32))), r = largeur / 2, P = Array.from({length: n + 1}, (_, i) => pointDv(d, i / n)), q = (v: number) => v.toFixed(1);
	const cote = (e: number) => P.map(([x, y, a]): [number, number] => [x + Math.sin(a) * r * e, y - Math.cos(a) * r * e]), A = cote(1), B = cote(-1).reverse();
	return `M ${A.map(([x, y]) => `${q(x)} ${q(y)}`).join(' L ')} A ${r} ${r} 0 0 1 ${q(B[0][0])} ${q(B[0][1])} L ${B.map(([x, y]) => `${q(x)} ${q(y)}`).join(' L ')} A ${r} ${r} 0 0 1 ${q(A[0][0])} ${q(A[0][1])} Z`;
};
/** l'interrogation ou l'exclamation en grand */
const TIGES = {'?': 'M -72 -112 C -72 -204 76 -204 74 -112 C 72 -52 0 -48 0 30', '!': 'M 0 -190 L 0 30'}, POINT_DV = ovaleDv(0, 102, 27, 27);
export const SigneDv: React.FC<Base & {signe?: '?' | '!'}> = ({x = 540, y = 700, s = 1, debut = 0, duree = 0.8, signe = '?', couleur}) => {
	const pap = usePapierDv(), c = couleur || pap.accent, tige = useMemo(() => epaissirDv(TIGES[signe] || TIGES['?'], 48), [signe]);
	return <DessinDv x={x} y={y} s={s} debut={debut} duree={duree} ep={6} traits={[tige, POINT_DV]} lavis={[{d: tige, c}, {d: POINT_DV, c}]} vie={(tv, k) => `rotate(${k * 6 * Math.sin(tv * 3)})`} />;
};

/** (vidéos d'avant 3.34) une plume posée à la main : sa pointe en `x, y`. Dans une page, l'artiste tient déjà son crayon, son pinceau ou sa plume tout seul */
export const PlumeDv: React.FC<{x: number; y: number; s?: number; op?: number; nuit?: boolean}> = ({x, y, s = 1, op = 1, nuit}) => {
	const nom = `ast-dv_${nuit ? 'blanc' : 'plume'}`, F = PIECES[nom], k = (100 / F.k!) * s;
	return op > 0 ? <image data-argile="plat" href={staticFile(`objets/${nom}.webp`)} x={x - F.o![0] * k} y={y - F.o![1] * k} width={F.l * k} height={F.h * k} opacity={op} /> : null;
};
/** (vidéos d'avant 3.34) l'encre qui tremble était un filtre ; aujourd'hui le crayon a son propre grain (croquis.ts) */
export const encreDv = (_d: string, _ep: number, _id: string, _t?: number): {def: React.ReactNode; filter?: string} => ({def: null});

/** un calendrier : `jours` cases, barrées une à une au crayon rouge entre les secondes `coche` = [début, fin] (un mois, une semaine, quarante jours) */
export const CalendrierDv: React.FC<Base & {jours?: number; coche?: [number, number]}> = ({x = 540, y = 900, s = 1, rot = 0, debut = 0, duree = 0.7, couleur = '#c4472f', jours = 30, coche}) => {
	const t = useTA(), pap = usePapierDv(), col = jours <= 7 ? jours : jours <= 12 ? 4 : jours <= 31 ? 6 : 8, lig = Math.ceil(jours / col), l = col * 88 + 56, h = lig * 88 + 158, g = -l / 2, d = l / 2, haut = -h / 2, bas = h / 2;
	const cases = Array.from({length: jours}, (_, i): [number, number] => [g + 72 + (i % col) * 88, haut + 172 + Math.floor(i / col) * 88]), n = coche ? Math.floor(entreA(t, coche[0], coche[1], 0, jours, Easing.linear)) : 0;
	return (
		<>
			<CroquisDv x={x} y={y} s={s} rot={rot} debut={debut} duree={duree} couleur={0.5} vivantA={debut + duree + 0.4}>
				<path d={`M${g} ${haut + 44}Q${g} ${haut} ${g + 44} ${haut}H${d - 44}Q${d} ${haut} ${d} ${haut + 44}V${bas - 40}Q${d} ${bas} ${d - 40} ${bas}H${g + 40}Q${g} ${bas} ${g} ${bas - 40}Z`} fill="#fffaf0" />
				<path d={`M${g} ${haut + 100}V${haut + 44}Q${g} ${haut} ${g + 44} ${haut}H${d - 44}Q${d} ${haut} ${d} ${haut + 44}V${haut + 100}Z`} fill={couleur} />
				{[-0.28, 0.28].map((v) => <rect key={v} x={v * l - 15} y={haut - 40} width={30} height={82} rx={15} fill="#3c4356" />)}
				{cases.map(([a, b], i) => <rect key={i} x={a - 34} y={b - 34} width={68} height={68} rx={14} fill="#d5dfec" />)}
			</CroquisDv>
			{n > 0 && <g transform={`translate(${x} ${y}) rotate(${rot}) translate(-5 -13) scale(${1.03 * s})`} stroke={pap.nuit ? '#e5593c' : '#c4311a'} strokeWidth={10} strokeLinecap="round" fill="none">{cases.slice(0, n).map(([a, b], i) => <path key={i} d="M-19 -19L19 19M19 -19L-19 19" transform={`translate(${a} ${b}) rotate(${(hasard(i) - 0.5) * 16})`} />)}</g>}
		</>
	);
};

/** utile pour un plan : un mot ou un chiffre qui « tombe » sur la page et rebondit, écrit à la main */
export const TamponDv: React.FC<{x: number; y: number; texte: string; debut?: number; taille?: number; couleur?: string; rot?: number}> = ({x, y, texte, debut = 0, taille = 96, couleur, rot = -6}) => {
	const t = useTA(), pap = usePapierDv();
	const k = interpolate(t, [debut, debut + 0.25], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.back(2.2))});
	if (k <= 0) return null;
	return <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${0.4 + 0.6 * k})`} opacity={k} style={{fontFamily: CALADEA, fontStyle: 'italic', fontWeight: 700, fontSize: taille, fill: couleur || pap.accent}}>{texte.split('\n').map((l, i) => <text key={i} x={0} y={i * taille * 0.94} textAnchor="middle">{insec(l)}</text>)}</g>;
};
