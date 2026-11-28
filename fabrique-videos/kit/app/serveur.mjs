// La page de commande, sur http://localhost:4317 . Aucun module à installer : Node suffit.
// Chaque compte (chaîne) a son dossier donnees/comptes/<id>/ ; Claude lit les demandes et y écrit ses résultats.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, '..');
const D = path.join(RACINE, 'donnees');
const PORT = Number(process.env.PORT || 4317);
const VIDE = {chaine: {}, mise_en_route: {etape: 1}, idees: [], videos: {}, ordre_videos: [], demandes: []};
const PY = process.platform === 'win32' ? 'python' : 'python3';
const comptesPy = (...a) => execFileSync(PY, [path.join(RACINE, 'outils', 'comptes.py'), ...a], {encoding: 'utf8'}).trim().split('\n').pop();
try { comptesPy('preparer'); } catch (e) { console.error('Rangement des comptes impossible :', String(e)); }

const json = (p, defaut) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return defaut; } };
const ecrireJson = (p, o) => { fs.mkdirSync(path.dirname(p), {recursive: true}); fs.writeFileSync(p + '.tmp', JSON.stringify(o, null, 1)); fs.renameSync(p + '.tmp', p); };
const liste = () => json(path.join(D, 'comptes.json'), {actif: null, comptes: []});
const dossier = (c) => path.join(D, 'comptes', c);
const compteDe = (c) => { const l = liste(); return l.comptes.some((x) => x.id === c) ? c : l.actif; };
const lire = (c) => json(path.join(dossier(c), 'etat.json'), structuredClone(VIDE));
const ecrire = (c, e) => ecrireJson(path.join(dossier(c), 'etat.json'), e);
const gouts = (p) => { try { return fs.readFileSync(p, 'utf8').split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2)); } catch { return []; } };
const nomDe = (c, e) => { const ch = e.chaine || {}; return ch.noms?.[ch.nom_choisi]?.nom || ch.nom || c.nom; };
const corps = (req) => new Promise((ok, ko) => { let b = ''; req.on('data', (x) => (b += x)); req.on('end', () => { try { ok(JSON.parse(b || '{}')); } catch (e) { ko(e); } }); });

const TYPES = {'.html': 'text/html; charset=utf-8', '.mp4': 'video/mp4', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2'};
const envoyer = (res, code, contenu, type = 'application/json') => { res.writeHead(code, {'Content-Type': type, 'Cache-Control': 'no-store'}); res.end(contenu); };
const routes = {
	async '/api/etat'(req, res, u) {
		const c = compteDe(u.searchParams.get('compte')), e = lire(c), l = liste();
		e.compte = c;
		e.comptes = l.comptes.map((x) => { const ex = x.id === c ? e : lire(x.id); return {id: x.id, nom: nomDe(x, ex), videos: (ex.ordre_videos || []).length, en_cours: (ex.demandes || []).filter((d) => d.statut === 'en_attente' || d.statut === 'en_cours').length}; });
		e.depenses = json(path.join(dossier(c), 'depenses.json'), []);
		e.depenses_tous = l.comptes.reduce((t, x) => t + json(path.join(dossier(x.id), 'depenses.json'), []).reduce((a, d) => a + (d.euros_estimes || 0), 0), 0);
		e.gouts = gouts(path.join(dossier(c), 'gouts.md'));
		e.gouts_tous = gouts(path.join(D, 'gouts.md'));
		e.credits = json(path.join(D, 'credits.json'), e.credits);
		e.prix_1000 = json(path.join(dossier(c), 'reglages.json'), json(path.join(D, 'reglages.json'), {})).prix_pour_1000_caracteres;
		try { e.version = fs.readFileSync(path.join(RACINE, 'VERSION'), 'utf8').trim(); } catch {}
		envoyer(res, 200, JSON.stringify(e));
	},
	async '/api/demande'(req, res) {
		const d = await corps(req); const c = compteDe(d.compte); const e = lire(c);
		const dem = {...d, id: 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), statut: 'en_attente', quand: new Date().toISOString(), compte: c};
		e.demandes.push(dem); ecrire(c, e); envoyer(res, 200, JSON.stringify(dem));
	},
	async '/api/annuler'(req, res) {
		const {id, compte} = await corps(req); const c = compteDe(compte); const e = lire(c);
		for (const d of e.demandes) if (d.id === id && d.statut === 'en_attente') d.statut = 'annulee';
		ecrire(c, e); envoyer(res, 200, '{}');
	},
	async '/api/compte'(req, res) {
		const {action, id, nom} = await corps(req);
		if (action === 'creer') { const n = String(nom || '').trim().slice(0, 60); if (!n) return envoyer(res, 400, JSON.stringify({erreur: 'Donne un nom au compte.'})); return envoyer(res, 200, JSON.stringify({id: comptesPy('creer', n)})); }
		if (action === 'choisir') { const l = liste(); if (!l.comptes.some((x) => x.id === id)) return envoyer(res, 404, '{}'); l.actif = id; ecrireJson(path.join(D, 'comptes.json'), l); return envoyer(res, 200, JSON.stringify({id})); }
		envoyer(res, 400, '{}');
	},
};
http.createServer(async (req, res) => {
	const u = new URL(req.url, 'http://x');
	try {
		if (u.pathname === '/' || u.pathname === '/index.html') return envoyer(res, 200, fs.readFileSync(path.join(ICI, 'page.html')), TYPES['.html']);
		if (routes[u.pathname] && (u.pathname === '/api/etat' || req.method === 'POST')) return await routes[u.pathname](req, res, u);
		if (u.pathname.startsWith('/fichiers/')) {
			// /fichiers/<compte>/<chemin dans le dossier du compte>
			const [c, ...reste] = u.pathname.slice(10).split('/').map(decodeURIComponent);
			const base = path.join(D, 'comptes', String(c).replace(/[^a-z0-9-]/g, ''));
			const p = path.normalize(path.join(base, ...reste));
			if (!p.startsWith(base + path.sep) || !fs.existsSync(p) || !fs.statSync(p).isFile()) return envoyer(res, 404, 'introuvable', 'text/plain');
			const st = fs.statSync(p); const type = TYPES[path.extname(p)] || 'application/octet-stream';
			const r = req.headers.range;
			if (r) { const [a, z] = r.replace('bytes=', '').split('-'); const s = Number(a), f = z ? Number(z) : st.size - 1;
				res.writeHead(206, {'Content-Range': `bytes ${s}-${f}/${st.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': f - s + 1, 'Content-Type': type});
				return fs.createReadStream(p, {start: s, end: f}).pipe(res); }
			res.writeHead(200, {'Content-Length': st.size, 'Content-Type': type, 'Accept-Ranges': 'bytes'}); return fs.createReadStream(p).pipe(res);
		}
		envoyer(res, 404, 'introuvable', 'text/plain');
	} catch (err) { envoyer(res, 400, JSON.stringify({erreur: String(err)})); }
}).listen(PORT, '127.0.0.1', () => console.log(`Bobine est ouvert : http://localhost:${PORT}`));
