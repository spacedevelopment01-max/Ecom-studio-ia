# Les règles en vigueur, et ce que le code fait vraiment

État au 22 décembre 2026. Dépôt lu sans rien y modifier (`wt/reunion`, état `0ee24fe3d`, 22 décembre 2026, 12 h 02).

**Comment lire ce rapport**

- **Lu** : la page officielle a été ouverte et lue. **Extrait** : la page refuse la lecture automatique (economie.gouv.fr, legifrance.gouv.fr, eur-lex.europa.eu) ; j'ai seulement lu ce que la recherche en cite.
- **Prouvé** : j'ai fait tourner le code du dépôt sur des données inventées, dans mon dossier de travail. Les autres écarts viennent de la lecture du code.
- Je ne suis pas juriste. Les textes de mention définitifs sont à faire relire avant d'être mis en ligne.

**L'essentiel**

1. **La facture électronique au sens de la loi n'existe pas dans le code.** Ce qui est construit, ce sont des devis, des factures et des avoirs à imprimer en PDF, avec un journal. C'est bon à garder, rien n'est à retirer. Mais ce n'est pas une facture électronique, et chaque client doit déjà avoir choisi une plateforme agréée depuis le 1er septembre 2026.
2. **Une date tombe dans dix jours** : au 1er janvier 2027, la mention des micro-entreprises sans TVA change de référence, et le taux des pénalités de retard aussi.
3. **Un travail passe avant tous les autres** : figer les mentions d'une facture au moment où elle est émise (écart 1). Sans cela, corriger un texte dans le code changerait aussi les factures déjà envoyées.
4. **Quatre décisions reviennent au propriétaire** (partie F).

---

## A. Les règles

### A1. Factures, TVA et facture électronique

