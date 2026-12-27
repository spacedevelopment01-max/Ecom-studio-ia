// Le sculpteur : il prend n'importe quel dessin (un SVG affiché dans la page) et le refait en pâte à modeler. Chaque forme est gonflée (son
// relief est calculé, pas dessiné), modelée au doigt, éclairée d'en haut à gauche, et pose son ombre sur la forme d'en dessous. Aucun
// contour noir, aucune lueur, aucune 3D à installer : un simple calcul sur une image, le même partout (montage, aperçus, page de Clap).
const borne = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const toile = (l, h, lire, plein) => { const c = document.createElement('canvas'); c.width = Math.max(1, l); c.height = Math.max(1, h); c.g = c.getContext('2d', lire ? {willReadFrequently: true} : plein ? {alpha: false} : undefined); return c; };

// ---------- les couleurs ----------
const LUES = new Map();
let essai = null;
/** n'importe quelle couleur écrite dans un dessin → [rouge, vert, bleu (0 à 255), opacité (0 à 1)], ou null */
export const couleurDe = (c) => {
	if (!c || c === 'none' || c === 'transparent') return null;
	let v = LUES.get(c); if (v !== undefined) return v;
	let h = c.trim();
	if (!/^#[0-9a-f]{6}$/i.test(h)) { essai = essai || toile(1, 1); essai.g.fillStyle = '#010203'; essai.g.fillStyle = h; h = essai.g.fillStyle; if (h === '#010203' && !/^#010203$/i.test(c)) h = '#000000'; }
	if (h[0] === '#') v = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 1];
	else { const m = h.match(/[\d.]+/g).map(Number); v = [m[0], m[1], m[2], m.length > 3 ? m[3] : 1]; }
	if (LUES.size > 4000) LUES.clear(); LUES.set(c, v); return v;
};
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, gam = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.max(0, v) ** (1 / 2.4) - 0.055);
const versLab = ([r, v, b]) => { r = lin(r); v = lin(v); b = lin(b); const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * v + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * v + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * v + 0.6299787005 * b); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
const deLab = ([L, a, b]) => { const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3; return [gam(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), gam(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), gam(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)]; };
export const clarteDe = (c) => versLab(c)[0];
const TABLES = new Map();
/** les 256 tons d'une pâte, de l'ombre à la lumière : l'ombre est plus profonde et plus colorée, jamais grise ; 153 = la couleur elle-même (un blanc est à peine baissé, pour que la lumière
 *  s'y voie encore ; le papier, plat et mat, garde le sien) */
const tonsPate = (c, gris, mat = false) => {
	const cle = gris ? 'gris' : c[0] + ',' + c[1] + ',' + c[2] + (mat ? ',m' : ''); let T = TABLES.get(cle); if (T) return T;
	T = new Uint8ClampedArray(256 * 3);
	if (gris) for (let i = 0; i < 256; i++) { const s = i / 255, v = s < 0.6 ? 30 + 97 * (s / 0.6) ** 0.85 : 127 + 42 * ((s - 0.6) / 0.4); T[i * 3] = v + (s < 0.6 ? 4 : 0); T[i * 3 + 1] = v - (s < 0.6 ? 3 : 0); T[i * 3 + 2] = v + (s < 0.6 ? 8 : 0); }
	else {
		const [L0, a, b] = versLab(c), L = borne(L0, 0.2, mat ? 0.985 : 0.945), v = Math.hypot(a, b), h = Math.atan2(b, a), froid = -1.15;   // les ombres glissent un peu vers le violet
		let d = froid - h; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
		const ho = h + borne(d, -1, 1) * 0.16, vo = v < 0.03 ? v + 0.022 : v * 0.96, O = [L * 0.5 + 0.005, vo * Math.cos(v < 0.03 ? froid : ho), vo * Math.sin(v < 0.03 ? froid : ho)], M = [L * 0.8, v * 1.06 * Math.cos(h + borne(d, -1, 1) * 0.06), v * 1.06 * Math.sin(h + borne(d, -1, 1) * 0.06)], B = [L, a, b], C = [Math.min(0.985, L + 0.075 + 0.05 * (1 - L)), a * 0.9 + 0.004, b * 0.9 + 0.012];
		for (let i = 0; i < 256; i++) { const s = i / 255, [P, Q, k] = s < 0.3 ? [O, M, s / 0.3] : s < 0.6 ? [M, B, (s - 0.3) / 0.3] : [B, C, (s - 0.6) / 0.4], q = deLab([P[0] + (Q[0] - P[0]) * k, P[1] + (Q[1] - P[1]) * k, P[2] + (Q[2] - P[2]) * k]); T[i * 3] = q[0]; T[i * 3 + 1] = q[1]; T[i * 3 + 2] = q[2]; }
	}
	if (TABLES.size > 600) TABLES.clear(); TABLES.set(cle, T); return T;
};

// ---------- la matière : une pâte modelée au doigt ----------
const NT = 256;
const PATES = [];
/** les pentes de la surface d'une pâte (un carré sans couture) : de larges bosses de pouce, un grain fin, et quelques empreintes de doigt */
const pate = (doigts = 5) => {
	if (PATES[doigts]) return PATES[doigts];
	const h = new Float32Array(NT * NT); let g = 7; const al = () => { g = (g * 16807) % 2147483647; return g / 2147483647; }, D = (2 * Math.PI) / NT;
	for (let o = 0; o < 34; o++) { const n = 2 + Math.floor((o / 34) ** 1.3 * 15), w = al() * 6.283, kx = Math.round(Math.cos(w) * n), ky = Math.round(Math.sin(w) * n) || 1, am = 2.3 / Math.hypot(kx, ky) ** 1.15, f = al() * 6.283; for (let j = 0; j < NT; j++) for (let i = 0; i < NT; i++) h[j * NT + i] += am * Math.sin(D * (kx * i + ky * j) + f); }
	for (let q = 0; q < doigts; q++) { const cx = al() * NT, cy = al() * NT, w = al() * 3.1416, c = Math.cos(w), s = Math.sin(w), rx = 17 + al() * 8, ry = rx * 1.4; for (let j = 0; j < NT; j++) for (let i = 0; i < NT; i++) { let x = i - cx, y = j - cy; x -= NT * Math.round(x / NT); y -= NT * Math.round(y / NT); const u = x * c + y * s, v = -x * s + y * c, r = Math.hypot(u / rx, v / ry); if (r < 1) h[j * NT + i] += 0.62 * (1 - r * r) * Math.sin(6.283 * Math.hypot(u, v * 0.62 + 6) / 4.6) - 1.1 * (1 - r * r) ** 2; } }
	const x = new Float32Array(NT * NT), y = new Float32Array(NT * NT), M = NT - 1;
	for (let j = 0; j < NT; j++) for (let i = 0; i < NT; i++) { x[j * NT + i] = (h[j * NT + ((i + 1) & M)] - h[j * NT + ((i - 1) & M)]) / 2; y[j * NT + i] = (h[((j + 1) & M) * NT + i] - h[((j - 1) & M) * NT + i]) / 2; }
	return (PATES[doigts] = {x, y});
};

// ---------- les matières ----------
/** De quoi le dessin est fait. `epais` : l'épaisseur que rien ne dépasse, en pixels (sans elle : gonflé comme de la pâte) ; `biseau` : un dessus plat, un bord
 *  taillé net ; `eclat` : le reflet ; `tissu` : ce qui se voit de près ; `leve`, `flou` : à quelle hauteur la pièce est posée (son ombre) ; `cordon` : un tube
 *  souple, de son bord à sa lumière ([largeur, décalage vers la lumière, ton] en parts de son épaisseur), et `filet` son reflet */
