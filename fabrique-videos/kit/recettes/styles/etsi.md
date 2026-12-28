# 🌍 « Et si… ? » (`etsi`)

Une question folle (« Et si la Lune disparaissait ? ») et une réponse scientifique vérifiée, conséquence après conséquence,
comme dans un grand musée des sciences : la vraie Terre, la vraie Lune et le vrai Soleil en relief, une vraie plage coupée en deux, le sol en coupe, un récif, une horloge, un paysage de nuit…
Composants : `moteur/src/formats/etsi.tsx`. Exemple complet : `exemples/styles/etsi.tsx`.

## Écrire

- **La question** : un vrai phénomène poussé à l'extrême, que chacun comprend sans rien savoir (la Lune, la gravité, la
  rotation de la Terre, les océans, le Soleil, un animal, le corps). Évite les scénarios déjà vus partout (sauter tous en
  même temps, creuser jusqu'en Chine) ou prends-les par un angle que personne ne raconte.
- **La vérité** : chaque conséquence est vraie et vérifiée dans au moins deux sources sérieuses (agences spatiales,
  universités, encyclopédies, revues scientifiques). Un calcul se refait soi-même et se dit (« on a fait le calcul »). Ce
  que les scientifiques discutent s'écrit avec « pourrait », « selon certains chercheurs ». Un chiffre incertain s'écrit
  « environ ». La fiction (« la Lune disparaît ») est assumée ; tout ce qui en découle est de la vraie science.
- **Le déroulé** : le temps qui passe (« Cette nuit », « Le lendemain », « Dans un an », « Dans des millions d'années »,
  étiquette `temps`), une conséquence par étape, de la plus proche à la plus vertigineuse. Une relance toutes les 8 à 12 s.
  Le plus gros bouleversement aux deux tiers.
- **La chute** : on revient à l'image du début (la Terre et la Lune comme au départ), avec un dernier fait neuf
  (le fait vrai le plus étonnant découvert en chemin). Jamais « il ne se passerait rien », ni la première phrase redite.
- **« Et si tu… » : mets-le dedans** : quand la question parle de lui (tu tombes, tu vis, tu manges), au moins le moment le plus fort se voit de ses yeux (la
  surface de l'eau à hauteur de visage, ses mains, ce qu'il voit au-dessus de lui), pas seulement en schéma vu de loin.
  Ce que la voix nomme se voit (« 400 places vides » : des canots à moitié vides, jamais pleins).
- **Durée** : 20 à 35 s (`courte`), 45 à 75 s si la question a beaucoup de conséquences.

## Le début

- **Image 0** : l'impossible est déjà en train d'arriver (la Lune s'effrite), et la question est écrite : 4 à 7 mots, en lettres pleines, le mot fou dans la couleur de la chaîne (`accent`).
- **Première phrase** : « Et si … ? », avec une conséquence concrète tout de suite.
- **Juste après** : la première conséquence, vérifiée, déjà grave.
- **Leviers** : `impossible`, `vertige`, `toi`. **Le piège** : une question sans image.

## Monter les plans (`import {PlanEtsi, Terre, Lune, …} from '../formats'`)

- **`<PlanEtsi fond question accent kicker temps constat zoom vers flash>`** : fonds `espace` (le vrai ciel étoilé, vu du sol de la Lune), `nuit`, `jour`, `ocean` (sous l'eau, la surface au-dessus de la tête),
  `plan` (papier bleu d'architecte), `aube`. Garde la même `question` sur tous les plans (en plus petit après le premier :
  `questionTaille={72}`) : on sait toujours de quoi on parle. `constat` = {texte, fort, y, debut} : la conséquence en gros,
  la partie forte en jaune. `kicker` = la petite ligne au-dessus (« QUESTION FOLLE » par défaut, ou « ET SI… », « EXPÉRIENCE »).
- **Zones** : question 190-440 (sous les onglets des applications), étiquette de temps 460, scène 450-1150, constat ou cadre 900-1380 ; sous-titres petits dessous. Le `constat` règle sa taille et remonte tout seul au-dessus des sous-titres : son `y` dit où il commence au plus bas.
- **Astres** : `Terre` (`maree` = renflement des marées, `axe` = inclinaison affichée, `chaleur`, `glace`, `nuit`,
  `vitesse` de rotation), `Lune` (`disparait={[début, fin]}` = elle éclate en vrais morceaux de roche, `fantome` = sa place vide),
  `SoleilEtsi`, `Orbite` (avec un `corps` qui tourne dessus). Sans `debut`, ils sont là dès l'image 0 ; avec `debut`, ils
  apparaissent.
- **Schémas** : `CadreEtsi` (le cadre en relief avec son titre, « SUR LA PLAGE ») et dedans `Plage` (la mer monte jusqu'à
  `avant` puis va vers `apres`), `CoupeSol` (couches et trou qui descend), `Horloge24` (la durée d'une journée),
  `Recif` (`ponte`, `lune` : deux rangées de coraux, des algues, des poissons, la lune vue de sous l'eau), `PaysageNuit` (`clair` de 1 à 0), `Saisons` (le thermomètre qui s'affole), `ChiffreEtsi`
  (un grand chiffre posé dans la scène).
- **`<ObjetEtsi e="🌋" x y taille debut>`** : n'importe quel émoji devient un objet en 3D posé dans la scène, ses pieds en (`x`, `y`) ; `python3 outils/objets.py --chercher "<mot>" "<mot>" --style etsi` trouve le bon, et les lieux. Un ou deux grands
  (300 à 480 de haut), jamais une rangée de petits.
- Un schéma qui manque (un océan qui gèle, un astéroïde) se compose d'abord avec ces objets, les astres et les lieux en vraie 3D (`<Lieu nom="sol-lune" />`,
  `lieux-liste.ts`), sinon avec une vraie photo dans le cadre (`outils/medias.py`) ; en dernier, un dessin dans `plans.tsx`, étiquettes en Instrument
  (`INSTRUMENT` de `'../formats/trait'`).
- **Pas de lueur dessinée par habitude** (halo, rayon, poussière qui brille) derrière un astre, un objet ou un titre : une seule, si un moment précis la mérite. Ce qui fait la beauté du plan, c'est l'astre, la matière,
  l'eau, la taille des choses ; la lumière est déjà dans l'image.
- **Remplis l'image** : l'astre ou le schéma vedette prend au moins la moitié de la largeur ; rien d'important sous 60 points de haut.

## Varier d'une vidéo à l'autre

Change de fond selon le sujet (espace, océan, jour, plan d'architecte), de structure (chronologie « cette nuit → dans un
million d'années » ; compte à rebours seconde par seconde ; « 3 conséquences, la dernière est la pire ») et de schéma
vedette (une vidéo = un schéma qu'on n'a jamais vu sur la chaîne). Alterne les domaines : espace, Terre, corps humain,
animaux, ville, technologie.

## Sous-titres

`"sousTitres": "bas"` avec `"sousTitresTaille": "petit"` : le constat en gros dit déjà l'essentiel au centre.

## Pièges

- Une conséquence inventée ou exagérée pour faire peur : interdit. « Pourrait » quand c'est discuté.
- Une avalanche de chiffres : un chiffre par conséquence au plus, toujours comparé à quelque chose de connu.
- Une scène vide ou figée pendant que la voix parle : un élément nouveau toutes les 1,5 à 2 s (un astre qui bouge, une
  étiquette, un niveau qui monte, un détail de près), jamais un même schéma seul 5 s.
- Un sujet de catastrophe réelle récente (séisme, attentat, guerre, moins de 50 ans) traité en « et si » : non. Un drame
  ancien et connu de tous (le Titanic) se peut, sobrement, sans détail morbide, sans humour sur les victimes.
