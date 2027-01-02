// La partie automatique de Clap (offre Clap Pilote) : publication par Post for Me, lecture des vues, Pilote (les deux décisions
// prises à la place de l'utilisateur, dans son plafond) et heures ajustées. Ce fichier n'est pas dans le paquet Clap Créateur ; le serveur le charge seulement si la licence est « pilote ».
export function installer(ctx) {
	const {fs, path, D, RACINE, PY, ENV_CLAUDE, attendreOutil, json, lire, modifier, liste, dossier, compteDe, journal, nouvelId, corpsJson, envoyer, controleOk, routes, P, executer} = ctx;
	const moteurPret = ctx.moteurPret || (() => false), lancerReparation = ctx.lancerReparation || (() => {}), voixPayee = ctx.voixPayee || (() => false);
	const minuteries = [];
	const setInterval_ = (f, ms) => minuteries.push(setInterval(f, ms)), setTimeout_ = (f, ms) => minuteries.push(setTimeout(f, ms));
	// ——— la publication automatique, par Post for Me (un service qui ne fait que publier, avec ses propres autorisations
	// déjà accordées par TikTok, YouTube et Meta : 10 $ par mois, comptes illimités, 1 000 publications par mois) ———
	const PFM = (process.env.POSTFORME_API || 'https://api.postforme.dev').replace(/\/$/, '');
	const RESEAUX_OK = new Set(['tiktok', 'tiktok_business', 'youtube', 'instagram', 'facebook', 'threads', 'x', 'bluesky', 'linkedin']);
	const RESEAUX_RELIER = ['tiktok', 'youtube', 'instagram', 'facebook', 'threads'];   // reliables d'un clic depuis Clap
	const NOM_RESEAU = {tiktok: 'TikTok', tiktok_business: 'TikTok', youtube: 'YouTube', instagram: 'Instagram', facebook: 'Facebook', threads: 'Threads', x: 'X', bluesky: 'Bluesky', linkedin: 'LinkedIn'};
	// ——— à quelle chaîne appartient chaque compte de réseau ———
	// l'étiquette (external_id) d'un compte de réseau : « clap:<chaîne> », posée quand l'utilisateur coche le compte dans une
	// chaîne. Jamais envoyée au moment de relier : Post for Me refuse de relier de nouveau un compte qu'il connaît déjà sous
	// une autre étiquette (« External Id already exists for account … », vu le 2 décembre 2026). Les étiquettes à suffixe de
	// 2.67 (« clap:<chaîne>:<…> ») se lisent pareil.
	const ETIQUETTE = (c) => `clap:${c}`;
	const CHAINE_DE = (etiquette) => (String(etiquette || '').startsWith('clap:') ? String(etiquette).slice(5).split(':')[0] || null : null);
	/** les comptes Post for Me déjà cochés par les AUTRES chaînes : id -> {id, nom} de la chaîne */
	function comptesDesChaines(sauf) {
		const m = new Map();
		for (const cpt of liste().comptes) {
			if (cpt.id === sauf) continue;
			for (const a of lire(cpt.id).publication_auto?.comptes || []) if (!m.has(String(a.id))) m.set(String(a.id), {id: cpt.id, nom: cpt.nom || cpt.id});
		}
		return m;
	}
	/** pour chaque compte : `ailleurs` = une autre chaîne s'en sert déjà (`chaine` = laquelle ; il ne se coche pas ici) ;
	 *  `ici` = il est à cette chaîne (coché ici, ou relié depuis elle : `nouveau`, à cocher) ; `relie_depuis` = relié depuis
	 *  une autre chaîne qui ne s'en sert pas encore (il reste libre). Ordre : ceux d'ici, les libres, ceux des autres chaînes. */
	function rangerComptes(L, c) {
		const autres = comptesDesChaines(c), chaines = new Map(liste().comptes.map((x) => [x.id, x.nom || x.id]));
		const coches = new Set((lire(c).publication_auto?.comptes || []).map((a) => String(a.id)));
		const R = L.map(({etiquette, ...a}) => {
			const lab = CHAINE_DE(etiquette), autre = autres.get(a.id);
			if (autre) return {...a, ailleurs: true, chaine: autre};
			if (coches.has(a.id)) return {...a, ici: true};
			if (lab === c) return {...a, ici: true, nouveau: true};
			// relié depuis une autre chaîne (même pas encore enregistré là-bas) : il est à elle, jamais « libre » ici
			return lab && chaines.has(lab) ? {...a, ailleurs: true, relie_depuis: {id: lab, nom: chaines.get(lab)}, chaine: {id: lab, nom: chaines.get(lab)}} : a;
		});
		const rang = (a) => (a.ici ? 0 : a.ailleurs ? 2 : 1);
		return R.sort((a, b) => rang(a) - rang(b));
	}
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
		// la vraie raison d'un refus est dans `errors` (une liste) ; `message` ne dit que « Invalid Request » (vu le 4 décembre 2026)
		const E = (Array.isArray(j?.errors) ? j.errors : []).map((x) => typeof x === 'string' ? x : String(x?.message || x?.error || JSON.stringify(x))).filter(Boolean);
		const dits = [...new Set(E.map(raisonPFM).filter(Boolean))];
		if (dits.length) return dits.join(' ');
		const m = E.length ? E : (j?.message || j?.error?.message || (typeof j?.error === 'string' ? j.error : ''));
		return m && String(m) !== 'Invalid Request' ? `Post for Me a refusé (son message, en anglais : « ${String(Array.isArray(m) ? m.join(' ; ') : m).slice(0, 200)} »).` : `Post for Me a répondu ${r.status} : réessaie dans un moment.`;
	}
	/** une raison de refus de Post for Me, en français ; null si on ne la connaît pas */
	function raisonPFM(t) {
		t = String(t || '');
		if (/social account/i.test(t) && /(invalid|not owned|not found)/i.test(t)) return 'Un des réseaux cochés n’existe plus chez Post for Me (il a peut-être été débranché puis rebranché) : ouvre la page « Publication auto » et coche de nouveau tes réseaux.';
		if (/scheduled_at/i.test(t)) return 'L’heure prévue était déjà passée au moment de l’envoi : renvoie la vidéo, elle partira tout de suite.';
		if (/caption/i.test(t) && /required|empty/i.test(t)) return 'Le texte de la publication est vide : Clap doit l’écrire avant l’envoi.';
		if (/media|url/i.test(t)) return 'Post for Me n’a pas pu lire le fichier de la vidéo : réessaie dans un moment.';
		return null;
	}
	/** une liste de comptes sans doublon (le même compte coché deux fois faisait refuser toute la publication) */
	const sansDoublon = (L) => { const vu = new Set(); return (L || []).filter((a) => a && !vu.has(String(a.id)) && vu.add(String(a.id))); };
	const texteErreur = (x) => !x ? '' : typeof x === 'string' ? x : String(x.message || x.error || JSON.stringify(x)).slice(0, 200);
	/** l'heure prévue de la vidéo, en date locale « AAAA-MM-JJTHH:MM:00 », ou null */
	function heurePrevue(e, v) {
		if (v.diffusion?.prevue) return v.diffusion.prevue;   // l'heure décidée par « Je publie » (ou par Pilote)
		const p = v.publier; if (!p) return null;
		const m = String(p.heure || '').match(/(\d{1,2})\s*[h:]\s*(\d{0,2})/); if (!m) return null;
		let d; if (p.jour && e.plan_debut) { d = new Date(e.plan_debut + 'T12:00:00'); d.setDate(d.getDate() + Number(p.jour) - 1); } else d = new Date();
		const j = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
		return `${j}T${m[1].padStart(2, '0')}:${(m[2] || '00').padStart(2, '0')}:00`;
	}
	const norme = (k) => k === 'tiktok_business' ? 'tiktok' : k;
	/** `seulement` : publiée sur certains réseaux, refusée par d'autres (« La renvoyer sur TikTok ») : elle repart vers ceux-là
	 *  seulement, et les réseaux qui l'ont déjà gardent leur résultat (vu le 3 décembre 2026 : TikTok manquait, en silence) */
	// une vidéo n'est jamais envoyée deux fois en même temps (double clic sur « Réessayer l'envoi », Pilote au même moment) :
	// le second appel attend le résultat du premier
	const enEnvoi = new Map();
	function publierVideo(c, id, options = {}) {
		const k = `${c}/${id}`; if (enEnvoi.has(k)) return enEnvoi.get(k);
		const p = publierVideo1(c, id, options).finally(() => enEnvoi.delete(k)); enEnvoi.set(k, p); return p;
	}
	async function publierVideo1(c, id, {maintenant = false, manuel = false, seulement = null} = {}) {
		const cle = clePFM(); if (!cle) throw new Error('Colle d’abord ta clé Post for Me (page « Publication auto »).');
		const e = lire(c), v = e.videos?.[id], pa = e.publication_auto || {};
		if (!v) throw new Error('Vidéo introuvable.');
		// un son TikTok conseillé : il ne s'ajoute que dans l'appli TikTok, donc TikTok attend l'utilisateur (une alerte le prévient).
		// 3.21 : le client choisit, pour TikTok, « publiée directement » ou « en brouillon dans ton TikTok » (`tiktok_brouillon`) : en
		// brouillon, elle part aussi chez TikTok, qui la garde dans l'application jusqu'à ce qu'il ajoute le son et la publie lui-même
		const brouillonTT = !!pa.tiktok_brouillon;
		const voulus = v.diffusion?.reseaux;   // les réseaux cochés au moment de « Je publie »
		const comptesP = pa.service === 'postforme' ? sansDoublon(pa.comptes).filter((a) => RESEAUX_OK.has(a.platform) && !(v.son_tiktok && !manuel && !brouillonTT && /^tiktok/.test(a.platform))
			&& (seulement ? seulement.includes(norme(a.platform)) : (!Array.isArray(voulus) || voulus.includes(norme(a.platform))))) : [];
		if (!comptesP.length && v.son_tiktok && !manuel && !brouillonTT) return {attente: 'tiktok'};   // seulement TikTok relié : l'utilisateur publie lui-même avec le son
		if (!comptesP.length) throw new Error('Choisis d’abord tes réseaux (page « Publication auto »).');
		if (!v.video?.fichier || /brouillon/.test(v.video.fichier)) throw new Error('La vidéo n’est pas encore finie.');
		if (!v.publication) throw new Error('Les textes de publication ne sont pas encore prêts.');
		if (!controleOk(c, v)) throw new Error('Cette vidéo n’est pas encore passée par le contrôleur (ou elle a changé depuis). Clap la publiera dès qu’elle sera validée.');
		const f = path.join(dossier(c), v.video.fichier); if (!fs.existsSync(f)) throw new Error('Le fichier de la vidéo est introuvable.');
		const P = v.publication, prevue = maintenant ? null : heurePrevue(e, v);
		let futur = !!(prevue && new Date(prevue).getTime() > Date.now() + 2 * 60000);
		const essai = Math.max(v.publication_auto?.essais || 0, v.publication_essais || 0) + 1, quand = new Date().toISOString(), ref = `clap/${c}/${id}/${essai}`;
		const avant = seulement ? v.publication_auto || {} : null;
		const garde = avant ? (avant.resultats || []).filter((x) => !seulement.includes(norme(x.reseau))).map((x) => ({...x, post_id: x.post_id || avant.post_id || null})) : [];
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
				const tiktok = {caption: legende.slice(0, 2200), title: titre, privacy_status: 'public', allow_comment: true, allow_duet: true, allow_stitch: true, is_ai_generated: true, is_draft: brouillonTT};
				// la couverture choisie par Clap (l'image la plus forte, `couverture` de config.json, celle de couverture.jpg) : sans
				// elle, chaque réseau prenait la première image venue (vu le 3 décembre 2026)
				const couv = couvertureMs(path.join(path.dirname(f), 'config.json'), duree);
				// TikTok reçoit la vidéo seule, sans moment de couverture : depuis la 2.74 (couverture envoyée), la première vidéo
				// programmée est partie sur YouTube et Instagram mais pas sur TikTok (3 décembre 2026). Champ `media` de la
				// configuration TikTok de Post for Me (il remplace celui de la publication, pour TikTok seulement).
				tiktok.media = [{url: j.media_url}];
				// en brouillon, avec un son TikTok conseillé : TikTok reçoit la version sans musique, pour que le son s'ajoute dans
				// l'application sans se mêler à la musique de Clap
				const fTT = v.video.tiktok ? path.join(dossier(c), v.video.tiktok) : null;
				if (brouillonTT && v.son_tiktok && fTT && fs.existsSync(fTT) && comptesP.some((a) => /^tiktok/.test(a.platform))) {
					const u = await pfm('/v1/media/create-upload-url', {method: 'POST'});
					if (!u.r.ok || !u.j.upload_url || !u.j.media_url) throw new Error(messagePFM(u.r, u.j));
					const put2 = await fetch(u.j.upload_url, {method: 'PUT', headers: {'Content-Type': 'video/mp4'}, body: fs.readFileSync(fTT), signal: AbortSignal.timeout(20 * 60000)});
					if (!put2.ok) throw new Error('L’envoi de la vidéo vers Post for Me a échoué : vérifie ta connexion à Internet, puis réessaie.');
					tiktok.media = [{url: u.j.media_url}];
				}
				// l'envoi du fichier peut durer : si l'heure prévue est passée entre-temps, elle part tout de suite (Post for Me refuse une
				// heure passée)
				futur = !!(prevue && new Date(prevue).getTime() > Date.now() + 60000);
				const corps = {caption: legende, social_accounts: comptesP.map((a) => a.id), media: [{url: j.media_url, thumbnail_timestamp_ms: couv}], external_id: ref,
					scheduled_at: futur ? new Date(prevue).toISOString() : null,
					platform_configurations: {
						tiktok, tiktok_business: tiktok,
						youtube: {title: titre, description: String(P.description || legende).slice(0, 5000), privacy_status: 'public', made_for_kids: false, localizations: null},
						instagram: {caption: legende.slice(0, 2200), placement: 'reels', share_to_feed: true},
						facebook: {caption: legende, placement: duree >= 3 && duree <= 90 ? 'reels' : 'timeline'},
						threads: {caption: coupeMot(legende, 500)}, x: {caption: coupeMot(legende, 270)}, bluesky: {caption: coupeMot(legende, 300)},
						linkedin: {caption: String(P.description || legende).slice(0, 3000)}}};
				({r, j} = await pfm('/v1/social-posts', {method: 'POST', corps, delai: 5 * 60000}));
				if (!r.ok) throw new Error(messagePFM(r, j));
				post = j;
			}
			etat = {statut: futur ? 'programmee' : 'envoyee', post_id: post.id || null, prevue: futur ? prevue : null, ref,
				reseaux: [...new Set([...garde.map((x) => x.reseau), ...comptesP.map((a) => a.platform)])],
				comptes: [...(avant?.comptes || []).filter((a) => !seulement.includes(norme(a.platform))), ...comptesP],
				resultats: [], ...(avant ? {precedents: garde} : {}), quand, essais: essai, manuel, message: '',
				...(brouillonTT && comptesP.some((a) => /^tiktok/.test(a.platform)) ? {brouillon_tiktok: true} : {})};
		} catch (err) {
			const message = String(err.name === 'TimeoutError' ? 'Post for Me met trop longtemps à répondre : réessaie dans un moment.' : err.message || err);
			// un renvoi raté ne fait pas oublier les réseaux où elle est déjà publiée
			etat = avant ? {...avant, renvoi_erreur: message, essais: essai} : {statut: 'erreur', message, quand, essais: essai, manuel};
		}
		modifier(c, (x) => { const vv = x.videos?.[id]; if (vv) { vv.publication_auto = etat; delete vv.attente_envoi; } });
		journal(avant ? 'renvoi' : 'publication', c, id, etat.renvoi_erreur ? 'erreur' : etat.statut, etat.renvoi_erreur || etat.message || etat.post_id || '');
		if (etat.statut === 'erreur') throw new Error(etat.message);
		if (etat.renvoi_erreur) throw new Error(etat.renvoi_erreur);
		return etat;
	}
	/** le moment de la couverture, en millisecondes : `couverture` de config.json (1 s par défaut, comme outils/rendu.py), jamais
	 *  après la fin de la vidéo */
	function couvertureMs(fichierConfig, duree) {
		const t = Number(json(fichierConfig, {}).couverture);
		let s = Number.isFinite(t) && t >= 0 ? t : 1;
		if (duree > 0.5) s = Math.min(s, duree - 0.5);
		return Math.max(0, Math.round(s * 1000));
	}
	/** toutes les 30 s : les vidéos validées à envoyer, et l'état de celles déjà confiées à Post for Me */
	/** la vidéo longue (compilation faite toute seule) : sur les comptes YouTube cochés seulement, le lendemain à la première heure */
	function prochaineHeure(e) {
		const h = (e.horaires?.heures || [])[0] || '18h30', m = String(h).match(/(\d{1,2})\s*[h:]\s*(\d{0,2})/);
		const d = new Date(); d.setDate(d.getDate() + 1);
		const j = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
		return `${j}T${(m?.[1] || '18').padStart(2, '0')}:${(m?.[2] || '30').padStart(2, '0')}:00`;
	}
	// 3.17 : un texte trop long pour un réseau se coupe à la fin d'un mot (avant : au milieu d'un mot), avec « … »
	function coupeMot(t, n) {
		t = String(t || ''); if (t.length <= n) return t;
		const c = t.slice(0, n - 1), i = c.lastIndexOf(' ');
		return (i > n * 0.6 ? c.slice(0, i) : c).replace(/[\s,;:.]+$/, '') + '…';
	}
	async function publierCompilation(c, cid) {
		const e = lire(c), x = (e.compilations || []).find((y) => y.id === cid), pa = e.publication_auto || {};
		const yt = (pa.comptes || []).filter((a) => a.platform === 'youtube');
		if (!x?.fichier || !x.publication || !yt.length) return;
		const f = path.join(dossier(c), x.fichier); if (!fs.existsSync(f)) return;
		const prevue = prochaineHeure(e), essai = (x.publication_auto?.essais || 0) + 1, ref = `clap/${c}/compil/${cid}/${essai}`, quand = new Date().toISOString();
		let etat;
		try {
			let {r, j} = await pfm('/v1/social-posts?external_id=' + encodeURIComponent(ref));
			let post = r.ok ? (j.data || [])[0] : null;
			if (!post) {
				({r, j} = await pfm('/v1/media/create-upload-url', {method: 'POST'}));
				if (!r.ok || !j.upload_url || !j.media_url) throw new Error(messagePFM(r, j));
				const put = await fetch(j.upload_url, {method: 'PUT', headers: {'Content-Type': 'video/mp4'}, body: fs.readFileSync(f), signal: AbortSignal.timeout(40 * 60000)});
				if (!put.ok) throw new Error('L’envoi de la vidéo longue vers Post for Me a échoué : réessaie plus tard.');
				const P = x.publication, desc = String(P.description || '').slice(0, 5000);
				({r, j} = await pfm('/v1/social-posts', {method: 'POST', delai: 5 * 60000, corps: {caption: desc || String(P.titre || ''), social_accounts: yt.map((a) => a.id), media: [{url: j.media_url, thumbnail_timestamp_ms: 2000}], external_id: ref,
					scheduled_at: new Date(prevue).toISOString(), platform_configurations: {youtube: {title: String(P.titre || x.titre || '').slice(0, 100), description: desc, privacy_status: 'public', made_for_kids: false, localizations: null}}}}));
				if (!r.ok) throw new Error(messagePFM(r, j));
				post = j;
			}
			etat = {statut: 'programmee', post_id: post.id || null, prevue, ref, reseaux: ['youtube'], comptes: yt, resultats: [], quand, essais: essai, message: ''};
		} catch (err) { etat = {statut: 'erreur', message: String(err.message || err), quand, essais: essai}; }
		modifier(c, (z) => { const y = (z.compilations || []).find((w) => w.id === cid); if (y) y.publication_auto = etat; });
		journal('publication vidéo longue', c, cid, etat.statut, etat.message || '');
	}
	// une série : la partie N ne part qu'une fois la partie N-1 publiée ou programmée (une partie bloquée bloque la suite)
	function partiePrecedenteOk(e, v) {
		const s = v.serie; if (!s?.id || !(Number(s.partie) > 1)) return true;
		const prec = Object.values(e.videos || {}).find((x) => x.serie?.id === s.id && Number(x.serie.partie) === Number(s.partie) - 1);
		if (!prec) return false;
		return !!(prec.publiee || ['programmee', 'envoyee', 'publiee'].includes(prec.publication_auto?.statut));
	}
	/** ce qui empêche une vidéo décidée de partir chez Post for Me, en mots simples ; null si rien */
	function raisonAttente(c, e, v, pa) {
		if (!(pa.actif && pa.service === 'postforme' && (pa.comptes || []).length)) return 'La publication automatique est arrêtée (Coulisses › Diffusion) : elle ne partira pas tant qu’elle est arrêtée.';
		if (!clePFM()) return 'Ta clé Post for Me manque (Coulisses › Diffusion).';
		if (!v.publication) return 'Ses textes de publication ne sont pas encore prêts.';
		if (!controleOk(c, v)) return 'Elle a changé depuis son contrôle : le contrôleur doit la revalider avant qu’elle parte (il le fait tout seul, Clap ouvert).';
		if (!partiePrecedenteOk(e, v)) return 'Elle attend que la partie précédente de la série soit partie.';
		return null;
	}
	/** une vidéo décidée qui a raté son heure : elle part dès que possible, et la page dit pourquoi elle part en retard */
	function enRetard(c, id, raison) {
		modifier(c, (e) => { const v = e.videos?.[id]; if (!v?.diffusion || v.publication_auto || v.publiee || v.diffusion.decalee) return;
			v.diffusion = {...v.diffusion, decalee: {de: v.diffusion.prevue, raison, quand: new Date().toISOString()}}; delete v.attente_envoi; });
		journal('publication en retard', c, id, raison);
	}
	async function suivrePublications() {
		if (!clePFM()) return;
		for (const cpt of liste().comptes) {
			const e = lire(cpt.id), pa = e.publication_auto || {};
			for (const x of e.compilations || []) {
				if (x.auto && pa.actif && e.pilote?.actif && pa.service === 'postforme' && !x.publication_auto && !x.publiee && x.fichier && x.publication) { try { await publierCompilation(cpt.id, x.id); } catch {} }
			}
			const suivis = [...Object.values(e.videos || {}).map((v) => ({v, type: 'video'})), ...(e.compilations || []).filter((x) => x.publication_auto).map((x) => ({v: x, type: 'compil'}))];
			for (const {v, type} of suivis) {
				const p = v.publication_auto;
				// une vidéo décidée (« Je publie », ou Pilote) part chez Post for Me ; la partie N d'une série attend la partie N-1.
				// Jamais en silence : ce qui la retient est écrit sur la vidéo (attente_envoi). Elle garde toujours sa date et son heure
				// de base (règle du propriétaire) ; si cette heure est passée (Clap fermé), elle part dès que possible, en le disant
				// (diffusion.decalee).
				if (type === 'video' && !p && !v.publiee && v.diffusion?.mode === 'auto') {
					const pourquoi = raisonAttente(cpt.id, e, v, pa);
					if (pourquoi) { if (v.attente_envoi !== pourquoi) modifier(cpt.id, (x) => { const y = x.videos?.[v.id]; if (y && !y.publication_auto) y.attente_envoi = pourquoi; }); continue; }
					const ratee = v.diffusion.quand !== 'maintenant' && v.diffusion.prevue && new Date(v.diffusion.prevue).getTime() < Date.now() - 15 * 60000;
					if (ratee) enRetard(cpt.id, v.id, v.attente_envoi || 'Clap était fermé à son heure (c’est lui qui l’envoie chez Post for Me).');
					try { await publierVideo(cpt.id, v.id, {maintenant: ratee || v.diffusion.quand === 'maintenant', manuel: v.diffusion.par === 'toi'}); } catch {}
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
					const neufs = (b.j.data || []).map((x) => ({reseau: parCompte[x.social_account_id] || 'réseau', ok: !!x.success, message: x.success ? '' : texteErreur(x.error), lien: x.platform_data?.url || null, post_id: p.post_id}));
					if (!neufs.length) continue;
					const res = [...(p.precedents || []), ...neufs];   // un renvoi : les réseaux qui l'avaient déjà gardent leur résultat
					modifier(cpt.id, (x) => { const vv = type === 'video' ? x.videos?.[v.id] : (x.compilations || []).find((y) => y.id === v.id); if (!vv) return;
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
			// les comptes que la chaîne a aujourd'hui : un réseau relié de nouveau a un nouveau compte chez Post for Me, et les
			// vidéos d'avant gardent l'ancien. Seul un compte d'aujourd'hui qui refuse fait dire « relie ce réseau de nouveau »
			// (avant, l'ancien compte d'une vieille vidéo le faisait dire pour toujours, même après avoir relié le réseau : vu le
			// 5 décembre 2026)
			const actuels = e.publication_auto?.comptes || [], refus = new Set(), lus = new Set();
			for (const v of Object.values(e.videos || {})) {
				const p = v.publication_auto;
				if (!p || p.statut !== 'publiee' || !p.post_id || !(p.comptes || []).length || !v.publiee) continue;
				const age = Date.now() - new Date(v.publiee).getTime();
				if (age > 21 * 24 * H || (v.stats?.maj && Date.now() - new Date(v.stats.maj).getTime() < 6 * H)) continue;
				const par = {}, erreurs = {};
				for (const a0 of p.comptes) {
					const fait = (p.resultats || []).find((x) => x.ok && x.reseau === a0.platform); if (!fait) continue;
					// un brouillon TikTok : c'est le client qui la publie, et le flux du compte rendrait les chiffres d'une autre vidéo
					if (p.brouillon_tiktok && /^tiktok/.test(a0.platform)) continue;
					const pid = fait.post_id || p.post_id;   // après un renvoi, chaque réseau a sa propre publication chez Post for Me
					const courant = actuels.some((x) => String(x.id) === String(a0.id));
					const essais = courant ? [a0] : [a0, ...actuels.filter((x) => norme(x.platform) === norme(a0.platform))];
					for (const a of essais) {
						try {
							const {r, j} = await pfm(`/v1/social-account-feeds/${encodeURIComponent(a.id)}?social_post_id=${encodeURIComponent(pid)}&expand=metrics&limit=5`, {delai: 30000});
							if (!r.ok) {
								// l'ancien compte d'une vidéo : son refus ne dit rien du compte d'aujourd'hui ; un compte d'aujourd'hui
								// qui refuse son accès (401, 403) doit être relié de nouveau
								if (a !== a0 || courant) { erreurs[a0.platform] = r.status; if (courant || [401, 403].includes(r.status)) refus.add(norme(a0.platform)); }
								continue;
							}
							const it = (j.data || []).find((x) => x.social_post_id === pid) || (a === a0 ? (j.data || [])[0] : null);
							const c = chiffres(it?.metrics); if (c) { par[a0.platform] = c; lus.add(norme(a0.platform)); delete erreurs[a0.platform]; break; }
						} catch {}
					}
				}
				const total = Object.values(par).reduce((t, c) => t + (c.vues || 0), 0);
				modifier(cpt.id, (x) => { const vv = x.videos?.[v.id]; if (!vv) return;
					vv.stats = {...(vv.stats || {}), maj: new Date().toISOString(), ...(Object.keys(par).length ? {par_reseau: {...(vv.stats?.par_reseau || {}), ...par}, vues_total: total} : {}), erreurs}; });
			}
			// « relie ce réseau de nouveau » : seulement pour un réseau que la chaîne a encore, dont le compte d'aujourd'hui refuse
			modifier(cpt.id, (x) => {
				const reseaux = new Set((x.publication_auto?.comptes || []).map((a) => norme(a.platform)));
				const avant = (x.stats_auto?.manque || []).map(norme);
				const manque = [...new Set([...avant, ...refus])].filter((k) => reseaux.has(k) && !lus.has(k) && (refus.has(k) || avant.includes(k)));
				if (manque.length || x.stats_auto) x.stats_auto = {manque, date: new Date().toISOString()};
			});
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
	setTimeout_(lancerStats, 90e3); setInterval_(lancerStats, H);
	// ——— Pilote : les deux décisions prises à la place de l'utilisateur, dans le plafond du mois qu'il a fixé par écrit ———
	// « Je paie la voix » : seulement si la voix entre dans le plafond (voix déjà payées ce mois + voix accordées pas encore faites).
	// Sinon la carte reste « À toi » avec « Plafond atteint ». « Je publie » : à son créneau, sur les réseaux reliés.
	function decisionsPilote() {
		for (const cpt of liste().comptes) {
			const e = lire(cpt.id); if (!e.pilote?.actif) continue;
			// 3.37 : dans l'ordre des jours (aujourd'hui en retard, puis demain). Avant, Pilote lançait la voix de toute vidéo écrite, quel que
			// soit son jour et même si une autre n'était pas finie : des vidéos prévues bien plus tard se fabriquaient d'abord.
			const rang = (id) => (e.videos?.[id] ? ctx.ordre.rangJour(e, ctx.ordre.jourVideo(e, e.videos[id])) : 9);
			for (const id of [...(e.ordre_videos || [])].sort((a, b) => rang(a) - rang(b))) {
				const v = e.videos?.[id]; if (!v) continue;
				const a = P.clapAToi(e, v, controleOk(cpt.id, v));
				if (a === 'payer') {
					if (!ctx.ordre.peutContinuer(cpt.id, v)) continue;
					// un paiement qui a échoué ne se relance jamais tout seul : la carte attend l'utilisateur
					const derniere = (e.demandes || []).filter((d) => d.type === 'payer_voix' && d.video === id).pop();
					// ni une voix qu'il a arrêtée lui-même : Pilote ne la relance pas derrière lui
					if (derniere && ['erreur', 'annulee', 'arretee'].includes(derniere.statut)) continue;
					// jamais deux fois la même voix, et jamais une voix tant que le moteur vidéo ne sait pas rendre la vidéo :
					// Pilote attend que le moteur soit réparé (il se répare tout seul), sans rien payer
					if (voixPayee(cpt.id, v)) continue;
					// 3.29 (troisième relecture) : un prix que Clap a calculé lui-même (l'écriture n'a pas dit « j'ai fini ») : Pilote ne
					// paie pas cette voix tout seul, la carte attend le client
					if (v.prix_secours) continue;
					// une demande de Pilote finie sans voix (Clap a posé une question au lieu de la faire) était recréée 20 secondes plus
					// tard, sans limite : deux fois au plus en 6 heures
					if ((e.demandes || []).filter((d) => d.type === 'payer_voix' && d.video === id && d.source === 'pilote' && d.statut === 'faite' && Date.now() - new Date(d.quand).getTime() < 6 * 3600e3).length >= 2) continue;
					if (ctx.style3dImpossible?.(v.style)) continue;   // 3.29 : un style en 3D que cet ordinateur ne sait pas monter : aucune voix
					if (!moteurPret()) { lancerReparation(); continue; }
					const dep = json(path.join(dossier(cpt.id), 'depenses.json'), []);
					if (!P.clapDansPlafond(lire(cpt.id), v, dep)) continue;
					const conseillee = (v.accroches || []).findIndex((x) => x.conseille);
					const d = modifier(cpt.id, (x) => {
						const vv = x.videos?.[id]; if (!vv || P.clapAToi(x, vv, controleOk(cpt.id, vv)) !== 'payer' || !P.clapDansPlafond(x, vv, dep)) return null;
						// 3.09 : la voix gratuite se fait là où le client l'a choisi pour Pilote (son ordinateur, ou Modal)
						const modal = x.pilote?.modal === true && P.clapPrix(vv) === 0 && !!ctx.modalRelie?.(); vv.voix_modal = modal;
						const y = {type: 'payer_voix', video: id, accroche: Number.isInteger(vv.accroche_choisie) ? vv.accroche_choisie : Math.max(0, conseillee), prix: P.clapPrix(vv),
							id: nouvelId(), statut: 'en_attente', quand: new Date().toISOString(), compte: cpt.id, source: 'pilote', modal};
						x.demandes.push(y); return y; });
					if (d) journal('Pilote paie la voix', cpt.id, id, d.prix);
				} else if (a === 'publier') {
					// un refus récent (réseau manquant…) : Pilote ne réessaie pas en boucle, la carte reste « À toi »
					if ((e.demandes || []).some((d) => d.type === 'publier' && d.video === id && d.source === 'pilote' && d.statut === 'erreur' && Date.now() - new Date(d.quand).getTime() < 6 * 3600e3)) continue;
					if (e.videos?.[id]?.pas_par_pilote) continue;   // l'utilisateur l'a retirée de la publication : à lui de la relancer
					const d = executer(cpt.id, {type: 'publier', video: id, moment: 'creneau', source: 'pilote'});
					journal('Pilote publie', cpt.id, id, d.statut, d.reponse || '');
				}
			}
		}
	}
	setInterval_(() => { try { decisionsPilote(); } catch (e) { journal('Pilote :', String(e)); } }, 20000);
	let suiviEnCours = false;
	setInterval_(() => { if (suiviEnCours) return; suiviEnCours = true; suivrePublications().catch((e) => journal('publications :', String(e))).finally(() => (suiviEnCours = false)); }, 30000);
	async function enregistrerCle(c, res) {
				if (!/^[A-Za-z0-9._-]{16,400}$/.test(c)) return envoyer(res, 400, JSON.stringify({erreur: 'Ça ne ressemble pas à une clé Post for Me : copie-la en entier.'}));
				let ok = null; try { const {r} = await pfm('/v1/social-accounts?limit=1', {cle: c, delai: 10000}); ok = r.ok; if (r.status === 401 || r.status === 403) ok = false; } catch {}
				if (ok === false) return envoyer(res, 400, JSON.stringify({erreur: 'Post for Me refuse cette clé : vérifie que tu l’as copiée en entier.'}));
				fs.writeFileSync(FICHIER_CLE_PFM, c, {mode: 0o600}); return envoyer(res, 200, JSON.stringify({ok: true, verifiee: ok}));
	}
	Object.assign(routes, {
	// L'interrupteur Pilote : l'allumer (avec la case cochée) est l'accord écrit de l'utilisateur pour que Clap paie seul la voix
	// de ses vidéos et les publie à leur créneau, jusqu'au plafond, chaque mois, sur ce compte.
	async 'POST /api/pilote'(req, res) {
		const {compte, actif, plafond_mois, heure, modal} = await corpsJson(req); const c = compteDe(compte);
		// 3.09 : avec Modal relié et une voix gratuite, le client choisit avant d'allumer : voix sur son ordinateur, ou avec Modal
		const choixModal = !!ctx.modalRelie?.() && !!ctx.voixGratuite?.(c);
		if (actif && choixModal && typeof modal !== 'boolean' && typeof lire(c).pilote?.modal !== 'boolean') return envoyer(res, 400, JSON.stringify({erreur: 'Choisis d’abord où Pilote fabrique les voix : sur ton ordinateur, ou avec Modal.'}));
		// jamais allumé si quelque chose d'indispensable manque : il ne ferait rien, ou paierait des voix qu'il ne pourrait pas monter
		if (actif && !lire(c).pilote?.actif && ctx.pilotePret) { const pp = ctx.pilotePret(c); if (!pp.pret) return envoyer(res, 400, JSON.stringify({erreur: 'Pilote ne peut pas encore s’allumer. Il manque : ' + pp.manque.join(' ; ') + '.', manque: pp.manque})); }
		const p = modifier(c, (e) => {
			const plafond = Math.max(0, Math.min(500, Number(String(plafond_mois).replace(',', '.')) || 0));
			const avant = !!e.pilote?.actif;
			// une chaîne à la voix gratuite n'a rien à payer : Pilote s'allume sans plafond (0 € : il ne paiera jamais rien)
			const gratuite = !!ctx.voixGratuite?.(c);
			e.pilote = {...(e.pilote || {}), actif: !!actif && (plafond > 0 || gratuite), plafond_mois: plafond, heure: String(heure || e.pilote?.heure || '7h00').slice(0, 5)};
			if (typeof modal === 'boolean') e.pilote.modal = modal && choixModal;
			if (e.pilote.actif && !avant) e.pilote.depuis = new Date().toISOString();   // le rattrapage ne remonte jamais avant ce jour
			const texte = plafond > 0 ? `J'autorise Clap à payer seul la voix de mes vidéos et à les publier à leur créneau, jusqu'à ${plafond.toFixed(2).replace('.', ',')} € de voix par mois sur ce compte, sans me redemander.`
				: `J'autorise Clap à fabriquer seul la voix gratuite de mes vidéos et à les publier à leur créneau sur ce compte, sans me redemander. Il ne paiera aucune voix.`;
			if (e.pilote.actif && (!avant || !e.pilote.accord || e.pilote.accord.texte !== texte)) e.pilote.accord = {date: new Date().toISOString(), texte};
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
		try { await attendreOutil(PY, [path.join(RACINE, 'outils', 'horaires.py'), '--compte', compteDe(compte), 'revenir', '--client'], {env: ENV_CLAUDE}); envoyer(res, 200, '{}'); }
		catch (e) { envoyer(res, 400, JSON.stringify({erreur: (ctx.erreurClaire || ((x) => String(x.stderr || x.message).trim().split('\n').pop()))(e)})); }
	},
	// Les comptes de réseaux que l'utilisateur a reliés chez Post for Me, chacun avec la chaîne à laquelle il appartient
	// (comptesDesChaines) : ceux de cette chaîne d'abord, puis les libres, puis ceux des autres chaînes (non cochables).
	async 'GET /api/postforme/comptes'(req, res, u) {
		if (!clePFM()) return envoyer(res, 400, JSON.stringify({erreur: 'Pas de clé Post for Me.'}));
		const c = compteDe(u?.searchParams?.get('compte'));
		try { const {r, j} = await pfm('/v1/social-accounts?limit=100', {delai: 15000});
			if (!r.ok) return envoyer(res, 400, JSON.stringify({erreur: messagePFM(r, j)}));
			const rel = lire(c).postforme_relier, frais = rel && Date.now() - new Date(rel.quand).getTime() < 2 * 3600e3 ? rel : null;
			const memeReseau = (p) => frais && String(p).replace('_business', '') === frais.platform;
			const neufs = (j.data || []).filter((a) => !a.external_id && memeReseau(a.platform) && !frais.avant.includes(String(a.id)));
			// le compte relié depuis cette chaîne reçoit tout de suite son étiquette : les autres chaînes le voient pris
			for (const a of neufs) pfm(`/v1/social-accounts/${encodeURIComponent(String(a.id))}`, {method: 'PATCH', corps: {external_id: ETIQUETTE(c)}, delai: 15000}).catch(() => {});
			const comptes = rangerComptes((j.data || []).map((a) => ({id: String(a.id || ''), platform: String(a.platform || ''), nom: String(a.username || a.platform || ''), actif: a.status !== 'disconnected', pris: RESEAUX_OK.has(a.platform),
				etiquette: a.external_id || (neufs.includes(a) ? ETIQUETTE(c) : null)})).filter((a) => a.id), c);
			// où publie chaque chaîne : les comptes cochés par chacune (pour voir d'un coup qu'aucune ne partage un compte)
			const chaines = liste().comptes.map((x) => { const pa = lire(x.id).publication_auto || {};
				return {id: x.id, nom: x.nom || x.id, actif: !!pa.actif, comptes: (pa.comptes || []).map((a) => ({id: String(a.id), platform: a.platform, nom: a.nom || ''}))}; });
			envoyer(res, 200, JSON.stringify({compte: c, comptes, relier: RESEAUX_RELIER, chaines}));
		} catch { envoyer(res, 400, JSON.stringify({erreur: 'Post for Me ne répond pas : vérifie ta connexion à Internet.'})); }
	},
	// « Relier mon TikTok » : Post for Me donne une adresse où l'utilisateur autorise la publication sur son compte. Sans
	// étiquette (voir ETIQUETTE) : un compte déjà connu de Post for Me se relie de nouveau sans erreur ; le compte relié apparaît
	// dans la liste, l'utilisateur le coche dans sa chaîne, et c'est alors que Clap lui pose l'étiquette de la chaîne. Un compte
	// déjà coché par une autre chaîne reste refusé (comptesDesChaines). force_reauth : le réseau montre toujours le choix du
	// compte (sinon le navigateur reprend celui déjà connecté, celui d'une autre chaîne).
	async 'POST /api/postforme/relier'(req, res) {
		const {platform, compte} = await corpsJson(req); const c = compteDe(compte);
		if (!RESEAUX_RELIER.includes(platform)) return envoyer(res, 400, JSON.stringify({erreur: 'Ce réseau se relie depuis le site de Post for Me.'}));
		// les comptes déjà là : celui qui apparaîtra ensuite est le nouveau, relié depuis cette chaîne (il s'y cochera tout seul)
		try { const {r, j} = await pfm('/v1/social-accounts?limit=100', {delai: 15000});
			if (r.ok) modifier(c, (e) => { e.postforme_relier = {platform, avant: (j.data || []).map((a) => String(a.id || '')), quand: new Date().toISOString()}; }); } catch {}
		try { const {r, j} = await pfm('/v1/social-accounts/auth-url', {method: 'POST', corps: {platform, permissions: ['posts', 'feeds'], force_reauth: true, ...(platform === 'instagram' ? {platform_data: {instagram: {connection_type: 'instagram'}}} : {})}, delai: 15000});
			envoyer(res, r.ok && j.url ? 200 : 400, JSON.stringify(r.ok && j.url ? {url: j.url} : {erreur: messagePFM(r, j)}));
		} catch { envoyer(res, 400, JSON.stringify({erreur: 'Post for Me ne répond pas : vérifie ta connexion à Internet.'})); }
	},
	// « Le prendre pour cette chaîne » : un compte relié depuis une autre chaîne, qui ne l'a pas coché, change de chaîne
	// (son étiquette devient celle d'ici). Jamais un compte qui publie déjà pour une autre chaîne.
	async 'POST /api/postforme/prendre'(req, res) {
		const {compte, id} = await corpsJson(req); const c = compteDe(compte);
		if (!/^[A-Za-z0-9_-]{4,64}$/.test(String(id || ''))) return envoyer(res, 400, JSON.stringify({erreur: 'Compte inconnu.'}));
		const pris = comptesDesChaines(c).get(String(id));
		if (pris) return envoyer(res, 400, JSON.stringify({erreur: `Ce compte publie déjà pour la chaîne « ${pris.nom} » : décoche-le là-bas d’abord.`}));
		try { const {r, j} = await pfm(`/v1/social-accounts/${encodeURIComponent(String(id))}`, {method: 'PATCH', corps: {external_id: ETIQUETTE(c)}, delai: 15000});
			envoyer(res, r.ok ? 200 : 400, JSON.stringify(r.ok ? {ok: true} : {erreur: messagePFM(r, j)}));
		} catch { envoyer(res, 400, JSON.stringify({erreur: 'Post for Me ne répond pas : vérifie ta connexion à Internet.'})); }
	},
	// Ce clic est l'accord écrit de l'utilisateur pour que Clap publie seul ses vidéos finies, à l'heure prévue.
	async 'POST /api/publication-auto'(req, res) {
		const {compte, actif, comptes} = await corpsJson(req); const c = compteDe(compte);
		// un compte de réseau n'appartient qu'à une seule chaîne : sinon les vidéos de deux chaînes partiraient au même endroit
		const pris = comptesDesChaines(c);
		const deja = (Array.isArray(comptes) ? comptes : []).filter((a) => a && pris.has(String(a.id)));
		if (deja.length) return envoyer(res, 400, JSON.stringify({erreur: `${deja.map((a) => (NOM_RESEAU[a.platform] || a.platform) + ' · ' + (a.nom || '')).join(', ')} : ce compte publie déjà pour la chaîne « ${pris.get(String(deja[0].id)).nom} ». Un compte ne sert qu'à une seule chaîne.`}));
		const r = modifier(c, (e) => {
			const L = sansDoublon(Array.isArray(comptes) ? comptes : []).filter((a) => a && RESEAUX_OK.has(a.platform) && /^[A-Za-z0-9_-]{4,64}$/.test(String(a.id))).map((a) => ({id: String(a.id), platform: a.platform, nom: String(a.nom || '').slice(0, 80)})).slice(0, 20);
			const pa = {...(e.publication_auto || {}), actif: !!actif && L.length > 0, comptes: L, service: 'postforme'}; delete pa.profil; delete pa.reseaux;
			// un réseau dont le compte vient de changer (relié de nouveau) ou qui n'est plus coché : plus de « relie ce réseau de
			// nouveau » ; le suivi des chiffres le redira si le nouveau compte refuse aussi
			if (e.stats_auto?.manque?.length) { const avant = new Map((e.publication_auto?.comptes || []).map((a) => [norme(a.platform), String(a.id)]));
				e.stats_auto.manque = e.stats_auto.manque.filter((k) => L.some((a) => norme(a.platform) === norme(k) && avant.get(norme(k)) === a.id)); }
			if (pa.actif) pa.accord = {date: new Date().toISOString(), texte: `J'autorise Clap à publier seul, en mon nom, mes vidéos validées par le contrôleur sur ${L.map((a) => (NOM_RESEAU[a.platform] || a.platform) + ' (' + a.nom + ')').join(', ')}, à l'heure prévue, avec leurs textes, sans les revoir une par une.`};
			e.publication_auto = pa; delete e.postforme_relier; return pa; });
		// l'étiquette de la chaîne sur chaque compte coché (pour qu'il se range tout seul ici, même après une reconnexion)
		for (const a of r.comptes || []) pfm(`/v1/social-accounts/${encodeURIComponent(a.id)}`, {method: 'PATCH', corps: {external_id: ETIQUETTE(c)}, delai: 15000}).catch(() => {});
		envoyer(res, 200, JSON.stringify(r));
	},
	// 3.21 : TikTok « publiée directement » ou « en brouillon dans ton TikTok » : le choix du client, pour cette chaîne
	async 'POST /api/publication-auto/tiktok'(req, res) {
		const {compte, brouillon} = await corpsJson(req); const c = compteDe(compte);
		const r = modifier(c, (e) => { e.publication_auto = {...(e.publication_auto || {}), tiktok_brouillon: brouillon === true}; return e.publication_auto; });
		journal('tiktok_brouillon', c, '', r.tiktok_brouillon ? 'brouillon' : 'publiee', '');
		envoyer(res, 200, JSON.stringify({ok: true, tiktok_brouillon: r.tiktok_brouillon}));
	},
	// « Ne plus la publier » : une vidéo programmée revient « À publier ». Programmée chez Post for Me, elle y est supprimée
	// d'abord (jamais deux minutes avant son départ, ni une fois partie) ; Pilote ne la reprogramme plus tout seul.
	async 'POST /api/publier/annuler'(req, res) {
		const {compte, video} = await corpsJson(req); const c = compteDe(compte);
		const v = lire(c).videos?.[video], pa = v?.publication_auto;
		if (!v) return envoyer(res, 404, JSON.stringify({erreur: 'Vidéo introuvable.'}));
		if (v.publiee || pa?.statut === 'publiee' || pa?.statut === 'envoyee') return envoyer(res, 400, JSON.stringify({erreur: 'Elle est déjà partie sur tes réseaux : supprime-la depuis l’appli du réseau si tu n’en veux plus.'}));
		if (pa?.statut === 'programmee' && pa.post_id) {
			if (pa.prevue && new Date(pa.prevue).getTime() < Date.now() + 2 * 60000) return envoyer(res, 400, JSON.stringify({erreur: 'Elle part dans un instant : je ne peux plus l’arrêter.'}));
			try { const {r, j} = await pfm('/v1/social-posts/' + encodeURIComponent(pa.post_id), {method: 'DELETE', delai: 20000});
				if (!r.ok && r.status !== 404) return envoyer(res, 400, JSON.stringify({erreur: 'Post for Me n’a pas voulu l’annuler : ' + messagePFM(r, j)}));
			} catch { return envoyer(res, 400, JSON.stringify({erreur: 'Post for Me ne répond pas : vérifie ta connexion à Internet, puis réessaie.'})); }
			journal('publication annulée', c, video, pa.post_id);
		}
		modifier(c, (e) => { const x = e.videos?.[video]; if (!x) return;
			x.publication_essais = Math.max(x.publication_essais || 0, x.publication_auto?.essais || 0);
			delete x.publication_auto; delete x.diffusion; x.pas_par_pilote = true; });
		envoyer(res, 200, JSON.stringify({ok: true, message: 'Elle ne partira pas : elle t’attend de nouveau, prête à publier quand tu veux.'}));
	},
	// « Qu'elle parte toute seule » : une vidéo décidée pendant que la publication automatique était arrêtée (elle attendait le
	// téléphone) part maintenant par Post for Me, à son heure (ou au prochain créneau libre si son heure est passée)
	async 'POST /api/publier/auto'(req, res) {
		const {compte, video} = await corpsJson(req); const c = compteDe(compte), e = lire(c), v = e.videos?.[video], pa = e.publication_auto || {};
		if (!v?.diffusion || v.publiee || v.publication_auto) return envoyer(res, 400, JSON.stringify({erreur: 'Rien à changer pour cette vidéo.'}));
		if (!(pa.actif && pa.service === 'postforme' && (pa.comptes || []).length)) return envoyer(res, 400, JSON.stringify({erreur: 'Active d’abord la publication automatique (Coulisses › Diffusion).'}));
		modifier(c, (x) => { const y = x.videos?.[video]; if (y?.diffusion) y.diffusion.mode = 'auto'; });
		envoyer(res, 200, JSON.stringify({ok: true, message: 'Elle partira toute seule, par Post for Me.'}));
	},
	// « Réessayer l'envoi » : une vidéo déjà décidée dont l'envoi chez Post for Me a échoué (ce clic vaut un nouvel accord).
	async 'POST /api/publier/reessayer'(req, res) {
		const {compte, video} = await corpsJson(req); const c = compteDe(compte);
		const v = lire(c).videos?.[video];
		if (!v?.diffusion || v.publiee) return envoyer(res, 400, JSON.stringify({erreur: 'Dis d’abord « Je publie » sur cette vidéo.'}));
		try { const r = await publierVideo(c, video, {maintenant: true, manuel: true}); envoyer(res, 200, JSON.stringify(r)); }
		catch (e) { envoyer(res, 400, JSON.stringify({erreur: /fetch failed|aborted|^E[A-Z]+:/.test(String(e.message || e)) ? 'Post for Me ne répond pas (Internet coupé ?) : réessaie dans un instant.' : String(e.message || e)})); }
	},
	// « La renvoyer sur TikTok » : publiée sur certains réseaux, refusée par d'autres ; elle repart vers ceux-là seulement
	// (ce clic vaut un nouvel accord : Clap ne renvoie jamais tout seul)
	async 'POST /api/publier/renvoyer'(req, res) {
		const {compte, video} = await corpsJson(req); const c = compteDe(compte);
		const p = lire(c).videos?.[video]?.publication_auto;
		const manque = p?.statut === 'publiee' ? [...new Set((p.resultats || []).filter((x) => !x.ok && RESEAUX_OK.has(x.reseau)).map((x) => norme(x.reseau)))] : [];
		if (!manque.length) return envoyer(res, 400, JSON.stringify({erreur: 'Rien à renvoyer : elle est déjà sur tous ses réseaux.'}));
		try { const r = await publierVideo(c, video, {maintenant: true, manuel: true, seulement: manque}); envoyer(res, 200, JSON.stringify(r)); }
		catch (e) { envoyer(res, 400, JSON.stringify({erreur: /fetch failed|aborted|^E[A-Z]+:/.test(String(e.message || e)) ? 'Post for Me ne répond pas (Internet coupé ?) : réessaie dans un instant.' : String(e.message || e)})); }
	},
	});
	return {clePFM, enregistrerCle, decisionsPilote, publierVideo, suivreStats, arreter: () => minuteries.forEach((t) => { clearInterval(t); clearTimeout(t); })};
}
