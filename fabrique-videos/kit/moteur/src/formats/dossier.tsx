// Le style « Le dossier de ton département » (dossier), depuis 3.08 : un dossier d'enquête posé sur un bureau sombre.
// La carte des départements (le département de l'histoire en rouge, qui bat doucement), de vraies gravures ou photos
// anciennes du domaine public passées en sépia et punaisées, des notes en machine à écrire (lettre par lettre),
// des tampons, des flèches rouges, et le titre « DOSSIER <numéro> » toujours en haut.
// La carte : moteur/public/cartes/departements.geojson (IGN Admin Express, Licence Ouverte), propriétés {code, nom}. Les polices (machine à écrire, titres serrés) sont dans public/polices.
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Img, continueRender, delayRender, staticFile} from 'remotion';
import {geoMercator, geoPath} from 'd3-geo';
import {entre, media, ressort} from './base';
import {Particules} from '../vie';
import {hasard as alea} from '../decors';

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

/** le bureau de l'enquêteur (3.34 : un vrai bureau) : le bois, la lampe qui se balance un peu, la poussière dans son faisceau, et sous les
 *  sous-titres la chemise cartonnée, ses feuilles, la loupe et le crayon. Rien n'y est écrit : ce n'est pas une pièce du dossier. */
export const BureauDossier: React.FC<{t: number}> = ({t}) => {
	const lampe = 6 * Math.sin(t * 0.42), feu = 0.94 + 0.04 * Math.sin(t * 7.3) * Math.sin(t * 2.1), px = 9 * Math.sin(t * 0.3), py = 6 * Math.cos(t * 0.24);
	return (
		<AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 42%, #3f2c1e 0%, #20160e 62%, #0d0906 100%)', overflow: 'hidden'}}>
			<svg width={1080} height={1920} viewBox="0 0 1080 1920" data-decor="bureau" style={{position: 'absolute', left: 0, top: 0}}>
				<defs>
					<radialGradient id="lampeDos"><stop offset="0" stopColor="#ffd89a" stopOpacity={0.34 * feu} /><stop offset="0.55" stopColor="#e09a4a" stopOpacity={0.1 * feu} /><stop offset="1" stopColor="#e09a4a" stopOpacity={0} /></radialGradient>
					<linearGradient id="chemiseDos" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c9a26a" /><stop offset="1" stopColor="#8a6638" /></linearGradient>
				</defs>
				{/* le fil du bois */}
				<g stroke="#000" fill="none">{Array.from({length: 13}, (_, n) => <path key={n} d={`M -20 ${90 + n * 150} C 260 ${70 + n * 150 + 26 * alea(n)}, 700 ${120 + n * 150 - 30 * alea(n + 7)}, 1100 ${88 + n * 150}`} strokeOpacity={0.16 + 0.12 * alea(n + 3)} strokeWidth={n % 3 ? 2.5 : 6} />)}</g>
				<circle cx={640 + lampe * 12} cy={640} r={980} fill="url(#lampeDos)" />
				{/* le bas du bureau, sous les sous-titres : des feuilles, la chemise, la loupe, le crayon */}
				<g transform={`translate(${px.toFixed(1)} ${py.toFixed(1)})`}>
					<g transform="rotate(7 300 1760)"><rect x={70} y={1610} width={640} height={420} fill="#b9a987" /><g fill="#6d5d45" opacity={0.45}>{Array.from({length: 7}, (_, n) => <rect key={n} x={120} y={1655 + n * 36} width={330 + 190 * alea(n + 20)} height={9} />)}</g></g>
					<g transform="rotate(-4 560 1800)" style={{filter: 'drop-shadow(0 -10px 22px rgba(0,0,0,.45))'}}><path d="M 150 1706 L 430 1706 L 470 1662 L 700 1662 L 734 1706 L 1190 1706 L 1190 2060 L 150 2060 Z" fill="url(#chemiseDos)" /><path d="M 150 1722 L 1190 1722" stroke="#fff" strokeOpacity={0.14} strokeWidth={4} /></g>
					<g transform="rotate(-4 560 1800)" fill="none" stroke="#c9c4b4" strokeWidth={8} strokeLinecap="round"><path d="M 300 1690 l 0 86 q 0 24 -24 24 q -24 0 -24 -24 l 0 -104 q 0 -16 16 -16 q 16 0 16 16 l 0 92" /></g>
					<g transform={`translate(${(900 + 5 * Math.sin(t * 0.5)).toFixed(1)} 1752) rotate(38)`} style={{filter: 'drop-shadow(0 14px 16px rgba(0,0,0,.5))'}}><rect x={-15} y={92} width={30} height={190} rx={14} fill="#2b1c10" /><circle r={92} fill="rgba(255,244,214,.13)" stroke="#a98a4f" strokeWidth={17} /><path d="M -52 -34 A 62 62 0 0 1 6 -62" stroke="#fff" strokeOpacity={0.5} strokeWidth={9} fill="none" strokeLinecap="round" /></g>
					<g transform="translate(470 1880) rotate(-14)"><rect x={-250} y={-12} width={430} height={24} fill="#a8321f" /><path d="M 180 -12 L 232 0 L 180 12 Z" fill="#e2c391" /><path d="M 214 -4 L 232 0 L 214 4 Z" fill="#222" /></g>
				</g>
			</svg>
			<Particules type="poussiere" t={t} nombre={26} couleur="#ffe2ad" force={0.55} />
			<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: 0.16}}>
				<filter id="grainDos"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={Math.floor(t * 12)} /><feColorMatrix values="0 0 0 0 0.9  0 0 0 0 0.8  0 0 0 0 0.6  0 0 0 0.6 0" /></filter>
				<rect width={1080} height={1920} filter="url(#grainDos)" />
			</svg>
			<AbsoluteFill style={{background: 'radial-gradient(ellipse at 52% 40%, transparent 46%, rgba(0,0,0,.55) 100%)'}} />
		</AbsoluteFill>
	);
};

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
		<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, maskImage: 'linear-gradient(#000 77%, transparent 84%)', WebkitMaskImage: 'linear-gradient(#000 77%, transparent 84%)'}}>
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
	const tape = n < texte.length, frappe = tape ? ((t - a) * 38) % 1 : 1;
	return (
		<div style={{position: 'absolute', left: centre ? 540 - (largeur || 900) / 2 : x, top: y, width: largeur, opacity: o, fontFamily: MACHINE_DOS, fontSize: taille, lineHeight: 1.2, color: couleur,
			background: fond ? PAPIER_DOS : 'none', padding: fond ? '14px 22px 16px' : 0, boxShadow: fond ? '0 10px 24px rgba(0,0,0,.5)' : 'none', textAlign: centre ? 'center' : 'left', whiteSpace: 'pre-wrap', transform: `translateY(${(2.5 * (1 - frappe)).toFixed(1)}px)`}}>
			{texte.slice(0, n)}{tape && <span style={{display: 'inline-block', width: taille * 0.09, height: taille * 0.8, marginRight: -taille * 0.09, verticalAlign: '-8%', background: couleur}} />}
		</div>
	);
};
/** un tampon encré à double bord (« AFFAIRE CLASSÉE », « NON RÉSOLU ») */
export const TamponDossier: React.FC<{t: number; a: number; texte: string; x?: number; y: number; couleur?: string; taille?: number; angle?: number; fin?: number}> = ({t, a, texte, x = 540, y, couleur = ROUGE_DOS, taille = 84, angle = -10, fin = 999}) => {
	const k = entre(t, a, a + 0.14);
	const o = Math.min(k, 1 - entre(t, fin, fin + 0.3)) * 0.92;
	if (o <= 0.001) return null;
	return (
		<div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) rotate(${(angle + 5 * (1 - k)).toFixed(2)}deg) scale(${(t < a + 0.14 ? 2.5 - 1.57 * k : 0.93 + 0.07 * entre(t, a + 0.14, a + 0.26)).toFixed(4)})`, opacity: o, border: `10px double ${couleur}`, color: couleur,
			fontFamily: SERRE_DOS, fontWeight: 700, fontSize: taille, lineHeight: 1, padding: '10px 26px 14px', letterSpacing: 4, whiteSpace: 'nowrap', background: 'rgba(239,227,200,.94)', boxShadow: '0 8px 20px rgba(0,0,0,.45)'}}>{texte}
			{t > a + 0.12 && Array.from({length: 9}, (_, n) => { const c = n * 0.7 + alea(n) * 0.5, e = entre(t, a + 0.12, a + 0.34); return <i key={n} style={{position: 'absolute', left: `${(50 + Math.cos(c) * (44 + 16 * e)).toFixed(1)}%`, top: `${(50 + Math.sin(c) * (60 + 34 * e)).toFixed(1)}%`, width: 5 + 11 * alea(n + 4), height: 5 + 11 * alea(n + 4), borderRadius: 20, background: couleur, opacity: 0.8}} />; })}
		</div>
	);
};
/** une gravure ou une photo ancienne (medias/gravures/<image>.jpg) punaisée : bord de papier, deux rubans, légende ; `x` = son milieu,
 *  `l` = sa largeur (petite, elle se pose à côté du lieu, sur la carte de l'ouverture), `h` = sa hauteur au plus : une image tout
 *  en hauteur ne descend jamais sur les sous-titres (entière sur du papier ; petite, on n'en voit que le haut) */
export const GravureDossier: React.FC<{t: number; a: number; b: number; image: string; x?: number; y?: number; l?: number; h?: number; angle?: number; legende?: string}> = ({t, a, b, image, x = 540, y = 470, l = 920, h = l < 600 ? l * 0.72 : 1290 - y, angle = -2.5, legende}) => {
	const k = ressort(t, a, 140, 15);
	const o = 1 - entre(t, b, b + 0.35);
	if (k <= 0.001 || o <= 0) return null;
	// 3.34 : la photo tombe sur le bureau (elle vient de plus haut, son ombre se resserre), le bureau en tremble, puis on s'approche dedans ; à la fin, on la retire d'un geste
	const u = Math.max(0, t - a), tombe = Math.min(1, k), z = (1 + 0.035 * entre(t, a, b)) * (1 + 0.3 * (1 - tombe)), choc = u > 0.16 && u < 0.6 ? Math.sin(u * 60) * 5 * Math.exp(-(u - 0.16) * 9) : 0, dedans = 1 + 0.11 * (1 - Math.exp(-u * 0.32)), lx = 50 + 62 * Math.sin(u * 0.8 - 0.9);
	return (
		<div style={{position: 'absolute', left: x - l / 2, top: y - 20, width: l, boxSizing: 'border-box', transform: `translate(${(choc - 260 * (1 - o) ** 2).toFixed(1)}px, ${((1 - k) * -90).toFixed(1)}px) rotate(${(angle + 7 * (1 - tombe) - 6 * (1 - o) + 0.35 * Math.sin(u * 0.7)).toFixed(3)}deg) scale(${z.toFixed(4)})`, opacity: o * Math.min(1, k * 1.5),
			background: PAPIER_DOS, padding: 18, boxShadow: `0 ${(24 + 60 * (1 - tombe)).toFixed(0)}px ${(50 + 60 * (1 - tombe)).toFixed(0)}px rgba(0,0,0,.6)`}}>
			<div style={{position: 'relative', overflow: 'hidden'}}>
				<Img src={media(`medias/gravures/${image}.jpg`)} style={{width: '100%', maxHeight: h, objectFit: l < 600 ? 'cover' : 'contain', objectPosition: 'top', display: 'block', transform: `scale(${dedans.toFixed(4)})`, transformOrigin: '50% 38%'}} />
				<div style={{position: 'absolute', inset: 0, background: `radial-gradient(circle ${Math.round(l * 0.5)}px at ${lx.toFixed(1)}% 34%, rgba(255,226,160,.3), transparent 72%)`, mixBlendMode: 'soft-light'}} />
			</div>
			<div style={{position: 'absolute', left: l * 0.065, top: -22, width: Math.min(170, l * 0.3), height: 46, background: 'rgba(222,205,160,.82)', transform: 'rotate(-6deg)'}} />
			<div style={{position: 'absolute', right: l * 0.065, top: -20, width: Math.min(170, l * 0.3), height: 46, background: 'rgba(222,205,160,.82)', transform: 'rotate(5deg)'}} />
			{legende && <div style={{fontFamily: MACHINE_DOS, fontSize: l < 600 ? 30 : 38, lineHeight: 1.15, color: ENCRE_DOS, marginTop: 12, textAlign: 'center'}}>{legende}</div>}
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
