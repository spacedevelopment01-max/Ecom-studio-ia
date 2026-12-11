// Les temps des plans d'une vidéo, quelle que soit leur écriture dans plans.tsx (nombres, constantes, calculs, listes) :
// le fichier est assemblé comme pour le montage, puis lu, sans rien dessiner. Gratuit, une seconde ou deux.
// node outils/plans_temps.mjs <dossier de la vidéo>  →  [[début, fin], …] (JSON), ou rien en cas d'échec
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createRequire} from 'node:module';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const MOTEUR = path.join(ICI, '..', 'moteur');
const require = createRequire(path.join(MOTEUR, 'package.json'));
const dossier = process.argv[2];
try {
	const esbuild = require('esbuild');
	const source = fs.readFileSync(path.join(dossier, 'plans.tsx'), 'utf8');
	// assemblé depuis la place qu'il aura au montage (moteur/src/courante) ; ce qui n'existe pas devient un module vide
	const COUR = path.join(MOTEUR, 'src', 'courante'), STYLE = path.resolve(dossier, '..', '..', 'style');
	const vide = {name: 'vide', setup(b) {
		b.onResolve({filter: /^\./}, (a) => {
			// 3.18 : les dessins de la chaîne (« ./style/… ») sont pris dans son dossier, comme au montage, et leurs propres imports
			// (« ../dessins »…) se lisent depuis la place qu'ils auront au montage (moteur/src/courante/style) ; un module vide n'a pas
			// leurs noms (« No matching export »), et sans les temps des plans, un son pouvait déborder sur l'image suivante
			const dir = a.resolveDir.startsWith(STYLE) ? path.join(COUR, 'style', path.relative(STYLE, a.resolveDir)) : a.resolveDir;
			const p = path.resolve(dir, a.path);
			if (p.startsWith(path.join(COUR, 'style') + path.sep)) {
				const s = path.join(STYLE, path.relative(path.join(COUR, 'style'), p));
				const e = ['.tsx', '.ts', ''].find((x) => fs.existsSync(s + x) && fs.statSync(s + x).isFile());
				if (e !== undefined) return {path: s + e};
			}
			const ok = ['', '.tsx', '.ts', '.js', '.json', '/index.ts', '/index.tsx'].some((e) => fs.existsSync(p + e) && fs.statSync(p + e).isFile());
			if (ok && dir !== a.resolveDir) return {path: ['', '.tsx', '.ts', '.js', '.json', '/index.ts', '/index.tsx'].map((e) => p + e).find((f) => fs.existsSync(f) && fs.statSync(f).isFile())};
			return ok ? undefined : {path: a.path, namespace: 'vide'};
		});
		b.onLoad({filter: /.*/, namespace: 'vide'}, () => ({contents: 'export default {}; export const Mascotte = () => null;', loader: 'js'}));
	}};
	const r = await esbuild.build({
		stdin: {contents: source, resolveDir: path.join(MOTEUR, 'src', 'courante'), loader: 'tsx', sourcefile: 'plans.tsx'},
		bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'silent', jsx: 'automatic',
		plugins: [vide], loader: {'.png': 'empty', '.jpg': 'empty', '.woff2': 'empty', '.ttf': 'empty', '.css': 'empty', '.wav': 'empty', '.mp3': 'empty'},
		nodePaths: [path.join(MOTEUR, 'node_modules')],
	});
	const f = path.join(os.tmpdir(), `clap-plans-${process.pid}.mjs`);
	fs.writeFileSync(f, r.outputFiles[0].text);
	try {
		console.log = console.warn = console.info = () => {};   // seule la liste des temps sort
		const m = await import(pathToFileURL(f).href);
		const P = (m.PLANS || []).map((p) => [Number(p[0]), Number(p[1])]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
		process.stdout.write(JSON.stringify(P));
	} finally { fs.rmSync(f, {force: true}); }
} catch (e) {
	process.stderr.write(String(e && e.message || e).slice(0, 300) + '\n');
}
