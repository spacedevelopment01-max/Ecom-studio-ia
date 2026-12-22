# La demande d'abord : seulement des sujets qui ont déjà cartonné

La règle du propriétaire, avant toutes les autres règles de sujet :

> « Clap doit obligatoirement aller chercher tout ce qui cartonne le plus dans le monde entier sur le sujet que mon client a choisi. […] Il ne doit jamais aller chercher un sujet qui n'a jamais fonctionné ou qui n'a jamais été sorti. Aller chercher ce qui fonctionne déjà et le refaire d'une autre façon, c'est même la logique. »

**Le sujet vient de la demande prouvée ; le travail de Clap, c'est l'angle.**

## 1. La carte de la demande (une par chaîne)

`donnees/comptes/<compte>/demande.json`, tenue par `outils/demande.py` (gratuit) : chaque sujet avec son score sur 100, ses preuves (liens vers des vidéos à succès et leurs vues, consultations Wikipédia), les chaînes qui dominent et **les angles déjà pris**. `python3 outils/demande.py --compte <compte> --voir` la montre dans l'ordre de cette chaîne.

### À la mise en route (`bande_annonce`) : la grande recherche, une seule fois

**Lis d'abord la fiche de chaque thématique de la chaîne** (`recettes/categories/<sujet>.md`) : « Ce qui a déjà cartonné », la forme qui marche, le niveau de la demande. La recherche part de là.

1. **Cherche ce qui cartonne dans le monde entier** : les Shorts, TikTok et Reels les plus vus, les chaînes qui dominent, les histoires qui reviennent chez plusieurs créateurs ou dans plusieurs langues. **4 recherches par thématique** (en français, en anglais, dans une autre grande langue où ce sujet marche, et une sur les chaînes qui dominent), **20 recherches au plus pour toute la mise en route**. Une recherche = une recherche sur le web **ou** une page ouverte pour lire des vues.
   - **Les vues se lisent le mieux sur la page de résultats de YouTube** : `https://www.youtube.com/results?search_query=<les mots>`, ouverte comme une page. Un nombre arrondi par la plateforme (« 1,4 million de vues ») est un nombre lu : écris 1400000. Celles de TikTok et d'Instagram ne se lisent souvent pas : `null`. **Jamais un nombre de vues inventé.**
   - **Les grands classiques du genre d'abord** (ceux que toutes les chaînes du genre ont faits), puis ce qui monte. **Une chaîne qui marie plusieurs thématiques cherche à leur croisement** (cuisine et histoire : l'histoire de ce qu'on mange, jamais une bataille sans rapport avec la table).
   - Vérifier les faits des 3 premières idées ne compte pas dans ces 20 : 2 recherches au plus par idée.
2. **Garde tous les sujets que tes recherches font apparaître** (souvent 4 à 10 par thématique, 15 au plus), nommés comme le public les cherche (« Le Titanic », « Le triangle des Bermudes ») : un sujet, pas un titre de vidéo. Il en faut au moins 3 prouvés pour les 3 premières idées. `videos` et `createurs` = ce que **tu as vu** dans tes résultats, jamais une estimation (`null` si la page ne montre pas la chaîne).
3. **Range-les et fais-les mesurer**, une thématique à la fois : écris `demande-<thématique>.json` dans le dossier de la chaîne, puis `python3 outils/demande.py --compte <compte> --thematique <id> --fichier <ce fichier>` :
   ```
   {"sujets": ["…"], "videos": {"<sujet>": {"videos": 12, "createurs": 8, "chaines": ["…"], "angles_pris": ["…"], "langues": ["fr", "en"],
     "liens": [{"url": "…", "titre": "…", "vues": 1400000, "langue": "en", "plateforme": "youtube", "duree": 45}]}}}
   ```
4. Les 3 premières idées viennent de `--voir`, dans son ordre.

### Chaque semaine : une mise à jour légère

Quand une demande propose des sujets (`autres_idees`, `tendances`, `prolonger_programme`, `nouvelle_video` choisie par Clap) et que la carte a 7 jours ou plus (`--voir` le dit) : **6 recherches au plus** sur ce qui a décollé cette semaine dans ses thématiques, rangées de la même façon ; puis `python3 outils/demande.py --compte <compte> --resultats` (gratuit).

Ces nombres sont un plafond : chaque recherche consomme une part des limites de l'abonnement Claude du client.

