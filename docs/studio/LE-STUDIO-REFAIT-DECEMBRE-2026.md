# Le Studio refait, décembre 2026

État du travail commandé le 22 décembre 2026 (demande mot pour mot : `MISSION-TOUT-FINIR.md`). Branche
`claude/chef-orchestre-sina`. Aucune dépense d'IA, rien en ligne, rien fusionné : l'essai avec la vraie IA et la mise en ligne
attendent l'accord écrit du propriétaire. La page qui le lui montre en images : https://claude.ai/artifact/L1QxS2SsmfhL8fk1bBpPTB

La visite à essayer (24 décembre) : https://claude.ai/artifact/KdNKnQz1qgnsFJRJGaXD1n. L'accueil avec le ciel, puis le Studio d'un client
inventé, « Alcôve ». Le vrai Studio y tourne, dans la page elle-même : ce qu'on y change s'enregistre et se retrouve, sur cet appareil ; seules les
créations payantes et SINA y sont arrêtées, et le disent (`scripts/visite/`). Les réglages qui ne tenaient pas, dans la visite et dans le vrai Studio :
`CHASSE-AUX-DEFAUTS-DECEMBRE-2026.md`. Les photos viennent d'un essai passé ; la planche, le logo, les publications et les paroles de SINA ont été composés pour
l'exemple, sans IA : ils ne montrent pas encore ce que fera la vraie SINA.

## Ce qui a changé pour un client

**SINA**
- Un nouveau cerveau (`src/lib/syna-agent/cerveau/`) : elle garde sa réflexion d'un message à l'autre, choisit elle-même ses gestes, cherche sur
  Internet, regarde les images, donne un prix avant de dépenser, dit quand une idée du client lui semble mauvaise et pourquoi.
- Elle connaît la vie de tous les jours : prix et marges, demandes reçues, devis et factures, rendez-vous, carte, biens, chantiers, stock, droit
  (repères), fiche Google, dates à préparer. Elle prépare ; le client émet, envoie et publie.
- Un prix, un nom, un horaire qui change se corrige partout où il est écrit, jusque dans les images (cette partie-là est payante, prix dit avant).
- L'ancien cerveau reste en secours : réglage `sina.cerveau` = `{"mode":"formulaire"}`.

**La marque** : planche en vrai comme suite normale d'une identité choisie ; esquisses, noms et planches refaits à la demande ; un logo compris par ses mots. « Refais la
grande image, plus lumineuse » ne refait qu'elle, avec ses mots, et la lui montre seule (`tests/planche-en-vrai-une-image.test.ts`) ; avant, toute la planche se refaisait.

**Le site** : **aucun thème préfait pour un nouveau client**. SINA dessine son accueil, puis toutes ses autres pages, il les regarde, puis elle les code et les
pose dans l'onglet Boutique (ou Site, pour un métier de services). Trois accords, trois prix annoncés (`src/lib/syna-agent/dessin/`). Chaque dessin est relu, et chaque photo
aussi : seule, en grand, gardée à 8 sur 10 ou plus, refaite une fois sinon, jamais posée si elle montre une personne, un texte ou un produit qui n'est pas le sien
(`tests/photos-du-site-relues.test.ts`). Chaque page est ensuite affichée sur téléphone, tablette et ordinateur, et ce qui dépasse, se coupe ou se lit mal est corrigé.
Deux parties voisines de même couleur ne gardent qu'un espace entre elles, même quand le client les déplace (`tests/un-seul-espace.test.ts`).
Une page ou une partie de plus, après coup, se dessine elle aussi dans l'allure validée ; il la regarde, puis elle est codée et posée, et rien d'autre ne bouge
(`tests/site-dessine-ajout.test.ts`). **Le site suit son catalogue** (`custom-theme/fiches-du-catalogue.ts`, `tests/site-dessine-catalogue.test.ts`) : un produit
ajouté a sa fiche tout de suite et sans IA, avec son nom, ses photos, son prix et les seules parties vraies pour toute la marque ; SINA l'écrit pour lui sur
demande, relue par un autre qu'elle ; un produit retiré n'en laisse aucune trace, et retrouve la sienne s'il revient ; un site fait pour un seul produit a sa page
boutique, son menu et son pied de page dès le deuxième. Un clic sur l'aperçu pour changer un texte, une photo, un
bouton ; pages, menu et sections à la main ; départ vers Shopify, WooCommerce ou PrestaShop, dossier complet pour Wix et Squarespace ; un site de services
hébergé par le Studio, à jour d'un geste. Les projets d'avant gardent leur thème et leurs outils. L'accueil public et la page des démonstrations montrent
encore les quinze anciens thèmes : à remplacer avec le propriétaire, quand il choisira les démonstrations.
Aucun bouton ne ramène à l'accueil par oubli ; ce qui manque avant la mise en ligne porte son nom, et SINA pose elle-même les questions.

