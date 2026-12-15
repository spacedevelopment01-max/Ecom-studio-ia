// Le service des licences de Clap (Cloudflare Workers, gratuit à cette taille). Il remplace Polar : la vente se fait sur la
// boutique Shopify du vendeur (sa caisse, ses clients, ses rapports), et ce service vérifie dans la boutique ce que chaque
// client a acheté. Jamais dans les paquets (dossier vendeur/).
//
// Ce que le client fait : il achète sur la boutique, télécharge Clap (lien de l'e-mail de commande : /telecharger), puis tape
// dans Clap son adresse e-mail et son numéro de commande. Le reste est automatique.
//
// Ce que le service sait faire (POST, JSON) :
//   /activer   {email, commande, ordinateur, nom_ordinateur}  -> la licence (2 ordinateurs ; une place inutilisée depuis
//              30 jours est reprise toute seule). Une commande que la boutique ne montre plus (plus de 60 jours) mais déjà
//              activée une fois est reconnue par sa licence rangée, avec la même adresse e-mail exigée (3.29).
//   /verifier  {licence, ordinateur}                          -> la licence à jour (passage à Pilote, nouveautés, remboursement)
//   /liberer   {licence, ordinateur}                          -> l'ordinateur rend sa place
//   /ajouter   {licence, ordinateur, commande, email}         -> une commande faite avec une autre adresse e-mail
//   /tel       {licence, ordinateur, cle, adresse}            -> le lien fixe du téléphone mène désormais à cette adresse
// et GET /telecharger?commande=…&email=…&systeme=windows|mac  -> le paquet de Clap de cet acheteur (dernière version)
// et GET /tel/<clé>[?ajouter=1][&suite=/…]                  -> Clap sur le téléphone depuis partout (vers l'adresse du jour)
// et GET /paquet/<nom>.zip                                 -> un paquet de mise à jour ou de nouveauté, relu depuis le rangement
//              public (R2) : un second chemin pour les ordinateurs dont la liste de certificats refuse celui du rangement
//              (Python de Clap, avant 2.86). Joignable aussi sans chiffrement : le paquet est contrôlé par son empreinte,
//              venue de maj.json par une connexion chiffrée, avant d'être installé.
//
// Ce que Shopify vend (référence, « SKU », de chaque produit) : CLAP-CREATEUR, CLAP-PILOTE, CLAP-PASSAGE-PILOTE (Créateur ->
// Pilote) et CLAP-NOUVEAUTE-<id> (une nouveauté, ex. CLAP-NOUVEAUTE-3D).
//
// Réglages du service (Cloudflare › le service › Paramètres › Variables) :
//   BOUTIQUE        l'adresse Shopify de la boutique, ex. ma-boutique.myshopify.com
//   SHOPIFY_ID      et SHOPIFY_SECRET (secret) : l'application de la boutique (Dev Dashboard, accès aux commandes)
//   le secret maître : rangé dans LICENCES sous « secret_maitre » (ou la variable secrète SECRET_MAITRE) ; il tire le secret
//                   de chaque offre et de chaque nouveauté, qui ouvre ses recettes dans Clap. vendeur/secret.py le crée une
//                   fois et le relit pour fabriquer les paquets. Ne jamais le publier ni l'afficher.
//   MAJ_URL         l'adresse de maj.json en ligne (pour /telecharger)
//   LICENCES        l'espace de rangement (KV) : les ordinateurs de chaque licence, et les commandes déjà vues
const PLACES = 2, JOUR = 864e5, ABSENT = 30 * JOUR, VERSION_SHOPIFY = '2026-10';

