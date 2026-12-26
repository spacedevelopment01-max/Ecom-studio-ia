// La course éliminatoire (style course). Tout est calculé par outils/physique/course.py : medias/course.json (les
// équipes, le mur, les éliminations, le vainqueur) et medias/course.bin (la position de chaque bille, 60 fois par
// seconde). Ici on dessine : l'arène vue de dessus, le mur qui se fissure puis cède, les billes-drapeaux (des bandes de
// couleur, jamais de logo), le tableau « Encore en course », les éliminations, et le vainqueur que la physique a désigné.
// Dans plans.tsx :  import {Course} from '../formats';   export const PLANS = [[0, <duree>, () => <Course />]];
import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {INTER, ressort} from './base';
import {ToilePhysique, useDonnees, useOctets, hasard, borne, typo, IPS} from './physique';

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

export const Course: React.FC<{accroche?: string; accent?: number; regle?: string; graineVisible?: boolean}> = ({accroche, accent = 2, regle, graineVisible = true}) => {
	const S = useDonnees<SceneCourse>('course.json');
	const Bn = useOctets('course.bin');
	const f = useCurrentFrame(), t = f / IPS;
	const P = useMemo(() => (Bn ? new Float32Array(Bn) : null), [Bn]);
	if (!S || !P) return null;
	const n = S.equipes.length, [cx, cy] = S.centre, kMax = S.nbEch - 1;
	const pos = (i: number, tt: number): [number, number] => {
		const x = borne(tt * S.hz, 0, kMax), k0 = Math.floor(x), k1 = Math.min(kMax, k0 + 1), u = x - k0;
		const a = (k0 * n + i) * 2, b = (k1 * n + i) * 2;
		return [P[a] + (P[b] - P[a]) * u, P[a + 1] + (P[b + 1] - P[a + 1]) * u];
	};
	const fini = t >= S.tv;
	const kV = ressort(t, S.tv + 0.35, 120, 14);
	const rot = S.angle0 + S.omega * t, span = (2 * Math.PI) / S.nbBlocs;
	const enCourse = S.equipes.map((_, i) => S.elim[i] === null || (S.elim[i] as number) > t);

	const dessin = (c: CanvasRenderingContext2D) => {
		// le fond : vert d'eau profond, des cercles très légers
		const g = c.createRadialGradient(cx, cy, 100, cx, cy, 1400);
		g.addColorStop(0, '#15504f'); g.addColorStop(0.5, '#0d3a3b'); g.addColorStop(1, '#061c1e');
		c.fillStyle = g; c.fillRect(0, 0, 1080, 1920);
		c.strokeStyle = 'rgba(255,255,255,0.035)'; c.lineWidth = 2;
		for (let r = 420; r < 1500; r += 90) { c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke(); }
		// le socle et le sol de l'arène
		c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(cx + 10, cy + 18, S.ra + S.ep + 34, 0, Math.PI * 2); c.fill();
		c.fillStyle = '#0b2a2b'; c.beginPath(); c.arc(cx, cy, S.ra + S.ep + 26, 0, Math.PI * 2); c.fill();
		const sol = c.createRadialGradient(cx - 40, cy - 60, 20, cx, cy, S.ra);
		sol.addColorStop(0, '#fff8ea'); sol.addColorStop(0.7, '#f1e3c8'); sol.addColorStop(1, '#e2cfaa');
		c.fillStyle = sol; c.beginPath(); c.arc(cx, cy, S.ra + 2, 0, Math.PI * 2); c.fill();
		c.strokeStyle = 'rgba(160,130,90,0.28)'; c.lineWidth = 3;
		for (const r of [0.3, 0.58, 0.82]) { c.beginPath(); c.arc(cx, cy, S.ra * r, 0, Math.PI * 2); c.stroke(); }
		if (S.bumper) {
			c.fillStyle = '#18494a'; c.beginPath(); c.arc(cx, cy, S.bumper, 0, Math.PI * 2); c.fill();
			c.strokeStyle = '#ffd23f'; c.lineWidth = 6; c.beginPath(); c.arc(cx, cy, S.bumper - 3, 0, Math.PI * 2); c.stroke();
		}
		// le mur : des blocs qui se fissurent, rougissent, puis cèdent
		S.blocs.forEach((b, k) => {
			const a0 = rot + k * span + 0.012, a1 = rot + (k + 1) * span - 0.012;
			if (b.casse !== null && t >= b.casse) {
				const dt = t - b.casse; if (dt > 1.3) return;
				for (let m = 0; m < 10; m++) {
					const ang = a0 + (a1 - a0) * hasard(k * 31 + m), v = 120 + 320 * hasard(k * 7 + m * 13), d = S.ra + S.ep / 2 + v * dt, al = borne(1 - dt / 1.2), s = 7 + 9 * hasard(m + k);
					c.save(); c.globalAlpha = al; c.translate(cx + Math.cos(ang) * d, cy + Math.sin(ang) * d); c.rotate(dt * 6 * (hasard(m * 3 + k) - 0.5) + ang);
					c.fillStyle = '#e8eef0'; c.fillRect(-s / 2, -s / 2, s, s); c.restore();
				}
				return;
			}
			const coups = b.coups.filter((x) => x <= t).length, alerte = b.tombe && b.casse !== null ? borne((t - b.casse + 1.2) / 1.2) : 0;
			const abime = Math.max(b.pv > 0 ? coups / b.pv : 0, b.fissure ? 0.8 : 0, alerte), traits = b.fissure || alerte > 0.3 ? 4 : Math.min(coups, 4);
			const ecart = alerte ? 5 * alerte * Math.sin(t * 95) : 0;
			const dernierCoup = b.coups.filter((x) => x <= t).pop() ?? -9, choc = Math.exp(-(t - dernierCoup) / 0.12);
			c.beginPath(); c.arc(cx, cy, S.ra + S.ep + ecart, a0, a1); c.arc(cx, cy, S.ra + ecart, a1, a0, true); c.closePath();
			const r0 = 236 - 30 * abime, g0 = 242 - 120 * abime, b0 = 244 - 130 * abime;
			c.fillStyle = `rgb(${Math.round(r0 + 19 * choc)},${Math.round(g0 + 13 * choc)},${Math.round(b0 + 11 * choc)})`; c.fill();
			c.strokeStyle = 'rgba(20,60,62,0.55)'; c.lineWidth = 3; c.stroke();
			// les fissures (une de plus à chaque coup)
			c.strokeStyle = 'rgba(60,40,40,0.65)'; c.lineWidth = 2.2;
			for (let q = 0; q < traits; q++) {
				const am = a0 + (a1 - a0) * (0.25 + 0.5 * hasard(k * 11 + q)), r1 = S.ra + 4 + ecart, r2 = S.ra + ecart + S.ep * (0.45 + 0.5 * hasard(k * 5 + q));
				const dv = (hasard(k * 3 + q * 7) - 0.5) * 0.06;
				c.beginPath(); c.moveTo(cx + Math.cos(am) * r1, cy + Math.sin(am) * r1);
				c.lineTo(cx + Math.cos(am + dv) * (r1 + r2) / 2, cy + Math.sin(am + dv) * (r1 + r2) / 2);
				c.lineTo(cx + Math.cos(am - dv) * r2, cy + Math.sin(am - dv) * r2); c.stroke();
			}
		});
		// les billes : celles qui sortent s'envolent et s'effacent
		const R = S.rayon;
		const ordre = S.equipes.map((_, i) => i).sort((a, b) => (enCourse[b] ? 1 : 0) - (enCourse[a] ? 1 : 0));
		for (const i of ordre) {
			const e = S.elim[i];
			let [x, y] = pos(i, t), s = 1, al = 1;
			if (e !== null && t > e) { const dt = t - e; s = 1 - 0.35 * borne(dt / 0.9); al = borne(1 - dt / 0.9); if (al <= 0) continue; }
			if (fini && i === S.vainqueur) continue;
			if (fini) al *= 1 - 0.75 * borne((t - S.tv) / 0.6);
			c.globalAlpha = al * 0.35; c.fillStyle = '#000'; c.beginPath(); c.ellipse(x + R * 0.25, y + R * 0.35, R * s, R * s * 0.9, 0, 0, Math.PI * 2); c.fill();
			c.globalAlpha = al; const sp = bille(S.equipes[i], R); c.drawImage(sp, x - R * s - 1, y - R * s - 1, (R * s + 1) * 2, (R * s + 1) * 2);
			c.globalAlpha = 1;
		}
		// le vainqueur, qui vient au centre et grandit
		if (fini) {
			const [x0, y0] = pos(S.vainqueur, S.tv), k = borne(kV), x = x0 + (cx - x0) * k, y = y0 + (cy - 40 - y0) * k, Rv = R * (1 + 2.2 * k);
			const lu = c.createRadialGradient(x, y, Rv * 0.5, x, y, Rv * 3.2); lu.addColorStop(0, 'rgba(255,220,90,0.55)'); lu.addColorStop(1, 'rgba(255,220,90,0)');
			c.fillStyle = lu; c.beginPath(); c.arc(x, y, Rv * 3.2, 0, Math.PI * 2); c.fill();
			c.globalAlpha = 0.35; c.fillStyle = '#000'; c.beginPath(); c.ellipse(x + Rv * 0.2, y + Rv * 0.3, Rv, Rv * 0.9, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
			c.drawImage(bille(S.equipes[S.vainqueur], R), x - Rv, y - Rv, Rv * 2, Rv * 2);
			// une couronne dorée, dessinée
			const cy0 = y - Rv - 18 * k, w = Rv * 1.1;
			c.globalAlpha = k; c.fillStyle = '#ffd23f'; c.strokeStyle = '#a8740a'; c.lineWidth = 4;
			c.beginPath(); c.moveTo(x - w / 2, cy0); c.lineTo(x - w / 2, cy0 - w * 0.42); c.lineTo(x - w / 4, cy0 - w * 0.18); c.lineTo(x, cy0 - w * 0.5); c.lineTo(x + w / 4, cy0 - w * 0.18);
			c.lineTo(x + w / 2, cy0 - w * 0.42); c.lineTo(x + w / 2, cy0); c.closePath(); c.fill(); c.stroke(); c.globalAlpha = 1;
			// des confettis aux couleurs du vainqueur
			const cols = S.equipes[S.vainqueur].bandes;
			for (let m = 0; m < 90; m++) {
				const dt = t - S.tv - 0.3; if (dt < 0) break;
				const x1 = 1080 * hasard(m * 1.7), y1 = -40 + (220 + 260 * hasard(m * 2.3)) * dt + 60 * Math.sin(dt * 3 + m), sz = 10 + 8 * hasard(m);
				c.save(); c.translate(x1, y1); c.rotate(dt * 5 * (hasard(m * 5) - 0.5) + m); c.fillStyle = cols[m % cols.length]; c.globalAlpha = 0.95; c.fillRect(-sz / 2, -sz / 4, sz, sz / 2); c.restore();
			}
		}
	};

	// le tableau « Encore en course »
	const restants = enCourse.filter(Boolean).length;
	const sortis = S.equipes.map((_, i) => i).filter((i) => !enCourse[i]).sort((a, b) => (S.elim[b] as number) - (S.elim[a] as number));
	const dedans = S.equipes.map((_, i) => i).filter((i) => enCourse[i]);
	const ligne = n <= 10 ? 50 : n <= 14 ? 42 : 36, police = n <= 10 ? 34 : n <= 14 ? 30 : 26, mini = n <= 10 ? 34 : 28;
	const dernierElim = Math.max(-9, ...S.elim.filter((x): x is number => x !== null && x <= t));
	const kNb = 1 + 0.25 * Math.exp(-(t - dernierElim) / 0.15);
	const iDernier = S.elim.findIndex((x) => x === dernierElim);
	const titre = typo(accroche || S.accroche), mots = titre.split(' ');
	const coupe = Math.max(1, mots.length - accent);
	return (
		<AbsoluteFill>
			<ToilePhysique dessin={dessin} />
			<AbsoluteFill style={{alignItems: 'center', pointerEvents: 'none'}}>
				<div style={{marginTop: 190, width: 960, textAlign: 'center', fontFamily: INTER, fontWeight: 900, fontSize: titre.length > 36 ? 72 : 84, lineHeight: 1.08, color: '#fff', textShadow: '0 6px 0 rgba(0,0,0,0.3), 0 0 30px rgba(0,0,0,0.3)', textWrap: 'balance'} as React.CSSProperties}>
					{mots.slice(0, coupe).join(' ')}<br /><span style={{color: '#FFD23F'}}>{mots.slice(coupe).join(' ')}</span>
				</div>
			</AbsoluteFill>
			{!fini && (
				<div style={{position: 'absolute', left: 22, top: cy - 470, width: 262, padding: '22px 18px', borderRadius: 26, background: 'rgba(4,22,24,0.86)', border: '2px solid rgba(255,255,255,0.12)', fontFamily: INTER, boxShadow: '0 20px 50px rgba(0,0,0,0.35)'}}>
					<div style={{fontWeight: 800, fontSize: 30, color: '#bfe9e3', lineHeight: 1.1}}>Encore en course :</div>
					<div style={{fontWeight: 900, fontSize: 96, color: '#FFD23F', lineHeight: 1, margin: '6px 0 12px', transform: `scale(${kNb})`, transformOrigin: '0 50%', fontVariantNumeric: 'tabular-nums'}}>{restants}</div>
					{dedans.map((i) => (
						<div key={i} style={{display: 'flex', alignItems: 'center', gap: 12, height: ligne}}><MiniDrapeau e={S.equipes[i]} taille={mini} /><span style={{fontWeight: 800, fontSize: police, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{S.equipes[i].nom}</span></div>
					))}
					{sortis.length > 0 && <div style={{height: 2, background: 'rgba(255,255,255,0.15)', margin: '10px 0'}} />}
					{sortis.map((i) => (
						<div key={i} style={{display: 'flex', alignItems: 'center', gap: 12, height: ligne}}><MiniDrapeau e={S.equipes[i]} taille={mini} eteint /><span style={{fontWeight: 800, fontSize: police, color: 'rgba(255,255,255,0.35)', textDecoration: 'line-through', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{S.equipes[i].nom}</span></div>
					))}
				</div>
			)}
			{!fini && (
				<AbsoluteFill style={{alignItems: 'center', pointerEvents: 'none'}}>
					{t - dernierElim < 1.8 && iDernier >= 0 ? (
						<div style={{position: 'absolute', top: cy + S.ra + S.ep + 110, display: 'flex', alignItems: 'center', gap: 18, padding: '18px 34px', borderRadius: 999, background: 'rgba(120,20,30,0.9)', fontFamily: INTER, fontWeight: 900, fontSize: 48, color: '#fff', transform: `scale(${ressort(t, dernierElim, 220, 13)})`}}>
							<MiniDrapeau e={S.equipes[iDernier]} taille={52} />{`Hors course : ${S.equipes[iDernier].nom}`}
						</div>
					) : (
						<div style={{position: 'absolute', top: cy + S.ra + S.ep + 118, width: 900, textAlign: 'center', fontFamily: INTER, fontWeight: 700, fontSize: 38, lineHeight: 1.25, color: 'rgba(225,245,240,0.85)', textWrap: 'balance'} as React.CSSProperties}>{typo(regle || (S.chute ? `Par un trou, la bille est éliminée. Et toutes les ${Math.round(S.chute)} secondes, un bloc tombe tout seul.` : 'Chaque choc abîme le mur. Par un trou, la bille est éliminée.'))}</div>
					)}
				</AbsoluteFill>
			)}
			{fini && (
				<AbsoluteFill style={{alignItems: 'center', pointerEvents: 'none'}}>
					<div style={{position: 'absolute', top: cy + 260, textAlign: 'center', transform: `scale(${0.5 + 0.5 * borne(kV)})`, opacity: borne(kV * 1.5)}}>
						<div style={{display: 'inline-block', padding: '10px 30px', borderRadius: 999, background: '#FFD23F', fontFamily: INTER, fontWeight: 900, fontSize: 40, letterSpacing: 3, color: '#3a2a00'}}>VAINQUEUR</div>
						<div style={{marginTop: 18, fontFamily: INTER, fontWeight: 900, fontSize: 120, lineHeight: 1, color: '#fff', textShadow: '0 8px 0 rgba(0,0,0,0.35)'}}>{S.equipes[S.vainqueur].nom}</div>
						<div style={{marginTop: 24, fontFamily: INTER, fontWeight: 700, fontSize: 36, color: 'rgba(225,245,240,0.9)'}}>{`Dernier sur ${n} · décidé par la physique, sans trucage`}</div>
					</div>
				</AbsoluteFill>
			)}
			{graineVisible && <div style={{position: 'absolute', left: 0, right: 0, bottom: 70, textAlign: 'center', fontFamily: INTER, fontWeight: 600, fontSize: 26, color: 'rgba(220,240,236,0.42)'}}>{`Course calculée par la physique · tirage n° ${S.graine}`}</div>}
		</AbsoluteFill>
	);
};
