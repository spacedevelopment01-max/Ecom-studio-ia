# 🌐 De chaque pays (`chaquepays`)

Le même sujet, pays après pays : les bonbons et gâteaux, les petits-déjeuners, les façons de dire « santé », les animaux de Noël,
les plats de Noël… La caméra survole **la vraie Terre vue du ciel** ; à chaque pays, il se colore, son nom s'affiche, et ses
vraies choses (les vrais logos, les vrais objets, détourés comme des autocollants) se posent dessus, reliées à leur pays par
un fil. Puis la caméra repart vers le pays suivant. On reste pour voir ce que mange, dit ou fait le pays d'après, et pour
attendre le sien. Composants : `moteur/src/formats/satellite.tsx`. Exemple complet : `exemples/styles/chaquepays.tsx`.

## Écrire

- **Pas de Shorts à décortiquer ni de calque** (depuis 3.24, règle du propriétaire) : la construction de ce style est celle
  de cette recette. Le sujet, lui, vient de la carte de la demande avec sa preuve, comme partout.

- **Aucune présentation (règle du propriétaire)** : la vidéo commence **directement** par le premier pays (« En France,
  c'est le Carambar et le Malabar. »). Jamais de titre lu, jamais « Aujourd'hui on va voir… », jamais « Voici… ». Le sujet
  est dit par **le titre permanent en haut de l'écran** (voir « Monter »), pas par la voix.
- **Le sujet** : une chose que chaque pays fait à sa façon et que tout le monde connaît chez soi. 6 à 12 pays, en voyage
  logique (pays voisins à la suite, jamais d'aller-retour au bout du monde). **Le premier pays est celui dont la réponse
  surprend le plus** (`recettes/accroche.md` : les 2 premières secondes passent avant tout) ; le deuxième surprend lui
  aussi (le verrou), et le pays du spectateur ne vient jamais en tête pour lui faire plaisir.
- **Le titre d'une idée est toujours au pluriel** (règle du propriétaire) : « Les desserts de Noël de chaque pays », « Les
  animaux de Noël de chaque pays », jamais « Le dessert… » ni « L'animal… » : au singulier, il n'y a qu'une chose par pays, et
  la vidéo est pauvre. Chaque pays en cite 2, 3 ou plus (règle du propriétaire : « 2, 3 ou plus même ») : tout ce que le pays a vraiment de connu sur ce sujet. Le sujet est une liste de choses, jamais une histoire, une dispute ou une
  coutume à expliquer (« Le dessert que deux pays se disputent », « Le jour où l'on ouvre les cadeaux » ne sont pas des
  sujets de ce style). Chaque étape est un **pays** (jamais une région : pas « En Lorraine »). L'accroche de l'idée est la
  première phrase de la vidéo : le premier pays et ses choses, cités (« En Allemagne, le stollen, les lebkuchen et le vin
  chaud. »), sans date ni histoire. `outils/etat.py` refuse une idée de ce style au singulier ou dont l'accroche raconte.
- **Chaque pays : une phrase courte** qui le nomme et dit ses 2, 3 choses ou plus (« En Belgique, la Côte d'Or et les Speculoos. »).
  Une petite surprise toutes les 3 ou 4 étapes (« Au Japon, le Kit Kat… au thé vert. »).
- **On cite, on ne raconte pas (règle du propriétaire : « je ne veux pas d'histoire, on cite juste ce qu'il y a dans chaque
  pays »)** : chaque phrase = le pays + sa ou ses choses, et rien d'autre. **Jamais une date, une année, un « depuis… », une
  origine, une explication ni une anecdote** (pas « Strasbourg tient son marché depuis 1570 », mais « En France, le marché de
  Strasbourg et ses petits gâteaux, les bredele. »). La surprise vient de la chose elle-même (« au thé vert »), jamais d'une
  histoire sur elle. Un détail qui fait voir la chose (« et ses petits triangles ») est permis ; un détail qui raconte ne l'est pas.
- **Un sujet « les plus grands… de chaque pays »** (les plus grands marchés de Noël, les plus hautes tours…) : **au pluriel,
  donc 2, 3 ou plus par pays**, cités par leur nom, à la suite, dans une seule phrase (« En France, Strasbourg, Colmar et
  Mulhouse. »), jamais leur histoire. Au singulier (« le plus grand… »), un seul par pays. Chaque nom se vérifie dans deux
  sources ; si elles ne sont pas d'accord, prends les plus connus et dis-le dans le titre (« les plus célèbres »), jamais
  un classement au hasard.
- **On dit juste les choses, pays après pays, comme à un ami (règle du propriétaire : « on est pas là pour faire des
  discours »)** :
  - **jamais une phrase de liaison** entre deux pays (« On change de pays », « Direction… », « Cap sur… », « Passons à… »,
    « Et maintenant… », « Pays suivant ») : c'est la caméra qui voyage, la voix enchaîne directement sur le pays d'après ;
  - **jamais deux fois la même tournure** : varie la construction d'une phrase à l'autre (« En Allemagne, c'est… », « Les
    Suisses, eux, … », « Chez les Italiens, … », « Aux Pays-Bas, impossible d'échapper à… »), sans jamais perdre le nom du
    pays ;
  - **jamais de style télégraphique** (« En Suisse, Bâle : 1978. ») : une phrase simple, qui se dit à voix haute ;
  - aucune phrase qui commente le voyage ou la vidéo : chaque phrase apporte une chose du pays.
  `outils/ecriture.py` refuse une phrase répétée et signale les phrases de liaison, le style télégraphique et les dates.
- **La fin** : une question au spectateur qui le fait commenter (« Et chez toi, c'est lequel ? »).
- **Vérité** : chaque chose vient vraiment de ce pays ou y est vraiment la plus connue, avec au moins deux sources
  (`faits`). Une marque née ailleurs mais adoptée se dit « adoptée » (« le Nutella, né en Italie »).
- **Durée** : celle de la chaîne (`courte` par défaut, 20 à 35 s : 6 à 8 pays, un pays toutes les 2 à 3 s), ou `moyenne`
  (45 à 75 s, jusqu'à 12 pays). Au-delà de 12 pays, fais une série (`recettes/series.md`).
- **Des choses qui étonnent, pas les plus connues** (essai « deco-noel », 6 sur 10 : « après l'Ukraine, casse-noisette,
  couronne, crèche, chaussettes, tout le monde les connaît ») : prends les pays et les choses qui surprennent un spectateur
  d'ici (la bûche qui « fait caca » en Catalogne, le poulet frit à Noël au Japon), et garde la plus grosse surprise pour
  les deux tiers ; le pays du spectateur n'y figure que s'il apporte une chose qu'il ne connaît pas lui-même. Le nom du
  pays s'affiche **au moment où la voix le dit**, jamais après.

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
  Arrive sur le pays **un peu avant** que la voix le nomme. Zoom : environ 15 000 pour un pays d'Europe, 4 000 pour un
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
