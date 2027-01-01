// Les objets qui parlent (3.17, refait en 3.34) : un objet du quotidien raconte sa propre vie, face caméra, avec la voix de la vidéo.
// L'objet est un vrai volume (modélisé, ou pris dans les 606 objets 3D de la réserve qui savent porter un visage), posé sur un vrai plan de
// travail, dans une vraie pièce un peu floue derrière lui. Son visage est sculpté : des yeux qui brillent, des paupières, des sourcils épais, une
// bouche qui suit la voix. Tout s'anime avec des mots simples : `humeur`, `mouvement`, `regard`, `action`.
// Un dessin à soi (`DessinObjet`) marche aussi : le sculpteur lui donne la même épaisseur.
// Le visage, lui, n'a jamais besoin d'être redessiné.
import React, {useId, useLayoutEffect, useRef} from 'react';
import {AbsoluteFill, Easing, staticFile} from 'remotion';
import {BALOO, BRICOLAGE, CALADEA, useTA, useTempsVideo, usePolicesA, val, Anime, etat, Suite, ressortA, entreA, boucheA, hasard, insec, SousTitresA} from './trait';
import {estAnnee} from './base';
import {pousse} from '../mouvement';
import {borne, pose, rebond, secousse, siClair, useArrivee, useTempsFilm} from '../vie';
import {Argile, EnMatiere, ObjetDessin} from '../pate';
import {PIECES} from '../pieces';
import {EMOS} from '../emo-liste';
import {VISAGES} from '../visages-objets';
import {A_PLAT, Emo, Piece, Relief, TitreRelief, fichierEmo, imageDe, ombree, peindre, rvb, tailleQuiTient, toileDe, ton, useImages, usePolice} from '../relief';
import {TraitRelief} from '../formes';
import {Pluie} from '../lieux';
import {ACCENT} from '../identite';

export type HumeurObjet = 'neutre' | 'content' | 'rire' | 'choc' | 'fatigue' | 'vexe' | 'colere' | 'malicieux';
export type MouvementObjet = 'repos' | 'rebond' | 'penche' | 'tremble' | 'saute' | 'fier' | 'danse';
export type DecorObjet = 'cuisine' | 'salle_de_bain' | 'chambre' | 'salon' | 'bureau' | 'placard' | 'frigo' | 'classe' | 'magasin' | 'jardin' | 'atelier' | 'pluie' | 'piscine' | 'baignoire' | 'douche' | 'plage' | 'studio';
export const DECORS_OBJET: DecorObjet[] = ['cuisine', 'salle_de_bain', 'chambre', 'salon', 'bureau', 'placard', 'frigo', 'classe', 'magasin', 'jardin', 'atelier', 'pluie', 'piscine', 'baignoire', 'douche', 'plage', 'studio'];
export const SOL_OBJET = 1330;
const ENCRE = '#2a1d1a';

// ---------------------------------------------------------------------------------------------------------------------
// Le visage : des volumes posés sur l'objet, jamais un autocollant
// ---------------------------------------------------------------------------------------------------------------------
type ParamsHumeur = {front: number; sourcil: [number, number]; paupiere: number; sourire: number; largeur: number; o: number; joues: number; pupille: number; regardY: number};
const HUMEURS: Record<HumeurObjet, ParamsHumeur> = {
	neutre: {front: -82, sourcil: [0, 0], paupiere: 0.12, sourire: 0.3, largeur: 70, o: 0, joues: 0.25, pupille: 1, regardY: 0},
	content: {front: -86, sourcil: [4, 4], paupiere: 0.05, sourire: 0.85, largeur: 92, o: 0, joues: 0.6, pupille: 1.05, regardY: 0},
	rire: {front: -90, sourcil: [6, 6], paupiere: 0, sourire: 1, largeur: 112, o: 0, joues: 0.95, pupille: 1, regardY: 0},
	choc: {front: -108, sourcil: [10, 10], paupiere: 0, sourire: 0, largeur: 56, o: 1, joues: 0.1, pupille: 0.62, regardY: 0},
	fatigue: {front: -78, sourcil: [14, 14], paupiere: 0.55, sourire: -0.15, largeur: 60, o: 0, joues: 0.1, pupille: 0.95, regardY: 0.35},
	vexe: {front: -74, sourcil: [-14, -14], paupiere: 0.32, sourire: -0.55, largeur: 66, o: 0, joues: 0.15, pupille: 0.9, regardY: 0},
	colere: {front: -68, sourcil: [-24, -24], paupiere: 0.22, sourire: -0.85, largeur: 88, o: 0, joues: 0.5, pupille: 0.85, regardY: 0},
	malicieux: {front: -84, sourcil: [-12, 14], paupiere: 0.3, sourire: 0.65, largeur: 84, o: 0, joues: 0.4, pupille: 1, regardY: 0},
};
const mel = (a: number, b: number, k: number) => a + (b - a) * k;
const melH = (a: ParamsHumeur, b: ParamsHumeur, k: number): ParamsHumeur => ({
	front: mel(a.front, b.front, k), sourcil: [mel(a.sourcil[0], b.sourcil[0], k), mel(a.sourcil[1], b.sourcil[1], k)], paupiere: mel(a.paupiere, b.paupiere, k), sourire: mel(a.sourire, b.sourire, k),
	largeur: mel(a.largeur, b.largeur, k), o: mel(a.o, b.o, k), joues: mel(a.joues, b.joues, k), pupille: mel(a.pupille, b.pupille, k), regardY: mel(a.regardY, b.regardY, k),
});
/** par petits pas : une forme qui n'a pas changé n'est pas resculptée */
const pas = (v: number, n: number) => Math.round(v * n) / n;
const n1 = (v: number) => v.toFixed(1);
/** le visage d'un objet (en SVG, centré entre les deux yeux : 230 de large, de -110 à 150) */
export const VisageObjet: React.FC<{h: ParamsHumeur; rire?: boolean; bouche: number; yeux: number; regard: number; ecart?: number; paupiere?: string; joue?: string; id: string; trait?: string}> = ({h: brut, rire = false, bouche: b0, yeux, regard: r0, ecart = 62, paupiere = '#d9d4cc', joue = '#ff7b7b', id, trait = '#2b1712'}) => {
	const h = brut, regard = pas(r0, 12), bouche = pas(b0, 12), ferme = pas(Math.max(h.paupiere, 1 - yeux), 16), ry = pas(h.regardY, 6) * 16 + 4, joues = pas(h.joues, 8), pup = pas(h.pupille, 16);
	const oeil = (cote: -1 | 1) => {
		const cx = cote * ecart, px = cx + regard * 15, penche = pas(-h.sourcil[cote < 0 ? 0 : 1] * cote * 0.55, 1);   // la paupière suit le sourcil : c'est elle qui fait un regard fâché
		if (rire) return <path key={cote} d={`M ${cx - 36} 12 Q ${cx} -40 ${cx + 36} 12`} fill="none" stroke={trait} strokeWidth={15} strokeLinecap="round" />;
		const yb = -51 + 102 * ferme, bas = joues > 0.5 ? (joues - 0.5) * 34 : 0;
		return <g key={cote}>
			<ellipse cx={cx} cy={0} rx={40} ry={48} fill="#fffdf8" />
			<clipPath id={`${id}o${cote}`}><ellipse cx={cx} cy={0} rx={40} ry={48} /></clipPath>
			<g clipPath={`url(#${id}o${cote})`}>
				<circle cx={px} cy={ry} r={25 * pup} fill="#6b3f22" data-argile="plat" />
				<circle cx={px} cy={ry} r={18.5 * pup} fill="#170d0b" data-argile="plat" />
				<circle cx={px + 9} cy={ry - 10} r={7.6} fill="#ffffff" data-argile="plat" />
				<circle cx={px - 8} cy={ry + 9} r={3.6} fill="#ffffff" data-argile="plat" opacity={0.75} />
			</g>
			{ferme > 0.02 && <path d={`M ${cx - 43} ${n1(Math.min(yb - penche, 50) - 2)} C ${cx - 45} -34 ${cx - 26} -53 ${cx} -53 C ${cx + 26} -53 ${cx + 45} -34 ${cx + 43} ${n1(Math.min(yb + penche, 50) - 2)} Q ${cx} ${n1(yb + 13 * (1 - Math.abs(ferme - 0.5)))} ${cx - 43} ${n1(Math.min(yb - penche, 50) - 2)} Z`} fill={paupiere} />}
			{bas > 1 && <path d={`M ${cx - 42} ${n1(46 - bas * 0.5)} Q ${cx} ${n1(40 - bas * 1.5)} ${cx + 42} ${n1(46 - bas * 0.5)} Q ${cx + 30} 56 ${cx} 56 Q ${cx - 30} 56 ${cx - 42} ${n1(46 - bas * 0.5)} Z`} fill={paupiere} />}
		</g>;
	};
	const sourcil = (cote: -1 | 1) => {
		const leve = pas(h.sourcil[cote < 0 ? 0 : 1], 1), cx = cote * ecart, f = pas(h.front, 1), yi = f - leve, ye = f + leve * 0.35;
		return <path key={cote} d={`M ${cx + cote * 37} ${n1(ye + 3)} Q ${cx + cote * 4} ${n1((yi + ye) / 2 - 13)} ${cx - cote * 32} ${n1(yi)}`} fill="none" stroke={trait} strokeWidth={17} strokeLinecap="round" />;
	};
	const W = pas(h.largeur / 2, 1), s = pas(h.sourire, 12), ouv = Math.max(bouche, pas(h.o * 0.55, 12)), by = 92, gorge = '#4a121b', langue = '#e8697a';
	const laBouche = () => {
		if (h.o > 0.5) {
			const y = 26 + 26 * bouche, x = 24 + 6 * bouche;
			return <g><ellipse cx={0} cy={by + 6} rx={x + 5} ry={y + 5} fill={trait} data-argile="plat" /><ellipse cx={0} cy={by + 6} rx={x} ry={y} fill={gorge} data-argile="plat" /><clipPath id={`${id}b`}><ellipse cx={0} cy={by + 6} rx={x} ry={y} /></clipPath><g clipPath={`url(#${id}b)`}><ellipse cx={0} cy={by + 6 + y} rx={x * 0.8} ry={y * 0.5} fill={langue} /></g></g>;
		}
		if (ouv < 0.06) return <path d={`M ${-W} ${n1(by - s * 12)} Q 0 ${n1(by + s * 24)} ${W} ${n1(by - s * 12)}`} fill="none" stroke={trait} strokeWidth={11} strokeLinecap="round" />;
		const H = 18 + 62 * ouv, haut = `M ${-W} ${n1(by - s * 12)} Q 0 ${n1(by + s * 18)} ${W} ${n1(by - s * 12)}`, forme = `${haut} Q ${n1(W * 0.62)} ${n1(by + s * 10 + H)} 0 ${n1(by + s * 10 + H)} Q ${n1(-W * 0.62)} ${n1(by + s * 10 + H)} ${-W} ${n1(by - s * 12)} Z`;
		return <g>
			<path d={forme} fill={trait} stroke={trait} strokeWidth={11} strokeLinejoin="round" data-argile="plat" />
			<path d={forme} fill={gorge} data-argile="plat" />
			<clipPath id={`${id}b`}><path d={forme} /></clipPath>
			<g clipPath={`url(#${id}b)`}>
				<ellipse cx={0} cy={by + s * 10 + H + 8} rx={W * 0.66} ry={H * 0.46} fill={langue} />
				{ouv > 0.22 && <path d={`M ${-W * 0.8} ${n1(by - s * 6 - 22)} H ${n1(W * 0.8)} V ${n1(by - s * 2)} Q 0 ${n1(by + s * 15 + 15)} ${n1(-W * 0.8)} ${n1(by - s * 2)} Z`} fill="#fffaf0" />}
			</g>
		</g>;
	};
	return <g>
		{joues > 0.12 && [-1, 1].map((c) => <ellipse key={c} cx={c * (ecart + 28)} cy={64} rx={31} ry={18} fill={joue} opacity={0.55 * joues} data-argile="plat" />)}
		{oeil(-1)}{oeil(1)}{sourcil(-1)}{sourcil(1)}{laBouche()}
	</g>;
};

