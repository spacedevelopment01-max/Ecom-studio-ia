# La gestion, les rendez-vous, les demandes, le compte

22 décembre 2026. Branche `claude/studio-gestion`. Aucun appel payant, rien mis en ligne, aucune fusion.

**En bref.** Le parcours complet se joue dans le vrai écran : une demande reçue devient un client et un devis en un geste, le devis donne un acompte, puis une facture finale, un avoir, des paiements, un PDF et un fichier électronique. Tout métier de services peut maintenant prendre des rendez-vous, même avec un site monté par SINA. Le compte dit clairement ce qui se passe quand un paiement est refusé, quand le budget est épuisé et quand le paiement n'est pas ouvert.

## Gestion

| Ce qu'on peut faire | État |
|---|---|
| Recevoir une demande, y répondre | marchait déjà ; textes remis en « vous », alerte rouge trompeuse retirée |
| Demande → fiche client, demande → devis | **ajouté** ; une même demande ne fait jamais deux devis |
| Créer, corriger, effacer un client | marchait déjà ; écran plus simple, accord pour les offres détaillé (moyen, date) |
| Devis : lignes, remises, plusieurs taux de TVA, sans TVA, acompte demandé | **réparé** : sans TVA, plus aucune TVA à l'écran ni sur le papier |
| Faire accepter (accord noté ou signature en ligne) | marchait déjà ; copie du devis signé à télécharger **ajoutée** |
| Acompte, puis facture finale qui le déduit | **ajouté** |
| Avoir en totalité ou en partie, même après un paiement | **réparé** (seulement en totalité avant) |
| Paiement en plusieurs fois, correction, remboursement, relance prête à envoyer | **ajouté** ou complété |
| Numéros à la suite ; facture émise jamais modifiable, mentions comprises | **réparé** : les mentions étaient réécrites à chaque affichage |
| PDF | **réparé** : un vrai PDF, à la place de l'impression du navigateur |
| Fichier électronique au format légal (Factur-X), dans le PDF et à part | **ajouté** ; l'écran dit que le Studio ne le transmet pas |
| Pour le comptable : tableau des factures, registre des paiements, tout télécharger | **ajouté** ; reste ouvert sans abonnement |
| Marges | calcul juste ; mots simplifiés, cotisations de la micro-entreprise, article et prix repris du catalogue ; plus de résultat flatteur tant qu'aucun coût n'est donné |

Totaux recalculés à la main sur la facture de l'électricien : 780,00 + (6 × 45,50 − 10 %) = 1 025,70 € à 10 %, et 1,5 × 55,00 = 82,50 € à 20 %. TVA 102,57 + 16,50. Total 1 227,27 €. Acompte de 30 % : 368,18 €. Reste : 859,09 €. Le PDF dit la même chose.

Joué au clic, double clic compris : devis accepté, facture d'acompte F-000004 (368,18 €), facture finale F-000005 (859,09 €), paiement noté, avoir ouvert. Aucun doublon, aucun numéro sauté.

## Rendez-vous

| Ce qu'on peut faire | État |
|---|---|
| L'onglet se montre à qui en a l'usage | **réparé** : il apparaissait pour toutes les boutiques ; un artisan sur devis l'ouvre depuis Gestion › Demandes |
| Prendre des rendez-vous avec n'importe quel site de services | **ajouté** : un agenda tenu par le Studio et une page de réservation publique ; un bouton « Prendre rendez-vous » se pose dans le bas du site monté par SINA |
| Prestations, durées, horaires, fermetures, personnes | marchait pour trois thèmes ; ouvert à tous, sans les rubriques propres à un salon |
| Un visiteur réserve, déplace, annule, l'ajoute à son agenda | **ajouté** pour les autres sites ; à moins de 24 heures, la page dit d'appeler |
| Deux réservations au même moment | une seule passe (vérifié, chevauchements compris) |
| Noter un client au téléphone, sans e-mail | **ajouté** |
| Rappel la veille | **ajouté** : un seul par rendez-vous, entre 9 h et 20 h |
| Prévenir | **ajouté** : le client par e-mail si le professionnel change le rendez-vous, le professionnel dans son Studio si c'est le client (agenda et salon) |

## Mon compte

