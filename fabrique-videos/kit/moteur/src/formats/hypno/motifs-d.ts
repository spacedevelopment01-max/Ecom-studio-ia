// Famille D : le satisfaisant et le mécanique (tris, engrenages, dominos, sablier, bocal, tissage, cubes, bulles…).
// Tout ce qui « avance » (un tri, un remplissage, une chute) est recalculé à chaque image depuis le temps seul : on rejoue
// les étapes depuis un départ fixe (tiré de la graine), donc l'image de la seconde t ne dépend jamais des images d'avant.
import {CX, CY, H, L, PALETTES, TAU, borne, doux, entier, entre, fract, halo, hasard, parmi, poserBille, poserHalo, rngDe, signe, teinte, traitLumineux, type Motif, type Rng} from './outils';

/* ---------- petits outils de la famille ---------- */

/** la teinte (0–360) d'une couleur « #rrggbb » */
function teinteHex(hex: string): number {
	const n = parseInt(hex.slice(1), 16), r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
	const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m;
	if (!d) return 0;
	const h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
	return (h * 60 + 360) % 360;
}
/** des teintes qui vont ensemble : une palette de Clap, dans un ordre tiré au hasard */
function teintesPalette(r: Rng, nb: number): number[] {
	const pal = parmi(r, PALETTES).map(teinteHex), dep = Math.floor(r() * pal.length), pas = r() < 0.5 ? 1 : pal.length - 1;
	return Array.from({length: nb}, (_, i) => pal[(dep + i * pas) % pal.length]);
}
const modulo = (a: number, n: number) => ((a % n) + n) % n;
/** un mélange fixe de 0…n-1 (jamais déjà trié) */
function melange(n: number, graine: number): number[] {
	const r = rngDe(graine), a = Array.from({length: n}, (_, i) => i);
	for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const x = a[i]; a[i] = a[j]; a[j] = x; }
	if (a.every((v, i) => v === i)) { const x = a[0]; a[0] = a[n - 1]; a[n - 1] = x; }
	return a;
}

/* ---------- les tris : la liste des échanges, rejouée à chaque image ---------- */

/** les échanges (i, j, i, j, …) que fait l'algorithme `algo` pour trier `depart` */
function operationsDeTri(algo: string, depart: number[]): number[] {
	const a = depart.slice(), n = a.length, ops: number[] = [];
	const ech = (i: number, j: number) => { if (i === j) return; const x = a[i]; a[i] = a[j]; a[j] = x; ops.push(i, j); };
	if (algo === 'bulle') {
		for (let f = n - 1; f > 0; f--) { let fait = false; for (let i = 0; i < f; i++) if (a[i] > a[i + 1]) { ech(i, i + 1); fait = true; } if (!fait) break; }
	} else if (algo === 'cocktail') {
		let g = 0, d = n - 1, fait = true;
		while (fait && g < d) {
			fait = false;
			for (let i = g; i < d; i++) if (a[i] > a[i + 1]) { ech(i, i + 1); fait = true; }
			d--;
			for (let i = d; i > g; i--) if (a[i - 1] > a[i]) { ech(i - 1, i); fait = true; }
			g++;
		}
	} else if (algo === 'insertion') {
		for (let i = 1; i < n; i++) for (let j = i; j > 0 && a[j - 1] > a[j]; j--) ech(j - 1, j);
	} else if (algo === 'selection') {
		for (let i = 0; i < n - 1; i++) { let m = i; for (let j = i + 1; j < n; j++) if (a[j] < a[m]) m = j; ech(i, m); }
	} else if (algo === 'shell') {
		const ecarts: number[] = []; let g = n;
		do { g = Math.max(1, Math.floor(g / 2.2)); ecarts.push(g); } while (g > 1);
		for (const e of ecarts) for (let i = e; i < n; i++) for (let j = i; j >= e && a[j - e] > a[j]; j -= e) ech(j - e, j);
	} else if (algo === 'peigne') {
		let e = n, fini = false;
		while (!fini) { e = Math.max(1, Math.floor(e / 1.3)); fini = e === 1; for (let i = 0; i + e < n; i++) if (a[i] > a[i + e]) { ech(i, i + e); fini = false; } }
	} else if (algo === 'rapide') {
		const pile: [number, number][] = [[0, n - 1]];
		while (pile.length) {
			const [lo, hi] = pile.pop()!;
			if (lo >= hi) continue;
			const piv = a[hi]; let i = lo;
			for (let j = lo; j < hi; j++) if (a[j] < piv) { ech(i, j); i++; }
			ech(i, hi);
			pile.push([i + 1, hi], [lo, i - 1]);
		}
	} else if (algo === 'tas') {
		const descend = (i: number, fin: number) => {
			for (;;) { let m = i; const g2 = 2 * i + 1, d2 = g2 + 1; if (g2 < fin && a[g2] > a[m]) m = g2; if (d2 < fin && a[d2] > a[m]) m = d2; if (m === i) return; ech(i, m); i = m; }
		};
		for (let i = (n >> 1) - 1; i >= 0; i--) descend(i, n);
		for (let fin = n - 1; fin > 0; fin--) { ech(0, fin); descend(0, fin); }
	} else {
		// pair-impair : des vagues d'échanges voisins
		let fait = true;
		while (fait) { fait = false; for (const dep of [1, 0]) for (let i = dep; i + 1 < n; i += 2) if (a[i] > a[i + 1]) { ech(i, i + 1); fait = true; } }
	}
	return ops;
}

type EtatTri = {pos: Float64Array; leve: Float64Array; eclat: Float64Array; phase: number; u: number};
const T_MELANGE = 2.2, T_FIN = 2.8;
/** l'état d'un tri à la seconde t : un cycle = mélange (les valeurs s'envolent vers un nouveau désordre), tri, puis balayage
 *  de lumière sur l'arc-en-ciel rangé. pos[v] = la place (fractionnaire) de la valeur v. */
function etatTri(t: number, p: any): EtatTri {
	const n: number = p.n, T = T_MELANGE + p.dureeTri + T_FIN, tt = t + p.decale, k = Math.floor(tt / T), x = tt - k * T;
	const pos = new Float64Array(n), leve = new Float64Array(n), eclat = new Float64Array(n);
	const depart = melange(n, p.graine + k * 7919);
	if (x < T_MELANGE) {
		const ou = new Array(n); depart.forEach((v, i) => (ou[v] = i));
		for (let v = 0; v < n; v++) {
			const d = hasard(v * 3.17 + k * 1.3) * 0.9, u = doux((x - d) / (T_MELANGE - 1.0));
			pos[v] = v + (ou[v] - v) * u; leve[v] = Math.sin(Math.PI * u); eclat[v] = 0.6 * Math.sin(Math.PI * u);
		}
		return {pos, leve, eclat, phase: 0, u: x / T_MELANGE};
	}
	if (x < T_MELANGE + p.dureeTri) {
		const ops = operationsDeTri(p.algo, depart), m = ops.length / 2, s = ((x - T_MELANGE) / p.dureeTri) * m, kop = Math.floor(s);
		const a = depart.slice(), parOp = p.dureeTri / m;
		for (let q = 0; q < kop && q < m; q++) {
			const i = ops[2 * q], j = ops[2 * q + 1], v = a[i]; a[i] = a[j]; a[j] = v;
			if (q >= kop - 12) { const e = Math.exp(-((s - q - 1) * parOp) / 0.3); eclat[a[i]] = Math.max(eclat[a[i]], e); eclat[a[j]] = Math.max(eclat[a[j]], e); }
		}
		for (let i = 0; i < n; i++) pos[a[i]] = i;
		if (kop < m) {
			const i = ops[2 * kop], j = ops[2 * kop + 1], u = doux(s - kop), va = a[i], vb = a[j];
			pos[va] = i + (j - i) * u; pos[vb] = j + (i - j) * u;
			const l = Math.sin(Math.PI * u) * Math.min(1, Math.abs(j - i) / 3);
			leve[va] = l; leve[vb] = -l; eclat[va] = 1; eclat[vb] = 1;
		}
		return {pos, leve, eclat, phase: 1, u: (x - T_MELANGE) / p.dureeTri};
	}
	for (let v = 0; v < n; v++) pos[v] = v;
	return {pos, leve, eclat, phase: 2, u: (x - T_MELANGE - p.dureeTri) / T_FIN};
}
/** la lumière du balayage final sur la valeur v (0 à 1) */
function lumiereBalayage(e: EtatTri, v: number, n: number): number {
	if (e.phase !== 2) return 0;
	const front = (e.u / 0.5) * (n + 6), d = front - v;
	if (d < 0) return 0;
	return Math.max(Math.exp(-d / 4), 0.45) * (1 - doux((e.u - 0.62) / 0.38));
}
const ALGOS = ['bulle', 'cocktail', 'insertion', 'selection', 'shell', 'peigne', 'rapide', 'tas', 'pairimpair'];