export const MATIERES = {
	pate: {id: '', eclat: 30, fond: 'pate', cordon: [[1, 0, 62], [0.86, 0.06, 108], [0.66, 0.125, 153], [0.36, 0.21, 205]], filet: [0.13, 0.31, 0.42]},
	feutrine: {id: 'f', epais: 15, eclat: 3, tissu: 'feutrine', fond: 'feutrine', couture: 1, leve: 9, cordon: [[1, 0, 104], [0.88, 0.05, 150], [0.5, 0.12, 166]]},
	laine: {id: 'l', epais: 60, eclat: 5, tissu: 'laine', fond: 'feutrine', leve: 12, cordon: [[1, 0, 66], [0.88, 0.05, 118], [0.64, 0.12, 153]], torsade: 1},
	bois: {id: 'b', epais: 9, biseau: 1, eclat: 50, tissu: 'bois', fond: 'bois', usure: 1, leve: 10, cordon: [[1, 0, 72], [0.88, 0.05, 140], [0.62, 0.12, 170]], filet: [0.1, 0.36, 0.34]},
	papier: {id: 'p', epais: 1.7, biseau: 1, eclat: 0, tissu: 'papier', fond: 'papier', leve: 24, flou: 6, cordon: [[1, 0, 122], [0.92, 0.045, 156]]},
	vinyle: {id: 'v', eclat: 30, brille: 0.62, fond: 'pate', cordon: [[1, 0, 52], [0.86, 0.06, 104], [0.66, 0.125, 153], [0.36, 0.21, 200]], filet: [0.19, 0.28, 0.78]},
};
const TISSUS = new Map();
/** un carreau sans couture de la matière, en transparence : il se pose sur la couleur, dans le sens de la forme */
const tissu = (nom) => {
	let T = TISSUS.get(nom); if (T) return T; let g0 = 11; const al = () => { g0 = (g0 * 16807) % 2147483647; return g0 / 2147483647; };
	const n = nom === 'bois' ? 512 : nom === 'laine' ? 240 : 256, t = toile(n, n), g = t.g; t.pas = nom === 'pate' ? 1.3 : 1; g.lineCap = 'round';
	const partout = (f) => { for (const x of [0, -n]) for (const y of [0, -n]) { g.save(); g.translate(x, y); f(); g.restore(); } };
	if (nom === 'pate') {
		const P = pate(0), I = g.createImageData(n, n), o = I.data; for (let i = 0; i < n * n; i++) { const v = -(P.x[i] * LUM[0] + P.y[i] * LUM[1]) * -52; o[i * 4] = o[i * 4 + 1] = o[i * 4 + 2] = v > 0 ? 255 : 20; o[i * 4 + 3] = Math.min(60, Math.abs(v)); } g.putImageData(I, 0, 0);
	} else if (nom === 'feutrine') {
		for (let i = 0; i < 5200; i++) { const x = al() * n, y = al() * n, w = al() * 6.283, l = 4 + al() * 10, c = (al() - 0.5) * 7, clair = al() > 0.46, a = 0.03 + al() * 0.09; g.strokeStyle = clair ? `rgba(255,255,255,${a.toFixed(3)})` : `rgba(18,8,30,${(a * 0.78).toFixed(3)})`; g.lineWidth = 0.6 + al() * 0.6; partout(() => { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(w) * l * 0.5 - Math.sin(w) * c, y + Math.sin(w) * l * 0.5 + Math.cos(w) * c, x + Math.cos(w) * l, y + Math.sin(w) * l); g.stroke(); }); }
	} else if (nom === 'laine') {
		const cx = 20, cy = 16; g.fillStyle = 'rgba(16,6,28,0.30)'; g.fillRect(0, 0, n, n);
		const maille = (x, y, s, f) => { g.save(); g.translate(x, y); g.rotate(s * 0.62); g.beginPath(); g.ellipse(0, 0, 4.7, 9.6, 0, 0, 7); f(); g.restore(); };
		for (let j = -1; j <= n / cy; j++) for (let i = -1; i <= n / cx; i++) for (const s of [-1, 1]) { const x = i * cx + cx / 2 - s * 4.6, y = j * cy + cy / 2; g.globalCompositeOperation = 'destination-out'; maille(x, y, s, () => { g.fillStyle = '#000'; g.fill(); }); }
		g.globalCompositeOperation = 'source-over'; for (let j = -1; j <= n / cy; j++) for (let i = -1; i <= n / cx; i++) for (const s of [-1, 1]) { const x = i * cx + cx / 2 - s * 4.6, y = j * cy + cy / 2; maille(x, y, s, () => { const d = g.createLinearGradient(-4.7, 0, 4.7, 0); d.addColorStop(0, s > 0 ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.10)'); d.addColorStop(0.45, 'rgba(255,255,255,0)'); d.addColorStop(1, 'rgba(16,6,28,.26)'); g.fillStyle = d; g.fill(); }); }
	} else if (nom === 'bois') {
		for (let i = 0; i < 330; i++) { const y = al() * n, bande = i % 9 === 0, a = 1 + al() * 3.4, p = 1 + Math.floor(al() * 2), f = al() * 6.283, sombre = al() > 0.36, o = bande ? 0.02 + al() * 0.035 : 0.02 + al() * al() * 0.12; g.strokeStyle = sombre ? `rgba(42,18,4,${o.toFixed(3)})` : `rgba(255,240,214,${o.toFixed(3)})`; g.lineWidth = bande ? 9 + al() * 22 : 0.5 + al() * al() * 2.6; g.beginPath(); for (let x = 0; x <= n; x += 16) { const v = y + a * Math.sin((6.283 * p * x) / n + f) + a * 0.25 * Math.sin((6.283 * (p + 3) * x) / n + f * 2); x ? g.lineTo(x, v) : g.moveTo(x, v); } g.stroke(); }
		for (let k = 0; k < 3; k++) { const x = 90 + al() * 330, y = 70 + al() * 370; for (let q = 5; q > 0; q--) { g.strokeStyle = `rgba(42,18,4,${(0.05 + 0.035 * (5 - q)).toFixed(3)})`; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, q * 11, q * 4.2, 0, 0, 7); g.stroke(); } }
	} else {
		for (let i = 0; i < 9000; i++) { const x = al() * n, y = al() * n, b = al() > 0.5; g.fillStyle = b ? `rgba(255,255,255,${(0.02 + al() * 0.07).toFixed(3)})` : `rgba(20,10,30,${(0.015 + al() * 0.055).toFixed(3)})`; g.fillRect(x, y, 1 + al() * 1.6, 1 + al() * 1.6); }
		for (let i = 0; i < 260; i++) { const x = al() * n, y = al() * n, w = al() * 6.283, l = 4 + al() * 12; g.strokeStyle = `rgba(${al() > 0.5 ? '255,255,255' : '40,20,30'},${(0.04 + al() * 0.08).toFixed(3)})`; g.lineWidth = 0.8; partout(() => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(w) * l, y + Math.sin(w) * l); g.stroke(); }); }
	}
	T = {motif: g.createPattern(t, 'repeat'), pas: t.pas}; TISSUS.set(nom, T); return T;
};
/** pose la matière sur une forme déjà peinte (la transformation du dessin est en place) : `b` = sa boîte, `taille` = pixels du dessin par unité. Elle suit la forme quand elle bouge ou tourne. `net` : un grand fond, un point de matière par point d'écran (trois fois plus vite) */
const habiller = (g, nom, taille, b, cle, tracer, net = 0) => {
	const T = tissu(nom), c = net || T.pas / 1.6 ** Math.round(Math.log(taille) / Math.log(1.6)), n = (cle.length * 53) % 211, debout = nom === 'bois' && b.h > b.w * 1.1; T.motif.setTransform(new DOMMatrix(debout ? [0, c, -c, 0, b.x + n * c, b.y] : [c, 0, 0, c, b.x - n * c, b.y])); g.fillStyle = g.strokeStyle = T.motif; if (net) g.imageSmoothingEnabled = false; tracer(g); g.imageSmoothingEnabled = true;
};
/** ce qui est écrit ou tracé sur une feuille : un carreau sans couture de la couleur, que le grain du papier troue à peine (le feutre) ou beaucoup (la craie) */
const GRAINS = new Map();
const encrer = (c, craie, deux) => {
	const k = c.slice(0, 3).map(Math.round), cle = (craie ? (deux ? 'd' : 'c') : 'e') + k; let P = GRAINS.get(cle); if (P) return P; const n = 256, nu = craie ? 'craie' : 'encre'; let A = GRAINS.get(nu);
	if (!A) {
		let g0 = 23; const al = () => { g0 = (g0 * 16807) % 2147483647; return g0 / 2147483647; }, pas = (a, b, v) => { const u = borne((v - a) / (b - a)); return u * u * (3 - 2 * u); };
		const bruit = (m) => { const V = Float32Array.from({length: m * m}, al), w = (i, j) => V[(j % m) * m + (i % m)]; return (x, y) => { const u = (x * m) / n, v = (y * m) / n, i = Math.floor(u), j = Math.floor(v), f = pas(0, 1, u - i), h = pas(0, 1, v - j); return (w(i, j) * (1 - f) + w(i + 1, j) * f) * (1 - h) + (w(i, j + 1) * (1 - f) + w(i + 1, j + 1) * f) * h; }; };
		const fin = bruit(150), moyen = bruit(64), large = bruit(13); A = new Uint8ClampedArray(n * n);
		for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { const v = fin(x, y) * 0.62 + moyen(x, y) * 0.38, l = large(x, y); A[i] = 255 * (craie ? 0.1 + 0.9 * pas(0.3 + 0.1 * l, 0.58 + 0.1 * l, v) : (0.86 + 0.14 * l) * (0.72 + 0.28 * pas(0.2, 0.36, v))); }
		GRAINS.set(nu, A);
	}
	const t = toile(n, n), I = t.g.createImageData(n, n), o = I.data; for (let i = 0; i < n * n; i++) { o[i * 4] = k[0]; o[i * 4 + 1] = k[1]; o[i * 4 + 2] = k[2]; o[i * 4 + 3] = A[i]; } t.g.putImageData(I, 0, 0); P = t.g.createPattern(t, 'repeat'); if (deux) P.setTransform(new DOMMatrix([1, 0, 0, 1, 97, 41])); if (GRAINS.size > 120) GRAINS.clear(); GRAINS.set(cle, P); return P;
};
/** le feutre fonce le papier qu'il traverse ; un blanc couvrant, lui, se pose dessus (comme la craie) */
const melee = (c, craie) => (craie || (clarteDe(c) > 0.93 && Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) < 30) ? 'source-over' : 'multiply');
/** la couleur d'un fil ou d'un bois nu : plus claire sur du foncé, plus foncée sur du clair */
const fil = (c, k) => { const v = clarteDe(c) > 0.66 ? [60, 30, 52] : [255, 246, 230]; return `rgb(${[0, 1, 2].map((i) => Math.round(c[i] + (v[i] - c[i]) * k)).join()})`; };

// ---------- le volume ----------
/** gonfle une silhouette : u résout ∇²u = -4 dedans, 0 dehors ; √u est l'épaisseur (un rond devient une boule, un trait un boudin) */
const gonfler = (c, W, H) => {
	const N = [{c, W, H}]; let n = N[0];
	while (Math.min(n.W, n.H) > 7 && N.length < 8) { const w = (n.W + 1) >> 1, h = (n.H + 1) >> 1, d = new Float32Array(w * h); for (let j = 0; j < h; j++) { const a = 2 * j * n.W, b = Math.min(2 * j + 1, n.H - 1) * n.W; for (let i = 0; i < w; i++) { const e = 2 * i, f = Math.min(e + 1, n.W - 1); d[j * w + i] = (n.c[a + e] + n.c[a + f] + n.c[b + e] + n.c[b + f]) / 4; } } n = {c: d, W: w, H: h}; N.push(n); }
	let u = new Float32Array(n.W * n.H);
	for (let l = N.length - 1; l >= 0; l--) {
		const {c: C, W: w, H: h} = N[l], f = 4 * 4 ** l, tours = l === N.length - 1 ? 26 : l === 0 ? 5 : 8, om = 1.45;
		if (l < N.length - 1) { const P = N[l + 1], v = new Float32Array(w * h); for (let j = 0; j < h; j++) { const y = Math.min(P.H - 1.001, Math.max(0, j / 2 - 0.25)), y0 = y | 0, fy = y - y0, a = y0 * P.W, b = Math.min(P.H - 1, y0 + 1) * P.W; for (let i = 0; i < w; i++) { const x = Math.min(P.W - 1.001, Math.max(0, i / 2 - 0.25)), x0 = x | 0, fx = x - x0, x1 = Math.min(P.W - 1, x0 + 1); v[j * w + i] = (u[a + x0] * (1 - fx) + u[a + x1] * fx) * (1 - fy) + (u[b + x0] * (1 - fx) + u[b + x1] * fx) * fy; } } u = v; }
		for (let t = 0; t < tours * 2; t++) for (let j = 1; j < h - 1; j++) { const r = j * w; for (let i = 1 + ((j + t) & 1); i < w - 1; i += 2) { const q = r + i, k = C[q]; if (k < 0.02) { u[q] = 0; continue; } u[q] += om * ((u[q - 1] + u[q + 1] + u[q - w] + u[q + w] + f * k) / (4 + 14 * (1 - k)) - u[q]); } }
	}
	for (let q = 0; q < u.length; q++) if (u[q] < 0) u[q] = 0;
	return u;
};
const flou = (a, W, H, r) => {   // deux passages d'une moyenne glissante, dans chaque sens
	const b = new Float32Array(a.length), n = 1 / (2 * r + 1);
	for (let p = 0; p < 2; p++) {
		for (let j = 0; j < H; j++) { let s = 0; const o = j * W; for (let i = 0; i < r; i++) s += a[o + Math.min(W - 1, i)]; for (let i = 0; i < W; i++) { if (i + r < W) s += a[o + i + r]; b[o + i] = s * n; if (i - r >= 0) s -= a[o + i - r]; } }
		for (let i = 0; i < W; i++) { let s = 0; for (let j = 0; j < r; j++) s += b[Math.min(H - 1, j) * W + i]; for (let j = 0; j < H; j++) { if (j + r < H) s += b[(j + r) * W + i]; a[j * W + i] = s * n; if (j - r >= 0) s -= b[(j - r) * W + i]; } }
	}
	return a;
};
const FORMES = new Map(); let POINTS = 0;
const garder = (cle, v) => { FORMES.set(cle, v); POINTS += v.n; while (POINTS > 9e6) { const [k, w] = FORMES.entries().next().value; FORMES.delete(k); POINTS -= w.n; } return v; };
let MOULE = null; const moule = () => MOULE || (MOULE = toile(8, 8, true));   // au premier dessin seulement : ce fichier se lit aussi sans navigateur (les outils de Clap)
/** le plus grand rectangle plein d'une silhouette : l'ombre qu'il cache n'est jamais peinte (c'est presque toute l'ombre d'un sol ou d'un mur) */
const coeur = (o, W, H) => {
	const haut = new Int32Array(W + 1), pile = new Int32Array(W + 2); let mieux = 0, r = null;
	for (let j = 0; j < H; j++) { let n = 0; for (let i = 0; i <= W; i++) { haut[i] = i < W && o[j * W + i] > 0.998 ? haut[i] + 1 : 0; while (n && haut[pile[n - 1]] >= haut[i]) { const h = haut[pile[--n]], g = n ? pile[n - 1] + 1 : 0, a = h * (i - g); if (a > mieux) { mieux = a; r = [g, j - h + 1, i - g, h]; } } pile[n++] = i; } }
	return r;
};
/** le relief d'une forme, calculé une fois puis gardé : les pentes de sa surface, et son ombre floue. `tracer(g)` remplit la silhouette dans
 *  ses unités ; `B` = sa boîte {x, y, w, h} ; `s` = pixels par unité ; `gros` = l'épaisseur que rien ne dépasse, en pixels */
