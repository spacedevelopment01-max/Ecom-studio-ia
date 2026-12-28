# 📍 Et si c'était chez toi ? (`cheztoi`)

Une zone, une île, un pays ou un endroit célèbre, **posé à sa vraie taille sur une ville que tout le monde connaît** : la zone interdite de
Tchernobyl sur Paris, l'île de Pâques sur Marseille, le cratère d'une météorite sur Lyon, le plus grand aéroport du monde sur Genève. Un vrai
morceau de terrain, avec ses falaises de terre, est posé sur la ville, vue du ciel et en relief ; les panneaux des lieux connus se plantent
dessus, et chacun est dedans ou dehors ; la caméra traverse le monde pour voir d'où il vient ; le terrain s'arrache du sol, vole et retombe
sur la ville dans la poussière. C'est la taille réelle qui saisit. Tout le mouvement est dans un seul composant, `<ChezToi>`
(`moteur/src/formats/cheztoi.tsx`). Exemple complet : `exemples/styles/cheztoi.tsx`.

## D'abord, les vraies distances (avant d'écrire un mot)

Une seule commande, gratuite, avec des noms français :

`python3 outils/poser.py <dossier> "Île de Pâques" --contour --sur Marseille --lieux Cassis Aubagne "Stade Vélodrome" "Rano Raraku"`

- **`--rayon <km>`** pour une zone ronde (une évacuation, un souffle, un cratère) ; **`--contour`** pour les vrais bords d'une île, d'un lac,
  d'un aéroport, d'un pays ; `--agrandie <km>` quand la zone grandit pendant l'histoire.
- **`--lieux`** : 3 à 5 lieux connus de tous, près de la ville (dedans, tout au bord, juste dehors), et 1 ou 2 du lieu d'origine.
- Elle prépare les cartes en relief et rend un **tableau** : la surface, la largeur, et pour chaque lieu sa vraie distance au centre et
  **DEDANS** ou **dehors**. Relis ce qu'elle a trouvé (le nom, la description) : si ce n'est pas le bon endroit, donne ses coordonnées,
  `"Nom=latitude,longitude"`. Un lieu « trop loin pour être vu » se remplace par un lieu plus proche.
- **Ces nombres sont ceux qui s'affichent : la voix dit les mêmes.** Si le tableau contredit ton idée (« la mairie est dehors »), c'est
  l'histoire qui change, jamais le nombre. La même commande se relance quand tu ajoutes un lieu : n'enlève pas les autres.

## Écrire

- **Le déroulé** : 1) la zone sur la ville (le début, ci-dessous) ; 2) le lieu d'origine et le fait, en deux phrases (quoi, où, quand) ; 3) la mesure (« trente kilomètres tout autour ») ; 4) le retour sur la ville, et les lieux connus un par un, du centre vers le bord, avec la distance du plus parlant ; 5) le rebondissement (ce qui y échappe de justesse, ou la zone qui a grandi) ; 6) la phrase qui ramène au spectateur (« Et toi, tu habites dedans ? »).
- **Les mesures sont sacrées** : le rayon ou la surface de la zone vient d'au moins deux sources (`faits`) ; les distances viennent du
  tableau. Ce qui est imaginé (le « et si ») se dit comme tel ; ce qui est vrai est vérifié.
- **Jamais une catastrophe récente** (moins de 10 ans) ni une moquerie des victimes ; le ton est saisissant, jamais
  amusé par le malheur.
- **La ville** : celle que la chaîne vise (Paris par défaut pour une chaîne française ; une autre grande ville sinon). Une
  version par grande ville peut faire une série.
- **Durée** : `courte` (20 à 35 s).

## Le début

- **Aucune présentation, et jamais une date d'abord.**
- **Image 0** : **la zone est déjà posée sur la ville**, à sa vraie taille, avec le titre permanent en haut. `<ChezToi>` le fait tout seul.
- **Première phrase** : ce que ça veut dire, concrètement, pour la ville que tout le monde connaît (ce qui disparaît, ce qui est touché).
- **Juste après** : un lieu connu de la ville, dedans ou tout au bord ; puis on part voir d'où vient cette zone.
- **Leviers** : `impossible`, `toi`, `vertige`. **Le piège** : ouvrir sur l'histoire de l'événement.

