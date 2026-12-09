# Clap — l'atelier de vidéos animées

Clap fabrique de petites vidéos animées verticales (TikTok, YouTube Shorts, Reels) avec Claude : histoires vraies et
absurdes, « Et si… », « Pourquoi… », sketchs. Tu choisis sur une page, Claude écrit, vérifie les faits, fait la voix,
dessine, monte et prépare la publication.

## Les deux offres

- **Clap Créateur** : Claude fabrique tes vidéos, qui avancent toutes seules jusqu'à tes deux décisions : « Je paie la
  voix » et « Je publie » (les 31 styles, l'écriture travaillée, le contrôleur, plusieurs chaînes, tout Clap sur ton téléphone).
- **Clap Pilote** : tout Créateur, plus la partie automatique : l'interrupteur Pilote (Clap prend tes deux décisions dans
  ton plafond), les vidéos du jour lancées toutes seules, publication sur les réseaux, lecture des
  vues, amélioration et heures ajustées toutes seules, et tes vidéos dans d'autres langues (traduites, adaptées et lues par une
  voix du pays). On passe de Créateur à Pilote en payant la différence : la nouvelle
  clé s'entre dans Coulisses › Aide, et le bouton « Installer Clap Pilote » fait le reste.

Clap est **mis à jour à vie** pour rester compatible avec les réseaux. Les **nouveautés** (nouveaux styles, nouvelles
fonctions) sont en option, à l'unité, dans l'onglet « Nouveautés » : tu paies une fois, tu colles la clé reçue, elle s'installe.

Au premier lancement, Clap te demande ta **clé de licence** (dans l'e-mail reçu après l'achat). Elle marche sur 2
ordinateurs. Les nouvelles versions s'installent d'un clic : Coulisses › Aide › Mettre à jour (tes chaînes et tes vidéos ne bougent pas).

## Ce qu'il te faut

- Un ordinateur **Mac, Windows ou Linux**.
- **Claude Code** (il faut un abonnement Claude : https://claude.com/pricing).
- Un compte **ElevenLabs** pour les voix (https://elevenlabs.io/pricing).
- Rien d'autre à installer avant : « Installer Clap » s'occupe de tout (Node, Python, Claude Code, la transcription).

## Ce que ça te coûte chaque mois, en plus de Clap

Sois au clair avant de te lancer : Clap ne contient pas ces abonnements.
- **Ton abonnement Claude** (Claude Code fait tout le travail). Prix sur https://claude.com/pricing.
  Clap utilise ton forfait (Pro ou Max), jamais l'API facturée à l'usage. Ton forfait a des limites d'utilisation : si
  tu fabriques beaucoup de vidéos par jour, Claude peut devoir attendre que ta limite se recharge.
- **Ton abonnement ElevenLabs** (les voix). Prix sur https://elevenlabs.io/pricing. Clap compte environ 0,30 € pour
  1000 caractères, soit environ 0,30 € pour une vidéo de 45 secondes : c'est une estimation, ton forfait réel décide.
- **Si tu veux la publication automatique : Post for Me**, 10 $ par mois, tous tes réseaux et toutes tes chaînes compris,
  jusqu'à 1 000 publications par mois (prix sur https://www.postforme.dev/pricing).
- Tout le reste (dessins, musiques, montage, sous-titres) est gratuit et tourne sur ton ordinateur.

## Installer (une seule fois)

Le dossier décompressé ne montre que trois choses : **« Installer Clap »**, **« Lancer Clap »** et **« Lis-moi.txt »**. Rien
d'autre, même sous Windows : tout Clap est rangé **dans** le fichier « Installer Clap » lui-même (environ 12 Mo). Il y a un
paquet pour Windows et un pour Mac (le paquet Mac marche aussi sous Linux).

1. Décompresse le fichier téléchargé.
2. Double-clique sur **« Installer Clap »**. C'est tout : 5 à 15 minutes, environ 1 Go téléchargé la première fois, aucune
   question, aucun mot de passe. La fenêtre montre les étapes (« 1/6 Préparation… ») avec le temps qu'il faut, et, si quelque
   chose ne va pas, ce qu'il faut faire en une phrase. Clap se range dans ton dossier personnel (`C:\Users\<toi>\Clap` sous
   Windows, `~/Clap` sur Mac), installe ce qui lui manque (Node, Python, Claude Code, la transcription), crée son icône, puis
   s'ouvre tout seul. Juste avant, il te propose de supprimer le dossier téléchargé, qui ne sert plus (sous Windows, il part à
   la corbeille) ; rien n'est supprimé si tu dis non.

