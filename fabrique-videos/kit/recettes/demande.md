# La demande d'abord : seulement des sujets qui ont déjà cartonné

La règle du propriétaire, qui passe avant toutes les autres règles de sujet (thématiques, styles, sujets libres) :

> « Clap doit obligatoirement aller chercher tout ce qui cartonne le plus dans le monde entier sur le sujet que mon client a
> choisi. Le style de vidéo, au pire, c'est juste une variante. Il ne doit jamais aller chercher un sujet qui n'a jamais
> fonctionné ou qui n'a jamais été sorti. Aller chercher ce qui fonctionne déjà et le refaire d'une autre façon, c'est même
> la logique. »

Donc : **le sujet vient de la demande prouvée, le travail de Clap, c'est l'angle.** Une histoire que personne n'a jamais
regardée n'est pas une trouvaille : c'est un pari perdu d'avance. Un sujet que des millions de gens ont déjà regardé est la
preuve que le public en veut encore ; on le refait autrement, jamais à l'identique.

## 1. La carte de la demande (une par chaîne)

`donnees/comptes/<compte>/demande.json`, tenue par `outils/demande.py` (gratuit). Chaque sujet y a son score sur 100, son
niveau (très forte, forte, moyenne, faible), ses preuves (liens vers des vidéos à succès avec leurs vues quand elles se
lisent, nombre de vidéos et de créateurs, consultations Wikipédia par mois en français et en anglais, vues YouTube si le
client a rangé une clé), les chaînes qui dominent le sujet et **les angles déjà pris** par les autres.

### À la mise en route (`bande_annonce`) : la grande recherche, une seule fois

**Lis d'abord `recettes/reperes-thematiques.md`** (depuis 3.17) : pour chaque thématique de la chaîne, ce qui a déjà cartonné dans le monde, la forme qui marche et le niveau de la demande, avec les sources. C'est là que la grande recherche commence ; une ligne « pas de source » veut dire : cherche, et ne garde que ce que tu prouves.

1. **Pour chaque thématique et chaque sujet libre de la chaîne**, cherche sur le web ce qui cartonne le plus **dans le monde
   entier** : les Shorts, TikTok et Reels les plus vus sur ce sujet, les chaînes qui dominent, les histoires qui reviennent
   chez plusieurs créateurs. **4 recherches par thématique** : en français, en anglais, dans une autre grande langue où ce
   sujet marche (espagnol, portugais, allemand, hindi, japonais…), et une sur les chaînes qui dominent (« top channels »,
   « most viewed shorts »). **20 recherches au plus pour toute la mise en route.** Une recherche = une recherche sur le web
   **ou** une page ouverte pour lire des vues. **Les vues se lisent le mieux sur la page de résultats de YouTube**
   (`https://www.youtube.com/results?search_query=<les mots>`, ouverte comme une page) : elle affiche les vues de chaque
   vidéo, ce que la recherche sur le web ne fait pas. Un nombre arrondi par la plateforme (« 1,4 million de vues ») est un
   nombre lu : écris 1400000. Les vues de TikTok et d'Instagram ne se lisent souvent pas sans navigateur : laisse-les à null.
   Vérifier les faits des 3 premières idées (deux sources chacun, « Écrire ») ne compte pas dans ces 20 : 2 recherches au
   plus par idée. Note les sujets qui reviennent chez plusieurs créateurs ou dans plusieurs langues : ce sont eux.
   **Les grands classiques du genre d'abord** (ceux que tout le monde connaît et que toutes les chaînes du genre ont
   faits : ils ont fait leurs preuves partout), puis ce qui monte. **Une chaîne qui marie plusieurs thématiques cherche à
   leur croisement** (une chaîne cuisine et histoire : l'histoire de ce qu'on mange, jamais une bataille sans rapport avec
   la table) : un sujet qui n'est que d'une seule de ses thématiques ne va pas dans sa carte, même s'il a cartonné.
2. Garde **tous les sujets que tes recherches font apparaître** (souvent 4 à 10 par thématique, 15 au plus), nommés comme
   le public les cherche (« Affaire Dutroux », « Le Titanic », « Le triangle des Bermudes ») : un sujet, pas un titre de
   vidéo. Il en faut au moins 3 prouvés pour les 3 premières idées ; s'il en manque, garde des recherches pour eux.
   `videos` et `createurs` = ce que **tu as vu** dans tes résultats : le nombre de vidéos différentes sur ce sujet, le
   nombre de chaînes différentes qui les ont faites (null si la page ne montre pas la chaîne). Jamais une estimation.