// ---------------------------------------------------------------------------------------------------------------------
// Les bras : ils parlent autant que le visage (il montre, il s'indigne, il met les poings sur les hanches)
// ---------------------------------------------------------------------------------------------------------------------
export type GesteObjet = 'auto' | 'aucun' | 'repos' | 'ouvre' | 'hanches' | 'joues' | 'montre_gauche' | 'montre_droite' | 'montre_haut' | 'leve' | 'pouce';
type Main = 'ouverte' | 'poing' | 'index' | 'pouce';
/** la main (x vers l'extérieur, y vers le bas, depuis l'épaule, pour un bras de 170), le coude, l'angle de la main (0 = les doigts vers le haut) */
type Pose = {m: [number, number]; c: [number, number]; r: number; f: Main; pres?: boolean};
const POSES: Record<'repos' | 'ouvre' | 'hanches' | 'montre' | 'montre_haut' | 'leve' | 'pouce', Pose> = {
	repos: {m: [40, 142], c: [84, 48], r: 174, f: 'ouverte'}, ouvre: {m: [138, -8], c: [76, 78], r: 46, f: 'ouverte'}, hanches: {m: [10, 92], c: [168, 26], r: -118, f: 'poing'},
	montre: {m: [172, -44], c: [84, 48], r: 74, f: 'index'}, montre_haut: {m: [96, -150], c: [132, 0], r: 8, f: 'index'}, leve: {m: [104, -158], c: [138, -6], r: 14, f: 'ouverte'}, pouce: {m: [124, -26], c: [92, 74], r: 0, f: 'pouce'},
};
const GANT = '#fdf9f1';
/** un gant : la paume autour de (0, 0), les doigts vers le haut ; `c` : -1 à gauche, 1 à droite (le pouce est toujours du côté du corps) */
const Gant: React.FC<{f: Main; c: number}> = ({f, c}) => {
	const doigt = (d: string, l = 19) => <path d={d} fill="none" stroke={GANT} strokeWidth={l} strokeLinecap="round" />;
	return <g transform={`scale(${-c} 1)`}>
		{f === 'ouverte' && <>{doigt('M -15 -12 L -24 -44')}{doigt('M 0 -16 L -1 -54')}{doigt('M 15 -12 L 22 -45')}{doigt('M 18 8 L 42 -10', 18)}</>}
		{f === 'index' && <>{doigt('M -8 -12 L -9 -62', 20)}{doigt('M 16 10 L 26 -12', 18)}</>}
		{f === 'pouce' && doigt('M 4 -10 L 2 -50', 21)}
		<rect x={-27} y={-25} width={54} height={50} rx={23} fill={GANT} />
		{f !== 'ouverte' && <g fill="none" stroke="#c9bda9" strokeWidth={3.4} strokeLinecap="round" data-argile="creux"><path d="M -9 -14 V 6" /><path d="M 8 -14 V 6" /></g>}
		<rect x={-20} y={20} width={40} height={15} rx={7.5} fill={GANT} />
	</g>;
};
const POIDS = [0.04, 0.1, 0.16, 0.2, 0.2, 0.16, 0.1, 0.04];
/** un bras, de l'épaule (le point 0, 0) à la main ; `quoi(u)` = sa pose il y a `u` images : il glisse de l'une à l'autre */
const Bras: React.FC<{c: -1 | 1; k: number; couleur: string; quoi: (u: number) => Pose; balance: number}> = ({c, k, couleur, quoi, balance}) => {
	const P = POIDS.map((_, i) => quoi(i)), f = P[3].f, moy = (g: (p: Pose) => number) => POIDS.reduce((s, w, i) => s + w * g(P[i]), 0), q = (v: number) => Math.round(v * 2) / 2;
	const [mx, my, cx, cy, r] = [moy((p) => p.m[0]), moy((p) => p.m[1]), moy((p) => p.c[0]), moy((p) => p.c[1]), moy((p) => p.r)].map(q), X = (v: number) => (c * v).toFixed(1);
	const poignet: [number, number] = [mx - Math.sin((r * Math.PI) / 180) * 26, my + Math.cos((r * Math.PI) / 180) * 26], x0 = Math.min(0, mx, cx * 0.6) - 74, x1 = Math.max(0, mx, cx * 0.6) + 74, y0 = Math.min(0, my) - 80, y1 = Math.max(0, my) + 80, g = c < 0 ? -x1 : x0;
	return (
		<div style={{position: 'absolute', left: 0, top: 0, width: 0, height: 0, transform: `scale(${k.toFixed(4)}) rotate(${(balance * c).toFixed(2)}deg)`}}>
			<Argile viewBox={`${g} ${y0} ${x1 - x0} ${y1 - y0}`} largeur={x1 - x0} hauteur={y1 - y0} gros={30} ombre={0.5} style={{left: g, top: y0}} portee={[3, 9, 6, 0.36]}>
				<path d={`M 0 0 C ${X(cx * 0.55)} ${(cy * 0.55).toFixed(1)} ${X(cx)} ${cy.toFixed(1)} ${X(poignet[0])} ${poignet[1].toFixed(1)}`} fill="none" stroke={couleur} strokeWidth={25} strokeLinecap="round" />
				<g transform={`translate(${X(mx)} ${my}) rotate(${c * r}) scale(1.12)`}><Gant f={f} c={c} /></g>
			</Argile>
		</div>
	);
};