/** 1. Le tri de barres : des barres arc-en-ciel mélangées se rangent échange par échange, puis un éclair les parcourt. */
const triDeBarres: Motif = {
	id: 'tri-de-barres',
	nom: 'Le tri de barres',
	reglages: (r) => {
		const algo = parmi(r, ALGOS), lents = ['bulle', 'cocktail', 'insertion', 'pairimpair'].includes(algo);
		return {algo, n: lents ? entier(r, 24, 40) : entier(r, 36, 64), style: parmi(r, ['barres', 'barres', 'miroir', 'perles']), h0: entre(r, 0, 360), etendue: entre(r, 250, 330) * signe(r),
			dureeTri: entre(r, 10, 14), graine: entier(r, 1, 1e8), decale: entre(r, 2.6, 5), epais: entre(r, 0.58, 0.8)};
	},
	dessiner: (c, t, p) => {
		const e = etatTri(t, p), n = p.n, marge = 54, pas = (L - 2 * marge) / n, bw = pas * p.epais;
		const miroir = p.style === 'miroir', perles = p.style === 'perles';
		const base = miroir ? CY : 800, hmin = miroir ? 50 : 40, hmax = miroir ? 820 : 700;
		const geo = (v: number) => {
			const x = marge + (e.pos[v] + 0.5) * pas, hh = hmin + ((hmax - hmin) * (v + 1)) / n, h = p.h0 + (p.etendue * v) / (n - 1);
			const lum = Math.max(e.eclat[v], lumiereBalayage(e, v, n));
			return {x, hh, h, lum};
		};
		// le reflet sur le sol, puis un voile qui l'efface vers le bas
		if (!miroir) {
			c.globalAlpha = 0.16;
			for (let v = 0; v < n; v++) {
				const {x, hh, h} = geo(v), y = perles ? base + 18 + hh * 0.22 : base + 6;
				c.fillStyle = teinte(h, 90, 58);
				if (perles) { c.beginPath(); c.arc(x, y, Math.min(pas * 0.4, 15), 0, TAU); c.fill(); } else c.fillRect(x - bw / 2, y, bw, hh * 0.22);
			}
			c.globalAlpha = 1;
			const g = c.createLinearGradient(0, base, 0, H);
			g.addColorStop(0, 'rgba(11,10,22,0)'); g.addColorStop(1, 'rgba(11,10,22,1)');
			c.fillStyle = g; c.fillRect(0, base, L, H - base);
			c.fillStyle = 'rgba(200,210,255,0.18)'; c.fillRect(marge - 10, base + 2, L - 2 * marge + 20, 2);
		}
		// le halo derrière chaque barre
		c.globalCompositeOperation = 'lighter';
		for (let v = 0; v < n; v++) {
			const {x, hh, h, lum} = geo(v);
			if (perles) continue;
			const haut = miroir ? CY - hh / 2 : base - hh;
			c.globalAlpha = 0.12 + 0.35 * lum;
			c.drawImage(halo(h), x - bw * 1.8, haut - bw * 1.2, bw * 3.6, hh + bw * 2.4);
		}
		c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
		// les barres (ou les perles)
		for (let v = 0; v < n; v++) {
			const {x, hh, h, lum} = geo(v);
			if (perles) {
				const rr = Math.min(pas * 0.42, 16) * (1 + 0.35 * lum), y = base - hh - e.leve[v] * 60;
				c.strokeStyle = teinte(h, 90, 60, 0.16); c.lineWidth = 2; c.beginPath(); c.moveTo(x, base); c.lineTo(x, y); c.stroke();
				c.globalCompositeOperation = 'lighter'; poserHalo(c, h, x, y, rr * (2.6 + 2 * lum), 0.5 + 0.5 * lum); c.globalCompositeOperation = 'source-over';
				poserBille(c, h, x, y, rr);
				continue;
			}
			const haut = miroir ? CY - hh / 2 : base - hh;
			c.fillStyle = teinte(h, 92, 52 + 26 * lum);
			c.beginPath(); c.roundRect(x - bw / 2, haut, bw, hh, Math.min(bw / 2, 8)); c.fill();
			c.fillStyle = `rgba(255,255,255,${0.16 + 0.3 * lum})`; c.fillRect(x - bw * 0.3, haut + 5, bw * 0.16, hh - 10);
			c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(x + bw * 0.22, haut + 5, bw * 0.18, hh - 10);
			if (lum > 0.05) {
				c.globalCompositeOperation = 'lighter';
				poserHalo(c, h, x, haut, bw * (1.2 + 1.6 * lum), lum);
				if (miroir) poserHalo(c, h, x, haut + hh, bw * (1.2 + 1.6 * lum), lum);
				c.globalCompositeOperation = 'source-over';
			}
		}
	},
};

/** 2. Le tri en cercle : une roue de couleurs en désordre qui se range en arc-en-ciel parfait. */
const triEnCercle: Motif = {
	id: 'tri-en-cercle',
	nom: 'La roue qui se trie',
	reglages: (r) => {
		const algo = parmi(r, ['selection', 'shell', 'peigne', 'rapide', 'tas', 'insertion', 'cocktail']), lents = ['insertion', 'cocktail'].includes(algo);
		return {algo, n: lents ? entier(r, 36, 48) : entier(r, 56, 96), style: parmi(r, ['roue', 'spirale', 'perles', 'roue']), h0: entre(r, 0, 360),
			dureeTri: entre(r, 10, 14), graine: entier(r, 1, 1e8), decale: entre(r, 2.6, 5), rot: entre(r, 0.04, 0.1) * signe(r), rin: entre(r, 110, 160), a0: entre(r, 0, TAU)};
	},
	dessiner: (c, t, p) => {
		const e = etatTri(t, p), n = p.n, rot = p.a0 + t * p.rot, demi = (Math.PI / n) * 0.84, rout = 440;
		const balaye = e.phase === 2 ? (e.u / 0.5) * TAU : -1;
		// le cœur lumineux
		c.globalCompositeOperation = 'lighter';
		poserHalo(c, p.h0 + t * 20, CX, CY, p.rin * 0.9, 0.35);
		c.globalCompositeOperation = 'source-over';
		for (let v = 0; v < n; v++) {
			const a = rot + (e.pos[v] / n) * TAU, h = p.h0 + (360 * v) / n;
			let lum = e.eclat[v];
			if (balaye >= 0) { const d = balaye - (v / n) * TAU; lum = Math.max(lum, d >= 0 ? Math.max(Math.exp(-d / 0.5), 0.4) * (1 - doux((e.u - 0.62) / 0.38)) : 0); }
			const sort = e.leve[v] * 46;
			if (p.style === 'perles') {
				const rr = p.rin + 30 + (v / n) * (rout - p.rin - 50) + sort, x = CX + rr * Math.cos(a), y = CY + rr * Math.sin(a), s = (7 + (v / n) * 9) * (1 + 0.4 * lum);
				c.globalCompositeOperation = 'lighter'; poserHalo(c, h, x, y, s * (2.4 + 2 * lum), 0.45 + 0.5 * lum); c.globalCompositeOperation = 'source-over';
				poserBille(c, h, x, y, s);
				continue;
			}
			const r1 = p.rin + Math.abs(sort), r2 = (p.style === 'spirale' ? p.rin + 60 + ((v + 1) / n) * (rout - p.rin - 60) : rout) + Math.abs(sort);
			c.fillStyle = teinte(h, 92, 52 + 24 * lum);
			c.beginPath(); c.arc(CX, CY, r2, a - demi, a + demi); c.arc(CX, CY, r1, a + demi, a - demi, true); c.closePath(); c.fill();
			// un liseré clair au bout de chaque part
			c.strokeStyle = teinte(h, 100, 80, 0.55 + 0.45 * lum); c.lineWidth = 3;
			c.beginPath(); c.arc(CX, CY, r2 - 2, a - demi, a + demi); c.stroke();
			if (lum > 0.05) {
				c.globalCompositeOperation = 'lighter';
				poserHalo(c, h, CX + r2 * Math.cos(a), CY + r2 * Math.sin(a), 22 + 40 * lum, lum);
				c.globalCompositeOperation = 'source-over';
			}
		}
		// l'anneau intérieur
		c.beginPath(); c.arc(CX, CY, p.rin - 14, 0, TAU);
		traitLumineux(c, (a) => teinte(p.h0 + t * 20, 80, 75, a), 1.6);
	},
};

/* ---------- 3. Les engrenages ---------- */

