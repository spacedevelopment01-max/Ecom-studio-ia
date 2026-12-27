# 🌐 De chaque pays (`chaquepays`)

Le même sujet, pays après pays : les bonbons et gâteaux, les petits-déjeuners, les façons de dire « santé », les animaux de Noël,
les plats de Noël… Un avion survole **la vraie Terre en relief**, montagnes et fonds des mers compris. Quand la voix nomme un pays, il se
soulève d'un bloc, habillé de son drapeau, sa plaque émaillée se pose devant, et ses vraies choses (les vrais logos, les vrais objets,
détourés) se plantent dessus au bout d'une tige. Puis l'avion repart vers le pays suivant, et quand le voyage est long, la caméra monte
jusqu'à voir la Terre entière. Un pays minuscule (Monaco, le Vatican, les Tuvalu) reçoit son drapeau en haut d'un mât. On reste pour voir ce
que mange, dit ou fait le pays d'après, et pour attendre le sien. Tout le mouvement est dans un seul composant, `<VoyageSat>`
(`moteur/src/formats/voyage.tsx`). Exemple complet : `exemples/styles/chaquepays.tsx`.

## Écrire

- **Pas de Shorts à décortiquer ni de calque** : la construction de ce style est celle de cette fiche. Le sujet vient de la carte de la demande avec sa preuve, comme partout.
- **Le sujet** : une chose que chaque pays fait à sa façon et que tout le monde connaît chez soi (jamais une histoire, une dispute ou une coutume à expliquer). 6 à 12 **pays** (jamais une région), en voyage logique (pays voisins à la suite).
- **Le titre d'une idée est toujours au pluriel** (règle du propriétaire) : « Les desserts de Noël de chaque pays ». Chaque pays en cite 2, 3 ou plus : tout ce qu'il a vraiment de connu sur ce sujet. `outils/etat.py` refuse un titre au singulier, ou une accroche qui raconte.
- **On cite, on ne raconte pas** (règle du propriétaire : « je ne veux pas d'histoire, on cite juste ce qu'il y a dans chaque pays ») : chaque phrase = le pays et ses choses, rien d'autre (« En Belgique, la Côte d'Or et les Speculoos. »). **Jamais une date, une année, un « depuis… », une origine, une explication ni une anecdote.** La surprise vient de la chose elle-même (« au Japon, le Kit Kat… au thé vert »). Un détail qui fait voir la chose est permis (« et ses petits triangles »).
- **Des choses qui étonnent, pas les plus connues** : les pays et les choses qui surprennent un spectateur d'ici (la bûche qui « fait caca » en Catalogne, le poulet frit à Noël au Japon), la plus grosse surprise aux deux tiers. Le pays du spectateur n'y figure que s'il apporte une chose qu'il ne connaît pas lui-même.
- **Comme à un ami** (règle du propriétaire : « on est pas là pour faire des discours ») :
  - **jamais une phrase de liaison** entre deux pays (« On change de pays », « Direction… », « Et maintenant… ») : c'est la caméra qui voyage ;
  - **jamais deux fois la même tournure** (« En Allemagne, c'est… », « Les Suisses, eux, … », « Chez les Italiens, … », « Aux Pays-Bas, impossible d'échapper à… »), sans jamais perdre le nom du pays ;
  - **jamais de style télégraphique** (« En Suisse, Bâle : 1978. ») ; aucune phrase qui commente le voyage ou la vidéo.
