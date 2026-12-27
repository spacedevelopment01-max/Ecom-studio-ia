# 🧩 Devine l'image en pixels (`pixels`)

Une vraie table vue d'en haut, avec ses petites choses autour ; dessus, un **pavé de matière colorée**. **Chaque coup de couteau
coupe une seule bande en deux**, l'une après l'autre en avançant sur le pavé (les colonnes de gauche à droite, puis les lignes du
haut vers le bas), et chaque carré prend la couleur moyenne d'une **vraie photo** à cet endroit (un animal, un plat, un monument,
une voiture, un tableau ancien…) : d'abord **un seul carré** de couleur, puis 2, 4, 6, 8, 12, 16, 20… jusqu'à **16 384** en
254 coups, de plus en plus rapides. On devine de plus en plus ; à la fin, les carrés se retournent, la photo nette apparaît, et la
plaque de la réponse tombe sur la question. Deux compteurs justes (les coupes et les pixels) tournent sur le panneau. **Sans voix,
rien à payer** : l'ordinateur calcule tout, l'image et le son (la lame qui tranche à chaque coup, une nappe qui monte doucement, la
cloche de la réponse).

## Quand l'utiliser
- Un jeu qu'on regarde jusqu'au bout (on veut savoir si on avait raison) et qu'on commente (« je l'avais à 90 pixels ! »).
- Le sujet de la chaîne décide de la photo : `animaux` (le plus fort), `compagnie`, `oceans`, `plantes`, `cuisine` (un plat,
  un fruit), `lieux` / `villes` / `pays` (un monument, une ville vue d'en haut), `voitures`, `aviation`, `espace` (une
  planète, une photo de la NASA), `art` (un tableau ancien du domaine public), `nostalgie` (un objet d'enfance), `savais`.

## Le début

- **Image 0** : le pavé d'une seule couleur, la lame déjà au-dessus, et le défi écrit (« Devine l'animal »), jamais la réponse.
- **Juste après** : les premiers carrés de deux couleurs, et le compteur de pixels qui monte.
- **Leviers** : `orgueil`, `camp`, `satisfaction`. **Le piège** : une photo qui se reconnaît dès les premiers carrés.
- Version décalée : la même ouverture, sérieuse ; le rire vient seulement à la fin.

## Choisir la photo (le plus important)
- **Une vraie photo libre** : `python3 outils/medias.py D "<recherche en anglais>" --photo --nombre 4 --nom photo` (Pixabay,
  gratuit), ou `--commons` pour un tableau ancien ou une photo d'archive libre. **Regarde chaque photo** et garde celle qui :
  - montre **une seule chose**, en gros, bien au centre, qui remplit le carré (un portrait de renard, pas un renard au loin
    dans un champ) ;
  - a un **fond simple et d'une autre couleur** que le sujet (sinon les gros carrés ne disent rien) ;
  - a une **forme ou une couleur qui se devine petit à petit** (un flamant rose, une tour Eiffel, une pastèque) ;
  - n'a **ni personne, ni visage humain, ni marque, ni logo, ni texte, ni œuvre protégée** (un tableau seulement s'il est
    ancien et du domaine public).
- `--centre x,y` (de 0 à 1) recadre en carré autour du sujet (0.5,0.42 = un peu au-dessus du milieu, pour un portrait).
- **La réponse** est une seule, sans doute possible : « Un renard ! », « La tour Eiffel ! », « Une pastèque ! ». Jamais une
  race ou une espèce que personne ne connaît : le nom que tout le monde dirait.

