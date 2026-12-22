# Mission : tout finir (22 décembre 2026)

Ce document commande le travail en cours. Chaque conversation qui y participe le lit en entier avant de commencer.

## La demande du propriétaire, mot pour mot

> « Mon ami attention je veux que tu me fasses le maximum que tu puisses faire pour rendre cina la plus intelligente possible
> avec la meilleure compréhension possible que ce soit pour un métier de service ou produit commerce ou pour tout ce que tu
> veux je veux que sina sois connecté entre tout ce qu'elle a été fait il faut impérativement que tout soit magnifiquement
> bien fait tout est de la cohérence et fonctionne parfaitement […] lorsque tu me diras Thomas j'ai fini mon travail je veux
> pouvoir utiliser le studio comme un client et que tout fonctionne j'ai bien dit tout fonctionne c'est-à-dire que chaque
> onglet dans le studio doit fonctionner chaque onglet je ne le serai pas un onglet non fini […] tu analyses tous les problèmes
> tu analyses tout ce qui est bien tu corriges tous les problèmes tu rajoutes des choses bien si il faut tu connectes tout
> entre eux […] elle doit pouvoir remettre en question client elle doit savoir que si le client veut un prix pour un produit et
> ben qu'elle doit modifier toute la publicité à côté […] attention n'oublie rien il y a des choses qu'on a mis en place avec
> Codex, et je veux que ça reste en place comme la facturation électronique comme tout ce genre de choses je veux
> impérativement que ça reste »

Il a autorisé à déléguer à d'autres conversations. Il n'a autorisé **aucune dépense** et **aucune mise en ligne**.

## Ce que veut dire « un onglet fini »

Un onglet est fini quand un client qui le découvre peut s'en servir sans aide, du premier écran au résultat :

1. **Tout ce qui se clique marche** : chaque bouton, lien, menu, champ, filtre, onglet intérieur, fenêtre, glisser-déposer. Un
   bouton qui ne peut pas marcher pour l'instant dit pourquoi en une phrase et quoi faire ; jamais un clic sans effet.
2. **Tous les états sont dessinés** : vide (avec la première chose à faire), en cours, en attente, réussi, raté (avec la raison
   en français simple et la reprise), beaucoup de contenu, textes longs, pas d'abonnement, budget épuisé.
3. **Rien ne se perd** : ce qu'il saisit est gardé, un double clic ne crée pas deux fois, revenir en arrière ne casse rien.
4. **Clair et beau** : on comprend en trois secondes à quoi il sert et quoi faire. Pas de jargon, pas de code, pas de réglage
   technique sous les yeux. Rien de coupé, rien qui déborde, aucun vide absurde, sur ordinateur (1440) et sur téléphone (390).
5. **Relié** : ce qui change ici se voit partout ailleurs où ça compte (prix, nom, logo, coordonnées, photo, offre), et SINA le
   sait. Une information ne se saisit qu'une fois.
6. **SINA y est chez elle** : depuis l'onglet, le client peut lui demander ce qu'il veut ; elle sait lire et faire ce que
   l'onglet fait (un geste existe, ou son absence est notée).
7. **Prouvé** : un essai automatique pour chaque réparation, et une capture avant/après.

## Les règles à ne jamais casser

- **Son argent** : aucun appel payant à une IA, jamais, même « un petit essai ». Aucune clé n'est nécessaire à ce travail.
- **Rien en ligne** : aucun réglage du Studio en ligne, aucune fusion dans la branche principale, aucune publication.
- **Rien ne disparaît** : la facturation (devis, factures, mentions, export électronique), la gestion, le ciel, les forfaits et
  tout ce que Codex a construit restent. On répare, on améliore, on relie. Ce qui te semble à retirer ou à changer beaucoup à
  l'écran se fait dans la branche seulement si c'est nécessaire pour que ça marche, et se note dans « À lui dire ».
- **Le ton** : l'interface du Studio, les pages publiques et les forfaits vouvoient ; SINA, quand c'est elle qui parle (ses messages,
  ses cartes, ses conseils), tutoie. Français simple, aucun mot d'anglais, aucun jargon. Chaque texte a sa version anglaise (`t(fr, en)`, `L(fr, en)`).
- **L'argent de l'IA** se dit au client en pourcentage de son budget du mois, jamais en euros.
- **Vérité** : aucun chiffre, avis, délai ou résultat inventé. Ce qui manque se demande ou s'écrit « [À compléter] ».
- **Jamais de personne** dans une image sans photo fournie ou accord écrit. Images créées par OpenAI. Pas d'arche.
- **Les branchements aux plateformes** (Meta, TikTok, Google, Pinterest) restent de côté : tout se conçoit sans eux, le client
  publie d'un geste. Un bouton de connexion qui ne mène nulle part n'est pas un onglet fini.
