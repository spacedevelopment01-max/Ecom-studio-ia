# Les images réelles (styles à photos et vidéos)

`python3 outils/medias.py <dossier> "<recherche en anglais>" [--photo | --video] [--nombre 3] [--nom prefixe]` (gratuit, Pixabay) ; `--commons` : les images d'archives libres de Wikimédia Commons (sans clé). Les fichiers vont dans `<dossier>/medias/`, leur source et leur licence dans `medias.json`.

## Choisir

- **On voit ce dont la voix parle** : elle parle d'un plat, d'un objet, d'un geste, on voit ce plat, cet objet, ce geste ; jamais une carte postale de la ville à la place, **jamais une image qui contredit la voix** (une tente neuve et intacte sur « la toile est fendue »), ni une image qu'on ne reconnaît pas (une viande sombre sur « le poulet Marengo »). Sans la bonne image, le nom de la chose écrit en grand vaut mieux.
- **Des vidéos d'abord : au moins la moitié des plans en vidéo** quand Pixabay en a. Une suite de photos fait diaporama. Les photos restent pour ce qu'aucune vidéo ne montre (une époque ancienne, une œuvre, un objet précis : `--photo`).
- **Une nouvelle image toutes les 1,5 à 2 s** (deux ou trois par phrase), jamais la même deux fois ; un même plan filmé ne reste pas plus de 2 s, sauf s'il change vraiment en route. Un titre ou un chiffre qui arrive compte comme un changement.
- **Une histoire vraie montre ses vraies images** : pour le moment clé (le lieu, l'objet, le document), cherche d'abord avec `--commons`. **La bonne époque** : une invention de 1810 se montre avec sa gravure ou son bocal d'époque, jamais avec une boîte de conserve moderne. Pixabay complète avec l'ambiance (la neige, la nuit, la forêt).
- Pour une époque ancienne, cherche « vintage », « old », « 19th century », « painting », et écris « reconstitution » si l'image n'est pas d'époque. Ne présente jamais une image comme une preuve si elle ne l'est pas.
- **Affaire criminelle** (`crimes`) : la règle du sujet passe avant (`recettes/categories/crimes.md`) ; seulement des lieux d'enquête, des documents, des objets, jamais rien de choquant.
- **Œuvres protégées** (`cinema`, `musique`, `jeuxvideo`, `livres`) : aucune image réelle. Pour `art`, seulement des œuvres anciennes libres de droits.

## Regarder

**Regarde chaque image avant de l'utiliser** (pour une vidéo, sa planche `medias/apercus/<nom>.jpg` : trois images, au début, au milieu et à la fin). Une recherche ramène parfois une personne, un logo, un texte incrusté, autre chose que le sujet, ou une autre époque. Pas de personne reconnaissable mise en scène de façon gênante. Une vidéo qui change de sujet en route : prends-en une autre, ou commence plus loin (`depart`).

## Monter

- `<Media src="medias/x.jpg" />` : une photo change de cadre toute seule toutes les 2 s (`mouvement="avant|arriere|gauche|droite"` pour un glissement, `"marche"` pour des yeux qui avancent, `"fixe"` pour ne rien bouger) ; une vidéo garde son propre mouvement et **se pose avec sa durée**, telle que l'outil l'affiche : `<Media src="medias/x-1.mp4" duree={12.4} depart={3} />`. Mieux vaut un plan plus court que la vidéo : plus long, elle reprend au début.
- `titre="…" sous="…"` dans `<Media>` (ou `<Legende texte="…" sous="…" />` par-dessus une vidéo) pour une date, un lieu, un chiffre ; `<SousLaLoupe>` pour un détail à voir, `<Tirages>` pour plusieurs exemples d'un coup (`recettes/styles/reel.md`).
- **Deux textes à l'écran au plus en même temps** (le sous-titre compris), et la même mention ne s'écrit jamais deux fois sur la même image.
- **Une histoire vraie dit où et quand dès les premières secondes** (le pays, l'année, et le nom sous lequel on la connaît), dans la phrase ou à l'écran : un inconnu sait de quoi on parle avant 3 s.
- La ligne de crédit, quand la licence la demande, va dans la description de la vidéo.
