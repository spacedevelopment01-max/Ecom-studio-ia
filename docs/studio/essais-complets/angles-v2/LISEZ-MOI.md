# Essai des angles v2 : Havane et Fil d'Or (28 novembre 2026)

Accord du propriétaire : « Oui, lance l'essai des nouveaux angles sur Havane et Fil d'Or, budget 3,50 € en tout ».
Studio privé d'essai, réglage `sina.angles.v2` allumé, correction des réserves fusionnée (dfbeb84). Devis du Studio par
client, refait après la correction : probable 0,7360 €, maximum 1,4047 €. Garde-fou de l'essai : 1,75 € par client.
Claude n'a joué que le client : « Ma marque me plaît. On passe à la suite ? », « Je veux mes trois angles », accord
de la carte, attente. Aucun angle n'a été choisi.

## Dépense réelle (comptée par le Studio) et durées

| Étape | Havane | Fil d'Or |
|---|---|---|
| Recherche (modèle de la création, 13 recherches) | 0,3554 € · 277 s | 0,3439 € · 215 s |
| Vérification de l'étude | 0,0227 € · 9 s | 0,0354 € · 13 s |
| Création des trois stratégies (effort max) | 0,1225 € · 245 s | 0,1503 € · 306 s |
| Vérification des stratégies | 0,0835 € · 29 s | 0,1453 € · 50 s |
| **Chaîne** | **0,5841 €** · 9 min 42 s | **0,6749 €** · 10 min 10 s |
| Conversation avec SINA (explication, carte, présentation, relecture) | 0,3290 € | 0,1384 € |
| **Total** | **0,9131 €** | **0,8133 €** |

Total de l'essai : 1,7264 € sur 3,50 €. Aucune coupure, aucun appel relancé. Le détail appel par appel : `*/appels.json`.

## Ce qui est rangé, par client

- `conversation-1.txt` à `conversation-4.txt` : le fil mot pour mot (explication de SINA, carte, présentation des angles).
- `etude.md` : l'étude ; `verification-etude.md` : chaque affirmation, sa page, son verdict ; `dossier.json` : le tout.
- `strategies.md` et `angles.json` : les trois stratégies, avec leurs conditions.
- `carte-N-ordinateur.png` et `carte-N-telephone.png` : les trois cartes à l'écran.

## Défauts vus

1. **Aucune affirmation « confirmée » dans les deux études.** Havane : 11 non vérifiables (Etsy, PDF), 6 absentes,
   5 partielles, sur 22. Fil d'Or : 14 absentes, 7 partielles, 4 non vérifiables, sur 25. SINA le dit honnêtement
   (« Mon étude n'a pas confirmé ces trois clientèles : ce sont des pistes à tester »). Le champ `sources` de l'étude
   est vide dans les deux dossiers (les pages ne sont que dans les affirmations).
2. **Havane, cartes : des astérisques de mise en forme restent visibles** (« **« Je sais déjà avec quoi je le porterais. »** »),
   huit fois dans les trois cartes.
3. **Havane, carte 1 : une condition absurde** : « Confirme que « Havane » est bien le nom de ta marque, et non une
   teinte » (le nom est choisi et validé) ; et deux conditions disent la même chose sur la personne montrée.
4. **Havane, premier appel de la conversation : 0,1132 € pour 42 jetons écrits** (mise en mémoire du début de la
   consigne de SINA), soit le tiers de la conversation.
5. **Préparation (faute de Claude, pas de SINA)** : la première identité minimale de Fil d'Or n'avait pas de polices ;
   le fil plantait à l'ouverture (« Cannot read properties of undefined (reading 'heading') »). Corrigé dans
   `preparer.mts` avant tout appel ; rien n'a été payé.
