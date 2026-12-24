/**
 * LA BOUTIQUE SHOPIFY DE CE PROJET : une seule règle, pour envoyer son site, ses produits et ses articles comme pour lire ses ventes et ses acheteurs
 * (24 décembre 2026). « Envoyer mon site » prenait, à défaut, la boutique d'un AUTRE projet du même compte : le site d'une marque pouvait remplacer celui
 * d'une autre. C'est celle qui est reliée à ce projet ; ou une liaison d'avant, reliée à aucun projet, quand le compte n'en a qu'un. Avec plusieurs projets,
 * le client dit lui-même lequel s'en sert (Connexions, « Utiliser pour ce projet »).
 */
import { one } from "../db";
import type { Connection } from "../social/publish";

export const aUnAutreProjet = (userId: string, projectId: string): boolean => !!one("SELECT 1 FROM projects WHERE user_id = ? AND archived = 0 AND id != ? LIMIT 1", userId, projectId);

export function boutiqueDuProjet(userId: string, projectId: string): Connection | undefined {
  return one<Connection>(
    "SELECT c.* FROM connections c JOIN project_connections pc ON pc.connection_id = c.id WHERE c.user_id = ? AND pc.project_id = ? AND c.provider = 'shopify' AND c.status = 'active' ORDER BY c.updated_at DESC LIMIT 1",
    userId, projectId,
  ) ?? (aUnAutreProjet(userId, projectId) ? undefined : one<Connection>(
    "SELECT c.* FROM connections c WHERE c.user_id = ? AND c.provider = 'shopify' AND c.status = 'active' AND NOT EXISTS (SELECT 1 FROM project_connections x WHERE x.connection_id = c.id) ORDER BY c.updated_at DESC LIMIT 1",
    userId,
  ));
}
