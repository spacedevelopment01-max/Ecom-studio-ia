/**
 * LES VIDÉOS DU MOIS (forfaits validés, 15 décembre 2026) : 0, 3 et 6 vidéos par mois selon le forfait, UN SEUL compteur
 * pour l'Atelier et pour les vidéos que SINA fait hors de l'Atelier. Compte une vidéo dont l'IA a filmé au moins un plan ;
 * un montage de vraies photos fait par le Studio, gratuit, ne compte pas. Le mois est celui du budget du forfait.
 */
import { all, id, now, one, run } from "./db";
import { PLANS, type PlanId } from "./plans";

let pret = false;
function table() {
  if (pret) return;
  run("CREATE TABLE IF NOT EXISTS videos_sina_du_mois (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, ref TEXT NOT NULL, created_at INTEGER NOT NULL)");
  run("CREATE UNIQUE INDEX IF NOT EXISTS videos_sina_du_mois_ref ON videos_sina_du_mois(project_id, ref)");
  pret = true;
}

/** Une vidéo de SINA vient de recevoir son premier plan filmé par l'IA : elle compte (une fois par vidéo). */
export function noterVideoDeSina(projectId: string, ref: string, at = now()) {
  table();
  run("INSERT OR IGNORE INTO videos_sina_du_mois (id, project_id, ref, created_at) VALUES (?,?,?,?)", id(), projectId, ref, at);
}

/** Les vidéos faites depuis le début du mois du forfait : celles de l'Atelier, plus celles de SINA. */
export function videosFaitesDuMois(projectId: string, depuis: number): number {
  table();
  const atelier = (() => { try { return one<{ n: number }>("SELECT COUNT(*) n FROM atelier_creations WHERE project_id = ? AND kind = 'video' AND status = 'ok' AND provider <> 'studio' AND created_at >= ?", projectId, depuis)?.n ?? 0; } catch { return 0; } })();
  const sina = one<{ n: number }>("SELECT COUNT(*) n FROM videos_sina_du_mois WHERE project_id = ? AND created_at >= ?", projectId, depuis)?.n ?? 0;
  return atelier + sina;
}

/** Les vidéos encore permises ce mois-ci pour ce forfait. */
export function videosRestantes(plan: PlanId | null, faites: number): number {
  return Math.max(0, (plan ? PLANS[plan].videosParMois : 0) - faites);
}

export const videosSinaDuProjet = (projectId: string) => { table(); return all<{ ref: string; created_at: number }>("SELECT ref, created_at FROM videos_sina_du_mois WHERE project_id = ? ORDER BY created_at DESC", projectId); };
