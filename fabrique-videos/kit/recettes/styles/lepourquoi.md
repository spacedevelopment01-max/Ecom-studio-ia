# 🧐 « Le pourquoi du quotidien » (`lepourquoi`)

Une chose que **tout le monde a, vit ou connaît** (la paupière qui saute toute seule, les doigts fripés dans le bain, le
petit trou du capuchon de stylo, le frisson en entendant une craie, le « déjà-vu », le hoquet) et que **presque personne ne
sait expliquer**. Un visage rond dessiné la vit à l'écran ; un titre fixe en haut pose la question de la première à la
dernière image, avec une barre qui avance de la question à la réponse ; des étiquettes de partie rythment l'explication,
et des tuiles d'icônes, une chaîne de causes et une loupe la montrent. Composants : `moteur/src/formats/quotidien.tsx`.
Exemple complet : `exemples/styles/lepourquoi.tsx`.

## Choisir le sujet

- **Le spectateur doit se reconnaître dans la première seconde** : « ça m'est arrivé ce matin », « j'en ai un dans ma
  poche ». Une chose de son corps, de sa maison, de sa cuisine, de son téléphone, de la rue, de son animal. Jamais une
  curiosité lointaine (un animal rare, un pays) : c'est le rôle d'autres styles.
- **La réponse doit surprendre** : le sujet est bon seulement si la vraie raison n'est pas celle que tout le monde croit
  (« la peau boit l'eau » → non, ce sont les nerfs) ou si personne ne s'était jamais posé la question (le trou du
  capuchon). Une réponse évidente (« on bâille parce qu'on est fatigué ») ne fait pas une vidéo.
- Le sujet vient de la carte de la demande comme pour tous les styles (`recettes/demande.md`) : les « pourquoi » qui ont
  déjà cartonné, traités par un angle à la chaîne.

## Écrire

- **La vérité avant tout** : chaque fait vérifié dans au moins deux sources sérieuses (universités, revues scientifiques,
  encyclopédies, organismes officiels). Quand les chercheurs ne sont pas d'accord, on le dit simplement (« la piste la
  plus sérieuse », « les chercheurs pensent que… ») ; jamais une hypothèse présentée comme certaine. Jamais un chiffre sur
  les gens inventé (« 90 % des gens… ») : seule une vraie enquête publiée, rangée dans `faits`, le permet.
- **Pas de conseil de santé, jamais** (règle de `corps`, `psycho`) : on explique ce qui se passe, on ne dit jamais quoi
  prendre ni quoi faire pour se soigner, et on ne rassure ni n'inquiète sur un cas personnel. Pas de « remède ». Si le
  sujet touche au corps, une phrase neutre suffit (« si ça dure, c'est une question pour un médecin »), sans détail.
- **La structure** (20 à 35 s, `courte` ; 45 à 60 s pour un sujet à plusieurs causes) :
  1. **La question, déjà vécue**, puis le verrou (« Le début », ci-dessous).
  2. **Le nom** si la chose en a un (`GrosMot` : « LA MYOKYMIE ») : les gens adorent apprendre le vrai mot.
  3. **Ce qui se passe vraiment, étape par étape** (`Chaine` : 3 ou 4 étapes, chacune en 2 à 4 mots) : c'est le cœur de la
     vidéo. Clair d'abord : quelqu'un qui n'a jamais ouvert un livre de biologie comprend chaque étape.
  4. **Le détail fou** aux deux tiers (la relance la plus forte) : le fait que personne ne connaît (« un doigt dont le nerf
     est coupé ne se fripe pas »), montré de près (`LoupeQuotidien`).
  5. **La chute** : une réponse en une image (`Coche`) puis la question au spectateur (`FinQuotidien` : « Ça
     t'arrive aussi ? », « Tu le savais ? ») ; jamais « abonne-toi » (sauf série).
- **Raconter comme à un ami** : « et là », « sauf que », des questions au spectateur, des phrases courtes. Les relances
  de `recettes/ecriture.md` s'appliquent : chaque étiquette de partie (`Rubrique`) en est une, notée dans le story-board.

## Le début

- **Image 0** : le visage **vit déjà la chose** (l'œil qui saute, la main fripée), avec l'objet ou la scène à côté ; le titre fixe pose la question en 4 à 9 mots : pas d'autre gros texte, il la redirait.
- **Quand le sujet est un objet, on le voit en grand dès l'image 0 et pendant toute la première phrase** ; le décor d'époque, l'inventeur ou le chantier viennent après (vu en vrai : trois secondes de mine en 1870 avant de voir la poche du jean).
- **Première phrase** : la question au spectateur, tutoyé, sur ce qu'il a vécu (« Pourquoi ta paupière se met à trembler toute seule ? »).
- **Juste après** : ce que tout le monde croit, barré (« Tu crois que c'est la fatigue ? Pas seulement. »), ou « Ça a un nom. ».
- **Leviers** : `toi`, `curiosite`, `renversement`, `alerte` (jamais sur le corps : seulement les objets et la maison). **Le piège** : une définition savante, ou une réponse évidente.

## Monter les plans (`import {PlanQuotidien, Rubrique, Tete, …} from '../formats'`)

- **`<PlanQuotidien titre debut palette?>`** sur chaque plan : le fond (la nuit violette par défaut, ou les fonds de
  l'identité de la chaîne), et le **titre fixe** sous les onglets des applications (y 190), avec sa barre. Le `titre` est
  **le même sur tous les plans** (la question de la vidéo, 4 à 9 mots) ; `debut` = le début du plan en secondes dans la
  vidéo (la barre avance alors juste, de 0 au début à pleine à la fin).
- **Zones** : titre 190-340 (sa barre est le bord du bas), étiquette de partie 366, scène 450-1300, sous-titres en bas
  (`"sousTitres": "bas"`). Rien d'important sous 1320.
- **La chose se VOIT, elle ne se remplace pas par un émoji** : c'est ce qui sépare une vidéo qu'on regarde d'un diaporama. Au
  moins **deux dessins à toi** par vidéo, dans `<DessinQuotidien>` (la toile SVG 1080 × 1920) : la scène vécue (la main dans le
  bain) et **le mécanisme ouvert en deux**, qui bouge pour de vrai, calculé à partir du temps (`serre`, `plisse` de 0 à 1 :
  l'eau arrive, le message part, les vaisseaux se serrent, la peau se plisse). Regarde `Main` et `Doigt` dans l'exemple :
  formes rondes, aplats, une ombre, un détail qui dit tout de suite ce que c'est (l'ongle dit « doigt »).
- **`<Rubrique texte ton t0>`** : l'étiquette de la partie, qui saute en arrivant (`ton` : `clair` pour ce qu'on vit, `alerte`
  pour ce qu'on croit à tort ou le détail fou, `vif` pour la vraie raison, `ok` pour la bonne nouvelle). 2 à 4 mots en
  majuscules. Une par plan, qui change à chaque partie.
- **`<Etapes etapes y>`** : la légende du mécanisme dessiné, une étape à la fois avec son numéro ([temps, 2 à 4 mots]) ;
  chaque étape arrive pile sur le mot de la voix, en même temps que le dessin change.
- **`<Tete humeur effet peau cheveux coiffure regard buste>`** : le visage rond qui vit la chose. Il est **quelque part** (dans
  le bain, sur l'oreiller, derrière un bureau que tu dessines devant lui), ou il a son `buste` : jamais une tête qui flotte. Humeurs : `neutre`, `sourire`,
  `surpris`, `inquiet`, `fatigue`, `ravi`, `grimace`. Effets : `tic` (l'œil droit qui saute), `eclairs`, `zzz`, `sueur`,
  `question`, `idee`, `frisson` (il tremble). Il cligne tout seul. Varie la peau, les cheveux et la coiffure d'une vidéo à
  l'autre, mais **garde le même visage dans toute une vidéo**. `t0` négatif : déjà là à l'image 0.
- **`<Icone e effet>`** : un grand émoji dans un halo (l'objet, l'organe, la scène) ; effets `pulse`, `eclairs`, `tourne`, `zzz`.
- **`<Tuiles items colonnes>`** : les causes ou les exemples, une tuile par cause, qui arrivent une à une ([temps, émoji ou
  dessin, 2 à 4 mots]) ; 4 au plus en 2 colonnes, 6 en 3 colonnes. À la place de l'émoji, un petit dessin à toi dans un carré de
  -100 à 100 (`<Pneu />` dans l'exemple) : obligatoire quand l'émoji montre autre chose (🛞 est une roue de charrette). La
  première à 0 ; la place des suivantes se voit déjà.
- **`<Chaine etapes>`** : ce qui se passe, dans l'ordre, relié par des flèches ; la dernière étape (le résultat qu'on
  voit) est en couleur vive. Elle **résume** le mécanisme après l'avoir montré ; elle ne le remplace que s'il ne se dessine pas.
- **`<LoupeQuotidien e vers legende>`** : le détail de près, avec son trait vers la chose regardée ; un dessin à toi en
  `children`, centré en 0, 0, vaut mieux qu'un émoji.
- **`<GrosMot>`** (le nom savant, un chiffre court), **`<Coche ok>`** (vrai / faux), **`<FinQuotidien question sous>`**.
- **La fin revient au lieu du début** (le même bain, la même main) avec `<FinQuotidien>` par-dessus : la vidéo reboucle.

## Rythme

Quelque chose de nouveau toutes les 1,5 à 2 s : une tuile, une étape de la chaîne, une étiquette, la loupe, l'effet du
visage. Un plan par partie (3 à 5 s), jamais le même plan plus de 5 s.

## Sous-titres

`"sousTitres": "bas"` (les mots importants ressortent dans la couleur vive de la chaîne).

## Pièges

- Une hypothèse dite comme un fait, une explication « qu'on lit partout » mais fausse : vérifie dans deux sources sérieuses.
- Une phrase sur ce que font les gens (« presque plus personne n'en porte ») sans enquête : c'est un chiffre inventé, déguisé. Dis ce que le spectateur voit chez lui.
- Un conseil de santé, un remède, un « ce n'est pas grave » sur un symptôme : interdit.
- Un sujet que personne ne vit (une maladie rare, un objet de collection) : ce n'est pas ce style.
- Le visage partout et rien d'autre : il ouvre et il ferme la vidéo ; au milieu, ce sont les icônes et la chaîne des causes
  qui expliquent.
- Un titre qui change d'un plan à l'autre : c'est toujours la même question, du début à la fin.