// ——— ce qu'une liste de commandes donne droit d'utiliser ———
const payee = (o) => !o.annulee && ['PAID', 'PARTIALLY_REFUNDED'].includes(o.statut);
/** commandes [{nom, statut, annulee, lignes: [{sku, quantite}]}] -> {offre: 'pilote' | 'createur' | null, base, nouveautes} */
export function droits(commandes) {
	let createur = null, pilote = null, passage = false; const nouveautes = new Set();
	for (const o of commandes) {
		if (!payee(o)) continue;
		for (const l of o.lignes || []) {
			if (!(Number(l.quantite) > 0)) continue;   // ligne remboursée ou retirée
			const s = String(l.sku || '').toUpperCase().trim();
			if (s === 'CLAP-PILOTE') pilote = pilote || o.nom;
			else if (s === 'CLAP-CREATEUR') createur = createur || o.nom;
			else if (s === 'CLAP-PASSAGE-PILOTE') passage = true;
			else if (s.startsWith('CLAP-NOUVEAUTE-')) { const id = s.slice(15).toLowerCase(); if (/^[a-z0-9-]{2,40}$/.test(id)) nouveautes.add(id); }
		}
	}
	const offre = pilote || (createur && passage) ? 'pilote' : createur ? 'createur' : null;
	return {offre, base: createur || pilote, nouveautes: offre ? [...nouveautes].sort() : []};
}

// ——— les secrets : un par offre et par nouveauté, tirés du secret maître (le même calcul que vendeur/secret.py) ———
export async function secretDe(maitre, nom) {
	const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(maitre)), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
	const s = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode('clap|' + nom)));
	return [...s].map((x) => x.toString(16).padStart(2, '0')).join('');
}

// ——— Shopify ———
const numero = (c) => { const m = String(c || '').match(/\d{3,12}/); return m ? m[0] : null; };
const memeEmail = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase() && !!String(a || '').trim();
async function jetonShopify(env) {
	const garde = await env.LICENCES.get('jeton_shopify', 'json');
	if (garde?.jeton && garde.fin > Date.now() + 60e3) return garde.jeton;
	const r = await fetch(`https://${env.BOUTIQUE}/admin/oauth/access_token`, {method: 'POST', headers: {'Content-Type': 'application/x-www-form-urlencoded'},
		body: new URLSearchParams({grant_type: 'client_credentials', client_id: env.SHOPIFY_ID, client_secret: env.SHOPIFY_SECRET})});
	const j = await r.json().catch(() => ({}));
	if (!r.ok || !j.access_token) throw new Error('shopify_jeton ' + r.status);
	const fin = Date.now() + (Number(j.expires_in) || 86399) * 1000;
	await env.LICENCES.put('jeton_shopify', JSON.stringify({jeton: j.access_token, fin}), {expirationTtl: Math.max(60, Math.floor((fin - Date.now()) / 1000))});
	return j.access_token;
}
const REQUETE = `query($q: String!) { orders(first: 50, query: $q, sortKey: CREATED_AT) { nodes { name email cancelledAt displayFinancialStatus
	customer { email firstName lastName } lineItems(first: 30) { nodes { sku currentQuantity } } } } }`;
/** les commandes de la boutique qui répondent à cette recherche (ex. « name:#1001 », « email:a@b.fr ») */
async function commandes(env, q) {
	const r = await fetch(`https://${env.BOUTIQUE}/admin/api/${env.VERSION_SHOPIFY || VERSION_SHOPIFY}/graphql.json`, {method: 'POST',
		headers: {'Content-Type': 'application/json', 'X-Shopify-Access-Token': await jetonShopify(env)}, body: JSON.stringify({query: REQUETE, variables: {q}})});
	const j = await r.json().catch(() => ({}));
	if (!r.ok || j.errors) throw new Error('shopify ' + r.status);
	return (j.data?.orders?.nodes || []).map((o) => ({nom: o.name, email: o.email || o.customer?.email || '', annulee: !!o.cancelledAt, statut: o.displayFinancialStatus,
		client: [o.customer?.firstName, o.customer?.lastName].filter(Boolean).join(' '), lignes: (o.lineItems?.nodes || []).map((l) => ({sku: l.sku, quantite: l.currentQuantity}))}));
}
async function commande(env, c) { const n = numero(c); if (!n) return null; return (await commandes(env, `name:#${n}`)).find((o) => numero(o.nom) === n) || null; }

// ——— les factures (3.29) : une par commande payée, faite à partir de la commande de la boutique ———
/** la société qui vend Clap, telle qu'elle s'écrit sur chaque facture (le propriétaire, 15 décembre 2026) */
export const VENDEUR = {nom: 'CLAP SARL', adresse: ['ZA la Gare', '71460 Cormatin'], siren: '993 471 564', tva: 'FR76 993471564', email: 'contact@clapshorts.fr',
	mentions: 'CLAP, SARL au capital de 1 000 € · RCS Bourg-en-Bresse 993 471 564 · TVA FR76 993471564'};
