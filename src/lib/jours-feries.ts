/**
 * LES JOURS FÉRIÉS (23 décembre 2026). Un agenda resté ouvert le 25 décembre, c'est un client qui trouve porte close. Les onze jours de
 * l'article L. 3133-1 du code du travail, calculés chaque année : aucune liste à tenir à jour, aucun appel à l'IA. Le Studio demande au client
 * s'il travaille ce jour-là, une seule fois ; il ne ferme jamais à sa place.
 */
import { paques } from "./ciel/moments";

/** `nom` : null quand la date le dit déjà (« le 1er mai »). */
export type JourFerie = { ymd: string; nom: [fr: string, en: string] | null };
const JOUR = 86_400_000, iso = (t: number) => new Date(t).toISOString().slice(0, 10);

export function joursFeries(an: number): JourFerie[] {
  const p = paques(an), dimanche = Date.UTC(an, p.mois - 1, p.jour);
  const le = (mois: number, jour: number, nom: JourFerie["nom"] = null): JourFerie => ({ ymd: iso(Date.UTC(an, mois - 1, jour)), nom });
  const apres = (n: number, nom: JourFerie["nom"]): JourFerie => ({ ymd: iso(dimanche + n * JOUR), nom });
  return [
    le(1, 1, ["jour de l'an", "New Year's Day"]), apres(1, ["lundi de Pâques", "Easter Monday"]), le(5, 1), le(5, 8), apres(39, ["Ascension", "Ascension Day"]), apres(50, ["lundi de Pentecôte", "Whit Monday"]),
    le(7, 14), le(8, 15, ["Assomption", "Assumption Day"]), le(11, 1, ["Toussaint", "All Saints' Day"]), le(11, 11), le(12, 25, ["Noël", "Christmas Day"]),
  ].sort((a, b) => a.ymd.localeCompare(b.ymd));
}
/** « vendredi 25 décembre (Noël) », « samedi 1er mai ». */
export function ferieDit(f: JourFerie, langue: "fr" | "en" = "fr"): string {
  const d = new Date(`${f.ymd}T12:00:00Z`).toLocaleDateString(langue === "en" ? "en-GB" : "fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return `${langue === "fr" ? d.replace(/ 1 /, " 1er ") : d}${f.nom ? ` (${f.nom[langue === "en" ? 1 : 0]})` : ""}`;
}
