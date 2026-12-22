# Les meilleurs assistants, et ce que chaque métier attend de SINA

État au 22 décembre 2026, 12 h 35. Dépôt lu sans rien y modifier (`wt/reunion`, état `4e2f7b185`, et le travail en cours pas encore enregistré). Aucun appel payant, aucun essai avec la vraie IA.

**Comment lire ce rapport**

- Un numéro entre crochets renvoie à la page, dans la liste de la fin. La page a été ouverte et lue.
- **(résumé)** : la page a refusé de s'ouvrir ; je n'ai vu que ce qu'en dit le moteur de recherche.
- **(métier)** : savoir du métier, sans page à l'appui. À relire par quelqu'un du métier avant de s'y fier.
- Les paroles d'utilisateurs étrangers sont traduites.
- Les règles de droit sont traitées dans un autre rapport du même jour, `docs/studio/recherches-2026-12-22/regles.md`. Ici, je n'en garde que ce qui sert tous les jours.

**L'essentiel**

1. **Les meilleurs assistants lisent la vie du commerce ; SINA n'en reçoit que des miettes.** Ils voient les ventes, les demandes, les rendez-vous, les factures. Elle ne voit que les visites du site, le nombre de demandes et les chiffres de réseaux qu'il a importés. Presque tout le reste existe déjà dans le code, mais aucun outil ne le lui donne. C'est le plus grand écart, et le moins cher à combler.
2. **Le reproche numéro un, partout, c'est l'erreur dite avec assurance** : un chiffre faux, un « c'est fait » qui ne l'est pas, un menu qui n'existe pas. SINA est protégée sur le deuxième, pas sur les deux autres.
3. **Un conseil passe-partout peut faire du mal.** Dans une étude sur 640 petits commerces, l'assistant IA n'a rien changé en moyenne : environ 15 % de plus pour les meilleurs, environ 10 % de moins pour les plus fragiles [30][31]. Ce qui sépare les deux, ce sont des conseils faits pour leur cas. Or SINA n'a ni fiche par métier, ni calcul de prix.
4. **Les métiers de service sont moins bien servis que les boutiques.** Sur un site créé par SINA, on ne réserve pas un vrai créneau, même quand le client a déjà un agenda en ligne. Et pour la mise en ligne, le cahier de SINA ne parle que de Shopify.
5. **Les dix améliorations de la partie D n'ajoutent ni service payant ni attente d'une plateforme.** La plupart branchent ce qui est déjà construit.

---

## A. Ce que les meilleurs font mieux que nous

Du plus utile au moins utile pour un vrai client.

**1. Ils partent des vrais chiffres du commerce.**
- Eux : l'assistant de Shopify est fait pour comparer hier au même jour de la semaine d'avant, trouver le stock qui dort et proposer trois actions pour trente jours [4]. Celui de Square donne chaque jour les ventes et prévient d'un produit qui va manquer [11]. Celui de Lightspeed, devant un stock bas, prépare le bon de commande [13].
- La preuve que ça compte : sur environ mille petits patrons rencontrés, deux demandes sur trois servaient à faire tourner l'affaire ; hors publicité, le premier usage était les tableaux de chiffres [22].
- Chez nous : le code sait compter les commandes, les demandes et les visites, chacune avec sa source (`src/lib/suivi/mesures.ts`), et tenir devis, factures et marges (`src/lib/gestion/`). Aucun outil ne donne les ventes ni la gestion à SINA. À « combien j'ai vendu cette semaine ? », elle ne peut pas répondre.

**2. Ils préparent les papiers avec les prix du patron.**
- Eux : dans le bâtiment, l'artisan décrit ses travaux à voix haute ; le devis sort de son historique et de sa propre liste de prix [16].
- La preuve : 13 h 21 de papiers par semaine en moyenne dans les petites entreprises du bâtiment, et 38 % ont eu un paiement bloqué récemment [27].
- Chez nous : l'onglet Gestion sait tout faire à la main. SINA ne peut ni le lire, ni y écrire un brouillon.

**3. Ils viennent les premiers, avec une raison et un geste tout prêt.**
- Eux : cinq conseils au plus chez Shopify ; chacun ouvre une liste de choses à faire et montre les pages dont il vient. On l'écarte d'un clic, on peut dire pourquoi, et la suite en tient compte [1]. Chez Square, un patron de quatre cafés reçoit chaque matin le résumé de la veille [11].
- La preuve : le nombre de marchands qui se servent chaque jour de l'assistant de Shopify a été multiplié par 3,6 en un an [3] (chiffre de l'éditeur).
- Chez nous : SINA voit une fête qui approche ou un prix périmé, mais seulement quand le client lui écrit. Le message du matin ne part que les jours où il y a une publication à poster (`calendar.ts`, `remindDue`). Son accueil quand il revient est écrit, mais éteint (`sina.retour`).

**4. Ils prennent de vrais rendez-vous, et font revenir les habitués.**
- Eux : en France, coiffeurs et instituts ont déjà un agenda en ligne où la cliente choisit son créneau [17]. Square retrouve les habitués qu'on n'a pas vus du mois et propose une campagne pour les faire revenir [11].
- Chez nous : le formulaire d'un site créé par SINA envoie une demande, et le dit honnêtement. Le moteur de vrais créneaux existe, mais il ne reconnaît que trois thèmes tout faits (`src/lib/rendez-vous.ts`, `rdvSection`). Les outils de rendez-vous de SINA (`bookings.*`) ne marchent donc pas sur les sites qu'elle crée. Le lien de l'agenda que le client a déjà (`bookingUrl`) est gardé dans sa fiche, mais aucun fichier de `custom-theme/` ne le lit. Le carnet de clients est écrit, mais éteint (`suivi.carnet`).

**5. Ils montrent d'où vient le conseil.**
- Eux : chaque conseil de Shopify donne ses sources ; un changement de page déjà essayé porte la mention « testé » [1].
- La preuve : « montre-moi ton calcul », demande un patron à qui l'IA sort un prix [22]. 67 % des petits patrons américains vérifient ce que l'IA leur rend [24].
- Chez nous : SINA cite ses pages pour le droit et pour Internet. Pour un prix, non : dans une conversation jouée, elle a jugé un tarif « pas trop cher » sans demander ce que la pièce coûte à fabriquer.

**6. Ils font plusieurs choses d'une seule demande.**
- Eux : Canva crée plusieurs formats d'un coup, tous modifiables, et travaille ordinateur éteint [14]. Lightspeed montre un aperçu, attend l'accord et garde un journal [13].
- Chez nous : à égalité pour les changements groupés (`studio.apply`, une seule carte, retour en arrière). Le prestataire, jusqu'ici oublié, est en train d'être rattrapé : `partout.ts`, en cours d'écriture, retrouve aussi ses prix, son nom, son téléphone et son adresse.

**7. On leur parle debout, les mains prises.**
- Eux : la voix sur chaque écran du téléphone [2].
- Chez nous : rien à construire. Le micro du clavier du téléphone suffit ; SINA doit seulement le dire à un artisan ou à une coiffeuse.

**Vu, et laissé de côté** : l'assistant sur la montre, la vendeuse automatique dans la boutique, les achats passés tout seuls. Rien de cela ne servirait chaque semaine à ces clients.

**Là où SINA est déjà devant**

- Une seule interlocutrice pour la marque, le site, les publications et les publicités. 43 % des petits patrons américains paieraient plus cher pour un seul outil qui fait tout bien [24].
- Le prix annoncé avant chaque création, et rien ne part sans un clic.
- « C'est fait » seulement quand le Studio le prouve.
- Elle ose contredire. Onze assistants testés donnent raison aux gens 49 % plus souvent qu'un humain (résumé) [32].
- Elle retient ses mots pour toujours, et tout peut s'annuler.
- Le bouton pour renoncer à un achat est posé sur ses boutiques. Shopify n'en donne pas de tout prêt : il renvoie à ses réglages de retour [10].

---

## B. Les reproches des utilisateurs, et si SINA y est exposée