const TAUX_TVA = 20;   // les prix de la boutique sont toutes taxes comprises
const REQUETE_FACTURE = `query($q: String!) { orders(first: 5, query: $q) { nodes { name email cancelledAt displayFinancialStatus processedAt createdAt
	currencyCode taxesIncluded paymentGatewayNames totalPriceSet { shopMoney { amount } }
	lineItems(first: 30) { nodes { title sku quantity discountedTotalSet { shopMoney { amount } } taxLines { ratePercentage priceSet { shopMoney { amount } } } } } } } }`;
const centimes = (x) => Math.round(Number(x || 0) * 100) / 100;
/** une ligne de facture : hors taxes, TVA et toutes taxes comprises. La TVA est celle que la boutique a comptée ; si elle n'en
 *  a compté aucune, elle est tirée du prix toutes taxes comprises (le prix affiché), à 20 %. */
export function ligneFacture({titre, quantite, montant, tva, comprise}) {
	const m = centimes(montant), t = centimes(tva);
	if (t > 0) return comprise ? {titre, quantite, ht: centimes(m - t), tva: t, ttc: m} : {titre, quantite, ht: m, tva: t, ttc: centimes(m + t)};
	const ht = centimes(m / (1 + TAUX_TVA / 100));
	return {titre, quantite, ht, tva: centimes(m - ht), ttc: m};
}
/** la facture d'une commande payée, ou null (commande annulée, remboursée, pas encore payée) */
export function factureDe(o) {
	if (!o || o.cancelledAt || o.displayFinancialStatus !== 'PAID') return null;
	const comprise = o.taxesIncluded !== false;
	const lignes = (o.lineItems?.nodes || []).filter((l) => Number(l.quantity) > 0).map((l) => ligneFacture({titre: String(l.title || l.sku || 'Clap').slice(0, 120),
		quantite: Number(l.quantity) || 1, montant: l.discountedTotalSet?.shopMoney?.amount, comprise,
		tva: (l.taxLines || []).reduce((s, t) => s + Number(t.priceSet?.shopMoney?.amount || 0), 0)}));
	if (!lignes.length) return null;
	// une remise sur toute la commande (ou des frais) : une ligne de plus, pour que le total soit celui qui a été payé
	const paye = centimes(o.totalPriceSet?.shopMoney?.amount ?? lignes.reduce((s, l) => s + l.ttc, 0));
	const ecart = centimes(paye - lignes.reduce((s, l) => s + l.ttc, 0));
	if (Math.abs(ecart) >= 0.01) lignes.push(ligneFacture({titre: ecart < 0 ? 'Remise' : 'Frais', quantite: 1, montant: ecart, tva: 0, comprise: true}));
	const somme = (k) => centimes(lignes.reduce((s, l) => s + l[k], 0));
	const n = numero(o.name);
	return {numero: 'CLAP-' + n, commande: o.name, date: o.processedAt || o.createdAt, devise: o.currencyCode || 'EUR', lignes,
		total_ht: somme('ht'), total_tva: somme('tva'), total_ttc: somme('ttc'), paiement: (o.paymentGatewayNames || []).join(', ') || null, email: o.email || null};
}
async function detailCommande(env, nom) {
	const n = numero(nom); if (!n) return null;
	const r = await fetch(`https://${env.BOUTIQUE}/admin/api/${env.VERSION_SHOPIFY || VERSION_SHOPIFY}/graphql.json`, {method: 'POST',
		headers: {'Content-Type': 'application/json', 'X-Shopify-Access-Token': await jetonShopify(env)}, body: JSON.stringify({query: REQUETE_FACTURE, variables: {q: `name:#${n}`}})});
	const j = await r.json().catch(() => ({}));
	if (!r.ok || j.errors) throw new Error('shopify ' + r.status);
	return (j.data?.orders?.nodes || []).find((o) => numero(o.name) === n) || null;
}
/** les factures de cette licence : une par commande payée. Une facture faite est gardée (elle ne change plus), même quand la
 *  boutique ne montre plus la commande (plus de 60 jours). */
