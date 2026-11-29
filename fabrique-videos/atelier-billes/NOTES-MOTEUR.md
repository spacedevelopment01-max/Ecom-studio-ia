# Moteur « billes musicales » 3D (Blender piloté par Python)

Aucune dépense : aucun service payant, aucun enregistrement. La musique part d'un MIDI, le son est calculé (numpy),
le parcours est calculé à partir de la musique, Blender (Cycles) fait l'image.

## Architecture (`moteur/`)

| Fichier | Rôle | A besoin de |
|---|---|---|
| `midi.py` | lecture / écriture MIDI maison (formats 0 et 1, carte des tempos). `mido` n'est pas nécessaire. | rien |
| `partitions.py` | fabrique un MIDI d'essai depuis une partition écrite note par note (« Shape of You » : riff, accords, basse) | rien |
| `musique.py` | **timeline déterministe** : instant, note, fréquence, vélocité, durée ; un contact par attaque de la mélodie ; les notes des autres pistes attaquées au même instant forment l'accord de ce contact | rien |
| `instruments.py` | 8 instruments en synthèse modale (glockenspiel, xylophone, boîte à musique, marimba, cloches, piano, kalimba, métal), chacun avec attaque, résonance, volume, envoi de réverbération ; réverbération maison (premières réflexions + queue de bruit) ; limiteur ; mesure LUFS (BS.1770 réécrite, identique à ffmpeg au centième) | numpy |
| `parcours.py` | **le parcours, calculé depuis la musique** (voir plus bas) → `plan.json` | numpy |
| `univers.py` | les 4 directions artistiques (matières, fond, lumières, caméra, couleurs, instrument) et les réglages « aperçu » / « final » | rien |
| `scene_blender.py` | construit la scène 3D depuis `plan.json`, l'anime, règle Cycles et le compositeur (éclat lumineux), rend les images ; sait aussi assembler le MP4 avec le son **dans Blender** (`--assembler`) | Blender 3.6 → 5.x |
| `fabriquer.py` | chef d'orchestre : MIDI → timeline → son → parcours → images → MP4 | numpy, ffmpeg (ici) |
| `verifier.py` | contrôles : synchronisation, allumage, volume → `synchro.txt` | numpy, bpy |
| `planche.py` | planche de comparaison référence / essai | PIL, ffmpeg |
| `emballer_windows.py` | fabrique `paquet-windows/` et `clap-billes-rendu.zip` | numpy |
| `dessin.py` | dessin 2D de contrôle d'un plan (mise au point) | PIL |

### Le parcours, à partir de la musique
- Chaque note de la mélodie = un contact. L'objet est posé **là où la bille sera à l'instant de la note**, et orienté
  pour que la loi du rebond donne exactement la trajectoire voulue vers la note suivante :
  `v_après = v_avant − (1+e)(v_avant·n)n`, donc `n = (v_après − v_avant)/|…|` ; le rebond n'est accepté que si le
  coefficient de restitution `e` est entre 0,35 et 0,92 (crédible) et si l'objet est posé dans un sens possible.
- Entre deux contacts : vraie parabole sous gravité, ou roulement sur une piste (accélération `5/7·g·sin(pente)` d'une
  sphère pleine qui roule sans glisser, plus une petite traînée). À l'atterrissage sur une piste, la vitesse normale est
  perdue et 22 % de la vitesse tangentielle passe en rotation (ordre de grandeur physique pour une sphère pleine).
- Pistes dimensionnées **à rebours** : la longueur de la partie souple est choisie (balayage) pour que la bille sorte
  sur la remontée finale au bon moment ; les repères musicaux (traverses du rail, plaques du clavier, liserés des
  plateformes, bagues des tubes) sont posés où la bille passe à l'instant de chaque note.
- Notes serrées → obstacles serrés ; mécanismes par univers : rebonds en zigzag, descente entre deux colonnes,
  rail doré incurvé, clavier horizontal, plateforme incurvée, tubes (droit, vague, U, serpentin).
