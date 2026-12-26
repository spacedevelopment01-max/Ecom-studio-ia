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
  - **Le dessin plat « explication »** (`moteur/src/vectoriel.tsx`, import `'../vectoriel'`), le niveau des grandes chaînes d'explication : **à prendre pour toute histoire vraie, affaire ou explication racontée avec des gens**.
  - **Les bonshommes** `Humain` (`'../dessins'` : poses, humeurs, chapeaux) : pour l'humour très simple.

### Des personnes aux vraies proportions (`'../vectoriel'`)
Sans contour noir, en aplats à deux tons, la lumière vient d'en haut à gauche.
- `<Personne x y h pose humeur parle t gens assis flip />`. `pose` = `debout`, `montre` (le doigt tendu), `explique` (la main ouverte qui bouge), `bras_croises`, `telephone`, `mains_en_l_air`, `poings_hanches`, `salue`, `pense`, `marche`, `assis_bureau` (les poings sur le plateau) ; `assis` = n'importe quel geste derrière un bureau (`(x, y)` est alors le bord avant du plateau, et `<Bureau x y l t />` se pose juste après, devant elle) ; `humeur` = `neutre`, `sourire`, `inquiet`, `choc`, `fache` ; `parle` fait bouger la bouche, seulement pendant que la voix parle de ce personnage.
- `gens` = {peau, cheveux, coiffure, haut (`costume`, `chemise`, `tshirt`, `pull`, `uniforme`, `blouse`, `robe`, `veste_sport`), couleur, bas, cravate, barbe, lunettes, chapeau, femme}. `gensAuHasard(graine)` donne une personne inventée toujours la même (figurants, foules). `<PersonneAllongee />` : quelqu'un de couché qui guette aux jumelles.
- **Décors complets** : `<DecorBureau t mur nuit />`, `<DecorDesert t soir />`, `<DecorVille t sol />`. Un décor qui manque se dessine dans le même esprit (aplats, un côté à l'ombre, une lumière qui tombe, des détails : livres, horloge, plante), jamais un fond vide.
- **Le titre en bandes empilées** : `<Ecran><TitreBandesPlan lignes={['Il a tout perdu', 'en une nuit']} /></Ecran>` (aux couleurs de la chaîne, penché, visible dès l'image 0, sa taille se réduit toute seule) : il remplace `T(…)` dans ces vidéos.
- Jamais une personne réelle ni connue (ni son visage, ni sa tenue, ni son décor reconnaissable) ; une arme, seulement dans une bataille racontée sans sang.

## Pièges
- Raconter dans l'ordre depuis le début ; un décor qui remplace l'action ; un personnage debout qui ne fait rien pendant toute une phrase.
