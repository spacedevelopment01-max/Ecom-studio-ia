# ✍️ Le dessin qui prend vie (`dessinvie`)

Sur une feuille de papier (grain, fibres, bords qui foncent), une plume visible trace chaque dessin trait par trait
**pendant que la voix le raconte** ; puis la couleur arrive comme un lavis d'aquarelle qui s'étale ; puis le dessin
**s'anime pour de vrai** (le papillon bat des ailes, la mer coule, l'arbre respire) ; puis la caméra plonge dans le dessin et
on arrive sur la page suivante. C'est le plaisir de voir naître une image : on reste pour voir ce que la plume va dessiner.
Composants : `moteur/src/formats/dessinvie.tsx`. Exemple complet : `exemples/styles/dessinvie.tsx`.

## Écrire

- **Le sujet** : une histoire vraie qui émerveille et qui se dessine (un animal et son exploit, un lieu, une invention, un
  destin, un mythe raconté comme tel, une scène d'autrefois). Faits vérifiés (`recettes/faits.md`) ; la légende se dit
  « d'après la légende ». Pas de sujet abstrait sans image (une loi, un chiffre seul) : il faut **4 à 7 dessins** forts.
- **Le ton** : un conte vrai, au présent, tutoiement, émerveillé. Des phrases simples qu'on voit : « Là-haut, ils dorment
  serrés dans les sapins ». Jamais de liste ; une seule histoire qui avance.
- **L'accroche (2 premières secondes)** : la phrase qui promet le plus étonnant (« Ce petit papillon va faire un voyage que
  personne ne lui a jamais appris »), pendant que le dessin vedette est **déjà aux trois quarts tracé à l'image 0** et se reconnaît au premier regard (pour ce style, c'est cela « le sujet à son moment le plus fort » : déjà reconnaissable, avec ses couleurs principales posées, pas un simple contour), dans
  une scène qui remplit la page (jamais un trait seul au milieu du vide : c'est l'image qu'on voit en arrivant).
- **Le rythme** : un dessin par phrase ou par deux phrases (4 à 6 s). Une relance aux deux tiers (« Et voici le plus fou… »),
  souvent sur une page qui change de papier (la nuit, le kraft). La chute reprend le mot de l'accroche et boucle.
- **Durée** : `courte` (20 à 35 s) ; `moyenne` pour une histoire en deux temps. Au-delà, le tracé lasse.

## Monter les plans (`import {PageDv, DessinDv, …} from '../formats/dessinvie'`)

- **`<PageDv fond titre zoom vers entree sortie sortieVers>`** : la feuille. `fond` : `creme` (défaut), `aquarelle` (blanc
  chaud), `kraft`, `bleu` (papier bleuté), `nuit` (papier noir, plume claire : pour la relance ou la nuit). `titre` = 2 à 5
  mots écrits à la main en haut, soulignés (`titreDebut={-1}` au premier plan : déjà là à l'image 0). La caméra respire
  toute seule ; `zoom={[[0, 1], [5, 1.15]]}` + `vers={[x, y]}` = elle avance doucement vers ce qui compte.
  **Les passages** : `entree="zoom"` (par défaut : on sort du dessin précédent), `entree="page"` (la page tourne : pour un
  saut dans le temps ou un changement de lieu), `entree="aucune"` (premier plan). `sortie={fin du plan - 0,7}` +
  `sortieVers={[x, y]}` = la caméra plonge dans ce point du dessin (un œil, la forêt, le soleil) : c'est le plus beau passage,
  au moins deux fois par vidéo. **Tout reste au-dessus de y = 1400** : les sous-titres sont écrits à l'encre à y = 1500.
- **`<DessinDv x y s rot debut duree traits lavis vie>`** : la brique de tout. `traits` = les chemins SVG dans l'ordre où
  une main les tracerait (le contour d'abord, puis les détails), en coordonnées locales autour de (0, 0) ; la plume suit le
  trait en cours ; chaque trait reçoit un temps selon sa longueur. `{d, ep, c}` pour un trait plus fin (nervures, ep 4) ou
  d'une autre couleur. `lavis` = [{d, c, op?, depuis?}] : les zones colorées, posées après le tracé ; la couleur s'étale
  depuis le centre de la zone (ou `depuis`), avec un bord d'aquarelle. `vie` = l'animation une fois coloré : `battreDv()`
  (ailes), `respirerDv(cx, cy)`, `balancerDv(cx, cy, degrés)`, `flotterDv()`, `avancerDv(vx, vy)`, `ensembleDv(a, b)`.
  `duree` : par défaut selon la longueur des traits (0,5 à 4 s) ; **le tracé dure le temps que la voix parle de lui**.
- **La bibliothèque** (prêts, tracés dans un bel ordre, colorés, vivants) : `PapillonDv` (monarque : ailes, nervures,
  points blancs, corps, antennes ; bat des ailes), `PapillonVolDv` (petit papillon déjà dessiné, pour un essaim),
  `ChenilleDv`, `ChrysalideDv`, `SapinDv` (`grappes` = papillons accrochés, `neige`), `MontagnesDv`, `SoleilDv`, `NuageDv`,
  `OiseauDv`, `MerDv` (les vagues coulent), `ArbreDv`, `FleurDv`, `MaisonDv`, `BateauDv`, `LuneDv`, `EtoileDv`, `CadreDv`
  (portrait ovale, un dessin dedans), `FlecheDv`, `SigneDv` (« ? » ou « ! » en grand).
- **La carte de l'Amérique du Nord** : `CarteAmeriqueDv` (un vrai contour : Alaska, baie d'Hudson, île de Baffin, Grands
  Lacs, Floride, golfe du Mexique, Basse-Californie, Yucatán, jusqu'au Panama ; 900 de large, 1086 de haut, centrée sur `x, y`).
  Les lieux se placent par leur latitude et longitude avec `lieuAmeriqueDv(lat, lon)` (à multiplier par `s` et ajouter à
  `x, y`) : étiquettes, trajets, essaims tombent ainsi au bon endroit. Pour un autre pays, même méthode (« Dessiner un nouveau
  dessin ») : des points de côte en latitude et longitude, projetés, puis lissés avec `lisseDv`.
- **Écrire sur la page** : `EcritDv` (une étiquette de 1 à 4 mots qui s'écrit à la main, `souligne`), `TamponDv` (un chiffre
  qui tombe sur la page : « ≈ 5 000 km »). **Trajets** : `CheminDv` (pointillés qui se tracent), `VoyageDv d debut duree`
  (fait voyager un dessin le long d'un chemin, `tourne` pour suivre la pente).

## Dessiner un nouveau dessin (c'est souvent lui qui fait la vidéo)

La bibliothèque ne suffit jamais : le sujet de la vidéo (une baleine, une locomotive, un phare, une pyramide) se dessine
dans `plans.tsx`, avec `DessinDv`. La méthode :
1. **Pose la silhouette en points** : 6 à 12 points [x, y] autour de (0, 0) qui suivent le contour, puis `lisseDv(points)`
   donne un chemin lisse (fermé ; `lisseDv(points, false)` pour une ligne ouverte : une côte, un relief, une queue).
   `ovaleDv(cx, cy, rx, ry)` pour un œil, une roue, une tête ; `rotD(d, degrés, cx, cy)` pour répéter un pétale ou un rayon.
2. **L'ordre des traits** : le grand contour, les parties (aile, roue, toit), puis les détails (nervures, fenêtres, œil) en
   traits plus fins (`{d, ep: 4}`). 4 à 12 traits par dessin : assez pour qu'on voie la main, pas trop pour rester lisible.
3. **Le lavis** : une à quatre couleurs par dessin, les zones = les contours fermés (un lavis peut reprendre le chemin d'un
   trait). Des couleurs d'aquarelle (un peu passées : orange #ef8a1f, vert sapin #2f6b4f, bleu mer #4f8fba, ocre
   #c9a24a, rouge brique #b5562b), jamais du fluo. Les petits points blancs, la neige, un reflet : un lavis blanc.
4. **La vie** : chaque dessin fini fait **un geste qui va avec ce qu'il est** (des ailes battent, l'eau coule, la flamme
   danse, la roue tourne, l'animal respire). Une partie qui bouge seule = un `DessinDv` à elle, dans un `<g>`, avec sa `vie`.
5. **Regarde-le** sur la planche : s'il ne ressemble pas à ce qu'il doit être au premier regard, refais les points.
Jamais un dessin copié d'une œuvre, d'un logo ou d'un personnage connu ; jamais une personne réelle reconnaissable
(un personnage se dessine de dos, de loin, ou en silhouette).

## Sous-titres

`"sousTitres": "aucun"` : le format écrit les siens à l'encre, en italique, en bas de la page (le mot dit prend la couleur
d'accent du papier). Rien d'important sous y = 1400.
Un nombre n'est jamais coupé entre deux morceaux : « 5 000 », « 1 893 », « 15 % », « 3 ou 4 » et un nombre suivi de son
unité ou de ce qu'il compte (« 5 000 kilomètres », « 4 générations ») restent ensemble (`grouperDv`).

## Le son

Musique composée douce : `reveuse`, `nostalgie`, `aventure` ou `douce`, volume 0,13 à 0,16, `fort` = la relance. Un
bruitage seulement pour ce qu'on voit faire du bruit (la mer, le vent, une porte) ; le grattement de la plume
(`stylo`) au plus une fois, sur le premier tracé, jamais sous chaque dessin.

## Pièges

- Un dessin qui se trace **après** que la voix en a parlé : décale son `debut` pour qu'il naisse pendant la phrase.
- Le premier plan vide : à l'image 0, le dessin vedette doit déjà être aux trois quarts tracé et reconnaissable (`debut` négatif, au moins les trois quarts de sa `duree`) et le titre
  écrit (`titreDebut={-1}`).
- Trop de dessins à la fois : un dessin vedette par page, deux ou trois petits autour au plus.
- Un dessin qui reste figé plus de 3 s : donne-lui une `vie`, ou fais avancer la caméra (`zoom`), ou trace un détail.
- Des traits trop fins en petit : un dessin à `s` = 0,4 garde des traits lisibles (l'épaisseur se corrige toute seule), mais
  ses nervures disparaissent ; garde les détails pour les dessins en grand.
- Une `sortie` qui plonge dans un vide : vise toujours un point du dessin (`sortieVers`).
- Un lavis dont la zone n'est pas fermée : la couleur déborde. Ferme le chemin (`Z`) ou fais un chemin de lavis à part.

## Leçons de l'essai « Les frites en forme de petits poissons » (jugé 6/10)
- **Le vrai débat est la pépite** : quand les spécialistes ne sont pas d'accord (la frite belge ou parisienne ?), ce
  désaccord porte la vidéo, avec les deux camps nommés et leurs preuves ; jamais seulement la légende puis « un historien
  en doute ».
- **Des repères concrets** : une date, un lieu, un nom (« vers 1680, à Namur ») ; jamais « à cette époque » sans date.
- **Jamais une page presque vide ou presque noire** pendant qu'on change de page : la page suivante arrive déjà dessinée
  aux trois quarts, comme l'image 0.
- **La chute tient la promesse** : après une légende contestée, la fin dit ce qu'on sait vraiment, avec une image qui
  fait sourire, jamais une phrase molle (« tu vas regarder tes frites autrement »).

