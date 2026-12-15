# Les styles de vidéo

Chaque vidéo a un `style` (l'identifiant ci-dessous). Le compte peut en préférer certains (`styles` dans son état) : propose
surtout ceux-là, en les alternant. Les formats sont des composants prêts à remplir, dans `moteur/src/formats/` :
`import {Quiz, Conversation, Media, …} from '../formats';` dans `plans.tsx`. **Exemple complet de chaque format :
`exemples/styles/vitrine.tsx`.** Tous les temps donnés aux composants sont ceux du plan (0 = début du plan).

| id | nom | ce que c'est | sous-titres (`config.json`) |
|---|---|---|---|
| `dessin` | 🎨 Dessin animé | le style historique de Clap (dessins SVG, voir `dessin.md`) | `bas` |
| `reel` | 🎞 Images réelles | la voix sur de vraies photos et vidéos libres de droits | `bas` |
| `quiz` | ❓ Quiz et défis | 3 à 4 questions de 6 à 8 s, compte à rebours, réponse | `bas` (ou `aucun`) |
| `histoire_ecran` | 📖 Histoire à l'écran | la phrase en gros au milieu, sur une vidéo apaisante | `centre` |
| `sms` | 💬 Conversation SMS | une histoire en messages, personnages inventés | `aucun` |
| `vraifaux` | ✅ Vrai ou faux ? | 3 à 5 affirmations étonnantes, la réponse après 3 s | `bas` (ou `aucun`) |
| `top` | 🏆 Top 5 | du 5 au 1, le numéro 1 gardé pour la fin | `bas` |
| `chiffres` | 📏 L'échelle et les chiffres | nombres qui montent, barres, tailles comparées | `bas` |
| `carte` | 🗺 Carte animée | une histoire sur une carte du monde qui bouge | `bas` |
| `avantapres` | ⏳ Avant / Après | deux époques l'une au-dessus de l'autre | `bas` |
| `expression` | 🗣 L'origine des expressions | la fiche de l'expression, puis son histoire en images | `bas` |
| `pov` | 👀 POV | « POV : tu es… », à la première personne, sur de vraies images | `bas` |
| `bonhommes` | ✏️ Bonhommes et mèmes | un bonhomme bâton explique avec humour : schémas qui se dessinent, bulles, mèmes dessinés (`styles/bonhommes.md`) | `bas` |
| `astuce` | 💡 L'astuce du quotidien | une astuce vraie montrée pas à pas, objets dessinés qui bougent seuls, jamais de main (`styles/astuce.md`) | `aucun` (le format dessine les siens) |
| `etsi` | 🌍 Et si… ? | une question folle, une réponse scientifique vérifiée, en schémas animés (`styles/etsi.md`) | `bas` + `"sousTitresTaille": "petit"` |
| `peur` | 🌒 Histoires qui font peur | légendes et faits étranges vérifiés, nuit, brume, vent, sous-titres jaunes mot par mot (`styles/peur.md`) | `aucun` (le format dessine les siens) |
| `emojis` | 🤔 Devine avec des émojis | 4 à 6 devinettes en grands émojis, compte à rebours, cases de lettres, réponse (`styles/emojis.md`) | `bas` |
| `preferes` | 🔴 Tu préfères… ? | 3 à 5 dilemmes, écran coupé en deux couleurs, « OU », réponse en commentaire (`styles/preferes.md`) | `aucun` |
| `duel` | ⚔️ A contre B | écran partagé, 3 ou 4 critères vérifiés en barres, le vainqueur ou « à toi de juger » (`styles/duel.md`) | `bas` + `"sousTitresTaille": "petit"` |
| `echappe` | 🔵 La balle va-t-elle s'échapper ? | des balles dans des anneaux qui tournent, jusqu'à l'évasion ; **sans voix**, calculé par l'ordinateur (`styles/echappe.md`) | `aucun` |
| `course` | 🏁 La course éliminatoire | des billes-drapeaux dans une arène dont le mur cède ; la dernière gagne, la physique décide ; **sans voix** (`styles/course.md`) | `aucun` |
| `fondhypnotique` | 🌀 Histoire sur fond hypnotique | l'histoire racontée en haut, une animation physique apaisante en bas (`styles/fondhypnotique.md`) | `aucun` (sous-titres dans `<SousTitresHaut>`) |
| `illusion` | 👁 Illusions d'optique | un sujet en points lumineux tourne sur lui-même ; le défi : le voir tourner dans l'autre sens ; **sans voix** (`styles/illusion.md`) | `aucun` |
| `presentateur` | 🧑‍🏫 Le présentateur | le personnage de la chaîne (créé par le client dans l'atelier) explique en grand, montre les exemples au tableau, bouche calée sur la voix (`styles/presentateur.md`) | `aucun` (ses paroles sont dans une bulle) |
| `intrus` | 🔍 Trouve l'intrus | 3 à 5 manches : une grille d'émojis tous pareils sauf un, ou deux scènes avec N différences ; compte à rebours, puis un cercle rouge sur la solution (`styles/intrus.md`) | `aucun` |
| `objets` | 🗣 Les objets qui parlent | un objet du quotidien raconte sa propre vie à la première personne, avec humour et des faits vrais ; visage vivant, bouche calée sur la voix (`styles/objets.md`) | `aucun` (le format dessine les siens) |
| `dessinvie` | ✍️ Le dessin qui prend vie | une plume trace chaque dessin pendant la voix, l'aquarelle le colore, puis il s'anime ; la caméra plonge dedans (`styles/dessinvie.md`) | `aucun` (le format écrit ses sous-titres à l'encre) |
| `miniserie` | 🎬 La mini-série | une fiction en épisodes d'une minute, personnages et voix qui reviennent d'un épisode à l'autre, coupe nette sur « À suivre… » (`styles/miniserie.md`) | `aucun` (le format écrit ses sous-titres, avec le nom de celui qui parle) |
| `chaquepays` | 🌐 De chaque pays | le même sujet pays après pays (les bonbons, le petit-déjeuner, la façon de dire bonjour…) : la caméra survole la vraie Terre en vue satellite, chaque pays se colore et ses vrais logos ou ses vraies choses détourées s'y posent ; commence directement par le premier pays (`styles/chaquepays.md`) | `bas` |
| `cheztoi` | 📍 Et si c'était chez toi ? | un lieu, un événement ou une zone célèbre posés à la vraie échelle sur une ville que tout le monde connaît, en vraie vue satellite : cercles, distances, lieux qui tombent dedans (`styles/cheztoi.md`) | `bas` |
| `dossier` | 🗂 Le dossier d'enquête | une affaire vraie racontée comme un dossier posé sur un bureau : carte des départements, gravures et photos anciennes du domaine public, notes à la machine, tampons (`styles/dossier.md`) | `bas` |
| `decoupe` | 🔪 La découpe satisfaisante | un fruit, un légume ou un savon en 3D coupé de plus en plus fin, manche après manche, qui s'effondre en milliers de cubes comptés ; **sans voix**, calculé par l'ordinateur, image et son (`styles/decoupe.md`) | `aucun` |
| `lepourquoi` | 🧐 Le pourquoi du quotidien | une chose que tout le monde vit sans savoir pourquoi (la paupière qui saute, les doigts fripés), expliquée étape par étape : un visage rond qui la vit, un titre fixe en haut avec sa barre, des étiquettes de partie, des tuiles d'icônes, une chaîne de causes, une loupe (`styles/lepourquoi.md`) | `bas` |
| `pixels` | 🧩 Devine l'image en pixels | une vraie photo sur un bloc en 3D, coupé bande par bande en carrés de plus en plus fins (1, 2, 4… jusqu'à 16 384 pixels comptés) : on devine de plus en plus, la réponse s'écrit à la fin ; **sans voix**, calculé par l'ordinateur, image et son (`styles/pixels.md`) | `aucun` |
| `motion` | 📐 Le graphique animé | le motion design : des mots qui arrivent au rythme de la voix, des formes plates qui se transforment, des tracés et des icônes qui se dessinent, des nombres qui défilent, des graphiques qui se construisent, une caméra qui voyage, de la 3D et des particules, tout dessiné aux couleurs de la chaîne (`styles/motion.md`) | `bas` |
| `decryptage` | 🗃️ Le décryptage | une règle, une institution ou un grand événement public expliqué comme un dossier d'archives, en noir et or : le sujet écrit en haut, des chapitres qui avancent, la source de chaque image en bas ; le lieu vu du ciel, le grand numéro, le texte officiel surligné et son tampon, l'hémicycle, la fiche d'une personne publique (vraie photo libre, créditée), le compteur, la citation datée, des décors en 3D (`styles/decryptage.md`) | `bas` |

## Quels sujets pour quel style (la thématique, c'est le sujet ; le style, c'est la forme)

Une thématique (`categorie`, voir `categories.md`) dit **de quoi** parle la vidéo ; le style dit **à quoi elle ressemble**.
Ils ne vont pas tous ensemble : **ne propose jamais une idée, un programme ou une vidéo qui marie un style et un sujet que
cette table ne marie pas** (une course n'a pas de sujet, un avant / après ne raconte pas un sketch, une conversation SMS
n'explique pas la science). La même table est dans la page (`app/choix.js`) : quand l'utilisateur choisit un sujet, les
styles qui ne vont pas avec lui s'estompent, et inversement.

Depuis 2.35, les sujets sont 50 (`recettes/categories.md`, en 7 familles), et 51 depuis 2.98 (`crimes`, « Affaires criminelles » : jamais avec un style qui fait rire ou peur, ni en émojis, en duel ou en « tu préfères »), et 52 depuis 3.29 (`politique`, « Politique et institutions », que le client coche lui-même : seulement avec les styles qui expliquent, jamais en images réelles ni avec un style qui fait rire). **Cinéma et séries, Musique, Jeux vidéo, Livres
et auteurs** ne vont avec aucun style en images réelles (`reel`, `histoire_ecran`, `avantapres`, `expression`, `pov`) : œuvres
protégées, des dessins et des mots uniquement (dans `top`, `preferes`, `duel` et `fondhypnotique`, seulement des émojis ou
des dessins, jamais une image tirée de l'œuvre).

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
| `decoupe` | **aucun** (pas besoin de thématique) |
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
| `pixels` | `animaux`, `compagnie`, `oceans`, `plantes`, `cuisine`, `lieux`, `villes`, `pays`, `voitures`, `aviation`, `espace`, `art` (seulement un tableau ancien du domaine public), `nostalgie`, `savais`, `humour` (la version décalée : une photo drôle et une chute) (toujours une vraie photo libre, jamais une personne, une marque ni un logo) |

- **Les styles sans sujet** (`illusion`, `echappe`, `course`, `decoupe`) : de l'animation pure. Ne cherche **jamais** de thématique pour
  eux : `categorie` = null. Une chaîne peut n'avoir que ces styles-là, sans aucune thématique : son thème est alors la forme
  (« Illusions et défis pour les yeux », « Courses de billes »), et ses idées sont des défis, des règles, des équipes, jamais
  une histoire. AUCUNE histoire, aucun « Et si… », aucune explication, aucune voix : juste l'animation qui tourne, rebondit
  ou s'échappe, avec une accroche courte à l'écran et, pour les illusions, les phrases du défi. Pour la course : jamais de
  logo de club ni de marque, seulement des couleurs et un nom, et le vainqueur n'est jamais choisi d'avance.
- `fondhypnotique` est une histoire racontée (avec voix) : il a des sujets, comme ci-dessus.
- Si le compte a des styles qui ne vont avec aucune de ses thématiques (l'utilisateur l'a vu sur la page), ne les marie pas :
  prends chaque thématique avec un style qui lui va, et chaque style sans sujet sans thématique.
- Si une demande impose un style et une thématique qui ne vont pas ensemble (`nouvelle_video` avec les deux), garde le style
  (c'est la forme qu'il a voulue), prends une thématique qui va avec lui (ou aucune pour un style sans sujet) et dis-le en une
  phrase dans le mot de fin.
- Un style ajouté par une nouveauté (comme `3d`) va avec les sujets que dit sa consigne.

**Les styles ajoutés depuis 2.27 ont chacun leur recette complète dans `recettes/styles/<id>.md` (écriture, composants, pièges) :
lis-la avant d'écrire et de monter une vidéo de ce style.** Leur exemple est dans `exemples/styles/<id>.tsx`. Aucun ne demande
de clé Pixabay (dessins, émojis et calculs du kit) ; `preferes`, `duel` et `fondhypnotique` peuvent prendre de vraies images
si la clé existe.

## Les images réelles (styles reel, histoire_ecran, top, avantapres, expression, pov)
- **Jamais pour un sujet d'œuvres protégées** (`cinema`, `musique`, `jeuxvideo`, `livres`) : aucune recherche Pixabay, aucune
  image réelle (règle de `recettes/categories.md`). Pour `art`, seulement des œuvres anciennes libres de droits.
- `python3 outils/medias.py <dossier> "<recherche en anglais>" [--photo | --video] [--nombre 3] [--nom prefixe]` (gratuit,
  Pixabay). **Des vidéos d'abord** : l'outil cherche des plans filmés (les plus longs et les verticaux en premier) et ne prend
  des photos que si Pixabay n'a pas de vidéo pour cette recherche. **Au moins la moitié des plans en vidéo** quand Pixabay en
  a : une suite de photos fait diaporama, de vrais plans filmés tiennent le spectateur. Les photos restent pour ce qu'aucune
  vidéo ne montre (une époque ancienne, une œuvre, un objet précis : `--photo`). **Une nouvelle image toutes les 1,5 à 2 s**
  (depuis 3.17 : deux ou trois images par phrase, pas une seule ; un même plan filmé ne reste jamais plus de 2 s, sauf s'il
  change vraiment en route), jamais la même deux fois ; un titre ou un chiffre qui arrive compte aussi comme un changement
  (`recettes/dessin.md`).
- **Regarde chaque image avant de l'utiliser** (lis le fichier ; pour une vidéo, sa planche `medias/apercus/<nom>.jpg` : trois
  images, au début, au milieu et à la fin) : une recherche ramène parfois une personne, un logo, un texte incrusté, une autre
  chose que le sujet, ou une image d'une autre époque. Pas de personne reconnaissable mise en scène de façon gênante. Une
  vidéo qui change de sujet en route (la planche le montre) : prends-en une autre, ou commence plus loin (`depart`).
- **Une vidéo se pose avec sa durée**, telle que l'outil l'affiche : `<Media src="medias/x-1.mp4" duree={12.4} />`. Un plan
  plus long que la vidéo la reprend alors au début au lieu de rester figé ; mieux vaut un plan plus court que la vidéo.
- Pour une époque ancienne, cherche « vintage », « old », « 19th century », « painting »… et dis « reconstitution » si l'image
  n'est pas d'époque. Ne présente jamais une image comme une preuve si elle ne l'est pas.
- **Une histoire vraie montre ses vraies images** (depuis 3.17 : « aucune vraie image de l'affaire » a valu 5,5 sur 10 à
  l'essai) : pour le moment clé (le lieu, l'objet, le document), cherche d'abord une image d'archives libre sur Wikimédia
  Commons avec `python3 outils/medias.py <dossier> "<recherche>" --commons` (gratuit : il ne garde que les images libres, note
  leur licence dans `medias.json` et donne la ligne de crédit à mettre dans la description quand elle est demandée).
  **La bonne époque** : une invention de 1810 se montre avec sa gravure ou son bocal d'époque, jamais avec une boîte de
  conserve moderne de Pixabay (essai « napoleon-assiette », 5,5 sur 10). Pour une affaire
  criminelle (`crimes`), la règle du sujet passe avant : aucune photo réelle d'une victime, d'un criminel ni d'un lieu de
  crime (`recettes/categories.md`) ; seulement des lieux d'enquête, des documents, des objets, jamais rien de choquant. Pixabay complète avec l'ambiance
  (la neige, la nuit, la forêt), **jamais avec une image qui contredit la voix** (une tente neuve et intacte sur « la toile est
  fendue ») : sans la bonne image, montre le lieu ou l'ambiance, ou écris la chose à l'écran.
- **On voit ce dont la voix parle** (essai « plats-menteurs », 6 sur 10 : « un pont, une pagode, une grande roue » sur des
  phrases qui parlaient de plats) : la voix parle d'un plat, d'un objet, d'un geste, on voit ce plat, cet objet, ce geste ;
  jamais une carte postale de la ville à la place, et jamais une image fausse sur un détail que la voix nomme (une boîte de
  pois chiches sur « l'ananas en boîte »), ni une image qu'on ne reconnaît pas (une viande sombre sur « le poulet Marengo »,
  une tasse entourée de citrouilles sur « des racines grillées »). Faute d'image juste, le nom de la chose écrit en grand
  vaut mieux.
- **Deux textes à l'écran au plus en même temps** (le sous-titre compris) : un titre, une étiquette et un sous-titre ensemble
  se lisent mal, et la même mention ne s'écrit jamais deux fois sur la même image (« d'après la légende » en étiquette et
  en sous-titre).
- **Une histoire vraie dit où et quand dès les premières secondes** (le pays, l'année, et le nom sous lequel on la connaît),
  dans la phrase ou à l'écran : un inconnu doit savoir de quoi on parle avant 3 s.
- `<Media src="medias/x.jpg" mouvement="avant|arriere|gauche|droite|fixe" />` (photo : un lent mouvement de caméra ; vidéo :
  le mouvement est celui du film, `depart={3}` pour la commencer à 3 s), avec `<Legende texte="…" sous="…" />` pour une
  date, un lieu, un chiffre ; `<POV texte="tu es boulanger en 1789" />` pour le style POV.

## Ce que chaque format attend (les détails sont dans `moteur/src/formats/*.tsx`)
- **L'ouverture d'un quiz ou d'un vrai ou faux (obligatoire)** : le premier plan est `<IntroQuiz total={N} theme="…" reflexion={3} />`
  (« Tu fais 5/5 ? »), où N est **le vrai nombre de questions** de la vidéo, **1,5 s au plus** (le temps de dire le défi). La
  première phrase de la voix dit le défi sans détour, avec le vrai nombre et le thème en quelques mots, en une seule phrase
  courte (« Tu fais N sur N ? » est la forme du jeu, jamais une phrase d'exemple à recopier ; la fiche du quiz de
  `recettes/accroche.md` décide ; la règle « 3 secondes pour répondre » est écrite, pas dite) (variante permise : `defi="Personne ne fait"`, `defi="Tu tiens jusqu'à"`). La première
  question suit avec `defi={{total: N, chances: …}}` (ou `pique`) : le défi reste écrit en haut pendant qu'elle se pose, et
  `outils/verifier.py` refuse une première question après 1,5 s.
  Jamais de pourcentage inventé (« 95 % des gens se trompent ») : seulement s'il vient d'une vraie source citée.
- **Une vraie image derrière chaque question d'un quiz ou d'un vrai ou faux** (depuis 3.17 : « que du texte sur fond uni » a
  valu 5,5 sur 10 à l'essai) : `image="medias/…"` (et `imageDuree` pour une vidéo) sur `<IntroQuiz>`, `<Quiz>` et `<VraiFaux>`,
  prise avec `outils/medias.py` (vidéos d'abord), assombrie toute seule pour que le texte se lise. Elle montre **le sujet de la
  question, jamais sa réponse** (des pyramides dans le désert, jamais un drapeau ou un lieu qui la donne). Sans clé Pixabay, le
  fond de la chaîne reste.
  **Sous le défi, ce qui pique (3.12)** : `chances={3}` (ou `{[3, 3, 2]}`, une valeur par question) affiche la vraie chance
  d'avoir tout bon au hasard (« Au hasard, tu as 0,4 % de chances d'avoir 5/5 »), écrite (la voix ne la dit pas) ;
  voir `recettes/accroche.md`, « L'orgueil, et la vérité ». Le contrôleur vérifie qu'elle est là, que N est juste et que la
  chance est exacte.
- **Le tempo des jeux (depuis 3.17) : 6 à 8 s par question**, de la question posée à la réponse donnée : une question courte
  (2 s au plus à dire), les réponses à l'écran (la voix ne les relit que si elles tiennent en un mot chacune), 3 s de compte à
  rebours, la réponse en une phrase, et l'explication en quelques mots à l'écran (jamais un paragraphe dit). 4 questions
  font environ 30 s : le palier `courte`. `outils/verifier.py` signale une question de plus de 9 s (10,5 s pour les 3
  différences).
- **Quiz** : `<Quiz numero question choix={[…]} bonne={index} reflexion={3} compteA={fin de la question dans le plan} explication="…" />`,
  puis `<FinQuiz />` (« Combien tu en as eu ? Dis-le en commentaire »). La voix lit la question, **se tait pendant le compte à
  rebours** (un `pauses.json` de `reflexion` + 0,5 s après chaque question, voir CLAUDE.md), puis donne la réponse. Le
  compte à rebours joue **son propre tic-tac** et la musique baisse sans se taire : n'ajoute aucun tic-tac ; la cloche de la bonne
  réponse (quiz) et le tampon (vrai ou faux) sont déjà dans le format : n'ajoute aucun son de jeu.
- **Vrai ou faux** : `<VraiFaux affirmation reponse={true|false} reflexion={3} compteA={fin de l'affirmation dans le plan} explication="…" />`,
  avec une pause dans la voix après chaque affirmation (`pauses.json`). Des affirmations qui surprennent vraiment, toutes vérifiées.
- **SMS** : `<Conversation contact avatar="emoji" messages={[{de: 'moi'|'lui', texte, t}]} />`. Une histoire qui monte, une chute ;
  personnages **toujours inventés** (jamais une vraie personne, jamais une vraie marque qui répond). **À lire** par défaut (sans
  voix : `outils/sans_voix.py`, musique seule, `"sousTitres": "aucun"`) ; **lue à deux voix** (`dialogue.json`) si le compte a
  `sms_voix` = true ou si l'utilisateur l'a choisi pour cette vidéo (voir CLAUDE.md, « Les conversations SMS »).
- **Top 5** : `<IntroClassement titre sous image? />`, puis `<Place rang titre sous src|emoji />` du 5 au 1. **Le sujet du
  classement est écrit à l'écran dès 0 s** (`titre` de `<IntroClassement>`, déjà plein à la première image : « Ce que
  Napoléon a mis dans ta cuisine »), sur une image **nette** de son sujet (`image`, assombrie par le format) ; jamais un
  « ? » seul ni un tableau flou à l'ouverture (essai « napoleon-assiette », 5,5 sur 10 : « on ne sait pas de quoi parle ce
  Top 5 »). Chaque place a sa surprise (un chiffre, un détail inattendu), pas seulement un nom : une place sans surprise se
  remplace. Le numéro 1 se garde pour la fin et ne se montre pas avant ; la fin le montre en vrai (sa vraie image), jamais
  le même dessin qu'au début.
- **Chiffres** : `<Compteur avant a unite legende decimales />`, `<Barres titre unite elements={[{nom, valeur, emoji}]} />`,
  `<Comparaison titre gauche={{nom, emoji, taille}} droite={…} />`. Calculs vérifiés deux fois.
- **Carte** : `<Carte titre centre={[lon, lat]} zoom zoomFin duree pays={['France', …]} trajet={[[lon, lat], …]} points={[{nom, lon, lat, t}]} />`
  (noms de pays en anglais, comme dans world-atlas ; coordonnées vérifiées).
- **Avant / Après** : `<AvantApres titre avant={{src, etiquette: '1925', texte}} apres={{src, etiquette: "Aujourd'hui", texte}} />`.
- **Expression** : `<Expression expression sens />` en ouverture, puis l'histoire en images réelles.
- **Histoire à l'écran** : `<Media src="medias/fond.mp4" duree={…} assombrir={0.35} />` (vagues, route de nuit, pluie, forêt…)
  et `"sousTitres": "centre"` : la phrase s'affiche en gros au milieu, coupée au sens par le moteur. **Ici, la phrase au centre
  est l'image** : elle change toutes les 1 à 2 s et tient le rythme (le contrôleur ne demande pas d'autre changement). Le fond
  change seulement à chaque grande étape de l'histoire (3 à 5 fonds dans une vidéo courte), et chacun montre ce que dit
  l'étape (le lieu, l'objet, l'archive), jamais un décor sans rapport. Écris des phrases courtes qui se lisent seules.
- **Bonhommes, astuce, Et si…, peur** : tout se place dans le plan du format (`<PlanBh>`, `<PlanAstuce>`, `<PlanEtsi>`,
  `<PlanPeur>`). `astuce` et `peur` dessinent leurs propres sous-titres : `"sousTitres": "aucun"`. Pour `peur`, le son de fond
  se règle dans le plan (`<PlanPeur ambiance="vent" volume={0.4}>`) ; s'il manque `moteur/public/sons/vent.wav`, lance
  `python3 outils/ambiances.py moteur/public/sons` (gratuit).
- **Devine avec des émojis** : `<IntroEmojis total={N} …/>` en premier plan (même règle que les quiz : N = le vrai nombre de
  devinettes, la voix dit « Tu fais N sur N ? »), puis une `<Devinette …/>` par plan, puis `<FinEmojis …/>` ; `pauses.json` :
  3,5 s après chaque catégorie dite. **Jamais le titre d'une œuvre, une marque ni un mot de la réponse écrits avant la réponse.**
- **Trouve l'intrus** : `<IntroIntrus total={N} />` en premier plan (même règle que les quiz : N = le vrai nombre de manches,
  la voix dit « Tu fais N sur N ? »), puis un `<GrilleIntrus …/>` ou un `<Differences …/>` par manche, puis `<FinIntrus />` ;
  `pauses.json` : le temps de chercher après chaque consigne. Le cercle et la réponse ne viennent jamais avant la fin du compte
  à rebours ; le tic-tac et la cloche sont dans le format. Détails : `styles/intrus.md`.
- **Les objets qui parlent** : `<PlanObjet …>` pour chaque plan (l'objet, son humeur, son décor, sa bouche calée sur la voix),
  avec les illustrations du format ; chaque fait qu'il raconte sur lui est vérifié. Détails : `styles/objets.md`.
- **Le dessin qui prend vie** : `<PageDv …>` pour chaque dessin (le papier, la plume qui trace, l'aquarelle, l'animation) ;
  les sous-titres sont écrits à l'encre par le format. Détails : `styles/dessinvie.md`.
- **Les trois styles cartes** (`chaquepays`, `cheztoi`, `dossier`, depuis 3.08) : **aucune présentation**, la vidéo commence
  directement par le premier fait (« En France, c'est… »), jamais par un titre lu ou une phrase d'introduction ; **un titre
  permanent en haut de l'écran dit de quoi parle la vidéo, de la première à la dernière image** (`<TitreSujetSat>`,
  `<TitreDossier>`) ; des vraies images uniquement : vue satellite (`outils/carte.py`, gratuit), vrais logos et vrais objets
  **détourés** en autocollants (`outils/autocollant.py`), gravures et photos anciennes du domaine public ; jamais une photo
  de produit, de gâteau ou de plat, jamais un dessin à la place d'un logo. Détails : `styles/chaquepays.md`,
  `styles/cheztoi.md`, `styles/dossier.md`.
- **La mini-série** : `<Generique …/>` au premier plan (le nom de la série et « ÉPISODE N », pendant la première réplique),
  `<Scene>` et `<Acteur>` pour chaque plan, `<CoupeNette>` autour du dernier plan (« À suivre… Épisode N+1 »). Les personnages et
  leurs voix viennent de la bible de la série (`series.<sid>.bible` dans l'état), jamais du présentateur du client. Pas de
  `"serie"` dans `config.json`. Détails : `styles/miniserie.md`.
- **Tu préfères… ?** : un `<Dilemme …/>` par plan (le premier montre ses deux choix dès 0,5 s), puis `<FinPreferes …/>` ;
  `pauses.json` : 3,5 s après chaque dilemme. **Jamais de pourcentage de votes.**
- **A contre B** : un seul plan `<Duel …/>`. Chaque valeur vérifiée dans deux sources ; « ≈ » ou une fourchette quand ça
  varie ; aucun chiffre si les sources se contredisent. `pauses.json` : 1,5 à 2 s après « Alors, qui gagne ? ».
- **Echappe** et **Course** : `<Echappe />` ou `<Course />` sur toute la vidéo ; **Fond hypnotique** : `<FondHypnotique />` en
  premier, `<Haut>…</Haut>` pour chaque image du haut, `<SousTitresHaut mots={minutage.mots} titre="…" />` en dernier.
- **Illusions d'optique** : rien à écrire dans `plans.tsx` ni dans `config.json` : `outils/illusions/fabriquer.py` fait tout,
  `outils/illusions/controle_illusion.py` vérifie la règle d'or.

## Les formats calculés par l'ordinateur (echappe, course, fondhypnotique, illusion, decoupe, pixels)
- Le calcul se fait AVANT le rendu, en Python, gratuitement, avec une graine : `outils/physique/echappe.py`, `course.py` ou
  `fond.py <dossier> --graine auto --compte <compte>` ; `outils/illusions/fabriquer.py` pour les illusions. Même graine = même
  vidéo ; chaque compte a son registre (`physique-faites.json`, `illusions-faites.json`) pour ne jamais refaire la même.
- **La découpe** : `outils/physique/decoupe.py <dossier> --graine auto --compte <compte> --duree <palier>` écrit tout,
  `plans.tsx` compris (rendu 3D) ; voir `styles/decoupe.md`. Pas de version TikTok sans musique : il n'y a pas de musique.
- **Devine l'image en pixels** : `outils/physique/pixels.py <dossier> --image <photo> --reponse "…" --graine auto --compte <compte>
  --duree <palier>` écrit tout, `plans.tsx` compris (rendu 3D) ; voir `styles/pixels.md`. Pas de version TikTok sans musique.
- `echappe`, `course`, `illusion`, `decoupe` et `pixels` sont **sans voix** : le script écrit le son (`voix_finale.wav` = la musique et les notes),
  `config.json` et `minutage.json`. `fondhypnotique` a une voix comme `reel` : `fond.py` se lance APRÈS `prepare.py`.
- Version TikTok sans musique : `outils/physique/tiktok.py <dossier>` (echappe, course) ou `outils/illusions/sans_musique.py`
  (illusion) ; jamais `rendu.py --sans-musique`, qui garderait la musique (elle est dans la piste voix).
- **Course : Clap ne choisit jamais le vainqueur** et ne relance jamais un calcul pour en changer.

Pour tous : la première image n'est jamais vide (le titre ou la question est là dès l'image 0), quelque chose bouge toutes
les 2 à 4 secondes, la planche (`controle.jpg`) est vérifiée image par image avant de montrer la vidéo.
