# Étape 5 de SINA · Du projet aux fichiers

Le suivi s’affiche à l’intérieur de la conversation d’un projet en cours de création. Les deux pages d’accueil d’E‑COM restent inchangées. Le panneau s’appuie sur les étapes existantes et sur les mêmes données que la constellation. Les nombres de sources, de contenus et de fichiers sont des repères. Seules les décisions enregistrées font avancer les validations.

## Le parcours côté client

1. SINA s’appuie sur les réponses de départ, la recherche existante, l’identité, le logo, la charte, les angles et le catalogue. Le panneau rappelle où reprendre le travail et les éléments à revoir après une modification.
2. Sur un nouveau site compatible, le client compare les pages des versions A, B et C sur ordinateur ou téléphone. Les trois présentations partagent textes et photos. Les deux variantes modifient la composition et les styles de sections compatibles. Les blocs fonctionnels peuvent rester identiques. Ce choix ne commande aucune nouvelle génération.
3. Retenir une version enregistre un brouillon modifiable. Le client peut ensuite le faire corriger ou le valider. La mise en boutique reste une décision distincte. Un export Shopify ne publie rien. Le client peut poursuivre avec un site privé.
4. Si les étapes correspondantes sont ouvertes, SINA enregistre une biographie, un public, des sujets, des formats et un rythme pour chaque réseau choisi. Ces informations guident la rédaction et la relecture. Le Studio ne crée aucun compte sur les réseaux.
5. Pour les publications du plan, le devis porte sur les groupes réalisables. Quand une photo produit manque, les groupes concernés restent en attente. Un nouvel accord permet de ne produire que les groupes manquants, sur les mêmes réseaux. La validation relit les livraisons des deux commandes.
6. Pour une vidéo, le montage local utilise les médias du projet. Après vérification du fichier, le client approuve le MP4 dans la bibliothèque. Une vidéo organique doit rejoindre son brouillon. Une vidéo publicitaire peut former une campagne sans achat d’images. La publicité reste facultative.
7. Le calendrier propose 7, 15 ou 30 jours selon le forfait. La validation vérifie les dates, les fichiers et chaque réseau demandé pour chaque idée, y compris à la relecture d’un ancien calendrier. Une publicité ou une publication d’une autre période ne remplit pas un créneau organique. Les envois et lancements de campagne restent manuels.
8. Le blog peut être reporté. SINA vérifie le classement des fichiers avant d’annoncer la fin. Les indicateurs affichés ensuite proviennent des données disponibles dans le projet.

## Reproduire les contrôles sans fournisseur payant

Dans un espace de test isolé, avec les dépendances du dépôt, Chromium, FFmpeg et FFprobe disponibles, exécuter les tests ci-dessous. Les scénarios créent des comptes fictifs, utilisent des données préparées et simulent certaines décisions du client. Ils ne mesurent ni la qualité d’une conversation réelle ni le rendu d’une campagne générée de bout en bout.

```sh
npm run typecheck
npx vitest run --maxWorkers=2 --testTimeout=60000 --hookTimeout=120000 \
  tests/sina-parcours-complet.test.ts tests/sina-etapes-10-13.test.ts \
  tests/sina-publications.test.ts tests/havane-plan-publications-relu.test.ts \
  tests/sina-site-en-une-fois.test.ts tests/sina-tenue-fauteuil.test.ts \
  tests/sina-calendrier.test.ts tests/sina-autonomie.test.ts \
  tests/sina-configuration.test.ts tests/notices-courtes.test.ts
npm run build
```

Dans le navigateur, ouvrir le même projet dans deux onglets. Changer la fiche d’un produit après avoir ouvert les trois versions. Le choix périmé doit être refusé. Actualiser le fil, parcourir les pages et choisir B sur téléphone. Rouvrir le projet et vérifier que le choix persiste sans publication. Un autre client ne doit pouvoir ni charger la comparaison ni la valider.

## Vérifier une déclinaison manquante

Préparer sept publications Instagram et six versions Facebook pour les mêmes sujets. Demander les deux réseaux sur sept jours. Le calendrier doit indiquer la date et le réseau manquants et rester à l’étape 11. Vérifier également qu’Instagram seul suffit si le client a choisi uniquement Instagram.

Pour compléter une idée existante, lire `calendar.read` puis transmettre le `sourcePostId` indiqué dans `gaps` à `posts.draft` avec le réseau manquant, un texte adapté et un média vérifié. La seconde tentative pour la même déclinaison doit être refusée. Après accord, recalculer le calendrier avec les mêmes paramètres et vérifier les quatorze entrées. Le brouillon seul ne valide pas le calendrier.

Sur un mois de 30 jours, vérifier que le fil reçoit encore la date et la référence de la dernière publication lorsque les 59 autres textes occupent plusieurs pages. Les références manquantes précèdent le détail des jours. Si `nextGapOffset` est présent, relire `calendar.read` avec cette valeur dans `gapOffset` et les mêmes dates. La recherche par date et la lecture du jour comptent seulement les publications de la période demandée.

Le test de conversation dans `tests/sina-autonomie.test.ts` simule les décisions du modèle. Il relit le tarif passé de 29 € à 28,50 €, vérifie les deux brouillons après réouverture et contrôle que le prestataire ne reçoit aucune donnée de cette boutique. La qualité des réponses du modèle reste à tester séparément.

## Essai conversationnel restant

Dans l’administration, ouvrir « Fournisseurs IA » et vérifier la rubrique « Conversation SINA ». Elle indique les réglages manquants et l’activité du service de traitement sans contacter le fournisseur. Confirmer les tarifs uniquement après les avoir vérifiés. Un accès configuré peut encore être refusé par le fournisseur lors du premier appel.

Conserver un seul plafond de 5 € pour l’ensemble de l’essai interne autorisé, partagé par le serveur et le processus de traitement, avec le même début d’essai. Arrêter avant toute dépense supplémentaire si le montant restant ne suffit pas.

- Pour une boutique fictive, demander à SINA de relire le prix d’un coffret et de préparer deux brouillons Instagram différents, une recette et un conseil. Vérifier la source du tarif, les deux textes, leur présence après réouverture et l’absence de publication.
- Pour un prestataire fictif, demander conseil sur un tarif horaire ou forfaitaire en discussion seule. Vérifier l’absence de changement et de transfert d’informations depuis la boutique.

Le 13 décembre 2026, le Studio interne a arrêté quatre demandes avant tout appel, dont deux avant la création du projet. Aucun fournisseur de conversation n’y était connecté et ses tarifs restaient à confirmer. Les étapes 9 à 13 restent fermées par défaut. Les essais locaux les ouvrent uniquement dans une base de test. L’essai des réponses réelles et la réalisation intégrale d’un projet à partir d’un premier message restent à faire.
