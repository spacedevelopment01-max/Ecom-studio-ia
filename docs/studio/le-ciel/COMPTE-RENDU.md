# Le ciel de SINA — compte rendu (14 décembre 2026)

Demande du propriétaire, mot pour mot : « Construi moi toute la partie constellation relier à toutes les étapes du
studio et à sina, construi aussi l'espace avec toutes les constellations de tout le monde, tout ce qu'on c'était dit et
une fois que c'est fait tu me montre ».

Branche `claude/le-ciel`, partie de `codex/sina-marges-gestion-commerciale`. Rien n'est fusionné, rien n'est déployé,
aucun réglage du Studio en ligne n'est changé. **Aucun appel à l'IA** : tout est calculé par le Studio ou dessiné par
le navigateur. Prix : 0 €.

## Une seule constellation du projet

Il y en avait deux : celle de Codex (dans le tableau de bord) et la mienne du 16 novembre (branche
`ccr-a9409499-af5vb4`, jamais fusionnée). Précision du propriétaire, le 14 décembre : « Tu doit retravailler la
constellation pour qu'elle soit aussi jolie que sur l'accueil, la constellation que codex à fait est pas de bonne
facture […] je veux la même finition de constellation de l'accueil ».

- **Le dessin** est maintenant celui du ciel de l'accueil, partout : un seul moteur (`src/components/studio/ciel/moteur.ts`)
  dessine la constellation du projet, le ciel partagé, la visite d'un projet ouvert, la connexion et l'ouverture de
  l'accueil public. Le dessin de Codex est retiré (`constellation-sky.tsx`, `constellation-geometry.ts`, `sky-camera.ts`,
  `sky-interaction.ts`, `sky-labels.ts`, `use-sky-view.ts`), ainsi que ma vue de projet du 16 novembre.
- **Les branchements de Codex sont gardés** : l'état de chaque étape (`constellation-state.ts`), les vraies tâches de
  SINA (où elle travaille), le détail de l'étape choisie et la conversation (`constellation-detail.tsx`), la mémoire de
  l'entreprise.
- La comparaison côte à côte, à la même taille : `captures/comparaison-accueil-et-studio-1440.png` et `-390.png`.

## La validation du propriétaire

Le 14 décembre 2026, après les captures corrigées, à la question « la finition est-elle maintenant au niveau de
l'accueil ? », sa réponse : « Yes ».

## Ce qui est fait

**La constellation du projet** (tableau de bord)
- La finition du ciel de l'accueil : de vraies étoiles (cœur blanc, halo de leur couleur, reflets en croix, du bleu à
  l'orangé), trois couches d'étoiles en profondeur, la voie lactée et ses bandes de poussière, des nébuleuses, des
  galaxies lointaines, des étoiles filantes et qui scintillent, le soleil aux couleurs de la marque avec ses rayons, de
  petites étoiles autour des grandes étapes, des lumières qui courent le long des branches, la lumière de SINA qui file
  vers l'étoile du travail, les noms posés proprement (jamais l'un sur l'autre).
