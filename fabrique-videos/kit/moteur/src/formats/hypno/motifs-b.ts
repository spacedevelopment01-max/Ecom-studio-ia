// Famille B : les billes et les orbites (billes de néon, traînées de lumière, couleurs qui s'additionnent sur fond sombre).
// Chaque motif est une fonction PURE du temps : toutes les positions se calculent d'une formule (ou d'un petit calcul refait
// en entier à chaque image), et les traînées sont la même formule évaluée un peu plus tôt.
import {CX, CY, H, L, TAU, bille, borne, doux, entier, entre, fract, halo, hasard, parmi, signe, teinte, traitLumineux, type Motif} from './outils';

/* ---------- les petits outils de la famille ---------- */
type Pt = number[];
/** la teinte arrondie (pour réutiliser les mêmes images pré-dessinées) */
const hq = (h: number) => (((Math.round(h / 4) * 4) % 360) + 360) % 360;
const mod = (a: number, b: number) => ((a % b) + b) % b;
/** la vague en triangle : un aller-retour entre 0 et w (une bille qui rebondit entre deux murs) */
const triangle = (u: number, w: number) => w - Math.abs(mod(u, 2 * w) - w);

/** une lueur (à poser en mode 'lighter') */
function lueur(c: CanvasRenderingContext2D, h: number, x: number, y: number, s: number, a = 1, coeur = 0.2) {
	c.globalAlpha = a; c.drawImage(halo(hq(h), 48, coeur), x - s, y - s, s * 2, s * 2); c.globalAlpha = 1;
}
/** une bille brillante entourée de sa lueur */
function perle(c: CanvasRenderingContext2D, h: number, x: number, y: number, r: number, eclat = 0.7, l = 58) {
	c.globalCompositeOperation = 'lighter'; lueur(c, h, x, y, r * 2.7, eclat, 0.14);
	c.globalCompositeOperation = 'source-over'; c.drawImage(bille(hq(h), 48, l), x - r, y - r, r * 2, r * 2);
}
/** une traînée lumineuse : la position évaluée aux instants d'avant, en bandes de plus en plus pâles et fines */
function traine(c: CanvasRenderingContext2D, pos: (tt: number) => Pt | null, t: number, duree: number, h: number, larg: number, points = 24, bandes = 6, vif = 0.55) {
	// bouts plats : les bandes se touchent sans se chevaucher (sinon des perles claires apparaissent aux raccords)
	c.globalCompositeOperation = 'lighter'; c.lineCap = 'butt'; c.lineJoin = 'round';
	const parB = Math.max(2, Math.round(points / bandes));
	let prec = pos(t);
	for (let b = 0; b < bandes && prec; b++) {
		c.beginPath(); c.moveTo(prec[0], prec[1]);
		for (let q = 1; q <= parB; q++) {
			const p = pos(t - (duree * (b * parB + q)) / (bandes * parB));
			if (!p) break;
			c.lineTo(p[0], p[1]); prec = p;
		}
		const k = 1 - b / bandes;
		c.strokeStyle = teinte(h, 100, 58, 0.1 * k); c.lineWidth = larg * 2.4 * (0.4 + 0.6 * k); c.stroke();
		c.strokeStyle = teinte(h, 100, 70, vif * k * k); c.lineWidth = Math.max(1.2, larg * 0.65 * k); c.stroke();
	}
}
/** un ciel d'étoiles qui scintillent doucement */
function etoiles(c: CanvasRenderingContext2D, liste: number[][], t: number) {
	c.fillStyle = '#d8e0ff';
	for (const [x, y, s, ph, v] of liste) { c.globalAlpha = 0.12 + 0.3 * (0.5 + 0.5 * Math.sin(t * v + ph)); c.fillRect(x, y, s, s); }
	c.globalAlpha = 1;
}
const tirerEtoiles = (r: () => number, n: number) => Array.from({length: n}, () => [entre(r, 0, L), entre(r, 0, H), entre(r, 0.8, 2.2), entre(r, 0, TAU), entre(r, 0.4, 1.8)]);

