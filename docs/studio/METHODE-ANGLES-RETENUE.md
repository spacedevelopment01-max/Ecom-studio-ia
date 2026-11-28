# Les angles marketing de SINA : la méthode retenue (28 novembre 2026)

Accord du propriétaire, après les essais Havane et Fil d'Or : « Parfait donc incorpore cette façon de faire dans sina ».
Cahier des charges d'origine : `docs/studio/REFONTE-ANGLES-MARKETING.md`. Preuves : `docs/studio/banc-angles-poppy/`,
`docs/studio/banc-angles-havane/`, `docs/studio/banc-angles-fil-dor/` (requêtes exactes, réponses brutes, coûts, vérifications).

## La définition (mots du propriétaire)

« Un angle marketing est une stratégie permettant de rendre une marque et son offre désirables auprès d'une typologie de
clientèle précise, en s'appuyant sur ses envies, ses besoins, ses émotions, ses aspirations, ses frustrations et ses
motivations d'achat. Les différents angles doivent chercher à séduire des clientèles différentes avec la même marque et
la même offre commerciale. » Pour une entreprise monoproduit, la réflexion porte sur son produit ; multiproduit, sur toute
la marque ; services, sur son activité et ses prestations. Jamais un angle par produit. Le client choisit un angle et
toute sa marque se construit autour.

## Les quatre étapes, dans cet ordre

1. **La recherche (OpenAI).** Responses API, `gpt-6.2-sol` (décision du propriétaire du 28 novembre : « La recherche par sol pas par astra » ; les essais Poppy, Havane et Fil d'Or avaient été faits avec Astra : la recherche par Sol reste à prouver à l'essai réel), `reasoning.effort: high`, outil `web_search` avec
   `search_context_size: high` et `external_web_access: true`, `tool_choice: required`,
   `include: ["web_search_call.action.sources"]`, `max_tool_calls: 16`, `max_output_tokens: 16000`.
   Envoi en arrière-plan (`background: true`, donc `store: true`) puis relecture toutes les 30 s : le relais réseau coupe
   toute connexion de plus de 5 minutes. La demande ne part qu'une fois ; jamais renvoyée. Consigne : la demande libre du
   propriétaire (voir `banc-angles-havane/H1-consigne-recherche.txt`), avec la fiche du client (nom, offre, prix, faits
   donnés, ses mots sur sa clientèle) et rien d'autre. Mesuré avec Astra : 1,12 € à 1,36 €, 4 à 6 minutes ; avec Sol, à mesurer.
2. **La vérification documentaire (à part).** Chaque chiffre (date, population, pays), prix et citation utile relu sur sa
   page par un autre que celui qui a cherché. Verdicts : confirmé, partiel, absent, non vérifiable, faux. Un prix non
   retrouvé est « non confirmé » ; une anecdote reste qualitative ; une source étrangère ne prouve pas le comportement
   français. Reddit et Etsy refusent la lecture automatique. Exemples : `*/verification-complete.md`.
3. **La création (OpenAI Sol, libre).** `gpt-6.2-sol`, `reasoning.effort: max`, `max_output_tokens: 32000`, arrière-plan.
   Consigne : la demande créative du propriétaire MOT POUR MOT (`banc-angles-havane/H5-consigne-creative.txt`, partie
   avant « CE QUE L'ON SAIT »), puis les faits du client, puis l'étude et sa vérification. **Aucune règle de plus** : les
   essais ont montré qu'empiler les consignes rend le modèle prudent et scolaire. Mesuré : 0,13 € à 0,15 €, 4 à 5 minutes.
4. **La vérification après coup (à part).** Un autre modèle que Sol compare chaque stratégie aux faits et à l'étude, et
   note les conditions SANS réécrire les accroches. Il contrôle : aucun angle cadeau ; aucun ordre au lecteur ; aucune
   caractéristique inventée ; aucune promesse sans preuve (sinon : la condition est écrite) ; aucun double sens (exemple
   relevé : « Les jours qui restent ») ; aucune personne dans une image sans photo du client ou accord écrit ; aucun faux
   témoignage (prénoms, voix, citations écrits par la marque = scène jouée annoncée comme telle) ; clientèle mixte quand
   la marque l'est. Exemples : `banc-angles-havane/H5-creatif-sol/verification.md`, `banc-angles-fil-dor/F2-creatif-sol/verification.md`.

## Ce que voit le client

- **Avant tout** : SINA lui explique en mots simples ce qu'est un angle marketing (la définition ci-dessus, avec son
  activité à lui, jamais un exemple tiré d'un projet d'essai) et lui laisse le choix : faire ses trois angles (prix
  annoncé en pourcentage de son budget d'IA) ou ne pas en faire. Demande du propriétaire : « je veux aussi que le client
  puisse choisir de ne pas choisir d'angle marketing avant même de les faire et bien-sûr leur expliquer ce que veux dire
  angle marketing pour faire leur choix ».
- **S'il en fait** : les trois stratégies globales seulement (clientèle, psychologie et motivation, pourquoi cette marque,
  émotion, positionnement, signature, accroche, un exemple de campagne), avec les conditions de la vérification. Pas trois
  communications complètes.
- **Une fois son angle choisi** : toute la communication est développée autour de lui (site, textes, publications,
  publicités, direction photo, e-mails). L'étude et les angles sont gardés et réutilisés par toutes les étapes ; on ne
  refait pas la recherche.
- **S'il n'en fait pas** : SINA continue avec sa marque seule ; il peut demander ses angles plus tard.
