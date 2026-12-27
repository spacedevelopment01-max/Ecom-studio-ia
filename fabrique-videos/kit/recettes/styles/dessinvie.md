# ✍️ Le dessin qui prend vie (`dessinvie`)

Un vrai carnet de croquis posé sur un bureau. Un vrai crayon trace le dessin **pendant que la voix le raconte**, un vrai pinceau
le peint à l'aquarelle, puis le dessin **se soulève de la page en relief et se met à vivre** : le papillon bat des ailes, la mer
roule, la maison sort du papier. C'est le plaisir de voir naître une image : on reste pour voir ce que l'artiste va dessiner.
Composants : `moteur/src/formats/dessinvie.tsx`. Exemple complet : `exemples/styles/dessinvie.tsx`.

## Écrire

- **Le sujet** : une histoire vraie qui émerveille et qui se dessine (un animal et son exploit, un lieu, une invention, un
  destin, un mythe raconté comme tel, une scène d'autrefois). Faits vérifiés (`recettes/faits.md`) ; la légende se dit
  « d'après la légende ». Pas de sujet abstrait sans image (une loi, un chiffre seul) : il faut **4 à 8 pages** fortes.
- **Le ton** : un conte vrai, au présent, tutoiement, émerveillé. Des phrases simples qu'on voit : « Là-haut, ils dorment
  serrés dans les sapins ». Jamais de liste ; une seule histoire qui avance.
- **Le rythme** : une page par phrase ou par deux phrases (3 à 6 s). Une relance aux deux tiers (« Et voici le plus fou… »),
  souvent sur une page qui change de carnet (la nuit, le kraft).
- **La chute tient la promesse** : la réponse, avec une image qui fait sourire, jamais une phrase molle. Quand les spécialistes ne sont pas d'accord, ce désaccord est la pépite : les deux camps nommés et leurs preuves, puis ce qu'on sait vraiment.
- **Des repères concrets** : une date, un lieu, un nom ; jamais « à cette époque » sans date.
- **Durée** : `courte` (20 à 35 s) ; `moyenne` pour une histoire en deux temps. Au-delà, le tracé lasse.

## Le début

- **Image 0** : le dessin le plus fort de la vidéo, **déjà aux trois quarts tracé et reconnaissable** au premier regard, presque peint (`debut={-2.5}` sur un grand dessin), qui remplit la page ; le titre déjà écrit (`titreDebut={-1}`).
- **Première phrase** : la promesse la plus étonnante de l'histoire.
- **Juste après**, dans la première seconde : il se soulève de la page et bouge. C'est le tour de magie de ce style : il arrive tout de suite.
- **Leviers** : `curiosite`, `impossible`. **Le piège** : une page vide, ou un trait seul au milieu du vide.

## La page (`import {PageDv, CroquisDv, …} from '../formats/dessinvie'`)

**`<PageDv fond titre zoom vers entree sortie sortieVers>`** : un carnet photographié sur son bureau, avec ses outils.
- `fond` : `creme` (carnet de croquis, boîte d'aquarelle), `aquarelle` (grande feuille scotchée, palette), `kraft` (carnet brun,
  gouaches), `bleu` (papier clair, plume et encrier), `nuit` (papier noir, crayon blanc : la relance, la nuit). Deux ou trois carnets
  par vidéo, chacun pour une raison (un autre lieu, un autre temps).
- `titre` = 2 à 5 mots écrits à la main en haut, soulignés (`titreDebut={-1}` au premier plan : déjà là à l'image 0).
- La caméra avance toute seule, lentement ; `zoom={[[0, 1.3], [2, 1]]}` + `vers={[x, y]}` = elle part de près et découvre la page,
  ou l'inverse. **Une page sur deux au moins remplit l'écran** : un paysage entier, ou un zoom de 1,2 à 1,4 sur le dessin.
- **Les passages** : `entree="page"` (la feuille tourne : un saut dans le temps, un autre lieu), `entree="zoom"` (par défaut : on sort
  du dessin précédent), `entree="aucune"` (premier plan). `sortie={fin du plan - 0,7}` + `sortieVers={[x, y]}` = la caméra plonge dans
  ce point du dessin (un œil, la forêt, le soleil) : le plus beau passage, au moins une fois par vidéo.
- La feuille va de x = 60 à 1000 et de y = 200 à 1400 ; les sous-titres sont écrits juste dessous (1410 à 1510).

## Dessiner : du plus simple au plus personnel

**1. Un objet, un animal, un visage : son émoji suffit.** `<CroquisDv e="🐢" x={540} y={760} taille={520} debut={0.2} duree={1.2} couleur={0.9} vie={flotterDv(14, 0.4)} />` : le crayon trace ses vrais contours, le pinceau le peint, et il sort de la page en vrai objet en
relief. `duree` = le tracé, `couleur` = la peinture. **C'est la solution à essayer d'abord**, pour tout ce qui a un émoji.

**2. Une pièce ou un objet de la réserve** (arbre, puits, voilier, réverbère, fusée… : `python3 outils/objets.py --chercher "<mot>" "<mot>" --style dessinvie` donne la ligne à écrire) : la même brique, avec la pièce
dedans, son pied en (0, 0) : `<CroquisDv x={330} y={1080} duree={1.2}><PiecePate nom="puits" x={0} y={0} s={1} /></CroquisDv>`
(`import {PiecePate} from '../pieces-pate'`). Plusieurs pièces, un personnage, tes propres formes : tout ce que tu mets dedans se
trace, se peint et se soulève d'un bloc.

**3. Un lieu entier : un paysage peint.** `<PaysageDv nom="foret" cadre={[80, 200, 930, 1160]} debut={0} duree={1.2} couleur={1.2} heure="nuit" />` : un des
39 décors de Clap (campagne, foret, montagne, desert, savane, plage, mer, fond_marin, espace, banquise, ferme, jardin, village, rue, ville,
marche, chateau, gare, salon, cuisine, chambre, classe, labo, atelier, musee, theatre, grotte, cave, grenier…), dessiné puis peint dans un bord laissé au pinceau. Il **reste peint**
sur la page ; le héros, devant lui, sort en relief : c'est ce contraste qui fait le style. `heure` : `jour`, `soir`, `nuit`, `neige`, `pluie`.
`<FondPeintDv couleur="#8fc1d6" cadre={[…]} />` = un simple grand lavis (une mer autour d'une carte, un ciel).

**4. Les dessins prêts**, tracés dans un bel ordre et vivants : `PapillonDv` (en grand, il bat des ailes), `PapillonVolDv` (tout petit,
pour un essaim), `ChenilleDv`, `ChrysalideDv`, `SapinDv` (`grappes` = papillons accrochés, `neige`), `MontagnesDv`, `SoleilDv`, `NuageDv`,
`OiseauDv`, `MerDv` (des rangs de vagues qui se croisent), `ArbreDv`, `FleurDv`, `MaisonDv`, `BateauDv`, `LuneDv`, `EtoileDv`, `CadreDv` (portrait
ovale, un dessin dedans), `FlecheDv`, `SigneDv` (« ? » ou « ! » en grand), `CalendrierDv` (`jours`, `coche={[début, fin]}` : les jours se barrent un à un au
crayon rouge : un mois, une semaine, quarante jours).

**5. Un dessin à toi** : `<DessinDv x y s rot debut duree traits lavis vie>`, pour ce qui n'existe nulle part ailleurs (une locomotive d'époque, un
monument, une machine). `traits` = les chemins SVG dans l'ordre où une main les tracerait, en coordonnées locales autour de (0, 0) ;
`lavis` = [{d, c, op?}] : les zones peintes. Le relief est fait tout seul : les zones deviennent des volumes, les traits de fins cordons.
1. **La silhouette en points** : 6 à 12 points [x, y] qui suivent le contour, puis `lisseDv(points)` donne un chemin lisse et fermé
   (`lisseDv(points, false)` pour une ligne ouverte). `ovaleDv(cx, cy, rx, ry)` pour un œil, une roue, une tête ; `rotD(d, degrés, cx, cy)` pour
   répéter un pétale ou un rayon ; `miroirDv(d)` pour l'autre moitié d'un dessin symétrique ; `epaissirDv(d, largeur)` pour une route, une
   rivière, un tuyau, une lettre : une ligne qui a une épaisseur.
2. **L'ordre** : le grand contour, les parties (aile, roue, toit), puis les détails en traits plus fins (`{d, ep: 4}`). 4 à 14 traits.
3. **Les zones** : chaque partie qui doit avoir du volume a sa zone fermée, du fond vers l'avant, **avec le même chemin que son trait** (sinon le
   trait reste en cordon sombre autour d'elle). Une face à l'ombre, un reflet, une fenêtre = une zone de plus. Des couleurs franches et un
   peu passées : orange #ef8a1f, vert sapin #2f6b4f, bleu mer #4f8fba, ocre #c9a24a, rouge brique #b5562b ; jamais du fluo.
4. **Deux morceaux qui bougent séparément** (deux ailes, une roue) : `releve={(tv, k) => …}` = ce qui sort de la page à la place du dessin,
   chaque morceau dans son `<g data-bloc="12" transform=…>`.
5. **Regarde-le** sur la planche : s'il ne ressemble pas à ce qu'il doit être au premier regard, refais les points.

Jamais un dessin copié d'une œuvre, d'un logo ou d'un personnage connu ; jamais une personne réelle reconnaissable
(un personnage se dessine de dos, de loin, ou en silhouette).

## La vie

Chaque dessin qui sort de la page fait **un geste qui va avec ce qu'il est** (`vie`) : `battreDv()`, `respirerDv(cx, cy)`, `balancerDv(cx, cy, degrés)`,
`flotterDv()`, `avancerDv(vx, vy)`, `ensembleDv(a, b)`. `<VoyageDv d debut duree tourne>` fait voyager un dessin le long d'un chemin ;
`<CheminDv d debut duree>` trace le chemin en perles. `relief={false}` : le dessin reste peint sur le papier (le décor, un souvenir).

## La carte et les mots

- **La carte de l'Amérique du Nord** : `CarteAmeriqueDv` (un vrai contour : Alaska, baie d'Hudson, Grands Lacs, Floride, golfe du
  Mexique, jusqu'au Panama ; 900 de large, 1086 de haut, centrée sur `x, y`), posée sur un `FondPeintDv` bleu. Les lieux se placent par leur latitude et longitude avec
  `lieuAmeriqueDv(lat, lon)` (à multiplier par `s` et ajouter à `x, y`). Pour un autre pays, même méthode : des points de côte en
  latitude et longitude, projetés, puis `lisseDv`.
- **Écrire sur la page** : `EcritDv` (une étiquette de 1 à 4 mots, à la main, `souligne`), `TamponDv` (un chiffre qui tombe sur la page et s'y imprime :
  « 5 000 km »). Trois écrits au plus par page.

## Le temps

Le crayon, puis le pinceau, puis le relief : **un grand dessin se fait en 2 à 2,5 s**, un petit en 1 s. La forme est esquissée une seconde avant le
crayon : la page n'est jamais vide. **Le dessin naît pendant la phrase qui le raconte**, et il est vivant avant la fin de cette phrase. Deux dessins à la
fois au plus : l'artiste n'a que deux mains (un seul crayon et un seul pinceau se voient en même temps).

## Sous-titres

`"sousTitres": "aucun"` : le format écrit les siens sur une bande de papier, en bas de la page (le mot dit prend la couleur
d'accent). Rien d'important sous y = 1400.
Un nombre n'est jamais coupé entre deux morceaux : « 5 000 », « 1 893 », « 15 % », « 3 ou 4 » et un nombre suivi de son
unité ou de ce qu'il compte (« 5 000 kilomètres », « 4 générations ») restent ensemble (`grouperDv`).

## Le son

Musique composée douce : `reveuse`, `nostalgie`, `aventure` ou `douce`, volume 0,13 à 0,16, `fort` = la relance. Un
bruitage seulement pour ce qu'on voit faire du bruit (la mer, le vent, une porte) ; le grattement du crayon
(`stylo`) au plus une fois, sur le premier tracé, jamais sous chaque dessin.

## Pièges

- Un dessin qui se trace **après** que la voix en a parlé : décale son `debut` pour qu'il naisse pendant la phrase.
- **Une page presque vide ou presque noire**, même pendant qu'on change de page : la page suivante arrive déjà dessinée aux trois quarts (`debut` négatif, au moins les trois quarts de sa `duree`).
- **Jamais de rond lumineux, de rayon de lumière ni de lueur** derrière un dessin : la beauté vient du papier, de la peinture et du relief.
- Trop de dessins à la fois : un dessin vedette par page, deux ou trois petits autour au plus. Trois idées = trois pages.
- Tout en relief, ou tout à plat : le décor reste peint, le héros se soulève.
- Un dessin qui reste figé plus de 3 s : donne-lui une `vie`, ou fais avancer la caméra (`zoom`), ou trace un détail.
- Une étiquette ou un chiffre près du bord d'une page qui zoome : la caméra le pousse dehors ; garde 120 points de marge.
- Une `sortie` qui plonge dans un vide : vise toujours un point du dessin (`sortieVers`).
- Une zone qui n'est pas fermée : la couleur déborde. Ferme le chemin (`Z`).