/* ---------- 1. Les orbites ---------- */
const orbites: Motif = {
	id: 'orbites',
	nom: 'Les orbites',
	reglages: (r) => {
		const n = entier(r, 5, 8), aMin = entre(r, 80, 115), aMax = entre(r, 455, 505), h0 = entre(r, 0, 360), pas = entre(r, 30, 62) * signe(r);
		const sens = signe(r), tour = entre(r, 24, 34);
		const planetes = Array.from({length: n}, (_, i) => {
			const a = aMin + (aMax - aMin) * Math.pow(i / (n - 1), 0.85);
			return {a, ph: entre(r, 0, TAU), w: ((sens * TAU) / tour) * Math.pow(aMax / a, 1.5), taille: entre(r, 10, 14) + (i % 2 ? entre(r, 3, 11) : 0), h: h0 + i * pas, lune: r() < 0.35, anneau: r() < 0.22, phl: entre(r, 0, TAU)};
		});
		return {planetes, incl: entre(r, 0.45, 0.72), rot: entre(r, -0.32, 0.32), prec: entre(r, 0.01, 0.025) * signe(r), hSol: h0 + 180 + entre(r, -40, 40), etoiles: tirerEtoiles(r, 150)};
	},
	dessiner: (c, t, p) => {
		etoiles(c, p.etoiles, t);
		const rot = p.rot + p.prec * t, co = Math.cos(rot), si = Math.sin(rot);
		const pos = (pl: any, tt: number): [number, number, number] => {
			const th = pl.ph + pl.w * tt, x = pl.a * Math.cos(th), y = pl.a * p.incl * Math.sin(th);
			return [CX + x * co - y * si, CY + x * si + y * co, Math.sin(th)];
		};
		c.globalCompositeOperation = 'lighter';
		// les orbites, à peine visibles
		for (const pl of p.planetes) {
			c.beginPath(); c.ellipse(CX, CY, pl.a, pl.a * p.incl, rot, 0, TAU);
			c.strokeStyle = teinte(pl.h + t * 6, 80, 60, 0.13); c.lineWidth = 1.6; c.stroke();
		}
		// les traînées
		for (const pl of p.planetes) traine(c, (tt) => pos(pl, tt), t, Math.min(2.4, 1.5 / Math.abs(pl.w)), pl.h + t * 6, pl.taille * 0.8, 30);
		const planete = (pl: any) => {
			const [x, y, z] = pos(pl, t), s = pl.taille * (1 + 0.2 * z), h = pl.h + t * 6;
			perle(c, h, x, y, s, 0.6 + 0.25 * z);
			if (pl.anneau) {
				c.globalCompositeOperation = 'lighter';
				c.beginPath(); c.ellipse(x, y, s * 2.3, s * 0.75, rot - 0.25, 0, TAU);
				traitLumineux(c, (a) => teinte(h + 40, 100, 70, a * 0.8), 1.4);
			}
			if (pl.lune) {
				const a = pl.phl + t * 3.2, lx = x + s * 2.6 * Math.cos(a), ly = y + s * 1.1 * Math.sin(a);
				perle(c, h + 150, lx, ly, Math.max(3.5, s * 0.32), 0.6);
			}
		};
		// derrière le soleil, le soleil, puis devant
		for (const pl of p.planetes) if (Math.sin(pl.ph + pl.w * t) < 0) planete(pl);
		const souffle = 1 + 0.07 * Math.sin(t * 1.7);
		c.globalCompositeOperation = 'lighter';
		lueur(c, p.hSol, CX, CY, 210 * souffle, 0.32, 0.06);
		lueur(c, p.hSol + 20, CX, CY, 100 * souffle, 0.85, 0.22);
		lueur(c, p.hSol, CX, CY, 46, 1, 0.5);
		for (const pl of p.planetes) if (Math.sin(pl.ph + pl.w * t) >= 0) planete(pl);
		c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 2. Le cercle de perles ---------- */
const cercleDePerles: Motif = {
	id: 'cercle-de-perles',
	nom: 'Le cercle de perles',
	reglages: (r) => {
		const K = entier(r, 12, 18), nb = parmi(r, [1, 2, 2, 3]);
		return {K, nb, T: entre(r, 50, 80), k0: entier(r, 1, 3), h0: entre(r, 0, 360), span: parmi(r, [320, 220, 140]), sens: signe(r),
			decal: entre(r, 0, 80), rMin: entre(r, 34, 50), rMax: entre(r, 432, 450), rayon: nb === 3 ? entre(r, 9, 11) : entre(r, 10.5, 13.5), epine: r() < 0.85};
	},
	dessiner: (c, t, p) => {
		const tt = t + p.decal, B = 5;
		const rk = (k: number) => p.rMin + ((p.rMax - p.rMin) * k) / (p.K - 1);
		const wk = (k: number) => (p.sens * TAU * (p.k0 + k)) / p.T;
		const hk = (k: number) => p.h0 + (p.span * k) / (p.K - 1) + t * 6;
		c.globalCompositeOperation = 'lighter';
		for (let k = 0; k < p.K; k++) { c.beginPath(); c.arc(CX, CY, rk(k), 0, TAU); c.strokeStyle = teinte(hk(k), 80, 60, 0.11); c.lineWidth = 1.6; c.stroke(); }
		// la ligne qui relie les perles de même rang : elle se tord en spirales, se redresse, se divise
		if (p.epine) for (let j = 0; j < p.nb; j++) {
			c.beginPath(); c.moveTo(CX, CY);
			for (let k = 0; k < p.K; k++) { const a = wk(k) * tt + (j * TAU) / p.nb - Math.PI / 2; c.lineTo(CX + rk(k) * Math.cos(a), CY + rk(k) * Math.sin(a)); }
			c.lineJoin = 'round';
			traitLumineux(c, (a) => teinte(p.h0 + 180 + t * 6, 60, 75, a * (p.nb === 1 ? 0.22 : 0.12)), 1.4);
		}
		c.globalCompositeOperation = 'lighter'; c.lineCap = 'butt';
		for (let k = 0; k < p.K; k++) {
			const R = rk(k), w = wk(k), D = Math.min(1.8, Math.abs(w) * 1.2), h = hk(k);
			for (let j = 0; j < p.nb; j++) {
				const a = w * tt + (j * TAU) / p.nb - Math.PI / 2;
				for (let b = 0; b < B; b++) {
					const a1 = a - (p.sens * D * b) / B, a2 = a - (p.sens * D * (b + 1)) / B, kk = 1 - b / B;
					c.beginPath(); c.arc(CX, CY, R, Math.min(a1, a2), Math.max(a1, a2));
					c.strokeStyle = teinte(h, 100, 58, 0.1 * kk); c.lineWidth = p.rayon * 2 * (0.5 + 0.5 * kk); c.stroke();
					c.strokeStyle = teinte(h, 100, 70, 0.55 * kk * kk); c.lineWidth = Math.max(1.5, p.rayon * 0.6 * kk); c.stroke();
				}
			}
		}
		for (let k = 0; k < p.K; k++) for (let j = 0; j < p.nb; j++) {
			const a = wk(k) * tt + (j * TAU) / p.nb - Math.PI / 2;
			perle(c, hk(k), CX + rk(k) * Math.cos(a), CY + rk(k) * Math.sin(a), p.rayon * (0.8 + (0.4 * k) / p.K), 0.75);
		}
		c.globalCompositeOperation = 'lighter';
		lueur(c, p.h0, CX, CY, 34 + 6 * Math.sin(t * 2), 0.8, 0.3);
		c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 3. Les points sur des droites ---------- */
const pointsSurDroites: Motif = {
	id: 'points-sur-droites',
	nom: 'Les points qui roulent',
	reglages: (r) => {
		const seq = [1];
		for (let i = 0; i < 5; i++) seq.push(parmi(r, [1, 2, 0, 3, -1, 1, 2]));
		return {N: entier(r, 8, 16), R: entre(r, 400, 440), w: (TAU / entre(r, 3.6, 6)) * signe(r), h0: entre(r, 0, 360), span: parmi(r, [360, 360, 180, 120]),
			double: r() < 0.35, seq, segT: entre(r, 8, 12), trans: entre(r, 2.2, 3.2), rayon: entre(r, 13, 18), rotL: entre(r, 0.03, 0.08) * signe(r)};
	},
	dessiner: (c, t, p) => {
		const m = (tt: number) => {
			const s = Math.floor(tt / p.segT), a = p.seq[mod(s, p.seq.length)], b = p.seq[mod(s + 1, p.seq.length)];
			return a + (b - a) * doux((tt - s * p.segT - (p.segT - p.trans)) / p.trans);
		};
		const jeux = p.double ? [0, Math.PI / 2] : [0];
		const pos = (i: number, jeu: number, tt: number): Pt => {
			const phi = (i * Math.PI) / p.N, dir = phi + p.rotL * tt, s = p.R * Math.cos(p.w * tt - m(tt) * phi + jeu);
			return [CX + s * Math.cos(dir), CY + s * Math.sin(dir)];
		};
		const hi = (i: number, jeu: number) => p.h0 + (p.span * i) / p.N + (jeu ? 150 : 0) + t * 8;
		c.globalCompositeOperation = 'lighter';
		c.beginPath(); c.arc(CX, CY, p.R, 0, TAU); traitLumineux(c, (a) => teinte(p.h0 + t * 8, 70, 65, a * 0.25), 1.6);
		for (let i = 0; i < p.N; i++) {
			const dir = (i * Math.PI) / p.N + p.rotL * t, dx = p.R * Math.cos(dir), dy = p.R * Math.sin(dir);
			c.beginPath(); c.moveTo(CX - dx, CY - dy); c.lineTo(CX + dx, CY + dy);
			c.strokeStyle = teinte(hi(i, 0), 90, 60, 0.07); c.lineWidth = 7; c.stroke();
			c.strokeStyle = teinte(hi(i, 0), 90, 70, 0.22); c.lineWidth = 1.5; c.stroke();
		}
		// le cercle fantôme qui roule dedans (on le devine quand les points forment un cercle)
		const fant = Math.max(0, 1 - Math.abs(m(t) - 1) * 2);
		if (fant > 0) for (const jeu of jeux) {
			const a = p.w * t + jeu, ox = (p.R / 2) * Math.cos(a), oy = (p.R / 2) * Math.sin(a), ro = p.rotL * t;
			c.beginPath(); c.arc(CX + ox * Math.cos(ro) - oy * Math.sin(ro), CY + ox * Math.sin(ro) + oy * Math.cos(ro), p.R / 2, 0, TAU);
			c.strokeStyle = teinte(p.h0 + 60 + t * 8, 80, 70, 0.1 * fant); c.lineWidth = 2; c.stroke();
		}
		for (const jeu of jeux) for (let i = 0; i < p.N; i++) traine(c, (tt) => pos(i, jeu, tt), t, 0.4, hi(i, jeu), p.rayon * 0.9, 18);
		for (const jeu of jeux) for (let i = 0; i < p.N; i++) { const [x, y] = pos(i, jeu, t); perle(c, hi(i, jeu), x, y, p.rayon, 0.8); }
		c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 4. Le billard lumineux ---------- */
const billardLumineux: Motif = {
	id: 'billard-lumineux',
	nom: 'Le billard lumineux',
	reglages: (r) => {
		const n = entier(r, 5, 8), h0 = entre(r, 0, 360), span = entre(r, 140, 340), marge = entre(r, 45, 75);
		const billes = Array.from({length: n}, (_, i) => {
			const v = entre(r, 300, 480), a = entre(r, 0.28, 1.29) + (Math.PI / 2) * entier(r, 0, 3);
			return {vx: v * Math.cos(a), vy: v * Math.sin(a), x0: entre(r, 0, 2000), y0: entre(r, 0, 2000), rayon: entre(r, 13, 20), h: h0 + (span * i) / n};
		});
		return {billes, marge, duree: entre(r, 2.4, 3.6), coin: entre(r, 20, 60)};
	},
	dessiner: (c, t, p) => {
		const m = p.marge, W = L - 2 * m, Hb = H - 2 * m;
		const pos = (b: any, tt: number): Pt => [m + b.rayon + triangle(b.x0 + b.vx * tt, W - 2 * b.rayon), m + b.rayon + triangle(b.y0 + b.vy * tt, Hb - 2 * b.rayon)];
		c.globalCompositeOperation = 'lighter';
		c.beginPath(); c.roundRect(m - 6, m - 6, W + 12, Hb + 12, p.coin);
		traitLumineux(c, (a) => teinte(p.billes[0].h + t * 10, 70, 65, a * 0.45), 2.2);
		// les éclairs sur les bandes, au moment du rebond
		for (const b of p.billes) for (const [u, v, w] of [[b.x0 + b.vx * t, b.vx, W - 2 * b.rayon], [b.y0 + b.vy * t, b.vy, Hb - 2 * b.rayon]]) {
			const dt = mod(Math.sign(v) * u, w) / Math.abs(v);
			if (dt > 0.5) continue;
			const [x, y] = pos(b, t - dt), e = Math.exp(-dt / 0.14);
			lueur(c, b.h + t * 10, x, y, 30 + 70 * e, 0.8 * e, 0.12);
		}
		for (const b of p.billes) traine(c, (tt) => pos(b, tt), t, p.duree, b.h + t * 10, b.rayon * 0.9, Math.round(p.duree * 36), 9, 0.7);
		for (const b of p.billes) { const [x, y] = pos(b, t); perle(c, b.h + t * 10, x, y, b.rayon, 0.8); }
		c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 5. Le billard qui tourne ---------- */
const billardTournant: Motif = {
	id: 'billard-carre-tournant',
	nom: 'Le billard qui tourne',
	reglages: (r) => {
		const carre = r() < 0.6, w = carre ? entre(r, 570, 625) : entre(r, 660, 720), hb = carre ? w : w * entre(r, 0.5, 0.68);
		const n = entier(r, 3, 5), h0 = entre(r, 0, 360), span = entre(r, 90, 240);
		const billes = Array.from({length: n}, (_, i) => {
			const v = entre(r, 250, 380), a = entre(r, 0.3, 1.27) + (Math.PI / 2) * entier(r, 0, 3);
			return {vx: v * Math.cos(a), vy: v * Math.sin(a), x0: entre(r, 0, 2000), y0: entre(r, 0, 2000), h: h0 + (span * i) / n};
		});
		return {w, hb, billes, wr: entre(r, 0.13, 0.26) * signe(r), rot0: entre(r, 0, TAU), duree: entre(r, 5, 8), rayon: entre(r, 14, 18)};
	},
	dessiner: (c, t, p) => {
		const ang = (tt: number) => p.rot0 + p.wr * tt;
		const pos = (b: any, tt: number): Pt => {
			const x = -p.w / 2 + p.rayon + triangle(b.x0 + b.vx * tt, p.w - 2 * p.rayon), y = -p.hb / 2 + p.rayon + triangle(b.y0 + b.vy * tt, p.hb - 2 * p.rayon);
			const a = ang(tt), co = Math.cos(a), si = Math.sin(a);
			return [CX + x * co - y * si, CY + x * si + y * co];
		};
		c.globalCompositeOperation = 'lighter';
		// la boîte et ses échos
		for (let k = 3; k >= 0; k--) {
			c.save(); c.translate(CX, CY); c.rotate(ang(t - k * 0.35));
			c.beginPath(); c.rect(-p.w / 2 - 4, -p.hb / 2 - 4, p.w + 8, p.hb + 8); c.restore();
			if (k === 0) traitLumineux(c, (a) => teinte(p.billes[0].h + t * 8, 60, 70, a * 0.6), 2.2);
			else { c.strokeStyle = teinte(p.billes[0].h + t * 8, 70, 65, 0.08 * (1 - k / 4)); c.lineWidth = 2; c.stroke(); }
		}
		// les longues traînées dessinent des étoiles
		for (const b of p.billes) traine(c, (tt) => pos(b, tt), t, p.duree, b.h + t * 8, 6, Math.round(p.duree * 40), 12, 0.95);
		for (const b of p.billes) { const [x, y] = pos(b, t); perle(c, b.h + t * 8, x, y, p.rayon, 0.9); }
		c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 6. Le berceau de Newton ---------- */
const berceauDeNewton: Motif = {
	id: 'berceau-de-newton',
	nom: 'Le berceau de Newton',
	reglages: (r) => {
		const nb = parmi(r, [1, 1, 2, 3]), h0 = entre(r, 0, 360);
		const dispos = nb === 1 ? [{x: CX, y: 105, Lf: 590, rb: 50, nMax: 5}]
			: nb === 2 ? [{x: CX - 130, y: 40, Lf: 300, rb: 30, nMax: 7}, {x: CX + 130, y: 510, Lf: 300, rb: 30, nMax: 7}]
			: [{x: 290, y: 50, Lf: 230, rb: 22, nMax: 5}, {x: 790, y: 50, Lf: 230, rb: 22, nMax: 5}, {x: CX, y: 440, Lf: 370, rb: 36, nMax: 6}];
		const berceaux = dispos.map((d, i) => {
			const n = entier(r, 5, d.nMax), demi = (n - 1) * d.rb, place = Math.min(d.x, L - d.x) - 14 - demi - d.rb;
			const A = Math.min(entre(r, 0.5, 0.66), Math.asin(borne(place / d.Lf, 0.1, 0.95)));
			return {...d, n, A, P: 1.45 * Math.sqrt(d.Lf / 470) * entre(r, 0.9, 1.15), h: h0 + i * entre(r, 50, 130), span: entre(r, 80, 200) * signe(r),
				ks: Array.from({length: 5}, () => entier(r, 1, Math.min(3, n - 2))), cyc: entier(r, 3, 5), off: entre(r, 0, 20)};
		});
		return {berceaux};
	},
	dessiner: (c, t, p) => {
		for (const b of p.berceaux) {
			const yb = b.y, px = (i: number) => b.x + (i - (b.n - 1) / 2) * 2 * b.rb;
			const etat = (tt: number) => {
				const u = (TAU * (tt + b.off)) / b.P, s = Math.sin(u), seg = Math.floor((tt + b.off) / (b.P * b.cyc));
				return {u, s, k: b.ks[mod(seg, b.ks.length)]};
			};
			// les k billes de gauche partent à gauche, les k de droite à droite (une bille peut être des deux groupes quand k est grand)
			const angle = (i: number, tt: number) => { const e = etat(tt); return (e.s < 0 && i < e.k) || (e.s > 0 && i >= b.n - e.k) ? b.A * e.s : 0; };
			const pos = (i: number, tt: number): Pt => { const a = angle(i, tt); return [px(i) + b.Lf * Math.sin(a), yb + b.Lf * Math.cos(a)]; };
			const hi = (i: number) => b.h + (b.span * i) / b.n + t * 6;
			const gauche = px(0) - b.rb - 34, droite = px(b.n - 1) + b.rb + 34, bas = yb + b.Lf + b.rb + 22;
			c.globalCompositeOperation = 'lighter';
			// le cadre
			c.lineCap = 'round';
			c.beginPath(); c.moveTo(gauche, yb); c.lineTo(droite, yb);
			traitLumineux(c, (a) => teinte(b.h + t * 6, 40, 78, a * 0.75), 2.6);
			c.beginPath(); c.moveTo(gauche, yb); c.lineTo(gauche - 26, bas); c.moveTo(droite, yb); c.lineTo(droite + 26, bas); c.moveTo(gauche - 60, bas); c.lineTo(droite + 60, bas);
			c.strokeStyle = teinte(b.h, 40, 70, 0.14); c.lineWidth = 2; c.stroke();
			// les arcs que parcourent les billes du bout
			const e = etat(t);
			c.beginPath(); c.arc(px(0), yb, b.Lf, Math.PI / 2, Math.PI / 2 + b.A);
			c.moveTo(px(b.n - 1) + b.Lf * Math.cos(Math.PI / 2 - b.A), yb + b.Lf * Math.sin(Math.PI / 2 - b.A)); c.arc(px(b.n - 1), yb, b.Lf, Math.PI / 2 - b.A, Math.PI / 2);
			c.strokeStyle = teinte(b.h + 90, 80, 70, 0.1); c.lineWidth = 2; c.setLineDash([3, 10]); c.stroke(); c.setLineDash([]);
			// le reflet au sol
			lueur(c, b.h + t * 6, b.x, bas, (droite - gauche) * 0.45, 0.12, 0.05);
			// les fils
			c.globalCompositeOperation = 'source-over';
			c.strokeStyle = 'rgba(225,230,255,0.42)'; c.lineWidth = 1.6;
			c.beginPath();
			for (let i = 0; i < b.n; i++) { const [x, y] = pos(i, t); c.moveTo(px(i) - b.rb * 0.55, yb); c.lineTo(x, y); c.moveTo(px(i) + b.rb * 0.55, yb); c.lineTo(x, y); }
			c.stroke();
			// les traînées des billes qui volent
			for (let i = 0; i < b.n; i++) if (i < e.k || i >= b.n - e.k) traine(c, (tt) => pos(i, tt), t, 0.22, hi(i), b.rb * 0.8, 12, 4, 0.4);
			// le choc, et l'onde qui traverse les billes du milieu
			const dtc = mod(e.u, Math.PI) / (TAU / b.P), ex = Math.exp(-dtc / 0.1), aGauche = mod(e.u, TAU) < Math.PI;
			// le reflet des billes dans le sol brillant
			c.globalCompositeOperation = 'source-over';
			for (let i = 0; i < b.n; i++) { const [x, y] = pos(i, t), yr = 2 * bas - y; c.globalAlpha = 0.13; c.drawImage(bille(hq(hi(i)), 48, 50), x - b.rb, yr - b.rb, b.rb * 2, b.rb * 2); }
			c.globalAlpha = 1;
			for (let i = 0; i < b.n; i++) {
				const [x, y] = pos(i, t);
				perle(c, hi(i), x, y, b.rb, 0.45);
				if (i >= e.k && i < b.n - e.k) {
					const rang = aGauche ? i - e.k : b.n - e.k - 1 - i, ei = Math.exp(-Math.max(0, dtc - rang * 0.018) / 0.07);
					if (ei > 0.02) { c.globalCompositeOperation = 'lighter'; lueur(c, hi(i), x, y, b.rb * 1.6, 0.6 * ei, 0.3); }
				}
			}
			if (ex > 0.02) {
				const xc = aGauche ? px(e.k - 1) + b.rb : px(b.n - e.k) - b.rb;
				c.globalCompositeOperation = 'lighter'; lueur(c, b.h + 40, xc, yb + b.Lf, b.rb * (1.2 + 2 * ex), 0.9 * ex, 0.3);
			}
			c.globalCompositeOperation = 'source-over';
		}
	},
};

/* ---------- 7. Le serpent de billes ---------- */
const serpentDeBilles: Motif = {
	id: 'serpent-de-billes',
	nom: 'Le serpent de billes',
	reglages: (r) => {
		const [a, b] = parmi(r, [[3, 2], [2, 3], [5, 4], [4, 3], [3, 4], [5, 3], [1, 2], [3, 1]]);
		const Ax = entre(r, 395, 440), Ay = entre(r, 360, 400), d0 = entre(r, 0, TAU);
		let moy = 0;
		for (let i = 0; i < 400; i++) { const s = (i / 400) * TAU; moy += Math.hypot(Ax * a * Math.cos(a * s + d0), Ay * b * Math.cos(b * s)) / 400; }
		const rTete = entre(r, 20, 26), rQueue = entre(r, 6, 9), N = entier(r, 26, 40);
		return {a, b, Ax, Ay, d0, dd: entre(r, 0.03, 0.07) * signe(r), v: entre(r, 330, 450) / moy, gap: (entre(r, 0.55, 0.75) * (rTete + rQueue)) / moy, rTete, rQueue, N,
			nb: parmi(r, [1, 2, 2, 3]), h0: entre(r, 0, 360), span: entre(r, 120, 300) * signe(r), ondule: entre(r, 6, 14)};
	},
	dessiner: (c, t, p) => {
		const d = p.d0 + p.dd * t;
		const chemin = (s: number): [number, number] => [CX + p.Ax * Math.sin(p.a * s + d), CY + p.Ay * Math.sin(p.b * s)];
		c.globalCompositeOperation = 'lighter';
		// la piste, à peine visible
		c.beginPath();
		for (let i = 0; i <= 500; i++) { const [x, y] = chemin((i / 500) * TAU); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
		c.lineJoin = 'round';
		traitLumineux(c, (a) => teinte(p.h0 + t * 10, 70, 65, a * 0.16), 1.5);
		for (let k = 0; k < p.nb; k++) {
			const corps: [number, number, number, number][] = [];
			for (let i = 0; i < p.N; i++) {
				const s = p.v * t - i * p.gap + (k * TAU) / p.nb, [x, y] = chemin(s), [x1, y1] = chemin(s + 0.002), [x2, y2] = chemin(s - 0.002);
				const nx = -(y1 - y2), ny = x1 - x2, nl = Math.hypot(nx, ny) || 1, o = p.ondule * Math.sin(i * 0.45 - t * 7) * (i / p.N);
				const r = p.rQueue + (p.rTete - p.rQueue) * Math.pow(1 - i / (p.N - 1), 0.8);
				corps.push([x + (nx / nl) * o, y + (ny / nl) * o, r, p.h0 + k * 120 + (p.span * i) / p.N + t * 12]);
			}
			c.globalCompositeOperation = 'lighter';
			for (const [x, y, r, h] of corps) lueur(c, h, x, y, r * 2.6, 0.35, 0.12);
			lueur(c, corps[0][3], corps[0][0], corps[0][1], p.rTete * 4.5, 0.5, 0.1);
			c.globalCompositeOperation = 'source-over';
			for (let i = p.N - 1; i >= 0; i--) { const [x, y, r, h] = corps[i]; c.drawImage(bille(hq(h), 48, 58), x - r, y - r, r * 2, r * 2); }
		}
		c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 8. La danse des billes ---------- */
type Pas = {dest: number[]; mode: number[]; dir: number[]};
const danseDesBilles: Motif = {
	id: 'danse-des-billes',
	nom: 'La danse des billes',
	reglages: (r) => {
		const cercle = r() < 0.65;
		const cols = parmi(r, [3, 4]), rows = 3;
		return {cercle, N: cercle ? entier(r, 6, 10) : cols * rows, cols, rows, R: entre(r, 310, 360), esp: cols === 4 ? entre(r, 215, 235) : entre(r, 240, 265),
			rayon: entre(r, 30, 40), tau: entre(r, 1.2, 1.7), h0: entre(r, 0, 360), span: parmi(r, [360, 360, 240]), g: entre(r, 0, 1000), rot: entre(r, 0.04, 0.09) * signe(r)};
	},
	dessiner: (c, t, p) => {
		const N = p.N, T0 = t + 120;
		const voisins = (a: number) => { const cl = a % p.cols, rw = Math.floor(a / p.cols), v: number[] = []; if (cl > 0) v.push(a - 1); if (cl < p.cols - 1) v.push(a + 1); if (rw > 0) v.push(a - p.cols); if (rw < p.rows - 1) v.push(a + p.cols); return v; };
		// le pas de danse du créneau j (le même à chaque fois : tiré d'un hasard fixe)
		const pas = (j: number): Pas => {
			const hs = (k: number) => hasard(p.g + j * 7.31 + k * 1.917);
			const dest = Array.from({length: N}, (_, i) => i), mode = new Array(N).fill(0), dir = new Array(N).fill(1), type = hs(0), sg = hs(3) < 0.5 ? -1 : 1;
			if (p.cercle && type < 0.3) {
				const k = (hs(1) < 0.65 ? 1 : 2) * (hs(2) < 0.5 ? -1 : 1);
				for (let i = 0; i < N; i++) { dest[i] = mod(i + k, N); mode[i] = 2; dir[i] = k; }
			} else if (type < 0.45) {
				for (let i = 0; i < N; i++) if (i !== N - 1 - i) { dest[i] = N - 1 - i; mode[i] = 1; dir[i] = sg; }
			} else {
				const ordre = Array.from({length: N}, (_, i) => i).sort((x, y) => hs(10 + x) - hs(10 + y)), libre = new Array(N).fill(true);
				let paires = 1 + Math.floor(hs(4) * Math.floor(N / 2));
				for (const a of ordre) {
					if (!paires || !libre[a]) continue;
					const choix = (p.cercle ? ordre : voisins(a)).filter((b) => b !== a && libre[b]);
					if (!choix.length) continue;
					const b = choix[Math.floor(hs(30 + a) * choix.length) % choix.length];
					libre[a] = libre[b] = false; dest[a] = b; dest[b] = a; mode[a] = mode[b] = 1; dir[a] = dir[b] = sg; paires--;
				}
			}
			return {dest, mode, dir};
		};
		const j = Math.max(1, Math.floor(T0 / p.tau));
		// qui est où au début des créneaux j - 1 et j
		let occ = Array.from({length: N}, (_, i) => i), occAvant = occ, pasAvant = pas(0);
		for (let jj = 0; jj < j; jj++) {
			const ps = pas(jj), n2 = new Array(N);
			for (let a = 0; a < N; a++) n2[ps.dest[a]] = occ[a];
			occAvant = occ; pasAvant = ps; occ = n2;
		}
		const pasJ = pas(j);
		// les places respirent doucement (le décor ne s'arrête jamais, même entre deux pas)
		const place = (a: number, tt: number): [number, number] => {
			const resp = 1 + 0.035 * Math.sin(tt * 1.3 + (2 * TAU * a) / N);
			if (p.cercle) { const an = -Math.PI / 2 + (a * TAU) / N + p.rot * tt; return [CX + p.R * resp * Math.cos(an), CY + p.R * resp * Math.sin(an)]; }
			const ro = 0.09 * Math.sin(tt * 0.21), x = ((a % p.cols) - (p.cols - 1) / 2) * p.esp * resp, y = (Math.floor(a / p.cols) - (p.rows - 1) / 2) * p.esp * resp;
			return [CX + x * Math.cos(ro) - y * Math.sin(ro), CY + x * Math.sin(ro) + y * Math.cos(ro)];
		};
		const pos = (ball: number, tt: number): Pt => {
			const jt = Math.floor((tt + 120) / p.tau), avant = jt < j, o = avant ? occAvant : occ, ps = avant ? pasAvant : pasJ, j0 = avant ? j - 1 : j;
			const a = o.indexOf(ball), b = ps.dest[a], u = doux((tt + 120 - j0 * p.tau) / (p.tau * 0.86));
			const Pa = place(a, tt);
			if (ps.mode[a] === 0 || u <= 0) return Pa;
			if (ps.mode[a] === 2) {
				const an = -Math.PI / 2 + ((a + ps.dir[a] * u) * TAU) / N + p.rot * tt, R = p.R * (1 + 0.035 * Math.sin(tt * 1.3 + (2 * TAU * (a + ps.dir[a] * u)) / N) + 0.14 * Math.sin(Math.PI * u));
				return [CX + R * Math.cos(an), CY + R * Math.sin(an)];
			}
			const Pb = place(b, tt), mx = (Pa[0] + Pb[0]) / 2, my = (Pa[1] + Pb[1]) / 2, vx = Pa[0] - mx, vy = Pa[1] - my, an = Math.PI * u * ps.dir[a];
			return [mx + vx * Math.cos(an) - vy * Math.sin(an), my + vx * Math.sin(an) + vy * Math.cos(an)];
		};
		const hb = (ball: number) => p.h0 + (p.span * ball) / N + t * 5;
		c.globalCompositeOperation = 'lighter';
		// les places, et le cercle (ou la grille) qui les relie
		if (p.cercle) { c.beginPath(); c.arc(CX, CY, p.R, 0, TAU); traitLumineux(c, (a) => teinte(p.h0 + t * 5, 50, 70, a * 0.18), 1.4); }
		for (let a = 0; a < N; a++) { const [x, y] = place(a, t); c.beginPath(); c.arc(x, y, p.rayon * 1.35, 0, TAU); c.strokeStyle = teinte(p.h0 + 200 + t * 5, 50, 75, 0.16); c.lineWidth = 2; c.stroke(); }
		for (let ball = 0; ball < N; ball++) traine(c, (tt) => pos(ball, tt), t, 0.6, hb(ball), p.rayon * 0.85, 24, 8, 0.6);
		const souffle = 1 + 0.05 * Math.sin(t * 3);
		for (let ball = 0; ball < N; ball++) { const [x, y] = pos(ball, t); perle(c, hb(ball), x, y, p.rayon * souffle, 0.75); }
		c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 9. La fontaine ---------- */
const fontaine: Motif = {
	id: 'fontaine',
	nom: 'La fontaine de lumière',
	reglages: (r) => {
		const nj = parmi(r, [1, 2, 3, 3]), g = 1500, haut = entre(r, 700, 770), h0 = entre(r, 0, 360), dh = entre(r, 40, 140) * signe(r);
		const base = nj === 1 ? [{x: CX, a: 0}] : nj === 2 ? (r() < 0.5 ? [{x: CX - 190, a: 0.2}, {x: CX + 190, a: -0.2}] : [{x: CX - 120, a: -0.14}, {x: CX + 120, a: 0.14}])
			: [{x: CX, a: 0}, {x: CX - 340, a: entre(r, 0.24, 0.32)}, {x: CX + 340, a: -entre(r, 0.24, 0.32)}];
		// la hauteur la plus haute (au sommet du souffle) reste dans l'image
		const jets = base.map((j, i) => { const prof = entre(r, 0.1, 0.2); return {...j, V: Math.sqrt(2 * g * haut * (i ? entre(r, 0.75, 0.9) : 1)) / (1 + prof), taux: nj === 1 ? 230 : 165 / nj + 25, ecart: nj === 1 ? entre(r, 0.13, 0.22) : entre(r, 0.035, 0.08), Pp: entre(r, 3, 6), prof, ph: entre(r, 0, TAU), bal: nj === 1 ? entre(r, 0.02, 0.05) : entre(r, 0.03, 0.1), h: h0 + i * dh, var: nj === 1 ? 110 : 30}; });
		return {jets, g, bassin: 850, buse: 838, defile: entre(r, 8, 25) * signe(r), taille: entre(r, 11, 15)};
	},
	dessiner: (c, t, p) => {
		const g = p.g;
		c.globalCompositeOperation = 'lighter';
		// l'eau du bassin
		const eau = c.createLinearGradient(0, p.bassin, 0, H);
		eau.addColorStop(0, teinte(p.jets[0].h + t * p.defile, 80, 45, 0.22)); eau.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = eau; c.fillRect(0, p.bassin, L, H - p.bassin);
		c.beginPath(); c.moveTo(30, p.bassin); c.lineTo(L - 30, p.bassin);
		traitLumineux(c, (a) => teinte(p.jets[0].h + t * p.defile, 80, 68, a * 0.6), 2);
		for (const [J, jet] of (p.jets as any[]).entries()) {
			const vie = (jet.V * 1.25 + Math.sqrt((jet.V * 1.25) ** 2 + 2 * g * (p.bassin - p.buse))) / g;
			const k0 = Math.floor((t - vie - 0.8) * jet.taux), k1 = Math.floor(t * jet.taux) + 1;
			lueur(c, jet.h + t * p.defile, jet.x, p.buse, 46 + 8 * Math.sin(t * 5), 0.7, 0.25);
			for (let k = k0; k <= k1; k++) {
				const hs = (q: number) => hasard(k * 1.37 + J * 91.7 + q * 13.1);
				const tb = (k + (hs(0) - 0.5) * 0.8) / jet.taux, tau = t - tb;
				if (tau < 0) continue;
				const f = 1 + jet.prof * Math.sin((TAU * tb) / jet.Pp + jet.ph), V = jet.V * f * (0.93 + 0.07 * hs(1));
				const an = jet.a + jet.bal * Math.sin(tb * 0.9 + jet.ph) + (hs(2) - 0.5) * jet.ecart * 2, vx = V * Math.sin(an), vy = V * Math.cos(an);
				const tSol = (vy + Math.sqrt(vy * vy + 2 * g * (p.bassin - p.buse))) / g, h = jet.h + tb * p.defile + (hs(3) - 0.5) * jet.var;
				if (tau > tSol) {
					// la goutte retombe : une petite onde, et deux éclaboussures
					const dt = tau - tSol;
					if (dt > 0.7) continue;
					const xs = jet.x + vx * tSol;
					if (k % 3 === 0) { c.beginPath(); c.ellipse(xs, p.bassin + 4, 8 + 70 * dt, 2 + 12 * dt, 0, 0, TAU); c.strokeStyle = teinte(h, 90, 70, 0.35 * (1 - dt / 0.7)); c.lineWidth = 1.5; c.stroke(); }
					if (k % 2 === 0 && dt < 0.42) for (const sg of [-1, 1]) {
						const ux = sg * (50 + 70 * hs(4)), uy = 190 + 140 * hs(5), x = xs + ux * dt, y = p.bassin - uy * dt + 0.5 * g * dt * dt;
						if (y <= p.bassin + 2) lueur(c, h, x, y, 7, 0.7, 0.3);
					}
					continue;
				}
				const pos = (u: number) => [jet.x + vx * u, p.buse - vy * u + 0.5 * g * u * u];
				for (let q = 3; q >= 1; q--) { const u = tau - q * 0.028; if (u < 0) continue; const [x, y] = pos(u); lueur(c, h, x, y, p.taille * (1 - q * 0.18), 0.35 * (1 - q / 4), 0.25); }
				const [x, y] = pos(tau);
				lueur(c, h, x, y, p.taille, 0.95, 0.28);
				// son reflet dans l'eau
				if (y > p.bassin - 220) lueur(c, h, x, 2 * p.bassin - y + 10, p.taille * 0.9, 0.12 * (1 - (p.bassin - y) / 220), 0.2);
			}
		}
		c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 10. Le jongleur ---------- */
// des figures de jonglage valides (notation « siteswap » : la hauteur de chaque lancer, en temps)
const FIGURES = [[3], [4], [5], [5], [7], [7], [4, 4, 1], [5, 3, 1], [5, 3, 4], [7, 4, 1], [6, 4, 5], [5, 5, 0, 5, 0], [7, 5, 6], [6, 6, 3]];
const jongleur: Motif = {
	id: 'jongleur',
	nom: 'Le jongleur de lumière',
	reglages: (r) => {
		const deux = r() < 0.35, h0 = entre(r, 0, 360), span = entre(r, 200, 360);
		const js = (deux ? [CX - 255, CX + 255] : [CX]).map((x, i) => {
			const fig = parmi(r, FIGURES), smax = Math.max(...fig), n = fig.reduce((a, b) => a + b, 0) / fig.length, b = smax >= 6 ? entre(r, 0.19, 0.23) : entre(r, 0.25, 0.31), d = entre(r, 0.45, 0.6);
			const haut = deux ? 620 : 700, Tf = (smax - d) * b;
			return {x, fig, smax, n, b, d, g: (8 * haut) / (Tf * Tf), ecart: deux ? entre(r, 92, 110) : entre(r, 215, 255), h: h0 + i * 150, off: entre(r, 0, 5), rb: deux ? 15 : 20};
		});
		return {js, yMain: 815, span};
	},
	dessiner: (c, t, p) => {
		for (const J of p.js) {
			const T0 = t + 60 + J.off, b = J.b, d = J.d, fig = J.fig as number[], len = fig.length;
			// qui lance quelle balle : on rejoue la figure depuis le début (quelques centaines de lancers, très rapide)
			const jMax = Math.floor(T0 / b) + 2, ids = new Int32Array(jMax + 1).fill(-1), arrive = new Int32Array(jMax + J.smax + 2).fill(-1);
			let neuve = 0;
			for (let j = 0; j <= jMax; j++) { const s = fig[j % len]; if (!s) continue; const id = arrive[j] >= 0 ? arrive[j] : neuve++; ids[j] = id; arrive[j + s] = id; }
			const mainX = (m: number) => J.x + (m === 0 ? J.ecart : -J.ecart), dedans = (m: number) => mainX(m) + (m === 0 ? -0.38 : 0.38) * J.ecart, dehors = (m: number) => mainX(m) + (m === 0 ? 0.38 : -0.38) * J.ecart;
			// chaque main fait une boucle : elle lance au-dedans, remonte au-dehors, rattrape et creuse vers le dedans
			const main = (m: number, tt: number): [number, number] => {
				const ph = mod(tt / b - m, 2);
				if (ph < 2 - d) { const w = doux(ph / (2 - d)); return [dedans(m) + (dehors(m) - dedans(m)) * w, p.yMain - 34 * Math.sin(Math.PI * w)]; }
				const w = (ph - (2 - d)) / d; return [dehors(m) + (dedans(m) - dehors(m)) * w, p.yMain + 40 * Math.sin(Math.PI * w)];
			};
			const vol = (s: number, m0: number, tau: number): [number, number] => {
				const Tf = (s - d) * b, x0 = dedans(m0), x1 = dehors((m0 + s) % 2), u = tau / Tf;
				return [x0 + (x1 - x0) * u, p.yMain - 10 * u - 0.5 * J.g * tau * (Tf - tau)];
			};
			const pos = (id: number, tt: number): Pt | null => {
				const T = tt + 60 + J.off, k = Math.floor(T / b);
				for (let j = Math.max(0, k - J.smax); j <= Math.min(k, jMax); j++) {
					const s = fig[j % len];
					if (!s || ids[j] !== id || T < j * b || T >= (j + s) * b) continue;
					const tau = T - j * b;
					if (s === 2 || tau >= (s - d) * b) return main((j + s) % 2, tt);
					return vol(s, j % 2, tau);
				}
				return null;
			};
			const hb = (id: number) => J.h + (p.span * (id % J.n)) / J.n + t * 8;
			c.globalCompositeOperation = 'lighter';
			// les arcs de tous les lancers de la figure, à peine visibles : le dessin du jonglage
			c.lineCap = 'round';
			for (const s of new Set(fig)) for (const m of [0, 1]) {
				if (s < 1 || s === 2) continue;
				c.beginPath();
				for (let q = 0; q <= 40; q++) { const [x, y] = vol(s, m, ((s - d) * b * q) / 40); if (q) c.lineTo(x, y); else c.moveTo(x, y); }
				c.strokeStyle = teinte(J.h + s * 40 + t * 8, 80, 65, 0.15); c.lineWidth = 2; c.stroke();
			}
			for (let id = 0; id < neuve; id++) traine(c, (tt) => pos(id, tt), t, 0.5, hb(id), J.rb * 0.75, 24, 8, 0.7);
			// l'éclat de chaque balle rattrapée
			const k = Math.floor(T0 / b);
			for (let j = Math.max(0, k - J.smax - 1); j <= k; j++) {
				const s = fig[j % len];
				if (!s || s === 2) continue;
				const dt = T0 - (j + s - d) * b;
				if (dt < 0 || dt > 0.3) continue;
				const e = Math.exp(-dt / 0.08);
				lueur(c, hb(ids[j]), dehors((j + s) % 2), p.yMain - 10, J.rb * (1.5 + 2.5 * e), 0.8 * e, 0.2);
			}
			// les mains : deux coupes de lumière qui tournent
			for (const m of [0, 1]) {
				const [x, y] = main(m, t);
				lueur(c, J.h + 200 + t * 8, x, y + 14, J.rb * 3, 0.25, 0.1);
				c.beginPath(); c.arc(x, y + 4, J.rb * 1.6, Math.PI * 0.12, Math.PI * 0.88);
				traitLumineux(c, (a) => teinte(J.h + 200 + t * 8, 50, 80, a * 0.7), 2.6);
			}
			for (let id = 0; id < neuve; id++) { const q = pos(id, t); if (q) perle(c, hb(id), q[0], q[1], J.rb, 0.85); }
		}
		c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 11. L'atome ---------- */
const atome: Motif = {
	id: 'atome',
	nom: "L'atome",
	reglages: (r) => {
		const classique = r() < 0.55, nOrb = classique ? parmi(r, [3, 3, 4, 5]) : entier(r, 3, 5), Rc = entre(r, 320, 360), psi0 = entre(r, 0, TAU), incl = entre(r, 1.12, 1.32), h0 = entre(r, 0, 360);
		const orbites = Array.from({length: nOrb}, (_, i) => ({
			R: classique ? Rc : entre(r, 200, 350), psi: classique ? psi0 + (i * Math.PI) / nOrb : entre(r, 0, TAU), incl: classique ? incl : entre(r, 0.6, 1.4),
			n: parmi(r, [1, 1, 2]), w: entre(r, 1.3, 2.4) * signe(r), ph: entre(r, 0, TAU), h: h0 + (i * 360) / nOrb * entre(r, 0.3, 0.6), osc: entre(r, 0, TAU),
		}));
		const nN = entier(r, 9, 16);
		return {orbites, dpsi: entre(r, 0.04, 0.1) * signe(r), nN, Rn: entre(r, 46, 58), hP: h0 + entre(r, 150, 210), hN: h0 + entre(r, 230, 300), sorte: Array.from({length: nN}, () => r() < 0.5), etoiles: tirerEtoiles(r, 90)};
	},
	dessiner: (c, t, p) => {
		etoiles(c, p.etoiles, t);
		const F = 1900;
		const proj = (x: number, y: number, z: number): [number, number, number, number] => { const s = F / (F - z); return [CX + x * s, CY + y * s, z, s]; };
		const point = (o: any, th: number, tt: number) => {
			const psi = o.psi + p.dpsi * tt, i = o.incl + 0.12 * Math.sin(0.23 * tt + o.osc), cp = Math.cos(psi), sp = Math.sin(psi), ci = Math.cos(i), si = Math.sin(i);
			const a = o.R * Math.cos(th), b = o.R * Math.sin(th);
			return proj(a * cp - b * sp * ci, a * sp + b * cp * ci, b * si);
		};
		const elec = (o: any, e: number, tt: number) => point(o, o.ph + (e * TAU) / o.n + o.w * tt, tt);
		c.globalCompositeOperation = 'lighter';
		// les ondes qui partent du noyau
		for (const dec of [0, 0.5]) {
			const f = fract(t / 3 + dec);
			c.beginPath(); c.arc(CX, CY, 60 + 420 * f, 0, TAU); c.strokeStyle = teinte(p.hP + t * 6, 80, 65, 0.16 * (1 - f)); c.lineWidth = 2 + 4 * (1 - f); c.stroke();
		}
		// les orbites : la moitié de derrière plus pâle que celle de devant
		const anneaux = (devant: boolean) => {
			for (const o of p.orbites) {
				c.beginPath();
				let avant = point(o, 0, t);
				for (let q = 1; q <= 72; q++) {
					const pt = point(o, (q / 72) * TAU, t);
					if ((avant[2] + pt[2] >= 0) === devant) { c.moveTo(avant[0], avant[1]); c.lineTo(pt[0], pt[1]); }
					avant = pt;
				}
				traitLumineux(c, (a) => teinte(o.h + t * 6, 90, 65, a * (devant ? 0.7 : 0.25)), 2);
			}
		};
		anneaux(false);
		for (const o of p.orbites) for (let e = 0; e < o.n; e++) traine(c, (tt) => elec(o, e, tt), t, 0.7, o.h + t * 6, 11, 28, 7, 0.75);
		const objets: [number, () => void][] = [];
		for (const o of p.orbites) for (let e = 0; e < o.n; e++) {
			const [x, y, z, s] = elec(o, e, t);
			objets.push([z, () => perle(c, o.h + t * 6, x, y, 14 * s * s, 0.6 + 0.4 * s)]);
		}
		objets.push([0, () => {
			// le noyau qui respire
			const souffle = 1 + 0.07 * Math.sin(t * 2.3), Rn = p.Rn * souffle;
			c.globalCompositeOperation = 'lighter';
			lueur(c, p.hP + t * 6, CX, CY, 200 * souffle, 0.35, 0.06);
			lueur(c, p.hN + t * 6, CX, CY, 95 * souffle, 0.6, 0.15);
			const a1 = t * 0.6, a2 = t * 0.37, bs: [number, number, number, number][] = [];
			for (let k = 0; k < p.nN; k++) {
				const y = 1 - (2 * (k + 0.5)) / p.nN, rr = Math.sqrt(1 - y * y), ph = k * 2.39996;
				let x = rr * Math.cos(ph), z = rr * Math.sin(ph);
				[x, z] = [x * Math.cos(a1) - z * Math.sin(a1), x * Math.sin(a1) + z * Math.cos(a1)];
				const y2 = y * Math.cos(a2) - z * Math.sin(a2), z2 = y * Math.sin(a2) + z * Math.cos(a2);
				bs.push([x * Rn, y2 * Rn, z2, p.sorte[k] ? p.hP : p.hN]);
			}
			bs.sort((u, v) => u[2] - v[2]);
			c.globalCompositeOperation = 'source-over';
			for (const [x, y, z, h] of bs) { const r = p.Rn * 0.5 * (1 + 0.15 * z); c.drawImage(bille(hq(h + t * 6), 48, 54 + 10 * z), CX + x - r, CY + y - r, r * 2, r * 2); }
		}]);
		objets.sort((u, v) => u[0] - v[0]);
		for (const [z, f] of objets) if (z < 0) f();
		for (const [z, f] of objets) if (z === 0) f();
		c.globalCompositeOperation = 'lighter';
		anneaux(true);
		for (const [z, f] of objets) if (z > 0) f();
		c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 12. L'essaim ---------- */
const essaim: Motif = {
	id: 'essaim',
	nom: "L'essaim",
	reglages: (r) => {
		const forme = parmi(r, ['noeud', 'noeud', 'huit']), [pp, qq] = parmi(r, [[2, 3], [3, 2], [2, 5], [3, 4], [3, 5], [5, 2], [4, 3]]);
		const nF = entier(r, 2, 4), nD = entier(r, 170, 240), h0 = entre(r, 0, 360), dh = entre(r, 60, 150) * signe(r);
		const vols = Array.from({length: nF}, (_, f) => {
			const u = new Float32Array(nD), ro = new Float32Array(nD), al = new Float32Array(nD), be = new Float32Array(nD), w = new Float32Array(nD);
			for (let i = 0; i < nD; i++) { u[i] = entre(r, -0.5, 0.5); ro[i] = Math.pow(r(), 0.5) * entre(r, 28, 62) * Math.sqrt(Math.max(0.08, 1 - 4 * u[i] * u[i])); al[i] = entre(r, 0, TAU); be[i] = entre(r, 0, TAU); w[i] = entre(r, 0.8, 2.6) * signe(r); }
			return {u, ro, al, be, w, ph: (f * TAU) / nF + entre(r, -0.3, 0.3), etale: entre(r, 0.6, 1.2) / (forme === 'noeud' ? pp * 0.75 : 1), h: h0 + f * dh};
		});
		return {forme, pp, qq, R0: entre(r, 225, 250), R1: entre(r, 85, 112), vols, nD, vit: entre(r, 0.14, 0.24) * signe(r), tilt: entre(r, 0.35, 0.9), ry: entre(r, 0.05, 0.11) * signe(r), ry0: entre(r, 0, TAU)};
	},
	dessiner: (c, t, p) => {
		const F = 2400;
		const courbe = (ph: number): [number, number, number] => {
			if (p.forme === 'huit') return [420 * Math.sin(ph), 600 * Math.sin(ph) * Math.cos(ph), 180 * Math.cos(ph)];
			const rr = p.R0 + p.R1 * Math.cos(p.qq * ph);
			return [rr * Math.cos(p.pp * ph), rr * Math.sin(p.pp * ph), p.R1 * Math.sin(p.qq * ph)];
		};
		const a = p.ry0 + p.ry * t, ca = Math.cos(a), sa = Math.sin(a), tl = p.forme === 'huit' ? 0.25 * Math.sin(t * 0.13) : p.tilt + 0.15 * Math.sin(t * 0.11), ct = Math.cos(tl), st = Math.sin(tl);
		const vue = (x: number, y: number, z: number): [number, number, number] => {
			// on tourne autour de l'axe vertical, puis on penche
			const x1 = x * ca + z * sa, z1 = -x * sa + z * ca, y1 = y * ct - z1 * st, z2 = y * st + z1 * ct, s = F / (F - z2);
			return [CX + x1 * s, CY + y1 * s, s];
		};
		c.globalCompositeOperation = 'lighter';
		// la piste du vol, très pâle
		c.beginPath();
		for (let i = 0; i <= 360; i++) { const [x, y, z] = courbe((i / 360) * TAU), [X, Y] = vue(x, y, z); if (i) c.lineTo(X, Y); else c.moveTo(X, Y); }
		c.lineJoin = 'round';
		traitLumineux(c, (al) => teinte(p.vols[0].h + t * 8, 60, 70, al * 0.1), 1.4);
		const dot = (V: any, i: number, tt: number): [number, number, number] => {
			const ph = V.ph + p.vit * tt + V.etale * V.u[i] * (1 + 0.25 * Math.sin(0.5 * tt + V.ph)) + 0.03 * Math.sin(V.w[i] * tt + V.al[i]);
			const [x, y, z] = courbe(ph), aa = V.al[i] + V.w[i] * tt, bb = V.be[i] + 0.7 * V.w[i] * tt, ro = V.ro[i] * (0.8 + 0.3 * Math.sin(tt * 0.9 + V.u[i] * 6));
			return vue(x + ro * Math.cos(aa) * Math.cos(bb), y + ro * Math.sin(aa) * Math.cos(bb), z + ro * Math.sin(bb));
		};
		for (const V of p.vols) {
			const h = V.h + t * 8, pts: [number, number, number][] = [];
			c.beginPath();
			for (let i = 0; i < p.nD; i++) {
				const q = dot(V, i, t), q0 = dot(V, i, t - 0.09);
				c.moveTo(q0[0], q0[1]); c.lineTo(q[0], q[1]); pts.push(q);
			}
			c.lineCap = 'round'; c.strokeStyle = teinte(h, 100, 66, 0.45); c.lineWidth = 2.6; c.stroke();
			for (let i = 0; i < p.nD; i++) { const [x, y, s] = pts[i]; lueur(c, h + V.u[i] * 60, x, y, 13 * s * s, 0.6 + 0.5 * (s - 0.9), 0.3); }
		}
		c.globalCompositeOperation = 'source-over';
	},
};

export const MOTIFS_B: Motif[] = [orbites, cercleDePerles, pointsSurDroites, billardLumineux, billardTournant, berceauDeNewton, serpentDeBilles, danseDesBilles, fontaine, jongleur, atome, essaim];