async function factures(env, {licence, ordinateur}) {
	const L = await lireL(env, licence);
	if (!L || !L.ordinateurs.some((x) => x.id === ordinateur)) return [404, {erreur: 'Active d’abord Clap sur cet ordinateur.'}];
	L.factures ||= {};
	const autres = []; let neuve = false, panne = false;
	for (const nom of Object.keys(L.connues || {}).sort().slice(0, 40)) {
		if (L.factures[nom]) continue;
		let o = null;
		try { o = await detailCommande(env, nom); } catch { panne = true; continue; }
		const f = factureDe(o);
		if (f) { L.factures[nom] = f; neuve = true; }
		else autres.push({commande: nom, raison: !o ? 'ancienne' : o.cancelledAt || /REFUND|VOID/.test(String(o.displayFinancialStatus)) ? 'remboursee' : 'non_payee'});
	}
	if (neuve) await garderL(env, L);
	const liste = Object.values(L.factures).sort((a, b) => String(a.date).localeCompare(String(b.date)));
	return [200, {ok: true, vendeur: VENDEUR, factures: liste, autres, panne}];
}

// ——— les licences (rangées dans LICENCES, sous « lic:<commande de base> ») ———
/** les commandes de cette licence, relues dans la boutique ; une commande qu'on ne voit plus (Shopify ne montre que les
 *  60 derniers jours sans autorisation spéciale) garde son dernier état connu */
async function rafraichir(env, L) {
	const vues = await commandes(env, `email:"${L.email.replace(/"/g, '')}"`);
	for (const x of L.liees || []) { const o = await commande(env, x); if (o) vues.push(o); }
	for (const o of vues) L.connues[o.nom] = {statut: o.statut, annulee: o.annulee, lignes: o.lignes};
	const nom = vues.find((o) => o.client)?.client; if (nom) L.nom = nom;
	return L;
}
const liste = (L) => Object.entries(L.connues || {}).map(([nom, o]) => ({nom, ...o}));
const maitre = async (env) => { const m = env.SECRET_MAITRE || await env.LICENCES.get('secret_maitre'); if (!m || m.length < 32) throw new Error('secret_maitre'); return m; };
async function reponse(env, L, ordinateur) {
	const d = droits(liste(L)), M = await maitre(env);
	if (!d.offre) return {retiree: true, message: 'Cette licence n’est plus valable : la commande a été remboursée ou annulée.'};
	const nouveautes = {};
	for (const id of d.nouveautes) nouveautes[id] = await secretDe(M, 'nouveaute:' + id);
	return {ok: true, licence: L.base, commande: L.base, offre: d.offre, secret: await secretDe(M, 'offre:' + d.offre), nouveautes,
		email: L.email, nom: L.nom || null, ordinateurs: L.ordinateurs.length, places: PLACES, ordinateur};
}
const lireL = (env, base) => env.LICENCES.get('lic:' + base, 'json');
const garderL = (env, L) => env.LICENCES.put('lic:' + L.base, JSON.stringify(L));

const INTROUVABLE = 'Je ne trouve pas cette commande avec cette adresse e-mail. Vérifie le numéro (ex. #1001) et l’adresse utilisée pour l’achat.';
const NON_PAYEE = 'Cette commande n’est pas payée, ou elle a été remboursée.';
/** 3.29 : la licence déjà rangée pour cette commande, quand la boutique ne la montre plus (Shopify ne montre que les 60 derniers
 *  jours sans autorisation spéciale) ou ne répond pas. Aussi stricte que la boutique : le numéro doit être celui de la commande
 *  de Clap, et l'adresse e-mail celle de cette commande. Une commande jamais activée n'a pas de licence rangée : rien ne change
 *  pour elle. */
async function licenceConnue(env, c, email) {
	const n = numero(c); if (!n) return null;
	const L = await lireL(env, '#' + n);
	return L && numero(L.base) === n && memeEmail(L.email, email) ? L : null;
}
/** donne à cet ordinateur une place sur la licence (2 ordinateurs ; une place inutilisée depuis 30 jours est reprise) ; rend
 *  une réponse d'erreur si toutes les places sont prises, sinon null */