// ---------------------------------------------------------------------------------------------------------------------
// Les objets : ceux de l'atelier, ceux de la réserve (un émoji), et les tiens (un dessin, sculpté)
// ---------------------------------------------------------------------------------------------------------------------
/** un objet dessiné par toi : l'origine est au sol, sous son milieu ; y négatif vers le haut (`hauteur` et `largeur` : sa taille en pixels) */
export type DessinObjet = {
	hauteur: number; largeur: number;
	/** où est son visage (centre entre les deux yeux) et sa taille (1 = 230 px de large) */
	visage: {x: number; y: number; taille: number; ecart?: number};
	/** la couleur de ses paupières (celle de son corps), et de ses joues */
	paupiere: string; joue?: string;
	dessin?: (p: {t: number; action: number; variante?: string; id: string}) => React.ReactNode;
	/** ce qui passe devant son visage (une manette, une mousse…) */
	devant?: (p: {t: number; action: number; variante?: string; id: string}) => React.ReactNode;
	/** un objet de l'atelier : son nom et ses couleurs (`OBJETS.tasse`, à reprendre avec d'autres `teintes`) */
	modele?: string; teintes?: string[];
	/** la couleur de ses sourcils et du bord de sa bouche (claire sur un objet sombre) */
	trait?: string;
};
const POINT = 1 / 1.6;   // un point de l'écran vaut 1,6 point des images de l'atelier
/** nom : [couleurs, visage en points (x, y, taille, écart), couleur des sourcils si elle change, grandeur] ; le visage est donné pour l'objet à sa taille d'atelier, les pieds en (0, 0) */
const ATELIER: Record<string, {t: string[]; v: [number, number, number, number]; trait?: string; p?: string; g?: number}> = {
	grille_pain: {t: ['#d9583b', '#cfd3da', '#2b2b33'], v: [-14, -240, 1.12, 66]},
	tasse: {t: ['#2f7f86', '#4a2a1a'], v: [-30, -206, 1, 62]},
	bouilloire: {t: ['#c8402f', '#cfd3da', '#2b2b33'], v: [0, -226, 1.08, 64]},
	cafetiere: {t: ['#8f9bb0', '#2b2b33'], v: [0, -412, 0.86, 62]},
	frigo: {t: ['#8fc3c0', '#e6e9ec', '#2b2b33'], v: [-26, -392, 1.2, 66]},
	micro_ondes: {t: ['#e8dcc6', '#7f8a99', '#20242c'], v: [-78, -226, 1.02, 68], p: '#7f8a99'},
	machine_a_laver: {t: ['#f2f2f0', '#cfd3da', '#20242c', '#4a6fa8'], v: [0, -300, 0.95, 62], trait: '#f7efe2', p: '#4a6fa8'},
	chaussette: {t: ['#3f6fb8', '#e2643c', '#f3e9dc'], v: [100, -388, 0.9, 60]},
	brosse_a_dents: {t: ['#35a7a0', '#ffffff', '#7fd0f0'], v: [0, -332, 0.96, 50]},
	poubelle: {t: ['#4f9a5b', '#cfd3da', '#2b2b33'], v: [0, -268, 1.18, 64], g: 0.9},
	robinet: {t: ['#cfd3da', '#d9583b'], v: [78, -206, 0.9, 48], p: '#aeb4bf'},
	seche_cheveux: {t: ['#e05c8a', '#2b2b33', '#cfd3da'], v: [74, -446, 1.02, 62]},
	ampoule: {t: ['#f7ecc8', '#b9bec6', '#2b2b33'], v: [0, -436, 1.14, 64]},
	reveil: {t: ['#e2643c', '#fbf3e2', '#d9dce0', '#2b2b33'], v: [0, -270, 1.08, 62], p: '#e2643c'},
	parapluie: {t: ['#c8402f', '#e2643c', '#cfd3da', '#3a4550'], v: [0, -566, 1.12, 64]},
	aspirateur: {t: ['#e2643c', '#2b2b33', '#cfd3da'], v: [50, -206, 1.02, 64]},
	fer_a_repasser: {t: ['#4a7fc1', '#cfd3da', '#f2f2f0'], v: [98, -138, 0.76, 60]},
	telecommande: {t: ['#2b2f38', '#e8e8e8', '#c8402f'], v: [0, -424, 0.94, 58], trait: '#f7efe2', p: '#4a5060'},
	oreiller: {t: ['#f4efe6', '#d9cdb8'], v: [0, -236, 1.36, 66]},
	radiateur: {t: ['#f2f2f0', '#cfd3da'], v: [0, -290, 1.3, 66]},
};
/** où s'attachent les bras de quelques objets (0 : au sol, 1 : tout en haut) */
const EPAULES: Record<string, number> = {aspirateur: 0.27, fer_a_repasser: 0.2, robinet: 0.24, parapluie: 0.46, bouilloire: 0.34, chaussette: 0.5, micro_ondes: 0.4, brosse_a_dents: 0.28};
/** où passe le visage quand l'objet change de forme : (décalage en points, grandeur) */
const AILLEURS: Record<string, [number, number, number]> = {parapluie_ferme: [0, 128, 0.82], parapluie_retourne: [0, 62, 0.9]};
const VARIANTES: Record<string, string> = {'parapluie|retourne': 'parapluie_retourne', 'parapluie|ferme': 'parapluie_ferme'};
/** les objets modélisés : leur taille à l'écran (à `taille` = 1), leur visage, leurs couleurs */
export const OBJETS: Record<string, DessinObjet> = Object.fromEntries(Object.entries(ATELIER).map(([n, a]) => {
	const F = PIECES[`vivant-${n}`], w = F.l * POINT, v = (F.face![1] + F.face![3]) * POINT, e = (a.g || 1) * Math.min(1.5, 700 / w, 790 / v);
	return [n, {hauteur: v * e, largeur: w * e, visage: {x: a.v[0] * e, y: a.v[1] * e, taille: a.v[2] * e, ecart: a.v[3]}, paupiere: a.p || a.t[0], trait: a.trait, modele: n, teintes: a.t}];
}));
const codeDe = (e: string) => { const f = fichierEmo(e); return f ? f.slice(f.lastIndexOf('/') + 1, -5) : null; };
type Fiche = DessinObjet & {emo?: string; ecran?: number[]};
type Teinte = string | (string | undefined)[];
/** l'objet demandé : un nom de l'atelier, un émoji de la réserve, ou un dessin. Un objet inconnu, ou qui a déjà un visage, arrête le montage avec la raison : jamais un autre objet à sa place */
export const ficheObjet = (objet: string | DessinObjet, teinte?: Teinte, visage?: Partial<DessinObjet['visage']>): Fiche => {
	const corriger = (f: Fiche): Fiche => ({...f, visage: {...f.visage, ...visage}});
	if (typeof objet !== 'string' || OBJETS[objet]) {
		const O = typeof objet === 'string' ? OBJETS[objet] : objet; if (!O.modele) return corriger(O);
		const l = O.teintes || ATELIER[O.modele].t, t = l.map((c, i) => (Array.isArray(teinte) ? teinte[i] : i ? undefined : teinte) || c), a = ATELIER[O.modele]; return corriger({...O, teintes: t, paupiere: a.p && a.p !== a.t[0] ? O.paupiere : t[0]});
	}
	const code = codeDe(objet), V = code ? VISAGES[code] : undefined;
	if (!V) throw new Error(code && EMOS.has(code) ? `objets : ${objet} ne peut pas parler (il a déjà des yeux, ou n'a pas de place pour un visage) : prends un autre objet` : `objets : l'objet « ${objet} » n'existe pas. Un nom de l'atelier (${Object.keys(OBJETS).join(', ')}), un émoji en 3D, ou un dessin à toi`);
	const [x, y, w, ecart, p, bx, by, bw, bh] = V, T = Math.min(610 / bw, 640 / bh);
	return corriger({hauteur: bh * T, largeur: bw * T, visage: {x: (x - bx - bw / 2) * T, y: (y - by - bh) * T, taille: (w * T) / (2 * (ecart + 40)), ecart}, paupiere: p, emo: objet, ecran: [T, -(bx + bw / 2) * T, -(by + bh) * T], trait: undefined});
};
/** la grandeur de ses bras, selon la sienne */
const bras = (O: Fiche) => Math.max(1, Math.min(1.36, O.hauteur / 420));
/** ce qu'il prend de place d'un côté de son pied (un robinet penche d'un côté : ce n'est pas toujours sa moitié) */
const etendue = (O: Fiche, gauche: boolean) => { if (!O.modele) return O.largeur / 2; const F = PIECES[`vivant-${O.modele}`], m = F.face![0] + F.face![2] / 2; return ((gauche ? m : F.l - m) * O.largeur) / F.l; };
/** un objet très profond (une poubelle, une bouilloire) recule sur la table : son pied ne dépasse jamais le bord */
const recul = (O: Fiche) => { if (!O.modele) return 0; const F = PIECES[`vivant-${O.modele}`], pied = F.face![1] + F.face![3]; return Math.max(0, ((F.h - pied) * O.hauteur) / pied - 54); };
/** un objet modélisé, peint une fois à ses couleurs ; `n` : son image */
const Modele: React.FC<{n: string; teintes: string[]; e: number; style?: React.CSSProperties}> = ({n, teintes, e, style}) => {
	const F = PIECES[`vivant-${n}`], ref = useRef<HTMLCanvasElement>(null), la = useImages([`objets/vivant-${n}.webp`, `objets/vivant-${n}-r.webp`]), [x, y, l, h] = F.face!, k = POINT * e, cle = teintes.join('|');
	useLayoutEffect(() => { const c = ref.current, p = la ? peindre(`vivant-${n}`, teintes) : null; if (!c || !p) return; c.width = p.width; c.height = p.height; c.getContext('2d')!.drawImage(p, 0, 0); }, [la, n, cle]);
	return <canvas ref={ref} style={{position: 'absolute', maxWidth: 'none', left: -(x + l / 2) * k, top: -(y + h) * k, width: F.l * k, height: F.h * k, ...style}} />;
};
/** où sont les flancs de l'objet à cette hauteur (`q` : 0 au sol, 1 en haut), pour y accrocher ses bras : lus dans son image */
const FLANCS = new Map<string, [number, number]>();
const useFlancs = (O: Fiche, q: number): [number, number] => {
	const f = O.modele ? `objets/vivant-${O.modele}.webp` : O.emo ? fichierEmo(O.emo)! : null, la = useImages(f ? [f] : []), w = O.largeur / 2, rien: [number, number] = [-w * 0.92, w * 0.92]; if (!f || !la) return rien;
	const cle = f + q; let v = FLANCS.get(cle);
	if (!v) {
		const I = imageDe(f)!, L = I.naturalWidth, H = I.naturalHeight, B = O.modele ? PIECES[`vivant-${O.modele}`].face! : null, V = O.emo ? VISAGES[codeDe(O.emo)!] : null, b = B ? [B[0] + B[2] / 2 - L / 2, 0, L, B[1] + B[3]] : [V![5] * L, V![6] * H, V![7] * L, V![8] * H];
		const c = toileDe(L, 5), g = c.getContext('2d', {willReadFrequently: true})!; g.drawImage(I, 0, -Math.round(b[1] + b[3] * (1 - q)) + 2); const D = g.getImageData(0, 2, L, 1).data; let x0 = L, x1 = 0; for (let x = 0; x < L; x++) if (D[x * 4 + 3] > 120) { if (x < x0) x0 = x; x1 = x; }
		v = x1 > x0 ? [(x0 - b[0] - b[2] / 2) / b[2], (x1 - b[0] - b[2] / 2) / b[2]] : [-0.46, 0.46]; FLANCS.set(cle, v);
	}
	return [v[0] * O.largeur, v[1] * O.largeur];
};

