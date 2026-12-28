# 🗃️ « Le décryptage » (`decryptage`)

Une règle, une institution, une décision ou un grand événement public **expliqué comme un dossier d'archives**, en noir et
or, dans de vraies matières : le marbre noir, le cuir noir ou grenat, des lettres et des plaques de laiton vissées, du papier
officiel. Un cadre fixe (le sujet en haut de la première à la dernière image, les chapitres et leur barre qui avance en bas,
la source de chaque image écrite en dessous, le numéro de l'image), et des plans qui montrent au lieu de raconter : le lieu
vu du ciel dont **les vrais bâtiments sortent de terre en laiton**, le grand numéro en métal massif, le texte officiel que le
feutre surligne quand la voix le dit, le tampon de bois, l'assemblée qui s'allume siège par siège, la photo d'une personne
publique dans son cadre, le chiffre qui change sur un panneau à palettes, le compteur et ses lingots, la liste qui se coche,
la coupure de presse datée, le grand livre et la porte monumentale qui s'entrouvre. Aucune clé Pixabay.
Composants : `moteur/src/formats/decryptage.tsx`. Exemple complet : `exemples/styles/decryptage.tsx` (le 49.3).

## Choisir le sujet

- **Un sujet qui a des pièces à montrer** : un texte officiel (un article de loi, une règle, un traité), un lieu, des
  chiffres, des dates, un vote, des personnes publiques dans leur rôle public. Le 49.3, l'article 16, le veto à l'ONU,
  l'article 5 de l'OTAN, les jurés tirés au sort, la garde à vue, ce qu'il y a dans le prix d'un plein. Un sujet sans
  aucune de ces pièces n'est pas pour ce style.
- **La question que tout le monde se pose sans connaître la réponse** : « comment une loi peut passer sans vote ? ».
  La vidéo y répond étape par étape, chapitre par chapitre.
- Le sujet vient de la carte de la demande comme pour tous les styles (`recettes/demande.md`).

## Les règles du propriétaire (aussi strictes que les autres)

- **Chaque fait dans deux sources sérieuses** (le texte officiel lui-même, l'institution, la presse sérieuse) ; un chiffre
  qui varie s'écrit « environ » ; ce qui est discuté se dit comme discuté. Jamais un chiffre sur les gens inventé.
- **Chaque image dit sa source** en bas du cadre (`credit` de `<PlanDecryptage>`, obligatoire) : « Photo : auteur, licence,
  Wikimedia Commons », « Photo aérienne et bâtiments : IGN, Licence Ouverte »,
  « Texte : Constitution de 1958, art. 49 (Légifrance) », « Source : Assemblée nationale, scrutin du 20 mars 2023 »,
  « Illustration : Clap » pour le livre et la porte.
- **Les vrais visages : seulement des personnes publiques, dans leur rôle public** (une Première ministre, un président,
  un juge d'une cour suprême, un sportif dans sa compétition). Seulement de **vraies photos sous licence libre**, prises avec
  `python3 outils/medias.py <dossier> --commons "<son nom seul>"` (« Élisabeth Borne », jamais suivi de sa fonction) :
  l'auteur, la licence et le titre du fichier sont dans `medias.json`, l'auteur et la licence recopiés tels quels dans le
  `credit` du plan. **Regarde chaque photo avant de la prendre** : c'est bien cette personne, et le titre du fichier la
  nomme (le contrôleur refuse une photo dont le titre ne porte pas son nom de famille). **Jamais une photo retouchée, inventée ou fabriquée, jamais un visage déformé, moqué
  ou détourné**, jamais une photo de sa vie privée, jamais un proche ni un anonyme. Une personne d'une autre époque :
  `archive="ARCHIVE"` (la photo passe en noir et blanc, sans rien changer d'autre).
- **Une citation de presse ou d'un discours** : les mots exacts, recopiés de la source, toujours avec **sa source et sa
  date** à l'écran (`<Citation source date>`), et la source dans `faits`.
- **Le texte officiel est recopié mot pour mot** de sa source (Légifrance, le site de l'institution) ; on peut en montrer
  un passage, jamais le changer. Seuls quelques mots se surlignent.
- **La politique est un sujet à part**, que le client coche lui-même (`politique`, « Politique et institutions ») : Clap ne
  le coche jamais à sa place, ne le déduit jamais de sa phrase, et ne propose jamais une vidéo politique à une chaîne qui ne
  l'a pas coché. Sans lui, le décryptage reste sur l'histoire, les règles, le monde, l'argent, le sport, les records.
  Avec lui : **expliquer, jamais prendre parti** ; chaque camp décrit par ses propres mots et ses actes publics, jamais un
  jugement, jamais un conseil de vote, rien sur une élection en cours ; l'hémicycle ne montre jamais qui a voté quoi.

## Écrire

- **La structure** (45 à 75 s, `moyenne` ; 30 à 40 s pour un sujet à une seule pièce) : 4 ou 5 **chapitres** courts, deux mots au plus chacun (« LE TEXTE », « LA CENSURE », « 2023 », « LE RECORD », « AUJOURD'HUI »), écrits dans `chapitres` : le paradoxe et sa preuve (« Le début ») ; **le mécanisme**, une idée par plan, montrée par une pièce ; **le cas réel** aux deux tiers (la fois où ça s'est passé, avec la date, la personne publique et le chiffre exact : « il a manqué 9 voix ») ; **la chute**, ce que ça veut dire aujourd'hui, en une phrase courte, retour au décor.
- **Raconter comme à un ami** qui ne connaît rien au sujet : aucun mot d'initié sans l'expliquer tout de suite (« la
  motion de censure, c'est la seule porte pour renverser le gouvernement »), chiffres dits simplement. Les relances de
  `recettes/ecriture.md` s'appliquent : chaque chapitre en est une.

## Le début

- **Image 0** : la pièce du dossier **déjà là** (le lieu vu du ciel et ses bâtiments de laiton, le grand numéro, le texte officiel), et l'enjeu en 3 à 6 mots sur sa plaque noire (`<TitreDec a={-1}>` : « UNE LOI ADOPTÉE SANS VOTE »).
- **Première phrase** : le paradoxe, dit comme un pote (« En France, une loi peut passer sans que les députés votent »).
- **Juste après** : la pièce qui prouve que c'est vrai (le texte exact, le numéro, la date).
- **Leviers** : `curiosite`, `renversement`, `enjeu`, `toi`. **Le piège** : ouvrir sur un cours (« L'article 49 alinéa 3 de la Constitution dispose… »).

## Monter les plans (`import {PlanDecryptage, …} from '../formats/decryptage'`)

- **`<PlanDecryptage {...CADRE} chapitre image tag credit>`** sur **chaque** plan : `CADRE` = {sujet, chapitres}, le même
  pour toute la vidéo ; `chapitre` = l'index du chapitre en cours (la barre avance) ; `image` = 1, 2, 3… ; `tag` = deux ou
  trois mots en haut à droite (« ARTICLE 49 », « ARCHIVE », « VOTE ») ; `credit` = la source de ce qu'on voit.
- **Zones** : contenu entre y = 270 et y = 1385 (les sous-titres passent entre 1400 et 1510) ; rien au-dessus de la plaque du
  sujet (y = 230) ni sous celle des chapitres (y = 1550). `"sousTitres": "bas"` et `"sousTitresTaille": "petit"` dans
  `config.json`.
- **Le lieu : `python3 outils/lieu.py <dossier> "Palais Bourbon, Paris" --nom assemblee`** (gratuit, sans clé). En France,
  l'IGN donne la photo aérienne, la forme exacte et la hauteur de chaque bâtiment : il suffit du nom du lieu. **Regarde
  l'image `controle-<nom>.jpg`** (le bon lieu ? rien de trop ?) : `--garder 1,4` ou `--sans 3` trient les bâtiments,
  `--point <latitude>,<longitude>` remplace le nom quand il ne suffit pas. Puis `<CarteDuCiel lieu="assemblee" nom="ASSEMBLÉE
  NATIONALE" sous="PARIS" />`, et le `credit` que l'outil écrit. Hors de France, il n'y a pas de bâtiments : une plaque
  de laiton marque le lieu, ou son contour écrit à la main (`contour={[[x, y], …]}`, en points de la photo) sort de terre d'un
  bloc. Un monument dont tout le monde connaît la
  silhouette (la tour Eiffel) sort en blocs simples : prends sa vraie photo. Une hauteur que l'outil dit « inconnue » ne se dit jamais dans la vidéo. L'État floute certains lieux (prisons, bases
  militaires, palais) : l'outil le dit ; montre alors plutôt une vraie photo de la façade.
- **Les pièces** (chacune prend son temps dans le plan, 0 = début du plan ; cale chaque moment sur `phrases.txt`) :
  - `<CarteDuCiel lieu nom sous d>` : la vraie vue du ciel, la caméra qui tourne, les bâtiments qui sortent de terre ; `d` = la
    durée du plan. Idéale à l'image 0.
  - `<GrandNumero texte sous sous2 a>` : « 49.3 », « ARTICLE 16 », « 1961 » en lettres de métal massif, qui tombent une à une.
  - `<TexteOfficiel numero titre morceaux tampon>` : la feuille officielle, le texte exact ; `morceaux` = [[texte], [texte à
    surligner, moment]] : le feutre passe dessus ; un texte long s'écrit plus petit tout seul ; `tampon` = {texte, a}, avec le
    son `tampon` à poser au même instant (`"sons": [[a + début du plan + 0,14, "tampon", 0.5]]`).
  - `<Hemicycle allumes remplir ordre ligneMilieu haut titre sous compte verdict>` : les gradins d'une assemblée (`total` = 577
    par défaut) dont les sièges s'allument ; `compte` = {sur, legende, a} pour un vote (« 278 / 287 ») ; `verdict` = {texte, a}
    pour la plaque finale.
  - `<FichePersonne photo nom fonction lignes archive cadrage>` : la photo de la personne publique dans son cadre de laiton, sa
    plaque, puis ses lignes (date, rôle, chiffre) au rythme de la voix ; `cadrage="50% 12%"` si le visage est haut dans la photo.
  - `<GrandChiffre de vers quand unite haut legende>` : un panneau à palettes qui tourne (62 → 64 ans), l'ancien chiffre rayé dessous.
  - `<Compteur titre max lignes>` : un lingot tombe dans chaque case (23 fois, puis le record de 28) ; une seule ligne : le
    nombre prend toute la place ; une ligne déjà remplie au début du plan a un `a` négatif.
  - `<ListeCoches grand sous lignes>` : une date et ce qu'elle a changé, quatre lignes au plus, cochées une à une.
  - `<Citation texte qui source date a>` : la coupure de presse, les mots exacts, la source et la date.
  - `<LivreSalle titre sous grand bas couverture cles cible>` : le livre (une constitution, un code, un traité) sur ses marches de
    marbre, son titre doré à chaud ; `<PorteSalle plaque ouvre>` : la porte monumentale qui s'entrouvre à l'instant `ouvre` (la
    seule issue, la seule procédure), le nom gravé sur sa plaque.
  - `<TitreDec a b texte sous y taille>` : l'enjeu en lettres de laiton sur sa plaque noire, par-dessus une pièce.
- **Les couleurs et les polices sont celles du style** (noir, or, crème ; Oswald et Caladea) : elles font sa signature et
  ne prennent pas l'identité de la chaîne.
- **Une pièce qui manque** se fait dans `plans.tsx` avec les mêmes matières, jamais avec un dessin animé ni une lumière
  posée derrière : `plaqueGravee`, `lettres`, `laqueNoire`, `cadreMetal` (`../metal`), `feuille`, `outil`, `fil` (`../papiers`),
  peints une fois sur une `<Toile>` (`../toile`).
- **Pas de halo ni de lueur par habitude** : c'est le métal qui prend la lumière.

## Rythme

Une pièce par idée, 2 à 4 s par plan ; quelque chose arrive toutes les 1,5 à 2 s (un mot surligné, une ligne de la fiche,
des sièges, le tampon). La vue du ciel, deux fois au plus : c'est le plan le plus long à monter.

## Musique et son

`"musique": {"fichier": "composee", "ambiance": "suspense"}` (ou `mystere`, `histoire`), volume 0,12 à 0,14, `fort` = le
cas réel. Le seul bruitage habituel : le `tampon`, quand le tampon tombe. L'effet « radio » sur la voix appartient au client
(« Effet sur la voix ») : il va très bien à ce style, mais c'est lui qui le choisit.

## Pièges

- Une personne qui n'est pas publique, une photo sans licence libre, ou un crédit qui ne recopie pas `medias.json`.
- Un texte officiel résumé ou réécrit dans `<TexteOfficiel>` : seulement les mots exacts.
- Une citation sans source ni date.
- Prendre parti, même par un mot (« enfin », « hélas »), ou montrer qui a voté quoi.
- Un mot d'initié jamais expliqué (« alinéa », « motion ») : on le dit en mots simples dans la même phrase.
- Un chapitre trop long (plus de 15 s) : la barre ne bouge plus, on décroche.
