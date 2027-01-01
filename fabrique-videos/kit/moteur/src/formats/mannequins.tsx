// Clap 3.36 : le style « Les personnages blancs » (`mannequins`) : une histoire de couple, de famille ou d'émotion, jouée par des personnages blancs et
// lisses, dans des lieux sombres éclairés par une seule lampe. Les corps sont calculés point par point à chaque image (src/mannequin/), dans la photo d'un
// lieu en relief (public/mannequins/) : les ombres, ce qui passe devant et ce qui passe derrière sont justes, et la caméra ne s'arrête jamais.
// Dans plans.tsx :  import {PlanMannequins} from '../formats/mannequins';
// Recette : recettes/styles/mannequins.md. Exemple complet : exemples/styles/mannequins.tsx.
// Les temps (`puis`, `motDes`) sont ceux du plan : 0 = début du plan, en secondes.
import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {AbsoluteFill, Easing, continueRender, delayRender, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {COUVERTURE_A, MOTS_A, useTempsVideo} from './trait';
import {useDureePlan} from '../vie';
import LIEUX from '../mannequin/lieux.json';
// @ts-ignore
import {charger, dessiner, estPret, profondeur} from '../mannequin/calcul.js';
// @ts-ignore
import {bouger, cadreDuPlan, composer, projeter, verifier} from '../mannequin/scene.js';

export type Qui = 'lui' | 'elle' | 'un ami' | 'une amie' | 'sa mère' | 'son père' | 'enfant' | 'fillette';
export type Humeur = 'neutre' | 'triste' | 'pleure' | 'las' | 'inquiet' | 'colere' | 'froid' | 'sourire' | 'tendre' | 'surpris' | 'peur' | 'dort';
export type PersonnageBlanc = {qui: Qui; /** une place du lieu */ place?: string; geste?: string; humeur?: Humeur; /** au lit : « sur le dos », « dos à l’autre », « face à l’autre » */ pose?: string;
	/** le nom de l'autre, « caméra », « le sol », « au loin », « le plafond » */ regarde?: string; /** ce qu'il fait ensuite, à la seconde `t` du plan */ puis?: {t: number; geste?: string; humeur?: Humeur; regarde?: string}[]; tourne?: number; decale?: [number, number, number]; parle?: boolean};
export type Ambiance = 'nuit' | 'glace' | 'braise' | 'aube' | 'brume' | 'violette';
type Lieu = {camera: any; lumiere: any; places: Record<string, any>; haut?: number[]};
const LIEU = LIEUX as unknown as Record<string, Lieu>;

const W = 1080, H = 1920, PL = 810, PH = 1440;
const TEINTES: Record<Ambiance, [string, number] | null> = {nuit: null, glace: ['#3f7fae', 0.34], braise: ['#b5652b', 0.36], aube: ['#c07f86', 0.34], brume: ['#8b9096', 0.55], violette: ['#6f5aa8', 0.34]};

/* ---------- les lieux : la photo, et la distance de chaque point ---------- */
type Plaque = {img: HTMLImageElement; w: number; h: number; z: Float32Array};
const PLAQUES = new Map<string, Plaque>(), EN_ROUTE = new Map<string, Promise<void>>();
const image = (src: string) => new Promise<HTMLImageElement>((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => non(new Error('introuvable : ' + src)); i.src = src; });
const chargerLieu = (n: string) => {
	if (!EN_ROUTE.has(n)) EN_ROUTE.set(n, Promise.all([image(staticFile(`mannequins/${n}.webp`)), image(staticFile(`mannequins/${n}-p.webp`)), charger()]).then(([img, p]) => {
		const w = p.naturalWidth, h = p.naturalHeight, c = new OffscreenCanvas(w, h), g = c.getContext('2d', {willReadFrequently: true})! as any; g.drawImage(p, 0, 0); const d = g.getImageData(0, 0, w, h).data, z = new Float32Array(w * h);
		for (let i = 0; i < z.length; i++) z[i] = 2047.5 / Math.max(1, d[i * 4] * 16 + (d[i * 4 + 1] >> 4));
		PLAQUES.set(n, {img, w, h, z});
	}));
	return EN_ROUTE.get(n)!;
};

/* ---------- la pluie, la neige : des points dans l'espace, derrière puis devant les corps ---------- */
const alea = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function gouttes(g: CanvasRenderingContext2D, genre: string, t: number, cam: any, c: any, centre: number[], devant: boolean, seul: boolean) {
	const n = seul ? 70 : 170, ray = seul ? 0.34 : 2.3, haut = seul ? 2.05 : 3.2, neige = genre === 'neige', v = neige ? 0.35 : 4.2; g.lineCap = 'round';
	for (let i = 0; i < n; i++) {
		const a = alea(i) * 6.283, r = ray * Math.sqrt(alea(i + 500)), x = centre[0] + Math.cos(a) * r + (neige ? 0.10 * Math.sin(t * 0.9 + i) : 0), z = centre[2] + Math.sin(a) * r * (seul ? 0.7 : 1); if ((z > centre[2] + 0.02) !== devant) continue;
		const f = (alea(i + 900) + t * v / haut * (0.8 + 0.4 * alea(i + 70))) % 1, y = haut * (1 - f), P = (yy: number) => { const q = projeter(cam, [x, yy, z]); return [((q[0] - c.x) * c.zoom + 0.5) * W, ((q[1] - c.y) * c.zoom + 0.5) * H, q[2]]; }, p = P(y), e = (neige ? 9 : 2.6) * 3 / p[2] * c.zoom;
		g.strokeStyle = g.fillStyle = `rgba(205,220,240,${(neige ? 0.75 : 0.42) * (seul ? 1 : Math.min(1, 2.4 / p[2]))})`;
		if (neige) { g.beginPath(); g.arc(p[0], p[1], e * (0.5 + 0.5 * alea(i + 40)), 0, 7); g.fill(); } else { const q = P(y + 0.13); g.lineWidth = e; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); }
	}
}

