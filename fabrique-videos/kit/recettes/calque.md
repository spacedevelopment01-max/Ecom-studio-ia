# Calquer la vidéo qui a déjà marché (depuis 3.17 : toutes les vidéos, tous les styles sauf « De chaque pays »)

**Sauf « De chaque pays »** (`chaquepays`, depuis 3.24, règle du propriétaire) : sa construction est fixée par sa recette (un
pays après l'autre, ce qu'on y trouve, aucun récit), donc ni Shorts décortiqués, ni calque ; son sujet garde sa preuve dans
la carte de la demande. `outils/ecriture.py` ne les demande pas pour ce style.

Le sujet a fait ses preuves (`recettes/demande.md`) ; **sa forme aussi**. Avant d'écrire les accroches et le texte, Clap
décortique la vidéo à succès de ce sujet, seconde par seconde, et **reprend sa construction** partout où la sienne serait
plus lente, plus prévisible ou plus sage. On copie la construction (l'ordre des temps forts, ce qui est gardé pour la fin,
le moment où ça concerne le spectateur, le rythme de l'image), **jamais le contenu** : ni ses phrases, ni ses images, ni
ses titres, ni son montage plan pour plan.

Pourquoi : le propriétaire de Clap a fait juger ses vidéos d'essai par des relecteurs qui ne les avaient pas faites. Elles
étaient toutes « sages » : justes, propres, et pourtant on les quitte. La vidéo qui a fait des millions de vues sur le même
sujet n'est pas plus vraie : elle est mieux construite.

## 1. Décortiquer les 5 meilleures (règle du propriétaire, depuis 3.17 : « la base de tout »)

Avant d'écrire une histoire, Clap trouve **les 5 Shorts les plus vus sur cette même histoire** et les regarde vraiment :

1. `python3 outils/decortiquer.py --histoire "<histoire>" --compte <compte> [--recherche "<autres mots>"]… [--lien <Short>]…`
   (gratuit). Il cherche sur YouTube avec le filtre « Shorts » (la page de résultats, 2 à 4 recherches : l'histoire en
   français, son nom anglais, le moment raconté), garde les 5 plus vus (**jamais un Short sous 50 000 vues**, depuis 3.24 : trop peu vu, il ne prouve rien ; s'il en reste moins
   de 5 au-dessus, l'outil en étudie moins et l'écrit dans « remarque »), les **télécharge un par un, les transcrit avec la
   transcription de Clap, et les efface aussitôt**. Pour chacun, il écrit la transcription minutée, la phrase de la
   première seconde, chaque changement d'image (et le temps moyen d'un plan), une dizaine d'images clés et des indices de
   relances. **TikTok** : cherche sur le web « <histoire> tiktok » (2 recherches au plus), puis la même vidéo en Short
   sur YouTube, et passe-la avec `--lien`. **Jamais Instagram ni Facebook** (ils exigent une connexion), **jamais avec le
   compte du client** (l'outil n'utilise ni cookie, ni connexion, ni navigateur : un compte qui télécharge risque d'être
   bloqué). **Une seule fois par histoire** : c'est rangé dans la carte de la demande, et l'outil ne refait rien s'il l'a
   déjà fait.
   **Les 5 doivent parler de la même chose que notre vidéo** (3.18, vidéo du croissant : « histoire du croissant » a
   ramené 4 recettes, plus vues que les vraies histoires). Chaque recherche dit le sujet ET l'angle (« origine du
   croissant », « d'où vient le croissant »), jamais le sujet seul ; l'outil fait passer d'abord les Shorts dont le titre a
   tous les mots d'une recherche (`sur_le_sujet`) et signale les autres ; `--exclure recette` (ou `tuto`…) retire les
   titres hors sujet ; `--chercher "<recherche>"` montre la liste avant (✗ = sans doute hors sujet). Un Short hors sujet ne
   se calque jamais : relance avec `--refaire` et de meilleures recherches.
