// Clap, style « illusion » (illusions d'optique) : le lecteur des illusions fabriquées par outils/illusions/fabriquer.py (toutes les
// familles : tourne, anneau, bascule, necker, sphere, silhouette).
// Tout le mouvement est calculé en Python. Ce dessin reçoit, pour chaque image et chaque partie du sujet, SEULEMENT les
// deux lignes qui donnent x et y à l'écran : il ne connaît pas la profondeur, donc il ne peut pas en tenir compte.
// Tous les points ont la même taille, le même éclat et une couleur fixée une fois pour toutes ; ils s'additionnent
// (« lighter ») ou sont tous de la même couleur pleine (silhouette) : l'ordre de dessin ne change rien. C'est la règle
// d'or des illusions bistables (vérifiée par outils/illusions/controle_illusion.py, qui lit ce fichier : n'y ajoute ni
// perspective, ni tri, ni flou, ni ombre, ni filtre).
// 3.34, ce qui vit autour sans rien trahir : une traînée de lumière (les places d'avant, à l'écran, donc pareilles dans les deux
// sens), une vague de lumière qui monte (elle ne regarde que la hauteur à l'écran), un ciel qui ne va jamais ni à droite ni à
// gauche, et une lueur qui respire. Rien de tout cela ne dépend de la profondeur.
import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, Easing} from 'remotion';
import {Toile, Accroche, Ciel, useScene, useBinaire, clamp, FPS} from './commun';

type SceneNuage = {
	version: 2; mode: 'lueur' | 'silhouette'; accroche: string; defi: [number, number, string][]; texte: string;
	n: number; parties: number; images: number; couleurs: string[]; taille: number; alpha: number;
	fond: {cx: number; cy: number; r: number; couleur: string};
	silhouette?: {couleur: string; disque?: {cx: number; cy: number; r: number; centre: string; bord: string}};
};

const disques: Record<string, HTMLCanvasElement> = {};
/** un disque plein, d'une seule couleur (bord adouci) : pour la silhouette */
function disque(couleur: string, r: number): HTMLCanvasElement {
	const k = couleur + r; if (disques[k]) return disques[k];
	const cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil(r * 2 + 2);
	const c = cv.getContext('2d')!; c.fillStyle = couleur; c.beginPath(); c.arc(cv.width / 2, cv.height / 2, r, 0, Math.PI * 2); c.fill();
	return (disques[k] = cv);
}

const grains: Record<string, HTMLCanvasElement> = {};
/** un point lumineux qui garde sa couleur (cœur à peine éclairci, halo doux) : les couleurs restent lisibles */
function grain(couleur: string): HTMLCanvasElement {
	if (grains[couleur]) return grains[couleur];
	const r = 24, cv = document.createElement('canvas'); cv.width = cv.height = 2 * r;
	const c = cv.getContext('2d')!, g = c.createRadialGradient(r, r, 0, r, r, r);
	const m = couleur.match(/[\d.]+/g)!.map(Number), clair = (k: number) => m.slice(0, 3).map((v) => Math.round(v + (255 - v) * k)).join(',');
	g.addColorStop(0, `rgba(${clair(0.3)},1)`); g.addColorStop(0.3, `rgba(${clair(0.1)},1)`); g.addColorStop(0.55, `rgba(${clair(0)},0.4)`); g.addColorStop(1, `rgba(${clair(0)},0)`);
	c.fillStyle = g; c.fillRect(0, 0, 2 * r, 2 * r);
	return (grains[couleur] = cv);
}

/** les traînées, additionnées point par point dans une petite image (la moitié de la taille), puis posées d'un seul geste : le même
 *  rendu que des milliers de pastilles, sans ralentir le montage */
let petite: {c: CanvasRenderingContext2D; im: ImageData; tout: Uint32Array} | null = null;
function trainee(c: CanvasRenderingContext2D, passes: [Float32Array, Float32Array, number][], couleurs: string[], col: Uint8Array) {
	if (!petite) { const cv = document.createElement('canvas'); cv.width = 540; cv.height = 960; const x = cv.getContext('2d')!, im = x.createImageData(540, 960); petite = {c: x, im, tout: new Uint32Array(im.data.buffer)}; }
	const {im, tout} = petite, d = im.data; tout.fill(0xff000000);
	const rgb = couleurs.map((x) => (x.match(/[\d.]+/g) || ['255', '255', '255']).slice(0, 3).map(Number));
	for (const [xs, ys, force] of passes) for (let i = 0; i < xs.length; i++) {
		const x = xs[i] / 2 - 0.5, y = ys[i] / 2 - 0.5, x0 = Math.floor(x), y0 = Math.floor(y);
		if (x0 < 0 || y0 < 0 || x0 > 538 || y0 > 958) continue;
		const fx = x - x0, fy = y - y0, q = rgb[col[i]], o = 4 * (y0 * 540 + x0);
		for (let k = 0; k < 4; k++) {
			const p = o + (k & 1) * 4 + (k >> 1) * 2160, w = force * (k & 1 ? fx : 1 - fx) * (k >> 1 ? fy : 1 - fy);
			d[p] += q[0] * w; d[p + 1] += q[1] * w; d[p + 2] += q[2] * w;
		}
	}
	petite.c.putImageData(im, 0, 0); c.drawImage(petite.c.canvas, 0, 0, 1080, 1920);
}
/** la phrase du défi visible au temps t, avec son apparition (petit rebond) */
const phrase = (t: number, defi: [number, number, string][]) => {
	for (const [t0, t1, texte] of defi) {
		if (t >= t0 && t < t1) {
			const entree = Easing.out(Easing.back(2.0))(clamp((t - t0) / 0.35));
			return {texte, k: entree, dt: t - t0};
		}
	}
	return {texte: undefined, k: 1, dt: 9};
};

