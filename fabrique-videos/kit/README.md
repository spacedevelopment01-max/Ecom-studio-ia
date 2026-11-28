# Bobine — l'atelier de vidéos animées

Bobine fabrique de petites vidéos animées verticales (TikTok, YouTube Shorts, Reels) avec Claude : histoires vraies et
absurdes, « Et si… », « Pourquoi… », sketchs. Tu choisis sur une page, Claude écrit, vérifie les faits, fait la voix,
dessine, monte et prépare la publication.

## Ce qu'il te faut

- Un ordinateur Mac ou Linux (Windows : avec WSL).
- **Claude Code** (abonnement Claude).
- Un compte **ElevenLabs** pour les voix (le seul coût : environ 10 centimes pour 30 secondes de voix).
- Node 18 ou plus, Python 3.10 ou plus, FFmpeg. Le script d'installation les vérifie.

## Installer (une seule fois)

```bash
bash installer.sh
```

Il installe le moteur vidéo, l'outil de transcription (environ 500 Mo la première fois) et fabrique les bruitages.

Ta clé ElevenLabs se met dans une variable d'environnement, jamais dans un fichier du kit :

```bash
export ELEVENLABS_API_KEY="ta-clé"     # à mettre dans ~/.zshrc ou ~/.bashrc pour ne pas la retaper
```

## Utiliser

1. Ouvre un terminal dans ce dossier et lance `claude`.
2. Tape **/bobine**. Claude ouvre la page http://localhost:4317.
3. Suis les étapes sur la page. Si un jour rien ne bouge, tape **/suite** dans le terminal.

Ce que la page sait faire : créer ta chaîne (nom, présentations), choisir ta voix, proposer des idées et un **plan de
30 jours** (1 à 4 vidéos par jour, avec le jour et l'heure de publication de chacune), fabriquer chaque vidéo en 5 étapes avec « je garde » à chaque fois, préparer la publication (titre,
description, couverture, boutons Copier), noter tes **résultats** pour que les vidéos suivantes s'améliorent, retenir
**tes goûts** pour toujours, suivre tes **crédits** de voix, et gérer **plusieurs chaînes** : clique sur le nom du
compte en haut à droite pour passer de l'une à l'autre ou en ajouter une (chacune a ses vidéos, son plan, sa voix et ses goûts).

Claude t'annonce le prix de chaque voix et attend ton accord avant de dépenser quoi que ce soit.

## Ce qu'il y a dedans

- `app/` : la page de commande. `CLAUDE.md` : les consignes de Claude. `recettes/` : la méthode (garder les gens
  jusqu'au bout, varier les tons, vérifier les faits, prononciation, dessin).
- `moteur/` : le moteur vidéo (Remotion) et la bibliothèque de dessins. `exemples/` : huit vidéos complètes à imiter.
- `outils/` : voix, préparation de la voix, rendu, suivi des demandes. `donnees/` : ta chaîne et tes vidéos.

## Licences — à lire

- **Bobine** : voir `LICENCE.md` (usage illimité pour tes vidéos, revente interdite).

- **Remotion** (le moteur vidéo) est gratuit pour un particulier ou une entreprise de 3 personnes au plus. Au-delà, il faut
  une licence Remotion (https://www.remotion.dev/license). Elle n'est pas comprise dans Bobine.
- La police **Lilita One** est sous licence SIL Open Font License (`moteur/public/OFL-Lilita.txt`).
- Les voix ElevenLabs : vérifie que ton abonnement ElevenLabs autorise l'usage commercial avant de monétiser tes vidéos.
- Les faits sont vérifiés par Claude, mais tu restes responsable de ce que tu publies.