| Le reproche | La preuve | SINA y est-elle exposée ? | Le garde-fou |
|---|---|---|---|
| **« Ses chiffres sont faux, et elle les dit avec assurance. »** | Essai de l'assistant de Shopify : 3 sur 10 pour les chiffres, une hausse annoncée alors que ça baissait [5]. Chez Square : « il ne manque plus que l'exactitude » [12]. | **Oui.** Rien ne relit un chiffre écrit dans une réponse ordinaire. Le contrôle existe, mais pour le point du mois seulement (`nombresInventes`). | Un chiffre de vente vient du code, avec sa période et sa source. Sinon, elle dit qu'elle ne peut pas le lire. |
| **« Des conseils passe-partout. »** | « Pas adapté à mon entreprise » : 27 % de 350 petits patrons [23]. Étude du Kenya [30]. | **Oui.** Ni fiche par métier, ni calcul de coût. | Partie C ; partie D, points 1 et 8. |
| **« Elle m'envoie vers un menu qui n'existe pas. »** | Wix, 2 décembre 2026 : l'assistante « me répète de me servir d'un menu déroulant qui n'existe pas » [19]. | **Oui.** Le guide de la fiche Google donne les boutons en anglais (« Read reviews », « Get more reviews ») à des clients dont l'écran est en français. | Les mots français, relevés chez Google : « Petites corrections », partie D. |
| **« Elle dit que c'est fait, et ce n'est pas fait. »** | Wix, 4 décembre 2026 : « l'IA a dit que c'était terminé, mais ce ne l'était pas » [19]. | Non : elle ne le dit qu'avec un résultat qui le prouve. | À garder. |
| **« Elle change plus que ce que j'ai demandé. »** | Wix, 13 décembre 2026 : couleurs et mise en page changées, des heures à réparer [18]. | Non : « Change cet élément-là, rien d'autre », et tout s'annule. | À garder. |
| **« On me l'impose, je ne peux pas l'éteindre. »** | Comptabilité QuickBooks [15], Wix [18], Shopify [9]. | Peu : elle se tait tant qu'il n'écrit pas. Le risque viendra le jour où elle parlera la première. | « Pas maintenant » et « moins souvent », dès le premier jour. |
| **« Impossible d'avoir un humain. »** | Wix, plusieurs avis de décembre 2026 [18][19]. | **En partie.** La page Contact promet une réponse à chaque message, mais SINA ne la connaît pas. | Une ligne dans son mandat. |
| **« Je ne sais pas ce que ça va me coûter. »** | Renouvellements et remboursements refusés [19][20]. | Peu : prix probable avant chaque création. Le risque est la lassitude : chez des informaticiens, 93 % des demandes d'accord sont acceptées, et on finit par ne plus les lire [38]. | Grouper les petites créations dans une seule carte. |
| **« Il faut trop lire. »** | « Une réponse plus longue n'était pas une meilleure réponse » [33]. | Un peu : certaines réponses jouées font cinq à six paragraphes. | La réponse d'abord, la suite sur demande. |
| **« Elle s'arrête de chercher trop tôt. »** | L'assistant de Shopify l'a reconnu lui-même [6][7]. | Un peu : deux recherches au plus par question posée. | Dire ce qu'elle a regardé, et ce qu'elle n'a pas pu vérifier. |
| **« Elle oublie mes consignes, elle repasse à l'anglais. »** | Shopify : mots interdits réutilisés, textes remis en anglais [8]. | Non, sauf les mots anglais du guide Google. | Le même que plus haut. |
| **« On voit que c'est fait par une IA. »** | 601 Américains : 53 % achèteraient moins à une marque qui s'en sert pour ses publications ; 64 % lui feraient moins confiance si le produit est mal montré [21]. | Peu pour les produits : vraies photos. **Oui** pour les chantiers créés (voir `regles.md`, écart 2). | Une image créée montre une ambiance, jamais une preuve. |

**Comment lui parler : ce que disent les études.** Elles sont souvent petites ; ce sont des tendances, pas des lois.

- **La réponse d'abord**, en paragraphes de deux ou trois phrases, le reste s'il le demande ; dire tout de suite ce qu'on ne sait pas faire [33] (9 personnes). Une explication de longueur moyenne aide mieux à repérer une erreur qu'une courte ou une longue [34] (24 personnes).
- **Une question à la fois**, en groupant seulement ce qui va ensemble [35]. SINA le fait déjà.
- **Une question de précision plaît, mais elle endort** : on vérifie moins ce qui suit [36] (180 personnes). Mieux vaut redire en une phrase ce qu'on a compris.
- **Demander un accord seulement pour ce qui coûte ou ne se rattrape pas.** Dire la conséquence, écrire l'action sur le bouton, et préférer un bon retour en arrière à un « es-tu sûr ? » [37].
- **Une mauvaise nouvelle se dit franchement** (résumé) [40], avec l'explication : l'excuse creuse est la moins aimée [39] (162 personnes).
- **Prendre les devants à la fin d'une étape, jamais au milieu** : 52 % des propositions suivies à la fin d'un travail, 62 % écartées quand il venait d'en refuser une [41] (une quinzaine d'informaticiens). Une aide non demandée peut être vécue comme une menace [42] (plus de 1 300 personnes) : on propose, on ne reproche pas.

---

## C. Une fiche par métier

**À quoi elles servent.** Le Studio connaît déjà ces métiers pour faire un site ou des publications (`docs/sina-savoir/theme-services-*.md`, `publications-modeles-*.md`). Ces cahiers ne vont qu'aux rédacteurs du site et des publications. SINA, elle, n'a rien sur la vie de tous les jours : l'argent, les clients, les dates, les papiers. C'est ce que ces fiches apportent, sans répéter le reste.

**Comment elles se branchent.** La ligne « Reconnue à » reprend le « quand : mots … » déjà lu par `src/lib/syna-agent/faits-a-montrer.ts` (l'étoile veut dire « le début d'un mot »). Un client peut avoir deux fiches : un restaurant qui vend ses bocaux. Ces mots ont été essayés, avec la même règle que le code, sur vingt-neuf offres inventées : chacune tombe dans la bonne fiche, ou dans la fiche commune quand aucune ne convient.

### C0. Ce qui vaut pour tous

- **Ce qu'ils demandent d'abord** : trouver des clients et être vus, bien avant les papiers [26] ; tenir la charge mentale (42 %) et les formalités (37 %), ne plus décider seuls (17 %), fixer un prix (13 %) [25]. Pour la rentrée 2026 : garder de l'argent en caisse (45 %), les nouvelles obligations (42 %), relancer l'activité (40 %) [29].
- **Les erreurs qui coûtent à tout le monde**
  - Un prix posé sans compter son temps. Près de la moitié des patrons de très petites entreprises se versent moins que le Smic [28].
  - Baisser ses prix ou payer de la publicité parce que ça va mal, sans savoir pourquoi ça va mal [30].
  - Confondre l'argent encaissé et l'argent gagné [51].
  - Laisser dormir une demande, un devis, un avis.
  - Lancer une campagne pour ce qu'on ne pourra pas fabriquer ou servir (métier).
- **Le calcul du prix, le même partout** (métier) : ce que coûte une vente (matières ou achat, emballage, envoi, commission, cotisations), plus le temps passé au prix de l'heure voulu, plus une part des charges fixes. En dessous, il travaille pour rien. `src/lib/gestion/marges.ts` fait déjà ce calcul, mais le temps de travail n'y a pas sa case : l'écran dit de le mettre dans « autres coûts ».
- **Les papiers d'une micro-entreprise** : 31 janvier, 30 avril, 31 juillet, 31 octobre pour déclarer ses ventes ; 15 décembre pour la cotisation foncière [49].
- **Le bon moment pour demander**
  - Ses coûts : quand il doute d'un prix ou veut une promotion, pas au premier échange.
  - Ce qu'il peut fournir : avant toute campagne.
  - Un avis, une photo : à la fin de la vente ou du chantier, quand c'est frais.

### C1. Boutique en ligne

Reconnue à : toutes les boutiques (« produits »). Les fiches suivantes s'y ajoutent.

- **Ce qu'il demande** (métier, et les questions types de [4])
  1. « Pourquoi je vends moins ? »
  2. « Je fais une promotion ? »
  3. « Ajoute ce produit, réécris cette fiche. »
  4. « Je mets quoi en avant cette semaine ? »
  5. « Ce client veut renvoyer : je réponds quoi ? »
- **Les erreurs qui coûtent cher**
  - Des frais découverts à la fin : 40 % de ceux qui abandonnent leur panier le citent ; livraison trop lente, 20 % ; compte obligatoire, 18 % ; retours peu clairs, 13 % [48] (acheteurs américains).
  - Une remise sur tout, sans savoir ce qui reste après l'envoi et la commission (métier).
  - De la publicité pour un article presque épuisé (métier).
  - Une livraison promise sans marge avant une fête (métier).