- Chaque projet a sa forme, jamais symétrique, aucune ne ressemble à une autre (300 projets vérifiés par un test).
- Chaque étoile ouvre sa partie (le détail de Codex, puis l'espace du Studio) ; SINA va sur l'étoile où elle travaille
  vraiment, même après la livraison, avec sa phrase (tâches réelles seulement) ; une étoile qui attend le client
  clignote comme un phare ; le cœur prend les couleurs de la marque (bleu tant qu'il n'y en a pas).
- Les angles passés par le client : l'étoile dit « Sans objet », jamais « en retard ». La promesse de l'étape dit
  maintenant « Trois clientèles différentes pour ta même marque, ou aucune : tu choisis. »
- Le vrai ciel vivant derrière (voie lactée, nébuleuses, galaxies, étoiles filantes), version allégée seule sur les
  téléphones modestes ou si le dessin est lent, et « moins d'animations » respecté (les décors restent, immobiles).
- Entrer dans une étoile en zoomant : de très près (ou d'un double appui sur l'étoile), sa partie apparaît dedans (marque : logo, nom,
  couleurs ; angle choisi ; produits ; nombre de réponses de la fiche ; sinon ce que l'étape apporte).
- Les produits en étoiles autour de « L'activité » (huit au plus) : un clic ouvre la fiche du produit dans le catalogue.
- Rejouer la naissance : chaque étape finie s'allume dans l'ordre où elle a vraiment été finie, en une trentaine de
  secondes ; l'aurore passe au moment de la mise en ligne.
- La constellation qui grandit : de petites étoiles par mois de vrai travail (tâches finies, la conversation n'en est
  pas une).
- L'aurore boréale : la semaine de la mise en ligne, et la semaine de la première vente réglée si le client le veut
  (bouton « Fêter ma première vente », éteint par défaut).
- L'anneau d'anniversaire : un anneau par année pleine, qui brille la semaine de l'anniversaire (et le bilan de l'année, plus bas).
- Le ciel suit l'heure (aube, jour, crépuscule, nuit), et l'aube dure la matinée quand « ta journée est prête ».
  « Ta journée est prête » reste à sa place, sous la constellation, à un clic.
- La comète des nouveautés, montrée une fois au-dessus de la constellation : « Nouveau dans ton Studio : ton ciel.
  Chaque étape de ton projet devient une étoile, et tu vois SINA aller là où elle travaille pour toi. » (texte tranché
  par le chef d'orchestre ; le propriétaire peut le changer).
- Les décors de l'année, dessinés en lumière : **le traîneau du Père Noël, visible maintenant (du 1er au 26 décembre) ;
  la neige d'étoiles est retirée partout le 15 décembre 2026, à la demande du propriétaire**, le feu d'artifice le 31 décembre au soir et la nuit du Nouvel An, le cœur de la
  Saint-Valentin, les fleurs du printemps, le bouquet de la fête des mères (Pentecôte comprise) et la cravate de la fête
  des pères, la pluie d'étoiles du 12 août, la lune orange d'Halloween, la comète des soldes et du Black Friday. Le
  moment en cours est écrit en clair sous la constellation.
- La musique d'espace douce et le ciel qui chante (une note par étoile, par constellation), fabriqués par le navigateur,
  jamais au démarrage : seulement quand le client appuie sur « Musique du ciel ».
- Partager sa constellation en image (1080 × 1350) ou en courte vidéo de six secondes faite par le navigateur, le fond
  d'écran de téléphone (1170 × 2532), l'affiche de l'anniversaire à imprimer soi-même (A3), proposée à partir du premier
  anniversaire (avant, la date est écrite). Rien n'est envoyé : le fichier arrive dans les téléchargements.
- Elle brille avec l'activité : le cœur brille plus quand le site est plus visité que d'habitude (vraies visites).
- La boîte des demandes : une étoile « Les demandes » avec le nombre à lire ; les nouvelles arrivent en étoiles
  filantes ; un clic ouvre les demandes reçues.

**Le ciel partagé**
- L'accueil du Studio s'ouvre sur la voie lactée : « Nouveau projet » au milieu, mes constellations autour, les projets
  des autres rangés en amas par grande famille de métiers (« L'amas des artisans »…), une recherche des amas et des
  projets proches du mien. La page classique (mes projets, abonnements, Découverte) reste juste en dessous, le menu
  classique reste.
- La visite guidée du nouveau client (cinq phrases écrites une fois pour toutes) et « Nouveau projet » qui lance le
  projet par le chemin habituel.
- **La confidentialité est décidée par le serveur et vérifiée par des tests** : un projet verrouillé ne laisse sortir
  que sa forme, sa grande famille et s'il dort ; jamais son nom, ses couleurs, son avancement, son métier précis, son
  adresse ni son vrai numéro. **Ouvrir aux visites est éteint par défaut** ; seul le propriétaire l'allume ou l'éteint
  (bouton sous sa constellation, avec ce que cela montre écrit en clair). Un projet ouvert montre son nom, ses couleurs,
  ses étoiles, sa marque et l'adresse de son site ; ce que le client a dit à SINA, ses chiffres et ses fichiers ne
  sortent jamais.
- La phrase à l'inscription prévient que le projet aura sa constellation dans le ciel commun.
- Le ciel s'allume en direct (une étape finie quelque part : un éclat, sans nom, sans date, sans étape) ; un projet en
  pause dort en nébuleuse ; une comète passe sur mon projet ouvert quand quelqu'un le regarde.
- Le mode planétarium : plein écran et visite en boucle des constellations (pour un salon ou une vitrine).
- La connexion et l'inscription ont le ciel à côté du formulaire (à la place de la photo de démonstration).

**L'accueil public** (refait le 14 décembre 2026, après ses mots : « Pk tu as fait cette accueil alors que celui juste
avant était très bien avec les animations au Scroll ???????? »)
- L'ouverture « Votre future constellation » est retirée de l'accueil actuel : « / » est revenu tel qu'il était avant le
  ciel.
- L'accueil de l'ébauche qu'il aime (« Accueil E-COM STUDIO IA ») est construit sur une page à part, `/accueil-ciel`, avec
  le moteur du ciel du Studio : « Raconte ton projet. Sina l'allume. », puis le voyage au défilement (la scène reste fixe,
  le défilement guide la caméra d'étoile en étoile en sept étapes, l'emplacement d'une vidéo par étape, les repères sur le
  côté, « Passer la visite »), puis « Chacune est unique. La tienne aussi. », où sa constellation naît de son idée, le
  bouton « Voir sans animation » (images fixes du même ciel, automatique si l'appareil demande moins d'animation), les
  forfaits, les avis (aucun inventé), les questions, la lettre et le pied de page. Le moteur a reçu un mode « piloté »
  (la caméra est posée par le défilement ; aucun geste, aucune rotation), rien n'a été retiré.
- Identique à l'ébauche, sans aucune correction (ses mots : « Je veux le même accueil que tu l'as fait envoyer à codex,
  plus jamais tu prend se genre de décision sans mon accord ») : mêmes textes (dont l'étape des angles telle qu'elle
  était), mêmes liens, mêmes forfaits avec « Le plus choisi » et sa mention, même place des avis, même pied de page, même
  police des titres. Seul le dessin du ciel est celui du moteur du Studio, avec le même comportement : le projet qu'on voit
  naître garde les neuf branches de l'ébauche, les exemples sont pâles pendant le voyage puis s'allument à la fin (le
  moteur sait maintenant montrer une constellation à demi visible), la constellation du visiteur n'apparaît qu'à la fin.
  Comparé écran par écran avec l'ébauche, à 1 440 px et sur téléphone.
