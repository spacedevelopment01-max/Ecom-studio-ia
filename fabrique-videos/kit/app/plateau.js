// Le plateau de tournage : où en est chaque vidéo, et ce qui attend l'utilisateur. Une seule règle, partagée par la page,
// Clap sur le téléphone (la même page) et le serveur (le serveur la charge avec new Function ; la page avec <script src="plateau.js">).
// Les six cases de la bande de film se déduisent de l'état réel de la vidéo, jamais d'un numéro d'étape écrit à la main.
var CLAP_ETAPES = ['Idée', 'Écrite', 'Voix', 'Montée', 'Contrôlée', 'Publiée'];
var CLAP_STYLES_SANS_VOIX = ['echappe', 'course', 'illusion'];
/** une vidéo sans voix (rien à payer) : SMS à lire, balle, course, illusion */
function clapSansVoix(v) { return !!v && (v.sans_voix === true || CLAP_STYLES_SANS_VOIX.indexOf(v.style) >= 0); }
/** la vidéo finale existe (pas un brouillon) */
function clapMontee(v) { return !!(v && v.video && v.video.fichier && !/brouillon/.test(v.video.fichier)); }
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
 *  'moteur' (la réparation du moteur vidéo a échoué : « Réparer le moteur »), ou null */
function clapAToi(e, v, valide) {
	var D = clapDemandesVideo(e, v.id);
	if (D.length) return D.every(function (d) { return d.statut === 'attente_moteur'; }) && e.moteur && e.moteur.echec ? 'moteur' : null;
	var c = clapCase(v, valide);
	if (c === 1 && !clapSansVoix(v) && clapPrix(v) != null) return 'payer';
	if (c === 3 && v.controle && (v.controle.statut === 'bloquee' || v.controle.statut === 'erreur')) return 'revoir';
	if (c === 4 && v.publication) return 'publier';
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