Dans le dossier téléchargé, « Lancer Clap » ouvre Clap s'il est déjà installé, et lance « Installer Clap » sinon. Le dossier
installé (`C:\Users\<toi>\Clap` ou `~/Clap`) montre « Lancer Clap », « Lis-moi.txt » et « Mes vidéos Clap » (le reste est dans
son dossier caché, « .clap »).

**La première fois seulement**, ton ordinateur se méfie d'un fichier téléchargé :
- sur **Windows** : « Windows a protégé votre ordinateur » › **Informations complémentaires › Exécuter quand même** ;
- sur **Mac** : si « Installer Clap » ne s'ouvre pas, **Réglages Système › Confidentialité et sécurité › Ouvrir quand même**
  (sur un Mac plus ancien : clic droit › Ouvrir) ; si le Mac demande si Terminal peut accéder à un dossier : « Autoriser ».

## Utiliser

Clap s'installe comme une application :
- **Windows** : l'icône **Clap** sur le Bureau et dans le menu Démarrer (pour la barre des tâches : menu Démarrer › clic droit
  sur Clap › « Épingler à la barre des tâches » ; Windows ne laisse aucun programme s'y épingler tout seul).
- **Mac** : l'application **Clap** dans le dossier Applications de ton dossier personnel (et sur le Bureau) ; fais-la glisser
  dans le Dock pour l'avoir toujours sous la main.

Clap s'ouvre dans **sa propre fenêtre**, sans barre d'adresse (Edge ou Chrome en mode application ; sinon ton navigateur
habituel). Son adresse, quand elle se voit : http://clap.localhost:4317 (secours : http://localhost:4317). Il travaille en
arrière-plan, sans fenêtre noire : fermer sa fenêtre ne l'arrête pas, et un nouveau clic sur l'icône la rouvre. Pour l'arrêter
tout à fait : **« Quitter Clap »** (Coulisses › Aide). Au même endroit, **« Démarrer Clap avec l'ordinateur »** (coché d'office
avec Clap Pilote, qui ne travaille que si Clap tourne ; décoché avec Clap Créateur).

« Lancer Clap », dans le dossier, fait la même chose que l'icône, et répare tout seul ce qui manque : on n'a jamais à relancer
l'installation. Tes vidéos sont dans le dossier **« Mes vidéos Clap »**.

