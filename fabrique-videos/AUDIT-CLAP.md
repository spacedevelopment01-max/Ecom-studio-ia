# Audit complet de Clap (3.17)

Commencé le 10 décembre 2026. **Ce fichier sert à reprendre le travail** si la conversation s'arrête : chaque élément dit ce
que Clap fait, ce que font les meilleurs (avec les sources), l'écart, la correction (avec ses contrôles automatiques) et la
preuve. Les chapitres gardent leur numéro ; **l'ordre par effet attendu sur les vues est celui de la partie « Ce que le
relecteur indépendant a trouvé »**, juste après les sources (revu le 10 décembre après sa relecture).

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
- **Wikipédia et les vues des réseaux** : ici, Wikipédia refuse toutes les demandes de mesure (erreur « trop de
  demandes », même avec un nom de programme et une adresse de contact) : c'est l'adresse de ce serveur qui est bloquée. La
  carte de la demande des chaînes d'essai n'a donc que les vues lues sur YouTube. Les vues de TikTok et d'Instagram ne se
  lisent pas sans navigateur. 👁 à vérifier chez le propriétaire : `python3 outils/demande.py` doit y mesurer Wikipédia.
- **La clé Pixabay est bien là** (réglage de l'environnement, pas le fichier rangé par la page : je ne l'avais d'abord pas vue, faute corrigée le 10 décembre) : les styles à vraies images s'essaient ici aussi.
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

## Ce que le relecteur indépendant a trouvé (10 décembre)

Un agent qui n'a rien fabriqué a relu cet audit et vérifié 8 affirmations dans le code, sans mes explications. Son avis,
franc : **l'audit améliore surtout l'outil, alors qu'on ne sait toujours pas pourquoi les vidéos ne marchent pas**, puisque
aucune des 10 chaînes n'a été regardée. Il a raison. Ce qu'il a trouvé, et ce que j'en ai fait :

| Ce qu'il a trouvé | Juste ? | Ce que j'ai fait |
|---|---|---|
| « Seulement des sujets qui ont déjà cartonné » était très surestimé : 1 000 lectures Wikipédia par mois, ou 3 liens sans aucun nombre de vues, suffisaient comme « preuve » | Oui | ✅ Resserré : il faut **une vidéo à 100 000 vues lues**, ou une mesure faite par YouTube lui-même (3 créateurs, vues médianes de 50 000). Wikipédia ne compte plus que dans le score (`demande.a_une_preuve`, contrôle `clap-demande`). Reste vrai : les vues sont lues par Clap dans ses recherches, pas vérifiées par une machine, sauf avec une clé YouTube. |
| « Une police d'une famille qu'aucune autre chaîne n'a » est faux à partir de la 4e chaîne (3 familles seulement) ; l'identité change couleurs, police et décor, pas la mise en page | Oui | ✅ Corrigé dans le chapitre 5 : ce qui est vrai, c'est « jamais la même palette ni la même police tant qu'il en reste ». Les mises en page restent celles des styles. |
| La pastille de la mini-série était dans les 14 % du haut (onglets de l'application) | Oui | ✅ Descendue à 250 px, avec l'heure et le « Précédemment » ; vérifiée à l'image. ⬜ D'autres formats posent encore leur défi entre 70 et 230 px du haut (intrus, émojis, tu préfères, objets, présentateur) : relevé ci-dessous, chapitre 7. |
| Le contrôle du rythme compte 1,2 % de pixels qui bougent : un clignement d'yeux passe pour « du nouveau » | Oui | Écrit au chapitre 9 ; ⬜ mesurer la nouveauté (un plan, un élément qui arrive) plutôt que le mouvement. |
| Les contrôles automatiques cités comme preuves vérifient souvent qu'une phrase est écrite, sans regarder une vidéo | Oui | C'est pourquoi la vraie preuve reste les vidéos d'essai regardées image par image, et les chiffres des vraies chaînes. |
| « 93 % regardent TikTok avec le son » vient d'une reprise de seconde main | Oui | ✅ Corrigé au chapitre 7. |
| **Causes oubliées des moins de 300 vues** : la voix de synthèse qui s'entend dès la 1re seconde ; une image qui fait « produit en masse » (dessin plat, images de banque) ; la musique composée par des instruments de synthèse simples (son de vieux jeu vidéo) ; des grands sujets face à des chaînes géantes sans angle vraiment neuf ; le français, public plus petit ; un juge d'accroches qui ressemble trop à l'auteur ; des consignes si longues que les règles importantes se diluent | Plausible, non mesuré | Ajoutées ci-dessous, à leur rang. Je ne peux ni écouter ni regarder sur un téléphone ici : la voix et la musique sont 👁 à juger chez le propriétaire, par des gens qui ne connaissent pas Clap. |

**L'ordre par effet attendu sur les vues, revu** (le sien, que je reprends : mettre le sujet devant la voix et l'image était
une opinion, pas une mesure) :
1. **Regarder les vraies chaînes et leurs chiffres** (chapitre 0). Rien d'autre ne se décide avec certitude avant.
2. **Ce qu'on perçoit dans les 2 premières secondes** : la voix (chapitre 8), l'image (chapitre 5), le premier mot
   (chapitre 2).
3. **L'angle et l'accroche** (chapitre 2).
4. **Le sujet** (chapitre 1).
5. **L'identité visuelle** (chapitre 5).
6. **La publication, les sous-titres, les séries et le reste** (chapitres 6, 7, 10 à 13). Les sous-titres et les hashtags ne
   font pas passer de 300 à 30 000 vues.

**Les essais qu'il propose et que je reprends** (tous gratuits ou presque, tous à faire avec le propriétaire) :
- 👁 Faire écouter la même accroche lue par la voix gratuite des clients et par une voix ElevenLabs à 5 personnes qui ne
  connaissent pas Clap. Si la voix gratuite perd nettement, elle ne doit plus être proposée d'abord.
- 👁 Sur une de ses chaînes : 10 vidéos faites comme aujourd'hui, 10 avec une meilleure voix, une image plus travaillée et un
  son tendance, mêmes sujets, mêmes heures, et comparer « resté pour regarder ». C'est la seule preuve qui compte.

---

## 0. M. Les 10 chaînes du propriétaire (moins de 300 vues chacune)

1. **Aujourd'hui** : je ne peux pas les voir d'ici (ni liens, ni statistiques).
2. **Les meilleurs** : sans objet.
3. **L'écart** : c'est la seule vraie mesure, et elle me manque.
4. **La correction** : 🔶 demandé au propriétaire le 10 décembre, en une phrase : les liens de ses 10 chaînes, pour 3
   vidéos une capture des statistiques (« resté pour regarder »), combien de vidéos sur chacune, et si elles partent toutes
   du même téléphone. En attente de sa réponse.
5. **La preuve** : l'analyse vidéo par vidéo, puis les mêmes chiffres quelques semaines après 3.17. ⬜

## 1. A et B. Le sujet : seulement ce qui a déjà cartonné (la carte de la demande)

1. **Avant 3.17** : Clap inventait des idées dans le thème de la chaîne, sans preuve que le sujet avait déjà marché.
2. **Les meilleurs** : ils reprennent des sujets dont la demande est prouvée (la Seconde Guerre mondiale, le Titanic,
   Pompéi, le col Dyatlov, les points de suture…) et gagnent sur l'angle. Wikipédia, Guinness et les pages de statistiques
   le montrent (`recettes/reperes-thematiques.md`).
3. **L'écart** : grand. Je le croyais la première cause des chaînes à moins de 300 vues ; c'était une opinion (voir la
   relecture) : le sujet passe après la voix, l'image et l'accroche.
4. **La correction** ✅
   - La carte de la demande de chaque chaîne (`outils/demande.py`, `recettes/demande.md`).
   - Une preuve obligatoire sur chaque idée, entrée du programme, série et vidéo choisie par Clap : `outils/etat.py`
     refuse sans preuve. **Depuis la relecture, une preuve = une vidéo à 100 000 vues lues** (ou une mesure YouTube) ;
     Wikipédia ne prouve plus rien à lui seul.
   - Reste faible : la preuve porte sur le sujet (« le Titanic »), jamais sur l'angle ni sur la forme.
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
   - ✅ écrit dans `recettes/ecriture.md` : « la vidéo s'arrête dès que la promesse est tenue » (contrôle `clap-audit-317`) ;
   - ✅ « toutes les 2 à 4 s », qui contredisait la règle du dessin, corrigé en « toutes les 1,5 à 2 s » ;
   - ⬜ garder la chute qui boucle, sans la présenter comme une source de vues au-delà de 10 s ;
   - ⬜ le juge des accroches est un autre Claude : rien ne prouve que sa note prédit qu'un humain reste. Seuls les chiffres
     des vraies vidéos (« resté pour regarder ») le diront ; le bilan les compare déjà par levier d'accroche.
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
   - ✅ « Je publie » sans publication automatique affichait « Publiée » avant la mise en ligne : la page dit maintenant
     « À publier par toi » (« Programmée » avec la publication automatique).
   - ✅ Les boutons anglais d'ElevenLabs et de Modal gardent leur nom (c'est ce qu'il voit à l'écran), suivis de leur sens
     en français.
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
     - une police de titres jamais prise par une autre chaîne de l'ordinateur tant qu'il en reste (6 polices, de 3
       familles : au-delà de 3 chaînes, une famille revient forcément ; au-delà de 6, une police) ;
     - ses étiquettes et son décor (points, lignes, grille, grain ou rayons).
   - Le moteur s'en sert partout (fonds, étiquettes, défis, quiz, devinettes, sous-titres).
   - Vérifié à l'image sur 3 chaînes d'essai : leurs couleurs, leurs titres et leur décor diffèrent nettement. **Mais la
     mise en page reste celle du style** : deux chaînes de quiz de Clap se reconnaissent comme cousines. 12 palettes et 6
     polices pour tous les clients de Clap, c'est peu.
   - ⬜ **Le vrai écart, d'après la relecture** : l'image peut faire « produit en masse » (dessin plat, images de banque),
     face à des chaînes en vraie 3D travaillée. À juger sur les vidéos d'essai par un regard séparé.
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
   - ✅ les 3 hashtags les plus précis en tête de la description YouTube (consigne du montage) ;
   - ✅ une coupe propre au mot près pour X, Bluesky et Threads (`auto.mjs`, contrôle `clap-audit-317`) ;
   - ✅ les parties d'une série reliées (« La suite : partie 2 demain sur mon profil » dans le commentaire, et la « vidéo
     associée » à régler dans YouTube Studio, `recettes/series.md`) ;
   - ⬜ étiquette IA sur YouTube et Instagram : je dois d'abord lire la documentation de Post for Me pour connaître le nom
     exact du réglage. Je ne l'invente pas : sans réglage sûr, rien n'est envoyé de travers ;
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
   - la plupart des vues se font avec le son (TikTok le dit pour ses publicités ; le « 93 % » souvent cité vient d'une
     reprise de seconde main, sans source officielle retrouvée) : les sous-titres aident sans remplacer la voix.
