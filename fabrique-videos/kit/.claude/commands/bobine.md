Lance Bobine : `python3 outils/comptes.py preparer`, démarre la page en arrière-plan (`node app/serveur.mjs`), relis
`donnees/gouts.md` (goûts pour tous les comptes), mets à jour les crédits (`python3 outils/voix.py --credits`, gratuit,
seulement si la clé est définie), dis à l'utilisateur d'ouvrir http://localhost:4317, puis entre dans la boucle de travail
décrite dans CLAUDE.md (`python3 outils/attendre.py`, traiter chaque demande dans son compte avec `--compte`, recommencer).
