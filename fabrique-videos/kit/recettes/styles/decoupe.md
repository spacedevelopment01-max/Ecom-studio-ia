# 🔪 La découpe satisfaisante (`decoupe`)

Un objet en 3D (un oignon rouge, une pomme, une orange, un citron, une pastèque, un kiwi, un savon ou un concombre) est posé
sur une planche en bois, dans une vraie cuisine. Un couteau en acier le coupe dans les trois sens, le jus gicle, puis il s'effondre en
petits cubes qui s'empilent.
Manche après manche, il y a de plus en plus de coupes, donc de plus en plus de cubes : quelques gros morceaux au début,
jusqu'à près de 120 000 à la fin. Aucune attente : le tas reste moins d'une demi-seconde, puis l'objet suivant
tombe ; tout le reste du temps va aux coupes (de plus en plus rapides). Deux compteurs, côte à côte en haut, comptent les coupes et les cubes ; ils sont justes,
car ils viennent de la même grille que l'image. **Sans voix, rien à payer** : l'ordinateur calcule tout, l'image et le son
(chaque coup de couteau et le bois de la planche, de vrais enregistrements ; la chute des dés est un seul vrai
enregistrement de morceaux versés, choisi à l'écoute par le propriétaire, jamais des centaines de petits chocs).

## Quand l'utiliser
- Pour une chaîne « satisfaisante » (des vidéos qu'on regarde jusqu'au bout et qu'on revoit en boucle), ou pour faire
  vivre une chaîne entre deux histoires racontées : une à trois par semaine au plus sur une chaîne d'histoires.
- C'est un style **sans sujet** : `categorie` = null. Il ne raconte rien et n'apprend rien ; jamais un fait, jamais une
  explication, jamais une voix.

## La fabrication (dossier de la vidéo = D)
1. `python3 outils/physique/decoupe.py D --graine auto --compte <compte> --duree <palier>` (une dizaine de secondes).
   - `--duree` : `tres_courte` (20 s, 4 manches), `courte` (36 s, 6 manches) ou `moyenne` (58 s, 8 manches). Prends la
     durée de la demande ou de la chaîne ; une durée plus longue devient `moyenne` (au-delà, la découpe lasse). Écris
     dans la vidéo `duree` = le palier utilisé.
   - `--objet` : sinon la graine en choisit un, en évitant les 4 derniers de la chaîne.
   - `--accroche "…"` et `--fin "…"` : sinon tirées par la graine.
   Il écrit tout : `medias/decoupe.json`, `voix_finale.wav` (tout le son), `plans.tsx`, `config.json`
   (`"sousTitres": "aucun"`, `"musique": null`), `minutage.json` sans mots, `phrases.txt`, `physique.json`. Il note aussi
   la graine dans le registre du compte. **N'écris rien à la main** dans `plans.tsx` ni dans `config.json`.
2. `python3 outils/rendu.py D` (rendu 3D : plus long qu'une vidéo dessinée, quelques minutes). Pour vérifier vite
   quelques images avant : `python3 outils/rendu.py D --images 3,20,35`.
3. `python3 outils/physique/controle.py D` : **regarde `planche-secondes.jpg` en entier** (une image par seconde).
   À chaque manche, l'objet est entier, le couteau passe, l'objet s'effondre en cubes qui s'empilent, et les compteurs
   montent. Vérifie aussi que l'accroche et le mot de la fin se lisent, et que le son est à environ -22 LUFS.
4. Dans l'état de la vidéo : `sans_voix` = true. Puis `python3 outils/verifier.py …` comme pour toute vidéo.

## Les 3 accroches (`nouvelle_video`)
Les 3 propositions sont **3 objets différents**, chacun avec son accroche et son image :
`python3 outils/physique/decoupe.py D --objet <objet> --apercu videos/<id>/accroche-<n>.png`.
Cette commande ne fabrique qu'une image (la dernière manche, au moment où l'objet s'effondre) et ne note rien.
`mecanisme` = le nom de l'objet (« L'oignon rouge », « Le savon »…). Choisis 3 objets qui se ressemblent peu (un fruit,
un légume, le savon) et que la chaîne n'a pas eus récemment (`physique-faites.json`, format `decoupe`).
À `choisir_accroche` ou `monter`, lance le calcul complet avec l'objet et l'accroche choisis.
La couverture d'une idée (mise en route, `autres_idees`) se fait de la même façon :
`python3 outils/physique/decoupe.py idees/<id> --objet <objet> --apercu idees/<id>/couverture.png` (jamais `outils/apercu.py`,
qui ne sait pas dessiner la 3D).

## Le début et la fin
- **Image 0** : la lame est déjà dans l'objet, et l'accroche, de 4 à 12 mots, est écrite sous les compteurs.
  Elle pose une question sur le nombre final (« Jusqu'à 105 coups de couteau. Combien de cubes ? »,
  « À ton avis, combien de cubes dans une pastèque ? »).
- Le nombre final de cubes ne s'écrit jamais avant la fin : ni dans l'accroche, ni dans le titre, ni dans le texte TikTok
  (`outils/verifier.py` le refuse). Seul le compteur le montre, à la dernière manche.
- **Juste après** : la première manche tombe, le compteur monte.
- **Leviers** : `satisfaction`, `camp`. **Le piège** : le nombre final deviné trop tôt.
- Le mot de la fin (« Tu avais parié sur combien ? ») reste à l'écran pendant les 2 dernières secondes. Il appelle un
  commentaire.

## Varier d'une vidéo à l'autre
- **Une graine nouvelle à chaque vidéo** (`--graine auto --compte <compte>`). Elle change l'objet (sauf `--objet`), la
  couleur du savon, l'ambiance (bois de noyer sombre, ardoise bleutée ou lin clair), le nombre de coupes de chaque manche,
  l'accroche et le léger mouvement de la caméra. Même graine = même vidéo.
- Ne fais jamais deux fois de suite le même objet sur une chaîne.

## Le son
- Tout est dans `voix_finale.wav`, calé sur l'image à l'échantillon près :
  - le choc de l'objet qui tombe sur la planche (sauf à la première manche, où il y est déjà) ;
  - chaque coup de couteau : craquant pour l'oignon, la pomme et le concombre, juteux pour les fruits, un grattement sec
    pour le savon ;
  - le bois de la planche quand la lame la touche ;
  - un petit grain pour chaque cube qui tombe.
- La vidéo finie est réglée bien plus bas que les vidéos parlées (-22 LUFS au lieu de -14, `"sonie"` de
  `config.json`, que `outils/rendu.py` lit) : des coups de couteau au niveau d'une voix agressent l'oreille. N'y touche pas.
- Aucune musique : c'est le son de la découpe qu'on vient écouter. Pas de version TikTok sans musique, il n'y en a pas.
  Ne conseille pas de son TikTok : le vrai son fait la vidéo.

## La publication
- Le titre reprend l'accroche (sans le nombre final) ; la description dit l'objet, le nombre de manches et que tout est
  calculé (« chaque cube est compté »).
- Une question pour les commentaires vient naturellement (« Tu avais parié sur combien ? »).

## Les pièges
- Ne coupe pas la vidéo : la durée de `config.json` contient la dernière manche et la seconde et demie du tas final.
- Ne change pas les compteurs à la main : ils viennent de la grille.
- Le contrôleur regarde la planche : un objet qui disparaît sans cubes, un compteur qui reste à 0 alors que des cubes
  tombent, une image vide entre deux manches.
