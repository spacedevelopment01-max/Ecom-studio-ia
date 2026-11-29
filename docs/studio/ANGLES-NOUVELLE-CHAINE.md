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

## Le site et les publications sans angle

- L'étape des angles est « passée » : l'activité, le site (création par SINA et thème du Studio) et les publications
  avancent ; aucun angle actif n'est exigé.
- **Le site** : ses textes s'écrivent sur sa marque et sa fiche, sans clientèle visée ni accroche d'angle (aucune stratégie
  active n'est donnée aux textes).
- **Les publications** : le plan reçoit « PAS D'ANGLE MARKETING (choix du client) » ; les trois groupes parlent de sa marque
  et de son offre, sans viser une clientèle ; aucune stratégie d'angle n'est posée sur les publications créées.
- Il peut demander ses angles plus tard : la carte annonce le prix, puis tout se construit autour de celui qu'il choisit.
- **Pas encore traité** : les publicités sans angle (elles partent d'un type de client par angle) ; les anciennes maquettes
  (`mockup-code`, anciens projets seulement) exigent toujours un angle.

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
