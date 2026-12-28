# 🎬 La mini-série (`miniserie`)

Une histoire de fiction en **épisodes d'environ une minute**, avec des personnages qui reviennent : même dessin, même voix,
même maison d'un épisode à l'autre. À l'écran, une série **en marionnettes** : des personnages et des lieux en vrai volume
(pâte à modeler, papier, vinyle ou dessin 2D : la matière de la chaîne). Chaque épisode **coupe net au pire moment** et finit sur la
pancarte « À suivre… Épisode N+1 ». C'est ce qui fait revenir les gens le lendemain et s'abonner. Comédie, mystère léger, aventure, histoire de
famille ou de voisins : **toujours une fiction assumée, des personnages inventés**, jamais une vraie personne, jamais une
vraie marque, jamais un fait présenté comme vrai. Composants : `moteur/src/formats/miniserie.tsx`. Exemple complet :
`exemples/styles/miniserie.tsx`.

## La bible de la série (ce qui ne change jamais d'un épisode à l'autre)

Avant d'écrire l'épisode 1, écris la bible et range-la dans `series.<sid>` de l'état du compte (`recettes/series.md`,
« Les données »), avec en plus :
- `bible.pitch` : la série en une phrase (le personnage, ce qu'il veut, ce qui l'en empêche) ;
- `bible.mystere` : **la réponse** au mystère de toute la saison (connue de Clap seulement, jamais dite avant le dernier
  épisode) et les 3 à 5 indices qui y mènent, épisode par épisode ;
- `bible.personnages` = [{cle, nom, couleur, genre, age, caractere, tics (ses petits mots à lui), voix, config}] : `config`
  = son dessin, avec les réglages du moteur de personnages (`python3 outils/personnage.py --options`), tous écrits un par
  un ; `voix` = une voix gratuite de la chaîne (d'abord la troupe, puis les voix prêtes de Clap) ; **jamais la même voix
  pour deux personnages**, et jamais une voix d'un autre genre que le personnage ;
- `bible.lieux` = [{decor, couleurs: [murs, meubles], contient}] : les décors de la série (2 ou 3 au plus), leurs deux
  couleurs et ce qu'ils contiennent (la porte de la cave) : la maison de Mamie se reconnaît d'un épisode à l'autre ;
- `bible.episodes` = [{numero, titre, resume (2 phrases), suspense (la dernière image)}] : le résumé de chaque épisode
  tourné, pour que le suivant reprenne exactement là où on s'est arrêté.

Chaque épisode **relit la bible avant d'écrire**, recopie la même distribution (`ACTEURS` dans `plans.tsx`, mêmes
`config` et mêmes couleurs) et les mêmes voix (`dialogue.json`), et ajoute son résumé à `bible.episodes` une fois monté.
Le client peut retoucher un personnage (« Mamie avec des lunettes rouges ») : change sa fiche dans la bible, et le
changement vaut pour les épisodes suivants, jamais en plein milieu d'un épisode.

## Écrire