// ce que chaque objet de l'atelier sait faire quand on l'actionne (`action`) ou quand il change (`variante`)
const BRULE = ['#3a231a', '#1d110c'];
/** une bouffée de fumée ou de vapeur, peinte une fois : une matière qui s'effiloche (du bruit lissé), éclairée d'en haut à gauche */
const BOUFFEES = new Map<string, HTMLCanvasElement>();
const bouffee = (couleur: string, n: number) => {
	const cle = couleur + n, deja = BOUFFEES.get(cle); if (deja) return deja; const N = 160, c = toileDe(N, N), g = c.getContext('2d')!, I = g.createImageData(N, N), D = new Float32Array(N * N), C = rvb(ton(couleur, 0.86, 0.5)), S = rvb(ombree(couleur, 0.5));
	const grain = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), h = (p: number, q: number) => hasard(p * 57 + q * 131 + n * 977); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
	const nuage = (x: number, y: number) => grain(x, y) * 0.52 + grain(x * 2.1 + 9, y * 2.1) * 0.27 + grain(x * 4.3, y * 4.3 + 5) * 0.14 + grain(x * 8.7, y * 8.7) * 0.07;
	for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x / N) * 2 - 1, v = (y / N) * 2 - 1, X = u * 2.1 + 20, Y = v * 2.1 + 20, w = nuage(X * 0.8 + 40, Y * 0.8) - 0.5; D[y * N + x] = Math.max(0, Math.min(1, (1 - Math.hypot(u, v)) * 1.7 - 0.5 + (nuage(X + w * 2.2, Y - w * 2.2) - 0.5) * 2.6)); }
	for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const d = D[y * N + x], q = D[Math.max(0, y - 7) * N + Math.max(0, x - 5)], l = Math.max(0, Math.min(1, 0.46 + (d - q) * 0.95 - (d > 0.9 ? 0.06 : 0))), o = (y * N + x) * 4; for (let k = 0; k < 3; k++) I.data[o + k] = 255 * (S[k] + (C[k] - S[k]) * l); I.data[o + 3] = 255 * d * d * (3 - 2 * d) * 0.92; }
	g.putImageData(I, 0, 0); BOUFFEES.set(cle, c); return c;
};
/** de la fumée qui monte de (0, 0) : `l` de large au départ, `h` de haut */
const Volutes: React.FC<{t: number; l: number; h: number; force: number; couleur: string; n?: number; style?: React.CSSProperties}> = ({t, l, h, force, couleur, n = 13, style}) => {
	const ref = useRef<HTMLCanvasElement>(null), L = l + 420, H = h + 220;
	useLayoutEffect(() => {
		const g = ref.current!.getContext('2d')!, R = 0.6; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, L * R, H * R); g.imageSmoothingQuality = 'low';
		for (let i = 0; i < n; i++) { const w = t * 0.42 + i / n + hasard(i) * 0.06, p = w - Math.floor(w), tour = Math.floor(w), q = i + tour * 31, r = (60 + 150 * p) * (0.8 + 0.4 * hasard(q + 2)), x = L / 2 + (hasard(q + 4) - 0.5) * l * (0.8 + p) + Math.sin(t * 1.3 + i * 1.7) * 34 * p + 46 * p * p, y = H - 90 - p ** 0.86 * h; g.globalAlpha = force * Math.min(1, p * 7) * (1 - p) ** 0.95; g.setTransform(R, 0, 0, R, x * R, y * R); g.rotate((hasard(q + 9) - 0.5) * 1.3 + p * 0.7 * (hasard(q) - 0.5)); if (hasard(q + 3) > 0.5) g.scale(1, -1); g.drawImage(bouffee(couleur, i % 4), -r, -r, 2 * r, 2 * r); }
		g.globalAlpha = 1;
	});
	return <canvas ref={ref} width={Math.round(L * 0.6)} height={Math.round(H * 0.6)} style={{position: 'absolute', left: -L / 2, top: -H + 90, width: L, height: H, ...style}} />;
};
type Jeu = {t: number; action: number; elan: number; variante?: string; O: Fiche; e: number; id: string};
/** ce qui passe derrière lui, puis devant lui */
const derriereLui = ({O, e, action, t}: Jeu): React.ReactNode => {
	if (O.modele === 'reveil') return null;
	if ((O.modele === 'tasse' || O.modele === 'bouilloire' || O.modele === 'cafetiere') && action > 0.02) { const [x, y, l] = O.modele === 'tasse' ? [-30, -318, 170] : O.modele === 'bouilloire' ? [-318, -380, 30] : [-214, -480, 30]; return <div style={{position: 'absolute', left: x * e, top: y * e}}><Volutes t={t} l={l * e} h={360} force={0.85 * action} couleur="#f4f7fa" n={11} /></div>; }
	return null;
};
const devantLui = ({O, e, action, elan, variante, t, id}: Jeu): React.ReactNode => {
	const Q = (x: number, y: number, z: React.ReactNode, style?: React.CSSProperties) => <div style={{position: 'absolute', left: x * e, top: y * e, ...style}}>{z}</div>;
	if (O.modele === 'grille_pain') {
		const c = variante === 'brule' ? BRULE : ['#f3d9a4', '#b9743a'], sort = Math.max(0, action + elan) * 176;
		const pain = (i: number, x: number, y: number, r: number, d: number) => <div key={i} style={{position: 'absolute', left: (x - 200) * e, top: (y - 460) * e, width: 400 * e, height: 460 * e, overflow: 'hidden'}}><Modele n="tranche" teintes={c} e={e * 0.97} style={{transform: `translate(${200 * e}px, ${(460 + 334 - sort - d) * e}px) rotate(${(r * action).toFixed(2)}deg)`}} /></div>;
		const chaud = (1 - Math.min(1, action * 3)) * (variante === 'froid' ? 0 : 0.85);
		return <>{chaud > 0.02 && [[-404, 316], [-381, 330]].map(([y, l]) => <div key={y} style={{position: 'absolute', left: (-l / 2) * e, top: y * e, width: l * e, height: 7 * e, borderRadius: 4, opacity: chaud, background: 'linear-gradient(180deg, #ff5a1c, #ffa94a)'}} />)}{pain(0, 6, -402, 2.4, 10)}{pain(1, -2, -379, -2, 0)}{Q(268, -176 - 118 * Math.min(1, action), <Modele n="levier" teintes={['#2b2b33', '#cfd3da']} e={e} />)}</>;
	}
	if (O.modele === 'reveil' && action > 0.02) { const s = Math.sin(t * 62) * action; return Q(0, -508, <Modele n="marteau" teintes={['#d9dce0', '#2b2b33']} e={e} style={{transform: `rotate(${(s * 15).toFixed(1)}deg)`, transformOrigin: '50% 90%'}} />); }
	if (O.modele === 'chaussette' && variante === 'trou') return Q(-168, -96, <Argile viewBox="-60 -50 120 100" largeur={120 * e} hauteur={100 * e} style={{left: -60 * e, top: -50 * e}}><ellipse cx={0} cy={0} rx={38} ry={29} fill="#2a1712" data-argile="plat" /><path d="M -36 -8 l -13 -9 M -20 -25 l -6 -14 M 8 -28 l 3 -15 M 30 -18 l 12 -11 M 37 6 l 15 4 M 18 26 l 8 13 M -14 27 l -5 14 M -34 13 l -14 7" stroke="#f3e9dc" strokeWidth={6} strokeLinecap="round" /></Argile>);
	if (O.modele === 'brosse_a_dents' && action > 0.02) return Q(0, -742, <Argile viewBox="-90 -80 180 160" largeur={180 * e} hauteur={160 * e} style={{left: -90 * e, top: -80 * e, transform: `scale(${(1.5 * rebond(action)).toFixed(3)})`}}>{[[-26, 16, 27], [22, 20, 29], [0, -4, 33], [-32, -18, 20], [31, -14, 21], [4, -34, 19]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={i % 3 ? '#ffffff' : '#dff4fb'} />)}</Argile>);
	if (O.modele === 'robinet' && action > 0.02) { const w = Math.floor(t * 12) % 6, L = (i: number) => 17 + 5 * Math.sin((i + w) * 1.05), b = [0, 1, 2, 3, 4, 5, 6], h = 296 * Math.min(1, action * 1.4); return Q(-175, -300, <Argile viewBox="-60 0 120 330" largeur={120 * e} hauteur={330 * e} style={{left: -60 * e, top: 0}}><path d={`M ${-L(0)} 0 ${b.map((i) => `L ${(-L(i)).toFixed(1)} ${((h * i) / 6).toFixed(1)}`).join(' ')} ${[...b].reverse().map((i) => `L ${L(i + 2).toFixed(1)} ${((h * i) / 6).toFixed(1)}`).join(' ')} Z`} fill="#7cc6f2" stroke="#7cc6f2" strokeWidth={8} strokeLinejoin="round" data-argile="verre" />{action > 0.7 && [0, 1, 2, 3].map((i) => <circle key={i} cx={-42 + i * 28 + 3 * ((w + i) % 3)} cy={h + 8 - 10 * ((w + i * 2) % 3)} r={11 + ((w + i) % 3) * 2} fill="#9ad6f7" data-argile="verre" />)}</Argile>); }
	if (O.modele === 'fer_a_repasser' && action > 0.02) return Q(-240, -20, <Volutes t={t * 1.6} l={120} h={230} force={0.62 * action} couleur="#f4f7fa" n={11} />);
	void id; return null;
};

/** ce que le visage fait de la voix : la bouche suit les mots, lissée sur trois images */
const lisse = (f: (t: number) => number, t: number) => (f(t) + f(t - 1 / 30) * 0.6 + f(t - 2 / 30) * 0.3) / 1.9;
/** l'ombre de l'objet sur ce qui le porte : serrée dessous, plus douce vers la droite ; elle s'éclaircit quand il saute */
const Pied: React.FC<{l: number; haut: number; pose: [number, number]}> = ({l, haut, pose: [a, b]}) => { const k = 1 / (1 + haut / 260), m = (a + b) / 2, p = Math.max(l * 0.2, b - a); return <><div style={{position: 'absolute', left: m * 0.5 - l * 0.52, top: -l * 0.075, width: l * 1.34, height: l * 0.2, background: 'radial-gradient(50% 50% at 46% 50%, rgba(20,8,6,.36), rgba(20,8,6,.16) 55%, rgba(20,8,6,0))', opacity: k, transform: `translateX(${(haut * 0.24).toFixed(1)}px) scale(${(0.86 + 0.14 * k).toFixed(3)})`}} /><div style={{position: 'absolute', left: m - p * 0.56, top: -15, width: p * 1.12, height: 34, background: 'radial-gradient(50% 50% at 50% 50%, rgba(14,5,4,.72), rgba(14,5,4,.4) 52%, rgba(14,5,4,0))', opacity: k * k, transform: `scale(${(0.8 + 0.2 * k).toFixed(3)})`}} /></>; };

