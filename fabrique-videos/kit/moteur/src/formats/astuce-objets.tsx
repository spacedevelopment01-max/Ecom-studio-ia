// Les objets de « L'astuce » : photographiés un par un dans l'atelier 3D de Clap (un bocal en vrai verre, un œuf dont la coquille
// se fêle pour de bon, une casserole émaillée…), tous sous le même soleil et sur le même plan de travail. Ils bougent seuls :
// JAMAIS de main ni de personne. Chacun prend une place (`Pos`) ; ce qu'on met dans un bocal, un verre ou un sac y est vraiment dedans.
// Pour tout ce qui manque ici : <Chose e="👟" …>, n'importe quel émoji (il devient un objet 3D) ou un dessin à toi, avec ses gestes.
import React, {useContext} from 'react';
import {Easing, staticFile} from 'remotion';
import {PIECES} from '../pieces';
import {fichierEmo, useCadre} from '../relief';
import {ObjetDessin} from '../pate';
import {borne, clarte, doux, mele, pose} from '../vie';
import {Anime, entreA, hasard, ressortA, useTA, val} from './trait';

// ---------- les couleurs ----------
export type PaletteAstuce = {fond: string; fond2: string; rond: string; rond2: string; encre: string; accent: string; doux: string; carte: string; ombre: string; jaune: string; vert: string};
export const PALETTES_ASTUCE: Record<string, PaletteAstuce> = {
	menthe: {fond: '#c6f1e1', fond2: '#aee5d0', rond: '#d9f7ea', rond2: '#ace6d0', encre: '#123d33', accent: '#ff6b4a', doux: '#4c7a6d', carte: '#ffffff', ombre: '#8fd3bb', jaune: '#ffd23f', vert: '#2f8f6f'},
	peche: {fond: '#ffe4d1', fond2: '#ffd0b3', rond: '#fff0e6', rond2: '#ffc9a6', encre: '#4a1f12', accent: '#e8432a', doux: '#9a5a44', carte: '#ffffff', ombre: '#f2a98a', jaune: '#ffd23f', vert: '#2f8f6f'},
	ciel: {fond: '#dbeeff', fond2: '#c3e1ff', rond: '#ecf6ff', rond2: '#b5d8fb', encre: '#0f2e4d', accent: '#ff6b4a', doux: '#4f6f8f', carte: '#ffffff', ombre: '#9cc6ef', jaune: '#ffd23f', vert: '#2f8f6f'},
	citron: {fond: '#fff5bf', fond2: '#ffeb94', rond: '#fffbe0', rond2: '#ffe680', encre: '#3d3300', accent: '#e85d04', doux: '#8a7a2a', carte: '#ffffff', ombre: '#e9cf5c', jaune: '#ff9f1c', vert: '#2f8f6f'},
	lavande: {fond: '#ebe4ff', fond2: '#dcd0ff', rond: '#f5f1ff', rond2: '#cfc0ff', encre: '#2a1b5c', accent: '#ff4f8b', doux: '#6a5a9a', carte: '#ffffff', ombre: '#b9a8f0', jaune: '#ffd23f', vert: '#2f8f6f'},
	ardoise: {fond: '#22303c', fond2: '#18222b', rond: '#2b3b49', rond2: '#1d2a35', encre: '#f3f6f8', accent: '#ffb02e', doux: '#9fb3c2', carte: '#f3f6f8', ombre: '#0f161c', jaune: '#ffd23f', vert: '#3fbf8f'},
};
export const PalCtx = React.createContext<PaletteAstuce>(PALETTES_ASTUCE.menthe);
export const usePaletteAstuce = () => useContext(PalCtx);
/** l'encre des étiquettes et de la carte reste foncée, même devant un mur sombre */
export const enc = (p: PaletteAstuce) => (p.encre === '#f3f6f8' ? '#18222b' : p.encre);

// ---------- où et comment un objet se pose ----------
export type Pos = {
	x?: Anime;
	/** le milieu de l'objet (850 si tu ne dis rien) */
	y?: Anime;
	/** à la place de `y` : là où il touche le plan de travail (de 980, au fond, à 1190, tout devant) ; c'est le plus simple et le plus juste */
	pied?: Anime;
	s?: Anime; rot?: Anime; debut?: number; entree?: 'pop' | 'tombe' | 'gauche' | 'droite' | 'aucune';
};
/** la hauteur du bord du plan de travail, contre le mur, dans le repère du dessin ; null : pas de table */
export const TableCtx = React.createContext<number | null>(null);
/** dans un récipient : ni ombre sur la table, ni ombre au mur */
const DedansCtx = React.createContext(false);
const n2 = (v: number) => Number(v.toFixed(2)), n3 = (v: number) => Number(v.toFixed(4));
/** la place d'un objet dont le pied est à `F` points sous son milieu : son entrée (il surgit de la table, tombe, glisse), puis ses images clés */
export const usePos = ({x = 540, y, pied, s = 1, rot = 0, debut = 0, entree = 'pop'}: Pos, F = 150) => {
	const t = useTA();
	// 3.33 : un objet là dès le début du plan est déjà à moitié entré sur la première image (avant, elle était vide)
	const d = debut >= 0 && debut <= 0.05 ? debut - 0.1 : debut, k = entree === 'aucune' ? 1 : entree === 'tombe' ? entreA(t, d, d + 0.45, 0, 1, Easing.bounce) : ressortA(t, d, 190, 13);
	const S0 = val(s, t, 1); let X = val(x, t, 540), Y = pied === undefined ? val(y, t, 850) : val(pied, t, 1130) - F * S0, S = S0, haut = 0;
	if (entree === 'pop') { S = S0 * k; Y += F * (S0 - S); } else if (entree === 'tombe') { haut = (1 - k) * 900; Y -= haut; } else if (entree === 'gauche') X -= (1 - k) * 900; else if (entree === 'droite') X += (1 - k) * 900;
	return {t, X, Y, S, R: val(rot, t, 0), haut, F, visible: t >= debut - 0.01 || entree === 'aucune'};
};
type Place = ReturnType<typeof usePos>;

