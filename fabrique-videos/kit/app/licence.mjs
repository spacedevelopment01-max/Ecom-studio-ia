// La licence de Clap, vérifiée chez Polar (le service qui vend Clap, encaisse et gère la TVA).
// - Sans le fichier app/licence-config.json (la copie du vendeur, hors paquet), aucune licence n'est demandée.
// - Une clé = un acheteur, utilisable sur 2 ordinateurs (limite réglée chez Polar). L'activation est liée à cet ordinateur :
//   un dossier Clap copié sur un autre ordinateur redemande une clé.
// - Vérification au démarrage puis une fois par jour ; sans Internet, Clap continue 21 jours. Une clé remboursée ou désactivée
//   bloque Clap (les vidéos déjà faites restent sur l'ordinateur).
// - Le nom et l'e-mail de l'acheteur sont rangés avec l'activation et affichés dans Clap.
// - licence-config.json ne contient que l'EMPREINTE de chaque offre ; son identifiant, renvoyé par Polar à l'activation et à
//   chaque vérification, est rangé scellé à cet ordinateur (« sceau ») : c'est lui qui ouvre les recettes (app/coffre.mjs).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {cleOffre, empreinteOffre, sceller1, desceller1} from './coffre.mjs';

const JOUR = 864e5;
// Les conditions de vente et d'utilisation (app/conditions.html) : acceptées à l'activation, avec leur version et la date. Si on
// change un jour les conditions, on change CONDITIONS : chaque Clap activé redemande une fois d'accepter la nouvelle version.
// Une licence activée avant que Clap demande les conditions compte comme ayant accepté la première version.
export const CONDITIONS = '2026-12-01', CONDITIONS_PREMIERE = '2026-12-01';
const conditionsAcceptees = (L) => (L?.conditions?.version || (L?.cle ? CONDITIONS_PREMIERE : null));
/** Polar dit que la clé n'est plus valable : remboursée (avantages retirés), désactivée ou révoquée. Une réponse « valide »
 *  peut aussi porter un statut autre que « granted » : on la traite de même. */
const cleRetiree = (r, j) => (r.ok && j && j.status && j.status !== 'granted') || r.status === 404 || r.status === 410 || r.status === 422;