- **Ses dates 2027** [49] : soldes d'hiver dès le 6 janvier ; Saint-Valentin ; grands-mères, 7 mars ; Pâques, 28 mars ; mères, 30 mai ; pères, 20 juin ; rentrée ; vendredi noir, 26 novembre ; Noël. Le dernier jour d'envoi avant Noël se demande chaque année au transporteur. Janvier : retours et échanges.
- **Ses mots** : panier moyen, panier abandonné, frais de port, point relais, rupture, réassort, précommande, échange, remboursement. Dire « sur cent visiteurs, combien achètent » plutôt qu'un terme technique.
- **À lui demander**
  - Quand il touche à un prix : « Tout compris, cette vente te coûte combien : l'achat ou les matières, l'emballage, l'envoi, la commission ? »
  - Avant une mise en avant : « Combien t'en reste-t-il, et en combien de temps peux-tu en ravoir ? »
  - Quand ça baisse : « Qu'est-ce qui a changé : un prix, une photo, la livraison ? »
  - En novembre : « Jusqu'à quel jour promets-tu une livraison avant Noël ? »
- **Le chiffre à suivre** : ce qui lui reste sur chaque commande.

### C2. Artisanat d'art, créateur

Reconnue à : mots atelier, fait main, faits main, à la main, sur mesure, créateur, créatrice, céram*, poterie, bijou, ébénist*, verrier, tissage, maroquin*, savon, bougie. Pas « artisan » seul : il désigne aussi le plombier.

- **Ce qu'il demande** (métier)
  1. « Mon prix est-il trop cher ? »
  2. « Ce marché vaut-il le coup ? »
  3. « Comment prendre mes pièces en photo ? »
  4. « On me demande une pièce sur mesure. »
  5. « Quoi préparer pour Noël, et quand commencer ? »
- **Les erreurs qui coûtent cher**
  - Ne pas faire payer son temps. Étude nationale de 2016 : 7 % des ateliers comptent entièrement leur temps de recherche et de mise au point dans leurs prix, 55 % pas du tout ; 60 % gagnaient moins de 1 000 € par mois [52].
  - Juger un marché à la recette. Exemple : avec 235 € de frais, il faut vendre environ 455 € pour ne rien perdre, et 1 210 € pour se payer 15 € de l'heure pendant 26 heures [51].
  - Candidater trop tard aux marchés de Noël : le dossier se prépare dès janvier [50].
  - Accepter du sur-mesure sans acompte, sans croquis accepté, sans date (métier).
- **Ses dates 2027** [49] : la mise en ligne se fait quatre à six semaines avant la fête, plus le temps de fabriquer. Début janvier pour la Saint-Valentin ; fin janvier pour les grands-mères ; mi-avril pour les mères ; début mai pour les pères ; fin octobre pour Noël. Journées des métiers d'art, du 30 mars au 4 avril : candidature avant le 31 janvier, à vérifier.
- **Ses mots** : pièce unique, petite série, fournée, séchage, commande, dépôt-vente, stand, commission. « Fait main » seulement si c'est vrai.
- **À lui demander**
  - Quand il doute de son prix : « Combien de temps pour une pièce, ratés compris ? Et combien de matières ? »
  - Avant une fête : « Combien peux-tu en fabriquer d'ici là ? »
  - En janvier : « Quels marchés cette année ? Je note les dates de dossier. »
  - Au premier sur-mesure : « Quel acompte, quel délai, et que se passe-t-il si la personne change d'avis ? »
- **Le chiffre à suivre** : ce qu'il gagne par heure de travail.

### C3. Alimentaire

Reconnue à : mots épicerie, confiture, miel, chocolat, confiserie, biscuit*, gâteau, pâtiss*, boulang*, fromag*, charcut*, conserve, sauce, épice, huile d'olive, huilerie, café, thé, infusion, boisson, bière, vin, traiteur, aliment*.

- **Ce qu'il demande** (métier)
  1. « Qu'est-ce que je dois écrire sur l'étiquette et sur la fiche ? »
  2. « Je peux envoyer ça, même en été ? »
  3. « Prends les précommandes pour les fêtes. »
  4. « Un magasin veut vendre mes produits : à quel prix ? »
  5. « Que faire de ce qui approche de sa date ? »
- **Les erreurs qui coûtent cher**
  - Une fiche en ligne sans composition, allergènes ni poids : tout doit être su avant l'achat ; seule la date limite peut attendre la livraison (résumé) [53].
  - Promettre un effet sur la santé (métier, et contrôlé).
  - Vendre aux magasins au prix des particuliers : le magasin doit gagner sa part, et lui garder la sienne (métier).
  - Des précommandes sans nombre maximum ni date de fin (métier).
  - Du frais ou du fragile envoyé la veille d'un week-end (métier).
- **Ses dates** (métier) : galette en janvier, Chandeleur, Saint-Valentin, Pâques, fortes chaleurs (envois à suspendre), récoltes, cadeaux d'entreprise à proposer dès septembre, précommandes de Noël ouvertes début novembre.
- **Ses mots** : allergènes, composition, poids net, prix au kilo, « à consommer jusqu'au » (sécurité), « à consommer de préférence avant » (goût), origine, revendeur, retrait sur place.
- **À lui demander**
  - Pour chaque fiche : « Combien de temps se garde-t-il, avant et après ouverture ? Quels allergènes, traces comprises ? »
  - Avant l'été : « Qu'est-ce qui voyage mal quand il fait chaud ? »
  - Avant une fête : « Combien de commandes peux-tu tenir par jour, et quand fermes-tu ? »
  - Quand un magasin l'appelle : « Combien te coûte-t-il, et à quel prix le vends-tu déjà ? »
- **Le chiffre à suivre** : ce qui est jeté ou invendu chaque semaine.

### C4. Mode

Reconnue à : mots vêtement, robe, chemise, pantalon, manteau, prêt-à-porter, lingerie, maillot, chaussure, sac, chapeau, foulard, mode.

- **Ce qu'il demande** (métier)
  1. « Quelle taille conseiller ? »
  2. « Comment montrer la pièce sans mannequin ? »
  3. « Combien en commander par taille ? »
  4. « Quand sortir ma collection ? »
  5. « J'ai trop de retours. »
- **Les erreurs qui coûtent cher**
  - Des tailles sans mesures : en France, 18 % des vêtements et 14 % des chaussures achetés en ligne sont renvoyés, d'abord pour la taille, la coupe ou une photo trompeuse [54].
  - Des frais de retour découverts après coup : le dire avant (métier).
  - Trop de modèles et de couleurs au départ : l'argent dort dans le stock (métier).
  - Des remises trop fréquentes : les clientes apprennent à attendre (métier).
- **Ses dates** (métier) : l'été se montre dès mars, l'hiver dès la fin d'août ; mariages et cérémonies d'avril à septembre ; soldes ; échanges de janvier après les cadeaux.
- **Ses mots** : coupe, tombé, matière, doublure, mesures à plat, « taille petit », « taille grand », échange, fin de série, réassort.
- **À lui demander**
  - Pour chaque fiche : « Les mesures à plat de chaque taille ? Taille-t-il petit, normal ou grand ? »
  - À chaque retour : « La raison, avec les mots de la cliente ? »
  - Avant de commander : « Quelles tailles partent en premier, lesquelles te restent ? »
  - Avant des soldes : « Combien de pièces par taille, et combien les as-tu payées ? »
- **Le chiffre à suivre** : les retours sur cent commandes, et leur raison.

### C5. Coiffure et beauté

Reconnue à : mots coiff*, barbier, institut, esthéti*, ongle, onglerie, manucure, épilation, maquill*, cils, massage, spa.

- **Ce qu'il demande** (métier)
  1. « Remplis mes jours creux. »
  2. « Des gens ne viennent pas à leur rendez-vous. »
  3. « Je peux augmenter ? Comment je l'annonce ? »
  4. « Fais revenir celles que je ne vois plus. »
  5. « Réponds à cet avis. »
- **Les erreurs qui coûtent cher**
  - Pas de rappel avant le rendez-vous. Dans la santé, les études de synthèse montrent que les rappels font baisser les absences (résumé) [55].
  - Attendre trop pour augmenter : en 2023, ce sont les hausses de tarif qui ont compensé la baisse des visites dans les salons [57].
  - Une remise sur tout pour remplir, au lieu d'un créneau et d'une prestation précis (métier).
  - Un prix unique alors qu'il dépend de la longueur (métier).
  - Le visage d'une cliente publié sans accord écrit.