function placer(L, ordinateur, nom_ordinateur) {
	const maintenant = Date.now(), deja = L.ordinateurs.find((x) => x.id === ordinateur);
	if (deja) { deja.vu = maintenant; return null; }
	if (L.ordinateurs.length >= PLACES) {
		const vieux = L.ordinateurs.filter((x) => maintenant - x.vu > ABSENT).sort((a, b) => a.vu - b.vu)[0];
		if (!vieux) return [403, {erreur: `Clap est déjà activé sur ${PLACES} ordinateurs avec cette commande. Retire-le d’abord de l’un d’eux (Coulisses › Aide › « Retirer Clap de cet ordinateur ») ; un ordinateur qui n’a pas ouvert Clap depuis 30 jours libère sa place tout seul.`, ordinateurs: L.ordinateurs.map((x) => x.nom)}];
		L.ordinateurs = L.ordinateurs.filter((x) => x !== vieux);
	}
	L.ordinateurs.push({id: ordinateur, nom: String(nom_ordinateur || 'Ordinateur').slice(0, 60), le: maintenant, vu: maintenant});
	return null;
}
async function activer(env, {email, commande: c, ordinateur, nom_ordinateur}) {
	if (!/^[a-f0-9]{16,64}$/.test(String(ordinateur || ''))) return [400, {erreur: 'Demande incomplète.'}];
	let o = null, panne = null;
	try { o = await commande(env, c); } catch (e) { panne = e; }
	if (!o) {
		// 3.29 : la boutique ne montre plus cette commande (plus de 60 jours) ou ne répond pas : un client déjà activé une fois
		// (nouvel ordinateur, Windows réinstallé) passait pour un inconnu. Sa licence rangée répond, avec son dernier état connu.
		const L = await licenceConnue(env, c, email);
		if (!L) { if (panne) throw panne; return [404, {erreur: INTROUVABLE}]; }
		if (!panne) { try { await rafraichir(env, L); } catch {} }   // ses commandes récentes (passage à Pilote, nouveautés) sont relues
		const base = L.connues?.[L.base];
		if (!base || !payee(base)) return [403, {erreur: NON_PAYEE}];
		if (!droits(liste(L)).offre) return [403, {erreur: NON_PAYEE}];
		const plein = placer(L, ordinateur, nom_ordinateur); if (plein) return plein;
		await garderL(env, L);
		return [200, await reponse(env, L, ordinateur)];
	}
	// le numéro seul ne suffit pas (ils se suivent) : il faut aussi l'adresse e-mail de la commande
	if (!memeEmail(o.email, email)) return [404, {erreur: INTROUVABLE}];
	if (!payee(o)) return [403, {erreur: NON_PAYEE}];
	const toutes = await commandes(env, `email:"${String(o.email).replace(/"/g, '')}"`);
	if (!toutes.some((x) => x.nom === o.nom)) toutes.push(o);
	const d = droits(toutes);
	if (!d.offre) return [403, {erreur: 'Cette commande ne contient pas Clap. Pour une nouveauté ou un passage à Pilote, active Clap avec la commande de Clap lui-même.'}];
	const L = (await lireL(env, d.base)) || {base: d.base, email: o.email, nom: null, ordinateurs: [], liees: [], connues: {}, creee_le: new Date().toISOString()};
	for (const x of toutes) L.connues[x.nom] = {statut: x.statut, annulee: x.annulee, lignes: x.lignes};
	L.nom = toutes.find((x) => x.client)?.client || L.nom;
	const plein = placer(L, ordinateur, nom_ordinateur); if (plein) return plein;
	await garderL(env, L);
	return [200, await reponse(env, L, ordinateur)];
}
async function verifier(env, {licence, ordinateur}) {
	const L = await lireL(env, licence);
	if (!L) return [404, {retiree: true, message: 'Licence inconnue : active de nouveau Clap avec ton adresse e-mail et ton numéro de commande.'}];
	const moi = L.ordinateurs.find((x) => x.id === ordinateur);
	if (!moi) return [404, {retiree: true, message: 'Clap a été retiré de cet ordinateur : active-le de nouveau avec ton adresse e-mail et ton numéro de commande.'}];
	// 3.29 : la boutique ne répond pas (accès retiré, panne) : la licence garde son dernier état connu, comme pour une commande
	// qu'on ne voit plus. Avant, le service répondait 503, et au bout de 21 jours tous les Clap se bloquaient d'un coup.
	try { await rafraichir(env, L); } catch (e) { console.log('boutique injoignable, dernier état connu :', String(e?.message || e).slice(0, 60)); }
	moi.vu = Date.now();
	await garderL(env, L);
	return [200, await reponse(env, L, ordinateur)];
}
async function liberer(env, {licence, ordinateur}) {
	const L = await lireL(env, licence); if (!L) return [200, {ok: true}];
	L.ordinateurs = L.ordinateurs.filter((x) => x.id !== ordinateur); await garderL(env, L);
	return [200, {ok: true}];
}
async function ajouter(env, {licence, ordinateur, commande: c, email}) {
	const L = await lireL(env, licence);
	if (!L || !L.ordinateurs.some((x) => x.id === ordinateur)) return [404, {erreur: 'Active d’abord Clap sur cet ordinateur.'}];
	const o = await commande(env, c);
	if (!o || !memeEmail(o.email, email)) return [404, {erreur: 'Je ne trouve pas cette commande avec cette adresse e-mail.'}];
	if (!(L.liees || []).includes(o.nom)) L.liees = [...(L.liees || []), o.nom];
	await rafraichir(env, L); await garderL(env, L);
	return [200, await reponse(env, L, ordinateur)];
}
async function telecharger(env, u) {
	const page = (texte, code = 404) => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Clap</title><body style="font:17px/1.5 system-ui;max-width:560px;margin:60px auto;padding:0 16px"><h1>Clap</h1><p>${texte}</p></body>`, {status: code, headers: {'Content-Type': 'text/html; charset=utf-8'}});
	const systeme = u.searchParams.get('systeme') === 'mac' ? 'mac' : 'windows';
	const inconnue = 'Je ne trouve pas cette commande. Utilise le lien de ton e-mail de commande, ou écris-nous.';
	let o = null, panne = null, d;
	try { o = await commande(env, u.searchParams.get('commande')); } catch (e) { panne = e; }
	if (!o) {
		// 3.29 : le lien de l'e-mail de commande ne marchait plus après 60 jours (la boutique ne montre plus la commande) : la
		// licence rangée à la première activation répond, avec la même adresse e-mail exigée
		const L = await licenceConnue(env, u.searchParams.get('commande'), u.searchParams.get('email'));
		if (!L) { if (panne) throw panne; return page(inconnue); }
		d = droits(liste(L));
	} else {
		if (!memeEmail(o.email, u.searchParams.get('email'))) return page(inconnue);
		const toutes = await commandes(env, `email:"${String(o.email).replace(/"/g, '')}"`);
		d = droits(toutes.some((x) => x.nom === o.nom) ? toutes : [...toutes, o]);
	}
	if (!d.offre) return page('Cette commande ne contient pas Clap, ou elle a été remboursée.', 403);
	const M = await (await fetch(env.MAJ_URL, {headers: {'Cache-Control': 'no-cache'}})).json().catch(() => null);
	const f = M?.telechargements?.[d.offre]?.[systeme]?.url;
	return f ? Response.redirect(f, 302) : page('Le téléchargement n’est pas encore prêt : réessaie dans un moment.', 503);
}

