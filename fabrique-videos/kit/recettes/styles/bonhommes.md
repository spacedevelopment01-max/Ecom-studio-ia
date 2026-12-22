# ✏️ Les explications en bonhommes et en mèmes (`bonhommes`)

Un bonhomme bâton très expressif explique un sujet avec humour, devant des schémas « dessinés à la main » qui se tracent à
l'écran, des bulles, des pictos et des mèmes dessinés. C'est le format d'explication qui retient le mieux : le cerveau suit
un personnage qui réagit, et le schéma qui se dessine en même temps que la voix montre exactement ce qui est dit.
Composants : `moteur/src/formats/bonhommes.tsx`. Exemple complet : `exemples/styles/bonhommes.tsx`.

## Écrire

- **Le sujet** : une question que tout le monde se pose (le corps, la nature, l'argent, la vie de tous les jours, une
  bizarrerie de l'histoire), avec une réponse vraie, vérifiée (`recettes/faits.md`), et assez concrète pour être dessinée.
  Une explication = un mécanisme (« ce muscle se contracte, alors… »), pas une liste de faits.
- **Le rythme** : une idée par phrase, une image par idée. Toutes les 1,5 à 2 s : un trait qui se dessine, une flèche, une
  bulle, un changement de pose ou d'humeur. Une relance toutes les 8 à 12 s (« mais là… », « le coupable ? »).
- **L'humour** : le bonhomme vit ce qu'on explique (il a peur, il est vexé, il triomphe) ; les organes, les objets, les
  pictos peuvent avoir un visage ; une métaphore juste (« un faux départ », « un videur de boîte de nuit ») vaut mieux
  qu'une blague plaquée. Un mème dessiné aux deux tiers de la vidéo relance l'attention.
- **La chute** : le détail le plus étonnant, gardé pour la fin, et une dernière phrase qui répond à la question du début.
- **Durée** : 25 à 45 s (`courte`) ; 45 à 75 s pour une explication en deux temps. Plus long, ça devient un cours.

## Le début

- **Image 0** : le bonhomme réagit déjà à la chose étonnante, dessinée à côté de lui (humeur `choc`, une onomatopée). Le titre (`titre` de `PlanBh`) pose la question en 3 à 7 mots, un mot surligné.
- **Première phrase** : la question que tout le monde se pose, avec le détail qui la rend bizarre, ou le fait étonnant dit en clair, **sans le mécanisme** (c'est lui, la réponse).
- **Juste après** : le mécanisme est annoncé (« ça tient à un seul muscle »), pas encore expliqué.
- **Leviers** : `toi`, `renversement`, `rire`. **Le piège** : une liste de faits sans mécanisme.

## Monter les plans (`import {PlanBh, Bonhomme, …} from '../formats'`)

- **`<PlanBh fond titre surligne zoom vers secousses>`** : le papier (`papier` crème à points, `cahier` à carreaux,
  `ardoise` craie, `kraft`, `nuit`, `rose` ligné, `plan` bleu d'architecte), le titre fixe en haut, la caméra qui respire.
  Les enfants sont en SVG, coordonnées 1080 × 1920. **Tout reste au-dessus de y = 1350** (sous-titres `bas` dessous).
  `zoom={[[0, 1], [0.2, 1.6]]}` + `vers={[x, y]}` = la caméra plonge sur un détail du schéma ; `secousses={[2.8]}` = un choc.
  Titre visible dès l'image 0 au premier plan : `titreDebut={-1}`.
- **`<Bonhomme x y s pose humeur tenue baguette parle entree debut flip regard rot graine>`** : pieds en (x, y), environ
  455 px de haut à `s` = 1. Poses : `repos`, `explique`, `montre` (avec `baguette`), `montre_bas`, `bras_leves`, `choc`,
  `pense`, `haussement`, `bras_croises`, `tete_mains`, `salut`, `poing`, `marche`, `court`, `saute`. Humeurs : `content`,
  `neutre`, `choc`, `triste`, `fache`, `malin`, `perdu`, `rire`, `blase`, `amoureux`, `ko`, `peur`.
  `pose={[[0, 'choc'], [0.9, 'explique']]}` (de même pour `humeur`, `x`, `y`, `s`) = il change pendant le plan.
  **Sa bouche suit la voix toute seule** (minutage.json) ; `parle={false}` pour un bonhomme qui écoute, ou
  `parle={[[0, 1.2], [3, 4]]}` pour une conversation à deux. `tenue` = {cheveux, chapeau, lunettes, noeud, couleur} :
  **garde la même tenue dans toutes les vidéos d'une chaîne** (c'est son personnage) ; un second personnage a une autre tenue.
- **Schémas** : `Trace` (n'importe quel chemin SVG qui se dessine, `remplir` pour le colorier après), `Fleche` (de → a,
  courbe), `NoteBh` (étiquette manuscrite qui s'écrit, avec flèche `vers`), `EntoureBh`, `BarreBh` (grande croix),
  `CocheBh`, `SouligneBh`, `CourbeBh` (une courbe sur deux axes), `BarresBh`. Importe `Trace` et `Fleche` de
  `'../formats/trait'` ; passe `filtre="crayon-bh"` pour l'effet crayon.
- **Bulles et sons écrits** : `BulleBh` (parole, ou `pensee`, texte qui s'écrit avec `ecrire={1.2}`), `OnomatopeeBh`
  (« HIC ! », « PAF », « BIP »).
- **Pictos dessinés** : `PictoBh nom` parmi coeur, cerveau, ampoule, horloge, reveil, loupe, eclair, goutte, etoile, soleil,
  nuage, maison, terre, telephone, livre, euro, argent, interrogation, exclamation, poumons, estomac, os, dent, microbe,
  fusee, arbre, cafe, lit, cadenas, pizza, feu, zzz, oeil, note, sablier, thermometre, batterie, pomme, verre, bulles, cible.
  Un dessin propre au sujet (des poumons avec un visage, un cœur qui bat) s'écrit dans `plans.tsx` avec `Trace` (voir
  l'exemple) : c'est souvent lui qui fait la vidéo.
- **Mèmes dessinés** (plein écran, chacun est un plan à lui seul) : `MemeDeuxCases` (« Ce que tu crois / La réalité »),
  `MemeCerveau` (le cerveau qui grandit, 3 ou 4 niveaux), `MemeReaction` (la tête en très gros, légende « QUAND… » en haut).
  Jamais une personne réelle ni un mème qui reprend une photo ou un personnage existant : tout est redessiné en bonhomme.

## Varier d'une vidéo à l'autre

Une chaîne entière peut vivre de ce format si chaque vidéo change au moins trois choses parmi : le papier (7 fonds), le
cadrage (le bonhomme à gauche, à droite, en très gros, tout petit au pied d'un schéma géant), le dessin vedette (un organe,
une machine, une carte, une courbe), le mème utilisé (ou aucun), la musique (`joyeuse`, `marche`, `nostalgie`) et la
structure (question → mécanisme → chute ; mythe → réalité ; « 3 raisons » ; deux bonhommes qui se disputent). Le
personnage, lui, reste le même : c'est lui qu'on reconnaît.

## Sous-titres

`"sousTitres": "bas"` (les grands sous-titres jaunes et blancs du kit). Rien d'important sous y = 1350.

## Pièges

- Un schéma qui ne correspond pas à la phrase dite : le trait doit se dessiner **pendant** que la voix dit la chose.
- Trop de texte à l'écran : une étiquette = 1 à 4 mots ; la voix dit le reste.
- Un plan sans mouvement : le bonhomme bouge toujours (gestes, clignements), mais il faut aussi un élément nouveau toutes
  les 1,5 à 2 s.
- Les éléments qui commencent à `debut={0}` au premier plan : à l'image 0, ils ne sont pas encore là. Pour la première
  image, utilise `debut={-0.5}` (déjà visible).
- Une blague qui se moque d'une personne réelle, d'un groupe ou d'une maladie grave : non.
- Un sujet médical : jamais de conseil de soin, seulement le mécanisme et « parles-en à un médecin » si c'est utile.
