# L'image : les règles communes à tous les styles

La fiche du style dit avec quoi on dessine ; ici, ce qui vaut pour toutes les vidéos.

## L'écran : 1080 × 1920, 30 images par seconde

- **En haut**, les onglets des applications (« Abonnements · Pour toi ») cachent tout jusqu'à y ≈ 180 : un texte qui compte commence à y ≥ 190.
- **À droite**, leurs boutons (j'aime, commentaires, partage) cachent ce qui dépasse x ≈ 940, entre y ≈ 900 et 1650.
- **En bas**, le nom de la chaîne et la légende cachent ce qui est sous y ≈ 1520.
- **Les sous-titres** occupent la bande y ≈ 1400–1510 (1350–1510 quand les mots sont très longs), sur une ligne, en rétrécissant tout seuls : **les personnages et objets importants restent au-dessus (y < 1350)**, et aucune étiquette ni aucun texte utile sous y ≈ 1250.
- Le titre d'un plan dessiné : `<><Plan …>…</Plan><TitreHaut texte="Sans toucher à *rien*" a={0.4} fin={3} /></>` (`import {TitreHaut} from '../gestes'` ; `a`, `fin` = secondes depuis le début du plan ; les mots entre astérisques en couleur ; sa place et sa taille se règlent toutes seules). Un mot qui bouge avec le dessin : `T(t, debut, 'TEXTE', taille, couleur, y)`, 100 au plus au-delà de 18 lettres.

## Le rythme

**Quelque chose change à l'image toutes les 1,5 à 2 s** (règle du propriétaire) : un nouveau plan, un élément qui arrive, un détail montré de près, un zoom franc, un chiffre qui tombe. Un plan de plus de 2 s se découpe en temps : au début l'image de la phrase, puis ce qui change (dans un plan de 4 s, au moins un élément entre vers 1,5–2 s). Un zoom lent seul ne suffit pas, et les sous-titres ne comptent pas (sauf dans `histoire_ecran`, où la phrase au centre est l'image). `outils/verifier.py` signale tout passage de plus de 3,5 s sans rien de nouveau et toute image figée 3 s ou plus (sauf le temps de répondre d'un jeu).

## Le mouvement : ce qui sépare un dessin qui bouge d'un dessin animé

**Le niveau à égaler : `exemples/chat.tsx`.** Lis-le avant de dessiner (jamais pour reprendre son sujet ni son chat). Les gestes sont prêts, pour tout plan dessiné en SVG : `import {Arrive, Choc, Vitesse, TitreHaut, arc, pose, file, doux, rebond, roulement, hasard} from '../gestes'`.
- **Rien n'avance tout droit à vitesse égale.** Ce qui arrive file, dépasse un peu, puis se pose : `<Arrive t={t} a={le moment du mot} de="tombe|pousse|gauche|droite|haut|bas|zoom" x={…} y={…} n={rang} fin={…}>…</Arrive>` (`x`, `y` = son point d'appui). Ce qui tombe accélère (`file`) ; ce qui tourne, s'ouvre ou change de place prend 0,3 à 0,6 s (`pose`, `rebond`) ; un saut ou un lancer suit `arc`.
- **Un geste a une cause et une suite** : l'élan juste avant ; à l'arrivée, l'écrasement, la poussière (`<Choc t a x y force />`) et la `secousse` ; ce qui traîne derrière suit avec un temps de retard (queue, cheveux, manche, eau d'un verre) ; ce qui est autour réagit (le vase tremble quand le chat atterrit).
- **Ce qui vit ne s'arrête jamais** : respirer, cligner, se balancer (un `Math.sin` différent pour chacun), et le regard va vers ce qui se passe.
- **Un mécanisme se montre pour de vrai** : calcule ses positions et ses angles, image par image, jamais un fondu entre deux dessins.
- **La caméra choisit ce qu'on regarde** : `cam={(t) => ({z, x, y, r})}` va en 0,5 s vers ce dont on parle (`pose((t - moment) / 0.5)`), puis avance doucement (`x` négatif : l'image glisse vers la gauche). Sans `cam`, le plan se recadre tout seul comme un monteur. **Un fond à toi déborde largement de l'écran** (de x = -400 à 1480, de y = -500 à 2500) : la caméra bouge, et un fond de la taille de l'écran laisse voir une bande noire. Une secousse seulement sur un choc.
- **De la profondeur et de vrais lieux** : trois distances (`<Couche d={0.4}>` au loin, le sujet, `<Couche d={1.25}>` tout devant), un lieu qu'on reconnaît avec ses objets, et **une couleur dominante par plan**, différente de celle d'avant. **Pas de halo, de lueur, de rayon ni de poussière lumineuse par habitude** (règle du propriétaire : « pas de partout ») : une image est belle par ce qu'on y voit. Un seul dans toute la vidéo, et seulement si un moment précis le mérite (le trésor qui s'ouvre, la lampe qui s'allume enfin).
- **Les plans s'enchaînent** : le passage se fait tout seul. Pour entrer dans une photo ou transformer un objet en un autre, le sujet garde sa place d'un plan à l'autre : `sansSortie` sur le premier, `sansEntree` sur le second.
- **La fin a sa petite surprise**, sans un mot : un détail posé plus tôt qui se réveille.

