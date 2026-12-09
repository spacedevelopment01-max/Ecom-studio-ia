// Exemple complet du style « Et si c'était chez toi ? » (cheztoi) : « Tchernobyl posé sur Paris », la vidéo de démonstration
// de Clap. Vraies vues satellite faites par outils/carte.py (EOX Sentinel-2 sans nuages, CC BY 4.0, pour l'Ukraine et
// l'Europe ; IGN, Licence Ouverte, pour l'Île-de-France) : la zone de 30 km se dessine autour de la centrale, puis la caméra
// la transporte jusqu'à Notre-Dame. Briques : moteur/src/formats/satellite.tsx. Les temps (T) et les couches (COUCHES)
// sont écrits par un petit script (caler.py) d'après minutage.json et medias/carte/couches.json.
// Ne recopie jamais ce sujet (recettes/sujets-pris.json) : c'est la manière qui sert d'exemple.
import React from 'react';
import {AbsoluteFill, Img} from 'remotion';
import {media, useT, ressort, entre} from '../formats/base';
import {mxSat, mySat, kmSat, CamSat, cameraSat, ecranSat, FondSatellite, PastilleSat, TamponSat, EpingleSat, BandeauSat, AutocollantSat,
	TitreSujetSat, usePolicesSat, ROUGE_SAT, JAUNE_SAT, NOIR_SAT} from '../formats/satellite';

const COUCHES = {"europe": {"x0": 0.4375, "y0": 0.25, "x1": 0.65625, "y1": 0.40625, "l": 1792, "h": 1280}, "couloir": {"x0": 0.5, "y0": 0.3203125, "x1": 0.59375, "y1": 0.35546875, "l": 6144, "h": 2304}, "zone": {"x0": 0.58056640625, "y0": 0.3291015625, "x1": 0.58642578125, "y1": 0.3369140625, "l": 3072, "h": 4096}, "ukraine": {"x0": 0.58203125, "y0": 0.331298828125, "x1": 0.585205078125, "y1": 0.3349609375, "l": 3328, "h": 3840}, "idf": {"x0": 0.50146484375, "y0": 0.33935546875, "x1": 0.51171875, "y1": 0.34912109375, "l": 5376, "h": 5120}};
// moments (en secondes) : remplis d'après minutage.json par caler.py
const T: Record<string, number> = {"date": 0.1, "centrale": 2.24, "explose": 3.22, "etsi": 3.89, "paris": 5.6, "apres": 6.18, "vide": 7.44, "trente": 8.18, "posons": 10.26, "nd": 10.76, "tout": 11.6, "versailles": 13.09, "dixsept": 13.86, "evacue": 14.84, "orly": 15.64, "roissy": 16.2, "fermes": 16.76, "millions": 17.82, "labas": 19.49, "pripiat": 21.2, "h49": 22.86, "heures": 23.91, "disney": 24.86, "d31": 25.56, "sauve": 26.66, "sauf": 28.45, "agrandie": 30.64, "quarante": 31.4, "habiter": 33.93, "toi": 34.74, "fin_video": 37.87};

// position normalisée (0..1) sur la carte de Mercator, et rayon d'un cercle de R kilomètres (formats/satellite)
const mx = mxSat, my = mySat, rayon = kmSat;

const LIEUX = {
	centrale: [30.0996, 51.3895], nd: [2.3499, 48.853], versailles: [2.1204, 48.8049], orly: [2.3652, 48.7262],
	roissy: [2.5479, 49.0097], disney: [2.7758, 48.8722],
} as const;
const P = (k: keyof typeof LIEUX) => ({x: mx(LIEUX[k][0]), y: my(LIEUX[k][1])});