/** un objet vivant, posé en (x, sol) */
export const ObjetVivant: React.FC<{objet: string | DessinObjet; x?: number; sol?: number; taille?: Anime; humeur?: Suite<HumeurObjet>; mouvement?: Suite<MouvementObjet>; regard?: Anime; action?: Anime; variante?: string; teinte?: Teinte; visage?: Partial<DessinObjet['visage']>; geste?: Suite<GesteObjet>; parle?: boolean; entree?: boolean; ombre?: boolean}> = ({objet, x = 540, sol = SOL_OBJET, taille = 1, humeur = 'neutre', mouvement = 'repos', regard, action = 0, variante, teinte, visage, geste = 'auto', parle = true, entree = false, ombre = true}) => {
	const t = useTA(), tv = useTempsVideo();
	const id = 'ob' + useId().replace(/:/g, '');
	const O = ficheObjet(objet, teinte, visage);
	const [h1, h0, dh] = etat<HumeurObjet>(humeur, t, 'neutre');
	const kh = entreA(t, dh, dh + 0.22, 0, 1, Easing.inOut(Easing.cubic));
	const H = melH(HUMEURS[h0] || HUMEURS.neutre, HUMEURS[h1] || HUMEURS.neutre, kh);
	const [m1, , dm] = etat<MouvementObjet>(mouvement, t, 'repos');
	const bouche = parle ? Math.min(1, lisse(boucheA, tv) * 0.95) : 0;
	const per = 2.9 + hasard(Math.floor(tv / 4.1)) * 1.9, ph = (tv + 1.4) % per;   // jamais un clignement à la première image
	const yeux = ph < 0.06 ? 0.2 : ph < 0.12 ? 0 : ph < 0.18 ? 0.5 : 1;
	const rg = val(regard, t, Math.sin(tv * 0.41) * 0.18 + (hasard(Math.floor(tv * 0.7)) - 0.5) * 0.25, 0.25);
	const ac = val(action, t, 0, 0.35), s = val(taille, t, 1, 0.5);
	// ce qui saute (les tartines) dépasse, puis retombe à sa place
	const cles = Array.isArray(action) ? action : [], dc = [...cles].reverse().find(([q]) => q <= t), ue = dc ? t - dc[0] : 9, elan = dc && dc[0] > 0.02 && dc[1] > 0.5 && ue < 0.62 ? 0.62 * Math.sin((Math.min(1, ue / 0.62) ** 0.7) * Math.PI) : 0;
	let dx = 0, dy = 0, rot = 0, sx = 1, sy = 1 + 0.012 * Math.sin(tv * 2.3);
	sy += 0.045 * bouche; sx -= 0.024 * bouche; let courbe = 1.7 * Math.sin(tv * 2.1) + 1.8 * bouche * Math.sin(tv * 5.3);   // il se courbe, le pied toujours posé sur la table
	const uh = t - dh; if (dh > 0.05 && uh >= 0 && uh < 0.42) { const c = uh < 0.12 ? -Math.sin((uh / 0.12) * Math.PI) * 0.11 : Math.sin(((uh - 0.12) / 0.3) * Math.PI) * 0.09; sy *= 1 + c; sx *= 1 - c * 0.7; dy -= c > 0 ? c * 260 : 0; }
	const u = t - dm;
	if (m1 === 'rebond') { const p = Math.abs(Math.sin(u * 5.2)), c = 1 - p; dy -= p * 46; sy *= 1 - 0.09 * c * c; sx *= 1 + 0.07 * c * c; }
	else if (m1 === 'penche') { courbe += 6 * Math.sin(u * 1.7); rot += 1.6 * Math.sin(u * 1.7 - 0.25); }
	else if (m1 === 'tremble') { const n = Math.floor(tv * 30); dx += (hasard(n) - 0.5) * 16; rot += (hasard(n + 5) - 0.5) * 4; }
	else if (m1 === 'danse') { rot += 9 * Math.sin(u * 4.4); dy -= Math.abs(Math.sin(u * 4.4)) * 26; }
	else if (m1 === 'fier') { const k = entreA(u, 0, 0.35); courbe += -4 * k; sx *= 1 + 0.04 * k; sy *= 1 + 0.06 * k; }
	else if (m1 === 'saute') { const d = 0.62, p = Math.min(1, Math.max(0, u / d)); if (u < d) { dy -= Math.sin(p * Math.PI) * 190; rot += Math.sin(p * Math.PI * 2) * 8; } const ecrase = u < 0.08 ? u / 0.08 : u > d && u < d + 0.18 ? 1 - (u - d) / 0.18 : 0; sy *= 1 - 0.14 * ecrase; sx *= 1 + 0.1 * ecrase; }
	if (O.modele === 'reveil' && ac > 0.02) { rot += Math.sin(tv * 58) * 2.6 * ac; dx += Math.sin(tv * 71) * 5 * ac; }
	if (entree) { const k = ressortA(t, 0, 170, 11); dy += (1 - k) * -600; }
	const enlair = Math.max(0, -dy); dy -= Math.abs(Math.sin((rot * Math.PI) / 180)) * O.largeur * 0.4;   // il bascule sur un coin de son pied, il ne s'enfonce pas dans la table
	// le parapluie se ferme d'un coup : il se pince, puis c'est l'autre
	const plie = O.modele === 'parapluie' && variante !== 'retourne' && ac > 0.02, bati = O.modele ? VARIANTES[`${O.modele}|${plie && ac > 0.5 ? 'ferme' : variante || ''}`] || O.modele : '', pince = plie && ac < 0.98 ? 1 - 0.8 * Math.sin(ac * Math.PI) : 1;
	const e = O.modele ? O.hauteur / ((PIECES[`vivant-${O.modele}`].face![1] + PIECES[`vivant-${O.modele}`].face![3]) * POINT) : 1, A = AILLEURS[bati], v = A ? {...O.visage, x: O.visage.x + A[0] * e, y: O.visage.y + A[1] * e, taille: O.visage.taille * A[2]} : O.visage, voulue = EPAULES[O.modele || ''] || 0.42, large = useFlancs(O, voulue),
		// sur un objet étroit, ses bras partent de sous sa bouche, jamais du coin de ses yeux
		etroit = !O.modele && Math.abs(v.y + O.hauteur * voulue) < 95 * v.taille && Math.min(v.x - large[0], large[1] - v.x) < ((v.ecart || 62) + 60) * v.taille, q = etroit ? Math.max(0.12, (-v.y - 105 * v.taille) / O.hauteur) : voulue, flancs = useFlancs(O, q), assise = useFlancs(O, 0.035), J: Jeu = {t: tv, action: ac, elan, variante, O, e, id};
	// les bras : ce que dit `geste`, sinon ce que disent son humeur, son mouvement et son regard ; quand il explique, ses mains parlent avec lui
	const L = bras(O), epaule = -O.hauteur * q, [gx] = etat<GesteObjet>(geste, t, 'auto');
	const poser = (p: Pose, c: -1 | 1): Pose => {
		const bas = -epaule / L - 26, mince = Math.max(0, 78 - Math.abs(c < 0 ? flancs[0] : flancs[1])) / L, y = Math.min(p.m[1], bas), bord = ((c < 0 ? x : 1080 - x) / s - Math.abs(c < 0 ? flancs[0] : flancs[1])) / L, libre = Math.max(20, bord - (p.f === 'index' ? 112 : 92));
		// sur un objet étroit (un parapluie, une clé), une main levée ne passe jamais devant son visage
		const haut = epaule + y * L, devant = !p.pres && haut > v.y - 150 * v.taille && haut < v.y + 120 * v.taille ? (c * v.x + ((v.ecart || 62) + 74) * v.taille - Math.abs(c < 0 ? flancs[0] : flancs[1])) / L + 34 : -999;
		const mx = Math.max(devant, p.m[0] + (p.m[1] - y) * 0.9 + (p.f === 'index' ? 0 : mince)), trop = Math.max(0, mx - libre); return {...p, m: [mx - trop, y - trop * 0.35], c: [Math.min(p.c[0] + mince * 0.6 - trop * 0.25, Math.max(26, bord - 56)), Math.min(p.c[1], bas) + trop * 0.12]};   // la main et le coude restent dans l'image
	};
	const pose1 = (c: -1 | 1, n: number): Pose => {
		const a = t - n / 30, film = tv - n / 30, [g] = etat<GesteObjet>(geste, a, 'auto'), [hu] = etat<HumeurObjet>(humeur, a, 'neutre'), [mo, , db] = etat<MouvementObjet>(mouvement, a, 'repos'), r = regard === undefined ? 0 : val(regard, a, 0, 0.25);
		const joues: Pose = {m: [((v.ecart || 62) + 86) * v.taille / L - Math.abs(c < 0 ? flancs[0] : flancs[1]) / L + c * (v.x / L), (v.y + 112 * v.taille - epaule) / L], c: [96, 26], r: -22, f: 'ouverte', pres: true}, de = (z: GesteObjet): Pose => (z === 'joues' ? joues : z === 'montre_gauche' ? (c < 0 ? POSES.montre : POSES.hanches) : z === 'montre_droite' ? (c > 0 ? POSES.montre : POSES.hanches) : z === 'montre_haut' ? (c > 0 ? POSES.montre_haut : POSES.hanches) : z === 'pouce' ? (c > 0 ? POSES.pouce : POSES.repos) : POSES[z as 'repos'] || POSES.repos);
		if (g !== 'auto') return de(g);
		if (mo === 'saute' && a - db < 0.75) return POSES.leve;
		if (mo === 'danse') return Math.sin((a - db) * 4.4) * c > 0 ? POSES.leve : POSES.repos;
		if (mo === 'fier') return POSES.hanches;
		if (Math.abs(r) > 0.5) return r * c > 0 ? POSES.montre : hu === 'colere' || hu === 'vexe' || hu === 'malicieux' ? POSES.hanches : POSES.repos;
		if (hu === 'choc') return joues;
		if (hu === 'colere' || hu === 'vexe') return POSES.hanches;
		if (hu === 'rire' || hu === 'content') return POSES.ouvre;
		if (hu === 'malicieux') return c > 0 ? POSES.montre_haut : POSES.hanches;
		if (hu === 'fatigue' || !parle) return POSES.repos;
		const j = Math.floor(film / 1.7), z = hasard(j * 7 + 3), voix = boucheA(j * 1.7 + 0.3) + boucheA(j * 1.7 + 0.5) + boucheA(j * 1.7 + 0.8) > 0.1; return voix && (z > 0.66 || (z > 0.33 ? c > 0 : c < 0)) ? POSES.ouvre : POSES.repos;
	};
	const demi = Math.ceil(((v.ecart || 62) + 86) / 10) * 10;
	const corps = (
		<div style={{position: 'absolute', left: 0, top: 0, width: 0, height: 0, transform: `translate(0px, ${dy.toFixed(2)}px) rotate(${rot.toFixed(3)}deg) skewX(${(-courbe).toFixed(3)}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`}}>
			{derriereLui(J)}
			<div style={{position: 'absolute', left: 0, top: 0, width: 0, height: 0, transform: pince !== 1 ? `scaleX(${pince.toFixed(3)})` : undefined}}>
				{O.modele && <Modele n={bati} teintes={O.teintes!} e={e} />}
				{O.modele === 'ampoule' && ac > 0.01 && <Modele n="ampoule" teintes={['#ffd84f', ...O.teintes!.slice(1)]} e={e} style={{opacity: Math.min(1, ac)}} />}
				{O.emo && <Emo e={O.emo} taille={O.ecran![0]} style={{position: 'absolute', left: O.ecran![1], top: O.ecran![2]}} />}
				{O.dessin && <Argile viewBox={`${-O.largeur / 2 - 60} ${-O.hauteur - 90} ${O.largeur + 120} ${O.hauteur + 130}`} largeur={O.largeur + 120} hauteur={O.hauteur + 130} marge={90} style={{left: -O.largeur / 2 - 60, top: -O.hauteur - 90}}>{O.dessin({t: tv, action: ac, variante, id})}</Argile>}
			</div>
			<EnMatiere m={O.dessin || A_PLAT ? undefined : 'vinyle'}>
				<div style={{position: 'absolute', left: v.x, top: v.y, width: 0, height: 0, transform: `scale(${v.taille.toFixed(4)})`}}>
					<Argile viewBox={`${-demi} -154 ${2 * demi} 356`} largeur={2 * demi} hauteur={356} gros={34} ombre={0.5} style={{left: -demi, top: -154}} portee={[1, 5, 4, 0.44]}>
						<VisageObjet h={H} rire={h1 === 'rire' && kh > 0.5} bouche={bouche} yeux={yeux} regard={rg} ecart={v.ecart} paupiere={O.paupiere} joue={O.joue} trait={O.trait} id={id} />
					</Argile>
				</div>
				{devantLui(J)}
				{O.devant && <Argile viewBox={`${-O.largeur / 2 - 60} ${-O.hauteur - 90} ${O.largeur + 120} ${O.hauteur + 130}`} largeur={O.largeur + 120} hauteur={O.hauteur + 130} marge={90} style={{left: -O.largeur / 2 - 60, top: -O.hauteur - 90}}>{O.devant({t: tv, action: ac, variante, id})}</Argile>}
				{gx !== 'aucun' && ([-1, 1] as const).map((c) => <div key={c} style={{position: 'absolute', left: (c < 0 ? flancs[0] + 9 : flancs[1] - 9), top: epaule, width: 0, height: 0}}><Bras c={c} k={L} couleur={ombree(O.teintes ? O.teintes[0] : O.paupiere, 0.62)} quoi={(n) => poser(pose1(c, n), c)} balance={3.4 * Math.sin(tv * 2.1 + c)} /></div>)}
			</EnMatiere>
		</div>
	);
	return <div style={{position: 'absolute', left: 0, top: 0, width: 0, height: 0, transform: `translate(${(x + dx).toFixed(2)}px, ${(sol - recul(O) * s).toFixed(2)}px) scale(${s.toFixed(4)})`}}>{ombre && <Pied l={O.largeur} haut={enlair} pose={assise} />}{corps}</div>;
};

