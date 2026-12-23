# L'image : les règles communes à tous les styles

La fiche du style dit avec quoi on dessine ; ici, ce qui vaut pour toutes les vidéos.

## L'écran : 1080 × 1920, 30 images par seconde

- **En haut**, les onglets des applications (« Abonnements · Pour toi ») cachent tout jusqu'à y ≈ 180 : un texte qui compte commence à y ≥ 190.
- **À droite**, leurs boutons (j'aime, commentaires, partage) cachent ce qui dépasse x ≈ 940, entre y ≈ 900 et 1650.
- **En bas**, le nom de la chaîne et la légende cachent ce qui est sous y ≈ 1520.
- **Les sous-titres** occupent la bande y ≈ 1400–1510 (1350–1510 quand les mots sont très longs), sur une ligne, en rétrécissant tout seuls : **les personnages et objets importants restent au-dessus (y < 1350)**, et aucune étiquette ni aucun texte utile sous y ≈ 1250.
- Les grands titres d'un dessin : `T(t, debut, 'TEXTE', taille, couleur, y)`, avec y = 400 puis 560 ; taille ≤ 100 au-delà de 18 lettres, sinon le titre déborde.

## Le rythme

**Quelque chose change à l'image toutes les 1,5 à 2 s** (règle du propriétaire) : un nouveau plan, un élément qui arrive, un détail montré de près, un zoom franc, un chiffre qui tombe. Un plan de plus de 2 s se découpe en temps : au début l'image de la phrase, puis ce qui change (dans un plan de 4 s, au moins un élément entre vers 1,5–2 s). Un zoom lent seul ne suffit pas, et les sous-titres ne comptent pas (sauf dans `histoire_ecran`, où la phrase au centre est l'image). `outils/verifier.py` signale tout passage de plus de 3,5 s sans rien de nouveau et toute image figée 3 s ou plus (sauf le temps de répondre d'un jeu).

Chaque `Plan` a une caméra qui bouge (zoom lent, glissement) ; une secousse seulement sur un choc.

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

- **La première** : `sansEntree`, titre visible dès l'image 0 (`T(t, -1, …)`). Le reste est dans la fiche du style, « Le début ».
- **La couverture ne donne jamais la fin** (ni le nom, ni la condamnation, ni la réponse) : elle promet, avec l'image la plus forte et une phrase lisible, et remplit tout l'écran.
- **La dernière image est neuve** : jamais une image déjà vue, reprise pour finir. Elle reste au moins 1,5 s après le dernier mot, le temps que la chute fasse son effet.

## Ce qui gêne

Un sujet gênant se suggère (une couverture en tente, une onomatopée) et ne se montre jamais. Un drame se raconte sobrement : aucune violence montrée (un gibet vide plutôt qu'une pendaison).

## L'épreuve du pouce

Sur `controle.jpg` avant le rendu final, puis sur `controle/planche-*.jpg` : pour chaque seconde, demande-toi « est-ce que je ferais défiler ici ? ». Une seconde où la réponse est oui se refait avant de montrer la vidéo, comme tout ce qui est caché, coupé ou vide.
