// Les briques des formats physiques (echappe, course, fondhypnotique). Le calcul est fait à l'avance en Python
// (outils/physique/*.py) et rangé dans <dossier>/medias/ ; ici, on ne fait que DESSINER, dans un <canvas> 2D :
// rapide même sans carte graphique, et chaque image se dessine seule à partir de son temps (le rendu fabrique les
// images dans le désordre, sur plusieurs onglets). Ce fichier n'exporte rien vers formats/index.ts : il sert aux trois.
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {continueRender, delayRender, staticFile, useCurrentFrame} from 'remotion';

export const LARGEUR = 1080, HAUTEUR = 1920, IPS = 30;
export const borne = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/* ---------- les données préparées en Python ---------- */
const memoire: Record<string, Promise<any>> = {};
const charger = (fichier: string, binaire: boolean) =>
	memoire[fichier] || (memoire[fichier] = fetch(staticFile('courante/medias/' + fichier)).then((r) => {
		if (!r.ok) throw new Error('Fichier introuvable dans medias/ : ' + fichier + ' (lance d’abord outils/physique/…)');
		return binaire ? r.arrayBuffer() : r.json();
	}));
/** medias/<fichier>.json ; le rendu attend qu'il soit chargé */
export function useDonnees<T = any>(fichier: string): T | null {
	const [d, setD] = useState<T | null>(null);
	const [h] = useState(() => delayRender('données ' + fichier));
	useEffect(() => { charger(fichier, false).then((x) => { setD(x); continueRender(h); }); }, [fichier, h]);
	return d;
}
/** medias/<fichier>.bin (float32 ou int16, selon le format) */
export function useOctets(fichier: string | null): ArrayBuffer | null {
	const [d, setD] = useState<ArrayBuffer | null>(null);
	const [h] = useState(() => (fichier ? delayRender('octets ' + fichier) : null));
	useEffect(() => { if (fichier && h !== null) charger(fichier, true).then((x) => { setD(x); continueRender(h); }); }, [fichier, h]);
	return d;
}

/* ---------- la toile : un canvas redessiné à chaque image ---------- */
export const ToilePhysique: React.FC<{dessin: (c: CanvasRenderingContext2D, t: number) => void; l?: number; h?: number; style?: React.CSSProperties}> = ({dessin, l = LARGEUR, h = HAUTEUR, style}) => {
	const f = useCurrentFrame();
	const ref = useRef<HTMLCanvasElement>(null);
	useLayoutEffect(() => {
		const cv = ref.current; if (!cv) return;
		const c = cv.getContext('2d')!;
		c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
		c.clearRect(0, 0, l, h);
		dessin(c, f / IPS);
	});
	return <canvas ref={ref} width={l} height={h} style={{position: 'absolute', left: 0, top: 0, width: l, height: h, ...style}} />;
};

/* ---------- couleurs ---------- */
export const teinte = (h: number, s = 100, l = 60, a = 1) => `hsla(${((h % 360) + 360) % 360},${s}%,${l}%,${a})`;
export function rgbDe(hex: string): [number, number, number] { return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]; }

