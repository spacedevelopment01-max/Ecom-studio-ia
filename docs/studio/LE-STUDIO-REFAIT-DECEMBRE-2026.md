# Le Studio refait, décembre 2026

État du travail commandé le 22 décembre 2026 (demande mot pour mot : `MISSION-TOUT-FINIR.md`). Branche
`claude/chef-orchestre-sina`. Aucune dépense d'IA, rien en ligne, rien fusionné : l'essai avec la vraie IA et la mise en ligne
attendent l'accord écrit du propriétaire. La page qui le lui montre en images : https://claude.ai/artifact/L1QxS2SsmfhL8fk1bBpPTB

## Ce qui a changé pour un client

**SINA**
- Un nouveau cerveau (`src/lib/syna-agent/cerveau/`) : elle garde sa réflexion d'un message à l'autre, choisit elle-même ses gestes, cherche sur
  Internet, regarde les images, donne un prix avant de dépenser, dit quand une idée du client lui semble mauvaise et pourquoi.
- Elle connaît la vie de tous les jours : prix et marges, demandes reçues, devis et factures, rendez-vous, carte, biens, chantiers, stock, droit
  (repères), fiche Google, dates à préparer. Elle prépare ; le client émet, envoie et publie.
- Un prix, un nom, un horaire qui change se corrige partout où il est écrit, jusque dans les images (cette partie-là est payante, prix dit avant).
- L'ancien cerveau reste en secours : réglage `sina.cerveau` = `{"mode":"formulaire"}`.

**La marque** : planche en vrai comme suite normale d'une identité choisie ; esquisses, noms et planches refaits à la demande ; un logo compris par ses mots.

**Le site** : l'onglet dit à quelle étape SINA le crée et mène à elle ; trois versions choisies en le disant ; un clic sur l'aperçu pour changer un texte, une photo, un bouton ; pages, menu et sections à la main ;
départ vers Shopify, WooCommerce ou PrestaShop, dossier complet pour Wix et Squarespace ; un site de services hébergé par le Studio, à jour d'un geste.
Aucun bouton ne ramène à l'accueil par oubli ; ce qui manque avant la mise en ligne porte son nom, et SINA pose elle-même les questions.

**La communication** : écrire, corriger, valider, publier d'un geste ; vidéo gratuite faite avec les vraies photos ; vidéo scène par scène ; publicités réunies en campagne ; articles et mots
cherchés sur Google en langage simple.

**La gestion** (tout ce que Codex a construit est gardé) : marges, demandes, clients, devis, factures avec données au format légal, règlements, avoirs, registre.
Depuis le 23 décembre, une commande annulée ou un abonnement arrêté y reste jusqu'à ce qu'il soit réglé, avec la date limite de remboursement.

Un jour férié arrive et l'agenda est ouvert : le Studio demande au client s'il travaille, sur l'onglet Rendez-vous, au tableau de bord et par SINA.

**Partout** : chaque refus se lit en français simple ; un seul compte des créations, le même pour SINA, le ciel et les onglets ; une notification mène à ce
dont elle parle ; les écrans se mettent à jour seuls.

## Comment c'est vérifié

- Environ 8 000 essais automatiques (`npx vitest run`, en deux moitiés sur une petite machine), dont les épreuves scellées, jamais modifiées.
- Le Studio joué comme un client, IA remplacée par une doublure qui ne coûte rien : `scripts/essai-client/` (`parcours.mts` : deux clients créés de bout
  en bout par SINA ; `studio.mts` : une douzaine de clients inventés ; `boutons.mjs` : appuie sur chaque bouton de chaque onglet ; `fenetres.mjs` : entre dans
  chaque fenêtre, la remplit et appuie sur chacun de ses boutons ; `dedans.mjs` : la même chose dans les écrans profonds, éditeurs, sections du site, devis ;
  `captures.mjs` : chaque écran, ordinateur et téléphone ; `largeurs.mjs` : chaque onglet, chacune de ses parties et ses fenêtres à toutes les tailles,
  et ce qui est coupé, serré en colonne ou superposé). Le 23 décembre, les vingt et un onglets de dix clients ont été regardés un par un, sur ordinateur et
  sur téléphone, puis sur petit ordinateur, tablette, grand écran, téléphone étroit et en mode sombre.
- La forme de chaque demande à l'IA contrôlée gratuitement auprès du vrai service (aucune réponse générée) : 103 demandes des deux parcours, 103 acceptées
  le 23 décembre.
- Le thème des boutiques contrôlé en entier avec l'outil de Shopify (`scripts/verify-theme.sh`) : 205 cas, aucune erreur, le 23 décembre.

Ce que ces contrôles ont trouvé et qui est réparé, pour ne pas le refaire : une carte d'accord ouverte derrière la fenêtre qui l'appelle ; un numéro qui en
écrase un autre entre l'écran et le serveur (« Revenir à celle-ci ») ; un compte différent dans le menu et dans la page ; un bouton qui remontre toujours la
même chose (« Autres idées ») ; une version de SINA perdue après quinze retouches. Un essai qui appelle la fonction directement ne voit aucun de ces
défauts : il faut passer par l'adresse que l'écran appelle, ou par l'écran.

La place d'un onglet n'est pas celle de l'écran : SINA à côté sur un ordinateur de 1280 px ne lui laisse que 590 px. Une mise en page se règle donc sur
l'onglet (`@container`, `@xl:`…), jamais sur l'écran (`lg:`, `xl:`), et une fenêtre se pose dans la page (`Modal`, `Portail` dans `ui.tsx`) : les
iPhone d'avant avril 2025 retenaient les fenêtres dans un onglet qui se mesure.

## Jamais essayé pour de vrai

Tout ce qui demande l'IA depuis le nouveau cerveau : conversation, marque, dessins et code du site, images, vidéos, corrections d'images, articles.
L'installation dans une vraie boutique Shopify, WooCommerce ou PrestaShop. L'envoi d'e-mails. Les paiements sur le nouvel écran.

## Ce que lui seul peut décider

1. L'essai avec la vraie IA (prix probable et maximum annoncés avant).
2. La mise en ligne.
3. L'identité légale du Studio et de son hébergeur (Administration › Votre entreprise) : sans elle, aucun site de client ne part en ligne.
4. L'envoi d'e-mails et l'adresse publique des sites (`SITES_DOMAIN`), à régler sur le serveur.
5. La plateforme agréée pour les factures électroniques, à choisir par chaque entreprise ; le Studio prépare le fichier, il ne le transmet pas.
6. Relecture par un juriste (conditions, rétractation, garanties) et par un comptable (mentions des factures).

## Ce qui reste éteint

L'assistante des sites, le mot de SINA dans le point du mois, SINA qui parle la première au retour, la méthode des publications de la planche,
la transmission des factures, les branchements aux réseaux (mis de côté par le propriétaire).
