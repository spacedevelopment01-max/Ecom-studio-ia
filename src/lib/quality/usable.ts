import { strategyContentVisible, strategyVisibilitySql } from "../marketing-strategy/visibility";
/**
 * Règle unique de réutilisation automatique d'un asset (thème, publicités, publications, montages vidéo) :
 * ce qui est REJECTED ne revient jamais tout seul ailleurs, et un défaut fatal ne devient jamais réutilisable,
 * même après un choix manuel (inspection seulement).
 *
 * Assets antérieurs à la barrière (sans meta.gate : envois du client, rendus locaux, anciens projets) : comportement
 * d'avant, sauf le statut « rejected », toujours exclu.
 */
import { all, json } from "../db";
import type { Asset } from "../library";
import type { GateMeta } from "./store";

const deVous = (a: Pick<Asset, "meta">) => json<{ retouche?: { deVous?: boolean } }>(a.meta as any, {}).retouche?.deVous === true;
/** Une image faite par l'IA. Une photo du client recadrée ou mise en page par le Studio n'en est pas une. */
export const estCreee = (a: Pick<Asset, "origin" | "meta">): boolean => a.origin === "generated" && !deVous(a);
/** Sa vraie photo, telle quelle ou recadrée : la seule qui montre son produit, son plat ou son chantier. */
export const estSaPhoto = (a: Pick<Asset, "origin" | "meta">): boolean => ["upload", "site", "link"].includes(a.origin) || deVous(a);

const gateOf = (a: Pick<Asset, "meta">): Partial<GateMeta> | null => json<{ gate?: Partial<GateMeta> }>(a.meta as any, {}).gate ?? null;

export function isAutoUsable(a: Pick<Asset, "meta" | "status"> & { deleted_at?: number | null; id?:string; project_id?:string }): boolean {
  if (a.deleted_at) return false;
  if(a.id&&a.project_id&&!strategyContentVisible(a.project_id,"asset",a.id))return false;
  const g = gateOf(a);
  if (g?.fatal) return false;
  if (a.status === "rejected") return false;
  if (!g) return true;
  if (g.verdict === "FINAL") return true;
  if (g.verdict === "PROVISIONAL" && g.provisional?.use === "auto") return true;
  // Choix humain : un résultat à reprendre ou provisoire que le client a approuvé reste à sa disposition.
  return a.status === "approved" && (g.verdict === "RETRY" || g.verdict === "PROVISIONAL");
}

/** Le client peut-il sélectionner cet asset à la main pour l'utiliser ? (Un défaut fatal : inspection seulement.) */
export function manuallySelectable(a: Pick<Asset, "meta"> & { deleted_at?: number | null }): boolean {
  return !a.deleted_at && !gateOf(a)?.fatal;
}

/**
 * Rien ne l'a refusé, mais le contrôle complet n'a pas eu lieu (montage gratuit) ou a laissé un doute : c'est au client de le regarder.
 * Son accord suffit ; un refus ou un défaut grave, jamais.
 */
export function aRegarder(a: Parameters<typeof isAutoUsable>[0]): boolean {
  return !isAutoUsable(a) && a.status !== "rejected" && manuallySelectable(a) && isAutoUsable({ ...a, status: "approved" });
}

/** Assets d'un rôle réutilisables automatiquement (remplace la lecture directe par rôle dans les modules). */
export function usableByRole(projectId: string, role: string, limit = 20): Asset[] {
  return all<Asset>(`SELECT * FROM assets WHERE project_id = ? AND role = ? AND deleted_at IS NULL AND status != 'rejected' AND ${strategyVisibilitySql(projectId,"asset","assets.id")} ORDER BY created_at DESC LIMIT ?`, projectId, role, limit * 3)
    .filter(isAutoUsable)
    .slice(0, limit);
}
