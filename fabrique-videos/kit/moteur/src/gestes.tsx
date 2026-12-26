// Les gestes d'un dessin écrit à la main (3.34). Dans plans.tsx : import {Arrive, Choc, Vitesse, arc} from '../gestes'.
// Tout est en SVG : ces éléments se posent dans un <Plan>, un <PlanBh>, un <PlanPeur>… `t` = le temps que donne le <Plan> ; dans les autres
// formats, on ne l'écrit pas : c'est le temps depuis le début du plan. Seul <TitreHaut> se pose à côté du plan :
// () => <><Plan …>…</Plan><TitreHaut texte="…" /></>.
import React from 'react';
import {hasard} from './decors';
import {useCurrentFrame} from 'remotion';
import {borne, doux, file, motsColles, motsForts, pose, rebond, useTempsFilm} from './vie';
import {ACCENT, POLICE_TITRE} from './identite';
import {Argile} from './pate';
import {largeurDe, lch, melange, usePolice} from './relief';
import {UNIV} from './univers';
import {useT} from './formats/base';

export {borne, doux, file, pose, rebond, mele, voile, roulement, repos, secousse, Eclat, Rayons, TitreVivant, useTempsFilm, useDureePlan} from './vie';
export {hasard} from './decors';

const n1 = (x: number) => x.toFixed(1), n3 = (x: number) => x.toFixed(3), useTemps = (t?: number) => { const plan = useT(); return t ?? plan; };
export type De = 'zoom' | 'bas' | 'haut' | 'gauche' | 'droite' | 'tombe' | 'pousse';
/**
 * Un élément qui arrive avec un vrai geste, puis qui vit. `a` = son moment (celui du mot qui le dit) ; `de` = d'où il vient : `tombe`
 * (de plus en plus vite, il s'écrase un peu en touchant le sol), `pousse` (il sort du sol), `gauche`, `droite`, `haut`, `bas`, `zoom` ;
 * (`x`, `y`) = son point d'appui (ses pieds s'il est posé) ; `n` = son rang dans une série (0,08 s d'écart, et son balancement à lui) ;
 * `fin` = il repart par où il est venu ; `vie` = 0 pour un élément qui ne respire pas.
 */
export const Arrive: React.FC<{t?: number; a?: number; de?: De; x?: number; y?: number; n?: number; fin?: number; vie?: number; loin?: number; children: React.ReactNode}> = ({t: tp, a = 0, de = 'zoom', x = 540, y = 900, n = 0, fin, vie = 1, loin = 900, children}) => {
	const t = useTemps(tp);
	const u = t - a - n * 0.08, s = fin === undefined ? 0 : file((t - fin - n * 0.04) / 0.3);
	if (u < 0 || s >= 1) return null;
	const pied = de === 'tombe' || de === 'pousse', T = t + n * 1.7;
	let dx = 0, dy = 0, r = 0, sx = 1, sy = 1;
	if (de === 'tombe') {
		const chute = 0.27, v = u - chute, k = v < 0 ? 0 : Math.exp(-v * 7.5) * Math.cos(v * 20);
		dy = u < chute ? -(1 - (u / chute) ** 2) * (loin + 300) : 0;
		sy = u < chute ? 1.12 : 1 - 0.28 * k; sx = u < chute ? 0.93 : 1 + 0.2 * k;
	} else if (de === 'pousse') {
		const k = rebond(u / 0.5, 2.3); sy = Math.max(0.01, k); sx = 0.6 + 0.4 * pose(u / 0.4);
	} else if (de === 'zoom') {
		const k = rebond(u / 0.42, 2.4); sx = sy = 0.25 + 0.75 * k; r = (1 - k) * (n % 2 ? 9 : -9);
	} else {
		const k = rebond(u / 0.55, 1.15), sens = de === 'gauche' || de === 'haut' ? -1 : 1;
		if (de === 'gauche' || de === 'droite') { dx = sens * (1 - k) * loin; r = sens * (1 - k) * 9; } else dy = sens * (1 - k) * loin;
	}
	// posé, il vit : il respire et se balance ; ce qui touche le sol garde les pieds dessus
	const calme = vie * doux((u - 0.4) / 0.6);
	sy *= 1 + 0.012 * Math.sin(T * 2.3) * calme; sx *= 1 - 0.006 * Math.sin(T * 2.3) * calme; r += (pied ? 0.7 : 1.3) * Math.sin(T * 1.1) * calme;
	if (!pied) { dy += 7 * Math.sin(T * 1.5) * calme; dx += 3 * Math.sin(T * 0.9 + 1) * calme; }
	if (s > 0) { if (de === 'gauche' || de === 'droite') dx += (de === 'gauche' ? -1 : 1) * loin * s; else if (de === 'haut' || de === 'tombe') dy -= (loin + 300) * s; else if (de === 'bas') dy += loin * s; else { sx *= 1 - s; sy *= 1 - s; } }
	return <g transform={`translate(${n1(x + dx)} ${n1(y + dy)}) rotate(${n3(r)}) scale(${n3(sx)} ${n3(sy)}) translate(${n1(-x)} ${n1(-y)})`}>{children}</g>;
};

