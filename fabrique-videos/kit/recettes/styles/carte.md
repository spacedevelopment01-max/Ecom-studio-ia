# 🗺 La carte animée (`carte`)

Une histoire qui voyage sur une vraie carte en relief (les vraies montagnes, les vrais fonds marins), posée sur la table d'un capitaine. `config.json` : `"sousTitres": "bas"`.

## Écrire
- Le trajet se dessine pendant que l'histoire avance ; chaque étape a sa date et son fait ; des distances et des durées concrètes (« à pied, trois mois »).
- La fin : le point d'arrivée, et ce qu'il a changé.

## Le début
- **Image 0** : la carte est **déjà zoomée sur le lieu**, le trajet déjà commencé.
- **Écran** : la distance ou la durée folle.
- **Première phrase** : ce qui s'est passé là, ou le voyage impossible, en une phrase concrète.
- **Juste après** : l'obstacle sur le trajet.
- **Leviers** : `enjeu`, `vertige`, `fin_dabord`.

## Monter les plans (`import {Carte} from '../formats'`)
- `<Carte titre="Le voyage de Magellan (1519)" centre={[-20, 5]} zoom={0.95} zoomFin={1.05} duree={8} pays={['Spain', 'Philippines']} trajet={[[-6.3, 36.8], [-15.5, 28.1], …]} trajetDebut={0.8} trajetDuree={5} points={[{nom: 'Séville', lon: -6, lat: 37.4, t: 0.5}]} />`. En plus : `vehicule="bateau"`, `"avion"` ou n'importe quel émoji (`"🚂"`, `"🐪"`, `"🦆"` : montré en 3D) au bout du trajet, `suivre` (la carte suit le voyage de près), ou `vues={[{t: 0, centre: [2, 47], zoom: 1}, {t: 3, centre: [12.5, 42], zoom: 6}]}` : elle vole d'un lieu à l'autre au moment où la voix le dit.
- Les pays de `pays` se soulèvent de la carte, en couleur ; leurs noms sont en anglais (comme dans world-atlas) ; les coordonnées sont [longitude, latitude], vérifiées.
- Entre deux cartes, de vraies images de l'étape (`recettes/images-reelles.md`) si la clé Pixabay existe.

## Pièges
- Une carte du monde entier qui zoome lentement ; une carte qui bouge sans histoire ; un point posé au mauvais endroit.
