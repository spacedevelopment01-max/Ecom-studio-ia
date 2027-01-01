# Les sujets et le ton de la chaîne

Le client choisit ses sujets (`categories` dans l'état du compte ; la page les appelle « thématiques ») et son ton (`ton_chaine`). Un **sujet** dit de quoi parle la vidéo ; sa forme, c'est le **style** (`recettes/styles.md`).

- **Tout ce que tu proposes reste dans ses sujets**, en les alternant : noms de chaîne, idées, programme, tendances. Chaque idée et chaque entrée du programme porte sa `categorie` (l'identifiant ci-dessous ; null pour `illusion`, `echappe`, `course`, `descente`, `decoupe` et `combat`, qui n'ont pas de sujet) et un style qui va avec elle.
- Une chaîne choisit ses sujets, **8 au plus**. Sans sujet choisi : un mélange varié, et dis-lui en une phrase qu'il peut les choisir dans Coulisses › Ta chaîne.
- **Un seul sujet t'intéresse ?** `recettes/categories/<sujet>.md` donne sa ligne, où chercher sa pépite et sa règle (`recettes/categories/libre.md` pour un sujet libre).

## Les 52 sujets, en 7 familles

### 📜 Histoire et passé

| id | nom | ce que c'est | formes qui marchent | musique composée |
|---|---|---|---|---|
| `histoire` | 📜 Histoire vraie | les ratés, les morts absurdes, les secrets de l'Histoire | histoire vraie et absurde | `histoire`, `epique`, `comique` |
| `mysteres` | 🕵️ Mystères et légendes | énigmes jamais résolues, légendes qui font frissonner | histoire vraie, mystérieux | `mystere`, `suspense` |
| `peur` | 👻 Histoires qui font peur | légendes et faits étranges, ambiance sombre | surtout le style `peur`, histoire vraie | `peur`, `suspense` |
| `nostalgie` | 📼 Nostalgie | jouets, modes et objets des années 80, 90 et 2000 | avant / après, point de vue (« tu as 10 ans en 1995 »), devine avec des émojis | `nostalgie`, `joyeuse` |
| `vies` | 🌟 Vies extraordinaires | des destins hors du commun, racontés avec respect | histoire vraie, carte animée (un voyage) | `aventure`, `epique`, `nostalgie` |
| `antiquite` | 🏛️ Antiquité | Égypte, Rome, Grèce, Mayas : la vie il y a plus de 2 000 ans | histoire vraie et absurde, point de vue, A contre B | `histoire`, `epique` |
| `moyenage` | 🏰 Moyen Âge | châteaux, chevaliers et la vraie vie de tous les jours | histoire vraie et absurde, point de vue, l'origine des expressions | `histoire`, `comique` |
| `batailles` | 🛡️ Grandes batailles | les ruses et les retournements des grandes batailles | histoire vraie, carte animée | `epique`, `suspense` |
| `crimes` | 🔍 Affaires criminelles | les grandes affaires : l'enquête, les indices, le procès, les disparitions | histoire vraie (dessin animé, histoire à l'écran, présentateur), point de vue (« tu es l'enquêteur »), carte animée (la traque), quiz | `mystere`, `suspense` |

### 🔬 Sciences et nature

| id | nom | ce que c'est | formes qui marchent | musique composée |
|---|---|---|---|---|
| `science` | 🔬 Science étonnante | les faits scientifiques qui font dire « non ?! » | « Pourquoi… », histoire vraie | `science`, `joyeuse` |
| `espace` | 🚀 Espace et univers | planètes, étoiles et records de l'univers | l'échelle et les chiffres, « Et si… », point de vue | `reveuse`, `science`, `epique` |
| `animaux` | 🐾 Animaux incroyables | les bêtes les plus bizarres et leurs super-pouvoirs | histoire vraie, « Pourquoi… » | `joyeuse`, `comique`, `aventure` |
| `corps` | 🧬 Le corps humain | les curiosités vérifiées de notre corps | « Pourquoi… », bonhommes et mèmes, l'échelle et les chiffres | `science`, `joyeuse` |
| `volcans` | 🌋 Volcans, météo et phénomènes | volcans, orages, tornades : la Terre qui gronde | histoire vraie, carte animée, « Et si… » | `suspense`, `epique` |
| `oceans` | 🌊 Océans et fonds marins | les créatures et les secrets des grands fonds | l'échelle et les chiffres (la descente), histoire vraie | `mystere`, `reveuse` |
| `dinos` | 🦖 Dinosaures et préhistoire | dinosaures, mammouths et premiers humains | A contre B, l'échelle et les chiffres, « Et si… » | `aventure`, `epique` |
| `plantes` | 🌵 Plantes étranges | les plantes qui mangent, piquent, bougent ou sentent mauvais | top 5, « Pourquoi… » | `mystere`, `joyeuse` |

### 🌎 Le monde

| id | nom | ce que c'est | formes qui marchent | musique composée |
|---|---|---|---|---|
| `pays` | 🎎 Pays et coutumes | les coutumes étonnantes des pays du monde | carte animée, vrai ou faux, top 5 | `joyeuse`, `aventure` |
| `lois` | ⚖️ Lois absurdes | les lois les plus étranges, vraies et vérifiées | vrai ou faux, carte animée, top 5 | `comique`, `joyeuse` |
| `politique` | 🗳️ Politique et institutions | comment marchent les votes, les lois et le pouvoir, sans prendre parti | le décryptage, le graphique animé, vrai ou faux, quiz | `suspense`, `histoire` |
| `langues` | 🔤 Langues et mots | d'où viennent nos mots, et les langues étonnantes | l'origine des expressions, carte animée | `joyeuse`, `histoire` |
| `villes` | 🏙️ Villes et architecture | les villes et les bâtiments les plus fous | avant / après, l'échelle et les chiffres | `epique`, `joyeuse` |
| `lieux` | 🧭 Lieux insolites | les endroits les plus étranges de la planète | carte animée, images réelles, top 5 | `mystere`, `aventure` |
| `metiers` | 🛠️ Métiers insolites | les métiers étonnants, d'hier et d'aujourd'hui | point de vue (« tu es… en 1890 »), avant / après | `joyeuse`, `nostalgie` |

### 🏠 Vie quotidienne

| id | nom | ce que c'est | formes qui marchent | musique composée |
|---|---|---|---|---|
| `pourquoi` | 🤔 Pourquoi… | le corps et le quotidien : les questions qu'on n'ose pas poser | « Pourquoi… » | `joyeuse`, `comique` |
| `astuces` | 💡 Astuces du quotidien | une astuce vraie et vérifiée, montrée pas à pas | surtout le style `astuce` | `joyeuse`, `energique` |
| `cuisine` | 🍳 Cuisine et aliments | l'histoire et les secrets de ce qu'on mange | histoire vraie, carte animée (d'où ça vient), avant / après | `joyeuse`, `douce` |
| `argent` | 💶 L'argent | les histoires vraies de l'argent | histoire vraie et absurde, l'échelle et les chiffres | `epique`, `suspense` |
| `psycho` | 🧠 Psychologie | les drôles de réflexes de notre cerveau | les personnages blancs (une émotion vécue), bonhommes et mèmes, vrai ou faux | `joyeuse`, `mystere`, `nostalgie` |
| `couple` | 💞 Couple et relations | les faits étonnants de l'amour, avec légèreté | les personnages blancs (une scène à deux), vrai ou faux, conversation SMS, l'origine des expressions | `douce`, `joyeuse`, `triste` |
| `fabrique` | 🏭 Comment c'est fabriqué | comment naissent les objets de tous les jours | images réelles (l'usine), bonhommes et mèmes | `energique`, `science` |
| `compagnie` | 🐶 Animaux de compagnie | chats, chiens et autres : leurs drôles de comportements | « Pourquoi… », A contre B (chat contre chien) | `joyeuse`, `comique` |

### 🎬 Culture et loisirs

| id | nom | ce que c'est | formes qui marchent | musique composée |
|---|---|---|---|---|
| `cinema` | 🎬 Cinéma et séries | les coulisses et les anecdotes des films et des séries | devine avec des émojis, quiz, bonhommes et mèmes | `epique`, `suspense` |
| `musique` | 🎵 Musique | les histoires derrière les chansons et les instruments | histoire vraie, quiz, devine avec des émojis | `nostalgie`, `energique` |
| `jeuxvideo` | 🎮 Jeux vidéo | les secrets et l'histoire des jeux vidéo | histoire vraie et absurde, quiz, l'échelle et les chiffres | `jeu`, `energique` |
| `sport` | ⚽ Sport | les exploits, les records et les anecdotes du sport | histoire vraie, A contre B, l'échelle et les chiffres | `energique`, `epique` |
| `mode` | 👗 Mode et beauté | d'où viennent nos vêtements et nos habitudes de beauté | avant / après, l'origine des expressions | `joyeuse`, `energique` |
| `art` | 🖼️ Art et chefs-d'œuvre | les secrets cachés des tableaux et des sculptures | histoire vraie, images réelles (œuvres anciennes) | `reveuse`, `nostalgie` |
| `livres` | 📚 Livres et auteurs | les auteurs et les histoires derrière les grands livres | histoire vraie, quiz, bonhommes et mèmes | `reveuse`, `mystere` |
| `mythes` | 🔱 Mythologies | dieux, héros et monstres des mythes du monde | histoire vraie (« d'après le mythe »), A contre B | `epique`, `mystere` |
| `contes` | 🧚 Contes du monde | les contes et les légendes racontés partout sur la Terre | histoire à l'écran, carte animée, dessin animé | `reveuse`, `mystere` |

### 💻 Technologie et business

| id | nom | ce que c'est | formes qui marchent | musique composée |
|---|---|---|---|---|
| `techno` | ⚙️ Technologie et inventions | les inventions qui ont tout changé, et celles qui ont raté | histoire vraie et absurde, avant / après | `energique`, `science` |
| `marques` | 💰 Marques et business | les plus gros flops et les coups de génie des marques | histoire vraie et absurde | `energique`, `comique` |
| `internet` | 📱 Internet et réseaux sociaux | l'histoire et les dessous d'Internet et des réseaux | point de vue (« tu es en 1998 »), avant / après | `energique`, `joyeuse` |
| `voitures` | 🚗 Voitures et transports | voitures, trains et bateaux : l'histoire des transports | avant / après, A contre B | `energique`, `epique` |
| `aviation` | ✈️ Avions et aviation | les avions, les pionniers et les records du ciel | histoire vraie, carte animée (un vol) | `aventure`, `epique` |

### 😂 Pour rire et s'étonner

| id | nom | ce que c'est | formes qui marchent | musique composée |
|---|---|---|---|---|
| `humour` | 😂 Humour absurde | un délire complètement fou, avec un vrai fait caché dedans | délire + vrai fait | `comique`, `joyeuse` |
| `sketchs` | 🎭 Sketchs | deux personnages, une situation absurde, deux voix | sketch au téléphone | aucune, ou `comique` très basse |
| `savais` | ⚡ Le saviez-vous ? | une anecdote en 15 à 25 secondes, pile pour faire réagir | histoire vraie courte | `joyeuse`, `science` |
| `records` | 🥇 Records et extrêmes | le plus grand, le plus rapide, le plus fou du monde | top 5, l'échelle et les chiffres | `epique`, `energique` |
| `etsi` | 🌍 Et si… | un scénario impossible, expliqué pour de vrai | « Et si… » (compte à rebours) | `suspense`, `science` |
| `explique` | ✏️ Expliqué simplement | une grande question expliquée simplement, avec humour | surtout le style `bonhommes` | `science`, `joyeuse` |

## Les sujets libres (« Mon sujet à moi »)

Si aucun des 52 ne lui convient, le client écrit le sien en quelques mots (« la pêche en mer », « les trains anciens ») : 3 au plus, comptés dans les 8, rangés dans `sujets_libres` = [{id, texte}]. Coché, il est dans `categories` sous la forme `"libre:<id>"`, et **chaque idée ou entrée du programme qui en parle porte `categorie` = `"libre:<id>"`**.
- **Comprends-le** comme le client l'entend (le plus courant, le plus simple), jamais dans un sens tordu, et **choisis toi-même les styles qui vont avec lui**, dans l'esprit de la table de `recettes/styles.md` (un sujet d'œuvres ne va pas en images réelles, une conversation SMS n'explique pas la science).
- **Les mêmes règles que pour les 52**, et la règle du sujet le plus proche s'il y en a une (« le e-sport » suit celle des jeux vidéo). **Un sujet libre qui parle de crimes, de tueurs en série, d'enquêtes ou de procès (« les braquages célèbres ») n'est pas interdit** : il suit toutes les règles de `crimes`, et tu dis au client en une phrase que ce sujet existe dans la liste. Un sujet libre politique ne remplace pas la case « Politique et institutions » : dis-lui gentiment de la cocher.
- **Impossible à traiter honnêtement ou interdit** (violence recherchée pour elle-même, contenu pour adultes, haine, conseils médicaux, drogues, armes, paris d'argent, une personne privée, un sujet où rien ne se vérifie) : ne fabrique rien dessus. Dis-le gentiment, en une ou deux phrases, sans faire la leçon, dans `bande_annonce.mot` (ou le mot de fin), et propose les 2 ou 3 sujets les plus proches parmi les 52 (« Je ne peux pas faire de vidéos sur les régimes, mais je peux te parler du corps humain ou de la cuisine »). Un sujet seulement très étroit (« les tracteurs de 1950 ») n'est pas interdit : élargis-le sans le trahir.

## Où chercher la pépite

Une pépite dans un sujet que tout le monde connaît accroche bien plus qu'une pépite dans un sujet dont personne n'a entendu parler : le public s'arrête sur un nom qu'il reconnaît, et reste pour le détail qu'il ne connaissait pas. Entre parenthèses, les leviers les plus naturels (`recettes/accroche.md`) ; ils doivent aussi aller avec le style.

- `histoire` : la mort, le raté ou le hasard le plus absurde, avec la conséquence énorme (`fin_dabord`, `renversement`).
- `mysteres` : le détail précis que personne n'explique (une heure, un objet, une distance). **Jamais l'explication dans l'accroche** (« neuf tonneaux vides ont peut-être fait fuir l'équipage » résout le mystère avant de l'ouvrir) : on ouvre sur ce qui ne colle pas (le navire intact, personne à bord), la piste arrive aux deux tiers comme un retournement, et la fin pose une vraie question qui divise (`curiosite`, `frisson`).
- `peur` : ce qui manque ou ne va pas, dit concrètement ; jamais la date d'abord (`frisson`).
- `nostalgie` : l'objet que tout le monde avait, et ce qu'on ne savait pas sur lui (`toi`, `renversement`).
- `vies` : le moment où le destin bascule, avec respect (`enjeu`, `fin_dabord`).
- `antiquite` : un geste de tous les jours de l'époque qui nous semble fou aujourd'hui (`toi`, `renversement`, `rire`).
- `moyenage` : l'idée reçue fausse sur le Moyen Âge, ou le quotidien surprenant (`renversement`).
- `batailles` : la ruse ou le retournement, jamais le sang (`enjeu`, `fin_dabord`).
- `crimes` : l'indice minuscule qui a tout fait basculer, ou le moment où l'enquête a failli tout rater, sobre, jamais morbide (`curiosite`, `enjeu`).
  - **Dans les 3 premières secondes, on sait de qui on parle** : le nom sous lequel le public connaît l'affaire (« l'affaire Grégory »), jamais « un homme » resté flou ni un surnom glorieux, et son ampleur dite sobrement. **Un nom d'affaire étranger ne dit rien au public français** (« le Zodiac ») : dis d'abord ce qu'il était, en mots d'ici (« le tueur qui narguait la police de San Francisco avec des lettres codées »), le surnom ensuite ou à l'écran, mais **toujours quelque part** : c'est sous ce nom que le public cherche l'affaire.
  - **Montre la menace avant la méthode** : dans les 3 à 5 premières secondes, l'ampleur se voit (une carte dont les points s'allument année après année, les dossiers qui s'empilent). **L'image 0 fait peur, sobrement** (le portrait-robot ou une archive libre, une silhouette dans la nuit, la pièce la plus forte en grand), dans des couleurs sombres, jamais un dessin doux et propre de cours d'école.
  - **La surprise la plus forte** (souvent : qui l'a vraiment livré) **est promise dès l'accroche, sans être dite** (« ce n'est pas lui qui s'est trahi » promet ; « ses cousins l'ont livré » raconte), et tenue avant les dernières secondes. Tout le reste est dit en clair : qui, quoi, où, quand, pourquoi c'était un mystère.
- `science` : le fait qui contredit l'intuition, avec une preuve (`renversement`, `impossible`).
- `espace` : un nombre rendu physique, ou ce qui se passerait pour toi là-bas (`vertige`, `toi`).
- `animaux` : le super-pouvoir réel, chiffré (`impossible`, `rire`).
- `corps` : ce que ton corps fait en ce moment sans que tu le saches, sans aucun conseil de santé (`toi`).
- `volcans` : la force chiffrée, ou le phénomène qui semble impossible (`vertige`, `impossible`).
- `oceans` : la créature ou la profondeur qui donne le vertige (`vertige`, `frisson`).
- `dinos` : la vraie taille ou la vraie allure, contre l'image qu'on en a (`renversement`, `vertige`).
- `plantes` : la plante qui fait une chose d'animal (`impossible`, `rire`).
- `pays` : la coutume qui choque chez nous et qui est normale là-bas (`renversement`, `toi`).
- `lois` : la loi vraie la plus absurde, et la raison encore plus absurde (`rire`, `curiosite`).
- `politique` : le paradoxe d'une règle que tout le monde a entendue sans savoir comment elle marche (« une loi adoptée sans vote »), sans jamais prendre parti (`curiosite`, `renversement`, `toi`).
- `langues` : le mot de tous les jours et son origine inattendue (`toi`, `renversement`).
- `villes` : le bâtiment ou la ville qui défie la logique, avec un chiffre (`impossible`, `vertige`).
- `lieux` : l'endroit qui ne devrait pas exister (`impossible`, `frisson`).
- `metiers` : le métier qu'on ne croirait pas réel, ou son salaire, ou sa galère (`rire`, `toi`).
- `pourquoi` : la question qu'on n'ose pas poser, dite crûment, sans vulgarité gratuite (`toi`, `curiosite`, `alerte`).
- `astuces` : le problème connu de tous et le résultat vrai, chiffré ; ou le geste de tous les jours qu'il ne faut jamais faire en même temps qu'un autre (`toi`, `satisfaction`, `alerte`).
- `cuisine` : l'aliment de tous les jours et son secret ou son origine (`toi`, `renversement`).
- `argent` : l'histoire vraie d'une fortune ou d'une ruine absurde, jamais un conseil (`enjeu`, `fin_dabord`).
- `psycho` : le réflexe du cerveau qu'il peut tester sur lui tout de suite, sans aucun diagnostic (`toi`, `orgueil`).
- `couple` : le fait étonnant de l'amour, avec légèreté (`toi`, `rire`).
- `fabrique` : l'objet de tous les jours et l'étape de fabrication qu'on n'imagine pas (`curiosite`, `satisfaction`).
- `compagnie` : le comportement de son animal qu'il voit tous les jours et ne comprend pas (`toi`, `rire`).
- `cinema` : l'accident de tournage ou le secret qui a changé le film (`curiosite`, `fin_dabord`).
- `musique` : l'histoire derrière une chanson que tout le monde connaît (`curiosite`, `toi`).
- `jeuxvideo` : le bug, la contrainte ou le hasard devenu culte (`fin_dabord`, `renversement`).
- `sport` : l'exploit ou le raté le plus improbable, chiffré (`enjeu`, `vertige`).
- `mode` : l'habitude de beauté d'aujourd'hui et son origine qui choque (`renversement`, `toi`).
- `art` : le détail caché dans un tableau ancien (`curiosite`).
- `livres` : l'auteur et la contrainte ou le hasard derrière le livre (`curiosite`, `fin_dabord`).
- `mythes` : le monstre ou le dieu le plus étrange, raconté « d'après le mythe » (`impossible`, `frisson`).
- `contes` : la version d'origine, plus sombre ou plus drôle que celle qu'on connaît (`renversement`).
- `techno` : l'invention née d'un raté, ou le raté d'une invention (`fin_dabord`, `rire`).
- `marques` : le flop ou le coup de génie, chiffré (`fin_dabord`, `enjeu`).
- `internet` : la première fois de quelque chose qu'on fait tous les jours (`toi`, `renversement`).
- `voitures` : le record ou l'idée folle des transports (`vertige`, `impossible`).
- `aviation` : le vol ou le pionnier qui n'aurait pas dû survivre (`enjeu`, `fin_dabord`).
- `humour` : le délire se voit à l'image 0, et un vrai fait est caché dedans (`rire`).
- `sketchs` : la situation absurde est déjà installée à la première réplique (`rire`).
- `savais` : une seule anecdote, dite en une phrase, la pépite tout de suite (`renversement`, `curiosite`).
- `records` : le record rendu physique, comparé à toi (`vertige`, `toi`).
- `etsi` : le scénario impossible déjà à l'écran (`impossible`, `vertige`).
- `explique` : la grande question posée simplement, et la promesse de la comprendre en une minute (`toi`, `curiosite`).

Un sujet libre : cherche sa pépite de la même façon (le détail vrai qui fait dire « non ?! »).

## Les règles pour tous les sujets

- **Vérité partout** : même en humour absurde, le fait caché est vrai et vérifié ; le délire se voit comme un délire.
- **Aucun sujet ne permet un fait divers criminel récent** (moins de 50 ans, ou dont les proches des victimes vivent encore), raconté ou évoqué, **sauf « Affaires criminelles » (`crimes`), qui a ses règles à elle** ; un attentat, lui, ne se raconte jamais.
- **Jamais un sujet avec un style qui ne va pas avec lui** (table de `recettes/styles.md`).
- La règle d'un sujet est aussi donnée au contrôleur pour chaque vidéo : enfreinte, elle bloque la vidéo.

## Les règles, sujet par sujet

- `mysteres`, `peur` : rien de morbide ni de sanglant, jamais de vraie victime récente ; « d'après la légende » pour ce qui n'est pas prouvé.
- `nostalgie` : des objets, des modes, des jeux et des émissions ; aucun logo ni personnage protégé dessiné à l'identique, aucun extrait de chanson ou de générique ; les dates vérifiées (un objet des années 90 ne date pas de 2003).
- `vies` : des personnes réelles traitées avec respect, des faits vérifiés dans deux sources, rien d'humiliant, jamais de vie privée inventée ni de détail intime ; pas de personne vivante peu connue ; un visage réel ne se dessine pas en caricature moqueuse.
- `antiquite`, `moyenage` : distinguer ce qui est prouvé de ce que racontent les légendes (« d'après les récits ») ; les idées reçues célèbres (casques à cornes des Vikings, ceintures de chasteté) se corrigent, elles ne se répètent pas.
- `politique` : **un sujet à part, que le client coche lui-même.** Clap ne le coche jamais à sa place, ne le déduit jamais de sa phrase (même si elle parle d'une loi ou d'un vote), ne le propose jamais dans une mise en route ni dans les idées d'une chaîne qui ne l'a pas coché, et ne le prend jamais pour un style qui ne va avec aucun des sujets de la chaîne.
  - **Expliquer, jamais prendre parti** : comment marche une règle, ce qui s'est passé, avec les dates et les chiffres ; chaque camp décrit par ses actes publics et ses propres mots ; jamais un jugement, même par un mot (« enfin », « hélas »), jamais un conseil de vote, rien sur une élection en cours (de l'ouverture de la campagne officielle au résultat), jamais qui a voté quoi dessiné en couleurs de partis.
  - **Chaque fait dans deux sources sérieuses** (le texte officiel, l'institution, la presse sérieuse) ; **chaque citation avec sa source et sa date**, à l'écran et dans `faits`.
  - **Les vrais visages** : seulement des personnes publiques dans leur rôle public, en vraies photos sous licence libre (Wikimédia Commons), la source écrite en bas de l'image ; jamais une photo retouchée, inventée ou détournée, jamais un visage moqué, jamais la vie privée.
- `crimes` : le genre « true crime » des plateformes, raconté comme une enquête.
  - **Les grandes affaires, celles que le public regarde déjà en masse** : toute affaire réelle **largement couverte par la presse sérieuse**, jugée ou non, y compris les disparitions jamais résolues. Chaque fait vérifié dans **au moins deux sources sérieuses** (presse reconnue, archives, livres d'enquête, décisions de justice) ; ce qui n'est pas prouvé s'écrit « selon l'enquête », « selon la presse » ou disparaît.
  - **Jugée** : « condamné pour… », « reconnu coupable de… », avec la décision.
  - **Pas jugée, ou auteur mort avant son procès** : **la présomption d'innocence** (article 9-1 du Code civil). Personne n'est présenté comme coupable : « soupçonné de », « mis en cause », « mis en examen », « selon l'enquête », et ce que la justice a établi ou non (« il est mort avant d'être jugé », « l'enquête est toujours en cours »). Jamais une hypothèse donnée comme un fait, jamais une accusation dans le titre ou l'accroche.
  - **Aucune spéculation sur une personne vivante qui n'est pas mise en cause** (un proche, un témoin, une personnalité citée dans un dossier) : on ne la nomme pas, ou seulement pour ce que la justice ou la presse sérieuse ont établi.
  - **Ce qu'on raconte** : l'enquête, les indices, les erreurs, la traque, le procès, ce que l'affaire a changé. **Jamais de sang, de détail morbide ni de violence décrite** : le crime se dit en une phrase sobre (« il a tué six personnes entre 1987 et 1990 »), jamais comment ; **aucun détail sexuel**, surtout quand des mineurs sont victimes : le fait se dit sobrement, une fois, jamais décrit ; aucun corps, aucune arme ni scène de crime dessinés ; aucune photo réelle d'une victime ni d'un lieu de crime (un dessin neutre, une carte, des objets d'enquête : une loupe, un dossier, une empreinte).
  - **Le vrai visage du condamné** (décision du propriétaire) : **permis, et conseillé quand c'est la pièce la plus forte**, pour une personne **condamnée définitivement** pour les faits racontés (ou qui a plaidé coupable et a été condamnée), avec **une image libre** : la photo d'identité judiciaire ou le portrait-robot publiés par la police, une photo du domaine public ou sous licence libre (Wikimédia Commons : `outils/medias.py --commons`, ses crédits dans la description), et rien d'autre. Montrée en document d'enquête (la fiche, le portrait-robot à côté de la vraie photo, le tampon « CONDAMNÉ »), jamais retouchée pour la rendre ridicule ou effrayante. La photo prise à son arrestation, avant le procès, se montre une fois la condamnation définitive. **Toujours interdits** : le visage d'une victime, d'un proche, d'un témoin ou d'un mineur ; celui d'une personne qui n'est pas jugée, qui a été acquittée ou dont la condamnation n'est pas définitive ; une personne pas encore jugée menottée ou entravée (interdit par la loi en France) ; une photo ou un extrait de télévision, de presse ou d'agence (protégés : la plateforme bloque la vidéo ou lui retire ses revenus) ; une image générée ou redessinée qui ferait croire à une vraie photo. Les enquêteurs, juges et avocats : seulement s'ils se sont exprimés en public sur l'affaire, avec une image libre.
  - **Jamais un criminel présenté en héros, en génie ni en modèle** : pas de surnom glorieux en titre, pas de « record », pas de classement des « pires » (un top 5 ne classe que des enquêtes : les plus ingénieuses, les indices les plus incroyables).
  - **Les victimes** : jamais moquées, ni elles ni leurs proches, dans aucun ton (même « très décalé ») ; **jamais le nom d'une victime d'une affaire de moins de 50 ans** (« une jeune femme de 22 ans »), sauf s'il est indispensable et déjà public partout (une disparition dont le nom est l'affaire elle-même) ; l'histoire suit l'enquête, jamais la souffrance d'un enfant. Aucun attentat ni tuerie de masse.
  - Le ton : grave, captivant, respectueux ; la musique `mystere` ou `suspense`, jamais `comique` ni `joyeuse`.
- `batailles` : raconter sans glorifier la violence : les ruses, les retournements, la vie des soldats, les conséquences ; rien de sanglant, aucun corps montré, aucune moquerie des victimes ni d'un peuple ; aucune guerre récente (après 1950) ni aucun conflit en cours.
- `animaux`, `compagnie` : des comportements vérifiés (sources scientifiques), pas d'animal maltraité montré ; pour les animaux de compagnie, jamais de conseil de soin ni de santé (« demande à ton vétérinaire » si on en parle).
- `corps` : des curiosités vérifiées, jamais de conseil de santé ni de diagnostic, jamais de remède ; rien qui fasse peur sur sa propre santé ; rien de sexuellement explicite.
- `volcans` : aucune catastrophe récente traitée en humour ; les chiffres de victimes ne servent jamais d'accroche.
- `dinos` : « d'après les fossiles » ou « les chercheurs pensent » quand ce n'est pas certain ; jamais un dinosaure de film dessiné à l'identique.
- `plantes` : jamais de conseil pour manger ou soigner avec une plante ; une plante toxique est dite toxique.
- `pays`, `langues` : aucune moquerie d'un peuple, d'une religion ni d'un accent ; une coutume se raconte avec curiosité, vérifiée sur place (sources du pays), jamais un cliché présenté comme une vérité.
- `lois` : seulement des lois vérifiées (texte ou source sérieuse) ; beaucoup de « lois absurdes » qui circulent sont fausses : dis-le si c'est une légende.
- `lieux` : rien sur un lieu privé où l'on n'a pas le droit d'entrer présenté comme une visite à faire ; jamais d'encouragement à entrer dans un lieu dangereux ou abandonné.
- `metiers` : aucune moquerie d'un métier ni de ceux qui le font.
- `argent` : des faits et des histoires vraies, jamais de conseil pour investir, jamais de promesse de gain, jamais de produit financier, de cryptomonnaie ou de pari mis en avant ; « ce n'est pas un conseil » ne suffit pas : on ne conseille pas, point.
- `psycho`, `couple` : des faits étonnants (études vérifiées), avec légèreté ; jamais de conseil médical ou psychologique, jamais de diagnostic (« tu es peut-être… »), rien de sexuellement explicite, aucune moquerie d'un trouble ni d'une personne.
- `cuisine` : l'histoire et les secrets ; jamais de conseil de régime ni de santé ; une recette donnée est vérifiée.
- `fabrique` : des procédés vérifiés (sources du fabricant ou sérieuses), jamais une marque dénigrée.
- `cinema`, `musique`, `jeuxvideo`, `livres` : **œuvres protégées.** Jamais d'image, d'extrait, de musique, de logo ni de personnage protégés par des droits ; **des dessins faits par Clap et des mots uniquement**, jamais d'images réelles tirées des œuvres (ni affiche, ni capture, ni pochette, ni couverture, ni photo de tournage), aucune recherche Pixabay. Dans un top 5, un « Tu préfères… ? » ou un A contre B, seulement des émojis ou des dessins. Un personnage se nomme, il ne se dessine pas à l'identique (une silhouette évoquée, jamais sa tenue ni son visage). Jamais un extrait de la chanson dont on parle, ni ses paroles au-delà de quelques mots. Devine avec des émojis : jamais le titre écrit avant la réponse.
- `sport` : jamais de logo de club, de compétition ni d'équipementier ; aucune moquerie d'un sportif ; les records vérifiés à la date du jour.
- `mode` : leur histoire ; jamais de conseil de beauté ou de santé, aucune moquerie d'un corps.
- `art` : seulement des œuvres anciennes, libres de droits (artiste mort depuis plus de 70 ans) en images réelles ; une œuvre récente se raconte en mots et en dessins, jamais reproduite.
- `mythes`, `contes` : « d'après le mythe », « d'après le conte » ; aucune moquerie d'une religion vivante ; les versions anciennes, pas celles des films (jamais un personnage de dessin animé reproduit).
- `marques` : des faits publics et vérifiés, aucune moquerie méchante contre une personne ; pas de logo réel dessiné (seule exception, style `chaquepays` : le vrai logo, détouré avec `outils/autocollant.py`, jamais redessiné ni modifié, pour montrer la marque dont parle la voix).
- `techno`, `internet`, `voitures`, `aviation` : pas de logo réel dessiné ; aucun accident récent ; jamais de conseil d'achat ; pour Internet, aucune personne ordinaire devenue célèbre malgré elle, aucun harcèlement raconté en humour.
- `savais` : une seule anecdote, l'accroche dans la première seconde, la chute avant 25 secondes.
- `records` : record vérifié (source officielle) et daté ; jamais d'incitation à le battre s'il est dangereux.
- `sketchs` : deux voix ou plus (« Les sketchs » dans tes consignes).

## Le ton de la chaîne (`ton_chaine`)

- `tout_public` (😇 Tout public) : aucun gros mot, aucune allusion ; drôle et malin, regardable en famille.
- `piquant` (😏 Un peu piquant) : taquin, quelques allusions légères, jamais vulgaire.
- `decale` (🤪 Très décalé) : gros mots permis, humour gênant assumé ; **jamais rien de sexuellement explicite**, rien d'humiliant pour une personne réelle, aucune moquerie sur les victimes d'un drame.

Le ton de la chaîne s'applique aux 3 accroches et au texte : une accroche drôle est plus ou moins osée selon lui.