- **Toute la saison d'abord** (3 à 5 épisodes), comme une série de `recettes/series.md` : on n'écrit jamais l'épisode 1
  sans connaître la fin. Chaque épisode a sa petite montée et coupe **juste avant** une révélation (une porte qui s'ouvre,
  quelqu'un derrière toi, un mot qu'on n'attendait pas).
- **Des répliques courtes, jouées** : 4 à 12 mots, une idée par réplique, des tics propres à chaque personnage (« mon
  lapin »), des silences (points de suspension), de l'humour dans les répliques et du mystère dans la situation. Une blague
  ou une surprise toutes les 6 à 8 s.
- **La narratrice** (une voix à part, posée, comme dans un polar) fait les sauts dans le temps (« Le lendemain matin… »),
  dit ce qu'on voit d'étrange et relance. Au plus le tiers du texte : la série vit par ses personnages.
- **La fin** : la dernière réplique est le choc, et la vidéo **coupe net** dessus (`<CoupeNette>`) ; rien n'est dit après.
  L'appel à revenir est **écrit sur la carte** « À suivre… » (« Abonne-toi : la suite arrive demain »), pas dit. Le dernier
  épisode de la saison donne la réponse du mystère, qui boucle sur la première réplique de l'épisode 1, et sa carte dit
  « Fin de la saison 1 ».
- **Durée** : 40 à 70 s (`courte` ou `moyenne`) ; 10 à 14 répliques en tout. Les répliques se lisent un peu plus vite
  qu'une narration : environ 15 à 17 caractères par seconde, pauses de 0,3 s comprises entre les répliques.
- Les fichiers : `dialogue.json` = [{personnage, voix, texte}] (une ligne par réplique, la narratrice comprise),
  `personnages.json` (nom, genre, âge, caractère, voix de chacun), `texte.txt` (toutes les répliques dans l'ordre), et
  `accroches.json` (10 premières répliques possibles, jugées : `recettes/accroche.md`, point 4 ; la mieux notée ouvre l'épisode). Pas de `texte_joue.txt`.
- **Vérité** : rien à vérifier (c'est une fiction), mais rien qui se fasse passer pour vrai : pas de vraie ville avec une
  vraie adresse, pas de vrai nom, pas de vraie marque, et aucun fait réel détourné. `faits` = [] et le titre dit « Épisode N ».

## Le début

- **Image 0** : les personnages en pleine situation. Le générique (nom de la série, « ÉPISODE N ») passe **en même temps**, en 2 à 3 secondes, pas avant.
- **Épisode 1** : la première réplique est déjà le conflit (« Mamie… ça tape dans la cave ! »), jamais une présentation.
- **Épisodes suivants** : la scène reprend **au moment le plus tendu de l'épisode d'avant**. La narratrice le rappelle en une phrase, 2 s au plus (`<Precedemment>` à l'écran), et relance aussitôt (« Mamie a surpris Léo devant la cave. Et elle n'a pas l'air fâchée. »).
- **Juste après** : la réplique qui aggrave tout.
- **Leviers** : `enjeu`, `rire`, `curiosite`. **Le piège** : un « précédemment » qui s'installe.

## Monter les plans (`import {episode, Scene, Acteur, Dessin, Generique, Heure, Precedemment, CoupeNette, Porte, Plateau} from '../formats/miniserie'`)

- **En haut de `plans.tsx`** : `episode({serie, numero, acteurs: ACTEURS, repliques: R, couleurs: {salon: ['#c96f4a', '#2f6f7a']}})` :
  `couleurs` = les deux couleurs de chaque lieu, celles de la bible (murs, puis meubles) ; `ACTEURS` = les fiches de la
  bible ({nom, couleur, config}) ; `R` = [[début de la réplique (seconde de la vidéo, d'après `phrases.txt`), clé du
  personnage ou 'narration'], …], **une entrée par réplique de `dialogue.json`**, dans l'ordre. C'est ce qui fait bouger la
  bonne bouche et met le bon nom sur les sous-titres : vérifie chaque début dans `phrases.txt` (ou `minutage.json`).
- **`<Scene decor lumiere camera vise bouge …>`** : un plan. **Les lieux, tous en volume** :
  - à la mini-série seulement : `couloir` (avec une porte : `porte` = le texte de sa plaque, `tremble` = des coups frappés,
    `ouverte`, `cle` = une clé qui tourne dans la serrure), `maison` (dehors, avec le soupirail de la cave éclairé la nuit),
    `noir` ;
  - et tous ceux de la réserve. Dehors : campagne, foret, montagne, desert, savane, plage, mer, fond_marin, espace,
    banquise, ferme, jardin, village, rue, ville, marche, chateau, gare. Dedans : salon, cuisine, chambre, salle_de_bain,
    bureau, classe, labo, atelier, usine, musee, theatre, tribunal, palais, taverne, chaumiere, prison, cave, grenier,
    grotte, studio, magasin. Dans n'importe lequel, `plateaux` = 1 à 3 plateaux sur une table au premier plan.
  - Lumières : `jour`, `matin`, `soir`, `nuit` (les fenêtres et les lampes restent allumées), `lampe` (le rond net d'une
    lampe torche, tout le reste dans le noir ; `lampe` = [x, y] : la révélation).
  - `camera` = zoom (1 à 1,6, ou des clés [[t, z]]) vers `vise` = [x, y] ; `bouge` = la caméra à l'épaule (0,2 calme, 0,6
    tendu). **Le lieu se place tout seul derrière le personnage**, à hauteur de ses yeux ; en gros plan il devient flou, et
    chacun a son côté : le champ / contre-champ est réglé. `flou` (1 à 13) : seulement pour en mettre plus.
- **`<Dessin>`** : ce que la série a en plus (une boîte, un œuf géant, une trappe), dessiné en SVG (1080 × 1920) en formes
  simples et pleines, comme dans un dessin animé : il prend le même volume et la même lumière. Écrit avant un `<Acteur>`, il
  passe derrière lui ; après, devant. Une chose de la réserve : `<Dessin><PiecePate nom="coffre" x={540} y={1500} s={1.6} /></Dessin>`
  ou `<ObjetDessin e="🗝️" x={540} y={1300} taille={260} />` ; `python3 outils/objets.py --chercher "<mot>" "<mot>" --style miniserie`
  dit ce qui existe et donne la ligne à écrire. Pas de halo, de lueur ni de rayons par habitude : un seul dans l'épisode, si un moment précis le mérite.
- **`<Acteur qui cadre x pose expression regard entre muet>`** : `cadre` = `pied`, `genoux`, `buste`, `gros`, `visage`.
  Sa bouche ne suit la voix **que pendant ses répliques** (d'après `repliques`). `regard` de -1 (vers la gauche) à 1 (vers la
  droite) : deux personnages qui se parlent se regardent. Poses : `repos`, `parle`, `montre`, `explique`, `bras_ouverts`,
  `index`, `pouce`, `reflechit`, `haussement` ; expressions : `neutre`, `sourire`, `content`, `etonne`, `rire`, `serieux`,
  `malicieux`, `inquiet` (une valeur ou des clés [[t, valeur]]).
  **Les gestes du quotidien**, en plus des poses de parole : `cuisiner` (poêle sur le feu), `remuer` (casserole),
  `couper` (légumes), `gouter` (cuillère), `balayer`, `aspirateur`, `essuyer` (une vitre), `vaisselle`, `lire` (un livre),
  `ecrire`, `telephoner`, `smartphone`, `ordinateur`, `boire` (un café), `manger`, `dents`, `arroser` (une plante),
  `porter` (un carton, en marchant), `conduire` (assis au volant), `marcher`, `courir`, `assis`, `dormir`, `etirer`,
  `saluer` (coucou), `applaudir`, `danser`, `sport` (haltères), `bricoler` (marteau sur un établi), `photo`. Chacun bouge
  tout seul et apporte ses objets (la cuisine, le bureau, l'établi et la voiture ont leur meuble devant lui, qui cache ses
  jambes) ; il parle en même temps si la voix parle. Prends le geste **qui montre ce que dit la phrase** (« je fais sauter
  la crêpe » → `cuisiner`), pas pour décorer ; deux ou trois gestes par vidéo, entre des poses de parole.
- **Le découpage d'une vraie série** : un plan large pour poser le lieu, puis **champ / contre-champ** (celui qui parle en
  `gros` ou `buste`, décor flou), un **gros plan sur la réaction** de celui qui écoute (`muet`, une expression qui change),
  et un `visage` pour la réplique qui fait rire ou peur. Un plan par réplique ou presque ; jamais le même cadre deux fois
  de suite.
- `<Generique />` dans le premier plan (une petite pastille « nom de la série · ÉP. N » en haut à gauche, sous la zone des onglets de l'application (250 px du haut), là dès l'image 0, qui laisse toute la scène visible ; elle part toute seule vers 2,8 s) ; `<Heure texte="3 h 00 du matin" />`
  pour un saut dans le temps (en haut à gauche, jamais en même temps que le générique ; l'horloge marque l'heure écrite, un
  matin montre un soleil, une nuit une lune, « Trois jours plus tard » un calendrier) ; `<Precedemment lignes fin />` au
  début des épisodes 2 et suivants ; `<CoupeNette a={…}>…</CoupeNette>` autour du dernier plan : à `a` (temps du plan, la
  fin du dernier mot + 0,1 s), l'image se fige, s'assombrit, et la pancarte « À suivre… / ÉPISODE N+1 » tombe au bout de ses
  cordes.
- **La matière** est celle de la chaîne, choisie par le client : elle se pose toute seule sur les personnages et les lieux,
  n'écris rien. `episode({…, matiere: 'papier'})` (pate, papier, vinyle, plat = dessin 2D) seulement s'il la demande
  pour cette série-là, et alors dans la bible : elle ne change plus d'un épisode à l'autre.
- **La pancarte reste 3 s** : `config.json` `"duree"` = fin du dernier mot + 3,2 s. `"sousTitres": "aucun"` (le format dessine
  les siens, avec le nom de celui qui parle). Ne mets **pas** `"serie"` dans `config.json` : le générique dit déjà
  « ÉPISODE N » (sinon « PARTIE k/N » s'afficherait en plus).
- **Musique** : composée, `mystere` ou `suspense` pour un mystère, `comique` pour une comédie, volume 0,12 à 0,15, `fort`
  = le début de la dernière réplique. **Bruitages** : seulement ce qu'on voit (`porte-frappe` quand la porte tremble,
  `cle-serrure` quand la clé tourne, une porte qui claque) ; aucun pour une réplique. Après `--placer`, lis les temps qu'il
  a choisis dans `config.json` (`porte-frappe` donne souvent 3 coups espacés de 0,3 s) et cale dessus `tremble` et `cle`.
- **Les silences de suspense** (gratuits, sans refaire la voix) : `pauses.json` (voir « Laisser le temps de répondre »)
  avant `prepare.py`, 0,8 à 2 s, au plus 3 par épisode, là où l'on doit **entendre** quelque chose sans paroles (la clé
  qui tourne, les coups qui répondent, le pas dans l'escalier). Ils servent aussi à atteindre 40 s sans allonger le texte.

## Varier d'une série à l'autre (et d'un épisode à l'autre)

Change de genre (mystère de famille, comédie de voisins, aventure de vacances, colocation, équipage d'un bateau, chevaliers
d'une taverne, classe d'école, station sur la banquise), de personnages (âges, espèces : le moteur fait aussi des chats, des
renards, des robots), de lieux et de leurs couleurs. Dans une même série, les personnages et
les lieux restent, mais chaque épisode a **son** moment fort, une heure ou un lieu nouveau, et un cadre différent pour la
coupe finale.

## Pièges

- Une bouche qui bouge pendant la réplique d'un autre : une entrée de `repliques` manque ou commence au mauvais moment.
- Un personnage qui change de tête ou de voix d'un épisode à l'autre : toujours recopier la bible.
- Un épisode qui finit sur une explication, ou qui dit « abonne-toi » à voix haute : on coupe sur le choc, l'appel est écrit.
- Le générique qui cache un visage : en gros plan, garde les yeux sous 500 px pendant les 3 premières secondes.
- Un personnage devant ce qu'il faut voir (la porte ouverte, la clé) : décale-le (`x`, `decale`), regarde l'image.
- Un lieu qui change de couleurs d'un plan à l'autre : elles se règlent une fois, dans `episode({couleurs})`.
- Trop de narration : si la narratrice parle plus que les personnages, c'est un conte, pas une série.
- Un vrai nom, une vraie marque, un vrai fait divers : jamais. C'est une fiction, elle doit se voir comme telle.
