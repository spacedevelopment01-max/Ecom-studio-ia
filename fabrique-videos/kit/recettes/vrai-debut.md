# Le vrai début : ce que le spectateur voit et entend, une fois la vidéo montée

Le juge des accroches ne lit qu'une description. Ce qui compte, c'est la vraie vidéo : une accroche notée 9,5 sur le papier peut tomber à plat à l'écran. **L'image, la voix, le texte à l'écran et le son doivent dire la même chose au même moment.**

## 1. Le juge du début : `python3 outils/juge_debut.py --compte <compte> --video <id>`

Après le rendu final. Un premier spectateur regarde les images de 0 à 5 s **sans le son**, un second avec les mots de la voix ; aucun des deux ne connaît le titre, l'accroche ni la fin. Un relecteur compare leurs réponses à la promesse. **Le début est validé quand celui qui a les mots reste, comprend le sujet, attend ce que la vidéo va donner, sans contradiction, et que la note atteint 8.**
- **Pas validé** : le relecteur donne **une seule correction**. Fais celle-là, rien d'autre, puis refais le rendu et refais juger. Change ce qui ne coûte rien : l'image 0, le texte à l'écran, le moment où chaque chose arrive.
- **Si ce sont les mots** : avec une voix gratuite, réécris l'accroche et refais la voix ; avec une voix ElevenLabs, ne repaie rien et dis-le dans le mot de fin.
- **Au bout de 3 jugements**, la vidéo continue et la remarque va au contrôleur.
- **Le meilleur montage est gardé** (`<dossier>/versions/`) : un montage jugé moins bon fait revenir le meilleur tout seul. S'il corrige une vraie faute (un fait faux, un texte coupé), fais-le juger avec `--garder-celle-ci`.
- **Une explication dit ou écrit le vrai nom de son sujet avant 2 s** (`outils/verifier.py` le demande ; si le sujet a un autre nom que celui du titre, écris-le dans `mot_cle` de la vidéo).

Ce que tu fais selon ce qu'ils disent :

| ce qu'ils disent | ce que tu changes | ce que tu gardes |
|---|---|---|
| l'image du début est banale | commence sur le détail que le plan suivant explique | la voix, l'ambiance, la fin |
| compris seulement avec le son | ajoute un repère visuel ou un texte court | la voix |
| trop à lire | fusionne le titre et les sous-titres, ou coupe par groupes de sens | les mots et leurs temps |
| sujet compris, mais rien n'est attendu | une comparaison vraie, une action pas finie ou un choix | les sources et le vrai résultat |
| début clair, suite vide | avance le premier indice, retire la seconde introduction | les deux premières secondes |
| la voix tombe à plat | l'accent sur le mot fort, la pause de la première phrase (voix gratuite seulement) | le reste du montage |
| images d'un autre événement | une carte ou un dessin présentés comme tels | les faits sourcés |

## 2. Trois débuts comparés, sans refaire la vidéo

Le début actuel (le témoin), et deux autres **vraiment différents, avec les mêmes mots** : une autre image 0, un autre indice, une autre action (une simple reformulation ne compte pas).
1. `python3 outils/profils_debut.py --style <style>` : ce que montre la première image de ce style, ce qui doit suivre avant 5 s.
2. Écris d'abord **ce qu'on verra pour tenir la promesse**, puis deux façons différentes de la faire attendre. Pour chacune, dans `<dossier>/debuts/<nom>/variante.json` (le format est en tête de `outils/debuts.py`) : l'image au premier instant, ce qui change avant 2 s, le texte nécessaire (aucun si l'image suffit), ce qui arrive avant 5 s. **N'invente jamais** une preuve, un témoignage, un chiffre, un danger ni une scène d'archive : si l'image manque, une comparaison vérifiable ou un dessin explicatif.
3. Garde **la meilleure des deux** sur le papier, écris son `plans.tsx`, puis `python3 outils/debuts.py --compte <compte> --video <id> --comparer <nom>` : seules les 5 premières secondes sont rendues, et un spectateur qui ne sait rien compare les deux débuts deux fois, dans les deux ordres. **Un début ne gagne que s'il est préféré les deux fois** ; sinon, le début actuel reste.
4. S'il gagne : `--appliquer <nom>` (l'ancien est gardé), puis rendu final, juge du début et contrôle.

Un début qui demande d'autres mots demanderait une nouvelle voix : il ne se compare pas ainsi. Ne fais jamais parler la voix plus vite pour que la phrase tienne en 2 s : mets le mot essentiel plus tôt, rends visible ce dont il parle, ou raccourcis la phrase.
