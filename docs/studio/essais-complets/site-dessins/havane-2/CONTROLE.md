# Nouveaux dessins de l'accueil de Havane (« L'appartenance »), 29 novembre 2026 au soir

Accord du propriétaire, ici : « Oui, lance les nouveaux dessins de l'accueil de Havane, plafond 3 € ». Fusion jusqu'à f64c82f
(produits jamais inventés, téléphone en une colonne, aucune section redessinée, prix exacts, relecture de chaque dessin).
Garde-fou : 3 €, compté depuis zéro. Base `havane` (étapes 5 à 8 passées à la main le 29 novembre, préparation manuelle).

- **Réglage `STUDIO_ESSAI_PRODUITS_DESSINES` : NON allumé** pour cette création. Les produits sont donc en cadres « Ta photo
  ici », comme prévu sans ce réglage. Rien n'est relancé.
- Le client : « Tu peux refaire les dessins de ma page d'accueil ? ». SINA demande quoi changer et propose ses remarques ; le
  client reprend sa proposition : « le portefeuille dans une de mes teintes, une rue moins carte postale, sans la phrase sur le
  tannage », puis la carte acceptée. **La demande « rue moins carte postale » vient du client joué, pas du propriétaire**, qui
  avait gardé l'ouverture telle quelle. Aucun arrêt au double. Tâche faite en 308 s. Le client n'a rien validé ensuite.

Fichiers : `dessin-1-ordinateur-haut.png` … `dessin-3-ordinateur-bas.png` (1024 × 1536), `dessin-4-telephone-haut.png` et
`dessin-5-telephone-bas.png` (1152 × 2048), `plan-juge-relectures.json` (plan, juge et chaque relecture mot pour mot),
`resultat-tache.json`, `appels.json`, `conversation-1.txt` à `conversation-4.txt`.

## Coût

Total : **1,6470 €** sur 3 €. Partage : **client 1,2406 €** (18 appels), **Studio 0,4064 €** (9 appels : les dessins refaits et
leurs secondes relectures). Plan de la page 0,2268 € ; juge 0,0604 € ; 9 dessins (5 + 4 reprises) 0,4580 € ; 9 relectures
0,2598 € ; conversation 0,6420 € (dont 0,2156 € de mise en mémoire au premier message). Détail : `appels.json`.

## Relecture des dessins

4 dessins sur 5 refusés au premier tour et refaits (1, 2, 4, 5) ; après la reprise, 3 gardent des défauts :
- 2 (ordinateur, milieu) : l'ouverture redessinée en haut ;
- 4 (téléphone, haut) : logo sans « SACS · PORTEFEUILLES · CEINTURES » ; virgule perdue du sous-titre ;
- 5 (téléphone, bas) : « 2019 » en trois colonnes ; Instagram et son bouton sur une ligne ; logo du pied sans sa ligne ;
  cadres « Ta photo ici » manquants près du café et dans l'appel final.
SINA les dit au client.

## Contrôle ligne par ligne

| Règle | Verdict |
|---|---|
| Ouverture en grande photo avec le titre dessus | oui ; rue de brique, volets clairs, un vélo, ni clocher ni couleurs criardes |
| Jamais deux dispositions pareilles à la suite | tenu |
| Aucune section dessinée deux fois | **non** : le dessin 2 reprend l'ouverture (défaut écrit par le relecteur) |
| Dessins du téléphone en une colonne | **en partie** : produits empilés, mais chaque carte tient sur une ligne (nom, taille, prix, bouton) ; « 2019 » en trois colonnes ; Instagram sur une ligne |
| Aucune arche | aucune |
| Aucun bouton coupé | aucun |
| Aucune personne | aucune |
| Aucun produit dessiné à la place de la vraie photo | oui : trois cadres « Ta photo ici » |
| Le bon logo, clair sur fond sombre | sur ordinateur oui ; sur téléphone le logo perd sa ligne « SACS · PORTEFEUILLES · CEINTURES » |
| Aucun texte faux ou inventé | oui ; « deux aiguilles, un seul fil » retiré par le juge ; plus de phrase sur le tannage |
| Prix affichés | « [À compléter : prix exact] » pour les trois (sa fiche ne donne que « environ ») |
| Consigne de la stratégie recopiée | non : le juge a réécrit trois reprises (positionnement, « pourquoi ») ; seule la signature « Havane. Toulouse avec soi. » est reprise, ce qui est permis |
| La page parle à la clientèle de L'appartenance | oui (ouverture, « Loin de la Garonne », le train, « Toulouse avec soi ») |
| Aucun ordre au lecteur | boutons à l'infinitif (« Voir les trois pièces », « Choisir sa pièce ») |
| Le mot « maquette » jamais montré | oui |
| SINA attend la réponse du client | oui |