- L'accueil actuel n'est pas remplacé : le choix revient au propriétaire après l'essai.

## Ajouté le 23 décembre 2026 : ce qui manquait encore

Demande du propriétaire : que tout ce qui avait été prévu avec la constellation soit monté. Aucun appel à l'IA, aucun service
extérieur, aucun prix. Rien ne change sur l'accueil public.

**La campagne de saison, prête à lancer** (engagement 3 de la référence, partie 14)
- Le Studio choisit deux à cinq moments par métier, jamais tous pour tous : un plombier a les premiers froids et les départs en
  vacances, pas la Saint-Valentin ; un fleuriste a la Saint-Valentin, la fête des mères, la Toussaint et Noël. La règle est écrite
  en tête de `src/lib/saison/moments.ts` : le métier vient des mots de son activité, puis de son secteur ; un moment qui demande
  quelque chose (une terrasse, la climatisation) ne se propose que s'il l'a dit ; les dates de France seulement en France ; deux
  campagnes qui se mélangeraient, une seule. La santé, le droit et le funéraire n'ont jamais de campagne. Un service que le Studio
  ne reconnaît pas n'a rien ; une boutique garde Noël et le vendredi noir.
- Vingt et un jours avant (à la date de son fuseau), le plan entier l'attend sur son tableau de bord, sous « Ta journée » : le moment
  et sa date, pourquoi il compte pour son métier, trois publications avec leur jour et leur rôle, la mise en avant sur son site, la
  question de l'offre, la publicité si son forfait la comprend (sinon, c'est dit). Il l'accepte, change un jour, écrit son offre, ou
  la refuse pour l'année. Une seule notification, jamais de relance.
