# 🤍 Les personnages blancs (`mannequins`)

Une histoire de couple, de famille, d'amitié ou d'émotion, jouée par des personnages tout blancs et lisses, la nuit, dans des
lieux sombres éclairés par une seule lampe. Peu de gestes, mais les bons : un regard qui se détourne, une main qui ne vient pas. La voix dit ce
que personne n'ose dire, l'image montre la scène exacte. Composants : `moteur/src/formats/mannequins.tsx`. Exemple complet :
`exemples/styles/mannequins.tsx`.

## Écrire

- **Une scène que tout le monde a vécue, jamais un cours.** On ne dit pas « la communication est importante dans le couple » : on montre deux
  personnes qui ne se parlent plus que des courses et des factures. Chaque phrase doit pouvoir se jouer dans un lieu, avec un geste.
- **Deux façons de raconter**, à choisir avant d'écrire :
  - **la scène** (la plus forte) : « ils », « elle », « il », ou « ton père », « ta meilleure amie ». Des personnages inventés, une situation vraie
    pour beaucoup de gens, aucun chiffre, aucun « les études disent ».
  - **le fait** : une découverte vraie sur nos émotions, vérifiée dans **deux sources sérieuses** (`recettes/faits.md`), jouée par les personnages.
    Jamais un pourcentage, un « 9 couples sur 10 » ou un « selon la science » sans ces deux sources : c'est le défaut numéro un de ce genre de vidéo.
- **Des mots simples, des phrases courtes, des silences.** Le détail concret bat le grand mot : « un “ça va” dit sans lever les yeux » vaut mieux que
  « un manque d'attention ». Pas de métier ni de jargon (attachement évitant, pervers narcissique, trauma…).
- **Une progression** : la scène qui serre le cœur, ce qui s'est perdu et comment (deux ou trois petits moments, du plus banal au plus lourd), le moment
  fort (l'image qui dit tout), puis la dernière image : un geste possible, ou une vérité qui reste.
- **La fin ne fait jamais la leçon** : aucun conseil, aucun ordre (« parlez-vous », « quitte-le », « consultez »), aucun diagnostic sur quelqu'un. Une phrase
  qui laisse le spectateur penser à une personne précise. C'est ce qui fait envoyer la vidéo.
- **Jamais** : violence montrée, suicide, mutilation, deuil d'un enfant, intimité sexuelle (même suggérée), accusation d'un sexe contre l'autre (« les hommes sont
  tous… »). Les deux personnages ont chacun leur part, ou aucun n'a tort. Un sujet lourd se raconte par l'absence : une chaise vide, une valise dans l'entrée.
- **Durée** : 25 à 45 s (`courte`) ; 60 à 90 s quand l'histoire a deux époques. Une voix posée et proche, qui laisse respirer : vise 14 à 16 caractères par seconde.

## Le début

