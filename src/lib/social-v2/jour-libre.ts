import { addDays, format } from "date-fns";

/**
 * LE PROCHAIN JOUR SANS PUBLICATION (23 décembre 2026). « Publication image » proposait toujours demain, 11 h 30 : trois créations de suite tombaient
 * à la même heure. On part du premier jour libre, le client le change comme il veut. Module pur.
 */
export function prochainJourLibre(posts: { status: string; scheduledAt: number | null }[], maintenant = new Date(), jusqua = 60): string {
  const pris = new Set(posts.filter((p) => p.scheduledAt && p.status !== "cancelled").map((p) => format(p.scheduledAt!, "yyyy-MM-dd")));
  for (let k = 1; k <= jusqua; k++) { const j = format(addDays(maintenant, k), "yyyy-MM-dd"); if (!pris.has(j)) return j; }
  return format(addDays(maintenant, 1), "yyyy-MM-dd");
}
