# La partie automatique (Clap Pilote)

Ce fichier n'existe que dans Clap Pilote. Il complète `CLAUDE.md`.

## Pilote (l'interrupteur en haut de la page)

Sur un compte où l'utilisateur l'a allumé (`pilote` = {actif, plafond_mois, heure, accord}), son accord écrit est dans
`pilote.accord` : Clap prend **à sa place les deux décisions** de chaque vidéo, **tant que le plafond du mois n'est pas
atteint**. Tu n'as rien de spécial à faire : tout arrive par les demandes habituelles.
- **Chaque jour, à partir de l'heure choisie**, `outils/pilote.py` (lancé par `attendre.py`) prépare **la veille** les
  vidéos du **lendemain** du programme : une demande `nouvelle_video` par entrée (`plan`, `jour`, `heure`, `source` =
  "pilote"), **une à la fois** (la suivante arrive quand la précédente est écrite), **et seulement celles du lendemain**
  (règle du propriétaire : ni celles du jour pas encore faites, ni un jour manqué). Fais-la comme toujours, **avec le même
  soin qu'à la main**, et garde-lui **sa date et son heure** (`publier` = {jour, heure} de l'entrée, `plan[<plan>].faite`) :
  une vidéo retenue par le contrôleur garde ce créneau ; l'utilisateur la valide et elle part à l'heure prévue.
- **« Je paie la voix »** : le serveur (`app/auto.mjs`) envoie `payer_voix` {video, accroche: celle que tu as conseillée,
  prix, source: "pilote"} seulement si la voix entre dans le plafond (voix payées ce mois-ci + voix accordées pas encore
  faites). Ajoute `--pilote` à `outils/voix.py … --oui` : l'outil refuse tout seul au-delà. Au-dessus du plafond, la carte
  reste « À toi » avec « Plafond atteint » et une alerte part sur son téléphone. Une voix qui a échoué n'est jamais relancée.
- **« Je publie »** : le serveur décide lui-même, au créneau de la vidéo, sur les réseaux reliés (publication automatique),
  ou dans « À publier » sur son téléphone s'il n'y en a pas. Rien à faire pour toi.
- **Une entrée de série** (`serie` = {id, partie, total}) : suis `recettes/series.md`. À la partie 1, écris d'abord toute
  l'histoire et toutes les parties (`series.<id>`), puis la partie 1 ; les jours suivants, chaque partie reprend son texte dans
  `series.<id>.parties` (même voix, même musique, mêmes dessins). Si la partie précédente n'a pas pu être finie, ne fais pas
  la suivante : `etat.py erreur` avec l'explication.
- Une vidéo `sms` suit le choix du compte (`sms_voix`) : à lire, sans voix et sans dépense (`outils/sans_voix.py`), sauf si
  `sms_voix` = true (lue à deux voix, comptée dans le plafond).
- Une vidéo `echappe`, `course` ou `illusion` est toujours sans voix et sans dépense (hors plafond) : suis sa recette
  (`recettes/styles/<id>.md`) ; pour une illusion, c'est toi qui écris l'accroche et le défi. Pour une course, jamais de
  nouveau calcul pour changer le vainqueur.
- **Pas de rattrapage** : une entrée du programme dont le jour est passé sans être tournée n'est plus refaite par Pilote ;
  sa case reste à l'utilisateur (la tourner, la remplacer ou la retirer depuis le programme). Si une demande ancienne arrive
  encore avec `"rattrapage": true`, fais-la normalement, sans toucher aux autres vidéos.
- **Le programme prolongé** (`prolonger_programme` {de, a, par_jour} avec `source` = "pilote") : Pilote le demande tout seul
  quand il reste moins de 4 jours de programme. Fais-le comme dans `CLAUDE.md`, sans toucher aux jours existants ni à
  `plan_debut`. Réponse : « Ton programme continue jusqu'au… ».
