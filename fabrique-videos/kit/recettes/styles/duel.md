# ⚔️ A contre B (`duel`)

Deux choses face à face sur un écran partagé (lion contre tigre, Paris contre Tokyo, 1995 contre aujourd'hui, la Lune
contre Mars…), 3 ou 4 critères dont les barres se remplissent, puis le vainqueur, ou « à toi de juger ». Le spectateur
prend parti et le défend en commentaire. Composants : `moteur/src/formats/duel.tsx`. Exemple complet : `exemples/styles/duel.tsx`.

## Le début

- **Image 0** : les deux adversaires et « VS » déjà en place, le titre « A CONTRE B » en haut.
- **Première phrase** : la question qui force à choisir un camp, avec ce qui rend le duel serré, ou un renversement vrai (« Le roi des animaux n'est pas le plus lourd des deux »).
- **Juste après** : le premier critère, déjà surprenant.
- **Leviers** : `camp`, `vertige`. **Le piège** : un duel joué d'avance.

## Choisir le duel et les critères
- Deux adversaires que les gens comparent déjà entre eux (une vraie dispute de cour de récré), connus de tout public.
- 3 ou 4 critères **mesurables et vérifiés** : chaque valeur vient d'au moins **deux sources sérieuses** (`recettes/faits.md`).
  Écrire les sources dans le plans.tsx (en commentaire) et dans `faits` de la vidéo.
- Une valeur qui varie : « environ » (`environ: true` affiche « ≈ ») ou une fourchette (`texteGauche: '150 à 250 kg'`, les
  barres prennent le milieu). Jamais un chiffre précis inventé pour faire joli.
- **Si les sources se contredisent : aucun chiffre.** Le critère reste, avec `egal: "Les sources ne sont pas d'accord"`, et
  la voix le dit. C'est honnête et ça fait commenter.
- Un critère sans nombre est permis (`texteGauche: 'en groupe', texteDroite: 'seul'`).
- `gagnant` d'un critère : seulement quand la différence est nette et vérifiée. Le côté gagnant prend un « +1 ».
- Le verdict : `gagnant: 'gauche' | 'droite'` si les critères le disent clairement ; sinon `'juger'` (« À TOI DE JUGER »)
  avec `sous` qui résume le vrai (« Sur la balance : le tigre »), ou `'egal'`. Jamais un « vainqueur » d'un vrai combat que
  personne n'a vu : on dit « sur le papier ».
- Pas de duel entre deux personnes réelles, deux marques, deux pays sur un sujet qui fâche, ni deux religions ou partis.

## L'ordre
- Le critère le plus parlant d'abord, un critère qui renverse la tendance au milieu (le duel se resserre), le plus disputé à
  la fin. Le plus gros rebondissement aux deux tiers.

## La voix (texte.txt) et les pauses
- Une phrase par critère : son nom, puis les deux valeurs (« Le poids : un lion mâle pèse de 150 à 250 kilos, un tigre du
  Bengale de 180 à 260. »), puis éventuellement « Point pour le tigre. ».
- Avant le verdict : « Alors, qui gagne ? » et `pauses.json` : 1,5 à 2 s de silence après (le tampon « VAINQUEUR ? » bat).
- Fin : le verdict et une question qui fait prendre parti (« À toi de juger, en commentaire. »).
- Durée : 3 critères ≈ 30 s ; 4 ≈ 40 s.

## Monter le plan
- **Un seul plan** `<Duel>` pour toute la vidéo : `criteres[i].t` = moment où la voix commence le critère (dans phrases.txt),
  `suspense` = début de « Alors, qui gagne ? », `verdict.t` = début de la phrase du verdict.
- Les critères à venir sont déjà là, en attente (« ? »), pour que l'écran ne soit jamais vide.
- Illustrations : un objet en relief (`emoji: '🐊'`, net même en grand ; `python3 outils/objets.py --chercher "<mot>"
  "<mot>" --style duel` trouve le bon et donne la ligne à écrire), un dessin prêt (`dessin: 'lion' | 'tigre'`), un dessin
  SVG écrit pour la vidéo (centré sur 0,0, environ ±220 ; il peut bouger : `dessin: (t) => <g>…</g>`) ou une vraie image
  Pixabay (`src`, montrée dans un rond). Les deux côtés dans le même style (deux objets, deux dessins ou deux photos). Jamais de personne ni de visage réaliste, aucun logo.
- `couleurs` : `[lumière, couleur, ombre]` de chaque côté (par défaut or à gauche, orange tigré à droite) : prendre des
  couleurs qui disent chaque adversaire (bleu glacé contre rouge feu, vert contre violet…).
- Titres longs (« 1995 CONTRE AUJOURD'HUI ») : la taille s'adapte ; `mot="ou"` remplace « contre » si besoin.
- `config.json` : `"sousTitres": "bas", "sousTitresTaille": "petit"` (les grands sous-titres couvriraient les barres).
  Bruitages (CLAUDE.md, « Les bruitages ») : `tampon` quand le « VS » claque (0,35) et au verdict, `ping` au « +1 » (0,25) ;
  rien pour l'arrivée d'un critère. Musique épique, 0,14 à 0,16.

## Faire vivre une chaîne sans se répéter
- Alterner les familles : animaux, villes, époques (« 1995 contre aujourd'hui » : prix, objets, habitudes), planètes,
  sports, objets du quotidien, records.
- Changer les couleurs des côtés et le type d'illustration d'une vidéo à l'autre.
- Ne jamais refaire un duel déjà fait sur un compte de cet ordinateur ; une revanche (« et en vitesse ? ») peut faire une
  série (`recettes/series.md`).

## Pièges
- Un chiffre pris dans une seule source, ou deux chiffres qui ne mesurent pas la même chose (mâle et femelle, ville et
  agglomération : préciser dans `sous`, ex. « mâle du Bengale », « ville seule »).
- Un vainqueur annoncé sans que les critères le montrent.
- Des barres trompeuses : elles sont proportionnelles aux vraies valeurs ; ne jamais tricher sur l'échelle.
