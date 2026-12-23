// Le style « Le dossier de ton département » (dossier), depuis 3.08 : un dossier d'enquête posé sur un bureau sombre.
// La carte des départements (le département de l'histoire en rouge, qui bat doucement), de vraies gravures ou photos
// anciennes du domaine public passées en sépia et punaisées, des notes en machine à écrire (lettre par lettre),
// des tampons, des flèches rouges, et le titre « DOSSIER <numéro> » toujours en haut.
// La carte : moteur/public/cartes/departements.geojson (IGN Admin Express, Licence Ouverte), propriétés {code, nom}. Les polices (machine à écrire, titres serrés) sont dans public/polices.
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Img, continueRender, delayRender, staticFile} from 'remotion';
import {geoMercator, geoPath} from 'd3-geo';
import {entre, media, ressort} from './base';

export const MACHINE_DOS = 'SpecialElite, Courier New, monospace';
export const SERRE_DOS = 'Oswald, Impact, sans-serif';
export const ROUGE_DOS = '#b3221b', PAPIER_DOS = '#efe3c8', ENCRE_DOS = '#2a1d12', CREME_DOS = '#f3e6c6';

let polices: Promise<void> | null = null;
const chargerPolices = () => polices || (polices = Promise.all([
	new FontFace('SpecialElite', `url(${staticFile('polices/SpecialElite-400.ttf')})`).load(),
	new FontFace('Oswald', `url(${staticFile('polices/Oswald-variable.ttf')})`, {weight: '200 700'}).load(),
].map((p) => p.then((f) => { (document.fonts as any).add(f); }).catch(() => {}))).then(() => {}));
const cartes: Record<string, Promise<any>> = {};
/** à appeler en tête du film : attend les polices et la carte (null tant qu'elles ne sont pas là ; le rendu attend) */
export const usePretDossier = (carte = staticFile('cartes/departements.geojson')) => {
	const [geo, setGeo] = useState<any>(null);
	const [h] = useState(() => delayRender('dossier : polices et carte'));
	useEffect(() => {
		cartes[carte] = cartes[carte] || fetch(carte).then((r) => r.json());
		Promise.all([chargerPolices(), cartes[carte]]).then(([, g]) => { setGeo(g); continueRender(h); }).catch(() => continueRender(h));
	}, [h, carte]);
	return geo;
};

/** le bureau sombre, avec son grain */
export const BureauDossier: React.FC<{t: number}> = ({t}) => (
	<AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 42%, #3b2a1d 0%, #1d140d 62%, #0d0906 100%)'}}>
		<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: 0.22}}>
			<filter id="grainDos"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={Math.floor(t * 12)} /><feColorMatrix values="0 0 0 0 0.9  0 0 0 0 0.8  0 0 0 0 0.6  0 0 0 0.6 0" /></filter>
			<rect width={1080} height={1920} filter="url(#grainDos)" />
		</svg>
	</AbsoluteFill>
);

/** une vue de la carte : centre (lon, lat) et échelle s (environ 4 300 pour la France entière, 17 000 pour un département) */
export type VueDossier = {lon: number; lat: number; s: number};
export const melangeVue = (a: VueDossier, b: VueDossier, k: number): VueDossier => ({lon: a.lon + (b.lon - a.lon) * k, lat: a.lat + (b.lat - a.lat) * k, s: Math.exp(Math.log(a.s) + (Math.log(b.s) - Math.log(a.s)) * k)});
export type EpingleDossier = {lon: number; lat: number; nom: string; a: number; couleur?: string};
/** la carte des départements, `code` en rouge (il bat), avec des épingles étiquetées et un fil rouge de `fil.de` à `fil.vers` */
export const CarteDossier: React.FC<{geo: any; vue: VueDossier; t: number; code: string | string[]; epingles?: EpingleDossier[]; fil?: {de: [number, number]; vers: [number, number]; a: number}; cy?: number}> = ({geo, vue, t, code, epingles = [], fil, cy = 820}) => {
	const proj = geoMercator().center([vue.lon, vue.lat]).scale(vue.s).translate([540, cy]);
	const chemin = geoPath(proj);
	const pouls = 0.75 + 0.25 * Math.sin(t * 4);
	const codes = Array.isArray(code) ? code : [code];
	return (
		<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
			{geo.features.map((f: any) => {
				const rouge = codes.includes(f.properties.code);
				return <path key={f.properties.code} d={chemin(f) || ''} fill={rouge ? ROUGE_DOS : '#3a2b1f'} fillOpacity={rouge ? pouls : 0.9}
					stroke={rouge ? '#ffd9b0' : 'rgba(243,230,198,.45)'} strokeWidth={rouge ? 4 : 1.6} strokeLinejoin="round" />;
			})}
			{fil && (() => {
				const a = proj(fil.de) as [number, number], b = proj(fil.vers) as [number, number];
				const k = entre(t, fil.a, fil.a + 1.1);
				if (k <= 0) return null;
				return <line x1={a[0]} y1={a[1]} x2={a[0] + (b[0] - a[0]) * k} y2={a[1] + (b[1] - a[1]) * k} stroke="#e8463b" strokeWidth={7} strokeLinecap="round" />;
			})()}
			{epingles.map((e) => {
				const k = ressort(t, e.a, 170, 13);
				if (k <= 0.001) return null;
				const [x, y] = proj([e.lon, e.lat]) as [number, number];
				return (
					<g key={e.nom} transform={`translate(${x} ${y}) scale(${k})`}>
						<circle r={16} fill={e.couleur || '#e8463b'} stroke="#fff" strokeWidth={5} />
						<g transform="translate(0 -46)">
							<rect x={-(e.nom.length * 16 + 36) / 2} y={-30} width={e.nom.length * 16 + 36} height={52} rx={6} fill={PAPIER_DOS} stroke={ENCRE_DOS} strokeWidth={3} />
							<text textAnchor="middle" y={6} fontFamily={MACHINE_DOS} fontSize={32} fill={ENCRE_DOS}>{e.nom}</text>
						</g>
					</g>
				);
			})}
		</svg>
	);
};

