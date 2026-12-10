// L'histoire racontée sur un fond hypnotique (style fondhypnotique). L'écran est coupé en deux :
//  - en haut (1080 × 960), l'histoire : des images réelles (<Media>) ou des dessins, posés dans <Haut>, plan par plan ;
//  - en bas (1080 × 960), <FondHypnotique /> : l'animation physique calculée par outils/physique/fond.py (medias/fond.json),
//    différente à chaque graine : billes qui tombent et se rangent, vague de pendules, balles dans un anneau, et une
//    cinquantaine d'animations hypnotiques dessinées directement à l'image (hypno/ : orbites, vagues, 3D, tris, spirales…) ;
//  - <SousTitresHaut mots={minutage.mots} /> : les sous-titres mot par mot, en bas de la moitié haute (config.json :
//    "sousTitres": "aucun", car ceux du film tomberaient sur l'animation).
// Dans plans.tsx (les plans se superposent dans l'ordre : le fond d'abord, les sous-titres en dernier) :
//   import minutage from './minutage.json';
//   import {FondHypnotique, Haut, SousTitresHaut, Media} from '../formats';
//   export const PLANS = [
//     [0, D, () => <FondHypnotique />],
//     [0, 6.2, () => <Haut><Media src="medias/gare.jpg" /></Haut>],  …
//     [0, D, () => <SousTitresHaut mots={minutage.mots} titre="Le chien qui attendait le train" />],
//   ];
import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {INTER} from './base';
import {ToilePhysique, useDonnees, useOctets, teinte, halo, billeBrillante, billeHex, borne, compter, typo, IPS} from './physique';
import {dessinerMotif} from './hypno';

const MI = 960;   // la ligne qui coupe l'écran en deux

/** la moitié haute : tout ce qui est dedans est coupé à 960 px. `plein` : le contenu est dessiné en 1080 × 1920 (un plan
 *  de dessin animé) et on en montre la bande qui commence à `decalage` px (480 = le milieu). */
export const Haut: React.FC<{children: React.ReactNode; plein?: boolean; decalage?: number; fond?: string}> = ({children, plein, decalage = 480, fond = '#000'}) => (
	<div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: MI, overflow: 'hidden', background: fond}}>
		<div style={{position: 'absolute', left: 0, top: plein ? -decalage : 0, width: 1080, height: plein ? 1920 : MI}}>{children}</div>
	</div>
);

