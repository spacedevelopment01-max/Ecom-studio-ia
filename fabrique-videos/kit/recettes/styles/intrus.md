# 🔍 Trouve l'intrus (`intrus`)

Un jeu pour les yeux : 3 à 5 manches de plus en plus dures. Dans une **grille**, des dizaines d'émojis tous pareils sauf un ;
dans une **scène des différences**, la même image deux fois (en haut et en bas) avec 2 à 5 différences. Le spectateur met sur
pause pour chercher, la solution tombe après le compte à rebours (un cercle rouge se trace sur l'intrus, ou sur chaque
différence), et il écrit son score en commentaire. C'est un format qu'on regarde deux fois : on revient en arrière pour
vérifier. Composants : `moteur/src/formats/intrus.tsx`. Exemple complet : `exemples/styles/intrus.tsx`.

## L'accroche (les 2 premières secondes)
- Premier plan obligatoire : `<IntroIntrus total={N} />` (« Tu fais 4/4 ? », N = le vrai nombre de manches). La première
  phrase de la voix dit le défi avec ses mots : « Tu fais 4 sur 4 ? », et rien d'autre avant la manche 1.
- L'ouverture tient en 1,5 s au plus ; la manche 1 est à l'écran avant 1,5 s, avec le défi écrit dans la pastille du haut
  (`defi={{total: N, chances: …}}` ou `pique` sur la première manche).
