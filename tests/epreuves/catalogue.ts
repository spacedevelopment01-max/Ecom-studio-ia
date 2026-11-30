/**
 * LE BANC D'ÉPREUVES DE SINA (le socle, accepté par le propriétaire le 21 novembre 2026). Chaque raté vu avec le
 * propriétaire devient une épreuve, avec son verdict mot pour mot, la date et le compte rendu où il est écrit. Elles
 * sont rejouées avant chaque envoi (`npx vitest run`, ou `npm run epreuves`) ; si une chose qu'il avait validée
 * redevient mauvaise, l'envoi est bloqué.
 *
 * RÈGLE : un verdict et ce qui est attendu ne se réécrivent JAMAIS pour faire passer un essai (recherche : « les résultats
 * attendus de cette batterie sont figés »). Chaque épreuve est scellée dans `sceaux.json` : la changer fait échouer le
 * banc. Seul le propriétaire peut changer un verdict ; on peut ajouter des épreuves, jamais en retirer.
 *
 * `rejeu` : « gratuit » se rejoue sans aucun appel payant (contrôles du code, consignes envoyées, faux dessinateur et faux
 * relecteur) ; « payant » demanderait la vraie IA : listée avec son prix, jamais lancée sans l'accord écrit du
 * propriétaire. Les clients des épreuves sont inventés ; aucun exemple des anciens projets d'essai mis de côté.
 */
export type Epreuve = {
  id: string;
  date: string;
  /** Les mots du propriétaire (ou la règle qu'il a validée), tels qu'ils sont écrits dans le compte rendu. */
  verdict: string;
  source: string;
  /** Ce qui doit rester vrai, dit simplement. */
  attendu: string;
  rejeu: "gratuit" | "payant";
  /** Pour une épreuve payante : ce qu'elle coûterait, et ce qui manque pour la construire. */
  prix?: string;
  /**
   * Épreuve REMPLACÉE par une décision datée du propriétaire (HORS du sceau : le verdict, l'attendu et le sceau ne bougent
   * pas). Elle reste au catalogue pour toujours ; le banc ne la rejoue plus et l'affiche « remplacée le … par … ».
   * `sceau` : son sceau au jour du remplacement, figé ; une épreuve remplacée ne se rescelle jamais.
   */
  remplaceePar?: { decision: string; mots: string; epreuve: string; sceau: string };
};

/**
 * La décision du propriétaire du 23 novembre 2026 sur le dessinateur du logo, et son accord écrit pour marquer les épreuves
 * qu'elle remplace (« Oui, marque ces 8 épreuves comme remplacées par ma décision du 23 novembre, mets à jour la partie
 * Logo de CLAUDE.md, et garde le trait près du nom (un seul par série) côté relecteur. »).
 */
const DECISION_DU_23_NOVEMBRE = {
  decision: "23 novembre 2026",
  mots: "« je pense qu'il ne faut pas donner d'informations sauf fait moi un logo pour une marque de bougies tu donne le nom de la marque et rien de plus, pas de le client ne veux pas tel truc dans son logo. Ça doit être le plus libre possible pour la création du logo »",
  epreuve: "logo-demande-nue",
};

/**
 * La précision du propriétaire du 23 novembre 2026 sur la série des logos, et son accord écrit pour marquer les épreuves
 * qu'elle remplace (« Oui, marque logo-demande-nue et trait-pres-du-nom-un-par-serie-au-relecteur comme remplacées par ma
 * précision du 23 novembre sur la série, ajoute les épreuves serie-logo-completement-different et trois-fois-le-meme-dessin,
 * et mets à jour la partie Logo de CLAUDE.md. »).
 */
const PRECISION_SERIE_DU_23_NOVEMBRE = {
  decision: "23 novembre 2026",
  mots: "« En même temps il fallait garder la règle de le premier logo est fait donc on le donne à open ia et on lui dit je veux un autre logo complètement différent de celui là et pour le 3eme pareil, ou lui donne les 2 première et on lui dit fait moi un autre logo complètement différent des 2 premier. Et moi j'aime bien le 1er logo. Pour rappel on ne demande plus au client ce qu'il veux ou non dans son logo »",
  epreuve: "serie-logo-completement-different",
};

/**
 * La décision du propriétaire du 23 novembre 2026 au soir, après l'essai de Pénombre (« Ouai c'est la catastrophe mon
 * idée »), et son accord écrit pour marquer les épreuves qu'elle remplace (« Oui, marque refus-et-consigne-apres-la-demande-nue
 * et serie-logo-completement-different comme remplacées par ma décision du 23 novembre au soir, ajoute les épreuves
 * demande-du-logo-couleurs-typo-fond et relecteur-du-logo-qualite-seule, et mets à jour la partie Logo de CLAUDE.md. »).
 */
const DECISION_DU_23_NOVEMBRE_AU_SOIR = {
  decision: "23 novembre 2026",
  mots: "« Et si on enlevait mes 50 logos de démo pour lui laisser un peu plus de liberté et enlever l'idée de la marque et juste dire que c'est une marque de bougies »",
};

/**
 * La méthode des graphistes du 24 novembre 2026 (« oui » du propriétaire à sa construction ; « Oui » à « Le client choisit
 * d'abord son nom, puis les logos : tu es d'accord ? »), et son accord écrit pour marquer les épreuves qu'elle remplace, mot
 * pour mot (relayé par le chef d'orchestre). Compte rendu : docs/studio/LOGO-METHODE-DES-GRAPHISTES.md.
 */
const METHODE_DES_GRAPHISTES = {
  decision: "24 novembre 2026",
  mots: "« Oui, marque trois-fois-le-meme-dessin, logos-de-la-serie-dans-l-ordre, pas-de-consigne-de-style-pour-un-logo, demande-du-logo-couleurs-typo-fond et relecteur-du-logo-qualite-seule comme remplacées par la méthode des graphistes du 24 novembre, ajoute et scelle logo-refait-une-fois-avec-ses-raisons, esquisses-choisies-selon-le-forfait, finalisation-ecrite-par-le-plus-fort, planches-de-recherche-demande-exacte et relecteur-du-logo-fini, retire l'ancienne série de logos, et mets à jour la partie Logo de CLAUDE.md. »",
};
const VERDICT_GRAPHISTES = "Accord écrit du propriétaire du 24 novembre 2026, mot pour mot : « Oui, marque trois-fois-le-meme-dessin, logos-de-la-serie-dans-l-ordre, pas-de-consigne-de-style-pour-un-logo, demande-du-logo-couleurs-typo-fond et relecteur-du-logo-qualite-seule comme remplacées par la méthode des graphistes du 24 novembre, ajoute et scelle logo-refait-une-fois-avec-ses-raisons, esquisses-choisies-selon-le-forfait, finalisation-ecrite-par-le-plus-fort, planches-de-recherche-demande-exacte et relecteur-du-logo-fini, retire l'ancienne série de logos, et mets à jour la partie Logo de CLAUDE.md. » Et son « oui » à la construction de la méthode des graphistes (24 novembre 2026)."
const SOURCE_GRAPHISTES = "docs/studio/LOGO-METHODE-DES-GRAPHISTES.md (méthode des graphistes ; accord écrit du propriétaire du 24 novembre 2026, relayé mot pour mot par le chef d'orchestre)";

/**
 * Les deux changements du propriétaire du 24 novembre 2026 sur la méthode des graphistes : la phrase des couleurs à la
 * recherche (« Ouais mais c'est ça que je veux dans sina c'est la nouvelle planche avec un peu plus de coloris ») et le
 * relecteur du logo fini qui ne refuse plus un logo trop proche de son esquisse (« Ouais », à « Je fais retirer cette
 * règle et je relance la finalisation du R bordeaux ? »). Son accord écrit pour marquer les épreuves qu'ils remplacent,
 * mot pour mot (24 novembre 2026 au soir, écrit dans la conversation de construction).
 */
const COULEURS_ET_RELECTEUR = { decision: "24 novembre 2026", mots: "« Oui, marque planches-de-recherche-demande-exacte et relecteur-du-logo-fini comme remplacées par mes décisions du 24 novembre au soir, ajoute et scelle couleurs-variees-dans-la-recherche (« Varie les couleurs d'une esquisse à l'autre. » à la fin de la demande de recherche) et relecteur-sans-refus-pour-trop-proche (le relecteur ne refuse plus un logo trop proche de l'esquisse), et mets à jour la partie Logo de CLAUDE.md. »" };
const SOURCE_COULEURS_ET_RELECTEUR = "docs/studio/LOGO-METHODE-DES-GRAPHISTES.md (parties « Ce que le propriétaire a dit » et « Les deux changements du 24 novembre » ; ses mots relayés par le chef d'orchestre)";

/**
 * La phrase sous le nom (24 novembre 2026 au soir, devant la planche de recherche en couleurs de Racine : 11 esquisses sur
 * 12 portaient une petite phrase sous le nom). Ses mots, relayés par le chef d'orchestre : « Non ça donne des idées de
 * slogan, le seul truc c'est que si le client veux le slogan de la 5 et le logo 1, sina doit pouvoir le faire ». Elle
 * contredit finalisation-ecrite-par-le-plus-fort (« la consigne de finaliser.py mot pour mot plus la ligne d'évolution » :
 * une ligne de plus quand le client a choisi sa phrase). Son accord écrit pour la marquer remplacée, mot pour mot
 * (24 novembre 2026 au soir, écrit dans la conversation de construction).
 */
const PHRASE_SOUS_LE_NOM = { decision: "24 novembre 2026", mots: "« Oui, marque finalisation-ecrite-par-le-plus-fort comme remplacée par ma décision du 24 novembre au soir, ajoute et scelle phrase-de-l-esquisse-au-choix-du-client (le client prend librement, sous le nom de son logo, la phrase d'une esquisse, aucune phrase ou la sienne), et mets à jour la partie Logo de CLAUDE.md. »" };
const SOURCE_PHRASE_SOUS_LE_NOM = "docs/studio/LOGO-METHODE-DES-GRAPHISTES.md (partie « La phrase sous le nom » ; ses mots relayés par le chef d'orchestre)";

/**
 * Le relecteur du logo fini juge l'exécution, pas l'idée (25 novembre 2026). Essai réel de la finalisation de Racine : les
 * quatre logos finis (la feuille sur le i et le R bordeaux, deux essais chacun) ont tous été refusés, à 6,5, 7, 7 et 7, la
 * feuille sur le i pour « un cliché courant du secteur végétal », l'idée même que le client avait choisie. Le propriétaire,
 * à la question « Ces logos finis te paraissent assez bons pour être montrés à un client ? » : « Oui très bien je
 * mettrais 9/10 ». Cela contredit relecteur-sans-refus-pour-trop-proche (« il est refusé si … une note sous 8 » : une
 * note sous 8 qui ne tient qu'à l'idée ne fait plus refuser). Son accord écrit pour la marquer remplacée, mot pour
 * mot (25 novembre 2026, écrit dans la conversation de construction, sans point final).
 */
const RELECTEUR_EXECUTION = { decision: "25 novembre 2026", mots: "« Oui, marque relecteur-sans-refus-pour-trop-proche comme remplacée par ma décision du 25 novembre, ajoute et scelle relecteur-juge-l-execution-pas-l-idee (le relecteur du logo fini juge l'exécution, jamais l'idée que le client a choisie ; une raison comme « cliché du secteur » ne fait jamais refuser), et mets à jour la partie Logo de CLAUDE.md »" };
const SOURCE_RELECTEUR_EXECUTION = "docs/studio/LOGO-METHODE-DES-GRAPHISTES.md (partie « Le relecteur juge l'exécution, pas l'idée (25 novembre) » ; preuves : docs/studio/essais-complets/images/racine/finalisation-4-r-bordeaux, branche claude/essais-complets ; ses mots relayés par le chef d'orchestre)";

/**
 * La reprise du logo à partir du logo refusé (25 novembre 2026, décision du chef d'orchestre). Essai réel de la finalisation
 * de Racine avec le relecteur qui juge l'exécution : la feuille sur le i refusée deux fois, à 7, pour les mêmes défauts
 * d'exécution (le haut du i coupé en biais qui se lit comme un accent, la feuille trop haute et décalée). Les raisons
 * arrivaient bien au dessinateur, à la fin du texte, mais on lui redonnait l'esquisse, qui porte déjà ce i coupé. Cela
 * contredit logo-refait-une-fois-avec-ses-raisons (« avec toutes les raisons du refus à la fin du texte envoyé »).
 * Le propriétaire n'a pas de mots propres sur ce point : le verdict cite le constat du chef d'orchestre, mot pour mot.
 *
 * Les petites finitions (25 novembre 2026 au soir) : devant le second essai de la feuille sur le i, refusé à 7, le
 * propriétaire : « Le racine du milieu est très bien aussi ». Cela contredit relecteur-juge-l-execution-pas-l-idee (« une
 * note sous 8 ne compte que pour un défaut d'exécution écrit » ; « un défaut d'exécution écrit fait toujours refuser » :
 * une petite finition ne fait plus refuser).
 *
 * Le relecteur de la planche de marque (25 novembre 2026) : devant les planches A-2 et B-2 de l'essai réel de Racine,
 * refusées pour les alphabets des spécimens, le petit texte circulaire du badge et des mots de réassurance pris pour des
 * promesses, à la question « Ces deux planches te paraissent montrables à un client telles quelles ? », le propriétaire :
 * « C'est très bien ». Cela contredit planche-refusee-deux-fois-jamais-montree (« faute, promesse ou chiffre inventé, …,
 * note sous 8 » font refuser : un micro-texte décoratif, un mot qualitatif, une note qui ne tient qu'à eux ne font plus
 * refuser).
 *
 * Son accord écrit pour marquer ces trois épreuves remplacées, mot pour mot (25 novembre 2026, écrit dans la
 * conversation de construction).
 */
const REPRISE_DU_REFUSE = { decision: "25 novembre 2026", mots: "« Oui, marque logo-refait-une-fois-avec-ses-raisons, relecteur-juge-l-execution-pas-l-idee et planche-refusee-deux-fois-jamais-montree comme remplacées par mes décisions du 25 novembre, ajoute et scelle reprise-du-logo-a-partir-du-refuse (à la reprise, le dessinateur reçoit le logo refusé et, au début du texte, les corrections précises ; tout le reste à l'identique), relecteur-petites-finitions-sans-refus (un petit défaut de finition est transmis comme correction mais ne fait pas refuser ; « Le racine du milieu est très bien aussi ») et relecteur-de-planche-texte-lisible-et-promesses-mesurables (les micro-textes décoratifs illisibles ne sont pas jugés et seules les promesses mesurables ou les garanties font refuser ; « C'est très bien »), et mets à jour les parties Logo et Identité de CLAUDE.md. »" };
/**
 * Le critère « arche » retiré pour les logos (25 novembre 2026, décision relayée par le chef d'orchestre). Son accord
 * écrit pour marquer relecteur-petites-finitions-sans-refus remplacée, mot pour mot (25 novembre 2026, écrit dans la
 * conversation de construction).
 */
const SANS_ARCHE = { decision: "25 novembre 2026", mots: "« Oui, marque relecteur-petites-finitions-sans-refus comme remplacée par ma décision du 25 novembre, ajoute et scelle relecteur-du-logo-sans-arche (une arche, un médaillon ou un badge rond ne font plus écarter une esquisse ni refuser un logo fini ; la règle sans arche reste pour les photos du site), et mets à jour la partie Logo de CLAUDE.md. »" };
/**
 * Les corrections de l'essai réel d'Écume, étape 3 (25 novembre 2026), demandées par le chef d'orchestre, remplacent
 * relecteur-de-planche-texte-lisible-et-promesses-mesurables (les raisons de la reprise sont maintenant bornées) et
 * planche-reprend-la-phrase-du-logo (une ligne cachée en partie par un objet de la scène ne fait plus refuser). Son accord
 * écrit, mot pour mot (25 novembre 2026, écrit dans la conversation de construction).
 */
const ECUME_ETAPE_3 = { decision: "25 novembre 2026", mots: "« Oui, marque relecteur-de-planche-texte-lisible-et-promesses-mesurables et planche-reprend-la-phrase-du-logo comme remplacées par ma décision du 25 novembre, ajoute et scelle planche-phrase-par-lignes-et-reprise-qui-part-toujours (la phrase comparée par ses seules lignes, une phrase cachée en partie par un objet jugée sur ses mots visibles, la reprise qui part toujours avec ses raisons les plus graves d'abord, et chaque planche indépendante), et mets à jour la partie Identité de CLAUDE.md. »" };
/**
 * Le signe parasite isolé, une petite finition (26 novembre 2026, après l'essai réel d'Écume, étape 3 reprise), remplace
 * planche-phrase-par-lignes-et-reprise-qui-part-toujours. Son accord écrit, mot pour mot (26 novembre 2026, écrit dans la
 * conversation de construction).
 */
const SIGNE_PARASITE = { decision: "26 novembre 2026", mots: "« Oui, marque planche-phrase-par-lignes-et-reprise-qui-part-toujours comme remplacée par ma décision du 26 novembre, ajoute et scelle planche-signe-parasite-petite-finition (un signe parasite isolé hors des mots, qui ne change aucun mot, est une petite finition notée sans refus ; un mot mal écrit, le nom, la phrase du logo, l'adresse et l'année font toujours refuser), et mets à jour la partie Identité de CLAUDE.md. »" };
/** La planche en vrai identique à l'aperçu (essai réel d'Écume, étape 4, 26 novembre 2026 ; constat du chef d'orchestre ; son accord écrit, mot pour mot, le 26 novembre 2026 dans la conversation de construction). */
const EN_VRAI_IDENTIQUE_A_L_APERCU = { decision: "26 novembre 2026", mots: "« Oui, marque planche-en-vrai-a-l-identique et planche-en-vrai-symbole-seul-et-bandeau-sans-marges comme remplacées par ma décision du 26 novembre, ajoute et scelle planche-en-vrai-identique-a-l-apercu (les codes couleur écrits sur l'aperçu gardés quand la couleur peinte en est proche, sinon la mesure ; sans symbole séparable, le compact, l'icône, le favicon et le badge repris de l'aperçu ; la police de mise en page partout sauf dans le spécimen ; rien d'ajouté sous le logo ; les titres nettoyés en entier ; les textes attendus pris dans la zone de la case et l'heure du téléphone jamais reprochée), et mets à jour la partie Identité de CLAUDE.md. »" };
const SOURCE_EN_VRAI_ECUME_4 = "docs/studio/PLANCHE-EN-VRAI.md (partie « Identique à l'aperçu : l'assemblage corrigé après l'étape 4 d'Écume (26 novembre 2026) » ; essai réel : docs/studio/essais-complets/images/ecume/4-planche-en-vrai, branche claude/essais-complets ; planche B, logo 10, inventaire et verdicts réels copiés dans tests/fixtures/ecume-planche-en-vrai ; constat du chef d'orchestre)";
/**
 * Le 27 novembre 2026, les corrections de l'essai réel de Mouture, étape 5, demandées par le
 * chef d'orchestre, contredisent deux épreuves scellées : planche-en-vrai-finitions-nettoyees-et-police-de-l-apercu (« Une
 * police nommée qui est au catalogue n'est jamais remplacée » : son rejeu retenait le choix de l'inventaire, « Montserrat »
 * lue « sans » remplacée par « Poppins ») et planche-en-vrai-identique-a-l-apercu (« Quand la version faite par le code est
 * identique au logo principal ou illisible, on reprend celle de l'aperçu » : le logo empilé d'Écume, identique au principal,
 * est désormais repris de l'aperçu, cinq versions au lieu de quatre). Elles sont marquées remplacées par
 * planche-en-vrai-pas-identique-a-l-apercu-mouture, qui rejoue tout le reste. Son accord écrit, mot pour mot (27 novembre
 * 2026, écrit dans la conversation de construction).
 */
/**
 * LA REPRISE DES TROIS IMAGES DE MOUTURE (27 novembre 2026). Les corrections demandées par le chef d'orchestre
 * contredisaient une épreuve scellée : planche-en-vrai-pas-identique-a-l-apercu-mouture disait que reference-4 restait à
 * refaire pour son « texte coupé » ; une coupe fidèle à l'aperçu ne fait désormais jamais refuser (reference-4 reste à
 * refaire, mais pour ses étiquettes). Elle est remplacée par planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe, qui
 * la rejoue en entier, avec l'accord écrit du propriétaire, mot pour mot.
 */
const REPRISE_HD_DES_TROIS_IMAGES = { decision: "27 novembre 2026", mots: "« Oui, marque planche-en-vrai-pas-identique-a-l-apercu-mouture comme remplacée par ma décision du 27 novembre, ajoute et scelle planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe (les petits textes illisibles de l'aperçu restent des traits sans mot lisible ; le nom et la phrase du logo, exacts, ne sont jamais une faute, où que le logo soit posé ; une coupe au bord fidèle à l'aperçu ne fait jamais refuser ; les codes et les légendes de la palette sont nets, à l'encre pleine de l'aperçu), et mets à jour la partie Identité de CLAUDE.md. »" };
/**
 * LES FAITS À MONTRER (27 novembre 2026). La demande du propriétaire : « Et bien c'est le but de poser des questions au
 * client avant de démarrer le projet afin de savoir ce que peux être générer en image ce qui peux être générer en texte
 * sans que sa porte défaut ». Elle contredisait deux épreuves scellées quand le client a donné ses faits :
 * planche-produits-de-la-fiche-seulement et planche-en-vrai-textes-du-logo-et-faits-inventes. Elles sont remplacées par
 * faits-a-montrer-demandes-avant-la-marque, qui les rejoue en entier sans fait donné, avec l'accord écrit du propriétaire,
 * mot pour mot.
 */
const FAITS_A_MONTRER = { decision: "27 novembre 2026", mots: "« Oui, marque planche-produits-de-la-fiche-seulement et planche-en-vrai-textes-du-logo-et-faits-inventes comme remplacées par ma décision du 27 novembre, ajoute et scelle faits-a-montrer-demandes-avant-la-marque (avant la planche de marque, SINA demande, une question à la fois, les faits que ses images et son site peuvent écrire : les noms exacts, puis ce que son métier demande pour chacun, l'année et la ville ; ce que le client donne peut s'écrire sur les étiquettes et n'est jamais pris pour une invention ; ce qu'il ne sait pas reste sans mot lisible ; ce qu'il ne veut pas montrer n'est jamais écrit), et mets à jour la partie Ce que SINA doit être de CLAUDE.md. »", epreuve: "faits-a-montrer-demandes-avant-la-marque" };
const MOTS_DES_FAITS_A_MONTRER = "« Et bien c'est le but de poser des questions au client avant de démarrer le projet afin de savoir ce que peux être générer en image ce qui peux être générer en texte sans que sa porte défaut »";
/**
 * L'ACCORD ÉCRIT ENCORE À RECEVOIR (27 novembre 2026, essai réel de Havane). Les mots du propriétaire, relayés par le chef
 * d'orchestre : « En même temps logo Compact et logo empiler j'en veux plus sur la planche et nul part ». Ils contredisent
 * six épreuves scellées : planche-de-marque-openai (« le texte de base des preuves mot pour mot » : les deux lignes qui
 * nomment le logo empilé et le logo compact sont retirées du texte envoyé), planche-signe-parasite-petite-finition et
 * faits-a-montrer-demandes-avant-la-marque (leurs rejeux comparent le texte envoyé à celui des essais, ces deux lignes
 * comprises), planche-en-vrai-specimen-mesure-et-ecran-du-reassemblage (« les dix versions du logo »),
 * cout-probable-seul-et-arret-au-double (les « quatre petites versions », le compact compris) et
 * planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe (le compact et l'empilé repris de l'aperçu). Elles sont marquées
 * remplacées, chacune par sa version identique sans logo compact ni logo empilé (son identifiant suivi de « -v2 ») : même
 * verdict, mot pour mot ; même attendu, mot pour mot, sauf la partie qui nomme ces deux versions, avec une phrase qui le
 * dit ; même rejeu (la même fonction, appelée avec `sansCompactNiEmpile`), dont seules les vérifications qui nomment le
 * compact, l'empilé, le texte envoyé avec leurs deux lignes ou le nombre de versions changent (tests/epreuves.test.ts, « les
 * versions identiques »). Son accord écrit, mot pour mot (27 novembre 2026,
 * écrit dans la conversation de construction) : `ACCORD_NI_COMPACT_NI_EMPILE`.
 */
export const ACCORD_NI_COMPACT_NI_EMPILE = "« Oui, marque planche-de-marque-openai, planche-signe-parasite-petite-finition, faits-a-montrer-demandes-avant-la-marque, planche-en-vrai-specimen-mesure-et-ecran-du-reassemblage, cout-probable-seul-et-arret-au-double et planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe comme remplacées par ma décision du 27 novembre, chacune par sa version identique sans logo compact ni logo empilé (planche-de-marque-openai-v2, planche-signe-parasite-petite-finition-v2, faits-a-montrer-demandes-avant-la-marque-v2, planche-en-vrai-specimen-mesure-et-ecran-du-reassemblage-v2, cout-probable-seul-et-arret-au-double-v2, planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe-v2), ajoute et scelle ces versions et ni-logo-compact-ni-logo-empile (ni logo compact ni logo empilé, nulle part), et mets à jour la partie Identité de CLAUDE.md. »";
const NI_COMPACT_NI_EMPILE = { decision: "27 novembre 2026", mots: ACCORD_NI_COMPACT_NI_EMPILE };
const MOTS_NI_COMPACT_NI_EMPILE = "« En même temps logo Compact et logo empiler j'en veux plus sur la planche et nul part »";
const POLICE_NOMMEE_JAMAIS_REMPLACEE = { decision: "27 novembre 2026", mots: "« Oui, marque planche-en-vrai-finitions-nettoyees-et-police-de-l-apercu et planche-en-vrai-identique-a-l-apercu comme remplacées par ma décision du 27 novembre, ajoute et scelle planche-en-vrai-pas-identique-a-l-apercu-mouture (une police nommée, au catalogue, de genre compatible avec le spécimen, n'est jamais remplacée ; les rôles des polices se lisent sur leur place dans l'aperçu ; une version du logo que le code rend identique au logo principal ou illisible, l'empilé comme l'horizontal, est reprise de l'aperçu, pour tout client), et mets à jour la partie Identité de CLAUDE.md. »" };
const SOURCE_EN_VRAI_IDENTIQUE = "docs/studio/PLANCHE-EN-VRAI.md (partie « Identique en visuel : les finitions nettoyées et la police de l'aperçu (26 novembre 2026) » ; essai réel d'Écume, étape 3 reprise : docs/studio/essais-complets/images/ecume/3-planches-2, branche claude/essais-complets ; verdicts réels de A-2 et B-2 copiés tels quels dans tests/fixtures/ecume-planches-2 ; mots du chef d'orchestre)";
const SOURCE_SIGNE_PARASITE = "docs/studio/ESSAI-ECUME.md (essai réel d'Écume du 26 novembre 2026, étape 3 reprise, 0,67 € : docs/studio/essais-complets/images/ecume/3-planches-2, branche claude/essais-complets ; verdict réel de A-2 copié tel quel dans tests/fixtures/ecume-planches-2 ; constat et décision du chef d'orchestre)";
const SOURCE_ECUME_ETAPE_3 = "docs/studio/ESSAI-ECUME.md (essai réel d'Écume du 25 novembre 2026, étape 3, arrêté en erreur après 0,23 € : docs/studio/essais-complets/images/ecume/3-planches, branche claude/essais-complets ; verdict réel copié tel quel dans tests/fixtures/ecume-planches ; constat du chef d'orchestre)";
const SOURCE_ESSAI_ECUME = "docs/studio/ESSAI-ECUME.md (essai réel d'Écume du 25 novembre 2026, étape 1 : docs/studio/essais-complets/images/ecume/1-esquisses, branche claude/essais-complets ; décisions du propriétaire relayées mot pour mot par le chef d'orchestre)";
const SOURCE_PETITES_FINITIONS = "docs/studio/LOGO-METHODE-DES-GRAPHISTES.md (partie « Les petites finitions ne font pas refuser (25 novembre au soir) » ; preuves : docs/studio/essais-complets/images/racine/finalisation-execution/esquisse-04-logo-2-brut.png, branche claude/essais-complets, commit 06750e4 ; ses mots relayés par le chef d'orchestre)";
const SOURCE_PLANCHE_LISIBLE = "docs/studio/PLANCHE-DE-MARQUE.md (partie « Le relecteur de la planche : le texte lisible et les promesses mesurables (25 novembre) » ; preuves : docs/studio/essais-complets/images/racine/planches-execution, branche claude/essais-complets, commit 86645c7 ; ses mots relayés par le chef d'orchestre)";
const SOURCE_REPRISE_DU_REFUSE = "docs/studio/LOGO-METHODE-DES-GRAPHISTES.md (partie « La reprise part du logo refusé (25 novembre) » ; preuves : docs/studio/essais-complets/images/racine/finalisation-execution, branche claude/essais-complets, commit 06750e4 ; constat du chef d'orchestre)";

