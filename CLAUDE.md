# E-COM STUDIO IA — consignes pour Claude

Studio où un client donne quelques informations et ses photos, et où SINA, l'assistante du Studio, crée sa marque,
son site, ses publications et ses publicités, puis s'en occupe avec lui. Next.js 15 (App Router), worker de tâches de
fond, SQLite. Voir `README.md`.

## À lire d'abord

1. **`docs/studio/LE-STUDIO-DE-A-A-Z.md`** : le Studio à construire, avec les mots du propriétaire, ses réponses et
   les prix validés. C'est la référence. Page en ligne : https://claude.ai/artifact/76xobBZYJxCMt6oxuSeNLn
2. **`docs/studio/INVENTAIRE-DU-CODE.md`** : le code rangé en trois piles (garder, reconstruire pour SINA, supprimer),
   les doublons, l'ordre des lots 0 à 9. Détail par domaine, avec les chemins : `docs/studio/inventaire/`. Page en
   ligne : https://claude.ai/artifact/WxwtnxCqQtPSYqkB2NSFRP
3. `docs/sina-savoir/` : les cahiers de métier de SINA (lus par le code), la carte de ses spécialistes, les références.

Les consignes d'avant le 15 novembre 2026 (journaux des essais, chantiers datés, détail des thèmes) sont dans
`docs/archives/CLAUDE-2026-11-15.md`. On n'y va que pour retrouver un fait précis. Elles ne servent jamais de modèle
pour SINA : les projets d'essai (infusions, thé, toiletteuse et les autres) sont mis de côté, et aucun exemple tiré
d'eux ne doit se retrouver dans une consigne envoyée à l'IA ni peser sur une décision.

## La méthode (acceptée le 14 novembre 2026 : « Oui, on repart comme ça »)

- On garde les fondations, on reconstruit SINA au propre, on supprime les anciennes façons. **Une seule façon de faire
  chaque chose, tout allumé.**
- Le travail se fait en lots, dans l'ordre de l'inventaire. Avant chaque lot : ce qui est construit, pourquoi, ce
  qu'il verra, le prix de l'essai. Il dit oui ou non.
- **Un lot est fini quand SINA le réussit seule, avec la vraie IA, sur plusieurs clients inventés.** Claude ne joue
  que le client (« c'est à sina d'y faire, pas à toi »). Les anciennes façons du lot sont retirées à ce moment-là.
- Une conversation par lot ; elle commence par la lecture des deux documents ci-dessus.
- Où on en est : lot 0 (ménage) fait le 15 novembre 2026. Lot 1 fait le même jour : SINA essayée pour de vrai, anciennes
  façons retirées (ancien assistant, Pilote, formulaire, écrans de préparation), écran réglé (SINA en grand pendant la
  création, tableau de bord à côté) ; compte rendu : `docs/studio/LOT-1-SINA-UNE-SEULE-PORTE.md`. Lot 2 (la marque) fait le
  16 novembre 2026 : SINA a créé seule la marque de trois clients inventés, anciennes façons retirées ; compte rendu
  et décisions de l'essai : `docs/studio/LOT-2-LA-MARQUE.md`. Lot 3 (les trois angles) fait le 16 novembre 2026 : SINA a créé
  seule les angles de deux clients repris du lot 2 (branche `essai-lot2-donnees`), le propriétaire les a validés
  (« Parfait »), anciennes façons retirées ; compte rendu : `docs/studio/LOT-3-LES-TROIS-ANGLES.md`. Lot 4 (le site) en cours : depuis le 23 décembre 2026, le site d'un nouveau client se fait par dessins, page par page, puis par code (`site.dessiner`, trois temps, une carte à chaque temps) ; construit et vérifié sans IA, l'essai réel reste à faire ; état exact : `docs/studio/LOT-4-LE-SITE.md`, première partie. En parallèle des lots, le ciel de SINA (la constellation du projet reliée à tout le Studio, le ciel partagé, et l'accueil avec le ciel sur une page à part, `/accueil-ciel`) est construit le 14 décembre 2026 sur la branche `claude/le-ciel`, pas encore fusionné, sans aucun appel à l'IA ; compte rendu : `docs/studio/le-ciel/COMPTE-RENDU.md`. Suite : 4 le site, 5 les publications automatiques, 6 les forfaits, 7 SINA prend les devants, 8 les
  publicités, 9 les vidéos.
- **Chantier « tout finir » (22 et 23 décembre 2026)**, à sa demande, qui passe devant l'ordre des lots : nouveau raisonnement de SINA
  (`src/lib/syna-agent/cerveau/`), les vingt et un onglets repris et reliés, sans appel payant ni mise en ligne. Ce qui a changé, ce qui est vérifié ou
  non et ce que lui seul décide : `docs/studio/LE-STUDIO-REFAIT-DECEMBRE-2026.md` ; ses mots : `docs/studio/MISSION-TOUT-FINIR.md`. Pour jouer le client
  sans rien dépenser : `scripts/essai-client/`. Reste l'essai avec la vraie IA, puis « Je fusionne ? ».

## Avec le propriétaire

- **Français simple, jamais un mot d'anglais**, y compris dans les messages d'avancement, les légendes et les comptes
  rendus. Il n'est pas développeur : dire ce qui change pour lui, pas le code. Réponses courtes ; une question au plus,
  à la fin ; ne jamais reposer une question déjà répondue.
- **Claude tranche.** Ses mots : « C'est pas a moi de choisir tu es bien plus intelligent que moi donc c'est a toi de
  me dire ce qui serait bien ou non ». Claude décide, explique pourquoi et dit ce qu'il fera ; il dit oui ou non. Ne
  lui demander que ce que lui seul peut savoir ou engager : son argent, son goût, sa responsabilité, ce qui ne se
  rattrape pas. Jamais « tu préfères A ou B ? » sur une question de métier.
- **Prendre les devants, mais expliquer avant de construire** et attendre son accord. Il veut que ça avance.
- **Pas d'initiative qui coûte** (16 novembre : « arrête de prendre des initiatives qui nous font perdre du temps et
  de l'argent ») : faire ce qu'il demande, avec ses mots ; une idée se dit en une phrase et attend son oui ; le plus
  petit essai avant toute dépense ; lui montrer les images tout de suite, y compris celles que SINA refuse.
- **Prendre ses paroles au sérieux** : ce qu'il a dit une fois vaut pour toujours et ne se redemande pas.
- **Honnêteté** : ne rien inventer (chiffres, avis, délais, résultats). Un manque s'écrit « [À compléter : …] ». Dire
  ce qui a été vérifié et ce qui ne l'a pas été. Une faute se dit.
- **Jamais de clé d'API dans la conversation** : elles se saisissent dans Administration › Fournisseurs IA.
- Ce qu'on lui montre, même pour expliquer, doit donner envie. Après une recherche, lui montrer en captures ce qui a
  été lu.
- Un retrait de contenu ou un changement visible important se propose ; il ne s'applique qu'après son accord.

## Son argent

- **Aucun appel payant à l'IA ni publication réelle sans son accord écrit.** Donner le prix avant, attendre son
  « oui ». Le budget d'un essai se décide avec lui juste avant de le lancer. Un appel au résultat incertain (erreur du
  fournisseur) n'est jamais relancé tout seul. Aucun fournisseur payant ajouté sans son accord.
