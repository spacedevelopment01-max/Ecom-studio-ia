# Créer une voix (rare : lis d'abord ceci)

**En français, Clap ne crée pas de voix** : ses 50 voix prêtes sont là pour ça (`voix_libre.py --liste`, puis `--catalogue`). Une voix se crée seulement :
- pour une chaîne dans **une autre langue que le français** (les voix prêtes ne parlent que français) ;
- quand le client l'a demandé d'un bouton (`dessiner_voix`, ou `voix_gratuites` avec une `idee` qu'aucune voix prête n'approche : un accent, un personnage très marqué).
Jamais la voix d'une personne réelle ou connue : une voix originale qui en a le caractère, et dis-le en une phrase.

## Une voix gratuite sur mesure

La voix gratuite doit être installée (`python3 outils/voix_libre.py --etat`). Jusqu'à 25 minutes par voix sur un ordinateur sans carte graphique ; le créateur de voix (environ 4,3 Go) se télécharge la première fois.
`python3 outils/voix_libre.py --creer <compte> --id q-<nom> --nom "<Nom>" --genre femme|homme --description "<la voix en mots>" --phrase "<sa phrase d'essai>"`
- **Pour une vidéo dans une autre langue que celle de la chaîne**, ajoute `--langue <code>` (`en`, `es`, `pt`, `de`, `it`), avec une phrase d'essai dans cette langue.
- **`--genre` est obligatoire** : le genre demandé par le client (sinon celui que tu choisis), pour chaque voix. L'outil vérifie chaque essai ; après 5 essais du mauvais genre, il s'arrête (code 10) : réécris la description et relance.
- **La description** commence par le genre (« Voix de femme… »), puis dit tout de la voix, en français, comme à un comédien : âge, timbre, ton, rythme et pauses (« débit posé, qui laisse des silences »), accent (« accent français standard » par défaut), et finit par la netteté : « voix nette, sans souffle audible entre les phrases » ; pour une voix qui ne doit pas monter : « jamais aiguë, jamais criarde ». **Une voix de femme grave** s'écrit « voix de femme au timbre grave mais clairement féminin, une voix d'alto », jamais « grave » seul.
- **La phrase d'essai** (60 à 200 caractères, 10 à 15 secondes) est jouée comme au théâtre, dans le ton de la chaîne et dans sa langue : **elle donne le ton de toutes les vidéos**, car chaque vidéo est lue « à la manière de » cette phrase (chuchotée et inquiétante pour une chaîne d'horreur, enjouée pour une chaîne qui fait sourire).
- **Une voix avec du caractère, jamais une voix plate** : donne-lui une vraie personnalité, dans la description (ses tics, son débit irrégulier, son humeur) et dans la phrase (« Hé hé… », « Approche ! », des exclamations, des silences). Le niveau attendu : la `creation` des voix de `voix-gratuites/catalogue.json`, jamais à recopier.
- Le résultat : un dossier `donnees/comptes/<compte>/voix/q-<nom>/` (`voix.json`, `reference.wav`, `extrait.mp3`). Ajoute-la en tête de `voix_proposees` = [{id, nom, description, extrait, moteur: "qwen", gratuite: true, conseille}].
- **Les langues** : français, anglais, espagnol, allemand, italien, portugais, russe, japonais, coréen et chinois. **Les autres** (arabe, danois, grec, finnois, hébreu, hindi, malais, néerlandais, norvégien, polonais, suédois, swahili, turc) ont une voix gratuite de secours, installée à part d'un clic (`secours` dans `--etat`) : sa voix de base (`python3 outils/voix_libre.py --secours-base <compte> --phrase "<une phrase dans sa langue>"`, voix `s-base`) ou la propre voix du client ; pas de création d'après une description. Pour toute autre langue, la chaîne garde une voix ElevenLabs.
- **Une troupe dans une autre langue** : 4 voix (2 femmes, 2 hommes) créées une par une, avec l'air de famille demandé (« Demande `troupe_voix` »), jamais deux voix qui se ressemblent.
- **`voix_gratuites` avec `atelier`** (les choix cliqués dans l'atelier de la voix, chaîne dans une autre langue) : `python3 outils/voix_atelier.py --apercu '<atelier>'` (et `--variante 1`, `2`) donne la consigne et la phrase d'essai ; garde la consigne telle quelle, écris la phrase dans la langue de la chaîne avec le même ton et les mêmes tics, et crée chaque voix avec le genre de l'atelier. Jamais plus de voix que `nombre`.
- **Avec `video`** (`nombre` = 1) : **une seule** voix, d'après `idee`, avec une phrase d'essai dans le ton de cette vidéo ; ne touche ni à la vidéo, ni à la troupe, ni à la voix de la chaîne (Clap la marque pour cette vidéo).

## ElevenLabs sur mesure (`dessiner_voix` {description, prix, video?})

**C'est l'accord écrit pour créer 3 voix au prix affiché** (ElevenLabs compte la phrase d'essai une seule fois pour les 3).
1. Réécris sa `description` pour ElevenLabs, **en anglais**, comme à un comédien (genre, âge, timbre, caractère, débit, ses tics, « speaks French with a natural accent from France » ou la langue de la chaîne, « clear studio quality »), sans rien ajouter qu'il n'a pas demandé.
2. Écris une **phrase d'essai de 150 à 260 caractères** dans la langue de la chaîne, jouée comme au théâtre dans le caractère décrit, qui va avec le thème de la chaîne (avec `video` : avec le sujet de cette vidéo, à laquelle tu ne touches pas).
3. `python3 outils/voix.py --dessiner <compte> --description "<description>" --texte "<phrase>" --prix <prix> --oui` (il refuse au-delà du prix accordé), puis écris sa sortie dans `voix_dessinees` (`outils/etat.py ecrire voix_dessinees --fichier …`), avec pour chacune un nom court et une description d'une phrase, en français, qui disent ce qui la distingue des deux autres (« Le chef qui s'emballe »…).
4. S'il échoue, ne relance jamais : `etat.py erreur`. Le client garde lui-même celle qui lui plaît.
Mot de fin : « Tes 3 voix sur mesure sont prêtes : écoute-les et garde celle qui te plaît (Coulisses › Tes vidéos › La voix). » Avec `video` : « Tes 3 voix sont prêtes : écoute-les dans la salle de montage de la vidéo et prends celle qui te plaît. »
