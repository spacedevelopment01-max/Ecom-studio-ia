/**
 * Le réglage de la nouvelle chaîne des angles (méthode retenue le 28 novembre 2026, docs/studio/METHODE-ANGLES-RETENUE.md).
 * Allumée par défaut depuis le 22 décembre 2026 : le propriétaire l'a validée et demandée (« Parfait donc incorpore cette
 * façon de faire dans sina »), et une seule façon de faire chaque chose reste en place. C'est la SEULE façon de faire les
 * angles : l'ancienne chaîne (angles-chain.ts) ne part plus que si l'administration écrit `sina.angles.v2` = false, en
 * attendant son retrait après l'essai réel.
 */
import { getJsonSetting } from "../../settings";

export const REGLAGE_ANGLES_V2 = "sina.angles.v2";
export const anglesV2Allume = (): boolean => getJsonSetting<unknown>(REGLAGE_ANGLES_V2, true) !== false;