type Mot = {w: string; s: number; e: number};
/** les sous-titres mot par mot, en bas de la moitié haute (le mot dit passe en jaune), et le titre de l'histoire */
export const SousTitresHaut: React.FC<{mots: Mot[]; titre?: string; partie?: string; y?: number; parGroupe?: number}> = ({mots, titre, partie, y = 760, parGroupe = 4}) => {
	const t = useCurrentFrame() / IPS;
	const groupes = useMemo(() => {
		const G: Mot[][] = []; let g: Mot[] = [];
		const M: Mot[] = [];
		// la ponctuation seule (« : », « ? ») se colle au mot d'avant, comme dans les sous-titres du film
		mots.map((m) => ({...m, w: m.w.replace(/[«»]/g, '')})).filter((m) => m.w.trim()).forEach((m) => {
			const p = M[M.length - 1];
			if (p && /^[:;?!.,…]+$/.test(m.w)) { p.w = p.w + (/^[.,…]/.test(m.w) ? '' : '\u00a0') + m.w; p.e = m.e; } else M.push({...m});
		});
		M.forEach((m, i) => {
			g.push(m);
			if (/[.!?…,:;]$/.test(m.w) || g.length >= parGroupe || (M[i + 1] && M[i + 1].s - m.e > 0.35)) { G.push(g); g = []; }
		});
		if (g.length) G.push(g);
		return G;
	}, [mots, parGroupe]);
	const i = groupes.findIndex((gr, k) => t >= gr[0].s - 0.05 && t < (groupes[k + 1] ? Math.min(groupes[k + 1][0].s - 0.05, gr[gr.length - 1].e + 0.7) : gr[gr.length - 1].e + 0.7));
	const gr = i >= 0 ? groupes[i] : null;
	const k = gr ? borne((t - gr[0].s + 0.05) / 0.12) : 0;
	return (
		<AbsoluteFill style={{pointerEvents: 'none'}}>
			{titre && (
				<div style={{position: 'absolute', top: 185, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14}}>
					{partie && <div style={{padding: '8px 22px', borderRadius: 999, background: 'rgba(30,20,60,0.75)', fontFamily: INTER, fontWeight: 900, fontSize: 30, letterSpacing: 2, color: '#fff'}}>{partie}</div>}
					<div style={{width: 940, textAlign: 'center', fontFamily: INTER, fontWeight: 900, fontSize: 62, lineHeight: 1.1, color: '#fff', textShadow: '0 4px 18px rgba(0,0,0,0.55), 0 3px 0 rgba(0,0,0,0.35)', textWrap: 'balance'} as React.CSSProperties}>{typo(titre)}</div>
				</div>
			)}
			{gr && (
				<div style={{position: 'absolute', left: 0, right: 0, top: y, display: 'flex', justifyContent: 'center'}}>
					<div style={{maxWidth: 980, textAlign: 'center', lineHeight: 1.08, transform: `scale(${0.85 + 0.15 * k})`}}>
						{gr.map((m, j) => (
							<span key={j} style={{display: 'inline-block', margin: '0 12px', fontFamily: INTER, fontWeight: 900, fontSize: 76, color: t >= m.s - 0.03 ? '#FFD23F' : '#fff', WebkitTextStroke: '14px #0c0a14', paintOrder: 'stroke fill', textShadow: '0 6px 0 rgba(0,0,0,0.35)'} as React.CSSProperties}>{m.w.replace(/[.,:]$/, '')}</span>
						))}
					</div>
				</div>
			)}
			<div style={{position: 'absolute', left: 0, right: 0, top: MI - 3, height: 6, background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.55), rgba(255,255,255,0))'}} />
		</AbsoluteFill>
	);
};

/* ---------- les trois animations ---------- */
type Galton = {mode: 'galton'; palette: string[]; rb: number; rp: number; dx: number; dy: number; lignes: number; y0: number; ybac: number; sol: number; gauche: number; droite: number;
	nbCol: number; larg: number; ouvertures: number[]; billes: [number, number, number | null, number | null, number | null, number | null][]; index: [number, number, number][]};
type Pendules = {mode: 'pendules'; n: number; cycle: number; vue: 'dessus' | 'face'; palette: string[]; amplitude: number; depart: number; periodes: number[]; longueurs: number[]; teinte0: number};
type Anneaux = {mode: 'anneaux'; centre: [number, number]; R: number; nbEch: number; nbBalles: number; hz: number; teinte0: number; rebonds: [number, number, number, number][]; tourne: number};
/** une des animations hypnotiques de hypno/ (une cinquantaine), dessinée directement à l'image : rien à précalculer */
type MotifFond = {mode: 'motif'; motif: string};
type Fond = (Galton | Pendules | Anneaux | MotifFond) & {graine: number; binaire: boolean};

function cadre(c: CanvasRenderingContext2D) {
	const g = c.createLinearGradient(0, MI, 0, 1920);
	g.addColorStop(0, '#07070d'); g.addColorStop(1, '#0d0b18');
	c.fillStyle = g; c.fillRect(0, MI, 1080, 960);
}

