// La page de commande, sur http://localhost:4317 . Aucun module à installer : Node suffit.
// Elle lit et écrit donnees/etat.json ; Claude lit les demandes et y écrit ses résultats.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, '..');
const ETAT = path.join(RACINE, 'donnees', 'etat.json');
const PORT = Number(process.env.PORT || 4317);
const VIDE = {chaine: {}, mise_en_route: {etape: 1}, idees: [], videos: {}, ordre_videos: [], demandes: []};
const lire = () => { try { return JSON.parse(fs.readFileSync(ETAT, 'utf8')); } catch { return structuredClone(VIDE); } };
const ecrire = (e) => { fs.mkdirSync(path.dirname(ETAT), {recursive: true}); fs.writeFileSync(ETAT + '.tmp', JSON.stringify(e, null, 1)); fs.renameSync(ETAT + '.tmp', ETAT); };
const TYPES = {'.html': 'text/html; charset=utf-8', '.mp4': 'video/mp4', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2'};
const envoyer = (res, code, corps, type = 'application/json') => { res.writeHead(code, {'Content-Type': type, 'Cache-Control': 'no-store'}); res.end(corps); };
http.createServer((req, res) => {
	const u = new URL(req.url, 'http://x');
	if (u.pathname === '/' || u.pathname === '/index.html') return envoyer(res, 200, fs.readFileSync(path.join(ICI, 'page.html')), TYPES['.html']);
	if (u.pathname === '/api/etat') {
		const e = lire();
		try { e.depenses = JSON.parse(fs.readFileSync(path.join(RACINE, 'donnees', 'depenses.json'), 'utf8')); } catch { e.depenses = []; }
		try { e.gouts = fs.readFileSync(path.join(RACINE, 'donnees', 'gouts.md'), 'utf8').split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2)); } catch { e.gouts = []; }
		try { e.prix_1000 = JSON.parse(fs.readFileSync(path.join(RACINE, 'donnees', 'reglages.json'), 'utf8')).prix_pour_1000_caracteres; } catch {}
		try { e.version = fs.readFileSync(path.join(RACINE, 'VERSION'), 'utf8').trim(); } catch {}
		return envoyer(res, 200, JSON.stringify(e));
	}
	if (u.pathname === '/api/demande' && req.method === 'POST') {
		let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => {
			try {
				const d = JSON.parse(b); const e = lire();
				const dem = {id: 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), statut: 'en_attente', quand: new Date().toISOString(), ...d};
				e.demandes.push(dem); ecrire(e); envoyer(res, 200, JSON.stringify(dem));
			} catch (err) { envoyer(res, 400, JSON.stringify({erreur: String(err)})); }
		});
		return;
	}
	if (u.pathname === '/api/annuler' && req.method === 'POST') {
		let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => {
			try { const {id} = JSON.parse(b); const e = lire(); for (const d of e.demandes) if (d.id === id && d.statut === 'en_attente') d.statut = 'annulee'; ecrire(e); envoyer(res, 200, '{}'); }
			catch (err) { envoyer(res, 400, JSON.stringify({erreur: String(err)})); }
		});
		return;
	}
	if (u.pathname.startsWith('/fichiers/')) {
		const p = path.normalize(path.join(RACINE, 'donnees', decodeURIComponent(u.pathname.slice(10))));
		if (!p.startsWith(path.join(RACINE, 'donnees')) || !fs.existsSync(p)) return envoyer(res, 404, 'introuvable', 'text/plain');
		const st = fs.statSync(p); const type = TYPES[path.extname(p)] || 'application/octet-stream';
		const r = req.headers.range;
		if (r) { const [a, z] = r.replace('bytes=', '').split('-'); const s = Number(a), e = z ? Number(z) : st.size - 1;
			res.writeHead(206, {'Content-Range': `bytes ${s}-${e}/${st.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': e - s + 1, 'Content-Type': type});
			return fs.createReadStream(p, {start: s, end: e}).pipe(res); }
		res.writeHead(200, {'Content-Length': st.size, 'Content-Type': type, 'Accept-Ranges': 'bytes'}); return fs.createReadStream(p).pipe(res);
	}
	envoyer(res, 404, 'introuvable', 'text/plain');
}).listen(PORT, '127.0.0.1', () => console.log(`Bobine est ouvert : http://localhost:${PORT}`));