/** une photo de l'atelier : son milieu tombe sur le (0, 0) du dessin ; `c` : la couleur que prend sa partie colorable */
export const PhotoAstuce: React.FC<{n: string; c?: string; o?: number}> = ({n, c, o = 1}) => {
	const f = PIECES[`ast-${n}`], k = 100 / f.k!;
	return <image href={staticFile(`objets/ast-${n}.webp`)} x={n2(-f.o![0] * k)} y={n2(-f.o![1] * k)} width={n2(f.l * k)} height={n2(f.h * k)} preserveAspectRatio="none" data-teinte={f.r ? c : undefined} opacity={o < 1 ? n2(o) : undefined} />;
};
const Photo = PhotoAstuce;
/** un objet à sa place, avec l'ombre que le soleil lui fait sur la table ; devant le mur, sans rien dessous, il n'a qu'une petite ombre derrière lui */
const Posee: React.FC<{P: Place; ombre?: React.ReactNode; colle?: boolean; children?: React.ReactNode}> = ({P, ombre, colle, children}) => {
	const bord = useContext(TableCtx), dedans = useContext(DedansCtx), {X, Y, S, R, haut, F} = P, surTable = !dedans && !colle && bord !== null && Y + haut + F * S > bord - 8, force = surTable ? borne(1 - haut / 620) : 0;
	return <>
		{ombre && force > 0.03 && <g transform={`translate(${n2(X)} ${n2(Y + haut)}) scale(${n3(S)})`} data-argile="plat" opacity={force < 1 ? n2(force) : undefined}>{ombre}</g>}
		<g transform={`translate(${n2(X)} ${n2(Y)}) rotate(${n2(R)}) scale(${n3(S)})`} data-argile={surTable || dedans ? 'plat' : undefined}>{children}</g>
	</>;
};
const OMBRE = 0.5;
const OmbreDe: React.FC<{n: string; o?: number}> = ({n, o = 1}) => <Photo n={`${n}-o`} o={OMBRE * o} />;
/** l'ombre douce de ce qui touche la table sans photo d'ombre à lui */
const Contact: React.FC<{x?: number; y: number; l: number; o?: number}> = ({x = 0, y, l, o = 0.34}) => <g data-argile="plat" fill="#2a1408"><ellipse cx={n2(x + l * 0.1)} cy={n2(y)} rx={n2(l * 0.6)} ry={n2(l * 0.17)} opacity={n2(o * 0.55)} /><ellipse cx={n2(x + l * 0.03)} cy={n2(y)} rx={n2(l * 0.47)} ry={n2(l * 0.115)} opacity={n2(o)} /></g>;

// ---------- ce qui coule, bout ou fume ----------
/** la surface d'un liquide, vue d'un peu au-dessus : un cercle de rayon r y fait une ellipse de r sur 0,342 r */
const APLAT = 0.342;
/** un liquide dans un récipient rond : du fond (`y0`, rayon `r0`) à la surface (`y1`, rayon `r1`) ; ce qu'on y met trempe pour de vrai */
const Liquide: React.FC<{y0: number; r0: number; y1: number; r1: number; couleur: string; penche?: number; t: number; bulles?: number; vite?: boolean; opaque?: boolean; children?: React.ReactNode}> = ({y0, r0, y1, r1, couleur, penche = 0, t, bulles = 0, vite, opaque, children}) => {
	const d = Math.max(-r1 * 0.4, Math.min(r1 * 0.4, r1 * Math.tan((penche * Math.PI) / 180))), corps = `M ${n2(-r1)} ${n2(y1 - d)} L ${n2(-r0)} ${n2(y0)} A ${n2(r0)} ${n2(r0 * APLAT)} 0 0 0 ${n2(r0)} ${n2(y0)} L ${n2(r1)} ${n2(y1 + d)}`, clair = mele(couleur, '#ffffff', 0.62), vide = y0 - y1 < 5;
	if (vide) return <>{children}</>;
	return <>
		<g data-argile="plat"><path d={`${corps} A ${n2(r1)} ${n2(r1 * APLAT)} ${n2(penche)} 0 1 ${n2(-r1)} ${n2(y1 - d)} Z`} fill={couleur} fillOpacity={opaque ? 1 : 0.6} /><ellipse cx={0} cy={0} rx={n2(r1)} ry={n2(r1 * APLAT)} transform={`translate(0 ${n2(y1)}) rotate(${n2(penche)})`} fill={opaque ? mele(couleur, '#ffffff', 0.16) : clair} fillOpacity={opaque ? 1 : 0.82} /></g>
		{children}
		<g data-argile="plat">
			<path d={`${corps} Z`} fill={couleur} fillOpacity={opaque ? 0.5 : 0.42} />
			<path d={`M ${n2(-r1 * 0.97)} ${n2(y1 - d + r1 * 0.06)} A ${n2(r1)} ${n2(r1 * APLAT)} ${n2(penche)} 0 0 ${n2(r1 * 0.97)} ${n2(y1 + d + r1 * 0.06)}`} fill="none" stroke="#ffffff" strokeOpacity={0.75} strokeWidth={4} strokeLinecap="round" />
			{Array.from({length: bulles}, (_, i) => { const q = (t * (vite ? 1.7 : 0.5) + hasard(i + 6)) % 1, h = y0 - y1; return <circle key={i} cx={n2(r0 * (hasard(i + 2) * 1.6 - 0.8) + 7 * Math.sin(t * 5 + i))} cy={n2(y0 + r0 * 0.1 - q * h)} r={n2(3.5 + 6 * hasard(i))} fill="#ffffff" fillOpacity={0.5} stroke="#ffffff" strokeWidth={2} opacity={n2(borne((1 - q) * 5))} />; })}
		</g>
	</>;
};
/** de la vapeur qui monte de (x, y) : une tasse chaude, une casserole, un linge qu'on repasse */
export const Vapeur: React.FC<{x?: number; y?: number; l?: number; h?: number; debut?: number; force?: number}> = ({x = 540, y = 850, l = 260, h = 330, debut = 0, force = 1}) => {
	const t = useTA(); if (t < debut) return null; const k = entreA(t, debut, debut + 0.7) * force, n = l > 220 ? 4 : 3, m = 24;
	// des rubans qui ondulent, s'élargissent et se défont en montant
	return <g data-argile="plat" fill="#ffffff" style={{filter: 'blur(6px)'}}>{Array.from({length: n}, (_, i) => { const bas = x + l * 0.72 * ((i + 0.5) / n - 0.5) + 10 * Math.sin(i * 5), H = h * (0.78 + 0.3 * hasard(i + 2)); return Array.from({length: m}, (_, j) => { const u = (j + ((t * 2.1 + i * 0.4) % 1)) / m, onde = (10 + 40 * u) * Math.sin(u * 7.5 - t * 2.3 + i * 2.1), r = 9 + 25 * Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.1)); return <ellipse key={`${i}-${j}`} cx={n2(bas + onde)} cy={n2(y - u * H)} rx={n2(r)} ry={n2(H / m * 1.7)} opacity={n2(0.17 * k * Math.min(1, u * 6) * (1 - u) ** 0.8)} />; }); })}</g>;
};
/** une éclaboussure : au moment `debut`, des gouttes jaillissent de (x, y) et retombent (quelque chose vient de tomber dans l'eau) */
export const Plouf: React.FC<{x: number; y: number; debut: number; force?: number; couleur?: string}> = ({x, y, debut, force = 1, couleur = '#8fd6ff'}) => {
	const t = useTA(), u = t - debut; if (u < 0 || u > 0.95) return null;
	const r = 60 + 130 * pose(u / 0.5);
	return (
		<g transform={`translate(${n2(x)} ${n2(y)})`}>
			<ellipse rx={n2(r)} ry={n2(r * APLAT)} fill="none" stroke="#ffffff" strokeOpacity={0.9} strokeWidth={n2(9 * (1 - u / 0.95))} data-argile="plat" />
			{Array.from({length: 15}, (_, i) => { const a = (i / 14 - 0.5) * 1.9, v = (620 + 420 * hasard(i + 3)) * force, X = Math.sin(a) * v * u, Y = -Math.cos(a) * v * u + 1750 * u * u; return Y > 60 ? null : <circle key={i} cx={0} cy={0} r={18} transform={`translate(${n2(X)} ${n2(Y)}) scale(${n3((0.5 + 0.62 * hasard(i)) * (1 - u * 0.4))})`} fill={couleur} data-argile="verre" />; })}
		</g>
	);
};
/** un filet de liquide qui coule de `de` (le goulot) à `a` (là où il tombe), de `debut` à `fin` : de l'eau, du vinaigre, de l'huile, du lait */
export const Filet: React.FC<{de: [number, number]; a: [number, number]; debut?: number; fin?: number; couleur?: string; gros?: number}> = ({de, a, debut = 0, fin = 99, couleur = '#a9dcf5', gros = 20}) => {
	const t = useTA(), h = Math.max(40, a[1] - de[1]), chute = Math.sqrt(h / 2600), tete = borne((t - debut) / chute), queue = borne((t - fin) / chute); if (t < debut || queue >= 1) return null;
	const n = 16, P = Array.from({length: n + 1}, (_, i) => { const u = queue * queue + (tete * tete - queue * queue) * (i / n), w = Math.sqrt(u); return [de[0] + (a[0] - de[0]) * w + 2.5 * Math.sin(u * 9 - t * 22), de[1] + h * u, gros * (1 - 0.42 * w) * (1 + 0.08 * Math.sin(u * 14 - t * 30))]; });
	const bord = (s: number) => P.map(([x, y, w]) => `${n2(x + (s * w) / 2)} ${n2(y)}`), lisse = `M ${bord(-1).join(' L ')} L ${bord(1).reverse().join(' L ')} Z`;
	return <g data-argile="plat">
		<path d={lisse} fill={couleur} fillOpacity={0.86} stroke={mele(couleur, '#123a52', 0.35)} strokeOpacity={0.35} strokeWidth={2} strokeLinejoin="round" />
		<path d={`M ${P.map(([x, y, w]) => `${n2(x - w * 0.2)} ${n2(y)}`).join(' L ')}`} fill="none" stroke="#ffffff" strokeOpacity={0.8} strokeWidth={n2(gros * 0.16)} strokeLinecap="round" />
		{tete >= 1 && queue <= 0 && [0, 1, 2, 3, 4, 5].map((i) => { const u = (t * 2.6 + i / 6) % 1, s = i % 2 ? 1 : -1; return <circle key={i} cx={n2(a[0] + s * (10 + 46 * u) * (0.7 + 0.5 * hasard(i)))} cy={n2(a[1] - 70 * u * (1 - u) * (1 + hasard(i + 4)))} r={n2(4.5 * (1 - u * 0.5))} fill={mele(couleur, '#ffffff', 0.4)} />; })}
	</g>;
};

