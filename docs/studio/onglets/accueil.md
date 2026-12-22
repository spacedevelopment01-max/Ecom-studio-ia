# L'accueil, le tableau de bord, la navigation, l'administration et les pages publiques

22 décembre 2026, branche `claude/studio-accueil`. Tout a été joué dans le Studio d'essai, avec des clients inventés, sur
ordinateur et sur téléphone, sans aucun appel payant à l'IA. Rien n'est allumé, rien n'est mis en ligne.

## L'état de chaque chose

| Où | Chose | État |
|---|---|---|
| Partout | En-tête sur une seule ligne, titre lisible, ordinateur et téléphone | Réparé |
| Partout | Menu entier à l'écran, sans défilement caché | Réparé |
| Partout | Bandeau « Choisir le logo » répété dans tous les onglets | Réparé : une ligne discrète, qui ne parle que de l'onglet ouvert |
| Partout | Encadré des angles (« 60 élément(s) conservé(s) à contrôler… ») | Réparé : il ne paraît que s'il y a un vrai geste à faire, dans l'onglet où il se fait ; la protection des envois reste |
| Partout | Recherche « Aller à… », tutoriels, « Personnaliser », changement de projet | Marchait déjà ; textes corrigés, « Personnaliser » et la langue rangés dans le menu « … » du téléphone |
| Partout | Notifications | Réparé : un clic ouvre le projet concerné |
| Partout | Suivi des tâches (« arrivera avec le lot 2 ») | Ajouté : en cours, historique, durée, raison d'un arrêt, annuler, relancer, voir le résultat |
| Partout | Page de panne en anglais | Réparé : en français, avec « Réessayer » |
| Mes projets | Ciel, liste, dix projets, nouveau client, visiteur | Marchait déjà ; sur téléphone, les boutons du ciel ne se touchent plus |
| Tableau de bord | Constellation, mémoire, étapes | Marchait déjà ; un projet fini replie ses étapes |
| Tableau de bord | Bande « Nouveau dans ton Studio : ton ciel… » | Réparé : montrée une seule fois par compte, quand le ciel a déjà une étape validée ; une croix la ferme |
| Tableau de bord | « Ta journée » | Réparé : prendre l'image, copier le texte, dire « C'est publié » |
| Tableau de bord | « Le point du mois » | Réparé : dates en mots, ce qui ne se compte pas est replié avec sa raison |
| Thèmes | « Les 30 thèmes » alors qu'il y en a 15 | Réparé : le vrai nombre |
| Démonstration (sans abonnement) | Toutes les parties | Marchait déjà |
| Inscription | Conditions citées, vouvoiement, écran « Ouvrez votre boîte e-mail », cas où les e-mails ne sont pas réglés | Réparé |
| Connexion, mot de passe oublié | Erreur claire, aide si les e-mails ne sont pas réglés | Marchait déjà |
| Conditions générales | « 0 visuel et 0 vidéo », packs vides, plateforme européenne fermée | Réparé : les vrais forfaits, la recharge, les liens pour partir |
| Pages publiques | « Résilier votre contrat » et « Renoncer au contrat ici » | Ajouté, sans connexion obligatoire, avec accusé daté |
| Confidentialité, cookies | Fournisseurs vraiment branchés, idée gardée trente minutes, choix d'affichage | Réparé |
| Administration | Mots techniques et anglais, états bruts | Réparé sur les écrans de tous les jours ; « Modèles et tarifs » et « Images & Vidéos » restent des écrans de réglage, denses |
| Administration | Allumer ou éteindre une fonction | Ajouté : onglet « Fonctions » |
| Administration | Résiliations et rétractations reçues | Ajouté dans « Abonnements », avec ce qui reste à faire |

## Les réparations en images

- L'en-tête et le menu, avant et après : `accueil/01-en-tete-et-menu-avant-apres.jpg`
- Le titre sur téléphone, avant et après : `accueil/02-telephone-titre-avant-apres.jpg`
- Le suivi des tâches : `accueil/03-suivi-des-taches.jpg`
- La journée et le point du mois : `accueil/04-journee-et-point-du-mois.jpg`
- L'administration des fonctions : `accueil/05-administration-fonctions.jpg`
- Résilier en ligne : `accueil/06-resilier.jpg`
- L'inscription : `accueil/07-inscription.jpg`
- L'assistante des sites : `accueil/08-assistante-des-sites.jpg`
- Le menu du téléphone : `accueil/09-menu-telephone.jpg`

## Les fonctions éteintes : prêtes ou non

