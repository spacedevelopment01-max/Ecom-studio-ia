# Les styles de vidéo : lequel prendre, et pour quel sujet

Un **style** est une forme : à quoi ressemble la vidéo. Une **thématique** (`categorie`, voir `recettes/categories.md`) est un sujet : de quoi elle parle. Cette recette sert à **choisir** (idées, programme, mise en route). Pour écrire et monter une vidéo, sa fiche dit tout : `recettes/styles/<id>.md`.

Le client a choisi des `styles` : propose surtout ceux-là, en les alternant (jamais le même deux fois de suite quand il en a plusieurs).

## Les 38 styles

| id | nom | ce qu'on voit | à savoir |
|---|---|---|---|
| `dessin` | 🎨 Dessin animé | des personnages dessinés jouent l'histoire |  |
| `reel` | 🎞 Images réelles | la voix sur de vraies vidéos et photos libres | clé Pixabay |
| `quiz` | ❓ Quiz et défis | 3 à 5 questions, compte à rebours, réponse | jeu |
| `histoire_ecran` | 📖 Histoire à l'écran | la phrase en gros au milieu, sur une vidéo apaisante | clé Pixabay |
| `sms` | 💬 Conversation SMS | une histoire en messages, personnages inventés | à lire (sans voix), ou lue à deux voix si le client l'a choisi |
| `vraifaux` | ✅ Vrai ou faux ? | 3 à 5 affirmations étonnantes, la réponse après 3 s | jeu |
| `top` | 🏆 Top 5 | du 5 au 1, le meilleur gardé pour la fin | clé Pixabay |
| `chiffres` | 📏 L'échelle et les chiffres | des nombres qui montent, des barres, des tailles comparées |  |
| `carte` | 🗺 Carte animée | une histoire sur une carte du monde qui bouge |  |
| `avantapres` | ⏳ Avant / Après | deux époques, l'une au-dessus de l'autre | clé Pixabay |
| `expression` | 🗣 L'origine des expressions | la fiche de l'expression, puis son histoire en images | clé Pixabay |
| `pov` | 👀 POV | « tu es… », à la première personne, sur de vraies images | clé Pixabay |
| `bonhommes` | ✏️ Bonhommes et mèmes | un bonhomme bâton explique avec humour, schémas et mèmes dessinés |  |
| `astuce` | 💡 L'astuce du quotidien | une astuce vraie, pas à pas, sans une main à l'écran |  |
| `etsi` | 🌍 Et si… ? | une question folle, une réponse scientifique vérifiée, en schémas animés |  |
| `peur` | 🌒 Histoires qui font peur | légendes et faits étranges vérifiés, la nuit, dans la brume |  |
| `emojis` | 🤔 Devine avec des émojis | 4 à 6 devinettes en grands émojis, cases de lettres, réponse | jeu |
| `preferes` | 🔴 Tu préfères… ? | 3 à 5 dilemmes, l'écran coupé en deux couleurs | jeu |
| `duel` | ⚔️ A contre B | deux rivaux, 3 ou 4 critères vérifiés, le vainqueur ou « à toi de juger » |  |
| `echappe` | 🔵 La balle va-t-elle s'échapper ? | des balles dans des anneaux qui tournent, jusqu'à l'évasion | **sans voix**, sans sujet, calculé |
| `course` | 🏁 La course éliminatoire | des billes-drapeaux dans une arène qui cède, la dernière gagne | **sans voix**, sans sujet, calculé |
| `descente` | 🎲 La grande descente | on mise sur une couleur, un fruit ou un pays, puis tous dévalent un parcours d'obstacles | **sans voix**, sans sujet, calculé ; 6 coureurs, 8 décors, 3 règles |
| `fondhypnotique` | 🌀 Histoire sur fond hypnotique | l'histoire racontée en haut, une animation apaisante en bas |  |
| `illusion` | 👁 Illusions d'optique | un petit mobile de fil, de perles ou de carton tourne ; le défi : le voir tourner dans l'autre sens | **sans voix**, sans sujet, calculé |
| `presentateur` | 🧑‍🏫 Le présentateur | le personnage de la chaîne explique et montre les exemples au tableau | le personnage créé par le client |
| `intrus` | 🔍 Trouve l'intrus | une grille d'émojis tous pareils sauf un, ou deux scènes avec des différences | jeu |
| `objets` | 🗣 Les objets qui parlent | un objet de la maison raconte sa vie, avec humour et des faits vrais |  |
| `dessinvie` | ✍️ Le dessin qui prend vie | dans un vrai carnet, un crayon trace le dessin pendant la voix, un pinceau le colore, puis il sort de la page en relief et vit |  |
| `miniserie` | 🎬 La mini-série | une fiction en épisodes d'une minute qui coupe au pire moment | plusieurs voix ; les mêmes personnages à chaque épisode |
| `chaquepays` | 🌐 De chaque pays | on survole la vraie Terre, pays après pays, avec les vraies choses de chacun | `outils/carte.py --pays` |
| `cheztoi` | 📍 Et si c'était chez toi ? | un vrai morceau de terrain (une zone, une île, un pays) posé à sa vraie taille sur une ville connue, vue du ciel en relief | `outils/poser.py`, **avant d'écrire le texte** |
| `dossier` | 🗂 Le dossier d'enquête | une affaire vraie : carte, gravures et photos anciennes, notes à la machine, tampons |  |
| `decoupe` | 🔪 La découpe satisfaisante | dans une vraie cuisine, un fruit, un gâteau ou la Terre coupés de plus en plus fin, en milliers de morceaux | **sans voix**, sans sujet, calculé |
| `lepourquoi` | 🧐 Le pourquoi du quotidien | ce que tout le monde vit sans savoir pourquoi, expliqué étape par étape en icônes |  |
| `pixels` | 🧩 Devine l'image en pixels | une vraie photo coupée au couteau en carrés de plus en plus fins, sur une vraie table, la réponse à la fin | **sans voix**, calculé ; une vraie photo libre |
| `motion` | 📐 Le graphique animé | des formes, des mots, des chiffres et des graphiques qui bougent au rythme de la voix |  |
| `decryptage` | 🗃️ Le décryptage | une règle, une institution ou un grand événement expliqué comme un dossier, en noir et or : marbre, laiton, papier officiel, vrais bâtiments vus du ciel | images d'archives libres ; `outils/lieu.py` |
| `mannequins` | 🤍 Les personnages blancs | une histoire de couple, de famille ou d'émotion jouée par des personnages tout blancs et lisses, la nuit, dans des lieux éclairés par une seule lampe | sous-titres dessinés par le style ; jamais un conseil ni un diagnostic |
| `combat` | ⚔️ Le combat | deux géants de matière vivante (lave, glace, marbre, foudre…) s'affrontent comme au cinéma : coups, transformations, rayons, planète qui se fissure | **sans voix**, sans sujet, calculé ; 12 combattants, 8 lieux |