/* ---------- les sous-titres : deux lignes au plus, en capitales blanches, chaque mot à sa place dès le début du groupe ---------- */
type Mot = {w: string; s: number; e: number};
const coller = (L: Mot[]) => L.reduce<Mot[]>((R, m) => { const d = R[R.length - 1]; if (d && /^[:;!?…]+[.,]?$/.test(m.w)) { d.w += (/^…/.test(m.w) ? '' : '\u00a0') + m.w; d.e = m.e; } else R.push({...m, w: m.w.replace(/\s+…/, '…')}); return R; }, []).reduce<Mot[]>((R, m) => { const d = R[R.length - 1]; if (d && /^[«(]$/.test(d.w)) { d.w += '\u00a0' + m.w; d.e = m.e; } else R.push(m); return R; }, []);
const LIGNE = 20, longueur = (g: Mot[]) => g.reduce((n, m) => n + m.w.length + 1, -1);
const GROUPES: Mot[][] = (() => {
	const G: Mot[][] = []; let g: Mot[] = [];
	coller((MOTS_A as Mot[]).map((m) => ({...m}))).forEach((m, i, T) => { g.push(m); const s = T[i + 1], fort = /[.!?…]\W*$/.test(m.w), doux = /[,;:]$/.test(m.w); if (!s || fort || s.s - m.e > 0.55 || (doux && longueur(g) > 14) || longueur([...g, s]) > LIGNE * 2 - 4) { G.push(g); g = []; } });
	// un mot tout seul rejoint la phrase d'avant, si elle a la place
	for (let i = G.length - 1; i > 0; i--) if (G[i].length === 1 && longueur(G[i]) < 6 && !/[.!?…]\W*$/.test(G[i - 1][G[i - 1].length - 1].w) && longueur([...G[i - 1], ...G[i]]) <= LIGNE * 2) G[i - 1].push(...G.splice(i, 1)[0]);
	return G;
})();
const lignes = (g: Mot[]) => { const n = longueur(g); if (n <= LIGNE - 2) return [g]; let m = 1, mieux = 1e9; for (let i = 1; i < g.length; i++) { const d = Math.max(longueur(g.slice(0, i)), longueur(g.slice(i)) + 0.5); if (d < mieux) { mieux = d; m = i; } } return g.length > 1 ? [g.slice(0, m), g.slice(m)] : [g]; };
const SousTitres: React.FC<{y: number}> = ({y}) => {
	const t = useTempsVideo(); if (COUVERTURE_A) return null;
	const i = GROUPES.findIndex((g, k) => t >= g[0].s - 0.05 && t < Math.min(g[g.length - 1].e + 0.7, GROUPES[k + 1] ? GROUPES[k + 1][0].s - 0.05 : 1e9)); if (i < 0) return null;
	const L = lignes(GROUPES[i]), taille = Math.min(70, Math.floor(1180 / Math.max(...L.map(longueur), 15)));
	return (
		<div data-sous-titres style={{position: 'absolute', left: 90, width: 900, top: y, transform: 'translateY(-50%)', textAlign: 'center', fontFamily: 'Inter, sans-serif', fontWeight: 800, fontSize: taille, lineHeight: 1.14, letterSpacing: -taille * 0.022, color: '#ffffff', textShadow: '0 3px 14px rgba(0,0,0,.7), 0 1px 3px rgba(0,0,0,.6)'}}>
			{L.map((g, n) => <div key={n} style={{whiteSpace: 'nowrap'}}>{g.map((m, k) => <span key={k} style={{opacity: t >= m.s - 0.05 ? 1 : 0}}>{k ? ' ' : ''}{m.w.replace(/[.,;:]$/, '').toLocaleUpperCase('fr')}</span>)}</div>)}
		</div>
	);
};

/** le grand mot du moment fort : une seule fois par vidéo */
const MotFort: React.FC<{texte: string; des: number; y?: number}> = ({texte, des, y = 900}) => {
	const t = useCurrentFrame() / 30 - des, d = useDureePlan(); if (t < 0) return null;
	const k = interpolate(t, [0, 0.28], [0, 1], {extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)}), L = texte.split('\n'), long = Math.max(...L.map((m) => m.length)), f = Math.min(176, 1560 / Math.max(6, long));
	return <div style={{position: 'absolute', left: 90, right: 90, top: y, transform: `translateY(-50%) scale(${1.18 - 0.18 * k + 0.02 * t / d})`, opacity: k, textAlign: 'center', fontFamily: 'Inter, sans-serif', fontWeight: 900, fontStyle: 'italic', fontSize: f, lineHeight: 1.0, letterSpacing: -f * 0.03, color: '#ffe07a', textShadow: '0 0 34px rgba(255,186,40,.55), 0 10px 30px rgba(0,0,0,.6)'}}>{L.map((m, i) => <div key={i}>{m.toUpperCase()}</div>)}</div>;
};

