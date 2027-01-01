# Le thème Clap pour Shopify

Ce thème met en ligne le site de vente de Clap dans ta boutique Shopify : la même page d'accueil, avec les mêmes
textes, les mêmes animations et les mêmes vidéos. Les boutons d'achat mènent au vrai paiement de Shopify.

Tu n'as besoin que d'une chose : **`clap-theme.zip`**, le thème à importer (environ 40 Mo, avec les affiches, les
aperçus des vidéos et les voix), rangé dans le dossier `theme-shopify-dist`.

Les grandes vidéos (les 37 vidéos complètes, le film de 30 secondes, la démo de 2 minutes et « Installer Clap ») sont trop lourdes pour un thème : elles
sont rangées en ligne, au même endroit que les mises à jour de Clap, et **le thème les trouve tout seul**. Tu n'as
rien à téléverser dans Shopify et aucune vidéo à choisir, ni maintenant ni quand tu charges un nouveau thème.

Compte une demi-heure pour tout faire la première fois. Ensuite, pour passer à un nouveau thème, il suffit de le
charger (partie 1) et de le publier (partie 7).

---

## 1. Importer le thème

1. Dans Shopify, ouvre **Boutique en ligne › Thèmes**.
2. Plus bas, dans « Bibliothèque de thèmes », clique sur **Ajouter un thème › Charger un fichier zip**.
3. Choisis `clap-theme.zip`, puis attends la fin du chargement. Le thème « Clap » apparaît dans la bibliothèque.

Ne le publie pas tout de suite : finis d'abord les étapes suivantes.

## 2. Les vidéos complètes : rien à faire

Elles sont déjà en ligne et le thème les trouve tout seul (adresse dans **Personnaliser › Paramètres du thème ›
Vidéos complètes** ; n'y touche pas). Les vidéos que tu avais téléversées dans **Contenu › Fichiers** avec un ancien
thème ne servent plus : tu peux les laisser ou les supprimer.

## 3. Créer les deux produits

1. Ouvre **Produits › Ajouter un produit**.
2. Crée **Clap Créateur** à **47 €**, puis **Clap Pilote** à **87 €**. Garde exactement ces deux noms : Shopify
   leur donne alors les adresses `clap-creator` et `clap-pilote`, et le thème les trouve tout seul.
3. Pour chacun, dans « Expédition », décoche **« Il s'agit d'un produit physique »** : Clap se télécharge, rien
   n'est envoyé par la poste.
4. Pour chacun, dans « Stock », décoche **« Suivre la quantité »**. Sinon Shopify compte 0 en stock, le produit est
   épuisé et ne peut pas aller au panier (c'est la cause la plus fréquente d'un bouton qui ne met rien au panier).
5. Mets-les en statut **Actif**, et vérifie qu'ils sont disponibles sur le canal **Boutique en ligne**.
6. Vérifie l'adresse de chacun : en bas de la fiche, dans **Référencement sur les moteurs de recherche ›
   Modifier**, l'adresse doit se terminer par `clap-creator` (ou `clap-pilote`). Corrige-la si besoin.

Dès que les deux produits existent, les boutons « Choisir Créateur » et « Choisir Pilote » de la page d'accueil
mettent le bon produit dans le panier et ouvrent la page du panier, avec le bouton **Passer au paiement**. Le prix
affiché sur la page d'accueil vient alors de la fiche du produit.

Important : le thème mène au paiement ; il n'envoie pas lui-même le lien de téléchargement. Clap n'a pas de clé à
recopier : le client active Clap avec son adresse e-mail et son numéro de commande. Le lien de téléchargement part
dans l'e-mail de confirmation de commande de Shopify, par le service des licences de Clap (marche à suivre :
`fabrique-videos/kit/vendeur/LISEZMOI.md`, parties 1 et 2). Ce service n'est pas encore en ligne : tant qu'il ne l'est
pas, envoie le lien toi-même après chaque commande.

## 4. Brancher les vidéos et les offres

1. Dans **Boutique en ligne › Thèmes**, sur le thème Clap, clique sur **Personnaliser**.
2. La page d'accueil s'ouvre. La colonne de gauche liste les parties de la page.
3. **Les offres** : rien à faire si tes produits ont les adresses `clap-creator` et `clap-pilote` (partie 3).
   Si tu leur as donné d'autres adresses, ouvre « Les offres », clique sur l'offre et choisis son produit dans
   **Produit** (ou écris son adresse dans **Adresse du produit**). Tant qu'aucun produit n'est trouvé, un petit
   cadre te le rappelle dans l'aperçu (tes clients ne le voient pas), le prix écrit dans l'offre reste affiché et
   le bouton reste sur la page.
4. **Les vidéos** (styles, démo, ouverture, « Installer Clap ») : rien à faire, le thème prend tout seul chaque vidéo
   complète. Le réglage **Vidéo complète** de chaque partie ne sert que si tu veux en mettre une autre.
5. Clique sur **Enregistrer** en haut à droite.

## 5. Créer les pages « Conditions de vente » et « Mentions légales »

