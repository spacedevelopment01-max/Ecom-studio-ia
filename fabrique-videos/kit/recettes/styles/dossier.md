# 🗂 Le dossier d'enquête (`dossier`)

Une affaire vraie racontée sur un **vrai tableau d'enquête** : du liège (ou de la feutrine, ou des planches), une carte en
papier découpé où le lieu de l'affaire est en carton rouge, de **vraies gravures et photos anciennes du domaine public**
punaisées, des notes tapées à la machine lettre à lettre, un fil rouge qui relie les indices, un feutre qui entoure, une loupe,
un vrai tampon. La caméra glisse d'un indice au suivant, **rien ne s'efface**, et à la fin elle recule : on voit toute
l'enquête d'un coup. En haut, toujours, « DOSSIER 48 · LA BÊTE DU GÉVAUDAN ». Composants : `moteur/src/formats/dossier.tsx`.
Exemple complet, à relire avant d'écrire les plans : `exemples/styles/dossier.tsx`.

## Écrire

- **Le sujet** : une affaire vraie, datée, avec des traces (gravures, journaux, photos d'époque) : un mystère, une
  disparition, une bête, un trésor, une évasion, une énigme d'archives. Une affaire française se range par département
  (`DOSSIER <numéro>`) : c'est la force du style (« le dossier de ton département ») ; ailleurs, le numéro est l'année.
- **Le déroulé** : 4 à 8 indices, dans l'ordre, une date par étape (« Été 1764 »), ce que disent les témoins, qui enquête, le
  faux dénouement (« Affaire classée. Sauf que trois mois plus tard… »), le vrai, puis **la question qui reste ouverte**.
- **Vérité** : chaque date, lieu et chiffre affiché a au moins deux sources (`faits`) ; ce qui n'est pas prouvé se dit
  « selon les récits » ou « d'après la légende », à la voix **et** à l'écran. Pour `crimes`, les règles du sujet
  (`recettes/categories.md`) : affaire largement couverte par la presse sérieuse, présomption d'innocence si elle n'est pas
  jugée, jamais le nom d'une victime d'une affaire de moins de 50 ans (sauf indispensable et public partout), rien de sanglant ni de sexuel.
- **Durée** : `moyenne` (45 à 75 s).

## Le début

- **Aucune présentation** : on est déjà dans l'affaire.
- **Image 0** : la carte, le lieu en rouge, et **la pièce la plus troublante** déjà punaisée dessus.
- **Première phrase** : le détail qui ne colle pas, concret (un nombre, un objet, une distance), jamais « l'affaire qui… » sans le fait.
- **Juste après** : ce que les enquêteurs n'ont jamais pu expliquer, ou la promesse de la réponse.
- **Leviers** : `curiosite`, `frisson`, `enjeu`.

## Les images (toujours vraies)

- **La carte** : déjà dans Clap, rien à télécharger. En France, les départements (`usePretDossier()`, `code="48"`) ; ailleurs,
  tous les pays (`usePretDossier('monde')`, `code="Royaume-Uni"`).
- **Les gravures et photos anciennes** : du **domaine public** seulement (Wikimédia Commons : vérifie la licence sur la page du
  fichier, et note-la dans `faits`), en `medias/gravures/<nom>.jpg`, telles quelles : Clap les tire sur papier photo. **Jamais
  une image sanglante ou choquante** (on en écarte une plutôt que de la recadrer). Un animal, un objet ou un lieu
  d'aujourd'hui : une vraie photo détourée avec `outils/autocollant.py` (crédit dans `autocollants.json`), montrée dans un
  sachet de pièce à conviction ; un bâtiment dont le pied est caché (arbres, voitures) : `--bas-net`.
- **Une affaire criminelle** (`crimes`) : la règle du sujet passe avant celle du style (`recettes/categories.md`) : aucune
  photo d'une victime ni d'un lieu de crime, même ancienne ; d'un criminel, seulement ce que permet « Le vrai visage du
  condamné » ; le tableau se remplit de la carte, des dates, de coupures de presse d'époque (vrai titre, vrai journal, vraie
  date), d'objets d'enquête (`<ObjetDossier>`, sachets) et de tampons.
- Si l'affaire n'a ni lieu ni document à montrer, prends plutôt l'histoire à l'écran ou le dessin animé.

## Monter les plans (`import {usePretDossier, TableauDossier, …} from '../formats'`)

Un seul plan pour tout le film (`PLANS = [[0, <durée>, Film]]`), les instants venus de `minutage.json`. En tête :
`const geo = usePretDossier(); if (!geo) return null;`.

- **`<TableauDossier t vues tableau>`** : `vues` = la liste de ce que la caméra regarde, dans l'ordre. `{a, contenu}` = un nouvel
  indice (à l'instant `a`, la caméra y glisse ; ses pièces se placent aux coordonnées de l'écran) ; `{a, vise: [x, y], zoom: 1.4}` =
  elle s'approche d'un détail du même indice ; `{a, retour: 0}` = elle revient à un indice déjà vu ; `{a, tout: true}` = elle
  recule et montre le tableau entier. Le fil rouge se tend tout seul d'un indice au suivant. Après `</TableauDossier>` ou entre
  ses balises : ce qui reste devant (la question finale). `tableau` : `liege`, `feutre` ou `planches` ; sans lui, chaque chaîne garde le sien.
- **La carte** : `<CarteDossier geo t vue code epingles={[{lon, lat, nom, a}]} fil={{de, vers, a}}>` ; `vue` = {lon, lat, s} : s ≈ 4 300
  pour la France, 17 000 pour un département, 1 000 à 3 500 pour un pays ou un continent. `feuille` : elle remplit l'écran (l'ouverture).
- **Les pièces** (`t`, `a` = l'instant où elle est punaisée) : `<GravureDossier image legende y={450} l={880}>` (une par indice, jamais coupée ;
  `loupe={{a, de: [0.2, 0.6], vers: [0.5, 0.5]}}` : une loupe passe sur le détail dont la voix parle, en parts de l'image) ;
  `<EtiquetteDossier texte="ÉTÉ 1764" x={262} y={356}>` (la date, en haut à gauche) ; `<TapeDossier texte y={1170}>` (une note, qui se tape au rythme de la voix ; `tenue="scotch"`) ;
  `<CoupureDossier journal date titre>` ; `<SachetDossier image legende>` ; `<ObjetDossier nom="cles" | "enveloppe" | "ruban" | "loupe">`.
- **Les gestes** : `<EntoureDossier x y l h>` et `<SouligneDossier x y l>` (un feutre rouge le fait sous nos yeux) ; `<FlecheDossier>` ;
  `<TamponDossier texte="AFFAIRE CLASSÉE">` aux tournants ; `<RatureDossier>` pour le barrer s'il est démenti ; `<FilDossier de vers>` entre deux points.
- **Rien ne descend sous y ≈ 1350** : c'est la place des sous-titres. Les pièces d'un même indice ne se cachent pas l'une l'autre.
- **Le titre permanent** : `<TitreDossier numero="48" titre="LA BÊTE DU GÉVAUDAN" />`, dès la première image, jusqu'à la fin.
- **La fin** : `{tout: true}`, la question en grande note tapée devant le tableau, le tampon « NON RÉSOLU » (ou « RÉSOLU »).
- `config.json` : `"sousTitres": "bas"`, musique composée `mystere` (ou `peur` pour une affaire qui fait peur).

## Contrôler

Le bon lieu en rouge, chaque date tapée est juste, aucun tampon ne cache un sous-titre ou une note, l'étiquette de la date se
lit en entier (le fil arrive par le haut ou par le côté), le titre est là de la première à la dernière image.
