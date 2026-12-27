# ❓ Quiz (`quiz`)

Un jeu où le spectateur se mesure. `config.json` : `"sousTitres": "bas"` (les mots de la voix, pour ceux qui regardent sans le son ; `"aucun"` si la voix ne dit que ce qui est déjà écrit). **Lis d'abord `recettes/jeux.md`** : le début, les questions, le tempo et la fin y sont.

## Écrire

- 4 questions en durée courte. Pour chacune, 3 réponses courtes (3 mots au plus), toutes crédibles : la mauvaise réponse à laquelle tout le monde pense est là.
- La voix lit la question, et les réponses seulement si elles tiennent en un mot chacune.
- Un thème serré vaut mieux qu'un quiz « culture générale » : on veut savoir si on s'y connaît, **là-dessus**.

## Le début

- **Image 0** : `<IntroQuiz total={4} theme="…" chances={3} />`, le défi « 4/4 ? » entier, le thème en étiquette, la vraie chance au hasard dessous.
- **Première phrase** : une seule, 45 caractères au plus : ce qui pique dans ce thème, ou le défi (`recettes/jeux.md`).
- **Juste après** : la question 1 à l'écran avant 1,5 s, le compte à rebours qui tourne.

## Monter les plans (`import {IntroQuiz, Quiz, FinQuiz} from '../formats'`)

- Exemple : `exemples/styles/quiz.tsx`. `<Quiz numero={1} total={4} question="…" choix={['…', '…', '…']} bonne={1} reflexion={3} compteA={2.1} explication="…" illustration=… illustrationApres=… />` (`bonne` se compte depuis 0 ; `explication` = le pourquoi en quelques mots à l'écran, 75 caractères au plus). La première porte en plus `defi={{total: 4, chances: 3}}`. À la fin, `<FinQuiz total={4} />` : la note tourne de 0 à 4.
- **Une image à chaque question, en clair, au milieu du jeu** (`illustration`) : sans elle, un quiz n'est que du texte. Une vraie photo ou vidéo d'`outils/medias.py` (`illustration="medias/…"`, `illustrationDuree` pour une vidéo), un objet en relief sur sa petite scène (`illustration="🔭"` : `python3 outils/objets.py --chercher "<mot>" "<mot>" --style quiz` trouve le bon), ou un dessin à toi, en éléments SVG dans 940 × 440 (`illustration={<Pieuvre />}`), quand il n'y a pas de clé Pixabay ou que le dessin montre mieux. Elle montre **le sujet de la question, jamais sa réponse** (des pyramides dans le désert, jamais un drapeau ni un lieu qui la donne). `illustrationApres` = ce qu'on voit quand la réponse tombe : la même scène, avec la réponse dedans. Écris ces propriétés en dernier.

## Pièges

Une question ambiguë ; une bonne réponse toujours à la même place ; l'explication la plus intéressante écrite à l'écran mais pas dite.