3. Range-les et fais-les mesurer, une thématique à la fois :
   `python3 outils/demande.py --compte <compte> --thematique <id> --sujets '[…]' --videos '{"<sujet>": {"videos": <nombre
   de vidéos vues>, "createurs": <nombre de créateurs différents>, "liens": [{"url", "titre", "vues" (null si illisible),
   "langue", "plateforme", "duree" (en secondes, null si illisible)}], "chaines": […], "angles_pris": […], "langues": […]}}'`, ou mieux, écris d'abord ces
   données dans un fichier du dossier de la chaîne (`demande-<thématique>.json` = {"sujets": […], "videos": {…}}) avec
   l'outil d'écriture de fichiers, puis `python3 outils/demande.py --compte <compte> --thematique <id> --fichier <ce
   fichier>` : rien à échapper dans la commande. L'outil mesure lui-même Wikipédia (et
   YouTube avec une clé), calcule le score et range la carte. **Jamais un nombre de vues inventé** : une vue qui ne se lit
   pas reste `null`.
4. `python3 outils/demande.py --compte <compte> --voir` montre la carte rangée **dans l'ordre de cette chaîne** (voir 4) :
   les 3 premières idées viennent de là.

### Les chaînes d'avant 3.17 (`refaire_programme`) : la même grande recherche, une seule fois