export const Illusion: React.FC = () => {
	const S = useScene<SceneNuage>();
	const B = useBinaire('nuage.bin');
	const f = useCurrentFrame(), t = f / FPS;
	const D = useMemo(() => {
		if (!S || !B) return null;
		const N = S.n, P = S.parties, F = S.images;
		const pts = new Float32Array(B, 0, N * 3);
		const poses = new Float32Array(B, N * 12, F * P * 8);
		const o = N * 12 + F * P * 32;
		return {pts, poses, part: new Uint8Array(B, o, N), col: new Uint8Array(B, o + N, N)};
	}, [S, B]);
	if (!S || !D) return null;
	const N = S.n, P = S.parties;
	/** les places à l'écran (x et y seulement) de tous les points, à l'image q */
	const places = (q: number) => {
		const img = Math.min(S.images - 1, Math.max(0, q)), lg = D.poses.subarray(img * P * 8, (img + 1) * P * 8);
		const xs = new Float32Array(N), ys = new Float32Array(N);
		for (let i = 0; i < N; i++) {
			const k = D.part[i] * 8, x = D.pts[3 * i], y = D.pts[3 * i + 1], z = D.pts[3 * i + 2];
			xs[i] = lg[k] * x + lg[k + 1] * y + lg[k + 2] * z + lg[k + 3];
			ys[i] = lg[k + 4] * x + lg[k + 5] * y + lg[k + 6] * z + lg[k + 7];
		}
		return [xs, ys];
	};
	const [xs, ys] = places(f);
	const ph = phrase(t, S.defi);
	return (
		<AbsoluteFill style={{background: '#000'}}>
			<Toile dessiner={(c) => {
				const F0 = S.fond, souffle = Math.sin(t * 1.15), R0 = F0.r * (1.06 + 0.07 * souffle), g = c.createRadialGradient(F0.cx, F0.cy, 0, F0.cx, F0.cy, R0);
				g.addColorStop(0, F0.couleur); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 1080, 1920);
				Ciel(c, t, S.mode === 'silhouette' ? '#ffffff' : S.texte, F0);
				if (S.mode === 'silhouette' && S.silhouette) {
					const d = S.silhouette.disque;
					if (d) {
						const h = c.createRadialGradient(d.cx, d.cy, 0, d.cx, d.cy, d.r);
						h.addColorStop(0, d.centre); h.addColorStop(0.82, d.bord); h.addColorStop(1, 'rgba(0,0,0,0)');
						// la lueur de l'astre, qui respire, et deux ondes de lumière qui s'en éloignent
						c.globalCompositeOperation = 'lighter';
						const hl = c.createRadialGradient(d.cx, d.cy, d.r * 0.7, d.cx, d.cy, d.r * (1.55 + 0.06 * souffle)); hl.addColorStop(0, d.bord); hl.addColorStop(1, 'rgba(0,0,0,0)');
						c.globalAlpha = 0.34 + 0.06 * souffle; c.fillStyle = hl; c.fillRect(0, 0, 1080, 1920);
						for (let o = 0; o < 2; o++) { const u = (t / 5.2 + o / 2) % 1; c.globalAlpha = 0.22 * (1 - u) * Math.min(1, u * 6); c.strokeStyle = d.bord; c.lineWidth = 3 + 5 * (1 - u); c.beginPath(); c.arc(d.cx, d.cy, d.r * (0.98 + 0.55 * u), 0, Math.PI * 2); c.stroke(); }
						c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
						c.fillStyle = h; c.beginPath(); c.arc(d.cx, d.cy, d.r, 0, Math.PI * 2); c.fill();
					}
					// tous les points de la même couleur pleine : l'ordre de dessin ne change rien
					const sp = disque(S.silhouette.couleur, S.taille), r = sp.width / 2;
					for (let i = 0; i < N; i++) c.drawImage(sp, xs[i] - r, ys[i] - r);
					return;
				}
				// tous les points pareils (même taille, même éclat), additionnés : rien ne cache rien
				c.globalCompositeOperation = 'lighter'; c.globalAlpha = S.alpha;
				const sp = S.couleurs.map((col) => grain(col)), r = S.taille;
				// la traînée : où étaient les mêmes points un instant plus tôt (tous pareils, quelle que soit leur place dans l'espace)
				trainee(c, [3, 2, 1].map((m) => [...places(f - m * 2), S.alpha * (0.3 - 0.07 * m) * r * r * 0.34] as [Float32Array, Float32Array, number]), S.couleurs, D.col);
				for (let i = 0; i < N; i++) c.drawImage(sp[D.col[i]], xs[i] - r, ys[i] - r, 2 * r, 2 * r);
				// la vague de lumière monte du bas vers le haut : elle ne regarde que la hauteur à l'écran, et le scintillement que le numéro du point
				const yb = 1640 - ((t * 330) % 1900), rv = r * 2.5;
				for (let i = 0; i < N; i++) { const d = Math.abs(ys[i] - yb) / 120, v = d < 1 ? (1 - d) * (1 - d) * 0.8 : 0, sc = Math.sin(i * 12.9898 + t * 2.6), e = Math.max(v, sc > 0.965 ? (sc - 0.965) * 22 : 0); if (e > 0.02) { c.globalAlpha = e; c.drawImage(sp[D.col[i]], xs[i] - rv, ys[i] - rv, 2 * rv, 2 * rv); } }
				c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
			}} />
			<div style={{position: 'absolute', inset: 0, opacity: 1}}>
				<Accroche texte={S.accroche} sous={ph.texte} sousK={ph.k} sousT={ph.dt} sousCouleur={S.texte} taille={72} sousTaille={0.74} />
			</div>
		</AbsoluteFill>
	);
};
