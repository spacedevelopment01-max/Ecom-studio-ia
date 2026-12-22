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
- **Un téléphone, un courriel ou une adresse changés dans « Activité » n'étaient suivis nulle part.** L'ancien numéro restait dans
  les publications. La bande le propose maintenant, et la fiche de l'entreprise suit si elle portait le même numéro.
- **La bande proposait parfois une correction impossible**, ou oubliait un prix quand on en changeait beaucoup d'un coup.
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

Quand il change un prix, un nom, un téléphone, un courriel, une adresse ou des horaires, une bande apparaît en haut de l'onglet :
« Vous avez changé… L'ancien se lit encore à trois endroits. » Il corrige tout d'un clic, regarde d'abord, ou laisse. C'est la même
correction que celle de SINA, et il n'y en a qu'une dans le Studio.

- Changer dix prix d'un coup, rentrer une liste ou modifier une fiche déclenche la bande.
- Une taille qui suit le prix de son produit ne compte pas comme un second changement.

![L'ancien prix à corriger ailleurs](marque/corriger-partout.jpg)

**Ce qui ne la déclenche pas encore** : la phrase de la marque et la zone d'intervention.

**L'ancien catalogue.** Il existe deux listes de produits dans le code : la vraie (onglet « Catalogue ») et une ancienne
(`catalog_json`). La lisent encore : les anciennes publications (`social-v2`), les textes pour Google (`seo-v2`), l'ancien moteur de
site (`engine/`, `theme/`), les demandes d'images, le dossier transmis aux publicités (`marketing-strategy`, `project-handoff`) et
quatre fichiers de SINA (`mockup-code`, `themes.ts`, `pistes.ts`). L'écrivent encore : la reprise d'un site existant et
l'ancien panneau de l'onglet « Produit ». La supprimer touche tous ces domaines : à faire en réunissant les branches.

## SINA : les gestes qui lui manquent

- Revenir à « sans angle » une fois qu'un angle est choisi : elle sait en changer, pas s'en passer.
- Rentrer une liste de produits, et sortir un produit des archives.
- Remplir le fabricant, la contenance (prix au kilo) d'un produit.
- Les mentions d'un bien (honoraires, énergie, copropriété) : elle peut les enregistrer, mais sa carte ne les nomme pas encore en clair.
- Le changement du logo et de la planche après un nouveau nom : le nom est écrit dans l'image, elle doit les refaire, sur le budget
  du client et avec une carte.

## Fichiers communs touchés, à relire en réunissant les branches

`partout.ts` et `faits-changes.ts` (la bande « Vous avez changé »), `projects.ts` et la page d'enregistrement du projet (téléphone suivi),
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

## Les contrôles

- Le Studio se construit. Le parcours de chaque onglet a été fait à la souris sur le Studio construit, sur ordinateur, avec une partie
  refaite sur téléphone ; dernier passage avant la dernière réunion des branches.
- Le thème : tout est valide (vérifié avant cette dernière réunion).
- La série complète, après la dernière réunion : 7 348 contrôles réussis, 45 en échec. 43 échouent à l'identique sur la branche
  du chef d'orchestre seule ; les 2 autres (dont une épreuve scellée) sont trop lents
  quand tout tourne ensemble, et passent seuls. Avant la réunion des branches, ces contrôles passaient ici.
- D'où viennent les échecs : surtout la mise en ligne, qui exige maintenant le nom de l'entreprise, alors que les clients d'essai de
  ces contrôles n'en ont pas (sites hébergés, domaines, demandes reçues, carte). Restent aussi la
  rétractation, la stratégie sur 12 mois et le catalogue des thèmes.

## Pas vérifié

- Rien n'a été essayé avec la vraie IA.
- Rien n'a été envoyé dans une vraie boutique Shopify : les lignes du fabricant et le prix au kilo y sont contrôlés dans le code seulement.
- Les règles viennent des recherches du 22 décembre ; elles n'ont pas été relues par un juriste.
