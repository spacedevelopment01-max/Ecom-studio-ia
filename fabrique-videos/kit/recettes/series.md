# Les séries : une histoire en plusieurs parties

Une série raconte **une seule histoire en 2 à 5 vidéos**. Chaque partie finit sur un suspense et renvoie à la suivante :
c'est ce qui fait revenir les gens et s'abonner. N'importe quel domaine et n'importe quel style s'y prêtent : une
conversation SMS qui dure, une enquête, une vie extraordinaire, un mystère, un sketch à épisodes, un top en deux parties.

## Le principe : toute l'histoire d'abord, la coupe ensuite

- On n'écrit jamais la partie 1 sans connaître la fin. **Toute l'histoire est écrite d'abord**, puis coupée.
- Chaque coupe tombe **juste avant une révélation** (une question ouverte, un danger, un « et là… »), jamais au milieu
  d'une explication. Chaque partie a son propre petit mouvement (une montée, une révélation), sinon elle ennuie.
- Chaque partie a la durée de la vidéo choisie (`duree` de la demande, sinon celle du compte).

## Les données

- `series.<sid>` dans l'état du compte = {titre, total, style, categorie, accroches: [{texte, image, mecanisme, conseille}],
  accroche_choisie, parties: [{partie, titre, resume, texte}], videos: [ids dans l'ordre]}. `sid` est court, sans
  accent (`phare-vide`).
- Chaque vidéo de la série porte `serie` = {id: sid, partie, total}, et son `config.json` porte `"serie": {"partie": k,
  "total": N}` : le film affiche alors « PARTIE k/N » en grand au début, puis en petit dans un coin. Laisse libre le haut
  de l'image (au-dessus de 330 px) pendant les 3 premières secondes.

## À la main (demande `nouvelle_video` avec `parties` = N)

1. `nouvelle_video` {…, parties} : vérifie les faits, crée la série et **la vidéo de la partie 1 seulement** (`serie` = {id,
   partie: 1, total: N}, titre de la série). Écris **toute l'histoire** d'abord, coupée en N parties : le texte de chaque partie
   va dans `series.<sid>.parties`, puis fais les 3 accroches de la série (`accroches` de la partie 1, recopiées dans
   `series.<sid>.accroches`) et le travail d'écriture de la partie 1. **Ne crée jamais les vidéos des parties 2 à N** (`etat.py`
   les refuse) : Clap crée lui-même une demande par suite, et la lance quand la partie d'avant est montée et vérifiée, la
   veille de sa sortie. Dans la réponse, dis que toute l'histoire est écrite et que chaque suite se fera la veille de sa sortie.
   **Une suite** arrive en `nouvelle_video` avec `serie` = {id, partie: k, total} (`source` = "serie", ou `plan` venu du
   programme) : crée la vidéo de la partie k (même catégorie, même style, même durée, `serie` rempli dès la création ; titre
   « <titre> (partie k/N) »), reprends son texte dans `series.<sid>.parties`, et fais son travail d'écriture (story-board
   `texte`, `faits`, ses propres 10 accroches jugées dans `accroches.json` (`recettes/accroche.md` : un spectateur peut tomber
   d'abord sur la partie 3, son début doit l'accrocher seul) et une seule accroche montrée, la mieux notée : `texte.txt`,
   `texte_joue.txt`, `outils/ecriture.py`, `prix_voix`).
2. `choisir_accroche` sur la partie 1 : réécris la partie 1 pour cette accroche (les textes de `series.<sid>.parties` ne
   changent pas, sauf si la nouvelle accroche les contredit : alors corrige-les aussi).
3. Ensuite chaque partie suit le chemin normal. **Même voix, même musique, mêmes personnages et même décor** d'une partie
   à l'autre (reprends les dessins et `config.json` de la partie 1 dans `plans.tsx`).

## Écrire chaque partie

- **Partie 1** : l'accroche de la série (le plus étonnant, comme toujours), l'histoire, et la coupe.
- **Parties suivantes** : la première phrase rappelle en une ligne où on en est **et** relance (« Partie 2. Le gardien
  vient d'ouvrir la porte du phare : la table est mise pour trois. »), jamais « Dans l'épisode précédent ». Puis la suite.
- **Fin de chaque partie sauf la dernière** : la phrase de suspense, puis « Abonne-toi pour voir la partie 3. » (ou
  « Abonne-toi, la suite arrive demain. »). **C'est la seule exception** à la règle « pas d'abonne-toi » : `outils/ecriture.py`
  la demande pour ces parties et la refuse ailleurs.
- **Dernière partie** : la vraie chute, qui boucle sur l'accroche de la partie 1. Aucun appel à s'abonner.
- Une conversation SMS à lire suit la même logique : la dernière bulle d'une partie est le suspense, puis une bulle ou un
  texte à l'écran « Partie 3 demain : abonne-toi ».

## La publication

- `publication.titre` contient « (partie k/N) » ; la description de la partie k renvoie à la partie 1 (« Le début de
  l'histoire : partie 1 sur mon profil. »). Mêmes hashtags pour toute la série.
- Les parties sortent **dans l'ordre, un jour après l'autre, à la même heure** (la meilleure heure du compte).
- **Relier les parties** : le `commentaire` de la partie k dit « La suite : partie k+1 demain sur mon profil » (« Fin de l'histoire » pour la dernière). YouTube permet de relier un Short à une autre vidéo de la chaîne (« vidéo associée », à régler dans YouTube Studio : Clap ne peut pas le faire lui-même) : dans le mot de fin de la partie k+1, rappelle au client en une phrase de relier la partie k à la partie k+1.
- Avec la publication automatique, Clap ne publie la partie k qu'une fois la partie k-1 publiée ou programmée : **une partie
  bloquée bloque la suite**, rien ne sort dans le désordre.

## Quand Clap en propose de lui-même

- Dans le programme (`prolonger_programme`), place **de temps en temps** une série : environ une par tranche de 10 à 15
  jours, de 2 à 4 parties, sur des jours qui se suivent, à la même heure. Chaque entrée du plan porte alors `serie` =
  {id, partie, total} et le titre de la série. Choisis des histoires qui ont vraiment assez de matière (une vraie suite de
  rebondissements), jamais une histoire qu'on étire : **les grandes affaires et les grands sujets de la carte de la demande**
  (`recettes/demande.md`), ceux que le public regarde déjà en masse, sont faits pour ça. Chaque entrée porte la `preuve` de
  son sujet, la même pour toute la série, et chaque partie a son propre angle (un moment fort par partie).
- Dans les idées (`autres_idees`, `tendances`), une idée sur 6 ou 7 peut être une série : ajoute `parties` (2 à 4) à l'idée,
  avec sa `preuve` comme toute idée.
- Si les statistiques montrent que les séries de ce compte marchent mal (beaucoup moins de vues de la partie 1 à la partie
  2 que pour d'autres chaînes, voir plus bas), espace-les ; si elles marchent bien, rapproche-les. Retiens-le dans les goûts.

## Ce qu'on mesure

- Pour une série, compare les parties entre elles : **la part de spectateurs qui revient** (vues de la partie k ÷ vues de
  la partie 1) et la rétention de chaque partie. Écris-le dans `series.<sid>.analyse` (une ou deux phrases) quand les
  chiffres de toutes les parties sont là. Une chute forte entre deux parties : la coupe n'était pas assez forte.
