// 3.34 : le peintre, point par point, des styles calculés. Des anneaux et des billes en vraie matière (porcelaine, verre, sucre, glace, biscuit, acier, laque) :
// leur dessin tourne avec eux, la lumière, elle, ne bouge jamais (elle vient d'en haut à gauche, comme partout dans Clap), et les billes roulent vraiment.
// Tout se peint dans un « écran » (un tableau de couleurs), posé ensuite d'un coup sur la toile : c'est bien plus rapide que mille traits. Jamais de lueur.
export type Ecran = {l: number; h: number; im: ImageData; px: Uint32Array};
export const ecran = (l: number, h: number): Ecran => { const im = new ImageData(l, h); return {l, h, im, px: new Uint32Array(im.data.buffer)}; };
export const couleur = (hex: string): [number, number, number] => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

/* ---------- la lumière ---------- */
export type Genre = 'glacee' | 'mate' | 'sucre' | 'verre' | 'glace' | 'metal';
/** pour chaque pente (128 × 128 : la gauche-droite, le haut-bas) : `jour` éclaire la couleur (256 = telle quelle), `eclat` ajoute le reflet de la fenêtre,
 *  `dedans` est la lumière qui ressort de l'autre côté d'une matière transparente */
export type Lumiere = {jour: Uint16Array; eclat: Uint8Array; dedans: Uint8Array};
const LUMIERES = new Map<Genre, Lumiere>(), lisse = (a: number, b: number, x: number) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const LX = -0.47, LY = -0.58, LZ = 0.665, LP = Math.hypot(LX, LY);
export const lumiere = (genre: Genre): Lumiere => {
	const deja = LUMIERES.get(genre); if (deja) return deja;
	const n = 128, jour = new Uint16Array(n * n), eclat = new Uint8Array(n * n), dedans = new Uint8Array(n * n);
	const [base, force, vernis] = ({glacee: [0.50, 0.66, 1], mate: [0.44, 0.74, 0.04], sucre: [0.60, 0.50, 0.85], verre: [0.80, 0.24, 1], glace: [0.74, 0.32, 0.8], metal: [0, 0, 0.9]} as Record<Genre, [number, number, number]>)[genre];
	for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
		let x = (i + 0.5) / 64 - 1, y = (j + 0.5) / 64 - 1; const d = Math.hypot(x, y); if (d > 0.999) { x *= 0.999 / d; y *= 0.999 / d; }
		const z = Math.sqrt(1 - x * x - y * y), l = Math.max(0, x * LX + y * LY + z * LZ), sol = Math.max(0, x * 0.5 + y * 0.62 - z * 0.1), k = j * n + i;
		const rx = 2 * z * x, ry = 2 * z * y, rz = 2 * z * z - 1, c = rx * LX + ry * LY + rz * LZ;   // ce que l'œil voit dans le reflet
		let fen = 0; if (c > 0.2) { const u = (rx * LY - ry * LX) / LP / c, v = ((rx * LX + ry * LY) * LZ / LP - rz * LP) / c; fen = lisse(0.40, 0.27, Math.abs(u)) * lisse(0.50, 0.36, Math.abs(v)) * (0.45 + 0.55 * Math.min(lisse(0.012, 0.045, Math.abs(u)), lisse(0.012, 0.045, Math.abs(v)))); }
		const large = c > 0 ? c ** 22 : 0, bord = (1 - z) ** 3;
		if (genre === 'metal') { const h = 0.5 - 0.5 * ry - 0.22 * rx; jour[k] = 256 * (0.34 + 0.74 * lisse(0.18, 0.95, h) + 0.16 * lisse(0.30, 0.05, h) - 0.20 * Math.exp(-(((h - 0.47) / 0.07) ** 2))); }
		else jour[k] = 256 * (base + force * l + 0.14 * sol + (genre === 'glace' ? 0.34 * Math.max(0, -(x * LX + y * LY) / LP) ** 1.4 : 0));
		eclat[k] = Math.min(255, 255 * (vernis * (fen * 0.86 + large * 0.20 + bord * (0.10 + 0.5 * sol)) + (1 - vernis) * large * 0.10));
		dedans[k] = Math.min(255, 255 * Math.max(0, -(x * LX + y * LY) / LP) ** 1.6 * (0.35 + 0.65 * z) * 0.95);
	}
	const L = {jour, eclat, dedans}; LUMIERES.set(genre, L); return L;
};

