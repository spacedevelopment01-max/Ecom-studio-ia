# 👀 POV : tu y es (`pov`)

Le spectateur vit la scène, à la deuxième personne, sur de vraies images. `config.json` : `"sousTitres": "bas"`. **Lis aussi `recettes/images-reelles.md`**.

## Écrire
- « POV : tu es [qui] en [quand, où] », et **le problème tombe dans la même seconde**.
- Au présent, avec des détails des sens (l'odeur, le bruit, le froid) et des ennuis qui s'enchaînent, **tous historiquement vrais**.
- La fin : le retournement, ou le fait vrai le plus dur à croire.

## Le début
- **Image 0** : la scène vue par ses yeux, déjà en galère.
- **Écran** : « POV : tu es [qui] en [quand, où] ».
- **Première phrase** : le problème, au présent.
- **Juste après** : le problème suivant, pire.
- **Leviers** : `toi`, `enjeu`.

## Monter les plans (`import {Media, POV, Paupieres, Legende} from '../formats'`)
- `<><Media src="medias/boulangerie-2.mp4" duree={…} /><Paupieres /><POV texte="tu es boulanger à Paris en 1789" /></>` (les paupières toujours entre l'image et le texte), puis une image par ennui, comme `reel` ; une photo prend `mouvement="marche"` : on avance avec lui. D'un plan à l'autre, ses yeux clignent tout seuls.

## Pièges
- Une visite guidée au lieu d'une galère vécue ; un détail d'une autre époque.
