# Clap et les conditions d'Anthropic et de YouTube (audit, point 7)

Note du 12 décembre 2026, pour le vendeur. Elle ne part pas dans les copies vendues. **Je ne suis pas juriste.** Ce qui suit
vient de ma lecture des textes, résumée de mémoire, sans relecture de leur version du jour. Les points marqués « à faire
confirmer » doivent être confirmés par écrit par la plateforme, ou par un avocat, avant de compter dessus.

## 1. Anthropic (Claude)

**Comment Clap s'en sert aujourd'hui.** Clap lance le programme officiel Claude Code, installé par le client et connecté à
**son** abonnement Claude, sur **son** ordinateur. Le serveur retire volontairement `ANTHROPIC_API_KEY` de l'environnement
(`app/serveur.mjs`, `outils/juge_debut.py`) pour que rien ne soit facturé à l'usage par erreur. Jusqu'à 3 demandes tournent en
même temps, plus les juges (juge des accroches, juge de clarté, juge du début, relecteur).

**Le point flou.** À ma connaissance :
- Les conditions des abonnements (Pro, Max) interdisent l'accès « automatisé » aux services, sauf avec une clé d'API ou là où
  Anthropic le permet expressément. Claude Code lui-même est permis avec l'abonnement.
- La documentation de l'Agent SDK dit qu'un développeur tiers ne peut pas proposer la connexion claude.ai ni ses limites
  d'utilisation dans son produit sans accord préalable, et doit passer par une clé d'API.

Clap ne propose pas de connexion claude.ai : c'est le client qui se connecte à Claude Code. Mais Clap pilote Claude Code sans
personne derrière l'écran, plusieurs fois en parallèle. **On ne sait pas, à la lecture seule, si c'est permis. À faire
confirmer.**

**Ce qu'on peut faire sans changer le modèle (le client utilise son propre Claude, Clap se vend une fois), sans frais :**
1. **Demander par écrit à Anthropic** (support ou ventes) en décrivant Clap tel qu'il est : programme vendu une fois,
   installé chez le client, qui lance le Claude Code du client avec son abonnement. Une réponse écrite tranche. C'est la
   seule vraie protection ; elle ne coûte rien. **C'est ce que je recommande en premier.**
2. **Laisser au client le choix de sa clé d'API** (conditions commerciales, où l'usage automatisé est clairement permis) :
   aujourd'hui la clé est retirée exprès. Une case dans Coulisses (« J'utilise ma clé Anthropic ») suffirait ; l'abonnement
   resterait le choix par défaut. Le modèle ne change pas (le client paie toujours son propre Claude), mais la clé se paie à
   l'usage : à proposer, jamais à imposer. Pas fait : cela touche à l'argent du client, ça se décide avec toi.
3. **Rester sobre** : un seul juge par étape, pas de relance automatique d'un juge qui échoue, et 1 à 3 demandes en même temps
   selon l'ordinateur (déjà le cas depuis 3.04). Le juge du début fait 3 appels courts par montage.
4. **Ne jamais présenter Clap comme un produit d'Anthropic** : déjà le cas (Clap ne nomme pas Claude au client, sauf pour son
   compte et ses limites).

## 2. YouTube

**Ce qui pose problème.** À ma connaissance, les conditions de YouTube interdisent de télécharger une vidéo sans bouton de
téléchargement fourni par YouTube, et d'accéder au site par un programme (robot, lecture des pages) sans autorisation écrite,
sauf les moteurs de recherche publics. Trois outils de Clap le font :
- `outils/decortiquer.py` lit la page des résultats de recherche, télécharge les 5 Shorts (yt-dlp), les transcrit, puis les
  efface ;
- `outils/noms.py` ouvre la page `youtube.com/@pseudo` (et `tiktok.com/@pseudo`) pour savoir si un nom est pris ;
- `outils/demande.py` passe déjà par l'interface officielle quand une clé YouTube existe.

L'effacement immédiat et l'absence de compte ne rendent pas le téléchargement permis.

**Ce qui est fait (3.21) : le mode conforme**, sans frais, sans rien enlever. Il s'allume par `--conforme`,
`CLAP_YOUTUBE_CONFORME=1` ou `donnees/conformite.json` = `{"youtube_sans_telechargement": true}` :
- aucune page de YouTube ni de TikTok n'est ouverte par un programme, rien n'est téléchargé ;
- avec une clé YouTube (gratuite, l'interface officielle) : la recherche des Shorts les plus vus, avec leur titre, leurs vues
  et leur durée ; le contrôle des noms (`channels`, `forHandle`) ;
- sans clé : les liens de preuve de la carte de la demande (trouvés par une recherche sur le web) ;
- Clap calque alors la construction d'après les titres, les durées et ce qu'il sait des Shorts qui marchent : il perd la
  transcription et les coupes mesurées image par image. La qualité du calque baisse un peu ; l'accroche, le juge du début et
  le contrôle ne changent pas.
- Testé : `tests/clap-decortiquer.test.ts` (aucune page lue, aucun téléchargement, vidéo de plus de 3 min écartée, repli
  sur la carte sans clé, contrôle des noms par l'interface).

**Le quota gratuit** de l'interface YouTube est, à ma connaissance, de 10 000 unités par jour et par clé ; une recherche en
coûte 100, une lecture des statistiques 1. Une vidéo (une ou deux recherches) en coûte donc 100 à 200 : environ 50 vidéos par
jour et par client, largement assez. À faire confirmer sur la console Google du client.

**Recommandation** : allumer le mode conforme **par défaut** dans les copies vendues. Je ne l'ai pas fait seul : c'est un
changement visible (calque un peu moins précis) et une question de responsabilité, qui est la tienne. L'ancien mode reste
possible pour ta copie personnelle.

**Décision du propriétaire (12 décembre 2026) : « Non on allume pas ça ».** Le mode conforme reste éteint dans toutes les
copies ; Clap continue de télécharger les 5 Shorts les plus vus comme avant. La question ne se repose pas.

## 3. Ce qui reste ouvert

- Réponse écrite d'Anthropic sur l'usage de l'abonnement par Clap (point 1.1).
- Avis d'un avocat sur l'ancien mode de `decortiquer.py` si tu veux le garder dans les copies vendues.
- TikTok : en mode conforme, le contrôle des pseudos TikTok répond « inconnu » ; Clap vérifie alors par une recherche sur le
  web, comme il le fait déjà quand TikTok ne répond pas.
