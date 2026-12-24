/**
 * CE QUI S'ÉCRIT SUR UNE PUBLICATION OUVERTE (24 décembre 2026), posé par-dessus ce que le serveur connaît d'elle.
 * L'écran en gardait une copie entière : après « Enregistrer », l'ancienne version revenait, et l'enregistrement suivant renvoyait
 * tout, même ce qu'une création venait de changer. Ici, seuls les champs touchés sont gardés à part, et seuls eux partent.
 */
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import type { Editorial } from "@/lib/social-v2/creative-contract";
import type { AssetView } from "./common";

export type Saisie = { title: string; caption: string; editorial?: Editorial; hashtags: string; link: string; date: string; time: string; media: AssetView[]; network: string; connectionId: string };
export type Ecrit = Partial<Saisie>;
type Connue = { title: string; caption: string; editorial?: Editorial | null; hashtags: string; link: string | null; scheduledAt: number | null; media: AssetView[]; network: string; connectionId: string | null };

/** La publication du serveur, dans les cases de l'écran. */
export const saisieDe = (p: Connue, tz: string): Saisie => ({
  title: p.title, caption: p.caption, editorial: p.editorial ?? undefined, hashtags: p.hashtags, link: p.link ?? "", media: p.media, network: p.network, connectionId: p.connectionId ?? "",
  date: p.scheduledAt ? formatInTimeZone(p.scheduledAt, tz, "yyyy-MM-dd") : "", time: p.scheduledAt ? formatInTimeZone(p.scheduledAt, tz, "HH:mm") : "10:00",
});

/** Un fichier compte par son identifiant : son nom ou sa vignette ne font pas un changement. */
const dit = (x: unknown) => JSON.stringify(Array.isArray(x) ? x.map((m) => (m && typeof m === "object" && "id" in m ? (m as { id: string }).id : m)) : (x ?? ""));
/** Les champs qui ont vraiment changé : un mot effacé puis remis n'en est pas un. */
export const champsChanges = (depart: Saisie, ecrit: Ecrit) => (Object.keys(ecrit) as (keyof Saisie)[]).filter((k) => dit(ecrit[k]) !== dit(depart[k]));

/** Ce qui part : les champs changés, et rien d'autre. Un jour effacé part aussi (`null`) : elle n'a plus de date. */
export function aEnregistrer(depart: Saisie, ecrit: Ecrit, tz: string): Record<string, unknown> {
  const f = { ...depart, ...ecrit }, change = new Set(champsChanges(depart, ecrit)), corps: Record<string, unknown> = {};
  for (const k of ["title", "caption", "editorial", "hashtags", "network"] as const) if (change.has(k)) corps[k] = f[k];
  if (change.has("link")) corps.link = f.link.trim() || null;
  if (change.has("connectionId")) corps.connectionId = f.connectionId || null;
  if (change.has("media")) corps.media = f.media.map((m) => m.id);
  if (change.has("date") || (change.has("time") && f.date)) corps.scheduledAt = f.date ? fromZonedTime(`${f.date}T${f.time || "10:00"}:00`, tz).getTime() : null;
  return corps;
}

/** Une heure sans jour ne veut rien dire : l'écran le demande au lieu de l'oublier. */
export const heureSansJour = (depart: Saisie, ecrit: Ecrit) => !depart.date && !ecrit.date && champsChanges(depart, ecrit).includes("time");

/** La réponse d'un enregistrement, sans effacer ce qui a été écrit pendant l'envoi : un champ changé depuis garde sa nouvelle valeur. */
export const apresReponse = <T extends object>(recu: T, envoye: T, maintenant: T): T => ({ ...recu, ...Object.fromEntries(Object.entries(maintenant).filter(([k, v]) => dit(v) !== dit(envoye[k as keyof T]))) }) as T;

/** L'adresse d'un lien, prête à être gardée : une page de son site, ou une adresse entière (« monsite.fr » reçoit son https). `null` : incomplète. */
export function adresseDeLien(x: string): string | null {
  const u = x.trim();
  if (/^\/(?![/\\])\S*$/.test(u) || /^https?:\/\/[^\s"<>\\]+\.[^\s"<>\\]+$/i.test(u)) return u;
  return /^[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)+([/?#]\S*)?$/u.test(u) ? `https://${u}` : null;
}

/** Enregistré : ce qui est parti n'est plus gardé à part ; ce qui a été écrit pendant l'envoi reste. */
export const apresEnvoi = <T extends object>(ecrit: Partial<T>, parti: Partial<T>): Partial<T> => Object.fromEntries(Object.entries(ecrit).filter(([k, v]) => !(k in parti) || dit(v) !== dit(parti[k as keyof T]))) as Partial<T>;
