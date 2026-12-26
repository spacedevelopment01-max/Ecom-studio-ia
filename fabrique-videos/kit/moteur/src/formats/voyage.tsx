// Le voyage du style « De chaque pays » (chaquepays), d'un seul composant depuis 3.34 : <VoyageSat> reçoit les pays, leurs choses et les
// moments de la voix, et fait tout le reste. La caméra vole d'un pays à l'autre et s'incline comme un avion ; pour un long voyage, on
// prend de la hauteur jusqu'à voir la vraie Terre tourner dans l'espace, puis on replonge. Le pays se soulève et se colore au moment où
// la voix le nomme, ses choses en jaillissent, reliées par un fil élastique. À la question finale, toutes tournent autour du globe.
// Le globe est peint point par point à partir de la photo satellite (aucune carte 3D n'est nécessaire : il marche sur tous les ordinateurs).
import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, Img, useCurrentFrame} from 'remotion';
import {geoInterpolate, geoMercator, geoOrthographic, geoPath} from 'd3-geo';
import {entre, FPS, media, ressort} from './base';
import {PAYS_GEO} from './pays';
import {hasard, toile, uneFois} from './physique';
import {borne, doux, mele, pose} from '../vie';
import {BRICOLAGE} from './trait';
import {CamSat, CoucheSat, FondSatellite, HorizonSat, latSat, mxSat, mySat, PenteSat, TitreSujetSat} from './satellite';