Allumées seulement dans le Studio d'essai. « Prête » veut dire : essayée à l'écran ou par les essais automatiques, sans
défaut connu, sans coût d'IA. Les autres attendent un essai avec la vraie IA, donc un accord sur le prix.

| Fonction | Verdict |
|---|---|
| « Ta journée est prête » | Prête. Vue à l'écran, gestes essayés |
| Tri des demandes, contrôle des photos | Déjà allumés pour tous |
| Carnet de clients | Toujours là, dans Gestion ; son réglage ne sert à rien |
| Répondre par SMS ou WhatsApp | À essayer d'abord sur un vrai téléphone ; les essais automatiques passent |
| Signature des devis en ligne | Pas jugée ici : la conversation « Gestion » est en train de la reprendre |
| Le point du mois | Écran prêt ; le texte écrit par SINA reste à essayer avec la vraie IA |
| Assistante sur le site du client | Écran réécrit (bouton « Envoyer », réponse lisible, formulaire ouvert d'un geste) ; ses réponses restent à essayer avec la vraie IA |
| Fiche Google et réponses aux avis | Essais automatiques passés ; la réponse aux avis reste à essayer avec la vraie IA |
| Le bras droit (droit, impôts, comptes) | Essais automatiques passés ; à essayer avec la vraie IA avant tout client |
| Étapes 11 (calendrier) et 13 (rangement) | Sans IA, essais automatiques passés ; elles viennent après les étapes 9 et 10, à allumer avec elles |
| Étapes 9 (publications), 10 (publicités), 12 (blog) | Pas prêtes à être allumées pour tous : jamais réussies par SINA seule avec la vraie IA |

## Relié

- Une notification, une tâche finie ou une ligne de la journée ouvre l'endroit concerné.
- « C'est publié » met à jour le calendrier et le point du mois.
- Une résiliation d'un client connecté arrête le renouvellement au service de paiement, prévient l'administration et
  apparaît dans « Abonnements ».
- Une tâche de SINA qui n'a pas abouti propose d'en parler avec elle, la question déjà écrite.

## SINA : les gestes qui lui manquent

- Annuler, mettre en pause ou relancer une tâche depuis la conversation.
- Dire « c'est publié » à la place du client.
- Reprendre, d'un accord, les publications programmées créées avant le dernier angle : le Studio ne propose aucun écran pour
  confirmer qu'elles conviennent encore.
- Expliquer comment résilier et donner le lien.

## À lui dire

**À compléter par lui** (`src/lib/legal.ts`, rien n'a été inventé) : dénomination et forme juridique, adresse, SIREN,
numéro de TVA, directeur de la publication, hébergeur, e-mail, téléphone, médiateur de la consommation ; aussi l'encadré
officiel des garanties et ce que devient une recharge non utilisée à la fin d'un abonnement. Un juriste doit relire les
conditions générales, la résiliation et la rétractation.

**Changements visibles** : le bandeau « Prochaine étape » est devenu une ligne ; deux liens légaux de plus en bas des
pages publiques ; sur téléphone, la langue et « Personnaliser » sont dans le menu « … ». La page d'accueil, la galaxie et
les prix n'ont pas changé.

**Ce qui dépend d'un réglage du Studio en ligne** : sans l'envoi d'e-mails, personne ne peut créer de compte, et l'accusé
de réception d'une résiliation doit être envoyé à la main.

**Le remboursement d'une rétractation** se fait à la main dans Stripe : l'administration est prévenue, rien ne part seul.

**Les vidéos des tutoriels** montrent un ancien Studio (celle de la marque parle de « trois pistes de logo »). Elles sont
à refilmer quand tous les onglets seront finis ; les refaire maintenant serait à recommencer.

## Vérifications

- Série entière des essais automatiques, en deux moitiés : 7 197 réussis, 140 laissés de côté par la série elle-même, 1 échec.
  L'échec venait d'une phrase de l'Atelier passée au vouvoiement ; l'essai a été aligné et relancé seul, il passe. La série
  entière n'a pas été relancée après cette ligne.
- Contrôle du code : aucune erreur. Construction du Studio : réussie ; seul le dernier réglage du titre, quand SINA est
  ouverte, a été vérifié sur la page sans reconstruire.
- À l'écran, 1440 et 390 : nouveau client jusqu'à son premier message, visiteur, projet en construction, projet vivant,
  plusieurs projets, administration. Aucune page qui déborde, aucune erreur relevée.
- Pas vérifié : tout ce qui demande la vraie IA, un vrai paiement (l'arrêt d'un abonnement est essayé en simulation), un
  vrai envoi d'e-mail, donc la création de compte jusqu'au bout, et un vrai téléphone.
