# 🏆 Le top 5 (`top`)

Un classement où l'on attend le numéro 1. `config.json` : `"sousTitres": "bas"`. **Lis aussi `recettes/images-reelles.md`** : chaque place a sa vraie image.

## Écrire
- Du 5 au 1, 6 à 10 s par place. **Chaque place a sa surprise** (un chiffre, un détail inattendu), pas seulement un nom : une place sans surprise se remplace. Le 3 doit déjà étonner.
- **Le numéro 1 est vraiment au-dessus des autres**, puis on coupe. Il se garde pour la fin et ne se montre pas avant.
- Ici, la relance, c'est la place suivante : jamais de phrase de liaison (« Passons au numéro 3 »).

## Le début
- **Image 0** : **le sujet du classement est écrit à l'écran dès 0 s**, en clair (« Ce que Napoléon a mis dans ta cuisine »), sur une image nette de ce sujet ; jamais un « ? » seul ni un tableau flou : on doit savoir de quoi parle ce top.
- **Première phrase** : le thème et un indice sur le numéro 1, sans le dire.
- **Juste après** : le numéro 5 arrive déjà avec un fait qui surprend.
- **Leviers** : `curiosite`, `vertige`.

## Monter les plans (`import {IntroClassement, Place, Media} from '../formats'`)
- `<IntroClassement titre="…" sous="…" image="medias/…" imageDuree={…} />` (le titre est plein dès la première image, l'image est assombrie toute seule), puis `<Place rang={5} titre="…" sous="le détail qui surprend" src="medias/…" />` (ou `emoji`, montré en relief : `python3 outils/objets.py --chercher "<mot>" "<mot>" --style top` trouve le bon) du 5 au 1.
- La fin montre le numéro 1 en vrai (sa vraie image), jamais la même image qu'au début.

## Pièges
- Un classement sans enjeu (« les 5 plus beaux… ») ; un numéro 1 plus faible que le 2 ; une place qui n'est qu'un nom.
