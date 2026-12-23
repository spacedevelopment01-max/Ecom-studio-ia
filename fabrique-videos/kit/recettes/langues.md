# Les vidéos dans d'autres langues (Clap Pilote)

Ce fichier n'existe que dans Clap Pilote. Il complète `CLAUDE.md`.

## La demande `traduire` {video, langue, vers_compte}

Crée la vidéo `<id>-<langue>` dans `donnees/comptes/<vers_compte>/videos/` : traduis et **adapte** le texte (jeux de mots, références, unités), vérifie qu'il dit la même chose, écris `texte.txt`, `texte_joue.txt`, et un `reglages.json` dans le dossier de la vidéo : {"langue": "<langue>", "voix": …} (« La voix », plus bas). Copie `plans.tsx` et `config.json`, **traduis tous les textes affichés** dans `plans.tsx`. État de `vers_compte` : vidéo sur la case « Écrite » avec `accroches` (une seule : l'accroche traduite), `accroche_choisie` = 0, `texte` (le story-board traduit), `prix_voix`, `caracteres`, `traduction_de`. La suite se fait par la décision habituelle (« Je paie la voix » = accord pour la voix, ou Pilote dans son plafond) ;
au montage (`payer_voix` puis `monter`), recale les plans sur le nouveau `phrases.txt`. Ajoute {langue, video, compte, compte_nom, titre} à `traductions` de la vidéo d'origine.

## Bien traduire

- **Adapter, pas traduire mot à mot** : un jeu de mots devient un jeu de mots de la langue (ou disparaît), une référence française
  devient une référence que ce public connaît, les unités suivent le pays (miles et pieds pour l'anglais américain si la chaîne
  vise les États-Unis), les nombres s'écrivent à la façon de la langue.
- **Les mêmes faits** : relis la version traduite phrase par phrase contre l'originale ; aucun fait ajouté, aucun fait perdu.
- **L'accroche** se réécrit pour cette langue (6 à 12 mots, le plus étonnant d'abord) : relance `outils/ecriture.py` sur la
  nouvelle vidéo avant de calculer le prix de la voix.
- **La voix**, dans cet ordre :
  1. la chaîne d'arrivée parle déjà cette langue (`langue` dans son `reglages.json`) : sa voix, ou la voix de sa troupe qui a ce style ;
  2. sinon, avec une voix gratuite (`"moteur": "qwen"` dans le `reglages.json` de la chaîne) ou sans clé ElevenLabs : **une voix gratuite de
     cette langue**. Celle qui a déjà lu une traduction sur cette chaîne (un `voix/q-…/voix.json` avec cette `langue`), sinon crée-la, une
     seule, du genre de la voix d'origine (`recettes/voix-creation.md`, en ajoutant `--langue <langue>`). `"voix"` = {"id", "nom", "moteur":
     "qwen"}, `voix_video` = son id, `prix_voix` = 0. Voix gratuite pas installée : `etat.py erreur`, dis-lui où l'installer (Coulisses ›
     Tes vidéos › La voix) ;
  3. sinon une voix dont c'est la langue maternelle, prise dans ses voix ElevenLabs (`python3 outils/voix.py --voix-du-compte`) : `"voix"` =
     {"id", "modele": "eleven_v4"} ; s'il n'en a aucune, dis-lui en une phrase comment en ajouter une (site ElevenLabs › Voices › Library,
     filtre de langue).
- **L'écran** : tous les textes de `plans.tsx` (titres, légendes, étiquettes, questions de quiz) sont traduits ; vérifie sur la
  planche qu'aucun texte plus long ne déborde.
- **Rien à refaire de l'écriture** : ni 10 accroches, ni Shorts décortiqués, ni épreuve de clarté (`traduction_de` le dit à `outils/ecriture.py`).
- Le contrôleur vérifie la nouvelle vidéo comme les autres (voix contre `texte.txt`, planches, textes de publication dans la langue).

## Une chaîne dans une autre langue

Quand le client demande une chaîne en anglais, en espagnol… (dans sa phrase, ou par `message` avant sa première vidéo) : **d'abord**
`python3 outils/etat.py langue <en|es|pt|de|it|…> --compte <compte>`. Sans elle, sa voix lit avec l'accent français et ses sous-titres se
calent mal. Ensuite tout ce que ses spectateurs voient ou entendent est dans cette langue (nom, présentations, accroches, textes, écran,
publication, chaque recherche de `outils/demande.py`) ; tout ce que le client lit dans Clap reste en français. Ses voix gratuites se créent
(les voix prêtes ne parlent que français) : `recettes/voix-creation.md`.