const NOM_PAQUET = /^(clap-(createur|pilote)-\d+(\.\d+)*-maj|nouveaute-[a-z0-9-]{1,40}-\d+(\.\d+)*)\.zip$/;
export const nomPaquetOk = (n) => NOM_PAQUET.test(String(n || ''));
async function paquet(env, nom, req) {
	if (!nomPaquetOk(nom)) return new Response('Paquet inconnu.', {status: 404});
	const base = String(env.MAJ_URL || '').replace(/[^/]+$/, '');
	// 3.29 : la suite d'un téléchargement coupé (en-tête Range, une seule plage « bytes=N- ») est demandée telle quelle au
	// rangement, pour que Clap ne reprenne pas 190 Mo de zéro. Sans cet en-tête, rien ne change.
	const plage = String(req?.headers?.get('Range') || ''), suite = /^bytes=\d+-\d*$/.test(plage);
	const r = suite ? await fetch(base + nom, {headers: {Range: plage}}) : await fetch(base + nom);
	if (suite && r.status === 416) return new Response('Plage refusée.', {status: 416, headers: {'Content-Range': r.headers.get('Content-Range') || 'bytes */*', 'Accept-Ranges': 'bytes'}});
	if (!r.ok) return new Response('Paquet introuvable.', {status: r.status === 404 ? 404 : 502});
	const h = new Headers({'Content-Type': 'application/zip', 'Cache-Control': 'public, max-age=86400', 'Accept-Ranges': 'bytes'});
	const l = r.headers.get('Content-Length'); if (l) h.set('Content-Length', l);
	if (r.status === 206) {
		// une suite sans son étendue serait prise pour le paquet entier : refusée (Clap reprend alors du début)
		const etendue = suite ? r.headers.get('Content-Range') : null;
		if (!etendue) return new Response('Paquet introuvable.', {status: 502});
		h.set('Content-Range', etendue);
		return new Response(r.body, {status: 206, headers: h});
	}
	return new Response(r.body, {status: 200, headers: h});
}

