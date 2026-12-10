# 🤔 Devine avec des émojis (`emojis`)

Un jeu : 4 à 6 devinettes écrites en grands émojis (un pays, un métier, un film, une expression, un plat, un animal, un
objet, un lieu…). Le spectateur cherche pendant le compte à rebours, la réponse tombe après le silence, et il écrit son
score en commentaire. Composants : `moteur/src/formats/emojis.tsx`. Exemple complet : `exemples/styles/emojis.tsx`.

## L'accroche (les 2 premières secondes)
- Premier plan obligatoire : `<IntroEmojis total={N} theme="…" reflexion={3} />` (« Tu fais 5/5 ? »), N = le vrai nombre
  de devinettes. La première phrase de la voix dit le défi : « Tu fais 5 sur 5 avec des émojis ? » (la forme du jeu, pas une phrase
  d'exemple : elle se dit telle quelle avec le vrai nombre, ou avec quelques mots du thème après « Tu fais N sur N »).
- Sous le défi, une phrase vraie qui pique (`pique="Je parie que tu bloques à la 3"`, un piège annoncé, une vraie enquête des
  `faits`) : la réponse est libre, il n'y a pas de chance au hasard à calculer (`recettes/accroche.md`).
- L'ouverture tient en 1,5 s au plus (« Trois secondes chacune » est écrit, pas dit) ; la devinette 1 est à l'écran avant
  1,5 s, avec le défi écrit en haut (`defi={{total: N, pique: "…"}}` sur la première devinette).
- **Une seule phrase avant la première devinette** (essai « Émojis », jugé 6/10 : « trop lent ») : le défi, avec au plus
  quelques mots du thème. Le piège annoncé ou le pari s'écrivent (`pique`, 40 caractères au plus), ils ne se disent pas : la
  voix passe tout de suite à la catégorie de la devinette 1.
- Jamais de pourcentage inventé (« 95 % des gens ratent la dernière »). « La dernière est la plus dure » se dit.

## Choisir les devinettes
- Chaque devinette = 2 à 4 émojis (5 au plus), qui se lisent **dans l'ordre**, comme un rébus. On doit pouvoir la trouver
  sans connaître la chaîne. Une seule bonne réponse possible ; si deux réponses collent, on change les émojis.
- **Pendant la devinette, rien d'écrit qui donne la réponse** : jamais le titre d'une œuvre, jamais un nom de marque, jamais
  un mot de la réponse. Seulement la catégorie (« Un film d'animation ») et les émojis. La réponse s'écrit après le compte à
  rebours.
- Aucun émoji de marque ou de drapeau d'un pays en guerre ; aucun émoji de personne mis en scène de façon gênante.
- Varier les catégories dans une vidéo (pays, métier, film, expression…) ou faire une vidéo à thème (« spécial expressions »,
  « spécial pays ») ; alterner les deux d'une vidéo à l'autre.
- Les œuvres : seulement des titres très connus de tout public, jamais une œuvre récente dont on ne sait pas si elle est
  connue. Les expressions françaises marchent très bien (et font sourire au moment de la réponse).
- Vérifier chaque émoji sur la planche : la police du kit (Noto Color Emoji, Unicode 16) les a tous, mais un émoji peut se lire
  autrement qu'on croit (🪢 est un nœud de corde, 😬 une grimace qui montre les dents).

## L'ordre
1. Facile (il se sent fort, il reste). 2 et 3 : de plus en plus dures. La dernière : la plus dure, avec `indice` (la première
lettre de chaque mot tombe à mi-temps). Jamais deux devinettes de la même catégorie à la suite.
**De vrais pièges** : à partir de la 2, chaque devinette a une mauvaise réponse qui vient d'abord à l'esprit (la fête qu'on
croit italienne et qui est espagnole) ; « la plus dure » doit l'être vraiment pour un Français. Une suite de devinettes
faciles ne pique personne et fait défiler.

## La voix (texte.txt) et les pauses
- Pour chaque devinette, la voix dit seulement la catégorie (« Un métier. ») ; jamais un indice qui donne la réponse.
- `pauses.json` : une pause de `reflexion` + 0,5 s (3,5 s pour 3 s) après chaque catégorie. La voix ne parle jamais
  pendant le compte à rebours.
- Après la pause : la réponse, et au plus une courte phrase avec **un détail vrai qui étonne** (un chiffre, une origine
  inattendue), jamais l'indice redit : c'est la récompense qui fait rester pour la suivante (`explication`, vérifiée dans `faits`).
- Fin : « Combien tu en as eu ? Dis-le en commentaire. » (avec tes mots, pas toujours la même phrase).
- Durée (« courte ») : environ 5 à 6 s par devinette (catégorie, 3 s pour chercher, réponse) ; 4 devinettes ≈ 25 à 30 s,
  5 ≈ 32 s ; 6 devinettes ou plus : durée moyenne.

## Monter les plans
- `[0, fin de l'ouverture] <IntroEmojis />`, puis un plan `<Devinette>` par devinette, du début de la catégorie dite jusqu'à
  la fin de la réponse, puis `<FinEmojis manches={…} />` (le récapitulatif fait revenir en arrière).
- `compteA` = début de la pause dans `phrases.txt` moins début du plan. `reflexion` = 3 (4 pour la dernière si elle est très dure,
  et la pause fait alors 4,5 s).
- Props : `numero`, `total`, `categorie`, `consigne` (« Devine le pays ! »), `emojis`, `reponse`, `explication` (facultatif),
  `indice` (la plus dure), `palette` (sinon les couleurs changent seules d'une devinette à l'autre).
- `config.json` : `"sousTitres": "bas"`. Bruitages (CLAUDE.md, « Les bruitages ») : le compte à rebours joue
  **son propre tic-tac** (n'en ajoute jamais un autre), la cloche de la devinette trouvée aussi
  (n'en ajoute pas) ; `ampoule` à l'indice, au plus ; rien à l'arrivée des émojis. Musique joyeuse ou marche comique, 0,14 à 0,18.

## Faire vivre une chaîne sans se répéter
- Changer de thème (pays, plats, métiers, expressions, animaux, objets du quotidien, films, chansons enfantines connues…).
- Changer le défi : « Tu fais 5/5 ? », `defi="Personne ne fait"`, `defi="Tu tiens jusqu'à"`.
- Changer la palette de départ (`palette` de l'ouverture et des devinettes) et la musique.
- Ne jamais reprendre une devinette déjà faite sur un compte de cet ordinateur.

## Pièges
- Une devinette qui ne se lit que si on connaît déjà la réponse (trop vague) ou qui en accepte deux.
- La réponse dite ou écrite avant la fin du compte à rebours (voix, sous-titres, titre de la consigne).
- Une réponse trop longue (plus de 22 lettres) : les cases deviennent petites ; choisir une forme plus courte.
