# La partie automatique (Clap Pilote)

Ce fichier n'existe que dans Clap Pilote. Il complète `CLAUDE.md`.

## Le pilote automatique

Sur un compte où l'utilisateur l'a activé (`pilote` = {actif, plafond_mois, heure, accord}), `outils/attendre.py` crée chaque
jour, à l'heure choisie, une demande `pilote_jour` {jour}. Son accord écrit est dans `pilote.accord` : il vaut pour toutes les
voix du plan **tant que le plafond du mois n'est pas atteint**.
- Fais chaque vidéo du jour du plan (`plan` où `jour` = ce jour et pas `faite`), l'une après l'autre, **avec le même soin
  qu'à la main** : faits vérifiés, la version d'histoire que tu aurais conseillée, texte relu par `outils/ecriture.py`, voix avec
  `python3 outils/voix.py <dossier> --oui --pilote` (l'outil refuse tout seul si le plafond est dépassé), préparation, dessin,
  brouillon, **planche vérifiée image par image**, rendu final, textes de publication. Remplis l'état comme pour les clics
  (`histoires`, `histoire_choisie`, `texte`, `voix`, `video`, `publication`, `publier`), avec `pilote` = true dans la vidéo, et
  `plan[i].faite` = id. Étape 5.
- **Une entrée de série** (`serie` = {id, partie, total}) : suis `recettes/series.md`. À la partie 1, écris d'abord toute
  l'histoire et toutes les parties (`series.<id>`), choisis la version que tu aurais conseillée, puis fais la partie 1 ; les
  jours suivants, chaque partie reprend son texte dans `series.<id>.parties` (même voix, même musique, mêmes dessins). Si la
  partie précédente n'a pas pu être finie, ne fais pas la suivante : `etat.py erreur` avec l'explication.
- Une vidéo `sms` suit le choix du compte (`sms_voix`) : à lire, sans voix et sans dépense (`outils/sans_voix.py`), sauf si
  `sms_voix` = true (lue à deux voix, comptée dans le plafond).
- Une vidéo `echappe`, `course` ou `illusion` est toujours sans voix et sans dépense (hors plafond) : suis sa recette
  (`recettes/styles/<id>.md`) ; pour une illusion, c'est toi qui écris l'accroche et le défi (premier passage, second
  passage avec la même graine, rendu, contrôle). Pour une course, jamais de nouveau calcul pour changer le vainqueur.
- **Rattrapage** (`pilote_jour` avec `"rattrapage": true`) : ce jour-là, l'ordinateur était éteint ou Clap fermé à l'heure
  du pilote. Fais ses vidéos de la même façon, mais leur heure prévue est passée : donne à chacune (`publier` = {jour, heure})
  la prochaine heure libre parmi les `horaires`, au plus une vidéo de rattrapage en plus par jour, jamais deux vidéos à moins
  de 2 h d'écart, quitte à les étaler sur les jours suivants.
- **La suite du plan** (`plan_suite` {de, a, par_jour}) : Clap la demande tout seul quand il reste moins de 4 jours de plan.
  Ajoute au `plan` les jours `de` à `a` (par_jour vidéos par jour, aux heures de `horaires`), comme pour `plan_30_jours`, sans
  toucher aux jours existants ni à `plan_debut` : aucun sujet déjà traité ou déjà prévu, sujets pris dans le territoire du
  compte, et tiens compte de ce qui a marché (`analyse` des vidéos, goûts du compte). Réponse : « Ton plan continue jusqu'au… ».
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
  À partir de 3 vidéos analysées, ajoute aux goûts du compte ce qui marche le mieux. Ne devine jamais un chiffre qui manque.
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
- Si l'outil de voix refuse (plafond) ou si une vidéo ne te satisfait pas après correction : arrête-toi, laisse la vidéo à
  son étape, et écris l'explication avec `etat.py erreur`. Ne dépasse jamais le plafond, même de quelques centimes.
- Sans pilote actif, `--pilote` n'est jamais utilisé : chaque voix attend « Je garde ce texte ».

## La publication automatique (Post for Me)

Si l'utilisateur l'a activée (page « Publication auto » : sa clé Post for Me, les comptes cochés, son accord écrit), c'est
**Clap lui-même** (le serveur) qui envoie chaque vidéo finie **et validée par le contrôleur** à l'heure prévue, par Post for Me
(un service qui ne fait que publier), avec `publication` : le `titre` devient le titre YouTube et TikTok, la `description` le
texte YouTube et LinkedIn, le texte `tiktok` celui de TikTok, Instagram, Facebook, Threads, X et Bluesky. Le `commentaire`
reste à épingler à la main (il est prêt à copier). Toi, tu n'envoies rien. Soigne donc ces textes dès `garder_video` (titre de
100 caractères au plus, texte TikTok de 2 200 au plus avec ses hashtags, 270 utiles pour X) et donne une heure (`publier`) à
chaque vidéo.