Les liens « Conditions de vente » et « Mentions légales » du site marchent même avant cette étape : le thème
affiche leur texte tout seul. Crée quand même les deux pages : Google les trouve mieux, et tu peux changer leur
texte sans toucher au code.

1. Ouvre **Boutique en ligne › Pages › Ajouter une page**.
2. Titre : **Conditions de vente**. Laisse le contenu vide : le texte est déjà dans le thème. (Si tu écris un
   texte dans la page, c'est lui qui s'affiche à la place.)
3. À droite, dans **Modèle de thème**, choisis **conditions**.
4. En bas, dans **Référencement sur les moteurs de recherche › Modifier**, vérifie que l'adresse se termine par
   **`conditions-de-vente`** (corrige-la si besoin).
5. Enregistre.
6. Recommence avec le titre **Mentions légales**, le modèle **mentions** et l'adresse **`mentions-legales`**.

Les liens du pied de page et des questions mènent à ces deux adresses. Si tu choisis d'autres adresses, indique-les
dans **Personnaliser › Paramètres du thème › Contact et liens**.

## 6. Compléter les passages surlignés

Les passages écrits « [À compléter : …] » sont surlignés en jaune sur le site. Ils disparaissent dès que tu écris le
vrai texte à leur place :

- page d'accueil, partie « Les questions » : « Je peux payer en plusieurs fois ? » ;
- page « Conditions de vente » : la date, ton nom ou ta société, le médiateur de la consommation ;
- page « Mentions légales » : ton nom ou ta société, l'adresse, le numéro SIRET, la TVA, l'hébergeur.

Les conditions de vente et les mentions légales disent que **Shopify** encaisse les paiements et héberge le site.
Pour les compléter, deux façons :

- le plus simple : copie le texte affiché sur la page, colle-le dans le contenu de la page Shopify (partie 5),
  puis complète-le là ; c'est alors ce texte qui s'affiche ;
- ou, dans **Boutique en ligne › Thèmes › … › Modifier le code**, ouvre `snippets/clap-conditions-texte.liquid`
  (ou `snippets/clap-mentions-texte.liquid`) et remplace chaque « [À compléter : …] ».

## 7. Publier

Quand tout te plaît, retourne dans **Boutique en ligne › Thèmes**, et sur le thème Clap clique sur **Publier**.

---

## La promotion de janvier (« Bonne année 2027 », −40 %)

Le thème s'occupe de tout l'affichage : le bandeau doré, le compte à rebours, le clap « Bonne année 2027 » et les prix
barrés. **Les prix, eux, se changent dans Shopify**, parce que c'est Shopify qui encaisse :

1. Ouvre **Produits › Clap Créateur**. Dans « Prix », mets **28,20 €**. Dans « Prix avant réduction » (ou « Prix barré »),
   mets **47 €**. Enregistre.
2. Ouvre **Produits › Clap Pilote**. Prix : **52,20 €**. Prix avant réduction : **87 €**. Enregistre.

Tant que ces prix ne sont pas changés, tes clients ne voient aucune promotion : le site n'annonce jamais une réduction que
le panier ne fait pas. Toi, tu la vois quand même dans l'aperçu du thème, avec un petit rappel en haut.

La promotion disparaît toute seule du site le 31 janvier à minuit. **Le 1er février, remets les prix** (47 € et 87 €, et vide
« Prix avant réduction ») : Shopify ne le fait pas tout seul.

Pour une autre promotion, plus tard : **Personnaliser › Paramètres du thème › Promotion du moment** (le souhait, le texte, le
premier et le dernier jour). Le pourcentage est calculé tout seul d'après tes prix. Le prix barré doit être le prix le plus bas
que tu as pratiqué dans les 30 jours d'avant. L'image du clap « 2027 » est faite pour cette promotion-là.

---

## Changer un texte, plus tard

Dans **Personnaliser**, clique sur la partie de la page (ou directement sur le texte dans l'aperçu). Chaque titre,
texte et bouton se change dans la colonne de gauche. Les listes (les questions, les styles, les voix, les lignes du
tableau, les offres…) sont des éléments que tu peux modifier, déplacer, ajouter ou retirer.

L'adresse e-mail de contact se change à un seul endroit : **Paramètres du thème › Contact et liens**.

## Ajouter un nouveau style de vidéo

Le plus simple : chaque nouveau style arrive déjà dans le prochain `clap-theme.zip`, avec sa vidéo rangée en ligne.
Charge-le et publie-le. Pour en ajouter un toi-même :

1. Téléverse la vidéo complète dans **Contenu › Fichiers**.
2. Dans « Les styles (galerie) », clique sur **Ajouter un bloc › Vidéo de style**.
3. Écris son nom, son titre, sa voix, son ton, sa musique, sa durée et ses sous-titres, puis choisis la vidéo dans
   **Vidéo complète**. Laisse « Nom des fichiers d'aperçu dans le thème » vide : la carte jouera la vidéo complète.
   Tu peux aussi lui donner une image dans **Image de la carte**.