function dessinGalton(c: CanvasRenderingContext2D, S: Galton, T: Float32Array, t: number) {
	cadre(c);
	const {rb, rp, dx, dy, y0, ybac, sol, gauche, droite, nbCol, larg} = S;
	// le bec, et une lueur douce derrière le tas
	const lu = c.createRadialGradient(540, sol, 40, 540, sol, 620); lu.addColorStop(0, 'rgba(90,80,200,0.28)'); lu.addColorStop(1, 'rgba(0,0,0,0)');
	c.fillStyle = lu; c.fillRect(0, MI, 1080, 960);
	c.fillStyle = '#2f2c4a'; c.beginPath(); c.moveTo(450, MI + 8); c.lineTo(630, MI + 8); c.lineTo(560, MI + 56); c.lineTo(520, MI + 56); c.closePath(); c.fill();
	// les clous
	c.fillStyle = 'rgba(210,215,255,0.75)';
	for (let j = 0; j < S.lignes; j++) {
		const dec = (j % 2) * 0.5;
		for (let k = -14; k <= 14; k++) {
			if (Math.abs(k + dec) > j / 2 + 0.01) continue;
			const x = 540 + (k + dec) * dx;
			c.beginPath(); c.arc(x, y0 + j * dy, rp, 0, Math.PI * 2); c.fill();
		}
	}
	// les bords penchés du triangle
	c.strokeStyle = 'rgba(190,195,240,0.3)'; c.lineWidth = 3;
	for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(540 + sg * 0.75 * dx, y0 - 10); c.lineTo(540 + sg * ((ybac - y0) / dy / 2 + 0.75) * dx, ybac); c.stroke(); }
	// les colonnes et le fond (qui s'ouvre)
	const ouvert = S.ouvertures.some((o) => t >= o && t < o + 0.6);
	c.strokeStyle = 'rgba(190,195,240,0.35)'; c.lineWidth = 3;
	for (let k = 0; k <= nbCol; k++) { const x = gauche + k * larg; c.beginPath(); c.moveTo(x, ybac); c.lineTo(x, sol + 4); c.stroke(); }
	c.strokeStyle = ouvert ? 'rgba(190,195,240,0.12)' : 'rgba(220,225,255,0.7)'; c.lineWidth = 5;
	c.beginPath(); c.moveTo(gauche - 4, sol + 6); c.lineTo(droite + 4, sol + 6); c.stroke();
	// les billes
	c.save(); c.beginPath(); c.rect(0, MI, 1080, 960 - 46); c.clip();
	const s60 = t * 60;
	S.billes.forEach(([ne, ci, pose, x, y, vide], i) => {
		if (ne > t) return;
		const col = S.palette[ci], sp = billeHex(col, 24);
		let X: number, Y: number;
		if (pose !== null && t >= pose) {
			X = x as number; Y = y as number;
			if (vide !== null && t >= vide) { const dt = t - (vide as number); Y += 0.5 * 1700 * dt * dt + 120 * dt; if (Y > 1920) return; }
		} else {
			const [e0, o, n] = S.index[i], q = s60 - e0;
			if (n === 0) return;
			const k0 = Math.max(0, Math.min(n - 1, Math.floor(q))), k1 = Math.min(n - 1, k0 + 1), u = borne(q - k0);
			X = T[(o + k0) * 2] + (T[(o + k1) * 2] - T[(o + k0) * 2]) * u; Y = T[(o + k0) * 2 + 1] + (T[(o + k1) * 2 + 1] - T[(o + k0) * 2 + 1]) * u;
		}
		c.drawImage(sp, X - rb, Y - rb, rb * 2, rb * 2);
	});
	c.restore();
}