/* ---------- le globe ---------- */
type Plaque = {x0: number; y0: number; ex: number; ey: number; l: number; h: number; d: Uint8ClampedArray};
type Peau = {plaques: Plaque[]; grille: Uint8Array};
const GRILLE = 256, PX_MONDE = 3072, PX_FIN = 6144;
const HAUTEUR = (() => { const T = new Float32Array(8193); for (let i = 0; i <= 8192; i++) { const s = Math.max(-0.99999, Math.min(0.99999, i / 4096 - 1)); T[i] = 0.5 - Math.atanh(s) / (2 * Math.PI); } return T; })();
const image = (src: string) => new Promise<HTMLImageElement>((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => non(new Error('image introuvable : ' + src)); i.src = src; });
/** les photos de la carte, prêtes à être peintes sur la boule : le monde entier, et les régions fines à leur place */
const preparer = async (couches: Record<string, CoucheSat>): Promise<Peau> => {
	const L = Object.entries(couches), plaques: Plaque[] = [], grille = new Uint8Array(GRILLE * GRILLE);
	for (const [nom, b] of L) {
		const monde = b.x1 - b.x0 > 0.99, d = Math.min(monde ? PX_MONDE : PX_FIN, b.l / (b.x1 - b.x0)), l = Math.round((b.x1 - b.x0) * d), h = Math.round((b.y1 - b.y0) * d);
		if (!monde && b.l / (b.x1 - b.x0) < PX_MONDE * 1.2) continue;
		const cv = toile(l, h), c = cv.getContext('2d', {willReadFrequently: true})!; c.imageSmoothingQuality = 'high';
		if (!b.ton) c.filter = 'saturate(1.25) brightness(1.3) contrast(1.05)';
		c.drawImage(await image(media(`medias/carte/${nom}.jpg`)), 0, 0, l, h);
		plaques.push({x0: b.x0, y0: b.y0, ex: d, ey: d, l, h, d: c.getImageData(0, 0, l, h).data}); cv.width = cv.height = 1;
		const n = plaques.length - 1;
		if (n) for (let j = Math.ceil(b.y0 * GRILLE); j < Math.floor(b.y1 * GRILLE); j++) for (let i = Math.ceil(b.x0 * GRILLE); i < Math.floor(b.x1 * GRILLE); i++) grille[j * GRILLE + i] = n;
	}
	return {plaques, grille};
};
export type VueGlobe = {lon: number; lat: number; R: number; cx: number; cy: number};
const RAD = Math.PI / 180;
/** peint la vraie Terre dans une image de travail, puis la pose, ronde et nette, avec son air bleu et son ombre */
const peindreGlobe = (c: CanvasRenderingContext2D, travail: HTMLCanvasElement, P: Peau, v: VueGlobe, fin: number) => {
	const x0 = Math.max(0, Math.floor(v.cx - v.R)), x1 = Math.min(1080, Math.ceil(v.cx + v.R)), y0 = Math.max(0, Math.floor(v.cy - v.R)), y1 = Math.min(1920, Math.ceil(v.cy + v.R));
	const l = Math.max(1, Math.round((x1 - x0) * fin)), h = Math.max(1, Math.round((y1 - y0) * fin)); if (x1 <= x0 || y1 <= y0) return;
	if (travail.width < l || travail.height < h) { travail.width = Math.max(travail.width, l); travail.height = Math.max(travail.height, h); }
	const t = travail.getContext('2d', {willReadFrequently: true})!, I = t.createImageData(l, h), D = new Uint32Array(I.data.buffer);
	const s0 = Math.sin(v.lat * RAD), c0 = Math.cos(v.lat * RAD), u0 = (v.lon + 180) / 360, G = P.grille, M = P.plaques[0], pas = 1 / (fin * v.R);
	for (let j = 0; j < h; j++) {
		const Y = (v.cy - y0 - (j + 0.5) / fin) / v.R, Y2 = 1 - Y * Y; if (Y2 <= 0) continue;
		let X = (x0 - v.cx) / v.R + 0.5 * pas, k = j * l;
		for (let i = 0; i < l; i++, X += pas, k++) {
			const Z2 = Y2 - X * X; if (Z2 <= 0) continue;
			const Z = Math.sqrt(Z2), s = Y * c0 + Z * s0, w = HAUTEUR[((s + 1) * 4096) | 0]; let u = u0 + Math.atan2(X, Z * c0 - Y * s0) * 0.15915494; u -= Math.floor(u);
			if (s < -0.953 || s > 0.9965) { const f2 = 205 + (((X * 37 + Y * 53) * 9) & 7); D[k] = 0xff000000 | ((f2 + 34) << 16) | ((f2 + 24) << 8) | (f2 + 12); continue; }   // les pôles, que la photo ne couvre pas : la glace
			const n = G[((w * GRILLE) | 0) * GRILLE + ((u * GRILLE) | 0)], q = n ? P.plaques[n] : M;
			const fx = (u - q.x0) * q.ex - 0.5, fy = (w - q.y0) * q.ey - 0.5; let ix = fx | 0, iy = fy | 0; if (ix < 0) ix = 0; else if (ix > q.l - 2) ix = q.l - 2; if (iy < 0) iy = 0; else if (iy > q.h - 2) iy = q.h - 2;
			const a = fx - ix, b = fy - iy, o = (iy * q.l + ix) * 4, o2 = o + q.l * 4, d = q.d, A = (1 - a) * (1 - b), B = a * (1 - b), C = (1 - a) * b, E = a * b;
			D[k] = 0xff000000 | (((d[o + 2] * A + d[o + 6] * B + d[o2 + 2] * C + d[o2 + 6] * E) | 0) << 16) | (((d[o + 1] * A + d[o + 5] * B + d[o2 + 1] * C + d[o2 + 5] * E) | 0) << 8) | ((d[o] * A + d[o + 4] * B + d[o2] * C + d[o2 + 4] * E) | 0);
		}
	}
	t.putImageData(I, 0, 0);
	c.save(); c.beginPath(); c.arc(v.cx, v.cy, v.R - 0.8, 0, Math.PI * 2); c.clip(); c.imageSmoothingQuality = 'high'; c.drawImage(travail, 0, 0, l, h, x0, y0, x1 - x0, y1 - y0); c.restore();
};
const espace = (c: CanvasRenderingContext2D, v: VueGlobe, t: number) => {
	c.drawImage(uneFois('espace', 1080, 1920, (q) => {
		const g = q.createRadialGradient(540, 900, 100, 540, 900, 1300); g.addColorStop(0, '#0d2b57'); g.addColorStop(0.55, '#07142e'); g.addColorStop(1, '#030817'); q.fillStyle = g; q.fillRect(0, 0, 1080, 1920);
		for (let i = 0; i < 420; i++) { const r = 0.7 + 2.2 * Math.pow(hasard(i * 3), 4); q.globalAlpha = 0.25 + 0.7 * hasard(i * 7); q.fillStyle = i % 5 ? '#fff' : '#bcd8ff'; q.beginPath(); q.arc(hasard(i) * 1080, hasard(i * 11) * 1920, r, 0, Math.PI * 2); q.fill(); }
	}), 0, 0);
	for (let i = 0; i < 26; i++) { c.globalAlpha = 0.2 + 0.75 * Math.pow(Math.abs(Math.sin(t * (0.8 + hasard(i)) + i)), 3); c.fillStyle = '#fff'; c.beginPath(); c.arc(hasard(i * 17) * 1080, hasard(i * 23) * 1920, 2.6, 0, Math.PI * 2); c.fill(); }
	c.globalAlpha = 1;
	const a = c.createRadialGradient(v.cx, v.cy, v.R * 0.94, v.cx, v.cy, v.R * 1.2); a.addColorStop(0, 'rgba(116,190,255,.95)'); a.addColorStop(0.26, 'rgba(86,164,255,.5)'); a.addColorStop(1, 'rgba(60,130,255,0)'); c.fillStyle = a; c.beginPath(); c.arc(v.cx, v.cy, v.R * 1.2, 0, Math.PI * 2); c.fill();
};
const lumiereGlobe = (c: CanvasRenderingContext2D, v: VueGlobe) => {
	c.save(); c.beginPath(); c.arc(v.cx, v.cy, v.R - 0.8, 0, Math.PI * 2); c.clip();
	const o = c.createRadialGradient(v.cx - v.R * 0.34, v.cy - v.R * 0.4, v.R * 0.25, v.cx - v.R * 0.12, v.cy - v.R * 0.14, v.R * 1.22); o.addColorStop(0, 'rgba(255,255,255,.17)'); o.addColorStop(0.45, 'rgba(0,10,30,0)'); o.addColorStop(1, 'rgba(0,8,28,.72)'); c.fillStyle = o; c.fillRect(v.cx - v.R, v.cy - v.R, 2 * v.R, 2 * v.R);
	const b = c.createRadialGradient(v.cx, v.cy, v.R * 0.86, v.cx, v.cy, v.R); b.addColorStop(0, 'rgba(120,195,255,0)'); b.addColorStop(1, 'rgba(150,210,255,.62)'); c.fillStyle = b; c.fillRect(v.cx - v.R, v.cy - v.R, 2 * v.R, 2 * v.R); c.restore();
};

