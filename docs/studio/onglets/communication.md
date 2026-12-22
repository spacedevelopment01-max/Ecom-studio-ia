# Publications, Calendrier, Connexions, Fichiers

Travail du 22 décembre 2026, branche `claude/studio-communication`. Essayé au clic dans le Studio d'essai (clients inventés), sur
ordinateur (1440) et sur téléphone (390). Aucun appel à l'IA, aucune publication réelle, rien en ligne.

La règle suivie partout : **le Studio prépare, le client publie d'un geste.** Sans compte relié, rien ne se dit « programmé ».

## Ce que fait chaque chose

| Chose | État | Détail |
|---|---|---|
| Écrire une publication soi-même, sans IA | ajouté | ses photos, ses mots, ses réseaux, un jour ou « tout de suite » ; la saisie reste si la page se recharge |
| Corriger une publication | réparé | fenêtre refaite ; elle prévient avant de fermer sans enregistrer ; la raison « à corriger » est écrite en clair, avec le bouton qui corrige |
| Valider, une ou plusieurs | marchait, réparé | les raisons d'un refus se lisent |
| Publier d'un geste | ajouté | enregistrer l'image, copier le texte, ouvrir le réseau, « C'est publié » |
| Annuler « C'est publié » | ajouté | l'état d'avant revient |
| Copier pour un autre réseau | ajouté | la première publication reste intacte |
| Supprimer puis remettre | ajouté | bande « Annuler » en bas de l'écran |
| Déplacer à la souris | marchait, réparé | la page suit doucement au bord ; « Annuler » |
| Déplacer au doigt | ajouté | par les six points de la carte |
| Mois, semaine, jour, liste | réparé | au téléphone : un petit calendrier, puis les publications du jour |
| Mois vide | ajouté | dit la première chose à faire |
| Mois très rempli | réparé | trois publications par case, puis « et 2 de plus » |
| Planifier plusieurs publications | réparé | **un double clic créait 180 publications au lieu de 90, six par jour.** Les jours déjà remplis restent maintenant comme ils sont, et le forfait n'est jamais dépassé |
| Planifier, entreprise de services | réparé | un angle choisi avec SINA était refusé ; sans angle, l'écran le dit avant le clic et mène au choix |
| Communication automatique | réparé | plus de promesse d'envoi ; « Tout mettre en pause » seulement s'il y a quelque chose à arrêter |
| Statistiques | réparé | ce qui a été publié, réseau par réseau ; aucun chiffre inventé |
| Shopify, WooCommerce, PrestaShop | réparé | les seules connexions proposées, étape par étape |
| Réseaux sociaux dans Connexions | réparé | une phrase, plus de bouton mort ni de « Non configuré » ; le code des branchements est gardé |
| Importer des fichiers | réparé | plusieurs à la fois ; un fichier vide, trop lourd ou refusé est nommé avec sa raison, les autres passent |
| Renommer, ranger, chercher, voir en grand, télécharger | réparé | un nom long se lit en entier |
| Supprimer et retrouver un fichier | réparé | « Annuler », puis la corbeille |
| Guides des quatre écrans | réparé | les vidéos montraient les anciens écrans : un guide écrit, à jour, les remplace. Les fichiers vidéo sont gardés |
| Messages en bas de l'écran | réparé | le même message ne s'empile plus, et se ferme |
| Avec SINA ouverte à côté | réparé | les rubriques passent en liste pour laisser la place au calendrier |

## Avant, après

| | Ordinateur | Téléphone |
|---|---|---|
| Publications | ![](communication/publications-ordinateur.jpg) | ![](communication/publications-telephone.jpg) |
| Calendrier | ![](communication/calendrier-ordinateur.jpg) | ![](communication/calendrier-telephone.jpg) |
| Connexions | ![](communication/connexions-ordinateur.jpg) | ![](communication/connexions-telephone.jpg) |
| Fichiers | ![](communication/fichiers-ordinateur.jpg) | ![](communication/fichiers-telephone.jpg) |

Les gestes nouveaux : [écrire](communication/ecrire.jpg), [publier et corriger au téléphone](communication/publier-telephone.jpg),
[glisser à la souris](communication/souris.jpg), [glisser au doigt et fichier encore utilisé](communication/doigt-et-fichier-utilise.jpg),
[le guide écrit](communication/guide.jpg).

## Relié

- Une publication qui cite un ancien prix ou un produit retiré du catalogue passe « À corriger », avec un bouton pour relire le
  prix ou changer le produit.
