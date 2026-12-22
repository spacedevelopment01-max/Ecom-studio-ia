# La boutique, le site et le blog

Branche `claude/studio-boutique`. Essayé avec des clients inventés, sans aucun appel payant et sans aucune mise en ligne réelle :
deux sites montés par SINA (`cafe`, `velo`) et six sites faits avec un thème du Studio (`boutique`, `salon`, `restaurant`,
`agence`, `electricien`, `architecte`).

## Ce que le client peut faire

| Onglet | Chose | État |
|---|---|---|
| Boutique, site de SINA | Cliquer sur un titre, un texte, une photo, un bouton, une section entière, puis le demander à SINA | Marchait ; la demande arrive maintenant toujours avec l'élément désigné |
| | Changer soi-même un texte, une photo, une couleur, un lien ; masquer un élément | Ajouté |
| | Monter, descendre, cacher, copier, retirer, ajouter une section ; changer sa disposition | Ajouté |
| | Ajouter, renommer, retirer une page ; ranger le menu | Ajouté |
| | Annuler, rétablir, retrouver une version | Ajouté |
| | Aperçu ordinateur, tablette, téléphone, en grand | Marchait ; tablette ajoutée |
| | Mettre en ligne (services) ou en boutique (produits) | Ajouté : la fenêtre dit ce qui manque, avec « Y aller » |
| Boutique, thème du Studio | Premier geste d'un site jamais composé | Réparé : un seul bouton, « Voir les thèmes et choisir » |
| | Galerie des thèmes, choix, composition | Réparé : textes simples, double clic sans effet double |
| | Structure, réglages d'une section, texte sans aucune balise, masquer, ajouter | Réparé |
| | Versions, restaurer | Réparé : restaurer demande d'abord, et se défait |
| | Outils, pages, langue, thème importé | Marchait ; le menu des outils ne recouvre plus rien. Import et langue : essais automatiques seulement |
| Site vu par un visiteur | Fiche, variantes, panier, recherche, contact, cookies | Marchait ; « Toute la boutique », vide après un changement du catalogue, est réparée |
| | Mentions légales, conditions, confidentialité, rétractation, résiliation | Ajouté ou réparé : écrits avec la fiche de l'entreprise |
| Mise en ligne | Publier, remettre à jour, revenir en arrière, retirer | Marchait ; réparé : ce qui manque bloque et se nomme |
| | Demandes reçues | Marchait ; mieux lues, un téléphone suffit |
| Exports | Shopify, WooCommerce, PrestaShop, Wix, Squarespace, tableaux du catalogue | Réparé : tous étaient refusés à tort |
| Blog | Écrire soi-même, image, aperçu, publier, retirer | Ajouté (sans SINA, donc sans dépense) |
| | Montrer un article sur l'aperçu d'une boutique | Ajouté |

## Ce qui a été réparé, et comment on le voit

- **Le client modifie son site lui-même.** Il clique, un panneau s'ouvre, il change, l'aperçu suit.
  `boutique/1-avant-cafe.jpg`, `boutique/2-apres-cafe.jpg`, `boutique/3-sections-telephone.jpg`.
- **Une seule fiche « Votre entreprise ».** Téléphone, adresse, courriel, mentions : écrits une fois, posés sur tout le site.
- **Rien de provisoire ne part en ligne.** « [À compléter] », « Horaires à renseigner » : la page est nommée, avec un bouton pour
  y aller. `boutique/4-publier.jpg`, `boutique/5-en-ligne.jpg`.
- **Prix barré** : montré seulement s'il est prouvé par un prix déjà pratiqué.
- **Réalisations créées** : mention « Image d'illustration ». **Alcool** : âge demandé et message sanitaire.
- **Le prix d'abord**, jamais coupé, les taxes sur leur ligne. `boutique/6-fiche-panier.jpg`.
- **Un thème choisi se compose** en quelques secondes, sans IA. `boutique/9-theme-compose.jpg`.
- **Blog** : `boutique/7-blog.jpg`, `boutique/8-blog-telephone.jpg`.

## Relié

Se voit tout de suite, sans refaire le site : nom, prix, photo, stock et retrait d'un produit ; téléphone, courriel, adresse et
zone ; nom et prix d'une prestation ; carte, biens et réalisations ; article prêt.

Ne suit pas tout seul : un site **déjà en ligne** garde sa version jusqu'à « Publier la version actuelle » (le Studio le dit) ; une
boutique déjà installée ailleurs reçoit les produits par la synchronisation ou un nouvel export ; les horaires absents d'un ancien
site s'ajoutent dans l'onglet Activité.

