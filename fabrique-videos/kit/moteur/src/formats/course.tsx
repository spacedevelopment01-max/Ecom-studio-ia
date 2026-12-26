// La course éliminatoire (style course). Tout est calculé par outils/physique/course.py : medias/course.json (les
// équipes, le mur, les éliminations, le vainqueur) et medias/course.bin (la position de chaque bille, 60 fois par
// seconde). Ici on dessine : l'arène vue de dessus, le mur qui se fissure puis cède, les billes-drapeaux (des bandes de
// couleur, jamais de logo), le tableau « Encore en course », les éliminations, et le vainqueur que la physique a désigné.
// Dans plans.tsx :  import {Course} from '../formats';   export const PLANS = [[0, <duree>, () => <Course />]];
import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {INTER, ressort} from './base';
import {ToilePhysique, useDonnees, useOctets, hasard, borne, typo, rgbDe, lueurHex, uneFois, IPS} from './physique';
import {TitreVivant, doux, file, pose, rebond} from '../vie';
import {ACCENT} from '../identite';

type Equipe = {nom: string; sens: 'h' | 'v' | 'croix' | 'croix2' | 'plus' | 'disque'; bandes: string[]};
// fissure = déjà abîmé au départ ; tombe = il cède tout seul (courses longues), après une seconde à trembler
type Bloc = {casse: number | null; coups: number[]; pv: number; fissure?: boolean; tombe?: boolean};
type SceneCourse = {accroche: string; centre: [number, number]; ra: number; ep: number; nbBlocs: number; angle0: number; omega: number; bumper: number; rayon: number;
	hz: number; nbEch: number; equipes: Equipe[]; elim: (number | null)[]; vainqueur: number; tv: number; duree: number; blocs: Bloc[]; chute?: number; graine: number};

/* ---------- les drapeaux, dessinés simplement ---------- */
export function dessinerDrapeau(c: CanvasRenderingContext2D, e: Equipe, x: number, y: number, r: number) {
	c.save(); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.clip();
	const b = e.bandes, L = 2 * r, X = x - r, Y = y - r;
	if (e.sens === 'h' || e.sens === 'v') {
		b.forEach((col, i) => {
			c.fillStyle = col;
			if (e.sens === 'h') c.fillRect(X, Y + (L * i) / b.length - 0.5, L, L / b.length + 1);
			else c.fillRect(X + (L * i) / b.length - 0.5, Y, L / b.length + 1, L);
		});
	} else if (e.sens === 'disque') {
		c.fillStyle = b[0]; c.fillRect(X, Y, L, L);
		c.fillStyle = b[1]; c.beginPath(); c.arc(x - r * 0.06, y, r * 0.42, 0, Math.PI * 2); c.fill();
	} else if (e.sens === 'plus') {
		c.fillStyle = b[0]; c.fillRect(X, Y, L, L); c.fillStyle = b[1];
		c.fillRect(x - r * 0.18, y - r * 0.58, r * 0.36, r * 1.16); c.fillRect(x - r * 0.58, y - r * 0.18, r * 1.16, r * 0.36);
	} else {
		// croix nordique, décalée vers la gauche
		c.fillStyle = b[0]; c.fillRect(X, Y, L, L);
		const cx = x - r * 0.28;
		const croix = (col: string, w: number) => { c.fillStyle = col; c.fillRect(cx - w / 2, Y, w, L); c.fillRect(X, y - w / 2, L, w); };
		if (e.sens === 'croix2') { croix(b[1], r * 0.5); croix(b[2], r * 0.26); } else croix(b[1], r * 0.36);
	}
	c.restore();
}
const sprites: Record<string, HTMLCanvasElement> = {};
/** la bille-drapeau éclairée : drapeau + ombre propre sur le bord + reflet en haut à gauche */
function bille(e: Equipe, r: number): HTMLCanvasElement {
	const k = e.nom + r;
	if (sprites[k]) return sprites[k];
	const R = r * 2, cv = document.createElement('canvas'); cv.width = cv.height = R * 2 + 4;
	const c = cv.getContext('2d')!, x = R + 2, y = R + 2;
	dessinerDrapeau(c, e, x, y, R);
	const g = c.createRadialGradient(x - R * 0.35, y - R * 0.4, R * 0.05, x, y, R);
	g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.25, 'rgba(255,255,255,0.08)'); g.addColorStop(0.7, 'rgba(0,0,0,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0.45)');
	c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, Math.PI * 2); c.fill();
	c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = R * 0.06; c.beginPath(); c.arc(x, y, R * 0.97, 0, Math.PI * 2); c.stroke();
	return (sprites[k] = cv);
}
export const MiniDrapeau: React.FC<{e: Equipe; taille: number; eteint?: boolean}> = ({e, taille, eteint}) => {
	const ref = React.useRef<HTMLCanvasElement>(null);
	React.useLayoutEffect(() => { const c = ref.current?.getContext('2d'); if (c) { c.clearRect(0, 0, taille * 2, taille * 2); dessinerDrapeau(c, e, taille, taille, taille - 1); } });
	return <canvas ref={ref} width={taille * 2} height={taille * 2} style={{width: taille, height: taille, borderRadius: '50%', boxShadow: '0 0 0 2px rgba(255,255,255,0.25)', opacity: eteint ? 0.35 : 1, filter: eteint ? 'grayscale(0.7)' : 'none', flex: 'none'}} />;
};

