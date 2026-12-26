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

## Monter les plans (`import {Media, Legende, SousLaLoupe, Tirages} from '../formats'`)
- `<Media src="medias/x-1.mp4" duree={12.4} depart={0} />` pour une vidéo (`duree` = celle affichée par l'outil), `<Media src="medias/x.jpg" />` pour une photo (au-delà de 2,7 s, elle change de cadre toute seule, comme le ferait un monteur ; `mouvement="avant|arriere|gauche|droite"` pour un glissement, `"marche"` pour des yeux qui avancent). **Le sujet d'une photo se détache de son décor tout seul** au montage (les 5 premières photos) : prends des photos avec **un sujet net et entier** (un animal, une personne de dos, un objet, un monument) qui laisse voir son décor autour.
- **Un titre** : `<Media src="medias/x.jpg" titre="Paris, 1911" sous="le 21 août" forts={['1911']} />` (3 à 6 mots ; `forts` = les mots en couleur) : le moteur le pose derrière le sujet quand il reste lisible, sinon là où il ne cache pas un visage. Sur une vidéo, ou plus tard dans le plan : `<Legende texte="…" sous="…" />` par-dessus.
- **Montrer un détail** : `<SousLaLoupe src="medias/x.jpg" x={0.36} y={0.4} texte="Regarde sa patte" />` : une vraie loupe se pose dessus et le grossit (`x`, `y` = où est le détail à l'écran, de 0 à 1 ; regarde la photo pour le placer). Une ou deux fois par vidéo, sur ce que la voix dit de regarder.
- **Plusieurs exemples d'un coup** : `<Tirages images={[{src: 'medias/a.jpg', texte: 'Le lion', t: 0}, {src: 'medias/b.jpg', texte: 'Le renard', t: 1.2}]} />` : des photos jetées sur une table (2 à 4 ; `t` = la seconde du plan où la voix nomme chacune).
- Exemple : `exemples/styles/vitrine.tsx`.

## Pièges
- Une belle image décorative qui ne montre pas ce que dit la voix ; deux fois la même image ; une suite de photos sans vidéo (ça fait diaporama).
