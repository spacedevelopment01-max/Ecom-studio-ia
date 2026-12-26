// Les cartes satellite des styles « De chaque pays » (chaquepays) et « Et si c'était chez toi ? » (cheztoi), depuis 3.08.
// La terre vue d'en haut (tuiles Sentinel-2 sans nuages d'EOX, CC BY 4.0, ou photos aériennes de l'IGN, Licence Ouverte),
// assemblées par outils/carte.py en couches (medias/carte/<nom>.jpg + couches.json), une caméra qui vole d'un lieu à
// l'autre, des épingles, des étiquettes, des tampons, des autocollants détourés et un titre permanent en haut.
// Coordonnées : Mercator normalisé (x de 0 à 1 de -180° à +180°, y de 0 à 1 du nord au sud). Caméra {x, y, z} :
// z = pixels par unité normalisée (environ 1 500 000 pour une ville, 15 000 pour un pays, 2 300 pour le monde).
import React from 'react';
import {AbsoluteFill, Easing, Img, useCurrentFrame} from 'remotion';
import {entre, FPS, media, ressort} from './base';
import {BRICOLAGE, usePolicesA} from './trait';
import {Reflet, roulement, secousse} from '../vie';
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

/** le mouvement de la caméra à t : k de 0 (posée) à 1 (au milieu d'un vol), et sa direction (-1 à 1) */
export const elanSat = (cles: CleSat[], t: number) => {
	for (let i = 0; i < cles.length - 1; i++) {
		const a = cles[i], b = cles[i + 1];
		if (!b.vol || t <= a.t || t >= b.t) continue;
		const s = doux(entre(t, a.t, b.t)), d = Math.hypot(b.c.x - a.c.x, b.c.y - a.c.y) || 1;
		return {k: Math.sin(Math.PI * s), dx: (b.c.x - a.c.x) / d, dy: (b.c.y - a.c.y) / d, s};
	}
	return {k: 0, dx: 0, dy: 0, s: 0};
};
/** la carte et ce qui est posé dessus s'inclinent pendant un vol, comme vus d'un avion, puis reviennent à plat ; k = elanSat(…).k */
export const PenteSat: React.FC<{k: number; dx?: number; cy?: number; children: React.ReactNode}> = ({k, dx = 0, cy = 1000, children}) => (
	<AbsoluteFill style={k > 0.002 ? {transform: `perspective(1500px) rotateX(${(21 * k).toFixed(3)}deg) rotateZ(${(-4 * dx * k).toFixed(3)}deg) scale(${(1 + 0.4 * k).toFixed(4)})`, transformOrigin: `540px ${cy}px`} : undefined}>{children}</AbsoluteFill>
);
/** la lumière d'un vol : le ciel s'éclaire à l'horizon, en haut de l'image */
export const HorizonSat: React.FC<{k: number}> = ({k}) => (k <= 0.01 ? null : <AbsoluteFill style={{opacity: k, background: 'linear-gradient(180deg, rgba(196,228,255,.62) 0%, rgba(150,204,255,.3) 16%, rgba(120,180,240,0) 42%), radial-gradient(120% 40% at 50% 100%, rgba(2,10,24,.5), rgba(2,10,24,0))'}} />);