/* ---------- les anneaux ---------- */
/** la matière d'un anneau, déroulée : `lu` colonnes le long du tour (la première au milieu de l'ouverture), `hv` rangées du bord intérieur au bord extérieur.
 *  Le dessin est posé sur le dessus arrondi : il se resserre vers les deux bords (`rang`), comme sur un vrai tube.
 *  `teinte` : la matière est transparente ; l'opacité du dessin dit alors ce qui est pris dedans (bulles, fêlures) */
export type Bague = {c: HTMLCanvasElement; g: CanvasRenderingContext2D; lu: number; hv: number; coul: Uint32Array; bu?: Int8Array; bv?: Int8Array; lum: Lumiere; teinte?: [number, number, number]; passe?: Uint16Array; rang: Uint8Array};
const TOUR = 65536, KA = (2 * Math.PI) / TOUR, AT = (() => { const a = new Uint16Array(1026); for (let i = 0; i < 1026; i++) a[i] = Math.round(Math.atan(i / 1024) / KA); return a; })();
const tour = (a: number) => Math.round(a / KA) & 65535;
/** relit une partie du dessin déroulé (après y avoir ajouté une fêlure) */
export const relire = (B: Bague, x = 0, l = B.lu) => { const a = Math.max(0, Math.floor(x)), b = Math.min(B.lu, Math.ceil(x + l)); if (b <= a) return; const s = new Uint32Array(B.g.getImageData(a, 0, b - a, B.hv).data.buffer); if (b - a === B.lu) B.coul.set(s); else for (let v = 0; v < B.hv; v++) B.coul.set(s.subarray(v * (b - a), (v + 1) * (b - a)), v * B.lu + a); };
/** une bague dont le dessin (et le relief, s'il y en a un : le noir est creux, le blanc est haut) est peint par `peindre`, en points de l'écran : `L` le long, `H` en travers */
export const bague = (L: number, H: number, res: number, genre: Genre, peindre: (g: CanvasRenderingContext2D, L: number, H: number) => void, relief?: (g: CanvasRenderingContext2D, L: number, H: number) => void, teinte?: [number, number, number]): Bague => {
	const lu = Math.max(8, Math.round(L * res)), hv = Math.max(6, Math.round(H * res)), neuve = () => { const c = document.createElement('canvas'); c.width = lu; c.height = hv; const g = c.getContext('2d', {willReadFrequently: true})!; g.setTransform(lu / L, 0, 0, hv / H, 0, 0); return {c, g}; };
	const {c, g} = neuve(); peindre(g, L, H); const B: Bague = {c, g, lu, hv, coul: new Uint32Array(lu * hv), lum: lumiere(genre), teinte, rang: Uint8Array.from({length: 258}, (_, i) => Math.min(hv - 1, Math.max(0, Math.floor((0.5 + Math.asin(Math.min(1, Math.max(-1, i / 128 - 1))) / Math.PI) * hv))))}; relire(B);
	if (relief) {
		const r = neuve(); relief(r.g, L, H); const p = r.g.getImageData(0, 0, lu, hv).data, bu = new Int8Array(lu * hv), bv = new Int8Array(lu * hv), k = 0.75 * res, b = (q: number) => Math.max(-90, Math.min(90, q));
		for (let v = 0; v < hv; v++) for (let u = 0; u < lu; u++) { const i = v * lu + u, a = p[(v * lu + Math.max(0, u - 1)) * 4], d = p[(v * lu + Math.min(lu - 1, u + 1)) * 4], h = p[(Math.max(0, v - 1) * lu + u) * 4], o = p[(Math.min(hv - 1, v + 1) * lu + u) * 4]; bu[i] = b((a - d) * k); bv[i] = b((h - o) * k); }
		B.bu = bu; B.bv = bv;
	}
	if (teinte) { const t = B.passe = new Uint16Array(33 * 3); for (let i = 0; i < 33; i++) { const z = Math.sqrt(Math.max(0, 1 - (i / 32) ** 2)), bord = i > 25 ? 1 - 0.42 * ((i - 25) / 7) ** 2 : 1; for (let q = 0; q < 3; q++) t[i * 3 + q] = 256 * Math.pow(teinte[q] / 255, 0.30 + 1.05 * z) * bord; } }
	return B;
};
/** l'anneau : centre, rayon (au milieu de sa matière), demi-largeur `s`, l'angle de son ouverture et sa largeur. `fond` : ce qu'il y a derrière (pour voir au travers) ;
 *  sans fond, il se peint sur du vide (un morceau, qu'on posera ailleurs). `decale` : de combien son dessin est tourné par rapport à son ouverture */