### Les chaînes d'avant 3.17 (`refaire_programme`) : la même grande recherche, une seule fois

Pars de ce que la chaîne est **déjà** : ses thématiques, ses styles, son ton, son nom, la phrase de sa bande-annonce. **Si elle a des vidéos publiées**, regarde d'abord ce qui a gardé les gens (`outils/bilan_accroches.py --compte <compte>`) : ces thématiques et ces angles passent en tête de tes recherches ; après le rangement, `outils/demande.py --compte <compte> --resultats` (`outils/programme.py` refuse sans lui). Puis remplace seulement les vidéos du programme pas encore fabriquées, chacune avec sa preuve ; un sujet déjà traité ne revient que sous un autre angle.

## 2. Chaque proposition porte sa preuve

**Ce qui est une preuve : une vidéo sur ce sujet à 100 000 vues ou plus, dont tu as lu le nombre de vues** (ou, avec une clé YouTube, 3 créateurs ou plus aux vues médianes de 50 000 ou plus, mesurés par l'outil). Les consultations Wikipédia font monter le score, **elles ne prouvent rien** ; un lien sans vues lues non plus. Un sujet « PAS ENCORE PROUVÉ » dans `--voir` ne se propose pas : cherche sa vidéo à succès, ou prends le suivant.

**Au même format d'abord** : garde au moins une vidéo courte à succès (moins de 3 minutes), avec sa `duree` lue : c'est elle que Clap décortiquera (`recettes/calque.md`).

**Toute idée, entrée du programme, série ou vidéo dont Clap choisit le sujet** porte `preuve` = {`sujet` (exactement comme dans la carte), `liens` (1 à 3 liens de la carte, les plus forts), `pourquoi` (une phrase simple, avec les vrais chiffres), `angle` (celui de cette vidéo)}. `outils/etat.py` refuse le reste : range d'abord le sujet, puis écris l'idée. Une **tendance** suit la même règle : on garde le fait, jamais le titre de l'actualité. **Un sujet imposé par le client** se fait sans preuve ; cherche quand même ce qui a marché dessus (1 ou 2 recherches) pour choisir l'angle.

## 3. L'angle, c'est le travail de Clap

Un grand sujet peut revenir sur une chaîne, **jamais sous le même angle, jamais deux fois de suite, jamais avec le même texte**. Les angles qui tiennent :
- **le détail que tout le monde a raté** (l'objet, le chiffre, la phrase que les autres vidéos oublient) ;
- **le moment le plus tendu, vu de près** (la minute où tout bascule) ;
- **« et si c'était toi ? »** (le spectateur à la place de quelqu'un, avec ses vrais choix) ;
- **un point de vue** (l'enquêteur, le voisin, le témoin, l'objet qui a tout vu) ;
- **une série** pour une grande affaire (`recettes/series.md`).

Un angle de `angles_pris` ne se refait pas tel quel. **Jamais une copie** du texte, des images ou de l'enchaînement des scènes d'une autre vidéo : on prend le sujet que le public aime, jamais la vidéo de quelqu'un.

## 4. L'ordre de la chaîne

Beaucoup de clients ont les mêmes thématiques : chaque chaîne a son propre ordre (`--voir`), pour que deux clients ne sortent pas la même vidéo la même semaine. Prends les sujets **dans cet ordre** : le premier qui n'est pas déjà fait ou prévu (« prévu » compte aussi les idées qui attendent : `idees` non utilisées, `bande_annonce.premieres` et le programme). Le territoire de la chaîne (`territoire.json`) ne retire jamais un sujet : il peut seulement donner un angle (« ce que mangeaient les marins du Titanic »).

**La carte apprend** : `--resultats` fait monter les sujets voisins de ceux qui ont gardé les gens (70 % ou plus restés) et descendre ceux qui les ont perdus (moins de 50 %) ; `apprentissage.json`, écrit par `outils/bilan_accroches.py --compte <compte> --ecrire`, dit ce qui marche ici : **lis-le avant de proposer**.

## 5. Ce qui reste interdit

- un sujet déjà traité ou prévu **sous le même angle** sur une chaîne de ce client, ou deux fois de suite ;
- une démonstration ou un exemple de Clap refait **dans le même style** (`recettes/sujets-pris.json` ; `outils/etat.py` refuse) ;
- un sujet de `idees_effacees` ;
- ce que la règle du sujet interdit (`recettes/categories/<sujet>.md`), qui passe avant tout.