**Les angles** : il peut en changer quand il veut, ou y renoncer. SINA lui dit alors ce qui parle encore aux clients d'avant (site, plan de publications, publications prêtes,
publicités) et propose par quoi commencer ; un plan écrit pour les autres se réécrit ou se reprend phrase par phrase (`tests/changer-d-angle.test.ts`).

**La communication** : écrire, corriger, valider, publier d'un geste ; vidéo gratuite faite avec les vraies photos ; vidéo scène par scène ; publicités réunies en campagne ; articles et mots
cherchés sur Google en langage simple.

**L'Atelier** (images et vidéos, `tests/atelier-*.test.ts`) : agrandir le cadre d'une photo (ce bouton ne marchait pas), vrai format vertical sans couper le produit,
retouches qui gardent l'image entière, produit choisi et photo vue avant le prix, refus et pannes dits simplement, coût probable seul. Sans clé de vidéo, le
Studio fait une photo animée gratuite, et l'écran le dit avant le clic. Les vidéos parlées ont une nouvelle voix (l'ancienne s'arrête le 6 janvier 2027 chez son
fabricant), chaque phrase dite est comparée au texte. Les images et les vidéos de démonstration restent à faire avec le propriétaire (« nous reviendrons sur
ce sujet »).

**L'administration** : une page « Réglages de SINA », la vérification gratuite des clés et des modèles, ce à quoi sert vraiment chaque réglage.

**La gestion** (tout ce que Codex a construit est gardé) : marges, demandes, clients, devis, factures avec données au format légal, règlements, avoirs, registre.
Depuis le 23 décembre, une commande annulée ou un abonnement arrêté y reste jusqu'à ce qu'il soit réglé, avec la date limite de remboursement.

Un jour férié arrive et l'agenda est ouvert : le Studio demande au client s'il travaille, sur l'onglet Rendez-vous, au tableau de bord et par SINA.

**Partout** : chaque refus se lit en français simple ; un seul compte des créations, le même pour SINA, le ciel et les onglets ; une notification mène à ce
dont elle parle ; les écrans se mettent à jour seuls.

## Quelle IA fait quoi

