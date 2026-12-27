// Le voyage du style « De chaque pays » (chaquepays), d'un seul composant : <VoyageSat> reçoit les pays, leurs choses et les moments de la voix,
// et fait tout le reste. Depuis 3.34, c'est la vraie Terre en relief (../terre.tsx) : un avion vole d'un pays à l'autre au-dessus des montagnes, la
// caméra le suit, prend de la hauteur jusqu'à voir la Terre entière pour un long voyage, puis replonge. Au mot qui le nomme, le pays se soulève en
// bloc, avec ses falaises, et son vrai drapeau se tend sur son relief ; sa plaque se plante devant ; ses choses poussent dessus, au bout d'une tige
// d'acier. À la question finale, tous les pays visités sont soulevés sur la Terre qui tourne, et toutes les choses tournent autour d'elle.
import React, {useEffect, useMemo, useState} from 'react';
import {flushSync} from 'react-dom';
import {AbsoluteFill, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame} from 'remotion';
import {geoDistance, geoInterpolate} from 'd3-geo';
import {entre, FPS, media, ressort} from './base';
import {borne, doux, pose} from '../vie';
import {signaler} from '../absents';
import {CoucheTerre, drapeauDe, ficheDuPays, image, LeveTerre, nomDuPays, plantes, projeter, Terre, VueTerre} from '../terre';
import {Email, email, enLignes, Figurine, figurine, LigneSat, lireCouleur, mat, MotsEmail, MotsEnseigne, NUAGES, ombreDe, peindreEnseigne, pendre, Pinceau, tige} from './planter';
import {BRICOLAGE, usePolicesA} from './trait';

/** une chose du pays : l'autocollant détouré medias/logos/<image>.png, et le moment où la voix la dit ; `titre` = son nom écrit dessous (une chose sans logo) */
export type ChoseSat = {image: string; t: number; titre?: string};
/** un pays : `geo` (son nom en français, ou en anglais comme dans world-atlas), le moment où la voix le nomme, ses choses. Clap connaît le reste : son nom,
 *  son centre, sa taille, son drapeau. `nom`, `lon`, `lat`, `z` et `couleur` ne servent qu'à changer quelque chose (un autre nom à l'écran, un autre cadrage) */
export type EtapeSat = {geo: string; t: number; choses: ChoseSat[]; nom?: string; lon?: number; lat?: number; z?: number; couleur?: string};

const RAD = Math.PI / 180, HAUT = 392, MILIEU = 1092, BAS = 1374;   // HAUT : le bas du titre ; MILIEU : le pays ; BAS : rien ne descend sous cette ligne, les sous-titres sont dessous
type Halte = {lon: number; lat: number; e: number};
type Vol = {dep: number; arr: number; a: Halte; b: Halte; d: number; creux: number; est: number; voie: (u: number) => [number, number]};
// les places autour du pays, d'après le nombre de choses : [décalage en x, en y], et leur largeur
const PLACES: Record<number, [number, [number, number][]]> = {
	1: [560, [[0, -450]]], 2: [440, [[-245, -470], [245, -500]]], 3: [336, [[-338, -400], [0, -540], [338, -400]]], 4: [330, [[-225, -545], [235, -530], [-345, -265], [345, -250]]],
	5: [296, [[-352, -520], [0, -556], [352, -520], [-350, -245], [350, -245]]], 6: [286, [[-352, -520], [0, -556], [352, -520], [-356, -262], [0, -285], [356, -262]]],
	8: [238, [[-398, -500], [-134, -560], [134, -560], [398, -500], [-398, -265], [-134, -310], [134, -310], [398, -265]]],
};
const places = (n: number) => PLACES[n] || PLACES[8], COLONNES = [1, 1, 2, 3, 2, 3, 3, 4, 4];
const LOIN = 437, FIN = 432;   // l'échelle où la Terre entière tient à l'écran : en vol, et à la question finale (là, elle laisse la place aux choses qui tournent autour : rien ne sort de l'écran)
/** le plan de vol : la caméra part quand la dernière chose du pays a été vue au moins 1,1 s ; chaque chose surgit au mot qui la nomme,
 *  ou dès que la caméra est arrivée si la voix est allée plus vite qu'elle */
