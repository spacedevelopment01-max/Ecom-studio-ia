# Nouveauté « Pub de ma boutique » (style `boutique`)

Seulement dans la copie personnelle du vendeur de Clap, jamais vendue. Clap fait une **vraie publicité** pour la boutique en
ligne de l'utilisateur, à partir de son lien : il lit tout le site comme le ferait une agence, comprend ce qui est vendu, à
qui et pourquoi, puis construit la pub avec les moyens du plateau (scènes dessinées, formats animés, photos et vidéos des
produits), aux couleurs et aux polices de la boutique. **Une pub qui ne fait que montrer des captures du site est ratée.**
Exemples complets, à lire avant la première pub : `modules/boutique/exemple.tsx` (le bonhomme bâton, texte
`exemple-texte.txt`) et `modules/boutique/exemple-presentateur.tsx` (le présentateur, texte `exemple-texte-presentateur.txt` :
**chaque construction a son propre texte**, jamais le texte d'une autre), `exemple-config.json`,
et la fiche de lecture qui les a guidés, `modules/boutique/exemple-fiche.json` (jamais pour en recopier les mots : chaque boutique a les siens).
Les briques sont dans `moteur/src/modules/boutique/index.tsx`.

## Quand

- Une demande `nouvelle_video` avec `style` = `boutique` : `sujet` est le lien de la boutique (la page l'exige). `categorie`
  = null. Ce style ne se propose jamais tout seul (ni dans les idées, ni dans le programme, ni à la mise en route).
- Durée : `tres_courte` ou `courte` (20 à 35 s), sauf si la demande dit autre chose.

## 0. Le carnet des pubs (avant tout, et à la fin)

L'utilisateur peut publier **jusqu'à 4 pubs par jour** pour la même boutique : elles ne doivent jamais se ressembler.
1. Avant d'écrire : `python3 modules/boutique/carnet.py donnees/comptes/<compte> voir <lien>` (gratuit). Il dit ce qui est
   déjà pris aujourd'hui (constructions, voix, types de client, façons d'accrocher), les pubs des 7 derniers jours, toutes les
   accroches déjà dites, et les constructions et façons d'accrocher qui ont le plus reposé (prends d'abord celles-là).
