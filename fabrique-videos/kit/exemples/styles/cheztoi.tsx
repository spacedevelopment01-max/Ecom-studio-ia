// Exemple complet du style « Et si c'était chez toi ? » (cheztoi), d'après « Tchernobyl posé sur Paris », la vidéo de démonstration
// de Clap ; le début a été refait en 3.33 : dès la première image, la zone est posée sur la ville que tout le monde connaît.
// Vraies vues satellite faites par outils/carte.py (EOX Sentinel-2 sans nuages, CC BY 4.0, pour l'Ukraine et l'Europe ; IGN,
// Licence Ouverte, pour l'Île-de-France). La caméra emmène le cercle de 30 km de Paris à la vraie centrale, puis le ramène.
// Briques : moteur/src/formats/satellite.tsx (la carte et le cercle dans <PenteSat>, qui s'incline pendant un vol ; <CercleSat> à la vraie
// échelle, avec son radar) et moteur/src/vie.tsx (la secousse d'un choc, les poussières dans la lumière). Les couches (COUCHES) viennent de medias/carte/couches.json ; les temps (T) sont écrits
// par un petit script (caler.py) d'après minutage.json. La voix de cet exemple :
//   « Si Tchernobyl était à Paris, tout ce cercle serait vidé. Versailles, évacué. Orly et Roissy, fermés. Et ce cercle existe pour de
//   vrai, en Ukraine. Le 26 avril 1986, la centrale explose. On évacue tout, à trente kilomètres à la ronde. À Pripiat, juste à côté,
//   quarante-neuf mille habitants partent en quelques heures. Et à Paris ? Disneyland est à trente et un kilomètres : sauvé, de justesse.
//   Sauf que la zone a encore été agrandie. Quarante ans après, on n'a toujours pas le droit d'y habiter. Et toi, tu serais dans le cercle ? »
// Ne recopie jamais ce sujet (recettes/sujets-pris.json) : c'est la manière qui sert d'exemple.
import React from 'react';
import {AbsoluteFill, Img} from 'remotion';
import {media, useT, ressort, entre} from '../formats/base';
import {mxSat, mySat, kmSat, CamSat, cameraSat, ecranSat, elanSat, FondSatellite, PenteSat, HorizonSat, CercleSat, PastilleSat, TamponSat, EpingleSat, BandeauSat,
	AutocollantSat, TitreSujetSat, usePolicesSat, ROUGE_SAT, JAUNE_SAT, NOIR_SAT} from '../formats/satellite';
import {pose, secousse} from '../vie';

const COUCHES = {"europe": {"x0": 0.4375, "y0": 0.25, "x1": 0.65625, "y1": 0.40625, "l": 1792, "h": 1280, "ton": 1}, "couloir": {"x0": 0.5, "y0": 0.3203125, "x1": 0.59375, "y1": 0.35546875, "l": 6144, "h": 2304, "ton": 1}, "zone": {"x0": 0.58056640625, "y0": 0.3291015625, "x1": 0.58642578125, "y1": 0.3369140625, "l": 3072, "h": 4096, "ton": 1}, "ukraine": {"x0": 0.58203125, "y0": 0.331298828125, "x1": 0.585205078125, "y1": 0.3349609375, "l": 3328, "h": 3840, "ton": 1}, "idf": {"x0": 0.50146484375, "y0": 0.33935546875, "x1": 0.51171875, "y1": 0.34912109375, "l": 5376, "h": 5120, "ton": 1}};
// moments (en secondes) : remplis d'après minutage.json par caler.py
const T = {tout: 1.9, versailles: 4.0, dixsept: 4.4, evacue: 4.95, orly: 5.75, roissy: 6.25, fermes: 6.95, ukraine: 8.6, date: 11.1, centrale: 12.35, explose: 13.2, vide: 14.05,
	trente: 15.9, pripiat: 17.5, h49: 19.5, heures: 21.6, retour: 23.2, disney: 24.7, d31: 25.9, sauve: 27.3, sauf: 29.0, agrandie: 30.7, quarante: 31.9, habiter: 34.2, toi: 36.1, fin_video: 39.2};

const LIEUX = {
	centrale: [30.0996, 51.3895], nd: [2.3499, 48.853], versailles: [2.1204, 48.8049], orly: [2.3652, 48.7262],
	roissy: [2.5479, 49.0097], disney: [2.7758, 48.8722],
} as const;
const P = (k: keyof typeof LIEUX) => ({x: mxSat(LIEUX[k][0]), y: mySat(LIEUX[k][1])});

