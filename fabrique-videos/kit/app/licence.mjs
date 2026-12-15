// La licence de Clap, vérifiée par le service des licences du vendeur (vendeur/licences/service.js), qui lit les commandes de
// sa boutique Shopify. Le client active Clap avec son adresse e-mail et son numéro de commande : aucune clé à recopier.
// - Sans le fichier app/licence-config.json (la copie du vendeur, hors paquet), aucune licence n'est demandée.
// - Une commande de Clap = un acheteur, sur 2 ordinateurs (le service les compte ; une place inutilisée depuis 30 jours est
//   reprise toute seule). L'activation est liée à cet ordinateur : un dossier Clap copié ailleurs redemande l'activation.
// - Vérification au démarrage puis une fois par jour ; sans Internet, Clap continue 21 jours. Une commande remboursée ou annulée
//   bloque Clap (les vidéos déjà faites restent sur l'ordinateur).
// - Le passage à Pilote et les nouveautés s'achètent sur la boutique depuis Clap (urlAchat) : la vérification suivante les voit.
// - licence-config.json ne contient que l'EMPREINTE de chaque offre ; son secret, donné par le service à une licence active,
//   est rangé scellé à cet ordinateur (« sceau ») : c'est lui qui ouvre les recettes (app/coffre.mjs). Pareil pour chaque nouveauté.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {cleOffre, empreinteOffre, sceller1, desceller1} from './coffre.mjs';

const JOUR = 864e5;
// Les conditions de vente et d'utilisation (app/conditions.html) : acceptées à l'activation, avec leur version et la date. Si on
// change un jour les conditions, on change CONDITIONS : chaque Clap activé redemande une fois d'accepter la nouvelle version.
export const CONDITIONS = '2026-12-01', CONDITIONS_PREMIERE = '2026-12-01';
const conditionsAcceptees = (L) => (L?.conditions?.version || (L?.licence ? CONDITIONS_PREMIERE : null));
const HORS_LIGNE = 'Clap n’arrive pas à joindre le service de licence : vérifie ta connexion à Internet.';
// 3.29 : un ordinateur qui refuse le certificat du service (antivirus ou réseau d'entreprise qui inspecte les connexions, date de
// l'ordinateur fausse) lisait « vérifie ta connexion à Internet » alors qu'Internet marchait : la raison est dite, et notée au journal
const CERTIFICAT = 'Cet ordinateur refuse la connexion sécurisée vers le service de licence de Clap (certificat refusé) : ce n’est pas ta connexion à Internet. Vérifie que la date et l’heure de l’ordinateur sont justes, puis réessaie ; si un antivirus ou le réseau de ton travail surveille les connexions, écris-nous à shortsclap@gmail.com.';
const CODES_CERTIFICAT = /CERT|SELF_SIGNED|UNABLE_TO_VERIFY|UNABLE_TO_GET_(ISSUER|CRL)|ERR_TLS|ERR_SSL/;
/** pourquoi un appel n'a pas abouti : {genre: 'certificat' | 'reseau', code} ; le code (ENOTFOUND, CERT_HAS_EXPIRED,
 *  TimeoutError…) va au journal du support, jamais au client */
export function raisonEchec(e) {
	const c = e?.cause, code = String(c?.code || c?.errors?.[0]?.code || c?.cause?.code || e?.code || c?.name || e?.name || 'inconnue').replace(/[^\w.-]/g, '').slice(0, 60);
	return {genre: CODES_CERTIFICAT.test(code) ? 'certificat' : 'reseau', code};
}
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || '').trim());
const numero = (c) => { const m = String(c || '').match(/\d{3,12}/); return m ? m[0] : null; };