- **Ses dates** (métier) : les jours juste avant Noël sont les plus pleins, donc ouvrir les rendez-vous dès novembre ; mariages de mai à septembre, avec un essai environ un mois avant ; cartes cadeaux pour les mères et Noël ; épilation et soins avant l'été ; creux en janvier, en février et à la mi-août.
- **Ses mots** : prestation, créneau, creux, rendez-vous manqué, fiche cliente, forfait, balayage, pose, retouche, revente (les produits vendus au salon), carte cadeau.
- **À lui demander**
  - Avant son site : « As-tu déjà un agenda en ligne ? Donne-moi son lien. »
  - Avant toute publication : « Quels jours, quelles heures sont vides ? »
  - Quand il parle d'absences : « Combien par semaine, et que fais-tu dans ce cas ? »
  - Pour les relances : « Combien de temps passe entre deux visites, pour chaque prestation ? »
  - Une fois par an : « Depuis quand tes prix n'ont pas bougé ? Et ton loyer, tes produits ? »
- **Le chiffre à suivre** : les heures vides de la semaine. Repère national pour 2024 : 43 € par visite, six visites par jour et par personne [56].

### C6. Restaurant, café

Reconnue à : mots restaurant, bistrot, brasserie, pizzeria, crêperie, salon de thé, cantine, bar, traiteur, plats à emporter.

- **Ce qu'il demande** (métier)
  1. « Change mon plat du jour, ma carte, mes horaires. »
  2. « Tout augmente : je monte quels prix ? »
  3. « Réponds à ce mauvais avis. »
  4. « Remplis mon mardi soir, trouve-moi des groupes. »
  5. « Des tables réservées ne viennent pas. »
- **Les erreurs qui coûtent cher**
  - Une carte sans coût par plat. Cas réel : un menu à 28 € revenait à 51 % de son prix en ingrédients, pour 30 % visés ; 44 % des clients du menu prenaient justement les deux plats chers. Sur toute la carte, 98 000 € de trop par an [58].
  - Monter tous les prix pareil, au lieu de revoir les deux ou trois plats qui coûtent trop (métier).
  - Des horaires faux un jour férié (métier).
  - Demander la carte bancaire à toutes les tables : 59 % des Français disent que ça peut les dissuader de venir [59]. La garder pour les grandes tables.
  - Un plat sans ses allergènes : voir `regles.md`.
- **Ses dates** (métier) : galette, Chandeleur, Saint-Valentin (le lendemain est creux), fête des mères, terrasse dès avril, 21 juin, août ouvert ou fermé, repas de fin d'année à proposer dès septembre, réveillons.
- **Ses mots** : couvert, service, coût des ingrédients, formule, ardoise, suggestion, privatisation, complet, table absente.
- **À lui demander**
  - Quand il parle de prix : « Tes cinq plats les plus vendus : combien te coûtent leurs ingrédients ? »
  - Dix jours avant un jour férié : « Ouvert ou fermé ? À quelles heures ? »
  - Avant une soirée : « Combien de couverts, quel menu, quel prix, jusqu'à quand réserver, et par où ? »
  - Devant un mauvais avis : « Que s'est-il passé ce soir-là, de ton côté ? »
- **Le chiffre à suivre** : la part des ingrédients dans le prix de chaque plat. À l'automne 2026, 84 % des professionnels citent les coûts comme difficulté, 44 % le manque de clients [60].

### C7. Artisan du bâtiment, dépannage

Reconnue à : mots plomb*, électric*, maçon*, menuis*, couvreur, toiture, peintre en bâtiment, plaqu*, carrel*, chauffag*, climatis*, serrur*, paysag*, rénovation, isolation, façade, dépann*.

- **Ce qu'il demande** (métier)
  1. « Fais-moi ce devis. »
  2. « Il ne répond pas. » « Il ne m'a pas payé. »
  3. « Trouve-moi des chantiers pour le mois prochain. »
  4. « Mets ce chantier sur mon site. »
  5. « Mon client demande s'il a droit à une aide. »
- **Les erreurs qui coûtent cher**
  - Envoyer un devis et ne plus en parler. Un appel de courtoisie quelques jours après, un second ensuite ; en cas de refus, demander la raison [62]. À l'été 2025, en Île-de-France, 60 % des artisans faisaient moins de devis et 56 % en signaient une moindre part [61].
  - Des travaux en plus acceptés à l'oral : sans écrit accepté avant, avec son prix, le client peut refuser de payer [64].
  - Une somme demandée d'avance sans écrire « acompte » : face à un particulier, elle passe pour des arrhes, et le client peut renoncer en les perdant [64].
  - Pas de réception signée : c'est elle qui rend le solde dû et fait partir les garanties [64].
  - Promettre une aide. MaPrimeRénov' ne financera plus que les rénovations globales, selon l'annonce du 9 décembre 2026 ; les travaux isolés passeront par les certificats d'économies d'énergie [65]. Au 1er janvier 2027, l'entreprise qui facture des travaux aidés et sous-traite doit avoir elle-même la qualification [66].
- **Ses dates** (métier) : entretien du chauffage dès septembre ; devis de toiture et de façade en hiver ; extérieurs dès février ; climatisation avant juin ; délais à annoncer pour août et la fin d'année.
- **Ses mots** : devis, acompte, paiement en cours de chantier, fourniture et pose, métré, déplacement, avenant (les travaux en plus, écrits), réception, réserves, assurance décennale, reste à payer.
- **À lui demander**
  - Devant une demande : « Quelle ville, quelle surface, quel accès, quelle urgence ? As-tu des photos ? »
  - Au premier devis : « Ton taux horaire, ton déplacement, ton minimum pour te déplacer ? Et l'évacuation, les petites fournitures ? »
  - Une semaine après un devis : « Il a répondu ? Je t'écris le message ? »
  - À la fin d'un chantier : « Des photos avant et après ? Il est content ? C'est le moment de demander l'avis. »
  - Chaque mois : « Quelle est ta prochaine semaine libre ? »
- **Le chiffre à suivre** : les devis signés sur dix envoyés, et l'argent en retard. 64 % des artisans expliquent des refus par le manque d'argent du client [63] : proposer un paiement en plusieurs fois, ou des travaux en deux temps.

### C8. Agence immobilière

Reconnue à : mots immobili*, mandataire, gestion locative, transaction.

- **Ce qu'il demande** (métier)
  1. « Écris l'annonce de ce bien. »
  2. « Aide-moi à trouver des vendeurs. »
  3. « Le vendeur s'impatiente : je lui dis quoi ? »
  4. « Comment lui faire accepter une baisse ? »
  5. « Marque-le vendu, mets le nouveau en avant. »
- **Les erreurs qui coûtent cher**
  - Le silence après la signature. Près d'un vendeur sur cinq parle d'un mandat qui n'a rien donné : « une fois qu'ils ont le mandat, il n'y a plus personne ». Une mauvaise expérience est citée cinq fois plus que le prix [67].
  - Estimer trop haut pour obtenir le mandat (métier) : six vendeurs sur dix ont dû baisser leur prix [68].
  - Ne pas demander d'avis. Parmi les agences qui y travaillent, 55 % les classent dans ce qui leur apporte le plus de mandats, contre 31 % pour les sites d'annonces (un ressenti, pas un décompte) [69].
  - Appeler des particuliers sans leur accord : interdit depuis le 11 août 2026, et le contrat signé ne vaut rien [72].
  - Une annonce incomplète : voir `regles.md`.
- **Ses dates** : le printemps est la saison la plus vive [70], donc préparer en janvier et mettre en vente en février ou mars (résumé) [71] ; seconde période à la rentrée (métier). Une vente prend 96 jours en moyenne au début de 2026 [70]. Le calcul de l'étiquette énergie change au 1er janvier 2027 (`regles.md`).
- **Ses mots** : mandat simple, mandat exclusif, estimation, vendeur, acquéreur, visite, offre, compromis, honoraires, étiquette énergie, charges.
- **À lui demander**
  - Chaque semaine, pour chaque bien : « Combien d'appels, de visites, et qu'ont dit les visiteurs ? » SINA écrit alors le compte rendu au vendeur.
  - À l'entrée d'un bien : « Pourquoi vend-il, et pour quand ? » 65 % des ventes sont subies : succession, séparation, changement de vie [68].
  - Après une vente : « As-tu demandé l'avis du vendeur et de l'acheteur ? »
  - Avant de payer de la publicité : « Combien de rendez-vous avec un vendeur ce mois-ci, et d'où venaient-ils ? » 28 % des professionnels ne mesurent rien [69].