- Sous le défi, ce qui pique (3.12, `recettes/accroche.md`) : `chances={[12, 12, 16, 20]}` (le nombre de cases de chaque
  grille, dans l'ordre) affiche la vraie chance au hasard (« 1 chance sur 46 080 »), dite aussi par la voix ; pour le jeu des
  différences, une phrase vraie qui pique : un pari ou un piège annoncé (`pique="Je parie que tu bloques à la 4"`), jamais
  « presque tout le monde se trompe » sans vraie enquête.
- Variantes : `defi="Tu tiens jusqu'à"`, `theme` (« Spécial animaux »), `sous` (la ligne du bas, sans `chances` ni `pique`).
- Jamais de pourcentage inventé (« 98 % ne trouvent pas »). « La dernière est la plus dure » se dit.

## Choisir les manches
- **3 à 5 manches**, au moins une grille ; une scène des différences au milieu change le rythme (pas plus de 2 par vidéo).
- **La difficulté monte** : manche 1 facile (il se sent fort, il reste), puis de plus en plus dur, la dernière la plus dure.
  Ce qui rend une grille dure : plus de cases (6 × 9 → 9 × 13), un intrus qui ressemble au motif, ou le même émoji
  transformé (`effet`). Repères qui marchent :
  - facile : un autre animal du même endroit (🐑 et 🐐, 🥕 et 🌶️, 🍋 et 🍌) ;
  - moyen : un émoji voisin (🐟 et 🐠, 🍎 et 🍅, ⚽ et 🏐) ou le même en miroir (`effet="miroir"`, un animal vu de profil) ;
  - dur : deux émojis presque jumeaux (😃 et 😄, 🐥 et 🐤, 🕐 et 🕑), le même penché (`effet="penche"`) ou à l'envers
    (`effet="tourne"`, seulement s'il a un haut et un bas visibles), ou des lettres et chiffres (`texte`, O et Q, 8 et B, 6 et 9).
- **Un seul intrus, trouvable** : il doit se voir dès qu'on le regarde (une forme ou une couleur vraiment différente).
  `effet="petit"` et `miroir` sur un émoji symétrique (⚽, 😀, 🌕) sont interdits : l'intrus serait invisible.
- **Où le cacher** : jamais au centre, jamais dans un coin, jamais sur le bord de la même manière deux fois ; varie d'une
  manche à l'autre (une fois en haut à droite, une fois en bas à gauche…).
- **Les différences** : 2 à 5 par scène, chacune nette (un objet absent, changé, en miroir, déplacé d'au moins 100 px, plus
  gros ou plus petit d'au moins 40 %). Jamais une différence de quelques pixels, jamais deux différences collées l'une à
  l'autre (au moins 160 px entre elles), jamais un objet coupé par le bord du cadre.
- Une vidéo à thème (« spécial animaux », « spécial cuisine ») ou mélangée ; tous les émojis de la manche vont avec la
  catégorie qu'on lit en haut. Aucun émoji de marque ni de drapeau d'un pays en guerre, aucun émoji de personne mis en scène de
  façon gênante.

## La voix (texte.txt) et les pauses
- Pour chaque manche, la voix dit seulement le cadre (« Manche 2 : un poisson n'en fait qu'à sa tête. ») : **jamais un indice
  qui donne la réponse** (ni l'animal intrus, ni « il regarde de l'autre côté », ni l'endroit).
- `pauses.json` : une pause de `reflexion` + 0,5 s après chaque phrase de manche. La voix ne parle jamais pendant la recherche.
  `reflexion` : 3 s pour une grille facile, 4 à 5 s ensuite, 5 à 6 s pour une scène des différences ou la dernière manche.
  Deux phrases de manche ne finissent jamais par les mêmes mots (la pause irait à la mauvaise place).
- Après la pause : la solution, courte et vivante (« La chèvre ! Facile. », « Celui-là penche ! Tu l'avais vu ? »). Pour les
  différences, la voix les dit dans l'ordre où les cercles apparaissent (de la première `b` à la dernière).
- Fin : « Combien tu en as trouvé ? Dis-le en commentaire ! » (avec tes mots).
- Durée : 4 manches ≈ 40 à 45 s (`courte`) ; 5 manches ≈ 50 à 55 s (`moyenne`).

## Monter les plans
- `[0, fin de l'ouverture] <IntroIntrus total={N} />`, puis un plan par manche, du début de la phrase de la manche jusqu'à la
  fin de la solution, puis `<FinIntrus manches={…} />` (le récapitulatif fait revenir en arrière).
- `compteA` = début de la pause dans `phrases.txt` moins début du plan.
- **Grille** : `<GrilleIntrus numero total categorie motif intrus? effet? colonnes lignes ligne colonne reflexion compteA />`.
  `ligne` et `colonne` se comptent depuis 1, en haut à gauche. La bulle de la solution dit « Ligne 7, colonne 3 » (ou
  `solution="…"`). Tailles conseillées : 6 × 9 (facile), 7 × 10, 8 × 11, 9 × 13 (le plus dense lisible).
  `consigne` = le titre (« Trouve l'intrus ! » par défaut), `appel` = la phrase sous le compte à rebours.
- **Différences** : `<Differences numero total categorie decor objets reflexion compteA />`. `decor` : `plage`, `prairie`,
  `nuit`, `cuisine`, `espace`, `fondmarin` (identique en haut et en bas). `objets` = [{e, x, y, taille?, miroir?, tourne?, b?}]
  dans une image de 960 × 620 (x de 70 à 890, y de 70 à 560 pour un objet entier) ; `b` décrit ce qui change en bas :
  `{absent: true}`, `{e: '🦞'}`, `{miroir: true}`, `{x, y}` (déplacé), `{taille}`, `{tourne}`. Le nombre de différences
  (titre, cercles, compteur) se compte tout seul : ce sont les objets qui ont `b`. 6 à 10 objets par scène, de 70 à 230 px,
  qui ne se cachent pas l'un l'autre. Les cercles se tracent dans l'ordre des objets qui ont `b` : le premier `premier` s
  après la fin du compte à rebours, puis un toutes les `ecart` s ; cale-les sur la voix qui dit chaque différence
  (`premier` = début de la première dans `phrases.txt` − fin du compte à rebours, `ecart` ≈ le temps entre deux).
- `palette` (lagon, citron, raisin, menthe, braise, nuit) : sinon les couleurs changent seules d'une manche à l'autre.
- `config.json` : `"sousTitres": "aucun"` (le format écrit la manche en grand ; des sous-titres cacheraient la grille).
- Bruitages (CLAUDE.md, « Les bruitages ») : le compte à rebours joue **son propre tic-tac** et la cloche de la solution est
  dans le format (une par différence) : **n'en ajoute aucun**. Musique `jeu` ou `joyeuse`, 0,14 à 0,18.

## Vérifier (la planche, image par image)
- L'intrus est bien unique et bien à la case annoncée (la bulle « Ligne …, colonne … » et le cercle sont au même endroit).
- Pendant la recherche, rien ne désigne l'intrus (ni la voix, ni un texte, ni une animation).
- Chaque différence se voit sur les deux images, et le cercle tombe pile dessus en haut comme en bas.
- Aucun émoji coupé par le bord de la carte ou du cadre, aucun texte qui déborde.

## Faire vivre une chaîne sans se répéter
- Changer de thème (animaux, fruits, sport, espace, objets, lettres et chiffres), de décor et de palette de départ.
- Changer le défi : « Tu fais 5/5 ? », « Personne ne trouve le dernier », « Tu tiens jusqu'à la manche 4 ? ».
- Ne jamais reprendre une manche déjà faite sur un compte de cet ordinateur (même motif, même intrus).

## Pièges
- Un intrus invisible (deux émojis qui se ressemblent trop en petit, une rotation sur un émoji rond) : la vidéo énerve au
  lieu d'amuser. Regarde la grille réduite à la taille d'un téléphone.
- La solution dite avant la fin du compte à rebours, ou une phrase de manche qui la donne.
- Une scène trop chargée où les objets se chevauchent : une différence cachée derrière un autre objet ne compte pas.
