# 🧐 « Le pourquoi du quotidien » (`lepourquoi`)

Une chose que **tout le monde a, vit ou connaît** (la paupière qui saute toute seule, les doigts fripés dans le bain, le
petit trou du capuchon de stylo, le frisson en entendant une craie, le « déjà-vu », le hoquet) et que **presque personne ne
sait expliquer**. C'est une **leçon de choses** : on est là où la chose arrive pour de vrai (le bain, le lit, la cuisine), un
grand visage la vit, puis un **modèle ouvert en deux** posé sur la table montre ce qui se passe dedans. Un titre fixe en haut pose
la question de la première à la dernière image ; dessous, une bille roule de la question à la réponse. Tout est sculpté dans la
matière de la chaîne. Composants : `moteur/src/formats/quotidien.tsx` et `anatomie.tsx`. Exemple complet :
`exemples/styles/lepourquoi.tsx`.

## Choisir le sujet

- **Le spectateur doit se reconnaître dans la première seconde** : « ça m'est arrivé ce matin », « j'en ai un dans ma
  poche ». Une chose de son corps, de sa maison, de sa cuisine, de son téléphone, de la rue, de son animal. Jamais une
  curiosité lointaine (un animal rare, un pays) : c'est le rôle d'autres styles.
- **La réponse doit surprendre** : le sujet est bon seulement si la vraie raison n'est pas celle que tout le monde croit
  (« la peau boit l'eau » → non, ce sont les nerfs) ou si personne ne s'était jamais posé la question (le trou du
  capuchon). Une réponse évidente (« on bâille parce qu'on est fatigué ») ne fait pas une vidéo.
- Le sujet vient de la carte de la demande comme pour tous les styles (`recettes/demande.md`) : les « pourquoi » qui ont
  déjà cartonné, traités par un angle à la chaîne.

## Écrire

- **La vérité avant tout** : chaque fait vérifié dans au moins deux sources sérieuses (universités, revues scientifiques,
  encyclopédies, organismes officiels). Quand les chercheurs ne sont pas d'accord, on le dit simplement (« la piste la
  plus sérieuse », « les chercheurs pensent que… ») ; jamais une hypothèse présentée comme certaine. Jamais un chiffre sur
  les gens inventé (« 90 % des gens… ») : seule une vraie enquête publiée, rangée dans `faits`, le permet.
- **Pas de conseil de santé, jamais** (règle de `corps`, `psycho`) : on explique ce qui se passe, on ne dit jamais quoi
  prendre ni quoi faire pour se soigner, et on ne rassure ni n'inquiète sur un cas personnel. Pas de « remède ». Si le
  sujet touche au corps, une phrase neutre suffit (« si ça dure, c'est une question pour un médecin »), sans détail.
- **La structure** (20 à 35 s, `courte` ; 45 à 60 s pour un sujet à plusieurs causes) :
  1. **La question, déjà vécue**, puis le verrou (« Le début », ci-dessous).
  2. **Le nom** si la chose en a un (`GrosMot` : « LA MYOKYMIE ») : les gens adorent apprendre le vrai mot.
  3. **Ce qui se passe vraiment, étape par étape** (`Chaine` : 3 ou 4 étapes, chacune en 2 à 4 mots) : c'est le cœur de la
     vidéo. Clair d'abord : quelqu'un qui n'a jamais ouvert un livre de biologie comprend chaque étape.
  4. **Le détail fou** aux deux tiers (la relance la plus forte) : le fait que personne ne connaît (« un doigt dont le nerf
     est coupé ne se fripe pas »), montré de près (`LoupeQuotidien`).
  5. **La chute** : une réponse en une image (`Coche`) puis la question au spectateur (`FinQuotidien` : « Ça
     t'arrive aussi ? », « Tu le savais ? ») ; jamais « abonne-toi » (sauf série).
- **Raconter comme à un ami** : « et là », « sauf que », des questions au spectateur, des phrases courtes. Les relances
  de `recettes/ecriture.md` s'appliquent : chaque étiquette de partie (`Rubrique`) en est une, notée dans le story-board.

## Le début

- **Image 0** : le visage **vit déjà la chose** (l'œil qui saute, la main fripée), avec l'objet ou la scène à côté ; le titre fixe pose la question en 4 à 9 mots : pas d'autre gros texte, il la redirait.
- **Quand le sujet est un objet, on le voit en grand dès l'image 0 et pendant toute la première phrase** ; le décor d'époque, l'inventeur ou le chantier viennent après (vu en vrai : trois secondes de mine en 1870 avant de voir la poche du jean).
- **Première phrase** : la question au spectateur, tutoyé, sur ce qu'il a vécu (« Pourquoi ta paupière se met à trembler toute seule ? »).
- **Juste après** : ce que tout le monde croit, barré (« Tu crois que c'est la fatigue ? Pas seulement. »), ou « Ça a un nom. ».
- **Leviers** : `toi`, `curiosite`, `renversement`, `alerte` (jamais sur le corps : seulement les objets et la maison). **Le piège** : une définition savante, ou une réponse évidente.

## Monter les plans (`import {PlanQuotidien, Rubrique, Tete, …} from '../formats'`)

- **`<PlanQuotidien titre debut decor? cadrage? vers? palette?>`** sur chaque plan. `titre` : **le même sur tous les plans** (la
  question, 4 à 9 mots) ; `debut` = le début du plan en secondes dans la vidéo (la bille avance alors juste). **`decor` = la pièce où
  la chose arrive vraiment**, avec sa table : `cuisine`, `salle_de_bain`, `chambre`, `salon`, `bureau`, `placard`, `frigo`, `classe`
  (la leçon), `magasin`, `jardin`, `atelier`, `pluie` (à la fenêtre), `piscine`, `baignoire`, `douche` (la baignoire, l'eau qui coule),
  `plage` ; sans `decor`, un plateau aux couleurs de la chaîne. Deux ou
  trois pièces par vidéo, jamais une au hasard. `cadrage` = la caméra s'approche (`[[0, 1], [2.6, 1.12]]`) vers le point `vers` ([x, y]).
- **Zones** : titre 194-360, étiquette de partie 394-465, scène 480-1330, sous-titres en bas (`"sousTitres": "bas"`). Ce qui est posé
  sur la table a son pied à **1326** ; quelqu'un passe derrière elle tout seul.
- **La chose se VOIT, elle ne se remplace pas par un émoji.** Par vidéo : la **scène vécue** (la main levée du bain) et **le mécanisme
  ouvert en deux**, qui bouge pour de vrai. Prends d'abord **les modèles prêts**, dans `<DessinQuotidien>` (la toile SVG 1080 × 1920) :

| Modèle | Ce qu'il montre, avec un chiffre de 0 à 1 calé sur la voix |
|---|---|
| `<PeauCoupe>` | la peau et ses poils : `poil` (chair de poule), `sueur`, `rouge`, `serre` (les vaisseaux), `signal` |
| `<DoigtCoupe>` | le doigt : `serre`, `plisse`, `signal`, `descend` (l'ordre redescend), `coupe` (le nerf coupé) |
| `<MainOuverte>` | la main, paume vers nous : `plis`, `sueur`, `rouge`, `froid`, `fourmis` ; `pied={false}` : la main de quelqu'un |
| `<OeilCoupe>` | l'œil : `pupille`, `lumiere`, `larme`, `ferme`, `ombres` (les petites taches qui flottent), `signal` |
| `<TeteCoupe>` | la tête de profil : `air`, `parBouche`, `mange`, `bouche`, `froid`, `reflechit`, `signal` avec `de` (`nez`, `palais`, `oreille`, `oeil`, `gorge`) |
| `<BusteCoupe>` | poumons, cœur, diaphragme, ventre : `souffle`, `hoquet`, `coeur` (sa vitesse), `gargouille`, `signal` |
| `<OreilleCoupe>` | l'oreille : `son`, `pression`, `trompe` (elle se débouche), `cire`, `signal` |
| `<MuscleNerf>` | le muscle et son nerf : `contracte`, `tremble`, `signal`, `rafale`, `ecrase` (les fourmis) |
| `<Articulation>` | le doigt qui craque : `tire`, `bulle`, `plie` |

  Tous prennent `x y s r peau` et `pied` (la hauteur de la table ; `false` : sans socle). Un chiffre se fait monter avec
  `const entre = (t, a, d = 0.8) => doux((t - a) / d)`. À relier entre eux : `<Message d k>` (une bille court le long d'un nerf),
  `<Courant d>` (l'air, le sang), `<Goutte x y r k>`, `<Socle x haut>`.
- **Un dessin à toi** quand aucun modèle ne convient (le capuchon du stylo ouvert en deux) : des formes rondes, une couleur unie par
  forme, un détail qui dit tout de suite ce que c'est ; le sculpteur leur donne leur volume. Un trait gravé : `data-argile="creux"` ;
  du verre : `"verre"` ; un texte net : `"plat"`. **Quelqu'un ou quelque chose dans l'eau** : `<EauPate y={1180} autour={[[540, 420]]} />`
  (`import {EauPate} from '../decors-pate'`), écrit après lui : elle bouge toute seule (`y` son niveau, `autour` [[son x, sa largeur]], `calme`, `c`) ;
  jamais un grand aplat bleu. Anime avec `transform`. Jamais de `mask` ni de `<use>`. Un objet qui
  existe en émoji est un vrai objet 3D : `python3 outils/objets.py --chercher "<mot>" "<mot>" --style lepourquoi` donne la ligne à écrire.
- **Pas de halo, de rayons ni de lueur par habitude** derrière les choses : la lumière est celle de la pièce.
- **`<Tete humeur effet geste peau cheveux coiffure barbe lunettes habit regard x y s>`** : le grand visage qui vit la chose. Les humeurs
  et les gestes changent pendant le plan : `humeur={[[0, 'surpris'], [1.4, 'ravi']]}`. Humeurs : `neutre`, `sourire`, `surpris`, `inquiet`,
  `fatigue`, `ravi`, `grimace`, `degoute`, `dort`. Effets : `tic` (l'œil droit saute), `baille`, `hoquet`, `eternue`, `pleure`, `rougit`, `frisson`,
  `sueur`, `eclairs` (ça pique), `zzz`, `question`, `idee`. Gestes : `table`, `joues`, `menton`, `bouche`, `montre`, `gratte`. Coiffures : `boucles`, `meche`,
  `courts`, `longs`, `chignon`, `afro`, `chauve`. `habit="nu"` dans l'eau ou au lit. Seul, il se pose vers `y={820} s={1.1}` ; avec quelque chose à
  côté, `x={290} s={0.95}`. **Le même visage dans toute la vidéo**, un autre à la vidéo suivante.
- **`<Rubrique texte ton t0>`** : l'étiquette de la partie, pendue au titre (`ton` : `clair` pour ce qu'on vit, `alerte` pour ce qu'on croit à
  tort ou le détail fou, `vif` pour la vraie raison, `ok` pour la bonne nouvelle). 2 à 4 mots. Une par plan. Avec `x` et `y` : une plaque libre
  (« Nerf coupé » sous un modèle).
- **`<Etapes etapes>`** : la légende du mécanisme, une fiche posée devant le modèle, une étape à la fois avec son numéro ([temps, 2 à 5 mots]),
  pile sur le mot de la voix, en même temps que le modèle change.
- **`<Icone e x y taille effet pose>`** : un objet en grand, qui flotte ou posé sur la table (`pose`) ; effets `pulse`, `eclairs`, `tourne`, `zzz`.
- **`<Tuiles items colonnes>`** : des casiers qui se remplissent au moment où la voix le dit ([temps, émoji ou dessin, 2 à 4 mots]) ; 4 au
  plus en 2 colonnes, 6 en 3. Un casier vide se voit et donne envie de la suite. À la place de l'émoji, un petit dessin à toi dans un carré de
  -100 à 100 (`<Pneu />` dans l'exemple) quand l'émoji montre autre chose. Le premier à 0.
- **`<Chaine etapes>`** : ce qui se passe, dans l'ordre : une bille roule d'une plaque à la suivante et la déclenche ; la dernière (le
  résultat qu'on voit) est en couleur vive. Elle **résume** le mécanisme après l'avoir montré ; elle ne le remplace jamais.
- **`<LoupeQuotidien x y r vers legende fond>`** : une vraie loupe, posée sur la chose, avec le détail en grand dessous (`children` : ton dessin
  centré en 0, 0, ou un émoji `e`). `vers` : un fil la relie à une chose plus loin.
- **`<GrosMot>`** (le nom savant, un chiffre court), **`<Coche ok>`** (le tampon vrai ou faux), **`<FinQuotidien question sous tete devant>`**.
- **La fin revient au lieu du début** (le même bain, la même main) avec `<FinQuotidien>` : la vidéo reboucle.

## Rythme

Quelque chose de nouveau toutes les 1,5 à 2 s : une tuile, une étape de la chaîne, une étiquette, la loupe, l'effet du
visage. Un plan par partie (3 à 5 s), jamais le même plan plus de 5 s.

## Sous-titres

`"sousTitres": "bas"` (les mots importants ressortent dans la couleur vive de la chaîne).

## Pièges

- Une hypothèse dite comme un fait, une explication « qu'on lit partout » mais fausse : vérifie dans deux sources sérieuses.
- Une phrase sur ce que font les gens (« presque plus personne n'en porte ») sans enquête : c'est un chiffre inventé, déguisé. Dis ce que le spectateur voit chez lui.
- Un conseil de santé, un remède, un « ce n'est pas grave » sur un symptôme : interdit.
- Un sujet que personne ne vit (une maladie rare, un objet de collection) : ce n'est pas ce style.
- Le visage partout et rien d'autre : il ouvre et il ferme la vidéo ; au milieu, ce sont les modèles et la chaîne des causes
  qui expliquent.
- Un titre qui change d'un plan à l'autre : c'est toujours la même question, du début à la fin.