/** le contour d'une roue dentée (dents, moyeu, fenêtres) ajouté au chemin courant */
function cheminRoue(c: CanvasRenderingContext2D, g: any, ang: number, m: number) {
	const {x, y, z, r} = g, ra = r + m * 0.95, rf = r - m * 1.15, pas = TAU / z;
	for (let k = 0; k < z; k++) {
		const a = ang + k * pas;
		c.arc(x, y, rf, a - 0.5 * pas, a - 0.27 * pas);
		c.lineTo(x + ra * Math.cos(a - 0.13 * pas), y + ra * Math.sin(a - 0.13 * pas));
		c.arc(x, y, ra, a - 0.13 * pas, a + 0.13 * pas);
		c.lineTo(x + rf * Math.cos(a + 0.27 * pas), y + rf * Math.sin(a + 0.27 * pas));
		c.arc(x, y, rf, a + 0.27 * pas, a + 0.5 * pas);
	}
	c.closePath();
	const rh = Math.max(m * 0.9, r * 0.12);
	c.moveTo(x + rh, y); c.arc(x, y, rh, 0, TAU);
	if (z >= 18) {
		const nb = z >= 34 ? 6 : z >= 26 ? 5 : 4, ri = r * 0.3 + m * 0.6, ro = rf - m * 1.3, ouv = (TAU / nb) * 0.6;
		for (let k = 0; k < nb; k++) {
			const a = ang * 1 + (k * TAU) / nb + 0.3;
			c.moveTo(x + ro * Math.cos(a), y + ro * Math.sin(a));
			c.arc(x, y, ro, a, a + ouv);
			c.arc(x, y, ri, a + ouv, a, true);
			c.closePath();
		}
	}
}
const engrenages: Motif = {
	id: 'engrenages',
	nom: 'Les engrenages',
	reglages: (r) => {
		const m = entre(r, 8.5, 12.5), zs = [9, 10, 12, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 42], cible = entier(r, 11, 16);
		const z0 = entier(r, 30, 44), g: any[] = [{x: entre(r, 400, 680), y: entre(r, 360, 600), z: z0, r: (m * z0) / 2, s: 1, phi: entre(r, 0, TAU)}];
		for (let essai = 0; essai < 120 && g.length < cible; essai++) {
			let mieux: any = null, score = -1e9;
			for (let q = 0; q < 24; q++) {
				const i = Math.floor(r() * g.length), z = parmi(r, zs), rr = (m * z) / 2, th = r() * TAU, d = g[i].r + rr;
				const x = g[i].x + d * Math.cos(th), y = g[i].y + d * Math.sin(th);
				if (x < 40 || x > L - 40 || y < 40 || y > H - 40) continue;
				let ok = true, vide = 1e9;
				for (let k = 0; k < g.length; k++) {
					if (k === i) continue;
					const dd = Math.hypot(x - g[k].x, y - g[k].y) - (g[k].r + rr + 2.8 * m);
					if (dd < 0) { ok = false; break; }
					vide = Math.min(vide, dd);
				}
				if (!ok) continue;
				// on préfère les places vides et proches du milieu, pour remplir l'écran
				const sc = Math.min(vide, 260) - 0.15 * Math.hypot(x - CX, y - CY) + r() * 40;
				if (sc > score) { score = sc; mieux = {x, y, z, r: rr, i, th}; }
			}
			if (!mieux) continue;
			const gi = g[mieux.i];
			// la phase qui fait tomber une dent de l'une dans un creux de l'autre
			const phi = mieux.th + Math.PI + Math.PI / mieux.z - (gi.phi - mieux.th) * (gi.z / mieux.z);
			g.push({x: mieux.x, y: mieux.y, z: mieux.z, r: mieux.r, s: -gi.s, phi});
		}
		const hs = teintesPalette(r, g.length);
		g.forEach((e, i) => (e.h = hs[i]));
		return {m, g, v: entre(r, 55, 90) * signe(r), tic: r() < 0.45, periode: entre(r, 0.55, 1.0), lueur: entre(r, 1.8, 2.6)};
	},
	dessiner: (c, t, p) => {
		// le chemin parcouru par le bord des roues (le même pour toutes) : continu, ou par petits coups comme une horloge
		let f = t;
		if (p.tic) { const q = t / p.periode, u = fract(q); f = p.periode * (Math.floor(q) + 1 - Math.exp(-u * 12) * Math.cos(u * 16)); }
		const avance = p.v * f;
		for (const g of p.g) {
			const ang = g.phi + (g.s * avance) / g.r;
			c.globalCompositeOperation = 'lighter';
			poserHalo(c, g.h, g.x, g.y, g.r * 1.25, 0.16);
			c.globalCompositeOperation = 'source-over';
			c.beginPath(); cheminRoue(c, g, ang, p.m);
			c.fillStyle = teinte(g.h, 50, 13, 0.94); c.fill('evenodd');
			c.lineJoin = 'round';
			traitLumineux(c, (a) => teinte(g.h, 100, 64, a), p.lueur);
			// le cercle primitif, discret
			c.beginPath(); c.arc(g.x, g.y, g.r * 0.62, 0, TAU);
			c.strokeStyle = teinte(g.h, 100, 70, 0.22); c.lineWidth = 2; c.stroke();
			poserBille(c, g.h, g.x, g.y, Math.max(p.m * 0.75, g.r * 0.09));
		}
	},
};

