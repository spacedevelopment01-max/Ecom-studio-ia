# La méthode de recherche OpenAI retenue (figée le 28 novembre 2026)

Décision du propriétaire : « Enregistre intégralement la configuration ayant permis d'obtenir cette étude […] Ne modifie
pas cette configuration sans test comparatif. » Toute modification passe par un essai côte à côte avec celle-ci.

## Configuration exacte

Appel direct à la Responses API d'OpenAI (`POST https://api.openai.com/v1/responses`), sans le routeur de SINA :

```json
{
  "model": "gpt-6.2-astra",
  "reasoning": { "effort": "high" },
  "tools": [{ "type": "web_search", "search_context_size": "high", "external_web_access": true }],
  "tool_choice": "required",
  "include": ["web_search_call.action.sources"],
  "max_tool_calls": 16,
  "max_output_tokens": 16000,
  "store": false
}
```

Script : `lancer-openai.py` (même dossier). Tarifs comptés : 8 $ le million de jetons d'entrée, 0,40 $ en cache,
40 $ en sortie, 0,01 $ par recherche ; 1 $ = 0,86 €.

## Les deux essais

| | Essai B1 | Essai B2 (l'étude retenue) |
|---|---|---|
| Consigne | `B1-consigne-envoyee.txt` (partie 15 du cahier des charges, harnais seul) | `B2-consigne-envoyee.txt` (demande libre du propriétaire, mot pour mot, toute la gamme) |
| Requête exacte | `B1/requete.json` | `B2/requete.json` |
| Réponse brute complète | `B1/reponse-complete.json` | `B2/reponse-complete.json` |
| Recherches effectuées | `B1/recherches.json` (9, dont 1 page ouverte, 1 recherche dans une page) | `B2/recherches.json` (17, dont 3 pages ouvertes) |
| Sources consultées | `B1/sources.json` (151) | `B2/sources.json` (292) |
| Citations dans le texte | `B1/citations.json` (21) | `B2/citations.json` (36) |
| Texte rendu | `B1/resultat.md` | `B2/resultat.md` |
| Modèle réellement utilisé | gpt-6.2-astra | gpt-6.2-astra |
| Jetons | 77 276 en entrée, 5 287 en sortie | 114 723 en entrée, 7 866 en sortie |
| Durée | 152 s | 282 s |
| Coût | 0,79 € | 1,18 € |
| Vérification | `B1/verification-des-citations.md` | `B2/verification-des-citations.md` et `B2/verification-complete.md` |

## Ce qu'une URL ne prouve pas

Une source rendue par OpenAI n'est pas une information vérifiée. Chaque chiffre, prix et citation utile est relu sur
sa page par un vérificateur à part ; ce qui n'est pas retrouvé est marqué « non confirmé ». Reddit refuse la lecture
automatique : ce qui ne repose que sur Reddit reste « non vérifié ».