/** ce qui touche le sol ou frappe : des boules de poussière partent sur les côtés puis fondent, des bâtonnets éclatent (`a` = le moment du choc, `force` 0,5 à 2 ; `poussiere={false}` pour une tape, un appui sur une main) */
export const Choc: React.FC<{t?: number; a: number; x: number; y: number; force?: number; couleur?: string; traits?: boolean; poussiere?: boolean}> = ({t, a, x, y, force = 1, couleur = '#f4ead8', traits = true, poussiere = true}) => {
	const u = useTemps(t) - a; if (u < 0 || u > 0.9) return null;
	const k = pose(u / 0.6);
	return (
		<g>
			{poussiere && Array.from({length: 12}).map((_, i) => { const c = i % 2 ? 1 : -1, l = (70 + 280 * hasard(i + 2)) * force, v = borne(u / 0.12) * (1 - doux((u - 0.2 - 0.2 * hasard(i)) / 0.5)) * (0.55 + 0.75 * hasard(i + 8)) * force; return <ellipse key={i} rx={52} ry={44} fill={couleur} transform={`translate(${n1(x + c * l * k)} ${n1(y - (24 + 86 * hasard(i + 5)) * force * k * (1 - 0.5 * u))}) scale(${n3(Math.max(0.001, v))})`} />; })}
			{traits && u < 0.34 && Array.from({length: 9}).map((_, i) => { const an = Math.PI * (1 + (i + 0.5) / 9), r0 = (70 + 250 * pose(u / 0.3)) * force; return <path key={i} d="M0 0h95" transform={`translate(${n1(x + Math.cos(an) * r0)} ${n1(y + Math.sin(an) * r0 * 0.75)}) rotate(${n1((Math.atan2(Math.sin(an) * 0.75, Math.cos(an)) * 180) / Math.PI)}) scale(${n3(Math.max(0.001, (1 - u / 0.34) * force))} ${n3(force)})`} stroke={couleur} strokeWidth={13} strokeLinecap="round" />; })}
		</g>
	);
};

/** ne dessine plus rien (les halos derrière les choses ont été retirés) : gardé pour les vidéos déjà écrites */
export const Lueur: React.FC<{t?: number; x?: number; y?: number; r?: number; couleur?: string; force?: number}> = () => null;

/** les traits de vitesse derrière ce qui file ou qui tombe : `angle` = la direction du mouvement en degrés (0 = vers la droite, 90 = vers le bas) */
export const Vitesse: React.FC<{t?: number; x: number; y: number; angle?: number; largeur?: number; longueur?: number; nombre?: number; couleur?: string; force?: number}> = ({t: tp, x, y, angle = 90, largeur = 420, longueur = 300, nombre = 11, couleur = '#ffffff', force = 1}) => {
	const t = useTemps(tp);
	return (
		<g transform={`translate(${n1(x)} ${n1(y)}) rotate(${angle})`} opacity={force}>
			{Array.from({length: nombre}).map((_, i) => { const p = (t * (2.6 + 1.8 * hasard(i + 3)) + hasard(i)) % 1, l = longueur * (0.35 + 0.65 * hasard(i + 6)); return <path key={i} d={`M${n1(-140 - longueur * 1.6 * p)} ${n1((i / (nombre - 1) - 0.5) * largeur)}h${n1(-l)}`} stroke={couleur} strokeWidth={n1((5 + 7 * hasard(i + 9)) * Math.sin(Math.PI * p))} strokeLinecap="round" data-argile="plat" />; })}
		</g>
	);
};

