# 🏁 La course éliminatoire (`course`)

Une arène ronde vue de dessus, 8 à 20 billes aux couleurs de pays (ou d'équipes), un mur qui se fissure sous les chocs
et cède bloc par bloc. Une bille qui passe par un trou est éliminée ; le tableau « Encore en course » se met à jour ; la
dernière bille gagne. **Sans voix, rien à payer.** Les gens choisissent leur pays dès la première seconde et restent
jusqu'au bout pour savoir s'il gagne.

## La règle d'or : Clap ne choisit jamais le vainqueur
- Le hasard vient de la graine (places de départ, directions, solidité des blocs) ; ensuite, seule la physique décide.
- Le calcul peut refaire la course avec la même graine jusqu'à ce qu'elle ait la durée voulue, une première élimination
  dans les premières secondes et aucun temps mort : il ne regarde QUE ces moments, jamais qui gagne. Toi non plus : **ne relance jamais un calcul parce que le vainqueur ne te plaît
  pas** (ni pour faire gagner la France, ni pour l'empêcher). Si l'utilisateur le demande, explique-lui en une phrase
  que la vidéo perdrait ce qui la rend crédible.
- L'écran le dit (« décidé par la physique, sans trucage », « Course calculée par la physique · tirage n° … ») ; la
  description de la publication aussi.

## Quand l'utiliser
- Chaîne de sport, de géographie, de jeux, ou « satisfaisante ». Les jours de grande compétition (sans jamais citer un
  événement ou une marque : seulement des pays).
- Jamais pour un sujet grave : pas de pays en guerre l'un contre l'autre dans la même course, pas de course « pour rire »
  le jour d'un drame dans un pays de la liste.

## La fabrication (dossier de la vidéo = D)
1. `python3 outils/physique/course.py D --graine auto --compte <compte>` (moins de 30 s de calcul en général).
   Options : `--billes 12` (8 à 20), `--equipes "France,Italie,Japon,…"` (noms de la liste `PAYS` de
   `outils/physique/course.py`), `--equipes-fichier equipes.json` (clubs ou équipes inventées :
   `[{"nom": "Les Rouges", "bandes": ["#d62828", "#ffffff"], "sens": "v"}, …]`), `--accroche "…"`,
   `--duree tres_courte|courte|moyenne` (sinon : la durée de la vidéo, ou celle de la chaîne ; plus long devient `moyenne`),
   `--son notes` (par défaut) ou `--son kit:musiques/epique.wav`.
   Les pays tirés au hasard n'ont jamais deux drapeaux qui se ressemblent (rouge et blanc, par exemple).
2. `plans.tsx` = `exemples/styles/course.tsx`, tel quel (la durée vient de `config.json`) ; `config.json` : `"sousTitres": "aucun"`.
3. `python3 outils/rendu.py D`, puis `python3 outils/physique/controle.py D` : regarde `planche-secondes.jpg` en entier.
4. Dans l'état de la vidéo : `sans_voix` = true. `python3 outils/verifier.py …` comme pour toute vidéo.
5. Version TikTok : `python3 outils/physique/tiktok.py D` → `video-tiktok.mp4` (pas `rendu.py --sans-musique`).

## Drapeaux, clubs : seulement des couleurs et un nom
- Les drapeaux sont dessinés en bandes, croix ou disque, **sans armoiries, sans étoiles, sans écusson**.
- Pour des clubs : leurs couleurs et leur nom seulement (`--equipes-fichier`), **jamais de logo, de blason ni de nom de
  sponsor**. Dans le doute, invente des équipes (« Les Rouges », « Les Bleus de la côte »).

## Le début

- **Image 0** : les billes déjà lancées, et une question qui fait choisir son camp, 5 à 8 mots (les 2 derniers en jaune). Change-la avec `<Course accroche="…" />` sans rien recalculer.
- **Juste après** : la première élimination (avant 4,5 s : un trou est déjà ouvert à l'image 0, et deux blocs sont déjà fissurés).
- Dans une course `moyenne`, un bloc tremble puis tombe tout seul de temps en temps : l'écran l'annonce, et la fin ne traîne pas.
- **Les 3 accroches proposées** = 3 listes d'équipes, chacune avec sa question.
- **Leviers** : `camp`. Le texte TikTok invite à parier. **Le piège** : le vainqueur dans le titre ou la couverture.

## Varier d'une vidéo à l'autre
- Une graine nouvelle à chaque vidéo (`--graine auto`) : pays, nombre de billes, vitesse, solidité du mur, rotation du mur,
  plot central ou non, couleurs de la musique. Registre : `donnees/comptes/<compte>/physique-faites.json` (graine,
  vidéo, date, vainqueur).
- Varie le nombre de billes (8 = suspense long, chaque bille compte ; 20 = hécatombe, plein de rebondissements), et les
  listes (Europe, Afrique, Amériques, « tous les pays d'une même couleur »…).
- Une série possible : « Coupe des billes, partie 1/4 » (les vainqueurs se retrouvent en finale), mais chaque course reste
  calculée sans rien choisir.

## Le son
- Par défaut : une nappe d'accords et une pulsation de basse qui s'intensifie quand il reste peu de billes ; à chaque
  élimination, la note suivante d'une mélodie douce (dans l'accord du moment) et un léger souffle ; un petit bruit sourd
  quand un bloc du mur cède ; un arpège et des cloches pour le vainqueur. Aucun bruit à chaque choc de bille.
- **Son TikTok** : oui, presque toujours (sans voix). Volume 100 %, sur `video-tiktok.mp4`.

## Les pièges
- Le vainqueur est connu dès la fin du calcul : ne l'écris nulle part avant la vidéo (titre, couverture, description).
  La couverture est prise au milieu de la course, jamais sur l'écran du vainqueur.
- Les noms de pays sont en français, avec leurs accents (« Côte d'Ivoire », « Pérou »).
- Avec 18 billes ou plus, les noms du tableau sont plus petits : vérifie sur la planche qu'ils restent lisibles.
- Ne retouche pas le classement à la main : il vient du calcul.
