# 🔴🔵 Tu préfères… ? (`preferes`)

Des dilemmes : l'écran coupé en deux couleurs vives, un choix en haut, un choix en bas, « OU » au milieu, un petit temps
pour choisir, puis « ROUGE ou BLEU ? Réponds en commentaire ». Le but est que chacun écrive son choix (une couleur, c'est
facile à écrire). Composants : `moteur/src/formats/preferes.tsx`. Exemple complet : `exemples/styles/preferes.tsx`.

## Le début

- Pas d'écran d'ouverture : **le premier dilemme est l'accroche**, le plus parlant de la vidéo, compris en une seconde.
- **Image 0** : le choix du haut est déjà là (`tHaut` = 0), celui du bas arrive avant une demi-seconde (`tBas` = 0,5 au plus).
- **Première phrase** : le dilemme, dit en entier (« Tu préfères… ou… ? »), tout de suite.
- **Juste après** : le compte à rebours pour choisir.
- **Leviers** : `camp`, `toi`. **Le piège** : un choix évident, un dilemme qu'on doit relire.

## Écrire un bon dilemme
- Deux choix **aussi tentants** (ou aussi pénibles) l'un que l'autre. Si tout le monde choisit pareil, personne ne commente.
- Chaque choix tient en 2 à 6 mots, compris sans contexte, qui se dessinent (une image claire pour chacun).
- Des situations de la vie de tous les jours, des pouvoirs, des sacrifices drôles. Rien de dangereux, rien de dégradant,
  rien sur une personne réelle, rien de politique, rien qui touche à la religion ou à la santé d'un vrai groupe de gens.
- **Jamais de pourcentage de votes** (« 73 % ont choisi… ») ni de « la plupart des gens choisissent… » : on ne sait pas.
- 3 à 5 dilemmes par vidéo ; « la plus dure » pour le dernier (`titre="La plus dure…"`).
- Suivre les catégories et le ton du compte ; en « très décalé », des dilemmes gênants permis, jamais rien de sexuel.

## La voix (texte.txt) et les pauses
- « Tu préfères [choix du haut]… ou [choix du bas] ? », puis `pauses.json` : `reflexion` + 0,5 s (3,5 s pour 3 s) après
  chaque dilemme. Varier la formule : « Tu préfères… », « Plutôt… ou… ? », « Et celle-là : … ».
- Fin : demander d'écrire les couleurs en commentaire, en une phrase (« Écris tes trois couleurs en commentaire. »).
- Durée : 3 dilemmes ≈ 30 s ; 4 ≈ 40 s ; 5 ≈ 50 s.

## Monter les plans
- Un plan `<Dilemme>` par dilemme, puis `<FinPreferes dilemmes={…} />` (le récapitulatif et le « code » de couleurs).
- `tHaut` / `tBas` = moment où la voix commence chaque choix (dans le plan) ; `compteA` = début de la pause.
- Couleurs : `couleurs="rougebleu" | "violetvert" | "orangeturquoise" | "rosenoir"` ; sans rien, elles changent d'un
  dilemme à l'autre. La fin reprend les mêmes paires.
- Illustrations, au choix : un objet en relief (`emoji: '🏝️'`, net même en grand ;
  `python3 outils/objets.py --chercher "<mot>" "<mot>" --style preferes` trouve le bon et donne la ligne à écrire), un
  dessin prêt (`dessin: 'soleil' | 'burger' | 'chat' | 'globe' | 'telephone' | 'musique'`), un dessin SVG écrit pour la
  vidéo (centré sur 0,0, environ ±200, il peut bouger : `dessin: (t) => <g>…</g>`) ou une vraie image Pixabay
  (`src: 'medias/plage-1.jpg'`, montrée dans un rond). Jamais de personne ni de visage réaliste.
- `config.json` : `"sousTitres": "aucun"` (le texte est déjà écrit en grand ; des sous-titres le couvriraient). Bruitages
  (CLAUDE.md, « Les bruitages ») : le temps de réflexion joue **son propre tic-tac** (n'en ajoute
  jamais un autre), la fin du temps sonne déjà toute seule ; rien à l'arrivée des dilemmes ni du « OU ».
  Musique joyeuse, 0,18 à 0,22 (la voix est courte).

## Faire vivre une chaîne sans se répéter
- Des séries de thème : pouvoirs, nourriture, vacances, école ou travail, animaux, « version difficile ».
- Changer l'ordre des paires de couleurs et la musique ; alterner dessins et vraies images d'une vidéo à l'autre.
- Ne jamais reprendre un dilemme déjà fait sur un compte de cet ordinateur.

## Pièges
- Un choix évident (personne n'hésite) ou deux choix qui ne s'opposent pas.
- Un texte trop long : au-delà de 40 caractères il devient petit ; couper.
- Une moitié vide : si la voix met plus de 0,3 s à dire un choix, un grand « ? » l'attend (automatique) ; ne pas laisser
  plus de 2 s avant le choix du bas.
