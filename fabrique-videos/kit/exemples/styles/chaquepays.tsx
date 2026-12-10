// Exemple complet du style « De chaque pays » (chaquepays) : « Les bonbons et gâteaux de chaque pays », la vidéo de
// démonstration de Clap. Pas de présentation : la vidéo s'ouvre directement sur la France déjà colorée, et le titre permanent
// est en haut dès la première image. La Terre vue du ciel vient d'outils/carte.py (EOX Sentinel-2 sans nuages, CC BY 4.0),
// les contours des pays de world-atlas, les vrais logos détourés d'outils/autocollant.py (medias/logos/<nom>.png), chacun
// relié à son pays par un trait. Les temps (T) et les couches (COUCHES) sont écrits par un petit script (caler.py).
// Ne recopie jamais ce sujet (recettes/sujets-pris.json) : c'est la manière qui sert d'exemple.
// Attention : cette démo date d'avant la règle « 2, 3 choses ou plus par pays » ; plusieurs pays n'y en citent qu'une.
// Une nouvelle vidéo en cite toujours 2 ou plus par pays (recettes/styles/chaquepays.md).
import React from 'react';
import {AbsoluteFill, Img, Easing, interpolate} from 'remotion';
import {geoMercator, geoPath} from 'd3-geo';
import {feature} from 'topojson-client';
import monde from 'world-atlas/countries-50m.json';
import {media, useT, ressort, entre, LILITA} from '../formats/base';
import {mxSat, mySat, CamSat, TitreSujetSat, usePolicesSat} from '../formats/satellite';
const COUCHES = {"monde": {"x0": 0.0, "y0": 0.0, "x1": 1.0, "y1": 1.0, "l": 4096, "h": 4096}, "europe": {"x0": 0.4609375, "y0": 0.28125, "x1": 0.5625, "y1": 0.40625, "l": 3328, "h": 4096}, "nord": {"x0": 0.5, "y0": 0.203125, "x1": 0.59375, "y1": 0.328125, "l": 1536, "h": 2048}, "turquie": {"x0": 0.5625, "y0": 0.359375, "x1": 0.640625, "y1": 0.40625, "l": 1280, "h": 768}, "usa": {"x0": 0.140625, "y0": 0.328125, "x1": 0.328125, "y1": 0.4375, "l": 3072, "h": 1792}, "japon": {"x0": 0.8359375, "y0": 0.3515625, "x1": 0.9140625, "y1": 0.421875, "l": 2560, "h": 2304}, "canada": {"x0": 0.09375, "y0": 0.1875, "x1": 0.375, "y1": 0.40625, "l": 2304, "h": 1792}, "mexique": {"x0": 0.171875, "y0": 0.390625, "x1": 0.265625, "y1": 0.46875, "l": 1536, "h": 1280}, "bresil": {"x0": 0.28125, "y0": 0.46875, "x1": 0.4375, "y1": 0.625, "l": 1280, "h": 1280}, "australie": {"x0": 0.796875, "y0": 0.515625, "x1": 0.9375, "y1": 0.65625, "l": 2304, "h": 2304}};

const PAYS_GEO: any[] = (feature(monde as any, (monde as any).objects.countries) as any).features;

// moments (en secondes) : remplis d'après phrases.txt
const T = {"france": 0.56, "carambar": 1.51, "malabar": 2.35, "belgique": 3.25, "cotedor": 4.38, "paysbas": 5.04, "drop": 6.56, "allemagne": 7.42, "haribo": 8.85, "ritter": 9.96, "suisse": 11.22, "toblerone": 11.95, "italie": 13.96, "kinder": 15.62, "rocher": 16.31, "tictac": 17.4, "ru": 18.34, "cadbury": 19.29, "smarties": 20.33, "kitkat": 21.2, "suede": 22.22, "daim": 22.96, "finlande": 23.84, "salmiakki": 24.56, "turquie": 26.58, "ulker": 28.02, "canada": 30.42, "coffeecrisp": 31.43, "usa": 32.73, "mms": 33.56, "reeses": 34.38, "mexique": 35.04, "piment": 36.16, "bresil": 37.78, "lacta": 39.18, "japon": 39.98, "pocky": 41.18, "matcha": 42.8, "coree": 43.6, "pepero": 45.36, "australie": 46.56, "timtam": 47.56, "espagne": 49.13, "chupa": 50.0, "question": 56.45, "fin": 56.65, "fin_video": 59.47};

