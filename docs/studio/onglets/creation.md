# Publicités, Atelier, Images, Vidéos, Demandes prêtes

Travail du 22 décembre 2026, branche `claude/studio-creation`. Aucun appel payant, rien de publié, rien de fusionné.
Essais faits à l'écran sur un Studio d'essai, avec une boutique inventée (et un restaurant pour les publicités), sur
ordinateur (1440) et sur téléphone (390).

## Ce qui marche

| Onglet | Chose | État |
| --- | --- | --- |
| Publicités | Vue d'ensemble en trois étapes, six rubriques | Joué, ordinateur et téléphone |
| Publicités | Modifier une publicité : texte, couleur, déplacer | Joué sur ordinateur |
| Publicités | Changer la taille en l'écrivant (« Agrandis le titre »), annuler | Joué sur ordinateur, sans IA |
| Publicités | Enregistrer une version, reprendre l'ancienne, télécharger l'image | Joué sur ordinateur |
| Publicités | Autres formats | Fenêtre ouverte ; la copie adaptée n'a pas été validée à l'écran |
| Publicités | Remplacer l'image d'un calque | Présent, pas joué à l'écran |
| Publicités | Éditeur sur téléphone | Choisir un calque et écrire un texte : joué ; le reste des gestes, non |
| Publicités | Pack de lancement par réseau : images, textes, tableau, mode d'emploi | Joué, fichier reçu |
| Publicités | Campagne : fermer sans enregistrer prévient avant de perdre | Joué, ordinateur et téléphone |
| Images | Voir en grand, télécharger, écarter, retrouver dans « Écartées » | Joué sur ordinateur |
| Images | Recadrer, retirer le fond (gratuit) | Joué ; l'image de départ reste |
| Images | Poser dans une publication : l'écran d'écriture s'ouvre avec la photo | Joué après la réunion des six parties |
| Images | Poser dans une publicité | Le droit du mois était épuisé à l'écran : refus vu, réussite prouvée par un essai automatique |
| Images | Importer, poser sur le site, remettre une image écartée | Pas joué à l'écran |
| Vidéos | Monter une vidéo gratuite : images, mots, musique, fin | Joué, vidéo produite et regardée |
| Atelier | Règles à accepter, choix des outils | Vu ; aucune création lancée (payant) |
| Demandes prêtes | Ouvrir, lire avec ses informations, écrire à SINA | Joué, ordinateur et téléphone |

## Réparé

- **La vidéo gratuite** était illisible (mots blancs sur fond clair, photos petites). Les mots se lisent, la photo est
  entière, la marque de fin se voit. [avant](creation/video-avant.jpg), [après](creation/video-apres.jpg),
  [fenêtre](creation/montage-apres.jpg), [téléphone](creation/montage-telephone.jpg)
- **Publicités** : trois étapes claires, le pack par réseau, les états d'une campagne, les visuels écartés en dernier.
  [avant](creation/publicites-avant.jpg), [après](creation/publicites-vue.jpg), [pack](creation/pack-de-lancement.jpg),
  [téléphone](creation/pack-telephone.jpg)
- **Éditeur** : mots simples, demande non comprise expliquée. [texte et couleur](creation/editeur-texte-couleur.jpg),
  [versions](creation/editeur-versions.jpg)
- **Images** : [recadrer](creation/recadrer.jpg) et retirer le fond gratuitement ; une photo en attente de vérification est
  revérifiée quand il s'en sert. [fiche sur téléphone](creation/fiche-image-telephone.jpg)
- **« Prompts » devient « Demandes prêtes »** : la demande s'ouvre remplie avec son projet, il la relit, il l'envoie à SINA.
  [avant](creation/demandes-avant.jpg), [après](creation/demandes-apres.jpg), [téléphone](creation/demandes-telephone.jpg)
- **Personne créée par l'IA** : la mention est écrite dès le début de la vidéo et ne se retire plus (écart 12).
- **Image d'origine** : toute retouche garde sa source et ses mentions (écart 13, sans certificat acheté).
- **Droit de campagnes épuisé** : le message dit quand il revient et quoi faire d'ici là.
- Plus aucun nom de modèle, de fournisseur ou de clé dans ces écrans ; l'administrateur garde le détail.

## Relié

- Un prix, une offre ou un nom qui change est retrouvé et corrigé dans les publicités, les vidéos **et maintenant dans les
  annonces des campagnes** (elles étaient oubliées). Une campagne rangée ne bouge pas.
- Une image part vers l'écran d'écriture d'une publication, ou donne le lien direct vers la publicité préparée.

## SINA : gestes qui lui manquent

À ajouter par la conversation qui tient SINA : recadrer, retirer un fond, monter la vidéo gratuite, préparer le pack de
lancement. Le Studio sait les faire gratuitement (`retouche-gratuite.ts`, `montage-photos.ts`, `campaigns/pack.ts`).

## Fichiers partagés touchés

`library.ts`, `shell.tsx`, `studio-nav.ts`, `social-studio.tsx`, `strategy-status.tsx` (deux phrases), `plan-gates.ts` (une
phrase), `syna-agent/partout.ts`, `syna-agent/studio/partout.ts` et `syna-agent/studio/actions.ts` (annonces des campagnes).

## Contrôles

Sur la version réunie avec les cinq autres parties (`cf9b72b`) : types sans défaut, épreuves toutes vertes (69 réussies), essais
de la création verts. La série complète compte encore des échecs venus d'autres parties, surtout la publication des sites,
refusée quand le nom de l'entreprise manque dans la fiche.

## Pas vérifié

- Toute création payante (images, vidéos, voix, atelier) : aucun appel n'a été fait.
- Les modes d'emploi des régies sont écrits de connaissance générale, pas relus sur leurs écrans du jour.
- Dans le Studio d'essai, la vérification gratuite des photos ne peut pas répondre : les photos y ont été marquées
  vérifiées à la main pour jouer les retouches. En ligne, elle doit répondre.

## À lui dire

- La mention « personne créée par IA » est désormais obligatoire dans les vidéos : c'est la loi. Cela remplace son ancien
  choix de ne jamais l'imposer.
- « Prompts » s'appelle « Demandes prêtes » et mène à SINA. Rien n'a été retiré.
- Les règles de l'atelier sont réécrites en mots simples : chaque client devra les accepter une fois de plus (à cause des mots simples ; le passage au « vous » n'en demande pas une autre).
- L'atelier vouvoie, comme les autres écrans. Les phrases que l'écran et SINA partagent sont écrites sans « tu » ni « vous », et SINA continue de tutoyer. Le choix du produit et les refus des vidéos sont passés de même.
- Dans l'éditeur, le bouton de retouche libre par l'IA ne s'affiche plus tant que son prix n'est pas annoncé avant.
- Les outils de l'atelier portent des noms simples, sans nom de société.