- **Image 0** : les deux personnages, déjà dans la situation, et ce qui cloche se voit sans la voix (dos à dos dans le même lit, un seul des deux qui regarde l'autre).
- **Première phrase** : la scène, en moins de 10 mots, sans explication (« Ils dorment dans le même lit. »). La deuxième renverse la première (« Et pourtant, ils se sont
  déjà quittés. »). Jamais une question générale, jamais « savais-tu que ».
- **Juste après** : le premier petit moment où tout a commencé, dans un autre lieu.
- **Leviers** : `toi`, `renversement`. **Le piège** : une phrase de calendrier (« l'amour, c'est… »), jolie et vide.

## Monter les plans (`import {PlanMannequins} from '../formats/mannequins'`)

Chaque plan est **un seul composant**, qui fait le lieu, les corps, la lumière, la caméra et les sous-titres :

```tsx
[3.4, 5.5, () => <PlanMannequins lieu="salon" cadre="moyen" camera="recule"
  qui={[{qui: 'lui', place: 'canape-gauche', geste: 'téléphone'},
        {qui: 'elle', place: 'canape-droite', geste: 'bras croisés', humeur: 'triste', regarde: 'lui', puis: [{t: 1.1, regarde: 'le sol'}]}]} />],
```

- **`lieu`** et ses places (`place`) :

| lieu | places | pour dire |
|---|---|---|
| `dessus` (le lit vu du plafond) | `lit-gauche`, `lit-droite`, `lit-milieu` | deux personnes et ce qui les sépare |
| `sommeil` (le lit vu du pied, sous la couette) | `gauche`, `droite`, `milieu` | l'insomnie, la dispute muette |
| `chambre` | `bord-gauche`, `bord-droite` (assis au bord du lit, de dos l'un à l'autre), `assis-gauche`, `assis-droite`, `debout-gauche`, `debout-droite` | après la dispute |
| `salon` | `canape-gauche`, `canape-droite`, `canape-milieu`, `derriere-gauche`, `derriere-droite`, `devant-gauche`, `devant-droite`, `sol-gauche`, `sol-droite` | les soirs qui se ressemblent |
| `cuisine` | `gauche`, `droite`, `face-gauche`, `face-droite` (l'un vers l'autre), `plan-gauche`, `plan-droite`, `devant-gauche`, `devant-droite` | le quotidien |
| `table` | `gauche`, `droite` (assis face à face), `derriere-gauche`, `derriere-droite` | les repas sans un mot, les factures |
| `entree` | `porte`, `porte-dos`, `gauche`, `droite`, `devant-gauche`, `devant-droite`, `sol-porte` | partir, rentrer, attendre |
| `bain` | `bord-gauche`, `bord-milieu`, `bord-droite`, `debout-gauche`, `debout-droite`, `sol` | pleurer seul |
| `deux` (deux pièces, un mur entre elles) | `gauche`, `droite`, `couloir-gauche`, `couloir`, `couloir-droite` | sous le même toit, chacun de son côté |
| `bureau` | `bureau`, `devant-gauche`, `devant-droite`, `fenetre-dos` | le travail qui prend toute la place |
| `rue` (un banc, la nuit) | `banc-gauche`, `banc-milieu`, `banc-droite`, `devant-gauche`, `devant-droite`, `loin`, `marche` | se retrouver, se perdre |
| `cafe` | `gauche`, `droite`, `debout-gauche`, `debout-droite` | la première fois, la dernière fois |
| `voiture` | `gauche`, `droite` (assis à l'avant) | le trajet sans un mot |
| `couloir` | `milieu`, `dos`, `gauche`, `droite`, `loin`, `loin-face`, `sol-gauche`, `sol-droite` | s'éloigner |
| `cabinet` (deux fauteuils) | `gauche`, `droite` | se confier |
| `vide` (une estrade, rien autour) | `milieu`, `gauche`, `droite`, `assis`, `loin-gauche`, `loin-droite`, `devant-gauche`, `devant-droite` | les images fortes |

- **`qui`** : `lui`, `elle`, `un ami`, `une amie`, `sa mère`, `son père`, `enfant`, `fillette` (une seule fois chacun dans un plan). Pour chacun :
  - `geste` : `rien`, `bras croisés`, `main au menton`, `main sur le front`, `tête dans les mains`, `mains jointes`, `main sur le cœur`, `mains sur les hanches`, `parle`,
    `explique`, `dit stop`, `tend la main`, `accuse`, `hausse les épaules`, `essuie une larme`, `téléphone`, `au téléphone`, `tasse`, `boit`, `ordinateur`, `papier`, `livre`,
    `photo`, `clés`, `panier`, `valise`, `cadeau`, `cœur`, `cœur brisé`, `bougie`, `porte`, `marche`, `fait les cent pas` ;
  - `humeur` : `neutre`, `sourire`, `tendre`, `triste`, `inquiet`, `colere`, `las`, `froid`, `surpris`, `peur`, `pleure`, `dort` ;
  - `regarde` : le nom de l'autre, `caméra`, `le sol`, `au loin`, `le plafond` ; au lit, `pose` : `sur le dos`, `dos à l’autre`, `face à l’autre` ;
  - `puis={[{t: 1.2, regarde: 'elle', humeur: 'tendre'}]}` : ce qui change **pendant** le plan, à la seconde `t` du plan. C'est là que l'histoire se joue : un regard qui
    se lève, une tête qui se baisse. **Un plan sur deux au moins en a un**, calé sur le mot qui le dit.
- **`ensemble`** (à deux, debout, assis ou couchés selon leurs places) : `enlacés`, `front contre front`, `main dans la main`, `dos à dos`, `tête sur l’épaule`, `main sur l’épaule`,
  `se cherchent la main`. Avec `ensembleDes={1.3}`, les mains ne se rejoignent qu'à cette seconde.
- **`image`, l'image forte** (une ou deux par vidéo, sur la phrase qui compte, plutôt dans `vide`) : `mur` (un vrai mur monte entre le premier, devant, et le second, dont on ne voit plus que la tête : compte 2,5 s), `fil rouge` (il les relie ;
  `finit="casse"` : il casse), `poids` (il porte une énorme boule), `boulet au pied`, `cage`, `ficelles` (une marionnette), `batterie` (elle se vide au-dessus de la tête),
  `miroir` (`reflet="triste"` : il sourit, son reflet non), `foule` (seul au milieu des autres, tous de dos), `nuage` (il pleut sur lui seul), `cœur brisé`.
  Une image forte doit se comprendre en une seconde, sans légende.
- **`cadre`** : `large`, `moyen`, `serré`, `visage`, et `sur="elle"` pour se caler sur une seule personne. **`camera`** : `avance`, `recule`, `glisse à gauche`, `glisse à droite`,
  `monte`. Elle est toujours lente et ne s'arrête jamais. `avance` quand l'émotion monte, `recule` quand quelqu'un se retrouve seul.
- **`mot="L’ABSENCE"`** : le grand mot jaune du moment fort, **une seule fois par vidéo**, trois mots au plus (`\n` pour passer à la ligne), `motDes` = sa seconde dans le plan. Il remplace les sous-titres de ce plan.
- **`meteo`** : `pluie` ou `neige` (dans `rue` ou `vide`). **`ambiance`**, la même dans toute la vidéo : `nuit` (par défaut, bleu-gris), `glace`, `braise`, `aube`, `brume`, `violette`.
  Un souvenir heureux peut passer en `aube` ou en `braise`, puis on revient à la nuit : la couleur dit alors quelque chose.
- **Les sous-titres sont dessinés par le style** (blancs, en capitales, mot par mot, sur deux lignes, au-dessus des têtes) : mets `"sousTitres": "aucun"` dans `config.json`.
  Rien d'autre ne s'écrit à l'écran : ni titre, ni flèche, ni cadre, ni emoji.
- **Rythme** : un plan dure 2 à 4 s, coupé net sur le début d'une phrase ou d'un membre de phrase. Jamais deux fois de suite le même lieu dans le même cadre : on change de lieu, ou on passe du
  `moyen` au `visage`. Aucun fondu, aucun effet entre les plans.
- **Musique** composée `triste`, `nostalgie` ou `douce` (0,13 à 0,17), `"fort"` sur l'image forte. Presque aucun bruitage : une tasse posée, une porte, des clés, la pluie. Jamais deux à la fois.

## Varier d'une vidéo à l'autre

Change d'histoire avant de changer de couleur : un couple, un père et son enfant, deux amies qui ne s'appellent plus, une mère qui dit que tout va bien, quelqu'un seul au milieu des autres, un
collègue épuisé. Change aussi les lieux (4 à 6 par vidéo, pas toujours le lit et la cuisine), l'image forte, l'`ambiance` de la chaîne, et le sens de la fin : une main qui se tend, une porte
qui se ferme, un souvenir. Deux vidéos de suite n'ont jamais la même image forte ni le même premier lieu. Une série marche très bien (« Ce qu'on ne dit pas à… »).

## Pièges

- Une phrase que le plan ne joue pas : si on dit « il ne la regarde plus », il regarde ailleurs, et elle le regarde.
- Des personnages immobiles : sans `puis`, sans geste, la vidéo devient un diaporama.
- Tout en tristesse : au moins un plan clair (un souvenir, un sourire, un geste tendre), sinon la fin ne touche plus.
- Deux images fortes collées l'une à l'autre, ou une image forte dès le début : elle perd son effet.
- Un nom de lieu, de place ou de geste inventé : le rendu s'arrête et donne la liste de ceux qui existent.
- Des sous-titres en double : `"sousTitres": "aucun"` dans `config.json`.