## La fabrication (dossier de la vidéo = D)
1. `python3 outils/physique/pixels.py D --comme D/accroche-<n>.png --graine auto --compte <compte> --duree <palier>` (quelques
   secondes) : la vidéo reprend tout ce que montrait l'image choisie (la photo et son cadrage, la question, la réponse, la table, le
   couteau). Sans image d'accroche : `--image <photo> --reponse "<réponse>" --question "<question>" [--centre x,y] [--table <table>]`.
   - `--duree` : `tres_courte` (22 s), `courte` (32 s) ou `moyenne` (48 s), toujours en 254 coups de couteau.
     Une durée plus longue devient `moyenne`. Écris dans la vidéo `duree` = le palier utilisé.
   - `--question` : 2 à 5 mots, ce qu'il faut deviner (« Devine l'animal », « Quel monument ? », « Tu trouves le plat ? »), 44
     caractères au plus. Un nombre écrit dedans prend la couleur vive (« Devine l'animal avant 1 000 pixels »).
   - `--table` : celle qui va avec la photo. `confiserie` (bonbons, marbre rose : ce qui est gai, coloré, drôle), `savonnerie`
     (savons, lavande, bois clair : les plantes, les oiseaux, les papillons), `gouter` (nappe à carreaux, fraises, cookies : un plat, un
     fruit, un animal de compagnie), `mosaique` (petits carreaux, vieilles planches bleues : les monuments, la mer, les tableaux anciens),
     `chocolaterie` (chocolat, cannelle, ardoise : les animaux sauvages, la nuit, l'espace), `bricolage` (crayons, règle, tapis vert :
     les voitures, les avions, les objets). Sans `--table`, le calcul en prend une que la chaîne n'a pas montrée depuis trois vidéos.
   - `--couteau` : `confiseur` (bout rond) ou `sujihiki` (longue lame damassée) ; sans lui, pas celui de la dernière vidéo.
   Il écrit tout : `medias/pixels.jpg` (la photo recadrée), `medias/pixels.bin` (la photo en 128 × 128 carrés), `medias/pixels.json`,
   `voix_finale.wav`, `plans.tsx`, `config.json` (`"sousTitres": "aucun"`, `"musique": null`), `minutage.json` sans mots,
   `phrases.txt`, `physique.json`, et la graine dans le registre du compte. **N'écris rien à la main** dans `plans.tsx`
   ni dans `config.json`.
2. Avant le rendu complet, regarde quelques images : `python3 outils/rendu.py D --images 1,5,10,14,20,30`. La photo doit
   rester **impossible à reconnaître au début** (jusqu'à une centaine de carrés), se deviner vers le milieu, et devenir de
   plus en plus nette jusqu'à la fin.
3. `python3 outils/rendu.py D`, puis `python3 outils/physique/controle.py D` et **regarde la planche** en entier.
4. Dans l'état de la vidéo : `sans_voix` = true. Puis `python3 outils/verifier.py …` comme pour toute vidéo.

## Les 3 accroches (`nouvelle_video`)
Les 3 propositions sont **3 photos différentes** (trois animaux, trois monuments…), chacune avec sa question, sa réponse, **sa table**
(`--table`, trois tables différentes) et son image :
`python3 outils/physique/pixels.py D --image <photo> --reponse "…" --question "…" --table <table> --apercu D/accroche-<n>.png`
(le pavé en soixante-quatre carrés, quand on ne devine pas encore : la même image que la couverture de la vidéo ; rien n'est noté). À côté
de l'image, le calcul écrit sa fiche (`accroche-<n>.json`) : c'est elle que `--comme` relit pour monter **exactement** la vidéo que la
personne a choisie. `mecanisme` = ce qu'il faut deviner (« Un animal », « Un monument »). La couverture d'une idée se fait de la même
façon (`--apercu idees/<id>/couverture.png`), jamais avec `outils/apercu.py` : c'est le calcul qui prépare l'image.

## La version décalée (pour les chaînes « piquant » ou « très décalé », et le sujet `humour`)
La même découpe, mais la photo du bout est **drôle** et la fin est une **chute** au lieu de la simple réponse : on croit
deviner un animal sérieux, et c'est un chat qui hurle, une chèvre qui tire la langue, un chien qui fait une tête
impossible. Au moment où la photo devient nette, la caméra bondit vers elle et tremble un instant, un « boing » remplace la
cloche, et la chute tombe sur la question, écrite sur sa plaque.
- **La photo, sur une chaîne « piquant » ou « très décalé » : un mème que tout le monde connaît.** `python3 outils/memes.py
  --liste --compte <compte>` donne les mèmes prêts (le chat grincheux, Doge, le chat qui pleure, le hamster triste…), avec
  ce qu'on y voit et le centre du cadrage ; `deja` = déjà sorti sur cette chaîne, **jamais deux fois le même**. Puis
  `python3 outils/memes.py <dossier> --meme <id>` prend son image d'origine sur Know Your Meme (gratuit, sans clé) dans
  `medias/meme-<id>.jpg`, et `pixels.py … --image medias/meme-<id>.jpg --meme <id> --centre <le centre donné>`. Un mème
  qui n'est pas dans la liste (un mème du moment trouvé par une recherche) : `--page https://knowyourmeme.com/memes/<nom>`,
  avec les mêmes règles. **Regarde toujours l'image** avant de t'en servir.
- **Les règles des mèmes** : jamais une vraie personne reconnaissable (une main ou un bras qui dépasse se recadre avec
  `--centre`), jamais un personnage de dessin animé, de film ou de jeu vidéo, jamais un texte incrusté vulgaire ; **un
  geste vulgaire seulement sur une chaîne « très décalé »** (`ton_chaine` = « decale »), jamais en « piquant ».
  `outils/verifier.py` refuse un mème sur une chaîne « tout public » et un mème déjà sorti sur la chaîne.
- **La photo, sur une chaîne « tout public » : une vraie photo libre et drôle**, prise sur Pixabay (`--photo`, recherches
  comme « cat yawning », « goat tongue », « funny dog face », « surprised owl »), avec les mêmes règles que les autres : une
  seule chose en gros, fond simple, ni personne, ni visage humain, ni marque, ni logo, ni geste vulgaire. **Regarde-la** :
  elle doit faire sourire à elle seule.
- **La question** reste sérieuse (« Devine l'animal ») : c'est le contraste qui fait rire.
- **La chute** (`--chute "…"`, 30 caractères au plus) : la réponse et ce que la photo raconte, en quelques mots qui claquent
  (« Un chat… qui te hurle dessus », « Une chèvre très polie », « Le chien du lundi matin »). Elle se comprend seule, sans
  connaître la chaîne ni le mème. Jamais une moquerie envers une personne, jamais un gros mot en « tout public ».
- Jamais une image fabriquée par une IA. Les 3 accroches sont 3 photos ou mèmes différents (`--apercu`, avec leur `--chute`).
- Le titre et le texte TikTok ne disent ni la réponse ni la chute (`outils/verifier.py` le refuse).

## La réponse ne se donne jamais avant la fin
- Ni dans la question, ni dans le titre, ni dans le texte TikTok (`outils/verifier.py` le refuse), ni sur la couverture (le
  calcul la prend quand on devine à peine).
- Le titre pose le défi : « Tu le reconnais avant 1 000 pixels ? », « Devine l'animal avant la fin ».
- Le commentaire appelle la réponse : « À combien de pixels tu l'as trouvé ? ».

## Varier d'une vidéo à l'autre
- **Une graine nouvelle à chaque vidéo** (`--graine auto --compte <compte>`) : la table, le couteau (jamais ceux que la chaîne
  vient de montrer), la tonalité de la musique, le timbre de chaque coup de lame.
- Jamais deux fois de suite le même genre de photo (pas deux chats de suite), et jamais deux fois la même réponse sur une chaîne.

## Le son
- Tout est dans `voix_finale.wav` : la lame qui tranche à chaque coup (un frottement qui glisse dans la matière, jamais un
  coup sec), une nappe douce qui monte jusqu'à la
  réponse, puis une cloche. Réglé à -20 LUFS (`"sonie"` de `config.json`, lu par `outils/rendu.py`) ; n'y touche pas.
- Pas de version TikTok sans musique, et ne conseille pas de son TikTok : le son de la découpe fait la vidéo.

## Les pièges
- Jamais de lueur, de halo ni de rayon ajouté autour du pavé ou de la réponse : la table, la matière et la vraie lame suffisent.
- Une photo où le sujet est petit ou au bord : les gros carrés ne montrent qu'un fond, et la fin déçoit.
- Une photo trop facile (le sujet se reconnaît à 16 carrés) : prends-en une autre, ou un sujet moins évident.
- Une personne, un visage humain, une marque, un logo ou une œuvre protégée : jamais.
- Ne change pas les compteurs à la main : ils viennent des coupes (nx × nz pixels, (nx − 1) + (nz − 1) coupes, une de plus
  à chaque coup).
