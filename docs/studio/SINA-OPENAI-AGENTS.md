# Choisir le moteur de conversation de SINA

Dans **Administration → Fournisseurs IA → Conversation SINA**, le propriétaire peut choisir OpenAI Agents avec GPT-6.3 Astra ou la conversation actuelle avec Claude. Le choix est enregistré dans `sina.openaiAgents`. Sans réglage, le lanceur du Codespace privé de la branche `codex/sina-ciel-parcours` présélectionne Agents. Ailleurs, le réglage initial reste Claude.

## Vérifier l’accès

1. Dans **Fournisseurs IA**, vérifier que la clé OpenAI est présente et activée. Une clé de projet doit permettre `api.agents.read`, `api.agents.write` et `api.responses.write`. La clé reste côté serveur.
2. En mode Agents, **Vérifier Astra et Agents** consulte le catalogue et vérifie la lecture des agents sans lancer de génération. Une clé restreinte peut aussi devoir autoriser la lecture du catalogue. Ce contrôle ne teste ni l’écriture ni la qualité des réponses.
3. Vérifier le modèle, son tarif, la date de contrôle des prix et le service de traitement. La première demande adressée à SINA peut être facturée. Aucun repli automatique sur un autre moteur si l’accès à Agents est refusé.

## Ce que fait le Studio

Pour chaque décision, le serveur relit le fil visible, les choix et corrections du projet, les documents utiles et les résultats des opérations précédentes. Il soumet ces éléments à une session OpenAI Agents sans machine ni outil externe. SINA propose une réponse et les actions au format structuré. Le serveur vérifie les paramètres, les droits et les accords, puis exécute les outils du Studio. La relecture, les inventaires courts et les ateliers spécialisés conservent leurs propres modèles et peuvent demander d’autres clés. Le bouton Claude utilise le parcours Anthropic existant. Il n’active pas Claude Managed Agents.

Le Studio demande la suppression de chaque session après lecture. La mémoire entre deux décisions reste celle du projet. Les informations transmises peuvent inclure des images. L’API Agents conserve de l’état aux États-Unis et ne propose pas de conservation nulle. En cas de coupure, consulter les reçus de réservation et le tableau de bord OpenAI. Un reçu avec `deleted: false` signale une suppression non confirmée. Un appel interrompu avant réception de l’identifiant peut aussi demander une vérification chez OpenAI.

Le comptage inclut une marge pour les instructions supplémentaires du service. Le Studio réserve le montant avant la création et applique une limite de session en centimes de dollar. Cette limite fournisseur peut être dépassée. Le débit du client reste borné à sa réservation, le dépassement est enregistré séparément. Si le coût reste inconnu, la réservation reste à vérifier. Aucune nouvelle session n’est créée automatiquement après une réponse incertaine.

## Essai reproductible avec un projet fictif

Dans un projet d’essai, valider une couleur commune à tous les supports et un angle réservé aux publicités. Reprendre le projet dans un nouveau fil et demander une publicité. Vérifier que les deux choix s’y retrouvent, puis vérifier que l’angle publicitaire ne s’impose pas au site. Corriger la couleur, puis la retirer. Vérifier chaque fois les décisions réutilisées. Un second projet doit rester indépendant.

Les tests hors réseau se lancent avec `npx vitest run tests/sina-openai-agents.test.ts`. Ils simulent uniquement le fournisseur. Les conversations, réservations, validations et lectures de la fiche passent par le code du Studio.

[Sessions et configuration OpenAI](https://developers.openai.com/api/docs/guides/agents-api/overview) · [Droits de la clé](https://developers.openai.com/api/docs/guides/agents-api/quickstart) · [Limite de session](https://developers.openai.com/api/docs/guides/agents-api/sessions/manage)
