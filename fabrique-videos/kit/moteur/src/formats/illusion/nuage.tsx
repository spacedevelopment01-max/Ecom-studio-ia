// Clap, style « illusion » (illusions d'optique) : le lecteur des illusions fabriquées par outils/illusions/fabriquer.py (toutes les
// familles : tourne, anneau, bascule, necker, sphere, silhouette).
// Tout le mouvement est calculé en Python. Ce dessin reçoit, pour chaque image et chaque partie du sujet, SEULEMENT les
// deux lignes qui donnent x et y à l'écran : il ne connaît pas la profondeur, donc il ne peut pas en tenir compte.
// Tous les points ont la même taille, le même éclat et une couleur fixée une fois pour toutes ; ils s'additionnent
// (« lighter ») ou sont tous de la même couleur pleine (silhouette) : l'ordre de dessin ne change rien. C'est la règle
// d'or des illusions bistables (vérifiée par outils/illusions/controle_illusion.py, qui lit ce fichier : n'y ajoute ni
// perspective, ni tri, ni flou, ni ombre, ni filtre).
import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, Easing} from 'remotion';
import {Toile, Accroche, useScene, useBinaire, clamp, FPS} from './commun';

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

/** la phrase du défi visible au temps t, avec son apparition (petit rebond) */
const phrase = (t: number, defi: [number, number, string][]) => {
	for (const [t0, t1, texte] of defi) {
		if (t >= t0 && t < t1) {
			const entree = Easing.out(Easing.back(2.0))(clamp((t - t0) / 0.35));
			return {texte, k: entree};
		}
	}
	return {texte: undefined, k: 1};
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
	const N = S.n, P = S.parties, img = Math.min(S.images - 1, Math.max(0, f));
	const lg = D.poses.subarray(img * P * 8, (img + 1) * P * 8);
	const xs = new Float32Array(N), ys = new Float32Array(N);
	for (let i = 0; i < N; i++) {
		const k = D.part[i] * 8, x = D.pts[3 * i], y = D.pts[3 * i + 1], z = D.pts[3 * i + 2];
		xs[i] = lg[k] * x + lg[k + 1] * y + lg[k + 2] * z + lg[k + 3];
		ys[i] = lg[k + 4] * x + lg[k + 5] * y + lg[k + 6] * z + lg[k + 7];
	}
	const ph = phrase(t, S.defi);
	return (
		<AbsoluteFill style={{background: '#000'}}>
			<Toile dessiner={(c) => {
				const F0 = S.fond, g = c.createRadialGradient(F0.cx, F0.cy, 0, F0.cx, F0.cy, F0.r);
				g.addColorStop(0, F0.couleur); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 1080, 1920);
				if (S.mode === 'silhouette' && S.silhouette) {
					const d = S.silhouette.disque;
					if (d) {
						const h = c.createRadialGradient(d.cx, d.cy, 0, d.cx, d.cy, d.r);
						h.addColorStop(0, d.centre); h.addColorStop(0.82, d.bord); h.addColorStop(1, 'rgba(0,0,0,0)');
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
				for (let i = 0; i < N; i++) c.drawImage(sp[D.col[i]], xs[i] - r, ys[i] - r, 2 * r, 2 * r);
				c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
			}} />
			<div style={{position: 'absolute', inset: 0, opacity: 1}}>
				<Accroche texte={S.accroche} sous={ph.texte} sousK={ph.k} sousCouleur={S.texte} taille={72} sousTaille={0.74} />
			</div>
		</AbsoluteFill>
	);
};