- **Une seule façon de faire chaque chose.** Un doublon se signale ou se réunit.
- `CLAUDE.md` fait foi pour tout le reste (goûts du propriétaire, règles du produit, thèmes à ne pas recomposer).
- Les épreuves scellées (`tests/epreuves*`) ne se modifient pas.

## L'essayer comme un client

Un Studio d'essai rempli de clients inventés, sans clé ni réseau, donc sans dépense possible :

```bash
npm ci                         # si node_modules manque
npx next build                 # une fois : le mode production est bien plus rapide et plus stable
ESSAI_DIR=/tmp/essai ESSAI_NEXT=start npx tsx --tsconfig tsconfig.json scripts/essai-client/studio.mts &
node scripts/essai-client/captures.mjs /tmp/essai /tmp/captures --client=boutique --onglet=gestion
```

Pendant une réparation, `ESSAI_NEXT=dev` évite de reconstruire. Comptes (`/tmp/essai/essai.json`, un seul mot de passe) :

| Client inventé | Métier | Sert à essayer |
|---|---|---|
| `cafe` Braise, `cuir` Atelier Vasco, `cuisine` Trempe | boutiques, marque créée par SINA | parcours avec SINA, marque, angles, site sur mesure |
| `velo` Bécane | réparateur de vélos, marque créée par SINA | prestations, devis, demandes, rendez-vous |
| `boutique` SOUPLE | boutique de yoga, thème du Studio | catalogue, offres, publications, publicités |
| `salon`, `restaurant`, `agence`, `electricien`, `architecte` | services, thèmes du Studio | rendez-vous, carte, biens, réalisations, gestion |
| `nouveau`, `visiteur`, `admin` | vient de payer, sans abonnement, administration | arrivée, découverte, administration |

Il manque des données à ton domaine ? Ajoute-les dans `scripts/essai-client/donnees/<domaine>.mts` (`remplir`, relançable) :
elles serviront à tous. `captures.mjs` donne aussi `ouvrir()`, une page connectée prête à cliquer dans ton propre script.

## Les domaines

| Domaine | Onglets et pages | Branche |
|---|---|---|
| boutique | boutique (thème du Studio et site sur mesure), pages, menus, blog, thèmes, mise en ligne, export | `claude/studio-boutique` |
| communication | publications, calendrier, connexions, fichiers | `claude/studio-communication` |
| gestion | gestion (marges, clients, devis, factures, entreprise), rendez-vous, demandes reçues, compte et abonnement | `claude/studio-gestion` |
| marque | marque, angles, produit ou activité, catalogue, biens, carte, réalisations | `claude/studio-marque` |
| creation | publicités, atelier, images, vidéos, prompts | `claude/studio-creation` |
| accueil | accueil du Studio, tableau de bord et ciel, menu et recherche, découverte, administration, pages publiques | `claude/studio-accueil` |
| sina (chef d'orchestre) | SINA, sa conversation, tout relier, réunir les branches, le parcours entier | `claude/chef-orchestre-sina` |

Un fichier partagé (`shell.tsx`, `ui.tsx`, `studio-nav.ts`, `globals.css`, `db.ts`) : petites retouches seulement, signalées dans
ton compte rendu ; un changement plus grand se demande au chef d'orchestre.

## La façon de travailler

1. **Regarder** : tous les onglets du domaine, avec plusieurs clients, ordinateur et téléphone, chaque bouton cliqué pour de vrai.
   Lire le code qui est derrière. Écrire la liste complète des défauts avant de réparer.
2. **Réparer**, du plus grave au plus petit : ce qui ne marche pas, ce qui perd du travail, ce qui ment, ce qu'on ne comprend pas,
   ce qui est laid. Puis ce qui manque pour que l'onglet soit utile, sans gadget.
3. **Relier** : pour chaque information de l'onglet, où sert-elle encore ? Le changement s'y voit-il ?
4. **Prouver** : essais automatiques, `npx tsc --noEmit`, les essais du domaine puis la série entière
   (`NODE_OPTIONS=--max-old-space-size=8192 npx vitest run --shard=1/2`, puis `2/2`). Thème : skill **verifier-theme**.
5. **Rendre compte** dans `docs/studio/onglets/<domaine>.md`, en français simple :
   - un tableau : chaque onglet, chaque chose qu'on peut y faire, son état (marchait déjà, réparé, ajouté, reste) ;
   - ce qui a été réparé et comment on le voit, avec les captures (`docs/studio/onglets/<domaine>/*.jpg`, légères, 15 au plus) ;
   - « Relié » : ce qui se met à jour ailleurs, ce qui ne se met pas encore à jour ;
   - « SINA » : les gestes qui lui manquent pour cet onglet ;
   - « À lui dire » : retraits, grands changements visibles, questions que lui seul peut trancher.
6. **Enregistrer** en français, sans nom de modèle ni signature, et envoyer sur la branche du domaine, souvent. Jamais ailleurs.

On ne pose pas de question au propriétaire : on décide comme un très bon professionnel, on note, et le chef d'orchestre lui parlera.
