# Les vidéos dans d'autres langues (Clap Pilote)

Ce fichier n'existe que dans Clap Pilote. Il complète `CLAUDE.md`.

## La demande `traduire` {video, langue, vers_compte}

Crée la vidéo `<id>-<langue>` dans `donnees/comptes/<vers_compte>/videos/` : traduis et **adapte** le texte (jeux de mots, références, unités), vérifie qu'il dit la même chose, écris `texte.txt`, `texte_joue.txt`, et un `reglages.json` dans le dossier de la vidéo : {"langue": "<langue>", "voix": {"id": <voix native de cette langue, prise dans ses voix ElevenLabs>, "modele": "eleven_v4"}}. Copie `plans.tsx` et `config.json`, **traduis tous les textes affichés** dans `plans.tsx`. État de `vers_compte` : vidéo sur la case « Écrite » avec `accroches` (une seule : l'accroche traduite), `accroche_choisie` = 0, `texte` (le story-board traduit), `prix_voix`, `caracteres`, `traduction_de`. La suite se fait par la décision habituelle (« Je paie la voix » = accord pour la voix, ou Pilote dans son plafond) ;
au montage (`payer_voix` puis `monter`), recale les plans sur le nouveau `phrases.txt`. Ajoute {langue, video, compte, compte_nom, titre} à `traductions` de la vidéo d'origine.

## Bien traduire

- **Adapter, pas traduire mot à mot** : un jeu de mots devient un jeu de mots de la langue (ou disparaît), une référence française
  devient une référence que ce public connaît, les unités suivent le pays (miles et pieds pour l'anglais américain si la chaîne
  vise les États-Unis), les nombres s'écrivent à la façon de la langue.
- **Les mêmes faits** : relis la version traduite phrase par phrase contre l'originale ; aucun fait ajouté, aucun fait perdu.
- **L'accroche** se réécrit pour cette langue (6 à 12 mots, le plus étonnant d'abord) : relance `outils/ecriture.py` sur la
  nouvelle vidéo avant de calculer le prix de la voix.
- **La voix** : une voix dont c'est la langue maternelle, prise dans ses voix ElevenLabs (`python3 outils/voix.py --voix-du-compte`) ;
  s'il n'en a aucune, dis-lui en une phrase comment en ajouter une (site ElevenLabs › Voices › Library, filtre de langue).
- **L'écran** : tous les textes de `plans.tsx` (titres, légendes, étiquettes, questions de quiz) sont traduits ; vérifie sur la
  planche qu'aucun texte plus long ne déborde.
- Le contrôleur vérifie la nouvelle vidéo comme les autres (voix contre `texte.txt`, planches, textes de publication dans la langue).
