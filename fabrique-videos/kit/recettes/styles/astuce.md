# 💡 L'astuce du quotidien (`astuce`)

Une astuce utile, montrée pas à pas (« Étape 2 sur 3 ») avec de vrais objets photographiés sur un plan de travail au soleil,
qui bougent tout seuls. **Jamais de main ni de personne** : l'avocat tombe tout seul dans le sac, le bocal se secoue tout seul.
Composants : `moteur/src/formats/astuce.tsx` et `astuce-objets.tsx`. Exemple complet : `exemples/styles/astuce.tsx`.

## Écrire

- **L'astuce doit être vraie et vérifiée** (`recettes/faits.md`, deux sources sérieuses : sites de cuisine reconnus,
  universités, organismes publics). On dit **pourquoi** elle marche (le gaz de la banane, l'air entre la coquille et
  l'œuf…) : c'est ce qui la rend crédible et partageable. Une promesse exagérée (« en 3 secondes » si ça en prend 20) est
  interdite : le spectateur essaie, et il revient le dire en commentaire.
- **Les astuces dangereuses sont refusées** : produits ménagers mélangés, électricité, feu, gaz, médicaments, enfants ou
  animaux exposés, tout ce qui abîme un objet coûteux.
- **Le déroulé** : 2 à 4 étapes, une phrase chacune, qui commence par un verbe (« Mets… », « Ajoute… », « Ferme… »). La
  voix dit « Étape 1 : » ; la carte du bas l'écrit toute seule. Puis **le pourquoi** (une ou deux phrases), puis **le
  piège** à éviter (le plastique, l'eau trop chaude…) : c'est la relance des deux tiers.
- **La chute** : le résultat montré en grand (l'avocat coupé, l'œuf parfait), et une dernière phrase qui reprend la
  promesse ou le héros de l'astuce (« Merci la banane. »).
- **Durée** : 20 à 35 s (`tres_courte` ou `courte`). Une astuce qui demande plus d'une minute n'est pas une astuce.

## Le début

- **Image 0** : le problème que tout le monde connaît, déjà à l'écran (l'avocat dur comme une pierre, le nœud, la tache). Le titre du plan dit le résultat (« Un avocat mûr en 1 à 3 jours »), la promesse en couleur (`accent`).
- **Première phrase** : le problème et la promesse vraie, chiffrée si elle l'est vraiment.
- **Juste après** : la première étape commence.
- **Leviers** : `toi`, `satisfaction`, `alerte` (le geste qu'il fait de travers). **Le piège** : une promesse exagérée.

## Monter les plans (`import {PlanAstuce, …} from '../formats'`)

- **Chaque objet réagit, et le pourquoi se voit** : c'est ce qui sépare ce style d'un diaporama. L'œuf tombe : l'eau saute
  (`plouf`) ; on secoue : la coquille se fêle, puis s'en va (il change d'`etat` au bon moment). **Le pourquoi a son dessin à toi,
  de tout près, dans `<LoupeAstuce>`** : l'eau qui se glisse sous la coquille et la soulève (`SousLaCoquille` dans l'exemple),
  l'air qui sort, la graisse qui se décroche ; il bouge, calculé à partir du temps. Une chose de neuf toutes les 1,5 à 2 s.
- **Pose les objets sur la table avec `pied`** (là où ils la touchent : 980 au fond, 1130 au milieu, 1190 tout devant), jamais avec
  `y` : `<Oeuf x={540} pied={1150} s={1.7} />`. Leur ombre au soleil vient toute seule. Deux objets à des `pied` différents
  donnent de la profondeur : celui de devant s'écrit après celui de derrière.
- **Grand** : l'objet vedette prend la moitié de la largeur de l'écran (`Oeuf` `s` = 1,7, `Casserole` 1,2, `Bocal` 1,2, `Avocat` 1,6). Rien au-dessus de y = 480.
- **`<PlanAstuce palette decor titre accent etapes etape carte chrono zoom table>`** : `palette` = la couleur du mur (`menthe`, `peche`, `ciel`,
  `citron`, `lavande`, `ardoise`), elle change d'un plan à l'autre ; **`decor` = où l'on est**, le même pendant toute la vidéo : `cuisine`, `eau` (la salle
  d'eau, le ménage, la beauté), `atelier` (l'établi, la voiture, la technique), `jardin` ; sans lui : la cuisine. `table={false}` : un mur seul, pour une loupe,
  une course ou des étagères (`<Etagere x={540} y={800} />` : les objets y posent leur `pied` à 802).
  `etapes` = les noms courts des étapes (2 à 3 mots chacun, ex. `['Dans le sac', 'La banane', 'On
  ferme']`), `etape` = l'étape en cours (1, 2, 3 ; 0 = aucune ; au-delà du nombre d'étapes = toutes cochées).
  `carte` = {texte, etiquette?, debut?} : sans `etiquette`, elle écrit « ÉTAPE 2 SUR 3 ». `chrono={<ChronoAstuce texte="3 s" />}`
  ou `<ChronoAstuce de={0} a={20} unite="s" duree={2} />` (le minuteur compte). Le titre est visible dès l'image 0.