const CLOCHE = [0.0545, 0.2442, 0.4026, 0.2442, 0.0545];
const palier = (s) => Math.pow(1.22, Math.round(Math.log(s) / Math.log(1.22)));   // la taille, par paliers : une caméra qui s'approche doucement ne fait rien recalculer
const relief = (cle, tracer, B, s, gros, lisse, mat) => {
	const cran = palier(s), id = cle + '|' + cran.toFixed(4) + '|' + gros + (lisse ? 'l' : '') + mat.id, la = FORMES.get(id); if (la) { FORMES.delete(id); FORMES.set(id, la); return la; }
	const l = B.w * cran, h = B.h * cran, mince = Math.min(l, h); let pas = mince < 46 ? 1 : mince < 130 ? 1.6 : mince < 340 ? 2.4 : 3.4; pas = Math.max(pas, Math.sqrt((l * h) / 52000));
	const k = cran / pas, m = 3, W = Math.ceil(B.w * k) + 2 * m, H = Math.ceil(B.h * k) + 2 * m;
	const moulage = moule(); if (moulage.width < W || moulage.height < H) { moulage.width = Math.max(moulage.width, W); moulage.height = Math.max(moulage.height, H); }
	const g = moulage.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(k, 0, 0, k, m - B.x * k, m - B.y * k); g.fillStyle = g.strokeStyle = '#000'; tracer(g);
	const D = g.getImageData(0, 0, W, H).data, n = W * H, c = new Float32Array(n), vif = new Uint8Array(n); for (let i = 0, q = 3; i < n; i++, q += 4) if (D[q]) { c[i] = D[q] / 255; vif[i] = 1; }
	const u = gonfler(c, W, H), z = new Float32Array(n), G = gros / pas; let haut = 0;
	for (let i = 0; i < n; i++) { if (!vif[i]) continue; const q = (Math.sqrt(u[i] + 0.2) - 0.447) / G, q2 = q * q, v = mat.biseau ? (q < 0.8 ? G * q : q > 1.2 ? G : G * (1 - ((1.2 - q) * (1.2 - q)) / 0.8)) : q > 3 ? G : (G * q * (27 + q2)) / (27 + 9 * q2); z[i] = v; if (v > haut) haut = v; }
	const px = new Float32Array(n), py = new Float32Array(n), T = pate(), Tx = T.x, Ty = T.y, fm = lisse || mat.tissu ? 0 : 0.105 * Math.min(1, haut * pas / 9), fe = (pas * NT) / 330, dx = (id.length * 37) & 255, dy = (cle.length * 91) & 255;
	for (let j = 1; j < H - 1; j++) { const tj = ((((j * fe) | 0) + dy) & 255) * NT, r = j * W; for (let i = 1; i < W - 1; i++) { const q = r + i; if (!vif[q]) continue; let a = (z[q + 1] - z[q - 1]) / 2, b = (z[q + W] - z[q - W]) / 2; if (fm) { const t = tj + ((((i * fe) | 0) + dx) & 255); a += fm * Tx[t]; b += fm * Ty[t]; } px[q] = a; py[q] = b; } }
	// près du bord, la pente vient de la vraie distance au bord (la silhouette adoucie la donne au dixième de point) : une grande forme, calculée sur une grille plus grosse que
	// l'écran, a un bord aussi régulier qu'une petite. Dehors, la même pente continue : la couleur du bord ne se mélange jamais à du vide
	const monte = (v) => { if (v <= 0) return 0; const q = (Math.sqrt(v + 0.2) - 0.447) / G, q2 = q * q; return mat.biseau ? (q < 0.8 ? G * q : q > 1.2 ? G : G * (1 - ((1.2 - q) * (1.2 - q)) / 0.8)) : q > 3 ? G : (G * q * (27 + q2)) / (27 + 9 * q2); };
	const lis = (x, y) => { x = x < 0 ? 0 : x > W - 1.01 ? W - 1.01 : x; y = y < 0 ? 0 : y > H - 1.01 ? H - 1.01 : y; const a = x | 0, e = y | 0, f = x - a, h2 = y - e, q = e * W + a; return (u[q] * (1 - f) + u[q + 1] * f) * (1 - h2) + (u[q + W] * (1 - f) + u[q + W + 1] * f) * h2; };
	const neufs = []; for (let j = 2; j < H - 2; j++) for (let i = 2, q = j * W + 2; i < W - 2; i++, q++) {
		const c0 = c[q]; if (c[q - 2] === c0 && c[q + 2] === c0 && c[q - 2 * W] === c0 && c[q + 2 * W] === c0 && (c0 === 0 || c0 === 1) && c[q - 1] === c0 && c[q + 1] === c0 && c[q - W] === c0 && c[q + W] === c0) continue;
		let C = 0, X = 0, Y = 0; for (let l = -2, r = q - 2 * W; l < 3; l++, r += W) for (let k = -2; k < 3; k++) { const v = c[r + k]; if (v) { const w = v * CLOCHE[l + 2] * CLOCHE[k + 2]; C += w; X += w * k; Y += w * l; } }
		if (C < 0.03 || C > 0.975) continue;
		const s1 = 5.1 * (C ** 0.14 - (1 - C) ** 0.14), n2 = Math.sqrt(X * X + Y * Y) || 1e-6, nx = X / n2, ny = Y / n2, sens = Math.min(1, n2 / (0.38 * Math.exp(-0.46 * s1 * s1)));
		const pente = Math.max(lis(i + nx * (3 - s1), j + ny * (3 - s1)) / 3, lis(i + nx * (1.7 - s1), j + ny * (1.7 - s1)) / 1.7), d = s1 < 1.25 ? 1.25 : s1, M = sens * (monte(pente * (d + 0.5)) - monte(pente * (d - 0.5))), w = s1 < 1.3 ? 0 : s1 > 2.1 ? 1 : (s1 - 1.3) / 0.8;
		neufs.push(q, M * nx * (1 - w) + px[q] * w, M * ny * (1 - w) + py[q] * w);
	}
	for (let i = 0; i < neufs.length; i += 3) { const q = neufs[i]; px[q] = neufs[i + 1]; py[q] = neufs[i + 2]; if (!vif[q]) vif[q] = 2; }
	// l'ombre portée : la silhouette floue, deux à quatre fois plus petite (elle est lisse)
	const large = mat.flou ? mat.flou * s / Math.max(s, 1e-6) : 2 + Math.min(mat.leve ? Math.max(gros, 26) : gros, mince * 0.5) * 0.2, po = Math.max(2, Math.min(4, Math.round(large / pas / 1.6))), r = Math.max(1, Math.round(large / pas / po)), mo = 2 * r + 1, w2 = Math.ceil(W / po) + 2 * mo, h2 = Math.ceil(H / po) + 2 * mo, o = new Float32Array(w2 * h2), f = 1 / (po * po);
	for (let j = 0; j < H; j++) { const l2 = (((j / po) | 0) + mo) * w2 + mo, l1 = j * W; for (let i = 0; i < W; i++) if (vif[l1 + i]) o[l2 + ((i / po) | 0)] += c[l1 + i] * f; }
	const plein = coeur(o, w2, h2); flou(o, w2, h2, r); const O = toile(w2, h2), I = O.g.createImageData(w2, h2), oo = new Uint32Array(I.data.buffer); for (let i = 0; i < o.length; i++) oo[i] = 0x2a0e1e | (Math.min(255, 255 * o[i]) << 24); O.g.putImageData(I, 0, 0);
	return garder(id, {W, H, k, cran, m, px, py, vif, haut: haut * pas, ombre: O, plein, po: po / k, ox: B.x - m / k - (mo * po) / k, oy: B.y - m / k - (mo * po) / k, x: B.x - m / k, y: B.y - m / k, peaux: new Map(), n});
};
/** la même petite image, agrandie une fois pour toutes dès qu'elle resert : la poser ensuite point par point va deux fois plus vite que de
 *  la lisser à chaque image. `pas` : la taille d'un de ses points à l'écran. Rend [l'image, son agrandissement, faut-il encore lisser ?] */
const fine = (P, pas) => {
	if (pas <= 1.35) return [P, 1, false]; P.fois = (P.fois || 0) + 1; if (P.fois < 2) return [P, 1, true];
	const u = Math.min(6, Math.ceil(pas / 1.3)); if (P.grand && P.grand.u >= u) return [P.grand, P.grand.u, false];
	const G = toile(P.width * u, P.height * u); G.g.imageSmoothingQuality = 'medium'; G.g.drawImage(P, 0, 0, G.width, G.height); G.u = u; P.grand = G; return [G, u, false];
};
const sortir = (M) => { const [k, v] = M.entries().next().value; M.delete(k); return v; };
/** éclaire un relief : la lumière vient d'en haut à gauche, quel que soit le sens de la forme (`a, b, c, d` : comment elle est tournée) */
const LUM = [-0.44, -0.66, 0.61], DEMI = (() => { const v = [LUM[0], LUM[1], LUM[2] + 1], n = Math.hypot(...v); return v.map((q) => q / n); })(), PLAT = 0.52 * ((LUM[2] + 0.35) / 1.35) + 0.34 * 0.5;
const eclairer = (F, couleur, M, brille, gris, doux = 30) => {
	const f = 1 / Math.sqrt(Math.abs(M.a * M.d - M.b * M.c) || 1), a = M.a * f, b = M.b * f, c = M.c * f, d = M.d * f, tour = Math.round(Math.atan2(b, a) * 40) + (a * d - b * c < 0 ? 'm' : ''), vu = (gris ? 'gris' : couleur.join()) + '|' + tour + '|' + brille; const deja = F.peaux.get(vu); if (deja) return deja;
	const lx = a * LUM[0] + b * LUM[1], ly = c * LUM[0] + d * LUM[1], lz = LUM[2], hx = a * DEMI[0] + b * DEMI[1], hy = c * DEMI[0] + d * DEMI[1], hz = DEMI[2], ux = -b, uy = -d, T = tonsPate(couleur, gris, !doux), {W, H, px, py, vif} = F, n = W * H, P = F.peaux.size > 5 ? sortir(F.peaux) : toile(W, H), I = P.pixels || (P.pixels = P.g.createImageData(W, H)), o = I.data, eclat = brille ? 210 * brille : doux, net = brille ? 1 : 0, creux = net ? 0 : doux * 0.43;
	for (let i = 0, q = 0; i < n; i++, q += 4) {
		if (!vif[i]) { o[q + 3] = 0; continue; } const x = -px[i], y = -py[i], v = 1 / Math.sqrt(1 + x * x + y * y); let e = (x * lx + y * ly + lz) * v; e = (e + 0.35) / 1.35; if (e < 0) e = 0; const am = 0.5 + 0.5 * (x * ux + y * uy) * v;
		let s = 0.6 + (0.52 * e + 0.34 * am - PLAT) * 1.12 - 0.05 * (1 - v); s = s < 0 ? 0 : s > 1 ? 1 : s; let r = (x * hx + y * hy + hz) * v; r = r < 0 ? 0 : r; r *= r; r *= r; r *= r; r *= r; if (net) { r *= r; r *= r; r *= r; } const w = r * eclat - creux, t = ((s * 255) | 0) * 3;
		o[q] = T[t] + w; o[q + 1] = T[t + 1] + w; o[q + 2] = T[t + 2] + w; o[q + 3] = 255;
	}
	P.g.putImageData(I, 0, 0); P.fois = 0; P.grand = null; P.habit = null; P.vue = 0; F.peaux.set(vu, P); return P;
};