/* ---------- le voyage ---------- */
/** une chose du pays : l'autocollant détouré medias/logos/<image>.png, et le moment où la voix la dit ; `titre` = son nom écrit dessous (une chose sans logo) */
export type ChoseSat = {image: string; t: number; titre?: string};
/** un pays : son nom anglais dans world-atlas (`geo`), son nom à l'écran, son centre, le zoom (15 000 environ pour un pays d'Europe), sa couleur, le moment où la voix le nomme */
export type EtapeSat = {geo: string; nom: string; lon: number; lat: number; z: number; couleur: string; t: number; choses: ChoseSat[]};
type Pose = {lon: number; lat: number; z: number; globe: boolean};
type Vol = {dep: number; arr: number; a: Pose; b: Pose; long: boolean; voie: (u: number) => [number, number]};
const CY = 1060, HAUT = 392;   // CY : le milieu de la carte ; HAUT : le bas du titre permanent, rien ne passe derrière lui
const rayon = (z: number, lat: number) => z / (2 * Math.PI * Math.cos(lat * RAD));
// les places autour du pays, d'après le nombre de choses : [décalage en x, en y], et leur largeur
const PLACES: Record<number, [number, [number, number][]]> = {
	1: [560, [[0, -450]]], 2: [440, [[-245, -470], [245, -500]]], 3: [336, [[-338, -400], [0, -540], [338, -400]]], 4: [330, [[-225, -545], [235, -530], [-345, -265], [345, -250]]],
	5: [296, [[-352, -520], [0, -556], [352, -520], [-350, -245], [350, -245]]], 6: [286, [[-352, -520], [0, -556], [352, -520], [-356, -262], [0, -285], [356, -262]]],
	8: [238, [[-398, -500], [-134, -560], [134, -560], [398, -500], [-398, -265], [-134, -310], [134, -310], [398, -265]]],
};
const places = (n: number) => PLACES[n] || PLACES[8];
/** le plan de vol : la caméra part quand la dernière chose du pays a été vue au moins 1,1 s ; chaque chose surgit au mot qui la nomme,
 *  ou dès que la caméra est arrivée si la voix est allée plus vite qu'elle */
