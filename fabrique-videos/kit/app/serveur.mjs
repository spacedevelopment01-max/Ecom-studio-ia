// La page de commande, sur http://localhost:4317 . Aucun module à installer : Node suffit.
// Chaque compte (chaîne) a son dossier donnees/comptes/<id>/ ; Claude lit les demandes et y écrit ses résultats.
// « Sur mon téléphone » (si l'utilisateur l'active) : une seconde porte sur le réseau de la maison (port 4318), qui ne
// sert QUE la page téléphone, protégée par un code secret dans l'adresse.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync, spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, '..');
const D = path.join(RACINE, 'donnees');
const PORT = Number(process.env.PORT || 4317), PORT_TEL = PORT + 1;
const VIDE = {chaine: {}, mise_en_route: {etape: 1}, idees: [], videos: {}, ordre_videos: [], demandes: []};
const PY = process.platform === 'win32' ? 'python' : 'python3';
const comptesPy = (...a) => execFileSync(PY, [path.join(RACINE, 'outils', 'comptes.py'), ...a], {encoding: 'utf8'}).trim().split('\n').pop();
const CHEF = process.argv.includes('--chef'), WIN = process.platform === 'win32';
const JOURNAL = path.join(RACINE, 'donnees', 'chef.log');
const journal = (...m) => { try { fs.mkdirSync(path.dirname(JOURNAL), {recursive: true}); fs.appendFileSync(JOURNAL, `[${new Date().toISOString()}] ${m.join(' ')}\n`); } catch {} };
try { comptesPy('preparer'); } catch (e) { journal('Rangement des comptes impossible :', String(e)); }

// Lit un fichier texte en UTF-8 ; s'il vient d'une ancienne version sous Windows (autre format), le lit quand même.
const lireTexte = (p) => { const b = fs.readFileSync(p); try { return new TextDecoder('utf-8', {fatal: true}).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); } };
const json = (p, defaut) => { try { return JSON.parse(lireTexte(p)); } catch { return defaut; } };
const ecrireJson = (p, o) => { fs.mkdirSync(path.dirname(p), {recursive: true}); fs.writeFileSync(p + '.tmp', JSON.stringify(o, null, 1)); fs.renameSync(p + '.tmp', p); };
const liste = () => json(path.join(D, 'comptes.json'), {actif: null, comptes: []});
const dossier = (c) => path.join(D, 'comptes', c);
const compteDe = (c) => { const l = liste(); return l.comptes.some((x) => x.id === c) ? c : l.actif; };
const lire = (c) => json(path.join(dossier(c), 'etat.json'), structuredClone(VIDE));
const ecrire = (c, e) => ecrireJson(path.join(dossier(c), 'etat.json'), e);
const modifier = (c, f) => { const e = lire(c); const r = f(e); ecrire(c, e); return r; };
const gouts = (p) => { try { return lireTexte(p).split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2)); } catch { return []; } };
const nomDe = (c, e) => { const ch = e.chaine || {}; return ch.noms?.[ch.nom_choisi]?.nom || ch.nom || c.nom; };
const nouvelId = () => 'd' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex');
const corps = (req, max = 1e6) => new Promise((ok, ko) => { const b = []; let n = 0; req.on('data', (x) => { n += x.length; if (n > max) { ko(new Error('trop gros')); req.destroy(); } else b.push(x); }); req.on('end', () => ok(Buffer.concat(b))); });
const corpsJson = async (req) => JSON.parse((await corps(req)).toString('utf8') || '{}');
const sansDanger = (s) => String(s || '').replace(/[^a-z0-9-]/gi, '');

