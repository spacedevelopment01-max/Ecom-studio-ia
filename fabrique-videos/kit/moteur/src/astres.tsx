// De vraies planètes : la Terre, la Lune, Mars et Jupiter (cartes de la NASA, domaine public) et le Soleil, en boules qui tournent sur
// elles-mêmes, éclairées d'un vrai côté, avec leur face de nuit. Pas de lueur autour : la lumière est sur la planète.
import React, {useLayoutEffect, useRef} from 'react';
import {Img, staticFile} from 'remotion';
import {imageDe, toileDe, useImages} from './relief';
import {useTempsFilm} from './vie';

export type NomAstre = 'terre' | 'lune' | 'mars' | 'jupiter' | 'soleil';
type Carte = {l: number; h: number; p: Uint8ClampedArray};
const CARTES = new Map<string, Carte>();
const carteDe = (n: string): Carte | null => { const deja = CARTES.get(n), im = imageDe(n); if (deja || !im) return deja || null; const l = im.naturalWidth, h = im.naturalHeight, c = toileDe(l, h), x = c.getContext('2d', {willReadFrequently: true})!; x.drawImage(im, 0, 0); const R = {l, h, p: x.getImageData(0, 0, l, h).data}; CARTES.set(n, R); return R; };
type Boule = {n: number; ou: Uint32Array; lat: Float32Array; lon: Float32Array; jour: Float32Array; bord: Float32Array; a: Uint8ClampedArray};
const BOULES = new Map<string, Boule>();
/** la géométrie d'une boule de `r` points, éclairée depuis `lum` : calculée une fois */
const bouleDe = (r: number, lum: [number, number, number], penche: number): Boule => {
	const cle = [r, ...lum.map((v) => v.toFixed(2)), penche.toFixed(1)].join('|'), deja = BOULES.get(cle); if (deja) return deja;
	const T = 2 * r + 2, q = Math.hypot(...lum) || 1, [lx, ly, lz] = lum.map((v) => v / q), cp = Math.cos((penche * Math.PI) / 180), sp = Math.sin((penche * Math.PI) / 180), max = Math.ceil(Math.PI * (r + 1.5) ** 2) + 8;
	const B: Boule = {n: 0, ou: new Uint32Array(max), lat: new Float32Array(max), lon: new Float32Array(max), jour: new Float32Array(max), bord: new Float32Array(max), a: new Uint8ClampedArray(max)};
	for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
		let X = (x + 0.5 - r - 1) / r, Y = (y + 0.5 - r - 1) / r; const d = Math.hypot(X, Y), al = (1 - d) * r + 0.5; if (al <= 0) continue; if (d > 0.999) { X *= 0.999 / d; Y *= 0.999 / d; }
		const Z = Math.sqrt(Math.max(0, 1 - X * X - Y * Y)), u = X * cp + Y * sp, v = -X * sp + Y * cp, i = B.n++, e = X * lx + Y * ly + Z * lz, s = Math.min(1, Math.max(0, (e + 0.09) / 0.62));
		B.ou[i] = (y * T + x) * 4; B.lat[i] = Math.acos(Math.max(-1, Math.min(1, -v))) / Math.PI; B.lon[i] = Math.atan2(u, Z) / (2 * Math.PI); B.jour[i] = s * s * (3 - 2 * s); B.bord[i] = (1 - Z) ** 2.6; B.a[i] = Math.min(1, al) * 255;
	}
	if (BOULES.size > 24) BOULES.clear(); BOULES.set(cle, B); return B;
};
/** ce qu'il faut pour peindre une planète : son rayon (en points, 330 au plus), d'où vient la lumière, son axe, sa longitude (`tour`, de 0 à 1) ;
 *  pour la Terre, `glace` = les calottes blanches descendent (0 à 1), `chaleur` = elle roussit (0 à 1) */
