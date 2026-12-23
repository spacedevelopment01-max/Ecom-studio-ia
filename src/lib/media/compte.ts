/**
 * LE MÊME COMPTE PARTOUT (23 décembre 2026) : ce que l'onglet Publicités et la banque de vidéos montrent, SINA et le ciel le comptent
 * pareil. Ils ne comptaient que les visuels ouverts dans l'éditeur : avec deux publicités créées par l'IA, SINA lisait « 0 visuel pub » et
 * l'étoile « La publicité » se disait sans objet.
 */
import { all, json } from "../db";
import { strategyVisibilitySql } from "../marketing-strategy/visibility";
import { isAdVisual } from "./bank";

/** Dernière version seulement : une image refaite (changement de modèle, éditeur) remplace la précédente (même lignée, ou même création modifiable). */
export const derniereVersionSql = (projectId: string) => `NOT EXISTS (SELECT 1 FROM assets b WHERE b.project_id = assets.project_id AND b.user_id=assets.user_id AND b.deleted_at IS NULL AND b.kind = assets.kind AND ${strategyVisibilitySql(projectId, "asset", "b.id")} AND b.id != assets.id AND b.created_at >= assets.created_at AND (
      (assets.version_of IS NOT NULL OR EXISTS (SELECT 1 FROM assets c WHERE c.version_of = assets.id)) AND COALESCE(b.version_of, b.id) = COALESCE(assets.version_of, assets.id) AND b.version > assets.version
      OR COALESCE(json_extract(assets.meta, '$.poster.docKey'), json_extract(assets.meta, '$.adDoc.docKey')) IS NOT NULL AND COALESCE(json_extract(b.meta, '$.poster.docKey'), json_extract(b.meta, '$.adDoc.docKey')) = COALESCE(json_extract(assets.meta, '$.poster.docKey'), json_extract(assets.meta, '$.adDoc.docKey')) AND b.created_at > assets.created_at
    ))`;

/** Ses publicités (images et vidéos) et ses vidéos montées, telles que les onglets les montrent : ni refusées, ni jetées, ni anciennes versions. */
export function compteDesCreations(projectId: string): { publicites: number; videos: number } {
  const vues = all<{ kind: string; role: string; meta: string; name: string }>(
    `SELECT kind, role, meta, name FROM assets WHERE project_id=? AND deleted_at IS NULL AND status<>'rejected' AND role IN ('ad','video') AND ${strategyVisibilitySql(projectId, "asset", "assets.id")} AND ${derniereVersionSql(projectId)}`, projectId)
    .filter((a) => !a.name.includes("refusee")).map((a) => ({ ...a, meta: json<Record<string, unknown>>(a.meta, {}) }));
  return { publicites: vues.filter(isAdVisual).length, videos: vues.filter((a) => a.kind === "video" && !isAdVisual(a)).length };
}
