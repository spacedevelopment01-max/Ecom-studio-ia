// Les gestes d'un dessin écrit à la main (3.34). Dans plans.tsx : import {Arrive, Choc, Lueur, Vitesse, arc} from '../gestes'.
// Tout est en SVG : ces éléments se posent dans un <Plan>, un <PlanBh>, un <PlanPeur>… `t` = le temps que donne le <Plan> ; dans les autres
// formats, on ne l'écrit pas : c'est le temps depuis le début du plan. Seul <TitreHaut> se pose à côté du plan :
// () => <><Plan …>…</Plan><TitreHaut texte="…" /></>.
import React from 'react';
import {hasard} from './decors';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {TitreVivant, borne, doux, file, pose, rebond} from './vie';
import {POLICE_TITRE} from './identite';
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

/** ce qui touche le sol ou frappe : la poussière part sur les côtés, des traits éclatent (`a` = le moment du choc, `force` 0,5 à 2) */
export const Choc: React.FC<{t?: number; a: number; x: number; y: number; force?: number; couleur?: string; traits?: boolean}> = ({t, a, x, y, force = 1, couleur = '#ffffff', traits = true}) => {
	const u = useTemps(t) - a; if (u < 0 || u > 0.9) return null;
	const k = pose(u / 0.6), o = 1 - doux((u - 0.12) / 0.75);
	return (
		<g>
			{Array.from({length: 12}).map((_, i) => { const c = i % 2 ? 1 : -1, l = (60 + 270 * hasard(i + 2)) * force; return <ellipse key={i} cx={n1(x + c * l * k)} cy={n1(y - (18 + 74 * hasard(i + 5)) * force * k * (1 - 0.35 * u))} rx={n1((20 + 44 * hasard(i + 8)) * force * (0.5 + 0.8 * k))} ry={n1((14 + 28 * hasard(i + 8)) * force * (0.5 + 0.8 * k))} fill={couleur} opacity={n3(0.62 * o * (0.5 + 0.5 * hasard(i)))} />; })}
			{traits && u < 0.34 && Array.from({length: 9}).map((_, i) => { const an = Math.PI * (1 + (i + 0.5) / 9), r0 = (70 + 250 * pose(u / 0.3)) * force, l = 95 * (1 - u / 0.34) * force; return <path key={i} d={`M${n1(x + Math.cos(an) * r0)} ${n1(y + Math.sin(an) * r0 * 0.75)}l${n1(Math.cos(an) * l)} ${n1(Math.sin(an) * l * 0.75)}`} stroke={couleur} strokeWidth={n1(11 * force)} strokeLinecap="round" />; })}
		</g>
	);
};

/** une lumière derrière ce qu'il faut regarder (à poser juste avant le sujet) ; elle bat doucement */
export const Lueur: React.FC<{t?: number; x?: number; y?: number; r?: number; couleur?: string; force?: number}> = ({t: tp, x = 540, y = 900, r = 520, couleur = UNIV.lumiere, force = 1}) => {
	const t = useTemps(tp), id = `lueur-${Math.round(x)}-${Math.round(y)}-${Math.round(r)}`;
	return <g><radialGradient id={id}><stop offset="0" stopColor={couleur} stopOpacity={0.75} /><stop offset="0.4" stopColor={couleur} stopOpacity={0.28} /><stop offset="1" stopColor={couleur} stopOpacity={0} /></radialGradient><circle cx={x} cy={y} r={n1(r * (1 + 0.035 * Math.sin(t * 2.4)))} fill={`url(#${id})`} opacity={force} /></g>;
};