type Cam = CamSat;
const CY = 1000;
const cam = (k: keyof typeof LIEUX, z: number, dlon = 0): Cam => ({x: mx(LIEUX[k][0] + dlon), y: my(LIEUX[k][1]), z});
// la caméra : des positions clés ; entre deux, un glissement doux (le vol vers Paris prend de la hauteur au milieu)
type Cle = {t: number; c: Cam; vol?: boolean};
const CLES = (): Cle[] => [
	{t: 0, c: cam('centrale', 1150000)},
	{t: T.apres - 0.1, c: cam('centrale', 1300000)},
	{t: T.vide - 0.1, c: cam('centrale', 345000)},
	{t: T.posons - 0.15, c: cam('centrale', 365000)},
	{t: T.posons + 1.45, c: cam('nd', 372000), vol: true},
	{t: T.disney - 0.5, c: cam('nd', 392000)},
	{t: T.disney + 0.5, c: cam('nd', 330000, 0.15)},
	{t: T.sauf, c: cam('nd', 340000, 0.15)},
	{t: T.agrandie + 0.4, c: cam('nd', 285000, 0.15)},
	{t: T.toi, c: cam('nd', 300000, 0.15)},
	{t: T.fin_video, c: cam('nd', 318000, 0.15)},
];
const camera = (t: number): Cam => cameraSat(CLES(), t);
const ecran = (c: Cam, x: number, y: number) => ecranSat(c, x, y, CY);

// ---------- petits éléments ----------
const ROUGE = ROUGE_SAT, JAUNE = JAUNE_SAT, NOIR = NOIR_SAT;
const Pastille = PastilleSat, Tampon = TamponSat, Epingle = EpingleSat, Bandeau = BandeauSat, Vignette = AutocollantSat;