export const peindreAnneau = (E: Ecran, B: Bague, cx: number, cy: number, R: number, s: number, rot: number, ouv: number, fond?: Uint32Array, decale = 0) => {
	const {l, h, px} = E, {lu, coul, bu, bv, passe, teinte, rang} = B, dc = tour(decale), {jour, eclat, dedans} = B.lum, vide = !fond, ri = tour(rot), demi = Math.round(ouv / 2 / KA), ext = R + s + 1, int = R - s - 1, is = 1 / s, kc = KA * is;
	const [t0, t1, t2] = teinte || [0, 0, 0], y0 = Math.max(0, Math.ceil(cy - ext)), y1 = Math.min(h - 1, Math.floor(cy + ext));
	for (let y = y0; y <= y1; y++) {
		const dy = y + 0.5 - cy, ay = dy < 0 ? -dy : dy, q0 = ext * ext - dy * dy; if (q0 <= 0) continue; const xe = Math.sqrt(q0), xi = ay < int ? Math.sqrt(int * int - dy * dy) : 0;
		for (let c = 0; c < 2; c++) {
			if (c && !xi) break; const x0 = Math.max(0, Math.ceil((c ? cx + xi : cx - xe) - 0.5)), x1 = Math.min(l - 1, Math.floor((c || !xi ? cx + xe : cx - xi) - 0.5));
			for (let x = x0, i = y * l + x0; x <= x1; x++, i++) {
				const dx = x + 0.5 - cx, ax = dx < 0 ? -dx : dx, r = Math.sqrt(dx * dx + dy * dy), q = (r - R) * is;
				let a = ax > ay ? AT[((ay / ax) * 1024) | 0] : 16384 - AT[((ax / (ay || 1e-6)) * 1024) | 0]; if (dx < 0) a = 32768 - a; if (dy < 0) a = 65536 - a;
				let rel = (a - ri) & 65535, aq = q < 0 ? -q : q, nt = 0; const dg = rel < 32768 ? rel : 65536 - rel;
				if (dg < demi) { const e = (demi - dg) * r * kc; if (e >= 1.2) continue; nt = rel < 32768 ? -e : e; aq = Math.sqrt(q * q + e * e); rel = rel < 32768 ? demi : 65536 - demi; }   // le bout de l'anneau est rond
				let couv = (1 - aq) * s + 0.5; if (couv <= 0) continue; if (couv > 1) couv = 1;
				const ca = dx / r, sa = dy / r, u = (((rel + dc) & 65535) * lu) >>> 16, k = (q <= -1 ? 0 : rang[((q + 1) * 128) | 0]) * lu + u, m = coul[k];
				let nr = q, n2 = nt; if (bu) { nr += bv![k] * 0.0075; n2 += bu[k] * 0.0075; }
				let nx = nr * ca - n2 * sa, ny = nr * sa + n2 * ca; if (nx > 0.99) nx = 0.99; else if (nx < -0.99) nx = -0.99; if (ny > 0.99) ny = 0.99; else if (ny < -0.99) ny = -0.99;
				const li = (((ny + 1) * 64) | 0) * 128 + (((nx + 1) * 64) | 0), j = jour[li], e = eclat[li]; let R_: number, G_: number, B_: number, op = 1;
				if (passe) {
					const iz = aq >= 1 ? 96 : ((aq * 32) | 0) * 3, mo = m >>> 24, dd = dedans[li]; let f = 0xffe6e6e6;
					if (fond) { const w = q * s * 0.85; let bx = (x - ca * w) | 0, by = (y - sa * w) | 0; if (bx < 0) bx = 0; else if (bx >= l) bx = l - 1; if (by < 0) by = 0; else if (by >= h) by = h - 1; f = fond[by * l + bx]; } else op = 0.62 + 0.38 * aq * aq;
					R_ = ((((f & 255) * passe[iz]) >> 8) * j >> 8) + ((dd * t0) >> 8); G_ = (((((f >> 8) & 255) * passe[iz + 1]) >> 8) * j >> 8) + ((dd * t1) >> 8); B_ = (((((f >> 16) & 255) * passe[iz + 2]) >> 8) * j >> 8) + ((dd * t2) >> 8);
					if (mo) { const w = mo / 255; R_ += ((((m & 255) * j) >> 8) - R_) * w; G_ += (((((m >> 8) & 255) * j) >> 8) - G_) * w; B_ += (((((m >> 16) & 255) * j) >> 8) - B_) * w; op += (1 - op) * w; }
					R_ += e; G_ += e; B_ += e; if (e > 60) op += (1 - op) * (e / 255);
				} else { R_ = (((m & 255) * j) >> 8) + e; G_ = ((((m >> 8) & 255) * j) >> 8) + e; B_ = ((((m >> 16) & 255) * j) >> 8) + e; }
				if (R_ > 255) R_ = 255; if (G_ > 255) G_ = 255; if (B_ > 255) B_ = 255;
				if (vide) { px[i] = ((couv * op * 255) << 24) | ((B_ | 0) << 16) | ((G_ | 0) << 8) | (R_ | 0); continue; }
				if (couv < 1) { const o = px[i], w = 1 - couv; R_ = R_ * couv + (o & 255) * w; G_ = G_ * couv + ((o >> 8) & 255) * w; B_ = B_ * couv + ((o >> 16) & 255) * w; }
				px[i] = 0xff000000 | ((B_ | 0) << 16) | ((G_ | 0) << 8) | (R_ | 0);
			}
		}
	}
};
/** l'ombre d'un anneau sur ce qu'il y a dessous : on l'appelle avec un centre décalé vers le bas à droite. `teinte` : une matière transparente laisse passer sa couleur */
export const ombreAnneau = (E: Ecran, cx: number, cy: number, R: number, s: number, rot: number, ouv: number, flou: number, force: number, teinte?: [number, number, number]) => {
	const {l, h, px} = E, ri = tour(rot), demi = Math.round(ouv / 2 / KA), large = s + flou, ext = R + large, int = R - large, nb = Math.ceil(large * 4) + 2, D = new Uint16Array(nb);
	for (let i = 0; i < nb; i++) D[i] = 256 * lisse(s + flou, s - flou * 0.9, i / 4) * force;
	const [t0, t1, t2] = teinte ? teinte.map((v) => 0.12 + (0.80 * v) / 255) : [0, 0, 0], y0 = Math.max(0, Math.ceil(cy - ext)), y1 = Math.min(h - 1, Math.floor(cy + ext)), i2f = 1 / (2 * flou), ox = Math.cos(rot), oy = Math.sin(rot), loin = Math.cos(Math.min(Math.PI, ouv / 2 + (2 * flou) / Math.max(1, int)));
	for (let y = y0; y <= y1; y++) {
		const dy = y + 0.5 - cy, ay = dy < 0 ? -dy : dy, q0 = ext * ext - dy * dy; if (q0 <= 0) continue; const xe = Math.sqrt(q0), xi = ay < int ? Math.sqrt(int * int - dy * dy) : 0;
		for (let c = 0; c < 2; c++) {
			if (c && !xi) break; const x0 = Math.max(0, Math.ceil((c ? cx + xi : cx - xe) - 0.5)), x1 = Math.min(l - 1, Math.floor((c || !xi ? cx + xe : cx - xi) - 0.5));
			for (let x = x0, i = y * l + x0; x <= x1; x++, i++) {
				const dx = x + 0.5 - cx, ax = dx < 0 ? -dx : dx, r = Math.sqrt(dx * dx + dy * dy), q = r > R ? r - R : R - r; let d = D[(q * 4) | 0]; if (!d) continue; let bout = 1;
				if (dx * ox + dy * oy > r * loin) {   // près de l'ouverture seulement : l'ombre des deux bouts
				let a = ax > ay ? AT[((ay / ax) * 1024) | 0] : 16384 - AT[((ax / (ay || 1e-6)) * 1024) | 0]; if (dx < 0) a = 32768 - a; if (dy < 0) a = 65536 - a;
				const rel = (a - ri) & 65535, e = ((rel < 32768 ? rel : 65536 - rel) - demi) * r * KA; if (e < flou) { bout = (e + flou) * i2f; if (bout <= 0) continue; } d *= bout; }
				const o = px[i], w = 256 - d;
				if (teinte) { const k = d / 256, R_ = (o & 255) * (1 - k + k * t0), G_ = ((o >> 8) & 255) * (1 - k + k * t1), B_ = ((o >> 16) & 255) * (1 - k + k * t2); px[i] = 0xff000000 | ((B_ | 0) << 16) | ((G_ | 0) << 8) | (R_ | 0); }
				else px[i] = 0xff000000 | (((((o >> 16) & 255) * w) >> 8) << 16) | (((((o >> 8) & 255) * w) >> 8) << 8) | (((o & 255) * w) >> 8);
			}
		}
	}
};