export const ROUGE_SAT = '#e3262f', JAUNE_SAT = '#ffd23f', NOIR_SAT = '#141414';
/** une épingle ronde sur la carte ; k = son apparition (0 à 1) : elle tombe du ciel, rebondit, puis une onde part de son pied */
export const EpingleSat: React.FC<{x: number; y: number; k: number; couleur?: string}> = ({x, y, k, couleur = '#fff'}) => {
	const t = useCurrentFrame() / FPS, u = ((t * 0.62 + x * 0.0013) % 1 + 1) % 1, p = Math.max(0, Math.min(1, k));
	if (p <= 0.001) return null;
	return (
		<div style={{position: 'absolute', left: x, top: y}}>
			{p > 0.95 && <div style={{position: 'absolute', left: -46, top: -46, width: 92, height: 92, borderRadius: 99, border: `6px solid ${couleur}`, transform: `scale(${(0.35 + 0.95 * u).toFixed(3)})`, opacity: 0.85 * (1 - u) * (1 - u)}} />}
			<div style={{position: 'absolute', left: -20, top: -9, width: 40, height: 22, borderRadius: 99, background: 'rgba(0,0,0,.5)', transform: `translate(${(10 * (1 - p)).toFixed(1)}px, ${(6 + 14 * (1 - p)).toFixed(1)}px) scale(${(0.4 + 0.6 * p).toFixed(3)})`}} />
			<div style={{position: 'absolute', left: -17, top: -17, width: 34, height: 34, borderRadius: 20, background: `radial-gradient(circle at 34% 30%, #fff 0 12%, ${couleur} 46%)`, border: `7px solid ${NOIR_SAT}`, transform: `translateY(${(-150 * (1 - p)).toFixed(1)}px) scale(${Math.min(k, 1.35).toFixed(3)})`, boxShadow: '0 4px 12px rgba(0,0,0,.5)'}} />
		</div>
	);
};
/** une étiquette posée sur la carte (nom d'un lieu, une distance) ; k = son apparition (0 à 1) */
export const PastilleSat: React.FC<{x: number; y: number; k: number; texte: string; fond?: string; couleur?: string; taille?: number}> = ({x, y, k, texte, fond = '#fff', couleur = NOIR_SAT, taille = 56}) => (k <= 0.001 ? null : (
	<div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${k.toFixed(3)}) rotate(${(-9 * (1 - k)).toFixed(2)}deg)`, background: fond, color: couleur, fontFamily: BRICOLAGE, fontWeight: 800,
		fontSize: taille, lineHeight: 1, padding: '12px 24px 14px', borderRadius: 18, whiteSpace: 'nowrap', boxShadow: '0 5px 0 rgba(0,0,0,.28), 0 14px 26px rgba(0,0,0,.42)', letterSpacing: 1}}>{texte}</div>
));
/** un tampon qui s'écrase sur l'image (« ÉVACUÉ », « INTERDIT D'Y VIVRE ») : le choc, la poussière, l'encre qui prend */
export const TamponSat: React.FC<{x: number; y: number; t: number; a: number; texte: string; couleur?: string; taille?: number; fin?: number}> = ({x, y, t, a, texte, couleur = ROUGE_SAT, taille = 70, fin = 999}) => {
	const k = entre(t, a, a + 0.13), dt = t - a - 0.13, u = Math.max(0, Math.min(1, dt / 0.5)), l = texte.length * taille * 0.36 + 60;
	const o = Math.min(k, 1 - entre(t, fin, fin + 0.3));
	if (o <= 0.001) return null;
	return (
		<div style={{position: 'absolute', left: x, top: y, opacity: o}}>
			{dt >= 0 && u < 1 && [...Array(18)].map((_, i) => { const an = (i / 18) * Math.PI * 2, d = 0.72 + 0.62 * (1 - Math.pow(1 - u, 3)) * (0.6 + 0.4 * ((i * 7) % 5) / 4), s = (10 + ((i * 5) % 4) * 5) * (1 - u); return <div key={i} style={{position: 'absolute', left: Math.cos(an) * l * d - s / 2, top: Math.sin(an) * (taille + 26) * d * 1.25 - s / 2, width: s, height: s, borderRadius: 99, background: i % 3 ? '#fff' : couleur, opacity: 0.9 * (1 - u)}} />; })}
			<div style={{position: 'absolute', transform: `translate(-50%, -50%) ${secousse(dt, 0.8)} rotate(-9deg) scale(${(dt < 0 ? 2.7 - 1.76 * k * k : 1 - 0.06 * Math.exp(-dt / 0.06) * Math.cos(dt * 50)).toFixed(3)})`, border: `9px solid ${couleur}`, color: couleur,
				background: 'rgba(255,255,255,.9)', fontFamily: BRICOLAGE, fontWeight: 800, fontSize: taille, lineHeight: 1, padding: '8px 22px 12px', borderRadius: 14, whiteSpace: 'nowrap', letterSpacing: 3, boxShadow: `inset 0 0 0 4px rgba(255,255,255,.9), inset 0 0 0 6px ${couleur}, 0 ${dt < 0 ? 40 : 10}px ${dt < 0 ? 50 : 22}px rgba(0,0,0,.4)`}}>{texte}</div>
		</div>
	);
};
/** un grand nombre au début d'une ligne (« 49 000 HABITANTS ») monte jusqu'à sa valeur ; une année ne compte pas */
const enMarche = (l: string, dt: number) => {
	const m = l.match(/^(\d{1,3}(?:[\s\u00a0\u202f]\d{3})+)(.*)$/);
	if (!m) return l;
	const vers = Number(m[1].replace(/\D/g, '')), n = Math.round(roulement(dt - 0.1, vers, 0.95));
	return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + m[2];
};
/** un grand bandeau de texte, de a à b (le chiffre ou la phrase qu'il faut lire), sous le titre permanent (il en cachait le bas jusqu'à 3.32) ;
 *  les mots tombent un par un, et un grand nombre se compte sous les yeux */
export const BandeauSat: React.FC<{t: number; a: number; b: number; lignes: string[]; y?: number; fond?: string; couleur?: string; taille?: number}> = ({t, a, b, lignes, y = 306, fond = JAUNE_SAT, couleur = NOIR_SAT, taille = 84}) => {
	const sortie = entre(t, b, b + 0.25), k = ressort(t, a, 210, 14) * (1 - sortie), dt = t - a;
	if (k <= 0.001) return null;
	let n = 0;
	return (
		<AbsoluteFill style={{alignItems: 'center', paddingTop: y}}>
			<div style={{position: 'relative', overflow: 'hidden', transform: `translateY(${(-90 * sortie).toFixed(1)}px) scale(${k.toFixed(3)}) rotate(${(-1.5 - 5 * (1 - Math.min(1, k)) + 0.4 * Math.sin(t * 1.5)).toFixed(2)}deg)`, background: fond, color: couleur, border: `7px solid ${NOIR_SAT}`, borderRadius: 24, padding: '16px 36px 20px', textAlign: 'center',
				fontFamily: BRICOLAGE, fontWeight: 800, fontSize: taille, lineHeight: 1.05, boxShadow: '0 14px 34px rgba(0,0,0,.45)', maxWidth: 980}}>
				{lignes.map((l, i) => <div key={i} style={{whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'}}>{enMarche(l, dt).split(' ').map((m, j) => { const p = ressort(dt, 0.05 + 0.07 * n++, 260, 15); return <React.Fragment key={j}>{j ? ' ' : ''}<span style={{display: 'inline-block', transform: `translateY(${(-46 * (1 - p)).toFixed(1)}px) rotate(${(7 * (1 - p)).toFixed(2)}deg) scale(${(0.7 + 0.3 * p).toFixed(3)})`, opacity: Math.min(1, p * 3)}}>{m}</span></React.Fragment>; })}</div>)}
				<Reflet t={dt - 0.35} duree={0.75} />
			</div>
		</AbsoluteFill>
	);
};
/** un autocollant détouré (vrai logo, monument, animal : medias/logos/<image>.png, fait par outils/autocollant.py), qui
 *  surgit avec un petit rebond, avec son nom dessous, puis flotte. Jamais une photo carrée, jamais une photo de produit. */
export const AutocollantSat: React.FC<{t: number; a: number; b?: number; image: string; titre?: string; x?: number; y?: number; l?: number; angle?: number}> = ({t, a, b = 999, image, titre, x = 540, y = 760, l = 620, angle = -3}) => {
	const dt = t - a, k = ressort(t, a, 170, 11.5) * (1 - entre(t, b, b + 0.3)), kT = ressort(t, a + 0.22, 220, 13);
	if (k <= 0.001) return null;
	const avance = 1 + 0.045 * Math.min(1, dt / 6), balance = 7 * Math.exp(-dt / 0.35) * Math.sin(dt * 15) + 0.9 * Math.sin(dt * 1.1);
	return (
		<div style={{position: 'absolute', left: x - l / 2, top: y - l * 0.42, width: l, height: l * 0.84, transform: `translateY(${(7 * Math.sin(dt * 1.6)).toFixed(2)}px) scale(${(k * avance).toFixed(4)}) rotate(${(angle + balance).toFixed(3)}deg)`, display: 'flex', alignItems: 'center', justifyContent: 'center', willChange: 'transform'}}>
			<Img src={media(`medias/logos/${image}.png`)} style={{maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', filter: 'drop-shadow(0 12px 20px rgba(0,0,0,.45))'}} />
			{titre && <div style={{position: 'absolute', left: '50%', bottom: -34, transform: `translateX(-50%) rotate(${(2 + 14 * (1 - kT)).toFixed(2)}deg) scale(${kT.toFixed(3)})`, background: NOIR_SAT, color: '#fff', fontFamily: BRICOLAGE, fontWeight: 800,
				fontSize: 52, padding: '10px 26px 14px', borderRadius: 16, whiteSpace: 'nowrap', boxShadow: '0 10px 24px rgba(0,0,0,.4)'}}>{titre}</div>}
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
			<div style={{position: 'relative', overflow: 'hidden', transform: `translateY(${(-60 * (1 - o)).toFixed(1)}px) rotate(${(angle + 0.45 * Math.sin(t * 1.25)).toFixed(3)}deg)`, background: fond, border: `7px solid ${bord}`, borderRadius: 40, padding: '10px 34px 14px', boxShadow: '0 10px 26px rgba(0,0,0,.4)', textAlign: 'center', maxWidth: 1000}}>
				{lignes.map((l, i) => {
					const morceaux = (Array.isArray(l[0]) ? l : [l]) as [string, string][];
					return <div key={i} style={{fontFamily: BRICOLAGE, fontWeight: 800, fontSize: taille, lineHeight: 1.02}}>{morceaux.map(([texte, couleur], j) => <span key={j} style={{color: couleur}}>{j ? ' ' : ''}{texte}</span>)}</div>;
				})}
				<Reflet t={((t - 0.5) % 4.6 + 4.6) % 4.6} duree={0.9} force={0.3} />
			</div>
		</AbsoluteFill>
	);
};
/** un cercle de `km` kilomètres autour d'un lieu (ou de `centre`, un point normalisé, pendant qu'il suit la caméra), à la vraie échelle :
 *  tracé à la main (k de 0 à 1), avec un remplissage léger ; dès qu'il est fermé, un radar tourne dedans, une onde en part et le
 *  dehors s'assombrit (`dehors`, 0 à 1 ; `radar={false}` pour l'enlever) */
export const CercleSat: React.FC<{cam: CamSat; lon?: number; lat?: number; centre?: {x: number; y: number}; km: number; k: number; cy?: number; couleur?: string; plein?: number; tirets?: boolean; radar?: boolean; dehors?: number}> = ({cam, lon = 0, lat = 0, centre, km, k, cy = 1000, couleur = ROUGE_SAT, plein = 0.28, tirets, radar = true, dehors = 0.3}) => {
	const t = useCurrentFrame() / FPS;
	if (k <= 0) return null;
	const P = centre || {x: mxSat(lon), y: mySat(lat)}, [cx, cyy] = ecranSat(cam, P.x, P.y, cy);
	const r = kmSat(km, P.y) * cam.z, ferme = Math.max(0, Math.min(1, (k - 0.85) / 0.15)), u = (t * 0.55) % 1, petit = Math.min(1, 900 / Math.max(1, r));
	return (
		<AbsoluteFill>
			{radar && !tirets && ferme > 0 && r < 2600 && <div style={{position: 'absolute', left: cx - r, top: cyy - r, width: 2 * r, height: 2 * r, borderRadius: '50%', opacity: 0.55 * ferme * petit, background: `conic-gradient(from ${(t * 75 % 360).toFixed(1)}deg, rgba(255,255,255,0) 0deg, rgba(255,255,255,0) 268deg, rgba(255,255,255,.1) 300deg, rgba(255,255,255,.62) 359deg, rgba(255,255,255,0) 360deg)`}} />}
			<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
				{dehors > 0 && !tirets && <path fillRule="evenodd" d={`M-10,-10H1090V1930H-10Z M${cx - r},${cyy}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0Z`} fill="#050d14" fillOpacity={dehors * ferme} />}
				<circle cx={cx} cy={cyy} r={r} fill={couleur} fillOpacity={(plein + 0.05 * Math.sin(t * 3.4)) * k * petit} />
				{radar && !tirets && ferme > 0 && <circle cx={cx} cy={cyy} r={r * (1 + 0.16 * u)} fill="none" stroke={couleur} strokeWidth={9 * (1 - u)} strokeOpacity={0.9 * (1 - u) * ferme} />}
				<circle cx={cx} cy={cyy} r={r} fill="none" stroke={couleur} strokeWidth={11} strokeDasharray={tirets ? '34 22' : `${2 * Math.PI * r * k} 99999`} strokeDashoffset={tirets ? -t * 60 : 0} transform={`rotate(-90 ${cx} ${cyy})`} />
				<circle cx={cx} cy={cyy} r={r} fill="none" stroke="#fff" strokeWidth={3} strokeOpacity={0.85 * k} />
				{!tirets && <circle cx={cx} cy={cyy} r={Math.max(1, r - 20)} fill="none" stroke="#fff" strokeWidth={14} strokeOpacity={0.5 * ferme} pathLength={72} strokeDasharray="0.1 0.9" />}
			</svg>
		</AbsoluteFill>
	);
};
