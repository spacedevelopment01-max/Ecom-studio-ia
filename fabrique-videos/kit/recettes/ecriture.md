# Écrire pour qu'on reste jusqu'au bout, et qu'on comprenne

**Ne recopie jamais une phrase d'exemple des recettes** : tous les clients de Clap lisent les mêmes, et des vidéos qui commencent pareil se repèrent tout de suite.

## Avant d'écrire

- **Le sujet a déjà cartonné** (`recettes/demande.md`) ; ce qui est à nous, c'est l'angle : le détail raté, le moment le plus tendu vu de près, « et si c'était toi ». **Jamais une copie** : ni le texte, ni les images, ni l'enchaînement des scènes d'une autre vidéo, ni la formulation d'un article.
- **On calque la vidéo qui a déjà marché** (`recettes/calque.md`, tous les styles sauf « De chaque pays ») : sa construction (accroche, premier retournement, révélation, moment où elle parle au spectateur, dernière phrase) est posée à côté de la nôtre dans `calque.json`, et reprise partout où la nôtre serait plus lente, plus prévisible ou plus sage.
- **Tout est dans `recettes/accroche.md`** pour les 5 premières secondes : la fin écrite en premier, la pépite, les 10 accroches jugées par un autre Claude.

## Le plan d'une vidéo courte

