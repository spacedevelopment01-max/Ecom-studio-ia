# 💡 L'astuce du quotidien (`astuce`)

Une astuce utile, montrée pas à pas (« Étape 2 sur 3 ») avec des objets dessinés proprement qui bougent tout seuls, des
flèches et un chronomètre. **Jamais de main ni de personne** : l'avocat tombe tout seul dans le sac, le bocal se secoue
tout seul. Composants : `moteur/src/formats/astuce.tsx`. Exemple complet : `exemples/styles/astuce.tsx`.

## Écrire

- **L'astuce doit être vraie et vérifiée** (`recettes/faits.md`, deux sources sérieuses : sites de cuisine reconnus,
  universités, organismes publics). On dit **pourquoi** elle marche (le gaz de la banane, l'air entre la coquille et
  l'œuf…) : c'est ce qui la rend crédible et partageable. Une promesse exagérée (« en 3 secondes » si ça en prend 20) est
  interdite : le spectateur essaie, et il revient le dire en commentaire.
- **Les astuces dangereuses sont refusées** : produits ménagers mélangés, électricité, feu, gaz, médicaments, enfants ou
  animaux exposés, tout ce qui abîme un objet coûteux.
- **Le déroulé** : 2 à 4 étapes, une phrase chacune, qui commence par un verbe (« Mets… », « Ajoute… », « Ferme… »). La
  voix dit « Étape 1 : » ; la carte du bas l'écrit toute seule. Puis **le pourquoi** (une ou deux phrases), puis **le
  piège** à éviter (le plastique, l'eau trop chaude…) : c'est la relance des deux tiers.
- **La chute** : le résultat montré en grand (l'avocat coupé, l'œuf parfait), et une dernière phrase qui reprend la
  promesse ou le héros de l'astuce (« Merci la banane. »).
- **Durée** : 20 à 35 s (`tres_courte` ou `courte`). Une astuce qui demande plus d'une minute n'est pas une astuce.

## Le début

- **Image 0** : le problème que tout le monde connaît, déjà à l'écran (l'avocat dur comme une pierre, le nœud, la tache). Le titre du plan dit le résultat (« Un avocat mûr en 1 à 3 jours »), la promesse en couleur (`accent`).
- **Première phrase** : le problème et la promesse vraie, chiffrée si elle l'est vraiment.
- **Juste après** : la première étape commence.
- **Leviers** : `toi`, `satisfaction`, `alerte` (le geste qu'il fait de travers). **Le piège** : une promesse exagérée.

## Monter les plans (`import {PlanAstuce, …} from '../formats'`)

- **`<PlanAstuce palette titre accent etapes etape carte chrono zoom>`** : palettes `menthe`, `peche`, `ciel`, `citron`,
  `lavande`, `ardoise`. `etapes` = les noms courts des étapes (2 à 3 mots chacun, ex. `['Dans le sac', 'La banane', 'On
  ferme']`), `etape` = l'étape en cours (1, 2, 3 ; 0 = aucune ; au-delà du nombre d'étapes = toutes cochées).
  `carte` = {texte, etiquette?, debut?} : sans `etiquette`, elle écrit « ÉTAPE 2 SUR 3 ». `chrono={<ChronoAstuce texte="3 s" />}`
  ou `<ChronoAstuce de={0} a={20} unite="s" duree={2} />` (il compte). Le titre est visible dès l'image 0.
- **Zones** : place tes objets entre y = 470 et 1230 ; le format les resserre lui-même au-dessus de la carte, qui finit à 1384 (le chrono se pose sur son coin), et les sous-titres viennent dessous.
- **Objets** (tous avec `x y s rot debut entree` ; `entree` = `pop`, `tombe` (tombe d'en haut et rebondit), `gauche`,
  `droite`, `aucune` ; `x`, `y`, `s`, `rot` acceptent des clés `[[temps, valeur], …]`) : `Bocal` (`eau`, `secoue`,
  `ouvert`, les enfants vont dedans), `Oeuf` (`entier`, `fele`, `epluche`, `colle` : la coquille qui ne part pas), `Coquilles`, `Avocat` (`mur` 0 à 1, `coupe`,
  `dur`), `Banane` (`mur`), `PommeAstuce`, `Citron`, `VerreAstuce` (`niveau`, `bulles`, `glacons`), `Casserole` (`bout`),
  `SacPapier` (`ferme` 0 à 1, `transparent`, `plastique`, `gouttes` ; les enfants vont dedans et disparaissent quand il se
  ferme), `Cuillere`, `Saliere` (`verse`), `Bouteille` (sans marque).
- **Effets** : `Gaz` (un gaz invisible rendu visible, avec son nom), `Etincelles` (c'est réussi), `Verdict` (grande croix
  rouge ou coche verte avec `bon`), `Repere` (une étiquette reliée à un point), `DureesAstuce` (« sans l'astuce : 5 jours /
  avec : 2 jours », en barres), `Fleche` (de `'../formats/trait'`).
- Un objet qui manque se dessine dans `plans.tsx` dans le même style : formes simples, aplats, trait foncé de 8 à 9 px
  (`usePaletteAstuce().encre`), un reflet blanc, une ombre douce dessous. **Jamais de main, de bras ni de visage humain.**

## Varier d'une vidéo à l'autre

Change de palette selon le thème (cuisine : `menthe`, `peche`, `citron` ; maison et ménage : `ciel`, `lavande` ;
bricolage, voiture : `ardoise`), de structure (pas à pas ; « tu le fais mal / la bonne façon » avec `Verdict` ; « sans /
avec l'astuce » avec `DureesAstuce`), et de rythme (une astuce en 3 étapes, ou trois mini-astuces de 10 s sur un même thème).
Une chaîne d'astuces vit de ses séries : « Les astuces de la cuisine », « Ce que tu fais mal depuis toujours »…

## Sous-titres

**Les sous-titres sont dessinés par le format** (sous la carte, sur une pastille claire, le mot dit dans la couleur
d'accent) : mets `"sousTitres": "aucun"` dans `config.json` (sinon ils s'affichent deux fois). `sousTitres={false}` sur un
plan les cache.

## Pièges

- Une astuce fausse ou exagérée (le premier commentaire la démontera).
- Montrer une main, un bras, une silhouette « pour faire vrai » : interdit, les objets bougent seuls.
- Une étape à l'écran qui ne correspond pas à l'étape dite : `etape` change au moment où la voix dit « Étape 2 ».
- Une carte trop longue (plus de 60 caractères) : coupe la phrase, la voix dit le reste.
- Un nom de marque sur un objet (bouteille, boîte) : jamais.
