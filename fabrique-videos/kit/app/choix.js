// Les choix d'une chaîne : les SUJETS (« thématiques » : de quoi la chaîne parle) et les STYLES (la forme des vidéos), et
// ce qui va ensemble. Une seule source, partagée par la page (<script src="choix.js">) et par le serveur (new Function).
// La même table, pour Clap, est dans recettes/styles.md (« Quels sujets pour quel style ») ; un essai vérifie qu'elles
// disent la même chose.
// Les 52 sujets (50 validés le 30 novembre 2026, « Affaires criminelles » ajouté en 2.98, « Politique et institutions » en 3.29, à la demande du propriétaire), rangés en 7 familles. Chaque sujet : [id, symbole, nom, ce que c'est, famille].
// Les 13 identifiants d'avant 2.35 sont gardés tels quels (humour, histoire, pourquoi, etsi, science, animaux, mysteres,
// marques, sketchs, savais, astuces, explique, peur) : un compte existant n'a rien à convertir.
var CLAP_FAMILLES = [
	['passe', '📜', 'Histoire et passé'],
	['nature', '🔬', 'Sciences et nature'],
	['monde', '🌎', 'Le monde'],
	['quotidien', '🏠', 'Vie quotidienne'],
	['culture', '🎬', 'Culture et loisirs'],
	['techno', '💻', 'Technologie et business'],
	['rire', '😂', 'Pour rire et s’étonner']];
var CLAP_SUJETS = [
	['histoire', '📜', 'Histoire vraie', 'Les ratés, les morts absurdes et les secrets de l’Histoire', 'passe'],
	['mysteres', '🕵️', 'Mystères et légendes', 'Énigmes jamais résolues, légendes qui font frissonner', 'passe'],
	['peur', '👻', 'Histoires qui font peur', 'Légendes et faits étranges, racontés dans le noir', 'passe'],
	['nostalgie', '📼', 'Nostalgie', 'Les jouets, les modes et les objets des années 80, 90 et 2000', 'passe'],
	['vies', '🌟', 'Vies extraordinaires', 'Des destins hors du commun, racontés avec respect', 'passe'],
	['antiquite', '🏛️', 'Antiquité', 'Égypte, Rome, Grèce, Mayas : la vie il y a plus de 2 000 ans', 'passe'],
	['moyenage', '🏰', 'Moyen Âge', 'Châteaux, chevaliers et la vraie vie de tous les jours', 'passe'],
	['batailles', '🛡️', 'Grandes batailles', 'Les ruses et les retournements des grandes batailles, sans glorifier la guerre', 'passe'],
	['crimes', '🔍', 'Affaires criminelles', 'Les grandes affaires : l’enquête, les indices, le procès, les disparitions', 'passe'],
	['science', '🔬', 'Science étonnante', 'Les faits qui font dire « non ?! »', 'nature'],
	['espace', '🚀', 'Espace et univers', 'Planètes, étoiles et records de l’univers', 'nature'],
	['animaux', '🐾', 'Animaux incroyables', 'Les bêtes les plus bizarres et leurs super-pouvoirs', 'nature'],
	['corps', '🧬', 'Le corps humain', 'Les curiosités vérifiées de notre corps, sans conseil de santé', 'nature'],
	['volcans', '🌋', 'Volcans, météo et phénomènes', 'Volcans, orages, tornades : la Terre qui gronde', 'nature'],
	['oceans', '🌊', 'Océans et fonds marins', 'Les créatures et les secrets des grands fonds', 'nature'],
	['dinos', '🦖', 'Dinosaures et préhistoire', 'Dinosaures, mammouths et premiers humains', 'nature'],
	['plantes', '🌵', 'Plantes étranges', 'Les plantes qui mangent, piquent, bougent ou sentent mauvais', 'nature'],
	['pays', '🎎', 'Pays et coutumes', 'Les coutumes étonnantes des pays du monde', 'monde'],
	['lois', '⚖️', 'Lois absurdes', 'Les lois les plus étranges, vraies et vérifiées', 'monde'],
	['politique', '🗳️', 'Politique et institutions', 'Comment marchent les votes, les lois et le pouvoir, sans prendre parti', 'monde'],
	['langues', '🔤', 'Langues et mots', 'D’où viennent nos mots, et les langues étonnantes', 'monde'],
	['villes', '🏙️', 'Villes et architecture', 'Les villes et les bâtiments les plus fous', 'monde'],
	['lieux', '🧭', 'Lieux insolites', 'Les endroits les plus étranges de la planète', 'monde'],
	['metiers', '🛠️', 'Métiers insolites', 'Les métiers étonnants, d’hier et d’aujourd’hui', 'monde'],
	['pourquoi', '🤔', 'Pourquoi…', 'Le corps, le quotidien : les questions qu’on n’ose pas poser', 'quotidien'],
	['astuces', '💡', 'Astuces du quotidien', 'Une astuce vraie et vérifiée, montrée pas à pas', 'quotidien'],
	['cuisine', '🍳', 'Cuisine et aliments', 'L’histoire et les secrets de ce qu’on mange', 'quotidien'],
	['argent', '💶', 'L’argent', 'Les histoires vraies de l’argent, sans conseil pour investir', 'quotidien'],
	['psycho', '🧠', 'Psychologie', 'Les drôles de réflexes de notre cerveau', 'quotidien'],
	['couple', '💞', 'Couple et relations', 'Les faits étonnants de l’amour, avec légèreté', 'quotidien'],
	['fabrique', '🏭', 'Comment c’est fabriqué', 'Comment naissent les objets de tous les jours', 'quotidien'],
	['compagnie', '🐶', 'Animaux de compagnie', 'Chats, chiens et autres : leurs drôles de comportements', 'quotidien'],
	['cinema', '🎬', 'Cinéma et séries', 'Les coulisses et les anecdotes des films et des séries', 'culture'],
	['musique', '🎵', 'Musique', 'Les histoires derrière les chansons et les instruments', 'culture'],
	['jeuxvideo', '🎮', 'Jeux vidéo', 'Les secrets et l’histoire des jeux vidéo', 'culture'],
	['sport', '⚽', 'Sport', 'Les exploits, les records et les anecdotes du sport', 'culture'],
	['mode', '👗', 'Mode et beauté', 'D’où viennent nos vêtements et nos habitudes de beauté', 'culture'],
	['art', '🖼️', 'Art et chefs-d’œuvre', 'Les secrets cachés des tableaux et des sculptures', 'culture'],
	['livres', '📚', 'Livres et auteurs', 'Les auteurs et les histoires derrière les grands livres', 'culture'],
	['mythes', '🔱', 'Mythologies', 'Dieux, héros et monstres des mythes du monde', 'culture'],
	['contes', '🧚', 'Contes du monde', 'Les contes et les légendes racontés partout sur la Terre', 'culture'],
	['techno', '⚙️', 'Technologie et inventions', 'Les inventions qui ont tout changé, et celles qui ont raté', 'techno'],
	['marques', '💰', 'Marques et business', 'Les plus gros flops et les coups de génie des marques', 'techno'],
	['internet', '📱', 'Internet et réseaux sociaux', 'L’histoire et les dessous d’Internet et des réseaux', 'techno'],
	['voitures', '🚗', 'Voitures et transports', 'Voitures, trains et bateaux : l’histoire des transports', 'techno'],
	['aviation', '✈️', 'Avions et aviation', 'Les avions, les pionniers et les records du ciel', 'techno'],
	['humour', '😂', 'Humour absurde', 'Un délire complètement fou, avec un vrai fait caché dedans', 'rire'],
	['sketchs', '🎭', 'Sketchs', 'Deux personnages, une situation absurde, deux voix', 'rire'],
	['savais', '⚡', 'Le saviez-vous ?', 'Une anecdote en 20 secondes, pile pour faire réagir', 'rire'],
	['records', '🥇', 'Records et extrêmes', 'Le plus grand, le plus rapide, le plus fou du monde', 'rire'],
	['etsi', '🌍', 'Et si…', 'Un scénario impossible, expliqué pour de vrai', 'rire'],
	['explique', '✏️', 'Expliqué simplement', 'Les grandes questions expliquées simplement, avec humour', 'rire']];
