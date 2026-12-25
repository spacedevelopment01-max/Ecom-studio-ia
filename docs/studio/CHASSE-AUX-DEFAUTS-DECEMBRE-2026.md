# La chasse aux défauts, décembre 2026

Le 24 décembre 2026, dans la visite du Studio, le propriétaire règle l'affichage : « En fait aucun réglage dans les paramètres n'est faisable dans le
studio d'affichage », puis : « Tu dois impérativement corriger tout ce genre de défauts, tu dois donc les trouver et les corrigés tous ».

« Ce genre de défauts » : un réglage qui se défait, un bouton sans effet, un choix perdu quand on rouvre la page, un texte effacé avant d'être enregistré, un
« enregistré » pour rien, un refus qui ne dit pas quoi reprendre, une chose changée dans un onglet et restée l'ancienne dans un autre.

## D'où venait ce qu'il a vu

- **La visite** répondait « rien ne s'enregistre ici » : ses réglages s'y défaisaient. Le vrai Studio y tourne maintenant, dans la page elle-même (sa base, ses
  routes, ses tâches), et garde ce qu'on y change. Seules les créations payantes y sont arrêtées, et le disent.
- **Le vrai Studio** avait le même genre de défaut, plus discret : une page se relit toute seule, et une lecture partie avant un geste du client, arrivée après lui,
  remettait l'ancien choix à l'écran. Chaque enregistrement se compte maintenant au centre ; une lecture qui en a croisé un est jetée et refaite.
- **« SINA à côté » et « Grand écran »** : refermée à la croix, SINA ne se rouvrait plus avec « SINA à côté », dont le bouton restait enfoncé. Sur un petit ordinateur ou une tablette
  couchée, ce bouton ne montrait qu'un liseré ; au téléphone, ces deux mots ne disaient pas ce qu'on y voyait. Le choix se voit maintenant tout de suite, à toutes les tailles : dès
  1 024 pixels de large, elle se tient vraiment à côté, et le menu se fait en icônes le temps qu'elle est là. Au téléphone et sur une tablette debout, les deux choix s'appellent
  « Quatre boutons » et « La barre de SINA », et ce qui n'y servirait à rien n'est plus proposé.
- **Dans « Personnaliser l'interface »** : le clair demandé hors d'un projet revenait sombre dedans ; « Ce projet seulement » gagnait tout le Studio ; « Réglages par défaut »
  ne changeait rien à l'écran ; de deux réglages faits de suite, l'un effaçait l'autre ; la densité ne faisait rien, et la taille du texte presque rien. La taille du texte et le bleu
  d'accent valent maintenant dans tout le Studio, fenêtres comprises : le bleu choisi ne colorait que le menu.
- **Une vingtaine de boutons** (« Supprimer », « Retirer », « Fermer ») attendaient une question du navigateur. Dans la visite et dans l'application de certains téléphones, elle
  répond « non » toute seule, sans rien afficher : le bouton ne faisait rien. La question est maintenant une fenêtre du Studio.

## Comment les défauts ont été cherchés

Huit équipes, une par partie du Studio, sur dix clients inventés de métiers différents (café, cuir, vélo, cuisine, boutique, salon, restaurant, agence immobilière,
électricien, architecte), dans un vrai Studio construit comme en ligne, avec un vrai navigateur, sur ordinateur et sur téléphone, connexion rapide puis lente.
`scripts/essai-client/tient.mjs` ouvre un onglet, change chaque réglage, recharge la page et vérifie que chaque choix est toujours là ; il relève aussi les boutons
sans effet et les refus qui n'expliquent rien. L'IA y est remplacée par une doublure : aucune dépense, aucun e-mail réel, aucun paiement réel.

Environ 350 défauts ont été trouvés et corrigés : une quarantaine dans le cadre et SINA, 19 dans la constellation, 36 dans la marque, le produit et les fichiers, environ 45 dans le site et
les métiers, 25 groupes dans les publications, environ 70 dans les images, les vidéos, l'atelier et les publicités, 54 dans la gestion et les rendez-vous, une cinquantaine dans le compte et
l'administration, et une dizaine de fiches ou de demandes commencées qu'une page rechargée effaçait.

Les défauts corrigés sont gardés par des essais, un même essai en gardant parfois plusieurs. `tests/ecran-sans-navigateur.ts` fait vivre un vrai écran du Studio dans un essai : il clique, il écrit, il
attend la relecture, il regarde ce qui reste.

