# 🎨 Le dessin animé (`dessin`)

Une histoire racontée par un conteur et entièrement dessinée : le style historique de Clap. `config.json` : `"sousTitres": "bas"`.

## Écrire
- **Le déroulé** : le personnage, ce qu'il veut, l'obstacle qui grossit, deux ou trois relances, le rebondissement aux deux tiers, puis la chute vraie, qui répond à la question du début.
- **On entre par le moment le plus fou, jamais par le début de l'histoire** : raconter depuis le début, dans l'ordre des dates, c'est un cours, et on part.
- **Chaque phrase se dessine** : quelqu'un fait quelque chose, quelque part. Une phrase qui ne donne aucune image se remplace.

## Le début
- **Image 0** : la scène la plus folle de l'histoire, dessinée en plein mouvement, le personnage déjà en train de la vivre.
- **Écran** : la conséquence en 3 à 5 mots, ou un chiffre.
- **Première phrase** : qui, et ce qu'il a fait ou subi d'impossible, au passé, avec un détail concret.
- **Juste après** : l'enjeu qui monte, ou la promesse du « comment ».
- **Leviers** : `fin_dabord`, `curiosite`, `enjeu`, `rire`.

## Monter les plans (`import {Plan, Couche, Ecran} from '../scene'`)
Les règles de tout dessin (ce que les applications cachent, le rythme, **le mouvement**, les textes) sont dans `recettes/dessin.md`. **Le niveau à égaler : `exemples/chat.tsx`** (à lire en premier). Pour une scène à plusieurs personnages : `exemples/vectoriel.tsx` (personnes aux vraies proportions), `lion.tsx` (humour) ; pour un décor d'autrefois : `cochon.tsx`, `rats.tsx`, `semla.tsx`, dont on reprend des dessins, jamais la manière de bouger.
- Un plan : `[debut, fin, () => <Plan debut={…} fin={…} cam={(t) => ({x, y, z})} secousse={…} nuit>{(t) => <>…</>}</Plan>]`. `<Couche d={0.4}>` = loin (bouge peu), `d={1}` = les personnages, `d={1.3}` = tout près. Ce qui doit rester fixe à l'écran va dans `<Ecran>`. Premier plan : `sansEntree`.
- **Deux façons de dessiner les gens**, une seule par vidéo :
  - **Les personnes modelées** (`moteur/src/vectoriel.tsx`, import `'../vectoriel'`), le niveau des grandes chaînes d'explication : **à prendre pour toute histoire vraie, affaire ou explication racontée avec des gens**.
  - **Les bonshommes** `Humain` (`'../dessins'` : poses, humeurs, chapeaux) : pour l'humour très simple.