const CY = 940;   // le milieu de la carte à l'écran : ce qui est posé dessus reste au-dessus des sous-titres
const cam = (k: keyof typeof LIEUX, z: number, dlon = 0): CamSat => ({x: mxSat(LIEUX[k][0] + dlon), y: mySat(LIEUX[k][1]), z});
// les deux vols : de Paris à la centrale, puis le retour ; pendant un vol, le cercle suit la caméra
const VOLS = [[T.ukraine - 0.2, T.ukraine + 1.4], [T.retour, T.retour + 1.4]];
// la caméra : des positions clés ; entre deux, un glissement doux (un vol prend de la hauteur au milieu : on voit tout le trajet)
const CLES: {t: number; c: CamSat; vol?: boolean}[] = [
	{t: 0, c: cam('nd', 345000)},
	{t: VOLS[0][0], c: cam('nd', 374000)},
	{t: VOLS[0][1], c: cam('centrale', 372000), vol: true},
	{t: T.centrale - 0.2, c: cam('centrale', 460000)},
	{t: T.explose - 0.1, c: cam('centrale', 900000)},
	{t: T.vide + 0.9, c: cam('centrale', 356000)},
	{t: VOLS[1][0], c: cam('centrale', 372000)},
	{t: VOLS[1][1], c: cam('nd', 366000), vol: true},
	{t: T.disney + 0.9, c: cam('nd', 312000, 0.15)},
	{t: T.agrandie - 0.6, c: cam('nd', 318000, 0.15)},
	{t: T.agrandie + 0.4, c: cam('nd', 270000, 0.15)},
	{t: T.fin_video, c: cam('nd', 288000, 0.15)},
];

