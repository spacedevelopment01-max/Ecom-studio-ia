// Les fiches des pays (moteur/src/formats/pays-fiches.json) et leurs drapeaux (moteur/public/cartes/drapeaux/<code>.webp), faits une fois.
// Une fiche : iso (le code du drapeau), nom (en français), c (où la caméra vise), a (où se plantent les choses : bien au milieu des terres),
// e (l'échelle, en points par rayon de la Terre, qui montre le pays en grand), b (ouest, sud, est, nord de ses terres principales),
// p = 1 : un pays minuscule, même vu de tout près : son drapeau se plante sur un mât.
// Les petits pays (Luxembourg, Malte, Singapour…) ont en plus leurs vraies côtes fines, au 1:10 000 000 : moteur/src/formats/pays-fins.json.
// Drapeaux : flag-icons (MIT). Usage : node fiches-pays.mjs [<dossier flags/4x3 du paquet flag-icons>]
import {createRequire} from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath, pathToFileURL} from 'node:url';
const ICI = path.dirname(fileURLToPath(import.meta.url)), M = path.join(ICI, '../kit/moteur'), req = createRequire(path.join(M, 'package.json')), sharp = createRequire(path.join(ICI, '../../package.json'))('sharp');
const tmp = path.join(process.env.ATELIER || '/tmp', 'fiches-pays.tmp.mjs');
req('esbuild').buildSync({stdin: {contents: `export {PAYS_GEO} from './src/formats/pays'; export {NOMS_PAYS} from './src/formats/pays-noms'; export * from 'd3-geo'; export {feature} from 'topojson-client';`, resolveDir: M, loader: 'ts'}, bundle: true, format: 'esm', platform: 'node', outfile: tmp, logLevel: 'error'});
const {PAYS_GEO, NOMS_PAYS, feature, geoArea, geoCentroid, geoDistance, geoAzimuthalEqualArea} = await import(pathToFileURL(tmp)); fs.unlinkSync(tmp);
const poly = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates), R = 180 / Math.PI, F = {};
const loin = (x, y, L) => { let d = 1e9, dedans = false; for (const r of L) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, ay] = r[j], [bx, by] = r[i]; if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) dedans = !dedans; const l = (bx - ax) ** 2 + (by - ay) ** 2, t = l ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)) : 0; d = Math.min(d, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay))); } return dedans ? d : -d; };
const DIX = JSON.parse(fs.readFileSync(path.join(M, 'node_modules/world-atlas/countries-10m.json'), 'utf8')), FIN = feature(DIX, DIX.objects.countries).features, FINS = {};
const SANS_CODE = {Kosovo: ['xk', 'Kosovo'], 'N. Cyprus': [null, 'Chypre du Nord'], 'Indian Ocean Ter.': [null, 'Territoires australiens de l’océan Indien'], 'Siachen Glacier': [null, 'Glacier de Siachen'], Somaliland: [null, 'Somaliland'], Tuvalu: ['tv', 'Tuvalu'], Gibraltar: ['gi', 'Gibraltar'], Antarctica: [null, 'Antarctique', '#f3f7fa']};
/** les terres principales d'un pays, leur cadre, l'échelle qui les montre en grand */
const regarder = (g) => {
	const L = poly(g).map((c) => ({c, a: geoArea({type: 'Polygon', coordinates: c}), m: geoCentroid({type: 'Polygon', coordinates: c})})).map((x) => (x.a > 2 * Math.PI ? {...x, a: 4 * Math.PI - x.a} : x)).sort((x, y) => y.a - x.a), G = L[0], taille = Math.sqrt(G.a);
	const pris = L.filter((x) => x === G || (x.a > G.a * 0.014 && geoDistance(x.m, G.m) < Math.max(Math.min(0.05, taille * 9), taille * (x.a > G.a * 0.25 ? 3.2 : 1.35))));
	const c0 = geoCentroid({type: 'MultiPolygon', coordinates: pris.map((x) => x.c)}), pr = geoAzimuthalEqualArea().scale(1).translate([0, 0]).rotate([-c0[0], -c0[1]]).precision(0);
	const A = pris.map((x) => x.c.map((r) => r.map((q) => pr(q)))), cadre = (T) => [Math.min(...T.map((q) => q[0])), Math.max(...T.map((q) => q[0])), Math.min(...T.map((q) => q[1])), Math.max(...T.map((q) => q[1]))], [x0, x1, y0, y1] = cadre(A.flat(2)), g0 = cadre(A[0].flat());
	return {L, pris, c0, pr, A, x0, x1, y0, y1, e: Math.max(860, Math.min(60000, Math.min(690 / (x1 - x0), 610 / (y1 - y0)))), T1: Math.max(g0[1] - g0[0], g0[3] - g0[2])};
};
/** une côte allégée : plus aucun point à moins de `tol` degrés du trait */
const alleger = (r, tol) => { const k = Math.cos((r[0][1] * Math.PI) / 180), garde = new Uint8Array(r.length), P = r.map(([x, y]) => [x * k, y]), va = (a, b) => { let m = 0, d = tol; const [ax, ay] = P[a], bx = P[b][0] - ax, by = P[b][1] - ay, l = bx * bx + by * by; for (let i = a + 1; i < b; i++) { const x = P[i][0] - ax, y = P[i][1] - ay, t = l ? Math.max(0, Math.min(1, (x * bx + y * by) / l)) : 0, q = Math.hypot(x - t * bx, y - t * by); if (q > d) { d = q; m = i; } } if (m) { garde[m] = 1; va(a, m); va(m, b); } }; const m = Math.floor(r.length / 2); garde[0] = garde[m] = garde[r.length - 1] = 1; va(0, m); va(m, r.length - 1); return r.filter((_, i) => garde[i]); };
// les pays trop petits pour la carte au 1:50 000 000 (Tuvalu, Gibraltar…) viennent de la carte fine
const CONNUS = new Set(PAYS_GEO.map((p) => p.properties?.name)), OUBLIES = FIN.filter((x) => SANS_CODE[x.properties?.name]?.[0] && !CONNUS.has(x.properties.name));
for (const p of [...PAYS_GEO, ...OUBLIES]) {
	const nom = p.properties?.name, n = SANS_CODE[nom] || NOMS_PAYS[String(p.id)]; if (!nom || nom === 'Ashmore and Cartier Is.') continue;   // des récifs sans habitants, rangés sous le même code que l'Australie
	let q = regarder(p.geometry);
	if (q.e > 9000) {
		const f = FIN.find((x) => p.id !== undefined && x.id === p.id) || FIN.find((x) => x.properties?.name === nom);
		if (f) { q = regarder(f.geometry); const tol = (0.8 / q.e) * R, v = q.e > 20000 ? 4 : 3, g = q.L.filter((x) => q.pris.includes(x) || Math.sqrt(x.a) * q.e > 5).map((x) => x.c.map((r) => alleger(r, tol).map(([x, y]) => [+x.toFixed(v), +y.toFixed(v)])).filter((r) => r.length > 3)).filter((c) => c.length); FINS[nom] = g; } else console.log('sans côtes fines :', nom);
	}
	const {pris, c0, pr, A, x0, x1, y0, y1, e, T1} = q, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
	let mieux = [-1e9, 0, 0]; const T = Math.max(x1 - x0, y1 - y0); for (let i = 0; i <= 60; i++) for (let j = 0; j <= 60; j++) { const x = x0 + ((x1 - x0) * i) / 60, y = y0 + ((y1 - y0) * j) / 60, d = loin(x, y, A[0]); if (d <= 0) continue; const s = Math.min(d, T * 0.09) - 0.16 * Math.hypot(x - mx, (y - my) * 1.2); if (s > mieux[0]) mieux = [s, x, y]; }
	const a = mieux[0] > -1e8 ? pr.invert([mieux[1], mieux[2]]) : c0, c = pr.invert([mx, my]), lons = pris.flatMap((x) => x.c.flat()).map((q) => { let l = q[0]; while (l - c0[0] > 180) l -= 360; while (l - c0[0] < -180) l += 360; return l; }), lats = pris.flatMap((x) => x.c.flat()).map((q) => q[1]), k = e > 9000 ? 4 : 2, z = (v) => +v.toFixed(k);
	F[nom] = {iso: n?.[0] ? n[0].toLowerCase() : null, nom: n ? n[1] : nom, c: c.map(z), a: a.map(z), e: Math.round(e), b: [z(Math.min(...lons)), z(Math.min(...lats)), z(Math.max(...lons)), z(Math.max(...lats))], ...(T1 * e < 110 ? {p: 1} : {}), ...(n?.[2] ? {t: n[2]} : {})};
}
fs.writeFileSync(path.join(M, 'src/formats/pays-fins.json'), '{\n' + Object.entries(FINS).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n');
fs.writeFileSync(path.join(M, 'src/formats/pays-fiches.json'), '{\n' + Object.entries(F).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n');
let t = 0; const src = process.argv[2], dst = path.join(M, 'public/cartes/drapeaux'); if (src) { fs.mkdirSync(dst, {recursive: true}); for (const f of Object.values(F)) if (f.iso && fs.existsSync(path.join(src, f.iso + '.svg'))) { const b = await sharp(path.join(src, f.iso + '.svg'), {density: 96}).resize(480, 360, {fit: 'fill'}).webp({quality: 82, effort: 6}).toBuffer(); t += b.length; fs.writeFileSync(path.join(dst, f.iso + '.webp'), b); } }
console.log(Object.keys(F).length, 'pays,', Object.values(F).filter((x) => !x.iso).length, 'sans drapeau,', Math.round(t / 1024), 'Ko de drapeaux');