### Puis un second tour, à l'œil

Les contrôles automatiques ne voient ni deux textes l'un sur l'autre, ni un bouton qui paraît éteint. Le soir du 24 décembre, chaque onglet a donc été regardé en image, avec SINA à côté, en grand
écran et au téléphone, sur dix clients ; puis la version sombre, la version anglaise, les fenêtres qui s'ouvrent, les pages publiques et toute l'administration. Une cinquantaine de défauts de plus,
tous corrigés :

- **La constellation** : en « Grand écran », le nom d'une étoile passait sous le titre « Ton projet » ou sous un bouton. Les noms et la lune les évitent, à toutes les tailles.
- **« Tes constellations »**, la page d'arrivée d'un client qui a plusieurs projets : la phrase du mois s'écrivait sur le nom d'un projet et, au téléphone, des noms se recouvraient, étaient coupés
  par le bord ou passaient sous les boutons. Chaque nom cherche maintenant une place libre près de son étoile. Un appui à côté d'un nom n'ouvre plus le projet d'à côté.
- **La visite** : en « Grand écran », l'onglet « Fichiers » montrait encore le Blog (le vrai Studio n'avait pas ce défaut). Écrire à SINA y répond maintenant qu'elle ne parle que dans le vrai Studio.
- **Des boutons et des cases** : « Prendre plutôt celui-ci » paraissait éteint ; la flèche des listes collait à leur bord ; une longue réponse, une adresse ou la phrase de la marque se lisaient coupées dans
  leur case, qui s'agrandit maintenant avec le texte ; « Référence de tâche », que personne ne pouvait remplir, est devenue la liste de ses dernières créations.
- **Des fenêtres** : au téléphone, « Régler prestations et horaires » débordait de l'écran, et « 30 » n'y disait pas « minutes » ; un interrupteur s'écrasait à côté d'un long texte ; un bout de carte
  dépassait sous « Enregistrer ». La barre « Enregistrer » d'Activité et d'Entreprise ne suit plus la page que s'il y a quelque chose à enregistrer : elle cachait ce qu'on lisait.
- **Des vides et des décalages** : la phrase qui ouvre chaque onglet s'aligne sur ce qu'il montre ; plus de grande carte vide dans Produit ; SINA ouverte à côté n'écrase plus le nom d'un client dans
  Rendez-vous ; au téléphone, les gestes ne s'empilent plus un par ligne.
- **Des mots** : « à nantes », un titre coupé au milieu, « #frequente », « Dans 1 jours », un contrat d'entretien proposé à un restaurant.

`tests/noms-du-ciel-libres.test.ts` et `tests/vus-a-l-oeil.test.ts` les gardent.

### Puis un troisième tour, au doigt

Jusque-là, le téléphone d'essai faisait 390 points de large. Beaucoup de téléphones en font 360, et un iPhone a ses propres habitudes. Chaque onglet a été repris à 360 points, chaque bouton
ouvert, puis chaque bouton de la fenêtre ouverte (plus d'un millier d'écrans), avec le texte en « Grande » et en anglais. Une vingtaine de défauts de plus, dont plusieurs touchaient des dizaines
d'écrans, tous corrigés :

- **Sur iPhone, la page s'agrandissait toute seule** : toucher une case écrite en moins de 16 points agrandit tout l'écran, et il le reste. Toutes les cases du Studio en faisaient 12 à 15 ;
  seules celles de SINA étaient bonnes. Au doigt, elles s'écrivent maintenant toutes en 16 points. (Règle connue de l'iPhone ; pas vue sur un vrai appareil.)
- **Écrire une phrase sans la voir** : une soixantaine de cases d'une seule ligne en cachaient le début ou la fin. Elles s'agrandissent avec ce qu'on écrit, jusque dans l'Atelier. Quand on choisit
  « Taille du texte : Grande » pendant qu'une fiche est ouverte, elles suivent aussi.
- **Des fenêtres plus larges que l'écran** : celle d'une photo (« Supprimer » s'y lisait coupé dès qu'un produit portait un nom un peu long), « Campagne », la liste des plateformes du site, la croix
  des horaires, « Paiements » dans l'administration, les curseurs de « Répartition des formats » quand SINA est à côté. Un bouton au long texte passe maintenant à la ligne au lieu d'élargir sa fenêtre.
