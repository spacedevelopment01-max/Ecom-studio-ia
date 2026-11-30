(Copie personnelle du vendeur seulement : les recettes y sont en clair, lis-les directement dans `recettes/`.)
Lance Clap : `python3 outils/comptes.py preparer` ; si la page ne répond pas (`curl -s http://localhost:4317/api/ping`),
démarre-la en arrière-plan (`node app/serveur.mjs`). Relis `donnees/gouts.md` (goûts pour tous les comptes), mets à jour les
crédits (`python3 outils/voix.py --credits`, gratuit, seulement si une clé est enregistrée). Dis en une phrase à l'utilisateur
que Clap est ouvert dans son navigateur et qu'il laisse cette fenêtre ouverte, puis entre dans la boucle de travail décrite
dans CLAUDE.md (`python3 outils/attendre.py`, traiter chaque demande dans son compte avec `--compte`, recommencer).