- **« Les plus grands… de chaque pays »** : 2, 3 ou plus par pays, cités par leur nom (« En France, Strasbourg, Colmar et Mulhouse. »), vérifiés dans deux sources ; si elles ne sont pas d'accord, « les plus célèbres », jamais un classement au hasard.
- **Vérité** : chaque chose vient vraiment de ce pays ou y est vraiment la plus connue, avec deux sources (`faits`). Une marque née ailleurs mais adoptée se dit « adoptée ».
- **La fin** : une question qui fait commenter (« Et chez toi, c'est lequel ? »).
- **Durée** : `courte` (6 à 8 pays, un toutes les 2 à 3 s) ou `moyenne` (jusqu'à 12) ; au-delà, une série.

## Le début

- **Aucune présentation** (règle du propriétaire) : la vidéo commence **directement** par le premier pays (« En France, c'est… »), jamais un titre lu, jamais « Voici… ». La première phrase est aussi l'accroche de l'idée : le pays et ses choses, sans date ni histoire.
- **Image 0** : la caméra est déjà sur le premier pays, et **le titre permanent est le crochet** : il dit le sujet avec ce qui le rend intrigant.
- **Le premier pays est celui dont la réponse surprend le plus**, jamais celui du spectateur pour lui faire plaisir.
- **Juste après** : le deuxième pays, encore plus inattendu.
- **Leviers** : `curiosite`, `toi`. **Le piège** : ouvrir sur la réponse que tout le monde connaît.

## Les images (toujours vraies, jamais dessinées)

- **La Terre** : une seule commande, avec les noms français des pays, tous à la suite :
  `python3 outils/carte.py <dossier> --pays France Belgique "Pays-Bas" "Corée du Sud"` (gratuit, sources libres EOX et Terrain Tiles). Elle
  prépare la carte en relief de chacun, au bon détail. Un nom inconnu est refusé, avec les plus proches (la liste : `python3 outils/carte.py
  --liste`). Les crédits (`medias/carte/CREDITS.txt`) vont dans la description de publication.
- **Les pays et leurs drapeaux** : `<VoyageSat>` les connaît tous (`PAYS_GEO`, corrigé : la Crimée avec l'Ukraine comme le reconnaît l'ONU ;
  jamais `world-atlas` directement). Rien à dessiner, aucune couleur à choisir.
- **Les logos et les objets** : **les vrais logos** (le propriétaire le veut), trouvés sur le web en PNG détouré ou sur fond
  blanc, puis passés dans `python3 outils/autocollant.py` (il les détoure et ajoute le bord blanc d'autocollant ; crédits
  dans `autocollants.json`). Un monument ou un bâtiment dont le pied est caché (arbres, voitures) : `--bas-net`, jamais un
  bas en dents de scie. Un logo n'est **jamais redessiné, recoloré ni déformé**, jamais présenté comme un partenaire.
  Pour une chose sans logo (un plat, un animal, un objet), une vraie photo détourée de la chose seule. **Jamais une photo
  de produit, de paquet, de gâteau ou de plat posée telle quelle, jamais un carré de photo** : le contrôleur refuse un PNG
  qui n'est pas détouré.
- Pas de logo de club de sport (`recettes/categories.md`).

## Monter les plans (`import {VoyageSat} from '../formats/voyage'`)

Un seul plan, du début à la fin, comme dans l'exemple : tu donnes les pays, leurs choses et les moments ; `<VoyageSat>` fait le vol, l'avion,
les nuages, le pays qui se soulève, son drapeau, sa plaque, ses choses sur leur tige, la Terre entière et la fin.

- **`etapes`** : un pays par ligne, dans l'ordre du voyage : `{geo, t, choses}`. `geo` = son nom en français, le même que dans la commande
  (« Allemagne », « États-Unis », « Corée du Sud ») ; `t` = le moment où **la voix dit son nom** (`minutage.json`) : la caméra y arrive juste
  avant, et le pays se soulève à cet instant, jamais après. `nom` seulement pour écrire autre chose sur la plaque (« ANGLETERRE »).
- **`choses`** : toutes celles que la voix cite, `{image, t, titre?}` : `image` = `medias/logos/<image>.png`, la chose détourée ; `t` = le mot qui la
  nomme ; `titre` seulement pour une chose sans logo (un plat, un animal), quatre mots au plus. Leur place se calcule toute seule (jusqu'à 8),
  sans cacher le pays ni son nom.
- **`titre`** : les lignes du titre permanent, `[['LES BONBONS ET GÂTEAUX', '#fff'], ['DE CHAQUE PAYS', '#ffe14d']]`, et `couleurTitre` son fond.
  Il est là **dès la première image**, jusqu'à la question finale.
- **La fin** : `question` = le moment où la voix pose la question, `texte` = la question en grand, `fin` = la durée. Le monde entier apparaît,
  les pays visités restent soulevés avec leur drapeau et toutes les choses tournent autour. Laisse au moins 2,5 s à cette fin.
- Rien d'autre à dessiner, et surtout ni halo, ni rayon, ni lueur autour des choses : c'est le relief qui fait l'image. Une idée qui sort de ce
  moule se fait avec `<Terre>` (`'../terre'`) : la même Terre, vue d'où tu veux.
- `config.json` : `"sousTitres": "bas"`, musique composée `joyeuse` ou `aventure` (volume 0,14 à 0,16).

## Contrôler

Regarde les planches : chaque pays nommé est celui qui est soulevé à ce moment ; aucun logo ne cache un nom de pays ou un
sous-titre ; le titre est là de la première à la dernière image (sauf la question finale) ; aucune présentation au début.
