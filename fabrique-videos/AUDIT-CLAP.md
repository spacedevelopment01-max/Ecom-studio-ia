# Audit complet de Clap (3.17)

Commencé le 10 décembre 2026. **Ce fichier sert à reprendre le travail** si la conversation s'arrête : chaque élément dit ce
que Clap fait, ce que font les meilleurs (avec les sources), l'écart, la correction (avec ses contrôles automatiques) et la
preuve. Les éléments sont rangés **par effet attendu sur les vues**, du plus fort au plus faible.

**La question posée à chaque élément** : « Qu'est-ce que font les chaînes et les vidéos qui cartonnent le plus au monde sur
ce point, et est-ce que Clap le fait aussi bien ? »

## Comment lire ce fichier

- **Les statuts** : ✅ fait et contrôlé · 🔶 fait en partie · ⬜ à faire · 👁 à vérifier sur l'ordinateur du propriétaire
  (ce que je n'ai pas pu voir ou entendre ici).
- **Les règles du jeu** : aucune règle de Clap ne change sur une simple opinion. Quand les sources sont faibles (étude d'un
  vendeur d'outils, conseil de créateur), c'est écrit, et la règle reste prudente.
- **La vraie preuve** : ce sont des chaînes publiées et leurs chiffres sur plusieurs semaines. Tout ce qui est ici rend
  les vidéos plus proches des meilleures ; rien ne garantit des vues.

## Limites de mon environnement (dites au propriétaire le 10 décembre)

- **La voix gratuite** : ici, seule l'ancienne voix gratuite (Qwen, sans les tons) marche, et très lentement (8,9 s de calcul
  par seconde de voix). La voix qui lit vraiment les vidéos des clients (CosyVoice) ne s'installe pas jusqu'au bout sur ma
  machine. Donc **la voix des vidéos d'essai n'est pas celle des clients** : à écouter chez le propriétaire. 👁
- **Les réseaux** : je ne peux ni voir les chaînes du propriétaire, ni leurs statistiques, ni l'interface de TikTok ou
  d'Instagram par-dessus une vraie vidéo. La position des sous-titres par rapport aux boutons des réseaux est calculée, pas
  vue sur un téléphone. 👁
- **Les vidéos des autres chaînes** : je n'ai visionné aucune vidéo. Les recherches viennent d'articles, de pages de
  statistiques et de titres de vidéos.
- **Ce qui marche ici** : le montage complet, les aperçus, le contrôleur, tous les contrôles automatiques de Clap.

## Les sources principales (relevées le 10 décembre 2026)

Quatre recherches séparées, chacune avec ses liens (gardées dans la conversation de travail ; les plus utiles sont
reprises dans les recettes) :
- **Rétention et règles des vidéos courtes.** Mesure officielle YouTube : « resté pour regarder » et vues engagées depuis le
  31 mars 2025 ([TechCrunch](https://techcrunch.com/2025/03/26/youtube-is-changing-how-youtube-shorts-views-are-counted)).
  YouTube dit qu'**il n'y a pas de durée idéale**
  ([TechCrunch, 2023](https://techcrunch.com/2023/08/25/youtube-demystifies-the-shorts-algorithm-views-and-answers-other-creator-questions/)).
  TikTok : « plus de 63 % des vidéos au meilleur taux de clic montrent leur message dans les 3 premières secondes »
  ([TikTok](https://ads.tiktok.com/business/en-US/blog/9-creative-tips-to-drive-auction-ad-performance?redirected=1)).
  Contenu « inauthentique » non rémunéré sur YouTube depuis le 15 juillet 2025
  ([aide YouTube](https://support.google.com/youtube/answer/1311392)).
- **Les meilleurs formats sans visage.** Zack D. Films : 30 M d'abonnés, uniquement des vidéos de 23 à 54 s, médiane 35 s
  ([vidIQ](https://vidiq.com/youtube-stats/channel/@zackdfilms/videos/)). TriviawithIbiza : quiz en vidéos courtes,
  médiane 1 min 20. JackSucksAtGeography : 10 à 55 s.
- **La publication et la chaîne.** Les règles des plateformes sont sûres ; tout le reste (heures, portée par un service
  extérieur, plusieurs comptes sur un appareil) repose sur des études de vendeurs, souvent contradictoires.
- **La demande par thématique** : résumée dans `kit/recettes/reperes-thematiques.md`, avec ses liens.

---

## 0. M. Les 10 chaînes du propriétaire (moins de 300 vues chacune)

1. **Aujourd'hui** : je ne peux pas les voir d'ici (ni liens, ni statistiques).
2. **Les meilleurs** : sans objet.
3. **L'écart** : c'est la seule vraie mesure, et elle me manque.
4. **La correction** : demander au propriétaire, en une phrase, les liens de ses 10 chaînes et, pour chacune, une capture
   des statistiques d'une vidéo (« resté pour regarder », « vu en entier », seconde où les gens partent). ⬜
5. **La preuve** : l'analyse vidéo par vidéo, puis les mêmes chiffres quelques semaines après 3.17. ⬜

## 1. A et B. Le sujet : seulement ce qui a déjà cartonné (la carte de la demande)

1. **Avant 3.17** : Clap inventait des idées dans le thème de la chaîne, sans preuve que le sujet avait déjà marché.
2. **Les meilleurs** : ils reprennent des sujets dont la demande est prouvée (la Seconde Guerre mondiale, le Titanic,
   Pompéi, le col Dyatlov, les points de suture…) et gagnent sur l'angle. Wikipédia, Guinness et les pages de statistiques
   le montrent (`recettes/reperes-thematiques.md`).
3. **L'écart** : énorme. C'était, à mon avis, la première cause des chaînes à moins de 300 vues.
4. **La correction** ✅
   - La carte de la demande de chaque chaîne (`outils/demande.py`, `recettes/demande.md`).
   - Une preuve obligatoire sur chaque idée, entrée du programme, série et vidéo choisie par Clap : `outils/etat.py`
     refuse sans preuve.
   - Les repères mondiaux pour les 51 thématiques, avec leurs sources (`recettes/reperes-thematiques.md`). Pour 16
     thématiques, aucune source chiffrée n'a été trouvée : c'est écrit, et Clap cherche lui-même.
   - Les grandes affaires criminelles ouvertes, avec la règle stricte.
   - Contrôles : `tests/clap-317`, `clap-demande`, `clap-audit-317`.
   - **`sujets-pris.json` garde un sens, réduit** : il empêche seulement de refaire une démonstration de Clap **dans le même
     style**. Ces démonstrations sont publiques, et des centaines de clients sortiraient sinon la même vidéo. Le même sujet
     dans un autre style reste permis, puisque le sujet prouvé est justement ce qu'on veut.
5. **La preuve** : la carte de chacune des 3 chaînes d'essai. ⬜ (chapitre « Preuve » plus bas)

## 2. D. L'écriture et les 3 premières secondes

1. **Aujourd'hui** :
   - 10 accroches jugées par un autre Claude ; seules celles notées 8 ou plus sont montrées ;
   - la voix part avant 0,35 s, un texte d'enjeu est à l'écran, la première question d'un jeu arrive avant 1,5 s (3.12
     puis 3.17) ;
   - une relance toutes les 8 à 12 s, une chute qui boucle sur le début, jamais de discours (3.15) ;
   - chaque fait dans deux sources.
2. **Les meilleurs** (Zack D. Films) : la question est posée dès la première seconde, et **la vidéo s'arrête dès qu'elle y a
   répondu**. Côté plateformes : le message dans les 3 premières secondes (TikTok, Meta).
3. **L'écart** :
   - l'arrêt net après la réponse n'était pas une règle écrite ;
   - la boucle de fin était imposée partout, alors que la seule mesure trouvée ne montre un gain que sous 10 s (Emplifi,
     vendeur).
4. **La correction** :
   - ⬜ écrire dans `recettes/ecriture.md` : « la vidéo s'arrête dès que la promesse est tenue ; aucune phrase après la
     réponse » ;
   - ⬜ garder la chute qui boucle, sans la présenter comme une source de vues au-delà de 10 s.
5. **La preuve** : les vidéos d'essai, regardées comme un inconnu qui fait défiler. ⬜

## 3. C. Les styles (une vidéo d'essai par style)

1. **Aujourd'hui** : 32 styles, chacun avec sa recette et son exemple.
2. **Les meilleurs**, par format :

| Format | Ce qui marche | Source |
|---|---|---|
| Quiz | titre qui touche « qui tu es », 1 min 20 en moyenne chez TriviawithIbiza | vidIQ |
| Drapeaux et émojis | une trouvaille visuelle par vidéo, de 30 à 55 s | vidIQ |
| Vrai ou faux | une seule affirmation, moins de 15 s, réponse affichée 2 à 3 s | Typito, vendeur |
| Histoire vraie | question à 0 s, réponse, fin, de 23 à 54 s | Zack D. Films |
| Peur | en court : une scène, une voix calme | chaînes longues seulement |
| Pays | un duel ou une surprise, de 10 à 55 s | JackSucksAtGeography, Ranked Earth |
| Objets qui parlent, mini-série | des personnages qui reviennent, un numéro d'épisode | Fruit Love Island, brainrot italien |
| Calculés (course, balle) | un titre-question, chacun prend parti | Will the Ball Escape, Jelle's Marble Runs |

3. **L'écart vu sur les démonstrations** :
   - jeux : « 4/4 ? » terne à 0 s ;
   - conversation par messages : carte d'ouverture « Un inconnu t'écrit » ;
   - mini-série : « Épisode 1 » en très grand en haut ;
   - dessin, peur, images réelles : image figée 3 s ou plus ;
   - de 60 à 74 s pour peu de contenu ;
   - le même rendu partout.
4. **La correction** :
   - ✅ jeux : la première question et le défi avant 1,5 s, les réponses qui s'allument pendant la lecture ;
   - ✅ mini-série : une petite pastille en haut à gauche (`formats/miniserie.tsx`, contrôle `clap-audit-317`) ;
   - ✅ image figée (3 s) et rythme vérifiés par le contrôleur ;
   - ✅ durée par défaut de 20 à 35 s, 6 à 8 s par question ;
   - ✅ identité visuelle par chaîne (élément 5) ;
   - 🔶 conversation par messages : la recette dit déjà « le premier message à l'image 0 », mais la démonstration date
     d'avant ; elle sera refaite avec la vidéo d'essai du style.
5. **La preuve** : au moins une vidéo d'essai gratuite par style, regardée image par image, jugée par un regard séparé,
   comparée aux meilleurs. ⬜ (chapitre « Preuve »)

## 4. N. Le parcours du client dans la page (de l'ouverture à la première vidéo publiée)

1. **Aujourd'hui (avant la correction)** :
   - la page poussait à cocher **jusqu'à 8 sujets** et à **mélanger tous les styles** (« aucun : je mélange ») ;
   - le programme restait **vide** tant que le client ne trouvait pas l'onglet ;
   - la page invitait à « aller jusqu'à 6 par jour » ;
   - les styles à vraies images ne disaient pas qu'il faut une clé Pixabay ;
   - les 3 premières idées ne montraient pas leur preuve ;
   - « vidéos de 45 s » restait écrit ;
   - sans voix, la page ne parlait que de la clé ElevenLabs, qui est payante ;
   - le mot « story-board » restait affiché.
2. **Les meilleurs** : une chaîne qu'on reconnaît tout de suite (un sujet, une forme). Le nombre de publications aide un
   peu : TikTok, +17 à +34 % de vues par vidéo entre 2 et plus de 11 vidéos par semaine (Buffer, 11,4 millions de
   publications). YouTube dit pourtant que le nombre n'est pas favorisé. La régularité compte.
3. **L'écart** : le client était poussé vers une chaîne dispersée et sans programme.
4. **La correction** ✅ (contrôles `clap-audit-317`)
   - **Conseils dans la page** :
     - « 1 à 3 sujets proches », « 2 ou 3 styles » ;
     - un conseil doux (jamais un refus) au-delà de 3 sujets venus de plus de 2 familles, ou de 4 styles ;
     - « 1 par jour au départ, puis 2 quand tes vidéos sont toujours prêtes à temps ». Les 6 par jour restent possibles :
       le propriétaire l'a voulu.
   - **Le programme d'un mois se prépare dès « Tourner ma chaîne »**, à 1 vidéo par jour.
   - **Ce qui s'affiche** :
     - la preuve sous chacune des 3 premières idées ;
     - « Clé Pixabay gratuite à coller » sur les styles à vraies images ;
     - « vidéos courtes » au lieu de « vidéos de 45 s ».
   - **La voix** :
     - le prix estimé de la voix est calculé à 18 caractères par seconde, comme partout ailleurs ;
     - sans voix, la page propose d'abord la voix gratuite.
   - « déroulé » au lieu de « story-board ».
   - ⬜ **Reste à faire** :
     - les mots anglais obligés (« API Keys » est le nom du bouton chez ElevenLabs : à expliquer, pas à traduire) ;
     - « Je publie » sans publication automatique marque la vidéo « Publiée » avant qu'elle soit en ligne : à renommer
       « À publier ».
5. **La preuve** : un regard séparé parcourt la page comme un nouveau client. ⬜ 👁 (la page elle-même n'a pas été ouverte dans un navigateur ici)

## 5. E. L'image et l'animation

1. **Aujourd'hui (avant)** : le même dessin plat, les mêmes couleurs et la même mise en page dans toutes les chaînes.
2. **Les meilleurs** : chaque grande chaîne sans visage a son « look » qu'on reconnaît en une image (Zack D. Films en 3D,
   CountryBalls, cartes de JackSucksAtGeography). YouTube refuse la rémunération au contenu « fait sur modèle, avec peu de
   variation » (précision du 16 juillet 2026,
   [TechCrunch](https://techcrunch.com/2026/07/20/youtube-clarifies-policies-around-ai-slop-and-upsetting-videos/)).
3. **L'écart** : toutes les chaînes de Clap se ressemblaient, ce qui est risqué face à cette règle.
4. **La correction** ✅
   - **Ce que reçoit chaque chaîne** (`outils/identite.py`, tirée à la mise en route) :
     - sa palette, parmi 12 ;
     - une police de titres d'une famille qu'aucune autre chaîne de l'ordinateur n'a (droite, ronde ou à empattements) ;
     - ses étiquettes et son décor (points, lignes, grille, grain ou rayons).
   - Le moteur s'en sert partout (fonds, étiquettes, défis, quiz, devinettes, sous-titres).
   - Vérifié à l'image sur 3 chaînes d'essai : elles ne se ressemblent plus.
   - Contrôles : `clap-317`, partie 7.
   - **Rythme de l'image** : le contrôleur demande une correction au-delà de 3,5 s sans rien de nouveau. Note honnête :
     aucune mesure publiée ne prouve la règle « un changement toutes les 1,5 à 2 s » (seule une étude de vendeur dit même
     qu'un rythme plus posé retient un peu mieux). La règle demandée par le propriétaire reste. Le contrôleur ne bloque
     que les vrais trous, ce qui revient à « un changement par idée de la voix ».
5. **La preuve** : les vidéos d'essai de 3 chaînes différentes, côte à côte. ⬜

## 6. H. La publication

1. **Aujourd'hui** :
   - **Couverture** : la couverture tirée de la vidéo part sur YouTube et Instagram, pas sur TikTok (retirée après un
     échec le 3 décembre).
   - **Textes** :
     - titre, description, texte TikTok, 5 hashtags au plus ;
     - le commentaire épinglé est écrit mais à épingler à la main ;
     - le même texte TikTok part sur tous les réseaux, seulement coupé.
   - **Rythme et heures** : 1 vidéo par jour au départ (6 au plus), 19 h 30 pour commencer.
   - **Fichier** : le même fichier partout, sans filigrane.
   - **Publication automatique** par Post for Me, avec ses garde-fous : accord écrit, contrôleur passé, jamais un nouvel
     essai tout seul.
   - **Étiquette « fait par IA »** : seulement sur TikTok.
2. **Les meilleurs et les règles** :
   - **Fichier propre** : aucun filigrane d'une autre application (Instagram montre moins les Reels marqués TikTok).
   - **Hashtags** :
     - Instagram : 5 au plus depuis décembre 2025 ;
     - YouTube : les 3 premiers s'affichent au-dessus du titre, et tous sont ignorés au-delà de 60.
   - **Couverture des Shorts** : invisible dans le fil, d'où viennent presque toutes les vues.
   - **Étiquette IA** : obligatoire pour un contenu réaliste sur les trois réseaux. Instagram baisse depuis décembre 2026 la
     portée de l'IA réaliste non déclarée
     ([TechCrunch](https://techcrunch.com/2026/12/02/instagram-cracks-down-on-undisclosed-realistic-ai-generated-content/)).
   - **Publier par un service extérieur** : aucune plateforme n'écrit que cela réduit la portée. Une seule grosse étude
     (Zernio, vendeur d'un service de publication) trouve −7,6 % sur TikTok, surtout sous 1 000 abonnés, et −8,4 % sur les
     Reels, sans preuve de la cause. Deux petits essais (Hootsuite, Buffer) ne trouvent rien. **Conclusion honnête :
     possible petit effet, rien de prouvé.**
   - **Plusieurs comptes sur un même appareil** : aucune source sérieuse ne montre de baisse. Les plateformes interdisent
     seulement de contourner leurs systèmes.
3. **L'écart** :
   - l'étiquette IA manque sur YouTube et Instagram pour les vidéos réalistes (vraies images, voix très naturelle) ;
   - les hashtags YouTube ne sont pas mis en tête de la description ;
   - les parties d'une série ne sont pas reliées entre elles.
4. **La correction** :
   - ⬜ étiquette IA sur YouTube et Instagram : je dois d'abord lire la documentation de Post for Me pour connaître le nom
     exact du réglage. Je ne l'invente pas : sans réglage sûr, rien n'est envoyé de travers ;
   - ⬜ les 3 hashtags les plus précis en tête de la description YouTube ;
   - ⬜ une coupe propre pour X (pas au milieu d'un mot) ;
   - ⬜ mesurer nous-mêmes la portée d'une vidéo publiée par Clap contre une vidéo publiée à la main (sur les chaînes du
     propriétaire).
5. **La preuve** : les textes de publication des vidéos d'essai, relus par un regard séparé. ⬜

## 7. G. Les sous-titres

1. **Aujourd'hui (avant)** : en bas, 3 mots à la fois, en très gros (104 px), le mot dit en couleur. Mais le texte commençait
   à 73 % de la hauteur et, sur deux lignes, descendait jusqu'à 84 %, là où TikTok, Reels et Shorts posent le nom du compte
   et la légende. Le texte prenait aussi presque toute la largeur, jusque sous les boutons de droite.
2. **Les meilleurs** :
   - sous-titres incrustés, 2 à 4 mots, gros caractères ;
   - zones à laisser libres sur les publicités Reels : 14 % en haut, 35 % en bas, 6 % sur chaque côté (lu de seconde
     main) ;
   - sur TikTok, 93 % des gens regardent avec le son, et sur Instagram plus de 75 % des vues de Reels se font avec le son :
     les sous-titres aident sans remplacer la voix.
3. **L'écart** : le bas des sous-titres était dans la zone des réseaux.
4. **La correction** ✅
   - Le bas du texte ne descend plus sous 79 % (82 % en petit), avec 90 px de marge de chaque côté : `Film.tsx`, contrôle
     `clap-audit-317`. Je ne suis pas monté jusqu'à 65 % : cela aurait posé le texte sur les personnages de tous les
     formats, qui réservent ce bas de l'écran.
   - ⬜ un contrôle de la zone sûre dans le contrôleur.
5. **La preuve** : les planches des vidéos d'essai. 👁 Le vrai test est de les regarder sur un téléphone, dans TikTok.

## 8. F. Le son et la voix

1. **Aujourd'hui** :
   - **Musique** : une musique composée pour chaque vidéo, jouée loin sous la voix (environ 15 dB dessous, 23 dB quand
     elle parle), plus le niveau final ramené à −14 LUFS.
   - **Bruitages** : seulement pour une action qu'on voit.
   - **Voix** : la voix gratuite (50 voix prêtes, lues par CosyVoice chez le client) ou ElevenLabs.
2. **Les meilleurs** :
   - « voix et musique ensemble » est le premier facteur des publicités Reels les mieux classées (Meta, 2,0 à 2,1 fois
     plus de chances) ;
   - la qualité de la voix compte plus que son origine (TechSmith, vendeur) ;
   - un tempo rapide, au-dessus de 120 battements par minute, « donne souvent » un meilleur visionnage (TikTok, publicités,
     2020) ;
   - pour les sons tendance : aucune mesure solide.
3. **L'écart** :
   - le tempo de 7 ambiances sur 16 reste sous 100. La source étant faible (publicités, 2020), **je ne change pas la
     règle** : l'ambiance suit le sujet (on ne met pas une musique rapide sous une histoire qui fait peur) ;
   - la voix gratuite n'a pas pu être écoutée ici telle que les clients l'entendent.
4. **La correction** : aucune sur la musique, faute de preuve. ⬜ Une mesure du vrai écart entre la musique et la voix dans
   le contrôleur.
5. **La preuve** : 👁 écouter les vidéos d'essai chez le propriétaire, avec CosyVoice, et dire franchement si la voix
   sonne naturelle. Ici, je n'ai que l'ancienne voix gratuite, sans les tons.

## 9. J. Le contrôleur

1. **Aujourd'hui** : « bloquant » et « à corriger » relancent tous deux une correction automatique. Il vérifie :
   - la première image (noire, vide ou en fondu) ;
   - la voix avant 0,35 s ;
   - l'ouverture des jeux ;
   - le rythme de l'image et l'image figée à 3 s ;
   - la durée et le tempo des jeux ;
   - la voix complète ;
   - le son, les bruitages et les textes de publication.
   
   La preuve de demande est contrôlée plus tôt (`etat.py`).
2. **Les meilleurs** : sans objet (c'est notre garde-fou).
3. **L'écart**, ce qui n'est vérifié nulle part :
   - le texte d'enjeu à l'écran dans la première seconde (hors jeux) ;
   - la zone sûre des sous-titres ;
   - la variété visuelle (le même plan qui revient) ;
   - la qualité de la voix ;
   - l'écart réel entre la musique et la voix.
4. **La correction** : ⬜ ajouter, dans cet ordre :
   1. le texte d'enjeu avant 1 s ;
   2. la zone sûre ;
   3. le plan répété.
   
   La qualité de la voix reste au relecteur (pas de mesure automatique fiable).
5. **La preuve** : des contrôles automatiques sur des vidéos fabriquées exprès avec chaque défaut. ⬜

## 10. I. Les séries et les vidéos longues

1. **Aujourd'hui** :
   - **Séries** : de 2 à 5 parties, coupées juste avant une révélation, « PARTIE k/N » à l'écran. La suite est annoncée,
     mais sans lien.
   - **Vidéo longue** : faite toute seule dès 8 minutes de vidéos du même thème, un simple assemblage. Elle **partait toute
     seule sur YouTube dès que la publication automatique était active, même sans Pilote**.
2. **Les meilleurs et les règles** :
   - les séries à personnages font les plus fortes poussées, mais retombent vite ; aucune étude mesurée ;
   - YouTube ne rémunère pas le contenu répétitif ou « produit en masse » (depuis juillet 2025) ;
   - un Short peut renvoyer vers une autre vidéo de la chaîne (« vidéo associée »).
3. **L'écart** :
   - la vidéo longue publiée sans décision du client ;
   - les parties d'une série non reliées.
4. **La correction** :
   - ✅ la vidéo longue faite toute seule ne part que si Pilote est allumé (il prend les décisions à la place du client) ;
     sinon elle attend que le client la poste (`auto.mjs`, `page.html`, contrôle `clap-audit-317`) ;
   - ⬜ conseiller dans `recettes/series.md` de régler la « vidéo associée » vers la partie suivante dans YouTube Studio (à
     la main : l'outil ne le fait pas) ;
   - ⬜ donner à la vidéo longue une vraie valeur (une phrase de liaison dite entre les parties, un ordre qui raconte
     quelque chose) plutôt qu'un collage.
5. **La preuve** : une série d'essai en 2 parties. ⬜

## 11. K. Apprendre de ce qui marche

1. **Aujourd'hui** :
   - le bilan compare le levier de l'accroche, le sujet, l'angle, la durée et le style, sur « resté pour regarder » et
     « vu en entier », à partir de 3 vidéos (3.17) ;
   - l'heure est traitée à part (`horaires.py`, sur les vues).
2. **Les meilleurs** : YouTube juge sur la part « resté pour regarder » et les vues engagées, pas sur les vues brutes.
3. **L'écart** :
   - avec la publication automatique, la part « resté pour regarder » n'est jamais lue toute seule : les chiffres de Post
     for Me ne l'ont pas ;
   - pas de comparaison avec la moyenne de la chaîne ;
   - pas de détail par réseau.
4. **La correction** :
   - ⬜ comparer chaque vidéo à la moyenne de sa chaîne ;
   - ⬜ ajouter l'heure et le réseau au bilan ;
   - ⬜ tant qu'aucun outil ne donne « resté pour regarder », demander au client une capture par semaine (déjà possible avec
     « lire mes résultats »).
5. **La preuve** : un bilan d'essai sur des résultats inventés et marqués comme tels (contrôle automatique). ⬜

## 12. L. Pilote

1. **Aujourd'hui** : il prépare les vidéos du lendemain, paie la voix dans le plafond du mois, publie à l'heure et prolonge le
   programme.
2. **Les règles 3.17 appliquées sans le client** :
   - **preuve de demande** : oui, refusée sans preuve ;
   - **durée de 20 à 35 s** : par défaut ;
   - **rythme et image figée** : oui, par le contrôleur ;
   - **identité** : oui, tirée au premier rendu si elle manque.
3. **L'écart** : la vidéo longue partait sans lui (corrigé, élément 10). L'apprentissage automatique est faible
   (élément 11).
4. **La correction** : voir les éléments 10 et 11.
5. **La preuve** : ⬜ un cycle complet de Pilote sur une chaîne d'essai, sans publication réelle.

## 13. A. Le reste de la création d'une chaîne

| Point | Aujourd'hui | Ce que disent les sources | Statut |
|---|---|---|---|
| Nom | 3 noms, pseudo vérifié libre sur YouTube, TikTok et l'ordinateur | court, facile à dire, qui annonce le contenu, le même partout (vidIQ, conseil) | ✅ déjà ainsi |
| Présentations | une par réseau, longueur contrôlée | rien de mesuré | ✅ |
| Photo de profil, bannière | 3 de chaque, dessinées gratuitement ; bannière 2560 × 1440, texte dans 1546 × 423 | YouTube : texte dans la zone centrale ; profil lisible en tout petit | ✅ ; ⬜ les dessiner avec l'identité de la chaîne (mêmes couleurs, même police) |
| Voix et troupe | 4 voix prêtes, 2 femmes et 2 hommes, une par type de vidéo | la qualité de la voix compte plus que son origine | 👁 à écouter chez le propriétaire |
| 3 premières idées | prises en tête de la carte de la demande, avec leur preuve, maintenant montrée | — | ✅ |
| Identité visuelle | tirée à la mise en route | un look qu'on reconnaît | ✅ |

---

## Preuve (à faire, gratuitement)

- ⬜ **3 chaînes d'essai** très différentes, dont une d'affaires criminelles, avec leur carte de la demande et la preuve de
  chaque idée : affaires criminelles (sombre), quiz du monde (vif), cuisine et histoire (chaud).
- ⬜ **Au moins une vidéo d'essai par style** (32 styles), avec l'ancienne voix gratuite ici (👁 à réécouter chez le
  propriétaire avec la vraie). Chacune est regardée image par image, puis jugée par un agent séparé qui ne l'a pas faite et
  dit s'il ferait défiler, et pourquoi ; puis corrigée jusqu'au niveau des meilleurs.
- ⬜ **Une relecture critique de tout Clap** par un regard séparé, puis les corrections.
- ⬜ **Un relecteur séparé relit cet audit** et dit ce qui est faux ou faible.
- ⬜ **Un compte rendu honnête** : fait, vu de mes yeux, pas vérifiable ici.

## Journal

- **10 décembre** : envoyés sur la branche de travail :
  - les sujets prouvés, les affaires criminelles, l'ouverture des jeux, le rythme, la durée et le bilan ;
  - l'identité visuelle ;
  - les repères mondiaux, le parcours dans la page, les sous-titres, la mini-série et la vidéo longue.
  
  Tous les contrôles de Clap sont verts.
