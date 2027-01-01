// Le plateau de tournage : où en est chaque vidéo, et ce qui attend l'utilisateur. Une seule règle, partagée par la page,
// Clap sur le téléphone (la même page) et le serveur (le serveur la charge avec new Function ; la page avec <script src="plateau.js">).
// Les six cases de la bande de film se déduisent de l'état réel de la vidéo, jamais d'un numéro d'étape écrit à la main.
var CLAP_ETAPES = ['Idée', 'Écrite', 'Voix', 'Montée', 'Contrôlée', 'Publiée'];
var CLAP_STYLES_SANS_VOIX = ['echappe', 'course', 'descente', 'illusion', 'decoupe', 'pixels', 'combat'];
/** une vidéo sans voix (rien à payer) : SMS à lire, balle, course, illusion */
function clapSansVoix(v) { return !!v && (v.sans_voix === true || CLAP_STYLES_SANS_VOIX.indexOf(v.style) >= 0); }
/** la vidéo finale existe (pas un brouillon) */
function clapMontee(v) { return !!(v && v.video && v.video.fichier && !/brouillon/.test(String(v.video.fichier).split(/[\\/]/).pop())); }
/** le prix de la voix affiché, en euros (nombre), ou null */
function clapPrix(v) {
	if (!v || v.prix_voix == null) return null;
	if (typeof v.prix_voix === 'number') return v.prix_voix;
	var m = String(v.prix_voix).match(/(\d+(?:[.,]\d+)?)/); return m ? Number(m[1].replace(',', '.')) : null;
}
/** la case de la bande de film : 0 Idée, 1 Écrite, 2 Voix, 3 Montée, 4 Contrôlée, 5 Publiée. valide = contrôle réussi (ou accepté) */
function clapCase(v, valide) {
	if (v.publiee || v.diffusion) return 5;
	if (clapMontee(v)) return valide ? 4 : 3;
	if ((v.voix && v.voix.fichier) || v.voix_disque) return 2;   // voix_disque : la voix payée est dans le dossier (ajouté par le serveur)
	if ((v.texte || []).length) return 1;
	return 0;
}
/** une demande pas encore finie : en attente, en cours, ou qui attend le moteur vidéo (« attente_moteur » : rien n'est encore
 *  fait ni payé ; elle repart toute seule dès que le moteur est prêt) */
function clapPendante(d) { return d.statut === 'en_attente' || d.statut === 'en_cours' || d.statut === 'attente_moteur'; }
/** les demandes pas encore finies qui portent sur cette vidéo */
function clapDemandesVideo(e, id) {
	return (e.demandes || []).filter(function (d) { return d.video === id && clapPendante(d); });
}
/** ce que la vidéo attend de l'utilisateur : 'payer' (Je paie la voix), 'publier' (Je publie), 'revoir' (le contrôleur bloque),
 *  'moteur' (la réparation du moteur vidéo a échoué : « Réparer le moteur »), 'prix' (3.29 : le prix de la voix n'a pas pu se
 *  calculer : « Recalculer le prix » ; jamais 'payer' sans prix, Pilote paierait une voix au prix inconnu), ou null */
function clapAToi(e, v, valide) {
	var D = clapDemandesVideo(e, v.id);
	if (D.length) return D.every(function (d) { return d.statut === 'attente_moteur'; }) && e.moteur && e.moteur.echec ? 'moteur' : null;
	var c = clapCase(v, valide);
	if (c === 1 && !clapSansVoix(v) && clapPrix(v) != null) return 'payer';
	if (c === 1 && !clapSansVoix(v) && v.prix_voix_erreur) return 'prix';
	if (c === 3 && v.controle && (v.controle.statut === 'bloquee' || v.controle.statut === 'erreur')) return 'revoir';
	if (c === 4 && v.publication) return 'publier';
	// 3.29 : validée, sans textes de publication, et Clap a déjà essayé de les écrire (ou la vidéo est ancienne) : « Écrire les textes » attend le client
	if (c === 4 && !v.publication && !v.publiee && !v.diffusion && v.controle && v.controle.textes_demandes) return 'textes';
	return null;
}
/** l'argent déjà engagé ce mois-ci sur ce compte : voix payées + voix accordées pas encore enregistrées */
function clapEngage(e, depenses, mois) {
	var m = mois || new Date().toISOString().slice(0, 7), t = 0;
	(depenses || []).forEach(function (d) { if (String(d.date || '').indexOf(m) === 0) t += Number(d.euros_estimes) || 0; });
	(e.demandes || []).forEach(function (d) { if (d.type === 'payer_voix' && clapPendante(d)) t += Number(d.prix) || 0; });
	return Math.round(t * 100) / 100;
}
/** Pilote peut-il payer cette voix sans dépasser le plafond du mois ? */
function clapDansPlafond(e, v, depenses) {
	var p = e.pilote || {}; if (!p.actif) return false;
	if (clapPrix(v) === 0) return true;   // une voix gratuite (fabriquée sur l'ordinateur) entre toujours : elle ne coûte rien
	return clapEngage(e, depenses) + (clapPrix(v) || 0) <= Number(p.plafond_mois || 0) + 1e-9;
}
/** 3.03 « Arrêter » : la demande s'arrête dans l'état du compte. En attente, elle est simplement annulée ; en cours, elle passe
 *  « arretee » (ce qui est fait est gardé, rien ne la relance tout seul) et sa vidéo le dit. Rend {ok, d, enCours} ou {erreur}. */
function clapArreter(e, id, quand) {
	var d = (e.demandes || []).filter(function (x) { return x.id === id; })[0];
	if (!d || ['en_attente', 'attente_moteur', 'en_cours'].indexOf(d.statut) < 0) return {erreur: 'Ce travail est déjà fini.'};
	if (d.statut !== 'en_cours') { d.statut = 'annulee'; delete d.reponse; return {ok: true, d: d}; }
	d.statut = 'arretee'; d.arretee = quand; d.reponse = 'Arrêté par toi. Ce qui était fait est gardé.';
	var v = d.video && e.videos && e.videos[d.video]; if (v) v.arretee = {quand: quand, demande: d.id, type: d.type};
	return {ok: true, d: d, enCours: true};
}
/** « Reprendre » : le même travail repart (une nouvelle demande, reprise_de = l'ancienne), de ce qui est déjà fait */
function clapReprendre(e, id, nouvel, quand) {
	var a = (e.demandes || []).filter(function (x) { return x.id === id; })[0];
	if (!a || a.statut !== 'arretee' || typeof a.reprise === 'string') return {erreur: 'Ce travail n’est plus arrêté.'};
	if (a.video && clapDemandesVideo(e, a.video).length) return {erreur: 'Clap travaille déjà sur cette vidéo.'};
	var d = {}, sans = ['id', 'statut', 'quand', 'reponse', 'arretee', 'relance', 'relancee', 'reprise', 'avancement', 'reprises_auto', 'lancements', 'deconnexions'];
	Object.keys(a).forEach(function (k) { if (sans.indexOf(k) < 0) d[k] = a[k]; });
	d.id = nouvel; d.statut = 'en_attente'; d.quand = quand; d.reprise_de = a.id;
	a.reprise = nouvel; e.demandes.push(d);
	var v = a.video && e.videos && e.videos[a.video]; if (v) delete v.arretee;
	return {ok: true, d: d};
}