// ---------- les objets de l'atelier ----------
/** un bocal en verre : `eau` (0 à 1) ou `couleur` pour un autre liquide, `plouf` = le moment où quelque chose tombe dedans, `secoue` = il se secoue fort (vrai, ou [début, fin]), `ouvert` = son couvercle est posé à côté (0 à 1). Ce qu'on met dedans y est vraiment */
export const Bocal: React.FC<Pos & {eau?: Anime; couleur?: string; secoue?: boolean | [number, number]; ouvert?: Anime; plouf?: number; children?: React.ReactNode}> = ({eau = 0.3, couleur = '#a5dcf2', secoue, ouvert = 0, plouf, children, ...pos}) => {
	const P = usePos(pos, 192), p = usePaletteAstuce(), {t} = P; if (!P.visible) return null;
	const sec = secoue === true || (Array.isArray(secoue) && t >= secoue[0] && t <= secoue[1]), o = val(ouvert, t, 0), n = borne(val(eau, t, 0.3)), up = plouf === undefined ? -1 : t - plouf, houle = up > 0 ? 13 * Math.exp(-3.2 * up) : 0;
	const y1 = 160 - n * 310, penche = (sec ? 13 * Math.sin(t * 28 + 2) : 0.7 * Math.sin(t * 2.1)) + houle * Math.sin(t * 13);
	const cote = Math.max(236, Math.min(292, (1030 - P.X) / P.S - 200));   // posé à droite du bocal, et jamais hors de l'écran
	const couvercle = <g data-couvercle="" transform={`translate(${n2(o * cote)} ${n2(-226 + o * 366 - 210 * Math.sin(Math.PI * o))}) rotate(${n2(-16 * Math.sin(Math.PI * o))})`}><Photo n="couvercle" c={p.accent} /></g>, Q = {...P, X: P.X + (sec ? 18 * Math.sin(t * 28 + 1) : 0) * P.S, Y: P.Y - (sec ? 26 * Math.abs(Math.sin(t * 14)) : 0) * P.S, R: P.R + (sec ? 13 * Math.sin(t * 28) : 0)};
	return (
		<Posee P={Q} ombre={<>{o > 0.55 && <Contact x={cote} y={170} l={390} o={0.4 * borne((o - 0.55) / 0.45)} />}<OmbreDe n="bocal" o={sec ? 0.8 : 1} /></>}>
			{o > 0.5 && couvercle}
			<Photo n="bocal-dos" />
			<Liquide y0={160} r0={188} y1={y1} r1={193} couleur={couleur} penche={penche} t={t} bulles={sec ? 14 : 5} vite={sec}><DedansCtx.Provider value><g transform={`translate(0 ${n2(-24 + (n > 0 ? 4 * Math.sin(t * 2.6) : 0) + houle * Math.sin(t * 13))}) rotate(${n2(n > 0 ? 2 * Math.sin(t * 1.9) : 0)})`}>{children}</g></DedansCtx.Provider></Liquide>
			<Photo n="bocal-face" />
			{o <= 0.5 && couvercle}
			{plouf !== undefined && <Plouf x={0} y={Math.min(-240, y1)} debut={plouf} />}
		</Posee>
	);
};

