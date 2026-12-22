/** Ce que la carte d'accord écrit au client : un prix et une date comme on les dit. Jamais un identifiant ni un code de devise. */
import { L, uiLang } from "../../i18n-server";

const locale = () => (uiLang() === "en" ? "en-GB" : "fr-FR");
/** « 69 € », « 24,50 € ». */
export function sommeDite(centimes: number, devise = "EUR"): string {
  try { return (centimes / 100).toLocaleString(locale(), { style: "currency", currency: devise, minimumFractionDigits: centimes % 100 ? 2 : 0 }).replace(/[\u202f\u00a0]/g, "\u00a0"); } catch { return `${(centimes / 100).toFixed(2).replace(".", ",")} ${devise}`; }
}
/** « jeudi 24 décembre à 18 h 30 ». */
export function quandDit(ymd: string, heure: string): string {
  const d = new Date(`${ymd}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return `${ymd} ${heure}`.trim();
  const jour = d.toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }), [h, m] = heure.split(":");
  return heure ? L(`${jour} à ${Number(h)} h${m && m !== "00" ? ` ${m}` : ""}`, `${jour} at ${heure}`) : jour;
}
