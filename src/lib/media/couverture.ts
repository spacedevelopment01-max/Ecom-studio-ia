/**
 * L'image qui représente un projet : la carte de « Mes projets », la vignette de la colonne. La scène d'ouverture de son site d'abord, puis
 * ses autres scènes, puis ses photos. Avant (23 décembre 2026), seuls les rôles d'avant SINA étaient lus : un projet fait avec elle gardait un
 * pictogramme gris alors qu'il avait de belles images.
 */
const ROLES = ["site", "lifestyle", "scene", "original", "packshot", "banner", "cutout"] as const;
/** Un morceau de requête : l'identifiant de l'image, pour l'alias `a` de la table des fichiers. */
export const couvertureSql = (condition: string, a = "a") =>
  `SELECT ${a}.id FROM assets ${a} WHERE ${condition} AND ${a}.kind='image' AND ${a}.role IN (${ROLES.map((r) => `'${r}'`).join(",")}) AND ${a}.deleted_at IS NULL AND ${a}.status != 'rejected' ORDER BY CASE WHEN ${a}.role='site' AND ${a}.name LIKE '%ouverture%' THEN 0 ${ROLES.map((r, i) => `WHEN ${a}.role='${r}' THEN ${i + 1}`).join(" ")} ELSE 9 END, ${a}.created_at DESC LIMIT 1`;
