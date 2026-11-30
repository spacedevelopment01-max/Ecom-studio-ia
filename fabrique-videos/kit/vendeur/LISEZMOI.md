# Vendre Clap — la marche à suivre (pour toi, le vendeur ; ce dossier n'est jamais dans les paquets)

## 1. Polar (il encaisse, gère la TVA européenne et fournit les clés de licence)
1. Crée ton compte sur https://polar.sh et ton organisation.
2. Crée deux produits à paiement unique : **Clap Créateur** (47 €) et **Clap Pilote** (87 €).
3. Sur chaque produit, ajoute l'avantage **« License Keys »** : limite d'activations **2**, et coche « le client peut gérer ses
   activations » (il libère ainsi un ordinateur tout seul). Ajoute aussi l'avantage **« File Downloads »** avec les DEUX paquets
   de l'offre : `dist/clap-<offre>-<version>-windows.zip` et `dist/clap-<offre>-<version>-mac.zip` (le paquet Mac marche aussi
   sous Linux). Nomme-les « Clap pour Windows » et « Clap pour Mac » : l'acheteur prend celui de son ordinateur.
4. Pour le passage de Créateur à Pilote : un troisième produit à 40 € (la différence) qui donne le même avantage
   « License Keys » que Clap Pilote.
5. Recopie dans `vendeur/vente.json` : l'identifiant de l'organisation, celui de chaque avantage « License Keys », l'adresse
   de ta page de vente, celle du passage à Pilote et celle de l'espace client.

## 2. Les mises à jour
Le bouton « Mettre à jour » lit `maj.json` à l'adresse « maj » de `vente.json`, puis télécharge le paquet de l'offre à
l'adresse « adresse_fichiers ». Il faut donc un endroit en ligne pour ces 3 fichiers (`maj.json` et les deux paquets de mise à
jour `dist/clap-<offre>-<version>-maj.zip`, qui gardent l'ancienne forme « tout à plat » que Clap 2.31 et avant savent installer) :
n'importe quel hébergement de fichiers fait l'affaire. Clap ne lance la mise à jour que si la licence est valable ; pour que
les fichiers eux-mêmes ne soient téléchargeables que par les acheteurs, il faudra plus tard un petit service qui vérifie la
clé avant de donner le fichier (à faire quand les ventes le justifient).

## 3. Fabriquer et publier une version
1. Change `VERSION`, écris ce qui est nouveau dans `vendeur/notes.txt` (2 ou 3 lignes simples).
2. `bash emballer.sh` : fabrique, pour chaque offre, `-windows.zip` et `-mac.zip` (à vendre) et `-maj.zip` (la mise à jour),
   puis `dist/maj.json`. Il vérifie lui-même qu'aucune phrase des consignes n'est en clair dans les paquets (y compris dans
   l'archive enfermée dans « Installer Clap »), et que chaque paquet décompressé montre exactement 3 éléments ; il s'arrête sinon.
   Depuis 2.33, « Installer Clap » est autonome : tout Clap est dedans (environ 12 Mo, dont 10 Mo pour la police des émojis).
   Windows : quelques lignes de commande, le repère « ::CLAP-ARCHIVE:: », puis l'archive zip ajoutée telle quelle ; Mac et
   Linux : un script, puis l'archive tar.gz. Le début de ces deux fichiers est dans `lanceurs/autonome/`.
3. Mets `maj.json` et les deux `-maj.zip` en ligne, et les paquets Windows et Mac dans les avantages « File Downloads » de Polar.
4. Pour ton propre ordinateur, sans licence : `bash emballer.sh --perso` (`dist/clap-<version>-windows.zip` et `-mac.zip`,
   recettes en clair : jamais à vendre ni à donner).

## Ce qui protège les recettes (depuis 2.32)
- Dans les paquets vendus, CLAUDE.md, `recettes/` et les consignes des nouveautés ne sont jamais en clair : ils sont chiffrés
  dans `.clap/recettes.clap` (et `consignes.clap` pour une nouveauté), et le code du serveur et de la page est compressé.
- La clé se tire du code ET de l'identifiant secret de l'offre chez Polar (« benefit »), que `licence-config.json` ne contient
  plus (seulement son empreinte) : Polar ne le donne qu'à une licence activée, et Clap le range scellé à l'ordinateur. Une copie
  sans licence active ne peut donc pas ouvrir les recettes. Ne publie jamais ces identifiants (ni dans `maj.json`, ni ailleurs).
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
2. Sur Polar : un produit à paiement unique (par exemple 4,99 €) avec l'avantage « License Keys » (limite 2) — note son
   identifiant.
3. Ajoute sa fiche dans `vendeur/nouveautes.json` : {"id", "nom", "description", "prix", "benefit_id", "url_achat"}. Le
   `benefit_id` chiffre ses consignes : `maj.json` n'en publie que l'empreinte.
4. `bash emballer.sh` fabrique `dist/nouveaute-<id>-<version>.zip` et l'ajoute à `dist/maj.json` : mets les deux en ligne
   avec le reste. La nouveauté apparaît dans l'onglet « Nouveautés » de tous les clients.