- **Le chiffre à suivre** : les visites par bien, et les vendeurs qui ont eu des nouvelles cette semaine.

### C9. Coach, thérapeute

Reconnue à : mots coach, thérapeut*, sophrolog*, naturopath*, hypno*, psycho*, réflexolog*, yoga, méditation, accompagnement.

- **Ce qu'il demande** (métier)
  1. « Comment trouver mes premiers clients ? »
  2. « Combien je facture ? Je fais des forfaits ? »
  3. « Qu'est-ce que j'ai le droit de dire ? »
  4. « On m'annule au dernier moment. »
  5. « De quoi parler dans mes publications ? »
- **Les erreurs qui coûtent cher**
  - Des prix absents, pas de note au-delà de 25 €, des clauses abusives : 80 % des 165 coachs contrôlés étaient en faute. Environ un sur cinq trompait sur son titre ou promettait de soigner [73].
  - Vendre « une séance » au lieu de la situation où l'on se reconnaît et du premier pas (métier).
  - Un petit prix de lancement sans date de fin (métier).
  - Pas de règle d'annulation écrite (métier).
- **Ses dates** (métier) : janvier et septembre ; examens en mai et juin ; semaines avant les fêtes.
- **Ses mots** : séance, premier échange, accompagnement, à distance, cabinet, annulation. Toujours : « ne remplace pas un avis médical ».
- **À lui demander**
  - Pour ses textes : « Avec quels mots les gens te disent-ils ce qui ne va pas ? »
  - Pour son site : « Que se passe-t-il à la première séance, minute par minute ? »
  - Pour son prix : « Combien de séances par semaine peux-tu faire sans t'épuiser, et combien de temps passes-tu autour ? »
  - Avant d'ouvrir les rendez-vous : « Ta règle si on annule la veille ? As-tu déjà un agenda en ligne ? »
- **Le chiffre à suivre** : combien reviennent après la première séance. Repère : 60 € pour une heure, au milieu des prix affichés (résumé) [74]. La concurrence est forte : plus de 65 000 établissements au 1er septembre 2026 [74].

### C10. Réparateur : vélo, téléphone, appareils, garage

Reconnue à : mots répar*, mécanic*, garage, carrosserie, cordonn*, horlog*. Pas « vélo » ni « téléphone » seuls : une boutique peut en vendre. Le dépannage à domicile relève aussi de la fiche du bâtiment.

- **Ce qu'il demande** (métier)
  1. « Affiche mes tarifs. »
  2. « On m'appelle sans arrêt pour savoir si c'est prêt. »
  3. « Explique au client si ça vaut le coup de réparer. »
  4. « Remplis mes mois creux. »
  5. « Un client conteste la facture. »
- **Les erreurs qui coûtent cher**
  - Réparer sans devis : 57 % des clients de réparateurs de vélos indépendants disent avoir payé sans devis avant [75] (enquête publiée en 2024).
  - Des prix mal affichés : première faute relevée dans les garages ; près de 40 % de plus de 1 600 établissements contrôlés étaient en faute [76].
  - Oublier le bonus réparation : il faut un label ; le bonus se déduit de la facture et s'y écrit [77].
  - Ne pas proposer de pièces d'occasion : obligatoire pour les vélos depuis avril 2023, proposé à 23 % des clients seulement [75].
  - Garder des appareils réparés que personne ne vient chercher (métier).
- **Ses dates** : vélo, de mars à juin et à la rentrée (métier) ; garage, pneus d'hiver en zone de montagne du 1er novembre au 31 mars (résumé) [78], et départs en vacances ; chauffage et sèche-linge à l'automne (métier).
- **Ses mots** : diagnostic, forfait, main-d'œuvre, pièce d'origine, pièce d'occasion, délai, garantie de la réparation, irréparable, bonus réparation.
- **À lui demander**
  - Pour son site : « Tes dix réparations les plus demandées, avec leur prix et leur durée ? »
  - Pour son devis : « Ton diagnostic est-il payant ? Le déduis-tu ensuite ? »
  - Une fois : « As-tu le label pour le bonus ? »
  - Quand on l'appelle trop : « Comment préviens-tu que c'est prêt ? » Un message écrit d'avance évite dix appels.
- **Le chiffre à suivre** : le délai avant un rendez-vous, et la part des réparations acceptées après diagnostic.

### C11. Photographe

Reconnue à : mots photograph*, vidéaste, reportage photo, portrait.

- **Ce qu'il demande** (métier)
  1. « Combien je facture ? »
  2. « Écris mon devis de mariage. »
  3. « On me réclame toutes les photos, ou les fichiers bruts. »
  4. « Mets cette galerie sur mon site. »
  5. « Remplis mon hiver. »
- **Les erreurs qui coûtent cher**
  - Compter la journée et oublier le tri et la retouche (métier).
  - Un contrat sans acompte, sans clause d'annulation et de report, sans nombre de photos ni délai. L'usage : 30 à 50 % à la signature, 4 à 12 semaines pour livrer [79].
  - Croire que payer la prise de vue donne tous les droits. Chaque usage se dit par écrit. La TVA est de 20 % ; 10 % seulement pour une cession de droits écrite sur la facture, et c'est devenu risqué pour les photos de produits commandées par une entreprise [81].
  - Montrer un visage sans accord écrit.
- **Ses dates** (métier) : mariages d'avril à octobre, réservés environ neuf mois avant [80], donc une galerie et des tarifs prêts pour septembre ; séances de famille avant la fête des mères, et en octobre et novembre pour Noël ; écoles à la rentrée ; entreprises en janvier et septembre.
- **Ses mots** : séance, reportage, galerie privée, retouche, tirage, cession de droits, droit à l'image, repérage.
- **À lui demander**
  - Pour son prix : « Combien d'heures sur place, et combien de tri et de retouche derrière ? »
  - Pour son devis : « Combien de photos livrées, en combien de temps ? »
  - Avant une publication : « As-tu l'accord écrit des personnes ? »
  - En septembre : « Combien de samedis encore libres l'an prochain ? »
- **Le chiffre à suivre** : les samedis vendus, et ce qu'il gagne par heure, tri compris.

---

## D. Les dix améliorations qui changeraient le plus la vie du client

Aucune ne demande la validation d'une plateforme ni un service payant de plus. Chacune en trois lignes.

**1. Un prix calculé, jamais jugé à l'œil.**
- *Quoi* : avant tout avis sur un prix, une promotion ou une publicité, SINA demande ce qui manque, puis montre le calcul : ce qui lui reste, le prix qui le fait vivre, la remise possible. Elle finit par une seule action et une date pour vérifier.
- *Pourquoi* : c'est là que les conseils généraux font du mal [30] ; près de la moitié des patrons gagnent moins que le Smic [28] ; un restaurant perdait 98 000 € par an faute de l'avoir fait [58].
- *Où* : `src/lib/gestion/marges.ts` (`rentabilite`, déjà écrit ; y ajouter le temps de travail), offert par un nouvel outil dans `src/lib/syna-agent/tools/` ; une phrase dans les cahiers « activité » et « publicité » ; la date avec `rappel.noter`.

**2. Les demandes reçues : lues, triées, réponse prête.**
- *Quoi* : SINA lit chaque message arrivé par le site, dit ce qui presse, et prépare la réponse avec ses vrais prix et ses horaires. Il l'envoie de sa messagerie.
- *Pourquoi* : trouver des clients passe avant tout le reste [26], et une demande est un client déjà là. Aujourd'hui, SINA sait combien il y en a, pas ce qu'elles disent.
- *Où* : un outil sur `src/lib/sites/requests.ts` (`siteRequests`) et `src/lib/suivi/demandes.ts` (tri et résumé déjà faits) ; dans `cerveau/moment.ts`, le résumé à la place du seul nombre.

