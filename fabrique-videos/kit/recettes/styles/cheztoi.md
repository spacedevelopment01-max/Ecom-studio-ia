# 📍 Et si c'était chez toi ? (`cheztoi`)

Une zone, un lieu ou un événement célèbre, **posé à la vraie échelle sur une ville que tout le monde connaît**, en vraie vue
satellite : la zone interdite de Tchernobyl sur Paris, le cratère d'une météorite sur Lyon, l'ouragan sur Marseille, le plus
grand aéroport du monde sur ta ville. On voit l'endroit d'origine, la caméra s'envole, et la même forme se pose sur la ville :
les lieux connus tombent dedans un par un. C'est la taille réelle qui saisit. Composants : `moteur/src/formats/satellite.tsx`.
Exemple complet : `exemples/styles/cheztoi.tsx`.

## Écrire

- **Le déroulé** : 1) la zone sur la ville (le début, ci-dessous) ; 2) le lieu d'origine et le fait, en deux phrases (quoi, où, quand) ; 3) la mesure (« 30 kilomètres tout autour ») ; 4) le vol, et les lieux connus qui tombent dedans, du centre vers le bord, avec leur distance ; 5) le rebondissement (ce qui y échappe, ou la zone qui a grandi) ; 6) la phrase qui ramène au spectateur (« Et toi, tu habites dedans ? »).
- **Les mesures sont sacrées** : chaque distance, chaque rayon et chaque surface vient d'au moins deux sources (`faits`) et se
  dessine **à la vraie échelle** (`kmSat`). Ce qui est imaginé (le « et si ») se dit comme tel ; ce qui est vrai est vérifié.
- **Jamais une catastrophe récente** (moins de 10 ans) ni une moquerie des victimes ; le ton est saisissant, jamais
  amusé par le malheur.
- **La ville** : celle que la chaîne vise (Paris par défaut pour une chaîne française ; une autre grande ville sinon). Une
  version par grande ville peut faire une série.
- **Durée** : `courte` (20 à 35 s).

## Le début

- **Aucune présentation, et jamais une date d'abord.**
- **Image 0** : **la zone est déjà posée sur la ville**, à la vraie échelle, avec le titre permanent en haut.
- **Première phrase** : ce que ça veut dire, concrètement, pour la ville que tout le monde connaît (ce qui disparaît, ce qui est touché).
- **Juste après** : un lieu connu de la ville, dedans ou tout au bord ; puis on part voir d'où vient cette zone.
- **Leviers** : `impossible`, `toi`, `vertige`. **Le piège** : ouvrir sur l'histoire de l'événement.

## Les images (toujours vraies)

- **La carte** : `python3 outils/carte.py <dossier> '<couches>'` : une couche large qui couvre le vol (eox, zoom 5 à 8), une
  couche fine du lieu d'origine (eox, zoom 11 à 13) et une couche fine de la ville (en France : `ign`, zoom 11 à 13, plus net
  et plus naturel ; ailleurs : eox). Crédits dans `medias/carte/CREDITS.txt`, à mettre dans la description.
- **Les lieux connus** (Notre-Dame, la tour Eiffel, un stade) : une vraie photo détourée, passée dans
  `outils/autocollant.py` ; les images du lieu d'origine (la ville abandonnée, l'arche) : pareil, en autocollant, jamais en
  photo carrée. **Un bâtiment dont le pied est caché** (arbres, voitures, clôture devant lui) se détoure avec `--bas-net`
  (et `--cadre` pour ne garder que lui) : le bas est coupé d'un trait droit, jamais en dents de scie le long des arbres.
  Regarde chaque autocollant sur un fond vif (`autocollant.py planche`) avant le montage : un bord abîmé se refait.

## Monter les plans (`import {FondSatellite, cameraSat, CercleSat, …} from '../formats'`)

- **La caméra** : `cameraSat(cles, t)` ; le vol vers la ville est une clé `vol: true` (elle prend de la hauteur au milieu :
  on voit tout le trajet). Pendant le vol, la forme (le cercle) **suit la caméra** et se repose sur la ville. Mets la carte et tout ce
  qui est posé dessus dans `<PenteSat k={elan.k} dx={elan.dx}>`, avec `elan = elanSat(cles, t)` : l'image s'incline comme vue d'un avion
  pendant le vol, puis revient à plat ; `<HorizonSat k={elan.k} />` par-dessus éclaire l'horizon. Titres et sous-titres restent dehors.
- **`<CercleSat cam lon lat km k>`** : le cercle à la vraie échelle, tracé à la main (k de 0 à 1) ; dès qu'il est fermé, un radar tourne
  dedans et le dehors s'assombrit (`dehors`, 0 à 1 ; `radar={false}` pour l'enlever) ; `centre` à la place de `lon`/`lat` quand il suit la
  caméra ; `tirets` pour la zone agrandie. Au moment où l'événement frappe : `secousse(t - moment)` de `'../vie'` sur l'image, une seule fois. Les lieux : `<EpingleSat>` + `<PastilleSat texte="VERSAILLES">`, et une ligne pointillée avec sa distance
  (« 17 KM ») pour les plus parlants.
- **Les chiffres et les phrases fortes** : `<BandeauSat lignes>` en haut ; `<TamponSat texte="ÉVACUÉ">` sur un lieu.
  Le décor est assombri derrière une image en gros plan (un voile noir à 0,75 environ) pour qu'elle se lise.
- **Le titre permanent** : `<TitreSujetSat t lignes={[['TCHERNOBYL', '#ffd23f'], ['POSÉ SUR PARIS', '#fff']]} />` en haut,
  dès la première image, jusqu'à la dernière phrase.
- `config.json` : `"sousTitres": "bas"`, musique composée `suspense` ou `mystere`, `fort` = le rebondissement.

## Contrôler

Le cercle a la bonne taille (vérifie une distance connue sur la planche), chaque lieu est au bon endroit, aucune étiquette ne
cache un sous-titre ou une autre étiquette, le titre est là du début à la fin.
