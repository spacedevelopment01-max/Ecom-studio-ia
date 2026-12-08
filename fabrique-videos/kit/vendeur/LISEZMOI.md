# Vendre Clap — la marche à suivre (pour toi, le vendeur ; ce dossier n'est jamais dans les paquets)

## 1. La boutique Shopify (la vente, tes clients, tes rapports)
1. Sur ta boutique, crée ces produits **numériques** (décoche « produit physique » : rien à expédier), chacun avec sa
   **référence (SKU)** exactement comme ici : c'est elle que le service des licences reconnaît.
   - **Clap Créateur**, 47 € : `CLAP-CREATEUR`
   - **Clap Pilote**, 87 € : `CLAP-PILOTE`
   - **Passage à Clap Pilote**, 40 € (la différence) : `CLAP-PASSAGE-PILOTE`. Produit masqué de la boutique : on l'achète depuis Clap.
   - une **nouveauté**, par exemple 4,99 € : `CLAP-NOUVEAUTE-<ID>` (ex. `CLAP-NOUVEAUTE-3D`). Masquée aussi : elle s'achète depuis
     l'onglet « Nouveautés » de Clap.
2. Note le numéro de la variante du passage à Pilote et de chaque nouveauté (dans l'adresse de la page du produit, après
   « variants/ ») : il va dans `vendeur/vente.json` (`variantes.passage`) et `vendeur/nouveautes.json` (`variante`).
3. Dans Paramètres › Notifications › « Confirmation de commande » › Modifier le code, colle tout `vendeur/email-commande.html`
   juste après le message de remerciement : les deux boutons de téléchargement (le service vérifie la commande et donne le
   bon paquet, toujours la dernière version), l'image de la vidéo « Installer Clap » (un clic l'ouvre ; elle est rangée
   avec les paquets, `installer-clap.mp4` et `installer-clap-email.jpg`) et la phrase « Ouvre Clap, puis entre ton adresse
   e-mail et ton numéro de commande ». Le morceau ne s'affiche que pour un achat de Clap Créateur ou Clap Pilote.