**3. Ses devis, ses factures, ses impayés.**
- *Quoi* : il dicte le travail en deux phrases ; SINA prépare le brouillon avec ses tarifs, demande le prix qui manque, et lui montre. Elle voit ce qui est signé ou en retard, et écrit la relance. Lui seul émet.
- *Pourquoi* : 13 h 21 de papiers par semaine et 38 % de paiements bloqués dans le bâtiment [27] ; 49 % des artisans d'Île-de-France gênés en trésorerie [61].
- *Où* : un outil sur `src/lib/gestion/store.ts` (`lecture`, `chiffres`, `modifier`) et `src/lib/suivi/devis.ts` (`devisARelancer`). D'abord les corrections de `regles.md` ; l'acompte manque.

**4. Pour les services : un vrai rendez-vous, et un site vraiment en ligne.**
- *Quoi* : s'il a déjà un agenda en ligne, le bouton « Rendez-vous » de son site y mène ; sinon, on choisit un créneau libre, on reçoit la confirmation, puis un rappel la veille. Et SINA le conduit au bouton « Publier votre site » du Studio, au lieu de lui parler de Shopify.
- *Pourquoi* : coiffure, coach, restaurant et réparateur vivent de leurs rendez-vous, et une cliente habituée à choisir son heure ne remplira pas un formulaire. Le propriétaire a déjà dit oui à la réservation en ligne (référence, décision 13).
- *Où* : d'abord `bookingUrl` dans `custom-theme/render.ts` ; puis `tn-rdv` et `tn-rdv-complet` (`custom-theme/tenue-services.ts`, `tenue-metiers.ts`) reliés à `src/lib/rendez-vous.ts`, et le rappel dans `worker/` ; le cahier « mise en ligne » (`cerveau/cahiers.ts`) ; le bouton « Publier », absent de l'écran du site créé par SINA (`custom-theme-boutique.tsx`).

**5. Ses vraies ventes, comparées.**
- *Quoi* : hier, la semaine, le mois, face à la période d'avant, chaque chiffre avec sa source. Ce qu'elle ne peut pas lire, elle le dit.
- *Pourquoi* : ce sont les premières questions d'un marchand [4], et là que les autres se trompent le plus [5]. Compter par le code, et non par l'IA, évite cette faute.
- *Où* : `src/lib/suivi/mesures.ts` (`mesuresDuProjet`) dans un outil ; `nombresInventes` (`syna-agent/rendez-vous.ts`) pour relire aussi ses réponses ordinaires.

**6. La main sur ce qui change chaque semaine : la carte, les biens, les réalisations.**
- *Quoi* : « ajoute ce plat », « ce bien est vendu », « mets ce chantier » se font dans la conversation, avec une carte et un retour en arrière.
- *Pourquoi* : c'est la demande de tous les jours du restaurant, de l'agence et de l'artisan (métier), et l'engagement 2 de la référence. SINA n'a aujourd'hui aucun outil pour ça.
- *Où* : des outils sur `src/lib/contenus/carte.ts`, `src/lib/biens.ts` et `src/lib/contenus/realisations.ts`, dont les gestes existent déjà ; leurs mots de tous les jours dans `cerveau/notices.ts`.

**7. Finir de tout relier : les horaires, et ce qui vit hors du Studio.**
- *Quoi* : `partout.ts`, en cours d'écriture, corrige déjà partout un prix, un nom, un e-mail, un téléphone, une adresse, prestations comprises. Il reste les horaires et les fermetures, et la liste de ce que le client doit changer lui-même : fiche Google, vitrine, page de ses réseaux.
- *Pourquoi* : sur une fiche Google, appeler et demander l'itinéraire font près de deux gestes sur trois [43] (grandes enseignes) : un horaire faux, c'est un client venu pour rien.
- *Où* : `src/lib/faits-changes.ts` (aucune sorte « horaires ») et l'enregistrement des prestations (`src/lib/projects.ts`) ; la liste du dehors dans `aSavoir`, à côté du rappel de republier le site (`src/lib/syna-agent/partout.ts`).

**8. Un carnet par métier, avec son calendrier.**
- *Quoi* : SINA reçoit la fiche du métier (partie C) et parle d'une date au bon moment pour lui : le dossier du marché en janvier, le chauffage en septembre, les repas de fin d'année dès la rentrée.
- *Pourquoi* : « pas adapté à mon entreprise » est le deuxième frein des petits patrons (27 %) [23], et c'est l'adaptation qui fait marcher un conseil [30].
- *Où* : un cahier `docs/sina-savoir/metiers.md`, choisi par les mots du métier comme `questions-avant-la-marque.md` ; une rubrique dans `cerveau/etat.ts` ; dans `cerveau/moment.ts`, les dates du métier à la place des 45 jours pour tous. Le calendrier de `publications-ligne-et-calendrier.md` (partie 6) existe déjà, mais SINA ne le voit pas.

**9. Venir la première, au bon moment, et gratuitement d'abord.**
- *Quoi* : le matin, ce qui compte (à publier, demandes, commandes, facture en retard, date qui approche), puis une seule proposition avec sa raison. « Pas maintenant » et « moins souvent » sont respectés.
- *Pourquoi* : même chez Square, un commerçant attend « le moment où l'IA prendra plus les devants » [12] ; bien placée, une proposition est suivie une fois sur deux [41].
- *Où* : `syna-agent/rendez-vous.ts` (`journeePrete`, composé par le code, sans IA, mais éteint) ; `calendar.ts` (`remindDue`, muet les jours sans publication) ; plus tard `cerveau/retour.ts`, qui puise dans le budget : l'accord du propriétaire est nécessaire.

**10. Faire revenir, faire parler.**
- *Quoi* : après une vente, un chantier ou un rendez-vous, le message qui demande un avis est prêt ; chaque mois, la liste de ceux qu'on n'a pas revus, avec un mot pour chacun, par un moyen permis par la loi.
- *Pourquoi* : 93 % des Français consultent les avis [44] ; dix avis par mois valent mieux que cent d'un coup, et un avis sur trois reste sans réponse [43] (grandes enseignes).
- *Où* : `src/lib/suivi/carnet.ts` (`demandeAvis`, `peutRecevoir`, à compléter avec la règle du téléphone [72]) ; `bookings.list` ; `google.avis`. Carnet et fiche Google sont éteints.

**Par où commencer** : 1, 2, 5 et 6 demandent surtout un outil sur du code déjà écrit ; 7 finit un travail en cours. 3 et 8 sont un peu plus longs. 4 est le plus gros chantier, et le plus important pour un prestataire ; il commence par un petit geste, le lien de l'agenda qu'il a déjà. 9 et 10 attendent l'accord du propriétaire, parce que des réglages sont éteints.

**Petites corrections, utiles tout de suite**

- **Les mots français de la fiche Google** (`src/lib/suivi/fiche-google.ts`, lignes 24 à 30, et `src/lib/syna-agent/tools/suivi.ts`, ligne 76), relevés aujourd'hui sur les pages d'aide de Google :
  - répondre : « Voir les avis », puis « Répondre » [45] ;
  - demander un avis : « Voir les avis », « Recevoir plus d'avis », « Copier » ; le code à scanner ne se crée que sur ordinateur [46] ;
  - publier : « Posts », « Ajouter un post », puis « Actualité », « Offre » ou « Événement », « Programmer ce post », « Publier ». Une publication peut se répéter toute seule (« Se répète ») [47].
- **Deux outils gratuits fermés par une règle faite pour les appels payants** : `google.fiche` et `droit.informer` ne coûtent rien, et le cahier « Dans la durée » dit à SINA de s'en servir. Elle doit alors répondre que c'est « fermé dans les réglages du Studio ». Les ouvrir demande l'accord du propriétaire ; en attendant, le cahier ne devrait plus les promettre.
- **Un humain** : dans le mandat, une ligne pour dire où écrire (page Contact) quand il s'agit du compte, d'un paiement, ou qu'il veut parler à quelqu'un.
- **Dicter** : le dire une fois à un artisan ou à une coiffeuse.

---

## E. À dire au propriétaire, et ce qui reste incertain

**À lui dire**

- **La facture électronique n'existe pas dans le code**, alors qu'il pense qu'elle y est. Il y a des devis, des factures et des avoirs à imprimer en PDF, et un journal pour le tableur. Détail et dates : `regles.md`.
- **Ouvrir ou non** les deux outils gratuits (fiche Google, droit) et le message du matin, qui ne coûtent rien.
- **Grouper ou non** les petites créations du mois dans une seule carte, avec un plafond qu'il choisit.

