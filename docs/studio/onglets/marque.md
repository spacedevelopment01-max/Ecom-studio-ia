# La marque, les angles, l'offre et les contenus de chaque métier

22 décembre 2026, branche `claude/studio-marque`, pas fusionnée. Aucun appel à une IA, aucune mise en ligne.

## Où on en est

| Onglet | Chose | État |
|---|---|---|
| Marque | Voir la planche et la charte, agrandir, télécharger chaque fichier, logo clair et sombre | marchait déjà |
| Marque | Copier une couleur ou le nom d'une police | ajouté |
| Marque | Changer soi-même le nom et la phrase, puis voir ce que ça change ailleurs | ajouté (pendant la construction, le changement passe par SINA) |
| Marque | Changer une couleur, le logo ou une police | passe par SINA : un bouton prépare la demande, elle annonce le coût avant |
| Marque | Attente, erreur, marque pas encore créée | réparé |
| Angles | Ce qu'est un angle, en deux phrases ; demander ses trois angles ou continuer sans | réparé |
| Angles | Changer d'angle, en demander trois autres | ajouté |
| Produit | Ne redemande plus le nom, le prix et les versions : il montre la fiche du catalogue | réparé |
| Catalogue | Créer un produit, versions, photos, stock, brouillon, archives, ordre | réparé |
| Catalogue | Retrouver ses produits archivés | ajouté |
| Catalogue | Changer dix prix d'un coup (à la main, ou en pourcentage) | ajouté |
| Catalogue | Sortir et rentrer sa liste de produits, avec un essai avant d'enregistrer | ajouté |
| Catalogue | Prix barré : le plus bas des 30 derniers jours est demandé, sinon rien n'est barré | ajouté |
| Catalogue | Fabricant et sécurité, prix au kilo ou au litre | ajouté |
| Activité | Prestations, prix, durée, zone, horaires, coordonnées | marchait déjà, phrases et téléphone revus |
| Carte | Rubriques, plats, photos, « plus disponible », archives | marchait déjà, écran refait |
| Carte | Les 14 allergènes à cocher | ajouté |
| Biens | Fiches, photos, vendu, loué, archives | marchait déjà, écran refait |
| Biens | Honoraires, énergie, copropriété, risques : une fiche incomplète ne se publie pas | ajouté |
| Réalisations | Chantiers, avant et après, archives | marchait déjà, écran refait |
| Biens, Carte, Réalisations | Suivent le métier, et s'affichent sur le site fait par SINA | réparé |

## Ce qui a été réparé

- **« Mettre en vente » échouait** : le bouton pouvait répondre « Donnez un nom au produit », et risquait de vider la fiche.
- **Une taille gardait l'ancien prix.** Quand une taille ou une couleur portait le même prix que son produit, changer le prix
  du produit ne la changeait pas : elle se serait vendue à l'ancien prix. Elle suit maintenant. Une taille qui a son propre prix
  ne bouge pas.
- **La même information se saisissait à deux endroits** (« Produit » et « Catalogue »). La fiche du catalogue fait foi, et ce que
  SINA sait du produit la suit.
- **Une publication d'une boutique retenue après un changement d'angle ne pouvait plus partir**, même validée de nouveau.
- **Connexion coupée** : le Studio répondait en anglais. Il le dit en français.
- **Cliquer sur le nom d'une case** ne menait pas à la case, dans tout le Studio.

![Le catalogue, avant](marque/catalogue-avant.jpg)
![Le catalogue, après](marque/catalogue-apres.jpg)
![Changer plusieurs prix](marque/plusieurs-prix.jpg)
![La liste relue avant d'enregistrer](marque/liste.jpg)
![La marque](marque/marque.jpg)
![Les angles](marque/angles.jpg)
![La carte, avant](marque/carte-avant.jpg)
![La carte, après](marque/carte-apres.jpg)
![Les réalisations](marque/realisations.jpg)
![Sur téléphone](marque/telephone.jpg)

## Relié

Quand il change lui-même un prix, un nom, un téléphone, un courriel ou une adresse, le Studio cherche l'ancien dans le site, les
publications à venir, les publicités et les articles. Il montre la liste, il coche, et seul ce qui est coché change.

- Une publication déjà partie n'est jamais réécrite : elle est montrée comme telle.
- Une publication corrigée est à valider de nouveau.
- Deux produits au même prix : l'autre n'est pas coché d'office.
- Ce que le Studio ne sait pas corriger est dit, avec la raison.

![À corriger aussi ailleurs](marque/corriger-partout.jpg)

Les écrans se servent de la même recherche que SINA (`impact.ts`, `price-impact.ts`, `studio/actions.ts`).

## SINA : les gestes qui lui manquent

- Revenir à « sans angle » une fois qu'un angle est choisi : elle sait en changer, pas s'en passer.
- Rentrer une liste de produits, et sortir un produit des archives.
- Remplir le fabricant, le prix au kilo, les allergènes et les mentions d'un bien.
- Le changement du logo et de la planche après un nouveau nom : le nom est écrit dans l'image, elle doit les refaire, sur le budget
  du client et avec une carte.

## Fichiers communs touchés, à relire en réunissant les branches

`ui.tsx` (nom relié à sa case, phrase de connexion coupée), `shell.tsx` et `studio-nav.ts` (onglets selon le métier), `common.tsx`
(choix des photos), `content-panel.tsx` (titre), `ai/tasks.ts` (promesses écologiques), le moteur du site de
SINA (`buy-block.ts`, `to-shopify.ts`, `install.ts`) et `theme-base/sections/re-bien.liquid`.

## À lui dire

- **Les fiches demandent maintenant ce que la loi demande** : fabricant, allergènes, mentions d'un bien. Un plat sans allergènes
  reste en ligne, mais le site invite à les demander. Une boutique avec un prix barré sans preuve ne part pas.
- **Les réalisations créées par l'IA pour un artisan** restent selon sa règle du 14 novembre. Les recherches signalent un risque : une
  image créée ne peut pas être présentée comme un vrai chantier. C'est à lui de décider.
- **« Écologique », « respectueux de l'environnement »** et les mots du même genre sont toujours refusés, même s'ils viennent du
  client : il faut un fait précis (« 80 % de coton recyclé »).

## Pas vérifié

- Rien n'a été essayé avec la vraie IA.
- Rien n'a été envoyé dans une vraie boutique Shopify : les lignes du fabricant et le prix au kilo y sont contrôlés dans le code seulement.
- Les règles viennent des recherches du 22 décembre ; elles n'ont pas été relues par un juriste.
