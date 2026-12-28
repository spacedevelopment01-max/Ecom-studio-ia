# 📐 « Le graphique animé » (`motion`)

Le **motion design en relief** : une explication racontée par de vrais objets épais qui bougent, comme filmés sur un plateau.
Les mots sont des lettres sculptées qui tombent au rythme de la voix, une forme se transforme en une autre, une corde se pose,
un nombre défile, un graphique se construit en volume, la caméra voyage dans une grande scène, une carte se retourne, des
confettis partent à la chute. Le fond est un vrai décor (papier découpé, carreaux, panneau percé, éventail plié, studio, ou le
vrai ciel étoilé), aux couleurs de la chaîne. Tout est fabriqué par Clap. Aucune clé Pixabay.
Composants : `moteur/src/formats/motion.tsx`. Exemple complet : `exemples/styles/motion.tsx`.

## Choisir le sujet

- **Une idée qui se montre mieux qu'elle ne se raconte** : une échelle (la lumière du Soleil met 8 minutes à arriver), une
  comparaison (A contre B, avant et après), une proportion (3 sur 10), une évolution (une courbe qui monte), un mécanisme en
  étapes (comment marche…), une frise. Si le sujet n'a ni chiffre, ni étape, ni comparaison, ni forme, ce n'est pas ce style
  (une histoire de personnages se raconte en `dessin` ou en `bonhommes`).
- **Un fait qui surprend** : le chiffre que personne n'imagine, l'étape que personne ne soupçonne. Chaque chiffre vérifié
  dans deux sources sérieuses, « environ » quand il varie ; jamais un chiffre sur les gens inventé.
- Le sujet vient de la carte de la demande comme pour tous les styles (`recettes/demande.md`).
- Les règles du sujet restent : jamais de conseil pour investir ni de promesse de gain (`argent`), jamais de conseil de
  santé (`corps`, `psycho`), aucune marque ni aucun logo redessiné.

## Écrire

- **La structure** (20 à 35 s, `courte` ; 45 à 75 s pour un mécanisme à plusieurs étapes) :
  1. **Le fait qui donne le vertige**, puis sa preuve (« Le début », ci-dessous).
  2. **Le mécanisme, étape par étape** : une idée par plan, montrée par une image (un tracé, une barre, une flèche).
  3. **Le retournement** aux deux tiers : la conséquence que personne n'imagine (« si le Soleil s'éteignait… »).
  4. **La chute** : une phrase courte qui change le regard (« tu regardes toujours le passé »), en grand, avec une gerbe
     de particules (sauf sujet grave).
- **Raconter comme à un ami**, phrases courtes, chiffres dits simplement (« cent cinquante millions », jamais
  « 149 597 870 »). Les relances de `recettes/ecriture.md` s'appliquent : chaque nouvelle image forte en porte une.

## Le début

- **Image 0** : les mots-clés de la première phrase **déjà en grand** (3 à 7 mots, le mot qui pique en couleur) et la forme du sujet (une planète, une icône, une barre) déjà posée et en mouvement, jamais un écran vide qui se remplit.
- **Première phrase** : le fait qui fait ressentir quelque chose, dit comme un pote (« La lumière qui touche ta peau, là, elle est partie il y a huit minutes »).
- **Juste après** : le chiffre qui défile ou la comparaison qui donne le vertige (un `Defile`, une `Echelle`).
- **Leviers** : `vertige`, `curiosite`, `renversement`, `toi`. **Le piège** : un titre de cours (« La vitesse de la lumière »), ou une animation qui s'installe avant de dire quelque chose.

## Monter les plans (`import {PlanMotion, Mots, Forme, …} from '../formats'`)

- **Grand et vrai** : ce que dit la voix occupe l'écran. Un objet principal de 500 à 900 px, posé sur le décor, et ses mots ;
  jamais un petit dessin perdu au milieu d'un fond vide. Et **pas de halo, de rayon ni de lueur par habitude derrière une chose** : la
  lumière et l'ombre sont déjà dans la matière.
