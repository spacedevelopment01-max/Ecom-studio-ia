// Les cartes satellite des styles « De chaque pays » (chaquepays) et « Et si c'était chez toi ? » (cheztoi), depuis 3.08.
// La terre vue d'en haut (tuiles Sentinel-2 sans nuages d'EOX, CC BY 4.0, ou photos aériennes de l'IGN, Licence Ouverte),
// assemblées par outils/carte.py en couches (medias/carte/<nom>.jpg + couches.json), une caméra qui vole d'un lieu à
// l'autre, des épingles, des étiquettes, des tampons, des autocollants détourés et un titre permanent en haut.
// Coordonnées : Mercator normalisé (x de 0 à 1 de -180° à +180°, y de 0 à 1 du nord au sud). Caméra {x, y, z} :
// z = pixels par unité normalisée (environ 1 500 000 pour une ville, 15 000 pour un pays, 2 300 pour le monde).
import React from 'react';
import {AbsoluteFill, Easing, Img} from 'remotion';
import {entre, media, ressort} from './base';
import {BRICOLAGE, usePolicesA} from './trait';
/** à appeler en tête du film : charge la police des étiquettes */
export const usePolicesSat = () => usePolicesA();

export const mxSat = (lon: number) => (lon + 180) / 360;
export const mySat = (lat: number) => {const r = (lat * Math.PI) / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2;};
export const latSat = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;
/** un rayon de `km` kilomètres, en unités normalisées, à la hauteur y (la carte grandit vers les pôles) */
export const kmSat = (km: number, y: number) => km / (40075 * Math.cos((latSat(y) * Math.PI) / 180));

export type CamSat = {x: number; y: number; z: number};
/** une caméra posée au-dessus d'un lieu (lon, lat), à un zoom z */
export const camSat = (lon: number, lat: number, z: number): CamSat => ({x: mxSat(lon), y: mySat(lat), z});
/** une clé de la caméra : à t secondes, elle est en c ; `vol` = le trajet jusqu'à elle prend de la hauteur (on voit le chemin) */
export type CleSat = {t: number; c: CamSat; vol?: boolean};
const doux = Easing.inOut(Easing.cubic);
/** la caméra à t : glisse d'une clé à la suivante, le zoom en logarithme (jamais de saut), avec une montée au milieu d'un vol */
export const cameraSat = (cles: CleSat[], t: number): CamSat => {
	if (t <= cles[0].t) return cles[0].c;
	for (let i = 0; i < cles.length - 1; i++) {
		const a = cles[i], b = cles[i + 1];
		if (t > b.t) continue;
		const s = doux(entre(t, a.t, b.t));
		const d = Math.hypot(b.c.x - a.c.x, b.c.y - a.c.y);
		const plongee = b.vol ? Math.max(0, Math.log((Math.max(a.c.z, b.c.z) * d) / 900)) : 0;
		const lz = Math.log(a.c.z) + (Math.log(b.c.z) - Math.log(a.c.z)) * s - plongee * Math.sin(Math.PI * s);
		return {x: a.c.x + (b.c.x - a.c.x) * s, y: a.c.y + (b.c.y - a.c.y) * s, z: Math.exp(lz)};
	}
	return cles[cles.length - 1].c;
};
/** le point (x, y) normalisé à l'écran ; la caméra vise (540, cy) */
export const ecranSat = (c: CamSat, x: number, y: number, cy = 1000): [number, number] => [540 + (x - c.x) * c.z, cy + (y - c.y) * c.z];
export const lieuSat = (c: CamSat, lon: number, lat: number, cy = 1000) => ecranSat(c, mxSat(lon), mySat(lat), cy);

export type CoucheSat = {x0: number; y0: number; x1: number; y1: number; l: number; h: number; ton?: number};
/** le fond satellite : chaque couche (de la plus large à la plus fine, dans l'ordre de couches.json) se pose à sa place ;
 *  une couche fine n'apparaît que quand on est assez près pour qu'elle soit nette ; une carte du monde entier se répète de l'autre
 *  côté de la ligne de changement de date (jamais de bande vide). `ton` (écrit par outils/carte.py depuis 3.33) : la photo est
 *  déjà éclaircie, rien à refaire ; sans lui (une carte d'avant), l'ancien réglage, où `aerien` = les couches IGN. */
