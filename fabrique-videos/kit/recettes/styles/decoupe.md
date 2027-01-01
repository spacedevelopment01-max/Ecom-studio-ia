# 🔪 La découpe satisfaisante (`decoupe`)

Dans une vraie cuisine, un couteau de chef coupe un fruit, un gâteau ou la Terre entière dans les trois sens. Le jus ou les
miettes giclent, puis tout s'écroule en morceaux qui s'empilent sur la planche. Chaque morceau garde son vrai bout de peau et sa
vraie chair, là où il était dans l'objet : c'est ça qu'on regarde.
Manche après manche, il y a de plus en plus de coupes, donc de plus en plus de morceaux : quelques gros au début, jusqu'à
près de 120 000 à la fin. Aucune attente : le tas reste moins d'une demi-seconde, un grand coup de lame débarrasse la
planche et l'objet suivant tombe ; tout le reste du temps va aux coupes (de plus en plus rapides).
Une enseigne suspendue au premier plan porte la question et deux compteurs à rouleaux, les coupes et les morceaux. Ils
disent vrai : ils comptent les morceaux que l'on voit. **Sans voix, rien à payer** : l'ordinateur calcule tout, l'image et le son
(chaque coup de couteau et le choc sur la planche, de vrais enregistrements ; la chute des morceaux est un seul vrai
enregistrement, choisi à l'écoute, jamais des centaines de petits chocs).
Jamais de lueur, de halo ni de rayon : seulement la lumière de la cuisine.

## Quand l'utiliser
- Pour une chaîne « satisfaisante » (des vidéos qu'on regarde jusqu'au bout et qu'on revoit en boucle), ou pour faire
  vivre une chaîne entre deux histoires racontées : une à trois par semaine au plus sur une chaîne d'histoires.
- C'est un style **sans sujet** : `categorie` = null. Il ne raconte rien et n'apprend rien ; jamais un fait, jamais une
  explication, jamais une voix.

## Ce qu'on peut couper (`--objet`)
| Nom | Ce qu'on découvre dedans |
|---|---|
| `pomme` | la chair claire, le cœur et ses pépins |
| `orange`, `citron`, `citronvert` | les quartiers et leur peau blanche |
| `kiwi` | les rayons verts et les graines noires |
| `pasteque` | le rouge, les pépins, la peau rayée |
| `oignon` | les anneaux violets d'un oignon rouge |
| `grenade` | les grains rouge rubis |
| `avocat` | le vert tendre et le gros noyau |
| `concombre` | les tranches et leurs graines ; un long objet, coupé bien plus de fois dans sa longueur |
| `savon` | la pâte veinée, d'une couleur différente à chaque graine |
| `terre` | la croûte, le manteau et le noyau en fusion |
| `bonbon` | un bonbon géant fait de couches de toutes les couleurs |
| `gateau` | six étages arc-en-ciel sous un glaçage rose |

Le nom s'écrit comme on veut (« Citron vert », « la Terre »). Un objet absent de cette liste ne se coupe pas : prends le plus
proche, et dis-le à la personne.

## Où ça se passe (`--cuisine`, `--couteau`)
Sans rien demander, la graine choisit une cuisine et un couteau que la chaîne ne vient pas de montrer. Pour décider :
- `--cuisine` : `campagne` (cuivres et ardoise), `bistrot` (carreaux blancs et ardoise), `mer` (carreaux bleus et plaque
  émaillée), `chef` (inox et carreaux verts), `marche` (cageots verts et panneau laqué rouge) ou `jardin` (dehors, panneau laqué rouge) ;
- `--couteau` : `chef` (la grande lame lisse) ou `nakiri` (le couteau japonais).

## La fabrication (dossier de la vidéo = D)
1. `python3 outils/physique/decoupe.py D --graine auto --compte <compte> --duree <palier>` (une dizaine de secondes).
   - `--duree` : `tres_courte` (20 s, 4 manches), `courte` (36 s, 6 manches) ou `moyenne` (58 s, 8 manches). Prends la
     durée de la demande ou de la chaîne ; une durée plus longue devient `moyenne` (au-delà, la découpe lasse). Écris
     dans la vidéo `duree` = le palier utilisé.
   - `--objet` : sinon la graine en choisit un, en évitant les 8 derniers de la chaîne.
   - `--accroche "…"` et `--fin "…"` : sinon tirées par la graine.
   Il écrit tout : `medias/decoupe.json`, `voix_finale.wav` (tout le son), `plans.tsx`, `config.json`
   (`"sousTitres": "aucun"`, `"musique": null`), `minutage.json` sans mots, `phrases.txt`, `physique.json`. Il note aussi
   la graine dans le registre du compte. **N'écris rien à la main** dans `plans.tsx` ni dans `config.json`.
2. `python3 outils/rendu.py D` (quelques minutes). Pour vérifier vite quelques images avant :
   `python3 outils/rendu.py D --images 3,20,35`.
3. `python3 outils/physique/controle.py D` : **regarde `planche-secondes.jpg` en entier** (une image par seconde).
   À chaque manche, l'objet est entier, le couteau passe, l'objet s'écroule en morceaux qui s'empilent, et les compteurs
   montent. Vérifie aussi que l'accroche et le mot de la fin se lisent, et que le son est à environ -22 LUFS.
4. Dans l'état de la vidéo : `sans_voix` = true. Puis `python3 outils/verifier.py …` comme pour toute vidéo.

## Les 3 accroches (`nouvelle_video`)
Les 3 propositions sont **3 objets différents**, chacun avec son accroche et son image :
`python3 outils/physique/decoupe.py D --compte <compte> --objet <objet> --accroche "…" --apercu D/accroche-<n>.png`.
Cette commande ne fabrique qu'une image (la dernière manche, au moment où l'objet s'écroule), avec sa fiche à côté
(`accroche-<n>.json`), et ne note rien dans le registre.
Une accroche peut annoncer un nombre de coupes (« Jusqu'à 105 coups de couteau ») : la dernière manche en fera exactement
autant. Si ce nombre est impossible, l'outil s'arrête et dit lesquels le sont.
`mecanisme` = le nom de l'objet (« L'oignon rouge », « La Terre »…). Choisis 3 objets qui se ressemblent peu (un fruit, un
objet qu'on ne coupe jamais, une douceur) et que la chaîne n'a pas eus récemment (`physique-faites.json`, format `decoupe`).
À `choisir_accroche` ou `monter`, la vidéo doit être celle de l'image choisie :
`python3 outils/physique/decoupe.py D --compte <compte> --comme D/accroche-<n>.png`. Elle reprend l'objet, la cuisine, le
couteau, les coupes et l'accroche ; ajoute `--accroche "…"` seulement si la personne a changé le texte.
La couverture d'une idée (mise en route, `autres_idees`) se fait de la même façon :
`python3 outils/physique/decoupe.py idees/<id> --objet <objet> --apercu idees/<id>/couverture.png` (jamais `outils/apercu.py`,
qui ne fait pas ce calcul).

## Le début et la fin
- **Image 0** : le couteau est déjà levé au-dessus de l'objet entier, et l'accroche, de 4 à 12 mots, est écrite sur l'enseigne.
  Elle pose une question sur le nombre final (« Jusqu'à 105 coups de couteau. Combien de morceaux ? »,
  « La Terre en tout petits morceaux : tu dirais combien ? »). Une à deux lignes : au-delà de 60 signes, les lettres rapetissent.
- Le nombre final de morceaux ne s'écrit jamais avant la fin : ni dans l'accroche, ni dans le titre, ni dans le texte TikTok
  (`outils/verifier.py` le refuse). Seul le compteur le montre, à la dernière manche.
- **Juste après** : la première manche tombe, le compteur monte.
- **Leviers** : `satisfaction`, `camp`. **Le piège** : le nombre final deviné trop tôt.
- Pour finir, l'enseigne se retourne : le mot de la fin (« Tu avais parié sur combien ? ») reste à l'écran pendant les
  2 dernières secondes, au-dessus du nombre final. Il appelle un commentaire.

## Varier d'une vidéo à l'autre
- **Une graine nouvelle à chaque vidéo** (`--graine auto --compte <compte>`). Elle change l'objet (sauf `--objet`), la
  cuisine et son enseigne, le couteau, la couleur du savon, le nombre de coupes de chaque manche et l'accroche. Même graine
  = même vidéo.
- Ne fais jamais deux fois de suite le même objet sur une chaîne.

## Le son
- Tout est dans `voix_finale.wav`, calé sur l'image à l'échantillon près, avec de vrais enregistrements :
  - le choc de l'objet qui tombe sur la planche (sauf à la première manche, où il y est déjà) ;
  - chaque coup de couteau, une vraie lame ; le son suit la lame de gauche à droite ;
  - la chute des morceaux, un seul enregistrement par manche : plus grave pour quelques gros, plus clair pour des milliers.
- La vidéo finie est réglée bien plus bas que les vidéos parlées (-22 LUFS au lieu de -14, `"sonie"` de
  `config.json`, que `outils/rendu.py` lit) : des coups de couteau au niveau d'une voix agressent l'oreille. N'y touche pas.
- Aucune musique : c'est le son de la découpe qu'on vient écouter. Pas de version TikTok sans musique, il n'y en a pas.
  Ne conseille pas de son TikTok : le vrai son fait la vidéo.

## La publication
- Le titre reprend l'accroche (sans le nombre final) ; la description dit l'objet, le nombre de manches et que tout est
  calculé (« chaque morceau est compté »). Pour la Terre, ajoute-y le crédit de sa photo (`medias/CREDITS.txt`).
- Une question pour les commentaires vient naturellement (« Tu avais parié sur combien ? »).

## Les pièges
- Ne coupe pas la vidéo : la durée de `config.json` contient la dernière manche et la seconde et demie du tas final.
- Ne change pas les compteurs à la main : ils viennent de la vraie forme de l'objet.
- Le contrôleur regarde la planche : un objet qui disparaît sans morceaux, un compteur qui reste à 0 alors que des morceaux
  tombent, une image vide entre deux manches.