const Film: React.FC = () => {
	usePolicesSat();
	const t = useT(), c = cameraSat(CLES, t);
	const at = (k: keyof typeof LIEUX) => { const p = P(k); return ecranSat(c, p.x, p.y, CY); };

	// le cercle : posé sur Paris dès la première image, emmené jusqu'à la centrale, puis ramené
	const enVol = VOLS.some(([a, b]) => t > a && t < b), aParis = t <= VOLS[0][0] || t >= VOLS[1][1], retour = t >= VOLS[1][1];
	const centre = enVol ? {x: c.x, y: c.y} : P(aParis ? 'nd' : 'centrale');
	const [cx, cy] = ecranSat(c, centre.x, centre.y, CY);
	const r = kmSat(30, centre.y) * c.z;
	const agrandi = entre(t, T.agrandie - 0.6, T.agrandie + 0.5), vol = elanSat(CLES, t);
	// l'explosion : un éclair, une lueur, puis une onde qui court jusqu'au bord de la zone (elle la dessine)
	const dB = t - T.explose, boum = entre(t, T.explose, T.explose + 0.12) * (1 - entre(t, T.explose + 0.6, T.explose + 1.9)), onde = pose((dB - 0.1) / 2.2);
	// chaque choc fait trembler l'image : les tampons, l'explosion, la zone qui grandit
	const choc = [[T.evacue + 0.13, 0.7], [T.fermes + 0.13, 0.7], [T.explose, 1.7], [T.heures + 0.13, 0.7], [T.sauve + 0.13, 0.7], [T.agrandie + 0.13, 1], [T.habiter + 0.13, 0.9], [VOLS[1][1], 0.5], [VOLS[0][1], 0.5]].filter(([q]) => t >= q && t < q + 0.45).map(([q, a]) => secousse(t - q, a)).join(' ');
	const sombre = 0.78 * Math.max(entre(t, T.pripiat, T.pripiat + 0.4) * (1 - entre(t, T.retour - 0.4, T.retour)), entre(t, T.quarante, T.quarante + 0.4) * (1 - entre(t, T.toi - 0.2, T.toi + 0.1)));

	const [ex, ey] = at('centrale'), [nx, ny] = at('nd'), [vx, vy] = at('versailles'), [ox, oy] = at('orly'), [rx, ry] = at('roissy'), [dx, dy] = at('disney');
	const kV = retour ? 1 : ressort(t, T.versailles, 170, 13), kO = retour ? 1 : ressort(t, T.orly, 170, 13), kR = retour ? 1 : ressort(t, T.roissy, 170, 13), kD = ressort(t, T.disney, 170, 13);
	const ligneV = entre(t, T.dixsept - 0.1, T.dixsept + 0.4) * (1 - entre(t, T.orly, T.orly + 0.3)), ligneD = entre(t, T.d31 - 0.1, T.d31 + 0.4), rayon = entre(t, T.trente, T.trente + 0.4);

	return (
		<AbsoluteFill style={{background: '#16261c', overflow: 'hidden'}}>
			<AbsoluteFill style={{transform: choc ? `${choc} scale(1.02)` : undefined}}>
			<PenteSat k={vol.k} dx={vol.dx} cy={CY}>
				<FondSatellite couches={COUCHES} cam={c} cy={CY} aerien={['idf']} />
				<CercleSat cam={c} centre={centre} km={30} k={1} cy={CY} plein={0.22} dehors={0.3 * (1 - 0.6 * vol.k)} radar={!enVol} />
				{agrandi > 0 && <CercleSat cam={c} centre={centre} km={30 * (1 + 0.32 * agrandi)} k={agrandi} cy={CY} plein={0.12} tirets />}
			</PenteSat>
			<HorizonSat k={vol.k} />
			<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
				<defs>
					<radialGradient id="boum">
						<stop offset="0" stopColor="#fff7c2" stopOpacity="1" />
						<stop offset="0.35" stopColor="#ffb12b" stopOpacity="0.85" />
						<stop offset="1" stopColor="#e3262f" stopOpacity="0" />
					</radialGradient>
				</defs>
				{boum > 0 && <circle cx={ex} cy={ey} r={60 + 520 * boum} fill="url(#boum)" opacity={boum} />}
				{dB > 0 && dB < 2.6 && !aParis && [0, 1].map((n) => <circle key={n} cx={ex} cy={ey} r={Math.max(1, r * onde * (1 - 0.14 * n))} fill="none" stroke={n ? '#ffb12b' : '#fff'} strokeWidth={(n ? 26 : 12) * (1 - onde) + 3} opacity={1 - onde} />)}
				{aParis && ligneV > 0 && <line x1={nx} y1={ny} x2={nx + (vx - nx) * ligneV} y2={ny + (vy - ny) * ligneV} stroke="#fff" strokeWidth={7} strokeDasharray="16 12" strokeDashoffset={-t * 40} />}
				{ligneD > 0 && <line x1={nx} y1={ny} x2={nx + (dx - nx) * ligneD} y2={ny + (dy - ny) * ligneD} stroke="#fff" strokeWidth={7} strokeDasharray="16 12" strokeDashoffset={-t * 40} opacity={1 - entre(t, T.sauf, T.sauf + 0.3)} />}
				{/* le rayon de 30 km, tracé depuis la centrale */}
				{!aParis && !enVol && rayon > 0 && <><line x1={cx} y1={cy} x2={cx + r * rayon} y2={cy} stroke="#fff" strokeWidth={7} /><line x1={cx + r * rayon} y1={cy - 22} x2={cx + r * rayon} y2={cy + 22} stroke="#fff" strokeWidth={7} /></>}
			</svg>

			{/* à Paris : le monument que tout le monde connaît est là dès la première image */}
			{aParis && (
				<>
					<EpingleSat x={nx} y={ny} k={1} couleur={JAUNE_SAT} />
					<div style={{position: 'absolute', left: nx - 235, top: ny - 330, width: 310, height: 310, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', transformOrigin: '76% 106%', transform: `scale(${(retour ? ressort(t, VOLS[1][1] - 0.1, 170, 11) : 1).toFixed(3)}) rotate(${(1.1 * Math.sin(t * 1.4)).toFixed(2)}deg)`}}>
						<Img src={media('medias/logos/notredame.png')} style={{maxWidth: '100%', maxHeight: '100%', objectFit: 'contain'}} />
					</div>
					{t > T.versailles - 0.1 && <EpingleSat x={vx} y={vy} k={kV} />}
					{t > T.orly - 0.1 && <EpingleSat x={ox} y={oy} k={kO} />}
					{t > T.roissy - 0.1 && <EpingleSat x={rx} y={ry} k={kR} />}
				</>
			)}
			{aParis && !retour && (
				<>
					<PastilleSat x={vx} y={vy - 72} k={kV} texte="VERSAILLES" />
					<PastilleSat x={nx + (vx - nx) * 0.42} y={ny + (vy - ny) * 0.42 + 58} k={ligneV} texte="17 KM" fond={NOIR_SAT} couleur="#fff" taille={40} />
					<TamponSat x={vx + 6} y={vy + 84} t={t} a={T.evacue} texte="ÉVACUÉ" taille={62} />
					<PastilleSat x={ox} y={oy + 66} k={kO} texte="ORLY" />
					<TamponSat x={ox + 10} y={oy + 148} t={t} a={T.fermes} texte="FERMÉ" taille={52} />
					<PastilleSat x={rx + 40} y={ry - 66} k={kR} texte="ROISSY" />
					<TamponSat x={rx + 60} y={ry + 70} t={t} a={T.fermes + 0.12} texte="FERMÉ" taille={52} />
				</>
			)}
			{/* la vraie centrale */}
			{!aParis && !enVol && (
				<>
					<EpingleSat x={ex} y={ey} k={1} couleur={JAUNE_SAT} />
					<PastilleSat x={ex} y={ey - 90} k={ressort(t, T.centrale, 170, 13) * (1 - entre(t, T.trente - 0.4, T.trente - 0.1))} texte="CENTRALE DE TCHERNOBYL" />
					<PastilleSat x={cx + r / 2} y={cy - 46} k={ressort(t, T.trente, 170, 13)} texte="30 KM" fond={ROUGE_SAT} couleur="#fff" />
				</>
			)}
			{/* le retour : juste à côté du cercle, puis dedans */}
			{retour && t > T.disney - 0.1 && (
				<>
					<EpingleSat x={dx} y={dy} k={kD} />
					<PastilleSat x={Math.min(dx, 730)} y={dy - 72} k={kD} texte="DISNEYLAND" />
					<PastilleSat x={nx + (dx - nx) * 0.45} y={ny + (dy - ny) * 0.45 + 56} k={ressort(t, T.d31, 170, 13) * (1 - entre(t, T.sauf, T.sauf + 0.3))} texte="31 KM" fond={NOIR_SAT} couleur="#fff" taille={40} />
					<TamponSat x={Math.min(dx, 770)} y={dy + 96} t={t} a={T.sauve} fin={T.agrandie - 0.2} texte="SAUVÉ" couleur="#1f9d55" taille={56} />
					<TamponSat x={Math.min(dx, 800)} y={dy + 104} t={t} a={T.agrandie + 0.1} texte="?" taille={110} />
				</>
			)}
			{sombre > 0 && <AbsoluteFill style={{background: `rgba(0,0,0,${sombre})`}} />}

			{/* le sujet de la vidéo, toujours en haut (dès la première image, sans voix) ; les bandeaux viennent dessous */}
			<TitreSujetSat t={t} lignes={[[['TCHERNOBYL', JAUNE_SAT], ['POSÉ SUR PARIS', '#fff']]]} bord={JAUNE_SAT} taille={50} fin={T.toi} />
			<BandeauSat t={t} a={T.tout} b={T.versailles - 0.15} lignes={['TOUT PARIS', 'EST DEDANS']} fond={ROUGE_SAT} couleur="#fff" />
			<BandeauSat t={t} a={T.date} b={T.vide - 0.15} lignes={['26 AVRIL 1986']} fond={NOIR_SAT} couleur={JAUNE_SAT} />
			<BandeauSat t={t} a={T.vide} b={T.pripiat - 0.2} lignes={['ZONE ÉVACUÉE']} fond={ROUGE_SAT} couleur="#fff" />
			<AutocollantSat t={t} a={T.pripiat + 0.1} b={T.retour - 0.35} image="pripiat" titre="PRIPIAT" y={740} l={800} />
			<BandeauSat t={t} a={T.h49} b={T.retour - 0.35} lignes={['49 000 HABITANTS']} />
			<TamponSat x={515} y={1200} t={t} a={T.heures} fin={T.retour - 0.35} texte="VIDÉE EN QUELQUES HEURES" taille={54} />
			<BandeauSat t={t} a={T.sauf} b={T.quarante - 0.15} lignes={['LA ZONE', 'A ÉTÉ AGRANDIE']} fond={ROUGE_SAT} couleur="#fff" />
			<AutocollantSat t={t} a={T.quarante} b={T.toi - 0.2} image="arche" titre="TCHERNOBYL AUJOURD'HUI" y={760} l={860} />
			<BandeauSat t={t} a={T.quarante + 0.15} b={T.toi - 0.2} lignes={['40 ANS PLUS TARD']} fond={NOIR_SAT} couleur={JAUNE_SAT} />
			<TamponSat x={540} y={1260} t={t} a={T.habiter} fin={T.toi - 0.2} texte="INTERDIT D'Y VIVRE" taille={68} />
			<BandeauSat t={t} a={T.toi} b={T.fin_video + 5} lignes={['ET TOI, TU SERAIS', 'DANS LE CERCLE ?']} y={200} />
			</AbsoluteFill>
			{dB >= 0 && dB < 0.35 && <AbsoluteFill style={{background: '#fff', opacity: 0.85 * (1 - dB / 0.35)}} />}
		</AbsoluteFill>
	);
};

export const PLANS: [number, number, React.FC][] = [[0, T.fin_video, Film]];