type Bonbon = {nom: string; image: string; t: number};
type Etape = {geo: string; lon: number; lat: number; z: number; couleur: string; t: number; bonbons: Bonbon[]};
const B = (nom: string, image: string, cle: string): Bonbon => ({nom, image, t: (T as any)[cle]});
const ETAPES: Etape[] = [
	{geo: 'France', lon: 2.4, lat: 46.6, z: 19000, couleur: '#4d7cff', t: T.france, bonbons: [B('CARAMBAR', 'carambar', 'carambar'), B('MALABAR', 'malabar', 'malabar')]},
	{geo: 'Belgium', lon: 4.6, lat: 50.6, z: 30000, couleur: '#9b5cff', t: T.belgique, bonbons: [B("CÔTE D'OR", 'cotedor', 'cotedor')]},
	{geo: 'Netherlands', lon: 5.5, lat: 52.2, z: 28000, couleur: '#ff9a3c', t: T.paysbas, bonbons: [B('RÉGLISSE NOIRE', 'drop', 'drop')]},
	{geo: 'Germany', lon: 10.4, lat: 51.0, z: 15000, couleur: '#ffc93a', t: T.allemagne, bonbons: [B('HARIBO', 'haribo', 'haribo'), B('RITTER SPORT', 'ritter', 'ritter')]},
	{geo: 'Switzerland', lon: 8.2, lat: 46.8, z: 30000, couleur: '#ff5b5b', t: T.suisse, bonbons: [B('TOBLERONE', 'toblerone', 'toblerone')]},
	{geo: 'Italy', lon: 12.6, lat: 42.6, z: 12500, couleur: '#2fcf8a', t: T.italie, bonbons: [B('KINDER', 'kinder', 'kinder'), B('FERRERO ROCHER', 'rocher', 'rocher'), B('TIC TAC', 'tictac', 'tictac')]},
	{geo: 'United Kingdom', lon: -2.2, lat: 53.6, z: 12500, couleur: '#ff6f9e', t: T.ru, bonbons: [B('CADBURY', 'cadbury', 'cadbury'), B('SMARTIES', 'smarties', 'smarties'), B('KIT KAT', 'kitkat', 'kitkat')]},
	{geo: 'Sweden', lon: 16, lat: 61.5, z: 8300, couleur: '#4d7cff', t: T.suede, bonbons: [B('DAIM', 'daim', 'daim')]},
	{geo: 'Finland', lon: 26, lat: 64.5, z: 9500, couleur: '#ff6f9e', t: T.finlande, bonbons: [B('RÉGLISSE SALÉE', 'salmiakki', 'salmiakki')]},
	{geo: 'Turkey', lon: 35, lat: 39, z: 12500, couleur: '#ff5b5b', t: T.turquie, bonbons: [B('ÜLKER', 'ulker', 'ulker')]},
	{geo: 'Canada', lon: -96, lat: 54, z: 3600, couleur: '#ffc93a', t: T.canada, bonbons: [B('COFFEE CRISP', 'coffeecrisp', 'coffeecrisp')]},
	{geo: 'United States of America', lon: -97, lat: 39, z: 3400, couleur: '#9b5cff', t: T.usa, bonbons: [B("M&M'S", 'mms', 'mms'), B("REESE'S", 'reeses', 'reeses')]},
	{geo: 'Mexico', lon: -102, lat: 23.5, z: 7800, couleur: '#2fcf8a', t: T.mexique, bonbons: [B('BONBONS AU PIMENT', 'piment', 'piment')]},
	{geo: 'Brazil', lon: -53, lat: -12, z: 6200, couleur: '#ffc93a', t: T.bresil, bonbons: [B('LACTA', 'lacta', 'lacta')]},
	{geo: 'Japan', lon: 137.5, lat: 36.8, z: 9000, couleur: '#ff6f9e', t: T.japon, bonbons: [B('POCKY', 'pocky', 'pocky'), B('KIT KAT AU THÉ VERT', 'matcha', 'matcha')]},
	{geo: 'South Korea', lon: 127.8, lat: 36.3, z: 26000, couleur: '#4d7cff', t: T.coree, bonbons: [B('PEPERO', 'lotte', 'pepero')]},
	{geo: 'Australia', lon: 134, lat: -25, z: 4000, couleur: '#9b5cff', t: T.australie, bonbons: [B('TIM TAM', 'arnotts', 'timtam')]},
	{geo: 'Spain', lon: -3.7, lat: 40.2, z: 14000, couleur: '#ff9a3c', t: T.espagne, bonbons: [B('CHUPA CHUPS', 'chupa', 'chupa')]},
];

// position normalisée (0..1) sur la carte de Mercator
const mx = mxSat, my = mySat;