const planDeVol = (E: EtapeSat[], question: number, avecGlobe: boolean) => {
	const poser = (e: EtapeSat): Pose => ({lon: e.lon, lat: e.lat, z: e.z, globe: avecGlobe && rayon(e.z, e.lat) < 1250});
	const vols: Vol[] = [], montre: number[][] = [], sorties: number[] = [];
	let cam: Pose = {...poser(E[0]), z: E[0].z * 0.86}, libre = 0;
	E.forEach((e, i) => {
		const b = poser(e), voie = geoInterpolate([cam.lon, cam.lat], [b.lon, b.lat]), d = Math.hypot(mxSat(b.lon) - mxSat(cam.lon), mySat(b.lat) - mySat(cam.lat)), long = avecGlobe && d > 0.1;
		const duree = long ? 1.9 : d > 0.03 ? 1.15 : 0.85, dep = i ? Math.max(e.t - duree, libre) : -duree;
		if (i) sorties.push(dep - 0.05);
		vols.push({dep, arr: dep + duree, a: cam, b, long, voie});
		const m = e.choses.map((x) => Math.max(x.t, dep + duree - 0.2));
		for (let j = 1; j < m.length; j++) m[j] = Math.max(m[j], m[j - 1] + 0.32);
		montre.push(m); libre = (m.length ? m[m.length - 1] : dep + duree) + 1.1; cam = b;
	});
	const depF = Math.max(question - 0.1, libre); sorties.push(depF - 0.3);
	return {vols, montre, sorties, depF};
};
type Vue = {lon: number; lat: number; z: number; globe: number; k: number; dx: number; s: number; i: number; R: number};
/** où est la caméra à t : au-dessus d'un pays (elle avance doucement) ou en vol (elle monte, elle voit le globe si le voyage est long) */
const vueA = (V: Vol[], t: number, fin: number): Vue => {
	let i = 0; while (i < V.length - 1 && t >= V[i + 1].dep) i++;
	const v = V[i], G = (p: Pose) => (p.globe ? 1 : 0), derive = (de: number) => 1 + 0.06 * entre(t, de, i < V.length - 1 ? V[i + 1].dep : fin);
	if (t >= v.arr) { const z = v.b.z * derive(v.arr); return {...v.b, z, globe: G(v.b), k: 0, dx: 0, s: 1, i, R: rayon(z, v.b.lat)}; }
	const u = entre(t, v.dep, v.arr), s = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(2 - 2 * u, 3) / 2, [lon, lat] = v.voie(s), za = v.a.z * (i ? 1.06 : 1), ra = Math.log(rayon(za, v.a.lat)), rb = Math.log(rayon(v.b.z, v.b.lat));
	const creux = v.long ? Math.max(0, (ra + rb) / 2 - Math.log(415)) : 0, R = Math.exp(ra + (rb - ra) * s - creux * Math.sin(Math.PI * s));
	const globe = v.long ? Math.max(G(v.a) * (1 - doux((s - 0.5) * 4)), G(v.b) * doux((s - 0.25) * 4), doux((s - 0.05) / 0.14) * (1 - doux((s - 0.81) / 0.14))) : G(v.a) + (G(v.b) - G(v.a)) * doux((s - 0.25) * 2);
	const dx = mxSat(v.b.lon) - mxSat(v.a.lon);
	return {lon, lat, z: R * 2 * Math.PI * Math.cos(lat * RAD), globe, k: Math.sin(Math.PI * s), dx: Math.sign(dx) * Math.min(1, Math.abs(dx) * 30), s, i, R};
};
/** un pays dessiné : son ombre au sol, son épaisseur, sa couleur qui se répand depuis l'épingle, son contour qui se trace */
const dessinerPays = (c: CanvasRenderingContext2D, d: string, couleur: string, o: {plein: number; vif: number; trace: number; haut: number; ax: number; ay: number; t: number}) => {
	const p = new Path2D(d);
	if (o.haut > 0.5) {
		c.save(); c.translate(o.haut * 0.5, o.haut * 1.1); c.fillStyle = 'rgba(0,6,20,.42)'; c.fill(p); c.restore();
		c.fillStyle = mele(couleur, '#061024', 0.5); for (let h = 0; h < o.haut; h += 3) { c.save(); c.translate(0, -h); c.fill(p); c.restore(); }
	}
	c.save(); c.translate(0, -o.haut);
	if (o.plein > 0) {
		c.save(); if (o.plein < 1) { c.clip(p); c.beginPath(); c.arc(o.ax, o.ay, 1500 * o.plein * o.plein, 0, Math.PI * 2); } c.globalAlpha = 0.56 + 0.32 * o.vif; c.fillStyle = couleur; if (o.plein < 1) c.fill(); else c.fill(p); c.restore();
		if (o.vif > 0.05) { c.save(); c.clip(p); const x = o.ax - 700 + ((o.t * 0.42) % 1) * 1500, g = c.createLinearGradient(x - 160, 0, x + 160, 90); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${0.34 * o.vif})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 1080, 1920); c.restore(); }
	}
	c.strokeStyle = '#fff'; c.lineJoin = 'round'; c.globalAlpha = (0.6 + 0.4 * o.vif) * Math.min(1, o.trace * 4); c.lineWidth = 2.4 + 2.2 * o.vif + 5 * (o.trace < 1 ? 1 - o.trace : 0);
	if (o.trace < 1) c.setLineDash([2600 * o.trace, 9000]); c.stroke(p); c.setLineDash([]); c.restore(); c.globalAlpha = 1;
};