/** la trajectoire d'un saut ou d'un lancer : au temps `t`, la position et l'inclinaison entre `p0` et `p1`, en passant `haut` pixels au-dessus */
export const arc = (t: number, a: number, duree: number, p0: [number, number], p1: [number, number], haut = 300) => {
	const u = borne((t - a) / duree), x = p0[0] + (p1[0] - p0[0]) * u, y = p0[1] + (p1[1] - p0[1]) * u - 4 * haut * u * (1 - u);
	return {x, y, r: u <= 0 || u >= 1 ? 0 : Math.atan2(p1[1] - p0[1] - 4 * haut * (1 - 2 * u), p1[0] - p0[0] || 1e-6) * 180 / Math.PI, u};
};

/** où tombe chaque mot d'un titre : la plus grande taille qui tient, des lignes équilibrées, jamais un mot coupé de sa ponctuation */
export const poserTitre = (M: string[], max: number, l: number, lignes: number) => {
	const G = motsColles(M), g: number[][] = M.reduce<number[][]>((L, _, i) => { if (G[i]) L[L.length - 1].push(i); else L.push([i]); return L; }, []), w = M.map((m) => largeurDe(m, POLICE_TITRE, 100) / 100), esp = 0.26;
	const lg = g.map((x) => x.reduce((s, i) => s + w[i], 0) + esp * (x.length - 1)), ranger = (px: number, b: number) => { const R: number[][] = [[]]; let x = 0; lg.forEach((v, i) => { const plus = x ? x + (esp + v) * px : v * px; if (x && plus > b) { R.push([i]); x = v * px; } else { R[R.length - 1].push(i); x = plus; } }); return R; };
	let px = max; for (; px > 40; px -= 2) if (Math.max(...lg) * px <= l && ranger(px, l).length <= lignes) break;
	// même nombre de lignes, la plus longue la plus courte possible
	let R = ranger(px, l); for (let b = l; b > Math.max(...lg) * px; b -= 12) { const Q = ranger(px, b); if (Q.length > R.length) break; R = Q; }
	return {px, L: R.map((r) => { const total = (r.reduce((s, i) => s + lg[i], 0) + esp * (r.length - 1)) * px; let x = -total / 2; return r.flatMap((i) => g[i]).map((i) => { const o = {i, x: x + (w[i] * px) / 2, l: w[i] * px}; x += (w[i] + esp) * px; return o; }); })};
};
/** le bas d'un titre de `TitreHaut`, en pixels : ce qui vient dessous ne le touche jamais */
export const basTitre = (texte: string, taille = 104, y = 205) => { const nu = texte.replace(/\*/g, ''), {px, L} = poserTitre(nu.split(/\s+/).filter(Boolean), Math.min(taille, nu.length > 30 ? 84 : 200), 930, nu.length > 24 ? 3 : 2); return y + L.length * px * 1.17; };
/** le titre d'un plan dessiné, posé devant lui et fixe à l'écran, en lettres de pâte : les mots arrivent un par un, ceux entre astérisques prennent
 *  la couleur vive et un trait dessous (« SANS *RIEN* TOUCHER »). `a` et `fin` : son arrivée et son départ, en secondes depuis le début du plan.
 *  `plaque` : la couleur d'une plaque modelée derrière lui, quand le décor est clair ou chargé */