/* ---------- les tiges, les cubes, les palets ---------- */
const serrer = (v: number) => (v > 0.99 ? 0.99 : v < -0.99 ? -0.99 : v);
/** une tige couchée (un crayon, un tube, un bambou, un sucre d'orge…), tournée d'un angle `a` autour de son départ : `long` est sa longueur, `prof` son épaisseur
 *  (un demi-diamètre tous les demi-points, d'un bout à l'autre, avant l'échelle `e`). Son dessin est une bague déroulée ; elle peut rouler sur elle-même (`roule`, de 0 à 1 pour un tour) */
export const peindreTige = (E: Ecran, B: Bague, x0: number, y0: number, a: number, long: number, prof: Float32Array, gros: number, roule = 0, e = 1) => {
	const {l, h, px} = E, {lu, hv, coul, bu, bv, passe, teinte, rang} = B, {jour, eclat, dedans} = B.lum, ca = Math.cos(a), sa = Math.sin(a), pp = 2 / e, [t0, t1, t2] = teinte || [0, 0, 0], nb = prof.length - 1, dv = Math.round(roule * hv * 2), ku = lu / long;
	const X = [x0, x0 + ca * long], Y = [y0, y0 + sa * long], xa = Math.max(0, Math.floor(Math.min(...X) - gros - 1)), xb = Math.min(l - 1, Math.ceil(Math.max(...X) + gros + 1)), ya = Math.max(0, Math.floor(Math.min(...Y) - gros - 1)), yb = Math.min(h - 1, Math.ceil(Math.max(...Y) + gros + 1));
	for (let y = ya; y <= yb; y++) for (let x = xa, i = y * l + xa; x <= xb; x++, i++) {
		const dx = x + 0.5 - x0, dy = y + 0.5 - y0, v = dy * ca - dx * sa, av = v < 0 ? -v : v; if (av > gros + 1) continue; const u = dx * ca + dy * sa; if (u < -0.5 || u > long + 0.5) continue;
		const up = u * pp, iu = up < 0 ? 0 : up > nb ? nb : up | 0, r = prof[iu] * e; let couv = (r - av + 0.5) * Math.min(1, u + 0.5, long - u + 0.5); if (couv <= 0) continue; if (couv > 1) couv = 1;
		const q = v / (r || 1), pen = (prof[Math.min(nb, iu + 2)] - prof[Math.max(0, iu - 2)]) * 0.5, im = 1 / Math.sqrt(1 + pen * pen); let rg = rang[q <= -1 ? 0 : q >= 1 ? 256 : ((q + 1) * 128) | 0]; if (dv) rg = (rg + dv) % hv;
		const k = rg * lu + Math.min(lu - 1, Math.max(0, (u * ku) | 0)), m = coul[k]; let nl = -pen * im, nv = q * im; if (bu) { nl += bu[k] * 0.0075; nv += bv![k] * 0.0075; }
		const nx = serrer(nl * ca - nv * sa), ny = serrer(nl * sa + nv * ca), li = (((ny + 1) * 64) | 0) * 128 + (((nx + 1) * 64) | 0), j = jour[li], ec = eclat[li]; let R_: number, G_: number, B_: number, op = 1;
		if (passe) { const aq = q < 0 ? -q : q, iz = aq >= 1 ? 96 : ((aq * 32) | 0) * 3, mo = (m >>> 24) / 255, dd = dedans[li]; op = 0.66 + 0.34 * aq * aq; R_ = (((235 * passe[iz]) >> 8) * j >> 8) + ((dd * t0) >> 8); G_ = (((235 * passe[iz + 1]) >> 8) * j >> 8) + ((dd * t1) >> 8); B_ = (((235 * passe[iz + 2]) >> 8) * j >> 8) + ((dd * t2) >> 8); if (mo) { R_ += ((((m & 255) * j) >> 8) - R_) * mo; G_ += (((((m >> 8) & 255) * j) >> 8) - G_) * mo; B_ += (((((m >> 16) & 255) * j) >> 8) - B_) * mo; op += (1 - op) * mo; } R_ += ec; G_ += ec; B_ += ec; if (ec > 60) op += (1 - op) * (ec / 255); }
		else { R_ = (((m & 255) * j) >> 8) + ec; G_ = ((((m >> 8) & 255) * j) >> 8) + ec; B_ = ((((m >> 16) & 255) * j) >> 8) + ec; }
		if (R_ > 255) R_ = 255; if (G_ > 255) G_ = 255; if (B_ > 255) B_ = 255; px[i] = ((couv * op * 255) << 24) | ((B_ | 0) << 16) | ((G_ | 0) << 8) | (R_ | 0);
	}
};
/** le dessus d'un cube posé, vu d'en haut : un carré de demi-côté `d`, aux arêtes arrondies (`b`), tourné d'un angle `a` ; la lumière, elle, reste à sa place */
export const peindreCube = (E: Ecran, genre: Genre, c: [number, number, number], x: number, y: number, d: number, b: number, a: number, creux = 0) => {
	const {l, h, px} = E, {jour, eclat} = lumiere(genre), ca = Math.cos(a), sa = Math.sin(a), g = d * (Math.abs(ca) + Math.abs(sa)) + 1, int = d - b, x0 = Math.max(0, Math.floor(x - g)), x1 = Math.min(l - 1, Math.ceil(x + g)), y1 = Math.min(h - 1, Math.ceil(y + g)), plat = 64 * 128 + 64, bombe = creux / d;
	for (let j = Math.max(0, Math.floor(y - g)); j <= y1; j++) for (let i = x0, k = j * l + x0; i <= x1; i++, k++) {
		const dx = i + 0.5 - x, dy = j + 0.5 - y, u = dx * ca + dy * sa, v = dy * ca - dx * sa, qu = (u < 0 ? -u : u) - int, qv = (v < 0 ? -v : v) - int; if (qu > b + 1 || qv > b + 1) continue; let li = plat, couv = 1;
		const pu = qu > 0 ? qu : 0, pv = qv > 0 ? qv : 0, r = Math.sqrt(pu * pu + pv * pv);
		if (r > 0 || bombe) { couv = b - r + 0.5; if (couv <= 0) continue; if (couv > 1) couv = 1; const nu = (r ? (u < 0 ? -pu : pu) / b : 0) + u * bombe / d, nv = (r ? (v < 0 ? -pv : pv) / b : 0) + v * bombe / d, nx = serrer(nu * ca - nv * sa), ny = serrer(nu * sa + nv * ca); li = (((ny + 1) * 64) | 0) * 128 + (((nx + 1) * 64) | 0); }
		const w = jour[li], e = eclat[li]; let R_ = ((c[0] * w) >> 8) + e, G_ = ((c[1] * w) >> 8) + e, B_ = ((c[2] * w) >> 8) + e; if (R_ > 255) R_ = 255; if (G_ > 255) G_ = 255; if (B_ > 255) B_ = 255; px[k] = ((couv * 255) << 24) | (B_ << 16) | (G_ << 8) | R_;
	}
};
/** un gros jeton de jeu : son bord arrondi porte `n` raies claires qui tournent avec lui, une rainure le sépare du dessus */
export const peindrePalet = (E: Ecran, c: [number, number, number], raie: [number, number, number], dessus: [number, number, number], x: number, y: number, r: number, a: number, n = 8) => {
	const {l, h, px} = E, {jour, eclat} = lumiere('glacee'), x0 = Math.max(0, Math.floor(x - r - 1)), x1 = Math.min(l - 1, Math.ceil(x + r + 1)), y1 = Math.min(h - 1, Math.ceil(y + r + 1)), b = r * 0.20, g0 = r * 0.70, ra = Math.round(a / KA) & 65535;
	for (let j = Math.max(0, Math.floor(y - r - 1)); j <= y1; j++) for (let i = x0, k = j * l + x0; i <= x1; i++, k++) {
		const dx = i + 0.5 - x, dy = j + 0.5 - y, d2 = dx * dx + dy * dy; if (d2 > (r + 1) * (r + 1)) continue; const d = Math.sqrt(d2); let m = dessus, q = 0;
		if (d > g0) { const ax = dx < 0 ? -dx : dx, ay = dy < 0 ? -dy : dy; let t = ax > ay ? AT[((ay / ax) * 1024) | 0] : 16384 - AT[((ax / (ay || 1e-6)) * 1024) | 0]; if (dx < 0) t = 32768 - t; if (dy < 0) t = 65536 - t; m = ((((t - ra) & 65535) * n) >> 15) & 1 ? raie : c; q = d > r - b ? (d - r + b) / b : d < g0 + 2.6 ? -0.55 : 0; } else if (d > g0 - 2.4) q = 0.6;
		let couv = r - d + 0.5; if (couv <= 0) continue; if (couv > 1) couv = 1; const nx = serrer((dx / (d || 1)) * q), ny = serrer((dy / (d || 1)) * q), li = (((ny + 1) * 64) | 0) * 128 + (((nx + 1) * 64) | 0), w = jour[li], e = eclat[li];
		let R_ = ((m[0] * w) >> 8) + e, G_ = ((m[1] * w) >> 8) + e, B_ = ((m[2] * w) >> 8) + e; if (R_ > 255) R_ = 255; if (G_ > 255) G_ = 255; if (B_ > 255) B_ = 255; px[k] = ((couv * 255) << 24) | (B_ << 16) | (G_ << 8) | R_;
	}
};