| Ce que dit la règle | Depuis quand | Pour qui | Page officielle et sa date |
|---|---|---|---|
| Pouvoir **recevoir** des factures électroniques par une plateforme agréée. | 1er septembre 2026 | Toutes les entreprises, micro-entreprises et entreprises sans TVA comprises | [Guide pratique, impots.gouv.fr](https://www.impots.gouv.fr/sites/default/files/media/1_metier/2_professionnel/EV/2_gestion/290_facturation_electronique/guide_pratique_facturation_electronique.pdf), décembre 2026 (lu) |
| **Émettre** ses factures à des entreprises par une plateforme agréée. Un PDF envoyé par courriel ne sera plus conforme. | 1er septembre 2027 | Petites et moyennes entreprises, micro-entreprises | [Je découvre la facturation électronique](https://www.impots.gouv.fr/professionnel/je-decouvre-la-facturation-electronique), modifiée le 26 mai 2026 (lu) |
| Formats admis : UBL, CII, ou mixte (une image lisible et des données). Un logiciel non agréé doit passer par une plateforme agréée : il est alors « solution compatible ». | En vigueur | Éditeurs de logiciels | [Plateformes agréées](https://www.impots.gouv.fr/facturation-electronique-et-plateformes-agreees) (lu, sans date) |
| Transmettre le **total des ventes aux particuliers, jour par jour** : tous les deux mois pour une entreprise sans TVA, plus souvent sinon. Les encaissements des prestations de services sont transmis aussi. | 1er septembre 2027 | Petites entreprises et micro-entreprises | [Questions et réponses](https://www.impots.gouv.fr/sites/default/files/media/1_metier/2_professionnel/EV/2_gestion/290_facturation_electronique/faq---fe_je-decouvre-la-facturation-electronique.pdf), version du 1er septembre 2026 (lu) |
| Sanctions : 50 € par facture non électronique (15 000 € par an au plus) ; sans plateforme de réception, mise en demeure de 3 mois, puis 500 €, puis 1 000 € tous les 3 mois ; 500 € par transmission manquante. Aucune sanction pour les manquements de 2026. Pas d'amende pour une première faute réparée en 30 jours. | Loi du 19 février 2026 | Toutes | [Les sanctions évoluent](https://entreprendre.service-public.gouv.fr/actualites/A18802), 20 février 2026 (lu) ; guide de décembre 2026 (lu) |
| Mentions d'une facture : date, numéro unique et continu, « EI » ou forme et capital, SIREN, adresses, date de la vente, détail, taux et montants de TVA, échéance, escompte, pénalités. Client professionnel : indemnité de 40 €. | En vigueur | Toutes | [Mentions d'une facture](https://entreprendre.service-public.gouv.fr/vosdroits/F31808), 11 août 2026 (lu) |
| Quatre mentions de plus : SIREN du client, adresse de livraison si différente, nature de l'opération, option pour les débits. | 1er septembre 2027 pour les petites entreprises | Factures entre entreprises | Même page (lu) |
| Entreprise sans TVA (franchise) : la mention « TVA non applicable, article 293 B du CGI » est obligatoire, et **aucune TVA ne doit apparaître**. Une TVA écrite par erreur est due à l'État. | En vigueur | Micro-entreprises et petites entreprises en franchise | [Doctrine fiscale](https://bofip.impots.gouv.fr/bofip/1079-PGP.html/identifiant=BOI-TVA-DECLA-40-10-20-20260701), 1er juillet 2026 (lu) |
| La règle passe dans un autre code : nouvel article **L. 233-3 du CIBS**. L'ancienne mention reste admise **jusqu'au 30 juin 2028**. | 1er janvier 2027 | Mêmes entreprises | [Doctrine fiscale](https://bofip.impots.gouv.fr/bofip/14901-PGP.html/identifiant=BOI-RES-TVA-000253-20261007), 7 octobre 2026 (lu) ; [ordonnance du 27 juillet 2026](https://aida.ineris.fr/sites/default/files/2026-08/Ordonnance%20n%C2%B0%202026-671%20du%2027%20juillet%202026%20portant%20divers%20ajustements%20du%20code%20des%20impositions%20sur%20les%20biens%20et%20services.pdf) (lu) |
| Seuils de la franchise : 85 000 € (93 500 € en cours d'année) pour les ventes, 37 500 € (41 250 €) pour les services. | En vigueur | Mêmes entreprises | [Franchise de TVA](https://entreprendre.service-public.gouv.fr/vosdroits/F21746), 1er janvier 2026 (lu) |
| TVA à 10 % ou 5,5 % sur des travaux : **le client certifie sur le devis ou la facture** que les conditions sont remplies. Sans cela, la TVA est de 20 %, et l'artisan doit la différence. Exception : réparation et entretien de moins de 1 000 € TTC. | Début 2025 | Artisans du bâtiment soumis à la TVA | [Doctrine fiscale](https://bofip.impots.gouv.fr/bofip/1742-PGP.html), 9 septembre 2026 (lu) ; [modèles de mention](https://bofip.impots.gouv.fr/bofip/14834-PGP.html/identifiant=BOI-LETTRE-000280-20260909), 9 septembre 2026 (lu) |
| Un logiciel de gestion **qui suit les encaissements de clients particuliers doit être sécurisé**, et son éditeur remet à chaque client une attestation à son nom. Amende pour l'utilisateur : 7 500 €. Exceptions : entreprises en franchise, ou uniquement payées par carte ou virement bancaire. | En vigueur ; attestation de l'éditeur de nouveau admise depuis le 21 février 2026 | Entreprises soumises à la TVA qui vendent à des particuliers | [Doctrine fiscale](https://bofip.impots.gouv.fr/bofip/10691-PGP.html/identifiant=BOI-TVA-DECLA-30-10-30-20260325), 25 mars 2026 (lu) ; [amende](https://bofip.impots.gouv.fr/bofip/7234-PGP.html/identifiant=BOI-CF-INF-20-10-20-20260325), mars 2026 (extrait) |
| Retard de paiement entre entreprises : au moins 3 fois le taux légal ; à défaut, taux de la Banque centrale européenne plus 10 points. Soit 12,40 % au second semestre 2026 et **12,90 % au premier semestre 2027** (calcul : 2,90 + 10). Paiement à 60 jours au plus. | En vigueur | Factures entre entreprises | [Délais et pénalités](https://entreprendre.service-public.gouv.fr/vosdroits/F23211), 7 août 2026 (lu) ; [décision de la Banque centrale](https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.mp261217~97b834c192.fr.html), 17 décembre 2026 (lu) |
| Une facture est obligatoire pour chaque acompte reçu d'une entreprise. | En vigueur | Ventes entre entreprises | [Doctrine fiscale](https://bofip.impots.gouv.fr/bofip/13242-PGP.html), 22 décembre 2021 (lu) |
| Une somme versée d'avance sans précision vaut **arrhes** : le client peut renoncer en la perdant, le professionnel doit en rendre le double. Un acompte engage les deux. | En vigueur | Toutes | [Acompte et arrhes](https://www.service-public.gouv.fr/particuliers/vosdroits/F31187), 5 août 2025 (lu) |
| Garder les factures 10 ans ; un contrat conclu en ligne de 120 € ou plus avec un particulier, 10 ans. | En vigueur | Toutes | [Durées de conservation](https://entreprendre.service-public.gouv.fr/vosdroits/F10029), 1er juillet 2024 (lu) |

### A2. Vendre à des particuliers

| Ce que dit la règle | Depuis quand | Pour qui | Page officielle et sa date |
|---|---|---|---|
| **14 jours pour se rétracter** d'un achat à distance. Une clause qui supprime ce droit est nulle. Sans information, le délai s'allonge de 12 mois. Exceptions : sur mesure, périssable, descellé pour l'hygiène, service entièrement exécuté avec accord exprès, réparation urgente. | En vigueur | Ventes et services à distance | [Droit de rétractation](https://www.service-public.gouv.fr/particuliers/vosdroits/F10485), 1er janvier 2026 (lu) |
| **Fonction de rétractation en ligne** : « renoncer au contrat ici », puis « confirmer la rétractation », gratuite, visible pendant tout le délai, avec un accusé daté (jour et heure). Son emplacement est dit dans les conditions de vente. Amende : 15 000 € (75 000 € pour une société). | 19 juin 2026 | Tout contrat conclu en ligne, biens **et services** | [Commerce en ligne](https://entreprendre.service-public.gouv.fr/vosdroits/F23455), 19 juin 2026 (lu) ; [conditions de vente](https://entreprendre.service-public.gouv.fr/vosdroits/F33527), 1er juillet 2026 (lu) |
| Contrat signé chez le client : formulaire de rétractation remis avec le contrat, aucun paiement avant 7 jours (sauf réparation urgente). | En vigueur | Artisans et services à domicile | [Vente hors établissement](https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/vente-hors-etablissement-soyez-vigilant) (extrait) |
| Abonnement vendu à un particulier : fonction « résilier votre contrat », page de vérification, puis « notification de la résiliation ». Amende : 15 000 € (75 000 €). | 1er juin 2023 | Tout abonnement | [Commerce en ligne](https://entreprendre.service-public.gouv.fr/vosdroits/F23455) (lu) |
| Conditions de vente : garanties légales, médiateur, SIREN, forme juridique, rétractation et formulaire type, qui paie le renvoi. | En vigueur | Vente à distance | [Conditions de vente](https://entreprendre.service-public.gouv.fr/vosdroits/F33527) (lu) |
| **Garantie légale de conformité : 2 ans.** Dite dans les conditions de vente. Sur la facture d'un achat en magasin pour douze familles (électroménager, informatique, téléphones, jouets, sport, montres, luminaires, meubles…), mais pas pour une vente à distance. | En vigueur | Vendeurs de biens | [Garantie légale](https://www.service-public.gouv.fr/particuliers/vosdroits/F11094), 17 août 2026 (lu) |
| **Avis européen de garantie** : l'affiche officielle, entière et en couleurs, sur le site du vendeur, avec un lien. La loi française qui l'organise n'est pas encore votée. | 27 septembre 2026 (texte européen) | Vendeurs de biens | [Questions de la Commission](https://commission.europa.eu/document/download/3c257883-bb2a-4dd9-a6dc-501d587bb34f_fr?filename=ECGT+Directive+FAQ_20260710_FR.pdf), 10 juillet 2026 (lu) ; [guide et fichiers](https://commission.europa.eu/publications/practical-guidelines-and-high-resolution-vector-files-eu-notice-and-label-product-guarantees_fr), avril 2026 (lu) |
| **Prix barré** : le prix le plus bas des 30 jours avant la réduction ; le pourcentage se calcule dessus. En cas de baisses successives, le prix d'avant la première. Garder une preuve. | 28 mai 2022 | Tout commerçant | [Affichage des prix](https://entreprendre.service-public.gouv.fr/vosdroits/F34344), 2 juillet 2024 (lu) ; [réductions](https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/annonces-de-reduction-de-prix-ce-que-vous-devez-savoir) (extrait) |
| **Soldes d'hiver 2027 : du 6 janvier, 8 h, au 2 février.** Mêmes dates pour la vente en ligne. Le mot « soldes » est interdit hors période. Produits en vente depuis un mois au moins, sans réapprovisionnement. | Arrêté de 2019 | Tout commerçant | [Dates 2027](https://www.service-public.gouv.fr/particuliers/actualites/A17952), 9 décembre 2026 (lu) ; [règles](https://entreprendre.service-public.gouv.fr/vosdroits/F24037), 21 janvier 2026 (lu) |
| Une semaine de plus, jusqu'au 9 février 2027, **annoncée** le 21 décembre par le Premier ministre. Arrêté pas encore publié. | À confirmer | Tout commerçant | Presse du 22 décembre ([Ouest-France](https://www.ouest-france.fr/economie/commerce/soldes/les-soldes-dhiver-prolongees-dune-semaine-afin-de-soutenir-les-commercants-apres-un-automne-difficile-annonce-le-premier-ministre-826cd008-fd6a-11f1-a606-fb5dc38b9a4b)) |
| Aliments : pas plus de 34 % de réduction, « deux achetés, un offert » au mieux. | Jusqu'au 15 avril 2028 | Vente d'aliments | [Encadrement des promotions](https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/lignes-directrices-relatives-lencadrement-des-promotions) (extrait) |
| Prix au kilo ou au litre, en plus du prix, pour la plupart des aliments et des produits d'hygiène emballés. | En vigueur | Vente de ces produits | [Affichage des prix](https://entreprendre.service-public.gouv.fr/vosdroits/F34344) (lu) |
| Avis clients : dire s'ils sont contrôlés, la date de l'avis, celle de l'expérience vécue, l'ordre d'affichage, une éventuelle contrepartie. Faux avis interdits. | Décret du 29 septembre 2017 | Qui affiche des avis | [Avis en ligne](https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/avis-en-ligne-attention-aux-faux-commentaires) (extrait) |
| **Médiateur de la consommation** : nom, adresse et site, sur le site, les conditions de vente et les bons de commande. Amende : 3 000 € (15 000 €). | En vigueur | Tout professionnel qui vend à des particuliers | [Médiation](https://entreprendre.service-public.gouv.fr/vosdroits/F33338), 16 octobre 2026 (lu) |
| La plateforme européenne de règlement des litiges **est fermée**. | 20 juillet 2025 | Tous | [Commission européenne](https://consumer-redress.ec.europa.eu/site-relocation_en) (lu) |
| **Sécurité des produits** : sur l'offre en ligne, nom, adresse postale et adresse électronique du fabricant (et du responsable dans l'Union s'il est hors d'Europe), photo, type, avertissements. | 13 décembre 2024 | Produits non alimentaires, neufs ou d'occasion | Règlement (UE) 2023/988, article 19, [EUR-Lex](https://eur-lex.europa.eu/legal-content/FR/TXT/?uri=CELEX:32023R0988) (extrait) |
| Mots « écologique », « respectueux de l'environnement », « vert » interdits sans performance reconnue et prouvée ; « neutre en carbone » interdit s'il repose sur une compensation. | 27 septembre 2026 (texte européen) | Tous | [Ministère de l'écologie](https://www.ecologie.gouv.fr/politiques-publiques/renforcement-lencadrement-allegations-environnementales-effets-directive), 27 octobre 2026 (lu) |
| Identifiant unique d'éco-organisme sur le site et dans les conditions de vente. | En vigueur | Qui fabrique, importe ou vend des produits concernés, emballages compris | [Filières de déchets](https://entreprendre.service-public.gouv.fr/vosdroits/F37937), 4 août 2025 (lu) |

### A3. Le site, les données, l'IA

| Ce que dit la règle | Depuis quand | Pour qui | Page officielle et sa date |
|---|---|---|---|
| **Mentions légales** : nom suivi de « EI », ou dénomination, forme et capital ; adresse, courriel **et téléphone** ; **immatriculation** ; numéro de TVA s'il existe ; hébergeur (nom, adresse, téléphone) ; directeur de la publication. Amende : 75 000 € (375 000 € pour une société). | En vigueur | Tout site professionnel | [Site d'une entreprise](https://entreprendre.service-public.gouv.fr/vosdroits/F37351), 13 octobre 2026 (lu) |
| Accessibilité des sites marchands. **Exemptées : les entreprises de moins de 10 salariés** dont le chiffre d'affaires ou le bilan ne dépasse pas 2 millions d'euros. | 28 juin 2025 | Sites marchands plus grands | [Directive accessibilité](https://entreprendre.service-public.gouv.fr/actualites/A18669), 27 novembre 2025 (lu) |
| Traceurs : refuser doit être aussi simple qu'accepter. Mesure d'audience exemptée si elle est anonyme et réservée au site (13 mois, données gardées 25 mois au plus). | En vigueur | Tout site | [Traceurs](https://entreprendre.service-public.gouv.fr/vosdroits/F31228), 13 octobre 2026 (lu) ; [CNIL](https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies-solutions-pour-les-outils-de-mesure-daudience), 4 juillet 2025 (lu) |
| Un formulaire dit qui collecte, pourquoi, combien de temps, et comment faire effacer. | En vigueur | Tout formulaire | [Modèle de la CNIL](https://www.cnil.fr/fr/exemples-de-formulaire-de-collecte-de-donnees-caractere-personnel) (lu) |
| Offre par courriel ou SMS : accord écrit d'abord, sauf à son propre client pour un produit semblable. Refus possible à chaque envoi. | En vigueur | Tous | [CNIL](https://www.cnil.fr/fr/la-prospection-commerciale-par-courrier-electronique), 10 juin 2026 (lu) |
| **Appel commercial interdit sans accord préalable**, sauf contrat en cours. Accord **d'un an au plus**, jamais renouvelé tout seul. Du lundi au vendredi, 10 h-13 h et 14 h-20 h. Le contrat obtenu autrement n'est pas valable. | 11 août 2026 | Tous les métiers | [Démarchage téléphonique](https://www.service-public.gouv.fr/particuliers/actualites/A19003), 11 août 2026 (lu) |
| Contenus créés par IA (article 50 du règlement européen) : **signaler** une image ou une vidéo réaliste qu'on peut prendre à tort pour vraie. Cité par l'Europe : l'image qui rend un produit plus beau qu'il n'est, la scène qui représente un service professionnel, le faux influenceur qui teste un produit. Pas concernés : le vrai produit, fidèle, dans un décor créé ; les images d'avant le 2 août 2026. | **2 août 2026** | Qui publie l'image | [Questions de la Commission](https://digital-strategy.ec.europa.eu/en/faqs/transparency-obligations-under-article-50-ai-act), 24 juillet 2026 (lu) ; [lignes directrices](https://ec.europa.eu/newsroom/dae/redirection/document/134801), points 113 à 118, 5 novembre 2026 (lu) |
| Marquage invisible, lisible par une machine, dans chaque image créée. | 2 août 2026 ; **2 décembre 2026** pour les outils déjà en service (passé) | Qui fournit l'outil, donc sans doute le Studio | Mêmes pages (lu) |

### A4. Par métier

| Métier | Ce que dit la règle | Page officielle et sa date |
|---|---|---|
| Bâtiment | Devis obligatoire : taux horaire, déplacement, gratuit ou payant, durée de validité, déchets, pièces remplacées. Assureur et zone couverte sur devis et factures ; **attestation décennale jointe**. Sans assurance : 75 000 € et 6 mois de prison. | [Devis](https://entreprendre.service-public.gouv.fr/vosdroits/F31144), 9 septembre 2022 (lu) ; [entrepreneur du bâtiment](https://entreprendre.service-public.gouv.fr/vosdroits/F39041), 21 février 2026 (lu) |
| Services à la personne | Devis dès 100 € TTC par mois, avec le numéro de déclaration ou d'agrément et le mode d'intervention (prestataire, mandataire, mise à disposition). Gardé un an. | [Devis](https://entreprendre.service-public.gouv.fr/vosdroits/F31144) (lu) |
| Coiffure, services | Prix affichés dehors et dedans. Note remise dès 25 € ou sur demande, gardée 2 ans. | [Salon de coiffure](https://entreprendre.service-public.gouv.fr/vosdroits/F39127), 21 février 2026 (lu) |
| Restaurant | **Allergènes par écrit**, plat par plat, sur la carte ou dans un cahier. Origine de toutes les viandes, aussi à distance : 1 500 € (7 500 €). | [Allergènes](https://entreprendre.service-public.gouv.fr/vosdroits/F32192), 23 octobre 2025 (lu) ; [restaurant](https://entreprendre.service-public.gouv.fr/vosdroits/F22387), 18 février 2025 (lu) |
| Agence immobilière | Honoraires : qui les paie, prix avec et sans, pourcentage. Copropriété : nombre de lots, charges moyennes, procédures. Phrase Géorisques. Étiquettes énergie et climat, **montant estimé des dépenses d'énergie et année des prix**. SIREN de l'agence. | [Annonce de vente](https://www.service-public.gouv.fr/particuliers/vosdroits/F32061), 12 septembre 2025 (lu) ; [diagnostic](https://www.service-public.gouv.fr/particuliers/vosdroits/F16096), 1er janvier 2026 (lu) |
| Agence immobilière | Au **1er janvier 2027**, le calcul du diagnostic change : des logements électriques gagnent une classe, aucun n'en perd. Mise à jour gratuite sur le site de l'Ademe. | [Nouveau calcul](https://www.service-public.gouv.fr/particuliers/actualites/A18446), 1er septembre 2026 (lu) |
| Alcool | Message sanitaire. Interdiction de vente aux mineurs sur la page d'accueil et la page de paiement. | Arrêté du 17 octobre 2016 (extrait) |

---

## B. Les écarts avec le code, du plus grave au plus petit

### À faire avant tout le reste

**1. Les mentions d'une facture sont réécrites à chaque affichage.**
- Où : `src/lib/gestion/export.ts:16` appelle `mentions(d)` à chaque impression.
- Ce qui est faux : une facture émise ne doit plus changer. Si on corrige un texte dans `mentions.ts`, toutes les anciennes factures changent aussi.
- Correction : à l'émission (`store.ts:270`), enregistrer le texte complet des mentions dans le document, et l'imprimer tel quel. Recalculer seulement pour un brouillon. Pour les factures déjà émises, figer d'abord le texte d'aujourd'hui.

### Graves

**2. Des chantiers inventés sont présentés comme le travail du client.**
- Où : `src/lib/syna-agent/custom-theme/tenue-services.ts:149-158` (« Nos derniers chantiers. ») et `:161-168` (« Avant, après. Même pièce, même angle. », avec « à défaut, SINA les crée ») ; `tenue-partitions.ts:86-96` ; règle écrite dans `src/lib/theme/service-media-plan.ts:15-20`.
- Ce qui est faux : aucune mention ne dit que l'image est créée. C'est une pratique trompeuse (jusqu'à 2 ans de prison et 300 000 € d'amende pour le client), et depuis le 2 août 2026 l'image doit être signalée. Le code dit d'ailleurs le contraire pour les publications : « une image créée ne prouve jamais rien […] jamais « notre chantier » […] même avec une mention « IA » » (`posts-plan.ts:243`).
- Correction conseillée : ces trois pièces n'acceptent que des photos envoyées par le client. Sans photo, elles ne se posent pas. Une image créée va ailleurs, sous le titre « Des idées pour chez vous », avec la légende « Image d'illustration créée par IA ». Jamais d'avant et après créé.
- C'est une décision du propriétaire du 10 novembre, maintenue le 14 : voir partie F.

**3. Un plat sans allergène déclaré passe pour un plat sans allergène.** *(prouvé)*
- Où : `tenue-metiers.ts:136`, `tenue-data.ts:631`, `src/components/studio/tab-carte.tsx:116` (« Allergènes déclarés (facultatif) »).
- Ce qui est faux : un « Poisson du jour » sans allergène saisi s'affiche sans rien, au-dessus de la phrase « Les allergènes sont indiqués par le restaurant, plat par plat. » Une personne allergique peut croire le plat sûr.
- Correction : une liste des 14 allergènes à cocher, plus « Aucun des 14 », obligatoire pour publier un plat. Tant qu'elle est vide, le site écrit sur le plat « Allergènes : demandez-nous avant de commander », et « Commande à retirer » n'accepte pas ce plat. La phrase du bas n'apparaît que si tous les plats sont remplis.

**4. Les mentions légales sont incomplètes, et peuvent disparaître.** *(disparition prouvée)*
- Où : `src/lib/syna-agent/activity.ts:27-37`, `custom-theme/brand.ts:348`, `custom-theme/tools.ts:1017` et `:1292-1305`, `custom-theme/to-shopify.ts:232-259`, `custom-theme/tenue.ts:346-349`.
- Ce qui est faux :
  - le SIRET est demandé (facultatif), mais **jamais transmis** à celui qui écrit la page ;
  - le téléphone est présenté comme un choix, alors qu'il est obligatoire ;
  - la forme juridique ou « EI », le capital, le numéro de TVA et le directeur de la publication ne sont jamais demandés ;
  - avec `sansLesManques`, s'il manque **un seul** numéro, tout le volet « Mentions légales » est retiré de la boutique (nom, adresse, courriel, hébergeur compris). Le client lit seulement « retiré faute d'information : numéro d'immatriculation ».
- Correction :
  - ajouter les champs `forme`, `capital`, `registre`, `tva`, `directeur` ; rendre `phone` et `siret` obligatoires avant la mise en ligne (pas au début du parcours) ;
  - question du téléphone : « Quel numéro tes clients peuvent-ils appeler ? La loi demande de l'écrire dans les mentions légales. » ;
  - dans `missing()`, ne jamais rien retirer de la pièce `tn-legal` : ce qui manque reste bloquant ;
  - écrire ce volet par le code, sans IA : « Ce site est édité par [prénom nom], entrepreneur individuel (EI) [ou : dénomination, forme, au capital de … €], [adresse]. Courriel : … Téléphone : … Immatriculation : [registre] n° [SIREN]. [N° de TVA : …] Directeur de la publication : … Hébergeur : [nom, adresse, téléphone]. Médiateur de la consommation : [nom, adresse, site]. »

**5. Le droit de se rétracter est mal demandé, et absent à trois endroits.**
- Où : `activity.ts:37` (« Acceptes-tu les retours ? »), `src/lib/syna-agent/prompt.ts:79` (bouton modèle « Non, pas de retours »), `custom-theme/render.ts:595` et `install.ts:103` (fonction posée seulement sur les boutiques de SINA), `src/lib/suivi/devis.ts:46` et `:87` (texte écrit mais jamais utilisé), `src/app/api/public/devis/[token]/route.ts:50`.
- Ce qui est faux : en vente à distance, refuser les retours est illégal pour la plupart des produits. La fonction manque aux 15 thèmes, aux sites de services (nécessaire dès qu'une réservation engage le client) et aux devis signés par lien (éteints aujourd'hui). Aucun modèle de formulaire.
- Correction :
  - question : « Combien de temps tes clients ont-ils pour renvoyer un achat ? La loi leur donne 14 jours au moins ; tu peux offrir plus. Qui paie le renvoi ? Vends-tu du sur mesure, du très périssable, ou des produits qu'on ne reprend pas une fois ouverts, pour l'hygiène ? » ; remplacer le bouton modèle ;
  - poser `avecRetractation` dans le pied de page des 15 thèmes et des sites de services qui concluent un contrat en ligne ;
  - conditions de vente : le formulaire type (annexe de l'article R. 221-1) et « Pour renoncer à votre achat : « Renoncer au contrat ici », en bas de chaque page. » ;
  - devis à un particulier signé à distance ou chez lui : « Vous avez 14 jours à compter de la signature pour renoncer à ce contrat, sans donner de raison, en écrivant à [courriel]. Si vous demandez que le travail commence avant, vous paierez ce qui aura été fait. Ce droit ne s'applique pas aux réparations urgentes que vous avez demandées chez vous. » Ajouter le formulaire, et envoyer au client une copie du devis signé ;
  - **ne pas allumer la signature en ligne avant cette correction.**

**6. La micro-entreprise sans TVA est mal guidée.** *(prouvé)*
- Où : `src/components/studio/gestion/edition.tsx:19` et `src/lib/gestion/marges.ts:33` (20 % par défaut), `mentions.ts:119-128`, `contacts.tsx:132`, `store.ts:86`, `export.ts:35-39`.
- Ce qui est faux : chaque ligne part à 20 %. Sans numéro de TVA, la facture est refusée, mais le message dit « Renseigne le numéro de TVA de l'entreprise » au lieu de « mets 0 % ». Avec un numéro (certaines en ont un, pour acheter en Europe), la facture à 20 % est **acceptée**, et cette TVA est due à l'État. La mention n'est jamais proposée. La facture imprime « TVA 0 % », alors qu'aucune TVA ne doit apparaître.
- Correction : une question dans la fiche de l'entreprise, « Factures-tu la TVA à tes clients ? ». Si non : taux bloqué à 0, colonne et ligne de TVA cachées, « Total à payer » au lieu de « Total TTC », marges calculées sans TVA, et mention posée toute seule : **« TVA non applicable, art. 293 B du CGI (art. L. 233-3 du CIBS à partir du 1er janvier 2027) »**. Ce texte est juste avant comme après le 1er janvier.

**7. Les travaux à 10 % ou 5,5 % n'ont pas la certification du client.** *(absence prouvée)*
- Où : `mentions.ts:45-71`, taux libre dans `edition.tsx:217`.
- Ce qui est faux : la facture d'une rénovation à 10 % est acceptée sans la certification. En cas de contrôle, l'artisan doit la différence avec 20 %.
- Correction, textes officiels à poser dès qu'une ligne de bâtiment est à 10 ou 5,5 % :
  - **facture** : « Par le règlement de la présente facture, le client certifie, en qualité de preneur de la prestation, que les travaux réalisés concernent des locaux à usage d'habitation achevés depuis plus de deux ans, qu'ils n'ont pas eu pour effet, sur une période de deux ans au plus, de concourir à la production d'un immeuble neuf au sens du 2° du 2 du I de l'article 257 du CGI, ni d'entraîner une augmentation de la surface de plancher des locaux existants supérieure à 10 %. » À 5,5 %, ajouter : « et qu'ils ont la nature de travaux de rénovation énergétique » ;
  - **devis** : « Je soussigné(e) [nom] certifie, que les travaux réalisés concernent des locaux à usage d'habitation achevés depuis plus de deux ans et qu'ils n'auront pas pour effet, sur une période de deux ans au plus, de concourir à la production d'un immeuble neuf au sens du 2° du 2 du I de l'article 257 du CGI, ni d'entraîner une augmentation de la surface de plancher des locaux existants supérieure à 10 %. »

**8. Rien de la facture électronique légale, et le client n'est pas prévenu.**
- Où : aucune trace de format ni de plateforme dans le dépôt. L'écran le dit honnêtement (`documents.tsx:205`), sans dire ce que le client doit faire.
- Correction en deux temps :
  - **maintenant, gratuit** : à l'ouverture de « Mes factures », « Depuis le 1er septembre 2026, tu dois avoir choisi une plateforme agréée pour recevoir tes factures. C'est obligatoire même en micro-entreprise. La liste est sur impots.gouv.fr. » ; un champ « Ma plateforme agréée » ; sur une facture à une entreprise, « Ce PDF n'est pas une facture électronique. » ;
  - **avant le 1er septembre 2027** : relier le module à une plateforme agréée (le Studio devient « solution compatible »), qui transmet aussi le total journalier des ventes aux particuliers. C'est un partenaire à choisir, donc une dépense à décider.
- Les données utiles sont déjà là : SIREN du client, nature de l'opération, adresse de livraison, option pour les débits, numéro unique.

**9. Les règlements de particuliers sont notés sans les garanties demandées à un logiciel d'encaissement.**
- Où : `src/lib/gestion/store.ts:335-363` (règlement ajouté en `:346`, annulé en `:357`).
- Ce qui est faux : l'annulation garde une trace, c'est bien. Mais rien ne prouve que les données n'ont pas été changées, il n'y a pas d'archive annuelle, et aucune attestation n'est remise. Un client soumis à la TVA risque 7 500 €.
- Correction : un registre où chaque règlement et chaque correction s'ajoute avec l'empreinte de la ligne d'avant ; le total encaissé sur une période ; une archive annuelle téléchargeable avec son empreinte ; puis une attestation au nom du client, selon le modèle officiel (BOI-LETTRE-000242). **Jamais d'attestation avant que ce soit fait** : une fausse attestation est un délit. D'ici là, à l'écran : « Si tu factures la TVA à des particuliers, ne note pas tes encaissements ici : utilise un logiciel de caisse avec attestation. »

**10. La garantie légale n'est écrite nulle part.**
- Où : aucune trace dans `src` ni `theme-base`. Et `src/lib/ai/tasks.ts:351` signale le mot « garantie » comme une promesse inventée (prouvé sur « Garantie légale de conformité : deux ans »).
- Correction :
  - conditions de vente : « Garantie légale de conformité : 2 ans à compter de la délivrance du bien (articles L. 217-1 et suivants du code de la consommation). Garantie des vices cachés : 2 ans à compter de la découverte du défaut (articles 1641 et suivants du code civil). », plus l'encadré officiel, à recopier depuis Légifrance ;
  - facture d'une vente **en magasin** à un particulier, pour les douze familles : « Garantie légale de conformité : 2 ans. » ;
  - l'avis européen, avec le fichier officiel non modifié : lien « Vos garanties légales » dans l'en-tête, avis entier au premier clic, lien vers `europa.eu/youreurope/garanties`, et dans le courriel de confirmation ;
  - `tasks.ts:351` : ne plus signaler « garantie légale », « garantie de conformité », « vices cachés ».

**11. Un prix barré sans preuve part quand même dans la boutique.**
- Où : `custom-theme/install.ts:115-116` (simple remarque), `src/lib/products/catalog.ts:304`, `src/lib/products/sync.ts:266` et `:269`, `custom-theme/to-shopify.ts:499-500`, `product-features.ts:119` et `:160`.
- Ce qui est faux : la règle des 30 jours est bien écrite dans `prix-anterieur.ts`, mais l'envoi vers la boutique et les 15 thèmes prennent le prix de comparaison sans la vérifier. Une promotion datée affiche un prix barré sans aucune question.
- Correction : passer chaque produit par `avecPrixProuve` avant tout envoi (`catalog.ts:304`, `sync.ts:266-269`) ; sans preuve, ne rien envoyer à barrer ; rendre la remarque bloquante ; pour `offers.promo`, poser la question des 30 jours et calculer le pourcentage sur ce prix.

**12. Une vidéo avec une fausse personne peut partir sans mention.**
- Où : `src/lib/video-v2/ops.ts:186-187` (`needsDisclosure` rend toujours « non »), `quality.ts:148`.
- Ce qui est faux : depuis le 2 août 2026, une personne réaliste créée par IA dans une publicité doit être signalée.
- Correction : rendre « oui » dès qu'un plan montre une personne créée ou une voix imitée, avec « Personne créée par IA » lisible dès le début. `engine/ugc.ts:9` le fait déjà pour les vidéos avec personnage. Choix du propriétaire : voir partie F.

**13. Les images retouchées par le Studio perdent leur marque invisible.**
- Où : `src/lib/atelier/c2pa.ts:40-42`, expliqué dans `src/lib/media/signature-ia.ts:8-13`.
- Ce qui est faux : le délai du 2 décembre 2026 est passé. Seules les images d'OpenAI gardées telles quelles restent marquées.
- Correction : un certificat de signature et l'avis d'un juriste. En attendant, garder l'image d'origine dès que c'est possible, et la mention visible partout où elle est due.

### Moyens

**14. Sécurité des produits.** `products/catalog.ts:32-52` n'a que `vendor`. Ajouter, pour le non alimentaire : fabricant (nom, adresse postale, courriel), responsable dans l'Union si besoin, référence, avertissements. Les afficher sur la fiche (« Fabricant et sécurité ») et les demander avant la mise en vente.

**15. Biens immobiliers.** `src/lib/biens.ts:52-64` et `:111-120`, `tab-biens.tsx:213`. Ajouter :
- honoraires : « à la charge de l'acquéreur : prix hors honoraires …, soit … % TTC », ou « à la charge du vendeur » ;
- « Montant estimé des dépenses annuelles d'énergie pour un usage standard : de … à … €. Prix de l'énergie de l'année … » ;
- la phrase : « Les informations sur les risques auxquels ce bien est exposé sont disponibles sur le site Géorisques : www.georisques.gouv.fr » ;
- copropriété : nombre de lots, charges annuelles moyennes, procédure en cours ;
- refuser la publication s'il en manque une.

**16. Accord pour les appels.** `src/lib/suivi/carnet.ts:31` et `:79` : un accord n'a ni moyen de contact ni durée. Ajouter « par courriel, SMS ou téléphone » et une fin (un an au plus pour le téléphone). Près du numéro : « N'appelle pas pour proposer une offre sans son accord écrit de moins d'un an, sauf s'il a un contrat en cours avec toi. »

**17. Acomptes et avoirs.** `store.ts:304` : l'avoir est toujours total, et impossible dès qu'un règlement existe. Aucune facture d'acompte. Un remboursement partiel ne peut pas s'écrire, et pour rembourser une rétractation il faut d'abord annuler un règlement qui a pourtant bien eu lieu. Ajouter la facture d'acompte (déduite de la facture finale), l'avoir partiel, l'avoir après paiement, et sur le devis : « Acompte à la commande : … €. L'acompte engage les deux parties. »

**18. Promesses écologiques.** `src/lib/ai/tasks.ts:371` : « écologique », « respectueux de l'environnement » et « biodégradable » passent dès que le client a dit ces mots (prouvé). Les refuser toujours, et proposer un fait précis : « 80 % de coton recyclé ».

**19. Abonnements.** `product-features.ts:20` et `:125`, `theme-base/sections/main-product.liquid:156` : vente par abonnement possible, sans fonction de résiliation. Ajouter « Résilier votre contrat », une page de vérification, « Notification de la résiliation », puis la confirmation par courriel, sur le modèle de la page de rétractation.

**20. Médiateur absent des devis.** Il est demandé (`activity.ts:35`) mais jamais repris dans `store.ts:68-89` ni `mentions.ts`. Ajouter sur le devis d'un particulier : « Médiateur de la consommation : [nom, adresse, site]. »

**21. Assurance limitée au « bâtiment ».** `mentions.ts:66`, `suivi/devis.ts:51`. Un plombier ou un paysagiste peut choisir « dépannage » ou « jardinage » : rien ne lui est alors demandé. Demander à tous : « As-tu une assurance professionnelle obligatoire, comme la décennale ? » Rappeler de joindre l'attestation.

**22. Services à la personne.** Le métier existe (`modele.ts:48`, `edition.tsx:260`), sans aucun champ. Ajouter le numéro de déclaration ou d'agrément et le mode d'intervention.

**23. Formulaires sans information sur les données.** `tenue-services.ts:87` et `:97`, `tenue.ts:310`. Ajouter sous le bouton : « [Nom de l'entreprise] utilise ces informations pour répondre à votre demande et les garde 12 mois. Pour les consulter, les corriger ou les effacer : [courriel]. » (12 mois : `sites/requests.ts:6`, sites hébergés par le Studio.)

**24. Accès aux factures.** Le journal est fermé sans forfait (`api/projects/[id]/gestion/route.ts:15`) et un projet supprimé n'est plus accessible (`api/projects/[id]/route.ts:164`, `auth.ts:145`). La fenêtre de confirmation ne parle pas des factures (`delete-project.tsx:38-42`). Le client doit garder ses factures 10 ans : laisser l'export toujours ouvert, et proposer de tout télécharger avant une suppression.

**25. Prix au kilo ou au litre.** Le thème sait l'afficher, mais la donnée n'existe pas (`theme/render.ts:198`). Ajouter la quantité et l'unité au produit ; calcul : prix divisé par la quantité en kilo ou en litre.

**26. Identifiant d'éco-organisme.** Aucun champ. Ajouter « Identifiant unique : … » aux mentions légales et aux conditions de vente.

**27. Alcool.** `tenue-recit.ts:231-236` : « L'âge légal dépend de ton pays : [À compléter] ». Écrire pour la France : « La vente d'alcool aux mineurs de moins de 18 ans est interdite. » Rien n'oblige aujourd'hui une boutique d'alcool à poser cette pièce : la rendre obligatoire pour ce métier.

### Petits

| N° | Où | Ce qui est faux | Correction |
|---|---|---|---|
| 28 | `src/app/conditions/page.tsx:76` et `:140` | Renvoie à la plateforme européenne, fermée depuis juillet 2025 | Supprimer la phrase, en français et en anglais |
| 29 | `src/lib/ciel/moments.ts:79`, `syna-agent/cerveau/moment.ts:41` | Soldes de 28 jours, fixe. Dates nationales seulement : les magasins de Lorraine et de Guadeloupe commencent le 2 janvier 2027 | Si l'arrêté paraît : 35 jours pour l'hiver 2027 seulement (fin le 9 février). SINA prévient un magasin de ces départements |
| 30 | `src/lib/suivi/bras-droit.ts:22` et `:63` | Légifrance et economie.gouv.fr refusent la lecture, EUR-Lex rend une page vide ; commission.europa.eu et ecologie.gouv.fr manquent ; la date retenue est la première de la page : « Publié le 31/03/2016 » au lieu de « modifié le 14/10/2026 » (prouvé) | Ajouter ces deux adresses, refuser une page vide, garder la date la plus récente |
| 31 | `tenue-data.ts:688` | Ne dit rien quand les avis ne sont pas contrôlés | « Ces avis ne sont pas contrôlés. Du plus récent au plus ancien. Aucun avantage n'est donné en échange. » |
| 32 | `mentions.ts:46` et `:90` | Le devis est toujours dit « gratuit » | Laisser choisir, avec son prix |
| 33 | `mentions.ts:142` | Une échéance de plus de 60 jours est acceptée pour une entreprise | Prévenir au-delà de 60 jours |
| 34 | `contacts.tsx` (pénalités), `store.ts:85` | Champ vide, sans texte proposé | « Pénalités de retard : taux de la Banque centrale européenne en vigueur au 1er janvier ou au 1er juillet, plus 10 points, dues sans rappel. » |
| 35 | `product-features.ts:17` et `:26` | Jusqu'à 80 % et « un acheté, un offert », même pour des aliments | Limiter les aliments à 34 % |
| 36 | `suivi/assistante.ts:15`, `bras-droit.ts:15`, `fiche-google.ts:11` | Les commentaires disent « allumé par défaut » ; `reglages.ts:32` dit le contraire | Corriger les commentaires |
| 37 | `mentions.ts:51` | Une seule mention d'exonération pour toute l'entreprise | La permettre par facture (cas de l'autoliquidation) |
| 38 | `src/lib/legal.ts:9-21` | Informations du Studio encore « [À compléter] » | À remplir avant l'ouverture |

---

## C. Ce qui est juste, et qu'il ne faut pas toucher

- **Factures** : numéros continus par série, dates jamais antérieures, document émis non modifiable, arrondis de TVA par taux, indemnité de 40 € et pénalités réservées aux entreprises, les quatre mentions de 2027 déjà en place, trace gardée d'un règlement annulé, et l'écran honnête (« aucune transmission »).
- **Devis du bâtiment** : taux horaire, déplacement, déchets, pièces remplacées, assurance, durée de validité ; signature avec empreinte.
- **Rétractation des boutiques de SINA** : libellés exacts, deux étapes, accusé daté à la minute, marchand prévenu.
- **Médiateur et hébergeur** demandés, avec la bonne adresse officielle.
- **Prix des 30 jours** : la question, la preuve dans les mots du client, le calcul du pourcentage.
- **Soldes** : le calcul des dates est juste pour 2026, 2027 et 2028, hors prolongation.
- **Avis** : aucun avis inventé, « Achat vérifié » seulement si la source le dit.
- **Traceurs** : refuser et accepter au même niveau, compteur sans traceur, 25 et 13 mois.
- **Carnet** : suivi et offre séparés, accord daté, refus, effacement après trois ans.
- **Assistante du site** : elle dit d'emblée qu'elle est une IA.
- **Atelier** : mentions « Images virtuelles », « Images retouchées », « Personne créée par l'IA ».
- **Publications** : jamais une image créée présentée comme une preuve.
- **Sites hébergés par le Studio** : bloqués s'il reste un texte à compléter, ou un bien sans étiquettes énergie et climat.
- **Pas d'alerte à ajouter sur l'accessibilité** pour nos clients de moins de 10 salariés : ils sont exemptés.

---

## D. Ce que SINA devrait savoir dire à un client

1. Depuis le 1er septembre 2026, tu dois pouvoir recevoir des factures électroniques, même en micro-entreprise : choisis une plateforme agréée, la liste est sur impots.gouv.fr.
2. Au 1er septembre 2027, tes factures à des entreprises partiront par cette plateforme, avec le total de tes ventes aux particuliers. Un PDF ne suffira plus.
3. Tu ne factures pas la TVA ? N'en écris jamais sur une facture : une TVA écrite par erreur, tu la dois.
4. En ligne, ton client a 14 jours pour changer d'avis, et un défaut est garanti 2 ans. Tu ne peux pas l'enlever, seulement offrir mieux.
5. Un prix barré, c'est ton prix le plus bas des 30 derniers jours. Le mot « soldes » est réservé aux soldes : du 6 janvier au 2 février 2027 (une semaine de plus est annoncée, pas encore publiée).
6. Dès que tu vends à des particuliers, il te faut un médiateur de la consommation, écrit sur ton site et tes devis.
7. Une offre par courriel ou SMS demande un accord écrit, sauf à ton client pour un produit semblable. Au téléphone, il faut son accord de moins d'un an, ou un contrat en cours.
8. Artisan : ton assurance s'écrit sur tes devis et tes factures. La TVA à 10 ou 5,5 % n'est bonne que si ton client la certifie dessus.
9. Une image créée par IA peut montrer une ambiance, jamais un chantier, un plat ou un client présentés comme vrais.
10. Garde tes factures 10 ans. Pour une décision qui t'engage, vois un expert-comptable ou un juriste : je t'informe, je ne tranche pas.

---

## E. Sources qui se contredisent, et ce que je n'ai pas pu vérifier

- **Nouvelle mention sans TVA** : trois numéros circulent. Le texte publié au Journal officiel dit L. 233-3 ; impots.gouv.fr écrit encore L. 223-3 (14 octobre 2026) ; service-public écrit « L. 223 et suivants », avec une date et une tolérance dépassées (8 décembre 2025). J'ai suivi le Journal officiel et la doctrine du 7 octobre 2026. La double mention proposée règle la question.
- **Logiciel d'encaissement** : une actualité de service-public (24 février 2026) dit que les logiciels de gestion « n'étaient pas concernés » par la mesure annulée. La doctrine fiscale du 25 mars 2026 dit clairement qu'un logiciel de gestion qui suit les encaissements de particuliers doit être sécurisé. C'est elle qui compte en cas de contrôle. À faire confirmer par un expert-comptable.
- **Garantie sur la facture** : deux pages la demandent pour tout particulier, une troisième, plus récente et plus précise, l'écarte pour les ventes à distance.
- **Allergènes à emporter** : deux pages se contredisent. Le plus sûr est de toujours les écrire.
- **Avis européen de garantie** : applicable selon l'Europe depuis le 27 septembre 2026, mais la loi française n'est pas votée. Le premier projet attend l'Assemblée ; un nouveau a été déposé au Sénat le 25 novembre 2026. La répression des fraudes a dit en juin ne pas contrôler avant cette loi (extrait). C'est donc à préparer, sans urgence.
- **Pages anciennes** : la fiche des devis date de 2022, celles des prix et de la conservation de 2024. Aucun changement trouvé depuis.
- **Pas vérifié** : la loi de finances pour 2027 (seuils de TVA à revoir en janvier) ; le taux légal du premier semestre 2027 ; l'encadré officiel sur la garantie, le formulaire type de rétractation et les articles cités, faute d'accès à Légifrance.

**Ce que j'ai essayé** : quatre essais sur des données inventées (carte de restaurant, page légale, factures, contrôle des promesses et des dates). Les scripts sont dans `/tmp/claude-0/s/054750942390/scratchpad/recherches/outils/essai/`. Les essais automatiques du dépôt n'ont pas été lancés, puisque rien n'y a été modifié.

---

## F. Les décisions du propriétaire, et l'ordre conseillé

**Quatre décisions que lui seul peut prendre**

1. **Les chantiers inventés** (écart 2). Mon avis : arrêter. C'est le client qui risque l'amende, et nos propres règles de publication disent déjà qu'une mention « IA » n'y suffit pas.
2. **La mention sur les vidéos avec une fausse personne** (écart 12). Mon avis : la rendre obligatoire. Elle l'est dans la loi.
3. **La plateforme agréée partenaire** (écart 8). À choisir au printemps 2027, avec son prix, pour être prêt au 1er septembre.
4. **Le juriste** : relire les textes de mention, l'attestation d'encaissement et le marquage des images (écarts 9 et 13).

**L'ordre conseillé**

1. Figer les mentions, puis la question « Factures-tu la TVA ? » et la double mention : **avant le 1er janvier 2027**.
2. Allergènes, mentions légales, prix barré : des corrections courtes, avec un vrai risque pour le client.
3. Rétractation et garantie légale, ensemble : même page, mêmes conditions de vente.
4. Certification des travaux, médiateur, assurance, acomptes et avoirs : le lot « devis et factures ».
5. Message sur la plateforme agréée, avertissement sur les encaissements, puis le registre sécurisé.
6. Fabricant, immobilier, accord pour les appels, promesses écologiques, abonnements.
