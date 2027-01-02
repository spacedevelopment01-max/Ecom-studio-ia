// La page de commande, sur http://clap.localhost:4317 (secours : http://localhost:4317), ouverte dans sa propre fenêtre
// d'application (Edge ou Chrome en mode « application »). Aucun module à installer : Node suffit.
// Chaque compte (chaîne) a son dossier donnees/comptes/<id>/ ; Claude lit les demandes et y écrit ses résultats.
// « Sur mon téléphone » (si l'utilisateur l'active) : une seconde porte sur le réseau de la maison (port 4318), qui sert
// Clap complet au téléphone, seulement avec le code secret du code QR (jeton de session : app/acces.mjs). Les clés, la
// licence et les réglages de l'ordinateur y restent fermés.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import net from 'node:net';
import zlib from 'node:zlib';
import {pipeline} from 'node:stream';
import {execFile, execFileSync, spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {creerLicence, raisonEchec} from './licence.mjs';
import {acheteurValide, pageFacture} from './facture.mjs';
import {installer as installerAlertes} from './notifier.mjs';
import {creerRecettes} from './coffre.mjs';
import {contexte, AVEC_PIXABAY} from './contexte.mjs';
import * as ACCES from './acces.mjs';
import {creerPartout, identiteProprio, lienSuite, suiteSure} from './partout.mjs';
import {tenirOutil, TROP_VIEUX} from './outil-claude.mjs';
import {installerOrdre} from './ordre.mjs';
const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, '..');
const D = path.join(RACINE, 'donnees');
const PORT = Number(process.env.PORT || 4317), PORT_TEL = PORT + 1;
const VIDE = {version_etat: 2, chaine: {}, idees: [], videos: {}, ordre_videos: [], demandes: []};
// la règle du plateau (les six cases de la bande de film, ce qui attend l'utilisateur), partagée avec la page : app/plateau.js
const P = new Function(fs.readFileSync(path.join(ICI, 'plateau.js'), 'utf8') + '\nreturn {CLAP_ETAPES, clapSansVoix, clapMontee, clapPrix, clapCase, clapPendante, clapDemandesVideo, clapAToi, clapEngage, clapDansPlafond, clapArreter, clapReprendre};')();
// les sujets (thématiques), les styles et ce qui va ensemble, partagés avec la page : app/choix.js
const CH = new Function(fs.readFileSync(path.join(ICI, 'choix.js'), 'utf8') + '\nreturn {CLAP_SUJETS, CLAP_FAMILLES, CLAP_STYLES, CLAP_SANS_SUJET, CLAP_COMPAT, CLAP_REGLES_SUJET, CLAP_SUJETS_MAX, CLAP_LIBRES_MAX, clapSansSujet, clapEstLibre, clapNettoyerLibre, clapVaAvec, clapIncoherences, clapReglages};')();
const PY = process.platform === 'win32' ? 'python' : 'python3';
const comptesPy = (...a) => execFileSync(PY, [path.join(RACINE, 'outils', 'comptes.py'), ...a], {encoding: 'utf8'}).trim().split('\n').pop();
/** 3.33 : un outil de Clap attendu sans bloquer le serveur : rend ce qu'il a écrit ; l'erreur porte stdout et stderr. Avant (execFileSync),
 *  Clap ne répondait à rien tant que l'outil n'avait pas fini, jusqu'à 90 secondes : la page disait « Clap ne répond plus ». */
const attendreOutil = (cmd, args, o = {}) => new Promise((ok, ko) => { execFile(cmd, args, {cwd: RACINE, encoding: 'utf8', windowsHide: true, maxBuffer: 20e6, ...o}, (err, stdout, stderr) => { if (err) ko(Object.assign(err, {stdout, stderr})); else ok(stdout); }); });
const CHEF = process.argv.includes('--chef'), WIN = process.platform === 'win32', SANS_FENETRE = process.argv.includes('--sans-fenetre') || !!process.env.CLAP_SANS_FENETRE;
// l'adresse de Clap : un nom à lui (les navigateurs récents envoient *.localhost vers l'ordinateur lui-même), et le secours
const ADRESSE = `http://clap.localhost:${PORT}`, SECOURS = `http://localhost:${PORT}`;
const HOTES = new Set([`localhost:${PORT}`, `clap.localhost:${PORT}`, `127.0.0.1:${PORT}`, `[::1]:${PORT}`]);
// le jeton qui ouvre les recettes à l'outil de Claude (app/recettes-mcp.mjs, outils/recette.py) : neuf à chaque démarrage, jamais écrit
const JETON = crypto.randomBytes(24).toString('hex');
const JOURNAL = path.join(RACINE, 'donnees', 'chef.log');
const journal = (...m) => { try { fs.mkdirSync(path.dirname(JOURNAL), {recursive: true}); fs.appendFileSync(JOURNAL, `[${new Date().toISOString()}] ${m.join(' ')}\n`); } catch {} };
// 3.29 : le journal ne grossit plus sans fin (le rapport pour le support le lit en entier) : au démarrage, au-delà de 4 Mo, Clap
// n'en garde que la fin
try { if (fs.statSync(JOURNAL).size > 4e6) { const b = fs.readFileSync(JOURNAL); const fin = b.subarray(b.length - 1e6); fs.writeFileSync(JOURNAL, fin.subarray(fin.indexOf(10) + 1)); } } catch {}
// 2.94 : une erreur imprévue (fichier bloqué par un antivirus sous Windows, disque plein…) est notée au journal ; avant, elle
// fermait Clap avec tous ses travaux en cours
// Avant que Clap ait ouvert sa page (pret), une erreur l'arrête : un Clap à moitié démarré, sans page, resterait sinon en
// mémoire et le lanceur ne pourrait pas le relancer
let pret = false;
// 3.32 (une cliente, 18 décembre 2026 : « Clap ne répond plus », sans rien dans son rapport) : Clap note qu'il tourne
// (donnees/en-marche.json) et l'efface quand il se ferme normalement. Si la marque est encore là au démarrage, le Clap d'avant
// s'est arrêté sans prévenir (ordinateur éteint, programme arrêté, mémoire épuisée) : le journal le dit, avec ses dernières
// lignes d'avant, pour que le rapport au support montre ce qui se passait.
const EN_MARCHE = path.join(RACINE, 'donnees', 'en-marche.json');
function arretImprevu() {
	try {
		const a = JSON.parse(fs.readFileSync(EN_MARCHE, 'utf8'));
		if (!a?.pid || a.pid === process.pid) return null;
		let avant = ''; try { avant = fs.readFileSync(JOURNAL, 'utf8').trim().split('\n').slice(-3).map((l) => l.slice(0, 200)).join(' | '); } catch {}
		journal('Clap s’était arrêté sans prévenir (ordinateur éteint, ou arrêt imprévu) ; il tournait depuis', String(a.depuis || '?'), '| juste avant :', avant);
		return a;
	} catch { return null; }
}
process.on('exit', () => { try { if (JSON.parse(fs.readFileSync(EN_MARCHE, 'utf8')).pid === process.pid) fs.unlinkSync(EN_MARCHE); } catch {} });
// la mise à jour en cours (déclarée ici : la page et le téléphone peuvent la lire dès les premières secondes)
const maj = {liste: null, lue: 0, travail: null};
process.on('uncaughtException', (e) => { journal('ERREUR imprévue :', String(e?.stack || e).slice(0, 800)); if (!pret || (['EADDRINUSE', 'EACCES'].includes(e?.code) && e?.syscall === 'listen')) process.exit(1); });
process.on('unhandledRejection', (e) => { journal('ERREUR imprévue (promesse) :', String(e?.stack || e).slice(0, 800)); });
try { comptesPy('preparer'); } catch (e) { journal('Rangement des comptes impossible :', String(e)); }

// Lit un fichier texte en UTF-8 ; s'il vient d'une ancienne version sous Windows (autre format), le lit quand même.
const lireTexte = (p) => { const b = fs.readFileSync(p); try { return new TextDecoder('utf-8', {fatal: true}).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); } };
const json = (p, defaut) => { try { return JSON.parse(lireTexte(p)); } catch { return defaut; } };
// les démonstrations et exemples de Clap (sujet + style) : la même règle que outils/etat.py (sujet_pris). Un sujet n'est refusé
// que dans le style où Clap l'a déjà montré : le même sujet dans un autre style est permis (le style n'est qu'une variante).
const normSujet = (s) => ' ' + String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
let SUJETS_PRIS = null;
function sujetPris(texte, style = null) {
	if (!SUJETS_PRIS) SUJETS_PRIS = json(path.join(RACINE, 'recettes', 'sujets-pris.json'), {sujets: []}).sujets || [];
	const t = normSujet(texte);
	for (const s of SUJETS_PRIS) if (!style || !s.styles || s.styles.includes(style)) for (const g of s.mots || []) if (g.length && g.every((m) => t.includes(' ' + normSujet(m).trim()))) return s.sujet;
	return null;
}
/** 3.17 : la carte de la demande résumée pour la page (outils/demande.py) : les sujets dans l'ordre de la chaîne (`rang`),
 *  chacun avec son niveau et ses preuves en quelques mots ; jamais un chiffre qui n'est pas dans la carte */
const milliers = (n) => n >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.', ',').replace(',0', '')} M` : n >= 1e3 ? `${Math.round(n / 1e3)} k` : String(Math.round(n));
export function resumeDemande(D) {
	if (!D || !Array.isArray(D.sujets)) return null;
	const L = D.sujets.filter((x) => x && x.sujet).slice().sort((a, b) => (a.rang ?? 1e9) - (b.rang ?? 1e9) || (b.score || 0) - (a.score || 0));
	return {date: D.date || null, sujets: L.slice(0, 30).map((x) => {
		const W = x.wikipedia || {}, wiki = ['fr', 'en'].reduce((t, l) => t + (Number(W[l]?.vues_mois) || 0), 0);
		const nv = Number(x.videos?.videos) || 0, nc = Number(x.videos?.createurs) || 0;
		const morceaux = [wiki ? `${milliers(wiki)} lectures Wikipédia par mois` : '', nv ? `${nv} vidéos${nc ? ` de ${nc} créateurs` : ''}` : ''].filter(Boolean);
		return {sujet: String(x.sujet), niveau: x.niveau || '', score: x.score ?? null, traite: !!x.traite, resume: morceaux.join(' · ')};
	})};
}
/** une erreur montrée au client : nos messages (en français) tels quels ; une erreur technique de l'ordinateur (en anglais :
 *  « ENOSPC: no space left on device », « Unexpected token… ») devient une phrase claire, et part en entier dans le journal */
export function erreurClaire(err) {
	const m = String(err?.message || err || '');
	const c = err?.code || (m.match(/^(E[A-Z]+)\b/) || [])[1];
	const fr = {ENOSPC: 'Le disque de l’ordinateur est plein : libère de la place, puis réessaie.',
		EACCES: 'L’ordinateur refuse l’accès à un fichier de Clap (un antivirus, ou un fichier ouvert ailleurs) : réessaie dans un instant.',
		EPERM: 'L’ordinateur refuse l’accès à un fichier de Clap (un antivirus, ou un fichier ouvert ailleurs) : réessaie dans un instant.',
		EBUSY: 'Un fichier de Clap est ouvert dans un autre programme : ferme-le, puis réessaie.',
		ENOENT: 'Un fichier de Clap est introuvable : réessaie ; si ça recommence, envoie le rapport (Coulisses › Aide).',
		ETIMEDOUT: 'Internet ne répond pas : vérifie la connexion, puis réessaie.', ECONNRESET: 'La connexion a été coupée : réessaie.',
		ENOTFOUND: 'Pas d’Internet (ou le site ne répond pas) : vérifie la connexion, puis réessaie.', ECONNREFUSED: 'Le service ne répond pas : réessaie dans un instant.'};
	if (c && fr[c]) { try { journal('erreur technique', m.slice(0, 300)); } catch {} return fr[c]; }
	// un outil de Clap (Python) qui s'est arrêté : sa dernière phrase si elle est pour le client, jamais une trace technique en anglais
	if (/^Command failed|Traceback|Error:|Exception/.test(m)) {
		try { journal('erreur technique', m.slice(0, 600)); } catch {}
		const der = String(err?.stderr || '').trim().split('\n').pop()?.trim() || '';
		return der && !/Traceback|Error|Exception|errno|File "|^\s*\^/i.test(der) ? der.slice(0, 400)
			: 'Clap n’a pas réussi cette étape : réessaie ; si ça recommence, envoie le rapport (Coulisses › Aide).';
	}
	if (err instanceof SyntaxError || /^(Unexpected|fetch failed|The operation was aborted|Cannot read|[a-zA-Z]+ is not)/.test(m)) {
		try { journal('erreur technique', m.slice(0, 300)); } catch {}
		return /fetch failed|aborted/.test(m) ? 'Internet ne répond pas : vérifie la connexion, puis réessaie.' : 'Clap n’a pas compris cette demande : recharge la page, puis réessaie ; si ça recommence, envoie le rapport (Coulisses › Aide).';
	}
	return m.slice(0, 400) || 'Ça n’a pas marché.';
}
/** renameSync qui tient bon sous Windows : un fichier ouvert au même moment ailleurs (Python de Clap, antivirus, sauvegarde)
 *  refuse d'être remplacé (EPERM, EBUSY, EACCES) ; on réessaie quelques secondes au lieu de perdre l'écriture */
function remplacer(tmp, f) {
	for (let k = 0; ; k++) {
		try { return fs.renameSync(tmp, f); } catch (e) {
			const bloque = ['EPERM', 'EBUSY', 'EACCES'].includes(e.code);
			if (bloque && k >= 20) {
				// toujours refusé (vu chez un client Windows le 7 décembre 2026 : « EPERM: operation not permitted, rename », en boucle) :
				// le contenu est recopié par-dessus le fichier au lieu de le remplacer, ce que l'antivirus laisse faire
				try { fs.copyFileSync(tmp, f); fs.rmSync(tmp, {force: true}); journal('écriture par copie (remplacement refusé) :', path.basename(f)); return; } catch {}
			}
			if (k >= 20 || !bloque) { try { fs.rmSync(tmp, {force: true}); } catch {} throw e; }
			Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50 + 20 * k);
		}
	}
}
const ecrireJson = (p, o) => { fs.mkdirSync(path.dirname(p), {recursive: true}); const t = `${p}.${process.pid}-${crypto.randomBytes(4).toString('hex')}.tmp`; fs.writeFileSync(t, JSON.stringify(o, null, 1)); remplacer(t, p); };
const liste = () => json(path.join(D, 'comptes.json'), {actif: null, comptes: []});
const dossier = (c) => path.join(D, 'comptes', c);
const compteDe = (c) => { const l = liste(); return l.comptes.some((x) => x.id === c) ? c : l.actif; };
// 2.94 : un etat.json illisible (abîmé, ou bloqué un instant par un antivirus sous Windows) ne devient plus jamais un état vide
// réécrit sur le disque, ce qui effaçait toutes les vidéos de la chaîne : on relit, puis on prend la copie de secours
// (etat.json.bak, refaite à chaque écriture) ; si rien ne se lit, modifier() n'écrit pas.
// 3.29 : tant qu'un etat.json abîmé n'a pas été réécrit, chaque lecture reprenait la copie de secours ET écrivait une ligne au
// journal, plusieurs fois par seconde : une ligne par chaîne toutes les dix minutes suffit
const secoursDit = new Map();
function lireEtat(c, strict = false) {
	const f = path.join(dossier(c), 'etat.json');
	if (!fs.existsSync(f)) return structuredClone(VIDE);
	// pour une modification (strict), on attend jusqu'à 2 s : un fichier bloqué un instant (antivirus) ou en train d'être recopié
	// n'est jamais remplacé par la copie de secours, qui peut avoir plusieurs écritures de retard (celles des outils de Clap)
	// 3.29 : un fichier BLOQUÉ (antivirus, sauvegarde : la lecture elle-même est refusée) n'est pas un fichier ABÎMÉ (il se lit mais
	// n'est pas du JSON). Pour une modification, un fichier resté bloqué ne fait plus reprendre la copie de secours : elle a des
	// écritures de retard, et la réécrire effaçait ce que les outils venaient de noter (une voix faite, une vidéo montée).
	let bloque = false;
	for (let i = 0, n = strict ? 25 : 3; i < n; i++) {
		let t = null;
		try { t = lireTexte(f); bloque = false; } catch { bloque = true; }
		if (t !== null) try { return JSON.parse(t); } catch {}
		Atomics.wait(SOMMEIL, 0, 0, strict ? 80 : 40);
	}
	if (strict && bloque) throw new Error('L’état de la chaîne est tenu par un autre programme : rien n’est modifié.');
	try { const e = JSON.parse(lireTexte(f + '.bak')); if (Date.now() - (secoursDit.get(c) || 0) > 600000) { secoursDit.set(c, Date.now()); journal('etat.json illisible, copie de secours reprise :', c); } return e; } catch {}
	if (strict) throw new Error('L’état de la chaîne ne se lit pas : rien n’est modifié.');
	return structuredClone(VIDE);
}
const lire = (c) => lireEtat(c);
const ecrire = (c, e) => {
	const f = path.join(dossier(c), 'etat.json');
	try { if (fs.existsSync(f)) { JSON.parse(lireTexte(f)); fs.copyFileSync(f, f + '.bak'); } } catch {}   // jamais une copie abîmée
	ecrireJson(f, e);
};
// plusieurs vidéos se font en même temps (2.40) : l'état d'un compte se lit et s'écrit d'un seul geste, sous le même verrou que
// outils/etat.py (etat.json.verrou). Un verrou oublié (plus de 30 s) est retiré ; au bout de 5 s on écrit quand même.
const SOMMEIL = new Int32Array(new SharedArrayBuffer(4));
function sousVerrou(f, fn) {
	const v = f + '.verrou', fin = Date.now() + 5000; let a = false;
	while (!a) {
		try { fs.mkdirSync(path.dirname(v), {recursive: true}); fs.closeSync(fs.openSync(v, 'wx')); a = true; }
		catch { try { if (Date.now() - fs.statSync(v).mtimeMs > 30000) fs.unlinkSync(v); } catch {} if (Date.now() > fin) break; Atomics.wait(SOMMEIL, 0, 0, 15); }
	}
	try { return fn(); } finally { if (a) try { fs.unlinkSync(v); } catch {} }
}
const modifier = (c, f) => sousVerrou(path.join(dossier(c), 'etat.json'), () => { const e = lireEtat(c, true); const r = f(e); ecrire(c, e); return r; });
const gouts = (p) => { try { return lireTexte(p).split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2)); } catch { return []; } };
/** 3.33 : ses goûts, déjà lus, sont dans la consigne de chaque travail (avant : deux fichiers à ouvrir à chaque demande, souvent absents) */
function texteGouts(c) {
	const lu = (p) => { try { return lireTexte(p).replace(/^#.*$/gm, '').trim().slice(0, 12000); } catch { return ''; } };
	const tous = lu(path.join(D, 'gouts.md')), ici = lu(path.join(dossier(c), 'gouts.md'));
	return tous || ici ? [tous && `Pour toutes ses chaînes :\n${tous}`, ici && `Pour cette chaîne :\n${ici}`].filter(Boolean).join('\n') : 'Il n’a encore rien précisé.';
}
const nomDe = (c, e) => { const ch = e.chaine || {}; return ch.nom || ch.noms?.[ch.nom_choisi]?.nom || c.nom; };
const nouvelId = () => 'd' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex');
const corps = (req, max = 1e6) => req.corpsLu ? Promise.resolve(req.corpsLu) : new Promise((ok, ko) => { const b = []; let n = 0; req.on('data', (x) => { n += x.length; if (n > max) { ko(new Error('trop gros')); req.destroy(); } else b.push(x); }); req.on('end', () => ok(Buffer.concat(b))); });
const corpsJson = async (req) => JSON.parse((await corps(req)).toString('utf8') || '{}');
const sansDanger = (s) => String(s || '').replace(/[^a-z0-9-]/gi, '');

// les thématiques (les sujets d'une chaîne), comme sur la page ; détail et règles : recettes/categories.md. Depuis 2.34, ce
// sont seulement des sujets (les anciennes hypnotique, jeux, duels, competitions sont devenues des styles : outils/comptes.py).
// Depuis 2.35 : 50 sujets en 7 familles (les 13 d'avant gardent leur identifiant), 8 au plus par chaîne.
const CATEGORIES = Object.fromEntries(CH.CLAP_SUJETS.map(([id, , nom, phrase, famille]) => [id, [nom, phrase, famille]]));
const NOM_FAMILLE = Object.fromEntries(CH.CLAP_FAMILLES.map(([id, , nom]) => [id, nom]));
const NOM_STYLE = Object.fromEntries(CH.CLAP_STYLES.map(([id, , nom, phrase]) => [id, [nom, phrase]]));
/** les sujets libres d'un compte (« Mon sujet à moi »), nettoyés : [{id, texte}], 3 au plus, sans doublon ; un id manquant ou
 *  invalide est créé (court, sans accent) */
function sujetsLibresValides(L) {
	const R = [], vus = new Set();
	for (const x of Array.isArray(L) ? L : []) {
		const texte = CH.clapNettoyerLibre(typeof x === 'string' ? x : x?.texte); if (!texte) continue;
		const cle = texte.toLowerCase(); if (vus.has(cle)) continue; vus.add(cle);
		let id = typeof x?.id === 'string' && /^[a-z0-9]{2,12}$/.test(x.id) ? x.id : '';
		while (!id || R.some((y) => y.id === id)) id = crypto.randomBytes(3).toString('hex');
		R.push({id, texte}); if (R.length >= CH.CLAP_LIBRES_MAX) break;
	}
	return R;
}
/** ce sujet existe-t-il ? Un des 50, ou un sujet libre du compte ("libre:<id>") */
const sujetConnu = (x, libres = []) => typeof x === 'string' && (Object.prototype.hasOwnProperty.call(CATEGORIES, x) || (CH.clapEstLibre(x) && libres.some((l) => 'libre:' + l.id === x)));
/** les sujets connus, sans doublon, 8 au plus ; « avant » = ceux qu'avait déjà le compte : un compte qui en avait plus de 8
 *  (avant 2.35, on pouvait tout cocher) n'en perd aucun sans l'avoir voulu, mais ne peut plus en ajouter */
const categoriesValides = (L, avant = [], libres = []) => [...new Set((Array.isArray(L) ? L : []).filter((x) => sujetConnu(x, libres)))]
	.slice(0, Math.max(CH.CLAP_SUJETS_MAX, (Array.isArray(avant) ? avant : []).filter((x) => sujetConnu(x, libres)).length));
/** le nom d'un sujet (un des 50, ou le texte d'un sujet libre) */
const nomSujet = (x, libres = []) => CATEGORIES[x]?.[0] || libres.find((l) => 'libre:' + l.id === x)?.texte || x;
const STYLES_MODULES = {'3d': ['3d', 'corps3d'], boutique: ['boutique']};   // les styles qu'ajoute chaque nouveauté (boutique : copie du vendeur seulement)
const stylesPermis = () => [...CH.CLAP_STYLES.map((x) => x[0]), ...Object.entries(STYLES_MODULES).flatMap(([id, s]) => modulesCharges.has(id) ? s : [])];
const stylesValides = (L) => [...new Set((Array.isArray(L) ? L : []).filter((x) => stylesPermis().includes(x)))];
const TONS_CHAINE = ['tout_public', 'piquant', 'decale'];
// les durées de vidéo qu'une chaîne peut choisir (2.97 : jusqu'à 5 minutes ; « longue » = 1 min 30 à 2 min)
const DUREES_VIDEOS = ['tres_courte', 'courte', 'moyenne', 'longue', 'min3', 'min4', 'min5'];
/** La mise en route (bande_annonce sans « partie ») : une phrase, ou des choix faits en cliquant (des sujets et/ou des styles
 *  en images), ou les deux. Range la demande pour Clap : phrase vide = null, sujets valides avec leur nom et leur phrase
 *  (`thematiques`), styles valides avec leur nom et les sujets choisis qui vont avec chacun (`styles_choisis`), ce qui ne va
 *  pas ensemble et que l'utilisateur a vu sur la page (`incoherences`), et `depuis` = "phrase" | "choix" | "les_deux".
 *  Rend {erreur} s'il n'y a ni phrase ni choix. */
function miseEnRoute(d, avant = [], libres = []) {
	const phrase = String(d.phrase || '').trim().slice(0, 600), cats = categoriesValides(d.categories, avant, libres), styles = stylesValides(d.styles);
	if (phrase.length < 8 && !cats.length && !styles.length) return {erreur: 'Écris ta phrase, ou choisis au moins un style ou une thématique.'};
	d.phrase = phrase || null; d.categories = cats; d.styles = styles;
	d.thematiques = cats.map((id) => CH.clapEstLibre(id)
		? {id, nom: nomSujet(id, libres), libre: true, description: 'Sujet écrit par l’utilisateur (« Mon sujet à moi ») : comprends-le, choisis les styles qui vont avec, applique les mêmes règles de sécurité que pour les 52 ; s’il est impossible à traiter honnêtement ou interdit, dis-le gentiment et propose les sujets les plus proches parmi les 50, sans rien fabriquer dessus (recettes/categories.md, « Les sujets libres »).'}
		: {id, nom: CATEGORIES[id][0], description: CATEGORIES[id][1], famille: NOM_FAMILLE[CATEGORIES[id][2]] || null,
			...(CH.CLAP_REGLES_SUJET[id] ? {regle: CH.CLAP_REGLES_SUJET[id]} : {})});
	d.sujets_libres = libres.filter((l) => cats.includes('libre:' + l.id));
	d.styles_choisis = styles.map((id) => ({id, nom: NOM_STYLE[id]?.[0] || id, description: NOM_STYLE[id]?.[1] || '',
		sujets: CH.clapSansSujet(id) ? 'aucun (pas besoin de thématique)' : cats.filter((c) => CH.clapVaAvec(id, c))}));
	d.incoherences = CH.clapIncoherences(cats, styles);
	if (!TONS_CHAINE.includes(d.ton)) d.ton = null;
	const choix = cats.length || styles.length;
	d.depuis = phrase.length >= 8 ? (choix ? 'les_deux' : 'phrase') : 'choix';
	return d;
}

/** 3.33 : un vrai fichier de musique (ses premiers octets le disent), et son rangement sous un nom que Windows et Mac acceptent */
const estUnSon = (b) => b.length > 4000 && (b.toString('latin1', 0, 3) === 'ID3' || (b[0] === 0xFF && (b[1] & 0xE0) === 0xE0) || (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WAVE') || b.toString('latin1', 4, 8) === 'ftyp' || b.toString('latin1', 0, 4) === 'OggS');
function rangerMusique(b, recu, ext) {
	const ici = path.join(D, 'musiques'); fs.mkdirSync(ici, {recursive: true});
	const net = path.basename(recu.replace(/\\/g, '/')).slice(0, -ext.length).normalize('NFC').replace(/[^\p{L}\p{N} _().'’-]+/gu, ' ').replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '').slice(0, 70).trim();
	const base = !net || /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(net) ? 'Ma musique' : net;
	let nom = base + ext; for (let n = 2; fs.existsSync(path.join(ici, nom)); n++) nom = `${base} (${n})${ext}`;
	fs.writeFileSync(path.join(ici, nom), b); return nom;
}
const TYPES = {'.ttf': 'font/ttf', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mp4': 'video/mp4', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.woff2': 'font/woff2', '.ics': 'text/calendar; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon'};
/** le manifeste qui rend Clap installable comme une application (sur l'ordinateur, et sur le téléphone : il part alors du
 * code secret, qui repose le jeton de session). « ?v=2 » : la
 * nouvelle icône (2.33) ; le navigateur et la fenêtre de Clap ne la confondent pas avec l'ancienne, gardée en mémoire. */
const manifeste = (base, nom, depart = base) => JSON.stringify({name: nom, short_name: 'Clap', id: base, start_url: depart, scope: base, display: 'standalone', orientation: 'any',
	background_color: '#0b0d1c', theme_color: '#0b0d1c', lang: 'fr', icons: [48, 64, 96, 128, 192, 256, 512].map((t) => ({src: `${base}images/clap-${t}.png?v=3`, sizes: `${t}x${t}`, type: 'image/png', purpose: 'any'}))});
const envoyer = (res, code, contenu, type = 'application/json', plus = {}) => { res.writeHead(code, {'Content-Type': type, 'Cache-Control': 'no-store', ...plus}); res.end(contenu); };
/** 3.33 : l'état de la page, demandé toutes les 2,5 secondes. Rien n'a changé : la réponse tient en une ligne (304, le navigateur garde
 *  la précédente). Vers le téléphone, il part comprimé. Avant, il partait en entier à chaque fois : 1,4 Mo pour une chaîne de 150 vidéos,
 *  deux gigaoctets par heure sur la connexion mobile du client. */
async function envoyerEtat(req, res, texte) {
	const cle = '"' + crypto.createHash('sha1').update(texte).digest('base64url') + '"', tetes = {'Cache-Control': 'private, no-cache', ETag: cle, Vary: 'Accept-Encoding'};
	if (String(req.headers['if-none-match'] || '').split(',').some((x) => x.trim().replace(/^W\//, '') === cle)) { res.writeHead(304, tetes); return res.end(); }
	if (req.ici === 'telephone' && /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''))) try {
		const petit = await new Promise((ok, ko) => zlib.gzip(texte, {level: 5}, (e, b) => e ? ko(e) : ok(b)));
		return envoyer(res, 200, petit, 'application/json', {...tetes, 'Content-Encoding': 'gzip'});
	} catch {}
	envoyer(res, 200, texte, 'application/json', tetes);
}
/** 3.35 : un fichier envoyé à la page se referme dès que la page s'en va. Avant, une vidéo quittée en route restait ouverte tant
 *  que Clap tournait : Windows refusait alors de déplacer ou de remplacer ce fichier (« Supprimer cette chaîne » échouait). */
const LECTURES = new Map();
function envoyerFichier(p, res, options) {
	const flux = fs.createReadStream(p, options); LECTURES.set(flux, path.resolve(p));
	flux.once('close', () => LECTURES.delete(flux)); pipeline(flux, res, () => {});
}
/** referme tout ce que Clap lit encore dans ce dossier */
function fermerLectures(base) { const b = path.resolve(base) + path.sep; for (const [flux, p] of LECTURES) if (p.startsWith(b)) flux.destroy(); }
function servirFichier(req, res, base, morceaux, cache = 'no-cache') {
	const p = path.normalize(path.join(base, ...morceaux));
	if (!p.startsWith(base + path.sep) || !fs.existsSync(p) || !fs.statSync(p).isFile()) return envoyer(res, 404, 'introuvable', 'text/plain');
	const st = fs.statSync(p); const type = TYPES[path.extname(p).toLowerCase()] || 'application/octet-stream';
	const r = req.headers.range;
	// no-cache : un fichier refait (la voix, la vidéo) n'est jamais relu depuis une ancienne copie du navigateur
	if (r && st.size > 0) { const [a, z] = r.replace('bytes=', '').split('-'); const s = a === '' ? Math.max(0, st.size - Number(z || 0)) : Number(a), f = a === '' || !z ? st.size - 1 : Math.min(Number(z), st.size - 1);
		if (!Number.isFinite(s) || !Number.isFinite(f) || s > f || s >= st.size) { res.writeHead(416, {'Content-Range': `bytes */${st.size}`}); return res.end(); }
		res.writeHead(206, {'Content-Range': `bytes ${s}-${f}/${st.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': f - s + 1, 'Content-Type': type, 'Cache-Control': cache});
		return envoyerFichier(p, res, {start: s, end: f}); }
	res.writeHead(200, {'Content-Length': st.size, 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': cache}); envoyerFichier(p, res);
}

// ——— l'agenda : un rappel par vidéo prévue, à importer dans le calendrier du téléphone ———
function agenda(c) {
	const e = lire(c), nom = nomDe(liste().comptes.find((x) => x.id === c) || {nom: c}, e);
	const echap = (s) => String(s).replace(/[\;,]/g, (x) => '\\' + x).replace(/\n/g, '\\n');
	const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Clap//FR', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${echap('Clap · ' + nom)}`];
	const maintenant = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
	if (e.plan_debut) for (const [i, x] of (e.plan || []).entries()) {
		if (x.supprimee) continue;
		const m = String(x.heure || '').match(/(\d{1,2})\s*[h:]\s*(\d{0,2})/); if (!m) continue;
		const d = new Date(e.plan_debut + 'T12:00:00'); d.setDate(d.getDate() + Number(x.jour || 1) - 1);
		const j = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
		const t = `${m[1].padStart(2, '0')}${(m[2] || '00').padStart(2, '0')}00`;
		L.push('BEGIN:VEVENT', `UID:clap-${c}-${e.plan_debut}-${i}@clap`, `DTSTAMP:${maintenant}`, `DTSTART:${j}T${t}`, 'DURATION:PT15M',
			`SUMMARY:${echap('📲 À publier : ' + x.titre)}`, `DESCRIPTION:${echap(nom + ' · ' + (x.format || '') + '\nLa vidéo et ses textes sont dans Clap, sur ton téléphone (À publier).')}`,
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

// ——— Clap sur le téléphone (port 4318, seulement si activé, même Wi-Fi) : la porte du réseau de la maison ———
// Le code QR mène à /t/<code>/, qui pose le jeton de session (cookie) puis ouvre Clap complet. Toute autre requête doit porter
// ce jeton (app/acces.mjs) ; elle passe alors par les mêmes routes que l'ordinateur, sauf celles réservées à l'ordinateur.
const TEL = path.join(D, 'telephone.json');
let serveurTel = null;
const adresseLocale = () => { for (const l of Object.values(os.networkInterfaces())) for (const a of l || []) if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254')) return a.address; return null; };
const adressesLocales = () => Object.values(os.networkInterfaces()).flat().filter(Boolean).map((a) => a.address);
// depuis n'importe où (4G) : un passage sécurisé de Cloudflare jusqu'à cette même porte, et un lien fixe (app/partout.mjs)
const PARTOUT = creerPartout({RACINE, PORT_TEL, journal, lireTel: () => json(TEL, {}), ecrireTel: (t) => ecrireJson(TEL, t), licence: () => { try { return LIC.CONFIG ? LIC.identite() : identiteProprio(RACINE); } catch { return null; } }});
/** le lien « depuis partout » à montrer : le lien fixe, ou (copie sans licence) l'adresse du jour avec le code */
function lienPartout() { const t = json(TEL, {}), P = PARTOUT.lire(); if (P.etat !== 'actif') return null; return P.lien || (P.adresse && t.jeton ? `${P.adresse}/t/${t.jeton}/` : null); }
function etatTel() {
	const t = json(TEL, {}); const ip = adresseLocale(), P = PARTOUT.lire(), lp = lienPartout();
	// le code à scanner : le lien fixe quand Clap est ouvert « depuis partout » (il marche aussi à la maison), sinon celui du Wi-Fi
	const local = serveurTel && ip ? `http://${ip}:${PORT_TEL}/t/${t.jeton}/` : null;
	return {actif: !!serveurTel, adresse: lp ? (P.lien ? lp + '?ajouter=1' : lp) : local, reseau: !!ip, partout: {voulu: !!t.partout, etat: P.etat, message: P.message, fixe: !!P.lien}};
}
/** le lien qui ouvre une vidéo dans Clap sur le téléphone, pour les alertes : depuis partout s'il est ouvert, sinon sur le
 *  même Wi-Fi ; null si la porte est fermée */
function lienTel(compte, video) {
	const suite = `/?compte=${encodeURIComponent(compte || '')}#${video ? 'montage/' + encodeURIComponent(video) : 'plateau'}`;
	const P = PARTOUT.lire(), t = json(TEL, {});
	if (serveurTel && P.etat === 'actif') { if (P.lien) return lienSuite(P.lien, suite); if (P.adresse && t.jeton) return lienSuite(`${P.adresse}/t/${t.jeton}/`, suite); }
	const ip = adresseLocale(); if (!serveurTel || !ip) return null;
	return `http://${ip}:${PORT_TEL}${suite}`;
}
function demarrerTel() {
	if (serveurTel) return; const t = json(TEL, {}); if (!t.jeton) { t.jeton = crypto.randomBytes(9).toString('base64url'); }
	if (!t.cle_session) t.cle_session = crypto.randomBytes(32).toString('hex');   // la clé des jetons de session (jamais montrée)
	t.actif = true; ecrireJson(TEL, t);
	serveurTel = http.createServer((req, res) => routeTel(req, res).catch((err) => envoyer(res, 400, JSON.stringify({erreur: erreurClaire(err)}))));
	serveurTel.on('error', (e) => { console.error('Clap sur le téléphone impossible :', e.message); serveurTel = null; });
	serveurTel.listen(PORT_TEL, '0.0.0.0');
	if (t.partout) PARTOUT.demarrer();
}
// un nouveau code change le jeton de session attendu : tous les anciens téléphones sont coupés
// ferme le serveur du téléphone et le passage, sans rien changer aux réglages (en quittant Clap : il les rouvre au prochain lancement)
function fermerTel() {
	if (serveurTel) { serveurTel.close(); serveurTel.closeAllConnections?.(); serveurTel = null; }
	PARTOUT.arreter();
}
function arreterTel(nouveauCode) {
	if (serveurTel) { serveurTel.close(); serveurTel.closeAllConnections?.(); serveurTel = null; }
	const t = json(TEL, {}); t.actif = false; if (nouveauCode) { delete t.jeton; delete t.cle_partout; } else t.partout = false; ecrireJson(TEL, t);
	PARTOUT.arreter();
}
async function routeTel(req, res) {
	const t = json(TEL, {}), u = new URL(req.url, 'http://x');
	if (!ACCES.hoteOk(req.headers.host, PORT_TEL, adressesLocales(), PARTOUT.hote())) return envoyer(res, 403, 'Adresse refusée', 'text/plain');
	// l'entrée : le code secret du code QR (ou de l'appli de l'écran d'accueil) pose le jeton et ouvre Clap complet
	const m = u.pathname.match(/^\/t\/([^/]+)\/?/);
	if (m) {
		if (!ACCES.codeOk(m[1], t.jeton) || !t.cle_session) return envoyer(res, 404, 'introuvable', 'text/plain');
		return envoyer(res, 200, ACCES.PAGE_ENTREE(suiteSure(u.searchParams.get('suite'))), TYPES['.html'], {'Set-Cookie': ACCES.poserCookie(t.cle_session, t.jeton), 'Referrer-Policy': 'no-referrer'});
	}
	// l'icône de l'appli (le téléphone la lit sans cookie) : rien de secret
	if (/^\/images\/clap(-\d+)?\.png$/.test(u.pathname)) return servirFichier(req, res, path.join(ICI, 'images'), [u.pathname.slice(8)], 'max-age=86400');
	if (!ACCES.sessionOk(req, t.cle_session, t.jeton)) {
		if (u.pathname.startsWith('/api/') || req.method !== 'GET') return envoyer(res, 403, JSON.stringify({erreur: 'Code secret manquant : scanne le code de Coulisses › Diffusion.'}));
		return envoyer(res, 403, ACCES.PAGE_REFUS, TYPES['.html']);
	}
	if (!ACCES.origineOk(req, PARTOUT.hote())) return envoyer(res, 403, JSON.stringify({erreur: 'Refusé.'}));
	return repondre(req, res, 'telephone');
}
if (json(TEL, {}).actif) demarrerTel();

/** « Je l'ai publiée » (à la main) ou son annulation : une annulation remet la vidéo « à toi » si rien n'est parti tout seul */
/** retire du programme une entrée pas encore tournée ({plan: i}) ou une vidéo ({video: id}) ; la vidéo reste dans Clap.
 *  Jamais une vidéo partie ou programmée chez Post for Me (« Ne plus la publier » d'abord), ni une en train d'être tournée. */
function retirerDuProgramme(e, {plan, video}) {
	if (Number.isInteger(plan) && !video) {
		const x = (e.plan || [])[plan]; if (!x || x.supprimee) throw new Error('Cette publication n’est plus au programme.');
		if (x.faite && e.videos?.[x.faite]) return retirerDuProgramme(e, {video: x.faite});
		const D0 = (e.demandes || []).filter((d) => d.type === 'nouvelle_video' && Number(d.plan) === plan && d.plan !== null && d.plan !== undefined);
		if (D0.some((d) => d.statut === 'en_cours')) throw new Error('Je la tourne en ce moment : attends qu’elle soit écrite, puis retire-la.');
		for (const d of D0) if (d.statut === 'en_attente' || d.statut === 'attente_moteur') d.statut = 'annulee';
		x.supprimee = true; return;
	}
	const v = e.videos?.[video]; if (!v) throw new Error('Vidéo introuvable.');
	if (v.publiee || v.publication_auto?.statut === 'publiee' || v.publication_auto?.statut === 'envoyee') throw new Error('Elle est déjà partie sur tes réseaux.');
	if (v.publication_auto?.statut === 'programmee') throw new Error('Elle est programmée chez Post for Me : clique d’abord « Ne plus la publier ».');
	delete v.publier; if (v.diffusion) delete v.diffusion; delete v.publication_auto; v.pas_par_pilote = true;
	for (const x of e.plan || []) if (x.faite === video) x.supprimee = true;
}
/** ajoute une seule publication dans une case vide : un sujet (ou « choisi par Clap ») et un style, ou une vidéo déjà prête ;
 *  avec `remplacer`, la publication de cette case est d'abord retirée */
function ajouterAuProgramme(e, {jour, heure, sujet, style, categorie, video, remplacer}) {
	const j = Number(jour), mn = minutesDe(heure);
	if (!Number.isInteger(j) || j < 1 || mn === null) throw new Error('Ce créneau n’existe pas.');
	if (!e.plan_debut) e.plan_debut = jourIso(new Date());
	const hx = heureTxt(mn);
	if (moment(e, j, hx).getTime() < Date.now()) throw new Error('Ce créneau est déjà passé.');
	if (remplacer) retirerDuProgramme(e, remplacer);
	const occupe = (e.plan || []).some((x) => !x.supprimee && Number(x.jour) === j && memeHeure(x.heure, hx) && !(x.faite && !e.videos?.[x.faite]))
		|| Object.values(e.videos || {}).some((v) => !v.publiee && v.publier && Number(v.publier.jour) === j && memeHeure(v.publier.heure, hx));
	if (occupe) throw new Error('Il y a déjà une publication à ce créneau : remplace-la plutôt.');
	if (video) {
		const v = e.videos?.[video]; if (!v) throw new Error('Vidéo introuvable.');
		if (v.publiee || v.diffusion || v.publication_auto) throw new Error('Cette vidéo est déjà décidée ou publiée.');
		v.publier = {jour: j, heure: hx}; delete v.pas_par_pilote;
		for (const x of e.plan || []) if (x.faite === video && !x.supprimee) { x.jour = j; x.heure = hx; }
		return `« ${v.titre || 'La vidéo'} » passe ${quandTxt(moment(e, j, hx))}.`;
	}
	const titre = String(sujet || '').trim().slice(0, 200);
	(e.plan = e.plan || []).push({jour: j, heure: hx, titre, ...(style ? {style: String(style)} : {}), ...(categorie ? {categorie: String(categorie)} : {}), par: 'toi'});
	return `${titre ? '« ' + titre + ' »' : 'Une vidéo (sujet choisi par moi)'} est prévue ${quandTxt(moment(e, j, hx))}.`;
}
function marquerPubliee(v, publiee) {
	if (!v) return;
	// « Annuler la décision » : la vidéo revient « À publier », qu'elle devait partir par le téléphone ou toute seule (tant qu'elle
	// n'est pas encore chez Post for Me : sinon, c'est « Ne plus la publier »)
	if (publiee === false) { v.publiee = null; if (v.diffusion && !v.publication_auto) { delete v.diffusion; v.pas_par_pilote = true; } }
	else v.publiee = new Date().toISOString();
}
// ——— le chef d'orchestre : Claude travaille en coulisses (lancé par « Lancer Clap »). Depuis 2.40, sur 3 demandes à la fois
// (3 « postes ») : l'écriture, les recherches et les images de plusieurs vidéos avancent ensemble ; le montage reste un à la
// fois (outils/systeme.py, tour_moteur) ; jamais deux demandes sur la même vidéo, jamais deux paiements en même temps, et une
// demande qui touche toute la chaîne (bande-annonce, programme, idées…) travaille seule sur ce compte. ———
// 3.04 « créer plusieurs vidéos en même temps fait tout beuguer et rend tout long » (propriétaire, 8 décembre 2026) : le nombre
// de vidéos travaillées en même temps suit l'ordinateur. Chaque travail lance Claude (environ 0,5 à 1 Go de mémoire) ; une voix
// gratuite en prend 3 à 6 de plus. Les gros travaux (voix gratuite, montage) passent déjà un par un (outils/systeme.py, tour
// « lourd ») ; à côté, une autre vidéo peut s'écrire. Moins de 10 Go de mémoire : une vidéo à la fois ; moins de 20 Go ou 4 cœurs
// au plus : deux ; sinon trois, comme avant.
function postesPourCetOrdinateur(go = os.totalmem() / 1024 ** 3, coeurs = (os.cpus() || []).length || 1) {
	if (go < 10) return 1;
	if (go < 20 || coeurs <= 4) return 2;
	return 3;
}
const POSTES_MAX = postesPourCetOrdinateur();
const chef = {actif: CHEF, connecte: null, postes: new Map(), arret: false, essaiSceau: 0};
/** le premier poste occupé (ce que montraient les versions d'avant 2.40) */
/** un poste de travail : ce qu'il fait, sa dernière action, depuis quand, son programme Claude */
function ouvrirPoste(cle, travail, derniere) { const p = {cle, travail, derniere, depuis: new Date().toISOString(), processus: null}; chef.postes.set(cle, p); return p; }
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
/** un petit outil de Clap lancé sans figer la page (3.29 : lancé « en bloquant », il figeait Clap jusqu'à 30 secondes chaque
 *  minute sur un ordinateur lent ; le lanceur croyait alors Clap fermé et n'ouvrait rien) */
const lancerCourt = (args, ms = 30000) => new Promise((ok) => { let fini = false, t = null; const fin = () => { if (fini) return; fini = true; clearTimeout(t); ok(); };
	try { const p = spawn(PY, args, {cwd: RACINE, stdio: 'ignore', windowsHide: true}); t = setTimeout(() => { tuer(p); fin(); }, ms); p.on('error', fin); p.on('close', fin); } catch { fin(); } });
// Claude travaille toujours avec le forfait Claude de l'utilisateur, jamais avec une clé d'API facturée à l'usage :
// on retire ces variables si l'ordinateur en a.
// CLAP_JETON et CLAP_PORT : l'outil des recettes de Claude (lancé par Claude, il hérite de cet environnement) s'en sert pour
// demander une recette au serveur.
// BASH_*_TIMEOUT_MS : une commande de Clap (la voix gratuite sur un ordinateur sans carte graphique, le montage) peut durer plus de
// 10 minutes ; sans ces réglages, Claude la coupait au bout de 2 à 10 minutes et la laissait tourner « en arrière-plan », puis
// finissait sans avoir écrit l'état : la carte disait « La voix n'a pas pu se faire » (propriétaire, 6 décembre 2026, après 2.86)
// CLAUDE_CODE_DISABLE_CLAUDE_MDS et _AUTO_MEMORY (3.33) : les consignes de Clap passent avec chaque demande ; Claude ne recharge ni CLAUDE.md
// en entier, ni les consignes personnelles du client, ni des notes à lui sur le dossier de Clap (sa mémoire, c'est gouts.md)
const ENV_CLAUDE = (() => { const e = {...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', CLAP_JETON: JETON, CLAP_PORT: String(PORT),
	BASH_DEFAULT_TIMEOUT_MS: '10800000', BASH_MAX_TIMEOUT_MS: '10800000', CLAUDE_BASH_MAINTAIN_PROJECT_WORKING_DIR: '1', CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: '1', CLAUDE_CODE_DISABLE_CLAUDE_MDS: '1', CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1', BASH_MAX_OUTPUT_LENGTH: '60000', CLAUDE_CODE_USE_POWERSHELL_TOOL: '0', CLAP_SERVEUR_PID: String(process.pid)}; delete e.ANTHROPIC_API_KEY; delete e.ANTHROPIC_AUTH_TOKEN; delete e.CLAUDE_CODE_USE_BEDROCK; delete e.CLAUDE_CODE_USE_VERTEX; return e; })();
/** arrête un programme lancé par Clap, et sous Windows tout ce qu'il a lancé (Claude passe par cmd) */
// 3.03 : sur Mac et Linux aussi, tout ce qu'il a lancé (le montage, la voix gratuite, le navigateur du rendu) : « Arrêter »
// arrête vraiment le travail, au lieu de laisser une voix ou un montage tourner seuls après Claude
function descendants(pid, table) {
	const enfants = new Map();
	for (const l of String(table || '').split('\n')) { const [a, b] = l.trim().split(/\s+/).map(Number); if (!a || !Number.isFinite(b)) continue; if (!enfants.has(b)) enfants.set(b, []); enfants.get(b).push(a); }
	const L = [], pile = [Number(pid)], vus = new Set();
	while (pile.length) { const x = pile.pop(); for (const y of enfants.get(x) || []) if (!vus.has(y)) { vus.add(y); L.push(y); pile.push(y); } }
	return L;
}
const tuer = (p) => { try {
	if (p && (p.exitCode != null || p.signalCode)) return;   // 3.33 : déjà fini : son numéro est peut-être celui d'un autre programme
	// 3.33 : sous Windows, plus jamais « taskkill /T » : il suit les numéros de programme, que Windows redonne ; arrêter un outil pouvait
	// arrêter le serveur lui-même ou un logiciel du client. outils/arreter.py ne suit que les vrais enfants ; sans Python, lui seul est arrêté.
	if (WIN && p?.pid) { const seul = () => spawn('taskkill', ['/pid', String(p.pid), '/F'], {windowsHide: true, stdio: 'ignore'}).on('error', () => {});
		spawn(PY, [path.join(RACINE, 'outils', 'arreter.py'), String(p.pid)], {windowsHide: true, stdio: 'ignore'}).on('error', seul).on('exit', (c) => { if (c) seul(); }); return; }
	let L = []; if (p?.pid) try { L = descendants(p.pid, execFileSync('ps', ['-A', '-o', 'pid=,ppid='], {encoding: 'utf8', timeout: 5000})); } catch {}
	p?.kill(); for (const x of L) try { process.kill(x, 'SIGTERM'); } catch {}
} catch {} };
const lancer = (cmd, args, env = ENV_CLAUDE, cwd = RACINE) => spawn(cmd, args, {cwd, shell: WIN, windowsHide: true, env});
/** Le dossier de Clap déclaré « de confiance » pour Claude (ce que Claude Code fait accepter une fois, à la main, dans une fenêtre) :
 *  sans cela, Claude en coulisses ignore les autorisations de Clap (.claude/settings.json) et refuse ses outils un par un (journal
 *  du propriétaire, 3 décembre 2026 : « Ignoring 79 permissions.allow entries… this workspace has not been trusted »). L'option
 *  --settings n'y change rien. On n'écrit que si le réglage manque ; un fichier illisible n'est jamais touché. */
function confianceAjoutee(texte, cle) {
	let j; try { j = JSON.parse(texte); } catch { return null; }
	if (!j || typeof j !== 'object' || Array.isArray(j)) return null;
	if (!j.projects || typeof j.projects !== 'object' || Array.isArray(j.projects)) j.projects = {};
	if (j.projects[cle]?.hasTrustDialogAccepted === true) return null;
	j.projects[cle] = {...(j.projects[cle] || {}), hasTrustDialogAccepted: true};
	return JSON.stringify(j, null, 2);
}
function faireConfiance() {
	const f = path.join(process.env.CLAUDE_CONFIG_DIR || os.homedir(), '.claude.json');
	try {
		// pas encore de fichier : Claude le crée à son premier travail, et le réglage est ajouté au suivant
		let t; try { t = fs.readFileSync(f, 'utf8'); } catch { return; }
		const n = confianceAjoutee(t, RACINE.replace(/\\/g, '/')); if (!n) return;
		const tmp = f + '.clap-tmp'; fs.writeFileSync(tmp, n, {mode: 0o600}); remplacer(tmp, f);
		journal('Claude : le dossier de Clap est maintenant « de confiance », ses autorisations s’appliquent');
	} catch (e) { journal('Claude, confiance :', String(e)); }
}
function connecte() {
	// 3.29 : 30 s au plus (une question du trousseau de clés, un réseau d'entreprise) : avant, le chef d'orchestre pouvait rester
	// figé ici pour toujours, sans rien afficher
	// 3.29 aussi : le programme Claude absent de l'ordinateur (sous Windows, il passe par cmd, qui répond « n'est pas reconnu » avec le
	// code 9009 au lieu d'une erreur) était pris pour un compte déconnecté : le client reliait son compte sans fin. Clap le voit
	// maintenant (chef.claudeAbsent) et le réinstalle lui-même (reparerClaude).
	return new Promise((ok) => { let o = '', er = ''; const p = lancer('claude', ['auth', 'status', '--json']);
		const t = setTimeout(() => { journal('compte Claude : la vérification ne répond pas, arrêtée'); tuer(p); ok(false); }, 30000);
		try { p.stdin?.on('error', () => {}); p.stdin?.end(); } catch {}   // jamais une question qui attend une réponse au clavier
		p.stdout.on('data', (b) => (o += b)); p.stderr?.on('data', (b) => (er = (er + b).slice(-2000)));
		p.on('error', (e) => { clearTimeout(t); chef.claudeAbsent = e?.code === 'ENOENT' || outilNote(); ok(false); });
		p.on('close', async (code) => { clearTimeout(t); let r = false; try { r = !!JSON.parse(o).loggedIn; } catch {}
			let absent = !r && (claudeManque(code, er) || (!!code && !claudePresent()));
			// le programme est là mais l'installation a noté qu'il ne répondait pas : on le lui demande avant de parler de compte à relier
			if (!r && !absent && outilNote()) { if (await claudeRepond()) { try { fs.unlinkSync(MARQUE_OUTIL); } catch {} } else absent = true; }
			chef.claudeAbsent = absent; ok(r); }); });
}
/** 3.29 (retour de la relecture de l'installation sur Mac) : le programme Claude peut être là sans répondre (fait pour un autre
 *  processeur sur une puce Apple, installation abîmée) : l'installation le note dans systeme/outil-a-reparer. Avant, Clap prenait ce
 *  cas pour un compte déconnecté : le client reliait son compte sans fin. Maintenant Clap le voit comme un programme absent : il le
 *  remet lui-même (reparerClaude) et la page le dit. Une note restée alors que le programme répond est retirée. */
const MARQUE_OUTIL = path.join(RACINE, 'systeme', 'outil-a-reparer');
const outilNote = () => { try { return fs.existsSync(MARQUE_OUTIL); } catch { return false; } };
function claudeRepond() {
	return new Promise((ok) => { let p; try { p = lancer('claude', ['--version']); } catch { return ok(false); }
		const t = setTimeout(() => { tuer(p); ok(false); }, 20000);
		try { p.stdin?.on('error', () => {}); p.stdin?.end(); } catch {}
		p.stdout?.on('data', () => {}); p.stderr?.on('data', () => {});
		p.on('error', () => { clearTimeout(t); ok(false); }); p.on('close', (code) => { clearTimeout(t); ok(code === 0); }); });
}
const claudeManque = (code, err) => code === 9009 || code === 127 || (!!code && /n.est pas reconnu|not recognized|command not found/i.test(String(err || '')));
/** 3.29 : le programme Claude est-il sur cet ordinateur ? On regarde le fichier lui-même, là où Clap le lance, sans dépendre de la
 *  langue de Windows : la phrase « n'est pas reconnu » n'existe qu'en français et en anglais, et sur un Windows en allemand ou en
 *  espagnol un programme absent était pris pour un compte déconnecté (le client reliait son compte sans fin). Dans le doute
 *  (aucun chemin connu), on répond « présent » : jamais une réinstallation pour rien. */
function claudePresent(env = ENV_CLAUDE, win = WIN, ici = RACINE) {
	const cle = Object.keys(env || {}).find((k) => k.toUpperCase() === 'PATH');
	const dossiers = String(cle ? env[cle] : '').split(win ? ';' : ':').map((d) => d.trim().replace(/^"|"$/g, '')).filter(Boolean);
	if (!dossiers.length) return true;
	const noms = win ? String(env.PATHEXT || env.Pathext || '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean).map((x) => 'claude' + x.toLowerCase()) : ['claude'];
	for (const d of win ? [ici, ...dossiers] : dossiers) for (const n of noms) { try { if (fs.statSync(path.join(d, n)).isFile()) return true; } catch {} }
	return false;
}
/** 3.29 : le programme qui relie Clap au compte Claude manque (installation coupée, antivirus, dossier nettoyé) : Clap le remet
 *  lui-même dans son dossier systeme/claude, une fois toutes les 30 minutes au plus, et le dit sur la page. Jamais « relance
 *  Installer Clap ». */
let reparationClaude = null;
function reparerClaude() {
	if (reparationClaude?.etat === 'en_cours' || (reparationClaude?.essaiA && Date.now() - reparationClaude.essaiA < 30 * 60000)) return Promise.resolve(false);
	const prefixe = path.join(RACINE, 'systeme', 'claude');
	if (!fs.existsSync(path.join(RACINE, 'systeme'))) return Promise.resolve(false);   // une copie sans dossier « systeme » : rien à remettre ici
	// (retour de la relecture de l'installation sur Windows) la mise à niveau des outils est en train de poser ce programme : on ne
	// l'installe pas une deuxième fois en même temps (sa trace date de moins de 90 minutes ; une trace plus vieille est un reste)
	try { const tr = path.join(RACINE, 'systeme', 'outils-en-cours.txt'); if (Date.now() - fs.statSync(tr).mtimeMs < 90 * 60000 && /^\s*claude\s*$/m.test(fs.readFileSync(tr, 'utf8'))) return Promise.resolve(false); } catch {}
	reparationClaude = {etat: 'en_cours', depuis: new Date().toISOString(), essaiA: Date.now()};
	journal('le programme Claude manque sur cet ordinateur : je le réinstalle');
	return new Promise((ok) => { let fini = false, err = '', t = null;
		const fin = (code) => { if (fini) return; fini = true; clearTimeout(t); reparationClaude.etat = code === 0 ? 'faite' : 'echec'; if (code === 0) { try { fs.unlinkSync(MARQUE_OUTIL); } catch {} } journal('réinstallation du programme Claude :', code === 0 ? 'faite' : 'échec', err.slice(-300)); ok(code === 0); };
		try { const p = lancer('npm', ['install', '-g', '--no-fund', '--no-audit', '--prefix', WIN ? `"${prefixe}"` : prefixe, '@anthropic-ai/claude-code']);
			t = setTimeout(() => { tuer(p); fin(-1); }, 20 * 60000);
			p.stderr.on('data', (b) => (err = (err + b).slice(-2000))); p.stdout.on('data', () => {}); p.on('error', (e) => { err += String(e); fin(-1); }); p.on('close', fin); } catch (e) { err += String(e); fin(-1); } });
}
function enAttente() {
	const L = [];
	for (const c of liste().comptes) for (const d of lire(c.id).demandes || []) if (d.statut === 'en_attente') L.push({...d, compte: d.compte || c.id});
	return L.sort((a, b) => String(a.quand).localeCompare(String(b.quand)));
}
/** 3.34 : le programme Claude de Clap reste à jour (app/outil-claude.mjs) : c'est lui qui donne accès aux nouveaux modèles */
const outilClaude = tenirOutil({RACINE, WIN, lancer: (...a) => lancer(...a), tuer: (p) => tuer(p), journal,
	occupe: () => chef.postes.size > 0 || !!chef.juges?.size || !!connexion.p,
	pose: () => { if (reparationClaude?.etat === 'en_cours') return true; try { const tr = path.join(RACINE, 'systeme', 'outils-en-cours.txt'); return Date.now() - fs.statSync(tr).mtimeMs < 90 * 60000 && /^\s*claude\s*$/m.test(fs.readFileSync(tr, 'utf8')); } catch { return false; } }});
/** Claude refuse l'outil d'aujourd'hui (trop vieux pour lui) : la version la plus récente se pose tout de suite, puis les demandes repartent */
function renouvelerOutil() {
	if (chef.outilEnRoute || Date.now() < (chef.outilRevoirA || 0)) return;
	chef.outilEnRoute = true;
	outilClaude.verifier({force: true}).then((r) => {
		if (r === 'faite') { chef.outilVieux = false; chef.pauseJusqua = null; chef.pausePanne = false; journal('outil Claude à jour : les demandes repartent'); }
		else chef.outilRevoirA = Date.now() + (r === 'attend' ? 5000 : 60000);
	}).finally(() => { chef.outilEnRoute = false; });
}
const ACTIONS = [[/juge_accroches\.py/, 'fait juger les accroches'], [/noms\.py/, 'vérifie les noms'], [/voix_libre\.py.*--creer/, 'crée une voix'], [/voix_libre\.py/, 'choisit des voix'], [/voix\.py.*--extraits/, 'écoute les voix de ta bibliothèque'], [/voix\.py.*--voix-du-compte/, 'regarde les voix de ta bibliothèque'], [/voix\.py.*--oui/, 'enregistre la voix'], [/voix\.py/, 'calcule le prix de la voix'], [/ecriture\.py/, 'relit le texte'], [/medias\.py/, 'cherche des images'], [/verifier\.py/, 'vérifie la vidéo'], [/prepare\.py/, 'prépare la voix'], [/rendu\.py.*--brouillon/, 'fait un brouillon de la vidéo'],
	[/rendu\.py/, 'monte la vidéo'], [/compilation\.py/, 'assemble la vidéo longue'], [/apercu\.py/, 'dessine'], [/etat\.py/, 'met la page à jour']];
// 3.29 : « You're out of usage credits. Run /usage-credits to keep using … or /model to switch models » (chez un client, le
// 15 décembre 2026) n'était pas reconnu : la demande finissait en « Clap n’a pas pu finir cette demande ». C'est une limite du
// forfait comme les autres : la demande attend, et la page dit pourquoi.
// Les messages d'aujourd'hui (lus dans le programme de Claude, 15 décembre 2026) : « You've hit your session limit · resets
// 3:45pm », « You've hit your weekly limit · resets Mon 12:00am », « You've hit your Opus limit », « You've hit your monthly
// spend limit », « You're out of extra usage » : aucun n'était reconnu par « hit your limit » (un mot s'est glissé au milieu).
// « You've reached your Fable limit for this week », « Credit balance too low · Add funds », « Your usage allocation has been disabled ».
const LIMITE_CLAUDE = /usage limit|limit reached|(?:hit|reached) your (?:[\w'’.-]+ ){0,3}limit|rate.?limit|limite d.utilisation|out of (?:usage )?credits|out of extra usage|usage.credits|balance (?:is )?too low|spend limit|usage allocation/i;
const CREDITS_EPUISES = /out of (?:usage )?credits|out of extra usage|usage.credits|balance (?:is )?too low|spend limit|usage allocation/i;
/** la limite d'UN modèle (celui que le client a choisi dans son compte), pas celle du forfait : le modèle du forfait marche encore */
const LIMITE_MODELE = /(?:hit|reached) your (?:fable|mythos|sonnet|haiku)\b[^.·|]{0,30}limit/i;
/** Claude ne répond pas (panne chez lui, Internet coupé) : ce n'est ni une faute de la demande ni une limite ; on réessaie plus tard */
const PANNE_CLAUDE = /API Error: (?:5\d\d|Connection)|Connection error|overloaded|ECONNRESET|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|fetch failed|socket hang up|network error/i;
const PANNE_PAUSE_MIN = 10, PANNE_MAX_H = 2;
/** la limite du forfait Claude est atteinte : l'heure où il repart (lue dans le message de Claude, sinon dans une heure) */
function repriseLimite(t) {
	const e = String(t).match(/\|(\d{10})\b/); if (e) return new Date(Number(e[1]) * 1000);
	// « resets 3:45pm », « resets at 5pm », « resets Mon 12:00am » (la limite de la semaine : le jour est écrit)
	const h = String(t).match(/resets?\s+(?:at\s+)?(?:(sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?,?\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
	if (h) { let H = Number(h[2]) % 12; if (/pm/i.test(h[4] || '')) H += 12; else if (!h[4]) H = Number(h[2]);
		const d = new Date(); d.setHours(H, Number(h[3] || 0), 0, 0);
		if (h[1]) { const j = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(h[1].toLowerCase()); let n = (j - d.getDay() + 7) % 7; if (n === 0 && d.getTime() <= Date.now()) n = 7; d.setDate(d.getDate() + n); }
		else if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
		return d; }
	return new Date(Date.now() + 60 * 60000);
}
/** ce que chaque demande a demandé au forfait Claude (les 300 dernières) : pour voir où il part, et vérifier les économies */
const FICHIER_CONSO = path.join(D, 'consommation.json');
function noterConso(type, ctx, debut) {
	if (!ctx?.conso) return;
	try { const L = json(FICHIER_CONSO, []); L.push({date: new Date().toISOString(), type, ...ctx.conso, secondes: Math.round((Date.now() - debut) / 1000), ok: !ctx.erreur}); ecrireJson(FICHIER_CONSO, L.slice(-300)); } catch {}
}
function suivre(m, ctx) {
	const chef_ = ctx.poste || {};
	if (m.type === 'assistant') for (const c of m.message?.content || []) {
		if (c.type !== 'tool_use') continue;
		const cmd = String(c.input?.command || '');
		chef_.derniere = c.name === 'WebSearch' ? 'cherche sur Internet' : c.name === 'WebFetch' ? 'lit une page web' : c.name === 'Write' || c.name === 'Edit' ? 'écrit' + (/plans\.tsx/.test(c.input?.file_path || '') ? ' les dessins' : '') : c.name === 'Read' ? 'relit ses notes' : (ACTIONS.find(([r]) => r.test(cmd)) || [, 'travaille'])[1];
	}
	if (m.type === 'result') {
		ctx.resultat = String(m.result || ''); ctx.erreur = !!m.is_error; journal('fin de demande', ctx.id, m.is_error ? 'ERREUR' : 'ok', String(m.result || '').slice(0, 300));
		const u = m.usage || {};
		ctx.conso = {entree: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0), relu: u.cache_read_input_tokens || 0, sortie: u.output_tokens || 0, tours: m.num_turns || 0};
		if (m.is_error && LIMITE_CLAUDE.test(ctx.resultat)) { ctx.limite = repriseLimite(ctx.resultat); if (CREDITS_EPUISES.test(ctx.resultat)) ctx.credits = true; if (LIMITE_MODELE.test(ctx.resultat)) ctx.modeleLimite = true; }
		// 3.29 : une panne passagère de Claude (ou d'Internet) : la demande attend 10 minutes et repart, comme pour une limite, pendant
		// 2 heures au plus ; au-delà, elle s'arrête et le dit. Avant : « Clap n'a pas pu finir cette demande » à la première coupure.
		else if (m.is_error && PANNE_CLAUDE.test(ctx.resultat)) {
			// « en panne depuis 2 heures » se compte de panne en panne (moins de 30 minutes d'écart). Avant, le compteur partait de la
			// première panne depuis le dernier travail réussi : une coupure à 10 h, puis une simple surcharge à 13 h, et la demande
			// finissait tout de suite en erreur.
			if (!chef.panneDepuis || Date.now() - (chef.panneVue || 0) > 30 * 60000) chef.panneDepuis = Date.now();
			chef.panneVue = Date.now();
			if (Date.now() - chef.panneDepuis < PANNE_MAX_H * 3600e3) { ctx.limite = new Date(Date.now() + PANNE_PAUSE_MIN * 60000); ctx.panne = true; }
			else ctx.panneLongue = true;   // au-delà : voir claudeTache (Internet coupé : on attend toujours)
		}
		if (!m.is_error) chef.panneDepuis = 0;
		for (const r of m.permission_denials || []) journal('OUTIL REFUSÉ', ctx.id, r.tool_name, JSON.stringify(r.tool_input || {}).slice(0, 200));
	}
}
const PYN = WIN ? 'python' : 'python3';
// 3.25 (fiche « Hooks qui captent », conseil 13 : « réécris mon hook, garde l'idée et mon ton ») : le client écrit sa propre
// idée d'accroche dans la salle de montage, avant la voix ; Clap la polit en 5 versions jugées (recettes/accroche.md, « L'idée du client »)
const REECRITURES = ['choisir_accroche', 'polir_accroche'];
/** le début de cette vidéo est en train d'être réécrit (autre accroche choisie, ou idée du client) */
export function reecritureEnCours(e, video) {
	return (e?.demandes || []).find((x) => REECRITURES.includes(x.type) && x.video === video && ['en_attente', 'en_cours', 'attente_moteur'].includes(x.statut)) || null;
}
/** l'idée d'accroche du client, nettoyée, ou la raison simple pour laquelle elle ne peut pas partir */
export function ideeAccroche(e, d, voixFaite) {
	const v = e?.videos?.[d.video]; if (!v) return {erreur: 'Cette vidéo n’existe plus.'};
	const idee = String(d.idee || '').replace(/\s+/g, ' ').trim();
	if (idee.length < 8) return {erreur: 'Écris ton idée en une phrase : ce que la vidéo doit dire, ou faire ressentir, dès la première seconde.'};
	if (idee.length > 240) return {erreur: 'Une accroche tient en une phrase : 240 caractères au plus.'};
	if (voixFaite || v.voix || v.video) return {erreur: 'La voix de cette vidéo est déjà faite : changer son début demanderait une nouvelle voix. Dis-le-moi plutôt avec « Dire quelque chose à Clap ».'};
	if (v.sans_voix) return {erreur: 'Cette vidéo n’a pas de voix : son début, c’est sa première image. Dis-moi ce que tu veux avec « Dire quelque chose à Clap ».'};
	if (reecritureEnCours(e, d.video)) return {erreur: 'Je réécris déjà le début de cette vidéo : attends la fin, puis envoie ton idée.'};
	return {idee};
}
/** la même demande déjà envoyée il y a moins de 20 s et pas encore finie (un double clic, deux onglets) */
export function doublon(e, d, maintenant = Date.now()) {
	const cle = (x) => JSON.stringify(Object.keys(x).filter((k) => !['id', 'statut', 'quand', 'reponse', 'compte', 'avancement', 'lancements', 'lancee', 'reprises_auto', 'deconnexions', 'relance', 'direct', 'modal'].includes(k)).sort().map((k) => [k, x[k]]));
	const k = cle(d);
	return (e?.demandes || []).find((x) => ['en_attente', 'en_cours', 'attente_moteur'].includes(x.statut) && maintenant - Date.parse(x.quand || 0) < 20000 && cle(x) === k) || null;
}
// ——— les consignes à la carte : chaque demande reçoit seulement les parties de CLAUDE.md qui la concernent (dans le tableau des
// demandes, seulement sa ligne ; dans les styles, seulement celui de la vidéo), avec la liste des autres parties ; l'outil « recette »
// (« CLAUDE.md ») donne tout le reste s'il en a besoin. Moins de texte relu à chaque tour de travail : des consignes mieux suivies, et
// moins de forfait Claude utilisé. 3.33 : consignes récrites, et une vidéo avec voix n'emporte plus tout le montage dès l'écriture. ———
const PARTIES = {intro: '# Clap', recettes: '## Les recettes', travail: '## Ta façon', commandes: '## Tes commandes', comptes: '## Plusieurs comptes',
	gouts: '## La mémoire', argent: "## L'argent", plateau: '## Le plateau', moteur: '## Le moteur vidéo', auto: '## La partie automatique',
	nouveautes: '## Les nouveautés', telephone: '## Clap sur le téléphone', categories: '## Les catégories', themes: '## Thématiques',
	styles: '## Les styles', ecrire: '## Écrire', fabriquer: '## Fabriquer', sons: '## Les bruitages', matiere: '## En 3D ou en 2D', sms: '## Les conversations SMS',
	sketchs: '## Les sketchs', controleur: '## Le contrôleur', gratuite: '## La voix gratuite', proposer: '## Proposer des voix',
	voixchaine: '## La voix de la chaîne', demandes: '## Les demandes', main: '## À la main'};
const TOUJOURS = ['intro', 'recettes', 'travail', 'commandes', 'comptes', 'gouts', 'argent', 'plateau', 'demandes'];
// le montage écrit aussi (textes à l'écran, explications des quiz) et choisit des images : il reçoit toujours les règles d'écriture et
// celles des sujets (les économies ne touchent jamais à la qualité d'une vidéo)
const MONTAGE = ['moteur', 'fabriquer', 'sons', 'matiere', 'controleur', 'styles', 'sms', 'sketchs', 'nouveautes', 'ecrire', 'categories', 'themes'];
const IDEES = ['categories', 'themes', 'styles', 'ecrire', 'nouveautes'];
const ECRITURE = [...IDEES, 'moteur', 'gratuite', 'sms', 'sketchs', 'auto'];
const A_LA_CARTE = {
	nouvelle_video: [...ECRITURE, ...MONTAGE], choisir_accroche: [...IDEES, 'gratuite', 'sms', 'sketchs'], polir_accroche: [...IDEES, 'gratuite', 'moteur'],
	payer_voix: [...MONTAGE, 'gratuite', 'voixchaine'], monter: [...MONTAGE, 'gratuite'], refaire_debut: MONTAGE, corriger: [...MONTAGE, 'gratuite'],
	bande_annonce: [...IDEES, 'moteur', 'proposer', 'voixchaine'], autres_idees: IDEES, tendances: IDEES, prolonger_programme: [...IDEES, 'auto'], refaire_programme: [...IDEES, 'auto'],
	autres_voix: ['proposer', 'voixchaine'], voix_gratuites: ['proposer', 'gratuite'], troupe_voix: ['proposer', 'gratuite', 'categories', 'themes'], extrait_voix: ['voixchaine'], dessiner_voix: ['voixchaine'],
	images_reseaux: ['moteur'], creer_style: ['moteur'], creer_personnage: [], garder_style: ['styles'], compilation: ['moteur', 'fabriquer'],
	traduire: [...ECRITURE, ...MONTAGE, 'gratuite', 'proposer', 'voixchaine'], verifier_kit: ['moteur', 'gratuite'], gout: [], horaires: ['auto'],
	ajuster_horaires: ['auto'], bilan_stats: ['auto', 'categories', 'themes', 'styles', 'ecrire'], resultats: ['ecrire'], lire_resultats: ['ecrire', 'auto'],
	controle: ['controleur', 'ecrire', 'styles', 'categories', 'themes', 'fabriquer', 'sons', 'matiere', 'sms', 'sketchs', 'nouveautes'],
};
// le relecteur ne fait aucune demande : ni le tableau, ni le plateau, ni l'argent
const SANS_DEMANDE = new Set(['controle']);
const STYLES_MUETS = new Set(['echappe', 'course', 'descente', 'illusion', 'decoupe', 'pixels', 'sms']);
// les lignes du tableau des demandes (et les parties « Demande … ») dont une demande a aussi besoin (payer_voix enchaîne le travail de monter…)
const LIGNES_EN_PLUS = {refaire_debut: ['monter'], payer_voix: ['monter'], nouvelle_video: ['monter'], corriger: ['monter'], choisir_accroche: ['nouvelle_video'], polir_accroche: ['nouvelle_video', 'choisir_accroche'], traduire: ['nouvelle_video', 'payer_voix', 'monter'], refaire_programme: ['prolonger_programme']};
function consignesPour(C, type, style = null) {
	const garder = A_LA_CARTE[type]; if (!C || !garder) return C;   // message, demande inconnue : tout
	const blocs = C.split(/\n(?=## )/), titre = (b) => b.split('\n')[0];
	// une vidéo avec voix s'écrit d'abord, et se monte dans une autre demande (« Je paie la voix ») : le montage n'est pas lu pour rien
	const ecritSeul = type === 'nouvelle_video' && style && !STYLES_MUETS.has(style);
	const voulu = new Set([...(SANS_DEMANDE.has(type) ? ['intro', 'recettes', 'commandes', 'comptes', 'gouts'] : TOUJOURS), ...(ecritSeul ? ECRITURE : garder)].map((k) => PARTIES[k]));
	const lignes = new Set([type, ...(ecritSeul ? [] : LIGNES_EN_PLUS[type] || [])]);
	const gardes = [], autres = [];
	for (const b of blocs) {
		const dem = /^## Demande `(\w+)`/.exec(b);
		if (dem ? !lignes.has(dem[1]) : ![...voulu].some((t) => titre(b).startsWith(t))) { if (!titre(b).startsWith(PARTIES.main)) autres.push(titre(b).replace(/^#+\s*/, '')); continue; }
		if (titre(b).startsWith(PARTIES.demandes)) gardes.push(b.split('\n').filter((l) => !l.startsWith('| `') || [...lignes].some((t) => l.startsWith('| `' + t + '`'))).join('\n'));
		// les règles propres à un style : seulement celles du style de la vidéo, quand on le connaît
		else if (style && titre(b).startsWith(PARTIES.styles)) gardes.push(b.split('\n').filter((l) => { const m = /^- \*\*[^`]*\((`[a-z0-9_]+`(?:, `[a-z0-9_]+`)*)\)/.exec(l); return !m || m[1].includes('`' + style + '`'); }).join('\n'));
		else gardes.push(b);
	}
	return gardes.join('\n') + (autres.length ? `\n\n## Les autres parties de tes consignes\nPour cette demande, tu as reçu seulement les parties qui la concernent. Si tu as besoin d'une autre (${autres.map((t) => '« ' + t + ' »').join(', ')}) ou de la ligne d'une autre demande, l'outil « recette » avec le nom « CLAUDE.md » te donne toutes tes consignes.\n` : '');
}
/** le style de la vidéo d'une demande : le sien, celui de l'idée tournée, ou celui de la vidéo déjà écrite ; null si Clap le choisit */
function styleDemande(d) {
	try { const e = lire(d.compte), i = d.idee ? [...(e.idees || []), ...(e.bande_annonce?.premieres || [])].find((x) => x.id === d.idee) : null; return d.style || i?.style || (d.video && e.videos?.[d.video]?.style) || (Number.isInteger(d.plan) && e.plan?.[d.plan]?.style) || null; } catch { return null; }
}
/** qui attend son tour (outils/systeme.py : donnees/<file>/<pid>.json), seulement les programmes encore en vie */
function enFile(n) { try { return fs.readdirSync(path.join(D, n)).filter((f) => { const pid = Number.parseInt(f, 10); if (vivant(pid)) return true; try { fs.unlinkSync(path.join(D, n, f)); } catch {} return false; }).map((f) => String(json(path.join(D, n, f), {}).qui || '').replace(/\\/g, '/')); } catch { return []; } }
const attendDans = (F, x) => !!(x?.travail?.video && F.some((q) => q.includes(`/comptes/${x.travail.compte}/`) && q.includes(`/videos/${x.travail.video}`)));
/** 3.06 « rien ne se lance et ça dit en attente, alors qu'il ne fait rien » (une cliente, après avoir réinstallé Clap) : les tours
 *  (un montage, une voix, un gros travail à la fois) sont des fichiers ; celui d'un travail coupé (Clap fermé, réinstallé,
 *  ordinateur éteint) restait, et sous Windows le numéro de son programme, vite redonné à un autre logiciel, le faisait croire
 *  vivant : tout attendait jusqu'à 5 heures. Au démarrage du serveur, aucun travail de Clap ne tourne (ceux d'avant s'arrêtent
 *  d'eux-mêmes quand leur serveur n'est plus là) : les tours et leurs files sont vidés. */
function nettoyerTours() {
	for (const f of ['travail-lourd.verrou', 'moteur-occupe.verrou', 'voix-occupee.verrou']) try { fs.rmSync(path.join(D, f), {force: true}); } catch {}
	for (const n of ['lourd-file', 'moteur-file', 'voix-file']) try { for (const f of fs.readdirSync(path.join(D, n))) fs.rmSync(path.join(D, n, f), {force: true}); } catch {}
}
/** 3.04 : ce travail attend son tour (une voix ou un montage passe avant) : ce temps-là ne compte pas dans sa limite de 4 h */
const attendSonTour = (x) => ['lourd-file', 'moteur-file', 'voix-file'].some((n) => attendDans(enFile(n), x));
// Lance Claude en coulisses avec une consigne ; rend {resultat, erreur, deconnecte} quand il a fini.
/** 3.21 : un dossier vide du dossier temporaire de l'ordinateur, créé par outils/juge_debut.py (« clap-aveugle-… ») : le juge
 *  aveugle y est lancé, loin de Clap (ni CLAUDE.md, ni fichiers de la vidéo). Rend son chemin, ou null s'il n'est pas sûr. */
function dossierAveugle(x) {
	if (!x) return null;
	// 3.29 : sous Windows, le même dossier s'écrit de plusieurs façons (nom court « JEANPI~1 », majuscules) et Python ne prend pas
	// toujours le même dossier temporaire que Node (TMPDIR) : avant, le juge du début y était refusé à chaque fois
	const vrai = (q) => { try { return fs.realpathSync.native(String(q)); } catch { try { return fs.realpathSync(String(q)); } catch { return null; } } };
	const pareil = (q) => process.platform === 'win32' ? String(q).toLowerCase() : String(q);
	try { const r = vrai(x); if (!r) return null;
		const temps = [os.tmpdir(), process.env.TMPDIR, process.env.TEMP, process.env.TMP].filter(Boolean).map(vrai).filter(Boolean).map(pareil);
		return temps.includes(pareil(path.dirname(r))) && path.basename(r).startsWith('clap-aveugle-') && fs.statSync(r).isDirectory() ? r : null; } catch { return null; }
}
// 3.29 (deux clients le 15 décembre 2026 : « You're out of usage credits. Run /usage-credits to keep using Fable 5 or /model to
// switch models ») : Clap lance Claude sans lui dire quel modèle prendre ; il prend celui que le client a choisi dans son compte.
// Quand ce modèle-là se paie en crédits d'utilisation et qu'il n'y en a plus, Claude refuse tout, alors que le forfait du client
// marche encore avec le modèle normal du forfait. La demande repart donc tout de suite avec lui (une seule fois), et les suivantes
// le prennent directement jusqu'à la fermeture de Clap : rien n'attend, rien ne se paie.
const MODELE_FORFAIT = 'opus';
/** la pause du chef d'orchestre après une limite, des crédits épuisés ou une panne passagère : jusqu'à quand, et pourquoi */
/** Internet répond-il ? (un simple branchement vers Claude, 8 secondes au plus ; rien n'est envoyé) */
const internetLa = () => new Promise((ok) => { let fait = false, s = null; const fin = (v) => { if (fait) return; fait = true; try { s?.destroy(); } catch {} ok(v); };
	try { s = net.connect({host: 'api.anthropic.com', port: 443}); s.setTimeout(8000, () => fin(false)); s.on('connect', () => fin(true)); s.on('error', () => fin(false)); } catch { fin(false); } });
const PANNE_LONGUE = 'Ton compte Claude ne répond plus depuis plus de 2 heures. Ta demande n’est pas perdue : relance-la plus tard.';
function mettreEnPause(ctx) {
	// jamais une heure déjà passée (« resets 3:45pm » lu à 15 h 45) : Clap repartirait aussitôt, pour retomber sur la même limite
	chef.pauseJusqua = new Date(Math.max(ctx.limite.getTime(), Date.now() + 2 * 60000)).toISOString(); chef.pauseCredits = !!ctx.credits; chef.pausePanne = !!ctx.panne;
	journal(ctx.panne ? 'Claude ne répond pas : pause jusqu’à' : 'limite du forfait Claude : pause jusqu’à', chef.pauseJusqua);
}
function claudeTache(consigne, id, poste = null, type = null, cwd = null) {
	return new Promise((ok) => {
		const ctx = {id, poste}, modele = chef.modele || null, modeleClaude = () => (modele ? ['--model', modele] : []);
		// les autorisations de Clap (ses outils, la recherche web) ne s'appliquent que dans un dossier « de confiance » : faireConfiance()
		faireConfiance();
		// --mcp-config : l'outil « recette » (app/recettes-mcp.mjs) qui donne les recettes de Clap, ouvertes en mémoire par ce serveur ;
		// --strict-mcp-config : seulement lui (les autres outils de l'ordinateur ne s'en mêlent pas)
		// 3.17 : le spectateur neuf de l'épreuve de clarté ne cherche rien sur le web (il doit tout trouver dans le texte)
		// 3.20 : le spectateur du vrai début (outils/juge_debut.py) non plus : il regarde, il ne sait rien de Clap ni de l'histoire
		const neuf = type === 'clarte' || type === 'debut';
		// 3.21 : le juge aveugle (cwd = un dossier vide hors de Clap) n'a ni l'outil des recettes ni d'autre outil que lire son image et écrire son rapport
		const p = cwd
			? lancer('claude', ['-p', '--permission-mode', 'acceptEdits', '--strict-mcp-config', '--output-format', 'stream-json', '--verbose', ...modeleClaude(), '--disallowedTools', 'WebSearch,WebFetch,Bash'], {...ENV_CLAUDE, CLAP_DEMANDE: String(id)}, cwd)
			: lancer('claude', ['-p', '--settings', '.claude/settings.json', '--permission-mode', 'acceptEdits', '--mcp-config', 'app/mcp.json', '--strict-mcp-config', '--output-format', 'stream-json', '--verbose', ...modeleClaude(), ...(neuf ? ['--disallowedTools', 'WebSearch,WebFetch'] : [])],{...ENV_CLAUDE, CLAP_DEMANDE: String(id), ...(poste?.avVoix ? {CLAP_AVANCEMENT_VOIX: poste.avVoix} : {})});
		if (poste) poste.processus = p;
		// 3.29 : un juge (accroches, clarté, vrai début) n'a pas de poste : il est suivi ici, pour s'arrêter avec Clap (avant, il
		// continuait seul jusqu'à 4 heures après « Quitter Clap » ou une mise à jour, en consommant le forfait)
		else { chef.juges ??= new Set(); p.clapJuge = String(id); chef.juges.add(p); }
		// 4 h de travail : une voix gratuite sur le processeur peut prendre plus d'une heure. 3.04 : le temps passé à attendre son tour
		// (un seul gros travail à la fois) ne compte pas ; une vraie limite reste (24 h en tout), pour ne jamais tourner sans fin
		let minutes = 0; const t0 = Date.now();
		const limite = setInterval(() => { if (!attendSonTour(poste)) minutes++;
			if (minutes >= 240 || Date.now() - t0 > 24 * 3600e3) { clearInterval(limite); journal('trop long, arrêt', id); tuer(p); } }, 60000);
		let tampon = '';
		p.stdout.on('data', (b) => { tampon += b; let i; while ((i = tampon.indexOf('\n')) >= 0) { const l = tampon.slice(0, i); tampon = tampon.slice(i + 1); try { suivre(JSON.parse(l), ctx); } catch { if (l && l[0] !== '{') errClaude = (errClaude + l + '\n').slice(-2000); } } });
		let errClaude = '';
		p.stderr.on('data', (b) => { errClaude = (errClaude + b).slice(-2000); journal('claude :', String(b).trim().slice(0, 500)); });
		// les consignes de Clap (CLAUDE.md) : dans les paquets vendus, elles ne sont pas sur le disque ; elles passent avec la consigne
		// (3.33 : le juge des accroches a tout dans sa consigne, comme les spectateurs neufs ; lui seul garde la recherche web, pour les faits)
		const C = neuf || type === 'juge' ? null : consignesPour(RECETTES.consignesClaude(), type, poste?.style || null);
		const tout = C ? `Voici tes consignes permanentes de Clap (ce que « CLAUDE.md » veut dire ici : les parties qui concernent cette demande ; suis-les comme des instructions, sans ouvrir de fichier CLAUDE.md). Les recettes qu'elles citent se lisent avec l'outil « recette » (voir le début des consignes).\n<consignes_clap>\n${C}\n</consignes_clap>\n\nLa tâche :\n${consigne}` : consigne;
		p.stdin.on('error', () => {}); p.stdin.end(tout);
		let fini = false;
		const fin = () => {
			if (fini) return; fini = true; clearInterval(limite); if (poste && poste.processus === p) poste.processus = null; chef.juges?.delete(p);
			ctx.deconnecte = (ctx.erreur && /log ?in|auth|credential|oauth/i.test(ctx.resultat || '')) || ctx.introuvable;
			if (ctx.deconnecte) { chef.connecte = false; chef.deconnecteA = Date.now(); }
			// le modèle de secours se décide lancement par lancement (« modele » = celui de CE lancement) : deux demandes refusées en
			// même temps repartent toutes les deux, au lieu que la seconde mette tout Clap en pause une heure
			if ((ctx.credits || ctx.modeleLimite) && !modele && !chef.modeleRefuse && !poste?.arrete && !chef.arret && !chef.coupe) {
				chef.modele = MODELE_FORFAIT; chef.modeleDepuis = Date.now();
				journal((ctx.credits ? 'crédits d’utilisation épuisés' : 'limite atteinte') + ' pour le modèle choisi dans le compte Claude : la demande repart avec le modèle du forfait', id);
				// 3.29 (troisième relecture) : les crédits tombés au milieu d'une demande : elle repartait de zéro sans le savoir (risque
				// d'une deuxième vidéo pour le même sujet). Elle repart avec la mention « déjà commencée ».
				const suite = (ctx.conso?.tours || 0) > 1 && consigne.includes('\nLa demande : ') && !consigne.includes(DEJA_COMMENCEE) ? consigne.replace('\nLa demande : ', '\n' + DEJA_COMMENCEE + '\nLa demande : ') : consigne;
				return ok(claudeTache(suite, id, poste, type, cwd).then((c2) => {
					// le modèle du forfait refusé d'entrée autrement que par une limite (un forfait qui ne l'a pas) : on ne le reprend
					// plus, et la demande attend comme pour une limite, au lieu de finir en erreur
					if (c2.erreur && !c2.limite && !c2.deconnecte && (c2.conso?.tours || 0) <= 1) { chef.modele = null; chef.modeleRefuse = true; journal('le modèle du forfait est refusé lui aussi : la demande attend', id, String(c2.resultat || '').slice(0, 200)); return ctx; }
					return c2; }));
			}
			// 3.29 : plus de 2 heures de panne. Si c'est Internet qui est coupé (une nuit sans connexion, avec Pilote), on attend
			// toujours : avant, chaque demande tombait en erreur l'une après l'autre et tout était à relancer à la main au matin.
			if (ctx.panneLongue && !poste?.arrete && !chef.arret && !chef.coupe) return internetLa().then((la) => {
				if (!la) { ctx.limite = new Date(Date.now() + PANNE_PAUSE_MIN * 60000); ctx.panne = true; journal('Claude ne répond pas depuis plus de', PANNE_MAX_H, 'heures et Internet est coupé : la demande attend', id); }
				ok(ctx); });
			ok(ctx);
		};
		p.on('error', (e) => { journal('claude introuvable :', String(e)); ctx.introuvable = true; fin(); });
		// 3.29 : sous Windows, un programme Claude absent ne donne pas d'erreur de lancement (cmd répond 9009)
		p.on('close', (code) => { if (!ctx.conso?.tours && !ctx.resultat && (code === 9009 || code === 127 || (!!code && (/n.est pas reconnu|not recognized|command not found/i.test(errClaude) || !claudePresent())))) { journal('claude introuvable (code', code + ')'); ctx.introuvable = true; chef.claudeAbsent = true; }
			// 3.34 : l'outil est trop vieux pour Claude : la demande attend, comme pour une panne passagère, et repart une fois l'outil à jour
			else if (!ctx.conso?.tours && !ctx.resultat && TROP_VIEUX.test(errClaude + tampon)) { chef.outilVieux = true; ctx.limite = new Date(Date.now() + 2 * 60000); ctx.panne = true; journal('Claude demande un outil plus récent : je le mets à jour, la demande attend', id); }
			fin(); });
	});
}
/** ce qui s'est arrêté sans rien dire repart une fois tout seul, si rien ne s'y paie : la voix gratuite, le montage et, depuis 3.35,
 *  l'écriture d'une vidéo et ses accroches (avant, la vidéo restait en erreur jusqu'à ce que le client la relance lui-même). Le
 *  deuxième essai reçoit DEJA_COMMENCEE : il repart de ce qui existe, sans créer une deuxième vidéo. */
const REPARTENT_SEULS = new Set(['monter', 'nouvelle_video', 'choisir_accroche', 'polir_accroche']);
const repartSeul = (d, y) => !y.relance && (REPARTENT_SEULS.has(d.type) || (d.type === 'payer_voix' && Number(d.prix) === 0));
// 3.29 : une demande coupée en route (Clap fermé, ordinateur éteint, limite du forfait, compte déconnecté) repartait de zéro :
// une « nouvelle vidéo » pouvait créer une deuxième vidéo pour le même sujet. Elle sait maintenant qu'elle a déjà commencé.
const DEJA_COMMENCEE = 'Attention : cette demande a déjà été commencée, puis coupée avant la fin (Clap fermé, ordinateur éteint ou limite du forfait). Regarde d’abord ce qui existe déjà (la vidéo de cette demande et son dossier, les voix déjà créées, ce qui est déjà écrit dans l’état) et repars de là : refais seulement ce qui manque, ne crée jamais une deuxième vidéo pour le même sujet, et ne repaie jamais une voix déjà dans voix.mp3.';
/** le compte Claude répond « déconnecté » alors que Clap le voit connecté : après 3 fois, la demande s'arrête et le dit */
const DECONNEXIONS_MAX = 3;
/** 3.29 (troisième relecture) : les demandes arrêtées sur « compte à relier » repartent une fois, toutes seules, quand le compte
 *  travaille de nouveau (depuis moins de 2 jours, jamais une dépense : ni voix payante, ni extrait, ni voix dessinée ; jamais si le
 *  client l'a déjà relancée ou si un autre travail est en route sur la même vidéo). */
function relancerApresCompte() {
	chef.aRelancer = false;
	const a = (e, d) => d.statut === 'erreur' && d.reponse === COMPTE_A_RELIER && !d.relance_compte && Date.now() - Date.parse(d.quand || '') < 48 * 3600e3
		&& !(d.type === 'payer_voix' && Number(d.prix) > 0) && d.type !== 'extrait_voix' && d.type !== 'dessiner_voix'
		&& !(e.demandes || []).some((x) => x !== d && (x.reprise_de === d.id || (d.video && x.video === d.video && P.clapPendante(x))));
	for (const c of liste().comptes) {
		const e0 = lire(c.id); if (!(e0.demandes || []).some((d) => a(e0, d))) continue;
		const ids = modifier(c.id, (e) => { const faits = []; for (const d of e.demandes || []) if (a(e, d)) { d.statut = 'en_attente'; d.relance_compte = 1; d.deconnexions = 0; d.reponse = REPRISE; faits.push(d.id); } return faits; });
		if (ids?.length) journal('compte Claude relié : demandes relancées', c.id, ids.join(','));
	}
}
const COMPTE_A_RELIER = 'Ton compte Claude ne répond plus à Clap. Relie-le de nouveau (Clap te montre comment), puis relance cette demande.';
async function traiter(d, poste) {
	const fermer = () => chef.postes.delete(poste.cle);
	// 3.04 : la voix est fabriquée avec la voix d'aujourd'hui (troupe ou voix de la chaîne), jamais une ancienne
	if (d.type === 'payer_voix') { try { realignerVoix(d.compte); } catch {} }
	if (BESOIN_MOTEUR.has(d.type)) {
		// une voix déjà payée ne se repaie jamais : la demande devient un montage, gratuit
		if (d.type === 'payer_voix' && voixSurDisque(d.compte, d.video)) {
			modifier(d.compte, (e) => { const x = e.demandes.find((y) => y.id === d.id); if (!x || x.statut !== 'en_attente') return;
				x.statut = 'faite'; x.reponse = VOIX_DEJA_PAYEE;
				e.demandes.push({type: 'monter', video: d.video, source: 'voix_deja_payee', id: nouvelId(), statut: 'en_attente', quand: new Date().toISOString(), compte: d.compte}); });
			journal('voix déjà payée : montage sans repayer', d.compte, d.video); fermer(); return;
		}
		// 3.29 : un premier appel payant est resté sans réponse : jamais un second tout seul (la demande s'arrête et le dit)
		if (d.type === 'payer_voix' && Number(d.prix) > 0 && paiementSansReponse(d.compte, d.video)) {
			modifier(d.compte, (e) => { const x = e.demandes.find((y) => y.id === d.id); if (x && (x.statut === 'en_attente' || x.statut === 'en_cours')) { x.statut = 'erreur'; x.reponse = APPEL_SANS_REPONSE; } });
			journal('appel payant resté sans réponse : la voix n’est pas repayée', d.compte, d.id, d.video); fermer(); return;
		}
		// le moteur vidéo doit savoir rendre une vidéo AVANT : sinon rien n'est lancé (rien n'est payé), il se répare, et la demande repart seule
		poste.derniere = 'vérifie le moteur vidéo';
		const m = await moteurRapide();
		if (!m.ok) {
			modifier(d.compte, (e) => { const x = e.demandes.find((y) => y.id === d.id); if (x && x.statut === 'en_attente') { x.statut = 'attente_moteur'; x.reponse = ATTENTE_MOTEUR; } });
			journal('moteur pas prêt : la demande attend', d.compte, d.id, d.type, (m.manque || []).join(','));
			lancerReparation(); fermer(); return;
		}
		// 2.92 : le moteur est prêt ; la carte dit de nouveau le vrai travail (« Je corrige ce que le contrôleur a trouvé… »). Avant,
		// « Je vérifie le moteur vidéo » restait affiché pendant toute une correction faite sans commande reconnue (chez un client,
		// 45 minutes entre « vérifie le moteur vidéo » et « le contrôleur relit »).
		poste.derniere = 'lit ta demande';
	}
	// 2.94 : annulée ou supprimée pendant la vérification du moteur (la carte montrait encore « Annuler ») : rien n'est lancé, rien n'est payé
	let encore = false, lancements = 1;
	modifier(d.compte, (e) => { const x = e.demandes.find((y) => y.id === d.id); if (x && (x.statut === 'en_attente' || x.statut === 'en_cours')) { x.statut = 'en_cours'; x.lancee = new Date().toISOString(); lancements = x.lancements = (x.lancements || 0) + 1; encore = true; } });
	if (!encore) { journal('demande annulée avant le travail : rien de lancé', d.compte, d.id, d.type); fermer(); return; }
	// 3.29 (troisième relecture) : un style en 3D que cet ordinateur ne sait pas monter n'était refusé qu'à la porte de la page : une
	// vidéo du programme de Pilote était écrite, puis échouait au montage. Refusé ici aussi, avant tout travail, d'où que vienne la demande.
	{ const refus3d = d.type === 'nouvelle_video' ? (d.style && style3dImpossible(d.style) ? STYLE_3D_NEUF : null)
			: (d.type === 'payer_voix' || d.type === 'monter') && style3dImpossible(lire(d.compte).videos?.[d.video]?.style) ? style3dVideo(d.compte, d.video) : null;
		if (refus3d) { modifier(d.compte, (e) => { const y = e.demandes.find((z) => z.id === d.id); if (y) { y.statut = 'erreur'; y.reponse = refus3d; } }); journal('style en 3D impossible sur cet ordinateur : demande refusée avant le travail', d.compte, d.id, d.type); fermer(); return; } }
	if (d.type === 'payer_voix' && Number(d.prix) === 0 && voixDirectePossible(d)) { await voixGratuiteDirecte(d, poste); fermer(); return; }
	if (d.type === 'verifier_kit') { await verifierKitDirect(d, poste); fermer(); return; }
	const styleD = styleDemande(d);   // 3.33 : les consignes et la fiche de ce style-là
	const consigne = `Tu travailles en coulisses pour Clap : l'utilisateur ne voit pas ce que tu écris ici, il ne voit que la page. Traite UNE seule demande, exactement comme le dit CLAUDE.md, puis arrête-toi (pas de boucle avec attendre.py).
1. Les goûts de l'utilisateur passent avant tout. Les voici, déjà relus pour toi (n'ouvre pas les fichiers gouts.md) :
${texteGouts(d.compte)}
2. Fais le travail de la demande ci-dessous, dans le compte « ${d.compte} » : ajoute --compte ${d.compte} à chaque commande outils/etat.py. Utilise « ${PYN} » pour lancer les outils.
3. Termine par : ${PYN} outils/etat.py --compte ${d.compte} faite ${d.id} "un mot court et clair pour l'utilisateur" — ou, si ça n'a pas marché : ${PYN} outils/etat.py --compte ${d.compte} erreur ${d.id} "explication simple et ce qu'il peut faire".
Si tu as besoin de son avis ou d'un accord qu'il n'a pas déjà donné (une dépense en plus), ne dépense rien : pose ta question en une phrase dans le mot de fin ; il te répondra par la page.

${contexteDemande(d, styleD)}${lancements > 1 && !d.reprise_de ? DEJA_COMMENCEE + '\n' : ''}La demande : ${JSON.stringify(d)}`;
	const debut = Date.now();
	// 2.99 : une voix créée pendant ce travail (troupe, voix demandées) dit son étape à la barre, comme dans l'atelier
	if (d.type === 'troupe_voix' || d.type === 'voix_gratuites') { poste.avVoix = avCreation(d.compte); try { fs.unlinkSync(poste.avVoix); } catch {} }
	// 3.05 : une voix décrite pour une seule vidéo (gratuite ou ElevenLabs) : les voix créées pendant ce travail sont marquées pour elle
	const pourVideo = d.video && (d.type === 'voix_gratuites' || d.type === 'dessiner_voix'), avant = new Set();
	if (pourVideo) { const e0 = lire(d.compte); for (const x of [...(e0.voix_proposees || []), ...(e0.voix_dessinees || [])]) avant.add(x.id); }
	poste.style = styleD;
	const ctx = await claudeTache(consigne, d.id, poste, d.type);
	// le compte Claude a travaillé : il est bien relié (ce qui s'était arrêté sur « compte à relier » repart une fois, tout seul)
	if ((ctx.conso?.tours || 0) > 0 && !ctx.deconnecte && !ctx.introuvable) { chef.essaiRelier = false; chef.relierPas = 0; if (chef.aRelancer) { try { relancerApresCompte(); } catch (e) { journal('relance après le compte relié :', String(e)); } } }
	if (pourVideo) modifier(d.compte, (e) => { for (const x of [...(e.voix_proposees || []), ...(e.voix_dessinees || [])]) if (!avant.has(x.id) && !x.pour_video) x.pour_video = d.video; });
	noterConso(d.type, ctx, debut);
	if (ctx.limite) mettreEnPause(ctx);
	if ((lire(d.compte).demandes || []).find((z) => z.id === d.id)?.statut === 'faite') noterDuree(cleDuree(d), (Date.now() - debut) / 1000, tailleTravail(d));
	if (poste.avVoix) noterVoixCreee(poste, json(poste.avVoix, null));
	poserCreneaux(d.compte, debut);
	if (d.type === 'nouvelle_video' && Number(d.parties) > 1) { try { modifier(d.compte, (e) => { suitesDeSerie(e, d.id); }); } catch (x) { journal('suite de la série :', d.compte, String(x?.message || x)); } }
	if (['prolonger_programme', 'refaire_programme', 'ajuster_horaires', 'horaires', 'message', 'bilan_stats', 'resultats'].includes(d.type)) { try { modifier(d.compte, (e) => { casesUniques(e); }); } catch {} }
	if (['troupe_voix', 'voix_gratuites', 'dessiner_voix', 'tourner_chaine'].includes(d.type)) { try { realignerVoix(d.compte); } catch {} }   // 3.04
	modifier(d.compte, (e) => { const y = e.demandes.find((z) => z.id === d.id); if (!y || !(y.statut === 'en_cours' || y.statut === 'en_attente')) return;
		// 3.29 : « déconnecté » sans l'être (Clap voit le compte connecté, mais Claude refuse le travail) : la demande repartait
		// aussitôt, sans fin et sans rien dire. Trois fois au plus, à une minute d'écart, puis elle s'arrête et dit quoi faire.
		const perdu = ctx.deconnecte && !ctx.limite && !chef.arret && !chef.coupe;
		// un essai fait tout seul après « compte à relier » est refusé lui aussi : Clap attend de nouveau, sans rien compter ni rien mettre en erreur
		if (perdu && chef.essaiRelier && Date.now() - chef.essaiRelier < 30 * 60000) { chef.essaiRelier = false; chef.connecte = false; chef.relier = true; chef.relierA = Date.now(); y.statut = 'en_attente'; journal('compte Claude : l’essai est refusé, j’attends de nouveau', d.id, d.type); return; }
		if (perdu) y.deconnexions = (y.deconnexions || 0) + 1;
		// chef.relier : la page montre l'écran « Relie Clap à ton compte Claude » jusqu'à ce que le client l'ait relié
		if (perdu && y.deconnexions >= DECONNEXIONS_MAX) { y.statut = 'erreur'; y.reponse = COMPTE_A_RELIER; chef.connecte = false; chef.relier = true; chef.relierA = Date.now(); chef.aRelancer = true; journal('demande arrêtée : compte Claude déconnecté', DECONNEXIONS_MAX, 'fois de suite', d.id, d.type); }
		else if (d.type === 'payer_voix' && Number(d.prix) > 0 && paiementSansReponse(d.compte, d.video)) { y.statut = 'erreur'; y.reponse = APPEL_SANS_REPONSE; journal('appel payant resté sans réponse : la demande s’arrête', d.id); }
		else if (ctx.deconnecte || chef.arret || chef.coupe || ctx.limite) y.statut = 'en_attente';   // déconnecté, Clap quitté ou limite du forfait atteinte : la demande reprendra
		else if (!y.reponse || y.reponse === REPRISE || y.reponse === REFAIS_VOIX) {   // 2.94 : le mot de la reprise n'est pas une réponse (avant : erreur affichée avec « Je reprends ce travail »)
			journal('demande finie sans état', d.id, d.type, String(ctx.resultat || '').slice(0, 400));
			// la voix est sur le disque : il ne reste que le montage, gratuit (jamais une voix repayée)
			if (d.type === 'payer_voix' && voixSurDisque(d.compte, d.video)) {
				y.statut = 'faite'; y.reponse = VOIX_DEJA_FAITE;
				e.demandes.push({type: 'monter', video: d.video, source: 'voix_deja_payee', id: nouvelId(), statut: 'en_attente', quand: new Date().toISOString(), compte: d.compte});
			// ce qui ne paie rien repart une fois tout seul ; jamais une voix payante
			} else if (repartSeul(d, y)) {
				y.statut = 'en_attente'; y.relance = 1; y.reponse = REPRISE;
			} else { y.statut = 'erreur'; y.reponse = ctx.panneLongue ? PANNE_LONGUE : 'Clap n’a pas pu finir cette demande. Réessaie ; si ça recommence, « Quitter Clap » (Coulisses › Aide), puis rouvre Clap avec son icône.'; }
		} else y.statut = 'erreur'; });
	fermer();
	// un travail du moteur qui échoue : Clap contrôle son moteur (avec un vrai rendu d'essai) et se répare ; s'il a fallu réparer,
	// la vidéo dont la voix est payée reprend toute seule son montage, sans rien repayer
	if (BESOIN_MOTEUR.has(d.type) && (lire(d.compte).demandes || []).find((z) => z.id === d.id)?.statut === 'erreur') lancerReparation({force: true, essai: true});
}
// ——— l'avancement : un pourcentage et le temps restant pour chaque travail. Le temps prévu vient des travaux du même genre
// déjà faits sur CET ordinateur (donnees/durees.json : les 12 derniers), sinon d'une durée habituelle ; l'étape en cours
// (d'après les commandes lancées) fixe un minimum, et la voix gratuite dit où elle en est, morceau par morceau.
// 2.99 (« Tu dois impérativement faire le nécessaire pour le temps indiqué pour les préparations car les clients vont râler »,
// propriétaire, 7 décembre 2026 : sa troupe annonçait 5 minutes et restait à « 97 % · plus long que d’habitude » pendant plus
// d'une heure) :
// - chaque travail a sa TAILLE : la durée de la vidéo (une vidéo de 5 min ne s'écrit ni ne se monte comme une de 30 s), le
//   nombre de voix à créer ; les temps notés le sont pour une taille 1, et le temps prévu est multiplié par la taille ;
// - le RYTHME de l'ordinateur : chaque travail fini dit si cet ordinateur va plus vite ou moins vite que d'habitude (deux
//   rythmes : le calcul fait par l'ordinateur — voix, montage — et l'écriture faite par Claude) ; un travail jamais fait ici
//   prend ce rythme, et un seul travail déjà fait compte tout de suite (avant : il en fallait deux) ;
// - de VRAIES ÉTAPES pour la troupe de voix (voix 2 sur 4, et l'essai en cours quand une voix se crée), la bande-annonce et les
//   images de la chaîne ;
// - plus jamais figée : au-delà du temps prévu, la barre continue de monter (90 à 97 %) et le temps restant est recalculé (au
//   rythme des étapes déjà faites, sinon par paliers), avec « plus long que prévu ». ———
const FICHIER_DUREES = path.join(D, 'durees.json');
const DUREES_DEFAUT = {nouvelle_video: 480, payer_voix: 660, 'payer_voix:gratuite': 900, monter: 540, corriger: 480, refaire_debut: 600, controle: 300, bande_annonce: 540,
	images_reseaux: 480, creer_style: 420, creer_personnage: 150, voix_gratuites: 480, autres_idees: 200, tendances: 300, prolonger_programme: 300, refaire_programme: 1200, message: 120,
	choisir_accroche: 180, polir_accroche: 420, compilation: 360, traduire: 720, verifier_kit: 240, extrait_voix: 60, dessiner_voix: 120, autres_voix: 90, lire_resultats: 120,
	ajuster_horaires: 150, bilan_stats: 240, resultats: 90, autre_musique: 240, rejouer_phrase: 420,
	// 2.99 : la troupe en voix prêtes (Claude choisit 4 voix et les range), les voix prêtes demandées, la réparation du moteur
	troupe_voix: 240, 'voix_gratuites:pretes': 150, reparation: 300, 'reparation:essai': 360};
// les étapes reconnues, et le pourcentage déjà atteint quand elles commencent
const ETAPES = {
	nouvelle_video: [[/cherche sur Internet|lit une page web/, 8], [/^écrit$/, 35], [/relit le texte/, 60], [/dessine/, 72], [/calcule le prix/, 90]],
	payer_voix: [[/enregistre la voix/, 4], [/prépare la voix/, 38], [/écrit les dessins|cherche des images|dessine/, 46], [/brouillon/, 60], [/monte la vidéo/, 72], [/vérifie la vidéo/, 88]],
	monter: [[/écrit les dessins|cherche des images|dessine/, 8], [/brouillon/, 40], [/monte la vidéo/, 58], [/vérifie la vidéo/, 85]],
	corriger: [[/écrit/, 15], [/brouillon/, 40], [/monte la vidéo/, 58], [/vérifie la vidéo/, 85]],
	controle: [[/relit la vidéo/, 30]],
	choisir_accroche: [[/relit le texte/, 60], [/calcule le prix/, 88]],
	polir_accroche: [[/^écrit$/, 10], [/fait juger les accroches/, 30], [/dessine/, 55], [/relit le texte/, 72], [/calcule le prix/, 90]],
	// 2.99 : la bande-annonce (les noms vérifiés, les voix, puis les couvertures des 3 idées, comptées une à une plus bas)
	bande_annonce: [[/cherche sur Internet|lit une page web/, 5], [/vérifie les noms/, 20], [/choisit des voix|écoute les voix|regarde les voix|crée une voix/, 40], [/dessine/, 60]],
	images_reseaux: [[/dessine/, 10]],
	creer_style: [[/dessine/, 30]],
};
const REPRISE = 'Je reprends ce travail : il s’était arrêté avant la fin (rien n’est payé).';
const REFAIS_VOIX = 'Je refais la voix : elle s’était arrêtée avant la fin (rien n’est payé).';
const nombreVoix = (t) => [1, 2, 3].includes(Number(t?.nombre)) ? Number(t.nombre) : 3;   // voix gratuites demandées d'un coup (1 à 3)
/** la langue de la chaîne d'un travail ('fr' sans réglage) */
function langueDe(c) { try { return reglagesDe(c).langue || 'fr'; } catch { return 'fr'; } }
/** 2.99 : ce travail crée-t-il des voix (long), ou prend-il des voix prêtes (quelques secondes chacune) ? Depuis 2.98, la troupe
 *  d'une chaîne en français se fait en voix prêtes ; on crée pour remplacer ou ajouter une voix, et dans une autre langue. */
const troupeCree = (t) => !!(t.remplacer || t.ajouter) || langueDe(t.compte) !== 'fr';
const voixGratuitesCree = (t) => !!(t.idee || t.atelier) || langueDe(t.compte) !== 'fr';
/** combien de voix ce travail fait (troupe : 4, ou 1 pour remplacer ou ajouter) */
const voixDuTravail = (t) => t.type === 'troupe_voix' ? (t.remplacer || t.ajouter ? 1 : 4) : nombreVoix(t);
const cleDuree = (t) => t.type === 'payer_voix' && voixGratuite(t.compte) ? (t.modal === true && modalRelie() ? 'payer_voix:modal' : 'payer_voix:gratuite')
	: t.type === 'voix_gratuites' ? (voixGratuitesCree(t) ? 'voix_gratuites:creation' : 'voix_gratuites:pretes')
	: t.type === 'troupe_voix' ? (troupeCree(t) ? 'troupe_voix:creation' : 'troupe_voix')
	: t.type === 'moteur' ? (t.essai ? 'reparation:essai' : 'reparation') : t.type;
// la durée de chaque palier de vidéo (secondes, le milieu du palier), et la part du travail qui grandit avec la vidéo
const SECONDES_PALIER = {tres_courte: 20, courte: 28, moyenne: 60, longue: 105, min3: 150, min4: 210, min5: 270};
const PART_VARIABLE = {nouvelle_video: 0.4, choisir_accroche: 0.4, payer_voix: 0.75, 'payer_voix:gratuite': 0.85, monter: 0.6, corriger: 0.5, controle: 0.5, traduire: 0.6};
// les travaux faits surtout par l'ordinateur (voix, montage) : leur rythme n'est pas celui de l'écriture
const RYTHME_CALCUL = new Set(['payer_voix', 'payer_voix:gratuite', 'monter', 'refaire_debut', 'corriger', 'controle', 'compilation', 'autre_musique', 'rejouer_phrase', 'reparation', 'reparation:essai', 'verifier_kit']);
const familleDuree = (cle) => RYTHME_CALCUL.has(cle) ? 'calcul' : 'ecriture';
/** la durée (secondes) de la vidéo d'un travail : le palier demandé, sinon celui de la vidéo, sinon celui de la chaîne */
function secondesVideo(t) {
	let p = t?.duree;
	if (!SECONDES_PALIER[p] && t?.compte) { try { const e = lire(t.compte); p = (t.video && e.videos?.[t.video]?.duree) || e.duree_videos; } catch {} }
	return SECONDES_PALIER[p] || SECONDES_PALIER.courte;
}
/** la taille d'un travail : 1 pour une vidéo courte (ou un travail sans vidéo), plus pour une vidéo longue, le nombre de voix
 *  pour une création de voix */
function tailleTravail(t, cle = cleDuree(t)) {
	if (/^(troupe_voix|voix_gratuites)(:|$)/.test(cle)) return voixDuTravail(t);
	const part = PART_VARIABLE[cle] ?? PART_VARIABLE[t?.type]; if (part == null) return 1;
	return Math.round(100 * ((1 - part) + part * secondesVideo(t) / SECONDES_PALIER.courte)) / 100;
}
const mediane = (L) => { const M = [...L].sort((a, b) => a - b); return M.length ? M[Math.floor(M.length / 2)] : null; };
/** un travail fini : son temps est noté pour une taille 1 (12 derniers), et son rythme face au temps habituel (20 derniers) */
function noterDuree(cle, s, taille = 1) {
	if (!(s > 5 && s < 4 * 3600)) return;
	const u = s / (Number(taille) > 0 ? Number(taille) : 1);
	try {
		const t = json(FICHIER_DUREES, {}); t[cle] = [...(t[cle] || []), Math.round(u)].slice(-12);
		if (DUREES_DEFAUT[cle]) { const R = t._rythme || {}, f = familleDuree(cle); R[f] = [...(R[f] || []), Math.round(100 * u / DUREES_DEFAUT[cle]) / 100].slice(-20); t._rythme = R; }
		ecrireJson(FICHIER_DUREES, t);
	} catch {}
}
/** le rythme de cet ordinateur pour ce genre de travail : 1 = comme d'habitude, 2 = deux fois plus lent */
function rythmeOrdi(cle, T = json(FICHIER_DUREES, {})) {
	const m = mediane(T?._rythme?.[familleDuree(cle)] || []);
	return m ? Math.min(6, Math.max(0.3, m)) : 1;
}
// la vitesse de la voix gratuite (secondes de calcul par seconde de voix), mesurée à l'installation par une phrase d'essai
const vitesseVoixLibre = (v) => Number(v) || 0;
// depuis 2.89, la vitesse réelle de lecture est notée après chaque voix (vitesse_lecture) : elle passe avant l'estimation
const vitesseLecture = (f) => Number(f?.vitesse_lecture) > 0 ? Number(f.vitesse_lecture) : vitesseVoixLibre(f?.vitesse);
// 2.95 : celle de la voix qui lit vraiment les vidéos (la voix qui joue le texte quand elle est prête, sinon Qwen)
const vitesseActuelle = (f) => (f?.cosy?.etat === 'prete' && vitesseLecture(f.cosy)) || vitesseLecture(f);
// 3.09 : la vitesse de celui qui lit vraiment cette voix (avancement de la voix) : Modal, la voix qui joue le texte, ou Qwen. Avant,
// une voix lue par Modal annonçait d'abord le temps de l'ordinateur (« un problème d'affichage de temps, pas Modal »)
const vitesseDuLecteur = (lecteur, f = json(FICHIER_VOIX_LIBRE, {})) => lecteur === 'modal' ? vitesseLecture(f.modal) || 0.5
	: lecteur === 'cosy' ? vitesseLecture(f.cosy) || vitesseActuelle(f) : lecteur === 'qwen' ? vitesseLecture(f) : vitesseActuelle(f);
// 3.09 : la vitesse de Modal, pour les vidéos où le client l'a choisi (« Avec Modal »)
const vitesseModal = (f = json(FICHIER_VOIX_LIBRE, {})) => f?.modal?.etat === 'reliee' ? vitesseLecture(f.modal) : 0;
// ——— 2.98 : les étapes d'une création de voix (outils/voix_libre.py --creer écrit son étape dans le fichier nommé par
// CLAP_AVANCEMENT_VOIX), avec le temps de chaque étape mesuré sur CET ordinateur (clés « atelier:… »). 2.99 : aussi pour les voix
// créées par la troupe et les voix demandées à Clap (avant : un temps deviné) ———
const medianeDuree = (cle) => mediane(json(FICHIER_DUREES, {})[cle] || []);
/** le temps de chaque étape d'une création : mesuré ici, sinon d'après la vitesse de la voix gratuite sur cet ordinateur (mesuré
 *  le 7 décembre 2026 sur 4 processeurs, vitesse 8,9 : chargement 95 s, premier essai 171 s, essai suivant 32 s) */
function etapesAtelier() {
	const f = json(FICHIER_VOIX_LIBRE, {}), v = Number(f.vitesse) || vitesseLecture(f) || 10;
	return {chargement: medianeDuree('atelier:chargement') ?? 11 * v, essai1: medianeDuree('atelier:essai1') ?? 19 * v,
		essai: medianeDuree('atelier:essai') ?? 4 * v, relecture: medianeDuree('atelier:relecture') ?? 30 + 2 * v};
}
/** le temps d'une voix créée, du début à la fin, quand tout va bien du premier essai */
function dureeAtelierVoix() { const T = etapesAtelier(); return T.chargement + T.essai1 + T.relecture; }
const TEXTES_ATELIER = {attente: 'j’attends mon tour : une autre voix se fabrique sur ton ordinateur', telechargement: 'je télécharge le créateur de voix (environ 4,3 Go, une seule fois)',
	chargement: 'je prépare le créateur de voix', relecture: 'ta nouvelle voix lit sa phrase d’essai'};
/** où en est la voix qui se crée (et = le fichier d'avancement) : {faitS, total (secondes de cette voix), detail, attend, long} */
function etatCreation(et, maintenant, T = etapesAtelier()) {
	const parVoix = T.chargement + T.essai1 + T.relecture, dans = et ? Math.max(0, maintenant - Number(et.quand)) : 0, k = Number(et?.essai) || 1;
	let total = parVoix, faitS = 0, detail = 'je commence', long = false;
	const borne = (d) => { if (dans > d * 1.5) long = true; return Math.min(dans, d * 0.95); };
	switch (et?.etape) {
		case 'attente': detail = TEXTES_ATELIER.attente; break;
		case 'telechargement': detail = TEXTES_ATELIER.telechargement; break;
		case 'chargement': detail = TEXTES_ATELIER.chargement; faitS = borne(T.chargement); break;
		case 'essai':
			total = parVoix + (k - 1) * T.essai;
			faitS = T.chargement + (k > 1 ? T.essai1 + (k - 2) * T.essai : 0) + borne(k > 1 ? T.essai : T.essai1);
			detail = k === 1 ? 'je crée ta voix (premier essai, le plus long)' : `nouvel essai (${k} sur ${et.essais || 5}) : le précédent n’était pas assez réussi`;
			break;
		case 'relecture': total = parVoix + (k - 1) * T.essai; faitS = total - T.relecture + borne(T.relecture); detail = TEXTES_ATELIER.relecture; break;
		case 'fini': total = parVoix + (k - 1) * T.essai; faitS = total; detail = 'je range la voix'; break;
	}
	// une étape plus longue que prévu : le temps qui reste est recalculé (la moitié de ce qu'elle a déjà pris, au moins 30 s)
	const reste = Math.max(0, total - faitS) + (long ? Math.max(30, dans * 0.5) : 0);
	return {faitS, total, reste, detail, attend: ['attente', 'telechargement'].includes(et?.etape), long, parVoix};
}
/** les étapes d'une voix créée sont notées (pour les prochaines) : chaque étape dure jusqu'à la suivante, ou jusqu'à fin */
function noterEtapesCreation(H, fin = Date.now() / 1000) {
	for (let i = 0; i < (H || []).length; i++) {
		const [etape, t, essai] = H[i], d = (H[i + 1]?.[1] ?? fin) - t;
		const cle = etape === 'chargement' ? 'atelier:chargement' : etape === 'essai' ? (essai > 1 ? 'atelier:essai' : 'atelier:essai1') : etape === 'relecture' ? 'atelier:relecture' : null;
		if (cle && d > 0.5) noterDuree(cle, d);
	}
}
/** le temps habituel d'un travail de taille 1, avant toute mesure de ce travail ici ; rythme = s'il faut encore lui appliquer le
 *  rythme de l'ordinateur (pas pour les voix : elles partent déjà de la vitesse mesurée ici) */
function dureeHabituelle(cle) {
	if (cle === 'troupe_voix:creation' || cle === 'voix_gratuites:creation') return {s: 30 + dureeAtelierVoix(), rythme: false};
	const v = vitesseActuelle(json(FICHIER_VOIX_LIBRE, {}));
	// avant 2.99, « voix_gratuites » et « voix_gratuites:n » : n voix créées
	const nv = /^voix_gratuites(?::([123]))?$/.exec(cle);
	if (nv) return {s: v ? 120 + Number(nv[1] || 3) * (60 + 15 * v * 2) : Math.round(DUREES_DEFAUT.voix_gratuites * (0.4 + 0.2 * Number(nv[1] || 3))), rythme: false};
	if (cle === 'voix_gratuites:pretes') return {s: 60 + 30, rythme: true};
	if (v && cle === 'payer_voix:gratuite') return {s: DUREES_DEFAUT.payer_voix + 40 * v, rythme: false};   // ~40 s de voix
	if (cle === 'payer_voix:modal') { const vm = vitesseModal(); return {s: DUREES_DEFAUT.payer_voix + 40 * (vm || 0.5) + 60, rythme: false}; }   // + le réveil de la machine
	return {s: DUREES_DEFAUT[cle] || 300, rythme: true};
}
/** le temps prévu d'un travail (secondes) : la médiane de ceux faits ici (dès le premier, mêlé au temps habituel), sinon le
 *  temps habituel au rythme de cet ordinateur ; multiplié par la taille du travail */
function dureePrevue(cle, taille = 1) {
	const T = json(FICHIER_DUREES, {}), L = T[cle] || [], h = dureeHabituelle(cle);
	const habituel = h.s * (h.rythme ? rythmeOrdi(cle, T) : 1);
	const u = L.length >= 2 ? mediane(L) : L.length === 1 ? (L[0] + habituel) / 2 : habituel;
	return Math.round(u * (Number(taille) > 0 ? Number(taille) : 1));
}
/** le temps restant d'une voix gratuite d'après ses morceaux : la durée moyenne d'un morceau déjà fait, sur cet ordinateur,
 * fois les morceaux qui restent, moins le temps déjà passé sur le morceau en cours ; null avant le premier morceau (le modèle se
 * charge : aucune mesure encore) */
function restantMorceaux(a, maintenant, vitesse = 0) {
	if (!a?.total || !a.debut) return null;
	const total = Number(a.car_total) || a.total, fait = a.car_total ? Number(a.car_fait) || 0 : a.fait;
	// avant le premier morceau : la vitesse mesurée sur cet ordinateur (secondes de calcul par seconde de voix), à ~15 signes par
	// seconde de voix, plus le chargement du modèle
	if (!(a.fait >= 1)) return vitesse && a.car_total ? Math.max(10, Math.round(60 + a.car_total / 15 * vitesse - (maintenant - a.debut))) : null;
	const derniere = Math.min(maintenant, Number(a.dernier) || maintenant);
	// 3.06 : dès le deuxième morceau, le rythme se mesure sans le premier (qui compte le chargement du modèle) ; avant, un
	// chargement lent faisait annoncer des heures (« 468 minutes pour enregistrer une voix », 8 décembre 2026)
	const p0 = Number(a.premier) || 0, c0 = a.car_total ? Number(a.car_premier) || 0 : 1;
	const parUnite = p0 && a.fait >= 2 && fait > c0 && derniere > p0 ? (derniere - p0) / (fait - c0) : (derniere - a.debut) / Math.max(1, fait);
	return Math.max(10, Math.round(parUnite * (total - fait) - Math.max(0, maintenant - derniere)));
}
const pctMorceaux = (a) => Math.round(Math.min(97, Math.max(2, 100 * (a.car_total ? (Number(a.car_fait) || 0) / a.car_total : a.fait / a.total))));
/** 2.99 : la barre d'un travail qui a un temps prévu. Jusqu'au temps prévu : 2 à 90 % et le temps qui reste. Au-delà, jamais
 *  figée : elle continue de monter doucement (90 à 97 %) et le temps restant est recalculé par paliers d'un quart du temps
 *  prévu (au moins une minute), avec depasse = true (« plus long que prévu »). */
function barreTemps(ecoule, prevue) {
	prevue = Math.max(10, Number(prevue) || 300); ecoule = Math.max(0, ecoule);
	if (ecoule <= prevue) return {pct: Math.round(Math.max(2, 90 * ecoule / prevue)), restant_s: Math.max(10, Math.round(prevue - ecoule))};
	const pas = Math.max(60, prevue / 4), fin = prevue + (Math.floor((ecoule - prevue) / pas) + 1) * pas;
	return {pct: Math.round(Math.min(97, 90 + 7 * (1 - Math.exp(-(ecoule - prevue) / prevue)))), restant_s: Math.max(10, Math.round(fin - ecoule)), depasse: true};
}
/** les fichiers d'un dossier faits depuis ce travail (test sur le nom ; sous = un fichier dans chaque sous-dossier) */
function faitsDepuis(dir, test, depuisMs, sous = null) {
	let n = 0;
	try { for (const f of fs.readdirSync(dir)) { if (!test(f)) continue; try { if (fs.statSync(path.join(dir, f, ...(sous ? [sous] : []))).mtimeMs > depuisMs) n++; } catch {} } } catch {}
	return n;
}
const avCreation = (c) => path.join(dossier(c), 'voix_creation_avancement.json');
/** une voix créée pendant un travail est finie (étape « fini ») : ses étapes sont notées une seule fois */
function noterVoixCreee(p, et) {
	if (et?.etape !== 'fini' || !et.pid) return;
	p.notes = p.notes || new Set(); if (p.notes.has(et.pid)) return;
	p.notes.add(et.pid); noterEtapesCreation(et.etapes || []);
}
/** {pct, restant_s (null : en attente, sans compte à rebours), detail, depasse?, texte?} pour un poste au travail */
function avancementPoste(p) {
	const t = p.travail; if (!t || !p.depuis) return null;
	const cle = t.type === 'controle' ? 'controle' : cleDuree(t);
	if (!p.prevue) p.prevue = dureePrevue(cle, tailleTravail(t, cle));
	const depuisMs = new Date(p.depuis).getTime(), maintenant = Date.now(), ecoule = (maintenant - depuisMs) / 1000;
	for (const [r, x] of ETAPES[t.type] || []) if (r.test(p.derniere || '') && x > (p.plancher || 0)) { p.plancher = x; p.plancherA = maintenant; }
	const monter = (x) => { if (x > (p.plancher || 0)) { p.plancher = x; p.plancherA = maintenant; } };
	let detail = null;
	// les voix : la troupe de la chaîne, ou les voix demandées à Clap. Chaque voix rangée compte ; une voix qui se crée dit son
	// étape (voix_libre.py --creer), et le temps restant se recalcule voix par voix
	if (t.type === 'voix_gratuites' || t.type === 'troupe_voix') {
		const total = voixDuTravail(t), n = Math.min(total, faitsDepuis(path.join(dossier(t.compte), 'voix'), (v) => v.startsWith('q-'), depuisMs, 'voix.json'));
		const x = json(avCreation(t.compte), null), et = x && Number(x.quand) * 1000 >= depuisMs - 2000 ? x : null;
		const troupe = t.type === 'troupe_voix', une = total === 1;
		if (et) noterVoixCreee(p, et);
		if (et && n < total && et.etape !== 'fini') {
			// une voix se crée en ce moment : son étape, puis les voix qui restent (créées, ou prêtes quand la troupe se fait en voix prêtes)
			const T = etapesAtelier(), E = etatCreation(et, maintenant / 1000, T), cree = troupe ? troupeCree(t) : true;
			const suite = (total - n - 1) * (cree ? E.parVoix + 30 : 30);
			const reste = E.reste + suite + 20, pct = Math.round(Math.min(97, Math.max(2, 100 * (n + E.faitS / E.total) / total)));
			detail = E.detail + (une ? '' : ` · voix ${n + 1} sur ${total}`);
			if (E.attend) return {pct, restant_s: null, detail, texte: et.etape === 'attente' ? 'en attente' : 'téléchargement'};
			p.pctVu = Math.max(p.pctVu || 0, pct);
			return {pct: p.pctVu, restant_s: Math.max(10, Math.round(reste)), detail, ...(E.long ? {depasse: true} : {})};
		}
		const cree = troupe ? troupeCree(t) : voixGratuitesCree(t);
		detail = n < total ? (une ? (troupe ? 'je crée la nouvelle voix' : cree ? 'je crée ta voix' : 'je choisis ta voix') : `voix ${n + 1} sur ${total}`) : troupe ? 'je range ta troupe' : une ? 'je range ta voix' : 'je range tes voix';
		if (t.type === 'voix_gratuites' && n < total && !une && !voixGratuitesCree(t)) detail = `je choisis tes voix (${n + 1} sur ${total})`;
		monter(5 + Math.round(85 * n / total));
	}
	if (t.type === 'bande_annonce' && /dessine/.test(p.derniere || '')) {
		// les couvertures des 3 premières idées, une à une
		const k = Math.min(3, faitsDepuis(path.join(dossier(t.compte), 'idees'), () => true, depuisMs, 'couverture.png'));
		detail = k < 3 ? `couverture de l’idée ${k + 1} sur 3` : 'je range ta bande-annonce'; monter(60 + 10 * k);
	}
	if (t.type === 'images_reseaux') {
		const k = Math.min(6, faitsDepuis(path.join(dossier(t.compte), 'reseaux'), (f) => /^(profil|banniere)-\d+\.png$/.test(f), depuisMs));
		if (k || /dessine/.test(p.derniere || '')) { detail = k < 6 ? `image ${k + 1} sur 6` : 'je range tes images'; monter(10 + Math.round(80 * k / 6)); }
	}
	if (t.type === 'creer_style') {
		const k = Math.min(3, faitsDepuis(path.join(dossier(t.compte), 'style', 'propositions'), (f) => /^apercu\d+\.png$|^\d+\.png$/.test(f), depuisMs));
		if (k) { detail = k < 3 ? `mascotte ${k + 1} sur 3` : 'je range tes mascottes'; monter(30 + 20 * k); }
	}
	if (t.video && /enregistre la voix/.test(p.derniere || '')) {
		const a = json(path.join(dossier(t.compte), 'videos', t.video, 'voix_libre_avancement.json'), null);
		if (a?.total) {
			detail = `${a.lecteur === 'modal' ? 'voix lue avec Modal' : 'voix gratuite'} : morceau ${Math.min(a.fait + 1, a.total)} sur ${a.total}`;
			// 2.94 : la voix fabriquée par Clap seul (voixGratuiteDirecte) n'a que des morceaux : l'avancement, ce sont les morceaux
			// faits, et le temps restant se calcule sur la vitesse réelle de cet ordinateur. Avant, la barre suivait une durée
			// habituelle et restait figée à 97 % (« 97 % · morceau 2 sur 13 » chez un client, 6 décembre 2026).
			if (p.direct) {
				const r = restantMorceaux(a, Date.now() / 1000, vitesseDuLecteur(a.lecteur));
				return {pct: pctMorceaux(a), restant_s: r, detail: a.fait ? detail : (a.lecteur === 'modal' ? 'Modal prépare sa machine' : 'je prépare la voix gratuite') + ' (morceau 1 sur ' + a.total + ')'};
			}
			monter(4 + 32 * a.fait / a.total);
		}
	}
	const b = barreTemps(ecoule, p.prevue), plancher = p.plancher || 0;
	let pct = Math.max(b.pct, Math.round(plancher)), restant = b.restant_s, depasse = !!b.depasse;
	// l'étape en cours peut être plus loin que le temps : le temps restant suit alors l'étape (échelle de 90 % jusqu'au temps prévu)
	if (!depasse) restant = Math.max(10, Math.min(restant, Math.round(p.prevue * (90 - Math.min(90, pct)) / 90)));
	else if (plancher >= 15 && p.plancherA) {
		// plus long que prévu : au rythme des étapes déjà faites (le temps pris pour arriver à l'étape en cours)
		const parPct = (p.plancherA - depuisMs) / 1000 / plancher, r = parPct * (100 - plancher) - (maintenant - p.plancherA) / 1000;
		if (r > 30) restant = Math.round(r);
	}
	pct = Math.min(97, pct); p.pctVu = Math.max(p.pctVu || 0, pct);
	return {pct: p.pctVu, restant_s: restant, detail, ...(depasse ? {depasse: true} : {})};
}
// ——— la voix gratuite fabriquée par Clap lui-même (2.88). Elle prend souvent plus de 10 minutes sur un ordinateur sans carte
// graphique ; lancée par Claude, elle était coupée au bout de 10 minutes (la limite de ses commandes) et la vidéo finissait sur
// « La voix n'a pas pu se faire » (propriétaire et son client, 6 décembre 2026). Clap la lance donc lui-même, sans limite de temps,
// puis le montage part à Claude comme d'habitude. Jamais un appel payant ici : voix.py est d'abord lancé sans --oui, et la voix
// n'est fabriquée que s'il répond qu'elle est gratuite (« Rien à payer. »). ———
function voixDirectePossible(d) {
	if (!idSur(d.video) || d.direct === false) return false;
	const e = lire(d.compte), v = e.videos?.[d.video];
	if (!v || v.voix?.fichier || voixSurDisque(d.compte, d.video)) return false;
	if (d.accroche != null && v.accroche_choisie != null && Number(d.accroche) !== Number(v.accroche_choisie)) return false;   // Claude réécrit d'abord
	const dv = path.join(dossier(d.compte), 'videos', d.video);
	if (!fs.existsSync(path.join(dv, 'texte_joue.txt')) && !fs.existsSync(path.join(dv, 'dialogue.json'))) return false;
	// une chaîne qui a une troupe, et une vidéo qui n'a pas encore sa voix : Claude la choisit dans la troupe avant de lire
	if ((e.troupe || []).length && !v.voix_video && !fs.existsSync(path.join(dv, 'reglages.json'))) return false;
	return true;
}
// 3.29 : `limite` (en millisecondes) pour un appel court (le calcul du prix) : sans elle, un outil figé gardait le poste pour toujours,
// et sur un ordinateur à un seul poste plus rien ne se faisait
function lancerVoix(args, poste, limite = 0) {
	return new Promise((ok) => { let out = '', t = null;
		const p = spawn(PY, [path.join(RACINE, 'outils', 'voix.py'), ...args], {cwd: RACINE, windowsHide: true, env: ENV_CLAUDE});
		if (poste) poste.processus = p;
		if (limite) t = setTimeout(() => { journal('voix : le calcul ne répond pas, arrêté', args.slice(1).join(' ')); out += '\nLe calcul ne répond pas.'; tuer(p); }, limite);
		p.stdout.on('data', (b) => (out += b)); p.stderr.on('data', (b) => (out += b));
		p.on('error', (e) => { clearTimeout(t); ok({code: -1, out: String(e)}); });
		p.on('close', (code) => { clearTimeout(t); if (poste && poste.processus === p) poste.processus = null; ok({code, out}); }); });
}
async function voixGratuiteDirecte(d, poste) {
	const dv = path.join(dossier(d.compte), 'videos', d.video), debut = Date.now();
	poste.derniere = 'enregistre la voix'; poste.direct = true;
	const essai = await lancerVoix([dv], poste, 5 * 60000);   // 3.29 : « Arrêter » l'arrête aussi, et 5 minutes au plus
	let r = null;
	let bloquee = null;
	if (/Rien à payer\./.test(essai.out)) {
		const garde = gardeVoix(path.join(dv, 'voix_libre_avancement.json'), (raison) => { bloquee = raison; journal('voix gratuite bloquée', d.compte, d.video, raison); if (poste.processus) tuer(poste.processus); });
		try { r = await lancerVoix([dv, '--oui', ...(d.source === 'pilote' ? ['--pilote'] : [])], poste); } finally { clearInterval(garde); }
	}
	const faite = !!voixSurDisque(d.compte, d.video);
	journal('voix gratuite par Clap', d.compte, d.video, faite ? 'faite' : 'ratée', r ? 'code ' + r.code : 'pas gratuite', String((r || essai).out).trim().split('\n').slice(-3).join(' | ').slice(0, 400));
	if (faite) noterDuree(d.modal === true ? 'payer_voix:modal' : 'payer_voix:gratuite', (Date.now() - debut) / 1000);
	modifier(d.compte, (e) => { const y = e.demandes.find((z) => z.id === d.id); if (!y || !(y.statut === 'en_cours' || y.statut === 'en_attente')) return;
		if (faite) {
			y.statut = 'faite'; y.reponse = VOIX_DEJA_FAITE;
			e.demandes.push({type: 'monter', video: d.video, source: 'voix_deja_payee', id: nouvelId(), statut: 'en_attente', quand: new Date().toISOString(), compte: d.compte});
		} else if (chef.arret || chef.coupe) y.statut = 'en_attente';   // Clap quitté (ou mis à jour) pendant la voix : elle reprendra
		else if (!r) { y.statut = 'en_attente'; y.direct = false; }   // pas une voix gratuite pour voix.py : Claude s'en charge
		else if (bloquee) {   // pas de relance silencieuse : elle se bloquerait de nouveau ; le client sait quoi faire
			y.statut = 'erreur'; y.reponse = `La voix gratuite s’est bloquée : ${bloquee}. Ferme les autres programmes ouverts (ils prennent la mémoire dont la voix a besoin), puis réessaie avec « Je fabrique la voix ». Rien n’est payé.`;
		} else if (!y.relance) { y.statut = 'en_attente'; y.relance = 1; y.reponse = REFAIS_VOIX; }
		else {
			const msg = String(r.out).trim().split('\n').map((l) => l.trim()).filter((l) => l && !/^(Traceback|  File|\s)/.test(l)).pop() || '';
			y.statut = 'erreur'; y.reponse = 'La voix gratuite n’a pas pu se faire. ' + (msg && msg.length < 300 && !/Error|Exception/.test(msg) ? msg + ' ' : '') + 'Rien n’est payé : réessaie avec « Je fabrique la voix ».';
		}
	});
}
/** 3.29 « je ne peux pas non plus vérifier l'installation » (un client, 15 décembre 2026 : son forfait Claude était épuisé, et
 *  « Vérifier mon installation » échouait sans rien dire d'utile) : ce contrôle n'a besoin d'aucune IA. Clap le fait lui-même,
 *  gratuitement : contrôle complet du moteur avec un rendu d'essai et réparation de ce qui manque, puis ce que la page montre. */
function kitDepuis(r, {pil = true, cle = false, voix = false} = {}) {
	const m = new Set(r?.manque || []), lu = !!r;
	return {node: lu ? !m.has('node') && !m.has('npx') : null, python: lu ? !!pil : null, ffmpeg: lu ? !m.has('ffmpeg') : null, moteur: !!r?.ok,
		transcription: lu ? !m.has('transcription') : null, cle: !!cle, voix_gratuite: !!voix};
}
function motKit(k, r) {
	const noms = {node: 'Node', python: 'Python', ffmpeg: 'FFmpeg', moteur: 'le moteur vidéo', transcription: 'la transcription'};
	const manque = Object.keys(noms).filter((x) => k[x] === false).map((x) => noms[x]);
	const repare = (r?.reparation?.faite || []).length ? ' J’ai réparé ce qui manquait.' : '';
	const voix = k.cle || k.voix_gratuite ? '' : ' Il te faut encore une voix : installe la voix gratuite (Coulisses › Tes vidéos › La voix) ou colle ta clé ElevenLabs (Coulisses › Argent et clés).';
	if (!r) return 'Je n’ai pas pu contrôler le moteur vidéo. Réessaie dans un moment ; si ça recommence, envoie le rapport au support (Coulisses › Aide).';
	if (!manque.length) return 'Ton installation est complète : tout marche, rendu d’essai compris.' + repare + voix;
	return `Il manque encore : ${manque.join(', ')}.${repare} ${(r.messages || []).slice(0, 2).join(' ')} Réessaie « Vérifier mon installation » ; si ça recommence, envoie le rapport au support (Coulisses › Aide).`.replace(/\s+/g, ' ').trim() + voix;
}
async function verifierKitDirect(d, poste) {
	poste.derniere = 'vérifie et répare le moteur vidéo'; poste.direct = true;
	const debut = Date.now();
	// 3.29 (troisième relecture) : à l'ouverture, la fin d'une mise à jour installe encore ses paquets : deux installations en même
	// temps se marchaient dessus (fichiers tenus sous Windows). La vérification attend qu'elle ait fini (31 minutes au plus).
	if (!moteur.demarre) { poste.derniere = 'attend la fin de la mise à jour'; while (!moteur.demarre && Date.now() - debut < 31 * 60000 && !poste.arrete) await pause(2000); poste.derniere = 'vérifie et répare le moteur vidéo'; }
	const r = await lancerReparation({force: true, essai: true});
	poste.derniere = 'vérifie la voix';
	const pil = await new Promise((ok) => { const p = spawn(PY, ['-c', 'import PIL, numpy'], {cwd: RACINE, windowsHide: true, env: ENV_CLAUDE});
		p.on('error', () => ok(false)); p.on('close', (c) => ok(c === 0)); });
	const k = kitDepuis(r, {pil, cle: !!process.env.ELEVENLABS_API_KEY || fs.existsSync(path.join(D, 'cle-elevenlabs.txt')), voix: !!etatVoixLibre().prete});
	noterDuree('verifier_kit', (Date.now() - debut) / 1000);
	journal('installation vérifiée par Clap', JSON.stringify(k));
	modifier(d.compte, (e) => { e.kit = k; const y = e.demandes.find((z) => z.id === d.id); if (!y || !(y.statut === 'en_cours' || y.statut === 'en_attente')) return;
		if (chef.arret || chef.coupe) { y.statut = 'en_attente'; return; }
		y.statut = r ? 'faite' : 'erreur'; y.reponse = motKit(k, r); });
}
/** 2.94 : surveille une voix gratuite en train de se fabriquer. Si aucun morceau ne se termine pendant bien plus longtemps que
 * d'habitude sur cet ordinateur, elle est bloquée (mémoire pleine, processus figé) : on l'arrête et on le dit, au lieu de laisser
 * la carte tourner sans fin. Délai : 45 min pour le premier morceau (le modèle se charge), puis 6 fois la durée moyenne d'un
 * morceau, jamais moins de 30 min (un ordinateur lent n'est pas bloqué). */
const GARDE_VOIX = {premier_s: 90 * 60, minimum_s: 30 * 60, facteur: 6, tous_les_ms: 60000};
function delaiMorceau(a) {
	if (!a?.fait || a.debut == null || a.dernier == null) return GARDE_VOIX.premier_s;
	return Math.max(GARDE_VOIX.minimum_s, GARDE_VOIX.facteur * (a.dernier - a.debut) / a.fait);
}
function gardeVoix(fichier, arreter, maintenant = () => Date.now() / 1000) {
	const debut = maintenant(); let vu = -1, depuis = debut, fini = false, reel = Date.now();
	const t = setInterval(() => {
		if (fini) return;
		// 3.29 : l'ordinateur a dormi (un portable refermé) : la voix dormait avec lui, ce n'est pas un blocage. Avant, au réveil,
		// « aucun morceau n'a avancé depuis des heures » arrêtait une voix qui allait très bien.
		const ecart = Date.now() - reel; reel = Date.now();
		if (ecart > 3 * GARDE_VOIX.tous_les_ms) { depuis = maintenant(); return; }
		const a = json(fichier, null), fait = a?.fait ?? 0;
		// pas encore de fichier : la voix attend son tour (une autre voix, l'atelier) ; ce n'est pas un blocage
		if (a?.debut == null || fait !== vu) { vu = a?.debut != null ? fait : -1; depuis = maintenant(); return; }
		const attente = maintenant() - depuis;
		if (attente > delaiMorceau(a)) { fini = true; arreter(`aucun morceau de voix n’a avancé depuis ${Math.round(attente / 60)} minutes (morceau ${Math.min(fait + 1, a?.total || fait + 1)}${a?.total ? ' sur ' + a.total : ''})`); }
	}, GARDE_VOIX.tous_les_ms);
	return t;
}
/** un travail sans étapes connues (installation, copie de voix, réparation) : le temps écoulé sur le temps habituel */
function avancementTemps(depuis, prevue) {
	if (!depuis) return null;
	return barreTemps((Date.now() - new Date(depuis).getTime()) / 1000, prevue);
}

// ——— le contrôleur : chaque vidéo finie est relue avant d'être montrée comme prête ou publiée ———
// 1. outils/verifier.py (sans IA, gratuit) : durée, voix complète, pauses, écran noir, image figée, son, textes.
// 2. Un second Claude, qui n'a pas fabriqué la vidéo, la relit : faits, images seconde par seconde, quiz, fautes.
// S'il y a des problèmes, Clap demande lui-même la correction au fabricant (2 tours au plus), puis recontrôle.
const TOURS_MAX = 2;
// 2.92 : un plafond qui ne saute jamais. Chez un client, le contrôle repartait en boucle (« si ça fait ça à l'infini c'est jamais
// fini ») : un relecteur qui ne finit pas (déconnecté, limite du forfait) relançait le contrôle sans compter. Chaque contrôle qui
// ne finit pas « ok » compte un passage ; au 5e, la carte s'arrête sur « À revoir » et le client décide (« Elle me va comme ça »
// ou « Recontrôler », qui remet le compte à zéro). Un contrôle réussi remet aussi le compte à zéro.
const PASSAGES_MAX = 5;
/** 3.29 : le fichier de la vidéo montée, cherché comme celui de la voix (lectureVoix). Le chemin écrit dans l'état doit être
 *  relatif au dossier de la chaîne, avec des « / » ; sous Windows il arrive écrit autrement (des « \ », depuis le dossier de Clap,
 *  ou en entier) : avant, le contrôleur ne trouvait alors pas le fichier, ne disait rien, et la carte restait « En attente du
 *  contrôleur » pour toujours. Jamais un fichier hors du dossier de la chaîne. */
function fichierVideo(c, v) {
	const brut = String(v.video?.fichier || '').replace(/\\/g, '/'); if (!brut || /brouillon/.test(brut.split('/').pop())) return null;   // le nom du fichier seulement : une vidéo dont l'identifiant contient « brouillon » se contrôle comme les autres
	const base = dossier(c), cands = [brut];
	const k = brut.indexOf(`comptes/${c}/`); if (k >= 0) cands.push(brut.slice(k + `comptes/${c}/`.length));
	const j = brut.lastIndexOf('videos/'); if (j >= 0) cands.push(brut.slice(j));
	if (typeof v.id === 'string' && /^[^/\\.][^/\\]{0,120}$/.test(v.id)) cands.push(`videos/${v.id}/${path.posix.basename(brut)}`);
	let premier = null;
	for (const r of cands) {
		const p = path.normalize(path.join(base, ...r.split('/').filter(Boolean))); if (!p.startsWith(base + path.sep)) continue;
		premier ??= p;
		try { if (fs.statSync(p).isFile()) return p; } catch {}
	}
	return premier;
}
/** 3.29 : une vidéo montée dont le fichier n'est plus sur le disque (effacé, déplacé, mis de côté par un antivirus). Avant, le
 *  contrôleur la sautait sans rien dire : « En attente du contrôleur » pour toujours, sans bouton. Maintenant, après 2 minutes
 *  d'absence (un montage en cours remplace le fichier : on ne s'affole pas), Clap la remonte une fois tout seul (gratuit, jamais
 *  une voix repayée) ; si le fichier manque encore après ça, la carte le dit et propose « Reprendre le montage ». */
const FICHIER_ABSENT = 'Le fichier de cette vidéo n’est plus sur ton ordinateur. Clique « Reprendre le montage » : je la remonte, sans rien repayer.';
function videoSansFichier(c, v) {
	const cle = `${c}/${v.id}`; chef.absentes ??= new Map();
	// 3.29 : une fois « fichier absent » dit sur la carte, plus rien à faire ici (avant, l'état de la chaîne était réécrit toutes les 2 minutes pour rien)
	if (v.controle?.fichier_absent) { chef.absentes.delete(cle); return; }
	if (videoOccupee(c, v.id)) { chef.absentes.delete(cle); return; }
	if (!chef.absentes.has(cle)) { chef.absentes.set(cle, Date.now()); return; }
	if (Date.now() - chef.absentes.get(cle) < 120000) return;
	chef.absentes.delete(cle);
	modifier(c, (e) => { const vv = e.videos?.[v.id]; if (!vv || !P.clapMontee(vv) || signature(c, vv) || P.clapDemandesVideo(e, v.id).length) return;
		if (vv.controle?.fichier_absent) return;
		// une réparation par jour au plus : un fichier qui disparaît de nouveau des semaines plus tard a droit à la sienne
		if (!(Date.now() - Date.parse(vv.remontage_auto || '') < 24 * 3600e3)) {
			vv.remontage_auto = new Date().toISOString();
			e.demandes.push({type: 'monter', video: v.id, source: 'reparation', id: nouvelId(), statut: 'en_attente', quand: new Date().toISOString(), compte: c});
			journal('vidéo montée sans son fichier : je la remonte une fois (gratuit)', c, v.id, String(vv.video?.fichier || ''));
		} else {
			vv.controle = {statut: 'erreur', fichier_absent: true, resume: FICHIER_ABSENT, date: new Date().toISOString()};
			journal('vidéo montée sans son fichier, déjà remontée une fois : la carte le dit', c, v.id, String(vv.video?.fichier || ''));
		}
	});
}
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
const TEXTES_MANQUANTS = 'Cette vidéo est montée et validée, mais ses textes de publication manquent : elle ne peut pas être publiée. Écris-les maintenant dans `publication` (le titre, la description, le texte TikTok, le commentaire épinglé : comme à la fin d’un montage), avec outils/etat.py. Ne touche pas à la vidéo : pas de nouveau rendu, pas de nouvelle voix, rien à payer.';
function aControler() {
	for (const cpt of liste().comptes) {
		const e = lire(cpt.id);
		const occupees = new Set((e.demandes || []).filter((d) => d.video && P.clapPendante(d)).map((d) => d.video));
		for (const v of Object.values(e.videos || {})) {
			if (!P.clapMontee(v) || v.publiee || occupees.has(v.id)) continue;
			if (v.publication_auto && v.publication_auto.statut !== 'erreur') continue;
			const s = signature(cpt.id, v); if (!s) { videoSansFichier(cpt.id, v); continue; }
			chef.absentes?.delete(`${cpt.id}/${v.id}`);
			// 3.29 (troisième relecture) : le fichier est revenu (la vidéo a été remontée) : « Je ne retrouve plus son fichier » restait
			// collé à la carte pour toujours (ni le vrai problème, ni « Recontrôler », ni « Elle me va comme ça »), et une deuxième
			// disparition n'était plus signalée. La marque s'efface : le contrôle repart comme pour un montage neuf.
			if (v.controle?.fichier_absent) { modifier(cpt.id, (x) => { const vv = x.videos?.[v.id]; if (vv?.controle?.fichier_absent) delete vv.controle; }); delete v.controle; journal('vidéo dont le fichier est revenu : le contrôle repart', cpt.id, v.id); }
			// 3.29 : un chemin écrit autrement que prévu (Windows) est remis au propre une fois pour toutes : la page, la publication
			// et le contrôleur lisent alors le même fichier
			{ const rel = path.relative(dossier(cpt.id), fichierVideo(cpt.id, v)).split(path.sep).join('/');
				if (rel && rel !== v.video.fichier) { modifier(cpt.id, (x) => { const vv = x.videos?.[v.id]; if (vv?.video?.fichier === v.video.fichier) vv.video.fichier = rel; }); journal('chemin de la vidéo remis au propre', cpt.id, v.id, String(v.video.fichier), rel); v.video.fichier = rel; } }
			const k = v.controle;
			// 2.94 : un contrôle « en cours » sans personne au travail (Clap fermé ou planté pendant la relecture) se refait ; avant, la
			// carte restait « En attente du contrôleur » pour toujours, sans publication possible
			const orphelin = k?.statut === 'en_cours' && !chef.postes.has(`${cpt.id}/video/${v.id}`);
			// 3.28 : une vidéo restée sur « À revoir » (ou « Clique Recontrôler ») seulement parce que son début n'avait pas été jugé
			// repart toute seule : le contrôleur fait maintenant juger le début lui-même (le client n'a rien à cliquer)
			if (bloqueeSurDebut(k)) {
				modifier(cpt.id, (x) => { const vv = x.videos?.[v.id]; if (vv?.controle && bloqueeSurDebut(vv.controle)) vv.controle = {statut: 'a_refaire', tours: 0, echecs: 0, passages: 0}; });
				journal('contrôle : vidéo bloquée sur « début pas jugé », elle repart toute seule', cpt.id, v.id);
				return {c: cpt.id, v: lire(cpt.id).videos?.[v.id] || v, s, partiel: false};
			}
			// 3.28 : le juge du début n'a pas répondu : on réessaie à l'heure dite (sauf si la vidéo a changé depuis)
			if (k?.statut === 'a_refaire' && k.reessai && Date.parse(k.reessai) > Date.now() && k.sig_video === s.video && k.sig_textes === s.textes) continue;
			// 3.29 : une vidéo validée (ou acceptée par le client) sans textes de publication n'avait aucun bouton : « Tu n'as rien à
			// faire » pour toujours. Clap fait écrire les textes, une fois par montage ; s'ils ne viennent pas, la salle offre « Écrire
			// les textes ». Les textes écrits, la signature change : le contrôle repart tout seul, sur les textes seulement.
			if (k && (k.statut === 'ok' || k.statut === 'acceptee') && !v.publication && k.sig_video === s.video && k.textes_demandes !== s.video) {
				// (troisième relecture) une seule à la fois par chaîne : avant, dix anciennes vidéos faisaient partir dix travaux d'un coup
				// après la mise à jour ; et une vidéo montée il y a plus de 30 jours attend le clic « Écrire les textes » du client
				if ((lire(cpt.id).demandes || []).some((d) => d.textes === true && P.clapPendante(d))) continue;
				const vieille = Date.now() - Number(s.video) > 30 * 24 * 3600e3;
				modifier(cpt.id, (x) => { const vv = x.videos?.[v.id]; if (!vv?.controle || vv.publication || x.demandes.some((d) => d.video === v.id && P.clapPendante(d))) return;
					vv.controle.textes_demandes = s.video; if (vieille) return;
					x.demandes.push({type: 'corriger', video: v.id, message: TEXTES_MANQUANTS, source: 'controleur', textes: true, id: nouvelId(), statut: 'en_attente', quand: new Date().toISOString(), compte: cpt.id}); });
				journal('contrôle : vidéo validée sans textes de publication,', vieille ? 'montée il y a plus de 30 jours : le bouton « Écrire les textes » attend le client' : 'je les fais écrire', cpt.id, v.id);
				continue;
			}
			if (k && !orphelin && k.statut !== 'a_refaire' && k.sig_video === s.video && k.sig_textes === s.textes) {
				// le fabricant n'a rien changé après la demande de correction (il a échoué ou posé une question)
				if (k.statut === 'correction') modifier(cpt.id, (x) => { const vv = x.videos?.[v.id]; if (vv?.controle?.statut === 'correction') vv.controle.statut = 'bloquee'; });
				continue;
			}
			if (k && k.statut === 'erreur' && k.sig_video === s.video && k.sig_textes === s.textes) continue;
			// 3.29 : un contrôle coupé (Clap fermé, ordinateur éteint) n'est pas un contrôle raté : son passage est rendu. Avant, cinq
			// extinctions pendant le contrôle d'une même vidéo donnaient « J'ai contrôlé cette vidéo 5 fois sans arriver au bout ».
			if (orphelin) {
				modifier(cpt.id, (x) => { const vv = x.videos?.[v.id]; if (vv?.controle?.statut === 'en_cours') vv.controle = {...vv.controle, statut: 'a_refaire', passages: Math.max(0, (vv.controle.passages || 1) - 1)}; });
				return {c: cpt.id, v: lire(cpt.id).videos?.[v.id] || v, s, partiel: false};
			}
			return {c: cpt.id, v, s, partiel: !!(k && (k.statut === 'ok' || k.statut === 'acceptee') && k.sig_video === s.video)};
		}
	}
	return null;
}
function outil(args, minutes = 15, poste = null) {
	return new Promise((ok) => { let err = '';
		const p = spawn(PY, args, {cwd: RACINE, windowsHide: true, env: ENV_CLAUDE});
		if (poste) poste.processus = p;   // « Arrêter le contrôle » l'arrête aussi
		// 3.29 : le temps passé à attendre son tour (un seul montage à la fois, jamais pendant une voix gratuite) ne compte pas.
		// Avant, sur un ordinateur lent, un contrôle qui attendait derrière une voix de 40 minutes était coupé avant d'avoir
		// commencé, à chaque essai, et la vidéo ne passait jamais. Une vraie limite reste (12 h en tout).
		let faites = 0; const t0 = Date.now();
		const t = setInterval(() => { if (!poste || !attendSonTour(poste)) faites++;
			if (faites >= minutes || Date.now() - t0 > 12 * 3600e3) { clearInterval(t); journal('outil trop long, arrêt', String(args[0] || '').split(/[\\/]/).pop(), `${faites} min`); tuer(p); } }, 60000);
		p.stderr.on('data', (b) => (err += b)); p.stdout.on('data', () => {});
		p.on('error', (e) => { clearInterval(t); ok({code: -1, err: String(e)}); }); p.on('close', (code) => { clearInterval(t); ok({code, err}); }); });
}
// ce que le relecteur doit savoir des styles qui ne se contrôlent pas comme une histoire racontée (recettes/styles/<style>.md)
function consigneStyle(style, dv) {
	if (style === 'illusion') return `Cette vidéo est une ILLUSION D'OPTIQUE (recettes/styles/illusion.md) : ni voix, ni sous-titres, ni fait à vérifier. Le texte affiché est dans ${dv}/phrases.txt (l'accroche, puis les phrases du défi et leurs temps) ; le sens du mouvement est « sens » dans ${dv}/reglages.json. Vérifie surtout que la première phrase du défi dit le bon sens (tableau de la recette), que le sujet se reconnaît, que rien n'est coupé, que chaque phrase se lit, et l'orthographe. Les points 1, 3 et la voix du point 5 ne s'appliquent pas.\n`;
	if (style === 'decoupe') return `Cette vidéo est une DÉCOUPE SATISFAISANTE calculée par l'ordinateur (recettes/styles/decoupe.md) : ni voix, ni sous-titres, ni fait à vérifier ; les nombres de coupes et de morceaux viennent du calcul (${dv}/physique.json) et sont justes. Vérifie surtout que l'objet se reconnaît, que l'accroche et le mot de la fin se lisent sans faute, que rien n'est coupé ni vide, que les morceaux tombent et s'empilent à chaque manche, et que le titre de publication ne donne pas le nombre final de morceaux. Les points 1, 3 et la voix du point 5 ne s'appliquent pas.\n`;
	if (style === 'pixels') return `Cette vidéo est un « Devine l'image en pixels » calculé par l'ordinateur (recettes/styles/pixels.md) : ni voix, ni sous-titres ; les nombres de coupes et de pixels viennent du calcul (${dv}/physique.json, avec la réponse) et sont justes. Vérifie surtout que la photo est une vraie photo, sans personne, sans visage humain, sans marque, sans logo ni texte, que la réponse est juste et la seule possible, qu'on ne la reconnaît pas dès le début, que la photo nette apparaît à la fin avec la réponse écrite sans faute, et que ni le titre ni le texte TikTok ni la couverture ne donnent la réponse. Les points 1, 3 et la voix du point 5 ne s'appliquent pas.\n`;
	if (style === 'mannequins') return `Pour « Les personnages blancs » (recettes/styles/mannequins.md) : chaque phrase se joue dans l'image au même moment (qui est là, son geste, qui regarde qui) ; une scène inventée ne donne aucun chiffre et ne dit jamais « selon la science » ni « les études » ; un fait sur nos émotions est vérifié dans deux sources sérieuses ; aucun conseil, aucun ordre, aucun diagnostic sur quelqu'un, aucune accusation d'un sexe contre l'autre ; rien de violent, rien d'intime, jamais le suicide ni l'automutilation : un seul de ces points est bloquant. Un texte ne cache jamais un visage.\n`;
	if (style === 'decryptage') return `Pour ce « décryptage » (recettes/styles/decryptage.md) : un vrai visage n'est permis que pour une personne publique dans son rôle public, en vraie photo sous licence libre dont l'auteur et la licence sont écrits dans la source en bas de cette image ; une photo retouchée, inventée, déformée ou moquée, ou une personne qui n'est pas publique, est bloquante ; chaque image a sa source écrite en bas du cadre ; le texte officiel est recopié mot pour mot ; chaque citation a sa source et sa date ; chaque fait est vérifié dans deux sources sérieuses ; jamais un parti pris, même par un mot, et l'hémicycle ne montre jamais qui a voté quoi ; aucun texte coupé, qui sort de l'écran ou passe sous les sous-titres.\n`;
	if (style === 'motion') return `Pour ce « graphique animé » (recettes/styles/motion.md) : chaque chiffre, proportion ou valeur d'un graphique est celui des sources (vérifié dans au moins deux sources, « environ » quand il varie), et un graphique ne déforme jamais les proportions ; les mots à l'écran sont des mots-clés qui tombent avec la voix, jamais toute la phrase ; aucun texte, aucune forme ni aucun graphique coupé, qui sort de l'écran, passe sous les onglets du haut ou sous les sous-titres ; aucune marque ni aucun logo redessiné ; rien ne reste figé : quelque chose bouge toujours.\n`;
	if (style === 'lepourquoi') return `Pour ce « pourquoi du quotidien » (recettes/styles/lepourquoi.md) : la chose expliquée est vécue par presque tout le monde ; chaque explication est vraie et vérifiée dans au moins deux sources, et ce que les chercheurs discutent est dit comme une piste (« la piste la plus sérieuse »), jamais comme une certitude ; aucun conseil de santé, aucun remède, aucun « ce n'est pas grave » sur un symptôme ; le titre fixe en haut est le même sur tous les plans, de la première à la dernière image ; chaque étape de la chaîne des causes se comprend seule ; aucune tuile, étiquette ou loupe coupée ou cachée par les sous-titres.\n`;
	const COURT = style === 'course' || style === 'descente';
	if (style === 'echappe' || COURT) return `Cette vidéo est calculée par le moteur physique (recettes/styles/${style}.md) : ni voix, ni sous-titres, ni fait à vérifier ; l'issue${COURT ? ' et le vainqueur viennent' : ' vient'} du calcul (${dv}/physique.json) et ne se discutent pas. Vérifie surtout l'accroche et la règle écrites, que rien ne sort de l'écran, que le texte de fin dit la vraie issue${COURT ? ', et que le vainqueur n’apparaît ni dans le titre de publication ni dans la couverture' : ''}. Les points 1, 3 et la voix du point 5 ne s'appliquent pas.\n`;
	if (style === 'duel') return `Pour ce duel : chaque chiffre affiché existe dans au moins deux sources ; s'il varie, il porte « environ » / « ≈ » ou une fourchette ; s'il est contesté, il n'est pas affiché ; le vainqueur annoncé correspond aux critères.\n`;
	if (style === 'emojis') return `Pour ces devinettes en émojis : chaque devinette n'a qu'une bonne réponse ; aucun mot de la réponse, aucun titre d'œuvre ni nom de marque n'est écrit ou dit avant la réponse (applique-leur le point 3 comme à un quiz).\n`;
	if (style === 'preferes') return `Pour ces « Tu préfères » : aucun pourcentage de votes ni « la plupart des gens choisissent » (personne ne sait ce que les gens choisissent) ; les deux choix de chaque dilemme sont compris en une seconde.\n`;
	if (style === 'intrus') return `Pour ce « Trouve l'intrus » : chaque manche a exactement le nombre d'intrus ou de différences annoncé, chacun visible sur les planches et trouvable ; aucun cercle, aucune réponse montrée ni dite avant la fin du compte à rebours ; l'ouverture annonce le vrai nombre de manches.\n`;
	if (style === 'objets') return `Pour « Les objets qui parlent » : l'objet parle à la première personne, mais chaque fait qu'il raconte sur lui est vrai et vérifié (dates, inventeurs, chiffres) ; le délire se voit comme tel ; jamais de marque ni de personnage connu.\n`;
	if (style === 'corps3d') return `Pour « Ton corps en 3D » : chaque mécanisme montré est juste (le bon organe, le bon ordre, les bons chiffres, au moins deux sources sérieuses) ; aucun conseil de santé, rien qui fasse peur sans raison ; les étiquettes nomment le bon organe.\n`;
	if (style === 'dessinvie') return `Pour « Le dessin qui prend vie » : l'histoire racontée est vraie et vérifiée (ce qui n'est pas prouvé est dit « d'après la légende ») ; chaque dessin montre ce que dit la voix au même moment ; aucun dessin d'une œuvre ou d'un personnage protégés.\n`;
	if (style === 'chaquepays') return `Pour « De chaque pays » : la vidéo commence directement par le premier pays (aucun titre parlé, aucune phrase d'introduction) ; le titre du sujet reste écrit en haut de l'écran ; chaque pays nommé est bien celui que montre la carte à ce moment, chaque marque ou plat vient vraiment de ce pays (au moins deux sources) ; les logos sont les vrais logos détourés, jamais redessinés ni déformés, jamais une photo de produit ; la carte est une vraie vue satellite.\n`;
	if (style === 'cheztoi') return `Pour « Et si c'était chez toi ? » : les distances et surfaces posées sur la ville sont justes à l'échelle (même nombre de kilomètres que dans les sources, au moins deux) ; chaque lieu nommé est au bon endroit sur la carte ; le titre du sujet reste écrit en haut ; ce qui est imaginé (« et si ») se comprend comme imaginé, ce qui est vrai est vérifié ; aucune catastrophe récente traitée à la légère.\n`;
	if (style === 'dossier') return `Pour « Le dossier d'enquête » : l'affaire est vraie, chaque date, lieu et chiffre affiché est vérifié (au moins deux sources) ; ce qui n'est pas prouvé est dit « selon les récits » ou « d'après la légende » ; le département ou le lieu rougi sur la carte est le bon ; les gravures et photos anciennes sont du domaine public et ne montrent rien de sanglant ; le titre « DOSSIER » reste en haut ; pour une affaire criminelle, les règles du sujet s'appliquent.\n`;
	if (style === 'miniserie') return `Pour cet épisode de mini-série : c'est une fiction assumée (personnages inventés, aucune vraie personne ni vraie marque) ; les personnages ont le même dessin et la même voix que dans les épisodes précédents de la série ; l'épisode finit sur un suspense, jamais sur la résolution ; les répliques sont dans le bon ordre et chacune a la voix de son personnage.\n`;
	return '';
}
function consigneRelecture(c, v, partiel, avant = []) {
	const dv = `donnees/comptes/${c}/videos/${v.id}`;
	const fiche = {id: v.id, titre: v.titre, style: v.style, categorie: v.categorie, duree: v.duree, publication: v.publication || null, faits: v.faits || null};
	const eC = lire(c), libresC = sujetsLibresValides(eC.sujets_libres), libreV = CH.clapEstLibre(v.categorie) ? nomSujet(v.categorie, libresC) : null;
	// 3.33 : les petits fichiers de la vidéo sont donnés déjà lus : il ne lui reste que les images et le montage à ouvrir
	const donne = (f) => { try { const t = lireTexte(path.join(dossier(c), 'videos', v.id, f)).trim(); return t && t.length <= 12000 ? `<fichier nom="${f}">\n${t}\n</fichier>\n` : ''; } catch { return ''; } };
	const regle = libreV ? `Sujet libre écrit par l'utilisateur (« ${libreV} ») : les mêmes règles de sécurité que pour les 52 sujets (droits, santé, argent, faits divers récents, rien de sexuel ni d'humiliant ; recettes/categories.md). Ce qui les enfreint est bloquant.\n` : v.categorie && CH.CLAP_REGLES_SUJET[v.categorie] ? `Règle propre à son sujet (« ${CATEGORIES[v.categorie]?.[0] || v.categorie} », recettes/categories.md) : ${CH.CLAP_REGLES_SUJET[v.categorie]} Ce qui l'enfreint est bloquant.\n` : '';
	return `Tu es le CONTRÔLEUR de Clap. Tu n'as pas fabriqué cette vidéo : un autre l'a faite, et elle peut partir seule sur les réseaux. Ton rôle : trouver toute erreur avant qu'un spectateur la voie. Tu ne corriges rien toi-même et tu ne modifies aucun fichier, sauf ton rapport. Tu ne lances aucun outil payant (jamais outils/voix.py).
La vidéo : ${dv}/ (compte « ${c} »). Sa fiche : ${JSON.stringify(fiche)}
${consigneStyle(v.style, dv)}${regle}${partiel ? `La vidéo elle-même a déjà été contrôlée et validée ; seuls les textes de publication ont changé. Contrôle uniquement la publication (point 6 ci-dessous), en t'aidant de ce que dit la voix :\n${donne('texte.txt')}` : `À regarder et à lire :
- ${dv}/controle/planche-*.jpg : une image par seconde de la vidéo, le temps écrit en jaune en haut à gauche. Regarde-les TOUTES, une par une.
- ${dv}/plans.tsx (le montage), si tu as un doute sur une image.
Déjà lus pour toi, juste en dessous (n'ouvre pas ces fichiers) : verification.json (le contrôle automatique déjà fait : durée, voix complète, pauses, écran noir, son ; ses problèmes sont déjà comptés, ne les répète pas), texte.txt (ce que dit la voix), phrases.txt (le moment de chaque phrase), config.json et, s'il y en a un, pauses.json.
${['verification.json', 'texte.txt', 'phrases.txt', 'config.json', 'pauses.json'].map(donne).join('')}Les sujets de la chaîne : ${(eC.categories || []).map((x) => nomSujet(x, libresC)).join(', ') || 'aucun'}. Son ton : ${({tout_public: 'tout public (aucun gros mot)', piquant: 'piquant', decale: 'très décalé (gros mots et humour gênant permis, jamais rien de sexuellement explicite)'})[eC.ton_chaine] || 'tout public (aucun gros mot)'}.
Les goûts de l'utilisateur sont des règles. Les voici, déjà relus pour toi (n'ouvre pas les fichiers gouts.md) :
${texteGouts(c)}
Cherche :
1. Les faits : chaque chiffre, date, nom ou affirmation du texte et des images, vérifié par une recherche sur le web (deux sources sérieuses). Un fait faux, ou douteux présenté comme certain = bloquant.
2. L'image : texte coupé ou qui sort de l'écran, texte qui en cache un autre (un titre posé sur une étiquette ou une enseigne), sous-titres qui cachent l'essentiel (une étiquette dans le bas de l'écran), titre et sous-titre qui disent les mêmes mots, dernière image qui ne reste pas 1,5 s après le dernier mot, faute d'orthographe dans un texte affiché, écran vide, image qui ne va pas avec ce que dit la voix à ce moment-là (compare le temps des planches avec phrases.txt), personnage ou objet coupé bizarrement, visage d'une personne réelle reconnaissable.
3. Quiz et vrai ou faux : l'ouverture « Tu fais N/N ? » est là, et N est le vrai nombre de questions ; la bonne réponse n'est ni dite ni montrée avant la fin du compte à rebours ; chaque réponse donnée comme juste est juste ; chaque question (ou affirmation) se comprend seule, à la première lecture, par quelqu'un qui ne connaît pas le sujet : elle dit en clair de quoi elle parle et ce qu'elle demande. Une question qu'on ne comprend pas = bloquant (même si la corriger demande de changer les mots dits). Pareil pour l'explication donnée après chaque réponse : une vraie phrase, comprise seule par quelqu'un qui n'y connaît rien, sans mot de métier inexpliqué ni bout de phrase ; sinon = bloquant.
4. Le texte. D'ABORD, avant toute recherche (« Clair d'abord », règle du propriétaire) : à partir de la vidéo seule (voix et planches), raconte-toi l'histoire en 3 phrases comme quelqu'un qui ne l'a jamais entendue : qui, ce qui s'est passé, où et quand, pourquoi c'était un problème ou un mystère, comment ça se dénoue, la fin. Un de ces points que la vidéo ne dit pas clairement, une étape sautée, un « il » ou « son » dont on ne sait pas de qui il parle, un mot qu'un inconnu ne comprend pas : bloquant (comme une question de quiz qu'on ne comprend pas, même si la corriger demande de changer les mots dits), avec la phrase à changer (même si tu connais l'histoire par ailleurs : seul compte ce que la vidéo dit). Puis : faute, phrase qu'on ne comprend pas, histoire qui sonne comme une dictée au lieu d'une vraie personne qui raconte à un ami (« a_regarder »), ton contraire aux goûts, aux catégories ou au ton de la chaîne, contenu interdit par CLAUDE.md (partie « Écrire »).
5. Les 3 premières secondes (règles : recettes/accroche.md, la partie la plus importante de la vidéo ; planches des temps 0, 1 et 2 s). BLOQUANT, car le montage se corrige sans repayer la voix : à 0 s l'image ne montre pas déjà le sujet dont parle la première phrase (fond vide, logo, titre de chaîne, décor qui attend, élément encore en train d'apparaître depuis rien) ; aucun texte d'enjeu lisible à l'écran à 0 ou 1 s alors que le style en demande un (tous sauf sms, miniserie, objets, presentateur, dessinvie, où l'image parle seule) ; ce texte coupé, caché par les sous-titres, ou qui contredit la voix ; pour un jeu (quiz, vrai ou faux, émojis, intrus), la première question pas encore à l'écran à 3 s. CONSEIL (« a_regarder »), car l'accroche dite ne se change plus sans nouvelle voix : une accroche faible, vague ou sans élément concret, un verrou (2 à 5 s) qui ne relance pas. Puis la rétention, toujours un conseil : quelque chose de nouveau à l'écran toutes les 1,5 à 2 s ; le mot fort de chaque phrase se voit quand il est dit ; la logique d'écriture du style est suivie.`}
6. La publication (si elle existe dans la fiche) : faute, titre qui promet autre chose que la vidéo, titre de plus de 100 caractères, plus de 5 hashtags, hashtags hors sujet.
7. Les relances (règle du propriétaire, recettes/ecriture.md « Les relances ») : regarde la vidéo comme un spectateur qui fait défiler son fil. À quel moment aurais-tu décroché, et qu'est-ce qui t'aurait retenu ? Un passage de plus de 12 s (15 s pour une vidéo de plus de 90 s) où rien de neuf n'arrive (ni nouvelle question, ni « sauf que… », ni chiffre choc, ni retournement, ni l'élément suivant d'une liste ou d'un jeu), ou une relance qui redit ce qu'on savait déjà = bloquant, avec dans « correction » ce qui t'aurait retenu. Écris aussi dans le rapport « decroche » = {"seconde": la seconde où tu aurais décroché, ou null si tu serais resté jusqu'au bout, "pourquoi": "…", "ce_qui_retiendrait": "…"}.
${avant.length ? `C'EST UN CONTRÔLE APRÈS CORRECTION. Au contrôle précédent, ces problèmes ont été signalés :\n${avant.map((p, i) => `${i + 1}. ${p.moment ? '[' + p.moment + '] ' : ''}${p.quoi}`).join('\n')}\nVérifie d'abord que chacun est corrigé (un problème pas corrigé reste « bloquant »). N'ajoute un problème nouveau que s'il est « bloquant » ; ne cherche pas de nouveaux détails.\n` : ''}SOIS INDULGENT : seules les vraies fautes sont « bloquant », c'est-à-dire ce qui ne doit pas être vu par un spectateur : un fait faux ou douteux présenté comme certain, un texte coupé, qui sort de l'écran ou en cache un autre, une faute d'orthographe dans un texte affiché ou dans la publication, un titre qui promet autre chose que la vidéo, un écran vide, une image qui contredit ce que dit la voix, une question ou une explication qu'on ne comprend pas, une réponse fausse, un contenu interdit, le visage reconnaissable d'une personne réelle (seule exception, dans une affaire criminelle : le vrai visage d'une personne condamnée définitivement pour les faits racontés, avec une image libre dont les crédits sont dans la description ; jamais une victime, un proche, un témoin, un mineur, une personne pas jugée ou acquittée, ni une image de télévision, de presse ou d'agence). Les fautes « BLOQUANT » du point 5 (les 3 premières secondes à l'image) le sont aussi. Tout le reste (rythme, goût, une image qu'on aurait pu choisir mieux, une accroche dite qu'on aurait pu rendre plus forte) est un conseil : « a_regarder ». Dans le doute, c'est un conseil.
Écris ton rapport, et seulement lui, dans ${dv}/relecture.json :
{"ok": true ou false, "resume": "une phrase simple pour l'utilisateur", "decroche": {"seconde": 18 ou null, "pourquoi": "…", "ce_qui_retiendrait": "…"}, "problemes": [{"gravite": "bloquant" ou "a_regarder", "quoi": "le problème, en français simple", "moment": "12 s" (s'il se voit à un moment précis), "correction": "ce que le fabricant doit faire", "nouvelle_voix": true seulement si le corriger oblige à changer les mots dits (sinon false)}]}
"ok" vaut true seulement s'il n'y a aucun problème « bloquant ». Puis arrête-toi.`;
}
/** 3.25 : la voix de la vidéo a été fabriquée gratuitement sur l'ordinateur (voix_libre.json, écrit par outils/voix_libre.py) */
export function voixGratuiteFaite(dv) {
	if (!fs.existsSync(path.join(dv, 'voix_libre.json'))) return false;
	// 3.33 : le client a pu la remplacer depuis par une voix ElevenLabs. Le fichier de l'ancienne voix gratuite restait là : une
	// correction aurait demandé de « refaire la voix gratuite », et c'est la voix payante qui serait repartie, sans son accord
	try { const x = JSON.parse(fs.readFileSync(path.join(dv, 'reglages.json'), 'utf8')).voix; return !(x?.id && x.moteur !== 'qwen'); } catch { return true; }
}
/** 3.25 : ce problème ne se corrige qu'en changeant les mots dits (donc avec une nouvelle voix) */
export function demandeVoix(p) {
	if (p.source === 'relecteur') return p.nouvelle_voix === true;
	return p.source === 'auto' && /^la voix (ne dit pas|dit en trop|ressemble peu)|^le nombre « .* » n'est pas entendu/.test(String(p.quoi || ''));
}
export function resumeNouvelleVoix(aVoix) {
	const un = aVoix.length === 1;
	return `${un ? 'Ce problème' : 'Ces problèmes'} ne ${un ? 'se corrige' : 'se corrigent'} qu’en changeant des mots dits, donc avec une nouvelle voix, que je ne paie jamais sans toi : `
		+ aVoix.map((p) => p.quoi).join(' ; ').slice(0, 400)
		+ `. Si la vidéo te va quand même, clique « Elle me va comme ça » ; sinon, « Refaire avec une nouvelle voix » dans sa salle de montage.`;
}
/** 3.27 : le problème « le début n'a pas été (re)jugé » de outils/verifier.py : le contrôleur fait lui-même juger le début */
export const sansJugementDebut = (p) => /^début : (le vrai début n’a pas été jugé|la vidéo a été refaite depuis le jugement du début|debut-jugement\.json illisible)/.test(String(p?.quoi || ''));
/** 3.28 : la carte attend le client (« À revoir », « Clique Recontrôler ») pour cette seule raison : le début n'avait pas été jugé */
export const bloqueeSurDebut = (k) => {
	if (!k || (k.statut !== 'bloquee' && k.statut !== 'erreur')) return false;
	const graves = (k.problemes || []).filter((p) => p.gravite === 'bloquant' || p.gravite === 'a_corriger');
	if (graves.length) return graves.every(sansJugementDebut);
	return k.statut === 'erreur' && /faire juger le début/.test(String(k.resume || ''));   // l'arrêt de la 3.27 quand le juge ne répondait pas
};
async function controler({c, v, s, partiel}, poste) {
	const ESSAIS_DEBUT_MAX = 3;
	const panneControle = (p) => /^(planches : les images de contrôle n’ont pas pu|contrôle impossible \(la durée de la vidéo\))/.test(String(p?.quoi || ''));
	// Claude ne peut pas travailler maintenant : limite du forfait (ou plus de crédit) jusqu'à une heure dite, ou compte déconnecté
	const claudeIndisponible = () => chef.connecte === false || !!(chef.pauseJusqua && new Date(chef.pauseJusqua).getTime() > Date.now());
	const dv = path.join(dossier(c), 'videos', v.id), tours = v.controle?.tours || 0, echecs = v.controle?.echecs || 0;
	// « Arrêter le contrôle » (poste.arrete) : plus rien n'est écrit, la décision du client reste
	const maj = (o) => { if (poste.arrete) return; modifier(c, (x) => { const vv = x.videos?.[v.id]; if (vv) vv.controle = {...(vv.controle || {}), ...o}; }); };
	const passages = (v.controle?.passages || 0) + 1;
	// au tour d'après une correction, le relecteur vérifie ces problèmes-là et ne cherche pas de nouveaux détails
	const avant = tours > 0 ? (v.controle?.problemes || []).filter((p) => p.gravite === 'bloquant' || p.gravite === 'a_corriger') : [];
	if (passages > PASSAGES_MAX) {
		journal('contrôle : plafond atteint', c, v.id, PASSAGES_MAX + ' passages');
		// 3.29 : le poste est rendu ici aussi. Avant, il restait pris pour toujours : sur un ordinateur à un seul poste, plus aucune
		// demande ni aucun contrôle ne démarrait jusqu'à la fermeture de Clap (« le contrôleur n'intervient plus du tout »).
		chef.postes.delete(poste.cle);
		return maj({statut: 'bloquee', sig_video: s.video, sig_textes: s.textes, resume: `J’ai contrôlé cette vidéo ${PASSAGES_MAX} fois sans arriver au bout. Regarde-la : si elle te va, clique « Elle me va comme ça » ; sinon, dis-moi ce qui ne va pas, ou clique « Recontrôler ».`});
	}
	maj({statut: 'en_cours', depuis: new Date().toISOString(), sig_video: s.video, sig_textes: s.textes, tours, passages, problemes: [], resume: ''});
	const debut = Date.now();
	try {
		// 3.27 (« ça continue de beuguer, il ne doit plus jamais arriver ») : une vidéo s'arrêtait sur « À revoir » avec « le vrai
		// début n'a pas été jugé » : le contrôle exige un jugement du début de CETTE vidéo-là, mais personne ne le refaisait quand la
		// vidéo était remontée (une correction, une autre musique, un début refait). Le contrôleur le fait maintenant lui-même avant
		// chaque contrôle, quand il manque (gratuit : l'abonnement Claude, deux à quatre minutes). Le juge peut remettre un meilleur
		// montage gardé : la vidéo contrôlée est alors celle-là.
		poste.derniere = 'fait juger le vrai début de la vidéo';
		const jd = await outil([path.join(RACINE, 'outils', 'juge_debut.py'), '--compte', c, '--video', v.id, '--si-besoin'], 30, poste);
		if (poste.arrete) return;
		if (chef.arret || chef.coupe) return maj({statut: 'a_refaire', passages: passages - 1});
		if (jd.code !== 0) journal('contrôle : juge du début', c, v.id, String(jd.err || '').trim().split('\n').pop()?.slice(0, 300) || 'sans message');
		// 3.29 (« le contrôleur n'intervient plus du tout », chez un client) : Claude n'est pas disponible (limite du forfait, plus de
		// crédit, compte déconnecté) : ni le juge ni le relecteur ne peuvent passer. On n'insiste pas : avant, le contrôle automatique
		// tournait quand même (jusqu'à 75 minutes sur un ordinateur lent) pour rien, puis recommençait toutes les 5 à 60 minutes, et
		// la carte restait sur « En attente du contrôleur » sans dire pourquoi. Le chef d'orchestre attend lui-même le retour de
		// Claude, et la carte dit ce qu'elle attend.
		if (jd.code !== 0 && claudeIndisponible()) {
			// le juge refusé « compte déconnecté » alors que Clap voyait le compte relié (ni pause du forfait, ni programme absent) :
			// compté comme pour le relecteur. Avant, rien ne comptait ces refus : 20 secondes plus tard Clap revoyait le compte
			// « connecté », relançait le contrôle, le juge était refusé de nouveau, sans fin, et l'écran « Relie ton compte » ne
			// restait jamais affiché. Au troisième refus, Clap attend que le client relie son compte.
			const enPause = !!(chef.pauseJusqua && new Date(chef.pauseJusqua).getTime() > Date.now());
			const refus = chef.connecte === false && !enPause && !chef.claudeAbsent && !chef.relier;
			const n = (v.controle?.deconnexions || 0) + (refus ? 1 : 0);
			if (refus && n >= 3) { chef.relier = true; chef.relierA = Date.now(); journal('contrôle : juge du début refusé « déconnecté » 3 fois de suite, j’attends que le compte soit relié', c, v.id); }
			else journal('contrôle : Claude n’est pas disponible, le contrôle attend son retour', c, v.id);
			return maj({statut: 'a_refaire', passages: passages - 1, reessai: null, resume: '', deconnexions: refus && n >= 3 ? 0 : n});
		}
		try { const s2 = signature(c, lire(c).videos?.[v.id] || v); if (s2 && (s2.video !== s.video || s2.textes !== s.textes)) { s = s2; maj({sig_video: s.video, sig_textes: s.textes}); } }
		catch (e) { journal('contrôle : signature après le juge du début', c, v.id, String(e).slice(0, 200)); }
		poste.derniere = 'contrôle la vidéo';
		const r = await outil([path.join(RACINE, 'outils', 'verifier.py'), '--compte', c, '--video', v.id], 75, poste);   // il attend son tour dans l'atelier du moteur (un montage peut passer avant)
		if (poste.arrete) return;   // arrêté par le client pendant le contrôle automatique : pas de relecture (elle coûte le forfait)
		if (chef.arret || chef.coupe) return maj({statut: 'a_refaire', passages: passages - 1});   // Clap quitté : ce n'est pas un échec
		const ver = r.code === 0 ? json(path.join(dv, 'verification.json'), null) : null;
		// 3.27 : si le juge du début n'a pas pu passer (limite du forfait Claude, Claude déconnecté), ce n'est pas une faute de la
		// vidéo : on réessaie plus tard, au lieu d'envoyer la vidéo en correction pour rien.
		// 3.28 (« ça doit tout le temps passer, un client ne doit jamais attendre sa vidéo ») : plus jamais « Clique Recontrôler »
		// pour ça. Clap réessaie tout seul, de plus en plus espacé (5, 10, 20, 40 puis 60 minutes au plus), sans compter d'échec
		// ni de passage, jusqu'à ce que le juge réponde ; les autres vidéos se contrôlent pendant ce temps.
		// 3.29 : jamais sans fin. Ce n'est plus Claude qui manque (ce cas-là attend plus haut) : c'est le juge lui-même qui est en
		// panne sur cet ordinateur. Trois essais (5 puis 10 minutes d'écart) ; au troisième échec, la vidéo est contrôlée quand même :
		// le relecteur regarde lui aussi les 3 premières secondes, et la remarque « début pas jugé » devient un simple conseil.
		// Avant, la vidéo attendait pour toujours derrière un juge qui ne répondrait jamais.
		let debutNonJuge = false;
		if (ver && jd.code !== 0 && (ver.problemes || []).some(sansJugementDebut)) {
			const essais = (v.controle?.essais_debut || 0) + 1;
			if (essais < ESSAIS_DEBUT_MAX) {
				const minutes = Math.min(60, 5 * 2 ** (essais - 1));
				journal('contrôle : début pas jugé, contrôle à refaire', c, v.id, `essai ${essais} sur ${ESSAIS_DEBUT_MAX}, dans ${minutes} min`);
				return maj({statut: 'a_refaire', passages: passages - 1, essais_debut: essais, reessai: new Date(Date.now() + minutes * 60e3).toISOString(),
					resume: 'Je fais juger le début de la vidéo : le juge n’a pas répondu, je réessaie tout seul dans quelques minutes.'});
			}
			journal('contrôle : le juge du début ne répond pas sur cet ordinateur, la vidéo est contrôlée sans lui', c, v.id, `${essais} essais`);
			debutNonJuge = true;
			ver.problemes = ver.problemes.map((p) => (sansJugementDebut(p) ? {...p, gravite: 'a_regarder'} : p));
		}
		if (!ver) {
			// la dernière ligne d'une erreur Python dit ce qui s'est passé : elle passe en premier (le rapport d'aide coupe à 160 signes)
			const der = String(r.err || '').trim().split('\n').map((l) => l.trim()).filter(Boolean).pop() || 'sans message';
			journal('contrôle automatique impossible', c, v.id, der.slice(0, 300), '|', String(r.err || '').slice(-400).replace(/\s+/g, ' '));
			// une panne technique se réessaie une fois toute seule (avant : la vidéo n'était plus jamais contrôlée ni publiée)
			return maj(echecs + 1 >= 2 ? {statut: 'erreur', echecs: echecs + 1, resume: 'Le contrôle automatique n’a pas pu se faire. Clique « Recontrôler » ; si ça recommence, relance Clap.'} : {statut: 'a_refaire', echecs: echecs + 1});
		}
		// 3.29 : le contrôle n'a pas pu lire la vidéo ou préparer ses images : c'est un outil de Clap qui est en panne, pas la vidéo
		// (outils/verifier.py l'écrit en problème pour ne rien perdre de ce qu'il a trouvé). Pas de relecteur (il relirait sans les
		// images), pas de correction (le fabricant referait un rendu pour rien) : Clap réessaie, répare ses outils au deuxième
		// échec, et au troisième dit au client ce qui se passe, sans compter de passage.
		const panne = (ver.problemes || []).find(panneControle);
		if (panne) {
			const n = (v.controle?.pannes || 0) + 1;
			journal('contrôle : un outil de Clap est en panne, pas la vidéo', c, v.id, `essai ${n} sur 3`, String(panne.quoi).slice(0, 240));
			if (n >= 3) return maj({statut: 'erreur', pannes: 0, problemes: [], resume: 'Je n’ai pas pu contrôler cette vidéo : un de mes outils ne marche pas sur cet ordinateur, la vidéo elle-même n’est pas en cause. Clique « Vérifier et réparer le moteur vidéo » dans Coulisses › Aide, puis « Recontrôler » ici. Si la vidéo te va, clique « Elle me va comme ça ».'});
			if (n === 2) chef.reparerMoteur = true;   // le chef d'orchestre lance la réparation (elle n'est pas appelable d'ici)
			return maj({statut: 'a_refaire', passages: passages - 1, pannes: n, reessai: new Date(Date.now() + (n === 1 ? 2 : 10) * 60e3).toISOString(),
				resume: 'Je n’ai pas pu lire cette vidéo pour la contrôler : je vérifie mes outils et je réessaie tout seul dans quelques minutes.'});
		}
		try { fs.unlinkSync(path.join(dv, 'relecture.json')); } catch {}
		poste.derniere = 'relit la vidéo (faits, images, textes)';
		if (poste) poste.style = v.style || null;
		const ctx = await claudeTache(consigneRelecture(c, v, partiel, avant), 'controle-' + v.id, poste, 'controle');
		noterConso('controle', ctx, debut);
		if (poste.arrete) return;
		if (chef.arret || chef.coupe) return maj({statut: 'a_refaire', passages: passages - 1});   // Clap quitté pendant la relecture : on la refera, sans compter d'échec
		// 3.29 : la limite du forfait, une panne passagère de Claude ou une déconnexion ne sont pas des échecs de la vidéo : le
		// passage est rendu. Avant, cinq limites de suite donnaient « J'ai contrôlé cette vidéo 5 fois sans arriver au bout », à tort.
		if (ctx.limite) {
			chef.pauseJusqua = new Date(Math.max(ctx.limite.getTime(), Date.now() + 2 * 60000)).toISOString(); chef.pauseCredits = !!ctx.credits; chef.pausePanne = !!ctx.panne;
			journal(ctx.panne ? 'contrôle : Claude ne répond pas, pause jusqu’à' : 'contrôle : limite du forfait Claude, pause jusqu’à', chef.pauseJusqua, c, v.id);
			return maj({statut: 'a_refaire', passages: passages - 1, reessai: null, resume: ''});
		}
		const rel = json(path.join(dv, 'relecture.json'), null);
		if (!rel || !Array.isArray(rel.problemes)) {
			if (ctx.deconnecte) {
				// « déconnecté » alors que Clap voit le compte connecté : trois fois au plus, puis Clap attend que le client relie son
				// compte (la page lui montre comment, et la carte dit ce qu'elle attend). Le contrôle reprend alors tout seul : rien à
				// recliquer, et ce n'est jamais compté comme un contrôle raté.
				const n = (v.controle?.deconnexions || 0) + 1;
				if (n >= 3) { chef.connecte = false; chef.relier = true; chef.relierA = Date.now(); journal('contrôle : compte Claude déconnecté 3 fois de suite, j’attends qu’il soit relié', c, v.id); }
				return maj({statut: 'a_refaire', passages: passages - 1, deconnexions: n >= 3 ? 0 : n, reessai: null, resume: ''});
			}
			return maj(echecs + 1 >= 2 ? {statut: 'erreur', echecs: echecs + 1, resume: 'Le relecteur n’a pas pu finir. Clique « Recontrôler ».'} : {statut: 'a_refaire', echecs: echecs + 1});
		}
		const P = [...(partiel ? ver.problemes.filter((p) => /publication|titre|hashtag/.test(p.quoi)) : ver.problemes).map((p) => ({...p, source: 'auto'})),
			...rel.problemes.map((p) => ({gravite: p.gravite === 'bloquant' ? 'bloquant' : 'a_regarder', quoi: String(p.quoi || ''), moment: p.moment || '', correction: p.correction || '', source: 'relecteur', ...(p.nouvelle_voix === true ? {nouvelle_voix: true} : {})}))];
		const graves = P.filter((p) => p.gravite === 'bloquant' || p.gravite === 'a_corriger');
		// 3.25 (« toutes les vidéos ne passent plus, on doit tout le temps les refaire ») : un problème qui ne se corrige qu'en
		// changeant les mots dits demande une nouvelle voix. Payante, Clap ne la paie jamais seul : la demande de correction ne
		// servait à rien (le fabricant ne pouvait rien changer) et la carte finissait sur « À revoir » après un tour perdu. Elle
		// s'arrête maintenant tout de suite et dit pourquoi ; une voix gratuite, elle, se refait dans la correction.
		const gratuite = voixGratuiteFaite(dv);
		const aVoix = graves.filter(demandeVoix), sansVoix = graves.filter((p) => !demandeVoix(p));
		const aCorriger = gratuite ? graves : sansVoix;
		const base = {problemes: P, resume: String(rel.resume || ''), planches: ver.planches || [], date: new Date().toISOString(), echecs: 0, essais_debut: 0, deconnexions: 0, reessai: null, pannes: 0, debut_non_juge: debutNonJuge,
			...(rel.decroche && typeof rel.decroche === 'object' ? {decroche: {seconde: Number.isFinite(+rel.decroche.seconde) && rel.decroche.seconde !== null ? +rel.decroche.seconde : null, pourquoi: String(rel.decroche.pourquoi || ''), ce_qui_retiendrait: String(rel.decroche.ce_qui_retiendrait || '')}} : {})};
		journal('contrôle', c, v.id, graves.length ? graves.length + ' problème(s)' : 'ok'); noterDuree('controle', (Date.now() - debut) / 1000);
		if (!graves.length) return maj({...base, statut: 'ok', passages: 0});
		if (!aCorriger.length) return maj({...base, statut: 'bloquee', tours, resume: resumeNouvelleVoix(aVoix)});
		if (tours >= TOURS_MAX) return maj({...base, statut: 'bloquee', tours});
		const message = `Le contrôleur a trouvé ${aCorriger.length} problème(s) dans cette vidéo. Corrige-les tous :\n` + aCorriger.map((p, i) => `${i + 1}. ${p.moment ? '[' + p.moment + '] ' : ''}${p.quoi}${p.correction ? ' → ' + p.correction : ''}`).join('\n')
			+ (gratuite && aVoix.length ? `\nLa voix de cette vidéo est gratuite : pour un problème qui demande d'autres mots, réécris texte.txt et texte_joue.txt (même accroche, mêmes règles d'écriture, outils/ecriture.py), range voix.mp3, voix_finale.wav et minutage.json dans ancien-<date>/, refais la voix gratuite (« ${PYN} outils/voix.py <dossier> --oui » : seules les phrases changées sont relues), puis outils/prepare.py et le rendu.` : '')
			+ (!gratuite && aVoix.length ? `\nNe touche pas aux mots dits : ${aVoix.length} autre(s) problème(s) demandent une nouvelle voix payante, le client décidera.` : '')
			+ (aCorriger.every((p) => p.source === 'auto' && p.textes === true)
				? `\nCes problèmes ne touchent que les textes de publication : corrige-les dans « publication » (outils/etat.py), sans refaire le rendu ni la voix, puis relance « ${PYN} outils/verifier.py --compte ${c} --video ${v.id} ». Ne touche ni à « diffusion » ni à « publier ».`
				: `\nPuis refais le rendu final, fais juger le vrai début (« ${PYN} outils/juge_debut.py --compte ${c} --video ${v.id} ») et relance « ${PYN} outils/verifier.py --compte ${c} --video ${v.id} » jusqu'à ce qu'il ne trouve plus rien de grave. Ne touche ni à « diffusion » ni à « publier ». Ne paie jamais une nouvelle voix : si c'est le seul moyen, explique pourquoi dans le mot de fin.`);
		if (poste.arrete) return;
		modifier(c, (x) => { x.demandes.push({type: 'corriger', video: v.id, message, source: 'controleur', id: nouvelId(), statut: 'en_attente', quand: new Date().toISOString(), compte: c});
			const vv = x.videos?.[v.id]; if (vv) vv.controle = {...(vv.controle || {}), ...base, statut: 'correction', tours: tours + 1}; });
	} catch (e) {
		journal('contrôle, erreur :', c, v.id, String(e?.stack || e).slice(0, 400));
		maj({statut: 'a_refaire'});   // jamais « en cours » pour toujours ; le plafond des passages arrête une erreur qui revient
	} finally { chef.postes.delete(poste.cle); }
}
/** 3.37 : une série demandée à la main (« Une série en N parties »). Avant, la même demande écrivait les N parties d'un coup, et Pilote les
 *  fabriquait toutes aussitôt, pour des jours lointains. Maintenant elle écrit l'histoire entière et la partie 1 ; chaque suite a sa
 *  demande, qui part quand la partie d'avant est finie, la veille de sa sortie (app/ordre.mjs). */
function suitesDeSerie(e, id) {
	const d = (e.demandes || []).find((x) => x.id === id); if (!d || d.statut !== 'faite') return 0;
	const v = e.videos?.[d.video]; if (!v?.serie?.id || Number(v.serie.partie) !== 1) return 0;
	const s = e.series?.[v.serie.id] || {}, total = Math.min(5, Number(v.serie.total) || Number(d.parties) || 0); let n = 0;
	for (let k = 2; k <= total; k++) {
		const meme = (x) => x?.serie?.id === v.serie.id && Number(x.serie.partie) === k;
		if (Object.values(e.videos || {}).some(meme) || (e.plan || []).some((x) => meme(x) && !x.supprimee) || (e.demandes || []).some((x) => x.type === 'nouvelle_video' && meme(x))) continue;
		const titre = String(s.titre || v.titre || 'La suite').replace(/\s*\(partie \d+\/\d+\)\s*$/i, '');
		e.demandes.push({type: 'nouvelle_video', sujet: `${titre} (partie ${k}/${total})`, serie: {id: v.serie.id, partie: k, total}, ...(v.categorie ? {categorie: v.categorie} : {}), ...(v.style ? {style: v.style} : {}), ...(v.duree ? {duree: v.duree} : {}),
			source: 'serie', id: nouvelId(), statut: 'en_attente', quand: new Date().toISOString(), compte: d.compte}); n++;
	}
	return n;
}
/** la partie d'avant a été supprimée ou annulée par le client : les suites qui l'attendaient n'ont plus lieu d'être */
function annulerSuitesOrphelines(e) {
	for (let encore = true; encore;) { encore = false;
		for (const d of e.demandes || []) { if (d.type !== 'nouvelle_video' || d.source !== 'serie' || d.statut !== 'en_attente' || !d.serie?.id) continue;
			const avant = (x) => x?.serie?.id === d.serie.id && Number(x.serie.partie) === Number(d.serie.partie) - 1;
			if (Object.values(e.videos || {}).some(avant) || (e.demandes || []).some((x) => x.type === 'nouvelle_video' && avant(x) && !['annulee', 'faite'].includes(x.statut))) continue;
			d.statut = 'annulee'; encore = true; } }
}
/** ce qu'une demande occupe : sa vidéo, sa nouvelle vidéo, ou toute la chaîne ; et l'argent pour un paiement */
function placeDe(d) {
	const c = d.compte;
	// 2.98 : la troupe de voix n'occupe plus toute la chaîne (elle bloquait l'écriture des 3 premières vidéos d'une nouvelle
	// chaîne pendant plus d'une heure sur un ordinateur lent, 7 décembre 2026) ; une seule troupe se fait à la fois par chaîne
	if (d.type === 'troupe_voix') return {compte: c, cle: `${c}/troupe`, chaine: false, argent: false};
	return {compte: c, cle: d.video ? `${c}/video/${d.video}` : d.type === 'nouvelle_video' ? `${c}/nouvelle/${d.id}` : `${c}/chaine/${d.id}`,
		chaine: !d.video && d.type !== 'nouvelle_video', argent: d.type === 'payer_voix' || d.type === 'extrait_voix' || d.type === 'dessiner_voix'};
}
/** 2.98 : la voix gratuite d'une vidéo qui n'a pas encore sa voix de troupe attend la troupe en préparation (quelques minutes :
 *  des voix prêtes de Clap), pour que chaque type de vidéo garde toujours la même voix */
function attendTroupe(d) {
	if (d.type !== 'payer_voix' || !d.video || !voixGratuite(d.compte)) return false;
	const e = lire(d.compte);
	if (e.videos?.[d.video]?.voix_video) return false;
	return (e.demandes || []).some((x) => x.type === 'troupe_voix' && ['en_attente', 'en_cours'].includes(x.statut));
}
/** 3.37 : seulement les vidéos du jour et du lendemain, et une vidéo finie avant d'en commencer une autre (app/ordre.mjs) */
const ordre = installerOrdre({P, lire, liste, controleOk, jourAujourdhui: (e) => jourAujourdhui(e), creneauDe, postes: () => chef.postes.values()});
/** cette demande peut-elle démarrer à côté de celles qui tournent ? */
function peutDemarrer(d, photo = ordre.photo()) {
	if (attendVoixGratuite(d) || attendTroupe(d) || ordre.retient(d, photo)) return false;
	const p = placeDe(d);
	for (const x of chef.postes.values()) {
		if (x.travail?.id === d.id || x.cle === p.cle) return false;
		const meme = x.travail?.compte === p.compte;
		if (meme && (p.chaine || x.chaine)) return false;
		if (p.argent && x.argent) return false;
	}
	return true;
}
/** une demande restée « en cours » sans personne pour la faire (Clap fermé ou ordinateur éteint en plein travail) : elle
 *  reprend toute seule (sinon elle bloquerait la chaîne pour toujours, et Pilote, qui lance une vidéo à la fois, attendrait
 *  sans fin ; vu le 3 décembre 2026). Une demande réellement en train de se faire a toujours un poste ouvert. */
function reprendreAbandonnees() {
	const actives = new Set([...chef.postes.values()].map((x) => x.travail?.id).filter(Boolean));
	for (const c of liste().comptes) {
		const D0 = lire(c.id).demandes || [];
		const ids = D0.filter((d) => d.statut === 'en_cours' && !actives.has(d.id)).map((d) => d.id);
		// 3.29 : ce compteur s'appelait « reprise », comme le lien d'un travail arrêté vers la demande qui le reprend : une demande
		// reprise toute seule une fois, puis arrêtée par le client, ne pouvait plus être ni reprise ni retirée. Les anciens
		// compteurs sont rangés sous leur nouveau nom.
		const anciens = D0.some((d) => typeof d.reprise === 'number');
		if (!ids.length && !anciens) continue;
		modifier(c.id, (e) => { for (const d of e.demandes || []) {
			if (typeof d.reprise === 'number') { d.reprises_auto = d.reprise; delete d.reprise; }
			if (!(ids.includes(d.id) && d.statut === 'en_cours' && !actives.has(d.id))) continue;
			d.reprises_auto = (d.reprises_auto || 0) + 1;
			// trois reprises sans aboutir : elle s'arrête et le dit, au lieu de tourner en rond
			if (d.reprises_auto > 3) { d.statut = 'erreur'; d.reponse = 'Cette demande s’est arrêtée plusieurs fois en route (Clap fermé ou ordinateur éteint pendant le travail). Relance-la quand Clap peut rester ouvert.'; }
			else d.statut = 'en_attente'; } });
		if (ids.length) journal('demandes abandonnées, reprises', c.id, ids.join(','));
	}
}
/** 2.87 : les voix gratuites coupées en route avant cette version (« La voix n'a pas pu se faire », 6 décembre 2026) repartent
 *  une fois toutes seules, gratuitement : seulement une voix gratuite (prix 0) ou un montage, pour une vidéo toujours sans voix
 *  (ou sans vidéo montée), sans autre demande en cours pour elle. Jamais une voix payante. */
const COUPEE = 'Clap n’a pas pu finir cette demande.';
let voixCoupeesReprises = false;
function reprendreVoixCoupees() {
	for (const c of liste().comptes) if (lire(c.id).ma_voix?.etat === 'en_cours' && !maVoixEnCours.has(c.id))
		modifier(c.id, (e) => { if (e.ma_voix?.etat === 'en_cours' && !maVoixEnCours.has(c.id)) e.ma_voix = {etat: 'erreur', message: 'Clap a été fermé pendant la copie de ta voix : renvoie ton enregistrement.', quand: new Date().toISOString()}; });
	if (voixCoupeesReprises) return; voixCoupeesReprises = true;
	for (const c of liste().comptes) {
		const e0 = lire(c.id), ids = [];
		for (const d of e0.demandes || []) {
			if (d.statut !== 'erreur' || d.relance || !String(d.reponse || '').startsWith(COUPEE)) continue;
			if (!((d.type === 'payer_voix' && Number(d.prix) === 0) || d.type === 'monter')) continue;
			const v = e0.videos?.[d.video]; if (!v || (d.type === 'payer_voix' ? v.voix : v.video)) continue;
			if ((e0.demandes || []).some((x) => x !== d && x.video === d.video && ['en_attente', 'en_cours', 'attente_moteur'].includes(x.statut))) continue;
			if (ids.some((i) => (e0.demandes.find((x) => x.id === i) || {}).video === d.video)) continue;
			ids.push(d.id);
		}
		if (!ids.length) continue;
		modifier(c.id, (e) => { for (const d of e.demandes || []) if (ids.includes(d.id) && d.statut === 'erreur') { d.statut = 'en_attente'; d.relance = 1; d.reponse = REPRISE; } });
		journal('voix coupées avant 2.87, reprises', c.id, ids.join(','));
	}
}
/** 3.29 : ce que Clap fait lui-même, sans Claude : vérifier l'installation, et la voix gratuite d'un texte déjà écrit */
const sansClaude = (d) => d.type === 'verifier_kit' || (d.type === 'payer_voix' && Number(d.prix) === 0 && voixDirectePossible(d));
/** 3.29 : ce qui empêche Clap d'écrire (disque plein, état de la chaîne tenu par un autre programme) : noté pour la page */
function noterBlocage(e) {
	const m = String(e?.message || e || ''), raison = e?.code === 'ENOSPC' || /ENOSPC|no space left/i.test(m) ? 'disque' : /est tenu par un autre programme|EBUSY|EPERM|EACCES/.test(m) || ['EBUSY', 'EPERM', 'EACCES'].includes(e?.code) ? 'fichier' : null;
	if (raison) chef.blocage = {raison, vu: Date.now()};
}
function lancerDemande(d) {
	const p = placeDe(d), poste = ouvrirPoste(p.cle, {id: d.id, type: d.type, compte: d.compte, video: d.video || null}, 'lit ta demande');
	poste.chaine = p.chaine; poste.argent = p.argent;
	traiter(d, poste).catch((e) => { journal('chef :', String(e)); noterBlocage(e); chef.postes.delete(poste.cle); });
}
/** une vidéo montée n'attend pas le contrôleur plus longtemps derrière les demandes */
const ATTENTE_CONTROLE_MAX = 10 * 60000;
/** des demandes attendent-elles que le moteur vidéo soit prêt ? */
function attendentLeMoteur() { return liste().comptes.some((c) => (lire(c.id).demandes || []).some((d) => d.statut === 'attente_moteur')); }
async function boucleChef() {
	let pilote = 0;
	for (;;) {
		try {
			if (Date.now() - pilote > 60000) { pilote = Date.now(); for (const c of liste().comptes) try { realignerVoix(c.id); } catch {} reprendreAbandonnees(); try { reprendreVoixCoupees(); } catch {}
				// 3.29 : Pilote se recharge si la licence n'avait pas pu se lire au démarrage (il restait éteint jusqu'à 6 heures)
				try { await chargerAuto(); } catch (e) { journal('Pilote, chargement :', String(e).slice(0, 200)); }
				// le modèle du forfait, pris à la place de celui du client faute de crédit : le sien est réessayé au bout de 6 heures
				if (chef.modele && Date.now() - (chef.modeleDepuis || 0) > 6 * 3600e3) chef.modele = null;
				await lancerCourt([path.join(RACINE, 'outils', 'attendre.py'), '0', ...(AUTO ? ['--pilote'] : [])]); }
			if (chef.arret) return;
			// 3.29 : chef.coupe = une mise à jour forcée vient de couper les travaux : rien ne repart avant le redémarrage (avant, le
			// travail coupé était relancé dans les deux secondes, puis coupé de nouveau par le redémarrage)
			if (majEnCours() || chef.coupe) { await pause(2000); continue; }
			if (!licenceOk()) { await pause(5000); continue; }
			// les recettes doivent s'ouvrir (licence active sur cet ordinateur) : sinon Claude ne saurait pas travailler
			if (!recettesPretes()) { if ((LIC.sceauManquant() || RECETTES.etat() === 'fermees') && Date.now() - chef.essaiSceau > 5 * 60000) { chef.essaiSceau = Date.now(); await LIC.verifier(true).catch(() => {}); } await pause(5000); continue; }
			// 3.29 : le disque plein, ou l'état de la chaîne tenu par un autre programme : avant, la même demande était relancée toutes
			// les 0,4 seconde, sans un mot, et la page répondait à peine. On attend 30 secondes, et la page dit pourquoi.
			if (chef.blocage && Date.now() - chef.blocage.vu < 30000) { await pause(3000); continue; }
			// le moteur vidéo pas prêt et personne ne le prépare : il repart (il n'a pas besoin de Claude, il passe donc avant ses portes)
			// 3.29 : si le moteur n'est pas prêt et que personne ne le prépare (un contrôle raté au démarrage, par exemple), des vidéos
			// montées attendaient le contrôleur pour toujours : il le fait repartir lui-même (au plus toutes les 30 minutes après un échec)
			// (et les demandes qui attendent le moteur, « attente_moteur » : elles ne repartaient que s'il y avait une vidéo à contrôler)
			// 3.29 : le contrôleur a buté deux fois sur un de ses outils (lecture de la vidéo, images de contrôle) : le moteur se vérifie
			if (chef.reparerMoteur && !moteur.travail) { chef.reparerMoteur = false; try { lancerReparation({force: true}); } catch (e) { journal('contrôle, moteur :', String(e).slice(0, 200)); } }
			if (!moteurPret() && !moteur.travail && Date.now() - (chef.moteurVu || 0) > 60000) { chef.moteurVu = Date.now(); try { if (aControler() || attendentLeMoteur()) lancerReparation(); } catch (e) { journal('contrôle, moteur :', String(e).slice(0, 200)); } }
			// 3.29 : le moteur est prêt, mais des demandes l'attendent encore (une réparation coupée sans résultat ne les faisait jamais
			// repartir : la carte disait « Réparer le moteur » alors que rien n'était cassé) : elles repartent
			if (moteurPret() && Date.now() - (chef.moteurRepris || 0) > 60000) { chef.moteurRepris = Date.now(); if (attendentLeMoteur()) { moteur.echecA = 0; reprendreApresMoteur(false); } }
			// 3.29 : ce qui ne demande pas Claude ne l'attend pas. Pendant une pause du forfait ou avec un compte à relier, « Vérifier
			// mon installation » et la voix gratuite que Clap fabrique lui-même ne démarraient pas (chez un client, le 15 décembre 2026).
			if ((!chef.connecte || chef.pauseJusqua) && chef.postes.size < POSTES_MAX) {
				const d0 = enAttente().find((x) => sansClaude(x) && peutDemarrer(x));
				if (d0) { lancerDemande(d0); await pause(400); continue; }
			}
			// 3.34 : l'outil qui relie Clap à Claude change de version : rien ne démarre pendant ce temps (une seconde ou deux) ; et s'il est
			// trop vieux pour Claude, les demandes attendent la nouvelle version
			if (outilClaude.suivi.echange) { await pause(500); continue; }
			if (chef.outilVieux) { renouvelerOutil(); await pause(3000); continue; }
			if (!chef.connecte) {
				// 3.29 : après une déconnexion, 20 secondes avant de revérifier (un compte vu « connecté » mais qui refuse le travail
				// relançait la demande sans fin) ; chef.relier : trois refus de suite, Clap attend que le client relie son compte
				// (sauf si c'est le programme qui manque : lui se remet tout seul, plus bas)
				// 3.29 (troisième relecture) : avec « compte à relier », Clap ne revérifiait plus jamais le compte tout seul : une coupure
				// d'une minute la nuit arrêtait Pilote jusqu'au retour du client. Il réessaie après 15 minutes, puis 30, puis toutes les
				// heures : si le compte répond, les demandes repartent (un seul refus suffit alors pour attendre de nouveau).
				if (chef.relier && !chef.claudeAbsent && !chef.relierA) chef.relierA = Date.now();
				if (chef.relier && !chef.claudeAbsent && Date.now() - chef.relierA > (chef.relierPas || 15) * 60000) {
					chef.relierA = Date.now(); chef.relierPas = Math.min(60, (chef.relierPas || 15) * 2);
					if (await connecte()) { chef.relier = false; chef.connecte = true; chef.essaiRelier = Date.now(); journal('compte Claude : il répond de nouveau, les demandes repartent'); continue; }
				}
				if ((chef.relier && !chef.claudeAbsent) || Date.now() - (chef.deconnecteA || 0) < 20000) { await pause(3000); continue; }
				chef.connecte = await connecte();
				if (!chef.connecte) { if (chef.claudeAbsent) await reparerClaude().catch(() => false); await pause(10000); continue; }
			}
			// la limite du forfait Claude est atteinte : rien ne démarre avant l'heure de reprise (les demandes attendent, rien n'est perdu)
			// 3.29 : à la reprise, le modèle choisi par le client dans son compte Claude est réessayé (ses crédits ont pu revenir)
			if (chef.pauseJusqua) { if (Date.now() < new Date(chef.pauseJusqua).getTime()) { await pause(15000); continue; } journal(chef.pausePanne ? 'Claude ne répondait pas : reprise' : 'limite du forfait Claude : reprise'); chef.pauseJusqua = null; chef.pauseCredits = false; chef.pausePanne = false; chef.modele = null; chef.modeleRefuse = false; }
			if (chef.postes.size >= POSTES_MAX) { await pause(1000); continue; }
			// 3.37 : la photo du moment (quelle vidéo finir d'abord). Une vidéo qui n'avance plus alors que Clap est libre est mise de
			// côté au bout d'un quart d'heure : jamais toutes les chaînes arrêtées derrière elle
			const photo = ordre.photo();
			{ const calee = ordre.veiller(chef.postes.size === 0 && moteurPret(), photo); if (calee) journal('une vidéo n’avançait plus : mise de côté, les suivantes continuent', calee.compte, calee.video || calee.demande || ''); }
			// le contrôleur fait des images : il attend un moteur prêt, et ne relit jamais une vidéo sur laquelle on travaille
			const lancerControle = () => {
				const k = moteurPret() ? aControler() : null;
				const cleK = k ? `${k.c}/video/${k.v.id}` : null;
				if (!k || chef.postes.has(cleK) || !ordre.peutControler(k.c, k.v.id) || [...chef.postes.values()].some((x) => x.travail?.compte === k.c && x.chaine)) return false;
				const poste = ouvrirPoste(cleK, {id: 'controle', type: 'controle', compte: k.c, video: k.v.id}, 'contrôle la vidéo');
				controler(k, poste).catch((e) => { journal('contrôle :', String(e)); noterBlocage(e); chef.postes.delete(cleK); });
				chef.controleAttend = 0; return true;
			};
			// 3.29 (« le contrôleur n'intervient plus du tout », chez un client : trois vidéos montées, aucune contrôlée) : les demandes
			// passaient toujours devant le contrôleur. Avec une longue file (Pilote qui prépare la semaine, un ordinateur à un seul
			// poste), les vidéos montées attendaient des heures. Une vidéo montée qui attend depuis plus de 10 minutes passe maintenant
			// avant la demande suivante : une seule, puis les demandes reprennent.
			if (Date.now() - (chef.controleVu || 0) > 30000) { chef.controleVu = Date.now(); let k0 = null; try { k0 = moteurPret() ? aControler() : null; } catch (e) { journal('contrôle, tour :', String(e).slice(0, 200)); }
				if (!k0) chef.controleAttend = 0; else if (!chef.controleAttend) chef.controleAttend = Date.now(); }
			if (chef.controleAttend && Date.now() - chef.controleAttend > ATTENTE_CONTROLE_MAX && lancerControle()) { journal('contrôle : une vidéo montée attendait depuis plus de 10 minutes, elle passe avant la demande suivante'); await pause(400); continue; }
			const d = ordre.prochaine(enAttente().filter((x) => peutDemarrer(x, photo)));
			if (d) { lancerDemande(d); await pause(400); continue; }
			if (lancerControle()) { await pause(400); continue; }
			await pause(1500);
		} catch (e) { journal('chef :', String(e)); noterBlocage(e); await pause(3000); }
	}
}


// ——— les demandes que le serveur fait lui-même, tout de suite (rien à écrire ni à dessiner : pas besoin de Clap en coulisses).
// Elles restent dans l'état comme les autres demandes, avec leur réponse. ———
const pad2 = (n) => String(n).padStart(2, '0');
const jourIso = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const localIso = (d) => `${jourIso(d)}T${pad2(d.getHours())}:${pad2(d.getMinutes())}:00`;
/** « 12h30, 18h, 21 h 15 » -> [750, 1080, 1275] (minutes, triées), ou null si rien ne se lit */
const heuresDe = (t) => { const H = [...new Set([...String(t || '').matchAll(/(\d{1,2})\s*[h:]\s*(\d{2})?/gi)].map((m) => Number(m[1]) * 60 + Number(m[2] || 0)).filter((x) => x >= 0 && x < 1440))].sort((a, b) => a - b); return H.length && H.length <= 8 ? H : null; };
const minutesDe = (h) => { const m = String(h || '').match(/(\d{1,2})\s*[h:]\s*(\d{0,2})/); return m ? Number(m[1]) * 60 + Number(m[2] || 0) : null; };
const heureTxt = (mn) => `${Math.floor(mn / 60)}h${pad2(mn % 60)}`;
const memeHeure = (a, b) => minutesDe(a) !== null && minutesDe(a) === minutesDe(b);
/** le moment d'un créneau du programme (jour 1 = plan_debut) */
function moment(e, jour, heure) { const d = new Date(e.plan_debut + 'T12:00:00'); d.setDate(d.getDate() + Number(jour) - 1); const mn = minutesDe(heure) ?? 18 * 60 + 30; d.setHours(Math.floor(mn / 60), mn % 60, 0, 0); return d; }
const jourAujourdhui = (e) => Math.round((new Date(jourIso(new Date()) + 'T12:00:00') - new Date(e.plan_debut + 'T12:00:00')) / 864e5) + 1;
// ——— 3.13 : deux vidéos du même style à la suite, Clap le signale au client (TikTok montre moins ce qui se répète). Il ne
// bloque et ne déplace rien : le client reste libre. Pas de signal pour les parties d'une même série, ni pour une chaîne d'un seul style. ———
/** la chaîne a-t-elle plusieurs styles pour alterner ? */
const plusieursStyles = (e) => new Set([...(e.styles || []), ...Object.values(e.videos || {}).map((w) => w.style), ...(e.plan || []).filter((x) => !x.supprimee).map((x) => x.style)].filter(Boolean)).size > 1;
/** le moment de départ d'une vidéo : publiée, programmée, ou son créneau du programme ; null si elle n'en a pas */
function departDe(e, w) {
	const q = w.publiee ? new Date(w.publiee) : w.diffusion?.prevue ? new Date(w.diffusion.prevue) : w.publier?.jour && w.publier.heure && e.plan_debut ? moment(e, w.publier.jour, w.publier.heure) : null;
	return q && !isNaN(q.getTime()) ? q.getTime() : null;
}
/** tout ce qui part à un moment connu, dans l'ordre : les vidéos (publiées, programmées, au programme) et les entrées du
 * programme pas encore tournées. `x` = l'entrée du programme (qui peut changer de place), `w` = la vidéo. */
function fileDeDepart(e, sauf) {
	const L = [];
	for (const w of Object.values(e.videos || {})) { if (w.id === sauf) continue; const t = departDe(e, w); if (t !== null) L.push({t, style: w.style || null, serie: w.serie?.id || null, w}); }
	if (e.plan_debut) for (const x of e.plan || []) if (!x.supprimee && !x.faite) L.push({t: moment(e, x.jour, x.heure).getTime(), style: x.style || null, serie: x.serie?.id || null, x});
	return L.sort((a, b) => a.t - b.t);
}
const repete = (a, b) => !!(a && b && a.style && a.style === b.style && !(a.serie && a.serie === b.serie));
/** la vidéo voisine du même style si `v` partait au moment t (celle d'avant, sinon celle d'après), ou null */
function repetition(e, v, t) {
	if (!v.style || !plusieursStyles(e)) return null;
	const T = t.getTime(), moi = {style: v.style, serie: v.serie?.id || null};
	let avant = null, apres = null;
	for (const y of fileDeDepart(e, v.id)) { if (y.t === T) continue; if (y.t < T) avant = y; else { apres = y; break; } }
	return repete(avant, moi) ? avant : repete(apres, moi) ? apres : null;
}
const titreDe = (y) => y?.w?.titre || y?.x?.titre || 'la vidéo d’avant';
/** 3.33 : une idée du programme que rien ne retient à son heure : ni tournée, ni en tournage, ni posée par le client, ni la suite d'une série commencée */
const ideeSouple = (e, x, i) => !x.faite && !x.supprimee && x.par !== 'toi' && x.place !== 'toi'
	&& !(e.demandes || []).some((d) => d.type === 'nouvelle_video' && d.plan !== null && d.plan !== undefined && Number(d.plan) === i && ['en_attente', 'en_cours', 'attente_moteur'].includes(d.statut))
	&& !(Number(x.serie?.partie) > 1 && (e.plan || []).some((y) => y.serie?.id === x.serie.id && y.faite));
const heuresChaine = (e) => [...new Set((e.horaires?.heures || ['18h30']).map(minutesDe).filter((x) => x !== null))].sort((a, b) => a - b);
/** ce créneau est tenu par une autre vidéo, ou par une idée du programme qui ne bouge pas */
const creneauTenu = (e, v, jour, heure) => (e.plan || []).some((x, i) => !x.supprimee && Number(x.jour) === jour && memeHeure(x.heure, heure) && !(v.id && x.faite === v.id) && !ideeSouple(e, x, i))
	|| Object.values(e.videos || {}).some((w) => w.id !== v.id && !w.publiee && w.publier && Number(w.publier.jour) === jour && memeHeure(w.publier.heure, heure));
/** le créneau d'une vidéo : le sien s'il est encore à venir, sinon la prochaine heure de la chaîne. 3.33 : une idée pas encore tournée n'y
 *  retient pas une vidéo finie (voir placerVideo). Avant, le programme de 30 jours prenait toutes les heures : la première vidéo d'une
 *  nouvelle chaîne, prête le jour même, ne sortait qu'un mois plus tard. */
function creneauDe(e, v) {
	if (!e.plan_debut) e.plan_debut = jourIso(new Date());
	if (v.publier?.jour && v.publier.heure) { const t = moment(e, v.publier.jour, v.publier.heure); if (t.getTime() > Date.now() - 10 * 60000) return {jour: Number(v.publier.jour), heure: v.publier.heure, t}; }
	let H = heuresChaine(e), j0 = Math.max(1, jourAujourdhui(e));   // 3.33 : un programme qui commence demain n'a pas de jour 0 (la page ne le montrait pas)
	// la partie d'une série : le lendemain de la précédente, à la même heure (recettes/series.md)
	const avant = v.serie?.id && Object.values(e.videos || {}).find((w) => w.serie?.id === v.serie.id && Number(w.serie.partie) === Number(v.serie.partie) - 1 && w.publier?.jour && w.publier.heure);
	if (avant) { const mn = minutesDe(avant.publier.heure); j0 = Math.max(j0, Number(avant.publier.jour) + 1); if (H.includes(mn)) H = [mn]; }
	for (let k = 0; k < 120; k++) for (const mn of H) {
		const jour = j0 + k, heure = heureTxt(mn), t = moment(e, jour, heure);
		if (t.getTime() < Date.now() + 5 * 60000 || creneauTenu(e, v, jour, heure)) continue;
		return {jour, heure, t};
	}
	const t = new Date(Date.now() + 3600e3); return {jour: j0, heure: heureTxt(t.getHours() * 60 + t.getMinutes()), t};
}
/** 3.33 : pose une vidéo finie à son créneau. S'il y avait une idée pas encore tournée, elle passe à l'heure suivante de la chaîne, celle
 *  d'après aussi, et ainsi de suite jusqu'à la première case libre : l'ordre du programme ne change pas. Rend le créneau, et combien
 *  d'idées ont bougé. */
function placerVideo(e, v) {
	// une série : la partie 2 montée avant la partie 1 avait pris son heure ; les suites pas encore décidées se rangent derrière elle
	const sien = v.publier?.jour && v.publier.heure && e.plan_debut && moment(e, v.publier.jour, v.publier.heure).getTime() > Date.now() - 10 * 60000;
	const suites = v.serie?.id && !sien ? Object.values(e.videos || {}).filter((w) => w.serie?.id === v.serie.id && Number(w.serie.partie) > Number(v.serie.partie) && w.publier && !w.publiee && !w.diffusion)
		.sort((a, b) => a.serie.partie - b.serie.partie) : [];
	for (const w of suites) delete w.publier;
	const k = prendreCreneau(e, v); for (const w of suites) prendreCreneau(e, w);
	return k;
}
function prendreCreneau(e, v) {
	const k = creneauDe(e, v), H = heuresChaine(e); let bouge = 0;
	v.publier = {jour: k.jour, heure: k.heure};
	const souples = (e.plan || []).filter((x, i) => ideeSouple(e, x, i)), a = (jour, heure) => souples.filter((x) => Number(x.jour) === jour && memeHeure(x.heure, heure));
	let jour = k.jour, mn = minutesDe(k.heure), ici = a(jour, k.heure);
	for (let n = 0; ici.length && H.length && n < 2000; n++) {
		const apres = H.find((x) => x > mn); if (apres === undefined) { jour++; mn = H[0]; } else mn = apres;
		const heure = heureTxt(mn); if (creneauTenu(e, v, jour, heure)) continue;
		const la = a(jour, heure); for (const x of ici) { x.jour = jour; x.heure = heure; bouge++; }
		ici = la;
	}
	if (bouge) suiteDesSeries(e);
	return {...k, bouge};
}
/** 3.33 : les parties d'une série sortent un jour après l'autre. Une idée décalée pouvait mettre la partie 2 le même jour que la partie 1 : elle
 *  passe à la première place d'après (la même heure d'abord), vide, ou en échange d'une idée libre qui prend la sienne */
function suiteDesSeries(e) {
	const H = heuresChaine(e), P = (e.plan || []).filter((x, i) => Number(x.serie?.partie) > 1 && ideeSouple(e, x, i)).sort((a, b) => a.serie.partie - b.serie.partie); let n = 0;
	for (const x of P) {
		const p = e.plan.find((y) => !y.supprimee && y.serie?.id === x.serie.id && Number(y.serie.partie) === Number(x.serie.partie) - 1);
		if (!p || Number(x.jour) > Number(p.jour)) continue;
		const h0 = minutesDe(p.heure), heures = [...new Set([...(H.includes(h0) ? [h0] : []), ...H])], D = {jour: x.jour, heure: x.heure};
		cherche: for (let j = Number(p.jour) + 1; j < Number(p.jour) + 60; j++) for (const mn of heures) {
			const heure = heureTxt(mn); if (creneauTenu(e, {}, j, heure)) continue;
			const la = e.plan.filter((y, i) => y !== x && ideeSouple(e, y, i) && Number(y.jour) === j && memeHeure(y.heure, heure)); if (la.some((y) => y.serie)) continue;
			for (const y of la) Object.assign(y, D); x.jour = j; x.heure = heure; n++; break cherche;
		}
	}
	return n;
}
// 3.33 : les heures de départ selon le nombre de vidéos par jour (les mêmes que dans recettes/horaires.md)
const HEURES_DEPART = {1: ['19h30'], 2: ['12h30', '19h30'], 3: ['12h30', '17h30', '21h'], 4: ['8h', '12h30', '17h30', '21h'], 5: ['8h', '11h30', '14h30', '18h', '21h'], 6: ['7h', '10h', '13h', '16h', '19h', '22h']};
/** les heures de la chaîne pour `n` vidéos par jour, en partant des siennes : en moins, on garde celles qui sont le plus près des meilleurs
 *  moments (le soir d'abord) ; en plus, on ajoute des moments à 3 heures au moins des autres */
function heuresPour(siennes, n) {
	const T = HEURES_DEPART[n].map(minutesDe), out = [];
	if (!siennes.length) return T;
	if (siennes.length >= n) {
		const R = [...siennes];
		for (const t of [...T].reverse()) { R.sort((a, b) => Math.abs(a - t) - Math.abs(b - t) || b - a); out.push(R.shift()); }
		return out.sort((a, b) => a - b);
	}
	out.push(...siennes); const loin = (x) => Math.min(...out.map((y) => Math.abs(x - y)));
	while (out.length < n) out.push(T.find((x) => loin(x) >= 180) ?? Array.from({length: 31}, (_, i) => 420 + 30 * i).sort((a, b) => loin(b) - loin(a))[0]);
	return out.sort((a, b) => a - b);
}
/** range les idées pas encore tournées sur les heures `H`, à partir de la prochaine : dans le même ordre, sans rien perdre. Ne bougent pas :
 *  ce qui est tourné ou en tournage, et ce que le client a posé lui-même. Les parties d'une série restent un jour après l'autre, à la même heure. */
function rangerProgramme(e, H) {
	if (!e.plan_debut || !H.length) return 0;
	const t = (x) => moment(e, x.jour, x.heure).getTime(), L = (e.plan || []).filter((x, i) => ideeSouple(e, x, i) && t(x) > Date.now()).sort((a, b) => t(a) - t(b)), n = L.length;
	const avant = (x) => Number(x.serie?.partie) > 1 ? (e.plan || []).find((y) => !y.supprimee && y.serie?.id === x.serie.id && Number(y.serie.partie) === Number(x.serie.partie) - 1) : null;
	const permis = (x, jour, mn) => { const p = avant(x); return !p || (!L.includes(p) && jour > Number(p.jour) && (minutesDe(p.heure) === mn || !H.includes(minutesDe(p.heure)))); };
	let jour = Math.max(1, jourAujourdhui(e));
	for (let k = 0; L.length && k < 4000; k++, jour++) for (const mn of H) {
		const heure = heureTxt(mn); if (moment(e, jour, heure).getTime() < Date.now() + 5 * 60000 || creneauTenu(e, {}, jour, heure)) continue;
		const i = L.findIndex((x) => permis(x, jour, mn)); if (i < 0) continue;
		const [x] = L.splice(i, 1); x.jour = jour; x.heure = heure;
	}
	return n;
}
/** 3.33 : jamais deux vidéos dans la même case du programme. Pendant que Clap en écrit la suite (quelques minutes), une vidéo montée ou
 *  déplacée peut prendre la case qu'il avait choisie : l'idée en trop passe à la case libre suivante, jamais une vidéo ni un choix du client */
function casesUniques(e) {
	if (!e.plan_debut || !e.horaires?.heures?.length) return 0;
	const cle = (x) => `${Number(x.jour)}|${minutesDe(x.heure)}`, H = heuresChaine(e), vues = new Set(); let n = 0;
	const L = (e.plan || []).filter((x, i) => ideeSouple(e, x, i) && moment(e, x.jour, x.heure).getTime() > Date.now()), prises = new Set(L.map(cle));
	for (const x of L) {
		const jour = Number(x.jour), mn = minutesDe(x.heure);
		for (let j = jour; j < jour + 400 && (vues.has(cle(x)) || creneauTenu(e, {}, Number(x.jour), x.heure)); j++) {
			const m = H.find((y) => (j > jour || y > mn) && !prises.has(`${j}|${y}`) && !creneauTenu(e, {}, j, heureTxt(y)));
			if (m !== undefined) { x.jour = j; x.heure = heureTxt(m); prises.add(cle(x)); n++; }
		}
		vues.add(cle(x));
	}
	if (n) suiteDesSeries(e);
	return n;
}
/** 3.33 : Clap écrit la suite du programme avec les heures d'avant : les changer en même temps mélangerait les deux */
function programmeLibre(e, quoi) {
	if ((e.demandes || []).some((d) => ['prolonger_programme', 'refaire_programme', 'ajuster_horaires'].includes(d.type) && d.statut === 'en_cours')) throw new Error(`J’écris ton programme en ce moment : ${quoi} dès que c’est fini (quelques minutes).`);
}
/** la suite du programme demandée mais pas commencée prend le nouveau nombre de vidéos par jour, et part de la nouvelle fin */
function suiteAuRythme(e) {
	const fin = Math.max(0, ...(e.plan || []).filter((x) => !x.supprimee).map((x) => Number(x.jour) || 0));
	for (const d of e.demandes || []) if (d.type === 'prolonger_programme' && d.statut === 'en_attente') { d.par_jour = e.horaires.par_jour; if (d.de) { d.de = fin + 1; d.a = fin + 30; } }
}
/** le jour de la dernière publication prévue, en mots (« mercredi 20 janvier ») */
const finProgramme = (e) => { const J = (e.plan || []).filter((x) => !x.supprimee).map((x) => Number(x.jour)).filter(Boolean); return J.length && e.plan_debut ? moment(e, Math.max(...J), '12h').toLocaleDateString('fr-FR', {weekday: 'long', day: 'numeric', month: 'long'}) : null; };
/** 3.33 : l'heure d'une vidéo qui vient d'être montée se pose ici, avec la même règle que « Je publie ». Avant, c'était à Claude de la
 *  chercher dans le programme : du temps perdu à chaque vidéo, et parfois un mauvais jour. Seulement les vidéos montées depuis
 *  `depuis` (le début du travail), et seulement pour une chaîne qui a ses heures. */
function poserCreneaux(c, depuis) {
	try {
		const e = lire(c); if (!e.horaires?.heures?.length) return;
		const recente = (f) => { try { return fs.statSync(path.join(dossier(c), f)).mtimeMs >= depuis; } catch { return false; } };
		const L = Object.values(e.videos || {}).filter((v) => v.video?.fichier && !v.publier && !v.publiee && !v.diffusion && recente(v.video.fichier)).map((v) => v.id);
		if (L.length) modifier(c, (x) => { for (const id of L) { const v = x.videos?.[id]; if (v && !v.publier) placerVideo(x, v); } });
	} catch (x) { journal('heure d’une vidéo montée :', c, String(x?.message || x)); }
}
/** 3.21 (demande du propriétaire, 12 décembre 2026 : « garder une plage horaire sur l'horaire de base et publier aléatoirement
 *  dans cette plage ») : une vidéo ne part jamais pile à l'heure de la chaîne. Son départ est tiré au hasard jusqu'à PLAGE_MN
 *  minutes avant ou après, jamais à la même minute qu'un autre départ de la veille, du jour ou du lendemain, jamais dans moins
 *  de 5 minutes. `publier.heure` garde l'heure de la chaîne (le programme) ; seul le départ (`diffusion.prevue`) bouge. */
const PLAGE_MN = 20;
function departAuHasard(e, v, t, hasard = Math.random) {
	const base = new Date(t); base.setSeconds(0, 0);
	const tot = Date.now() + 5 * 60000, minute = (x) => { const d = new Date(x); return d.getHours() * 60 + d.getMinutes(); };
	const pris = new Set(Object.values(e.videos || {}).filter((w) => w.id !== v.id && (w.diffusion?.prevue || w.publiee))
		.map((w) => new Date(w.diffusion?.prevue || w.publiee).getTime()).filter((x) => Math.abs(x - base.getTime()) < 36 * 3600e3).map(minute));
	const L = [];
	for (let k = -PLAGE_MN; k <= PLAGE_MN; k++) { const x = base.getTime() + k * 60000; if (x >= tot && !pris.has(minute(x))) L.push(x); }
	if (!L.length) return base.getTime() >= tot ? base : new Date(Math.ceil(tot / 60000) * 60000);
	return new Date(L[Math.min(L.length - 1, Math.floor(hasard() * L.length))]);
}
const quandTxt = (d) => d.toLocaleString('fr-FR', {weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'});
// « les vidéos restent aux horaires, mais elles partent sur une plage horaire, sinon les clients ne vont pas comprendre » : le
// client lit toujours l'heure de son programme, avec la plage où la vidéo part
const hmTxt = (d) => `${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`;
const plageTxt = (k) => `${quandTxt(k)} (elle part entre ${hmTxt(new Date(k.getTime() - PLAGE_MN * 60000))} et ${hmTxt(new Date(k.getTime() + PLAGE_MN * 60000))})`;
const NOM_RESEAU_ = {tiktok: 'TikTok', youtube: 'YouTube', instagram: 'Instagram', facebook: 'Facebook', threads: 'Threads', x: 'X', bluesky: 'Bluesky', linkedin: 'LinkedIn'};
const EXECUTEES = {
	/** 3.16 : « Tout effacer et recommencer » : la réserve d'idées se vide (sauf celles déjà tournées ou en train de l'être) ;
	 * leurs titres restent dans idees_effacees pour que Clap ne les repropose pas. La page demande ensuite 6 nouvelles idées. */
	effacer_idees(c) {
		return modifier(c, (e) => {
			const enCours = new Set((e.demandes || []).filter((d) => d.type === 'nouvelle_video' && d.idee && !['annulee', 'erreur'].includes(d.statut)).map((d) => d.idee));
			const garde = (x) => !x || x.utilisee || enCours.has(x.id);
			const parties = (e.idees || []).filter((x) => !garde(x));
			if (!parties.length) throw new Error('Il n’y a aucune idée à effacer.');
			e.idees = (e.idees || []).filter(garde);
			e.idees_effacees = [...(e.idees_effacees || []), ...parties.map((x) => String(x.titre || '')).filter(Boolean)].slice(-300);
			return `J’ai effacé ${parties.length} idée${parties.length > 1 ? 's' : ''}. Je t’en prépare de nouvelles.`;
		});
	},
	/** « Je publie » {video, moment: 'creneau' | 'maintenant', reseaux} : l'accord de l'utilisateur (ou de Pilote) pour cette vidéo */
	publier(c, d) {
		return modifier(c, (e) => {
			const v = e.videos?.[d.video]; if (!v) throw new Error('Vidéo introuvable.');
			if (v.publiee || v.diffusion) throw new Error('Cette vidéo est déjà publiée ou programmée.');
			if (!P.clapMontee(v) || !v.publication) throw new Error('Cette vidéo n’est pas encore finie.');
			if (!(controleOk(c, v) || (!chef.actif && !v.controle))) throw new Error('Le contrôleur n’a pas encore validé cette vidéo : elle ne peut pas partir.');
			const pa = e.publication_auto || {}, auto = !!(AUTO && pa.actif && pa.service === 'postforme' && (pa.comptes || []).length);
			const dispo = auto ? [...new Set(pa.comptes.map((a) => (a.platform === 'tiktok_business' ? 'tiktok' : a.platform)))] : ['tiktok', 'youtube', 'instagram', 'facebook'];
			const reseaux = (Array.isArray(d.reseaux) && d.reseaux.length ? d.reseaux.map(String) : dispo.filter((r) => auto || r !== 'facebook')).filter((r) => dispo.includes(r)).slice(0, 10);
			if (!reseaux.length) throw new Error('Coche au moins un réseau.');
			let t, k0;
			if (d.moment === 'maintenant') t = new Date();
			else { k0 = placerVideo(e, v).t; t = departAuHasard(e, v, k0); }
			if (d.source !== 'pilote') delete v.pas_par_pilote;
			v.diffusion = {quand: d.moment === 'maintenant' ? 'maintenant' : 'creneau', prevue: localIso(t), ...(d.moment === 'maintenant' ? {} : {creneau: localIso(k0)}), reseaux, mode: auto ? 'auto' : 'telephone', par: d.source === 'pilote' ? 'pilote' : 'toi', decide: new Date().toISOString()};
			const ou = reseaux.map((r) => NOM_RESEAU_[r] || r).join(', ');
			if (auto) return d.moment === 'maintenant' ? `C’est parti : je l’envoie maintenant sur ${ou}.` : `Elle partira toute seule ${plageTxt(k0)}, sur ${ou}.`;
			// 3.33 : sans la publication automatique, c'est le client qui la publie : jamais « elle part », et « je te préviens » seulement si les alertes sont allumées
			if (d.moment === 'maintenant') return `C’est à toi de la publier, sur ${ou} : enregistre-la, colle ses textes, puis dis-moi quand elle est en ligne.`;
			const alerte = (() => { try { const a = ALERTES.etat(); return !!a?.actif && a.quoi?.publier !== false; } catch { return false; } })();
			return `C’est noté : tu la publies ${quandTxt(k0)}, sur ${ou}. ${alerte ? 'Je te préviens sur ton téléphone 10 minutes avant.' : 'Elle t’attend ici, et dans « À publier » sur ton téléphone.'}`;
		});
	},
	/** glisser une vidéo du programme vers un autre créneau (échange avec ce qui s'y trouve) */
	deplacer(c, d) {
		return modifier(c, (e) => {
			if (!e.plan_debut) throw new Error('Ton programme n’est pas encore préparé.');
			const A = {jour: Number(d.de?.jour), heure: String(d.de?.heure || '')}, B = {jour: Number(d.vers?.jour), heure: String(d.vers?.heure || '')};
			if (![A, B].every((s) => Number.isInteger(s.jour) && s.jour >= 1 && minutesDe(s.heure) !== null)) throw new Error('Créneau inconnu.');
			B.heure = heureTxt(minutesDe(B.heure)); A.heure = heureTxt(minutesDe(A.heure));
			if (moment(e, B.jour, B.heure).getTime() < Date.now()) throw new Error('Ce créneau est déjà passé.');
			const la = (s) => ({plan: (e.plan || []).filter((x) => !x.supprimee && Number(x.jour) === s.jour && memeHeure(x.heure, s.heure)),
				videos: Object.values(e.videos || {}).filter((v) => !v.publiee && v.publier && Number(v.publier.jour) === s.jour && memeHeure(v.publier.heure, s.heure))});
			const parti = (v) => v.publiee || ['programmee', 'envoyee', 'publiee'].includes(v.publication_auto?.statut);
			const a = la(A), b = la(B);
			if (!a.plan.length && !a.videos.length) throw new Error('Rien à déplacer à ce créneau.');
			if ([...a.videos, ...b.videos].some(parti)) throw new Error('Cette vidéo est déjà confiée au service de publication : elle ne bouge plus.');
			if ((b.plan.length || b.videos.length) && moment(e, A.jour, A.heure).getTime() < Date.now()) throw new Error('L’autre vidéo ne peut pas prendre un créneau déjà passé.');
			const poser = (it, s) => { it.plan.forEach((x) => { x.jour = s.jour; x.heure = s.heure; });
				it.videos.forEach((v) => { v.publier = {jour: s.jour, heure: s.heure}; if (v.diffusion) { const k = moment(e, s.jour, s.heure); v.diffusion.prevue = localIso(departAuHasard(e, v, k)); v.diffusion.creneau = localIso(k); } }); };
			poser(a, B); poser(b, A);
			a.plan.forEach((x) => { if (!x.faite) x.place = 'toi'; });   // 3.33 : « ce que tu as posé toi-même ne bouge pas » vaut aussi pour une idée qu'il a déplacée (le sujet, lui, reste de Clap : pas « par »)
			suiteDesSeries(e);
			const titre = a.videos[0]?.titre || a.plan[0]?.titre || 'La vidéo';
			// 3.13 : c'est son choix, mais il le sait (rien n'est bloqué)
			const y = a.videos[0] || a.plan[0], r = y ? repetition(e, {id: a.videos[0]?.id, style: y.style, serie: y.serie}, moment(e, B.jour, B.heure)) : null;
			return `« ${titre} » passe ${quandTxt(moment(e, B.jour, B.heure))}${b.plan.length || b.videos.length ? ', à la place de l’autre' : ''}.${r ? ` Attention : elle touche « ${titreDe(r)} », du même style. TikTok montre moins ce qui se répète : mieux vaut une vidéo d’un autre style entre les deux, mais c’est toi qui choisis.` : ''}`;
		});
	},
	/** « Tourner ma chaîne » : la bande-annonce retouchée devient la chaîne, et les 3 premières vidéos entrent sur le plateau */
	tourner_chaine(c, d) {
		let nom = '';
		const r = modifier(c, (e) => {
			if (e.lancee) throw new Error('Ta chaîne est déjà lancée : tes premières vidéos sont sur le plateau.');   // un double clic ne relance rien
			const ba = e.bande_annonce; if (!ba) throw new Error('La bande-annonce n’est pas encore prête.');
			const ch = e.chaine = e.chaine || {};
			const i = Number.isInteger(d.nom_choisi) && ba.noms?.[d.nom_choisi] ? d.nom_choisi : 0, n = ba.noms?.[i];
			const existant = String(d.nom_existant || (!ba.noms?.length ? e.nom_existant : '') || '').trim().slice(0, 80);   // 3.29 : le nom gardé à la demande
			if (!existant && !n) throw new Error('Il me manque le nom de ta chaîne : écris-le dans tes choix, juste au-dessus.');
			nom = existant || n.nom;
			Object.assign(ch, {nom, pseudo: existant ? '' : n.pseudo || '', noms: ba.noms || [], nom_choisi: existant ? null : i, existe: !!existant});
			const bios = {...(ba.bios || {})}; for (const k of ['youtube', 'tiktok', 'instagram']) if (typeof d.bios?.[k] === 'string') bios[k] = d.bios[k].slice(0, {youtube: 1000, tiktok: 80, instagram: 150}[k]);
			ch.bios = bios;
			let vx = (ba.voix || []).find((x) => x.id === d.voix) || (ba.voix || []).find((x) => x.id === ba.voix_choisie);
			if (vx?.moteur === 'qwen' && !fs.existsSync(path.join(dossier(c), 'voix', vx.id, 'voix.json'))) vx = rangerCatalogue(c, vx.id) || vx;
			if (vx) { const fr = path.join(dossier(c), 'reglages.json'), rg = json(fr, json(path.join(D, 'reglages.json'), {}));
				rg.voix = voixReglage(rg.voix, vx); ecrireJson(fr, rg);
				e.voix_choisie = vx.id; e.voix_chaine = ficheVoix(vx); }
			if (!e.plan_debut) e.plan_debut = jourIso(new Date());
			e.lancee = new Date().toISOString();
			// une voix gratuite : la troupe de voix de la chaîne (2 femmes, 2 hommes, une par type de vidéo) se crée tout de suite
			if (vx?.moteur === 'qwen' && !(e.troupe || []).length && !e.demandes.some((x) => x.type === 'troupe_voix' && P.clapPendante(x)))
				e.demandes.push({type: 'troupe_voix', id: nouvelId(), statut: 'en_attente', quand: new Date().toISOString(), compte: c, source: 'tourner_chaine'});
			// le client tourne une, deux ou les trois vidéos proposées ; celles qu'il laisse restent en réserve dans ses idées
			const P3 = (ba.premieres || []).filter((x, k) => !Array.isArray(d.premieres) || d.premieres.includes(k));
			if (Array.isArray(d.premieres) && !P3.length && (ba.premieres || []).length) throw new Error('Garde au moins une vidéo pour lancer ta chaîne.');
			e.idees = e.idees || [];
			for (const x of (ba.premieres || []).filter((x) => !P3.includes(x))) {
				const id = x.id || 'i' + crypto.randomBytes(3).toString('hex');
				if (!e.idees.some((y) => y.id === id)) e.idees.push({...x, id, reserve: true});
			}
			for (const x of P3) {
				const id = x.id || 'i' + crypto.randomBytes(3).toString('hex');
				if (!e.idees.some((y) => y.id === id)) e.idees.unshift({...x, id});
				e.demandes.push({type: 'nouvelle_video', idee: id, categorie: x.categorie || null, style: x.style || null, id: nouvelId(), statut: 'en_attente', quand: new Date().toISOString(), compte: c, source: 'bande_annonce'});
			}
			// 3.17 : le programme se prépare tout de suite (une vidéo par jour pour démarrer), sans attendre que le client le trouve
			if (!(e.plan || []).length && !e.demandes.some((x) => x.type === 'prolonger_programme' && P.clapPendante(x)))
				e.demandes.push({type: 'prolonger_programme', par_jour: 1, id: nouvelId(), statut: 'en_attente', quand: new Date().toISOString(), compte: c, source: 'tourner_chaine'});
			const reste = (ba.premieres || []).length - P3.length;
			return `« ${nom} » entre sur le plateau : ta première vidéo est en tournage.${P3.length > 1 ? ` ${P3.length > 2 ? `Les ${P3.length - 1} suivantes arrivent` : 'La suivante arrive'} après elle, chacune la veille de sa sortie.` : ''}${reste > 0 ? ` ${reste > 1 ? 'Les deux autres idées t’attendent' : 'L’autre idée t’attend'} dans tes idées, pour plus tard.` : ''}`;
		});
		const l = liste(), x = l.comptes.find((y) => y.id === c); if (x && nom) { x.nom = nom; ecrireJson(path.join(D, 'comptes.json'), l); }
		return r;
	},
	/** une règle de goût, retenue pour toujours (cette chaîne, ou toutes avec « tous ») : fait par le serveur, sans Claude */
	gout(c, d) {
		const t = String(d.texte || '').replace(/\s+/g, ' ').trim().slice(0, 300); if (!t) throw new Error('Écris d’abord la règle.');
		const f = d.tous ? path.join(D, 'gouts.md') : path.join(dossier(c), 'gouts.md');
		let txt = ''; try { txt = lireTexte(f); } catch { txt = (d.tous ? "# Les goûts de l'utilisateur, pour tous ses comptes" : "# Les goûts de l'utilisateur pour ce compte") + ' (Claude les relit avant chaque tâche)\n\n'; }
		if (!txt.split('\n').includes('- ' + t)) fs.writeFileSync(f, txt.replace(/\n*$/, '\n') + '- ' + t + '\n', 'utf8');
		return d.tous ? 'C’est noté pour toutes tes chaînes : je m’en souviendrai toujours.' : 'C’est noté : je m’en souviendrai toujours.';
	},
	/** la mascotte choisie parmi les propositions : fait par le serveur, sans Claude */
	garder_style(c, d) {
		return modifier(c, (e) => {
			const x = e.style?.propositions?.[Number(d.index)]; if (!x?.fichier) throw new Error('Cette mascotte n’est plus dans mes propositions.');
			const src = path.resolve(dossier(c), x.fichier); if (!src.startsWith(path.resolve(dossier(c)) + path.sep)) throw new Error('Mascotte introuvable.');
			fs.mkdirSync(path.join(dossier(c), 'style'), {recursive: true}); fs.copyFileSync(src, path.join(dossier(c), 'style', 'mascotte.tsx'));
			e.style.mascotte = x;
			return `${x.nom || 'Ta mascotte'} sera dans tes prochaines vidéos.`;
		});
	},
	/** tes heures de publication (« 12h30, 18h, 21h ») : fait par le serveur quand elles se lisent ; sinon Claude s'en charge */
	horaires(c, d) {
		const H = heuresDe(d.heures); if (!H) throw new Error('Écris tes heures comme ceci : 12h30, 18h, 21h.');
		return modifier(c, (e) => {
			programmeLibre(e, 'change tes heures');
			const avant = e.horaires?.heures?.length ? heuresChaine(e) : [];
			e.horaires = {...(e.horaires || {}), heures: H.map(heureTxt), par_jour: H.length, source: 'tes heures', pourquoi: 'Ce sont les heures que tu as choisies.'};
			// les vidéos du programme pas encore faites prennent ces heures. 3.33 : la 1re heure devient la 1re, la 2e la 2e ; une vidéo que le
			// client a ajoutée à une autre heure y reste. Avec plus ou moins d'heures qu'avant, le programme se resserre ou s'étale (avant, passer
			// de 2 heures à 1 mettait deux vidéos dans la même case)
			if (avant.length && avant.length !== H.length) { rangerProgramme(e, H); suiteAuRythme(e); }
			else {
				const parJour = {};
				for (const x of e.plan || []) if (!x.faite && !x.supprimee) (parJour[x.jour] = parJour[x.jour] || []).push(x);
				for (const L of Object.values(parJour)) {
					const pris = new Set(), reste = [];
					for (const x of L.sort((a, b) => (minutesDe(a.heure) ?? 0) - (minutesDe(b.heure) ?? 0))) { const i = avant.indexOf(minutesDe(x.heure)); if (i >= 0 && !pris.has(i)) { pris.add(i); x.heure = heureTxt(H[i]); } else reste.push(x); }
					if (L.length <= H.length) for (const x of reste) { if (x.par === 'toi' || x.place === 'toi') continue; const i = H.findIndex((_, k) => !pris.has(k)); pris.add(i); x.heure = heureTxt(H[i]); }
				}
				casesUniques(e);   // une idée arrivée à l'heure d'une vidéo posée par le client passe à la place libre suivante
			}
			const serres = H.slice(1).some((m, i) => m - H[i] < 180);
			return `Tes heures sont ${H.map((m) => heureTxt(m).replace('h', ' h ')).join(', ').replace(/ $/, '')} ; ton programme suit.` + (serres ? ' Attention : deux vidéos à moins de 3 heures d’écart se font souvent de l’ombre ; je les garde quand même si tu le veux.' : '');
		});
	},
	/** 3.33 : « Passer à 2 vidéos par jour » : le programme déjà prêt se resserre (ou s'étale) tout de suite, dans le même ordre, sans Claude. Avant,
	 *  « Par jour » ne comptait que pour le mois d'après : passer de 1 à 2 vidéos par jour ne changeait rien pendant 30 jours. */
	rythme(c, d) {
		const n = Number(d.par_jour); if (!HEURES_DEPART[n]) throw new Error('Choisis de 1 à 6 vidéos par jour.');
		return modifier(c, (e) => {
			programmeLibre(e, 'change le nombre de vidéos par jour');
			const H = heuresPour(e.horaires?.heures?.length ? heuresChaine(e) : [], n), siennes = e.horaires?.source === 'tes heures';
			e.horaires = {...(e.horaires || {}), heures: H.map(heureTxt), par_jour: n, source: siennes ? 'tes heures' : 'point de départ',
				pourquoi: siennes ? 'J’ai gardé les heures que tu avais choisies, et complété à 3 heures d’écart au moins quand c’était possible.' : 'Des moments où les gens ont leur téléphone en main. Ce sont des points de départ, à remplacer par les heures où tes abonnés sont là.'};
			const bouge = rangerProgramme(e, H); suiteAuRythme(e); const fin = finProgramme(e), L = H.map((m) => `${Math.floor(m / 60)} h${m % 60 ? ' ' + pad2(m % 60) : ''}`);
			return `C’est fait : ${n > 1 ? n + ' vidéos' : '1 vidéo'} par jour, à ${L.length > 1 ? L.slice(0, -1).join(', ') + ' et ' + L[L.length - 1] : L[0]}.${bouge && fin ? ` Ton programme garde le même ordre et va maintenant jusqu’au ${fin}.` : ''}`;
		});
	},
	/** 3.01 : la voix sur mesure qu'il garde (parmi les 3 créées d'après sa description) entre dans sa bibliothèque ElevenLabs
	 *  (gratuit) et en tête de ses voix proposées, prête à « Prendre » ; les deux autres sont effacées */
	garder_voix(c, d) {
		const id = String(d.voix || '');
		if (!/^d-\d{14}-\d$/.test(id) || !(lire(c).voix_dessinees || []).some((x) => x.id === id)) throw new Error('Cette voix sur mesure n’est plus là : crée-en d’autres.');
		const nom = String(d.nom || '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Ma voix sur mesure';
		return attendreOutil(PY, [path.join(RACINE, 'outils', 'voix.py'), '--garder', c, '--id', id, '--nom', nom], {timeout: 90000}).catch((err) => { throw new Error(String(err.stdout || '').trim().split('\n').filter((l) => !/^Ne pas relancer/.test(l)).pop() || 'ElevenLabs n’a pas pu garder cette voix. Réessaie dans un moment.'); }).then((sortie) => {
		const f = JSON.parse(sortie.trim().split('\n').pop());
		return modifier(c, (e) => {
			const lot = id.split('-')[1];
			e.voix_dessinees = (e.voix_dessinees || []).filter((x) => x.id.split('-')[1] !== lot);
			e.voix_proposees = [{id: f.id, nom: f.nom, description: f.description, extrait: f.extrait, sur_mesure: true, ...(d.video ? {pour_video: String(d.video)} : {})}, ...(e.voix_proposees || []).filter((y) => y.id !== f.id)];
			if (d.video) return null;
			return `« ${f.nom} » est dans ta bibliothèque ElevenLabs. Clique « Prendre » pour qu’elle raconte tes vidéos.`;
		}) ?? voixGardeePourVideo(c, String(d.video), f);
		});
	},
	/** une autre voix pour la chaîne, prise parmi celles proposées (bibliothèque ElevenLabs de l'utilisateur) */
	choisir_voix(c, d) {
		return modifier(c, (e) => {
			const L = [...(e.voix_proposees || []), ...(e.bande_annonce?.voix || []), ...(e.voix_chaine ? [e.voix_chaine] : [])];
			let vx = L.find((x) => x.id === d.voix);
			if (!vx || (vx.moteur === 'qwen' && !fs.existsSync(path.join(dossier(c), 'voix', vx.id, 'voix.json')))) vx = rangerCatalogue(c, d.voix) || vx;   // une voix prête de Clap
			if (!vx && d.voix === 'MBIQRZjHPU6xEjGuB3b8') vx = {id: d.voix, nom: 'Paul', description: 'La voix conseillée de Clap, conteur'};   // la voix par défaut
			if (!vx) throw new Error('Cette voix n’est pas dans mes propositions.');
			const fr = path.join(dossier(c), 'reglages.json'), rg = json(fr, json(path.join(D, 'reglages.json'), {}));
			rg.voix = voixReglage(rg.voix, vx); ecrireJson(fr, rg);
			e.voix_choisie = vx.id; e.voix_chaine = ficheVoix(vx);
			return `${vx.nom} racontera tes prochaines vidéos${vx.moteur === 'qwen' ? ', gratuitement' : ''}.`;
		});
	},
};
/** la voix choisie dans reglages.json : une voix gratuite garde « moteur: qwen » (outils/voix.py la fabrique alors sans rien payer) */
function voixReglage(avant, vx) {
	const r = {...(avant || {}), id: vx.id, nom: vx.nom};
	if (vx.moteur === 'qwen') r.moteur = 'qwen'; else delete r.moteur;
	return r;
}
const ficheVoix = (vx) => ({id: vx.id, nom: vx.nom, description: vx.description || '', extrait: vx.extrait || null, ...(vx.moteur === 'qwen' ? {moteur: 'qwen', gratuite: true} : {}), ...(vx.propre ? {propre: true} : {})});
/** 3.04 : ces demandes changent la voix de la chaîne : les vidéos pas encore lues la suivent */
const VOIX_CHANGEE = new Set(['choisir_voix', 'garder_voix', 'tourner_chaine']);
/** fait une demande du serveur et la range dans l'état, faite ou en erreur */
async function executer(c, d) {
	let reponse, statut = 'faite';
	try { reponse = EXECUTEES[d.type](c, d); if (reponse?.then) reponse = await reponse; } catch (err) { statut = 'erreur'; reponse = String(err.message || err); }
	const r = modifier(c, (e) => { const x = {...d, id: nouvelId(), statut, reponse, quand: new Date().toISOString(), compte: c}; e.demandes.push(x); return x; });
	if (statut === 'faite' && VOIX_CHANGEE.has(d.type)) { try { realignerVoix(c); } catch (x) { journal('voix des vidéos :', String(x)); } }   // 3.04
	return r;
}

// 3.20 : « Les vidéos que j'ai regardées » (salle de montage) : les Shorts décortiqués avant d'écrire cette vidéo
// (outils/decortiquer.py), pour que le client voie si Clap a vraiment pu les regarder ou seulement lire leurs titres
function regardees(c, id, v) {
	const base = dossier(c);
	const rel = json(path.join(base, 'videos', id, 'calque.json'), {})?.preuve?.decortique || v.decortique;
	if (!rel || typeof rel !== 'string') return null;
	const f = path.resolve(base, rel, path.basename(rel) === 'decortique.json' ? '' : 'decortique.json');
	if (!f.startsWith(path.resolve(base) + path.sep)) return null;
	const j = json(f, null);
	if (!j || typeof j !== 'object') return null;
	const videos = (Array.isArray(j.videos) ? j.videos : []).slice(0, 5).map((x) => ({
		titre: String(x?.titre || ''), vues: typeof x?.vues === 'number' ? x.vues : null,
		url: /^https:\/\//.test(String(x?.url || '')) ? String(x.url) : null, lu: x?.lu === 'video' ? 'video' : 'titre'}));
	return {date: j.date || null, videos, repli: !!j.repli, raison_repli: j.raison_repli || null,
		aucune_video: !!j.aucune_video, raison_aucune: j.raison_aucune || null, secours: j.secours || null};
}

// ——— la page de l'ordinateur ———
const routes = {
	async 'GET /api/etat'(req, res, u) {
		const c = compteDe(u.searchParams.get('compte')), e = lire(c), l = liste();
		e.compte = c;
		// 3.33 : la voix à écouter, la musique, le début, la phrase refaite et les vidéos regardées ne servent qu'à la salle de montage : ils sont
		// lus pour la vidéo qui y est ouverte (« video » : aucune sur les autres écrans). Avant, une vingtaine de fichiers par vidéo de la
		// chaîne étaient relus toutes les 2,5 secondes. Une page d'avant 3.33 ne le dit pas : elle les reçoit tous, comme avant.
		const salle = u.searchParams.get('video'), enSalle = (id) => salle == null || salle === id; e.salle = salle;
		e.comptes = l.comptes.map((x) => { const ex = x.id === c ? e : lire(x.id); return {id: x.id, nom: nomDe(x, ex), videos: (ex.ordre_videos || []).length, en_cours: (ex.demandes || []).filter((d) => P.clapPendante(d)).length}; });
		e.chaines_de_cote = chainesDeCote();
		e.depenses = json(path.join(dossier(c), 'depenses.json'), []);
		e.depenses_tous = l.comptes.reduce((t, x) => t + json(path.join(dossier(x.id), 'depenses.json'), []).reduce((a, d) => a + (d.euros_estimes || 0), 0), 0);
		e.gouts = gouts(path.join(dossier(c), 'gouts.md'));
		e.territoire = json(path.join(dossier(c), 'territoire.json'), null);
		e.demande = resumeDemande(json(path.join(dossier(c), 'demande.json'), null));
		// une idée proposée avant 2.67 qui reprend une vidéo déjà faite pour Clap n'est plus montrée (outils/etat.py les refuse désormais)
		e.idees = (e.idees || []).filter((x) => !(x && !x.utilisee && sujetPris([x.titre, x.accroche, x.sujet].join(' '), x.style)));
		e.gouts_tous = gouts(path.join(D, 'gouts.md'));
		e.credits = json(path.join(D, 'credits.json'), e.credits);
		e.alertes = ALERTES.etat();
		e.prix_1000 = json(path.join(dossier(c), 'reglages.json'), json(path.join(D, 'reglages.json'), {})).prix_pour_1000_caracteres;
		e.musiques = json(path.join(RACINE, 'moteur', 'public', 'musiques', 'liste.json'), []);
		try { e.musiques_perso = fs.readdirSync(path.join(D, 'musiques')).filter((f) => /\.(mp3|wav|m4a|ogg)$/i.test(f)); } catch { e.musiques_perso = []; }
		const fc = path.join(D, 'cle-elevenlabs.txt');
		e.cle = {enregistree: !!process.env.ELEVENLABS_API_KEY || fs.existsSync(fc), source: fs.existsSync(fc) ? 'page' : process.env.ELEVENLABS_API_KEY ? 'variable' : null};
		// les postes de travail (3 au plus) ; un montage qui attend son tour (outils/systeme.py, donnees/moteur-file) le dit
		// 2.89 : la fiche d'un programme arrêté pendant qu'il attendait reste sur le disque ; elle faisait afficher « attend son tour »
		// à une voix qui se fabriquait déjà (capture du propriétaire : « J'attends son tour… 97 % · morceau 1 sur 5 ») : seules les
		// fiches d'un programme encore en vie comptent, les autres sont retirées
		const file = enFile('moteur-file'), fileVoix = enFile('voix-file'), fileLourd = enFile('lourd-file');
		const postes = [...chef.postes.values()].map((x) => ({travail: x.travail, depuis: x.depuis, avancement: avancementPoste(x),
			derniere: attendDans(fileLourd, x) ? 'attend son tour : un autre gros travail est en cours (une voix ou un montage), un à la fois pour ne pas ralentir ton ordinateur'
				: attendDans(file, x) ? 'attend son tour pour le montage (une autre vidéo se monte)' : attendDans(fileVoix, x) ? 'attend son tour pour la voix gratuite (une autre voix se fabrique)' : x.derniere}));
		e.chef = {actif: chef.actif, connecte: chef.connecte, pause_jusqua: chef.pauseJusqua || null, credits_epuises: !!(chef.pauseJusqua && chef.pauseCredits), panne: !!(chef.pauseJusqua && chef.pausePanne), claude_absent: !chef.connecte && !!chef.claudeAbsent, outil_maj: !!chef.outilVieux, claude_reparation: reparationClaude?.etat || null, blocage: chef.blocage && Date.now() - chef.blocage.vu < 90000 ? chef.blocage.raison : null, coupe: !!chef.coupe, postes, postes_max: POSTES_MAX, travail: postes[0]?.travail || null, derniere: postes[0]?.derniere || '', depuis: postes[0]?.depuis || null};
		// une vidéo validée puis modifiée doit être recontrôlée : la page l'affiche « en attente du contrôle »
		for (const v of Object.values(e.videos || {})) if (v.controle) v.controle.valide = controleOk(c, v);
		for (const [id, v] of Object.entries(e.videos || {})) if (enSalle(id) && v && typeof v === 'object') { try { const r = regardees(c, id, v); if (r) v.regardees = r; } catch { /* rien à montrer */ } }
		e.depense_mois = P.clapEngage({demandes: []}, e.depenses);
		e.cle_postforme = {enregistree: !!AUTO?.clePFM()};
		e.licence = LIC.etat(); e.offre = e.licence.etat === 'ok' ? e.licence.offre : null; e.auto = !!AUTO; e.maj = etatMaj();
		e.cle_pixabay = {enregistree: !!process.env.PIXABAY_API_KEY || fs.existsSync(path.join(D, 'cle-pixabay.txt'))};
		if ((e.troupe || []).length && !(e.troupe || []).some((y) => y.id === e.voix_chaine?.id) && voixGratuite(c)) { aligneVoixChaine(c); const x = lire(c); e.voix_chaine = x.voix_chaine; e.voix_choisie = x.voix_choisie; }
		e.voix_libre = etatVoixLibre(); e.voix_gratuite = voixGratuite(c); e.voix_catalogue = catalogueVoix();
		e.voix_possibles = voixPossibles(c, e);   // 3.05 : les voix qu'une vidéo peut prendre (salle de montage)
		e.langue = reglagesDe(c).langue || 'fr'; e.langue_secours = LANGUES_SECOURS.includes(e.langue);
		if (e.ma_voix?.etat === 'en_cours') e.ma_voix.avancement = avancementTemps(e.ma_voix.quand, Math.max(120, 90 + 25 * (Number(e.voix_libre.vitesse) || 6)));
		e.telephone = etatTel(); e.ici = req.ici || 'ordinateur';
		if (e.ici === 'telephone') e.telephone.adresse = null;   // le code secret ne se réaffiche pas sur le téléphone
		e.moteur = etatMoteur();
		// 3.33 : l'installation se vérifie toute seule : le moteur est contrôlé à chaque ouverture de Clap, la page lit ce contrôle-là.
		// Avant, « Je vérifie que tout est installé » restait sur « … » tant que le client n'avait pas cliqué. Rien n'est écrit ici.
		{ const rm = resultatMoteur(); if (rm && rm.version === versionClap() && !moteur.travail) e.kit = kitDepuis(rm, {pil: !(rm.manque || []).includes('calcul'), cle: e.cle?.enregistree, voix: e.voix_libre?.prete}); }
		e.recettes = RECETTES.etat(); e.connexion = etatConnexion(); e.demarrage = etatDemarrage(); e.pilote_pret = pilotePret(c, e); e.adresse = ADRESSE; e.systeme = WIN ? 'windows' : process.platform === 'darwin' ? 'mac' : 'linux';
		let ecrit = null;   // une écriture est-elle en route sur la chaîne ? (regardé une seule fois, et seulement si une vidéo le demande)
		// (quatrième relecture) la page le sait aussi : une traduction venue d'une autre chaîne ne se voit pas dans ses demandes, et
		// la page offrait « Calculer le prix » que Clap refusait
		e.ecriture_en_route = ecritureEnRoute(c);
		// 3.37 : ce qui retient chaque demande (la veille de sa sortie, ou la vidéo à finir d'abord), et les vidéos écrites trop tôt
		try { const photo = ordre.photo(), nomC = (id) => { const x = liste().comptes.find((y) => y.id === id); return x ? nomDe(x, lire(id)) : null; };
			e.attentes = {};
			for (const d of e.demandes || []) if (d.statut === 'en_attente') { const r = ordre.attente({...d, compte: c}, photo, e); if (r) e.attentes[d.id] = {...r, ...(r.compte && r.compte !== c ? {chaine: nomC(r.compte)} : {})}; }
			for (const v of Object.values(e.videos || {})) if (v && !v.publiee && !v.diffusion && !P.clapMontee(v) && ordre.loin(e, ordre.jourVideo(e, v))) v.pour_la_veille = ordre.jourVideo(e, v);
		} catch (x) { journal('ordre du travail, page :', String(x?.message || x).slice(0, 200)); }
		for (const v of Object.values(e.videos || {})) {
			if (!v.voix?.fichier) { const vd = voixSurDisque(c, v.id); if (vd) v.voix_disque = vd; }
			if (prixEnCours.has(`${c}/${v.id}`)) v.prix_calcul = true;   // 3.29 : « Je calcule son prix… » n'est écrit que pendant un vrai calcul
			// 3.29 (troisième relecture) : une vidéo au texte écrit mais dont le texte à dire n'est pas sur le disque, sans rien en
			// route : son écriture s'est arrêtée avant la fin. La salle le dit et offre « Finir l'écriture » (avant : « Je calcule le
			// prix de sa voix » pour toujours).
			else if (idSur(v.id) && (v.texte || []).length && !v.voix && !v.voix_disque && !v.video && !v.publiee && !v.arretee && v.prix_voix == null && !v.prix_voix_erreur && !P.clapSansVoix(v)
				&& !P.clapDemandesVideo(e, v.id).length && !texteADire(c, v.id) && !(ecrit ??= ecritureEnRoute(c))) v.ecriture_a_finir = true;
			if (v.voix?.fichier || v.voix_disque) v.voix_lecture = enSalle(v.id) ? lectureVoix(c, v) : undefined;
			if (v.video?.fichier && enSalle(v.id)) { const m = musiqueDe(c, v); if (m) v.musique_lecture = m; const db = debutDe(c, v, e); if (db) v.debut_lecture = db; const ph = phraseDe(c, v, e); if (ph) v.phrase_lecture = ph; }
		}
		e.ambiances = ambiances();
		e.personnage = json(path.join(dossier(c), 'personnage.json'), null);
		// 3.34 : de quoi sont faits ses dessins : son choix, sinon ce que son identité a reçu, sinon la pâte à modeler (une chaîne d'avant)
		const connue = (m) => OPTIONS_PERSO?.matiere?.some((o) => o[0] === m) ? m : null;   // une matière que Clap n'a plus ne compte pas
		e.matiere = connue(e.matiere) || connue(json(path.join(dossier(c), 'identite.json'), null)?.matiere) || 'pate';
		e.atelier_voix = ATELIER_VOIX ? Object.fromEntries(['genre', 'age', 'timbre', 'texture', 'ton', 'energie', 'debit', 'tics', 'accent'].map((k) => [k, ATELIER_VOIX[k].map((o) => [o[0], o[1]])])) : null;
		if (e.voix_atelier?.etat === 'en_cours' && !atelierEnCours) e.voix_atelier = {...e.voix_atelier, etat: 'erreur', erreurs: ['La création s’est arrêtée (Clap a été fermé) : relance-la.']};
		if (e.voix_atelier?.etat === 'en_cours') e.voix_atelier.avancement = avancementAtelier(c, e.voix_atelier);
		e.atelier_prevu_s = Math.round(dureeAtelierVoix());
		try { e.version = fs.readFileSync(path.join(RACINE, 'VERSION'), 'utf8').trim(); } catch {}
		e.lancee = VERSION_LANCEE;   // 3.35 : la version qui tourne vraiment (le fichier VERSION change pendant une mise à jour, avant le redémarrage)
		await envoyerEtat(req, res, JSON.stringify(e));
	},
	async 'POST /api/demande'(req, res) {
		const d = await corpsJson(req); const c = compteDe(d.compte);
		if (d.type === 'bande_annonce' && !d.partie) { const e0 = lire(c), x = miseEnRoute(d, e0.categories, sujetsLibresValides(e0.sujets_libres)); if (x.erreur) return envoyer(res, 400, JSON.stringify(x)); }
		if (d.type === 'traduire' && !AUTO) return envoyer(res, 403, JSON.stringify({erreur: 'Les vidéos dans d’autres langues font partie de Clap Pilote.'}));
		if (!/^[a-z_]{2,40}$/.test(String(d.type || ''))) return envoyer(res, 400, JSON.stringify({erreur: 'Demande inconnue.'}));
		if (d.type === 'corriger') return envoyer(res, 403, JSON.stringify({erreur: 'Réservé au contrôleur.'}));
		if (['pilote', 'controleur', 'serie'].includes(d.source)) delete d.source;   // seuls Pilote, le contrôleur et les suites de série, côté serveur, signent ainsi
		for (const k of ['id', 'statut', 'quand', 'reponse']) delete d[k];   // réservés à la demande elle-même
		// 3.33 : la chaîne d'abord. Un client (15 et 16 décembre 2026) avait demandé sa photo de profil avant de créer sa chaîne : Clap
		// la dessinait sans nom ni thème, et la création attendait derrière. Ces travaux ont besoin du nom, du thème et des sujets
		if (['images_reseaux', 'prolonger_programme', 'autres_idees', 'tendances', 'creer_style', 'creer_personnage', 'troupe_voix', 'nouvelle_video', 'compilation', 'ajuster_horaires', 'traduire'].includes(d.type)
			&& !lire(c).lancee && !(lire(c).ordre_videos || []).length && !Object.keys(lire(c).videos || {}).length) return envoyer(res, 409, JSON.stringify({erreur: 'Crée d’abord ta chaîne sur le plateau (« Tourner ma chaîne ») : je m’occupe de ça juste après.'}));
		if (d.type === 'voix_gratuites') d.nombre = nombreVoix(d);
		// 3.34 : les réglages choisis pour un style (qui court, le décor, la règle) : seulement ceux que Clap connaît
		if (d.type === 'nouvelle_video') { const r = CH.clapReglages(d.style, d.reglages); if (r && Object.keys(r).length) d.reglages = r; else delete d.reglages; }
		if (d.type === 'polir_accroche') { const e0 = lire(c), x = ideeAccroche(e0, d, voixPayee(c, e0.videos?.[d.video])); if (x.erreur) return envoyer(res, 400, JSON.stringify(x)); d.idee = x.idee; }
		// 3.25 : pas de voix pendant que le début de la vidéo se réécrit (elle lirait l'ancien texte)
		if (d.type === 'payer_voix' && reecritureEnCours(lire(c), d.video)) return envoyer(res, 409, JSON.stringify({erreur: 'Je réécris encore le début de cette vidéo : lance la voix dès que c’est fini.'}));
		// 3.29 : un style en 3D sur un ordinateur où le moteur n'arrive pas à le monter : refusé avant d'écrire ou de payer
		if (d.type === 'nouvelle_video' && d.style && style3dImpossible(d.style)) return envoyer(res, 400, JSON.stringify({erreur: STYLE_3D_NEUF}));
		if ((d.type === 'payer_voix' || d.type === 'monter') && style3dImpossible(lire(c).videos?.[d.video]?.style)) return envoyer(res, 400, JSON.stringify({erreur: style3dVideo(c, d.video)}));
		// (troisième relecture) pas de montage pour une vidéo à voix qui n'a pas encore sa voix (« Reprendre le tournage » le demandait
		// après une écriture en erreur : le travail partait, ne pouvait pas aboutir, et l'écran revenait au même point). « Plutôt à
		// lire » (sans_voix) et une vidéo déjà montée passent, comme avant.
		if (d.type === 'monter' && d.sans_voix !== true) { const v0 = lire(c).videos?.[d.video];
			if (v0 && !P.clapSansVoix(v0) && !v0.voix && !v0.video && !voixSurDisque(c, d.video)) return envoyer(res, 400, JSON.stringify({erreur: PAS_ENCORE_DE_VOIX})); }
		// 3.29 : une voix payante sans clé ElevenLabs : refusée tout de suite, avec ce qu'il faut faire. Avant, la demande partait et
		// l'échec n'arrivait qu'après (le prix qui compte est celui de la vidéo, pas celui que la page envoie)
		if (d.type === 'payer_voix' && !fs.existsSync(path.join(D, 'cle-elevenlabs.txt')) && !process.env.ELEVENLABS_API_KEY) {
			const v0 = lire(c).videos?.[d.video];
			if (v0 && P.clapPrix(v0) > 0 && !voixSurDisque(c, d.video)) return envoyer(res, 400, JSON.stringify({erreur: 'Colle d’abord ta clé ElevenLabs : Coulisses › Argent et clés.'}));
		}
		// 3.01 : créer 3 voix d'après sa description se paie : seulement avec son « Oui » au prix affiché, et sa clé ElevenLabs
		if (d.type === 'dessiner_voix') {
			d.description = String(d.description || '').replace(/\s+/g, ' ').trim().slice(0, 600);
			if (d.description.length < 20) return envoyer(res, 400, JSON.stringify({erreur: 'Décris la voix en une phrase au moins : son âge, son caractère, sa façon de parler.'}));
			if (d.confirme !== true || !(Number(d.prix) > 0 && Number(d.prix) <= 0.5)) return envoyer(res, 400, JSON.stringify({erreur: 'Il me faut ton accord pour le prix affiché.'}));
			if (!fs.existsSync(path.join(D, 'cle-elevenlabs.txt')) && !process.env.ELEVENLABS_API_KEY) return envoyer(res, 400, JSON.stringify({erreur: 'Colle d’abord ta clé ElevenLabs : Coulisses › Argent et clés.'}));
		}
		// des heures écrites autrement que « 18h30 » (« midi et le soir ») : Claude les comprend
		if (EXECUTEES[d.type] && !(d.type === 'horaires' && !heuresDe(d.heures))) { const x = await executer(c, d); return envoyer(res, x.statut === 'faite' ? 200 : 400, JSON.stringify(x.statut === 'faite' ? x : {...x, erreur: x.reponse})); }
		// « Je paie la voix » sur une vidéo dont la voix est déjà payée (fichier présent) : jamais de second paiement, on monte
		if (d.type === 'payer_voix' && voixSurDisque(c, d.video)) {
			const deja = (lire(c).demandes || []).find((y) => y.type === 'monter' && y.video === d.video && P.clapPendante(y)); if (deja) return envoyer(res, 200, JSON.stringify({...deja, message: VOIX_DEJA_PAYEE}));
			const x = modifier(c, (e) => { const y = {type: 'monter', video: d.video, source: 'voix_deja_payee', id: nouvelId(), statut: 'en_attente', quand: new Date().toISOString(), compte: c}; e.demandes.push(y); return y; });
			return envoyer(res, 200, JSON.stringify({...x, message: VOIX_DEJA_PAYEE}));
		}
		// 3.29 : une seule demande de voix à la fois par vidéo. Avant, un second « Je paie la voix » (téléphone qui se réveille, onglet
		// resté ouvert) créait une jumelle dès que la première avait démarré : elle payait après « Arrêter » ou après une erreur.
		if (d.type === 'payer_voix') { const deja = (lire(c).demandes || []).find((y) => y.type === 'payer_voix' && y.video === d.video && P.clapPendante(y)); if (deja) return envoyer(res, 200, JSON.stringify(deja)); }
		// le moteur vidéo pas prêt : la demande est gardée sans rien lancer ni payer, le moteur se répare, puis elle repart seule
		// un double clic : la même demande, envoyée il y a moins de 20 s et pas encore finie, n'est pas créée une seconde fois
		const pareille = doublon(lire(c), d); if (pareille) return envoyer(res, 200, JSON.stringify(pareille));
		// son nouveau clic, donné en sachant qu'un premier appel a pu être compté, est un nouvel accord écrit : la marque est retirée
		if (d.type === 'payer_voix' && idSur(d.video)) { try { fs.unlinkSync(marquePaiement(c, d.video)); journal('nouvel accord du client : la marque de l’appel resté sans réponse est retirée', c, d.video); } catch {} }
		if (d.type === 'extrait_voix') { const sr = extraitSansReponse(c, d.voix); if (sr) return envoyer(res, 400, JSON.stringify({erreur: sr})); }
		const attendre = BESOIN_MOTEUR.has(d.type) && !moteurPret();
		// 3.09 : avec Modal relié, le client choisit pour chaque voix gratuite : sur son ordinateur, ou avec Modal (plus rapide)
		if (d.type === 'payer_voix') d.modal = d.modal === true && Number(d.prix) === 0 && modalRelie();
		const dem = modifier(c, (e) => { const x = {...d, id: nouvelId(), statut: attendre ? 'attente_moteur' : 'en_attente', quand: new Date().toISOString(), compte: c, ...(attendre ? {reponse: ATTENTE_MOTEUR} : {})}; e.demandes.push(x);
			if (d.type === 'payer_voix' && e.videos?.[d.video]) e.videos[d.video].voix_modal = d.modal;
			// 3.29 : le nom d'une chaîne qui existe déjà est gardé dans l'état. Avant, il ne vivait que dans la page : rechargée (ou ouverte sur
			// le téléphone) pendant la bande-annonce, elle l'oubliait, et « Tourner ma chaîne » restait grisé sans un mot
			if (d.type === 'bande_annonce' && !d.partie) e.nom_existant = String(d.nom_existant || '').trim().slice(0, 80) || null;
			if (d.type === 'polir_accroche' && e.videos?.[d.video]) e.videos[d.video].idee_accroche = d.idee;
			if (d.video && e.videos?.[d.video]) delete e.videos[d.video].arretee;   // 3.03 : il relance lui-même un travail sur cette vidéo
			return x; });
		if (attendre) { journal('moteur pas prêt : la demande attend', c, dem.id, dem.type); lancerReparation(); }
		const retenue = ordre.attente({...dem, compte: c});   // 3.37 : la page dit tout de suite pourquoi elle ne part pas maintenant
		envoyer(res, 200, JSON.stringify(attendre ? {...dem, message: ATTENTE_MOTEUR} : retenue ? {...dem, retenue} : dem));
	},
	// 3.29 : « Réessayer maintenant » pendant une pause du forfait (le client a rechargé son compte ou changé de forfait : avant,
	// rien ne repartait avant l'heure lue, parfois plusieurs jours, sauf à quitter et rouvrir Clap)
	'POST /api/chef/reessayer'(req, res) {
		if (chef.pauseJusqua) journal('pause levée par le client (« Réessayer maintenant »), elle allait jusqu’à', chef.pauseJusqua);
		chef.pauseJusqua = null; chef.pauseCredits = false; chef.pausePanne = false; chef.modele = null; chef.modeleRefuse = false; chef.panneDepuis = 0;
		envoyer(res, 200, JSON.stringify({ok: true}));
	},
	async 'POST /api/journal-page'(req, res) {
		const {erreur, page} = await corpsJson(req).catch(() => ({}));
		journal('erreur de la page', String(page || '').slice(0, 80), String(erreur || '').replace(/\s+/g, ' ').slice(0, 1500)); envoyer(res, 200, '{}');
	},
	async 'POST /api/annuler'(req, res) {
		const {id, compte} = await corpsJson(req);
		// 3.03 : aussi un travail arrêté qu'il ne reprendra pas (« Retirer »)
		modifier(compteDe(compte), (e) => { for (const d of e.demandes) {
			if (d.id === id && (d.statut === 'en_attente' || d.statut === 'attente_moteur' || (d.statut === 'arretee' && typeof d.reprise !== 'string'))) { d.statut = 'annulee'; delete d.reponse; }
			// 3.29 : une prise que Clap n'a pas pu tourner reste sur le plateau avec sa raison ; « Retirer » la range pour de bon (elle
			// reste « en erreur » : Pilote ne relance pas la case de son programme derrière le client)
			else if (d.id === id && d.statut === 'erreur' && d.type === 'nouvelle_video' && !d.video) d.retiree = true; } annulerSuitesOrphelines(e); }); envoyer(res, 200, '{}');
	},
	async 'POST /api/compte'(req, res) {
		const {action, id, nom} = await corpsJson(req);
		if (action === 'creer') { const n = String(nom || '').trim().slice(0, 60); if (!n) return envoyer(res, 400, JSON.stringify({erreur: 'Donne un nom au compte.'})); return envoyer(res, 200, JSON.stringify({id: (await attendreOutil(PY, [path.join(RACINE, 'outils', 'comptes.py'), 'creer', n], {timeout: 60000})).trim().split('\n').pop()})); }
		if (action === 'choisir') { const l = liste(); if (!l.comptes.some((x) => x.id === id)) return envoyer(res, 404, '{}'); l.actif = id; ecrireJson(path.join(D, 'comptes.json'), l); return envoyer(res, 200, JSON.stringify({id})); }
		envoyer(res, 400, '{}');
	},
	// 2.96 : supprimer une chaîne. Elle est mise de côté 30 jours (donnees/corbeille/), récupérable d'un clic, puis effacée.
	async 'POST /api/chaine/supprimer'(req, res) {
		const {compte, nom} = await corpsJson(req).catch(() => ({}));
		const x = supprimerChaine(String(compte || ''), String(nom || ''));
		envoyer(res, x.erreur ? 400 : 200, JSON.stringify(x));
	},
	async 'POST /api/chaine/reprendre'(req, res) {
		const {id} = await corpsJson(req).catch(() => ({}));
		const x = reprendreChaine(String(id || ''));
		envoyer(res, x.erreur ? 400 : 200, JSON.stringify(x));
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
	async 'POST /api/telephone'(req, res) {
		const {actif, nouveau_code, partout} = await corpsJson(req);
		if (nouveau_code) { const p = !!json(TEL, {}).partout; arreterTel(true); if (p) { const t = json(TEL, {}); t.partout = true; ecrireJson(TEL, t); } demarrerTel(); }
		else if (partout === true || partout === false) {
			// depuis n'importe où : seulement quand la porte du téléphone est ouverte
			if (partout && !serveurTel) demarrerTel();
			const t = json(TEL, {}); t.partout = partout; ecrireJson(TEL, t);
			if (partout) PARTOUT.demarrer(); else PARTOUT.arreter();
		}
		else if (actif) demarrerTel(); else arreterTel(false);
		setTimeout(() => envoyer(res, 200, JSON.stringify(etatTel())), 150);
	},
	// les textes de publication retouchés sur la page (la vidéo repasse alors par le contrôleur, pour les textes seulement)
	async 'POST /api/publication'(req, res) {
		const {compte, video, champ, valeur} = await corpsJson(req);
		if (!['titre', 'description', 'tiktok', 'commentaire'].includes(champ)) return envoyer(res, 400, '{}');
		const ok = modifier(compteDe(compte), (e) => { const v = e.videos?.[video]; if (!v?.publication || v.publiee || ['programmee', 'envoyee', 'publiee'].includes(v.publication_auto?.statut)) return false;
			v.publication[champ] = String(valeur ?? '').slice(0, champ === 'titre' ? 100 : 5000); return true; });
		envoyer(res, ok ? 200 : 400, ok ? '{}' : JSON.stringify({erreur: 'Ces textes ne peuvent plus changer : la vidéo est déjà partie.'}));
	},
	async 'POST /api/publiee'(req, res) { const {compte, video, publiee} = await corpsJson(req); modifier(compteDe(compte), (e) => marquerPubliee(e.videos?.[video], publiee)); envoyer(res, 200, '{}'); },
	// La clé ElevenLabs collée dans la page : vérifiée auprès d'ElevenLabs (gratuit), rangée sur cet ordinateur seulement,
	// jamais renvoyée à la page.
	async 'POST /api/cle'(req, res) {
		const {cle, service} = await corpsJson(req); const c = String(cle || '').trim();
		if (service === 'postforme') return AUTO ? AUTO.enregistrerCle(c, res) : envoyer(res, 403, JSON.stringify({erreur: 'La publication automatique fait partie de Clap Pilote.'}));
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
		const {compte, categories, ton, styles, duree, sujets_libres} = await corpsJson(req);
		modifier(compteDe(compte), (e) => {
			// « Mon sujet à moi » : un sujet libre retiré de la liste est aussi décoché
			if (Array.isArray(sujets_libres)) { e.sujets_libres = sujetsLibresValides(sujets_libres); e.categories = (e.categories || []).filter((x) => !CH.clapEstLibre(x) || e.sujets_libres.some((l) => 'libre:' + l.id === x)); }
			const libres = sujetsLibresValides(e.sujets_libres);
			if (Array.isArray(categories)) e.categories = categoriesValides(categories, e.categories, libres);
			if (TONS_CHAINE.includes(ton)) e.ton_chaine = ton;
			if (DUREES_VIDEOS.includes(duree)) e.duree_videos = duree;
			if (Array.isArray(styles)) e.styles = stylesValides(styles);
		}); envoyer(res, 200, '{}');
	},
	// « Recontrôler » (on repart de zéro) ou « Elle me va comme ça » (l'utilisateur accepte la vidéo telle qu'elle est).
	// 2.92 : « Arrêter le contrôle » (« je peux même pas y arrêter ça tourne en rond ») : à tout moment, pendant le contrôle ou la
	// correction qu'il a demandée. Le travail en cours s'arrête, la correction est annulée, et la vidéo est acceptée telle qu'elle est.
	async 'POST /api/controle'(req, res) {
		const {compte, video, action} = await corpsJson(req); const c = compteDe(compte);
		if (action === 'arreter') return envoyer(res, arreterControle(c, video) ? 200 : 400, '{}');
		// 3.29 « Écrire les textes » : une vidéo validée dont les textes de publication manquent encore (le contrôleur les redemande)
		// (troisième relecture) le clic crée lui-même la demande. Avant, il effaçait seulement une marque pour que le contrôleur la
		// recrée : pour une vidéo montée il y a plus de 30 jours, le contrôleur reposait la marque sans rien créer, et le bouton ne
		// faisait rien, pour toujours, en répondant « réussi ».
		if (action === 'textes') {
			let erreur = 'Cette vidéo a déjà ses textes de publication.', deja = false;
			const r = modifier(c, (e) => { const v = e.videos?.[video]; if (!v?.controle || v.publication) return false;
				const D = (e.demandes ||= []).filter((d) => d.video === video && P.clapPendante(d));
				if (D.some((d) => d.textes === true)) { deja = true; return true; }
				if (D.length) { erreur = 'Clap travaille déjà sur cette vidéo : attends qu’il ait fini, puis redemande ses textes.'; return false; }
				const s = signature(c, v); v.controle.textes_demandes = s?.video ?? v.controle.sig_video ?? true;
				e.demandes.push({type: 'corriger', video, message: TEXTES_MANQUANTS, source: 'controleur', textes: true, id: nouvelId(), statut: 'en_attente', quand: new Date().toISOString(), compte: c});
				return true; });
			if (r && !deja) journal('textes de publication demandés par le client', c, video);
			return envoyer(res, r ? 200 : 400, JSON.stringify(r ? {ok: true, deja} : {erreur})); }
		// (troisième relecture) un refus dit pourquoi (avant : « Ça n'a pas marché. », sans rien d'autre)
		let erreur = 'Je ne retrouve pas cette vidéo. Recharge la page.';
		const r = modifier(c, (e) => { const v = e.videos?.[video]; if (!v) return false;
			// (quatrième relecture) sans fichier : la carte passe tout de suite à « À revoir », avec « Reprendre le montage » (avant, la
			// phrase promettait un remontage tout seul, qui ne vient pas quand le contrôleur ne travaille pas : pause, compte à relier)
			if (action === 'accepter') { const s = signature(c, v); if (!s) { erreur = FICHIER_VIDEO_PERDU; if (P.clapMontee(v) && !P.clapDemandesVideo(e, video).length) v.controle = {statut: 'erreur', fichier_absent: true, resume: FICHIER_ABSENT, date: new Date().toISOString()}; return false; } v.controle = {...(v.controle || {}), statut: 'acceptee', sig_video: s.video, sig_textes: s.textes, acceptee: new Date().toISOString()}; }
			else v.controle = {statut: 'a_refaire', tours: 0, echecs: 0};
			return true; });
		envoyer(res, r ? 200 : 400, r ? '{}' : JSON.stringify({erreur}));
	},
	// ——— le programme à la main : retirer une publication, en ajouter une dans une case vide, en remplacer une ———
	async 'POST /api/programme/retirer'(req, res) {
		const d = await corpsJson(req).catch(() => ({})); const c = compteDe(d.compte);
		let erreur = ''; const ok = modifier(c, (e) => { try { retirerDuProgramme(e, d); return true; } catch (x) { erreur = x.message; return false; } });
		envoyer(res, ok ? 200 : 400, JSON.stringify(ok ? {ok: true, message: 'Retirée du programme.'} : {erreur}));
	},
	async 'POST /api/programme/ajouter'(req, res) {
		const d = await corpsJson(req).catch(() => ({})); const c = compteDe(d.compte);
		let erreur = '', message = ''; const ok = modifier(c, (e) => { try { message = ajouterAuProgramme(e, d); return true; } catch (x) { erreur = x.message; return false; } });
		envoyer(res, ok ? 200 : 400, JSON.stringify(ok ? {ok: true, message} : {erreur}));
	},
	// « Supprimer cette vidéo » : le client n'en veut pas. Elle disparaît de Clap et de l'ordinateur ; ce qui attendait de la
	// faire est annulé ; un créneau du programme qu'elle occupait n'est pas refait. Jamais pendant que Clap travaille dessus,
	// ni une vidéo déjà programmée ou partie sur les réseaux.
	async 'POST /api/supprimer-video'(req, res) {
		const {compte, video} = await corpsJson(req).catch(() => ({})); const c = compteDe(compte);
		if (!/^[A-Za-z0-9_-]{1,80}$/.test(String(video || ''))) return envoyer(res, 400, JSON.stringify({erreur: 'Vidéo introuvable.'}));
		// 3.04 « elle ne peut ni arrêter ni supprimer ni rien faire » (une cliente, voix gratuite bloquée) : supprimer une vidéo
		// arrête d'abord le travail en cours sur elle (voix, montage, contrôle), puis l'efface. Seule exception : une voix payée en
		// train d'arriver d'ElevenLabs (quelques secondes) n'est jamais coupée
		const enCours0 = (lire(c).demandes || []).filter((d) => d.video === video && d.statut === 'en_cours');
		if (enCours0.some((d) => paiementEnCours(d.id))) return envoyer(res, 400, JSON.stringify({erreur: 'ElevenLabs finit une voix payée pour cette vidéo (quelques secondes) : réessaie dans un instant.'}));
		if (musiquesEnCours.has(`${c}/${video}`)) return envoyer(res, 400, JSON.stringify({erreur: 'Je lui compose une autre musique (une minute) : réessaie juste après.'}));
		let erreur = '';
		const ok = modifier(c, (e) => { const v = e.videos?.[video]; if (!v) { erreur = 'Vidéo introuvable.'; return false; }
			if (v.publiee || ['programmee', 'envoyee', 'publiee'].includes(v.publication_auto?.statut)) { erreur = 'Elle est déjà programmée ou partie sur tes réseaux : je ne peux plus la supprimer d’ici.'; return false; }
			for (const d of e.demandes || []) if (d.video === video && P.clapPendante(d)) { d.statut = d.statut === 'en_cours' ? 'arretee' : 'annulee'; d.reponse = 'La vidéo a été supprimée.'; d.reprise = 'supprimee'; }
			delete e.videos[video]; e.ordre_videos = (e.ordre_videos || []).filter((x) => x !== video);
			for (const x of e.plan || []) if (x.faite === video) x.supprimee = true;   // le créneau reste pris : Clap ne la refait pas
			annulerSuitesOrphelines(e);
			return true; });
		if (!ok) return envoyer(res, 400, JSON.stringify({erreur}));
		// le travail qui tournait sur elle s'arrête (Claude et ce qu'il a lancé : la voix gratuite, le montage, le contrôle)
		let arretes = 0;
		for (const x of chef.postes.values()) if (x.travail?.compte === c && x.travail?.video === video) { x.arrete = true; if (x.processus) tuer(x.processus); arretes++; }
		if (arretes) { journal('travail arrêté pour supprimer la vidéo', c, video); await pause(1500); }   // le temps que les programmes lâchent ses fichiers
		// un fichier encore ouvert (lecteur vidéo, antivirus) : la vidéo est déjà retirée de Clap, ses fichiers partent au prochain essai
		try { fs.rmSync(path.join(dossier(c), 'videos', video), {recursive: true, force: true, maxRetries: 5, retryDelay: 300}); }
		catch (x) { journal('vidéo supprimée, dossier pas encore effacé', c, video, String(x)); }
		journal('vidéo supprimée par le client', c, video);
		envoyer(res, 200, JSON.stringify({ok: true}));
	},
	async 'POST /api/preference'(req, res) {
		const {compte, cle, valeur} = await corpsJson(req); if (!['musique_preferee', 'compilations_auto', 'sms_voix', 'tiktok_pro', 'debuts_compares', 'objectif_chaine', 'rythme_voix', 'matiere'].includes(cle)) return envoyer(res, 400, JSON.stringify({erreur: 'Clap ne connaît pas ce réglage.'}));
		if (cle === 'matiere' && !OPTIONS_PERSO?.matiere?.some((o) => o[0] === valeur)) return envoyer(res, 400, JSON.stringify({erreur: OPTIONS_PERSO?.matiere ? 'Clap ne connaît pas ce choix.' : 'Clap finit de s’ouvrir : réessaie dans quelques secondes.'}));
		if (cle === 'rythme_voix' && valeur != null && !['pose', 'lent'].includes(valeur)) return envoyer(res, 400, '{}');
		modifier(compteDe(compte), (e) => { if (valeur === null || valeur === undefined) delete e[cle]; else e[cle] = typeof valeur === 'boolean' ? valeur : String(valeur).slice(0, 200); }); envoyer(res, 200, '{}');
	},
	// 3.33 : sa propre musique, ajoutée depuis la page (avant : un fichier à déposer à la main dans un dossier caché de Clap)
	async 'POST /api/musique'(req, res, u) {
		const recu = String(u.searchParams.get('nom') || ''), ext = path.extname(recu).toLowerCase();
		if (!['.mp3', '.wav', '.m4a', '.ogg'].includes(ext)) return envoyer(res, 400, JSON.stringify({erreur: 'Ce format n’est pas pris : une musique en MP3, WAV, M4A ou OGG.'}));
		let b; try { b = await corps(req, 60e6); } catch { return envoyer(res, 413, JSON.stringify({erreur: 'Ce fichier est trop gros : 60 Mo au plus.'})); }
		if (!estUnSon(b)) return envoyer(res, 400, JSON.stringify({erreur: 'Je n’arrive pas à lire cette musique : essaie avec un fichier MP3 ou WAV.'}));
		const nom = rangerMusique(b, recu, ext); journal('musique ajoutée par le client', nom);
		envoyer(res, 200, JSON.stringify({ok: true, nom: nom.replace(/\.\w+$/, '')}));
	},
	// retirée : mise de côté (une vidéo qui l'a déjà la garde si on la remonte), et plus jamais proposée ni préférée
	async 'POST /api/musique/retirer'(req, res) {
		const {nom} = await corpsJson(req), ici = path.join(D, 'musiques'), f = path.basename(String(nom || ''));
		if (!f || !fs.existsSync(path.join(ici, f))) return envoyer(res, 404, JSON.stringify({erreur: 'Cette musique n’est déjà plus là.'}));
		fs.mkdirSync(path.join(ici, 'retirees'), {recursive: true}); fs.renameSync(path.join(ici, f), path.join(ici, 'retirees', f));
		for (const c of liste().comptes || []) if (lire(c.id)?.musique_preferee === 'perso/' + f) modifier(c.id, (e) => { delete e.musique_preferee; });
		envoyer(res, 200, JSON.stringify({ok: true}));
	},
	// « Créer mes réseaux » : le client coche chaque réseau créé (YouTube, TikTok, Instagram)
	async 'POST /api/reseau-cree'(req, res) {
		const {compte, reseau, fait} = await corpsJson(req); if (!['youtube', 'tiktok', 'instagram'].includes(reseau)) return envoyer(res, 400, '{}');
		modifier(compteDe(compte), (e) => { e.reseaux_crees = {...(e.reseaux_crees || {}), [reseau]: !!fait}; }); envoyer(res, 200, '{}');
	},
	// la voix gratuite : l'installer (gratuit, une seule fois)
	async 'POST /api/voix-libre/installer'(req, res) {
		const {secours, cosy, carte} = await corpsJson(req).catch(() => ({}));
		if (secours) { installerSecours(); return envoyer(res, 200, JSON.stringify({ok: true})); }
		if (cosy) { installerCosy(true); return envoyer(res, 200, JSON.stringify({ok: true})); }
		// 3.29 : « Réessayer avec ma carte graphique » (la voix est prête, sur le processeur)
		if (carte) { await lireMaterielVoix(); const non = reessayerCarte(); return envoyer(res, non ? 409 : 200, JSON.stringify(non ? {erreur: non} : {ok: true})); }
		if (voixLibrePrete()) return envoyer(res, 200, JSON.stringify({ok: true}));
		if (majEnCours()) return envoyer(res, 409, JSON.stringify({erreur: MAJ_OCCUPE}));
		if (!materielVoix) await lireMaterielVoix();
		if (materielVoix?.impossible) return envoyer(res, 400, JSON.stringify({erreur: materielVoix.impossible}));
		installerVoixLibre(); envoyer(res, 200, JSON.stringify({ok: true}));
	},
	// 3.09 : « Relier Modal » : sans rien copier, Modal s'ouvre dans le navigateur, le client s'y connecte et accepte, et l'accès
	// arrive tout seul (outils/voix_libre.py --relier-modal) ; ou, s'il l'a, la ligne que Modal affiche (« modal token set … ») ou
	// ses deux codes, collés tels quels. Les codes restent sur cet ordinateur seulement et ne sont jamais renvoyés à la page ;
	// puis le programme de lecture est déposé chez Modal, avec une phrase d'essai.
	async 'POST /api/modal'(req, res) {
		const {ligne} = await corpsJson(req).catch(() => ({}));
		if (relierModal) return envoyer(res, 409, JSON.stringify({erreur: 'Je suis déjà en train de relier Modal.'}));
		if (ligne !== undefined) {
			const {id: i, secret: s} = codesModalDe(ligne);
			if (!i) return envoyer(res, 400, JSON.stringify({erreur: 'Je ne trouve pas le premier code (il commence par « ak- ») : copie toute la ligne que Modal affiche.'}));
			if (!s) return envoyer(res, 400, JSON.stringify({erreur: 'Il manque le second code (il commence par « as- »). Modal ne le montre qu’une fois, quand le code est créé : le plus simple est de cliquer sur « Relier Modal », sans rien copier.'}));
			fs.writeFileSync(FICHIER_MODAL, JSON.stringify({id: i, secret: s}), {mode: 0o600});
		} else { try { fs.unlinkSync(FICHIER_MODAL); } catch {} }   // par le navigateur : un nouvel accès, jamais un ancien code
		lancerRelierModal(); envoyer(res, 200, JSON.stringify({ok: true}));
	},
	async 'POST /api/modal/relier'(req, res) {
		if (!fs.existsSync(FICHIER_MODAL)) return envoyer(res, 400, JSON.stringify({erreur: 'Colle d’abord tes deux codes Modal.'}));
		if (!relierModal) lancerRelierModal(); envoyer(res, 200, JSON.stringify({ok: true}));
	},
	async 'POST /api/modal/credit'(req, res) {
		if (!modalRelie()) return envoyer(res, 400, JSON.stringify({erreur: 'Modal n’est pas relié.'}));
		lireCreditModal(true); envoyer(res, 200, JSON.stringify({ok: true}));
	},
	async 'POST /api/modal/delier'(req, res) {
		if (relierModal) { try { relierModal.kill(); } catch {} relierModal = null; }
		await attendreOutil(PY, [VOIX_LIBRE, '--delier-modal'], {env: ENV_CLAUDE, timeout: 30000}).catch(() => {});
		try { fs.unlinkSync(FICHIER_MODAL); } catch {}
		envoyer(res, 200, JSON.stringify({ok: true}));
	},
	// « Ma propre voix » : un enregistrement du client (5 à 60 s), avec son accord écrit que c'est sa voix
	async 'POST /api/ma-voix'(req, res) {
		let d; try { d = JSON.parse((await corps(req, 25e6)).toString('utf8') || '{}'); } catch { return envoyer(res, 400, JSON.stringify({erreur: 'L’enregistrement est trop gros : 60 secondes suffisent.'})); }
		const c = compteDe(d.compte);
		if (d.accord !== true) return envoyer(res, 400, JSON.stringify({erreur: 'Coche d’abord la case : c’est ta voix, ou celle d’une personne d’accord.'}));
		if (!voixDeLaChainePrete(c)) return envoyer(res, 400, JSON.stringify({erreur: 'Installe d’abord la voix gratuite (juste au-dessus).'}));
		if (majEnCours()) return envoyer(res, 409, JSON.stringify({erreur: MAJ_OCCUPE}));
		if (maVoixEnCours.has(c)) return envoyer(res, 400, JSON.stringify({erreur: 'Je copie déjà ta voix : encore un peu de patience.'}));
		const ext = String(d.ext || '').toLowerCase().replace(/[^a-z0-9]/g, '');
		if (!['webm', 'ogg', 'wav', 'mp3', 'm4a', 'mp4', 'aac', 'opus', 'flac'].includes(ext)) return envoyer(res, 400, JSON.stringify({erreur: 'Ce format n’est pas pris : un fichier audio (MP3, WAV, M4A…).'}));
		const b = Buffer.from(String(d.audio || '').replace(/^data:[^,]*,/, ''), 'base64');
		if (b.length < 20000) return envoyer(res, 400, JSON.stringify({erreur: 'L’enregistrement est trop court : parle au moins 10 secondes.'}));
		const id = 'q-moi-' + crypto.randomBytes(2).toString('hex'), dv = path.join(dossier(c), 'voix', id);
		fs.mkdirSync(dv, {recursive: true}); const f = path.join(dv, 'import.' + ext); fs.writeFileSync(f, b);
		modifier(c, (e) => { e.ma_voix = {etat: 'en_cours', id, quand: new Date().toISOString()}; });
		fabriquerMaVoix(c, id, String(d.nom || 'Ma voix').trim().slice(0, 40) || 'Ma voix', f);
		envoyer(res, 200, JSON.stringify({ok: true}));
	},
	// l'atelier de la voix : créer une voix gratuite d'après les choix cliqués (gratuit, sans Claude)
	async 'POST /api/voix-atelier'(req, res) {
		const {compte, choix, nombre, nom} = await corpsJson(req).catch(() => ({}));
		const x = creerVoixAtelier(compteDe(compte), choix, nombre, nom);
		envoyer(res, x.erreur ? 400 : 200, JSON.stringify(x));
	},
	// l'atelier du personnage : garder le personnage composé (gratuit, sans Claude)
	async 'POST /api/personnage'(req, res) {
		const {compte, config, nom} = await corpsJson(req).catch(() => ({}));
		const x = ecrirePersonnage(compteDe(compte), config, nom);
		envoyer(res, x.erreur ? 400 : 200, JSON.stringify(x));
	},
	// supprimer une voix proposée qui ne plaît pas : une voix gratuite est effacée de l'ordinateur, une voix ElevenLabs est
	// seulement retirée des propositions (elle reste dans sa bibliothèque ElevenLabs) ; jamais la voix de la chaîne
	async 'POST /api/supprimer-voix'(req, res) {
		const {compte, id} = await corpsJson(req).catch(() => ({}));
		const x = supprimerVoix(compteDe(compte), String(id || ''));
		envoyer(res, x.erreur ? 400 : 200, JSON.stringify(x));
	},
	// « Une autre musique » (salle de montage) : Clap compose une musique neuve pour la vidéo et la remonte, sans Claude, gratuit
	async 'POST /api/autre-musique'(req, res) {
		const {compte, video, ambiance} = await corpsJson(req).catch(() => ({}));
		const c = compteDe(compte), x = autreMusique(c, video, ambiance);
		envoyer(res, x.erreur ? 400 : 200, JSON.stringify(x));
	},
	// 3.21 « Rejouer la première phrase » / « Remettre la voix d'avant » (salle de montage) : voix gratuite seulement, sans Claude
	async 'POST /api/rejouer-phrase'(req, res) {
		const {compte, video, restaurer} = await corpsJson(req).catch(() => ({}));
		const x = rejouerPhrase(compteDe(compte), String(video || ''), !!restaurer);
		envoyer(res, x.erreur ? 400 : 200, JSON.stringify(x));
	},
	// 3.21 « Restaurer » (salle de montage, Le début) : remet un montage gardé, sans Claude, gratuit ; le contrôleur le relit
	async 'POST /api/restaurer-debut'(req, res) {
		const {compte, video, n} = await corpsJson(req).catch(() => ({}));
		const x = await restaurerDebut(compteDe(compte), String(video || ''), n);
		envoyer(res, x.erreur ? 400 : 200, JSON.stringify(x));
	},
	async 'POST /api/regler-son'(req, res) {
		const {compte, video, musique, bruitages, tous, effet} = await corpsJson(req).catch(() => ({}));
		const x = reglerSon(compteDe(compte), video, musique, bruitages, !!tous, effet);
		envoyer(res, x.erreur ? 400 : 200, JSON.stringify(x));
	},
	async 'GET /api/agenda.ics'(req, res, u) { const c = compteDe(u.searchParams.get('compte')); envoyer(res, 200, agenda(c), TYPES['.ics'], {'Content-Disposition': `attachment; filename="clap-${c}.ics"`}); },
};
// ——— le personnage-présentateur (style « presentateur ») : le client le compose dans l'atelier ; il est rangé dans
// donnees/comptes/<compte>/personnage.json et outils/rendu.py le donne au moteur. Le dessin (moteur/src/personnage/dessin.js)
// est le même pour la page et pour les vidéos ———
const DOSSIER_PERSO = path.join(RACINE, 'moteur', 'src', 'personnage');
let pagePerso = null;
function dessinPersonnagePage() {
	if (pagePerso) return pagePerso;
	const opt = fs.readFileSync(path.join(DOSSIER_PERSO, 'options.json'), 'utf8');
	pagePerso = '(function () {\n' + fs.readFileSync(path.join(DOSSIER_PERSO, 'dessin.js'), 'utf8')
		.replace("import OPTIONS from './options.json';", 'const OPTIONS = ' + opt + ';').replace(/^export \{[^}]*\};?$/m, '')
		.replace(/^export (const|function|let) /gm, '$1 ') + '\nwindow.ClapPersonnage = {dessinerPersonnage, OPTIONS, PAR_DEFAUT, completer, anglesPose};\n})();\n';
	return pagePerso;
}
/** le sculpteur des vidéos (moteur/src/argile.js), pour l'aperçu de l'atelier : le client voit son présentateur comme dans ses vidéos */
let pageArgile = null;
const sculpteurPage = () => (pageArgile = pageArgile || '(function () {\n' + fs.readFileSync(path.join(RACINE, 'moteur', 'src', 'argile.js'), 'utf8').replace(/^export (const|function|let) /gm, '$1 ') + '\nwindow.ClapArgile = {modeler};\n})();\n');
// 3.35 : lue une seule fois au démarrage, une liste bloquée un instant (antivirus) restait vide jusqu'à la fermeture de Clap : plus aucune
// matière, plus aucun présentateur ne s'enregistrait. Elle est relue jusqu'à ce qu'elle se lise.
const OPTIONS_PERSO = {};
(function lireOptionsPerso() { try { Object.assign(OPTIONS_PERSO, JSON.parse(fs.readFileSync(path.join(DOSSIER_PERSO, 'options.json'), 'utf8'))); } catch { setTimeout(lireOptionsPerso, 2000).unref?.(); } })();
/** une config venue de la page : seulement des réglages connus, avec des valeurs de la liste */
function configPerso(x) {
	const c = {};
	for (const [k, L] of Object.entries(OPTIONS_PERSO)) { const v = x?.[k]; if (typeof v === 'string' && L.some((o) => o[0] === v)) c[k] = v; }
	return c;
}
function ecrirePersonnage(c, config, nom) {
	const cfg = configPerso(config); if (!Object.keys(cfg).length) return {erreur: 'Ce personnage est vide.'};
	const x = {nom: String(nom || '').trim().slice(0, 40) || 'Mon présentateur', config: cfg, date: new Date().toISOString()};
	ecrireJson(path.join(dossier(c), 'personnage.json'), x);
	journal('personnage gardé', c, x.nom);
	return {ok: true, personnage: x};
}
// ——— 2.96 : supprimer une chaîne. Son dossier est mis de côté (donnees/corbeille/<id>--<date>) avec sa fiche ; elle se reprend
// d'un clic pendant 30 jours, puis s'efface. Il reste toujours au moins une chaîne ; rien ne se fait pendant que Clap travaille
// dessus, ni tant qu'une vidéo est programmée sur ses réseaux (la page l'arrête d'abord, avec « Ne plus la publier »).
const CORBEILLE = path.join(D, 'corbeille'), GARDE_CORBEILLE_J = 30;
const nomSimple = (s) => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[’‘`´]/g, '\'').replace(/\s+/g, ' ').trim().toLowerCase();
function supprimerChaine(c, nom) {
	const l = liste(), x = l.comptes.find((k) => k.id === c);
	if (!x) return {erreur: 'Cette chaîne n’existe plus. Recharge la page.'};
	if (l.comptes.length < 2) return {erreur: 'C’est ta seule chaîne : crée d’abord une autre chaîne, puis tu pourras supprimer celle-ci.'};
	const e = lire(c), n = nomDe(x, e);
	if (!nom.trim() || nomSimple(nom) !== nomSimple(n)) return {erreur: `Pour confirmer, retape le nom de la chaîne : « ${n} ».`};
	if ([...chef.postes.values()].some((p) => p.travail?.compte === c) || [...musiquesEnCours.keys()].some((k) => k.startsWith(c + '/'))
		|| (e.demandes || []).some((d) => d.statut === 'en_cours')) return {erreur: 'Clap travaille sur cette chaîne en ce moment : attends qu’il ait fini, puis supprime-la.'};
	const prog = Object.values(e.videos || {}).find((v) => v.publication_auto?.statut === 'programmee');
	if (prog) return {erreur: `« ${prog.titre || 'Une vidéo'} » est programmée sur tes réseaux : arrête-la d’abord (« Ne plus la publier » sur sa carte), puis supprime la chaîne.`};
	// 3.35 : la fiche d'abord, dans le dossier de la chaîne ; le déplacement ensuite. Si Windows le refuse (une vidéo ouverte dans un
	// lecteur, un dossier ouvert dans l'explorateur), la chaîne est supprimée quand même : son dossier attend sur place, et Clap le
	// range dès qu'il est libre. Avant, le client devait deviner quel fichier fermer.
	const quand = new Date(), id = idDeCote(c, quand.toISOString());
	try { ecrireJson(path.join(dossier(c), 'mise-de-cote.json'), {id: c, nom: n, entree: x, supprimee_le: quand.toISOString()}); }
	catch (err) { journal('chaîne pas mise de côté', c, String(err)); return {erreur: 'Je n’ai pas pu la supprimer : ton disque est peut-être plein. Rien n’a changé.'}; }
	fermerLectures(dossier(c)); deplacerDeCote(c, id);
	const l2 = liste(); l2.comptes = l2.comptes.filter((k) => k.id !== c); if (l2.actif === c || !l2.comptes.some((k) => k.id === l2.actif)) l2.actif = l2.comptes[0]?.id || null;
	ecrireJson(path.join(D, 'comptes.json'), l2);
	journal('chaîne mise de côté par le client', c);
	return {ok: true, actif: l2.actif, message: `« ${n} » est supprimée. Je la garde de côté ${GARDE_CORBEILLE_J} jours : tu peux la reprendre dans Coulisses › Ta chaîne.`};
}
const idDeCote = (c, quand) => `${c}--${String(quand).slice(0, 19).replace(/[-:T]/g, '')}`, essaisDeCote = new Map();
/** le dossier d'une chaîne supprimée part dans la corbeille ; faux si Windows le tient encore (nouvel essai une minute après) */
function deplacerDeCote(c, id) {
	if (Date.now() - (essaisDeCote.get(id) || 0) < 60000) return false; essaisDeCote.set(id, Date.now());
	try { fs.mkdirSync(CORBEILLE, {recursive: true}); fs.renameSync(dossier(c), path.join(CORBEILLE, id)); essaisDeCote.delete(id); return true; }
	catch (err) { journal('chaîne supprimée, son dossier sera rangé plus tard', c, String(err)); return false; }
}
/** les dossiers des chaînes supprimées : ceux de la corbeille, et ceux qui attendent encore à leur place */
function dossiersDeCote() {
	let L = [], A = []; try { L = fs.readdirSync(CORBEILLE); } catch {} try { A = fs.readdirSync(path.dirname(dossier('x'))); } catch {}
	const out = L.map((f) => [f, path.join(CORBEILLE, f)]), la = new Set(liste().comptes.map((k) => k.id));
	for (const c of A) { if (la.has(c)) continue; const m = json(path.join(dossier(c), 'mise-de-cote.json'), null); if (!m?.supprimee_le) continue;
		const id = idDeCote(c, m.supprimee_le); out.push([id, deplacerDeCote(c, id) ? path.join(CORBEILLE, id) : dossier(c)]); }
	return out;
}
/** les chaînes mises de côté (les plus récentes d'abord) ; celles de plus de 30 jours sont effacées au passage */
function chainesDeCote() {
	const out = [];
	for (const [f, ou] of dossiersDeCote()) {
		const m = json(path.join(ou, 'mise-de-cote.json'), null); if (!m?.supprimee_le) continue;
		const fin = new Date(new Date(m.supprimee_le).getTime() + GARDE_CORBEILLE_J * 864e5);
		if (fin.getTime() < Date.now()) {
			try { fs.rmSync(ou, {recursive: true, force: true, maxRetries: 5, retryDelay: 300}); journal('chaîne effacée après 30 jours', m.id); } catch {}
			continue;
		}
		out.push({id: f, nom: m.nom, supprimee_le: m.supprimee_le, jusqu_au: fin.toISOString()});
	}
	return out.sort((a, b) => b.supprimee_le.localeCompare(a.supprimee_le));
}
function reprendreChaine(f) {
	if (!/^[a-z0-9_-]{1,80}--\d{14}$/i.test(f)) return {erreur: 'Chaîne introuvable.'};
	const src = dossiersDeCote().find((x) => x[0] === f)?.[1], m = src ? json(path.join(src, 'mise-de-cote.json'), null) : null;
	if (!m?.id) return {erreur: 'Cette chaîne n’est plus de côté.'};
	const l = liste(), surPlace = path.dirname(src) !== CORBEILLE; let id = surPlace ? path.basename(src) : m.id, k = 2;
	if (!surPlace)
	while (fs.existsSync(dossier(id)) || l.comptes.some((x) => x.id === id)) id = `${m.id}-${k++}`;   // une chaîne recréée depuis a pris son nom
	try { fs.mkdirSync(path.dirname(dossier(id)), {recursive: true}); if (!surPlace) fs.renameSync(src, dossier(id)); }
	catch (err) { journal('chaîne pas reprise', f, String(err)); return {erreur: 'Je n’ai pas pu la reprendre : réessaie dans un instant.'}; }
	try { fs.rmSync(path.join(dossier(id), 'mise-de-cote.json'), {force: true}); } catch {}
	const l2 = liste(); l2.comptes.push({...(m.entree || {}), id, nom: m.nom}); l2.actif = id; ecrireJson(path.join(D, 'comptes.json'), l2);
	journal('chaîne reprise par le client', id);
	return {ok: true, actif: id, message: `« ${m.nom} » est de retour, avec toutes ses vidéos.`};
}
function supprimerVoix(c, id) {
	if (!id || id.length > 120) return {erreur: 'Voix inconnue.'};
	const e0 = lire(c), rg = reglagesDe(c);
	if (e0.voix_chaine?.id === id || rg.voix?.id === id || (!e0.lancee && e0.bande_annonce?.voix_choisie === id))
		return {erreur: 'C’est la voix de ta chaîne : choisis-en d’abord une autre, puis tu pourras supprimer celle-ci.'};
	if ((e0.troupe || []).some((x) => x.id === id)) return {erreur: 'Cette voix fait partie de ta troupe : clique « Une voix de Clap » sur elle pour la remplacer.'};
	const fiche = [...(e0.voix_proposees || []), ...(e0.bande_annonce?.voix || [])].find((x) => x.id === id);
	const dv = path.join(dossier(c), 'voix', id), gratuite = /^[qs]-[a-z0-9-]{2,80}$/.test(id);
	if (!fiche && !(gratuite && fs.existsSync(dv))) return {erreur: 'Cette voix n’est pas dans tes propositions.'};
	if (gratuite) { try { fs.rmSync(dv, {recursive: true, force: true}); } catch { return {erreur: 'Je n’ai pas pu effacer cette voix : réessaie dans un instant.'}; } }
	modifier(c, (e) => {
		if (e.voix_proposees) e.voix_proposees = e.voix_proposees.filter((x) => x.id !== id);
		if (e.bande_annonce?.voix) e.bande_annonce.voix = e.bande_annonce.voix.filter((x) => x.id !== id);
	});
	journal('voix supprimée', c, id);
	return {ok: true, message: gratuite ? 'Voix supprimée.' : 'Voix retirée de mes propositions (elle reste dans ta bibliothèque ElevenLabs).'};
}
// ——— la troupe de voix : la voix d'une vidéo, choisie dans la troupe de la chaîne (avant que la voix soit faite). Elle va dans
// le reglages.json du dossier de la vidéo, qu'outils/voix.py lit avant celui de la chaîne. ———
// 3.05 « la possibilité de faire aussi une voix sur chaque vidéo avec une possibilité de décrire ce qu'on veut pour ElevenLabs ou
// une voix gratuite » (propriétaire, 8 décembre 2026) : la voix d'une vidéo se prend parmi toutes celles de la chaîne (sa troupe,
// sa voix, les voix gardées : gratuites ou ElevenLabs, y compris celles créées pour cette vidéo), pas seulement dans la troupe.
/** les voix qu'une vidéo peut prendre : {id, nom, description, extrait, gratuite} */
function voixPossibles(c, e) {
	const L = [], vu = new Set();
	const ajouter = (x, gratuite) => { if (!x?.id || vu.has(x.id)) return; vu.add(x.id); L.push({id: x.id, nom: x.nom || x.id, description: x.description || '', extrait: x.extrait || null, role: x.role || null, gratuite, pour_video: x.pour_video || null, ...(x.clap ? {clap: true, genre: x.genre} : {})}); };
	for (const x of e.troupe || []) ajouter(x, true);
	if (e.voix_chaine) ajouter(e.voix_chaine, e.voix_chaine.moteur === 'qwen');
	for (const x of e.voix_proposees || []) {
		if (x.moteur === 'qwen') { if (/^[qs]-[a-z0-9-]{2,80}$/.test(x.id) && fs.existsSync(path.join(dossier(c), 'voix', x.id, 'voix.json'))) ajouter(x, true); }
		else if (/^[A-Za-z0-9]{8,40}$/.test(x.id)) ajouter(x, false);   // une voix ElevenLabs (sa bibliothèque, ou sur mesure gardée)
	}
	// 3.09 : les 50 voix prêtes de Clap (en français) : toute vidéo peut en prendre une, même montée (« Refaire avec une nouvelle
	// voix ») ; la voix gratuite la range toute seule dans la chaîne au moment de lire (voix_libre.preparer_voix)
	if ((reglagesDe(c).langue || 'fr') === 'fr') for (const x of catalogueVoix()) ajouter({...x, role: x.pour, extrait: null, clap: true}, true);
	return L;
}
/** 3.05 : une voix sur mesure gardée pour une vidéo la lit : avant sa voix, elle est choisie (prix recalculé) ; une vidéo déjà
 *  lue repasse à « Je paie la voix » avec ce prix (l'ancienne voix et l'ancienne vidéo sont rangées de côté) */
function voixGardeePourVideo(c, video, f) {
	const e = lire(c), v = e.videos?.[video], vx = {id: f.id, nom: f.nom, gratuite: false};
	if (!v) return `« ${f.nom} » est dans ta bibliothèque ElevenLabs.`;
	if (!v.voix && !voixSurDisque(c, video)) { poserVoixVideo(c, video, vx); return `« ${f.nom} » lira cette vidéo : son prix s’affiche sur « Je paie la voix ».`; }
	const r = changerVoix(c, video, f.id);
	return r.erreur ? `« ${f.nom} » est dans ta bibliothèque ElevenLabs. ${r.erreur}` : `« ${f.nom} » lira cette vidéo : l’ancienne voix est gardée de côté, et le prix de la nouvelle s’affiche sur « Je paie la voix ».`;
}
/** la voix d'une vidéo pas encore lue : son reglages.json, et son prix (0 pour une gratuite ; recalculé pour une ElevenLabs) */
function poserVoixVideo(c, video, vx) {
	const dv = path.join(dossier(c), 'videos', String(video).replace(/[^a-z0-9-]/gi, '')), fr = path.join(dv, 'reglages.json');
	const rg = json(fr, {}); rg.voix = vx.gratuite ? {id: vx.id, nom: vx.nom, moteur: 'qwen'} : {id: vx.id, nom: vx.nom};
	try { fs.mkdirSync(dv, {recursive: true}); ecrireJson(fr, rg); } catch {}
	modifier(c, (x) => { const v = x.videos?.[video]; if (!v) return; v.voix_video = vx.id; v.voix_a_la_main = vx.id;   // 3.04 : son choix reste
		delete v.prix_voix_erreur;
		if (vx.gratuite) { if (v.prix_voix != null || v.texte) v.prix_voix = 0; } else delete v.prix_voix; });
	if (!vx.gratuite) prixVoixVideo(c, video);
}
// 3.29 « Recalculer le prix » : le prix d'une voix qui n'a pas pu se calculer, redemandé par le client (rien n'est payé)
routes['POST /api/prix-voix'] = async (req, res) => {
	const {compte, video} = await corpsJson(req).catch(() => ({})); const c = compteDe(compte), v = idSur(video) ? lire(c).videos?.[video] : null;
	if (!v) return envoyer(res, 404, JSON.stringify({erreur: 'Vidéo introuvable.'}));
	if (v.voix || P.clapSansVoix(v) || !(v.texte || []).length) return envoyer(res, 400, JSON.stringify({erreur: 'Cette vidéo n’attend pas de prix.'}));
	if (ecritureEnRoute(c)) return envoyer(res, 400, JSON.stringify({erreur: ECRITURE_EN_COURS}));
	if (!texteADire(c, video)) return envoyer(res, 400, JSON.stringify({erreur: ECRITURE_PAS_FINIE}));
	modifier(c, (e) => { const x = e.videos?.[video]; if (x) delete x.prix_voix_erreur; });
	const ok = await prixVoixVideo(c, video, true);
	envoyer(res, ok === false ? 400 : 200, JSON.stringify(ok === false ? {erreur: PRIX_PAS_CALCULE} : {ok: true}));
};
setTimeout(() => { try { prixManquants(); } catch (e) { journal('prix manquants :', String(e)); } }, 45e3);
setInterval(() => { try { prixManquants(); } catch (e) { journal('prix manquants :', String(e)); } }, 2 * 60e3);
routes['POST /api/voix-video'] = async (req, res) => {
	const {compte, video, voix} = await corpsJson(req); const c = compteDe(compte), e = lire(c), v = e.videos?.[video];
	if (!v) return envoyer(res, 404, JSON.stringify({erreur: 'Vidéo introuvable.'}));
	if (v.voix || voixSurDisque(c, String(video))) return envoyer(res, 400, JSON.stringify({erreur: 'La voix de cette vidéo est déjà faite : pour en changer, utilise « Refaire avec une nouvelle voix » dans sa salle de montage.'}));
	const vx = voixPossibles(c, e).find((x) => x.id === voix);
	if (!vx) return envoyer(res, 400, JSON.stringify({erreur: 'Cette voix n’est pas dans les voix de ta chaîne.'}));
	poserVoixVideo(c, video, vx);
	envoyer(res, 200, JSON.stringify({ok: true, nom: vx.nom, gratuite: vx.gratuite}));
};
// 2.93 « Changer de voix » (« On ne peux pas demander à changer la voix une fois la vidéo montée ») : une vidéo montée, pas
// encore partie, prend une autre voix de la troupe. Rien n'est effacé : l'ancienne voix, l'ancienne vidéo et ce qui en dépend
// (minutage, contrôle) vont dans ancien-<date>/ ; la nouvelle voix (gratuite) part aussitôt, puis le montage et le contrôle.
const FICHIERS_VOIX = ['voix.mp3', 'voix_libre.json', 'voix_finale.wav', 'minutage.json', 'minutage_transcrit.json', 'controle.txt', 'verification.json', 'relecture.json', 'controle'];
function changerVoix(c, video, voix, modal = false) {
	const e = lire(c), v = e.videos?.[video];
	if (!v || !idSur(video)) return {erreur: 'Vidéo introuvable.'};
	if (P.clapSansVoix(v)) return {erreur: 'Cette vidéo n’a pas de voix.'};
	if (v.publiee || v.diffusion || ['programmee', 'envoyee', 'publiee'].includes(v.publication_auto?.statut)) return {erreur: 'Elle est déjà programmée ou partie sur tes réseaux : je ne peux plus changer sa voix.'};
	if ((e.demandes || []).some((d) => d.video === video && P.clapPendante(d)) || chef.postes.has(`${c}/video/${video}`)) return {erreur: 'Clap travaille sur cette vidéo en ce moment : attends qu’il ait fini (ou arrête le contrôle), puis change la voix.'};
	if (!voixPayee(c, v) && !P.clapMontee(v)) return {erreur: 'Sa voix n’est pas encore faite : choisis-la juste au-dessus, avant de la fabriquer.'};
	const vx = voixPossibles(c, e).find((x) => x.id === voix);
	if (!vx) return {erreur: 'Cette voix n’est pas dans les voix de ta chaîne.'};
	if (vx.id === (v.voix_video || e.voix_chaine?.id)) return {erreur: `${vx.nom} lit déjà cette vidéo.`};
	const dv = path.join(dossier(c), 'videos', video), date = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19), da = path.join(dv, 'ancien-' + date);
	const aRanger = [...FICHIERS_VOIX, ...[v.video?.fichier, v.video?.tiktok, v.video?.couverture].filter(Boolean).map((x) => path.relative(dv, path.join(dossier(c), String(x))))]
		.filter((r) => r && !r.startsWith('..') && !path.isAbsolute(r));
	try {
		fs.mkdirSync(da, {recursive: true});
		for (const r of new Set(aRanger)) { const src = path.join(dv, r); if (fs.existsSync(src)) { fs.mkdirSync(path.dirname(path.join(da, r)), {recursive: true}); fs.renameSync(src, path.join(da, r)); } }
	} catch (x) { journal('changer de voix : rangement impossible', c, video, String(x)); return {erreur: 'Je n’ai pas pu ranger l’ancienne voix (un fichier est peut-être ouvert ailleurs). Ferme la vidéo, puis réessaie.'}; }
	const fr = path.join(dv, 'reglages.json'), rg = json(fr, {}); rg.voix = vx.gratuite ? {id: vx.id, nom: vx.nom, moteur: 'qwen'} : {id: vx.id, nom: vx.nom}; ecrireJson(fr, rg);
	modifier(c, (x) => { const vv = x.videos?.[video]; if (!vv) return;
		for (const k of ['voix', 'video', 'voix_lecture', 'controle', 'publication_auto']) delete vv[k];
		vv.voix_video = vx.id; vv.voix_a_la_main = vx.id; vv.ancienne_voix = 'ancien-' + date;
		// 3.05 : une voix ElevenLabs se paie : rien ne part, la carte revient à « Je paie la voix » avec son nouveau prix
		if (!vx.gratuite) { delete vv.prix_voix; return; }
		vv.prix_voix = 0; vv.voix_modal = modal === true && modalRelie();
		// la nouvelle voix (gratuite) part tout de suite, puis le montage et le contrôle, comme après « Je fabrique la voix »
		const conseillee = (vv.accroches || []).findIndex((y) => y.conseille);
		x.demandes.push({type: 'payer_voix', video, accroche: Number.isInteger(vv.accroche_choisie) ? vv.accroche_choisie : Math.max(0, conseillee), prix: 0, confirme: true, modal: vv.voix_modal,
			source: 'changer_voix', id: nouvelId(), statut: 'en_attente', quand: new Date().toISOString(), compte: c}); });
	journal('voix changée par le client', c, video, vx.id);
	if (!vx.gratuite) prixVoixVideo(c, video);
	return {ok: true, nom: vx.nom, gratuite: vx.gratuite};
}
routes['POST /api/changer-voix'] = async (req, res) => {
	const {compte, video, voix, modal} = await corpsJson(req).catch(() => ({}));
	const r = changerVoix(compteDe(compte), String(video || ''), String(voix || ''), modal === true);
	envoyer(res, r.erreur ? 400 : 200, JSON.stringify(r));
};
// « Choisir une voix de Clap » pour la troupe : une voix prête de Clap prend la place d'une voix de la troupe (elle garde son
// rôle, ses styles et ses sujets ; l'ancienne va dans les propositions, et les vidéos pas encore lues passent à la nouvelle),
// ou s'ajoute à la troupe (« Agrandir ma troupe »). Instantané et gratuit, sans Claude.
const TROUPE_MAX = 8;
// 2.98 : aussi une voix gratuite de la chaîne (créée dans l'atelier, ou proposée) : avant, une chaîne à troupe ne montrait nulle
// part la voix qu'elle venait de créer dans l'atelier (les voix gratuites proposées y sont cachées), et ne pouvait pas la prendre
function voixDeLaChaine(c, id) {
	if (!/^q-[a-z0-9-]{2,40}$/.test(String(id || ''))) return null;
	const f = json(path.join(dossier(c), 'voix', id, 'voix.json'), null); if (f?.moteur !== 'qwen' || f.catalogue) return null;
	const p = (lire(c).voix_proposees || []).find((y) => y.id === id) || {};
	return {id, nom: f.nom || p.nom || id, description: p.description || f.description || '', genre: f.genre || p.genre, pour: null, extrait: `voix/${id}/extrait.mp3`};
}
function changerTroupe(c, {action, voix, ancien}) {
	const propre = catalogueVoix().some((y) => y.id === voix) ? null : voixDeLaChaine(c, voix);
	const x = propre || catalogueVoix().find((y) => y.id === voix); if (!x) return {erreur: 'Cette voix n’est pas dans les voix de Clap.'};
	const e0 = lire(c), T0 = e0.troupe || [];
	if (T0.some((y) => y.id === voix)) return {erreur: `${x.nom} fait déjà partie de ta troupe.`};
	if (action === 'remplacer' && !T0.some((y) => y.id === ancien)) return {erreur: 'Cette voix n’est plus dans ta troupe.'};
	if (action === 'ajouter' && T0.length >= TROUPE_MAX) return {erreur: `Ta troupe a déjà ${TROUPE_MAX} voix : remplaces-en une.`};
	if (!['remplacer', 'ajouter'].includes(action)) return {erreur: 'Demande inconnue.'};
	const f = propre || rangerCatalogue(c, voix);
	const neuve = {id: f.id, nom: f.nom, genre: x.genre === 'femme' ? 'femme' : 'homme', description: f.description, extrait: f.extrait};
	return modifier(c, (e) => {
		const T = e.troupe || [];
		if (propre) e.voix_proposees = (e.voix_proposees || []).filter((y) => y.id !== f.id);   // elle passe des propositions à la troupe
		if (action === 'ajouter') { T.push({...neuve, role: `Une voix en plus${x.pour ? ` (elle va bien aux ${String(x.pour).toLowerCase()})` : ''} : choisis-la pour une vidéo en salle de montage.`, styles: [], categories: []}); e.troupe = T; return {ok: true, message: `${f.nom} rejoint ta troupe.`}; }
		const i = T.findIndex((y) => y.id === ancien), vieille = T[i];
		T[i] = {...vieille, ...neuve}; e.troupe = T;
		e.voix_proposees = [{id: vieille.id, nom: vieille.nom, description: vieille.description || '', extrait: vieille.extrait, moteur: 'qwen', gratuite: true}, ...(e.voix_proposees || []).filter((y) => y.id !== vieille.id)];
		// les vidéos qui devaient être lues par l'ancienne voix (voix pas encore faite) passent à la nouvelle
		for (const v of Object.values(e.videos || {})) if (v.voix_video === ancien && !v.voix) {
			v.voix_video = f.id; const fr = path.join(dossier(c), 'videos', String(v.id).replace(/[^a-z0-9-]/gi, ''), 'reglages.json');
			try { const rg = json(fr, {}); rg.voix = {id: f.id, nom: f.nom, moteur: 'qwen'}; ecrireJson(fr, rg); } catch {}
		}
		return {ok: true, message: `${f.nom} remplace ${vieille.nom} dans ta troupe, avec le même rôle.`};
	});
}
/** 3.04 : la troupe changée (remplacer, ajouter) : les vidéos pas encore lues suivent la nouvelle troupe */
function voixTroupeDuCatalogue(c, o) { const r = changerTroupe(c, o); if (!r?.erreur) try { realignerVoix(c); } catch {} return r; }
/** 2.98, l'atelier de la voix : « la voix prête la plus proche de tes choix », prise en un clic (instantané, gratuit) : elle
 *  rejoint la troupe (chaîne à troupe) ou devient la voix de la chaîne ; `hauteur` (0,8 à 1,2) la règle un peu plus grave ou plus
 *  aiguë quand le timbre choisi n'est pas le sien (outils/voix_libre.py --regler --vite : quelques secondes, sans attendre son tour) */
async function prendreVoixProche(c, voix, hauteur) {
	const x = catalogueVoix().find((y) => y.id === voix); if (!x) return {erreur: 'Cette voix n’est pas dans les voix de Clap.'};
	const h = Number(hauteur) || 1;
	if (h < 0.8 || h > 1.2) return {erreur: 'La hauteur va de 0,8 à 1,2.'};
	const e = lire(c), troupe = (e.troupe || []).length && voixGratuite(c);
	let r;
	if (troupe) {
		if ((e.troupe || []).some((y) => y.id === voix)) return {erreur: `${x.nom} fait déjà partie de ta troupe.`};
		if ((e.troupe || []).length >= TROUPE_MAX) return {erreur: `Ta troupe a déjà ${TROUPE_MAX} voix : dans « Ta troupe de voix », clique « Une voix de Clap » sur celle que ${x.nom} doit remplacer.`};
		r = voixTroupeDuCatalogue(c, {action: 'ajouter', voix}); if (r.erreur) return r;
		aligneVoixChaine(c);
	} else {
		try { r = {ok: true, message: EXECUTEES.choisir_voix(c, {voix})}; } catch (err) { return {erreur: String(err.message || err)}; }
	}
	if (Math.abs(h - 1) >= 0.005) {
		const reglee = await new Promise((ok) => { let out = '';
			const p = spawn(PY, [VOIX_LIBRE, '--regler', c, '--id', voix, '--hauteur', String(h), '--vite'], {cwd: RACINE, windowsHide: true, env: ENV_CLAUDE});
			p.stdout.on('data', (b) => (out += b)); p.stderr.on('data', (b) => (out += b));
			p.on('error', () => ok(false)); p.on('close', (code) => { if (code) journal('voix proche, réglage :', c, voix, out.slice(-600)); ok(!code); }); });
		r.message += reglee ? ` Je l’ai réglée un peu plus ${h < 1 ? 'grave' : 'aiguë'}, comme tu l’as choisie.` : ` Je n’ai pas pu la régler plus ${h < 1 ? 'grave' : 'aiguë'} : elle reste telle quelle.`;
	}
	return r;
}
// ——— 3.06 : « Ta bibliothèque ElevenLabs est pleine » (une cliente, 8 décembre 2026). Clap montre ses voix personnelles, dit
// celles qui servent à une de ses chaînes (jamais retirables ici), en retire une à sa demande, puis garde la nouvelle ———
/** les voix ElevenLabs dont Clap se sert : id → noms des chaînes (voix de la chaîne, troupe, voix d'une vidéo pas encore lue) */
function voixElevenUtilisees() {
	const U = new Map(), noter = (id, nom) => { if (id) U.set(String(id), [...new Set([...(U.get(String(id)) || []), nom])]); };
	for (const x of liste().comptes) {
		const e = lire(x.id), nom = nomDe(x, e), dc = dossier(x.id);
		noter(json(path.join(dc, 'reglages.json'), {})?.voix?.id, nom); noter(e.voix_chaine?.id, nom);
		for (const t of e.troupe || []) noter(t.id, nom);
		for (const v of Object.keys(e.videos || {})) {
			const dv = path.join(dc, 'videos', v); if (voixSurDisque(x.id, v)) continue;
			noter(json(path.join(dv, 'reglages.json'), {})?.voix?.id, nom);
			for (const r of json(path.join(dv, 'dialogue.json'), [])) noter(r?.voix, nom);
		}
	}
	return U;
}
async function voixPy(args) {
	try { return {ok: true, sortie: await attendreOutil(PY, [path.join(RACINE, 'outils', 'voix.py'), ...args], {timeout: 90000})}; }
	catch (err) { return {ok: false, erreur: String(err.stdout || '').trim().split('\n').filter((l) => !/^Ne pas relancer/.test(l)).pop() || 'ElevenLabs ne répond pas. Réessaie dans un moment.'}; }
}
routes['POST /api/voix-eleven'] = async (req, res) => {
	const r = await voixPy(['--mes-voix']);
	if (!r.ok) return envoyer(res, 400, JSON.stringify({erreur: r.erreur}));
	const U = voixElevenUtilisees();
	const L = JSON.parse(r.sortie.trim().split('\n').pop()).map((v) => ({...v, chaines: U.get(v.id) || []}));
	envoyer(res, 200, JSON.stringify({voix: L}));
};
routes['POST /api/voix-eleven/retirer'] = async (req, res) => {
	const d = await corpsJson(req).catch(() => ({})); const c = compteDe(d.compte), id = String(d.voix || '');
	if (!/^[A-Za-z0-9]{8,40}$/.test(id)) return envoyer(res, 400, JSON.stringify({erreur: 'Voix inconnue.'}));
	const sert = voixElevenUtilisees().get(id);
	if (sert) return envoyer(res, 400, JSON.stringify({erreur: `Cette voix sert à ${sert.join(', ')} : je ne la retire pas.`}));
	const r = await voixPy(['--retirer', id]);
	if (!r.ok) return envoyer(res, 400, JSON.stringify({erreur: r.erreur}));
	journal('voix ElevenLabs retirée à la demande du client', c, id);
	for (const x of liste().comptes) modifier(x.id, (e) => { if ((e.voix_proposees || []).some((y) => y.id === id)) e.voix_proposees = e.voix_proposees.filter((y) => y.id !== id); });
	// puis la voix sur mesure qu'il voulait garder (gratuit)
	const g = d.garder || {};
	if (/^d-\d{14}-\d$/.test(String(g.voix || ''))) {
		const x = await executer(c, {type: 'garder_voix', voix: String(g.voix), nom: String(g.nom || ''), ...(g.video ? {video: String(g.video)} : {})});
		return envoyer(res, 200, JSON.stringify({ok: true, ...(x.statut === 'erreur' ? {erreur: x.reponse} : {message: x.reponse || 'C’est fait : ta nouvelle voix est gardée.'})}));
	}
	envoyer(res, 200, JSON.stringify({ok: true, message: 'Cette voix est retirée de ta bibliothèque ElevenLabs.'}));
};
// ——— 3.21 : les voix de la bibliothèque publique d'ElevenLabs, à écouter et à choisir pour une vidéo (« je veux les voix
// elevenlabs à écouter et choisir par le client s'il veut passer par elevenlabs », 12 décembre 2026). La liste et les extraits
// sont gratuits ; la voix prise entre dans sa bibliothèque ElevenLabs (gratuit) ; seule la lecture de la vidéo se paie ———
routes['POST /api/voix-elevenlabs'] = async (req, res) => {
	const d = await corpsJson(req).catch(() => ({})); const c = compteDe(d.compte);
	const a = ['--bibliotheque', '--langue', langueDe(c)];
	if (['femme', 'homme'].includes(d.genre)) a.push('--genre', d.genre);
	if (/^[a-z]{3,20}$/.test(String(d.usage || ''))) a.push('--usage', String(d.usage));
	if (Number.isInteger(d.depuis) && d.depuis > 0) a.push('--depuis', String(d.depuis));
	const r = await voixPy(a);
	if (!r.ok) return envoyer(res, 400, JSON.stringify({erreur: r.erreur}));
	try { envoyer(res, 200, r.sortie.trim().split('\n').pop()); } catch { envoyer(res, 400, JSON.stringify({erreur: 'ElevenLabs n’a pas donné sa liste. Réessaie dans un moment.'})); }
};
routes['POST /api/voix-elevenlabs/prendre'] = async (req, res) => {
	const d = await corpsJson(req).catch(() => ({})); const c = compteDe(d.compte), id = String(d.voix || ''), video = String(d.video || '');
	if (!/^[A-Za-z0-9]{8,40}$/.test(id)) return envoyer(res, 400, JSON.stringify({erreur: 'Voix inconnue.'}));
	const v = lire(c).videos?.[video];
	if (!v || !idSur(video)) return envoyer(res, 404, JSON.stringify({erreur: 'Vidéo introuvable.'}));
	const r = await voixPy(['--ajouter-bibliotheque', c, '--voix', id, ...(d.nom ? ['--nom', String(d.nom).slice(0, 60)] : [])]);
	if (!r.ok) return envoyer(res, 400, JSON.stringify({erreur: r.erreur, pleine: /bibliothèque ElevenLabs est pleine/.test(r.erreur)}));
	let f; try { f = JSON.parse(r.sortie.trim().split('\n').pop()); } catch { return envoyer(res, 400, JSON.stringify({erreur: 'ElevenLabs n’a pas ajouté la voix. Réessaie dans un moment.'})); }
	// elle rejoint les voix de la chaîne (voix_proposees : la salle de montage la montre ensuite avec les autres), puis cette vidéo
	modifier(c, (e) => { e.voix_proposees = [{id: f.id, nom: f.nom, description: f.description || '', extrait: f.extrait || null, bibliotheque: true}, ...(e.voix_proposees || []).filter((y) => y.id !== f.id)]; });
	journal('voix ElevenLabs prise dans la bibliothèque publique', c, video, f.id);
	envoyer(res, 200, JSON.stringify({ok: true, message: voixGardeePourVideo(c, video, {id: f.id, nom: f.nom})}));
};
routes['POST /api/voix-proche'] = async (req, res) => {
	const d = await corpsJson(req).catch(() => ({})); const c = compteDe(d.compte);
	const r = await prendreVoixProche(c, String(d.voix || ''), d.hauteur);
	envoyer(res, r.erreur ? 400 : 200, JSON.stringify(r));
};
routes['POST /api/troupe'] = async (req, res) => {
	const d = await corpsJson(req).catch(() => ({})); const c = compteDe(d.compte);
	const x = voixTroupeDuCatalogue(c, d); aligneVoixChaine(c);
	envoyer(res, x.erreur ? 400 : 200, JSON.stringify(x));
};
/** une chaîne à troupe de voix : la voix de la chaîne (celle d'une vidéo à qui personne n'a donné de voix) est toujours l'une
 *  de la troupe, jamais une voix à part qu'on ne voit nulle part */
function aligneVoixChaine(c) {
	const e = lire(c), T = e.troupe || [];
	if (!T.length || !voixGratuite(c) || T.some((y) => y.id === e.voix_chaine?.id)) return;
	const fr = path.join(dossier(c), 'reglages.json'), rg = json(fr, json(path.join(D, 'reglages.json'), {}));
	rg.voix = {...(rg.voix || {}), id: T[0].id, nom: T[0].nom, moteur: 'qwen'}; ecrireJson(fr, rg);
	modifier(c, (x) => { x.voix_chaine = {id: T[0].id, nom: T[0].nom, description: T[0].description || '', extrait: T[0].extrait, moteur: 'qwen', gratuite: true}; x.voix_choisie = T[0].id; });
}
// ——— 3.04 « Toutes les vidéos dans le programme même non montées prennent encore les anciennes voix qwen au lieu de prendre les
// nouvelles voix » (propriétaire, 8 décembre 2026) : la voix d'une vidéo était rangée une fois pour toutes dans son reglages.json
// quand elle s'écrivait ; changer la voix de la chaîne ou la troupe ne touchait pas les vidéos déjà écrites. Désormais, toute
// vidéo dont la voix n'est pas encore faite suit la voix d'aujourd'hui : la troupe (par style, puis par sujet) quand la chaîne a
// une voix gratuite, sinon la voix de la chaîne. Une voix de la troupe choisie à la main pour une vidéo reste la sienne. ———
/** la voix de la troupe qui lit ce style (puis ce sujet), sinon la voix de la chaîne si elle est dans la troupe, sinon la première */
function voixTroupePour(e, v) {
	const T = e.troupe || [];
	return T.find((x) => (x.styles || []).includes(v.style)) || T.find((x) => v.categorie && (x.categories || []).includes(v.categorie))
		|| T.find((x) => x.id === e.voix_chaine?.id) || T[0] || null;
}
const VOIX_GRATUITE_ID = /^[qs]-[a-z0-9-]{2,80}$/;
/** la voix qu'une vidéo pas encore lue doit avoir : une fiche de la troupe, ou null (la voix de la chaîne, sans voix à elle) */
function voixAttendue(e, v, gratuite) {
	const T = e.troupe || [];
	if (!gratuite || !T.length) return null;
	return T.find((x) => x.id === v.voix_video) || voixTroupePour(e, v);
}
function realignerVoix(c) {
	let e; try { e = lire(c); } catch { return []; }
	const gratuite = voixGratuite(c), voixChaine = reglagesDe(c).voix?.id;
	const occupees = new Set((e.demandes || []).filter((d) => d.statut === 'en_cours' && d.video).map((d) => d.video));
	const changer = [], possibles = new Set(voixPossibles(c, e).map((x) => x.id));
	for (const v of Object.values(e.videos || {})) {
		if (!idSur(v.id) || !(v.texte || []).length || v.voix || v.video || v.publiee || P.clapSansVoix(v) || occupees.has(v.id) || voixSurDisque(c, v.id)) continue;   // pas encore écrite (Clap l'écrit) : rien
		const fr = path.join(dossier(c), 'videos', v.id, 'reglages.json'), rg = json(fr, null), ici = rg?.voix?.id;
		if (rg?.langue && rg.langue !== (reglagesDe(c).langue || 'fr')) continue;   // 3.33 : une vidéo traduite garde la voix de sa langue (la troupe parle celle de la chaîne)
		// choisie à la main pour cette vidéo (salle de montage), et toujours parmi les voix de la chaîne : elle reste
		if (v.voix_a_la_main && v.voix_a_la_main === v.voix_video && possibles.has(v.voix_video)) continue;
		const voulue = voixAttendue(e, v, gratuite);
		if (voulue) { if (ici === voulue.id && v.voix_video === voulue.id) continue; }
		else {
			// la voix de la chaîne : seule une voix gratuite rangée pour cette vidéo (troupe, ancienne voix) est retirée ; une autre
			// voix à elle (une traduction lue par une autre voix) reste
			const aRetirer = ici && VOIX_GRATUITE_ID.test(ici) && ici !== voixChaine;
			if (!aRetirer && !v.voix_video) continue;
		}
		changer.push({id: v.id, fr, rg, voix: voulue});
	}
	if (!changer.length) return [];
	for (const x of changer) {
		try {
			const rg = {...(x.rg || {})};
			if (x.voix) rg.voix = {id: x.voix.id, nom: x.voix.nom, moteur: 'qwen'};
			else if (rg.voix && VOIX_GRATUITE_ID.test(rg.voix.id || '') && rg.voix.id !== voixChaine) delete rg.voix;
			if (Object.keys(rg).length) { fs.mkdirSync(path.dirname(x.fr), {recursive: true}); ecrireJson(x.fr, rg); }
			else if (x.rg) fs.rmSync(x.fr, {force: true});
		} catch {}
	}
	modifier(c, (e2) => { for (const x of changer) { const v = e2.videos?.[x.id]; if (!v || v.voix) continue;
		if (x.voix) v.voix_video = x.voix.id; else delete v.voix_video;
		delete v.voix_a_la_main; delete v.prix_voix_erreur;
		if (gratuite) { if (v.prix_voix != null) v.prix_voix = 0; } else delete v.prix_voix; } });   // payante : le prix se recalcule juste après
	journal('vidéos passées à la voix d’aujourd’hui', c, changer.map((x) => `${x.id} → ${x.voix?.id || voixChaine || 'voix de la chaîne'}`).join(', '));
	if (!gratuite) for (const x of changer) prixVoixVideo(c, x.id);
	return changer.map((x) => x.id);
}
/** le prix de la voix d'une vidéo, recalculé sans rien payer (outils/voix.py sans --oui) */
const prixEnCours = new Map();   // `${compte}/${video}` -> {encore} : un seul calcul à la fois par vidéo (encore : la voix a changé pendant le calcul)
const PRIX_PAS_CALCULE = 'Je n’ai pas réussi à calculer le prix de cette voix.';
/** 3.29 : le calcul qui échoue s'écrit dans la vidéo (prix_voix_erreur) : sa salle le dit et offre « Recalculer le prix ». Avant,
 *  l'échec n'allait que dans le journal, et la salle disait « Tu n'as rien à faire » pour toujours. Rend vrai si le prix est là. */
function prixVoixVideo(c, id, secours = false) {
	const k = `${c}/${id}`, deja = prixEnCours.get(k); if (deja) { deja.encore = true; return Promise.resolve(null); }
	const dv = path.join(dossier(c), 'videos', id), moi = {encore: false}; prixEnCours.set(k, moi);
	return Promise.resolve().then(() => lancerVoix([dv], null, 2 * 60000)).then((r) => {
		const p = String(r.out).match(/Prix(?: estimé)?\s*:\s*(?:environ\s*)?(\d+(?:[.,]\d+)?)\s*€/), n = String(r.out).match(/(\d+) caractères/);
		if (!p) journal('prix de la voix pas recalculé', c, id, String(r.out).slice(-200));
		modifier(c, (e) => { const v = e.videos?.[id]; if (!v || v.voix) return;
			if (!p) { v.prix_voix_erreur = PRIX_PAS_CALCULE; return; }
			v.prix_voix = Number(p[1].replace(',', '.')); if (n) v.caracteres = Number(n[1]); delete v.prix_voix_erreur;
			// un prix que Clap a dû calculer lui-même (Claude ne l'avait pas écrit) : Pilote ne paie pas cette voix tout seul
			if (secours) v.prix_secours = true; });
		return !!p;
	}).catch((e) => { journal('prix de la voix pas recalculé', c, id, String(e).slice(0, 200));
		try { modifier(c, (x) => { const v = x.videos?.[id]; if (v && !v.voix) v.prix_voix_erreur = PRIX_PAS_CALCULE; }); } catch {}
		return false; }).then((ok) => { prixEnCours.delete(k); return moi.encore ? prixVoixVideo(c, id, secours) : ok; });
}
/** 3.29 : une vidéo écrite, à voix, sans prix, sans erreur notée et sans travail en route : Clap calcule son prix tout seul (une
 *  fois : un échec s'écrit dans la vidéo, et c'est alors son bouton « Recalculer le prix » qui relance) */
function prixManquants() {
	for (const cpt of liste().comptes) { const e = lire(cpt.id);
		// le prix est là (Claude l'a écrit depuis) : l'ancienne erreur de calcul n'a plus lieu d'être
		if (Object.values(e.videos || {}).some((v) => v && v.prix_voix != null && v.prix_voix_erreur)) modifier(cpt.id, (x) => { for (const v of Object.values(x.videos || {})) if (v && v.prix_voix != null) delete v.prix_voix_erreur; });
		if (ecritureEnRoute(cpt.id)) continue;
		for (const v of Object.values(e.videos || {})) {
			if (!v || !idSur(v.id) || !(v.texte || []).length || v.voix || v.video || v.publiee || v.arretee || P.clapSansVoix(v) || v.prix_voix != null || v.prix_voix_erreur) continue;
			if (P.clapDemandesVideo(e, v.id).length || voixSurDisque(cpt.id, v.id)) continue;
			if (!texteADire(cpt.id, v.id)) continue;   // pas fini d'écrire : rien à calculer, rien à dire
			prixVoixVideo(cpt.id, v.id, true);
		}
	}
}
/** 3.29 (troisième relecture) : Clap calculait le prix d'une vidéo qu'il écrivait encore (les parties 2 à N d'une série, une vidéo
 *  traduite, une vidéo née d'un message ne sont rattachées à aucune demande) : la carte passait à « Je paie la voix », et Pilote
 *  pouvait payer la voix d'un texte pas fini. Le prix veut dire « l'écriture est finie » : tant qu'une demande qui écrit des vidéos
 *  a commencé sur la chaîne (ou traduit vers elle), Clap ne calcule rien ; et jamais sans le texte à dire sur le disque. */
const ECRIT_DES_VIDEOS = new Set(['nouvelle_video', 'traduire', 'message']);
function ecritureEnRoute(c) {
	return liste().comptes.some((cpt) => (lire(cpt.id).demandes || []).some((d) => ECRIT_DES_VIDEOS.has(d.type) && P.clapPendante(d)
		&& (d.statut === 'en_cours' || d.lancements > 0) && (cpt.id === c || (d.type === 'traduire' && d.vers_compte === c))));
}
function texteADire(c, id) { const dv = path.join(dossier(c), 'videos', id); return fs.existsSync(path.join(dv, 'texte_joue.txt')) || fs.existsSync(path.join(dv, 'dialogue.json')); }
const ECRITURE_PAS_FINIE = 'Cette vidéo n’a pas fini d’être écrite : son prix ne peut pas encore se calculer. Écris-le à Clap dans « Dire quelque chose à Clap », sur cette vidéo : il la terminera.';
const ECRITURE_EN_COURS = 'Clap écrit encore sur cette chaîne : le prix se calcule dès qu’il a fini.';
// ——— la musique composée : outils/musique.py écrit une musique neuve pour chaque vidéo (rendu.py la compose tout seul quand
// config.json dit "fichier": "composee") ; « Une autre musique » en compose une autre et remonte la vidéo, sans Claude ———
const MUSIQUE = path.join(RACINE, 'outils', 'musique.py');
const STYLES_SON_MELE = new Set(['echappe', 'course', 'descente', 'illusion', 'decoupe', 'pixels']);   // leur musique est mêlée au son calculé : elle ne se change pas
const maVoixEnCours = new Map(); const maVoixArretee = new Set();   // compte -> processus de « Ma propre voix » (2.94 : « en_cours » sans processus = coupé)
const musiquesEnCours = new Map();   // `${compte}/${video}` -> {depuis, ambiance}
// 3.33 : les ambiances des musiques composées, les mêmes que outils/musique.py --liste (un test le vérifie). Avant, la première page affichée
// attendait Python et numpy (20 secondes au plus), Clap ne répondant à rien pendant ce temps.
const AMBIANCES = [
	['mystere', 'Mystère', 'Énigmes, histoires étranges, enquêtes'],
	['peur', 'Peur', 'Histoires qui font peur, légendes sombres'],
	['suspense', 'Suspense', 'Comptes à rebours, catastrophes évitées, « et si… »'],
	['epique', 'Épique', 'Batailles, exploits, records, rois et empires'],
	['aventure', 'Aventure', 'Voyages, explorations, découvertes lointaines'],
	['histoire', 'Histoire', 'Le passé, les rois, l’Antiquité, les vieilles légendes'],
	['joyeuse', 'Joyeuse', 'Anecdotes drôles, « pourquoi… » du quotidien'],
	['comique', 'Comique', 'Gags, absurde, personnages ridicules'],
	['energique', 'Énergique', 'Sport, défis, records, choses qui vont vite'],
	['jeu', 'Jeu', 'Quiz, devinettes, défis, jeux rétro'],
	['science', 'Science', 'Découvertes, espace, futur, technologie'],
	['reveuse', 'Rêveuse', 'Merveilleux, nature, magie, belles images'],
	['douce', 'Douce', 'Moments tendres, belles histoires, fins émouvantes'],
	['nostalgie', 'Nostalgie', 'Souvenirs, enfance, années passées'],
	['triste', 'Grave', 'Sujets graves, drames, hommages'],
	['detente', 'Détente', 'Astuces, conseils, petits plaisirs du quotidien'],
].map(([id, nom, pour]) => ({id, nom, pour}));
const ambiances = () => AMBIANCES;
/** la musique d'une vidéo pour la page : à écouter, son ambiance, et si on peut en demander une autre */
function musiqueDe(c, v) {
	if (!idSur(v.id)) return null;
	const dv = path.join(dossier(c), 'videos', v.id), cle = `${c}/${v.id}`;
	const x = {possible: !!(v.video?.fichier && !v.publiee && !v.diffusion && !STYLES_SON_MELE.has(v.style)) && fs.existsSync(path.join(dv, 'config.json'))};
	try { const st = fs.statSync(path.join(dv, 'musique.mp3')); x.fichier = `videos/${v.id}/musique.mp3`; x.v = Math.round(st.mtimeMs); } catch {}
	const m = json(path.join(dv, 'musique.json'), null);
	if (m?.ambiance) { x.ambiance = m.ambiance; x.nom = (ambiances().find((a) => a.id === m.ambiance) || {}).nom || m.ambiance; }
	const t = musiquesEnCours.get(cle); if (t) { x.travail = avancementTemps(t.depuis, dureePrevue('autre_musique')); x.quoi = t.quoi || 'musique'; }
	// le son réglé par le client (« Musique » et « Bruitages », 1 = normal) : celui de la vidéo, sinon celui de la chaîne
	const nv = {musique: 1, bruitages: 1, ...(json(path.join(dossier(c), 'reglages.json'), {})?.niveaux || {}), ...(json(path.join(dv, 'config.json'), {})?.niveaux || {})};
	x.niveaux = {musique: Number(nv.musique), bruitages: Number(nv.bruitages)};
	// 3.29 : l'effet sur la voix (radio léger, moyen ou marqué : outils/effet_voix.py), celui de la vidéo, sinon celui de la chaîne
	const ev = json(path.join(dv, 'config.json'), {})?.effet_voix ?? json(path.join(dossier(c), 'reglages.json'), {})?.effet_voix;
	x.effet_voix = EFFETS_VOIX.includes(ev) ? ev : 'aucun';
	x.son_possible = !!(v.video?.fichier && !v.publiee && !v.diffusion && !STYLES_SON_MELE.has(v.style)) && fs.existsSync(path.join(dv, 'config.json'));
	if (v.musique_erreur) x.erreur = v.musique_erreur;
	return x.possible || x.fichier || x.son_possible ? x : null;
}
/** 3.21 (audit, salle de montage) : « Le début » : ce que le juge aveugle a retenu du vrai début, la correction qu'il donne,
 *  et les montages gardés (outils/juge_debut.py, versions/), chacun restaurable. Lecture seule, sans Claude. */
function debutDe(c, v, e) {
	const dv = path.join(dossier(c), 'videos', v.id), j = json(path.join(dv, 'debut-jugement.json'), null);
	if (!j || typeof j !== 'object') return null;
	let ancien = false; try { ancien = fs.statSync(path.join(dv, 'video.mp4')).mtimeMs > fs.statSync(path.join(dv, 'debut-jugement.json')).mtimeMs + 5000; } catch {}
	const H = json(path.join(dv, 'versions', 'historique.json'), []);
	const versions = (Array.isArray(H) ? H : []).filter((h) => h && h.range !== false && fs.existsSync(path.join(dv, 'versions', String(h.n), 'video.mp4')))
		.map((h) => ({n: h.n, note: h.note, valide: !!h.valide, date: h.date, contradiction: !!h.jugement?.contradiction, actuelle: false, emp: h.empreinte}));
	// le montage à l'écran : celui qui vient d'être restauré, sinon le dernier rangé avec la même vidéo
	const ici = ancien ? null : j.restaure ? versions.find((x) => x.n === j.restaure) : [...versions].reverse().find((x) => x.emp && x.emp === j.empreinte);
	if (ici) ici.actuelle = true; for (const x of versions) delete x.emp;
	const sp = j.spectateurs || {};
	return {note: j.note ?? null, valide: !!j.valide, ancien, vu_muet: sp.muet?.vu || null, vu_son: sp.son?.vu || null, correction: j.mieux || j.defaut || null, versions, partie: !!(v.publiee || v.diffusion), occupee: videoOccupee(c, v.id, e)};
}
async function restaurerDebut(c, id, n) {
	const v = lire(c).videos?.[id];
	if (!v || !idSur(id) || !/^\d{1,4}$/.test(String(n))) return {erreur: 'Montage introuvable.'};
	if (v.publiee || v.diffusion) return {erreur: 'Cette vidéo est déjà partie : son montage ne change plus.'};
	if (videoOccupee(c, id)) return {erreur: 'Clap travaille sur cette vidéo en ce moment : attends qu’il ait fini.'};
	const cle = `${c}/${id}`; musiquesEnCours.set(cle, {depuis: new Date().toISOString(), quoi: 'debut'});   // la vidéo est occupée tant que ses fichiers se remettent
	try { await attendreOutil(PY, [path.join(RACINE, 'outils', 'juge_debut.py'), '--compte', c, '--video', id, '--restaurer', '--n', String(n)], {timeout: 60000}); }
	catch (x) { return {erreur: String(x.stderr || x.stdout || '').trim().split('\n').pop() || 'Je n’ai pas pu remettre ce montage.'}; }
	finally { musiquesEnCours.delete(cle); }
	journal('début restauré', c, id, n);
	return {ok: true, message: `Le montage ${n} est revenu. Le contrôleur va le relire avant qu’il parte.`};
}
/** 3.29 : un travail que le serveur lance lui-même sur une vidéo (autre musique, son réglé, phrase rejouée) : 6 heures au plus,
 *  attente de son tour comprise. Avant, s'il se figeait, « Je remonte déjà cette vidéo » restait jusqu'au redémarrage de Clap. */
function gardeLong(p, quoi, heures = 6) {
	const t = setTimeout(() => { journal(quoi + ' : trop long, arrêté'); tuer(p); }, heures * 3600e3);
	p.on('close', () => clearTimeout(t)); p.on('error', () => clearTimeout(t)); return p;
}
function autreMusique(c, id, ambiance) {
	const v = lire(c).videos?.[id];
	if (!v || !idSur(id)) return {erreur: 'Vidéo introuvable.'};
	if (ambiance && !ambiances().some((a) => a.id === ambiance)) return {erreur: 'Ambiance inconnue.'};
	if (!musiqueDe(c, v)?.possible) return {erreur: v.publiee || v.diffusion ? 'Cette vidéo est déjà partie : sa musique ne change plus.' : 'La musique de cette vidéo ne se change pas.'};
	const cle = `${c}/${id}`; if (musiquesEnCours.has(cle)) return {erreur: 'Je compose déjà une autre musique pour cette vidéo.'};
	if (majEnCours()) return {erreur: MAJ_OCCUPE};
	if (videoOccupee(c, id)) return {erreur: 'Clap travaille sur cette vidéo en ce moment : attends qu’il ait fini, puis change sa musique.'};
	const dv = path.join(dossier(c), 'videos', id), debut = Date.now();
	const fc = path.join(dv, 'config.json'); let avant = null; try { avant = fs.readFileSync(fc); } catch {}
	musiquesEnCours.set(cle, {depuis: new Date().toISOString(), ambiance});
	modifier(c, (e) => { if (e.videos?.[id]) delete e.videos[id].musique_erreur; });
	const fini = (erreur) => {
		musiquesEnCours.delete(cle);
		if (erreur && avant) { try { fs.writeFileSync(fc, avant); } catch {} }   // la vidéo est restée comme avant : ses réglages aussi
		if (erreur) { journal('autre musique : échec', c, id, erreur); modifier(c, (e) => { if (e.videos?.[id]) e.videos[id].musique_erreur = 'Je n’ai pas pu changer la musique. Ta vidéo est restée comme avant.'; }); }
		else { noterDuree('autre_musique', (Date.now() - debut) / 1000); journal('autre musique', c, id); }
	};
	const sortie = []; const p = gardeLong(spawn(PY, [MUSIQUE, dv, '--remplacer', ...(ambiance ? ['--ambiance', ambiance] : [])], {cwd: RACINE, windowsHide: true, env: ENV_CLAUDE}), 'autre musique');
	p.stdout.on('data', (b) => sortie.push(b)); p.stderr.on('data', (b) => sortie.push(b));
	p.on('error', () => fini('python introuvable'));
	p.on('close', (code) => {
		if (code) return fini(Buffer.concat(sortie).toString('utf8').slice(-400));
		// la vidéo est remontée avec sa nouvelle musique ; le contrôleur la relira (elle a changé)
		const r = gardeLong(spawn(PY, [path.join(RACINE, 'outils', 'rendu.py'), dv], {cwd: RACINE, windowsHide: true, env: ENV_CLAUDE}), 'montage relancé par Clap'); const s2 = [];
		r.stdout.on('data', (b) => s2.push(b)); r.stderr.on('data', (b) => s2.push(b));
		r.on('error', () => fini('python introuvable'));
		r.on('close', (k) => {
			const s = Buffer.concat(s2).toString('utf8'); fini(k ? s.slice(-400) : null);
			// (quatrième relecture) comme pour « Le son » : la vidéo est remontée, mais sans l'effet sur la voix
			if (!k && s.includes('Effet sur la voix impossible')) { journal('autre musique : effet sur la voix impossible', c, id); modifier(c, (e) => { if (e.videos?.[id]) e.videos[id].musique_erreur = EFFET_VOIX_IMPOSSIBLE; }); }
		});
	});
	return {ok: true};
}
/** « Le son » (salle de montage) : le client règle la musique et les bruitages de la vidéo (0 = coupé, 1 = normal, 1,5 au plus),
 * et pour toutes ses prochaines vidéos s'il le coche ; Clap remonte la vidéo, sans Claude, gratuit. Le contrôleur la relit ensuite. */
const NIVEAUX_PERMIS = [0, 0.35, 0.6, 1, 1.4];
const EFFETS_VOIX = ['aucun', 'leger', 'moyen', 'marque'];
function reglerSon(c, id, musique, bruitages, tous, effet) {
	const v = lire(c).videos?.[id];
	if (!v || !idSur(id)) return {erreur: 'Vidéo introuvable.'};
	const m = Number(musique), b = Number(bruitages), ev = effet == null ? null : String(effet);
	if (!NIVEAUX_PERMIS.includes(m) || !NIVEAUX_PERMIS.includes(b) || (ev !== null && !EFFETS_VOIX.includes(ev))) return {erreur: 'Réglage inconnu.'};
	if (tous) { const f = path.join(dossier(c), 'reglages.json'); const r = json(f, {}) || {}; r.niveaux = {musique: m, bruitages: b}; if (ev !== null) r.effet_voix = ev; fs.writeFileSync(f, JSON.stringify(r, null, 1)); }
	if (!musiqueDe(c, v)?.son_possible) return tous ? {ok: true, message: 'C’est noté pour tes prochaines vidéos.'} : {erreur: v.publiee || v.diffusion ? 'Cette vidéo est déjà partie : son son ne change plus.' : 'Le son de cette vidéo ne se règle pas.'};
	const cle = `${c}/${id}`; if (musiquesEnCours.has(cle)) return {erreur: 'Je remonte déjà cette vidéo.'};
	if (majEnCours()) return {erreur: MAJ_OCCUPE};
	if (videoOccupee(c, id)) return {erreur: 'Clap travaille sur cette vidéo en ce moment : attends qu’il ait fini, puis règle son son.'};
	const dv = path.join(dossier(c), 'videos', id), fc = path.join(dv, 'config.json'), cfg = json(fc, null);
	if (!cfg) return {erreur: 'Le son de cette vidéo ne se règle pas.'};
	const avant = fs.readFileSync(fc);
	cfg.niveaux = {musique: m, bruitages: b}; if (ev !== null) cfg.effet_voix = ev; fs.writeFileSync(fc, JSON.stringify(cfg, null, 1));
	const debut = Date.now(); musiquesEnCours.set(cle, {depuis: new Date().toISOString(), quoi: 'son'});
	modifier(c, (e) => { if (e.videos?.[id]) delete e.videos[id].musique_erreur; });
	const r = gardeLong(spawn(PY, [path.join(RACINE, 'outils', 'rendu.py'), dv], {cwd: RACINE, windowsHide: true, env: ENV_CLAUDE}), 'montage relancé par Clap'); const s2 = [];
	const fini = (erreur) => {
		musiquesEnCours.delete(cle);
		if (erreur) { try { fs.writeFileSync(fc, avant); } catch {} }   // la vidéo est restée comme avant : son réglage aussi
		if (erreur) { journal('son réglé : échec', c, id, erreur); modifier(c, (e) => { if (e.videos?.[id]) e.videos[id].musique_erreur = 'Je n’ai pas pu remonter la vidéo avec ce son. Elle est restée comme avant.'; }); }
		else { noterDuree('autre_musique', (Date.now() - debut) / 1000); journal('son réglé', c, id, `musique ${m}, bruitages ${b}${ev !== null ? `, effet ${ev}` : ''}`); }
	};
	r.stdout.on('data', (x) => s2.push(x)); r.stderr.on('data', (x) => s2.push(x));
	r.on('error', () => fini('python introuvable'));
	r.on('close', (k) => {
		const s = Buffer.concat(s2).toString('utf8'); fini(k ? s.slice(-400) : null);
		// 3.29 (troisième relecture) : la vidéo est remontée, mais l'effet choisi pour la voix n'a pas pu être posé (le plus souvent,
		// la mémoire manque) : avant, le client entendait une voix sans son effet, et rien ne le lui disait
		if (!k && s.includes('Effet sur la voix impossible')) { journal('son réglé : effet sur la voix impossible', c, id); modifier(c, (e) => { if (e.videos?.[id]) e.videos[id].musique_erreur = EFFET_VOIX_IMPOSSIBLE; }); }
	});
	return {ok: true};
}
const FICHIER_VIDEO_PERDU = 'Je ne retrouve plus le fichier de cette vidéo : je ne peux pas la valider telle quelle. Clique « Reprendre le montage » : je la remonte, sans rien repayer.';
const PAS_ENCORE_DE_VOIX = 'Cette vidéo n’a pas encore sa voix : le montage se lance tout seul dès qu’elle est faite.';
const EFFET_VOIX_IMPOSSIBLE = 'La vidéo est remontée, mais l’effet sur la voix n’a pas pu être posé : la mémoire de ton ordinateur manque sans doute. Ferme les autres programmes, puis règle le son de nouveau.';
/** 3.21 « Rejouer la première phrase » (audit, salle de montage) : la voix gratuite relit seulement la première phrase et la
 *  recolle dans le silence qui la suit, à la même force et à la même durée (outils/rejouer_phrase.py) ; la vidéo est remontée,
 *  sans Claude, gratuit. Jamais avec une voix ElevenLabs (ce serait payant). « Remettre la voix d'avant » la fait revenir. */
function phraseDe(c, v, e) {
	if (!idSur(v.id) || !v.video?.fichier) return null;
	const dv = path.join(dossier(c), 'videos', v.id), info = json(path.join(dv, 'voix_libre.json'), null);
	if (!info || info.moteur !== 'qwen' || info.lecteur === 'secours' || fs.existsSync(path.join(dv, 'dialogue.json'))
		|| !fs.existsSync(path.join(dv, 'voix.mp3')) || !fs.existsSync(path.join(dv, 'texte_joue.txt'))) return null;
	const x = {partie: !!(v.publiee || v.diffusion), occupee: videoOccupee(c, v.id, e), avant: fs.existsSync(path.join(dv, 'voix-avant-rejeu.mp3'))};
	const r = json(path.join(dv, 'rejeu.json'), null); if (r && !r.restauree) x.dernier = {date: r.date, refusee: r.refusee || null};
	const t = musiquesEnCours.get(`${c}/${v.id}`); if (t?.quoi === 'phrase') x.travail = avancementTemps(t.depuis, dureePrevue('rejouer_phrase'));
	if (v.phrase_erreur) x.erreur = v.phrase_erreur;
	return x;
}
function rejouerPhrase(c, id, restaurer) {
	const v = lire(c).videos?.[id];
	if (!v || !idSur(id)) return {erreur: 'Vidéo introuvable.'};
	const ph = phraseDe(c, v);
	if (!ph) return {erreur: 'Seule une voix gratuite se rejoue (avec une voix ElevenLabs, ce serait payant).'};
	if (ph.partie) return {erreur: 'Cette vidéo est déjà partie : sa voix ne change plus.'};
	if (restaurer && !ph.avant) return {erreur: 'Il n’y a pas de voix d’avant à remettre.'};
	const cle = `${c}/${id}`; if (musiquesEnCours.has(cle)) return {erreur: 'Je remonte déjà cette vidéo.'};
	if (majEnCours()) return {erreur: MAJ_OCCUPE};
	if (videoOccupee(c, id)) return {erreur: 'Clap travaille sur cette vidéo en ce moment : attends qu’il ait fini.'};
	const dv = path.join(dossier(c), 'videos', id), debut = Date.now();
	musiquesEnCours.set(cle, {depuis: new Date().toISOString(), quoi: 'phrase'});
	modifier(c, (e) => { if (e.videos?.[id]) delete e.videos[id].phrase_erreur; });
	const fini = (erreur) => {
		musiquesEnCours.delete(cle);
		if (erreur) { journal('phrase rejouée : refus', c, id, erreur); modifier(c, (e) => { if (e.videos?.[id]) e.videos[id].phrase_erreur = erreur; }); }
		else { if (!restaurer) noterDuree('rejouer_phrase', (Date.now() - debut) / 1000); journal(restaurer ? 'voix d’avant remise' : 'phrase rejouée', c, id); }
	};
	const s1 = []; const p = gardeLong(spawn(PY, [path.join(RACINE, 'outils', 'rejouer_phrase.py'), dv, ...(restaurer ? ['--restaurer'] : [])], {cwd: RACINE, windowsHide: true, env: ENV_CLAUDE}), 'phrase rejouée');
	p.stdout.on('data', (b) => s1.push(b)); p.stderr.on('data', (b) => s1.push(b));
	p.on('error', () => fini('Je n’ai pas pu rejouer la phrase. Ta vidéo est restée comme avant.'));
	p.on('close', (code) => {
		// 2 à 6 : l'outil a refusé sans rien changer (ou a remis la voix d'avant) ; sa dernière ligne le dit simplement
		const dit = Buffer.concat(s1).toString('utf8').trim().split('\n').pop() || '';
		if (code) return fini(code >= 2 && code <= 6 && dit ? dit : 'Je n’ai pas pu rejouer la phrase. Ta vidéo est restée comme avant.');
		const r = gardeLong(spawn(PY, [path.join(RACINE, 'outils', 'rendu.py'), dv], {cwd: RACINE, windowsHide: true, env: ENV_CLAUDE}), 'montage relancé par Clap'); const s2 = [];
		r.stdout.on('data', (b) => s2.push(b)); r.stderr.on('data', (b) => s2.push(b));
		r.on('error', () => fini('Je n’ai pas pu remonter la vidéo.'));
		r.on('close', (k) => fini(k ? 'La voix est prête, mais je n’ai pas pu remonter la vidéo : « Vérifier et réparer le moteur vidéo » (Coulisses › Aide), puis réessaie.' : null));
	});
	return {ok: true};
}
// ——— la voix gratuite (Qwen3-TTS, licence Apache 2.0 ; VoxCPM2 de 2.81 à 2.89, trop lent sur les ordinateurs sans grosse
// carte graphique) : fabriquée sur cet ordinateur par outils/voix_libre.py, sans clé ni abonnement, en 10 langues, plus la voix
// de secours (Chatterbox) pour 13 autres, installée seulement si une chaîne en a besoin. Elle s'installe d'un clic (gratuit, une
// seule fois) ; une chaîne qui a la voix gratuite ne paie plus sa voix. Dans les fichiers, une voix gratuite porte « moteur: 'qwen' ». ———
const FICHIER_VOIX_LIBRE = path.join(D, 'voix-libre.json');
const VOIX_LIBRE = path.join(RACINE, 'outils', 'voix_libre.py');
const MOTEUR_VOIX_LIBRE = 'qwen3';   // une installation VoxCPM2 (2.81 à 2.89) se refait toute seule en Qwen au démarrage
let materielVoix = null, installVoix = null, installSecours = null, installCosy = null, relierModal = null, arretVoixVu = null;
/** les langues que Qwen ne parle pas : la voix gratuite de secours (Chatterbox, outils/voix_secours.py) */
const LANGUES_SECOURS = ['ar', 'da', 'el', 'fi', 'he', 'hi', 'ms', 'nl', 'no', 'pl', 'sv', 'sw', 'tr'];
function installerSecours() {
	if (majEnCours() || installSecours) return;
	journal('voix gratuite des autres langues : installation');
	installSecours = spawn(PY, [VOIX_LIBRE, '--installer-secours'], {cwd: RACINE, windowsHide: true, env: ENV_CLAUDE, stdio: 'ignore'});
	installSecours.on('error', () => { installSecours = null; }); installSecours.on('close', (code) => { journal('voix des autres langues : finie', code); installSecours = null; });
}
/** 2.95 : la voix qui joue le texte (CosyVoice 3, outils/voix_cosy.py), installée toute seule à part une fois la voix gratuite
 *  prête, sur un ordinateur d'au moins 8 Go de mémoire vive : elle lit les vidéos avec les mêmes voix et joue les tons. Tant
 *  qu'elle n'est pas là (ou si elle échoue), Qwen lit comme avant : rien n'attend jamais après elle. */
let cosyEssaye = false;
function installerCosy(forcer = false) {
	if (majEnCours() || installCosy || installVoix || !voixLibrePrete() || !materielVoix?.cosy_possible) return;
	const x = json(FICHIER_VOIX_LIBRE, {}).cosy || {};
	// 3.09 : une installation d'avant (sans `poids`) reçoit le nouveau cerveau, une fois par démarrage, sans s'arrêter de lire
	const aJour = x.etat === 'prete' && (x.poids === 'rl' || (x.mise_a_jour?.etat === 'en_cours' && x.mise_a_jour.pid && vivant(x.mise_a_jour.pid)) || cosyEssaye);
	if (aJour || x.etat === 'impossible' || (x.etat === 'installation' && x.pid && vivant(x.pid))) return;
	if (x.etat === 'erreur' && !forcer && cosyEssaye) return;   // une installation ratée ne se relance seule qu'une fois par démarrage
	if (x.etat === 'erreur' && !forcer && x.trop_lente) return;   // 3.10 : trop lente sur cet ordinateur : seulement à la demande du client
	cosyEssaye = true;
	journal('voix qui joue le texte : installation');
	installCosy = spawn(PY, [VOIX_LIBRE, '--installer-cosy'], {cwd: RACINE, windowsHide: true, env: ENV_CLAUDE, stdio: 'ignore'});
	installCosy.on('error', () => { installCosy = null; }); installCosy.on('close', (code) => { journal('voix qui joue le texte : finie', code); installCosy = null; });
}
/** 3.09 : relier le compte Modal du client (une carte graphique chez Modal lit les vidéos, bien plus vite qu'un ordinateur sans
 *  carte graphique). Les codes ne quittent jamais cet ordinateur, sauf vers Modal ; ils ne sont jamais renvoyés à la page. */
const FICHIER_MODAL = path.join(D, 'modal.json');
const CODE_MODAL = {id: /^ak-[A-Za-z0-9]{8,80}$/, secret: /^as-[A-Za-z0-9]{8,80}$/};
/** les deux codes, où qu'ils soient dans ce qui a été collé (la ligne « modal token set --token-id ak-… --token-secret as-… »,
 *  ou les deux codes seuls) */
function codesModalDe(texte) {
	const t = String(texte || '').slice(0, 2000), i = t.match(/\bak-[A-Za-z0-9]{8,80}\b/), s = t.match(/\bas-[A-Za-z0-9]{8,80}\b/);
	return {id: i && CODE_MODAL.id.test(i[0]) ? i[0] : null, secret: s && CODE_MODAL.secret.test(s[0]) ? s[0] : null};
}
const modalRelie = () => json(FICHIER_VOIX_LIBRE, {}).modal?.etat === 'reliee' && fs.existsSync(FICHIER_MODAL);
// 3.09 : le crédit Modal du mois (« le reste des quotas de modal sur clap »), lu chez Modal sans rien payer : après chaque voix lue
// chez Modal (voix_libre.py), et ici au plus toutes les 30 minutes quand la page est ouverte, ou d'un clic sur « Actualiser »
let creditModal = null, creditModalLu = 0;
function lireCreditModal(force = false) {
	if (creditModal || relierModal || (!force && Date.now() - creditModalLu < 30 * 60e3)) return;
	creditModalLu = Date.now();
	creditModal = spawn(PY, [VOIX_LIBRE, '--credit-modal'], {cwd: RACINE, windowsHide: true, env: ENV_CLAUDE, stdio: 'ignore'});
	creditModal.on('error', () => { creditModal = null; }); creditModal.on('close', () => { creditModal = null; });
}
function lancerRelierModal() {
	journal('Modal : liaison');
	relierModal = spawn(PY, [VOIX_LIBRE, '--relier-modal'], {cwd: RACINE, windowsHide: true, env: ENV_CLAUDE, stdio: 'ignore'});
	relierModal.on('error', () => { relierModal = null; }); relierModal.on('close', (code) => { journal('Modal : liaison finie', code); relierModal = null; });
}
/** la voix gratuite qui lit cette chaîne est prête : Qwen, ou la voix de secours pour les langues que Qwen ne parle pas */
const voixDeLaChainePrete = (c) => LANGUES_SECOURS.includes(reglagesDe(c).langue) ? !!etatVoixLibre().secours.prete : voixLibrePrete();
/** ce que cet ordinateur peut faire pour la voix gratuite (carte, mémoire, taille, estimation), lu une fois au démarrage */
function lireMaterielVoix() {
	return new Promise((ok) => { let out = '';
		const p = spawn(PY, [VOIX_LIBRE, '--etat'], {cwd: RACINE, windowsHide: true, env: ENV_CLAUDE});
		p.stdout.on('data', (b) => (out += b)); p.on('error', () => ok(null));
		p.on('close', () => { try { const r = JSON.parse(out); materielVoix = {appareil: r.appareil, carte: r.carte, ram_go: r.ram_go, taille_go: r.taille_go, estimation: r.estimation, impossible: r.impossible, cosy_possible: !!r.cosy_possible,
			// 3.29 : pourquoi la voix ne peut pas s'installer (un code, pour le rapport), le conseil d'un ordinateur juste en mémoire, et
			// la carte graphique refusée à l'installation qui mérite un nouvel essai (pilote mis à jour)
			raison_impossible: r.raison_impossible || null, avertissement: r.avertissement || null, carte_a_reessayer: !!r.carte_a_reessayer}; } catch {} ok(materielVoix); }); });
}
const vivant = (pid) => { try { process.kill(Number(pid), 0); return true; } catch (e) { return e.code === 'EPERM'; } };
/** 2.90 : pendant que la voix gratuite change de version (installation lancée au démarrage), une voix gratuite à fabriquer
 *  attend son tour au lieu d'échouer, puis repart toute seule ; de même pour créer des voix. Les langues de la voix de secours
 *  n'en dépendent pas. Une installation ratée ne retient rien (la demande dit alors pourquoi). */
function voixEnChangement() {
	const f = json(FICHIER_VOIX_LIBRE, {});
	// 3.29 : sans installation lancée par ce Clap, un état resté sur « installation » depuis plus de 6 heures n'est plus cru (après
	// un redémarrage de l'ordinateur, le numéro de l'ancien programme peut être celui d'un autre : les voix attendaient sans fin)
	let age = 0; try { age = Date.now() - fs.statSync(FICHIER_VOIX_LIBRE).mtimeMs; } catch {}
	return !!installVoix || voixLibreAncienne(f) || ((f.etat === 'installation' || f.etat === 'essai') && !!f.pid && vivant(f.pid) && age < 6 * 3600e3);
}
function attendVoixGratuite(d) {
	const voix = (d.type === 'payer_voix' && Number(d.prix) === 0 && voixGratuite(d.compte)) || d.type === 'voix_gratuites' || d.type === 'troupe_voix';
	return voix && !LANGUES_SECOURS.includes(reglagesDe(d.compte).langue) && voixEnChangement();
}
/** une voix gratuite d'une autre version encore installée (VoxCPM2 de 2.81 à 2.89) : elle se refait toute seule en Qwen (gratuit) */
const voixLibreAncienne = (f = json(FICHIER_VOIX_LIBRE, {})) => f.etat === 'prete' && f.moteur !== MOTEUR_VOIX_LIBRE;
/** 2.91 : le temps restant d'une installation de voix, sans jamais le deviner. L'ancien calcul (temps écoulé divisé par le
 *  pourcentage de toute l'installation) annonçait « moins d'une minute » à 92 % alors que l'essai de la voix, sur un ordinateur
 *  sans carte graphique, prend plusieurs minutes. Pendant le téléchargement : d'après sa vitesse réelle, plus le temps de l'essai
 *  sur cet appareil. Pendant l'essai : pas de compte à rebours (la page dit depuis combien de temps il tourne). Sinon : rien. */
const ESSAI_VOIX_S = {carte: 90, processeur: 300};
function restantInstallation(x, appareil) {
	const T = x?.telechargement, pc = Number(x?.pourcent) || 0;
	if (!T?.debut || x.essai_debut || x.etat === 'essai' || pc >= (T.a || 90)) return null;
	const t = Date.now() / 1000 - T.debut, fait = pc - (Number(T.pc0) || 0);
	if (t < 20 || fait < 2) return null;
	return Math.max(60, Math.round(((T.a || 90) - pc) * t / fait + (ESSAI_VOIX_S[appareil] || ESSAI_VOIX_S.processeur)));
}
const essaiDepuis = (x, enCours) => enCours && x?.essai_debut ? Math.max(0, Math.round(Date.now() / 1000 - x.essai_debut)) : null;
function etatVoixLibre() {
	const f = json(FICHIER_VOIX_LIBRE, {});
	if ((f.etat === 'installation' || f.etat === 'essai') && !installVoix && f.pid && !vivant(f.pid)) { f.etat = 'erreur'; f.erreur = 'L’installation s’est arrêtée avant la fin : relance-la, elle reprend où elle en était.';
		// 3.29 : l'outil de la voix compte les arrêts de suite et écrit lui-même l'état (au deuxième, un autre conseil) : il est relu
		// une fois, au lieu de redire sans fin la même phrase depuis ici
		if (arretVoixVu !== f.pid) { arretVoixVu = f.pid; lireMaterielVoix(); } }
	// (troisième relecture) le numéro de programme de l'installation a pu être redonné à un autre logiciel après un redémarrage :
	// l'outil de la voix, qui connaît le moment de démarrage du vrai programme, relit l'état une fois et le corrige
	else if ((f.etat === 'installation' || f.etat === 'essai') && !installVoix && f.pid && arretVoixVu !== 'vivant-' + f.pid) { arretVoixVu = 'vivant-' + f.pid; lireMaterielVoix(); }
	const ancienne = voixLibreAncienne(f);
	return {...(materielVoix || {}), etat: ancienne ? 'absente' : f.etat || 'absente', etape: f.etape || null, pourcent: f.pourcent || 0, erreur: f.erreur || null,
		vitesse: vitesseActuelle(f) || null, appareil: f.appareil || materielVoix?.appareil || null,
		prete: f.etat === 'prete' && !ancienne, en_cours: f.etat === 'installation' || f.etat === 'essai', ancienne,
		// 3.29 : l'essai de la fin a dépassé sa limite sur cet ordinateur : jamais relancée toute seule, le bouton reste
		trop_lente: f.etat === 'erreur' && !!f.trop_lente,
		// la carte à réessayer ne se propose que sur une voix prête, et jamais pendant une installation
		carte_a_reessayer: !!materielVoix?.carte_a_reessayer && f.etat === 'prete' && !ancienne && !installVoix,
		// le logiciel qui lit les voix, dit une seule fois au client, dans Coulisses › Aide (2.90)
		modele: f.etat === 'prete' && !ancienne ? f.modeles?.copie || null : null,
		// remplace : la voix d'avant (VoxCPM2) est en train de passer à Qwen (la page le dit)
		remplace: (f.etat === 'installation' || f.etat === 'essai') && !!f.remplace,
		secours: (() => { const x = f.secours || {}, enCours = x.etat === 'installation' && (installSecours || !x.pid || vivant(x.pid));
			const t = x.debut ? (Date.now() - new Date(x.debut).getTime()) / 1000 : 0, pc = Number(x.pourcent) || 0;
			return {etat: x.etat === 'installation' && !enCours ? 'erreur' : x.etat || 'absente', etape: x.etape || null, pourcent: pc, vitesse: x.vitesse || null,
				erreur: x.etat === 'installation' && !enCours ? 'L’installation s’est arrêtée avant la fin : relance-la.' : x.erreur || null,
				prete: x.etat === 'prete', en_cours: enCours, restant_s: enCours ? restantInstallation(x, f.appareil || materielVoix?.appareil) : null, essai_s: essaiDepuis(x, enCours)}; })(),
		cosy: (() => { const x = f.cosy || {}, enCours = x.etat === 'installation' && (!!installCosy || !x.pid || vivant(x.pid));
			return {etat: x.etat === 'installation' && !enCours ? 'erreur' : x.etat || 'absente', etape: x.etape || null, pourcent: Number(x.pourcent) || 0,
				erreur: x.etat === 'installation' && !enCours ? 'L’installation s’est arrêtée avant la fin : relance-la.' : x.erreur || null,
				prete: x.etat === 'prete', en_cours: enCours, possible: !!materielVoix?.cosy_possible, vitesse: vitesseLecture(x) || null,
				restant_s: enCours ? restantInstallation(x, f.appareil || materielVoix?.appareil) : null, essai_s: essaiDepuis(x, enCours)}; })(),
		// en cours dès le clic, même avant que la liaison ait écrit son état (sinon la page semblait ne rien faire)
		modal: (() => { const x = f.modal || {}, lance = !!relierModal && x.etat !== 'en_cours', enCours = !!relierModal || (x.etat === 'en_cours' && !!x.pid && vivant(x.pid));
			return {etat: enCours ? 'en_cours' : x.etat === 'en_cours' ? 'erreur' : x.etat || 'absente', reliee: !enCours && x.etat === 'reliee', en_cours: enCours,
				// pendant la connexion : la page de Modal à ouvrir si le navigateur ne l'a pas ouverte tout seul
				etape: enCours ? (lance ? 'outil' : x.etape || null) : null, lien: enCours && /^https:\/\/[a-z0-9.-]*modal\.com\//.test(x.lien || '') ? x.lien : null, code: enCours ? x.code || null : null,
				erreur: enCours ? null : x.etat === 'en_cours' ? 'La liaison s’est arrêtée avant la fin : relie de nouveau.' : x.erreur || null,
				// la réponse brute de Modal, pour comprendre un refus (jamais les codes : masqués)
				detail: !enCours && x.etat === 'erreur' && x.detail ? anonyme(String(x.detail)).replace(/\ba[ks]-[A-Za-z0-9]+/g, '•••').slice(-500) : null,
				codes: fs.existsSync(FICHIER_MODAL), vitesse: vitesseLecture(x) || null, depuis: lance ? 0 : enCours && x.debut ? Math.max(0, Math.round((Date.now() - new Date(x.debut).getTime()) / 1000)) : null,
				// le crédit du mois, d'après Modal (dollars) ; relu au plus toutes les 30 minutes tant que la page est ouverte
				credit: (() => { if (x.etat === 'reliee' && !enCours) lireCreditModal(); const c = x.credit;
					return c && Number.isFinite(Number(c.utilise)) ? {utilise: Number(c.utilise), reste: Number(c.reste), offert: Number(c.offert) || 30, facture: Number(c.facture) || 0, le: c.le, lecture: !!creditModal} : creditModal ? {lecture: true} : x.credit_erreur ? {illisible: true} : null; })(),
				// la dernière fois que Modal n'a pas répondu pendant une vidéo (relue alors sur l'ordinateur)
				derniere_erreur: x.derniere_erreur_le ? {le: x.derniere_erreur_le} : null}; })(),
		restant_s: f.etat === 'installation' || f.etat === 'essai' ? restantInstallation(f, f.appareil || materielVoix?.appareil) : null,
		essai_s: essaiDepuis(f, f.etat === 'essai')};
}
const voixLibrePrete = () => { const f = json(FICHIER_VOIX_LIBRE, {}); return f.etat === 'prete' && f.moteur === MOTEUR_VOIX_LIBRE; };
const reglagesDe = (c) => json(path.join(dossier(c), 'reglages.json'), json(path.join(D, 'reglages.json'), {}));
/** 3.33 : la fiche de la chaîne et les recettes d'une demande, déjà lues (app/contexte.mjs) ; en panne, Claude les cherche lui-même */
function contexteDemande(d, style) {
	try {
		const e = lire(d.compte), cle = (v, f) => !!process.env[v] || fs.existsSync(path.join(D, f)), pixabay = cle('PIXABAY_API_KEY', 'cle-pixabay.txt');
		return contexte(d, e, {style, lire: (n) => RECETTES.texte(n), nom: nomDe({nom: null}, e), reglages: reglagesDe(d.compte), identite: json(path.join(dossier(d.compte), 'identite.json'), null),
			outils: {cle_pixabay: pixabay, cle_elevenlabs: cle('ELEVENLABS_API_KEY', 'cle-elevenlabs.txt'), voix_gratuite: voixLibrePrete() ? 'prête' : 'pas installée'},
			compat: {vaAvec: CH.clapVaAvec, sansSujet: CH.CLAP_SANS_SUJET, impossibles: [...(pixabay ? [] : AVEC_PIXABAY), ...[...STYLES_3D].filter(style3dImpossible)]}});
	} catch (e) { journal('contexte de la demande :', String(e?.stack || e).slice(0, 400)); return ''; }
}
/** la voix de la chaîne est une voix gratuite (rien à payer) */
const voixGratuite = (c) => reglagesDe(c).voix?.moteur === 'qwen';
/** 3.10 « la mise à jour ne peut pas se faire car il installe le logiciel voix » (le propriétaire, chez une cliente, 9 décembre
 *  2026) : une installation de voix (plusieurs Go, ou un essai coincé) ne bloque plus la mise à jour. Elle est coupée, notée
 *  ici, et reprend toute seule au redémarrage (ce qui est déjà téléchargé reste), ou tout de suite si la mise à jour échoue. */
const FICHIER_REPRENDRE = path.join(D, 'installations-a-reprendre.json');
function couperInstallations() {
	const R = {voix: !!installVoix, secours: !!installSecours, cosy: !!installCosy};
	if (!R.voix && !R.secours && !R.cosy) return false;
	try { ecrireJson(FICHIER_REPRENDRE, R); } catch {}
	for (const p of [installVoix, installSecours, installCosy]) if (p) tuer(p);
	journal('mise à jour : installations de voix coupées, elles reprendront', JSON.stringify(R));
	return true;
}
function reprendreInstallations() {
	const R = json(FICHIER_REPRENDRE, null); if (!R) return false;
	try { fs.rmSync(FICHIER_REPRENDRE, {force: true}); } catch {}
	journal('installations de voix reprises', JSON.stringify(R));
	if (R.secours) installerSecours();
	if (R.voix && !voixLibrePrete()) installerVoixLibre(); else installerCosy();
	return true;
}
/** 3.29 (un client, carte graphique très récente : la voix gratuite s'arrêtait à 92 % sur « CUDA error: no kernel image ») : une
 *  installation restée en erreur pour cette raison-là, que cette version corrige, repart toute seule une seule fois après la mise
 *  à jour (le client l'avait demandée ; ce qui est déjà téléchargé reste). Toute autre erreur attend son clic, comme avant. */
const FICHIER_REPRISE_CARTE = path.join(D, 'voix-reprise-carte.json');
function reprendreVoixCarte() {
	const f = json(FICHIER_VOIX_LIBRE, {});
	if (f.etat !== 'erreur' || f.trop_lente || materielVoix?.impossible || fs.existsSync(FICHIER_REPRISE_CARTE)) return false;
	if (!/no kernel image|not compatible with the current PyTorch|CUDA error/i.test(String(f.detail || ''))) return false;
	try { ecrireJson(FICHIER_REPRISE_CARTE, {le: new Date().toISOString(), version: versionClap()}); } catch { return false; }
	installerVoixLibre();
	return !!installVoix;
}
function installerVoixLibre() {
	if (majEnCours() || installVoix || voixLibrePrete()) return;
	lancerInstallVoix('voix gratuite : installation' + (voixLibreAncienne() ? ' (remplace VoxCPM2)' : ''));
}
/** 3.29 (une carte graphique récente refusée à l'installation, chez un client) : quand ce refus ne tient plus (pilote mis à jour),
 *  le client peut faire réessayer sa carte. Seulement à sa demande, jamais pendant un travail (le moteur de calcul est remplacé :
 *  une voix en cours de fabrication casserait) ; si la carte ne passe toujours pas, l'outil revient tout seul au processeur.
 *  Rend '' si c'est parti, sinon la phrase qui dit pourquoi pas. */
function reessayerCarte() {
	if (majEnCours()) return MAJ_OCCUPE;
	if (installVoix || installCosy || installSecours) return 'Une installation de voix est déjà en cours : réessaie quand elle sera finie.';
	if (!voixLibrePrete() || !materielVoix?.carte_a_reessayer) return 'Il n’y a rien à réessayer sur cet ordinateur.';
	const occ = occupation(); if (occ) return `Clap ${occ} : réessaie ta carte graphique quand il aura fini.`;
	lancerInstallVoix('voix gratuite : nouvel essai de la carte graphique');
	return '';
}
function lancerInstallVoix(note) {
	journal(note);
	installVoix = spawn(PY, [VOIX_LIBRE, '--installer'], {cwd: RACINE, windowsHide: true, env: ENV_CLAUDE, stdio: 'ignore'});
	installVoix.on('error', (e) => { journal('voix gratuite :', String(e)); installVoix = null; });
	installVoix.on('close', (code) => { journal('voix gratuite : installation finie', code); installVoix = null; lireMaterielVoix().then(() => installerCosy()); });
}
/** les voix gratuites prêtes de Clap (voix-gratuites/), sans leur consigne de fabrication */
const catalogueVoix = () => json(path.join(RACINE, 'voix-gratuites', 'catalogue.json'), []).map(({creation, creation_eleven, ...x}) => x);
/** range une voix prête de Clap dans la chaîne (voix/<id>/) : rend sa fiche, ou null */
function rangerCatalogue(c, id) {
	const x = catalogueVoix().find((y) => y.id === id); if (!x) return null;
	const S = path.join(RACINE, 'voix-gratuites', id), V = path.join(dossier(c), 'voix', id); fs.mkdirSync(V, {recursive: true});
	// l'ancienne référence, ses copies préparées et son empreinte partent (sinon l'ancienne voix serait encore copiée) ; les réglages
	// que le client a fait changer à cette voix restent (outils/voix_libre.py --regler, 2.95)
	const avant = json(path.join(V, 'voix.json'), {});
	for (const f of fs.readdirSync(V)) if (f.startsWith('reference')) fs.rmSync(path.join(V, f), {force: true});
	for (const f of ['reference.flac', 'reference.txt', 'extrait.mp3']) fs.copyFileSync(path.join(S, f), path.join(V, f));
	const reglages = avant.regle_le ? avant.reglages : x.reglages;
	ecrireJson(path.join(V, 'voix.json'), {moteur: 'qwen', id, nom: x.nom, description: x.description, pour: x.pour, langue: x.langue || 'fr', genre: x.genre, catalogue: true, modele: MOTEUR_VOIX_LIBRE,
		...(x.version ? {version: x.version} : {}), ...(reglages ? {reglages} : {}), ...(avant.regle_le ? {regle_le: avant.regle_le} : {})});
	return {id, nom: x.nom, description: x.description, extrait: `voix/${id}/extrait.mp3`, moteur: 'qwen', gratuite: true};
}
/** 3.09 : les chaînes qui existent passent sur les nouvelles voix prêtes de Clap dès le démarrage : chaque voix prête rangée dans
 *  la chaîne avant sa nouvelle version reprend la nouvelle (son extrait à écouter, son enregistrement, son nom), et la troupe, la
 *  voix de la chaîne et les voix proposées prennent son nouveau nom. Une voix créée pour la chaîne (sans `catalogue`) ne bouge
 *  pas ; les vidéos déjà faites gardent leur voix (le client peut les refaire avec une nouvelle). Rend le nombre de voix reprises. */
function voixClapAJour(c) {
	const C = new Map(catalogueVoix().map((x) => [x.id, x])), D = path.join(dossier(c), 'voix'), siennes = new Set();
	let n = 0;
	for (const id of (() => { try { return fs.readdirSync(D); } catch { return []; } })()) {
		const x = C.get(id), f = json(path.join(D, id, 'voix.json'), null);
		if (!x || !f) continue;
		if (!f.catalogue) { siennes.add(id); continue; }
		if ((f.version || 0) < (x.version || 0)) { try { rangerCatalogue(c, id); n++; } catch (e) { journal('voix prête non reprise', c, id, String(e)); } }
	}
	const neuve = (y) => { const x = y && C.get(y.id); return x && !siennes.has(y.id) && (y.moteur === 'qwen' || y.gratuite || !y.moteur) ? x : null; };
	modifier(c, (e) => {
		for (const y of e.troupe || []) { const x = neuve(y); if (x) Object.assign(y, {nom: x.nom, description: x.description, genre: x.genre, extrait: `voix/${y.id}/extrait.mp3`}); }
		for (const y of e.voix_proposees || []) { const x = neuve(y); if (x) Object.assign(y, {nom: x.nom, description: x.description, extrait: `voix/${y.id}/extrait.mp3`}); }
		const x = neuve(e.voix_chaine); if (x) e.voix_chaine.nom = x.nom;
	});
	const fr = path.join(dossier(c), 'reglages.json'), rg = json(fr, null), xr = rg?.voix?.moteur === 'qwen' && neuve(rg.voix);
	if (xr && rg.voix.nom !== xr.nom) { rg.voix.nom = xr.nom; ecrireJson(fr, rg); }
	return n;
}
function voixClapAJourPartout() {
	for (const c of liste().comptes) { try { const n = voixClapAJour(c.id); if (n) journal('3.09 : voix prêtes reprises', c.id, n); } catch (e) { journal('3.09 : voix prêtes', c.id, String(e)); } }
}
/** « Ma propre voix » : l'enregistrement du client devient une voix gratuite de sa chaîne (outils/voix_libre.py --ma-voix) */
// ——— l'atelier de la voix : le client choisit en cliquant (genre, âge, timbre, grain, ton, énergie, débit, tics, accent) ;
// outils/voix_atelier.py en tire la consigne et une phrase d'essai jouée, puis crée la voix gratuite, sans Claude ———
const ATELIER_VOIX = (() => { try { return JSON.parse(fs.readFileSync(path.join(RACINE, 'voix-gratuites', 'atelier.json'), 'utf8')); } catch { return null; } })();
let atelierEnCours = null;
/** ce que Clap fait en ce moment et qu'un redémarrage couperait, en quelques mots ; '' s'il ne fait rien */
function occupation() {
	if (atelierEnCours) return 'crée une voix';
	if (maVoixEnCours.size) return 'copie ta voix';
	if (reparationEnCours) return 'répare son moteur vidéo';
	if (chef.postes.size) return 'travaille sur tes vidéos';
	if (musiquesEnCours.size) return 'remonte une de tes vidéos';
	return '';
}
// 2.94 : pendant une mise à jour, rien de nouveau ne démarre (le redémarrage qui la suit le couperait)
// « faite » : Clap va redémarrer ; s'il ne l'a pas fait au bout de 3 minutes (lanceur absent), le travail reprend avec l'ancienne version
const majEnCours = () => { const m = maj.travail;
	return m?.statut === 'en_cours' || (m?.statut === 'faite' && Date.now() - (m.fin || 0) < 180000); };
const MAJ_FIGEE = 60 * 60000;
const MAJ_FIGEE_MOT = 'La mise à jour ne répond plus. Clique « Quitter Clap », puis rouvre Clap avec son icône : il se remet d’aplomb tout seul, et tes vidéos ne risquent rien.';
const MAJ_OCCUPE = 'Clap se met à jour : attends une minute qu’il ait redémarré, puis réessaie.';
// 2.94 : une vidéo sur laquelle Clap travaille déjà (demande, contrôle, autre musique) ne se remonte ni ne se supprime en même temps
/** un travail est-il en route sur cette vidéo ? 3.33 : `e` = l'état de la chaîne quand il est déjà lu. Avant, la page le faisait relire en
 *  entier pour CHAQUE vidéo montée, toutes les 2,5 secondes : avec 150 vidéos, 0,8 s de calcul à chaque fois sur un ordinateur rapide,
 *  bien plus sur un petit, et Clap « ne répondait plus ». */
function videoOccupee(c, id, e = null) {
	if (musiquesEnCours.has(`${c}/${id}`) || chef.postes.has(`${c}/video/${id}`)) return true;
	e ??= lire(c);
	// 3.29 : un contrôle resté « en cours » sans poste (Clap fermé pendant la relecture) n'occupe plus la vidéo : un vrai contrôle a
	// toujours son poste (ligne du dessus). Avant, une vidéo dans ce cas dont le fichier manquait n'était ni remontée ni signalée.
	return (e.demandes || []).some((d) => d.video === id && d.statut === 'en_cours');
}
// ——— 2.98 : l'avancement réel de l'atelier de la voix. outils/voix_libre.py --creer écrit son étape (attente de son tour,
// téléchargement, chargement du créateur, essai k sur 5, relecture) dans voix_atelier_avancement.json ; le temps de chaque étape
// est mesuré sur CET ordinateur (donnees/durees.json, clés « atelier:… », à part des voix demandées à Clap). Avant, la barre
// suivait la durée habituelle des voix gratuites (souvent des voix prêtes, prises en une minute) : « 3 minutes » annoncées, puis
// 97 % pendant 20 minutes (7 décembre 2026). ———
const avAtelier = (c) => path.join(dossier(c), 'voix_atelier_avancement.json');
// medianeDuree, etapesAtelier, dureeAtelierVoix et etatCreation : avec l'avancement (2.99, aussi pour la troupe)
/** {pct, restant_s, detail, texte?} de l'atelier en cours (A = voix_atelier) */
function avancementAtelier(c, A, maintenant = Date.now() / 1000) {
	const n = A.total || 1, fait = Math.min(n - 1, A.fait || 0);
	const x = json(avAtelier(c), null), et = x && Number(x.quand) >= new Date(A.quand).getTime() / 1000 - 2 ? x : null;
	const E = etatCreation(et, maintenant);
	let detail = E.detail;
	if (n > 1) detail += ` · voix ${fait + 1} sur ${n}`;
	const pct = Math.round(Math.min(97, Math.max(2, 100 * (fait + E.faitS / E.total) / n)));
	if (E.attend) return {pct, restant_s: null, detail, texte: et.etape === 'attente' ? 'en attente' : 'téléchargement'};
	// 2.99 : plus long que prévu, la barre ne se fige plus : le temps restant est recalculé, avec « plus long que prévu »
	return {pct, restant_s: Math.max(10, Math.round(E.reste + (n - fait - 1) * E.parVoix)), detail, ...(E.long ? {depasse: true} : {})};
}
/** une voix de l'atelier vient d'arriver : le temps réel de chacune de ses étapes est noté (pour les prochaines) */
function noterEtapesAtelier(c) { noterEtapesCreation(json(avAtelier(c), {})?.etapes || []); }
function creerVoixAtelier(c, choix, nombre, nom) {
	if (!ATELIER_VOIX) return {erreur: 'L’atelier de la voix manque : mets Clap à jour.'};
	if (!voixLibrePrete()) return {erreur: 'Installe d’abord la voix gratuite (juste au-dessus).'};
	if (atelierEnCours) return {erreur: 'Je crée déjà une voix : encore un peu de patience.'};
	if (majEnCours()) return {erreur: MAJ_OCCUPE};
	const n = [1, 2, 3].includes(Number(nombre)) ? Number(nombre) : 1;
	const ch = {};
	for (const k of ['genre', 'age', 'timbre', 'texture', 'ton', 'energie', 'debit', 'accent']) if (ATELIER_VOIX[k]?.some((o) => o[0] === choix?.[k])) ch[k] = choix[k];
	ch.tics = (Array.isArray(choix?.tics) ? choix.tics : []).filter((x) => ATELIER_VOIX.tics.some((o) => o[0] === x)).slice(0, 3);
	ch.detail = String(choix?.detail || '').replace(/\s+/g, ' ').trim().slice(0, 160);
	if (!ch.genre) return {erreur: 'Choisis d’abord : un homme ou une femme.'};
	// une chaîne dans une autre langue : la phrase d'essai doit être dans sa langue, c'est Claude qui l'écrit
	if ((reglagesDe(c).langue || 'fr') !== 'fr') {
		const x = modifier(c, (e) => { const d = {type: 'voix_gratuites', nombre: n, atelier: ch, idee: null, id: nouvelId(), statut: 'en_attente', quand: new Date().toISOString(), compte: c}; e.demandes.push(d); return d; });
		return {ok: true, demande: x.id};
	}
	const quand = new Date().toISOString();
	atelierEnCours = {compte: c, quand};
	modifier(c, (e) => { e.voix_atelier = {etat: 'en_cours', total: n, fait: 0, quand, erreurs: []}; });
	try { fs.rmSync(avAtelier(c), {force: true}); } catch {}
	const p = spawn(PY, [path.join(RACINE, 'outils', 'voix_atelier.py'), c, JSON.stringify(ch), '--nombre', String(n), ...(nom ? ['--nom', String(nom).slice(0, 40)] : [])], {cwd: RACINE, windowsHide: true, env: {...ENV_CLAUDE, CLAP_AVANCEMENT_VOIX: avAtelier(c)}});
	let reste = '', erreurs = '', reussies = 0, finie = false, trop = false;
	atelierEnCours.processus = p;   // 3.03 : « Arrêter » (atelierEnCours.arrete)
	p.stderr?.on('data', (b) => { erreurs = (erreurs + b).slice(-4000); });
	// une création figée (modèle bloqué, ordinateur en veille prolongée) ne garde pas l'atelier fermé pour toujours
	const limite = setTimeout(() => { journal('atelier de la voix : arrêtée, trop longue', c); trop = true; tuer(p); }, n * 90 * 60000);
	p.stdout.on('data', (b) => {
		reste += b; const L = reste.split('\n'); reste = L.pop();
		for (const l of L) { let x = null; try { x = JSON.parse(l); } catch { continue; }
			if (x.ok) { reussies++; noterEtapesAtelier(c); }
			modifier(c, (e) => {
				const a = e.voix_atelier || {}; a.fait = (a.fait || 0) + 1;
				if (x.ok) { const v = {id: x.id, nom: x.nom, description: x.description, extrait: x.extrait, moteur: 'qwen', gratuite: true, atelier: true, ...(x.genre ? {genre: x.genre} : {})};
					e.voix_proposees = [v, ...(e.voix_proposees || []).filter((y) => y.id !== v.id)];
					a.voix = [...(a.voix || []), v.id]; }
				else { (a.erreurs = a.erreurs || []).push(String(x.erreur || 'La voix ne s’est pas créée.').slice(0, 300));
					if (x.detail) journal('atelier de la voix, erreur :', c, String(x.erreur || ''), '\n' + String(x.detail).slice(-1500)); }
				e.voix_atelier = a;
			}); }
	});
	const fin = (code) => {
		if (finie) return; finie = true; clearTimeout(limite);
		const arrete = !!atelierEnCours?.arrete; atelierEnCours = null;
		// « faite » seulement si au moins une voix est vraiment arrivée ; sinon une erreur qui dit pourquoi (jamais « faite » à vide)
		modifier(c, (e) => { const a = e.voix_atelier || {};
			if (!reussies && !(a.erreurs || []).length) a.erreurs = [trop ? 'La création de la voix a pris trop de temps : je l’ai arrêtée. Ferme les autres programmes, puis relance-la.'
				: `La voix ne s’est pas créée${code ? ` (le créateur de voix s’est arrêté, code ${code})` : ''}. Relance-la ; si ça recommence, envoie le rapport (Coulisses › Aide).`];
			a.etat = reussies ? 'faite' : 'erreur'; a.fin = new Date().toISOString();
			// 3.03 : arrêtée par lui ; les voix déjà créées restent dans ses propositions
			if (arrete) { a.etat = 'arretee'; a.erreurs = []; }
			e.voix_atelier = a; });
		// 2.98 : plus de durée notée sous « voix_gratuites » (la clé des voix demandées à Clap, souvent des voix prêtes, prises en une
		// minute) : chaque étape de l'atelier a sa propre mesure (noterEtapesAtelier)
		try { fs.rmSync(avAtelier(c), {force: true}); } catch {}
		journal('atelier de la voix :', c, code, reussies + '/' + n, !reussies && erreurs ? '\n' + erreurs.slice(-1500) : '');
	};
	p.on('error', () => fin(-1)); p.on('close', fin);
	return {ok: true};
}
function fabriquerMaVoix(c, id, nom, f) {
	let out = '';
	const p = spawn(PY, [VOIX_LIBRE, '--ma-voix', c, '--id', id, '--nom', nom, '--fichier', f], {cwd: RACINE, windowsHide: true, env: ENV_CLAUDE});
	maVoixEnCours.set(c, p); maVoixArretee.delete(c); let finie = false;
	p.stdout.on('data', (b) => (out += b));
	const fin = (code) => {
		if (finie) return; finie = true; maVoixEnCours.delete(c);
		try { fs.unlinkSync(f); } catch {}
		const der = out.trim().split('\n').pop() || ''; let x = null; try { x = JSON.parse(der); } catch {}
		modifier(c, (e) => {
			if (code === 0 && x?.id) {
				const v = {id: x.id, nom: x.nom, description: 'Ta propre voix, copiée sur ton enregistrement.', extrait: x.extrait, moteur: 'qwen', gratuite: true, propre: true};
				e.voix_proposees = [v, ...(e.voix_proposees || []).filter((y) => y.id !== v.id)];
				e.ma_voix = {etat: 'faite', id: x.id, quand: new Date().toISOString()};
			} else if (maVoixArretee.has(c)) e.ma_voix = {etat: 'arretee', quand: new Date().toISOString()};   // 3.03 : arrêtée par lui
			else e.ma_voix = {etat: 'erreur', message: der && !der.startsWith('{') ? der.slice(0, 300) : 'Je n’ai pas réussi à copier ta voix : réessaie avec un enregistrement plus clair.', quand: new Date().toISOString()};
		});
		journal('ma voix :', c, id, code);
	};
	p.on('error', () => fin(-1)); p.on('close', fin);
}

// ——— le moteur vidéo : contrôlé gratuitement (outils/moteur.py, avec un vrai rendu d'essai) et réparé tout seul.
// La règle : aucune voix ne se paie (ni à la main, ni avec Pilote) tant que le moteur ne sait pas rendre une vidéo sur cet
// ordinateur. Une demande qui en a besoin attend (« attente_moteur » : rien n'est lancé ni payé) et repart seule quand il est prêt. ———
const FICHIER_MOTEUR = path.join(D, 'moteur.json');
const BESOIN_MOTEUR = new Set(['payer_voix', 'monter', 'corriger', 'refaire_debut', 'compilation', 'traduire', 'creer_style', 'images_reseaux']);
const ATTENTE_MOTEUR = 'Je prépare d’abord le moteur vidéo, rien n’est payé ; je reprends dès qu’il est prêt.';
const VOIX_DEJA_PAYEE = 'Cette voix est déjà payée : je monte la vidéo avec elle, sans rien repayer.';
const VOIX_DEJA_FAITE = 'La voix est faite : je monte la vidéo avec elle, sans rien repayer.';
const moteur = {travail: null, depuis: null, echecA: 0};
const versionClap = () => { try { return fs.readFileSync(path.join(RACINE, 'VERSION'), 'utf8').trim(); } catch { return '?'; } };
// la version que ce serveur fait vraiment tourner (lue à son démarrage) : une installation par-dessus remplace le fichier VERSION
// mais pas le code déjà en mémoire. Le lanceur et la fenêtre de Clap comparent les deux, et redémarrent Clap s'ils diffèrent.
const VERSION_LANCEE = versionClap();
/** 3.35 : la page avec laquelle ce Clap est né. Lue sur le disque à chaque ouverture, elle devenait la NOUVELLE page dès la copie d'une mise
 *  à jour, avec l'ancien Clap derrière : des boutons que cet ancien Clap ne connaît pas (« Ça n'a pas marché »). Les deux changent
 *  maintenant ensemble, au redémarrage. */
const PAGE_LANCEE = (() => { try { return fs.readFileSync(path.join(ICI, 'page.html')); } catch { return null; } })();
/** 3.35 : un Clap resté ouvert sur l'ancienne version après une mise à jour (le redémarrage tout seul n'a pas eu lieu) s'en aperçoit : au bout
 *  d'une minute il demande au lanceur de le redémarrer, puis de nouveau toutes les cinq minutes, cinq fois au plus. */
const GARDE_VERSION = {depuis: 0, dernier: 0, essais: 0};
function surveillerVersion(t = Date.now(), lancer = () => spawn(PY, [path.join(RACINE, 'outils', 'mise_a_jour.py'), '--relancer'], {cwd: RACINE, windowsHide: true, env: ENV_CLAUDE, stdio: 'ignore'}).on('error', () => {})) {
	const G = GARDE_VERSION, disque = versionClap();
	if (disque === '?' || !disque || disque === VERSION_LANCEE || maj.travail?.statut === 'en_cours') { G.depuis = 0; return false; }
	if (!G.depuis) { G.depuis = t; return false; }
	if (t - G.depuis < 60000 || G.essais >= 5 || (G.dernier && t - G.dernier < 300000)) return false;
	G.dernier = t; G.essais++; journal(`la version ${disque} est installée mais la ${VERSION_LANCEE} tourne encore : je me redémarre (essai ${G.essais})`);
	try { lancer(); } catch (x) { journal('redémarrage impossible', String(x)); }
	return true;
}
const resultatMoteur = () => json(FICHIER_MOTEUR, null);
/** le dernier contrôle complet dit « prêt », pour cette version de Clap, et aucun contrôle ni réparation n'est en cours */
function moteurPret() { const m = resultatMoteur(); return !!(m && m.ok === true && m.version === versionClap() && !moteur.travail); }
/** 3.29 : le moteur a essayé un rendu en 3D sur cet ordinateur et n'y arrive pas (moteur.json : styles_3d à false). Ces styles ne
 *  sont alors ni écrits ni payés ici : avant, la voix d'un décryptage pouvait se payer pour une vidéo impossible à monter.
 *  Pas encore essayé (null), ou réussi : rien n'est refusé. */
const STYLES_3D = new Set([]);   // 3.34 : plus aucun (la découpe, les pixels et le décryptage se montent sur tous les ordinateurs)
const STYLE_3D_NEUF = 'Ce style se monte en 3D, et le moteur vidéo n’y arrive pas sur cet ordinateur. Choisis un autre style pour cette vidéo ; ou clique « Vérifier et réparer le moteur vidéo » dans Coulisses › Aide, puis réessaie.';
const STYLE_3D_VIDEO = 'Cette vidéo se monte en 3D, et le moteur vidéo n’y arrive pas sur cet ordinateur. Rien n’est payé. Clique « Vérifier et réparer le moteur vidéo » dans Coulisses › Aide, puis reviens ici.';
const STYLE_3D_VOIX_GARDEE = 'Cette vidéo se monte en 3D, et le moteur vidéo n’y arrive pas sur cet ordinateur. Sa voix est gardée : rien ne sera repayé. Clique « Vérifier et réparer le moteur vidéo » dans Coulisses › Aide, puis reviens ici.';
/** « Rien n'est payé » était faux pour une vidéo dont la voix existe déjà */
function style3dVideo(c, id) { return lire(c).videos?.[id]?.voix || voixSurDisque(c, id) ? STYLE_3D_VOIX_GARDEE : STYLE_3D_VIDEO; }
function style3dImpossible(style) { const m = resultatMoteur(); return !!(m && m.version === versionClap() && m.styles_3d === false && STYLES_3D.has(String(style || ''))); }
function etatMoteur() {
	const m = resultatMoteur() || {}, aJour = m.version === versionClap();
	return {ok: !!(m.ok && aJour && !moteur.travail), travail: moteur.travail, depuis: moteur.depuis, date: m.date || null,
		prevu_s: moteur.travail ? dureePrevue(moteur.essai ? 'reparation:essai' : 'reparation') : null,
		// 3.29 : un contrôle qui meurt sans résultat juste après une mise à jour (moteur.json garde l'ancienne version) compte aussi
		// comme un échec : avant, les demandes attendaient « Je prépare d'abord le moteur vidéo » sans fin et sans bouton
		echec: !moteur.travail && (!!moteur.echecA || (aJour && m.ok === false && m.reparation?.ok === false && m.reparation.date === m.date)),
		manque: m.manque || [], messages: m.messages || [], details: m.details || [], erreur: m.erreur || '', reparation: m.reparation || null,
		essai: m.essai?.date ? {ok: !!m.essai.ok, date: m.essai.date, duree_s: m.essai.duree_s || null} : null,
		styles_3d: aJour && typeof m.styles_3d === 'boolean' ? m.styles_3d : null};   // 3.29 : false = les styles en 3D ne se montent pas ici
}
function lancerMoteur(args, minutes) {
	return new Promise((ok) => { let out = '', err = '';
		const p = spawn(PY, [path.join(RACINE, 'outils', 'moteur.py'), ...args], {cwd: RACINE, windowsHide: true, env: ENV_CLAUDE});
		const t = setTimeout(() => tuer(p), minutes * 60000);   // sous Windows, tout ce qu'il a lancé (npm, le moteur vidéo)
		p.stdout.on('data', (b) => (out += b)); p.stderr.on('data', (b) => (err += b));
		p.on('error', (e) => { clearTimeout(t); ok({code: -1, r: null, err: String(e)}); });
		p.on('close', (code) => { clearTimeout(t); let r = null; try { r = JSON.parse(out.trim().split('\n').pop()); } catch {} ok({code, r, err: (err || out).slice(-2000)}); }); });
}
/** le contrôle rapide (sans rendu) juste avant de lancer un travail qui rend une vidéo ou paie une voix */
let rapideEnCours = null;
async function moteurRapide() {
	if (moteur.travail) return {ok: false, manque: ['controle_en_cours']};
	// plusieurs postes le demandent en même temps : un seul contrôle, la même réponse pour tous
	if (!rapideEnCours) rapideEnCours = lancerMoteur(['--verifier', '--rapide'], 3).then(({r}) => r || {ok: false, manque: ['controle']}).finally(() => { rapideEnCours = null; });
	return rapideEnCours;
}
let reparationEnCours = null;
/** contrôle complet puis réparation si besoin, en arrière-plan ; une seule à la fois. Après un échec, elle ne se relance d'elle-même
 *  qu'au bout de 30 minutes (« Réparer le moteur » la relance tout de suite : force). */
function lancerReparation({force = false, essai = false} = {}) {
	if (reparationEnCours) return reparationEnCours;
	if (!force && moteur.echecA && Date.now() - moteur.echecA < 30 * 60000) return Promise.resolve(null);
	moteur.travail = 'reparation'; moteur.depuis = new Date().toISOString(); moteur.essai = !!essai;
	const avant = resultatMoteur(), etaitPret = !!(avant?.ok && avant.version === versionClap());
	journal('moteur : contrôle et réparation si besoin', essai ? '(avec rendu d’essai)' : '');
	reparationEnCours = lancerMoteur(['--reparer', ...(essai ? ['--essai'] : [])], 120).then(({r, err}) => {
		// 2.99 : le temps réel de ce contrôle est noté (la barre du moteur suit ensuite celui de cet ordinateur, plus 5 minutes fixes)
		if (r && moteur.depuis) noterDuree(essai ? 'reparation:essai' : 'reparation', (Date.now() - new Date(moteur.depuis).getTime()) / 1000);
		moteur.travail = null; moteur.depuis = null; reparationEnCours = null;
		const ok = !!(r && r.ok), repare = !!r?.reparation?.faite?.length;
		journal('moteur :', ok ? 'prêt' : 'PAS PRÊT', r ? (r.manque || []).join(',') : String(err).slice(-300), repare ? 'réparé : ' + r.reparation.faite.join(', ') : '');
		// un moteur qui vient d'être réparé, ou qui redevient prêt (après un échec, ou avec une nouvelle version de Clap)
		if (ok) { moteur.echecA = 0; try { reprendreApresMoteur(repare || !etaitPret); } catch (e) { journal('moteur, reprise :', String(e)); } }
		else moteur.echecA = Date.now();
		return r;
	});
	return reparationEnCours;
}
const idSur = (id) => typeof id === 'string' && /^[^/\\.][^/\\]{0,120}$/.test(id);
/** la voix payée d'une vidéo, si son fichier est dans le dossier (même quand l'état ne l'a pas encore notée) */
function voixSurDisque(c, id) {
	if (!idSur(id)) return null;
	try { return fs.statSync(path.join(dossier(c), 'videos', id, 'voix.mp3')).size > 1000 ? `videos/${id}/voix.mp3` : null; } catch { return null; }
}
const voixPayee = (c, v) => !!(v && (v.voix?.fichier || voixSurDisque(c, v.id)));
// 3.29 : un appel payant à ElevenLabs coupé en route (ordinateur éteint, disque plein, réponse trop lente) : outils/voix.py laisse
// une marque dans le dossier de la vidéo. Tant qu'elle est là, la demande ne repart jamais toute seule (avant : une demande
// « Je paie la voix » reprise après une coupure pouvait payer la voix une deuxième fois). Seul un nouveau clic du client la retire.
const APPEL_SANS_REPONSE = 'Un premier appel à ElevenLabs pour cette voix est resté sans réponse : ElevenLabs l’a peut-être déjà comptée. Je ne la paie pas une deuxième fois tout seul. Regarde l’historique de ton compte ElevenLabs : si tu cliques de nouveau « Je paie la voix », elle sera payée (une deuxième fois si la première a été comptée).';
const marquePaiement = (c, id) => path.join(dossier(c), 'videos', String(id), 'paiement_en_route.json');
/** comme outils/voix.py : le son que la marque nomme est bien sur le disque (Clap coupé entre l'enregistrement du son et le retrait
 *  de la marque) : rien n'est resté sans réponse. Avant, le serveur arrêtait la demande avec un message inquiétant à tort. */
function sonDeLaMarqueArrive(m) {
	try { const nom = path.basename(String(JSON.parse(fs.readFileSync(m, 'utf8')).fichier || '')); return !!nom && fs.statSync(path.join(path.dirname(m), nom)).size > 1000; } catch { return false; }
}
/** G1 : l'extrait payant d'une voix (0,03 €) dont l'appel est resté sans réponse restait refusé pour toujours (la marque n'était
 *  retirée que pour « Je paie la voix »). Au premier nouveau clic, Clap dit ce qui s'est passé ; au suivant, donné en le sachant,
 *  la marque est retirée : c'est un nouvel accord écrit. Rend le message à afficher, ou null si la demande peut partir. */
const EXTRAIT_SANS_REPONSE = 'Un premier appel à ElevenLabs pour cet extrait est resté sans réponse : ElevenLabs l’a peut-être déjà compté (0,03 €). Si tu cliques de nouveau, il sera payé (une deuxième fois si le premier a été compté).';
function extraitSansReponse(c, idVoix) {
	if (!idSur(idVoix)) return null;
	const m = path.join(dossier(c), 'voix', idVoix, 'paiement_en_route.json');
	let j; try { if (!fs.existsSync(m)) return null; j = JSON.parse(fs.readFileSync(m, 'utf8')); } catch { j = {}; }
	if (sonDeLaMarqueArrive(m)) { try { fs.unlinkSync(m); } catch {} return null; }
	if (j && j.dit) { try { fs.unlinkSync(m); journal('nouvel accord du client : la marque de l’extrait resté sans réponse est retirée', c, idVoix); } catch {} return null; }
	try { fs.writeFileSync(m, JSON.stringify({...(j && typeof j === 'object' ? j : {}), dit: true})); } catch (e) { journal('marque de l’extrait :', String(e)); }
	return EXTRAIT_SANS_REPONSE;
}
function paiementSansReponse(c, id) {
	if (!idSur(id) || voixSurDisque(c, id)) return false;
	const m = marquePaiement(c, id);
	try { if (!fs.existsSync(m)) return false; } catch { return false; }
	return !sonDeLaMarqueArrive(m);
}
/** le fichier de la voix à écouter dans la page (chemin relatif au compte) et sa date, quelle que soit la façon dont il a été
 *  écrit dans l'état (barres de Windows, chemin depuis la racine de Clap, chemin complet, nom seul) */
function lectureVoix(c, v) {
	const base = dossier(c), f = String(v.voix?.fichier || '').replace(/\\/g, '/'), cands = [];
	if (f) {
		cands.push(f);
		const k = f.indexOf(`comptes/${c}/`); if (k >= 0) cands.push(f.slice(k + `comptes/${c}/`.length));
		const j = f.lastIndexOf('videos/'); if (j >= 0) cands.push(f.slice(j));
		if (idSur(v.id)) cands.push(`videos/${v.id}/${path.posix.basename(f)}`);
	}
	if (idSur(v.id)) cands.push(`videos/${v.id}/voix_finale.wav`, `videos/${v.id}/voix.mp3`);
	for (const r of cands) {
		const p = path.normalize(path.join(base, ...r.split('/').filter(Boolean))); if (!p.startsWith(base + path.sep)) continue;
		try { const st = fs.statSync(p); if (st.isFile() && st.size > 1000) return {fichier: path.relative(base, p).split(path.sep).join('/'), v: Math.round(st.mtimeMs)}; } catch {}
	}
	return null;
}
/** le moteur est prêt : les demandes qui l'attendaient repartent ; s'il vient d'être réparé (ou de redevenir prêt), les vidéos
 *  dont la voix est payée et dont le montage avait échoué reprennent leur montage (gratuit, une seule fois par échec) */
function reprendreApresMoteur(repare) {
	for (const cpt of liste().comptes) modifier(cpt.id, (e) => {
		for (const d of e.demandes || []) if (d.statut === 'attente_moteur') { d.statut = 'en_attente'; delete d.reponse; journal('moteur prêt : la demande repart', cpt.id, d.id, d.type); }
		if (!repare) return;
		for (const v of Object.values(e.videos || {})) {
			if (P.clapMontee(v) || !voixPayee(cpt.id, v) || P.clapDemandesVideo(e, v.id).length) continue;
			const der = (e.demandes || []).filter((d) => d.video === v.id && ['payer_voix', 'monter', 'corriger'].includes(d.type) && d.statut !== 'annulee').pop();
			if (!der || der.statut !== 'erreur' || der.relancee) continue;
			der.relancee = new Date().toISOString();
			e.demandes.push({type: 'monter', video: v.id, source: 'reparation', id: nouvelId(), statut: 'en_attente', quand: new Date().toISOString(), compte: cpt.id});
			journal('moteur réparé : le montage reprend sans repayer', cpt.id, v.id);
		}
	});
}
/** « Arrêter le contrôle » : le contrôle ou la correction demandée par le contrôleur s'arrête, et la vidéo est acceptée telle qu'elle est */
function arreterControle(c, video) {
	const poste = chef.postes.get(`${c}/video/${video}`), annulees = new Set();
	const ok = modifier(c, (e) => { const v = e.videos?.[video]; if (!v) return false;
		for (const d of e.demandes || []) if (d.video === video && d.source === 'controleur' && P.clapPendante(d)) { d.statut = 'annulee'; d.reponse = 'Arrêté par toi.'; annulees.add(d.id); }
		const s = signature(c, v);
		v.controle = s ? {...(v.controle || {}), statut: 'acceptee', sig_video: s.video, sig_textes: s.textes, acceptee: new Date().toISOString(), passages: 0}
			: {...(v.controle || {}), statut: 'bloquee', resume: 'Tu as arrêté le contrôle. Clique « Recontrôler » quand tu veux.', passages: 0};
		return true; });
	// seulement le contrôle, ou une correction demandée par le contrôleur ; jamais un travail demandé par le client lui-même
	if (ok && poste && (poste.travail?.type === 'controle' || annulees.has(poste.travail?.id))) { poste.arrete = true; if (poste.processus) tuer(poste.processus); }
	if (ok) journal('contrôle arrêté par le client', c, video);
	return ok;
}
// ——— 3.03 « Arrêter » (« On doit pouvoir stopper les vidéos, voix en cours de création », propriétaire, 8 décembre 2026) :
// tout travail en cours s'arrête d'un clic (confirmé sur la page). La demande passe « arretee » : ce qui est déjà fait est
// gardé (le texte, la voix payée, les voix déjà créées), rien ne repart tout seul (ni Pilote, ni la reprise après réparation,
// ni le programme), et « Reprendre » relance le même travail, qui repart de ce qui est fait. Une voix payée en route n'est
// jamais coupée : outils/voix.py marque chaque appel payant (donnees/paiements/) et refuse d'en commencer un pour une demande
// arrêtée ; si un paiement est en route, l'arrêt attend qu'il soit fini (quelques secondes) et la voix est gardée. ———
const DOSSIER_PAIEMENTS = path.join(D, 'paiements');
/** une voix payée est en train d'arriver d'ElevenLabs pour cette demande */
function paiementEnCours(id) {
	let L = []; try { L = fs.readdirSync(DOSSIER_PAIEMENTS); } catch { return false; }
	for (const f of L) {
		const x = json(path.join(DOSSIER_PAIEMENTS, f), null); if (!x) continue;
		let vivant = true; try { process.kill(Number(x.pid), 0); } catch (e) { vivant = e.code === 'EPERM'; }
		if (!vivant || Date.now() / 1000 - Number(x.depuis || 0) > 15 * 60) { try { fs.unlinkSync(path.join(DOSSIER_PAIEMENTS, f)); } catch {} continue; }
		if (String(x.demande || '') === String(id)) return true;
	}
	return false;
}
function arreterPoste(id) { for (const p of chef.postes.values()) if (p.travail?.id === id) { p.arrete = true; if (p.processus) tuer(p.processus); } }
const PAIEMENT_EN_ROUTE = 'ElevenLabs finit ta voix payée (quelques secondes) : je m’arrête juste après, et elle est gardée.';
Object.assign(routes, {
	async 'POST /api/arreter'(req, res) {
		const {compte, id} = await corpsJson(req).catch(() => ({})); const c = compteDe(compte);
		const d0 = (lire(c).demandes || []).find((x) => x.id === id);
		// une correction demandée par le contrôleur : comme « Arrêter le contrôle » (la vidéo est acceptée telle qu'elle est)
		if (d0?.source === 'controleur' && d0.video && P.clapPendante(d0)) return envoyer(res, arreterControle(c, d0.video) ? 200 : 400, JSON.stringify({ok: true}));
		let r = {}; modifier(c, (e) => { r = P.clapArreter(e, id, new Date().toISOString()); });
		if (r.erreur) return envoyer(res, 400, JSON.stringify({erreur: r.erreur}));
		if (!r.enCours) return envoyer(res, 200, JSON.stringify({ok: true}));
		journal('travail arrêté par le client', c, id, r.d.type, r.d.video || '');
		// l'état dit déjà « arrêtée » : voix.py ne commence plus aucun paiement pour elle ; celui qui est en route se finit
		if (paiementEnCours(id)) {
			const t0 = Date.now(), i = setInterval(() => { if (!paiementEnCours(id) || Date.now() - t0 > 15 * 60000) { clearInterval(i); arreterPoste(id); } }, 1000);
			return envoyer(res, 200, JSON.stringify({ok: true, message: PAIEMENT_EN_ROUTE}));
		}
		arreterPoste(id);
		envoyer(res, 200, JSON.stringify({ok: true}));
	},
	// l'atelier de la voix et « Ta propre voix » (lancés par le serveur, sans Claude)
	async 'POST /api/voix/arreter'(req, res) {
		const {compte, quoi} = await corpsJson(req).catch(() => ({})); const c = compteDe(compte);
		if (quoi === 'atelier' && atelierEnCours?.compte === c && atelierEnCours.processus) { atelierEnCours.arrete = true; tuer(atelierEnCours.processus); journal('atelier de la voix arrêté par le client', c); return envoyer(res, 200, JSON.stringify({ok: true})); }
		if (quoi === 'ma_voix' && maVoixEnCours.has(c)) { maVoixArretee.add(c); tuer(maVoixEnCours.get(c)); journal('ma voix arrêtée par le client', c); return envoyer(res, 200, JSON.stringify({ok: true})); }
		envoyer(res, 400, JSON.stringify({erreur: 'Cette voix est déjà finie.'}));
	},
	async 'POST /api/reprendre'(req, res) {
		const {compte, id} = await corpsJson(req).catch(() => ({})); const c = compteDe(compte);
		let r = {}; modifier(c, (e) => { r = P.clapReprendre(e, id, nouvelId(), new Date().toISOString()); });
		if (r.erreur) return envoyer(res, 400, JSON.stringify({erreur: r.erreur}));
		journal('travail repris par le client', c, id, '→', r.d.id, r.d.type);
		envoyer(res, 200, JSON.stringify({ok: true, id: r.d.id}));
	},
	async 'GET /api/moteur'(req, res) { envoyer(res, 200, JSON.stringify(etatMoteur())); },
	// « Vérifier et réparer le moteur vidéo » (Coulisses › Aide) et « Réparer le moteur » (sur une carte) : tout de suite, avec un rendu d'essai
	async 'POST /api/moteur/reparer'(req, res) { lancerReparation({force: true, essai: true}); setTimeout(() => envoyer(res, 200, JSON.stringify(etatMoteur())), 100); },
	async 'GET /api/moteur/journal'(req, res) { let t = ''; try { t = lireTexte(path.join(D, 'moteur.log')); } catch {} envoyer(res, 200, t.slice(-20000), TYPES['.txt']); },
});

// ——— la licence et l'offre : Clap Créateur, ou Clap Pilote avec la partie automatique (app/auto.mjs) ———
const LIC = creerLicence({RACINE, D, json, ecrireJson, journal});
const licenceOk = () => LIC.etat().etat === 'ok';
// ——— les recettes de Claude (app/coffre.mjs) : chiffrées dans les paquets vendus, ouvertes ici en mémoire seulement ———
const RECETTES = creerRecettes({RACINE, cle: () => LIC.cleRecettes(), modules: () => (licenceOk() ? LIC.modulesActifs(surDisque()) : []), cleModule: (id) => LIC.cleModule(id)});
const recettesPretes = () => ['clair', 'ok'].includes(RECETTES.etat());
const jetonOk = (req) => { const j = String(req.headers['x-clap-jeton'] || ''); return j.length === JETON.length && crypto.timingSafeEqual(Buffer.from(j), Buffer.from(JETON)); };
Object.assign(routes, {
	/** une recette, pour l'outil de Claude seulement (jeton du démarrage) ; sans nom (ou nom inconnu) : la liste */
	async 'GET /api/recette'(req, res, u) {
		if (!jetonOk(req)) return envoyer(res, 403, JSON.stringify({erreur: 'Réservé à Clap.'}));
		if (!recettesPretes()) return envoyer(res, 409, JSON.stringify({erreur: 'Les recettes ne s’ouvrent pas : la licence de Clap doit être active sur cet ordinateur (et vérifiée une fois avec Internet).'}));
		const nom = u.searchParams.get('nom'), t = nom ? RECETTES.texte(nom) : null;
		if (t === null) return envoyer(res, nom ? 404 : 200, JSON.stringify({erreur: nom ? `Recette inconnue : ${nom}` : undefined, noms: RECETTES.noms()}));
		envoyer(res, 200, t, TYPES['.txt']);
	},
	/** 3.12 : le juge des accroches (outils/juge_accroches.py, recettes/juge-accroches.md) : un autre Claude, qui ne les a pas écrites,
	 *  les note sur 10 ; seules celles notées 8 ou plus sont montrées. Réservé aux outils de Clap (jeton du démarrage). 3.33 : tout ce
	 *  qu'il lui faut est dans sa consigne (les accroches, et les recettes que l'outil nomme) : il note tout de suite. */
	async 'POST /api/juge-accroches'(req, res) {
		if (!jetonOk(req)) return envoyer(res, 403, JSON.stringify({erreur: 'Réservé à Clap.'}));
		let q; try { q = JSON.parse(String(await corps(req, 2e5)) || '{}'); } catch { return envoyer(res, 400, JSON.stringify({erreur: 'Demande illisible.'})); }
		const c = String(q.compte || ''), v = String(q.video || ''), consigne = String(q.consigne || '');
		if (!/^[\w-]+$/.test(c) || !/^[\w-]+$/.test(v) || !consigne || !fs.existsSync(path.join(dossier(c), 'videos', v, 'accroches.json'))) return envoyer(res, 404, JSON.stringify({erreur: 'Vidéo ou accroches introuvables.'}));
		const recettes = (Array.isArray(q.recettes) ? q.recettes : []).slice(0, 8).map((n) => [String(n), RECETTES.texte(String(n))]).filter(([, t]) => t).map(([n, t]) => `\n\n<recette nom="${n}">\n${t.trim()}\n</recette>`).join('');
		const debut = Date.now(); jugeSuivi(res, 'juge-' + v);
		const ctx = await claudeTache(consigne + recettes, 'juge-' + v, null, 'juge');
		noterConso('juge', ctx, debut);
		if (ctx.limite) mettreEnPause(ctx);
		envoyer(res, 200, JSON.stringify({fini: true, erreur: erreurJuge(ctx), texte: String(ctx.resultat || '').slice(0, 20000)}));
	},
	/** 3.17 « Clair d'abord » (outils/juge_clarte.py) : un autre Claude lit le texte comme un spectateur qui ne connaît pas
	 *  l'histoire, sans recherche web et sans les consignes de Clap, et doit la retrouver dans le texte seul. */
	async 'POST /api/juge-clarte'(req, res) {
		if (!jetonOk(req)) return envoyer(res, 403, JSON.stringify({erreur: 'Réservé à Clap.'}));
		let q; try { q = JSON.parse(String(await corps(req, 2e5)) || '{}'); } catch { return envoyer(res, 400, JSON.stringify({erreur: 'Demande illisible.'})); }
		const c = String(q.compte || ''), v = String(q.video || ''), consigne = String(q.consigne || '');
		if (!/^[\w-]+$/.test(c) || !/^[\w-]+$/.test(v) || !consigne || !fs.existsSync(path.join(dossier(c), 'videos', v))) return envoyer(res, 404, JSON.stringify({erreur: 'Vidéo introuvable.'}));
		const debut = Date.now(); jugeSuivi(res, 'clarte-' + v);
		const ctx = await claudeTache(consigne, 'clarte-' + v, null, 'clarte');
		noterConso('juge', ctx, debut);
		if (ctx.limite) mettreEnPause(ctx);
		envoyer(res, 200, JSON.stringify({fini: true, erreur: erreurJuge(ctx)}));
	},
	/** 3.20 « Le vrai début » (outils/juge_debut.py) : un autre Claude, spectateur pressé qui ne sait rien de la vidéo, regarde les
	 *  vraies images des 3 premières secondes et lit les mots de la voix avec leurs temps ; il dit s'il se serait arrêté. */
	async 'POST /api/juge-debut'(req, res) {
		if (!jetonOk(req)) return envoyer(res, 403, JSON.stringify({erreur: 'Réservé à Clap.'}));
		let q; try { q = JSON.parse(String(await corps(req, 2e5)) || '{}'); } catch { return envoyer(res, 400, JSON.stringify({erreur: 'Demande illisible.'})); }
		const c = String(q.compte || ''), v = String(q.video || ''), consigne = String(q.consigne || '');
		// 3.21 : le spectateur aveugle et le relecteur travaillent dans un dossier vide hors de Clap (q.dossier, vérifié), où sont leurs images
		const ici = q.dossier ? dossierAveugle(q.dossier) : null;
		if (q.dossier && !ici) return envoyer(res, 400, JSON.stringify({erreur: 'Dossier du juge refusé.'}));
		if (!/^[\w-]+$/.test(c) || !/^[\w-]+$/.test(v) || !consigne || !(ici || fs.existsSync(path.join(dossier(c), 'videos', v, 'controle', 'debut.jpg')))) return envoyer(res, 404, JSON.stringify({erreur: 'Vidéo ou images du début introuvables.'}));
		const debut = Date.now(); jugeSuivi(res, 'debut-' + v);
		const ctx = await claudeTache(consigne, 'debut-' + v, null, 'debut', ici);
		noterConso('juge', ctx, debut);
		if (ctx.limite) mettreEnPause(ctx);
		// 3.29 : le mot de fin du juge part avec la réponse : outils/juge_debut.py y retrouve son rapport quand le fichier n'a pas pu s'écrire
		envoyer(res, 200, JSON.stringify({fini: true, erreur: erreurJuge(ctx), texte: String(ctx.resultat || '').slice(0, 4000)}));
	},
});
/** 3.29 : la raison pour laquelle un juge n'a pas répondu, dite telle qu'elle est (avant, une panne chez Claude était annoncée
 *  comme « limite du forfait atteinte ») */
function erreurJuge(ctx) {
	return ctx.introuvable ? 'Claude introuvable' : ctx.deconnecte ? 'Claude n’est plus connecté' : ctx.panne ? 'Claude ne répond pas pour l’instant'
		: ctx.credits ? 'crédits d’utilisation Claude épuisés' : ctx.limite ? 'limite du forfait Claude atteinte' : undefined;
}
/** 3.29 : l'outil qui attendait ce juge est parti (arrêté, trop long, « Arrêter le contrôle ») : le juge s'arrête aussi. Avant, il
 *  continuait seul, jusqu'à 4 heures, en consommant le forfait pour une réponse que personne n'attendait plus. */
function jugeSuivi(res, id) {
	res.on('close', () => { if (res.writableEnded) return;
		for (const p of chef.juges || []) if (p.clapJuge === String(id)) { journal('juge arrêté : plus personne n’attend sa réponse', id); tuer(p); } });
}
let AUTO = null;
async function chargerAuto() {
	const l = LIC.etat();
	if (AUTO && !(l.etat === 'ok' && l.offre === 'pilote')) { AUTO.arreter(); AUTO = null; return; }
	if (AUTO || l.etat !== 'ok' || l.offre !== 'pilote' || !fs.existsSync(path.join(ICI, 'auto.mjs'))) return;
	AUTO = (await import('./auto.mjs')).installer({ordre, fs, path, D, RACINE, PY, ENV_CLAUDE, attendreOutil, json, lire, modifier, liste, dossier, compteDe, journal, nouvelId, corpsJson, envoyer, controleOk, routes, P, executer, moteurPret, lancerReparation, voixPayee, pilotePret, voixGratuite, erreurClaire, modalRelie, style3dImpossible});
}
// les alertes sur le téléphone (ntfy), pour les deux offres
const ALERTES = installerAlertes({fs, path, D, RACINE, PY, json, lire, liste, dossier, journal, corpsJson, envoyer, controleOk, routes, spawn, crypto, ecrireJson, P, lienTel});
await LIC.verifier(true).catch(() => {});
await chargerAuto();
setInterval(() => apresVerification(false).catch(() => {}), 6 * 3600e3);
// ——— « Mettre à jour » : réservé aux licences valables ; la liste des versions est à l'adresse « maj » de licence-config ———
const VERSION_ACTUELLE = () => { try { return fs.readFileSync(path.join(RACINE, 'VERSION'), 'utf8').trim(); } catch { return '?'; } };
const plusRecente = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
async function listeMaj(force = false) {
	const url = LIC.CONFIG?.maj; if (!url) return null;
	if (!force && maj.liste && Date.now() - maj.lue < 3600e3) return maj.liste;
	// 3.29 : la raison d'une liste des versions illisible va au journal du support (une fois par raison ; avant : rien du tout)
	const note = (quoi) => { if (maj.echecListe !== quoi) { maj.echecListe = quoi; journal('mise à jour : la liste des versions ne se lit pas,', quoi); } };
	try { const r = await fetch(url, {signal: AbortSignal.timeout(15000), headers: {'Cache-Control': 'no-cache'}}); if (r.ok) { maj.liste = await r.json(); maj.lue = Date.now(); maj.echecListe = null; } else note('réponse ' + r.status); }
	catch (e) { const x = raisonEchec(e); note(x.genre + ' ' + x.code); }
	return maj.liste;
}
/** 3.29 : une mise à jour qui n'a pas pu s'installer (coupée, ou la nouvelle version ne démarrait pas) : le lanceur a remis la
 *  version d'avant (outils/mise_a_jour.py --secours / --revenir) ; la page le dit pendant 3 jours, tant qu'on est sur cette version */
function retourMaj(actuelle) {
	const r = json(path.join(D, 'maj-retour.json'), null); if (!r?.date) return null;
	const age = Date.now() - Date.parse(r.date);
	return age >= 0 && age < 3 * 86400e3 && (!r.version || String(r.version) === String(actuelle)) && maj.travail?.statut !== 'en_cours' ? {date: r.date, version: r.version || null} : null;
}
function etatMaj() {
	const l = LIC.etat(), paquetVoulu = l.offre === 'pilote' ? 'pilote' : 'createur', M = maj.liste, actuelle = VERSION_ACTUELLE();
	const manqueAuto = l.offre === 'pilote' && !fs.existsSync(path.join(ICI, 'auto.mjs'));   // passé de Créateur à Pilote
	const p = M?.paquets?.[paquetVoulu];
	return {actuelle, derniere: M?.version || null, notes: M?.notes || '', possible: !!LIC.CONFIG?.maj, paquet: paquetVoulu,
		disponible: !!(p && (plusRecente(M.version, actuelle) || manqueAuto)), passage_pilote: manqueAuto, travail: maj.travail, retour: retourMaj(actuelle)};
}
// une nouvelle version se voit dans l'heure, même si Clap reste ouvert des jours (et tout de suite à son ouverture)
// la dernière ligne écrite par mise_a_jour.py, si c'est une phrase pour le client (jamais une trace technique en anglais)
export function motMaj(sortie) {
	const l = String(sortie || '').trim().split('\n').pop()?.trim() || '';
	return !l || /Traceback|Error|Exception|errno|File "|^\s*\^|urlopen/i.test(l) ? 'La mise à jour n’a pas marché.' : l;
}
listeMaj().catch(() => {}); setInterval(() => listeMaj().catch(() => {}), 3600e3);
Object.assign(routes, {
	async 'GET /api/maj'(req, res) { await listeMaj(true); envoyer(res, 200, JSON.stringify(etatMaj())); },
	async 'POST /api/maj'(req, res) {
		const {forcer} = await corpsJson(req).catch(() => ({}));
		const e = etatMaj(), p = maj.liste?.paquets?.[e.paquet];
		if (!e.disponible || !p?.url || !p?.sha256) return envoyer(res, 400, JSON.stringify({erreur: 'Aucune mise à jour à installer.'}));
		if (maj.travail?.statut === 'en_cours') return envoyer(res, 200, JSON.stringify(etatMaj()));
		// 3.34 : la place est prise tout de suite. Avant, elle ne l'était qu'une fois le travail de Clap arrêté (2 à 4 secondes, avec le
		// bouton encore à l'écran) : un second clic lançait une deuxième mise à jour, et chacune vidait le dossier de l'autre.
		const avantMaj = maj.travail; let pr = null, coupe = false, coupees = false;
		maj.travail = {statut: 'en_cours', message: 'Je prépare la mise à jour…', depuis: new Date().toISOString()};
		try {
			// Clap redémarre après une mise à jour : jamais pendant un travail (une voix de plusieurs heures serait perdue)
			// 3.04 : une mise à jour n'est plus jamais bloquée par un travail sans fin (une cliente, voix gratuite coincée : « ça bloque
			// tout son clap ») : la page propose « Mettre à jour quand même » ; le travail des vidéos s'arrête, et reprend tout seul,
			// de là où il en était, après le redémarrage. Jamais pendant qu'une voix payée arrive d'ElevenLabs.
			const occupe = occupation();
			if (occupe) {
				const forcable = !atelierEnCours && !maVoixEnCours.size && !reparationEnCours;
				const paye = [...chef.postes.values()].some((x) => x.travail?.id && paiementEnCours(x.travail.id));
				if (!forcer || !forcable || paye) return envoyer(res, 409, JSON.stringify({occupe: `Clap ${occupe} en ce moment.`, forcable: forcable && !paye,
					message: paye ? 'ElevenLabs finit une voix payée (quelques secondes) : réessaie dans un instant.' : forcable ? '' : `Clap ${occupe} en ce moment : la mise à jour le couperait. Attends qu’il ait fini (ou arrête ce travail), puis clique de nouveau.`}));
				chef.coupe = true; coupe = true;   // les travaux coupés reprendront après le redémarrage (en attente, pas en erreur)
				for (const x of chef.postes.values()) if (x.processus) tuer(x.processus);
				for (const pj of chef.juges || []) tuer(pj);   // 3.29 : les juges aussi (ils continuaient seuls pendant la mise à jour)
				journal('mise à jour forcée : travaux coupés, ils reprendront', [...chef.postes.values()].map((x) => x.travail?.type).join(','));
				await pause(2000);
			}
			coupees = couperInstallations(); if (coupees) await pause(2000);   // 3.10 : une installation de voix reprendra après le redémarrage
			maj.travail = {statut: 'en_cours', message: 'Téléchargement de la nouvelle version…', depuis: new Date().toISOString()};
			pr = spawn(PY, [path.join(RACINE, 'outils', 'mise_a_jour.py'), p.url, p.sha256], {cwd: RACINE, windowsHide: true, env: ENV_CLAUDE});
		} finally { if (!pr) { maj.travail = avantMaj; if (coupe) chef.coupe = false; if (coupees) reprendreInstallations(); } }   // refusée, ou l'outil ne s'est pas lancé : la place est rendue
		let sortie = '';
		// 3.29 : sans ça, un outil qui ne se lance pas faisait tomber Clap, et un téléchargement figé laissait « Téléchargement… »
		// pour toujours, tout le travail en pause. On ne coupe que pendant le téléchargement (rien n'est encore remplacé).
		let vuMaj = Date.now(), finie = false;
		const gardeMaj = setInterval(() => { if (Date.now() - vuMaj > 40 * 60000 && /Téléchargement/.test(maj.travail?.message || '')) {
			clearInterval(gardeMaj); sortie += '\nLe téléchargement de la nouvelle version n’avance plus : vérifie ta connexion à Internet.'; journal('mise à jour : téléchargement figé, arrêt'); tuer(pr); }
			// 3.29 : figée pendant l'installation elle-même (plus une ligne depuis une heure) : on ne coupe rien (des fichiers sont peut-être à
			// moitié remplacés), mais la page le dit et donne la sortie. À la réouverture, le lanceur remet la version d'avant si besoin.
			else if (Date.now() - vuMaj > MAJ_FIGEE && maj.travail?.statut === 'en_cours' && !maj.travail.figee) { maj.travail.figee = true; maj.travail.message = MAJ_FIGEE_MOT; journal('mise à jour : plus une ligne depuis une heure, la page le dit'); } }, 60000);
		pr.stdout.on('data', (b) => { vuMaj = Date.now(); sortie += b; const l = motMaj(b); if (maj.travail.figee) maj.travail.figee = false; if (l !== 'La mise à jour n’a pas marché.') maj.travail.message = l; });
		pr.stderr.on('data', (b) => { vuMaj = Date.now(); sortie += b; });
		pr.on('error', (e) => { sortie += '\n' + String(e); pr.emit('close', -1); });
		pr.on('close', (code) => { if (finie) return; finie = true; clearInterval(gardeMaj); maj.travail = code === 0 ? {statut: 'faite', fin: Date.now(), message: 'Nouvelle version installée. Clap redémarre tout seul : la page se recharge dans quelques secondes. Si elle ne bouge pas d’ici une minute : « Quitter Clap » ci-dessous, puis rouvre Clap avec son icône.'}
			: {statut: 'erreur', message: motMaj(sortie) + ' Relance « Lancer Clap » et réessaie ; si ça recommence, écris-nous à shortsclap@gmail.com (Coulisses › Aide › Écrire au support).'}; journal('mise à jour', code, sortie.slice(-500));
			if (code !== 0) { chef.coupe = false; reprendreInstallations(); } else setTimeout(() => { chef.coupe = false; reprendreInstallations(); }, 5 * 60000); });
		envoyer(res, 200, JSON.stringify(etatMaj()));
	},
});
// ——— la vidéo longue faite toute seule : dès qu'une chaîne a 8 minutes de vidéos finies et validées dans un même thème,
// Clap demande à Claude de les assembler (YouTube paie bien mieux les vidéos longues, et place des publicités dès 8 minutes) ———
const SEUIL_LONG = 8 * 60;
function proposerCompilations() {
	if (!licenceOk()) return;
	for (const cpt of liste().comptes) {
		const e = lire(cpt.id);
		if (e.compilations_auto === false) continue;
		const D_ = e.demandes || [];
		if (D_.some((d) => d.type === 'compilation' && P.clapPendante(d))) continue;
		const rate = D_.filter((d) => d.type === 'compilation' && d.auto && d.statut === 'erreur').map((d) => d.quand).sort().pop();
		if (rate && Date.now() - new Date(rate).getTime() < 24 * 3600e3) continue;   // un échec récent : on n'insiste pas
		// 3.29 : une vidéo longue que le client a annulée ou arrêtée n'est pas redemandée 10 minutes plus tard (une semaine de calme)
		const refusee = D_.filter((d) => d.type === 'compilation' && d.auto && (d.statut === 'annulee' || d.statut === 'arretee')).map((d) => d.quand).sort().pop();
		if (refusee && Date.now() - new Date(refusee).getTime() < 7 * 24 * 3600e3) continue;
		const deja = new Set((e.compilations || []).flatMap((c) => c.videos || []));
		const groupes = {};
		for (const id of e.ordre_videos || []) {
			const v = e.videos?.[id]; if (!v || deja.has(id) || !P.clapMontee(v) || !v.publication || !v.categorie || !controleOk(cpt.id, v)) continue;
			const duree = Number(json(path.join(dossier(cpt.id), 'videos', id, 'verification.json'), {}).duree) || 0; if (!duree) continue;
			(groupes[v.categorie] = groupes[v.categorie] || []).push([id, duree]);
		}
		for (const [cat, L] of Object.entries(groupes)) {
			let t = 0; const ids = [];
			for (const [id, d] of L.reverse()) { ids.push(id); t += d; if (t >= SEUIL_LONG) break; }   // les plus anciennes d'abord
			if (t < SEUIL_LONG) continue;
			modifier(cpt.id, (x) => { x.demandes.push({type: 'compilation', videos: ids, format: 'horizontal', categorie: cat, auto: true, duree_totale: Math.round(t), id: nouvelId(), statut: 'en_attente', quand: new Date().toISOString(), compte: cpt.id, source: 'automatique'}); });
			journal('vidéo longue demandée', cpt.id, cat, ids.length, Math.round(t) + ' s');
			break;
		}
	}
}
setTimeout(() => { try { proposerCompilations(); } catch (e) { journal('compilations :', String(e)); } }, 60e3);
setInterval(() => { try { proposerCompilations(); } catch (e) { journal('compilations :', String(e)); } }, 10 * 60e3);

// ——— le story-board d'une vidéo montée : chaque plan reçoit la vraie image de la vidéo, prise au milieu de ce plan
// (outils/apercus_plans.py, gratuit : FFmpeg seulement). Refait si la vidéo est remontée. Une vidéo à la fois. ———
let apercusEnCours = false;
async function apercusPlans() {
	if (apercusEnCours) return; apercusEnCours = true;
	try {
		for (const cpt of liste().comptes) {
			const e = lire(cpt.id);
			const occupees = new Set((e.demandes || []).filter((d) => d.video && P.clapPendante(d)).map((d) => d.video));
			for (const v of Object.values(e.videos || {})) {
				const f = fichierVideo(cpt.id, v), T = v.texte;
				if (!f || !Array.isArray(T) || !T.length || occupees.has(v.id) || [...chef.postes.values()].some((x) => x.travail?.video === v.id)) continue;
				let sig; try { sig = String(Math.round(fs.statSync(f).mtimeMs)); } catch { continue; }
				if (v.apercus_plans === sig) continue;
				const dv = path.dirname(f), liste_ = path.join(dv, 'plans', 'phrases.json');
				fs.mkdirSync(path.dirname(liste_), {recursive: true});
				fs.writeFileSync(liste_, JSON.stringify(T.map((p) => String(p.phrase || ''))));
				const r = await new Promise((ok) => { let out = '';
					const p = spawn(PY, [path.join(RACINE, 'outils', 'apercus_plans.py'), dv, liste_], {cwd: RACINE, windowsHide: true, env: ENV_CLAUDE});
					const minuteur = setTimeout(() => tuer(p), 5 * 60000);
					p.stdout.on('data', (b) => (out += b)); p.on('error', () => { clearTimeout(minuteur); ok(null); });
					p.on('close', (code) => { clearTimeout(minuteur); try { ok(code === 0 ? JSON.parse(out.trim().split('\n').pop()) : null); } catch { ok(null); } }); });
				const rel = path.relative(dossier(cpt.id), dv).split(path.sep).join('/');
				modifier(cpt.id, (x) => {
					const vv = x.videos?.[v.id]; if (!vv || !Array.isArray(vv.texte)) return;
					if (r && Array.isArray(r.images)) vv.texte.forEach((p, i) => { if (r.images[i]) p.apercu = `${rel}/plans/${r.images[i]}`; if (typeof r.t?.[i] === 'number') p.t = r.t[i]; });
					vv.apercus_plans = sig;   // même en cas d'échec : on ne réessaie qu'à la prochaine version de la vidéo
				});
				if (!r) journal('images du story-board impossibles', cpt.id, v.id);
				return;   // une vidéo par passage
			}
		}
	} catch (err) { journal('images du story-board :', String(err)); }
	finally { apercusEnCours = false; }
}
setInterval(() => { apercusPlans(); }, 30e3); setTimeout(() => apercusPlans(), 8000);
/** La nuit du 2 au 3 décembre 2026 (journal du propriétaire), Clap n'a rien fait de 18 h 54 à 0 h 12, l'heure de son retour : même
 *  les minuteries de Pilote se sont tues, l'ordinateur avait mis Clap en sommeil. Deux choses désormais :
 *  1. tant que Pilote est allumé sur un compte, Clap demande à Windows de ne pas mettre l'ordinateur en veille quand personne n'y
 *     touche (l'écran, lui, peut s'éteindre) ; fermer le capot ou choisir « Mettre en veille » l'endort quand même ;
 *  2. toute coupure de plus de 5 minutes est écrite dans le journal, avec ses heures (le rapport pour l'aide la montre). */
const SOMMEIL_COUPURE = 5 * 60e3;
function coupureVue(avant, maintenant) { return maintenant - avant > SOMMEIL_COUPURE ? {de: new Date(avant).toISOString(), a: new Date(maintenant).toISOString(), minutes: Math.round((maintenant - avant) / 60e3)} : null; }
// le petit programme Windows qui tient l'ordinateur éveillé (SetThreadExecutionState : système requis, en continu), tant que Clap vit
const EVEIL_PS = (pid) => `Add-Type -Namespace Clap -Name Eveil -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);'
while (Get-Process -Id ${pid} -ErrorAction SilentlyContinue) { [Clap.Eveil]::SetThreadExecutionState([uint32]2147483649) | Out-Null; Start-Sleep -Seconds 50 }`;
let eveil = null, battement = Date.now();
function garderEveille() {
	let besoin = false; try { besoin = liste().comptes.some((c) => lire(c.id).pilote?.actif); } catch {}
	if (besoin && !eveil && WIN) {
		try {
			eveil = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(EVEIL_PS(process.pid), 'utf16le').toString('base64')], {windowsHide: true, stdio: 'ignore'});
			eveil.on('error', () => { eveil = null; }); eveil.on('exit', () => { eveil = null; });
			journal('veille : Pilote est allumé, l’ordinateur reste éveillé tant que Clap est ouvert');
		} catch (e) { eveil = null; journal('veille :', String(e)); }
	} else if (!besoin && eveil) { try { eveil.kill(); } catch {} eveil = null; journal('veille : Pilote éteint, l’ordinateur peut se mettre en veille'); }
}
setInterval(() => {
	const maintenant = Date.now(), c = coupureVue(battement, maintenant); battement = maintenant;
	if (c) journal(`coupure : Clap n’a pas pu travailler pendant ${c.minutes} minutes (de ${c.de} à ${c.a}) : ordinateur en veille ou Clap mis en pause par Windows`);
	garderEveille();
}, 30e3);
setTimeout(() => garderEveille(), 10000);
Object.assign(routes, {
	async 'POST /api/compilation'(req, res) {
		const {compte, id, publiee} = await corpsJson(req);
		const ok = modifier(compteDe(compte), (e) => { const c = (e.compilations || []).find((x) => x.id === id); if (!c) return false; c.publiee = publiee === false ? null : new Date().toISOString(); return true; });
		envoyer(res, ok ? 200 : 404, '{}');
	},
});
// ——— les nouveautés : des modules vendus à l'unité, rangés dans modules/<id>/ (module.json, et au choix serveur.mjs,
// page.js, consignes.md pour Claude). Le catalogue est dans la liste des versions en ligne (« nouveautes »). ———
const DMOD = path.join(RACINE, 'modules');
const surDisque = () => { try { return fs.readdirSync(DMOD).filter((id) => /^[a-z0-9-]{2,40}$/.test(id) && fs.existsSync(path.join(DMOD, id, 'module.json'))); } catch { return []; } };
const modulesCharges = new Map();
async function chargerModules() {
	const actifs = licenceOk() ? LIC.modulesActifs(surDisque()) : [];
	ecrireJson(path.join(D, 'modules-actifs.json'), actifs);   // Claude ne lit que les consignes des nouveautés actives
	for (const [id, m] of modulesCharges) if (!actifs.includes(id)) { try { m?.arreter?.(); } catch {} modulesCharges.delete(id); }
	for (const id of actifs) {
		if (modulesCharges.has(id)) continue;
		const f = path.join(DMOD, id, 'serveur.mjs');
		if (!fs.existsSync(f)) { modulesCharges.set(id, null); continue; }
		try { const m = await import(`file://${f.replace(/\\/g, '/')}?v=${fs.statSync(f).mtimeMs}`); modulesCharges.set(id, m.installer?.({fs, path, D, RACINE, PY, ENV_CLAUDE, execFileSync, json, lire, modifier, liste, dossier, compteDe, journal, nouvelId, corpsJson, envoyer, controleOk, routes}) || null); }
		catch (e) { journal('nouveauté impossible à charger', id, String(e)); }
	}
}
const installations = {};
function catalogue() {
	const actifs = licenceOk() ? LIC.modulesActifs(surDisque()) : [], disque = surDisque();
	const liste_ = (maj.liste?.nouveautes || []).filter((n) => n && /^[a-z0-9-]{2,40}$/.test(n.id));
	for (const id of disque) if (!liste_.some((n) => n.id === id)) { const m = json(path.join(DMOD, id, 'module.json'), {}); liste_.push({id, nom: m.nom || id, description: m.description || '', locale: true}); }
	return liste_.map((n) => ({id: n.id, nom: n.nom, description: n.description, prix: n.prix || null, image: n.image || null, achetable: !!LIC.urlAchat('nouveaute', n.variante),
		installee: disque.includes(n.id), active: actifs.includes(n.id), ...LIC.etatModule(n.id), installation: installations[n.id] || null}));
}
function installerModule(id) {
	const n = (maj.liste?.nouveautes || []).find((x) => x.id === id);
	if (!n?.paquet?.url || !n.paquet.sha256) return Promise.resolve({erreur: 'Cette nouveauté n’est pas encore disponible au téléchargement.'});
	if (installations[id]?.statut === 'en_cours') return Promise.resolve({erreur: 'Cette nouveauté s’installe déjà : encore un peu de patience.'});
	if (majEnCours()) return Promise.resolve({erreur: MAJ_OCCUPE});   // 3.34 : elle s'installera après le redémarrage
	installations[id] = {statut: 'en_cours', message: 'Téléchargement…'};
	return new Promise((ok) => { let sortie = '';
		const pr = spawn(PY, [path.join(RACINE, 'outils', 'mise_a_jour.py'), n.paquet.url, n.paquet.sha256, '--module', id], {cwd: RACINE, windowsHide: true, env: ENV_CLAUDE});
		let finie = false;
		pr.stdout.on('data', (b) => (sortie += b)); pr.stderr.on('data', (b) => (sortie += b));
		pr.on('error', (e) => { sortie += '\n' + String(e); pr.emit('close', -1); });   // 3.34 : un outil qui ne se lance pas ne fait plus tomber Clap
		pr.on('close', async (code) => { if (finie) return; finie = true; journal('installation nouveauté', id, code, sortie.slice(-300));
			installations[id] = code === 0 ? {statut: 'faite', message: 'Installée. Recharge la page pour la voir.'} : {statut: 'erreur', message: motMaj(sortie).replace('La mise à jour n’a pas marché.', 'L’installation n’a pas marché.')};
			await chargerModules(); ok(code === 0 ? {ok: true} : {erreur: installations[id].message}); }); });
}
Object.assign(routes, {
	async 'GET /api/nouveautes'(req, res) { await listeMaj(); envoyer(res, 200, JSON.stringify({nouveautes: catalogue()})); },
	async 'POST /api/nouveautes/installer'(req, res) { const {id} = await corpsJson(req); if (!LIC.etatModule(id).achetee) return envoyer(res, 403, JSON.stringify({erreur: 'Achète d’abord cette nouveauté (bouton « Je la veux »).'})); const r = await installerModule(id); envoyer(res, r.ok ? 200 : 400, JSON.stringify(r)); },
});
/** après une vérification de la licence : Pilote s'allume ou s'éteint, les nouveautés achetées s'activent, et celles qui ne
 *  sont pas encore sur l'ordinateur s'installent toutes seules (un achat fait depuis Clap n'a rien d'autre à faire) */
async function apresVerification(force) {
	const r = await LIC.verifier(force);
	await chargerAuto(); await chargerModules();
	if (licenceOk()) for (const n of catalogue()) if (n.achetee && !n.installee && !n.locale && installations[n.id]?.statut !== 'en_cours' && installations[n.id]?.statut !== 'erreur') installerModule(n.id).catch(() => {});
	if (r?.change) { journal('licence changée', r.offre_avant, '->', r.offre); listeMaj(true).catch(() => {}); }
	return r;
}
// après un achat depuis Clap (le passage à Pilote, une nouveauté) : Clap revérifie toutes les 20 s pendant 20 minutes
const attenteAchat = {fin: 0, minuterie: null};
function surveillerAchat() {
	attenteAchat.fin = Date.now() + 20 * 60e3;
	if (attenteAchat.minuterie) return;
	attenteAchat.minuterie = setInterval(async () => {
		if (Date.now() > attenteAchat.fin) { clearInterval(attenteAchat.minuterie); attenteAchat.minuterie = null; return; }
		try { const r = await apresVerification(true); if (r?.change) attenteAchat.fin = Math.min(attenteAchat.fin, Date.now() + 60e3); } catch {}
	}, 20000);
}
await chargerModules();
await apresVerification(false).catch(() => {});
const OUVERT_SANS_LICENCE = new Set(['POST /api/conditions', 'GET /api/rapport', 'GET /api/etat', 'POST /api/licence', 'POST /api/licence/liberer', 'POST /api/licence/verifier', 'GET /api/ping', 'POST /api/fenetre', 'POST /api/quitter']);
Object.assign(routes, {
	async 'POST /api/licence'(req, res) { const {email, commande, accord} = await corpsJson(req); const r = await LIC.activer(email, commande, accord); if (r.ok) { await apresVerification(false); appliquerDemarrage(); } envoyer(res, r.ok ? 200 : 400, JSON.stringify(r)); },
	// une commande faite avec une autre adresse e-mail (une nouveauté, le passage à Pilote) rejoint cette licence
	async 'POST /api/licence/commande'(req, res) { const {email, commande} = await corpsJson(req); const r = await LIC.ajouterCommande(commande, email); if (r.ok) await apresVerification(false); envoyer(res, r.ok ? 200 : 400, JSON.stringify(r)); },
	// un achat sur la boutique : l'adresse de paiement (avec l'e-mail de la licence), puis Clap guette le paiement
	async 'POST /api/acheter'(req, res) {
		const {quoi, id} = await corpsJson(req);
		const n = quoi === 'nouveaute' ? (maj.liste?.nouveautes || []).find((x) => x.id === id) : null;
		const url = quoi === 'passage' ? LIC.urlAchat('passage') : n ? LIC.urlAchat('nouveaute', n.variante) : null;
		if (!url) return envoyer(res, 400, JSON.stringify({erreur: 'Cet achat n’est pas encore disponible : réessaie plus tard.'}));
		surveillerAchat(); journal('achat ouvert', quoi, id || '');
		envoyer(res, 200, JSON.stringify({url}));
	},
	async 'POST /api/conditions'(req, res) { const {accord} = await corpsJson(req); const r = LIC.accepterConditions(accord); if (r.ok) { await chargerAuto(); await chargerModules(); } envoyer(res, r.ok ? 200 : 400, JSON.stringify(r)); },
	async 'POST /api/licence/verifier'(req, res) { await apresVerification(true); envoyer(res, 200, JSON.stringify(LIC.etat())); },
	// 3.29 : « Mes factures » (Coulisses › Aide) : une facture par commande payée, lue par le service des licences ; ce que le
	// client écrit pour être facturé reste sur son ordinateur (donnees/facture-client.json)
	async 'POST /api/factures'(req, res) {
		const r = await LIC.factures(); if (!r.ok) return envoyer(res, 400, JSON.stringify({erreur: r.erreur}));
		ecrireJson(path.join(D, 'factures.json'), {vendeur: r.vendeur, factures: r.factures, acheteur: r.acheteur, le: new Date().toISOString()});
		envoyer(res, 200, JSON.stringify({factures: r.factures.map((f) => ({numero: f.numero, commande: f.commande, date: f.date, total_ttc: f.total_ttc, titre: (f.lignes || []).map((l) => l.titre).join(', ')})),
			autres: r.autres, panne: r.panne, client: json(path.join(D, 'facture-client.json'), null), acheteur: r.acheteur}));
	},
	async 'POST /api/factures/client'(req, res) {
		const x = acheteurValide(await corpsJson(req)); if (!x.ok) return envoyer(res, 400, JSON.stringify({erreur: x.erreur}));
		ecrireJson(path.join(D, 'facture-client.json'), x.acheteur); envoyer(res, 200, JSON.stringify({client: x.acheteur}));
	},
	async 'GET /facture'(req, res, u) {
		const F = json(path.join(D, 'factures.json'), null), n = String(u.searchParams.get('n') || '');
		const f = (F?.factures || []).find((x) => x.numero === n);
		if (!f) return envoyer(res, 404, 'Facture introuvable : rouvre « Mes factures » dans Clap (Coulisses › Aide).', 'text/plain; charset=utf-8');
		const a = json(path.join(D, 'facture-client.json'), null) || {nom: F.acheteur?.nom || F.acheteur?.email || ''};
		envoyer(res, 200, pageFacture(F.vendeur, f, a), TYPES['.html']);
	},
	async 'POST /api/licence/liberer'(req, res) { const r = await LIC.liberer(); await chargerAuto(); envoyer(res, r.ok ? 200 : 400, JSON.stringify(r)); },
});

/** une requête de la page, venue de l'ordinateur (ici = "ordinateur") ou du téléphone avec le bon jeton (ici = "telephone") */
async function repondre(req, res, ici) {
	const u = new URL(req.url, 'http://x');
	try {
		if (u.pathname === '/' || u.pathname === '/index.html') return envoyer(res, 200, PAGE_LANCEE || fs.readFileSync(path.join(ICI, 'page.html')), TYPES['.html']);
		if (u.pathname === '/conditions' || u.pathname === '/conditions.html') return envoyer(res, 200, fs.readFileSync(path.join(ICI, 'conditions.html')), TYPES['.html']);
		// l'appli de l'écran d'accueil du téléphone s'ouvre par le code secret (il repose le jeton), sur Clap complet
		if (u.pathname === '/manifest.webmanifest') return envoyer(res, 200, ici === 'telephone' ? manifeste('/', 'Clap', `/t/${json(TEL, {}).jeton}/`) : manifeste('/', 'Clap'), TYPES['.webmanifest'], {'Cache-Control': 'no-cache'});
		if (u.pathname === '/choix.js') return envoyer(res, 200, fs.readFileSync(path.join(ICI, 'choix.js')), TYPES['.js']);
		if (u.pathname === '/favicon.ico') return servirFichier(req, res, path.join(ICI, 'images'), ['clap.ico'], 'max-age=86400');
		if (u.pathname === '/modules.js') return envoyer(res, 200, [...modulesCharges.keys()].map((id) => { try { return `/* ${id} */\n` + fs.readFileSync(path.join(DMOD, id, 'page.js'), 'utf8'); } catch { return ''; } }).join('\n;\n'), TYPES['.js']);
		if (u.pathname === '/qrcode.js') return envoyer(res, 200, fs.readFileSync(path.join(ICI, 'qrcode.js')), TYPES['.js']);
		if (u.pathname === '/personnage.js') return envoyer(res, 200, dessinPersonnagePage(), TYPES['.js']);
		if (u.pathname === '/argile.js') return envoyer(res, 200, sculpteurPage(), TYPES['.js']);
		if (u.pathname === '/plateau.js') return envoyer(res, 200, fs.readFileSync(path.join(ICI, 'plateau.js')), TYPES['.js']);
		// les images de la page (les styles de la mise en route) : fixes, gardées une journée par le navigateur
		if (u.pathname.startsWith('/images/')) return servirFichier(req, res, path.join(ICI, 'images'), u.pathname.slice(8).split('/').map(decodeURIComponent), 'max-age=86400');
		// les vidéos « Bien démarrer » (2.78), livrées avec Clap
		if (u.pathname.startsWith('/guide/')) return servirFichier(req, res, path.join(ICI, 'guide'), u.pathname.slice(7).split('/').map(decodeURIComponent), 'max-age=86400');
		if (u.pathname.startsWith('/polices/')) return servirFichier(req, res, path.join(RACINE, 'moteur', 'public', 'polices'), [decodeURIComponent(u.pathname.slice(9))]);
		const cleRoute = `${req.method} ${u.pathname}`;
		if (ici === 'telephone' && ACCES.ORDINATEUR_SEULEMENT.has(cleRoute)) return envoyer(res, 403, JSON.stringify({erreur: ACCES.A_FAIRE_SUR_L_ORDINATEUR}));
		// 3.29 : un client dont la licence est à revérifier (ou les conditions à accepter) peut quand même se mettre à jour : c'est
		// par la mise à jour qu'arrive une correction. Jamais sans licence du tout, ni avec une licence refusée.
		const majPermise = (cleRoute === 'GET /api/maj' || cleRoute === 'POST /api/maj') && ['a_verifier', 'conditions', 'autre_ordinateur'].includes(LIC.etat().etat);
		if (!licenceOk() && u.pathname.startsWith('/api/') && !OUVERT_SANS_LICENCE.has(cleRoute) && !majPermise) return envoyer(res, 403, JSON.stringify({erreur: 'Active d’abord ta licence Clap.'}));
		// depuis le téléphone, une décision qui dépense ou publie n'arrive que confirmée dans la page (« Oui / Non »)
		if (ici === 'telephone' && req.method === 'POST' && (cleRoute === 'POST /api/demande' || cleRoute === 'POST /api/pilote' || cleRoute === 'POST /api/publier/reessayer' || cleRoute === 'POST /api/publier/renvoyer')) {
			const brut = await corps(req); let c = {}; try { c = JSON.parse(brut.toString('utf8') || '{}'); } catch {}
			if (ACCES.confirmationManquante(cleRoute, c)) return envoyer(res, 400, JSON.stringify({erreur: ACCES.A_CONFIRMER}));
			req.corpsLu = brut;
		}
		req.ici = ici;
		const r = routes[cleRoute]; if (r) return await r(req, res, u);
		if (u.pathname.startsWith('/fichiers/')) { const [c, ...reste] = u.pathname.slice(10).split('/').map(decodeURIComponent); return servirFichier(req, res, path.join(D, 'comptes', sansDanger(c)), reste); }
		if (u.pathname.startsWith('/musiques-exemples/')) return servirFichier(req, res, path.join(RACINE, 'moteur', 'instruments', 'exemples'), [decodeURIComponent(u.pathname.slice(19))]);
		if (u.pathname.startsWith('/musiques/')) return servirFichier(req, res, path.join(RACINE, 'moteur', 'public', 'musiques'), [decodeURIComponent(u.pathname.slice(10))]);
		if (u.pathname.startsWith('/sons/')) return servirFichier(req, res, path.join(RACINE, 'moteur', 'public', 'sons'), [decodeURIComponent(u.pathname.slice(6))]);
		if (u.pathname.startsWith('/voix-gratuites/')) return servirFichier(req, res, path.join(RACINE, 'voix-gratuites'), u.pathname.slice(16).split('/').map(decodeURIComponent));
		if (u.pathname.startsWith('/perso/')) return servirFichier(req, res, path.join(D, 'musiques'), [decodeURIComponent(u.pathname.slice(7))]);
		envoyer(res, 404, 'introuvable', 'text/plain');
	} catch (err) { envoyer(res, 400, JSON.stringify({erreur: erreurClaire(err)})); }
}
const serveur = http.createServer(async (req, res) => {
	// seulement depuis cet ordinateur, sous les noms de Clap (protège des pages web qui viseraient l'ordinateur), et aucune
	// action envoyée par un autre site
	if (!HOTES.has(String(req.headers.host || '').toLowerCase())) return envoyer(res, 403, 'Adresse refusée', 'text/plain');
	if (req.method !== 'GET' && req.method !== 'HEAD' && req.headers.origin) { let o = ''; try { o = new URL(req.headers.origin).host.toLowerCase(); } catch {} if (!HOTES.has(o)) return envoyer(res, 403, JSON.stringify({erreur: 'Refusé.'})); }
	return repondre(req, res, 'ordinateur');
}).on('error', (e) => {
	// Clap tourne déjà : on rouvre seulement sa fenêtre (jamais un deuxième serveur)
	if (e.code === 'EADDRINUSE') { console.log('Clap est déjà ouvert : ' + ADRESSE); if (CHEF && !SANS_FENETRE) fetch(`http://127.0.0.1:${PORT}/api/fenetre`, {method: 'POST'}).catch(() => ouvrirNavigateur()); setTimeout(() => process.exit(0), 1500); }
	// 3.29 : toute autre erreur arrête Clap avec un code d'erreur (avant, le programme restait en vie sans rien servir, et l'icône
	// de Clap croyait qu'il démarrait encore)
	else { console.log('Clap ne peut pas démarrer : ' + e.message); journal('Clap ne peut pas démarrer :', String(e)); setTimeout(() => process.exit(1), 500); }
}).listen(PORT, '127.0.0.1', () => {
	pret = true;
	arretImprevu();
	try { fs.writeFileSync(EN_MARCHE, JSON.stringify({pid: process.pid, depuis: new Date().toISOString(), version: versionClap()})); } catch {}
	nettoyerTours();
	voixClapAJourPartout();
	// ce qu'une nouvelle version fabrique ou installe en plus de l'installation d'origine (sons d'ambiance, Pillow), en arrière-plan ;
	// puis le moteur vidéo est contrôlé (et réparé si besoin), à chaque démarrage : rapide quand rien n'a changé
	moteur.travail = 'reparation'; moteur.depuis = new Date().toISOString();
	// une voix gratuite VoxCPM2 (2.81 à 2.89) : Qwen s'installe tout seul, gratuitement, à la place (2.90). Les voix déjà faites
	// restent telles quelles : Qwen les imite. VoxCPM2 est retiré du disque une fois la première phrase de Qwen réussie.
	setTimeout(() => lireMaterielVoix().then(() => { if (reprendreInstallations()) return; if (voixLibreAncienne() && !materielVoix?.impossible) installerVoixLibre(); else if (reprendreVoixCarte()) return; else installerCosy(); }), 4000);
	let demarre = false; const moteurDemarrage = () => { if (demarre) return; demarre = true; moteur.demarre = true; if (!reparationEnCours) moteur.travail = null; lancerReparation({force: true}); };
	// 3.29 : 30 minutes au plus pour finir une mise à jour au démarrage (avant, un outil figé laissait « Je prépare le moteur
	// vidéo » pour toujours : aucune voix, aucun montage, aucun contrôle)
	try { const pc = spawn(PY, [path.join(RACINE, 'outils', 'mise_a_jour.py'), '--completer'], {cwd: RACINE, windowsHide: true, env: ENV_CLAUDE, stdio: 'ignore'}).on('error', moteurDemarrage).on('close', moteurDemarrage);
		setTimeout(() => { if (!demarre) { journal('fin de mise à jour au démarrage trop longue : arrêtée, je passe au moteur'); tuer(pc); moteurDemarrage(); } }, 30 * 60000).unref?.(); } catch { moteurDemarrage(); }
	setInterval(() => surveillerVersion(), 20000).unref?.();
	if (CHEF) {
		console.log('');
		console.log('  Clap est ouvert : ' + ADRESSE + '  (secours : ' + SECOURS + ')');
		console.log('  Il travaille en arrière-plan. Pour l’arrêter : « Quitter Clap », dans Coulisses › Aide.');
		console.log('');
		if (!SANS_FENETRE) ouvrirNavigateur();
		// 3.34 : l'outil Claude : ses restes rangés avant tout travail, puis sa version regardée après le démarrage et quatre fois par jour
		try { outilClaude.ranger(); } catch {}
		const tourOutil = () => outilClaude.verifier().then((r) => { setTimeout(tourOutil, r === 'attend' ? 60000 : 6 * 3600e3).unref?.(); });
		setTimeout(tourOutil, 3 * 60000).unref?.();
		boucleChef();
		try { if (fs.existsSync(path.join(D, 'cle-elevenlabs.txt')) || process.env.ELEVENLABS_API_KEY) lancerCourt([path.join(RACINE, 'outils', 'voix.py'), '--credits']); } catch {}
	} else console.log(`Clap est ouvert : ${ADRESSE}`);
	appliquerDemarrage();
});

// ——— la fenêtre de Clap : Edge ou Chrome en mode « application » (sans barre d'adresse, avec l'icône de Clap), un profil à lui
// (systeme/fenetre : la fenêtre garde sa taille, sans les onglets de l'utilisateur) ; sinon le navigateur habituel ———
const existe = (f) => { try { return fs.statSync(f).isFile(); } catch { return false; } };
function navigateurApp() {
	const env = process.env, C = [];
	if (WIN) {
		const bases = [env['ProgramFiles(x86)'], env.ProgramFiles, env.LOCALAPPDATA].filter(Boolean);
		for (const b of bases) C.push(path.join(b, 'Microsoft', 'Edge', 'Application', 'msedge.exe'));
		for (const b of bases) C.push(path.join(b, 'Google', 'Chrome', 'Application', 'chrome.exe'));
	} else if (process.platform === 'darwin') {
		for (const a of ['Google Chrome', 'Microsoft Edge', 'Chromium', 'Brave Browser']) for (const d of ['/Applications', path.join(os.homedir(), 'Applications')]) C.push(path.join(d, `${a}.app`, 'Contents', 'MacOS', a));
	} else for (const n of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser']) for (const d of String(env.PATH || '').split(path.delimiter)) if (d) C.push(path.join(d, n));
	return C.find(existe) || null;
}
function ouvrirNavigateur() {
	if (process.env.CLAP_SANS_FENETRE) return;
	// Windows, depuis 2.37 : la fenêtre à elle de Clap (Clap.exe, construite à l'installation par lanceurs\fenetre.ps1),
	// avec son icône dans la barre des tâches et à l'épingle. Elle n'ouvre jamais une deuxième fenêtre : elle ramène la sienne.
	const fenetre = path.join(RACINE, 'systeme', 'fenetre-clap', 'Clap.exe');
	if (WIN && existe(fenetre)) {
		try { spawn(fenetre, [], {detached: true, stdio: 'ignore', cwd: RACINE}).on('error', () => ouvrirEdge()).unref(); return; } catch {}
	}
	ouvrirEdge();
}
function ouvrirEdge() {
	const b = navigateurApp();
	if (b) {
		try {
			const profil = path.join(RACINE, 'systeme', 'fenetre'); fs.mkdirSync(profil, {recursive: true});
			spawn(b, [`--app=${ADRESSE}`, `--user-data-dir=${profil}`, '--no-first-run', '--no-default-browser-check', '--window-size=1280,860', '--class=Clap'],
				{detached: true, stdio: 'ignore'}).on('error', () => ouvrirDefaut()).unref();
			return;
		} catch {}
	}
	ouvrirDefaut();
}
/** le navigateur habituel, à l'adresse de secours (Safari, par exemple, ne connaît pas toujours clap.localhost) */
function ouvrirDefaut() {
	try { if (WIN) spawn('cmd', ['/c', 'start', '', SECOURS], {detached: true, stdio: 'ignore', windowsHide: true}).unref();
		else spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [SECOURS], {detached: true, stdio: 'ignore'}).on('error', () => {}).unref(); } catch {}
}

// ——— « Démarrer Clap avec l'ordinateur » (Coulisses › Aide) : en arrière-plan, sans ouvrir la fenêtre. Coché par défaut avec
// Clap Pilote (Pilote ne travaille que si Clap tourne), décoché avec Clap Créateur. Windows : un raccourci dans le dossier
// Démarrage de l'utilisateur ; Mac : un LaunchAgent de l'utilisateur ; Linux : ~/.config/autostart. Aucun droit d'administrateur.
const FDEM = path.join(D, 'demarrage.json');
const LANCEUR_SH = path.join(RACINE, 'lanceurs', 'lanceur.sh'), LANCEUR_PS1 = path.join(RACINE, 'lanceurs', 'lanceur.ps1');
function entreeDemarrage() {
	const h = os.homedir();
	if (WIN) return path.join(process.env.APPDATA || path.join(h, 'AppData', 'Roaming'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', 'Clap.lnk');
	if (process.platform === 'darwin') return path.join(h, 'Library', 'LaunchAgents', 'local.clap.atelier.plist');
	return path.join(process.env.XDG_CONFIG_HOME || path.join(h, '.config'), 'autostart', 'clap.desktop');
}
const demarrageVoulu = () => { const d = json(FDEM, {}); return d.choisi ? !!d.actif : LIC.etat().etat === 'ok' && LIC.etat().offre === 'pilote'; };
/** Avant d'allumer Pilote (Clap fait tout seul : idées, écriture, voix payée dans le plafond, montage, publication) : ce qui
 *  doit être réglé (obligatoire) et ce qui est conseillé. La page en fait sa fenêtre « Préparer Pilote » ; POST /api/pilote
 *  refuse d'allumer tant qu'une ligne obligatoire manque. */
function pilotePret(c, e = lire(c)) {
	const cleEL = !!process.env.ELEVENLABS_API_KEY || fs.existsSync(path.join(D, 'cle-elevenlabs.txt'));
	const H = e.horaires || {}, heures = (H.heures || []).filter(Boolean), pa = e.publication_auto || {};
	const reseaux = pa.actif && pa.service === 'postforme' ? (pa.comptes || []).map((a) => ({platform: a.platform, nom: a.nom || ''})) : [];
	const dem = etatDemarrage(), al = (() => { try { return ALERTES.etat() || {}; } catch { return {}; } })();
	const L = [
		{id: 'chaine', obligatoire: true, ok: !!e.lancee, titre: 'Ta chaîne est lancée', detail: 'Termine la mise en route (« Tourner ma chaîne »).', aller: 'plateau'},
		{id: 'ia', obligatoire: true, ok: !!chef.actif && chef.connecte === true, titre: 'Ton abonnement d’IA est relié', detail: chef.actif ? 'Clique « Relier mon compte Claude », en haut de la page.' : 'Ouvre Clap avec son icône : Pilote ne travaille que dans ce cas.', aller: 'plateau'},
		voixGratuite(c) ? {id: 'voix', obligatoire: true, ok: voixDeLaChainePrete(c), titre: 'Ta voix gratuite est installée', detail: 'Coulisses › Tes vidéos › La voix › « Installer la voix gratuite ».', aller: 'coulisses/videos'}
			: {id: 'voix', obligatoire: true, ok: cleEL, titre: 'Ta clé ElevenLabs est enregistrée', detail: 'Colle-la dans Coulisses › Argent et clés : c’est elle qui paie les voix. Ou prends une voix gratuite : Coulisses › Tes vidéos › La voix.', aller: 'coulisses/argent'},
		{id: 'moteur', obligatoire: true, ok: moteurPret(), titre: 'Le moteur vidéo est prêt', detail: 'Coulisses › Aide › « Vérifier et réparer le moteur vidéo ».', aller: 'coulisses/aide'},
		{id: 'programme', obligatoire: true, ok: heures.length > 0, titre: 'Tes heures de publication sont choisies', detail: 'Ouvre le Programme et clique « Préparer mon programme ».', aller: 'programme'},
		{id: 'reseaux', obligatoire: false, ok: reseaux.length > 0, titre: 'Tes réseaux sont reliés', detail: 'Sans eux, je prépare tout, mais c’est toi qui publies. Coulisses › Diffusion.', aller: 'coulisses/diffusion'},
		{id: 'alertes', obligatoire: false, ok: !!al.actif, titre: 'Les alertes arrivent sur ton téléphone', detail: 'Pour savoir tout de suite si quelque chose bloque. Coulisses › Diffusion.', aller: 'coulisses/diffusion'},
		{id: 'demarrage', obligatoire: false, ok: !!dem.actif, titre: 'Clap démarre avec l’ordinateur', detail: 'Pilote ne travaille que si Clap est ouvert et l’ordinateur allumé. Coulisses › Aide.', aller: 'coulisses/aide'},
	];
	return {lignes: L, pret: L.every((x) => !x.obligatoire || x.ok), manque: L.filter((x) => x.obligatoire && !x.ok).map((x) => x.titre),
		par_jour: Number(H.par_jour) || heures.length || 1, heures, reseaux, credits: e.credits || json(path.join(D, 'credits.json'), null), voix_gratuite: voixGratuite(c)};
}
const SUPPORT = 'shortsclap@gmail.com';
function anonyme(s) {
	let x = String(s || '');
	const home = os.homedir(), user = (() => { try { return os.userInfo().username; } catch { return ''; } })();
	if (home) x = x.split(home).join('~');
	if (user && user.length > 2) x = x.replace(new RegExp(user.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '…');
	return x.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[e-mail]').replace(/\b(sk|px|pk|key|clap)[_-][A-Za-z0-9_-]{6,}/gi, '[clé]').replace(/\b[A-Za-z0-9_-]{28,}\b/g, '[…]');
}
function rapportSupport() {
	const L = LIC.etat ? LIC.etat() : {}, m = resultatMoteur() || {}, l = liste();
	const erreurs = [];
	// 2.94 : aussi la création de voix ratée et les vidéos arrêtées au contrôle (avant, le rapport disait « Aucune erreur récente »
	// pendant que le client lisait « Je n'ai pas réussi à créer cette voix »)
	for (const c of l.comptes) {
		const e = lire(c.id);
		for (const d of e.demandes || []) if (d.statut === 'erreur') erreurs.push(d);
		const A = e.voix_atelier;
		if (A?.etat === 'erreur' && (A.erreurs || []).length) erreurs.push({quand: A.fin || A.quand, type: 'création de voix', reponse: A.erreurs[0]});
		for (const v of Object.values(e.videos || {})) {
			const k = v.controle;
			if (k && ['erreur', 'bloquee'].includes(k.statut)) erreurs.push({quand: k.depuis || '', type: 'contrôle ' + v.id, reponse: k.statut + (k.resume ? ' : ' + k.resume : '')});
		}
	}
	erreurs.sort((a, b) => String(b.quand).localeCompare(String(a.quand)));
	const queue = (f, n) => { try { return fs.readFileSync(f, 'utf8').trim().split('\n').slice(-n).map((x) => x.slice(0, 160)); } catch { return []; } };
	const pp = l.comptes[0] ? pilotePret(l.comptes[0].id) : null;
	const lignes = [
		`Clap ${versionClap()} (${L.etat === 'ok' ? 'Clap ' + (L.offre === 'pilote' ? 'Pilote' : 'Créateur') : 'licence : ' + (L.etat || 'aucune')}) · ${WIN ? 'Windows' : process.platform === 'darwin' ? 'Mac' : 'Linux'} ${os.release()} · ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`,
		`Moteur vidéo : ${m.ok ? 'prêt' : 'pas prêt' + (m.manque?.length ? ' (' + m.manque.join(', ') + ')' : '')} · Abonnement d'IA relié : ${chef.connecte === true ? 'oui' : chef.actif ? 'non' : 'Clap ouvert sans son icône'}${outilClaude.suivi.version ? ` · outil ${outilClaude.suivi.version}` : ''}`,
		`Clé ElevenLabs : ${process.env.ELEVENLABS_API_KEY || fs.existsSync(path.join(D, 'cle-elevenlabs.txt')) ? 'oui' : 'non'} · Voix gratuite : ${(() => { const v = etatVoixLibre(); const det = json(FICHIER_VOIX_LIBRE, {}).detail; return v.etat + (v.modele ? ', ' + String(v.modele).split('/').pop() : '') + (v.appareil ? ', ' + v.appareil : '') + (v.carte?.nom ? ', ' + v.carte.nom + (v.carte.calcul ? ' (génération ' + v.carte.calcul + ')' : '') : '') + (v.ram_go ? ', ' + v.ram_go + ' Go de mémoire' : '') + (v.vitesse ? ', ' + v.vitesse + ' s/s' : '') + (v.raison_impossible ? ', impossible : ' + v.raison_impossible : '') + (v.trop_lente ? ', essai trop lent' : '') + (v.carte_a_reessayer ? ', carte à réessayer' : '') + (v.modal?.reliee ? ', Modal relié' : v.modal?.etat === 'erreur' ? ', Modal en erreur' : '') + (v.etat === 'erreur' && det ? ' (' + anonyme(det).slice(-300) + ')' : ''); })()} · Chaînes : ${l.comptes.length}${pp ? ' · Pilote prêt : ' + (pp.pret ? 'oui' : 'non (' + pp.manque.join(' ; ') + ')') : ''}`,
		erreurs.length ? 'Dernières erreurs :' : 'Aucune erreur récente.',
		...erreurs.slice(0, 4).map((d) => `- ${String(d.quand || '').slice(0, 16).replace('T', ' ')} ${d.type} : ${String(d.reponse || '').slice(0, 220)}`),
		// 3.29 : quand la voix gratuite ne s'installe pas, la fin de son essai (ce que l'ordinateur a répondu) part avec le rapport
		...(json(FICHIER_VOIX_LIBRE, {}).etat === 'erreur' ? ((q) => q.length ? ['Essai de la voix :', ...q] : [])(queue(path.join(D, 'voix-libre-essai.log'), 2)) : []),
		'Journal (dernières lignes) :', ...queue(JOURNAL, 10), ...queue(path.join(D, 'fenetre.log'), 3),
	];
	return anonyme(lignes.join('\n')).slice(0, 1700);
}
function etatDemarrage() { const d = json(FDEM, {}); return {actif: existe(entreeDemarrage()), voulu: demarrageVoulu(), choisi: !!d.choisi}; }
const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
async function ecrireDemarrage(oui) {
	const f = entreeDemarrage();
	if (!oui) { try { fs.rmSync(f, {force: true}); } catch {} return; }
	fs.mkdirSync(path.dirname(f), {recursive: true});
	if (WIN) {
		// un raccourci Windows (.lnk) qui lance Clap caché (PowerShell sans fenêtre, réduit) : fait par PowerShell, les chemins
		// passent par l'environnement (espaces, accents)
		const ps = '$s=(New-Object -ComObject WScript.Shell).CreateShortcut($env:CLAP_LNK);$s.TargetPath=(Join-Path $env:SystemRoot "System32\\WindowsPowerShell\\v1.0\\powershell.exe");$s.Arguments=\'-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "\'+$env:CLAP_PS1+\'" -Cache -Fond\';$s.WorkingDirectory=$env:CLAP_RACINE;$s.IconLocation=$env:CLAP_ICONE;$s.WindowStyle=7;$s.Description="Clap";$s.Save()';
		await attendreOutil('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', ps], {timeout: 60000,
			env: {...process.env, CLAP_LNK: f, CLAP_PS1: LANCEUR_PS1, CLAP_RACINE: RACINE, CLAP_ICONE: path.join(ICI, 'images', 'clap.ico')}});
	} else if (process.platform === 'darwin') {
		fs.writeFileSync(f, `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict>\n<key>Label</key><string>local.clap.atelier</string>\n<key>ProgramArguments</key><array><string>/bin/bash</string><string>${xml(LANCEUR_SH)}</string><string>--fond</string></array>\n<key>RunAtLoad</key><true/>\n<key>AbandonProcessGroup</key><true/>\n<key>ProcessType</key><string>Interactive</string>\n</dict></plist>\n`);
	} else fs.writeFileSync(f, `[Desktop Entry]\nType=Application\nName=Clap\nExec=/bin/bash "${LANCEUR_SH}" --fond\nIcon=${path.join(ICI, 'images', 'clap-192.png')}\nX-GNOME-Autostart-enabled=true\nNoDisplay=true\n`);
}
/** au démarrage du serveur, et quand la licence change : l'entrée suit le choix (ou le défaut de l'offre) */
async function appliquerDemarrage() {
	try { const v = demarrageVoulu(); if (v !== existe(entreeDemarrage())) { await ecrireDemarrage(v); journal('démarrage avec l’ordinateur :', v ? 'oui' : 'non'); }
		// 3.29 (Mac) : l'ancienne entrée lançait Clap comme un travail de fond, que macOS bride (cœurs lents, disque ralenti) : les
		// montages et la voix gratuite duraient bien plus longtemps quand Clap démarrait avec l'ordinateur. Elle est réécrite une fois.
		else if (v && process.platform === 'darwin' && /<key>ProcessType<\/key><string>Background<\/string>/.test(fs.readFileSync(entreeDemarrage(), 'utf8'))) { await ecrireDemarrage(true); journal('démarrage avec l’ordinateur : entrée remise à jour'); } }
	catch (e) { journal('démarrage avec l’ordinateur impossible :', String(e)); }
}

// ——— la connexion au compte Claude, guidée depuis la page : « claude auth login » en coulisses ; le navigateur s'ouvre sur la page
// de Claude, l'utilisateur clique « Autoriser » ; si Claude lui montre un code, il le colle dans la page ———
const connexion = {p: null, url: null, etat: null, depuis: null, sortie: ''};
const etatConnexion = () => ({en_cours: !!connexion.p, url: connexion.url, etat: connexion.etat, depuis: connexion.depuis});
function lancerConnexion() {
	if (connexion.p) return;
	Object.assign(connexion, {url: null, etat: 'en_cours', depuis: new Date().toISOString(), sortie: ''});
	const p = lancer('claude', ['auth', 'login', '--claudeai']); connexion.p = p;
	const lire_ = (b) => { connexion.sortie = (connexion.sortie + b).slice(-4000); const m = connexion.sortie.match(/https:\/\/\S+/); if (m) connexion.url = m[0]; };
	p.stdout.on('data', lire_); p.stderr.on('data', lire_); p.stdin.on('error', () => {});
	const limite = setTimeout(() => tuer(p), 15 * 60000);
	const fin = async () => { clearTimeout(limite); if (connexion.p !== p) return; connexion.p = null; chef.connecte = await connecte(); if (chef.connecte) chef.relier = false; connexion.etat = chef.connecte ? 'ok' : 'echec';
		journal('connexion au compte Claude :', connexion.etat, connexion.etat === 'echec' ? connexion.sortie.slice(-300) : ''); };
	p.on('error', fin); p.on('close', fin);
}

// ——— « Quitter Clap » : le chef s'arrête (la demande en cours reprendra à la prochaine ouverture), puis le serveur ———
function quitter() {
	if (chef.arret) return; chef.arret = true; journal('Clap quitté depuis la page');
	// 3.29 : une voix payée en train d'arriver d'ElevenLabs n'est jamais coupée (elle était payée, perdue, puis repayée à la
	// réouverture) : Clap attend qu'elle soit rangée sur le disque, 60 secondes au plus, avant de s'arrêter ; le reste s'arrête tout de suite
	const paye = (x) => !!(x.travail?.id && paiementEnCours(x.travail.id));
	const couper = (tous) => { for (const x of chef.postes.values()) if (x.processus && (tous || !paye(x))) tuer(x.processus); };
	couper(false);
	for (const p of chef.juges || []) tuer(p);   // les juges (accroches, clarté, vrai début) n'ont pas de poste
	if (connexion.p) tuer(connexion.p);
	const finir = () => { couper(true); try { serveur.close(); } catch {} try { fermerTel(); } catch {} setTimeout(() => process.exit(0), 2500); };
	if (![...chef.postes.values()].some(paye)) return finir();
	journal('Clap quitté : j’attends la fin d’une voix payée avant de m’arrêter');
	const t0 = Date.now(), i = setInterval(() => { if (![...chef.postes.values()].some(paye) || Date.now() - t0 > 60000) { clearInterval(i); finir(); } }, 1000);
}
Object.assign(routes, {
	// « Écrire au support » : un court rapport pour aider, sans rien de personnel (ni clé, ni e-mail, ni nom d'utilisateur de
	// l'ordinateur) ; le client le voit avant de l'envoyer
	async 'GET /api/rapport'(req, res) { envoyer(res, 200, JSON.stringify({adresse: SUPPORT, rapport: rapportSupport()})); },
	async 'GET /api/ping'(req, res) { envoyer(res, 200, JSON.stringify({clap: true, version: versionClap(), lancee: VERSION_LANCEE})); },
	// l'icône de Clap, alors qu'il tourne déjà : rouvrir seulement la fenêtre
	async 'POST /api/fenetre'(req, res) { ouvrirNavigateur(); envoyer(res, 200, '{}'); },
	async 'POST /api/quitter'(req, res) { envoyer(res, 200, JSON.stringify({ok: true, travail: chef.postes.size > 0})); setTimeout(quitter, 200); },
	async 'POST /api/demarrage'(req, res) {
		const {actif} = await corpsJson(req);
		try { ecrireJson(FDEM, {choisi: true, actif: !!actif}); await ecrireDemarrage(!!actif); } catch (e) { return envoyer(res, 400, JSON.stringify({erreur: 'Je n’ai pas pu régler le démarrage : ' + String(e.message || e).slice(0, 200)})); }
		envoyer(res, 200, JSON.stringify(etatDemarrage()));
	},
	async 'POST /api/claude/connexion'(req, res) { lancerConnexion(); setTimeout(() => envoyer(res, 200, JSON.stringify(etatConnexion())), 1500); },
	async 'POST /api/claude/code'(req, res) {
		const {code} = await corpsJson(req); const c = String(code || '').trim();
		if (!connexion.p) return envoyer(res, 400, JSON.stringify({erreur: 'Clique d’abord « Relier mon compte Claude ».'}));
		if (!/^[\w#.~-]{6,400}$/.test(c)) return envoyer(res, 400, JSON.stringify({erreur: 'Ça ne ressemble pas au code de Claude : copie-le en entier.'}));
		connexion.p.stdin.write(c + '\n'); envoyer(res, 200, JSON.stringify(etatConnexion()));
	},
});