- **`<PlanMotion clair? motif? palette?>`** sur chaque plan : le décor, sombre aux couleurs de la chaîne, ou `clair`. `motif` :
  `formes` (du papier découpé en couches), `grille` (un mur de carreaux), `points` (un panneau percé et sa tablette), `rayons`
  (un éventail de papier plié : son centre est à y = 800, mets-y ton objet), `uni` (un mur de studio), `ciel` (la vraie Voie
  lactée) et `etoiles` (un ciel plus calme) pour l'espace. **Alterne** décor sombre et décor clair, et change de motif d'une
  partie à l'autre : c'est le rythme du motion design. Les objets du sujet se posent tout seuls en bas.
- **De vrais objets** : `<Pastille e x y taille anneau>` : un objet en 3D (`python3 outils/objets.py --chercher "<mot>" "<mot>" --style motion` trouve le bon), sur son
  jeton ou, avec `anneau={false}`, tout seul et en grand. **Les vraies planètes** : `<Astre nom r x y lumiere? tourne? eteint?>`
  (`terre`, `lune`, `mars`, `jupiter`, `soleil` : les cartes de la NASA, en boules qui tournent et s'éclairent d'un vrai côté).
- **Zones** : contenu entre y = 330 et y = 1250 ; rien d'important au-dessus (les onglets des applications) ni en dessous
  (les sous-titres, `"sousTitres": "bas"`).
- **La typographie qui bouge** : `<Mots texte y t0 mode taille pas>` : les mots arrivent un par un, **calés sur la voix**
  (`t0` = le moment où la phrase commence, `pas` ≈ la durée d'un mot dit, 0,1 à 0,2 s). Un mot entre étoiles (`*huit*`)
  est posé sur une plaque de la couleur de la chaîne. Modes : `monte`, `ressort`, `flou`, `zoom`, `tampon`, `vague`, `coupe`,
  `lettres`, `machine`, `glisse` ; **change de mode d'un plan à l'autre**. 3 à 7 mots à l'écran à la fois, jamais toute la
  phrase. `<Titre3D>` : un mot en relief qui bascule. `<Defile de a avant apres legende>` : un nombre qui défile.
- **Les formes**, épaisses : `<Forme type x y taille couleur entree boucle>` (rond, carre, triangle, etoile, hexagone, losange, coeur,
  goutte, bulle, eclair, fleche, croix ; entrées `pop`, `trace`, `pousse`, `tombe` ; boucles `tourne`, `pulse`, `flotte`,
  `balance`), et **`<Morph formes temps>`** : une forme qui se transforme en une autre au rythme de l'explication (une
  goutte qui devient un cœur, un rond qui devient une étoile). Une forme peut porter un émoji ou un mot (`children`).
- **Les tracés** : `<Trace d>` (une corde qui se pose le long d'un chemin ; `pointille` : un chapelet de billes qui avance, pour
  un trajet), `<Fleche de vers courbure>` (une flèche courbe), `<Pointe point vers texte>` (une épingle et son étiquette).
- **Les icônes** : `<IconeTrait nom rond?>` : une icône en émail qui se pose trait après trait, sur un jeton si `rond` est donné (`ICONES` : coche, croix,
  horloge, soleil, lune, globe, ampoule, cible, loupe, eclair, coeur, maison, euro, graphe, oeil, cloche, fusee, feuille,
  goutte, nuage, personne, groupe, telephone, message, avion, livre, calendrier, panier, camion, feu, alerte, question,
  musique, cerveau, atome, cadeau, carte, epingle, tasse, pomme…). Quand l'objet existe en 3D (`<Pastille e>`), préfère-le à l'icône.