- **Des mots coupés** : « Publicati… » en haut de l'écran, « D… » à la place de « Durée », « La mise e… » chez SINA, et vingt-cinq textes d'aide écrits en gris.
- **Des cases sans nom** : dans l'éditeur d'une campagne, rien ne disait plus laquelle était le titre ou l'accroche une fois remplies.
- **Dans la constellation**, le chiffre des demandes mordait sur l'état d'une étape.

`tests/cases-au-telephone.test.ts` les garde : il refuse une case d'une ligne où l'on écrit une phrase, une aide trop longue et une petite fenêtre qui sort de l'écran.

### Et un quatrième, réglages combinés

« Taille du texte : Grande » sur un téléphone de 360 points, « La barre de SINA », la tablette, SINA à côté sur un petit ordinateur : chaque réglage tenait seul, pas toujours avec les autres. Plus
de deux mille écrans regardés en plus, et tous les textes qui finissent par « … » passés un par un :

- **La fenêtre de SINA débordait à droite** avec le texte en « Grande » et « La barre de SINA » : elle s'élargissait avec la plus longue de ses phrases, et la zone d'écriture passait sous le bord. Elle
  garde maintenant sa largeur dans tous les affichages, de 320 à 1440 points.
- **Des noms coupés** : « Publicatio… » dans la barre du bas, « Publicat… » dans la feuille des espaces dès qu'un chiffre s'y ajoutait, le nom d'une photo, d'un client et son adresse e-mail, d'un fichier,
  d'une section, d'une page, d'un article, d'une écriture comptable, et les phrases que SINA propose. Une quarantaine d'endroits : ils passent à la ligne. Le long nom d'un fichier ne pousse plus la croix
  de sa fenêtre hors de l'écran.
- **Un bouton hors de sa carte** : « Demander à SINA », à côté d'une idée d'article.
- **Téléphone couché** : SINA ne laissait voir qu'une ligne de la conversation ; elle prend maintenant toute la hauteur, avec sa case sur une seule rangée. Le menu « … » et les notifications passaient sous
  la barre du bas : « Déconnexion » y était introuvable.
- **La recherche rapide** avait perdu sa loupe, et son contour bleu était coupé en haut.
- **La ponctuation seule au début ou à la fin d'une ligne** (« touchez « » d'un côté, « Publier » de l'autre) dans les guides, les demandes prêtes, le tableau de bord et une centaine d'autres textes. « 1 % utilisés ».
- **La visite** ne rangeait ce qu'on y change qu'après sept dixièmes de seconde : recharger la page aussitôt, pour vérifier, le perdait. Et rouverte, elle repassait deux secondes en clair avant le sombre. « Enregistré »
  y veut maintenant dire rangé pour de bon, un geste interrompu est refait, et les réglages sont là dès la première image, même quand la visite a été refaite entre-temps
  (`scripts/visite/aussitot.mjs`).

## Ce qui vaut maintenant dans tout le Studio

- Un choix se voit tout de suite, tient pendant qu'il s'enregistre, et ne revient en arrière que si l'enregistrement a échoué, avec la raison.
- Deux gestes faits de suite comptent tous les deux ; un double appui ne crée pas deux fois la même chose.
- Un texte pas encore enregistré attend le client quand il revient, même si la page s'est rechargée (un téléphone le fait tout seul) : une fiche de produit, de bien, de plat ou de
  réalisation, un rendez-vous, une campagne, une demande d'article, de visuel ou de changement. Toucher à côté d'une fenêtre ne l'efface plus. Déconnecté, rien ne reste sur l'appareil.
- Un bouton éteint dit pourquoi quand on appuie dessus. Un refus nomme le champ à reprendre, avec un exemple quand il s'écrit d'une façon précise.
- Une case de nombre se vide et se retape ; la virgule est acceptée partout.
- Un écran qui ne se charge pas le dit et propose de réessayer, au lieu d'attendre sans fin.
- Revenir en arrière, ou rouvrir la page, montre l'état d'aujourd'hui.

## Partie par partie

**Le cadre et SINA.** Clair ou sombre, couleur, largeur, densité, taille du texte, SINA à côté ou en grand écran, portée du réglage, « Par défaut » et « Annuler ». Le
brouillon, les pièces jointes et l'arrêt de SINA. La cloche, la recherche rapide, les raccourcis. Une tâche en pause se reprend toujours. Ce qu'on dit à SINA au téléphone se lit
sur l'ordinateur resté ouvert. Un mot qu'elle a retenu s'oublie quand le client change d'avis.