const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mp4': 'video/mp4', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.woff2': 'font/woff2', '.ics': 'text/calendar; charset=utf-8', '.txt': 'text/plain; charset=utf-8'};
const envoyer = (res, code, contenu, type = 'application/json', plus = {}) => { res.writeHead(code, {'Content-Type': type, 'Cache-Control': 'no-store', ...plus}); res.end(contenu); };
function servirFichier(req, res, base, morceaux) {
	const p = path.normalize(path.join(base, ...morceaux));
	if (!p.startsWith(base + path.sep) || !fs.existsSync(p) || !fs.statSync(p).isFile()) return envoyer(res, 404, 'introuvable', 'text/plain');
	const st = fs.statSync(p); const type = TYPES[path.extname(p).toLowerCase()] || 'application/octet-stream';
	const r = req.headers.range;
	if (r) { const [a, z] = r.replace('bytes=', '').split('-'); const s = Number(a), f = z ? Number(z) : st.size - 1;
		res.writeHead(206, {'Content-Range': `bytes ${s}-${f}/${st.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': f - s + 1, 'Content-Type': type});
		return fs.createReadStream(p, {start: s, end: f}).pipe(res); }
	res.writeHead(200, {'Content-Length': st.size, 'Content-Type': type, 'Accept-Ranges': 'bytes'}); fs.createReadStream(p).pipe(res);
}

// ——— l'agenda : un rappel par vidéo prévue, à importer dans le calendrier du téléphone ———
function agenda(c) {
	const e = lire(c), nom = nomDe(liste().comptes.find((x) => x.id === c) || {nom: c}, e);
	const echap = (s) => String(s).replace(/[\;,]/g, (x) => '\\' + x).replace(/\n/g, '\\n');
	const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Clap//FR', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${echap('Clap · ' + nom)}`];
	const maintenant = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
	if (e.plan_debut) for (const [i, x] of (e.plan || []).entries()) {
		const m = String(x.heure || '').match(/(\d{1,2})\s*[h:]\s*(\d{0,2})/); if (!m) continue;
		const d = new Date(e.plan_debut + 'T12:00:00'); d.setDate(d.getDate() + Number(x.jour || 1) - 1);
		const j = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
		const t = `${m[1].padStart(2, '0')}${(m[2] || '00').padStart(2, '0')}00`;
		L.push('BEGIN:VEVENT', `UID:clap-${c}-${e.plan_debut}-${i}@clap`, `DTSTAMP:${maintenant}`, `DTSTART:${j}T${t}`, 'DURATION:PT15M',
			`SUMMARY:${echap('📲 À publier : ' + x.titre)}`, `DESCRIPTION:${echap(nom + ' · ' + (x.format || '') + '\nLa vidéo et ses textes sont dans Clap, page « Sur mon téléphone ».')}`,
			'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${echap('À publier : ' + x.titre)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
	}
	L.push('END:VCALENDAR'); return L.join('\r\n') + '\r\n';
}
// ——— recevoir une capture d'écran (statistiques) ———
async function recevoirImage(req, u) {
	const c = compteDe(u.searchParams.get('compte')); const video = sansDanger(u.searchParams.get('video'));
	const ext = {'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp'}[String(req.headers['content-type']).split(';')[0]];
	if (!ext) throw new Error('Envoie une capture d’écran en PNG, JPG ou WEBP.');
	const b = await corps(req, 20e6);
	const rel = (video && lire(c).videos?.[video] ? `videos/${video}/statistiques/` : 'statistiques/') + new Date().toISOString().replace(/[:.]/g, '-') + ext;
	fs.mkdirSync(path.dirname(path.join(dossier(c), rel)), {recursive: true}); fs.writeFileSync(path.join(dossier(c), rel), b);
	return {compte: c, video, fichier: rel};
}
const demandeLecture = (r, source) => modifier(r.compte, (e) => { const d = {type: 'lire_resultats', video: r.video || null, fichiers: [r.fichier], id: nouvelId(), statut: 'en_attente', quand: new Date().toISOString(), compte: r.compte, source}; e.demandes.push(d); return d; });

// ——— la page téléphone (port 4318, seulement si activée) ———
const TEL = path.join(D, 'telephone.json');
let serveurTel = null;
const adresseLocale = () => { for (const l of Object.values(os.networkInterfaces())) for (const a of l || []) if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254')) return a.address; return null; };
function etatTel() { const t = json(TEL, {}); const ip = adresseLocale(); return {actif: !!serveurTel, adresse: serveurTel && ip ? `http://${ip}:${PORT_TEL}/t/${t.jeton}/` : null, reseau: !!ip}; }
function demarrerTel() {
	if (serveurTel) return; const t = json(TEL, {}); if (!t.jeton) { t.jeton = crypto.randomBytes(9).toString('base64url'); }
	t.actif = true; ecrireJson(TEL, t);
	serveurTel = http.createServer((req, res) => routeTel(req, res, t.jeton).catch((err) => envoyer(res, 400, JSON.stringify({erreur: String(err.message || err)}))));
	serveurTel.on('error', (e) => { console.error('Page téléphone impossible :', e.message); serveurTel = null; });
	serveurTel.listen(PORT_TEL, '0.0.0.0');
}
function arreterTel(nouveauCode) { if (serveurTel) { serveurTel.close(); serveurTel = null; } const t = json(TEL, {}); t.actif = false; if (nouveauCode) delete t.jeton; ecrireJson(TEL, t); }
async function routeTel(req, res, jeton) {
	const u = new URL(req.url, 'http://x'); const m = u.pathname.match(/^\/t\/([^/]+)(\/.*)?$/);
	if (!m || m[1].length !== jeton.length || !crypto.timingSafeEqual(Buffer.from(m[1]), Buffer.from(jeton))) return envoyer(res, 404, 'introuvable', 'text/plain');
	const reste = m[2] || '/';
	if (reste === '/') return envoyer(res, 200, fs.readFileSync(path.join(ICI, 'telephone.html')), TYPES['.html']);
	if (reste === '/api/etat') {
		const comptes = liste().comptes.map((c) => { const e = lire(c.id);
			const videos = (e.ordre_videos || []).map((i) => e.videos[i]).filter((v) => v && v.video?.fichier && (v.etape || 1) >= 4)
				.map((v) => ({id: v.id, titre: v.titre, etape: v.etape, video: v.video, publication: v.publication || null, publier: v.publier || null, publiee: v.publiee || null, resultats: v.resultats || null, controle: v.controle ? {statut: v.controle.statut, valide: controleOk(c.id, v)} : null}));
			return {id: c.id, nom: nomDe(c, e), plan_debut: e.plan_debut || null, videos, objectif: e.objectif || null}; });
		return envoyer(res, 200, JSON.stringify({comptes}));
	}
	if (reste === '/api/publiee' && req.method === 'POST') { const {compte, video, publiee} = await corpsJson(req); const c = compteDe(compte);
		modifier(c, (e) => { const v = e.videos?.[video]; if (v) v.publiee = publiee === false ? null : new Date().toISOString(); }); return envoyer(res, 200, '{}'); }
	if (reste === '/api/envoyer' && req.method === 'POST') { const r = await recevoirImage(req, u); demandeLecture(r, 'telephone'); return envoyer(res, 200, JSON.stringify(r)); }
	if (reste === '/agenda.ics') { const c = compteDe(u.searchParams.get('compte')); return envoyer(res, 200, agenda(c), TYPES['.ics'], {'Content-Disposition': `attachment; filename="clap-${c}.ics"`}); }
	if (reste.startsWith('/fichiers/')) { const [c, ...r] = reste.slice(10).split('/').map(decodeURIComponent); return servirFichier(req, res, path.join(D, 'comptes', sansDanger(c)), r); }
	envoyer(res, 404, 'introuvable', 'text/plain');
}
if (json(TEL, {}).actif) demarrerTel();

// ——— le chef d'orchestre : Claude travaille en coulisses, une demande à la fois (lancé par « Lancer Clap ») ———
const chef = {actif: CHEF, connecte: null, travail: null, derniere: '', depuis: null};
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
// Claude travaille toujours avec le forfait Claude de l'utilisateur, jamais avec une clé d'API facturée à l'usage :
// on retire ces variables si l'ordinateur en a.
const ENV_CLAUDE = (() => { const e = {...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8'}; delete e.ANTHROPIC_API_KEY; delete e.ANTHROPIC_AUTH_TOKEN; delete e.CLAUDE_CODE_USE_BEDROCK; delete e.CLAUDE_CODE_USE_VERTEX; return e; })();
const lancer = (cmd, args) => spawn(cmd, args, {cwd: RACINE, shell: WIN, windowsHide: true, env: ENV_CLAUDE});
function connecte() {
	return new Promise((ok) => { let o = ''; const p = lancer('claude', ['auth', 'status', '--json']);
		p.stdout.on('data', (b) => (o += b)); p.on('error', () => ok(false)); p.on('close', () => { try { ok(!!JSON.parse(o).loggedIn); } catch { ok(false); } }); });
}
function enAttente() {
	const L = [];
	for (const c of liste().comptes) for (const d of lire(c.id).demandes || []) if (d.statut === 'en_attente') L.push({...d, compte: d.compte || c.id});
	return L.sort((a, b) => String(a.quand).localeCompare(String(b.quand)));
}
const ACTIONS = [[/voix\.py.*--oui/, 'enregistre la voix'], [/voix\.py/, 'calcule le prix de la voix'], [/prepare\.py/, 'prépare la voix'], [/rendu\.py.*--brouillon/, 'fait un brouillon de la vidéo'],
	[/rendu\.py/, 'monte la vidéo'], [/compilation\.py/, 'assemble la vidéo longue'], [/apercu\.py/, 'dessine'], [/etat\.py/, 'met la page à jour']];
function suivre(m, ctx) {
	if (m.type === 'assistant') for (const c of m.message?.content || []) {
		if (c.type !== 'tool_use') continue;
		const cmd = String(c.input?.command || '');
		chef.derniere = c.name === 'WebSearch' ? 'cherche sur Internet' : c.name === 'WebFetch' ? 'lit une page web' : c.name === 'Write' || c.name === 'Edit' ? 'écrit' + (/plans\.tsx/.test(c.input?.file_path || '') ? ' les dessins' : '') : c.name === 'Read' ? 'relit ses notes' : (ACTIONS.find(([r]) => r.test(cmd)) || [, 'travaille'])[1];
	}
	if (m.type === 'result') {
		ctx.resultat = String(m.result || ''); ctx.erreur = !!m.is_error; journal('fin de demande', ctx.id, m.is_error ? 'ERREUR' : 'ok', String(m.result || '').slice(0, 300));
		for (const r of m.permission_denials || []) journal('OUTIL REFUSÉ', ctx.id, r.tool_name, JSON.stringify(r.tool_input || {}).slice(0, 200));
	}
}
const PYN = WIN ? 'python' : 'python3';
// Lance Claude en coulisses avec une consigne ; rend {resultat, erreur, deconnecte} quand il a fini.
function claudeTache(consigne, id) {
	return new Promise((ok) => {
		const ctx = {id};
		// --settings : les autorisations de Clap (ses outils, la recherche web) sont données au lancement ; sans cela, Claude
		// en coulisses ne les lit pas tant que le dossier n'a jamais été ouvert « de confiance », et tout lui est refusé.
		const p = lancer('claude', ['-p', '--settings', '.claude/settings.json', '--permission-mode', 'acceptEdits', '--output-format', 'stream-json', '--verbose']);
		const limite = setTimeout(() => { journal('trop long, arrêt', id); p.kill(); }, 75 * 60000);
		let tampon = '';
		p.stdout.on('data', (b) => { tampon += b; let i; while ((i = tampon.indexOf('\n')) >= 0) { const l = tampon.slice(0, i); tampon = tampon.slice(i + 1); try { suivre(JSON.parse(l), ctx); } catch {} } });
		p.stderr.on('data', (b) => journal('claude :', String(b).trim().slice(0, 500)));
		p.stdin.on('error', () => {}); p.stdin.end(consigne);
		let fini = false;
		const fin = () => {
			if (fini) return; fini = true; clearTimeout(limite);
			ctx.deconnecte = (ctx.erreur && /log ?in|auth|credential|oauth/i.test(ctx.resultat || '')) || ctx.introuvable;
			if (ctx.deconnecte) chef.connecte = false;
			ok(ctx);
		};
		p.on('error', (e) => { journal('claude introuvable :', String(e)); ctx.introuvable = true; fin(); });
		p.on('close', fin);
	});
}
async function traiter(d) {
	chef.travail = {id: d.id, type: d.type, compte: d.compte, video: d.video || null}; chef.depuis = new Date().toISOString(); chef.derniere = 'lit ta demande';
	modifier(d.compte, (e) => { const x = e.demandes.find((y) => y.id === d.id); if (x && x.statut === 'en_attente') x.statut = 'en_cours'; });
	const consigne = `Tu travailles en coulisses pour Clap : l'utilisateur ne voit pas ce que tu écris ici, il ne voit que la page. Traite UNE seule demande, exactement comme le dit CLAUDE.md, puis arrête-toi (pas de boucle avec attendre.py).
1. Relis donnees/gouts.md et donnees/comptes/${d.compte}/gouts.md (s'ils existent) : ils passent avant tout.
2. Fais le travail de la demande ci-dessous, dans le compte « ${d.compte} » : ajoute --compte ${d.compte} à chaque commande outils/etat.py. Utilise « ${PYN} » pour lancer les outils.
3. Termine par : ${PYN} outils/etat.py --compte ${d.compte} faite ${d.id} "un mot court et clair pour l'utilisateur" — ou, si ça n'a pas marché : ${PYN} outils/etat.py --compte ${d.compte} erreur ${d.id} "explication simple et ce qu'il peut faire".
Si tu as besoin de son avis ou d'un accord qu'il n'a pas déjà donné (une dépense en plus), ne dépense rien : pose ta question en une phrase dans le mot de fin ; il te répondra par la page.
La demande : ${JSON.stringify(d)}`;
	const ctx = await claudeTache(consigne, d.id);
	modifier(d.compte, (e) => { const y = e.demandes.find((z) => z.id === d.id); if (!y || !(y.statut === 'en_cours' || y.statut === 'en_attente')) return;
		if (ctx.deconnecte) y.statut = 'en_attente';
		else { y.statut = 'erreur'; y.reponse = y.reponse || 'Claude n’a pas pu finir cette demande. Réessaie ; si ça recommence, ferme la fenêtre Clap et relance « Lancer Clap ».'; } });
	chef.travail = null; chef.derniere = '';
}
// ——— le contrôleur : chaque vidéo finie est relue avant d'être montrée comme prête ou publiée ———
// 1. outils/verifier.py (sans IA, gratuit) : durée, voix complète, pauses, écran noir, image figée, son, textes.
// 2. Un second Claude, qui n'a pas fabriqué la vidéo, la relit : faits, images seconde par seconde, quiz, fautes.
// S'il y a des problèmes, Clap demande lui-même la correction au fabricant (2 tours au plus), puis recontrôle.
const TOURS_MAX = 2;
const fichierVideo = (c, v) => v.video?.fichier && !/brouillon/.test(v.video.fichier) ? path.join(dossier(c), v.video.fichier) : null;
function signature(c, v) {
	const f = fichierVideo(c, v); if (!f) return null;
	let m; try { m = String(Math.round(fs.statSync(f).mtimeMs)); } catch { return null; }
	return {video: m, textes: crypto.createHash('sha1').update(JSON.stringify(v.publication || null)).digest('hex').slice(0, 12)};
}
/** la vidéo peut partir : contrôlée (ou acceptée par l'utilisateur) et pas modifiée depuis */
function controleOk(c, v) {
	const k = v.controle, s = signature(c, v);
	return !!(k && s && (k.statut === 'ok' || k.statut === 'acceptee') && k.sig_video === s.video && k.sig_textes === s.textes);
}
function aControler() {
	for (const cpt of liste().comptes) {
		const e = lire(cpt.id);
		const occupees = new Set((e.demandes || []).filter((d) => d.video && (d.statut === 'en_attente' || d.statut === 'en_cours')).map((d) => d.video));
		for (const v of Object.values(e.videos || {})) {
			if ((v.etape || 1) < 4 || v.publiee || occupees.has(v.id)) continue;
			if (v.publication_auto && v.publication_auto.statut !== 'erreur') continue;
			const s = signature(cpt.id, v); if (!s) continue;
			const k = v.controle;
			if (k && k.statut !== 'a_refaire' && k.sig_video === s.video && k.sig_textes === s.textes) {
				// le fabricant n'a rien changé après la demande de correction (il a échoué ou posé une question)
				if (k.statut === 'correction') modifier(cpt.id, (x) => { const vv = x.videos?.[v.id]; if (vv?.controle?.statut === 'correction') vv.controle.statut = 'bloquee'; });
				continue;
			}
			if (k && k.statut === 'erreur' && k.sig_video === s.video && k.sig_textes === s.textes) continue;
			return {c: cpt.id, v, s, partiel: !!(k && (k.statut === 'ok' || k.statut === 'acceptee') && k.sig_video === s.video)};
		}
	}
	return null;
}
function outil(args, minutes = 15) {
	return new Promise((ok) => { let err = '';
		const p = spawn(PY, args, {cwd: RACINE, windowsHide: true, env: ENV_CLAUDE});
		const t = setTimeout(() => p.kill(), minutes * 60000);
		p.stderr.on('data', (b) => (err += b)); p.stdout.on('data', () => {});
		p.on('error', (e) => { clearTimeout(t); ok({code: -1, err: String(e)}); }); p.on('close', (code) => { clearTimeout(t); ok({code, err}); }); });
}
function consigneRelecture(c, v, partiel) {
	const dv = `donnees/comptes/${c}/videos/${v.id}`;
	const fiche = {id: v.id, titre: v.titre, style: v.style, categorie: v.categorie, duree: v.duree, etape: v.etape, publication: v.publication || null, faits: v.faits || null};
	return `Tu es le CONTRÔLEUR de Clap. Tu n'as pas fabriqué cette vidéo : un autre l'a faite, et elle peut partir seule sur les réseaux. Ton rôle : trouver toute erreur avant qu'un spectateur la voie. Tu ne corriges rien toi-même et tu ne modifies aucun fichier, sauf ton rapport. Tu ne lances aucun outil payant (jamais outils/voix.py).
La vidéo : ${dv}/ (compte « ${c} »). Sa fiche : ${JSON.stringify(fiche)}
${partiel ? `La vidéo elle-même a déjà été contrôlée et validée ; seuls les textes de publication ont changé. Contrôle uniquement la publication (point 6 ci-dessous), en t'aidant de ${dv}/texte.txt.` : `À lire :
- ${dv}/verification.json : le contrôle automatique déjà fait (durée, voix complète, pauses, écran noir, son). Ses problèmes sont déjà comptés : ne les répète pas.
- ${dv}/controle/planche-*.jpg : une image par seconde de la vidéo, le temps écrit en jaune en haut à gauche. Regarde-les TOUTES, une par une.
- ${dv}/texte.txt (ce que dit la voix), ${dv}/phrases.txt (le moment de chaque phrase), ${dv}/plans.tsx, ${dv}/config.json, ${dv}/pauses.json s'il existe.
- donnees/gouts.md et donnees/comptes/${c}/gouts.md s'ils existent : les goûts de l'utilisateur sont des règles. Et dans donnees/comptes/${c}/etat.json : categories et ton_chaine.
Cherche :
1. Les faits : chaque chiffre, date, nom ou affirmation du texte et des images, vérifié par une recherche sur le web (deux sources sérieuses). Un fait faux, ou douteux présenté comme certain = bloquant.
2. L'image : texte coupé ou qui sort de l'écran, texte qui en cache un autre, sous-titres qui cachent l'essentiel, faute d'orthographe dans un texte affiché, écran vide, image qui ne va pas avec ce que dit la voix à ce moment-là (compare le temps des planches avec phrases.txt), personnage ou objet coupé bizarrement, visage d'une personne réelle reconnaissable.
3. Quiz et vrai ou faux : l'ouverture « Tu fais N/N ? » est là, et N est le vrai nombre de questions ; la bonne réponse n'est ni dite ni montrée avant la fin du compte à rebours ; chaque réponse donnée comme juste est juste.
4. Le texte : faute, phrase qu'on ne comprend pas, ton contraire aux goûts, aux catégories ou au ton de la chaîne, contenu interdit par CLAUDE.md (partie « Écrire »).
5. L'accroche et la rétention (règles : recettes/ecriture.md) : dans les 2 premières secondes (planche 1, temps 0 et 1 s), la voix démarre, l'image est déjà l'histoire et un texte à l'écran dit l'enjeu ; quelque chose de nouveau à l'écran toutes les 2 à 4 s ; le mot fort de chaque phrase se voit quand il est dit ; la logique d'écriture du style est suivie. Ce qui se corrige sans nouvelle voix (images, textes à l'écran, rythme du montage) = « a_corriger » ; ce qui demanderait de changer les mots dits = « a_regarder ».`}
6. La publication (si elle existe dans la fiche) : faute, titre qui promet autre chose que la vidéo, titre de plus de 100 caractères, plus de 5 hashtags, hashtags hors sujet.
Écris ton rapport, et seulement lui, dans ${dv}/relecture.json :
{"ok": true ou false, "resume": "une phrase simple pour l'utilisateur", "problemes": [{"gravite": "bloquant" ou "a_corriger" ou "a_regarder", "quoi": "le problème, en français simple", "moment": "12 s" (s'il se voit à un moment précis), "correction": "ce que le fabricant doit faire"}]}
"ok" vaut true seulement s'il n'y a aucun problème « bloquant » ni « a_corriger ». Sois exigeant mais juste : une simple question de goût va en « a_regarder ». Puis arrête-toi.`;
}
async function controler({c, v, s, partiel}) {
	const dv = path.join(dossier(c), 'videos', v.id), tours = v.controle?.tours || 0, echecs = v.controle?.echecs || 0;
	const maj = (o) => modifier(c, (x) => { const vv = x.videos?.[v.id]; if (vv) vv.controle = {...(vv.controle || {}), ...o}; });
	maj({statut: 'en_cours', depuis: new Date().toISOString(), sig_video: s.video, sig_textes: s.textes, tours, problemes: [], resume: ''});
	chef.travail = {id: 'controle', type: 'controle', compte: c, video: v.id}; chef.depuis = new Date().toISOString(); chef.derniere = 'contrôle la vidéo';
	try {
		const r = await outil([path.join(RACINE, 'outils', 'verifier.py'), '--compte', c, '--video', v.id]);
		const ver = r.code === 0 ? json(path.join(dv, 'verification.json'), null) : null;
		if (!ver) { journal('contrôle automatique impossible', c, v.id, r.err.slice(-400)); return maj({statut: 'erreur', resume: 'Le contrôle automatique n’a pas pu se faire. Clique « Recontrôler » ; si ça recommence, relance Clap.'}); }
		try { fs.unlinkSync(path.join(dv, 'relecture.json')); } catch {}
		chef.derniere = 'relit la vidéo (faits, images, textes)';
		const ctx = await claudeTache(consigneRelecture(c, v, partiel), 'controle-' + v.id);
		const rel = json(path.join(dv, 'relecture.json'), null);
		if (!rel || !Array.isArray(rel.problemes)) {
			if (ctx.deconnecte) return maj({statut: 'a_refaire'});
			return maj(echecs + 1 >= 2 ? {statut: 'erreur', echecs: echecs + 1, resume: 'Le relecteur n’a pas pu finir. Clique « Recontrôler ».'} : {statut: 'a_refaire', echecs: echecs + 1});
		}
		const P = [...(partiel ? ver.problemes.filter((p) => /publication|titre|hashtag/.test(p.quoi)) : ver.problemes).map((p) => ({...p, source: 'auto'})),
			...rel.problemes.map((p) => ({gravite: ['bloquant', 'a_corriger', 'a_regarder'].includes(p.gravite) ? p.gravite : 'a_corriger', quoi: String(p.quoi || ''), moment: p.moment || '', correction: p.correction || '', source: 'relecteur'}))];
		const graves = P.filter((p) => p.gravite === 'bloquant' || p.gravite === 'a_corriger');
		const base = {problemes: P, resume: String(rel.resume || ''), planches: ver.planches || [], date: new Date().toISOString(), echecs: 0};
		journal('contrôle', c, v.id, graves.length ? graves.length + ' problème(s)' : 'ok');
		if (!graves.length && rel.ok !== false) return maj({...base, statut: 'ok'});
		if (tours >= TOURS_MAX) return maj({...base, statut: 'bloquee', tours});
		const etape = Math.min(5, v.etape || 4);
		const message = `Le contrôleur a trouvé ${graves.length} problème(s) dans cette vidéo. Corrige-les tous :\n` + graves.map((p, i) => `${i + 1}. ${p.moment ? '[' + p.moment + '] ' : ''}${p.quoi}${p.correction ? ' → ' + p.correction : ''}`).join('\n')
			+ `\nPuis refais le rendu final, relance « ${PYN} outils/verifier.py --compte ${c} --video ${v.id} » jusqu'à ce qu'il ne trouve plus rien de grave, et laisse la vidéo à l'étape ${etape}. Ne refais pas la voix, sauf si c'est le seul moyen : alors ne la paie pas, explique pourquoi dans le mot de fin.`;
		modifier(c, (x) => { x.demandes.push({type: 'changer', video: v.id, etape, message, source: 'controleur', id: nouvelId(), statut: 'en_attente', quand: new Date().toISOString(), compte: c});
			const vv = x.videos?.[v.id]; if (vv) vv.controle = {...(vv.controle || {}), ...base, statut: 'correction', tours: tours + 1}; });
	} finally { chef.travail = null; chef.derniere = ''; }
}
async function boucleChef() {
	let pilote = 0;
	for (;;) {
		try {
			if (Date.now() - pilote > 60000) { pilote = Date.now(); try { execFileSync(PY, [path.join(RACINE, 'outils', 'attendre.py'), '0'], {cwd: RACINE, stdio: 'ignore', timeout: 30000}); } catch {} }
			if (!chef.connecte) { chef.connecte = await connecte(); if (!chef.connecte) { await pause(10000); continue; } }
			const d = enAttente()[0];
			if (d) { await traiter(d); continue; }
			const k = aControler();
			if (k) await controler(k); else await pause(1500);
		} catch (e) { journal('chef :', String(e)); await pause(3000); }
	}
}

// ——— la publication automatique, par Post for Me (un service qui ne fait que publier, avec ses propres autorisations
// déjà accordées par TikTok, YouTube et Meta : 10 $ par mois, comptes illimités, 1 000 publications par mois) ———
const PFM = (process.env.POSTFORME_API || 'https://api.postforme.dev').replace(/\/$/, '');
const RESEAUX_OK = new Set(['tiktok', 'tiktok_business', 'youtube', 'instagram', 'facebook', 'threads', 'x', 'bluesky', 'linkedin']);
const RESEAUX_RELIER = ['tiktok', 'youtube', 'instagram', 'facebook', 'threads'];   // reliables d'un clic depuis Clap
const NOM_RESEAU = {tiktok: 'TikTok', tiktok_business: 'TikTok', youtube: 'YouTube', instagram: 'Instagram', facebook: 'Facebook', threads: 'Threads', x: 'X', bluesky: 'Bluesky', linkedin: 'LinkedIn'};
const FICHIER_CLE_PFM = path.join(D, 'cle-postforme.txt');
const clePFM = () => process.env.POSTFORME_API_KEY || (fs.existsSync(FICHIER_CLE_PFM) ? fs.readFileSync(FICHIER_CLE_PFM, 'utf8').trim() : '');
async function pfm(chemin, {method = 'GET', corps, cle = clePFM(), delai = 30000} = {}) {
	const r = await fetch(PFM + chemin, {method, headers: {Authorization: 'Bearer ' + cle, ...(corps ? {'Content-Type': 'application/json'} : {})}, body: corps ? JSON.stringify(corps) : undefined, signal: AbortSignal.timeout(delai)});
	return {r, j: await r.json().catch(() => ({}))};
}
/** les réponses de Post for Me, dites simplement (ses propres messages sont en anglais) */
function messagePFM(r, j) {
	if (r.status === 401) return 'Post for Me refuse ta clé : colle-la de nouveau (page « Publication auto »).';
	if (r.status === 402) return 'Ton abonnement Post for Me n’est pas actif : regarde sur postforme.dev.';
	if (r.status === 403) return 'Post for Me refuse cette action pour ton compte : regarde sur postforme.dev.';
	if (r.status === 404) return 'Post for Me ne trouve plus un de tes comptes : ouvre la page « Publication auto » et coche de nouveau tes réseaux.';
	if (r.status === 429) return 'Trop de demandes envoyées d’un coup à Post for Me : réessaie dans quelques minutes.';
	const m = j?.message || j?.error?.message || (typeof j?.error === 'string' ? j.error : '');
	return m ? `Post for Me a refusé (son message, en anglais : « ${String(Array.isArray(m) ? m.join(' ; ') : m).slice(0, 200)} »).` : `Post for Me a répondu ${r.status} : réessaie dans un moment.`;
}
const texteErreur = (x) => !x ? '' : typeof x === 'string' ? x : String(x.message || x.error || JSON.stringify(x)).slice(0, 200);
const FUSEAU = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris'; } catch { return 'Europe/Paris'; } })();
/** l'heure prévue de la vidéo, en date locale « AAAA-MM-JJTHH:MM:00 », ou null */
function heurePrevue(e, v) {
	const p = v.publier; if (!p) return null;
	const m = String(p.heure || '').match(/(\d{1,2})\s*[h:]\s*(\d{0,2})/); if (!m) return null;
	let d; if (p.jour && e.plan_debut) { d = new Date(e.plan_debut + 'T12:00:00'); d.setDate(d.getDate() + Number(p.jour) - 1); } else d = new Date();
	const j = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
	return `${j}T${m[1].padStart(2, '0')}:${(m[2] || '00').padStart(2, '0')}:00`;
}
async function publierVideo(c, id, {maintenant = false, manuel = false} = {}) {
	const cle = clePFM(); if (!cle) throw new Error('Colle d’abord ta clé Post for Me (page « Publication auto »).');
	const e = lire(c), v = e.videos?.[id], pa = e.publication_auto || {};
	if (!v) throw new Error('Vidéo introuvable.');
	const comptesP = pa.service === 'postforme' ? (pa.comptes || []).filter((a) => RESEAUX_OK.has(a.platform)) : [];
	if (!comptesP.length) throw new Error('Choisis d’abord tes réseaux (page « Publication auto »).');
	if (!v.video?.fichier || /brouillon/.test(v.video.fichier)) throw new Error('La vidéo n’est pas encore finie.');
	if (!v.publication) throw new Error('Les textes de publication ne sont pas encore prêts.');
	if (!controleOk(c, v)) throw new Error('Cette vidéo n’est pas encore passée par le contrôleur (ou elle a changé depuis). Clap la publiera dès qu’elle sera validée.');
	const f = path.join(dossier(c), v.video.fichier); if (!fs.existsSync(f)) throw new Error('Le fichier de la vidéo est introuvable.');
	const P = v.publication, prevue = maintenant ? null : heurePrevue(e, v);
	const futur = !!(prevue && new Date(prevue).getTime() > Date.now() + 2 * 60000);
	const essai = (v.publication_auto?.essais || 0) + 1, quand = new Date().toISOString(), ref = `clap/${c}/${id}/${essai}`;
	let etat;
	try {
		// Si un envoi précédent a été coupé en route, Post for Me a peut-être déjà la publication : on ne la double pas.
		let {r, j} = await pfm('/v1/social-posts?external_id=' + encodeURIComponent(ref));
		let post = r.ok ? (j.data || [])[0] : null;
		if (!post) {
			// 1. le fichier part chez Post for Me
			({r, j} = await pfm('/v1/media/create-upload-url', {method: 'POST'}));
			if (!r.ok || !j.upload_url || !j.media_url) throw new Error(messagePFM(r, j));
			const put = await fetch(j.upload_url, {method: 'PUT', headers: {'Content-Type': 'video/mp4'}, body: fs.readFileSync(f), signal: AbortSignal.timeout(20 * 60000)});
			if (!put.ok) throw new Error('L’envoi de la vidéo vers Post for Me a échoué : vérifie ta connexion à Internet, puis réessaie.');
			// 2. un texte et des réglages par réseau
			const legende = String(P.tiktok || P.description || P.titre || v.titre || '');
			const titre = String(P.titre || v.titre || '').slice(0, 100);
			const duree = Number(json(path.join(dossier(c), 'videos', id, 'verification.json'), {}).duree) || 0;
			const tiktok = {caption: legende.slice(0, 2200), title: titre, privacy_status: 'public', allow_comment: true, allow_duet: true, allow_stitch: true, is_ai_generated: true};
			const corps = {caption: legende, social_accounts: comptesP.map((a) => a.id), media: [{url: j.media_url}], external_id: ref,
				scheduled_at: futur ? new Date(prevue).toISOString() : null,
				platform_configurations: {
					tiktok, tiktok_business: tiktok,
					youtube: {title: titre, description: String(P.description || legende).slice(0, 5000), privacy_status: 'public', made_for_kids: false, localizations: null},
					instagram: {caption: legende.slice(0, 2200), placement: 'reels', share_to_feed: true},
					facebook: {caption: legende, placement: duree >= 3 && duree <= 90 ? 'reels' : 'timeline'},
					threads: {caption: legende.slice(0, 500)}, x: {caption: legende.slice(0, 270)}, bluesky: {caption: legende.slice(0, 300)},
					linkedin: {caption: String(P.description || legende).slice(0, 3000)}}};
			({r, j} = await pfm('/v1/social-posts', {method: 'POST', corps, delai: 5 * 60000}));
			if (!r.ok) throw new Error(messagePFM(r, j));
			post = j;
		}
		etat = {statut: futur ? 'programmee' : 'envoyee', post_id: post.id || null, prevue: futur ? prevue : null, ref,
			reseaux: comptesP.map((a) => a.platform), comptes: comptesP, resultats: [], quand, essais: essai, manuel, message: ''};
	} catch (err) {
		etat = {statut: 'erreur', message: String(err.name === 'TimeoutError' ? 'Post for Me met trop longtemps à répondre : réessaie dans un moment.' : err.message || err), quand, essais: essai, manuel};
	}
	modifier(c, (x) => { const vv = x.videos?.[id]; if (vv) vv.publication_auto = etat; });
	journal('publication', c, id, etat.statut, etat.message || etat.post_id || '');
	if (etat.statut === 'erreur') throw new Error(etat.message);
	return etat;
}
/** toutes les 30 s : les vidéos validées à envoyer, et l'état de celles déjà confiées à Post for Me */
async function suivrePublications() {
	if (!clePFM()) return;
	for (const cpt of liste().comptes) {
		const e = lire(cpt.id), pa = e.publication_auto || {};
		for (const v of Object.values(e.videos || {})) {
			const p = v.publication_auto;
			if (pa.actif && pa.service === 'postforme' && !p && !v.publiee && (v.etape || 1) >= 5 && v.publication && controleOk(cpt.id, v)) {
				try { await publierVideo(cpt.id, v.id); } catch {}
				continue;
			}
			if (!p || !p.post_id || !p.ref || !(p.statut === 'envoyee' || p.statut === 'programmee')) continue;
			if (p.statut === 'programmee' && p.prevue && new Date(p.prevue).getTime() > Date.now()) continue;
			try {
				const a = await pfm('/v1/social-posts/' + encodeURIComponent(p.post_id), {delai: 15000});
				if (!a.r.ok || a.j.status !== 'processed') continue;
				const b = await pfm('/v1/social-post-results?post_id=' + encodeURIComponent(p.post_id) + '&limit=50', {delai: 15000});
				if (!b.r.ok) continue;
				const parCompte = Object.fromEntries((p.comptes || []).map((x) => [x.id, x.platform]));
				const res = (b.j.data || []).map((x) => ({reseau: parCompte[x.social_account_id] || 'réseau', ok: !!x.success, message: x.success ? '' : texteErreur(x.error), lien: x.platform_data?.url || null}));
				if (!res.length) continue;
				modifier(cpt.id, (x) => { const vv = x.videos?.[v.id]; if (!vv) return;
					const ok = res.some((y) => y.ok);
					vv.publication_auto = {...vv.publication_auto, statut: ok ? 'publiee' : 'erreur', resultats: res, message: ok ? '' : (res.find((y) => !y.ok)?.message || 'La publication a échoué.')};
					if (ok) vv.publiee = vv.publiee || new Date().toISOString(); });
			} catch {}
		}
	}
}
// ——— les statistiques, lues toutes seules chez Post for Me (réseaux reliés avec l'accès aux statistiques) ———
const nb = (...L) => { for (const x of L) if (typeof x === 'number' && isFinite(x)) return x; return null; };
function chiffres(m) {
	if (!m || typeof m !== 'object') return null;
	const pm = m.public_metrics || {}, om = m.organic_metrics || {};
	const r = {vues: nb(m.view_count, m.video_views, m.views, m.media_views, om.impression_count, pm.impression_count),
		likes: nb(m.like_count, m.likes, m.reactions_total, pm.like_count), commentaires: nb(m.comment_count, m.comments, pm.reply_count),
		partages: nb(m.share_count, m.shares, pm.retweet_count), abonnes_gagnes: nb(m.subscribersGained, m.new_followers, m.follows),
		pourcentage_regarde: nb(m.averageViewPercentage), vue_en_entier: nb(m.full_video_watched_rate),
		duree_moyenne_s: nb(m.averageViewDuration, m.average_time_watched, typeof m.ig_reels_avg_watch_time === 'number' ? m.ig_reels_avg_watch_time / 1000 : null, typeof m.video_avg_time_watched === 'number' ? m.video_avg_time_watched / 1000 : null)};
	for (const k of Object.keys(r)) if (r[k] === null) delete r[k];
	return Object.keys(r).length ? r : null;
}
const H = 3600e3;
async function suivreStats() {
	if (!clePFM()) return;
	for (const cpt of liste().comptes) {
		const e = lire(cpt.id);
		for (const v of Object.values(e.videos || {})) {
			const p = v.publication_auto;
			if (!p || p.statut !== 'publiee' || !p.post_id || !(p.comptes || []).length || !v.publiee) continue;
			const age = Date.now() - new Date(v.publiee).getTime();
			if (age > 21 * 24 * H || (v.stats?.maj && Date.now() - new Date(v.stats.maj).getTime() < 6 * H)) continue;
			const par = {}, erreurs = {};
			for (const a of p.comptes) {
				if (!(p.resultats || []).some((x) => x.ok && x.reseau === a.platform)) continue;
				try {
					const {r, j} = await pfm(`/v1/social-account-feeds/${encodeURIComponent(a.id)}?social_post_id=${encodeURIComponent(p.post_id)}&expand=metrics&limit=5`, {delai: 30000});
					if (!r.ok) { erreurs[a.platform] = r.status; continue; }
					const it = (j.data || []).find((x) => x.social_post_id === p.post_id) || (j.data || [])[0];
					const c = chiffres(it?.metrics); if (c) par[a.platform] = c;
				} catch {}
			}
			const total = Object.values(par).reduce((t, c) => t + (c.vues || 0), 0);
			modifier(cpt.id, (x) => { const vv = x.videos?.[v.id]; if (!vv) return;
				vv.stats = {...(vv.stats || {}), maj: new Date().toISOString(), ...(Object.keys(par).length ? {par_reseau: {...(vv.stats?.par_reseau || {}), ...par}, vues_total: total} : {}), erreurs};
				if (Object.keys(erreurs).length) x.stats_auto = {manque: [...new Set([...(x.stats_auto?.manque || []), ...Object.keys(erreurs)])], date: new Date().toISOString()};
				else if (Object.keys(par).length && x.stats_auto) x.stats_auto.manque = (x.stats_auto.manque || []).filter((k) => !par[k]); });
		}
		// Une fois par jour : Claude lit les chiffres des vidéos publiées depuis plus de 48 h et en tire des leçons.
		modifier(cpt.id, (x) => {
			const aLire = Object.values(x.videos || {}).filter((vv) => vv.stats?.par_reseau && !vv.analyse_auto && vv.publiee && Date.now() - new Date(vv.publiee).getTime() > 48 * H).map((vv) => vv.id);
			const dernier = (x.demandes || []).filter((d) => d.type === 'bilan_stats').map((d) => d.quand).sort().pop();
			if (!aLire.length || (x.demandes || []).some((d) => d.type === 'bilan_stats' && (d.statut === 'en_attente' || d.statut === 'en_cours')) || (dernier && Date.now() - new Date(dernier).getTime() < 20 * H)) return;
			x.demandes.push({type: 'bilan_stats', videos: aLire.slice(0, 12), id: nouvelId(), statut: 'en_attente', quand: new Date().toISOString(), compte: cpt.id, source: 'automatique'});
		});
	}
}
let statsEnCours = false;
const lancerStats = () => { if (statsEnCours) return; statsEnCours = true; suivreStats().catch((e) => journal('statistiques :', String(e))).finally(() => (statsEnCours = false)); };
setTimeout(lancerStats, 90e3); setInterval(lancerStats, H);
let suiviEnCours = false;
setInterval(() => { if (suiviEnCours) return; suiviEnCours = true; suivrePublications().catch((e) => journal('publications :', String(e))).finally(() => (suiviEnCours = false)); }, 30000);

// ——— la page de l'ordinateur ———
const routes = {
	async 'GET /api/etat'(req, res, u) {
		const c = compteDe(u.searchParams.get('compte')), e = lire(c), l = liste();
		e.compte = c;
		e.comptes = l.comptes.map((x) => { const ex = x.id === c ? e : lire(x.id); return {id: x.id, nom: nomDe(x, ex), videos: (ex.ordre_videos || []).length, en_cours: (ex.demandes || []).filter((d) => d.statut === 'en_attente' || d.statut === 'en_cours').length}; });
		e.depenses = json(path.join(dossier(c), 'depenses.json'), []);
		e.depenses_tous = l.comptes.reduce((t, x) => t + json(path.join(dossier(x.id), 'depenses.json'), []).reduce((a, d) => a + (d.euros_estimes || 0), 0), 0);
		e.gouts = gouts(path.join(dossier(c), 'gouts.md'));
		e.territoire = json(path.join(dossier(c), 'territoire.json'), null);
		e.gouts_tous = gouts(path.join(D, 'gouts.md'));
		e.credits = json(path.join(D, 'credits.json'), e.credits);
		e.prix_1000 = json(path.join(dossier(c), 'reglages.json'), json(path.join(D, 'reglages.json'), {})).prix_pour_1000_caracteres;
		e.musiques = json(path.join(RACINE, 'moteur', 'public', 'musiques', 'liste.json'), []);
		try { e.musiques_perso = fs.readdirSync(path.join(D, 'musiques')).filter((f) => /\.(mp3|wav|m4a|ogg)$/i.test(f)); } catch { e.musiques_perso = []; }
		const fc = path.join(D, 'cle-elevenlabs.txt');
		e.cle = {enregistree: !!process.env.ELEVENLABS_API_KEY || fs.existsSync(fc), source: fs.existsSync(fc) ? 'page' : process.env.ELEVENLABS_API_KEY ? 'variable' : null};
		e.chef = {actif: chef.actif, connecte: chef.connecte, travail: chef.travail, derniere: chef.derniere, depuis: chef.depuis};
		// une vidéo validée puis modifiée doit être recontrôlée : la page l'affiche « en attente du contrôle »
		for (const v of Object.values(e.videos || {})) if (v.controle) v.controle.valide = controleOk(c, v);
		e.cle_postforme = {enregistree: !!clePFM()};
		e.cle_pixabay = {enregistree: !!process.env.PIXABAY_API_KEY || fs.existsSync(path.join(D, 'cle-pixabay.txt'))};
		e.telephone = etatTel();
		try { e.version = fs.readFileSync(path.join(RACINE, 'VERSION'), 'utf8').trim(); } catch {}
		envoyer(res, 200, JSON.stringify(e));
	},
	async 'POST /api/demande'(req, res) {
		const d = await corpsJson(req); const c = compteDe(d.compte);
		const dem = modifier(c, (e) => { const x = {...d, id: nouvelId(), statut: 'en_attente', quand: new Date().toISOString(), compte: c}; e.demandes.push(x); return x; });
		envoyer(res, 200, JSON.stringify(dem));
	},
	async 'POST /api/annuler'(req, res) {
		const {id, compte} = await corpsJson(req);
		modifier(compteDe(compte), (e) => { for (const d of e.demandes) if (d.id === id && d.statut === 'en_attente') d.statut = 'annulee'; }); envoyer(res, 200, '{}');
	},
	async 'POST /api/compte'(req, res) {
		const {action, id, nom} = await corpsJson(req);
		if (action === 'creer') { const n = String(nom || '').trim().slice(0, 60); if (!n) return envoyer(res, 400, JSON.stringify({erreur: 'Donne un nom au compte.'})); return envoyer(res, 200, JSON.stringify({id: comptesPy('creer', n)})); }
		if (action === 'choisir') { const l = liste(); if (!l.comptes.some((x) => x.id === id)) return envoyer(res, 404, '{}'); l.actif = id; ecrireJson(path.join(D, 'comptes.json'), l); return envoyer(res, 200, JSON.stringify({id})); }
		envoyer(res, 400, '{}');
	},
	// Le pilote automatique : ce clic est l'accord écrit de l'utilisateur pour dépenser jusqu'au plafond, chaque mois, sur ce compte.
	async 'POST /api/pilote'(req, res) {
		const {compte, actif, plafond_mois, heure} = await corpsJson(req); const c = compteDe(compte);
		const p = modifier(c, (e) => {
			const plafond = Math.max(0, Math.min(500, Number(String(plafond_mois).replace(',', '.')) || 0));
			const avant = !!e.pilote?.actif;
			e.pilote = {...(e.pilote || {}), actif: !!actif && plafond > 0, plafond_mois: plafond, heure: String(heure || e.pilote?.heure || '7h00').slice(0, 5)};
			if (e.pilote.actif && !avant) e.pilote.depuis = new Date().toISOString();   // le rattrapage ne remonte jamais avant ce jour
			if (e.pilote.actif) e.pilote.accord = {date: new Date().toISOString(), texte: `J'autorise Claude à fabriquer seul les vidéos de mon plan et à dépenser jusqu'à ${plafond.toFixed(2).replace('.', ',')} € de voix par mois sur ce compte, sans me redemander.`};
			return e.pilote; });
		envoyer(res, 200, JSON.stringify(p));
	},
	// Les heures ajustées par Claude : la case « Laisser Claude ajuster mes heures » et « Revenir aux anciennes heures ».
	async 'POST /api/horaires/auto'(req, res) {
		const {compte, actif} = await corpsJson(req);
		modifier(compteDe(compte), (e) => { e.horaires_auto = {...(e.horaires_auto || {}), actif: !!actif}; }); envoyer(res, 200, '{}');
	},
	async 'POST /api/horaires/revenir'(req, res) {
		const {compte} = await corpsJson(req);
		try { execFileSync(PY, [path.join(RACINE, 'outils', 'horaires.py'), '--compte', compteDe(compte), 'revenir', '--client'], {cwd: RACINE, encoding: 'utf8', env: ENV_CLAUDE}); envoyer(res, 200, '{}'); }
		catch (e) { envoyer(res, 400, JSON.stringify({erreur: String(e.stderr || e.message).trim().split('\n').pop()})); }
	},
	async 'POST /api/objectif'(req, res) {
		const {compte, cible, abonnes} = await corpsJson(req); const c = compteDe(compte);
		const o = modifier(c, (e) => {
			const o = e.objectif || {cible: 1000, abonnes: {}, historique: []};
			if (cible) o.cible = Math.max(1, Number(cible) || 1000);
			if (abonnes) { for (const k of ['youtube', 'tiktok', 'instagram']) if (abonnes[k] !== undefined && abonnes[k] !== '') o.abonnes[k] = Math.max(0, Number(String(abonnes[k]).replace(/\s/g, '')) || 0);
				const jour = new Date().toISOString().slice(0, 10); o.historique = (o.historique || []).filter((h) => h.date !== jour); o.historique.push({date: jour, abonnes: {...o.abonnes}}); }
			e.objectif = o; return o; });
		envoyer(res, 200, JSON.stringify(o));
	},
	async 'POST /api/envoyer'(req, res, u) { const r = await recevoirImage(req, u); if (u.searchParams.get('lire') !== 'non') demandeLecture(r, 'ordinateur'); envoyer(res, 200, JSON.stringify(r)); },
	async 'POST /api/telephone'(req, res) { const {actif, nouveau_code} = await corpsJson(req); if (nouveau_code) { arreterTel(true); demarrerTel(); } else if (actif) demarrerTel(); else arreterTel(false); setTimeout(() => envoyer(res, 200, JSON.stringify(etatTel())), 150); },
	async 'POST /api/publiee'(req, res) { const {compte, video, publiee} = await corpsJson(req); modifier(compteDe(compte), (e) => { const v = e.videos?.[video]; if (v) v.publiee = publiee === false ? null : new Date().toISOString(); }); envoyer(res, 200, '{}'); },
	// La clé ElevenLabs collée dans la page : vérifiée auprès d'ElevenLabs (gratuit), rangée sur cet ordinateur seulement,
	// jamais renvoyée à la page.
	async 'POST /api/cle'(req, res) {
		const {cle, service} = await corpsJson(req); const c = String(cle || '').trim();
		if (service === 'postforme') {
			if (!/^[A-Za-z0-9._-]{16,400}$/.test(c)) return envoyer(res, 400, JSON.stringify({erreur: 'Ça ne ressemble pas à une clé Post for Me : copie-la en entier.'}));
			let ok = null; try { const {r} = await pfm('/v1/social-accounts?limit=1', {cle: c, delai: 10000}); ok = r.ok; if (r.status === 401 || r.status === 403) ok = false; } catch {}
			if (ok === false) return envoyer(res, 400, JSON.stringify({erreur: 'Post for Me refuse cette clé : vérifie que tu l’as copiée en entier.'}));
			fs.writeFileSync(FICHIER_CLE_PFM, c, {mode: 0o600}); return envoyer(res, 200, JSON.stringify({ok: true, verifiee: ok}));
		}
		if (service === 'pixabay') {
			if (!/^[A-Za-z0-9-]{20,80}$/.test(c)) return envoyer(res, 400, JSON.stringify({erreur: 'Ça ne ressemble pas à une clé Pixabay : copie-la en entier.'}));
			let ok = null; try { const r = await fetch('https://pixabay.com/api/?key=' + encodeURIComponent(c) + '&q=test&per_page=3', {headers: {'User-Agent': 'curl/8.5.0'}, signal: AbortSignal.timeout(8000)}); ok = r.ok; } catch {}
			if (ok === false) return envoyer(res, 400, JSON.stringify({erreur: 'Pixabay refuse cette clé : vérifie que tu l’as copiée en entier.'}));
			fs.writeFileSync(path.join(D, 'cle-pixabay.txt'), c, {mode: 0o600}); return envoyer(res, 200, JSON.stringify({ok: true, verifiee: ok}));
		}
		if (!/^[A-Za-z0-9_-]{20,200}$/.test(c)) return envoyer(res, 400, JSON.stringify({erreur: 'Ça ne ressemble pas à une clé ElevenLabs : copie-la en entier, sans espace.'}));
		let verifiee = null;
		try { const r = await fetch('https://api.elevenlabs.io/v1/user/subscription', {headers: {'xi-api-key': c}, signal: AbortSignal.timeout(8000)});
			if (r.status === 401) return envoyer(res, 400, JSON.stringify({erreur: 'ElevenLabs refuse cette clé : vérifie que tu l’as copiée en entier.'}));
			verifiee = r.ok; } catch { verifiee = null; }
		fs.writeFileSync(path.join(D, 'cle-elevenlabs.txt'), c, {mode: 0o600});
		envoyer(res, 200, JSON.stringify({ok: true, verifiee}));
	},
	async 'POST /api/categories'(req, res) {
		const {compte, categories, ton, styles, duree} = await corpsJson(req);
		const ok = ['humour', 'histoire', 'pourquoi', 'etsi', 'science', 'animaux', 'mysteres', 'marques', 'sketchs', 'savais'];
		modifier(compteDe(compte), (e) => {
			if (Array.isArray(categories)) e.categories = categories.filter((c) => ok.includes(c)).slice(0, 10);
			if (['tout_public', 'piquant', 'decale'].includes(ton)) e.ton_chaine = ton;
			if (['tres_courte', 'courte', 'moyenne', 'longue'].includes(duree)) e.duree_videos = duree;
			const okS = ['dessin', 'reel', 'quiz', 'histoire_ecran', 'sms', 'vraifaux', 'top', 'chiffres', 'carte', 'avantapres', 'expression', 'pov'];
			if (Array.isArray(styles)) e.styles = styles.filter((c) => okS.includes(c)).slice(0, 12);
		}); envoyer(res, 200, '{}');
	},
	// Les comptes de réseaux que l'utilisateur a reliés chez Post for Me.
	async 'GET /api/postforme/comptes'(req, res) {
		if (!clePFM()) return envoyer(res, 400, JSON.stringify({erreur: 'Pas de clé Post for Me.'}));
		try { const {r, j} = await pfm('/v1/social-accounts?limit=100', {delai: 15000});
			if (!r.ok) return envoyer(res, 400, JSON.stringify({erreur: messagePFM(r, j)}));
			const comptes = (j.data || []).map((a) => ({id: String(a.id || ''), platform: String(a.platform || ''), nom: String(a.username || a.platform || ''), actif: a.status !== 'disconnected', pris: RESEAUX_OK.has(a.platform)})).filter((a) => a.id);
			envoyer(res, 200, JSON.stringify({comptes, relier: RESEAUX_RELIER}));
		} catch { envoyer(res, 400, JSON.stringify({erreur: 'Post for Me ne répond pas : vérifie ta connexion à Internet.'})); }
	},
	// « Relier mon TikTok » : Post for Me donne une adresse où l'utilisateur autorise la publication sur son compte.
	async 'POST /api/postforme/relier'(req, res) {
		const {platform} = await corpsJson(req);
		if (!RESEAUX_RELIER.includes(platform)) return envoyer(res, 400, JSON.stringify({erreur: 'Ce réseau se relie depuis le site de Post for Me.'}));
		try { const {r, j} = await pfm('/v1/social-accounts/auth-url', {method: 'POST', corps: {platform, permissions: ['posts', 'feeds'], ...(platform === 'instagram' ? {platform_data: {instagram: {connection_type: 'instagram'}}} : {})}, delai: 15000});
			envoyer(res, r.ok && j.url ? 200 : 400, JSON.stringify(r.ok && j.url ? {url: j.url} : {erreur: messagePFM(r, j)}));
		} catch { envoyer(res, 400, JSON.stringify({erreur: 'Post for Me ne répond pas : vérifie ta connexion à Internet.'})); }
	},
	// Ce clic est l'accord écrit de l'utilisateur pour que Clap publie seul ses vidéos finies, à l'heure prévue.
	async 'POST /api/publication-auto'(req, res) {
		const {compte, actif, comptes} = await corpsJson(req); const c = compteDe(compte);
		const r = modifier(c, (e) => {
			const L = (Array.isArray(comptes) ? comptes : []).filter((a) => a && RESEAUX_OK.has(a.platform) && /^[A-Za-z0-9_-]{4,64}$/.test(String(a.id))).map((a) => ({id: String(a.id), platform: a.platform, nom: String(a.nom || '').slice(0, 80)})).slice(0, 20);
			const pa = {...(e.publication_auto || {}), actif: !!actif && L.length > 0, comptes: L, service: 'postforme'}; delete pa.profil; delete pa.reseaux;
			if (pa.actif) pa.accord = {date: new Date().toISOString(), texte: `J'autorise Clap à publier seul, en mon nom, mes vidéos validées par le contrôleur sur ${L.map((a) => (NOM_RESEAU[a.platform] || a.platform) + ' (' + a.nom + ')').join(', ')}, à l'heure prévue, avec leurs textes, sans les revoir une par une.`};
			e.publication_auto = pa; return pa; });
		envoyer(res, 200, JSON.stringify(r));
	},
	// « Publier maintenant » ou « à l'heure prévue », vidéo par vidéo (accord donné par ce clic).
	async 'POST /api/publier'(req, res) {
		const {compte, video, maintenant} = await corpsJson(req); const c = compteDe(compte);
		try { const r = await publierVideo(c, video, {maintenant: !!maintenant, manuel: true}); envoyer(res, 200, JSON.stringify(r)); }
		catch (e) { envoyer(res, 400, JSON.stringify({erreur: String(e.message || e)})); }
	},
	// « Recontrôler » (on repart de zéro) ou « Je la garde quand même » (l'utilisateur accepte la vidéo telle qu'elle est).
	async 'POST /api/controle'(req, res) {
		const {compte, video, action} = await corpsJson(req); const c = compteDe(compte);
		const r = modifier(c, (e) => { const v = e.videos?.[video]; if (!v) return false;
			if (action === 'accepter') { const s = signature(c, v); if (!s) return false; v.controle = {...(v.controle || {}), statut: 'acceptee', sig_video: s.video, sig_textes: s.textes, acceptee: new Date().toISOString()}; }
			else v.controle = {statut: 'a_refaire', tours: 0, echecs: 0};
			return true; });
		envoyer(res, r ? 200 : 400, '{}');
	},
	async 'POST /api/preference'(req, res) {
		const {compte, cle, valeur} = await corpsJson(req); if (!['musique_preferee'].includes(cle)) return envoyer(res, 400, '{}');
		modifier(compteDe(compte), (e) => { if (valeur === null || valeur === undefined) delete e[cle]; else e[cle] = String(valeur).slice(0, 200); }); envoyer(res, 200, '{}');
	},
	async 'GET /api/agenda.ics'(req, res, u) { const c = compteDe(u.searchParams.get('compte')); envoyer(res, 200, agenda(c), TYPES['.ics'], {'Content-Disposition': `attachment; filename="clap-${c}.ics"`}); },
};
http.createServer(async (req, res) => {
	const u = new URL(req.url, 'http://x');
	try {
		if (u.pathname === '/' || u.pathname === '/index.html') return envoyer(res, 200, fs.readFileSync(path.join(ICI, 'page.html')), TYPES['.html']);
		if (u.pathname === '/qrcode.js') return envoyer(res, 200, fs.readFileSync(path.join(ICI, 'qrcode.js')), TYPES['.js']);
		const r = routes[`${req.method} ${u.pathname}`]; if (r) return await r(req, res, u);
		if (u.pathname.startsWith('/fichiers/')) { const [c, ...reste] = u.pathname.slice(10).split('/').map(decodeURIComponent); return servirFichier(req, res, path.join(D, 'comptes', sansDanger(c)), reste); }
		if (u.pathname.startsWith('/musiques/')) return servirFichier(req, res, path.join(RACINE, 'moteur', 'public', 'musiques'), [decodeURIComponent(u.pathname.slice(10))]);
		if (u.pathname.startsWith('/sons/')) return servirFichier(req, res, path.join(RACINE, 'moteur', 'public', 'sons'), [decodeURIComponent(u.pathname.slice(6))]);
		if (u.pathname.startsWith('/perso/')) return servirFichier(req, res, path.join(D, 'musiques'), [decodeURIComponent(u.pathname.slice(7))]);
		envoyer(res, 404, 'introuvable', 'text/plain');
	} catch (err) { envoyer(res, 400, JSON.stringify({erreur: String(err.message || err)})); }
}).on('error', (e) => {
	if (e.code === 'EADDRINUSE') { console.log('Clap est déjà ouvert : http://localhost:' + PORT); if (CHEF) ouvrirNavigateur(); setTimeout(() => process.exit(0), 1500); }
	else { console.log('Clap ne peut pas démarrer : ' + e.message); journal(String(e)); }
}).listen(PORT, '127.0.0.1', () => {
	if (CHEF) {
		console.log('');
		console.log('  Clap est ouvert dans ton navigateur : http://localhost:' + PORT);
		console.log('  Laisse cette fenêtre ouverte (tu peux la réduire) : Claude y travaille en coulisses.');
		console.log('  Pour arrêter Clap, ferme cette fenêtre.');
		console.log('');
		ouvrirNavigateur(); boucleChef();
		try { if (fs.existsSync(path.join(D, 'cle-elevenlabs.txt')) || process.env.ELEVENLABS_API_KEY) execFileSync(PY, [path.join(RACINE, 'outils', 'voix.py'), '--credits'], {cwd: RACINE, stdio: 'ignore', timeout: 30000}); } catch {}
	} else console.log(`Clap est ouvert : http://localhost:${PORT}`);
});
function ouvrirNavigateur() {
	const url = 'http://localhost:' + PORT;
	try { if (WIN) spawn('cmd', ['/c', 'start', '', url], {detached: true, stdio: 'ignore', windowsHide: true}).unref();
		else spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], {detached: true, stdio: 'ignore'}).on('error', () => {}).unref(); } catch {}
}
