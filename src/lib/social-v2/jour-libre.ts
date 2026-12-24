import { addDays, format } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";

/**
 * LE PROCHAIN JOUR SANS PUBLICATION (23 décembre 2026). « Publication image » proposait toujours demain, 11 h 30 : trois créations de suite tombaient
 * à la même heure. On part du premier jour libre, le client le change comme il veut. `tz` : les jours sont ceux du projet, comme dans son calendrier. Module pur.
 */
export function prochainJourLibre(posts: { status: string; scheduledAt: number | null }[], maintenant = new Date(), jusqua = 60, tz?: string): string {
  const jourDe = (d: Date | number) => (tz ? formatInTimeZone(d, tz, "yyyy-MM-dd") : format(d, "yyyy-MM-dd"));
  const pris = new Set(posts.filter((p) => p.scheduledAt && p.status !== "cancelled").map((p) => jourDe(p.scheduledAt!)));
  for (let k = 1; k <= jusqua; k++) { const j = jourDe(addDays(maintenant, k)); if (!pris.has(j)) return j; }
  return jourDe(addDays(maintenant, 1));
}
