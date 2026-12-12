# Clap 3.21 — compte rendu de l'audit « les deux premières secondes »

12 décembre 2026. Tout est enregistré sur la branche de travail ; rien n'est publié, rien n'a été payé (0 €), aucune
version n'a été mise en ligne pour les clients.

## Ce qui change pour toi

### 1. Le juge du début est fiable (audit, partie 1)
- Il juge à l'aveugle : un spectateur qui regarde sans le son, un autre qui a les mots, chacun dans un dossier vide, sans
  titre, sans accroche ni fin ; puis un relecteur compare ce qu'ils ont retenu à la promesse de la vidéo.
- Il ne répond plus « je reste / je passe » mais donne une **envie de rester de 0 à 4**, à 2 s puis à 5 s. Une vidéo passe
  si la note est d'au moins 8, l'envie d'au moins 60 %, le sujet compris, l'attente juste, et aucune contradiction.
- Mesuré en notant 5 fois exactement le même fichier :

| Vidéo | Ancien juge (5 notes) | Nouveau juge (5 notes) |
|---|---|---|
| Titanic | 9, 9, 9, 9, 8 (toujours validée) | 6,7 ; 5 ; 4,4 ; 4,4 ; 4,4 (toujours refusée, faible partout) |
| Col Dyatlov | 0, 8, 8, 8, 9 (écart 3,3) | 9, 10, 9, 9, 9 (écart 0,4) |
| Décorations de Noël | 0, 0, 0, 0, 0 | 9 ; 4,4 ; 5,8 ; 5,6 ; 9 (au bord du seuil) |
| Mary Celeste | 8, 0, 7, 9, 0 (écart 4) | 6,7 ; 6,7 ; 6,7 ; 6,7 ; 5,8 (écart 0,4) |

  Avant, la même vidéo pouvait prendre 0 ou 9. Maintenant les notes sont stables et classent les vidéos entre elles.
- Le meilleur montage est gardé : si une retouche est moins bonne, le meilleur revient tout seul.

### 2. Le début mesuré (partie 2)
- Contrôle automatique des images à 0 ; 0,5 ; 1 ; 2 et 5 s, du vrai nom du sujet dit ou écrit avant 2 s, du premier
  changement à l'image. Les 34 styles et les nouveautés ont chacun leur profil de début.
- Deux débuts se comparent dans les deux ordres ; si l'ordre change le gagnant, c'est écrit « indécis ».

### 3. Le montage et le son (parties 3 et 4)
- **La musique s'efface sous l'accroche** : pendant les 2 premières secondes, elle descend à 25 % sous la voix au lieu de
  40 %, puis revient à son niveau habituel. On entend mieux la première phrase.
- **Les dessins « explication »** : un nouveau dessin vectoriel plat, fait dans notre moteur, gratuit : des personnes en
  11 poses (assis au bureau, explique, montre, téléphone, bras croisés…), qui clignent des yeux et parlent, des décors
  détaillés (bureau, désert, ville la nuit) et le titre en bandes de couleur. Avant / après envoyé en image.

### 4. Apprendre des vrais chiffres (partie 5), sans rien publier
- Les chiffres de chaque réseau se rangent tels quels : un chiffre absent reste absent, 0 % reste 0 %, au-dessus de 100 %
  (revisionnages) reste tel quel, un chiffre lu à l'œil est marqué « estimé ».
- Les moments où les gens partent sont reliés à la phrase dite et au plan à l'image.
- Le juge est comparé aux vrais chiffres (à partir de 5 vidéos) : s'il ne suit pas la réalité, Clap le dit.
- Clap regarde ses 20 dernières vidéos et dit ce qui revient trop (style, sentiment, musique…).
- **Expériences par paires prêtes** : 12 paires de sujets, l'ordre tiré au sort, puis médiane des écarts et marge
  d'incertitude ; jamais « ça cause » ; rien n'est conclu sous 6 paires. **Aucune n'a été lancée** : il faut de vraies
  publications, et c'est toi qui décides.

### 5. Les règles d'Anthropic et de YouTube (partie 7)
- **YouTube** : nouveau **mode conforme** : rien n'est téléchargé, aucune page de YouTube ou de TikTok n'est lue par un
  programme ; Clap passe par l'interface officielle et gratuite de YouTube (avec une clé) ou par les liens de la carte de la
  demande. Il est prêt mais **éteint par défaut** : c'est à toi de dire s'il s'allume dans les copies vendues.
- **Anthropic** : le point reste flou (Clap pilote le Claude Code du client avec son abonnement). Solutions sans changer le
  modèle ni rien payer : leur demander une réponse écrite (je le recommande), proposer au client sa propre clé en option,
  rester sobre. Détail : `fabrique-videos/CONFORMITE-CLAP.md`. Je ne suis pas juriste.

## Contrôles
- Contrôles de Clap : 112 fichiers, 1000 tests réussis, plus le dernier ajouté (chiffres absents, 0 %, au-dessus de 100 %,
  estimés), relancé à part et réussi. Vérification du moteur vidéo : sans erreur. Avant l'audit : 983 tests.
- Nouveaux tests : juge à l'échelle d'envie, dessin vectoriel, musique sous l'accroche, vrais chiffres, expériences,
  mode conforme (aucune page lue, aucun téléchargement, vidéo de plus de 3 min écartée, contrôle des noms).
- Aucun appel payant de plus : le juge du début utilise ton Claude (3 appels courts par montage), le reste est gratuit.

## Ce qui reste
- Les expériences sur de vraies publications : préparées, pas lancées.
- Le petit test avec de vraies personnes (12 personnes, 6 débuts) : à organiser par toi.
- Décorations de Noël reste une vidéo « au bord » : le juge hésite entre 4,4 et 9, ce qui veut dire que son début est moyen.
- Dyatlov n'était validée que 2 fois sur 5 : le relecteur a vu chaque fois le même vrai défaut (l'image recule pendant « fendue
  de l'intérieur ») ; la correction est connue, gratuite, pas encore faite sur cette vidéo d'essai.
- Les voix ne se testent pas ici (pas de modèle de voix dans cet ordinateur d'essai).
- Les règles : réponse écrite d'Anthropic, et ton choix sur le mode conforme de YouTube.

## Revenir en arrière
Chaque changement est un enregistrement séparé sur la branche ; l'ancien juge et l'ancien mode de YouTube restent possibles.
