# 🌒 Les histoires qui font peur (`peur`)

Des légendes et des faits étranges vérifiés, racontés la nuit : brume, lune, lieu isolé, un titre qui intrigue, des
sous-titres jaunes mot par mot, le vent ou les vagues en fond. On montre les lieux, les traces et ce qui manque ; **jamais
une personne, jamais de violence, jamais de sang**. Composants : `moteur/src/formats/peur.tsx`. Exemple complet :
`exemples/styles/peur.tsx`.

## Écrire

- **Vrai ou légende, toujours dit** (`recettes/faits.md`) : ce qui est prouvé (archives, journaux d'époque, rapports
  officiels) se dit simplement ; ce qui vient de récits plus tardifs s'écrit « d'après la légende », « d'après les
  récits », et la `mention` le montre à l'écran (« D'après la légende »). Les détails ajoutés au fil des années (le repas
  sur la table, l'horloge arrêtée) sont les plus beaux… et souvent les moins sûrs : on les garde, mais signalés.
- **Respect** : des personnes réelles ont disparu ou sont mortes. Pas de moquerie, pas de détail macabre, pas de nom de
  victime récente, aucune affaire de moins de 50 ans dont les proches pourraient voir la vidéo. Aucune théorie présentée
  comme vraie (fantôme, monstre) : on raconte ce qu'on a trouvé, ce qu'on a cru, et ce que l'enquête a conclu.
- **Les pièces les plus fortes de l'affaire** : avant d'écrire, liste les 3 éléments les plus troublants
  d'après tes sources (un code jamais déchiffré, une cause de mort inconnue, un indice qui mène quelque part) : la vidéo
  en contient au moins 2, le plus fort aux deux tiers. Ce que le verrou promet (« on sait peut-être qui il était ») se
  donne avant la fin, avec la prudence de `recettes/faits.md` ; une promesse non tenue fait partir le spectateur déçu.
- **Le moment et la lumière vrais** : la nuit est l'ambiance du style, mais quand les faits disent un moment (découvert à
  l'aube, un matin de brume), dessine ce moment-là (`ciel="brume"`, lumière basse et froide du petit matin) : jamais
  une image qui contredit les faits.
- **Le rythme** : des phrases courtes, au passé ou au présent, des silences (les points), des détails des sens (le froid, le
  bruit qui manque, la lumière éteinte). Les dates s'affichent (`date`, tapée à la machine). Une relance toutes les 8 à
  12 s (« Personne ne l'attend. »). Le détail le plus troublant aux deux tiers.
- **La chute** : la dernière phrase fait froid dans le dos et renvoie au titre (« Et plus personne n'y dort. »), ou laisse
  la question ouverte (« On ne sait toujours pas. »). Jamais « abonne-toi pour la suite » (sauf une série, `recettes/series.md`).
- **Durée** : 20 à 35 s (`courte`) ; 45 à 75 s pour une histoire en deux temps. Une voix posée, plus lente (moins de
  caractères par seconde que d'habitude) : vise 15 à 16 caractères par seconde, pauses comprises.

## Le début

- **Image 0** : le lieu, de nuit, avec la chose qui manque ou qui ne va pas. **Elle se comprend sans la voix** : l'objet est reconnaissable au premier coup d'œil (une étiquette arrachée a ses fils qui pendent ; un simple rectangle en pointillés ne dit rien).
- **À l'écran** : le titre (`titre` + `italique`), le fait inquiétant et concret (un nombre, un lieu), qui intrigue sans tout dire.
- **Première phrase** : le plus inquiétant d'abord, dit bas (« Trois gardiens de phare se sont volatilisés, et on ne les a jamais retrouvés. »). Jamais la date ni le lieu d'abord ; un mot fort en premier, jamais « Sur » ou « Dans » seul à l'écran.
- **Juste après** : le détail qui rend l'explication simple impossible.
- **Leviers** : `frisson`, `curiosite`. **Le piège** : un adjectif qui fait peur, sans fait.

## Monter les plans (`import {PlanPeur, Phare, …} from '../formats'`)

- **`<PlanPeur ciel titre italique date mention lune eclairs brume ambiance volume zoom vers noir etoiles>`** :
  ciels `brume`, `orage` (pluie et éclairs aux temps `eclairs`), `neige`, `pluie`, `lune_rouge`, `foret`.
  `lune` = {x, y, r, rouge?, voile?} ou `false` (intérieur). `ambiance` = `'vent'` ou `'vagues'` (fichiers
  `sons/vent.wav` et `sons/vagues.wav`, en boucle continue d'un plan à l'autre) ou `null`, avec son `volume` (0,3 à 0,6).
  `zoom={[[0, 1], [5, 1.12]]}` = la caméra avance lentement (toujours, c'est ce qui fait monter la tension).
  `noir={[[0, 0], [3, 1]]}` = l'image s'éteint. `etoiles={false}` pour un intérieur.
- **Les sous-titres sont dessinés par le format** (jaunes, gros, les mots arrivent un par un, le mot dit grossit) :
  mets `"sousTitres": "aucun"` dans `config.json` (sinon ils s'affichent deux fois). `sousTitres={false}` sur un plan les cache.
- **Lieux et objets (silhouettes)** : `MerPeur` (reflet de lune, `agitee`), `Phare` (`lanterne`, `faisceau`, `fenetre`,
  `ombre`), `MaisonPeur` (`fenetre`, `porte`, `allumee`, `ombre`), `ArbresMorts` (`yeux` = deux yeux s'allument entre les
  arbres), `RoutePeur` (lampadaire qui grésille), `Cimetiere`, `HorlogePeur`, `TablePeur` (repas resté là, bougie),
  `Empreintes` (pas qui apparaissent un à un), `BateauPeur`, `VaguePeur` (une vague énorme qui se brise), `Corbeaux`, `LunePeur`.
- **Une vraie pièce d'archive** (histoire vraie) : un document ou un objet du domaine public (un papier, une lettre, la
  une d'un journal d'époque, jamais une personne ni un corps) se montre en grand avec `<Media>` et
  `outils/medias.py --commons` ; c'est souvent l'image la plus forte de la vidéo.
- Un lieu qui manque (une église, un pont, une mine, un hôtel) se dessine dans `plans.tsx` en silhouettes noires
  (`#070a12`), une seule source de lumière chaude (fenêtre, lanterne), un reflet froid de lune. Jamais de personnage :
  une ombre floue derrière une fenêtre (`ombre`) suffit, et elle doit rester ambiguë.
- **Musique** composée `mystere`, `suspense` ou `peur` (0,12 à 0,16). Bruitages : seulement ce qu'on voit (un éclair, une porte qui
  claque). Moins il y en a, plus ils font sursauter.

## Varier d'une vidéo à l'autre

Change de lieu (phare, forêt, route, maison, île, cimetière, bateau), de ciel (brume, orage, neige, lune rouge), d'ambiance
sonore (vent, vagues) et de type d'histoire (disparition, objet maudit, lieu abandonné, signal inexpliqué, légende locale
prouvée par la carte de la demande, `recettes/demande.md`). Les séries marchent très bien ici (« Les phares maudits », « Les villages
abandonnés »).

## Pièges

- Une légende racontée comme un fait (ou l'inverse) : la `mention` à l'écran doit dire ce qu'il en est.
- Une histoire connue racontée comme les autres : garde-la (le public la veut), mais trouve l'angle que personne n'a pris
  (le détail raté, le témoin, la nuit vue de près).
- Un écran trop noir : il faut toujours une lumière (lune, fenêtre, lanterne) et une silhouette lisible. Vérifie la planche.
- Un visage, un corps, du sang, un cadavre : jamais, même en silhouette.
- Des sous-titres en double : `"sousTitres": "aucun"` dans `config.json`.