// ——— Clap sur le téléphone depuis partout (app/partout.mjs) : le lien fixe /tel/<clé> mène à l'adresse du jour ———
// Clap inscrit l'adresse de son passage (https://….trycloudflare.com/t/<code>/) sous l'empreinte de sa clé ; la clé elle-même
// n'est jamais rangée. Un ordinateur n'a qu'un lien à la fois : une nouvelle clé (nouveau code secret) efface l'ancien.
const TEL_TTL = 40 * 86400;
const ADRESSE_TEL = /^https:\/\/[a-z0-9-]+\.trycloudflare\.com\/t\/[A-Za-z0-9_-]{6,40}\/$/;
const CLE_TEL = /^[A-Za-z0-9_-]{20,64}$/;
export async function empreinteCle(cle) {
	const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('clap-tel|' + String(cle))));
	return [...h].map((x) => x.toString(16).padStart(2, '0')).join('');
}
async function inscrireTel(env, {licence, ordinateur, cle, adresse, proprio}) {
	if (!CLE_TEL.test(String(cle || '')) || !ADRESSE_TEL.test(String(adresse || ''))) return [400, {erreur: 'Demande incomplète.'}];
	let L;
	if (proprio !== undefined) {
		// la copie personnelle du vendeur (sans licence) : sa clé de propriétaire, tirée du secret maître
		const attendu = await secretDe(await maitre(env), 'proprio');
		if (!/^[a-f0-9]{24}$/.test(String(ordinateur || '')) || !egal(String(proprio), attendu)) return [404, {erreur: 'Active d’abord Clap sur cet ordinateur.'}];
		L = {base: 'proprio'};
	} else {
		L = await lireL(env, licence);
		if (!L || !L.ordinateurs.some((x) => x.id === ordinateur)) return [404, {erreur: 'Active d’abord Clap sur cet ordinateur.'}];
	}
	const k = await empreinteCle(cle), avant = await env.LICENCES.get(`telordi:${L.base}:${ordinateur}`);
	if (avant && avant !== k) await env.LICENCES.delete('tel:' + avant);
	await env.LICENCES.put('tel:' + k, adresse, {expirationTtl: TEL_TTL});
	if (avant !== k) await env.LICENCES.put(`telordi:${L.base}:${ordinateur}`, k, {expirationTtl: TEL_TTL});
	return [200, {ok: true}];
}
/** comparaison sans fuite de temps (deux textes de même longueur) */
function egal(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
const echapper = (t) => String(t).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
function pageTel(titre, texte, {cible = null, icone = null, code = 200} = {}) {
	return new Response(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Clap</title>
<meta name="apple-mobile-web-app-title" content="Clap"><meta name="theme-color" content="#0b0d1c">${icone ? `<link rel="apple-touch-icon" href="${echapper(icone)}"><link rel="icon" href="${echapper(icone)}">` : ''}
<style>body{margin:0;background:#0b0d1c;color:#eef0ff;font:17px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;padding:24px;box-sizing:border-box}div{max-width:440px}h1{font-size:23px;margin:0 0 12px}p{color:#a6acd6;margin:0 0 12px}ol{color:#a6acd6;padding-left:22px}b{color:#eef0ff}a.b{display:block;text-align:center;margin-top:20px;padding:16px;border-radius:14px;background:#ffcf33;color:#13152b;font-weight:800;text-decoration:none}</style></head>
<body><div><h1>${titre}</h1>${texte}${cible ? `<a class="b" href="${echapper(cible)}">Ouvrir Clap</a>` : ''}</div>
<script>try{var u=new URL(location.href);if(u.searchParams.has('ajouter')){u.searchParams.delete('ajouter');history.replaceState(null,'',u.pathname+u.search);}}catch(e){}</script></body></html>`,
		{status: code, headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex'}});
}
export async function ouvrirTel(env, u, cle) {
	const adresse = CLE_TEL.test(cle) ? await env.LICENCES.get('tel:' + await empreinteCle(cle)) : null;
	if (!adresse) return pageTel('Ce lien Clap ne marche plus', '<p>Le code secret a peut-être été changé. Sur l’ordinateur, ouvre Clap › Coulisses › Diffusion, et scanne le nouveau code.</p>', {code: 404});
	const base = new URL(adresse).origin, icone = base + '/images/clap-192.png';
	const suite = u.searchParams.get('suite');
	const cible = adresse + (suite && /^\/(?!\/)[^\s\\]*$/.test(suite) && suite.length < 400 ? '?suite=' + encodeURIComponent(suite) : '');
	// l'ordinateur répond-il ? (Clap ouvert, passage actif) : sinon, on le dit au lieu d'une page d'erreur de Cloudflare
	const vivant = await fetch(icone, {method: 'GET', signal: AbortSignal.timeout(6000)}).then((r) => r.ok).catch(() => false);
	if (u.searchParams.has('ajouter')) return pageTel('Garde Clap sur ton téléphone',
		`<p>Ce lien ouvre Clap où que tu sois, en Wi-Fi ou en 4G, tant que ton ordinateur est allumé avec Clap ouvert.</p><ol><li><b>iPhone</b> : touche le bouton Partager, puis <b>Sur l’écran d’accueil</b>.</li><li><b>Android</b> : touche les trois points, puis <b>Ajouter à l’écran d’accueil</b>.</li></ol><p>L’icône Clap apparaît avec tes applications.</p>${vivant ? '' : '<p><b>Ton ordinateur ne répond pas pour l’instant</b> : Clap y est fermé, ou il est éteint.</p>'}`, {cible: vivant ? cible : null, icone});
	if (!vivant) return pageTel('Ton ordinateur ne répond pas', '<p>Clap travaille sur ton ordinateur : il doit être allumé, avec Clap ouvert et relié à Internet. Rallume-le, puis touche de nouveau l’icône Clap.</p>', {icone, code: 503});
	return new Response(null, {status: 302, headers: {Location: cible, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer'}});
}

export default {
	async fetch(req, env) {
		const u = new URL(req.url), ok = (code, j) => new Response(JSON.stringify(j), {status: code, headers: {'Content-Type': 'application/json; charset=utf-8'}});
		try {
			if (req.method === 'GET' && u.pathname === '/telecharger') return await telecharger(env, u);
			if (req.method === 'GET' && u.pathname === '/') return ok(200, {service: 'licences Clap'});
			const pq = u.pathname.match(/^\/paquet\/([^/]+)$/); if (req.method === 'GET' && pq) return await paquet(env, pq[1], req);
			const t = u.pathname.match(/^\/tel\/([^/]+)\/?$/); if (req.method === 'GET' && t) return await ouvrirTel(env, u, t[1]);
			if (req.method !== 'POST') return ok(405, {erreur: 'Méthode refusée.'});
			const corps = await req.json().catch(() => ({}));
			const f = {'/activer': activer, '/verifier': verifier, '/liberer': liberer, '/ajouter': ajouter, '/tel': inscrireTel, '/factures': factures}[u.pathname];
			if (!f) return ok(404, {erreur: 'Inconnu.'});
			const [code, j] = await f(env, corps);
			return ok(code, j);
		} catch (e) {
			// Shopify ne répond pas : Clap réessaiera (il continue 21 jours sans vérification)
			return ok(503, {erreur: 'Le service de licence est momentanément indisponible : réessaie dans un moment.', detail: String(e?.message || e).slice(0, 120)});
		}
	},
};
