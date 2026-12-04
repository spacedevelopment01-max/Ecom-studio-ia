// Famille C : les vagues, les grilles et la 3D. Chaque motif est une fonction pure du temps : rien n'est gardé d'une
// image à l'autre (les seules mémoires sont des images pré-dessinées, toujours les mêmes pour une teinte donnée).
import {CX, CY, H, L, TAU, borne, doux, entier, entre, fract, halo, hasard, parmi, signe, teinte, type Motif} from './outils';

/* ---------- petites briques propres à la famille C ---------- */

/** une teinte arrondie (pour réutiliser les mêmes images pré-dessinées) */
const hq = (h: number) => (((Math.round(h / 3) * 3) % 360) + 360) % 360;

/** une pastille de lumière colorée (moins blanche que le halo : faite pour les nuées de points qui se superposent) */
const pastilles: Record<number, HTMLCanvasElement> = {};
function pastille(h: number): HTMLCanvasElement {
	const k = hq(h);
	if (pastilles[k]) return pastilles[k];
	const r = 32, cv = document.createElement('canvas');
	cv.width = cv.height = r * 2;
	const c = cv.getContext('2d')!, g = c.createRadialGradient(r, r, 0, r, r, r);
	g.addColorStop(0, teinte(k, 100, 86, 1)); g.addColorStop(0.22, teinte(k, 100, 68, 0.95)); g.addColorStop(0.45, teinte(k, 100, 58, 0.4)); g.addColorStop(1, teinte(k, 100, 50, 0));
	c.fillStyle = g; c.fillRect(0, 0, r * 2, r * 2);
	return (pastilles[k] = cv);
}
/** pose une pastille centrée en (x, y), de rayon s, d'opacité a (en mode 'lighter' de préférence) */
function point(c: CanvasRenderingContext2D, h: number, x: number, y: number, s: number, a = 1) {
	c.globalAlpha = a; c.drawImage(pastille(h), x - s, y - s, s * 2, s * 2);
}
/** pose un halo (cœur blanc) centré en (x, y), de rayon s */
function lueur(c: CanvasRenderingContext2D, h: number, x: number, y: number, s: number, a = 1) {
	c.globalAlpha = a; c.drawImage(halo(hq(h)), x - s, y - s, s * 2, s * 2);
}
/** un trait néon en trois passages (le chemin doit être tracé, le mode 'lighter' posé) */
function neon(c: CanvasRenderingContext2D, h: number, a: number, w: number, l = 60) {
	c.globalAlpha = 1;
	c.strokeStyle = teinte(h, 100, l, 0.07 * a); c.lineWidth = w * 5.5; c.stroke();
	c.strokeStyle = teinte(h, 100, l, 0.26 * a); c.lineWidth = w * 2.4; c.stroke();
	c.strokeStyle = teinte(h, 100, Math.min(90, l + 20), 0.95 * a); c.lineWidth = w; c.stroke();
}
/** une lueur douce de fond (dégradé radial) */
function voile(c: CanvasRenderingContext2D, x: number, y: number, r: number, h: number, a: number) {
	const g = c.createRadialGradient(x, y, 0, x, y, r);
	g.addColorStop(0, teinte(h, 90, 50, a)); g.addColorStop(0.5, teinte(h, 90, 40, a * 0.35)); g.addColorStop(1, teinte(h, 90, 30, 0));
	c.fillStyle = g; c.fillRect(0, 0, L, H);
}
/** tourne un point 3D autour des axes X, Y puis Z (cosinus et sinus déjà calculés) */
type Rot = {ca: number; sa: number; cb: number; sb: number; cc: number; sc: number};
const rot = (a: number, b: number, g: number): Rot => ({ca: Math.cos(a), sa: Math.sin(a), cb: Math.cos(b), sb: Math.sin(b), cc: Math.cos(g), sc: Math.sin(g)});
function tourner(x: number, y: number, z: number, R: Rot): [number, number, number] {
	let y1 = y * R.ca - z * R.sa, z1 = y * R.sa + z * R.ca;
	const x2 = x * R.cb + z1 * R.sb, z2 = -x * R.sb + z1 * R.cb;
	const x3 = x2 * R.cc - y1 * R.sc; y1 = x2 * R.sc + y1 * R.cc;
	return [x3, y1, z2];
}

