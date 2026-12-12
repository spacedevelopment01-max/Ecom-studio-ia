# Clap 3.21 — compte rendu de l'audit « les deux premières secondes »

12 décembre 2026. Tout est enregistré sur la branche de travail. Rien n'est publié, rien n'a été payé (0 €), et aucune
nouvelle version n'a été mise en ligne pour les clients.

**Correction honnête.** Mon premier compte rendu laissait croire que tout l'audit était fait. Ce n'était pas vrai : il
manquait les trois débuts comparés, les boutons de la salle de montage, l'objectif de la chaîne, les chiffres à J+3 et J+7,
le chronométrage des étapes et une partie des tests demandés. Ils sont faits depuis. Le tableau ci-dessous dit, point par
point, ce qui est fait, ce qui l'est en partie et ce qui ne l'est pas.

## Ce qui change pour toi

1. **Un juge du début fiable.** Il regarde à l'aveugle : un spectateur sans le son, un autre avec les mots, chacun dans un
   dossier vide. Puis un relecteur compare ce qu'ils ont retenu à la promesse. Il note **une envie de rester de 0 à 4** au
   lieu de « je reste / je passe ». Pour une même vidéo, l'ancien juge pouvait donner 0 ou 9 ; le nouveau varie de moins
   d'un demi-point sur deux des quatre vidéos essayées.
2. **Trois débuts comparés pour chaque vidéo.** Clap imagine trois débuts vraiment différents avec les mêmes mots. Il
   garde le meilleur des deux nouveaux et le compare à l'actuel, dans un ordre puis dans l'autre. Le nouveau début n'est
   pris que s'il gagne les deux fois. Le client peut éteindre ce réglage, chaîne par chaîne, dans Coulisses › Tes vidéos.
3. **La salle de montage a un bloc « Le début ».** Il montre :
   - la note du début et ce que les deux spectateurs ont retenu ;
   - la correction proposée ;
   - les montages gardés, avec un bouton « Restaurer » ;
   - deux boutons gratuits : « Refaire l'image du début » et « Comparer avec un autre début ».

   La voix ne change jamais. Un montage qui contredit la voix ne peut jamais revenir.
4. **La musique s'efface sous la première phrase** pendant les 2 premières secondes.
5. **Un nouveau dessin « explication ».** Des personnes en 11 poses, des décors détaillés et le titre en bandes de couleur.
6. **Les vrais chiffres, rangés tels quels, réseau par réseau.** L'âge de la vidéo est noté avec chaque chiffre ; on relève
   à J+3 puis à J+7. Les expériences par paires comparent les vidéos à J+7. Clap relie chaque départ de spectateurs à la
   phrase dite à ce moment. Il dit aussi ce qui revient trop dans les 20 dernières vidéos.
7. **L'objectif de la chaîne.** Dans Coulisses, le client choisit « Me faire connaître » ou « Être payé par TikTok ». Avec
   ce second choix, ses vidéos font plus d'une minute, et Clap ne promet jamais qu'une vidéo est admise au programme de
   TikTok.
8. **Le temps de chaque étape est mesuré** sur l'ordinateur du client, sans rien envoyer ailleurs : recherche, juges, voix,
   alignement, début seul, brouillon, montage complet et contrôle. Pour chacune, Clap calcule la médiane et le temps sous
   lequel tombent 95 % des fois. Il sépare le premier lancement des suivants, retire le temps passé à attendre son tour, et
   compte les échecs et les appels au juge.
9. **Des garde-fous en plus :**
   - une vidéo de plus de 3 minutes n'est jamais présentée comme un « Short » ;
   - aucun texte ne promet le programme de récompenses de TikTok ;
   - une vidéo qui fait peur peut s'ouvrir dans le noir si on y voit quelque chose, mais une vidéo illisible bloque toujours ;
   - le début ne se lit jamais au-delà de la dernière image, quelle que soit la cadence de la vidéo.
10. **Pilote dit ce que couvre son plafond.** Il couvre les voix ElevenLabs seulement. Post for Me, l'abonnement Claude et
    Modal se paient à part, et Clap ne peut pas les arrêter.
11. **Les règles de YouTube : un mode conforme, prêt mais éteint.** Dans ce mode, Clap ne télécharge rien. Il passe par
    l'accès officiel et gratuit de YouTube (avec une clé) ou par les liens de la carte de la demande.