- « Prépare-la avec moi » garde le plan et met la phrase dans la conversation : SINA montre sa carte de prix avant de créer.
- « Prête » et « passée » ne s'enregistrent pas : elles se lisent dans ses vraies publications (créées, validées, datées, et que
  l'onglet Publications ne retient pas). Changer le jour d'une publication déjà datée la déplace pour de vrai. Quand son calendrier
  s'arrête avant (sept jours avec Créer), elle attend sans date et se pose toute seule le jour où c'est permis.
- Sa région, c'est lui qui la connaît : sous ses campagnes, son calendrier montre les prochains grands moments de son métier et le jour
  où SINA les présentera ; il y ajoute ses dates à lui (le marché du village, la braderie, l'anniversaire de sa boutique), une fois ou
  chaque année. Leur campagne se prépare comme celle d'une fête, y compris pour un métier que le Studio ne reconnaît pas.
- Le moment passé, si l'accueil de son site porte encore la fête, SINA le rappelle pendant trois semaines.
- Le ciel le dit pendant le décor du moment, sous la constellation et sur l'accueil du Studio : « Saint-Valentin : ta campagne est
  prête », « se prépare » ou « est à préparer ».
- SINA la connaît : l'outil `saison.campagne` (voir, préparer, refuser, reprendre, jour, offre, site, relier, ajouter ou retirer une
  date), sa notice, les cahiers « La communication » et « Dans la durée », et une ligne dans ce qui bouge. Le Studio lui écrit
  l'orientation du plan de publications.

**Le badge « Fait avec E-COM STUDIO IA »**
- Éteint par défaut, allumé par le client à côté de « Ouvrir aux visites », avec le vrai badge montré sur fond clair et sur fond
  sombre avant qu'il décide. Une petite pastille à son propre fond, dans la page, à la fin du pied de page : elle ne flotte pas, elle
  ne recouvre rien. Le dessin est la vraie forme de son projet, sans script ni image à charger.
- Partout : l'aperçu, les sites de services hébergés (à leur prochaine mise à jour, avec le geste posé juste sous le bouton du badge),
  les fichiers pour Shopify, WooCommerce et PrestaShop. Jamais écrit dans le thème enregistré : éteint, il disparaît du prochain envoi.
- Il mène à `/ciel/<clé>`, une page publique qui décide au moment du clic : sa constellation si son projet est ouvert et le badge
  allumé, sinon l'accueil du Studio. Elle s'ouvre tout de suite, sans l'animation d'arrivée du Studio. Ce que cela montre aux visiteurs
  de son site est écrit en clair dans les deux volets.

**La constellation à la une**
- Une par semaine, choisie le lundi (heure de Paris) parmi les projets ouverts : d'abord celles qui n'y sont jamais passées, puis
  celle qui attend depuis le plus longtemps ; jamais deux semaines de suite la même s'il y en a une autre. Refermée, elle quitte la
  une tout de suite et une autre la remplace. Son propriétaire est prévenu. Aucun projet ouvert : rien n'apparaît.

**Les ponts de lumière entre partenaires**
- L'un crée un code de huit signes (il marche une fois, pendant trois jours) et le donne lui-même à son partenaire, qui l'écrit depuis
  son projet. Chacun défait le pont quand il veut, et l'autre l'apprend. Un code inconnu, périmé, déjà servi, à soi-même ou entre deux
  projets déjà reliés est refusé avec une phrase claire ; dix essais par heure.
- Décidé par le serveur : chaque partenaire voit le nom de l'autre après l'accord, rien de plus. Les autres ne voient le pont, sans
  aucun mot dessus, que si les **deux** projets sont ouverts aux visites : un projet fermé a la promesse de n'être « qu'une
  constellation sans nom », et un pont dirait avec qui il travaille. L'écran le dit avant de créer ou d'écrire un code.

