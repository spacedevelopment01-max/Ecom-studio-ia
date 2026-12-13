# Écrire pour qu'on reste jusqu'au bout

Une vidéo courte se joue en deux secondes : le spectateur fait défiler son fil, et il décide en moins de 2 s s'il reste.
Ensuite, il repart dès qu'il s'ennuie ou qu'il sent la fin arriver. Tout ce qui suit sert ces deux moments.
**Ne recopie jamais mot pour mot une phrase d'exemple de ce fichier** : tous les clients de Clap lisent les mêmes recettes,
et des vidéos qui commencent pareil se repèrent tout de suite (et les plateformes les montrent moins).

## 1. L'accroche : les 3 premières secondes

**Tout est dans `recettes/accroche.md`, à lire avant d'écrire la moindre accroche** : le crochet (0 à 2 s, voix, image 0 et
texte à l'écran qui disent la même chose forte), le verrou (2 à 5 s), la dette tenue à la fin, les leviers, la pépite, les
10 accroches jugées par un autre Claude (seules celles notées 8 ou plus sont montrées), les formules interdites, le ton des
premiers mots, et la fiche de chaque style et de chaque sujet. Les accroches de la partie 3 ci-dessous n'en sont qu'un
rappel : en cas de doute, `accroche.md` décide.

**Avant d'écrire, calque la vidéo qui a déjà marché** (`recettes/calque.md`, depuis 3.17, tous les styles) : décortique la
vidéo à succès de ce sujet (son accroche, son premier retournement, sa révélation, le moment où elle parle au spectateur,
ses silences, sa musique, sa dernière phrase), pose la tienne à côté dans `calque.json`, et reprends sa construction partout
où la tienne serait plus lente, plus prévisible ou plus sage. `outils/ecriture.py` refuse un texte sans calque.

## 2. Faire rester jusqu'au bout

- **Une boucle ouverte avant 3 s** : la question posée par l'accroche n'est fermée qu'à la fin. Jamais la réponse avant.
- **Les relances : obligatoires, notées et contrôlées** (depuis 3.17, règle du propriétaire, pour toutes les vidéos de tous
  les styles avec voix : « la vidéo perd le spectateur vers 25 s »). Une relance ferme une petite question et en ouvre une
  plus grosse : une nouvelle question, un « sauf que… », un chiffre choc, un retournement, une révélation, un danger, ce que
  ça change pour le spectateur. **Dans une liste ou un jeu** (De chaque pays, top, chiffres, Et si c'était chez toi, quiz,
  émojis, intrus) **la relance, c'est l'élément suivant** (la question suivante dans un jeu) : on n'ajoute rien entre deux éléments. Varie les
  formules (`tons.md`).
  - **Combien** : jamais plus de **12 s sans relance**, du début à la fin (une toutes les 8 à 12 s) ; au-delà de 30 s, au
    moins une vraie relance **au milieu** (entre 30 et 70 % de la vidéo) ; au-delà de 90 s, une toutes les **15 s** au plus
    et **un gros rebondissement chaque minute** (retournement, révélation, rebondissement).
  - **Noter chaque relance dans le story-board**, sur la phrase qui la dit : `texte[i].relance` = {`type` : `question`,
    `sauf_que`, `chiffre`, `retournement`, `revelation`, `rebondissement`, `danger`, `toi` ou `element` (l'élément ou la
    question suivante d'une liste ou d'un jeu) ; `neuf` : ce que le spectateur apprend ou se demande de neuf à cet
    instant}. Son instant est celui de la phrase (`texte[i].t`, posé après le montage).
  - **Une relance apporte du neuf** : jamais une phrase qui redit ce qui a déjà été dit, jamais deux relances au même
    « neuf ». `python3 outils/relances.py --compte <compte> --video <id>` montre chaque relance et son instant.
    `outils/ecriture.py` refuse avant la voix un passage de plus de 12 s sans relance (estimé à 18 caractères par
    seconde), et `outils/verifier.py` **bloque** la vidéo montée s'il en trouve un, ou une relance qui n'apporte rien.