function dessinPendules(c: CanvasRenderingContext2D, S: Pendules, t: number) {
	cadre(c);
	const tt = t + S.depart, n = S.n, Lmax = Math.max(...S.longueurs);
	const angle = (k: number, x: number) => S.amplitude * Math.cos((2 * Math.PI * x) / S.periodes[k]);
	c.globalCompositeOperation = 'lighter';
	if (S.vue === 'dessus') {
		// vue de dessus : une rangée de billes, chacune va et vient de gauche à droite ; ensemble, elles font des vagues
		const yA = MI + 110, yB = 1920 - 110, A = 400;
		for (let k = 0; k < n; k++) {
			const y = yA + ((yB - yA) * k) / (n - 1), h = S.teinte0 + (300 * k) / n;
			c.strokeStyle = 'rgba(255,255,255,0.06)'; c.lineWidth = 2; c.beginPath(); c.moveTo(540 - A, y); c.lineTo(540 + A, y); c.stroke();
			for (let q = 14; q >= 0; q--) {
				const x = 540 + (A * Math.sin(angle(k, tt - q / 60))) / Math.sin(S.amplitude);
				const r = 22 * (1 - q / 18);
				c.globalAlpha = q === 0 ? 1 : 0.18 * (1 - q / 15);
				c.drawImage(halo(h, 48, 0.25), x - r * 1.8, y - r * 1.8, r * 3.6, r * 3.6);
			}
			c.globalAlpha = 1;
			c.globalCompositeOperation = 'source-over';
			const x = 540 + (A * Math.sin(angle(k, tt))) / Math.sin(S.amplitude);
			c.drawImage(billeBrillante(h, 48, 58), x - 17, y - 17, 34, 34);
			c.globalCompositeOperation = 'lighter';
		}
	} else {
		// vue de face : les fils pendent d'une barre ; les longueurs diffèrent, donc les rythmes aussi
		const yP = MI + 60, echelle = 780 / Lmax;
		c.globalCompositeOperation = 'source-over';
		c.fillStyle = '#3a3656'; c.fillRect(90, yP - 10, 900, 12);
		for (let k = 0; k < n; k++) {
			const x0 = 120 + (840 * k) / (n - 1), L = S.longueurs[k] * echelle, a = angle(k, tt), h = S.teinte0 + (300 * k) / n;
			const x = x0 + L * Math.sin(a) * 0.9, y = yP + L * Math.cos(a);
			c.strokeStyle = 'rgba(220,225,255,0.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x0, yP); c.lineTo(x, y); c.stroke();
			c.globalCompositeOperation = 'lighter';
			for (let q = 12; q >= 1; q--) {
				const a2 = angle(k, tt - q / 60), x2 = x0 + L * Math.sin(a2) * 0.9, y2 = yP + L * Math.cos(a2);
				c.globalAlpha = 0.16 * (1 - q / 13); c.drawImage(halo(h, 48, 0.25), x2 - 30, y2 - 30, 60, 60);
			}
			c.globalAlpha = 0.7; c.drawImage(halo(h, 48, 0.2), x - 36, y - 36, 72, 72); c.globalAlpha = 1;
			c.globalCompositeOperation = 'source-over';
			c.drawImage(billeBrillante(h, 48, 58), x - 18, y - 18, 36, 36);
		}
	}
	c.globalCompositeOperation = 'source-over';
}

