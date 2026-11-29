# La nouvelle chaîne des angles : ce qui est construit (28 novembre 2026)

Méthode : `docs/studio/METHODE-ANGLES-RETENUE.md`. Demandes du propriétaire, mot pour mot : `docs/sina-savoir/angles-demandes-du-proprietaire.md`.
Réglage : `sina.angles.v2` (éteint par défaut). Allumé, c'est la seule façon de faire les angles ; éteint, rien ne change.
Aucun appel payant n'a été fait : tout est vérifié avec des appels simulés.

## Ce qui est construit

- **La demande déposée** (`src/lib/ai/reponse-differee.ts`) : la demande part une seule fois en arrière-plan, son
  identifiant est gardé comme reçu dès le dépôt, puis elle est relue toutes les 30 s. Une lecture coupée se refait ; une
  attente trop longue arrête la tâche en gardant l'identifiant ; une reprise relit la même réponse, sans nouveau dépôt.
  Réservation au pire cas avant le dépôt, plafond de la tâche, facture au réel (jetons et recherches), journal des
  appels ; un dépôt incertain garde le coût maximal et n'est jamais relancé.
- **La chaîne** (`src/lib/syna-agent/angles-v2/`) : recherche (une seule fois par projet, avec le pays du client), vérification
  documentaire (le code relit le texte visible des pages, leurs données en coulisses et le texte des PDF, et compare les
  chiffres ; Reddit, Etsy, les pages illisibles et les PDF sans texte sont « non vérifiables » ; un autre modèle juge le
  reste ; un chiffre absent de la page n'est jamais « confirmé »), création (la
  demande du propriétaire mot pour mot, les faits, l'étude vérifiée, aucune règle de plus), vérification après coup (le
  code découpe les stratégies mot pour mot et contrôle cadeau, ordre en tête d'accroche, promesse sans preuve, personnes,
  paroles jouées, mixité ; un autre modèle note le reste et écrit les conditions ; aucune accroche réécrite).
- **La mémoire** : l'étude, sa vérification et chaque proposition sont gardées dans la mémoire du projet
  (`angles.v2.dossier`). La stratégie choisie devient l'angle actif du projet (clientèle, motivation, émotion,
  positionnement, accroche, signature, campagne, conditions en limites), lu par le site, les textes, les publications et
  les publicités. Une nouvelle proposition ne refait jamais la recherche.
- **Ce que voit le client** : avant toute dépense, `angles.expliquer` (gratuit) donne l'explication, appliquée à son
  activité (un produit, plusieurs, ou des prestations), avec le coût probable seul ; puis deux choix : ses trois angles
  (`angles.propose`, refusé tant que l'explication n'a pas été donnée) ou aucun (`angles.passer`). Trois cartes de
  stratégie (sans rôle imposé, sans recommandation), avec leurs conditions. Il en choisit une (`angles.choose`).

## Corrections après l'essai réel du 28 novembre 2026 (deux clients, 1,73 €)

Fichiers de l'essai : `docs/studio/essais-complets/angles-v2/` (branche `claude/essais-complets`). Tests sur ces vrais
fichiers : `tests/angles-v2-corrections-essai.test.ts`.

- **Le nom de la marque** : le vérificateur des stratégies et les contrôles du code reçoivent le nom (choisi par le
  client), l'offre et les faits donnés (`faitsPourLaVerification`). La création garde ses faits tels quels. Une condition
  qui fait « confirmer le nom de ta marque » n'est jamais montrée.
- **Une condition par sujet** : pour les personnes montrées et les scènes jouées, la condition du vérificateur est gardée
  (elle parle de cette campagne-là) ; celle du code ne vient qu'à défaut.
- **Les chiffres de mise en scène** (l'heure d'une scène, la durée d'un film ou d'un plan, le numéro d'un épisode ou d'une
  image) ne sont plus « à prouver ». Prix, quantités, pourcentages, garanties, délais, notes, avis, nombre de clients et
  année de création le restent.
