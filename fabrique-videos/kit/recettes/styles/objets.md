# 🗣 Les objets qui parlent (`objets`)

Un objet du quotidien (le grille-pain, la chaussette, la brosse à dents, le réveil…) **raconte sa propre vie, à la première
personne**, avec du caractère et de l'humour, et glisse 3 ou 4 faits vrais et étonnants sur lui. On le voit en grand dans
le décor où il vit (la cuisine, la salle de bain, la table de nuit) : il a un visage vivant (ses yeux clignent et regardent,
ses sourcils bougent, sa bouche suit la voix toute seule), des humeurs et des mouvements. Ce qui illustre les faits apparaît
autour de lui : un souvenir sépia dessiné, une pancarte, une date qui compte, un tampon, des émojis, une étiquette.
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

## Monter les plans (`import {PlanObjet, SouvenirObjet, PancarteObjet, ChiffreObjet, TamponObjet, EmojisObjet, EtiquetteObjet, FumeeObjet, FeuObjet, OBJETS} from '../formats'`)

- **`<PlanObjet objet decor humeur mouvement regard action variante x taille cadrage titre accent derriere>`**, un plan par
  phrase ou presque :
  - `objet` : un objet prêt (`grille_pain`, `chaussette`, `brosse_a_dents`, `ampoule`, `reveil`, `parapluie`, `tasse`) ou
    **un objet que tu dessines** (voir plus bas). Le même objet dans toute la vidéo.
  - `decor` : `cuisine`, `salle_de_bain`, `chambre` (la nuit, sur la table de nuit), `salon`, `bureau`, `placard` (le fond
    du tiroir, une ampoule au plafond), `pluie` (dehors, la nuit), `studio` (un fond uni de la couleur `couleur`, pour une
    réplique forte). Celui où il vit vraiment ; au plus deux par vidéo (`studio` pour la chute ou le moment fort).
  - `humeur` : `neutre`, `content`, `rire` (les yeux plissés), `choc` (la bouche en O), `fatigue`, `vexe`, `colere`,
    `malicieux` ; une valeur ou des clés `[[temps, humeur], …]` calées sur `phrases.txt` : **elle suit ce qu'il dit**
    (vexé sur la plainte, choqué sur le fait fou, rieur sur la chute).
  - `mouvement` : `repos`, `rebond` (il sautille, content), `penche` (il se balance, il réfléchit), `tremble` (la colère, la
    peur), `saute` (un saut au moment où la clé commence : une surprise, une victoire), `fier`, `danse`. Il respire et rebondit
    un peu quand il parle, tout seul.
  - `regard` : -1 (il regarde à gauche) à 1 (à droite) ; **il regarde ce qui apparaît** à côté de lui (le souvenir, la
    pancarte), puis revient vers le spectateur (0).
  - `action` (0 à 1, ou des clés) : ce que fait l'objet. Grille-pain : 0 = il grille, 1 = les tartines ont sauté ;
    ampoule : allumée ; réveil : il sonne ; brosse à dents : la mousse ; tasse : la vapeur ; parapluie : 1 = fermé.
    `variante` : `brule` (grille-pain), `trou` (chaussette), `retourne` (parapluie).
  - `x` : 540 au milieu ; **300 ou 780 pour laisser la place à une illustration** de l'autre côté, avec `taille` 0.75 à 0.85.
    `cadrage` : 1 (plan large) à 1.8 (gros plan sur son visage) ; un gros plan, avec une clé, pour une réaction forte.
  - `titre` (le premier plan seulement, `accent` = les mots en rouge) : ce que la vidéo promet (« Ton grille-pain a des
    choses à te dire »). Il est là dès l'image 0.
- **Les illustrations** (enfants de `PlanObjet`, en coordonnées de l'écran 1080 × 1920 ; la scène va de y = 340 à 1360,
  **jamais sous 1400** : c'est la place des sous-titres) :
  - `SouvenirObjet` : une photo sépia dessinée (ses enfants sont du SVG dans 600 × 440 : `FeuObjet`, ou tes propres dessins),
    avec sa `legende` (« Avant moi… », « 1893 »). Pour ce qui s'est passé avant, ou ailleurs.
  - `ChiffreObjet` : une date (`annee`) ou un nombre qui compte, avec sa `legende`. Il défile un demi-instant avant de
    s'arrêter : fais-le partir **au début** de la phrase qui le dit (`debut` 0.1), pour que le bon nombre soit à l'écran
    quand la voix le prononce.
  - `PancarteObjet` : un grand post-it de 1 à 3 lignes courtes (`accent` = l'index de la ligne en rouge).
  - `TamponObjet` : un mot qui s'écrase (« CANULAR ! », « FAUX », « VRAI »).
  - `EmojisObjet` : quelques émojis posés dans la scène, qui arrivent l'un après l'autre.
  - `EtiquetteObjet` : un mot et une flèche qui montre une partie de l'objet (« le ressort »).
  - `FumeeObjet` : de la fumée qui monte (le pain qui brûle, la tasse brûlante).
  Une illustration par plan, posée **là où l'objet n'est pas** ; elle apparaît quand la voix en parle (`debut`, d'après
  `phrases.txt`).
- `config.json` : `"sousTitres": "aucun"` (le format dessine les siens, dans une pastille blanche, le mot dit en rouge) ;
  une musique composée qui va avec son caractère (`comique` pour un râleur, `joyeuse`, `nostalgie`…), au volume 0,12 à 0,15.

## Dessiner un nouvel objet

Quand l'objet n'est pas dans la liste, dessine-le dans `plans.tsx` comme un `DessinObjet` :
`const Sac: DessinObjet = {hauteur, largeur, visage: {x, y, taille, ecart}, paupiere: '<sa couleur>', dessin: ({t, action, variante, id}) => <g>…</g>}`,
puis `objet={Sac}`.
- **L'origine est au sol, sous son centre** : y négatif vers le haut (un objet de 500 de haut va de y = -500 à 0), environ
  400 à 800 de haut, 300 à 600 de large.
- Le niveau des objets prêts : **un contour sombre épais** (`#2a1d1a`, 7 à 9), **un dégradé** (clair en haut à gauche,
  foncé en bas à droite), **un reflet blanc** léger, deux ou trois couleurs franches, des détails qui disent l'objet (les
  fentes et la manette du grille-pain, les rayures et le talon de la chaussette). Les identifiants des dégradés commencent
  par `id` (`id={`${id}xx`}`), sinon deux objets se mélangent.
- **Le visage se pose sur la plus grande surface plate** de l'objet (`visage.y` au milieu de cette surface, `taille` 0.7 à
  1.1 selon sa largeur) ; `paupiere` = la couleur de l'objet autour des yeux (elle sert au clignement).
- Ce qu'il fait (`action`) se dessine avec la valeur de 0 à 1 (une porte qui s'ouvre, une lumière qui s'allume) ; `t` (en
  secondes) pour ce qui bouge tout seul (vapeur, flammes, ondes).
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
- Une marque, un logo, un personnage connu, ou un fait d'une seule source.
- Le même gros plan deux fois de suite : on ne voit plus que lui.