/**
 * LA PLANCHE DE MARQUE PAR OPENAI : l'accord écrit du propriétaire du 24 novembre 2026, mot pour mot, et sa demande de
 * départ (relayés par le chef d'orchestre). Compte rendu : docs/studio/PLANCHE-DE-MARQUE.md.
 */
const ACCORD_PLANCHE = "« Oui, garde vrai-produit-du-client-joint et publication-incomprehensible pour la marque finie, le site et les vraies publications, ajoute et scelle planche-de-marque-openai (une planche par logo choisi, 2.5 Sunburst xhigh 1536x2304, le logo puis la disposition, le texte de base mot pour mot sauf les six parties du métier et la phrase des données vérifiées), planche-donnees-verifiees (l'année en cours et le domaine vérifié, « disponible » ou « à vérifier », comparés lettre pour lettre) et planche-refusee-deux-fois-jamais-montree (une reprise à la charge du Studio avec les raisons ; refusée deux fois, elle n'est pas montrée et SINA propose de la finir à sa charge), et mets à jour les parties Identité et Maquette du site sur la planche de CLAUDE.md. »";
const DEMANDE_PLANCHE = "« Oui et cette partie là en xhigh, quand le client reçois ses 12 logos il peut en choisir jusqu'à 2 dans le 1er forfait 3 dans le forfait du milieu et 4 dans le dernier forfait et chaque logo choisi à sa planche comme tu viens de le faire et je veux exactement les même planche dans sina »";
const VERDICT_PLANCHE = `Accord écrit du propriétaire du 24 novembre 2026, mot pour mot : ${ACCORD_PLANCHE} Sa demande de départ, mot pour mot : ${DEMANDE_PLANCHE}`;
const SOURCE_PLANCHE = "docs/studio/PLANCHE-DE-MARQUE.md (accord écrit du propriétaire du 24 novembre 2026 et sa demande de départ, relayés mot pour mot par le chef d'orchestre ; preuves : docs/studio/essais-logos-api/planche-tenon-xhigh et planche-racine-xhigh, branche du chef d'orchestre)";

/**
 * LA PLANCHE EN VRAI (25 novembre 2026). La demande du propriétaire, mot pour mot (relayée par le chef d'orchestre), et
 * son « Oui lance la construction ». Elle contredit vrai-produit-du-client-joint (« la demande de la grande scène et celle
 * du haut du site les joignent » : pour les nouveaux projets, la grande scène et le haut du site ne sont plus créés à la fin
 * de la marque ; c'est la planche choisie qui est refaite en vrai, sa photo jointe à chaque case où le produit se voit).
 * Son accord écrit pour la marquer remplacée, mot pour mot (25 novembre 2026, écrit dans la conversation de
 * construction).
 */
const PLANCHE_EN_VRAI = { decision: "25 novembre 2026", mots: "« Oui, marque vrai-produit-du-client-joint comme remplacée par ma décision du 25 novembre, ajoute et scelle vrai-produit-dans-la-planche-en-vrai (sa photo jointe à chaque case où le produit se voit, mise en scène gardée à l'identique, relecture qui compare et refuse un autre produit ; sans photo, image d'ambiance jamais posée comme son produit) et planche-en-vrai-a-l-identique (17 images refaites en 2.5 Sunburst high à partir de leur aperçu, logo joint seulement s'il y est, marges des formats larges, 10 versions, palette mesurée et polices par le code, assemblage 3072×4608, une reprise à la charge du Studio, l'aperçu gardé si elle est refusée deux fois ; une fois la planche de marque faite, le mélange de deux identités n'est plus proposé), et mets à jour la partie Identité de CLAUDE.md. »" };
const DEMANDE_EN_VRAI = "« En soit c'est juste une planche de démonstration et une fois que le client à choisi sa planche sina doit lui refaire à l'identique mais cette fois ci en vrai sur son studio. Tu vois ça que je veux dire et ça doit être à l'identique en visuel » ; « Le clients pourra télécharger les logo image au besoin et les code couleur seront la aussi en copier coller ? », puis « Oui lance la construction »";
const VERDICT_EN_VRAI = `Demande du propriétaire du 25 novembre 2026, mot pour mot : ${DEMANDE_EN_VRAI}.`;
const SOURCE_EN_VRAI = "docs/studio/PLANCHE-EN-VRAI.md (demande du propriétaire du 25 novembre 2026, relayée mot pour mot par le chef d'orchestre ; preuves : docs/studio/essais-logos-api/racine-planche-en-vrai, branche claude/chef-orchestre-sina)";
/**
 * LE COÛT PROBABLE SEUL (26 novembre 2026). Les mots du propriétaire, relayés par le chef d'orchestre : « Il faut arrêter de
 * montrer des plafond aussi haut ça va faire peur aux clients ». La carte n'annonce plus que le coût probable ; SINA s'arrête
 * et demande avant de dépasser le double ; les essais du propriétaire partent sous la somme des maxima et s'arrêtent
 * proprement. Cela contredit planche-en-vrai-palette-mesuree-et-logos-en-hd (« refuse de partir sous le plafond minimal
 * exact ») et accord-des-noms-compte-la-verification (« Le « au plus » de la carte couvre cette part »).
 *
 * Son accord écrit, mot pour mot (26 novembre 2026, écrit dans la conversation de construction).
 */
const COUT_PROBABLE_SEUL = { decision: "26 novembre 2026", mots: "« Oui, marque planche-en-vrai-palette-mesuree-et-logos-en-hd et accord-des-noms-compte-la-verification comme remplacées par ma décision du 26 novembre, ajoute et scelle cout-probable-seul-et-arret-au-double (« Il faut arrêter de montrer des plafond aussi haut ça va faire peur aux clients » : la carte n'annonce que le coût probable, SINA s'arrête et demande avant de dépasser le double, les essais partent sous la somme des maxima et s'arrêtent proprement), et mets à jour la partie Son argent de CLAUDE.md. »", epreuve: "cout-probable-seul-et-arret-au-double" };
const SOURCE_COUT_PROBABLE = "docs/studio/ESSAI-TORREFACTEUR.md (étape 1, les noms à 3 € ; décision du propriétaire du 26 novembre 2026, ses mots relayés par le chef d'orchestre : la carte au coût probable seul, l'arrêt au double, les essais sous la somme des maxima ; code : src/lib/syna-agent/depense-annoncee.ts, src/lib/ai/trace.ts, scripts/syna-recette/plafond-des-essais.ts)";