Une chaîne qui tournait avant la règle n'a pas de carte, et son programme à venir a été fait avec l'ancienne règle, qui
évitait les sujets à succès. À la première ouverture de la nouvelle version, Clap lui envoie seul la demande
`refaire_programme` (une seule fois ; le client n'a rien à faire). Fais la grande recherche ci-dessus, en partant de ce que
la chaîne est **déjà** : ses thématiques, ses styles, son ton, le nom et la phrase de sa bande-annonce. **Si elle a des
vidéos publiées**, regarde d'abord leurs résultats (`python3 outils/bilan_accroches.py --compte <compte>`) : les thématiques
et les angles qui ont gardé les gens passent en tête de tes recherches, et après le rangement,
`python3 outils/demande.py --compte <compte> --resultats` fait monter ou baisser leurs sujets dans la carte et marque ceux
que ses vidéos ont déjà traités (`outils/programme.py` refuse tant que ce n'est pas fait). Puis remplace seulement les vidéos
du programme pas encore fabriquées (`outils/programme.py`), chacune avec sa preuve : un sujet déjà traité par une vidéo de
la chaîne ne revient que sous un autre angle. Rien d'autre ne change : nom, identité visuelle, idées, vidéos, chiffres.

### Chaque semaine : une mise à jour légère

Quand une demande qui propose des sujets arrive (`autres_idees`, `tendances`, `prolonger_programme`, `nouvelle_video`
choisie par Clap) et que la carte a 7 jours ou plus (`--voir` le dit) : **6 recherches au plus** sur ce qui a décollé cette
semaine dans les thématiques de la chaîne, rangées avec `demande.py` comme ci-dessus ; les sujets mesurés il y a moins de
7 jours ne sont pas remesurés. Puis `python3 outils/demande.py --compte <compte> --resultats` (gratuit) : la carte tient
compte des vidéos de la chaîne (voir 5).

**Pourquoi ces nombres** : chaque recherche sur le web consomme une part des limites de l'abonnement Claude du client. Une
grande recherche à la création (20 au plus) donne une carte qui sert des semaines ; une mise à jour de 6 recherches par
semaine suffit à suivre ce qui monte sans manger ses limites. La mesure Wikipédia, elle, ne coûte rien (l'outil espace ses
appels et garde ses réponses 7 jours) ; si Wikipédia refuse, l'outil continue avec les autres preuves et le dit.

## 2. Chaque proposition porte sa preuve

**Ce qui est une preuve** (depuis 3.17, resserré après la relecture de l'audit) : **une vidéo sur ce sujet à 100 000 vues ou
plus, dont tu as lu le nombre de vues** (sur la page de la vidéo ou dans le résultat de recherche), ou, si le client a
rangé une clé YouTube, 3 créateurs ou plus avec des vues médianes de 50 000 ou plus, mesurés par YouTube lui-même. Les
consultations Wikipédia disent que le sujet intéresse : elles font monter le score, **elles ne prouvent jamais** qu'une
vidéo a marché. Des liens sans vues lues, ou un nombre de vidéos, ne prouvent rien non plus. Un sujet « PAS ENCORE PROUVÉ »
dans `--voir` ne se propose pas : cherche sa vidéo à succès, ou prends le suivant.

**Au même format d'abord** (depuis 3.17) : Clap fait des vidéos courtes. Parmi les liens d'un sujet, garde de préférence
au moins une vidéo courte (moins de 3 minutes) à succès, avec sa `duree` lue : c'est elle que Clap décortiquera avant
d'écrire (`recettes/calque.md`). Un sujet prouvé seulement par des vidéos longues reste prouvé, mais si les vidéos courtes
sur le même angle font peu de vues, l'angle qui retient est ailleurs : dis-le dans `angles_pris`.

**Toute idée, toute entrée du programme, toute vidéo dont Clap choisit le sujet, toute série vient de la carte** et porte
son champ `preuve` = {`sujet` (exactement comme dans la carte), `liens` (1 à 3 liens de la carte, les plus forts),
`pourquoi` (une phrase simple : ce qui prouve que le public en veut, avec les vrais chiffres de la carte), `angle` (l'angle
de cette vidéo, voir 3)}. `outils/etat.py` refuse une proposition sans preuve, ou dont le sujet n'est pas dans la carte avec
une vraie preuve de succès : range d'abord le sujet avec `demande.py`, puis écris l'idée.

Une **tendance** (`tendances`) suit la même règle : ce qui fait parler cette semaine se range dans la carte avec ses
preuves (vidéos qui décollent, articles), puis devient une idée avec sa preuve. Jamais le titre de l'actualité : on garde le
fait, on trouve notre angle.

**Un sujet imposé par le client** (une idée à lui, `nouvelle_video` avec `sujet`, un sujet libre précis) : Clap le fait,
sans preuve exigée ; mais il cherche quand même ce qui a marché sur ce sujet (1 ou 2 recherches) pour choisir l'angle et
l'accroche.

## 3. L'angle, c'est le travail de Clap

Le même grand sujet peut revenir sur une chaîne, **jamais sous le même angle, jamais deux fois de suite, jamais avec le
même texte** ; le style n'est qu'une variante (un même sujet peut revenir en quiz, en dossier, en dessin). Les angles qui
tiennent :
- **le détail que tout le monde a raté** (l'objet, le chiffre, la phrase que les autres vidéos oublient) ;
- **le moment le plus tendu, vu de près** (la minute où tout bascule, racontée comme si on y était) ;
- **« et si c'était toi ? »** (le spectateur à la place de quelqu'un, avec ses vrais choix) ;
- **un point de vue** (l'enquêteur, le voisin, le témoin, l'objet qui a tout vu) ;
- **une série** pour une grande affaire (une partie par moment fort, `recettes/series.md`).
Regarde `angles_pris` dans la carte : un angle déjà pris par une vidéo à succès ne se refait pas tel quel. **Jamais une copie**
du texte, des images ou de l'enchaînement des scènes d'une autre vidéo (seule sa construction se reprend, `recettes/calque.md`) : on prend le sujet que le public aime, jamais la vidéo de
quelqu'un.

## 4. Deux clients ne sortent jamais la même vidéo la même semaine

Beaucoup de clients de Clap ont les mêmes thématiques, donc la même carte. Chaque chaîne a sa **graine**, tirée à sa
création : `demande.py --voir` range les sujets par paliers de force, puis mélange chaque palier dans l'ordre propre à la
chaîne. Prends les sujets **dans cet ordre** (le premier qui n'est pas déjà fait ou prévu ; « prévu » compte aussi les idées qui attendent : `idees` non utilisées, `bande_annonce.premieres` et le programme, sinon le client tourne deux fois la même vidéo), et cherche un angle que
`angles_pris` n'a pas. Le territoire de la chaîne (`territoire.json` : régions, époques, domaines tirés au hasard pour
elle) ne retire jamais un sujet : il peut seulement donner un angle d'entrée quand il va avec (« ce que mangeaient les
marins du Titanic »).

## 5. Ce qui reste interdit, et ce que la carte apprend

- jamais un sujet déjà traité ou prévu sur cette chaîne ou sur une autre chaîne du même client **sous le même angle**, ni
  deux fois de suite le même sujet (les plateformes n'aiment pas les doublons) ;
- jamais une démonstration ou un exemple de Clap refait **dans le même style** (`recettes/sujets-pris.json` : tous les
  acheteurs les ont vus ; `outils/etat.py` refuse) ; le même sujet dans un autre style est permis ;
- jamais un sujet dont le titre est dans `idees_effacees` ;
- les règles propres aux thématiques (`recettes/categories.md`) passent avant tout.

**La carte apprend** : `demande.py --resultats` fait monter les sujets voisins de ceux qui ont gardé les gens (70 % ou plus
restés) et descendre ceux qui les ont perdus (moins de 50 %) ; `outils/bilan_accroches.py --compte <compte> --ecrire` écrit
`apprentissage.json` (ce qui marche sur cette chaîne : sujet, angle, durée, style) : **lis-le avant de proposer**.