- **Aucune phrase de transition** : chaque phrase apporte une info, une image ou un rire. Sinon, elle saute.
- **Écrire comme on parle** (règle du propriétaire : « il va vraiment falloir humaniser les textes ») : le texte se dit comme
  on raconterait à un ami, pas comme un discours. **Jamais la même phrase ni la même tournure qui revient** (une formule
  répétée trois fois sonne comme un robot, et `outils/ecriture.py` la refuse), jamais de style télégraphique (« Bâle :
  1978. »), et dans une histoire racontée ou une mini-série, **jamais un mot posé devant deux points** (règle du
  propriétaire : « Les médecins : c'est le sang trop chaud » se dit « Les médecins disent que c'est le sang trop chaud » ;
  « Strasbourg, été 1518 : » se dit « À Strasbourg, en plein été 1518, » ; les formules qu'on dit vraiment, « Moralité : »,
  « Le pire : », restent permises ; les listes et les jeux ne sont pas concernés), jamais un chiffre qu'il faut calculer pour le comprendre. Relis le texte à voix haute dans ta tête : une phrase
  que personne ne dirait se réécrit.
- **Ne saute jamais l'étape que le début promet** (depuis 3.17, leçon du juge à 6 sur 10 : « elle promet le comment et le
  saute ») : si l'accroche promet « comment », la vidéo le montre en une phrase concrète qui fait dire « ah oui, c'est
  fou », jamais un « … plus tard » qui l'enjambe. Un écho (« Personne. », « Oui, policier. ») sert une fois par vidéo, pas
  deux. Les mots sont ceux d'ici, jamais un calque de l'anglais (« arbre généalogique », pas « arbre de famille »), et
  chaque « son », « il », « ils » renvoie à quelqu'un déjà nommé.
