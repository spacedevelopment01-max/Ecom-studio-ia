# 🌐 De chaque pays (`chaquepays`)

Le même sujet, pays après pays : les bonbons et gâteaux, le petit-déjeuner, la façon de dire « santé », l'animal national,
le plat de Noël… La caméra survole **la vraie Terre vue du ciel** ; à chaque pays, il se colore, son nom s'affiche, et ses
vraies choses (les vrais logos, les vrais objets, détourés comme des autocollants) se posent dessus, reliées à leur pays par
un fil. Puis la caméra repart vers le pays suivant. On reste pour voir ce que mange, dit ou fait le pays d'après, et pour
attendre le sien. Composants : `moteur/src/formats/satellite.tsx`. Exemple complet : `exemples/styles/chaquepays.tsx`.

## Écrire

- **Aucune présentation (règle du propriétaire)** : la vidéo commence **directement** par le premier pays (« En France,
  c'est le Carambar et le Malabar. »). Jamais de titre lu, jamais « Aujourd'hui on va voir… », jamais « Voici… ». Le sujet
  est dit par **le titre permanent en haut de l'écran** (voir « Monter »), pas par la voix.
- **Le sujet** : une chose que chaque pays fait à sa façon et que tout le monde connaît chez soi. 6 à 12 pays, en voyage
  logique (pays voisins à la suite, jamais d'aller-retour au bout du monde), le pays du spectateur d'abord.
- **Chaque pays : une phrase courte** qui le nomme et dit ses 1 à 3 choses (« En Belgique, la Côte d'Or et les Speculoos. »).
  Une petite surprise toutes les 3 ou 4 étapes (« Au Japon, le Kit Kat… au thé vert. »).
- **On cite, on ne raconte pas (règle du propriétaire : « je ne veux pas d'histoire, on cite juste ce qu'il y a dans chaque
  pays »)** : chaque phrase = le pays + sa ou ses choses, et rien d'autre. **Jamais une date, une année, un « depuis… », une
  origine, une explication ni une anecdote** (pas « Strasbourg tient son marché depuis 1570 », mais « En France, le marché de
  Strasbourg et ses petits gâteaux, les bredele. »). La surprise vient de la chose elle-même (« au thé vert »), jamais d'une
  histoire sur elle. Un détail qui fait voir la chose (« et ses petits triangles ») est permis ; un détail qui raconte ne l'est pas.
- **Un sujet « le plus grand… de chaque pays »** (les plus grands marchés de Noël, la plus haute tour, le plus grand
  parc…) : la chose de chaque pays, c'est le lieu lui-même, cité par son nom (« En Allemagne, celui de Nuremberg. »), avec
  au plus un détail qui le fait voir (« et son immense sapin »), jamais son histoire. « Le plus grand » se vérifie dans deux
  sources pour chaque pays ; si elles ne sont pas d'accord, prends le plus connu et dis-le dans le titre (« Les marchés de
  Noël les plus célèbres de chaque pays »), jamais « le plus grand » au hasard.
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
- **Durée** : `moyenne` (45 à 75 s). Au-delà de 12 pays, fais une série (`recettes/series.md`).

## Les images (toujours vraies, jamais dessinées)

- **La carte** : `python3 outils/carte.py <dossier> '<couches>'` (gratuit, sources libres EOX et IGN). Une couche
  `monde` (eox, zoom 3 ou 4) en premier, puis une couche plus fine par grande région traversée (eox, zoom 5 à 7). Les crédits
  (`medias/carte/CREDITS.txt`) vont dans la description de publication.
- **Les pays colorés** : les contours viennent de `world-atlas` (déjà dans le moteur : `import monde from
  'world-atlas/countries-50m.json'`), dessinés avec `d3-geo` en couleur vive semi-transparente sur le satellite.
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
- **Le titre permanent** : `<TitreSujetSat t lignes={[['LES BONBONS ET GÂTEAUX', '#fff'], ['DE CHAQUE PAYS', '#ffe14d']]}
  fond="#e8314a" fin={début de la question finale} />`, visible **dès la première image**, jusqu'à la question finale.
- **La fin** : on dézoome sur le monde entier où tous les pays visités restent colorés, et la question s'affiche en grand.
- `config.json` : `"sousTitres": "bas"`, musique composée `joyeuse` ou `aventure` (volume 0,14 à 0,16).

## Contrôler

Regarde les planches : chaque pays nommé est celui qui est à l'écran à ce moment ; aucun logo ne cache un nom de pays ou un
sous-titre ; le titre est là de la première à la dernière image (sauf la question finale) ; aucune présentation au début.
