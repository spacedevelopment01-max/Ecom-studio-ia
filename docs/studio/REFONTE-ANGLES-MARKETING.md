# Refonte de la compréhension du produit, de la recherche et des angles marketing de SINA

Cahier des charges écrit par le propriétaire le 28 novembre 2026, après l'essai des angles de Havane (« les angles sont
nul à chier »). Recopié mot pour mot ci-dessous. Il passe avant les règles plus anciennes sur les angles (notamment
« un sûr, un d'émotion, un audacieux » et « un produit vedette différent par angle »), qui seront mises à jour dans
CLAUDE.md et les épreuves scellées avec son accord écrit.

Leçons de l'échange qui a précédé (mêmes jour, ses mots) :
- « L'angle marketing cadeau j'en veux plus du tout c'est la solution de facilité. »
- Le produit, c'est ce que vend la marque ; les clientèles cherchent toutes ce même produit.
- Les prix doivent correspondre à la clientèle (« Est ce des prix conventionnelle pour des personnes au SMIC ? ») ; mais
  « c'est pas parce que tu es riche que tu achète que des sacs à 8000€ ».
- Pour qui sont les produits (femme, homme, les deux) se demande avant.

---

## Le cahier des charges (texte du propriétaire)

1. Objectif général

Nous rencontrons actuellement le même problème avec les angles marketing que celui rencontré précédemment avec les logos : les modèles respectent les instructions, mais les résultats manquent de compréhension, de profondeur, de pertinence et de créativité commerciale.

Nous devons transformer SINA en véritable stratège marketing capable de comprendre un produit, d'étudier son marché et d'identifier les raisons profondes pour lesquelles différentes clientèles souhaitent l'acheter.

Le problème ne doit pas être traité uniquement en ajoutant de nouvelles instructions aux prompts existants.

Il faut analyser et corriger l'ensemble de la chaîne de compréhension et de recherche.

2. Audit préalable du moteur actuel

Analyse notamment :

- src/lib/ai/web-search.ts
- src/lib/syna-agent/angles-chain.ts
- src/lib/syna-agent/angles-prompts.ts
- src/lib/syna-agent/angles-knowledge.ts
- src/lib/syna-agent/angles.ts
- src/lib/syna-agent/brand-prompts.ts
- src/lib/syna-agent/brand-chain.ts
- Les modules de connaissance produit, de mémoire et de catalogue.
- Les moteurs marketing utilisés par les sites, les publicités et les publications sociales.

Identifie précisément les modèles réellement utilisés, leurs niveaux de raisonnement, les requêtes API, les prompts, les informations transmises et les éventuelles pertes de données entre les étapes.

Nous avons notamment identifié :

- Une recherche web configurée avec search_context_size low.
- Un niveau de raisonnement low demandé au routeur pendant la recherche.
- Un plafond de huit appels de recherche.
- Une exclusion systématique des marketplaces.
- Une étude de marché réutilisée lorsque huit paroles d'acheteurs sont disponibles.
- Des catégories d'angles imposées : sûr, émotion et audacieux.
- Un système de sélection fondé sur des notes attribuées par une IA.

Ne suppose pas que tous ces éléments constituent des erreurs. Vérifie leur impact réel et conserve les mécanismes qui fonctionnent.

3. Créer une véritable Product Intelligence

Avant toute recherche marketing, SINA doit construire un dossier complet de connaissance du produit ou de la prestation.

Elle doit exploiter les données disponibles :

- Informations données par le client.
- Photographies et vidéos.
- Fiches produits.
- Pages fournisseurs.
- Liens Internet.
- Documentation technique.
- Variantes et caractéristiques.
- Démonstrations d'utilisation.
- Mémoire du projet.

Si le client fournit une photographie, SINA doit réellement analyser son contenu, plutôt que se limiter au nom du fichier ou à une description générique.

Si le client fournit un lien produit, SINA doit tenter de consulter la véritable fiche produit et identifier le modèle exact.

Si elle ne peut pas accéder à la page, elle doit le signaler.

Le dossier produit doit distinguer :

- Les caractéristiques confirmées.
- Les observations visuelles.
- Les informations provenant de sources externes.
- Les bénéfices raisonnablement déductibles.
- Les hypothèses.
- Les informations inconnues ou contradictoires.

SINA doit comprendre le fonctionnement, les situations d'utilisation, les bénéfices réels, les limites et les alternatives au produit.

Elle ne doit jamais attribuer au produit du client une caractéristique uniquement observée chez un concurrent.

Pour chaque fait important, conserve son origine et son statut de validation.

4. Corriger la recherche Internet

Utilise la Responses API OpenAI avec l'outil web_search et un modèle de raisonnement adapté.

GPT 6.2 Astra constitue le candidat prioritaire pour les recherches approfondies.

Teste une configuration avec reasoning effort high, search_context_size high, external_web_access true, tool_choice required et include web_search_call.action.sources.

Vérifie la compatibilité effective de chaque paramètre avec le modèle et la version de l'API utilisée.

Le nombre d'appels doit être configurable, estimé et limité par un budget.

La recherche ne doit pas être considérée comme réussie simplement parce que le modèle retourne des liens.

Enregistre les recherches réellement effectuées, les pages ouvertes, les citations, les sources rejetées et les éventuels problèmes d'accès.

Vérifie les citations et les extraits importants dans les pages accessibles.

Un lien existant ne prouve pas que toutes les affirmations qui lui sont associées sont exactes.

5. Construire une recherche marketing adaptative

SINA doit déterminer elle-même les recherches nécessaires à partir du produit étudié.

Elle doit notamment rechercher :

- Le produit exact et ses particularités.
- Ses différentes utilisations.
- Les problèmes qu'il résout.
- Les personnes qui rencontrent ces problèmes.
- Les raisons d'achat.
- Les frustrations des consommateurs.
- Les objections et les freins.
- Les avis positifs et négatifs.
- Les produits concurrents.
- Les solutions alternatives.
- Les promesses publicitaires existantes.
- Les tendances du marché.
- Les expressions réellement utilisées par les consommateurs.

Ne limite pas toutes les recherches à la France lorsque des sources internationales peuvent apporter des informations intéressantes.

Cherche dans plusieurs langues lorsque cela est pertinent, puis distingue les observations du marché français de celles des marchés étrangers.

Autorise les marketplaces pour les recherches d'avis, de caractéristiques et d'usages, sans les traiter automatiquement comme des concurrents de marque.

Exploite les forums, Reddit, les sites spécialisés, les avis, les commentaires publics et les pages concurrentes accessibles.

Respecte les restrictions d'accès aux plateformes.

Ne fabrique jamais de données issues de TikTok, Meta, Amazon ou d'autres plateformes lorsque celles-ci ne sont pas accessibles.

6. Créer une véritable Voice of Customer

Ne te contente pas de sélectionner huit ou dix citations de consommateurs.

Cherche à comprendre les comportements d'achat.

Pour chaque observation intéressante, identifie :

- La situation vécue.
- Le problème concret.
- La frustration.
- La solution actuellement utilisée.
- L'événement qui déclenche la recherche d'une nouvelle solution.
- Le résultat recherché.
- L'émotion associée.
- L'objection éventuelle.
- La source originale.

Regroupe les observations similaires.

Distingue les motivations récurrentes des témoignages isolés.

Ne transforme pas le nombre de commentaires trouvés en une estimation de la taille du marché.

Conserve les avis négatifs et les éléments qui contredisent les hypothèses marketing.

Les paroles des consommateurs doivent rester authentiques. Une reformulation ou une traduction doit être identifiée comme telle.

7. Identifier les véritables clientèles

Utilise notamment les principes de Jobs to Be Done.

Ne construis pas uniquement des personas selon l'âge, le sexe ou la catégorie socioprofessionnelle.

Cherche les situations qui amènent différentes personnes à vouloir acheter le même produit.

Pour chaque clientèle potentielle, détermine :

- Qui elle est.
- Dans quelle situation elle utilise le produit.
- Quel problème elle rencontre.
- Pourquoi ce problème est important.
- Quelle solution elle utilise actuellement.
- Pourquoi cette solution ne lui convient plus.
- Ce qu'elle souhaite réellement obtenir.
- Ce qu'elle ressent avant l'achat.
- Ce qu'elle espère ressentir après.
- Les raisons qui pourraient l'empêcher d'acheter.

Une même personne peut avoir plusieurs motivations d'achat selon les circonstances.

Ne crée pas de fausses clientèles pour respecter un nombre prédéfini.

8. Comprendre ce qu'est un angle marketing

Un angle marketing n'est pas un slogan.

Ce n'est pas non plus une simple caractéristique produit, une émotion générique ou une catégorie publicitaire.

Un angle marketing est une manière spécifique de rendre un produit désirable auprès d'une clientèle confrontée à une situation, un besoin, un problème ou une aspiration particulière.

Exemple :

Mauvais angle : le confort d'un harnais pour chien.

Meilleur angle : les propriétaires dont le chien se cache dès qu'ils sortent son harnais et qui souhaitent retrouver une préparation de promenade plus sereine.

Ce deuxième angle n'est exploitable que si le produit possède réellement des caractéristiques adaptées à cette situation.

SINA doit toujours relier la motivation d'achat à un mécanisme ou à un bénéfice crédible du produit.

9. Exploration des angles marketing

Supprime l'obligation de classer toutes les propositions en sûr, émotion et audacieux.

Ces catégories peuvent rester des indications de ton, mais ne doivent plus déterminer les opportunités marketing.

Explore jusqu'à huit à douze angles distincts lorsque la recherche le permet.

Ne rédige pas immédiatement les slogans.

Commence par identifier les opportunités commerciales.

Compare ensuite les angles selon :

- La pertinence pour le produit.
- L'importance du problème.
- La précision de la clientèle.
- La crédibilité du bénéfice.
- La qualité des preuves disponibles.
- La différenciation par rapport aux concurrents.
- La possibilité de cibler cette clientèle.
- Le potentiel de démonstration visuelle.
- La faisabilité publicitaire.

Retire les angles génériques, interchangeables ou fondés sur des caractéristiques inexistantes.

N'impose pas douze angles si seulement quatre opportunités sérieuses ont été identifiées.

10. Structure de chaque angle

Chaque angle présenté doit contenir :

1. Nom de l'angle.
2. Clientèle précise.
3. Situation vécue.
4. Problème ou aspiration.
5. Motivation profonde.
6. Solution actuellement utilisée.
7. Raison de choisir le produit.
8. Caractéristique ou mécanisme qui justifie cette promesse.
9. Bénéfice fonctionnel.
10. Bénéfice émotionnel ou social.
11. Objections principales.
12. Preuves disponibles et informations à confirmer.
13. Sources pertinentes.
14. Accroche commerciale.
15. Exemple de titre pour le site.
16. Exemple de publicité.
17. Concept visuel de démonstration.
18. Hypothèse de test marketing.

Les éléments stratégiques doivent rester distincts de leur rédaction publicitaire.

11. Copywriting

La rédaction publicitaire intervient après la validation stratégique.

Le copywriting doit parler au consommateur de sa situation et du changement qu'il recherche.

Évite les formulations génériques comme :

- Révolutionnez votre quotidien.
- Alliez confort et performance.
- Redécouvrez la liberté.
- Une expérience unique.
- Pensé pour vous.

Ces formulations ne doivent être utilisées que si leur contexte leur donne une véritable force.

Privilégie des situations précises, des tensions reconnaissables et des bénéfices concrets.

Une accroche doit donner envie de poursuivre la lecture, tout en restant compréhensible et honnête.

Ne confonds pas émotion et poésie.

Ne fabrique pas de résultats, de témoignages, de garanties, de certifications ou de caractéristiques.

12. Analyse concurrentielle et publicitaire

Étudie les concurrents directs et indirects.

Pour chaque concurrent pertinent, identifie :

- Le produit exact.
- La clientèle visée.
- Le positionnement.
- Le prix lorsqu'il est accessible.
- La promesse principale.
- Les arguments commerciaux.
- Les preuves présentées.
- Les objections traitées.
- Les angles publicitaires observés.

Lorsque les données sont accessibles, exploite Meta Ads Library, TikTok Creative Center et Google Trends.

Ne considère pas automatiquement une publicité active ou ancienne comme une publicité rentable.

Ne déduis jamais des ventes, un chiffre d'affaires, un ROAS ou un taux de conversion lorsque ces données ne sont pas disponibles.

Cherche des opportunités encore peu exploitées sans affirmer qu'aucun concurrent ne les utilise si la recherche ne le démontre pas.

13. Contrôle qualité stratégique

Ne valide pas un angle uniquement parce qu'un modèle lui attribue une note de 8 sur 10.

Vérifie la cohérence de ses preuves, de ses caractéristiques et de sa promesse.

Compare les angles entre eux.

Un angle est insuffisant si :

- Il pourrait convenir à presque n'importe quel produit.
- Sa clientèle n'est pas identifiable.
- Le problème est artificiel.
- Le bénéfice ne correspond pas au produit.
- Les sources ne soutiennent pas l'interprétation.
- Il repose sur une caractéristique inventée.
- Il ne diffère des autres angles que par son slogan.

Pendant la calibration, conserve une validation humaine des propositions.

Distingue les angles fondés sur des observations solides des hypothèses qui restent à tester.

Les véritables performances marketing ne pourront être validées qu'avec des données de campagne, de conversion et de vente.

14. Construire une mémoire marketing commune

Le dossier produit, les recherches, les observations des consommateurs et les angles doivent alimenter une base de connaissances commune à SINA.

Les moteurs de création de sites, de fiches produits, de publicités, de publications sociales, de vidéos, d'emails et de SEO doivent utiliser ces informations.

Ne recommence pas systématiquement les mêmes recherches à chaque génération.

Prévois une actualisation lorsque le produit, ses caractéristiques, le marché ou les informations du client changent.

Vérifie la couverture et la pertinence des recherches existantes avant de les réutiliser.

Ne considère jamais qu'une étude est suffisante uniquement parce qu'elle contient un nombre minimal d'avis.

15. Premier banc d'essai : Poppy

Nous allons utiliser Poppy, une marque de harnais, laisses et colliers pour chiens.

Pour isoler correctement les motivations d'achat, concentre-toi d'abord sur un seul produit : le harnais pour chien.

Comme Poppy est une marque de test, n'invente aucune caractéristique technique qui n'a pas été fournie.

Étudie le marché réel des harnais et les différents types de produits existants.

Construis un premier dossier de connaissance produit.

Identifie les caractéristiques inconnues qui empêchent de sélectionner certains angles.

Effectue ensuite une véritable recherche sur les motivations des consommateurs, les problèmes rencontrés, les usages, les avis et les concurrents.

Présente les sources, les découvertes, les clientèles identifiées et les opportunités marketing.

Propose jusqu'à dix angles potentiels, puis recommande les trois plus pertinents en expliquant les raisons de cette sélection.

Les angles nécessitant une caractéristique technique inconnue doivent rester conditionnels.

Ne te limite pas aux motivations génériques de confort, de sécurité et de complicité.

Je veux découvrir des situations d'achat précises auxquelles je n'aurais pas nécessairement pensé.

16. Comparatif technique

Conserve le moteur actuel comme référence A.

Développe le nouveau processus dans un environnement indépendant comme référence B.

Les deux doivent travailler sur les mêmes informations produit.

Compare :

- La compréhension du produit.
- La pertinence des recherches.
- La qualité des sources.
- La découverte de motivations spécifiques.
- La diversité des clientèles.
- La force commerciale des angles.
- Les erreurs et inventions.
- Le coût total.
- La durée.

Enregistre les requêtes API exactes, les modèles utilisés, les recherches effectuées et les résultats de chaque étape.

Estime les dépenses avant les appels payants.

Ne déploie rien en production avant validation humaine.

17. Intégration définitive

Une fois la méthode validée sur Poppy, teste-la sur différents produits et une entreprise de services.

Prépare une architecture indépendante et activable par configuration.

Réutilise les mécanismes existants de gestion des coûts, de sécurité, de traçabilité, de mémoire et de validation lorsqu'ils sont fiables.

Recalcule les plafonds de dépenses en fonction des nouvelles recherches.

Respecte l'objectif économique du Studio de maintenir les dépenses IA sous 40 % du montant HT des abonnements.

Ne casse aucune fonctionnalité existante.

L'objectif final n'est pas de produire une étude marketing qui paraît intelligente, mais de découvrir de véritables raisons d'achat permettant aux entrepreneurs de mieux vendre leurs produits et services.
