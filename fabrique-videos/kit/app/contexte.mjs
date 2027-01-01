// Clap 3.33 : ce dont une demande a toujours besoin est donné avec elle, déjà lu : la fiche de la chaîne (tirée de l'état, à jour) et ses
// recettes. Avant, Claude allait tout chercher lui-même : 10 à 15 allers-retours par vidéo, dont chacun relit toute la conversation, et
// tout l'état de la chaîne ouvert (50 à 300 Ko) pour y trouver quelques lignes. Du temps et du forfait perdus pour le client.
// Rien ici ne lit de fichier : le serveur (app/serveur.mjs, contexteDemande) passe l'état et la lecture des recettes.

/** les styles à images réelles (page.html : IMAGES_REELLES) : sans la clé Pixabay du client, Clap ne les propose pas */
export const AVEC_PIXABAY = ['reel', 'histoire_ecran', 'top', 'avantapres', 'expression', 'pov'];
const MUETS = new Set(['echappe', 'course', 'illusion', 'decoupe', 'pixels', 'combat']);   // sans voix ni récit : la fiche du style dit tout
/** les recettes que chaque demande utilise toujours ; les autres se demandent à l'outil « recette » */
export const PAR_DEMANDE = {
	nouvelle_video: ['ecriture', 'accroche', 'juge-accroches', 'faits', 'calque', 'tons'],
	choisir_accroche: ['ecriture'], polir_accroche: ['accroche', 'juge-accroches', 'ecriture'],
	payer_voix: ['dessin', 'vrai-debut'], monter: ['dessin', 'vrai-debut'], corriger: ['dessin'], refaire_debut: ['vrai-debut', 'dessin'],
	bande_annonce: ['demande', 'formats', 'styles'], autres_idees: ['demande', 'formats', 'styles'], tendances: ['demande', 'styles'],
	prolonger_programme: ['horaires', 'demande', 'formats', 'styles'], refaire_programme: ['demande', 'horaires', 'formats', 'styles'],
	ajuster_horaires: ['horaires'], horaires: ['horaires'], resultats: ['apprendre'], bilan_stats: ['automatique'], traduire: ['langues'],
	dessiner_voix: ['voix-creation'],
};
const ECRIRE = new Set(['nouvelle_video', 'choisir_accroche', 'polir_accroche']);          // elles écrivent un texte
const PROPOSER = new Set(['bande_annonce', 'autres_idees', 'tendances', 'prolonger_programme', 'refaire_programme']);   // elles proposent des sujets
const COMMUNES = /\n## Les règles pour tous les sujets\n[\s\S]*$/;

/** [[nom, texte]] : les recettes d'une demande, avec la fiche de son style et celle de ses sujets */
export function recettesDe(type, {style = null, sujets = [], lire, partie = null}) {
	const noms = PAR_DEMANDE[type]; if (!noms || partie === 'noms' || partie === 'voix') return [];   // une partie de la mise en route refaite seule : ni sujets ni styles à choisir
	const muet = MUETS.has(style), sauf = new Set([...(muet ? ['ecriture', 'accroche', 'faits', 'calque', 'tons', 'dessin', 'vrai-debut'] : []), ...(style === 'chaquepays' ? ['calque'] : [])]);
	const L = noms.filter((n) => !sauf.has(n)).map((n) => `recettes/${n}.md`), out = [];
	if (style && !PROPOSER.has(type)) L.push(`recettes/styles/${style}.md`);
	if (!style && type === 'nouvelle_video') L.push('recettes/styles.md');   // Clap choisit le style : la table des 36
	for (const n of L) { const t = lire(n); if (t) out.push([n, t.trim()]); }
	// ce que la fiche du style renvoie à lire : les règles communes aux jeux, les vraies images
	const fiche = out.find(([n]) => n.startsWith('recettes/styles/'))?.[1] || '';
	for (const n of ['recettes/jeux.md', 'recettes/images-reelles.md']) if (fiche.includes(n)) { const t = lire(n); if (t) out.push([n, t.trim()]); }
	// la fiche de chaque sujet ; les règles communes à tous les sujets n'y sont écrites qu'une fois
	const S = [...new Set(sujets.filter(Boolean))].slice(0, 8).map((s) => [`recettes/categories/${s}.md`, lire(`recettes/categories/${s}.md`)]).filter(([, t]) => t);
	S.forEach(([n, t], i) => out.push([n, (i < S.length - 1 ? t.replace(COMMUNES, '') : t).trim()]));
	return out;
}