/* ---------- les billes ---------- */
/** ce qui est peint sur une bille : la couleur de chaque direction (x, y, z), rangée dans un carré plié en huit */
export type Peau = {n: number; px: Uint32Array; lum: Lumiere; clair: boolean};
const PEAUX = new Map<string, Peau>();
export const peau = (cle: string, genre: Genre, f: (x: number, y: number, z: number) => [number, number, number], n = 96): Peau => {
	const k = `${cle}|${genre}|${n}`, deja = PEAUX.get(k); if (deja) return deja; const px = new Uint32Array(n * n);
	for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
		let r = 0, v = 0, b = 0;
		for (let q = 0; q < 4; q++) {
			let x = ((i + 0.25 + (q & 1) * 0.5) / n) * 2 - 1, y = ((j + 0.25 + (q >> 1) * 0.5) / n) * 2 - 1; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const u = (1 - Math.abs(y)) * (x < 0 ? -1 : 1), w = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = u; y = w; }
			const d = Math.hypot(x, y, z), c = f(x / d, y / d, z / d); r += c[0]; v += c[1]; b += c[2];
		}
		px[j * n + i] = 0xff000000 | (Math.round(b / 4) << 16) | (Math.round(v / 4) << 8) | Math.round(r / 4);
	}
	const P = {n, px, lum: lumiere(genre), clair: genre === 'verre' || genre === 'glace'}; if (PEAUX.size > 200) PEAUX.delete(PEAUX.keys().next().value as string); PEAUX.set(k, P); return P;
};
/** la bille, tournée comme elle a roulé : `M` contient neuf nombres à partir de `o` (sa position dans l'espace) */
export const peindreBille = (E: Ecran, P: Peau, x: number, y: number, r: number, M: Float32Array, o: number, vide = false) => {
	const {l, h, px} = E, {n, px: T} = P, {jour, eclat, dedans} = P.lum, ir = 1 / r, n2 = n / 2, y0 = Math.max(0, Math.ceil(y - r - 1)), y1 = Math.min(h - 1, Math.floor(y + r + 1)), clair = P.clair;
	const a0 = M[o], a1 = M[o + 1], a2 = M[o + 2], b0 = M[o + 3], b1 = M[o + 4], b2 = M[o + 5], c0 = M[o + 6], c1 = M[o + 7], c2 = M[o + 8];
	for (let j = y0; j <= y1; j++) {
		const ny0 = (j + 0.5 - y) * ir, dx = (r + 1) ** 2 - (j + 0.5 - y) ** 2; if (dx <= 0) continue; const w = Math.sqrt(dx), x0 = Math.max(0, Math.ceil(x - w - 0.5)), x1 = Math.min(l - 1, Math.floor(x + w - 0.5));
		for (let i = x0, k = j * l + x0; i <= x1; i++, k++) {
			let nx = (i + 0.5 - x) * ir, ny = ny0; const q = nx * nx + ny * ny, d = Math.sqrt(q); let couv = (1 - d) * r + 0.5; if (couv <= 0) continue; if (couv > 1) couv = 1; if (d > 0.99) { nx *= 0.99 / d; ny *= 0.99 / d; }
			const nz = Math.sqrt(1 - nx * nx - ny * ny), p = nx * a0 + ny * b0 + nz * c0, t = nx * a1 + ny * b1 + nz * c1, v = nx * a2 + ny * b2 + nz * c2, s = 1 / ((p < 0 ? -p : p) + (t < 0 ? -t : t) + (v < 0 ? -v : v)); let u = p * s, z = t * s;
			if (v < 0) { const g = (1 - (z < 0 ? -z : z)) * (u < 0 ? -1 : 1); z = (1 - (u < 0 ? -u : u)) * (z < 0 ? -1 : 1); u = g; }
			let iu = ((u + 1) * n2) | 0, iv = ((z + 1) * n2) | 0; if (iu >= n) iu = n - 1; if (iv >= n) iv = n - 1; const m = T[iv * n + iu], li = (((ny + 1) * 64) | 0) * 128 + (((nx + 1) * 64) | 0), g = jour[li], e = eclat[li];
			let R_ = (((m & 255) * g) >> 8) + e, G_ = ((((m >> 8) & 255) * g) >> 8) + e, B_ = ((((m >> 16) & 255) * g) >> 8) + e; if (clair) { const w2 = dedans[li] * 0.0022; R_ += (m & 255) * w2; G_ += ((m >> 8) & 255) * w2; B_ += ((m >> 16) & 255) * w2; }
			if (R_ > 255) R_ = 255; if (G_ > 255) G_ = 255; if (B_ > 255) B_ = 255;
			if (vide) { px[k] = ((couv * 255) << 24) | ((B_ | 0) << 16) | ((G_ | 0) << 8) | (R_ | 0); continue; }
			if (couv < 1) { const f = px[k], w2 = 1 - couv; R_ = R_ * couv + (f & 255) * w2; G_ = G_ * couv + ((f >> 8) & 255) * w2; B_ = B_ * couv + ((f >> 16) & 255) * w2; }
			px[k] = 0xff000000 | ((B_ | 0) << 16) | ((G_ | 0) << 8) | (R_ | 0);
		}
	}
};
/** l'ombre ronde d'une bille sur ce qu'il y a dessous */
export const ombreBoule = (E: Ecran, x: number, y: number, r: number, force = 0.5) => {
	const {l, h, px} = E, R = r * 1.28, i2 = 1 / (R * R), y0 = Math.max(0, Math.ceil(y - R)), y1 = Math.min(h - 1, Math.floor(y + R));
	for (let j = y0; j <= y1; j++) { const dy = j + 0.5 - y, x0 = Math.max(0, Math.ceil(x - R)), x1 = Math.min(l - 1, Math.floor(x + R)); for (let i = x0, k = j * l + x0; i <= x1; i++, k++) { const dx = i + 0.5 - x, q = 1 - (dx * dx + dy * dy) * i2; if (q <= 0) continue; const w = 256 * (1 - force * Math.min(1, q * 1.7) ** 1.4), o = px[k]; px[k] = 0xff000000 | (((((o >> 16) & 255) * w) >> 8) << 16) | (((((o >> 8) & 255) * w) >> 8) << 8) | (((o & 255) * w) >> 8); } }
};
/** comment chaque bille a roulé : `position(k, i)` rend [x, y, r] à la mesure k (ou NaN) ; neuf nombres par bille et par mesure. Une bille qui avance de sa longueur de tour fait un tour */
export const rouler = (nb: number, n: number, position: (k: number, i: number) => [number, number, number], graine = 0): Float32Array => {
	const S = new Float32Array(nb * n * 9);
	for (let i = 0; i < nb; i++) {
		let M = [1, 0, 0, 0, 1, 0, 0, 0, 1]; const tourner = (x: number, y: number, z: number, a: number) => { const c = Math.cos(a), s = Math.sin(a), t = 1 - c, Q = [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c], N: number[] = []; for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) N.push(Q[r * 3] * M[q] + Q[r * 3 + 1] * M[3 + q] + Q[r * 3 + 2] * M[6 + q]); M = N; };
		tourner(0.6, 0.48, 0.64, 0.7 + i * 1.9 + graine); let avant: [number, number, number] | null = null;
		for (let k = 0; k < n; k++) { const p = position(k, i); if (!Number.isNaN(p[0])) { if (avant) { const dx = p[0] - avant[0], dy = p[1] - avant[1], d = Math.hypot(dx, dy); if (d > 0.01 && d < 400) tourner(-dy / d, dx / d, 0, d / p[2]); } avant = p; } S.set(M, (k * nb + i) * 9); }
	}
	return S;
};

