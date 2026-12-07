// Clap sur le téléphone depuis n'importe où (4G, hors de chez soi), gratuit et sans compte à créer.
// La porte du téléphone (port 4318, gardée par le code secret : app/acces.mjs) reste la seule entrée. Ce fichier y ajoute
// un passage sécurisé de Cloudflare (« cloudflared », passage rapide gratuit : une adresse https://….trycloudflare.com qui
// change à chaque démarrage). Pour que le téléphone garde toujours la même adresse, Clap inscrit l'adresse du jour auprès
// du service des licences, qui donne un lien fixe : <service>/tel/<clé>. Ce lien renvoie vers l'adresse du jour, puis la
// porte demande le code secret comme sur le Wi-Fi. Un nouveau code secret change aussi la clé : les anciens liens meurent.
// Le programme du passage est téléchargé la première fois (environ 20 à 40 Mo), dans .clap/systeme/passage, jamais avant.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {spawn, spawnSync} from 'node:child_process';

export const VERSION_PASSAGE = '2026.10.0';
const BASE = `https://github.com/cloudflare/cloudflared/releases/download/${VERSION_PASSAGE}/`;

/** le fichier du passage à télécharger pour ce système : {url, archive (tgz sur Mac), nom (le programme une fois prêt)} */
export function fichierPassage(plateforme = process.platform, arch = process.arch) {
	if (plateforme === 'win32') return {url: BASE + 'cloudflared-windows-amd64.exe', archive: false, nom: 'cloudflared.exe'};
	if (plateforme === 'darwin') return {url: BASE + `cloudflared-darwin-${arch === 'arm64' ? 'arm64' : 'amd64'}.tgz`, archive: true, nom: 'cloudflared'};
	return {url: BASE + `cloudflared-linux-${arch === 'arm64' ? 'arm64' : 'amd64'}`, archive: false, nom: 'cloudflared'};
}

/** l'adresse du passage, lue dans ce que cloudflared écrit en démarrant (jamais celle de son propre service « api ») */
export function lireAdresse(texte) {
	for (const m of String(texte || '').matchAll(/https:\/\/([a-z0-9-]+)\.trycloudflare\.com/g)) if (m[1] !== 'api') return m[0];
	return null;
}

/** une clé neuve pour le lien fixe (secrète : elle ouvre la porte du téléphone, qui demande ensuite le code) */
export const nouvelleCle = () => crypto.randomBytes(18).toString('base64url');

/** le lien d'une alerte : le lien fixe, avec la page de Clap à ouvrir ensuite (« suite », toujours une adresse de Clap) */
export function lienSuite(lien, suite) {
	if (!lien) return null;
	return suite && /^\/(?!\/)/.test(suite) ? `${lien}?suite=${encodeURIComponent(suite)}` : lien;
}
/** la page à ouvrir après l'entrée par le code secret : seulement une adresse de Clap lui-même (jamais un autre site) */
export const suiteSure = (s) => (typeof s === 'string' && /^\/(?!\/)[^\s\\]*$/.test(s) && s.length < 400 ? s : '/#plateau');

/** la copie personnelle du vendeur (sans licence) : app/proprio.json, posé seulement par « emballer.sh --perso », lui donne
 *  aussi le lien fixe. Il contient la clé du propriétaire (tirée du secret maître) ; jamais dans un paquet vendu. */
export function identiteProprio(RACINE) {
	try {
		const P = JSON.parse(fs.readFileSync(path.join(RACINE, 'app', 'proprio.json'), 'utf8'));
		if (!P?.api || !/^[a-f0-9]{64}$/.test(String(P.proprio || ''))) return null;
		const ordinateur = crypto.createHash('sha256').update(['proprio', os.hostname(), os.platform(), (() => { try { return os.userInfo().username; } catch { return ''; } })()].join('|')).digest('hex').slice(0, 24);
		return {api: String(P.api).replace(/\/+$/, ''), licence: 'proprio', proprio: P.proprio, ordinateur};
	} catch { return null; }
}