const plein = (x) => x !== undefined && x !== null && x !== '' && !(Array.isArray(x) && !x.length);
const garde = (o, cles) => Object.fromEntries(cles.filter((k) => plein(o?.[k])).map((k) => [k, o[k]]));
/** où en est une vidéo, en un mot */
const ouEnEst = (v) => v.publiee ? 'publiée' : v.video ? (v.controle?.valide ? 'contrôlée' : 'montée') : v.voix ? 'voix faite' : v.texte ? 'écrite' : 'pas encore écrite';
const enBref = (x) => `« ${x.titre || x.id} »${x.style || x.categorie ? ` (${[x.style, x.categorie].filter(Boolean).join(', ')})` : ''}${x.angle || x.preuve?.angle ? ` : ${x.angle || x.preuve.angle}` : ''}`;

/** ce que Clap sait déjà de la chaîne et qui sert à cette demande */
export function ficheChaine(d, e, {nom = null, reglages = {}, identite = null, outils = {}, mariages = null} = {}) {
	const ba = e.bande_annonce || {}, V = e.videos || {}, v = d.video ? V[d.video] : null, neuf = !e.lancee && d.type === 'bande_annonce';
	const f = {chaine: {nom: e.chaine?.nom || nom, ...garde(ba, ['theme', 'ton', 'phrase'])},
		...garde(e, ['categories', 'sujets_libres', 'ton_chaine', 'styles', 'duree_videos', 'objectif_chaine', 'rythme_voix', 'sms_voix', 'debuts_compares', 'musique_preferee', 'lancee']),
		voix: garde(reglages.voix, ['id', 'nom', 'moteur']), ...garde(reglages, ['langue']), ...outils};
	if (ECRIRE.has(d.type) || d.type === 'payer_voix' || d.type === 'monter') Object.assign(f, garde({troupe: (e.troupe || []).map((x) => garde(x, ['id', 'nom', 'genre', 'role', 'styles', 'categories']))}, ['troupe']));
	if (identite && d.type !== 'prolonger_programme') f.identite = identite;
	if (d.idee) f.idee = [...(e.idees || []), ...(ba.premieres || [])].find((x) => x.id === d.idee);
	if (Number.isInteger(d.plan) && e.plan?.[d.plan]) f.entree_programme = e.plan[d.plan];
	if (d.serie?.id && e.series?.[d.serie.id]) f.serie = e.series[d.serie.id];
	if (v) { const {controle, diffusion, publication_auto, ...reste} = v; f.video = {id: d.video, ...reste}; if (d.type === 'corriger' && controle) f.video.controle = controle; if (v.serie?.id && e.series?.[v.serie.id]) f.serie = e.series[v.serie.id]; }
	if (mariages) f.sujets_par_style = mariages;
	if ((d.type === 'nouvelle_video' || PROPOSER.has(d.type)) && !neuf) {
		const faites = (e.ordre_videos || Object.keys(V)).map((id) => V[id]).filter(Boolean);
		if (faites.length) f.deja_faites = faites.slice(0, 80).map(enBref);
	}
	if (d.type === 'message') {
		// la conversation, dans l'ordre, et ses vidéos : « ma dernière vidéo », « celle du phare » se comprennent sans ouvrir l'état
		const avant = (e.demandes || []).filter((x) => x.type === 'message' && x.id !== d.id && x.statut !== 'annulee').slice(-8).map((x) => garde({lui: x.message, toi: x.reponse}, ['lui', 'toi']));
		if (avant.length) f.conversation = avant;
		const L = (e.ordre_videos || Object.keys(V)).filter((id) => V[id]).slice(0, 40);
		if (L.length) f.videos = L.map((id) => ({id, titre: V[id].titre, style: V[id].style, ou: ouEnEst(V[id])}));
	}
	if ((PROPOSER.has(d.type) || (d.type === 'nouvelle_video' && d.choisi_par_clap)) && !neuf) {
		const attendent = [...(e.idees || []).filter((x) => !x.utilisee), ...(e.lancee ? [] : ba.premieres || [])], prevues = (e.plan || []).filter((x) => !x.faite && !x.supprimee);
		if (attendent.length) f.idees_qui_attendent = attendent.slice(0, 60).map(enBref);
		if (prevues.length) f.programme_a_venir = prevues.slice(0, 90).map(enBref);
		if (plein(e.idees_effacees)) f.idees_effacees = e.idees_effacees.slice(-120);
	}
	if (/programme|horaires/.test(d.type)) Object.assign(f, garde(e, ['horaires', 'plan_debut']), {programme: (e.plan || []).length + ' entrées' + (e.plan?.length ? `, la dernière le jour ${Math.max(...e.plan.map((x) => Number(x.jour) || 0))}` : '')});
	if (!Object.keys(f.voix).length) delete f.voix;
	return f;
}

