# 🎲 La grande descente (`descente`)

On mise sur une couleur avant le départ. Trois, deux, un : tous les coureurs dévalent un parcours d'obstacles, se poussent,
rebondissent, se coincent, repassent devant. La caméra suit la tête, le classement bouge en haut de l'écran, l'arrivée se
joue au ralenti. **Sans voix, rien à payer.** On reste parce qu'on a choisi : tant que sa couleur court, on ne part pas.

## La règle d'or : Clap ne choisit jamais le vainqueur
- Les coureurs sont tous identiques ; les couleurs et les places sont tirées avant la course ; ensuite, seule la physique décide.
- L'outil essaie plusieurs parcours de la même graine jusqu'à ce que la course ait la durée voulue, aucun temps mort et des
  changements de tête. Il ne regarde QUE ça, jamais qui gagne. **Ne relance jamais un calcul parce que le vainqueur ne te
  plaît pas**, même si l'utilisateur le demande : explique-lui en une phrase que la vidéo perdrait ce qui la rend crédible.
- Le numéro de la course et le classement de la chaîne ne s'affichent que d'après ses **vraies** courses déjà publiées
  (l'outil les compte tout seul). N'en écris jamais à la main.

## Les variantes
La demande porte parfois `reglages` {coureurs, decor, regle} : ce que l'utilisateur a choisi. Passe-les **tels quels** à
l'outil. Ce qui manque, laisse l'outil le tirer : il évite ce que les dernières courses de la chaîne ont déjà montré.

| Option | Valeurs |
|---|---|
| `--coureurs` | `cubes` (un visage qui grimace au choc : le plus attachant), `billes`, `drapeaux`, `fruits`, `animaux`, `prenoms` |
| `--decor` | `cahier`, `neon`, `glace`, `lave`, `jungle`, `bonbon`, `espace`, `chantier` |
| `--regle` | `arrivee` (le premier en bas gagne), `elimination` (à chaque barrière, le dernier disparaît), `dernier` (le dernier arrivé a perdu) |
| `--nombre` | 4 à 8 coureurs (5 par défaut environ) : moins ils sont, mieux on suit le sien |
| `--noms` | `"Léa,Tom,Nina,Hugo"` pour des cubes, des billes ou des prénoms ; des pays de la liste `PAYS` de `course.py` pour des drapeaux |
| `--obstacles` | dans l'ordre : `rampes`, `pics`, `plancher` (il casse après N chocs), `trappes`, `turbo`, `plots`, `moulins`, `champignons`, `tapis`, `portails`, `pendules`, `entonnoir` |

Sa phrase vaut un réglage (« une course de fruits dans la lave ») : traduis-la en options. Des prénoms : ceux qu'il donne, ou ceux
que l'outil invente, jamais ceux de vraies personnes citées pour s'en moquer. Des pays : jamais deux pays en guerre l'un contre l'autre.

## Ce qu'on voit (tout est déjà fait, rien à dessiner)
Un vrai jouet filmé d'en haut, éclairé du même côté du début à la fin. Chaque décor a son sol, ses bords et ses obstacles en
vraie matière :

| Décor | Le parcours |
|---|---|
| `cahier` | une page de cahier entre deux règles : crayons de couleur, équerres, punaises, boules d'élastiques |
| `neon` | un flipper : tiges chromées, champignons à ressort, ampoules le long de la caisse |
| `glace` | une mare gelée : glaçons fêlés, bouées, boules de neige, sapins autour |
| `lave` | une croûte de roche fendue : barres de bronze, cornes d'ivoire, tambours, la lave autour |
| `jungle` | la terre et la mousse : bambous, pieux taillés, cactus en fleur, champignons, feuillage autour |
| `bonbon` | un glaçage rose : sucres d'orge, cornets, beignets, tablettes de chocolat |
| `espace` | la coque d'une station : tubes blancs, nez de fusée, soucoupes, panneaux solaires, planètes au loin |
| `chantier` | une dalle de béton : tubes d'échafaudage, cônes, pneus, casques, planches |

Chaque coureur laisse sa trace au sol, les chocs font sauter des éclats de la matière du décor, le plancher se fend avant de
casser, un éliminé part en morceaux, l'accroche est sur un panneau suspendu. **Jamais de lueur, de halo ni de rayon** :
n'ajoute rien par-dessus `<Descente />`.

## La fabrication (dossier de la vidéo = D)
1. `python3 outils/physique/descente.py D --graine auto --compte <compte> [options]` (moins d'une minute de calcul).
   `--duree tres_courte|courte|moyenne` : sinon la durée de la vidéo, ou celle de la chaîne ; plus long devient `moyenne`.
   `--accroche "…"` : 4 à 7 mots ; sinon tirée de la règle. `--son kit:musiques/<fichier>.wav` : une musique du kit à la place des notes.
2. `plans.tsx` = `exemples/styles/descente.tsx`, avec la durée affichée par l'outil ; `config.json` : `"sousTitres": "aucun"` (déjà écrit).
3. `python3 outils/rendu.py D`, puis `python3 outils/physique/controle.py D` : regarde `planche-secondes.jpg` en entier.
4. Dans l'état de la vidéo : `sans_voix` = true, `duree` = le palier de `physique.json`. `python3 outils/verifier.py …` comme pour toute vidéo.
5. Version TikTok : `python3 outils/physique/tiktok.py D` → `video-tiktok.mp4` (pas `rendu.py --sans-musique`).

## Le début
- **Image 0** : les coureurs sur la grille avec leur nom, un grand « 3 », et l'accroche qui fait miser.
- **Juste après** : « PARTEZ ! » à 1,1 s, la caméra plonge avec la tête, et le premier obstacle les mélange avant 3 s.
- **Les 3 accroches proposées** = 3 courses différentes (coureurs, décor, règle), chacune avec sa phrase : « Mise sur une couleur.
  Interdit de changer ! », « Un seul fruit va survivre. Lequel ? », « Trouve le perdant avant l'arrivée ». Pour changer la phrase
  sans recalculer : `<Descente accroche="…" forts={['Lequel']} />`.
- **Leviers** : `camp`. **Le piège** : le vainqueur dans le titre, le texte TikTok ou la couverture (elle est prise au départ).

## La fin
- Le vainqueur, sa couronne, le podium (ou le vrai classement de la chaîne), puis une question : « Tu avais misé sur quelle couleur ? ».
  `<Descente question="…" />` la change ; jamais « abonne-toi », jamais une fausse statistique (« 90 % se trompent »).

## Varier, et faire une série
- Une graine nouvelle à chaque fois ; un décor, des coureurs et une règle différents de la course d'avant.
- Ce style tient une chaîne entière en rendez-vous : garde alors les mêmes `--coureurs` d'une course à l'autre (le classement se
  construit, course après course) et change le décor et les obstacles.

## Les pièges
- Ne retouche rien à la main dans `medias/descente.json` : le classement, les chocs et le vainqueur viennent du calcul.
- Texte de publication : « Course calculée par la physique, personne ne connaît le vainqueur avant la fin », jamais son nom.
- Si l'outil dit qu'aucune course n'a la bonne durée, prends une autre graine (`--graine auto`), jamais une autre fin.
