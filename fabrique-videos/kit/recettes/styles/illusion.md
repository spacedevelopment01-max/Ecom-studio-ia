# Le style « illusion » 👁 (illusions d'optique)

Un défi pour les yeux et le cerveau du spectateur. Un petit mobile suspendu devant un vrai décor (un animal en fil de métal,
un zèbre en perles, un loup en carton découpé, un cube en tiges) **tourne sur lui-même**, régulièrement. Rien à l'écran ne dit
s'il tourne vers la droite ou vers la gauche : le cerveau choisit un sens, et peut changer d'avis quand on le force. Une
pancarte pendue à deux cordes guide le spectateur pas à pas pour qu'il fasse changer le sens. **Sans voix**, avec une musique
douce calculée par l'ordinateur : rien à payer (ni voix, ni images, ni musique), rien de téléchargé.

Ce style est **inclus dans Clap Créateur et Clap Pilote**, comme les autres : ce n'est pas une nouveauté à acheter.
Tout est dans `outils/illusions/` (le calcul, la musique, le registre, le contrôle) et `moteur/src/formats/illusion/`
(le dessin). Ne t'en sers jamais pour une autre sorte de vidéo, et n'y touche pas à la main (voir « La règle d'or »).

## Quand le proposer

- Le compte a ce style dans ses `styles`, ou c'est une **chaîne d'illusions** : alors une illusion par jour, pendant des
  mois, jamais la même (le registre s'en charge).
- Dans les idées et le plan d'un compte qui aime les défis, les quiz, les vidéos « hypnotiques » ou les animaux : de temps
  en temps, une illusion au milieu des autres styles. Elle ne demande aucun fait à vérifier et ne coûte rien.
- Pas pour raconter une histoire, expliquer ou informer : il n'y a rien à dire, seulement à regarder.
- Une idée d'illusion (`idees`, `plan`) porte `style` = `illusion`, un `titre` qui donne envie (« Ce renard tourne dans
  les deux sens »), et, si tu le choisis, le sujet ou la famille dans le titre. Sinon, laisse le tirage choisir.

## Les six familles

| Famille | Ce qu'on voit | Sujets possibles |
|---|---|---|
| `tourne` | une sculpture de fil ou de perles, pendue à un fil, tourne sur elle-même devant un mur | 114 (tous, sauf quelques objets trop pleins) |
| `silhouette` | un animal ou un objet en carton découpé tourne dans un théâtre de papier (le sens se lit et se retourne le mieux) | 110 animaux et objets |
| `anneau` | un animal marche, nage, vole ou rampe en rond sur un cerceau pendu ; un véhicule roule ou vole | 57 animaux et véhicules |
| `bascule` | le sujet tourne sur lui-même ET bascule (pointe en haut, de face, pointe en bas…) | 45 objets, formes, lettres |
| `sphere` | une forme de fil ou de perles qui tourne (sphère, anneau, tore, cylindre, double hélice, spirale, ruban, cône) | 8 formes |
| `necker` | le cube de Necker, en tiges et en boules | le cube |

**La réserve : 131 sujets** (72 animaux, 39 objets, 14 formes, 6 lettres et mots), plus n'importe quel mot court avec
`--sujet "mot:BRAVO"` (6 signes au plus, familles `tourne` et `bascule`). Un sujet se demande **en français, comme on le dit**
(`--sujet "Poisson-clown"`, `--sujet éléphant`, `--sujet "tour Eiffel"`) ; s'il n'existe pas, `fabriquer.py` propose les plus
proches : prends-en un, n'essaie pas d'en dessiner un. La liste : `python3 outils/illusions/sujets.py --liste`. Une planche de
tous les sujets : `python3 outils/illusions/apercu_sujets.py planche <sortie.jpg>`.
**Jamais de personne ni de silhouette humaine** : la réserve n'en contient pas, n'en ajoute pas.

**La matière** se tire au sort avec le reste. `--matiere fil`, `perles`, `papier` (carton découpé) ou `tiges` l'impose, si
l'utilisateur la demande : `tourne`, `bascule` et `sphere` vont en fil ou en perles, `silhouette` en carton, `anneau` dans les
trois, `necker` en tiges. **Le décor** se choisit tout seul pour que le sujet s'en détache : six murs (plâtre, laque bleu nuit, terre
cuite, moulures vertes, pierre claire, ardoise) pour le fil et les perles ; onze mondes de papier (la mer, la savane, la ferme, la forêt,
la neige, le désert, le ciel, la nuit, la ville, le théâtre, le fond de l'eau) pour le carton : le loup est dans sa forêt, la
baleine en mer.

## La chaîne et son registre

Chaque compte a son registre : `donnees/comptes/<compte>/illusions-faites.json` (famille, sujet, graine, dossier,
accroche, phrases du défi, matière, décor, musique, date). Lis-le avec `python3 outils/illusions/registre.py donnees/comptes/<compte>`.
- Sans `--famille` ni `--sujet`, `fabriquer.py` tire une combinaison **jamais faite sur cette chaîne**, sans répéter la
  famille ni le sujet de la veille, en préférant ce qui a été le moins vu, et en changeant de décor et de matière à chaque fois.
  C'est le cas normal.
- Impose `--famille` ou `--sujet` seulement si l'utilisateur le demande, si l'idée choisie le dit, ou pour coller au thème
  de la chaîne (une chaîne d'animaux : `--famille silhouette` ou `anneau` plus souvent).
- Deux chaînes d'illusions du même utilisateur ont chacune leur registre et leur hasard : elles ne se ressemblent pas.
- La graine fixe tout le reste (matière, décor, couleurs, vitesse, angle, musique parmi 4 styles, tonalité) : même graine,
  même vidéo.

## La commande exacte

```
python3 outils/illusions/fabriquer.py donnees/comptes/<compte>/videos/<id> --compte donnees/comptes/<compte> \
    [--famille …] [--sujet …] [--matiere …] [--graine …] --accroche "…" --defi "phrase 1|phrase 2|…"
python3 outils/rendu.py donnees/comptes/<compte>/videos/<id>
python3 outils/illusions/controle_illusion.py donnees/comptes/<compte>/videos/<id>
```

- `fabriquer.py` écrit tout dans le dossier de la vidéo : `plans.tsx` (toujours le même, à ne pas réécrire),
  `config.json` (`"sousTitres": "aucun"`, pas de musique du kit, couverture choisie au moment où le sujet se montre le
  plus), `voix_finale.wav` (la musique, à −14 LUFS), `minutage.json` (aucun mot), `phrases.txt`, `evenements.json`,
  `reglages.json`, `medias/scene.json` et `medias/illusion.bin`. Il note la vidéo dans le registre. Il **refuse** la vidéo
  si un contrôle échoue : texte trop long, sujet qui sort de l'image ou passe sous les textes, règle d'or, suite de
  phrases déjà utilisée sur la chaîne, accroche déjà utilisée dans les 30 dernières vidéos. Corrige et relance.
- Calcul : 6 à 10 s. Rendu : environ 2 minutes au processeur (4 cœurs) pour 40 s.
- `controle_illusion.py`, après le rendu : refait les contrôles, fait `planche-secondes.jpg` (une image par seconde) et
  mesure le son. Avec `--pixels`, le vrai moteur dessine aussi la scène et son reflet, qui doivent être identiques au
  pixel près (une trentaine de secondes de plus ; à faire pour la première vidéo d'une chaîne, ou si tu as un doute).
- Puis `python3 outils/verifier.py --compte <compte> --video <id>`, comme pour toute vidéo.

**Le sens se lit avant d'écrire le défi.** La première phrase dit dans quel sens le sujet tourne : il faut le savoir.
1. Premier passage, sans `--accroche` ni `--defi` : `fabriquer.py <dossier> --compte <compte> [--famille …] [--sujet …]`.
   Il tire la combinaison, l'écrit dans `reglages.json` (`famille`, `sujet`, `graine`, `sens`) et la note au registre.
2. Écris l'accroche et le défi pour ce sens (voir plus bas).
3. Second passage, **dans le même dossier**, en redonnant les trois valeurs lues (et `--matiere` si tu l'avais imposée) :
   `fabriquer.py <dossier> --compte <compte> --famille <famille> --sujet <sujet> --graine <graine> --accroche "…" --defi "…"`.
   Refaire la même vidéo est permis (le registre remplace la ligne de ce dossier). Sans `--graine`, un autre tirage
   pourrait changer le sens si une autre illusion a été faite entre-temps.

Le `sens` de `reglages.json` :

| Famille | `sens` = 1 | `sens` = −1 |
|---|---|---|
| tourne, silhouette, bascule, sphere, necker | « Il tourne vers la droite… » | « Il tourne vers la gauche… » |
| anneau | vu d'en haut, comme les aiguilles d'une montre ; quand il passe devant, il va vers la **gauche** | vu d'en haut, à l'inverse des aiguilles d'une montre ; quand il passe devant, il va vers la **droite** |

(Vérifié par le calcul : pour « tourne », les points de devant vont bien du côté écrit ; pour l'anneau, au moment où le
sujet est le plus bas à l'écran, c'est-à-dire devant, il va du côté écrit.)

## Le début

- **Image 0** : le sujet est là, sous son meilleur jour (de profil pour un animal), il tourne déjà, et le défi est écrit en haut (3 lignes au plus, environ 45 signes), compris sans le son.
- **L'accroche** est une invitation à essayer : « Tu peux changer le sens avec ta tête. », « Ton cerveau peut-il gagner ? », « Ce dauphin nage dans quel sens ? ». Jamais un chiffre inventé (« 90 % des gens… »), jamais la même d'une vidéo à l'autre sur la chaîne (refusée dans les 30 dernières), ni d'une chaîne à l'autre.
- **Juste après** : la première consigne, qui guide le regard.
- **Leviers** : `orgueil`, `satisfaction`. **Le piège** : un défi qu'on ne comprend pas sans relire.

## Écrire l'accroche et le défi

L'accroche (`--accroche`) reste en haut pendant toute la vidéo ; les phrases du défi (`--defi`, séparées par `|`) sont les
feuilles d'une pancarte : la première descend au bout de ses cordes, puis chaque feuille se soulève et laisse voir la suivante, chacune pile sur le mouvement (un quart de tour, ou un huitième d'anneau), avec
une note de musique au même instant. Chacune reste au moins 5 s, et la deuxième (« change de sens », la plus dure) 6,5 s
au moins.

**Ce qu'on dit.** Le sujet et les objets **tournent sur eux-mêmes** (« il tourne sur lui-même », jamais « il tourne autour
de quelque chose ») ; seul l'animal de l'anneau « fait le tour de l'anneau » ou « nage en rond ». La vidéo est **un défi
lancé au spectateur, à ses yeux et à son cerveau** : il n'y a rien à apprendre, tout se joue dans sa tête. Parle-lui
directement, au tutoiement.

**Le défi** : 5 à 7 phrases, dans cet ordre :
1. constater le sens : « Il tourne vers la droite… » (selon `sens`, voir le tableau) ;
2. demander de changer : « Maintenant, force-le à tourner vers la gauche. », « Essaie de le voir tourner vers la gauche. »,
   pour l'anneau « Maintenant, imagine que tu le vois d'en dessous. » ;
3. une ou deux astuces : « Fixe la pointe. », « Cligne des yeux. », « Regarde ses pattes, pas son dos. », « Fixe le point
   le plus bas de l'anneau. » ;
4. revenir ou insister : « Et maintenant, reviens vers la droite. », « Il passe devant… ou derrière ? » ;
5. finir par une question pour les commentaires : « Tu as réussi ? Dis-le en commentaire. », « Combien de fois as-tu
   changé de sens ? ».

Chaque phrase tient sur 2 lignes (environ 40 signes), en français correct, accordée au sujet : « elle » pour la girafe, la
théière, la tortue… (la liste des sujets féminins est `FEMININ` dans `outils/illusions/defis.py`). Une astuce doit coller
au sujet (pas de « fixe la pointe » sur un chat). **La suite de phrases n'est jamais la même deux fois sur une chaîne** :
`fabriquer.py` refuse une suite déjà utilisée ; relis aussi les dernières du registre pour ne pas écrire presque la même.
Sans `--defi`, Clap tire une suite dans sa banque d'essai (59 phrases, 16 accroches) : c'est bien pour le premier passage,
pas pour une vidéo publiée.

## Un style sans voix : ce qui change dans le parcours

Comme la conversation SMS « à lire » : **aucune voix, rien à payer, montage direct**.
- `nouvelle_video` : crée la vidéo (`style` = `illusion`, `sans_voix` = true, et `duree` = `courte` quelle que soit la durée
  choisie par le compte : une illusion fait 25 à 50 s, selon son défi), fais le premier passage de `fabriquer.py` (voir « Le sens »),
  puis écris 3 accroches (`accroches` = [{texte, image, mecanisme, conseille}]) : trois couples accroche + défi différents
  (par exemple joueur, calme, mystérieux), tous justes pour ce sens, avec dans `image` ce qu'on verra (« Un renard en carton découpé
  qui tourne sur lui-même dans une forêt de papier »). Aucun fait à vérifier, aucune recherche. Pour celle que tu conseilles
  (`accroche_choisie`), écris `texte` = [{phrase, image}] (l'accroche, puis chaque phrase du défi ; dans `image`, ce que fait
  le sujet à ce moment). **Pas de `prix_voix`** : il n'y a pas de version lue. Pas de `texte_joue.txt`, pas
  d'`outils/ecriture.py`, pas d'`outils/voix.py`. Puis, dans la même demande, le travail de `monter` :
- `monter` : second passage de `fabriquer.py` avec l'accroche et le défi gardés, puis `outils/rendu.py`, puis
  `controle_illusion.py`. Regarde `planche-secondes.jpg` en entier (sujet reconnaissable, rien de coupé, textes lisibles,
  chaque phrase assez longtemps à l'écran), écris `video` = {fichier: `videos/<id>/video.mp4`, planche:
  `videos/<id>/planche-secondes.jpg`, couverture: `videos/<id>/couverture.jpg`, note}, lance `outils/verifier.py`, puis
  `publication` comme d'habitude : le titre pose le défi (« Tu le vois tourner dans quel sens ? »), le commentaire épinglé
  relance la question. Pas de fait, pas de source.
- `message` sur la vidéo (« Dire quelque chose à Clap ») ou `corriger` : refais le second passage avec les nouvelles phrases
  (même famille, même sujet, même graine) puis le rendu ; pour un autre sujet, refais les deux passages. Rien à payer, rien à
  annoncer.
- Avec la publication automatique (Clap Pilote) : une illusion se fait de bout en bout sans dépense et ne compte pas dans
  le plafond du mois ; c'est toi qui écris l'accroche et le défi, comme à la main.

## Le son TikTok conseillé

Une illusion est faite pour un son du moment : **conseille-en un presque toujours** (`recettes/musique-tiktok.md`), au
volume « 100 % ». Choisis un son calme, lent ou hypnotique, dont le temps fort revient environ toutes les 5 à 7 s (le
rythme des phrases) ; jamais un son agité qui ferait croire à un clignotement.

La version sans musique : **`python3 outils/illusions/sans_musique.py <dossier>`** → `video-tiktok.mp4` (l'image de
`video.mp4` reprise telle quelle, son muet), puis `video.tiktok` = `videos/<id>/video-tiktok.mp4`.
N'utilise pas `outils/rendu.py --sans-musique` pour ce style : la musique d'une illusion est dans la piste « voix »
(`voix_finale.wav`), il la garderait.

## La règle d'or (sinon l'illusion casse)

Projection sans perspective ; aucune taille, aucun éclat, aucune couleur ni aucun ordre de dessin qui dépende de la
profondeur : les fils sont soudés là où ils se croisent, l'ombre est celle du mobile entier sur le mur. Elle est garantie par
construction : le dessin (`moteur/src/formats/illusion/`) ne reçoit jamais la profondeur, et `controle_illusion.py` vérifie le fichier de données, le code du dessin, et que le
sujet vu dans un miroir, tournant dans l'autre sens, tombe exactement aux mêmes pixels. **Ne la contourne jamais** : pas
d'ombre d'une patte sur l'autre, pas de brouillard, pas de fil plus gros devant, pas de tri, pas de flou, pas de dessin ajouté
par-dessus le sujet, pas de `plans.tsx` réécrit à la main.

## Les règles

- **Jamais de bruit de pas**, même pour un animal qui marche (règle permanente). La musique seule : nappes, cloches,
  notes longues ou boîte à musique, une note d'accent pile à chaque phrase. Le son du style ne sait pas faire de bruit de
  pas, et le contrôle le vérifie.
- Pas d'effet stroboscopique ni de clignotement : le mouvement est régulier et continu.
- **Jamais de lueur, de halo ni de rayon** : la beauté vient de la matière (le métal, les perles, le carton) et du vrai décor.
- Durée : 35 à 50 s. La vidéo fait un nombre entier de tours quand ça n'ajoute pas plus de 4 s : elle boucle sans à-coup.
- Une seule illusion par jour dans la même famille ; le tirage varie les familles d'un jour à l'autre.
- Les sujets moins parlants (le rat, la souris, la tortue, « WOW »… : `FAIBLES` dans `sujets.py`) ne sont jamais tirés au
  hasard : seulement si l'utilisateur les demande.
- Une vidéo préparée avant la version 3.34 (`medias/nuage.bin`) se monte toujours, en perles ; pour lui donner le nouveau
  dessin, refais le second passage de `fabriquer.py`.

## Les pièges

- **Le sens écrit faux** : la pire erreur (le spectateur voit l'inverse de ce qu'on lui dit). Lis toujours `sens` dans
  `reglages.json` et redonne `--graine` au second passage.
- **Le texte trop long** : `fabriquer.py` refuse au-delà de 3 lignes d'accroche ou 2 lignes par phrase. Raccourcis ; ne
  réduis pas la taille.
- **L'anneau** : le sujet est plus petit et vu un peu d'en haut. La silhouette et « tourne » se lisent mieux : préfère-les pour
  une première vidéo ou une couverture.
- **Un mot qui tourne** ne se lit que de face, un tour sur deux il est à l'envers. À garder pour des chaînes qui jouent avec
  les mots.
- **Les gros quadrupèdes** (ours, hippopotame, cochon) se ressemblent un peu : varie avec d'autres animaux.
- **La police Inter** sert à mesurer la longueur des textes (celle de l'ordinateur, sinon celle du kit) ; sans elle, la
  longueur est estimée largement.
- **Pillow** (module d'images de Python) est nécessaire : sans lui, `fabriquer.py` s'arrête et dit quoi faire.
- Certaines personnes ne voient le sujet tourner que dans un sens : c'est le propre de ces illusions. Les astuces aident,
  sans garantie ; ne promets jamais « tout le monde y arrive ».
