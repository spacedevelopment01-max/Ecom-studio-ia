# 🌀 L'histoire sur fond hypnotique (`fondhypnotique`)

L'écran est coupé en deux. **En haut**, l'histoire, racontée par la voix, avec des images réelles ou un vrai dessin animé, et les
sous-titres mot par mot. **En bas**, une petite merveille mécanique posée sur une table ou devant un mur, prise parmi **une cinquantaine** : une
planche à billes, un boulier, des engrenages de laiton, un spirographe, du sable qui coule, des dominos, un kaléidoscope de verre, un métier à
tisser, un berceau de Newton, un étang et ses poissons… (`python3 outils/physique/fond.py --liste`). Entre les deux, une corde tendue vibre à
chaque mot. Le bas retient l'œil pendant que l'oreille suit l'histoire : c'est ce qui fait rester jusqu'au bout.

**Jamais de lueur, de halo ni de rayon**, ni en haut ni en bas : du marbre, de la laque, du laiton, du papier, du sable, de vraies ombres. C'est la matière et
le mouvement qui fascinent.

## Quand l'utiliser
- Pour une histoire douce, étonnante ou émouvante, de 20 à 60 s (au-delà, la moitié haute manque de place pour les
  images). Les histoires vraies d'animaux, de lieux, de destins.
- Pas pour un sujet grave ou triste au sens fort (catastrophe, victimes) : un fond « jeu » y serait déplacé.
- Le haut se fabrique **comme une vidéo `reel` ou `dessin`** : mêmes recherches, mêmes faits vérifiés, même logique
  d'écriture (`recettes/ecriture.md`). Seule différence : les images sont recadrées dans un format presque carré (1080 × 960).

## La fabrication (dossier de la vidéo = D)
1. Le texte comme d'habitude (`texte.txt`, `texte_joue.txt`, `outils/ecriture.py`), puis la voix (accord écrit, prix
   affiché) : `outils/voix.py D --oui`, puis `outils/prepare.py D`.
   *Pour essayer le montage sans rien payer* : `python3 outils/physique/voix_muette.py D` (une voix muette au minutage
   plausible ; la vraie voix remplacera tout).
2. Les images du haut : `outils/medias.py` (des vidéos d'abord, cadrées au centre ; une vidéo se pose avec sa durée,
   `<Media src="medias/x-1.mp4" duree={12.4} />`), ou des plans de dessin animé (plus bas).
3. Le bas : `python3 outils/physique/fond.py D --graine auto --compte <compte>` (quelques secondes ; il lit la durée dans
   `minutage.json`). `--mode <animation>` pour imposer l'animation (liste : `--liste`) ; sinon Clap en tire une que la chaîne n'a pas eue
   récemment (avec `--compte`, le spectateur voit presque toutes les autres avant de revoir la même).
4. `plans.tsx` (exemple complet : `exemples/styles/fondhypnotique.tsx`) :
   - `[0, D, () => <FondHypnotique />]` en premier (le bas, toute la vidéo) ;
   - un plan par image, calé sur `phrases.txt` : `[a, b, () => <Haut><Media src="medias/x.jpg" /></Haut>]` ;
   - `[0, D, () => <SousTitresHaut mots={minutage.mots} titre="…" />]` en dernier, avec
     `import minutage from './minutage.json';` en haut du fichier.
5. `config.json` : `"sousTitres": "aucun"` (ceux du film tomberaient sur l'animation : `SousTitresHaut` les met en bas de
   la moitié haute), une musique composée douce (`reveuse`, `nostalgie`, `mystere`, 0,12 à 0,16).
6. `python3 outils/rendu.py D`, la planche (`outils/physique/controle.py D` ou `outils/verifier.py`) regardée image par
   image : les sous-titres ne cachent pas l'essentiel de l'image du haut, rien n'est coupé, le bas bouge toujours.

## Le haut en dessin animé
- `[a, b, () => <Haut><Plan debut={a} fin={b}>{(t) => <>…</>}</Plan></Haut>]` : un plan du style dessin (`recettes/styles/dessin.md`), avec les
  mêmes décors (`<DecorPate>`), les mêmes pièces (`<PiecePate>`) et les mêmes objets (`<ObjetDessin>`), les pieds à y = 1330. `<Haut>` en montre la bande utile.
- **Sans `cam`, le plan se cadre seul** pour un personnage debout de 600 pixels : en pied, puis plus près, la tête toujours sous le titre.
- **Un petit sujet au sol** (un animal, un objet) : une caméra à sa hauteur, qui garde le sol juste au-dessus des sous-titres.
  `const vue = (z: number, x = 540) => ({z, x: 540 - x, y: 255 / z - 210});` puis `cam={(t) => vue(1.05 + 0.03 * (t - a), 560)}` : `z` de 1 à 1,4,
  `x` = ce qui doit être au milieu. À z = 1,05, le sujet a 430 pixels de haut au plus.
- **Une gare** : `<DecorPate nom="gare" heure="soir" t={t}><PiecePate nom="train" x={540} y={1210} s={0.92} etat="ouvert" /></DecorPate>` : ce qui est
  entre les balises passe sur la voie (y = 1210), derrière le quai.
- Une idée de mise en scène par histoire, tenue du début à la fin : dans l'exemple, tout est vu à hauteur de chien, et des gens on ne voit que les
  jambes ; pour dire dix ans d'attente, le chien ne bouge pas et c'est la saison qui saute autour de lui.

## Le début

- **Image 0** : l'image du haut est déjà l'histoire, à son moment le plus fort, et le **titre** de `SousTitresHaut` (3 à 7 mots) dit l'enjeu ; il reste en haut toute la vidéo. Le bas est déjà en mouvement, mais ce n'est jamais lui l'accroche.
- **Première phrase** : comme dans une vidéo `reel` (`recettes/styles/reel.md`), la pépite, dite tout de suite.
- **Juste après** : une nouvelle image en haut, et une deuxième raison de rester.
- **Leviers** : `curiosite`, `impossible`, `satisfaction`. **Le piège** : compter sur le bas pour retenir, avec une image banale en haut.

## Varier d'une vidéo à l'autre
- Une graine nouvelle à chaque vidéo (`--graine auto`) : animation, matières, couleurs, plateau, rythme.
  Registre : `donnees/comptes/<compte>/physique-faites.json` (graine, vidéo, date, animation choisie).
- Laisse Clap choisir l'animation (il ne reprend pas celles de la chaîne vues récemment) ; sur une série (« partie 1/3 »), garde la même pour toutes les parties, avec des
  graines différentes : le spectateur reconnaît la série.

## Le son
- La voix, et la musique de `config.json`, comme une vidéo racontée. Le fond n'a pas de son (il apaise, il ne parle pas).
- **Son TikTok** : parfois (`recettes/musique-tiktok.md`) ; s'il y en a un, il reste bas sous la voix (10 à 20 %), et la
  version sans musique se fait avec `rendu.py --sans-musique` comme d'habitude.

## Les pièges
- Lance `fond.py` **après** `prepare.py` : sinon le fond n'a pas la bonne durée (refais-le si la voix change).
- Le titre tient de y = 185 à 255 (322 sur deux lignes) et les sous-titres de 760 à 850 : place ce qui compte entre 340 et 740 (un personnage debout sur un quai, pas assis
  sur le bord du cadre). Un petit texte dans l'image (une plaque, une date) se met à côté du sujet, jamais sous le titre.
- Les plans du haut se superposent dans l'ordre du tableau : le fond d'abord, les sous-titres en dernier, sinon ils
  disparaissent derrière les images.
- Rien d'important à moins de 60 px de la ligne du milieu : la corde le couperait.