- Si un modèle n'arrive pas à écrire un mot dans une image, changer la phrase plutôt que repayer des essais.
- Dépensé en essais réels avant le lot 2 : environ 19,14 € comptés par le Studio (dont 2,94 € pour l'essai du lot 1,
  sur 9 € accordés, et 1,07 € pour l'essai sur le nouvel écran, sur 1,50 €). Essai du lot 2, au 16 novembre 2026 :
  40,06 €, pour 25 € accordés au départ (le dépassement vient d'essais qu'il a demandés). Essais du lot 3 : 8,36 €.
- **Le client ne voit jamais d'euros pour l'IA** : tout coût est un pourcentage du budget d'IA de son mois.
- **Le coût probable seul** (26 novembre 2026 : « Il faut arrêter de montrer des plafond aussi haut ça va faire peur aux
  clients », puis son accord écrit) : la carte de dépense, les écrans et les phrases de SINA n'annoncent que le coût
  probable (« environ 18 % de ton budget IA du mois ») ; jamais « au plus », ni fourchette, ni pire cas. Le plafond reste
  en coulisses : chaque appel est réservé avant de partir. SINA ne dépasse jamais en silence : avant l'appel qui ferait
  dépasser le double de ce qui a été annoncé, la tâche s'arrête, SINA dit en une phrase où elle en est et demande s'il veut
  continuer ; oui, elle reprend là où elle s'est arrêtée (`depense-annoncee.ts`, aussi pour les publicités et les
  créations lancées hors de SINA).
- **Les essais du propriétaire** : le plafond donné peut être proche du probable (deux fois, arrondi) ; sous la somme des
  maxima, l'essai part, s'arrête proprement avant tout appel dont le pire cas dépasserait ce qui reste, garde ses fichiers
  et dit ce qui est fait, ce qu'il faudrait pour finir et comment reprendre (`plafond-des-essais.ts`).
- **Forfaits validés** (« Oui je valide comme ça ») : 69 €, 99 € et 169 € par mois, sans prix de création ni
  engagement ; budget d'IA à 50 % du prix hors taxes le premier mois, puis 40 % ; par forfait : 2, 3 et 4 identités
  proposées, 1, 2 et 3 publications en images par jour, 0, 3 et 6 vidéos par mois, 0, 1 et 2 campagnes préparées. **La formule à l'année**
  (15 décembre 2026 : « la formule à l'année je veux ») : 690 €, 990 € et 1 690 €, deux mois offerts ; chaque mois, le même
  budget d'IA que la formule au mois du même forfait. Le lot des forfaits est fait le 15 décembre 2026 sur la branche
  `claude/le-ciel` : le code applique ces prix et ces droits, depuis une seule source (`src/lib/plans.ts`), avec un seul
  compteur de vidéos par mois pour l'Atelier et SINA ; retirés : les articles de blog comptés par mois. **Le calendrier
  de 7, 30 et 90 jours est gardé** (son « oui » au retour, 15 décembre 2026) ; sur les cartes, « Calendrier 7 jours · 1
  publication par jour », « Calendrier 30 jours · 2 publications par jour », « Calendrier 90 jours · 3 publications par
  jour ». **L'appel de départ est gardé** (15 décembre 2026 : « L'appel de départ est
  retiré ca je veux le garder ») : 1 h à 60 € pour Créer, 30 € pour Développer, offert pour Dominer, une seule fois par
  compte. **Le blog est gardé** (« on grade les blog ») : compris avec Développer et Dominer, sans nombre fixe d'articles,
  le budget d'IA décide ; leurs cartes portent « Articles de blog écrits par SINA » (son « oui »).

## Ce que SINA doit être

