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
- **Le texte à l'écran se relit comme un inconnu** (depuis 3.17) : aucun double sens (« LA BOMBE DU SIÈCLE » : une vraie bombe,
  ou une grande nouvelle ?), jamais en contradiction avec ce que dit la voix au même moment (« ARRÊTÉ » à l'écran pendant
  « la police le laisse repartir »), aucune date ou aucun chiffre qui ne sert à rien.
- **Le titre à l'écran ajoute, il ne répète pas** (depuis 3.17, leçon du juge à 6 sur 10 : « six fois, le titre n'apporte
  rien de plus que la voix ») : quand la voix dit « treize meurtres », l'écran dit ce qu'elle ne dit pas (« Jamais arrêté
  en 40 ans ») ; un compteur à l'écran n'affiche jamais un autre chiffre que celui que dit la voix au même instant. **La
  couverture ne donne jamais la fin** (ni le nom, ni la condamnation, ni la réponse) : elle promet, avec l'image la plus
  forte et une phrase lisible, et remplit tout l'écran. **La dernière image est neuve** : jamais une image déjà vue reprise
  pour finir. Aucun élément (un tube, une flèche, un objet) ne passe sur un texte, et aucun décor ne couvre un visage au
  moment où on le découvre.
- **Rien ne se chevauche, rien ne se répète** (depuis 3.17, leçon du juge à 5 sur 10) : un titre n'est jamais posé sur
  une étiquette, une fiche ou une enseigne ; aucune étiquette ni aucun texte utile dans le bas de l'écran où passent les
  sous-titres (en dessous de 1250 sur 1920) ; le titre et le sous-titre ne disent jamais les mêmes mots en même temps ; un
  titre ne se lit pas avec le sous-titre comme une seule phrase fausse (« ILS CHERCHENT LEUR FAMILLE » au-dessus de « Les
  enquêteurs »). Un objet clé se reconnaît au premier coup d'œil : dessine-le avec le détail qui le dit (un emballage, une
  marque de pliure, une étiquette), sinon il devient une forme. Un texte qui compte fait au moins 40 pixels de haut (sur
  1920) : à la taille d'un téléphone, plus petit ne se lit pas. **La dernière image reste au moins 1,5 s après le dernier
  mot** (`outils/verifier.py` le contrôle), le temps que la chute fasse son effet.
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
- **Le dessin vectoriel « explication »** (depuis 3.21, `moteur/src/vectoriel.tsx`, import `'../vectoriel'` ; exemple complet :
  `exemples/vectoriel.tsx`) : le niveau des grandes chaînes d'explication en dessin plat, **à prendre pour toute histoire
  vraie, affaire, explication ou « et si » racontée avec des gens** (le style `dessin`, `miniserie` pour ses figurants, les
  plans de personnes du `lepourquoi`) ; les bonshommes `Humain` restent pour l'humour très simple. Des personnes aux vraies
  proportions, sans contour noir, en aplats à deux tons (la lumière vient d'en haut à gauche) :
  `<Personne x y h pose humeur parle t gens assis flip />` ; `pose` = `debout`, `montre` (le doigt tendu), `explique` (la main
  ouverte qui bouge), `bras_croises`, `telephone`, `mains_en_l_air`, `poings_hanches`, `salue`, `pense`, `marche`, `assis_bureau`
  (les poings sur le plateau) ; `assis` = n'importe quel geste derrière un bureau (`(x, y)` est alors le bord avant du plateau,
  et `<Bureau x y l t />` se pose juste après, devant elle) ; `humeur` = `neutre`, `sourire`, `inquiet`, `choc`, `fache` ;
  `parle` fait bouger la bouche (seulement pendant que la voix parle de ce personnage) ; `gens` = {peau, cheveux, coiffure,
  haut (`costume`, `chemise`, `tshirt`, `pull`, `uniforme`, `blouse`, `robe`, `veste_sport`), couleur, bas, cravate, barbe,
  lunettes, chapeau, femme}. `gensAuHasard(graine)` donne une personne inventée toujours la même (figurants, foules) ;
  `<PersonneAllongee />`, une personne couchée qui guette aux jumelles. Décors complets : `<DecorBureau t mur nuit />`,
  `<DecorDesert t soir />`, `<DecorVille t sol />` ; un décor qui manque se dessine dans le même esprit (aplats, un côté à
  l'ombre, une lumière qui tombe, des détails : livres, horloge, plante), jamais un fond vide. **Le titre en bandes empilées** :
  `<Ecran><TitreBandesPlan lignes={['Il a tout perdu', 'en une nuit']} /></Ecran>` (aux couleurs de la chaîne, penché, visible
  dès l'image 0 ; sa taille se réduit toute seule pour tenir dans l'écran) : il remplace `T(…)` dans ces vidéos. Les mêmes
  règles que partout : personnages au-dessus des sous-titres, jamais une personne réelle ni connue (ni son visage, ni sa
  tenue, ni son décor reconnaissable), et pour une arme, seulement une bataille racontée sans sang.
- Sujets gênants : on suggère (une couverture en tente, deux petites boules rigolotes, une onomatopée), on ne montre jamais.
- Ton sobre pour les drames : pas de violence montrée (un gibet vide plutôt qu'une pendaison).
- Vérifier sur `controle.jpg` avant de rendre en grand, et corriger tout ce qui est caché, coupé ou vide.