## Le temps mesuré (ordinateur d'essai : 4 cœurs, sans carte graphique)

| Étape | Temps |
|---|---|
| Début seul (5 s, demi-taille), premier lancement | 50 s |
| Début seul (5 s, demi-taille), deuxième lancement | 35 s |
| Vidéo complète (« Col Dyatlov », 32 s) | 3 min 54 |

- Comparer deux débuts demande donc environ 1 min 30 au lieu de deux montages complets (près de 8 minutes).
- Le fichier du début fait bien 150 images à 30 images par seconde (images 0 à 149).
- Ce sont 3 mesures sur un seul ordinateur : c'est un ordre de grandeur, pas une moyenne. La comparaison « avant / après
  sur le lot habituel » se fera toute seule chez toi : `python3 outils/temps.py --comparer <jour>`.

## Point par point (le cahier de ChatGPT)

| Partie du cahier | Où on en est |
|---|---|
| 1. Option désactivable par chaîne, recette actuelle gardée comme témoin | **Fait** (« Trois débuts comparés », réglable par chaîne) |
| 1. Tranche pilote sur 3 styles d'abord | **Pas suivi à la lettre** : le mécanisme s'applique à tous les styles, avec leur profil de début |
| 2 P0. Collecte des références sans téléchargement non autorisé | **Prêt, éteint** : tu as décidé le 12 décembre de ne pas l'allumer |
| 2 P0. Connexion Claude, Pilote, Post for Me : tout cartographier | **En partie** : décrit dans `CONFORMITE-CLAP.md` ; aucune réponse écrite d'Anthropic |
| 2 P0. Historique des variantes, rendu lié aux chiffres | **Fait** : montages gardés, chaque chiffre lié au rendu mesuré |
| 2 P1. Trois scènes d'ouverture, rendu court des finalistes | **Fait** (une seule comparée, la meilleure des deux nouvelles, pour un ordinateur modeste) |
| 2 P1. Contrôle du début, l'ordre ne décide pas, le meilleur montage gardé | **Fait** |
| 2 P1. Salle de montage : Refaire l'image, Comparer, Restaurer | **Fait** |
| 2 P1. Salle de montage : « Rejouer la phrase » | **Fait (12 décembre 2026), voix gratuite seulement.** Bloc « La première phrase » : « Rejouer la première phrase · gratuit » refait cette seule phrase avec le même lecteur que toute la voix et une graine neuve (sans elle, CosyVoice refaisait exactement la même prise), la ramène à sa durée (8 % au plus), à la même force, et la recolle dans le silence qui la suit ; la vidéo se remonte seule. Si la suite bouge de plus de 0,1 s à l'image, la voix d'avant revient d'elle-même. « Remettre la voix d’avant » annule. Essai réel : prise vraiment différente, suite décalée de 0,04 s. ElevenLabs n'est pas concerné (payant). |
| 2 P2. Chiffres par réseau, J+3 puis J+7, chiffre absent laissé vide | **Fait** |
| 2 P2. Moins de répétitions, objectif de la chaîne | **Fait** (diversité des 20 dernières vidéos, objectif dans Coulisses) |
| 3. Fiche de chaque variante, trois angles par sujet | **Fait** (`debuts/<nom>/variante.json`) |
| 4. Contrôle mécanique, spectateurs à l'aveugle, relecteur séparé, une seule correction | **Fait** |
| 4. Le juge n'entend pas le son | **Limite connue** : le spectateur « avec le son » reçoit les mots minutés, pas l'enregistrement. Il ne juge pas le jeu de la voix. |
| 5. Les 34 styles ont un profil de début, avec un repli pour un style inconnu | **Fait** |
| 6. Mesurer d'abord : temps par étape, médiane, 95 %, mémoire, échecs, appels | **Fait** (`outils/temps.py`) |
| 6. Fenêtre d'images exacte, jamais au-delà de la fin | **Fait** |
| 6. Ne jamais repayer une voix, plafond tenu avec plusieurs tâches | **Déjà là avant**, maintenant prouvé par un test |
| 6. Dire ce qui quitte l'ordinateur, effacer les caches, exporter les réglages | **Pas fait** (seules les mesures de temps s'effacent : `temps.py --effacer`) |
| 6. Petit corpus pour comparer les voix | **Outil fait** (`outils/corpus_voix.py`, 10 phrases fixes dans `voix-gratuites/corpus.json`, chacune avec son épreuve : nombres, noms, liaisons, chuchoté…) : chaque voix les lit une fois, mesurée (mots bien dits, vitesse, genre, blanc du début, temps de calcul), et `--comparer` range les voix côte à côte avec leurs sons. **Premier passage (12 décembre 2026, gratuit, CosyVoice sur l'ordinateur)** : « Le conteur » 0,94 de mots bien dits en moyenne, 15 caractères par seconde, voix partie à 0 s, 70 s de calcul par phrase ; « La pétillante » 0,88, 20 caractères par seconde, 0,28 s de blanc au début, 39 s de calcul. Les deux butent sur les noms étrangers (« Reykjavik, Gudrun, Sigurdur » : 0,4 et 0,78) ; « Raté. » seul est entendu « Brathe » chez la pétillante (la transcription peut aussi se tromper sur un seul mot : à confirmer à l'écoute). Leçon : éviter les noms étrangers rares dans les accroches lues par une voix gratuite, ou les écrire comme ils se disent. |
| 7. Fiche d'une observation, réseau par réseau | **Fait** : chiffres, âge, rendu, « estimé », et depuis le 12 décembre le numéro d'expérience, la paire et le groupe A/B dans chaque ligne (une vidéo ne compte que dans une seule paire) |
| 7. Test humain (12 personnes) et pilote public (12 paires) | **Préparé, pas lancé** : il faut de vraies personnes et de vraies publications |
| 8. Tests de non-régression | **Faits, sauf deux** : la vidéo identique au pixel près avec l'option éteinte (pas testée : elle ne touche pas au montage, c'est vérifié dans le code) et le redémarrage pendant un envoi (déjà protégé en 2.94, pas retesté) |
| 9. Relevé, tests, temps avant/après, appels payants, risques, retour arrière | **Fait** (ce document) ; les 3 exemples de comparaisons sont ceux du juge plus haut |
| 10. Pilote : prêt / brouillon / programmé / publié | **En partie** : Clap montre déjà « prête sur ton téléphone », « programmée », « en cours d'envoi » et « publiée », réseau par réseau. Le **brouillon TikTok n'existe pas** dans Clap. |
| 10. Budget séparé | **Fait** (phrase sous le plafond de Pilote) |
| 10. Mentions IA et contenu promotionnel | **En partie** : chaque envoi à TikTok est déclaré « fait avec l'IA ». Rien pour YouTube : ses règles ne demandent la mention que pour une image réaliste, ce que Clap ne fait pas. Les vidéos commerciales sont mises de côté, donc aucune mention promotionnelle. |

