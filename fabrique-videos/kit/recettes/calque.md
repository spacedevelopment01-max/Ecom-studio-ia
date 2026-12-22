# Calquer la vidéo qui a déjà marché (toutes les vidéos avec un texte)

Le sujet a fait ses preuves (`recettes/demande.md`), sa forme aussi. Avant d'écrire, on regarde les 5 Shorts les plus vus sur cette histoire et on reprend **leur construction** partout où la nôtre serait plus lente, plus prévisible ou plus sage : l'ordre des temps forts, ce qui est gardé pour la fin, le moment où ça concerne le spectateur, le rythme de l'image. **On ne reprend jamais le contenu** : ni leurs phrases, ni leurs images, ni leurs titres, ni leur montage plan pour plan.

**Sauf « De chaque pays »** (`chaquepays`) : sa fiche fixe déjà sa construction ; ni Shorts décortiqués, ni calque. S'en passent aussi les styles sans voix, et les parties 2 et suivantes d'une série (le calque de la première vaut pour toutes). Un sujet imposé par le client se calque comme les autres. Un jeu, une liste, une astuce : même outil, avec le sujet à la place de l'histoire.

## 1. Décortiquer les 5 meilleures

1. `python3 outils/decortiquer.py --histoire "<histoire>" --compte <compte> --sujet "<preuve.sujet>" [--recherche "<autres mots>"]… [--lien <Short>]… [--exclure recette]…` (gratuit). Il cherche les Shorts sur YouTube, garde les 5 plus vus (**jamais un Short sous 50 000 vues** ; s'il en reste moins, il en étudie moins), les télécharge un par un, les transcrit et les efface aussitôt. **Une seule fois par histoire** : c'est rangé, il ne refait rien.
   - **Les 5 doivent parler de la même chose que notre vidéo.** Chaque recherche dit le sujet **et** l'angle (« origine du croissant », jamais « croissant », qui ramène des recettes), en français et avec le nom anglais ; 2 à 4 recherches. `--chercher "<recherche>"` montre la liste avant ; `--exclure recette` (ou `tuto`…) retire les hors sujet ; un Short hors sujet ne se calque jamais : `--refaire` avec de meilleurs mots.
   - TikTok : cherche « <histoire> tiktok » sur le web, puis la même vidéo en Short, et passe-la avec `--lien`. **Jamais Instagram ni Facebook**, **jamais avec le compte du client** (il risquerait d'être bloqué).
2. Lis chaque transcription, regarde les images clés (`decortique/<histoire>/images/`), puis complète `decortique/<histoire>/decortique.json` :
   - pour chaque Short lu en vidéo : `relances` = [{t, phrase, type}] (types : question, sauf_que, chiffre, promesse_fin, retournement, revelation, danger, toi, element), `rebondissement` = {t, quoi} ou "aucun", `fin` (la dernière phrase et ce qu'elle laisse), `texte_ecran` (ce qui est écrit, ou "aucun") ;
   - pour les 5 ensemble : `construction` = {accroche, relances, rebondissement, fin, rythme}, une phrase chacun ; et `remarque` s'il y en a moins de 5.
3. La même commande avec `--verifier`, jusqu'à ✅ ; `--tableau` les montre côte à côte.

**La roue de secours : une panne de YouTube ne bloque jamais la fabrication.** Sans résultat, l'outil prend les liens de preuve de la carte. S'il n'y a vraiment rien à regarder (« Aucun Short n'a pu être regardé »), écris quand même l'histoire : note `decortique` dans la vidéo (`etat.py video <id> '{"decortique": "decortique/<histoire>/decortique.json"}'`), calque la vidéo de la preuve si une autre source la raconte, et dis-le au client en une phrase dans le mot de fin (« YouTube ne répondait pas : je n'ai pas pu regarder les vidéos qui ont marché sur cette histoire, je l'ai écrite d'après ses sources »). S'il n'a pu lire que les titres et les vues (`repli`), la construction se tire de ce qu'ils promettent ; dis-le aussi. **Le mode conforme** aux conditions de YouTube (`conforme` = true dans le décortiqué, allumé par le vendeur) : rien n'est téléchargé, `construction` vient des titres, des durées et des sources ; ce n'est pas une panne, rien à dire.

## 2. Lire la plus vue des 5

`python3 outils/calque.py --lire <lien>` : titre, durée, vues, chapitres et, si possible, transcription minutée. Sinon, sa transcription ou un résumé minuté sur le web (2 recherches au plus). **Jamais un temps inventé** : un moment que tu n'as pas pu dater a `t` = null, ou sa place dans le texte (`part`, de 0 à 1). Si les vidéos courtes sur ce sujet font peu de vues et qu'une longue en fait des millions, l'angle qui retient est dans la longue : écris-le dans `remarque`.

## 3. Poser la nôtre à côté : `<dossier>/calque.json`, avant les accroches

```
{"preuve": {"url": "…", "titre": "…", "vues": 1234567, "duree": 61, "format": "court", "lu": "transcription",
            "decortique": "decortique/<histoire>/decortique.json"},
 "leur": {"accroche": {"t": 0, "quoi": "ce qui est dit et montré"},
          "retournement": {"t": 9, "quoi": "le premier moment où ce qu'on croyait change"},
          "revelation": {"t": 41, "quoi": "la réponse, le nom, la pièce décisive"},
          "toi": {"t": 50, "quoi": "le moment où ça concerne le spectateur"},
          "changements_image": "un plan toutes les 2 s", "silences": "…", "musique": "…", "derniere_phrase": "…",
          "temps_forts": [{"t": 0, "role": "accroche", "quoi": "…"}, …]},
 "notre": {"duree": 32, … les mêmes champs, pour la vidéo que tu vas écrire (18 caractères lus par seconde)},
 "reprises": [{"temps_fort": "retournement", "leur": "…", "avant": "ce que la nôtre faisait", "apres": "ce qu'elle fait"}],
 "remarque": "…"}
```

- `preuve.format` : "court" (moins de 3 min) ou "long". `preuve.duree` : la vraie durée, sinon `null` (jamais une durée devinée). `preuve.lu` : transcription, chapitres, resume, images ou page.
- `temps_forts` : 5 à 12 de chaque côté, dans l'ordre. Rôles : accroche, verrou, retournement, obstacle, revelation, toi, chute. `toi` = null chez eux s'il n'y en a pas.
- Chez nous, l'accroche est à 0 s, et tout est rempli : `duree`, `changements_image`, `silences`, `musique`, `derniere_phrase`.

## 4. Comparer, en proportion de la durée

- **Plus lente** : un temps fort qui arrive chez nous plus de 10 % plus tard que chez eux. Avance-le.
- **Plus prévisible** : on raconte dans l'ordre des dates là où ils sautent ; pas de retournement là où ils en ont un ; notre révélation est déjà dans l'accroche alors qu'ils gardent une pièce pour la fin. Reprends leur ordre.
- **Plus sage** : ils montrent la pièce la plus forte, le détail qui choque ou fait sourire, le geste ; nous, un décor. Ils parlent au spectateur ; nous, de loin. Leur dernière phrase laisse une question ou un frisson ; la nôtre résume. Reprends leur façon.
- **Ce qu'ils montrent en premier** (la menace, l'ampleur, ce qui fait peur ou envie) se garde toujours, condensé dans les 5 premières secondes. Leur surprise la plus forte est promise dès l'accroche et tenue à la fin.
- Une vidéo longue : garde l'ordre et le rôle de ses temps forts, ramenés à notre durée.

Chaque reprise s'écrit dans `reprises`. Si la nôtre est déjà plus rapide, plus surprenante et plus osée partout : `reprises` = [] et dis pourquoi dans `remarque`. Puis écris les accroches et le texte **d'après `notre` corrigée**.

## 5. Les contrôles

`python3 outils/calque.py --verifier <dossier>` refuse un calque incomplet ou un temps fort plus lent sans reprise ; `--tableau <dossier>` le montre en clair. `outils/ecriture.py` refuse un texte sans histoire décortiquée ni calque valable. Après le montage, relis la planche avec le tableau : le temps fort est-il à l'image au moment prévu ?
