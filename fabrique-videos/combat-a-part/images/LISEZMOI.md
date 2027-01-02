# Le combat « Braise contre Givre », fait à partir d'une seule image

Hors de Clap, à la demande du propriétaire (« Ne met rien dans clap encore »). Rien ici n'est lu par Clap.

`planche.png` : l'image de neuf cases envoyée par le propriétaire le 1er janvier 2027 (personnages inventés).

L'ordre de fabrication (tout est gratuit et se calcule sur l'ordinateur) :

1. `decoupe.py` : les neuf cases.
2. `un.sh` et `agrandir.cjs` : chaque case agrandie quatre fois (Real-ESRGAN, paquet npm webgpu-video-upscaler, licence MIT).
3. `detoure.cjs` : les personnages détourés (modèle ISNet du paquet npm @imgly/background-removal-node, licence AGPL : outil de
   travail seulement, à ne jamais livrer dans Clap).
4. `prep.py` : chaque scène séparée en plans, décor rebouché derrière les personnages ; `gros.py` : les gros plans.
5. `moteur.py` et `film.py` : caméra, profondeur, feu, fumée, pierres, glace, éclairs, textes ; 23 prises calées sur 150 temps
   par minute. `film.py vues sortie.jpg 270 1.0 2.0` montre des images précises.
6. `son.py` : la musique composée et les chocs (sons libres de la banque de Clap, aucun souffle).
7. `rendu.sh` : le film, en quatre tranches en même temps.

Les chemins de travail des scripts pointent vers un dossier temporaire : à adapter avant de relancer.
