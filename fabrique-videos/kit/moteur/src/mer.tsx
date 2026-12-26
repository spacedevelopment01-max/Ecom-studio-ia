// Une vraie mer, calculée image par image : de vraies vagues (somme d'ondes), vues en perspective, qui renvoient le ciel et la lune comme
// de l'eau (chaque facette brille quand elle est bien tournée). Pas de lueur : ce qui brille, c'est l'eau. Vaut 3 à 8 ms par image.
import React, {useLayoutEffect, useRef} from 'react';
import {rvb} from './relief';

const N = 256, M = N - 1;
let TUILE: Float32Array | null = null;
/** un carré de mer qui se répète sans couture : sa hauteur et ses pentes ; les crêtes sont plus pointues que les creux, comme dans l'eau */
const tuile = (): Float32Array => {
	if (TUILE) return TUILE;
	const h = new Float32Array(N * N), x = new Float32Array(N * N), y = new Float32Array(N * N), dp = (Math.PI * 2) / N; let g = 11;
	const alea = () => { g = (g * 16807) % 2147483647; return g / 2147483647; }, K = 96;
	for (let k = 0; k < K; k++) {
		const n = 3 + Math.pow(k / K, 1.5) * 46, a = Math.PI / 2 + (alea() + alea() - 1) * (0.62 + 0.9 * Math.min(1, n / 26)), kx = Math.round(Math.cos(a) * n), ky = Math.round(Math.sin(a) * n) || 1, m = Math.hypot(kx, ky), am = Math.pow(m, -1.42), f = alea() * 6.283, A = kx * dp, B = ky * dp, ax = am * kx, ay = am * ky;
		const sx = new Float32Array(N), cx = new Float32Array(N); for (let i = 0; i < N; i++) { sx[i] = Math.sin(A * i + f); cx[i] = Math.cos(A * i + f); }
		for (let j = 0; j < N; j++) { const s = Math.sin(B * j), c = Math.cos(B * j); for (let i = 0; i < N; i++) { const q = j * N + i, co = cx[i] * c - sx[i] * s; h[q] += am * (sx[i] * c + cx[i] * s); x[q] += ax * co; y[q] += ay * co; } }
	}
	let v = 0; for (let i = 0; i < h.length; i++) v += h[i] * h[i]; let s = 1 / Math.sqrt(v / h.length);
	for (let i = 0; i < h.length; i++) { const q = h[i] * s, e = Math.exp(0.42 * q); h[i] = q; x[i] *= e; y[i] *= e; }
	v = 0; for (let i = 0; i < y.length; i++) v += y[i] * y[i]; s = 1 / Math.sqrt(v / y.length); for (let i = 0; i < y.length; i++) { x[i] *= s; y[i] *= s; }
	const T = new Float32Array(N * N * 4); for (let i = 0; i < N * N; i++) { T[i * 4] = h[i]; T[i * 4 + 1] = x[i]; T[i * 4 + 2] = y[i]; } return (TUILE = T);   // hauteur et pentes côte à côte : trois fois moins d'allers-retours en mémoire
};
let GRAINS: Float32Array | null = null;
/** les éclats de l'eau au loin : un point sur trois brille */
const grains = () => { if (!GRAINS) { GRAINS = new Float32Array(65536); let g = 3; for (let i = 0; i < 65536; i++) { g = (g * 16807) % 2147483647; const v = g / 2147483647; GRAINS[i] = v > 0.62 ? (v - 0.62) / 0.38 : 0; } } return GRAINS; };
let MAILLES: Float32Array | null = null;
/** la dentelle de l'écume, sans couture : 0 sur les fils, 1 au milieu des trous */
export const mailles = () => {
	if (MAILLES) return MAILLES; const P: number[][] = [], m = new Float32Array(N * N); let g = 5; const alea = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
	for (let j = 0; j < 14; j++) for (let i = 0; i < 14; i++) P.push([((i + 0.15 + 0.7 * alea()) * N) / 14, ((j + 0.15 + 0.7 * alea()) * N) / 14]);
	for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let a = 1e9, b = 1e9; const gx = Math.floor((i * 14) / N), gy = Math.floor((j * 14) / N); for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const p = P[((gy + v + 14) % 14) * 14 + ((gx + u + 14) % 14)]; let x = Math.abs(p[0] - i), y = Math.abs(p[1] - j); if (x > N / 2) x = N - x; if (y > N / 2) y = N - y; const d = Math.hypot(x, y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } m[j * N + i] = Math.min(1, (b - a) / 9); }
	return (MAILLES = m);
};
const versLin = (c: string) => rvb(c).map((v) => v ** 2.2);
let RACINE: Uint8ClampedArray | null = null;
const racine = () => { if (!RACINE) { RACINE = new Uint8ClampedArray(4097); for (let i = 0; i < 4097; i++) RACINE[i] = 255 * (i / 4096) ** (1 / 2.2); } return RACINE; };
/** `lune` : [x, hauteur au-dessus de l'horizon] de ce qui brille dans le ciel ; `brille` : sa force */
export type Mer = {eau: string; ciel: string; haut: string; air: string; brillant: string; ecume?: string};
export const peindreMer = (c: HTMLCanvasElement, t: number, l: number, h: number, res: number, x0: number, C: Mer, lune: [number, number] | null, agitee = 1, brille = 1) => {
	const W = Math.round(l * res), H = Math.round(h * res); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
	const g = c.getContext('2d')!, D = g.createImageData(W, H), o = D.data, T = tuile(), GR = grains(), R = racine(), F = 1500, E = versLin(C.eau), K = versLin(C.ciel), Z = versLin(C.haut), A = versLin(C.air), B = versLin(C.brillant), Q = versLin(C.ecume || '#c9d6e6'), fort = Math.min(3, agitee), am = 0.075 + 0.05 * fort, em = lune ? lune[1] / F : 0, mx = lune ? lune[0] - 540 : 0;
	// deux nappes de vagues : la houle et le clapot, chacune dans son sens (S = nombre de points de la nappe par unité ; l'œil est à 1 unité de haut)
	const S1 = 30 + 8 / fort, S2 = 128, c1 = Math.cos(0.24), s1 = Math.sin(0.24), c2 = Math.cos(-0.5), s2 = Math.sin(-0.5), d1 = t * (13 + 3 * fort), d2 = t * 27;
	const E0 = E[0], E1 = E[1], E2 = E[2], Z0 = Z[0], Z1 = Z[1], Z2 = Z[2], K0 = K[0] - Z0, K1 = K[1] - Z1, K2 = K[2] - Z2, A0 = A[0], A1 = A[1], A2 = A[2], B0 = B[0], B1 = B[1], B2 = B[2], Q0 = Q[0], Q1 = Q[1], Q2 = Q[2], TOUR = N * 4096;
	for (let j = 0; j < H; j++) {
		const yy = (j + 0.8) / res, vy = yy / F, iy = 1 / yy, z = F * iy, pas = (F * iy * iy) / res, w1 = 1 / (1 + (pas * S1 * 0.42) ** 2), w2 = 1 / (1 + (pas * S2 * 0.42) ** 2), a1 = am * w1, a2 = am * 0.92 * w2, perdu = am * am * (1.85 - w1 * w1 - 0.85 * w2 * w2);
		const etal = 1 / (0.0011 + perdu * 0.9), sz0 = (em - vy) / 2, kx = 1 / (F * (vy + em + 0.02)), air = Math.exp(-yy / (34 + 16 * fort)), k = 1 - air, eclat = brille * (1.5 + 1.6 * w2) * (0.3 + 0.7 * k * k), scint = 0.9 * (1 - w2) * (1 - 0.5 * w1), airR = A0 * air, airV = A1 * air, airB = A2 * air;
		const u1x = iy * S1 * c1, v1x = -iy * S1 * s1, u1z = z * S1 * s1 + 40 + d1 * 0.22 + TOUR, v1z = z * S1 * c1 + d1 + TOUR, u2x = iy * S2 * c2, v2x = -iy * S2 * s2, u2z = z * S2 * s2 + 90 - d2 * 0.4 + TOUR, v2z = z * S2 * c2 + d2 + TOUR, creux = 0.34 * w1;
		// tout près, une vague couvre plusieurs points de l'image : on en calcule un sur deux ou sur quatre, et on lisse entre les deux
		const fin1 = (S2 * iy) / res, saut = fin1 < 0.34 ? 4 : fin1 < 0.68 ? 2 : 1, dx = saut / res, q0 = j * W * 4, fin = q0 + W * 4, dq = 4 * saut; let px = x0 - 540;
		for (let q = q0; q < fin; q += dq, px += dx) {
			let u = px * u1x + u1z, v = px * v1x + v1z, x1 = u | 0, y1 = v | 0, fx = u - x1, fy = v - y1, ya = (y1 & M) * N, yb = ((y1 + 1) & M) * N, xb = x1 & M, xc = (x1 + 1) & M, n0 = (ya + xb) * 4, n1 = (ya + xc) * 4, n2 = (yb + xb) * 4, n3 = (yb + xc) * 4, m3 = fx * fy, m1 = fx - m3, m2 = fy - m3, m0 = 1 - fx - m2;
			const hh = T[n0] * m0 + T[n1] * m1 + T[n2] * m2 + T[n3] * m3, hx = T[n0 + 1] * m0 + T[n1 + 1] * m1 + T[n2 + 1] * m2 + T[n3 + 1] * m3, hy = T[n0 + 2] * m0 + T[n1 + 2] * m1 + T[n2 + 2] * m2 + T[n3 + 2] * m3;
			u = px * u2x + u2z + hh * 5; v = px * v2x + v2z + hh * 9; x1 = u | 0; y1 = v | 0; fx = u - x1; fy = v - y1; ya = (y1 & M) * N; yb = ((y1 + 1) & M) * N; xb = x1 & M; xc = (x1 + 1) & M; n0 = (ya + xb) * 4; n1 = (ya + xc) * 4; n2 = (yb + xb) * 4; n3 = (yb + xc) * 4; m3 = fx * fy; m1 = fx - m3; m2 = fy - m3; m0 = 1 - fx - m2;
			const gx = T[n0 + 1] * m0 + T[n1 + 1] * m1 + T[n2 + 1] * m2 + T[n3 + 1] * m3, gy = T[n0 + 2] * m0 + T[n1 + 2] * m1 + T[n2 + 2] * m2 + T[n3 + 2] * m3, a3 = a2 * (0.8 + 0.3 * hh);
			const sx = a1 * (hx * c1 - hy * s1) + a3 * (gx * c2 - gy * s2), sy = a1 * (hx * s1 + hy * c1) + a3 * (gx * s2 + gy * c2);
			let co = vy + sy; if (co < 0.01) co = 0.01; else if (co > 1) co = 1; const f1 = 1 - co, f2 = f1 * f1, fr = 0.025 + 0.975 * f2 * f2 * f1; let el = 2 * co - vy; if (el < 0) el = 0; const n = 1 / (1 + el * 3.6), kk = k * (1 + creux * (hh < -1.6 ? -1.6 : hh > 1.6 ? 1.6 : hh)), e1 = (1 - fr) * kk, e2 = fr * kk;
			let r = E0 * e1 + (Z0 + K0 * n) * e2 + airR, w = E1 * e1 + (Z1 + K1 * n) * e2 + airV, b = E2 * e1 + (Z2 + K2 * n) * e2 + airB;
			if (lune) { const ex = sx - (px - mx) * kx, ez = sy - sz0, dd = 1 + (ex * ex + ez * ez) * etal; let br = eclat / (dd * dd); if (scint > 0.02) br *= 1 - scint + scint * 2.6 * GR[(j * 577 + Math.floor(px * 0.085 + j * 0.37 + t * 5)) & 65535]; r += B0 * br; w += B1 * br; b += B2 * br; }
			if (fort > 1) { let ec = (hh + 0.5 * gy - (2.7 - 0.4 * fort)) * 0.9 * w1; if (ec > 0) { if (ec > 1) ec = 1; ec *= (0.45 + 0.55 * (gx > 0.4 ? 1 : gx < -0.6 ? 0 : gx + 0.6)) * 0.75; r += (Q0 - r) * ec; w += (Q1 - w) * ec; b += (Q2 - b) * ec; } }
			o[q] = R[r > 1 ? 4096 : (r * 4096) | 0]; o[q + 1] = R[w > 1 ? 4096 : (w * 4096) | 0]; o[q + 2] = R[b > 1 ? 4096 : (b * 4096) | 0]; o[q + 3] = 255;
		}
		for (let e = saut >> 1; e; e >>= 1) for (let q = q0 + 4 * e, p = 4 * e; q < fin; q += 2 * p) { const s = q + p < fin ? q + p : q - p; o[q] = (o[q - p] + o[s]) >> 1; o[q + 1] = (o[q - p + 1] + o[s + 1]) >> 1; o[q + 2] = (o[q - p + 2] + o[s + 2]) >> 1; o[q + 3] = 255; }
	}
	g.putImageData(D, 0, 0);
};
/** la mer, à poser dans un dessin SVG : l'horizon à la hauteur `y`, de `x0` à `x0 + l`, sur `h` de haut */
export const MerSVG: React.FC<{t: number; y: number; couleurs: Mer; lune?: [number, number] | null; agitee?: number; brille?: number; x0?: number; l?: number; h?: number; res?: number}> = ({t, y, couleurs, lune = null, agitee = 1, brille = 1, x0 = -40, l = 1160, h = Math.min(760, 1960 - y), res = 0.55}) => {
	const ref = useRef<HTMLCanvasElement>(null);
	useLayoutEffect(() => { if (ref.current) peindreMer(ref.current, t, l, h, res, x0, couleurs, lune, agitee, brille); });
	return <foreignObject x={x0} y={y} width={l} height={h}><canvas ref={ref} style={{display: 'block', width: l, height: h}} /></foreignObject>;
};
