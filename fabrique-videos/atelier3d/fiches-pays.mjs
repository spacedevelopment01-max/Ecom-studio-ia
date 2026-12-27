// Les fiches des pays (moteur/src/formats/pays-fiches.json) et leurs drapeaux (moteur/public/cartes/drapeaux/<code>.webp), faits une fois.
// Une fiche : iso (le code du drapeau), nom (en français), c (où la caméra vise), a (où se plantent les choses : bien au milieu des terres),
// e (l'échelle, en points par rayon de la Terre, qui montre le pays en grand), b (ouest, sud, est, nord de ses terres principales).
// Drapeaux : flag-icons (MIT). Usage : node fiches-pays.mjs [<dossier flags/4x3 du paquet flag-icons>]
import {createRequire} from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath, pathToFileURL} from 'node:url';
const ICI = path.dirname(fileURLToPath(import.meta.url)), M = path.join(ICI, '../kit/moteur'), req = createRequire(path.join(M, 'package.json')), sharp = createRequire(path.join(ICI, '../../package.json'))('sharp');
const tmp = path.join(process.env.ATELIER || '/tmp', 'fiches-pays.tmp.mjs');
req('esbuild').buildSync({stdin: {contents: `export {PAYS_GEO} from './src/formats/pays'; export {NOMS_PAYS} from './src/formats/pays-noms'; export * from 'd3-geo';`, resolveDir: M, loader: 'ts'}, bundle: true, format: 'esm', platform: 'node', outfile: tmp, logLevel: 'error'});
const {PAYS_GEO, NOMS_PAYS, geoArea, geoCentroid, geoDistance, geoAzimuthalEqualArea} = await import(pathToFileURL(tmp)); fs.unlinkSync(tmp);
const poly = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates), R = 180 / Math.PI, F = {};
const loin = (x, y, L) => { let d = 1e9, dedans = false; for (const r of L) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, ay] = r[j], [bx, by] = r[i]; if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) dedans = !dedans; const l = (bx - ax) ** 2 + (by - ay) ** 2, t = l ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)) : 0; d = Math.min(d, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay))); } return dedans ? d : -d; };
for (const p of PAYS_GEO) {
	const nom = p.properties?.name, n = NOMS_PAYS[String(p.id)]; if (!nom) continue;
	const L = poly(p.geometry).map((c) => ({c, a: geoArea({type: 'Polygon', coordinates: c}), m: geoCentroid({type: 'Polygon', coordinates: c})})).sort((x, y) => y.a - x.a), G = L[0], taille = Math.sqrt(G.a);
	const pris = L.filter((x) => x === G || (x.a > G.a * 0.014 && geoDistance(x.m, G.m) < Math.max(0.05, taille * (x.a > G.a * 0.25 ? 3.2 : 1.35))));
	const c0 = geoCentroid({type: 'MultiPolygon', coordinates: pris.map((x) => x.c)}), pr = geoAzimuthalEqualArea().scale(1).translate([0, 0]).rotate([-c0[0], -c0[1]]).precision(0);
	const A = pris.map((x) => x.c.map((r) => r.map((q) => pr(q)))), tous = A.flat(2), X = tous.map((q) => q[0]), Y = tous.map((q) => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
	const e = Math.max(860, Math.min(17000, Math.min(690 / (x1 - x0), 610 / (y1 - y0)))), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
	let mieux = [-1e9, 0, 0]; const T = Math.max(x1 - x0, y1 - y0); for (let i = 0; i <= 60; i++) for (let j = 0; j <= 60; j++) { const x = x0 + ((x1 - x0) * i) / 60, y = y0 + ((y1 - y0) * j) / 60, d = loin(x, y, A[0]); if (d <= 0) continue; const s = Math.min(d, T * 0.09) - 0.16 * Math.hypot(x - mx, (y - my) * 1.2); if (s > mieux[0]) mieux = [s, x, y]; }
	const a = mieux[0] > -1e8 ? pr.invert([mieux[1], mieux[2]]) : c0, c = pr.invert([mx, my]), lons = pris.flatMap((x) => x.c.flat()).map((q) => { let l = q[0]; while (l - c0[0] > 180) l -= 360; while (l - c0[0] < -180) l += 360; return l; }), lats = pris.flatMap((x) => x.c.flat()).map((q) => q[1]), z = (v, k = 2) => +v.toFixed(k);
	F[nom] = {iso: n ? n[0].toLowerCase() : null, nom: n ? n[1] : nom, c: c.map((v) => z(v)), a: a.map((v) => z(v)), e: Math.round(e), b: [z(Math.min(...lons)), z(Math.min(...lats)), z(Math.max(...lons)), z(Math.max(...lats))]};
}
fs.writeFileSync(path.join(M, 'src/formats/pays-fiches.json'), '{\n' + Object.entries(F).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n');
let t = 0; const src = process.argv[2], dst = path.join(M, 'public/cartes/drapeaux'); if (src) { fs.mkdirSync(dst, {recursive: true}); for (const f of Object.values(F)) if (f.iso && fs.existsSync(path.join(src, f.iso + '.svg'))) { const b = await sharp(path.join(src, f.iso + '.svg'), {density: 96}).resize(480, 360, {fit: 'fill'}).webp({quality: 82, effort: 6}).toBuffer(); t += b.length; fs.writeFileSync(path.join(dst, f.iso + '.webp'), b); } }
console.log(Object.keys(F).length, 'pays,', Object.values(F).filter((x) => !x.iso).length, 'sans drapeau,', Math.round(t / 1024), 'Ko de drapeaux');
