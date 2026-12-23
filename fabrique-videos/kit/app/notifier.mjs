// Les alertes sur le téléphone, même loin de l'ordinateur (Clap Créateur et Clap Pilote), par ntfy : une application gratuite
// (Android et iPhone), sans compte. Clap envoie au serveur public ntfy.sh, sur un « sujet » secret tiré au hasard ;
// le téléphone y est abonné en scannant un code QR. Une vidéo jointe reste au plus quelques heures sur ce serveur.
// Quand Clap est ouvert au téléphone (Coulisses › Diffusion), chaque alerte porte un lien qui ouvre la bonne vidéo dans Clap,
// sur le téléphone (même Wi-Fi) : il ne contient jamais le code secret (le téléphone a déjà son jeton).
// Réglages : donnees/notifications.json = {actif, sujet, serveur, quoi: {valider, publier, problemes, succes}, envoyees: {clé: date}}.
export function installer(ctx) {
	const {fs, path, D, RACINE, PY, json, lire, liste, dossier, journal, corpsJson, envoyer, controleOk, routes, spawn, crypto, ecrireJson, P} = ctx;
	const lienTel = ctx.lienTel || (() => null);
	const F = path.join(D, 'notifications.json');
	const QUOI = {valider: true, publier: true, problemes: true, succes: true};
	const NOMS_RESEAUX = {tiktok: 'TikTok', tiktok_business: 'TikTok', youtube: 'YouTube', instagram: 'Instagram', facebook: 'Facebook', threads: 'Threads', x: 'X', bluesky: 'Bluesky', linkedin: 'LinkedIn'};
	const reglages = () => { const r = json(F, {}); return {actif: false, serveur: 'https://ntfy.sh', ...r, quoi: {...QUOI, ...(r.quoi || {})}, envoyees: r.envoyees || {}}; };
	const garder = (r) => ecrireJson(F, r);
	const nouveauSujet = () => 'clap-' + crypto.randomBytes(15).toString('base64url').replace(/[^A-Za-z0-9]/g, '').slice(0, 20).toLowerCase();
	const lien = (r) => r.sujet ? {web: `${r.serveur}/${r.sujet}`, appli: `ntfy://${r.serveur.replace(/^https?:\/\//, '')}/${r.sujet}`} : null;

	/** envoie une alerte ; fichier = une vidéo à joindre (une version légère pour le téléphone est fabriquée si besoin) */
	async function alerter({titre, message, tags = [], priorite = 3, fichier = null, nomFichier = null, lien = null}) {
		const r = reglages(); if (!r.actif || !r.sujet) return false;
		const q = new URLSearchParams({title: titre, message, priority: String(priorite)});   // l'émoji est déjà dans le titre : pas d'étiquette en plus
		// toucher l'alerte ouvre la bonne vidéo dans Clap, sur le téléphone (même Wi-Fi), et un bouton « Ouvrir dans Clap »
		if (lien) { q.set('click', lien); q.set('actions', `view, Ouvrir dans Clap, ${lien}`); }
		// sans pièce jointe : le texte est dans le corps ; avec une vidéo : la vidéo est le corps, le texte passe dans l'adresse
		let methode = 'POST', corps = message, entetes = {};
		const leger = fichier && fs.existsSync(fichier) ? await versionTelephone(fichier) : null;
		if (leger) { methode = 'PUT'; corps = fs.readFileSync(leger); q.set('filename', nomFichier || path.basename(fichier)); entetes = {'Content-Type': 'video/mp4'}; }
		else q.delete('message');
		try {
			const rep = await fetch(`${r.serveur}/${r.sujet}?${q}`, {method: methode, headers: entetes, body: corps, signal: AbortSignal.timeout(5 * 60000)});
			if (!rep.ok) { journal('alerte refusée', rep.status, (await rep.text().catch(() => '')).slice(0, 200)); return false; }
			return true;
		} catch (e) { journal('alerte impossible', String(e.message || e)); return false; }
	}
	/** une copie de 14 Mo au plus (la limite des pièces jointes de ntfy.sh est de 15 Mo), ou null */
	function versionTelephone(f) {
		if (fs.statSync(f).size <= 14e6) return Promise.resolve(f);
		const sortie = f.replace(/\.mp4$/i, '') + '-telephone.mp4';
		if (fs.existsSync(sortie) && fs.statSync(sortie).mtimeMs >= fs.statSync(f).mtimeMs) return Promise.resolve(fs.statSync(sortie).size <= 14e6 ? sortie : null);
		return new Promise((ok) => {
			const p = spawn(PY, [path.join(RACINE, 'outils', 'version_tel.py'), f, sortie], {cwd: RACINE, windowsHide: true});
			p.on('close', (code) => ok(code === 0 && fs.existsSync(sortie) && fs.statSync(sortie).size <= 14e6 ? sortie : null));
			p.on('error', () => ok(null));
		});
	}

	// ——— ce qui mérite une alerte : on regarde l'état toutes les minutes, et chaque événement n'est envoyé qu'une fois ———
	function heurePrevue(e, v) {
		// 3.33 : celui qui publie lui-même est prévenu dix minutes avant l'heure de son programme (avant : la minute tirée au hasard pour les
		// départs automatiques, jusqu'à 30 minutes trop tôt ou 10 minutes en retard sur l'heure que Clap lui avait donnée)
		const quand = v.diffusion && (v.diffusion.mode !== 'auto' && v.diffusion.creneau || v.diffusion.prevue);
		if (quand) { const d = new Date(quand); return isNaN(d) ? null : d; }
		const p = v.publier; if (!p) return null;
		const m = String(p.heure || '').match(/(\d{1,2})\s*[h:]\s*(\d{0,2})/); if (!m) return null;
		let d; if (p.jour && e.plan_debut) { d = new Date(e.plan_debut + 'T12:00:00'); d.setDate(d.getDate() + Number(p.jour) - 1); } else return null;
		d.setHours(Number(m[1]), Number(m[2] || 0), 0, 0); return d;
	}
	/** la liste des événements du moment : [{cle, quoi, titre, message, tags, priorite, fichier?}] */
	function evenements() {
		const L = [];
		for (const cpt of liste().comptes) {
			const e = lire(cpt.id), nom = e.chaine?.nom || e.chaine?.noms?.[e.chaine?.nom_choisi]?.nom || cpt.nom || cpt.id, V = Object.values(e.videos || {});
			const pub = e.publication_auto || {}, auto = pub.actif && pub.service === 'postforme';
			const dep = json(path.join(dossier(cpt.id), 'depenses.json'), []), pilote = !!e.pilote?.actif;
			// 1. les cartes « À toi » du plateau (sauf celles que Pilote va décider lui-même)
			const QUOI_ = {payer: 'la voix à payer', publier: 'prête à publier', revoir: 'à revoir', moteur: 'le moteur vidéo à réparer', prix: 'le prix de la voix à recalculer', textes: 'les textes de publication à écrire'};
			const attend = V.map((v) => ({v, a: P.clapAToi(e, v, controleOk(cpt.id, v))})).filter(({v, a}) => a && !(pilote && (a === 'publier' || (a === 'payer' && P.clapDansPlafond(e, v, dep)))));
			// une seule alerte pour tout ce qui attend, envoyée seulement quand quelque chose de nouveau s'y ajoute
			if (attend.length) L.push({cle: `atoi:${cpt.id}`, cles: attend.map(({v, a}) => `atoi:${cpt.id}:${v.id}@${a}`), quoi: 'valider', tags: ['point_right'], lien: lienTel(cpt.id, attend.length === 1 ? attend[0].v.id : null),
				titre: attend.length === 1 ? `👉 « ${attend[0].v.titre || attend[0].v.id} » : à toi` : `👉 ${attend.length} cartes t'attendent`,
				message: `${nom} : ` + attend.slice(0, 4).map(({v, a}) => `« ${v.titre || v.id} », ${a === 'payer' ? (P.clapPrix(v) === 0 ? 'la voix gratuite à lancer' : 'la voix à payer (' + String((P.clapPrix(v) || 0).toFixed(2)).replace('.', ',') + ' €)') : QUOI_[a]}`).join(' ; ')
					+ `. Les cartes « À toi » sont sur le plateau de Clap (et sur ton téléphone, sur le même Wi-Fi).`});
			// le plafond de Pilote atteint : une voix attend l'utilisateur
			const mois = new Date().toISOString().slice(0, 7);
			if (pilote && attend.some(({a}) => a === 'payer')) L.push({cle: `plafond:${cpt.id}:${mois}`, quoi: 'problemes', tags: ['warning'], priorite: 4,
				lien: lienTel(cpt.id, null), titre: `⚠️ Plafond de Pilote atteint (${nom})`, message: `Pilote a dépensé ce que tu lui as permis ce mois-ci. Les voix suivantes t'attendent sur le plateau : « Je paie la voix », ou relève le plafond dans les coulisses.`});
			for (const v of V) {
				// 2. l'heure de publier à la main (publication sur le téléphone, ou un son TikTok à ajouter)
				const h = heurePrevue(e, v), fini = P.clapMontee(v) && v.diffusion && controleOk(cpt.id, v);
				const tiktokMain = !!v.son_tiktok, aLaMain = v.diffusion?.mode !== 'auto' || tiktokMain;
				if (fini && !v.publiee && aLaMain && h && Date.now() >= h.getTime() - 10 * 60000 && Date.now() < h.getTime() + 6 * 3600e3) {
					const son = v.son_tiktok;
					const f = tiktokMain && v.video?.tiktok ? path.join(dossier(cpt.id), v.video.tiktok) : path.join(dossier(cpt.id), v.video.fichier);
					L.push({cle: `publier:${cpt.id}:${v.id}`, quoi: 'publier', tags: ['iphone'], priorite: 4, fichier: f, nomFichier: `${v.id}.mp4`, lien: lienTel(cpt.id, v.id),
						titre: `📲 C'est l'heure de publier « ${v.titre || v.id} »`,
						message: (son ? `Sur TikTok, ajoute le son « ${son.titre} »${son.artiste ? ' de ' + son.artiste : ''}${son.moment ? ', à partir de ' + son.moment : ''}${son.volume ? ', volume ' + son.volume : ''}. ` : '')
							+ (auto && tiktokMain ? 'Les autres réseaux sont publiés tout seuls. ' : '') + 'La vidéo est jointe.'
							+ (v.publication?.tiktok ? `\n\nTexte à copier :\n${String(v.publication.tiktok).slice(0, 2200)}` : '')});
				}
				// 3. les problèmes
				if (v.publication_auto?.statut === 'erreur') L.push({cle: `pub-erreur:${cpt.id}:${v.id}:${v.publication_auto.essais || 0}`, quoi: 'problemes', tags: ['warning'], priorite: 4, lien: lienTel(cpt.id, v.id),
					titre: `⚠️ « ${v.titre || v.id} » n'a pas pu être publiée`, message: String(v.publication_auto.message || 'Ouvre Clap pour voir pourquoi.').slice(0, 300)});
				// publiée ailleurs, mais un réseau l'a refusée (TikTok le 3 décembre 2026) : ça se dit aussi
				const refus = v.publication_auto?.statut === 'publiee' ? (v.publication_auto.resultats || []).filter((x) => !x.ok) : [];
				if (refus.length) { const noms = [...new Set(refus.map((x) => NOMS_RESEAUX[x.reseau] || x.reseau))].join(' et ');
					L.push({cle: `pub-refus:${cpt.id}:${v.id}:${v.publication_auto.essais || 0}`, quoi: 'problemes', tags: ['warning'], priorite: 4, lien: lienTel(cpt.id, v.id),
						titre: `⚠️ « ${v.titre || v.id} » n'est pas partie sur ${noms}`, message: ('Les autres réseaux l’ont bien reçue. Ouvre Clap : un bouton la renvoie seulement là où elle manque.' + (refus[0].message ? `\n\nRéponse du réseau (en anglais) : ${refus[0].message}` : '')).slice(0, 300)}); }
				if (['bloquee', 'erreur'].includes(v.controle?.statut) && !v.publiee) L.push({cle: `controle:${cpt.id}:${v.id}:${v.controle.statut}`, quoi: 'problemes', tags: ['warning'], lien: lienTel(cpt.id, v.id),
					titre: `⚠️ « ${v.titre || v.id} » est à revoir`, message: 'Le contrôleur a trouvé un problème que Clap n’a pas pu corriger seul. Ouvre Clap pour décider.'});
			}
			for (const d of e.demandes || []) if (d.statut === 'erreur' && d.quand && Date.now() - new Date(d.quand).getTime() < 3 * 86400e3)
				L.push({cle: `demande:${cpt.id}:${d.id}`, quoi: 'problemes', tags: ['warning'], priorite: 4, lien: lienTel(cpt.id, d.video && e.videos?.[d.video] ? d.video : null), titre: `⚠️ Clap est bloqué (${nom})`, message: String(d.reponse || d.erreur || 'Ouvre Clap pour voir ce qui bloque.').slice(0, 300)});
			// 4. les bonnes nouvelles : une vidéo qui fait au moins 3 fois plus de vues que la moyenne des autres
			const vues = V.map((v) => ({v, n: Number(v.resultats?.vues) || 0})).filter((x) => x.n > 0);
			for (const x of vues) {
				const autres = vues.filter((y) => y !== x); if (autres.length < 3) continue;
				const moy = autres.reduce((a, y) => a + y.n, 0) / autres.length;
				if (x.n >= 3 * moy && x.n >= 1000) L.push({cle: `succes:${cpt.id}:${x.v.id}`, quoi: 'succes', tags: ['tada'], lien: lienTel(cpt.id, x.v.id),
					titre: `🎉 « ${x.v.titre || x.v.id} » décolle`, message: `${x.n.toLocaleString('fr-FR')} vues, ${Math.round(x.n / moy)} fois plus que d’habitude. Clap en tient compte pour la suite.`});
			}
		}
		return L;
	}
	let occupe = false;
	async function tour() {
		const r = reglages(); if (!r.actif || occupe) return; occupe = true;
		try {
			// les réglages sont relus avant chaque écriture : un envoi peut durer, et il a pu changer ses réglages entre-temps
			const noter = (f) => { const x = reglages(); f(x); garder(x); };
			for (const ev of evenements()) {
				const cles = ev.cles || [ev.cle];
				if (cles.every((k) => r.envoyees[k]) || !r.quoi[ev.quoi]) continue;
				const quand = new Date().toISOString();
				for (const k of cles) r.envoyees[k] = quand;
				noter((x) => { for (const k of cles) x.envoyees[k] = quand; });   // noté avant l'envoi : jamais deux fois la même alerte
				if (await alerter(ev)) continue;
				// pas partie (Internet coupé, serveur des alertes injoignable) : elle repart au tour suivant, 3 essais en tout
				noter((x) => { const n = (x.ratees = x.ratees || {}, x.ratees[cles[0]] = (x.ratees[cles[0]] || 0) + 1);
					if (n < 3) for (const k of cles) { delete x.envoyees[k]; delete r.envoyees[k]; } });
			}
			// on oublie les vieilles alertes (plus de 30 jours)
			noter((x) => { for (const [k, d] of Object.entries(x.envoyees)) if (Date.now() - new Date(d).getTime() > 30 * 86400e3) { delete x.envoyees[k]; if (x.ratees) delete x.ratees[k]; } });
		} catch (e) { journal('alertes', String(e.message || e)); } finally { occupe = false; }
	}
	const minuterie = setInterval(tour, 60000);
	/** à l'activation, tout ce qui existe déjà est considéré comme envoyé : on ne réveille pas le téléphone avec le passé */
	function marquerLePasse(r) { for (const ev of evenements()) for (const k of ev.cles || [ev.cle]) r.envoyees[k] = r.envoyees[k] || new Date().toISOString(); }

	Object.assign(routes, {
		async 'POST /api/notifications'(req, res) {
			const {action, quoi} = await corpsJson(req); const r = reglages();
			if (action === 'activer') { if (!r.sujet) r.sujet = nouveauSujet(); r.actif = true; marquerLePasse(r); garder(r); }
			else if (action === 'arreter') { r.actif = false; garder(r); }
			else if (action === 'nouveau_code') { r.sujet = nouveauSujet(); garder(r); }
			else if (action === 'quoi' && quoi && typeof quoi === 'object') { for (const k of Object.keys(QUOI)) if (k in quoi) r.quoi[k] = !!quoi[k]; garder(r); }
			else if (action === 'essai') {
				const ok = await alerter({titre: '✅ Clap est relié à ton téléphone', message: 'Tu recevras ici ce qui t’attend, l’heure de publier, les problèmes et les bonnes nouvelles.', tags: ['white_check_mark']});
				return envoyer(res, ok ? 200 : 400, JSON.stringify(ok ? {ok: true} : {erreur: 'L’alerte n’est pas partie : vérifie la connexion à Internet de l’ordinateur, puis réessaie.'}));
			}
			envoyer(res, 200, JSON.stringify(etat()));
		},
	});
	function etat() { const r = reglages(); return {actif: r.actif, quoi: r.quoi, lien: r.actif ? lien(r) : null, sujet: r.actif ? r.sujet : null}; }
	return {etat, alerter, tour, evenements, arreter: () => clearInterval(minuterie)};
}
