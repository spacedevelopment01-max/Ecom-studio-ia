# Calquer la vidéo qui a déjà marché (depuis 3.17 : toutes les vidéos, tous les styles)

Le sujet a fait ses preuves (`recettes/demande.md`) ; **sa forme aussi**. Avant d'écrire les accroches et le texte, Clap
décortique la vidéo à succès de ce sujet, seconde par seconde, et **reprend sa construction** partout où la sienne serait
plus lente, plus prévisible ou plus sage. On copie la construction (l'ordre des temps forts, ce qui est gardé pour la fin,
le moment où ça concerne le spectateur, le rythme de l'image), **jamais le contenu** : ni ses phrases, ni ses images, ni
ses titres, ni son montage plan pour plan.

Pourquoi : le propriétaire de Clap a fait juger ses vidéos d'essai par des relecteurs qui ne les avaient pas faites. Elles
étaient toutes « sages » : justes, propres, et pourtant on les quitte. La vidéo qui a fait des millions de vues sur le même
sujet n'est pas plus vraie : elle est mieux construite.

## 1. Choisir la vidéo à décortiquer

- Parmi les liens de la preuve (`preuve.liens`) et 1 ou 2 recherches (« <sujet> shorts », « <sujet> tiktok ») : **la plus
  vue au même format** (une vidéo courte, de moins de 3 minutes) dès qu'il en existe une à 50 000 vues lues ou plus ;
  sinon la plus vue tout court (une vidéo longue).
- **Si les vidéos courtes sur ce sujet font peu de vues alors qu'une longue en fait des millions**, écris-le dans
  `remarque` : l'angle qui retient est dans la longue (ce qu'elle garde pour la fin, la question qu'elle pose au
  spectateur), pas dans les vidéos courtes qui ont déjà essayé ton angle. Reprends celui de la longue.
- Une vidéo qui doit son succès à ses images se décortique aussi : ce qu'elle montre au moment fort est une leçon. Le vrai
  visage d'un condamné se montre comme elle, avec une image libre (`recettes/categories.md`, « Le vrai visage du
  condamné ») ; des images d'actualité ou une œuvre protégée, jamais : on prend sa construction, pas ses images.

## 2. La lire

`python3 outils/calque.py --lire <lien>` (gratuit) : titre, durée, vues, chapitres et, quand la plateforme la donne, la
transcription minutée. Si la plateforme refuse, cherche sa transcription ou un résumé minuté sur le web (2 recherches au
plus) ; à défaut, sa description et ses chapitres. **Jamais un temps inventé** : un moment que tu n'as pas pu dater a
`t` = null, et `lu` dit ce que tu as vraiment lu (`transcription`, `chapitres`, `resume`, `images`, `page`). Avec une
transcription sans temps, donne sa place dans le texte : `part` = de 0 à 1 (0,5 = à la moitié du texte) ; la comparaison
se fait alors avec elle.

## 3. La décortiquer, puis poser la nôtre à côté

Écris `<dossier>/calque.json` avant les accroches :

```
{"preuve": {"url": "…", "titre": "…", "vues": 1234567, "duree": 61, "format": "court" | "long", "lu": "transcription"},
 "remarque": "…",
 "leur": {"accroche": {"t": 0, "quoi": "ce qui est dit et montré"},
          "retournement": {"t": 9, "quoi": "le premier moment où ce qu'on croyait change"},
          "revelation": {"t": 41, "quoi": "la réponse, le nom, la pièce décisive"},
          "toi": {"t": 50, "quoi": "le moment où ça concerne le spectateur, ou null s'il n'y en a pas"},
          "changements_image": "un nouveau plan toutes les 2 s environ (ou null si illisible)",
          "silences": "où la voix se tait, et combien de temps",
          "musique": "où elle monte, où elle s'arrête",
          "derniere_phrase": "…",
          "temps_forts": [{"t": 0, "role": "accroche", "quoi": "…"}, …]},
 "notre": { les mêmes champs, pour la vidéo que tu vas écrire (t estimé à 18 caractères lus par seconde) },
 "reprises": [{"temps_fort": "retournement", "leur": "…", "avant": "ce que la nôtre faisait", "apres": "ce qu'elle fait"}]}
```

Rôles des `temps_forts` : `accroche`, `verrou`, `retournement`, `obstacle`, `revelation`, `toi`, `chute`. Mets-en 5 à 12,
dans l'ordre, pour chacune des deux vidéos.

## 4. Comparer et reprendre leur construction

Compare **en proportion de la durée** (une vidéo de 27 minutes et une de 30 secondes se comparent à 10 % près, pas à la
seconde) :

- **Plus lente** : un temps fort qui arrive plus tard chez nous (en proportion) que chez eux. Avance-le.
- **Plus prévisible** : nous racontons dans l'ordre des dates là où ils sautent ; nous n'avons pas de retournement là où
  ils en ont un ; notre révélation est déjà dans l'accroche alors qu'ils gardent une pièce pour la fin. Reprends leur
  ordre : ce qu'ils gardent pour la fin, garde-le aussi pour la fin (une autre pièce que l'accroche).
- **Plus sage** : ils montrent la pièce la plus forte, le détail qui choque ou qui fait sourire, le geste ; nous montrons un
  décor. Ils parlent au spectateur (« toi », ce que ça change pour lui) ; nous racontons de loin. Leur dernière phrase
  laisse une question ou un frisson ; la nôtre résume. Reprends leur façon.

**Ce qu'ils montrent en premier** (la menace, l'ampleur, ce qui fait peur ou envie) se garde toujours, condensé en 2 à 5 s,
même quand on ne garde pas leur ouverture dans l'ordre des dates : c'est ce qui fait rester avant toute méthode. **Leur
surprise la plus forte** (ce que le spectateur ne savait pas, ce qui le concerne) ne se garde jamais pour nos dernières
secondes : elle est promise dès l'accroche et tenue à la fin.

Pour une vidéo longue, garde **l'ordre et le rôle** de ses temps forts, ramenés aux bornes de Clap : le crochet de 0 à 2 s,
le verrou de 2 à 5 s, une relance toutes les 8 s, le plus gros rebondissement aux deux tiers, la chute qui tient la
promesse. Chaque reprise s'écrit dans `reprises` (`avant` = ce que
ton premier plan prévoyait, avant de comparer ; `apres` = ce que la vidéo fait maintenant). Une vidéo plus rapide, plus surprenante et plus osée que la leur sur
tous les points n'a rien à reprendre : `reprises` = [] et dis-le dans `remarque`.

Puis écris les accroches et le texte **d'après `notre` corrigée** (les accroches gardent leurs règles,
`recettes/accroche.md`).

## 5. Les contrôles

- `python3 outils/calque.py --verifier <dossier>` (gratuit) : refuse un calque incomplet, et chaque temps fort qui arrive
  plus tard chez nous que chez eux sans reprise qui en parle.
- `python3 outils/calque.py --tableau <dossier>` : le tableau côte à côte, en clair, pour le relire (et le montrer).
- `outils/ecriture.py` refuse un texte sans calque valable (à corriger avant la voix).
- Après le montage, relis la planche avec le tableau : le temps fort est-il à l'image au moment prévu ?

Un sujet imposé par le client (sans preuve) se calque aussi : cherche sa vidéo la plus vue (1 ou 2 recherches). Seuls les
styles sans voix (`echappe`, `course`, `illusion`, `decoupe`) et une partie de série après la première (le calque de la
première vaut pour toute la série) s'en passent.
