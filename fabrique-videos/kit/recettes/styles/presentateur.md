# 🧑‍🏫 Le présentateur (`presentateur`)

Le personnage de la chaîne présente la vidéo en grand, debout dans un vrai lieu, à côté d'un tableau où apparaissent les
exemples. **Tout est en pâte à modeler** : lui, la pièce et ses meubles, le tableau ; les exemples sont des objets en 3D. Sa bouche suit la voix toute seule, il cligne des yeux, il montre le tableau du doigt, lève l'index, ouvre les bras ;
ses paroles s'écrivent dans une bulle. **C'est toujours le même personnage** dans toutes les vidéos de la chaîne : celui que
le client a composé dans l'atelier (Coulisses › Tes vidéos › « Ton présentateur », rangé dans `personnage.json` du compte ;
`outils/rendu.py` le donne au moteur). Il est fait de la matière que le client a choisie (pâte à modeler, papier,
vinyle ou dessin 2D) ; son lieu et son tableau prennent la même, tout seuls. Sans personnage gardé, c'est celui de Clap par défaut : propose au client de créer
le sien. Composants : `moteur/src/formats/presentateur.tsx`. Exemple complet : `exemples/styles/presentateur.tsx`.

## Écrire

- **Il parle au spectateur, comme un prof passionné ou un vendeur qui fait une démonstration** : tutoiement, phrases courtes,
  une idée par phrase, des exemples concrets qu'on **voit** au tableau. Il explique, il ne raconte pas un film.
- Une relance toutes les 8 à 10 s (« Et le plus fou ? »), le plus étonnant aux deux tiers, une chute qui reprend le début.
- Chaque fait est vérifié (deux sources sérieuses), comme partout dans Clap.
- Avec la voix gratuite, le ton vient de la ponctuation : points de suspension pour le suspense, points d'exclamation pour
  l'élan.

## Le début

- **Image 0** : le présentateur est déjà en train de parler, et **la chose étonnante est déjà écrite au tableau**.
- **Première phrase** : la chose étonnante, dite par lui (« Les flamants roses naissent… gris. »).
- **Juste après** : le « pourquoi » promis.
- **Leviers** : `renversement`, `curiosite`, `toi`. **Le piège** : un « bonjour » du présentateur.

## Monter les plans (`import {PlanPresentateur, Ecrit, GrosChiffre, Emojis, Liste, Photo, Compare} from '../formats'`)

