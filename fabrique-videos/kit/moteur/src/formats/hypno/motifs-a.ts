// Famille A : les courbes et la géométrie qui tournent.
import {CX, CY, TAU, entier, entre, parmi, poserHalo, signe, teinte, traitLumineux, type Motif} from './outils';

/** Le spirographe : une courbe lumineuse qui se trace, s'efface par la queue et recommence, en tournant doucement. */
const spirographe: Motif = {
	id: 'spirographe',
	nom: 'Le spirographe',
	reglages: (r) => {
		const R = entier(r, 5, 9), k = parmi(r, [2, 3, 4]);
		let q = entier(r, 2, R - 1);
		while (gcd(R, q) !== 1) q = q + 1 > R - 1 ? 2 : q + 1;
		return {R, q, d: entre(r, 0.55, 1.1), h0: entre(r, 0, 360), tour: entre(r, 7, 11), sens: signe(r), copies: k};
	},
	dessiner: (c, t, p) => {
		const echelle = 400 / (p.R - p.q + p.d * p.q), N = 900, fin = (t / p.tour) * TAU * p.q, long = TAU * p.q * 0.55;
		for (let copie = 0; copie < p.copies; copie++) {
			const rot = (copie / p.copies) * TAU + t * 0.07 * p.sens;
			c.beginPath();
			for (let i = 0; i <= N; i++) {
				const th = fin - long + (long * i) / N;
				const x = (p.R - p.q) * Math.cos(th) + p.d * p.q * Math.cos(((p.R - p.q) / p.q) * th);
				const y = (p.R - p.q) * Math.sin(th) - p.d * p.q * Math.sin(((p.R - p.q) / p.q) * th);
				const X = CX + echelle * (x * Math.cos(rot) - y * Math.sin(rot)), Y = CY + echelle * (x * Math.sin(rot) + y * Math.cos(rot));
				if (i === 0) c.moveTo(X, Y); else c.lineTo(X, Y);
			}
			const h = p.h0 + copie * (360 / p.copies) + t * 12;
			c.lineJoin = 'round'; c.lineCap = 'round';
			traitLumineux(c, (a) => teinte(h, 100, 62, a), 3);
			const th = fin, x = (p.R - p.q) * Math.cos(th) + p.d * p.q * Math.cos(((p.R - p.q) / p.q) * th), y = (p.R - p.q) * Math.sin(th) - p.d * p.q * Math.sin(((p.R - p.q) / p.q) * th);
			c.globalCompositeOperation = 'lighter';
			poserHalo(c, h, CX + echelle * (x * Math.cos(rot) - y * Math.sin(rot)), CY + echelle * (x * Math.sin(rot) + y * Math.cos(rot)), 34);
			c.globalCompositeOperation = 'source-over';
		}
	},
};
function gcd(a: number, b: number): number { return b ? gcd(b, a % b) : a; }

/** La rose : des pétales de lumière (rose polaire) qui s'ouvrent, se referment et tournent, en plusieurs couches. */
const rose: Motif = {
	id: 'rose-polaire',
	nom: 'La rose de lumière',
	reglages: (r) => ({k: parmi(r, [3, 4, 5, 7, 2.5, 3.5]), couches: entier(r, 3, 5), h0: entre(r, 0, 360), vitesse: entre(r, 0.12, 0.22), sens: signe(r), souffle: entre(r, 5, 8)}),
	dessiner: (c, t, p) => {
		const N = 720, periode = p.k % 1 ? 4 * Math.PI : TAU;
		for (let j = 0; j < p.couches; j++) {
			const R = 420 * (1 - j * 0.16) * (0.82 + 0.18 * Math.sin((t * TAU) / p.souffle + j));
			const rot = p.sens * t * p.vitesse * (j % 2 ? -1 : 1) + j * 0.3;
			c.beginPath();
			for (let i = 0; i <= N; i++) {
				const th = (periode * i) / N, rr = R * Math.cos(p.k * th);
				const X = CX + rr * Math.cos(th + rot), Y = CY + rr * Math.sin(th + rot);
				if (i === 0) c.moveTo(X, Y); else c.lineTo(X, Y);
			}
			traitLumineux(c, (a) => teinte(p.h0 + j * 40 + t * 8, 100, 62, a), 2.4);
		}
		c.globalCompositeOperation = 'lighter';
		poserHalo(c, p.h0, CX, CY, 60 + 12 * Math.sin(t * 2), 0.8);
		c.globalCompositeOperation = 'source-over';
	},
};

export const MOTIFS_A: Motif[] = [spirographe, rose];
