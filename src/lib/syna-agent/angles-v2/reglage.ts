/**
 * Le réglage de la nouvelle chaîne des angles (méthode retenue le 28 novembre 2026, docs/studio/METHODE-ANGLES-RETENUE.md).
 * Éteint par défaut tant qu'elle n'a pas été réussie par SINA seule, avec la vraie IA, sur plusieurs clients inventés
 * (règle d'un lot fini). Allumé (`sina.angles.v2` = true dans l'administration), c'est la SEULE façon de faire les angles :
 * l'ancienne chaîne (angles-chain.ts) ne part plus. Éteint, rien ne change pour le client.
 */
import { getJsonSetting } from "../../settings";

export const REGLAGE_ANGLES_V2 = "sina.angles.v2";
export const anglesV2Allume = (): boolean => getJsonSetting<unknown>(REGLAGE_ANGLES_V2, false) === true;
