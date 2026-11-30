# Les catégories et le ton de la chaîne

Chaque compte choisit une ou plusieurs catégories (`categories` dans son état) et un ton (`ton_chaine`). La page les appelle
« thématiques » : ce sont **des sujets** (de quoi parle la chaîne), jamais des formes. La forme, c'est le **style** de la
vidéo (`recettes/styles.md`), choisi à part (« Tes vidéos ressemblent à… », en images). À la mise en route, l'utilisateur
peut décrire sa chaîne seulement en cliquant (des styles et/ou des thématiques), sans écrire de phrase (voir `bande_annonce`
dans `CLAUDE.md`). Tout ce que tu proposes pour ce compte (noms de chaîne, idées, programme, tendances) reste dans ses
catégories, en les alternant, **et chaque idée marie un sujet avec un style qui va avec lui** (la table « Quels sujets pour
quel style », dans `recettes/styles.md`). Chaque idée et chaque entrée du plan porte sa `categorie` (l'identifiant
ci-dessous), sauf pour un style sans sujet (`illusion`, `echappe`, `course`) : `categorie` = null. Sans catégorie choisie :
propose un mélange varié, dans des styles qui vont avec, et dis-lui en une phrase qu'il peut choisir ses thématiques dans
Coulisses › Ta chaîne.

Avant 2.34, il y avait quatre autres « thématiques » qui étaient en fait des formes : `hypnotique`, `jeux`, `duels` et
`competitions`. Elles n'existent plus : un compte qui les avait les a vues devenir des styles préférés (hypnotique → illusion
et echappe ; jeux → emojis, preferes, quiz, vraifaux ; duels → duel, avantapres, chiffres ; competitions → course), et
`categories_avant_2_34` garde ce qu'il avait choisi.

## Les catégories (les 13 sujets)

| id | nom | ce que c'est | formats (voir `formats.md`) | musique conseillée |
|---|---|---|---|---|
| `humour` | 😂 Humour absurde | un délire complètement fou, avec un vrai fait caché dedans | délire + vrai fait | marche comique, joyeuse |
| `histoire` | 📜 Histoire vraie | les ratés, les morts absurdes, les secrets de l'Histoire | histoire vraie et absurde | épique, mystère |
| `pourquoi` | 🤔 Pourquoi… | le corps et le quotidien : les questions qu'on n'ose pas poser | « Pourquoi… » | joyeuse, marche comique |
| `etsi` | 🌍 Et si… | un scénario impossible, expliqué pour de vrai | « Et si… » (compte à rebours) | suspense |
| `science` | 🔬 Science étonnante | les faits scientifiques qui font dire « non ?! » | « Pourquoi… », histoire vraie | mystère, joyeuse |
| `animaux` | 🐾 Animaux incroyables | les bêtes les plus bizarres et leurs super-pouvoirs | histoire vraie, « Pourquoi… » | joyeuse, marche comique |
| `mysteres` | 🕵️ Mystères et légendes | énigmes jamais résolues, légendes qui font frissonner | histoire vraie, mystérieux | mystère, suspense |
| `marques` | 💰 Marques et business | les plus gros flops et les coups de génie des marques | histoire vraie et absurde | épique, marche comique |
| `sketchs` | 🎭 Sketchs | deux personnages, une situation absurde, deux voix | sketch au téléphone | aucune ou très douce |
| `savais` | ⚡ Le saviez-vous ? | une anecdote en 15 à 25 secondes, pile pour faire réagir | histoire vraie courte | joyeuse |
| `astuces` | 💡 Astuces du quotidien | une astuce vraie et vérifiée, montrée pas à pas | surtout le style `astuce` | joyeuse |
| `explique` | ✏️ Expliqué simplement | une grande question expliquée simplement, avec humour | surtout le style `bonhommes` | joyeuse, marche comique |
| `peur` | 👻 Histoires qui font peur | légendes et faits étranges, ambiance sombre | surtout le style `peur`, histoire vraie | suspense, mystère |

Règles par catégorie :
- **Vérité partout** : même en humour absurde, le fait caché est vrai et vérifié ; le délire se voit comme un délire.
- **Mystères** : rien de morbide ni de sanglant, jamais de vraie victime récente ; « d'après la légende » pour ce qui n'est pas prouvé.
- **Marques** : des faits publics et vérifiés, aucune moquerie méchante contre une personne ; pas de logo réel dessiné.
- **Animaux** : comportements vérifiés (sources scientifiques), pas d'animal maltraité montré.
- **Le saviez-vous ?** : une seule anecdote, l'accroche dans la première seconde, la chute avant 25 secondes.
- **Sketchs** : voir « Les sketchs » dans `CLAUDE.md` (deux voix, par morceaux de 7 répliques).
- **Astuces, expliqué, peur** : ces sujets ont leur style à eux (colonne « formats ») ; propose surtout celui-là, et
  d'autres seulement s'ils vont avec ce sujet (table de `recettes/styles.md`). Lis la recette du style dans
  `recettes/styles/<id>.md`.
- **Peur** : les mêmes règles que Mystères (rien de morbide ni de sanglant, « d'après la légende » pour ce qui n'est pas prouvé).
- **Jamais un sujet avec un style qui ne va pas avec lui** (table de `recettes/styles.md`), et jamais de thématique pour les
  styles sans sujet (`illusion`, `echappe`, `course`) : leurs règles (aucune histoire, aucune voix, le vainqueur jamais choisi)
  sont dans `recettes/styles.md`.

## Le ton de la chaîne (`ton_chaine`)

- `tout_public` (😇 Tout public) : aucun gros mot, aucune allusion ; drôle et malin, regardable en famille.
- `piquant` (😏 Un peu piquant) : taquin, quelques allusions légères, jamais vulgaire.
- `decale` (🤪 Très décalé) : gros mots permis, humour gênant assumé ; **jamais rien de sexuellement explicite**, rien
  d'humiliant pour une personne réelle, aucune moquerie sur les victimes d'un drame.
Le ton de la chaîne s’applique aux 3 accroches et au texte : une accroche drôle est plus ou moins osée selon lui.
