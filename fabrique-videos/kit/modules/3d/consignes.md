# Nouveauté « Explications en 3D » (style `3d`)

L'utilisateur a acheté cette nouveauté : Clap peut faire des vidéos **« comment ça marche » en vraie 3D**, avec la lumière du
soleil, des ombres douces, de l'eau, une caméra qui vole autour de l'objet et une **vue en coupe** qui montre l'intérieur.
Exemple complet, à lire avant la première vidéo : `modules/3d/exemple-ecluse.tsx` (« Comment une écluse fait monter un
bateau », 45 s) et son `modules/3d/exemple-ecluse-config.json`. Les briques sont dans `moteur/src/modules/3d/index.tsx`.

## Quand proposer ce style

- Un **mécanisme** qu'on comprend mieux en le voyant bouger : une machine, un ouvrage (écluse, pont-levis, barrage, phare),
  un phénomène (marée, volcan, éclair), le corps (le cœur, l'oreille), un objet du quotidien (chasse d'eau, serrure,
  frigo), une invention ancienne.
- Pas pour une histoire avec des personnages qui parlent (c'est le dessin animé), ni pour un fait divers (images réelles).
- Le style `3d` s'ajoute aux 12 autres : il est proposé dans les idées et le plan **de temps en temps** (une vidéo sur 5
  ou 6 au plus, dans les catégories du compte qui s'y prêtent : science, « pourquoi », histoire, « le saviez-vous »).
  Si le compte a choisi ses styles et que `3d` n'y est pas, ne le propose pas.

## Écrire

- La logique d'écriture est celle d'une **explication** : l'accroche dit le résultat étonnant (« 300 tonnes montent de
  3 mètres sans pompe »), puis les étapes dans l'ordre, une par phrase, puis **la question que tout le monde se pose**
  aux deux tiers (« Mais pourquoi la porte ne cède pas ? »), et une chute qui boucle sur l'accroche.
- Des chiffres vrais et vérifiés (au moins 2 sources), arrondis comme on les dit. Des nombres en chiffres dans `texte.txt`.
- Durée conseillée : `courte` ou `moyenne` (30 à 60 s). Le calcul est long (voir plus bas) : jamais `longue`.

## Monter

1. **Un seul monde, piloté par le temps** : un composant `Monde` reçoit le temps de l'histoire (en secondes) et règle
   tout ce qui bouge (niveau d'eau, portes, bateau, flèches). Les temps viennent de `phrases.txt`.
2. **Un plan par phrase, ou presque**, et dans chaque plan **la caméra bouge** (`kf` : images clés de position, cible et
   champ ; `respire` pour un plan presque fixe). Varie les plans : survol d'ouverture, poursuite, vue de dessus (donne
   `haut` à la caméra), vue de côté en coupe. Une coupe franche entre deux plans donne le rythme.
3. **Une étape = une pastille** en haut (`Pastille`, avec son numéro), et des **cotes accrochées à la 3D** (`Etiquette` +
   `projeter` : « 3 m », « +1,9 m »). Les textes sont en HTML, jamais en texte 3D.