/** un œuf : `etat` = 'entier' (avec sa coquille) | 'fele' (coquille craquelée) | 'epluche' (nu et lisse) | 'colle' (la coquille colle encore par morceaux) | 'coupe' (coupé en deux, son jaune) */
export const Oeuf: React.FC<Pos & {etat?: 'entier' | 'fele' | 'epluche' | 'colle' | 'coupe'}> = ({etat = 'entier', ...pos}) => {
	const P = usePos(pos, 155); if (!P.visible) return null;
	return <Posee P={P} ombre={<OmbreDe n={etat === 'coupe' ? 'oeuf-coupe' : 'oeuf'} />}><Photo n={{entier: 'oeuf', fele: 'oeuf-fele', epluche: 'oeuf-nu', colle: 'oeuf-colle', coupe: 'oeuf-coupe'}[etat] || 'oeuf'} /></Posee>;
};
/** des éclats de coquille qui volent (à mettre dans le bocal pendant qu'on secoue) */
export const Coquilles: React.FC<{x: number; y: number; debut?: number}> = ({x, y, debut = 0}) => {
	const t = useTA(); if (t < debut) return null;
	return <g transform={`translate(${x} ${y})`} data-argile="plat">{[0, 1, 2, 3, 4, 5, 6].map((i) => { const a = hasard(i) * Math.PI * 2 + 0.5 * Math.sin(t * 3 + i), d = 60 + ((t - debut) * 120 + hasard(i + 9) * 80) % 110; return <g key={i} transform={`translate(${n2(Math.cos(a) * d)} ${n2(Math.sin(a) * d)}) rotate(${n2((t - debut) * 200 * (i % 2 ? 1 : -1) + i * 50)}) scale(${n2(0.55 + 0.35 * hasard(i + 5))})`}><Photo n={i % 2 ? 'eclat1' : 'eclat3'} /></g>; })}</g>;
};
/** une teinte qui mûrit : [part, couleur] du vert au brun, par petits pas (chaque couleur n'est peinte qu'une fois) */
const murir = (m: number, C: [number, string][]) => { m = Math.round(borne(m) * 24) / 24; let i = 0; while (i < C.length - 2 && m > C[i + 1][0]) i++; return mele(C[i][1], C[i + 1][1], borne((m - C[i][0]) / (C[i + 1][0] - C[i][0]))); };
/** un avocat : `mur` de 0 (vert, dur) à 1 (presque noir, mûr) ; `coupe` = coupé en deux (sa chair et son noyau) ; `dur` = il tremble, on n'y entre pas */
export const Avocat: React.FC<Pos & {mur?: Anime; coupe?: boolean; dur?: boolean}> = ({mur = 0, coupe, dur, ...pos}) => {
	const P = usePos(pos, 175), {t} = P; if (!P.visible) return null;
	const n = coupe ? 'avocat-coupe' : 'avocat';
	return <Posee P={dur ? {...P, X: P.X + 5 * Math.sin(t * 34) * borne(Math.sin(t * 5))} : P} ombre={<OmbreDe n={n} />}><Photo n={n} c={murir(val(mur, t, 0), [[0, '#6d9b36'], [0.5, '#4b5a30'], [1, '#3d3029']])} /></Posee>;
};
/** les taches d'une banane mûre : le long de son dos */
const TACHES_B: [number, number][] = Array.from({length: 26}, (_, i) => [-206 + (408 * (i + 0.5 + 0.5 * hasard(i))) / 26, 3 + 6 * hasard(i + 4)]);
/** une banane : `mur` de 0 (verte) à 1 (jaune, tachetée) */
export const Banane: React.FC<Pos & {mur?: Anime}> = ({mur = 0.7, ...pos}) => {
	const P = usePos(pos, 55), {t} = P; if (!P.visible) return null; const m = val(mur, t, 0.7);
	return <Posee P={P} ombre={<OmbreDe n="banane" />}><Photo n="banane" c={murir(m, [[0, '#9cbf45'], [0.45, '#f3d443'], [0.75, '#f5c62f'], [1, '#e0a526']])} />{m > 0.72 && <g data-argile="plat" fill="#6b3f17" opacity={n2(0.72 * borne((m - 0.72) / 0.28))}>{TACHES_B.map(([x, r], i) => <ellipse key={i} cx={n2(x)} cy={n2(milieuBanane(x) + (hasard(i + 8) - 0.5) * 46)} rx={n2(r * 1.5)} ry={n2(r)} transform={`rotate(${n2(40 * hasard(i) - 20)} ${n2(x)} ${n2(milieuBanane(x))})`} />)}</g>}</Posee>;
};
/** la ligne du milieu de la banane (mesurée sur sa photo) */
const milieuBanane = (x: number) => 20 - 0.00052 * x * x;
/** une pomme : `couleur` au choix */
export const PommeAstuce: React.FC<Pos & {couleur?: string}> = ({couleur = '#e5484d', ...pos}) => { const P = usePos(pos, 115); return P.visible ? <Posee P={P} ombre={<OmbreDe n="pomme" />}><Photo n="pomme" c={couleur} /></Posee> : null; };
/** un demi-citron, son cœur vers nous */
export const Citron: React.FC<Pos> = (pos) => { const P = usePos(pos, 110); return P.visible ? <Posee P={P} ombre={<OmbreDe n="citron" />}><Photo n="citron" /></Posee> : null; };
/** un verre : `niveau` (0 à 1, il peut se remplir), `couleur` du liquide, `bulles`, `glacons` (0 à 4) */
export const VerreAstuce: React.FC<Pos & {niveau?: Anime; bulles?: boolean; couleur?: string; glacons?: number; children?: React.ReactNode}> = ({niveau = 0.7, bulles, couleur = '#9ed8f2', glacons = 0, children, ...pos}) => {
	const P = usePos(pos, 139), {t} = P; if (!P.visible) return null; const n = borne(val(niveau, t, 0.7)), z = 0.34 + n * 2.36, y1 = 139 - 94 * z, r1 = 84 + (z - 0.34) * 15.2;
	return <Posee P={P} ombre={<OmbreDe n="verre" />}><Photo n="verre-dos" /><Liquide y0={107} r0={82} y1={y1} r1={r1} couleur={couleur} penche={0.6 * Math.sin(t * 2.2)} t={t} bulles={bulles ? 11 : 0}><DedansCtx.Provider value>{children}{Array.from({length: Math.min(4, glacons)}, (_, i) => <ObjetDessin key={i} e="🧊" x={n2([-34, 36, -4, 12][i] + 3 * Math.sin(t * 1.4 + i))} y={n2(y1 + [6, 14, 30, -8][i] + 4 * Math.sin(t * 1.9 + i * 2))} taille={86} r={[-12, 15, 40, -30][i]} />)}</DedansCtx.Provider></Liquide><Photo n="verre-face" /></Posee>;
};
/** des langues de feu bleu qui lèchent le fond d'une casserole */
const Feu: React.FC<{t: number; devant: boolean}> = ({t, devant}) => <g data-argile="plat">{Array.from({length: 18}, (_, i) => { const a = ((i + 0.5) / 18) * Math.PI * 2, s = Math.sin(a); if (s > 0 !== devant) return null; const x = 168 * Math.cos(a), y = 146 + 54 * s, h = 46 + 12 * Math.sin(t * 15 + i * 2.3), v = 7 * Math.sin(t * 11 + i) + 12 * Math.cos(a), L = (k: number) => `M ${n2(x - 15 * k)} ${n2(y)} C ${n2(x - 20 * k)} ${n2(y - h * 0.35 * k)} ${n2(x - 5 * k + v)} ${n2(y - h * 0.7 * k)} ${n2(x + v * 1.4)} ${n2(y - h * k)} C ${n2(x + 9 * k + v)} ${n2(y - h * 0.6 * k)} ${n2(x + 20 * k)} ${n2(y - h * 0.3 * k)} ${n2(x + 15 * k)} ${n2(y)} Z`; return <g key={i}><path d={L(1)} fill="#2f86f2" fillOpacity={0.82} /><path d={L(0.55)} fill="#bfe6ff" /></g>; })}</g>;
/** une casserole : `bout` = sur le feu, l'eau bout (bulles et vapeur) ; ce qu'on met dedans trempe dans l'eau */
export const Casserole: React.FC<Pos & {bout?: boolean; couleur?: string; eau?: string; children?: React.ReactNode}> = ({bout, couleur = '#e2694c', eau = '#b9e2f2', children, ...pos}) => {
	const P = usePos(pos, bout ? 195 : 110), {t} = P; if (!P.visible) return null; const y1 = -42;
	return (
		<Posee P={P} ombre={bout ? <g transform="translate(0 195)"><OmbreDe n="rechaud" /></g> : <OmbreDe n="casserole" />}>
			{bout && <><g transform="translate(0 195)"><Photo n="rechaud" /></g><Feu t={t} devant={false} /></>}
			<Photo n="casserole-dos" c={couleur} />
			<Liquide y0={60} r0={196} y1={y1} r1={200} couleur={eau} penche={bout ? 1.2 * Math.sin(t * 7) : 0} t={t}><DedansCtx.Provider value>{children}</DedansCtx.Provider></Liquide>
			{bout && <g data-argile="plat">{Array.from({length: 20}, (_, i) => { const q = (t * 1.5 + hasard(i + 3)) % 1, a = hasard(i) * 6.28, d = Math.sqrt(hasard(i + 11)) * 172; return <circle key={i} cx={n2(d * Math.cos(a))} cy={n2(y1 + d * APLAT * Math.sin(a) - 9 * q)} r={n2(5 + 13 * q)} fill="#ffffff" fillOpacity={0.34} stroke="#ffffff" strokeWidth={3} opacity={n2(1 - q ** 3)} />; })}</g>}
			<Photo n="casserole-face" c={couleur} />
			{bout && <><Feu t={t} devant /><Vapeur x={0} y={-70} l={330} h={330} /></>}
		</Posee>
	);
};
/** un sac en papier kraft (`plastique` : un sachet à glissière) : ce qu'on met dedans y est, et dépasse tant que `ferme` < 1 ; `transparent` = on voit au travers ; `gouttes` = de la buée */
export const SacPapier: React.FC<Pos & {ferme?: Anime; transparent?: boolean; plastique?: boolean; gouttes?: boolean; children?: React.ReactNode}> = ({ferme = 0, transparent, plastique, gouttes, children, ...pos}) => {
	const P = usePos(pos, 216), {t} = P; if (!P.visible) return null; const f = borne(val(ferme, t, 0)), clos = !plastique && f > 0.5, plie = plastique ? 0 : clos ? 0.1 * (1 - f) * 2 : 0.16 * f, buee = gouttes && Array.from({length: 16}, (_, i) => <path key={i} transform={`translate(${n2(-176 + hasard(i) * 352)} ${n2(-70 + hasard(i + 4) * 250 + ((t * 20 + i * 7) % 30))}) scale(${n2(0.7 + 0.7 * hasard(i + 2))})`} d="M 0 -12 C 0 -12 -8 0 -8 5 C -8 10 -4 13 0 13 C 4 13 8 10 8 5 C 8 0 0 -12 0 -12 Z" fill="#cfeefc" data-argile="verre" />);
	return (
		<Posee P={P} ombre={<OmbreDe n={plastique ? 'sachet' : clos ? 'sac-ferme' : 'sac'} />}>
			<g transform={`translate(0 216) scale(${n3(1 + plie * 0.12)} ${n3(1 - plie)}) translate(0 -216)`}>
				{clos ? <Photo n="sac-ferme" /> : <><Photo n={plastique ? 'sachet-dos' : 'sac-dos'} /><DedansCtx.Provider value>{children}</DedansCtx.Provider>{plastique && <path d="M -203 -150 Q -210 40 -200 212 Q 0 232 200 212 Q 210 40 203 -150 Z" fill="#ffffff" fillOpacity={0.14} stroke="#ffffff" strokeOpacity={0.62} strokeWidth={4} strokeLinejoin="round" data-argile="plat" />}<Photo n={plastique ? 'sachet-face' : 'sac-face'} o={transparent && !plastique ? 0.42 : 1} />{plastique && <Photo n="sachet-face" />}</>}
				{clos && transparent && <g opacity={0.5}><DedansCtx.Provider value>{children}</DedansCtx.Provider></g>}
				{buee}
			</g>
		</Posee>
	);
};
/** une cuillère en acier */
export const Cuillere: React.FC<Pos> = (pos) => { const P = usePos(pos, 300); return P.visible ? <Posee P={P} colle><Photo n="cuillere" /></Posee> : null; };
/** une salière : `verse` = elle se penche toute seule et sale (ou penche-la toi-même avec `rot`) */
export const Saliere: React.FC<Pos & {verse?: boolean}> = ({verse, ...pos}) => {
	const P = usePos(pos, 155), {t, X, Y, S} = P; if (!P.visible) return null; const R = verse && Math.abs(P.R) < 60 ? P.R + 128 * pose((t - (pos.debut || 0) - 0.25) / 0.4) + 5 * Math.sin(t * 13) : P.R, a = (R * Math.PI) / 180, gx = X + 150 * S * Math.sin(a), gy = Y - 150 * S * Math.cos(a), coule = verse && Math.cos(a) < 0.1;
	return <>
		<Posee P={{...P, R}} ombre={Math.abs(R) < 30 ? <OmbreDe n="saliere" /> : undefined}><Photo n="saliere" /></Posee>
		{coule && <g data-argile="plat" fill="#ffffff" stroke="#b9b2a4" strokeWidth={1}>{Array.from({length: 26}, (_, i) => { const q = (t * 1.5 + hasard(i)) % 1; return <rect key={i} x={n2(gx + (hasard(i + 1) - 0.5) * (40 + 60 * q) * S)} y={n2(gy + 330 * S * q * (0.35 + 0.65 * q))} width={7} height={7} opacity={n2(borne((1 - q) * 4))} />; })}</g>}
	</>;
};
/** le dedans d'une bouteille (pour que son liquide reste à plat quand elle se penche) */
const VENTRE = 'M -77 190 L -77 -118 Q -74 -156 -48 -196 L -28 -236 L -28 -290 L 28 -290 L 28 -236 L 48 -196 Q 74 -156 77 -118 L 77 190 A 77 26 0 0 1 -77 190 Z';
const CONTOUR = [[-77, 205], [77, 205], [-77, -118], [77, -118], [-48, -196], [48, -196], [-28, -290], [28, -290]];
/** une bouteille en verre, son étiquette vierge (`couleur` = le liquide) ; `verse` = [début, fin] : elle se penche et coule (`vers` = là où ça tombe) ; `niveau` 0 à 1 */
export const Bouteille: React.FC<Pos & {niveau?: Anime; couleur?: string; verse?: [number, number]; vers?: [number, number]; bouchon?: string}> = ({niveau = 0.8, couleur = '#9ed8f2', verse, vers, bouchon, ...pos}) => {
	const P = usePos(pos, 235), p = usePaletteAstuce(), {t, X, Y, S} = P, id = React.useId().replace(/[^a-zA-Z0-9]/g, ''); if (!P.visible) return null;
	const sens = vers && vers[0] < X ? -1 : 1, k = verse ? pose((t - verse[0] + 0.35) / 0.4) * (1 - doux((t - verse[1]) / 0.4)) : 0, R = P.R + sens * 104 * k, a = (R * Math.PI) / 180, gx = X + 300 * S * Math.sin(a), gy = Y - 300 * S * Math.cos(a), n = borne(val(niveau, t, 0.8)), H = CONTOUR.map(([u, w]) => u * Math.sin(a) + w * Math.cos(a)), y0 = Math.max(...H), ny = y0 - n * (y0 - Math.min(...H)) * (Math.abs(a) > 1 ? 0.72 : 0.79);
	return <>
		<Posee P={{...P, R, Y: P.Y - 60 * k * S}} ombre={k < 0.4 ? <OmbreDe n="bouteille" o={1 - k * 2.4} /> : undefined}>
			<Photo n="bouteille-dos" c={bouchon || p.accent} />
			<g data-argile="plat"><clipPath id={`b${id}`}><path d={VENTRE} /></clipPath><g clipPath={`url(#b${id})`}><g transform={`rotate(${n2(-R)})`}><rect x={-420} y={n2(ny)} width={840} height={840} fill={couleur} fillOpacity={clarte(couleur) > 0.86 ? 0.95 : 0.78} /></g></g></g>
			{/* dès qu'elle se penche pour verser, elle n'a plus son bouchon */}
			{k > 0.02 ? <><clipPath id={`g${id}`}><rect x={-200} y={-286} width={400} height={600} /></clipPath><g clipPath={`url(#g${id})`}><Photo n="bouteille-face" c={bouchon || p.accent} /></g></> : <Photo n="bouteille-face" c={bouchon || p.accent} />}
		</Posee>
		{verse && <Filet de={[gx, gy - 60 * k * S]} a={vers || [gx + sens * 40, 1130]} debut={verse[0]} fin={verse[1]} couleur={mele(couleur, '#ffffff', 0.2)} gros={22 * S} />}
	</>;
};
/** un bol : `contenu` = la couleur de ce qu'il y a dedans (rien : vide), `niveau` 0 à 1 ; ce qu'on y met trempe */
export const Bol: React.FC<Pos & {couleur?: string; contenu?: string; niveau?: Anime; opaque?: boolean; children?: React.ReactNode}> = ({couleur, contenu, niveau = 0.6, opaque, children, ...pos}) => {
	const P = usePos(pos, 75), p = usePaletteAstuce(), {t} = P; if (!P.visible) return null; const n = contenu ? borne(val(niveau, t, 0.6)) : 0, z = 0.3 + n * 1.45, r1 = 100 * (0.9 + 1.22 * Math.sqrt(borne((z - 0.24) / 1.6)) * 0.98);
	return <Posee P={P} ombre={<OmbreDe n="bol" />}><Photo n="bol-dos" c={couleur || p.vert} /><Liquide y0={47} r0={92} y1={75 - 94 * z} r1={Math.min(206, r1)} couleur={contenu || '#ffffff'} t={t} penche={0.4 * Math.sin(t * 2)} opaque={opaque}><DedansCtx.Provider value>{children}</DedansCtx.Provider></Liquide><Photo n="bol-face" c={couleur || p.vert} /></Posee>;
};
/** une poêle ; ce qu'on y met est posé dedans (son fond est à y = 10) */
export const Poele: React.FC<Pos & {couleur?: string; feu?: boolean; children?: React.ReactNode}> = ({couleur, feu, children, ...pos}) => {
	const P = usePos(pos, feu ? 115 : 30), p = usePaletteAstuce(), {t} = P; if (!P.visible) return null;
	return <Posee P={P} ombre={feu ? <g transform="translate(0 115)"><OmbreDe n="rechaud" /></g> : <OmbreDe n="poele" />}>{feu && <><g transform="translate(0 115)"><Photo n="rechaud" /></g><g transform="translate(0 -80)"><Feu t={t} devant={false} /><Feu t={t} devant /></g></>}<Photo n="poele" c={couleur || p.accent} /><DedansCtx.Provider value>{children}</DedansCtx.Provider></Posee>;
};
/** une planche à découper en bois, posée à plat : les objets se posent dessus */
export const Planche: React.FC<Pos> = (pos) => { const P = usePos(pos, 0); return P.visible ? <Posee P={P} ombre={<OmbreDe n="planche" />}><Photo n="planche" /></Posee> : null; };
/** une étagère en bois fixée au mur : (`x`, `y`) = le dessus de la planche, là où les objets posent leur pied */
export const Etagere: React.FC<Pos> = (pos) => { const P = usePos({entree: 'aucune', y: 800, ...pos}, 0); return P.visible ? <><g transform={`translate(${n2(P.X)} ${n2(P.Y)}) scale(${n3(P.S)})`} data-argile="plat"><OmbreDe n="etagere" o={0.8} /><Photo n="etagere" /></g></> : null; };