// ---------------------------------------------------------------------------------------------------------------------
// Les pièces de la maison : un fond un peu flou, et le plan de travail où l'objet est posé
// ---------------------------------------------------------------------------------------------------------------------
/** la caméra : `z` = son avancée, `zd` = celle du fond (plus loin, il bouge moins), `x`, `y` = ce qu'elle glisse, `ox`, `oy` = ce qu'elle regarde */
export type Vue = {z: number; zd: number; x: number; y: number; ox: number; oy: number};
const FIXE: Vue = {z: 1, zd: 1, x: 0, y: 0, ox: 540, oy: 960}, GRANDES = new Map<string, HTMLCanvasElement>();
/** le même glissement, mais jamais au point de découvrir le bord de l'image (elle dépasse de 40 à gauche et à droite) */
export const tenir = (x: number, z: number, o: number) => Math.max(1080 - (o + (1120 - o) * z), Math.min(-(o + (-40 - o) * z), x));
/** une image de la pièce, mise une fois à la taille de l'écran */
const agrandie = (nom: string, source: CanvasImageSource, l: number, h: number, r: number) => { const cle = `${nom}|${r}`; let c = GRANDES.get(cle); if (!c) { c = toileDe(l * r, h * r); const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(source, 0, 0, c.width, c.height); if (GRANDES.size > 5) GRANDES.delete(GRANDES.keys().next().value as string); GRANDES.set(cle, c); } return c; };
/** le meuble cache-t-il tout ce qui est derrière lui ? (la table du jardin, non : on voit l'herbe entre ses pieds) */
const PLEINES = new Map<string, boolean>();
const opaque = (nom: string, i: HTMLImageElement) => { let v = PLEINES.get(nom); if (v === undefined) { const c = toileDe(24, 24), g = c.getContext('2d', {willReadFrequently: true})!; g.drawImage(i, 0, 0, 24, 24); v = g.getImageData(0, 4, 24, 20).data.every((a, k) => k % 4 !== 3 || a > 250); PLEINES.set(nom, v); } return v; };
/** l'eau de la douche (« douche » : la baignoire, l'eau ouverte) : des filets qui tombent de la pomme, à sa place dans l'image. `k` = ce que la caméra fait du fond ; `devant` : quelques filets passent devant celui qui se lave */
const POMME = {x: 203, y: 446, r: 150, bas: 1262};
const jets = (g: CanvasRenderingContext2D, t: number, devant: boolean) => {
	g.lineCap = 'round'; const H = POMME.bas - POMME.y;
	for (let i = 0; i < (devant ? 15 : 34); i++) {
		const q = i + (devant ? 100 : 0), u = -1 + 2 * alea(q * 3 + 1), prof = Math.sqrt(1 - u * u) * (alea(q * 7 + 2) * 2 - 1), x0 = POMME.x + u * POMME.r, dx = u * 46, v = 1750 + 500 * alea(q + 9), l = 90 + 150 * alea(q * 5 + 4), pas = l + 26 + 60 * alea(q * 11 + 3), d = (t * v + alea(q * 13 + 8) * pas) % pas, y0 = POMME.y + prof * 9;
		g.strokeStyle = `rgba(${i % 3 ? '232,247,255' : '176,222,242'},${(devant ? 0.42 : 0.62) * (0.7 + 0.3 * alea(q + 40))})`; g.lineWidth = (devant ? 3.4 : 2.6) + 1.8 * alea(q * 17 + 6); g.beginPath();
		for (let y = d - pas; y < H; y += pas) { const a = Math.max(0, y), b = Math.min(H, y + l); if (b - a < 4) continue; g.moveTo(x0 + (dx * a) / H, y0 + a); g.lineTo(x0 + (dx * b) / H, y0 + b); }
		g.stroke();
	}
	// au ras de l'émail, l'eau éclate
	for (let i = 0; i < (devant ? 0 : 22); i++) { const T = t * 5.2 + alea(i + 60), u = T % 1, n = Math.floor(T), x = POMME.x + (alea(i * 3 + n * 7) * 2 - 1) * (POMME.r + 40), h = 70 * u * (1.35 - u) * (0.5 + alea(i + n)); g.fillStyle = `rgba(232,247,255,${(0.75 * (1 - u)).toFixed(3)})`; g.beginPath(); g.arc(x + (alea(i + n * 5) - 0.5) * 60 * u, POMME.bas - 8 - h, 4.5 - 2 * u, 0, 7); g.fill(); }
};
const alea = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const DecorObjets: React.FC<{decor: DecorObjet; t?: number; couleur?: string; sol?: number; vue?: Vue}> = ({decor, t = 0, couleur = '#5b3cc4', vue = FIXE}) => {
	if (!DECORS_OBJET.includes(decor)) throw new Error(`objets : la pièce « ${decor} » n'existe pas. Les pièces : ${DECORS_OBJET.join(', ')}`);
	const coule = decor === 'douche', lieu = coule ? 'baignoire' : decor, seul = decor === 'studio', noms = seul ? ['objets/vivant-studio.webp', 'objets/vivant-studio-r.webp'] : [`objets/${A_PLAT ? 'plat/' : ''}piece-${lieu}.webp`, `objets/${A_PLAT ? 'plat/' : ''}table-${lieu}.webp`], la = useImages(noms), ref = useRef<HTMLCanvasElement>(null), filets = useRef<HTMLCanvasElement>(null), fait = useRef('');
	const {z, zd, ox, oy} = vue, x = tenir(vue.x, z, ox), xd = tenir(vue.x * 0.45, zd, ox), cle = [decor, couleur, la, z.toFixed(4), zd.toFixed(4), x.toFixed(1), vue.y.toFixed(1), ox, oy, coule ? t.toFixed(3) : ''].join('|');
	useLayoutEffect(() => {
		const c = ref.current; if (!c || !la) return; const r = Math.min(2, window.devicePixelRatio || 1), W = Math.round(1080 * r), H = Math.round(1920 * r); if (fait.current === cle + r) return; fait.current = cle + r;
		if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const g = c.getContext('2d', {alpha: false})!, ici = (k: number, dx: number, dy: number) => g.setTransform(r * k, 0, 0, r * k, r * (ox + dx - ox * k), r * (oy + dy - oy * k));
		if (seul) { const p = peindre('vivant-studio', [couleur, ton(couleur, 0.86, 0.55), ton(couleur, 0.62, 1.05, 14)]); if (!p) return; ici(z, x, vue.y); g.imageSmoothingEnabled = true; g.drawImage(p, -40, -71, 1160, 2062); return; }
		const F = PIECES[`table-${lieu}`], pleine = opaque(noms[1], imageDe(noms[1])!), fond = agrandie(noms[0], imageDe(noms[0])!, 1160, 2062, r), table = agrandie(noms[1], imageDe(noms[1])!, F.l, F.h, r);
		ici(zd, xd, vue.y * 0.45); g.imageSmoothingEnabled = false; const bas = pleine ? Math.min(2062, Math.ceil(oy + ((oy + vue.y + (F.y! - 71 + 90 - oy) * z) - oy - vue.y * 0.45) / zd + 71)) : 2062; g.drawImage(fond, 0, 0, fond.width, Math.round((fond.height * bas) / 2062), -40, -71, 1160, bas);   // le fond est déjà flou : l'agrandir sans le lisser ne se voit pas, et coûte six fois moins
		if (coule) jets(g, t, false);
		ici(z, x, vue.y); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'low'; g.drawImage(table, -40, -71 + (F.y || 0), F.l, F.h);
		const e = filets.current; if (e) { const q = e.getContext('2d')!; q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, 440, 860); q.setTransform(zd, 0, 0, zd, ox + xd - ox * zd, oy + vue.y * 0.45 - oy * zd - 430); jets(q, t, true); }
	});
	return <><canvas ref={ref} data-decor="" style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920}} />{decor === 'pluie' && <Pluie t={t} force={1.25} />}{coule && <canvas ref={filets} data-decor="" width={440} height={860} style={{position: 'absolute', left: 0, top: 430, zIndex: 1}} />}</>;
};