export function creerPartout({RACINE, PORT_TEL, journal, lireTel, ecrireTel, licence}) {
	const DOSSIER = path.join(RACINE, 'systeme', 'passage');
	const F = fichierPassage(), PROG = path.join(DOSSIER, F.nom);
	const etat = {etat: 'arrete', adresse: null, lien: null, message: null, depuis: null};
	let proc = null, voulu = false, essais = 0, minuterie = null, inscription = null;

	const poser = (e, x = {}) => { Object.assign(etat, {etat: e, message: null, depuis: new Date().toISOString()}, x); };
	const installe = () => fs.existsSync(PROG);

	async function installer() {
		poser('installation');
		fs.mkdirSync(DOSSIER, {recursive: true});
		const r = await fetch(F.url, {redirect: 'follow', signal: AbortSignal.timeout(300000)});
		if (!r.ok) throw new Error('téléchargement ' + r.status);
		const tmp = path.join(DOSSIER, (F.archive ? 'passage.tgz' : F.nom) + '.part');
		fs.writeFileSync(tmp, Buffer.from(await r.arrayBuffer()));
		if (F.archive) {
			const t = spawnSync('tar', ['-xzf', tmp, '-C', DOSSIER]); fs.rmSync(tmp, {force: true});
			if (t.status !== 0 || !fs.existsSync(PROG)) throw new Error('archive illisible');
		} else fs.renameSync(tmp, PROG);
		if (process.platform !== 'win32') fs.chmodSync(PROG, 0o755);
		journal('passage installé', VERSION_PASSAGE);
	}

	/** inscrit l'adresse du jour auprès du service des licences : le lien fixe y mène désormais */
	async function inscrire() {
		const t = lireTel(); if (!etat.adresse || !t.jeton) return;
		if (!t.cle_partout) { t.cle_partout = nouvelleCle(); ecrireTel(t); }
		const id = licence?.();
		if (!id?.api || !id.licence) { etat.lien = null; return; }   // copie sans licence (la copie du vendeur) : l'adresse du jour seulement
		const r = await fetch(`${id.api}/tel`, {method: 'POST', headers: {'Content-Type': 'application/json'}, signal: AbortSignal.timeout(20000),
			body: JSON.stringify({licence: id.licence, ordinateur: id.ordinateur, cle: t.cle_partout, adresse: `${etat.adresse}/t/${t.jeton}/`, ...(id.proprio ? {proprio: id.proprio} : {})})});
		const j = await r.json().catch(() => ({}));
		if (!r.ok || !j.ok) throw new Error(j.erreur || 'inscription ' + r.status);
		etat.lien = `${id.api}/tel/${t.cle_partout}`;
	}
	// un échec (Internet coupé, service des licences injoignable) : nouvel essai dans 1, 2, 5, 10 puis 30 minutes, tant que la même
	// adresse du jour est ouverte ; sinon le lien fixe mènerait à l'adresse d'hier jusqu'au lendemain
	let reessai = null, rates = 0;
	const reinscrire = () => { clearTimeout(reessai); const a = etat.adresse;
		return inscrire().then(() => { rates = 0; if (etat.message?.startsWith('Le lien fixe')) etat.message = null; }).catch((e) => {
			const min = [1, 2, 5, 10, 30][Math.min(rates++, 4)];
			etat.message = `Le lien fixe n’a pas pu être mis à jour (Internet coupé ou trop lent). Je réessaie dans ${min} minute${min > 1 ? 's' : ''}.`; journal('passage : inscription', String(e));
			reessai = setTimeout(() => { if (voulu && etat.adresse && etat.adresse === a) reinscrire(); }, min * 60000);
		}); };

	function lancer() {
		if (!voulu || proc) return;
		poser('demarrage', {adresse: null});
		let tout = '';
		const moi = proc = spawn(PROG, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${PORT_TEL}`], {windowsHide: true, stdio: ['ignore', 'pipe', 'pipe']});
		const lire = (b) => {
			if (proc !== moi) return;   // un ancien passage, déjà remplacé : il ne parle plus
			tout = (tout + b.toString()).slice(-20000);
			const a = !etat.adresse && lireAdresse(tout);
			if (a) { essais = 0; poser('actif', {adresse: a}); journal('passage ouvert', a); reinscrire(); }
		};
		proc.stdout.on('data', lire); proc.stderr.on('data', lire);
		proc.on('error', (e) => { journal('passage : erreur', String(e)); });
		proc.on('close', (code) => {
			// 2.94 : l'ancien passage, arrêté puis remplacé (nouveau code, « depuis partout » recoché), se ferme après le nouveau : il ne touche à rien
			if (proc !== moi) return;
			proc = null; etat.adresse = null;
			if (!voulu) return poser('arrete', {lien: etat.lien});
			essais++;
			const attente = Math.min(300, 5 * 2 ** Math.min(essais, 6));   // 10 s, 20 s… puis toutes les 5 minutes
			poser('erreur', {message: `Le passage vers ton téléphone s’est coupé. Je le rouvre dans ${attente} secondes.`});
			minuterie = setTimeout(lancer, attente * 1000);
		});
	}

	async function demarrer() {
		voulu = true; clearTimeout(minuterie);
		if (proc) return;
		try { if (!installe()) await installer(); } catch (e) {
			journal('passage : téléchargement', String(e));
			poser('erreur', {message: 'Je n’ai pas pu télécharger le passage sécurisé. Vérifie ta connexion à Internet, puis réessaie.'});
			voulu = false; return;
		}
		lancer();
		// l'adresse du jour reste inscrite : une fois par jour suffit (le service la garde 40 jours)
		clearInterval(inscription); inscription = setInterval(() => { if (etat.adresse) reinscrire(); }, 24 * 3600e3);
	}
	function arreter() {
		voulu = false; clearTimeout(minuterie); clearInterval(inscription); clearTimeout(reessai);
		if (proc) { try { proc.kill(); } catch {} proc = null; }
		poser('arrete', {adresse: null});
	}
	/** un nouveau code secret : nouvelle clé, donc le lien fixe d'avant ne mène plus nulle part */
	function nouveauCode() { const t = lireTel(); t.cle_partout = nouvelleCle(); ecrireTel(t); etat.lien = null; if (etat.adresse) reinscrire(); }
	/** le nom de l'adresse du jour (pour la porte : seule cette adresse est acceptée en plus de celles de la maison) */
	const hote = () => { try { return etat.adresse ? new URL(etat.adresse).host.toLowerCase() : null; } catch { return null; } };
	const lire = () => ({etat: etat.etat, lien: etat.lien, adresse: etat.lien ? null : etat.adresse, message: etat.message, installe: installe()});
	process.on('exit', () => { try { proc?.kill(); } catch {} });
	return {demarrer, arreter, nouveauCode, hote, lire, lien: () => etat.lien || etat.adresse, inscrire: reinscrire};
}