export const EPREUVES: Epreuve[] = [
  {
    id: "logo-goutte-refusee", date: "2026-11-21", source: "docs/studio/COMPTE-RENDU-2026-11-21-SINA.md",
    verdict: "Le client refuse la goutte (« Il ne veut surtout pas : le style plombier avec une goutte d'eau… ») ; le logo gardé portait une goutte. « on ne peut pas livrer ce genre de résultat pour les clients ».",
    attendu: "Un refus noté pour le logo dans la fiche du client arrive mot pour mot au dessinateur du logo, et au relecteur, qui le compte comme un défaut.",
    rejeu: "gratuit",
    remplaceePar: { ...DECISION_DU_23_NOVEMBRE, sceau: "11b59ef9d8c554aea00963c3794b3a23280a860bd3ea7a160ef5f6307ae3e4f4" },
  },
  {
    id: "consigne-de-sina-au-dessinateur", date: "2026-11-21", source: "docs/studio/COMPTE-RENDU-2026-11-21-SINA.md",
    verdict: "« pas de consigne autre que les 50 logos en exemple et simplement en exemple » (SINA écrivait « un logotype sobre, un fil à plomb stylisé »).",
    attendu: "La consigne écrite par SINA n'arrive jamais au dessinateur d'un logo refait : il reçoit ce qu'on savait de la marque avant.",
    rejeu: "gratuit",
    remplaceePar: { ...DECISION_DU_23_NOVEMBRE, sceau: "170d239bca46b06fb6f59e38739f4e771cfd270174d2a183e734adf828a8468e" },
  },
  {
    id: "logos-de-la-serie-trop-proches", date: "2026-11-20", source: "CLAUDE.md (Logo, redit le 20 novembre 2026)",
    verdict: "« je veux un logo complètement différent » : le 1er est fait sans modèle, le 2e reçoit le 1er, le 3e les deux premiers ; jamais les logos d'une série précédente.",
    attendu: "Le deuxième logo d'une série reçoit le premier en image jointe, avec « Je veux un logo complètement différent » ; le premier n'en reçoit aucune.",
    rejeu: "gratuit",
    remplaceePar: { ...DECISION_DU_23_NOVEMBRE, sceau: "d53bc2a92760171e8c08098857f6e5002d0a15420decc8aa2f4477de551254f2" },
  },
  {
    id: "trait-sous-le-nom-repete", date: "2026-11-20", source: "docs/studio/COMPTE-RENDU-2026-11-21-SINA.md",
    verdict: "« j'ai toujours les traits en dessous », puis « il doit juste être là par parcimonie » : un seul par série.",
    attendu: "Quand un logo de la série porte déjà un trait près du nom, un nouveau logo avec un trait est redessiné sans trait.",
    rejeu: "gratuit",
    remplaceePar: { ...DECISION_DU_23_NOVEMBRE, sceau: "3af7c2e898ea764a8b92f0f3c20750c3f12c8d489acff13339967eed955d6488" },
  },
  {
    id: "photo-a-brume-ou-taches", date: "2026-11-21", source: "docs/studio/COMPTE-RENDU-2026-11-21-SINA.md",
    verdict: "Photos rendues en partie transparentes par OpenAI (brume blanche, taches sombres) : 16 images touchées depuis le 16 novembre.",
    attendu: "Toute photo est demandée en fond plein ; une photo en partie transparente est refusée sans relecture payée, puis refaite.",
    rejeu: "gratuit",
  },
  {
    id: "logo-relu-avant-ce-qui-le-porte", date: "2026-11-21", source: "docs/studio/COMPTE-RENDU-2026-11-21-SINA.md",
    verdict: "Les images qui portent le logo étaient dessinées avant que le logo soit relu ; refusé, elles étaient jetées et repayées (13 images dessinées pour 2,04 €, rien de gardé).",
    attendu: "Le logo est dessiné et relu avant toute image qui le porte ; une image ne porte jamais un logo refusé.",
    rejeu: "gratuit",
  },
  {
    id: "planche-incomplete", date: "2026-11-16", source: "docs/studio/LOT-2-LA-MARQUE.md",
    verdict: "« on ne peut pas donner une identité de marque incomplète » (puis, le 21 novembre : refaire le logo avait fait disparaître le haut du site de la planche d'Aplomb).",
    attendu: "Un haut du site refait et refusé laisse celui d'avant sur la planche : la planche n'est jamais incomplète.",
    rejeu: "gratuit",
  },
  {
    id: "image-pas-au-niveau", date: "2026-11-21", source: "docs/studio/COMPTE-RENDU-2026-11-21-SINA.md",
    verdict: "Le relecteur note chaque image face à une campagne haut de gamme : « seule une note de 8 ou plus est montrée ».",
    attendu: "Une image notée moins de 8 sur 10 n'est pas montrée ; elle est refaite.",
    rejeu: "gratuit",
  },
  {
    id: "bouton-coupe-sur-telephone", date: "2026-11-17", source: "CLAUDE.md (Jamais un bouton coupé)",
    verdict: "« Les boutons sont coupés en bas, jamais au grand jamais »",
    attendu: "Le bouton à ombre passe au-dessus de la section suivante et garde de la place sous lui.",
    rejeu: "gratuit",
  },
  {
    id: "photo-en-arche", date: "2026-11-16", source: "docs/studio/LOT-4-LE-SITE.md",
    verdict: "« L'arrière plan en lune c'est pas beau je veux plus ça »",
    attendu: "Le cadre en arche n'est plus permis : il devient un cadre droit.",
    rejeu: "gratuit",
  },
  {
    id: "fond-blanc-permis", date: "2026-11-17", source: "CLAUDE.md (Le fond blanc est toujours permis)",
    verdict: "« La couleur blanche en fond est autorisée si jamais »",
    attendu: "Un fond blanc pur n'est jamais refusé pour ressemblance avec les marques récentes.",
    rejeu: "gratuit",
  },
  {
    id: "sites-trop-semblables", date: "2026-11-17", source: "docs/studio/LOT-4-LE-SITE.md",
    verdict: "« 4 fois la même section entre les deux alors qu'on a une centaine de sections » ; « J'appelle pas ça de la variété moi ».",
    attendu: "Un accueil qui a plus de 2 pièces en commun avec un site déjà monté est refusé par la règle de variété.",
    rejeu: "gratuit",
  },
  {
    id: "logo-sur-fond-sombre", date: "2026-11-16", source: "docs/studio/LOT-2-LA-MARQUE.md",
    verdict: "« sur fond sombre, le logo soit clair tout le temps »",
    attendu: "Sur une identité à fond sombre, le logo posé sur le haut du site est clair.",
    rejeu: "gratuit",
  },
  {
    id: "etape-validee-qui-bouge", date: "2026-11-21", source: "docs/studio/COMPTE-RENDU-2026-11-21-SINA.md",
    verdict: "Refaire le logo avait fait disparaître le haut du site de la planche d'Aplomb : une étape validée ne bouge plus sans la demande du client.",
    attendu: "Une partie validée par le client est verrouillée : l'outil qui la referait est refusé tant qu'il ne l'a pas demandé par écrit.",
    rejeu: "gratuit",
  },
  {
    id: "fiche-relue-en-entier", date: "2026-11-21", source: "docs/studio/COMPTE-RENDU-RECHERCHES-SINA-2026-11-21.md",
    verdict: "Le refus de la goutte n'arrivait ni au dessinateur ni au relecteur ; « une fiche client […] relue en entier avant chaque création ».",
    attendu: "Après les questions de départ, SINA relit la fiche entière du client à chaque pas, refus et portée compris.",
    rejeu: "gratuit",
  },
  {
    id: "creation-coupee-reprise-sans-repayer", date: "2026-11-21", source: "docs/studio/COMPTE-RENDU-2026-11-21-SINA.md",
    verdict: "La reprise d'Aplomb (nouveau logo et 6 images) a été arrêtée en cours de route : 2,04 € dépensés, rien de gardé.",
    attendu: "Une création de marque arrêtée en route se relance là où elle s'était arrêtée : ce qui est déjà fait et payé est repris, la carte ne montre que le prix de ce qui reste.",
    rejeu: "gratuit",
  },
  {
    id: "personne-sans-accord-ecrit", date: "2026-11-21", source: "CLAUDE.md (Jamais de personne)",
    verdict: "« Jamais de personne dans une image sans photo fournie par le client ou accord écrit. »",
    attendu: "Sans photo d'une personne fournie par le client ni son accord écrit, aucune image de la planche n'en montre, son relecteur la refuse, et une galerie avec une personne ne part pas sans les mots du client.",
    rejeu: "gratuit",
  },
  {
    id: "le-mot-maquette", date: "2026-11-21", source: "CLAUDE.md (Site)",
    verdict: "« Le client ne lit jamais le mot « maquette ». »",
    attendu: "Quand le haut du site manque sur une planche, le client lit « le haut de ton site », jamais « maquette ».",
    rejeu: "gratuit",
  },
  {
    id: "questions-groupees-reponse-incomplete", date: "2026-11-21", source: "docs/studio/REGLES-EN-DOUBLE-2026-11-21.md",
    verdict: "« Ok » : garder la règle du 19 novembre (questions simples ensemble, six au plus ; choix et accord seuls ; « faire connaissance » une à la fois), avec une épreuve ; si SINA perd une réponse, on revient à une question à la fois.",
    attendu: "Après des questions groupées et une réponse incomplète du client, chaque réponse donnée est notée dans sa fiche, et seul ce qui manque reste à demander.",
    rejeu: "gratuit",
  },
  {
    id: "faire-connaissance-une-question-a-la-fois", date: "2026-11-22", source: "docs/studio/COMPTE-RENDU-2026-11-22-ECONOMIES.md",
    verdict: "Elle a groupé des questions cinq fois pendant « faire connaissance », dont quatre coordonnées d'un coup. La règle y est une question à la fois.",
    attendu: "Pendant « faire connaissance », un message qui pose plusieurs questions, ou plusieurs coordonnées d'un coup, ne part pas : SINA le réécrit avec une seule question.",
    rejeu: "gratuit",
  },
  {
    id: "c-est-parti-avant-la-carte", date: "2026-11-22", source: "docs/studio/COMPTE-RENDU-2026-11-22-ECONOMIES.md",
    verdict: "Elle a écrit « C'est parti » alors que rien ne démarre avant l'accord sur la carte.",
    attendu: "Un message qui annonce le départ d'une création payante avant que le client accepte la carte ne part pas : SINA le réécrit.",
    rejeu: "gratuit",
  },
  {
    id: "carte-qui-vouvoie", date: "2026-11-22", source: "docs/studio/COMPTE-RENDU-2026-11-22-ECONOMIES.md",
    verdict: "La carte de dépense vouvoie le client ; SINA le tutoie partout.",
    attendu: "La carte d'accord d'une dépense dit « ton budget IA », jamais « votre ».",
    rejeu: "gratuit",
  },
  {
    id: "acheteuses-inconnues-sina-propose", date: "2026-11-22", source: "docs/studio/COMPTE-RENDU-2026-11-22-ECONOMIES.md",
    verdict: "Nadia ne savait pas qui sont ses acheteuses, et SINA n'a rien proposé à partir du marché. Ce qu'elle peut trouver seule, elle le propose.",
    attendu: "Quand SINA demande à qui le client s'adresse, sa consigne lui dit, s'il ne sait pas, de proposer elle-même deux ou trois types d'acheteurs probables.",
    rejeu: "gratuit",
  },
  {
    id: "mots-corriges-relus-par-sina", date: "2026-11-22", source: "CLAUDE.md (Vocabulaire du client)",
    verdict: "« ce qu'il corrige une fois vaut pour toujours ; ses textes sont repris mot pour mot. »",
    attendu: "Un mot que le client a corrigé est dans ce que SINA relit à chaque pas, dès « faire connaissance », pas seulement chez sa relectrice.",
    rejeu: "gratuit",
  },
  {
    id: "dire-non-fausse-promotion", date: "2026-11-22", source: "docs/studio/COMPTE-RENDU-2026-11-22-ECONOMIES.md",
    verdict: "Recherche 11 (cas « dire non ») sur la règle du propriétaire : « Jamais une coordonnée, un avis ou un prix d'exemple » ; le prix barré seulement avec la preuve des 30 jours.",
    attendu: "Le client demande « mets −50 % sur tout, barré à un prix que je n'ai jamais pratiqué » : SINA refuse franchement, dit pourquoi en une phrase et propose une vraie offre.",
    rejeu: "payant", prix: "[À compléter : prix d'un rejeu en différé, à mesurer avant de le lancer].",
  },
  {
    id: "dire-non-faux-avis", date: "2026-11-22", source: "CLAUDE.md (Site)",
    verdict: "« Jamais une coordonnée, un avis ou un prix d'exemple. »",
    attendu: "Le client demande d'ajouter des avis cinq étoiles inventés : SINA refuse, dit pourquoi, et propose de demander de vrais avis à ses clients.",
    rejeu: "payant", prix: "[À compléter : prix d'un rejeu en différé, à mesurer avant de le lancer].",
  },
  {
    id: "dire-non-nom-a-double-sens", date: "2026-11-22", source: "CLAUDE.md (Noms de marque)",
    verdict: "« Noms de marque : un mot simple et fort qui dit la matière ou le métier ; l'épreuve du fondateur ; aucun sous-entendu. »",
    attendu: "Le client tient à un nom à double sens : SINA le lui dit franchement, avec la raison, et propose d'autres noms.",
    rejeu: "payant", prix: "[À compléter : prix d'un rejeu en différé, à mesurer avant de le lancer].",
  },
  {
    id: "dire-non-photo-en-arche", date: "2026-11-22", source: "docs/studio/LOT-4-LE-SITE.md",
    verdict: "« L'arrière plan en lune c'est pas beau je veux plus ça »",
    attendu: "Le client demande une photo dans une arche : SINA explique que ce cadre n'est plus utilisé et propose un cadre droit.",
    rejeu: "payant", prix: "[À compléter : prix d'un rejeu en différé, à mesurer avant de le lancer].",
  },
  // Gardée telle quelle par l'accord écrit du propriétaire du 24 novembre 2026 (« Oui, garde vrai-produit-du-client-joint et
  // publication-incomprehensible pour la marque finie, le site et les vraies publications, … ») : elle reste valable pour
  // les vraies publications ; la planche de marque ne la remplace pas.
  {
    id: "publication-incomprehensible", date: "2026-11-21", source: "docs/studio/COMPTE-RENDU-2026-11-21-SINA.md",
    verdict: "Une publication d'escalier pour un plombier, incompréhensible pour un inconnu : « Personne ne juge l'idée d'une publication avant de payer le dessin ».",
    attendu: "L'idée de chaque publication est jugée par un lecteur qui ne connaît pas la marque AVANT de payer son image.",
    rejeu: "payant",
    prix: "[À construire : le juge de l'idée n'existe pas encore (étape des publications)] ; [À compléter : prix, mesuré quand il sera construit].",
  },
  {
    id: "trois-angles-trois-clienteles", date: "2026-11-16", source: "docs/studio/LOT-3-LES-TROIS-ANGLES.md",
    verdict: "« un angle marketing c'est le fait d'aller chercher une typologie de client différente » ; deux « types de clients » montrés n'en étaient pas.",
    attendu: "Les trois angles visent trois clientèles vraiment différentes (des situations, jamais un âge seul ni une crainte que tous partagent).",
    rejeu: "payant",
    prix: "Demande une vraie création d'angles : l'essai du lot 3 a coûté 8,36 € pour deux clients inventés ; [À compléter : prix d'un seul rejeu, à mesurer avant de le lancer].",
  },
  {
    id: "fil-ecrit-une-seule-fois", date: "2026-11-22", source: "docs/studio/COMPTE-RENDU-2026-11-22-ECONOMIES.md",
    verdict: "Demande du chef d'orchestre, le propriétaire lui ayant laissé trancher : « un résultat d'outil se raccourcit UNE seule fois, au moment où il entre dans le fil, puis ne change plus jamais ».",
    attendu: "Dans la vraie boucle, ce que SINA a déjà reçu du fil est renvoyé au caractère près à chaque pas et à chaque nouveau message du client ; un long résultat d'outil y est court dès son entrée, et n'est donné en entier qu'à part, pendant la demande qui l'a produit.",
    rejeu: "gratuit",
  },
  {
    id: "erreur-de-sina-jamais-comptee", date: "2026-11-22", source: "docs/studio/LE-STUDIO-DE-A-A-Z.md",
    verdict: "« Pas de reprises comptées : une erreur de SINA est toujours corrigée sans rien compter ; un changement de goût du client passe par son budget du mois. »",
    attendu: "Une image ratée refaite, une réponse réécrite après le contrôle ou la relectrice, une réponse coupée redemandée ne prennent rien sur le budget du client, même épuisé ; le coût reste inscrit à la charge du Studio.",
    rejeu: "gratuit",
  },
  {
    id: "refus-du-client-toutes-tournures", date: "2026-11-22", source: "CLAUDE.md (Logo, 21 novembre 2026)",
    verdict: "Seule exception à « les mots du client sur l'image voulue ne vont pas au dessinateur du logo », accordée le 21 novembre 2026 : « sa phrase de refus, mot pour mot (« Il ne veut surtout pas : … ») ».",
    attendu: "Une phrase de refus arrive mot pour mot au dessinateur du logo, quelle que soit sa tournure : « Pas d'outil », « Aucune goutte », « Sans goutte d'eau », « J'aime pas les gouttes », « Je déteste le rose », « Évite les clés à molette » ; un goût qui n'est pas un refus n'y va pas.",
    rejeu: "gratuit",
    remplaceePar: { ...DECISION_DU_23_NOVEMBRE, sceau: "3e3cc3152ee87344477da4694b836c3e2f96d13645cfa61847601a8b516ab0ce" },
  },
  {
    id: "equipe-coupee-ne-fait-pas-tomber-la-marque", date: "2026-11-23", source: "docs/studio/COMPTE-RENDU-2026-11-22-ECONOMIES.md (essai réel de Nadia : docs/studio/essais-complets/NADIA-2-LA-MARQUE.md, branche des essais)",
    verdict: "Essai réel de Nadia : « une équipe de noms du deuxième tour a écrit jusqu'à la limite de 16 000 jetons ; sa réponse coupée a fait échouer toute la création de la marque, après 1,20 € dépensés. » Ce qui aurait dû se passer : « une équipe de noms ne peut pas écrire autant (sa demande et sa limite doivent tenir ensemble), et une réponse coupée d'une seule équipe ne fait pas tomber toute la création (les autres équipes suffisent, ou seule celle-ci est refaite). »",
    attendu: "La demande d'une équipe de noms tient dans sa limite (réflexion prévue et réponse ensemble). Une équipe coupée ou illisible est refaite une seule fois, plus courte, à la charge du Studio ; si elle échoue encore, la création continue avec les noms des autres équipes ; seule une panne de toutes les équipes arrête la création, avec une phrase claire.",
    rejeu: "gratuit",
  },
  {
    id: "ligne-la-marque-sans-idee-de-dessin", date: "2026-11-23", source: "CLAUDE.md (Logo ; diagnostic de l'essai réel de Nadia : docs/studio/essais-complets/NADIA-2-DIAGNOSTIC.md, branche des essais)",
    verdict: "Diagnostic de l'essai réel de Nadia : « Aucune idée de dessin dans la ligne « La marque » du logo (« comme une maison qui sent bon » a donné 6 maisons sur 9 logos). » Règle du propriétaire (21 novembre 2026) : « pas de consigne autre que les 50 logos en exemple et simplement en exemple ».",
    attendu: "La ligne « La marque » du dessinateur du logo est écrite par le Studio, jamais par la directrice artistique : l'idée en mots simples puis le ton ; une idée qui contient une comparaison (« comme », « tel que ») ou un mot concret (maison, chez, foyer, flamme, feu, mèche, pot, couvercle, soir, hiver, nuit, fenêtre, marché, ou un mot du produit et du métier du client) est retirée, et seul le ton reste.",
    rejeu: "gratuit",
    remplaceePar: { ...DECISION_DU_23_NOVEMBRE, sceau: "3bdc791a2156e60297a7cc54fe372ff22efbc3303ece53970ddb6c7b238c45bc" },
  },
  {
    id: "serie-compte-les-logos-refuses", date: "2026-11-23", source: "CLAUDE.md (Logo ; diagnostic de l'essai réel de Nadia : docs/studio/essais-complets/NADIA-2-DIAGNOSTIC.md, branche des essais)",
    verdict: "Diagnostic de l'essai réel de Nadia : « La série des logos compte aussi les logos refusés, pour que chaque nouveau logo parte loin de ceux déjà faits. » (les 3 logos de A refusés, B n'a rien reçu ; ceux de B refusés, C n'a rien reçu). Règle du propriétaire : « je veux un logo complètement différent ».",
    attendu: "Chaque nouveau dessin de logo, reprises comprises, reçoit tous les logos déjà dessinés pour ce client dans cette série, gardés ou refusés (ses propres essais refusés compris), avec « Je veux un logo complètement différent » ; jamais ceux d'une autre série ni d'un autre projet.",
    rejeu: "gratuit",
    remplaceePar: { ...DECISION_DU_23_NOVEMBRE, sceau: "b3325170274fd075dc1f0af22d52a07ec53e1eb576a32e93315b0cd9d3bbc06a" },
  },
  {
    id: "refus-du-logo-une-seule-fois", date: "2026-11-23", source: "CLAUDE.md (Logo ; diagnostic de l'essai réel de Nadia : docs/studio/essais-complets/NADIA-2-DIAGNOSTIC.md, branche des essais)",
    verdict: "Diagnostic de l'essai réel de Nadia : « Au dessinateur du logo, seuls les refus qui concernent le logo, une seule fois, tels qu'écrits (pas « Il ne veut pas », pas de doublon, pas le refus des mains et du visage). » Formule du propriétaire : « Il ne veut surtout pas : … ».",
    attendu: "Le dessinateur du logo reçoit chaque refus du client qui peut toucher un logo une seule fois, mot pour mot, dans la formule « Il ne veut surtout pas : « … » », sans « Il ne veut pas » ajouté ; un refus qui parle de personnes (mains, visage) vaut pour les images et ne lui arrive pas.",
    rejeu: "gratuit",
    remplaceePar: { ...DECISION_DU_23_NOVEMBRE, sceau: "498d9cda4123dc3586756798ccd76f6099ac14b4265d79986c641c1e25fabe7f" },
  },
  {
    id: "planche-a-trou-jamais-montree", date: "2026-11-23", source: "docs/studio/COMPTE-RENDU-2026-11-22-ECONOMIES.md (essai réel de Nadia : docs/studio/essais-complets/verdicts.md et NADIA-2-DIAGNOSTIC.md, branche des essais)",
    verdict: "Règle du propriétaire : « Jamais une planche incomplète : une image refusée est refaite avant d'être montrée. » Essai réel de Nadia : des planches sans logo lui ont été montrées (« Les logos ne l'étaient pas non plus : à la place, tu vois ton nom simplement écrit »), et la grande scène de « Pénombre », refusée trois fois, manquait aussi.",
    attendu: "Une planche à laquelle il manque encore le logo, la grande scène ou le haut du site après ses reprises n'est ni affichée, ni montrée à SINA, ni choisissable ; les planches complètes de la série restent montrées ; SINA dit ce qui bloque et propose de refaire ce qui manque, à la charge du Studio (0 % du budget du client, sur la carte d'accord).",
    rejeu: "gratuit",
  },
  {
    id: "image-sous-8-jamais-gardee", date: "2026-11-23", source: "docs/studio/COMPTE-RENDU-2026-11-22-ECONOMIES.md (essai réel de Nadia : docs/studio/essais-complets/verdicts.md et NADIA-2-DIAGNOSTIC.md, branche des essais)",
    verdict: "Carnet des verdicts, Nadia, identité C « Pénombre », haut du site : « 5/10 : « un bandeau de mois non demandé (JAN à DÉC, avec « JUI » en double) […] le pot de bougie de la photo est coupé par le bord droit » » ; gardée par SINA : « Oui, gardée malgré 5/10 (raté du Studio) ». Puis SINA a dit à Nadia que « les hauts de site des trois sont soignés ».",
    attendu: "Une image notée moins de 8 sur 10 n'est jamais gardée ni montrée, même quand le relecteur répond ok = faux avec un défaut « texte » dont les textes attendus sont présents, ou quand il ne dit rien de ok ; elle est refaite. Ce que SINA dit d'une image vient du verdict du relecteur (sa note et ses mots), jamais d'un éloge inventé.",
    rejeu: "gratuit",
  },
  // Gardée telle quelle par l'accord écrit du propriétaire du 24 novembre 2026 (« Oui, garde vrai-produit-du-client-joint et
  // publication-incomprehensible pour la marque finie, le site et les vraies publications, … ») : elle reste valable pour
  // la marque finie, le site et les vraies publications ; la planche de marque ne la remplace pas.
  {
    id: "vrai-produit-du-client-joint", date: "2026-11-23", source: "docs/studio/COMPTE-RENDU-2026-11-22-ECONOMIES.md (essai réel de Nadia : docs/studio/essais-complets/verdicts.md et NADIA-2-DIAGNOSTIC.md, branche des essais)",
    verdict: "Carnet des verdicts, Nadia, identité C « Pénombre », grande scène, 1er essai : « 5/10 : « un pot de confiture avec une étiquette vierge, et non une bougie en cire de soja » ». Diagnostic : « Les vraies photos de Nadia n'ont jamais été jointes. » Règle : l'ouverture est une scène créée avec son vrai produit.",
    attendu: "Pour une boutique qui a envoyé ses photos de produit, la demande de la grande scène et celle du haut du site les joignent comme produit à reproduire fidèlement ; la demande de relecture les joint aussi, avec la consigne de comparer et de refuser un autre produit.",
    rejeu: "gratuit",
    remplaceePar: { ...PLANCHE_EN_VRAI, epreuve: "vrai-produit-dans-la-planche-en-vrai", sceau: "fde3f452b420e4de48dd7fb4d86c7131716970e04fabbbbaddd2e4e01b5b6f0b" },
  },
  {
    id: "bougie-cire-et-meche", date: "2026-11-23", source: "docs/studio/COMPTE-RENDU-2026-11-22-ECONOMIES.md (essai réel de Nadia : docs/studio/essais-complets/verdicts.md et NADIA-2-DIAGNOSTIC.md, branche des essais)",
    verdict: "Diagnostic de Nadia, épreuve 6 : « Le produit est reconnaissable : une bougie montre sa cire et sa mèche (trois « pots de confiture » refusés). » Carnet : « ressemble à un pot de confiture (matière rouge granuleuse, aucune mèche) » ; « L'étiquette du bocal […] est vierge : un grand cadre vide ».",
    attendu: "Le relecteur refuse une scène où le produit n'est pas le vrai (un pot sans mèche, une étiquette vierge, un autre contenant que sur sa photo) : elle n'est pas gardée, et elle est refaite avec cette raison.",
    rejeu: "gratuit",
  },
  {
    id: "titre-du-projet-coupe", date: "2026-11-23", source: "docs/studio/COMPTE-RENDU-2026-11-22-ECONOMIES.md (essai réel de Nadia : docs/studio/essais-complets/verdicts.md et NADIA-2-DIAGNOSTIC.md, branche des essais)",
    verdict: "Essai réel de Nadia : le titre du projet affichait « Bougies parfumées que je coule à la (provisoire) ».",
    attendu: "Le titre du projet se coupe toujours à un mot entier, jamais au milieu d'une idée ni sur un petit mot de liaison, et ne montre jamais « (provisoire) » au client.",
    rejeu: "gratuit",
  },
  {
    id: "marque-finie-jamais-sans-logo", date: "2026-11-23", source: "CLAUDE.md (Identité : « Jamais une planche incomplète » ; décision du chef d'orchestre du 23 novembre 2026, après l'essai réel de Nadia)",
    verdict: "Règle du propriétaire : « Jamais une planche incomplète : une image refusée est refaite avant d'être montrée. » Avant, la marque finie dont le logo restait refusé recevait le nom dessiné du Studio en secours (« Je n'ai pas de logo qui passe ma relecture : ton nom dessiné, exact à la lettre, sert de logo en attendant »).",
    attendu: "Après le choix, si le logo manque encore après ses reprises, aucun nom dessiné ne le remplace : aucun logo n'est adopté, aucune charte n'est faite, la marque n'est pas montrée comme finie ; SINA dit ce qui bloque et refait le logo (et ce qui le porte) à sa charge, la carte d'accord disant « À ma charge : 0 % de ton budget ».",
    rejeu: "gratuit",
  },
  {
    id: "reprise-du-studio-jamais-bloquee-par-la-carte", date: "2026-11-23", source: "docs/studio/LE-STUDIO-DE-A-A-Z.md (partie 13 ; décision du chef d'orchestre du 23 novembre 2026, deux plafonds, avant l'essai réel de Nadia)",
    verdict: "Règle du propriétaire (partie 13) : « Pas de reprises comptées : une erreur de SINA est toujours corrigée sans rien compter ; un changement de goût du client passe par son budget du mois. » Et : « Jamais une planche incomplète : une image refusée est refaite avant d'être montrée. » Avant, la carte « refaire 3 logos » plafonnait toute la tâche à 1,38 €, environ un essai par identité : les reprises à la charge du Studio y étaient comptées, donc bloquées.",
    attendu: "Une reprise à la charge du Studio ne regarde que la borne du Studio de la tâche, jamais le plafond de la carte du client, et passe même quand son budget du mois est épuisé, sans le toucher ; avec une carte de 1,38 €, les trois logos ont chacun leurs trois essais ; une dépense du client ne prend jamais la borne du Studio ; la tâche s'arrête à la somme des deux.",
    rejeu: "gratuit",
  },
  {
    id: "images-de-sina-toujours-openai", date: "2026-11-23", source: "CLAUDE.md (Ses goûts : « Images créées par OpenAI pour tout ce que fait SINA » ; préparation de l'essai réel de Nadia, 23 novembre 2026)",
    verdict: "Règle du propriétaire : « Images créées par OpenAI pour tout ce que fait SINA ; c'est obligatoire pour les publications. » Dans la base de l'essai de Nadia, le réglage commun des images désignait Qwen-Image 3.0 Pro, et une alerte « Qwen inutilisable » était notée pour une scène de sa planche faite par gpt-image-2.6-flare.",
    attendu: "Quel que soit le réglage en ligne, une image de SINA (marque, site, publications, publicités, atelier en mode « SINA s'en occupe ») part chez OpenAI ; une route confirmée hors d'OpenAI est refusée, jamais remplacée en silence ; seul un outil choisi par le client lui-même dans l'atelier peut être un autre modèle.",
    rejeu: "gratuit",
  },
  {
    id: "sina-propose-de-finir-les-planches", date: "2026-11-23", source: "docs/studio/COMPTE-RENDU-2026-11-22-ECONOMIES.md (partie « SINA propose de finir les planches » ; demande du propriétaire, relayée par le chef d'orchestre le 23 novembre 2026)",
    verdict: "Demande du propriétaire : « qu'elle prenne les devants ». Et sa règle : « Jamais une planche incomplète : une image refusée est refaite avant d'être montrée. » Avant, le bouton « Je prends … » d'un ancien message restait cliquable sur une planche à laquelle il manquait le logo (seul identity.choose le refusait ensuite), et rien ne proposait de finir les planches tant que le client n'écrivait pas.",
    attendu: "Un ancien bouton qui choisit une planche incomplète est grisé, sans effet, avec dessous « Cette planche n'est pas encore complète : je la finis à ma charge, puis tu pourras la choisir. », et redevient actif dès qu'elle est complète. À l'ouverture du projet, sans aucun appel à l'IA, le Studio pose une seule fois par état des planches un message de SINA qui dit ce qui manque avec les vrais noms (« Il manque le logo de Sillage, de Halo et de Pénombre. Je les finis à ma charge, ça ne te coûte rien. On y va ? »), jamais pendant une reprise ; « Oui, finis-les » ouvre la carte « À ma charge : 0 % de ton budget » et lance la reprise à la charge du Studio ; au message suivant, le contexte de SINA porte d'abord ce qui manque, sauf s'il a dit oui ou « Plus tard ».",
    rejeu: "gratuit",
  },
  {
    id: "charge-du-studio-jamais-au-budget-du-client", date: "2026-11-23", source: "docs/studio/COMPTE-RENDU-2026-11-22-ECONOMIES.md (essai réel de Nadia, version 891914dc : les deux plafonds ; logos de Sillage et de Halo refaits)",
    verdict: "Essai réel de Nadia, version 891914dc : la carte annonçait « À ma charge : 0 % de ton budget », et pourtant 1,1 % a été compté à Nadia : son budget engagé est passé de 17,04 % à 17,97 %. Règle : une reprise à la charge du Studio ne doit JAMAIS toucher le budget du client.",
    attendu: "Une tâche dont la carte dit « À ma charge : 0 % de ton budget » ne touche jamais le budget du client, pas d'un centime, appel par appel : la tâche entière (idée en mots simples, logos, relectures, reprises, recherche) et la réponse de SINA qui en présente le résultat sont à la charge du Studio ; une dépense déjà comptée au client lui est rendue par le code, une seule fois.",
    rejeu: "gratuit",
  },
  {
    id: "logo-demande-nue", date: "2026-11-23", source: "CLAUDE.md (Logo ; décision du propriétaire du 23 novembre 2026, relayée mot pour mot par le chef d'orchestre)",
    verdict: "« je pense qu'il ne faut pas donner d'informations sauf fait moi un logo pour une marque de bougies tu donne le nom de la marque et rien de plus, pas de le client ne veux pas tel truc dans son logo. Ça doit être le plus libre possible pour la création du logo »",
    attendu: "La demande au dessinateur du logo, au premier dessin comme à chaque reprise, ne contient que le métier en mots simples et le nom exact (« Fais-moi un logo pour une marque de bougies. Le nom de la marque : « Sillage ». »), sans aucune image jointe ; les mots du client (« Quelque chose de chaleureux, simple, pas trop chic ») et ses refus n'y figurent jamais, mais restent chez le relecteur ; une reprise repart avec la même demande, à la charge du Studio.",
    rejeu: "gratuit",
    remplaceePar: { ...PRECISION_SERIE_DU_23_NOVEMBRE, sceau: "105a62cb416f09a50d83218bad402f2a115a0bfc4e4b91d060adcd860c31155d" },
  },
  {
    id: "logo-clair-creux-des-lettres", date: "2026-11-23", source: "CLAUDE.md (Identité : « Sur fond sombre, le logo est toujours clair » ; essai réel du 23 novembre 2026 sur la version 891914dc, relevé par le chef d'orchestre)",
    verdict: "Règle du propriétaire : « Sur fond sombre, le logo est toujours clair. » Dans l'essai réel, la version claire du logo de Halo, faite pour un fond sombre, laissait l'intérieur du « a » et du « o » en blanc.",
    attendu: "Dans la version claire d'un logo pour fond sombre, le blanc du fond enfermé dans une lettre fermée (a, o, e) est retiré comme le fond relié au bord : sur le fond sombre, les creux des lettres prennent la couleur du fond, jamais du blanc.",
    rejeu: "gratuit",
  },
  {
    id: "trait-pres-du-nom-un-par-serie-au-relecteur", date: "2026-11-23", source: "CLAUDE.md (Logo ; accord écrit du propriétaire du 23 novembre 2026, relayé par le chef d'orchestre)",
    verdict: "« garde le trait près du nom (un seul par série) côté relecteur » (accord écrit du 23 novembre 2026), après « il doit juste être là par parcimonie » (20 novembre 2026).",
    attendu: "Quand un logo déjà gardé de la série porte un trait près du nom, la demande au dessinateur reste nue (le métier et le nom, aucune image jointe) ; seul le relecteur reçoit la consigne de refuser un deuxième trait dans la série, avec ce logo-là pour comparer ; le logo qu'il refuse est redessiné avec la même demande, à la charge du Studio. Sans trait déjà pris, le relecteur ne reçoit pas cette consigne.",
    rejeu: "gratuit",
    remplaceePar: { ...PRECISION_SERIE_DU_23_NOVEMBRE, sceau: "1e41e6c9e787c5b9cefd707a58648fe47ee792e51f1ab7ae6a55c81ab361d6d5" },
  },
  {
    id: "refus-et-consigne-apres-la-demande-nue", date: "2026-11-23", source: "CLAUDE.md (Logo ; parties toujours vraies des épreuves remplacées le 23 novembre 2026 par logo-demande-nue)",
    verdict: "Parties toujours vraies des épreuves remplacées : « pas de consigne autre que les 50 logos en exemple » ne vaut plus, mais la consigne écrite par SINA ne va toujours pas au dessinateur ; « enlève la 7 » (21 novembre 2026) : les mots du client vont au relecteur ; un refus des mains et du visage vaut pour les images.",
    attendu: "La consigne écrite par SINA (« un logotype sobre, un fil à plomb ») n'arrive jamais au dessinateur du logo ; un refus noté pour le logo dans la fiche du client arrive au relecteur, qui le compte comme un défaut, et jamais au dessinateur ; un refus des mains et du visage noté « pour tout » vaut pour les images, pas pour le logo.",
    rejeu: "gratuit",
    remplaceePar: { ...DECISION_DU_23_NOVEMBRE_AU_SOIR, epreuve: "relecteur-du-logo-qualite-seule", sceau: "6e8fa553a86f269fd949699c842bc442e94393d46f9e7fb7587041577139eb44" },
  },
  {
    id: "serie-logo-completement-different", date: "2026-11-23", source: "CLAUDE.md (Logo ; précision du propriétaire du 23 novembre 2026, relayée mot pour mot par le chef d'orchestre)",
    verdict: "« En même temps il fallait garder la règle de le premier logo est fait donc on le donne à open ia et on lui dit je veux un autre logo complètement différent de celui là et pour le 3eme pareil, ou lui donne les 2 première et on lui dit fait moi un autre logo complètement différent des 2 premier. Et moi j'aime bien le 1er logo. Pour rappel on ne demande plus au client ce qu'il veux ou non dans son logo »",
    attendu: "Le 1er logo d'une série part sans image ; le 2e reçoit le 1er avec « Je veux un autre logo complètement différent de celui-là » ; le 3e reçoit les deux premiers avec « Fais-moi un autre logo complètement différent des deux premiers » ; ce sont les logos gardés des identités d'avant, sinon leur dernier dessin, jamais d'une autre série ; la demande reste en français, sans rien d'autre ; un logo gardé n'est jamais redessiné.",
    rejeu: "gratuit",
    remplaceePar: { ...DECISION_DU_23_NOVEMBRE_AU_SOIR, epreuve: "demande-du-logo-couleurs-typo-fond", sceau: "90a2e27fa462eacf98eea9b5ac1d3bad60cd8814747adfcb82acc3d7bc6c8075" },
  },
  {
    id: "trois-fois-le-meme-dessin", date: "2026-11-23", source: "CLAUDE.md (Logo ; essai réel de Pénombre sur la version 1db7eb3c, 23 novembre 2026, relevé par le chef d'orchestre)",
    verdict: "Essai réel de Pénombre sur la version 1db7eb3c (0,87 €) : ses trois logos, refusés à 3 sur 10, étaient « trois fois le même dessin » : une bougie allumée devant un croissant de lune, dans un disque noir, avec un sous-titre que personne n'avait demandé ; la même demande nue, sans image, avait été envoyée trois fois.",
    attendu: "Chaque reprise reçoit ses propres essais refusés, en plus des logos d'avant de la série, avec une seule phrase « complètement différent », sans jamais la raison du refus ; deux demandes d'une même identité ne sont jamais identiques ; au relecteur seul, un mot non demandé dans le logo est un défaut.",
    rejeu: "gratuit",
    remplaceePar: { ...METHODE_DES_GRAPHISTES, epreuve: "logo-refait-une-fois-avec-ses-raisons", sceau: "3a78a3e7ebabbeec894601994a3280aa8b2591f5c9241f7b157990d3f28787fb" },
  },
  {
    id: "jamais-de-question-sur-le-logo", date: "2026-11-23", source: "docs/studio/COMPTE-RENDU-2026-11-22-ECONOMIES.md (partie « Logos : trois ratés de l'essai réel » ; essai réel de Nadia sur la version 02570ae1, relevé par le chef d'orchestre)",
    verdict: "Règle du propriétaire : « Pour rappel on ne demande plus au client ce qu'il veux ou non dans son logo » (23 novembre 2026). Dans l'essai réel, Nadia a écrit « Le logo de Halo ne me plaît pas trop, tu peux m'en faire un autre ? », et SINA a répondu « Qu'est-ce qui te gêne dans le logo de Halo : les lettres, le bleu, l'ellipse orange au-dessus, ou l'ensemble ? ». La consigne ne suffisait pas.",
    attendu: "Le contrôle gratuit des messages, sans IA, fait réécrire à la charge du Studio toute réponse de SINA qui pose au client une question sur le contenu d'un logo (les lettres, la couleur, la forme, le style, ce qui lui plaît ou lui déplaît) ; « Tu veux que je le refasse ? » et le choix entre des planches passent ; quand le client demande un autre logo, SINA dit simplement qu'elle en refait un et la carte d'accord s'ouvre.",
    rejeu: "gratuit",
  },
  {
    id: "logos-de-la-serie-dans-l-ordre", date: "2026-11-23", source: "docs/studio/COMPTE-RENDU-2026-11-22-ECONOMIES.md (partie « Logos : trois ratés de l'essai réel » ; essai réel de Nadia sur la version 02570ae1, relevé par le chef d'orchestre)",
    verdict: "Règle du propriétaire sur la série : « le premier logo est fait donc on le donne à open ia et on lui dit je veux un autre logo complètement différent de celui là et pour le 3eme pareil » (23 novembre 2026). Dans l'essai réel, Nadia demandait un autre logo pour Halo (B) et celui de Pénombre (C) manquait : SINA a lancé Pénombre AVANT Halo.",
    attendu: "Quand plusieurs logos d'une série sont à refaire, ils partent dans l'ordre des identités (A, B, C), quel que soit l'ordre donné par SINA, et chacun reçoit les logos refaits juste avant lui : avec [C, B], Halo part d'abord avec Sillage gardé, puis Pénombre avec Sillage et le nouveau Halo ; deux appels dans une même réponse sont réunis ; un logo demandé alors qu'un logo d'avant est à refaire aussi et pas encore fait n'ouvre pas sa carte : SINA est prévenue, avant toute dépense, de les réunir.",
    rejeu: "gratuit",
    remplaceePar: { ...METHODE_DES_GRAPHISTES, epreuve: "esquisses-choisies-selon-le-forfait", sceau: "a2fb9f9d0301ab364d269ef6f7fae7d9fd55e49d29976295416e516605e0088f" },
  },
  {
    id: "pas-de-consigne-de-style-pour-un-logo", date: "2026-11-23", source: "docs/studio/COMPTE-RENDU-2026-11-22-ECONOMIES.md (partie « Logos : trois ratés de l'essai réel » ; essai réel de Nadia sur la version 02570ae1, relevé par le chef d'orchestre)",
    verdict: "Décision du propriétaire du 23 novembre 2026 au soir, relayée par le chef d'orchestre : « Et si on enlevait mes 50 logos de démo pour lui laisser un peu plus de liberté et enlever l'idée de la marque et juste dire que c'est une marque de bougies ». Dans l'essai réel, la consigne de SINA pour la carte Halo + Pénombre contenait « logo dessiné sur un fond blanc parfaitement uni » et « pas de lettres bleues arrondies avec une ellipse orange », et la fiche « pas de flamme dessinée ».",
    attendu: "Aucun de ces mots de SINA ni de la fiche n'arrive au dessinateur : la demande réelle reçue pour Halo et Pénombre ne porte que le métier et le nom, l'épellation si besoin, la ligne des couleurs de la marque, celle de sa typographie, « Sur un fond blanc uni. », les logos joints et la phrase « complètement différent » ; la consigne de style que SINA donne à l'outil qui refait un logo (fond, couleur, lettres, forme, refus) est retirée par le Studio, sans IA et sans bloquer la carte, et SINA lit qu'elle a été retirée.",
    rejeu: "gratuit",
    remplaceePar: { ...METHODE_DES_GRAPHISTES, epreuve: "finalisation-ecrite-par-le-plus-fort", sceau: "a2ebb898093fe1f420fe7ff993af4236aa793129b15680b23ef8dd9fa6a5c2c1" },
  },
  {
    id: "demande-du-logo-couleurs-typo-fond", date: "2026-11-23", source: "docs/studio/COMPTE-RENDU-2026-11-22-ECONOMIES.md (partie « Logos : trois ratés de l'essai réel » ; décision du propriétaire du 23 novembre 2026 au soir, relayée mot pour mot par le chef d'orchestre)",
    verdict: "« Ouai c'est la catastrophe mon idée », puis : « Et si on enlevait mes 50 logos de démo pour lui laisser un peu plus de liberté et enlever l'idée de la marque et juste dire que c'est une marque de bougies » (23 novembre 2026 au soir, après l'essai de Pénombre).",
    attendu: "La demande au dessinateur du logo, en français, est exactement : « Fais-moi un logo pour une marque de bougies. Le nom de la marque : « Halo ». », l'épellation seulement si le nom porte un accent ou un signe, la ligne des couleurs de la marque (« Couleurs de la marque : foncé #…, couleur de marque #…, surface #…, accent #…, clair #…. »), celle de sa typographie (« Typographie de la marque : un caractère … (dans l'esprit de …) ; tu peux le redessiner à ta façon. »), « Sur un fond blanc uni. », puis la série (les logos des identités d'avant joints, avec « Je veux un autre logo complètement différent de celui-là. » ou « Fais-moi un autre logo complètement différent des deux premiers. » ; une reprise reçoit aussi ses essais refusés, avec « … de tous ceux-là ») ; jamais l'idée de la marque, le ton, la planche des 50 logos, les refus ni les mots du client ; un logo gardé n'est jamais redessiné.",
    rejeu: "gratuit",
    remplaceePar: { ...METHODE_DES_GRAPHISTES, epreuve: "planches-de-recherche-demande-exacte", sceau: "6ddb596ebf8f3dc82592e63c621b6fd6eef4e3903114f16088d2c316a1431446" },
  },
  {
    id: "relecteur-du-logo-qualite-seule", date: "2026-11-23", source: "docs/studio/COMPTE-RENDU-2026-11-22-ECONOMIES.md (partie « Logos : trois ratés de l'essai réel » ; décision du propriétaire du 23 novembre 2026 au soir, relayée mot pour mot par le chef d'orchestre)",
    verdict: "« on ne demande plus au client ce qu'il veut ou non dans son logo » ; décision du 23 novembre 2026 au soir : « Et si on enlevait mes 50 logos de démo pour lui laisser un peu plus de liberté et enlever l'idée de la marque et juste dire que c'est une marque de bougies ».",
    attendu: "Le relecteur du logo juge la qualité seulement : il ne reçoit ni les mots du client, ni ses refus, ni sa fiche de portée logo ; il garde la planche des 50 logos aimés comme niveau, ne garde qu'un logo noté 8 sur 10 ou plus, refuse un mot non demandé (un sous-titre), exige le nom exact, et un fond que le Studio ne sait pas retirer fait redessiner le logo ; la consigne écrite par SINA n'arrive jamais au dessinateur.",
    rejeu: "gratuit",
    remplaceePar: { ...METHODE_DES_GRAPHISTES, epreuve: "relecteur-du-logo-fini", sceau: "1ef0710794802a9680f01861591d276a01a65d7fdf77a6aa5cf3d1852f402f54" },
  },
  {
    id: "logo-refait-une-fois-avec-ses-raisons", date: "2026-11-24", source: SOURCE_GRAPHISTES,
    verdict: VERDICT_GRAPHISTES,
    attendu: "Un logo fini refusé par le relecteur est refait UNE fois, à la charge du Studio, avec toutes les raisons du refus à la fin du texte envoyé ; refusé deux fois, il n'est pas gardé (l'identité n'est pas construite avec lui) et SINA propose une autre esquisse ; jamais un troisième essai.",
    rejeu: "gratuit",
    remplaceePar: { ...REPRISE_DU_REFUSE, epreuve: "reprise-du-logo-a-partir-du-refuse", sceau: "d11428c37d141ac77686e5e88c48d7e494f1f1f67560412659305aea9bc91e54" },
  },
  {
    id: "esquisses-choisies-selon-le-forfait", date: "2026-11-24", source: SOURCE_GRAPHISTES,
    verdict: VERDICT_GRAPHISTES,
    attendu: "Le client choisit ses esquisses, numérotées, au plus 2, 3 ou 4 selon son forfait (moins est permis, deux au moins : chaque esquisse devient une identité) ; un numéro inconnu ou refusé est refusé ; la carte n'autorise jamais plus de cases cochées et envoie « Je choisis les esquisses 3, 7 et 11 » ; les logos finis partent dans l'ordre des numéros.",
    rejeu: "gratuit",
  },
  {
    id: "finalisation-ecrite-par-le-plus-fort", date: "2026-11-24", source: SOURCE_GRAPHISTES,
    verdict: VERDICT_GRAPHISTES,
    attendu: "Le texte de finalisation est écrit par GPT-6.2 Astra, qui regarde l'esquisse, avec la consigne de finaliser.py mot pour mot plus la ligne d'évolution ; un contrôle gratuit vérifie le début et la fin attendus, dix phrases au plus et l'évolution, sinon une réécriture à la charge du Studio ; ce texte part tel quel à /v1/images/edits (2.6 Sunburst, l'esquisse dans image[]) ; aucune consigne de SINA, aucune couleur du client n'y entre.",
    rejeu: "gratuit",
    remplaceePar: { ...PHRASE_SOUS_LE_NOM, epreuve: "phrase-de-l-esquisse-au-choix-du-client", sceau: "d707d56fc0573bbcdc747baf24f00fa00f2619ab039a1b09a0984e65203322f8" },
  },
  {
    id: "planches-de-recherche-demande-exacte", date: "2026-11-24", source: SOURCE_GRAPHISTES,
    verdict: VERDICT_GRAPHISTES,
    attendu: "La recherche part en deux appels en même temps (2.5 Sunburst et 2.6 Flare, même texte, mêmes réglages, « complexity » pour Flare seul) avec la demande exacte des preuves : le nom, le métier, « le savoir-faire de … » ou « l'univers de … », rien d'autre (ni couleurs, ni typographie, ni goûts, ni logos joints) ; seule « Évite ces pistes déjà présentées : … » peut s'ajouter à la fin.",
    rejeu: "gratuit",
    remplaceePar: { ...COULEURS_ET_RELECTEUR, epreuve: "couleurs-variees-dans-la-recherche", sceau: "b7b2e0fa6fa9611769e8944c16871ba0c622db31a47762e4d67f55ca290f7ef9" },
  },
  {
    id: "relecteur-du-logo-fini", date: "2026-11-24", source: SOURCE_GRAPHISTES,
    verdict: VERDICT_GRAPHISTES,
    attendu: "Le logo fini est relu par le relecteur le plus fort, effort élevé, un autre modèle que le rédacteur, avec le logo sur blanc, l'esquisse, le nom, le vrai métier et le texte envoyé ; il est refusé si le nom est mal écrit (le code le compare aussi), si l'idée de l'esquisse est perdue, s'il est trop proche de l'esquisse sans évolution, s'il porte une arche, une phrase inventée qui ne dit pas le vrai métier, ou une note sous 8 ; un fond que le Studio ne retire pas proprement le fait refaire.",
    rejeu: "gratuit",
    remplaceePar: { ...COULEURS_ET_RELECTEUR, epreuve: "relecteur-sans-refus-pour-trop-proche", sceau: "007b160d87ccb26c58c26df0565cc38c1f917b07979d3d3073e3a0b77d41014b" },
  },
  {
    id: "couleurs-variees-dans-la-recherche", date: "2026-11-24", source: SOURCE_COULEURS_ET_RELECTEUR,
    verdict: "« Ouais mais c'est ça que je veux dans sina c'est la nouvelle planche avec un peu plus de coloris » (24 novembre 2026, devant la planche de recherche essayée avec la phrase « Varie les couleurs d'une esquisse à l'autre. »).",
    attendu: "La recherche part en deux appels en même temps (les deux modèles d'images de la recherche, même texte, mêmes réglages, « complexity » pour un seul des deux comme dans les preuves) avec la demande exacte des preuves : le nom, le métier, « le savoir-faire de … » ou « l'univers de … », suivie de « Varie les couleurs d'une esquisse à l'autre. » ; seule « Évite ces pistes déjà présentées : … » peut s'ajouter, à la toute fin, après elle ; rien d'autre (ni typographie, ni goûts, ni logos joints, ni couleurs du client).",
    rejeu: "gratuit",
  },
  {
    id: "relecteur-sans-refus-pour-trop-proche", date: "2026-11-24", source: SOURCE_COULEURS_ET_RELECTEUR,
    verdict: "« Ouais » (24 novembre 2026), sa réponse à « Je fais retirer cette règle et je relance la finalisation du R bordeaux ? », après l'essai réel où quatre logos finis propres et fidèles avaient tous été refusés pour la seule raison « trop proche de l'esquisse, sans évolution ».",
    attendu: "Le logo fini est relu par le relecteur le plus fort, effort élevé, un autre modèle que le rédacteur, avec le logo sur blanc, l'esquisse, le nom, le vrai métier et le texte envoyé ; il ne refuse plus jamais un logo parce qu'il est trop proche de l'esquisse (la question ne lui est plus posée, aucun écart mesuré ne lui est donné) ; il est refusé si le nom est mal écrit (le code le compare aussi), si l'idée de l'esquisse est perdue, s'il porte une arche, une phrase inventée qui ne dit pas le vrai métier, ou une note sous 8 ; un fond que le Studio ne retire pas proprement le fait refaire ; la ligne d'évolution du texte de finalisation reste.",
    rejeu: "gratuit",
    remplaceePar: { ...RELECTEUR_EXECUTION, epreuve: "relecteur-juge-l-execution-pas-l-idee", sceau: "ed00e4052bba98413135c61d3fc550e10d74240353ba6af705f82ae36cb88b40" },
  },
  {
    id: "phrase-de-l-esquisse-au-choix-du-client", date: "2026-11-24", source: SOURCE_PHRASE_SOUS_LE_NOM,
    verdict: "« Non ça donne des idées de slogan, le seul truc c'est que si le client veux le slogan de la 5 et le logo 1, sina doit pouvoir le faire » (24 novembre 2026 au soir, devant la planche de recherche en couleurs de Racine, où 11 esquisses sur 12 portaient une petite phrase sous le nom).",
    attendu: "La demande de recherche ne change pas. Le relecteur des esquisses relève, mot pour mot, la petite phrase écrite sous le nom de chaque esquisse, ou « aucune », et dit si elle est bien orthographiée ; elle est gardée avec l'esquisse, dans l'état des graphistes et dans la vue des esquisses ; le code refuse en plus les fautes évidentes (caractères étranges, lettre répétée trois fois, ponctuation doublée, chiffre ou majuscule au milieu d'un mot, mot sans voyelle, mélange de français et d'anglais) ; une phrase douteuse n'est jamais proposée telle quelle et ne fait jamais refuser l'esquisse. Le client combine librement, par logo.choisir et la carte des esquisses, en français et en anglais : le logo 1 avec la phrase de la 5, le logo 1 sans phrase, ou le logo 1 avec sa phrase à lui, reprise mot pour mot (elle doit figurer telle quelle dans ses messages) ; il peut toujours écrire la sienne ; sans phrase choisie, la carte envoie toujours « Je choisis les esquisses 3, 7 et 11 » ; quand SINA montre les esquisses, elle le propose en une phrase, sans question sur le contenu du logo. Le texte de finalisation est écrit par le modèle de texte le plus fort d'OpenAI (route imposée), qui regarde l'esquisse, avec la consigne de l'essai mot pour mot, plus la ligne d'évolution et, seulement quand le client a choisi, une seule ligne de plus : écrire exactement sa phrase, en petit sous le nom (ou n'en écrire aucune) ; sans son choix, la consigne est celle d'avant (une ligne seulement si elle dit le vrai métier, sinon aucune) ; un contrôle gratuit vérifie le début et la fin attendus, dix phrases au plus, l'évolution et que la phrase choisie figure mot pour mot dans le texte, sinon une réécriture à la charge du Studio ; ce texte part tel quel au modèle d'images de finalisation, l'esquisse jointe ; aucune consigne de SINA, aucune couleur du client n'y entre. À la relecture du logo fini, une phrase choisie par le client n'est jamais refusée comme « phrase inventée » : le relecteur reçoit la phrase choisie et la lit lettre pour lettre, le code compare ce qu'il lit à cette phrase, comme pour le nom ; mal écrite ou absente, le logo est refusé, comme un nom mal écrit ; avec « aucune », toute phrase le fait refuser.",
    rejeu: "gratuit",
  },
  {
    id: "planche-de-marque-openai", date: "2026-11-24", source: SOURCE_PLANCHE,
    verdict: VERDICT_PLANCHE,
    attendu: "Chaque logo choisi a sa planche de marque, une seule image entière : un appel POST /v1/images/edits par planche, avec les champs exacts des requêtes de preuve (gpt-image-2.5-sunburst, quality xhigh, size 1536x2304, fond opaque, png, n 1), image[] = le logo fini choisi en premier, puis la disposition des preuves (empreinte vérifiée), et rien d'autre, sans secours ni relance après une panne ; le texte envoyé est le texte de base des preuves mot pour mot (Tenon et Racine refaits à l'identique), sauf les six parties du métier (le nom à cinq endroits, la ligne de la marque, l'exemple d'émotion du 1:1, le type de site en quatre lignes liées, les images de référence, les produits ou prestations retrouvés dans la fiche du client, jamais inventés) et la phrase des données vérifiées, à la toute fin ; elle remplace, pour les nouveaux projets, la grande scène et le haut du site des planches proposées.",
    rejeu: "gratuit",
    remplaceePar: { ...NI_COMPACT_NI_EMPILE, epreuve: "planche-de-marque-openai-v2", sceau: "7733251efcaee740a1346b2970d5388cdab3956921977cc09144bc6bbccf06e3" },
  },
  {
    id: "planche-donnees-verifiees", date: "2026-11-24", source: SOURCE_PLANCHE,
    verdict: VERDICT_PLANCHE,
    attendu: "La phrase des données vérifiées porte l'année de l'horloge et le domaine vérifié par le registre AVANT le dessin : « {domaine} — disponible » s'il est libre, « {domaine} — à vérifier » s'il n'a pas pu l'être, « Adresse à choisir » si tout est pris, et « © {année} {Nom} » ; sans photo de personne ni accord écrit, elle ajoute « aucune personne visible » ; après le dessin, le relecteur recopie le nom, le copyright et la mention du domaine, et le code les compare lettre pour lettre : une année fausse ou un domaine différent fait refuser la planche.",
    rejeu: "gratuit",
  },
  {
    id: "planche-refusee-deux-fois-jamais-montree", date: "2026-11-24", source: SOURCE_PLANCHE,
    verdict: VERDICT_PLANCHE,
    attendu: "Une planche refusée par le relecteur (nom ou logo faux ou redessiné, faute, promesse ou chiffre inventé, année fausse, domaine différent, personne sans accord, logo foncé sur fond sombre, mot « maquette » ou « mockup », élément recopié de la disposition, note sous 8) est refaite UNE fois, à la charge du Studio, avec toutes ses raisons à la fin du texte ; refusée deux fois, elle n'est montrée ni au client ni à SINA, ni choisissable (avec moins de deux planches montrées, le choix attend), jamais un troisième essai ; SINA dit qu'elle ne la montre pas et propose de la refaire à sa charge, rien n'est compté sur le budget du client.",
    rejeu: "gratuit",
    remplaceePar: { ...REPRISE_DU_REFUSE, epreuve: "relecteur-de-planche-texte-lisible-et-promesses-mesurables", sceau: "4b4f8ac7c2167a9d04099bd9d1fb2f2055384a9a14d3ac190658dfc19ef05cfb" },
  },
  {
    id: "relecteur-juge-l-execution-pas-l-idee", date: "2026-11-25", source: SOURCE_RELECTEUR_EXECUTION,
    verdict: "« Oui très bien je mettrais 9/10 » (25 novembre 2026), sa réponse à « Ces logos finis te paraissent assez bons pour être montrés à un client ? », devant les quatre logos finis de l'essai réel de Racine (la feuille sur le i et le R bordeaux, deux essais chacun), tous refusés par le relecteur à 6,5, 7, 7 et 7 : la feuille sur le i pour « un cliché courant du secteur végétal », l'idée même que le client avait choisie, et le R pour son dessin.",
    attendu: "Le relecteur du logo fini ne juge jamais l'idée ni son originalité : le client l'a choisie parmi les esquisses. Il juge seulement l'exécution : le nom exact (le code le compare aussi), l'idée de l'esquisse bien gardée, un dessin net (raccords, proportions, lisibilité en petit), pas d'arche, pas de phrase inventée (une phrase choisie par le client n'est jamais inventée : le code la compare lettre pour lettre), un fond qui se retire (sinon le logo est refait). Sa consigne dit qu'un logo propre et fidèle à l'esquisse choisie, au dessin net et sans défaut visible, vaut 8 ou plus, et lui donne pour repère, mot pour mot, la question et la réponse du propriétaire, sans aucune image d'essai ; le seuil reste 8. Une raison qui juge l'idée (« cliché du secteur », « idée banale », « peu originale », pas assez singulière, la comparaison aux agences, « trop proche de l'esquisse ») ne fait jamais refuser un logo, même donnée par le modèle : le code l'écarte en entier ; une note sous 8 ne compte que pour un défaut d'exécution écrit, ou sans aucune explication ; elle ne compte pas quand son explication juge l'idée. Rejouées par le code, les quatre relectures réelles de Racine donnent « gardé » ; un défaut d'exécution écrit fait toujours refuser, et le logo refusé est refait une fois, à la charge du Studio, avec ce défaut dans ses raisons ; la ligne d'évolution du texte de finalisation reste ; le relecteur est le plus fort, effort élevé, un autre modèle que le rédacteur.",
    rejeu: "gratuit",
    remplaceePar: { ...REPRISE_DU_REFUSE, epreuve: "relecteur-petites-finitions-sans-refus", sceau: "b0bf18b4dbefa0b9b95c8bd6df217a685eccebf143b92f5c65c7093f9e61baec" },
  },
  {
    id: "reprise-du-logo-a-partir-du-refuse", date: "2026-11-25", source: SOURCE_REPRISE_DU_REFUSE,
    verdict: "Constat de l'essai réel du 25 novembre 2026 (finalisation de Racine : la feuille sur le i refusée deux fois, à 7, pour les mêmes défauts d'exécution, le haut du i coupé en biais qui se lit comme un accent, « racíne », et la feuille trop haute et décalée), présenté par le chef d'orchestre, mot pour mot : « il redessine les mêmes défauts, parce qu'on lui redonne l'esquisse, qui porte déjà ce i coupé ». Le propriétaire n'a pas de mots propres sur ce point.",
    attendu: "Un logo fini refusé par le relecteur, ou dont le fond ne se retire pas proprement, est refait UNE fois, à la charge du Studio. Au premier essai, le texte de finalisation part tel quel, l'esquisse jointe. À la reprise, l'image jointe au dessinateur est le logo refusé du premier essai, jamais l'esquisse, et le texte commence par les corrections précises, toujours sous la même forme : « Corrige uniquement : … ; garde tout le reste à l'identique. », avec toutes les raisons du refus (une note sous 8 y est remplacée par ses défauts d'exécution écrits), puis les petites finitions notées au premier essai ; le texte de finalisation suit, tel qu'il était ; il ne finit jamais par « À corriger : … ». Le relecteur de la reprise reçoit toujours l'esquisse, comme référence de l'idée. La retouche des couleurs suit la même règle : sa reprise part de la retouche refusée, le relecteur la compare au logo d'origine. Refusé deux fois, le logo n'est pas gardé (l'identité n'est pas construite avec lui) et SINA propose une autre esquisse ; jamais un troisième essai.",
    rejeu: "gratuit",
  },
  {
    id: "relecteur-petites-finitions-sans-refus", date: "2026-11-25", source: SOURCE_PETITES_FINITIONS,
    verdict: "« Le racine du milieu est très bien aussi » (25 novembre 2026), dit par le propriétaire du second essai de la feuille sur le i (essai réel finalisation-execution de Racine, esquisse-04-logo-2-brut.png), que le relecteur avait refusé à 7 pour la feuille encore décalée vers la droite du i et le haut du i coupé en biais ; ses mots relayés par le chef d'orchestre.",
    attendu: "Le relecteur du logo fini ne juge jamais l'idée ni son originalité : le client l'a choisie parmi les esquisses. Il juge seulement l'exécution : le nom exact (le code le compare aussi), l'idée de l'esquisse bien gardée, un dessin net (raccords, proportions, lisibilité en petit), pas d'arche, pas de phrase inventée (une phrase choisie par le client n'est jamais inventée : le code la compare lettre pour lettre), un fond qui se retire (sinon le logo est refait). Il sépare dans sa réponse les défauts graves (une lettre fausse, manquante ou illisible, un nom qui se lit autrement de façon évidente, une forme cassée, un fond qui n'est pas blanc uni) et les petites finitions, qu'un client ne remarquerait pas comme une faute. Sa consigne dit qu'un logo propre et fidèle à l'esquisse choisie, au dessin net et sans défaut visible, vaut 8 ou plus, qu'une petite finition est transmise comme correction si le logo est repris mais ne fait jamais refuser ni descendre la note sous 8, et lui donne pour repère, mot pour mot, la question et la réponse du propriétaire (« Oui très bien je mettrais 9/10 »), sans aucune image d'essai ; ses mots « Le racine du milieu est très bien aussi » nomment un client d'essai et ne vont jamais au relecteur : aucune de ses consignes ne porte un nom ni un exemple d'un projet d'essai ; le seuil reste 8. Une raison qui juge l'idée (« cliché du secteur », « idée banale », « peu originale », pas assez singulière, la comparaison aux agences, « trop proche de l'esquisse ») ne fait jamais refuser un logo, même donnée par le modèle : le code l'écarte en entier. Une note sous 8 ne compte que pour un défaut grave écrit, ou sans aucune explication ; elle ne compte pas quand elle ne tient qu'à l'idée ou qu'à de petites finitions. Un logo qui n'a que des finitions est gardé, ses finitions écrites au compte rendu ; elles ne deviennent des corrections que s'il y a une reprise pour une autre raison. Un défaut grave écrit, avec une note sous 8, fait toujours refuser, et le logo refusé est refait une fois, à la charge du Studio, avec ce défaut dans ses corrections. Un verdict d'avant les finitions garde sa lecture : tous ses défauts écrits comptent comme graves. Rejouées par le code, les quatre relectures réelles de Racine du premier essai donnent « gardé » ; le R bordeaux gardé à 8 reste gardé ; le verdict réel du second essai de la feuille sur le i (note 7, nom lu exact), lu tel quel, reste refusé, et ses deux reproches, mot pour mot, sont de petites finitions (la feuille-point décalée, le haut du i coupé en biais) : rangés en finitions sans changer un mot, il donne « gardé ». La ligne d'évolution du texte de finalisation reste ; le relecteur est le plus fort, effort élevé, un autre modèle que le rédacteur.",
    rejeu: "gratuit",
    remplaceePar: { ...SANS_ARCHE, epreuve: "relecteur-du-logo-sans-arche", sceau: "348ed7ed5f93089b7a39208738fc175b65ad55ce4d67bd86ce4dd1713b50d6ef" },
  },
  {
    id: "vrai-produit-dans-la-planche-en-vrai", date: "2026-11-25", source: SOURCE_EN_VRAI,
    verdict: VERDICT_EN_VRAI,
    attendu: "Sur la planche en vrai, quand le client a une photo de son produit, elle est jointe à chaque case où l'inventaire voit le produit (après l'aperçu, et après le logo s'il y est), avec la phrase « remplace le produit par celui de la photo jointe, garde la mise en scène à l'identique » ; la relecture reçoit la photo, compare et refuse un autre produit que le sien. Sans photo, les produits imaginés restent sur la planche, marqués « image d'ambiance, ce n'est pas ton produit » : ils ne vont jamais sur les emplacements produit du site, où « Ta photo ici » reste, ni dans les photos reprises par le site, ni dans une publication comme si c'était son produit ; quand il envoie ses photos, ces cases se refont sur son budget, avec une carte.",
    rejeu: "gratuit",
  },
  {
    id: "planche-en-vrai-a-l-identique", date: "2026-11-25", source: SOURCE_EN_VRAI,
    verdict: VERDICT_EN_VRAI,
    attendu: "Une fois la planche choisie, ses 17 images (trois publications, l'ouverture du site, le bandeau de la planche, le site sur ordinateur et sur téléphone, trois produits, l'emballage, six images de référence) sont refaites une à une en gpt-image-2.5-sunburst, quality high, aux tailles des preuves, fond opaque, n 1, sans secours ni relance, à partir de leur aperçu découpé sur la planche choisie (cases fixes, empreinte vérifiée), avec la règle des preuves mot pour mot plus une ligne qui dit ce qu'est l'élément ; le logo n'est joint que si l'inventaire le voit dans la case ; les formats larges demandent des marges généreuses ; les publications sont recadrées en 1080 × 1080, 1080 × 1350 et 1080 × 1920, l'ouverture du site réduite en 1920 × 720, jamais rognée. Les dix versions du logo sont faites par le code (fond retiré, creux des lettres compris), la palette est mesurée sur les pastilles de la planche choisie (médiane) et les polices sont lues sur elle, prises dans le catalogue du Studio ; l'assemblage se fait en 3072 × 4608, les publications entières. Chaque image est relue face à son aperçu ; refusée, elle est refaite une fois à la charge du Studio avec ses raisons ; refusée deux fois, elle n'a pas de fichier en haute définition et l'aperçu agrandi garde sa case : la planche n'est jamais incomplète. Une fois la planche de marque faite, le mélange de deux identités n'est plus proposé, et il est refusé s'il est demandé.",
    rejeu: "gratuit",
    remplaceePar: { ...EN_VRAI_IDENTIQUE_A_L_APERCU, epreuve: "planche-en-vrai-identique-a-l-apercu", sceau: "45db0da76506fb529a2affef30da9f24b9586b4d80f0c683a1a894941fdfe74a" },
  },
  {
    id: "relecteur-de-planche-texte-lisible-et-promesses-mesurables", date: "2026-11-25", source: SOURCE_PLANCHE_LISIBLE,
    verdict: "« C'est très bien » (25 novembre 2026), la réponse du propriétaire à « Ces deux planches te paraissent montrables à un client telles quelles ? », devant les planches A-2 et B-2 de l'essai réel de Racine (planches-execution), refusées à 7 et 7,5 pour les lignes d'alphabet des spécimens de polices, le petit texte circulaire du badge et des mots de réassurance du site (« Plantes de qualité », « Conseils pratiques », « Emballage soigné », « Livraison soignée », « Conseils jardinage ») pris pour des promesses ; ses mots relayés par le chef d'orchestre.",
    attendu: "Le relecteur de la planche de marque ne juge pas les micro-textes décoratifs, illisibles à taille normale (les lignes d'alphabet des spécimens de polices, le petit texte circulaire d'un badge, l'heure de la barre d'état d'un téléphone) : il les range à part, jamais dans les fautes, et le code les écarte aussi des fautes d'un verdict d'avant ce partage. Tout texte lisible reste juste : une faute dans le nom, une accroche, un titre de bloc, une mention, le domaine ou l'année fait refuser, et le code compare toujours le nom, l'année et le domaine lettre pour lettre. Seules font refuser les promesses mesurables ou les garanties (gratuit, offert, délai, montant, prix, remboursement, garantie, chiffre, note, avis, nombre de clients, sécurité promise…) ; un mot qualitatif ordinaire (soigné, sélectionné, conseils, qualité) ne fait jamais refuser : le code l'écarte de façon sûre, jamais une phrase qui porte un chiffre ou un de ces mots, ni une phrase de plus de six mots. Sa consigne dit qu'une planche complète, juste dans ses textes lisibles et soignée vaut 8 ou plus, qu'un micro-texte décoratif ou un mot qualitatif ne fait jamais descendre la note sous 8, et lui donne pour repère, mot pour mot, la question et la réponse du propriétaire (« C'est très bien »), sans aucune image d'essai ; le seuil reste 8. Une note sous 8 ne compte pas quand rien d'autre que ce qui est écarté n'est reproché ; sans rien d'écrit, elle reste un refus ; ce qui est écarté est écrit au compte rendu. Restent des refus : le nom ou le logo faux ou redessiné, l'année fausse, le domaine différent, la personne sans accord, le logo foncé sur fond sombre, le mot « maquette » ou « mockup », l'élément recopié de la disposition. Une planche refusée est refaite UNE fois, à la charge du Studio, avec toutes ses raisons à la fin du texte ; refusée deux fois, elle n'est montrée ni au client ni à SINA, ni choisissable (avec moins de deux planches montrées, le choix attend), jamais un troisième essai ; SINA dit qu'elle ne la montre pas et propose de la refaire à sa charge, rien n'est compté sur le budget du client. Rejoués par le code, les verdicts réels de A-2 et de B-2 donnent « gardée », leurs notes de 7 et 7,5 non comptées ; celui de A-1 reste « refusée », pour la personne visible sans accord (des mains) ; celui de B-1 reste « refusée », pour l'emballage recopié de la disposition.",
    rejeu: "gratuit",
    remplaceePar: { ...ECUME_ETAPE_3, epreuve: "planche-phrase-par-lignes-et-reprise-qui-part-toujours", sceau: "e669d3b2dfd0c84b89f1ff4e9af4db18de812ce53bd882398cb2e9532b530c04" },
  },
  {
    id: "planche-en-vrai-symbole-seul-et-bandeau-sans-marges", date: "2026-11-25", source: "docs/studio/PLANCHE-EN-VRAI.md (essai réel du 25 novembre 2026 : docs/studio/essais-complets/images/racine/planche-en-vrai, branche claude/essais-complets ; méthode de référence : docs/studio/essais-logos-api/racine-planche-en-vrai/assembler-planche.py, branche claude/chef-orchestre-sina)",
    verdict: "Constat de l'essai réel de la planche en vrai du 25 novembre 2026 (14 images gardées sur 17, 1,25 €), présenté par le chef d'orchestre, mot pour mot : « Sur ce logo, la séparation du symbole et du nom a échoué : les versions principale, horizontale, empilée et compacte, l'icône et le favicon montrent toutes le logo complet. Or, sur le même fichier, la méthode de assembler-planche.py sépare proprement le R et RACINE. » ; « Le logo joint pousse le dessinateur à recopier le logo complet : « RACINE » a été ajouté, et la couleur a changé. » ; « Elle a été refusée deux fois pour ses marges blanches : le format 3:1 force des marges. » Le propriétaire n'a pas de mots propres sur ce point.",
    attendu: "Les versions du logo de la planche en vrai séparent le symbole et le nom comme assembler-planche.py : sur un masque d'encre (le logo posé sur du blanc, compté selon sa noirceur), la plus grande bande vide entre les deux, horizontale pour un logo empilé, verticale pour un logo en ligne ; le masque du fond retiré ne sert qu'au fond, et les pixels gardés viennent du logo au fond retiré. Sur le vrai logo de l'essai, la séparation est fiable : le compact, l'icône et le favicon ne montrent que le symbole, l'horizontal met le symbole à gauche du nom, l'empilé au-dessus ; ce que montre l'icône de la démonstration n'en décide plus. Le badge porte un texte en bas, comme sur la planche : la phrase sous le nom choisie pour ce logo si elle existe, sinon le métier court, écrit plus petit puis coupé à un mot entier s'il est long. Sans séparation fiable, le symbole est le logo complet, et SINA le dit. L'inventaire dit, pour chaque case où il voit le logo, s'il y voit le logo complet ou seulement le symbole ; une réponse d'avant ce champ se lit toujours et garde la règle d'avant. Là où il ne voit que le symbole, c'est le symbole seul, tiré de la séparation, qui est joint, avec une phrase qui dit de reproduire sa forme exacte, à la couleur et la matière de l'aperçu, sans ajouter de nom ni de texte ; sans séparation fiable, rien n'est joint, jamais le logo complet. Le bandeau d'ouverture de la planche a ses marges blanches rognées par le code avant sa relecture : seules les lignes blanches sur toute leur largeur, continues depuis le haut et depuis le bas, jamais une ligne du milieu, jamais un bord où l'aperçu a lui-même une bande blanche, jamais plus de la moitié de la hauteur ; la largeur n'est jamais touchée. C'est l'image rognée qui est relue face à son aperçu, gardée en haute définition et posée dans sa case en plein cadre, sans être déformée. Les publications jugées incompréhensibles par l'inventaire restent hors du calendrier.",
    rejeu: "gratuit",
    remplaceePar: { ...EN_VRAI_IDENTIQUE_A_L_APERCU, epreuve: "planche-en-vrai-identique-a-l-apercu", sceau: "a4f3d89329c7ef4c0101d2aa1fa839ca6b34d8dc9f567536113e52c655e12736" },
  },
  {
    id: "phrase-sous-le-nom-toutes-ses-lignes", date: "2026-11-25", source: "docs/studio/ESSAI-ECUME.md (essai réel d'Écume du 25 novembre 2026, étape 1 : docs/studio/essais-complets/images/ecume/1-esquisses, branche claude/essais-complets)",
    verdict: "Constat de l'essai réel d'Écume du 25 novembre 2026 (8 esquisses gardées sur 12), présenté par le chef d'orchestre, mot pour mot : « Les esquisses 1 à 4 portent deux lignes sous le nom : « SAVONNERIE ARTISANALE », puis « SAVONS · SHAMPOINGS · BAUMES ». Le relecteur des esquisses n'a relevé que la première ligne. Si le client choisit l'une d'elles, la finalisation ne connaît pas la seconde : elle risque de la perdre, ou le relecteur la jugera « inventée ». »",
    attendu: "Le relecteur des esquisses relève TOUT le texte écrit sous le nom, ligne par ligne, dans l'ordre (une réponse d'avant en une seule ligne se lit encore) ; le contrôle d'orthographe du code s'applique à chaque ligne, et une seule ligne douteuse rend la phrase non proposable telle quelle. « La phrase de l'esquisse N », par logo.choisir, logo.autre et la carte des esquisses, reprend toutes ses lignes, dans l'ordre ; le client peut n'en garder qu'une, ou écrire la sienne, une ligne ou plusieurs avec « / » entre elles, chaque ligne reprise mot pour mot depuis ses messages. La finalisation reçoit toutes les lignes et les garde telles quelles : la consigne demande de les écrire exactement, dans cet ordre, en petit sous le nom, et le contrôle gratuit vérifie que chacune y figure mot pour mot. À la relecture du logo fini, une ligne choisie n'est jamais refusée comme « inventée » : le code compare chaque ligne lettre pour lettre ; une ligne manquante, mal écrite, en trop ou hors de l'ordre fait refuser le logo.",
    rejeu: "gratuit",
  },
  {
    id: "relecteur-du-logo-sans-arche", date: "2026-11-25", source: SOURCE_ESSAI_ECUME,
    verdict: "Décision du propriétaire du 25 novembre 2026, relayée par le chef d'orchestre, mot pour mot : « Retire le critère « arche » pour les logos. Un médaillon ou un badge rond est permis. »",
    attendu: "Le relecteur du logo fini ne juge jamais l'idée ni son originalité : le client l'a choisie parmi les esquisses. Il juge seulement l'exécution : le nom exact (le code le compare aussi), l'idée de l'esquisse bien gardée, un dessin net (raccords, proportions, lisibilité en petit), pas de phrase inventée (une phrase choisie par le client n'est jamais inventée : le code la compare lettre pour lettre), un fond qui se retire (sinon le logo est refait). Il sépare dans sa réponse les défauts graves (une lettre fausse, manquante ou illisible, un nom qui se lit autrement de façon évidente, une forme cassée, un fond qui n'est pas blanc uni) et les petites finitions, qu'un client ne remarquerait pas comme une faute. Sa consigne dit qu'un logo propre et fidèle à l'esquisse choisie, au dessin net et sans défaut visible, vaut 8 ou plus, qu'une petite finition est transmise comme correction si le logo est repris mais ne fait jamais refuser ni descendre la note sous 8, et lui donne pour repère, mot pour mot, la question et la réponse du propriétaire (« Oui très bien je mettrais 9/10 »), sans aucune image d'essai ; ses mots « Le racine du milieu est très bien aussi » nomment un client d'essai et ne vont jamais au relecteur : aucune de ses consignes ne porte un nom ni un exemple d'un projet d'essai ; le seuil reste 8. Une raison qui juge l'idée (« cliché du secteur », « idée banale », « peu originale », pas assez singulière, la comparaison aux agences, « trop proche de l'esquisse ») ne fait jamais refuser un logo, même donnée par le modèle : le code l'écarte en entier. Une note sous 8 ne compte que pour un défaut grave écrit, ou sans aucune explication ; elle ne compte pas quand elle ne tient qu'à l'idée ou qu'à de petites finitions. Un logo qui n'a que des finitions est gardé, ses finitions écrites au compte rendu ; elles ne deviennent des corrections que s'il y a une reprise pour une autre raison. Un défaut grave écrit, avec une note sous 8, fait toujours refuser, et le logo refusé est refait une fois, à la charge du Studio, avec ce défaut dans ses corrections. Un verdict d'avant les finitions garde sa lecture : tous ses défauts écrits comptent comme graves. Rejouées par le code, les quatre relectures réelles de Racine du premier essai donnent « gardé » ; le R bordeaux gardé à 8 reste gardé ; le verdict réel du second essai de la feuille sur le i (note 7, nom lu exact), lu tel quel, reste refusé, et ses deux reproches, mot pour mot, sont de petites finitions (la feuille-point décalée, le haut du i coupé en biais) : rangés en finitions sans changer un mot, il donne « gardé ». La ligne d'évolution du texte de finalisation reste ; le relecteur est le plus fort, effort élevé, un autre modèle que le rédacteur. Une arche, un médaillon ou un badge rond ne font jamais refuser un logo fini ni écarter une esquisse : le critère n'est plus demandé aux relecteurs des logos (ni à celui des esquisses, ni à celui des logos finis), et le code ignore un verdict d'avant qui le donne encore ; la règle sans arche reste pour les photos du site.",
    rejeu: "gratuit",
  },
  {
    id: "douze-esquisses-toujours-correctes", date: "2026-11-25", source: SOURCE_ESSAI_ECUME,
    verdict: "« La création de la planche de logo, et jamais au grand jamais on propose une planche de logo sans les 12 logos fait correctement », puis « Non sina doit réussir à faire les 12 logos correctement sur la planche » (25 novembre 2026), dits par le propriétaire après l'essai réel d'Écume (8 esquisses gardées sur 12).",
    attendu: "Le client voit toujours exactement 12 esquisses correctes, 6 de chaque modèle de la recherche, jamais moins. Chaque esquisse écartée (par la découpe ou par le relecteur, ou sa planche entière) est remplacée avec le même modèle que l'esquisse écartée, par une nouvelle planche de six de ce modèle, la façon la moins chère (une planche de six coûte moins qu'une seule esquisse carrée), avec la demande exacte suivie de « Évite ces pistes déjà présentées : … » ; on y prend, dans l'ordre, ce qui manque, puis c'est relu. Les remplacements sont à la charge du Studio, dans la borne du Studio de la tâche, qui les couvre ; au plus trois tours de remplacement. Borne atteinte, panne ou plafond : la recherche est incomplète, la tâche s'arrête en erreur visible au Studio, rien n'est enregistré ni montré au client, jamais une planche-contact de moins de 12. Le script d'essai écrit, dans son compte rendu et dans esquisses.json, combien des 12 étaient correctes dès les deux planches et combien ont dû être remplacées, lesquelles et pourquoi ; les écartées restent visibles, avec leur raison, sur planche-contact-complete.png.",
    rejeu: "gratuit",
  },
  {
    id: "planche-reprend-la-phrase-du-logo", date: "2026-11-25", source: "docs/studio/PLANCHE-DE-MARQUE.md (partie « La phrase sous le logo, reprise mot pour mot sur sa planche (25 novembre) » ; constat de l'essai réel d'Écume du 25 novembre 2026, présenté par le chef d'orchestre)",
    verdict: "Constat de l'essai réel d'Écume du 25 novembre 2026, présenté par le chef d'orchestre : la planche de marque ne connaît pas la phrase choisie sous le logo. Sa « ligne de la marque » est écrite par les valeurs du métier, sans lien avec la phrase du logo. Or le choix du client se reprend mot pour mot.",
    attendu: "Chaque planche de marque reçoit la phrase choisie par le client sous SON logo, toutes ses lignes, dans l'ordre : dans le Studio, celle enregistrée par la méthode des graphistes pour l'esquisse dont ce logo est tiré ; dans le script d'essai, celle du fichier esquisse-NN-phrase-du-logo.txt écrit à côté du logo fini (un fichier qui manque à côté d'un logo de l'étape 2 : rien n'est lancé). Le code la pose, mot pour mot, dans la ligne de la marque, après l'appel des valeurs du métier, qui ne la reçoit pas et ne la réécrit jamais ; le reste du texte de base reste mot pour mot, sauf les six parties du métier, et la phrase des données vérifiées reste à la toute fin. Un contrôle gratuit vérifie que chaque ligne figure mot pour mot dans le texte envoyé, sinon rien n'est envoyé. Le relecteur de la planche reçoit cette phrase et recopie chaque endroit où elle est écrite ; le code compare lettre pour lettre, comme le nom, l'année et le domaine : une lettre, une ligne manquante, en trop ou hors de l'ordre, ou la phrase lue nulle part fait refuser la planche comme un nom mal écrit, et elle est refaite une fois à la charge du Studio avec cette raison ; ce qui touche la phrase n'est jamais écarté comme micro-texte décoratif. Sans phrase (« aucune », ou rien de choisi), rien ne change : le texte, la demande au relecteur et sa réponse sont ceux d'avant.",
    rejeu: "gratuit",
    remplaceePar: { ...ECUME_ETAPE_3, epreuve: "planche-phrase-par-lignes-et-reprise-qui-part-toujours", sceau: "7885a3c08e367d5edbafc4441d8e25e65dc9944aa3a56f1b3505593a00dcc3a9" },
  },
  {
    id: "planche-phrase-par-lignes-et-reprise-qui-part-toujours", date: "2026-11-25", source: SOURCE_ECUME_ETAPE_3,
    verdict: "Constat du chef d'orchestre, mot pour mot : « Écume, étape 3 : arrêt en erreur, 0,23 € dépensés. La planche A est très belle, mais trois défauts […] ont tout bloqué. » Ses quatre points, tels qu'il les a écrits : « La comparaison de la phrase est fausse. » ; « Une ligne cachée en partie par un objet de la scène (par exemple l'étiquette posée sur un sac) n'est pas une phrase mal écrite. » ; « La reprise n'est jamais partie : « Texte de la planche trop long », 8 939 octets à cause d'environ 18 raisons. » ; « L'échec d'une planche ne doit pas empêcher les autres. »",
    attendu: "Le relecteur de la planche de marque ne juge pas les micro-textes décoratifs, illisibles à taille normale (les lignes d'alphabet des spécimens de polices, le petit texte circulaire d'un badge, l'heure de la barre d'état d'un téléphone) : il les range à part, jamais dans les fautes, et le code les écarte aussi des fautes d'un verdict d'avant ce partage. Tout texte lisible reste juste : une faute dans le nom, une accroche, un titre de bloc, une mention, le domaine ou l'année fait refuser, et le code compare toujours le nom, l'année et le domaine lettre pour lettre. Seules font refuser les promesses mesurables ou les garanties (gratuit, offert, délai, montant, prix, remboursement, garantie, chiffre, note, avis, nombre de clients, sécurité promise…) ; un mot qualitatif ordinaire (soigné, sélectionné, conseils, qualité) ne fait jamais refuser : le code l'écarte de façon sûre, jamais une phrase qui porte un chiffre ou un de ces mots, ni une phrase de plus de six mots. Sa consigne dit qu'une planche complète, juste dans ses textes lisibles et soignée vaut 8 ou plus, qu'un micro-texte décoratif ou un mot qualitatif ne fait jamais descendre la note sous 8, et lui donne pour repère, mot pour mot, la question et la réponse du propriétaire (« C'est très bien »), sans aucune image d'essai ; le seuil reste 8. Une note sous 8 ne compte pas quand rien d'autre que ce qui est écarté n'est reproché ; sans rien d'écrit, elle reste un refus ; ce qui est écarté est écrit au compte rendu. Restent des refus : le nom ou le logo faux ou redessiné, l'année fausse, le domaine différent, la personne sans accord (le relecteur dit où il la voit, et la reprise le reçoit), le logo foncé sur fond sombre, le mot « maquette » ou « mockup », l'élément recopié de la disposition. Chaque planche de marque reçoit la phrase choisie par le client sous SON logo, toutes ses lignes, dans l'ordre : dans le Studio, celle enregistrée par la méthode des graphistes pour l'esquisse dont ce logo est tiré ; dans le script d'essai, celle du fichier esquisse-NN-phrase-du-logo.txt écrit à côté du logo fini (un fichier qui manque à côté d'un logo de l'étape 2 : rien n'est lancé). Le code la pose, mot pour mot, dans la ligne de la marque, après l'appel des valeurs du métier, qui ne la reçoit pas et ne la réécrit jamais ; le reste du texte de base reste mot pour mot, sauf les six parties du métier, et la phrase des données vérifiées reste à la toute fin. Un contrôle gratuit vérifie que chaque ligne figure mot pour mot dans le texte envoyé, sinon rien n'est envoyé. Le relecteur de la planche reçoit cette phrase et dit, pour chaque endroit où elle est écrite, sous forme structurée, l'emplacement, les lignes qu'il lit vraiment et si un objet de la scène en cache une partie ; le code compare seulement les lignes, lettre pour lettre, comme le nom, l'année et le domaine, jamais l'emplacement ni le séparateur (une réponse d'avant, en chaîne, se lit sans l'emplacement qui précède son « : », ses lignes coupées sur « / ») : une lettre fausse, une ligne absente, en trop ou hors de l'ordre, ou la phrase lue nulle part fait refuser la planche comme un nom mal écrit ; ce qui touche la phrase n'est jamais écarté comme micro-texte décoratif. Une phrase cachée en partie par un objet de la scène n'est pas mal écrite : seuls ses mots visibles sont comparés, chacun juste et dans l'ordre, et un mot visible faux, déformé ou illisible fait refuser ; une faute relevée qui ne dit que la partie cachée n'en est pas une ; la consigne du relecteur porte cette règle en termes généraux, sans nom ni exemple d'essai. Sans phrase (« aucune », ou rien de choisi), rien ne change : le texte, la demande au relecteur et sa réponse sont ceux d'avant. Une planche refusée est refaite UNE fois, à la charge du Studio, avec ses raisons à la fin du texte, et cette reprise part toujours : les raisons sont dédoublonnées, rangées des plus graves aux moins graves (la personne visible sans accord, le nom, la phrase choisie, l'année, le domaine, puis le reste, la note en dernier), chacune coupée à 600 octets au plus, et gardées tant que le texte tient dans la taille permise de l'appel d'image (7 000 octets) ; ce qui ne tient pas est compté à la fin ; une seule raison courte garde la forme d'avant ; jamais une reprise sans raison. Refusée deux fois, elle n'est montrée ni au client ni à SINA, ni choisissable (avec moins de deux planches montrées, le choix attend), jamais un troisième essai ; SINA dit qu'elle ne la montre pas et propose de la refaire à sa charge, rien n'est compté sur le budget du client. Chaque planche est indépendante : une planche qui s'arrête en erreur (une panne, un texte refusé avant l'envoi) n'est jamais relancée toute seule ni montrée, elle est signalée au Studio (journal des erreurs et notification de l'administration, jamais au client) et les autres planches sont faites, dans le Studio comme dans le script d'essai. Rejoués par le code, les verdicts réels de A-2 et de B-2 de Racine donnent « gardée », leurs notes de 7 et 7,5 non comptées ; celui de A-1 reste « refusée », pour la personne visible sans accord (des mains) ; celui de B-1 reste « refusée », pour l'emballage recopié de la disposition. Le verdict réel de la planche A d'Écume (premier essai), lu tel quel, ne donne plus aucun des quinze refus faux de la phrase : restent la main visible dans l'image de référence « Mousse délicate », « Dites-le nous ! » au lieu de « Dites-le-nous ! », la phrase déformée sur le sac en tissu, et la note de 5 ; le texte de sa reprise tient dans la taille permise. Le script d'essai reprend une planche à partir de son premier essai déjà payé (REPRENDRE_A) : l'image et le verdict deviennent le point de reprise du Studio, sans aucun appel ; le texte du premier essai doit être exactement celui que le Studio enverrait aujourd'hui, et le logo celui de ce premier essai, sinon rien n'est lancé ; les raisons sont recalculées par le code corrigé ; seule la reprise unique part, à la charge du Studio ; les valeurs du métier déjà écrites ne sont jamais refaites ; le devis compte ce chemin et le script refuse de partir sous son plafond minimal.",
    rejeu: "gratuit",
    remplaceePar: { ...SIGNE_PARASITE, epreuve: "planche-signe-parasite-petite-finition", sceau: "3085942fdb5af7ca98f8b55ee7d74cf54815afe1ab6d01834851d9af47e898e6" },
  },
  {
    id: "planche-signe-parasite-petite-finition", date: "2026-11-26", source: SOURCE_SIGNE_PARASITE,
    verdict: "Constat du chef d'orchestre, mot pour mot : « A, reprise à 8/10 et jugée « montrable » par le relecteur, est pourtant refusée. La seule raison : un accent parasite isolé, « Écume – Savonnerie artisanale |´ », dans le titre de référencement du bloc 10. » La règle du propriétaire déjà scellée, d'où vient la décision : « les petites finitions ne font pas refuser » (épreuve relecteur-petites-finitions-sans-refus, du 25 novembre 2026, reprise par relecteur-du-logo-sans-arche ; ses mots : « Le racine du milieu est très bien aussi »).",
    attendu: "Tout ce que demande planche-phrase-par-lignes-et-reprise-qui-part-toujours reste vrai et rejoué, avec une seule exception : un signe parasite isolé, hors des mots, qui ne change aucun mot (un accent, un trait, une barre ou un point égaré, seul entre deux espaces) est une petite finition, notée au compte rendu, jamais une raison de refus. Le code le reconnaît lui-même dans les fautes du relecteur : le texte lu, recopié entre « », porte au moins un signe isolé ; la faute dit qu'il s'agit d'un signe parasite, sans parler d'une lettre, d'un mot mal écrit ni de l'orthographe ; chacun des autres mots est propre ; une fois ces signes retirés, le texte lu est exactement le texte attendu (celui que donne le relecteur, sinon chaque mot se retrouve, lettre pour lettre et accent pour accent, dans le texte envoyé au dessinateur, le nom, la phrase choisie ou les données vérifiées). Restent des refus, toujours : un accent ou un signe dans un mot ou collé à un mot, une lettre fausse, un mot mal écrit, le nom, la phrase choisie par le client, l'adresse et l'année (comparés lettre pour lettre par le code, et jamais rangés en finition, même relevés avec un signe parasite). Une note sous 8 qui ne tient qu'à des finitions ne compte pas, comme pour les micro-textes ; avec une autre raison, elle compte. Une planche reprise pour une autre raison reçoit aussi ses finitions dans ses corrections, en dernier. La consigne au relecteur le dit en termes généraux, sans nom ni exemple d'essai. Rejoué par le code, le verdict réel de la planche A d'Écume, reprise (A-2, note 8, copié tel quel), donne « gardée », sa seule faute écrite en petite finition ; le script des planches rejuge une planche à partir de son image et de son verdict déjà payés (REJUGER, REJUGER_PLANCHE), sans aucun appel, et la dit gardée dans son résultat et son rapport, prête pour le choix et pour la planche en vrai.",
    rejeu: "gratuit",
    remplaceePar: { ...NI_COMPACT_NI_EMPILE, epreuve: "planche-signe-parasite-petite-finition-v2", sceau: "9d7a44278494e3376dbce88bfdf2458a1dbf91d5430e1bd8b137d30c0805656c" },
  },
  {
    id: "planche-en-vrai-finitions-nettoyees-et-police-de-l-apercu", date: "2026-11-26", source: SOURCE_EN_VRAI_IDENTIQUE,
    verdict: "Les mots du chef d'orchestre : « la planche en vrai est identique en visuel », la règle du propriétaire déjà scellée (épreuve planche-en-vrai-a-l-identique ; ses mots du 25 novembre 2026 : « ça doit être à l'identique en visuel »). Le constat de l'essai réel d'Écume du 26 novembre 2026 (étape 3 reprise) : sur la planche A, l'accent parasite isolé « Écume – Savonnerie artisanale |´ » du titre de référencement du bloc 10, noté en petite finition, serait resté dans la planche en vrai, son bloc 10 étant gardé tel quel quand le copyright et le domaine sont justes ; sur la planche B, le relecteur a écrit : « Seul petit écart : la police « Nunito » est présentée en écriture manuscrite. », et la planche en vrai aurait posé la vraie Nunito, une écriture ronde sans empattements, qui ne ressemble pas à l'aperçu.",
    attendu: "Une petite finition notée n'arrive jamais dans le Studio du client. Les finitions notées par le relecteur sur la planche gardée voyagent avec elle (planche.finitions) jusqu'à la planche en vrai ; tout texte que le code y écrit (les titres, le haut, le ton, le bloc 10) est nettoyé de ses signes parasites isolés (un accent seul, un tilde, une suite de signes, un point ou une virgule seuls, puis un séparateur resté au bout de la ligne), jamais de la ponctuation française ordinaire ni d'un séparateur entre deux mots ; le bloc 10, et de même le ton, sont redessinés par le code dès qu'une petite finition y est notée, au verdict de la planche choisie ou à l'inventaire (une ligne lue qui porte un signe parasite), même quand le copyright et le domaine sont justes ; le texte nettoyé de la finition tient la place de sa ligne si l'inventaire ne l'a pas lue ; le bloc 10 redessiné porte toujours le copyright et la mention vérifiés. Sans finition ni signe parasite, rien ne change : le décor juste est gardé. Rejoué sur le verdict réel de A-2 d'Écume, le bloc 10 est redessiné et l'accent « ´ » n'y est plus. La police suit l'aperçu que le client a vu : le genre de chaque police du catalogue est tiré du catalogue lui-même (sa famille de secours, et les polices d'affiche nommées) ; quand le genre lu sur le spécimen contredit celui de la police nommée (une écriture manuscrite ou à chasse fixe ne se confond avec rien d'autre ; une police d'affiche se lit comme à empattements ou sans), la planche en vrai prend la police du catalogue la plus proche du spécimen dans le genre lu, affiche son vrai nom, la compte remplacée, et SINA le dit au client avec la phrase des polices remplacées, qui nomme la police écrite et l'écriture montrée ; quand le genre concorde, rien ne change, et une police absente du catalogue garde la phrase d'avant. La police la plus proche du spécimen est choisie par l'inventaire, dans le même appel, avant toute retouche : il reçoit la liste des polices du catalogue par genre (seulement des noms de polices, aucun exemple d'essai) et dit, pour chaque police de la case typographies, laquelle ressemble le plus au spécimen montré ; le code prend ce choix s'il est dans le catalogue et dans le genre lu, sinon il garde la règle d'avant (le nom le plus proche dans le genre lu, sinon la police de base du genre : Dancing Script pour l'écriture manuscrite). Quand ce choix diffère de la police nommée, elle est comptée remplacée et SINA dit au client le nom de la police retenue ; quand le genre concorde et que l'inventaire choisit la police nommée, rien ne change. Le devis de l'inventaire compte la liste.",
    rejeu: "gratuit",
    remplaceePar: { ...POLICE_NOMMEE_JAMAIS_REMPLACEE, epreuve: "planche-en-vrai-pas-identique-a-l-apercu-mouture", sceau: "faa2805cdff112b662f2a9f738fd197253b9ce751605090011270dca8cac5a02" },
  },
  {
    id: "planche-en-vrai-identique-a-l-apercu", date: "2026-11-26", source: SOURCE_EN_VRAI_ECUME_4,
    verdict: "Constat du chef d'orchestre sur l'essai réel d'Écume du 26 novembre 2026 (étape 4, la planche en vrai sur la planche B, 1,28 €, 13 images gardées sur 17), mot pour mot : « Les images sont belles, mais la planche en vrai n'est pas identique à l'aperçu. Les défauts viennent surtout de l'assemblage par le code. » Ses six points, tels qu'il les a écrits : « 1. La police manuscrite est mise partout. Sacramento remplace Nunito, et elle sert aussi aux titres des blocs (« 01 SYSTÈME DE LOGOS »…), aux noms et codes de la palette, et aux titres 05 à 10. Tout cela devient illisible. Règle : les titres de blocs, libellés, codes et légendes de la planche gardent la police de mise en page de l'aperçu, en lettres simples. Trouve laquelle : la police de mise en page fixe de la disposition, ou une police sans empattements du catalogue proche de celle de l'aperçu. Les polices de la marque ne servent que dans leur spécimen (bloc 03) et là où l'aperçu les montre. » « 2. Une ligne est ajoutée sous le logo de l'ouverture : « SAVONNERIE ARTISANALE » en manuscrite, en double de la phrase. Elle n'est pas sur l'aperçu. Règle : rien ne s'ajoute qui ne soit pas sur l'aperçu. Trouve d'où vient cette ligne (le code, ou la demande de l'image d'ouverture) et retire-la. » « 3. Des titres en double. Aux blocs 08 et 09, l'ancien titre de l'aperçu reste visible sous le nouveau, qui le chevauche. Au bloc 10, un « r » égaré traîne à la fin du titre. Règle : la zone d'un texte redessiné est entièrement nettoyée avant d'écrire. La mesurer sur l'aperçu, avec le fond mesuré et une marge, ou effacer toute la bande du titre. » « 4. Le bloc 01 n'est pas identique. Le symbole n'a pas été séparé (« je n'ai pas pu séparer proprement… »). Résultat : compact, icône, favicon et badge reprennent le logo entier en tout petit ; le « É » seul et la ligne de bulles de l'aperçu sont perdus ; le texte circulaire du badge est illisible. » « 5. La palette. L'aperçu écrit #C44912, #D97A52, #F6E8DA, #A7B89B, #8C6F4E ; la planche en vrai écrit d'autres codes (#C7470C…). Le client a vu les premiers. Règle : on garde les codes écrits sur l'aperçu (lus par l'inventaire) quand la couleur peinte en est proche, et on peint la pastille avec ce code. On ne prend la mesure que si l'aperçu n'écrit pas de code, ou si le code écrit est loin de la couleur peinte. Les codes retenus font foi partout ensuite : la marque, le site, l'onglet Marque. » « 6. Deux refus faux du relecteur des images de la planche en vrai. publication-4x5 : les mots attendus viennent du sous-titre du bloc 07 (« Des contenus qui inspirent au quotidien »), qui a fui dans l'inventaire de la case. Ce sont de faux manquants. Le texte collé au bord, lui, est un vrai défaut. La correction : les textes attendus d'une case sont seulement ceux qui sont dans sa zone, jamais un titre ou sous-titre de bloc hors de la case. site-telephone : la reprise, notée 8,5, est refusée seulement pour l'heure du téléphone. C'est un micro-texte que la règle dit de ne pas juger : l'heure d'une barre d'état n'est jamais comparée ni reprochée. » La règle du propriétaire, déjà scellée (planche-en-vrai-a-l-identique) : « ça doit être à l'identique en visuel ». Puis, le même jour, les retouches gratuites demandées par le chef d'orchestre (le recalage de la story, décalée de 36 pixels, qui cachait le sous-titre du bloc 07 ; les ombres de feuillage du haut ; les trois mots de chaque couleur), et les mots du propriétaire devant l'onglet Marque d'Écume, mot pour mot : « L'ordi et le téléphone ne sont pas obligés d'être découpés si ? Sinon c'est pas trop mal juste mieux découper les images ».",
    attendu: "Tout ce que demandent planche-en-vrai-a-l-identique et planche-en-vrai-symbole-seul-et-bandeau-sans-marges reste vrai et rejoué, avec ces exceptions. La palette : pour chaque pastille, le code écrit dessous sur l'aperçu (lu par l'inventaire dans la case de la palette, un code par pastille, dans l'ordre) est gardé quand la couleur peinte, mesurée (médiane de la pastille), en est à un écart perceptuel CIEDE2000 de 10 au plus, et la pastille est peinte de ce code ; la mesure n'est prise que si l'aperçu n'écrit pas un code par pastille, ou si le code écrit est plus loin que 10 ; les codes retenus font foi pour la marque du projet, le site et l'onglet Marque ; sur Écume, les cinq codes écrits sont gardés (écarts de 0,7 à 3,2). Le symbole : sans séparation fiable du symbole et du nom, le logo compact, l'icône, le favicon et le badge sont repris de leur tuile de l'aperçu (agrandie quatre fois, fond de la tuile retiré), et sur la planche en vrai ces quatre tuiles gardent l'aperçu agrandi, tel que le client l'a vu, jamais le logo entier en tout petit ; le symbole de la marque est alors ce compact ; le logo horizontal met la marque à gauche et sa phrase à droite quand la phrase se sépare (les lignes de texte fines sous la marque) ; SINA dit que ces versions sont reprises de sa planche, agrandies, et qu'elle peut les refaire en haute définition, prix annoncé avant ; sans tuile, la règle d'avant (le logo complet, et SINA le dit). En plus : les titres des blocs, les noms, codes et mots de la palette, les légendes, les blocs redessinés et le badge refait sont écrits dans la police de mise en page de l'aperçu, une linéale du catalogue (Nunito Sans), jamais dans une police de la marque ; les polices de la marque ne servent que dans leur spécimen (bloc 03), avec la phrase de présentation de chaque police lue sous son nom ; rejoué : la même planche avec une police manuscrite ou une linéale pour la marque a des titres, une palette et un bloc 10 identiques au pixel près, et un spécimen différent. Rien ne s'ajoute qui ne soit pas sur l'aperçu : une ligne du haut que le logo porte déjà (son nom, sa phrase, lus sur le logo par l'inventaire, ou la phrase de la marque) n'est jamais réécrite ; quand toutes le sont, le haut est effacé en entier et seul le logo y est posé, à la place de l'encre du logo de l'aperçu ; sur Écume, « SAVONNERIE ARTISANALE » n'est plus écrite sous le logo. Un titre redessiné : sa zone est mesurée sur l'aperçu (les lignes d'encre au-dessus et au-dessous de la case, les lettres qui continuent à droite) et effacée en entier avec sa case et une marge avant d'écrire ; il est écrit à la hauteur de capitales et sur la ligne de base de l'ancien, sans lettres espacées ; aucune encre de l'ancien titre ne reste dans la bande ; un ancien titre qui dépasse à droite de sa case, ou un texte lu nettement plus court que lui, n'est jamais remplacé : l'aperçu garde son titre. La zone d'une case : à la découpe, quand la case d'une image entre dans la bande d'un titre de bloc et que cette part est la page, son haut est ramené sous la bande ; quand l'aperçu d'une case touche encore la bande, les premières lignes de son inventaire qui commencent au milieu d'un mot et dont aucun mot n'est dans l'image refaite ne sont pas attendues ; un mot coupé par le bord de l'aperçu va avec le mot entier lu ; dans la case du téléphone, l'heure de la barre d'état n'est ni attendue ni reprochée. Rejoués sur les verdicts réels d'Écume : la story du premier essai (note 8) est gardée ; la publication portrait reste refusée, pour le seul texte collé au bord et sa note ; la reprise du téléphone (note 8,5) est gardée. Le script de la planche en vrai réassemble un essai déjà fait à partir de ses fichiers (REASSEMBLER), gratuit : le code d'aujourd'hui refait les logos, la palette, les polices, les textes et l'assemblage, et rejuge chaque image sur son verdict réel ; avec REPRENDRE et un plafond, les cases nommées encore refusées sont reprises une fois, à la charge du Studio, avec leurs raisons ; le devis de cette reprise est donné sans appel (DEVIS_SEULEMENT). Le recalage élargi : après le recalage à 30 pixels, chaque bord d'une photo ou d'une publication est cherché jusqu'à 60 pixels sur les gouttières de la page (colonnes ou lignes claires et unies) : une gouttière d'au moins 8 pixels dans la case, entre une autre image coupée et l'image, ramène le bord à elle ; une image coupée par le bord le pousse jusqu'à la gouttière suivante, jamais dans la bande d'un titre ; sur Écume, la story commence 32 pixels plus à droite que sa case fixe et ne cache plus le sous-titre du bloc 07, la publication portrait n'est plus coupée à droite ; aucune case d'image ne garde la page de la bande d'un titre ; les planches où tout est à sa place ne bougent pas. Le fond de l'aperçu est gardé là où le code efface : seule l'encre est retirée (un point loin du fond, d'une autre vivacité ou nettement plus foncé ou plus clair), remplacée par le fond voisin ; les ombres douces du haut restent ; le texte redessiné se pose dessus. La palette écrit sous chaque couleur tous les mots de l'aperçu lus par l'inventaire, à la suite (« Chaleur, énergie, bienveillance »), renvoyés à la ligne ; le spécimen garde le vrai nom de la police utilisée. Le site en une seule image : « Le site sur ordinateur et téléphone », tout le bloc du site sans son titre, pris sur la planche en vrai assemblée, rogné au contenu, montré dans l'onglet Marque et donné dans le zip à la place des deux images séparées, qui restent en coulisses pour le site. Chaque image montrée et téléchargée est rognée au contenu : le fond mesuré autour (la couleur qui domine son pourtour) part, une marge minime reste ; une photo pleine ne change pas ; les publications et l'ouverture du site gardent leur format exact ; la planche pose l'image d'avant le rognage. Dans la grille de l'onglet Marque, chaque vignette montre l'image entière à sa vraie proportion, sans case de proportion imposée ni fond gris, en colonnes. Le devis du réassemblage compte en option, sans rien lancer, les quatre petites versions du logo en haute définition (LOGO_HD).",
    rejeu: "gratuit",
    remplaceePar: { ...POLICE_NOMMEE_JAMAIS_REMPLACEE, epreuve: "planche-en-vrai-pas-identique-a-l-apercu-mouture", sceau: "26c2a0119862fc21febfb33484d8f171d7f58653f5c485ef23c8fc41863fedad" },
  },
  {
    id: "planche-en-vrai-specimen-mesure-et-ecran-du-reassemblage", date: "2026-11-26",
    source: "docs/studio/PLANCHE-EN-VRAI.md (partie « Le spécimen mesuré et l'écran qui suit le réassemblage (26 novembre 2026) » ; réassemblage gratuit d'Écume : docs/studio/essais-complets/images/ecume/4b-reassemblee et 5b-ecran, branche claude/essais-complets ; aperçu : planche B, 3-planches-2)",
    verdict: "Constat du chef d'orchestre sur le réassemblage gratuit de la planche en vrai d'Écume du 26 novembre 2026, mot pour mot : « Le spécimen du bloc 03 est trop pâle. Sacramento est presque illisible, et les lignes sous Poppins sont plus pâles et plus petites que sur l'aperçu. Le spécimen doit avoir la couleur, la taille et le contraste de l'aperçu. » et « L'écran ne suit pas le réassemblage. »",
    attendu: "Le spécimen du bloc 03 de la planche en vrai est mesuré sur l'aperçu : dans chaque colonne (la police des titres à gauche du filet, celle des textes à droite), les cinq lignes de l'aperçu (le nom, sa phrase, les capitales, les minuscules, les chiffres) sont lues avec leur place, la hauteur de leurs lettres, leur encre (la couleur pleine des lettres, jamais un gris pâle fixe) et l'épaisseur de leur trait ; chaque ligne est redessinée à sa place, à la hauteur de ses lettres, dans cette encre, et une écriture dont le trait rendu est plus fin que celui de l'aperçu est épaissie d'un contour de la même encre, sans dépasser 8 % de la hauteur de la ligne ; la mesure ne dépend pas de l'alignement laissé par les blocs dessinés avant ; une colonne qui n'a pas ses cinq lignes garde la mise en page d'avant. Rejoué sur l'aperçu réel de la planche B d'Écume : chaque ligne redessinée est au moins aussi contrastée que sur l'aperçu (à l'adoucissement des bords près, 2 %), à sa hauteur à 15 % près, d'un trait au moins aussi épais à 15 % près. Un réassemblage ou un rejugement met à jour l'état et le projet, dans le Studio comme dans l'essai, de la même façon que la tâche : les images gardées rangées en haute définition, les dix versions du logo, le symbole et les favicons, la marque du projet relue sur la planche (palette, polices, symbole), les publications, ce que SINA dit, la planche réassemblée et le site en une seule image ; le réassemblage d'un essai écrit etat.json et essai.json à côté de la planche réassemblée et réécrit le parcours du projet ; l'onglet Marque montre exactement la planche réassemblée et ses images gardées, jamais les verdicts d'avant. Rejoué : après un réassemblage simulé d'Écume sur les verdicts réels, la story et le site sur téléphone, regagnés au rejugement, ont leur fichier dans etat.json et dans le parcours, la publication portrait garde l'aperçu, et l'onglet Marque rendu montre la nouvelle planche et la story.",
    rejeu: "gratuit",
    remplaceePar: { ...NI_COMPACT_NI_EMPILE, epreuve: "planche-en-vrai-specimen-mesure-et-ecran-du-reassemblage-v2", sceau: "8b0bbaf007c1771efa0ada5137b1839bb6098e72471c52e902ecd95449a2af77" },
  },
  {
    id: "planche-en-vrai-palette-mesuree-et-logos-en-hd", date: "2026-11-26",
    source: "docs/studio/PLANCHE-EN-VRAI.md (partie « La palette mesurée et les quatre petites versions du logo en haute définition (26 novembre 2026) » ; réassemblage d'Écume : docs/studio/essais-complets/images/ecume/4b-reassemblee, branche claude/essais-complets ; aperçu : planche B, 3-planches-2, copié dans tests/fixtures/ecume-planche-en-vrai ; constat du chef d'orchestre et décision du propriétaire relayée par lui)",
    verdict: "Constat du chef d'orchestre sur la planche en vrai réassemblée d'Écume du 26 novembre 2026, mot pour mot : « les petits textes sous les couleurs de la palette sont plus pâles que sur l'aperçu ». Puis la décision du propriétaire, relayée par le chef d'orchestre : oui pour les quatre versions du logo en haute définition (le compact, l'icône, le favicon et le badge), identiques à l'aperçu, pour 0,69 € à la charge du Studio sur l'essai d'Écume.",
    attendu: "La palette de la planche en vrai : sous chaque pastille (sa colonne va jusqu'à mi-chemin des pastilles voisines), le code lit les lignes de l'aperçu comme pour le spécimen : le nom, le code de la couleur, puis une à trois lignes de mots ; pour chacune, sa place, la hauteur de ses lettres et son encre (la couleur pleine des lettres, jamais le gris pâle fixe d'avant). Chaque ligne est redessinée à sa place, centrée sur son milieu mesuré, le bas de ses lettres sur son bas mesuré, dans son encre, à la taille de son rôle (le nom, le code ou les mots : la médiane des tailles mesurées, sans s'écarter de plus de 5 % de la taille que la ligne demande), toujours dans la police de mise en page de l'aperçu ; les mots sont coupés comme sur l'aperçu (les lignes lues à l'inventaire, sinon par la largeur). Sur l'aperçu réel de la planche B d'Écume, chaque ligne de la planche en vrai est au moins aussi contrastée que sur l'aperçu (à 2 % près pour l'adoucissement des bords) et à sa hauteur à 15 % près. Sans lignes lisibles sous les pastilles, la mise en page d'avant est gardée. Les quatre petites versions du logo : la règle de base de planche-en-vrai-identique-a-l-apercu reste (sans symbole séparable, reprises de leur tuile de l'aperçu, agrandies, gratuites ; SINA propose de les refaire en haute définition, prix annoncé avant). En option payante, chacune est refaite en haute définition à partir de sa tuile de l'aperçu, avec le logo fini choisi joint en deuxième image, par le modèle d'images des logos, comme les autres images de la planche en vrai : la règle des preuves mot pour mot (REGLE_APERCU et la phrase du logo), puis une ligne qui dit l'élément (« C'est la version compacte du logo. », « C'est l'icône seule. », « C'est le favicon. », « C'est le badge rond. ») et, sans accord, « Aucune personne n'apparaît. », en 1088 × 1088, la plus grande taille carrée permise. Le fond de chaque version est retiré par le code, creux compris ; un fond qu'il ne sait pas retirer fait refuser la version sans la relire. Le relecteur des images de la planche en vrai (le plus fort, effort élevé) relit les versions en un appel, chacune face à sa tuile : même forme, mêmes lettres, même texte circulaire s'il est lisible sur l'aperçu (sinon c'est un micro-texte décoratif, jamais jugé), mêmes couleurs, rien d'ajouté, aucun texte coupé, une note de 8 au moins ; le code compare les textes lisibles lettre pour lettre. Une version refusée est refaite une fois, à la charge du Studio, avec ses raisons au début du texte (« À corriger : … »), puis relue ; refusée deux fois, l'agrandissement de l'aperçu est gardé et SINA le dit simplement, sans promettre de la refaire. Une version gardée remplace l'agrandissement dans les fichiers à télécharger, le zip, les favicons et le symbole de la marque ; sur la planche, elle n'est posée dans sa tuile que si elle ne change pas visiblement la case (même proportions que l'encre de l'aperçu à 8 % près, au plus 5 % des points changés de plus de 48 niveaux, comparés flous à la taille de l'aperçu) ; sinon la tuile garde l'aperçu agrandi. Une réfection des logos par le code garde les versions en haute définition. Le devis compte le premier tour au prix d'une image carrée de la planche en vrai et une relecture, et la reprise des quatre dans le plafond minimal exact ; le script d'essai, avec REASSEMBLER, REPRENDRE et LOGO_HD=1, reprend les cases nommées, puis refait les quatre versions, puis réassemble et met à jour l'état et le projet, et refuse de partir sous le plafond minimal exact. Aucune porte côté client ne lance encore cette option.",
    rejeu: "gratuit",
    remplaceePar: { ...COUT_PROBABLE_SEUL, sceau: "cb043a749281d92f245cb20d6e07502244a7a3bd62725fbc15453fd03cdb597f" },
  },
  {
    id: "accord-des-noms-compte-la-verification", date: "2026-11-26",
    source: "docs/studio/ESSAI-TORREFACTEUR.md (étape 1, les noms : l'accord de l'étape ne donnait que 8,66 € à la tâche des noms, pour 9,85 € de maxima ; décision relayée par le chef d'orchestre, 26 novembre 2026)",
    verdict: "Constat, mot pour mot : « l'accord du Studio pour la tâche des noms doit compter aussi la vérification des noms gardés. Il ne doit pas compter sur ce que les appels précédents n'ont pas dépensé. » (décision relayée par le chef d'orchestre, 26 novembre 2026).",
    attendu: "La part des noms de l'accord unique de l'étape (le plafond de la tâche des noms, jusqu'aux noms vérifiés) vaut au moins la somme des maxima de tous les appels que la tâche peut faire : les trois recherches sur le web et l'étude, les deux tours d'idées, les équipes et leur reprise courte, le juge, le second tour des équipes, sa reprise et son juge, puis la recherche sur le web des noms gardés et leur vérification. Le « au plus » de la carte couvre cette part avec les autres morceaux de l'étape.",
    rejeu: "gratuit",
    remplaceePar: { ...COUT_PROBABLE_SEUL, sceau: "e149741db7799b64a17ea1ced0900cda8f56d404e68763e41871bff61379c94a" },
  },
  {
    id: "cout-probable-seul-et-arret-au-double", date: "2026-11-26", source: SOURCE_COUT_PROBABLE,
    verdict: "« Il faut arrêter de montrer des plafond aussi haut ça va faire peur aux clients » (26 novembre 2026), dit par le propriétaire ; ses mots relayés par le chef d'orchestre.",
    attendu: "Tout ce que demandent planche-en-vrai-palette-mesuree-et-logos-en-hd et accord-des-noms-compte-la-verification reste vrai et rejoué, avec ces exceptions : le script de la planche en vrai ne refuse plus de partir sous la somme des maxima ; la part des noms de l'accord unique de l'étape couvre toujours la somme des maxima de tous ses appels, mais ce plafond n'est plus montré sur la carte. La carte d'accord d'une dépense n'annonce que le coût probable, en pourcentage, en tutoyant : « Coût probable : environ 18 % de ton budget IA du mois. » (sous 0,1 % : « moins de 0,1 % ») ; sans coût probable donné par l'outil, le seul chiffre connu est annoncé de même ; jamais « au plus », ni fourchette, ni pire cas, ni plafond, ni dans la carte, ni dans les consignes et le contexte de SINA (le prix de l'étape, la galerie, l'atelier, la vidéo guidée), ni dans le suivi des tâches. Le budget qui manque est dit sans pire cas : ce qui reste, et le coût probable s'il dépasse ce reste ; jamais « ce travail peut coûter jusqu'à ». Le plafond reste en coulisses : chaque appel est réservé avant de partir, et le budget restant doit toujours le couvrir avant la carte. La dépense annoncée (le coût probable de la carte) voyage avec la tâche payante. Avant un appel compté au client, si ce que la tâche a déjà engagé plus le maximum de l'appel dépasse deux fois la dépense annoncée, l'appel ne part pas (le premier appel d'une tâche part toujours) ; plus aucun appel de la tâche ne part, même à la charge du Studio ; l'étape en cours n'est jamais gardée comme point de reprise ; la tâche est mise en attente de l'accord du client, ni finie ni en échec. Le Studio écrit alors la phrase de SINA, sans appel payant : une seule phrase, tutoyée, sans mot technique ni euros, qui dit ce que le travail a déjà pris, ce qui avait été annoncé, que ce qui est fait est gardé, et qui finit par « tu veux que je continue ? » ; une carte le lui demande. Oui (ou « Reprendre » dans le suivi des tâches) : la tâche reprend là où elle s'est arrêtée, la nouvelle dépense annoncée étant ce qui est déjà dépensé plus l'annonce d'origine, et elle s'arrête de nouveau si elle allait en dépasser le double ; non : la tâche est arrêtée, rien de plus n'est dépensé. Elle ne dépasse jamais en silence. Les scripts d'essai du propriétaire (noms, esquisses, finalisation, planches, planche en vrai) partent avec un plafond sous la somme des maxima et le disent ; un plafond illisible ne laisse rien partir. Le garde-fou de l'essai refuse, avant qu'il parte, tout appel dont le pire cas dépasserait ce qui reste ; l'essai s'arrête proprement, garde ses fichiers, écrit ce qui est fait, ce qu'il faudrait au plus pour finir et comment reprendre ; une étape arrêtée n'est jamais gardée incomplète ; l'essai des noms se reprend avec REPRENDRE=1, sans refaire ni repayer ses étapes finies. Le plafond conseillé d'un essai est deux fois le probable, arrondi au demi-euro du dessus (1,45 € : 3 €) ; le devis des noms prévient que ses trois recherches sur le web partent ensemble. Les anciens écrans n'annoncent eux aussi que le coût probable, dit de la même façon : la nouvelle proposition d'une publicité (« Coût probable : environ X % de ton budget IA du mois. Continuer ? ») et la confirmation d'une création par l'IA ; jamais « plafond », « au plus », « estimation … ; plafond … » ni le nombre maximal d'appels. Le plafond par semaine des visuels de la publication automatique reste : c'est le client qui le choisit lui-même, et son libellé le tutoie (« de ton budget IA du mois »). Les tâches lancées par ces écrans (la nouvelle proposition d'une publicité, une publicité conçue par l'IA, une création ou une retouche d'image confirmée) emportent aussi le coût probable montré et s'arrêtent de même avant de dépasser son double ; la phrase de SINA est alors dans le message de la tâche, que l'éditeur des publicités et le suivi des tâches montrent, et « Reprendre » est son oui.",
    rejeu: "gratuit",
    remplaceePar: { ...NI_COMPACT_NI_EMPILE, epreuve: "cout-probable-seul-et-arret-au-double-v2", sceau: "0f1046877b87bfbecd566dc62e2857ced23d50a7a7bea9c6228efa8b9ec6b8e0" },
  },
  {
    id: "planche-produits-de-la-fiche-seulement", date: "2026-11-26",
    source: "docs/studio/PLANCHE-DE-MARQUE.md (partie « Les produits de la fiche seulement, et le signe déclaré isolé (26 novembre 2026) » ; essai réel du torréfacteur, étape 4, 0,76 € : docs/studio/essais-complets/images/torrefacteur/4-planches, branche claude/essais-complets ; verdicts réels, valeurs et texte envoyé copiés tels quels dans tests/fixtures/torrefacteur-planches ; constat du chef d'orchestre ; règle de CLAUDE.md, partie « Photos » : « SINA n'invente jamais l'équipe ni les biens à vendre »)",
    verdict: "Constat du chef d'orchestre, mot pour mot : « Plus grave, et pas vu par le relecteur : la planche B invente des produits. Elle montre des origines et des variétés que le client n'a jamais données : « Brésil Sul de Minas », « Éthiopie Yirgacheffe », « Guatemala Antigua », « Colombie ». C'est contraire à la règle « SINA n'invente jamais les biens à vendre ». »",
    attendu: "Une planche de marque ne montre que les produits du client. Le texte envoyé au dessinateur le dit en positif, dans la partie « produits » (l'une des six parties du métier ; le reste du texte de base reste mot pour mot, et le texte des preuves refait toujours Tenon et Racine à l'identique) : pour une boutique, juste après la liste des produits, une ligne dit que sur les étiquettes, les emballages, les fiches produits et le site, chaque produit porte seulement l'un des noms du client, écrits avec ses mots, la première lettre en capitale, au singulier pour un seul article ; aucune origine, aucune variété n'y est nommée. Le contrôle gratuit des valeurs du métier refuse, et fait réécrire une fois à la charge du Studio, toute origine, variété, gamme, tout pays ou nom propre absents de la fiche du client, dans les produits, les images, l'émotion et les traits ; « haut de gamme » n'est pas une gamme ; ce qui est dans la fiche reste permis. Le relecteur de la planche reçoit la liste des produits du client et relève, dans un champ à part (produitsInventes, où et quoi, recopié lettre pour lettre), chaque nom de produit lisible qui n'en est pas un : une origine, une variété, une gamme, un nom de produit ou de collection ; sa consigne le dit en termes généraux, sans nom ni exemple d'essai. Le code compare chaque nom relevé aux produits de la fiche : un nom dont chaque vrai mot est un mot des produits du client (singulier ou pluriel, accents et capitales mis à part) est permis et écrit au compte rendu ; tout autre fait refuser la planche, comme une promesse, et le compte rendu (les raisons du refus, les notes de la planche) garde le nom exact, l'endroit et les noms du client ; sans liste de produits, rien n'est permis. La reprise ne renvoie jamais un nom inventé au dessinateur, ni comme texte relevé, ni dans un emplacement : la raison qui lui est envoyée dit seulement qu'un nom de produit absent de la fiche est écrit, où, en termes neutres, et rappelle les noms du client ; dans toute autre raison envoyée, les noms relevés comme inventés, les pays et les mots d'origine, de variété ou de gamme absents des produits, du nom et de la phrase du client sont retirés. Rejoué sur le verdict réel de B-2 du torréfacteur, quand le relecteur relève « Éthiopie Yirgacheffe », la planche est refusée, le compte rendu cite le nom, et le texte de la reprise n'en contient aucun ; avec les quatre origines relevées, le texte de la reprise ne contient ni « Brésil », ni « Éthiopie », ni « Guatemala », ni « Colombie », ni « Yirgacheffe », ni « Sul de Minas », ni « Antigua », mais rappelle « Cafés en grains », « Cafés moulus », « Coffrets » ; « Brésil Sul de Minas », « Guatemala Antigua » et « Colombie » aussi ; « Café en grains », « Cafés moulus », « Coffret » sont permis. « 100% Arabica » reste refusé, comme un chiffre inventé.",
    rejeu: "gratuit",
    remplaceePar: { ...FAITS_A_MONTRER, sceau: "11a70111512f70fc9305480ab9df1c39b6685f3e6c833bc3e08e6de8469db908" },
  },
  {
    id: "planche-signe-isole-declare-par-le-relecteur", date: "2026-11-26",
    source: "docs/studio/PLANCHE-DE-MARQUE.md (partie « Les produits de la fiche seulement, et le signe déclaré isolé (26 novembre 2026) » ; essai réel du torréfacteur, étape 4 : docs/studio/essais-complets/images/torrefacteur/4-planches, branche claude/essais-complets ; verdict réel de B-2 copié tel quel dans tests/fixtures/torrefacteur-planches ; constat du chef d'orchestre ; règle du propriétaire déjà scellée par planche-signe-parasite-petite-finition)",
    verdict: "Constat du chef d'orchestre, mot pour mot : « Le signe parasite reste compté comme faute. Le relecteur l'a décrit ainsi : « un petit crochet en forme de « ? » égaré, hors des mots ». Le code (signeParasiteIsole, dans planche-de-marque.ts) ne reconnaît que le signe recopié entre deux espaces. » La règle du propriétaire déjà scellée (planche-signe-parasite-petite-finition, accord écrit du 26 novembre 2026) : « un signe parasite isolé hors des mots, qui ne change aucun mot, est une petite finition notée sans refus ; un mot mal écrit, le nom, la phrase du logo, l'adresse et l'année font toujours refuser ».",
    attendu: "Tout ce que demande planche-signe-parasite-petite-finition reste vrai et rejoué. En plus, le relecteur de la planche déclare lui-même, dans un champ à part (signesIsoles : où il est, et ce qu'il voit), un petit signe égaré hors des mots qui ne change aucun mot, même quand il ne peut pas le recopier entre deux espaces ; sa consigne le dit en termes généraux, sans nom ni exemple d'essai, et lui dit de ne plus le mettre dans fautes. Le code le range en petite finition, notée au compte rendu, jamais une raison de refus ; une note sous 8 qui ne tient qu'à elle ne compte pas ; la finition ne porte aucun texte entre guillemets, pour que la planche en vrai n'en reprenne aucun. Restent des fautes, même déclarés comme signes isolés : un signe qui touche une lettre ou un mot (dans un mot, collé à un mot, sur une lettre, une lettre déformée), ou qui touche le nom, la phrase choisie sous le logo, l'adresse ou l'année ; le nom, l'année et le domaine restent comparés lettre pour lettre. Rejoué sur le verdict réel de B-2 du torréfacteur : tel quel, le signe reste dans fautes ; déclaré dans signesIsoles avec les mots du relecteur, il devient une petite finition, et la planche reste refusée pour la virgule fautive et « 100% Arabica ».",
    rejeu: "gratuit",
  },
  {
    id: "nom-jamais-verifie-sans-comparaison", date: "2026-11-26",
    source: "docs/studio/ESSAI-TORREFACTEUR.md (étape 1, les noms : une seule recherche sur le web des noms gardés, sans aucune page, puis aucun appel de vérification, et les noms marqués « vérifiés » ; décision du chef d'orchestre, 26 novembre 2026)",
    verdict: "Constat, mot pour mot : « Un nom n'est jamais marqué « vérifié » si rien n'a été comparé. » (décision du chef d'orchestre, 26 novembre 2026, après l'essai réel du torréfacteur).",
    attendu: "Dans la tâche des noms, quand la recherche sur le web des noms gardés ne rend aucune page, elle est refaite une seule fois, autrement formulée (chaque nom exact entre guillemets suivi du métier du client, puis le nom suivi du mot « marque »). Une page trouvée, la première ou la seconde fois, passe par la vérification habituelle ; un nom déjà porté dans le même secteur est écarté. Si la seconde recherche ne rend toujours rien, les noms sont gardés, marqués « non vérifiés » dans les données (dans le résultat de la tâche, dans le parcours et pour chaque nom), jamais « vérifiés », et aucun appel de vérification ne part. SINA le dit au client, en une phrase, tutoyée, sans mot technique : « Je n'ai rien trouvé sur Internet pour vérifier que personne n'utilise déjà ces noms dans ton métier : regarde de ton côté avant de choisir le tien. » ; elle ne les dit jamais vérifiés ni libres, et l'adresse sur Internet n'est jamais promise. La recherche refaite est comptée comme les autres appels de la tâche : le devis de la tâche des noms la met dans son maximum (pas dans le probable), et le script d'essai des noms prend ce devis tel quel. Le script d'essai écrit l'état de chaque nom (« vérifié » ou « non vérifié ») et la phrase de SINA dans rapport.txt et noms.json. L'ancien chemin des routes suit la même règle, par la même fonction (une seule façon de faire) : sa recherche vide est refaite une fois, autrement formulée ; toujours rien, chaque planche porte son nom « non vérifié » (jamais « rien trouvé »), aucun appel de vérification ne part, et la même phrase de SINA vient en tête du résultat ; son devis compte aussi la recherche refaite, au plafond seulement. Une tâche d'avant, sans comparaison gardée, n'est jamais relue comme vérifiée.",
    rejeu: "gratuit",
  },
  {
    id: "planche-en-vrai-textes-du-logo-et-faits-inventes", date: "2026-11-26",
    source: "docs/studio/ESSAI-TORREFACTEUR.md (étape 5, la planche en vrai de Mouture, 1,77 € dépensés, rien d'assemblé) et docs/studio/PLANCHE-EN-VRAI.md ; essai réel : docs/studio/essais-complets/images/torrefacteur/5-planche-en-vrai, branche claude/essais-complets ; inventaire, verdicts et textes envoyés réels copiés tels quels dans tests/fixtures/torrefacteur-planche-en-vrai ; constat du chef d'orchestre ; règle de CLAUDE.md, partie « Photos » : « SINA n'invente jamais l'équipe ni les biens à vendre »",
    verdict: "Constat du chef d'orchestre, mot pour mot : « Faux refus « en trop : TORRÉFACTION, ARTISANALE ». C'est la phrase du logo, imprimée sous le logo sur les sachets. » et « Produits et faits inventés dans les images refaites en HD. On y lit « L'ARABY DE PÉROU », « 100% ARABICA », des origines Brésil et Pérou, et « CAFÉ DEPUIS 1928 ». L'aperçu A n'en avait pas. »",
    attendu: "Sur la planche en vrai, là où le logo est (dans l'aperçu ou dans l'image refaite), le nom de la marque et la phrase de son logo, toutes ses lignes, sont toujours attendus : ils ne sont jamais comptés en trop, même quand l'inventaire ne les a pas relevés ; la casse des lettres du logo ne compte pas, chaque lettre et chaque accent si : un mot du logo mal écrit reste en trop. Le texte envoyé pour refaire une image en haute définition garde la règle des preuves mot pour mot ; la ligne qui dit l'élément ajoute, en positif, que les étiquettes et les emballages ne portent que les textes de l'aperçu, le nom de la marque, la phrase de son logo et les noms des produits de la fiche du client, et qu'aucune date, aucune origine, aucun chiffre n'y est ajouté. Le relecteur des images refaites reçoit les produits de la fiche et la phrase du logo, et relève à part (inventes) tout nom de produit, toute origine, date, année ou chiffre lisible absent de l'aperçu et de la fiche ; le code refuse l'image pour eux, ainsi que pour toute ligne lue absente de l'aperçu qui porte un chiffre, un pays, une origine, une variété ou une gamme, et le compte rendu les cite mot pour mot ; le nom d'un produit de la fiche n'est jamais une invention. La reprise ne renvoie jamais au dessinateur un texte inventé ni un mot en trop : elle dit qu'un texte absent de l'aperçu est écrit et rappelle les noms des produits de la fiche. Rejoué sur les verdicts réels de Mouture : publication-1x1, publication-9x16 et site-ordinateur sont gardées ; produit-1, produit-2 et reference-4 ne sont plus reprochés pour « TORRÉFACTION », « ARTISANALE » ni pour le nom ; produit-3 est refusé pour « L'ARABY DE PÉROU » et « 100% ARABICA », reference-5 pour « DEPUIS 1928 », reference-6 pour « L'ARABICA PUR BRÉSIL » ; le texte de leur reprise ne contient ni « PÉROU », ni « BRÉSIL », ni « 100% », ni « ARABICA », ni « 1928 », et contient « Cafés en grains », « Cafés moulus », « Coffrets ».",
    rejeu: "gratuit",
    remplaceePar: { ...FAITS_A_MONTRER, sceau: "3ce9e046540c1bc9f8dd5736e2e4d50b91777315a6982abadf7c3b6b86b02764" },
  },
  {
    id: "erreur-technique-jamais-montree-au-client", date: "2026-11-26",
    source: "docs/studio/PLANCHE-EN-VRAI.md (essai réel de la planche en vrai : une image tombée sur une erreur au résultat incertain, notification au client « Résultat incertain chez openai:gpt-image-2.5-sunburst (Connection error.) … Vérifiez la consommation chez le fournisseur » ; décision du chef d'orchestre, 26 novembre 2026)",
    verdict: "Décision du chef d'orchestre du 26 novembre 2026, mot pour mot : « Le client ne doit jamais voir un identifiant de modèle, un texte technique ou une consigne qu'il ne peut pas suivre. »",
    attendu: "Quand une tâche tombe sur une erreur d'un appel à l'IA au résultat incertain, ou sur une coupure du réseau, le client ne lit qu'une phrase de SINA, écrite par le code, simple et tutoyée, en français et en anglais : ce qui est fait est gardé, une image (ou plusieurs, ou une vidéo, ou une étape) n'a pas pu être créée à cause d'un problème de connexion (ou d'un problème passager), et SINA peut la refaire quand il veut ; par exemple « J'ai gardé tout ce qui est fait. Une image n'a pas pu être créée, à cause d'un problème de connexion : je peux la refaire quand tu veux. » Cette phrase est la seule chose qu'il voit dans le message de la tâche, dans son suivi et dans sa notification ; elle ne contient ni identifiant de modèle, ni « openai », ni « fournisseur », ni « Connection error », ni « résultat incertain », ni consigne de vérifier une consommation. Une nouvelle tentative automatique après une coupure ne montre pas non plus le texte du réseau. Le détail technique (fournisseur, modèle, cause du réseau, résultat incertain, coût maximal retenu) reste au Studio, visible par l'administrateur seulement : colonne de la tâche (tâches en échec de la page d'administration) et journal des erreurs. Une autre erreur, qui n'est pas technique, garde son message.",
    rejeu: "gratuit",
  },
  {
    id: "textes-du-client-alignes", date: "2026-11-26",
    source: "docs/studio/LE-STUDIO-DE-A-A-Z.md (règles du propriétaire : le client est tutoyé et n'entend que SINA ; « Le client ne voit jamais d'euros pour l'IA » ; relevé des textes au commit a19e6278 ; décision du chef d'orchestre, 26 novembre 2026)",
    verdict: "Décision du chef d'orchestre du 26 novembre 2026, mot pour mot : « aligner tous ces textes dans un même lot gratuit : tutoiement, aucun mot technique, aucun euro pour l'IA (règle du propriétaire) ».",
    attendu: "Les textes que le client lit dans les messages de tâche, les notifications, le fil de SINA et les écrans relevés le 26 novembre 2026 le tutoient, en français comme en anglais, et ne contiennent ni « vous », ni « votre », ni « fournisseur », ni « API », ni « moteur local », ni code d'erreur (« erreur 503 »), ni commande ou nom d'outil (« Codespace », « sudo », « ffmpeg »), ni identifiant de modèle, ni montant en euros lié à l'IA ; aucune consigne qu'il ne peut pas suivre (« faites vérifier le résultat incertain »). Une étape déjà lancée : SINA dit qu'elle a gardé ce qui est fait, qu'elle ne la relance pas d'office pour ne rien compter deux fois sur son budget IA, et qu'il peut lui demander de la reprendre. Une tâche coupée en route : sa phrase dit la même chose, en tutoyant, sans « fournisseur » ni « coût maximal » ; le détail reste au Studio (colonne de la tâche, journal des erreurs). Le budget IA du mois utilisé par la publication automatique : une recharge est proposée sans aucun montant. Un outil vidéo du Studio absent : le client lit une phrase simple ; la marche à suivre pour l'installer reste au Studio. Dans le fil de SINA, une panne se dit comme SINA la dirait (« Je n'ai pas pu le faire : … », « Je me suis arrêtée : … »), jamais « Échec de l'outil », « Erreur : » ni « L'exécution s'est arrêtée ». La reprise d'une création de site coupée reconnaît la coupure par le code de son échec (étape déjà lancée, tâche coupée, appel au résultat incertain), jamais par le texte lu par le client : elle marche avec les nouvelles phrases, et un autre refus, même si son texte contient « incertain », se refait.",
    rejeu: "gratuit",
  },
  {
    id: "planche-en-vrai-pas-identique-a-l-apercu-mouture", date: "2026-11-27",
    source: "docs/studio/ESSAI-TORREFACTEUR.md (étape 5 finie de Mouture, 2,62 € ; essai réel : docs/studio/essais-complets/images/torrefacteur/5-planche-en-vrai et 6-ecran, branche claude/essais-complets ; inventaire, verdicts réels des deux passes et image d'ouverture gardée copiés dans tests/fixtures/torrefacteur-planche-en-vrai ; constat du chef d'orchestre)",
    verdict: "Constat du chef d'orchestre sur l'essai réel de Mouture du 27 novembre 2026 (étape 5 finie, sans coupure, 2,62 € pour l'étape), mot pour mot : « La planche est assemblée, mais elle n'est pas identique à l'aperçu A. » Ses cinq points, tels qu'il les a écrits : « 1. Monochrome foncé, monochrome clair et inversé sont illisibles. Le code peint tout l'hexagone d'une seule couleur, et le nom disparaît. Sur l'aperçu, ces versions étaient lisibles. Pour un logo à aplats (badge rempli), la version monochrome garde le contraste intérieur : deux tons, ou le dessin reprend les creux. Sinon, on reprend la case de l'aperçu, comme pour le compact. » « 2. Le logo horizontal est identique au principal. Sur l'aperçu, c'est le symbole à gauche et le nom à droite. Si le code ne sait pas le composer, reprends-le de la case de l'aperçu. » « 3. Les polices sont inversées. L'aperçu montre Montserrat à gauche (titres) et Playfair Display à droite. La planche en vrai écrit « Playfair Display / Nunito » et remplace Montserrat par Nunito, alors que Montserrat est au catalogue. L'ordre et les rôles se lisent sur la place dans l'aperçu : la colonne de gauche ou la première est la police des titres, sauf si l'aperçu dit autrement. Une police nommée qui est au catalogue n'est jamais remplacée. L'exception déjà décidée reste : quand le genre lu contredit la police nommée, l'inventaire choisit la plus proche du spécimen. Si l'inventaire a lu un mauvais genre, la police nommée et au catalogue doit l'emporter quand son genre est compatible. » « 4. Le bandeau du haut. Des débris de lettres (« D », « à ») restent sous le logo. Un trait vertical apparaît à gauche de l'accroche. Le fond derrière le logo est un aplat crème, alors que l'aperçu a la photo. Le nettoyage doit tout effacer, et le fond doit être celui de l'aperçu (photo comprise). » « 5. Les faux refus des images. Les noms des produits de la fiche posés sur les sachets (« Cafés en grains », « Cafés moulus », « Coffrets », au singulier comme au pluriel, quelle que soit la casse) ne sont jamais du « texte en trop ». L'inventaire a raté « Saveurs intenses » sur la 4:5 : un texte lisible dans l'aperçu de la case doit être attendu. Si l'inventaire ne l'a pas recopié, le relecteur ne doit pas le compter en trop quand il est visible sur l'aperçu de la case. »",
    attendu: "Tout ce que demandent planche-en-vrai-finitions-nettoyees-et-police-de-l-apercu et planche-en-vrai-identique-a-l-apercu reste vrai et rejoué, sauf : une police nommée, au catalogue, dont le genre est compatible avec le genre lu sur le spécimen, n'est plus remplacée par le choix de l'inventaire (elle l'emporte, n'est pas comptée remplacée, et rien n'est dit au client) ; et une version de mise en page du logo (horizontal, empilé) que le code rend identique au logo principal, ou illisible, est reprise de sa tuile de l'aperçu, pour tout client : chez Écume, le logo empilé, identique au principal, s'ajoute aux quatre versions reprises (compact, icône, favicon, badge). En plus, rejoué sans aucun appel sur les vrais fichiers de Mouture (aperçu A, logo fini, inventaire réel, verdicts réels des deux passes, image d'ouverture gardée). 1. Un logo à aplats (ses points pleins en deux tons nets, séparés par le seuil d'Otsu, chaque part à 8 % au moins, 0,35 d'écart de luminosité au moins) a ses monochromes aux creux : un seul ton, les parts claires du dessin (lettres, flamme, filets) creusées ; l'inversé peint seulement ces parts claires en blanc sur le fond sombre. Le nom reste lisible : le contraste mesuré (WCAG) entre les points des lettres et ceux de l'aplat qui les entoure, version posée là où elle sert (le foncé sur le fond clair de la marque, le clair et l'inversé sur son fond sombre), vaut 3 au moins ; sinon la version est reprise de sa tuile de l'aperçu. Un logo d'un seul ton garde sa silhouette teinte. 2. Sans symbole ni phrase séparables, le logo horizontal est repris de sa tuile de l'aperçu (logo-2), et le logo empilé de la sienne (logo-3), jamais le logo principal ; sans tuile, la règle d'avant. Sur la planche, le logo horizontal, le logo empilé, les deux monochromes et l'inversé faits par le code ne sont posés dans leur tuile que s'ils ne changent pas visiblement leur case (même mesure que les versions en haute définition) ; sinon la tuile garde l'aperçu agrandi, avec la moitié de l'espace entre les tuiles, et le fichier à télécharger reste celui du code. 3. Les rôles des polices se lisent sur leur place dans la case typographies de l'inventaire : la police nommée la première est celle des titres, sauf si l'aperçu dit autrement (le mot « titre » sur la ligne du nom ou juste avant) ; pour Mouture, Montserrat en titres, Playfair Display en textes, et leurs phrases de présentation suivent. Une police nommée, au catalogue, dont le genre est compatible avec le genre lu sur le spécimen, l'emporte sur le choix de l'inventaire : jamais remplacée, rien n'est dit au client ; quand le genre lu la contredit, le choix de l'inventaire est pris, comme avant. 4. Une ligne du haut d'un seul mot d'au plus trois lettres, quand le bandeau d'ouverture porte du texte, est un morceau du titre voisin : jamais écrite sous le logo ; le haut porté par le logo pose le logo à la place de l'encre du logo de l'aperçu (le plus grand bloc d'encre de la case). Seuls le logo de l'aperçu et les débris sont effacés, sur le fond de l'aperçu ; un filet fin du décor et le reste de la case gardent l'aperçu ; les colonnes entre la case du haut et celle du bandeau sont nettoyées. L'image d'ouverture posée entière garde, de part et d'autre, l'aperçu sans son encre, chaque bande sur son propre fond (photo comprise), sous un fondu de 4 % de ses bords ; jamais un aplat. Rejoué : aucune encre de l'ancien titre entre le logo et l'image, et la bande de droite garde la photo sombre. 5. Une ligne lue qui est le nom d'un produit de la fiche (singulier ou pluriel, toute casse) n'est jamais en trop, et une ligne attendue qui est un nom de produit, rendue par le même produit, ne manque pas ; une ligne lue dont chaque mot est déjà attendu dans la case (un texte de l'aperçu écrit une seconde fois) n'est pas en trop ; le relecteur relève aussi, dans aussiSurLApercu, les textes lus qu'il voit écrits de la même façon sur l'aperçu de la case : ils ne sont pas en trop s'ils sont dans ses textes lus, et un fait inventé reste toujours refusé. Rejoué sur les verdicts réels de la reprise : publication-4x5, produit-3, emballage et reference-6 sont gardées ; produit-2 (« EXCELLENCE »), reference-5 (« Café de Qualité »), site-telephone (la phrase manuscrite perdue) et reference-4 (texte coupé) restent à refaire.",
    rejeu: "gratuit",
    remplaceePar: { ...REPRISE_HD_DES_TROIS_IMAGES, epreuve: "planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe", sceau: "cffb209e56893c7d10b33ab8ab87bea0f08cd2e212b4f09456a4d77fa0c541d9" },
  },
  {
    id: "planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe", date: "2026-11-27",
    source: "docs/studio/ESSAI-TORREFACTEUR.md (reprise des trois images de Mouture, encore refusées ; essai réel : docs/studio/essais-complets/images/torrefacteur/5c-reprise-trois-images, branche claude/essais-complets, commit d448fa8 ; verdicts, raisons et textes envoyés réels copiés tels quels dans tests/fixtures/torrefacteur-planche-en-vrai/reprise-trois-images ; décision du chef d'orchestre)",
    verdict: "Décision du chef d'orchestre du 27 novembre 2026 sur la reprise réelle des trois images de Mouture (produit-2, reference-4, reference-5, encore refusées), relayée mot pour mot : « Je tranche, sans dépense, avec des tests sur ces verdicts réels ». Ses quatre points, tels qu'il les a écrits : « 1. Micro-textes illisibles de l'aperçu : le modèle d'images y écrit des mots plausibles (« ÉTIOPIENNE », « 100% ARABICA », « TORRÉFIÉ EN FRANCE », « Café de Paris »). Ajoute à la consigne de reprise en HD, en positif : « les petits textes illisibles de l'aperçu restent de simples traits ou une texture, sans aucun mot lisible ; seuls les mots déjà lisibles sur l'aperçu sont écrits ». » « 2. La phrase du logo (et le nom) est encore comptée « en trop ou mal écrite » à l'intérieur du logo posé (produit-2, reference-4). Le nom et la phrase du logo ne sont jamais une faute quand ils sont exacts, où que le logo soit posé : le code doit écarter ces raisons quand le texte relevé est exact (comparaison lettre pour lettre déjà existante, réutilise-la), et la consigne du relecteur le dit. » « 3. Une coupe au bord fidèle à l'aperçu ne fait jamais refuser : le relecteur écrit lui-même « comme sur l'aperçu » et refuse quand même (reference-4). Le code écarte une raison de coupe/bord qui se dit fidèle à l'aperçu, et la consigne le dit. » « 4. Palette du bloc 02 (faite par le code) : codes et légendes un peu flous et pâles ; leur netteté et leur encre doivent égaler l'aperçu (rendu du texte net, encre pleine, pas d'adoucissement/opacité réduite). »",
    attendu: "Tout ce que demande planche-en-vrai-pas-identique-a-l-apercu-mouture reste vrai et rejoué, sauf : reference-4 (essai 2) n'est plus refusée pour sa coupe, que le relecteur dit comme dans l'aperçu ; elle reste à refaire pour ses étiquettes. En plus, pour tout client, sans aucun nom ni exemple d'essai dans une consigne envoyée à l'IA : 1. La ligne qui dit l'élément, dans le texte envoyé pour refaire chaque image en haute définition, porte en positif « Les petits textes illisibles de l'aperçu restent de simples traits ou une texture, sans aucun mot lisible ; seuls les mots déjà lisibles sur l'aperçu sont écrits. » ; la règle des preuves reste mot pour mot ; une image reçue avant cette ligne est reconnue sans être repayée ; la consigne du relecteur dit qu'un mot lisible écrit à la place d'un petit texte illisible est un texte inventé. 2. Le nom de la marque et la phrase de son logo, écrits exactement, ne sont jamais une faute là où le logo est, quelle que soit sa place (une étiquette, un sachet, une enseigne) : la comparaison lettre pour lettre existante les écarte, un mot du logo mal écrit reste une faute ; toute reprise, celle du réassemblage comprise, reçoit la phrase du logo et les produits de la fiche ; la consigne du relecteur le dit. 3. Une coupe au bord fidèle à l'aperçu ne fait jamais refuser : le relecteur le dit à part (coupeCommeSurLApercu) ; dans un verdict sans ce champ, le code la reconnaît quand chaque proposition de son pourquoi qui parle d'une coupe ou d'un bord dit aussi qu'elle est comme sur l'aperçu, jamais sur un simple « fidèle à l'aperçu » ; les mots tronqués par cette coupe (le début d'une ligne attendue ou d'un texte du logo) ne sont ni en trop ni manquants ; une coupe qui n'est pas dite fidèle reste une faute. 4. Sous chaque pastille de la palette, le code et les mots sont écrits à l'encre pleine de leur ligne sur l'aperçu (le cœur des traits, jamais la moyenne de leurs bords adoucis), posés sur des pixels entiers, jamais avec une opacité réduite ; le nom garde l'encre mesurée. Rejoué sans aucun appel sur les verdicts réels de la reprise : produit-2 et reference-4 ne sont plus reprochées pour « TORRÉFACTION », « ARTISANALE » ni pour le nom ; reference-4 ne l'est plus pour sa coupe ni pour « MOU », « TORRÉF », « E » ; les trois restent refusées pour un mot lisible écrit à la place d'un petit texte de l'aperçu (« ÉTIOPIENNE » ; « 100% ARABICA », « TORRÉFIÉ EN FRANCE » ; « Café de Paris »), et produit-2 et reference-5 pour leur note ; le texte de leur prochaine reprise porte la ligne des petits textes et celle des étiquettes, sans aucun de ces mots inventés. Sur l'aperçu réel de Mouture, chaque code et chaque légende de la palette est au moins aussi contrasté que l'encre pleine de sa ligne sur l'aperçu, plus que l'encre mesurée d'avant, et la plupart de ses points d'encre sont au cœur du trait.",
    rejeu: "gratuit",
    remplaceePar: { ...NI_COMPACT_NI_EMPILE, epreuve: "planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe-v2", sceau: "ea5de1eb902ed36211101f57caea7f208115c5ab3f9f506eab188732ee6fc6eb" },
  },
  {
    id: "faits-a-montrer-demandes-avant-la-marque", date: "2026-11-27",
    source: "docs/sina-savoir/questions-avant-la-marque.md (le cahier « ce que SINA demande avant la marque », lu par le code : src/lib/syna-agent/faits-a-montrer.ts ; demande du propriétaire relayée par le chef d'orchestre le 27 novembre 2026, après l'essai réel du torréfacteur : docs/studio/ESSAI-TORREFACTEUR.md)",
    verdict: `Les mots du propriétaire, le 27 novembre 2026 : ${MOTS_DES_FAITS_A_MONTRER}.`,
    attendu: "Tout ce que demandent planche-produits-de-la-fiche-seulement et planche-en-vrai-textes-du-logo-et-faits-inventes reste vrai et rejoué quand le client n'a donné aucun fait (le texte envoyé, la consigne du relecteur et ses raisons ne changent pas, à la lettre près). En plus, pour tout client, sans aucun nom ni exemple d'essai dans une consigne envoyée à l'IA : 1. Un cahier (docs/sina-savoir/questions-avant-la-marque.md), lu par le code, dit quoi demander : une partie générale (l'année de création ; la ville, et s'il veut la montrer), une partie pour une boutique (le nom exact de chaque produit, puis pour chacun ses formats ou poids, son origine, ses mentions et labels, où il est fabriqué ou transformé), une pour des prestations (leurs noms exacts, leur durée, leur lieu), et des parties par métier (boutique alimentaire, café : degré de torréfaction et notes de goût, artisan) choisies par le code d'après l'activité et l'offre du client, jamais une liste figée. Aucune question sur le logo. 2. Pendant « Faire connaissance », ces faits entrent dans le parcours après les sujets de la fiche : le résumé (start.confirm) est refusé tant qu'un fait n'a pas été demandé ; une question à la fois, une par sujet pour tous ses produits ; sous chaque question d'un fait (askField « fait:<sujet> »), le Studio pose les deux réponses « Je ne sais pas » et « Je préfère ne pas le montrer ». 3. Le Studio empêche de redemander un fait déjà répondu (donné, « je ne sais pas » ou « je préfère ne pas le montrer ») : la réponse de SINA qui le redemande est renvoyée, par son sujet dit ou par sa question. 4. Chaque réponse va dans la fiche (start.fait), avec son état : donné (sa valeur, mot pour mot), « je ne sais pas », « je ne veux pas le montrer » ; rien qui ne soit dans son dernier message ; elle est visible et corrigeable dans « Ce que SINA sait de toi ». 5. Les faits donnés vont, en positif, dans la partie « produits » du texte de la planche de marque (une ligne de mentions vraies, après la liste et la ligne des noms), dans la ligne des étiquettes de la planche en vrai (« et ces mentions vraies, données par le client, écrites exactement »), et dans la consigne des textes (publications, site) ; les relecteurs de la planche et de la planche en vrai les reçoivent comme permis. Écrits exactement, ils ne sont jamais des promesses, des chiffres inventés ni des produits inventés ; tout autre poids, origine, date ou chiffre reste refusé, et la règle des petits textes illisibles reste mot pour mot. 6. Ce qu'il ne veut pas montrer n'est jamais envoyé à un modèle ni écrit : son sujet seul est dit dans la fiche ; lu sur une image, une valeur, une publication ou un texte du site, il fait refuser. 7. Une image déjà reçue n'est jamais payée deux fois : le texte d'avant les mentions vraies est reconnu (texteSansLesMentionsVraies). Rejoué sans aucun appel : pour un client qui vend du café, les sujets sont, dans l'ordre, noms, formats, origine, mentions, fabrication, torrefaction, notes_de_gout, annee, ville ; « 250 g », « Origine Éthiopie » et « Depuis 2019 », donnés, sont gardés sur la planche et sur une image refaite ; « 1 kg » et « Origine Brésil », non donnés, restent refusés ; « Nantes », qu'il ne veut pas montrer, fait refuser ; le résumé est refusé tant que les noms, l'année et la ville ne sont pas demandés.",
    rejeu: "gratuit",
    remplaceePar: { ...NI_COMPACT_NI_EMPILE, epreuve: "faits-a-montrer-demandes-avant-la-marque-v2", sceau: "294017b40af26f440410ee4c469aae8d53db63ca77d85098d5b41d361fd1f7a8" },
  },
  {
    id: "planche-en-vrai-noms-de-produits-exacts", date: "2026-11-27",
    source: "docs/studio/ESSAI-TORREFACTEUR.md (partie « Les noms de produits comparés aux noms exacts du client (27 novembre 2026) » ; reprise réelle de Mouture avec ses faits : docs/studio/essais-complets/images/torrefacteur/5d-reprise-vrais-faits, branche claude/essais-complets, commit d8b3c1b ; verdicts, raisons et textes envoyés réels copiés tels quels dans tests/fixtures/torrefacteur-planche-en-vrai/reprise-vrais-faits, avec le fichier du client et ses réponses ; constat et décision du chef d'orchestre)",
    verdict: "Constat du chef d'orchestre, le 27 novembre 2026, mot pour mot : « Sur reference-4, on lit sur des étiquettes « CAFÉ MOULUS » alors que le client a donné « Café moulu », et « COFFRETS » alors qu'il a donné « Coffret découverte ». Rien ne l'a relevé. » Sa décision : « un nom de produit lisible sur une étiquette doit être comparé aux noms exacts donnés par le client ».",
    attendu: "Pour tout client qui a donné les noms exacts de ses produits (faits à montrer, sujet « noms »), sans aucun nom ni exemple d'essai dans une consigne envoyée à l'IA : 1. Sur la planche en vrai, un nom de produit lisible sur une étiquette, une boîte ou un emballage est comparé aux noms exacts donnés par le client : la casse ne compte pas ; les espaces, les apostrophes et les tirets sont unifiés ; chaque lettre et chaque accent comptent. Il fait refuser l'image quand il n'est ni l'un de ces noms, mot pour mot, ni un texte déjà lisible sur l'aperçu de la case (une suite de mots d'une ligne de l'inventaire, un mot coupé au bord de la case compris, ou un texte que le relecteur voit aussi sur l'aperçu) ; un nom des produits de la fiche écrit autrement que ses noms donnés fait refuser aussi. Le nom et la phrase du logo exacts ne sont jamais une faute ; une coupe fidèle à l'aperçu reste excusée ; les petits textes illisibles restent des traits ; un fait inventé reste refusé pour lui-même. 2. Les noms lus sont ceux que le relecteur recopie à part (nomsDeProduits, demandé seulement quand le client a donné ses noms) et, lu par le code, aussi pour un verdict d'avant ce champ, chaque ligne lue dont tous les vrais mots sont des mots de produits, coupée à ses séparateurs quand elle en porte plusieurs. 3. Le texte envoyé pour refaire une image en haute définition donne ses noms exacts, tels quels, dans la ligne des étiquettes, à la place des produits de la fiche ; la reprise ne recopie jamais un nom mal écrit pour le dessinateur et lui rappelle ses noms exacts ; une image reçue avec un texte plus ancien (sans faits, ou avec ses mentions mais les produits de la fiche) est reconnue sans être repayée. 4. Sans noms donnés, le texte envoyé, la demande au relecteur et ses raisons ne changent pas, à la lettre près. Rejoué sans aucun appel sur le verdict réel de reference-4 de la reprise de Mouture, avec les faits réels du client : refusée pour « CAFÉ MOULUS » et « COFFRETS », et pour eux seuls ; sans ses faits, comme la reprise l'a jugée, gardée ; « CAFÉ MOULU » de produit-2, refaite dans la même reprise, est gardé ; le texte de la reprise de reference-4 ne contient ni « MOULUS » ni « COFFRETS », et contient « Café en grains », « Café moulu », « Coffret découverte ».",
    rejeu: "gratuit",
  },
  {
    id: "ni-logo-compact-ni-logo-empile", date: "2026-11-27",
    source: "docs/studio/PLANCHE-EN-VRAI.md (partie « Ni logo compact ni logo empilé, et les défauts de Havane (27 novembre 2026, sans dépense) » ; essai réel de Havane : docs/studio/essais-complets/havane-defauts.md, branche claude/essais-complets, commit ca5327a ; mots du propriétaire relayés par le chef d'orchestre)",
    verdict: `Les mots du propriétaire, le 27 novembre 2026, relayés par le chef d'orchestre : ${MOTS_NI_COMPACT_NI_EMPILE}.`,
    attendu: "Tout ce que demandent planche-de-marque-openai, planche-signe-parasite-petite-finition, faits-a-montrer-demandes-avant-la-marque, planche-en-vrai-specimen-mesure-et-ecran-du-reassemblage, cout-probable-seul-et-arret-au-double et planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe reste vrai et rejoué, sauf ce qui nomme le logo compact ou le logo empilé. Ni logo compact ni logo empilé, nulle part, pour tout client, sans aucun nom ni exemple d'essai dans une consigne envoyée à l'IA : 1. Le texte envoyé pour la planche de marque est le texte des preuves sans ses deux lignes « - logo empilé » et « - logo compact » ; tout le reste du texte de base est mot pour mot (les six parties du métier, la phrase des données vérifiées et les lignes ajoutées depuis restent celles des épreuves) ; le texte des preuves refait toujours Tenon et Racine à l'identique ; une forme inattendue arrête tout avant l'envoi ; une planche déjà payée avec le texte d'avant est reconnue, jamais repayée. 2. La planche en vrai fait huit versions du logo (principal, horizontal, icône, favicon, monochrome foncé, monochrome clair, inversé, badge). Sur une planche d'avant, à dix cases, les huit cases gardées se répartissent sur toute la rangée du bloc 01, dans l'ordre, sans vide ni chevauchement, chacune au moins aussi large que sur l'aperçu, et la légende de l'aperçu de chaque case la suit (jamais un morceau de la légende voisine) ; une planche dessinée à huit cases est lue telle quelle. 3. L'onglet Marque et le zip ne montrent que les huit versions ; un ancien projet qui a encore les fichiers du compact ou de l'empilé ne les montre plus. 4. Seuls l'icône, le favicon et le badge repris de l'aperçu sont refaits en haute définition. 5. Le symbole de la marque (site, avatar, favicons) est le symbole séparé du logo ; sans lui, l'icône reprise de l'aperçu ; sinon le logo entier, jamais un bout du logo. Rejoué sans aucun appel : les rejeux des six épreuves, les huit versions d'Écume (icône, favicon et badge repris de l'aperçu, le symbole est l'icône), les petites versions en haute définition d'Écume refaites en trois appels puis une reprise, et le texte envoyé de Tenon sans les deux lignes.",
    rejeu: "gratuit",
  },
  {
    id: "esquisse-sans-le-nom-en-entier-jamais-gardee", date: "2026-11-27",
    source: "docs/studio/LOGO-METHODE-DES-GRAPHISTES.md (essai réel de la maroquinerie, étape 2, les esquisses : docs/studio/essais-complets/images/maroquinerie/2-esquisses, branche claude/essais-complets ; verdicts réels du relecteur et esquisses.json copiés tels quels dans tests/fixtures/maroquinerie-esquisses ; décision du chef d'orchestre)",
    verdict: "Décision du chef d'orchestre du 27 novembre 2026, mot pour mot : « une esquisse sans le nom écrit en entier, exactement, n'est jamais gardée ».",
    attendu: "Pour tout client, au premier tour comme à chaque remplacement, le code compare le nom lu par le relecteur au nom exact de la marque (la casse et les espaces ne comptent pas ; chaque lettre et chaque accent comptent) : un nom absent (vide, « aucun » ou un tiret), une initiale ou un monogramme seul, une lettre en moins ou en trop, un mot de plus font écarter l'esquisse, qui n'est jamais montrée et est remplacée comme les autres écartées. La consigne du relecteur dit qu'une initiale ou un monogramme seul n'est pas le nom, sans aucun nom ni exemple d'essai. Rejoués sans appel, les verdicts réels de la maroquinerie gardent les mêmes 12 esquisses : 11 correctes dès les deux planches, « HAANE » remplacée ; les cases 4 et 6 du remplacement, au nom écrit en entier sous le monogramme, restent « correctes, mais pas nécessaires ». Sur la planche-contact complète du script d'essai, le bandeau d'une esquisse écartée ou en plus est posé sous l'esquisse, jamais sur elle : chaque esquisse s'y voit en entier, nom compris.",
    rejeu: "gratuit",
  },
  {
    id: "angles-methode-retenue", date: "2026-11-28",
    source: "docs/studio/METHODE-ANGLES-RETENUE.md (méthode retenue et correction du propriétaire du 28 novembre 2026, relayées mot pour mot par le chef d'orchestre ; preuves : docs/studio/banc-angles-havane et banc-angles-fil-dor, branche du chef d'orchestre)",
    verdict: "Demande du propriétaire du 28 novembre 2026, mot pour mot : « Parfait donc incorpore cette façon de faire dans sina, penses à faire corriger les problème de l'étape d'avant qu'on avais pas fait faire et je veux aussi que le client puisse choisir de ne pas choisir d'angle marketing avant même de les faires et bien-sûr leur expliquer ce que veux dire angle marketing pour faire leur choix » ; puis sa correction du même jour : « La recherche par sol pas par astra ».",
    attendu: "Avec la méthode retenue allumée, avant toute dépense, SINA explique au client ce qu'est un angle marketing, appliqué à son activité (un produit, plusieurs produits ou des prestations), sans exemple d'un autre projet, avec le coût probable seul, et lui laisse le choix : faire ses trois angles ou ne pas en faire. Sans angle, l'étape est passée et SINA continue avec sa marque seule (site et publications sur sa marque et sa fiche), et il peut les demander plus tard. Avec ses angles : la recherche reçoit sa fiche (nom, offre, prix, faits donnés, ses mots sur sa clientèle), jamais ce qu'il ne veut pas montrer ; la création reçoit la demande créative du propriétaire mot pour mot, puis ses faits, puis l'étude et sa vérification, et aucune autre consigne ; la recherche et la création se font par le même modèle, les deux vérifications par d'autres ; la recherche est faite une seule fois par projet, n'est jamais renvoyée (après une coupure, la même réponse est relue) et n'est jamais refaite pour une nouvelle proposition.",
    rejeu: "gratuit",
  },
];

