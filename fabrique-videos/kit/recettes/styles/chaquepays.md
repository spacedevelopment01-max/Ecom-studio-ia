# 🌐 De chaque pays (`chaquepays`)

Le même sujet, pays après pays : les bonbons et gâteaux, les petits-déjeuners, les façons de dire « santé », les animaux de Noël,
les plats de Noël… La caméra survole **la vraie Terre vue du ciel** ; à chaque pays, il se colore, son nom s'affiche, et ses
vraies choses (les vrais logos, les vrais objets, détourés comme des autocollants) se posent dessus, reliées à leur pays par
un fil. Puis la caméra repart vers le pays suivant. On reste pour voir ce que mange, dit ou fait le pays d'après, et pour
attendre le sien. Composants : `moteur/src/formats/satellite.tsx`. Exemple complet : `exemples/styles/chaquepays.tsx`.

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

- **La carte** : `python3 outils/carte.py <dossier> '<couches>'` (gratuit, sources libres EOX et IGN). Une couche
  `monde` (eox, zoom 3 ou 4) en premier, puis une couche plus fine par grande région traversée (eox, zoom 5 à 7). Les crédits
  (`medias/carte/CREDITS.txt`) vont dans la description de publication.
- **Les pays colorés** : les contours viennent de `PAYS_GEO` (`import {PAYS_GEO} from '../formats/pays'` : world-atlas
  corrigé, la Crimée avec l'Ukraine comme le reconnaît l'ONU ; jamais `world-atlas` directement), dessinés avec `d3-geo`
  en couleur vive semi-transparente sur le satellite.
- **Les logos et les objets** : **les vrais logos** (le propriétaire le veut), trouvés sur le web en PNG détouré ou sur fond
  blanc, puis passés dans `python3 outils/autocollant.py` (il les détoure et ajoute le bord blanc d'autocollant ; crédits
  dans `autocollants.json`). Un monument ou un bâtiment dont le pied est caché (arbres, voitures) : `--bas-net`, jamais un
  bas en dents de scie. Un logo n'est **jamais redessiné, recoloré ni déformé**, jamais présenté comme un partenaire.
  Pour une chose sans logo (un plat, un animal, un objet), une vraie photo détourée de la chose seule. **Jamais une photo
  de produit, de paquet, de gâteau ou de plat posée telle quelle, jamais un carré de photo** : le contrôleur refuse un PNG
  qui n'est pas détouré.
- Pas de logo de club de sport (`recettes/categories.md`).

## Monter les plans (`import {FondSatellite, cameraSat, …} from '../formats'`)

- **La caméra** : une liste de clés `CleSat` ({t, c: camSat(lon, lat, z), vol}) calée sur le mot qui nomme chaque pays
  (`minutage.json`) ; `cameraSat(cles, t)` glisse d'une clé à l'autre et prend de la hauteur pendant un vol (`vol: true`).
  Arrive sur le pays **un peu avant** que la voix le nomme ; son nom s'affiche **au moment où elle le dit**, jamais après. Zoom : environ 15 000 pour un pays d'Europe, 4 000 pour un
  continent, 2 300 pour le monde entier à la fin.
- **`<FondSatellite couches cam>`** : le fond (les couches de `medias/carte/couches.json`, dans leur ordre).
- **Les autocollants** : `<AutocollantSat image a b titre x y l>` posés autour du pays (jamais sur le nom), chacun relié à
  son pays par un trait fin ; 2 secondes à l'écran au moins.
  Un autocollant par chose citée, toutes : au-delà de 3, ils sont plus petits et se posent tout autour du pays, sans jamais
  se chevaucher ni cacher le nom ; chacun arrive au moment où la voix le dit.
- **Le titre permanent** : `<TitreSujetSat t lignes={[['LES BONBONS ET GÂTEAUX', '#fff'], ['DE CHAQUE PAYS', '#ffe14d']]}
  fond="#e8314a" fin={début de la question finale} />`, visible **dès la première image**, jusqu'à la question finale.
- **La fin** : on dézoome sur le monde entier où tous les pays visités restent colorés, et la question s'affiche en grand.
- `config.json` : `"sousTitres": "bas"`, musique composée `joyeuse` ou `aventure` (volume 0,14 à 0,16).

## Contrôler

Regarde les planches : chaque pays nommé est celui qui est à l'écran à ce moment ; aucun logo ne cache un nom de pays ou un
sous-titre ; le titre est là de la première à la dernière image (sauf la question finale) ; aucune présentation au début.