function dessinAnneaux(c: CanvasRenderingContext2D, S: Anneaux, T: Float32Array, temps: number[], t: number) {
	cadre(c);
	const [cx, cy] = S.centre, nb = S.nbBalles, kMax = S.nbEch - 1;
	const pos = (tt: number, i: number): [number, number, number] => {
		const x = borne(tt * S.hz, 0, kMax), k0 = Math.floor(x), k1 = Math.min(kMax, k0 + 1), u = x - k0, a = (k0 * nb + i) * 3, b = (k1 * nb + i) * 3;
		return [T[a] + (T[b] - T[a]) * u, T[a + 1] + (T[b + 1] - T[a + 1]) * u, T[a + 2]];
	};
	const lu = c.createRadialGradient(cx, cy, 20, cx, cy, S.R * 1.2); lu.addColorStop(0, 'rgba(50,50,130,0.35)'); lu.addColorStop(1, 'rgba(0,0,0,0)');
	c.fillStyle = lu; c.fillRect(0, MI, 1080, 960);
	c.globalCompositeOperation = 'lighter';
	const go = S.tourne * t;
	const g = (c as any).createConicGradient ? (c as any).createConicGradient(go, cx, cy) : null;
	if (g) for (let q = 0; q <= 12; q++) g.addColorStop(q / 12, teinte(S.teinte0 + q * 30, 100, 62, 1));
	for (const [w, al] of [[30, 0.07], [16, 0.16], [7, 0.5], [3, 0.95]] as [number, number][]) {
		c.globalAlpha = al; c.strokeStyle = g || teinte(S.teinte0); c.lineWidth = w; c.beginPath(); c.arc(cx, cy, S.R, 0, Math.PI * 2); c.stroke();
	}
	c.globalAlpha = 1;
	for (let i = 0; i < nb; i++) {
		const h = S.teinte0 + (360 * i) / nb + t * 10, r = pos(t, i)[2];
		c.lineCap = 'round'; c.lineJoin = 'round';
		for (let bnd = 0; bnd < 5; bnd++) {
			c.beginPath();
			for (let q = 0; q <= 8; q++) { const p = pos(t - (bnd * 8 + q) / 60, i); if (q === 0) c.moveTo(p[0], p[1]); else c.lineTo(p[0], p[1]); }
			const k = 1 - bnd / 5;
			c.strokeStyle = teinte(h, 100, 60, 0.14 * k); c.lineWidth = r * 2 * (0.5 + 0.5 * k); c.stroke();
			c.strokeStyle = teinte(h, 100, 66, 0.5 * k * k); c.lineWidth = Math.max(2, r * 0.8 * k); c.stroke();
		}
	}
	const iFin = compter(temps, t);
	for (let j = iFin - 1; j >= 0; j--) {
		const [tr, i, x, y] = S.rebonds[j], dt = t - tr; if (dt > 0.5) break;
		const e = Math.exp(-dt / 0.15), s = 24 + 50 * e;
		c.globalAlpha = 0.8 * e; c.drawImage(halo(S.teinte0 + (360 * i) / nb + tr * 10, 48, 0.16), x - s, y - s, s * 2, s * 2);
	}
	c.globalAlpha = 1;
	for (let i = 0; i < nb; i++) {
		const [x, y, r] = pos(t, i), h = S.teinte0 + (360 * i) / nb + t * 10;
		c.globalAlpha = 0.7; c.drawImage(halo(h, 48, 0.12), x - r * 2.5, y - r * 2.5, r * 5, r * 5); c.globalAlpha = 1;
		c.globalCompositeOperation = 'source-over'; c.drawImage(billeBrillante(Math.round(h % 360), 48, 58), x - r, y - r, r * 2, r * 2); c.globalCompositeOperation = 'lighter';
	}
	c.globalCompositeOperation = 'source-over';
}

/** la moitié basse : l'animation physique calculée par outils/physique/fond.py */
export const FondHypnotique: React.FC = () => {
	const S = useDonnees<Fond>('fond.json');
	const B = useOctets('fond.bin');
	const T = useMemo(() => (B ? new Float32Array(B) : null), [B]);
	const temps = useMemo(() => (S && S.mode === 'anneaux' ? S.rebonds.map((r) => r[0]) : []), [S]);
	if (!S || !T) return <AbsoluteFill style={{background: '#07070d'}} />;
	const dessin = (c: CanvasRenderingContext2D, t: number) => {
		if (S.mode === 'motif') dessinerMotif(c, S.motif, S.graine, t, MI);
		else if (S.mode === 'galton') dessinGalton(c, S, T as Float32Array, t);
		else if (S.mode === 'pendules') dessinPendules(c, S, t);
		else dessinAnneaux(c, S, T as Float32Array, temps, t);
	};
	return <AbsoluteFill style={{background: '#000'}}><ToilePhysique dessin={dessin} /></AbsoluteFill>;
};
