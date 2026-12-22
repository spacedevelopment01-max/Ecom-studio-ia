# Apprendre de chaque chaîne

Lue pour les demandes de résultats (`resultats`, `lire_resultats`, `bilan_stats`). Tout est gratuit.

- **Ce qui compte** : la part des gens **restés au lieu de faire défiler** (`reste`), puis la part regardée jusqu'au bout (`fin`), puis la seconde où ils partent (`depart`). **Pas le nombre de vues** : depuis août 2026, YouTube compte une vue dès la première image, même pour quelqu'un qui passe aussitôt.
- **Une seconde de départ dans les 5 premières secondes** veut dire : le crochet ou le verrou n'a pas tenu. Écris-le dans l'`analyse` de la vidéo et change de forme à la vidéo suivante.
- `outils/bilan_accroches.py --compte <compte> --ecrire` fait le bilan par levier, sujet, angle, durée et style, et range ses règles dans `apprentissage.json` (seulement à partir de 3 vidéos notées et d'un écart net), lu avant chaque proposition.
- `outils/mesures.py` range les chiffres de chaque réseau tels quels (un chiffre absent n'est jamais deviné). `--causes` relie les plus fortes chutes de la courbe à la phrase dite et au plan à l'image : des pistes, jamais des certitudes. `--juge` dit, à partir de 5 vidéos, si le juge du début suit les vrais chiffres. `--diversite` dit ce qui revient trop dans les 20 dernières vidéos (au-delà de 40 %, varie-le).
- **Pour trancher une vraie question** (« les accroches en scène gardent-elles plus que les questions ? ») : `outils/experience.py --preparer` prépare 12 paires de vidéos qui ne diffèrent que par une chose, l'ordre de chaque paire tiré au sort. C'est toujours le client qui publie. `--bilan` ne conclut qu'à partir de 6 paires complètes, et dit « associé à », jamais « grâce à ».
