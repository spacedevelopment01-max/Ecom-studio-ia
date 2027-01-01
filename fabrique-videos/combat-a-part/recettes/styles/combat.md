# ⚔️ Le combat (`combat`)

Deux géants, chacun fait d'une matière vivante (la lave, la glace, le marbre, la foudre…), s'affrontent comme au cinéma : un coup
de poing arrêté d'un seul doigt, des rochers qui explosent, des transformations, des rayons, une planète qui se fissure, puis le
silence et la chute. **Sans voix, rien à payer.** Tout est calculé sur l'ordinateur : les images, la musique (composée pour cette
vidéo, chaque coup tombe sur un temps) et les sons. On reste parce qu'on a choisi son camp et qu'on veut savoir qui tombe.

## La règle d'or : des combattants à nous
- **Jamais un personnage connu** (dessin animé, film, jeu, manga, bande dessinée), même « dans le style de », même sous un autre nom : si
  l'utilisateur en demande un, dis-lui en une phrase que la vidéo serait retirée, et propose le duel de matières le plus proche de
  l'idée (« le géant de foudre contre le géant d'ombre »).
- **Jamais une vraie personne, un pays, un peuple, une religion ni un dieu encore prié** comme combattant.
- Ce sont des statues : quand l'une tombe, elle se casse en pierres. Rien d'autre.

## Les variantes
La demande porte parfois `reglages` {un, deux, lieux} : ce que l'utilisateur a choisi. Passe-les **tels quels** à l'outil
(`--un`, `--deux`, `--lieux`). Ce qui manque, laisse l'outil le tirer : il évite les derniers combats de la chaîne.

| Option | Valeurs |
|---|---|
| `--un`, `--deux` | `lave`, `marbre`, `glace`, `obsidienne` (la pierre noire), `bronze`, `or`, `fer`, `jade`, `ombre`, `eau`, `sable`, `foudre` : chacun a sa silhouette, son armure, ses yeux et la couleur de sa puissance |
| `--lieux` | un à trois, dans l'ordre : `arene`, `desert`, `plage`, `plaine` (en plein jour) ; `aube` (des ruines au lever du soleil), `crepuscule` (des aiguilles de pierre au bord de l'eau), `orage` (des ruines sous l'orage), `nuit`, `sel`, `neige` (plus sombres). De vrais lieux photographiés ; le combat commence au jour et finit dans le sombre |
| `--nom-un`, `--nom-deux` | le nom écrit à l'image, 1 à 3 mots : « Le feu », « Le lundi » |
| `--gagnant` | `un` ou `deux` ; sinon tiré au sort. `--un` est à gauche au début |
| `--duree` | `tres_courte` (environ 20 s), `courte` (35 s), `moyenne` (62 s, la bonne pour une chaîne qui vise l'argent de TikTok) |

Sa phrase vaut un réglage (« le feu contre la glace dans le désert ») : traduis-la en options.

**Les noms font la moitié du succès.** Une fois sur deux, donne aux deux géants le nom de deux choses que tout le monde connaît et
oppose, avec la matière qui leur ressemble : « Le réveil » (fer) contre « Le sommeil » (ombre), « Le lundi » (obsidienne) contre « Le
week-end » (or), « L'été » (lave) contre « L'hiver » (glace), « Le café » (bronze) contre « La fatigue » (ombre), « Le jour » contre « La
nuit ». On se reconnaît, on choisit son camp, on en parle dans les commentaires. Si la chaîne a un sujet, prends-les dedans. Jamais une marque.

## La fabrication (dossier de la vidéo = D)
1. `python3 outils/physique/combat.py D --graine auto --compte <compte> [options]` (moins d'une minute). Il écrit tout, `plans.tsx` compris.
   `--accroche "…"` : 5 à 9 mots, les deux noms et la question. `--fin "…"` : la question de la fin.
   `--comme <image>` : reprend exactement le combat d'une image d'accroche choisie.
2. `python3 outils/rendu.py D`. **Ce rendu est plus long que les autres** (chaque image est calculée comme au cinéma) : laisse-le finir, ne le
   relance jamais parce qu'il dure.
3. `python3 outils/physique/controle.py D` : regarde `planche-secondes.jpg` en entier.
4. Dans l'état de la vidéo : `sans_voix` = true, `duree` = le palier de `physique.json`. `python3 outils/verifier.py …` comme pour toute vidéo.
5. Version TikTok : `python3 outils/physique/tiktok.py D` → `video-tiktok.mp4` (pas `rendu.py --sans-musique`).

## Le début
- **Image 0** : un géant fonce vers nous à pleine vitesse, la question écrite en gros.
- **Juste après** : son poing part, et avant 2 s l'autre l'arrête d'un seul doigt. Chacun est nommé quand on voit son visage.
- **Les 3 accroches proposées** = 3 duels différents (combattants, noms, lieu), chacun avec sa phrase :
  `python3 outils/physique/combat.py D --un lave --deux glace --nom-un "L'été" --nom-deux "L'hiver" --apercu D/accroches/1.png`
  « L'été contre l'hiver. Tu es dans quel camp ? », « Et si le réveil affrontait le sommeil ? », « La lave contre le marbre. Qui va tomber ? »
- **Leviers** : `camp`, `curiosite`. **Le piège** : laisser deviner qui gagne dans le titre, le texte TikTok ou la couverture.
- Personne ne parle : pas de `sousTitres`, les seuls textes sont ceux que `<Combat />` écrit déjà.

## Ce qu'on voit ensuite (tout est déjà fait, rien à dessiner ni à ajouter)
- **Le milieu** : la riposte où le temps s'arrête et où la caméra tourne autour du coup, un géant projeté à travers les colonnes ou les
  rochers, la colère et la première transformation, la poursuite, la chute du ciel, la deuxième transformation, les rayons, la Terre vue
  de l'espace qui se fissure.
- **La fin** : le silence, un doigt posé sur le front, l'un des deux tombe en pierres, l'autre est debout derrière, et la question.
Une image blanche, en noir et blanc ou très floue à l'instant d'un choc est voulue : elle dure deux images.

## Varier, et faire une série
- Une graine nouvelle à chaque fois, d'autres matières, d'autres lieux : l'outil s'en charge si tu ne fixes rien.
- Une chaîne entière tient en tournoi : huit noms, des quarts, des demies, une finale (`--gagnant` garde alors la logique du tableau). Annonce
  le prochain duel dans la question de la fin : « Le vainqueur affronte l'hiver. Ton pari ? »

## Les pièges
- Ne retouche rien à la main dans `medias/combat.json` : les coups, la musique et les sons sont calés ensemble.
- Texte de publication : les deux noms et la question, jamais le résultat ; jamais « vrai combat », jamais un faux pourcentage de votes.
- Jamais de texte en plus par-dessus `<Combat />`, jamais de lueur ni de rayon ajoutés.