const Film: React.FC = () => {
	usePolicesSat();
	const t = useT();
	const c = camera(t);
	const at = (k: keyof typeof LIEUX) => { const p = P(k); return ecran(c, p.x, p.y); };

	// le cercle : sur la centrale, transporté pendant le vol, puis posé sur Notre-Dame
	const vol0 = T.posons - 0.15, vol1 = T.posons + 1.45;
	const centre = t < vol0 ? P('centrale') : t > vol1 ? P('nd') : {x: c.x, y: c.y};
	const [cx, cy] = ecran(c, centre.x, centre.y);
	const r = rayon(30, centre.y) * c.z;
	const trace = entre(t, T.vide, T.vide + 1.1);
	const plein = 0.1 + 0.1 * entre(t, T.tout, T.tout + 0.6) + 0.08 * entre(t, T.millions, T.millions + 0.5) * (0.5 + 0.5 * Math.sin(t * 6));
	const agrandi = entre(t, T.agrandie - 0.6, T.agrandie + 0.6);
	// l'explosion : une lueur qui grandit et s'éteint sur la centrale
	const boum = entre(t, T.explose, T.explose + 0.25) * (1 - entre(t, T.explose + 0.6, T.explose + 2.2));
	const [ex, ey] = at('centrale');
	const sombre = 0.78 * Math.max(entre(t, T.labas, T.labas + 0.4) * (1 - entre(t, T.disney - 0.35, T.disney - 0.05)), entre(t, T.quarante, T.quarante + 0.4) * (1 - entre(t, T.toi - 0.1, T.toi + 0.25)));

	const [nx, ny] = at('nd'), [vx, vy] = at('versailles'), [ox, oy] = at('orly'), [rx, ry] = at('roissy'), [dx, dy] = at('disney');
	const kND = ressort(t, T.nd, 170, 13);
	const kV = ressort(t, T.versailles, 170, 13), kO = ressort(t, T.orly, 170, 13), kR = ressort(t, T.roissy, 170, 13), kD = ressort(t, T.disney, 170, 13);
	const ligneV = entre(t, T.dixsept - 0.1, T.dixsept + 0.4), ligneD = entre(t, T.d31 - 0.1, T.d31 + 0.4);
	const apresParis = t > vol1;
	const finLieux = T.fin_video + 9;

	return (
		<AbsoluteFill style={{background: '#16261c', overflow: 'hidden'}}>
			<FondSatellite couches={COUCHES} cam={c} cy={CY} aerien={['idf']} />
			<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
				<defs>
					<radialGradient id="boum">
						<stop offset="0" stopColor="#fff7c2" stopOpacity="1" />
						<stop offset="0.35" stopColor="#ffb12b" stopOpacity="0.85" />
						<stop offset="1" stopColor="#e3262f" stopOpacity="0" />
					</radialGradient>
				</defs>
				{boum > 0 && <circle cx={ex} cy={ey} r={60 + 380 * boum} fill="url(#boum)" opacity={boum} />}
				{trace > 0 && (
					<>
						<circle cx={cx} cy={cy} r={r} fill={ROUGE} fillOpacity={plein * trace} />
						<circle cx={cx} cy={cy} r={r} fill="none" stroke={ROUGE} strokeWidth={10} strokeDasharray={`${2 * Math.PI * r * trace} 99999`} transform={`rotate(-90 ${cx} ${cy})`} />
						<circle cx={cx} cy={cy} r={r} fill="none" stroke="#fff" strokeWidth={3} strokeOpacity={0.8 * trace} />
					</>
				)}
				{agrandi > 0 && <><circle cx={cx} cy={cy} r={r * (1 + 0.32 * agrandi)} fill={ROUGE} fillOpacity={0.12 * agrandi} stroke="#fff" strokeWidth={16} strokeDasharray="34 22" opacity={agrandi} /><circle cx={cx} cy={cy} r={r * (1 + 0.32 * agrandi)} fill="none" stroke={ROUGE} strokeWidth={9} strokeDasharray="34 22" opacity={agrandi} /></>}
				{ligneV > 0 && apresParis && <line x1={nx} y1={ny} x2={nx + (vx - nx) * ligneV} y2={ny + (vy - ny) * ligneV} stroke="#fff" strokeWidth={6} strokeDasharray="16 12" opacity={1 - entre(t, T.orly, T.orly + 0.3)} />}
				{ligneD > 0 && <line x1={nx} y1={ny} x2={nx + (dx - nx) * ligneD} y2={ny + (dy - ny) * ligneD} stroke="#fff" strokeWidth={6} strokeDasharray="16 12" opacity={1 - entre(t, T.sauf, T.sauf + 0.3)} />}
				{/* le rayon de 30 km, tracé depuis la centrale */}
				{t < vol0 && entre(t, T.trente, T.trente + 0.4) > 0 && <line x1={cx} y1={cy} x2={cx + r * entre(t, T.trente, T.trente + 0.4)} y2={cy} stroke="#fff" strokeWidth={6} />}
			</svg>
			{/* la centrale */}
			{t < vol0 + 0.4 && <Epingle x={ex} y={ey} k={ressort(t, T.centrale, 170, 13)} couleur={JAUNE} />}
			{t < T.apres && <Pastille x={ex} y={ey - 90} k={ressort(t, T.centrale, 170, 13) * (1 - entre(t, T.apres - 0.4, T.apres))} texte="CENTRALE DE TCHERNOBYL" />}
			{t < vol0 && <Pastille x={cx + r / 2} y={cy - 46} k={ressort(t, T.trente, 170, 13) * (1 - entre(t, vol0 - 0.3, vol0))} texte="30 KM" fond={ROUGE} couleur="#fff" taille={56} />}

			{/* à Paris */}
			{apresParis && (
				<>
					<Epingle x={nx} y={ny} k={kND} couleur={JAUNE} />
					<div style={{position: 'absolute', left: nx - 190, top: ny - 400, width: 380, height: 380, transform: `scale(${kND})`, transformOrigin: '50% 100%', display: 'flex', alignItems: 'flex-end', justifyContent: 'center'}}>
						<Img src={media('medias/logos/notredame.png')} style={{maxWidth: '100%', maxHeight: '100%', objectFit: 'contain'}} />
					</div>
					{t > T.versailles - 0.1 && (
						<>
							<Epingle x={vx} y={vy} k={kV} />
							<Pastille x={vx} y={vy - 72} k={kV} texte="VERSAILLES" />
							<Pastille x={nx + (vx - nx) * 0.42} y={ny + (vy - ny) * 0.42 + 52} k={ressort(t, T.dixsept, 170, 13) * (1 - entre(t, T.orly, T.orly + 0.3))} texte="17 KM" fond={NOIR} couleur="#fff" taille={40} />
							<Tampon x={vx} y={vy + 78} t={t} a={T.evacue} texte="ÉVACUÉ" couleur={ROUGE} taille={66} />
						</>
					)}
					{t > T.orly - 0.1 && (
						<>
							<Epingle x={ox} y={oy} k={kO} />
							<Pastille x={ox} y={oy + 66} k={kO} texte="ORLY" />
							<Tampon x={ox + 10} y={oy + 150} t={t} a={T.fermes} texte="FERMÉ" couleur={ROUGE} taille={52} />
						</>
					)}
					{t > T.roissy - 0.1 && (
						<>
							<Epingle x={rx} y={ry} k={kR} />
							<Pastille x={rx} y={ry - 66} k={kR} texte="ROISSY" />
							<Tampon x={rx} y={ry + 76} t={t} a={T.fermes + 0.12} texte="FERMÉ" couleur={ROUGE} taille={52} />
						</>
					)}
					{t > T.disney - 0.1 && (
						<>
							<Epingle x={dx} y={dy} k={kD} />
							<Pastille x={Math.min(dx, 1080 - 190)} y={dy - 72} k={kD} texte="DISNEYLAND" />
							<Pastille x={nx + (dx - nx) * 0.4} y={ny + (dy - ny) * 0.4 + 52} k={ressort(t, T.d31, 170, 13) * (1 - entre(t, T.sauf, T.sauf + 0.3))} texte="31 KM" fond={NOIR} couleur="#fff" taille={40} />
							<Tampon x={Math.min(dx, 1080 - 160)} y={dy + 82} t={t} a={T.sauve} fin={T.agrandie - 0.2} texte="SAUVÉ" couleur="#1f9d55" taille={56} />
							<Tampon x={Math.min(dx, 1080 - 120)} y={dy + 82} t={t} a={T.agrandie + 0.1} texte="?" couleur={ROUGE} taille={110} />
						</>
					)}
				</>
			)}
			{t < finLieux && sombre > 0 && <AbsoluteFill style={{background: `rgba(0,0,0,${sombre})`}} />}

			{/* le sujet de la vidéo, toujours en haut (dès la première image, sans voix) */}
			<TitreSujetSat t={t} lignes={[[['TCHERNOBYL', JAUNE], ['POSÉ SUR PARIS', '#fff']]]} fond={NOIR} bord={JAUNE} taille={50} fin={T.toi} />
			{/* les textes du haut */}
			<Bandeau t={t} a={T.date} b={T.etsi - 0.2} lignes={['26 AVRIL 1986']} fond={NOIR} couleur={JAUNE} />
			<Bandeau t={t} a={T.etsi} b={T.vide - 0.25} lignes={T.etsi && t > T.paris - 0.05 ? ['ET SI C’ÉTAIT', 'À PARIS ?'] : ['ET SI C’ÉTAIT…']} />
			<Bandeau t={t} a={T.vide} b={T.posons - 0.2} lignes={['ZONE ÉVACUÉE']} fond={ROUGE} couleur="#fff" />
			<Bandeau t={t} a={T.tout} b={T.versailles - 0.15} lignes={['TOUT PARIS', 'EST DEDANS']} fond={ROUGE} couleur="#fff" />
			<Bandeau t={t} a={T.millions} b={T.labas - 0.1} lignes={['DES MILLIONS', 'DE GENS À ÉVACUER']} fond={ROUGE} couleur="#fff" />
			<Vignette t={t} a={T.labas + 0.4} b={T.disney - 0.35} image="pripiat" titre="PRIPIAT" y={720} l={820} />
			<Bandeau t={t} a={T.h49} b={T.disney - 0.35} lignes={['49 000 HABITANTS']} y={250} fond={JAUNE} />
			<Tampon x={540} y={1180} t={t} a={T.heures} fin={T.disney - 0.35} texte="VIDÉE EN QUELQUES HEURES" couleur={ROUGE} taille={54} />
			<Bandeau t={t} a={T.sauf} b={T.quarante - 0.15} lignes={['LA ZONE', 'A ÉTÉ AGRANDIE']} fond={ROUGE} couleur="#fff" />
			<Vignette t={t} a={T.quarante} b={T.toi - 0.1} image="arche" titre="TCHERNOBYL AUJOURD'HUI" y={760} l={900} />
			<Bandeau t={t} a={T.quarante + 0.15} b={T.toi - 0.1} lignes={['40 ANS PLUS TARD']} fond={NOIR} couleur={JAUNE} />
			<Tampon x={540} y={1250} t={t} a={T.quarante + 1.3} fin={T.toi - 0.1} texte="INTERDIT D'Y VIVRE" couleur={ROUGE} taille={68} />
			<Bandeau t={t} a={T.toi} b={T.fin_video + 5} lignes={['ET TOI, TU SERAIS', 'DANS LE CERCLE ?']} fond={JAUNE} />
		</AbsoluteFill>
	);
};

export const PLANS: [number, number, React.FC][] = [[0, T.fin_video, Film]];
