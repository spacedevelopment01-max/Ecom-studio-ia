# « Mondes étranges » dans Blender — notes d'essai (v3)

Rendu dans **Blender** (Cycles), avec **un corps vu de l'intérieur** : avant-bras et mains gantées, manches de veste,
jambes en pantalon sombre, chaussures de course. Tout est calculé par le code : aucun modèle téléchargé, aucun service
payant, **aucun bruit de pas**.

Deux parcours :
- **le parcours d'obstacles de nuit** (par défaut, `prep/parcours.py`), refait d'après la vidéo de référence du
  propriétaire (« il ne fait pas que sauter, c'est vraiment un parcours avec plusieurs obstacles ») : un seul plan,
  un obstacle différent toutes les 2 à 3 s, jamais deux fois le même de suite, course sur le mur trois fois. Labyrinthe de
  béton brutaliste la nuit, ciel sombre, brume rosée au loin, béton jaune-vert, appliques jaunes, objectif très grand
  angle (98° de champ vertical, jusqu'à 112° à pleine vitesse), flou de mouvement fort. Notre décor, pas une copie.
  Graine 7 : poutre étroite (0–2,6 s) → course sur le mur n° 1 (2,6 s) → porte grillagée et couloir étroit (4,5 s) →
  glissade sous une poutre basse (5,8 s) → saut de bloc en bloc, virage serré (6,5 s) → course sur le mur n° 2 (8,2 s)
  → poutre de biais qui monte (9,9 s) → saut trop court, mains au rebord, on remonte (12 s) → rampe qui descend, couloir
  sombre d'une tour (15–19 s) → glissade n° 2 (19,6 s) → course sur le mur n° 3 (20,3 s) → saut qui monte, virage (22,2 s)
  → seconde porte grillagée (23 s) → longue poutre vers la porte éclairée → saut vers la lumière, chute (26,3 s) → blanc,
  « Tu l'as suivie. » (≈ 30,5 s). Durée 32,6 s.
- **l'ancien parcours de jour** de la v2 (`prep/preparer.py donnees --ancien`), rendu une première fois : 
  `essais/ancien-parcours/`.

## Ce qu'il y a dans le dossier

| fichier | rôle |
|---|---|
| `prep/monde.py` | le moteur de la course (v2) : briques de mouvement, regard, balancement, décor, contrôles |
| `prep/parcours.py` | **le parcours d'obstacles de nuit** : poutres, course sur le mur, porte grillagée, couloirs, glissade sous une poutre, poutre de biais, sauts, rebord, chute |
| `prep/corps.py` | le corps : squelette, foulée, poses des sauts, mains sur le rebord, glissade, chute (numpy seul) |
| `prep/son.py`, `prep/textures.py` | le son et les textures de béton de la v2, inchangés |
| `prep/preparer.py` | calcule tout et l'écrit dans `donnees/` (déjà fait pour la graine 7) |
| `donnees/` | `scene.json` (monde, caméra, corps image par image), textures, `son.wav`, phrases et vignette en PNG |
| `mondes_blender.py` | **le rendu** : construit la scène dans Blender et rend les images PNG |
| `monter_blender.py` | **le montage** dans l'éditeur vidéo de Blender : vignette, phrases, voile blanc, son → MP4 |

`paquet-windows/` est ce qu'on copie sur l'ordinateur du propriétaire : les deux scripts, `donnees/` déjà préparé, deux
fichiers à double-cliquer et un `LISEZMOI.txt`. Blender suffit : rien d'autre à installer (ni Python, ni FFmpeg, ni
numpy). `prep/` ne sert qu'à fabriquer un autre monde (autre graine), ici.

## Lancer le rendu final sous Windows (le paquet)

1. Copier `paquet-windows` dans `D:\Documents\Videos tiktok\Clap shorts\`.
2. Double-cliquer sur `Essai une image.bat` : une image (la 300) en qualité finale, le temps s'affiche ; × 979 = durée totale.
3. Double-cliquer sur `Lancer le rendu.bat` : les 979 images, puis le montage → `rendus\monde-etrange.mp4` (1080 × 1920,
   30 images/s, H.264 + son AAC, assemblé par le FFmpeg intégré à Blender, dans son éditeur vidéo).

Ce que fait le `.bat` : il prend le `blender.exe` le plus récent de `C:\Program Files\Blender Foundation\Blender *\`
(sinon celui du `PATH`), passe tous les chemins entre guillemets (espaces), lance
`blender -b --factory-startup --python-exit-code 1 -P "scripts\mondes_blender.py" -- --donnees "…\donnees" --sortie "…\rendus\images" --qualite final --garder`
puis `blender -b --factory-startup --python-exit-code 1 -P "scripts\monter_blender.py" -- --donnees "…" --images "…\rendus\images" --sortie "…\rendus\monde-etrange.mp4"`.

- La carte graphique : le script essaie OptiX, puis CUDA, puis le processeur, chacun sur une petite image d'essai
  (rendu qui marche et image non noire) avant le vrai rendu ; une GTX sans OptiX matériel passe donc à CUDA si OptiX
  échoue. Sur carte graphique, la qualité finale prend 160 échantillons (64 sur le processeur), avec réduction
  adaptative et débruitage OpenImageDenoise. **Non vérifié** : il n'y a pas de carte graphique ici.
- `--garder` : on peut fermer la fenêtre et relancer, le rendu reprend où il s'était arrêté. Le montage refuse de
  sortir une vidéo s'il manque des images (il dit combien).
- Options : `--echantillons N`, `--flou non`, `--gpu non` (processeur) ou `--gpu cuda`, `--debut 0 --fin 300`,
  `--images 120,300`, `--blend` (écrit la scène .blend pour l'ouvrir dans Blender).
- Le script teste le nom des entrées des nœuds avant de s'en servir (par exemple « Specular » en 3.6, « Specular IOR
  Level » en 4.x) et lit les courbes d'animation à l'ancienne (3.6 à 4.3) ou par « calques » (4.4 et plus). Vérifié ici
  avec Blender 5.3 seulement : **pas essayé avec 3.6 ni 4.x** (pas de ces versions sur cet ordinateur).
- Essai de bout en bout ici, depuis un dossier dont le nom contient des espaces : rendu de 2 images en 1080 × 1920,
  refus du montage incomplet, puis montage forcé → MP4 1080 × 1920 H.264 + AAC. Le `.bat` lui-même n'a pas pu être
  lancé (pas de Windows ici).

## Le temps de rendu mesuré ici (processeur 4 cœurs, sans carte graphique, partagé avec un autre rendu)

| réglage | secondes par image |
|---|---|
| aperçu 432 × 768, 8 échantillons, flou de mouvement (parcours de jour, 455 images) | 10,7 |
| aperçu 432 × 768, 16 échantillons, flou (parcours de nuit, 4 images fixes) | 10,8 |
| final 1080 × 1920, 64 échantillons, flou (parcours de jour, 1 image) | 570 (9,5 min) |

Au processeur, la vidéo complète en qualité finale prendrait environ 155 h : c'est pour ça que le rendu se fait sur la
carte graphique. Le temps sur la GTX n'est pas connu : `Essai une image.bat` le donne.

## Comment c'est construit

- **Le calcul en Python, le dessin dans Blender** (comme la v2) : `prep/` calcule le monde, la caméra (600 pas par
  seconde, une pose par image) et le corps ; `scene.json` porte tout en coordonnées Blender (Z en haut).
- **Le monde** : toutes les boîtes en un seul objet, béton projeté dans le repère de chaque boîte (UV calculés), deux
  textures (dessus, faces) + la grande texture de salissures en coordonnées du monde, relief tiré de la texture.
  Lumière : le ciel laiteux (dégradé identique à la v2) éclaire tout (occlusion naturelle de Cycles dans les coins) et un
  soleil froid presque vertical donne les **vraies ombres portées**. Brouillard « par profondeur » dans chaque matériau :
  la surface se mélange à la couleur du ciel dans la direction du regard selon la distance (même formule que la v2,
  plus épais vers le bas) ; dans le couloir le brouillard est sombre. Lampe chaude du couloir (panneau lumineux + lumière
  de surface) ; porte éclairée (panneau, lumière ponctuelle et halo dans la brume).
- **Le corps** : un squelette de 43 os (torse, bras, avant-bras, main, 4 doigts × 3 phalanges, pouce × 3, cuisse,
  jambe, pied, de chaque côté). Chaque os reçoit une clé par image calculée par `corps.py` (aucune contrainte, aucune
  cinématique de Blender : même résultat d'une version à l'autre ; vérifié : écart nul entre le calcul et Blender).
  - Manches, pantalon, torse : des tubes à section variable (plis au coude, au genou, au poignet), lissés par subdivision.
  - Les mains gantées : des **métaballes** (formes douces qui se fondent : paume, doigts, pouce, revers), transformées
    en maillage au repos puis pondérées sur les os (le segment le plus proche, mélangé près des articulations).
  - Chaussures : forme de semelle « super-ellipse », semelle claire épaisse, liseré orange.
  - Le corps suit les yeux et **le cap de la course** (pas le regard : quand la tête tourne vers le vide, le corps
    reste dans l'axe), avec le roulis des virages. Un ressort sur l'accélération des yeux donne du **poids** aux bras
    (ils plongent à la réception, traînent au départ, ± 9 cm).
  - Foulée : bras en opposition des jambes, coude à ~90°, poing lâche (pouce replié sur les doigts), main jusqu'à hauteur
    de poitrine ; pied d'appui qui file vers l'arrière à la vitesse du sol, talon haut derrière, genou devant ; amplitude
    et cadence qui suivent la vitesse (cadence montée à 1,4 + 0,25 × vitesse pas par seconde, 3,5 pas/s à pleine course).
  - Sauts : bras qui partent devant, une jambe monte, l'autre pousse ; en l'air jambes repliées, une jambe tendue vers
    la réception ; réception jambes tendues puis genoux qui plient.
  - Saut trop court : bras tendus vers le rebord, **les deux mains se posent sur le dessus et y restent fixes** pendant
    qu'on pend et qu'on remonte (jambes qui cherchent un appui contre le mur), puis lâchent ; un genou passe sur le rebord.
  - Glissade : on se baisse (les yeux descendent de 50 cm), jambe droite tendue devant, talon qui frotte le sol, l'autre
    repliée ; au bord le pied s'arrête au ras du vide et le genou plie ; bras qui vacillent.
  - Chute : bras tendus vers la lumière, au-dessus de soi, qui battent.
- **Changements dans le chemin de la v2** : cadence de foulée plus rapide ; pendant la glissade les yeux descendent ;
  suspendu au rebord, les yeux sont à 27 cm du mur (au lieu de 42) pour que les mains se posent bras pliés ; en
  remontant on regarde plus bas (−34° au lieu de −14°) pour voir les mains pousser sur le rebord.
- **Les phrases** (Inter ExtraBold, halo blanc comme la v2), la vignette et le voile blanc sont des PNG posés par le
  montage ; le son est celui de la v2 (−14 LUFS), sans aucun pas.

## Ce qui reste à améliorer

[voir en fin de fichier]

## Ce qui reste loin de la référence, et à améliorer

- **Le décor** : la référence est un labyrinthe dense (immeubles à fenêtres, grilles partout, arches, tuyaux, câbles,
  façades striées). Ici : des blocs, des piliers et des murs nus dans la brume rose ; une seule sorte de grille ; aucune
  fenêtre. C'est l'écart le plus visible.
- **La lumière** : la référence est plus contrastée et plus verte, avec des taches et des coulures très marquées sur le
  béton. Ici le béton jaune-vert est plus propre et plus doux.
- **L'objectif** : la référence semble presque « fisheye » (lignes courbées) ; ici c'est un très grand angle droit
  (98° à 112° vertical) : déformé sur les bords mais sans courbure.
- **Le corps vu d'en haut** : en regardant droit en bas (sauts, glissade), le bas du torse reste une masse sombre entre
  les jambes ; les jambes vues du dessus ressemblent à deux tubes, les chaussures se voient peu. Au bord après la
  glissade de l'ancien parcours, la jambe repliée croise l'autre un instant.
- **Les mains** : poings fermés en courant (pouce replié sur les doigts) et mains posées à plat sur le rebord : lisibles
  de près. Ouvertes (sauts, chute), les doigts écartés et un peu crochus font « griffes ». Le gant est lisse, sans
  coutures ni plis aux phalanges. Sur une image fixe prise pendant un mouvement de tête rapide, le flou les efface.
- **Course sur le mur** : la caméra penche fortement et longe la paroi, mais on ne voit ni les pieds sur le mur ni une
  main qui le touche (hors du cadre).
- **Le nouveau parcours de nuit n'a pas été vu en mouvement** : 4 images fixes seulement (consigne : pas de vidéo ici).
  À vérifier sur la première vidéo rendue chez le propriétaire : les enchaînements entre obstacles, le corps pendant les
  glissades sous la poutre et sur le mur, le bruit des petites lumières à 160 échantillons.
- **Le son** : celui de la v2 (vent, sifflements, cœur, chocs, écho du couloir, silence final), recalculé sur les
  événements du nouveau parcours (la course sur le mur compte comme un saut : sifflement et choc à l'arrivée). Aucun pas.
  Vérifié à la mesure (−14 LUFS), pas à l'oreille.