type Cam = CamSat;
// pas de présentation : la vidéo s'ouvre directement sur la France, déjà colorée
const DEPART: Cam = {x: mx(2.4), y: my(46.6) + 0.0001, z: 15000};
const FIN: Cam = {x: mx(20), y: 0.5, z: 2250};
const ease = Easing.inOut(Easing.cubic);
// Le plan de vol : la caméra part vers un pays quand le dernier logo du pays précédent a été vu au moins 1,1 s (jamais avant),
// et chaque logo surgit au mot qui le nomme, ou dès que la caméra est arrivée si la voix est allée plus vite qu'elle.
type Vol = {dep: number; arr: number; a: Cam; b: Cam};
const PLAN = (() => {
	const vols: Vol[] = [], montre: number[][] = [], sorties: number[] = [];
	let cam = DEPART, libre = 0;
	ETAPES.forEach((e, i) => {
		const b = {x: mx(e.lon), y: my(e.lat) + 0.0001, z: e.z};
		const d = Math.hypot(b.x - cam.x, b.y - cam.y);
		const voulu = d > 0.15 ? 1.9 : d > 0.03 ? 1.15 : 0.85;
		const dep = Math.max(e.t - voulu, libre);
		if (i > 0) sorties.push(dep - 0.05);
		const arr = dep + voulu;
		vols.push({dep, arr, a: cam, b});
		const m = e.bonbons.map((x) => Math.max(x.t, arr - 0.2));
		for (let j = 1; j < m.length; j++) m[j] = Math.max(m[j], m[j - 1] + 0.45);
		montre.push(m);
		libre = m[m.length - 1] + 1.1;
		cam = b;
	});
	const depF = Math.max(T.question - 0.1, libre);
	sorties.push(depF - 0.3);
	vols.push({dep: depF, arr: depF + 1.6, a: cam, b: FIN});
	return {vols, montre, sorties};
})();
// jamais au-delà du bord de la carte (ni bande vide en haut, ni en bas)
const camera = (t: number): Cam => {
	const c = cameraLibre(t);
	const z = Math.max(c.z, 2050);
	return {x: c.x, z, y: Math.min(Math.max(c.y, CY / z), 1 - (1920 - CY) / z)};
};
const cameraLibre = (t: number): Cam => {
	const V = PLAN.vols;
	if (t < V[0].dep) return {...DEPART, z: DEPART.z * (1 + 0.06 * entre(t, 0, V[0].dep))};
	let i = 0;
	while (i < V.length - 1 && t >= V[i + 1].dep) i++;
	const v = V[i];
	if (t >= v.arr) {
		// entre deux vols, la caméra avance doucement
		const suite = i < V.length - 1 ? V[i + 1].dep : v.arr + 4;
		return {...v.b, z: v.b.z * (1 + 0.06 * entre(t, v.arr, suite))};
	}
	const s = ease(entre(t, v.dep, v.arr));
	const za = v.a.z * 1.06;
	const d = Math.hypot(v.b.x - v.a.x, v.b.y - v.a.y);
	// loin : la caméra prend de la hauteur au milieu du vol (on voit l'océan passer)
	const plongee = d > 0.06 ? Math.log(Math.max(za, v.b.z) * d / 700) : 0;
	const lz = Math.log(za) + (Math.log(v.b.z) - Math.log(za)) * s - Math.max(0, plongee) * Math.sin(Math.PI * s);
	return {x: v.a.x + (v.b.x - v.a.x) * s, y: v.a.y + (v.b.y - v.a.y) * s, z: Math.exp(lz)};
};

const CY = 1060;
const ecran = (c: Cam, x: number, y: number) => [540 + (x - c.x) * c.z, CY + (y - c.y) * c.z];