- Une **graine** pilote tous les choix (deux clients n'ont jamais le même parcours) ; une recherche avec retour arrière
  vérifie qu'aucun objet ne coupe la trajectoire de la bille (et que les objets ne se chevauchent pas).
- Rotation de la bille : `ω = (n × v)/r` en roulement ; au rebond, elle se rapproche de la valeur imposée par le contact.
- Contacts : l'instant du contact physique est l'instant exact de la note (écart mesuré : voir `synchro.txt`).

### La scène
- Bibliothèque : billes noire, noire brillante, chromée à facettes, multicolore (facettes) ; capsule musicale (cylindre
  ouvert, bourrelets arrondis, bandes lumineuses, fixation) ; plaque musicale (avec bras et pivot) ; touche ; rail
  double doré avec poteaux et traverses ; plateforme incurvée épaisse avec rebords ; tubes transparents (droit, U, S,
  serpentin, vague) avec bagues ; filet grillagé ; particules (flocons blancs, éclats sombres) ; mur de fond.
- Allumage : chaque élément porte un attribut « allume » animé : **0 jusqu'à l'image précédant son contact**, éclair à
  l'image du contact, puis il **reste allumé**. Les tubes s'allument à l'entrée de la bille et seulement derrière elle.
  Réaction mécanique des plaques (petite oscillation amortie). Lumières colorées des éléments (univers 1 et 3) éteintes
  avant le contact. Halo de la bille (lumière dans la bille) qui change de couleur à chaque contact (univers 1).
- Caméra : presque frontale avec perspective (tangage 5° à 30° selon l'univers), suivi amorti sans retard (lissage
  aller-retour), zone morte qui garde la bille près du centre, aucun changement de plan.
- Rendu : Cycles, débruitage, éclat lumineux par le compositeur (nœud Glare, « Bloom » ou « Fog Glow » selon la
  version), occlusion et ombres naturelles du lancer de rayons, AgX (Filmic avant 4.0), flou de profondeur léger (univers 1).

## Lancer un rendu (ici)
```
cd atelier-marble/moteur
python3 fabriquer.py --midi ../musiques/shape-of-you.mid --univers 1 --graine 1 --sortie ../essais/u1 --duree 10 --qualite apercu
# options : --instrument marimba|glockenspiel|… --transposition N --octave N --tempo 1.0 --gravite 1.0 --vitesse 1.0
#           --qualite final  (1080 x 1920, 96 échantillons, carte NVIDIA OptiX > CUDA > processeur)
#           --images 30,120,240 (seulement quelques images)  --sans-rendu (son + plan seulement)
#           --blender "C:\…\blender.exe" pour utiliser un Blender installé au lieu du module bpy
python3 verifier.py ../essais/u1 --duree 10 --video ../essais/univers1.mp4
```
Blender seul (sur n'importe quel ordinateur) :
```
blender -b -P moteur/scene_blender.py -- --plan plan.json --qualite final --sortie images
blender -b -P moteur/scene_blender.py -- --assembler --sortie images --son son.wav --video rendu.mp4 --fps 30
```

## Règle du propriétaire (29 novembre) : chaque note est un rebond
- Chaque note de la mélodie est un **rebond** de la bille sur un élément frappé (touche, plaque, capsule). Aucune note
  ne sonne dans un tube, sur une rampe ou en roulant (le clavier roulant et les repères sur pistes sont retirés).
- Les passages (tube, rail, plateforme) ne servent que dans les **blancs** : deux notes séparées d'au moins
  **0,70 s** (`ECART_MIN` dans `parcours.py`). La bille entre 0,14 à 0,22 s après le rebond et ressort 0,15 à 0,26 s
  avant la note suivante. S'il n'y a pas de blanc assez long, il n'y a que des rebonds.
- La musique n'est jamais modifiée : le MIDI fait foi (seul un silence constant de 0,5 s est ajouté avant la première note).
- `regles.py` vérifie automatiquement (a) notes jouées = notes du MIDI (nombre, instants, écart nul), (b) chaque note =
  un rebond frappé, (c) aucun passage sur l'instant d'une note. `fabriquer.py` et le paquet **refusent le rendu** si une
  règle échoue. Le résultat est écrit dans le fichier de synchro.
- Morceaux d'essai : « Shape of You » (aucun blanc de 0,70 s : que des rebonds) et « Seven Nation Army » (riff écrit
  de mémoire, sûr ; les deux blanches laissent des blancs de 0,97 s : 7 passages en tube sur 10 s).

## Règle de choix d'univers
L'univers 3 (tubes) ne convient qu'aux morceaux qui ont des blancs : au moins un blanc de 0,70 s ou plus toutes les
4 s en moyenne (`parcours.choisir_univers`, `TUBES_PAR_SECONDE_MIN`). Sinon le moteur prend un univers à plaques ou à
capsules (1 par défaut) et l'écrit. Appliqué dans `fabriquer.py` et `lancer_apercus.py`. Dans le paquet d'aperçus :
« Shape of You » en univers 1 (aucun blanc), « Seven Nation Army » en univers 3 (7 blancs en 10 s).

## Règle permanente du propriétaire : aucun élément décoratif
AUCUN élément décoratif qui ressemble à un élément du parcours. Un tube n'existe que si la bille passe dedans ; une
touche (plaque, capsule) n'existe que si la bille la frappe ; pas de filet, rail ni support factice. Une image ne se
remplit jamais avec des objets factices : seulement avec les éléments à venir du vrai parcours (qui apparaissent en
bas), la brume colorée, les halos laissés par les éléments allumés et les lueurs douces du fond. (Les filets des
univers 2 et 4, jamais touchés par la bille, sont désactivés pour la même raison.)

## Univers 3 : le fond est un mur (comme dans les 4 références)
Dans les références, le fond est un mur plat et mat, tout près derrière le parcours, sans lumière à lui : il reçoit la
lumière de la bille et des éléments allumés, avec leurs ombres. Réglage actuel de l'univers 3 :
- mur mat foncé, légèrement texturé (plâtre), à 0,36 m derrière la bille ; supports des touches et des tubes jusqu'au mur ;
- seules sources de lumière : la petite lumière douce de la bille (6 W) et chaque élément allumé (lumière de sa couleur
  juste devant lui, éteinte jusqu'au contact, puis qui reste à 40 %) ; elles projettent sur le mur les ombres des
  touches, des socles, des supports et des tubes ;
- aucune lueur posée au hasard, aucune brume ; une lumière d'ensemble très faible (1,2 W) garde les touches pas encore
  frappées visibles en silhouette ;
- touches gris foncé brillant à bords biseautés sur socle ; allumées, couleurs franches (vert, rouge, jaune, bleu,
  rose, violet, orange, turquoise) avec une émission modérée qui ne vire pas au blanc (rendu « AgX - Punchy ») ;
- bille en petite boule disco : taches de couleurs vives sur fond blanc, vernie, peu de lumière propre.
Taille des aperçus : 540 x 960, voulue pour un aperçu rapide. Ligne qui la fixe : `moteur/univers.py`, entrée
`'apercu'` de `QUALITES` ; le paquet prend « apercu » par défaut (`lancer_apercus.py`, ligne `qual = …`) ;
`-- --qualite final` donne 1080 x 1920.

## Sur l'ordinateur du propriétaire (Windows, NVIDIA GeForce GTX)
- Paquet `clap-billes-rendu.zip` (53 Ko) : décompresser n'importe où (espaces acceptés, par exemple
  `D:\Documents\Videos tiktok\Clap shorts`), double-cliquer sur `Lancer les apercus.bat`. Il fait, en un seul
  lancement, les deux aperçus de 10 s de l'univers 3 : calculs (musique, son, parcours) avec le Python intégré à
  Blender, vérifications AVANT tout rendu (arrêt avec un message en français en cas d'échec), 2 x 300 images en
  aperçu, puis les deux MP4 avec le son par le FFmpeg intégré à Blender. Sorties dans `rendus\` :
  `univers1-shape-of-you.mp4`, `univers3-seven-nation-army.mp4`, `*-synchro.txt`, `ETAT.txt`.
- Le .bat trouve Blender seul (`C:\Program Files\Blender Foundation\Blender *\blender.exe`, la plus récente, puis le
  PATH, puis Steam) et affiche sa version. Carte graphique : OptiX essayé d'abord par une petite image d'essai ; s'il
  échoue (possible sur une GTX, sans cœurs RT), CUDA ; sinon le processeur. La fenêtre dit ce qui a été choisi.
- Commande exacte lancée par le .bat :
  `"C:\Program Files\Blender Foundation\Blender 4.x\blender.exe" --factory-startup -b -P "D:\Documents\Videos tiktok\Clap shorts\clap-billes-rendu\moteur\lancer_apercus.py"`
- À installer : rien d'autre que Blender (3.6 ou plus récent ; testé ici avec 5.3 seulement) et un pilote NVIDIA
  récent. Ni ffmpeg, ni Python, ni CUDA Toolkit.
- Vérifié ici (Linux, module bpy 5.3) : le paquet décompressé dans un dossier avec des espaces, calculs et vérifications
  complets (9 s), assemblage MP4 H.264 + AAC dans Blender, arrêt propre avec message en cas de règle non respectée.
  Pas vérifié : le .bat sous Windows, OptiX/CUDA sur une GTX, Blender 3.6 à 4.x.

## Temps de rendu mesurés ici (processeur, 4 cœurs partagés avec un autre programme qui en prenait environ 2)
- Aperçu (540 x 960, 10 échantillons, débruitage) : univers 1 (première version) 3,3 s par image ; univers 2 8,7 s ;
  univers 3 (première version) 9,2 s. Univers 4 : non rendu (rendus arrêtés sur consigne).
- Final (1080 x 1920, 96 échantillons) : **pas encore mesuré** (rendus arrêtés sur consigne). Estimation : environ 30 à
  40 fois l'aperçu, soit 2 à 6 minutes par image ici au processeur. [À compléter : mesure réelle.]
- Sur une GTX : [À compléter : à mesurer chez le propriétaire ; le .bat affiche le temps de chaque image.]

## Écarts qui restent avec les références (dit honnêtement)
Synchronisation, mesurée sur les essais rendus (univers 1 v1, 2, 3 v1) : écart contact / note au plus 0,009 image
(0,3 ms), attaque du son au plus 1,5 ms de la note, aucun élément allumé avant son contact, son à -14,0 LUFS, pic réel
entre -5,1 et -2,4 dBTP (aucune saturation). Détail : `essais/univers<N>-synchro.txt`.

- Univers 1 : première version trop « néon » (plaques vues par la tranche, bas de l'image noir). Corrigé dans le code
  (plaques de face avec bras et pivot, projecteur coloré par plaque = cône + longue ombre sur le fond, halo de la
  bille plus serré, caméra frontale, bille au centre) et vérifié sur 6 images fixes, **pas encore rendu en vidéo**.
  Reste : fond moins multicolore que la référence ; rail doré moins lumineux ; série horizontale encore en barre.
- Univers 2 : capsules ouvertes à bourrelets, colonnes, plateformes, filets : proche dans l'idée. Reste : couleurs des
  capsules allumées trop pâles (bleu clair au lieu de bleu profond), colonnes moins denses (2 notes/s ici contre bien
  plus dans la référence), plateformes moins massives, pas de grandes ombres hexagonales des filets.
- Univers 3 : refusé par le propriétaire sur la première version (bille blanche unie, bille trop souvent hors des
  tubes, tubes trop opaques, touches invisibles). Corrections préparées dans le code, **non rendues** : facettes
  multicolores plus fines, parois presque incolores (15 % de teinte) avec contours lumineux, plus de temps dans les
  tubes (7,5 s sur 10 au lieu de 5,7), tubes plus gros et plus courbés, touches de face plus grandes sur socle noir,
  cadrage plus serré, bille au centre.
- Univers 4 : seulement des images fixes d'essai (pas de vidéo). Reste : capsules allumées trop pâles, fond trop clair
  près de la bille, flocons plus discrets que dans la référence.
- Partout : le rythme de « Shape of You » (environ 2 notes par seconde) donne des parcours plus aérés que les
  références ; la compatibilité Blender 3.6 à 4.x est écrite (noms testés) mais **seul Blender 5.3 a été essayé**.