**Un seul fil** : une vidéo, c'est une question et sa réponse. Ce qui ne sert ni l'une ni l'autre saute, même si c'est intéressant (c'est peut-être une autre vidéo).

| moment | ce qui se passe |
|---|---|
| 0 à 5 s | le crochet, puis le verrou (`recettes/accroche.md`) |
| ensuite | les étapes, dans l'ordre, chacune amenée par un « mais » ou un « donc » |
| vers les deux tiers | **le plus gros rebondissement**, là où l'attention baisse le plus |
| la fin | la réponse promise, une dernière phrase qui a de la force, puis on coupe |

- **« Mais », « donc », jamais « et puis »** : entre deux phrases d'une histoire ou d'une explication, tu dois pouvoir glisser « mais », « donc » ou « alors ». Si seul « et puis » convient, c'est une liste de faits : retire la phrase, ou change l'ordre. (Les listes et les jeux ne sont pas concernés.)
- **Un détail qu'on voit, à chaque étape** : un objet, un geste, un chiffre exact, un mot dit ce jour-là. Un seul détail précis vaut mieux que trois adjectifs.
- **Aucune phrase de transition** : chaque phrase apporte une info, une image ou un rire. Sinon, elle saute.

## Clair d'abord

**Clair d'abord** (règle du propriétaire : « j'ai rien compris à l'histoire en l'écoutant et en regardant ») : **la clarté passe avant tout le reste** (l'accroche, le verrou, les relances, le rythme, le langage familier). Quand une autre règle pousse à couper, à taire ou à promettre sans dire, et que l'histoire devient floue, c'est la clarté qui gagne. Quelqu'un qui n'a **jamais** entendu parler de l'histoire la comprend en l'écoutant **une seule fois** :
- **qui** : la personne (ou la chose) est présentée par ce qu'elle est (« un policier », « une boulangère de Lyon »), et nommée si son nom compte ; jamais un « il », « son », « ce type » avant d'avoir dit de qui on parle ;
- **ce qui s'est passé**, **où et quand** (une fois, en clair : « en Californie, dans les années 1970 ») ;
- **pourquoi c'était un problème ou un mystère** ;
- **comment ça se dénoue, étape par étape** : chaque étape en une phrase simple, aucune étape sautée ;
- **la fin**, dite clairement.

**Qui fait quoi, sans doute possible** : chaque « il », « elle », « ils », « on lui » désigne sans hésiter la dernière personne nommée ; quand celui qui agit change (la police après le suspect), nomme-le. Un mot qu'un inconnu ne comprend pas (mot technique, mot anglais, sigle) s'explique en trois mots ou disparaît. Les mots sont ceux d'ici, jamais un calque de l'anglais (« arbre généalogique », pas « arbre de famille »).

**Ne saute jamais l'étape que le début promet** : si l'accroche promet « comment », la vidéo le montre en une phrase concrète qui fait dire « ah oui, c'est fou », jamais un « … plus tard » qui l'enjambe.

**Si l'histoire ne tient pas clairement dans la durée choisie, prends un angle plus simple (un seul moment, raconté en entier) ou une durée plus longue** : jamais une histoire compressée qu'on ne suit plus.

**L'épreuve de clarté** (récits et explications, avant la voix) : `python3 outils/juge_clarte.py --compte <compte> --video <id>`. Un autre Claude, qui ne connaît pas l'histoire et ne fait aucune recherche, doit retrouver chacun de ces points dans le texte seul et la raconter en 3 phrases. Une vidéo qui explique (`lepourquoi`, `objets`) est jugée sur le sujet, la question, la réponse, ses étapes et la conclusion, pas sur « où et quand ».
- **Écris clair dès le premier jet**, l'épreuve ne sert qu'à le confirmer. Le juge ne bloque que ce qui empêche vraiment de comprendre ; le reste est un conseil. Tout changement du texte demande une nouvelle épreuve.
- **Seul un texte compris part à la voix.** À la 3e épreuve ratée, ne réécris plus « en mieux » : **simplifie** (retire le passage non compris, ou dis-le en une phrase courte et concrète ; sinon, un angle plus simple ou une durée plus longue). À la 5e, la vidéo s'arrête avant la voix : `outils/etat.py erreur` avec la phrase que l'outil donne ; rien n'est payé.

## Raconter comme une vraie personne

**Raconter comme une vraie personne** (règle du propriétaire : « c'est une vraie dictée, donc c'est plat ; on veut que ce soit une vraie personne qui la raconte ») : une histoire se raconte comme à un ami, avec **un langage familier**, jamais comme une suite de phrases sujet-verbe-complément qui énumèrent des faits. Le conteur :
- **parle au spectateur** : il le tutoie, lui pose des questions (« Tu sais ce qu'ils font ? »), le met dans la scène ;
- **réagit à ce qu'il raconte** (« Dingue, non ? », « Franchement… ») ;
- **lie comme à l'oral** : « et là », « sauf que », « du coup », « en fait » ; « on » plutôt que « les enquêteurs », « le type » plutôt que « l'individu », le présent de narration ;
- **varie le souffle** : une phrase très courte qui claque (« Rien. »), une reprise (« Trois jours. Trois. »), une phrase qui s'emballe ; jamais neuf phrases de la même longueur.

Les faits restent exacts, les mots vrais (« condamné », « soupçonné ») ne changent pas, et le ton de la chaîne décide du registre : en « tout public », familier sans gros mot ; en « piquant » ou « décalé », plus libre. `outils/ecriture.py` refuse un récit où moins d'une phrase sur deux a quelque chose de parlé, ou sans aucune phrase courte.

**Écrire comme on parle**, dans tous les styles : relis le texte à voix haute dans ta tête ; une phrase que personne ne dirait se réécrit.
- **Jamais la même phrase ni la même tournure qui revient** : une formule répétée trois fois sonne comme un robot. Un écho (« Personne. ») sert une fois par vidéo.
- **Jamais de style télégraphique** (« Bâle : 1978. »), même dans un jeu ou une liste : l'explication d'une réponse est une vraie phrase, avec son verbe.
- Dans une histoire, **jamais un mot posé devant deux points** : « Les médecins : c'est le sang trop chaud » se dit « Les médecins disent que c'est le sang trop chaud ». Les formules qu'on dit vraiment (« Le pire : », « Moralité : ») restent permises.
- **Un chiffre se comprend sans calcul** : « la moitié », « trois fois la tour Eiffel », « à peu près un par jour ».

**Le moment fort a son silence** : avant ou après la révélation (le nom, la pièce décisive), une vraie pause (0,8 à 1,2 s, `pauses.json`) et l'image en grand ; une révélation dite d'une traite passe inaperçue.

## Les relances

**Les relances : obligatoires, notées et contrôlées** (règle du propriétaire, pour tous les styles avec voix : « la vidéo perd le spectateur vers 25 s »). Une relance ferme une petite question et en ouvre une plus grosse : une nouvelle question, un « sauf que… », un chiffre choc, un retournement, une révélation, un danger, ce que ça change pour le spectateur. **Dans une liste ou un jeu** (De chaque pays, top, chiffres, Et si c'était chez toi, quiz, émojis, intrus), **la relance, c'est l'élément suivant** : on n'ajoute rien entre deux éléments.
- **Combien** : jamais plus de **12 s sans relance** (une toutes les 8 à 12 s) ; au-delà de 30 s, au moins une vraie relance **au milieu** (entre 30 et 70 % de la vidéo) ; au-delà de 90 s, une toutes les **15 s** au plus et **un gros rebondissement chaque minute**.
- **Note chacune dans le story-board**, sur la phrase qui la dit : `texte[i].relance` = {`type` : `question`, `sauf_que`, `chiffre`, `retournement`, `revelation`, `rebondissement`, `danger`, `toi` ou `element` (l'élément suivant d'une liste ou d'un jeu) ; `neuf` : ce que le spectateur apprend ou se demande de neuf à cet instant}.
- **Une relance apporte du neuf** : jamais une phrase qui redit ce qui a déjà été dit, jamais deux relances au même « neuf ». `python3 outils/relances.py --compte <compte> --video <id>` montre chaque relance et son instant ; `outils/ecriture.py` refuse avant la voix un passage de plus de 12 s sans relance (18 caractères par seconde), `outils/verifier.py` **bloque** la vidéo montée.

## La fin

- **Ne l'annonce jamais** (« pour finir », « en conclusion », « voilà », « bref ») : le spectateur part dès qu'il la sent.
- **La vidéo s'arrête dès que la promesse est tenue** : aucune explication ni morale après la réponse. La dernière phrase répond à la question du début et y renvoie ; une boucle sur les premiers mots est un bonus, jamais une obligation.
- **La dernière phrase a de la force.** L'épreuve : retire-la. Si la vidéo ne perd rien, elle est faible, réécris-la. Ce qui marche : la réponse dite d'un coup, avec son détail le plus concret ; le même objet ou la même scène du début, vus avec ce qu'on vient d'apprendre ; un dernier retournement ; un sourire qui vient de l'histoire elle-même. Ce qui ne marche pas : une généralité (« comme quoi… »), un résumé, « tu ne regarderas plus jamais… pareil », une question passe-partout.
- **Aucun ordre au spectateur** : pas de « abonne-toi », pas de « like », pas de « regarde ça » (seules exceptions : la fin d'une partie de série, `recettes/series.md`, la règle d'un jeu, la mise en garde). Une question qui fait commenter est permise si elle est naturelle.

## L'image suit le texte

Quelque chose de nouveau à l'écran **toutes les 1,5 à 2 s**, et le mot fort de chaque phrase s'y voit au moment où il est dit. En écrivant le story-board, note pour chaque phrase **la chose précise qu'on voit** (jamais « une image d'illustration ») : une phrase dont tu ne vois pas l'image est souvent trop abstraite, réécris-la.

## La dernière lecture, avant la voix

Relis tout comme quelqu'un qui ne connaît rien au sujet et qui a le pouce sur l'écran :
1. La première phrase me fait-elle ressentir quelque chose, et est-ce que je comprends de quoi on parle ?
2. À quel moment est-ce que je décroche ? Coupe là, ou avance ce qui vient après.
3. Est-ce que je sais toujours qui fait quoi ?
4. Est-ce qu'une vraie personne dirait ça comme ça ?
5. La fin répond-elle à la question du début, et ai-je envie de la raconter à quelqu'un ?

Puis `python3 outils/ecriture.py --compte <compte> --video <id>`, et corrige tout ce qu'il signale de « bloquant » ou « a_corriger ».