**La première fois seulement**, la page te guide pas à pas : ta clé de licence, puis la connexion à ton compte Claude (« Relier
mon compte Claude » : la page de Claude s'ouvre, tu cliques « Autoriser » ; si elle te montre un code, tu le colles dans Clap),
puis ta clé ElevenLabs (et ta clé Pixabay gratuite), collées dans la page. Elles restent sur ton ordinateur.

La page est un **plateau de tournage**, en cinq vues :
- **Plateau** : une bande de film à 6 cases (Idée, Écrite, Voix, Montée, Contrôlée, Publiée). Chaque vidéo y avance toute
  seule, et la carte dit ce que Clap fait en ce moment (« J'écris… », « Je monte… », « En attente du contrôleur »). Une
  pastille **« À toi »** marque les seules cartes qui t'attendent. En dessous : tes idées en réserve (« Tourner » en un clic,
  « Ce qui fait parler cette semaine ») et ta semaine (prochaine diffusion, voix payées ce mois-ci, objectif).
- **Salle de montage** : une vidéo à la fois. **Décision 1, la voix** : 3 accroches côte à côte (la première phrase et la
  première image ; en changer réécrit le texte gratuitement), le story-board (chaque phrase avec ce qu'on voit), les faits
  vérifiés, et le bouton **« Je paie la voix · 0,33 € »** (une confirmation, puis Clap enregistre, monte et fait contrôler).
  **Décision 2, la publication** : le tampon du contrôleur, les textes (titre, description, texte TikTok, commentaire,
  chacun avec « Copier » et modifiable), le son TikTok conseillé, les réseaux, puis **« Je publie à son créneau »** ou
  **« Je publie maintenant »**. Et partout : **« Dire quelque chose à Clap »** (une nouvelle voix se paie toujours après
  accord). Les styles sans voix (SMS à lire, balle, course, illusion) n'ont pas de paiement.
- **Programme** : la grille de la semaine, comme à la télé (un créneau par heure de publication) ; on glisse une vidéo
  vers un autre créneau (au doigt : la toucher, puis toucher le créneau), « Prolonger d'un mois », tes heures et pourquoi.
- **Bobines** : toutes tes vidéos (toutes, à toi, en tournage, publiées) et la vidéo longue pour YouTube.
- **Coulisses** : ta chaîne (présentations, thématiques et ton, territoire, objectif, goûts), tes vidéos (styles, durée,
  voix avec extraits gratuits, musiques, mascotte), la diffusion (Pilote, publication automatique, Clap sur ton téléphone,
  alertes), l'argent et les clés, les nouveautés et l'aide.
- **À publier** (sur ton téléphone seulement) : tes vidéos validées, à enregistrer, avec leurs textes à copier et « Je l'ai
  publiée ».

**La mise en route tient en un écran** : tu écris en une phrase le thème et le ton de ta chaîne, ou tu choisis en cliquant
à quoi ressemblent tes vidéos (« Tes vidéos ressemblent à… » : les 31 styles, chacun avec une vraie image de vidéo Clap) et
de quoi parle ta chaîne (« Ta chaîne parle de… » : 51 thématiques rangées en 7 familles, avec une recherche « Tape un mot :
foot, Égypte, chats… » ; jusqu'à 8 par chaîne, remontées en haut ; et si aucune ne te va, « Mon sujet à moi » : tu écris
le tien en quelques mots, jusqu'à 3), ou les deux. Une thématique, c'est le sujet ; un style,
c'est la forme : quand tu choisis une thématique, les styles qui ne vont pas avec elle s'estompent (et inversement), avec
une courte explication. La balle qui s'échappe, la course et les illusions n'ont pas besoin de thématique : une chaîne peut
n'avoir que ceux-là. Clap ne marie jamais un style et un sujet qui ne vont pas ensemble. Puis Clap te montre la
**bande-annonce de ta chaîne** : 3 noms (un conseillé), 3 voix de ta bibliothèque ElevenLabs à écouter (extraits gratuits
fournis par ElevenLabs), tes 3 premières vidéos avec leur couverture, et tes présentations YouTube, TikTok et Instagram. Tu
retouches sur place, puis « Tourner ma chaîne ». Rien n'est payé à cette étape. Plusieurs chaînes : clique sur le nom en haut
pour passer de l'une à l'autre ou en ajouter une (chacune a ses vidéos, son programme, sa voix et ses goûts).

**L'interrupteur Pilote** (Clap Pilote), en haut à droite : allumé, Clap prend tes deux décisions à ta place, dans le
plafond de voix par mois que tu fixes par écrit en l'allumant. Au-delà, la carte reste « À toi » avec « Plafond atteint ».

Et aussi :
- **31 styles de vidéo**, pas seulement le dessin animé : images réelles, quiz et défis, histoire à l'écran, conversation
  SMS, vrai ou faux, top 5, l'échelle et les chiffres, carte animée, avant / après, l'origine des expressions, POV. Les
  vraies images viennent de Pixabay (libres de droits, gratuites : il te faut juste une clé gratuite, à coller dans la page).
  Nouveaux et compris dans les deux offres : bonhommes et mèmes, l'astuce du quotidien, « Et si… ? », histoires qui font
  peur, devine avec des émojis, « Tu préfères… ? », A contre B, la balle qui s'échappe, la course éliminatoire, l'histoire
  sur fond hypnotique et les illusions d'optique (les trois derniers calculés par l'ordinateur ; la balle, la course et les
  illusions sont sans voix, donc sans rien à payer).
- **La durée des vidéos** : très courte (15 à 25 s), courte (30 à 45 s), moyenne (45 à 75 s) ou longue (1 min 30 à 3 min),
  pour toute la chaîne ou pour une vidéo précise ; le prix de la voix s'adapte.
- **Thématiques et ton** : ta chaîne parle d'histoire vraie, d'espace, de cuisine, de jeux vidéo, de mythologies, de lois
  absurdes… (jusqu'à 8, parmi 51 sujets en 7 familles : Histoire et passé, Sciences et nature, Le monde, Vie quotidienne,
  Culture et loisirs, Technologie et business, Pour rire et s'étonner, plus jusqu'à 3 sujets écrits par toi), sur un ton tout public, un peu piquant ou très
  décalé. Claude s'y tient pour tes idées et ton programme, toujours avec des styles qui vont avec (la table est dans
  `recettes/styles.md`), et respecte les règles de chaque sujet : jamais d'image ni d'extrait d'une œuvre protégée (cinéma,
  musique, jeux vidéo, livres), jamais de conseil de santé, de conseil pour investir ni de conseil psychologique, les
  batailles racontées sans les glorifier (`recettes/categories.md`). Le contrôleur vérifie ces règles sur chaque vidéo.
