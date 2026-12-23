# 🤔 Devine avec des émojis (`emojis`)

4 à 6 devinettes écrites en grands émojis (un pays, un métier, une expression, un plat, un animal, un objet, un film très connu…). `config.json` : `"sousTitres": "bas"`. **Lis d'abord `recettes/jeux.md`** : le début, le tempo et la fin y sont. Composants : `moteur/src/formats/emojis.tsx` ; exemple : `exemples/styles/emojis.tsx`.

## Écrire

- **Chaque devinette = 2 à 4 émojis (5 au plus), qui se lisent dans l'ordre**, comme un rébus, et qu'on peut trouver sans connaître la chaîne. Une seule bonne réponse : si deux réponses collent, change les émojis.
- **Pendant la devinette, rien d'écrit qui donne la réponse** : jamais le titre d'une œuvre, une marque, ni un mot de la réponse. Seulement la catégorie (« Un film d'animation ») et les émojis.
- **La voix ne dit que la catégorie** (« Un métier. »), se tait, puis donne la réponse et au plus une phrase avec **un détail vrai qui étonne**, jamais l'indice redit.
- À partir de la 2, chaque devinette a une mauvaise réponse qui vient d'abord à l'esprit. La dernière est la plus dure, avec `indice` (la première lettre de chaque mot tombe à mi-temps). Jamais deux devinettes de la même catégorie à la suite, sauf vidéo à thème.
- Les expressions françaises marchent très bien (elles font sourire à la réponse). Les œuvres : seulement des titres connus de tous.
- Aucun émoji de marque ni de drapeau d'un pays en guerre. Une réponse de plus de 22 lettres devient trop petite.

## Le début

- **Image 0** : `<IntroEmojis total={5} theme="…" pique="…" />` (la réponse est libre : pas de chance au hasard à calculer).
- **Première phrase** : ce qui pique, ou le défi avec quelques mots du thème, 45 caractères au plus ; **une seule phrase avant la première devinette**.
- **Juste après** : la devinette 1 à l'écran avant 1,5 s, `defi={{total: 5, pique: "…"}}`.
- **Le piège** : une première devinette trop dure.

## Monter les plans (`import {IntroEmojis, Devinette, FinEmojis} from '../formats'`)

- Un plan `<Devinette>` par devinette, du début de la catégorie dite jusqu'à la fin de la réponse : `numero`, `total`, `categorie`, `consigne` (« Devine le pays ! »), `emojis`, `reponse`, `explication`, `indice`, `reflexion` (3 ; 4 pour la dernière), `compteA`, `palette` (sinon les couleurs changent seules).
- Puis `<FinEmojis manches={…} />` : le récapitulatif fait revenir en arrière.
- `ampoule` à l'indice, au plus ; rien à l'arrivée des émojis.
- **Regarde chaque émoji sur la planche** : il se lit parfois autrement qu'on croit (🪢 est un nœud, 😬 une grimace).

## Pièges

Une devinette qu'on ne comprend que si on connaît déjà la réponse ; une devinette déjà faite sur une chaîne de cet ordinateur.