La reprise du logo et le « corriger partout » appartiennent au domaine de la marque (`claude/studio-marque`).

## SINA

Elle sait créer et modifier le site, ses pages, ses versions, l'exporter, écrire et valider un article. Il lui manque :

- **écrire elle-même les coordonnées qui manquent avant la mise en ligne** : elle devrait lire la liste des manques de la fenêtre
  de mise en ligne et les demander un par un ;
- **mettre en ligne, revenir en arrière, retirer le site** : elle ouvre la fenêtre, le client appuie ;
- **lire les demandes reçues** et proposer une réponse, depuis la conversation ;
- **montrer un article sur le site ou l'en retirer**.

## À lui dire

1. **Les réalisations créées.** Elles restent, comme décidé le 14 novembre, avec la mention « Image d'illustration ». Le risque
   demeure pour ses clients : montrer un chantier qui n'a pas existé peut être jugé trompeur, même avec une mention. Conseil :
   dans « Réalisations », seulement les photos du client ; les images créées sous « Des idées pour chez vous » ; jamais un avant
   et après créé.
2. **Les textes juridiques** sont remplis avec la fiche du client. Ils doivent être relus par un juriste avant l'ouverture.
3. **L'encadré officiel** sur les garanties et l'avis européen n'ont pas pu être comparés au texte officiel depuis cette machine.
4. **Un artisan qui fait signer un devis en ligne** peut lui aussi devoir le bouton de rétractation. Le Studio ne le pose que pour
   les ventes de produits ; à trancher avec le juriste.
5. **L'adresse publique des sites** n'est pas encore ouverte : la fenêtre de mise en ligne le dit.
6. **Changement visible** : une mention légale manquante bloque maintenant la mise en ligne.

## Pas encore vérifié, ou à reprendre

- L'import d'un thème et le changement de langue n'ont pas été cliqués à l'écran, seulement contrôlés par les essais.
- Changer une couleur, le menu, le logo et la carte d'une prestation : écrans ouverts et code essayé, pas suivis un par un à l'œil.
- Aucun thème n'a été installé dans une vraie boutique Shopify, WooCommerce ou PrestaShop ; le contrôle officiel de Shopify est vert
  (204 cas et le fichier remis au client).
- La fenêtre « Choisir une photo » mêle photos, logos et planches de marque : les photos devraient venir en premier (fenêtre
  partagée avec d'autres onglets, donc pas changée ici).
- L'aperçu repropose les cookies à chaque page : il ne garde rien, par sécurité. Le choix devrait tenir sur le site publié ; ce
  point n'a pas été suivi d'une page à l'autre.

## Pour réunir les branches

- Fichiers partagés retouchés : `ui.tsx` (une erreur porte son code), `wait-time.tsx` par `time-estimate.ts` (jamais « presque
  terminé » quand rien n'avance), `scripts/essai-client/studio.mts` (adresse d'essai des sites, travailleur sans sortie Internet).
- Aussi touchés par `claude/studio-marque` : `prix-prouve.ts`, `sync.ts`, `catalog.ts`, `install.ts`, `to-shopify.ts`,
  `product-features.ts`, `spec.ts`, `publish.ts`, `tenue-data.ts`, `ai/tasks.ts`.
- Essais plus anciens adaptés, et pourquoi : une mention légale manquante bloque la mise en ligne (la fiche d'essai est donc
  remplie) ; un prix barré sans preuve n'est plus montré ; la phrase légale de l'alcool est admise ; la fenêtre d'export a changé
  de fichier. Aucune épreuve scellée n'a été modifiée.

## Après la réunion des branches : l'agenda et le site

- **Les boutons « Prendre rendez-vous » mènent à l'agenda du Studio** dès qu'il est ouvert : ceux de l'en-tête et des pages, et celui
  du pied de page. Le menu garde la page « Rendez-vous » du site ; un lien choisi par le client n'est jamais remplacé.
- **Réparé** : le lien de rendez-vous se voyait dans l'aperçu mais manquait sur le site mis en ligne. Une prestation sans
  description empêchait aussi d'ouvrir l'agenda.
- Vérifié en cliquant sur un site d'essai publié en local, ordinateur et téléphone, jusqu'à la liste des prestations (la
  réservation elle-même n'a pas été menée au bout ici). `boutique/10-rendez-vous.jpg`.
- À savoir : un site déjà en ligne ne change qu'à la prochaine mise en ligne, après l'ouverture ou la fermeture de l'agenda.
