# 💬 La conversation SMS (`sms`)

On espionne une conversation. **À lire** (sans voix, gratuit) ou **lue à deux voix** : c'est le client qui choisit (consignes, « Les conversations SMS »). `config.json` : `"sousTitres": "aucun"`.

## Écrire
- **Le premier message est déjà choquant ou intrigant**, et le nom du contact dit la relation (Maman, Mon patron, Le voisin).
- Des messages courts, comme de vrais messages ; l'enjeu monte à chaque réponse ; un malentendu ou un secret qui grossit. « … en train d'écrire » crée l'attente avant les gros messages.
- **Le dernier message retourne tout.**
- Personnages **toujours inventés** : jamais une vraie personne, jamais une vraie marque qui répond.

## Le début
- **Image 0** : le premier message est **déjà là**, avec le nom du contact. La conversation est le texte à l'écran : pas de titre en plus.
- **Juste après** : « … en train d'écrire », puis une réponse qui aggrave tout.
- **Leviers** : `rire`, `enjeu`, `curiosite`.

## Monter les plans (`import {Conversation} from '../formats'`)
- `<Conversation contact="Maman" avatar="👩" messages={[{de: 'moi'|'lui', texte: '…', t: 0.5, reaction: '😂'}, …]} />` sur toute la vidéo (`reaction`, facultatif : l'émoji que l'autre colle sur la bulle, une ou deux fois par conversation). Le format montre un vrai téléphone et son clavier : il joue le son de chaque bulle, affiche « écrit… » avant chaque message de « lui », tape les messages de « moi » lettre par lettre, vibre, et saute quand quelqu'un crie (« ??? », tout en capitales). Un émoji dans un message est montré en 3D ; un message fait seulement d'émojis (3 au plus) s'affiche en très grand, sans bulle : bon pour une chute. `theme="clair"` pour une scène de jour, `heure="7:58"` (l'heure du téléphone, qui aide à raconter).
- **À lire** : `messages.json` = [{"de": "moi"|"lui", "texte": "…", "ecrit": true?}] (`ecrit` : une attente avant un message qui compte), puis `python3 outils/sans_voix.py <dossier>` donne le temps de chaque bulle (`messages_temps.json`, à recopier tel quel). La chute reste à l'écran au moins 2,5 s. Musique 0,3 à 0,4.
- **Lue** : `dialogue.json`, une voix par personnage.

## Pièges
- Un premier message banal (« salut ça va ? ») ; une conversation qui explique au lieu de faire vivre ; des messages trop longs pour être lus.