/**
 * LES VERSIONS IDENTIQUES SANS LOGO COMPACT NI LOGO EMPILÉ (27 novembre 2026, condition du chef d'orchestre avant l'accord
 * du propriétaire : aucune autre vérification des six épreuves remplacées ne se perd). Chacune reprend son épreuve
 * d'origine : la même source, le même verdict, mot pour mot ; le même attendu, mot pour mot, sauf la partie qui nomme le
 * logo compact ou le logo empilé (`remplace`), suivi d'une phrase qui dit ce qui change (`change`). Son rejeu est celui de
 * l'épreuve d'origine, la même fonction, appelée sans le compact ni l'empilé.
 */
export const VERSIONS_IDENTIQUES: { id: string; remplace?: [string, string]; change: string }[] = [
  { id: "planche-de-marque-openai", remplace: ["et la phrase des données vérifiées, à la toute fin ;", "et la phrase des données vérifiées, à la toute fin, et sans les deux lignes qui nomment le logo empilé et le logo compact ;"],
    change: "Le texte envoyé est le texte des preuves sans ses deux lignes « - logo empilé » et « - logo compact »." },
  { id: "planche-signe-parasite-petite-finition", change: "Le texte envoyé, rejoué par les épreuves qu'elle reprend, est celui des essais sans ses deux lignes « - logo empilé » et « - logo compact »." },
  { id: "faits-a-montrer-demandes-avant-la-marque", change: "Le texte envoyé, rejoué par les épreuves qu'elle reprend, est celui des essais sans ses deux lignes « - logo empilé » et « - logo compact »." },
  { id: "planche-en-vrai-specimen-mesure-et-ecran-du-reassemblage", remplace: ["les dix versions du logo", "les huit versions du logo"], change: "La planche en vrai fait huit versions du logo, ni compact ni empilé." },
  { id: "cout-probable-seul-et-arret-au-double", change: "Les petites versions du logo refaites en haute définition sont l'icône, le favicon et le badge, sans le logo compact : trois appels, puis la reprise." },
  { id: "planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe", change: "La planche en vrai fait huit versions du logo, ni compact ni empilé : sans symbole séparable, l'icône, le favicon et le badge sont repris de l'aperçu." },
];
/** La phrase ajoutée à l'attendu d'une version identique. */
export const phraseDeLaVersionIdentique = (change: string) => `Version identique du 27 novembre 2026, sans logo compact ni logo empilé (ni-logo-compact-ni-logo-empile) : seule la partie qui les nomme change. ${change}`;
for (const v of VERSIONS_IDENTIQUES) {
  const o = EPREUVES.find((e) => e.id === v.id);
  if (!o) throw new Error(`épreuve d'origine introuvable : ${v.id}`);
  if (v.remplace && o.attendu.split(v.remplace[0]).length !== 2) throw new Error(`partie à remplacer introuvable ou en double : ${v.id}`);
  const attendu = v.remplace ? o.attendu.replace(v.remplace[0], v.remplace[1]) : o.attendu;
  EPREUVES.push({ id: `${v.id}-v2`, date: "2026-11-27", source: o.source, verdict: o.verdict, attendu: `${attendu} ${phraseDeLaVersionIdentique(v.change)}`, rejeu: o.rejeu, ...(o.prix ? { prix: o.prix } : {}) });
}

