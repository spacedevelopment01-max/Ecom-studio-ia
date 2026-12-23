# 🔍 Trouve l'intrus (`intrus`)

Un jeu pour les yeux : 3 à 5 manches de plus en plus dures. Dans une **grille**, des dizaines d'émojis tous pareils sauf un ; dans une **scène des différences**, la même image deux fois avec 2 à 5 différences. Un cercle rouge se trace sur la solution. C'est un format qu'on regarde deux fois. `config.json` : `"sousTitres": "aucun"` (des sous-titres cacheraient la grille). **Lis d'abord `recettes/jeux.md`** : le début, le tempo et la fin y sont. Composants : `moteur/src/formats/intrus.tsx` ; exemple : `exemples/styles/intrus.tsx`.

## Choisir les manches

- Au moins une grille ; une scène des différences au milieu change le rythme (pas plus de 2 par vidéo).
- **La difficulté monte** : plus de cases (7 × 8 → 10 × 12), un intrus qui ressemble au motif, ou le même émoji transformé (`effet`). Repères :
  - facile : un autre animal du même endroit (🐑 et 🐐, 🥕 et 🌶️, 🍋 et 🍌) ;
  - moyen : un émoji voisin (🐟 et 🐠, 🍎 et 🍅, ⚽ et 🏐) ou le même en miroir (`effet="miroir"`, un animal vu de profil) ;
  - dur : deux émojis presque jumeaux (😃 et 😄, 🐥 et 🐤, 🕐 et 🕑), le même penché (`effet="penche"`) ou à l'envers (`effet="tourne"`, seulement s'il a un haut et un bas visibles), ou des lettres et chiffres (`texte`, O et Q, 8 et B, 6 et 9).
- **Un seul intrus, trouvable** : il se voit dès qu'on le regarde. `effet="petit"`, et `miroir` sur un émoji symétrique (⚽, 😀, 🌕), sont interdits : l'intrus serait invisible.
- **Où le cacher** : jamais au centre, jamais dans un coin, jamais deux fois au même endroit.
- **Les différences** : 2 à 5 par scène, chacune nette (un objet absent, changé, en miroir, déplacé d'au moins 100 px, plus gros ou plus petit d'au moins 40 %), à 160 px au moins l'une de l'autre, jamais un objet coupé par le bord ni caché derrière un autre.
- Tous les émojis de la manche vont avec la catégorie écrite en haut. Aucun émoji de marque ni de drapeau d'un pays en guerre. Jamais une manche déjà faite sur une chaîne de cet ordinateur.

## Le début

- **Image 0** : `<IntroIntrus total={4} chances={[56, 72, 90, 120]} />` (le nombre de cases de chaque grille, dans l'ordre) ; avec une scène des différences, `pique="…"` à la place. Variantes : `theme`, `defi`, `sous` (la ligne du bas, sans `chances` ni `pique`).
- **Première phrase** : une seule, 45 caractères au plus : ce qui pique, ou le défi avec le vrai nombre de manches (`recettes/jeux.md`).
- **Juste après** : la manche 1 à l'écran avant 1,5 s, le défi dans la pastille du haut (`defi`).
- **Le piège** : une ouverture qui retarde la première grille.

## La voix

- Pour chaque manche, seulement le cadre, avec le sourire (« Manche 2 : un poisson n'en fait qu'à sa tête. ») : **jamais un indice** (ni l'animal, ni « il regarde de l'autre côté », ni l'endroit).
- `reflexion` : 3 s pour une grille facile, 4 à 5 s ensuite, 5 à 6 s pour des différences ou la dernière manche ; `pauses.json` : `reflexion` + 0,5 s.
- Après la pause : la solution, courte et vivante (« La chèvre ! Facile. »). Pour les différences, la voix les dit dans l'ordre où les cercles apparaissent.
- 4 manches ≈ 40 à 45 s ; 5 manches ≈ 50 à 55 s (`moyenne`).

## Monter les plans (`import {IntroIntrus, GrilleIntrus, Differences, FinIntrus} from '../formats/intrus'`)

- Un plan par manche, du début de sa phrase jusqu'à la fin de la solution, puis `<FinIntrus manches={…} />` (le récapitulatif fait revenir en arrière).
- **Grille** : `<GrilleIntrus numero total categorie motif intrus? effet? colonnes lignes ligne colonne reflexion compteA />`. `ligne` et `colonne` se comptent depuis 1, en haut à gauche ; la solution écrit « Ligne 7, colonne 3 » (ou `solution="…"`). `consigne` = le titre, `appel` = la phrase sous le compte à rebours. Des cases presque carrées en tout : 7 × 8, 8 × 9, 9 × 10, puis 10 × 12, le plus dense qui se lise.
- **Différences** : `<Differences numero total categorie decor objets reflexion compteA />`. `decor` : `plage`, `prairie`, `nuit`, `cuisine`, `espace`, `fondmarin`. `objets` = [{e, x, y, taille?, miroir?, tourne?, b?}] dans une image de 960 × 620 (x de 70 à 890, y de 70 à 560), 6 à 10 objets de 70 à 230 px ; `b` = ce qui change en bas : `{absent: true}`, `{e: '🦞'}`, `{miroir: true}`, `{x, y}`, `{taille}`, `{tourne}`. Les cercles se tracent dans l'ordre des objets qui ont `b` : `premier` = le début de la première solution dite, moins la fin du compte à rebours ; `ecart` = le temps entre deux.
- `palette` (lagon, citron, raisin, menthe, braise, nuit) : sinon les couleurs changent seules.

## Regarde la planche

- L'intrus est unique, à la case annoncée, et le cercle est dessus. Regarde la grille à la taille d'un téléphone : un intrus invisible énerve au lieu d'amuser.
- Pendant la recherche, rien ne le désigne (voix, texte, animation).
- Chaque différence se voit sur les deux images, et son cercle tombe dessus en haut comme en bas.
