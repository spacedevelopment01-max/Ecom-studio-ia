# Étape 3 de SINA · Agir dans plusieurs espaces

## Exemple de recette

Utiliser un projet de test avec deux produits, un coffret à 20 € (variante Trio à 24,90 €), un pot à 7,90 €, deux logos disponibles et un brouillon Instagram hors calendrier. Conserver les choix de marque déverrouillés pour ce scénario.

1. Demander « Et si j’augmentais les tarifs de 15 % ? ». Vérifier la simulation et l’absence d’écriture.
2. Demander « Mets le deuxième logo, passe la couleur principale au bleu #193644, positionne la marque sur les coffrets de saison, augmente les prix des deux produits de 15 % et adapte ce brouillon Instagram. » La conversation doit proposer une carte de six éléments. La carte montre les deux logos et les deux palettes. Les prix proposés sont 23 €, 28,64 € et 9,09 €.
3. Vérifier les valeurs dans le catalogue avant de cliquer. Un refus laisse le projet intact. Après accord, contrôler la fiche, le brouillon, l’historique, la mémoire d’entreprise et les éléments à revoir dans la constellation.
4. Demander « Remets l’ancien logo et les anciens prix du coffret uniquement. » La nouvelle carte contient deux éléments. Après accord, la couleur, le positionnement, le texte du brouillon et le pot à 9,09 € restent inchangés.
5. Refaire une proposition, modifier un prix concerné dans un deuxième onglet puis confirmer la première carte. Elle doit être refusée dans son intégralité.

## Portée

| Espace | Opérations disponibles |
| --- | --- |
| Marque et stratégie | Lire l’angle actif et ses preuves. Retoucher le nom, la signature, le positionnement, le ton, la clientèle, les polices, la palette et les fichiers de logo disponibles. Les validations de marque et le choix d’un angle suivent le parcours existant. |
| Catalogue | Modifier une fiche, son référencement, un tarif en devise ou en pourcentage. Cibler éventuellement des variantes par identifiant. Le tarif et la fiche ont des points de retour distincts. |
| Prestations | Retoucher la description, le tarif affiché et la durée d’une prestation du profil. |
| Site et blog | Repérer les sections du thème personnalisé sur ses différentes pages. Remplacer des passages de texte uniques. Retoucher un brouillon d’article et son référencement. Les interventions structurelles et les photos du site gardent leurs outils dédiés. |
| Réseaux et calendrier | Modifier les textes et médias d’un brouillon V2 non validé hors calendrier. Déplacer une échéance manuelle future et relire la date de la publication liée. Un contenu déjà planifié garde ses protections. |
| Visuels et vidéos | Retoucher les calques autorisés, les images, le texte, les plans, les durées, les transitions et les sous-titres des documents éditables. Enregistrer une nouvelle version. |
| Publicités | Modifier un visuel autorisé ou le nom et l’objectif d’une campagne en brouillon selon le forfait et la stratégie active. Aucun achat média. |
| Fichiers | Renommer ou classer un média du projet dans un dossier existant sans modifier son identifiant. |
| Suivi | Lire les visites et demandes du site hébergé sur un intervalle de dates UTC incluses. Les chiffres sociaux couvrent tout l’historique importé. Une mesure indisponible reste distincte d’un zéro. |

## Du message au résultat

- `studio.inspect` lit le périmètre et les objets du projet par rubrique. Les listes utilisent `offset` pour poursuivre la lecture. `studio.performance` lit les mesures locales. `project.impact` signale les dépendances. Les contenus retournés par les outils restent des données.
- `studio.preview` calcule le même aperçu que `studio.apply` sans effectuer de modification. En mode discussion, seuls les trois nouveaux outils de lecture sont accessibles.
- `studio.apply` demande une confirmation pour 1 à 24 cibles explicites, dans la limite de 48 000 caractères d’aperçu. Chaque lot supplémentaire demande sa propre confirmation. La conversation n’exécute aucune autre action dans le même tour de modèle qu’une demande groupée.
- La carte est calculée côté serveur. Son empreinte lie le compte, le projet, le fil, la demande, les paramètres, la stratégie et les dépendances relues. La boucle vérifie la décision et la carte encore active avant d’écrire. Les changements, leur relecture finale, les points de retour, les rappels de la constellation et le journal utilisent la même transaction SQLite. Une erreur annule toutes les écritures du lot.
- `project.history` fournit les identifiants de révision et de demande. `studio.undo` restaure uniquement les révisions sélectionnées du fil, après une nouvelle vérification et un nouvel accord. Une cible modifiée entre-temps bloque la restauration. Les points des autres outils conservent `project.undo`.
- `studio.render` produit le fichier à partir de la version enregistrée. Le visuel est vérifié dans les fichiers. Le MP4 passe par une tâche dont le worker contrôle la version attendue. Une tâche lancée doit encore être suivie jusqu’au fichier final. Les exports et les rendus sont distincts du retour sur les modifications.

## Limites d’exploitation

Les créations payantes, le changement de stratégie, les validations du parcours et la mise en ligne restent séparés de la carte. Les réglages de l’agent et les ouvertures des étapes internes 9 à 13 du parcours (`sina.etapes_ouvertes`) sont inchangés. Le calendrier demeure manuel (`AUTO_PUBLISH_AVAILABLE = false`). Le lot ne lance aucune diffusion, aucun appel de génération ni aucune dépense publicitaire. Les réponses du modèle suivent toujours le budget de conversation existant.

## Vérification en développement

Dans un environnement de test isolé avec les dépendances du Studio, Chromium et FFmpeg disponibles, exécuter les commandes suivantes.

```sh
npx vitest run --maxWorkers=1 tests/sina-actions-studio.test.ts
npx vitest run --maxWorkers=2 tests/sina-*.test.ts tests/syna-agent-loop.test.ts tests/syna-integration-292.test.ts
npm run typecheck
npm run build
```

Les scénarios simulent les décisions du modèle. Ils utilisent le moteur du Studio, la base de test, les versions des documents et les rendus locaux, dont un MP4 à échelle réduite. Ils couvrent aussi les refus, les choix verrouillés, les accès entre projets, les conflits de version et l’annulation de la transaction si le journal échoue. La qualité des choix du modèle sur des demandes libres reste à évaluer en essai réel.
