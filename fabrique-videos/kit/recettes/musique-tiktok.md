# Le son TikTok conseillé

Sur TikTok, une vidéo portée par un son qui monte en ce moment est davantage montrée. Clap ne peut pas mettre lui-même une
musique de TikTok dans la vidéo : ces sons ne s'ajoutent que dans l'application, au moment de publier. Clap **conseille** donc
un son, et prépare une version de la vidéo **sans sa musique** sur laquelle on l'ajoute.

## Quand le conseiller (à `monter`, avec les textes de publication)

- **Oui, presque toujours** : les vidéos sans voix ou presque (conversation SMS à lire, simulations, illusions, toute vidéo
  où la musique porte tout).
- **Une vidéo racontée : non, sauf si l'utilisateur le demande.** La voix porte tout, et un son conseillé l'oblige à l'ajouter
  lui-même dans TikTok : la vidéo ne peut plus partir toute seule. S'il le demande : un son qui colle à l'ambiance, bas, sous la
  voix (indique un volume de 10 à 20 %).
- **Jamais** : un sujet triste ou grave, une vidéo dont la musique est celle choisie par l'utilisateur (`perso/…`), ou quand rien
  ne colle vraiment. Mieux vaut aucun conseil qu'un son plaqué.

## Trouver le son

1. Cherche sur le web (au moins 2 sources récentes, de moins de 7 jours) les sons qui montent sur TikTok **en France** :
   le centre des créateurs de TikTok (« Creative Center », chansons populaires, France, 7 derniers jours) et des articles
   récents sur les sons du moment.
2. Choisis celui qui va avec la vidéo : son rythme (la coupe la plus forte de la vidéo tombe sur un temps fort), son
   ambiance, son public. Jamais un son lié à une actualité tragique, ni un son aux paroles déplacées pour le ton du compte.
3. **Compte professionnel** (`tiktok_pro` = true dans l'état du compte) : TikTok ne lui ouvre que sa bibliothèque
   commerciale. Ne conseille alors qu'un son de cette bibliothèque. Si on ne sait pas (`tiktok_pro` absent), conseille le
   son du moment et ajoute un `secours` pris dans la bibliothèque commerciale.
4. Ne devine jamais : si tu ne trouves pas de source récente fiable, ne conseille rien.

## Ce que tu écris

- `son_tiktok` dans la vidéo = {titre, artiste, moment (« à partir de 0:12 », le passage qui colle), volume (« 100 % » pour
  une vidéo sans voix, « 15 % » sous une voix), pourquoi (une phrase : pourquoi ce son, et depuis quand il monte, avec la
  date), secours?, verifie_le (AAAA-MM-JJ)}.
- La version sans musique : `python3 outils/rendu.py <dossier> --sans-musique` (rapide : seul le son est refait) ; écris
  `video.tiktok` = `videos/<id>/video-tiktok.mp4`.
  Pour `echappe`, `course` et `descente` : `python3 outils/physique/tiktok.py <dossier>` ; pour une illusion :
  `python3 outils/illusions/sans_musique.py <dossier>` (leur musique est dans la piste voix ; `rendu.py --sans-musique`
  renvoie de lui-même vers ces deux outils).
- Le texte TikTok de `publication` ne cite pas le son (on l'ajoute dans l'appli, TikTok l'affiche tout seul).
- Un son monte et retombe vite : si la vidéo sort plus de 5 jours après `verifie_le`, revérifie-le (ou retire le conseil).

## Ce qui se passe ensuite

- Sur la page de la vidéo et dans « À publier » sur son téléphone, l'utilisateur voit le son conseillé et télécharge la version sans
  musique pour TikTok (la version avec musique reste pour YouTube et Instagram).
- Avec la publication automatique (Clap Pilote), la vidéo part toute seule partout **sauf sur TikTok** ; à l'heure prévue,
  une alerte sur le téléphone (si les alertes sont activées) dit le son à ajouter et joint la vidéo.
- Depuis 3.21, le client peut choisir, dans Coulisses › Diffusion, que TikTok la reçoive **en brouillon** : elle part alors
  aussi sur TikTok, dans sa version sans musique, et attend dans son application qu'il ajoute le son et la publie lui-même.
  Ce choix est le sien (`publication_auto.tiktok_brouillon`) : n'y touche jamais.
