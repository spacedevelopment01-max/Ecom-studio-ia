# Écrire pour qu'on reste jusqu'au bout

Une vidéo courte se joue en deux secondes : le spectateur fait défiler son fil, et il décide en moins de 2 s s'il reste.
Ensuite, il repart dès qu'il s'ennuie ou qu'il sent la fin arriver. Tout ce qui suit sert ces deux moments.
**Ne recopie jamais mot pour mot une phrase d'exemple de ce fichier** : tous les clients de Clap lisent les mêmes recettes,
et des vidéos qui commencent pareil se repèrent tout de suite (et les plateformes les montrent moins).

## 1. L'accroche : les 2 premières secondes

À la seconde 0, trois choses arrivent **ensemble** :
- **la voix démarre tout de suite** (avant 0,3 s), sans bruit ni silence avant ;
- **l'image est déjà l'histoire** : le personnage, l'objet ou la scène dont parle la première phrase, jamais un fond vide ni un logo ;
- **un texte à l'écran de 3 à 7 mots** qui dit l'enjeu (il double l'accroche pour ceux qui regardent sans le son).

La première phrase :
- 6 à 12 mots, compris sans aucun contexte par quelqu'un qui ne connaît ni la chaîne ni le sujet ;
- elle contient **le plus étonnant de la vidéo** et **un élément concret** (un nom, un chiffre, un lieu, une date, un objet) ;
- elle ouvre une question que seule la suite de la vidéo ferme.

Les mécanismes qui marchent (change de mécanisme d'une vidéo à l'autre) :
1. **Le renversement** : une chose que tout le monde croit vraie, contredite d'entrée.
2. **La fin d'abord** : on montre la conséquence folle, puis on remonte au « comment ».
3. **Le chiffre qui ne colle pas** : un nombre absurde, concret, vérifié.
4. **L'enjeu immédiat** : quelqu'un va perdre quelque chose d'énorme dans les secondes qui viennent.
5. **Le « toi »** : une question ou une situation qui concerne le spectateur lui-même, tout de suite.
6. **L'image impossible** : ce qu'on voit semble ne pas pouvoir exister, la voix confirme que c'est vrai.
7. **Le défi** : « tu fais combien ? », « tu tiens jusqu'où ? » (quiz, vrai ou faux).

Interdit dans les 2 premières secondes : « bonjour », « salut », « bienvenue », « aujourd'hui on va », « dans cette vidéo »,
« saviez-vous que » / « le saviez-vous » (formule usée), « attends la fin », le nom de la chaîne, une date ou un contexte
avant l'étonnant, une accroche qui irait sur n'importe quelle vidéo, et **toute promesse que la vidéo ne tient pas**.

Méthode : écris **5 accroches** avec des mécanismes différents dans `<dossier>/accroches.txt`, relis-les comme un inconnu
qui fait défiler, garde la meilleure. Elle devient la première phrase de `texte.txt`.

## 2. Faire rester jusqu'au bout

- **Une boucle ouverte avant 3 s** : la question posée par l'accroche n'est fermée qu'à la fin. Jamais la réponse avant.
- **Une relance toutes les 8 à 12 s** : on ferme une petite question et on en ouvre une plus grosse (« sauf que… »,
  « problème : », un chiffre qui tombe, un nouveau personnage). Varie les formules (`tons.md`).
- **Aucune phrase de transition** : chaque phrase apporte une info, une image ou un rire. Sinon, elle saute.
- **Le plus gros rebondissement aux deux tiers**, là où l'attention baisse le plus.
- **Ne jamais annoncer la fin** (« pour finir », « en conclusion », « voilà », « bref » en ouverture de la dernière phrase) :
  le spectateur part dès qu'il la sent.
- **La fin** : la réponse promise, une chute courte, puis on coupe. La dernière phrase renvoie à la première pour que la vidéo
  boucle (les plateformes comptent les revisionnages). Pas de « abonne-toi », pas de « like » (seule exception : la fin d'une partie de série, `recettes/series.md`). Une question qui fait commenter
  est permise si elle est naturelle (« Tu l'aurais su, toi ? »).
- **L'image suit** : quelque chose de nouveau toutes les 2 à 4 s ; le mot fort de chaque phrase se voit à l'écran au moment où
  il est dit.

## 3. La logique d'écriture de chaque style

**🎨 Dessin animé (`dessin`)** — une histoire racontée par un conteur.
Accroche : la scène la plus folle de l'histoire, dessinée dès l'image 0. Déroulé : le personnage, son but, l'obstacle qui
grossit, deux ou trois relances, le rebondissement aux deux tiers. Fin : la chute vraie et une phrase qui boucle sur le début.
Piège : raconter dans l'ordre chronologique depuis le début (c'est un cours, on part).

**🎞 Images réelles (`reel`)** — un documentaire très rapide.
Accroche : la photo ou la vidéo la plus frappante en premier, la voix qui dit pourquoi elle est incroyable. Déroulé : une image
par phrase, chaque image prouve ce que dit la voix ; légendes (date, lieu, chiffre) sur les moments clés. Fin : l'image qui
répond à la question du début. Piège : une image décorative qui ne montre pas ce qui est dit.

**❓ Quiz (`quiz`)** — un jeu où le spectateur se mesure.
Accroche : l'ouverture « Tu fais N/N ? » tient en 1,5 s au plus, la voix dit le défi, **la question 1 est à l'écran avant 2,5 s**.
Déroulé : la question 1 facile (il se sent fort, il reste), puis de plus en plus surprenant, la dernière la plus dure
(« la dernière est la plus dure » se dit, mais jamais un pourcentage inventé) ; après chaque réponse, une explication d'une
phrase avec un détail étonnant. Fin : `<FinQuiz />` et une question pour les commentaires (« Combien tu en as eu ? »).
Pièges : une réponse devinable par élimination, une question ambiguë, une réponse dite pendant le compte à rebours.

**✅ Vrai ou faux (`vraifaux`)** — le spectateur parie.
Accroche : l'ouverture « Tu fais N/N ? », puis la première affirmation avant 2,5 s : celle qui semble la plus fausse alors
qu'elle est vraie. Déroulé : alterne vrai et faux sans motif prévisible ; chaque affirmation tient en une phrase claire ; après
le tampon, le « pourquoi » en une phrase. Fin : la plus folle de toutes, puis `<FinQuiz />`. Piège : une affirmation à moitié vraie.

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

## 4. Des histoires à cette chaîne seule

Beaucoup de clients de Clap ont les mêmes réglages : si chacun prend « la première histoire qui vient », ils publient tous
la même vidéo, et les plateformes la montrent moins. Donc :
- **Le territoire du compte** (`donnees/comptes/<compte>/territoire.json`, tiré au hasard une fois pour toutes) : des régions
  du monde, des époques et des domaines. Les idées, le plan et les tendances viennent d'abord de ce territoire : chaque idée en
  porte au moins un trait, et la plupart en portent deux. Pour un sujet sans lieu ni époque (le corps, la science), le
  territoire donne l'angle d'entrée (une anecdote de cette région ou de cette époque pour ouvrir).
- **Jamais les histoires les plus vues** : si un sujet sort dans les premiers résultats des recherches du type « histoires
  insolites », « faits incroyables », « top anecdotes », il a déjà fait le tour des réseaux. Prends un sujet moins connu, ou
  un détail de ce sujet que personne ne raconte. Cherche dans les archives de journaux anciens, les procès, les brevets, les
  faits divers locaux, les musées régionaux.
- **Même sujet, autre angle** : quand un sujet est imposé (tendance, demande du client), l'angle, l'accroche et la chute
  viennent de ce compte (son ton, son territoire, sa mascotte), jamais de la formulation d'un article ou d'une autre vidéo.
- Une tendance n'est jamais racontée avec le titre de l'actualité : on garde le fait, on trouve l'angle à nous.
