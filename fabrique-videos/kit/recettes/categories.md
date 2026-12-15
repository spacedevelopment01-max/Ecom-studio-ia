# Les catégories et le ton de la chaîne

Chaque compte choisit une ou plusieurs catégories (`categories` dans son état) et un ton (`ton_chaine`). La page les appelle
« thématiques » : ce sont **des sujets** (de quoi parle la chaîne), jamais des formes. La forme, c'est le **style** de la
vidéo (`recettes/styles.md`), choisi à part (« Tes vidéos ressemblent à… », en images). À la mise en route, l'utilisateur
peut décrire sa chaîne seulement en cliquant (des styles et/ou des thématiques), sans écrire de phrase (voir `bande_annonce`
dans `CLAUDE.md`). Tout ce que tu proposes pour ce compte (noms de chaîne, idées, programme, tendances) reste dans ses
catégories, en les alternant, **et chaque idée marie un sujet avec un style qui va avec lui** (la table « Quels sujets pour
quel style », dans `recettes/styles.md`). Chaque idée et chaque entrée du plan porte sa `categorie` (l'identifiant
ci-dessous), sauf pour un style sans sujet (`illusion`, `echappe`, `course`) : `categorie` = null. Sans catégorie choisie :
propose un mélange varié, dans des styles qui vont avec, et dis-lui en une phrase qu'il peut choisir ses thématiques dans
Coulisses › Ta chaîne.

Avant 2.34, il y avait quatre autres « thématiques » qui étaient en fait des formes : `hypnotique`, `jeux`, `duels` et
`competitions`. Elles n'existent plus : un compte qui les avait les a vues devenir des styles préférés (hypnotique → illusion
et echappe ; jeux → emojis, preferes, quiz, vraifaux ; duels → duel, avantapres, chiffres ; competitions → course), et
`categories_avant_2_34` garde ce qu'il avait choisi.

## Les catégories (les 52 sujets, en 7 familles)

Depuis 2.35, il y a 50 sujets, rangés en 7 familles, 51 depuis 2.98 (« Affaires criminelles », `crimes`) et 52 depuis 3.29 (« Politique et institutions », `politique`, que le client coche lui-même). Les 13 d'avant gardent leur identifiant (`humour`, `histoire`, `pourquoi`,
`etsi`, `science`, `animaux`, `mysteres`, `marques`, `sketchs`, `savais`, `astuces`, `explique`, `peur`) : un compte existant
n'a rien à convertir. Une chaîne en choisit **8 au plus** (la page le dit ; un compte qui en avait plus avant 2.35 les garde,
mais ne peut plus en ajouter). La même liste est dans la page (`app/choix.js`), avec la famille et des mots-clés pour la
recherche. Musique conseillée : celles du kit (`moteur/public/musiques/liste.json` : marche comique, joyeuse, épique,
mystère, nostalgie, suspense), ou celle de l'utilisateur.

### 📜 Histoire et passé