## Les contrôles

- **Contrôles de Clap :** 113 fichiers, 1016 tests réussis (avant l'audit : 983).
- **Nouveaux tests :**
  - temps des étapes ;
  - fenêtre d'images à 24, 25, 29,97, 30 et 60 images par seconde ;
  - fichier plus court que la fenêtre ;
  - Short de plus de 3 minutes ;
  - premier écran sombre ;
  - plafond de Pilote avec trois voix à la fois ;
  - budget séparé ;
  - mention « fait avec l'IA » ;
  - montage restauré ;
  - montage contradictoire refusé ;
  - « Le début » dans la salle de montage ;
  - âge des chiffres ;
  - objectif de la chaîne.
- **Nouveaux appels payants : 0.** Le juge du début utilise l'abonnement Claude du client : 3 appels courts par montage,
  désormais comptés.

## Les risques que je n'ai pas pu vérifier

- Les voix : pas de modèle de voix sur cet ordinateur d'essai.
- Les vraies publications, Post for Me et TikTok : rien n'a été envoyé.
- La réponse écrite d'Anthropic sur l'usage de l'abonnement du client.
- Les trois débuts sur un ordinateur lent : sur l'ordinateur d'essai, ils ajoutent environ 1 min 30 par vidéo. Sur un
  ordinateur lent, Clap saute cette étape et le dit.

## Revenir en arrière

Chaque lot est un enregistrement séparé sur la branche. Côté client, deux réglages suffisent :
- « Trois débuts comparés » s'éteint dans Coulisses ;
- le mode conforme reste éteint (ta décision du 12 décembre).

Pour le reste, on retire l'enregistrement concerné.