- **Clair d'abord** (règle du propriétaire, depuis 3.17 : « j'ai rien compris à l'histoire en l'écoutant et en
  regardant ») : **la clarté passe avant tout le reste** (l'accroche, le verrou, les relances, le rythme, le langage
  familier). Quand une règle de ce fichier ou de `recettes/accroche.md` pousse à couper, à taire ou à promettre sans dire,
  et que l'histoire devient floue, c'est la clarté qui gagne. Quelqu'un qui n'a **jamais** entendu parler de l'histoire
  doit la comprendre en l'écoutant **une seule fois** :
  - **qui** : la personne (ou la chose) est présentée par ce qu'elle est (« un violeur et tueur en série »,
    « un policier »), et nommée si son nom compte ; jamais un « il », « son », « ce type » avant d'avoir dit de qui on parle ;
  - **ce qui s'est passé**, **où et quand** (une fois, en clair : « en Californie, dans les années 1970 et 1980 ») ;
  - **pourquoi c'était un problème ou un mystère** (« pendant 40 ans, personne n'a su qui c'était ») ;
  - **comment ça se dénoue, étape par étape** : chaque étape en une phrase simple, aucune étape sautée (on ne passe pas de
    « son ADN ne colle à personne » à « on l'arrête » sans dire comment) ;
  - **la fin**, dite clairement.
  Le langage familier et les relances habillent ces étapes, ils ne les remplacent jamais. Un mot qu'un inconnu ne
  comprend pas (mot technique, mot anglais, sigle) s'explique en trois mots ou disparaît. **Si l'histoire ne tient pas
  clairement dans la durée choisie, prends un angle plus simple (un seul moment de l'histoire, raconté en entier) ou une
  durée plus longue** : jamais une histoire compressée qu'on ne suit plus. **L'épreuve de clarté** : avant la voix, lance
  `outils/juge_clarte.py --compte <compte> --video <id>` ; un autre Claude, qui ne connaît pas l'histoire et ne fait
  aucune recherche, doit retrouver chacun de ces points dans le texte seul, phrase à l'appui, et la raconter en 3 phrases.
  `outils/ecriture.py` refuse un texte qui ne l'a pas passée (histoires racontées écrites depuis 3.17) ; tout changement
  du texte demande une nouvelle épreuve.
  **Écris clair dès le premier jet, l'épreuve ne sert qu'à le confirmer** (3.18 : « on peut pas donner au client un Clap
  qui met 8 ans à faire une vidéo parce que ça ne passe pas les juges »). Le juge ne bloque que ce qui empêche vraiment de
  comprendre (une étape sautée sans laquelle on décroche, un « il » dont on ne sait pas qui c'est) ; les détails qu'il
  signale sont des conseils. Une vidéo qui explique (`lepourquoi`, `objets`) est jugée sur le sujet, la question, la
  réponse, ses étapes et la conclusion, pas sur « où et quand ». **Seul un texte compris part à la voix** (3.25 : une
  vidéo qui partait quand même au bout de 3 épreuves était ensuite bloquée au contrôle, et ne se corrigeait plus qu'avec une
  nouvelle voix). À la 3e épreuve ratée, ne réécris plus « en mieux » : **simplifie** (retire le passage non compris, ou
  dis-le en une phrase courte et concrète ; sinon, un angle plus simple ou une durée plus longue). À la 5e, la vidéo s'arrête
  avant la voix : `outils/etat.py erreur` avec la phrase que l'outil donne ; rien n'est payé.
- **Raconter comme une vraie personne** (règle du propriétaire, depuis 3.17 : « c'est une vraie dictée, donc c'est plat ;
  on veut que ce soit une vraie personne qui la raconte ») : une histoire (dessin, histoire à l'écran, peur, dossier
  d'enquête, affaire criminelle, présentateur…) se raconte comme à un ami, avec **un langage familier**, jamais comme une
  suite de phrases sujet-verbe-complément qui énumèrent des faits. Le conteur :
  - **parle au spectateur** : il le tutoie, lui pose des questions (« Tu sais ce qu'ils font ? »), le met dans la scène
    (« Imagine : … ») ;
  - **réagit à ce qu'il raconte** : « Dingue, non ? », « Franchement… », « Et c'est là que ça devient fou. » ;
  - **lie comme à l'oral** : « et là », « sauf que », « du coup », « en fait », « bref », « bon » ; « on » plutôt que « les
    enquêteurs », « le type » ou « un mec » plutôt que « l'individu », le présent de narration ;
  - **varie le souffle** : une phrase très courte qui claque (« Rien. »), une reprise (« Trois jours. Trois. »), une
    phrase qui s'emballe ; jamais neuf phrases de la même longueur.
  Les faits restent exacts, les mots vrais (« condamné », « soupçonné ») ne changent pas, et le ton de la chaîne décide du
  registre : en « tout public », familier sans gros mot (« la police », pas « les flics ») ; en « piquant » ou « décalé »,
  plus libre. `outils/ecriture.py` refuse un récit où moins d'une phrase sur deux a quelque chose de parlé, ou sans aucune
  phrase courte. Ce n'est pas une vraie personne, mais ça doit s'en approcher le plus possible.
- **Qui fait quoi, sans doute possible** (depuis 3.17) : chaque « il », « elle », « ils » désigne sans hésiter la dernière
  personne nommée ; quand celui qui agit change (la police après le suspect), nomme-le (« La police envoie son ADN… »).
- **Le moment fort a son silence** : avant ou après la révélation (le nom, la pièce décisive), une vraie pause (0,8 à 1,2 s,
  `pauses.json`) et l'image en grand ; une révélation dite d'une traite passe inaperçue.
- **Le plus gros rebondissement aux deux tiers**, là où l'attention baisse le plus.
- **Ne jamais annoncer la fin** (« pour finir », « en conclusion », « voilà », « bref » en ouverture de la dernière phrase) :
  le spectateur part dès qu'il la sent.
- **La fin** : la réponse promise, une chute courte, puis on coupe. **La vidéo s'arrête dès que la promesse est tenue** (depuis 3.17) : aucune phrase d'explication ni de morale après la réponse ; c'est le modèle des vidéos courtes sans visage les plus vues (la question à 0 s, la réponse, la fin). La dernière phrase répond à la question du début et y renvoie (« c'est pour ça que… ») ;
  une vraie boucle sur les premiers mots est un bonus, jamais une obligation (`recettes/accroche.md`, « La dette »). Pas de « abonne-toi », pas de « like » (seule exception : la fin d'une partie de série, `recettes/series.md`). Une question qui fait commenter
  est permise si elle est naturelle (« Tu l'aurais su, toi ? »).
- **L'image suit** : quelque chose de nouveau toutes les 1,5 à 2 s (`recettes/dessin.md`) ; le mot fort de chaque phrase se voit à l'écran au moment où
  il est dit.

## 3. La logique d'écriture de chaque style

**🎨 Dessin animé (`dessin`)** — une histoire racontée par un conteur.
Accroche : la scène la plus folle de l'histoire, dessinée dès l'image 0. Déroulé : le personnage, son but, l'obstacle qui
grossit, deux ou trois relances, le rebondissement aux deux tiers. Fin : la chute vraie, qui répond à la question du début.
Piège : raconter dans l'ordre chronologique depuis le début (c'est un cours, on part).

**🎞 Images réelles (`reel`)** — un documentaire très rapide.
Accroche : la photo ou la vidéo la plus frappante en premier, la voix qui dit pourquoi elle est incroyable. Déroulé : une image
par phrase, chaque image prouve ce que dit la voix ; légendes (date, lieu, chiffre) sur les moments clés. Fin : l'image qui
répond à la question du début. Piège : une image décorative qui ne montre pas ce qui est dit.

**❓ Quiz (`quiz`)** — un jeu où le spectateur se mesure.
Accroche : l'ouverture « Tu fais N/N ? » tient en 1,5 s au plus, la voix dit le défi, **la question 1 est à l'écran avant 1,5 s**.
Déroulé : la question 1 facile (il se sent fort, il reste), puis de plus en plus surprenant, la dernière la plus dure
(« la dernière est la plus dure » se dit, mais jamais un pourcentage inventé) ; après chaque réponse, une explication d'une
phrase avec un détail étonnant. Fin : `<FinQuiz />` et une question pour les commentaires (« Combien tu en as eu ? »).
**Chaque question se comprend seule, à la première lecture, par quelqu'un qui ne connaît pas le sujet** : elle dit en
clair de quoi on parle et ce qu'on demande (le nom de la chose, puis la question), jamais une devinette sur la question
elle-même. Mauvais : « 1933 : un gorille géant rugit au cinéma. C'était quels animaux ? » (quel gorille ? quels animaux, de
quoi ?). Bon : « Le rugissement du gorille géant King Kong, en 1933, mélange les cris de deux animaux. Lesquels ? ». Relis
chaque question comme un inconnu avant de calculer le prix de la voix : après, la changer demande une nouvelle voix.
**L'explication après la réponse** est une vraie phrase (qui a fait quoi, et pourquoi c'est étonnant), comprise seule par
quelqu'un qui n'y connaît rien : jamais un bout de phrase, jamais un mot de métier sans le dire avec une image de tous les
jours. Mauvais : « Leurs rugissements, ralentis et passés à l'envers. ». Bon : « On a enregistré un lion et un tigre, puis on
a fait jouer le son plus lentement et à l'envers, comme une cassette qu'on rembobine : un cri que personne n'avait jamais
entendu. »
Pièges : une réponse devinable par élimination, une question ambiguë, une réponse dite pendant le compte à rebours.

**✅ Vrai ou faux (`vraifaux`)** — le spectateur parie.
Accroche : l'ouverture « Tu fais N/N ? », puis la première affirmation avant 1,5 s : celle qui semble la plus fausse alors
qu'elle est vraie. Déroulé : alterne vrai et faux sans motif prévisible ; chaque affirmation tient en une phrase claire ; après
le tampon, le « pourquoi » en une phrase. Fin : la plus folle de toutes, puis `<FinQuiz />`. Pièges : une affirmation à moitié vraie ;
une affirmation qu'on ne comprend pas à la première lecture (elle dit en clair de quoi elle parle, comme une question de quiz).

**📖 Histoire à l'écran (`histoire_ecran`)** — on lit une histoire comme un roman, phrase par phrase.
Accroche : la première ligne d'un roman qu'on ne peut pas lâcher, déjà au milieu de l'action, avec un détail qui cloche. Déroulé : phrases courtes, une par écran, au présent
ou au passé simple ; un indice planté au début ; la tension monte phrase après phrase. Fin : le retournement, en une ligne,
qui oblige à relire le début. Piège : une phrase trop longue pour être lue d'un coup d'œil.

**💬 Conversation SMS (`sms`)** — on espionne une conversation.
Accroche : **le premier message est déjà choquant ou intrigant** et il est à l'écran dès l'image 0 ; le nom du contact dit
la relation (Maman, Mon patron, Le voisin). Déroulé : messages courts, l'enjeu monte à chaque réponse, les « … en train
d'écrire » créent l'attente avant les gros messages ; un malentendu ou un secret qui grossit. Fin : le dernier message
retourne tout. Piège : une conversation qui explique au lieu de faire vivre.

**🏆 Top 5 (`top`)** — un classement où l'on attend le numéro 1.
Accroche : le thème du classement et un indice sur le numéro 1, en une phrase (sans le dire). Déroulé : du 5 au 1, 6 à 10 s
par place, chaque place = son nom + un fait étonnant ; le 3 doit déjà surprendre. Fin : le numéro 1 vraiment au-dessus des
autres, puis on coupe. Piège : un classement sans surprise, ou un numéro 1 plus faible que le 2.

**📏 L'échelle et les chiffres (`chiffres`)** — rendre visible un nombre impossible.
Accroche : le chiffre fou, dit en une phrase et montré en grand. Déroulé : on compare à des choses connues (un stade, la
tour Eiffel, ta chambre), chaque comparaison plus forte que la précédente ; les calculs sont refaits deux fois. Fin : la
comparaison la plus folle, qui donne le vertige. Piège : une avalanche de chiffres sans image pour les sentir.

**🗺 Carte animée (`carte`)** — une histoire qui voyage.
Accroche : la carte zoome déjà sur le lieu, la voix dit ce qui s'y est passé de fou. Déroulé : le trajet se dessine pendant
que l'histoire avance, chaque étape a une date et un fait ; distances et durées concrètes (« à pied, trois mois »). Fin : le
point d'arrivée et ce qu'il a changé. Piège : une carte qui bouge sans histoire.

**⏳ Avant / Après (`avantapres`)** — le temps qui passe en une image.
Accroche : la différence la plus choquante entre les deux époques, dès l'image 0. Déroulé : ce qui a changé, pourquoi, et un
détail qui n'a pas bougé (c'est souvent lui qui étonne le plus). Fin : ce que deviendra peut-être l'« après ». Piège : deux
images qui ne montrent pas vraiment le même endroit ou la même chose.

**🗣 L'origine des expressions (`expression`)** — une phrase qu'on dit tous, et son histoire.
Accroche : l'expression prise au pied de la lettre, l'image absurde qu'elle donne, et l'annonce que son origine est encore
plus étonnante. Déroulé : l'origine vraie (« la version la plus probable » si les historiens hésitent), en images réelles.
Fin : on réutilise l'expression dans une phrase drôle. Piège : présenter une légende comme certaine.

**👀 POV (`pov`)** — le spectateur vit la scène.
Accroche : « POV : tu es [qui] en [quand/où] » et **le problème tombe dans la même seconde**. Déroulé : au présent, à la
deuxième personne, des détails des sens (l'odeur, le bruit, le froid), les ennuis qui s'enchaînent, tous historiquement vrais.
Fin : le retournement ou le fait vrai le plus dur à croire. Piège : une visite guidée au lieu d'une galère vécue.

Les onze styles suivants ont chacun leur recette complète dans `recettes/styles/<id>.md` : lis-la avant d'écrire.

**✏️ Bonhommes et mèmes (`bonhommes`)** — un personnage explique en vivant ce qu'il dit.
Accroche : la réponse surprenante en une image, le bonhomme réagit dès l'image 0. Déroulé : un mécanisme, une idée par
phrase, un trait qui se dessine pendant que la voix la dit, un mème dessiné aux deux tiers. Fin : le détail le plus étonnant
et une phrase qui reprend le mot de l'accroche. Piège : la liste de faits sans mécanisme. Détails : `styles/bonhommes.md`.

**💡 L'astuce du quotidien (`astuce`)** — une astuce vraie, vérifiée, qu'on peut refaire tout de suite.
Accroche : le problème que tout le monde connaît et la promesse chiffrée et vraie. Déroulé : 2 à 4 étapes qui commencent par
un verbe, puis le pourquoi, puis le piège à éviter. Fin : le résultat en grand. Pièges : une promesse exagérée, une astuce
dangereuse, une main à l'écran. Détails : `styles/astuce.md`.

**🌍 Et si… ? (`etsi`)** — une fiction assumée, des conséquences 100 % vraies.
Accroche : la question (« Et si… ? »), avec l'impossible déjà à l'écran. Déroulé : le temps qui passe, une conséquence
vérifiée par étape, de la plus proche à la plus vertigineuse ; « pourrait » quand les scientifiques discutent. Fin : retour
à l'image du début. Détails : `styles/etsi.md`.

**🌒 Histoires qui font peur (`peur`)** — une légende ou un fait étrange, raconté la nuit.
Accroche : le plus inquiétant d'abord, jamais la date d'abord. Déroulé : phrases courtes, dates à l'écran, ce qui manque
plutôt que ce qui fait peur ; « d'après la légende » pour tout ce qui n'est pas prouvé (et la mention à l'écran). Fin : une
phrase qui fait froid dans le dos et renvoie au titre. Jamais de personne, de violence ni de moquerie envers des victimes
réelles. Détails : `styles/peur.md`.

**🤔 Devine avec des émojis (`emojis`)** — un jeu où le spectateur se mesure.
Accroche : l'ouverture « Tu fais N/N ? » en 1,5 s au plus, la devinette 1 à l'écran avant 1,5 s (le défi écrit en haut). Déroulé : la voix ne dit que
la catégorie (« Un métier. »), se tait pendant le compte à rebours, puis donne la réponse ; de la plus facile à la plus dure,
jamais deux catégories pareilles à la suite. Fin : « Combien tu en as eu ? ». Pièges : une devinette qui accepte deux
réponses, un titre, une marque ou un mot de la réponse écrits avant la réponse. Détails : `styles/emojis.md`.

**🔴 Tu préfères… ? (`preferes`)** — le spectateur prend position.
Accroche : le premier dilemme (« … ou … ? ») dès la première phrase, ses deux choix à l'écran dès 0,5 s. Déroulé : deux choix
aussi tentants l'un que l'autre, compris en une seconde, un silence pour choisir, le plus dur à la fin. Fin : « écris tes
couleurs en commentaire ». Pièges : un choix évident, un pourcentage de votes inventé. Détails : `styles/preferes.md`.

**⚔️ A contre B (`duel`)** — le spectateur choisit son camp.
Accroche : les deux adversaires et « VS » dès l'image 0, la question du duel dans la première phrase. Déroulé : 3 ou 4
critères vérifiés dans deux sources, le duel se resserre au milieu, « Alors, qui gagne ? » et un silence. Fin : le vainqueur
s'il est net, sinon « à toi de juger ». Pièges : un chiffre d'une seule source, un vainqueur que les critères ne montrent pas.
Détails : `styles/duel.md`.

**🔵 La balle va-t-elle s'échapper ? (`echappe`)** — un pari sans paroles.
Accroche : une vraie question de 4 à 8 mots à l'écran dès l'image 0, avec l'enjeu concret (le nombre d'anneaux, la règle).
Déroulé : rien à écrire, la physique fait le suspense ; une règle par vidéo, écrite en clair sous l'arène. Fin : l'issue
calculée, jamais choisie. Les 3 accroches sont 3 propositions (règle + accroche + graine). Détails : `styles/echappe.md`.

**🏁 La course éliminatoire (`course`)** — chacun choisit son camp.
Accroche : une question qui fait choisir un pays dès la première seconde. Déroulé : rien à écrire ; la liste des pays fait
la variété. Fin : le vainqueur calculé, dit honnêtement. Pièges : le vainqueur dans le titre ou la couverture, des pays en
conflit ensemble, un calcul relancé pour changer le vainqueur (interdit). Les 3 accroches = 3 listes d’équipes avec leur
accroche. Détails : `styles/course.md`.

**🌀 L'histoire sur fond hypnotique (`fondhypnotique`)** — une histoire qu'on écoute pendant que les yeux se reposent.
S'écrit comme `reel` (mêmes faits vérifiés, même accroche, mêmes relances) ; une image du haut par phrase, et le titre (3 à
7 mots) reste en haut toute la vidéo. Pièges : une histoire grave (le fond « jeu » serait déplacé) ; plus de 60 s.
Détails : `styles/fondhypnotique.md`.

**👁 Illusions d'optique (`illusion`)** — un défi pour les yeux, sans voix.
Accroche : la question du sens (« … mais dans quel sens ? ») dès l'image 0. Déroulé : 5 à 7 phrases courtes qui guident le
regard pour faire changer le sens ; **la première dit le vrai sens calculé** (lis « sens » dans `reglages.json` avant
d'écrire). Fin : une question qui fait commenter. Pièges : un sens faux, une astuce qui ne colle pas au sujet, une suite
de phrases déjà utilisée sur la chaîne. Détails : `styles/illusion.md`.

## 4. Des sujets qui ont déjà cartonné, racontés à notre façon

**Lis `recettes/demande.md`** : elle passe avant toutes les règles de sujet. Le sujet vient de la carte de la demande de la
chaîne (ce que le public du monde entier regarde déjà en masse), et chaque proposition porte sa preuve ; le travail de Clap,
c'est l'angle (le détail raté, le moment le plus tendu vu de près, « et si c'était toi », un point de vue, une série).
- **Jamais une copie** : ni le texte, ni les images, ni l'enchaînement des scènes d'une autre vidéo, ni la formulation d'un article.
  Seule sa construction se reprend (à quel moment tombent l'accroche, le retournement, la révélation, le « toi » : `recettes/calque.md`).
  L'accroche, l'angle et la chute viennent de ce compte (son ton, sa mascotte, son territoire quand il va avec le sujet).
- **Deux clients, deux vidéos différentes** : chaque chaîne prend les sujets prouvés dans son propre ordre et cherche un
  angle que personne n'a pris (`recettes/demande.md`, point 4).
- Une tendance n'est jamais racontée avec le titre de l'actualité : on garde le fait, on trouve l'angle à nous.
