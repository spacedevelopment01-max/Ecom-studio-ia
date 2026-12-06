# Nouveauté « Pub de ma boutique » (style `boutique`)

Seulement dans la copie personnelle du vendeur de Clap, jamais vendue. Clap fait une **vraie publicité** pour la boutique en
ligne de l'utilisateur, à partir de son lien : il lit tout le site comme le ferait une agence, comprend ce qui est vendu, à
qui et pourquoi, puis construit la pub avec les moyens du plateau (scènes dessinées, formats animés, photos et vidéos des
produits), aux couleurs et aux polices de la boutique. **Une pub qui ne fait que montrer des captures du site est ratée.**
Exemples complets, à lire avant la première pub : `modules/boutique/exemple.tsx` (le bonhomme bâton) et
`modules/boutique/exemple-presentateur.tsx` (le présentateur), le même texte (`exemple-texte.txt`), `exemple-config.json`,
et la fiche de lecture qui les a guidés, `modules/boutique/exemple-fiche.json` (jamais pour en recopier les mots : chaque boutique a les siens).
Les briques sont dans `moteur/src/modules/boutique/index.tsx`.

## Quand

- Une demande `nouvelle_video` avec `style` = `boutique` : `sujet` est le lien de la boutique (la page l'exige). `categorie`
  = null. Ce style ne se propose jamais tout seul (ni dans les idées, ni dans le programme, ni à la mise en route).
- Durée : `tres_courte` ou `courte` (20 à 35 s), sauf si la demande dit autre chose.

## 1. Lire la boutique (avant d'écrire quoi que ce soit)

1. `python3 modules/boutique/visiter.py <dossier de la vidéo> <lien> --produits 3` (gratuit, environ une minute). Tout arrive
   dans `<dossier>/medias/boutique/`.
2. **Lis `lecture.md` en entier** : tout le texte du site, partie par partie (accueil, pages « à propos », questions,
   offres, quelques pages produit), avec la hauteur de chaque partie dans la page.
3. **Regarde chaque capture et chaque image** (`ecran-*.jpg`, `page-*.jpg`, `produit-*.jpg`, `ordinateur.jpg`, `images/`) :
   ce qu'on y voit, ce qui est beau, ce qui est mal cadré. Un bandeau de cookies resté ouvert ou une page vide : relance l'outil.
4. Écris `medias/boutique/fiche.json`, la lecture d'un professionnel de la publicité. Chaque élément porte `source` : la
   phrase exacte du site d'où il vient (et sa page).
   ```json
   {"nom": "", "vend": "ce qui est vendu, en une phrase simple", "pour_qui": ["2 ou 3 situations de client"],
    "probleme": "la galère de ce client avant", "promesse": "", "benefices": ["3 au plus"], "preuves": [""],
    "objections": [{"question": "", "reponse": ""}], "offre": "essai, garantie, livraison… seulement si c'est écrit",
    "mots_du_site": ["les expressions de la marque, à reprendre telles quelles"], "ton": "",
    "images_fortes": [{"fichier": "", "on_y_voit": ""}], "appel": "le bouton principal du site"}
   ```
   Ce qui n'est pas écrit sur le site n'existe pas : laisse le champ vide.

## 2. Ce qui ne se fait jamais

- **Rien d'inventé** : aucun avis, aucune note, aucun nombre de clients, aucun chiffre, aucun délai, aucune promo qui ne soit
  écrit tel quel sur le site. **Aucun prix**, même écrit sur le site (il change et vieillit la pub), sauf si l'utilisateur le
  demande. Aucune promesse de gain. Ni « le meilleur », ni « n°1 » sans une preuve écrite sur le site.
- Aucun concurrent nommé, aucune personne réelle qui ne soit déjà sur les images du site, aucun avis client fabriqué.
- Le chiffre qu'on dit est celui du site, au jour de la visite (relis `lecture.md` : un chiffre change d'une visite à l'autre).

## 3. Les 3 accroches : 3 constructions de pub différentes

Chaque accroche est une **façon de construire la pub**, choisie d'après la fiche (`mecanisme` = son nom), une seule
conseillée. Les constructions possibles, avec les formats du plateau (`../formats`) :
- **Le présentateur** : un personnage devant un écran présente la boutique, sa bouche suit la voix (`PlanPresentateur`, avec
  `personnage` = un personnage composé pour cette pub, du genre et de l'âge de la voix : `python3 outils/personnage.py
  --options` ; le décor dont l'écran va le mieux aux couleurs de la boutique). L'écran montre ce que dit la voix : les vraies
  vidéos et photos du site (`Photo`, avec `video` et `depuis`), une liste (`Liste`), un chiffre du site (`GrosChiffre`), le
  logo à la fin. Ses propres bulles font les sous-titres.
- **Le problème, puis la solution** (le bonhomme bâton) : une scène dessinée (`PlanBh` aux couleurs de la boutique, `Bonhomme`, `PictoBh`,
  `BulleBh`, `OnomatopeeBh`) montre la galère du client (`probleme`), puis le produit arrive et la règle.
- **La démonstration** : le vrai produit en grand (photos et vidéos du site : `Photo`, `Telephone` avec une vidéo), ses
  bénéfices un par un (`Puces`, `CocheBh`).
- **Avant / après** (`AvantApres`) : la vie sans, la vie avec, d'après ce que le site promet.
- **Les raisons** (`IntroClassement`, `Place`) : 3 raisons de choisir la boutique, chacune prise dans la fiche.
- **Le chiffre** (`Compteur`) : seulement un chiffre écrit sur le site.
- **Le mème** (`MemeDeuxCases`, `MemeReaction`) : une situation que tout le client reconnaît, puis la marque.
Les 3 accroches ne se ressemblent pas : trois constructions, trois premières phrases, trois premières images.

## 4. Écrire

- Les règles d'écriture de Clap valent (accroche des 2 premières secondes, phrases courtes, tutoiement, voix de la troupe,
  `outils/ecriture.py`). L'ordre d'une pub : **l'accroche** (la galère ou la promesse la plus forte) → **ce que c'est** (le
  nom de la marque dit avant la 6ᵉ seconde) → **2 ou 3 preuves ou bénéfices** pris dans la fiche → une objection levée si
  le site y répond → **la promesse redite** → **l'appel**. L'appel, par défaut, est celui des publications : « Si tu le veux aussi, commente
  « je veux ». » (avec ces mots), et la fin affiche « Commente « JE VEUX » » ; « Le lien est juste en dessous » seulement
  si l'utilisateur le demande.
- Chaque phrase se comprend par quelqu'un qui ne connaît ni la marque ni son métier. Reprends les mots du site
  (`mots_du_site`) : c'est la voix de la marque.
- `faits` = [{fait, sources: [{nom: "le site de <marque>", url: la page}]}] : ici la source est le site lui-même (ce que la
  marque dit d'elle), pas deux sources sur le web.
- Le story-board (`texte`) dit pour chaque phrase la scène qu'on voit, jamais « une capture du site » à chaque ligne.

## 5. Monter

- Imports : `../modules/boutique` (Decor, PolicesMarque, Titre, Grand, Nombre, Photo, Puces, Tampon, Telephone, Ordinateur,
  Loupe, Fin, SousTitres, marque, themeBh, papierMarque, vient), `../formats` (PlanBh, Bonhomme, PictoBh, BulleBh, OnomatopeeBh, CocheBh,
  EntoureBh, Compteur, AvantApres, IntroClassement, Place, MemeDeuxCases…) et `../formats/trait` (Fleche, Trace).
- **La marque** : `const M = marque({...})` d'après `couleurs.json` (le fond du site, la couleur de ses boutons en
  `accent`, le texte posé sur ses boutons en `surAccent`) et `polices.json` (`titres` et `corps` = les familles du site,
  `fichiers` = la liste de `polices.json`, recopiée telle quelle). Vérifie que le texte se lit bien sur le fond.
- **Chaque plan** porte un titre de la marque (`Titre` ou `Grand`, avec un mot à la couleur de la marque) et
  `<SousTitres m={M} debut={début du plan} />`. Une scène dessinée : `<PlanBh fond={themeBh(M)}>` avec les dessins
  dedans (un papier clair teinté de la marque, l'encre à sa couleur sombre : les dessins du plateau sont faits pour lui),
  puis **à côté** (pas dedans) `<PolicesMarque m={M} />`, le `Titre` et les `SousTitres` avec `papierMarque(M)` (le
  texte sombre sur le papier). Les autres plans commencent par `<Decor m={M} />`. Alterne : scène dessinée, plan sombre de
  la marque (le produit, ses vraies vidéos, ses chiffres avec `Nombre`), scène dessinée…
- **Répartition** : au moins la moitié des plans sont des scènes construites (dessins, formats, produits en grand). Le site
  filmé (`Telephone` avec `page-entiere.jpg`, `Loupe`, `Ordinateur`) sert à **2 plans au plus** : « c'est ici » et une vraie
  démonstration. Pour la `Loupe`, la position d'une partie dans la page est la hauteur écrite dans `lecture.md`.
- Les photos des produits restent entières : jamais déformées, jamais coupées au milieu du produit.
- **La première image est déjà forte** (`t0={-1}` sur les éléments du premier plan). Une scène, une idée : un plan par
  phrase, ou presque.
- **La fin** : `Fin` (bouton « Commente « JE VEUX » », bulle de commentaire ; `icone="fleche"` pour un lien) avec le logo (`images/logo-detoure.png`, le logo du site sans son fond ; sinon `images/logo.*` s'il
  est propre sur le fond), la promesse et l'appel.
- Les dessins ne se chevauchent pas (un picto sur une tête, une étiquette coupée au bord) : vérifie-le sur les images.
- `config.json` : `"sousTitres": "aucun"` (les sous-titres sont ceux de la marque), une musique composée (`energique`,
  `joyeuse` ou `douce` selon le ton du site), `"fort"` = la seconde où le produit apparaît ; des bruitages seulement pour une
  action qu'on voit (« Fabriquer la vidéo »).
- Vérifie avec quelques images (`python3 outils/rendu.py <dossier> --images 0,3,7,…`, une par plan) : regarde-les toutes,
  corrige, puis le rendu final et `outils/verifier.py`.

## 6. Publier

`publication` : le titre dit ce que vend la boutique, la description reprend la promesse, redit « Commente « je veux » »
et donne le lien de la boutique ; `commentaire` (le commentaire épinglé) dit la même chose. 5 hashtags au plus ; rien qui
ne soit écrit sur le site. Les personnes qui commentent reçoivent le lien de l'utilisateur lui-même : Clap ne répond à
aucun commentaire.
