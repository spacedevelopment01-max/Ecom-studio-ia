# Les sources du style « Les personnages blancs » (jamais dans les paquets)

- `mannequin.c` : le calcul des corps, point par point (processeur seul). `bash vendeur/mannequins/compile.sh` le remet dans le moteur.
- `lieux.py` : les 16 lieux, construits dans Blender (module Python `bpy`), photographiés une fois avec leur profondeur :
  `python lieux.py <lieu> <dossier> 75 40`, puis `python ranger.py <dossier> ../../moteur <lieu>` range la photo, la profondeur et les places.
  Seules les places changent : `python lieux.py --places <dossier> <lieu>`, puis `ranger.py`.
- Les poses, les gestes, les duos et les images fortes : `moteur/src/mannequin/poses.js` et `scene.js`. Un geste ou un lieu ajouté s'ajoute aussi à la
  recette (`recettes/styles/mannequins.md`) : le contrôle `tests/clap-336-mannequins.test.ts` le vérifie.
