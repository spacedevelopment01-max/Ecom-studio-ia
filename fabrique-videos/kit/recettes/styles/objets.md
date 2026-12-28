# 🗣 Les objets qui parlent (`objets`)

Un objet du quotidien (le grille-pain, la chaussette, la brosse à dents, le réveil…) **raconte sa propre vie, à la première
personne**, avec du caractère et de l'humour, et glisse 3 ou 4 faits vrais et étonnants sur lui. Il est en vrai volume, posé sur
la table d'une vraie pièce : ses yeux clignent et regardent, sa bouche suit la voix, ses bras et ses mains gantées parlent avec
lui, tout seuls. Ce qui illustre les faits arrive autour de lui : une photo souvenir, un post-it, une date en relief, un tampon,
des objets, une étiquette. **Tout est modélisé et rangé dans Clap : tu choisis l'objet, la pièce, l'humeur et le moment.**
Composants : `moteur/src/formats/objets.tsx`. Exemple complet : `exemples/styles/objets.tsx`.

## Écrire

- **C'est l'objet qui parle, jamais un narrateur** : « je », « moi », et il tutoie le spectateur, son propriétaire (« ton
  pain », « tes dents »). Il a **un caractère** qui va avec lui et avec la voix de la vidéo : le grille-pain râle qu'on
  l'accuse de tout, la chaussette se vexe qu'on la perde, le réveil est fier d'être détesté, l'ampoule est une
  intellectuelle. Un caractère par vidéo, tenu du début à la fin.
- **Le déroulé** : sa vie racontée comme une biographie qui se défend, dans l'ordre du temps (avant lui, sa naissance, ce
  qui l'a changé), avec **3 ou 4 faits vrais, vérifiés dans deux sources sérieuses**, des dates et des chiffres concrets.
  Une relance toutes les 8 à 10 s (« Le plus fou ? », « Et ce n'est pas fini. »), le fait le plus étonnant aux deux tiers.
- **Pas de contexte qui traîne** : l'époque et les chiffres tiennent en une phrase et une image, c'est là qu'on fait défiler ; si
  l'accroche annonce un secret, un premier morceau en arrive avant la moitié de la vidéo. La fin montre le résultat le plus beau ou le plus
  fort (la vraie part, la vraie texture) et finit sur une sensation, jamais sur un « Pas mal ».
- **Ce que la voix nomme se voit au même moment** (un ingrédient, un outil, un lieu), et l'objet est dans l'état que dit la
  voix (jamais une tarte déjà coupée pendant « au four »). Pas de mot de métier sans l'expliquer : « je prends » (pour
  « je durcis ») se dit « je deviens une crème ».