// ---------------------------------------------------------------------------------------------------------------------
// Le plan
// ---------------------------------------------------------------------------------------------------------------------
/** un titre en lettres épaisses et brillantes : les mots tombent un par un et se posent */
const TitreObjet: React.FC<{texte: string; accent?: string}> = ({texte, accent}) => {
	const t = useTA(), mots = texte.replace(/\s+/g, ' ').trim(), T = tailleQuiTient(mots, 940, mots.length > 34 ? 104 : 122, 3);
	return (
		<div style={{position: 'absolute', left: 40, right: 40, top: 180, textAlign: 'center'}}>{/* 3.17 (audit) : sous les onglets de l'application */}
			<TitreRelief style={{margin: '0 auto'}} texte={mots} t={t + 0.6} taille={T} l={960} couleur="#fffaf0" vive={ACCENT} forts={accent ? [accent] : []} cote="#3a160e" />
		</div>
	);
};

/**
 * Un plan des objets qui parlent : la pièce, l'objet vivant, ce qui illustre (les enfants : SouvenirObjet, PancarteObjet, ChiffreObjet,
 * TamponObjet, EmojisObjet, EtiquetteObjet… en coordonnées de l'écran 1080 × 1920), le titre et les sous-titres. `objet` = un nom de
 * l'atelier ('grille_pain', 'tasse'…), un émoji en 3D ('🧸', '🔑'…) ou un dessin à toi ; `teinte` = sa couleur à lui. `cadrage` = 1 (plan large)
 * à 1.8 (gros plan sur son visage), ou des clés. `x` = où se tient l'objet (540 au milieu ; 300 ou 780 pour laisser de la place à une
 * illustration). `derriere` = ce qui passe derrière l'objet.
 */
export const PlanObjet: React.FC<{decor?: DecorObjet; couleur?: string; objet: string | DessinObjet; teinte?: Teinte; visage?: Partial<DessinObjet['visage']>; geste?: Suite<GesteObjet>; x?: number; taille?: Anime; humeur?: Suite<HumeurObjet>; mouvement?: Suite<MouvementObjet>; regard?: Anime; action?: Anime; variante?: string; parle?: boolean; entree?: boolean; cadrage?: Anime; titre?: string; accent?: string; sousTitres?: boolean; derriere?: React.ReactNode; children?: React.ReactNode}> = ({decor = 'cuisine', couleur, objet, teinte, visage, geste, x = 540, taille = 1, humeur, mouvement, regard, action, variante, parle = true, entree, cadrage, titre, accent, sousTitres = true, derriere, children}) => {
	usePolicesA();
	const t = useTA();
	const O = ficheObjet(objet, teinte, visage);
	// mis de côté, il reste entier dans l'image, ses bras compris
	const cote = Math.min(x, 1080 - x), place = Math.abs(x - 540) > 60 ? Math.max(0.3, (cote - 24) / (etendue(O, x < 540) + 85 * bras(O))) : 9, borner = (v: number) => Math.min(v, place), T: Anime = Array.isArray(taille) ? taille.map(([a, b]) => [a, borner(b)] as [number, number]) : borner(taille);
	const s0 = val(T, 0, 1);
	const fx = x + O.visage.x * s0, fy = SOL_OBJET + (O.visage.y - recul(O)) * s0;
	// la caméra tombe sur l'objet puis avance ; la table où il est posé avance avec lui, le fond de la pièce, plus loin, bouge moins
	const film = useTempsFilm(), arr = useArrivee(0.5), z = val(cadrage, t, 1, 0.5) * (1 + pousse(t, 0.022, 0.085)) * (1 + 0.13 * (1 - arr.k)), zd = 1.02 + (z - 1) * 0.55;
	const mx = tenir(Math.sin(film * 0.62) * 9 + (1 - arr.k) * 90 * arr.sens, z, fx), my = Math.cos(film * 0.47) * 6, vue: Vue = {z, zd, x: mx, y: my, ox: fx, oy: fy};
	return (
		<AbsoluteFill {...siClair(true)} style={{background: '#000', overflow: 'hidden'}}>
			<DecorObjets decor={decor} t={film} couleur={couleur} vue={vue} />
			<div style={{position: 'absolute', inset: 0, transform: `translate(${mx.toFixed(2)}px, ${my.toFixed(2)}px) scale(${z.toFixed(5)})`, transformOrigin: `${fx}px ${fy}px`}}>
				{derriere}
				<ObjetVivant objet={objet} teinte={teinte} visage={visage} geste={geste} x={x} taille={T} humeur={humeur} mouvement={mouvement} regard={regard} action={action} variante={variante} parle={parle} entree={entree} />
			</div>
			<div style={{position: 'absolute', inset: 0}}>{children}</div>
			{titre && <><div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 700, background: 'linear-gradient(180deg, rgba(34,14,6,.5), rgba(34,14,6,.36) 48%, rgba(34,14,6,0))'}} /><TitreObjet texte={titre} accent={accent} /></>}
			{sousTitres && <SousTitresA y={1417} police={BRICOLAGE} poids={800} taille={66} couleur={ENCRE} actif="#e8432e" fond="rgba(255,255,255,.95)" />}
		</AbsoluteFill>
	);
};