// ---------- les effets ----------
/** des étincelles de propreté (« c'est réussi ») autour d'un point : de petites étoiles en émail qui éclosent et se referment */
export const Etincelles: React.FC<{x: number; y: number; r?: number; debut?: number; couleur?: string}> = ({x, y, r = 200, debut = 0, couleur}) => {
	const t = useTA(), p = usePaletteAstuce(); if (t < debut) return null;
	return <g transform={`translate(${x} ${y})`}>{Array.from({length: 7}, (_, i) => { const a = (i / 7) * Math.PI * 2 + 0.4, k = Math.max(0, Math.sin((t - debut) * 3 + i * 1.3)), d = r * (0.8 + 0.3 * hasard(i)); return k < 0.06 ? null : <path key={i} transform={`translate(${n2(Math.cos(a) * d)} ${n2(Math.sin(a) * d)}) scale(${n3(k * (0.7 + hasard(i + 3) * 0.7))})`} d="M 0 -34 Q 7 -7 34 0 Q 7 7 0 34 Q -7 7 -34 0 Q -7 -7 0 -34 Z" fill={couleur || p.jaune} />; })}</g>;
};
/** une tache posée à plat sur la table ou un tissu : `part` de 1 (toute fraîche) à 0 (partie) */
export const Tache: React.FC<{x: number; y: number; r?: number; couleur?: string; part?: Anime; graine?: number}> = ({x, y, r = 150, couleur = '#8e1d3a', part = 1, graine = 3}) => {
	const t = useTA(), k = borne(val(part, t, 1)); if (k < 0.02) return null;
	const n = 22, R = Array.from({length: n}, (_, i) => 0.78 + 0.34 * hasard(i * 3 + graine)), P = R.map((q, i) => { const a = (i / n) * Math.PI * 2, d = r * q * (0.35 + 0.65 * k); return [Math.cos(a) * d, Math.sin(a) * d * APLAT]; }), m = (a: number[], b: number[]) => `${n2((a[0] + b[0]) / 2)} ${n2((a[1] + b[1]) / 2)}`;
	return <g transform={`translate(${x} ${y})`} data-argile="plat" opacity={n2(Math.min(1, k * 1.6))}><path d={`M ${m(P[n - 1], P[0])} ${P.map((q, i) => `Q ${n2(q[0])} ${n2(q[1])} ${m(q, P[(i + 1) % n])}`).join(' ')} Z`} fill={couleur} fillOpacity={0.84} stroke={mele(couleur, '#000000', 0.25)} strokeOpacity={0.6} strokeWidth={5} />{[0, 1, 2, 3].map((i) => { const a = hasard(i + graine) * 6.28, d = r * (1.15 + 0.25 * hasard(i + 5)) * (0.35 + 0.65 * k); return <ellipse key={i} cx={n2(Math.cos(a) * d)} cy={n2(Math.sin(a) * d * APLAT)} rx={n2(r * 0.07 * (1 + hasard(i)))} ry={n2(r * 0.03 * (1 + hasard(i)))} fill={couleur} fillOpacity={0.8} />; })}</g>;
};
/** un tissu posé à plat sur la table (une nappe, un tee-shirt, un torchon) : `l` sa largeur, `p` sa profondeur */
export const Tissu: React.FC<{x?: number; y?: number; l?: number; p?: number; couleur?: string; motif?: 'uni' | 'carreaux' | 'rayures'; couleur2?: string}> = ({x = 540, y = 1120, l = 760, p = 620, couleur = '#f3ead9', motif = 'uni', couleur2 = '#d95f4b'}) => {
	const h = p * APLAT, L = -l / 2, H = -h / 2;
	return <g transform={`translate(${x} ${y})`}><g data-bloc="7" data-matiere="feutrine"><rect x={n2(L)} y={n2(H)} width={l} height={n2(h)} rx={18} fill={couleur} /></g>{motif !== 'uni' && <g data-argile="plat" fill={couleur2} fillOpacity={0.55}>{Array.from({length: Math.floor(l / 92)}, (_, i) => <rect key={i} x={n2(L + 34 + i * 92)} y={n2(H + 5)} width={40} height={n2(h - 10)} />)}{motif === 'carreaux' && Array.from({length: Math.floor(h / 32)}, (_, i) => <rect key={'h' + i} x={n2(L + 5)} y={n2(H + 12 + i * 32)} width={l - 10} height={14} />)}</g>}</g>;
};

