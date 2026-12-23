/**
 * LES RENDEZ-VOUS DE CHAQUE PERSONNE, PASSÉS ET À VENIR (23 décembre 2026). Un salon, un cabinet et un restaurant gardent chacun leurs
 * réservations dans leur table ; ici, une seule lecture, par e-mail ou par téléphone, pour le carnet : qui est vraiment venu, qui a annulé,
 * qui vient bientôt. Lu tel quel : le Studio sait qu'un rendez-vous est passé, pas si la personne s'est présentée. Aucune IA.
 */
import { fromZonedTime } from "date-fns-tz";
import { all, now, one } from "../db";
import { loadProject } from "../projects";
import { noter, numeroNu } from "./carnet";

export type Passage = {
  chez: "salon" | "cabinet" | "restaurant"; numero: string; date: string; /** « 09:30 ». */ heure: string; /** La fin, en millisecondes : avant elle, il n'est pas passé. */ fin: number;
  prestation: string; personnes: number | null; etat: "a-venir" | "passe" | "annule"; nom: string; email: string; telephone: string | null; /** Le moment où il a été pris. */ pris: number;
};
const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
/** Une table à dîner se rend au bout de deux heures : le restaurant ne donne pas l'heure de fin. */
const REPAS_MIN = 120;
const LECTURES = {
  salon: ["salon_appointments", "SELECT number, status, date, start_min, end_min, service_name AS prestation, NULL AS personnes, trim(first_name||' '||last_name) AS nom, email, phone, created_at FROM salon_appointments WHERE project_id=?"],
  cabinet: ["cabinet_appointments", "SELECT number, status, date, start_min, end_min, service_name AS prestation, NULL AS personnes, trim(first_name||' '||last_name) AS nom, email, phone, created_at FROM cabinet_appointments WHERE project_id=?"],
  restaurant: ["restaurant_reservations", "SELECT number, status, date, CAST(substr(time,1,2) AS INTEGER)*60+CAST(substr(time,4,2) AS INTEGER) AS start_min, NULL AS end_min, '' AS prestation, party AS personnes, trim(first_name||' '||last_name) AS nom, email, phone, created_at FROM restaurant_reservations WHERE project_id=?"],
} as const;
type Ligne = { number: string; status: string; date: string; start_min: number; end_min: number | null; prestation: string; personnes: number | null; nom: string; email: string; phone: string | null; created_at: number };

/** Tous les rendez-vous du projet, du plus récent au plus ancien, à l'heure de chez lui. */
export function lesPassages(projectId: string, at = now(), fuseau = loadProject(projectId).settings.timezone || "Europe/Paris"): Passage[] {
  return (Object.keys(LECTURES) as (keyof typeof LECTURES)[]).flatMap((chez) => (one("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", LECTURES[chez][0]) ? all<Ligne>(LECTURES[chez][1], projectId) : []).map((r): Passage => {
    const fin = fromZonedTime(`${r.date}T${hhmm(r.start_min)}:00`, fuseau).getTime() + ((r.end_min ?? r.start_min + REPAS_MIN) - r.start_min) * 60_000;
    return { chez, numero: r.number, date: r.date, heure: hhmm(r.start_min), fin, prestation: r.prestation, personnes: r.personnes, etat: r.status === "canceled" ? "annule" : fin <= at ? "passe" : "a-venir", nom: r.nom, email: r.email?.trim().toLowerCase() ?? "", telephone: r.phone || null, pris: r.created_at };
  })).sort((a, b) => b.fin - a.fin);
}
type Personne = { email: string | null; telephone: string | null };
/** Ceux de chacun, lus une fois pour toutes les personnes du carnet : par e-mail, sinon par téléphone. */
export function passagesParPersonne(tous: Passage[]): (f: Personne) => Passage[] {
  const ranger = (cle: (p: Passage) => string | null) => { const m = new Map<string, Passage[]>(); for (const p of tous) { const k = cle(p); if (k) m.set(k, [...(m.get(k) ?? []), p]); } return m; };
  const parEmail = ranger((p) => p.email), parNumero = ranger((p) => numeroNu(p.telephone));
  return (f) => { const n = numeroNu(f.telephone); return [...new Set([...((f.email && parEmail.get(f.email.toLowerCase())) || []), ...((n && parNumero.get(n)) || [])])].sort((a, b) => b.fin - a.fin); };
}
export const passagesDe = (projectId: string, f: Personne, at = now(), fuseau?: string): Passage[] => passagesParPersonne(lesPassages(projectId, at, fuseau))(f);
/** Est-elle déjà venue ? Un rendez-vous à venir ou annulé ne compte pas. */
export const dejaVenue = (projectId: string, f: Personne, at = now()): boolean => passagesDe(projectId, f, at).some((p) => p.etat === "passe");
/** Les réservations d'avant le carnet, rangées une seule fois par projet (`reprendreLeCarnet`) : une annulée n'a pas fait un client. */
export function rangerLesPassages(projectId: string) {
  for (const p of lesPassages(projectId)) if (p.etat !== "annule" && (p.email || p.telephone)) noter(projectId, { nom: p.nom, email: p.email, telephone: p.telephone, origine: "reservation", at: p.pris });
}
