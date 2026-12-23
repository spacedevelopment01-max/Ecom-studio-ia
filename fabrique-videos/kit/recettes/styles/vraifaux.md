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
- **Première phrase** : le défi et le thème.
- **Juste après** : la première affirmation à l'écran avant 1,5 s, **celle qui semble la plus fausse alors qu'elle est vraie**.
- **Leviers** : `orgueil`, `renversement`.

## Monter les plans (`import {IntroQuiz, VraiFaux, FinQuiz} from '../formats'`)

- `<VraiFaux numero={1} total={4} affirmation="…" reponse={true} reflexion={3} compteA={2.4} explication="…" />` ; la première porte en plus `defi={{total: 4, chances: 2}}`.
- Une vraie image derrière chaque affirmation (`image`, `imageDuree`) : son sujet, jamais un indice sur la réponse.

## Pièges

Une affirmation qui joue sur un mot (on se sent trompé) ; un « faux » sans dire ce qui est vrai ; une explication télégraphique.