- **Zones** : place tes objets entre y = 480 et 1230 ; le format les resserre lui-même au-dessus de la carte, qui finit à 1384 (le minuteur se pose sur son coin), et les sous-titres viennent dessous.
- **Les objets de l'atelier** (tous avec `x pied s rot debut entree` ; `entree` = `pop`, `tombe` (tombe d'en haut et rebondit), `gauche`,
  `droite`, `aucune` ; `x`, `pied`, `s`, `rot` acceptent des clés `[[temps, valeur], …]`) :
  - ce qui contient (ce que tu mets entre les balises est vraiment dedans, centré en 0, 0) : `Bocal` (`eau` 0 à 1, `couleur` d'un autre liquide, `secoue`,
    `ouvert` : son couvercle se pose à droite, garde-lui 500 points, `plouf` = le moment où quelque chose tombe dedans), `VerreAstuce` (`niveau`, `couleur`, `bulles`, `glacons`),
    `Bol` (`contenu` = la couleur de ce qu'il y a dedans, `niveau`, `opaque` pour une pâte ou une sauce), `Casserole` et `Poele` (`bout`, `feu` : sur le réchaud), `SacPapier` (`ferme` 0 à 1, `transparent`,
    `plastique` = un sachet, `gouttes`) ;
  - `Oeuf` (`etat` = `entier`, `fele`, `epluche`, `coupe`, `colle` : la coquille qui ne part pas), `Coquilles`, `Avocat` (`mur` 0 à 1, `coupe`,
    `dur`), `Banane` (`mur`), `PommeAstuce`, `Citron`, `Cuillere`, `Saliere` (`verse`), `Planche` (à découper, posée à plat), `Bouteille` (sans marque ; `verse` = [début, fin], `vers` = [x, y] là où ça tombe).
- **Tout le reste : `<Chose e="👟" x pied taille geste quand>`.** N'importe quel émoji devient un objet 3D posé sur la table, avec son ombre
  (`python3 outils/objets.py --chercher "<mot>" "<mot>" --style astuce` trouve le bon ; `taille` = la hauteur qu'on lui voit, 250 à 420). `geste` = ce qu'il fait tout seul, de `quand[0]` à `quand[1]` : `secoue`, `tremble`, `frotte` (une éponge qui va et vient),
  `trempe` (il descend de `course` points et remonte), `verse` (`coule` = la couleur, `vers` = [x, y]), `bondit`, `roule`, `ecrase`, `coupe` (en deux), `fume`, `gele`. À la place de `e`, un dessin à toi entre
  les balises (centré en 0, 0, de -150 à 150, au niveau de `recettes/dessin.md`).
- **Effets** : `Filet` (un liquide qui coule `de` un point `a` un autre), `Vapeur`, `Tache` (`part` de 1 à 0 : elle s'en va), `Tissu` (un linge à plat : `motif` = `uni`, `carreaux`, `rayures`), `Gaz` (un gaz invisible rendu visible, avec son nom), `Plouf` (une éclaboussure), `Etincelles` (c'est réussi), `Verdict` (grande croix
  rouge ou coche verte avec `bon`), `Repere` (une étiquette en carton reliée à un point par une ficelle), `LoupeAstuce` (`x y r vers`), `DureesAstuce` (« sans l'astuce »
  contre « avec » : une **course contre la montre**, la plus courte a fini pendant que l'autre peine ; `objet` = le petit objet
  qui mène chaque ligne, un émoji ou `<Oeuf x={0} y={0} s={0.6} entree="aucune" />`), et les gestes de `'../gestes'`.
- **Pas de halo, de lueur ni de rayon par habitude** derrière un objet : la lumière, c'est le soleil du décor. **Jamais de main, de bras ni de visage humain.**
- **Rapide à monter** : un dessin à toi garde sa forme et bouge avec `transform` (translate, rotate, scale) ; une forme dont le tracé change à chaque image se remodèle à chaque image. L'eau, la vapeur, un trait fin : `data-argile="plat"`.

## Varier d'une vidéo à l'autre

Change de palette et de décor selon le thème (cuisine : `menthe`, `peche`, `citron` ; maison et ménage : `ciel`, `lavande`, décor `eau` ;
bricolage, voiture : `ardoise`, `atelier` ; plantes : `citron`, `jardin`), de structure (pas à pas ; « tu le fais mal / la bonne façon » avec `Verdict` ; « sans /
avec l'astuce » avec `DureesAstuce`), et de rythme (une astuce en 3 étapes, ou trois mini-astuces de 10 s sur un même thème).
Une chaîne d'astuces vit de ses séries : « Les astuces de la cuisine », « Ce que tu fais mal depuis toujours »…

## Sous-titres

**Les sous-titres sont dessinés par le format** (sous la carte, sur une pastille claire, le mot dit dans la couleur
d'accent) : mets `"sousTitres": "aucun"` dans `config.json` (sinon ils s'affichent deux fois). `sousTitres={false}` sur un
plan les cache.

## Pièges

- Une astuce fausse ou exagérée (le premier commentaire la démontera).
- Montrer une main, un bras, une silhouette « pour faire vrai » : interdit, les objets bougent seuls.
- Un objet qui flotte devant le mur : il lui manque son `pied`.
- Une étape à l'écran qui ne correspond pas à l'étape dite : `etape` change au moment où la voix dit « Étape 2 ».
- Une carte trop longue (plus de 60 caractères) : coupe la phrase, la voix dit le reste.
- Un nom de marque sur un objet (bouteille, boîte) : jamais.