// ---------------------------------------------------------------------------------------------------------------------
// Ce qui illustre les faits (coordonnées de l'écran)
// ---------------------------------------------------------------------------------------------------------------------
/** ce qui arrive : de loin, un peu de travers, puis se pose (`k` : 0 à 1, il dépasse un peu) */
const arrivee = (t: number, debut: number) => { const k = ressortA(t, debut, 170, 13); return {k, vu: borne((t - debut) / 0.1)}; };
/** un souvenir : un vieux tirage photo, avec ton dessin (enfants en SVG, 600 × 440) sculpté dedans et sa légende écrite dessous */
export const SouvenirObjet: React.FC<{x?: number; y?: number; largeur?: number; rot?: number; legende?: string; debut?: number; sepia?: boolean; children?: React.ReactNode}> = ({x = 540, y = 600, largeur = 640, rot = -4, legende, debut = 0.1, sepia = true, children}) => {
	const t = useTA(), {k, vu} = arrivee(t, debut);
	if (t < debut - 0.02) return null;
	const m = 24, h = largeur * 0.74 + (legende ? 96 : 44), l = largeur - 2 * m, v = l * (440 / 600);
	return (
		<div style={{position: 'absolute', left: x - largeur / 2, top: y - h / 2, width: largeur, height: h, opacity: vu, transform: `translateY(${((1 - k) * 260).toFixed(1)}px) rotate(${(rot + (1 - k) * 16 + 0.5 * Math.sin(t * 1.3)).toFixed(3)}deg) scale(${(0.7 + 0.3 * k).toFixed(4)})`, background: 'linear-gradient(160deg, #fffefb, #f7f0e1 60%, #e9dfca)', borderRadius: 5, boxShadow: '8px 20px 26px rgba(28,12,2,.46), 2px 4px 5px rgba(28,12,2,.4), inset 0 0 0 1.5px rgba(255,255,255,.9)'}}>
			<div style={{position: 'absolute', left: m, top: m, width: l, height: v, overflow: 'hidden', background: sepia ? '#cdb086' : '#dfe6ee'}}>
				<Argile viewBox="0 0 600 440" largeur={l} hauteur={v} fond={sepia ? '#d8bd92' : '#e6ecf2'} bain={sepia ? 'sepia(.62) saturate(.92) contrast(1.03)' : undefined}>{children}</Argile>
			</div>
			<div style={{position: 'absolute', left: m, top: m, width: l, height: v, boxShadow: 'inset 0 0 0 2px rgba(60,40,20,.24), inset 0 4px 7px rgba(0,0,0,.34)'}} />
			{legende && <div style={{position: 'absolute', left: m, right: m, bottom: 14, height: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: CALADEA, fontStyle: 'italic', fontWeight: 700, fontSize: tailleQuiTient(legende, l - 20, 50, 1), lineHeight: 1, color: '#3c2413', whiteSpace: 'nowrap'}}>{insec(legende)}</div>}
			<div style={{position: 'absolute', left: '50%', top: -30, width: 168, height: 52, marginLeft: -84, transform: 'rotate(-2.4deg)', background: 'linear-gradient(180deg, rgba(247,226,160,.9), rgba(236,205,118,.86))', boxShadow: '0 4px 6px rgba(40,20,0,.3), inset 0 1px 0 rgba(255,255,255,.55)', clipPath: 'polygon(0 6%, 2% 22%, 0 40%, 2.4% 58%, 0 78%, 2% 100%, 98% 100%, 100% 80%, 97.8% 60%, 100% 42%, 98% 20%, 100% 0, 2% 0)'}} />
		</div>
	);
};
/** une pancarte (une feuille punaisée) : une à trois lignes ; `accent` = le rang de la ligne en rouge */
export const PancarteObjet: React.FC<{lignes: string[]; x?: number; y?: number; rot?: number; debut?: number; couleur?: string; accent?: number; taille?: number}> = ({lignes, x = 540, y = 560, rot = 3, debut = 0.1, couleur = '#ffe066', accent = -1, taille = 74}) => {
	const t = useTA(), {k, vu} = arrivee(t, debut); if (t < debut - 0.02) return null;
	const T = Math.min(taille, ...lignes.map((l) => tailleQuiTient(l, 820, taille, 1))), large = Math.min(920, Math.max(...lignes.map((l) => l.length)) * T * 0.56 + 120), h = lignes.length * T * 1.16 + 104;
	return (
		<div style={{position: 'absolute', left: x - large / 2, top: y - h / 2, width: large, height: h, opacity: vu, transform: `rotate(${(rot + (1 - k) * -14 + 0.7 * Math.sin(t * 1.4)).toFixed(3)}deg) scale(${(0.6 + 0.4 * k).toFixed(4)})`, transformOrigin: '50% 0%'}}>
			<Piece nom="feuille" l={large} h={h} teintes={[couleur]} e={0.5} style={{position: 'absolute', left: 0, top: 0}} />
			<div style={{position: 'absolute', inset: 0, paddingTop: 14, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontFamily: BRICOLAGE, fontWeight: 800, fontSize: T, lineHeight: 1.12, letterSpacing: -1, color: ENCRE, textAlign: 'center', whiteSpace: 'nowrap'}}>{lignes.map((l, i) => <div key={i} style={i === accent ? {color: '#c9331f'} : undefined}>{insec(l)}</div>)}</div>
			<Emo e="📌" taille={104} style={{position: 'absolute', left: large / 2 - 40, top: -46}} />
		</div>
	);
};
/** un grand nombre en relief qui défile (une année s'écrit sans espace), et ce qu'il compte dessous */
export const ChiffreObjet: React.FC<{valeur: number; avant?: string; apres?: string; legende?: string; x?: number; y?: number; debut?: number; duree?: number; annee?: boolean; couleur?: string}> = ({valeur, avant = '', apres = '', legende, x = 540, y = 520, debut = 0.1, duree = 0.55, annee = estAnnee(valeur, avant, apres), couleur = '#ffcf3a'}) => {
	const t = useTA(), {k, vu} = arrivee(t, debut); if (t < debut - 0.02) return null;
	const v = Math.round(valeur * entreA(t, debut, debut + duree, annee ? 0.9 : 0, 1, Easing.out(Easing.cubic))), fini = t - debut - duree, coup = fini > 0 && fini < 0.3 ? 0.09 * Math.sin((fini / 0.3) * Math.PI) : 0;
	const ecrit = (n: number) => `${avant}${annee ? String(n) : n.toLocaleString('fr-FR').replace(/[\u202f\u00a0 ]/g, '\u00a0')}${apres}`, T = Math.min(250, tailleQuiTient(ecrit(valeur).replace(/\s/g, '0'), 900, 250, 1));
	return (
		<div style={{position: 'absolute', left: x - 540, top: y - T * 0.62, width: 1080, textAlign: 'center', opacity: vu, transform: `scale(${((0.5 + 0.5 * k) * (1 + coup)).toFixed(4)})`, transformOrigin: `50% ${T * 0.6}px`}}>
			<div style={{lineHeight: 1}}><Relief texte={ecrit(v)} taille={T} couleur={couleur} cote={ombree(couleur, 0.62)} ombre={34} /></div>
			{legende && <div style={{width: 920, margin: '26px auto 0'}}><TitreRelief texte={legende} t={t - debut - 0.12} taille={tailleQuiTient(legende, 900, 74, 2)} l={920} couleur="#fffaf0" cote="#3a160e" /></div>}
		</div>
	);
};
/** un tampon encreur : le mot et son cadre, frappés d'un coup ; l'encre manque par endroits */
export const TamponObjet: React.FC<{texte: string; x?: number; y?: number; rot?: number; debut?: number; couleur?: string}> = ({texte, x = 540, y = 640, rot = -12, debut = 0.2, couleur = '#c8261a'}) => {
	const t = useTA(), ref = useRef<HTMLCanvasElement>(null), T = tailleQuiTient(texte, 760, 150, 1), h = T * 1.74, venue = usePolice(BALOO);
	useLayoutEffect(() => {
		const c = ref.current; if (!c) return; const g = c.getContext('2d')!; g.font = `800 ${T}px ${BALOO}`; const w = Math.ceil(g.measureText(texte).width + T * 0.72); c.width = w; c.height = Math.ceil(h); c.style.width = `${w}px`; c.style.marginLeft = `${-w / 2}px`;
		g.font = `800 ${T}px ${BALOO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = couleur; g.strokeStyle = couleur; g.fillText(texte, w / 2, h * 0.54); g.lineWidth = T * 0.075; g.beginPath(); g.roundRect(T * 0.09, T * 0.09, w - T * 0.18, h - T * 0.18, T * 0.16); g.stroke(); g.lineWidth = T * 0.024; g.beginPath(); g.roundRect(T * 0.19, T * 0.19, w - T * 0.38, h - T * 0.38, T * 0.1); g.stroke();
		g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { const a = hasard(i * 3), b = hasard(i * 7 + 1), q = hasard(i * 11 + 5); g.globalAlpha = 0.25 + 0.6 * hasard(i * 13); g.beginPath(); g.ellipse(a * w, b * h, 0.6 + 3.4 * q * q, 0.6 + 2.2 * q * q, q * 3, 0, 7); g.fill(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
	}, [texte, T, couleur, h, venue]);
	if (t < debut) return <canvas ref={ref} style={{display: 'none'}} />;
	const k = entreA(t, debut, debut + 0.16, 0, 1, Easing.in(Easing.cubic)), c = secousse(t - debut - 0.16, 9);
	return <div style={{position: 'absolute', left: x, top: y - h / 2, width: 0, height: h, opacity: borne(k * 4), transform: `${c} rotate(${rot}deg) scale(${(2.1 - 1.1 * k).toFixed(4)})`, transformOrigin: '0 50%'}}><canvas ref={ref} style={{display: 'block', height: h, mixBlendMode: 'multiply'}} /><span style={{position: 'absolute', left: -400, width: 800, top: 0, textAlign: 'center', fontSize: T, opacity: 0}}>{texte}</span></div>;
};
/** des objets en 3D qui sautent autour de lui */
export const EmojisObjet: React.FC<{liste: {e: string; x: number; y: number; taille?: number; t?: number; rot?: number}[]; debut?: number; ecart?: number}> = ({liste, debut = 0.1, ecart = 0.25}) => {
	const t = useTA();
	return <>{liste.map((o, i) => { const a = o.t ?? debut + i * ecart, u = t - a; if (u < 0) return null; const k = rebond(borne(u / 0.42)), T = o.taille ?? 150; return <div key={i} style={{position: 'absolute', left: o.x, top: o.y, width: 0, height: 0, transform: `translateY(${((1 - pose(u / 0.3)) * 70 + 5 * Math.sin(t * 2.1 + i * 1.7)).toFixed(1)}px) rotate(${((o.rot || 0) + (1 - k) * -26 + 2.4 * Math.sin(t * 1.6 + i)).toFixed(2)}deg) scale(${k.toFixed(4)})`}}><Argile viewBox="-80 -80 160 160" largeur={T * 1.6} hauteur={T * 1.6} portee={[6, 14, 10, 0.42]} style={{left: -T * 0.8, top: -T * 0.8}}><ObjetDessin e={o.e} x={0} y={0} taille={124} /></Argile></div>; })}</>;
};
/** une étiquette avec une flèche qui montre un endroit de l'écran (une partie de l'objet) */
export const EtiquetteObjet: React.FC<{texte: string; x: number; y: number; versX: number; versY: number; debut?: number}> = ({texte, x, y, versX, versY, debut = 0.2}) => {
	const t = useTA(), k = ressortA(t, debut, 200, 13), p = entreA(t, debut + 0.12, debut + 0.5);
	if (t < debut - 0.02) return null;
	const T = tailleQuiTient(texte, 560, 62, 1), l = texte.length * T * 0.56 + 84, cx = Math.max(l / 2 + 40, Math.min(1040 - l / 2, x)), mx = (cx + versX) / 2 + (versY - y) * 0.16, my = (y + versY) / 2, a = Math.atan2(versY - my, versX - mx), P = (d: number) => `${(versX - Math.cos(a + d) * 46).toFixed(1)} ${(versY - Math.sin(a + d) * 46).toFixed(1)}`;
	return <>
		<TraitRelief traits={[`M ${cx} ${y} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${versX} ${versY}`, `M ${P(0.62)} L ${versX} ${versY} L ${P(-0.62)}`]} k={[p, borne((t - debut - 0.48) / 0.12)]} epaisseur={15} v={{couleur: '#ffcf3a', ep: 5, biseau: 7, ombre: 12}} tete={false} />
		<div style={{position: 'absolute', left: cx, top: y, transform: `translate(-50%, -50%) scale(${k.toFixed(4)})`}}>
			<Piece nom="panneau" l={l} h={T * 1.62} teintes={['#fff6e4']} e={0.34} style={{position: 'absolute', left: -l / 2, top: -T * 0.81}} />
			<div style={{position: 'absolute', left: -l / 2, top: -T * 0.81, width: l, height: T * 1.62, display: 'flex', alignItems: 'center', justifyContent: 'center', color: ENCRE, fontFamily: BRICOLAGE, fontWeight: 800, fontSize: T, lineHeight: 1, whiteSpace: 'nowrap'}}>{insec(texte)}</div>
		</div>
	</>;
};

/** pour les souvenirs : un feu dans sa vasque d'acier, déjà prêt (en coordonnées du souvenir, 600 × 440) ; ses flammes dansent */
export const FeuObjet: React.FC<{x?: number; y?: number; s?: number}> = ({x = 300, y = 400, s = 1}) => {
	const t = useTA(), n = Math.floor(t * 7.5), F = (i: number, dx: number, k: number, c: string) => <path key={i} d="M -44 0 C -62 -46 -30 -74 -18 -128 C -10 -98 6 -96 12 -116 C 44 -74 58 -34 40 0 Z" fill={c} transform={`translate(${dx} -14) skewX(${(6 * Math.sin((n + i * 4) * 0.9)).toFixed(1)}) scale(${(k * (1 + 0.05 * Math.sin((n + i * 3) * 1.3))).toFixed(3)} ${(k * (1 + 0.13 * Math.sin((n + i * 5) * 1.1))).toFixed(3)})`} />;
	return <g transform={`translate(${x} ${y}) scale(${s})`}>
		<ellipse cx={0} cy={-26} rx={118} ry={22} fill="#2b333b" />
		{F(0, -58, 0.98, '#f0641e')}{F(1, 54, 1.06, '#f0641e')}{F(2, 0, 1.36, '#f98a1f')}{F(3, -2, 0.86, '#ffd24a')}
		<path d="M -122 -28 Q -104 26 0 28 Q 104 26 122 -28 Q 60 -4 0 -4 Q -60 -4 -122 -28 Z" fill="#59636f" />
	</g>;
};
/** de la fumée qui monte (coordonnées de l'écran) : du pain qui brûle, une tasse trop chaude, une machine qui surchauffe */
export const FumeeObjet: React.FC<{x: number; y: number; largeur?: number; force?: number; debut?: number; couleur?: string}> = ({x, y, largeur = 260, force = 1, debut = 0, couleur = '#4a444e'}) => {
	const t = useTA(), film = useTempsVideo();
	if (t < debut) return null;
	return <div style={{position: 'absolute', left: x, top: y, width: 0, height: 0}}><Volutes t={film} l={largeur} h={500 * force} force={0.8 * entreA(t, debut, debut + 0.6)} couleur={couleur} n={16} /></div>;
};