export function creerLicence({RACINE, D, json, ecrireJson, journal}) {
	const CONFIG = json(path.join(RACINE, 'app', 'licence-config.json'), null);
	const F = path.join(D, 'licence.json');
	const API = String(process.env.CLAP_LICENCE_API || CONFIG?.service || '').replace(/\/$/, '');
	const utilisateur = () => { try { return os.userInfo().username; } catch { return ''; } };
	// l'empreinte d'avant 2.94 : elle mêlait le nom de l'ordinateur et l'adresse de la première carte réseau allumée. Elle changeait
	// quand le Wi-Fi était coupé, sur un autre réseau (adresses Wi-Fi « aléatoires » de Windows 11 et du Mac), avec une station
	// d'accueil ou un VPN : Clap se croyait copié et se bloquait. Elle ne sert plus qu'à reconnaître une ancienne activation.
	const mac = () => { for (const l of Object.values(os.networkInterfaces())) for (const a of l || []) if (!a.internal && a.mac && a.mac !== '00:00:00:00:00:00') return a.mac; return ''; };
	const ancienne = () => crypto.createHash('sha256').update([os.hostname(), os.platform(), os.arch(), utilisateur(), mac()].join('|')).digest('hex').slice(0, 24);
	// 2.94 : l'identifiant fixe de la machine, donné par le système (il ne change ni avec le réseau ni avec le nom de l'ordinateur)
	// une lecture ratée (démarrage lent de l'ordinateur) n'est jamais gardée : elle est refaite 30 s plus tard, sinon Clap se croirait
	// copié jusqu'à son redémarrage
	let idMachine = '', essaiMachine = 0;
	const machine = () => {
		if (idMachine || Date.now() - essaiMachine < 30000) return idMachine;
		essaiMachine = Date.now();
		try {
			if (process.platform === 'win32') idMachine = (/MachineGuid\s+REG_SZ\s+([0-9a-f-]{20,})/i.exec(execFileSync('reg', ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid', '/reg:64'], {windowsHide: true, encoding: 'utf8', timeout: 10000})) || [])[1] || '';
			else if (process.platform === 'darwin') idMachine = (/"IOPlatformUUID"\s*=\s*"([^"]+)"/.exec(execFileSync('ioreg', ['-rd1', '-c', 'IOPlatformExpertDevice'], {encoding: 'utf8', timeout: 10000})) || [])[1] || '';
			else for (const f of ['/etc/machine-id', '/var/lib/dbus/machine-id']) { try { idMachine = fs.readFileSync(f, 'utf8').trim(); if (idMachine) break; } catch {} }
		} catch {}
		return idMachine;
	};
	const empreinteDe = (m) => (m ? crypto.createHash('sha256').update(['clap-2', os.platform(), utilisateur(), m.toLowerCase()].join('|')).digest('hex').slice(0, 24) : ancienne());
	const empreinte = () => empreinteDe(machine());
	// l'identifiant de cet ordinateur auprès du service des licences : celui envoyé à l'activation (une ancienne activation garde
	// son ancienne empreinte, pour ne pas prendre une seconde place)
	const idService = (L) => L?.ordinateur || L?.empreinte;
	/** une activation d'avant 2.94 passe à l'empreinte fixe : sans Internet si l'ancienne empreinte est encore la même (on rouvre
	 * ses secrets et on les rescelle), sinon à la vérification suivante avec Internet (le service les redonne) */
	function migrer(L) {
		// 3.29 : une activation faite (avant 3.29) pendant que l'identifiant fixe ne se lisait pas porte « v2 » avec l'ancienne
		// empreinte : elle restait « copié depuis un autre ordinateur » pour toujours. Elle passe ici aussi : une vraie empreinte
		// fixe n'est jamais égale à l'ancienne empreinte de cet ordinateur, donc rien d'autre ne change.
		if (!L?.licence || L.empreinte === empreinte()) return L;
		if (L.empreinte !== ancienne()) return L;
		const s = L.sceau ? desceller1(L.sceau, L.empreinte) : null; if (L.sceau && !s) return L;
		const M = {};
		for (const [id, x] of Object.entries(L.modules || {})) { const y = desceller1(x?.sceau, L.empreinte); if (y) M[id] = {sceau: sceller1(y, empreinte())}; }
		L.ordinateur = L.empreinte; L.empreinte = empreinte(); L.v2 = true; if (s) L.sceau = sceller1(s, L.empreinte); L.modules = M;
		try { ecrireJson(F, L); journal('licence : empreinte fixe de l’ordinateur'); } catch {}
		return L;
	}
	// l'offre d'un secret reçu du service : par son empreinte, rangée dans licence-config.json
	const offreDe = (s) => { if (!s) return null; const e = empreinteOffre(s), O = CONFIG?.offres || {}; return O.pilote === e ? 'pilote' : O.createur === e ? 'createur' : null; };
	async function service(action, corps) {
		const r = await fetch(`${API}/${action}`, {method: 'POST', headers: {'Content-Type': 'application/json', Accept: 'application/json'}, body: JSON.stringify(corps), signal: AbortSignal.timeout(20000)});
		return {r, j: await r.json().catch(() => ({}))};
	}
	// la dernière vérification qui n'a pas abouti, gardée en mémoire : {genre: 'certificat' | 'reseau' | 'service', code}
	let dernierEchec = null;
	/** note au journal pourquoi le service n'a pas répondu (l'action et le code seulement : jamais l'adresse e-mail, la commande
	 *  ni la licence) et rend la phrase pour le client */
	let dernierJournal = {cle: '', t: 0};
	function echecAppel(action, e) {
		const x = raisonEchec(e), cle = `${action} ${x.genre} ${x.code}`;
		// une ligne par raison et par heure : sans Internet, la vérification revient souvent (toutes les 20 s après un achat)
		if (cle !== dernierJournal.cle || Date.now() - dernierJournal.t > 3600e3) { dernierJournal = {cle, t: Date.now()}; try { journal('licence : service injoignable', action, x.genre, x.code); } catch {} }
		return {...x, erreur: x.genre === 'certificat' ? CERTIFICAT : HORS_LIGNE};
	}
	const lireL = () => migrer(json(F, null));
	const nomOrdi = () => `${os.hostname()} (${os.platform() === 'win32' ? 'Windows' : os.platform() === 'darwin' ? 'Mac' : 'Linux'})`.slice(0, 60);
	/** range la réponse du service : l'offre, son secret scellé, les nouveautés achetées (chacune avec son secret scellé) */
	function ranger(L, j, ici = empreinte()) {
		const offre = offreDe(j.secret);
		if (!offre) return false;
		// « ici » : l'empreinte lue une seule fois par celui qui appelle (les secrets sont scellés à celle qui est rangée)
		L.offre = offre; L.sceau = sceller1(j.secret, ici); L.email = j.email || L.email; L.nom = j.nom || L.nom || null;
		const M = {};
		for (const [id, s] of Object.entries(j.nouveautes || {})) if (/^[a-z0-9-]{2,40}$/.test(id) && s) M[id] = {sceau: sceller1(s, ici)};
		L.modules = M; L.verifiee_le = new Date().toISOString(); L.revoquee = false; delete L.message;
		return true;
	}

	/** l'adresse d'un achat sur la boutique, l'adresse e-mail de la licence déjà remplie (Shopify relie l'achat au même client) */
	function urlAchat(quoi, variante) {
		const v = quoi === 'passage' ? CONFIG?.variantes?.passage : variante;
		if (!CONFIG?.boutique || !/^\d{4,20}$/.test(String(v || ''))) return null;
		const L = lireL(), u = new URL(`/cart/${v}:1`, CONFIG.boutique);
		if (L?.email) u.searchParams.set('checkout[email]', L.email);
		return u.toString();
	}
	/** l'état de la licence */
	function etat() {
		if (!CONFIG) return {requise: false, etat: 'ok', offre: fs.existsSync(path.join(RACINE, 'app', 'auto.mjs')) ? 'pilote' : 'createur', conditions_version: CONDITIONS};
		const paquet = CONFIG.paquet || 'pilote', achat = {url_achat: CONFIG.url_achat || null, passage_possible: !!urlAchat('passage')};
		const L = lireL();
		if (!L?.licence) return {requise: true, etat: 'absente', paquet, conditions_version: CONDITIONS, ...achat};
		const qui = {email: L.email || null, nom: L.nom || null, offre: L.offre, paquet, commande: L.licence, conditions_version: CONDITIONS, conditions_le: L.conditions?.date || null, ...achat};
		if (L.empreinte !== empreinte()) return {requise: true, etat: 'autre_ordinateur', ...qui, message: 'Ce Clap a été copié depuis un autre ordinateur : active-le ici avec ton adresse e-mail et ton numéro de commande.'};
		if (L.revoquee) return {requise: true, etat: 'refusee', ...qui, message: L.message || 'Cette licence n’est plus valable.'};
		if (Date.now() - new Date(L.verifiee_le).getTime() > 21 * JOUR) {
			// 3.29 : la phrase dit la vraie raison quand ce n'est pas Internet (avant : toujours « connecte l'ordinateur à Internet »)
			const g = dernierEchec?.genre;
			const message = g === 'service' ? 'Clap n’a pas pu vérifier ta licence depuis 3 semaines : le service de licence de Clap ne répond pas comme il faut (ce n’est pas ta connexion à Internet). Clique « Vérifier maintenant » dans un moment ; si ça continue, écris-nous à shortsclap@gmail.com.'
				: g === 'certificat' ? 'Clap n’a pas pu vérifier ta licence depuis 3 semaines : cet ordinateur refuse la connexion sécurisée vers le service de licence (certificat refusé). Vérifie que la date et l’heure de l’ordinateur sont justes, puis clique « Vérifier maintenant » ; si ça continue, écris-nous à shortsclap@gmail.com.'
				: 'Clap n’a pas pu vérifier ta licence depuis 3 semaines : connecte l’ordinateur à Internet, puis clique « Vérifier maintenant ».';
			return {requise: true, etat: 'a_verifier', ...qui, message, raison: g || 'reseau'};
		}
		if (conditionsAcceptees(L) !== CONDITIONS) return {requise: true, etat: 'conditions', ...qui, message: 'Les conditions de vente et d’utilisation de Clap ont changé : lis-les, puis accepte-les pour continuer.'};
		return {requise: true, etat: 'ok', ...qui};
	}
	/** le client accepte la version actuelle des conditions (après un changement) */
	function accepterConditions(version) {
		if (!CONFIG) return {ok: true};
		if (version !== CONDITIONS) return {erreur: 'Coche la case pour accepter les conditions.'};
		const L = lireL(); if (!L?.licence) return {erreur: 'Active d’abord Clap.'};
		L.conditions = {version: CONDITIONS, date: new Date().toISOString()}; ecrireJson(F, L); journal('conditions acceptées', CONDITIONS);
		return {ok: true};
	}

	async function activer(email, commande, accord) {
		if (!CONFIG) return {ok: true};
		if (accord !== CONDITIONS) return {erreur: 'Coche la case pour accepter les conditions de vente et d’utilisation.'};
		if (!emailOk(email)) return {erreur: 'Écris l’adresse e-mail utilisée pour l’achat.'};
		if (!numero(commande)) return {erreur: 'Écris ton numéro de commande : il est dans l’e-mail de commande (par exemple #1001).'};
		// 3.29 : l'empreinte est lue une seule fois (avant, trois fois : si l'identifiant fixe de l'ordinateur se lisait entre deux,
		// celle rangée n'était plus celle envoyée au service). Et l'activation relit tout de suite un identifiant qui n'avait pas pu
		// se lire. S'il ne se lit toujours pas, l'activation n'est pas marquée « v2 » : elle passera à l'empreinte fixe dès qu'elle
		// se lira (migrer), au lieu de rester « copié depuis un autre ordinateur » et de coûter une deuxième place.
		if (!idMachine) essaiMachine = 0;
		const m = machine(), ici = empreinteDe(m);
		let r, j;
		try { ({r, j} = await service('activer', {email: String(email).trim(), commande: '#' + numero(commande), ordinateur: ici, nom_ordinateur: nomOrdi()})); }
		catch (e) { return {erreur: echecAppel('activer', e).erreur}; }
		if (!r.ok || !j.ok) return {erreur: j.erreur || `Le service de licence a répondu ${r.status} : réessaie dans un moment.`};
		const L = {licence: j.licence, empreinte: ici, ordinateur: ici, v2: !!m, activee_le: new Date().toISOString(), conditions: {version: CONDITIONS, date: new Date().toISOString()}};
		if (!ranger(L, j, ici)) return {erreur: 'Cette commande n’est pas une commande Clap.'};
		ecrireJson(F, L); journal('licence activée', L.offre, L.email || '');
		return {ok: true, offre: L.offre};
	}

	/** revérifie la licence (au plus une fois par jour, sauf force) ; rend {offre_avant, offre} quand l'offre a changé */
	async function verifier(force = false) {
		if (!CONFIG) return;
		// une activation d'avant 2.94 dont l'ancienne empreinte a changé (réseau, Wi-Fi coupé) : le service la reconnaît encore par
		// son identifiant, et redonne ses secrets, rescellés à l'empreinte fixe
		const L = lireL(), m = machine(), ici = empreinteDe(m);   // 3.29 : l'empreinte lue une seule fois (voir activer)
		if (!L?.licence || (L.empreinte !== ici && L.v2)) return;
		const rattrapage = L.empreinte !== ici;
		if (!force && !rattrapage && !L.revoquee && L.sceau && Date.now() - new Date(L.verifiee_le).getTime() < JOUR) return;
		const avant = {offre: L.offre, modules: Object.keys(L.modules || {}).sort().join(',')};
		let r, j;
		try { ({r, j} = await service('verifier', {licence: L.licence, ordinateur: idService(L)})); }
		catch (e) { const x = echecAppel('verifier', e); dernierEchec = {genre: x.genre, code: x.code}; return; }   // pas d'Internet : on réessaiera, Clap continue 21 jours
		try {
			if (j?.retiree) { L.revoquee = true; L.message = j.message || 'Cette licence n’est plus valable.'; }
			else if (r.ok && j.ok) {
				if (!ranger(L, j, ici)) return;
				if (rattrapage) { L.ordinateur = idService(L); L.empreinte = ici; L.v2 = !!m; journal('licence : empreinte fixe de l’ordinateur (par le service)'); }
			}
			else {   // le service ne répond pas comme il faut : on réessaiera plus tard
				// 3.29 : noté (une fois par code), et retenu pour dire au bout de 3 semaines que ce n'est pas la connexion du client
				if (dernierEchec?.genre !== 'service' || dernierEchec.code !== String(r.status)) { try { journal('licence : le service a répondu', r.status); } catch {} }
				dernierEchec = {genre: 'service', code: String(r.status)}; return;
			}
			dernierEchec = null;
			ecrireJson(F, L);
			const apres = {offre: L.offre, modules: Object.keys(L.modules || {}).sort().join(',')};
			return {change: avant.offre !== apres.offre || avant.modules !== apres.modules, offre_avant: avant.offre, offre: apres.offre};
		} catch {}
	}
	/** une commande passée avec une autre adresse e-mail (une nouveauté, le passage à Pilote) : elle rejoint cette licence */
	async function ajouterCommande(commande, email) {
		const L = lireL(); if (!CONFIG || !L?.licence) return {erreur: 'Active d’abord Clap.'};
		if (!emailOk(email) || !numero(commande)) return {erreur: 'Écris le numéro de cette commande et l’adresse e-mail utilisée pour elle.'};
		let r, j;
		try { ({r, j} = await service('ajouter', {licence: L.licence, ordinateur: idService(L), commande: '#' + numero(commande), email: String(email).trim()})); }
		catch (e) { return {erreur: echecAppel('ajouter', e).erreur}; }
		if (!r.ok || !j.ok || !ranger(L, j)) return {erreur: j.erreur || 'Ça n’a pas marché : réessaie dans un moment.'};
		ecrireJson(F, L); journal('commande ajoutée', numero(commande)); return {ok: true};
	}

	/** 3.29 : les factures de ses achats (une par commande payée), lues par le service des licences */
	async function factures() {
		const L = lireL(); if (!CONFIG || !L?.licence) return {erreur: 'Active d’abord Clap.'};
		let r, j;
		try { ({r, j} = await service('factures', {licence: L.licence, ordinateur: idService(L)})); }
		catch (e) { return {erreur: echecAppel('factures', e).erreur}; }
		if (!r.ok || !j.ok) return {erreur: j.erreur || 'Le service de licence ne répond pas comme il faut : réessaie dans un moment.'};
		return {ok: true, vendeur: j.vendeur || null, factures: Array.isArray(j.factures) ? j.factures : [], autres: Array.isArray(j.autres) ? j.autres : [], panne: !!j.panne,
			acheteur: {nom: L.nom || null, email: L.email || null}};
	}
	async function liberer() {
		const L = lireL(); if (!CONFIG || !L?.licence) return {ok: true};
		try { const {r} = await service('liberer', {licence: L.licence, ordinateur: idService(L)}); if (!r.ok) return {erreur: `Le service de licence a répondu ${r.status} : réessaie dans un moment.`}; }
		catch (e) { return {erreur: echecAppel('liberer', e).erreur}; }
		fs.rmSync(F, {force: true}); journal('licence libérée'); return {ok: true};
	}

	// ——— les nouveautés (achetées à l'unité sur la boutique) : leur secret arrive avec la licence, scellé à cet ordinateur ———
	const fraiche = (L) => L && L.empreinte === empreinte() && !L.revoquee && Date.now() - new Date(L.verifiee_le).getTime() < 21 * JOUR;
	function modulesActifs(surDisque) {
		if (!CONFIG) return surDisque;   // la copie du vendeur : tout ce qui est sur le disque est actif
		const L = lireL(); if (!fraiche(L)) return [];
		return surDisque.filter((id) => !!L.modules?.[id]);
	}
	function etatModule(id) {
		if (!CONFIG) return {achetee: true};
		const L = lireL(); return {achetee: !!(fraiche(L) && L.modules?.[id])};
	}
	// ——— les clés des recettes (app/coffre.mjs) : seulement avec une licence active sur CET ordinateur ———
	/** la clé qui ouvre recettes.clap, ou null */
	function cleRecettes() {
		if (!CONFIG) return cleOffre('');   // paquet sans licence (copie de test du vendeur)
		if (etat().etat !== 'ok') return null;
		const s = desceller1(lireL()?.sceau, empreinte());
		return s && offreDe(s) ? cleOffre(s) : null;
	}
	/** la clé qui ouvre les consignes d'une nouveauté active, ou null */
	function cleModule(id) {
		if (!CONFIG) return cleOffre('');
		if (!modulesActifs([id]).length) return null;
		const s = desceller1(lireL()?.modules?.[id]?.sceau, empreinte()); return s ? cleOffre(s) : null;
	}
	/** la licence est bonne mais son secret ne s'ouvre pas sur cet ordinateur : il faut revérifier avec Internet */
	// 3.29 : aussi quand le secret s'ouvre mais n'est pas celui d'une offre de ce paquet (les recettes restent fermées pareil)
	const sceauManquant = () => { if (!CONFIG || etat().etat !== 'ok') return false; const s = desceller1(lireL()?.sceau, empreinte()); return !(s && offreDe(s)); };

	/** pour le lien fixe du téléphone (app/partout.mjs) : l'adresse du service, la licence et cet ordinateur ; null sans licence */
	const identite = () => { const L = lireL(); return CONFIG && API && L?.licence && L.empreinte === empreinte() ? {api: API, licence: L.licence, ordinateur: idService(L)} : null; };
	return {CONFIG, identite, etat, activer, accepterConditions, verifier, ajouterCommande, factures, liberer, urlAchat, modulesActifs, etatModule, cleRecettes, cleModule, sceauManquant};
}
