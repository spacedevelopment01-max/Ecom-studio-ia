# 🔵 La balle va-t-elle s'échapper ? (`echappe`)

Une ou plusieurs balles lumineuses rebondissent dans un cercle percé d'une ouverture qui tourne (ou dans des anneaux
emboîtés). Le spectateur attend l'évasion. **Sans voix, rien à payer** : l'ordinateur calcule tout, la trajectoire et le
son. Ce n'est pas un dessin animé : c'est une vraie simulation, et c'est elle qui décide de l'issue.

## Quand l'utiliser
- Pour faire vivre une chaîne entre deux histoires racontées, ou pour une chaîne « satisfaisante » (vidéos qu'on regarde
  jusqu'au bout sans savoir pourquoi). Ces vidéos marchent sans le son et se revoient en boucle.
- Jamais pour raconter un fait : il n'y a rien à vérifier, mais rien à apprendre non plus. Une à trois par semaine au plus
  sur une chaîne d'histoires, davantage sur une chaîne dédiée.

## La fabrication (dossier de la vidéo = D)
1. `python3 outils/physique/echappe.py D --graine auto --compte <compte>` (moins de 30 s de calcul en général).
   Options : `--regle couches|grossit|naissance|accelere` (sinon la graine choisit), `--accroche "…"`,
   `--duree tres_courte|courte|moyenne` (sinon : la durée de la vidéo, ou celle de la chaîne ; plus long devient `moyenne`),
   `--son notes` (par défaut) ou `--son kit:musiques/suspense.wav`.
   Il écrit tout : `medias/echappe.json` et `.bin`, `voix_finale.wav` (tout le son), `config.json` (`"sousTitres": "aucun"`,
   `"musique": null`), `minutage.json` sans mots, `phrases.txt`, `evenements.json`, `physique.json`, `son_tiktok.wav`, et
   note la graine dans le registre du compte.
2. `plans.tsx` = `exemples/styles/echappe.tsx`, tel quel (la durée vient de `config.json`).
3. `python3 outils/rendu.py D`, puis `python3 outils/physique/controle.py D` : **regarde `planche-secondes.jpg` en entier**
   (une image par seconde), vérifie la sonie (-14 LUFS, à 1 près) et le calage du son (0 ms attendu).
4. Dans l'état de la vidéo : `sans_voix` = true. `python3 outils/verifier.py …` comme pour toute vidéo.
5. Version TikTok (avec les textes de publication, dans `monter`) : `python3 outils/physique/tiktok.py D` → `video-tiktok.mp4`, sans la musique ni
   les notes (il ne reste que de légers souffles quand un anneau se brise).

## Les règles (la graine en tire une si tu n'en donnes pas)
| règle | ce qu'on voit | compteurs |
|---|---|---|
| `couches` | 8 à 12 anneaux emboîtés qui tournent ; quand la balle passe une ouverture, l'anneau éclate | Rebonds, Anneaux |
| `grossit` | la balle grossit à chaque rebond ; elle peut devenir trop grosse pour sortir (« Coincée ! ») | Rebonds, Taille |
| `naissance` | chaque rebond de la balle blanche fait naître une balle ; la vidéo finit quand la première sort | Rebonds, Balles |
| `accelere` | la balle va plus vite à chaque rebond, l'ouverture est étroite | Rebonds, Vitesse |
Le chronomètre tourne en haut ; la règle est écrite en clair sous les compteurs pendant toute la vidéo.

## Le début

- **Image 0** : les anneaux tournent déjà, la balle bouge déjà, et **une vraie question, 4 à 8 mots**, qui dit l'enjeu concret : le nombre d'anneaux, la règle qui complique tout (« Elle grossit à chaque rebond. Elle sortira ? »). Le calcul en propose une ; `--accroche` ou `<Echappe accroche="…" />` la remplace sans rien recalculer.
- Jamais une promesse que la physique ne tient pas (« elle va réussir » : on n'en sait rien avant le calcul).
- **Juste après** : le premier anneau qui cède, ou le compteur qui monte.
- **Les 3 accroches proposées** = 3 règles, chacune avec sa question. Varie la forme d'une vidéo à l'autre : la question, le pari (« Tu paries combien de rebonds ? »), le nombre (« 11 anneaux. Elle sortira ? »).
- **Leviers** : `satisfaction`, `camp`. **Le piège** : une question qui ne dit pas l'enjeu.

## Varier d'une vidéo à l'autre
- **Une graine nouvelle à chaque vidéo** (`--graine auto --compte <compte>`) : couleurs, vitesse, gravité, ouvertures,
  sens de rotation, nombre d'anneaux, gamme et timbre de la mélodie changent. Même graine = même vidéo, à l'image près.
- Le registre `donnees/comptes/<compte>/physique-faites.json` garde, par format, chaque graine utilisée (graine, vidéo,
  date, résumé : règle, issue, rebonds). `--graine auto` ne reprend jamais une graine du registre.
- Alterne les règles (pas deux fois la même de suite) et les issues : si les trois dernières finissent par « Évadée ! »,
  une partie « grossit » peut finir « Coincée ! ». Ne relance jamais un calcul pour changer l'issue : c'est la physique qui
  la décide, et c'est ce qui rend ces vidéos honnêtes.

## Le son
- Par défaut : une nappe d'accords douce, et **à chaque rebond la note suivante d'une mélodie**, prise dans l'accord du
  moment (jamais une fausse note, jamais un bruit sec répété) ; une cloche quand un anneau casse ; un arpège à l'évasion.
  Quand les rebonds se bousculent (règle `naissance`), les notes trop proches sont regroupées et plus douces.
- `--son kit:musiques/<fichier>.wav` : seulement une musique du kit, sans aucune note (si l'utilisateur ne veut pas de son
  aux rebonds).
- **Son TikTok** (`recettes/musique-tiktok.md`) : oui, presque toujours, c'est une vidéo sans voix. Conseille un son
  du moment au volume 100 %, et donne `video-tiktok.mp4` (faite par `outils/physique/tiktok.py`, PAS par
  `rendu.py --sans-musique`, qui garderait la musique : elle est dans `voix_finale.wav`).

## La publication
- Le titre reprend l'accroche ; la description dit la règle en une phrase et que tout est calculé par la physique.
- Une question pour les commentaires vient naturellement (« Tu avais parié sur combien de rebonds ? »).

## Les pièges
- Ne coupe pas la vidéo avant la fin du calcul : la durée de `config.json` contient les 3,4 s de l'issue.
- Ne change pas le texte du compteur à la main : il vient du calcul (le nombre de rebonds est le vrai).
- Une règle `naissance` très chargée (50 balles) est spectaculaire mais fatigue : garde-la rare.
- Le relecteur doit regarder la planche : une balle qui sortirait de l'écran avant l'évasion, un anneau qui ne casse pas.
- `outils/verifier.py` affiche « vérifie que chaque bulle reste assez longtemps » pour toute vidéo sans voix : ici, ça ne
  concerne rien (pas de bulle).