/* ---------- des images pré-dessinées (copiées des milliers de fois par image) ---------- */
const sprites: Record<string, HTMLCanvasElement> = {};
export const toile = (l: number, h = l) => { const cv = document.createElement('canvas'); cv.width = l; cv.height = h; return cv; };
/** un halo lumineux : cœur blanc, puis la couleur, qui s'éteint */
export function halo(h: number, r = 48, coeur = 0.2): HTMLCanvasElement {
	const k = `h${Math.round(h)}-${r}-${coeur}`;
	if (sprites[k]) return sprites[k];
	const cv = toile(r * 2), c = cv.getContext('2d')!, g = c.createRadialGradient(r, r, 0, r, r, r);
	g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(coeur * 0.5, 'rgba(255,255,255,0.9)');
	g.addColorStop(coeur, teinte(h, 100, 62, 0.9)); g.addColorStop(Math.min(0.98, coeur + 0.25), teinte(h, 100, 55, 0.3)); g.addColorStop(1, teinte(h, 100, 50, 0));
	c.fillStyle = g; c.fillRect(0, 0, r * 2, r * 2);
	return (sprites[k] = cv);
}
/** une bille brillante (reflet en haut à gauche, bord sombre) d'une couleur hsl */
export function billeBrillante(h: number, r = 32, l = 56): HTMLCanvasElement {
	const k = `b${Math.round(h)}-${r}-${l}`;
	if (sprites[k]) return sprites[k];
	const cv = toile(r * 2), c = cv.getContext('2d')!;
	const g = c.createRadialGradient(r * 0.7, r * 0.62, r * 0.05, r, r, r);
	g.addColorStop(0, teinte(h, 100, 94)); g.addColorStop(0.22, teinte(h, 100, l + 8)); g.addColorStop(0.72, teinte(h, 95, l - 14)); g.addColorStop(1, teinte(h, 90, l - 30));
	c.fillStyle = g; c.beginPath(); c.arc(r, r, r - 0.5, 0, Math.PI * 2); c.fill();
	return (sprites[k] = cv);
}
/** une bille d'une couleur « #rrggbb » (fondhypnotique) */
export function billeHex(hex: string, r = 16): HTMLCanvasElement {
	const k = `x${hex}-${r}`;
	if (sprites[k]) return sprites[k];
	const [R, G, B] = rgbDe(hex), m = (q: number, a = 1) => `rgba(${Math.round(R * q)},${Math.round(G * q)},${Math.round(B * q)},${a})`;
	const cv = toile(r * 2), c = cv.getContext('2d')!;
	const g = c.createRadialGradient(r * 0.68, r * 0.6, r * 0.05, r, r, r);
	g.addColorStop(0, `rgba(${Math.min(255, R + 110)},${Math.min(255, G + 110)},${Math.min(255, B + 110)},1)`);
	g.addColorStop(0.3, m(1)); g.addColorStop(0.78, m(0.66)); g.addColorStop(1, m(0.4));
	c.fillStyle = g; c.beginPath(); c.arc(r, r, r - 0.5, 0, Math.PI * 2); c.fill();
	return (sprites[k] = cv);
}

/** une lueur ronde d'une couleur « #rrggbb » : pleine au milieu, éteinte au bord (traînées, projecteurs, éclats) */
export function lueurHex(hex: string, r = 32, coeur = 0): HTMLCanvasElement {
	const k = `l${hex}-${r}-${coeur}`;
	if (sprites[k]) return sprites[k];
	const [R, G, B] = rgbDe(hex), cv = toile(r * 2), c = cv.getContext('2d')!, g = c.createRadialGradient(r, r, 0, r, r, r);
	if (coeur) g.addColorStop(0, 'rgba(255,255,255,1)');
	g.addColorStop(coeur, `rgba(${R},${G},${B},1)`); g.addColorStop(coeur + (1 - coeur) * 0.4, `rgba(${R},${G},${B},0.42)`); g.addColorStop(1, `rgba(${R},${G},${B},0)`);
	c.fillStyle = g; c.fillRect(0, 0, r * 2, r * 2);
	return (sprites[k] = cv);
}
/** une image dessinée une seule fois par onglet, puis recopiée à chaque image de la vidéo (un fond, un sol, une tribune) */
export function uneFois(cle: string, l: number, h: number, peindre: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
	if (!sprites[cle]) { const cv = toile(l, h); peindre(cv.getContext('2d')!); sprites[cle] = cv; }
	return sprites[cle];
}

/* ---------- un hasard fixe (le même à chaque image) pour les éclats et les étincelles ---------- */
export const hasard = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** recherche dichotomique : nombre d'éléments de `temps` (triés) inférieurs ou égaux à t */
export function compter(temps: number[], t: number): number {
	let a = 0, b = temps.length;
	while (a < b) { const m = (a + b) >> 1; if (temps[m] <= t) a = m + 1; else b = m; }
	return a;
}
/** typographie française : espace fine insécable avant ? ! : ; */
export const typo = (s?: string) => (s || '').replace(/ ([?!:;»])/g, ' $1').replace(/(«) /g, '$1 ');
