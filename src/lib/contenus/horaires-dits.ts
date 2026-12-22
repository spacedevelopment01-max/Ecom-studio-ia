/**
 * LES HORAIRES COMME ON LES DIT (22 décembre 2026). La réservation lit « 09:00-12:00, 14:00-18:00 » et « 2026-12-24..2026-12-26 » ; le client,
 * lui, choisit des heures et des dates, et lit « 9 h à 12 h » ou « du 24 au 26 décembre 2026 ». Ici, l'aller et le retour entre les deux.
 */
type Langue = "fr" | "en";
export type Plage = { de: string; a: string };
export type Fermeture = { du: string; au: string };
const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/, JOUR = /^\d{4}-\d{2}-\d{2}$/;

export const plages = (texte: string): Plage[] => texte.split(",").flatMap((p) => { const [de, a] = p.split("-").map((x) => x.trim()); return HEURE.test(de ?? "") && HEURE.test(a ?? "") ? [{ de, a }] : []; });
/** Une plage à l'envers ou à moitié remplie ne s'écrit pas ; deux plages qui se touchent n'en font qu'une. */
export function ecrirePlages(l: Plage[]): string {
  const bonnes = l.filter((p) => HEURE.test(p.de) && HEURE.test(p.a) && p.a > p.de).sort((x, y) => x.de.localeCompare(y.de)), out: Plage[] = [];
  for (const p of bonnes) { const d = out.at(-1); if (d && p.de <= d.a) d.a = p.a > d.a ? p.a : d.a; else out.push({ ...p }); }
  return out.map((p) => `${p.de}-${p.a}`).join(", ");
}

export const creneaux = (texte: string): string[] => [...new Set(texte.split(",").map((x) => x.trim()).filter((x) => HEURE.test(x)))].sort();
export const ecrireCreneaux = (l: string[]): string => creneaux(l.join(",")).join(", ");
/** « de 12 h à 13 h 30, toutes les 30 minutes » : 12:00, 12:30, 13:00, 13:30. */
export function creneauxEntre(de: string, a: string, pas: number): string[] {
  if (!HEURE.test(de) || !HEURE.test(a) || a < de || pas < 5) return [];
  const min = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3)), out: string[] = [];
  for (let m = min(de); m <= min(a) && out.length < 40; m += pas) out.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  return out;
}

const lendemain = (j: string) => new Date(Date.parse(`${j}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
/** Les jours et les périodes enregistrés, en périodes : trois jours de suite font « du 24 au 26 ». */
export function fermetures(texte: string | readonly string[]): Fermeture[] {
  const lues = (typeof texte === "string" ? texte.split(/[\s,;]+/) : [...texte]).flatMap((x) => { const [du, au = du] = x.trim().split(".."); return JOUR.test(du) && JOUR.test(au) && au >= du ? [{ du, au }] : []; }).sort((x, y) => x.du.localeCompare(y.du)), out: Fermeture[] = [];
  for (const f of lues) { const d = out.at(-1); if (d && f.du <= lendemain(d.au)) d.au = f.au > d.au ? f.au : d.au; else out.push({ ...f }); }
  return out;
}
export const ecrireFermetures = (l: Fermeture[]): string => fermetures(l.map((f) => `${f.du}..${f.au || f.du}`)).map((f) => (f.du === f.au ? f.du : `${f.du}..${f.au}`)).join(", ");

const date = (j: string, langue: Langue, o: Intl.DateTimeFormatOptions) => new Date(`${j}T12:00:00Z`).toLocaleDateString(langue === "en" ? "en-GB" : "fr-FR", { ...o, timeZone: "UTC" });
export function fermetureDite({ du, au }: Fermeture, langue: Langue = "fr"): string {
  const entier = { day: "numeric", month: "long", year: "numeric" } as const, un = (j: string, o: Intl.DateTimeFormatOptions) => (langue === "fr" && j.endsWith("-01") ? date(j, langue, o).replace(/^1\b/, "1er") : date(j, langue, o));
  if (du === au) return un(du, entier);
  const debut = du.slice(0, 7) === au.slice(0, 7) ? { day: "numeric" } as const : du.slice(0, 4) === au.slice(0, 4) ? { day: "numeric", month: "long" } as const : entier;
  return langue === "en" ? `${un(du, debut)} to ${un(au, entier)}` : `du ${un(du, debut)} au ${un(au, entier)}`;
}
/** 540 ou « 09:00 » : « 9 h » ; 570 : « 9 h 30 ». */
export function heureDite(h: number | string, langue: Langue = "fr"): string {
  const m = typeof h === "number" ? h : Number(h.slice(0, 2)) * 60 + Number(h.slice(3)), hh = Math.floor(m / 60), mm = String(m % 60).padStart(2, "0");
  return langue === "en" ? `${hh}:${mm}` : `${hh} h${mm === "00" ? "" : ` ${mm}`}`;
}