- **Les statistiques** (`bilan_stats` {videos}) : Clap lit tout seul les chiffres de **chaque** vidéo publiée par Post for Me,
  celles qui marchent comme celles qui ne marchent pas (un échec apprend autant qu'un succès)
  (`videos.<id>.stats.par_reseau` = {vues, likes, commentaires, partages, abonnes_gagnes, pourcentage_regarde,
  duree_moyenne_s, vue_en_entier}, selon ce que chaque réseau donne) et te demande un bilan une fois par jour. Pour chaque
  vidéo : range dans `resultats` ce qui s'y trouve (`vues` = le total), écris `analyse` comme pour la demande `resultats`
  (compare avec les vidéos précédentes : catégorie, style, accroche, durée, heure), et mets `analyse_auto` = la date du jour.
  **Juge d'abord sur la rétention** (`pourcentage_regarde`, `vue_en_entier`, `duree_moyenne_s` comparée à la durée de la
  vidéo), puis sur les partages, les abonnés gagnés et les commentaires, et seulement ensuite sur les vues : beaucoup de vues
  avec peu de rétention, c'est une bonne accroche et une histoire qui lâche ; peu de vues avec une forte rétention, c'est une
  bonne vidéo à mieux accrocher ou à republier à une autre heure. Pour une vidéo qui a peu marché, cherche où les gens partent
  (la phrase dite à ce moment-là) et ce qui la distingue des bonnes.
  Puis `python3 outils/bilan_accroches.py --compte <compte> --ecrire` (`apprentissage.json` : ce qui garde les gens par
  sujet, angle, durée et style) et `python3 outils/demande.py --compte <compte> --resultats` (la carte de la demande apprend :
  `recettes/demande.md`). À partir de 3 vidéos analysées, ajoute aux goûts du compte ce qui marche le mieux. Ne devine jamais
  un chiffre qui manque.
  Pour une série dont toutes les parties ont leurs chiffres, écris `series.<id>.analyse` (la part qui revient d'une partie à
  l'autre, la rétention de chaque partie, et ce que ça dit des coupes) : `recettes/series.md`, « Ce qu'on mesure ».
- **Les heures** (à chaque `bilan_stats`, après l'analyse) : `python3 outils/horaires.py --compte <compte> verifier` (14 jours
  après un changement, l'outil compare les vues et revient tout seul aux anciennes heures si c'est pire), puis
  `python3 outils/horaires.py --compte <compte> etat`. Si un changement est permis et que les chiffres montrent une vraie
  différence entre les heures (pas une seule vidéo qui a mieux marché), change-les :
  `python3 outils/horaires.py --compte <compte> changer "14h30,19h30" --raison "Tes vidéos de 19 h font 40 % de vues en plus que
  celles de 12 h 30."` (une phrase simple, avec le chiffre). L'outil fait respecter les garde-fous (12 vidéos analysées sur
  14 jours, un changement toutes les 2 semaines, 2 h au plus, entre 7 h et 23 h, 3 h d'écart, heures choisies à la main
  intouchables sans permission) et recale le plan à venir : n'écris jamais `horaires` toi-même dans ce cas. Si toutes les
  vidéos sortent à la même heure, tu peux essayer une heure voisine pour comparer. Dis le changement dans la réponse.
- Si l'outil de voix refuse (plafond) ou si une vidéo ne te satisfait pas après correction : arrête-toi, laisse la vidéo où
  elle en est, et écris l'explication avec `etat.py erreur`. Ne dépasse jamais le plafond, même de quelques centimes.
- Sans `source` = "pilote", `--pilote` n'est jamais utilisé : la voix a été payée par le clic « Je paie la voix ».

## La publication automatique (Post for Me)

Si l'utilisateur l'a activée (Coulisses › Diffusion : sa clé Post for Me, les comptes cochés, son accord écrit), c'est
**Clap lui-même** (le serveur) qui envoie chaque vidéo **décidée** (« Je publie », ou Pilote) **et validée par le contrôleur**
à son créneau, sur les réseaux cochés à la décision, par Post for Me
(un service qui ne fait que publier), avec `publication` : le `titre` devient le titre YouTube et TikTok, la `description` le
texte YouTube et LinkedIn, le texte `tiktok` celui de TikTok, Instagram, Facebook, Threads, X et Bluesky. Le `commentaire`
reste à épingler à la main (il est prêt à copier). Toi, tu n'envoies rien. Soigne donc ces textes dès `monter` (titre de
100 caractères au plus, texte TikTok de 2 200 au plus avec ses hashtags, 270 utiles pour X) et donne une heure (`publier`) à
chaque vidéo.