- **Pilote** : chaque jour à l'heure choisie, les vidéos du jour de ton programme entrent toutes seules sur le plateau, et
  Clap paie leur voix et les publie dans ton plafond. Le programme se prolonge tout seul d'un mois avant sa fin, et un jour
  manqué (ordinateur éteint) est rattrapé. Avec la publication automatique, Clap lit aussi tout seul les vues de chaque
  vidéo, et Claude en tire des leçons pour les suivantes. Il peut aussi ajuster tes heures de publication d'après tes vues,
  avec des garde-fous (au plus toutes les 2 semaines, 2 h au plus, retour en arrière si les vues baissent) et un bouton
  pour revenir aux anciennes heures.
- **Des vidéos qui retiennent** : chaque style a sa propre façon d'écrire (un quiz, une conversation SMS, un top ne
  s'écrivent pas comme une histoire), avec une accroche travaillée pour les 2 premières secondes. Le texte est relu avant la
  voix, pour corriger gratuitement.
- **Des histoires à toi** : chaque chaîne reçoit un territoire tiré au hasard (régions, époques, domaines) où Claude cherche
  d'abord ses histoires. Il évite les histoires déjà vues partout et celles de tes autres chaînes.
- **La vidéo longue toute seule** : dès qu'une chaîne a 8 minutes de vidéos finies dans le même thème, Clap les assemble
  en une vidéo longue pour YouTube (format paysage, chapitres). Avec Clap Pilote, elle part toute seule sur YouTube le
  lendemain ; avec Clap Créateur, tu la postes toi-même.
- **Le contrôleur** : avant qu'une vidéo soit montrée comme prête ou publiée, Clap la fait vérifier par un second Claude qui
  ne l'a pas fabriquée (faits revérifiés, chaque seconde de l'image, voix complète, silences des quiz, fautes). S'il trouve une
  erreur, Claude la corrige tout seul, puis la vidéo est recontrôlée. Une vidéo non validée ne part jamais sur tes réseaux.
- **Publication automatique** : relie Clap à Post for Me (un service qui ne fait que publier et qui a déjà l'accord des
  réseaux) et tes vidéos validées partent toutes seules sur TikTok, YouTube Shorts, Instagram Reels, Facebook, Threads, X,
  Bluesky et LinkedIn, à l'heure prévue. Tu relies tes réseaux d'un clic depuis Clap.
- **Tout Clap sur ton téléphone** : tu scannes un code, et ton téléphone ouvre Clap en entier (plateau, salle de montage,
  programme, bobines, coulisses, Pilote, « Dire quelque chose à Clap », mise en route), sur le même Wi-Fi que l'ordinateur.
  Tes deux décisions s'y prennent toujours avec une confirmation (« Payer 0,33 € pour la voix de … ? Oui / Non »), comme
  allumer ou éteindre Pilote. L'onglet « À publier » garde tes vidéos prêtes, à enregistrer, avec les textes à copier, un
  bouton « Je l'ai publiée » et l'envoi de tes statistiques. Plus des rappels dans ton agenda à l'heure de chaque publication,
  et des alertes qui, touchées sur le même Wi-Fi, ouvrent la bonne vidéo dans Clap.
