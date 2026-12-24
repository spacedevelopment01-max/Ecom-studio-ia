/**
 * LES HEURES DU RYTHME (24 décembre 2026) : celles que l'écran montre sont celles que la tâche de fond utilise. Chacun complétait à sa
 * façon : l'écran annonçait 10 h et 12 h 30, les publications se préparaient à 9 h et 10 h.
 */

/** Heures proposées — des suggestions courantes, jamais présentées comme « optimales » sans données réelles. */
export const SUGGESTED_SLOTS = ["09:00", "12:30", "18:00", "11:00", "20:00"];

/** Autant d'heures que de publications par jour : les siennes, dans son ordre, puis la suggestion de la même place quand elle est libre. */
export function heuresDuRythme(siennes: readonly string[], parJour: number): string[] {
  const heures = [...new Set(siennes.filter((x) => /^\d{2}:\d{2}$/.test(x)))].slice(0, parJour);
  for (let i = heures.length; heures.length < Math.min(parJour, SUGGESTED_SLOTS.length); i++) {
    const h = SUGGESTED_SLOTS[i % SUGGESTED_SLOTS.length];
    if (!heures.includes(h)) heures.push(h);
  }
  return heures;
}