/** une note tapée à la machine : les lettres arrivent une à une à partir de a, et s'effacent à fin */
export const TapeDossier: React.FC<{t: number; a: number; texte: string; x?: number; y: number; taille?: number; couleur?: string; fond?: boolean; largeur?: number; centre?: boolean; fin?: number}> = ({t, a, texte, x = 70, y, taille = 46, couleur = ENCRE_DOS, fond = true, largeur, centre, fin = 999}) => {
	const n = Math.floor(Math.max(0, t - a) * 38);
	const o = 1 - entre(t, fin, fin + 0.3);
	if (n <= 0 || o <= 0) return null;
	return (
		<div style={{position: 'absolute', left: centre ? 540 - (largeur || 900) / 2 : x, top: y, width: largeur, opacity: o, fontFamily: MACHINE_DOS, fontSize: taille, lineHeight: 1.2, color: couleur,
			background: fond ? PAPIER_DOS : 'none', padding: fond ? '14px 22px 16px' : 0, boxShadow: fond ? '0 10px 24px rgba(0,0,0,.5)' : 'none', textAlign: centre ? 'center' : 'left', whiteSpace: 'pre-wrap'}}>
			{texte.slice(0, n)}
		</div>
	);
};
/** un tampon encré à double bord (« AFFAIRE CLASSÉE », « NON RÉSOLU ») */
export const TamponDossier: React.FC<{t: number; a: number; texte: string; x?: number; y: number; couleur?: string; taille?: number; angle?: number; fin?: number}> = ({t, a, texte, x = 540, y, couleur = ROUGE_DOS, taille = 84, angle = -10, fin = 999}) => {
	const k = entre(t, a, a + 0.14);
	const o = Math.min(k, 1 - entre(t, fin, fin + 0.3)) * 0.92;
	if (o <= 0.001) return null;
	return (
		<div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) rotate(${angle}deg) scale(${2.1 - 1.1 * k})`, opacity: o, border: `10px double ${couleur}`, color: couleur,
			fontFamily: SERRE_DOS, fontWeight: 700, fontSize: taille, lineHeight: 1, padding: '10px 26px 14px', letterSpacing: 4, whiteSpace: 'nowrap', background: 'rgba(239,227,200,.94)', boxShadow: '0 8px 20px rgba(0,0,0,.45)'}}>{texte}</div>
	);
};
/** une gravure ou une photo ancienne (medias/gravures/<image>.jpg) punaisée : bord de papier, deux rubans, légende ; `x` = son milieu,
 *  `l` = sa largeur (petite, elle se pose à côté du lieu, sur la carte de l'ouverture), `h` = sa hauteur au plus : une image tout
 *  en hauteur ne descend jamais sur les sous-titres (entière sur du papier ; petite, on n'en voit que le haut) */
export const GravureDossier: React.FC<{t: number; a: number; b: number; image: string; x?: number; y?: number; l?: number; h?: number; angle?: number; legende?: string}> = ({t, a, b, image, x = 540, y = 470, l = 920, h = l < 600 ? l * 0.72 : 1290 - y, angle = -2.5, legende}) => {
	const k = ressort(t, a, 140, 15);
	const o = 1 - entre(t, b, b + 0.35);
	if (k <= 0.001 || o <= 0) return null;
	const z = 1 + 0.04 * entre(t, a, b);
	return (
		<div style={{position: 'absolute', left: x - l / 2, top: y - 20, width: l, boxSizing: 'border-box', transform: `translateY(${(1 - k) * 120}px) rotate(${angle}deg) scale(${z})`, opacity: o * Math.min(1, k * 1.5),
			background: PAPIER_DOS, padding: 18, boxShadow: '0 24px 50px rgba(0,0,0,.6)'}}>
			<Img src={media(`medias/gravures/${image}.jpg`)} style={{width: '100%', maxHeight: h, objectFit: l < 600 ? 'cover' : 'contain', objectPosition: 'top', display: 'block'}} />
			<div style={{position: 'absolute', left: l * 0.065, top: -22, width: Math.min(170, l * 0.3), height: 46, background: 'rgba(222,205,160,.82)', transform: 'rotate(-6deg)'}} />
			<div style={{position: 'absolute', right: l * 0.065, top: -20, width: Math.min(170, l * 0.3), height: 46, background: 'rgba(222,205,160,.82)', transform: 'rotate(5deg)'}} />
			{legende && <div style={{fontFamily: MACHINE_DOS, fontSize: l < 600 ? 26 : 32, lineHeight: 1.15, color: ENCRE_DOS, marginTop: 12, textAlign: 'center'}}>{legende}</div>}
		</div>
	);
};
/** une flèche rouge tracée à la main, de (x1, y1) vers (x2, y2) */
export const FlecheDossier: React.FC<{t: number; a: number; x1: number; y1: number; x2: number; y2: number; fin?: number}> = ({t, a, x1, y1, x2, y2, fin = 999}) => {
	const k = entre(t, a, a + 0.35) * (1 - entre(t, fin, fin + 0.3));
	if (k <= 0) return null;
	const x = x1 + (x2 - x1) * k, y = y1 + (y2 - y1) * k;
	const ang = Math.atan2(y2 - y1, x2 - x1);
	return (
		<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
			<line x1={x1} y1={y1} x2={x} y2={y} stroke="#e8463b" strokeWidth={9} strokeLinecap="round" />
			{k > 0.95 && <polygon points={`${x2},${y2} ${x2 - 34 * Math.cos(ang - 0.45)},${y2 - 34 * Math.sin(ang - 0.45)} ${x2 - 34 * Math.cos(ang + 0.45)},${y2 - 34 * Math.sin(ang + 0.45)}`} fill="#e8463b" />}
		</svg>
	);
};
/** une rature rouge en croix sur une zone (x, y, l, h) : un tampon qu'on dément */
export const RatureDossier: React.FC<{t: number; a: number; x: number; y: number; l: number; h: number; fin?: number}> = ({t, a, x, y, l, h, fin = 999}) => {
	if (t < a - 0.1) return null;
	const k1 = entre(t, a - 0.1, a + 0.2), k2 = entre(t, a + 0.1, a + 0.4);
	return (
		<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: 1 - entre(t, fin, fin + 0.3)}}>
			<line x1={x} y1={y} x2={x + l * k1} y2={y + h * k1} stroke={ROUGE_DOS} strokeWidth={14} strokeLinecap="round" />
			<line x1={x} y1={y + h} x2={x + l * k2} y2={y + h - h * k2} stroke={ROUGE_DOS} strokeWidth={14} strokeLinecap="round" />
		</svg>
	);
};
/** le titre permanent : « DOSSIER <numéro> » en rouge, puis le sujet sur papier ; toujours en haut */
export const TitreDossier: React.FC<{numero: string; titre: string; y?: number}> = ({numero, titre, y = 190}) => {
	const taille = Math.round(Math.max(38, Math.min(58, 812 / (8 + numero.length + titre.length) / 0.47 - 4)));   // 3.33 : aussi grand que la place le permet
	return (
	<AbsoluteFill style={{alignItems: 'center', paddingTop: y}}>
		<div style={{display: 'flex', alignItems: 'stretch', boxShadow: '0 10px 26px rgba(0,0,0,.55)'}}>
			<div style={{background: ROUGE_DOS, color: CREME_DOS, fontFamily: SERRE_DOS, fontWeight: 700, fontSize: taille, padding: '10px 20px 12px', letterSpacing: 2, whiteSpace: 'nowrap'}}>DOSSIER {numero}</div>
			<div style={{background: PAPIER_DOS, color: ENCRE_DOS, fontFamily: SERRE_DOS, fontWeight: 700, fontSize: taille, padding: '10px 24px 12px', letterSpacing: 2}}>{titre}</div>
		</div>
	</AbsoluteFill>
	);
};
