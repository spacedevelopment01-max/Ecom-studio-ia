# 🗃️ « Le décryptage » (`decryptage`)

Une règle, une institution, une décision ou un grand événement public **expliqué comme un dossier d'archives**, en noir et
or : un cadre fixe (le sujet écrit en haut de la première à la dernière image, les chapitres et leur barre qui avance en
bas, la source de chaque image écrite en dessous, le numéro de l'image), et des plans qui montrent au lieu de raconter : le
lieu vu du ciel avec son contour doré qui monte en relief, le grand numéro, le texte officiel dont les mots se surlignent
quand la voix les dit, le tampon, l'hémicycle qui se remplit siège par siège, la fiche d'une personne publique, le grand
chiffre qui change, le compteur, la liste cochée, la citation de presse datée, et deux décors en 3D (le livre sur ses
marches dans une salle à colonnes, la porte immense qui s'entrouvre). Aucune clé Pixabay.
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
  Wikimedia Commons », « Photo aérienne : IGN, Licence Ouverte », « Texte : Constitution de 1958, art. 49 (Légifrance) »,
  « Source : Assemblée nationale, scrutin du 20 mars 2023 », « Image en 3D : Clap ».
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

- **Image 0** : la pièce du dossier **déjà là** (le lieu vu du ciel avec son contour doré, le grand numéro, le texte officiel), et l'enjeu en 3 à 6 mots entre deux filets dorés (`<TitreDec a={-1}>` : « UNE LOI ADOPTÉE SANS VOTE »).
- **Première phrase** : le paradoxe, dit comme un pote (« En France, une loi peut passer sans que les députés votent »).
- **Juste après** : la pièce qui prouve que c'est vrai (le texte exact, le numéro, la date).
- **Leviers** : `curiosite`, `renversement`, `enjeu`, `toi`. **Le piège** : ouvrir sur un cours (« L'article 49 alinéa 3 de la Constitution dispose… »).

## Monter les plans (`import {PlanDecryptage, …} from '../formats/decryptage'`)

- **`<PlanDecryptage {...CADRE} chapitre image tag credit>`** sur **chaque** plan : `CADRE` = {sujet, chapitres}, le même
  pour toute la vidéo ; `chapitre` = l'index du chapitre en cours (la barre avance) ; `image` = 1, 2, 3… ; `tag` = deux ou
  trois mots en haut à droite (« ARTICLE 49 », « ARCHIVE », « VOTE ») ; `credit` = la source de ce qu'on voit.
- **Zones** : contenu entre y = 260 et y = 1480 ; rien au-dessus du titre du sujet (y = 172) ni sous la barre des
  chapitres (y = 1548). `"sousTitres": "bas"` et `"sousTitresTaille": "petit"` dans `config.json`.
- **Les pièces** (chacune prend son temps dans le plan, 0 = début du plan ; cale chaque moment sur `phrases.txt`) :
  - `<CarteDuCiel image contour centre nom sous>` : la vraie vue du ciel (`outils/carte.py`, `medias/carte/`), le contour
    du lieu en points de l'image, qui monte en relief doré ; idéale à l'image 0.
  - `<GrandNumero texte sous sous2 a>` : « 49.3 », « ARTICLE 16 », « 1961 » en très grand.
  - `<TexteOfficiel numero titre morceaux tampon>` : le texte exact, `morceaux` = [[texte], [texte à surligner, moment]] ;
    `tampon` = {texte, a}, avec le son `tampon` à poser au même instant (`"sons": [[a + début du plan + 0,14, "tampon", 0.5]]`).
  - `<Hemicycle allumes remplir ordre ligneMilieu haut titre sous compte verdict>` : une assemblée (`total` = 577 par
    défaut) ; `compte` = {sur, legende, a} pour un vote (« 278 / 287 ») ; `verdict` = {texte, a} pour le bandeau final.
  - `<FichePersonne photo nom fonction lignes archive>` : la personne publique, ses lignes (date, rôle, chiffre) qui
    arrivent au rythme de la voix.
  - `<GrandChiffre de vers unite haut legende>` : un chiffre qui change (62 → 64 ans), l'ancien barré.
  - `<Compteur titre max lignes>` : des cases qui se remplissent ligne par ligne (23 fois, puis le record de 28) ; une
    ligne déjà remplie au début du plan a un `a` négatif.
  - `<ListeCoches grand sous lignes>` : une date et ce qu'elle a changé, ligne cochée par ligne cochée.
  - `<Citation texte qui source date>` : les mots exacts, avec la source et la date.
  - `<LivreSalle titre sous grand bas cles cible>` : le livre (une constitution, un code, un traité) sur ses marches, en
    3D, caméra en images clés ; `<PorteSalle plaque ouvre>` : la porte qui s'entrouvre (la seule issue, la seule procédure).
  - `<TitreDec a b texte sous y taille>` : l'enjeu écrit en grand, entre deux filets dorés, par-dessus une pièce.
- **Les couleurs et les polices sont celles du style** (noir, or, crème ; Oswald et Caladea) : elles font sa signature et
  ne prennent pas l'identité de la chaîne.
- Un dessin qui manque se fait dans `plans.tsx` dans le même esprit : sobre, doré, sur fond nuit, jamais un dessin animé.

## Rythme

Une pièce par idée, 2 à 4 s par plan ; quelque chose arrive toutes les 1,5 à 2 s (un mot surligné, une ligne de la fiche,
des sièges, le tampon). Les deux décors en 3D, deux fois au plus : ils sont plus lents à monter.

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