export const FondSatellite: React.FC<{couches: Record<string, CoucheSat>; cam: CamSat; cy?: number; fond?: string; aerien?: string[]}> = ({couches, cam, cy = 1000, fond = '#16261c', aerien = []}) => {
	const L = Object.entries(couches);
	return (
		<AbsoluteFill style={{background: fond, overflow: 'hidden'}}>
			{L.map(([nom, b], i) => {
				if (i > 0 && cam.z < (b.l / (b.x1 - b.x0)) * 0.1) return null;
				return (b.x1 - b.x0 > 0.99 ? [-1, 0, 1] : [0]).map((tour) => {
					const [x, y] = ecranSat(cam, b.x0 + tour, b.y0, cy);
					const l = (b.x1 - b.x0) * cam.z, h = (b.y1 - b.y0) * cam.z;
					if (x > 1080 || y > 1920 || x + l < 0 || y + h < 0) return null;
					return <Img key={nom + tour} src={media(`medias/carte/${nom}.jpg`)} style={{position: 'absolute', left: x, top: y, width: l, height: h,
						...(b.ton ? {} : {filter: aerien.includes(nom) ? 'saturate(1.12) contrast(1.06) brightness(1.04)' : 'saturate(1.25) brightness(1.3) contrast(1.05)'})}} />;
				});
			})}
		</AbsoluteFill>
	);
};

export const ROUGE_SAT = '#e3262f', JAUNE_SAT = '#ffd23f', NOIR_SAT = '#141414';
/** une épingle ronde sur la carte */
export const EpingleSat: React.FC<{x: number; y: number; k: number; couleur?: string}> = ({x, y, k, couleur = '#fff'}) => (
	<div style={{position: 'absolute', left: x - 17, top: y - 17, width: 34, height: 34, borderRadius: 20, background: couleur, border: `7px solid ${NOIR_SAT}`, transform: `scale(${k})`, boxShadow: '0 4px 12px rgba(0,0,0,.5)'}} />
);
/** une étiquette posée sur la carte (nom d'un lieu, une distance) ; k = son apparition (0 à 1) */
export const PastilleSat: React.FC<{x: number; y: number; k: number; texte: string; fond?: string; couleur?: string; taille?: number}> = ({x, y, k, texte, fond = '#fff', couleur = NOIR_SAT, taille = 56}) => (
	<div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${k})`, background: fond, color: couleur, fontFamily: BRICOLAGE, fontWeight: 800,
		fontSize: taille, lineHeight: 1, padding: '12px 24px 14px', borderRadius: 18, whiteSpace: 'nowrap', boxShadow: '0 8px 22px rgba(0,0,0,.45)', letterSpacing: 1}}>{texte}</div>
);
/** un tampon qui s'écrase sur l'image (« ÉVACUÉ », « INTERDIT D'Y VIVRE ») */
export const TamponSat: React.FC<{x: number; y: number; t: number; a: number; texte: string; couleur?: string; taille?: number; fin?: number}> = ({x, y, t, a, texte, couleur = ROUGE_SAT, taille = 70, fin = 999}) => {
	const k = entre(t, a, a + 0.16);
	const o = Math.min(k, 1 - entre(t, fin, fin + 0.3));
	if (o <= 0.001) return null;
	return (
		<div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) rotate(-9deg) scale(${2.2 - 1.2 * k})`, opacity: o, border: `9px solid ${couleur}`, color: couleur,
			background: 'rgba(255,255,255,.88)', fontFamily: BRICOLAGE, fontWeight: 800, fontSize: taille, lineHeight: 1, padding: '8px 22px 12px', borderRadius: 14, whiteSpace: 'nowrap', letterSpacing: 3}}>{texte}</div>
	);
};
/** un grand bandeau de texte, de a à b (le chiffre ou la phrase qu'il faut lire), sous le titre permanent (il en cachait le bas jusqu'à 3.32) */
export const BandeauSat: React.FC<{t: number; a: number; b: number; lignes: string[]; y?: number; fond?: string; couleur?: string; taille?: number}> = ({t, a, b, lignes, y = 306, fond = JAUNE_SAT, couleur = NOIR_SAT, taille = 84}) => {
	const k = ressort(t, a, 170, 13) * (1 - entre(t, b, b + 0.25));
	if (k <= 0.001) return null;
	return (
		<AbsoluteFill style={{alignItems: 'center', paddingTop: y}}>
			<div style={{transform: `scale(${k}) rotate(-1.5deg)`, background: fond, color: couleur, border: `7px solid ${NOIR_SAT}`, borderRadius: 24, padding: '16px 36px 20px', textAlign: 'center',
				fontFamily: BRICOLAGE, fontWeight: 800, fontSize: taille, lineHeight: 1.05, boxShadow: '0 14px 34px rgba(0,0,0,.45)', maxWidth: 980}}>
				{lignes.map((l, i) => <div key={i}>{l}</div>)}
			</div>
		</AbsoluteFill>
	);
};
/** un autocollant détouré (vrai logo, monument, animal : medias/logos/<image>.png, fait par outils/autocollant.py), qui
 *  surgit avec un petit rebond, avec son nom dessous. Jamais une photo carrée, jamais une photo de produit. */