export function creerLicence({RACINE, D, json, ecrireJson, journal}) {
	const CONFIG = json(path.join(RACINE, 'app', 'licence-config.json'), null);
	const F = path.join(D, 'licence.json');
	const API = String(process.env.CLAP_LICENCE_API || CONFIG?.polar_api || 'https://api.polar.sh').replace(/\/$/, '');
	const mac = () => { for (const l of Object.values(os.networkInterfaces())) for (const a of l || []) if (!a.internal && a.mac && a.mac !== '00:00:00:00:00:00') return a.mac; return ''; };
	const empreinte = () => crypto.createHash('sha256').update([os.hostname(), os.platform(), os.arch(), (() => { try { return os.userInfo().username; } catch { return ''; } })(), mac()].join('|')).digest('hex').slice(0, 24);
	// l'offre d'un identifiant d'avantage Polar : par son empreinte (paquets 2.32 et suivants) ou en clair (anciens paquets)
	const offreDe = (b) => { if (!b) return null; const e = empreinteOffre(b), O = CONFIG?.offres || {};
		if (O.pilote === e || b === CONFIG?.benefit_pilote) return 'pilote'; if (O.createur === e || b === CONFIG?.benefit_createur) return 'createur'; return null; };
	const sceau = (b) => sceller1(b, empreinte());
	async function polar(action, corps) {
		const r = await fetch(`${API}/v1/customer-portal/license-keys/${action}`, {method: 'POST', headers: {'Content-Type': 'application/json', Accept: 'application/json'},
			body: JSON.stringify({...corps, organization_id: CONFIG.organization_id}), signal: AbortSignal.timeout(15000)});
		return {r, j: await r.json().catch(() => ({}))};
	}
	const lireL = () => json(F, null);

	/** l'état de la licence, sans jamais renvoyer la clé */
	function etat() {
		if (!CONFIG) return {requise: false, etat: 'ok', offre: fs.existsSync(path.join(RACINE, 'app', 'auto.mjs')) ? 'pilote' : 'createur', conditions_version: CONDITIONS};
		const paquet = CONFIG.paquet || 'pilote', achat = {url_achat: CONFIG.url_achat || null, url_pilote: CONFIG.url_pilote || null, url_espace: CONFIG.url_espace || null};
		const L = lireL();
		if (!L?.cle) return {requise: true, etat: 'absente', paquet, conditions_version: CONDITIONS, ...achat};
		const qui = {email: L.email || null, nom: L.nom || null, offre: L.offre, paquet, fin: L.cle.slice(-4), conditions_version: CONDITIONS, conditions_le: L.conditions?.date || null, ...achat};
		if (L.empreinte !== empreinte()) return {requise: true, etat: 'autre_ordinateur', ...qui, message: 'Ce Clap a été copié depuis un autre ordinateur : entre ta clé de licence pour l’activer ici.'};
		if (L.revoquee) return {requise: true, etat: 'refusee', ...qui, message: L.message || 'Cette licence n’est plus valable.'};
		if (Date.now() - new Date(L.verifiee_le).getTime() > 21 * JOUR) return {requise: true, etat: 'a_verifier', ...qui, message: 'Clap n’a pas pu vérifier ta licence depuis 3 semaines : connecte l’ordinateur à Internet, puis clique « Vérifier ».'};
		if (conditionsAcceptees(L) !== CONDITIONS) return {requise: true, etat: 'conditions', ...qui, message: 'Les conditions de vente et d’utilisation de Clap ont changé : lis-les, puis accepte-les pour continuer.'};
		return {requise: true, etat: 'ok', ...qui};
	}
	/** le client accepte la version actuelle des conditions (après un changement) */
	function accepterConditions(version) {
		if (!CONFIG) return {ok: true};
		if (version !== CONDITIONS) return {erreur: 'Coche la case pour accepter les conditions.'};
		const L = lireL(); if (!L?.cle) return {erreur: 'Active d’abord ta clé.'};
		L.conditions = {version: CONDITIONS, date: new Date().toISOString()}; ecrireJson(F, L); journal('conditions acceptées', CONDITIONS);
		return {ok: true};
	}

	async function activer(cleBrute, accord) {
		if (!CONFIG) return {ok: true};
		if (accord !== CONDITIONS) return {erreur: 'Coche la case pour accepter les conditions de vente et d’utilisation.'};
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
		const L = {cle, activation_id: j.id, offre, sceau: sceau(lk.benefit_id), email: lk.customer?.email || null, nom: lk.customer?.name || null, empreinte: empreinte(),
			activee_le: new Date().toISOString(), verifiee_le: new Date().toISOString(), conditions: {version: CONDITIONS, date: new Date().toISOString()}};
		ecrireJson(F, L); journal('licence activée', offre, L.email || '');
		return {ok: true, offre};
	}

	async function verifier(force = false) {
		if (!CONFIG) return;
		const L = lireL(); if (!L?.cle || L.empreinte !== empreinte()) return;
		if (!force && !L.revoquee && L.sceau && Date.now() - new Date(L.verifiee_le).getTime() < JOUR) return;
		try {
			const {r, j} = await polar('validate', {key: L.cle, activation_id: L.activation_id});
			if (cleRetiree(r, j)) { L.revoquee = true; L.message = 'Cette licence n’est plus valable : remboursée, désactivée, ou retirée de cet ordinateur depuis ton espace client.'; }
			else if (r.ok) { L.verifiee_le = new Date().toISOString(); L.revoquee = false; delete L.message; L.offre = offreDe(j.benefit_id) || L.offre;
				if (offreDe(j.benefit_id)) L.sceau = sceau(j.benefit_id);
				if (j.customer?.email) L.email = j.customer.email; if (j.customer?.name) L.nom = j.customer.name; }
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
	/** benefit : l'empreinte de l'avantage de la nouveauté (catalogue en ligne), ou son identifiant (anciens catalogues) */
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
		const recu = j.license_key?.benefit_id;
		if (!benefit || !recu || !(recu === benefit || empreinteOffre(recu) === benefit)) {
			try { await polar('deactivate', {key: cle, activation_id: j.id}); } catch {}
			return {erreur: 'Cette clé n’est pas celle de cette nouveauté.'};
		}
		const M = lireL(); M.modules = M.modules || {};
		M.modules[id] = {cle, activation_id: j.id, sceau: sceau(recu), empreinte: empreinte(), activee_le: new Date().toISOString(), verifiee_le: new Date().toISOString()};
		ecrireJson(F, M); journal('nouveauté activée', id); return {ok: true};
	}
	async function verifierModules(force = false) {
		if (!CONFIG) return;
		const L = lireL(); if (!L?.modules) return;
		let change = false;
		for (const [id, m] of Object.entries(L.modules)) {
			if (m.empreinte !== empreinte() || (!force && !m.revoquee && Date.now() - new Date(m.verifiee_le).getTime() < JOUR)) continue;
			try {
				const b = m.benefit || desceller1(m.sceau, empreinte());
				const {r, j} = await polar('validate', {key: m.cle, activation_id: m.activation_id, ...(b ? {benefit_id: b} : {})});
				if (cleRetiree(r, j)) { m.revoquee = true; change = true; }
				else if (r.ok) { m.verifiee_le = new Date().toISOString(); m.revoquee = false; change = true; }
			} catch {}
		}
		if (change) ecrireJson(F, L);
	}

	// ——— les clés des recettes (app/coffre.mjs) : seulement avec une licence active sur CET ordinateur ———
	/** la clé qui ouvre recettes.clap, ou null */
	function cleRecettes() {
		if (!CONFIG) return cleOffre('');   // paquet sans licence (copie de test du vendeur)
		if (etat().etat !== 'ok') return null;
		const b = desceller1(lireL()?.sceau, empreinte());
		return b && offreDe(b) ? cleOffre(b) : null;
	}
	/** la clé qui ouvre les consignes d'une nouveauté active, ou null */
	function cleModule(id) {
		if (!CONFIG) return cleOffre('');
		const m = lireL()?.modules?.[id]; if (!m || !modulesActifs([id]).length) return null;
		const b = m.benefit || desceller1(m.sceau, empreinte()); return b ? cleOffre(b) : null;
	}
	/** la licence est bonne mais n'a pas encore reçu de Polar ce qui ouvre les recettes (passage d'une 2.31 sans Internet) */
	const sceauManquant = () => !!(CONFIG && etat().etat === 'ok' && !desceller1(lireL()?.sceau, empreinte()));

	return {CONFIG, etat, activer, accepterConditions, verifier, liberer, modulesActifs, etatModule, activerModule, verifierModules, cleRecettes, cleModule, sceauManquant};
}
