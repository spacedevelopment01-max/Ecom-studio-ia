// Les briques des formats physiques (echappe, course, fondhypnotique). Le calcul est fait à l'avance en Python
// (outils/physique/*.py) et rangé dans <dossier>/medias/ ; ici, on ne fait que DESSINER, dans un <canvas> 2D :
// rapide même sans carte graphique, et chaque image se dessine seule à partir de son temps (le rendu fabrique les
// images dans le désordre, sur plusieurs onglets). Ce fichier n'exporte rien vers formats/index.ts : il sert aux trois.
import {useEffect, useState} from 'react';
import {continueRender, delayRender, staticFile} from 'remotion';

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

/* ---------- couleurs ---------- */
export const teinte = (h: number, s = 100, l = 60, a = 1) => `hsla(${((h % 360) + 360) % 360},${s}%,${l}%,${a})`;
export function rgbDe(hex: string): [number, number, number] { return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]; }

/* ---------- des images pré-dessinées (copiées des milliers de fois par image) ---------- */
const sprites: Record<string, HTMLCanvasElement> = {};
export const toile = (l: number, h = l) => { const cv = document.createElement('canvas'); cv.width = l; cv.height = h; return cv; };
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