- Le client n'entend qu'elle ; ses spécialistes restent en coulisses. Elle le tutoie, et l'appelle par son prénom de temps
  en temps (15 décembre 2026 : « non, SINA garde le tutoiement et donne le prénom aussi de temps en temps ») : seulement un
  prénom sûr (celui qu'il lui a dit, sinon celui de son compte en deux mots au moins), jamais deviné, jamais le nom de
  l'entreprise, jamais deux réponses de suite ; sans prénom, elle n'en donne aucun et ne le demande pas pour ça
  (`prenom-du-client.ts`).
- Son visage (pour le design, à faire plus tard) : la constellation du projet, jamais symétrique ; après la livraison,
  SINA va sur l'étoile de ce qu'elle fait ; la constellation est la porte du projet, dans un ciel partagé où
  l'on se promène (exemples, projets ouverts, projets verrouillés) et où aucune constellation ne se ressemble ; détail
  dans la référence, partie 15. Son nom reste SINA pour l'instant.
- Ses mots : « une superintelligence qui prend son rôle à cœur » ; elle pose toutes les questions dont elle a besoin,
  au moment où elle en a besoin, pour réussir du premier coup ; elle prend les devants, conseille, et reste
  l'interlocutrice après la livraison (publications, publicités, améliorations).
- Elle réfléchit avec le modèle le plus fort, pour tous les forfaits. Celui qui fait n'est jamais celui qui juge ;
  rien n'est montré sans avoir été relu ; elle regarde ce qu'elle a fait et le corrige avant de le montrer.
- Chaque mois, le client doit voir ce que son abonnement lui apporte : dix-sept engagements (dont le point du mois,
  « ta journée est prête », la boîte des demandes, le carnet de clients, l'objectif du mois et le bras droit), détaillés
  dans la référence, partie 14. Condition du propriétaire : « ça doit vraiment faire ce que tu as dit
  c'est impératif » ; un engagement à moitié fait n'est pas fini.
- Elle propose, le client décide. Elle n'agit seule que là où il l'a autorisé par écrit, dans son plafond.
- **Les faits à montrer** (27 novembre 2026 : « Et bien c'est le but de poser des questions au client avant de démarrer
  le projet afin de savoir ce que peux être générer en image ce qui peux être générer en texte sans que sa porte
  défaut », puis son accord écrit) : avant le résumé et la planche de marque, SINA demande, une question à la fois, ce que
  ses images et son site peuvent écrire (les noms exacts, puis par produit ce que son métier demande selon le cahier
  `questions-avant-la-marque.md`, l'année de création, la ville s'il veut la montrer) ; « je ne sais pas » et « je
  préfère ne pas le montrer » sont toujours permis ; un fait répondu ne se redemande jamais ; ce qu'il donne s'écrit mot
  pour mot sur les étiquettes et n'est jamais pris pour une invention ; ce qu'il ne sait pas reste sans mot lisible ; ce
  qu'il ne veut pas montrer n'est jamais écrit ni envoyé à un modèle (`faits-a-montrer.ts`).
- Aucun réglage du Studio en ligne n'est changé sans la demande du propriétaire.

## Ses goûts, en règles générales

- **Les pages publiques et les forfaits vouvoient** (15 décembre 2026 : « oui vouvoiement partout ») : l'accueil, l'accueil
  avec le ciel, la connexion, l'inscription et les cartes des forfaits disent « vous » ; SINA, dans le Studio, tutoie.
- **Clair d'abord, beau ensuite.** Un texte est compris à la première lecture par quelqu'un qui ne connaît ni la
  marque ni le métier : aucun mot d'initié, aucune phrase à double sens, aucune devinette. L'émotion ne passe jamais
  avant le sens.
- **L'émotion.** Tout texte fait ressentir (une scène, un moment, une sensation), jamais une simple description. Les
  boutons qui vendent portent le désir. Aucune accroche répétée, aucun ordre donné au lecteur.
- **Des images magnifiques**, du niveau d'une campagne haut de gamme : vraie scène, lumière travaillée, vrai produit
  du client, produit entier, rien de coupé. Le texte se pose sur la partie calme de la photo. Chaque image est
  vérifiée avant d'être montrée ; une image ratée est dite ratée.
- **Images créées par OpenAI** pour tout ce que fait SINA ; c'est obligatoire pour les publications.
- **Jamais de personne** dans une image sans photo fournie par le client ou accord écrit.
- **Noms de marque** : un mot simple et fort qui dit la matière ou le métier ; l'épreuve du fondateur (« tu
  appellerais ton site comme ça, toi ? ») ; aucun sous-entendu ; le juge ne garde qu'un nom qu'il noterait 8 sur 10 ;
  l'adresse sur Internet est contrôlée, et jamais promise.
- **Logo, la méthode des graphistes** (24 novembre 2026, « oui » du propriétaire à la construction ; « Oui » à « Le
  client choisit d'abord son nom, puis les logos : tu es d'accord ? » ; elle remplace la série de logos d'avant, retirée
  avec son accord écrit du même jour) : créé par OpenAI, pour cette marque-là, jamais repris d'une autre ; aucun
  pictogramme dessiné en code. **Le nom d'abord** : la création s'arrête sur les noms vérifiés ; le client choisit le
  sien (ou garde le sien), puis ses logos ; ses 2, 3 ou 4 identités partagent ce nom, chacune avec son propre logo ; un
  seul accord pour toute l'étape. **Le métier** : un petit appel écrit le métier en mots simples et la piste (« le
  savoir-faire de … » pour un artisan, « l'univers de … » pour un commerce), contrôlés gratuitement. **La recherche** :
  deux planches de six esquisses en même temps, par les deux modèles d'images des essais du 24 novembre, avec le même
  texte exact suivi de « Varie les couleurs d'une esquisse à l'autre. » (ses mots du 24 novembre : « Ouais mais c'est ça
  que je veux dans sina c'est la nouvelle planche avec un peu plus de coloris »), rien d'autre (ni couleurs du client,
  ni goûts, ni logos joints). **Le tri** : le Studio découpe gratuitement (le fond comparé à sa vraie couleur, mesurée :
  aucune forme visible coupée, une marge gardée), refuse une case vide, coupée ou collée au bord ; le relecteur le plus
  fort, effort moyen, relit toutes les esquisses en un appel (entière, rien de la voisine, nom exact comparé par le
  code ; une arche, un médaillon ou un badge rond sont permis) ; une esquisse refusée n'est jamais montrée. **Toujours 12 esquisses correctes** (25 novembre 2026 :
  « La création de la planche de logo, et jamais au grand jamais on propose une planche de logo sans les 12 logos fait
  correctement », puis « Non sina doit réussir à faire les 12 logos correctement sur la planche ») : 6 de chaque modèle ;
  chaque écartée est remplacée avec le même modèle, par une nouvelle planche de six (moins chère qu'une esquisse seule),
  avec « Évite ces pistes déjà présentées : … » à la toute fin, après la phrase des couleurs, puis relue ; **comptée au client, dans le prix annoncé** (« Oui » du propriétaire, le 30 novembre 2026, à « Tu veux que toutes les reprises, partout dans le Studio, soient payées par le client ? » ; avant : « J'ai dit que j'allais le studio prenais en charge les erreurs, c'est sur le compte des clients » ; accord écrit à recevoir, phrase prête : `PHRASE_D_ACCORD_PREVUE_DES_REPRISES`, `tests/epreuves/catalogue.ts` : toute reprise de qualité est comptée sur son budget d'IA comme le premier essai, en pourcentage ; le coût probable de la carte en compte la part mesurée dans les essais, le plafond toutes ; son budget ne suffit plus en route : la tâche s'arrête proprement et SINA lui demande s'il veut continuer ; une panne technique reste à la charge du Studio), au plus trois tours ; borne atteinte : erreur visible au Studio, rien de montré au client, jamais moins de 12.
  Le script d'essai dit combien des 12 étaient correctes dès les deux planches, et lesquelles ont été remplacées. **La phrase sous le nom** (24 novembre au soir :
  « Non ça donne des idées de slogan, le seul truc c'est que si le client veux le slogan de la 5 et le logo 1, sina doit
  pouvoir le faire ») : les phrases restent dans la recherche, dont la demande ne change pas ; le relecteur des esquisses
  relève, mot pour mot, la phrase de chaque esquisse (ou « aucune »), toutes ses lignes dans l'ordre (25 novembre 2026 : une seconde ligne manquée dans l'essai d'Écume) et dit si elle est bien écrite, le code refuse en
  plus les fautes évidentes ; une phrase douteuse n'est jamais proposée telle quelle. **Le choix** : le client coche ses
  esquisses, deux au moins, au plus 2, 3 ou 4 selon son forfait ; il combine librement le logo d'une esquisse avec la
  phrase d'une autre, sans phrase, ou avec sa propre phrase, reprise mot pour mot ; SINA le propose en une phrase, sans
  question. **Le logo fini** : le modèle de texte le plus fort regarde l'esquisse et écrit le texte (consigne de l'essai,
  « parmi les esquisses proposées », plus l'évolution de l'idée ; quand le client a choisi sa phrase, une ligne de plus
  qui la fait écrire exactement, en petit sous le nom ; sans son choix, une ligne seulement si elle dit le vrai métier),
  contrôlé gratuitement (la phrase choisie y figure mot pour mot) ; le modèle d'images de finalisation le dessine à
  partir de l'esquisse. **La relecture** : le relecteur le plus fort, effort élevé, refuse un nom mal écrit, une idée
  perdue, une phrase inventée, une note sous 8 ; une phrase choisie par le client n'est jamais « inventée » :
  le code la compare lettre pour lettre, et mal écrite, elle fait refuser le logo comme un nom mal écrit ; jamais un logo
  parce qu'il est trop proche de son esquisse (« Ouais » du 24 novembre, à « Je fais retirer cette règle et je relance
  la finalisation du R bordeaux ? ») ; **il juge l'exécution, jamais l'idée**, que le client a choisie parmi les
  esquisses (25 novembre 2026 : quatre logos finis de Racine refusés à 6,5, 7, 7 et 7, dont la feuille sur le i pour « un
  cliché courant du secteur végétal » ; à la question « Ces logos finis te paraissent assez bons pour être montrés à un
  client ? », sa réponse : « Oui très bien je mettrais 9/10 ») : il regarde le nom exact, l'idée bien gardée, un dessin
  net (raccords, proportions, lisible en petit), pas de phrase inventée, un fond qui se retire ; un logo
  propre, fidèle à l'esquisse et sans défaut visible vaut 8 ou plus, avec ces mots du propriétaire pour repère, sans
  aucune image d'essai ; une raison qui juge l'idée (cliché du secteur, idée banale, peu originale) ne fait jamais
  refuser : le code l'écarte, même si le relecteur la donne ; **les petites finitions ne font pas refuser** (25 novembre
  2026 au soir, devant le second essai de la feuille sur le i refusé à 7 : « Le racine du milieu est très bien aussi ») :
  le relecteur sépare les défauts graves (une lettre fausse, manquante ou illisible, un nom qui se lit autrement de façon
  évidente, une forme cassée, un fond qui n'est pas uni) des petites finitions qu'un client ne verrait pas comme une
  faute (une feuille-point un peu haute ou décalée, une coupe en biais) ; ses mots, qui nomment un client d'essai, ne
  vont jamais au relecteur : sa consigne porte la règle, sans nom ni exemple d'essai (un test le garantit) ; une
  finition ne fait pas descendre la note sous 8, une note sous 8 doit tenir à un défaut grave écrit ; un logo qui n'a que
  des finitions est gardé, ses finitions écrites au compte rendu, et elles deviennent des corrections seulement s'il est
  repris pour une autre raison (`logo-finalisation.ts`) ; refusé, il
  est refait une fois, comptée au client, dans le prix annoncé, **à partir du logo refusé**, jamais de l'esquisse (essai du 25 novembre
  2026 : redonner l'esquisse, qui porte déjà le défaut, faisait redessiner les mêmes défauts), avec au début du texte les
  corrections précises, « Corrige uniquement : … ; garde tout le reste à l'identique. », puis le texte d'origine tel
  qu'il était ; le relecteur garde l'esquisse pour référence de l'idée ; une retouche de couleurs refusée reprend de même,
  à partir de la retouche refusée ; refusé deux fois, SINA propose une autre esquisse. **Le logo d'abord** : les
  couleurs de la marque sont tirées du logo par le Studio, la police de titres choisie au plus près de ses lettres ;
  deux identités n'ont jamais la même police de titres. Les couleurs du client ne vont jamais au dessinateur. On ne
  demande jamais au client ce qu'il veut dans son logo. « Un autre logo » : d'abord une autre esquisse déjà vue, puis
  « d'autres pistes » ; un changement de couleur demandé par le client est une retouche ; les trois sur son budget,
  avec une carte. Le Studio retire le fond, creux des lettres compris ; un fond qu'il ne sait pas retirer fait refaire
  le logo. Le favicon reprend le logo. **Pas de critère « arche » pour les logos** (25 novembre 2026, accord écrit : « une arche, un médaillon ou un badge rond ne font plus écarter une esquisse ni refuser un logo fini ; la règle sans arche reste pour les photos du site ») : la règle `sansArche` ne vaut que pour les photos du site. Détail : `docs/studio/LOGO-METHODE-DES-GRAPHISTES.md`.
- **Photos de la marque** : les photos reçoivent des consignes de base dites en positif (bord à bord, écran du site rempli, texte net sur
  une zone calme, aucun objet vierge sans rôle) ; le relecteur relit chaque image seule et ne garde que ce qu'il note
  8 sur 10 ou plus.
- **Identité** : montrée en planche de marque complète, jamais en simple fiche. Jamais une planche incomplète : une
  image refusée est refaite avant d'être montrée. Sur fond sombre, le logo est toujours clair. **La planche de marque**
  (24 novembre 2026, accord écrit : « ajoute et scelle planche-de-marque-openai (une planche par logo choisi, … le logo
  puis la disposition, le texte de base mot pour mot sauf les six parties du métier et la phrase des données
  vérifiées) … ») : chaque logo choisi a sa planche, une seule image entière créée par le modèle d'images des logos, en
  qualité la plus haute, en 1536 × 2304, avec le logo fini joint d'abord, puis la disposition des essais ; le texte est
  celui des essais mot pour mot, sauf les six parties du métier (le nom, la ligne de la marque, l'émotion du carré, le
  type de site, les images de référence, les produits, retrouvés dans la fiche du client, jamais inventés), écrites par
  le modèle de texte le plus fort et contrôlées gratuitement, puis la phrase des données vérifiées : l'année en cours et
  le domaine vérifié avant le dessin, « disponible » ou « à vérifier » (« Adresse à choisir » si tout est pris), et
  « aucune personne visible » sans son accord. Le relecteur le plus fort, effort élevé, la relit en bandes ; le code
  compare le nom, l'année et le domaine lettre pour lettre ; **la phrase choisie sous le logo est reprise mot pour mot sur
  sa planche** (25 novembre 2026), toutes ses lignes, posée par le code dans la ligne de la marque après l'appel des
  valeurs, relue et comparée lettre pour lettre comme le nom, par ses seules lignes (jamais avec l'emplacement que le relecteur écrit), jamais prise pour un micro-texte ; cachée en partie par un objet de la scène, elle est jugée sur ses mots visibles, et seul un mot visible faux, déformé ou illisible fait refuser (accord écrit du 25 novembre 2026, après l'essai réel d'Écume) ; la reprise d'une planche part toujours, ses raisons dédoublonnées, les plus graves d'abord, dans une taille bornée ; **un signe parasite isolé hors des mots** (un accent, un trait, une barre ou un point égaré), qui ne change aucun mot, est une petite finition notée sans refus, et le code le retire de tout texte qu'il écrit dans la planche en vrai (accord écrit du 26 novembre 2026) ; un mot mal écrit, le nom, la phrase du logo, l'adresse et l'année font toujours refuser ; chaque planche est indépendante : une planche en erreur est signalée au Studio, jamais montrée au client, et les autres se font quand même ; **il ne juge pas les
  micro-textes décoratifs**, illisibles à
  taille normale (les lignes d'alphabet des spécimens de polices, le petit texte circulaire d'un badge, l'heure d'une
  barre d'état), mais tout texte lisible reste juste ; **seules les promesses mesurables ou les garanties font refuser**
  (gratuit, délai, montant, remboursement, chiffre, note, avis, nombre de clients), jamais un mot qualitatif (soigné,
  sélectionné, conseils, qualité), que le code écarte ; une note sous 8 qui ne tient qu'à eux ne compte pas ; repère, ses
  mots du 25 novembre 2026 devant deux planches de Racine : « C'est très bien », à « Ces deux planches te paraissent
  montrables à un client telles quelles ? » (`planche-de-marque.ts`) ; refusée, elle est refaite une fois, comptée au client, dans le prix annoncé (30 novembre 2026),
  avec ses raisons ; refusée deux fois, elle n'est pas montrée et SINA propose de la refaire, sur son budget, avec une carte ; avec moins de
  deux planches montrées, le choix attend. Elle est montrée seule, en entier, sans rien posé dessus, à agrandir et à
  télécharger, avec la case du domaine (revérifié au choix) ; SINA dit qu'elle est une présentation : la marque finie et
  le site gardent les vraies données. La marque finie, le site et les vraies publications gardent leurs règles (épreuves
  vrai-produit-du-client-joint et publication-incomprehensible). Détail : `docs/studio/PLANCHE-DE-MARQUE.md`.
  **La planche en vrai** (25 novembre 2026, ses mots : « une fois que le client à choisi sa planche sina doit lui refaire
  à l'identique mais cette fois ci en vrai sur son studio […] ça doit être à l'identique en visuel », puis « Oui lance la
  construction » ; réglage `sina.planche.envrai`, éteint par défaut, nouveaux projets seulement) : après le choix, chacune
  des 17 images de la planche choisie (trois publications, l'ouverture du site, le bandeau, le site sur ordinateur et sur
  téléphone, trois produits, l'emballage, six images de référence) est découpée dans ses cases fixes (empreinte vérifiée)
  et refaite à l'identique en haute définition par le modèle d'images des logos, en qualité haute, aux tailles des essais,
  à partir de son aperçu, avec la règle des essais mot pour mot plus une ligne qui dit l'élément ; le logo n'est joint que
  si l'inventaire (un appel au relecteur le plus fort, avant toute retouche) le voit dans la case ; sa photo du produit
  est jointe là où le produit se voit (« remplace le produit par celui de la photo jointe, garde la mise en scène à
  l'identique ») ; les formats larges ont des marges généreuses ; publications recadrées en 1080 × 1080, 1080 × 1350 et
  1080 × 1920, ouverture réduite en 1920 × 720, jamais rognée. Les petits textes illisibles de l'aperçu restent des traits sans mot lisible ; le nom et la phrase du logo, exacts, ne
  sont jamais une faute, où que le logo soit posé ; une coupe au bord fidèle à l'aperçu ne fait jamais refuser (accord
  écrit du 27 novembre 2026). Chaque image est relue face à son aperçu (textes comparés
  lettre pour lettre par le code, aucun logo ajouté, aucune personne sans accord, logo clair sur fond sombre, produit
  comparé, note de 8 au moins) ; une reprise, comptée au client, dans le prix annoncé (30 novembre 2026) ; refusée deux fois, l'aperçu agrandi garde sa case et
  SINA propose de la refaire, sur son budget, avec une carte. **Après le choix, la palette et les polices sont lues sur la planche choisie** (accord
  écrit du 26 novembre 2026, après l'essai réel d'Écume) : sous chaque pastille, le code écrit sur l'aperçu est gardé quand
  la couleur peinte en est proche (écart perceptuel de 10 au plus) et la pastille est peinte de ce code, sinon la médiane
  mesurée ; les codes et les légendes de la palette sont nets, à l'encre pleine de l'aperçu ; ces codes font foi (marque, site, onglet Marque) ; polices du catalogue du Studio : la planche en vrai garde le spécimen dans l'ordre de l'aperçu ; **la police des titres de la
  marque** (site, onglet Marque, charte) **est celle qui écrit les grandes phrases de la planche, et non la première nommée
  dans le spécimen** (accord écrit du 29 novembre 2026, après Havane et Mouture : le spécimen nommait Montserrat d'abord, les
  grandes phrases étaient en Playfair Display) ; une police nommée, au catalogue, de genre compatible avec le spécimen, n'est
  jamais remplacée ; absente du catalogue, ou démentie par le genre montré, la plus proche du spécimen, et c'est dit ; elles ne servent que dans leur spécimen : titres de blocs, libellés, codes, légendes et
  badge gardent la police de mise en page de l'aperçu ; rien ne s'ajoute qui ne soit pas sur l'aperçu, et un titre
  redessiné efface toute la zone de l'ancien ; les huit versions du logo, les favicons, l'avatar et le badge sont faits par
  le code ; **ni logo compact ni logo empilé, nulle part** (27 novembre 2026, ses mots : « En même temps logo Compact et logo empiler j'en veux plus sur la planche et nul part », puis son accord écrit) : retirés du texte envoyé pour la planche de marque (le reste mot pour mot), de la planche en vrai (huit versions réparties sur toute la rangée, sans vide, chacune avec sa légende), de l'onglet Marque et du zip, même pour un ancien projet ; seuls l'icône, le favicon et le badge sont refaits en haute définition ; le symbole de la marque est le symbole séparé du logo (jamais une lettre du nom avec un morceau de la phrase), sinon l'icône de l'aperçu, sinon le logo entier ; sans symbole séparable, l'icône, le favicon et le badge sont repris de leur case de l'aperçu ; l'inversé sur fond sombre est mesuré lisible (contraste), sinon repris de l'aperçu, sinon le logo entier en clair ; une version que le code rend identique au logo principal ou illisible (l'horizontal, les monochromes d'un logo à aplats) est reprise de sa case de l'aperçu, pour tout client (accord écrit du 27 novembre 2026) ; les monochromes d'un logo à aplats gardent ses creux, le nom lisible ; une
  image est jugée sur les textes de sa seule zone, jamais sur l'heure d'un téléphone ; dans l'onglet Marque, le site est
  une seule image, « Le site sur ordinateur et téléphone », et chaque image est découpée au plus juste de son contenu,
  montrée entière à sa vraie proportion ; l'assemblage se fait
  en 3072 × 4608, publications entières. Sans photo de son produit, les produits restent des images d'ambiance (« image
  d'ambiance, ce n'est pas ton produit »), jamais sur les emplacements produit ni posés comme son produit. Une fois la
  planche de marque faite, le mélange de deux identités n'est plus proposé. L'onglet Marque donne tout à télécharger
  (zip) et chaque code couleur à copier. Détail : `docs/studio/PLANCHE-EN-VRAI.md`.
- **Les angles marketing** (méthode retenue le 28 novembre 2026, ses mots : « Parfait donc incorpore cette façon de faire
  dans sina […] je veux aussi que le client puisse choisir de ne pas choisir d'angle marketing avant même de les faires et
  bien-sûr leur expliquer ce que veux dire angle marketing pour faire leur choix », puis son accord écrit : « Oui, remplace
  la partie Trois angles de CLAUDE.md par la méthode retenue du 28 novembre : ma définition de l'angle marketing, trois
  stratégies globales pour trois clientèles différentes, sans « sûr, émotion, audacieux » ni produit vedette par angle, et
  le client peut choisir de ne pas en faire. »). **Sa définition** : « Un angle marketing est une stratégie permettant de
  rendre une marque et son offre désirables auprès d'une typologie de clientèle précise, en s'appuyant sur ses envies, ses
  besoins, ses émotions, ses aspirations, ses frustrations et ses motivations d'achat. Les différents angles doivent
  chercher à séduire des clientèles différentes avec la même marque et la même offre commerciale. » Monoproduit : la
  réflexion porte sur son produit ; multiproduit : sur toute la marque ; services : sur son activité ; jamais un angle
  par produit. **Avant toute dépense**, SINA explique ce qu'est un angle marketing avec son activité à lui (jamais un
  exemple d'essai) et lui laisse le choix : ses trois angles (coût probable sur la carte) ou aucun ; sans angle, SINA
  continue avec sa marque seule, et il peut les demander plus tard. **S'il en fait** : trois stratégies globales pour
  trois clientèles différentes (clientèle, psychologie et motivation, pourquoi cette marque, émotion, positionnement,
  signature, accroche, un exemple de campagne), avec les conditions de la vérification ; ni « sûr, émotion, audacieux »
  imposés, ni produit vedette par angle ; il en choisit une et toute la suite (site, textes, publications, publicités,
  direction photo, e-mails) se construit autour. **La chaîne**, en quatre étapes : recherche (réglage figé, en
  arrière-plan, relue, jamais renvoyée, avec la fiche et les faits du client) ; vérification documentaire par un autre
  (confirmé, partiel, absent, non vérifiable, faux) ; création avec la demande créative du propriétaire mot pour mot, les
  faits et l'étude vérifiée, et aucune règle de plus ; vérification après coup par un autre modèle, qui note les
  conditions sans réécrire les accroches (aucun angle cadeau, aucun ordre au lecteur, rien d'inventé, aucune promesse
  sans preuve, aucun double sens, aucune personne sans photo ou accord, aucun faux témoignage, clientèle mixte quand la
  marque l'est). L'étude et les angles sont gardés et réutilisés ; on ne refait jamais la recherche. Détail :
  `docs/studio/METHODE-ANGLES-RETENUE.md` (branche `claude/chef-orchestre-sina`, puis recopiée ici avec la construction).
- **Site** : SINA le conçoit pour cette marque, pas en copier-coller, et il doit être bon du premier coup. Des
  sections à la hauteur des meilleurs sites ; de la variété d'un client à l'autre (menus, boutons) ; un signe pris sur
  le produit ou le métier. Ouverture en grande photo pleine avec le titre dessus ; jamais deux parties de même
  disposition à la suite ; aucun vide ; jamais une photo en doublon ; accueil d'au moins 8 sections, fiche produit
  d'au moins 7 ; une seule section « Produit vedette » par page, remplie avec les vraies données. Jamais une
  coordonnée, un avis ou un prix d'exemple. Le client ne lit jamais le mot « maquette ». Pour Shopify, pas de page de
  commande dans le thème.
- **Un site ne ressemble pas à un autre** (17 novembre 2026, devant les deux premiers sites de SINA : « sur les 2 premiers
  thèmes faits par SINA il y a déjà la moitié des sections qui sont identiques. J'appelle pas ça de la variété moi » ; « 4
  fois la même section entre les deux alors qu'on a une centaine de sections, et surtout elles ont la même disposition
  alors qu'il y a 2 ou 3 possibilités de placement ») : avec chaque site déjà monté, quel que soit le métier, l'accueil a
  au plus 2 pièces en commun, le site entier au plus un quart, et une pièce reprise prend toujours une autre disposition
  (`variete-sites.ts`). Comparé aux 12 derniers sites et aux 30 derniers du même métier. **Aucune porte de sortie** (« elle
  doit y arriver, on ne laisse pas de porte de sortie sinon elle va la prendre ») : ce qu'elle laisse, le Studio le
  remplace lui-même ; une conception qui ne tient pas la règle n'est jamais enregistrée.
- **Le fond blanc est toujours permis** (17 novembre 2026 : « La couleur blanche en fond est autorisée si jamais ») : un
  fond blanc pur n'est jamais refusé pour ressemblance ; quand aucun fond doux ne s'écarte assez des marques récentes,
  le Studio prend le blanc (`variete-marques.ts`).
- **Jamais de photo dans une arche ni une demi-lune** (16 novembre 2026, devant une page d'arrivée : « L'arrière plan en lune
  c'est pas beau je veux plus ça ») : le cadre en arche n'est plus proposé, plus permis, plus affiché (`sansArche`).
- **Jamais un bouton coupé** (17 novembre 2026, devant le site d'essai sur son téléphone : « Les boutons sont coupés en bas,
  jamais au grand jamais ») : un bouton, son bord et son ombre se voient en entier, sur téléphone comme sur ordinateur
  (`tests/bouton-a-ombre-jamais-coupe.test.ts`).
- **Photos** : les photos produit du client restent sur les emplacements produit ; l'ouverture est une scène créée
  avec son vrai produit. SINA n'invente jamais l'équipe ni les biens à vendre. Les réalisations d'artisans sont créées
  quand le client n'en a pas assez (règle maintenue le 14 novembre, « on verra plus tard si on change »). Boutique
  sans photos de produits (17 novembre 2026, à la question « SINA ne crée pas le site tant qu'elle n'a pas une vraie
  photo de chaque produit ? ») : « Ou alors elle lui dit qu'elle peux monter le site mais qu'elle devra importer ses
  photos par la suite. » SINA ne bloque donc pas : elle le dit avant la carte de dépense, n'invente jamais le produit
  (« Ta photo ici » tient sa place), et le site ne part en boutique qu'une fois ses photos importées.
- **Maquette du site sur la planche** : créée par OpenAI, belle, différente d'un client à l'autre, à l'identité de la
  planche, avec le bon logo (clair sur fond sombre). Sur la planche de marque (24 novembre 2026), elle fait partie de
  l'image entière : un ordinateur et un téléphone, le même site, au bloc prévu par la disposition ; une boutique pour un
  client qui vend des produits, un site de marque avec sa demande (devis, rendez-vous ou réservation) pour un client qui
  vend des prestations ; jamais le mot « maquette » écrit dessus. Les anciens projets gardent leur maquette sur un téléphone.
- **Publications** : chacune se comprend seule par quelqu'un qui ne connaît pas la marque, la première dit l'offre en
  clair, chacune porte le logo ; le niveau des meilleurs community managers avec Canva ; pour les vidéos, celui de CapCut.
  Toujours une vraie image. Les exemples montrés à un client sont très différents les uns des autres (couleur, sujet,
  cadrage, rôle). Une métaphore juste qui fait sourire lui plaît.
- **Publicités** : le Studio prépare et guide ; il n'engage aucune dépense de diffusion.
- **Vocabulaire du client** : ce qu'il corrige une fois vaut pour toujours ; ses textes sont repris mot pour mot.
- **Les vidéos se traitent en dernier.**

## Règles du produit

- « Découverte » n'est pas un forfait : un compte sans abonnement visite la démonstration et ne crée rien. Aucun appel
  à l'IA sans abonnement. Le compte administrateur suit son forfait comme un client.
- Interface et contenus en français et en anglais (`L("fr", "en")`, `src/lib/i18n-server.ts` ; dans le thème, chaque
  libellé a sa traduction).
- Les coordonnées saisies à la création d'un projet ne sont jamais redemandées ni effacées.
- **Aucune fonction qui oblige à attendre des semaines qu'une plateforme valide le Studio** (« Je veux aucune
  proposition qui doivent nous faire attendre des semaines pour que les plateformes valides de travailler avec nous »,
  15 novembre 2026). Ce qui en dépendrait se fait sans elle, ou ne se fait pas.
- **Les branchements aux plateformes (Meta, TikTok, Google, Pinterest) sont mis de côté** : « Je mettrai en place toute
  l'automatisation avec les autres plateformes mais pour l'instant c'est pas le cas donc on fait sans et on y met de
  côté » (15 novembre 2026). Tout se conçoit sans eux : SINA prépare, le client publie d'un geste.
- **Modifier en cliquant sur l'aperçu** : sur l'aperçu de son site, le client clique sur n'importe quel élément de
  n'importe quelle section (un titre, un texte, une photo, un bouton, un détail) et demande le changement à SINA.
  « ça c'est obligatoire et pour chaque détail des sections » (15 novembre 2026). L'ancien assistant savait désigner
  un élément. Depuis le lot 4, le clic désigne tout de suite dans l'onglet Boutique du site monté par SINA, et la
  demande part à SINA (`custom-theme-boutique.tsx`).
- **Pas de création gratuite** : l'idée « créer et voir gratuitement, payer pour publier » est refusée (« Pas envie
  de faire comme ça », 15 novembre 2026) ; la règle « aucun appel à l'IA sans abonnement » reste.
- **Le site d'un nouveau client est dessiné page par page, puis codé** (27 novembre 2026 : « créer des images du thème et toutes les pages
  et une fois validé, les coder » ; 23 décembre 2026 : « tous les nouveaux thèmes des clients seront montés grâce aux images et au
  codage »). Plus aucun thème préfait pour un nouveau client. Trois temps : l'accueil dessiné, il répond ; toutes ses autres pages
  dessinées, il répond ; le vrai site codé d'après ses dessins, vérifié, posé dans son onglet. Ce qui doit fonctionner (menus, achat,
  panier, devis, réservation, mentions) reste fait de pièces du Studio, celles du thème unique du 15 novembre 2026 (« Oui écris le »).
- **Les démonstrations** (douze, dont six à la sortie ; images et vidéos de présentation : « nous reviendrons sur ce sujet », 23 décembre
  2026) se font avec lui. En attendant, l'accueil public et la page de démonstration montrent encore les 15 thèmes : fraise, onde, rive,
  sillon, noctil, traverse, heuren, museau-club, souple, table-saison, atelier-nuance, parenthese, phase, maison-horizon, aplat. Un site
  déjà monté avec l'un d'eux continue de marcher ; ne pas les recomposer ni les simplifier.

## Travailler dans le dépôt

- Dépôt GitHub : `spacedevelopment01-max/Ecom-studio-ia` (avec cette casse).
- Avant chaque envoi : `npx tsc --noEmit` puis `npx vitest run` (mettre `NODE_OPTIONS=--max-old-space-size=8192`).
  Un test pour tout comportement modifié. **Le banc d'épreuves** (`tests/epreuves/catalogue.ts`, `npm run epreuves`) :
  chaque raté vu avec le propriétaire, avec son verdict mot pour mot ; une épreuve qui échoue bloque l'envoi ; un
  verdict ou ce qui est attendu ne se réécrit jamais (sceaux), on en ajoute, on n'en retire pas. Thème (`theme-base/`, `src/lib/theme/`) : skill **verifier-theme**.
- Messages d'enregistrement en français. **Aucun identifiant de modèle d'IA, aucune signature de co-auteur** dans les
  enregistrements, les demandes de fusion ou les fichiers.
- **Fusion** : seulement un lot prouvé (SINA l'a réussi seule avec la vraie IA, contrôles verts), et seulement après
  avoir demandé « Je fusionne ? » et reçu son oui.
- Repères : `src/app` (pages, API), `src/components/studio` (écrans), `worker/` (tâches de fond),
  `src/lib/syna-agent` (SINA), `src/lib/theme` et `theme-base/` (moteur des sites), `src/lib/ai` (appels à l'IA,
  comptage), `src/lib/billing.ts` et `plans.ts` (forfaits), `src/lib/social` et `social-v2` (réseaux),
  `scripts/syna-recette/` (studio privé d'essai).
