import fs from "node:fs";
import { json } from "../db";
import { getAsset } from "../library";
import { storagePath } from "../storage";
import type { Project } from "../projects";
import { strategyContentVisible } from "../marketing-strategy/visibility";
import { isAutoUsable } from "../quality/usable";
import { adSources, calendarCoverage, publicationSources, sameMedia, type Calendar } from "./calendar";

export function asset(r: { project_id: string | null; user_id: string }, id: unknown, kind?: string) {
  if (typeof id !== "string") return false;
  const a = getAsset(id);
  if (
    !a ||
    !strategyContentVisible(r.project_id!, "asset", id) ||
    a.deleted_at != null ||
    a.project_id !== r.project_id ||
    a.user_id !== r.user_id ||
    a.status === "rejected" ||
    (kind && a.kind !== kind)
  )
    return false;
  try {
    const file = fs.statSync(storagePath(a.storage_key));
    return file.isFile() && file.size > 0 && file.size === a.size;
  } catch {
    return false;
  }
}
/** Les cases déjà pointées sont historiques. Vérifier les dates et médias encore à remettre au client. */
export function calendarReady(p: Project, cal: Calendar) {
  if (!cal.settings.networks.length || calendarCoverage(cal).missing || !cal.entries.some((e) => e.kind === "publication")) return false;
  const todo = cal.entries.filter((e) => e.status === "a_publier");
  if (!todo.length) return false;
  if (cal.settings.includeAds && !cal.entries.some((e) => e.kind === "publicite")) return false;
  const posts = new Map(publicationSources(p).units.flatMap((u) => u.posts.map((r) => [r.id, { ...r, unit: u.unit }] as const)));
  const ads = todo.some((e) => e.kind === "publicite") ? adSources(p) : [];
  const valid = (id: string) =>
    asset({ project_id: p.id, user_id: p.userId }, id) &&
    isAutoUsable(getAsset(id)!) &&
    getAsset(id)?.status !== "review";
  const seen = new Set<string>();
  for (const e of todo) {
    if (seen.has(e.id) || e.at <= Date.now() || e.mode !== "manuel") return false;
    seen.add(e.id);
    if (e.kind === "publication") {
      const row = posts.get(e.ref);
      if (!row || row.unit !== e.unit || row.network !== e.network || row.format !== e.format || row.scheduled_at !== e.at) return false;
      const media = json<string[]>(row.media, []);
      if (!media.length || !sameMedia(e, media) || !media.every(valid)) return false;
    } else {
      const a = ads.find((x) => x.unit === e.ref);
      if (
        !cal.settings.includeAds ||
        !a ||
        !a.assets.length ||
        !sameMedia(e, a.assets) ||
        a.network !== e.network ||
        a.videoId !== e.videoId ||
        a.formats.join(" · ") !== e.format ||
        a.docs.length !== e.docs?.length ||
        !a.docs.every((k) => e.docs?.includes(k)) ||
        !a.assets.every(valid)
      )
        return false;
    }
  }
  return true;
}
