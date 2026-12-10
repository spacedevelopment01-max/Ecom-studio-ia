# Dessiner une vidéo

- Format 1080 × 1920, 30 images par seconde. Les sous-titres occupent la bande y ≈ 1400–1510 (1290–1510 sur deux lignes, depuis 3.17) : **les personnages et objets
  importants restent au-dessus (y < 1350) ou nettement en dessous**. Les grands titres : `T(t, debut, 'TEXTE', taille, couleur, y)`
  avec y = 400 puis 560 ; taille ≤ 100 pour plus de 18 lettres (sinon le titre déborde).
- **Un mot écrit à l'image s'écrit pareil dans `texte.txt`** (accents, majuscules, orthographe d'un nom étranger) : les
  sous-titres viennent de `texte.txt`, et deux orthographes du même mot à l'écran (« Tamám Shud » sur l'image, « Tamam
  Shud » en sous-titre) se voient comme une faute. Une prononciation se corrige dans `texte_joue.txt` seulement.
- **Ce que les applications cachent** (depuis 3.17) : en haut, leurs onglets (« Abonnements · Pour toi ») jusqu'à y ≈ 180 :
  tout texte qui compte commence à y ≥ 190 ; à droite, leurs boutons (j'aime, commentaires, partage) au-delà de x ≈ 940, entre
  y ≈ 900 et 1650 ; en bas, le nom de la chaîne et la légende sous y ≈ 1520. Un écran vide à la place d'une image (une cellule
  grise, un fond sans rien) fait partir : chaque plan montre quelque chose, et un titre permanent reste en haut quand le style
  en a un.
- Premier plan : `sansEntree`, titre visible dès l'image 0 (`T(t, -1, …)`).
- Chaque `Plan` a une caméra qui bouge (zoom lent, glissement) ; secousse sur les chocs.
- **Quelque chose change à l'image toutes les 1,5 à 2 s** (règle du propriétaire, depuis 3.17) : un nouveau plan, un élément
  qui arrive, un détail montré de près, un zoom franc, un chiffre qui tombe. Un plan de plus de 2 s se découpe en temps : au
  début l'image de la phrase, puis ce qui change (dans un `Plan` de 4 s, au moins un élément qui entre vers 1,5–2 s). Un
  zoom lent seul ne suffit pas, et les sous-titres ne comptent pas (sauf dans `histoire_ecran`, où la phrase au centre est
  l'image : `recettes/styles.md`). `outils/verifier.py` signale tout passage de plus de
  3,5 s sans rien de nouveau à l'image et toute image figée 3 s ou plus (sauf le temps de répondre d'un jeu).
- **Le texte à l'écran se relit comme un inconnu** (depuis 3.17) : aucun double sens (« 13 MEURTRES, UNE POIGNÉE » se lit
  aussi « une poignée de meurtres »), jamais en contradiction avec ce que dit la voix au même moment (« SON ADN EST
  CONNU » pendant « il ne correspondait à personne »), aucune date ou aucun chiffre qui ne sert à rien.
- **Jamais une image pauvre** (depuis 3.17, leçon du juge : « là, je fais défiler ») : chaque plan a **un sujet net qui
  occupe au moins le tiers de l'écran**, bien contrasté sur son fond, et **soit un mouvement, soit un étonnement** (un
  détail qu'on n'attendait pas, un geste, un objet qui casse, un chiffre qui tombe). Une image qui ne fait qu'illustrer le
  mot dit est sage : montre plutôt ce que la phrase a de plus fort. **Une phrase de bilan** (une condamnation, un résultat,
  un chiffre final) **se montre par la pièce la plus forte ou par un geste** (le marteau qui tombe, la porte qui se
  referme, la pièce à conviction sous le tampon), **jamais par un décor** (un mur, une pièce grise, une silhouette perdue
  au loin). Pendant le passage d'un plan à l'autre aussi : le nouveau plan arrive avec son sujet, jamais avec un fond vide
  qui se remplit. **L'épreuve du pouce, sur la planche** : pour chaque seconde de `controle/planche-*.jpg`, demande-toi
  « est-ce que je ferais défiler ici ? » ; une seconde où la réponse est oui se refait avant de montrer la vidéo.
- Personnages : `Humain` (poses, humeurs, chapeaux dans `dessins.tsx`) ; animaux et objets dans `exemples/`.
- Sujets gênants : on suggère (une couverture en tente, deux petites boules rigolotes, une onomatopée), on ne montre jamais.
- Ton sobre pour les drames : pas de violence montrée (un gibet vide plutôt qu'une pendaison).
- Vérifier sur `controle.jpg` avant de rendre en grand, et corriger tout ce qui est caché, coupé ou vide.