2. Avant de calculer la voix : `carnet.py … verifier '<json de la pub>'` ; s'il trouve un problème, change ce qu'il dit.
3. Une fois la vidéo montée et vérifiée : `carnet.py … noter '<json de la pub>'` (il refuse une pub trop proche d'une autre).
La pub = {boutique (le lien), video (son id), construction, client (le type de client visé, une situation tirée de
`pour_qui`), accroche (la première phrase dite), mecanisme, voix (id), musique (ambiance), decor, premiere_image (ce qu'on voit
à l'image 0)}. Les règles : jamais deux fois la même accroche ; le même jour, une construction, une voix, un type de client et
une façon d'accrocher différents à chaque pub ; sur 7 jours, jamais 3 de ces choses en commun avec une autre pub, ni la même
première image. Varie aussi les images du site d'une pub à l'autre et la musique (`energique`, `joyeuse`, `douce`, `aventure`…).
Chaque pub relit le site (étape 1 ci-dessous, gratuite) : un nouveau produit, un nouveau texte ou une nouvelle vidéo du site
sont autant d'idées neuves.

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

Chaque accroche est une **façon de construire la pub**, choisie d'après la fiche et le carnet (`mecanisme` = son nom), une
seule conseillée. Les 8 constructions possibles (leur nom dans le carnet entre parenthèses), avec les formats du plateau (`../formats`) :
- **Le présentateur** (`presentateur`) : un personnage devant un écran présente la boutique, sa bouche suit la voix (`PlanPresentateur`, avec
  `personnage` = un personnage composé pour cette pub, du genre et de l'âge de la voix : `python3 outils/personnage.py
  --options` ; le décor dont l'écran va le mieux aux couleurs de la boutique). L'écran montre ce que dit la voix : les vraies
  vidéos et photos du site (`Photo`, avec `video` et `depuis`), une liste (`Liste`), un chiffre du site (`GrosChiffre`), le
  logo à la fin. Ses propres bulles font les sous-titres.
- **Le problème, puis la solution** (`bonhomme`, le bonhomme bâton) : une scène dessinée (`PlanBh` aux couleurs de la boutique, `Bonhomme`, `PictoBh`,
  `BulleBh`, `OnomatopeeBh`) montre la galère du client (`probleme`), puis le produit arrive et la règle.
- **La démonstration** (`demonstration`) : le vrai produit en grand (photos et vidéos du site : `Photo`, `Telephone` avec une vidéo), ses
  bénéfices un par un (`Puces`, `CocheBh`).
- **Avant / après** (`avant_apres`, avec `AvantApres`) : la vie sans, la vie avec, d'après ce que le site promet.
- **Les raisons** (`raisons`, avec `IntroClassement`, `Place`) : 3 raisons de choisir la boutique, chacune prise dans la fiche.
- **Le chiffre** (`chiffre`, avec `Compteur`) : seulement un chiffre écrit sur le site.
- **Le mème** (`meme`, avec `MemeDeuxCases`, `MemeReaction`) : une situation que tout le client reconnaît, puis la marque.
- **La scène vue par le client** (`scene_client`) : une petite histoire dessinée à la première personne (« Moi, le soir où… »),
  vue par ce type de client, sans jamais faire croire à un vrai témoignage (aucun avis, aucun prénom de client).
Les façons d'accrocher (`mecanisme` du carnet) : `question`, `galere`, `promesse`, `chiffre` (un chiffre du site), `scene`,
`mystere`, `defi`, `contre_pied`.
Les 3 accroches ne se ressemblent pas : trois constructions, trois premières phrases, trois premières images.

## 4. Écrire

- **L'accroche, à chaque pub** : la première phrase dite est une vraie phrase d'accroche (6 à 12 mots, une question, une
  galère ou une promesse qui donne envie de rester), dite dès la première seconde et **écrite en très grand dès la première
  image** (`Grand` ou `Titre` avec `taille` 100 ou plus et `t0={-1}`, ou le grand titre d'une scène) ; jamais une simple
  indication (« Deux heures du matin. ») ni un titre petit. Regarde l'image 0 : si l'accroche ne se lit pas d'un coup d'œil
  sur un téléphone, refais-la.
- **Chaque construction a son propre texte** : une pub au présentateur et une pub au bonhomme pour la même boutique n'ont
  jamais le même texte, ni la même accroche, ni le même ordre d'arguments (le carnet le vérifie pour l'accroche).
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

- Imports : `../modules/boutique` (Decor, PolicesMarque, Titre, Grand, Nombre, Photo, Vitrine, Puces, Tampon, Telephone, Ordinateur,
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
- Les photos des produits restent entières : jamais déformées, jamais coupées au milieu du produit (`<Photo … entier />` :
  le produit entier, posé sur un fond flou de sa propre photo, quand son cadre ne va pas à la carte).
- **Le produit en studio** (depuis 3.18) : `<Vitrine m={M} src=… legende=… />` pose le vrai produit sur un socle éclairé à
  la couleur de la marque, avec son ombre et son reflet, comme une photo de catalogue haut de gamme. Un produit sur fond
  blanc ou uni se détoure d'abord (`python3 outils/autocollant.py photo <fichier> <dossier> --id <id>`, gratuit) et se pose
  avec `detoure` ; sinon la photo est posée en cadre sur le socle. C'est la meilleure image pour « ce que c'est » et pour
  l'arrivée du produit dans « le problème, puis la solution » : au moins un plan `Vitrine` par pub qui vend un objet.
- **La première image est déjà forte** (`t0={-1}` sur les éléments du premier plan) et l'accroche y est écrite en très grand. Une scène, une idée : un plan par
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

Note la pub dans le carnet (`carnet.py … noter`, partie 0) avant d'écrire `video`.
`publication` : le titre dit ce que vend la boutique, la description reprend la promesse, redit « Commente « je veux » »
et donne le lien de la boutique ; `commentaire` (le commentaire épinglé) dit la même chose. 5 hashtags au plus ; rien qui
ne soit écrit sur le site. Les personnes qui commentent reçoivent le lien de l'utilisateur lui-même : Clap ne répond à
aucun commentaire.