export type VueAstre = {nom: NomAstre; r: number; lumiere: [number, number, number]; penche: number; tour: number; eteint?: number; ambiance?: number; teinte?: [number, number, number]; glace?: number; chaleur?: number};
/** peint la planète au milieu d'une toile de 2 r + 2 points ; faux tant que sa carte n'est pas chargée */
export const peindreAstre = (c: HTMLCanvasElement, {nom, r, lumiere, penche, tour, eteint = 0, ambiance = 0.06, teinte, glace = 0, chaleur = 0}: VueAstre): boolean => {
	const terre = nom === 'terre', soleil = nom === 'soleil', C = carteDe(`objets/astre-${nom}.webp`), N = terre ? carteDe('objets/astre-terre-nuit.webp') : null; if (!C) return false;
	const T = 2 * r + 2, B = bouleDe(r, lumiere, penche); if (c.width !== T) { c.width = T; c.height = T; }
	const g = c.getContext('2d')!, D = g.createImageData(T, T), o = D.data, {l, h, p} = C, e = 1 - eteint;
	for (let i = 0; i < B.n; i++) {
		let u = B.lon[i] + tour; u -= Math.floor(u); const X = u * l - 0.5, Y = Math.min(h - 1.001, Math.max(0, B.lat[i] * h - 0.5)), x0 = Math.floor(X), y0 = Math.floor(Y), fx = X - x0, fy = Y - y0, xa = (x0 + l) % l, xb = (x0 + 1) % l, a = (y0 * l + xa) * 4, b = (y0 * l + xb) * 4, m = a + l * 4, n = b + l * 4, w0 = (1 - fx) * (1 - fy), w1 = fx * (1 - fy), w2 = (1 - fx) * fy, w3 = fx * fy, k = B.ou[i];
		let q0 = p[a] * w0 + p[b] * w1 + p[m] * w2 + p[n] * w3, q1 = p[a + 1] * w0 + p[b + 1] * w1 + p[m + 1] * w2 + p[n + 1] * w3, q2 = p[a + 2] * w0 + p[b + 2] * w1 + p[m + 2] * w2 + p[n + 2] * w3;
		if (soleil) { const z = 1 - 0.62 * B.bord[i], gris = (q0 + q1 + q2) / 3; q0 = (q0 * z * e + gris * 0.20 * (1 - e)); q1 = (q1 * z * z * e + gris * 0.21 * (1 - e)); q2 = (q2 * z * z * e + gris * 0.27 * (1 - e)); }
		else {
			const j = B.jour[i], s = ambiance + (1.16 - ambiance) * j;
			if (terre && chaleur > 0) { q0 = q0 * (1 + 0.5 * chaleur) + 34 * chaleur; q1 *= 1 - 0.34 * chaleur; q2 *= 1 - 0.66 * chaleur; }
			if (terre && glace > 0) { const w = Math.min(1, Math.max(0, (Math.abs(B.lat[i] - 0.5) * 2 - (1.04 - 0.72 * glace - ((q0 + q1 + q2) / 765 - 0.25) * 0.3) + 0.02) / 0.045)); if (w > 0) { const gris = 0.86 + 0.14 * Math.min(1, (q0 + q1 + q2) / 330); q0 += (176 * gris - q0) * w; q1 += (184 * gris - q1) * w; q2 += (194 * gris - q2) * w; } }
			if (terre) { const r0 = B.bord[i]; q0 = q0 * 1.32 * s + 70 * r0 * j; q1 = q1 * 1.32 * s + 130 * r0 * j; q2 = q2 * 1.28 * s + 235 * r0 * j; if (N) { const v = (Math.floor(B.lat[i] * N.h) * N.l + Math.floor(u * N.l)) * 4, z = (1 - j) * (1 - j), w = Math.max(0, N.p[v] - 26) * 2.6 * z; q0 += w; q1 += w * 0.8; q2 += w * 0.45; } }
			else { q0 *= s; q1 *= s; q2 *= s; if (teinte) { q0 *= teinte[0]; q1 *= teinte[1]; q2 *= teinte[2]; } }
		}
		o[k] = q0; o[k + 1] = q1; o[k + 2] = q2; o[k + 3] = B.a[i];
	}
	g.putImageData(D, 0, 0); return true;
};
/** une planète : `r` son rayon ; `lumiere` = d'où vient la lumière [droite, bas, vers nous] ; `tourne` = de combien elle tourne (degrés par
 *  seconde) ; `depart` = la longitude qu'on voit au début (0 : l'Afrique et l'Europe) ; `penche` : son axe ; `eteint` : de 0 à 1, le Soleil s'éteint */
export const Astre: React.FC<{nom: NomAstre; r: number; x?: number; y?: number; lumiere?: [number, number, number]; tourne?: number; depart?: number; penche?: number; eteint?: number; ambiance?: number; teinte?: [number, number, number]; glace?: number; chaleur?: number; style?: React.CSSProperties}> = ({nom, r, teinte, glace = 0, chaleur = 0, x = 0, y = 0, lumiere = [-0.62, -0.48, 0.62], tourne = 7, depart = nom === 'terre' ? 12 : 0, penche = nom === 'terre' ? -14 : 0, eteint = 0, ambiance = nom === 'lune' ? 0.03 : 0.06, style}) => {
	const f = `objets/astre-${nom}.webp`, fn = 'objets/astre-terre-nuit.webp', terre = nom === 'terre', la = useImages(terre ? [f, fn] : [f]), ref = useRef<HTMLCanvasElement>(null), peint = useRef(''), t = useTempsFilm(), res = r > 330 ? 330 / r : 1, R = Math.max(4, Math.round(r * res));
	useLayoutEffect(() => {
		const c = ref.current; if (!c || !la) return; const etat = tourne ? '' : [nom, R, lumiere, penche, depart, eteint, ambiance, teinte, glace, chaleur].join('|'); if (etat && peint.current === etat) return;
		if (peindreAstre(c, {nom, r: R, lumiere, penche, tour: (((depart + t * tourne) / 360 + 0.5) % 1 + 1) % 1, eteint, ambiance, teinte, glace, chaleur})) peint.current = etat;
	});
	return <canvas ref={ref} style={{position: 'absolute', left: x - r - 1 / res, top: y - r - 1 / res, width: 2 * r + 2 / res, height: 2 * r + 2 / res, maxWidth: 'none', ...style}} />;
};
/** le vrai ciel étoilé (carte des étoiles de la NASA), qui glisse très lentement derrière la scène (d'un pixel entier à la fois, à sa vraie taille : il se pose cinq fois plus vite). `vue` : « ciel » (la Voie lactée), ou
 *  « etoiles » (Orion et Sirius : plus calme, pour un écran qui porte beaucoup de texte) ; `ombre` : de 0 à 1, assombrir derrière un texte */
export const CielReel: React.FC<{vue?: 'ciel' | 'etoiles'; ombre?: number; style?: React.CSSProperties}> = ({vue = 'ciel', ombre = 0, style}) => {
	const t = useTempsFilm();
	return (
		<div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: '#060b1c', ...style}}>
			<Img src={staticFile(`objets/decor-${vue}.webp`)} style={{position: 'absolute', left: -40, top: -71, width: 1160, height: 2062, maxWidth: 'none', willChange: 'transform', transform: `translate(${Math.round(Math.sin(t * 0.09) * 26)}px, ${Math.round(Math.cos(t * 0.07) * 34)}px)`}} />
			{ombre > 0 && <div style={{position: 'absolute', inset: 0, background: '#040817', opacity: ombre}} />}
		</div>
	);
};
