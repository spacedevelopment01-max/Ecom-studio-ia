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
  l'aube, un matin de brume), montre ce moment-là (`ciel="brume"`, lumière basse et froide du petit matin) : jamais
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
- **De vrais lieux, en relief** (pierre, laque usée, herbe, neige, éclairés par la lune ; ils passent en pleine lumière pendant un
  éclair) : `MerPeur` (une vraie mer qui renvoie la lune, `refletX`, `agitee` de 1 à 3), `Phare` (`lanterne`, `faisceau`, `fenetre`,
  `ombre`, `maison={false}` pour le phare seul), `MaisonPeur` (`fenetre`, `porte` qui s'ouvre, `allumee`, `ombre`), `ArbresMorts`
  (`yeux` = deux yeux de bête s'ouvrent entre les arbres), `RoutePeur` (lampadaire qui grésille et éclaire vraiment la route),
  `Cimetiere`, `PiecePeur` (une vieille pièce la nuit : le fond de l'horloge et de la table, `bougie` = la bougie éclaire le mur),
  `HorlogePeur` (`heure`, `minute` : l'aiguille essaie d'avancer et retombe), `TablePeur` (repas resté là, bougie, chaise
  renversée), `Empreintes` (pas enfoncés un à un), `BateauPeur` (un vapeur et sa fumée), `VaguePeur` (une vague énorme qui se
  lève et se brise), `Corbeaux`, `LunePeur` (la vraie lune). Le ciel du plan (`ciel`) donne son heure et sa couleur à tout ce qu'on y pose.
- **Remplis l'image** : un lieu grand, au milieu ou au tiers, son pied vers `y` 1200 à 1260 ; rien d'important sous les
  sous-titres (1400 à 1510). Un intérieur : `lune={false} etoiles={false} brume={0}` et `<PiecePeur>` derrière.
- **Pas de lueur dessinée par habitude** (halo, rayon, poussière qui brille) : une seule, si un moment précis la mérite. Ce qui éclaire (fenêtre, lanterne, bougie, éclair) éclaire
  vraiment les murs, le sol et l'eau : sers-toi des réglages `fenetre`, `porte`, `lanterne`, `bougie`, `eclairs`.
- **Une vraie pièce d'archive** (histoire vraie) : un document ou un objet du domaine public (un papier, une lettre, la
  une d'un journal d'époque, jamais une personne ni un corps) se montre en grand avec `<Media>` et
  `outils/medias.py --commons` ; c'est souvent l'image la plus forte de la vidéo.
- `python3 outils/objets.py --chercher "<mot>" "<mot>" --style peur` dit si un lieu existe. Un lieu qui manque (une église, un pont, une mine, un hôtel) : d'abord une vraie photo ou une gravure du lieu
  (`outils/medias.py --commons`), en grand avec `<Media>`. Sinon, sa silhouette noire (`#070a12`), découpée avec ses vrais
  détails (clocher, arches, cheminées), posée devant le ciel du plan sur un vrai sol : `<Lieu nom="sol-herbe" x={540}
  y={1260} fond={0.4} />` (`sol-foret`, `sol-neige`, `sol-lune`, `route` aussi). Jamais de personnage : une ombre floue derrière une
  fenêtre (`ombre`) suffit, et elle doit rester ambiguë.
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
