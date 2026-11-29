// La licence de Clap, vérifiée chez Polar (le service qui vend Clap, encaisse et gère la TVA).
// - Sans le fichier app/licence-config.json (la copie du vendeur, hors paquet), aucune licence n'est demandée.
// - Une clé = un acheteur, utilisable sur 2 ordinateurs (limite réglée chez Polar). L'activation est liée à cet ordinateur :
//   un dossier Clap copié sur un autre ordinateur redemande une clé.
// - Vérification au démarrage puis une fois par jour ; sans Internet, Clap continue 21 jours. Une clé remboursée ou désactivée
//   bloque Clap (les vidéos déjà faites restent sur l'ordinateur).
// - Le nom et l'e-mail de l'acheteur sont rangés avec l'activation et affichés dans Clap.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

const JOUR = 864e5;

export function creerLicence({RACINE, D, json, ecrireJson, journal}) {
	const CONFIG = json(path.join(RACINE, 'app', 'licence-config.json'), null);
	const F = path.join(D, 'licence.json');
	const API = String(process.env.CLAP_LICENCE_API || CONFIG?.polar_api || 'https://api.polar.sh').replace(/\/$/, '');
	const mac = () => { for (const l of Object.values(os.networkInterfaces())) for (const a of l || []) if (!a.internal && a.mac && a.mac !== '00:00:00:00:00:00') return a.mac; return ''; };
	const empreinte = () => crypto.createHash('sha256').update([os.hostname(), os.platform(), os.arch(), (() => { try { return os.userInfo().username; } catch { return ''; } })(), mac()].join('|')).digest('hex').slice(0, 24);
	const offreDe = (b) => (b && b === CONFIG?.benefit_pilote ? 'pilote' : b && b === CONFIG?.benefit_createur ? 'createur' : null);
	async function polar(action, corps) {
		const r = await fetch(`${API}/v1/customer-portal/license-keys/${action}`, {method: 'POST', headers: {'Content-Type': 'application/json', Accept: 'application/json'},
			body: JSON.stringify({...corps, organization_id: CONFIG.organization_id}), signal: AbortSignal.timeout(15000)});
		return {r, j: await r.json().catch(() => ({}))};
	}
	const lireL = () => json(F, null);

	/** l'état de la licence, sans jamais renvoyer la clé */
	function etat() {
		if (!CONFIG) return {requise: false, etat: 'ok', offre: fs.existsSync(path.join(RACINE, 'app', 'auto.mjs')) ? 'pilote' : 'createur'};
		const paquet = CONFIG.paquet || 'pilote', achat = {url_achat: CONFIG.url_achat || null, url_pilote: CONFIG.url_pilote || null, url_espace: CONFIG.url_espace || null};
		const L = lireL();
		if (!L?.cle) return {requise: true, etat: 'absente', paquet, ...achat};
		const qui = {email: L.email || null, nom: L.nom || null, offre: L.offre, paquet, fin: L.cle.slice(-4), ...achat};
		if (L.empreinte !== empreinte()) return {requise: true, etat: 'autre_ordinateur', ...qui, message: 'Ce Clap a été copié depuis un autre ordinateur : entre ta clé de licence pour l’activer ici.'};
		if (L.revoquee) return {requise: true, etat: 'refusee', ...qui, message: L.message || 'Cette licence n’est plus valable.'};
		if (Date.now() - new Date(L.verifiee_le).getTime() > 21 * JOUR) return {requise: true, etat: 'a_verifier', ...qui, message: 'Clap n’a pas pu vérifier ta licence depuis 3 semaines : connecte l’ordinateur à Internet, puis clique « Vérifier ».'};
		return {requise: true, etat: 'ok', ...qui};
	}

	async function activer(cleBrute) {
		if (!CONFIG) return {ok: true};
		const cle = String(cleBrute || '').trim();
		if (!/^[A-Za-z0-9_-]{8,100}$/.test(cle)) return {erreur: 'Ça ne ressemble pas à une clé de licence : copie-la en entier depuis l’e-mail d’achat.'};
		let r, j;
		try { ({r, j} = await polar('activate', {key: cle, label: `${os.hostname()} · Clap`.slice(0, 80), meta: {systeme: `${os.platform()} ${os.arch()}`}})); }
		catch { return {erreur: 'Clap n’arrive pas à joindre le service de licence : vérifie ta connexion à Internet.'}; }
		if (r.status === 403) return {erreur: 'Cette clé est déjà utilisée sur 2 ordinateurs (ou elle a été désactivée). Libère un ordinateur depuis ton espace client (lien dans l’e-mail d’achat), puis réessaie.'};
		if (r.status === 404 || r.status === 422) return {erreur: 'Clé inconnue, désactivée ou remboursée : vérifie que tu l’as copiée en entier.'};
		if (!r.ok) return {erreur: `Le service de licence a répondu ${r.status} : réessaie dans un moment.`};
		const lk = j.license_key || {}, offre = offreDe(lk.benefit_id);
		if (!offre) {
			try { await polar('deactivate', {key: cle, activation_id: j.id}); } catch {}
			return {erreur: 'Cette clé n’est pas une clé Clap.'};
		}
		const ancien = lireL();   // une ancienne clé sur cet ordinateur (ex. Créateur → Pilote) : on libère sa place
		if (ancien?.cle && ancien.empreinte === empreinte() && !(ancien.cle === cle && ancien.activation_id === j.id)) { try { await polar('deactivate', {key: ancien.cle, activation_id: ancien.activation_id}); } catch {} }
		const L = {cle, activation_id: j.id, offre, email: lk.customer?.email || null, nom: lk.customer?.name || null, empreinte: empreinte(),
			activee_le: new Date().toISOString(), verifiee_le: new Date().toISOString()};
		ecrireJson(F, L); journal('licence activée', offre, L.email || '');
		return {ok: true, offre};
	}

	async function verifier(force = false) {
		if (!CONFIG) return;
		const L = lireL(); if (!L?.cle || L.empreinte !== empreinte()) return;
		if (!force && !L.revoquee && Date.now() - new Date(L.verifiee_le).getTime() < JOUR) return;
		try {
			const {r, j} = await polar('validate', {key: L.cle, activation_id: L.activation_id});
			if (r.ok) { L.verifiee_le = new Date().toISOString(); L.revoquee = false; delete L.message; L.offre = offreDe(j.benefit_id) || L.offre;
				if (j.customer?.email) L.email = j.customer.email; if (j.customer?.name) L.nom = j.customer.name; }
			else if (r.status === 404) { L.revoquee = true; L.message = 'Cette licence n’est plus valable : remboursée, désactivée, ou retirée de cet ordinateur depuis ton espace client.'; }
			else return;   // autre réponse : on réessaiera plus tard
			ecrireJson(F, L);
		} catch {}   // pas d'Internet : on réessaiera, Clap continue 21 jours
	}

	async function liberer() {
		const L = lireL(); if (!CONFIG || !L?.cle) return {ok: true};
		try { const {r} = await polar('deactivate', {key: L.cle, activation_id: L.activation_id}); if (!(r.ok || r.status === 404)) return {erreur: `Le service de licence a répondu ${r.status} : réessaie dans un moment.`}; }
		catch { return {erreur: 'Clap n’arrive pas à joindre le service de licence : vérifie ta connexion à Internet.'}; }
		for (const m of Object.values(L.modules || {})) { try { await polar('deactivate', {key: m.cle, activation_id: m.activation_id}); } catch {} }   // les nouveautés libèrent aussi leur place
		fs.rmSync(F, {force: true}); journal('licence libérée'); return {ok: true};
	}

	// ——— les nouveautés (modules vendus à l'unité) : une clé par nouveauté, liée à cet ordinateur comme la licence ———
	function modulesActifs(surDisque) {
		if (!CONFIG) return surDisque;   // la copie du vendeur : tout ce qui est sur le disque est actif
		const M = lireL()?.modules || {};
		return surDisque.filter((id) => { const m = M[id]; return m && m.empreinte === empreinte() && !m.revoquee && Date.now() - new Date(m.verifiee_le).getTime() < 21 * JOUR; });
	}
	function etatModule(id) {
		if (!CONFIG) return {achetee: true};
		const m = lireL()?.modules?.[id]; if (!m) return {achetee: false};
		if (m.empreinte !== empreinte()) return {achetee: false, message: 'Active de nouveau cette nouveauté sur cet ordinateur.'};
		if (m.revoquee) return {achetee: false, message: 'Cette clé n’est plus valable.'};
		return {achetee: true, fin: m.cle.slice(-4)};
	}
	async function activerModule(id, cleBrute, benefit) {
		if (!CONFIG) return {ok: true};
		const L = lireL(); if (!L?.cle) return {erreur: 'Active d’abord ta licence Clap.'};
		const cle = String(cleBrute || '').trim();
		if (!/^[A-Za-z0-9_-]{8,100}$/.test(cle)) return {erreur: 'Ça ne ressemble pas à une clé : copie-la en entier depuis l’e-mail d’achat.'};
		let r, j;
		try { ({r, j} = await polar('activate', {key: cle, label: `${os.hostname()} · Clap · ${id}`.slice(0, 80)})); }
		catch { return {erreur: 'Clap n’arrive pas à joindre le service de licence : vérifie ta connexion à Internet.'}; }
		if (r.status === 403) return {erreur: 'Cette clé est déjà utilisée sur 2 ordinateurs (ou elle a été désactivée).'};
		if (r.status === 404 || r.status === 422) return {erreur: 'Clé inconnue, désactivée ou remboursée : vérifie que tu l’as copiée en entier.'};
		if (!r.ok) return {erreur: `Le service de licence a répondu ${r.status} : réessaie dans un moment.`};
		if (!benefit || j.license_key?.benefit_id !== benefit) {
			try { await polar('deactivate', {key: cle, activation_id: j.id}); } catch {}
			return {erreur: 'Cette clé n’est pas celle de cette nouveauté.'};
		}
		const M = lireL(); M.modules = M.modules || {};
		M.modules[id] = {cle, activation_id: j.id, benefit, empreinte: empreinte(), activee_le: new Date().toISOString(), verifiee_le: new Date().toISOString()};
		ecrireJson(F, M); journal('nouveauté activée', id); return {ok: true};
	}
	async function verifierModules(force = false) {
		if (!CONFIG) return;
		const L = lireL(); if (!L?.modules) return;
		let change = false;
		for (const [id, m] of Object.entries(L.modules)) {
			if (m.empreinte !== empreinte() || (!force && !m.revoquee && Date.now() - new Date(m.verifiee_le).getTime() < JOUR)) continue;
			try {
				const {r} = await polar('validate', {key: m.cle, activation_id: m.activation_id, benefit_id: m.benefit});
				if (r.ok) { m.verifiee_le = new Date().toISOString(); m.revoquee = false; change = true; }
				else if (r.status === 404) { m.revoquee = true; change = true; }
			} catch {}
		}
		if (change) ecrireJson(F, L);
	}

	return {CONFIG, etat, activer, verifier, liberer, modulesActifs, etatModule, activerModule, verifierModules};
}