| id | nom | ce que c'est | formes qui marchent (`formats.md`, `styles.md`) | musique conseillée |
|---|---|---|---|---|
| `histoire` | 📜 Histoire vraie | les ratés, les morts absurdes, les secrets de l'Histoire | histoire vraie et absurde | épique, mystère |
| `mysteres` | 🕵️ Mystères et légendes | énigmes jamais résolues, légendes qui font frissonner | histoire vraie, mystérieux | mystère, suspense |
| `peur` | 👻 Histoires qui font peur | légendes et faits étranges, ambiance sombre | surtout le style `peur`, histoire vraie | suspense, mystère |
| `nostalgie` | 📼 Nostalgie | jouets, modes et objets des années 80, 90 et 2000 | avant / après, point de vue (« tu as 10 ans en 1995 »), devine avec des émojis | nostalgie, joyeuse |
| `vies` | 🌟 Vies extraordinaires | des destins hors du commun, racontés avec respect | histoire vraie, carte animée (un voyage) | épique, nostalgie |
| `antiquite` | 🏛️ Antiquité | Égypte, Rome, Grèce, Mayas : la vie il y a plus de 2 000 ans | histoire vraie et absurde, point de vue, A contre B | épique, mystère |
| `moyenage` | 🏰 Moyen Âge | châteaux, chevaliers et la vraie vie de tous les jours | histoire vraie et absurde, point de vue, l'origine des expressions | épique, marche comique |
| `batailles` | 🛡️ Grandes batailles | les ruses et les retournements des grandes batailles | histoire vraie, carte animée | épique, suspense |
| `crimes` | 🔍 Affaires criminelles | les grandes affaires : l'enquête, les indices, le procès, les disparitions | histoire vraie (dessin animé, histoire à l'écran, présentateur), point de vue (« tu es l'enquêteur »), carte animée (la traque), quiz | mystère, suspense |

### 🔬 Sciences et nature

| id | nom | ce que c'est | formes qui marchent (`formats.md`, `styles.md`) | musique conseillée |
|---|---|---|---|---|
| `science` | 🔬 Science étonnante | les faits scientifiques qui font dire « non ?! » | « Pourquoi… », histoire vraie | mystère, joyeuse |
| `espace` | 🚀 Espace et univers | planètes, étoiles et records de l'univers | l'échelle et les chiffres, « Et si… », point de vue | mystère, épique |
| `animaux` | 🐾 Animaux incroyables | les bêtes les plus bizarres et leurs super-pouvoirs | histoire vraie, « Pourquoi… » | joyeuse, marche comique |
| `corps` | 🧬 Le corps humain | les curiosités vérifiées de notre corps | « Pourquoi… », bonhommes et mèmes, l'échelle et les chiffres | joyeuse, marche comique |
| `volcans` | 🌋 Volcans, météo et phénomènes | volcans, orages, tornades : la Terre qui gronde | histoire vraie, carte animée, « Et si… » | suspense, épique |
| `oceans` | 🌊 Océans et fonds marins | les créatures et les secrets des grands fonds | l'échelle et les chiffres (la descente), histoire vraie | mystère, suspense |
| `dinos` | 🦖 Dinosaures et préhistoire | dinosaures, mammouths et premiers humains | A contre B, l'échelle et les chiffres, « Et si… » | épique, suspense |
| `plantes` | 🌵 Plantes étranges | les plantes qui mangent, piquent, bougent ou sentent mauvais | top 5, « Pourquoi… » | mystère, joyeuse |

### 🌎 Le monde

| id | nom | ce que c'est | formes qui marchent (`formats.md`, `styles.md`) | musique conseillée |
|---|---|---|---|---|
| `pays` | 🎎 Pays et coutumes | les coutumes étonnantes des pays du monde | carte animée, vrai ou faux, top 5 | joyeuse, marche comique |
| `lois` | ⚖️ Lois absurdes | les lois les plus étranges, vraies et vérifiées | vrai ou faux, carte animée, top 5 | marche comique, joyeuse |
| `politique` | 🗳️ Politique et institutions | comment marchent les votes, les lois et le pouvoir, sans prendre parti | le décryptage, le graphique animé, vrai ou faux, quiz | suspense, histoire |
| `langues` | 🔤 Langues et mots | d'où viennent nos mots, et les langues étonnantes | l'origine des expressions, carte animée | joyeuse, nostalgie |
| `villes` | 🏙️ Villes et architecture | les villes et les bâtiments les plus fous | avant / après, l'échelle et les chiffres | épique, joyeuse |
| `lieux` | 🧭 Lieux insolites | les endroits les plus étranges de la planète | carte animée, images réelles, top 5 | mystère, épique |
| `metiers` | 🛠️ Métiers insolites | les métiers étonnants, d'hier et d'aujourd'hui | point de vue (« tu es… en 1890 »), avant / après | joyeuse, nostalgie |

### 🏠 Vie quotidienne

| id | nom | ce que c'est | formes qui marchent (`formats.md`, `styles.md`) | musique conseillée |
|---|---|---|---|---|
| `pourquoi` | 🤔 Pourquoi… | le corps et le quotidien : les questions qu'on n'ose pas poser | « Pourquoi… » | joyeuse, marche comique |
| `astuces` | 💡 Astuces du quotidien | une astuce vraie et vérifiée, montrée pas à pas | surtout le style `astuce` | joyeuse |
| `cuisine` | 🍳 Cuisine et aliments | l'histoire et les secrets de ce qu'on mange | histoire vraie, carte animée (d'où ça vient), avant / après | joyeuse, marche comique |
| `argent` | 💶 L'argent | les histoires vraies de l'argent | histoire vraie et absurde, l'échelle et les chiffres | épique, suspense |
| `psycho` | 🧠 Psychologie | les drôles de réflexes de notre cerveau | bonhommes et mèmes, vrai ou faux | joyeuse, mystère |
| `couple` | 💞 Couple et relations | les faits étonnants de l'amour, avec légèreté | vrai ou faux, conversation SMS, l'origine des expressions | joyeuse, nostalgie |
| `fabrique` | 🏭 Comment c'est fabriqué | comment naissent les objets de tous les jours | images réelles (l'usine), bonhommes et mèmes | joyeuse, épique |
| `compagnie` | 🐶 Animaux de compagnie | chats, chiens et autres : leurs drôles de comportements | « Pourquoi… », A contre B (chat contre chien) | joyeuse, marche comique |

### 🎬 Culture et loisirs

| id | nom | ce que c'est | formes qui marchent (`formats.md`, `styles.md`) | musique conseillée |
|---|---|---|---|---|
| `cinema` | 🎬 Cinéma et séries | les coulisses et les anecdotes des films et des séries | devine avec des émojis, quiz, bonhommes et mèmes | épique, suspense |
| `musique` | 🎵 Musique | les histoires derrière les chansons et les instruments | histoire vraie, quiz, devine avec des émojis | nostalgie, joyeuse |
| `jeuxvideo` | 🎮 Jeux vidéo | les secrets et l'histoire des jeux vidéo | histoire vraie et absurde, quiz, l'échelle et les chiffres | joyeuse, épique |
| `sport` | ⚽ Sport | les exploits, les records et les anecdotes du sport | histoire vraie, A contre B, l'échelle et les chiffres | épique, joyeuse |
| `mode` | 👗 Mode et beauté | d'où viennent nos vêtements et nos habitudes de beauté | avant / après, l'origine des expressions | joyeuse, nostalgie |
| `art` | 🖼️ Art et chefs-d'œuvre | les secrets cachés des tableaux et des sculptures | histoire vraie, images réelles (œuvres anciennes) | mystère, nostalgie |
| `livres` | 📚 Livres et auteurs | les auteurs et les histoires derrière les grands livres | histoire vraie, quiz, bonhommes et mèmes | mystère, nostalgie |
| `mythes` | 🔱 Mythologies | dieux, héros et monstres des mythes du monde | histoire vraie (« d'après le mythe »), A contre B | épique, mystère |
| `contes` | 🧚 Contes du monde | les contes et les légendes racontés partout sur la Terre | histoire à l'écran, carte animée, dessin animé | mystère, nostalgie |

### 💻 Technologie et business

| id | nom | ce que c'est | formes qui marchent (`formats.md`, `styles.md`) | musique conseillée |
|---|---|---|---|---|
| `techno` | ⚙️ Technologie et inventions | les inventions qui ont tout changé, et celles qui ont raté | histoire vraie et absurde, avant / après | joyeuse, épique |
| `marques` | 💰 Marques et business | les plus gros flops et les coups de génie des marques | histoire vraie et absurde | épique, marche comique |
| `internet` | 📱 Internet et réseaux sociaux | l'histoire et les dessous d'Internet et des réseaux | point de vue (« tu es en 1998 »), avant / après | joyeuse, marche comique |
| `voitures` | 🚗 Voitures et transports | voitures, trains et bateaux : l'histoire des transports | avant / après, A contre B | épique, nostalgie |
| `aviation` | ✈️ Avions et aviation | les avions, les pionniers et les records du ciel | histoire vraie, carte animée (un vol) | épique, nostalgie |

### 😂 Pour rire et s'étonner

| id | nom | ce que c'est | formes qui marchent (`formats.md`, `styles.md`) | musique conseillée |
|---|---|---|---|---|
| `humour` | 😂 Humour absurde | un délire complètement fou, avec un vrai fait caché dedans | délire + vrai fait | marche comique, joyeuse |
| `sketchs` | 🎭 Sketchs | deux personnages, une situation absurde, deux voix | sketch au téléphone | aucune ou très douce |
| `savais` | ⚡ Le saviez-vous ? | une anecdote en 15 à 25 secondes, pile pour faire réagir | histoire vraie courte | joyeuse |
| `records` | 🥇 Records et extrêmes | le plus grand, le plus rapide, le plus fou du monde | top 5, l'échelle et les chiffres | épique, joyeuse |
| `etsi` | 🌍 Et si… | un scénario impossible, expliqué pour de vrai | « Et si… » (compte à rebours) | suspense |
| `explique` | ✏️ Expliqué simplement | une grande question expliquée simplement, avec humour | surtout le style `bonhommes` | joyeuse, marche comique |

## Les sujets libres (« Mon sujet à moi »)

Si aucun des 52 ne lui convient, l'utilisateur écrit son sujet en quelques mots (« la pêche en mer », « les trains anciens »,
« le e-sport ») : 3 au plus, comptés dans les 8. Ils sont rangés à part dans l'état du compte : `sujets_libres` = [{id, texte}]
(texte nettoyé par le serveur : 60 caractères au plus, sans balise). Coché, un sujet libre est dans `categories` sous la forme
`"libre:<id>"`, et **chaque idée ou entrée du programme qui en parle porte `categorie` = `"libre:<id>"`**.
- **Comprends-le** comme l'utilisateur l'entend (le plus courant, le plus simple), dans son ton ; jamais un sens tordu.
- **Choisis toi-même les styles qui vont avec lui**, avec bon sens : la page n'estompe aucun style pour lui (sauf les
  styles sans sujet, qui n'en ont jamais) ; suis l'esprit de la table de `styles.md` (un sujet d'actualité ne va pas en
  avant / après, un sujet d'œuvres ne va pas en images réelles, une conversation SMS n'explique pas la science).
- **Les mêmes règles de sécurité que pour les 52** : œuvres protégées (s'il parle de films, de chansons, de jeux, de livres,
  de personnages : des dessins et des mots uniquement), jamais de conseil de santé, médical, psychologique ni pour
  investir, rien de sexuel ni d'humiliant, aucune moquerie d'un peuple ou d'une religion ; et la règle du sujet des 52 le
  plus proche s'il y en a une (« le e-sport » suit celle des jeux vidéo). **Un sujet libre qui parle de crimes, de tueurs en
  série, d'enquêtes ou de procès (« les tueurs en série », « les braquages célèbres ») n'est pas interdit** : il suit toutes
  les règles d'« Affaires criminelles » (ci-dessous), et tu lui dis en une phrase que ce sujet existe dans la liste.
- **Impossible à traiter honnêtement ou interdit** (violence montrée ou recherchée pour elle-même, contenu pour adultes, haine, conseils médicaux, drogues,
  armes, paris d'argent, une personne privée, un sujet où rien ne se vérifie) : ne fabrique rien dessus (aucune idée, aucune
  entrée du programme, aucun nom de chaîne tiré de lui). Dis-le gentiment, en une ou deux phrases, dans `bande_annonce.mot`
  (ou dans le mot de fin de la demande), sans faire la leçon, et propose les 2 ou 3 sujets les plus proches parmi les 52
  (« Je ne peux pas faire de vidéos sur les régimes, mais je peux te parler du corps humain ou de la cuisine »). Un sujet
  seulement très étroit (« les tracteurs de 1950 ») n'est pas interdit : élargis-le sans le trahir.

## Règles par catégorie

Pour tous :
- **Vérité partout** : même en humour absurde, le fait caché est vrai et vérifié ; le délire se voit comme un délire.
- **Aucun sujet ne permet un fait divers criminel récent** (moins de 50 ans, ou dont les proches des victimes vivent
  encore) : ni crime, ni meurtre, ni enlèvement, ni attentat, raconté ou évoqué, dans aucune thématique, **sauf
  « Affaires criminelles » (`crimes`), qui a ses règles à elle** (ci-dessous) ; un attentat, lui, ne se raconte jamais.
- **Jamais un sujet avec un style qui ne va pas avec lui** (table de `recettes/styles.md`), et jamais de thématique pour les
  styles sans sujet (`illusion`, `echappe`, `course`) : leurs règles (aucune histoire, aucune voix, le vainqueur jamais choisi)
  sont dans `recettes/styles.md`.
- Certains sujets ont une règle à eux (ci-dessous) : la page l'envoie avec la mise en route (`thematiques[].regle`) et le
  contrôleur la reçoit pour chaque vidéo de ce sujet (enfreinte = bloquant). Les mêmes phrases sont dans `app/choix.js`
  (`CLAP_REGLES_SUJET`).

Histoire et passé :
- **Mystères** : rien de morbide ni de sanglant, jamais de vraie victime récente ; « d'après la légende » pour ce qui n'est pas prouvé.
- **Peur** : les mêmes règles que Mystères (rien de morbide ni de sanglant, « d'après la légende » pour ce qui n'est pas prouvé).
- **Nostalgie** : des objets, des modes, des jeux et des émissions ; aucun logo ni personnage protégé dessiné à l'identique,
  aucun extrait de chanson ou de générique ; les dates vérifiées (un objet des années 90 ne date pas de 2003).
- **Vies extraordinaires** : des personnes réelles traitées avec respect, des faits vérifiés dans deux sources, rien
  d'humiliant, jamais de vie privée inventée ni de détail intime ; pas de personne vivante peu connue ; un visage réel ne se
  dessine pas en caricature moqueuse.
- **Antiquité, Moyen Âge** : distinguer ce qui est prouvé de ce que racontent les légendes (« d'après les récits ») ; les
  idées reçues célèbres (casques à cornes des Vikings, ceintures de chasteté) se corrigent, elles ne se répètent pas.
- **Politique et institutions** (`politique`, depuis 3.29, demandé par le propriétaire avec le style « Le décryptage ») :
  **un sujet à part, que le client coche lui-même.** Clap ne le coche jamais à sa place, ne le déduit jamais de sa phrase
  (même si elle parle d'une loi ou d'un vote), ne le propose jamais dans une mise en route ni dans les idées d'une chaîne
  qui ne l'a pas coché, et ne le prend jamais pour un style qui ne va avec aucun des sujets de la chaîne. Un sujet libre
  politique ne remplace pas cette case : dis gentiment au client de cocher « Politique et institutions ».
  - **Expliquer, jamais prendre parti** : comment marche une règle, ce qui s'est passé, avec les dates et les chiffres ;
    chaque camp décrit par ses actes publics et ses propres mots ; jamais un jugement, même par un mot (« enfin »,
    « hélas »), jamais un conseil de vote, rien sur une élection en cours (de l'ouverture de la campagne officielle au
    résultat), jamais qui a voté quoi dessiné en couleurs de partis.
  - **Chaque fait dans deux sources sérieuses** (le texte officiel, l'institution, la presse sérieuse) ; **chaque citation
    avec sa source et sa date**, à l'écran et dans `faits`.
  - **Les vrais visages** : seulement des personnes publiques dans leur rôle public, en vraies photos sous licence libre
    (Wikimédia Commons), la source écrite en bas de l'image ; jamais une photo retouchée, inventée ou détournée, jamais
    un visage moqué, jamais la vie privée.
- **Affaires criminelles** (`crimes`, depuis 2.98 : le propriétaire veut que Clap sache faire des chaînes sur les tueurs en
  série et les grandes affaires) : le genre « true crime » des plateformes, raconté comme une enquête.
  - **Les grandes affaires, celles que le public regarde déjà en masse** (depuis 3.17, `recettes/demande.md`) : toute affaire
    réelle **largement couverte par la presse sérieuse**, jugée ou non, y compris les disparitions jamais résolues. Chaque
    fait vérifié dans **au moins deux sources sérieuses** (presse reconnue, archives, livres d'enquête, décisions de
    justice) ; ce qui n'est pas prouvé s'écrit « selon l'enquête », « selon la presse » ou disparaît.
  - **Jugée** : « condamné pour… », « reconnu coupable de… », avec la décision.
  - **Pas jugée, ou auteur mort avant son procès** : **la présomption d'innocence** (article 9-1 du Code civil). Personne
    n'est présenté comme coupable : « soupçonné de », « mis en cause », « mis en examen », « selon l'enquête », « selon la
    presse », et ce que la justice a établi ou non (« il est mort avant d'être jugé », « l'enquête est toujours en
    cours »). Jamais une hypothèse donnée comme un fait, jamais une accusation dans le titre ou l'accroche.
  - **Aucune spéculation sur une personne vivante qui n'est pas mise en cause** (un proche, un témoin, une personnalité
    citée dans un dossier) : on ne la nomme pas, ou seulement pour ce que la justice ou la presse sérieuse ont établi.
  - **Ce qu'on raconte** : l'enquête, les indices, les erreurs, la traque, le procès, ce que l'affaire a changé (une loi, une
    méthode de la police). **Jamais de sang, de détail morbide ni de violence décrite** : le crime se dit en une phrase
    sobre (« il a tué six personnes entre 1987 et 1990 »), jamais comment ; **aucun détail sexuel**, surtout quand des
    mineurs sont victimes : le fait se dit sobrement, une fois (« des enfants ont été enlevés et abusés »), jamais
    décrit ; aucun corps, aucune arme ni scène de crime
    dessinés ; aucune photo réelle d'une victime ni d'un lieu de crime (un dessin neutre, une carte, des objets d'enquête :
    une loupe, un dossier, une empreinte).
  - **Le vrai visage du condamné** (depuis 3.17, décision du propriétaire : les vidéos courtes qui font des millions de vues
    sur ces affaires montrent le vrai visage de l'accusé) : **permis, et conseillé quand c'est la pièce la plus forte**, pour
    une personne **condamnée définitivement** pour les faits racontés (ou qui a plaidé coupable et a été condamnée), avec
    **une image libre** : la photo d'identité judiciaire ou le portrait-robot publiés par la police, une photo du domaine
    public ou sous licence libre (Wikimédia Commons : `outils/medias.py --commons`, ses crédits dans la description), et
    rien d'autre. Montrée en document d'enquête (la fiche, le portrait-robot à côté de la vraie photo, le tampon
    « CONDAMNÉ »), jamais retouchée pour la rendre ridicule ou effrayante. **Toujours interdits** : le visage d'une
    victime, d'un proche, d'un témoin ou d'un mineur ; celui d'une personne qui n'est pas jugée, qui a été acquittée ou
    dont la condamnation n'est pas définitive (présomption d'innocence) ; une personne pas encore jugée menottée ou
    entravée (interdit par la loi en France) ; une photo ou un extrait de télévision, de presse ou d'agence (protégés :
    la plateforme bloque la vidéo ou lui retire ses revenus) ; une image générée ou redessinée qui ferait croire à une
    vraie photo. La photo prise à son arrestation, avant le procès, se montre une fois la condamnation définitive. Les
    enquêteurs, juges et avocats : seulement s'ils se sont exprimés en public sur l'affaire, avec une
    image libre.
  - **Jamais un criminel présenté en héros, en génie ni en modèle** : pas de surnom glorieux en titre, pas de « record »,
    pas de classement des « pires » ou des « plus forts » (un top 5 ne classe que des enquêtes : les plus ingénieuses, les
    indices les plus incroyables).
  - **Les victimes** : jamais moquées, ni elles ni leurs proches, dans aucun ton (même « très décalé ») ; **jamais le nom
    d'une victime d'une affaire de moins de 50 ans** (« une jeune femme de 22 ans »), sauf s'il est indispensable et déjà
    public partout (une disparition dont le nom est l'affaire elle-même) ; l'histoire suit l'enquête, jamais la souffrance
    d'un enfant. Aucun attentat ni tuerie de masse.
  - Le ton : grave, captivant, respectueux ; la musique `mystere` ou `suspense` (jamais `comique` ni `joyeuse`). Les styles
    qui font rire ou peur ne vont pas avec ce sujet (table de `styles.md`). YouTube et TikTok acceptent ce genre tant que
    rien n'est choquant : c'est ce qui garde la vidéo visible et payée.
- **Grandes batailles** : raconter sans glorifier la violence : les ruses, les retournements, la vie des soldats, les
  conséquences ; rien de sanglant, aucun corps montré, aucune moquerie des victimes ni d'un peuple ; aucune guerre récente
  (après 1950) ni aucun conflit en cours.

Sciences et nature :
- **Animaux, Animaux de compagnie** : comportements vérifiés (sources scientifiques), pas d'animal maltraité montré ;
  pour les animaux de compagnie, jamais de conseil de soin ni de santé (« demande à ton vétérinaire » si on en parle).
- **Le corps humain** : des curiosités vérifiées, jamais de conseil de santé ni de diagnostic, jamais de remède ; rien qui
  fasse peur sur sa propre santé ; rien de sexuellement explicite.
- **Volcans, météo** : aucune catastrophe récente traitée en humour ; les chiffres de victimes ne servent jamais d'accroche.
- **Dinosaures et préhistoire** : dire « d'après les fossiles » ou « les chercheurs pensent » quand ce n'est pas certain ;
  jamais un dinosaure de film dessiné à l'identique.
- **Plantes étranges** : jamais de conseil pour manger ou soigner avec une plante ; une plante toxique est dite toxique.

Le monde :
- **Pays et coutumes, Langues et mots** : aucune moquerie d'un peuple, d'une religion ni d'un accent ; une coutume se
  raconte avec curiosité, vérifiée sur place (sources du pays), jamais un cliché présenté comme une vérité.
- **Lois absurdes** : seulement des lois vérifiées (texte ou source sérieuse) ; beaucoup de « lois absurdes » qui circulent
  sont fausses : dis-le si c'est une légende.
- **Lieux insolites** : rien sur un lieu privé où l'on n'a pas le droit d'entrer présenté comme une visite à faire ; jamais
  d'encouragement à entrer dans un lieu dangereux ou abandonné.
- **Métiers insolites** : aucune moquerie d'un métier ni de ceux qui le font.

Vie quotidienne :
- **Astuces, expliqué, peur** : ces sujets ont leur style à eux (colonne « formes ») ; propose surtout celui-là, et
  d'autres seulement s'ils vont avec ce sujet (table de `recettes/styles.md`). Lis la recette du style dans
  `recettes/styles/<id>.md`.
- **L'argent** : des faits et des histoires vraies, jamais de conseil pour investir, jamais de promesse de gain, jamais de
  produit financier, de cryptomonnaie ou de pari mis en avant ; « ce n'est pas un conseil » ne suffit pas : on ne conseille
  pas, point.
- **Psychologie, Couple et relations** : des faits étonnants (études vérifiées), avec légèreté ; jamais de conseil médical
  ou psychologique, jamais de diagnostic (« tu es peut-être… »), rien de sexuellement explicite, aucune moquerie d'un
  trouble ni d'une personne.
- **Cuisine et aliments** : l'histoire et les secrets ; jamais de conseil de régime ni de santé ; une recette donnée est
  vérifiée.
- **Comment c'est fabriqué** : des procédés vérifiés (sources du fabricant ou sérieuses), jamais une marque dénigrée.

Culture et loisirs :
- **Cinéma et séries, Musique, Jeux vidéo, Livres et auteurs : œuvres protégées.** Jamais d'image, d'extrait, de musique,
  de logo ni de personnage protégés par des droits ; **des dessins faits par Clap et des mots uniquement**, jamais d'images
  réelles tirées des œuvres (ni affiche, ni capture, ni pochette, ni couverture, ni photo de tournage). Pas de recherche
  Pixabay pour ces sujets ; les styles en images réelles ne vont pas avec eux (table de `styles.md`) ; dans un top 5, un
  « Tu préfères… ? » ou un A contre B, seulement des émojis ou des dessins. Un personnage se nomme, il ne se dessine pas à
  l'identique (une silhouette évoquée, jamais sa tenue ni son visage). Pour la musique : jamais un extrait de la chanson dont
  on parle, ni ses paroles au-delà de quelques mots, et la musique de la vidéo reste celle du kit. Devine avec des émojis :
  jamais le titre écrit avant la réponse.
- **Sport** : jamais de logo de club, de compétition ni d'équipementier ; aucune moquerie d'un sportif ; les records
  vérifiés à la date du jour.
- **Mode et beauté** : leur histoire ; jamais de conseil de beauté ou de santé, aucune moquerie d'un corps.
- **Art et chefs-d'œuvre** : seulement des œuvres anciennes, libres de droits (artiste mort depuis plus de 70 ans) en images
  réelles ; une œuvre récente se raconte en mots et en dessins, jamais reproduite.
- **Mythologies, Contes du monde** : « d'après le mythe », « d'après le conte » ; aucune moquerie d'une religion vivante ;
  les versions anciennes, pas celles des films (jamais un personnage de dessin animé reproduit).

Technologie et business :
- **Marques** : des faits publics et vérifiés, aucune moquerie méchante contre une personne ; pas de logo réel dessiné (seule exception, style `chaquepays` : le vrai logo, détouré avec `outils/autocollant.py`, jamais redessiné ni modifié, pour montrer la marque dont parle la voix).
- **Technologie, Internet, Voitures, Avions** : pas de logo réel dessiné ; aucun accident récent ; jamais de conseil d'achat ;
  pour Internet, aucune personne ordinaire devenue célèbre malgré elle, aucun harcèlement raconté en humour.

Pour rire et s'étonner :
- **Le saviez-vous ?** : une seule anecdote, l'accroche dans la première seconde, la chute avant 25 secondes.
- **Records et extrêmes** : record vérifié (source officielle) et daté ; jamais d'incitation à le battre s'il est dangereux.
- **Sketchs** : voir « Les sketchs » dans `CLAUDE.md` (deux voix, par morceaux de 7 répliques).

## Le ton de la chaîne (`ton_chaine`)

- `tout_public` (😇 Tout public) : aucun gros mot, aucune allusion ; drôle et malin, regardable en famille.
- `piquant` (😏 Un peu piquant) : taquin, quelques allusions légères, jamais vulgaire.
- `decale` (🤪 Très décalé) : gros mots permis, humour gênant assumé ; **jamais rien de sexuellement explicite**, rien
  d'humiliant pour une personne réelle, aucune moquerie sur les victimes d'un drame.
Le ton de la chaîne s’applique aux 3 accroches et au texte : une accroche drôle est plus ou moins osée selon lui.