**La constellation et le ciel.** La musique suit d'une page à l'autre et s'arrête du même bouton. Agrandir ou suspendre les animations ne remet plus la vue au départ. « Fêter ma
première vente » est gardé avec le projet. « Corriger » part du texte d'aujourd'hui.

**La marque, le produit, les fichiers, les imprimés.** Une couleur, une police ou un nom changés se retrouvent dans l'onglet, l'archive et la charte. La bonne fiche s'ouvre, la corbeille et
« Placer » font ce qu'ils disent. Une ligne ajoutée à un imprimé reste. « Sans angle » est retenu.

**Le site, le catalogue et les métiers.** Une page en brouillon ne part plus en ligne. Un produit en brouillon quitte aussi le site fait par SINA. « Adresse affichée » d'un bien a son effet. Une carte
dont tout est épuisé ne remontre plus les plats d'exemple. L'ordre du catalogue est suivi partout. Le site d'une marque ne part jamais dans la boutique d'une autre.

**Les publications, le calendrier, le blog.** Une publication enregistrée ne revient plus en arrière ; déplacée ou supprimée, elle l'est aussi dans le calendrier de SINA et le rappel du
matin. Le rythme automatique suit ses réglages. « Publiées » montre toutes celles qui le sont.

**Les images, les vidéos, l'atelier, les publicités.** Le format, le modèle et la façon de faire se retrouvent. L'éditeur de publicité applique la taille, la graisse et la couleur choisies, et garde les
retouches quand on change de format. Une vidéo courte n'est plus refusée par son propre contrôle. « Proposer les annonces » réfléchit à chaque demande. Le prix écrit sur un bouton est
celui de la carte d'accord. Les versions d'une création se disent en clair.

**La gestion, les rendez-vous, le suivi.** Un nom, une adresse, un SIRET écrits à un endroit suivent dans les trois autres. Une case vidée reste vide. « 45,50 » n'est plus 4 550. Un rendez-vous déjà pris
s'annule même réservations fermées. L'heure de l'entreprise se change, et ce qui est prévu garde son heure écrite. Une réponse notée par erreur sur un devis se retire.

**Le compte et les pages publiques.** Le client corrige son nom, change son adresse e-mail (confirmée depuis la nouvelle), change la carte de chaque projet, coupe les deux e-mails réguliers du Studio.
« À l'année » arrive jusqu'au paiement. Renoncer et résilier parlent la langue du site et gardent ce qui était écrit après un refus. L'équipe est prévenue d'une demande d'aide, le client
de la réponse.

**L'administration.** Un remboursement se déduit, un premier paiement ne compte qu'une fois, un client qui paie par projet est compté. Une saisie refusée n'est plus effacée. Une clé se retire seule.

Le détail de chaque correction est dans l'histoire du dépôt, entre `1ab6e5548` et l'enregistrement de ce document ; les essais portent le nom de la partie
(`tests/chasse-*.test.ts`, `tests/cadre-*.test.ts`, `tests/*-qui-tiennent.test.ts`, `tests/ecrans-de-creation-tiennent.test.ts`).

## Ce qui n'a pas été vérifié, et ce qui reste

- **Aucun vrai téléphone** : les écrans d'iPhone et de Samsung sont imités par un navigateur d'ordinateur, à leur taille et au doigt.
- **Rien de tout cela n'a encore été essayé avec la vraie IA** : l'essai réel attend l'accord du propriétaire. Ni vraie boutique, ni vrai paiement, ni vrai e-mail : le remboursement d'un
  abonnement depuis Stripe suit la documentation, il n'a pas été vu en vrai.
- **Les quinze anciens thèmes** (projets d'avant ; aucun nouveau client n'y passe) : une boutique sans un seul produit en vente y montre encore le produit du thème ; un prix changé dans un
  texte du thème ne remonte pas dans Activité.
- **La page de signature d'un devis** est en français, comme le devis lui-même (document français).
- **Un seul nouveau devis non enregistré** se retrouve à la fois.
- **L'accueil avec le ciel** (`/accueil-ciel`, en attente de l'avis du propriétaire) : au téléphone, la case de l'idée y est trop étroite pour son exemple.
- **L'accueil public n'a pas changé**, comme demandé. Il dit encore « quatre modèles de référence » et « onze thèmes », et que l'IA part de l'un d'eux, alors que chaque site est maintenant dessiné
  pour la marque ; la page « Les thèmes » aussi. Ces phrases se corrigeront avec l'accord du propriétaire.