// quelques mots en plus pour la recherche de la page (« Tape un mot : foot, Égypte, chats… »), sans accent ni majuscule à
// respecter : la recherche les enlève. Elle cherche aussi dans le nom et la phrase de chaque sujet.
var CLAP_MOTS_CLES = {
	histoire: 'passé rois reines révolution napoléon guerre mondiale anecdote historique',
	mysteres: 'énigme légende disparition ovni extraterrestre complot inexpliqué bermudes',
	peur: 'fantôme hanté horreur frisson sorcière malédiction nuit effrayant',
	nostalgie: 'années 80 90 2000 rétro vintage jouets enfance tamagotchi cassette walkman',
	vies: 'biographie personnage célèbre destin héros héroïne aventurier génie',
	antiquite: 'égypte pharaon pyramide rome romain grèce grec mayas aztèques incas gladiateur momie',
	moyenage: 'médiéval château chevalier roi templier seigneur viking croisade',
	batailles: 'guerre bataille stratégie armée siège napoléon waterloo histoire militaire',
	crimes: 'crime criminel tueur en série tueurs meurtrier assassin enquête enquêteur détective police indices faits divers affaire procès prison évasion braquage true crime',
	science: 'physique chimie expérience laboratoire découverte scientifique',
	espace: 'planète étoile lune soleil mars astronaute galaxie trou noir fusée nasa cosmos',
	animaux: 'bête faune requin insecte oiseau serpent félin lion sauvage zoo',
	corps: 'cerveau cœur peau os sang sommeil organes muscles anatomie',
	volcans: 'éruption séisme tremblement de terre météo orage foudre tornade ouragan tempête climat neige',
	oceans: 'mer océan abysses poisson baleine requin pieuvre corail plongée sous-marin',
	dinos: 'dinosaure t-rex fossile préhistorique mammouth cro-magnon néandertal caverne',
	plantes: 'fleur arbre carnivore jardin forêt champignon cactus végétal',
	pays: 'voyage tradition culture fête monde étranger japon inde',
	lois: 'loi interdit justice tribunal procès règle absurde amende',
	politique: 'politique institutions constitution assemblée parlement sénat député gouvernement président élection vote référendum 49.3',
	langues: 'mot mots expression vocabulaire langue étymologie dictionnaire anglais orthographe',
	villes: 'ville architecture bâtiment gratte-ciel tour pont monument paris new york',
	lieux: 'endroit île désert grotte abandonné étrange voyage insolite',
	metiers: 'métier travail emploi boulot job profession',
	pourquoi: 'question quotidien corps comprendre',
	astuces: 'astuce conseil maison ménage rangement pratique',
	cuisine: 'manger nourriture aliment recette plat chocolat fromage pizza fruit légume boisson',
	argent: 'argent monnaie billet pièce banque riche fortune milliardaire prix économie',
	psycho: 'psychologie cerveau émotions comportement esprit biais',
	couple: 'amour couple relation mariage rencontre amitié famille séduction',
	fabrique: 'usine fabrication industrie objet production comment',
	compagnie: 'chat chats chaton chien chiens chiot hamster lapin poisson rouge animal domestique',
	cinema: 'film films série séries acteur actrice hollywood tournage dessin animé',
	musique: 'chanson chanteur chanteuse instrument concert rap rock piano guitare album',
	jeuxvideo: 'jeu jeux console manette gamer gaming arcade nintendo playstation',
	sport: 'foot football basket tennis rugby olympiques jeux olympiques athlète coupe du monde vélo course',
	mode: 'vêtement habit beauté maquillage coiffure parfum chaussures look',
	art: 'peinture tableau peintre sculpture musée artiste louvre chef d’œuvre',
	livres: 'livre roman écrivain auteur lecture bibliothèque bande dessinée bd poésie',
	mythes: 'mythe mythologie dieu dieux zeus thor odin héros monstre grec nordique',
	contes: 'conte légende fable histoire pour enfants princesse dragon fée folklore',
	techno: 'invention inventeur technologie robot ordinateur machine brevet innovation',
	marques: 'marque entreprise business logo publicité startup succès échec flop',
	internet: 'internet réseaux sociaux web site youtube tiktok instagram mème smartphone téléphone',
	voitures: 'voiture auto moto train bateau métro transport route permis',
	aviation: 'avion aviateur pilote vol aéroport hélicoptère ciel montgolfière',
	humour: 'drôle rire blague absurde délire marrant',
	sketchs: 'sketch comédie dialogue théâtre personnages',
	savais: 'anecdote fait insolite culture générale',
	records: 'record guinness extrême plus grand plus petit plus rapide plus vieux',
	etsi: 'scénario imaginer hypothèse impossible',
	explique: 'expliquer comprendre simple vulgarisation'};
