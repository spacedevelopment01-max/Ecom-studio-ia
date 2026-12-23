# Les jeux à questions : quiz, vrai ou faux, émojis, intrus

Ce que les quatre partagent. La fiche du style (`recettes/styles/<id>.md`) dit le reste.

## Le début (imposé)

- **Le premier plan est l'ouverture « Tu fais N/N ? »** (`<IntroQuiz total={N} theme="…" />`, `<IntroEmojis>`, `<IntroIntrus>`), avec **le vrai nombre de questions**, **1,5 s au plus**, déjà entière à l'image 0. **La question 1 est à l'écran avant 1,5 s**, avec le défi écrit en haut (`defi={{total: N, chances: …}}` ou `pique` sur la première question) : `outils/verifier.py` refuse plus tard.
- **La voix ne dit qu'une phrase, 45 caractères au plus** (2 secondes et demie), puis elle lit tout de suite la question 1, qui est déjà à l'écran. Cette phrase est ce qui pique (le bobard caché dans le lot, le pari, le piège qui attend), ou le défi lui-même avec son vrai nombre. **Jamais les deux à la suite** : le défi est déjà écrit en grand, et deux phrases font attendre la première question. « Tu fais N sur N ? » est la forme du jeu, jamais une phrase d'exemple à recopier. La règle (« 3 secondes ») est écrite, pas dite.
- **Sous le défi, ce qui pique, et qui est vrai** (écrit, la voix ne le dit pas) :
  - **la vraie chance au hasard** quand elle se calcule : `chances={3}`, ou `{[3, 3, 2]}` (une valeur par question) ; le format fait le calcul (4 grilles de 12 cases : 1 chance sur 20 736) et le contrôleur le vérifie ;
  - sinon **une phrase vraie** (`pique`, 40 caractères au plus) : le groupe nommé (une génération, un métier, une ville), un pari (« Je parie que tu bloques à la 3 »), un piège annoncé sans dire où il est.
  - **Jamais un pourcentage inventé** (« 95 % se trompent »), ni un « presque personne ». Jamais un indice sur une réponse. À l'écran, aucune étiquette « Le piège » au-dessus d'une question : elle le désigne.
- **Sentiment** `defi`, leviers `orgueil` et `toi`. Le piège : un thème flou, une première question trop dure (il part vexé), une ouverture qui traîne.

## Les questions

- **Chacune se comprend seule, à la première lecture, par quelqu'un qui ne connaît pas le sujet** : elle dit en clair de quoi on parle, puis ce qu'on demande. Mauvais : « 1933 : un gorille géant rugit au cinéma. C'était quels animaux ? ». Bon : « Le rugissement du gorille géant King Kong, en 1933, mélange les cris de deux animaux. Lesquels ? ».
- **La difficulté monte** : la première facile (il se sent fort, il reste), la dernière la plus dure (« la dernière est la plus dure » peut se dire). **Au moins une sur trois piège ceux qui croient savoir** : la réponse qui vient d'abord à l'esprit est fausse. Une suite de questions faciles ne pique personne.
- **Une seule bonne réponse**, vérifiée dans deux sources ; aucune réponse devinable par élimination ; jamais une question déjà posée sur une chaîne de cet ordinateur.
- **La réponse, puis son pourquoi en une vraie phrase**, comprise seule, avec un détail qui étonne : c'est la récompense qui fait rester pour la suivante. Jamais un bout de phrase ni un mot de métier. Mauvais : « Leurs rugissements, ralentis et passés à l'envers. ». Bon : « On a enregistré un lion et un tigre, puis joué le son au ralenti et à l'envers, comme une cassette qu'on rembobine. »
- **Un animateur, pas une liste** : la voix réagit (« Raté ? Moi aussi. »), prévient, taquine ; jamais deux enchaînements pareils.

## Le tempo

- **Le tempo des jeux : 6 à 8 s par question**, de la question à la réponse : 2 s pour la poser, 3 s de compte à rebours, la réponse et son pourquoi en une phrase. 4 questions font environ 30 s. `outils/verifier.py` signale une question de plus de 9 s (10,5 s pour les différences).
- **La voix se tait pendant qu'on cherche** : `pauses.json`, une pause de `reflexion` + 0,5 s après chaque question ; deux questions ne finissent jamais par les mêmes mots (la pause irait à la mauvaise place). `compteA` = le début de cette pause dans `phrases.txt`, moins le début du plan.
- **La réponse n'est jamais dite, écrite ni montrée avant la fin du compte à rebours** (voix, sous-titres, image, titre).
- **Les sons du jeu sont dans les formats** (le tic-tac, la cloche, le tampon) et la musique baisse toute seule : n'ajoute aucun son. Musique `jeu` ou `joyeuse`, 0,14 à 0,18.

## La fin

Le dernier plan (`<FinQuiz />`, `<FinEmojis manches={…} />`, `<FinIntrus manches={…} />`) et une question pour les commentaires, avec tes mots à chaque fois (« Combien tu en as eu ? »).

## Ne pas se répéter

Change le thème, la palette de départ, la musique et le défi (`defi="Tu tiens jusqu'à"`) d'une vidéo à l'autre.