## Les images (toujours vraies)

- **La Terre** : les cartes de `outils/poser.py` (photos vues du ciel et vrais reliefs, sources libres). Leurs crédits sont dans
  `medias/carte/CREDITS.txt`, à mettre dans la description.
- **Le monument de la ville** (`repere`) : Notre-Dame, la tour Eiffel, un stade, planté au milieu : on reconnaît la ville tout de suite. Une vraie photo
  détourée par `python3 outils/autocollant.py photo`. **Un bâtiment dont le pied est caché** (arbres, voitures, clôture devant lui) se
  détoure avec `--bas-net` (et `--cadre` pour ne garder que lui) : le bas est coupé d'un trait droit, jamais en dents de scie le long des arbres.
- **Le lieu d'origine** (`photos`, 1 ou 2) : une vraie photo détourée de ce qu'on y voit (la grande roue de la ville abandonnée, une statue
  de l'île), jamais une photo carrée. Regarde chaque image détourée sur un fond vif (`autocollant.py planche`) avant le montage : un bord abîmé se refait.

## Monter les plans (`import {ChezToi} from '../formats/cheztoi'`)

Un seul plan, du début à la fin, comme dans l'exemple : tu donnes les lieux, les phrases et les moments ; `<ChezToi>` fait le terrain, les vols, les
panneaux, le mètre ruban, la poussière et la fin.

- **`titre`** : deux lignes courtes, `['Tchernobyl', 'posé sur Paris']` ; elles restent en haut jusqu'à la question.
- **`vols`** : les moments où la voix change d'endroit, `[départ vers le lieu d'origine, retour sur la ville]`. La caméra arrive une à deux
  secondes plus tard : laisse au moins 4 s à chaque endroit.
- **`lieux`** : `{nom, t, texte?, mesure?, etat?, fin?}`. `nom` = **exactement celui donné à `poser.py`** (la ville et la zone sont des lieux aussi :
  leur milieu) ; `t` = le mot qui le nomme ; `texte` = plus court sur le panneau (`'Orly'`) ; `mesure` = le moment où la voix dit sa distance :
  le mètre ruban se déroule jusqu'à lui et le nombre s'affiche tout seul (un ou deux par vidéo) ; `etat` = `['Évacué', t]`, le mot qui tombe
  sous le panneau : rouge (touché : le nom est barré), `'vert'` (sauvé) ou `'jaune'` (un doute), et `[[…], […]]` quand il change.
- **`phrases`** : `{texte, t, fin}`, une ou deux lignes de quelques mots sur le panneau lumineux ; jamais pendant un vol, jamais une phrase entière.
- **`photos`** : `{image, titre?, t, fin}` ; **`repere`** : le monument de la ville.
- **Ce qui arrive à la zone** : `rayon` = le moment où la voix dit sa taille (il se mesure) ; `explosion` = le moment de l'explosion (la fumée monte) ;
  `vide` = la zone se vide de sa couleur ; `agrandie` = le moment où elle grandit (avec `--agrandie`) ; `barrieres={false}` quand rien n'est interdit
  (une île, un aéroport : les bords gardent leur forme, sans barrière).
- **`sol`** : `'ville'` (d'office pour une zone ronde) = on voit la ville DANS la zone : une évacuation, un souffle ; `'origine'` (d'office pour des vrais
  bords) = le terrain d'origine arrive avec elle : une île, un cratère, un pays.
- **`depart="zone"`** seulement si la voix commence par le lieu d'origine (déconseillé : la première image doit montrer la ville).
- **La fin** : `question` = le moment où la voix la pose, `texte` = une ou deux lignes, `fin` = la durée de la vidéo.
- Rien d'autre à dessiner, et pas de halo, de radar ni de lueur par habitude : c'est le relief qui fait l'image.
- `config.json` : `"sousTitres": "bas"`, musique composée `suspense` ou `mystere`, `fort` = le rebondissement.

## Contrôler

Le montage s'arrête et dit quoi faire s'il manque les cartes, un lieu ou une image. Regarde ensuite les planches : chaque lieu est au bon endroit et porte
le bon mot (dedans, dehors), le nombre affiché est celui que dit la voix, aucun panneau n'en cache un autre, le titre est là jusqu'à la question.
