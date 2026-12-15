// Clap sur le téléphone (même Wi-Fi, ou depuis partout par le passage d'app/partout.mjs) : qui peut entrer par la porte du réseau de la maison (port 4318), et ce qu'il peut y faire.
// - On entre UNIQUEMENT avec le code secret du code QR (Coulisses › Diffusion) : /t/<code>/ pose un jeton de session dans un
//   cookie (HttpOnly, SameSite=Strict). Le jeton est lié au code : un nouveau code coupe tous les anciens téléphones.
// - Sans ce jeton : rien (ni la page, ni ses /api, ni les vidéos).
// - Les clés, la licence, quitter, la mise à jour et les réglages de l'ordinateur restent réservés à l'ordinateur.
// - Les décisions qui dépensent ou publient (la voix, « Je publie », Pilote) n'arrivent du téléphone que confirmées dans la page.
import crypto from 'node:crypto';

export const COOKIE = 'clap_tel';
/** le jeton de session d'un code : HMAC(clé de l'ordinateur, code). Il ne révèle pas le code. */
export const jetonSession = (cle, code) => crypto.createHmac('sha256', String(cle)).update('clap-telephone:' + String(code)).digest('base64url');
export function lireCookie(req, nom = COOKIE) {
	for (const morceau of String(req.headers.cookie || '').split(';')) {
		const i = morceau.indexOf('='); if (i < 0) continue;
		if (morceau.slice(0, i).trim() === nom) return morceau.slice(i + 1).trim();
	}
	return '';
}
const egal = (a, b) => { a = Buffer.from(String(a)); b = Buffer.from(String(b)); return a.length === b.length && a.length > 0 && crypto.timingSafeEqual(a, b); };
/** le code de l'adresse /t/<code>/ est-il le bon ? */
export const codeOk = (donne, code) => !!code && egal(donne, code);
/** la requête porte-t-elle le jeton de session du code actuel ? */
export const sessionOk = (req, cle, code) => !!(cle && code) && egal(lireCookie(req), jetonSession(cle, code));
/** l'en-tête qui pose le jeton (environ un an ; renouvelé à chaque ouverture par le code QR ou l'appli de l'écran d'accueil) */
export const poserCookie = (cle, code) => `${COOKIE}=${jetonSession(cle, code)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000`;

/** l'adresse demandée est bien celle de cet ordinateur sur le réseau de la maison (une adresse IP à lui, ou nom.local),
 *  ou l'adresse du jour du passage « depuis partout » (app/partout.mjs) quand il est ouvert : protège d'un site qui ferait
 *  pointer son propre nom vers l'ordinateur */
export function hoteOk(host, port, adresses, hotePartout = null) {
	const h = String(host || '').toLowerCase();
	if (hotePartout && h === String(hotePartout).toLowerCase()) return true;
	const m = h.match(/^(.+):(\d+)$/);
	if (!m || Number(m[2]) !== Number(port)) return false;
	const nom = m[1].replace(/^\[|\]$/g, '');
	return adresses.map((a) => String(a).toLowerCase()).includes(nom) || /^[a-z0-9-]{1,63}\.local$/.test(nom);
}
/** une action (tout sauf GET et HEAD) vient de la page de Clap elle-même, jamais d'un autre site */
export function origineOk(req, hotePartout = null) {
	if (req.method === 'GET' || req.method === 'HEAD') return true;
	const site = String(req.headers['sec-fetch-site'] || '');
	if (site && site !== 'same-origin') return false;
	const o = req.headers.origin; if (!o) return true;
	try { const oh = new URL(o).host.toLowerCase(); return oh === String(req.headers.host || '').toLowerCase() || (!!hotePartout && oh === String(hotePartout).toLowerCase()); } catch { return false; }
}

/** réservé à l'ordinateur : les clés, la licence, la connexion au compte Claude, quitter, la fenêtre, la mise à jour, les
 *  nouveautés (leur clé), le démarrage avec l'ordinateur, la porte du téléphone elle-même, et les recettes de Claude */
export const ORDINATEUR_SEULEMENT = new Set(['POST /api/cle', 'POST /api/licence', 'POST /api/licence/verifier', 'POST /api/licence/liberer', 'POST /api/factures', 'POST /api/factures/client', 'GET /facture',
	'POST /api/quitter', 'POST /api/fenetre', 'GET /api/maj', 'POST /api/maj', 'POST /api/nouveautes/installer',
	'POST /api/claude/connexion', 'POST /api/claude/code', 'POST /api/demarrage', 'POST /api/telephone', 'GET /api/recette']);
export const A_FAIRE_SUR_L_ORDINATEUR = 'À faire sur l’ordinateur.';

/** les décisions qui dépensent ou publient : depuis le téléphone, seulement avec la confirmation de la page (confirme = true) */
export function confirmationManquante(cleRoute, corps) {
	const c = corps || {};
	if (cleRoute === 'POST /api/demande' && ['payer_voix', 'publier', 'extrait_voix'].includes(c.type)) return c.confirme !== true;
	if (cleRoute === 'POST /api/pilote' || cleRoute === 'POST /api/publier/reessayer' || cleRoute === 'POST /api/publier/renvoyer') return c.confirme !== true;
	return false;
}
export const A_CONFIRMER = 'Confirme d’abord dans la page (Oui / Non) : rien n’est parti.';

/** la page montrée à un téléphone sans le bon jeton : aucune donnée. Une seule fois, elle se recharge elle-même (un cookie
 *  SameSite=Strict n'est pas toujours envoyé quand on arrive d'une autre application, comme une alerte) */
export const PAGE_REFUS = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Clap</title>
<style>body{margin:0;background:#0b0d1c;color:#eef0ff;font:16px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;padding:24px;box-sizing:border-box}div{max-width:420px}h1{font-size:22px;margin:0 0 10px}p{color:#a6acd6;margin:0}</style></head>
<body><div id="z" hidden><h1>Clap ne s’ouvre ici qu’avec ton code secret</h1><p>Sur l’ordinateur, ouvre Clap › Coulisses › Diffusion, et scanne le code avec ton téléphone (sur le même Wi-Fi). Si tu viens de changer le code, scanne le nouveau.</p></div>
<script>try{if(!sessionStorage.getItem('clap_essai')){sessionStorage.setItem('clap_essai','1');location.reload();}else{sessionStorage.removeItem('clap_essai');document.getElementById('z').hidden=false;}}catch(e){document.getElementById('z').hidden=false;}</script></body></html>`;
/** la page de l'entrée /t/<code>/ : le cookie vient d'être posé ; on part sur Clap (une navigation de la page elle-même,
 *  pour que le cookie soit bien envoyé) */
export const PAGE_ENTREE = (cible) => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Clap</title><style>body{margin:0;background:#0b0d1c}</style></head>
<body><script>location.replace(${JSON.stringify(cible)});</script></body></html>`;
