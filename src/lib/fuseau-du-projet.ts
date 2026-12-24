/** Changer l'heure d'un projet (voir `fuseaux.ts`) : ses réglages, ce qui est prévu, le calendrier de SINA et l'agenda de ses rendez-vous. Sans IA. */
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { all, json, now, one, run, tx } from "./db";
import { FUSEAU_PAR_DEFAUT, fuseauValable } from "./fuseaux";

/**
 * Il change d'heure : ce qui est prévu garde son heure écrite. « 11 h 30 » reste 11 h 30, à la sienne. Ce qui est parti ne bouge pas. Le calendrier de SINA et
 * l'agenda de ses rendez-vous suivent. Rend le nombre de publications recalées.
 */
export function changerDeFuseau(projectId: string, fuseau: string): number {
  if (!fuseauValable(fuseau)) throw new Error("fuseau inconnu");
  return tx(() => {
    const reglages = json<{ timezone?: string }>(one<{ settings_json: string }>("SELECT settings_json FROM projects WHERE id = ?", projectId)?.settings_json, {}), avant = reglages.timezone || FUSEAU_PAR_DEFAUT;
    if (avant === fuseau) return 0;
    run("UPDATE projects SET settings_json = ?, updated_at = ? WHERE id = ?", JSON.stringify({ ...reglages, timezone: fuseau }), now(), projectId);
    const recale = (t: number) => fromZonedTime(formatInTimeZone(t, avant, "yyyy-MM-dd'T'HH:mm:ss"), fuseau).getTime();
    const prevues = all<{ id: string; scheduled_at: number }>("SELECT id, scheduled_at FROM posts WHERE project_id = ? AND scheduled_at > ? AND COALESCE(timezone, ?) = ? AND status NOT IN ('publishing','published','uncertain','cancelled')", projectId, now(), FUSEAU_PAR_DEFAUT, avant);
    for (const p of prevues) run("UPDATE posts SET scheduled_at = ?, timezone = ? WHERE id = ?", recale(p.scheduled_at), fuseau, p.id);
    const table = (nom: string) => !!one("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?", nom);
    if (table("syna_calendars")) run("UPDATE syna_calendars SET plan_json = json_set(plan_json, '$.settings.timezone', ?), updated_at = ? WHERE project_id = ? AND json_valid(plan_json) AND json_extract(plan_json, '$.settings.timezone') = ?", fuseau, now(), projectId, avant);
    if (table("agenda_studio")) run("UPDATE agenda_studio SET section = json_set(section, '$.settings.timezone', ?), version = version + 1, updated_at = ? WHERE project_id = ? AND json_valid(section) AND COALESCE(json_extract(section, '$.settings.timezone'), ?) = ?", fuseau, now(), projectId, FUSEAU_PAR_DEFAUT, avant);
    return prevues.length;
  });
}