export const AutocollantSat: React.FC<{t: number; a: number; b?: number; image: string; titre?: string; x?: number; y?: number; l?: number; angle?: number}> = ({t, a, b = 999, image, titre, x = 540, y = 760, l = 620, angle = -3}) => {
	const k = ressort(t, a, 160, 13) * (1 - entre(t, b, b + 0.3));
	if (k <= 0.001) return null;
	return (
		<div style={{position: 'absolute', left: x - l / 2, top: y - l * 0.42, width: l, height: l * 0.84, transform: `scale(${k}) rotate(${angle}deg)`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
			<Img src={media(`medias/logos/${image}.png`)} style={{maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', filter: 'drop-shadow(0 12px 20px rgba(0,0,0,.45))'}} />
			{titre && <div style={{position: 'absolute', left: '50%', bottom: -34, transform: 'translateX(-50%) rotate(2deg)', background: NOIR_SAT, color: '#fff', fontFamily: BRICOLAGE, fontWeight: 800,
				fontSize: 52, padding: '10px 26px 14px', borderRadius: 16, whiteSpace: 'nowrap'}}>{titre}</div>}
		</div>
	);
};
/** le titre permanent en haut de l'écran, qui dit de quoi parle la vidéo du début à la fin (règle des styles cartes) :
 *  des lignes [texte, couleur] (ou une ligne en plusieurs couleurs : [[texte, couleur], [texte, couleur]]), sur une
 *  pastille ; il s'efface seulement à `fin` (la question finale, par exemple) */
type LigneSat = [string, string] | [string, string][];
export const TitreSujetSat: React.FC<{t: number; lignes: LigneSat[]; fond?: string; bord?: string; taille?: number; fin?: number; y?: number; angle?: number}> = ({t, lignes, fond = NOIR_SAT, bord = '#fff', taille = 60, fin = 999, y = 190, angle = -1.5}) => {
	const o = 1 - entre(t, fin - 0.4, fin - 0.1);
	if (o <= 0) return null;
	return (
		<AbsoluteFill style={{alignItems: 'center', paddingTop: y, opacity: o}}>
			<div style={{transform: `rotate(${angle}deg)`, background: fond, border: `7px solid ${bord}`, borderRadius: 40, padding: '10px 34px 14px', boxShadow: '0 10px 26px rgba(0,0,0,.4)', textAlign: 'center', maxWidth: 1000}}>
				{lignes.map((l, i) => {
					const morceaux = (Array.isArray(l[0]) ? l : [l]) as [string, string][];
					return <div key={i} style={{fontFamily: BRICOLAGE, fontWeight: 800, fontSize: taille, lineHeight: 1.02}}>{morceaux.map(([texte, couleur], j) => <span key={j} style={{color: couleur}}>{j ? ' ' : ''}{texte}</span>)}</div>;
				})}
			</div>
		</AbsoluteFill>
	);
};
/** un cercle de `km` kilomètres autour d'un lieu, tracé à la main (k de 0 à 1), avec un remplissage léger */
export const CercleSat: React.FC<{cam: CamSat; lon: number; lat: number; km: number; k: number; cy?: number; couleur?: string; plein?: number; tirets?: boolean}> = ({cam, lon, lat, km, k, cy = 1000, couleur = ROUGE_SAT, plein = 0.28, tirets}) => {
	if (k <= 0) return null;
	const [cx, cyy] = lieuSat(cam, lon, lat, cy);
	const r = kmSat(km, mySat(lat)) * cam.z;
	return (
		<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
			<circle cx={cx} cy={cyy} r={r} fill={couleur} fillOpacity={plein * k} />
			<circle cx={cx} cy={cyy} r={r} fill="none" stroke={couleur} strokeWidth={10} strokeDasharray={tirets ? '34 22' : `${2 * Math.PI * r * k} 99999`} transform={`rotate(-90 ${cx} ${cyy})`} />
			<circle cx={cx} cy={cyy} r={r} fill="none" stroke="#fff" strokeWidth={3} strokeOpacity={0.8 * k} />
		</svg>
	);
};
