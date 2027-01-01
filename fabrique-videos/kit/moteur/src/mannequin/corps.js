// Les personnages blancs : de vraies formes en relief, calculées point par point sur le processeur (aucune carte graphique).
// Unités : mètres. y vers le haut. Une personne regarde vers +z dans son propre repère.
const V = (x, y, z) => [x, y, z], plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], fois = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], long = (a) => Math.hypot(a[0], a[1], a[2]), unit = (a) => { const l = long(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mel = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], borne = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
/** un repère (trois axes : droite, haut, devant) tourné de lacet (autour de y), tangage (vers l'avant) et roulis (vers sa droite), en radians */
export function repere(lacet = 0, tangage = 0, roulis = 0) {
	const cy = Math.cos(lacet), sy = Math.sin(lacet), cp = Math.cos(tangage), sp = Math.sin(tangage), cr = Math.cos(roulis), sr = Math.sin(roulis);
	const X = [cy, 0, -sy], Y = [0, 1, 0], Z = [sy, 0, cy]; const Y1 = plus(fois(Y, cp), fois(Z, sp)), Z1 = plus(fois(Z, cp), fois(Y, -sp)); return [plus(fois(X, cr), fois(Y1, -sr)), plus(fois(Y1, cr), fois(X, sr)), Z1];
}
const compose = (R, L) => [0, 1, 2].map((i) => plus(plus(fois(R[0], L[i][0]), fois(R[1], L[i][1])), fois(R[2], L[i][2])));
const vers = (o, R, p) => plus(o, plus(plus(fois(R[0], p[0]), fois(R[1], p[1])), fois(R[2], p[2])));
export const V3 = {plus, moins, fois, scal, unit, long, mel, croix, get compose() { return compose; }, get vers() { return vers; }};
/** le coude ou le genou : deux os de longueur l1 et l2 entre a et c, pliés du côté « pole » */
function articule(a, c, l1, l2, pole) {
	let d = moins(c, a), L = long(d); const max = (l1 + l2) * 0.999; if (L > max) { c = plus(a, fois(d, max / L)); d = moins(c, a); L = max; } if (L < 0.05) { L = 0.05; }
	const u = unit(d), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); let p = moins(pole, fois(u, scal(pole, u))); p = long(p) < 1e-4 ? [0, 0, 1] : unit(p); return [plus(plus(a, fois(u, x)), fois(p, h)), c];
}
// ——— une personne : ses formes (cônes arrondis, boules étirées), dans le monde ———
export const TAILLES = {tete: 0.178, cuisse: 0.385, tibia: 0.385, bras: 0.235, avant: 0.235, epaules: 0.156, hanches: 0.073, assise: 0.10};
export function personne(q, groupe) {
	const e = q.echelle || 1, T = TAILLES, F = [], R = repere(q.lacet || 0, 0, 0), B = q.couche ? compose(R, q.couche) : R, base = q.lieu || [0, 0, 0], femme = ['queue', 'chignon', 'carre'].includes(q.coiffure);
	const m = (p) => vers(base, B, fois(p, e)), bassin = q.bassin || [0, 0.838, 0], D = compose(B, repere(q.torsion || 0, q.penche || 0, q.incline || 0)), P = m(bassin), d = (p) => vers(P, D, fois(p, e)), o = [0, 0, 0];
	const cone = (a, b, ra, rb, k = 0.03, j = null, rj = 0) => F.push({t: 0, a, b, ra: ra * e, rb: rb * e, k: k * e, g: groupe, m: 0, j, rj: rj * e});
	/** un membre : un tuyau souple, arrondi au pli, qui ne se fond dans le corps qu'à son attache */
	const membre = (a, pli, fin, r0, r1, r2, k, rj) => {
		const A = mel(pli, a, 0.34), Z = mel(pli, fin, 0.34), droit = scal(unit(moins(pli, a)), unit(moins(fin, pli))) > 0.9985, bz = (t) => mel(mel(A, pli, t), mel(pli, Z, t), t), P = droit ? [a, pli, fin] : [a, A, bz(0.25), bz(0.5), bz(0.75), Z, fin], U = droit ? [0, 1, 2] : [0, 0.66, 0.83, 1, 1.17, 1.34, 2], ray = (u) => u < 1 ? r0 + (r1 - r0) * u : r1 + (r2 - r1) * (u - 1);
		for (let i = 1; i < P.length; i++) cone(P[i - 1], P[i], ray(U[i - 1]), ray(U[i]), i === 1 ? k : 0, P[i - 1], i === 1 ? rj : 0.13); };
	// le tronc, d'un seul tenant : bassin, taille, poitrine, épaules
	const ta = femme ? 0.108 : 0.124, po = femme ? 0.114 : 0.131; cone(d([-0.03, 0.01, 0]), d([0.03, 0.01, 0]), femme ? 0.124 : 0.121, femme ? 0.124 : 0.121); cone(d([0, 0.03, 0]), d([0, 0.19, 0.004]), femme ? 0.126 : 0.125, ta, 0.05); cone(d([0, 0.19, 0.004]), d([0, 0.33, -0.004]), ta, po, 0.05);
	const ho = q.hausse || 0; cone(d([-T.epaules * 0.72, 0.352 + ho, -0.006]), d([T.epaules * 0.72, 0.352 + ho, -0.006]), femme ? 0.079 : 0.091, femme ? 0.079 : 0.091, 0.09);
	const H = [[-1, 'g'], [1, 'd']], GEN = [];
	for (const [s, c] of H) {
		const h = d([s * T.hanches, -0.015, 0]), pied = m((q.pieds && q.pieds[c]) || [s * 0.092, 0.055, 0]), pole = vers(o, B, (q.genoux && q.genoux[c]) || [s * 0.10, 0.1, 1]), [g, p] = articule(h, pied, T.cuisse * e, T.tibia * e, pole);
		(q.joints = q.joints || []).push(g, p); GEN.push(g); membre(h, g, p, 0.093, 0.075, 0.060, 0.045, 0.24); const av = unit(vers(o, B, (q.pointes && q.pointes[c]) || [s * 0.10, 0, 1])); cone(p, plus(p, fois(av, 0.052 * e)), 0.060, 0.053, 0.012, p, 0.12);
	}
	// entre les jambes : une forme pleine et lisse, comme un mannequin de vitrine, qui suit les cuisses (debout vers le bas, assis vers l'avant)
	const bas = d([0, 0, 0]); cone(bas, plus(bas, fois(unit(moins(mel(GEN[0], GEN[1], 0.5), bas)), 0.070 * e)), 0.110, 0.068, 0.060);
	for (const [s, c] of H) {
		const ep = d([s * (T.epaules + 0.004), 0.352 + ho, -0.006]), cible = q.mains && q.mains[c], main = cible ? (cible.monde ? cible.monde : d(cible)) : d([s * 0.222, -0.070, -0.056]), pole = vers(o, D, (q.coudes && q.coudes[c]) || [s * 0.75, -0.45, -0.65]), [co, pg] = articule(ep, main, T.bras * e, T.avant * e, pole);
		const u = unit(moins(pg, mel(ep, co, 0.85))), bout = plus(pg, fois(u, 0.055 * e)); (q.joints = q.joints || []).push(co); membre(ep, co, pg, 0.060, 0.0520, 0.046, 0.045, 0.19); cone(pg, bout, 0.046, 0.0480, 0, pg, 0.12);
		const paume = unit(q.paumes && q.paumes[c] ? vers(o, D, q.paumes[c]) : D[1]), lat = moins(paume, fois(u, scal(paume, u))), pouce = plus(plus(pg, fois(u, 0.034 * e)), fois(unit(lat), 0.052 * e)); cone(plus(pg, fois(u, 0.008 * e)), pouce, 0.025, 0.0190, 0.02, pg, 0.14);
		(q.poignets = q.poignets || {})[c] = {p: pg, u, bout, paume: unit(lat)};
	}
	q.axesTronc = D; q.axesCorps = B; q.hanches = P;
	// la tête : une grosse boule, posée sur un tout petit cou
	const t = q.tete || {}, Rt = compose(D, repere(t.lacet || 0, t.tangage || 0, t.roulis || 0)), cou = d([0, 0.438 + ho * 0.5, 0]), r = T.tete * (q.echelleTete || 1), ct = plus(cou, fois(plus(fois(Rt[1], r * 0.99), fois(Rt[2], 0.012)), e));
	cone(d([0, 0.38, 0]), plus(cou, fois(Rt[1], 0.04 * e)), 0.046, 0.042, 0.045, d([0, 0.40, 0]), 0.16); q.centreTete = ct; q.axesTete = Rt;
	F.push({t: 1, c: ct, r: r * e, R: Rt, k: 0.008 * e, g: groupe + 1, m: 1, coiffure: q.coiffure || 'chauve', visage: q.visage || {}});
	const tt = (p) => { const w = vers(ct, Rt, fois(p, r * e)); if (q.couche) w[1] = Math.max(w[1], ct[1] + r * e * 0.22); return w; }, meche = (a, b, ra, rb, k = 0.05) => F.push({t: 0, a: tt(a), b: tt(b), ra: ra * r * e, rb: rb * r * e, k: k * e, g: groupe + 1, m: 2}), ba = q.balance || 0;
	if (q.coiffure === 'queue') { const c4 = (t) => { const u = 1 - t, K = q.couche ? [[0, 0.84, -0.20], [0.02, 1.20, -0.24], [0.16, 1.58, -0.14], [0.46, 1.86, -0.02]] : [[0, 0.46, -0.80], [ba * 0.3, 0.62, -1.42], [ba * 0.9, -0.15, -1.55], [ba * 1.4, -1.02, -1.18]];   // couché, elle s'étale sur l'oreiller
		 return [0, 1, 2].map((i) => u * u * u * K[0][i] + 3 * u * u * t * K[1][i] + 3 * u * t * t * K[2][i] + t * t * t * K[3][i]); }, ra = (t) => 0.12 + 0.37 * Math.pow(t, 0.75) * Math.pow(1 - t, 0.62), n = 11; for (let i = 0; i < n; i++) meche(c4(i / n), c4((i + 1) / n), ra(i / n), i === n - 1 ? 0.035 : ra((i + 1) / n), 0.012); }
	if (q.coiffure === 'chignon') meche([0, 0.93, -0.50], [0, 0.98, -0.54], 0.31, 0.31, 0.012);
	if (q.coiffure === 'carre') for (const s of [-1, 1]) meche([s * 0.86, 0.25, -0.18], [s * 0.88, -0.62, -0.02], 0.26, 0.17, 0.05);
	return F;
}
// ——— la scène : toutes les formes, rangées dans des tableaux pour aller vite ———
const TAU = Math.PI * 2;
function ligneCheveux(c, u, v) {   // ce qui est recouvert de cheveux (1) ou non (0), en s'adoucissant au bord
	const a = Math.abs(u); let h;
	if (c === 'queue' || c === 'chignon') h = a < 1.25 ? 0.62 - 0.55 * Math.pow(a / 1.25, 1.7) - (u > 0 ? 0.10 * Math.sin(Math.min(1, a) * 3.1) : -0.05 * Math.sin(Math.min(1, a) * 3.1)) : 0.07 - (a - 1.25) * 0.42;
	else if (c === 'court') h = a < 1.1 ? 0.66 - 0.10 * Math.cos(a * 5) : 0.66 - (a - 1.1) * 0.55;
	else if (c === 'carre') h = a < 0.95 ? 0.60 - 0.25 * a : -1.3; else return 0;
	return borne((v - h) / 0.05 + 0.5);
}
const lisse = (x) => { x = borne(x); return x * x * (3 - 2 * x); };
export function monde(formes) {
	const G = {}; for (const f of formes) (G[f.g] = G[f.g] || []).push(f); const L = Object.values(G).flat();
	for (const f of L) {
		if (f.t === 0) { const d = moins(f.b, f.a); f.l2 = scal(d, d); f.d = d; f.rr = f.ra - f.rb; f.a2 = f.l2 - f.rr * f.rr; f.il2 = 1 / (f.l2 || 1e-9); f.cb = fois(plus(f.a, f.b), 0.5); f.rbo = Math.sqrt(f.l2) / 2 + Math.max(f.ra, f.rb); }
		else if (f.t === 1) { f.cb = f.c; f.rbo = f.r * 1.09; } else { f.cb = f.c; f.rbo = long(f.h) + (f.r || 0); }
	}
	return L;
}
function distForme(f, x, y, z) {
	if (f.t === 0) {   // cône arrondi (Inigo Quilez)
		const px = x - f.a[0], py = y - f.a[1], pz = z - f.a[2], yy = px * f.d[0] + py * f.d[1] + pz * f.d[2], zz = yy - f.l2, qx = px * f.l2 - f.d[0] * yy, qy = py * f.l2 - f.d[1] * yy, qz = pz * f.l2 - f.d[2] * yy, x2 = qx * qx + qy * qy + qz * qz, y2 = yy * yy * f.l2, z2 = zz * zz * f.l2, k = Math.sign(f.rr) * f.rr * f.rr * x2;
		if (Math.sign(zz) * f.a2 * z2 > k) return Math.sqrt(x2 + z2) * f.il2 - f.rb; if (Math.sign(yy) * f.a2 * y2 < k) return Math.sqrt(x2 + y2) * f.il2 - f.ra; return (Math.sqrt(x2 * f.a2 * f.il2) + yy * f.rr) * f.il2 - f.ra;
	}
	const px = x - f.c[0], py = y - f.c[1], pz = z - f.c[2];
	if (f.t === 1) {
		const l = Math.sqrt(px * px + py * py + pz * pz), d = l - f.r; if (d > f.r * 0.12 || f.coiffure === 'chauve') return d;
		const R = f.R, lx = (px * R[0][0] + py * R[0][1] + pz * R[0][2]) / l, ly = (px * R[1][0] + py * R[1][1] + pz * R[1][2]) / l, lz = (px * R[2][0] + py * R[2][1] + pz * R[2][2]) / l; return d - f.r * 0.055 * lisse(ligneCheveux(f.coiffure, Math.atan2(lx, lz), Math.asin(borne(ly, -1, 1))));
	}
	const R = f.R, lx = Math.abs(px * R[0][0] + py * R[0][1] + pz * R[0][2]), ly = Math.abs(px * R[1][0] + py * R[1][1] + pz * R[1][2]), lz = Math.abs(px * R[2][0] + py * R[2][1] + pz * R[2][2]), r = f.r || 0;
	if (f.t === 2) { const a = lx - f.h[0], b = ly - f.h[1], c = lz - f.h[2]; return Math.sqrt(Math.max(a, 0) ** 2 + Math.max(b, 0) ** 2 + Math.max(c, 0) ** 2) + Math.min(Math.max(a, b, c), 0) - r; }
	const a = Math.sqrt(lx * lx + lz * lz) - f.h[0], b = ly - f.h[1]; return Math.min(Math.max(a, b), 0) + Math.sqrt(Math.max(a, 0) ** 2 + Math.max(b, 0) ** 2) - r;   // 3 : un cylindre
}
let QUI = null;
function dist(L, n, x, y, z) {   // la distance à tout ce qui compte ici ; QUI : la forme la plus proche
	let tout = 1e9, g = -1, dg = 1e9, qg = null; QUI = null;
	for (let i = 0; i < n; i++) { const f = L[i]; if (f.g !== g) { if (dg < tout) { tout = dg; QUI = qg; } g = f.g; dg = 1e9; qg = null; }
		const d = distForme(f, x, y, z); if (dg > 1e8) { dg = d; qg = f; } else { const k = f.k || 0.001, h = k - Math.abs(dg - d); if (d < dg) qg = f; dg = Math.min(dg, d) - (h > 0 ? h * h / (k * 4) : 0); } }
	if (dg < tout) { tout = dg; QUI = qg; } return tout;
}
// ——— le visage, peint sur la boule : yeux, sourcils, bouche, larme ———
const ellipse = (u, v, cu, cv, a, b, ang = 0) => { const c = Math.cos(ang), s = Math.sin(ang), x = ((u - cu) * c + (v - cv) * s) / a, y = (-(u - cu) * s + (v - cv) * c) / b; return (Math.sqrt(x * x + y * y) - 1) * Math.min(a, b); };
const trait = (u, v, x0, y0, x1, y1, courbe, w) => { const dx = x1 - x0, dy = y1 - y0, t = borne(((u - x0) * dx + (v - y0) * dy) / (dx * dx + dy * dy)), b = courbe * 4 * t * (1 - t); return Math.hypot(u - x0 - dx * t, v - y0 - dy * t - b) - w * (0.55 + 0.45 * Math.sin(Math.PI * borne(t, 0.06, 0.94))); };
export const VISAGES = {
	neutre: {sourcil: 0, hauteur: 0, bouche: 0, ouvert: 0, yeux: 1}, sourire: {sourcil: 0.03, hauteur: 0.04, bouche: 0.10, ouvert: 0, yeux: 1}, tendre: {sourcil: 0.05, hauteur: 0.03, bouche: 0.09, ouvert: 0, yeux: 0},
	triste: {sourcil: 0.11, hauteur: 0.02, bouche: -0.075, ouvert: 0, yeux: 0.86}, inquiet: {sourcil: 0.10, hauteur: 0.05, bouche: -0.035, ouvert: 0.02, yeux: 1}, colere: {sourcil: -0.13, hauteur: -0.06, bouche: -0.05, ouvert: 0, yeux: 0.8},
	las: {sourcil: 0.04, hauteur: -0.02, bouche: -0.02, ouvert: 0, yeux: 0.55}, surpris: {sourcil: 0.02, hauteur: 0.11, bouche: 0, ouvert: 0.07, yeux: 1.12}, dort: {sourcil: 0.02, hauteur: 0, bouche: 0.01, ouvert: 0, yeux: 0}, pleure: {sourcil: 0.13, hauteur: 0.03, bouche: -0.09, ouvert: 0.02, yeux: 0.55, larme: 1}, froid: {sourcil: -0.03, hauteur: -0.02, bouche: -0.01, ouvert: 0, yeux: 0.7}};
