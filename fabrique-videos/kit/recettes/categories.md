# Les catégories et le ton de la chaîne

Chaque compte choisit une ou plusieurs catégories (`categories` dans son état) et un ton (`ton_chaine`). À la mise en route,
la page les appelle « thématiques » et les montre en images (une vraie vidéo Clap par thématique) : l'utilisateur peut décrire
sa chaîne seulement en cochant des thématiques, sans écrire de phrase (voir `bande_annonce` dans `CLAUDE.md`). Tout ce que tu
proposes pour ce compte (noms de chaîne, idées, programme, tendances) reste dans ses catégories, en les alternant. Chaque
idée et chaque entrée du plan porte sa `categorie` (l'identifiant ci-dessous). Sans catégorie choisie : propose un mélange
varié et dis-lui en une phrase qu'il peut choisir ses catégories dans « Ma chaîne et objectif ».

## Les catégories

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
| `hypnotique` | 🌀 Hypnotique et satisfaisant | des choses qui tournent, rebondissent, s'échappent : de l'animation pure, qu'on regarde jusqu'au bout | styles `illusion` et `echappe` SEULEMENT (voir `styles/`) | la musique générée par le style ; son TikTok conseillé |
| `jeux` | 🎲 Jeux et défis | devinettes en émojis, « Tu préfères ? », quiz, vrai ou faux : des vidéos qui font commenter | styles `emojis`, `preferes`, `quiz`, `vraifaux` | joyeuse |
| `astuces` | 💡 Astuces du quotidien | une astuce vraie et vérifiée, montrée pas à pas | style `astuce` | joyeuse |
| `explique` | ✏️ Expliqué simplement | une grande question expliquée par un petit bonhomme, avec humour | style `bonhommes` | joyeuse, marche comique |
| `duels` | ⚔️ Duels et comparaisons | A contre B, avant et après, les chiffres qui comparent | styles `duel`, `avantapres`, `chiffres` | épique |
| `competitions` | 🏁 Courses et compétitions | des billes aux couleurs des pays ou des clubs, une seule gagne (c'est la physique qui décide) | style `course` | la musique générée par le style |
| `peur` | 👻 Histoires qui font peur | légendes et faits étranges, ambiance sombre | style `peur`, histoire vraie | suspense, mystère |

Règles par catégorie :
- **Vérité partout** : même en humour absurde, le fait caché est vrai et vérifié ; le délire se voit comme un délire.
- **Mystères** : rien de morbide ni de sanglant, jamais de vraie victime récente ; « d'après la légende » pour ce qui n'est pas prouvé.
- **Marques** : des faits publics et vérifiés, aucune moquerie méchante contre une personne ; pas de logo réel dessiné.
- **Animaux** : comportements vérifiés (sources scientifiques), pas d'animal maltraité montré.
- **Le saviez-vous ?** : une seule anecdote, l'accroche dans la première seconde, la chute avant 25 secondes.
- **Sketchs** : voir « Les sketchs » dans `CLAUDE.md` (deux voix, par morceaux de 7 répliques).
- **Hypnotique, jeux, astuces, expliqué, duels, compétitions, peur** : ces catégories vont de pair avec leurs styles (colonne
  « formats ») ; propose surtout ces styles-là, et lis leur recette dans `recettes/styles/<id>.md`. Pour les styles calculés
  (illusion, balle qui s'échappe, course), le registre de la chaîne garantit qu'aucune vidéo ne se répète.
- **Hypnotique** : AUCUNE histoire, aucun « Et si… », aucune explication, aucune voix. Juste l'animation qui tourne,
  rebondit ou s'échappe, avec une accroche courte à l'écran et, pour les illusions, les phrases du défi. Jamais le style
  `fondhypnotique` dans cette catégorie (c'est une histoire racontée : il va avec Histoire vraie, Mystères ou Le saviez-vous ?).
- **Peur** : les mêmes règles que Mystères (rien de morbide ni de sanglant, « d'après la légende » pour ce qui n'est pas prouvé).
- **Duels** : chaque chiffre vérifié dans deux sources ; si elles se contredisent, pas de chiffre.
- **Compétitions** : jamais de logo de club ni de marque, seulement des couleurs et un nom ; le vainqueur n'est jamais choisi d'avance.

## Le ton de la chaîne (`ton_chaine`)

- `tout_public` (😇 Tout public) : aucun gros mot, aucune allusion ; drôle et malin, regardable en famille.
- `piquant` (😏 Un peu piquant) : taquin, quelques allusions légères, jamais vulgaire.
- `decale` (🤪 Très décalé) : gros mots permis, humour gênant assumé ; **jamais rien de sexuellement explicite**, rien
  d'humiliant pour une personne réelle, aucune moquerie sur les victimes d'un drame.
Le ton de la chaîne s’applique aux 3 accroches et au texte : une accroche drôle est plus ou moins osée selon lui.