**Les exemples du Studio et leur visite guidée**
- L'administrateur marque un de ses projets « Exemple du Studio », avec une phrase. Tout le monde les voit alors dans leur propre amas,
  les visite sans rien modifier, et la visite guidée vole de l'un à l'autre avec sa phrase. Aucun exemple : rien n'apparaît.
- Aucun exemple n'est marqué aujourd'hui, et aucun n'est inventé : les vrais sites de démonstration restent à créer avec l'IA.

Essais : `tests/campagne-de-saison.test.ts`, `tests/badge-studio.test.ts`, `tests/ciel-a-la-une.test.ts`, `tests/ciel-ponts.test.ts`,
`tests/ciel-exemples.test.ts`. Captures : `docs/studio/le-ciel/captures-23-decembre/`, prises dans le Studio d'essai rempli de clients
inventés (`scripts/essai-client/studio.mts`) ; `ESSAI_JOUR=2027-02-10` devant sa commande le fait vivre ce jour-là, pour voir n'importe
quel moment de l'année.

Corrigé au passage : dans un projet ouvert, une étape qui attend l'avis de son propriétaire se lisait « Attend ton avis » chez les
visiteurs ; ils lisent maintenant « En cours ». Le fichier que Shopify venait chercher pendant l'envoi direct était la version enregistrée brute, sans « Renoncer
au contrat ici » ni les textes obligatoires ; il est maintenant le même que celui qui est contrôlé juste avant.

## Ce qui attend une fonction (place prête, éteinte)

- **La promenade parmi les exemples sur l'accueil public** : l'accueil public ne change pas sans le propriétaire, et les vrais sites
  de démonstration n'existent pas encore.

## L'objectif du mois, et ce que le ciel en montre (23 décembre 2026)

Aucun appel à l'IA : tout est compté par le Studio, dans les vraies données du client.

- **L'objectif du mois** (engagement 15) : un seul par projet et par mois, sur le tableau de bord, à côté de « Ta journée ».
  Le client vise des demandes, des commandes, des rendez-vous ou de l'argent encaissé ; un but que le Studio ne sait pas
  compter pour ce projet n'est pas proposé, et la raison est écrite avec le bouton qui la lève. Le nombre proposé vient de
  ses mois complets ; sans historique, c'est un premier petit but, dit comme tel. Le plan du mois a de trois à six actions
  tirées de son projet, chacune avec son geste, cochées toutes seules. La journée, le rappel du matin et SINA disent où il en
  est ; le point du mois dit s'il est atteint, et pourquoi.
- **La lune** : une vraie lune dans la constellation du projet (mers, cratères, lueur de la Terre sur la partie sombre). La part
  éclairée du disque est exactement l'avancement (vérifié par un test, à un centième près). Elle se remplit à l'arrivée, son
  nom et son compte sont écrits dessous, un appui ouvre l'objectif ; atteint, elle est pleine, dorée, et son halo s'ouvre.
  Pas d'objectif : pas de lune. « Moins d'animations » : elle est posée directement à sa place et à sa taille du jour. Sa
  place est cherchée là où la constellation laisse de l'espace, jamais sur une étoile ni sur le nom du projet.
- **La grande constellation du mois** : dans le ciel partagé, une étoile par client qui a atteint son objectif ce mois-ci. **Le
  serveur n'envoie qu'un nombre** (et si celui qui regarde en fait partie) : ni nom, ni couleur, ni projet, ni date, ni quel
  objectif ; un test le garde. Le nombre est écrit en clair, une ligne sous le titre y emmène, et le planétarium s'y arrête.
  Personne ne l'a encore atteint : rien n'apparaît.