/* ---------- la salle : cinq ambiances, prises d'après le tirage (deux courses de suite ne se ressemblent pas) ---------- */
type Salle = {nuit: [string, string, string]; sol: [string, string, string]; trait: string; mur: string; feu: string; bandes?: boolean};
const SALLES: Salle[] = [
	{nuit: ['#17605d', '#0c3a3b', '#04181a'], sol: ['#fff9ec', '#f3e6cd', '#dcc59c'], trait: '150,118,74', mur: '#f3f7fa', feu: '#38f0cf'},
	{nuit: ['#2450b4', '#11276a', '#050b26'], sol: ['#f6faff', '#d9e7fc', '#a9c4ec'], trait: '60,96,170', mur: '#f7faff', feu: '#5cb8ff'},
	{nuit: ['#7a2f57', '#40162f', '#150611'], sol: ['#ffe2c2', '#f2b27e', '#cf7f4b'], trait: '140,66,30', mur: '#fff6ee', feu: '#ff9d62'},
	{nuit: ['#1d6a45', '#0c3423', '#03130c'], sol: ['#d9f7c4', '#a9e08d', '#6cb85c'], trait: '255,255,255', mur: '#f6fbf4', feu: '#b6ff7a', bandes: true},
	{nuit: ['#5a41c4', '#2a1c6e', '#0b0626'], sol: ['#fbf7ff', '#e4d8fc', '#bca4ee'], trait: '104,70,190', mur: '#faf7ff', feu: '#c39bff'},
];
const clair = (h: string) => { const [r, g, b] = rgbDe(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
/** la couleur qui représente une équipe (traînée, confettis, supporters) : la plus vive de son drapeau, jamais le noir ni le blanc s'il y en a une autre */
export const couleurVive = (e: {bandes: string[]}) => [...e.bandes].sort((a, b) => { const v = (h: string) => { const [r, g, b2] = rgbDe(h); return Math.max(r, g, b2) - Math.min(r, g, b2) + (clair(h) > 0.2 ? 30 : 0); }; return v(b) - v(a); })[0];
type Siege = {x: number; y: number; a: number; r: number; eq: number; col: string; ph: number};
/** les supporters : un point par tête, en rangs autour de l'arène, avec des allées ; chacun porte une couleur de son équipe */
const tribunes = (S: SceneCourse): Siege[] => {
	const L: Siege[] = [], [cx, cy] = S.centre;
	for (let r = 478, rang = 0; r < 1420; r += 36, rang++) {
		const nb = Math.floor((2 * Math.PI * r) / 37);
		for (let i = 0; i < nb; i++) {
			const a = ((i + (rang % 2) * 0.5) / nb) * 2 * Math.PI, allee = Math.abs((((a * 14) / (2 * Math.PI)) % 1) - 0.5) * ((2 * Math.PI) / 14) * r;
			const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
			if (allee < 24 || x < -240 || x > 1240 || y < -120 || y > 2040) continue;
			const eq = Math.floor(hasard(i * 3.7 + rang * 91) * S.equipes.length) % S.equipes.length, b = S.equipes[eq].bandes;
			L.push({x, y, a, r, eq, col: hasard(i * 1.3 + rang * 17) < 0.62 ? couleurVive(S.equipes[eq]) : b[Math.floor(hasard(i * 2.9 + rang * 5) * b.length) % b.length], ph: hasard(i + rang * 7) * 6.28});
		}
	}
	return L;
};
/** une tête vue de dessus, prête à recopier */
const tete = (hex: string) => uneFois('tete' + hex, 40, 40, (c) => {
	const [r, g, b] = rgbDe(hex), g0 = c.createRadialGradient(16, 14, 2, 20, 20, 17);
	g0.addColorStop(0, `rgb(${Math.min(255, r + 70)},${Math.min(255, g + 70)},${Math.min(255, b + 70)})`); g0.addColorStop(0.55, hex); g0.addColorStop(1, `rgb(${r >> 1},${g >> 1},${b >> 1})`);
	c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(22, 23, 15, 0, Math.PI * 2); c.fill();
	c.fillStyle = g0; c.beginPath(); c.arc(20, 20, 14, 0, Math.PI * 2); c.fill();
});

export const Course: React.FC<{accroche?: string; accent?: number; regle?: string; graineVisible?: boolean}> = ({accroche, accent = 2, regle, graineVisible = true}) => {
	const S = useDonnees<SceneCourse>('course.json');
	const Bn = useOctets('course.bin');
	const f = useCurrentFrame(), t = f / IPS;
	const P = useMemo(() => (Bn ? new Float32Array(Bn) : null), [Bn]);
	const gradins = useMemo(() => (S ? tribunes(S) : []), [S]);
	const vives = useMemo(() => (S ? S.equipes.map(couleurVive) : []), [S]);
	if (!S || !P) return null;
	const n = S.equipes.length, [cx, cy] = S.centre, kMax = S.nbEch - 1, salle = SALLES[Math.abs(Math.floor(S.graine)) % SALLES.length];
	const pos = (i: number, tt: number): [number, number] => {
		const x = borne(tt * S.hz, 0, kMax), k0 = Math.floor(x), k1 = Math.min(kMax, k0 + 1), u = x - k0;
		const a = (k0 * n + i) * 2, b = (k1 * n + i) * 2;
		return [P[a] + (P[b] - P[a]) * u, P[a + 1] + (P[b + 1] - P[a + 1]) * u];
	};
	const fini = t >= S.tv, dF = t - S.tv;
	const kV = ressort(t, S.tv + 0.35, 120, 14);
	const rot = S.angle0 + S.omega * t, span = (2 * Math.PI) / S.nbBlocs;
	const enCourse = S.equipes.map((_, i) => S.elim[i] === null || (S.elim[i] as number) > t);
	// les sorties, dans l'ordre, et la finale : quand il ne reste que quelques billes, le tableau s'efface et l'arène prend toute la place
	const sorties = S.elim.filter((x): x is number => x !== null).sort((a, b) => a - b);
	const nSortis = sorties.filter((x) => x <= t).length, dernierElim = nSortis ? sorties[nSortis - 1] : -9, dE = t - dernierElim;
	const iDernier = S.elim.findIndex((x) => x === dernierElim), restants = enCourse.filter(Boolean).length;
	const seuil = n >= 14 ? 6 : n >= 10 ? 5 : 4, debutFinale = (sorties[n - seuil - 1] ?? 1e9) + 0.3;
	const kF = doux((t - debutFinale) / 1.05);
	// la caméra : elle respire, tape à chaque sortie, suit un peu les billes, se rapproche pour la finale, puis va sur le vainqueur
	const vivantes = S.equipes.map((_, i) => i).filter((i) => enCourse[i] || i === S.vainqueur);
	const milieu = vivantes.reduce((m, i) => { const p = pos(i, Math.min(t, S.tv)); return [m[0] + p[0] / vivantes.length, m[1] + p[1] / vivantes.length]; }, [0, 0]);
	const coupE = nSortis && !fini ? Math.exp(-dE / 0.16) : 0, coupV = fini ? Math.exp(-dF / 0.3) : 0, kZ = fini ? doux(dF / 0.9) : 0;
	const z = 1 + 0.27 * kF + 0.05 * Math.exp(-t / 0.35) + 0.008 * Math.sin(t * 1.1) + 0.034 * coupE + 0.09 * coupV + (0.27 * (1 - kF) + 0.015) * kZ;
	const suit = 0.07 + 0.05 * kF;
	const camX = cx + (540 - cx) * Math.max(kF, kZ) - (milieu[0] - cx) * suit * (1 - kZ) + Math.sin(t * 83) * 9 * (coupE + 1.6 * coupV);
	const camY = cy + 16 * kF - 6 * kZ - (milieu[1] - cy) * suit * (1 - kZ) + Math.cos(t * 71) * 9 * (coupE + 1.6 * coupV);
	const ecran = (x: number, y: number): [number, number] => [camX + (x - cx) * z, camY + (y - cy) * z];
	const R = S.rayon, rMur = S.ra + S.ep;

	const dessin = (c: CanvasRenderingContext2D) => {
		c.drawImage(uneFois('salle' + salle.feu, 1080, 1920, (q) => {
			const g = q.createRadialGradient(cx, cy, 100, cx, cy, 1300);
			g.addColorStop(0, salle.nuit[0]); g.addColorStop(0.5, salle.nuit[1]); g.addColorStop(1, salle.nuit[2]); q.fillStyle = g; q.fillRect(0, 0, 1080, 1920);
		}), 0, 0);
		// les tribunes : les supporters d'un pays s'éteignent quand il est éliminé ; à la fin, tout le stade prend les couleurs du vainqueur
		const zT = 1 + (z - 1) * 0.72, vague = 430 + (dF - 0.25) * 1500, bV = S.equipes[S.vainqueur].bandes;
		const ordreCouleurs = new Map<string, Siege[]>();
		for (const g of gradins) { const gagne = fini && g.r < vague, k = gagne ? bV[Math.floor((g.ph / 6.29) * bV.length)] : g.col; const L = ordreCouleurs.get(k); if (L) L.push(g); else ordreCouleurs.set(k, [g]); }
		for (const [col, L] of ordreCouleurs) {
			const sp = tete(col);
			for (const g of L) {
				const e = S.elim[g.eq], gagne = fini && g.r < vague, vivant = gagne || e === null || e > t, eteint = vivant ? 0 : borne((t - (e as number) - 0.9) / 0.5);
				const ola = Math.pow(Math.max(0, Math.sin(g.a - t * 1.9)), 10) * 0.35, joie = gagne ? 0.45 * Math.abs(Math.sin(dF * 7 + g.ph)) : 0, choc = Math.exp(-dE / 0.4) * 0.5 * Math.abs(Math.sin(dE * 16 + g.ph)) * (g.eq === iDernier ? 1.8 : 1);
				const h = (vivant ? ola + choc : 0) + joie, x = camX + (g.x - cx) * zT, y = camY + (g.y - cy) * zT, r = 15 * zT * (1 + h);
				if (x < -30 || x > 1110 || y < -30 || y > 1950) continue;
				c.globalAlpha = (0.82 + 0.18 * Math.min(1, h * 2)) * (1 - 0.78 * eteint) * borne(1.3 - (g.r - 478) / 1000, 0.3, 1);
				c.drawImage(sp, x - r, y - r, r * 2, r * 2);
			}
		}
		c.globalAlpha = 1;
		// deux projecteurs balaient le stade ; le haut et le bas s'assombrissent pour les textes
		c.globalCompositeOperation = 'lighter';
		const pj = lueurHex(salle.feu, 256);
		for (let m = 0; m < 2; m++) { const a = t * (0.5 + 0.13 * m) + m * 3.1, x = camX + Math.cos(a) * 520, y = camY + Math.sin(a * 1.2) * 620; c.globalAlpha = 0.16 + 0.05 * Math.sin(t * 3 + m) + 0.12 * coupV; c.drawImage(pj, x - 430, y - 430, 860, 860); }
		c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
		c.drawImage(uneFois('voiles' + salle.feu, 1080, 1920, (q) => {
			const [r, g, b] = rgbDe(salle.nuit[2]), v = (a: number) => `rgba(${r},${g},${b},${a})`;
			const h = q.createLinearGradient(0, 0, 0, 560); h.addColorStop(0, v(0.92)); h.addColorStop(0.6, v(0.8)); h.addColorStop(1, v(0)); q.fillStyle = h; q.fillRect(0, 0, 1080, 560);
			const d = q.createLinearGradient(0, 1290, 0, 1920); d.addColorStop(0, v(0)); d.addColorStop(0.2, v(0.7)); d.addColorStop(0.5, v(0.72)); d.addColorStop(1, v(0.96)); q.fillStyle = d; q.fillRect(0, 1290, 1080, 630);
		}), 0, 0);

		c.save(); c.translate(camX, camY); c.scale(z, z); c.translate(-cx, -cy);
		// le fossé, le socle et le sol
		c.drawImage(uneFois('sol' + salle.feu + S.bumper, 1040, 1040, (q) => {
			const o = 520, fosse = q.createRadialGradient(o, o, rMur, o, o, rMur + 84); fosse.addColorStop(0, 'rgba(0,0,0,0.88)'); fosse.addColorStop(0.7, 'rgba(0,0,0,0.72)'); fosse.addColorStop(1, 'rgba(0,0,0,0)');
			q.fillStyle = fosse; q.beginPath(); q.arc(o, o, rMur + 84, 0, Math.PI * 2); q.fill();
			q.fillStyle = salle.nuit[2]; q.beginPath(); q.arc(o, o, rMur + 14, 0, Math.PI * 2); q.fill();
			const sol = q.createRadialGradient(o - 90, o - 120, 30, o, o, S.ra + 8); sol.addColorStop(0, salle.sol[0]); sol.addColorStop(0.62, salle.sol[1]); sol.addColorStop(1, salle.sol[2]);
			q.fillStyle = sol; q.beginPath(); q.arc(o, o, S.ra + 3, 0, Math.PI * 2); q.fill();
			q.save(); q.beginPath(); q.arc(o, o, S.ra + 3, 0, Math.PI * 2); q.clip();
			if (salle.bandes) for (let x = -5; x < 6; x += 2) { q.fillStyle = 'rgba(255,255,255,0.13)'; q.fillRect(o + x * 66 - 33, 0, 66, 1040); }
			else for (let i = 0; i < 260; i++) { q.fillStyle = `rgba(${salle.trait},${0.03 + 0.05 * hasard(i)})`; q.beginPath(); q.arc(o + (hasard(i * 3) - 0.5) * 660, o + (hasard(i * 7) - 0.5) * 660, 1 + 2.4 * hasard(i * 5), 0, Math.PI * 2); q.fill(); }
			q.strokeStyle = `rgba(${salle.trait},${salle.bandes ? 0.6 : 0.3})`; q.lineWidth = 4; for (const r of [0.34, 0.8]) { q.beginPath(); q.arc(o, o, S.ra * r, 0, Math.PI * 2); q.stroke(); }
			q.beginPath(); q.moveTo(o - S.ra, o); q.lineTo(o + S.ra, o); q.stroke();
			const ombre = q.createRadialGradient(o, o, S.ra * 0.72, o, o, S.ra + 3); ombre.addColorStop(0, 'rgba(0,0,0,0)'); ombre.addColorStop(1, 'rgba(0,0,0,0.34)'); q.fillStyle = ombre; q.fillRect(0, 0, 1040, 1040);
			q.restore();
		}), cx - 520, cy - 520);
		// la lumière qui tourne sur le sol, et le cercle lumineux au pied du mur (il vire au rouge à chaque sortie)
		c.save(); c.beginPath(); c.arc(cx, cy, S.ra, 0, Math.PI * 2); c.clip(); c.globalCompositeOperation = 'soft-light';
		c.globalAlpha = 0.85; const lx = cx + Math.cos(t * 0.7) * 170, ly = cy + Math.sin(t * 0.9) * 170; c.drawImage(lueurHex('#ffffff', 128), lx - 300, ly - 300, 600, 600); c.restore();
		c.strokeStyle = coupE > 0.05 ? `rgba(255,70,80,${0.5 + 0.5 * coupE})` : salle.feu; c.globalAlpha = 0.55 + 0.2 * Math.sin(t * 2.4) + 0.4 * coupE; c.lineWidth = 5 + 7 * coupE; c.beginPath(); c.arc(cx, cy, rMur + 13, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1;
		// les débris du mur : ils volent, puis restent dans le fossé jusqu'à la fin
		S.blocs.forEach((b, k) => {
			if (b.casse === null || t < b.casse) return;
			const dt = t - b.casse, r0 = S.angle0 + S.omega * b.casse, a0 = r0 + k * span, u = 1 - Math.exp(-dt * 5.5);
			for (let m = 0; m < 11; m++) {
				const g = hasard(k * 31 + m), ang = a0 + span * g + (hasard(k * 9 + m) - 0.5) * 0.3 * u, d = S.ra + S.ep * hasard(k * 5 + m * 3) + (26 + 62 * hasard(k * 7 + m * 13)) * u, s = 6 + 11 * hasard(m * 2.3 + k), haut = Math.max(0, Math.sin(Math.min(1, dt / 0.45) * Math.PI)) * 0.8;
				c.save(); c.translate(cx + Math.cos(ang) * d, cy + Math.sin(ang) * d); c.rotate(ang + u * 7 * (hasard(m * 3 + k) - 0.5)); c.scale(1 + haut, 1 + haut); c.globalAlpha = dt > 0.5 ? 0.62 : 1;
				c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(-s / 2 + 3, -s / 2 + 4, s, s * 0.8); c.fillStyle = m % 3 ? salle.mur : '#ff8d7d'; c.beginPath(); c.moveTo(-s / 2, -s * 0.3); c.lineTo(s * 0.2, -s / 2); c.lineTo(s / 2, s * 0.1); c.lineTo(-s * 0.1, s / 2); c.closePath(); c.fill(); c.restore();
			}
		});
		// les trous : une lueur rouge dit où est le danger
		c.globalCompositeOperation = 'lighter';
		S.blocs.forEach((b, k) => {
			if (b.casse === null || t < b.casse || fini) return;
			const a = rot + (k + 0.5) * span, x = cx + Math.cos(a) * (S.ra + 16), y = cy + Math.sin(a) * (S.ra + 16), r = 84 + 40 * Math.exp(-(t - b.casse) / 0.2);
			c.globalAlpha = 0.8 + 0.2 * Math.sin(t * 5 + k); c.drawImage(lueurHex('#ff3344', 64), x - r, y - r, r * 2, r * 2);
		});
		c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
		// le mur : chaque bloc a une épaisseur, recule sous le choc, se fissure, rougit, puis cède
		const bloc = (r1: number, r2: number, a0: number, a1: number) => { c.beginPath(); c.arc(cx, cy, r2, a0, a1); c.arc(cx, cy, r1, a1, a0, true); c.closePath(); };
		S.blocs.forEach((b, k) => {
			if (b.casse !== null && t >= b.casse) return;
			const a0 = rot + k * span + 0.014, a1 = rot + (k + 1) * span - 0.014, touches = b.coups.filter((x) => x <= t), coups = touches.length, alerte = b.tombe && b.casse !== null ? borne((t - b.casse + 1.2) / 1.2) : 0;
			const abime = Math.max(b.pv > 0 ? coups / b.pv : 0, b.fissure ? 0.8 : 0, alerte), traits = b.fissure || alerte > 0.3 ? 5 : Math.min(coups, 5), dC = t - (touches[coups - 1] ?? -9), choc = Math.exp(-dC / 0.11);
			const ecart = 9 * choc * Math.cos(dC * 34) + (alerte ? 5 * alerte * Math.sin(t * 95) : 0), r1 = S.ra + ecart, r2 = rMur + ecart;
			c.save(); c.translate(7, 11); bloc(r1 + 2, r2, a0, a1); c.fillStyle = 'rgba(0,0,0,0.45)'; c.fill(); c.restore();
			const [mr, mg, mb] = rgbDe(salle.mur), am = Math.min(1, abime), q = am < 0.5 ? am * 2 : 1, v = am < 0.5 ? 0 : (am - 0.5) * 2;   // blanc → doré → rouge
			const ton = [mr + (255 - mr) * q, mg + (201 - mg) * q - 108 * v, mb + (110 - mb) * q - 26 * v].map((x) => Math.round(Math.min(255, x + 60 * choc)));
			const g = c.createRadialGradient(cx, cy, r1, cx, cy, r2); g.addColorStop(0, `rgb(${ton.map((x) => Math.min(255, x + 16)).join(',')})`); g.addColorStop(0.75, `rgb(${ton.join(',')})`); g.addColorStop(1, `rgb(${ton.map((x) => Math.round(x * 0.72)).join(',')})`);
			bloc(r1, r2, a0, a1); c.fillStyle = g; c.fill();
			c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 3.4; c.beginPath(); c.arc(cx, cy, r1 + 2, a0, a1); c.stroke();
			c.strokeStyle = 'rgba(60,18,22,0.78)'; c.lineWidth = 2.2 + 1.3 * Math.min(1, abime); c.lineJoin = 'round'; c.lineCap = 'round';
			for (let m = 0; m < traits; m++) {
				const ac = a0 + (a1 - a0) * (0.14 + 0.72 * ((m * 0.38 + hasard(k * 11)) % 1)), l = S.ep * (0.6 + 0.38 * hasard(k * 5 + m)) * (m === traits - 1 ? pose(dC / 0.18) : 1); let an = ac;
				c.beginPath(); c.moveTo(cx + Math.cos(ac) * (r1 + 2), cy + Math.sin(ac) * (r1 + 2));
				for (let q2 = 1; q2 < 5; q2++) { an += (hasard(k * 3 + m * 7 + q2 * 5) - 0.5) * 0.034; const d = r1 + (l * q2) / 4; c.lineTo(cx + Math.cos(an) * d, cy + Math.sin(an) * d); } c.stroke();
			}
			if (alerte > 0) { bloc(r1, r2, a0, a1); c.fillStyle = `rgba(255,40,60,${(0.3 * alerte * (1 + Math.sin(t * 26))).toFixed(3)})`; c.fill(); }
			// le choc : des étincelles qui repartent vers l'intérieur
			if (dC < 0.34 && !fini) { const aC = S.angle0 + S.omega * (t - dC) + (k + 0.5) * span; for (let m = 0; m < 6; m++) { const an = aC + Math.PI + (hasard(k * 7 + m + coups) - 0.5) * 2.2, d = 210 * dC * (0.5 + hasard(m * 3 + k)), x = cx + Math.cos(aC) * S.ra + Math.cos(an) * d, y = cy + Math.sin(aC) * S.ra + Math.sin(an) * d; c.globalAlpha = 1 - dC / 0.34; c.fillStyle = m % 2 ? '#ffb347' : '#ffffff'; c.strokeStyle = 'rgba(120,60,10,0.35)'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, 5.5 * (1 - dC / 0.4), 0, Math.PI * 2); c.fill(); c.stroke(); } c.globalAlpha = 1; }
		});
		if (S.bumper) {   // le plot central
			const g = c.createRadialGradient(cx - S.bumper * 0.3, cy - S.bumper * 0.4, 4, cx, cy, S.bumper); g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, salle.feu); g.addColorStop(1, salle.nuit[1]);
			c.fillStyle = 'rgba(0,0,0,0.32)'; c.beginPath(); c.arc(cx + 8, cy + 12, S.bumper, 0, Math.PI * 2); c.fill(); c.fillStyle = g; c.beginPath(); c.arc(cx, cy, S.bumper, 0, Math.PI * 2); c.fill();
			c.strokeStyle = '#ffd23f'; c.lineWidth = 6; c.beginPath(); c.arc(cx, cy, S.bumper - 3, 0, Math.PI * 2); c.stroke();
		}
		// les billes : une traînée à leur couleur, une ombre au sol ; celles qui sortent tombent dans le fossé
		const ordre = S.equipes.map((_, i) => i).sort((a, b) => (enCourse[b] ? 1 : 0) - (enCourse[a] ? 1 : 0)).reverse();
		for (const i of ordre) {
			if (fini && i === S.vainqueur) continue;
			const e = S.elim[i], dt = e !== null && t > e ? t - e : 0; if (dt > 0.85) continue;
			const [x, y] = pos(i, t), chute = dt ? borne((dt - 0.12) / 0.7) : 0, s = 1 - 0.75 * chute * chute, al = 1 - borne((dt - 0.5) / 0.35), sp = lueurHex(vives[i], 32);
			for (let j = 1; j < 9; j++) { const q = pos(i, Math.max(0, t - j * 0.022)), r = R * (1.05 - j * 0.09) * s; c.globalAlpha = al * 0.3 * (1 - j / 9); c.drawImage(sp, q[0] - r, q[1] - r, r * 2, r * 2); }
			c.globalAlpha = al * 0.36 * (1 - chute); c.fillStyle = '#000'; c.beginPath(); c.ellipse(x + R * 0.32, y + R * 0.46, R, R * 0.92, 0, 0, Math.PI * 2); c.fill();
			const [xa, ya] = pos(i, Math.max(0, t - 0.03)), v = Math.hypot(x - xa, y - ya), et = Math.min(0.1, v / 260);
			c.save(); c.globalAlpha = al; c.translate(x, y); const an = Math.atan2(y - ya, x - xa); c.rotate(an); c.scale(s * (1 + et), s * (1 - et)); c.rotate(-an);
			c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, R + 3, 0, Math.PI * 2); c.fill(); c.drawImage(bille(S.equipes[i], R), -R - 1, -R - 1, (R + 1) * 2, (R + 1) * 2);
			if (chute) { c.globalAlpha = al * chute * 0.8; c.fillStyle = '#000'; c.beginPath(); c.arc(0, 0, R + 3, 0, Math.PI * 2); c.fill(); } c.restore(); c.globalAlpha = 1;
		}
		// une sortie : l'onde et les confettis aux couleurs du pays, là où la bille est passée
		S.elim.forEach((e, i) => {
			if (e === null || t < e || t - e > 1.1) return; const dt = t - e, [x, y] = pos(i, e), a = Math.atan2(y - cy, x - cx), b = S.equipes[i].bandes, o = 1 - dt / 1.1;
			c.strokeStyle = vives[i]; c.globalAlpha = o * o; c.lineWidth = 16 * o; c.beginPath(); c.arc(x, y, 24 + 190 * pose(dt / 0.8), 0, Math.PI * 2); c.stroke();
			for (let m = 0; m < 22; m++) { const an = a + (hasard(i * 13 + m) - 0.5) * 2.5, d = (160 + 420 * hasard(i * 5 + m * 3)) * (1 - Math.exp(-dt * 3)) * 0.8, sz = 8 + 9 * hasard(m + i); c.save(); c.translate(x + Math.cos(an) * d, y + Math.sin(an) * d + 60 * dt * dt); c.rotate(dt * 9 * (hasard(m) - 0.5) + m); c.globalAlpha = Math.min(1, o * 1.6); c.fillStyle = b[m % b.length]; c.fillRect(-sz / 2, -sz / 4, sz, (sz / 2) * Math.abs(Math.cos(dt * 8 + m)) + 1); c.restore(); }
			c.globalAlpha = 1;
		});
		// le vainqueur, que la physique a désigné : il vient au centre, grandit, et la couronne lui tombe dessus
		if (fini) {
			const [x0, y0] = pos(S.vainqueur, S.tv), k = borne(kV, 0, 1.2), x = x0 + (cx - x0) * k, y = y0 + (cy - 74 - y0) * k, Rv = R * (1 + (130 / R - 1) * k) * (1 + 0.025 * Math.sin(dF * 4)), or = lueurHex('#ffd23f', 128);
			const [nr, ng, nb] = rgbDe(salle.nuit[1]); c.fillStyle = `rgba(${nr >> 1},${ng >> 1},${nb >> 1},${(0.86 * borne(dF / 0.5)).toFixed(3)})`; c.beginPath(); c.arc(cx, cy, rMur + 15, 0, Math.PI * 2); c.fill();
			c.save(); c.beginPath(); c.arc(cx, cy, rMur + 13, 0, Math.PI * 2); c.clip(); c.translate(x, y); c.rotate(dF * 0.35);
			for (let m = 0; m < 16; m++) { c.rotate(Math.PI / 8); c.fillStyle = `rgba(255,205,60,${0.26 * borne(dF / 0.6)})`; c.beginPath(); c.moveTo(0, 0); c.lineTo(-52, -720); c.lineTo(52, -720); c.closePath(); c.fill(); } c.restore();
			c.globalAlpha = 0.9 * borne(k); c.drawImage(or, x - Rv * 2.6, y - Rv * 2.6, Rv * 5.2, Rv * 5.2); c.globalAlpha = 0.35; c.fillStyle = '#000'; c.beginPath(); c.ellipse(x + Rv * 0.16, y + Rv * 0.3, Rv, Rv * 0.92, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
			c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, Rv + 7, 0, Math.PI * 2); c.fill(); c.drawImage(bille(S.equipes[S.vainqueur], R * 2), x - Rv, y - Rv, Rv * 2, Rv * 2);
			const uC = borne((dF - 0.62) / 0.5), tombe = uC <= 0 ? 0 : 1, yC = y - Rv - 4 - 320 * (1 - (uC < 0.6 ? Math.pow(uC / 0.6, 2) : 1 - 0.09 * Math.sin(((uC - 0.6) / 0.4) * Math.PI))), w = Rv * 1.25;
			if (tombe) { c.save(); c.translate(x, yC); c.rotate(-0.06 + 0.05 * Math.sin(dF * 3)); c.fillStyle = '#ffd23f'; c.strokeStyle = '#a8740a'; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(-w * 0.56, -w * 0.46); c.lineTo(-w / 4, -w * 0.2); c.lineTo(0, -w * 0.58); c.lineTo(w / 4, -w * 0.2); c.lineTo(w * 0.56, -w * 0.46); c.lineTo(w / 2, 0); c.closePath(); c.fill(); c.stroke(); for (const [px, py] of [[-0.56, -0.46], [0, -0.58], [0.56, -0.46]]) { c.fillStyle = '#ff5d73'; c.beginPath(); c.arc(px * w, py * w, w * 0.07, 0, Math.PI * 2); c.fill(); c.stroke(); } c.restore(); }
		}
		c.restore();
		// les confettis du stade, devant tout
		if (fini) { const cols = [...S.equipes[S.vainqueur].bandes, '#ffd23f']; for (let m = 0; m < 190; m++) { const d0 = dF - 0.25 - 2.4 * hasard(m * 4.1); if (d0 < 0) continue; const cote = m % 2 ? 1 : -1, vx = 260 + 520 * hasard(m * 1.7), x1 = (cote > 0 ? -40 : 1120) + cote * vx * (1 - Math.exp(-d0 * 1.6)) + 40 * Math.sin(d0 * 3 + m), y1 = 1330 - (900 + 700 * hasard(m * 2.3)) * (1 - Math.exp(-d0 * 1.9)) * 0.85 + 230 * d0 * d0, sz = 14 + 12 * hasard(m); if (y1 > 1960) continue; c.save(); c.translate(x1, y1); c.rotate(d0 * 6 * (hasard(m * 5) - 0.5) + m); c.fillStyle = cols[m % cols.length]; c.fillRect(-sz / 2, -sz / 4, sz, (sz / 2) * Math.abs(Math.cos(d0 * 7 + m)) + 1.5); c.restore(); } }
		if (coupV > 0.03) { c.fillStyle = `rgba(255,255,255,${(0.36 * coupV).toFixed(3)})`; c.fillRect(0, 0, 1080, 1920); }
		if (!fini && restants <= 2) { const b = Math.pow(Math.max(0, Math.sin(t * 7.2)), 3); const g = c.createRadialGradient(540, 900, 520, 540, 900, 1120); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(150,0,20,${0.22 + 0.3 * b})`); c.fillStyle = g; c.fillRect(0, 0, 1080, 1920); }   // le duel : le bord de l'image bat
	};

	// le tableau « Encore en course » : une ligne barrée glisse en bas, les autres remontent
	const ligne = n <= 10 ? 50 : n <= 14 ? 42 : 36, police = n <= 10 ? 34 : n <= 14 ? 30 : 26, mini = n <= 10 ? 34 : 28;
	const place = (i: number, m: number) => {   // la hauteur d'une ligne après m sorties
		const T = m ? sorties[m - 1] : -1, dehors = (j: number) => S.elim[j] !== null && (S.elim[j] as number) <= T;
		if (!dehors(i)) return S.equipes.reduce((q, _, j) => q + (j < i && !dehors(j) ? 1 : 0), 0) * ligne;
		return (n - m) * ligne + 22 + S.equipes.reduce((q, _, j) => q + (dehors(j) && (S.elim[j] as number) > (S.elim[i] as number) ? 1 : 0), 0) * ligne;
	};
	const kL = pose(dE / 0.6), kNb = 1 + 0.2 * Math.exp(-dE / 0.13);
	const titre = typo(accroche || S.accroche), mots = titre.split(' '), coupe = Math.max(1, mots.length - accent);
	const basArene = Math.max(1384, camY + (rMur + 30) * z + 26);
	const annonce = restants === 2 ? 'Le duel final !' : restants === 3 && kF > 0 ? 'Plus que 3 !' : '';
	const nom = S.equipes[S.vainqueur].nom, tN = Math.min(132, Math.round(1240 / Math.max(6, nom.length)));
	return (
		<AbsoluteFill>
			<ToilePhysique dessin={dessin} />
			<AbsoluteFill style={{alignItems: 'center', pointerEvents: 'none'}}>
				<div style={{marginTop: 190, width: 960, textAlign: 'center', fontFamily: INTER, fontWeight: 900, fontSize: titre.length > 36 ? 72 : 84, lineHeight: 1.08, color: '#fff', textShadow: '0 6px 0 rgba(0,0,0,0.3), 0 0 30px rgba(0,0,0,0.3)', textWrap: 'balance'} as React.CSSProperties}>
					<TitreVivant texte={mots.slice(0, coupe).join(' ')} t={t} /><br /><TitreVivant texte={mots.slice(coupe).join(' ')} t={t - 0.15} couleur={ACCENT} />
				</div>
			</AbsoluteFill>
			{!fini && kF < 1 && (
				<div style={{position: 'absolute', left: 22, top: cy - 470, width: 262, padding: '22px 18px', borderRadius: 26, background: 'rgba(3,12,18,0.86)', border: '2px solid rgba(255,255,255,0.14)', fontFamily: INTER, boxShadow: '0 20px 50px rgba(0,0,0,0.35)', transform: `translateX(${(-330 * file(kF)).toFixed(1)}px) rotate(${(-5 * kF).toFixed(2)}deg)`}}>
					<div style={{fontWeight: 800, fontSize: 30, color: '#cfe9ff', lineHeight: 1.1}}>Encore en course :</div>
					<div style={{fontWeight: 900, fontSize: 96, color: dE < 0.5 && nSortis ? '#ff6b72' : '#FFD23F', lineHeight: 1, margin: '6px 0 12px', transform: `scale(${kNb.toFixed(3)}) rotate(${(-4 * (kNb - 1) * 10).toFixed(2)}deg)`, transformOrigin: '0 50%', fontVariantNumeric: 'tabular-nums'}}>{restants}</div>
					<div style={{position: 'relative', height: n * ligne + 22}}>
						{nSortis > 0 && <div style={{position: 'absolute', left: 0, right: 0, height: 2, background: 'rgba(255,255,255,0.18)', top: (n - nSortis + 1 - kL) * ligne + 10}} />}
						{S.equipes.map((e, i) => {
							const y0 = place(i, Math.max(0, nSortis - 1)), y = y0 + (place(i, nSortis) - y0) * kL, sorti = !enCourse[i], neuf = i === iDernier && dE < 1.2, kB = sorti ? borne((t - (S.elim[i] as number)) / 0.28) : 0;
							return (
								<div key={i} style={{position: 'absolute', left: neuf ? -10 : 0, right: neuf ? -10 : 0, paddingLeft: neuf ? 10 : 0, top: y, zIndex: neuf ? 2 : 1, display: 'flex', alignItems: 'center', gap: 12, height: ligne, borderRadius: 10, background: neuf ? `rgba(220,38,56,${(0.95 * (1 - doux((dE - 0.7) / 0.5))).toFixed(3)})` : undefined}}>
									<MiniDrapeau e={e} taille={mini} eteint={sorti && !neuf} /><span style={{position: 'relative', fontWeight: 800, fontSize: police, color: sorti && !neuf ? 'rgba(255,255,255,0.35)' : '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{e.nom}{kB > 0 && <span style={{position: 'absolute', left: 0, top: '52%', height: 3, width: `${kB * 100}%`, background: neuf ? '#fff' : 'rgba(255,255,255,0.4)'}} />}</span>
								</div>
							);
						})}
					</div>
				</div>
			)}
			{!fini && kF > 0 && (   // la finale : le nombre dans le coin, et le nom de chaque bille à côté d'elle
				<>
					<div style={{position: 'absolute', left: 34, top: 398, fontFamily: INTER, fontWeight: 900, color: '#fff', textAlign: 'center', opacity: borne(kF * 2 - 1), transform: `scale(${(0.6 + 0.4 * kF).toFixed(3)})`, transformOrigin: '0 0'}}>
						<div style={{fontSize: 118, lineHeight: 0.95, color: '#FFD23F', textShadow: '0 6px 0 rgba(0,0,0,0.45)', transform: `scale(${kNb.toFixed(3)})`}}>{restants}</div><div style={{fontSize: 27, lineHeight: 1.05, textShadow: '0 2px 10px #000'}}>encore<br />en course</div>
					</div>
					{S.equipes.map((e, i) => { if (!enCourse[i]) return null; const [x, y] = ecran(...pos(i, t)), bas = y < camY + 250; return <div key={i} style={{position: 'absolute', left: borne(x, 150, 930), top: bas ? y + R * z + 12 : y - R * z - 58, transform: 'translateX(-50%)', opacity: borne(kF * 2 - 1), padding: '5px 16px 6px', borderRadius: 99, background: 'rgba(4,10,18,0.82)', fontFamily: INTER, fontWeight: 900, fontSize: 33, lineHeight: 1.1, color: '#fff', whiteSpace: 'nowrap'}}>{e.nom}</div>; })}
				</>
			)}
			{!fini && (
				<AbsoluteFill style={{alignItems: 'center', pointerEvents: 'none'}}>
					{dE < (annonce ? 1.15 : 1.8) && iDernier >= 0 ? (
						<div style={{position: 'absolute', top: basArene, display: 'flex', alignItems: 'center', gap: 18, padding: '18px 34px', borderRadius: 999, background: 'linear-gradient(180deg, #e0344a, #9c1428)', boxShadow: '0 14px 40px rgba(120,0,20,0.55)', fontFamily: INTER, fontWeight: 900, fontSize: 48, color: '#fff', transform: `scale(${(ressort(t, dernierElim, 220, 13) * (1 - file((dE - (annonce ? 0.95 : 1.6)) / 0.2))).toFixed(3)}) rotate(${(-3 + 3 * pose(dE / 0.4)).toFixed(2)}deg)`}}>
							<MiniDrapeau e={S.equipes[iDernier]} taille={52} />{`Hors course : ${S.equipes[iDernier].nom}`}
						</div>
					) : annonce ? (
						<div style={{position: 'absolute', top: basArene - 6, fontFamily: INTER, fontWeight: 900, fontSize: 78, lineHeight: 1.1, color: '#FFD23F', textShadow: '0 7px 0 rgba(0,0,0,0.4)', transform: `scale(${(rebond(borne((dE - 1.15) / 0.4)) * (1 + 0.03 * Math.max(0, Math.sin(t * 7.2)))).toFixed(3)})`}}>{typo(annonce)}</div>
					) : (
						<div style={{position: 'absolute', top: basArene + 8, width: 900, textAlign: 'center', fontFamily: INTER, fontWeight: 700, fontSize: 38, lineHeight: 1.25, color: 'rgba(238,246,255,0.92)', textWrap: 'balance'} as React.CSSProperties}>{typo(regle || (S.chute ? `Par un trou, la bille est éliminée. Et toutes les ${Math.round(S.chute)} secondes, un bloc tombe tout seul.` : 'Chaque choc abîme le mur. Par un trou, la bille est éliminée.'))}</div>
					)}
				</AbsoluteFill>
			)}
			{fini && (
				<AbsoluteFill style={{alignItems: 'center', pointerEvents: 'none'}}>
					<div style={{position: 'absolute', top: 1040, textAlign: 'center'}}>
						<div style={{display: 'inline-block', padding: '12px 34px', borderRadius: 999, background: '#FFD23F', fontFamily: INTER, fontWeight: 900, fontSize: 44, letterSpacing: 4, color: '#3a2a00', transform: `scale(${rebond(borne((dF - 0.5) / 0.4)).toFixed(3)}) rotate(-2deg)`, boxShadow: '0 12px 34px rgba(0,0,0,0.45)'}}>VAINQUEUR</div>
						<div style={{marginTop: 14, fontFamily: INTER, fontWeight: 900, fontSize: tN, lineHeight: 1.05, color: '#fff', textShadow: '0 8px 0 rgba(0,0,0,0.4), 0 0 60px rgba(255,210,63,0.5)', whiteSpace: 'nowrap'}}>{[...nom].map((l, i) => { const k = rebond(borne((dF - 0.72 - i * 0.045) / 0.38), 2.4); return <span key={i} style={{display: 'inline-block', whiteSpace: 'pre', transform: `translateY(${(90 * (1 - k)).toFixed(1)}px) scale(${Math.max(0, k).toFixed(3)}) rotate(${(12 * (1 - k)).toFixed(1)}deg)`, opacity: borne((dF - 0.72 - i * 0.045) / 0.08)}}>{l}</span>; })}</div>
						<div style={{marginTop: 18, fontFamily: INTER, fontWeight: 700, fontSize: 36, color: 'rgba(238,246,255,0.94)', opacity: borne((dF - 1.3) / 0.4)}}>{`Dernier sur ${n} · décidé par la physique, sans trucage`}</div>
					</div>
				</AbsoluteFill>
			)}
			{graineVisible && <div style={{position: 'absolute', left: 0, right: 0, bottom: 70, textAlign: 'center', fontFamily: INTER, fontWeight: 600, fontSize: 26, color: 'rgba(225,238,248,0.45)'}}>{`Course calculée par la physique · tirage n° ${S.graine}`}</div>}
		</AbsoluteFill>
	);
};
