# ⏳ Avant / Après (`avantapres`)

Le temps qui passe en une image : deux vrais tirages photo sur une table, celui d'avant se soulève et découvre celui d'aujourd'hui. `config.json` : `"sousTitres": "bas"`. **Lis aussi `recettes/images-reelles.md`**.

## Écrire
- La différence la plus choquante d'abord, puis pourquoi ça a changé, et **un détail qui n'a pas bougé** (c'est souvent lui qui étonne le plus).
- La fin : ce que deviendra peut-être l'« après ».

## Le début
- **Image 0** : le tirage d'avant, déjà posé, avec sa date ; la question « Et aujourd'hui ? » tombe dessus toute seule.
- **Écran** : les deux dates, ou ce qui a disparu.
- **Première phrase** : ce qui a changé de plus fou.
- **Juste après** : le détail qui n'a pas bougé, annoncé sans être montré.
- **Leviers** : `impossible`, `toi`.

## Monter les plans (`import {AvantApres, Media, Legende} from '../formats'`)
- `<AvantApres titre="La tour Eiffel" avant={{src: 'medias/avant-1.jpg', etiquette: '1887', texte: 'Le chantier'}} apres={{src: 'medias/apres-1.jpg', etiquette: "Aujourd'hui", texte: '…'}} />`.
- `revele` (1,6 s au départ) : le moment où l'ancien tirage se soulève, calé sur les mots qui parlent d'aujourd'hui. `etiquette` : la date (courte) ; `texte` : 6 mots au plus.
- L'image d'avant vient des archives libres (`outils/medias.py --commons`), avec sa vraie date.

## Pièges
- Deux images qui ne montrent pas vraiment le même endroit ou la même chose ; une date écrite au hasard.