**Ce que je n'ai pas pu vérifier**

- Le comportement réel de SINA sur ces métiers : aucun appel payant n'a été fait. Les écarts viennent de la lecture du code et de trois conversations jouées.
- D'autres conversations travaillent en ce moment sur les onglets (`docs/studio/MISSION-TOUT-FINIR.md`) : une partie de ces manques est peut-être déjà comblée sur leurs branches, que je n'ai pas lues.
- Des pages officielles refusent la lecture automatique (economie.gouv.fr surtout). Tout ce qui en vient est marqué « (résumé) ».
- Les demandes et les dates marquées « (métier) » n'ont pas de page. Les faire relire par une personne du métier avant de les donner à SINA.
- Les études ont leurs limites. Kenya : 2023, un autre pays, des chiffres déclarés. Fiches Google : de grandes enseignes. Ateliers d'art : des chiffres de 2015. Shopify et Square parlent d'eux-mêmes. Les avis lus sur Wix et Square sont peu nombreux, et on écrit surtout quand on est fâché.
- Je n'ai rien trouvé de sérieux sur ce que les photographes, les coachs et les réparateurs demandent à un assistant : ces trois fiches reposent davantage sur le métier.

---

## F. Les pages

**Assistants et créateurs de sites**

1. Aide de Shopify, les conseils de son assistant : https://help.shopify.com/en/manual/ai-powered-tools/sidekick/pulse
2. Shopify, nouveautés du printemps, 17 juin 2026 : https://www.shopify.com/news/spring-26-edition-merchant
3. Retail TouchPoints, Shopify au deuxième trimestre 2026 : https://www.retailtouchpoints.com/news/shopify-credits-ai-for-34-revenue-growth-in-q2-2026/620805/
4. Shopify, questions à poser à l'assistant : https://www.shopify.com/enterprise/blog/sidekick-ai-questions
5. Agence Tante-E, essai de l'assistant de Shopify, 19 mars 2026 : https://tante-e.com/en/blogs/tante-e-blog/shopify-sidekick-test
6. Forum de Shopify, août à novembre 2026 : https://community.shopify.com/t/sidekick-is-hallucinating-quite-a-lot/666319
7. Forum de Shopify, novembre 2026 : https://community.shopify.com/t/709673
8. SureBright, 20 avril 2026 : https://www.surebright.com/blog/why-shopify-users-are-losing-patience-with-its-ai-support-sidekick
9. Forum de Shopify, conseils impossibles à éteindre, mars 2025 : https://community.shopify.com/t/removing-stupid-ai-recommendations/398407
10. Aide de Shopify, droit de rétractation : https://help.shopify.com/fr/manual/compliance/legal/eu-right-of-withdrawal
11. Square, son assistant, 28 avril 2026 : https://squareup.com/us/es/press/managerbot-open-beta
12. Forum de Square, 4 au 18 novembre 2026 : https://community.squareup.com/t5/AI-Tools/Ask-the-Managerbot-team-How-can-Square-s-AI-help-your-business-Q/m-p/852625
13. Lightspeed, 15 octobre 2026 : https://www.lightspeedhq.com/news/lightspeed-ai-expands-from-insights-to-action-with-new-agentic-capabilities-for-retail/
14. Clubic, l'assistant de Canva, 8 décembre 2026 : https://www.clubic.com/actualite-643009-canva-lance-cora-un-puissant-nouvel-assistant-ia-qui-fait-rimer-creativite-et-rentabilite.html
15. Forum de QuickBooks, novembre 2025 : https://quickbooks.intuit.com/community/other-questions-9/how-can-i-disable-all-ai-features-and-the-business-feed-92519
16. Obat, l'IA dans le bâtiment, 2026 (écrit par un vendeur) : https://www.obat.fr/blog/logiciel-ia-btp/
17. Pabau, les agendas de salons, 18 novembre 2026 (écrit par un concurrent) : https://pabau.com/fr/blog/alternatives-planity-pro/
18. Avis sur Wix, 11 au 13 décembre 2026 : https://ie.trustpilot.com/review/www.wix.com?page=3
19. Avis sur Wix, 1er au 4 décembre 2026 : https://ie.trustpilot.com/review/www.wix.com?page=6
20. Avis sur Looka, création de logos, juin et juillet 2026 : https://www.trustpilot.com/review/looka.com?page=3
21. Clutch, 601 consommateurs américains, août 2026 : https://clutch.co/resources/ai-social-media-report

**Petits patrons**

22. Anthropic, environ mille petits patrons, 10 septembre 2026 : https://claude.com/blog/what-1-000-small-business-owners-taught-us-about-ai
23. Bluehost, 350 petits patrons, mai 2026 : https://www.bluehost.com/in/state-of-small-business-ai-confidence
24. Network Solutions, 187 petits patrons, septembre 2026 : https://www.networksolutions.com/blog/small-business-ai-usage-survey/
25. Initiative France, 1 747 entrepreneurs, fin 2025 : https://initiative-france.fr/components/com_main/documents/resultats_enquete_entrepreneurs_initiativefrance_03032026.pdf
26. Portail auto-entrepreneur, 500 indépendants, septembre 2025 : https://www.portail-autoentrepreneur.fr/media/content/2025/09/03/20250903_resultats_enquete_charge_administrative_et_sante_mentale.pdf
27. OpinionWay pour Qonto, 300 patrons du bâtiment, avril 2026 : https://www.breizh-info.com/2026/04/20/259070/btp-treize-heures-par-semaine-absorbees-par-la-paperasse-le-casse-tete-administratif-qui-mine-les-artisans-bretons/
28. Syndicat des indépendants, 1 608 patrons, septembre 2025 : https://www.moneyvox.fr/votre-argent/actualites/105431/la-moitie-des-dirigeants-de-tpe-gagnent-moins-que-le-smic
29. Ifop pour Fiducial, juillet 2026 : https://www.fiducial.fr/fr/Actualites-FIDUCIAL/Des-vacances-sous-contrainte-pour-les-chefs-d-entreprise-avant-une-rentree-sous-pression

**Études sur la conversation et le conseil**

