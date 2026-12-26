# 🎞 Les images réelles (`reel`)

Un documentaire très rapide : la voix, sur de vraies vidéos et de vraies photos libres de droits. `config.json` : `"sousTitres": "bas"`. **Lis aussi `recettes/images-reelles.md`** (trouver, choisir et poser de vraies images).

## Écrire
- La photo ou la vidéo la plus frappante vient en premier, et la voix dit pourquoi elle est incroyable.
- Une image par morceau de phrase : **chaque image prouve ce que dit la voix**. Des légendes (une date, un lieu, un chiffre) sur les moments clés.
- La fin montre l'image qui répond à la question du début.

## Le début
- **Image 0** : la vidéo ou la photo la plus frappante de toute la sélection, plein cadre, déjà en mouvement.
- **Écran** : ce qu'elle a d'impossible, avec un chiffre ou un lieu.
- **Première phrase** : la voix confirme que c'est vrai et dit ce qui cloche.
- **Juste après** : ce qu'on ne voit pas encore sur l'image.
- **Leviers** : `impossible`, `renversement`, `vertige`.

## Monter les plans (`import {Media, Legende} from '../formats'`)
- `<Media src="medias/x-1.mp4" duree={12.4} depart={0} />` pour une vidéo (`duree` = celle affichée par l'outil), `<Media src="medias/x.jpg" />` pour une photo (au-delà de 2,7 s, elle change de cadre toute seule, comme le ferait un monteur ; `mouvement="avant|arriere|gauche|droite"` pour un glissement, `"marche"` pour des yeux qui avancent) ; `<Legende texte="Paris, 1911" sous="le 21 août" forts={['1911']} />` par-dessus (`forts` = les mots en couleur).
- Exemple : `exemples/styles/vitrine.tsx`.

## Pièges
- Une belle image décorative qui ne montre pas ce que dit la voix ; deux fois la même image ; une suite de photos sans vidéo (ça fait diaporama).
