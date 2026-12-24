/**
 * L'HEURE DE SON ENTREPRISE (24 décembre 2026). Ses publications, ses rappels, « ta journée est prête » et ses rendez-vous se lisent à l'heure de son projet.
 * Elle était toujours celle de Paris : aucun écran, pas même SINA, ne pouvait la changer. Un client de La Réunion recevait sa journée à onze heures.
 */
import { formatInTimeZone } from "date-fns-tz";
import type { Lang } from "./i18n";

export const FUSEAU_PAR_DEFAUT = "Europe/Paris";
/** Là où vivent ses clients, dits comme il le dirait. */
export const FUSEAUX: readonly { id: string; fr: string; en: string }[] = [
  { id: "Europe/Paris", fr: "France métropolitaine, Belgique, Suisse, Luxembourg", en: "Mainland France, Belgium, Switzerland, Luxembourg" },
  { id: "America/Guadeloupe", fr: "Guadeloupe, Martinique, Saint-Martin, Saint-Barthélemy", en: "Guadeloupe, Martinique, Saint Martin, Saint Barthélemy" },
  { id: "America/Cayenne", fr: "Guyane", en: "French Guiana" },
  { id: "Indian/Reunion", fr: "La Réunion", en: "Réunion" },
  { id: "Indian/Mayotte", fr: "Mayotte", en: "Mayotte" },
  { id: "Pacific/Noumea", fr: "Nouvelle-Calédonie", en: "New Caledonia" },
  { id: "Pacific/Tahiti", fr: "Polynésie française", en: "French Polynesia" },
  { id: "Pacific/Wallis", fr: "Wallis-et-Futuna", en: "Wallis and Futuna" },
  { id: "America/Miquelon", fr: "Saint-Pierre-et-Miquelon", en: "Saint Pierre and Miquelon" },
  { id: "America/Toronto", fr: "Québec, Ontario", en: "Quebec, Ontario" },
  { id: "America/Halifax", fr: "Nouveau-Brunswick, Nouvelle-Écosse", en: "New Brunswick, Nova Scotia" },
  { id: "Africa/Casablanca", fr: "Maroc", en: "Morocco" },
  { id: "Africa/Algiers", fr: "Algérie", en: "Algeria" },
  { id: "Africa/Tunis", fr: "Tunisie", en: "Tunisia" },
  { id: "Africa/Dakar", fr: "Sénégal, Côte d'Ivoire, Mali", en: "Senegal, Ivory Coast, Mali" },
  { id: "Africa/Douala", fr: "Cameroun, Gabon, Congo, Bénin", en: "Cameroon, Gabon, Congo, Benin" },
  { id: "Europe/London", fr: "Royaume-Uni, Irlande", en: "United Kingdom, Ireland" },
  { id: "Europe/Lisbon", fr: "Portugal", en: "Portugal" },
  { id: "America/New_York", fr: "États-Unis, côte est", en: "United States, East" },
  { id: "America/Chicago", fr: "États-Unis, centre", en: "United States, Central" },
  { id: "America/Denver", fr: "États-Unis, montagnes", en: "United States, Mountain" },
  { id: "America/Los_Angeles", fr: "États-Unis, côte ouest", en: "United States, West" },
];
/** Un fuseau que l'ordinateur connaît. Celui de son appareil peut ne pas être dans la liste : il vaut quand même. */
export function fuseauValable(x: unknown): x is string {
  if (typeof x !== "string" || !x || x.length > 60) return false;
  try { new Intl.DateTimeFormat("fr-FR", { timeZone: x }); return true; } catch { return false; }
}
/** Le même endroit sous un autre nom (« Europe/Brussels », « America/Martinique ») : celui de la liste qui donne la même heure été comme hiver. */
export function fuseauDeLaListe(x: string): string {
  if (FUSEAUX.some((f) => f.id === x) || !fuseauValable(x)) return x;
  const heures = (tz: string) => [Date.UTC(2026, 0, 15), Date.UTC(2026, 6, 15), Date.UTC(2026, 2, 20), Date.UTC(2026, 9, 28)].map((t) => formatInTimeZone(t, tz, "HH:mm")).join();
  // Une ville d'Europe garde Paris, une ville d'Afrique un pays d'Afrique : la même heure, dans le même coin du monde.
  return FUSEAUX.find((f) => f.id.startsWith(`${x.split("/")[0]}/`) && heures(f.id) === heures(x))?.id ?? x;
}
export const fuseauDit = (id: string, lang: Lang): string => FUSEAUX.find((f) => f.id === id)?.[lang] ?? id.split("/").pop()!.replace(/_/g, " ");