const Fil: React.FC<{x0: number; y0: number; x: number; y: number; k: number; dt: number; e: number}> = ({x0, y0, x, y, k, dt, e}) => {
	const vx = x - x0, vy = y - y0, l = Math.hypot(vx, vy) || 1, a = 46 * Math.exp(-dt * 3.6) * Math.sin(dt * 26) + 7 * Math.sin(dt * 1.7), mx = (x0 + x) / 2 - (vy / l) * a, my = (y0 + y) / 2 + (vx / l) * a;
	return <><path d={`M${x0},${y0}Q${mx},${my} ${x},${y}`} fill="none" stroke="rgba(0,10,30,.38)" strokeWidth={9 * e + 4} strokeLinecap="round" opacity={k} /><path d={`M${x0},${y0}Q${mx},${my} ${x},${y}`} fill="none" stroke="#fff" strokeWidth={5.5 * e + 2} strokeLinecap="round" opacity={0.96 * k} /></>;
};
/** tout le voyage, de la première image à la question finale. `question` = le moment où la voix la pose ; `texte` = ce qu'on lit alors ; `titre` = les
 *  lignes du titre permanent (comme TitreSujetSat) ; les crédits de la carte et des images vont dans la description. */
export const VoyageSat: React.FC<{couches: Record<string, CoucheSat>; etapes: EtapeSat[]; question: number; fin: number; texte?: string; titre: [string, string][]; couleurTitre?: string}> = ({couches, etapes, question, fin, texte = 'ET CHEZ TOI ?', titre, couleurTitre = '#e8314a'}) => {
	const f = useCurrentFrame(), t = f / FPS, avecGlobe = useMemo(() => Object.values(couches).some((b) => b.x1 - b.x0 > 0.99), [couches]);
	const plan = useMemo(() => planDeVol(etapes, question, avecGlobe), [etapes, question, avecGlobe]), geos = useMemo(() => etapes.map((e) => PAYS_GEO.find((p) => p.properties?.name === e.geo)), [etapes]);
	const uF = t - plan.depF, kF = uF <= 0 ? 0 : 1 - Math.pow(1 - borne(uF / 1.7), 3), final = uF > 0;
	const V = vueA(plan.vols, Math.min(t, plan.depF), plan.depF);
	// la fin : on recule jusqu'à voir la Terre entière, qui tourne sur elle-même
	const lon = V.lon - (final && avecGlobe ? 50 * Math.max(0, uF - 0.2) + 14 * kF : 0), lat = V.lat + (16 - V.lat) * kF, R = Math.exp(Math.log(V.R) + (Math.log(avecGlobe ? 372 : Math.max(420, V.R * 0.4)) - Math.log(V.R)) * kF), cyV = CY + (950 - CY) * kF;
	const g = final && avecGlobe ? Math.max(V.globe, doux((kF - 0.12) / 0.4)) : V.globe, z = R * 2 * Math.PI * Math.cos(lat * RAD), globe: VueGlobe = {lon, lat, R, cx: 540, cy: cyV};
	const zPlat = Math.max(z, 2050), cam: CamSat = {x: mxSat(lon), z: zPlat, y: Math.min(Math.max(mySat(lat), CY / zPlat), 1 - (1920 - CY) / zPlat)};

	const [peau, setPeau] = useState<Peau | null>(null), refP = useRef<HTMLCanvasElement>(null), travail = useRef<HTMLCanvasElement | null>(null), attente = useRef<number | null>(null);
	const besoin = g > 0.004;
	if (besoin && !peau && attente.current === null) attente.current = delayRender('Clap prépare le globe', {timeoutInMilliseconds: 120000});
	useEffect(() => {
		if (!besoin || peau) return; let vivant = true;
		preparer(couches).then((p) => { if (vivant) setPeau(p); }).catch((e) => { throw e; });
		return () => { vivant = false; };
	}, [besoin, couches]);
	const platProj = geoMercator().scale(cam.z / (2 * Math.PI)).translate([540 - (cam.x - 0.5) * cam.z, CY - (cam.y - 0.5) * cam.z]).clipExtent([[-60, -160], [1140, 2080]]);
	const rondProj = geoOrthographic().rotate([-lon, -lat]).translate([540, cyV]).scale(R).clipAngle(90).precision(0.6);
	const rond = g > 0.5, aplomb = (lo: number, la: number): [number, number] => (rond ? (rondProj([lo, la]) as [number, number]) : [540 + (mxSat(lo) - cam.x) * cam.z, CY + (mySat(la) - cam.y) * cam.z]);
	// chaque pays : il s'allume au mot, se soulève tant qu'on est dessus, puis se repose et se calme ; à la fin, tous se rallument
	const etats = etapes.map((e, i) => {
		const ici = i === 0 ? 1 : borne((t - e.t + 0.25) / 0.55), quitte = borne((t - plan.sorties[i]) / 0.4), rallume = final ? borne((uF - 0.5 - i * 0.05) / 0.3) : 0;
		return {ici, vif: Math.max(ici * (1 - 0.8 * quitte), rallume), haut: (i === 0 && t < 0.4 ? 1 : pose((t - e.t - 0.12) / 0.5)) * (1 - doux(quitte)) * (rond ? 9 : 15) + rallume * (1 - doux((uF - 0.9 - i * 0.05) / 0.5)) * 12, dt: t - e.t};
	});
	useLayoutEffect(() => {
		const c = refP.current?.getContext('2d'); if (!c) return; c.clearRect(0, 0, 1080, 1920);
		if (besoin) {
			if (!peau) return; c.globalAlpha = 1; espace(c, globe, t); travail.current = travail.current || toile(8, 8); peindreGlobe(c, travail.current, peau, globe, V.k > 0.15 && !final ? 0.5 : R > 700 ? 0.8 : 1);
		}
		const chemin = geoPath(rond || besoin ? rondProj : platProj);
		const peindre = (ch: typeof chemin) => etapes.map((e, i) => ({e, i, o: etats[i]})).filter((x) => x.o.ici > 0 && geos[x.i]).sort((a, b) => a.o.haut - b.o.haut).forEach(({e, i, o}) => {
			const d = ch(geos[i]) || ''; if (!d) return; const [ax, ay] = ch === chemin && besoin ? (rondProj([e.lon, e.lat]) as [number, number]) : [540 + (mxSat(e.lon) - cam.x) * cam.z, CY + (mySat(e.lat) - cam.y) * cam.z];
			dessinerPays(c, d, e.couleur, {plein: i === 0 ? 1 : borne((o.dt + 0.1) / 0.6), vif: o.vif, trace: i === 0 ? 1 : o.ici, haut: o.haut, ax, ay, t});
		});
		peindre(chemin); if (besoin) lumiereGlobe(c, globe);
		// le trajet du vol : des tirets et un petit avion
		if (V.k > 0.02 && !final && V.i > 0) {
			const v = plan.vols[V.i], pr = besoin ? rondProj : platProj, P: ([number, number] | null)[] = []; for (let j = 0; j <= 48; j++) { const [lo, la] = v.voie(j / 48); P.push(besoin && (Math.sin(la * RAD) * Math.sin(lat * RAD) + Math.cos(la * RAD) * Math.cos(lat * RAD) * Math.cos((lo - lon) * RAD)) < 0.05 ? null : (pr([lo, la]) as [number, number])); }
			const o = Math.min(1, V.k * 3); c.lineCap = 'round'; c.strokeStyle = '#fff'; c.lineWidth = 6; c.setLineDash([4, 17]); c.globalAlpha = 0.95 * o; c.beginPath(); let suite = false; P.forEach((p, j) => { if (!p || j / 48 > V.s) { suite = false; return; } if (suite) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); suite = true; }); c.stroke(); c.setLineDash([]);
			const p = pr(v.voie(V.s)) as [number, number], q = pr(v.voie(Math.min(1, V.s + 0.02))) as [number, number];
			if (p && q) { const e = 1.15 + 0.7 * V.k; for (const ombre of [1, 0]) { c.save(); c.translate(p[0] + ombre * 26 * V.k, p[1] + ombre * 46 * V.k); c.rotate(Math.atan2(q[1] - p[1], q[0] - p[0])); c.scale(e, e); c.globalAlpha = o * (ombre ? 0.35 : 1); c.fillStyle = ombre ? '#000' : '#fff'; c.beginPath(); c.moveTo(34, 0); c.quadraticCurveTo(30, -5, 20, -5); c.lineTo(8, -5); c.lineTo(-8, -31); c.lineTo(-16, -31); c.lineTo(-8, -5); c.lineTo(-22, -5); c.lineTo(-29, -14); c.lineTo(-35, -14); c.lineTo(-31, 0); c.lineTo(-35, 14); c.lineTo(-29, 14); c.lineTo(-22, 5); c.lineTo(-8, 5); c.lineTo(-16, 31); c.lineTo(-8, 31); c.lineTo(8, 5); c.lineTo(20, 5); c.quadraticCurveTo(30, 5, 34, 0); c.fill(); c.restore(); } }
			c.globalAlpha = 1;
		}
		if (attente.current !== null && peau) { continueRender(attente.current); attente.current = null; }
	});

	const kI = final ? 0 : V.k * (1 - g), toutes = useMemo(() => etapes.flatMap((e) => e.choses), [etapes]), anneaux = toutes.length > 14 ? 2 : 1;
	const orbites = final && avecGlobe ? toutes.map((b, n) => {   // les choses en orbite autour de la Terre : devant, elles passent en grand ; derrière, la Terre les cache
		const q = n % anneaux, m = Math.floor(n / anneaux), N = Math.ceil(toutes.length / anneaux), an = (m / N) * Math.PI * 2 + t * (q ? -0.62 : 0.55) + q * 0.2, pr = Math.sin(an), pente = q ? 0.2 : -0.16, e = ressort(uF, 0.55 + n * 0.035, 140, 13);
		const X = Math.cos(an) * 474 * (0.6 + 0.4 * Math.min(1, e)), Y = pr * 126 + X * pente + (q ? 34 : -30);
		return {b, x: 540 + X, y: 950 + Y, pr, l: (N > 9 ? 186 : 226) * (0.7 + 0.32 * pr) * Math.min(1.1, e)};
	}) : [];
	const pastille = (o: (typeof orbites)[number], n: number) => (o.l < 4 ? null : <div key={n} style={{position: 'absolute', left: o.x - o.l / 2, top: o.y - o.l * 0.4, width: o.l, height: o.l * 0.8, display: 'flex', alignItems: 'center', justifyContent: 'center', filter: o.pr < 0 ? `brightness(${(0.72 + 0.28 * (1 + o.pr)).toFixed(2)})` : undefined}}><Img src={media(`medias/logos/${o.b.image}.png`)} style={{maxWidth: '100%', maxHeight: '100%', objectFit: 'contain'}} /></div>);
	const kQ = ressort(t, question, 210, 17);
	return (
		<AbsoluteFill style={{background: '#07142e', overflow: 'hidden'}}>
			<PenteSat k={kI} dx={V.dx} cy={CY}>
				{g < 0.996 && <FondSatellite couches={couches} cam={cam} cy={CY} fond="#0a3d78" />}
				{!besoin && <canvas ref={refP} width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}} />}
			</PenteSat>
			{besoin && <canvas ref={refP} width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: Math.min(1, g)}} />}
			<HorizonSat k={kI} />
			{!final && etapes.map((e, i) => {
				const o = etats[i], parti = entre(t, plan.sorties[i], plan.sorties[i] + 0.26); if (o.ici <= 0 || parti >= 1 || t < plan.vols[i].arr - 0.45) return null;
				const [ax, ay0] = aplomb(e.lon, e.lat), ay = ay0 - o.haut, ech = Math.max(0.24, Math.min(1, z / e.z)), [L0, P] = places(e.choses.length), kN = i === 0 && t < 0.5 ? 1 : ressort(t, e.t, 230, 13);
				return (
					<React.Fragment key={e.geo}>
						<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
							{e.choses.map((b, j) => { const tm = plan.montre[i][j], u = (t - tm) / 0.7; return u > 0 && u < 1 ? <circle key={j} cx={ax} cy={ay} r={20 + 150 * pose(u)} fill="none" stroke="#fff" strokeWidth={12 * (1 - u)} opacity={(1 - u) * (1 - parti)} /> : null; })}
							{e.choses.map((b, j) => { const tm = plan.montre[i][j], k = Math.min(1, ressort(t, tm, 170, 13)) * (1 - parti); if (k <= 0.001) return null; const l = L0 * ech, x = borne(ax + P[j][0] * ech, l / 2 + 20, 1060 - l / 2), y = Math.max(HAUT + l * 0.4, ay + P[j][1] * ech); return <Fil key={'f' + j} x0={ax} y0={ay} x={ax + (x - ax) * k} y={ay + (y - ay) * k} k={k} dt={t - tm} e={ech} />; })}
							<circle cx={ax} cy={ay} r={(17 * ech + 4) * (1 - parti)} fill="#fff" stroke="#141414" strokeWidth={6} />
						</svg>
						{e.choses.map((b, j) => {
							const tm = plan.montre[i][j], dt = t - tm, k = ressort(t, tm, 170, 11) * (1 - parti); if (k <= 0.001) return null;
							const l = L0 * ech, x = borne(ax + P[j][0] * ech, l / 2 + 20, 1060 - l / 2), y = Math.max(HAUT + l * 0.4, ay + P[j][1] * ech), kp = Math.min(1.06, k);
							return (
								<div key={j} style={{position: 'absolute', left: ax + (x - ax) * kp - l / 2, top: ay + (y - ay) * kp - l * 0.4 + 6 * Math.sin(t * 1.7 + j * 2), width: l, height: l * 0.8, display: 'flex', alignItems: 'center', justifyContent: 'center', willChange: 'transform',
									transform: `scale(${(0.12 + 0.88 * k).toFixed(4)}) rotate(${((j % 2 ? 1 : -1) * 4 + 11 * Math.exp(-dt / 0.32) * Math.sin(dt * 17) + Math.sin(t * 1.3 + j) * 1.1 - 26 * Math.max(0, 1 - k)).toFixed(3)}deg)`}}>
									<Img src={media(`medias/logos/${b.image}.png`)} style={{maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block'}} />
									{b.titre && <div style={{position: 'absolute', left: '50%', bottom: -26, transform: 'translateX(-50%) rotate(2deg)', background: '#141414', color: '#fff', fontFamily: BRICOLAGE, fontWeight: 800, fontSize: Math.max(26, 40 * ech), lineHeight: 1, padding: '8px 18px 11px', borderRadius: 14, whiteSpace: 'nowrap'}}>{b.titre}</div>}
								</div>
							);
						})}
						<div style={{position: 'absolute', left: borne(ax, 230, 850), top: ay + 74 * ech, transform: `translate(-50%, 0) scale(${(kN * (1 - parti) * (0.55 + 0.45 * ech)).toFixed(3)}) rotate(${(-2 - 10 * (1 - Math.min(1, kN))).toFixed(2)}deg)`, background: '#fff', color: '#141414', border: '6px solid #141414', borderRadius: 18, padding: '8px 26px 13px', fontFamily: BRICOLAGE, fontWeight: 800, fontSize: e.nom.length > 12 ? 50 : 62, lineHeight: 1, whiteSpace: 'nowrap', boxShadow: '0 10px 24px rgba(0,0,0,.4)'}}>{e.nom}</div>
					</React.Fragment>
				);
			})}
			{orbites.length > 0 && <AbsoluteFill style={{maskImage: `radial-gradient(circle at 540px ${cyV}px, transparent ${R - 1}px, #000 ${R}px)`, WebkitMaskImage: `radial-gradient(circle at 540px ${cyV}px, transparent ${R - 1}px, #000 ${R}px)`}}>{orbites.filter((o) => o.pr < 0).map(pastille)}</AbsoluteFill>}
			{orbites.filter((o) => o.pr >= 0).sort((a, b) => a.pr - b.pr).map(pastille)}
			<TitreSujetSat t={t} lignes={titre} fond={couleurTitre} fin={question} />
			{kQ > 0.001 && (
				<AbsoluteFill style={{alignItems: 'center', paddingTop: 212}}>
					<div style={{transform: `scale(${(kQ * (1 + 0.018 * Math.sin(t * 5))).toFixed(4)}) rotate(${(-2 - 8 * (1 - Math.min(1, kQ))).toFixed(2)}deg)`, background: couleurTitre, border: '8px solid #fff', borderRadius: 54, padding: '14px 46px 22px', boxShadow: '0 16px 40px rgba(0,0,0,.5)', maxWidth: 980, textAlign: 'center', fontFamily: BRICOLAGE, fontWeight: 800, fontSize: Math.min(92, Math.max(62, Math.round(1500 / texte.length))), color: '#fff', lineHeight: 1.02}}>{texte}</div>
				</AbsoluteFill>
			)}
		</AbsoluteFill>
	);
};