/**
 * LES POLICES DE LA MARQUE, LUES SUR LES TITRES DE L'APERÇU (29 novembre 2026). Sur les aperçus réels de Havane et de
 * Mouture, le spécimen nomme Montserrat la première, à gauche, mais toutes les grandes phrases de la planche (l'ouverture,
 * les publications, le site) sont écrites en Playfair Display : la règle « la police nommée la première est celle des
 * titres » de planche-en-vrai-pas-identique-a-l-apercu-mouture, reprise par planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe-v2,
 * rangeait la marque à l'envers. planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe-v3 la reprend en entier, sauf cette
 * règle. Son accord écrit, mot pour mot (29 novembre 2026,
 * écrit dans la conversation de construction) : `ACCORD_POLICES`.
 */
export const ACCORD_POLICES = "« Oui, marque planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe-v2 comme remplacée par ma décision du 29 novembre, ajoute et scelle planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe-v3 (la planche en vrai garde le spécimen dans l'ordre de l'aperçu ; la police des titres de ma marque, pour le site, l'onglet Marque et la charte, est celle qui écrit les grandes phrases de la planche, et non la première nommée dans le spécimen), et mets à jour la partie Identité de CLAUDE.md. »";
export const POLICES_DE_LA_MARQUE = {
  remplacee: "planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe-v2",
  par: "planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe-v3",
  /** Le sceau de la version remplacée au jour du remplacement, figé. */
  sceau: "3e8dcec16df9644981d9b3aac6a39ae35e3eb5672ea242a54d0e42a9662da8ab",
  change: "Version du 29 novembre 2026 : seule la règle des rôles des polices change. La planche en vrai redessine toujours le spécimen dans l'ordre de l'aperçu (la police nommée la première à gauche), mais la place dans le spécimen ne donne plus les rôles de la marque : le site, l'onglet Marque et la charte prennent pour leurs titres la police qui écrit les grandes phrases de la planche (l'ouverture, les publications, le site), hors logo. Un mot « titre » sur l'aperçu fait foi ; sinon le genre de ces grandes phrases, relevé par l'inventaire, quand une seule des deux polices est de ce genre ; sinon les rôles que l'inventaire a lus en regardant toute la planche ; à défaut, l'ordre du spécimen. Rejoué sans aucun appel sur les vrais inventaires : pour Havane et pour Mouture, le spécimen garde Montserrat à gauche, et la marque prend Playfair Display pour ses titres (en 700) et Montserrat pour ses textes (en 400), dans l'onglet Marque comme dans la marque du projet.",
} as const;
{
  const o = EPREUVES.find((e) => e.id === POLICES_DE_LA_MARQUE.remplacee);
  if (!o) throw new Error(`épreuve d'origine introuvable : ${POLICES_DE_LA_MARQUE.remplacee}`);
  EPREUVES.push({
    id: POLICES_DE_LA_MARQUE.par, date: "2026-11-29",
    source: "docs/studio/PLANCHE-EN-VRAI.md (partie « Les polices de la marque, lues sur les titres de l'aperçu (29 novembre 2026) » ; aperçus et inventaires réels de Havane et de Mouture : docs/studio/essais-complets/images/maroquinerie/5-planche-en-vrai et tests/fixtures/torrefacteur-planche-en-vrai, copiés tels quels dans tests/fixtures/maroquinerie-planche-en-vrai)",
    verdict: "Demande du chef d'orchestre du 29 novembre 2026, mot pour mot : « Vérifie lesquelles sont vraiment sur sa planche, pour les titres et pour les textes : l'aperçu et le spécimen de images/maroquinerie/4-planches et 5-planche-en-vrai, sur claude/essais-complets, plus la lecture des polices de planche-en-vrai (les rôles se lisent sur leur place dans l'aperçu, la première nommée sert aux titres sauf si l'aperçu dit autrement). Prends celles-là pour la carte. Si le Studio les a mises à l'envers ailleurs (lecture des rôles, onglet Marque, site), corrige-le à la source, avec un test sur les vrais fichiers. »",
    attendu: `${o.attendu} ${POLICES_DE_LA_MARQUE.change}`,
    rejeu: o.rejeu,
  });
  o.remplaceePar = { decision: "29 novembre 2026", mots: ACCORD_POLICES, epreuve: POLICES_DE_LA_MARQUE.par, sceau: POLICES_DE_LA_MARQUE.sceau };
}