// ---------- lire le dessin ----------
const RIEN = {defs: 1, clipPath: 1, style: 1, title: 1, desc: 1, symbol: 1, marker: 1, linearGradient: 1, radialGradient: 1, filter: 1, mask: 1, pattern: 1, metadata: 1, script: 1}, TRACES = new Map();
const nb = (e, a, d = 0) => { const v = e.getAttribute(a); if (v === null) return d; const n = parseFloat(v); return Number.isFinite(n) ? n : d; };
const trace = (d) => { let p = TRACES.get(d); if (!p) { p = new Path2D(d); if (TRACES.size > 6000) TRACES.clear(); TRACES.set(d, p); } return p; };
const DROIT = /^\s*M\s*(-?[\d.]+(?:e-?\d+)?)[\s,]*(-?[\d.]+(?:e-?\d+)?)\s*(?:([Ll])\s*(-?[\d.]+(?:e-?\d+)?)[\s,]*(-?[\d.]+(?:e-?\d+)?)|([HhVv])\s*(-?[\d.]+(?:e-?\d+)?))\s*$/;
const droite = (x1, y1, x2, y2) => { const L = Math.round(Math.hypot(x2 - x1, y2 - y1) * 2) / 2, d = `M0 0L${L} 0`; return {cle: d, p: trace(d), x: x1, y: y1, tour: Math.atan2(y2 - y1, x2 - x1), ouvert: true, boite: () => ({x: 0, y: 0, width: L, height: 0})}; };
/** la forme d'un élément : sa silhouette (posée à l'origine quand c'est possible : la même boule partout n'est calculée qu'une fois) */
const silhouette = (e, nom) => {
	if (nom === 'path') { const d = e.getAttribute('d'); if (!d) return null; const l = DROIT.exec(d); if (l) { const x = +l[1], y = +l[2], s = l[6], v = +l[7]; return s ? droite(x, y, s === 'H' ? v : s === 'h' ? x + v : x, s === 'V' ? v : s === 'v' ? y + v : y) : l[3] === 'L' ? droite(x, y, +l[4], +l[5]) : droite(x, y, x + +l[4], y + +l[5]); } return {cle: d, p: trace(d), x: 0, y: 0, boite: () => e.getBBox()}; }
	if (nom === 'circle' || nom === 'ellipse') { const rx = nom === 'circle' ? nb(e, 'r') : nb(e, 'rx'), ry = nom === 'circle' ? rx : nb(e, 'ry'); if (!(rx > 0 && ry > 0)) return null; const a = Math.round(rx * 4) / 4, b = Math.round(ry * 4) / 4, d = `M${-a} 0A${a} ${b} 0 1 1 ${a} 0A${a} ${b} 0 1 1 ${-a} 0Z`; return {cle: d, p: trace(d), x: nb(e, 'cx'), y: nb(e, 'cy'), rond: Math.min(rx, ry), boite: () => ({x: -a, y: -b, width: 2 * a, height: 2 * b})}; }
	if (nom === 'rect') { const w = nb(e, 'width'), h = nb(e, 'height'); if (!(w > 0 && h > 0)) return null; const r = Math.min(w / 2, h / 2, nb(e, 'rx', nb(e, 'ry'))), q = (v) => Math.round(v * 4) / 4, W = q(w), H = q(h), R = q(r), d = R > 0 ? `M${R} 0H${W - R}A${R} ${R} 0 0 1 ${W} ${R}V${H - R}A${R} ${R} 0 0 1 ${W - R} ${H}H${R}A${R} ${R} 0 0 1 0 ${H - R}V${R}A${R} ${R} 0 0 1 ${R} 0Z` : `M0 0H${W}V${H}H0Z`; return {cle: d, p: trace(d), x: nb(e, 'x'), y: nb(e, 'y'), boite: () => ({x: 0, y: 0, width: W, height: H})}; }
	if (nom === 'polygon' || nom === 'polyline') { const q = (e.getAttribute('points') || '').trim(); if (!q) return null; const d = 'M' + q.replace(/\s*,\s*/g, ' ').split(/\s+/).reduce((s, v, i) => s + (i === 0 ? '' : i % 2 ? ' ' : 'L') + v, '') + (nom === 'polygon' ? 'Z' : ''); return {cle: d, p: trace(d), x: 0, y: 0, ouvert: nom === 'polyline', boite: () => e.getBBox()}; }
	if (nom === 'line') return droite(nb(e, 'x1'), nb(e, 'y1'), nb(e, 'x2'), nb(e, 'y2'));
	return null;
};
const HERITE = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'stroke-dashoffset', 'fill-opacity', 'stroke-opacity', 'fill-rule', 'data-argile', 'data-matiere', 'data-ton'];
const TONS = new Map();
/** la lumière de l'heure et le lointain : `data-ton="#couleur"` (multipliée, comme un verre teinté) ou `"#couleur #brume 0.4"` (puis mêlée à la brume) ; "rien" : une fenêtre éclairée, la lune */
const tonner = (c, ton) => { const cle = ton + c; let v = TONS.get(cle); if (!v) { const [a, b, k = 0] = ton.split(' '), A = couleurDe(a) || [255, 255, 255], B = b ? couleurDe(b) : null; v = [0, 1, 2].map((i) => { const x = (c[i] * A[i]) / 255; return B ? x + (B[i] - x) * k : x; }); v.push(c[3]); if (TONS.size > 5000) TONS.clear(); TONS.set(cle, v); } return v; };
const teint = (c, ton) => (ton && ton !== 'rien' && c ? tonner(c, ton) : c);
const teinte = (v, ton) => { if (!ton || ton === 'rien' || !v || v === 'none') return v; const c = couleurDe(v); if (!c) return v; const t = tonner(c, ton); return `rgba(${Math.round(t[0])},${Math.round(t[1])},${Math.round(t[2])},${t[3]})`; };
const trouver = (racine, id) => racine.querySelector('#' + CSS.escape(id)) || document.getElementById(id);
const adresse = (v) => { const m = /url\(\s*["']?#([^"')]+)["']?\s*\)/.exec(v || ''); return m ? m[1] : null; };
/** un dégradé du dessin, refait pour la toile. `s` : la forme qu'il remplit (un rond ou un rectangle est tracé à partir de son propre coin ; un dégradé donné en coordonnées du
 *  dessin, `userSpaceOnUse`, doit donc reculer d'autant) */
const degrade = (g, racine, id, B, ton, s = null) => {
	const e = trouver(racine, id); if (!e || !/Gradient$/.test(e.localName)) return null;
	const pc = (a, d, u) => { const v = e.getAttribute(a); if (v === null) return d; const n = parseFloat(v); return (/%/.test(v) ? n / 100 : n) * (u && /%/.test(v) ? u : 1); }, boite = e.getAttribute('gradientUnits') !== 'userSpaceOnUse', M = e.gradientTransform && e.gradientTransform.baseVal.consolidate(), src = e.querySelector('stop') ? e : trouver(racine, (e.getAttribute('href') || e.getAttribute('xlink:href') || '').slice(1)) || e;
	const A = e.localName === 'linearGradient' ? g.createLinearGradient(pc('x1', 0), pc('y1', 0), pc('x2', boite ? 1 : 0), pc('y2', 0)) : g.createRadialGradient(pc('fx', pc('cx', 0.5)), pc('fy', pc('cy', 0.5)), 0, pc('cx', 0.5), pc('cy', 0.5), pc('r', 0.5));
	let r = 0, v = 0, b = 0, o = 0, n = 0, fin = 1; for (const z of src.querySelectorAll('stop')) { const c = teint(couleurDe(z.style.stopColor || z.getAttribute('stop-color') || '#000') || [0, 0, 0, 0], ton), a = c[3] * parseFloat(z.style.stopOpacity || z.getAttribute('stop-opacity') || 1), k = z.getAttribute('offset') || '0'; A.addColorStop(borne(/%/.test(k) ? parseFloat(k) / 100 : parseFloat(k) || 0), `rgba(${c[0]},${c[1]},${c[2]},${a})`); r += c[0]; v += c[1]; b += c[2]; o = Math.max(o, a); fin = Math.min(fin, a); n++; }
	if (!n) return null; const m = new DOMMatrix(boite ? [B.width || 1, 0, 0, B.height || 1, B.x, B.y] : [1, 0, 0, 1, 0, 0]), place = !boite && s && (s.x || s.y || s.tour) ? [s.x || 0, s.y || 0, s.tour || 0] : null; if (place) { if (place[2]) m.rotateSelf((-place[2] * 180) / Math.PI); m.translateSelf(-place[0], -place[1]); } if (M) m.multiplySelf(new DOMMatrix([M.matrix.a, M.matrix.b, M.matrix.c, M.matrix.d, M.matrix.e, M.matrix.f]));
	return {A, m, moyen: [r / n, v / n, b / n, 1], opaque: fin > 0.9, fort: o, get nom() { return e.outerHTML + (src === e ? '' : src.outerHTML) + (place || ''); }};
};
/** la couleur moyenne d'un dégradé du dessin, ou null */
export const moyenDegrade = (racine, id, B) => (degrade(moule().g, racine, id, B) || {}).moyen || null;
/** ce que fait un filtre du dessin : le rayon d'un flou d'arrière-plan (1,2 à 14), 0 pour une ombre portée (le sculpteur fait les siennes), -1 pour une lueur */
const filtre = (racine, f) => {
	const id = adresse(f); let r = 0;
	if (id) { const e = trouver(racine, id); if (!e) return 0; if (e.querySelector('feDropShadow,feOffset')) return 0; for (const b of e.querySelectorAll('feGaussianBlur')) r = Math.max(r, ...(b.getAttribute('stdDeviation') || '0').split(/[\s,]+/).map(Number)); }
	else { if (/drop-shadow/.test(f)) return 0; const m = /blur\(\s*([\d.]+)/.exec(f); r = m ? +m[1] : 0; }
	return r < 1.2 ? 0 : r > 14 ? -1 : r;
};
export const marcher = (racine, ops, clips, images, html, legs = null, tour = null, ouvert = false) => {
	const base = racine.getScreenCTM(); if (!base) return false; const droit = new DOMMatrix([base.a, base.b, base.c, base.d, base.e, base.f]).inverse(), inv = tour ? tour.multiply(droit) : droit; let sur = true;
	const matrice = (e) => { const m = e.getScreenCTM(); return m ? inv.multiply(new DOMMatrix([m.a, m.b, m.c, m.d, m.e, m.f])) : null; };
	const decoupe = (id) => { let v = clips.get(id); if (v === undefined) { v = null; const c = trouver(racine, id); if (c) { v = {p: new Path2D(), sien: c.getAttribute('clipPathUnits') !== 'objectBoundingBox'}; for (const q of c.children) { const s = silhouette(q, q.localName); if (!s) continue; const T = q.transform && q.transform.baseVal.consolidate(), m = T ? new DOMMatrix([T.matrix.a, T.matrix.b, T.matrix.c, T.matrix.d, T.matrix.e, T.matrix.f]) : new DOMMatrix(); m.translateSelf(s.x, s.y); if (s.tour) m.rotateSelf((s.tour * 180) / Math.PI); v.p.addPath(s.p, m); } } clips.set(id, v); } return v; };
	const va = (n, h) => {
		for (let e = n.firstElementChild; e && sur; e = e.nextElementSibling) {
			const nom = e.localName; if (RIEN[nom] || !e.getScreenCTM) continue; /* un morceau de page (un div) glissé dans un dessin ne s'affiche nulle part */ if (e.getAttribute('display') === 'none') continue;
			if (nom === 'foreignObject' && html) continue; if (nom === 'foreignObject' || nom === 'use' || e.hasAttribute('mask') || (nom === 'image' && !images)) { sur = false; return; }
			const q = {...h}; let op = 1; for (const a of HERITE) { const v = e.getAttribute(a); if (v !== null && v !== 'inherit') q[a] = v; }
			for (const a of ['fill', 'stroke']) if (/^currentcolor$/i.test(q[a] || '')) q[a] = getComputedStyle(e).color;
			const o = e.getAttribute('opacity'); if (o !== null) op = parseFloat(o); const st = e.getAttribute('style');
			if (st) { const S = e.style; if (S.display === 'none') continue; for (const a of HERITE) { const v = S.getPropertyValue(a); if (v) q[a] = v; } if (S.opacity !== '') op = parseFloat(S.opacity); }
			if (!(op > 0.004)) continue;
			if (q['data-ton'] && nom !== 'g' && nom !== 'svg' && nom !== 'a') { if (q.fill && q.fill[0] !== 'u') q.fill = teinte(q.fill, q['data-ton']); if (q.stroke && q.stroke[0] !== 'u') q.stroke = teinte(q.stroke, q['data-ton']); }
			let loin = 0; const f = e.getAttribute('filter') || (st && e.style.filter) || ''; if (f && f !== 'none') { const F = filtre(racine, f); if (F < 0) continue; loin = F; }
			const cp = adresse(e.getAttribute('clip-path') || (st && e.style.clipPath)); if (cp) { const c = decoupe(cp); if (c) q.clip = [...(h.clip || []), {p: c.p, m: matrice(e)}]; }
			if (nom === 'g' && e.hasAttribute('data-croquis')) { q.op = h.op * op; const m = matrice(e); if (m) ops.push({croquis: e, m, q}); continue; }   // une page du carnet qui prend vie : croquis.ts
			if (nom === 'g' && !loin && !ouvert && e.hasAttribute('data-bloc')) { const c = figer(e); if (c) { q.op = h.op * op; const m = matrice(e); if (m) ops.push({bloc: e, cle: c, m, q, ep: parseFloat(e.getAttribute('data-bloc')) || 0}); continue; } }
			if (nom === 'g' || nom === 'svg' || nom === 'a') { if ((op < 0.985 && e.childElementCount > 1) || loin) { ops.push({debut: op, loin}); va(e, q); ops.push({fin: 1}); } else { q.op = h.op * op; va(e, q); } continue; }
			q.op = h.op * op; const m = matrice(e); if (!m) continue;
			// `pathLength` : un trait qui se dessine tout seul donne ses tirets en parts de sa longueur
			if (e.hasAttribute('pathLength') && e.getTotalLength) q.unite = e.getTotalLength() / (parseFloat(e.getAttribute('pathLength')) || 1);
			if (nom === 'text') { ops.push({texte: e, m, q}); continue; }
			if (nom === 'image') { const I = images(e.getAttribute('href') || e.getAttribute('xlink:href') || '', e.getAttribute('data-teinte')); if (I) ops.push({image: I, e, m, q}); continue; }
			const s = silhouette(e, nom); if (!s) continue; if (s.x || s.y) m.translateSelf(s.x, s.y); if (s.tour) m.rotateSelf((s.tour * 180) / Math.PI); ops.push({s, e, m, q});
		}
	};
	const q0 = legs ? {...legs, op: 1, clip: undefined} : {op: 1}; for (const a of HERITE) { const v = racine.getAttribute(a) || racine.style.getPropertyValue(a); if (v) q0[a] = v; } va(racine, q0); return sur;
};

/** presque blanc ou presque noir : la couleur des faux reflets et des fausses ombres */
const fade = (c) => { const l = clarteDe(c), v = Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]); return (l > 0.9 && v < 40) || (l < 0.4 && v < 60); };
/** ce qui ne sert qu'à un dessin à plat s'en va : le trait noir posé sous ou sur une forme, et les faux reflets (blanc ou noir transparent) */
export const epurer = (ops) => {
	const fiche = (o) => { if (o.f) return o.f; const {s, q} = o, uF = adresse(q.fill), cF = s.ouvert && !q.fill ? null : uF ? null : couleurDe(q.fill === undefined ? '#000' : q.fill), cS = adresse(q.stroke) ? null : couleurDe(q.stroke), w = q.stroke && q.stroke !== 'none' ? parseFloat(q['stroke-width'] || 1) : 0; return (o.f = {cF, uF, cS, w, aF: cF ? cF[3] * q.op * parseFloat(q['fill-opacity'] || 1) : uF ? q.op : 0, aS: cS && w ? cS[3] * q.op * parseFloat(q['stroke-opacity'] || 1) : 0}); };
	const meme = (a, b) => a.s.cle === b.s.cle && Math.abs(a.m.e - b.m.e) + Math.abs(a.m.f - b.m.f) < 1.5 && Math.abs(a.m.a - b.m.a) + Math.abs(a.m.b - b.m.b) + Math.abs(a.m.d - b.m.d) < 0.02, extreme = fade;
	for (let i = 0; i < ops.length; i++) {
		const o = ops[i]; if (!o.s) continue; const f = fiche(o), trait = f.aS > 0 && f.aF === 0;
		if (o.q['data-argile']) continue;
		if (trait && f.aS > 0.55 && clarteDe(f.cS) < 0.42) {
			for (let j = i + 1; j < Math.min(ops.length, i + 12); j++) if (ops[j].s && meme(o, ops[j])) { const g = fiche(ops[j]); if (g.aS > 0.9 && g.aF === 0 && g.w < f.w) { o.s = null; ops[j].large = Math.min(f.w, g.w + 5); break; } }
			if (o.s) for (let j = i - 1; j >= Math.max(0, i - 16); j--) if (ops[j].s && ops[j].s.cle === o.s.cle && fiche(ops[j]).aF > 0.9 && f.w < 14) { o.s = null; break; }
		} else if (trait && f.aS < 0.42 && f.w >= 5 && extreme(f.cS)) o.s = null;
		else if (!trait && f.cF && f.aF < 0.36 && !f.aS && extreme(f.cF)) o.leger = 1;
	}
};

