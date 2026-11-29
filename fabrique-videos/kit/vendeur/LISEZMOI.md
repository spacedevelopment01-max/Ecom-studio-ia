# Vendre Clap — la marche à suivre (pour toi, le vendeur ; ce dossier n'est jamais dans les paquets)

## 1. Polar (il encaisse, gère la TVA européenne et fournit les clés de licence)
1. Crée ton compte sur https://polar.sh et ton organisation.
2. Crée deux produits à paiement unique : **Clap Créateur** (47 €) et **Clap Pilote** (87 €).
3. Sur chaque produit, ajoute l'avantage **« License Keys »** : limite d'activations **2**, et coche « le client peut gérer ses
   activations » (il libère ainsi un ordinateur tout seul). Ajoute aussi l'avantage **« File Downloads »** avec le paquet de
   l'offre (`dist/clap-createur-<version>.zip` ou `dist/clap-pilote-<version>.zip`).
4. Pour le passage de Créateur à Pilote : un troisième produit à 40 € (la différence) qui donne le même avantage
   « License Keys » que Clap Pilote.
5. Recopie dans `vendeur/vente.json` : l'identifiant de l'organisation, celui de chaque avantage « License Keys », l'adresse
   de ta page de vente, celle du passage à Pilote et celle de l'espace client.

## 2. Les mises à jour
Le bouton « Mettre à jour » lit `maj.json` à l'adresse « maj » de `vente.json`, puis télécharge le paquet de l'offre à
l'adresse « adresse_fichiers ». Il faut donc un endroit en ligne pour ces 3 fichiers (`maj.json` et les deux paquets) :
n'importe quel hébergement de fichiers fait l'affaire. Clap ne lance la mise à jour que si la licence est valable ; pour que
les fichiers eux-mêmes ne soient téléchargeables que par les acheteurs, il faudra plus tard un petit service qui vérifie la
clé avant de donner le fichier (à faire quand les ventes le justifient).

## 3. Fabriquer et publier une version
1. Change `VERSION`, écris ce qui est nouveau dans `vendeur/notes.txt` (2 ou 3 lignes simples).
2. `bash emballer.sh` : fabrique `dist/clap-createur-<version>.zip`, `dist/clap-pilote-<version>.zip` et `dist/maj.json`.
3. Mets les trois fichiers en ligne, et les deux paquets dans les avantages « File Downloads » de Polar.
4. Pour ton propre ordinateur, sans licence : `bash emballer.sh --perso`.

## 4. Vendre une nouveauté (onglet « Nouveautés » de Clap)
Clap est mis à jour gratuitement à vie pour rester compatible. Les nouveautés, elles, se vendent à l'unité.
1. Une nouveauté est un dossier `modules/<id>/` (id en minuscules, sans accent) : `module.json` ({"id", "nom", "version"}), et
   au choix `serveur.mjs` (ce qu'elle ajoute au serveur), `page.js` (ce qu'elle ajoute à la page), `consignes.md` (ce que Claude
   doit savoir pour s'en servir), et ses dessins dans `moteur/src/modules/<id>/`. Claude la construit quand tu lui dis « celle-là
   passe dans les Nouveautés ».
2. Sur Polar : un produit à paiement unique (par exemple 4,99 €) avec l'avantage « License Keys » (limite 2) — note son
   identifiant.
3. Ajoute sa fiche dans `vendeur/nouveautes.json` : {"id", "nom", "description", "prix", "benefit_id", "url_achat"}.
4. `bash emballer.sh` fabrique `dist/nouveaute-<id>-<version>.zip` et l'ajoute à `dist/maj.json` : mets les deux en ligne
   avec le reste. La nouveauté apparaît dans l'onglet « Nouveautés » de tous les clients.
