# Ce qui cartonne dans le monde, thématique par thématique

Relevé du 10 décembre 2026 (une trentaine de recherches sur le web : presse, Guinness, Wikipédia, pages de statistiques de
chaînes). **Ce sont des points de départ pour la carte de la demande** (`recettes/demande.md`), jamais une preuve à elle
seule : chaque idée garde sa propre `preuve`, trouvée par `outils/demande.py` et la recherche de la mise en route. Ni YouTube
ni TikTok ne publient de classement par thème ; un chiffre ci-dessous vient de la source citée, rien de plus. « Pas de
source » veut dire qu'aucun exemple chiffré n'a été trouvé : la carte de la demande cherche alors elle-même, et ne propose
rien sans preuve. **Jamais un de ces chiffres dans une vidéo ni dans un texte pour le client** (ils servent à choisir, pas à
raconter), et jamais le titre, le texte ou les images d'une de ces vidéos recopiés.

## Ce qui vaut pour toutes les thématiques

- **Le modèle des vidéos courtes qui font le plus de vues sans visage : une question dès la première seconde, la réponse,
  et la vidéo s'arrête dès qu'elle y a répondu.** Zack D. Films (environ 30 millions d'abonnés, uniquement des vidéos de 23
  à 54 s, durée médiane 35 s) : « How Stitches Work », 253 millions de vues en 31 s
  ([analyse](https://danielrusnok.substack.com/p/how-a-faceless-channel-engineered),
  [statistiques](https://vidiq.com/youtube-stats/channel/@zackdfilms/videos/)). C'est la forme de base des styles
  `dessin`, `reel`, `explique`, `pourquoi` et `savais` : jamais d'introduction, jamais de remplissage après la réponse.
- **Les grandes chaînes de quiz, de peur, d'affaires criminelles et de comparaisons de tailles vivent surtout de vidéos
  longues.** En vidéo courte, ce qui marche est plus serré : une seule scène, une seule affaire, un seul duel.
- **Les sujets que le monde entier cherche le plus** (pages Wikipédia les plus lues depuis 2008, Fondation Wikimédia) : la
  Seconde Guerre mondiale (196 M), la Première (156 M), Élisabeth II (253 M), Cristiano Ronaldo (209 M), Elon Musk
  (197 M), Michael Jackson (168 M), Game of Thrones (166 M), Freddie Mercury (134 M)
  ([Popular Science](https://www.popsci.com/technology/most-popular-wikipedia-entries/)).
- **Le Short le plus vu au monde est un exploit sportif** : « BEST Duo Trick Shots » (@ColinAmazing), 3,68 milliards de vues
  selon Guinness en septembre 2025 ([Guinness](https://www.guinnessworldrecords.com/world-records/771115-most-viewed-youtube-shorts-video)).
- **Les faux faits font des vues et tuent les chaînes** : astuces, lois bizarres, « faits de psychologie », faits divers
  inventés par IA sont dénoncés par la presse (AFP, RTBF). Chez Clap, chaque fait a ses deux sources : c'est ce qui permet
  de reprendre ces sujets qui marchent sans tromper personne.

## Histoire et passé

| id | ce qui a cartonné (sources) | forme qui marche | demande |
|---|---|---|---|
| `histoire` | Titanic et Pompéi ; la vague « Tu te réveilles à Pompéi le jour de l'éruption » début 2025 ([The Tab](https://thetab.com/2025/02/18/from-the-titanic-to-the-plague-heres-an-explainer-of-the-pov-wake-up-ai-tiktok-trend)) ; les deux guerres mondiales (Wikipédia) | « tu y es » (pov), le récit d'un moment, la liste de ratés | forte |
| `mysteres` | le col Dyatlov a lancé MrBallen sur TikTok ([Fortune](https://fortune.com/2026/11/11/ex-navy-seal-mrballen-content-creator-founder-story-siriusxm-youtube-tiktok/)) | une histoire vraie qui bascule d'un coup, environ une minute | forte |
| `peur` | Mr. Nightmare (environ 7 M d'abonnés, 99 % des vues en vidéos longues, [OutlierKit](https://outlierkit.com/channel/mrnightmare)) | en court : une seule scène, voix calme, chute qui renvoie au début | forte, beaucoup de concurrence |
| `nostalgie` | les années 90 et 2000 ; Erin Miller, 1,7 M d'abonnés ([NBC](https://www.nbcnews.com/pop-culture/pop-culture-news/millennial-nostalgia-sells-just-ask-influencers-making-livings-rcna47736)) | « tu te souviens de… », objets et habitudes d'une époque | moyenne à forte |
| `vies` | Élisabeth II, Michael Jackson, Freddie Mercury, Elon Musk (Wikipédia) ; pas de source sur les vidéos courtes | un moment décisif d'une vie, jamais la biographie entière | forte (règle : respect, faits dans deux sources) |
| `antiquite` | « À quelle fréquence penses-tu à l'Empire romain ? » (2023, [The Week](https://theweek.com/culture-life/roman-empire-viral-tiktok-trend)) ; Pompéi, gladiateurs | « tu te réveilles à… », la question qu'on pose à quelqu'un | forte |
| `moyenage` | la vague « tu te réveilles à… » a touché la peste (The Tab) ; pas de chaîne chiffrée | pov, la vie quotidienne | moyenne (supposée) |
| `batailles` | les deux guerres mondiales (Wikipédia) ; pas de vidéo courte chiffrée | un moment de bataille raconté sans sang | forte (règle : jamais glorifier) |
| `crimes` | 1er thème des podcasts américains les mieux classés, 34 % des auditeurs en écoutent ([Pew](https://www.pewresearch.org/journalism/2023/06/15/podcast-topics/)) ; Zack D. Films « The Murderer With A Fake YouTube Alibi », 2,34 M de vues en 46 s | une affaire, le détail qui a fait tomber le coupable, ton de journaliste | très forte (règle stricte, `recettes/categories.md`) |

## Sciences et nature

| id | ce qui a cartonné (sources) | forme qui marche | demande |
|---|---|---|---|
| `science` | Zack D. Films (points de suture, 253 M de vues, 31 s) | un fait du quotidien : question à 0 s, réponse, fin | forte |
| `espace` | les « pourquoi » de l'espace vus au quotidien battent les grands sujets (étude d'un vendeur, [Revid](https://www.revid.ai/case-studies/mysteries-of-the-universe)) | « pourquoi… ? » concret | moyenne à forte |
| `animaux` | pas de source chiffrée | les « super-pouvoirs » d'un animal (non vérifié) | forte (supposée) |
| `corps` | le Short des points de suture parle du corps | « ce qui se passe dans ton corps quand… » | forte (règle : jamais de conseil de santé) |
| `volcans` | une tornade qui se forme filmée par un amateur : près de 4,5 M de vues (lien non gardé : à revérifier) ; attention aux fausses vidéos de météo | le phénomène au moment où il arrive | forte au moment d'un événement |
| `oceans` | le direct des grands fonds au large de l'Argentine (2025) suivi par des millions ([Fox 5](https://www.fox5atlanta.com/news/millions-watch-livestream-deep-sea-creatures-argentina-slow-tv-fad)) | une créature des profondeurs, une question | moyenne à forte |
| `dinos` | pas de source sur le thème | — | non vérifiée |
| `plantes` | pas de source | — | de niche (supposée) |

## Le monde

| id | ce qui a cartonné (sources) | forme qui marche | demande |
|---|---|---|---|
| `pays` | JackSucksAtGeography (1,78 M d'abonnés, vidéos courtes de 10 à 55 s) ; les duels entre deux pays (« Does the Philippines Grow MORE Corn Than Italy? », Ranked Earth) ([vidIQ](https://vidiq.com/youtube-stats/channel/@jacksucksatgeography/videos/)) | un pays et une surprise ; un duel entre deux pays, la question dans le titre | moyenne à forte |
| `lois` | une loi bizarre par État américain : l'épisode sur l'Ohio a dépassé 1,2 M de vues ([Fox News](https://www.foxnews.com/lifestyle/viral-video-ohio-parading-ducks-illegal)) ; beaucoup de ces lois sont fausses | la série par lieu | moyenne (vérification stricte) |
| `politique` | les explications courtes d'une règle, d'un vote ou d'un mot du débat (le 49.3, le référendum, la dissolution) ; aucun chiffre relevé ici, la grande recherche de la mise en route les trouve et les prouve | une règle et la fois où elle a servi, en dossier | forte quand l'actualité en parle, à revérifier |
| `langues` | Adam Aleksic, plus de 3 M d'abonnés tous réseaux ([Wikipédia](https://en.wikipedia.org/wiki/Adam_Aleksic)) | un mot et son origine | de niche, fidèle |
| `villes` | pas de source | — | — |
| `lieux` | pas de source | — | — |
| `metiers` | pas de source | — | — |

## Vie quotidienne

| id | ce qui a cartonné (sources) | forme qui marche | demande |
|---|---|---|---|
| `pourquoi` | le cœur de Zack D. Films ; les « pourquoi » du quotidien battent les grands sujets (Revid) | question, réponse, fin : environ 30 s | forte |
| `astuces` | 5-Minute Crafts, Short « savon pour les pieds » à 489 M de vues selon l'entreprise ([Shorty Awards](https://shortyawards.com/14th/x-3)) ; beaucoup d'astuces de ces chaînes sont fausses | une astuce vraie, montrée en entier | forte |
| `cuisine` | B. Dylan Hollis refait des recettes anciennes, des millions de vues par vidéo ([Study Breaks](https://studybreaks.com/tvfilm/b-dylan-hollis)) ; la tarte à l'eau de la Grande Dépression (2022) | une recette d'une autre époque, un plat d'un pays | forte |
| `argent` | thème le mieux payé par la publicité, pas le plus regardé (guides) | une histoire d'argent vraie, jamais un conseil | moyenne (règle : jamais de conseil pour investir) |
| `psycho` | Inna Kanevsky (environ 915 000 abonnés, lien non gardé : à revérifier) corrige les faux « faits de psychologie » | le vrai derrière une idée reçue | forte, pleine de faux faits (règle : jamais de conseil) |
| `couple` | pas de source directe ; la vague « Empire romain » montre que les différences hommes-femmes prises avec légèreté font des vues | un petit test, une situation | — |
| `fabrique` | #factory dépasse 4,5 milliards de vues sur TikTok ([Thomasnet](https://www.thomasnet.com/insights/5-billion-views-and-counting-why-are-factory-tiktoks-trending-thoughts-after-dark/)) | comment c'est fabriqué, étape par étape | forte |
| `compagnie` | pas de source chiffrée | — | — |

## Culture et loisirs

| id | ce qui a cartonné (sources) | forme qui marche | demande |
|---|---|---|---|
| `cinema` | Game of Thrones, les Oscars, les plus gros succès du cinéma (Wikipédia) ; secrets de tournage en 60 s | le détail caché, le secret de tournage, les devinettes en émojis (les films sont la catégorie la plus populaire, selon un guide) | forte (règle : œuvres protégées) |
| `musique` | Michael Jackson, Eminem, Taylor Swift, les Beatles, Freddie Mercury (Wikipédia) | l'histoire derrière une chanson | forte (règle : œuvres protégées) |
| `jeuxvideo` | « Did You Know Gaming? » (anecdotes, secrets cachés) ; pas de chiffres sur les vidéos courtes | le secret caché d'un jeu | forte (supposée ; règle : œuvres protégées) |
| `sport` | le Short le plus vu au monde (trick shots, 3,68 milliards, Guinness) ; Ronaldo et Messi (Wikipédia) | l'exploit impossible, le record | très forte |
| `mode` | pas de source directe ; la mode des années 2000 profite de la nostalgie | — | — |
| `art` | pas de source | — | — |
| `livres` | #BookTok dépassait 309 milliards de vues en octobre 2024 ([Wikipédia](https://en.wikipedia.org/wiki/BookTok)) : surtout des émotions de lecteurs | l'émotion d'un livre, jamais un extrait | forte (règle : œuvres protégées) |
| `mythes` | mythes grecs racontés à la moderne : meilleure vidéo (Héra) 570 000 vues (vendeur, [Revid](https://www.revid.ai/case-studies/myths-modern-mayhem)) | un dieu, une histoire, un ton d'aujourd'hui | moyenne |
| `contes` | pas de source ; probablement un public d'enfants | — | — |

## Technologie et business

| id | ce qui a cartonné (sources) | forme qui marche | demande |
|---|---|---|---|
| `techno` | pas de source précise | — | — |
| `marques` | la fin de Vine et de Musical.ly est très racontée par écrit ; pas de chiffres vidéo | l'erreur qui a coulé une marque | moyenne (supposée) |
| `internet` | même chose (Vine) ; pas de chiffres vidéo | — | — |
| `voitures` | pas de source | — | — |
| `aviation` | Mentour Pilot explique des accidents d'avion, environ 2,2 à 2,5 M d'abonnés, surtout en vidéos longues (lien non gardé : à revérifier) | un accident expliqué, sans détail morbide | de niche, fidèle |

## Pour rire et s'étonner

| id | ce qui a cartonné (sources) | forme qui marche | demande |
|---|---|---|---|
| `humour` | le « brainrot italien » (2025) : Tralalero Tralala environ 7 M de vues pour la première vidéo, Ballerina Cappuccina plus de 55 M ([Know Your Meme](https://knowyourmeme.com/memes/italian-brainrot-ai-italian-animals)) ; certaines paroles se moquent d'une religion : à éviter | des personnages absurdes qui reviennent | très forte |
| `sketchs` | pas de source précise | — | — |
| `savais` | même mécanique que Zack D. Films : une question, la réponse, en 30 s | question, réponse, fin | forte |
| `records` | Guinness sur TikTok depuis 2019 ; la vidéo TikTok la plus vue (Zach King, 2,2 milliards) est un tour d'illusion | le record vu au moment où il tombe | forte |
| `etsi` | « Et si la Terre s'arrêtait de tourner ? » est repris partout (Space.com, LiveScience) ; pas de chiffres vidéo | la conséquence vue de près, seconde par seconde | moyenne à forte (supposée) |
| `explique` | le modèle reste Zack D. Films | question, réponse, fin | forte |

## Comment s'en servir

1. **À la mise en route**, pour chaque thématique de la chaîne, lis sa ligne avant la grande recherche : elle dit où chercher
   d'abord (les sujets, la forme). Une ligne « pas de source » ne veut pas dire « pas de demande » : cherche, et ne garde que
   ce que tu prouves.
2. **La forme qui marche** guide l'angle et le style, jamais le sujet à elle seule (le sujet vient toujours de la carte).
3. Une thématique de demande « de niche » ou « supposée » ne passe jamais en tête du programme d'une chaîne neuve tant qu'une
   thématique « forte » de la même chaîne a encore des sujets prouvés.