4. **La vue en coupe** explique le mieux : on retire le bord avant (terre, mur, arbres) et l'eau, un peu transparente,
   laisse voir l'objet. Elle se filme de côté, caméra basse, de loin (20 m et plus) avec un champ étroit. On y entre par
   un **fondu clair** (option `fondu` de `Plan3D` dans l'exemple), jamais en faisant disparaître le décor devant la caméra.
   Un fondu clair sert aussi à sauter dans le temps.
5. **La lumière** est déjà réglée dans `Scene3D` (soleil qui suit la caméra, lumière du ciel, brume, ciel dégradé).
   Matériaux mats, palette douce, aucune texture : c'est ce qui donne le rendu propre. Laisse les reflets éteints.
6. `config.json` : `"sousTitres": "bas"` et `"sousTitresTaille": "petit"` (petits sous-titres en bas, le mot dit en jaune) ;
   une musique douce ; quelques `clic` (une porte, une vanne) et un `ping` sur la révélation.
7. Aucune personne ni aucun visage : des objets, des machines, des décors.

## Les pièges (tous rencontrés)

- **Format vertical** : le champ horizontal est étroit. Filme **le long** de l'objet, de haut ou en biais : de côté, on ne
  voit presque rien.
- **Les murs cachent tout** : une écluse vide est une tranchée. Caméra haute, ou vue en coupe.
- Vue de dessus : donne `haut` à la caméra, sinon l'image tourne toute seule.
- L'eau ne doit pas écrire dans la profondeur, et sa surface ne doit pas être doublée (voir `Eau`).
- Les gouttes (`Gerbe`) font « coton » de près : garde-les à distance.
- Vue de haut, une coupe montre un bloc d'eau qui flotte : la coupe ne se regarde que de côté.

## Vérifier, et le temps de calcul

- `outils/rendu.py` passe tout seul le rendu logiciel (`--gl=swangle`) dès que `plans.tsx` importe `'../modules/3d'` :
  ça marche sur tous les ordinateurs, même sans carte graphique, mais c'est **lent : environ 14 secondes de calcul par
  seconde de vidéo** (une vidéo de 45 s : une dizaine de minutes ; une minute : environ un quart d'heure).
- **Vérifie d'abord avec le brouillon** (`python3 outils/rendu.py <dossier> --brouillon`) : une image toutes les 1,5 s,
  dans `controle.jpg` et ses suites, et la liste des textes coupés ou cachés. Corrige, puis revois seulement les moments
  touchés : `python3 outils/rendu.py <dossier> --images 2,9,19` (dans `<dossier>/images/`). Puis un seul rendu final.
- Ne lance jamais deux rendus 3D en même temps. Dans le mot de fin de `payer_voix`, dis à l'utilisateur que la
  vidéo en 3D prend une dizaine de minutes à fabriquer.
- Ensuite, comme toujours : `outils/verifier.py`, les planches image par image, et la relecture.

# Le style `corps3d` (🫀 « Ton corps en 3D »)

Une autre forme de cette nouveauté : **« Ce qui se passe dans ton corps si… »**. Un corps humain de verre, sans visage,
flotte dans un bleu profond ; ses organes s'allument l'un après l'autre et la caméra entre dedans pour montrer ce qui s'y
passe pendant une situation de tous les jours (retenir sa respiration, avoir froid, rougir, bâiller, monter un escalier…).
Exemple complet, à lire avant la première vidéo : `modules/3d/exemple-corps.tsx` (« Ce qui se passe dans ton corps quand
tu retiens ta respiration », 36 s) et `modules/3d/exemple-corps-config.json`. Les briques sont dans
`moteur/src/modules/3d/corps.tsx` (on les importe toujours par `'../modules/3d'`).

## Quand proposer ce style

- Sujets : `corps` d'abord, puis `pourquoi`, `science`, `savais`, `etsi`, `explique`, `records` quand le sujet se passe
  **dans le corps**. Une situation que chacun a vécue, un mécanisme vrai et étonnant, raconté dans l'ordre du temps.
- Pas pour une maladie, un accident, une drogue, un régime ou une opération : **règle du sujet `corps`, stricte** :
  jamais un conseil de santé (« fais ceci », « évite cela », « c'est bon pour… »), jamais rien qui fasse peur pour sa
  propre santé (pas de « tu risques… », pas de malaise, pas de lésion, pas de défi dangereux à essayer). On montre comment
  le corps marche, il s'en sort toujours bien. Les records et exploits se racontent comme des faits, jamais comme un
  exemple à suivre (« ne pas essayer » n'est pas nécessaire si rien n'y pousse).
- Si le compte a choisi ses styles et que `corps3d` n'y est pas, ne le propose pas ; sinon une vidéo sur 5 ou 6 au plus.

## Écrire

- Accroche : la situation au spectateur, à la deuxième personne, et une surprise qui ouvre la question (« Retiens ta
  respiration. Ton corps va craquer… et ce ne sera pas à cause de l'oxygène. »).
- Puis **les étapes dans l'ordre où elles arrivent dans le corps**, une par phrase, chacune sur **un organe** (c'est elle
  qui s'allume) ; la question que tout le monde se pose **aux deux tiers** ; un chiffre fort vérifié (un record, une
  vitesse, une quantité) ; une chute qui boucle sur l'accroche.
- Mots simples : « le gaz carbonique » plutôt que « la capnie », « un capteur au fond de ton cerveau » plutôt que « les
  chémorécepteurs du bulbe ». Le mot savant peut s'afficher sur une étiquette (« CO₂ »), jamais seul dans la voix.
- Faits vérifiés dans au moins 2 sources sérieuses (revues, universités, encyclopédies médicales) ; « environ » quand ça
  varie d'une personne à l'autre ; ce qui n'est pas sûr disparaît.
- Durée : `courte` (20 à 35 s), jamais `longue` (le calcul 3D est long). Ambiance de musique `science` (ou `reveuse`).

## Monter (les briques de `corps.tsx`)

1. **Tout se règle par le temps de l'histoire** : écris en haut de `plans.tsx` le tableau `T` des débuts de phrases
   (`phrases.txt`) et de petites fonctions du temps (ex. le CO₂ qui monte, le rythme du cœur, la rate qui se serre, le
   moment où l'on respire), puis un composant `Plan(debut, fin, camera, options)` comme dans l'exemple.
2. `SceneCorps` (fond bleu dégradé, lumière de studio, halo sombre sur les bords) contient `CorpsHumain` : la silhouette de
   verre, les vaisseaux (artères rouges, veines bleues), le cerveau, la moelle, les poumons (`gonfle`), le cœur qui bat
   (`bpm`), le diaphragme (`monte`), le ventre et la rate (`serre`), le capteur du cerveau (`capteur`). **`allume`** =
   l'organe de la phrase (`'cerveau'`, `'poumons'`, `'coeur'`, `'ventre'`, `'rate'` ou `'tout'`) : les autres deviennent
   des fantômes bleutés, ce qui guide l'œil sans rien couper.
3. Ce qui circule : `Flux` (des particules le long d'une courbe : l'air dans les poumons, le sang, le CO₂ qui monte par les
   carotides, les globules rouges), `Signal` (une impulsion nerveuse lumineuse avec sa traîne), `Halo` (une lueur qui se voit
   à travers les organes). Les chemins : `courbe([...points])`, `ORGANES` (positions en mètres : pieds à 0, tête à 1,75 ;
   la gauche de la personne est à +x, donc à droite de l'écran) et `ARTERES`.
4. Les textes sont en HTML : une **pastille par étape** en haut (numérotée), des **étiquettes accrochées à l'organe**
   (`Etiquette`, avec `dx` pour la décaler), une **jauge** (`Jauge`) pour ce qui monte ou descend, un **tracé du cœur**
   (`Ecg`) quand le rythme change, un compteur si la situation se compte (le chrono de l'apnée dans l'exemple).
5. **La caméra** : un plan par étape, et dans chaque plan la caméra bouge (lent travelling, petite orbite). Distances qui
   marchent en vertical : corps entier vers 2,5 à 3 m (cible à 1,3 m pour que la tête passe sous la pastille) ; poitrine
   1,2 à 1,9 m ; un organe 0,5 à 0,9 m ; le capteur du cerveau 0,5 à 0,6 m. Plus près, les organes deviennent flous et
   énormes. La rate et les reins se filment **de dos, en biais** (de face, le ventre les cache).
6. Changement d'étape : coupe franche ou court `fondu` **sombre** (0,25 à 0,3 s), jamais blanc.
7. `config.json` : `"sousTitres": "bas"`, `"sousTitresTaille": "petit"`, musique composée `science` à 0,12 avec `fort` sur
   la réponse à la question ; un seul bruitage par chose qu'on voit et qu'on entendrait (le cœur qui bat : situation
   `coeur`, posée avec `bruitages.json`), rien d'autre.
8. Jamais de visage, de peau, de sang qui coule ni de détail cru : le corps reste de verre, les organes restent propres.

## Les pièges (tous rencontrés)

- Fond trop noir : le corps disparaît. Garde le dégradé de `SceneCorps`.
- Un halo derrière un organe ne se voit pas : `Halo` se dessine par-dessus tout, c'est voulu.
- La pastille d'ouverture recouvre la tête si la caméra vise trop bas : vise vers 1,3 m.
- Trop de particules : elles font de la neige. Petites (`taille` 0,004 à 0,009), et seulement sur l'étape qui en parle.
- Calez chaque changement visible (respirer, le cœur qui repart) sur le **mot** qui le dit, avec les temps de mots de
  `minutage.json`.
- Vérification et temps de calcul : comme plus haut (environ 14 s de calcul par seconde, quelques images seules d'abord
  avec `--images`, puis un seul rendu).