**Les objets du sujet**, en relief, viennent tout seuls : posés dans les décors (jeux, chiffres, SMS, graphique animé, bonshommes), emportés par le passage d'un plan à l'autre. Pour un sujet libre, ou une histoire qui se passe ailleurs, donne les siens dans `config.json` : `"univers": {"objets": "🐙 ⚓ 🐚 🌊 🦈 🐠", "passage": "vague", "signe": "poisson"}` : six à huit émojis de la réserve (`python3 outils/objets.py --chercher "…" "…"`), jamais celui qui donnerait la réponse. Passages : bandes, vague, encre, fumee, carres, iris, vitesse, feuilles, page, rideau, etoiles, lumiere, paupieres. Signes : plume, oeil, lune, cassette, etoile, colonne, tour, bouclier, loupe, atome, planete, patte, helice, flamme, poisson, fougere, feuille, lampion, balance, urne, lettre, immeuble, boussole, outil, question, ampoule, toque, piece, cerveau, coeur, engrenage, os, bobine, note, manette, ballon, robe, palette, livre, trident, baguette, puce, fusee, bulle, voiture, avion, masque, eclair, medaille, terre, crayon.

## Ce qu'on montre

- **Chaque plan a un sujet net qui occupe au moins le tiers de l'écran**, bien contrasté sur son fond, et **soit un mouvement, soit un étonnement** (un détail qu'on n'attendait pas, un geste, un objet qui casse, un chiffre qui tombe). Une image qui ne fait qu'illustrer le mot dit est sage : montre ce que la phrase a de plus fort.
- **Une phrase de bilan** (une condamnation, un résultat, un chiffre final) **se montre par la pièce la plus forte ou par un geste** (le marteau qui tombe, la porte qui se referme), **jamais par un décor** (un mur, une pièce grise, une silhouette perdue au loin).
- Un objet clé se reconnaît au premier coup d'œil : dessine-le avec le détail qui le dit (un emballage, une marque de pliure, une étiquette), sinon il devient une forme.
- **Un nouveau plan arrive avec son sujet**, jamais avec un fond vide qui se remplit. Un écran vide à la place d'une image (une cellule grise, un fond sans rien) fait partir.

## Les textes à l'écran

- **Ils se relisent comme un inconnu** : aucun double sens (« LA BOMBE DU SIÈCLE » : une vraie bombe, ou une grande nouvelle ?), jamais en contradiction avec la voix au même moment (« ARRÊTÉ » pendant « la police le laisse repartir »), aucune date ni aucun chiffre qui ne sert à rien.
- **Jamais un ordre au spectateur**, même pour rire (« Allez, appuie ! ») : ils disent ce qu'on voit ou ce qu'on ressent (seules exceptions : la règle d'un jeu, la mise en garde).
- **Ils ajoutent, ils ne répètent pas** : quand la voix dit « treize meurtres », l'écran dit ce qu'elle ne dit pas (« Jamais arrêté en 40 ans »). Un compteur n'affiche jamais un autre chiffre que celui que dit la voix au même instant. Le titre et le sous-titre ne disent jamais les mêmes mots en même temps, et ne se lisent pas ensemble comme une seule phrase fausse (« ILS CHERCHENT LEUR FAMILLE » au-dessus de « Les enquêteurs »).
- **Rien ne se chevauche** : un titre n'est jamais posé sur une étiquette, une fiche ou une enseigne ; aucun élément (un tube, une flèche, un objet) ne passe sur un texte ; aucun décor ne couvre un visage au moment où on le découvre.
- **Assez gros** : au moins 40 pixels de haut ; à la taille d'un téléphone, plus petit ne se lit pas.
- **Un mot écrit à l'image s'écrit pareil dans `texte.txt`** (accents, majuscules, nom étranger) : les sous-titres en viennent, et deux orthographes du même mot (« Tamám Shud » et « Tamam Shud ») se voient comme une faute. Une prononciation se corrige dans `texte_joue.txt` seulement.

## La première et la dernière image

- **La première** : `sansEntree`, titre visible dès l'image 0 (`<TitreHaut />` sans `a`). Le reste est dans la fiche du style, « Le début ».
- **La couverture ne donne jamais la fin** (ni le nom, ni la condamnation, ni la réponse) : elle promet, avec l'image la plus forte et une phrase lisible, et remplit tout l'écran.
- **La dernière image est neuve** : jamais une image déjà vue, reprise pour finir. Elle reste au moins 1,5 s après le dernier mot, le temps que la chute fasse son effet.

## Ce qui gêne

Un sujet gênant se suggère (une couverture en tente, une onomatopée) et ne se montre jamais. Un drame se raconte sobrement : aucune violence montrée (un gibet vide plutôt qu'une pendaison).

## L'épreuve du pouce

Sur `controle.jpg` avant le rendu final, puis sur `controle/planche-*.jpg` : pour chaque seconde, demande-toi « est-ce que je ferais défiler ici ? ». Une seconde où la réponse est oui se refait avant de montrer la vidéo, comme tout ce qui est caché, coupé ou vide.