/* ---------- poser sur la toile ce qu'on a peint point par point ---------- */
const TOILES = new Map<string, HTMLCanvasElement>();
/** pose une couche : son coin (x, y), sa taille en points (l × h), ses points (d), et de combien l'agrandir (q ; 2 = elle a été calculée deux fois plus petite).
 *  Sa toile sert d'une image à l'autre : toujours la même taille, et le tour est effacé, sinon le bord de l'image d'avant déteint sur celle-ci
 *  (deux onglets se partagent la vidéo : une image ne dépend jamais de celle qu'on a peinte avant elle). */
export const poser = (g: CanvasRenderingContext2D, cle: string, I: {x: number; y: number; l: number; h: number; d: Uint8ClampedArray; q: number} | null) => {
  if (!I) return; let c = TOILES.get(cle); if (!c) { c = document.createElement('canvas'); c.width = 1088; c.height = 1928; TOILES.set(cle, c); } const p = c.getContext('2d')!; p.clearRect(I.l, 0, 2, I.h + 2); p.clearRect(0, I.h, I.l + 2, 2); p.putImageData(new ImageData(I.d as unknown as Uint8ClampedArray<ArrayBuffer>, I.l, I.h), 0, 0); g.drawImage(c, 0, 0, I.l, I.h, I.x, I.y, I.l * I.q, I.h * I.q);
};