### Des personnes aux vraies proportions (`'../vectoriel'`)
- `<Personne x y h pose humeur parle t gens assis flip />`. `pose` = `debout`, `montre` (le doigt tendu), `explique` (la main ouverte qui bouge), `bras_croises`, `telephone`, `mains_en_l_air`, `poings_hanches`, `salue`, `pense`, `marche`, `assis_bureau` (les poings sur le plateau) ; `assis` = n'importe quel geste derrière un bureau (`(x, y)` est alors le bord avant du plateau, et `<Bureau x y l t />` se pose juste après, devant elle) ; `humeur` = `neutre`, `sourire`, `inquiet`, `choc`, `fache` ; `parle` fait bouger la bouche, seulement pendant que la voix parle de ce personnage.
- `gens` = {peau, cheveux, coiffure, haut (`costume`, `chemise`, `tshirt`, `pull`, `uniforme`, `blouse`, `robe`, `veste_sport`), couleur, bas, cravate, barbe, lunettes, chapeau (`casquette`, `bonnet`, `casque` : de chantier, ou de soldat avec `haut: 'uniforme'`), femme}. `gensAuHasard(graine)` donne une personne inventée toujours la même (figurants, foules). `<PersonneAllongee />` : quelqu'un de couché qui guette aux jumelles.
- **Leurs lieux** : ceux de la réserve (`<DecorPate>`, plus bas) ; `<DecorBureau t mur nuit />`, `<DecorDesert t soir />`, `<DecorVille t sol />` restent pour les anciennes vidéos. Jamais un fond vide.
- **Le titre en bandes empilées** : `<Ecran><TitreBandesPlan lignes={['Il a tout perdu', 'en une nuit']} /></Ecran>` (aux couleurs de la chaîne, penché, visible dès l'image 0, sa taille se réduit toute seule) : il remplace `T(…)` dans ces vidéos.
- Jamais une personne réelle ni connue (ni son visage, ni sa tenue, ni son décor reconnaissable) ; une arme, seulement dans une bataille racontée sans sang.

### Tout se modèle : des formes simples, jamais des effets
`<Plan>` montre le dessin **en pâte à modeler** : chaque forme pleine prend son épaisseur, sa lumière et son ombre toute seule, et les titres `<TitreHaut>` aussi. Donc :
- **Dessine simple et plein** : des formes rondes d'une seule couleur vive (`fill`), qui se chevauchent ; un trait épais aux bouts ronds (`strokeWidth` 12 et plus) devient un boudin (un bras, une branche, une moustache). Jamais de contour noir, d'ombre, de reflet, de dégradé de lumière ni de flou dessinés : le volume les fait. Pas de halo par habitude.
- **Un lieu ne se dessine pas, il se pose** : `import {DecorPate, PiecePate, SallePate, EauPate, Bloc, ton} from '../decors-pate'`.
  - `<DecorPate nom="cuisine" heure="soir" t={t} c="#e9d9b8" c2="#3f8a8a" />`, en premier dans le `<Plan>` : un lieu complet, à plusieurs profondeurs, la place du milieu libre, les pieds des personnages à y ≈ 1330. `heure` : jour, soir, nuit, neige, pluie ; `c`, `c2` : ses deux couleurs. Dehors : campagne, foret, montagne, desert, savane, plage, mer, fond_marin, espace, banquise, ferme, jardin, village, rue, ville, marche, chateau, gare. Dedans : salon, cuisine, chambre, salle_de_bain, bureau, classe, labo, atelier, usine, musee, theatre, tribunal, palais, taverne, chaumiere, prison, cave, grenier, grotte, studio, magasin. Dans la gare, ce qui est écrit entre ses balises passe sur la voie, derrière le quai : `<DecorPate nom="gare" t={t}><PiecePate nom="train" x={540} y={1210} s={0.92} /></DecorPate>`.
  - `<PiecePate nom="canape" x={420} y={1226} s={1.1} c="#3f8a86" />` : une chose posée là où elle touche le sol (ce qui s'accroche : son milieu ou son attache). `s` 1 = à la taille d'un adulte de 600 pixels ; `c`, `c2` ses couleurs ; `r`, `miroir` ; `etat` : jour, soir, nuit, neige, allume, eteint, ouvert ; `t` pour ce qui bouge (arbre, bougie, horloge, engrenage…). Nature : arbre, sapin, palmier, arbre_mort, buisson, herbe, fleurs, champignon, rocher, cactus, souche, roseaux, corail, algue, nuage, soleil, lune, croissant, etoile. Dehors : maison, maison_ancienne, immeuble, boutique, immeuble_ancien, eglise, chateau, reverbere, banc, panneau, feu_tricolore, voiture, train, barriere, muret, puits, tente, barque, voilier, fusee, tonneau, caisse, coffre, echelle. Maison : canape, fauteuil, lit, table, table_basse, chaise, tabouret, armoire, commode, bibliotheque, etagere, cadre, horloge, fenetre, porte, tapis, lampadaire, lampe, suspension, plante, cheminee, television, miroir, bougie, cuisine, hotte, placard, frigo, casserole, baignoire, lavabo. Travail et science : bureau, ordinateur, ecran_titre, tableau_noir, pupitre, fiole, ballon, eprouvettes, microscope, engrenage, etabli, outils, carton, papiers, globe, telephone_ancien, coffre_fort. Grands lieux : colonne, statue, trone, banniere, rideau, projecteur, pupitre_juge, vitrine, etal, comptoir, grille, piano, fontaine, caisse_enregistreuse. Le train ouvre ses portes avec `etat="ouvert"`.
  - `<SallePate mur="#5a7fa8" motif="rayures" sol="#b98250" lambris="#f0e2c8" heure="soir">…</SallePate>` : une pièce vide à meubler (`motif` : uni, rayures, pois, briques, pierres, planches, carreaux, panneaux ; `dalle` : lames, carreaux, pierre, uni).
  - `<ObjetDessin e="🧸" x={540} y={900} taille={300} />` (`'../pate'`) : un des 1 800 objets 3D de la réserve, posé dans le dessin.
  - **Quelqu'un dans l'eau** (piscine, rivière, lac, bain, rue inondée) : `<EauPate y={1180} autour={[[540, 420]]} />`, écrit APRÈS lui dans le plan : des vagues qui bougent toutes seules, des ronds autour de lui. `y` : le niveau de l'eau ; `autour` : [[son x, sa largeur]] ; `bas` : là où elle s'arrête (une rivière) ; `calme` ; `c` sa couleur ; `heure` celle du décor. Jamais un grand rectangle bleu.
  - **Cherche d'abord, dessine ensuite** : `python3 outils/objets.py --chercher "<mot>" "<mot>" --style dessin` donne la ligne à écrire (décor, pièce ou objet). Ce qu'il n'a pas se dessine : en formes simples, il aura le même volume que le reste.
- **Ce qui ne bouge pas va dans `<Bloc>…</Bloc>`** (`<Bloc ton={ton('nuit')}>` lui donne la lumière de l'heure) : il est sculpté une seule fois et le montage reste rapide. Jamais dedans ce qui bouge à chaque image ; ce qui avance d'un bloc : `<g transform={…}><Bloc>…</Bloc></g>`. Une fenêtre ou une lampe allumée garde sa clarté la nuit avec `data-ton="rien"`.
- **La matière** (pâte à modeler, papier, vinyle, dessin 2D) est celle de la chaîne, choisie par le client : elle se pose toute seule sur tous tes dessins, n'écris rien. `<Plan matiere="papier">` (pate, papier, vinyle, plat), sur **tous** les plans de la vidéo, seulement si le client la demande pour cette vidéo-là.
- Sur une forme : `data-argile="fin"` (à peine en relief : un papier peint, une affiche), `"plat"` (peint à plat : un petit texte, un reflet dans l'œil), `"verre"` (brillant : une vitre, de l'eau).

## Pièges
- Raconter dans l'ordre depuis le début ; un décor qui remplace l'action ; un personnage debout qui ne fait rien pendant toute une phrase.