export const TitreHaut: React.FC<{texte: string; sous?: string; a?: number; fin?: number; y?: number; taille?: number; couleur?: string; vive?: string; plaque?: string}> = ({texte, sous, a = 0, fin, y = 205, taille = 104, couleur = '#fff', vive = ACCENT, plaque}) => {
	usePolice(POLICE_TITRE);
	const f = useCurrentFrame() / 30, film = useTempsFilm(), s = fin === undefined ? 0 : file((f - fin) / 0.22); if (f < a - 1e-6 || s >= 1) return null;
	const nu = texte.replace(/\*/g, ''), M = nu.split(/\s+/).filter(Boolean), F = motsForts(M, [...texte.matchAll(/\*([^*]+)\*/g)].map((m) => m[1])), {px, L} = poserTitre(M, Math.min(taille, nu.length > 30 ? 84 : 200), 930, nu.length > 24 ? 3 : 2);
	// le premier plan de la vidéo : le titre est déjà écrit en entier à l'image 0 (c'est elle qu'on voit avant de lancer)
	const t = f - a + (film - f < 0.02 && a < 0.32 ? 1 + M.length * 0.055 : 0), clair = lch(couleur)[0] > 0.6, bord = plaque ? melange(plaque, clair ? '#120a24' : '#ffffff', 0.5) : clair ? '#1d1433' : '#fff8ea', h = px * 1.17, H = L.length * h, b = borne((t - 0.3) / 0.3);
	const large = Math.max(...L.map((r) => r[r.length - 1].x + r[r.length - 1].l / 2 - r[0].x + r[0].l / 2)) + 100, kp = rebond((t + 0.06) / 0.4, 1.7);
	return (
		<Argile fixe viewBox={`-540 -40 1080 ${n1(H + 150)}`} largeur={1080} hauteur={H + 150} ombre={0.5} style={{left: 0, top: y - 40, pointerEvents: 'none', transform: s ? `translateY(${n1(-160 * s)}px)` : undefined, opacity: 1 - s}}>
			{plaque && <g transform={`translate(0 ${n1(H / 2)}) scale(${n3(0.5 + 0.5 * kp)}) rotate(${n3((1 - kp) * -5)})`}><rect x={n1(-large / 2)} y={n1(-H / 2 - 24)} width={n1(large)} height={n1(H + 56)} rx={46} fill={plaque} /></g>}
			{L.map((l, r) => l.map(({i, x, l: w}) => {
				const u = t - i * 0.055; if (u < 0) return null;
				const k = rebond(u / 0.42, 1.9), Y = r * h + px * 0.92, fort = F.has(i), q = doux((u - 0.28) / 0.35);
				return <g key={i} transform={`translate(${n1(x)} ${n1(Y + (1 - k) * px * 0.5)}) rotate(${n3((1 - k) * (i % 2 ? 7 : -7))}) scale(${n3(0.3 + 0.7 * k)})`}>
					{fort && q > 0 && <path d={`M${n1(-w * 0.5)} ${n1(px * 0.17)}q${n1(w * 0.5 * q)} ${n1(-px * 0.07)} ${n1(w * q)} ${n1(-px * 0.02)}`} stroke={melange(vive, '#7a2a10', 0.28)} strokeWidth={n1(px * 0.1)} strokeLinecap="round" fill="none" />}
					<text x={0} y={0} textAnchor="middle" fontFamily={POLICE_TITRE} fontSize={px} fill={fort ? vive : couleur} stroke={bord} strokeWidth={n1(px * (plaque ? 0.09 : 0.15))} strokeLinejoin="round" style={{paintOrder: 'stroke'}}>{M[i]}</text>
				</g>; }))}
			{sous && b > 0 && (() => { const w = largeurDe(sous, 'Inter, sans-serif', 42, 800) + 64; return <g transform={`translate(0 ${n1(H + 48)}) scale(${n3(0.4 + 0.6 * rebond(b, 1.6))})`}><rect x={n1(-w / 2)} y={-38} width={n1(w)} height={76} rx={38} fill={bord} /><text x={0} y={15} textAnchor="middle" fontFamily="Inter, sans-serif" fontWeight={800} fontSize={42} fill={couleur} data-argile="plat">{sous}</text></g>; })()}
		</Argile>
	);
};