- **`<PlanPresentateur decor cote pose expression regard titre accent cadrage tableau titreTableau>`** :
  - `decor` : où il se tient. Ses huit pièces, chacune avec son tableau : `classe` (tableau noir), `labo` (tableau blanc),
    `studio` et `salon` (grand écran), `magasin` (panneau promo), `cuisine` (ardoise), `bureau` (paperboard), `exterieur`
    (panneau laqué bleu). **Et tous les lieux de la réserve** : dehors `campagne`, `foret`, `montagne`, `desert`, `savane`,
    `plage`, `mer` (sur un ponton), `fond_marin`, `espace`, `banquise`, `ferme`, `jardin`, `village`, `rue`, `ville`,
    `marche`, `gare`, `chateau` ; dedans `chambre`, `salle_de_bain`, `atelier`, `usine`, `musee`, `theatre`, `tribunal`, `palais`,
    `taverne`, `chaumiere`, `prison`, `cave`, `grenier`, `grotte`. Le tableau s'adapte tout seul (une feuille épinglée sur
    un panneau laqué dehors, un tableau noir sur chevalet dedans). Un autre nom donne la salle de classe.
    Choisis celui qui va avec le sujet et **change-le d'une vidéo à l'autre**. Dans une vidéo, un lieu, deux au plus : le
    second quand **il va voir sur place** (il explique en classe, puis finit devant le vrai endroit : `decor="jardin"` pour
    un parc, `decor="plage"` pour la mer, `decor="chateau"` pour un roi).
  - `heure` : `jour`, `soir`, `nuit`, `neige` ou `pluie` : la même pièce ou le même lieu dans une autre lumière.
  - `couleurs` : deux couleurs pour changer les murs et les meubles d'une de ses huit pièces (`couleurs={['#8a4a5a', '#e0a93f']}`).
  - `cote` : `droite` (le personnage à droite, le tableau à gauche) ou `gauche`. Change de côté une ou deux fois par vidéo,
    jamais à chaque plan.
  - `pose` : `parle`, `montre` (il montre le tableau du doigt), `explique`, `bras_ouverts`, `index` (l'index levé : « Attention ! »),
    `pouce`, `reflechit`, `haussement`, `repos` ; une valeur ou des clés `[[temps, pose], …]` calées sur `phrases.txt`
    (il montre le tableau **quand quelque chose y apparaît**).
    **Les gestes du quotidien**, en plus des poses de parole : `cuisiner` (poêle sur le feu), `remuer` (casserole),
    `couper` (légumes), `gouter` (cuillère), `balayer`, `aspirateur`, `essuyer` (une vitre), `vaisselle`, `lire` (un livre),
    `ecrire`, `telephoner`, `smartphone`, `ordinateur`, `boire` (un café), `manger`, `dents`, `arroser` (une plante),
    `porter` (un carton, en marchant), `conduire` (assis au volant), `marcher`, `courir`, `assis`, `dormir`, `etirer`,
    `saluer` (coucou), `applaudir`, `danser`, `sport` (haltères), `bricoler` (marteau sur un établi), `photo`. Chacun bouge
    tout seul et apporte ses objets (la cuisine, le bureau, l'établi et la voiture ont leur meuble devant lui, qui cache ses
    jambes) ; il parle en même temps si la voix parle. Prends le geste **qui montre ce que dit la phrase** (« je fais sauter
    la crêpe » → `cuisiner`), pas pour décorer ; deux ou trois gestes par vidéo, entre des poses de parole.
  - `expression` : `sourire`, `content`, `etonne`, `rire`, `serieux`, `malicieux`, `inquiet`, `neutre` ; des clés aussi.
  - `titre` (en haut, `accent` = les mots en rouge) : le sujet, sur le premier plan surtout.
  - `cadrage` : `1` (plan large) à `1.7` (gros plan sur lui, le tableau sort du cadre) ; des clés `[[temps, valeur]]` pour
    un zoom au moment fort. `tableau={false}` : il est seul dans le décor.
- **Sur le tableau** (coordonnées du tableau : 600 de large, 640 de haut ; `titreTableau` = un titre en haut, 1 à 3 mots) :
  - `Emojis` : **de vrais objets en 3D**, un par un (`liste={['🦐', '➜', '🪶']}`), trouvés avec `python3 outils/objets.py --chercher "<mot>" "<mot>" --style presentateur`. Un seul, ou deux, en grand : c'est ce
    qu'on regarde ; trois au plus, avec une flèche. `Ecrit` : des lignes qui s'écrivent lettre à lettre (`accent` = l'index
    de la ligne en couleur, `taille` 74 à 82, `y` = sous les objets, 390 à 430).
  - `GrosChiffre` : un nombre en volume qui compte (`avant`, `apres`, `legende`) ; une année seule s'écrit « 1889 ».
  - `Liste` : des lignes de 2 à 4 mots ; un émoji au début de la ligne devient son objet, sinon une coche.
  - `Compare` : deux colonnes, chacune avec son objet, son titre et 1 à 3 mots. `Photo` : une image de `medias/`, en
    tirage photo.
  - **Un plan = une idée en grand** : un ou deux objets et 2 à 5 mots. Jamais un tableau plein, jamais une phrase entière
    (la bulle la dit déjà).
- `config.json` : `"sousTitres": "aucun"` (ses paroles sont dans la bulle ; sinon elles s'affichent deux fois).

## Varier d'une vidéo à l'autre

Le décor, le côté, les poses, les expressions et ce qui apparaît au tableau changent ; le personnage, jamais. Un plan sur
quatre environ en gros plan (`cadrage`) pour une réaction (étonné, rire). **Pas de bruitage pour ce qui s'écrit ou apparaît au
tableau** : seulement, et rarement, quand on voit une action qui fait vraiment ce bruit (CLAUDE.md, « Les bruitages »).

## Pièges

- Un halo, une lueur, des rayons ou des paillettes derrière lui ou derrière un objet, plan après plan : une seule fois, si un moment précis le mérite. Ce qui rend l'image belle, c'est
  le lieu, l'objet en grand et le geste juste.
- Copier un personnage connu (film, dessin animé, jeu) : jamais, même si le client le demande. Le sien est unique.
- Un tableau trop chargé, ou un texte qui ne correspond pas à ce qu'il dit à ce moment-là.
- Le geste `montre` quand rien n'apparaît au tableau.
- Changer de lieu ou de côté à chaque plan : on perd le fil.
