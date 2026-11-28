# Les angles marketing de SINA : la méthode retenue (28 novembre 2026)

Accord du propriétaire, après les essais des angles du 28 novembre 2026 : « Parfait donc incorpore cette façon de faire
dans sina ». Puis sa correction du même jour : « La recherche par sol pas par astra » (la recherche se fait avec le modèle
de la création). Les preuves (requêtes exactes, réponses brutes, coûts, vérifications) sont sur la branche du chef
d'orchestre, dans `docs/studio/banc-angles-*`. Les deux demandes du propriétaire, mot pour mot, lues par le code :
`docs/sina-savoir/angles-demandes-du-proprietaire.md`. Ce qui est construit : `docs/studio/ANGLES-NOUVELLE-CHAINE.md`.

## La définition (mots du propriétaire)

« Un angle marketing est une stratégie permettant de rendre une marque et son offre désirables auprès d'une typologie de
clientèle précise, en s'appuyant sur ses envies, ses besoins, ses émotions, ses aspirations, ses frustrations et ses
motivations d'achat. Les différents angles doivent chercher à séduire des clientèles différentes avec la même marque et
la même offre commerciale. » Pour une entreprise monoproduit, la réflexion porte sur son produit ; multiproduit, sur toute
la marque ; services, sur son activité et ses prestations. Jamais un angle par produit. Le client choisit un angle et
toute sa marque se construit autour.

## Les quatre étapes, dans cet ordre

1. **La recherche (OpenAI, réglage figé).** Responses API, le modèle de la création, réflexion haute, outil de recherche
   web avec le contexte de recherche haut et l'accès au web réel, outil obligatoire, sources rendues, 16 recherches au
   plus, 16 000 jetons de sortie au plus. Envoi en arrière-plan puis relecture toutes les 30 s (le relais réseau coupe
   toute connexion de plus de 5 minutes). La demande ne part qu'une fois ; jamais renvoyée. Consigne : la fiche du client
   (nom, offre, prix, faits donnés, ses mots sur sa clientèle) puis la demande libre du propriétaire, et rien d'autre.
   Mesuré avec l'autre modèle : 1,12 € à 1,36 €, 4 à 6 minutes ; avec le modèle de la création : jamais essayé, estimé.
2. **La vérification documentaire (à part).** Chaque chiffre (date, population, pays), prix et citation utile relu sur sa
   page par un autre que celui qui a cherché. Verdicts : confirmé, partiel, absent, non vérifiable, faux. Reddit et Etsy
   refusent la lecture automatique.
3. **La création (OpenAI, libre).** Réflexion maximale, 32 000 jetons de sortie, arrière-plan. Consigne : la demande
   créative du propriétaire MOT POUR MOT, puis les faits du client, puis l'étude et sa vérification. **Aucune règle de
   plus** : les essais ont montré qu'empiler les consignes rend le modèle prudent et scolaire. Mesuré : 0,13 € à 0,15 €.
4. **La vérification après coup (à part).** Un autre modèle que celui de la création note les conditions SANS réécrire
   les accroches : aucun angle cadeau ; aucun ordre au lecteur ; aucune caractéristique inventée ; aucune promesse sans
   preuve (sinon la condition est écrite) ; aucun double sens ; aucune personne dans une image sans photo du client ou
   accord écrit ; aucun faux témoignage ; clientèle mixte quand la marque l'est.

## Ce que voit le client

- **Avant tout** : SINA lui explique en mots simples ce qu'est un angle marketing (la définition, avec son activité à lui,
  jamais un exemple tiré d'un projet d'essai) et lui laisse le choix : faire ses trois angles (prix annoncé en
  pourcentage de son budget d'IA) ou ne pas en faire. Demande du propriétaire : « je veux aussi que le client puisse
  choisir de ne pas choisir d'angle marketing avant même de les faire et bien-sûr leur expliquer ce que veux dire angle
  marketing pour faire leur choix ».
- **S'il en fait** : les trois stratégies globales seulement (clientèle, psychologie et motivation, pourquoi cette marque,
  émotion, positionnement, signature, accroche, un exemple de campagne), avec les conditions de la vérification.
- **Une fois son angle choisi** : toute la communication est développée autour de lui. L'étude et les angles sont gardés
  et réutilisés par toutes les étapes ; on ne refait pas la recherche.
- **S'il n'en fait pas** : SINA continue avec sa marque seule ; il peut demander ses angles plus tard.