| Travail | Fabricant |
|---|---|
| Parler, comprendre, décider, choisir ses gestes ; écrire la marque et les textes ; juger et relire | Anthropic, le modèle le plus fort ; réflexion élevée pour relire ce que SINA crée (une retouche de l'Atelier passe par un contrôle plus léger) |
| Trier, classer, lire en premier | Anthropic, les modèles rapides |
| Toutes les images (logos, planches, dessins et photos du site, publications, Atelier) ; les angles ; le code du site ; la voix des vidéos ; le contrôle gratuit des photos envoyées | OpenAI |
| Les vraies vidéos | Google, dès qu'une clé est saisie ; sans clé, une photo animée gratuite |

Les onze modèles d'Anthropic et d'OpenAI dont le Studio se sert ont été retrouvés dans les listes officielles le 23 décembre (contrôle gratuit). Un modèle se change
dans Administration, sans toucher au code. Deux clés suffisent pour ouvrir : Anthropic et OpenAI (Administration › Fournisseurs IA, puis « Vérifier toutes les clés »).

## Les dix-sept engagements, relus à froid le 23 décembre

Chacun a été relu contre ce qui est écrit dans la référence (partie 14), puis corrigé (`tests/promesses-relues.test.ts`). « Fait » veut dire : tout ce qui est
écrit marche dans le Studio d'essai, avec la doublure à la place de l'IA. Aucun n'a encore été réussi par SINA avec la vraie IA.

| Engagement | Où il en est |
|---|---|
| 1. Le point du mois | Fait, sans IA. Chiffres lus, ou « non disponible » avec la raison ; trois actions, relues chaque jour (une chose réglée n'y est plus demandée). L'e-mail part si l'envoi est réglé sur le serveur. Les vues des réseaux sont celles qu'il note. |
| 2. Envoie une photo | Fait : la fiche, une publication par réseau, la story, puis un clic. Shopify se relie une seule fois, dans Connexions, et reçoit aussi le produit. |
| 3. Les grands moments | Fait : le plan trois semaines avant, ses dates à lui, l'offre, le site, l'affiche à imprimer, la publicité si son forfait la comprend. |
| 4. Fiche Google et avis | Fait à la main, sans branchement (décision du propriétaire) : textes à coller, réponse à chaque avis dans le ton de la marque. L'alerte d'un mauvais avis vient de Google, le guide montre comment l'allumer. |
| 5. Le site qui s'améliore | Fait : liens, photos, textes, Google, affichage de chaque page au téléphone, visites ; une amélioration proposée, vue dans l'aperçu avant la mise en ligne. |
| 6. Ta journée | Fait : publications du jour, demandes, commandes, visites, idée du jour. |
| 7. La boîte des demandes | Fait. L'assistante du site est construite et **éteinte** : `suivi.assistante` dans Administration, puis un interrupteur chez chaque client. |
| 8. Le studio photo de poche | Fait : retouche avec la vraie photo, relecture, formats des réseaux, de l'affiche et de l'étal. |
| 9. Les devis | Fait, à l'écrit ou à la voix (la dictée est celle du navigateur, sans frais). |
| 10. Les vrais chiffres | Fait pour Shopify et WooCommerce, avec sa propre clé. Jamais essayé avec une vraie boutique. |
| 11. Le carnet de clients | Fait. |
| 12. Les avis | Fait. Jamais proposé à un métier de santé qui a un ordre : le code de déontologie l'interdit. |
| 13. Gagner autrement | Fait pour les services : contrat d'entretien et carte cadeau, avec leur page et une photo à lui. Pour une boutique, le Studio dit ce que sa plateforme sait faire et ne promet rien d'autre. |
| 14. Code à scanner et affiches | Fait : carte, étiquette, affiche, affichette, véhicule, et le compte des passages. |
| 15. L'objectif du mois | Fait. |
| 16. Ce que ses clients demandent | Fait. |
| 17. Le bras droit | Fait : pages officielles ouvertes et datées ; chaque question de droit, d'impôts ou de comptes a son professionnel. |

## Comment c'est vérifié

- Environ 8 000 essais automatiques (`npx vitest run`, en deux moitiés sur une petite machine), dont les épreuves scellées, jamais modifiées.
- Le Studio joué comme un client, IA remplacée par une doublure qui ne coûte rien : `scripts/essai-client/` (`parcours.mts` : deux clients créés de bout
  en bout par SINA ; `studio.mts` : une douzaine de clients inventés ; `boutons.mjs` : appuie sur chaque bouton de chaque onglet ; `fenetres.mjs` : entre dans
  chaque fenêtre, la remplit, appuie sur chacun de ses boutons et voit ce qui se superpose ; `dedans.mjs` : la même chose dans les écrans profonds, éditeurs, sections du site, devis ;
  `captures.mjs` : chaque écran, ordinateur et téléphone ; `largeurs.mjs` : chaque onglet, chacune de ses parties et ses fenêtres à toutes les tailles,
  et ce qui est coupé, serré en colonne ou superposé). Le 23 décembre, les vingt et un onglets de dix clients ont été regardés un par un, sur ordinateur et
  sur téléphone, puis sur petit ordinateur, tablette, grand écran, téléphone étroit et en mode sombre.
- **Chaque petite création va au bout à son prix annoncé** : `scripts/essai-client/petits-travaux.mts` lance un par un les gestes payants de SINA avec des dépenses
  ressemblant aux vraies, et dit ce qui est annoncé, ce qui est pris et ce qui s'arrête en route. Le Studio s'arrête et demande un accord avant de dépasser le
  double du prix annoncé (promesse de la carte) ; il compte pour cela la plus longue réponse possible de l'appel suivant. Une relecture courte doit donc réserver
  une place courte (`LlmCall.placeJuste`), et un prix annoncé doit être celui d'ordinaire, ni le pire cas, ni le plus beau.
- La forme de chaque demande à l'IA contrôlée gratuitement auprès du vrai service (aucune réponse générée) : 172 demandes des deux parcours entiers, 172
  acceptées le 23 décembre.
- Le thème des boutiques contrôlé avec l'outil de Shopify, le 23 décembre, sans aucune erreur : les 205 cas des thèmes d'avant (`scripts/verify-theme.sh`) et
  un site dessiné puis codé, tel qu'il part en boutique (`scripts/theme-check-zip.ts <dossier> --db`).
- Les pièces du site ouvertes au navigateur (`CHROMIUM=… npx vitest run tests/theme-unique-achat.test.ts tests/tour-des-sections.test.ts`).
- La forme de réponse demandée à chaque spécialiste (relecteurs, juges, rédacteurs), 47 formes acceptées sur 47 par le vrai service, sans frais ; puis les 12
  formes du site dessiné et les 190 gestes de SINA, tous acceptés, le 23 décembre.

Ce que ces contrôles ont trouvé et qui est réparé, pour ne pas le refaire : une carte d'accord ouverte derrière la fenêtre qui l'appelle ; un numéro qui en
écrase un autre entre l'écran et le serveur (« Revenir à celle-ci ») ; un compte différent dans le menu et dans la page ; un bouton qui remontre toujours la
même chose (« Autres idées ») ; une version de SINA perdue après quinze retouches ; un produit ajouté après la construction du site qui montrait la fiche écrite
pour un autre ; un bouton vers un produit qui ne menait nulle part dans l'aperçu ; une page de plus refusée parce que le site était validé ; un prix changé entre le dessin et le
site, écrit avec son ancienne valeur ; des petites créations (une partie de site, un logo amélioré, une image) arrêtées au milieu pour redemander un accord ; une précision
donnée à une tâche et effacée sans bruit par la lecture stricte de sa demande (« seulement mes produits » refaisait toute la planche ; `tests/rien-ne-se-perd-en-route.test.ts`
relit maintenant tout ce qu'un écran ou SINA envoie) ; « Choisir une photo » dont les rangées se tassaient dès une vingtaine de photos, sans qu'aucun clic n'arrive ; trois prix annoncés au pire
cas, de cinq à vingt fois trop hauts. Un essai qui appelle la fonction directement ne voit aucun de ces
défauts : il faut passer par l'adresse que l'écran appelle, ou par l'écran.

La place d'un onglet n'est pas celle de l'écran : SINA à côté sur un ordinateur de 1280 px ne lui laisse que 590 px. Une mise en page se règle donc sur
l'onglet (`@container`, `@xl:`…), jamais sur l'écran (`lg:`, `xl:`), et une fenêtre se pose dans la page (`Modal`, `Portail` dans `ui.tsx`) : les
iPhone d'avant avril 2025 retenaient les fenêtres dans un onglet qui se mesure.

**Changer d'avis quand tout est validé** (`tests/parcours-entier.test.ts`, joué dans la vraie boucle : verrous, cartes, tâches).
Une image de la planche refaite, un logo affiné puis posé, un autre angle, un nouveau plan et trois publications de plus : ce qui
était validé reste validé. Règle gardée par `tests/une-etape-ne-recule-jamais.test.ts` : une étape commencée, à valider, finie ou
passée ne redevient jamais « à faire ». Avant, valider de nouveau sa marque remettait ses angles « à faire » et bloquait la
validation de son site.

**Un site entièrement refait** (`tests/parcours-services.test.ts`, `tests/parcours-entier.test.ts`). Ses visiteurs gardent l'ancien
jusqu'à son oui : aucun onglet, aucun geste de SINA ne met le nouveau en ligne à sa place. Son oui se dit à SINA ou se clique dans son
onglet (« Ce site me va : le préparer », `ceSiteMeVa`) : c'est la même validation, et chacun sait ce que l'autre a fait. Le fichier à
télécharger est toujours celui du jour, avec ses prix d'aujourd'hui (`siteATelecharger`).

**Changer le nom de sa marque, tout livré** (`tests/parcours-entier.test.ts`). Un nom validé se change sur une carte (« Alcôve devient
Olivette ») ; ensuite ses textes suivent partout sur une seule carte, y compris le nom de ses pages, son menu et la description de ses
photos ; son logo se redessine avec le nouveau nom en gardant son idée, puis sa planche ; les images où l'ancien nom est gravé sont
listées une par une. Avant, le Studio refusait sans dire comment faire. Une carte confirmée alors que l'information vient de changer
dit bien à SINA qu'il a répondu oui (elle lisait « Refuser »).

**Le fichier d'un site créé par SINA ne contient que ce site** (`src/lib/theme/rien-que-son-site.ts`) : 185 fichiers au lieu de 530, sans
les parties ni les noms des anciens thèmes dans l'éditeur de sa boutique ; chaque page s'affiche exactement pareil, et le contrôle
officiel de Shopify n'y trouve aucune erreur.

**Les accents** (`tests/accents-et-bords-de-mot.test.ts`) : en JavaScript, « \b » ne voit pas de bord de mot devant une lettre
accentuée. Aucune règle du code ne peut plus poser l'un contre l'autre.

**L'ouverture d'un écran sur un appareil réglé en sombre** (`tests/premier-dessin.test.ts`, `src/components/appareil.ts`) : le bouton clair /
sombre lisait l'appareil en plein dessin, la page contredisait le serveur et se redessinait entièrement, à chaque écran. Vu en préparant
la visite. Même souci pour un client d'un autre fuseau horaire, à cause des dates du ciel. Vérifié dans le vrai Studio : 24 écrans
ouverts à New York en clair, et à Auckland en sombre sur téléphone, sans aucun redessin.

## Jamais essayé pour de vrai

Tout ce qui demande l'IA depuis le nouveau cerveau : conversation, marque, dessins et code du site, images, vidéos, corrections d'images, articles.
L'installation dans une vraie boutique Shopify, WooCommerce ou PrestaShop. L'envoi d'e-mails. Les paiements sur le nouvel écran. Aucune page officielle de
Shopify ne dit si un thème accepte le format WebP : les photos y partent donc en JPEG ou en PNG (`exportThemeZip`).

## Ce que lui seul peut décider

1. L'essai avec la vraie IA (prix probable et maximum annoncés avant).
2. La mise en ligne.
3. L'identité légale du Studio et de son hébergeur (Administration › Votre entreprise) : sans elle, aucun site de client ne part en ligne.
4. L'envoi d'e-mails et l'adresse publique des sites (`SITES_DOMAIN`), à régler sur le serveur.
5. La plateforme agréée pour les factures électroniques, à choisir par chaque entreprise ; le Studio prépare le fichier, il ne le transmet pas.
6. Relecture par un juriste (conditions, rétractation, garanties) et par un comptable (mentions des factures).

## Ce qui reste éteint

L'assistante des sites (voir plus haut), le mot de SINA dans le point du mois, SINA qui parle la première au retour, la méthode des publications de la planche,
la transmission des factures, les branchements aux réseaux (mis de côté par le propriétaire).