/* ---------- 4. Les dominos ---------- */
const dominos: Motif = {
	id: 'dominos-en-spirale',
	nom: 'Les dominos en spirale',
	reglages: (r) => {
		const forme = parmi(r, ['spirale', 'spirale', 'serpentin']), ecart = entre(r, 27, 33), ep = 8, larg = entre(r, 26, 34), haut = entre(r, 44, 52);
		// le chemin, dessiné finement au sol (repère centré), puis des dominos posés tous les `ecart`
		const pts: [number, number][] = [];
		if (forme === 'spirale') {
			const r0 = 46, r1 = 470, b = entre(r, 74, 90) / TAU;
			for (let th = 0; r0 + b * th <= r1; th += 0.004) { const rr = r0 + b * th; pts.push([rr * Math.cos(th), rr * Math.sin(th)]); }
		} else {
			const lignes = entier(r, 7, 9), y0 = -440, dy = 880 / (lignes - 1), x0 = -410, x1 = 410, ond = entre(r, 0, 26);
			for (let j = 0; j < lignes; j++) {
				const y = y0 + j * dy, dir = j % 2 ? -1 : 1;
				for (let q = 0; q <= 400; q++) { const x = dir > 0 ? x0 + ((x1 - x0) * q) / 400 : x1 - ((x1 - x0) * q) / 400; pts.push([x, y + ond * Math.sin(x * 0.018)]); }
				if (j < lignes - 1) for (let q = 1; q < 60; q++) { const a = -Math.PI / 2 + (Math.PI * q) / 60, cxx = dir > 0 ? x1 : x0; pts.push([cxx + dir * (dy / 2) * Math.cos(a), y + dy / 2 + (dy / 2) * Math.sin(a)]); }
			}
		}
		if (r() < 0.5) pts.reverse();
		const d: number[][] = []; let acc = ecart;
		for (let i = 1; i < pts.length; i++) {
			acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
			if (acc >= ecart) {
				acc = 0;
				const a = pts[Math.min(pts.length - 1, i + 2)], b = pts[Math.max(0, i - 2)], l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
				d.push([pts[i][0], pts[i][1], (a[0] - b[0]) / l, (a[1] - b[1]) / l]);
			}
		}
		const n = d.length, h0 = entre(r, 0, 360), tours = entre(r, 1, 2.2) * signe(r);
		const ordre = Array.from({length: n}, (_, i) => i).sort((i, j) => d[i][1] - d[j][1]);
		const repos = Math.asin(borne((ecart - ep) / haut, 0, 0.98)) + 0.12;
		return {d, n, ordre, ecart, ep, larg, haut, h0, tours, repos, delta: entre(r, 0.035, 0.05), chute: 0.32, retour: entre(r, 1.6, 2.4), decale: entre(r, 1, 3)};
	},
	dessiner: (c, t, p) => {
		const n = p.n, F = (n - 1) * p.delta + p.chute, R = F / p.retour, T = F + 1.2 + R + 1.0, x = modulo(t + p.decale, T);
		const kY = 0.82, kZ = 0.62, V = [0, kZ, kY], nl = Math.hypot(-0.45, 0.35, 0.82), Lu = [-0.45 / nl, 0.35 / nl, 0.82 / nl];
		const angleChute = (i: number, temps: number) => {
			const tau = temps - i * p.delta, amax = i === n - 1 ? Math.PI / 2 - 0.02 : p.repos;
			return tau <= 0 ? 0 : tau >= p.chute ? amax : amax * (tau / p.chute) * (tau / p.chute);
		};
		const angle = (i: number) => {
			if (x < F) return angleChute(i, x);
			if (x < F + 1.2) return angleChute(i, F);
			if (x < F + 1.2 + R) return angleChute(i, F - (x - F - 1.2) * p.retour);
			return 0;
		};
		const ecl: [number, number, number, number][] = [];
		const pr = (gx: number, gy: number, z: number): [number, number] => [CX + gx, CY + gy * kY - z * kZ + 26];
		for (const i of p.ordre) {
			const [px, py, dx, dy] = p.d[i], a = angle(i), ca = Math.cos(a), sa = Math.sin(a), nx = -dy, ny = dx;
			// les 8 coins : u ∈ {−ep, 0} (derrière le pivot), v ∈ {±larg/2}, s ∈ {0, haut}
			const coin = (u: number, v: number, s: number): [number, number] => {
				const av = u * ca + s * sa, z = -u * sa + s * ca, f = p.ep / 2 + av;
				return pr(px + dx * f + nx * v, py + dy * f + ny * v, z);
			};
			const w = p.larg / 2, e = -p.ep, hh = p.haut;
			const hue = p.h0 + (p.tours * 360 * i) / n;
			// les faces : [normale (sol x, sol y, z), 4 coins]
			const fN = [dx * ca, dy * ca, -sa], fH = [dx * sa, dy * sa, ca];
			const faces: [number[], [number, number][]][] = [
				[fN, [coin(0, -w, 0), coin(0, w, 0), coin(0, w, hh), coin(0, -w, hh)]],
				[[-fN[0], -fN[1], -fN[2]], [coin(e, -w, 0), coin(e, w, 0), coin(e, w, hh), coin(e, -w, hh)]],
				[fH, [coin(e, -w, hh), coin(0, -w, hh), coin(0, w, hh), coin(e, w, hh)]],
				[[nx, ny, 0], [coin(e, w, 0), coin(0, w, 0), coin(0, w, hh), coin(e, w, hh)]],
				[[-nx, -ny, 0], [coin(e, -w, 0), coin(0, -w, 0), coin(0, -w, hh), coin(e, -w, hh)]],
			];
			for (const [nv, q] of faces) {
				if (nv[1] * V[1] + nv[2] * V[2] <= 0.001) continue;
				const b = 0.3 + 0.7 * Math.max(0, nv[0] * Lu[0] + nv[1] * Lu[1] + nv[2] * Lu[2]);
				c.fillStyle = teinte(hue, 88, 14 + 52 * b);
				c.beginPath(); c.moveTo(q[0][0], q[0][1]); for (let k = 1; k < 4; k++) c.lineTo(q[k][0], q[k][1]); c.closePath(); c.fill();
				c.strokeStyle = teinte(hue, 100, 72, 0.5); c.lineWidth = 1.2; c.stroke();
			}
			// l'éclair au moment où il tombe sur le suivant
			const tau = (x < F ? x : x < F + 1.2 ? -9 : x < F + 1.2 + R ? F - (x - F - 1.2) * p.retour : -9) - i * p.delta;
			if (x < F && tau > p.chute * 0.85 && tau < p.chute + 0.4) { const [sx, sy] = coin(e / 2, 0, hh); ecl.push([hue, sx, sy, Math.exp(-(tau - p.chute * 0.85) / 0.14)]); }
		}
		c.globalCompositeOperation = 'lighter';
		for (const [h, x2, y2, k] of ecl) poserHalo(c, h, x2, y2, 30 + 30 * k, Math.min(1, k));
		c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 5. Le sablier ---------- */
const sablier: Motif = {
	id: 'sablier',
	nom: 'Le sablier',
	reglages: (r) => {
		const s = entre(r, 10.5, 12.5), rg = s * 0.43, Hh = 392, wmax = entre(r, 215, 250), col = 9;
		const largeur = (v: number) => {
			const f = Math.pow(Math.sin((Math.PI / 2) * Math.min(1, v / 0.62)), 0.75);
			return col + (wmax - col) * f * (v > 0.82 ? 1 - 0.3 * ((v - 0.82) / 0.18) ** 2 : 1);
		};
		const haut: [number, number][] = [];
		for (let rang = 0; ; rang++) {
			const y = CY - 12 - rang * s * 0.866, v = (CY - y) / Hh;
			if (y < CY - Hh + rg + 4) break;
			const w = largeur(v) - rg * 1.3, dec = rang % 2 ? s / 2 : 0;
			for (let i = -40; i <= 40; i++) { const x = CX + i * s + dec; if (Math.abs(x - CX) <= w) haut.push([x, y]); }
		}
		const N = Math.round(haut.length * entre(r, 0.4, 0.5)), pente = 1.05;
		// en haut : les N grains les plus bas (une surface plate) ; ils partent du centre de la surface (un cratère)
		const occupe = haut.slice().sort((a, b) => (CY - a[1]) - (CY - b[1]) || Math.abs(a[0] - CX) - Math.abs(b[0] - CX)).slice(0, N);
		const depart = occupe.sort((a, b) => (CY - b[1]) - pente * Math.abs(b[0] - CX) - ((CY - a[1]) - pente * Math.abs(a[0] - CX)));
		// en bas : un cône qui monte depuis le fond
		const bas = haut.map(([x, y]) => [x, 2 * CY - y] as [number, number])
			.sort((a, b) => (CY + Hh - a[1]) + pente * Math.abs(a[0] - CX) - ((CY + Hh - b[1]) + pente * Math.abs(b[0] - CX))).slice(0, N);
		const nbBandes = entier(r, 5, 8), hs = teintesPalette(r, nbBandes), degrade = r() < 0.35, h0 = entre(r, 0, 360);
		const teintes = Array.from({length: N}, (_, k) => (degrade ? h0 + (300 * k) / N : hs[Math.floor((k * nbBandes) / N)]));
		return {s, rg, Hh, wmax, N, depart, bas, teintes, profil: Array.from({length: 101}, (_, i) => largeur(i / 100)), vidange: entre(r, 15, 21), decale: entre(r, 3, 6),
			hVerre: entre(r, 180, 260), hCadre: entre(r, 0, 360)};
	},
	dessiner: (c, t, p) => {
		const N = p.N, dt = p.vidange / N, D = p.vidange + 0.9, T = D + 0.5 + 1.5 + 0.9, x = modulo(t + p.decale, T), g = 1900;
		let rot = 0;
		if (x >= D + 0.5 && x < D + 2.0) rot = Math.PI * doux((x - D - 0.5) / 1.5);
		const grains: [number, number, number, number][] = [];   // x, y, teinte, éclat
		const enChute = x < D + 0.5;
		for (let k = 0; k < N; k++) {
			const [hx, hy] = p.depart[k], [bx, by] = p.bas[k], h = p.teintes[k];
			if (!enChute) {
				if (x < D + 2.0) { grains.push([bx, by, h, 0]); continue; }
				// après le retournement : le tas retourné glisse et se tasse en haut
				const u = borne((x - D - 2.0 - hasard(k) * 0.25) / 0.6), e = u * u;
				grains.push([2 * CX - bx + (hx - (2 * CX - bx)) * e, 2 * CY - by + (hy - (2 * CY - by)) * e, h, 0]);
				continue;
			}
			const ts = k * dt, glisse = 0.22;
			if (x < ts - glisse) { grains.push([hx, hy, h, 0]); continue; }
			if (x < ts) { const u = (x - ts + glisse) / glisse, e = u * u; grains.push([hx + (CX - hx) * e, hy + (CY - 8 - hy) * e, h, 0.4 * e]); continue; }
			// la chute dans le col, puis la glissade sur le cône
			const tau = x - ts, v0 = 60, jit = (hasard(k * 1.7) - 0.5) * 5, yl = Math.max(CY + 30, by - Math.abs(bx - CX) * 0.95);
			const tl = (-v0 + Math.sqrt(v0 * v0 + 2 * g * (yl - CY))) / g;
			if (tau < tl) { grains.push([CX + jit * (tau / tl), CY + v0 * tau + 0.5 * g * tau * tau, h, 1]); continue; }
			const dr = 0.12 + Math.abs(bx - CX) / 420, u = borne((tau - tl) / dr), e = 1 - (1 - u) * (1 - u);
			grains.push([CX + jit + (bx - CX - jit) * e, yl + (by - yl) * e, h, 1 - u]);
		}
		c.save();
		if (rot) { c.translate(CX, CY); c.rotate(rot); c.translate(-CX, -CY); }
		// le verre : lueur intérieure, contour, reflets
		const prof = (dy: number) => p.profil[Math.min(100, Math.round((Math.abs(dy) / p.Hh) * 100))] + 6;
		c.beginPath();
		for (let i = 0; i <= 100; i++) { const dy = -p.Hh + (2 * p.Hh * i) / 100; const X = CX - prof(dy), Y = CY + dy; if (i) c.lineTo(X, Y); else c.moveTo(X, Y); }
		for (let i = 100; i >= 0; i--) { const dy = -p.Hh + (2 * p.Hh * i) / 100; c.lineTo(CX + prof(dy), CY + dy); }
		c.closePath();
		c.fillStyle = teinte(p.hVerre, 60, 50, 0.06); c.fill();
		c.lineJoin = 'round';
		traitLumineux(c, (a) => teinte(p.hVerre, 70, 78, a), 2.2);
		// les grains
		for (const [gx, gy, h, ec] of grains) {
			if (ec > 0.02) { c.globalCompositeOperation = 'lighter'; poserHalo(c, h, gx, gy, p.rg * 3.2, 0.45 * ec); c.globalCompositeOperation = 'source-over'; }
			poserBille(c, h, gx, gy, p.rg);
		}
		// le reflet du verre, devant
		c.beginPath();
		for (let i = 8; i <= 92; i++) { const dy = -p.Hh + (2 * p.Hh * i) / 100; if (Math.abs(dy) < 60) { c.moveTo(CX - prof(dy) + 16, CY + dy); continue; } const X = CX - prof(dy) + 16, Y = CY + dy; c.lineTo(X, Y); }
		c.strokeStyle = 'rgba(255,255,255,0.10)'; c.lineWidth = 9; c.lineCap = 'round'; c.stroke();
		// les deux plateaux et les colonnes
		const lp = p.wmax + 70;
		for (const sg of [-1, 1]) {
			const yc = CY + sg * (p.Hh + 18);
			c.fillStyle = teinte(p.hCadre, 35, 16); c.beginPath(); c.roundRect(CX - lp, yc - 13, lp * 2, 26, 13); c.fill();
			traitLumineux(c, (a) => teinte(p.hCadre, 100, 64, a), 1.6);
			for (const sx of [-1, 1]) {
				c.beginPath(); c.moveTo(CX + sx * (lp - 26), CY - p.Hh - 6); c.lineTo(CX + sx * (lp - 26), CY + p.Hh + 6);
				c.strokeStyle = teinte(p.hCadre, 30, 22); c.lineWidth = 12; c.stroke();
				traitLumineux(c, (a) => teinte(p.hCadre, 100, 66, a), 1.2);
			}
		}
		c.restore();
	},
};

/* ---------- 6. Le bocal ---------- */
const bocal: Motif = {
	id: 'bocal-de-couleurs',
	nom: 'Le bocal de couleurs',
	reglages: (r) => {
		const rb = entre(r, 17, 23), parRang = entier(r, 10, 13), larg = parRang * 2 * rb + rb, sol = 900, haut = 240;
		const rangs = Math.floor((sol - haut - 2 * rb) / (rb * Math.sqrt(3))) + 1;
		const xg = CX - larg / 2, places: [number, number, number, number][] = [];   // x, y, rang, colonne
		for (let j = 0; j < rangs; j++) {
			const y = sol - rb - j * rb * Math.sqrt(3), cols = Array.from({length: parRang}, (_, i) => i);
			if (j % 2) cols.reverse();   // la buse va et vient, comme une imprimante
			for (const i of cols) places.push([xg + rb + (j % 2) * rb + i * 2 * rb, y, j, i]);
		}
		const nb = entier(r, 4, 7), hs = teintesPalette(r, nb), parCouche = entier(r, 1, 3), vague = r() < 0.5 ? entre(r, 0.8, 2) : 0;
		return {rb, larg, sol, haut, xg, places, N: places.length, hs, parCouche, vague, phase: entre(r, 0, TAU), remplir: entre(r, 16, 22), decale: entre(r, 3, 7), hVerre: entre(r, 180, 250)};
	},
	dessiner: (c, t, p) => {
		const N = p.N, dt = p.remplir / N, F = p.remplir + 0.8, T = F + 1.2 + 1.8 + 0.5, cycle = Math.floor((t + p.decale) / T), x = modulo(t + p.decale, T), g = 2200, yb = 112;
		const ouvre = x > F + 1.2 ? borne((x - F - 1.2) / 0.25) * (1 - borne((x - F - 1.2 - 1.8) / 0.45)) : 0;
		const xd = p.xg + p.larg;
		const couleur = (k: number) => {
			const [, , j, i] = p.places[k];
			return p.hs[modulo(Math.floor((j + p.vague * Math.sin(i * 0.7 + p.phase)) / p.parCouche) + cycle, p.hs.length)];
		};
		// la buse, qui suit la prochaine bille
		const kb = Math.min(N - 1, Math.max(0, Math.floor(x / dt))), ub = doux(fract(x / dt) / 0.6), pb = p.places[kb], pn = p.places[Math.min(N - 1, kb + 1)];
		const xb = x < p.remplir ? pb[0] + (pn[0] - pb[0]) * ub : CX;
		// le dos du bocal
		c.fillStyle = teinte(p.hVerre, 60, 55, 0.05);
		c.beginPath(); c.roundRect(p.xg - 8, p.haut - 30, p.larg + 16, p.sol - p.haut + 38, [6, 6, 26, 26]); c.fill();
		// les billes
		const sortie = x > F + 1.2;
		for (let k = 0; k < N; k++) {
			const [bx, by, j] = p.places[k], ts = k * dt, h = couleur(k);
			if (x < ts) break;
			const tc = Math.sqrt((2 * (by - yb)) / g), tau = x - ts;
			let y: number, ec = 0;
			if (tau < tc) { y = yb + 0.5 * g * tau * tau; ec = 1; }
			else { const q = tau - tc; y = by - 10 * Math.exp(-q * 9) * Math.abs(Math.sin(q * 26)); ec = Math.exp(-q / 0.25); }
			if (sortie) {
				const q = x - F - 1.2 - 0.08 - j * 0.035 - hasard(k * 2.3) * 0.05;
				if (q > 0) { y += 0.5 * g * q * q; if (y > H + p.rb) continue; }
			}
			if (ec > 0.02) { c.globalCompositeOperation = 'lighter'; poserHalo(c, h, bx, y, p.rb * 2.4, 0.6 * ec); c.globalCompositeOperation = 'source-over'; }
			poserBille(c, h, bx, y, p.rb);
		}
		// le verre devant : contour lumineux, reflets, trappe du fond
		c.beginPath();
		c.moveTo(p.xg - 8, p.haut - 30); c.lineTo(p.xg - 8, p.sol - 18); c.arcTo(p.xg - 8, p.sol + 8, p.xg + 18, p.sol + 8, 26);
		c.moveTo(xd + 8, p.haut - 30); c.lineTo(xd + 8, p.sol - 18); c.arcTo(xd + 8, p.sol + 8, xd - 18, p.sol + 8, 26);
		c.lineJoin = 'round'; c.lineCap = 'round';
		traitLumineux(c, (a) => teinte(p.hVerre, 70, 80, a), 2.6);
		const ang = ouvre * 1.35, lv = (p.larg + 16) / 2 - 18;
		c.beginPath();
		c.moveTo(p.xg + 18, p.sol + 8); c.lineTo(p.xg + 18 + lv * Math.cos(ang), p.sol + 8 + lv * Math.sin(ang));
		c.moveTo(xd - 18, p.sol + 8); c.lineTo(xd - 18 - lv * Math.cos(ang), p.sol + 8 + lv * Math.sin(ang));
		traitLumineux(c, (a) => teinte(p.hVerre + 40, 90, 70, a), 2.6);
		// le col du bocal
		c.fillStyle = teinte(p.hVerre, 40, 70, 0.10); c.beginPath(); c.roundRect(p.xg - 22, p.haut - 46, p.larg + 44, 20, 10); c.fill();
		c.beginPath(); c.roundRect(p.xg - 22, p.haut - 46, p.larg + 44, 20, 10);
		traitLumineux(c, (a) => teinte(p.hVerre, 70, 80, a), 1.6);
		const gr = c.createLinearGradient(p.xg, 0, p.xg + 60, 0);
		gr.addColorStop(0, 'rgba(255,255,255,0.0)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
		c.fillStyle = gr; c.fillRect(p.xg + 4, p.haut - 10, 60, p.sol - p.haut - 20);
		// la buse
		const hb = couleur(Math.min(N - 1, kb + 1));
		c.fillStyle = teinte(p.hVerre, 30, 20); c.beginPath(); c.moveTo(xb - 34, yb - 70); c.lineTo(xb + 34, yb - 70); c.lineTo(xb + 12, yb - 22); c.lineTo(xb - 12, yb - 22); c.closePath(); c.fill();
		traitLumineux(c, (a) => teinte(hb, 100, 66, a), 1.8);
		c.globalCompositeOperation = 'lighter'; poserHalo(c, hb, xb, yb - 22, 30, 0.8); c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 7. L'horloge de points ---------- */
const horloge: Motif = {
	id: 'horloge-de-points',
	nom: "L'horloge de points",
	reglages: (r) => {
		const J = entier(r, 6, 9), anneaux: any[] = [], h0 = entre(r, 0, 360), dh = entre(r, 32, 58) * signe(r), sens = r() < 0.5, esp = entre(r, 26, 36);
		for (let j = 0; j < J; j++) {
			const rr = 62 + ((445 - 62) * j) / (J - 1), n = Math.max(12, Math.round((TAU * rr) / esp / 6) * 6);
			anneaux.push({r: rr, n, pas: entre(r, 0.06, 0.16) * (1 + j * 0.12) * (30 / n) * 2.4, sens: sens ? (j % 2 ? -1 : 1) : 1, dec: entre(r, 0, 2 * n), h: h0 + j * dh, rd: Math.min(14, 4.5 + rr * 0.024)});
		}
		return {anneaux, h0, forme: 'points'};
	},
	dessiner: (c, t, p) => {
		// les pistes, très discrètes
		c.strokeStyle = 'rgba(255,255,255,0.05)'; c.lineWidth = 1;
		for (const a of p.anneaux) { c.beginPath(); c.arc(CX, CY, a.r, 0, TAU); c.stroke(); }
		let coeur = 0;
		for (const a of p.anneaux) {
			const n = a.n, q = modulo(t / a.pas + a.dec, 2 * n), tic = Math.floor(q), u = doux(fract(q) / 0.35), tete = tic + u;
			const remplit = tete < n, avance = remplit ? tete : tete - n;
			if (a === p.anneaux[0]) coeur = Math.exp(-Math.min(Math.abs(tete - n), Math.abs(tete), Math.abs(2 * n - tete)) * a.pas / 0.25);
			// les points éteints
			c.fillStyle = 'rgba(200,210,255,0.13)'; c.beginPath();
			for (let i = 0; i < n; i++) {
				const allume = remplit ? i < avance : i >= avance;
				if (allume) continue;
				const th = -Math.PI / 2 + (a.sens * TAU * i) / n, x = CX + a.r * Math.cos(th), y = CY + a.r * Math.sin(th);
				c.moveTo(x + a.rd * 0.45, y); c.arc(x, y, a.rd * 0.45, 0, TAU);
			}
			c.fill();
			// les points allumés
			for (let i = 0; i < n; i++) {
				let force: number;
				if (remplit) { if (i >= avance) continue; force = Math.min(1, avance - i); }
				else { if (i < avance - 1) continue; force = i < avance ? 1 - (avance - i) : 1; }
				const th = -Math.PI / 2 + (a.sens * TAU * i) / n, x = CX + a.r * Math.cos(th), y = CY + a.r * Math.sin(th), h = a.h + (40 * i) / n;
				const age = remplit ? (avance - i) * a.pas : 99, flash = Math.exp(-age / 0.35);
				c.globalCompositeOperation = 'lighter';
				poserHalo(c, h, x, y, a.rd * (2.2 + 2.5 * flash), (0.35 + 0.65 * flash) * force);
				c.globalCompositeOperation = 'source-over';
				c.globalAlpha = force;
				if (p.forme === 'tirets') {
					c.strokeStyle = teinte(h, 100, 66 + 20 * flash); c.lineWidth = a.rd * 0.9; c.lineCap = 'round';
					const l = a.rd * 1.1, tx = -Math.sin(th) * l, ty = Math.cos(th) * l;
					c.beginPath(); c.moveTo(x - tx, y - ty); c.lineTo(x + tx, y + ty); c.stroke();
				} else poserBille(c, h, x, y, a.rd * (1 + 0.25 * flash));
				c.globalAlpha = 1;
			}
		}
		c.globalCompositeOperation = 'lighter';
		poserHalo(c, p.h0, CX, CY, 34 + 40 * coeur, 0.5 + 0.5 * coeur);
		c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 8. Le ruban torsadé (en 3D) ---------- */
type Facette = {z: number; q: number[]; coul: string; bord: string};
const D3 = 1500;
const proj3 = (x: number, y: number, z: number) => { const s = D3 / (D3 + z); return [CX + x * s, CY + y * s]; };
function poserFacettes(c: CanvasRenderingContext2D, f: Facette[]) {
	f.sort((a, b) => b.z - a.z);
	c.lineJoin = 'round';
	for (const q of f) {
		c.beginPath(); c.moveTo(q.q[0], q.q[1]); c.lineTo(q.q[2], q.q[3]); c.lineTo(q.q[4], q.q[5]); c.lineTo(q.q[6], q.q[7]); c.closePath();
		c.fillStyle = q.coul; c.fill(); c.strokeStyle = q.coul; c.lineWidth = 1.2; c.stroke();
		c.beginPath(); c.moveTo(q.q[0], q.q[1]); c.lineTo(q.q[6], q.q[7]); c.moveTo(q.q[2], q.q[3]); c.lineTo(q.q[4], q.q[5]);
		c.strokeStyle = q.bord; c.lineWidth = 2; c.stroke();
	}
}
/** ajoute la facette (4 coins 3D) : couleur selon la face vue (recto ou verso) et la lumière */
function facette(f: Facette[], P: number[][], hRecto: number, hVerso: number, raie: number) {
	const ux = P[1][0] - P[0][0], uy = P[1][1] - P[0][1], uz = P[1][2] - P[0][2], vx = P[3][0] - P[0][0], vy = P[3][1] - P[0][1], vz = P[3][2] - P[0][2];
	let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
	const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
	const recto = nz < 0, b = Math.abs(nx * -0.35 + ny * -0.55 + nz * -0.76), spec = Math.pow(b, 14);
	const h = recto ? hRecto : hVerso, lum = (14 + 46 * b + 28 * spec) * (0.8 + 0.2 * raie);
	const q: number[] = [];
	for (const p of P) { const [X, Y] = proj3(p[0], p[1], p[2]); q.push(X, Y); }
	f.push({z: (P[0][2] + P[1][2] + P[2][2] + P[3][2]) / 4, q, coul: teinte(h, 88, lum), bord: teinte(h, 100, Math.min(88, lum + 26), 0.9)});
}
const ruban: Motif = {
	id: 'ruban-torsade',
	nom: 'Le ruban torsadé',
	reglages: (r) => {
		const hs = teintesPalette(r, 6);
		return {forme: parmi(r, ['rubans', 'mobius', 'helice', 'rubans']), nb: entier(r, 2, 3), hs, kx: entre(r, 0.004, 0.007), w: entre(r, 0.5, 0.9) * signe(r), tw: entre(r, 0.006, 0.011),
			wt: entre(r, 0.8, 1.4) * signe(r), bandes: entier(r, 6, 14), larg: entre(r, 60, 90), inclinaison: entre(r, -0.5, -0.25)};
	},
	dessiner: (c, t, p) => {
		const f: Facette[] = [];
		if (p.forme === 'rubans') {
			const M = 110, nb = p.nb;
			for (let q = 0; q < nb; q++) {
				const yq = (q - (nb - 1) / 2) * (nb === 3 ? 290 : 380), A = nb === 3 ? 70 : 110, B = 140, W = p.larg;
				const pts: number[][][] = [];
				for (let i = 0; i <= M; i++) {
					const x = -760 + (1520 * i) / M, ph = x * p.kx + t * p.w + q * 2.1, cy = yq + A * Math.sin(ph), cz = B * Math.cos(ph);
					const tw = x * p.tw + t * p.wt + q * 1.3, cw = Math.cos(tw) * W, sw = Math.sin(tw) * W;
					pts.push([[x, cy - cw, cz - sw], [x, cy + cw, cz + sw]]);
				}
				for (let i = 0; i < M; i++) {
					const raie = fract((i / M) * p.bandes - t * 0.35) < 0.5 ? 1 : 0;
					facette(f, [pts[i][0], pts[i][1], pts[i + 1][1], pts[i + 1][0]], p.hs[(2 * q) % 6], p.hs[(2 * q + 1) % 6], raie);
				}
			}
		} else if (p.forme === 'mobius') {
			const M = 200, R = 300, W = p.larg * 1.5, rz = t * 0.25 * Math.sign(p.w), rx = 1.05 + 0.22 * Math.sin(t * 0.23), ry = 0.35 * Math.sin(t * 0.17);
			const tr = (x: number, y: number, z: number) => {
				let a = x * Math.cos(rz) - y * Math.sin(rz), b = x * Math.sin(rz) + y * Math.cos(rz); x = a; y = b;
				a = y * Math.cos(rx) - z * Math.sin(rx); b = y * Math.sin(rx) + z * Math.cos(rx); y = a; z = b;
				a = x * Math.cos(ry) + z * Math.sin(ry); b = -x * Math.sin(ry) + z * Math.cos(ry);
				return [a * 1.12, y * 1.12 + 10, b];
			};
			const pt = (i: number, v: number) => { const u = (TAU * i) / M, k = Math.cos(u / 2); return tr((R + v * k) * Math.cos(u), (R + v * k) * Math.sin(u), v * Math.sin(u / 2)); };
			for (let i = 0; i < M; i++) for (let j = 0; j < 2; j++) {
				const v0 = -W + j * W, v1 = v0 + W, raie = fract((i / M) * p.bandes - t * 0.4) < 0.5 ? 1 : 0;
				facette(f, [pt(i, v0), pt(i, v1), pt(i + 1, v1), pt(i + 1, v0)], p.hs[0] + (i / M) * 60, p.hs[1] + (i / M) * 60, raie);
			}
		} else {
			// deux hélices qui s'enroulent (comme de l'ADN), avec des barreaux
			const M = 150, R = 150, al = p.inclinaison, ax = Math.cos(al), ay = Math.sin(al), ex = -ay, ey = ax, W = p.larg * 0.7;
			for (let brin = 0; brin < 2; brin++) {
				const pts: number[][][] = [];
				for (let i = 0; i <= M; i++) {
					const s = -820 + (1640 * i) / M, th = s * 0.011 + t * p.w * 1.6 + brin * Math.PI, cx = ax * s + ex * R * Math.cos(th), cy = ay * s + ey * R * Math.cos(th), cz = R * Math.sin(th);
					// la largeur du ruban suit l'axe de l'hélice
					pts.push([[cx - ax * W * 0.5, cy - ay * W * 0.5, cz], [cx + ax * W * 0.5, cy + ay * W * 0.5, cz]]);
				}
				for (let i = 0; i < M; i++) {
					const raie = fract((i / M) * p.bandes - t * 0.35) < 0.5 ? 1 : 0;
					facette(f, [pts[i][0], pts[i][1], pts[i + 1][1], pts[i + 1][0]], p.hs[brin * 2], p.hs[brin * 2 + 1], raie);
				}
			}
			// les barreaux, en petites facettes fines
			for (let i = 2; i < M; i += 5) {
				const s = -820 + (1640 * i) / M, th = s * 0.011 + t * p.w * 1.6;
				const A = [ax * s + ex * R * Math.cos(th), ay * s + ey * R * Math.cos(th), R * Math.sin(th)], B = [ax * s - ex * R * Math.cos(th), ay * s - ey * R * Math.cos(th), -R * Math.sin(th)];
				const e = 7;
				for (let h = 0; h < 2; h++) {
					const P0 = h ? [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2] : A, P1 = h ? B : [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2];
					facette(f, [[P0[0] - ax * e, P0[1] - ay * e, P0[2] + 0.01], [P0[0] + ax * e, P0[1] + ay * e, P0[2]], [P1[0] + ax * e, P1[1] + ay * e, P1[2]], [P1[0] - ax * e, P1[1] - ay * e, P1[2] + 0.01]],
						p.hs[2 + h * 2], p.hs[2 + h * 2], 1);
				}
			}
		}
		poserFacettes(c, f);
	},
};

/* ---------- 9. Le tissage ---------- */
const tissage: Motif = {
	id: 'tissage',
	nom: 'Le métier à tisser',
	reglages: (r) => {
		const hs = teintesPalette(r, 8), raies = (nb: number) => { const s: number[] = []; for (let i = 0; i < nb; i++) { const k = i % 2 ? entier(r, 1, 2) : 0, l = entier(r, 2, 6); for (let q = 0; q < l; q++) s.push(k); } return s; };
		const chaine = raies(2 * entier(r, 1, 2)), ecossais = r() < 0.7;
		return {sp: entre(r, 38, 50), armure: parmi(r, ['toile', 'serge', 'serge', 'serge3', 'panier', 'losange', 'losange']), sens: signe(r), chaine, trame: ecossais ? chaine : raies(2 * entier(r, 1, 2)),
			hChaine: [hs[0], hs[3], hs[5]], hTrame: ecossais ? [hs[0], hs[3], hs[5]] : [hs[1], hs[4], hs[6]], duree: entre(r, 0.75, 1.1), y0: 170};
	},
	dessiner: (c, t, p) => {
		const sp = p.sp, ep = sp * 0.76, s = t / p.duree, R = Math.floor(s), u = s - R, nCol = Math.ceil(L / sp) + 1, x0 = (L - (nCol - 1) * sp) / 2;
		const dessus = (k: number, col: number) => {     // la trame passe-t-elle dessus ?
			switch (p.armure) {
				case 'toile': return modulo(k + col, 2) === 0;
				case 'serge': return modulo(col + p.sens * k, 4) < 2;
				case 'serge3': return modulo(col + p.sens * k, 3) === 0;
				case 'panier': return modulo((k >> 1) + (col >> 1), 2) === 0;
				case 'losange': { const m = modulo(col, 12), m2 = m < 6 ? m : 12 - m; return modulo(m2 + k, 4) < 2; }
				default: return modulo(col * 2 + k, 5) !== 0;
			}
		};
		const yRang = (k: number) => p.y0 + (s - k) * sp;
		const kMin = R - Math.ceil((H - p.y0) / sp) - 1;
		// avancée de la navette sur le rang en cours (elle traverse, puis le peigne tasse)
		const v = doux(u / 0.72), versDroite = modulo(R, 2) === 0, xn = versDroite ? -40 + (L + 80) * v : L + 40 - (L + 80) * v;
		const hC = (col: number) => p.hChaine[p.chaine[modulo(col, p.chaine.length)]], hT = (k: number) => p.hTrame[p.trame[modulo(k, p.trame.length)]];
		// tracer des fils groupés par couleur, en trois passes (ombre, couleur, reflet) pour l'effet de cylindre
		const fils = (segs: [number, number, number, number, number][], vertical: boolean) => {
			const parT: Record<number, [number, number, number, number][]> = {};
			for (const [h, a, b, cc, d] of segs) (parT[h] ||= []).push([a, b, cc, d]);
			c.lineCap = 'butt';
			for (const [l, larg, alpha, dec] of [[18, 1, 1, 0], [50, 0.72, 1, 0], [80, 0.2, 0.55, -0.16]] as [number, number, number, number][]) {
				for (const hk in parT) {
					c.strokeStyle = teinte(Number(hk), 72, l, alpha); c.lineWidth = ep * larg; c.beginPath();
					for (const [a, b, cc, d] of parT[hk]) { const o = dec * ep; if (vertical) { c.moveTo(a + o, b); c.lineTo(cc + o, d); } else { c.moveTo(a, b + o); c.lineTo(cc, d + o); } }
					c.stroke();
				}
			}
		};
		// 1. la chaîne sous le tissu
		const chaineBas: [number, number, number, number, number][] = [];
		for (let col = 0; col < nCol; col++) { const x = x0 + col * sp; chaineBas.push([hC(col), x, p.y0 - sp * 0.5, x, H + 10]); }
		fils(chaineBas, true);
		// 2. la trame : les rangs finis, puis le rang en cours jusqu'à la navette
		const trame: [number, number, number, number, number][] = [];
		for (let k = R; k >= kMin; k--) {
			const y = yRang(k);
			if (k === R) { if (versDroite) trame.push([hT(k), -20, y, xn, y]); else trame.push([hT(k), xn, y, L + 20, y]); } else trame.push([hT(k), -20, y, L + 20, y]);
		}
		fils(trame, false);
		// 3. la chaîne qui repasse dessus
		const dessusC: [number, number, number, number, number][] = [];
		for (let k = R; k >= kMin; k--) {
			const y = yRang(k);
			for (let col = 0; col < nCol; col++) {
				const x = x0 + col * sp;
				if (k === R && (versDroite ? x > xn : x < xn)) continue;
				if (!dessus(k, col)) dessusC.push([hC(col), x, y - sp * 0.5, x, y + sp * 0.5]);
			}
		}
		fils(dessusC, true);
		// 4. au-dessus du tissu : la foule (fils levés vifs, fils baissés sombres)
		const leves: [number, number, number, number, number][] = [];
		for (let col = 0; col < nCol; col++) if (!dessus(R, col)) { const x = x0 + col * sp; leves.push([hC(col), x, -10, x, p.y0 - sp * 0.5]); }
		c.globalAlpha = 0.35;
		const baisses: [number, number, number, number, number][] = [];
		for (let col = 0; col < nCol; col++) if (dessus(R, col)) { const x = x0 + col * sp; baisses.push([hC(col), x, -10, x, p.y0 - sp * 0.5]); }
		fils(baisses, true);
		c.globalAlpha = 1;
		fils(leves, true);
		// 5. le peigne qui tasse le rang, et la navette lumineuse
		const tasse = u > 0.72 ? Math.sin(Math.PI * borne((u - 0.72) / 0.28)) : 0, yp = p.y0 - sp * 0.9 + tasse * sp * 0.5;
		c.beginPath(); c.moveTo(0, yp); c.lineTo(L, yp);
		traitLumineux(c, (a) => teinte(hT(R), 60, 80, a), 2.2);
		c.globalCompositeOperation = 'lighter';
		if (u < 0.75) {
			const y = yRang(R);
			poserHalo(c, hT(R), xn, y, 120, 1);
			// la lueur qui court le long du fil neuf
			c.globalAlpha = 0.5;
			for (let q = 1; q < 10; q++) { const xx = xn - (versDroite ? 1 : -1) * q * 26; poserHalo(c, hT(R), xx, y, 26, 1 - q / 10); }
			c.globalAlpha = 1;
		}
		c.globalCompositeOperation = 'source-over';
		if (u < 0.75) {
			const y = yRang(R);
			c.fillStyle = teinte(hT(R), 40, 85); c.beginPath(); c.ellipse(xn, y, 58, ep * 0.6, 0, 0, TAU); c.fill();
			c.fillStyle = teinte(hT(R), 90, 55); c.beginPath(); c.ellipse(xn, y, 32, ep * 0.3, 0, 0, TAU); c.fill();
		}
		// une ombre douce sous le peigne
		const g = c.createLinearGradient(0, p.y0 - sp, 0, p.y0 + sp * 2);
		g.addColorStop(0, 'rgba(8,8,16,0)'); g.addColorStop(0.3, 'rgba(8,8,16,0.25)'); g.addColorStop(1, 'rgba(8,8,16,0)');
		c.fillStyle = g; c.fillRect(0, p.y0 - sp, L, sp * 3);
	},
};

/* ---------- 10. Les cubes isométriques ---------- */
const cubes: Motif = {
	id: 'cubes-isometriques',
	nom: 'Les cubes en vague',
	reglages: (r) => {
		const a = entre(r, 34, 46);
		return {a, A: a * entre(r, 2.6, 4), onde: parmi(r, ['cercles', 'diagonale', 'interference', 'spirale']), kf: entre(r, 0.45, 0.8), om: entre(r, 1.6, 2.6), dir: entre(r, 0, TAU),
			h0: entre(r, 0, 360), etendue: entre(r, 90, 220) * signe(r), bras: entier(r, 1, 3), sat: entre(r, 70, 95)};
	},
	dessiner: (c, t, p) => {
		const a = p.a, A = p.A, dmax = Math.ceil(540 / a) + 1, smin = Math.floor(-CY / (a / 2)) - 3, smax = Math.ceil((H - CY + A + a) / (a / 2)) + 2;
		const ca = Math.cos(p.dir), sa = Math.sin(p.dir), sx = 3 * Math.cos(t * 0.31), sy = 3 * Math.sin(t * 0.27);
		const vague = (i: number, j: number) => {
			if (p.onde === 'cercles') return 0.5 + 0.5 * Math.sin(Math.hypot(i, j) * p.kf - t * p.om);
			if (p.onde === 'diagonale') return 0.5 + 0.5 * Math.sin((i * ca + j * sa) * p.kf - t * p.om);
			if (p.onde === 'interference') return 0.25 * (2 + Math.sin(Math.hypot(i - sx, j - sy) * p.kf - t * p.om) + Math.sin(Math.hypot(i + sx, j + sy) * p.kf - t * p.om));
			return 0.5 + 0.5 * Math.sin(Math.hypot(i, j) * p.kf * 0.8 + Math.atan2(j, i) * p.bras - t * p.om);
		};
		const pics: [number, number, number, number][] = [];
		c.lineJoin = 'round';
		for (let s = smin; s <= smax; s++) {
			const Yb = CY + (s * a) / 2;
			for (let d = -dmax; d <= dmax; d++) {
				if (modulo(s + d, 2)) continue;
				const i = (s + d) / 2, j = (s - d) / 2, w = vague(i, j), h = A * w, X = CX + d * a, Y = Yb - h, prof = h + a * 1.5;
				if (Y - a / 2 > H || Y + a / 2 + prof < 0) continue;
				const hue = p.h0 + w * p.etendue;
				// côté gauche, côté droit, dessus
				c.fillStyle = teinte(hue, p.sat, 30 + 12 * w);
				c.beginPath(); c.moveTo(X - a, Y); c.lineTo(X, Y + a / 2); c.lineTo(X, Y + a / 2 + prof); c.lineTo(X - a, Y + prof); c.closePath(); c.fill();
				c.fillStyle = teinte(hue, p.sat, 18 + 8 * w);
				c.beginPath(); c.moveTo(X + a, Y); c.lineTo(X, Y + a / 2); c.lineTo(X, Y + a / 2 + prof); c.lineTo(X + a, Y + prof); c.closePath(); c.fill();
				c.fillStyle = teinte(hue, p.sat, 50 + 22 * w);
				c.beginPath(); c.moveTo(X, Y - a / 2); c.lineTo(X + a, Y); c.lineTo(X, Y + a / 2); c.lineTo(X - a, Y); c.closePath(); c.fill();
				c.strokeStyle = teinte(hue, 100, 82, 0.35 + 0.4 * w); c.lineWidth = 1.5; c.stroke();
				if (w > 0.9) pics.push([hue, X, Y, (w - 0.9) / 0.1]);
			}
		}
		c.globalCompositeOperation = 'lighter';
		for (const [h, X, Y, k] of pics) poserHalo(c, h, X, Y, a * 1.3, 0.35 * k);
		c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 11. Les anneaux de progression ---------- */
const anneaux: Motif = {
	id: 'anneaux-de-progression',
	nom: 'Les anneaux de progression',
	reglages: (r) => {
		const J = entier(r, 8, 12);
		return {J, K: entier(r, 6, 10), Ts: entre(r, 36, 60), h0: entre(r, 0, 360), etendue: entre(r, 160, 300) * signe(r), mode: parmi(r, ['chasse', 'souffle', 'chasse']),
			tirets: r() < 0.35 ? entier(r, 30, 60) : 0, alterne: r() < 0.5, rot: entre(r, 0.05, 0.2)};
	},
	dessiner: (c, t, p) => {
		const J = p.J, r0 = 70, r1 = 445, gap = (r1 - r0) / (J - 1), lw = gap * 0.52, tt = t + p.Ts * 0.37;
		for (let j = 0; j < J; j++) {
			const rr = r0 + j * gap, f = (p.K + j) / p.Ts, u = fract(tt * f), h = p.h0 + (j * p.etendue) / J, sens = p.alterne && j % 2 ? -1 : 1;
			const a0 = -Math.PI / 2 + sens * t * p.rot * (j % 3 === 0 ? 1 : 0.4);
			let tete: number, queue: number, plein: number;
			if (p.mode === 'chasse') { tete = doux(Math.min(1, u * 2)); queue = doux(Math.max(0, u * 2 - 1)); plein = Math.max(0, 1 - Math.abs(u - 0.5) * 9); }
			else { tete = doux(u < 0.5 ? u * 2 : 2 - u * 2); queue = 0; plein = Math.max(0, 1 - Math.abs(u - 0.5) * 9); }
			// la piste
			c.beginPath(); c.arc(CX, CY, rr, 0, TAU); c.strokeStyle = teinte(h, 60, 60, 0.08); c.lineWidth = lw; c.setLineDash([]); c.stroke();
			if (tete - queue < 0.003) continue;
			const d = a0 + sens * queue * TAU, e = a0 + sens * tete * TAU;
			c.beginPath(); c.arc(CX, CY, rr, Math.min(d, e), Math.max(d, e));
			c.lineCap = p.tirets ? 'butt' : 'round';
			if (p.tirets) { const per = (TAU * rr) / p.tirets; c.setLineDash([per * 0.62, per * 0.38]); c.lineDashOffset = 0; }
			traitLumineux(c, (al) => teinte(h + tete * 30, 100, 62 + 14 * plein, al), lw / 1.7);
			c.setLineDash([]);
			c.globalCompositeOperation = 'lighter';
			const xe = CX + rr * Math.cos(e), ye = CY + rr * Math.sin(e);
			poserHalo(c, h + tete * 30, xe, ye, lw * (1.6 + 1.6 * plein), 0.8);
			if (plein > 0) { c.globalAlpha = plein * 0.5; c.beginPath(); c.arc(CX, CY, rr, 0, TAU); c.strokeStyle = teinte(h, 100, 80); c.lineWidth = lw * 1.6; c.stroke(); c.globalAlpha = 1; }
			c.globalCompositeOperation = 'source-over';
			poserBille(c, h + tete * 30, xe, ye, lw * 0.42);
		}
		c.globalCompositeOperation = 'lighter';
		poserHalo(c, p.h0 + t * 15, CX, CY, 46, 0.6);
		c.globalCompositeOperation = 'source-over';
	},
};

/* ---------- 12. Les bulles ---------- */
const bullesImg: Record<string, HTMLCanvasElement> = {};
/** une bulle de savon (bord irisé, reflet), pré-dessinée une fois par teinte */
function bulleImage(h: number): HTMLCanvasElement {
	const hq = Math.round(modulo(h, 360) / 10) * 10, k = 'u' + hq;
	if (bullesImg[k]) return bullesImg[k];
	const R = 80, cv = document.createElement('canvas'); cv.width = cv.height = R * 2;
	const c = cv.getContext('2d')!;
	const g = c.createRadialGradient(R, R, 0, R, R, R);
	g.addColorStop(0, teinte(hq, 100, 70, 0.03)); g.addColorStop(0.7, teinte(hq, 100, 70, 0.09)); g.addColorStop(0.88, teinte(hq + 30, 100, 72, 0.42));
	g.addColorStop(0.965, teinte(hq + 60, 100, 85, 1)); g.addColorStop(1, teinte(hq + 60, 100, 70, 0));
	c.fillStyle = g; c.beginPath(); c.arc(R, R, R, 0, TAU); c.fill();
	const cg = c.createConicGradient(0.6, R, R);
	for (let q = 0; q <= 6; q++) cg.addColorStop(q / 6, teinte(hq + q * 60, 100, 70, q % 2 ? 0.55 : 0.15));
	c.strokeStyle = cg; c.lineWidth = R * 0.07; c.beginPath(); c.arc(R, R, R * 0.93, 0, TAU); c.stroke();
	const re = c.createRadialGradient(R * 0.62, R * 0.55, 0, R * 0.62, R * 0.55, R * 0.34);
	re.addColorStop(0, 'rgba(255,255,255,0.95)'); re.addColorStop(0.35, 'rgba(255,255,255,0.45)'); re.addColorStop(1, 'rgba(255,255,255,0)');
	c.fillStyle = re; c.beginPath(); c.ellipse(R * 0.62, R * 0.55, R * 0.34, R * 0.24, -0.7, 0, TAU); c.fill();
	c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = R * 0.05; c.lineCap = 'round';
	c.beginPath(); c.arc(R, R, R * 0.78, 0.25 * Math.PI, 0.55 * Math.PI); c.stroke();
	return (bullesImg[k] = cv);
}
const bulles: Motif = {
	id: 'bulles',
	nom: 'Les bulles',
	reglages: (r) => {
		const nv = entier(r, 3, 5);
		return {hs: teintesPalette(r, 6), delta: entre(r, 0.2, 0.3), rmin: 16, rmax: entre(r, 72, 96), sel: entre(r, 0, 1000), sources: Array.from({length: nv}, (_, i) => 80 + ((920 * (i + 0.5)) / nv) + entre(r, -40, 40)),
			rayons: entier(r, 3, 5), hRayon: entre(r, 180, 260)};
	},
	dessiner: (c, t, p) => {
		// des rayons de lumière qui tombent d'en haut, en se balançant
		c.globalCompositeOperation = 'lighter';
		for (let k = 0; k < p.rayons; k++) {
			const x = ((k + 0.5) / p.rayons) * L + 80 * Math.sin(t * 0.13 + k * 2.1), larg = 90 + 50 * Math.sin(t * 0.21 + k);
			const g = c.createLinearGradient(0, 0, 0, H);
			g.addColorStop(0, teinte(p.hRayon, 80, 70, 0.07)); g.addColorStop(1, teinte(p.hRayon, 80, 70, 0));
			c.fillStyle = g; c.beginPath(); c.moveTo(x - larg * 0.4, 0); c.lineTo(x + larg * 0.4, 0); c.lineTo(x + larg * 1.3 - 160, H); c.lineTo(x - larg * 1.3 - 160, H); c.closePath(); c.fill();
		}
		// les petites bulles qui montent en filet depuis le fond
		const dm = 0.15;
		for (let v = 0; v < p.sources.length; v++) {
			const sx = p.sources[v];
			for (let k = Math.floor((t - 7) / dm); k <= Math.floor(t / dm); k++) {
				const tau = t - k * dm, sd = k * 13.1 + v * 7.7 + p.sel, rr = 3 + 4.5 * hasard(sd), vv = 150 + 90 * hasard(sd + 1), y = H + 10 - vv * tau - 10 * tau * tau;
				if (y < -10 || tau < 0) continue;
				const x = sx + (hasard(sd + 2) - 0.5) * 16 * tau + 4 * Math.sin(tau * 6 + sd);
				c.globalAlpha = Math.min(1, tau * 3);
				c.drawImage(bulleImage(p.hs[v % p.hs.length]), x - rr, y - rr, rr * 2, rr * 2);
			}
		}
		c.globalAlpha = 1;
		// les grandes bulles : nées en bas à un rythme fixe, elles montent en ondulant et éclatent près du haut
		const tMax = 15;
		for (let k = Math.floor((t - tMax) / p.delta); k <= Math.floor(t / p.delta); k++) {
			const tau = t - k * p.delta, sd = k * 3.7 + p.sel;
			if (tau < 0) continue;
			const rr = p.rmin + (p.rmax - p.rmin) * Math.pow(hasard(sd), 1.5), vv = 55 + rr * 1.5, x0 = 70 + 940 * hasard(sd + 1);
			const yPop = 50 + 300 * hasard(sd + 2), y0 = H + rr, tPop = (-vv + Math.sqrt(vv * vv + 4 * 5 * (y0 - yPop))) / (2 * 5);
			const h = p.hs[Math.floor(hasard(sd + 3) * p.hs.length)] + 20 * Math.sin(tau * 0.5);
			const A = 5 + rr * 0.28, om = 2.6 - rr * 0.016, ph = hasard(sd + 4) * TAU;
			if (tau < tPop) {
				const y = y0 - vv * tau - 5 * tau * tau, x = x0 + A * Math.sin(om * tau + ph), sc = doux(tau / 0.5), et = 1 + 0.06 * Math.sin(om * 2 * tau + ph);
				const w = rr * sc * et, hh = (rr * sc) / et;
				c.drawImage(bulleImage(h), x - w, y - hh, w * 2, hh * 2);
			} else if (tau < tPop + 0.32) {
				// l'éclatement : un anneau qui s'ouvre et des gouttelettes
				const q = (tau - tPop) / 0.32, y = y0 - vv * tPop - 5 * tPop * tPop, x = x0 + A * Math.sin(om * tPop + ph);
				c.beginPath(); c.arc(x, y, rr * (1 + 0.5 * q), 0, TAU); c.strokeStyle = teinte(h, 100, 82, 0.8 * (1 - q)); c.lineWidth = 3 * (1 - q) + 0.5; c.stroke();
				poserHalo(c, h, x, y, rr * (1.2 + q), 0.5 * (1 - q));
				c.fillStyle = teinte(h, 100, 85, 1 - q);
				for (let g2 = 0; g2 < 9; g2++) {
					const an = (g2 / 9) * TAU + sd, dd = rr * (1 + 1.1 * q);
					c.beginPath(); c.arc(x + Math.cos(an) * dd, y + Math.sin(an) * dd + 40 * q * q, 3 * (1 - q) + 0.5, 0, TAU); c.fill();
				}
			}
		}
		c.globalCompositeOperation = 'source-over';
	},
};

export const MOTIFS_D: Motif[] = [triDeBarres, triEnCercle, engrenages, dominos, sablier, bocal, horloge, ruban, tissage, cubes, anneaux, bulles];