// les règles propres à certains sujets (détail dans recettes/categories.md) : données à Clap avec la demande de mise en route,
// et au contrôleur pour chaque vidéo de ce sujet
var CLAP_REGLES_SUJET = {
	cinema: 'Œuvres protégées : jamais d’image, d’extrait, de musique, de logo ni de personnage tirés d’un film ou d’une série ; seulement des dessins faits par Clap, des émojis et des mots.',
	musique: 'Œuvres protégées : jamais d’extrait de chanson, de paroles recopiées au-delà de quelques mots, de pochette, de logo ni de photo d’artiste ; seulement des dessins, des émojis et des mots, et la musique du kit.',
	jeuxvideo: 'Œuvres protégées : jamais de capture, de personnage, de musique ni de logo tirés d’un jeu ; seulement des dessins faits par Clap, des émojis et des mots.',
	livres: 'Œuvres protégées : jamais de couverture, d’illustration, de logo ni de personnage dessiné à l’identique, et pas de longue citation ; seulement des dessins, des émojis et des mots.',
	corps: 'Des curiosités vérifiées, jamais de conseil de santé ni de diagnostic, rien qui fasse peur sur sa propre santé.',
	argent: 'Des faits et des histoires vraies, jamais de conseil pour investir, jamais de promesse de gain, jamais de produit financier mis en avant.',
	psycho: 'Des faits étonnants, avec légèreté ; jamais de conseil médical ou psychologique, jamais de diagnostic.',
	couple: 'Des faits étonnants, avec légèreté ; jamais de conseil médical ou psychologique, rien de sexuellement explicite.',
	batailles: 'Raconter sans glorifier la violence : les ruses, les retournements, les conséquences ; rien de sanglant, aucune moquerie des victimes.',
	crimes: 'Seulement des affaires réelles largement couvertes par la presse sérieuse, chaque fait dans au moins deux sources sérieuses. Jugée : « condamné pour… ». Pas jugée, ou auteur mort avant son procès : présomption d’innocence, personne présenté comme coupable (« soupçonné de », « mis en cause », « selon l’enquête », « selon la presse »), jamais une accusation dans le titre ou l’accroche. Jamais de sang, de détail morbide, de violence décrite ni de détail sexuel (surtout avec des mineurs : dit sobrement, une fois) ; jamais un criminel présenté en héros ; jamais le nom d’une victime d’une affaire de moins de 50 ans, sauf s’il est indispensable et déjà public partout ; aucune spéculation sur une personne vivante qui n’est pas mise en cause ; aucune moquerie des victimes ni de leurs proches.',
	politique: 'Un sujet à part, que le client coche lui-même : Clap ne le coche jamais à sa place et ne le déduit jamais de sa phrase. Expliquer, jamais prendre parti : chaque camp décrit par ses actes publics et ses propres mots, jamais un jugement, jamais un conseil de vote, rien sur une élection en cours ; chaque fait dans deux sources sérieuses, chaque citation avec sa source et sa date ; les vrais visages seulement de personnes publiques dans leur rôle public, en photos libres créditées, jamais retouchées ni moquées.',
	vies: 'Des personnes réelles traitées avec respect, des faits vérifiés dans deux sources, rien d’humiliant ; jamais de vie privée inventée.'};
