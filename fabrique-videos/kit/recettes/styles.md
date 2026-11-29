# Les styles de vidéo

Chaque vidéo a un `style` (l'identifiant ci-dessous). Le compte peut en préférer certains (`styles` dans son état) : propose
surtout ceux-là, en les alternant. Les formats sont des composants prêts à remplir, dans `moteur/src/formats/` :
`import {Quiz, Conversation, Media, …} from '../formats';` dans `plans.tsx`. **Exemple complet de chaque format :
`exemples/styles/vitrine.tsx`.** Tous les temps donnés aux composants sont ceux du plan (0 = début du plan).

| id | nom | ce que c'est | sous-titres (`config.json`) |
|---|---|---|---|
| `dessin` | 🎨 Dessin animé | le style historique de Clap (dessins SVG, voir `dessin.md`) | `bas` |
| `reel` | 🎞 Images réelles | la voix sur de vraies photos et vidéos libres de droits | `bas` |
| `quiz` | ❓ Quiz et défis | 3 à 5 questions, compte à rebours, réponse | `bas` (ou `aucun`) |
| `histoire_ecran` | 📖 Histoire à l'écran | la phrase en gros au milieu, sur une vidéo apaisante | `centre` |
| `sms` | 💬 Conversation SMS | une histoire en messages, personnages inventés | `aucun` |
| `vraifaux` | ✅ Vrai ou faux ? | 3 à 5 affirmations étonnantes, la réponse après 3 s | `bas` (ou `aucun`) |
| `top` | 🏆 Top 5 | du 5 au 1, le numéro 1 gardé pour la fin | `bas` |
| `chiffres` | 📏 L'échelle et les chiffres | nombres qui montent, barres, tailles comparées | `bas` |
| `carte` | 🗺 Carte animée | une histoire sur une carte du monde qui bouge | `bas` |
| `avantapres` | ⏳ Avant / Après | deux époques l'une au-dessus de l'autre | `bas` |
| `expression` | 🗣 L'origine des expressions | la fiche de l'expression, puis son histoire en images | `bas` |
| `pov` | 👀 POV | « POV : tu es… », à la première personne, sur de vraies images | `bas` |

## Les images réelles (styles reel, histoire_ecran, top, avantapres, expression, pov)
- `python3 outils/medias.py <dossier> "<recherche en anglais>" [--video] [--nombre 3] [--nom prefixe]` (gratuit, Pixabay).
  Préfère les **vidéos** quand elles existent, les photos sinon. Une image par phrase environ, jamais la même deux fois.
- **Regarde chaque image avant de l'utiliser** (lis le fichier) : une recherche ramène parfois une personne, un logo, une autre
  chose que le sujet, ou une image d'une autre époque. Pas de personne reconnaissable mise en scène de façon gênante.
- Pour une époque ancienne, cherche « vintage », « old », « 19th century », « painting »… et dis « reconstitution » si l'image
  n'est pas d'époque. Ne présente jamais une image comme une preuve si elle ne l'est pas.
- `<Media src="medias/x.jpg" mouvement="avant|arriere|gauche|droite|fixe" />`, avec `<Legende texte="…" sous="…" />` pour une
  date, un lieu, un chiffre ; `<POV texte="tu es boulanger en 1789" />` pour le style POV.

## Ce que chaque format attend (les détails sont dans `moteur/src/formats/*.tsx`)
- **L'ouverture d'un quiz ou d'un vrai ou faux (obligatoire)** : le premier plan est `<IntroQuiz total={N} theme="…" reflexion={3} />`
  (« Tu fais 5/5 ? »), où N est **le vrai nombre de questions** de la vidéo. La première phrase de la voix le dit avec ses mots,
  sans détour : « Tu fais 5 sur 5 ? Trois secondes par question. » (variante permise : `defi="Personne ne fait"`, `defi="Tu tiens jusqu'à"`).
  Jamais de pourcentage inventé (« 95 % des gens se trompent ») : seulement s'il vient d'une vraie source citée.
  Le contrôleur vérifie qu'elle est là et que N est juste.
- **Quiz** : `<Quiz numero question choix={[…]} bonne={index} reflexion={3} compteA={fin de la question dans le plan} explication="…" />`,
  puis `<FinQuiz />` (« Combien tu en as eu ? Dis-le en commentaire »). La voix lit la question, **se tait pendant le compte à
  rebours** (un `pauses.json` de `reflexion` + 0,5 s après chaque question, voir CLAUDE.md), puis donne la réponse.
- **Vrai ou faux** : `<VraiFaux affirmation reponse={true|false} reflexion={3} compteA={fin de l'affirmation dans le plan} explication="…" />`,
  avec une pause dans la voix après chaque affirmation (`pauses.json`). Des affirmations qui surprennent vraiment, toutes vérifiées.
- **SMS** : `<Conversation contact avatar="emoji" messages={[{de: 'moi'|'lui', texte, t}]} />`. Une histoire qui monte, une chute ;
  personnages **toujours inventés** (jamais une vraie personne, jamais une vraie marque qui répond). **À lire** par défaut (sans
  voix : `outils/sans_voix.py`, musique seule, `"sousTitres": "aucun"`) ; **lue à deux voix** (`dialogue.json`) si le compte a
  `sms_voix` = true ou si l'utilisateur l'a choisi pour cette vidéo (voir CLAUDE.md, « Les conversations SMS »).
- **Top 5** : `<IntroClassement titre sous />`, puis `<Place rang titre sous src|emoji />` du 5 au 1.
- **Chiffres** : `<Compteur avant a unite legende decimales />`, `<Barres titre unite elements={[{nom, valeur, emoji}]} />`,
  `<Comparaison titre gauche={{nom, emoji, taille}} droite={…} />`. Calculs vérifiés deux fois.
- **Carte** : `<Carte titre centre={[lon, lat]} zoom zoomFin duree pays={['France', …]} trajet={[[lon, lat], …]} points={[{nom, lon, lat, t}]} />`
  (noms de pays en anglais, comme dans world-atlas ; coordonnées vérifiées).
- **Avant / Après** : `<AvantApres titre avant={{src, etiquette: '1925', texte}} apres={{src, etiquette: "Aujourd'hui", texte}} />`.
- **Expression** : `<Expression expression sens />` en ouverture, puis l'histoire en images réelles.
- **Histoire à l'écran** : `<Media src="medias/fond.mp4" assombrir={0.35} />` pendant toute la vidéo (vagues, route de nuit,
  pluie, forêt…) et `"sousTitres": "centre"` : la phrase s'affiche en gros au milieu.

Pour tous : la première image n'est jamais vide (le titre ou la question est là dès l'image 0), quelque chose bouge toutes
les 2 à 4 secondes, la planche (`controle.jpg`) est vérifiée image par image avant de montrer la vidéo.