3. **L'écart** : le bas des sous-titres était dans la zone des réseaux.
4. **La correction** ✅
   - Le bas du texte ne descend plus sous 79 % (82 % en petit), avec 90 px de marge de chaque côté : `Film.tsx`, contrôle
     `clap-audit-317`. Je ne suis pas monté jusqu'à 65 % : cela aurait posé le texte sur les personnages de tous les
     formats, qui réservent ce bas de l'écran.
   - ⬜ un contrôle de la zone sûre dans le contrôleur.
   - ✅ **Le défi des jeux était caché par les onglets** (faute de ma propre 3.17 : « Tu fais 5/5 ? » posé à 40-52 px du
     haut). Il est maintenant à 190 px, dans le quiz, le vrai ou faux et les émojis, et prend la place de l'étiquette
     « Question 1/5 » sur la première question ; la tête de « Trouve l'intrus » est descendue de 94 px. Vérifié à l'image :
     rien ne se chevauche (contrôle `clap-audit-317`).
   - ✅ « Tu préfères… » descendu à 196 px, son numéro à 214, le dessin du haut un peu réduit (vérifié à l'image).
   - ✅ le titre des « Objets qui parlent » (180 px) et du « Présentateur » (185 px, le tableau suit à 380) : vérifiés à
     l'image.
   - ✅ `fondhypnotique` : titre descendu à 185 px comme le présentateur (son exemple ne se rend pas en aperçu seul : il lui faut son calcul ; à regarder sur une vraie vidéo d'essai)
     sur la vidéo d'essai du style. À descendre un par un, en regardant chaque format.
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
   - **la qualité perçue de la voix et de la musique** (relecture) : une voix de synthèse s'entend en une seconde, et la
     musique est composée note par note. Correction de la relecture : ses instruments ne sont pas des sons de synthèse
     simples, ce sont des instruments enregistrés (banque FluidR3, `moteur/instruments/`). Mais une musique écrite note par
     note peut sonner « musique de logiciel » à côté d'une vraie musique produite. Clap n'utilise jamais un son tendance dans la vidéo elle-même (il le conseille seulement pour TikTok). C'est
     peut-être la première cause ; je ne peux pas l'entendre ici. 👁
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
   - la nouveauté elle-même : le rythme compte les pixels qui bougent (1,2 % suffit), donc un clignement d'yeux passe pour
     « quelque chose de nouveau » ;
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
   - ✅ `recettes/series.md` relie les parties (commentaire, et « vidéo associée » à régler à la main dans YouTube Studio) ;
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
   - ✅ chaque vidéo comparée à la moyenne de sa chaîne, en points de « resté pour regarder » et en vues (à partir de 3
     vidéos notées), et l'analyse de chaque résultat s'y réfère (`bilan_accroches.py`, contrôle `clap-audit-317`) ;
   - ✅ l'heure de publication rangée comme un groupe (matin, midi, après-midi, soir, nuit), sans règle à elle seule :
     l'heure se règle toujours avec `horaires.py`, sur les vues ;
   - ⬜ le réseau (TikTok, YouTube, Instagram) : les résultats saisis ne disent pas encore de quel réseau ils viennent ;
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
| Photo de profil, bannière | 3 de chaque, dessinées gratuitement ; bannière 2560 × 1440, texte dans 1546 × 423 | YouTube : texte dans la zone centrale ; profil lisible en tout petit | ✅ ; ✅ ils reprennent maintenant l'identité de la chaîne (fonds, couleur vive, police de titres : consigne `images_reseaux`) ; ⬜ à voir sur une chaîne d'essai |
| Voix et troupe | 4 voix prêtes, 2 femmes et 2 hommes, une par type de vidéo | la qualité de la voix compte plus que son origine | 👁 à écouter chez le propriétaire |
| 3 premières idées | prises en tête de la carte de la demande, avec leur preuve, maintenant montrée | — | ✅ |
| Identité visuelle | tirée à la mise en route | un look qu'on reconnaît | ✅ |

---

## Les 3 chaînes d'essai (10 décembre)

Trois agents ont joué Clap, chacun sur une chaîne, en suivant ses consignes à la lettre (gratuit, rien de payé) : carte de
la demande, identité, noms, présentations, 3 voix gratuites, 3 idées avec leur couverture. Chacun a dit ce qui coinçait.
Puis un relecteur séparé, qui n'avait rien fait et n'a reçu aucune explication, a jugé les trois chaînes.

| Chaîne | Sujets | Styles | Idées | Avis du relecteur |
|---|---|---|---|---|
| `affaires-noires` | crimes, mystères | dossier, histoire à l'écran, dessin | col Dyatlov, poignée de portière (Golden State Killer), Mary Celeste | la plus prometteuse ; meilleure idée : la poignée (7,5/10) ; Dyatlov 4/10 |
| `quiz-du-monde` | pays, le saviez-vous | quiz, de chaque pays, émojis | pays voisins en émojis, Noël de chaque pays, records pièges | très proche ; couvertures au niveau, défis trop faciles |
| `saveurs-et-histoire` | cuisine, histoire | objets, dessin qui prend vie, et si | tarte à l'eau, boulanger du Titanic, frites en poissons | la moins prometteuse : liste à moitié hors sujet, couvertures vides |

**Ce qui coinçait, et ce qui est corrigé** (contrôles dans `tests/clap-essais-chaines.test.ts`) :
- ✅ `demande.py` n'acceptait pas de fichier : une apostrophe cassait la commande (deux sujets mal écrits pour toujours).
  `--fichier` ajouté.
- ✅ « 2 liens de preuve » s'affichait pour un sujet non prouvé : il dit maintenant « aucun à 100 000 vues lues ».
- ✅ La recette ne disait ni ce qu'est une recherche, ni où lire les vues (la recherche sur le web ne les montre pas) :
  la page de résultats de YouTube, un nombre arrondi compte comme lu ; « 8 à 15 sujets par thème » était irréaliste avec
  4 recherches (devenu « tous ceux que tes recherches font apparaître ») ; vérifier les faits des 3 idées ne compte plus dans
  les 20 recherches.
- ✅ Les couvertures d'idées ne pouvaient montrer aucune vraie image (carte vue du ciel, photo, autocollant) : `apercu.py`
  donne maintenant au moteur le dossier `medias/` de l'idée ou de la vidéo, comme au montage. Cela vaut aussi pour les
  images des 3 accroches de chaque vidéo.
- ✅ `etat.py` acceptait une première idée sans couverture : il la refuse.
- ✅ « Et si » était interdit avec le corps, les animaux, les villes, alors que sa recette les conseillait et que ce sont
  ses sujets qui marchent le plus : ouvert à corps (jamais un conseil de santé), animaux, plantes, villes, technologie,
  pourquoi.
- ✅ Contradictions tranchées : le premier pays de « De chaque pays » est celui qui surprend le plus (les 2 premières
  secondes passent avant tout) ; une photo de plat détourée en autocollant est permise, posée telle quelle non ; « Tu fais
  N sur N ? » est la forme du jeu, pas une phrase d'exemple ; l'exemple « De chaque pays » dit qu'il date d'avant la règle
  « 2 ou 3 choses par pays » ; le dossier d'enquête dit quoi montrer pour une affaire criminelle (aucune photo de
  personne) et hors de France (la vraie Terre vue du ciel, ou pas de carte) ; le champ `format` d'une idée est défini.
- ✅ `noms.py --help` cherchait un pseudo « --help » sur YouTube.
- ✅ L'identité de la chaîne n'était reprise que par un tiers des styles : la couleur vive de la chaîne remplace maintenant
  le jaune de Clap dans « Et si », « Tu préfères », « A contre B », le top et avant/après (vu à l'image).
- ✅ Fausses alertes vérifiées : la clé Pixabay est au même endroit partout ; deux aperçus en même temps ne se mélangent
  pas (chacun attend son tour) : le mélange venait de ma manipulation pendant l'essai, pas de Clap.

**Ce que le relecteur a trouvé, et ce qui est corrigé** :
- ✅ Les titres du dossier d'enquête, des styles cartes et du dessin qui prend vie étaient sous les onglets de TikTok
  (vu sur les couvertures) : descendus à 190 et 262 px, vus à l'image.
- ✅ Le dessin qui prend vie commençait à moitié tracé : l'image d'arrivée paraissait vide. Désormais aux trois quarts et
  reconnaissable, dans une scène qui remplit la page.
- ✅ Les premières phrases racontaient l'angle que tout le monde a déjà pris : la recette exige maintenant le détail neuf
  (`angles_pris` de la carte), aussi pour les 3 idées de la mise en route.
- ✅ Les jeux étaient trop faciles ou donnaient un indice (« le 5e est plus petit que Paris » désigne Monaco ; « la réponse
  évidente est toujours fausse ») : la phrase qui pique ne donne jamais d'indice, une question sur trois piège, un piège
  annoncé ne vaut que pour une question.
- ✅ Les listes de sujets oubliaient les grands classiques et prenaient des sujets hors du croisement des thématiques
  (Waterloo sur une chaîne de cuisine et d'histoire) : la recette commence par les classiques et cherche au croisement.
- ✅ Aucun nom n'atteignait 8/10 (« Casserole d'Histoire » : « traîner des casseroles ») : un nom se comprend seul, sans
  double sens, noté 8 au moins.
- ⬜ Le bandeau « Tu fais N/N ? » est à 190 px : le relecteur le juge encore sous les onglets. Je ne le descends pas sur ce
  seul avis : la zone sûre se vérifie sur un vrai téléphone. 👁
- ⬜ Refaire les 3 chaînes d'essai avec les consignes corrigées, pour vérifier que les défauts ont disparu.

## Les vidéos d'essai par style (10 décembre)

Chaque vidéo est faite comme Clap la fait (voix gratuite, 0 €), regardée image par image par celui qui l'a faite, puis jugée
par un autre agent qui ne l'a pas faite et ne reçoit que les planches, la couverture et le texte.

| Style | Chaîne, sujet | Durée | Note du juge | Où il ferait défiler |
|---|---|---|---|---|
| quiz | quiz du monde, records des pays (4 questions, un piège) | 35,1 s | 5,5 / 10 | vers 2 s : « que du texte sur fond uni, sans image » |
| objets | cuisine et histoire, la tarte remplie d'eau de 1929 | 31,5 s | 6,5 / 10 | vers 6 à 9 s : 15 s de contexte avant le secret promis |
| dessin | affaires criminelles, le coton-tige qui a fait tomber le tueur du Golden State | 31,4 s | 7 / 10 | vers 25 s : une cellule grise et vide |
| histoire_ecran | affaires criminelles, le col Dyatlov | 32,3 s | 5,5 / 10 | vers 11 s : une liste de pistes sur des sapins sans rapport, aucune vraie image de l'affaire |
| reel | quiz du monde, les plats qui ne viennent pas du pays qu'on croit | 32,5 s | 6 / 10 | vers 16 s : un pont, une pagode, une grande roue au lieu des plats |
| top | cuisine et histoire, ce que Napoléon a mis dans ton assiette | 35,4 s | 5,5 / 10 | vers 4 à 5 s : un tableau flou et un « ? », on ne sait pas de quoi parle le Top |
| etsi | cuisine et histoire, et si tu tombais dans l'eau du Titanic | 28,2 s | 5 / 10 | vers 3 à 4 s : image presque figée, sous-titres gris illisibles, « un tableau de chiffres regardé de loin » |
| chaquepays | quiz du monde, les décorations de Noël de chaque pays | 23,7 s | 6 / 10 | vers 9 à 12 s : après l'Ukraine, que des choses que tout le monde connaît |
| dossier | affaires criminelles, le Mary Celeste | 36,0 s | 6,5 / 10 | vers 8 s : une carte bleue sans nom ; l'accroche donne déjà l'explication |
| peur | affaires criminelles, l'homme de Somerton | 34,0 s | 6 / 10 | vers 9 s : la date et le lieu après une liste ; les pièces les plus fortes (le code, la cause de la mort, le nom de 2022) manquent |
| emojis | quiz du monde, deviner le pays par sa fête | 37,0 s | 6 / 10 | vers 2 à 3 s : la voix redit l'accroche puis le défi, et les deux premières devinettes sont trop faciles |
| dessinvie | saveurs et histoire, les frites en forme de petits poissons | 32,0 s | 6 / 10 | vers 4 à 5 s : page pâle presque vide et « d'après une légende » qui fait retomber l'enjeu ; le vrai débat (frite belge ou parisienne) manque |

Ce que ces trois vidéos ont appris à Clap (corrigé, avec contrôles automatiques) :
- **Quiz** :
  - une vraie image derrière chaque question (`image`), qui montre le sujet, jamais la réponse ;
  - toutes les réponses sont à l'écran avant le compte à rebours ;
  - la réponse lue n'est plus surlignée en blanc (on la croyait choisie) : seule sa lettre bat ;
  - l'écran de fin est plein dès sa première image ;
  - un nombre ne se coupe plus en fin de ligne ;
  - le piège annoncé n'est jamais marqué sur sa question ;
  - 3 leviers suffisent pour l'accroche d'un jeu.
- **Une seule règle là où il y en avait deux** :
  - la première question avant 1,5 s, partout ;
  - quelque chose de neuf toutes les 1,5 à 2 s, partout ;
  - la première phrase d'un quiz dit le défi avec son thème ;
  - les nombres en chiffres dans `texte.txt` suffisent pour les sous-titres.
- **Objets** :
  - la promesse de l'accroche se tient avant la moitié ;
  - ce que la voix nomme se voit au même moment ;
  - jamais un mot de métier sans l'expliquer ;
  - une fin sur une sensation.
- **Affaires criminelles** : dès les 3 premières secondes, le nom sous lequel le public connaît l'affaire, et son ampleur.
- **Le juge des accroches** donnait 0 puis 9 à la même accroche quand il devait chercher lui-même un fait. Les faits des
  accroches sont maintenant rangés avant le jugement.
- **Les outils** :
  - le contrôle de la voix dit en clair ce qui manque ou ce qui est en trop ;
  - l'outil d'écriture de l'état prévient qu'il efface son fichier ;
  - le message d'un moteur pas prêt ne parle plus d'ElevenLabs pour une voix gratuite ;
  - la zone que cachent les applications est écrite en chiffres (texte qui compte à y ≥ 190).
- **Fausses alertes vérifiées** :
  - un bruitage qui « dépasse » son plan de 0,3 s : c'est le fondu voulu au changement de plan ;
  - « la question 1 n'arrive qu'à 2 s » : elle arrive à 1,45 s ; la planche ne montre qu'une image par seconde.
- **Limite de cet ordinateur** : CosyVoice (la voix qui joue le ton) n'y tourne pas. Les trois vidéos ont donc la voix
  gratuite d'avant, plus plate. 👁 À réécouter chez le propriétaire.
- **Styles à vraies images** (histoire à l'écran, vidéo réelle) :
  - une histoire vraie montre ses vraies images d'archives, du domaine public, sauf ce qu'interdit la règle des affaires criminelles ;
  - on voit ce dont la voix parle, jamais une carte postale à la place ;
  - jamais une image qui contredit la voix ;
  - une histoire vraie dit où et quand dès les premières secondes.
- **Histoire à l'écran** :
  - la phrase au centre se coupe au sens, jamais sur « de » ou « leur » ;
  - c'est elle qui tient le rythme, et le fond ne change qu'à chaque grande étape (la règle du rythme la contredisait).
- **L'outil d'images** :
  - il ne retélécharge plus la même vidéo (4 copies de 50 Mo à l'essai) ;
  - il ramène toute vidéo de plus de 15 Mo à 20 s sans le son (17,6 Mo → 2,3 Mo, essayé).

  À l'essai, ces fichiers avaient rempli tout le disque de l'ordinateur.
- **La banque de bruitages** : « une tempête de vent » était reliée à un bruit d'eau. Le lien est retiré.
- **Top 5** :
  - l'ouverture est pleine dès la première image, avec le sujet du classement écrit et une image nette de son sujet derrière ;
  - le rang et les textes restent sous la zone que cachent les applications et à l'écart des boutons de droite ;
  - chaque place a sa surprise, et la fin montre le numéro 1 en vrai.
- **Vraies images d'époque** : l'outil d'images prend maintenant aussi les images d'archives libres de Wikimédia Commons
  (gratuit, sans clé, licence et crédit notés). Une invention de 1810 se montre avec son image d'époque, jamais avec une
  boîte de conserve moderne. **Limite de cet ordinateur** : Wikimédia y limite fortement les demandes ; une image a été
  trouvée et sa licence bien lue, le reste n'a pas pu être essayé ici. 👁 À essayer chez le propriétaire.
- **Sous-titres** : plus jamais un mot seul en bas de l'écran (simulé sur la vidéo Top 5 : aucun mot seul).
- **Deux textes au plus en même temps à l'écran**, et jamais la même mention deux fois.
- **Un tableau ancien d'un personnage historique** est permis (sauf affaires criminelles) : la règle « aucun visage réel »
  visait les personnes d'aujourd'hui.
- **Une erreur grave sur la carte du monde, corrigée** : les frontières rangeaient la Crimée avec la Russie. Toute carte de
  Clap la montre maintenant ukrainienne, comme le reconnaît l'ONU, sans retouche à la main (contrôle automatique).
- **Wikimédia refusait Clap** parce que sa signature ne donnait pas de contact : elle donne maintenant le site et l'adresse
  de contact de Clap (pas celle du client).
- **Les textes du haut** de « Et si… », « Astuce », « Peur » et des cartes descendent sous les onglets des applications
  (190 px) ; les sous-titres d'« Astuce » et les petits sous-titres remontent au-dessus de la légende (1510 px). Vérifié sur
  une image de chaque style.
- **Les petits sous-titres** ont une bande sombre derrière eux : sur un fond clair, le blanc se lisait gris.
- **La couverture** se fait sans sous-titres (un bout de phrase collé dessus ne donne pas envie de cliquer), avec un repli
  sur l'ancienne façon si ce rendu échoue. 👁 Vérifié au prochain montage.
- **Et si…** : mettre le spectateur dedans (le moment fort vu de ses yeux), un élément neuf toutes les 1,5 à 2 s (la recette
  disait encore 2 à 4 s), une chute qui ne redit jamais la première phrase ; un drame ancien se traite sobrement, un drame
  récent jamais. Un style de la chaîne qui ne va avec aucun de ses sujets prend le sujet permis le plus proche du thème.
- **De chaque pays** : durée courte par défaut (la recette disait « moyenne »), 6 à 8 pays, des choses qui étonnent, le nom
  du pays au moment où la voix le dit.
- **Mystères** : jamais l'explication dans l'accroche ; la piste arrive aux deux tiers comme un retournement.
- **Top 5 et outil d'écriture** : un verrou d'accroche en deux phrases n'est plus signalé à tort.
- ⬜ Refaire le quiz avec des images, pour vérifier que la note monte.
- ⬜ Faire les 25 autres styles.

## Preuve (à faire, gratuitement)

- ✅ **3 chaînes d'essai** très différentes, dont une d'affaires criminelles, avec leur carte de la demande et la preuve de
  chaque idée : affaires criminelles (sombre), quiz du monde (vif), cuisine et histoire (chaud). Jugées par un relecteur
  séparé ; corrections faites (ci-dessus).
- ⬜ **Au moins une vidéo d'essai par style** (32 styles), avec l'ancienne voix gratuite ici (👁 à réécouter chez le
  propriétaire avec la vraie). Chacune est regardée image par image, puis jugée par un agent séparé qui ne l'a pas faite et
  dit s'il ferait défiler, et pourquoi ; puis corrigée jusqu'au niveau des meilleurs.
- ⬜ **Une relecture critique de tout Clap** par un regard séparé, puis les corrections.
- ✅ **Un relecteur séparé a relu cet audit** (10 décembre) : voir « Ce que le relecteur indépendant a trouvé ».
- ⬜ **Un compte rendu honnête** : fait, vu de mes yeux, pas vérifiable ici.

## Journal

- **10 décembre** : envoyés sur la branche de travail :
  - les sujets prouvés, les affaires criminelles, l'ouverture des jeux, le rythme, la durée et le bilan ;
  - l'identité visuelle ;
  - les repères mondiaux, le parcours dans la page, les sous-titres, la mini-série et la vidéo longue.
  
  Tous les contrôles de Clap sont verts.
- **10 décembre, après la relecture** : la preuve de demande resserrée (une vidéo à 100 000 vues lues), la pastille de la
  mini-série descendue sous les onglets, l'audit corrigé là où il exagérait, l'ordre revu, la question des 10 chaînes posée
  au propriétaire.