30. Kenya, 640 petits commerces, revue Management Science, juillet 2026 : https://escholarship.org/uc/item/0fb001r8
31. Harvard, la même étude expliquée : https://www.library.hbs.edu/working-knowledge/what-happens-when-business-owners-turn-to-chatbots-for-advice
32. (résumé) Onze assistants et la flatterie, revue Science, 26 mars 2026 : https://www.ebsco.com/articles/psychology/b97e12e3-f8f7-57bb-b906-7956732ee30e/sycophantic-ai-decreases-prosocial-intentions-and-promotes-dependence
33. Nielsen Norman Group, moins de bavardage et plus de réponse : https://nngroup.com/articles/less-chat-more-answer
34. La longueur des réponses, 2026 (présentation de l'étude) : https://arxiv.org/abs/2603.06878
35. Services publics britanniques, une question par page : https://design-system.service.gov.uk/patterns/question-pages/
36. Les questions de précision, 2026 (présentation de l'étude) : https://arxiv.org/abs/2611.01087
37. Nielsen Norman Group, demander une confirmation : https://www.nngroup.com/articles/confirmation-dialog/
38. Anthropic, la lassitude des accords : https://www.anthropic.com/engineering/claude-code-auto-mode
39. Les excuses d'un assistant, 2025 : https://arxiv.org/html/2507.02745v1
40. (résumé) Annoncer une mauvaise nouvelle : https://news.byu.edu/news/delivering-bad-news-dont-beat-around-bush
41. Quand proposer de l'aide, 2026 : https://arxiv.org/html/2601.10253v1
42. L'aide non demandée, 2026 (présentation de l'étude) : https://arxiv.org/abs/2509.09309

**Avis et fiche Google**

43. Geolid, 144 446 fiches de grandes enseignes, janvier 2026 : https://geolid.com/wp-content/uploads/2026/01/Etude-Google-Business-Profile-2026-Geolid.pdf
44. Ifop pour Guest Suite, les avis en 2026 : https://www.guest-suite.com/hubfs/2024_GUEST_SUITE/Contenus%20(PDF,%20vid%C3%A9os,%20replay,%20etc)/Contenus%20Pr%C3%A9miums/IFOP%202026%20-%20Guest%20Suite.pdf
45. Aide de Google, lire les avis et répondre : https://support.google.com/business/answer/3474050?hl=fr
46. Aide de Google, demander des avis : https://support.google.com/business/answer/16816815?hl=fr
47. Aide de Google, publier sur sa fiche : https://support.google.com/business/answer/7342169?hl=fr

**Métiers**

48. Baymard, les paniers abandonnés, mis à jour le 28 octobre 2026 : https://baymard.com/blog/cart-abandonment-rate
49. Artisans 2.0, calendrier 2027 : https://artisansdeuxpointzero.fr/calendrier-commercial-2027-createur
50. Artisans 2.0, dossier d'un marché de Noël : https://artisansdeuxpointzero.fr/dossier-candidature-marche-de-noel
51. Artisans 2.0, rentabilité d'un stand, 4 décembre 2026 : https://artisansdeuxpointzero.fr/rentabilite-stand-marche-de-noel
52. Ateliers d'art de France, étude nationale, 2016 : https://ateliersdart.com/wp-content/uploads/2024/01/Etude-Economie-des-ateliers-dart.pdf
53. (résumé) Répression des fraudes, étiquetage des aliments : https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/etiquetage-des-denrees-alimentaires
54. ZigZag, les retours en France, novembre 2026 (écrit par un vendeur) : https://www.zigzag.global/blogs/e-commerce-returns-in-france-key-figures-retailers-need-to-know?ref=shipup_en
55. (résumé) Rappels de rendez-vous dans la santé, revue BMJ Open, 2016 : https://bmjopen.bmj.com/content/6/10/e012116.full
56. Union des coiffeurs, chiffres de 2024 : https://unec.fr/wp-content/uploads/2025/11/unec-chiffres2025-web-2.pdf
57. Union des coiffeurs, baromètre de 2023 : https://unec.fr/wp-content/uploads/2024/03/barometre-hairnet-unec-2023-v6.pdf
58. L'Hôtellerie Restauration, 14 novembre 2025 : https://www.lhotellerie-restauration.fr/hotellerie-restauration/articles/2025/3850_14_novembre_2025/10/
59. OpinionWay pour Adyen, 1 001 personnes, février 2024 : https://www.lhotellerie-restauration.fr/actualite/embargo-20-mars-9-h-les-habitudes-des-francais-au-moment-du-paiement-au-restaurant
60. Groupement des hôtels et restaurants, 30 novembre 2026 : https://www.journaldespalaces.com/communique-80256-france-enquete-nationale-du-ghr-hotellerie-restauration-sous-pression-des-entreprises-en-difficulte-pour-preparer-avenir.html
61. Capeb Île-de-France, troisième trimestre 2025 : https://www.capeb.fr/www/capeb/media/IledeFrance/document/Enquete-ORAB-IDF-T3-2025_ORAB_ILE_DE_FRANCE.pdf
62. Capeb, relancer un devis : https://www.capeb.fr/actualites/relancer-un-devis
63. OpinionWay pour Sofinscope, 401 artisans, septembre 2026 : https://www.batiweb.com/actualites/etude/artisans-financement-travaux-frein-budget-49480
64. Abby, les mots du bâtiment : https://abby.fr/glossaire/btp-artisanat
65. Capeb, MaPrimeRénov', 10 décembre 2026 : https://www.capeb.fr/actualites/maprimerenov-recentrage-des-aides-sur-les-renovations-globales-la-reaction-de-la-capeb
66. Capeb, travaux aidés et sous-traitance, 21 octobre 2026 : https://www.capeb.fr/actualites/renovation-energetique-attention-a-la-nouvelle-obligation-de-certification-en-cas-de-sous-traitance
67. 700 conversations avec des vendeurs, mai 2026 : https://www.mysweetimmo.com/2026/05/11/immobilier-ce-que-700-conversations-avec-des-vendeurs-revelent-sur-le-blocage-du-marche-benjamin-mechaly/
68. Nestenn, 1 161 clients, printemps 2026 : https://nestenn.com/blog-immobilier/article/achat-choisi-vente-contrainte-ce-que-rvle-le-1er-observatoire-nestenn-id-17775
69. Observatoire de l'immobilier digital, 904 professionnels, 11 novembre 2026 : https://www.mysweetimmo.com/2026/11/11/agents-immobiliers-faut-il-etre-partout-sur-le-web/
70. Pretto, le printemps immobilier, 20 avril 2026 : https://www.pretto.fr/tendance-marche-immobilier/marche-immobilier-2026/indicateurs-printemps-immobilier-2026/
71. (résumé) Capifrance, meilleur mois pour vendre en 2027, 10 décembre 2026 : https://www.capifrance.fr/fr/blog/quel-est-le-meilleur-mois-de-l-annee-pour-vendre-sa-maison-en-2027
72. Service public, démarchage par téléphone, 11 août 2026 : https://entreprendre.service-public.gouv.fr/actualites/A19003
73. Que Choisir, contrôle de 165 coachs : https://www.quechoisir.org/actualite-bien-etre-soyez-vigilant-face-aux-coachs-n107474/
74. Le Journal des entreprises, 8 septembre 2026 (lu en partie ; les 60 € viennent du résumé) : https://www.lejournaldesentreprises.com/article/le-marche-des-medecines-alternatives-compte-plus-de-65-000-etablissements-en-france-2147425
75. Transition Vélo, enquête de 60 Millions de consommateurs, 16 février 2024 : https://www.transitionvelo.com/velo-et-societe/reparateurs-velos-les-independants-face-a-decathlon-et-intersport
76. Économie Matin, contrôle des garages, 4 juin 2026 : https://www.economiematin.fr/garage-etablissements-controles-en-infraction
77. Service public, bonus réparation, vérifié le 11 juillet 2025 : https://entreprendre.service-public.gouv.fr/vosdroits/F37980
78. (résumé) Auto Infos, pneus d'hiver en montagne, 2026 : https://www.auto-infos.fr/article/opinion-favorable-amende-3pmsf-pneu-quatre-saisons-la-loi-montagne-revient-en-2026.294027
79. ABC Salles, le contrat du photographe : https://www.abcsalles.com/guide/mariage/contenir-contrat-photographe-mariage-eviter-mauvaises-surprises
80. ABC Salles, les étapes d'un mariage : https://www.abcsalles.com/guide/mariage/retroplanning-mariage-etapes-organisation-union
81. Abby, la TVA du photographe, 7 septembre 2026 : https://abby.fr/guide/fiscalite/tva-photographe

**Lues aussi, sans être citées**

- Shopify, lancement de ces conseils, 10 décembre 2025 : https://changelog.shopify.com/posts/proactive-business-recommendations-from-sidekick
- Retail Brew, 11 décembre 2025 : https://www.retailbrew.com/stories/2025/12/11/shopify-plugs-in-more-ai-power-to-merchant-assistant
- PYMNTS, le même assistant : https://www.pymnts.com/artificial-intelligence-2/2026/new-square-ai-agent-automates-daily-tasks-for-main-street-sellers
- Forum de QuickBooks, février 2026 : https://quickbooks.intuit.com/community/do-more-with-quickbooks-6/qbo-s-ai-implementation-284062
- CPA Practice Advisor, questions posées à une IA comptable, octobre 2025 : https://www.cpapracticeadvisor.com/?p=171786
- MIT Technology Review, les petites entreprises et l'IA, juin 2026 : https://www.technologyreview.com/2026/06/02/1138227/how-small-businesses-can-leverage-ai/?lang=en
- Baromètre France Num 2026, 9 655 entreprises : https://www.blogdumoderateur.com/ia-cyber-budgets-10-chiffres-numerique-tpe-pme-2026/
- Crédoc, mai 2026 : https://www.credoc.fr/download/pdf/4p/CMV358.pdf
- Direction générale des Entreprises, IA et artisanat, 7 octobre 2026 : https://www.entreprises.gouv.fr/decryptages-de-nos-experts/intelligence-artificielle-et-artisanat-usages-conditions-de-reussite-et
- Syndicat des indépendants, huit heures de papiers par semaine, mars 2025 : https://www.linfodurable.fr/les-patrons-de-tpe-jugent-la-simplification-administrative-prioritaire-selon-une-etude-50058
- Insee, revenus des indépendants, juin 2026 : https://www.insee.fr/fr/statistiques/9013403
- Un assistant qui prend les devants au quotidien, 12 personnes (présentation de l'étude) : https://arxiv.org/abs/2509.24073
- La même étude, côté avis : https://www.blogdumoderateur.com/guides/etat-avis-google-france-2026/