const planDeVol = (E: EtapeSat[], question: number) => {
	const poser = (e: EtapeSat): Halte => { const f = ficheDuPays(e.geo), lat = e.lat ?? f?.c[1] ?? 0; return {lon: e.lon ?? f?.c[0] ?? 0, lat, e: Math.min(60000, e.z ? e.z / (2 * Math.PI * Math.cos(lat * RAD)) : f?.e ?? 2400)}; };
	const vols: Vol[] = [], montre: number[][] = [], sorties: number[] = [], H = E.map(poser); let cam: Halte = {...H[0], e: H[0].e * 0.88}, libre = 0;
	E.forEach((e, i) => {
		const b = H[i], d = geoDistance([cam.lon, cam.lat], [b.lon, b.lat]), duree = d > 0.5 ? 1.9 : d > 0.17 ? 1.2 : 0.9, dep = i ? Math.max(e.t - duree, libre) : -duree;
		if (i) sorties.push(dep - 0.05);
		const m = Math.log(Math.max(LOIN * 0.94, Math.min(cam.e, b.e, 640 / Math.max(0.02, d)))), creux = Math.max(0, (Math.log(cam.e) + Math.log(b.e)) / 2 - m), lo = (b.lon - cam.lon) * RAD;
		const est = Math.sin(Math.atan2(Math.sin(lo) * Math.cos(b.lat * RAD), Math.cos(cam.lat * RAD) * Math.sin(b.lat * RAD) - Math.sin(cam.lat * RAD) * Math.cos(b.lat * RAD) * Math.cos(lo)));
		vols.push({dep, arr: dep + duree, a: cam, b, d, creux, est: i ? est : 0, voie: geoInterpolate([cam.lon, cam.lat], [b.lon, b.lat])});
		const M = e.choses.map((x) => Math.max(x.t, dep + duree - 0.2)); for (let j = 1; j < M.length; j++) M[j] = Math.max(M[j], M[j - 1] + 0.32);
		montre.push(M); libre = (M.length ? M[M.length - 1] : dep + duree) + 1.1; cam = b;
	});
	const depF = Math.max(question - 0.1, libre); sorties.push(depF - 0.3);
	// à la question finale, le globe montre la face où sont les pays du voyage, avec tous leurs drapeaux, jamais un océan vide
	const [x, y, z] = H.reduce(([a, b, c], h) => [a + Math.cos(h.lat * RAD) * Math.cos(h.lon * RAD), b + Math.cos(h.lat * RAD) * Math.sin(h.lon * RAD), c + Math.sin(h.lat * RAD)], [0, 0, 0]), face = {lon: Math.atan2(y, x) / RAD, lat: borne(Math.atan2(z, Math.hypot(x, y)) / RAD, -30, 34)};
	return {vols, montre, sorties, depF, H, face};
};
type Camera = {vue: VueTerre; k: number; s: number; i: number};
/** l'inclinaison et la hauteur du pays à l'écran suivent l'altitude : au ras des montagnes près du sol, de face quand on voit la Terre entière */
const incliner = (e: number, k: number) => { const u = doux((Math.log(e) - Math.log(LOIN * 1.12)) / (Math.log(1900) - Math.log(LOIN * 1.12))); return {pente: 8 + (32 + 15 * k) * u, cy: 975 + (MILIEU - 975) * u}; };
const tourne = (i: number, q: number) => (i % 2 ? 1 : -1) * (7 - 14 * q);
/** où est la caméra à t : au-dessus d'un pays (elle tourne lentement autour) ou en vol (elle suit l'avion, monte et regarde où il va) */
const cameraA = (V: Vol[], t: number, fin: number): Camera => {
	let i = 0; while (i < V.length - 1 && t >= V[i + 1].dep) i++;
	const v = V[i], suite = i < V.length - 1 ? V[i + 1].dep : fin, reste = (w: Vol, n: number, q: number) => ({e: w.b.e * (1 + 0.07 * q), cap: tourne(n, q)});
	if (t >= v.arr) { const {e, cap} = reste(v, i, borne((t - v.arr) / Math.max(1.2, suite - v.arr))); return {vue: {lon: v.b.lon, lat: v.b.lat, e, cap, cx: 540, ...incliner(e, 0)}, k: 0, s: 1, i}; }
	const u = borne((t - v.dep) / (v.arr - v.dep)), s = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(2 - 2 * u, 3) / 2, k = Math.sin(Math.PI * s), [lon, lat] = v.voie(s), A = i ? {e: v.a.e * 1.07, cap: tourne(i - 1, 1)} : {e: v.a.e, cap: tourne(0, 0)}, B = reste(v, i, 0);
	const e = Math.exp(Math.log(A.e) + (Math.log(B.e) - Math.log(A.e)) * s - v.creux * k); return {vue: {lon, lat, e, cap: A.cap + (B.cap - A.cap) * s + 30 * k * v.est, cx: 540, ...incliner(e, k)}, k, s, i};
};