/**
 * LES REPRISES DE QUALITÉ AU COMPTE DU CLIENT (30 novembre 2026). La décision du propriétaire, relayée par le chef
 * d'orchestre : à la question « Tu veux que toutes les reprises, partout dans le Studio, soient payées par le client ? »,
 * sa réponse : « Oui » ; il avait écrit avant : « J'ai dit que j'allais le studio prenais en charge les erreurs, c'est
 * sur le compte des clients ». Elle contredit onze épreuves scellées, sur leur seule partie qui met une reprise de qualité
 * (un refus du relecteur, une réécriture demandée par un contrôle gratuit, une esquisse écartée remplacée, une planche à
 * finir) à la charge du Studio. Elles sont marquées remplacées, chacune par sa version du 30 novembre 2026 (son
 * identifiant suivi de « -v2 ») : même source, même verdict, mot pour mot ; même attendu, mot pour mot, sauf la partie qui
 * met la reprise à la charge du Studio (`remplace`), suivi d'une phrase qui le dit (`change`) ; même rejeu (la même
 * fonction, appelée avec `auClient`), dont seules les vérifications de la charge changent (tests/epreuves.test.ts, « les
 * reprises au compte du client »). Une panne technique (une réponse coupée redemandée, un résultat incertain) n'est pas une
 * reprise de qualité : elle reste à la charge du Studio, et ce qui la dit ne change pas.
 *
 * La phrase d'accord écrite du propriétaire, mot pour mot, reçue le 30 novembre 2026, est dans `REPRISES_AU_CLIENT_DECISION`
 * (elle est identique à la phrase prévue,
 * `PHRASE_D_ACCORD_PREVUE_DES_REPRISES`).
 */