// ---------- peindre ----------
/** le plus grand rectangle droit de l'écran caché par le cœur plein d'une forme, en points entiers (null : trop petit pour valoir la peine) */
const cacher = (T, F, [i, j, l, h]) => {
	const u = (l * F.po) / 2, v = (h * F.po) / 2, cx = F.ox + i * F.po + u, cy = F.oy + j * F.po + v, D = Math.abs(T.a * T.d - T.b * T.c); if (!(D > 1e-9)) return null;
	const A = Math.abs(T.a) * u + Math.abs(T.c) * v, B = Math.abs(T.b) * u + Math.abs(T.d) * v, k = Math.min((u * D) / (Math.abs(T.d) * A + Math.abs(T.c) * B), (v * D) / (Math.abs(T.b) * A + Math.abs(T.a) * B)), x = T.a * cx + T.c * cy + T.e, y = T.b * cx + T.d * cy + T.f;
	const a = Math.ceil(x - A * k) + 1, b = Math.ceil(y - B * k) + 1, c = Math.floor(x + A * k) - 1, d = Math.floor(y + B * k) - 1; return c - a > 24 && d - b > 24 && (c - a) * (d - b) > 5000 ? [a, b, c, d] : null;
};
const RESERVE = [];
// ---------- un décor qui ne bouge pas ----------
/** `<g data-bloc="">` : un groupe dont rien ne change d'une image à l'autre (la caméra, elle, peut bouger). Il est sculpté une seule fois, un peu plus grand que
 *  nécessaire, puis posé d'un seul geste : un décor de cent pièces ne coûte plus que le prix d'une image. S'il change quand même, il est refait ; s'il
 *  change à chaque image, il redevient un groupe ordinaire : jamais une image fausse. `data-bloc="14"` : il est posé devant autre chose (une tête, une
 *  main) et lui fait de l'ombre, celle d'une pièce épaisse de 14 */
const BLOCS = new Map(), SUIVIS = new WeakMap(); let AIRE = 0;
const figer = (e) => {
	const t = e.innerHTML; let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); const cle = (h >>> 0).toString(36) + t.length + (t.includes('<text') ? 't' : ''); let S = SUIVIS.get(e); if (!S) SUIVIS.set(e, (S = {cle, n: 0})); else if (S.cle !== cle) { S.cle = cle; S.n++; } else if (S.n) S.n -= 0.25;
	return S.n > 2 ? null : cle;
};
/** la toile d'un groupe, coupée en morceaux sans leurs vides : poser du vide coûte autant que poser de la pâte. `t` : son épaisseur (0 : pas d'ombre), en points de la toile.
 *  Chaque morceau : {c, x, y (sa place dans la toile, en points), ombre (sa silhouette floue, quatre fois plus petite, et le cœur qu'elle ne montre jamais)} */
const decouper = (c, t) => {
	const n = 16, W = c.width / n, H = c.height / n, p = toile(W, H, true); p.g.imageSmoothingQuality = 'medium'; p.g.drawImage(c, 0, 0, W, H); const D = p.g.getImageData(0, 0, W, H).data, a = new Uint8Array(W * H);
	for (let y = 0, i = 3; y < H; y++) for (let x = 0; x < W; x++, i += 4) if (D[i]) for (let v = Math.max(0, y - 1); v <= Math.min(H - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(W - 1, x + 1); u++) a[v * W + u] = 1;
	let Z = []; const pile = [];
	for (let q = 0; q < a.length; q++) { if (a[q] !== 1) continue; let x0 = W, y0 = H, x1 = 0, y1 = 0; pile.push(q); a[q] = 2; while (pile.length) { const k = pile.pop(), x = k % W, y = (k / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (x && a[k - 1] === 1) { a[k - 1] = 2; pile.push(k - 1); } if (x < W - 1 && a[k + 1] === 1) { a[k + 1] = 2; pile.push(k + 1); } if (y && a[k - W] === 1) { a[k - W] = 2; pile.push(k - W); } if (y < H - 1 && a[k + W] === 1) { a[k + W] = 2; pile.push(k + W); } } Z.push([x0, y0, x1 + 1, y1 + 1]); }
	// deux morceaux qui se chevauchent, ou presque côte à côte, n'en font qu'un : ils gardent leur ordre
	const aire = (z) => (z[2] - z[0]) * (z[3] - z[1]), joindre = (u, v) => [Math.min(u[0], v[0]), Math.min(u[1], v[1]), Math.max(u[2], v[2]), Math.max(u[3], v[3])];
	for (let encore = true; encore;) { encore = false; for (let i = 0; i < Z.length && !encore; i++) for (let k = i + 1; k < Z.length; k++) { const u = Z[i], v = Z[k], w = joindre(u, v); if ((u[0] < v[2] && v[0] < u[2] && u[1] < v[3] && v[1] < u[3]) || aire(w) < (aire(u) + aire(v)) * 1.12 + 40 || Z.length > 60) { Z[i] = w; Z.splice(k, 1); encore = true; break; } } }
	return Z.map(([x0, y0, x1, y1]) => {
		const l = (x1 - x0) * n, h = (y1 - y0) * n, x = x0 * n, y = y0 * n, tout = l === c.width && h === c.height, m = {c: tout ? c : toile(l, h), x, y, ombre: null}; if (!tout) m.c.g.drawImage(c, -x, -y);
		if (t) { const po = 4, f = (2 + t * 0.21) / po, mo = Math.ceil(f * 3) + 1, w2 = l / po + 2 * mo, h2 = h / po + 2 * mo, S = toile(w2, h2, true), O = toile(w2, h2); S.g.imageSmoothingQuality = 'medium'; S.g.drawImage(m.c, mo, mo, l / po, h / po); const d = S.g.getImageData(0, 0, w2, h2).data, o = new Float32Array(w2 * h2); for (let i = 0; i < o.length; i++) o[i] = d[i * 4 + 3] / 255;
			O.g.filter = `blur(${f.toFixed(2)}px)`; O.g.drawImage(S, 0, 0); O.g.filter = 'none'; O.g.globalCompositeOperation = 'source-in'; O.g.fillStyle = '#1e0e2a'; O.g.fillRect(0, 0, w2, h2); m.ombre = {ombre: O, plein: coeur(o, w2, h2), po, mo}; }
		return m;
	});
};
const oublier = (cle) => { const B = BLOCS.get(cle); if (B) { BLOCS.delete(cle); AIRE -= B.aire; } };
/** combien d'images ont été demandées en vain : la même, attendue par deux morceaux du dessin, compte deux fois */
export const attendus = (manque) => (manque ? manque.demandes || manque.size : 0);
/** le groupe `o` posé par `m` sur la toile `t` : seulement ce que la caméra en voit et une marge autour, pour qu'elle puisse glisser et s'approcher sans rien refaire */
let TOURS = 0;
const bloc = (o, m0, R, t, options) => {
	// il est sculpté dans le sens où on le voit, à 15 degrés près, et du bon côté s'il est retourné : la lumière vient toujours d'en haut à gauche, même sur une main qui se lève
	const mir = m0.a * m0.d - m0.b * m0.c < 0, sens = Math.round(Math.atan2(mir ? -m0.b : m0.b, mir ? -m0.a : m0.a) / (Math.PI / 12)), tour = sens || mir ? new DOMMatrix().rotate(sens * 15).scale(mir ? -1 : 1, 1) : null, dos = tour && tour.inverse(), m = tour ? m0.multiply(dos) : m0;
	const e = R[0] * Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)), cle = o.cle + (o.cle.endsWith('t') ? options.polices : '') + '|' + (tour ? sens + (mir ? 'm' : '') : '') + '|' + o.ep + '|' + options.matiere + options.gros + options.ombre + HERITE.map((a) => o.q[a] || '').join(); let B = BLOCS.get(cle); if (!(e > 0.002)) return null;
	const i = new DOMMatrix([R[0] * m.a, R[0] * m.b, R[0] * m.c, R[0] * m.d, R[0] * m.e + R[1], R[0] * m.f + R[2]]).inverse(), v = [[0, 0], [t.width, 0], [t.width, t.height], [0, t.height]].map(([x, y]) => i.transformPoint({x, y})), X = v.map((p) => p.x), Y = v.map((p) => p.y);
	let b = B && B.b; if (!b) { const q = o.bloc.getBBox(); if (!(q.width > 0 || q.height > 0)) return null; /* un trait tout droit n'a pas de largeur, mais il se voit */ b = [q.x - 40, q.y - 40, q.x + q.width + 40, q.y + q.height + 40]; if (tour) { const C = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(([x, y]) => tour.transformPoint({x, y})); b = [Math.min(...C.map((p) => p.x)), Math.min(...C.map((p) => p.y)), Math.max(...C.map((p) => p.x)), Math.max(...C.map((p) => p.y))]; } }
	const vu = (k) => { const x = (Math.max(...X) - Math.min(...X)) * k, y = (Math.max(...Y) - Math.min(...Y)) * k; return [Math.max(b[0], Math.min(...X) - x), Math.max(b[1], Math.min(...Y) - y), Math.min(b[2], Math.max(...X) + x), Math.min(b[3], Math.max(...Y) + y)]; }, z = vu(0); if (z[2] <= z[0] || z[3] <= z[1]) return null;
	if (B && (B.borne || e <= B.s * 1.16) && e >= B.s * 0.42 && z[0] >= B.z[0] - 1 && z[1] >= B.z[1] - 1 && z[2] <= B.z[2] + 1 && z[3] <= B.z[3] + 1) { BLOCS.delete(cle); BLOCS.set(cle, B); B.tour = TOURS; return B; }
	let w = vu(0.2); if (B && B.tour === TOURS) w = [Math.min(w[0], B.z[0]), Math.min(w[1], B.z[1]), Math.max(w[2], B.z[2]), Math.max(w[3], B.z[3])]; oublier(cle);   // le même décor posé deux fois dans l'image : une seule toile pour les deux
	const l = w[2] - w[0], h = w[3] - w[1], s = Math.min(e * 1.2, Math.sqrt(13e6 / (l * h))), c = toile(Math.ceil((l * s) / 16) * 16, Math.ceil((h * s) / 16) * 16); while (BLOCS.size && AIRE + c.width * c.height > 36e6) oublier(BLOCS.keys().next().value);
	const avant = attendus(options.manque); if (!modeler(o.bloc, c, {...options, res: s, dx: -w[0] * s, dy: -w[1] * s, fond: null, legs: o.q, tour})) return null;
	B = {s, b, dos, z: w, borne: s < e * 1.19, tour: TOURS, aire: 0, bouts: decouper(c, o.ep * s).map((q) => { const O = q.ombre, x = w[0] + q.x / s, y = w[1] + q.y / s; return {c: q.c, x, y, l: q.c.width / s, h: q.c.height / s, ombre: O && {ombre: O.ombre, plein: O.plein, po: O.po / s, ox: x - (O.mo * O.po) / s, oy: y - (O.mo * O.po) / s}}; })};
	if (attendus(options.manque) > avant) return B;   // une de ses images arrive : il est montré, mais refait dès qu'elle est là
	for (const q of B.bouts) B.aire += q.c.width * q.c.height; BLOCS.set(cle, B); AIRE += B.aire; return B;
};
const couche = (l, h) => { const c = RESERVE.pop() || toile(l, h); if (c.width !== l || c.height !== h) { c.width = l; c.height = h; } else { c.g.setTransform(1, 0, 0, 1, 0, 0); c.g.globalAlpha = 1; c.g.globalCompositeOperation = 'source-over'; c.g.clearRect(0, 0, l, h); } return c; };
export const poser = (g, R, m) => g.setTransform(R[0] * m.a, R[0] * m.b, R[0] * m.c, R[0] * m.d, R[0] * m.e + R[1], R[0] * m.f + R[2]);
/** refait le dessin `racine` (un élément <svg> affiché, même caché) sur la toile `c`. `res` : pixels de la toile par pixel du dessin ;
 *  `dx, dy` : où tombe le coin du dessin sur la toile ; `fond` : la couleur derrière un dessin plein écran (la toile est alors opaque) ;
 *  `matiere` : de quoi il est fait (MATIERES ; un élément peut en changer avec `data-matiere`) ;
 *  `elan` : [agrandissement, x, y] que tout le dessin ne subit qu'un instant (l'arrivée et le départ d'un plan) : les formes sont calculées pour leur taille au repos, une seule fois ;
 *  `croquis` : ce qui trace et colore les groupes marqués `data-croquis` (croquis.ts ; absent de la page de Clap, qui n'en a pas) ;
 *  `html` : le dessin garde ses morceaux de page (`foreignObject`) affichés par-dessus, au lieu d'être refusé. Rend false si le dessin contient quelque chose qu'on ne sait pas sculpter */
