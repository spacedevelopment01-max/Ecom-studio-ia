# 📏 L'échelle et les chiffres (`chiffres`)

Rendre visible un nombre impossible, dans un atelier de mesure : un tableau à volets, un vrai mètre ruban, les choses comparées en 3D sur l'établi. `config.json` : `"sousTitres": "bas"`.

## Écrire
- Le chiffre fou, dit en une phrase et montré en grand, puis des comparaisons avec des choses que tout le monde connaît (un stade, la tour Eiffel, ta chambre), **chacune plus forte que la précédente**.
- **Chaque calcul est refait deux fois**, et chaque chiffre vient des `faits`.
- La fin : la comparaison la plus folle, celle qui donne le vertige. La relance, c'est la comparaison suivante.

## Le début
- **Image 0** : le chiffre fou en grand, déjà posé à côté d'une chose que tout le monde connaît.
- **Première phrase** : le chiffre, et ce qu'il veut dire pour toi.
- **Juste après** : la première comparaison, déjà vertigineuse.
- **Leviers** : `vertige`, `toi`.

## Monter les plans (`import {Compteur, Barres, Comparaison} from '../formats'`)
- `<Compteur avant="Pour compter jusqu'à un milliard, il te faudrait…" a={31.7} decimales={1} unite="ans" legende="à un nombre par seconde, sans jamais dormir" objet="⏳" />` : le nombre se compte sur les volets ; `objet` = la chose qu'on mesure (un émoji, montré en 3D), à mettre chaque fois qu'il y en a une.
- `<Comparaison titre="Si la Terre était une bille…" gauche={{nom, emoji, taille: 1}} droite={{nom, emoji, taille: 109}} />` : deux tailles à la vraie proportion (`taille` = les vraies mesures, dans la même unité ; la plus petite, si elle n'est plus qu'un point, est aussi montrée dans une loupe).
- `<Barres titre="Vitesse maximale" unite="km/h" elements={[{nom, valeur, emoji}, …]} />` : quelques valeurs côte à côte.
- De vraies images (`<Media>`, `recettes/images-reelles.md`) peuvent montrer les choses comparées.

## Pièges
- Un chiffre seul, sans rien pour le sentir ; une avalanche de chiffres ; deux unités différentes dans la même comparaison.
