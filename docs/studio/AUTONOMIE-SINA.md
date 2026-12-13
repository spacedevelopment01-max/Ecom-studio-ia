# Étape 4 de SINA · Autonomie et prise d’initiative

## Ce que voit le client

Dans le fil d’un projet, **Confier une mission** demande à SINA de conserver son plan. Elle peut aussi proposer un plan quand une demande ordinaire comporte plusieurs opérations. Une question simple reste une conversation. **En discuter seulement** exclut la délégation et conserve les droits de lecture du fil.

Le plan rappelle l’objectif, les étapes et leur état. Une étape peut produire plusieurs résultats, par exemple deux brouillons. Une tâche indépendante peut avancer si une autre échoue. Une tâche qui dépend d’un fichier attend la livraison et, si nécessaire, la validation de ce fichier dans la bibliothèque.

| Situation | Suite |
| --- | --- |
| Information manquante | Écrire la précision puis choisir **Répondre et reprendre**, ou utiliser l’un des choix de la dernière question. |
| Action sensible ou création payante | Lire la carte, puis accepter ou refuser. Une reprise ne vaut jamais accord. |
| Budget de conversation atteint | Régler le budget du fil puis choisir **Reprendre la mission**. |
| Blocage sans conséquence sur une autre tâche | SINA peut avancer sur cette tâche indépendante. |
| Refus ou échec d’une création déjà lancée | SINA préserve ce qui existe et ne relance pas automatiquement cette création. Une nouvelle consigne est nécessaire pour changer le plan. |
| Nouvelle demande pendant la création | Le travail déjà lancé peut finir. L’ancien plan ne poursuit plus ses écritures. |

Les réponses du modèle utilisent le budget IA. Le plan ne relève aucun plafond et n’ouvre aucune étape du parcours. Les réglages du propriétaire pour les étapes internes 9 à 13 restent en vigueur. Aucune mise en ligne, publication sociale, diffusion publicitaire ni validation de marque ne figure parmi les actions autonomes.

## Exercice dans un projet de test

1. Créer un produit « Coffret du verger » à 20 € sans prix barré ni variantes. Cocher **Confier une mission**.
2. Écrire « Relis le catalogue. Rédige deux brouillons Instagram, un conseil de dégustation qui mentionne le Coffret du verger à son prix actuel, puis une recette. Demande-moi le fruit avant la recette. Ne publie rien. »
3. À la question, recharger le Studio. Vérifier la présence du premier brouillon. Répondre « Mirabelle » puis reprendre. Rouvrir les publications pour contrôler les deux textes, l’absence de doublon et l’absence de diffusion.
4. Mettre le tarif à 23 € dans le catalogue et rouvrir le fil au repos. Si le premier texte mentionne explicitement le nom et un seul prix, choisir **Voir la correction**. Relire le brouillon puis refuser. Le texte doit rester intact.
5. Changer à nouveau le prix et ouvrir une autre proposition. Avant de confirmer, modifier le produit ou le texte dans un autre onglet. La proposition périmée ne doit rien écraser.
6. Essayer aussi une vidéo en utilisant une photo du projet. Vérifier le fichier MP4 dans la bibliothèque et, si un contrôle est requis, valider le fichier avant de poursuivre.

## Initiatives au repos

À la lecture du fil, le serveur recherche une piste utile dans le projet courant. Il privilégie les anciens tarifs, puis les créneaux passés ou manquants, les rubriques signalées par la constellation et enfin les publications comparables. Les comparaisons portent sur le même réseau, le même indicateur et la même source. Les volumes bruts ne prouvent pas qu’un contenu est la cause d’une vente.

La détection, l’aperçu d’une correction de prix, sa confirmation et son refus n’appellent aucun modèle. Une seule correction peut être proposée par carte, sur un brouillon modifiable hors calendrier. Le client voit le texte avant de décider. Les autres suggestions préparent une demande que le client peut modifier avant de l’envoyer. **Ignorer** masque la suggestion pour cet état du projet.

Il n’y a ni veille permanente ni envoi automatique de notification quand le fil est fermé.

## Fonctionnement et limites

Le plan et les réponses sont enregistrés dans le journal de la demande existante. Le serveur recalcule les étapes à partir des retours des outils et des travaux du projet. Le modèle peut proposer les titres, l’ordre et la quantité. Il ne peut pas déclarer une étape vérifiée à la place du serveur. Ces contrôles portent sur l’exécution et la disponibilité des résultats. L’exhaustivité du plan par rapport au brief et la qualité éditoriale dépendent aussi du modèle et restent à évaluer en situation réelle.

Le plan accepte jusqu’à 24 étapes et 60 résultats. Il reprend après 12 tours dans la même demande. Deux réponses consécutives refusées par le contrôle du plan, six tours sans avancement ou 72 tours depuis le départ ou la reprise provoquent une pause. Deux échecs de paramètres bloquent l’étape concernée. Les écritures déjà vérifiées ne sont pas rejouées à l’identique. Après une interruption volontaire, une nouvelle demande est nécessaire.

La route de mission accepte une reprise liée à la dernière demande du fil et à son numéro de tour ou une décision sur une suggestion existante. Elle ne reçoit ni plan exécutable ni texte de correction à appliquer. L’accord passe par la route des confirmations du Studio.

Les scénarios de `tests/sina-autonomie.test.ts` utilisent un fournisseur de conversation simulé, la base du Studio, les outils natifs et des rendus vidéo locaux. Ils ne nécessitent aucune clé payante.