/** ce qui va ensemble sur cette chaîne : {style: [ses sujets]} (la table de recettes/styles.md, réduite à ses choix) */
export function mariagesDe(styles, sujets, {vaAvec, sansSujet = [], impossibles = []}) {
	if (!styles?.length || !sujets?.length) return null;
	return Object.fromEntries(styles.map((s) => [s, impossibles.includes(s) ? 'impossible sur cet ordinateur pour l’instant' : sansSujet.includes(s) ? 'sans sujet (categorie = null)' : sujets.filter((x) => vaAvec(s, x))]));
}
/** le texte ajouté à la consigne d'une demande */
export function contexte(d, e, {style = null, lire, compat = null, ...reste}) {
	const v = d.video ? e.videos?.[d.video] : null, idee = d.idee ? [...(e.idees || []), ...(e.bande_annonce?.premieres || [])].find((x) => x.id === d.idee) : null;
	const sien = d.categorie || v?.categorie || idee?.categorie || (Number.isInteger(d.plan) ? e.plan?.[d.plan]?.categorie : null);
	const sujets = PROPOSER.has(d.type) ? [...(d.categorie ? [d.categorie] : d.categories || e.categories || [])] : ['nouvelle_video', 'choisir_accroche', 'polir_accroche', 'corriger'].includes(d.type) ? [sien] : [];
	// la table des styles et des sujets, réduite à ceux de la chaîne ; sans choix, la recette entière
	const choisi = style || v?.style || null, choisit = PROPOSER.has(d.type) || (d.type === 'nouvelle_video' && !choisi);
	const mariages = compat && choisit ? mariagesDe(d.styles?.length ? d.styles : e.styles, sien ? [sien] : sujets.length ? sujets.filter(Boolean) : e.categories, compat) : null;
	const R = recettesDe(d.type, {style: choisi, sujets, lire, partie: d.partie || null}).filter(([n]) => !(mariages && n === 'recettes/styles.md'));
	return `Ce que Clap sait déjà de cette chaîne, tiré de l'état à l'instant (n'ouvre pas etat.json : il est très long ; un autre champ se lit avec outils/etat.py voir <chemin>) :
<fiche>
${JSON.stringify(ficheChaine(d, e, {...reste, mariages}))}
</fiche>
${R.length ? `Les recettes dont cette demande a besoin, déjà lues pour toi (ne les redemande pas ; les autres : l'outil « recette ») :${R.map(([n, t]) => `\n\n<recette nom="${n}">\n${t}\n</recette>`).join('')}\n\n` : ''}`;
}
