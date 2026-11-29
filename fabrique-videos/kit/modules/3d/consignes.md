# Nouveauté « Explications en 3D » (style `3d`)

L'utilisateur a acheté cette nouveauté : Clap peut faire des vidéos **« comment ça marche » en vraie 3D**, avec la lumière du
soleil, des ombres douces, de l'eau, une caméra qui vole autour de l'objet et une **vue en coupe** qui montre l'intérieur.
Exemple complet, à lire avant la première vidéo : `modules/3d/exemple-ecluse.tsx` (« Comment une écluse fait monter un
bateau », 45 s) et son `modules/3d/exemple-ecluse-config.json`. Les briques sont dans `moteur/src/modules/3d/index.tsx`.

## Quand proposer ce style

- Un **mécanisme** qu'on comprend mieux en le voyant bouger : une machine, un ouvrage (écluse, pont-levis, barrage, phare),
  un phénomène (marée, volcan, éclair), le corps (le cœur, l'oreille), un objet du quotidien (chasse d'eau, serrure,
  frigo), une invention ancienne.
- Pas pour une histoire avec des personnages qui parlent (c'est le dessin animé), ni pour un fait divers (images réelles).
- Le style `3d` s'ajoute aux 12 autres : il est proposé dans les idées et le plan **de temps en temps** (une vidéo sur 5
  ou 6 au plus, dans les catégories du compte qui s'y prêtent : science, « pourquoi », histoire, « le saviez-vous »).
  Si le compte a choisi ses styles et que `3d` n'y est pas, ne le propose pas.

## Écrire

- La logique d'écriture est celle d'une **explication** : l'accroche dit le résultat étonnant (« 300 tonnes montent de
  3 mètres sans pompe »), puis les étapes dans l'ordre, une par phrase, puis **la question que tout le monde se pose**
  aux deux tiers (« Mais pourquoi la porte ne cède pas ? »), et une chute qui boucle sur l'accroche.
- Des chiffres vrais et vérifiés (au moins 2 sources), arrondis comme on les dit. Des nombres en chiffres dans `texte.txt`.
- Durée conseillée : `courte` ou `moyenne` (30 à 60 s). Le calcul est long (voir plus bas) : jamais `longue`.

## Monter

1. **Un seul monde, piloté par le temps** : un composant `Monde` reçoit le temps de l'histoire (en secondes) et règle
   tout ce qui bouge (niveau d'eau, portes, bateau, flèches). Les temps viennent de `phrases.txt`.
2. **Un plan par phrase, ou presque**, et dans chaque plan **la caméra bouge** (`kf` : images clés de position, cible et
   champ ; `respire` pour un plan presque fixe). Varie les plans : survol d'ouverture, poursuite, vue de dessus (donne
   `haut` à la caméra), vue de côté en coupe. Une coupe franche entre deux plans donne le rythme.
3. **Une étape = une pastille** en haut (`Pastille`, avec son numéro), et des **cotes accrochées à la 3D** (`Etiquette` +
   `projeter` : « 3 m », « +1,9 m »). Les textes sont en HTML, jamais en texte 3D.
4. **La vue en coupe** explique le mieux : on retire le bord avant (terre, mur, arbres) et l'eau, un peu transparente,
   laisse voir l'objet. Elle se filme de côté, caméra basse, de loin (20 m et plus) avec un champ étroit. On y entre par
   un **fondu clair** (option `fondu` de `Plan3D` dans l'exemple), jamais en faisant disparaître le décor devant la caméra.
   Un fondu clair sert aussi à sauter dans le temps.
5. **La lumière** est déjà réglée dans `Scene3D` (soleil qui suit la caméra, lumière du ciel, brume, ciel dégradé).
   Matériaux mats, palette douce, aucune texture : c'est ce qui donne le rendu propre. Laisse les reflets éteints.
6. `config.json` : `"sousTitres": "bas"` et `"sousTitresTaille": "petit"` (petits sous-titres en bas, le mot dit en jaune) ;
   une musique douce ; quelques `clic` (une porte, une vanne) et un `ping` sur la révélation.
7. Aucune personne ni aucun visage : des objets, des machines, des décors.

## Les pièges (tous rencontrés)

- **Format vertical** : le champ horizontal est étroit. Filme **le long** de l'objet, de haut ou en biais : de côté, on ne
  voit presque rien.
- **Les murs cachent tout** : une écluse vide est une tranchée. Caméra haute, ou vue en coupe.
- Vue de dessus : donne `haut` à la caméra, sinon l'image tourne toute seule.
- L'eau ne doit pas écrire dans la profondeur, et sa surface ne doit pas être doublée (voir `Eau`).
- Les gouttes (`Gerbe`) font « coton » de près : garde-les à distance.
- Vue de haut, une coupe montre un bloc d'eau qui flotte : la coupe ne se regarde que de côté.

## Vérifier, et le temps de calcul

- `outils/rendu.py` passe tout seul le rendu logiciel (`--gl=swangle`) dès que `plans.tsx` importe `'../modules/3d'` :
  ça marche sur tous les ordinateurs, même sans carte graphique, mais c'est **lent : environ 14 secondes de calcul par
  seconde de vidéo** (une vidéo de 45 s : une dizaine de minutes ; une minute : environ un quart d'heure).
- **Pas de brouillon** (il coûte autant que le rendu final). Vérifie d'abord avec quelques images seules, en quelques
  dizaines de secondes : `python3 outils/rendu.py <dossier> --images 2,9,19,30,38` (une image par plan important, dans
  `<dossier>/images/`). Regarde-les toutes, corrige, recommence. Puis un seul rendu final.
- Ne lance jamais deux rendus 3D en même temps. Dans le mot de fin de `garder_voix_video`, dis à l'utilisateur que la
  vidéo en 3D prend une dizaine de minutes à fabriquer.
- Ensuite, comme toujours : `outils/verifier.py`, les planches image par image, et la relecture.
