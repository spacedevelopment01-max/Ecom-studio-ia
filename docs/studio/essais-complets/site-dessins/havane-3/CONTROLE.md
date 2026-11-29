# Dessins de l'accueil de Havane, téléphone écran par écran, 29 novembre 2026 au soir

Accord du propriétaire, ici : « Oui, lance les dessins de l'accueil de Havane avec le téléphone écran par écran, plafond
3,50 € ». Garde-fou : 3,50 €, compté depuis zéro. Base `havane` (même projet que `havane-2`).

- **Réglage `STUDIO_ESSAI_PRODUITS_DESSINES` : NON allumé.** Les produits sont en cadres « Ta photo ici ».
- Le client : « Tu peux refaire les dessins de ma page d'accueil ? ». SINA rappelle les défauts de la fois d'avant
  (ouverture répétée, virgule, téléphone, cadres manquants), montre la carte, le client l'accepte. Aucun arrêt au double.
  Tâche faite en 304,8 s. Le client n'a rien validé ensuite.

Fichiers : `dessin-1-ordinateur-haut.png` … `dessin-3-ordinateur-bas.png` (1024 × 1536), `dessin-4-telephone-1.png` …
`dessin-9-telephone-6.png` (1152 × 2048, un écran de téléphone chacun), `plan-juge-relectures.json` (plan, juge et chaque
relecture mot pour mot), `resultat-tache.json`, `checkpoint.json`, `appels.json`, `conversation-1.txt` à `conversation-3.txt`.

## Coût

Total : **1,6797 €** sur 3,50 € (35 appels). Partage : **client 1,1522 €**, **Studio 0,5275 €** (les dessins refaits et
leurs secondes relectures). SINA l'annonce au client en « environ 2,2 % de ton budget IA » (coût probable seul). Détail :
`appels.json`.

## Relecture des dessins

- Ordinateur : les 3 dessins acceptés du premier coup.
- Téléphone : 5 écrans sur 6 refusés au premier tour (1, 3, 4, 5, 6), tous refaits une fois. Après la reprise, l'écran 6
  est propre ; **4 écrans gardent un défaut** :
  - écran 1 : la phrase sous le titre trop petite (environ 12 points au lieu de 16) ;
  - écran 3 : l'ouverture redessinée en haut ; l'atelier (photo et texte) côte à côte ; la faute « couue main » ;
  - écran 4 : « Naturel », « Cognac », « Noir » sur une seule ligne au lieu d'être empilés ;
  - écran 5 : « À Toulouse comme ailleurs » à côté de la photo du café ; « 2019 » à côté de ses phrases.
- Au premier tour, le relecteur avait vu une silhouette de passant dans la vitrine du café (écran 5) : elle n'est plus là
  après la reprise.
- SINA dit tous ces défauts au client, puis conseille de ne pas redessiner une quatrième fois (ce serait repayé) et de
  passer au code avec ces corrections comme retouches. Elle attend sa réponse.

## Contrôle ligne par ligne

| Règle | Verdict |
|---|---|
| Ouverture en grande photo avec le titre dessus | oui ; rue de brique sobre, volets clairs, un vélo, aucune personne |
| Jamais deux dispositions pareilles à la suite | tenu |
| Aucune section dessinée deux fois | sur ordinateur oui ; **non** sur téléphone : l'écran 3 reprend l'ouverture (défaut écrit par le relecteur) |
| Téléphone en une colonne | **en partie** : produits empilés (écran 2) et fin propre (écran 6), mais atelier, teintes, « À Toulouse comme ailleurs » et « 2019 » restent côte à côte |
| Aucune arche | aucune |
| Aucun bouton coupé | aucun |
| Aucune personne | aucune dans les dessins gardés |
| Aucun produit dessiné à la place de la vraie photo | oui : trois cadres « Ta photo ici » |
| Le bon logo, clair sur fond sombre | oui, avec sa ligne « SACS · PORTEFEUILLES · CEINTURES » sur ordinateur et sur téléphone (corrigé depuis `havane-2`) |
| Aucun texte faux ou inventé | oui, sauf la faute « couue main » de l'écran 3 (juste sur ordinateur). Le juge a retiré « choisi pour durer », la phrase sur la maroquinerie « là où elle a commencé » et la scène du train, et remis le tutoiement |
| Prix affichés | « [À compléter : prix exact] » pour les trois |
| Consigne de la stratégie recopiée | non : seule la signature « Havane. Toulouse avec soi. » est reprise, ce qui est permis |
| La page parle à la clientèle de L'appartenance | oui (la rue quittée, le café, l'entrée, « Toulouse avec soi ») |
| Aucun ordre au lecteur | boutons « Voir les pièces », « Choisir ma pièce » |
| Le mot « maquette » jamais montré | oui |
| Coût annoncé au client | coût probable seul, en pourcentage |
| SINA attend la réponse du client | oui |

## Comparaison avec les deux essais d'avant

| | `havane` | `havane-2` | `havane-3` |
|---|---|---|---|
| Coût | 0,8531 € | 1,6470 € | 1,6797 € |
| Produits inventés | oui | non | non |
| Logo complet sur téléphone | — | non | oui |
| Section redessinée | — | oui (ordinateur) | oui (téléphone, écran 3) |
| Téléphone en une colonne | — | en partie | en partie |

Le passage à six écrans de téléphone a réglé le logo et l'ordinateur, mais le modèle d'images remet encore des colonnes
côte à côte sur téléphone, même après une reprise.