- **Le bilan de l'année**, à partir du premier anniversaire : une fenêtre à lire et à imprimer (ou à garder en PDF), avec
  l'anneau de l'anniversaire en haut, ses vrais chiffres de l'année chacun avec sa source, et une lune par mois pour ses
  objectifs. Un chiffre illisible est dit « non disponible » avec sa raison ; un chiffre compté en partie est dit « au moins »
  (les demandes s'effacent au bout de douze mois, Shopify ne laisse relire que soixante jours : les points du mois complètent).
  Il est compté le matin de l'anniversaire, gardé, et annoncé une fois. Avant, la date où il arrivera est écrite.
- **L'anneau d'anniversaire** se voit maintenant en entier : il sortait presque toujours du cadre de la carte.
- **Ce que ses clients demandent** (engagement 16) : dans le point du mois, ce qui revient chez deux personnes au moins (un
  produit nommé, ce qu'on lui réclame et qu'il ne vend pas, un lieu, un genre de question, un problème signalé), avec les
  messages d'origine et une proposition. Ce qu'une seule personne a dit n'y est pas.

Code : `src/lib/suivi/objectif.ts`, `plan-du-mois.ts`, `ce-qui-revient.ts`, `bilan-annee.ts` ; `src/lib/ciel/grande.ts` ;
`src/components/studio/ciel/lune.ts` et `bilan-annee.tsx` ; `src/components/studio/objectif-du-mois.tsx`. Tests :
`objectif-du-mois`, `objectif-sina`, `objectif-et-bilan-routes`, `ce-que-ses-clients-demandent`, `bilan-annee`, `ciel-lune`,
`ciel-partage`.

## Les forfaits au style du ciel (15 décembre 2026)

- Sur la page connectée où l'on choisit l'abonnement d'un nouveau projet, les trois cartes prennent le style des forfaits
  de l'accueil avec la galaxie : cartes de nuit, et en haut de chacune une petite constellation dessinée par le moteur du
  ciel, la même pour les trois, montrée petite (Créer), moyenne (Développer) et grande (Dominer). Les noms restent ; la
  phrase « un abonnement = un projet » et l'encart du compte découverte restent ; l'accueil public garde ses cartes.
- Captures : `forfaits-avant-1440`, `forfaits-avant-390`, `forfaits-apres-1440`, `forfaits-apres-390`.

## Le lot des forfaits (15 décembre 2026)

Accord écrit du propriétaire : « oui », puis « la formule à l'année je veux ».

- **Prix** : 69, 99 et 169 € par mois ; 690, 990 et 1 690 € à l'année (« 2 mois offerts »). Une seule source :
  `src/lib/plans.ts` (paiement, cartes, accueil avec le ciel, conditions générales, messages). Les messages qui citaient
  « Dominer (129 € par mois) » lisent maintenant les prix dans cette source.
- **Publications en images par jour** : 1, 2 et 3 (calendrier, programmation, publication automatique).
- **Campagnes préparées** : 0, 1 et 2 par mois du forfait ; la publicité ouvre dès Développer ; reprendre une campagne
  archivée ne la recompte pas.
- **Budget d'IA** : 50 % du prix hors taxes le premier mois de l'abonnement, puis 40 % ; à l'année, chaque mois le même
  budget que la formule au mois du même forfait.
- **Vidéos** : 0, 3 et 6 par mois, un seul compteur pour l'Atelier et pour les vidéos de SINA (une vidéo compte dès que
  l'IA en a filmé un plan ; un montage de vraies photos, gratuit, ne compte pas).
- **Identités** : 2, 3 et 4, déjà appliquées ; elles sont maintenant lues dans la même source. L'ancien champ
  « directions artistiques » (1, 3 et 5) ne servait plus : retiré.
- **Retirés** : les articles de blog comptés par mois (le blog reste compris avec Développer et Dominer, le budget d'IA
  décide).
- **Gardés après coup** (15 décembre 2026) : l'appel de départ (« L'appel de départ est retiré ca je veux le garder ») est
  remis exactement comme avant le lot (1 h à 60 €, 30 € ou offert, mêmes réservations, mêmes règles, même texte, sa ligne
  sur les cartes) ; le blog (« on grade les blog ») reste compris avec Développer et Dominer sans nombre fixe, et leurs
  cartes portent « Articles de blog écrits par SINA » (son « oui ») ; le calendrier de 7, 30 et 90 jours selon le forfait
  (j'avais mis 90 jours pour tous sans son accord ; son « oui » au retour), écrit sur les cartes « Calendrier 7 jours · 1
  publication par jour », « Calendrier 30 jours · 2 publications par jour », « Calendrier 90 jours · 3 publications par
  jour ».
- **Les cartes** : le prix, « Sans engagement », « Sans prix de création », « Votre site sur mesure, et SINA chaque jour » (les cartes vouvoient, décision du 15 décembre 2026, avec la pastille
  « 1 projet inclus par abonnement » remise sur chaque carte),
  les identités, les publications, les vidéos et les campagnes, puis le blog (Développer et Dominer) et l'appel de départ ;
  une ligne à zéro n'est pas écrite, comme sur l'ébauche.
  L'interrupteur « Annuel, 2 mois offerts », les noms, les accroches et « Notre recommandation » restent.
- Captures des cartes : `forfaits-lot-mensuel-1440`, `forfaits-lot-mensuel-390`, `forfaits-lot-annuel-1440`,
  `forfaits-lot-annuel-390`. Tests : `tests/forfaits-valides.test.ts` (un par point) et les tests de la grille mis à jour.

## Éteint en attendant l'essai réel

Le 14 décembre 2026, sur la règle du propriétaire (aucun appel payant sans essai ni accord), tout ce qui pouvait appeler
l'IA de soi-même, sans un geste du client sur une carte de prix, est éteint par défaut. Rien n'est supprimé : chaque
fonction se rallume dans Administration par son réglage, en y écrivant « 1 » (ou « true »).

| Fonction | Ce qui se passe éteinte | Réglage qui la rallume |
| --- | --- | --- |
| Le point du mois (un appel payant le 1er de chaque mois par projet abonné ; le prochain serait parti le 1er janvier) | aucune tâche n'est mise en file ; une tâche déjà en file n'appelle rien ; un point déjà écrit reste lisible | `suivi.pointDuMois` |
| L'assistante IA sur les sites des clients | aucune bulle sur le site, aucune réponse (adresse fermée) | `suivi.assistante` |
| « Ta journée est prête » | la carte de la journée n'est plus sur le tableau de bord (elle n'appelait pas l'IA : elle est éteinte comme demandé) | `suivi.journee` |
| La fiche Google (le guide, gratuit, et la réponse aux avis, payante) | SINA dit que la fonction est éteinte | `suivi.ficheGoogle` |
| Le bras droit (gratuit : il ouvre des pages officielles) | SINA dit que la fonction est éteinte | `suivi.brasDroit` |
| L'effort par message (fonction encore en essai chez Anthropic) | retour à la façon d'avant : l'effort passe dans la demande | `sina.effortParMessage` (« true ») |

Restent allumés, parce qu'ils n'ont aucune part payante (vérifié dans le code, un test le garantit) : la boîte des
demandes (tri, résumé, e-mail et « copier », faits par le code) et le contrôle des photos (taille, lumière, netteté et
fidélité au produit, faits par le code sur la machine ; une image jugée infidèle n'est jamais refaite toute seule). Les
éteindre ôterait un contrôle gratuit à l'Atelier sans rien économiser. Restent aussi allumés : l'Atelier et la Gestion
(le client les lance lui-même avec une carte de prix) et le ciel (validé par le propriétaire). Le rappel du calendrier
du matin reste : c'est le rappel des publications, sans IA.

Tests : `tests/suivi-assistante-et-demandes.test.ts`, `tests/suivi-outils-de-sina.test.ts`,
`tests/suivi-chiffres-et-point.test.ts`, `tests/sina-effort-par-message.test.ts`.

## Ce qui a été vérifié, et ce qui ne l'a pas été

Vérifié : `npx tsc --noEmit` sans erreur ; les tests du ciel (`tests/ciel-constellation.test.ts`,
`tests/ciel-partage.test.ts`, `tests/ciel-vie.test.ts`) et ceux de la constellation de Codex
(`tests/sina-constellation.test.ts`) passent ; les captures ci-dessous, prises dans un Studio local rempli de clients
inventés (`scripts/ciel/studio-du-ciel.mts`, sans aucune clé ni appel à l'IA, puis `scripts/ciel/captures.mjs`).

Suite complète (`npx vitest run`, 14 décembre 2026, dernier passage) : 748 fichiers, 6 950 tests réussis, 5 en échec.
Trois venaient du ciel : des tests qui lisent le code de pages changées (la connexion montre maintenant le ciel au lieu
de la photo de démonstration ; le tableau de bord reçoit la vie du projet). Ils sont mis à jour et passent. Les deux
autres ne sont pas liés au ciel et échouent aussi sur la branche de départ `codex/sina-marges-gestion-commerciale` :
`tests/sina-ecran-marque.test.ts` (« l'encadré des angles n'est pas affiché au-dessus de la marque »), et
`tests/planche-en-vrai-logos-hd-et-palette.test.ts` (« le réassemblage d'Écume avec LOGO_HD », 60 s dépassées).
`tests/epreuves.test.ts` dépasse parfois son temps quand la machine est chargée ; relancé seul, il passe.

Remarqué hors du ciel, sans y toucher (ce n'est pas cette partie) : l'en-tête du tableau de bord affiche encore
« Dominer », un ancien nom de forfait, alors que les forfaits validés sont à 69, 99 et 169 € (le code a encore 49, 89 et
129 € jusqu'au lot des forfaits).

Pas vérifié :
- sur de vrais téléphones modestes (la version allégée est choisie par le navigateur ; essayée seulement en image) ;
- le son (fabriqué par le navigateur ; aucune machine ici pour l'écouter) ;
- la vidéo à partager (elle dépend du navigateur ; essayée seulement par le code) ;
- l'impression de l'affiche ;
- le ciel avec des centaines de clients réels (le serveur n'envoie que les 200 projets les plus récents).

## Captures

Dans `docs/studio/le-ciel/captures/`, chacune à 390, 820 et 1 440 px de large (suffixe `-390`, `-820`, `-1440`),
prises dans le Studio construit, avec des clients inventés :

- `comparaison-accueil-et-studio-1440.png` et `-390.png` : l'accueil de référence et la constellation du Studio, côte à
  côte, à la même taille ;
- `constellation-en-construction-*` : un projet en création (Brume) : la marque attend le client (phare), SINA y
  travaille avec lui ;
- `constellation-livree-*` : un projet livré (Ondée) : traîneau de décembre, aurore de la mise en ligne, anneau du premier
  anniversaire, produits autour de « L'activité », étoile « Les demandes » avec ses 2 demandes, « Les angles » sans objet ;
- `constellation-livree-outils-*` : sous la carte, le moment de l'année, rejouer la naissance, partager, fond d'écran,
  affiche d'anniversaire, musique du ciel, ouvrir aux visites ;
- `entrer-dans-une-etoile-*` : de près, l'intérieur de « La marque » ;
- `decor-de-decembre-*` (traîneau, et la neige retirée depuis) et `feu-d-artifice-du-31-*` (date d'essai donnée par l'adresse) ;
- `ciel-partage-*` : l'accueil du Studio, mes constellations et « Nouveau projet » ;
- `projet-verrouille-*` : le projet d'un autre client, sans nom, sans couleurs, sans avancement ;
- `projet-ouvert-en-visite-*` : un projet ouvert aux visites (Copeau), sa marque et son site ;
- `accueil-public-naissance-*` et `accueil-public-future-constellation-*` : l'ancienne ouverture de la page publique, retirée depuis.

`rapport.json` relève, pour chaque capture, les erreurs de script et les boutons qui dépasseraient de l'écran.

Pour les refaire : `CIEL_NEXT=start CIEL_DIR=<dossier> npx tsx --tsconfig tsconfig.json scripts/ciel/studio-du-ciel.mts`
(après `npx next build`), puis `node scripts/ciel/captures.mjs <dossier> docs/studio/le-ciel/captures` et
`node scripts/ciel/comparaison.mjs <page de l'accueil de référence> <dossier> docs/studio/le-ciel/captures`.