- **Tes résultats sans rien taper** : une capture d'écran de tes statistiques suffit, Claude lit les chiffres. Une jauge
  suit ton objectif d'abonnés (1000 par défaut) avec la date estimée.
- **Ce qui marche en ce moment** : Claude cherche ce qui fait parler cette semaine dans le thème de ta chaîne.
- **Vidéo longue** : tes vidéos courtes assemblées en une vidéo YouTube de plusieurs minutes, avec chapitres. Gratuit.
- **Autres langues** : la même vidéo en anglais, espagnol, portugais, allemand ou italien, pour une deuxième chaîne.
- **Mon style** : une mascotte et des couleurs propres à ta chaîne. **Musiques** : 6 musiques libres de droits, et les
  tiennes si tu en as.

Clap t'annonce le prix de chaque voix et attend ton « Je paie la voix » avant de dépenser quoi que ce soit (sauf dans le
plafond de Pilote, si tu l'allumes). Écouter les voix de ta bibliothèque est gratuit.

**Jamais une voix payée pour rien** : à chaque ouverture, Clap vérifie son moteur vidéo avec une vraie vidéo d'essai d'une
seconde, et se répare tout seul s'il manque une pièce. Tant qu'il ne sait pas monter une vidéo sur ton ordinateur, aucune voix
n'est payée (ni par toi, ni par Pilote) : la carte dit « Je prépare d'abord le moteur vidéo, rien n'est payé » et repart
toute seule. Une voix déjà payée n'est jamais repayée : « Reprendre le tournage » termine la vidéo avec elle. L'état du moteur
et le bouton « Vérifier et réparer le moteur vidéo » sont dans Coulisses › Aide.

**Tu avais déjà Clap (2.27 ou avant) ?** Tes chaînes s'ouvrent sur le plateau, et chaque vidéo retombe sur la bonne case.
Ce qui attendait un clic de l'ancien parcours est confié à Clap, sans rien dépenser (un « Je garde ce texte » déjà cliqué
vaut « Je paie la voix » pour le prix qui était affiché). L'ancien état de chaque chaîne reste à côté
(`donnees/comptes/<chaîne>/etat-avant-2.28.json`).

## Clap sur ton téléphone, en sécurité

Tu peux mettre Clap sur l'**écran d'accueil** de ton téléphone : il s'ouvre alors comme une application, en entier (iPhone :
Partager › « Sur l'écran d'accueil » ; Android : menu ⋮ › « Ajouter à l'écran d'accueil »). Il marche sur le même Wi-Fi que
l'ordinateur ; hors de chez toi, ce sont les alertes qui prennent le relais, avec la vidéo jointe.

L'accès n'est ouvert que si tu l'actives (Coulisses › Diffusion), seulement sur le Wi-Fi de ta maison, et seulement avec le
code secret du code QR : le scanner donne au téléphone une clé de session qui ne marche qu'avec ce code. Sans ce code, rien ne
s'ouvre (ni la page, ni tes vidéos). « Changer le code secret » coupe tous les téléphones déjà reliés. Les actions ne sont
acceptées que venant de la page de Clap elle-même, jamais d'un autre site. Tes clés (ElevenLabs, Pixabay, Post for Me), ta
licence, la mise à jour, la connexion à ton compte Claude et « Quitter Clap » restent sur l'ordinateur : sur le téléphone,
ces endroits disent « À faire sur l'ordinateur ». Ton ordinateur peut te demander d'autoriser « node » à recevoir des
connexions : accepte pour les réseaux privés seulement. Ne l'active pas sur un Wi-Fi public.

## Ce qu'il y a dedans (dans le dossier caché « .clap »)