- **Les données** : `<Histogramme valeurs horizontal?>` (des blocs qui poussent), `<Courbe valeurs etiquettes derniere>`
  (une corde qui trace la courbe, sa bille au bout), `<Camembert parts donut centre>`, `<Anneau valeur texte legende>` (une
  jauge ; `texte="⏰"` : un seul objet, en grand, au milieu ; `texte=" "` : le centre libre pour ton objet),
  `<Pictos total actifs>` (« 3 sur 10 » en petits personnages ou émojis), `<Echelle items>` (des objets à leur vraie taille
  relative), `<Frise etapes verticale?>`, `<ListeIcones items>`. **Les chiffres affichés sont ceux des `faits`.**
- **La caméra** : `<Camera cles largeur hauteur>` fait voyager le regard dans une grande scène (`cles` = [temps, x, y,
  zoom, rotation]) ; dedans, des `<Couche profondeur>` donnent la profondeur (les couches lointaines bougent moins). Idéal
  pour un trajet (de la Terre au Soleil), un zoom d'un détail vers l'ensemble, un passage d'une étape à l'autre sans couper.
- **Le mouvement libre** : `<Anime de vers courbe boucle trainee>` déplace n'importe quoi (x, y, taille, rotation,
  opacité) ; `trainee` ajoute une traînée de vitesse. `<Masque forme>` dévoile en s'ouvrant (rond, haut, gauche, diagonale…).
- **Les passages** : `<Volet type sens t0>` : à la fin d'un plan `sens="couvre"`, au début du suivant `sens="decouvre"`,
  même type et même couleur (`balaye`, `rond`, `volets`, `formes`, `rideau`, `eclair`). Deux ou trois par vidéo, aux
  changements de partie, jamais à chaque plan.
- **La 3D** : `<Carte3D recto verso tourne>` (une carte qui se retourne : la question puis la réponse, l'idée reçue puis la
  vérité), `<Cube faces temps>` (un cube qui tourne d'une face à l'autre : trois étapes).
- **L'écran partagé** : `<Partage titreG titreD gauche droite>` (deux panneaux et un « VS ») pour comparer.
- **Le téléphone** : `<Telephone>` avec `<Notif>` dedans, pour un sujet qui parle d'écran, d'application ou de message.
- **Les particules** : `<Particules type>` (`confettis`, `etincelles`, `bulles`, `etoiles`) sur un moment fort ;
  `<FinMotion texte sous confettis>` pour la chute.
- **Un objet qui n'existe pas en 3D** se fabrique dans `plans.tsx` avec les mêmes matières, jamais à plat :
  `<FormeRelief d="M…Z" echelle v={{couleur, ep: 18, biseau: 12, ombre: 22}}>` (un contour SVG centré sur 0,0 devient un volume
  avec sa tranche et son ombre), `<TraitRelief traits={['M…']} k={[1]} epaisseur v>` (une corde, un tuyau, un fil),
  `<Bille r couleur>`, `<Relief texte taille couleur>` (des lettres sculptées). Tout s'importe de `../formats`.

## Rythme

Le motion design ne s'arrête jamais : **quelque chose bouge toujours**, et quelque chose de nouveau arrive toutes les 1 à
1,5 s (un mot, une forme, un trait, une barre). Un plan par idée (2 à 4 s), jamais le même plan plus de 4 s. Les mots
tombent pile sur la voix : relis `phrases.txt` et cale chaque `t0` sur le temps de la phrase dans le plan.

## Sous-titres

`"sousTitres": "bas"`. Les mots à l'écran ne recopient pas les sous-titres : ils gardent les 3 à 7 mots qui comptent.

## Pièges

- Toute la phrase écrite à l'écran en plus des sous-titres : garde les mots-clés seulement.
- Tout arrive d'un coup, puis plus rien ne bouge : étale les entrées sur la voix, garde une boucle (`flotte`, `tourne`).
- Le même mode de mots, le même fond, la même entrée sur toute la vidéo : varie.
- Un chiffre arrondi faux, une proportion qui ne tombe pas juste dans un graphique : les valeurs affichées sont celles
  des sources.
- Un petit élément au milieu d'un grand fond vide : agrandis-le, ou montre la vraie chose.
- Un texte qui passe sous les sous-titres ou sous les onglets du haut, ou qui sort de l'écran.