2. **Regarde les images clés** (`decortique/<histoire>/images/`) et lis chaque transcription, puis complète
   `decortique/<histoire>/decortique.json` (outil d'écriture de fichiers), pour chaque Short : `relances` = [{t, phrase,
   type}] (chaque relance et sa seconde ; types : question, sauf_que, chiffre, promesse_fin, retournement, revelation,
   danger, toi, element), `rebondissement` = {t, quoi}, `fin` (la dernière phrase et ce qu'elle laisse), `texte_ecran`
   (ce qui est écrit à l'écran, les zooms, le moment fort montré) ; puis, pour les 5 ensemble, `construction` =
   {accroche, relances, rebondissement, fin, rythme} : **la construction commune** que notre vidéo reprend.
3. `python3 outils/decortiquer.py --histoire "<histoire>" --compte <compte> --verifier` jusqu'à ✅, et `--tableau` pour
   les voir côte à côte.
4. **Si YouTube refuse le téléchargement** (l'outil le dit) : repli sur les titres et les vues, la construction se tire
   de ce qu'ils promettent ; **dis-le au client dans le mot de fin**.
5. **La roue de secours : une panne de YouTube ne bloque jamais la fabrication.** Si la recherche ne trouve aucun Short
   (page changée, panne), l'outil prend tout seul les liens de preuve du sujet dans la carte de la demande et les décortique
   à la place (donne-lui le sujet de la carte avec `--sujet "<preuve.sujet>"` ; tu peux aussi les passer avec `--lien`).
   **S'il n'y a vraiment rien à regarder** (l'outil écrit « Aucun Short n'a pu être regardé ») : écris quand même
   l'histoire ; note-le dans la vidéo (`outils/etat.py video <id> '{"decortique": "decortique/<histoire>/decortique.json"}'`),
   calque la vidéo de la preuve si tu peux la lire (point 2, par une autre source que YouTube au besoin), et **dis-le au
   client dans le mot de fin** en une phrase simple (« YouTube ne répondait pas : je n'ai pas pu regarder les vidéos qui
   ont marché sur cette histoire, je l'ai écrite d'après ses sources »). `outils/ecriture.py` ne bloque pas ce texte ; à
   la vidéo suivante sur cette histoire, l'outil retente tout seul.
6. **Le mode conforme aux conditions de YouTube** (depuis 3.21, allumé par le vendeur : `--conforme`,
   `CLAP_YOUTUBE_CONFORME=1` ou `donnees/conformite.json` = `{"youtube_sans_telechargement": true}`) : rien n'est
   téléchargé ni lu sur les pages de YouTube. Avec une clé YouTube (l'interface officielle, gratuite), l'outil donne les
   Shorts les plus vus avec leur titre, leurs vues et leur durée ; sans clé, les liens de la carte de la demande. Le
   décortiqué porte alors `conforme` = true et `repli` = true : remplis `construction` d'après les titres, les durées, ce
   que disent les sources de l'histoire et la preuve de la carte, et calque la construction connue des Shorts qui
   marchent (ce fichier, point 2). Rien à dire au client : ce n'est pas une panne.

Puis le calque ci-dessous : la vidéo décortiquée en détail (`preuve`) est **la plus vue des 5**, et
`preuve.decortique` = `decortique/<histoire>/decortique.json`. On écrit et on monte **notre** version avec leur
construction, **jamais leurs phrases ni leurs images**. `outils/ecriture.py` refuse un texte dont l'histoire n'a pas été
décortiquée (vidéos écrites depuis 3.17).

Pour un sujet qui n'est pas une histoire (un jeu, une liste, une astuce) : même outil, avec le sujet à la place de
l'histoire. **Si les vidéos courtes sur ce sujet font peu de vues alors qu'une longue en fait des millions**, écris-le
dans `remarque` du calque : l'angle qui retient est dans la longue. Une vidéo qui doit son succès à ses images se
décortique aussi : ce qu'elle montre au moment fort est une leçon. Le vrai visage d'un condamné se montre comme elle, avec
une image libre (`recettes/categories.md`, « Le vrai visage du condamné ») ; des images d'actualité ou une œuvre
protégée, jamais : on prend sa construction, pas ses images.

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
{"preuve": {"url": "…", "titre": "…", "vues": 1234567, "duree": 61, "format": "court" | "long", "lu": "transcription",
            "decortique": "decortique/<histoire>/decortique.json"},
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

`preuve.duree` = la vraie durée lue ; si elle n'a pas pu être lue, `null` (jamais une durée devinée) : les temps forts se
comparent alors par leur place dans le texte (`part`, de 0 à 1), et `format` peut rester `null` pour un lien `/shorts/`.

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