« Clé Pixabay » : sans la clé du client (gratuite, Coulisses › Argent et clés), ne propose pas ce style et dis-lui en une phrase où la coller. Les jeux partagent `recettes/jeux.md` ; les styles à vraies images, `recettes/images-reelles.md`.

## Quels sujets pour quel style

**Ne propose jamais une idée, un programme ou une vidéo qui marie un style et un sujet que cette table ne marie pas.** La page montre la même table : quand le client choisit un sujet, les styles qui ne vont pas avec lui s'estompent.

| style | sujets qui vont avec lui |
|---|---|
| `dessin` | `histoire`, `mysteres`, `peur`, `nostalgie`, `vies`, `antiquite`, `moyenage`, `batailles`, `crimes`, `science`, `espace`, `animaux`, `corps`, `volcans`, `oceans`, `dinos`, `plantes`, `pays`, `lois`, `langues`, `villes`, `lieux`, `metiers`, `pourquoi`, `cuisine`, `argent`, `psycho`, `couple`, `fabrique`, `compagnie`, `cinema`, `musique`, `jeuxvideo`, `sport`, `mode`, `art`, `livres`, `mythes`, `contes`, `techno`, `marques`, `internet`, `voitures`, `aviation`, `humour`, `sketchs`, `savais`, `records`, `etsi`, `explique`, `politique` (sans prendre parti) |
| `reel` | `histoire`, `mysteres`, `peur`, `nostalgie`, `vies`, `antiquite`, `moyenage`, `batailles`, `crimes`, `science`, `espace`, `animaux`, `corps`, `volcans`, `oceans`, `dinos`, `plantes`, `pays`, `lois`, `villes`, `lieux`, `metiers`, `pourquoi`, `cuisine`, `argent`, `psycho`, `couple`, `fabrique`, `compagnie`, `sport`, `mode`, `art`, `mythes`, `techno`, `marques`, `internet`, `voitures`, `aviation`, `humour`, `savais`, `records` |
| `quiz` | `histoire`, `mysteres`, `peur`, `nostalgie`, `vies`, `antiquite`, `moyenage`, `batailles`, `crimes`, `science`, `espace`, `animaux`, `corps`, `volcans`, `oceans`, `dinos`, `plantes`, `pays`, `lois`, `langues`, `villes`, `lieux`, `metiers`, `pourquoi`, `astuces`, `cuisine`, `argent`, `psycho`, `couple`, `fabrique`, `compagnie`, `cinema`, `musique`, `jeuxvideo`, `sport`, `mode`, `art`, `livres`, `mythes`, `contes`, `techno`, `marques`, `internet`, `voitures`, `aviation`, `humour`, `savais`, `records`, `politique` (sans prendre parti) |
| `histoire_ecran` | `histoire`, `mysteres`, `peur`, `nostalgie`, `vies`, `antiquite`, `moyenage`, `batailles`, `crimes`, `science`, `espace`, `animaux`, `oceans`, `dinos`, `lois`, `lieux`, `argent`, `psycho`, `couple`, `mythes`, `contes`, `techno`, `marques`, `aviation`, `humour`, `savais` |
| `sms` | `couple`, `humour`, `sketchs`, `peur`, `mysteres`, `mythes`, `contes`, `animaux`, `espace`, `moyenage`, `antiquite`, `nostalgie`, `metiers`, `cuisine`, `sport`, `internet`, `etsi` (toujours des personnages inventés, ou des dieux, des animaux, des objets et des astres qui se parlent : jamais un personnage d'œuvre protégée ni une personne réelle ; un fait réel glissé dans la conversation est vérifié comme partout) |
| `vraifaux` | `histoire`, `mysteres`, `peur`, `nostalgie`, `vies`, `antiquite`, `moyenage`, `batailles`, `crimes`, `science`, `espace`, `animaux`, `corps`, `volcans`, `oceans`, `dinos`, `plantes`, `pays`, `lois`, `langues`, `villes`, `lieux`, `metiers`, `pourquoi`, `astuces`, `cuisine`, `argent`, `psycho`, `couple`, `fabrique`, `compagnie`, `cinema`, `musique`, `jeuxvideo`, `sport`, `mode`, `art`, `livres`, `mythes`, `contes`, `techno`, `marques`, `internet`, `voitures`, `aviation`, `humour`, `savais`, `records`, `politique` (sans prendre parti) |
| `top` | `histoire`, `mysteres`, `peur`, `nostalgie`, `vies`, `antiquite`, `moyenage`, `batailles`, `crimes`, `science`, `espace`, `animaux`, `corps`, `volcans`, `oceans`, `dinos`, `plantes`, `pays`, `lois`, `langues`, `villes`, `lieux`, `metiers`, `astuces`, `cuisine`, `argent`, `psycho`, `couple`, `compagnie`, `cinema`, `musique`, `jeuxvideo`, `sport`, `mode`, `art`, `livres`, `mythes`, `techno`, `marques`, `internet`, `voitures`, `aviation`, `humour`, `savais`, `records` |
| `chiffres` | `histoire`, `antiquite`, `science`, `espace`, `animaux`, `corps`, `volcans`, `oceans`, `dinos`, `plantes`, `pays`, `langues`, `villes`, `pourquoi`, `cuisine`, `argent`, `fabrique`, `compagnie`, `cinema`, `musique`, `jeuxvideo`, `sport`, `techno`, `marques`, `internet`, `voitures`, `aviation`, `savais`, `records`, `etsi`, `politique` (sans prendre parti) |
| `carte` | `histoire`, `mysteres`, `peur`, `vies`, `antiquite`, `moyenage`, `batailles`, `crimes`, `science`, `animaux`, `volcans`, `oceans`, `dinos`, `pays`, `lois`, `langues`, `villes`, `lieux`, `cuisine`, `sport`, `mythes`, `contes`, `marques`, `internet`, `voitures`, `aviation`, `savais`, `records`, `etsi` |
| `avantapres` | `histoire`, `nostalgie`, `antiquite`, `moyenage`, `science`, `villes`, `lieux`, `metiers`, `astuces`, `cuisine`, `fabrique`, `sport`, `mode`, `art`, `techno`, `marques`, `internet`, `voitures`, `aviation` |
| `expression` | `histoire`, `antiquite`, `moyenage`, `langues`, `metiers`, `pourquoi`, `cuisine`, `argent`, `couple`, `compagnie`, `sport`, `mode`, `mythes`, `humour`, `savais` |
| `pov` | `histoire`, `mysteres`, `crimes`, `peur`, `nostalgie`, `antiquite`, `moyenage`, `science`, `espace`, `animaux`, `volcans`, `oceans`, `dinos`, `pays`, `villes`, `lieux`, `metiers`, `cuisine`, `compagnie`, `sport`, `mode`, `marques`, `internet`, `voitures`, `aviation`, `humour`, `etsi` |
| `bonhommes` | `histoire`, `nostalgie`, `vies`, `antiquite`, `moyenage`, `batailles`, `science`, `espace`, `animaux`, `corps`, `volcans`, `oceans`, `dinos`, `plantes`, `pays`, `lois`, `langues`, `villes`, `lieux`, `metiers`, `pourquoi`, `cuisine`, `argent`, `psycho`, `couple`, `fabrique`, `compagnie`, `cinema`, `musique`, `jeuxvideo`, `sport`, `mode`, `art`, `livres`, `mythes`, `contes`, `techno`, `marques`, `internet`, `voitures`, `aviation`, `humour`, `savais`, `records`, `etsi`, `explique` |
| `astuce` | `astuces` |
| `etsi` | `science`, `espace`, `volcans`, `oceans`, `dinos`, `corps` (jamais un conseil de santé), `animaux`, `plantes`, `villes`, `techno`, `pourquoi`, `etsi` |
| `peur` | `mysteres`, `peur`, `lieux`, `mythes`, `contes` |
| `emojis` | `histoire`, `mysteres`, `peur`, `nostalgie`, `antiquite`, `science`, `espace`, `animaux`, `oceans`, `dinos`, `pays`, `langues`, `villes`, `lieux`, `metiers`, `cuisine`, `compagnie`, `cinema`, `musique`, `jeuxvideo`, `sport`, `mode`, `art`, `livres`, `mythes`, `contes`, `techno`, `marques`, `internet`, `voitures`, `humour` |
| `preferes` | `histoire`, `mysteres`, `peur`, `nostalgie`, `antiquite`, `moyenage`, `science`, `espace`, `animaux`, `oceans`, `dinos`, `pays`, `villes`, `lieux`, `metiers`, `cuisine`, `argent`, `couple`, `compagnie`, `cinema`, `musique`, `jeuxvideo`, `sport`, `mode`, `livres`, `mythes`, `techno`, `marques`, `internet`, `voitures`, `aviation`, `humour`, `etsi` |
| `duel` | `histoire`, `mysteres`, `antiquite`, `science`, `espace`, `animaux`, `volcans`, `oceans`, `dinos`, `pays`, `langues`, `villes`, `cuisine`, `compagnie`, `cinema`, `musique`, `jeuxvideo`, `sport`, `mythes`, `techno`, `voitures`, `aviation`, `humour`, `savais`, `records` |
| `echappe` | **aucun** (pas besoin de thématique) |
| `course` | **aucun** (pas besoin de thématique) |
| `descente` | **aucun** (pas besoin de thématique) |
| `decoupe` | **aucun** (pas besoin de thématique) |
| `combat` | **aucun** (pas besoin de thématique) ; les deux noms peuvent parler de la chaîne (« Le réveil » contre « Le sommeil ») |
| `fondhypnotique` | `histoire`, `mysteres`, `nostalgie`, `vies`, `antiquite`, `moyenage`, `batailles`, `crimes`, `science`, `espace`, `animaux`, `corps`, `volcans`, `oceans`, `dinos`, `plantes`, `pays`, `lois`, `langues`, `villes`, `lieux`, `metiers`, `pourquoi`, `cuisine`, `argent`, `psycho`, `couple`, `fabrique`, `compagnie`, `cinema`, `musique`, `jeuxvideo`, `sport`, `mode`, `art`, `livres`, `mythes`, `contes`, `techno`, `marques`, `internet`, `voitures`, `aviation`, `humour`, `savais`, `records` |
| `illusion` | **aucun** (pas besoin de thématique) |
| `presentateur` | `histoire`, `nostalgie`, `vies`, `antiquite`, `moyenage`, `batailles`, `crimes`, `science`, `espace`, `animaux`, `corps`, `volcans`, `oceans`, `dinos`, `plantes`, `pays`, `lois`, `langues`, `villes`, `lieux`, `metiers`, `pourquoi`, `cuisine`, `argent`, `psycho`, `couple`, `fabrique`, `compagnie`, `cinema`, `musique`, `jeuxvideo`, `sport`, `mode`, `art`, `livres`, `mythes`, `contes`, `techno`, `marques`, `internet`, `voitures`, `aviation`, `humour`, `savais`, `records`, `etsi`, `explique`, `astuces`, `politique` (sans prendre parti) |
| `intrus` | `animaux`, `oceans`, `dinos`, `plantes`, `cuisine`, `espace`, `pays`, `sport`, `nostalgie`, `techno`, `voitures`, `aviation`, `humour`, `villes`, `lieux`, `metiers`, `compagnie`, `musique`, `jeuxvideo`, `cinema`, `mode`, `art`, `contes`, `mythes`, `savais`, `astuces` |
| `objets` | `histoire`, `nostalgie`, `metiers`, `pourquoi`, `astuces`, `cuisine`, `argent`, `fabrique`, `compagnie`, `mode`, `sport`, `musique`, `techno`, `internet`, `voitures`, `humour`, `sketchs`, `savais`, `records`, `explique` |
| `dessinvie` | `histoire`, `nostalgie`, `vies`, `antiquite`, `moyenage`, `science`, `espace`, `animaux`, `oceans`, `dinos`, `plantes`, `volcans`, `pays`, `villes`, `lieux`, `metiers`, `pourquoi`, `cuisine`, `fabrique`, `art`, `mythes`, `contes`, `savais`, `records`, `etsi` |
| `miniserie` | `humour`, `sketchs`, `mysteres`, `peur`, `couple`, `compagnie`, `contes`, `mythes`, `nostalgie`, `metiers`, `etsi`, `animaux`, `espace`, `dinos`, `moyenage`, `antiquite`, `cuisine`, `sport`, `internet`, `techno`, `aviation` (toujours une fiction, qui se voit comme telle : le sujet n'est que le décor, ex. une aventure dans l'espace ou au Moyen Âge ; jamais un fait vrai raconté comme une fiction, ni une fiction présentée comme vraie) |
| `chaquepays` | `pays`, `cuisine`, `marques`, `animaux`, `villes`, `lieux`, `langues`, `lois`, `argent`, `metiers`, `nostalgie`, `mythes`, `savais`, `records` |
| `cheztoi` | `etsi`, `villes`, `lieux`, `pays`, `science`, `volcans`, `oceans`, `espace`, `histoire`, `batailles`, `aviation`, `records`, `savais` |
| `dossier` | `mysteres`, `crimes`, `histoire`, `peur`, `mythes`, `contes`, `lieux`, `moyenage`, `batailles`, `vies`, `savais` |
| `lepourquoi` | `pourquoi`, `corps` (jamais un conseil de santé), `savais`, `science`, `animaux`, `compagnie`, `plantes`, `cuisine`, `fabrique`, `techno`, `mode`, `voitures`, `aviation`, `psycho` (jamais un conseil psychologique), `internet`, `sport`, `explique`, `langues`, `nostalgie` |
| `motion` | `science`, `espace`, `animaux`, `corps` (jamais un conseil de santé), `volcans`, `oceans`, `dinos`, `plantes`, `pays`, `langues`, `villes`, `histoire`, `lois`, `metiers`, `pourquoi`, `cuisine`, `argent` (jamais un conseil pour investir), `psycho` (jamais un conseil psychologique), `fabrique`, `compagnie`, `sport`, `techno`, `internet`, `voitures`, `aviation`, `savais`, `records`, `etsi`, `explique`, `politique` (sans prendre parti) |
| `decryptage` | `politique` (sans prendre parti ; seulement si le client l'a coché), `lois`, `histoire`, `explique`, `vies`, `pays`, `argent` (jamais un conseil pour investir), `villes`, `lieux`, `batailles`, `savais`, `records`, `sport`, `aviation`, `espace`, `compagnie` |
| `mannequins` | `couple` et `psycho` (ses deux vrais sujets : une scène, jamais un conseil ni un diagnostic), `nostalgie` (un parent, un enfant, un ami perdu de vue), `metiers` (l'épuisement, le collègue qu'on ne voit plus), `internet` (le téléphone entre nous), `sketchs` (une scène douce-amère), `contes` (une fable qui parle de nous), `explique` (une émotion expliquée, avec deux sources) |
| `pixels` | `animaux`, `compagnie`, `oceans`, `plantes`, `cuisine`, `lieux`, `villes`, `pays`, `voitures`, `aviation`, `espace`, `art` (seulement un tableau ancien du domaine public), `nostalgie`, `savais`, `humour` (la version décalée : une photo drôle et une chute) (toujours une vraie photo libre, jamais une personne, une marque ni un logo) |

## Quand ça ne va pas ensemble

- **Les styles sans sujet** (`illusion`, `echappe`, `course`, `descente`, `decoupe`, `combat`) : de l'animation pure, `categorie` = null. Ne leur cherche **jamais** de thématique : aucune histoire, aucune explication, juste l'animation et une accroche courte à l'écran. Une chaîne peut n'avoir que ces styles-là : son thème est alors la forme (« Illusions et défis pour les yeux », « Courses de billes »), et ses idées sont des défis, des règles, des équipes.
- **Le client a des styles qui ne vont avec aucun de ses sujets** (il l'a vu sur la page) : ne les marie pas. Prends chaque sujet avec un style qui lui va.
- **Une demande impose un style et un sujet qui ne vont pas ensemble** : garde le style (c'est la forme qu'il a voulue), prends un sujet qui va avec lui (aucun pour un style sans sujet) et dis-le en une phrase dans le mot de fin.
- **Œuvres protégées** (`cinema`, `musique`, `jeuxvideo`, `livres`) : jamais un style en images réelles ; dans `top`, `preferes`, `duel` et `fondhypnotique`, seulement des émojis ou des dessins, jamais une image tirée de l'œuvre.
- **Affaires criminelles** (`crimes`) : jamais un style qui fait rire ou peur, ni en émojis, en duel ou en « tu préfères ». **Politique** (`politique`, que le client coche lui-même) : seulement les styles qui expliquent.
- Un style ajouté par une nouveauté (comme `3d`) va avec les sujets que dit sa consigne.
