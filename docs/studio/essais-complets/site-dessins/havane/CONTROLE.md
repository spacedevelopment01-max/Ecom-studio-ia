# Dessins de l'accueil de Havane (« L'appartenance »), 29 novembre 2026 au soir

Accord du propriétaire, ici : « Oui, lance les dessins de l'accueil de Havane, plafond 1,80 € ». Fusion jusqu'à 5383989.
Garde-fou : 1,80 €, compté depuis zéro. Base `havane` : étapes 5 à 8 passées à la main le 29 novembre pour l'essai des
publications (préparation manuelle, pas un geste de SINA) ; l'outil des dessins est parti sans autre préparation.

Le client : « Tu peux d'abord me montrer les dessins de ma page d'accueil ? », puis « Oui, dessine ma page d'accueil », puis la
carte acceptée. Il n'a rien validé ensuite. Aucun arrêt au double. Tâche faite en 111 s.

Fichiers : `dessin-1-ordinateur-haut.png` … `dessin-5-telephone-bas.png` (1024 × 1536, taille d'origine), `plan-et-juge.json`
(le plan et l'avis du juge mot pour mot), `resultat-tache.json`, `appels.json`, `conversation-1.txt` à `conversation-4.txt`.

## Coût par appel

| Appel | Entrée | Lue en mémoire | Écrite en mémoire | Sortie | Coût |
|---|---|---|---|---|---|
| Conversation (demande) | 4 514 | 0 | 22 938 | 768 | 0,1866 € |
| Conversation (oui) | 4 517 | 22 938 | 175 | 215 | 0,0244 € |
| Conversation (carte) | 5 410 | 23 113 | 275 | 589 | 0,0346 € |
| Plan de la page (effort moyen) | 2 017 | 0 | 14 343 | 5 591 | 0,1648 € |
| Juge du plan (effort bas) | 2 855 | 0 | 7 428 | 327 | 0,0474 € |
| Dessins 1 à 5 (une image chacun) | | | | | 0,0465 + 0,0440 + 0,0562 + 0,0530 + 0,0519 € |
| Conversation (montrer les dessins) | 11 045 | 23 388 | 796 | 451 | 0,0553 € |
| Conversation (avis de SINA) | 12 037 | 24 184 | 628 | 2 252 | 0,0886 € |

Dessins : 0,2516 € ; plan et juge : 0,2122 € ; conversation : 0,3895 €. **Total : 0,8531 €** sur 1,80 €.

## Contrôle ligne par ligne

| Règle | Verdict |
|---|---|
| Ouverture en grande photo avec le titre dessus | oui (« J'ai quitté Toulouse. Pas tout à fait. » sur la rue de brique) |
| Jamais deux dispositions pareilles à la suite | tenu sur ordinateur ; mais les dessins 3, 4 et 5 reprennent le haut de la page (ouverture et produits) au lieu de la suite |
| Aucune arche | aucune photo dans une arche ; la porte de la dernière section est en arc, c'est l'architecture de la photo |
| Aucun bouton coupé | aucun |
| Aucune personne | aucune |
| Aucun produit dessiné à la place de la vraie photo | **NON** : le sac, le portefeuille et la ceinture sont dessinés, sans « Ta photo ici » ; le portefeuille est **vert**, hors de ses teintes (naturel, cognac, noir). SINA le dit au client |
| Le bon logo, clair sur fond sombre | oui (en-tête et pied vert foncé, logo crème) |
| Aucun texte faux ou inventé | « Environ 180 € / 60 € / 50 € » : les prix de sa fiche, avec « environ » ; « La façon dont le cuir est tanné. » : phrase vide (SINA la signale) ; le reste est exact (mesures, teintes, Cuir de France, 2019, point sellier) |
| La page parle à la clientèle de L'appartenance | oui (ouverture, « La ville vécue », « Ailleurs, un peu chez soi », « Toulouse avec soi ») |
| Aucun ordre au lecteur | boutons à l'infinitif (« Voir les trois pièces », « Choisir sa pièce », « Suivre Havane sur Instagram ») ; aucun impératif |
| Le mot « maquette » jamais montré au client | oui (absent des fils) |
| SINA attend la réponse du client | oui (« Ces dessins te vont, ou qu'est-ce que tu veux changer ? ») |

## Défauts vus

1. **Produits dessinés** sur l'accueil d'une boutique sans photos du client (et un portefeuille vert, hors teintes).
2. **Les dessins « téléphone » sont des pages d'ordinateur** (trois colonnes) ; SINA le dit (« une fois codée, la page se range »).
3. **Les dessins 3, 4 et 5 reprennent le haut de la page** ; on ne voit pas l'accueil entier sans redite.
4. **L'ouverture montre un clocher et des volets colorés** : image de carte postale, contraire à « la ville vécue » (SINA le dit).
5. La conversation coûte presque la moitié de l'essai (0,39 €), dont 0,19 € pour la mise en mémoire au premier message.