/** les traits de vitesse derrière ce qui file ou qui tombe : `angle` = la direction du mouvement en degrés (0 = vers la droite, 90 = vers le bas) */
export const Vitesse: React.FC<{t?: number; x: number; y: number; angle?: number; largeur?: number; longueur?: number; nombre?: number; couleur?: string; force?: number}> = ({t: tp, x, y, angle = 90, largeur = 420, longueur = 300, nombre = 11, couleur = '#ffffff', force = 1}) => {
	const t = useTemps(tp);
	return (
		<g transform={`translate(${n1(x)} ${n1(y)}) rotate(${angle})`} opacity={force}>
			{Array.from({length: nombre}).map((_, i) => { const p = (t * (2.6 + 1.8 * hasard(i + 3)) + hasard(i)) % 1, l = longueur * (0.35 + 0.65 * hasard(i + 6)); return <path key={i} d={`M${n1(-140 - longueur * 1.6 * p)} ${n1((i / (nombre - 1) - 0.5) * largeur)}h${n1(-l)}`} stroke={couleur} strokeWidth={n1(5 + 7 * hasard(i + 9))} strokeLinecap="round" opacity={n3(Math.sin(Math.PI * p) * 0.85)} />; })}
		</g>
	);
};

/** la trajectoire d'un saut ou d'un lancer : au temps `t`, la position et l'inclinaison entre `p0` et `p1`, en passant `haut` pixels au-dessus */
export const arc = (t: number, a: number, duree: number, p0: [number, number], p1: [number, number], haut = 300) => {
	const u = borne((t - a) / duree), x = p0[0] + (p1[0] - p0[0]) * u, y = p0[1] + (p1[1] - p0[1]) * u - 4 * haut * u * (1 - u);
	return {x, y, r: u <= 0 || u >= 1 ? 0 : Math.atan2(p1[1] - p0[1] - 4 * haut * (1 - 2 * u), p1[0] - p0[0] || 1e-6) * 180 / Math.PI, u};
};

/** le titre d'un plan dessiné, posé devant lui et fixe à l'écran : les mots montent un par un, ceux entre astérisques prennent la couleur
 *  vive (« SANS *RIEN* TOUCHER »). `a` et `fin` : son arrivée et son départ, en secondes depuis le début du plan */
export const TitreHaut: React.FC<{texte: string; sous?: string; a?: number; fin?: number; y?: number; taille?: number; couleur?: string; vive?: string}> = ({texte, sous, a = 0, fin, y = 205, taille = 104, couleur = '#fff', vive}) => {
	const t = useCurrentFrame() / 30, s = fin === undefined ? 0 : file((t - fin) / 0.22); if (t < a - 1e-6 || s >= 1) return null;
	const nu = texte.replace(/\*/g, ''), forts = [...texte.matchAll(/\*([^*]+)\*/g)].map((m) => m[1]), mot = Math.max(...nu.split(' ').map((m) => m.length)), px = Math.min(taille, nu.length > 30 ? 84 : 200, 900 / (mot * 0.66));
	return (
		<AbsoluteFill style={{alignItems: 'center', paddingTop: y, pointerEvents: 'none'}}>
			<div style={{width: 940, textAlign: 'center', transform: `translateY(${(-160 * s).toFixed(1)}px)`, opacity: 1 - s}}>
				<div style={{fontFamily: POLICE_TITRE, fontSize: px, lineHeight: 1.08, textWrap: 'balance', textShadow: '0 5px 0 rgba(0,0,0,.35), 0 14px 40px rgba(0,0,0,.45)'} as React.CSSProperties}><TitreVivant texte={nu} t={t - a} forts={forts} couleur={couleur} {...(vive ? {vive} : {})} /></div>
				{sous && <div style={{fontFamily: 'Inter, sans-serif', fontWeight: 800, fontSize: 44, color: couleur, marginTop: 14, opacity: 0.94 * borne((t - a - 0.3) / 0.2), transform: `translateY(${(24 * (1 - pose((t - a - 0.3) / 0.4))).toFixed(1)}px)`, textShadow: '0 4px 18px rgba(0,0,0,.6)'}}>{sous}</div>}
			</div>
		</AbsoluteFill>
	);
};