- `app/` : la page de commande et son serveur. `lanceurs/` : ce qui ouvre Clap (icônes, « Lancer Clap », démarrage avec
  l'ordinateur) et range une ancienne installation ; `lanceurs/autonome/` : le début des deux « Installer Clap » (le vendeur y
  ajoute l'archive de Clap avec `emballer.sh`).
- Les **recettes** de Clap (les consignes de Claude) : dans les copies vendues, elles sont **chiffrées** dans `recettes.clap` et
  ne s'ouvrent qu'en mémoire, avec une licence active sur cet ordinateur ; Claude les reçoit par l'outil « recette » au moment
  de chaque demande. Elles ne sont jamais écrites en clair sur le disque. (La copie personnelle du vendeur les garde en clair :
  `CLAUDE.md`, `recettes/`.)
- `moteur/` : le moteur vidéo (Remotion) et la bibliothèque de dessins. `exemples/` : des vidéos complètes à imiter.
- `outils/` : voix, préparation de la voix, rendu, contrôle et réparation du moteur vidéo (`moteur.py`), vidéo longue,
  musiques, mise à jour (`mise_a_jour.py`). `donnees/` : tes comptes, tes vidéos, tes musiques à toi (`donnees/musiques/`).
  `systeme/` : Node, Python et Claude Code installés pour Clap.

**Tu avais Clap 2.34 ?** Tes thématiques restent les mêmes (les 13 d'avant font partie des 50) : rien à refaire. Si tu en
avais coché plus de 8, tu les gardes toutes ; pour en ajouter une, enlève-en d'abord jusqu'à revenir à 8.

**Tu avais Clap 2.33 ?** Les thématiques « Hypnotique et satisfaisant », « Jeux et défis », « Duels et comparaisons » et
« Courses et compétitions » étaient en fait des formes de vidéo : elles deviennent tes styles préférés (illusions et balle qui
s'échappe ; émojis, « Tu préfères », quiz, vrai ou faux ; A contre B, avant / après, chiffres ; course), sans rien perdre. Ton
ancien code QR ouvre maintenant tout Clap sur ton téléphone.

**Tu avais Clap 2.32 ?** « Mettre à jour » installe la nouvelle version ; l'ancien petit « Installer Clap » quitte le dossier
installé, et l'icône de Clap (Bureau, menu Démarrer, barre des tâches, Clap.app sur Mac) est refaite avec la nouvelle image.

**Tu avais Clap 2.31 ou avant ?** « Mettre à jour » installe la nouvelle version comme d'habitude ; au prochain « Lancer Clap », Clap range
tout seul ses fichiers dans le dossier caché (une fois, quelques secondes ; il te demande de fermer d'abord l'ancienne fenêtre
Clap si elle est ouverte), garde tes chaînes, tes vidéos, tes voix payées, tes clés et ta licence, crée son icône et s'ouvre.
Avec une licence, Clap la revérifie une fois avec Internet avant de reprendre le travail.

## Licences — à lire

- **Clap** : voir `LICENCE.md` (usage illimité pour tes vidéos, revente interdite).

- **Remotion** (le moteur vidéo) est gratuit pour un particulier ou une entreprise de 3 personnes au plus. Au-delà, il faut
  une licence Remotion (https://www.remotion.dev/license). Elle n'est pas comprise dans Clap.
- La police **Lilita One** est sous licence SIL Open Font License (`moteur/public/OFL-Lilita.txt`).
- Le dessin des codes à scanner utilise « QR Code Generator » de Kazuhiko Arase (licence MIT, `app/qrcode.js`). QR Code est
  une marque déposée de DENSO WAVE INCORPORATED.
- La police **Inter** est sous licence SIL Open Font License (`moteur/public/polices/OFL-Inter.txt`), comme **Baloo 2**,
  **Bricolage Grotesque**, **Instrument Sans**, **Caladea** et **Noto Color Emoji** (licences à côté, dans
  `moteur/public/polices/OFL-*.txt`). Les cartes utilisent
  d3-geo et topojson-client (licence ISC) et les contours du monde de world-atlas (licence ISC, données Natural Earth).
- Les photos et vidéos de **Pixabay** sont sous la licence de contenu Pixabay : utilisables gratuitement, y compris pour des
  vidéos monétisées, sans obligation de citer ; on ne revend pas les fichiers seuls.
- Les musiques et bruitages du kit sont fabriqués par le code de Clap : tu peux les utiliser dans tes vidéos, y compris monétisées.
- Les voix ElevenLabs : vérifie que ton abonnement ElevenLabs autorise l'usage commercial avant de monétiser tes vidéos.
- Les faits sont vérifiés par Claude, mais tu restes responsable de ce que tu publies.