/* ---------- 1. la vague de points ---------- */
/** Une mer de points en perspective, soulevée par la houle (vagues de Gerstner) : les crêtes s'allument, les creux s'éteignent. */
const vagueDePoints: Motif = {
	id: 'vague-de-points',
	nom: 'La vague de points',
	reglages: (r) => {
		const dir0 = entre(r, -0.5, 0.5), vagues = [];
		for (let i = 0; i < 4; i++) {
			const ang = dir0 + entre(r, -0.8, 0.8) + (i === 3 ? signe(r) * 1.2 : 0);
			const lam = entre(r, 1.6, 3.2) / (1 + i * 0.45), k = TAU / lam;
			const dx = Math.sin(ang), dz = -Math.cos(ang);
			vagues.push({kx: k * dx, kz: k * dz, dx, dz, w: Math.sqrt(9.8 * k) * entre(r, 0.32, 0.5), a: entre(r, 0.09, 0.14) / (1 + i * 0.55), ph: entre(r, 0, TAU), q: entre(r, 0.8, 1.6)});
		}
		return {vagues, h0: entre(r, 0, 360), plage: entre(r, 90, 200) * signe(r), camH: entre(r, 1.05, 1.4), y0: entre(r, -70, 10), lignes: r() < 0.55, cols: entier(r, 46, 56), derive: entre(r, 4, 10)};
	},
	dessiner: (c, t, p) => {
		const C = p.cols, R = 54, f = 760, zn = 0.85, zf = 12;
		let amax = 0; for (const v of p.vagues) amax += v.a;
		c.globalCompositeOperation = 'lighter';
		voile(c, CX, Math.max(0, p.y0 + 80), 760, p.h0 + p.plage, 0.22);
		const X = new Float32Array(C), Y = new Float32Array(C);
		for (let j = R - 1; j >= 0; j--) {
			const u = j / (R - 1), z0 = zn * Math.pow(zf / zn, Math.pow(u, 1.3));
			const brume = 1 - doux((z0 - zf * 0.45) / (zf * 0.55));
			for (let i = 0; i < C; i++) {
				const x0 = ((i / (C - 1) - 0.5) * 1320 * z0) / f;
				let x = x0, z = z0, y = 0;
				for (const v of p.vagues) {
					const th = v.kx * x0 + v.kz * z0 - v.w * t + v.ph, s = Math.sin(th), co = Math.cos(th);
					y += v.a * s; x += v.q * v.a * v.dx * co; z += v.q * v.a * v.dz * co;
				}
				const sx = CX + (x * f) / z, sy = p.y0 + ((p.camH - y) * f) / z;
				X[i] = sx; Y[i] = sy;
				if (sy < -20 || sy > H + 20 || sx < -20 || sx > L + 20) continue;
				const hn = 0.5 + (0.5 * y) / amax;
				point(c, p.h0 + p.plage * hn + t * p.derive, sx, sy, (2.2 + 9 / z) * (0.7 + 0.6 * hn), brume * (0.25 + 0.75 * hn * hn));
			}
			if (p.lignes) {
				c.beginPath();
				for (let i = 0; i < C; i++) if (i === 0) c.moveTo(X[i], Y[i]); else c.lineTo(X[i], Y[i]);
				c.globalAlpha = 1; c.strokeStyle = teinte(p.h0 + p.plage * 0.5 + t * p.derive, 100, 60, 0.22 * brume); c.lineWidth = 1.2; c.stroke();
			}
		}
		c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 2. les ondes croisées ---------- */
/** Deux ou trois sources qui se promènent et lancent des ondes : leurs cercles se croisent et dessinent des moirés vivants. */
const ondesCroisees: Motif = {
	id: 'ondes-croisees',
	nom: 'Les ondes croisées',
	reglages: (r) => {
		const n = entier(r, 2, 3), h0 = entre(r, 0, 360), sources = [];
		for (let i = 0; i < n; i++) sources.push({ax: entre(r, 180, 380), ay: entre(r, 120, 300), fx: entre(r, 0.07, 0.16) * signe(r), fy: entre(r, 0.06, 0.14) * signe(r), px: entre(r, 0, TAU), py: entre(r, 0, TAU)});
		const lam = entre(r, 105, 160);
		return {sources, k: TAU / lam, w: (TAU / lam) * entre(r, 60, 100), pas: entre(r, 15, 19), hexa: r() < 0.6, h0, h1: h0 + entre(r, 110, 200) * signe(r), anneaux: r() < 0.7, derive: entre(r, 5, 12)};
	},
	dessiner: (c, t, p) => {
		const S = p.sources.map((s: any) => [CX + s.ax * Math.sin(t * s.fx * TAU + s.px), CY + s.ay * Math.sin(t * s.fy * TAU + s.py)]);
		const n = S.length, pas = p.pas, dy = p.hexa ? pas * 0.866 : pas, ph = p.w * t;
		c.globalCompositeOperation = 'lighter';
		const hA = p.h0 + t * p.derive, hB = p.h1 + t * p.derive;
		for (let j = 0, y = 4; y < H + pas; j++, y += dy) {
			const dec = p.hexa && j % 2 ? pas / 2 : 0;
			for (let x = 4 + dec - pas / 2; x < L + pas; x += pas) {
				let s = 0;
				for (let q = 0; q < n; q++) { const ex = x - S[q][0], ey = y - S[q][1]; s += Math.cos(p.k * Math.sqrt(ex * ex + ey * ey) - ph); }
				s /= n;
				const I = s * s;
				if (I < 0.015) continue;
				point(c, s > 0 ? hA + 30 * I : hB - 30 * I, x, y, 1.6 + pas * 0.42 * I, 0.18 + 0.82 * I);
			}
		}
		// les cercles des crêtes et les sources
		if (p.anneaux) {
			c.globalAlpha = 1; c.lineWidth = 1.4;
			const lam = TAU / p.k, d0 = ((p.w * t) / p.k) % lam;
			S.forEach((s: number[], q: number) => {
				for (let d = d0; d < 900; d += lam) {
					if (d < 4) continue;
					c.strokeStyle = teinte(q % 2 ? hB : hA, 100, 70, 0.16 * (1 - d / 900));
					c.beginPath(); c.arc(s[0], s[1], d, 0, TAU); c.stroke();
				}
			});
		}
		S.forEach((s: number[], q: number) => lueur(c, q % 2 ? hB : hA, s[0], s[1], 46 + 6 * Math.sin(t * 3 + q), 0.9));
		c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 3. le rideau de lignes ---------- */
/** Un rideau de fils de lumière verticaux qui ondulent comme une étoffe : les plis se forment, glissent et s'éclairent. */
const rideauDeLignes: Motif = {
	id: 'rideau-de-lignes',
	nom: 'Le rideau de lumière',
	reglages: (r) => ({
		n: entier(r, 40, 64), h0: entre(r, 0, 360), plage: entre(r, 80, 220) * signe(r),
		af: entre(r, 40, 80), kf: entre(r, 0.006, 0.012), wf: entre(r, 0.35, 0.7) * signe(r), pente: entre(r, 0.002, 0.005) * signe(r),
		a1: entre(r, 14, 30), k1: entre(r, 0.006, 0.012), w1: entre(r, 0.6, 1.2), p1: entre(r, 0.08, 0.2),
		a2: entre(r, 6, 14), k2: entre(r, 0.014, 0.024), w2: entre(r, 0.9, 1.6), p2: entre(r, 0.1, 0.3),
		gouttes: entier(r, 1, 2), vg: entre(r, 0.08, 0.16), derive: entre(r, 6, 14),
	}),
	dessiner: (c, t, p) => {
		const n = p.n, marge = 60, ecart = (L + 2 * marge) / (n - 1);
		const xDe = (i: number, y: number) => {
			const xi = -marge + i * ecart;
			return xi + p.af * Math.sin(p.kf * xi + p.wf * t + p.pente * y) + p.a1 * Math.sin(p.k1 * y + p.w1 * t + i * p.p1) + p.a2 * Math.sin(p.k2 * y - p.w2 * t + i * p.p2);
		};
		c.globalCompositeOperation = 'lighter';
		voile(c, CX, CY, 620, p.h0 + p.plage / 2, 0.16);
		c.lineCap = 'round'; c.lineJoin = 'round';
		for (let i = 0; i < n; i++) {
			const xi = -marge + i * ecart, eclat = 0.5 + 0.5 * Math.cos(p.kf * xi + p.wf * t + p.pente * CY);
			const h = p.h0 + (p.plage * i) / n + t * p.derive;
			c.beginPath();
			for (let y = -20; y <= H + 20; y += 16) { const x = xDe(i, y); if (y === -20) c.moveTo(x, y); else c.lineTo(x, y); }
			neon(c, h, 0.3 + 0.7 * eclat * eclat, 1.5);
			for (let g = 0; g < p.gouttes; g++) {
				const y = fract(t * p.vg * (0.7 + 0.6 * hasard(i * 7 + g)) + hasard(i * 13 + g * 5)) * (H + 160) - 80;
				lueur(c, h, xDe(i, y), y, 16, 0.55 + 0.45 * eclat);
			}
		}
		c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 4. l'égaliseur ---------- */
/** Un égaliseur symétrique : des barres de lumière qui montent et descendent en musique, avec leurs pics qui retombent. */
const egaliseur: Motif = {
	id: 'egaliseur',
	nom: "L'égaliseur",
	reglages: (r) => {
		const ondes = [];
		for (let m = 0; m < 5; m++) ondes.push({f: entre(r, 0.6, 2.4) * (1 + m * 0.35), g: (m < 2 ? entre(r, 0.12, 0.4) : entre(r, 0.9, 2.3)) * signe(r), ph: entre(r, 0, TAU), a: m < 2 ? entre(r, 0.7, 1) : entre(r, 0.35, 0.6)});
		return {
			mode: r() < 0.5 ? 'miroir' : 'cercle', n: entier(r, 14, 22), nc: entier(r, 30, 44), ondes,
			h0: entre(r, 0, 360), plage: entre(r, 100, 220) * signe(r), couleur: r() < 0.5 ? 'hauteur' : 'colonne',
			battement: entre(r, 1.6, 2.2), rot: entre(r, 0.03, 0.08) * signe(r),
		};
	},
	dessiner: (c, t, p) => {
		let somme = 0; for (const o of p.ondes) somme += o.a;
		const niveau = (i: number, tt: number) => {
			let v = 0; for (const o of p.ondes) v += o.a * Math.sin(o.f * tt + i * o.g + o.ph);
			const coup = Math.pow(0.5 + 0.5 * Math.sin(tt * p.battement * Math.PI), 6) * 0.25;
			return borne(0.4 + (0.62 * v) / somme + coup * (1 - i / (p.mode === 'miroir' ? p.n : p.nc)), 0.05, 1);
		};
		const pic = (i: number) => { let m = 0; for (let k = 0; k < 28; k++) { const d = k * 0.05; m = Math.max(m, niveau(i, t - d) - 1.6 * d * d); } return m; };
		c.globalCompositeOperation = 'lighter';
		if (p.mode === 'miroir') {
			const n = p.n, larg = L / (2 * n), bw = larg * 0.62, seg = 15, gap = 5, max = 26;
			voile(c, CX, CY, 600, p.h0, 0.18);
			for (let i = 0; i < n; i++) {
				const v = niveau(i, t), nb = Math.max(1, Math.round(v * max)), pk = pic(i);
				for (const sg of [-1, 1]) {
					const x = CX + sg * (i + 0.5) * larg;
					const hc = p.h0 + (p.couleur === 'colonne' ? (p.plage * i) / n : p.plage * v * 0.6) + t * 6;
					c.globalAlpha = 0.18; c.drawImage(halo(hq(hc)), x - bw * 1.6, CY - nb * (seg + gap) - 40, bw * 3.2, nb * (seg + gap) * 2 + 80);
					c.globalAlpha = 1;
					for (let k = 0; k < nb; k++) {
						const h = p.couleur === 'colonne' ? hc : p.h0 + (p.plage * k) / max + t * 6;
						c.fillStyle = teinte(h, 100, 52 + (k / max) * 20, 0.95);
						const dy = 3 + k * (seg + gap);
						c.fillRect(x - bw / 2, CY - dy - seg, bw, seg);
						c.fillRect(x - bw / 2, CY + dy, bw, seg);
					}
					const yp = 3 + Math.round(pk * max) * (seg + gap) + 6;
					c.fillStyle = teinte(hc, 60, 92, 0.95);
					c.fillRect(x - bw / 2, CY - yp - 5, bw, 5); c.fillRect(x - bw / 2, CY + yp, bw, 5);
					lueur(c, hc, x, CY - yp, bw * 0.9, 0.5); lueur(c, hc, x, CY + yp, bw * 0.9, 0.5);
				}
			}
		} else {
			const nc = p.nc, K = nc * 2, R0 = 150 + 18 * Math.pow(0.5 + 0.5 * Math.sin(t * p.battement * Math.PI), 6), lmax = 270, a0 = t * p.rot * TAU;
			voile(c, CX, CY, 520, p.h0, 0.25);
			c.lineCap = 'round';
			for (let k = 0; k < K; k++) {
				const i = k <= nc ? k : K - k, v = niveau(i, t), pk = pic(i), a = a0 + (k / K) * TAU - Math.PI / 2;
				const ca = Math.cos(a), sa = Math.sin(a), h = p.h0 + (p.couleur === 'colonne' ? (p.plage * i) / nc : p.plage * v * 0.6) + t * 6;
				const l = 10 + v * lmax;
				c.beginPath(); c.moveTo(CX + ca * R0, CY + sa * R0); c.lineTo(CX + ca * (R0 + l), CY + sa * (R0 + l));
				neon(c, h, 0.9, (TAU * R0) / K * 0.42);
				const rp = R0 + 10 + pk * lmax + 12;
				lueur(c, h, CX + ca * rp, CY + sa * rp, 14, 0.9);
			}
			for (let q = 1; q <= 4; q++) { const rq = (R0 - 10) * fract(q / 4 - t * 0.35); c.beginPath(); c.arc(CX, CY, rq, 0, TAU); neon(c, p.h0 + q * 25 + t * 6, 0.5 * Math.sin(Math.PI * rq / (R0 - 10)), 1.6); }
			c.beginPath(); c.arc(CX, CY, R0 - 6, 0, TAU); neon(c, p.h0 + t * 6, 0.8, 2.2);
			lueur(c, p.h0 + t * 6, CX, CY, 60 + 20 * Math.pow(0.5 + 0.5 * Math.sin(t * p.battement * Math.PI), 6), 0.5);
		}
		c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 5. le damier ondulant ---------- */
/** Un damier qui ondule comme sous l'eau (ou qui tourbillonne vers le centre), ses cases changeant de couleur sans fin. */
const damierOndulant: Motif = {
	id: 'damier-ondulant',
	nom: 'Le damier ondulant',
	reglages: (r) => ({
		mode: r() < 0.5 ? 'plan' : 'polaire', cols: entier(r, 13, 18), h0: entre(r, 0, 360), pasH: entre(r, 4, 9) * signe(r), cycle: entre(r, 8, 16) * signe(r), ecartH: entre(r, 40, 90), duo: entre(r, 140, 200),
		a: entre(r, 18, 32), k1: entre(r, 0.006, 0.011), w1: entre(r, 0.5, 0.9), b: entre(r, 10, 20), k2: entre(r, 0.004, 0.008), w2: entre(r, 0.3, 0.6),
		tour: entre(r, 0.6, 1.4) * signe(r), wt: entre(r, 0.12, 0.25),
		secteurs: 2 * entier(r, 8, 14), vit: entre(r, 0.25, 0.5), torsion: entre(r, 0.25, 0.7) * signe(r), rot: entre(r, 0.04, 0.1) * signe(r),
	}),
	dessiner: (c, t, p) => {
		c.globalCompositeOperation = 'lighter';
		if (p.mode === 'plan') {
			const nx = p.cols, cell = L / (nx - 2), ny = Math.ceil(H / cell) + 3, ox = -cell, oy = CY - (ny * cell) / 2;
			const ang = p.tour * Math.sin(t * p.wt * TAU) * 0.35, sig2 = 380 * 380;
			const VX = new Float32Array((nx + 1) * (ny + 1)), VY = new Float32Array((nx + 1) * (ny + 1));
			for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
				const x = ox + i * cell, y = oy + j * cell;
				let X = x + p.a * Math.sin(y * p.k1 + t * p.w1) + p.b * Math.sin((x + y) * p.k2 - t * p.w2);
				let Y = y + p.a * Math.sin(x * p.k1 + t * p.w1 * 0.8 + 1) + p.b * Math.cos((x - y) * p.k2 - t * p.w2);
				const dx = X - CX, dy = Y - CY, th = ang * Math.exp(-(dx * dx + dy * dy) / sig2), ct = Math.cos(th), st = Math.sin(th);
				X = CX + dx * ct - dy * st; Y = CY + dx * st + dy * ct;
				VX[j * (nx + 1) + i] = X; VY[j * (nx + 1) + i] = Y;
			}
			const aire0 = cell * cell;
			for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
				const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1;
				const aire = 0.5 * Math.abs((VX[e] - VX[a]) * (VY[d] - VY[b]) - (VX[d] - VX[b]) * (VY[e] - VY[a]));
				const relief = borne(0.5 + (aire / aire0 - 1) * 2.2), plein = (i + j) % 2 === 0;
				const h = p.h0 + p.ecartH * Math.sin(i * 0.22 + j * 0.17 + t * 0.25) + (i + j) * p.pasH * 0.3 + t * p.cycle;
				c.beginPath(); c.moveTo(VX[a], VY[a]); c.lineTo(VX[b], VY[b]); c.lineTo(VX[e], VY[e]); c.lineTo(VX[d], VY[d]); c.closePath();
				c.fillStyle = plein ? teinte(h, 92, 22 + 40 * relief, 0.95) : teinte(h + p.duo, 45, 4 + 8 * relief, 0.92);
				c.fill();
				c.strokeStyle = teinte(h, 100, 70, 0.2 + 0.5 * relief); c.lineWidth = 1.3; c.stroke();
			}
		} else {
			const ns = p.secteurs, s = 0.2, R0 = 6, u = t * p.vit, n0 = Math.floor(-u) - 1, n1 = Math.ceil(Math.log(900 / R0) / s - u) + 1;
			const rayon = (n: number) => R0 * Math.exp((n + u) * s);
			const angle = (n: number, i: number, rr: number) => (i / ns) * TAU + p.torsion * Math.log(rr) + t * p.rot * TAU + 0.18 * Math.sin(Math.log(rr) * 2.2 - t * 1.3);
			for (let n = n0; n <= n1; n++) {
				const ra = rayon(n), rb = rayon(n + 1);
				if (rb < 2) continue;
				const lum = borne(ra / 120);
				for (let i = 0; i < ns; i++) {
					const plein = ((n + i) % 2 + 2) % 2 === 0, h = p.h0 + n * p.pasH + t * p.cycle;
					c.beginPath();
					for (let q = 0; q <= 3; q++) { const a = angle(n, i + q / 3, ra); c.lineTo(CX + ra * Math.cos(a), CY + ra * Math.sin(a)); }
					for (let q = 3; q >= 0; q--) { const a = angle(n + 1, i + q / 3, rb); c.lineTo(CX + rb * Math.cos(a), CY + rb * Math.sin(a)); }
					c.closePath();
					c.fillStyle = plein ? teinte(h, 92, 26 + 34 * lum, 0.95) : teinte(h + p.duo, 45, 4 + 7 * lum, 0.92);
					c.fill();
				}
			}
			lueur(c, p.h0 + t * p.cycle, CX, CY, 70, 0.7);
		}
		c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 6. les cercles qui respirent ---------- */
/** Une trame de cercles qui gonflent et se dégonflent en vague : en se chevauchant, leurs couleurs s'additionnent. */
const cerclesQuiRespirent: Motif = {
	id: 'cercles-qui-respirent',
	nom: 'Les cercles qui respirent',
	reglages: (r) => ({
		pas: entre(r, 105, 145), hexa: r() < 0.6, vague: parmi(r, ['diagonale', 'centre', 'spirale']), k: entre(r, 0.006, 0.012), w: entre(r, 1.1, 1.8) * signe(r),
		h0: entre(r, 0, 360), plage: entre(r, 90, 200) * signe(r), derive: entre(r, 6, 14), bras: entier(r, 2, 4), dir: entre(r, 0, TAU), double: r() < 0.6,
	}),
	dessiner: (c, t, p) => {
		const pas = p.pas, dy = p.hexa ? pas * 0.866 : pas, cd = Math.cos(p.dir), sd = Math.sin(p.dir);
		c.globalCompositeOperation = 'lighter';
		voile(c, CX, CY, 640, p.h0, 0.14);
		c.lineWidth = 2;
		for (let j = -1, y = CY - Math.ceil(CY / dy + 1) * dy; y < H + pas; j++, y += dy) {
			const dec = p.hexa && ((j % 2) + 2) % 2 ? pas / 2 : 0;
			for (let x = CX - Math.ceil(CX / pas + 1) * pas + dec; x < L + pas; x += pas) {
				const ex = x - CX, ey = y - CY, d = Math.sqrt(ex * ex + ey * ey);
				const phase = p.vague === 'diagonale' ? (ex * cd + ey * sd) * p.k : p.vague === 'centre' ? d * p.k : d * p.k * 0.7 + p.bras * Math.atan2(ey, ex);
				const s = 0.5 + 0.5 * Math.sin(t * p.w - phase), rr = pas * (0.12 + 0.68 * s);
				const h = p.h0 + p.plage * (0.5 + 0.5 * Math.sin(phase * 0.5)) + t * p.derive;
				c.beginPath(); c.arc(x, y, rr, 0, TAU);
				c.globalAlpha = 1; c.fillStyle = teinte(h, 100, 55, 0.06 + 0.06 * s); c.fill();
				neon(c, h, 0.45 + 0.55 * s, 1.8);
				if (p.double) { c.beginPath(); c.arc(x, y, rr * 0.55, 0, TAU); neon(c, h + 40, 0.35 + 0.4 * (1 - s), 1.2); }
				point(c, h, x, y, 6 + 6 * (1 - s), 0.8);
			}
		}
		c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 7. les fils ondulants ---------- */
/** Des rubans de fils de soie lumineux qui ondulent, se tordent sur eux-mêmes et se croisent. */
const filsOndulants: Motif = {
	id: 'fils-ondulants',
	nom: 'Les fils de soie',
	reglages: (r) => {
		const nb = entier(r, 3, 4), rubans = [], h0 = entre(r, 0, 360), ecart = entre(r, 150, 210);
		for (let b = 0; b < nb; b++) rubans.push({
			y: CY + (b - (nb - 1) / 2) * ecart * (4 / (nb + 1)), a1: entre(r, 60, 120), k1: entre(r, 0.003, 0.006), w1: entre(r, 0.35, 0.7) * signe(r), p1: entre(r, 0, TAU),
			a2: entre(r, 20, 50), k2: entre(r, 0.007, 0.013), w2: entre(r, 0.5, 1.0) * signe(r), p2: entre(r, 0, TAU),
			W: entre(r, 110, 200), k3: entre(r, 0.003, 0.007), w3: entre(r, 0.3, 0.7) * signe(r), p3: entre(r, 0, TAU),
			h: h0 + b * entre(r, 50, 110), plage: entre(r, 60, 140) * signe(r), M: entier(r, 20, 30),
		});
		return {rubans, derive: entre(r, 5, 12)};
	},
	dessiner: (c, t, p) => {
		c.globalCompositeOperation = 'lighter';
		c.lineCap = 'round'; c.lineJoin = 'round';
		voile(c, CX, CY, 640, p.rubans[0].h, 0.14);
		for (const rb of p.rubans) {
			const g = c.createLinearGradient(0, 0, L, 0), h = rb.h + t * p.derive;
			const fond = c.createLinearGradient(0, 0, L, 0);
			for (let q = 0; q <= 4; q++) {
				g.addColorStop(q / 4, teinte(h + (rb.plage * q) / 4, 100, 64, 1));
				fond.addColorStop(q / 4, teinte(h + (rb.plage * q) / 4, 100, 55, 0.07));
			}
			for (let k = 0; k < rb.M; k++) {
				const f = k / (rb.M - 1) - 0.5;
				c.beginPath();
				for (let x = -30; x <= L + 30; x += 18) {
					const yc = rb.y + rb.a1 * Math.sin(x * rb.k1 + t * rb.w1 + rb.p1) + rb.a2 * Math.sin(x * rb.k2 + t * rb.w2 + rb.p2);
					const larg = rb.W * (0.15 + Math.sin(x * rb.k3 + t * rb.w3 + rb.p3));
					const y = yc + larg * f + 5 * Math.sin(x * 0.02 + t * 1.3 + k * 0.7);
					if (x === -30) c.moveTo(x, y); else c.lineTo(x, y);
				}
				const bord = 1 - Math.abs(f) * 1.2;
				c.globalAlpha = 1; c.strokeStyle = fond; c.lineWidth = 7; c.stroke();
				c.globalAlpha = 0.35 + 0.6 * bord; c.strokeStyle = g; c.lineWidth = 1.7; c.stroke();
			}
		}
		c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 8. les collines synthwave ---------- */
const AMBIANCES = [
	{grille: 315, soleil: ['#ffe45e', '#ff3d8b'], ciel: 275},
	{grille: 185, soleil: ['#ffd23f', '#ff4d6d'], ciel: 255},
	{grille: 275, soleil: ['#fff07a', '#ff7b3d'], ciel: 300},
	{grille: 150, soleil: ['#f9ff8a', '#18c6ff'], ciel: 220},
	{grille: 25, soleil: ['#ffe9a8', '#ff2fa0'], ciel: 330},
];
/** Un paysage rétro : des montagnes en fil de néon défilent vers nous sous un grand soleil rayé, dans un ciel étoilé. */
const collinesSynthwave: Motif = {
	id: 'collines-synthwave',
	nom: 'Les collines rétro',
	reglages: (r) => ({...parmi(r, AMBIANCES), horizon: entre(r, 360, 430), rs: entre(r, 160, 220), v: entre(r, 1.6, 3.0), route: entre(r, 1.0, 2.2), haut: entre(r, 0.8, 1.3), sx: entre(r, 0.25, 0.5), ph: entre(r, 0, 100), balance: entre(r, 0.4, 1.2)}),
	dessiner: (c, t, p) => {
		const yh = p.horizon, f = 620, camH = 1.0, dz = 0.8, NR = 40, camX = p.balance * Math.sin(t * 0.11 + p.ph);
		// le ciel et les étoiles
		const ciel = c.createLinearGradient(0, 0, 0, yh);
		ciel.addColorStop(0, '#05040c'); ciel.addColorStop(1, teinte(p.ciel, 70, 22, 1));
		c.fillStyle = ciel; c.fillRect(0, 0, L, yh + 2);
		c.globalCompositeOperation = 'lighter';
		for (let k = 0; k < 90; k++) {
			const x = hasard(k * 3.1) * L, y = hasard(k * 7.7) * (yh - 30), sc = 0.5 + 0.5 * Math.sin(t * (1 + hasard(k) * 2) + k);
			point(c, 200 + hasard(k * 2) * 80, x, y, 1.5 + 2.5 * sc * hasard(k * 5), 0.25 + 0.6 * sc);
		}
		// le soleil rayé
		const sy = yh - p.rs * 0.35;
		c.globalCompositeOperation = 'source-over';
		voile(c, CX, sy, p.rs * 2.4, p.grille, 0.35);
		const gs = c.createLinearGradient(0, sy - p.rs, 0, sy + p.rs);
		gs.addColorStop(0, p.soleil[0]); gs.addColorStop(1, p.soleil[1]);
		c.save(); c.beginPath(); c.arc(CX, sy, p.rs, 0, TAU); c.clip();
		c.fillStyle = gs; c.fillRect(CX - p.rs, sy - p.rs, p.rs * 2, p.rs * 2);
		c.fillStyle = teinte(p.ciel, 70, 16, 1);
		for (let k = 0; k < 9; k++) {
			const u = fract(k / 9 + t * 0.06), y = sy - p.rs * 0.15 + u * p.rs * 1.2, e = 2 + u * 14;
			c.fillRect(CX - p.rs, y, p.rs * 2, e);
		}
		c.restore();
		// le terrain, du plus loin au plus près (chaque rangée cache ce qui est derrière elle)
		const u = (t * p.v) / dz, base = Math.floor(u), fr = u - base;
		const xs: number[] = []; for (let x = -26; x <= 26; x += 0.8) xs.push(x);
		const relief = (x: number, zw: number) => {
			const m = doux((Math.abs(x) - p.route) / 3.5);
			return m * p.haut * (1.3 + 0.8 * Math.sin(zw * 0.31 + x * 0.42) + 0.55 * Math.sin(zw * 0.83 - x * 0.71 + 1) + 0.3 * Math.sin(zw * 1.7 + x * 1.3)) + 0.04 * Math.sin(x * 2 + zw);
		};
		let prev: number[] | null = null;
		const sol = teinte(p.ciel, 60, 6, 1);
		for (let j = NR; j >= 0; j--) {
			const z = 0.4 + (j - fr) * dz, zw = (j + base) * dz;
			if (z <= 0.15) continue;
			const pts: number[] = [];
			for (const x of xs) { const h = relief(x, zw); pts.push(CX + ((x - camX) * f) / z, yh + ((camH - h) * f) / z); }
			const brume = 1 - doux((z - NR * dz * 0.55) / (NR * dz * 0.45));
			c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
			c.beginPath(); c.moveTo(pts[0], H + 10);
			for (let q = 0; q < pts.length; q += 2) c.lineTo(pts[q], pts[q + 1]);
			c.lineTo(pts[pts.length - 2], H + 10); c.closePath(); c.fillStyle = sol; c.fill();
			c.beginPath();
			for (let q = 0; q < pts.length; q += 2) if (q === 0) c.moveTo(pts[q], pts[q + 1]); else c.lineTo(pts[q], pts[q + 1]);
			if (prev) for (let q = 0; q < pts.length; q += 2) { c.moveTo(prev[q], prev[q + 1]); c.lineTo(pts[q], pts[q + 1]); }
			c.globalCompositeOperation = 'lighter';
			neon(c, p.grille, 0.25 + 0.75 * brume, Math.min(3, 0.9 + 1.4 / z));
			prev = pts;
		}
		// la ligne d'horizon
		c.globalCompositeOperation = 'lighter';
		const gl = c.createLinearGradient(0, 0, L, 0);
		gl.addColorStop(0, teinte(p.grille, 100, 60, 0)); gl.addColorStop(0.5, teinte(p.grille, 100, 75, 0.7)); gl.addColorStop(1, teinte(p.grille, 100, 60, 0));
		c.globalAlpha = 1; c.fillStyle = gl; c.fillRect(0, yh + f * camH / (0.4 + NR * dz) - 3, L, 4);
		c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 9. le tore filaire ---------- */
const NOEUDS = [[2, 3], [3, 2], [2, 5], [3, 4], [3, 5], [2, 7]];
/** Un tore (ou un nœud) en fil de lumière qui tourne dans l'espace ; ses anneaux glissent autour de lui sans fin. */
const toreFilaire: Motif = {
	id: 'tore-filaire',
	nom: 'Le tore de lumière',
	reglages: (r) => ({
		mode: r() < 0.5 ? 'tore' : 'noeud', noeud: parmi(r, NOEUDS), wa: entre(r, 0.08, 0.16) * signe(r), wb: entre(r, 0.1, 0.2) * signe(r), wc: entre(r, 0.03, 0.08) * signe(r),
		flux: entre(r, 0.4, 0.9) * signe(r), h0: entre(r, 0, 360), plage: entre(r, 120, 300) * signe(r), petit: entre(r, 0.32, 0.46), nu: entier(r, 32, 44), nv: entier(r, 14, 20),
	}),
	dessiner: (c, t, p) => {
		const R = rot(0.9 + t * p.wa, t * p.wb, t * p.wc), dist = 3.4, f = 1000, B = 5, G = 6;
		// la forme : une grille (i autour du grand cercle, j autour du tube)
		let nu: number, nv: number, pos: (i: number, j: number) => [number, number, number];
		if (p.mode === 'tore') {
			nu = p.nu; nv = p.nv;
			const rr = p.petit * (1 + 0.12 * Math.sin(t * 0.7));
			pos = (i, j) => {
				const u = ((i + t * p.flux) / nu) * TAU, v = (j / nv) * TAU + t * 0.25;
				return [(1 + rr * Math.cos(v)) * Math.cos(u), rr * Math.sin(v), (1 + rr * Math.cos(v)) * Math.sin(u)];
			};
		} else {
			const [P, Q] = p.noeud; nu = 220; nv = 8;
			const courbe = (s: number): [number, number, number] => { const rr = 0.62 + 0.3 * Math.cos(Q * s); return [rr * Math.cos(P * s), 0.3 * Math.sin(Q * s), rr * Math.sin(P * s)]; };
			const tube = 0.1 + 0.02 * Math.sin(t * 0.8);
			pos = (i, j) => {
				const s = ((i + t * p.flux * 3) / nu) * TAU, e = 0.001, a = courbe(s), b = courbe(s + e), d = courbe(s - e);
				const T = [b[0] - d[0], b[1] - d[1], b[2] - d[2]], A = [b[0] + d[0] - 2 * a[0], b[1] + d[1] - 2 * a[1], b[2] + d[2] - 2 * a[2]];
				let Bn = [T[1] * A[2] - T[2] * A[1], T[2] * A[0] - T[0] * A[2], T[0] * A[1] - T[1] * A[0]];
				const lb = Math.hypot(Bn[0], Bn[1], Bn[2]) || 1; Bn = Bn.map((x) => x / lb);
				const lt = Math.hypot(T[0], T[1], T[2]) || 1, Tn = T.map((x) => x / lt);
				const N = [Bn[1] * Tn[2] - Bn[2] * Tn[1], Bn[2] * Tn[0] - Bn[0] * Tn[2], Bn[0] * Tn[1] - Bn[1] * Tn[0]];
				const v = (j / nv) * TAU + t * 0.6, cv = Math.cos(v) * tube, sv = Math.sin(v) * tube;
				return [(a[0] + N[0] * cv + Bn[0] * sv) * 1.35, (a[1] + N[1] * cv + Bn[1] * sv) * 1.35, (a[2] + N[2] * cv + Bn[2] * sv) * 1.35];
			};
		}
		const PX = new Float32Array(nu * nv), PY = new Float32Array(nu * nv), PZ = new Float32Array(nu * nv);
		for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
			const [x, y, z] = pos(i, j), [X, Y, Z] = tourner(x, y, z, R), k = i * nv + j, s = f / (Z + dist);
			PX[k] = CX + X * s; PY[k] = CY + Y * s; PZ[k] = Z;
		}
		// les segments rangés par profondeur et par couleur : quelques chemins seulement
		const chemins: Path2D[] = []; for (let q = 0; q < B * G; q++) chemins.push(new Path2D());
		const seg = (a: number, b: number, g: number) => {
			const zb = borne(((PZ[a] + PZ[b]) / 2 + 1.5) / 3, 0, 0.999), ch = chemins[Math.floor(zb * B) * G + g];
			ch.moveTo(PX[a], PY[a]); ch.lineTo(PX[b], PY[b]);
		};
		const pasAnneau = p.mode === 'tore' ? 1 : 4;
		for (let i = 0; i < nu; i++) {
			const g = Math.floor((i / nu) * G);
			for (let j = 0; j < nv; j++) {
				const a = i * nv + j;
				seg(a, ((i + 1) % nu) * nv + j, g);
				if (i % pasAnneau === 0) seg(a, i * nv + ((j + 1) % nv), g);
			}
		}
		c.globalCompositeOperation = 'lighter';
		voile(c, CX, CY, 560, p.h0, 0.2);
		c.lineCap = 'round';
		for (let b = 0; b < B; b++) {
			const proche = 1 - b / (B - 1), a = 0.2 + 0.8 * proche;
			for (let g = 0; g < G; g++) {
				const h = p.h0 + (p.plage * g) / G + t * 8, ch = chemins[b * G + g];
				c.globalAlpha = 1;
				c.strokeStyle = teinte(h, 100, 58, 0.09 * a); c.lineWidth = 9; c.stroke(ch);
				c.strokeStyle = teinte(h, 100, 62, 0.25 * a); c.lineWidth = 3.5; c.stroke(ch);
				c.strokeStyle = teinte(h, 100, 78, a); c.lineWidth = 1.2 + 1.3 * proche; c.stroke(ch);
			}
		}
		c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 10. la sphère de points ---------- */
/** Une sphère de points lumineux qui tourne et respire ; des vagues la parcourent, parfois entourée d'un anneau. */
const sphereDePoints: Motif = {
	id: 'sphere-de-points',
	nom: 'La sphère de points',
	reglages: (r) => ({
		n: entier(r, 1000, 1500), h0: entre(r, 0, 360), plage: entre(r, 80, 200) * signe(r), couleur: r() < 0.5 ? 'latitude' : 'vague',
		wy: entre(r, 0.06, 0.12) * signe(r), incl: entre(r, -0.5, 0.5), amp: entre(r, 0.05, 0.1), freq: entier(r, 2, 5), ww: entre(r, 1.0, 1.8),
		axe: [entre(r, -1, 1), entre(r, -1, 1), entre(r, -1, 1)], souffle: entre(r, 5, 9), anneau: r() < 0.55, incAnneau: entre(r, 0.25, 0.5) * signe(r),
	}),
	dessiner: (c, t, p) => {
		const N = p.n, ga = Math.PI * (3 - Math.sqrt(5)), dist = 3.4, f = 3.4 * 330, rs = 1 + 0.07 * Math.sin((t * TAU) / p.souffle);
		const la = Math.hypot(p.axe[0], p.axe[1], p.axe[2]) || 1, ax = p.axe[0] / la, ay = p.axe[1] / la, az = p.axe[2] / la;
		const R = rot(p.incl + 0.2 * Math.sin(t * 0.13), t * p.wy * TAU, 0.15 * Math.sin(t * 0.09));
		c.globalCompositeOperation = 'lighter';
		voile(c, CX, CY, 480, p.h0 + p.plage / 2, 0.16);
		for (let k = 0; k < N; k++) {
			const y = 1 - (2 * (k + 0.5)) / N, rad = Math.sqrt(1 - y * y), ph = k * ga, x = rad * Math.cos(ph), z = rad * Math.sin(ph);
			const onde = Math.sin(p.freq * Math.PI * (x * ax + y * ay + z * az) - t * p.ww), d = rs * (1 + p.amp * onde);
			const [X, Y, Z] = tourner(x * d, y * d, z * d, R), s = f / (Z + dist), proche = borne((1.15 - Z) / 2.3);
			const h = p.h0 + (p.couleur === 'latitude' ? p.plage * (0.5 + 0.5 * y) : p.plage * (0.5 + 0.5 * onde)) + t * 6;
			const cr = Math.max(0, onde - 0.6) * 2.5;
			point(c, h, CX + X * s, CY + Y * s, 3 + 7 * proche + 4 * cr, 0.2 + 0.8 * proche);
		}
		if (p.anneau) {
			const Ra = rot(p.incl + p.incAnneau + 1.25, 0, 0.3), M = 520;
			for (let k = 0; k < M; k++) {
				const bande = k % 3, a = (k / M) * TAU * 3 + t * (0.3 - bande * 0.06), rr = 1.38 + bande * 0.07, [X, Y, Z] = tourner(rr * Math.cos(a), 0, rr * Math.sin(a), Ra);
				const s = f / (Z + dist), proche = borne((1.5 - Z) / 3);
				point(c, p.h0 + p.plage + 40 + bande * 20 + t * 6, CX + X * s, CY + Y * s, 2.5 + 4 * proche, 0.25 + 0.75 * proche);
			}
		}
		c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 11. le cube de points ---------- */
/** Un cube (ou un hypercube à quatre dimensions) fait de points et d'arêtes de lumière, qui tourne et se retourne. */
const cubeDePoints: Motif = {
	id: 'cube-de-points',
	nom: 'Le cube de lumière',
	reglages: (r) => ({
		mode: parmi(r, ['hypercube', 'reseau', 'emboites']), h0: entre(r, 0, 360), plage: entre(r, 100, 240) * signe(r),
		w1: entre(r, 0.12, 0.22) * signe(r), w2: entre(r, 0.08, 0.16) * signe(r), w3: entre(r, 0.05, 0.12) * signe(r), w4: entre(r, 0.1, 0.2) * signe(r),
		n: entier(r, 7, 8), k: entre(r, 2.5, 4.5), ww: entre(r, 1.2, 2.0), nb: entier(r, 3, 5),
	}),
	dessiner: (c, t, p) => {
		const dist = 4, f = 4 * 200;
		c.globalCompositeOperation = 'lighter';
		voile(c, CX, CY, 560, p.h0, 0.22);
		c.lineCap = 'round';
		const proj = (x: number, y: number, z: number, R: Rot): [number, number, number] => { const [X, Y, Z] = tourner(x, y, z, R); const s = f / (Z + dist); return [CX + X * s, CY + Y * s, Z]; };
		const arete = (a: number[], b: number[], h: number, lg = 1.4) => {
			const pr = borne(1 - ((a[2] + b[2]) / 2 + 1.6) / 3.2);
			c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); neon(c, h, 0.2 + 0.8 * pr, lg * (0.6 + 0.7 * pr));
		};
		if (p.mode === 'hypercube') {
			const V: number[][] = [];
			const a1 = t * p.w1, a2 = t * p.w2, c1 = Math.cos(a1), s1 = Math.sin(a1), c2 = Math.cos(a2), s2 = Math.sin(a2), R = rot(0.5 + t * p.w3, t * p.w4, 0.2);
			for (let q = 0; q < 16; q++) {
				let x = q & 1 ? 1 : -1, y = q & 2 ? 1 : -1, z = q & 4 ? 1 : -1, w = q & 8 ? 1 : -1;
				[x, w] = [x * c1 - w * s1, x * s1 + w * c1];
				[y, z] = [y * c2 - z * s2, y * s2 + z * c2];
				const k = 2.05 / (2.6 - w * 0.7);
				V.push(proj(x * k, y * k, z * k, R));
			}
			for (let a = 0; a < 16; a++) for (let b = 0; b < 4; b++) {
				const e = a ^ (1 << b);
				if (e < a) continue;
				const h = p.h0 + (p.plage * b) / 4 + t * 8;
				arete(V[a], V[e], h, 2.2);
				for (let m = 0; m < 3; m++) {
					const u = fract(t * 0.25 + m / 3 + hasard(a * 4 + b) * 0.33);
					const x = V[a][0] + (V[e][0] - V[a][0]) * u, y = V[a][1] + (V[e][1] - V[a][1]) * u, pr = borne(1 - ((V[a][2] + V[e][2]) / 2 + 1.6) / 3.2);
					point(c, h + 30, x, y, 5 + 5 * pr, 0.4 + 0.6 * pr);
				}
			}
			V.forEach((v, q) => lueur(c, p.h0 + (q * p.plage) / 16, v[0], v[1], 16 + 14 * borne(1 - (v[2] + 1.6) / 3.2), 0.9));
		} else if (p.mode === 'reseau') {
			const R = rot(0.6 + t * p.w1, t * p.w2, t * p.w3 * 0.5), n = p.n, demi = 1.0;
			const C = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => proj(x * demi * 1.08, y * demi * 1.08, z * demi * 1.08, R))));
			for (let a = 0; a < 8; a++) for (let b = 0; b < 3; b++) { const e = a ^ (1 << b); if (e > a) arete(C[a], C[e], p.h0 + t * 8, 2.4); }
			for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
				let x = (i / (n - 1)) * 2 - 1, y = (j / (n - 1)) * 2 - 1, z = (k / (n - 1)) * 2 - 1;
				const d = Math.sqrt(x * x + y * y + z * z), o = Math.sin(d * p.k - t * p.ww), m = 1 + 0.12 * o;
				x *= m * demi * 0.92; y *= m * demi * 0.92; z *= m * demi * 0.92;
				const [X, Y, Z] = proj(x, y, z, R), pr = borne(1 - (Z + 1.6) / 3.2);
				point(c, p.h0 + p.plage * (0.5 + 0.5 * o) + t * 8, X, Y, 5 + 9 * pr * (0.75 + 0.35 * o), 0.35 + 0.65 * pr);
			}
		} else {
			for (let q = 0; q < p.nb; q++) {
				const taille = 0.42 + (0.8 * (q + 1)) / p.nb, sens = q % 2 ? -1 : 1;
				const R = rot(0.6 + t * p.w1 * sens * (1 + q * 0.2), t * p.w2 * (1 + q * 0.35), t * p.w3 * sens);
				const C = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => proj(x * taille * 0.85, y * taille * 0.85, z * taille * 0.85, R))));
				const h = p.h0 + (p.plage * q) / p.nb + t * 8;
				for (let a = 0; a < 8; a++) for (let b = 0; b < 3; b++) {
					const e = a ^ (1 << b);
					if (e < a) continue;
					arete(C[a], C[e], h, 1.8);
					for (let m = 0; m < 2; m++) {
						const u = fract(t * 0.3 * sens + m / 2 + hasard(q * 31 + a * 3 + b) * 0.5);
						point(c, h + 40, C[a][0] + (C[e][0] - C[a][0]) * u, C[a][1] + (C[e][1] - C[a][1]) * u, 6, 0.8);
					}
				}
				C.forEach((v) => lueur(c, h, v[0], v[1], 12 + 8 * borne(1 - (v[2] + 1.6) / 3.2), 0.8));
			}
		}
		c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 12. le tunnel infini ---------- */
/** Des anneaux de néon arrivent du fond sans fin et nous traversent, dans un tunnel qui tourne et serpente. */
const tunnelInfini: Motif = {
	id: 'tunnel-infini',
	nom: 'Le tunnel infini',
	reglages: (r) => ({
		cotes: parmi(r, [3, 4, 5, 6, 8, 0, 0]), v: entre(r, 1.6, 2.8), torsion: entre(r, 0.05, 0.16) * signe(r), rot: entre(r, 0.05, 0.15) * signe(r),
		h0: entre(r, 0, 360), pasH: entre(r, 6, 16) * signe(r), filaire: r() < 0.6, courbe: entre(r, 0.6, 1.2), kc: entre(r, 0.12, 0.22), perles: r() < 0.6, lobes: entier(r, 3, 7), creux: entre(r, 0.06, 0.12),
	}),
	dessiner: (c, t, p) => {
		const N = 30, dz = 0.5, f = 440, Rw = 1.25, u = t * p.v, n0 = Math.floor(u), S = p.cotes || 48;
		const centre = (W: number) => [p.courbe * Math.sin(W * p.kc + 0.7 * Math.sin(W * p.kc * 0.37)), 0.7 * p.courbe * Math.sin(W * p.kc * 0.8 + 1.3)];
		const cam = centre(u * dz);
		c.globalCompositeOperation = 'lighter';
		const fondP = centre(u * dz + N * dz);
		voile(c, CX + ((fondP[0] - cam[0]) * f) / (N * dz), CY + ((fondP[1] - cam[1]) * f) / (N * dz), 420, p.h0, 0.16);
		c.lineJoin = 'round';
		let avant: number[] | null = null;
		for (let n = n0 + N; n > n0; n--) {
			const z = (n - u) * dz;
			if (z < 0.18) break;
			const o = centre(n * dz), ox = o[0] - cam[0], oy = o[1] - cam[1], s = f / z, a0 = n * p.torsion * TAU + t * p.rot * TAU;
			const loin = z / (N * dz), vis = (1 - loin) * (1 - loin) * doux(z / 0.6);
			const h = p.h0 + n * p.pasH, pts: number[] = [];
			c.beginPath();
			for (let k = 0; k <= S; k++) {
				const a = a0 + (k / S) * TAU, rr = p.cotes ? Rw : Rw * (1 + p.creux * Math.sin(p.lobes * (a - a0) + n * 0.6 + t * 1.5));
				const X = CX + (ox + rr * Math.cos(a)) * s, Y = CY + (oy + rr * Math.sin(a)) * s;
				pts.push(X, Y);
				if (k === 0) c.moveTo(X, Y); else c.lineTo(X, Y);
			}
			neon(c, h, vis, Math.min(5, 1.2 + 1.5 / z));
			if (p.filaire && avant) {
				const sauts = S <= 8 ? 1 : 4;
				c.beginPath();
				for (let k = 0; k < S; k += sauts) { c.moveTo(avant[k * 2], avant[k * 2 + 1]); c.lineTo(pts[k * 2], pts[k * 2 + 1]); }
				neon(c, h + 30, vis * 0.6, Math.min(3, 0.6 + 0.6 / z));
			}
			if (p.perles && n % 3 === 0) for (let k = 0; k < Math.min(S, 8); k++) { const q = Math.floor((k * S) / Math.min(S, 8)); lueur(c, h + 60, pts[q * 2], pts[q * 2 + 1], Math.min(40, 4 + 12 / z), vis); }
			avant = pts;
		}
		c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
	},
};

export const MOTIFS_C: Motif[] = [
	vagueDePoints, ondesCroisees, rideauDeLignes, egaliseur, damierOndulant, cerclesQuiRespirent,
	filsOndulants, collinesSynthwave, toreFilaire, sphereDePoints, cubeDePoints, tunnelInfini,
];