| Ce qu'on peut faire | État |
|---|---|
| Voir ses abonnements, son budget en %, ses recharges | marchait déjà |
| Paiement refusé | **ajouté** : ce qui se passe, et « Changer ma carte » |
| Budget épuisé | **ajouté** dans la fenêtre : la date de reprise, ou la recharge |
| Paiement pas encore ouvert | **réparé** : les boutons qui paient sont éteints et disent pourquoi |
| Factures du Studio | **réparé** : date, numéro et montant, à la place d'un code |
| Supprimer un projet | **réparé** : son abonnement continuait d'être facturé. Il s'arrête maintenant à la fin de la période payée ; si l'arrêt n'est pas confirmé, le projet n'est pas supprimé. Les factures se téléchargent avant |
| Résilier, annuler un appel | la fenêtre du navigateur est remplacée par une vraie explication |
| « Gérer » qui faisait planter la page sur un abonnement écrit à l'ancienne | **réparé** |
| Mot de passe, données personnelles, assistance, appel de départ | marchait déjà |

Les six prix (69, 99, 169 € par mois ; 690, 990, 1 690 € par an), le changement de forfait, la recharge, le refus de carte et la résiliation sont vérifiés par essais automatiques avec un service de paiement simulé.

## Relié

- Un prix changé au catalogue vaut pour les prochains devis et se signale dans les marges ; une facture émise ne bouge pas (essai automatique).
- Un rendez-vous pris par un visiteur remplit la fiche client.
- Ouvrir l'agenda donne son adresse à l'activité et au site ; le fermer la retire.

## Les règles

Écarts traités : 1, 5 (devis), 6, 7, 8 (premier temps), 9 (registre protégé, jamais d'attestation), 16, 17, 20, 21, 22, 24, 32, 33, 34, 37.

## SINA

Elle répond déjà, sans frais, à « Quelle est ma marge ? » et « Combien me reste-t-il à encaisser ? ». Elle règle, ouvre, déplace et annule les rendez-vous, y compris dans le nouvel agenda. **Gestes qui manquent** : préparer un devis, noter un paiement, écrire une relance à partir d'une phrase.

## Ce qui n'est pas vérifié

- Le fichier électronique respecte la structure officielle (cinq exemples contrôlés). Les règles de calcul officielles et la norme d'archivage du PDF n'ont **pas** été contrôlées par un outil indépendant : son lancement a été refusé dans cet environnement. Quelques codes propres à la France sont écrits de mémoire, à confirmer avec une plateforme.
- Aucun vrai paiement ni vrai e-mail n'est parti. « Changer ma carte » demande que la page client soit activée chez Stripe.
- Le bouton « Prendre rendez-vous » est vérifié sur le rendu du site monté par SINA, pas sur un site publié.
- La page de réservation publique est en français seulement.
- Dans les thèmes cabinet et restaurant, le professionnel n'a pas de notification dans son Studio quand le client change sa réservation.

## Les contrôles

Sur la branche réunie (`7dc1af919` plus ce travail) : aucun défaut de type, 133 essais du domaine réussis. Série complète : 7 338 réussis, 17 échecs. Les 17 mêmes échouent sans ce travail ; ils viennent de la réunion des autres parties (réalisations, carte, atelier, notices, plateformes, deux épreuves du banc…). Je n'y ai pas touché. Les captures et le parcours au clic ont été faits juste avant cette réunion.

## Fichiers partagés touchés

`studio-nav.ts` (qui voit « Rendez-vous », phrase de la Gestion), `strategy-status.tsx` (bandeau retiré de Gestion et Rendez-vous), `mail.ts` (pièces jointes), `worker/index.ts` (rappel de la veille), `custom-theme/render.ts` et `install.ts` (lien de réservation). Essais mis à jour parce que la demande change la règle ou l'écran : `contenus-api`, `syna-lot1-shell`, `suivi-devis`, `syna301-rendez-vous-mobile`.

## Captures

Dans `docs/studio/onglets/gestion/` : avant et après de la Gestion (1, 2) et des Rendez-vous (3), réservation d'un visiteur (4), demande reçue (5), facture réglée (6), marges (7), paiement refusé (8), suppression d'un projet (9), facture en PDF (10).

## À lui dire

1. Le Studio prépare la facture électronique mais ne l'envoie pas : chaque client doit choisir une plateforme agréée, obligatoire pour recevoir depuis septembre 2026.
2. Un client qui facture la TVA à des particuliers doit garder un logiciel de caisse avec attestation : le Studio n'en délivre pas et le dit.
3. Avant ce travail, supprimer un projet ne coupait pas son abonnement.
4. Les rappels et confirmations ne partent que si l'envoi d'e-mails est réglé dans le Studio en ligne.
5. Chez Stripe, activer la page où le client change sa carte.
6. Faire relire les mentions par un comptable avant l'ouverture aux clients.
