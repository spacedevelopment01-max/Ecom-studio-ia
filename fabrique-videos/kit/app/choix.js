// Les choix d'une chaîne : les SUJETS (« thématiques » : de quoi la chaîne parle) et les STYLES (la forme des vidéos), et
// ce qui va ensemble. Une seule source, partagée par la page (<script src="choix.js">) et par le serveur (new Function).
// La même table, pour Clap, est dans recettes/styles.md (« Quels sujets pour quel style ») ; un essai vérifie qu'elles
// disent la même chose.
var CLAP_SUJETS = [
	['humour', '😂', 'Humour absurde', 'Un délire complètement fou, avec un vrai fait caché dedans'],
	['histoire', '📜', 'Histoire vraie', 'Les ratés, les morts absurdes et les secrets de l’Histoire'],
	['pourquoi', '🤔', 'Pourquoi…', 'Le corps, le quotidien : les questions qu’on n’ose pas poser'],
	['etsi', '🌍', 'Et si…', 'Un scénario impossible, expliqué pour de vrai'],
	['science', '🔬', 'Science étonnante', 'Les faits qui font dire « non ?! »'],
	['animaux', '🐾', 'Animaux incroyables', 'Les bêtes les plus bizarres et leurs super-pouvoirs'],
	['mysteres', '🕵️', 'Mystères et légendes', 'Énigmes jamais résolues, légendes qui font frissonner'],
	['marques', '💰', 'Marques et business', 'Les plus gros flops et les coups de génie des marques'],
	['sketchs', '🎭', 'Sketchs', 'Deux personnages, une situation absurde, deux voix'],
	['savais', '⚡', 'Le saviez-vous ?', 'Une anecdote en 20 secondes, pile pour faire réagir'],
	['astuces', '💡', 'Astuces du quotidien', 'Une astuce vraie et vérifiée, montrée pas à pas'],
	['explique', '✏️', 'Expliqué simplement', 'Les grandes questions expliquées simplement, avec humour'],
	['peur', '👻', 'Histoires qui font peur', 'Légendes et faits étranges, racontés dans le noir']];
// les 23 styles (une nouveauté achetée peut en ajouter un : modules/<id>/page.js complète la liste de la page)
var CLAP_STYLES = [
	['dessin', '🎨', 'Dessin animé', 'Des personnages dessinés qui jouent l’histoire'],
	['reel', '🎞', 'Images réelles', 'La voix sur de vraies photos et vidéos'],
	['quiz', '❓', 'Quiz et défis', 'Questions, compte à rebours, réponse'],
	['histoire_ecran', '📖', 'Histoire à l’écran', 'La phrase en gros, sur une vidéo apaisante'],
	['sms', '💬', 'Conversation SMS', 'Une histoire racontée en messages'],
	['vraifaux', '✅', 'Vrai ou faux ?', 'Une affirmation, 3 secondes, la réponse'],
	['top', '🏆', 'Top 5', 'Du 5 au 1, le meilleur à la fin'],
	['chiffres', '📏', 'L’échelle et les chiffres', 'Des nombres qui donnent le vertige'],
	['carte', '🗺', 'Carte animée', 'Une histoire sur une carte qui bouge'],
	['avantapres', '⏳', 'Avant / Après', 'Deux époques, l’une au-dessus de l’autre'],
	['expression', '🗣', 'L’origine des expressions', '« Pourquoi on dit… ? »'],
	['pov', '👀', 'Point de vue', '« Tu es… », à la première personne'],
	['bonhommes', '✏️', 'Bonhommes et mèmes', 'Un bonhomme explique avec humour, schémas et mèmes dessinés'],
	['astuce', '💡', 'L’astuce du quotidien', 'Une astuce vraie, pas à pas, sans une main à l’écran'],
	['etsi', '🌍', 'Et si… ?', 'Une question folle, une réponse vraie, en schémas animés'],
	['peur', '🌒', 'Histoires qui font peur', 'Légendes et faits étranges, la nuit, dans la brume'],
	['emojis', '🤔', 'Devine avec des émojis', 'Des émojis, 3 secondes, trouve le mot'],
	['preferes', '🔴', 'Tu préfères… ?', 'Deux choix impossibles, réponds en commentaire'],
	['duel', '⚔️', 'A contre B', 'Deux rivaux, de vrais chiffres, qui gagne ?'],
	['echappe', '🔵', 'La balle va-t-elle s’échapper ?', 'Des balles dans des anneaux qui tournent, sans voix'],
	['course', '🏁', 'La course éliminatoire', 'Des billes-drapeaux, la dernière gagne, sans voix'],
	['fondhypnotique', '🌀', 'Histoire sur fond hypnotique', 'L’histoire en haut, une animation apaisante en bas'],
	['illusion', '👁', 'Illusions d’optique', 'Un défi : le voir tourner dans l’autre sens, sans voix']];