// ---------- n'importe quel objet ----------
export type GesteAstuce = 'pose' | 'secoue' | 'tremble' | 'frotte' | 'trempe' | 'verse' | 'bondit' | 'roule' | 'ecrase' | 'coupe' | 'fume' | 'gele';
const TOUJOURS: [number, number] = [0, 99];
/**
 * N'importe quel objet : `e` = un émoji (« 👟 », « 🧻 », « 🔑 » : il devient un objet 3D posé sur la table, avec son ombre) ou, dans
 * `children`, un dessin à toi (centré en 0, 0, de -150 à 150). `taille` = la hauteur qu'on lui voit. `geste` = ce qu'il fait tout seul, de `quand[0]` à `quand[1]` :
 * 'secoue', 'tremble', 'frotte' (il va et vient, comme une éponge), 'trempe' (il descend de `course` points et remonte), 'verse' (il se penche et coule,
 * `coule` = la couleur du liquide, `vers` = là où il tombe), 'bondit', 'roule' (il arrive en roulant), 'ecrase', 'coupe' (en deux), 'fume' (de la vapeur), 'gele' (il devient de glace).
 */
export const Chose: React.FC<Pos & {e?: string; taille?: number; geste?: GesteAstuce; quand?: [number, number]; coule?: string; vers?: [number, number]; course?: number; children?: React.ReactNode}> = ({e, taille = 300, geste = 'pose', quand = TOUJOURS, coule = '#a9dcf5', vers, course = 150, children, ...pos}) => {
	const c = useCadre(e || ''), f = e ? fichierEmo(e) : null, T = e ? taille / Math.max(0.2, Math.max(c.h, c.l * 0.8)) : taille, F = e ? T * (c.y + c.h - 0.5) : taille / 2, P = usePos(pos, F), id = React.useId().replace(/[^a-zA-Z0-9]/g, ''), {t} = P;
	if (!P.visible) return null;
	const [a, b] = quand, u = t - a, agit = u >= 0 && t <= b, g = agit ? 1 : 0, milieu = e ? T * (c.x + c.l / 2 - 0.5) : 0, large = e ? T * c.l : taille, haut = e ? T * c.h : taille;
	let {X, Y, S, R} = P, sx = 1, sy = 1, haute = P.haut;
	if (geste === 'secoue') { X += 16 * g * Math.sin(t * 27); Y -= 20 * g * Math.abs(Math.sin(t * 13.5)); R += 11 * g * Math.sin(t * 27 + 1); }
	else if (geste === 'tremble') { X += 5 * g * Math.sin(t * 41); R += 1.6 * g * Math.sin(t * 37); }
	else if (geste === 'frotte') { X += 95 * g * Math.sin(u * 9) * borne(u / 0.15); R += 7 * g * Math.cos(u * 9); }
	else if (geste === 'trempe') { const q = agit ? Math.sin(Math.PI * borne(u / Math.max(0.6, Math.min(b - a, 1.6)))) : 0; Y += course * q; }
	else if (geste === 'bondit') { const q = agit ? Math.abs(Math.sin(u * 5.2)) : 0; Y -= 90 * q; haute += 90 * q; sy = 1 + 0.07 * (q - 0.35) * g; sx = 1 - 0.05 * (q - 0.35) * g; }
	else if (geste === 'roule') { const q = pose((t - a) / 1.1); X -= (1 - q) * 820; R -= (1 - q) * (820 / (Math.max(60, haut * S) / 2)) * 57.3; }
	else if (geste === 'ecrase') { const q = u < 0 ? 0 : borne(u / 0.12) * (1 + 0.25 * Math.exp(-u * 9) * Math.cos(u * 30)); sy = 1 - 0.52 * q; sx = 1 + 0.3 * q; }
	const sens = vers && vers[0] < X ? -1 : 1, pv = geste === 'verse' ? pose((u + 0.3) / 0.4) * (1 - doux((t - b) / 0.4)) : 0; R += sens * 112 * pv; Y -= 70 * pv;
	const ouvre = geste === 'coupe' ? pose(u / 0.35) : 0, glace = geste === 'gele' ? borne(u / 1.2) : 0, froid = Math.round(glace * 8) / 8;
	const corps = f ? <image href={staticFile(f)} x={n2(-T / 2)} y={n2(-T / 2)} width={n2(T)} height={n2(T)} /> : e ? <ObjetDessin e={e} x={0} y={0} taille={T} /> : <g data-argile="">{children}</g>;
	const ombre = f && pv < 0.3 ? <g><g transform={`translate(0 ${n2(F - 4)}) matrix(1 0 -0.673 0.2 0 0) translate(0 ${n2(-F)}) scale(${n3(sx)} 1)`}><image href={staticFile(f)} data-teinte="ombre" x={n2(-T / 2)} y={n2(-T / 2)} width={n2(T)} height={n2(T)} opacity={0.42} /></g><Contact x={milieu} y={F - 5} l={large * 0.78} o={0.3} /></g> : pv < 0.3 ? <Contact x={milieu} y={F - 2} l={large * 0.8} /> : undefined;
	const am = (R * Math.PI) / 180, tete = F - haut, gx = X + (milieu * Math.cos(am) - tete * Math.sin(am)) * S, gy = Y + (milieu * Math.sin(am) + tete * Math.cos(am)) * S;
	return <>
		<Posee P={{...P, X, Y, S, R, haut: haute}} ombre={ombre}>
			<g transform={sx !== 1 || sy !== 1 ? `translate(0 ${n2(F)}) scale(${n3(sx)} ${n3(sy)}) translate(0 ${n2(-F)})` : undefined}>
				{ouvre > 0 ? [-1, 1].map((d) => <g key={d} transform={`translate(${n2(milieu + d * large * 0.24 * ouvre)} ${n2(F)}) rotate(${n2(d * 13 * ouvre)}) translate(${n2(-milieu)} ${n2(-F)})`}><clipPath id={`c${id}${d + 1}`}><rect x={n2(d < 0 ? -T : milieu)} y={n2(-T)} width={n2(d < 0 ? T + milieu : T)} height={n2(2 * T)} /></clipPath><g clipPath={`url(#c${id}${d + 1})`}>{corps}</g></g>) : corps}
				{froid > 0 && f && <image href={staticFile(f)} data-teinte="glace" x={n2(-T / 2)} y={n2(-T / 2)} width={n2(T)} height={n2(T)} opacity={froid} />}
			</g>
		</Posee>
		{geste === 'fume' && agit && <Vapeur x={X + milieu * S} y={Y + tete * S + 10} l={Math.max(120, large * 0.7 * S)} h={300} debut={a} />}
		{geste === 'verse' && <Filet de={[gx, gy]} a={vers || [gx + sens * 30, 1130]} debut={a} fin={b} couleur={coule} />}
	</>;
};