4. L'application de la boutique, pour que le service lise les commandes : sur dev.shopify.com, « Créer une application »,
   droits `read_orders` et `read_customers` (et « toutes les commandes », `read_all_orders`, si Shopify le propose : sans lui,
   le service ne voit que les 60 derniers jours ; il garde de toute façon l'état des commandes déjà vues), puis installe-la
   sur ta boutique. Son identifiant et son secret se collent dans Cloudflare (ci-dessous), jamais ailleurs.

## 2. Le service des licences et les fichiers (Cloudflare, gratuit à cette taille)
1. Un compte Cloudflare. Le service (`vendeur/licences/service.js`) y tourne : Claude le met en ligne avec une clé d'API
   Cloudflare donnée par le formulaire sécurisé (jamais dans la conversation).
2. Dans Cloudflare › le service « clap-licences » › Paramètres › Variables : `SHOPIFY_ID` et `SHOPIFY_SECRET` (secrets, ceux
   de l'application de la boutique), `BOUTIQUE` (ex. ma-boutique.myshopify.com), `MAJ_URL`.
3. Le secret maître (il chiffre les recettes de chaque offre et de chaque nouveauté) : `python3 vendeur/secret.py --creer` le
   crée et le range dans le rangement du service, sans jamais l'afficher. Ne le mets jamais dans le dépôt ni dans un message.
4. Les fichiers (`maj.json`, les paquets à télécharger et les mises à jour) : un rangement Cloudflare R2 public. Recopie son
   adresse dans `vente.json` (`maj`, `adresse_fichiers`), avec l'adresse du service (`service`), de ta boutique (`boutique`)
   et de la page d'achat (`url_achat`).
5. Le client : il achète, télécharge, et active Clap avec son adresse e-mail et son numéro de commande (2 ordinateurs ; un
   ordinateur qui n'a pas ouvert Clap depuis 30 jours libère sa place tout seul). Un remboursement fait dans Shopify bloque sa
   licence à la vérification suivante. Il achète le passage à Pilote et les nouveautés depuis Clap : la boutique s'ouvre avec
   son adresse déjà remplie, et Clap voit l'achat tout seul quelques secondes après le paiement.

## 3. Fabriquer et publier une version
1. Change `VERSION`, écris ce qui est nouveau dans `vendeur/notes.txt` (2 ou 3 lignes simples).
2. `bash emballer.sh` : fabrique, pour chaque offre, `-windows.zip` et `-mac.zip` (à vendre) et `-maj.zip` (la mise à jour),
   puis `dist/maj.json`. Il vérifie lui-même qu'aucune phrase des consignes n'est en clair dans les paquets (y compris dans
   l'archive enfermée dans « Installer Clap »), et que chaque paquet décompressé montre exactement 3 éléments ; il s'arrête sinon.
   Depuis 2.33, « Installer Clap » est autonome : tout Clap est dedans (environ 12 Mo, dont 10 Mo pour la police des émojis).
   Windows : quelques lignes de commande, le repère « ::CLAP-ARCHIVE:: », puis l'archive zip ajoutée telle quelle ; Mac et
   Linux : un script, puis l'archive tar.gz. Le début de ces deux fichiers est dans `lanceurs/autonome/`.
3. Mets `maj.json`, les paquets Windows et Mac et les deux `-maj.zip` en ligne (adresse_fichiers) : le lien de l'e-mail de
   commande donne tout seul la dernière version.
4. Pour ton propre ordinateur, sans licence : `bash emballer.sh --perso` (`dist/clap-<version>-windows.zip` et `-mac.zip`,
   recettes en clair : jamais à vendre ni à donner).
   **À chaque version mise en ligne, fabrique aussi cette copie et envoie-la au propriétaire** : elle n'a pas de bouton
   « Mettre à jour », il n'a la nouvelle version que par elle (oubli du 8 décembre 2026, 3.05).

## Ce qui protège les recettes (depuis 2.32)
- Dans les paquets vendus, CLAUDE.md, `recettes/` et les consignes des nouveautés ne sont jamais en clair : ils sont chiffrés
  dans `.clap/recettes.clap` (et `consignes.clap` pour une nouveauté), et le code du serveur et de la page est compressé.
- La clé se tire du code ET du secret de l'offre (tiré du secret maître, `vendeur/secret.py`), que `licence-config.json` ne
  contient pas (seulement son empreinte) : le service des licences ne le donne qu'à une licence active, et Clap le range scellé
  à l'ordinateur. Une copie sans licence active ne peut donc pas ouvrir les recettes.
- **Le dépôt GitHub doit être privé** : les recettes y sont en clair.
- Claude reçoit CLAUDE.md avec chaque demande et les recettes par l'outil « recette », en mémoire seulement.
- Ce qu'on ne peut pas empêcher : le propriétaire d'un ordinateur peut toujours, avec du temps et des compétences, lire ce
  que son ordinateur fait tourner. Le chiffrement rend la copie difficile et sans intérêt sans licence ; il ne la rend pas
  impossible.

## 4. Vendre une nouveauté (onglet « Nouveautés » de Clap)
Clap est mis à jour gratuitement à vie pour rester compatible. Les nouveautés, elles, se vendent à l'unité.
1. Une nouveauté est un dossier `modules/<id>/` (id en minuscules, sans accent) : `module.json` ({"id", "nom", "version"}), et
   au choix `serveur.mjs` (ce qu'elle ajoute au serveur), `page.js` (ce qu'elle ajoute à la page), `consignes.md` (ce que Claude
   doit savoir pour s'en servir), et ses dessins dans `moteur/src/modules/<id>/`. Claude la construit quand tu lui dis « celle-là
   passe dans les Nouveautés ».
2. Sur la boutique : un produit numérique masqué (par exemple 4,99 €), référence `CLAP-NOUVEAUTE-<ID>` ; note le numéro de sa
   variante.
3. Ajoute sa fiche dans `vendeur/nouveautes.json` : {"id", "nom", "description", "prix", "variante"}. Ses consignes sont
   chiffrées avec son propre secret (tiré du secret maître) : seul un acheteur peut les ouvrir.
4. `bash emballer.sh` fabrique `dist/nouveaute-<id>-<version>.zip` et l'ajoute à `dist/maj.json` : mets les deux en ligne
   avec le reste. La nouveauté apparaît dans l'onglet « Nouveautés » de tous les clients.