// les styles qui n'ont PAS DE SUJET : de l'animation pure (une chaîne peut n'avoir que ceux-là, sans aucune thématique)
var CLAP_SANS_SUJET = ['illusion', 'echappe', 'course'];
// pour chaque style, les sujets qui vont avec lui (les autres ne se marient jamais avec lui)
var CLAP_COMPAT = {
	dessin: ['humour', 'histoire', 'pourquoi', 'etsi', 'science', 'animaux', 'mysteres', 'marques', 'sketchs', 'savais', 'explique', 'peur'],
	reel: ['humour', 'histoire', 'pourquoi', 'science', 'animaux', 'mysteres', 'marques', 'savais', 'peur'],
	quiz: ['humour', 'histoire', 'pourquoi', 'science', 'animaux', 'mysteres', 'marques', 'savais', 'astuces', 'peur'],
	histoire_ecran: ['humour', 'histoire', 'science', 'animaux', 'mysteres', 'marques', 'savais', 'peur'],
	sms: ['humour', 'sketchs'],
	vraifaux: ['humour', 'histoire', 'pourquoi', 'science', 'animaux', 'mysteres', 'marques', 'savais', 'astuces', 'peur'],
	top: ['humour', 'histoire', 'science', 'animaux', 'mysteres', 'marques', 'savais', 'astuces', 'peur'],
	chiffres: ['histoire', 'pourquoi', 'etsi', 'science', 'animaux', 'marques', 'savais'],
	carte: ['histoire', 'etsi', 'science', 'animaux', 'mysteres', 'marques', 'savais', 'peur'],
	avantapres: ['histoire', 'science', 'marques', 'astuces'],
	expression: ['humour', 'histoire', 'pourquoi', 'savais'],
	pov: ['humour', 'histoire', 'etsi', 'science', 'animaux', 'mysteres', 'marques', 'peur'],
	bonhommes: ['humour', 'histoire', 'pourquoi', 'etsi', 'science', 'animaux', 'marques', 'savais', 'explique'],
	astuce: ['astuces'],
	etsi: ['etsi', 'science'],
	peur: ['peur', 'mysteres'],
	emojis: ['humour', 'histoire', 'science', 'animaux', 'mysteres', 'marques', 'peur'],
	preferes: ['humour', 'histoire', 'etsi', 'science', 'animaux', 'mysteres', 'marques', 'peur'],
	duel: ['humour', 'histoire', 'science', 'animaux', 'mysteres', 'savais'],
	echappe: [], course: [], illusion: [],
	fondhypnotique: ['humour', 'histoire', 'pourquoi', 'science', 'animaux', 'mysteres', 'marques', 'savais']};
// les quatre anciennes thématiques (avant 2.34) étaient des formes : elles deviennent des styles préférés
var CLAP_ANCIENNES = {hypnotique: ['illusion', 'echappe'], jeux: ['emojis', 'preferes', 'quiz', 'vraifaux'], duels: ['duel', 'avantapres', 'chiffres'], competitions: ['course']};

function clapSansSujet(style) { return CLAP_SANS_SUJET.indexOf(style) >= 0; }
/** ce style va-t-il avec ce sujet ? Un style inconnu (une nouveauté) va avec tous ; un style sans sujet, avec aucun */
function clapVaAvec(style, sujet) { var L = CLAP_COMPAT[style]; return L ? L.indexOf(sujet) >= 0 : !clapSansSujet(style); }
/** un style estompé : des sujets sont choisis et il ne va avec aucun d'eux (un style sans sujet ne l'est jamais) */
function clapStyleEstompe(style, sujets) {
	if (!sujets || !sujets.length || clapSansSujet(style)) return false;
	return !sujets.some(function (s) { return clapVaAvec(style, s); });
}
/** un sujet estompé : des styles sont choisis et aucun ne va avec lui */
function clapSujetEstompe(sujet, styles) {
	if (!styles || !styles.length) return false;
	return !styles.some(function (st) { return clapVaAvec(st, sujet); });
}
/** ce qui ne va pas ensemble dans un choix : [{style, sujets: [sujets choisis qui ne vont pas avec lui]}] pour les styles
 *  qui ne vont avec AUCUN sujet choisi, et [{sujet}] pour les sujets qu'aucun style choisi ne sert */
function clapIncoherences(sujets, styles) {
	sujets = sujets || []; styles = styles || [];
	var R = [];
	styles.forEach(function (st) { if (clapStyleEstompe(st, sujets)) R.push({style: st, sujets: sujets.slice()}); });
	sujets.forEach(function (s) { if (clapSujetEstompe(s, styles)) R.push({sujet: s, styles: styles.slice()}); });
	return R;
}