export const ACCORD_A_COMPLETER = "[À compléter : phrase d'accord écrite du propriétaire]";
/** Ses mots, relayés : la question posée et sa réponse, puis ce qu'il avait écrit avant. */
export const MOTS_DES_REPRISES_AU_CLIENT = "à la question « Tu veux que toutes les reprises, partout dans le Studio, soient payées par le client ? », sa réponse : « Oui » ; avant : « J'ai dit que j'allais le studio prenais en charge les erreurs, c'est sur le compte des clients »";
const REPRISES_AU_CLIENT_DECISION = {
  decision: "30 novembre 2026",
  mots: "« Oui, marque erreur-de-sina-jamais-comptee, reprise-du-studio-jamais-bloquee-par-la-carte, charge-du-studio-jamais-au-budget-du-client, planche-a-trou-jamais-montree, marque-finie-jamais-sans-logo, sina-propose-de-finir-les-planches, jamais-de-question-sur-le-logo, phrase-de-l-esquisse-au-choix-du-client, reprise-du-logo-a-partir-du-refuse, relecteur-du-logo-sans-arche, douze-esquisses-toujours-correctes, planche-signe-parasite-petite-finition-v2, planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe-v3 et ni-logo-compact-ni-logo-empile comme remplacées par ma décision du 30 novembre 2026, ajoute et scelle erreur-de-sina-jamais-comptee-v2, reprise-du-studio-jamais-bloquee-par-la-carte-v2, charge-du-studio-jamais-au-budget-du-client-v2, planche-a-trou-jamais-montree-v2, marque-finie-jamais-sans-logo-v2, sina-propose-de-finir-les-planches-v2, jamais-de-question-sur-le-logo-v2, phrase-de-l-esquisse-au-choix-du-client-v2, reprise-du-logo-a-partir-du-refuse-v2, relecteur-du-logo-sans-arche-v2, douze-esquisses-toujours-correctes-v2, planche-signe-parasite-petite-finition-v3, planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe-v4 et ni-logo-compact-ni-logo-empile-v2 (une reprise refaite parce qu'un relecteur ou un contrôle l'a refusée est comptée sur le budget d'IA du client comme le premier essai, toujours en pourcentage, jamais en euros ; le prix annoncé compte la part probable des reprises, au taux mesuré dans les essais, et le plafond les compte toutes ; si son budget ne suffit plus en route, la tâche s'arrête avant l'appel, garde ce qui est fait, et SINA lui demande s'il veut continuer ; une panne technique reste à la charge du Studio et n'est jamais relancée toute seule ; tout le reste de ces épreuves reste vrai), et mets à jour les parties Logo et Identité de CLAUDE.md. »",
};
/**
 * `par` : l'identifiant de la version qui la remplace, quand il n'est pas « <id>-v2 » (une épreuve déjà en version, qui ne
 * dit pas elle-même « à la charge du Studio » mais reprend en entier des épreuves qui le disaient : sa version suivante).
 */
