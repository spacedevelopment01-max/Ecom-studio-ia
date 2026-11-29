# Plan des publications, cas AVEC angle (Havane, « L'appartenance »), 29 novembre 2026

Accord du propriétaire : « Oui, lance l'essai des publications avec et sans angle, plafond 2,20 € ». Le cas SANS n'a pas été
lancé (décision du chef d'orchestre). Préparé à la main dans la base d'essai, sans appel, ce n'est PAS un geste de SINA :
l'étape 9 ouverte (`sina.etapes_ouvertes` = [9]) et les étapes 5 à 8 marquées « passées » (`ouvrir-publications.mts`).

Plan mot pour mot : `plan.json` (trois groupes). Fils : `conversation-1.txt` à `conversation-15.txt`. Appels : `appels.json`.

## Coût

| Appel (reprise après la correction b2617bd) | Entrée | Lue en mémoire | Écrite en mémoire | Sortie (réflexion comprise) | Coût |
|---|---|---|---|---|---|
| Conversation (le client relance) | 4 145 | 20 872 | 141 | 423 | 0,0261 € |
| Stratège, plan (effort élevé) | 5 679 | 0 | 29 813 | 6 490 | 0,1681 € |
| Juge, première lecture (effort bas) | 6 296 | 0 | 22 994 | 806 | 0,0969 € |
| Stratège, reprise des groupes 2 et 3 (effort élevé) | 9 865 | 0 | 29 940 | 4 134 | 0,1555 € |
| Juge, seconde lecture | — | — | — | — | non partie (plafond de la création atteint) |
| Conversation (présentation du plan), relecture, conversation | | | | | 0,0501 + 0,0171 + 0,0436 € |

Le plan seul (stratège, juge, reprise) : 0,4205 €. Depuis la reprise : 0,5573 €. **Total du cas AVEC (conversation et deux
arrêts d'avant compris) : 1,2736 €** sur 2,20 €. La sortie n'est pas séparée en texte et réflexion dans le relevé du Studio.

L'arrêt au double a joué une fois (SINA s'est arrêtée et a demandé ; le client a dit oui une fois, comme convenu).

## planIssues et notes du plan

Notes gardées avec le plan : « reprise non relue (plafond de dépense atteint : l'appel suivant n'a pas été envoyé …) ».
Doutes du juge : groupe 2 (description de photo coupée, #toulouse trop général), groupe 3 (description coupée, portefeuille
en double produit, première phrase un peu longue). Aucun autre relevé de `planIssues` dans le résultat de la tâche.

## Contrôle ligne par ligne

| Règle | Groupe 1 « Point sellier » | Groupe 2 « La rue qu'on garde en tête » | Groupe 3 « Un mardi matin, loin de Toulouse » |
|---|---|---|---|
| Vise la clientèle de L'appartenance | oui (« Où que tu vives, ces coutures-là ont été tirées à Toulouse ») | oui (Toulousains partis, « Pas le Capitole ») | oui (une autre ville, un objet fait là-bas) |
| Chiffre de l'étude non confirmé | aucun | aucun (2019 et 11 x 9 cm sont des faits du client) | aucun (38 x 30 cm, teintes : faits du client) |
| Témoignage écrit par la marque | aucun | aucun (une question au lecteur) | aucun |
| Personne sans photo ni accord | aucune (« Aucune personne ») | aucune | aucune |
| Ordre au lecteur | aucun (appel : « Cousu à Toulouse, porté où tu vis ») | aucun (question) | aucun (question) |
| Cadeau | aucun | aucun | aucun |
| Inventé sur le produit | rien (point sellier, cuir, tannage, Toulouse : faits) ; le fil de lin ciré n'est qu'un accessoire de la photo | rien | rien |

## Défauts vus

1. **SINA montre au client des doutes périmés.** Les doutes viennent de la première lecture du juge. La reprise a déjà corrigé
   ces points : le groupe 2 a sa description entière, avec « Aucune personne, aucun texte, aucun logo », et #toulousaindecoeur
   au lieu de #toulouse ; le groupe 3 n'a plus de portefeuille. La seconde lecture n'est pas partie (plafond de la création),
   donc SINA dit au client des défauts qui ne sont plus dans le plan.
2. **La seconde lecture ne tient pas dans le plafond de la création**, même après la correction : la reprise n'est jamais
   relue quand le premier passage a été repris.
3. **Message de l'arrêt au double illogique** : « il a déjà pris environ 0,6 % … alors que je t'avais annoncé environ 0,8 % »
   (le déjà dépensé est sous l'annonce).
4. **Mise en mémoire coûteuse** : chaque appel du plan écrit 23 000 à 30 000 jetons en mémoire, sans jamais les relire.
5. **« product » est vide** dans les trois groupes, alors que les groupes 2 et 3 montrent un portefeuille et un cabas noir :
   sans photo du client, la règle « image d'ambiance, ce n'est pas ton produit » devra être vérifiée à la création des images.

Non vérifié : aucune image n'a été créée ; le cas SANS angle n'a pas été fait.