/** tout le voyage, de la première image à la question finale. `question` = le moment où la voix la pose ; `texte` = ce qu'on lit alors ; `titre` = les
 *  lignes du titre permanent ([[texte, couleur], …]). Les cartes de la vidéo (medias/carte, faites par outils/carte.py --pays) se chargent toutes seules ;
 *  leurs crédits vont dans la description. */
export const VoyageSat: React.FC<{couches?: Record<string, CoucheTerre>; etapes: EtapeSat[]; question: number; fin: number; texte?: string; titre: LigneSat[]; couleurTitre?: string}> = ({couches: donnees, etapes, question, fin, texte = 'ET CHEZ TOI ?', titre, couleurTitre = '#e8314a'}) => {
	const f = useCurrentFrame(), t = f / FPS; usePolicesA();
	const E = useMemo(() => etapes.filter((e) => { const ok = !!nomDuPays(e.geo); if (!ok) signaler('pays', e.geo); return ok; }), [etapes]), plan = useMemo(() => planDeVol(E, question), [E, question]);
	const toutes = useMemo(() => E.flatMap((e) => e.choses), [E]), [im, setIm] = useState<Map<string, HTMLImageElement> | null>(null), [couches, setCouches] = useState<Record<string, CoucheTerre>>(donnees || {});
	useEffect(() => {
		const a = delayRender('Clap prépare le voyage', {timeoutInMilliseconds: 120000}); let vivant = true, dit = false; const finir = () => { if (!dit) { dit = true; continueRender(a); } };
		const U: [string, string][] = [...new Set(toutes.map((c) => c.image))].map((n) => [n, media(`medias/logos/${n}.png`)] as [string, string]); U.push(['§avion', staticFile('cartes/avion.webp')]); for (const e of E) { const d = ficheDuPays(e.geo)?.p && drapeauDe(ficheDuPays(e.geo)); if (d) U.push(['§drapeau ' + nomDuPays(e.geo), d]); } for (let i = 1; i < 5; i++) U.push([`§nuage${i - 1}`, staticFile(`cartes/nuage${i}.webp`)]);
		const cartes = donnees ? Promise.resolve(donnees) : fetch(media('medias/carte/couches.json')).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
		Promise.all([Promise.all(U.map(([, u]) => image(u))), cartes, document.fonts?.load(`800 60px ${BRICOLAGE}`, 'ÉAZ')]).then(([L, c]) => { if (vivant) flushSync(() => { setCouches(Object.fromEntries(Object.entries(c as Record<string, CoucheTerre>).filter(([n]) => n[0] !== '_'))); setIm(new Map(U.map(([n], i) => [n, L[i]] as [string, HTMLImageElement]))); }); finir(); }).catch((e) => cancelRender(e));
		return () => { vivant = false; finir(); };
	}, [toutes, E]);

	const uF = t - plan.depF, kF = uF <= 0 ? 0 : 1 - Math.pow(1 - borne(uF / 1.7), 3), final = uF > 0, C = cameraA(plan.vols, Math.min(t, plan.depF), plan.depF), V = C.vue;
	const e = Math.exp(Math.log(V.e) + (Math.log(FIN) - Math.log(V.e)) * kF), tour = ((((plan.face.lon - V.lon + 540) % 360) + 360) % 360) - 180, temps = Math.min(borne(Math.abs(tour) / 55, 1.6, 2.6), Math.max(1.2, fin - plan.depF - 0.2));
	const vue: VueTerre = final ? {lon: V.lon + tour * doux(borne(uF / temps)) + 6 - 6 * Math.max(1, uF), lat: V.lat + (plan.face.lat - V.lat) * kF, e, cap: V.cap! * (1 - kF), cx: 540, pente: V.pente! * (1 - doux(kF * 1.2)), cy: V.cy! + (968 - V.cy!) * kF} : V;
	const ou = projeter(vue);
	// chaque pays : il se soulève au mot qui le nomme, retombe quand on le quitte et garde son drapeau ; à la fin, tous se relèvent
	const leves: LeveTerre[] = [], visites: {pays: string; couleur?: string}[] = [];
	const etats = E.map((x, i) => {
		const dt = t - x.t, monte = i === 0 && t < 0.4 ? 1 : dt < -0.05 ? 0 : ressort(t, x.t - 0.05, 210, 14), quitte = doux((t - plan.sorties[i]) / 0.42), k = i === 0 ? 1 : borne((dt + 0.08) / 0.55), haut = final ? 17 * Math.min(1.15, ressort(uF, 0.45 + i * 0.05, 190, 13)) : 64 * monte * (1 - quitte) * Math.min(1, vue.e / plan.H[i].e);
		if (k >= 1) visites.push({pays: x.geo, couleur: x.couleur}); if (haut > 0.6 || (k > 0 && k < 1)) leves.push({pays: x.geo, haut: Math.max(0, haut), k, couleur: x.couleur});
		return {monte, haut, parti: entre(t, plan.sorties[i], plan.sorties[i] + 0.3), ech: Math.max(0.2, Math.min(1, vue.e / plan.H[i].e))};
	});

	// les choses et la plaque du pays où l'on est
	const debout: {F: Figurine; x: number; y: number; rx: number; ry: number; k: number; e: number; a: number; pli: number}[] = [], noms: {E: Email; x: number; y: number; k: number; a: number; pied: number}[] = [];
	if (im && !final) E.forEach((x, i) => {
		const o = etats[i]; if (o.parti >= 1 || t < plan.vols[i].arr - 0.5) return; const H = plan.H[i], c = ou(H.lon, H.lat, o.haut / vue.e); if (!c) return;
		const [L0, P] = places(x.choses.length), racines = plantes(x.geo, x.choses.map((_, j) => [borne(P[j % P.length][0] / 460, -0.62, 0.62), P[j % P.length][1] < -400 ? -0.18 : 0.12]));
		x.choses.forEach((b, j) => {
			const tm = plan.montre[i][j], dt = t - tm; if (dt < -0.1) return; const F = figurine(b.image, im.get(b.image)!, L0, b.titre, Math.min(L0 * 1.25, 1030 / (COLONNES[x.choses.length] || 4))), r = ou(racines[j][0], racines[j][1], o.haut / vue.e); if (!r) return;
			const pousse = pose((dt + 0.1) / 0.36) * (1 - o.parti), k = ressort(t, tm, 170, 11) * (1 - o.parti), l = Math.max(L0, F.L) * o.ech, bal = 12 * Math.exp(-Math.max(0, dt) / 0.34) * Math.sin(dt * 16) + 1.1 * Math.sin(t * 1.35 + j * 1.9) + (j % 2 ? 1 : -1) * 2.2, cx = borne(c[0] + P[j % P.length][0] * o.ech, l / 2 + 24, 1056 - l / 2), cy = Math.max(HAUT + F.h * 0.5 * o.ech + 8, c[1] + P[j % P.length][1] * o.ech);
			const X = r[0] + (cx - r[0]) * pousse, Y = r[1] + (cy - r[1]) * pousse, d = (r[1] - Y) * Math.sin((bal * 0.32 * Math.PI) / 180); debout.push({F, x: X + d, y: Y, rx: r[0], ry: r[1], k: Math.max(0, k), e: o.ech, a: bal, pli: d * 0.55 + (cx - r[0]) * 0.10});
		});
		const kN = (i === 0 && t < 0.5 ? 1 : ressort(t, x.t, 230, 13)) * (1 - o.parti); if (kN < 0.01) return; const fiche = ficheDuPays(x.geo)!, N = email(enLignes((x.nom || fiche.nom).toUpperCase(), 60, 720, 2, true).map((w) => [w, '#ffffff'] as [string, string]), {taille: 60, fond: '#15357f', large: 780, marge: [46, 14]}), s = ou(fiche.c[0], fiche.b[1], 0), pied = Math.min(BAS, Math.max(c[1] + 150, (s ? s[1] : c[1] + 200) + 34 + N.h));
		noms.push({E: N, x: borne(c[0], N.l / 2 + 30, 1050 - N.l / 2), y: pied - 20 - N.h / 2, k: kN, a: -1.6 - 9 * (1 - Math.min(1.1, kN)), pied});
	});
	debout.sort((a, b) => a.y - b.y);
	const anneaux = toutes.length > 20 ? 3 : toutes.length > 9 ? 2 : 1, orbites = final && im ? toutes.map((b, n) => {   // les choses en orbite autour de la Terre : devant, elles passent en grand ; derrière, la Terre les cache
		const q = n % anneaux, m = Math.floor(n / anneaux), N = Math.ceil((toutes.length - q) / anneaux), sens = q % 2 ? -1 : 1, an = ((m + q / anneaux) / N) * Math.PI * 2 + sens * t * 0.55, pr = Math.sin(an), [pente, dy] = [[[-0.16, 10]], [[-0.3, -110], [0.3, 120]], [[-0.34, -170], [0.06, 40], [0.36, 200]]][anneaux - 1][q], s = ressort(uF, 0.5 + n * 0.03, 140, 13), L = N > 9 ? 190 : anneaux > 1 ? 214 : 232, F = figurine(b.image, im.get(b.image)!, L), l = Math.min(448, 522 - F.l * 0.36) * (0.6 + 0.4 * Math.min(1, s));   // sur les côtés, elles sont à 0,72 de leur taille : à 18 points du bord
		return {F, x: 540 + Math.cos(an) * l, y: 962 + dy + pr * 96 + Math.cos(an) * l * pente, pr, k: (0.72 + 0.3 * pr) * Math.min(1.1, s)};
	}) : [];
	const poser = (g: Pinceau, F: Figurine, x: number, y: number, k: number, a: number) => { g.save(); g.translate(x, y); g.rotate(a * RAD); g.scale(k, k); g.drawImage(F.c, -F.c.width / 2, -F.h / 2 - F.m); g.restore(); };

	const vol = C.k > 0.02 && !final && C.i > 0 ? plan.vols[C.i] : null, arrivee = plan.vols[C.i], tropique = C.i > 0 && t < arrivee.arr ? [C.i - 1, C.i] : [C.i];
	const enseignes = im ? [pendre(t, email(titre, {fond: lireCouleur(couleurTitre), large: 960}), 186, -9, question), pendre(t, email(enLignes(texte, 92, 620, 2).map((x) => [x, '#ffffff'] as [string, string]), {taille: 92, fond: lireCouleur(couleurTitre), large: 960, marge: [54, 24]}), 196, question + 0.1)] : [];
	// les cartes fines du pays que l'on quitte et de celui où l'on va, jamais plus de deux par pays
	const fines = useMemo(() => Object.fromEntries(tropique.flatMap((i) => { const x = (plan.H[i].lon + 180) / 360, r = plan.H[i].lat * RAD, y = (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2; return Object.entries(couches || {}).filter(([, b]) => [0, 1, -1].some((s) => x + s > b.x0 && x + s < b.x1) && y > b.y0 && y < b.y1).sort(([, a], [, b]) => b.l / (b.x1 - b.x0) - a.l / (a.x1 - a.x0)).slice(0, 2); })), [couches, plan, tropique.join()]);
	const dessus = (g: Pinceau) => {
		if (!im) return; const nuage = (n: number) => im.get(`§nuage${n}`)!;
		// les nuages : leur ombre sur le sol, puis eux
		if (!final) for (const pass of [0, 1]) for (const i of tropique) {
			const H = plan.H[i], ech = vue.e / H.e, op = doux((ech - 0.3) / 0.35); if (op <= 0) continue;
			NUAGES.forEach(([x, y, n, l], j) => { const w = nuage((n + i) % 4), X = (x + (x > 0 ? 1 : -1) * 0 + 8 * (t - plan.vols[i].arr)) / H.e, h = (105 + 30 * (j % 3)) / H.e, la = H.lat - (y / H.e) / RAD, lo = H.lon + X / Math.cos(Math.min(80, Math.abs(la)) * RAD) / RAD; if (Math.abs(la) > 82) return; const p = ou(lo + (pass ? 0 : (h * 0.7) / Math.cos(la * RAD) / RAD), la - (pass ? 0 : (h * 0.25) / RAD), pass ? h : 0); if (!p) return; const L = (l * p[2]) / H.e, Hh = (L * w.naturalHeight) / w.naturalWidth; if (p[0] < -L || p[0] > 1080 + L || p[1] < -Hh || p[1] > 1920 + Hh) return; g.globalAlpha = op * (pass ? 0.96 : 0.26); if (pass) g.drawImage(w, p[0] - L / 2, p[1] - Hh * 0.55, L, Hh); else g.drawImage(ombreDe(`nuage${(n + i) % 4}`, w, 320, 170, 0, 0, w.naturalWidth, w.naturalHeight), p[0] - L / 2, p[1] - Hh * 0.3, L, Hh * 0.62); });
		}
		g.globalAlpha = 1;
		// la route de l'avion et son ombre, sur le sol
		let volant: {x: number; y: number; a: number; T: number; n: number; av: number} | null = null;
		if (vol) {
			const av = borne(C.k * 5), N = Math.round(borne(vol.d / 0.05, 14, 40)), P = Array.from({length: N + 1}, (_, j) => ou(...vol.voie(j / N))); g.lineCap = 'round';
			for (const [couleur, dy, l] of [['rgba(3,9,26,.45)', 6, 12], ['#ffffff', 0, 10]] as [string, number, number][]) { g.strokeStyle = couleur; g.globalAlpha = av; g.beginPath(); for (let j = 0; j < N * C.s - 0.6; j++) { const a = P[j], b = P[j + 1]; if (!a || !b || Math.hypot(b[0] - a[0], b[1] - a[1]) > 300) continue; g.moveTo(a[0], a[1] + dy); g.lineTo(a[0] + (b[0] - a[0]) * 0.45, a[1] + dy + (b[1] - a[1]) * 0.45); } g.lineWidth = l; g.stroke(); }
			const [lo, la] = vol.voie(C.s), [l2, b2] = vol.voie(Math.min(1, C.s + 0.01)), [l1, b1] = vol.voie(Math.max(0, C.s - 0.01)), dl = (((l2 - l1 + 540) % 360) - 180) * RAD, cap = Math.atan2(Math.sin(dl) * Math.cos(b2 * RAD), Math.cos(b1 * RAD) * Math.sin(b2 * RAD) - Math.sin(b1 * RAD) * Math.cos(b2 * RAD) * Math.cos(dl)) / RAD - vue.cap!;
			const n = ((Math.round(cap / 15) % 24) + 24) % 24, reste = cap - Math.round(cap / 15) * 15, h = 40 + 130 * C.k, T = 190 + 130 * C.k, sol = ou(lo, la), air = ou(lo, la, h / vue.e);
			if (sol && air) { const o = ombreDe(`avion${n}`, im.get('§avion')!, 256, 256, (n % 6) * 256, Math.floor(n / 6) * 256, 256, 256); g.globalAlpha = 0.4 * av; g.drawImage(o, sol[0] + h * 0.55 - T * 0.42, sol[1] + h * 0.2 - T * 0.32, T * 0.84, T * 0.64); volant = {x: air[0], y: air[1] + 3 * Math.sin(t * 9), a: (reste + 1.5 * Math.sin(t * 5)) * RAD, T, n, av}; }
			g.globalAlpha = 1;
		}
		// les ombres des choses sur la carte
		for (const d of debout) { g.save(); g.transform(1, 0, -0.5, -0.36, d.rx, d.ry); g.globalAlpha = 0.27 * borne(d.k); const k = d.k * d.e; g.drawImage(d.F.o, d.x - d.rx - (d.F.l / 2 + 36) * k, d.y - d.ry - (d.F.h / 2 + 36) * k, (d.F.l + 72) * k, (d.F.h + 72) * k); g.lineWidth = 9 * d.e; g.strokeStyle = '#020a1e'; g.beginPath(); g.moveTo(0, 0); g.lineTo(d.x - d.rx, d.y - d.ry); g.stroke(); g.restore(); }
		// les mâts des pays minuscules : celui où l'on est, et ceux déjà visités
		const plantesLa = new Set<string>(); E.forEach((x, i) => {
			const F = ficheDuPays(x.geo)!, d = F.p ? im.get('§drapeau ' + nomDuPays(x.geo)) : undefined, k = i === 0 && t < 0.5 ? 1 : ressort(t, x.t, 200, 14); if (!d || k < 0.02 || plantesLa.has(x.geo)) return; plantesLa.add(x.geo); const p = ou(F.a[0], F.a[1], etats[i].haut / vue.e); if (!p || p[0] < -300 || p[0] > 1380 || p[1] < -40 || p[1] > 2300) return;
			const u = Math.max(0.27, Math.pow(Math.min(1, vue.e / plan.H[i].e), 0.6)) * (x.choses.length > 3 ? 0.76 : 1); mat(g, d, p[0] + 26 * u, p[1] + 5 * u, u * Math.min(1, 0.4 + 0.6 * k), t, borne(k));
		});
		for (const d of debout) { g.globalAlpha = 1; g.fillStyle = 'rgba(4,8,20,.5)'; g.beginPath(); g.ellipse(d.rx + 3 * d.e, d.ry + 2 * d.e, 17 * d.e, 8 * d.e, 0, 0, 7); g.fill(); tige(g, d.rx, d.ry, d.x, d.y + d.F.h * 0.2 * d.k * d.e, d.e * (0.35 + 0.65 * borne(d.k)), d.pli); if (d.k > 0.02) poser(g, d.F, d.x, d.y, d.k * d.e, d.a); }
		for (const n of noms) { for (const s of [-1, 1]) { const x = n.x + s * n.E.l * 0.3 * n.k; g.fillStyle = 'rgba(4,8,20,.45)'; g.beginPath(); g.ellipse(x + 8, n.pied + 3, 22 * n.k, 7 * n.k, 0, 0, 7); g.fill(); tige(g, x, n.pied, x, n.y, 1.15 * n.k, 0); } g.save(); g.translate(n.x, n.y); g.rotate(n.a * RAD); g.scale(n.k, n.k); g.drawImage(n.E.c, -n.E.c.width / 2, -n.E.c.height / 2); g.restore(); }
		if (vol) {
			if (volant) { g.globalAlpha = volant.av; g.save(); g.translate(volant.x, volant.y); g.rotate(volant.a); g.drawImage(im.get('§avion')!, (volant.n % 6) * 256, Math.floor(volant.n / 6) * 256, 256, 256, -volant.T / 2, -volant.T / 2, volant.T, volant.T); g.restore(); }
			// on traverse les nuages : ils viennent vers nous et passent sur les côtés
			for (const [sx, sy, q, de] of [[-1, -0.42, 0, -0.13], [1, 0.1, 1, 0.02], [-0.8, 0.75, 2, 0.13], [0.9, -0.95, 3, -0.06]]) { const u = (C.s - 0.5 - de) / 0.3; if (Math.abs(u) >= 1) continue; const z = 1 / (1.32 - u), L = 330 * z, w = nuage(q), Hh = (L * w.naturalHeight) / w.naturalWidth; g.globalAlpha = Math.min(1, (1 - Math.abs(u)) * 3.4) * 0.97; g.drawImage(w, 540 + sx * (200 + 330 * z) - L / 2, 930 + sy * (190 + 380 * z) - Hh / 2, L, Hh); }
			g.globalAlpha = 1;
		}
		orbites.filter((o) => o.pr >= 0).sort((a, b) => a.pr - b.pr).forEach((o) => poser(g, o.F, o.x, o.y, o.k, 3 * Math.sin(t * 1.3 + o.x * 0.01)));
		for (const p of enseignes) if (p) peindreEnseigne(g, p);
	};
	return (
		<AbsoluteFill style={{background: '#04070f', overflow: 'hidden'}}>
			{im && <Terre couches={fines} vue={vue} visites={visites} leves={leves} dessus={dessus} derriere={!orbites.length ? undefined : (g) => orbites.filter((o) => o.pr < 0).sort((a, b) => a.pr - b.pr).forEach((o) => poser(g, o.F, o.x, o.y, o.k, 3 * Math.sin(t * 1.3 + o.x * 0.01)))} cle={String(f)} />}
			{debout.map((d, i) => d.F.titre && d.k > 0.5 && <MotsEmail key={i} E={d.F.titre.E} x={d.x} y={d.y} dy={d.F.titre.y} k={d.k * d.e} a={d.a} />)}
			{noms.map((n, i) => n.k > 0.5 && <MotsEmail key={'n' + i} E={n.E} x={n.x} y={n.y} k={n.k} a={n.a} />)}
			{enseignes.map((p, i) => <MotsEnseigne key={'e' + i} p={p} />)}
		</AbsoluteFill>
	);
};