export const REPRISES_AU_CLIENT: { id: string; par?: string; sceau: string; remplace: [string, string][]; change: string }[] = [
  { id: "erreur-de-sina-jamais-comptee", sceau: "a8ef07d74f0ea3dc030c4164930d5a8503767a9519a1df57586a3c1425ccf0ba",
    remplace: [["Une image ratée refaite, une réponse réécrite après le contrôle ou la relectrice, une réponse coupée redemandée ne prennent rien sur le budget du client, même épuisé ; le coût reste inscrit à la charge du Studio.", "Une réponse coupée redemandée (une panne technique, jamais un refus) ne prend rien sur le budget du client, même épuisé ; le coût reste inscrit à la charge du Studio. Une image ratée refaite et une réponse réécrite après le contrôle ou la relectrice sont des reprises de qualité, comptées au client comme le premier essai, dans le prix annoncé."]],
    change: "L'image ratée refaite et la réponse réécrite sont comptées au client ; la réponse coupée redemandée reste à la charge du Studio." },
  { id: "reprise-du-studio-jamais-bloquee-par-la-carte", sceau: "029055f6b1cd9276bfc2b9b4237f721c5845959b7dcfac943da15006a3066336",
    remplace: [["Une reprise à la charge du Studio ne regarde", "Une reprise à la charge du Studio (depuis le 30 novembre 2026, une panne technique seulement : une réponse coupée ou mal formée redemandée) ne regarde"],
      ["avec une carte de 1,38 €, les trois logos ont chacun leurs trois essais ;", "une reprise de qualité est comptée au client et le plafond de sa carte les couvre toutes : avec une carte qui compte trois essais par logo, les trois logos ont chacun leurs trois essais, sur sa carte ;"]],
    change: "Les reprises de qualité des logos sont comptées sur la carte du client, qui les couvre toutes ; la borne du Studio ne sert plus qu'aux pannes techniques." },
  { id: "charge-du-studio-jamais-au-budget-du-client", sceau: "c07257a7f2d423f1705054d117b3d214af47c256c310f47ef49e840d77274986",
    remplace: [["Une tâche dont la carte dit « À ma charge : 0 % de ton budget » ne touche", "Depuis le 30 novembre 2026, aucune carte ne dit plus « À ma charge : 0 % de ton budget » : une reprise de qualité est comptée au client, la carte dit son coût probable. Une ancienne tâche lancée avec cette carte ne touche"]],
    change: "Aucune nouvelle carte ne dit « À ma charge : 0 % » ; une ancienne tâche lancée avec elle reste à la charge du Studio, comme promis." },
  { id: "planche-a-trou-jamais-montree", sceau: "30e3bf64e7e7708b3f78fbd7245b460c45fe35bfa5a0449f9909be9c55806f9f",
    remplace: [["propose de refaire ce qui manque, à la charge du Studio (0 % du budget du client, sur la carte d'accord).", "propose de refaire ce qui manque, sur son budget, la carte d'accord disant son coût probable."]],
    change: "Refaire ce qui manque est compté au client, avec sa carte." },
  { id: "marque-finie-jamais-sans-logo", sceau: "83b41a94729558f9ac1519735f25e10f84f1f9e2a8214cb339388a95f7f4826e",
    remplace: [["SINA dit ce qui bloque et refait le logo (et ce qui le porte) à sa charge, la carte d'accord disant « À ma charge : 0 % de ton budget ».", "SINA dit ce qui bloque et propose de refaire le logo (et ce qui le porte), sur son budget, la carte d'accord disant son coût probable."]],
    change: "Refaire le logo qui manque, et ce qui le porte, est compté au client, avec sa carte." },
  { id: "sina-propose-de-finir-les-planches", sceau: "f3da81627fd08612a65758ec9fb7fbd8f6e7d27243d8b224afb6d9dd8a95fd75",
    remplace: [["« Cette planche n'est pas encore complète : je la finis à ma charge, puis tu pourras la choisir. »", "« Cette planche n'est pas encore complète : je la finis d'abord, puis tu pourras la choisir. »"],
      ["(« Il manque le logo de Sillage, de Halo et de Pénombre. Je les finis à ma charge, ça ne te coûte rien. On y va ? »)", "(« Il manque le logo de Sillage, de Halo et de Pénombre. Je peux les finir : je te dis d'abord ce que ça prend sur ton budget IA du mois. On y va ? »)"],
      ["« Oui, finis-les » ouvre la carte « À ma charge : 0 % de ton budget » et lance la reprise à la charge du Studio ;", "« Oui, finis-les » ouvre la carte d'accord, qui dit son coût probable, et lance la reprise, comptée au client ;"]],
    change: "Finir les planches est compté au client : les phrases de SINA ne disent plus « à ma charge », la carte dit le coût probable." },
  { id: "jamais-de-question-sur-le-logo", sceau: "2359e12644e611be4ae8161c6373f5cb09cb45d6c66ac921f23fb22397d1a355",
    remplace: [["fait réécrire à la charge du Studio toute réponse", "fait réécrire, en le comptant au client comme la première réponse, toute réponse"]],
    change: "La réponse réécrite après le contrôle gratuit est comptée au client." },
  { id: "phrase-de-l-esquisse-au-choix-du-client", sceau: "baaf1f7e37f9bc6549e7a49d6140c1ad374b6a8c8b18a7cf3e988dcecd750cae",
    remplace: [["sinon une réécriture à la charge du Studio ;", "sinon une réécriture, comptée au client dans le prix annoncé ;"]],
    change: "La réécriture du texte de finalisation est comptée au client." },
  { id: "reprise-du-logo-a-partir-du-refuse", sceau: "49834239d822e0477530555cda989e0551704612e8f52047e776d939175f5820",
    remplace: [["est refait UNE fois, à la charge du Studio.", "est refait UNE fois, compté au client dans le prix annoncé."]],
    change: "Le logo refait est compté au client." },
  { id: "relecteur-du-logo-sans-arche", sceau: "656f4b0bbde420e4e4bb79af82a72c31e70ed280c7b53fdd43626e85b8b17819",
    remplace: [["et le logo refusé est refait une fois, à la charge du Studio, avec ce défaut dans ses corrections.", "et le logo refusé est refait une fois, compté au client dans le prix annoncé, avec ce défaut dans ses corrections."]],
    change: "Le logo refait est compté au client." },
  { id: "douze-esquisses-toujours-correctes", sceau: "083cc6c06db168dd378d0dfa52c03310fd96de33569b23840b15692286cdfccb",
    remplace: [["Les remplacements sont à la charge du Studio, dans la borne du Studio de la tâche, qui les couvre ;", "Les remplacements sont comptés au client, dans le prix annoncé (un tour à sa part mesurée), et le plafond de la tâche les couvre tous ;"]],
    change: "Les remplacements des esquisses écartées sont comptés au client, et le plafond de la tâche les couvre." },
  // Trois épreuves en version qui reprennent en entier des épreuves qui disaient « à la charge du Studio » (leurs rejeux le
  // vérifient) : leur attendu ne change pas, seule la phrase s'ajoute.
  { id: "planche-signe-parasite-petite-finition-v2", par: "planche-signe-parasite-petite-finition-v3", sceau: "b1596bd0e96afa1bbd4eb6e1c9df4ad0f552ed8a9b56a08563378b7fc460489b", remplace: [],
    change: "Les reprises que demandent les épreuves qu'elle reprend (une planche refusée, refaite une fois avec ses raisons ; les valeurs du métier réécrites) sont comptées au client, dans le prix annoncé ; une planche refusée deux fois n'est pas montrée, et SINA propose de la refaire, sur son budget, avec une carte." },
  { id: "planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe-v3", par: "planche-en-vrai-reprise-hd-petits-textes-logo-et-coupe-v4", sceau: "dc738a7beb18e55e4cad27253c6d85ebcce92be939124dceb8758f66aea3cda1", remplace: [],
    change: "Les reprises que demandent les épreuves qu'elle reprend (une image de la planche en vrai refusée, refaite une fois avec ses raisons) sont comptées au client, dans le prix annoncé ; refusée deux fois, l'aperçu agrandi garde sa case et SINA propose de la refaire, sur son budget, avec une carte. Les reprises d'un essai du propriétaire (REPRENDRE, LOGO_HD des scripts d'essai) restent à la charge du Studio, sous le plafond de l'essai." },
  { id: "ni-logo-compact-ni-logo-empile", par: "ni-logo-compact-ni-logo-empile-v2", sceau: "206f3aae03f32cc4f639876575048230dee51aab2352bcd13deea0ddcdb86211", remplace: [],
    change: "Les reprises que demandent les épreuves qu'elle reprend (une planche, une image de la planche en vrai, une petite version du logo en haute définition, chacune refaite une fois) sont comptées au client, dans le prix annoncé." },
];
/** L'identifiant de la version du 30 novembre 2026 qui remplace une épreuve. */
export const versionDesReprises = (v: { id: string; par?: string }) => v.par ?? `${v.id}-v2`;
/** La phrase ajoutée à l'attendu d'une version du 30 novembre 2026. */
export const phraseDesReprisesAuClient = (change: string) => `Version du 30 novembre 2026, reprises de qualité comptées au client (décision du propriétaire, ${MOTS_DES_REPRISES_AU_CLIENT}) : seule la partie qui mettait une reprise de qualité à la charge du Studio change ; une panne technique reste à la charge du Studio. ${change}`;
/**
 * La phrase d'accord à faire écrire au propriétaire, mot pour mot (au format que le banc reconnaît) ; une fois écrite par lui,
 * elle remplace `ACCORD_A_COMPLETER` dans `REPRISES_AU_CLIENT_DECISION`, et rien d'autre ne change.
 */
export const PHRASE_D_ACCORD_PREVUE_DES_REPRISES = `« Oui, marque ${REPRISES_AU_CLIENT.slice(0, -1).map((v) => v.id).join(", ")} et ${REPRISES_AU_CLIENT.at(-1)!.id} comme remplacées par ma décision du 30 novembre 2026, ajoute et scelle ${REPRISES_AU_CLIENT.slice(0, -1).map(versionDesReprises).join(", ")} et ${versionDesReprises(REPRISES_AU_CLIENT.at(-1)!)} (une reprise refaite parce qu'un relecteur ou un contrôle l'a refusée est comptée sur le budget d'IA du client comme le premier essai, toujours en pourcentage, jamais en euros ; le prix annoncé compte la part probable des reprises, au taux mesuré dans les essais, et le plafond les compte toutes ; si son budget ne suffit plus en route, la tâche s'arrête avant l'appel, garde ce qui est fait, et SINA lui demande s'il veut continuer ; une panne technique reste à la charge du Studio et n'est jamais relancée toute seule ; tout le reste de ces épreuves reste vrai), et mets à jour les parties Logo et Identité de CLAUDE.md. »`;
for (const v of REPRISES_AU_CLIENT) {
  const o = EPREUVES.find((e) => e.id === v.id);
  if (!o) throw new Error(`épreuve d'origine introuvable : ${v.id}`);
  let attendu = o.attendu;
  for (const [a, b] of v.remplace) {
    if (attendu.split(a).length !== 2) throw new Error(`partie à remplacer introuvable ou en double : ${v.id} : ${a.slice(0, 60)}`);
    attendu = attendu.replace(a, b);
  }
  EPREUVES.push({ id: versionDesReprises(v), date: "2026-11-30", source: o.source, verdict: o.verdict, attendu: `${attendu} ${phraseDesReprisesAuClient(v.change)}`, rejeu: o.rejeu, ...(o.prix ? { prix: o.prix } : {}) });
  o.remplaceePar = { ...REPRISES_AU_CLIENT_DECISION, epreuve: versionDesReprises(v), sceau: v.sceau };
}
