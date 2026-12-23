# 🗂 Le dossier d'enquête (`dossier`)

Une affaire vraie racontée comme un **dossier posé sur un bureau sombre** : la carte des départements (le département de
l'affaire en rouge, qui bat), de **vraies gravures et photos anciennes du domaine public** punaisées sur du papier, des
notes tapées à la machine qui s'écrivent lettre à lettre, des flèches rouges, des tampons (« AFFAIRE CLASSÉE », barré en
rouge quand elle repart), et en haut, toujours, « DOSSIER 48 · LA BÊTE DU GÉVAUDAN ». On a l'impression d'ouvrir les
archives. Composants : `moteur/src/formats/dossier.tsx`. Exemple complet : `exemples/styles/dossier.tsx`.

## Écrire

- **Le sujet** : une affaire vraie, datée, avec des traces (gravures, journaux, photos d'époque) : un mystère, une
  disparition, une bête, un trésor, une évasion, une énigme d'archives. Une affaire française se range par département
  (`DOSSIER <numéro>`) : c'est la force du style (« le dossier de ton département ») ; ailleurs, le numéro est l'année.
- **Le déroulé** : les faits dans l'ordre, une date par étape (« Été 1764 »), ce que disent les témoins, qui enquête, le
  faux dénouement (« Affaire classée. Sauf que trois mois plus tard… »), le vrai, puis **la question qui reste ouverte**.
- **Vérité** : chaque date, lieu et chiffre affiché a au moins deux sources (`faits`) ; ce qui n'est pas prouvé se dit
  « selon les récits » ou « d'après la légende », à la voix **et** à l'écran. Pour `crimes`, les règles du sujet
  (`recettes/categories.md`) : affaire largement couverte par la presse sérieuse, présomption d'innocence si elle n'est pas
  jugée, jamais le nom d'une victime d'une affaire de moins de 50 ans (sauf indispensable et public partout), rien de sanglant ni de sexuel.
- **Durée** : `moyenne` (45 à 75 s).

## Le début

- **Aucune présentation** : on est déjà dans l'affaire.
- **Image 0** : le dossier ouvert, le lieu rougi sur la carte, et **la pièce la plus troublante** déjà posée dessus.
- **Première phrase** : le détail qui ne colle pas, concret (un nombre, un objet, une distance), jamais « l'affaire qui… » sans le fait.
- **Juste après** : ce que les enquêteurs n'ont jamais pu expliquer, ou la promesse de la réponse.
- **Leviers** : `curiosite`, `frisson`, `enjeu`.

## Les images (toujours vraies)

- **La carte** : déjà dans Clap (`moteur/public/cartes/departements.geojson`, IGN, Licence Ouverte) ; rien à télécharger.
- **Les gravures et photos anciennes** : du **domaine public** seulement (Wikimédia Commons : vérifie la licence sur la page du
  fichier, et note-la dans `faits`), en `medias/gravures/<nom>.jpg`, passées en sépia. **Jamais une image sanglante ou
  choquante** (on en écarte une plutôt que de la recadrer). Un animal, un objet ou un lieu d'aujourd'hui : une vraie photo
  détourée avec `outils/autocollant.py` (crédit dans `autocollants.json`) ; un bâtiment dont le pied est caché (arbres,
  voitures) : `--bas-net`, jamais un bas en dents de scie.
- **Une affaire criminelle** (`crimes`) : la règle du sujet passe avant celle du style (`recettes/categories.md`) : aucune
  photo d'une victime ni d'un lieu de crime, même ancienne ; d'un criminel, seulement ce que permet « Le vrai visage du
  condamné » ; le dossier se remplit de la carte, des dates, des
  unes de journaux d'époque du domaine public (sans photo de personne), d'objets d'enquête détourés (une loupe, une
  empreinte, une clé, une portière) et des tampons.
- **Une affaire hors de France** : la carte des départements ne sert pas ; mets le lieu sur la vraie Terre vue du ciel
  (`python3 outils/carte.py`, comme les styles cartes) ou garde le dossier sans carte (le numéro est l'année). Si l'affaire
  n'a ni lieu ni document à montrer, prends plutôt l'histoire à l'écran ou le dessin animé.

## Monter les plans (`import {usePretDossier, CarteDossier, …} from '../formats'`)

- **En tête du film** : `const geo = usePretDossier(); if (!geo) return null;` (attend la police de machine à écrire, la
  police des titres et la carte), puis `<BureauDossier t>` en fond.
- **`<CarteDossier geo vue t code="48" epingles fil>`** : `vue` = {lon, lat, s} (s ≈ 4 300 pour la France, 17 000 pour un
  département ; `melangeVue` pour zoomer), des épingles étiquetées, un fil rouge entre deux lieux (Versailles → l'affaire).
- **`<GravureDossier image a b legende>`** : une image punaisée (une par grande étape), jamais coupée ; `l` = sa largeur, `x` = son
  milieu, `y` = son haut, `h` = sa hauteur au plus (une petite, `l` sous 600, posée près d'un lieu de la carte, est recadrée) ; `<TapeDossier>` pour les dates et les
  notes (en haut : y ≈ 300 ; sous l'image : y ≈ 1170) ; `<FlecheDossier>` vers un détail de la gravure ;
  `<TamponDossier>` pour les tournants ; `<RatureDossier>` pour barrer un tampon démenti.
- **Rien ne descend sous y ≈ 1350** : c'est la place des sous-titres.
- **Le titre permanent** : `<TitreDossier numero="48" titre="LA BÊTE DU GÉVAUDAN" />`, dès la première image, jusqu'à la fin.
- **La fin** : l'image de l'affaire seule au centre, la question en note tapée, le tampon « NON RÉSOLU » (ou « RÉSOLU »).
- `config.json` : `"sousTitres": "bas"`, musique composée `mystere` (ou `peur` pour une affaire qui fait peur).

## Contrôler

Le bon département en rouge, chaque date tapée est juste, aucun tampon ne cache un sous-titre ou une note, les tampons se
lisent sur le fond sombre, le titre est là de la première à la dernière image.
