# 📖 L'histoire à l'écran (`histoire_ecran`)

On lit une histoire comme un roman, phrase par phrase, écrite en gros sur des feuilles de papier qui tombent l'une sur l'autre au milieu de l'écran, sur une vidéo calme. `config.json` : `"sousTitres": "centre"`. **Lis aussi `recettes/images-reelles.md`** pour les fonds.

## Écrire
- **Des phrases courtes, qui se lisent seules d'un coup d'œil**, au présent ou au passé simple. Une phrase trop longue pour être lue d'un coup se coupe en deux.
- Un indice planté au début, la tension qui monte phrase après phrase.
- La fin : le retournement, en une ligne, qui donne envie de relire le début.

## Le début
- **Image 0** : la première ligne, déjà écrite en grand (jamais lettre à lettre depuis le vide), sur une vidéo calme.
- **Première phrase** : la première ligne d'un roman qu'on ne peut pas lâcher, au milieu de l'action, avec un détail qui cloche.
- **Juste après** : la deuxième ligne rend le détail plus inquiétant ou plus drôle.
- **Leviers** : `curiosite`, `frisson`, `enjeu`.

## Monter les plans (`import {Media} from '../formats'`)
- `<Media src="medias/fond.mp4" duree={…} assombrir={0.35} />` (vagues, route de nuit, pluie, forêt…). **Ici, la phrase au centre est l'image** : elle change toutes les 1 à 2 s et tient le rythme ; le moteur la coupe au sens tout seul.
- Le fond change seulement à chaque grande étape de l'histoire (3 à 5 fonds dans une vidéo courte), et chacun montre ce que dit l'étape (le lieu, l'objet, l'archive), jamais un décor sans rapport.

## Pièges
- Une phrase trop longue ; un fond trop clair ou trop agité, sur lequel on lit mal ; un fond qui raconte autre chose.
