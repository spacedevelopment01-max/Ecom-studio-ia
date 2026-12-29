# Les publications de Clap, faites avec Clap

Dix vidéos verticales qui présentent Clap, chacune dans un style de Clap différent, avec la voix gratuite et les vrais outils de Clap
(`outils/rendu.py`). Rien n'est payant.

- `plans/<nom>.tsx` : les plans. `T(2)` = le début de la phrase 2, `T(2,'style')` = le moment où la voix dit « style », `F(2)` = la fin de la
  phrase 2 ; `R(…)` = la même chose, comptée depuis le début du plan en cours.
- `commun.tsx` : ce que les vidéos partagent (l'adresse du site, le vrai écran de Clap dans un ordinateur, la conversation posée sur un fond uni).
- La chambre de nuit de `p-peur` (`medias/nuit-*.mp4`) vient des prises en vraie 3D du film de présentation, `nuit-eteint.mp4` avec l'icône effacée de l'écran.
- `monter.py <nom> <dossier de Clap> <dossier des voix> <médias>` : remplace les temps par ceux de la voix et prépare le dossier de la vidéo.
- `dialogue.py <voix A> <voix B> <dossier rendu>` : pour la conversation par messages, deux voix enregistrées à part et remises l'une après l'autre.
- `fiches.json` : pour chaque vidéo, le dossier de sa voix et ses réglages (style, musique, sous-titres). Un réglage n'est jamais une voix payante.

Règles de ces vidéos : aucun faux client ni faux avis ; un dessin animé présenté comme fait par Clap seul l'a vraiment été ; aucune personne ; ni bois,
ni feutrine, ni laine. Le rendu passe par `outils/rendu.py` du Clap d'essai (gratuit, sur la machine). Les vidéos finies ne sont pas dans le dépôt.
