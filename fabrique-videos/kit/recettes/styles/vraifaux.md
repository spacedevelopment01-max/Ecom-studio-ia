# ✅ Vrai ou faux (`vraifaux`)

Le spectateur parie. `config.json` : `"sousTitres": "bas"` (les mots de la voix, pour ceux qui regardent sans le son ; `"aucun"` si la voix ne dit que ce qui est déjà écrit). **Lis d'abord `recettes/jeux.md`** : le début, les questions, le tempo et la fin y sont.

## Écrire

- 4 affirmations en durée courte, chacune en une phrase claire, qui dit de quoi elle parle.
- **Rien à deviner dans l'affirmation** : un mot étranger, un jeu de mots, un objet ou un nom que tout le monde ne connaît pas s'explique en trois mots, dedans. Mauvais : « Au Mexique, la Nova a raté à cause de son nom. » (on ne sait ni ce qu'est la Nova, ni ce que veut dire son nom). Bon : « Au Mexique, personne n'achetait la voiture Nova, parce que « no va » veut dire « ça roule pas ». »
- **Alterne vrai et faux sans motif prévisible** (jamais vrai, faux, vrai, faux).
- **Une fausse affirmation est une vraie idée reçue**, que les gens croient ; une vraie est presque impossible à croire. Jamais à moitié vraie.
- Après le tampon : le pourquoi en une vraie phrase, dite. Pour un « faux », ce qui est vrai à la place.
- Garde la plus folle de toutes pour la fin.

## Le début

- **Image 0** : `<IntroQuiz total={4} theme="…" chances={2} />`, le défi « 4/4 ? » entier et sa vraie chance au hasard.
- **Première phrase** : une seule, 45 caractères au plus : ce qui pique (il y a du faux dans le lot), ou le défi (`recettes/jeux.md`).
- **Juste après** : la première affirmation à l'écran avant 1,5 s, **celle qui semble la plus fausse alors qu'elle est vraie**.
- **Leviers** : `orgueil`, `renversement`.

## Monter les plans (`import {IntroQuiz, VraiFaux, FinQuiz} from '../formats'`)

- Exemple : `exemples/styles/quiz.tsx`. `<VraiFaux numero={1} total={4} affirmation="…" reponse={true} reflexion={3} compteA={2.4} explication="…" illustration=… illustrationApres=… />` ; la première porte en plus `defi={{total: 4, chances: 2}}`.
- **Une image à chaque affirmation, en clair, au milieu du jeu** (`illustration`) : sans elle, on ne voit que du texte. Une vraie photo ou vidéo d'`outils/medias.py` (`illustration="medias/…"`, `illustrationDuree` pour une vidéo), un objet en relief sur sa petite scène (`illustration="🔭"` : `python3 outils/objets.py --chercher "<mot>" "<mot>" --style vraifaux` trouve le bon), ou un dessin à toi, en éléments SVG dans 940 × 440 (`illustration={<Cage />}`), quand il n'y a pas de clé Pixabay ou que le dessin montre mieux. Elle montre l'affirmation comme si elle était vraie, **jamais un indice** ; `illustrationApres` = ce qu'on voit quand la réponse tombe : ce qui se passait vraiment. Écris ces propriétés en dernier.

## Pièges

Une affirmation qui joue sur un mot (on se sent trompé) ; un « faux » sans dire ce qui est vrai ; une explication télégraphique.