export type PropsMannequins = {lieu: string; qui?: PersonnageBlanc[]; cadre?: 'large' | 'moyen' | 'serré' | 'visage'; /** le personnage sur lequel la caméra se cale */ sur?: Qui;
	camera?: 'avance' | 'recule' | 'glisse à gauche' | 'glisse à droite' | 'monte' | 'immobile'; ensemble?: string; /** à deux : leurs mains ne se rejoignent qu'à partir de cette seconde */ ensembleDes?: number; image?: string; meteo?: 'pluie' | 'neige'; finit?: 'casse'; reflet?: Humeur; mot?: string; motDes?: number; motY?: number;
	ambiance?: Ambiance; sousTitres?: boolean; yTexte?: number; children?: React.ReactNode};

/** un plan entier : le lieu, les personnages, la caméra et les sous-titres */
export const PlanMannequins: React.FC<PropsMannequins> = (p) => {
	const {lieu, ambiance = 'nuit', sousTitres = true, yTexte = 470} = p, f = useCurrentFrame(), d = useDureePlan(), toile = useRef<HTMLCanvasElement>(null), t = f / 30, L = LIEU[lieu];
	if (!L) throw new Error(`Le lieu « ${lieu} » n'existe pas. Lieux possibles : ${Object.keys(LIEU).join(', ')}`);
	const [pret, setPret] = useState(() => PLAQUES.has(lieu) && estPret()), [attente] = useState(() => (pret ? null : delayRender(`personnages blancs : ${lieu}`)));
	useEffect(() => { if (attente === null) return; chargerLieu(lieu).then(() => { setPret(true); requestAnimationFrame(() => continueRender(attente)); }); }, [attente, lieu]);
	const cle = JSON.stringify({...p, children: undefined}).replace(/'/g, '’'), scene = useMemo(() => { const p = JSON.parse(cle) as PropsMannequins, e = verifier(p, L, lieu); if (e) throw new Error(e); return {...p, qui: (p.qui || []).map((a) => ({...a}))}; }, [cle]), cadre = useMemo(() => cadreDuPlan(scene, L, d, () => -1), [scene, d]);
	useLayoutEffect(() => {
		const c = toile.current, P = PLAQUES.get(lieu); if (!c || !pret || !P) return;
		const q = composer(scene, L, t, d, () => -1), v = bouger(cadre, scene, Math.min(1, t / d)), Z = profondeur(PL, PH), X = new Int32Array(PL);
		for (let x = 0; x < PL; x++) X[x] = Math.min(P.w - 1, Math.max(0, ((v.x + ((x + 0.5) / PL - 0.5) / v.zoom) * P.w) | 0));
		for (let y = 0; y < PH; y++) { const b = Math.min(P.h - 1, Math.max(0, ((v.y + ((y + 0.5) / PH - 0.5) / v.zoom) * P.h) | 0)) * P.w, a = y * PL; for (let x = 0; x < PL; x++) Z[a + x] = P.z[b + X[x]]; }
		const lum = {cle: L.lumiere.cle, force: 0.86, couleur: [0.95, 0.98, 1.04], ciel: [0.060, 0.072, 0.094], sol: [0.014, 0.017, 0.023], bord: [0.9, 0.25, -0.55], bordForce: 0.25, bordCouleur: [0.8, 0.9, 1.08], ...(L.lumiere.plus || {})};
		const px = dessiner(q.formes, {...q.cam, focale: q.cam.focale * v.zoom, dx: (0.5 - v.x) * v.zoom, dy: (0.5 - v.y) * v.zoom}, lum, PL, PH), o = new OffscreenCanvas(PL, PH), og = o.getContext('2d')! as any; og.putImageData(new ImageData(px as any, PL, PH), 0, 0);
		const g = c.getContext('2d', {alpha: false})!, sw = P.img.naturalWidth / v.zoom, sh = P.img.naturalHeight / v.zoom, seul = p.image === 'nuage', gen = p.meteo || (seul ? 'pluie' : ''), ou = q.centre || [0, 0, -0.6]; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
		g.drawImage(P.img, v.x * P.img.naturalWidth - sw / 2, v.y * P.img.naturalHeight - sh / 2, sw, sh, 0, 0, W, H); if (gen) gouttes(g, gen, t, q.cam, v, ou, false, seul); g.drawImage(o, 0, 0, W, H); if (gen) gouttes(g, gen, t, q.cam, v, ou, true, seul);
	}, [scene, cadre, t, d, pret]);
	const T = TEINTES[ambiance];
	return (
		<AbsoluteFill style={{background: '#10141b', overflow: 'hidden'}}>
			<canvas ref={toile} width={W} height={H} style={{position: 'absolute', inset: 0, width: W, height: H}} data-lieu={lieu} />
			{T && <AbsoluteFill style={{background: T[0], opacity: T[1], mixBlendMode: 'color'}} />}
			<AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(6,9,14,.42) 0%, rgba(6,9,14,.16) 30%, rgba(6,9,14,0) 46%, rgba(6,9,14,0) 78%, rgba(6,9,14,.45) 100%)'}} />
			{p.children}
			{p.mot && <MotFort texte={p.mot} des={p.motDes ?? 0.2} y={p.motY} />}
			{sousTitres && !p.mot && <SousTitres y={yTexte} />}
		</AbsoluteFill>
	);
};