// une chaîne peut parler de plusieurs sujets à la fois : 8 au plus (dit sur la page)
var CLAP_SUJETS_MAX = 8;
// « Mon sujet à moi » : si aucun des 52 ne lui convient, le client écrit son sujet en quelques mots (3 au plus, comptés dans
// les 8). Ils sont rangés à part dans l'état du compte (`sujets_libres` = [{id, texte}]) ; cochés, ils sont dans `categories`
// sous la forme "libre:<id>", comme les idées et le programme qui en parlent. Aucun style n'est estompé pour eux : Clap
// choisit lui-même les styles qui vont avec, avec bon sens (recettes/categories.md, « Les sujets libres »).
var CLAP_LIBRES_MAX = 3;
var CLAP_LIBRE_LONGUEUR = 60;
/** "libre:<id>" ? */
function clapEstLibre(sujet) { return typeof sujet === 'string' && /^libre:[a-z0-9]{2,12}$/.test(sujet); }
/** le texte d'un sujet libre, nettoyé : sans balise, sans caractère de contrôle, espaces ramenés à un seul, 60 caractères au
 *  plus (coupé sur un mot) ; '' s'il ne reste pas au moins 2 lettres */
function clapNettoyerLibre(texte) {
	var t = String(texte == null ? '' : texte).replace(/<[^>]*>?/g, ' ').replace(/[<>{}\[\]`\\]/g, ' ').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ')
		.replace(/\s+/g, ' ').trim();
	if (t.length > CLAP_LIBRE_LONGUEUR) { t = t.slice(0, CLAP_LIBRE_LONGUEUR); var k = t.lastIndexOf(' '); if (k > 20) t = t.slice(0, k); t = t.replace(/[\s,;:.\-–]+$/, ''); }
	return (t.match(/[A-Za-zÀ-ÿœŒæÆ0-9]/g) || []).length >= 2 ? t : '';
}
// les 35 styles (une nouveauté achetée peut en ajouter un : modules/<id>/page.js complète la liste de la page)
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
	['descente', '🎲', 'La grande descente', 'Mise sur une couleur : cubes, fruits ou pays dévalent un parcours d’obstacles, sans voix'],
	['fondhypnotique', '🌀', 'Histoire sur fond hypnotique', 'L’histoire en haut, une animation apaisante en bas'],
	['illusion', '👁', 'Illusions d’optique', 'Un défi : le voir tourner dans l’autre sens, sans voix'],
	['presentateur', '🧑‍🏫', 'Le présentateur', 'Ton personnage explique et montre les exemples au tableau'],
	['intrus', '🔍', 'Trouve l’intrus', 'Un seul est différent, ou les différences entre deux images'],
	['objets', '🗣', 'Les objets qui parlent', 'Un objet de ta maison raconte sa vie, avec humour'],
	['dessinvie', '✍️', 'Le dessin qui prend vie', 'Un crayon trace, un pinceau colore, puis le dessin sort de la page'],
	['miniserie', '🎬', 'La mini-série', 'Une histoire en épisodes qui coupe au pire moment'],
	['chaquepays', '🌐', 'De chaque pays', 'On survole la vraie Terre, pays après pays, avec les vrais logos'],
	['cheztoi', '📍', 'Et si c’était chez toi ?', 'Un lieu célèbre posé sur ta ville, en vraie vue satellite'],
	['dossier', '🗂', 'Le dossier d’enquête', 'Une affaire vraie : carte, archives, notes à la machine, tampons'],
	['decoupe', '🔪', 'La découpe satisfaisante', 'Un fruit, un gâteau ou la Terre coupés de plus en plus fin, en milliers de morceaux, sans voix'],
	['lepourquoi', '🧐', 'Le pourquoi du quotidien', 'Ce que tout le monde vit sans savoir pourquoi, expliqué en icônes'],
	['pixels', '🧩', 'Devine l’image en pixels', 'Une vraie photo découpée en carrés de plus en plus fins : trouve avant la fin, sans voix'],
	['motion', '📐', 'Le graphique animé', 'Des formes, des mots et des chiffres qui bougent au rythme de la voix'],
	['decryptage', '🗃', 'Le décryptage', 'Une règle ou un grand événement expliqué comme un dossier, en noir et or'],
	['mannequins', '🤍', 'Les personnages blancs', 'Une histoire de couple, de famille ou d’émotion, jouée par des personnages blancs, la nuit'],
	['combat', '⚔️', 'Le combat', 'Deux géants de lave, de glace, de marbre ou de foudre s’affrontent comme au cinéma, sans voix']];
// les styles qui n'ont PAS DE SUJET : de l'animation pure (une chaîne peut n'avoir que ceux-là, sans aucune thématique)
var CLAP_SANS_SUJET = ['illusion', 'echappe', 'course', 'descente', 'decoupe', 'combat'];
// pour chaque style, les sujets qui vont avec lui (les autres ne se marient jamais avec lui)
var CLAP_COMPAT = {
	dessin: ['histoire', 'mysteres', 'peur', 'nostalgie', 'vies', 'antiquite', 'moyenage', 'batailles', 'crimes', 'science', 'espace', 'animaux', 'corps', 'volcans', 'oceans', 'dinos', 'plantes', 'pays', 'lois', 'langues', 'villes', 'lieux', 'metiers', 'pourquoi', 'cuisine', 'argent', 'psycho', 'couple', 'fabrique', 'compagnie', 'cinema', 'musique', 'jeuxvideo', 'sport', 'mode', 'art', 'livres', 'mythes', 'contes', 'techno', 'marques', 'internet', 'voitures', 'aviation', 'humour', 'sketchs', 'savais', 'records', 'etsi', 'explique', 'politique'],
	reel: ['histoire', 'mysteres', 'peur', 'nostalgie', 'vies', 'antiquite', 'moyenage', 'batailles', 'crimes', 'science', 'espace', 'animaux', 'corps', 'volcans', 'oceans', 'dinos', 'plantes', 'pays', 'lois', 'villes', 'lieux', 'metiers', 'pourquoi', 'cuisine', 'argent', 'psycho', 'couple', 'fabrique', 'compagnie', 'sport', 'mode', 'art', 'mythes', 'techno', 'marques', 'internet', 'voitures', 'aviation', 'humour', 'savais', 'records'],
	quiz: ['histoire', 'mysteres', 'peur', 'nostalgie', 'vies', 'antiquite', 'moyenage', 'batailles', 'crimes', 'science', 'espace', 'animaux', 'corps', 'volcans', 'oceans', 'dinos', 'plantes', 'pays', 'lois', 'langues', 'villes', 'lieux', 'metiers', 'pourquoi', 'astuces', 'cuisine', 'argent', 'psycho', 'couple', 'fabrique', 'compagnie', 'cinema', 'musique', 'jeuxvideo', 'sport', 'mode', 'art', 'livres', 'mythes', 'contes', 'techno', 'marques', 'internet', 'voitures', 'aviation', 'humour', 'savais', 'records', 'politique'],
	histoire_ecran: ['histoire', 'mysteres', 'peur', 'nostalgie', 'vies', 'antiquite', 'moyenage', 'batailles', 'crimes', 'science', 'espace', 'animaux', 'oceans', 'dinos', 'lois', 'lieux', 'argent', 'psycho', 'couple', 'mythes', 'contes', 'techno', 'marques', 'aviation', 'humour', 'savais'],
	sms: ['couple', 'humour', 'sketchs', 'peur', 'mysteres', 'mythes', 'contes', 'animaux', 'espace', 'moyenage', 'antiquite', 'nostalgie', 'metiers', 'cuisine', 'sport', 'internet', 'etsi'],
	vraifaux: ['histoire', 'mysteres', 'peur', 'nostalgie', 'vies', 'antiquite', 'moyenage', 'batailles', 'crimes', 'science', 'espace', 'animaux', 'corps', 'volcans', 'oceans', 'dinos', 'plantes', 'pays', 'lois', 'langues', 'villes', 'lieux', 'metiers', 'pourquoi', 'astuces', 'cuisine', 'argent', 'psycho', 'couple', 'fabrique', 'compagnie', 'cinema', 'musique', 'jeuxvideo', 'sport', 'mode', 'art', 'livres', 'mythes', 'contes', 'techno', 'marques', 'internet', 'voitures', 'aviation', 'humour', 'savais', 'records', 'politique'],
	top: ['histoire', 'mysteres', 'peur', 'nostalgie', 'vies', 'antiquite', 'moyenage', 'batailles', 'crimes', 'science', 'espace', 'animaux', 'corps', 'volcans', 'oceans', 'dinos', 'plantes', 'pays', 'lois', 'langues', 'villes', 'lieux', 'metiers', 'astuces', 'cuisine', 'argent', 'psycho', 'couple', 'compagnie', 'cinema', 'musique', 'jeuxvideo', 'sport', 'mode', 'art', 'livres', 'mythes', 'techno', 'marques', 'internet', 'voitures', 'aviation', 'humour', 'savais', 'records'],
	chiffres: ['histoire', 'antiquite', 'science', 'espace', 'animaux', 'corps', 'volcans', 'oceans', 'dinos', 'plantes', 'pays', 'langues', 'villes', 'pourquoi', 'cuisine', 'argent', 'fabrique', 'compagnie', 'cinema', 'musique', 'jeuxvideo', 'sport', 'techno', 'marques', 'internet', 'voitures', 'aviation', 'savais', 'records', 'etsi', 'politique'],
	carte: ['histoire', 'mysteres', 'peur', 'vies', 'antiquite', 'moyenage', 'batailles', 'crimes', 'science', 'animaux', 'volcans', 'oceans', 'dinos', 'pays', 'lois', 'langues', 'villes', 'lieux', 'cuisine', 'sport', 'mythes', 'contes', 'marques', 'internet', 'voitures', 'aviation', 'savais', 'records', 'etsi'],
	avantapres: ['histoire', 'nostalgie', 'antiquite', 'moyenage', 'science', 'villes', 'lieux', 'metiers', 'astuces', 'cuisine', 'fabrique', 'sport', 'mode', 'art', 'techno', 'marques', 'internet', 'voitures', 'aviation'],
	expression: ['histoire', 'antiquite', 'moyenage', 'langues', 'metiers', 'pourquoi', 'cuisine', 'argent', 'couple', 'compagnie', 'sport', 'mode', 'mythes', 'humour', 'savais'],
	pov: ['histoire', 'mysteres', 'crimes', 'peur', 'nostalgie', 'antiquite', 'moyenage', 'science', 'espace', 'animaux', 'volcans', 'oceans', 'dinos', 'pays', 'villes', 'lieux', 'metiers', 'cuisine', 'compagnie', 'sport', 'mode', 'marques', 'internet', 'voitures', 'aviation', 'humour', 'etsi'],
	bonhommes: ['histoire', 'nostalgie', 'vies', 'antiquite', 'moyenage', 'batailles', 'science', 'espace', 'animaux', 'corps', 'volcans', 'oceans', 'dinos', 'plantes', 'pays', 'lois', 'langues', 'villes', 'lieux', 'metiers', 'pourquoi', 'cuisine', 'argent', 'psycho', 'couple', 'fabrique', 'compagnie', 'cinema', 'musique', 'jeuxvideo', 'sport', 'mode', 'art', 'livres', 'mythes', 'contes', 'techno', 'marques', 'internet', 'voitures', 'aviation', 'humour', 'savais', 'records', 'etsi', 'explique'],
	astuce: ['astuces'],
	presentateur: ['histoire', 'nostalgie', 'vies', 'antiquite', 'moyenage', 'batailles', 'crimes', 'science', 'espace', 'animaux', 'corps', 'volcans', 'oceans', 'dinos', 'plantes', 'pays', 'lois', 'langues', 'villes', 'lieux', 'metiers', 'pourquoi', 'cuisine', 'argent', 'psycho', 'couple', 'fabrique', 'compagnie', 'cinema', 'musique', 'jeuxvideo', 'sport', 'mode', 'art', 'livres', 'mythes', 'contes', 'techno', 'marques', 'internet', 'voitures', 'aviation', 'humour', 'savais', 'records', 'etsi', 'explique', 'astuces', 'politique'],
	etsi: ['science', 'espace', 'volcans', 'oceans', 'dinos', 'corps', 'animaux', 'plantes', 'villes', 'techno', 'pourquoi', 'etsi'],
	peur: ['mysteres', 'peur', 'lieux', 'mythes', 'contes'],
	emojis: ['histoire', 'mysteres', 'peur', 'nostalgie', 'antiquite', 'science', 'espace', 'animaux', 'oceans', 'dinos', 'pays', 'langues', 'villes', 'lieux', 'metiers', 'cuisine', 'compagnie', 'cinema', 'musique', 'jeuxvideo', 'sport', 'mode', 'art', 'livres', 'mythes', 'contes', 'techno', 'marques', 'internet', 'voitures', 'humour'],
	preferes: ['histoire', 'mysteres', 'peur', 'nostalgie', 'antiquite', 'moyenage', 'science', 'espace', 'animaux', 'oceans', 'dinos', 'pays', 'villes', 'lieux', 'metiers', 'cuisine', 'argent', 'couple', 'compagnie', 'cinema', 'musique', 'jeuxvideo', 'sport', 'mode', 'livres', 'mythes', 'techno', 'marques', 'internet', 'voitures', 'aviation', 'humour', 'etsi'],
	duel: ['histoire', 'mysteres', 'antiquite', 'science', 'espace', 'animaux', 'volcans', 'oceans', 'dinos', 'pays', 'langues', 'villes', 'cuisine', 'compagnie', 'cinema', 'musique', 'jeuxvideo', 'sport', 'mythes', 'techno', 'voitures', 'aviation', 'humour', 'savais', 'records'],
	echappe: [],
	course: [],
	descente: [],
	decoupe: [],
	combat: [],
	fondhypnotique: ['histoire', 'mysteres', 'nostalgie', 'vies', 'antiquite', 'moyenage', 'batailles', 'crimes', 'science', 'espace', 'animaux', 'corps', 'volcans', 'oceans', 'dinos', 'plantes', 'pays', 'lois', 'langues', 'villes', 'lieux', 'metiers', 'pourquoi', 'cuisine', 'argent', 'psycho', 'couple', 'fabrique', 'compagnie', 'cinema', 'musique', 'jeuxvideo', 'sport', 'mode', 'art', 'livres', 'mythes', 'contes', 'techno', 'marques', 'internet', 'voitures', 'aviation', 'humour', 'savais', 'records'],
	illusion: [],
	intrus: ['animaux', 'oceans', 'dinos', 'plantes', 'cuisine', 'espace', 'pays', 'sport', 'nostalgie', 'techno', 'voitures', 'aviation', 'humour', 'villes', 'lieux', 'metiers', 'compagnie', 'musique', 'jeuxvideo', 'cinema', 'mode', 'art', 'contes', 'mythes', 'savais', 'astuces'],
	objets: ['histoire', 'nostalgie', 'metiers', 'pourquoi', 'astuces', 'cuisine', 'argent', 'fabrique', 'compagnie', 'mode', 'sport', 'musique', 'techno', 'internet', 'voitures', 'humour', 'sketchs', 'savais', 'records', 'explique'],
	dessinvie: ['histoire', 'nostalgie', 'vies', 'antiquite', 'moyenage', 'science', 'espace', 'animaux', 'oceans', 'dinos', 'plantes', 'volcans', 'pays', 'villes', 'lieux', 'metiers', 'pourquoi', 'cuisine', 'fabrique', 'art', 'mythes', 'contes', 'savais', 'records', 'etsi'],
	miniserie: ['humour', 'sketchs', 'mysteres', 'peur', 'couple', 'compagnie', 'contes', 'mythes', 'nostalgie', 'metiers', 'etsi', 'animaux', 'espace', 'dinos', 'moyenage', 'antiquite', 'cuisine', 'sport', 'internet', 'techno', 'aviation'],
	chaquepays: ['pays', 'cuisine', 'marques', 'animaux', 'villes', 'lieux', 'langues', 'lois', 'argent', 'metiers', 'nostalgie', 'mythes', 'savais', 'records'],
	cheztoi: ['etsi', 'villes', 'lieux', 'pays', 'science', 'volcans', 'oceans', 'espace', 'histoire', 'batailles', 'aviation', 'records', 'savais'],
	dossier: ['mysteres', 'crimes', 'histoire', 'peur', 'mythes', 'contes', 'lieux', 'moyenage', 'batailles', 'vies', 'savais'],
	lepourquoi: ['pourquoi', 'corps', 'savais', 'science', 'animaux', 'compagnie', 'plantes', 'cuisine', 'fabrique', 'techno', 'mode', 'voitures', 'aviation', 'psycho', 'internet', 'sport', 'explique', 'langues', 'nostalgie'],
	pixels: ['animaux', 'compagnie', 'oceans', 'plantes', 'cuisine', 'lieux', 'villes', 'pays', 'voitures', 'aviation', 'espace', 'art', 'nostalgie', 'savais', 'humour'],
	decryptage: ['politique', 'lois', 'histoire', 'explique', 'vies', 'pays', 'argent', 'villes', 'lieux', 'batailles', 'savais', 'records', 'sport', 'aviation', 'espace', 'compagnie'],
	mannequins: ['couple', 'psycho', 'nostalgie', 'metiers', 'internet', 'sketchs', 'contes', 'explique'],
	motion: ['science', 'espace', 'animaux', 'corps', 'volcans', 'oceans', 'dinos', 'plantes', 'pays', 'langues', 'villes', 'histoire', 'lois', 'metiers', 'pourquoi', 'cuisine', 'argent', 'psycho', 'fabrique', 'compagnie', 'sport', 'techno', 'internet', 'voitures', 'aviation', 'savais', 'records', 'etsi', 'explique', 'politique']
};
// les quatre anciennes thématiques (avant 2.34) étaient des formes : elles deviennent des styles préférés
var CLAP_ANCIENNES = {hypnotique: ['illusion', 'echappe'], jeux: ['emojis', 'preferes', 'quiz', 'vraifaux'], duels: ['duel', 'avantapres', 'chiffres'], competitions: ['course']};

/** 3.37 : ce dont un combattant est fait (outils/physique/combat.py, MATIERES) */
var CLAP_COMBATTANTS = {lave: 'La lave', marbre: 'Le marbre', glace: 'La glace', obsidienne: 'La pierre noire', bronze: 'Le bronze', or: 'L’or', fer: 'Le fer', jade: 'Le jade', ombre: 'L’ombre', eau: 'L’eau', sable: 'Le sable', foudre: 'La foudre'};
/** 3.34 : ce que le client peut choisir lui-même dans un style. Ce qu'il laisse libre, Clap le varie d'une vidéo à l'autre */
var CLAP_REGLAGES = {
	descente: {
		coureurs: {question: 'Qui court ?', choix: {cubes: 'Des cubes avec un visage', billes: 'Des billes de couleur', drapeaux: 'Des pays', fruits: 'Des fruits', animaux: 'Des animaux', prenoms: 'Des prénoms'}},
		decor: {question: 'Dans quel décor ?', choix: {cahier: 'Un cahier d’école', neon: 'Un flipper', glace: 'Un glacier', lave: 'Un volcan', jungle: 'La jungle', bonbon: 'Une usine à bonbons', espace: 'L’espace', chantier: 'Un chantier'}},
		regle: {question: 'Avec quelle règle ?', choix: {arrivee: 'Le premier en bas gagne', elimination: 'Le dernier disparaît à chaque barrière', dernier: 'Le dernier arrivé a perdu'}}
	},
	combat: {
		un: {question: 'Qui attaque ?', choix: CLAP_COMBATTANTS},
		deux: {question: 'Contre qui ?', choix: CLAP_COMBATTANTS},
		lieux: {question: 'Où commence le combat ?', choix: {arene: 'Une arène antique', desert: 'Un désert de pierres', plage: 'Une plage au soleil couchant', plaine: 'Une grande plaine', aube: 'Des ruines au lever du soleil', crepuscule: 'Des aiguilles de pierre au crépuscule', orage: 'Des ruines sous l’orage', nuit: 'Un canyon sous les étoiles', sel: 'Une carrière', neige: 'Un champ de neige'}}
	}
};
/** les réglages valables d'un style ({} : tout est laissé à Clap) ; null si le style n'en a pas */
function clapReglages(style, r) {
	var T = CLAP_REGLAGES[style]; if (!T) return null;
	var S = {}; Object.keys(T).forEach(function (k) { var v = r && r[k]; if (typeof v === 'string' && Object.prototype.hasOwnProperty.call(T[k].choix, v)) S[k] = v; }); return S;
}

function clapSansSujet(style) { return CLAP_SANS_SUJET.indexOf(style) >= 0; }
/** ce style va-t-il avec ce sujet ? Un style inconnu (une nouveauté) va avec tous ; un style sans sujet, avec aucun ; un sujet
 *  libre ("libre:<id>"), avec tous les styles qui ont un sujet */
function clapVaAvec(style, sujet) {
	if (clapEstLibre(sujet)) return !clapSansSujet(style);   // un sujet libre : tous les styles qui racontent ; Clap trie avec bon sens
	var L = CLAP_COMPAT[style]; return L ? L.indexOf(sujet) >= 0 : !clapSansSujet(style);
}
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
/** la famille d'un sujet (son identifiant), ou null */
function clapFamille(sujet) { for (var i = 0; i < CLAP_SUJETS.length; i++) if (CLAP_SUJETS[i][0] === sujet) return CLAP_SUJETS[i][4]; return null; }
/** un texte sans accent, sans majuscule, sans ligature ni apostrophe : la recherche ne tient compte ni des uns ni des autres */
function clapSansAccent(s) {
	return String(s == null ? '' : s).toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
		.replace(/[’'`´\-]/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}
/** les sujets qui répondent à une recherche (dans leur ordre) : chaque mot tapé doit se trouver dans le nom, la phrase ou les
 *  mots-clés du sujet (un pluriel en -s ou -x se cherche aussi au singulier). D'abord les mots entiers (« chats » trouve les
 *  animaux de compagnie, pas les châteaux) ; s'il n'y en a aucun, le début des mots (« foot » trouve « football », « égy »
 *  trouve « Égypte »). Une recherche vide rend tous les sujets. */
function clapChercherSujets(q) {
	var mots = clapSansAccent(q).split(' ').filter(function (m) { return m.length > 0; });
	var foins = CLAP_SUJETS.map(function (s) { return [s[0], ' ' + clapSansAccent(s[2] + ' ' + s[3] + ' ' + (CLAP_MOTS_CLES[s[0]] || '') + ' ' + s[0]) + ' ']; });
	function cherche(entier) {
		var fin = entier ? ' ' : '';
		return foins.filter(function (f) {
			return mots.every(function (m) {
				if (f[1].indexOf(' ' + m + fin) >= 0) return true;
				return m.length > 3 && /[sx]$/.test(m) && f[1].indexOf(' ' + m.slice(0, -1) + fin) >= 0;
			});
		}).map(function (f) { return f[0]; });
	}
	var R = cherche(true);
	return R.length ? R : cherche(false);
}