/** rend [teinte du noir 0..1, relief clair, reflet] au point (u, v) du visage ; w : la taille d'un point de l'image, pour des bords nets */
function peindre(x, u, v, w) {
	let noir = 0, clair = 0, eclat = 0; if (Math.abs(u) > 1.3) return [0, 0, 0]; const av = (d) => borne(0.5 - d / w), ou = x.yeux ?? 1, rx = (x.regard?.[0] || 0) * 0.07, ry = (x.regard?.[1] || 0) * 0.05;
	for (const s of [-1, 1]) {
		const cu = s * 0.33 + rx, cv = 0.02 + ry;
		if (ou > 0.14) { const o = av(ellipse(u, v, cu, cv, 0.066, 0.108 * Math.min(1.15, 0.35 + 0.65 * ou))), paup = av((v - (cv + 0.108 * (2 * ou - 1))) * (ou < 1 ? 1 : 0) - (ou < 1 ? 0 : 1)); const e = o * paup; noir = Math.max(noir, e * 0.96); if (ou < 0.95) noir = Math.max(noir, av(trait(u, v, cu - 0.085, cv + 0.108 * (2 * ou - 1) - 0.012, cu + 0.085, cv + 0.108 * (2 * ou - 1) - 0.012, 0.02, 0.012)) * 0.7 * av(ellipse(u, v, cu, cv, 0.1, 0.13))); eclat = Math.max(eclat, e * av(ellipse(u, v, cu - 0.02, cv + 0.045 * ou, 0.019, 0.024))); }
		else noir = Math.max(noir, av(trait(u, v, cu - 0.085, cv - 0.01, cu + 0.085, cv - 0.01, x.bouche > 0.05 ? 0.045 : -0.045, 0.014)) * 0.85);
		// le sourcil : un petit boudin clair, avec son ombre dessous
		const so = (x.sourcil || 0), ha = 0.235 + (x.hauteur || 0), xi = s * 0.17 + rx * 0.6, xe = s * 0.49 + rx * 0.6, yi = ha + so * 0.85, ye = ha - so * 0.85; clair = Math.max(clair, av(trait(u, v, xi, yi, xe, ye, 0.022, 0.030))); noir = Math.max(noir, 0.42 * (1 - clair) * borne(0.5 - trait(u, v, xi, yi - 0.026, xe, ye - 0.026, 0.022, 0.030) / (w * 2.5)));
	}
	const b = x.bouche || 0, o = (x.ouvert || 0) + (x.parle || 0) * 0.05, by = -0.30;
	if (o > 0.012) noir = Math.max(noir, av(ellipse(u, v, rx * 0.5, by, 0.085 - b * 0.2, o)) * 0.9); else noir = Math.max(noir, av(trait(u, v, -0.115 + rx * 0.5, by + b * 0.5, 0.115 + rx * 0.5, by + b * 0.5, -b, 0.0125)) * 0.82);
	if (x.larme) { const c = (x.larme % 1) * 0.5; const g = av(ellipse(u, v, 0.37 + rx, -0.14 - c, 0.026, 0.045)); eclat = Math.max(eclat, g * 0.75); }
	return [noir, clair, eclat];
}
// ——— l'image : chaque point du tableau, avec le décor derrière (couleur et profondeur) ———
/** cam {p, vers, focale (hauteur d'image / distance)} ; lum {cle: direction, force, couleur ; ciel ; sol ; bord} ; fond {data RGBA, prof (mètres)} ou null */
export function dessiner(formes, cam, lum, l, h, fond, sortie, zone) {
	const L = monde(formes), f = unit(moins(cam.vers, cam.p)), d = unit(croix(f, cam.haut || [0, 1, 0])), u = croix(d, f), foc = cam.focale * h, cx = l / 2 + (cam.dx || 0) * l, cy = h / 2 + (cam.dy || 0) * h, o = cam.p;
	const C = 16, nx = Math.ceil(l / C), ny = Math.ceil(h / C), cle = unit(lum.cle), bord = unit(lum.bord), out = sortie || new Uint8ClampedArray(l * h * 4);
	const B = L.map((q) => { const v = moins(q.cb, o), z = scal(v, f), r = q.rbo + (q.k || 0) * 0.3 + 0.01; return {z, r, x: cx + scal(v, d) / z * foc, y: cy - scal(v, u) / z * foc, R: r / Math.sqrt(Math.max(0.01, z * z - r * r)) * foc * 1.05}; });
	const qui = new Int32Array(l * h).fill(-1), T = new Float32Array(l * h), act = new Array(L.length), tir = {c: [0, 0, 0], t: 0, g: -1}; let points = 0;
	const lancer = (px, py, n, tmin, tmax) => {   // un rayon ; rend true s'il touche une forme, et sa couleur
		const dx = (px - cx) / foc, dy = -(py - cy) / foc; let rx = f[0] + d[0] * dx + u[0] * dy, ry = f[1] + d[1] * dx + u[1] * dy, rz = f[2] + d[2] * dx + u[2] * dy; const n1 = 1 / Math.sqrt(rx * rx + ry * ry + rz * rz); rx *= n1; ry *= n1; rz *= n1;
		let t = tmin, s = 0; for (let i = 0; i < 48; i++) { s = dist(act, n, o[0] + rx * t, o[1] + ry * t, o[2] + rz * t); if (s < 0.0009) break; t += s * 0.95; if (t > tmax) return false; } if (s > 0.006) return false;
		const x = o[0] + rx * t, y = o[1] + ry * t, z = o[2] + rz * t, q = QUI, e = 0.0025; tir.t = t; tir.g = q ? q.g * 8 + q.m : 0;
		const a = dist(act, n, x + e, y - e, z - e), b = dist(act, n, x - e, y - e, z + e), c = dist(act, n, x - e, y + e, z - e), g = dist(act, n, x + e, y + e, z + e); let N = unit([a - b - c + g, -a - b + c + g, -a + b - c + g]);
		// l'ombre des formes entre elles (creux), et l'ombre portée douce vers la lumière
		let ao = 0, w = 1; for (let i = 1; i <= 4; i++) { const k = 0.035 * i * i * 0.55; ao += (k - dist(act, n, x + N[0] * k, y + N[1] * k, z + N[2] * k)) * w; w *= 0.62; } ao = borne(1 - ao * 2.6, 0.12, 1);
		let nl = scal(N, cle), om = 1; if (nl > -0.25) { let k = 0.03; for (let i = 0; i < 9 && k < 1.2; i++) { const v = dist(act, n, x + N[0] * 0.012 + cle[0] * k, y + N[1] * 0.012 + cle[1] * k, z + N[2] * 0.012 + cle[2] * k); om = Math.min(om, 0.5 + 0.5 * v / (0.11 * k)); if (om < 0.02) break; k += borne(v, 0.03, 0.2); } om = lisse(borne(om)); }
		const dif = borne((nl + 0.30) / 1.30) ** 1.25 * (0.12 + 0.88 * om), ciel = 0.5 + 0.5 * N[1], fr = (1 + scal(N, [rx, ry, rz])), ri = borne(fr) ** 2.6 * borne(scal(N, bord) * 0.75 + 0.35) * ao; let A = [0.80, 0.805, 0.82], spec = 0.05;
		if (q.m === 3) A = [0.045, 0.05, 0.06], spec = 0.16; else if (q.m === 4) A = [0.62, 0.63, 0.66]; else if (q.m === 6) A = q.teinte, spec = 0.12;
		let noir = 0, clair = 0, ecl = 0; if (q.m === 1) { const vx = x - q.c[0], vy = y - q.c[1], vz = z - q.c[2], R = q.R, lx = vx * R[0][0] + vy * R[0][1] + vz * R[0][2], ly = vx * R[1][0] + vy * R[1][1] + vz * R[1][2], lz = vx * R[2][0] + vy * R[2][1] + vz * R[2][2], r1 = Math.sqrt(lx * lx + ly * ly + lz * lz), U = Math.atan2(lx, lz), W = Math.asin(borne(ly / r1, -1, 1)); if (lz > -0.2 * r1) [noir, clair, ecl] = peindre(q.visage, U * Math.cos(W * 0.85), W, 1.3 * t / foc / q.r / Math.max(0.35, -scal(N, [rx, ry, rz]))); }
		const V2 = unit([cle[0] - rx, cle[1] - ry, cle[2] - rz]), sp = Math.pow(borne(scal(N, V2)), 26) * spec * om; const lu = lum.force * dif, E = tir.c;
		for (let i = 0; i < 3; i++) { let v = A[i] * (lu * lum.couleur[i] + (lum.ciel[i] * ciel + lum.sol[i] * (1 - ciel)) * ao + ri * lum.bordForce * lum.bordCouleur[i]) + sp * lum.couleur[i]; if (q.m === 5) v = q.teinte[i]; v = v * (1 - noir) + 0.014 * noir; v = v + clair * 0.10 * v; v += ecl * 0.75; E[i] = v; }
		return true;
	};
	const F = fond && fond.prof, pix = fond && fond.data, lin = (v) => Math.pow(v / 255, 2.2), srgb = (v) => 255 * Math.pow(borne(v / (1 + v * 0.16) * 1.06), 1 / 2.2);
	if (pix && out !== pix) out.set(pix);
	const carre = (i, j) => { let n = 0, tmin = 1e9, tmax = 0; const x0 = i * C - 2, x1 = x0 + C + 4, y0 = j * C - 2, y1 = y0 + C + 4; for (let k = 0; k < L.length; k++) { const b = B[k], ex = Math.max(x0 - b.x, 0, b.x - x1), ey = Math.max(y0 - b.y, 0, b.y - y1); if (ex * ex + ey * ey < b.R * b.R) { act[n++] = L[k]; tmin = Math.min(tmin, b.z - b.r); tmax = Math.max(tmax, (b.z + b.r) * 1.35); } } return [n, Math.max(0.05, tmin), tmax]; };
	// pour les ombres et les creux, les formes voisines comptent aussi : la liste d'un carré prend une marge
	const marge = lum.marge ?? 0.10; for (const b of B) b.R += marge * foc / Math.max(0.3, b.z) * 0.6;
	for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const [n, a, b] = carre(i, j); if (!n) continue;
		for (let y = j * C; y < Math.min(h, j * C + C); y++) for (let x = i * C; x < Math.min(l, i * C + C); x++) { const k = y * l + x; points++; if (!lancer(x + 0.5, y + 0.5, n, a, b)) continue; const dz = tir.t; if (F && F[k] < dz) continue; qui[k] = tir.g; T[k] = dz; out[k * 4] = srgb(tir.c[0]); out[k * 4 + 1] = srgb(tir.c[1]); out[k * 4 + 2] = srgb(tir.c[2]); out[k * 4 + 3] = 255; } }
	// les bords : quatre rayons de plus par point, mélangés avec ce qu'il y a derrière
	const DEC = [[0.125, 0.375], [0.625, 0.125], [0.875, 0.625], [0.375, 0.875]], bords = [];
	for (let y = 1; y < h - 1; y++) for (let x = 1; x < l - 1; x++) { const k = y * l + x, q = qui[k], t = T[k]; for (const m of [k - 1, k + 1, k - l, k + l]) if (qui[m] !== q || (q >= 0 && Math.abs(T[m] - t) > 0.05)) { bords.push(k); break; } }
	let ci = -1, n = 0, a = 0, b = 0; for (const k of bords) { const x = k % l, y = (k / l) | 0, c = ((y / C) | 0) * nx + ((x / C) | 0); if (c !== ci) { ci = c; [n, a, b] = carre((x / C) | 0, (y / C) | 0); } let s0 = 0, s1 = 0, s2 = 0; const fo = pix ? [lin(pix[k * 4]), lin(pix[k * 4 + 1]), lin(pix[k * 4 + 2])] : [0, 0, 0];
		for (const [ex, ey] of DEC) { if (n && lancer(x + ex, y + ey, n, a, b) && !(F && F[k] < tir.t)) { s0 += lin(srgb(tir.c[0])); s1 += lin(srgb(tir.c[1])); s2 += lin(srgb(tir.c[2])); } else { s0 += fo[0]; s1 += fo[1]; s2 += fo[2]; } }
		out[k * 4] = 255 * Math.pow(s0 / 4, 1 / 2.2); out[k * 4 + 1] = 255 * Math.pow(s1 / 4, 1 / 2.2); out[k * 4 + 2] = 255 * Math.pow(s2 / 4, 1 / 2.2); out[k * 4 + 3] = 255; }
	return {out, points, bords: bords.length, formes: L.length};
}