- **La chute répond à l'accroche**, dans son caractère (« Alors ton pain brûlé… c'est le moindre de mes problèmes. »).
- Son humour vient de son point de vue d'objet (ce qu'il subit, ce qu'il voit de toi), jamais d'une moquerie d'une vraie
  personne. **Jamais de marque** (on dit « le grille-pain », jamais le nom d'un fabricant), jamais un personnage connu
  (dessin animé, film, jeu), même si on le demande.
- Ce qu'il imagine ou exagère se voit comme tel ; un fait douteux disparaît ou s'écrit « d'après la légende ».
- Les dates et les nombres s'écrivent en lettres dans `texte_joue.txt` (la voix les dit bien) et **en chiffres dans
  `texte.txt`** (« En 1893 » : `outils/verifier.py` compare ce texte à ce qu'il entend, qu'il note en chiffres) ;
  les sous-titres reprennent `texte.txt` tel quel, donc en chiffres : pas besoin de `remplacements.json`.
- Avec la voix gratuite, ses tics s'écrivent (« Bon. », « Franchement… », « Hé ! ») et le rythme passe par la ponctuation.
  Prends dans la troupe la voix qui a ce style ; un objet râleur ou fier va bien à une voix gouailleuse.

## Le début

- **Image 0** : l'objet, dans l'état qui va avec sa plainte (les tartines brûlées qui fument, la chaussette seule dans le tiroir), avec un visage qui exprime déjà quelque chose (colère, honte, fierté).
- **Première phrase** : sa plainte, son secret ou son aveu, dit par lui, en 6 à 12 mots, avec un fait vrai dedans, qui donne envie d'entendre sa version (« Tout le monde m'accuse de brûler ton pain. »).
- **Juste après** : le fait le plus fou de sa vie, annoncé.
- **Leviers** : `rire`, `curiosite`, `toi`, `alerte` (un geste qu'on lui fait de travers). **Le piège** : un objet qui se présente (« Je suis le grille-pain »).

## Choisir l'objet

`objet` prend l'un des trois, le même dans toute la vidéo :
1. **Un des 20 objets de l'atelier**, les plus soignés, qui savent faire leur geste (`action`, 0 à 1 ou des clés) :
   `grille_pain` (0 : il grille, 1 : les tartines sautent ; `variante` `brule` ou `froid`), `tasse`, `bouilloire`, `cafetiere`,
   `fer_a_repasser` (la vapeur), `reveil` (il sonne), `robinet` (l'eau coule), `brosse_a_dents` (la mousse), `ampoule` (elle
   s'allume), `parapluie` (1 : il se ferme ; `variante` `ferme`, `retourne`), `chaussette` (`variante` `trou`), `frigo`, `micro_ondes`,
   `machine_a_laver`, `poubelle`, `seche_cheveux`, `aspirateur`, `telecommande`, `oreiller`, `radiateur`.
   `teinte="#3f6fb8"` change leur couleur (`teinte={['#3f6fb8', '#e2643c']}` : la deuxième aussi), pour aller avec la chaîne.
2. **Un émoji en 3D** : `objet="🔑"`. 606 savent parler, leur visage est déjà à sa place (`python3 outils/objets.py --chercher "<mot>" "<mot>" --style objets` trouve le bon) : fruits, légumes, plats, boissons (🍞 🥕 🧀 🍌 🍕 🥚 ☕),
   vêtements (🧦 👟 🎩 👓 🧤), maison et outils (🪑 🛏️ 🚪 🧻 🧽 🪣 🔨 🔧 🧲 💡 🕯️), école et bureau (✏️ 📏 📚 🎒 📌 ✂️), sports et jeux (⚽ 🏀 🎾 🎲 🧩), musique,
   véhicules (🚗 🚲 🚀), plantes (🌵 🌻 🍄), organes (🧠 🫀 🫁 🦷 🦴). Un émoji qui a déjà des yeux (🧸, un animal, une personne) est refusé avec un message clair.
3. **Un objet dessiné par toi**, quand rien ne va : Clap lui donne du relief tout seul (« Dessiner un objet », plus bas).

## Monter les plans (`import {PlanObjet, SouvenirObjet, PancarteObjet, ChiffreObjet, TamponObjet, EmojisObjet, EtiquetteObjet, FumeeObjet, FeuObjet, OBJETS} from '../formats'`)

- **`<PlanObjet objet decor humeur mouvement geste regard action variante teinte x taille cadrage titre accent derriere>`**, un plan
  par phrase ou presque :
  - `decor` : `cuisine`, `salle_de_bain`, `chambre` (la nuit), `salon`, `bureau`, `placard` (la penderie), `frigo` (dedans, sur une étagère), `classe`,
    `magasin`, `jardin`, `atelier`, `pluie` (dehors, la nuit), `piscine`, `baignoire`, `douche` (la baignoire, l'eau qui coule), `plage`, `studio` (un podium de la couleur `couleur`, pour une réplique forte).
    Celui où il vit vraiment ; au plus deux par vidéo (`studio` pour la chute ou le moment fort).
  - `humeur` : `neutre`, `content`, `rire` (les yeux plissés), `choc` (la bouche en O, les mains sur les joues), `fatigue`, `vexe`, `colere`,
    `malicieux` ; une valeur ou des clés `[[temps, humeur], …]` calées sur `phrases.txt` : **elle suit ce qu'il dit**
    (vexé sur la plainte, choqué sur le fait fou, rieur sur la chute).
  - `mouvement` : `repos`, `rebond` (il sautille, content), `penche` (il se balance, il réfléchit), `tremble` (la colère, la
    peur), `saute` (un saut au moment où la clé commence : une surprise, une victoire), `fier`, `danse`.
  - `geste` : ses bras suivent tout seuls son humeur, son regard et sa voix (`auto`). Pour un geste précis, une valeur ou des clés :
    `montre_gauche`, `montre_droite` (il montre ce qui est à côté de lui), `montre_haut`, `hanches`, `joues`, `ouvre`, `leve`, `pouce`, `repos`, `aucun`.
  - `regard` : -1 (il regarde à gauche) à 1 (à droite) ; **il regarde et montre ce qui apparaît** à côté de lui (le souvenir, le
    post-it), puis revient vers le spectateur (0).
  - `x` : 540 au milieu ; **300 à 390 ou 690 à 780 pour laisser la place à une illustration**, avec `taille` 0.75 à 0.85 (il se resserre
    tout seul pour rester entier). `cadrage` : 1 (plan large) à 1.8 (gros plan) ; un gros plan, avec une clé, pour une réaction forte.
  - `titre` (le premier plan seulement, `accent` = les mots en couleur) : ce que la vidéo promet (« Ton grille-pain a des
    choses à te dire »). Il est là dès l'image 0.
- **Les illustrations** (enfants de `PlanObjet`, en coordonnées de l'écran 1080 × 1920), **de l'autre côté de lui, plutôt en haut** ; ce qui
  passe au-dessus de lui reste plus haut que y = 700 quand il est à `taille` 0.8 ; rien sous y = 1400 (les sous-titres) :
  - `SouvenirObjet` : un vrai tirage photo collé à l'écran, avec sa `legende` (« Avant moi… », « 1893 »). Ses enfants sont ton dessin, dans
    600 × 440 (`FeuObjet` est prêt) : Clap le sculpte et le vieillit. Place-le vers y = 550.
  - `ChiffreObjet` : une date (`annee`) ou un nombre qui compte, en relief, avec sa `legende`. Il défile un demi-instant avant de
    s'arrêter : fais-le partir **au début** de la phrase qui le dit (`debut` 0.1), pour que le bon nombre soit à l'écran
    quand la voix le prononce.
  - `PancarteObjet` : un grand post-it de 1 à 3 lignes courtes (`accent` = l'index de la ligne en rouge).
  - `TamponObjet` : un mot qui s'écrase (« CANULAR ! », « FAUX », « VRAI »).
  - `EmojisObjet` : quelques objets en 3D posés dans la scène, qui arrivent l'un après l'autre.
  - `EtiquetteObjet` : un mot et une flèche qui montre une partie de l'objet (« le ressort »).
  - `FumeeObjet` : de la vraie fumée qui monte (le pain qui brûle, la tasse brûlante).
  Une illustration par plan ; elle apparaît quand la voix en parle (`debut`, d'après `phrases.txt`).
- `config.json` : `"sousTitres": "aucun"` (le format dessine les siens, dans une pastille blanche, le mot dit en rouge) ;
  une musique composée qui va avec son caractère (`comique` pour un râleur, `joyeuse`, `nostalgie`…), au volume 0,12 à 0,15.

## Dessiner un objet (un objet qui parle, ou ce qu'il y a dans un souvenir)

Pour un objet qui parle : `const Sac: DessinObjet = {hauteur, largeur, visage: {x, y, taille, ecart}, paupiere: '<sa couleur>', dessin: ({t, action, variante, id}) => <g>…</g>}`,
puis `objet={Sac}`. **L'origine est au sol, sous son centre** : y négatif vers le haut (un objet de 500 de haut va de y = -500 à 0),
environ 400 à 800 de haut, 300 à 600 de large.
- **Dessine des formes pleines, sans contour noir** : Clap les sculpte (volume, ombres, reflets). Chaque morceau est une forme à lui, de
  la couleur de sa matière ; ce qui est devant se dessine après et projette son ombre. Ni dégradé, ni ombre, ni reflet à la main.
- Deux ou trois couleurs franches, des formes rondes et épaisses (jamais un trait fin pour un bras ou une poignée : au moins 24 de large), et les
  détails qui disent l'objet (les fentes et la manette du grille-pain, les rayures et le talon de la chaussette).
- `data-argile="plat"` sur ce qui est imprimé (une étiquette, une page web), `data-argile="creux"` sur ce qui est gravé (une rainure).
- **Le visage se pose sur la plus grande surface lisse** (`visage.y` au milieu de cette surface, `taille` 0.7 à 1.1 selon sa largeur).
- Ce qu'il fait (`action`) se dessine avec la valeur de 0 à 1 (une porte qui s'ouvre), en bougeant le morceau avec `transform`.
- Regarde-le avec `outils/apercu.py` avant de monter la vidéo, et refais ce qui fait « dessin d'enfant ».

## Varier d'une vidéo à l'autre

L'objet, son caractère, le décor, la couleur du `studio`, la musique et les illustrations changent. Dans une vidéo : des
humeurs qui suivent le texte (au moins 4 différentes), un mouvement qui change toutes les 2 à 4 s, un plan sur quatre
environ en gros plan ou en illustration à côté de lui. **Bruitages seulement pour une action qu'on voit et qui fait ce
bruit** (les tartines qui sautent, le réveil qui sonne), posés avec `outils/bruitages.py` ; jamais pour une illustration
qui apparaît.

## Pièges

- Un narrateur qui parle de l'objet (« le grille-pain est né en… ») : c'est lui qui parle, toujours à la première personne.
- Un objet sans caractère, qui récite des dates : sa vie se raconte avec son humeur.
- Une illustration qui cache son visage, ou posée sous y = 1400 (elle passe sous les sous-titres).
- Une humeur qui contredit la phrase (il rit en disant que ça brûle).
- Un fond lumineux, un halo ou des rayons derrière lui à chaque plan : ce qui le met en valeur, c'est la pièce, le cadrage et son jeu.
- Une marque, un logo, un personnage connu, ou un fait d'une seule source.
- Le même gros plan deux fois de suite : on ne voit plus que lui.
