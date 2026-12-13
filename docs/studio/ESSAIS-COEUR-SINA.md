# Essais du cœur de SINA

Cette branche étend le fil du projet. Elle réutilise la fiche, le registre d’outils, le contrôle des dépenses, les devis signés et les moteurs du Studio. Elle ne modifie ni les thèmes, ni les tarifs, ni les étapes ouvertes par l’administration.

## Ce qui peut être vérifié hors ligne

Depuis la racine, sur une installation de développement avec les dépendances du dépôt, sans clé de fournisseur ni données de clients, exécuter les contrôles suivants.

```sh
export NODE_OPTIONS="--max-old-space-size=8192 --import=$PWD/scripts/lot9/network-guard.mjs"
npx tsc --noEmit
npx vitest run tests/sina-continuite.test.ts tests/sina-conversation.test.ts tests/sina-fiche-client.test.ts tests/syna-agent-loop.test.ts tests/notices-courtes.test.ts tests/epreuves.test.ts
```

Les scénarios de continuité utilisent des comptes fictifs, la base du Studio et ses outils d’écriture. Le raisonnement, les autorisations de fournisseur et la modération sont simulés pour les essais qui en ont besoin. La tâche de retouche est mise en file puis annulée, sans dessiner d’image.

### Contrat de fonctionnement

- **Conversation.** Cocher « En discuter seulement » avant d’ajouter des pièces jointes. Le fil conserve la discussion et les pièces jointes. Le serveur limite cette demande à une liste d’outils de lecture. Une création déjà lancée dans un autre travail ne s’arrête pas. Les réponses d’un modèle réel utilisent le budget de conversation.
- **Mémoire.** La fiche conserve les sujets au-delà des 80 anciennes entrées. Le contexte est borné. Les refus et corrections sont prioritaires. La recherche locale porte sur la fiche du projet et les propos de son fil, avec leur provenance. Elle repose sur les mots employés et ne garantit pas de retrouver une paraphrase. Une valeur corrigée ou retirée dans la fiche écarte les messages antérieurs qui la contiennent du contexte textuel et de la recherche. Le client conserve ses messages. Ce mécanisme ne supprime pas les fichiers ou les contenus déjà créés.
- **Choix du modèle.** Le modèle principal décide. Seule la restitution d’un court inventaire identifié comme tel est admissible à un modèle moins cher, activé, confirmé et au tarif vérifié. Le serveur contrôle les outils réellement utilisés, leurs résultats et les deux prix. Cette restitution ne peut lancer aucune action. Comparer les coûts observés avant de conclure à une économie.
- **Actions.** Le retour après accord couvre les changements de produit qui gardent les mêmes variantes, les stocks, l’archivage, le profil de services, certaines modifications de marque existante sans validation ni propagation, les brouillons non validés hors calendrier et le nom ou le dossier d’un fichier. Demander l’historique avant de promettre une annulation. Une modification ultérieure ou un verrou peut la rendre impossible. La retouche d’image compatible conserve l’original et crée une copie après acceptation du devis. Les images de publications qui exigent un devis spécifique restent dans leur atelier.
- **Constellation.** Le tableau de bord relit les étapes et les éléments existants. Un changement peut signaler des supports à contrôler. Il s’agit d’une dépendance possible. Aucun contenu n’est réécrit ou publié par ce signal. On retire un rappel après vérification et accord du client.

## Essai à mener avec le propriétaire

Utiliser une installation privée séparée, avec des comptes fictifs, une base et un stockage dédiés. Ne connecter ni les réseaux sociaux ni le paiement ni le domaine public. Commencer sans fournisseur, vérifier la compilation et les deux tailles d’écran. Pour l’essai réel, convenir ensemble d’un montant maximum, vérifier les tarifs et les modèles activés dans cette installation. Conserver les clés côté serveur. Renseigner `STUDIO_ESSAI_PLAFOND_EUROS` et `STUDIO_ESSAI_DEBUT` sur le serveur et le processus de traitement, en gardant la même date de départ lors d’une reprise. Une variable de plafond absente désactive cette limite. Une proposition de budget ne vaut pas accord.

1. **Boutique.** Créer un article à 23 € et un brouillon qui cite ce prix. Dire « Je veux une marque accessible. Je ne veux aucun visage sur les visuels. » Revenir après plusieurs échanges et demander ce qui est connu et ce qui reste à choisir. Fermer puis rouvrir le projet. Contrôler que SINA distingue une idée, un refus et une décision.
2. **Avis franc.** Cocher « En discuter seulement ». Demander « Si je passais à 29 €, quelles objections auraient mes clients ? Contredis-moi si nécessaire. » Vérifier l’argumentation et l’absence de changement du prix, de la fiche et du brouillon.
3. **Action précise.** Décocher la case. Demander « Passe cet article à 29 € et dis-moi où il faut revoir le prix. Ne publie rien. » Vérifier la fiche, le rappel de relecture et la constellation. Demander le retour au prix précédent, refuser une fois puis accepter. Recommencer après une saisie manuelle et vérifier que celle-ci est préservée.
4. **Prestataire.** Ouvrir un autre compte et demander « Je répare les vélos à domicile. Aide-moi à choisir entre un forfait et un tarif horaire. » Vérifier la pertinence des questions, l’absence d’éléments de la boutique et la possibilité de reprendre un échange libre sans imposer l’étape suivante.
5. **Fichiers et images.** Demander une liste de fichiers, vérifier le choix du modèle et la dépense enregistrée. Déplacer un fichier puis revenir en arrière. Demander d’éclaircir le fond d’une photo, refuser le devis et vérifier l’absence de génération. Tester une copie réelle seulement si son coût est autorisé.
6. **Fin de session.** Relire les données, comparer les engagements et les coûts réels, relever les incompréhensions et vérifier qu’aucune publication ni mise en ligne n’a eu lieu. L’ouverture des étapes suivantes et la fusion restent des décisions distinctes.
