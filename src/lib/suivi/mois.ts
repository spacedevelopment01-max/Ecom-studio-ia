/**
 * Les dates du suivi, dans le fuseau du client : « Ta journée est prête », le point du mois, l'objectif du mois et le bilan de
 * l'année comptent tous avec les mêmes bornes. Un mois s'écrit AAAA-MM, un jour AAAA-MM-JJ ; à l'écran, toujours en mots.
 */
import { formatInTimeZone } from "date-fns-tz";
import { L } from "../i18n-server";
import { premierDuMois } from "../i18n";

export const JOUR = 86_400_000;

/** Le début d'un jour (AAAA-MM-JJ) dans le fuseau du client, en millisecondes. */
export function debutDuJour(ymd: string, tz: string): number {
  const t = Date.parse(`${ymd}T00:00:00Z`);
  const off = Date.parse(formatInTimeZone(t, tz, "yyyy-MM-dd'T'HH:mm:ss'Z'")) - t;
  return t - off;
}
export const jourDe = (at: number, tz: string) => formatInTimeZone(at, tz, "yyyy-MM-dd");
export const moisDe = (at: number, tz: string) => formatInTimeZone(at, tz, "yyyy-MM");

/** Le mois d'avant (n = -1), d'après (n = 1)… */
export function moisDecale(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}
export const joursDuMois = (month: string): number => { const [y, m] = month.split("-").map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
export const dernierJour = (month: string) => `${month}-${String(joursDuMois(month)).padStart(2, "0")}`;
export const bornesDuMois = (month: string, tz: string): [number, number] => [debutDuJour(`${month}-01`, tz), debutDuJour(`${moisDecale(month, 1)}-01`, tz)];

/** « novembre 2026 » : jamais une date de machine. */
export const moisEnClair = (month: string) => new Intl.DateTimeFormat(L("fr-FR", "en-GB"), { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-15T12:00:00Z`));
/** « 31 décembre », avec l'année quand on la demande. */
export const jourEnClair = (ymd: string, annee = false) => premierDuMois(new Intl.DateTimeFormat(L("fr-FR", "en-GB"), { day: "numeric", month: "long", ...(annee ? { year: "numeric" } : {}), timeZone: "UTC" }).format(new Date(`${ymd}T12:00:00Z`)));