// places des cartes au-dessus du pays (décalage en pixels, à l'échelle 1)
const PLACES: Record<number, [number, number][]> = {
	1: [[0, -540]],
	2: [[-215, -500], [215, -500]],
	3: [[-335, -430], [0, -620], [335, -430]],
};
// un logo par bonbon : l'autocollant détouré (logos/<image>.png) surgit au mot, relié au pays par un trait blanc
const Carte: React.FC<{e: Etape; b: Bonbon; j: number; c: Cam; t: number; tm: number; sortie: number}> = ({e, b, j, c, t, tm, sortie}) => {
	const k = ressort(t, tm + 0.05, 170, 13) * (1 - entre(t, sortie, sortie + 0.28));
	if (k <= 0.001) return null;
	const n = e.bonbons.length;
	const [ax, ay] = ecran(c, mx(e.lon), my(e.lat));
	const px = ax + (j - (n - 1) / 2) * 70, py = ay;
	const echelle = Math.max(0.22, Math.min(1, c.z / e.z));
	const [dx, dy] = PLACES[n][j];
	const Lp = (n === 1 ? 560 : n === 2 ? 440 : 330) * echelle;
	// le logo reste toujours entier dans l'écran
	const cx = Math.max(Lp / 2 + 24, Math.min(1080 - Lp / 2 - 24, px + dx * echelle)), cy = py + dy * echelle;
	const L = Lp * k;
	const trait = entre(t, tm, tm + 0.3) * k;
	return (
		<>
			<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
				<line x1={px} y1={py} x2={px + (cx - px) * trait} y2={py + (cy - py) * trait} stroke="#fff" strokeWidth={6 * echelle + 2} strokeLinecap="round" opacity={0.95} />
				<circle cx={px} cy={py} r={(13 * echelle + 4) * k} fill="#fff" stroke="rgba(0,0,0,.35)" strokeWidth={3} />
			</svg>
			<div style={{position: 'absolute', left: cx - L / 2, top: cy - L * 0.4, width: L, height: L * 0.8, display: 'flex', alignItems: 'center', justifyContent: 'center',
				transform: `rotate(${(j % 2 ? 1 : -1) * 4}deg)`}}>
				<Img src={media(`medias/logos/${b.image}.png`)} style={{maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block'}} />
			</div>
		</>
	);
};

// le sujet de la vidéo, toujours en haut de l'écran (pas une présentation : il est là dès la première image, sans voix)
const Question: React.FC<{t: number}> = ({t}) => {
	const k = ressort(t, T.question, 160, 12);
	if (k <= 0.001) return null;
	return (
		<AbsoluteFill style={{alignItems: 'center', paddingTop: 210}}>
			<div style={{transform: `scale(${k}) rotate(-2deg)`, background: '#e8314a', border: '8px solid #fff', borderRadius: 60, padding: '14px 50px 20px', boxShadow: '0 12px 30px rgba(0,0,0,.4)'}}>
				<div style={{fontFamily: LILITA, fontSize: 84, color: '#fff', lineHeight: 1}}>TU PRÉFÈRES LEQUEL ?</div>
			</div>
		</AbsoluteFill>
	);
};

const Voyage: React.FC = () => {
	usePolicesSat();
	const t = useT();
	const c = camera(t);
	const proj = geoMercator().scale(c.z / (2 * Math.PI)).translate([540 - (c.x - 0.5) * c.z, CY - (c.y - 0.5) * c.z]);
	const chemin = geoPath(proj);
	const couches = Object.entries(COUCHES as Record<string, {x0: number; y0: number; x1: number; y1: number; l: number}>);
	return (
		<AbsoluteFill style={{background: '#0a3d78', overflow: 'hidden'}}>
			<AbsoluteFill style={{filter: 'saturate(1.55) brightness(1.28) contrast(1.06)'}}>
				{couches.map(([nom, b]) => {
					// une couche fine ne s'affiche que quand on est assez près (sinon la carte du monde suffit)
					if (nom !== 'monde' && c.z < b.l / (b.x1 - b.x0) * 0.12) return null;
					// la carte du monde se répète de l'autre côté de la ligne de changement de date (jamais de bande vide)
					return (nom === 'monde' ? [-1, 0, 1] : [0]).map((tour) => {
						const [x, y] = ecran(c, b.x0 + tour, b.y0);
						const l = (b.x1 - b.x0) * c.z, h = (b.y1 - b.y0) * c.z;
						if (x > 1080 || y > 1920 || x + l < 0 || y + h < 0) return null;
						return <Img key={nom + tour} src={media(`medias/carte/${nom}.jpg`)} style={{position: 'absolute', left: x, top: y, width: l, height: h}} />;
					});
				})}
			</AbsoluteFill>
			<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
				{ETAPES.map((e, i) => {
					const f = PAYS_GEO.find((p) => p.properties?.name === e.geo);
					const o = i === 0 ? 1 : entre(t, e.t - 0.25, e.t + 0.35);
					if (!f || o <= 0) return null;
					return <path key={e.geo} d={chemin(f) || ''} fill={e.couleur} fillOpacity={0.82 * o} stroke="#fff" strokeOpacity={o} strokeWidth={3} strokeLinejoin="round" />;
				})}
			</svg>
			{ETAPES.map((e, i) => {
					const sortie = PLAN.sorties[i];
					return e.bonbons.map((b, j) => <Carte key={e.geo + j} e={e} b={b} j={j} c={c} t={t} tm={PLAN.montre[i][j]} sortie={sortie} />);
				})}
			<TitreSujetSat t={t} lignes={[['LES BONBONS ET GÂTEAUX', '#fff'], ['DE CHAQUE PAYS', '#ffe14d']]} fond="#e8314a" fin={T.question} />
			<Question t={t} />
		</AbsoluteFill>
	);
};

export const PLANS: [number, number, React.FC][] = [[0, T.fin_video, Voyage]];
