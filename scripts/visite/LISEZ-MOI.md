# La visite : l'accueil et le Studio d'un client, dans une page

Une page privée où le propriétaire essaie le Studio sans rien installer. Ce n'est pas une suite d'images : le code des écrans est celui qui est construit, et **les
vraies routes du Studio, avec sa vraie base, tournent dans la page** (`navigateur/`), dans un fil à côté de l'écran. Ce qu'on y change s'enregistre et se
retrouve la fois d'après, sur cet appareil ; « Tout remettre comme au début » efface tout. Rien ne part au dehors : ce qui demande l'IA, un paiement ou un
autre site est refusé avec un mot, et rien n'en reste dans la base.

## La refaire

    npx next build
    scripts/visite/refaire.sh <base d'essai> <dossier hors dépôt> [accueil exporté]

`<base d'essai>` : un dossier gardé par un parcours (`GARDER_LA_BASE`, voir `scripts/essai-client/parcours.mts`), avec un client inventé et son site. Aucune clé,
aucun réseau (sauf le moteur SQLite du navigateur, `sql.js`, pris une fois sur npm), aucune dépense. Le résultat est dans `<dossier>/v`.

## Ce qu'il y a ici

- `navigateur/construire.mjs` réunit les routes (`src/app/api`, sauf paiement, connexion, administration) en un fichier ; `entree.mts` répond aux demandes, une à la
  fois, chacune dans une transaction ; `fil.js` l'ouvre ; `cales/` remplace ce qu'un navigateur n'a pas (fichiers, SQLite, images, cryptographie).
- `navigateur/preparer.cjs` allège la base de l'exemple et y pose une connexion.
- `navigations.mjs`, `details.mjs`, `enregistrer.mjs`, `seul.mjs` relèvent les pages et leurs réponses ; `images.py` prépare les images ; `assembler.py` réunit tout.
- `page/pont.js` fait croire au Studio qu'il est sur sa page ; `page/index.html` est la page elle-même.

## La contrôler

    node scripts/essai-client/tient.mjs x alcove <sortie.jsonl> --visite=<adresse de la visite> --onglet=gestion
    node scripts/visite/aussitot.mjs <adresse de index.html>

La seconde fait un geste puis recharge la page dans l'instant. « Enregistré » veut dire rangé pour de bon : le fil ne répond qu'une fois la base gardée sur
l'appareil ; un geste sans réponse (la page s'est fermée pendant ce temps) est noté par le pont et refait à la réouverture ; les réglages d'affichage sont là dès la
première image, et restent quand l'exemple est refait.

La page contient le code du Studio, consignes de SINA comprises : elle reste privée.
