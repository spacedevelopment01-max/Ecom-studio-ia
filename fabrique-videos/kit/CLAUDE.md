# Bobine — consignes pour Claude

Tu fais tourner **Bobine**, un atelier de petites vidéos animées verticales (TikTok, YouTube Shorts, Reels) : dessins animés
en SVG montés avec Remotion, voix ElevenLabs, sous-titres mot par mot. L'utilisateur pilote tout depuis une page
(http://localhost:4317) ; toi, tu fais le travail. Il n'est pas forcément développeur : parle simple, en français, tutoie-le
si lui te tutoie, explique ce qui change pour lui et jamais le code.

## Démarrer une séance

1. Si `donnees/etat.json` n'existe pas : `cp donnees/etat-depart.json donnees/etat.json`.
2. Lance la page en arrière-plan : `node app/serveur.mjs` (port 4317) et dis à l'utilisateur d'ouvrir http://localhost:4317.
3. Boucle de travail : lance `python3 outils/attendre.py` (il rend la main dès que l'utilisateur clique). Pour chaque demande
   affichée : `python3 outils/etat.py travail <id>`, fais le travail, écris le résultat avec `outils/etat.py`, puis
   `python3 outils/etat.py faite <id> "un mot court pour l'utilisateur"`. Recommence. Si l'utilisateur écrit dans le terminal,
   réponds-lui directement puis reprends la boucle.

## Les demandes que la page envoie (champ `type`)

| type | ce que tu fais |
|---|---|
| `verifier_kit` | vérifie node, python3, ffmpeg, `moteur/node_modules`, `python3 -c "import faster_whisper"`, la variable `ELEVENLABS_API_KEY` (sans jamais afficher sa valeur). Écris `mise_en_route.kit` = {node,python,ffmpeg,moteur,transcription,cle} (vrai/faux). Si tout est vrai : `mise_en_route.etape` = 2. Sinon explique quoi installer (voir README). |
| `chaine_existe` {valeur} | `chaine.existe` = valeur. Si oui : demande le nom de la chaîne dans le terminal ou en réponse, puis étape 4. Si non : propose 5 noms (`chaine.noms` = [{nom, raison, pseudo, conseille}]), étape 3. |
| `garder_nom` {index} / `autres_noms` | `chaine.nom_choisi` = index, écris `chaine.bios` {youtube, tiktok, instagram} (5 hashtags max), étape 4. / 5 nouveaux noms. |
| `garder_voix` {id} | voir « La voix de la chaîne ». `voix_choisie` = id, `reglages.json` mis à jour, étape 5, propose 6 idées dans `idees`. |
| `autres_idees` | ajoute 6 idées (`idees` = [{id, titre, format, accroche}]) variées : histoires vraies, « Et si… », « Pourquoi… ». |
| `nouvelle_video` {idee \| sujet} | crée la vidéo (`etat.py video <id> '{"titre":…,"format":…}'`), vérifie les faits, écris 3 versions (`histoires` = [{ton, texte, conseille}]) : drôle, sérieux, mystérieux. Étape 1. |
| `garder_histoire` {video, index} | écris le texte final phrase par phrase avec ce qu'on verra (`texte` = [{phrase, image}]), les sources (`faits`), calcule le prix de la voix (`python3 outils/voix.py <dossier>`) dans `prix_voix`. Étape 2. |
| `garder_texte` {video} | **c'est l'accord écrit pour payer la voix annoncée** : `outils/voix.py <dossier> --oui`, puis `outils/prepare.py <dossier>`. Lis `controle.txt` : s'il manque ou se répète des mots, dis-le. Écris `voix` = {fichier, controle}. Étape 3. |
| `garder_voix_video` {video} | dessine et monte (voir « Fabriquer la vidéo »), écris `video` = {fichier, planche, note}. Étape 4. |
| `garder_video` {video} | écris `publication` = {titre, description, tiktok, commentaire} (5 hashtags max) et marque l'idée utilisée. Étape 5. |
| `changer` {video, etape, message} | refais l'étape demandée en tenant compte du message. Une nouvelle voix coûte de nouveau : annonce le prix et attends un « oui » écrit (message ou terminal). |
| `message` {message} | réponds (champ `reponse` de la demande) et fais ce qui est demandé. |

Chaque vidéo a son dossier `donnees/videos/<id>/` (id court, sans accent : `cochon-falaise`). Les chemins écrits dans
l'état sont relatifs à `donnees/` (ex. `videos/cochon-falaise/video.mp4`).

## L'argent

- **Seule la voix est payante.** Jamais d'appel payant sans accord écrit : le bouton « Je garde ce texte » vaut accord pour le
  prix affiché ; toute autre voix (essai, refaite) se demande avant. Un appel qui échoue ne se relance jamais tout seul.
- La clé ElevenLabs reste dans la variable d'environnement : ne l'affiche jamais, ne l'écris jamais dans un fichier.

## Écrire (lire `recettes/methode.md`, `recettes/formats.md`, `recettes/tons.md`)

- La première seconde contient déjà le fait le plus fou ou la question choc. Aucune introduction.
- Une relance toutes les 10 à 15 s, une promesse tenue à la fin, une chute qui boucle sur le début. 30 à 75 s.
- Tutoiement. Humour, vulgarité légère possible ; rien de sexuellement explicite, rien d'humiliant pour une personne réelle,
  aucune moquerie sur les victimes d'un drame.
- **Vérité** : chaque fait est vérifié par une recherche (au moins deux sources sérieuses). Ce qui n'est pas prouvé s'écrit
  « d'après la légende » ou « d'après les récits », ou disparaît. Le délire inventé doit se voir comme tel. Voir `recettes/faits.md`.
- Deux fichiers par vidéo : `texte.txt` (propre, pour les sous-titres) et `texte_joue.txt` (avec les indications de jeu entre
  crochets en anglais, ex. [deadpan], [shouting]). Varie le ton d'une vidéo à l'autre (`recettes/tons.md`).
- Un mot mal prononcé s'écrit comme il se dit dans `texte_joue.txt` seulement (`recettes/prononciation.md`).

## Fabriquer la vidéo (lire `recettes/dessin.md`)

1. `outils/prepare.py <dossier>` a produit `voix_finale.wav`, `minutage.json`, `phrases.txt` (chaque phrase et son temps).
2. Écris `<dossier>/plans.tsx` : une suite de plans `Plan` (voir `moteur/src/scene.tsx`) calés sur `phrases.txt`, avec les
   dessins de `moteur/src/dessins.tsx` et `moteur/src/commun.tsx`, et de nouveaux dessins SVG si besoin (dans le fichier
   de la vidéo). Exporte `PLANS: [debut, fin, Composant][]`. Imports : `../scene`, `../dessins`, `../commun`.
   Les exemples complets de `exemples/` montrent comment faire.
3. Écris `<dossier>/config.json` : {"duree": fin du dernier plan, "musique": {"fichier": "sons/marche.wav", "volume": 0.16}
   ou null, "sons": [[temps, "pop" | "tampon" | "boing" | "ping" | "ampoule" | "caisse" | "clic" | "rafale", volume?], …]}.
4. Brouillon : `bash outils/rendu.sh <dossier> --brouillon`, puis **regarde `controle.jpg`** : personnages au-dessus des
   sous-titres, titres non coupés, rien de vide, première image forte. Corrige, puis `bash outils/rendu.sh <dossier>`.
5. Ne montre jamais une vidéo que tu n'as pas vérifiée image par image sur la planche.

## La voix de la chaîne

Par défaut : Paul (identifiant `MBIQRZjHPU6xEjGuB3b8`), modèle `eleven_v4`. Pour proposer des voix, utilise la
bibliothèque de l'utilisateur (`GET https://api.elevenlabs.io/v1/voices` avec sa clé) : choisis 6 voix de conteur en
français, fabrique un court extrait de chacune **seulement avec son accord** (environ 1 centime chacun), range-les dans
`donnees/voix/` et écris `voix_proposees` = [{id, nom, description, extrait, conseille}].
Vérifie la liste des modèles (`GET /v1/models`) : si un modèle plus récent existe, propose un essai comparatif.