export const modeler = (racine, c, {res = 1, dx = 0, dy = 0, gros = 96, ombre = 0.42, images = null, objet = null, fond: papier = null, html = false, matiere = 'pate', legs = null, elan = null, tour = null, polices = 0, manque = null, croquis = null} = {}) => {
	const MAT = MATIERES[matiere] || MATIERES.pate, ops = [], clips = new Map(); if (!marcher(racine, ops, clips, images, html, legs, tour)) return false; epurer(ops); if (!legs) TOURS++; const E = elan ? new DOMMatrix([elan[0], 0, 0, elan[0], elan[1], elan[2]]).inverse() : null;
	const W = c.width, H = c.height, fond = c.getContext('2d', papier ? {alpha: false} : undefined); let g = fond; const pile = [], R = [res, dx, dy], aide = {images, objet, manque, sol: null, fins: [], tenu: {pris: false}, elan: elan ? elan[0] : 1}; fond.setTransform(1, 0, 0, 1, 0, 0); fond.globalAlpha = 1; fond.globalCompositeOperation = 'source-over'; if (papier) { fond.fillStyle = papier; fond.fillRect(0, 0, W, H); } else fond.clearRect(0, 0, W, H);
	const pousser = (F, m, alpha, ox, oy) => { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = alpha; poser(g, R, m); const T = g.getTransform(), V = g.canvas, l = F.ombre.width * F.po, h = F.ombre.height * F.po, trou = F.plein && cacher(T, F, F.plein); T.e += ox; T.f += oy; g.setTransform(T); const [I, , doux] = fine(F.ombre, Math.hypot(T.a, T.b) * F.po); g.imageSmoothingEnabled = doux;
		if (!trou) g.drawImage(I, F.ox, F.oy, l, h); else { const X = [T.a * F.ox, T.a * (F.ox + l), T.c * F.oy, T.c * (F.oy + h)], Y = [T.b * F.ox, T.b * (F.ox + l), T.d * F.oy, T.d * (F.oy + h)], x0 = Math.max(0, Math.floor(T.e + Math.min(X[0], X[1]) + Math.min(X[2], X[3])) - 1), x1 = Math.min(V.width, Math.ceil(T.e + Math.max(X[0], X[1]) + Math.max(X[2], X[3])) + 1), y0 = Math.max(0, Math.floor(T.f + Math.min(Y[0], Y[1]) + Math.min(Y[2], Y[3])) - 1), y1 = Math.min(V.height, Math.ceil(T.f + Math.max(Y[0], Y[1]) + Math.max(Y[2], Y[3])) + 1), [a, b, c, d] = trou, bande = (u, v, w, z) => { if (w <= u || z <= v) return; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(u, v, w - u, z - v); g.clip(); g.setTransform(T); g.drawImage(I, F.ox, F.oy, l, h); g.restore(); }; bande(x0, y0, x1, Math.min(b, y1)); bande(x0, Math.max(d, y0), x1, y1); const e = Math.max(b, y0), f = Math.min(d, y1); bande(x0, e, Math.min(a, x1), f); bande(Math.max(c, x0), e, x1, f); }
		g.imageSmoothingEnabled = true; g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; };
	for (const o of ops) {
		if (o.croquis) { if (croquis) { const {q} = o; g.save(); if (q.clip) for (const k of q.clip) { poser(g, R, k.m); g.clip(k.p); } croquis(g, o, R, aide); g.restore(); } continue; }
		// un groupe à part : à demi transparent, ou loin et flou (peint deux à quatre fois plus petit, puis agrandi : c'est ce qui le rend flou)
		if (o.debut !== undefined) { const k = o.loin ? (o.loin * R[0] > 3.5 ? 4 : 2) : 1, t = couche(Math.ceil(W / k), Math.ceil(H / k)); pile.push([g, o.debut, R.slice(), k]); g = t.g; if (k > 1) { R[0] /= k; R[1] /= k; R[2] /= k; } continue; }
		if (o.fin) { const [p, a, avant, k] = pile.pop(), t = g.canvas; g = p; R[0] = avant[0]; R[1] = avant[1]; R[2] = avant[2]; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a; g.imageSmoothingQuality = 'medium'; g.drawImage(t, 0, 0, t.width, t.height, 0, 0, t.width * k, t.height * k); g.globalAlpha = 1; RESERVE.push(t); continue; }
		if (o.bloc) {
			const {m, q} = o, B = bloc(o, E ? E.multiply(m) : m, R, g.canvas, {gros, ombre, images, objet, html, polices, manque, croquis, matiere: q['data-matiere'] || matiere}); if (!B) continue;
			g.save(); if (q.clip) for (const k of q.clip) { poser(g, R, k.m); g.clip(k.p); } const M = B.dos ? m.multiply(B.dos) : m; g.imageSmoothingQuality = (Math.min(Math.hypot(M.a, M.b), Math.hypot(M.c, M.d)) * R[0]) / B.s < 0.6 ? 'medium' : 'low';   // très tassé d'un côté (une aile qui se ferme) : ses bords feraient des marches
			if (o.ep) { const e = Math.min(60, o.ep * Math.sqrt(Math.abs(M.a * M.d - M.b * M.c))) * R[0]; for (const b of B.bouts) pousser(b.ombre, M, q.op * ombre, 0.5 + e * 0.16, 1 + e * 0.34); }
			poser(g, R, M); g.globalAlpha = q.op; for (const b of B.bouts) g.drawImage(b.c, b.x, b.y, b.l, b.h); g.restore(); continue;
		}
		const {q, m} = o, clip = q.clip; if ((!o.s && !o.texte && !o.image) || (o.leger && clip)) continue;
		if (clip) { g.save(); for (const k of clip) { poser(g, R, k.m); g.clip(k.p); } } const O = {gros, ombre, pousser, W, H, ecran: !legs, elan: elan ? elan[0] : 1, mat: (q['data-matiere'] && MATIERES[q['data-matiere']]) || MAT};
		if (o.texte) ecrire(g, o.texte, m, q, R, racine, objet, O); else if (o.image) { const e = o.e, l = nb(e, 'width', o.image.naturalWidth || o.image.width), h = nb(e, 'height', o.image.naturalHeight || o.image.height); coller(g, o.image, m, nb(e, 'x'), nb(e, 'y'), l, h, q.op, R, q['data-argile'] === 'plat' ? 0 : ombre); if (e.hasAttribute('data-sol')) { const kx = l / (o.image.naturalWidth || o.image.width), ky = h / (o.image.naturalHeight || o.image.height); aide.sol = {I: o.image, m: m.multiply(new DOMMatrix([kx, 0, 0, ky, nb(e, 'x'), nb(e, 'y')])), e: Math.sqrt(kx * ky), feuille: null}; const F = e.getAttribute('data-sol').split(' ').map(Number); if (F.length === 4) aide.sol.feuille = [(F[0] - nb(e, 'x')) / kx, (F[1] - nb(e, 'y')) / ky, F[2] / kx, F[3] / ky]; } } else former(g, o.s, m, o.large ? {...q, 'stroke-width': o.large} : q, R, racine, O);
		if (clip) g.restore();
	}
	for (const f of aide.fins) f();
	g.setTransform(1, 0, 0, 1, 0, 0); return true;
};
const OMBRES = new Map();
/** une image découpée (un objet de la réserve) : elle pose son ombre sur ce qu'il y a dessous, comme une pièce de pâte */
const coller = (g, I, m, x, y, l, h, op, R, ombre) => {
	const L = I.naturalWidth || I.width, H = I.naturalHeight || I.height; if (!L || !H) return; const k = Math.min(l / L, h / H), w = L * k, v = H * k, X = x + (l - w) / 2, Y = y + (h - v) / 2;
	if (ombre) { let O = OMBRES.get(I); if (!O) { const n = 96, c = toile(n, n), G = c.g; G.filter = 'blur(3px)'; G.drawImage(I, 10, 10, n - 20, n - 20); G.filter = 'none'; G.globalCompositeOperation = 'source-in'; G.fillStyle = '#1e0e2a'; G.fillRect(0, 0, n, n); OMBRES.set(I, (O = c)); } const d = 0.045 * Math.min(w, v) * Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) * R[0], b = 10 / 76; g.globalCompositeOperation = 'source-atop'; g.globalAlpha = ombre * op; poser(g, R, m); const T = g.getTransform(); T.e += d * 0.4; T.f += d; g.setTransform(T); g.drawImage(O, X - w * b, Y - v * b, w * (1 + 2 * b), v * (1 + 2 * b)); g.globalCompositeOperation = 'source-over'; }
	g.globalAlpha = op; poser(g, R, m); g.imageSmoothingQuality = (w / L) * Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) * R[0] > 0.72 ? 'low' : 'high'; g.drawImage(I, X, Y, w, v); g.globalAlpha = 1;
};
/** ce qui se voit de près : le tissu de la matière, puis sa couture ou son usure le long du bord (la transformation du dessin est en place) */
const finir = (g, mat, taille, b, cle, tracer, couleur, bord, mi) => {
	habiller(g, mat.tissu, taille, b, cle, tracer); if (!bord || mi < 46) return;
	const u = 1 / 1.6 ** Math.round(Math.log(taille) / Math.log(1.6)), trait = (w, d, c, a, x = 0) => { g.lineWidth = w * u; g.setLineDash(d.map((v) => v * u)); g.strokeStyle = c; g.globalAlpha = a; g.translate(x * u, x * u); bord.tracer(g); g.translate(-x * u, -x * u); };
	if (mat.couture) { const c = fil(couleur, 0.5); g.save(); g.lineCap = 'butt'; g.lineJoin = 'round'; bord.couper(g); trait(27, [3.4, 11.6], '#1e0e2a', 0.34, 1.3); trait(27, [3.4, 11.6], c, 0.95); trait(6, [], c, 0.95); g.restore(); }
	if (mat.usure) { const c = fil(couleur, 0.42); g.save(); g.lineCap = 'round'; bord.couper(g); trait(5, [34, 9, 71, 14, 22, 31, 55, 12], c, 0.5); g.restore(); }
};
/** pose un volume : son ombre, puis sa surface éclairée. `tracer(k)` remplit la silhouette ; `b` = sa boîte {x, y, w, h} */
const masse = (g, m, R, O, {cle, tracer, b, couleur, gros, lisse = false, brille = 0, deg = null, avant = null, ombre = 1, bord = null}) => {
	if (!(b.w > 0 && b.h > 0)) return; const mat = O.mat, taille = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) / O.elan, e = R[0] * taille, F = relief(cle, tracer, b, e, mat.epais < gros ? mat.epais * R[0] : Math.round(gros * R[0]), lisse, mat), mi = Math.min(b.w, b.h) * taille, t = mat.leve ? Math.min(mat.leve, 3 + mi * 0.14) * R[0] : Math.min(F.haut, 60 * R[0]); if (!brille && mat.brille) brille = mat.brille;
	if (ombre) O.pousser(F, m, ombre * O.ombre * (0.7 + 0.3 * Math.min(1, t / 14)), 0.5 + t * 0.16, 1 + t * 0.34);
	const P = eclairer(F, couleur, m, brille, Boolean(deg), mat.eclat), habit = mat.tissu && mi > 15; let I, u, doux;
	// une pièce qui ressert est habillée une fois pour toutes, à sa taille à l'écran : la poser ensuite ne coûte pas plus qu'une boule de pâte
	if (habit && !avant && (P.habit || (P.vue = (P.vue || 0) + 1) > 1)) {
		if (!P.habit) { const s = F.cran / F.k, G = toile(Math.ceil(F.W * s), Math.ceil(F.H * s)); G.g.imageSmoothingQuality = 'medium'; G.g.drawImage(P, 0, 0, F.W * s, F.H * s); G.g.setTransform(F.cran, 0, 0, F.cran, -F.x * F.cran, -F.y * F.cran); finir(G.g, mat, taille, b, cle, tracer, couleur, bord, mi); P.habit = G; const n = (G.width * G.height) >> 2; F.n += n; POINTS += n; }
		I = P.habit; u = F.cran / F.k; doux = true;
	} else [I, u, doux] = fine(P, e / F.k);
	poser(g, R, m); if (avant) { avant(); g.globalCompositeOperation = 'hard-light'; }
	const M = g.createPattern(I, 'no-repeat'); M.setTransform(new DOMMatrix([1 / (F.k * u), 0, 0, 1 / (F.k * u), F.x, F.y])); g.imageSmoothingEnabled = doux; g.fillStyle = g.strokeStyle = M; tracer(g); g.imageSmoothingEnabled = true; g.globalCompositeOperation = 'source-over';
	if (habit && I !== P.habit) finir(g, mat, taille, b, cle, tracer, couleur, bord, mi);
};
export const SEUL = /^\s*(\p{Extended_Pictographic}|\p{Regional_Indicator}{2})[\p{Emoji_Modifier}\ufe0f\u200d\p{Extended_Pictographic}\u20e3\u{e0020}-\u{e007f}]*\s*$/u;
const LETTRES = new Map();
/** un titre en lettres de pâte : la plaque sombre de son contour, puis les lettres gonflées dessus (posées à l'origine : le même mot resert partout) */
const lettrer = (g, m, R, O, t, police, serre, p, corps, bord, w) => {
	const regler = (k) => { k.font = police; k.letterSpacing = serre; k.textBaseline = 'alphabetic'; k.textAlign = 'left'; k.lineJoin = 'round'; k.lineCap = 'round'; }, g0 = moule().g, large = (regler(g0), g0.measureText(t)), cle = police + '|' + serre + '|' + t + '|' + large.width.toFixed(1);   // la largeur : une police pas encore chargée ne laisse pas de moule faux
	let B = LETTRES.get(cle); if (!B) { const v = large; B = {x: -v.actualBoundingBoxLeft, y: -v.actualBoundingBoxAscent, w: v.actualBoundingBoxLeft + v.actualBoundingBoxRight, h: v.actualBoundingBoxAscent + v.actualBoundingBoxDescent}; if (LETTRES.size > 3000) LETTRES.clear(); LETTRES.set(cle, B); }
	const n = m.multiply(new DOMMatrix([1, 0, 0, 1, p.x, p.y]));
	if (bord) masse(g, n, R, O, {cle: 'c' + w + cle, tracer: (k) => { regler(k); k.lineWidth = w; k.strokeText(t, 0, 0); k.fillText(t, 0, 0); }, b: {x: B.x - w / 2, y: B.y - w / 2, w: B.w + w, h: B.h + w}, couleur: bord, gros: 9, lisse: true, ombre: 1.15});
	masse(g, n, R, O, {cle: 'l' + cle, tracer: (k) => { regler(k); k.fillText(t, 0, 0); }, b: B, couleur: corps, gros: clarteDe(corps) > 0.8 ? 11 : 17, lisse: true, brille: 0.22, ombre: bord ? 0.8 : 1.15});   // des lettres claires au sommet plat : elles restent bien blanches
};
const ecrire = (g, e, m, q, R, racine, objet, O) => {
	const ombre = O.ombre;
	const S = getComputedStyle(e), t0 = e.textContent || '', op = q.op * parseFloat(q['fill-opacity'] || 1); if (!t0.trim()) return;
	if (objet && SEUL.test(t0)) { const I = objet(t0.trim()); if (I) { const B = e.getBBox(), c = Math.min(B.width, B.height) || B.width; coller(g, I, m, B.x + (B.width - c) / 2, B.y + (B.height - c) / 2 + c * 0.03, c, c, op, R, ombre); return; } }
	const craie = q['data-argile'] === 'craie', encre = craie || q['data-argile'] === 'encre';
	poser(g, R, m); g.globalAlpha = op; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; let i = 0;
	const couleur = (v) => { const u = adresse(v); if (!u) return v; const d = degrade(g, racine, u, e.getBBox(), q['data-ton']); return d ? `rgb(${d.moyen.slice(0, 3).map(Math.round)})` : '#222'; };
	const va = (n, st) => { for (const k of n.childNodes) {
		if (k.nodeType === 1) { va(k, getComputedStyle(k)); continue; } if (k.nodeType !== 3) continue; const t = k.data.replace(/\s+/g, ' '); if (!t.trim()) continue; let p; try { p = e.getStartPositionOfChar(i); } catch (x) { return; }
		g.font = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`; g.letterSpacing = st.letterSpacing === 'normal' ? '0px' : st.letterSpacing;
		const w = parseFloat(st.strokeWidth) || 0, bord = st.stroke && st.stroke !== 'none' && w > 0, corps = () => { if (st.fill === 'none') return; const c = encre && couleurDe(couleur(st.fill)); if (c) { g.globalCompositeOperation = melee(c, craie); g.fillStyle = encrer(c, craie); } else g.fillStyle = couleur(st.fill); g.fillText(t, p.x, p.y); if (c && craie) { g.fillStyle = encrer(c, craie, true); g.fillText(t, p.x, p.y); } g.globalCompositeOperation = 'source-over'; }, trait = () => { if (bord) { g.strokeStyle = couleur(st.stroke); g.lineWidth = w; g.lineJoin = st.strokeLinejoin || 'miter'; g.lineCap = st.strokeLinecap || 'butt'; g.strokeText(t, p.x, p.y); } };
		// un grand mot, écrit plein (son contour derrière) : en relief. Un petit texte, une légende : à plat, plus facile à lire
		const plein = st.fill !== 'none' && couleurDe(couleur(st.fill)); let tour = bord ? couleurDe(couleur(st.stroke)) : null; const haut = parseFloat(st.fontSize) * Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
		if (!encre && q['data-argile'] !== 'plat' && haut >= 44 && op > 0.9 && plein && plein[3] > 0.95 && (!bord || (/^stroke/.test(st.paintOrder) && tour && tour[3] > 0.95 && ((tour = Math.abs(clarteDe(tour) - clarteDe(plein)) < 0.14 ? null : tour), true))) && (!document.fonts || document.fonts.check(g.font, t))) { const serre = g.letterSpacing; lettrer(g, m, R, O, t, g.font, serre, p, plein, tour, w); g.globalAlpha = op; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; poser(g, R, m); i += t.length; continue; }
		if (/^stroke/.test(st.paintOrder)) { trait(); corps(); } else { corps(); trait(); } i += t.length;
	} };
	va(e, S); g.globalAlpha = 1;
};
/** remplit une forme avec un dégradé du dessin */
const verser = (g, p, regle, deg, B) => { g.save(); if (p) g.clip(p, regle); g.fillStyle = deg.A; g.transform(deg.m.a, deg.m.b, deg.m.c, deg.m.d, deg.m.e, deg.m.f); const i = deg.m.inverse(), v = [[B.x - 2, B.y - 2], [B.x + B.width + 2, B.y - 2], [B.x + B.width + 2, B.y + B.height + 2], [B.x - 2, B.y + B.height + 2]].map(([x, y]) => i.transformPoint({x, y})); g.beginPath(); v.forEach((z, n) => (n ? g.lineTo(z.x, z.y) : g.moveTo(z.x, z.y))); g.fill(); g.restore(); };
/** ce qui remplit toute l'image (un ciel, un mur uni) est peint une fois, un peu plus grand que l'écran, puis seulement posé, sans lissage (il n'a pas de bord) : cinq fois plus
 *  rapide que de le repeindre. Il se repeint quand la caméra sort de ce qui est déjà peint ; un ciel dont la couleur change sans arrêt se peint directement (rend `false`) */
const NAPPES = new Map();
const nappe = (g, R, m, O, cle, teinte, peindre) => {
	const M = new DOMMatrix([R[0] * m.a, R[0] * m.b, R[0] * m.c, R[0] * m.d, R[0] * m.e + R[1], R[0] * m.f + R[2]]), i = M.inverse(), C = [[0, 0], [O.W, 0], [O.W, O.H], [0, O.H]].map(([x, y]) => i.transformPoint({x, y})), X = C.map((p) => p.x), Y = C.map((p) => p.y), v = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)], e = Math.sqrt(Math.abs(M.a * M.d - M.b * M.c));
	let N = NAPPES.get(cle); if (N && N.teinte !== teinte && ++N.change > 3) return false;
	if (!N || N.teinte !== teinte || v[0] < N.z[0] || v[1] < N.z[1] || v[2] > N.z[2] || v[3] > N.z[3] || e > N.s * 1.15 || e < N.s * 0.72) {
		const l = v[2] - v[0], h = v[3] - v[1], z = [v[0] - l * 0.14, v[1] - h * 0.1, v[2] + l * 0.14, v[3] + h * 0.1], c = toile(Math.ceil((z[2] - z[0]) * e), Math.ceil((z[3] - z[1]) * e), false, true);
		peindre(c.g, [R[0], -z[0] * e, -z[1] * e], new DOMMatrix([e / R[0], 0, 0, e / R[0], 0, 0]));
		const change = N ? N.change : 0; NAPPES.delete(cle); while (NAPPES.size > 3) NAPPES.delete(NAPPES.keys().next().value); N = {c, z, s: e, teinte, change}; NAPPES.set(cle, N);
	}
	poser(g, R, m); g.imageSmoothingEnabled = false; g.drawImage(N.c, N.z[0], N.z[1], N.c.width / N.s, N.c.height / N.s); g.imageSmoothingEnabled = true; return true;
};
const former = (g, s, m, q, R, racine, O) => {
	const taille = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) / O.elan, e = R[0] * taille; if (!(e > 0.002)) return;
	const mode = q['data-argile'], uF = adresse(q.fill), uS = adresse(q.stroke), cF = s.ouvert && !q.fill ? null : uF ? null : couleurDe(q.fill === undefined ? '#000' : q.fill), cS = uS ? (degrade(g, racine, uS, s.boite(), q['data-ton']) || {}).moyen || null : couleurDe(q.stroke), wS = q.stroke && q.stroke !== 'none' ? parseFloat(q['stroke-width'] || 1) : 0, aF = q.op * parseFloat(q['fill-opacity'] || 1), aS = q.op * parseFloat(q['stroke-opacity'] || 1), regle = q['fill-rule'] || 'nonzero';
	if (mode === 'rien') return;
	const trait = (k, w = wS) => { k.lineWidth = w; k.lineCap = q['stroke-linecap'] || 'butt'; k.lineJoin = q['stroke-linejoin'] || 'miter'; const d = q['stroke-dasharray'], u = q.unite || 1; if (d && d !== 'none') { k.setLineDash(d.split(/[\s,]+/).map((v) => v * u)); k.lineDashOffset = (parseFloat(q['stroke-dashoffset']) || 0) * u; } k.stroke(s.p); k.setLineDash([]); k.lineDashOffset = 0; };
	const teinteS = cS ? `rgba(${cS[0]},${cS[1]},${cS[2]},${cS[3]})` : null, plat = (style, a, k) => { poser(g, R, m); g.globalAlpha = a; g.fillStyle = g.strokeStyle = style; k(g); g.globalAlpha = 1; };
	const volume = (couleur, tracer, w, cle, brille, deg, B0, bord) => {
		const B = B0 || s.boite(), b = {x: B.x - w / 2, y: B.y - w / 2, w: B.width + w, h: B.height + w}, rang = palier(e) / R[0], mi = Math.min(b.w, b.h) * rang, grand = Math.max(b.w, b.h) * rang;
		masse(g, m, R, O, {cle, tracer, b, couleur, gros: mode === 'fin' ? 7 : grand > 900 ? 34 : mi > 420 ? 46 : Math.min(O.gros, 26 + mi * 0.42), ombre: mode === 'fin' ? 0.6 : 1, lisse: brille || Boolean(deg && grand > 900), brille: brille ? 0.8 : 0, deg, bord: mode === 'fin' ? null : bord, avant: deg && (() => verser(g, s.p, regle, deg, B))});
	};
	// `creux` : un trait gravé à l'outil dans la pâte (une bouche, le pli d'une main, un revers de veste) : la teinte de ce qu'il traverse, en plus sombre, et la lumière sur son bord du bas
	const creuser = (px) => {
		const decaler = (x, y) => { poser(g, R, m); const T = g.getTransform(); T.e += x * R[0]; T.f += y * R[0]; g.setTransform(T); };
		g.save(); g.globalCompositeOperation = 'source-atop'; decaler(0.4 + px * 0.1, 0.6 + px * 0.16); g.globalAlpha = 0.36 * aS; g.strokeStyle = '#fff'; trait(g); g.restore();
		g.save(); g.globalCompositeOperation = 'multiply'; decaler(0, 0); g.globalAlpha = aS; g.strokeStyle = `rgb(${[196, 142, 160].map((v, i) => Math.round(cS[i] + (v - cS[i]) * 0.46)).join()})`; trait(g); g.restore();
	};
	// `encre`, `craie` : dessiné sur la feuille, à plat. La craie passe deux fois : un trait large et troué, puis son cœur, plus dense
	if (mode === 'encre' || mode === 'craie') {
		const craie = mode === 'craie', passer = (c, a, k, deux) => { poser(g, R, m); g.globalCompositeOperation = melee(c, craie); g.globalAlpha = a; g.fillStyle = g.strokeStyle = encrer(c, craie, deux); k(g); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }, f = uF ? (degrade(g, racine, uF, s.boite(), q['data-ton']) || {}).moyen : cF;
		if (f && f[3] * aF > 0.02) passer(f, f[3] * aF, (k) => k.fill(s.p, regle)); if (!(wS && cS && cS[3] * aS > 0.02)) return;
		if (craie) passer(cS, cS[3] * aS * 0.8, (k) => trait(k)); passer(cS, cS[3] * aS, (k) => trait(k, craie ? wS * 0.7 : wS), craie); return;
	}
	// `cordon` : un bras, une jambe, un fil. Un tube souple dont le tracé change à chaque image : rien n'est sculpté ni gardé, quelques traits l'un sur l'autre, de l'ombre à la lumière
	if (mode === 'cordon' && wS && cS) {
		const M = O.mat, T = tonsPate(cS, false, !M.eclat), px = wS * taille * R[0], passe = (w, x, y, style, a) => { poser(g, R, m); const t = g.getTransform(); t.e += x * px; t.f += y * px; g.setTransform(t); g.globalAlpha = a * aS; g.strokeStyle = style; trait(g, w * wS); }, h = M.leve ? Math.min(2, M.leve / 10) : 1.2;
		g.save(); g.globalCompositeOperation = 'source-atop'; for (const [w, d, a] of [[1.66, 0.36, 0.07], [1.32, 0.33, 0.1], [1, 0.28, 0.15]]) passe(w, d * h * 0.5, d * h, '#1e0e2a', (a * O.ombre) / 0.42); g.globalCompositeOperation = 'source-over';
		// une grosse manche demande plus de traits qu'un fil, sinon on voit ses bandes
		M.cordon.forEach(([w, d, i], r) => { const v = M.cordon[r + 1], n = v ? Math.max(1, Math.min(6, Math.round(((w - v[0]) * px) / 3))) : 1; for (let j = 0; j < n; j++) { const u = j / n, W = v ? w + (v[0] - w) * u : w, D = v ? d + (v[1] - d) * u : d, I = 3 * Math.round(v ? i + (v[2] - i) * u : i); passe(W, -0.6 * D, -0.8 * D, `rgb(${T[I]},${T[I + 1]},${T[I + 2]})`, 1); } });
		if (M.filet && px > 26) passe(M.filet[0] * 2.1, -0.6 * M.filet[1], -0.8 * M.filet[1], '#fff', M.filet[2] * 0.34);
		if (M.filet) passe(M.filet[0], -0.6 * M.filet[1], -0.8 * M.filet[1], '#fff', M.filet[2]);
		if (M.torsade) { const q0 = q['stroke-dasharray'], u0 = q.unite; q['stroke-dasharray'] = `${wS * 0.34} ${wS * 0.3}`; q.unite = 1; passe(0.66, -0.06, -0.08, `rgb(${T[210 * 3]},${T[210 * 3 + 1]},${T[210 * 3 + 2]})`, 0.5); q['stroke-dasharray'] = q0; q.unite = u0; }
		g.restore(); return;
	}
	const sombre = cS && cS[3] > 0.6 && clarteDe(cS) < 0.42, plein = (cF && cF[3] * aF > 0.9) || uF;
	const immense = () => { const b = s.boite(), q4 = [[b.x, b.y], [b.x + b.width, b.y], [b.x + b.width, b.y + b.height], [b.x, b.y + b.height]].map(([x, y]) => [R[0] * (m.a * x + m.c * y + m.e) + R[1], R[0] * (m.b * x + m.d * y + m.f) + R[2]]), X = q4.map((v) => v[0]), Y = q4.map((v) => v[1]); return Math.min(...X) <= 2 && Math.max(...X) >= O.W - 2 && Math.min(...Y) <= 2 && Math.max(...Y) >= O.H - 2; };
	if (plein && mode !== 'plat' && immense()) {
		const B = s.boite(), deg = uF ? degrade(g, racine, uF, B, q['data-ton'], s) : null, couleur = q.fill === undefined ? '#000' : q.fill; if (uF && !deg) return;
		const peindre = (k, T, mm) => { poser(k, T, mm); if (deg) verser(k, null, regle, deg, B); else { k.fillStyle = couleur; k.fill(s.p, regle); } if (O.mat.fond && aF >= 0.9) { poser(k, T, mm); habiller(k, O.mat.fond, taille, {x: B.x, y: B.y, w: B.width, h: B.height}, s.cle, (z) => z.fill(s.p, regle), 1 / (T[0] * taille)); } };
		if (aF >= 0.9 && (!deg || deg.opaque) && O.ecran && nappe(g, R, m, O, s.cle + (uF || ''), [deg ? deg.nom : couleur, q['data-ton'], O.mat.fond].join('|'), peindre)) return;
		g.globalAlpha = aF; peindre(g, R, m); g.globalAlpha = 1; return;
	}
	if (plein && mode !== 'plat') {
		const B = s.boite(); let deg = null; if (uF) { deg = degrade(g, racine, uF, B, q['data-ton'], s); if (!deg) return; if (!deg.opaque || aF < 0.9) { if (!fade(deg.moyen)) { g.globalAlpha = aF; poser(g, R, m); verser(g, s.p, regle, deg, B); g.globalAlpha = 1; } return; } }
		const absorbe = sombre && wS * taille <= 26 && !s.ouvert, w = absorbe ? wS : 0, petit = Math.max(B.width, B.height) * taille;
		if (petit < 5 || (s.rond && s.rond * taille < 11 && cF && clarteDe(cF) > 0.97 && !wS)) plat(`rgb(${(cF || deg.moyen).slice(0, 3).map(Math.round)})`, aF, (k) => k.fill(s.p, regle));
		else volume(cF || deg.moyen, (k) => { k.fill(s.p, regle); if (absorbe) { const f = k.fillStyle; k.strokeStyle = f; trait(k); } }, w, s.cle + '|f' + w + regle, mode === 'verre', deg, B, {tracer: (k) => k.stroke(s.p), couper: (k) => k.clip(s.p, regle)});
		if (wS && !absorbe && cS && cS[3] * aS > 0.05) lisere(); return;
	}
	if (plein) {
		if (uF) { const B = s.boite(), deg = degrade(g, racine, uF, B, q['data-ton'], s); if (deg) { g.globalAlpha = aF; poser(g, R, m); verser(g, s.p, regle, deg, B); g.globalAlpha = 1; } } else plat(q.fill, aF, (k) => k.fill(s.p, regle));
		if (wS && cS) plat(teinteS, aS, (k) => trait(k)); return;
	}
	if (cF && cF[3] * aF > 0.02) { const l = clarteDe(cF); if (cF[3] * aF > 0.36 || (l > 0.12 && l < 0.97) || mode === 'plat') plat(q.fill, aF, (k) => k.fill(s.p, regle)); else plat(q.fill, aF * 0.55, (k) => k.fill(s.p, regle)); }
	if (wS && cS && cS[3] * aS > 0.02) lisere();
	function lisere() {
		const px = wS * taille; if (mode === 'creux') { creuser(px); return; } if (cS[3] * aS < 0.9 || mode === 'plat') { plat(teinteS, aS, (k) => trait(k)); return; }
		if (px >= 6.5) volume(cS, (k) => trait(k), wS, s.cle + '|t' + wS + (q['stroke-linecap'] || '') + (q['stroke-dasharray'] ? q['stroke-dasharray'] + '/' + (q['stroke-dashoffset'] || 0) + '/' + (q.unite || 1) : ''), false);
		else { g.save(); poser(g, R, m); const T = g.getTransform(); T.e += 0.8 * R[0]; T.f += 1.1 * R[0]; g.setTransform(T); g.globalAlpha = 0.34 * aS; g.strokeStyle = '#fff'; g.globalCompositeOperation = 'source-atop'; trait(g); g.restore(); plat(teinteS, aS * 0.8, (k) => trait(k)); }
	}
};