- Un fichier qui sert encore (publication, site) prévient avant d'être supprimé, et dit où.
- Une photo ouverte dans Fichiers devient une publication d'un geste.
- **« Elle convient toujours »** : quand l'angle ou les informations changent, les publications déjà validées passent « À confirmer ».
  Un bandeau (calendrier, vue d'ensemble, à valider) ouvre leur liste : une par une, « La changer », ou toutes d'un bouton. Elles
  gardent leur texte, leur image et leur date, repartent avec l'angle d'aujourd'hui, et l'angle de départ reste dans l'historique.
  Rien n'est envoyé. Joué au clic sur ordinateur et téléphone. Au passage : « J'ai relu, le prix est bon » bloquait ensuite l'envoi
  comme si l'angle avait changé ; réparé. Une boutique qui revalidait après un changement d'informations restait bloquée ; réparé.
  Entreprise de services dont les informations ont changé : il faut d'abord revoir l'angle, l'écran le dit et y mène (pas joué au clic).
  ![Elle convient toujours](communication/elle-convient-toujours.jpg)
- « Dans une publication », depuis Images, Vidéos ou Fichiers, ouvre « Écrire ma publication » avec la photo posée ; le lien
  `?post=` ouvre la publication ; un fichier importé se range tout seul (vérifié après la réunion des six parties).
- Règles françaises contrôlées avant de publier : « soldes » seulement pendant les soldes ; 34 % au plus pour les aliments
  jusqu'au 15 avril 2028 ; mention quand une personne est créée ; jamais une image créée montrée comme une preuve.

## SINA : les gestes qui lui manquent

Marquer une publication « publiée », ou revenir en arrière ; la copier pour un autre réseau ; la supprimer et la remettre ; créer
une publication avec les mots et les photos du client, sans IA ; dire où sert un fichier. Tout existe côté serveur
(`src/lib/social-v2/soi-meme.ts`, `src/lib/fichiers-utilises.ts`), il reste à le lui donner.

## Pour le chef d'orchestre

Fichiers partagés ou d'un autre domaine, petites retouches :
- `studio-nav.ts` : trois phrases.
- `ui.tsx` : messages sans doublon, avec une croix pour les fermer.
- `tutorial.tsx` et `src/lib/tutorials/types.ts` : un guide sans vidéo.
- `communication-angle.tsx` : aussi lu par Publicités et Vidéos.
- `asset-viewer.tsx` : aussi lu par Images, Vidéos et Publicités.
- `tab-catalogue.tsx` et `products/catalog.ts` : deux fonctions rendues accessibles.

Vu, pas touché :
- **Une entreprise de services sans angle ne peut pas planifier ni créer avec l'IA**, alors que le client a le droit de ne pas en
  vouloir. Le refus vient de `communicationStrategy` (`src/lib/marketing-strategy/index.ts`) et un essai l'impose
  (`mission160-service-scopes`). C'est une décision de fond. En attendant, elle peut écrire ses publications elle-même.
- La suggestion « 3 créneau(x) passé(s) sans confirmation de publication. Vérifie les envois avant de les déplacer », dans le
  panneau de SINA, ne se comprend pas. Plutôt : « 3 publications attendent que tu les publies. »
- `product-features.ts` accepte des offres jusqu'à 80 %, même pour des aliments.
- `post-editor.tsx` et `/api/posts/[pid]` semblent faire double emploi avec la nouvelle fenêtre.
- `social-create.tsx` tutoie parce qu'un essai l'impose, alors que le reste de l'écran vouvoie.
- « Aucune route vidéo compatible disponible » (création de vidéo) est du jargon.
- La recherche de fichiers tient compte des accents.

## Vérifié, et pas vérifié

- Vérification des types : sans erreur, après la dernière réunion.
- Série complète (les deux moitiés, avant la dernière réunion) : 7 341 essais réussis, 20 échecs dans 14 fichiers.
- Après avoir récupéré les derniers envois réunis, les fichiers en échec ont été rejoués, pas toute la série : 4 échecs restaient.
  Un venait d'ici (la stratégie ne dit plus de relier ses comptes : l'essai suit la règle, il passe). Trois viennent des pages
  légales et de la boutique, dans des fichiers que cette partie n'a pas touchés : `carte-restaurant` (deux essais) et `sina-retractation`.
- Les épreuves scellées passent ; aucune n'a été modifiée.
- Au clic, ordinateur et téléphone : publications, calendrier, fichiers, connexions, « Elle convient toujours ». Fait avant la
  dernière réunion.

Pas vérifié : un vrai téléphone (le doigt et l'enregistrement de l'image sont simulés), l'ouverture réelle des applications des
réseaux, une vraie boutique Shopify, WooCommerce ou PrestaShop.

## À lui dire

- Vos publications se préparent dans le Studio, et vous les publiez vous-même en quelques gestes. Rien ne part tout seul.
- Les quatre vidéos d'aide de ces écrans sont à refilmer. Un guide écrit les remplace en attendant.