- **Les marques de mise en forme** (gras, italique, soulignés, titres, puces, code) sont ôtées où les parties sont
  découpées ; aucun mot n'est changé. Le découpage par le code reconnaît aussi les parties écrites en liste à puces.
- **Les sources** : la relecture de la réponse déposée redemande les sources de la recherche (`include[]=…` à chaque
  lecture) ; l'étude garde aussi les pages ouvertes et citées, jamais une liste vide.
- **La relecture des pages** : le texte visible seulement (les scripts et les styles remplissaient les passages envoyés au
  vérificateur : « code technique Wix », « code de style »), plus les prix et textes que la page porte en coulisses ; les
  PDF lus avec pdftotext (déjà installé avec le Studio) ; les milliers recollés sans coller deux nombres voisins (« en 2023
  327 734 » donnait « 2023327734 », et la population de Nantes n'était pas retrouvée), « 189,00 € » égal à « 189 € ».

Rejeu gratuit (code seul, aucun appel au modèle) sur les études déjà payées : signes de code dans les passages envoyés au
vérificateur, 96 puis 0 (premier client) et 165 puis 0 (second) ; les chiffres « retrouvés » dans le code des pages
(couleurs de style, scripts) ne comptent plus. Le PDF de l'étude du premier client est une image sans texte : il reste
« non vérifiable ». Les verdicts « confirmé » demandent le jugement du vérificateur, qui n'a pas été rejoué.

Après l'essai, sur la vérification documentaire :

- **Les affirmations simples** (décision du chef d'orchestre : « on découpe en affirmations simples, comme ma référence.
  Une affirmation = un chiffre, un prix ou un fait, avec sa page à elle […] Le texte de l'étude montré au client ne change
  pas. ») : à l'essai, une affirmation était un paragraphe entier, plusieurs chiffres et parfois plusieurs études sous une
  seule page, et le vérificateur ne pouvait dire que « partiel » (aucun « confirmé » sur les 47 lignes des deux clients).
  Le code découpe maintenant l'étude (`affirmations-simples.ts`) : chaque chiffre ou prix d'une phrase est une affirmation,
  avec le morceau de phrase qui le porte et la phrase entière ; ce qui va ensemble reste ensemble (« 1 500 à 2 100 € »,
  « 85 % des répondants sous 250 € », « 38 × 30 cm ») ; l'année et la taille de l'échantillon (« auprès de 2 000
  personnes ») sont la portée de la donnée, jamais une affirmation ; une phrase sans chiffre qui rapporte ce que dit ou
  fait une source nommée (une enquête, un atelier, une marque) est un fait ; un point-virgule sépare deux constats. Sa
  page : la source nommée dans la phrase quand l'étude cite sa page (« PagesJaunes renvoie 31 résultats » va à la page de
  PagesJaunes, pas à celle de l'Insee posée en fin de paragraphe), sinon la citation la plus proche dans son paragraphe ou
  sa cellule ; sans page, « non vérifiable ». Les phrases de conseil (« vous », « je ») et celles qui parlent de la marque
  ne sont pas des affirmations de l'étude ; un chiffre du client (son prix, sa taille, comparés avec leur unité) non plus,
  sauf prêté à quelqu'un d'autre (« Tilli affiche l'ourlet simple de pantalon à 12 € »). Les chiffres de mise en scène
  suivent la règle de `sansMiseEnScene`.
- **La vérification sur ces affirmations** : chaque page est lue une seule fois ; le code décide seul, sans appel, ce qui
  est sans page, sur une page fermée ou illisible (« non vérifiable ») et ce dont aucun chiffre n'est sur sa page
  (« absent ») ; le reste part au vérificateur, regroupé par page (les passages une fois, puis chaque affirmation, avec sa
  phrase), 60 affirmations au plus, dans la même taille bornée qu'avant. La réserve de l'appel ne change pas (0,11 € au
  pire, 0,88 € au pire jusque-là, marge de 0,60 € sous l'arrêt à 1,47 € : le test du devis passe tel quel).
- **Ce que reçoit la création** : l'étude telle qu'avant, puis la vérification en tableau, une ligne par phrase de l'étude ;
  quand une phrase porte plusieurs affirmations, chacune a son verdict (« « Nantes comptait 327 734 habitants » : Confirmé ;
  « 175 195 ménages en 2023. » : Absent… »), dit une seule fois quand il est le même pour toutes.

Rejeu gratuit du découpage (code seul, aucun appel au modèle ; les pages relues le 29 novembre 2026, pages publiques
seulement) sur les deux études payées, avec les faits que chaque client a donnés :

| | Havane | Fil d'Or |
|---|---|---|
| Affirmations, avant (une par paragraphe cité) | 22 | 25 |
| Affirmations simples, après | 26 : 4 chiffres, 11 prix, 11 faits, 0 sans page | 31 : 7 chiffres, 10 prix, 14 faits, 0 sans page |
| Chiffres « retrouvés » sur leur page, avant | 8 sur 26 (dont 180 €, le prix du client, deux années et la taille d'un échantillon) | 20 sur 30 (dont six années et un jour du mois, un « 15 » d'annuaire lu par hasard sur la page de l'Insee, les deux prix du client) |
| Chiffres retrouvés sur leur page, après | 4 sur 18 : 153 €, 85 % sous 250 €, 71 % | 10 sur 19 : 327 734, 175 195, 42 %, 76 %, 4,8 %, 13, 15, 18 et 22 €, 1 500 € (sur « 1 500 à 2 100 € ») |
| Demande au vérificateur (signes) | 11 843 puis 7 172 (9 affirmations, 6 pages) | 20 337 puis 14 214 (22 affirmations, 13 pages) |
| Vérification reçue par la création (signes) | 9 627 puis 4 621 | 11 643 puis 4 289 |

Les chiffres non retrouvés après le découpage sont sur des pages illisibles (le PDF de l'enquête de mars 2025 est une image,
une boutique charge ses prix après coup) ou rattachés à la seule citation de leur cellule alors qu'ils viennent d'une autre
boutique (Nat & Nin, Longchamp, Kamélion) : ils sont « absents » de cette page, ce qui est juste. Les verdicts
« confirmé » demandent toujours le jugement du vérificateur, qui n'a pas été rejoué. Test : `tests/angles-v2-affirmations-simples.test.ts`.

## Le site et les publications sans angle

- L'étape des angles est « passée » : l'activité, le site (création par SINA et thème du Studio) et les publications
  avancent ; aucun angle actif n'est exigé.
- **Le site** : ses textes s'écrivent sur sa marque et sa fiche, sans clientèle visée ni accroche d'angle (aucune stratégie
  active n'est donnée aux textes).
- **Les publications** : le plan reçoit « PAS D'ANGLE MARKETING (choix du client) » ; les trois groupes parlent de sa marque
  et de son offre, sans viser une clientèle ; aucune stratégie d'angle n'est posée sur les publications créées.
- Il peut demander ses angles plus tard : la carte annonce le prix, puis tout se construit autour de celui qu'il choisit.
- **Les publicités** (29 novembre 2026) : sans angle, même s'il a vu ses stratégies avant de dire non, aucune publicité ne
  vise une de leurs clientèles ; elles partent des leviers de sa marque et de son offre (démonstration, détail, preuve,
  savoir-faire…). L'idée cadeau n'est plus jamais un levier (« jamais d'angle cadeau »).
- **Pas encore traité** : les anciennes maquettes (`mockup-code`, anciens projets seulement) exigent toujours un angle.

## Une fois la stratégie choisie (29 novembre 2026)

Module : `src/lib/syna-agent/angles-v2/communication.ts`. Tout est lu sans appel dans le parcours (la stratégie choisie) et
dans la mémoire `angles.v2.dossier` (l'étude vérifiée) : aucune recherche n'est refaite.

- **Ce que lit la communication** : la stratégie mot pour mot (clientèle, motivation, pourquoi, émotion, positionnement,
  signature, accroche, campagne) ; ses conditions puis les règles de la méthode, en limites (rien de promis sans preuve,
  aucune personne sans photo ou accord écrit, une scène jouée annoncée comme telle, jamais d'angle cadeau, aucun ordre au
  lecteur dans les accroches, aucune caractéristique inventée) ; les SEULES affirmations de l'étude au verdict
  « confirmé », avec leur page (douze au plus). Le reste de l'étude ne sert qu'au ton, jamais comme fait écrit. La
  consigne est bornée à 4 500 signes : les dernières affirmations confirmées tombent d'abord, jamais une limite.
- **Contrôlé par le code** (`lintClaims`, champ `limites`) : un chiffre de l'étude non confirmé (avec son unité, hors les
  chiffres du client) et un témoignage écrit par la marque qui n'est pas annoncé comme une scène jouée. Les personnes
  restent contrôlées comme avant (photos du site, plan des publications).
- **Aucun ordre au lecteur** : une accroche de la stratégie qui en donne un n'est jamais reprise telle quelle ; dans les
  publicités, chaque accroche (et celle du test A/B) est contrôlée : refusée, elle est réécrite par la reprise ciblée,
  puis la version locale ; une accroche qui en donne encore un passe à la seconde accroche, sinon la publicité est écartée
  et n'est jamais montrée. Les exemples à l'impératif de la consigne de rédaction sont retirés.
- **Les entreprises de services** : un angle choisi avec SINA est repris comme pour un client de produits, limites
  comprises (contexte joint aux écritures, analyse des publicités, site). Un angle d'avant (le socle, « generalist »)
  garde son exclusion.
- **Les polices** : le site, les publications, les publicités et la phrase d'identité des publications de la planche
  lisent la police des titres dans son rôle de la planche, même pour une marque enregistrée avant la correction
  (`polices-du-projet.ts`).
- Sans angle, ou avec un angle d'avant la méthode retenue : rien de tout cela.
- Tests : `tests/angles-v2-communication.test.ts`, `tests/angles-v2-publicites-et-services.test.ts`,
  `tests/angles-v2-plafonds-de-la-communication.test.ts`, `tests/polices-du-projet-marque-enregistree.test.ts`.

### Avant / après, par consommateur

| Consommateur | Avant | Après |
|---|---|---|
| Site, conception et textes (`brandBrief`) | Titre, émotion, accroche brute, campagne, clientèle, motivation ; les conditions rangées en « NON confirmés » ; ni positionnement, ni signature, ni « pourquoi », ni étude | La consigne complète en tête de la fiche (stratégie, limites, affirmations confirmées) ; les lignes de l'angle d'avant retirées |
| Site, second regard | « angle : inconnu » | La stratégie en une ligne ; sa fenêtre de 6 000 signes garde les faits (la consigne n'y entre pas) |
| Site, contrôle des promesses | Les promesses de la fiche | Plus le chiffre de l'étude non confirmé et le témoignage joué non annoncé |
| Thème du Studio et toute écriture du projet (angle actif joint) | Limites = conditions seules, aucune preuve de l'étude ; rien pour une entreprise de services | Limites = conditions puis règles de la méthode ; preuves = affirmations confirmées seules (douze au plus) ; aussi pour un service avec un angle de SINA |
| Textes (blog, descriptions) | L'angle actif joint, pauvre | L'angle actif enrichi |
| Plan des publications | La fiche et les angles | La fiche enrichie ; les limites contrôlées par le code ; l'accroche qui donne un ordre n'est pas imprimée |
| Publications (`social-v2`) | Les promesses de la fiche | Plus les limites de la stratégie |
| Publicités avec angle | Une par type de client ; accroche reprise telle quelle ; exemples à l'impératif ; aucun contrôle de l'ordre | Les mêmes types de client ; limites contrôlées ; aucune accroche qui donne un ordre n'est montrée |
| Publicités sans angle | Les clientèles des stratégies refusées encore visées ; l'idée cadeau comme levier | Les leviers de sa marque et de son offre ; jamais d'idée cadeau |
| Publicités d'un service | L'angle actif ignoré (ni contexte, ni analyse) | Repris comme pour un client de produits |
| Direction photo | Émotion et campagne | Plus la clientèle, l'idée de campagne et les limites d'image |
| E-mails | Aucun moteur d'e-mails | Aucun moteur d'e-mails ; la consigne est prête (`consigneDeLaStrategie`) |

### Les plafonds, remesurés sans appel

Mesure : `tests/angles-v2-plafonds-de-la-communication.test.ts`, chiffres dans `docs/studio/angles-v2-plafonds-communication.json`.
Une stratégie aux champs les plus longs que la consigne garde, vingt affirmations confirmées ; jetons estimés à un pour trois
signes (convention prudente du Studio) ; coûts au tarif des routes par défaut. Le test échoue si une marge passe sous zéro.

| | Produits | Services |
|---|---|---|
| Fiche : avant → après (signes) | 3 636 → 4 494 (consigne 4 446, les lignes d'avant retirées) | 3 636 → 4 494 |
| Angle actif joint : avant → après (signes) | 6 420 → 11 173 | 0 → 11 173 |
| Ajouté par appel du site (signes / jetons) | 5 611 / 1 871 | 12 031 / 4 011 |
| Site, devis probable / plafond annoncé / arrêt au double | 15,88 € / 23,82 € / 31,76 € | 11,00 € / 16,51 € / 22,01 € |
| Site, ajouté probable (part du probable) / au pire | 0,65 € (4,1 %) / 1,20 € | 0,73 € (6,6 %) / 1,61 € |
| Site, marge sous l'arrêt / sous le plafond annoncé | 14,68 € / 7,29 € | 9,40 € / 4,77 € |
| Réserve d'une section (0,20 €, mesuré 0,14 €) : ajout, marge | 0,009 €, 0,051 € | 0,018 €, 0,042 € |
| Réserve du second regard (0,369 €) : ajout, marge | 0,008 €, 0,040 € | 0,018 €, 0,030 € |
| Plan des publications : demande avant → après (jetons) | 23 498 → 25 368 | 21 358 → 25 368 |
| Plan : réserve de l'appel (part 0,41 €) avant → après, marge | 0,255 € → 0,264 €, 0,149 € | 0,245 € → 0,264 €, 0,149 € |
| Plan : probable 0,33 €, arrêt 0,67 €, marge sous l'arrêt | 0,309 € | 0,279 € |
| Publicités : jetons ajoutés, probable / arrêt, marge sous l'arrêt | 1 585 ; 3,54 € / 7,08 € ; 3,52 € | 3 725 ; 4,63 € / 9,27 € ; 4,58 € |

Le devis annoncé n'est pas changé : le probable ajouté (4 à 7 % pour le site, 2 à 4 % pour le plan, moins de 1 % pour les
publicités) tient dans le plafond annoncé et sous l'arrêt au double. Les réserves mesurées (« mesuré ») sont celles des
essais réels de novembre, gardées dans le code.

### Ce qui reste à prouver

- Aucune création réelle : qu'un vrai modèle tient les limites, que les textes du site, du plan et des publicités sont
  meilleurs autour de la stratégie, et que l'arrêt au double ne tombe pas plus tôt en vrai.
- Les tailles réelles des demandes du site (conception, sections, second regard) : seul l'ajout est mesuré, la base vient
  des essais de novembre.
- Une entreprise de services avec un angle de SINA dans la vraie création du site et des publicités (le contrôle des
  informations à jour s'applique désormais à chacune de ses écritures, comme pour un client de produits).
- Le contrôle des témoignages joués ne reconnaît que les formes courantes.

## Le plan des publications après les essais réels de Havane (29 novembre 2026)

Trois essais réels du plan, avec et sans angle, puis des corrections faites sans appel payant (commits 5582cc4f, e6bd3b0c,
7d3e007a et celui de ce point) :

- **Toujours relu avant d'être montré.** Le plafond de chaque appel compte ce qui est déjà dépensé. Une lecture au plus
  long est réservée dès le départ. Si la lecture ne part vraiment pas, le plan est « pas encore relu » : il n'est pas
  présenté comme prêt et aucune image n'est créée. Essai réel : la seconde lecture part.
- **Seuls les doutes de la dernière lecture** sont montrés.
- **Rien n'est écrit en mémoire pendant le plan** : les trois appels passent de 0,42 € à 0,28 € sur les jetons de l'essai.
  La conversation de SINA garde sa mémoire d'une heure, qui reste la moins chère.
- **Le vrai produit du client** : un groupe qui montre un produit le désigne ; la photo du client part en référence de
  l'image. Sans photo, « Ta photo ici ».
- **Le message de l'arrêt au double** compare ce qui est déjà utilisé à ce qui avait été annoncé au départ.
- **Rien n'est coupé** : ni les descriptions de photo, ni le doute montré, ni l'avis du juge, ni les messages d'erreur que
  SINA lit. Les limites sont dites dans les consignes ; le code mesure le texte entier ; un texte trop long est repris une
  fois, puis montré entier.
- **La langue du client** pour les descriptions de photo (contrôle gratuit de la langue).
- **Les numéros des groupes** : le juge lit et écrit « groupe 1, 2, 3 », comme sur la carte.
- **Une demande du client trop longue** pour un outil n'est jamais raccourcie par SINA : elle lui dit que sa demande est
  trop longue et lui demande de la resserrer avec ses mots.

Coûts réels des essais : avec angle, 0,62 € dont 0,35 € pour le plan ; sans angle, 0,67 € dont 0,29 € pour le plan. La
carte annonce toujours environ 0,33 € probable par plan. Non vérifié en vrai : la tenue des limites de longueur et de la
langue par le modèle, et une image créée à partir de la photo reliée.

## Le devis (appels simulés, tarifs à confirmer dans l'administration)

Recherche et création par le modèle de la création (« La recherche par sol pas par astra ») : la recherche n'a jamais été
essayée avec lui ; son coût est une **estimation** (volumes mesurés avec l'autre modèle, au tarif relevé, non officiel, de
2 $ et 10 $ le million de jetons), à mesurer à l'essai réel.

| Étape | Probable | Réserve au pire | Au pire jusque-là | Marge sous l'arrêt (1,47 €) |
|---|---|---|---|---|
| Recherche (estimée) | 0,42 € | 0,77 € | 0,77 € | 0,71 € |
| Vérification de l'étude | 0,05 € | 0,11 € | 0,88 € | 0,60 € |
| Création (mesurée : 0,13 à 0,15 €) | 0,14 € | 0,34 € | 1,21 € | 0,26 € |
| Vérification des stratégies | 0,13 € | 0,19 € | 1,40 € | 0,07 € |
| **Total, premier passage** | **0,74 €** | **1,40 €** | | |

Nouvelle proposition (sans recherche) : probable 0,27 €, arrêt au double 0,55 € ; création 0,34 € au pire (marge 0,21 €),
puis vérification des stratégies, 0,53 € au pire en tout (marge 0,02 €).

Correction du 28 novembre 2026 (défaut trouvé avant tout appel) : les deux vérifications réservaient 0,57 € et 1,53 €, si
bien que la chaîne se serait toujours arrêtée avant la dernière. Elles sont maintenant bornées à ce qu'elles demandent
vraiment : la demande coupée par le code (16 000 et 10 000 jetons d'entrée au plus), la sortie réservée à 8 000 jetons
(le plancher de toute demande au modèle) et jamais redemandée plus longue ; une réparation de forme reste à la charge du
Studio. Le relecteur des stratégies ne recopie plus les parties que le code a déjà découpées. Les réglages de la
recherche et de la création ne changent pas ; le probable annoncé non plus. Un test vérifie, étape par étape, que tout ce
qui peut avoir été dépensé au pire reste sous l'arrêt au double, au premier passage comme pour une nouvelle proposition.

En part du budget d'IA du mois (coût probable seul) :

| Forfait | Budget d'IA | Premier passage | Nouvelle proposition |
|---|---|---|---|
| 49 € (code actuel) | 16,33 € | environ 4,5 % | environ 1,7 % |
| 89 € (code actuel) | 29,67 € | environ 2,5 % | environ 0,9 % |
| 129 € (code actuel) | 43,00 € | environ 1,7 % | environ 0,6 % |
| 69 € validé, 1er mois / ensuite | 28,75 € / 23,00 € | 2,6 % / 3,2 % | 1,0 % / 1,2 % |
| 99 € validé, 1er mois / ensuite | 41,25 € / 33,00 € | 1,8 % / 2,2 % | 0,7 % / 0,8 % |
| 169 € validé, 1er mois / ensuite | 70,42 € / 56,33 € | 1,0 % / 1,3 % | 0,4 % / 0,5 % |


## Ce qui sera retiré quand la nouvelle chaîne sera prouvée

- `src/lib/syna-agent/angles-chain.ts` (trois stratèges, juge, lecteur), `angles-prompts.ts`, `angles-knowledge.ts`,
  `angle-roles.ts` (rôles sûr, émotion, audacieux), et le cahier `docs/sina-savoir/angles-marketing.md` (lu par elles seules).
- La tâche `syna.angles` (`worker/handlers.ts`, et sa place dans `TACHES_EN_DIFFERE`), `anglesQuote`, `MIN_QUOTES`, l'écoute du
  web des angles (la recherche d'avant et sa consigne « préparer des angles marketing » dans `web-search.ts`, si la marque ne
  s'en sert plus).
- Dans `tools/angles.ts` : les branches d'avant (`toCreate`, `readyResult`, `anglesDoubtHint`, la réserve). Dans
  `journey.ts` : l'ancien `anglesStepContext`. Dans `prompt.ts` : la ligne des angles d'avant (remplacée dans le texte même).
- `src/components/studio/angle-cards.tsx` : les cartes d'avant (`AngleCardsAvant`, rôles et couleurs) ; le texte de
  l'écran « Angles » (« un sûr, un d'émotion, un audacieux »).
- `clientTypesOf` : la réserve du juge (les types de clients viendront des trois stratégies).
- `tests/sina-etape4.test.ts` (l'ancienne chaîne) ; puis le réglage `sina.angles.v2` lui-même (la méthode devient la seule).
- À garder : les identifiants `sur`, `emotion`, `audacieux` (stratégies déjà enregistrées d'anciens projets).

## Ce qui n'est pas vérifié

- Aucun appel réel : la recherche par le modèle de la création avec l'outil de recherche (paramètres acceptés, durée,
  coût) ; la relecture toutes les 30 s à travers le relais ; la qualité du découpage et des deux vérifications.
- Le tarif du modèle de la création et celui de l'outil de recherche ne sont pas dans les tarifs par défaut : ils se
  saisissent et se confirment dans l'administration avant l'essai.
- L'écran des trois cartes n'a pas été regardé dans un navigateur.
- Le site et les publications sans angle : les portes sont ouvertes et le plan des publications le dit, mais aucune
  création de site ni de plan n'a tourné de bout en bout sans angle.
