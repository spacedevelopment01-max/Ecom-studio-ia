/**
 * CE QUI BOUGE ET CE QUI ARRIVE (22 décembre 2026). Les mots du propriétaire : « je veux que sina prenne les devants… qui
 * donne des conseils… qui réfléchit forcément mieux que nous ». Pour prendre les devants, encore faut-il savoir ce qui a
 * changé pendant que le client n'était pas là et ce que le calendrier prépare : une fête dans quatre semaines, une
 * publication restée à publier, une demande arrivée par son site, un prix qui ne correspond plus.
 *
 * Tout est compté par le code, sans aucun appel à l'IA : des dates, des nombres, un constat. Ce qu'il faut en faire, c'est
 * SINA qui en juge, d'après son métier.
 */
import { formatInTimeZone } from "date-fns-tz";
import { one } from "../../db";
import { loadProject } from "../../projects";
import { feteDesMeres, feteDesPeres, nieme, paques, soldes, vendrediNoir } from "../../ciel/moments";
import { calendarGapMessage, networkLabel, readCalendar } from "../calendar";
import { candidate } from "../initiatives";
import type { Journey } from "../journey";
import { paysDuProjet } from "../pays-du-projet";
import { premierResultat } from "../rendez-vous";
import { filDeConversation } from "../store";
import { lignesDesRappels } from "./rappels";

const JOUR = 86_400_000;
/** Assez tôt pour préparer quelque chose de bien, pas plus : au-delà, une date n'aide pas. */
export const JOURS_D_AVANCE = 45;

type LaDate = { mois: number; jour: number };
type Fete = { nom: string; debut: number; fin?: number };
const numero = (an: number, d: LaDate) => Date.UTC(an, d.mois - 1, d.jour) / JOUR;
const enClair = (n: number, annee: boolean) => new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", day: "numeric", month: "long", ...(annee ? { year: "numeric" } : {}) }).format(new Date(n * JOUR)).replace(/^1 /, "1er ");

/** Les dates qui font acheter, offrir ou sortir, une année. Hors de France : seulement celles qui valent partout. */
function lesFetes(an: number, france: boolean): Fete[] {
  const p = numero(an, paques(an)), d = (nom: string, x: LaDate): Fete => ({ nom, debut: numero(an, x) });
  const partout: Fete[] = [
    d("Nouvel An", { mois: 1, jour: 1 }), d("Saint-Valentin", { mois: 2, jour: 14 }), { nom: "Pâques", debut: p }, d("Halloween", { mois: 10, jour: 31 }),
    d("vendredi noir (Black Friday)", vendrediNoir(an)), d("Noël", { mois: 12, jour: 25 }),
  ];
  if (!france) return partout;
  const s = soldes(an);
  return [
    ...partout, d("Épiphanie", { mois: 1, jour: 6 }), { nom: "soldes d'hiver", debut: numero(an, s.hiver), fin: numero(an, s.hiver) + 27 }, d("Chandeleur", { mois: 2, jour: 2 }),
    d("fête des grands-mères", { mois: 3, jour: nieme(an, 3, 0, 1) }), d("1er mai", { mois: 5, jour: 1 }), d("fête des mères", feteDesMeres(an)), d("fête des pères", feteDesPeres(an)),
    { nom: "soldes d'été", debut: numero(an, s.ete), fin: numero(an, s.ete) + 27 }, d("rentrée", { mois: 9, jour: 1 }), d("Toussaint", { mois: 11, jour: 1 }),
  ];
}

/** Les dates des prochaines semaines, et les périodes en cours. */
export function datesQuiArrivent(at: number, o: { france?: boolean; fuseau?: string; jours?: number } = {}): string[] {
  const [an, mois, jour] = formatInTimeZone(at, o.fuseau ?? "Europe/Paris", "yyyy-MM-dd").split("-").map(Number);
  const auj = Date.UTC(an, mois - 1, jour) / JOUR, limite = auj + (o.jours ?? JOURS_D_AVANCE);
  return [an, an + 1].flatMap((y) => lesFetes(y, o.france !== false).map((f) => ({ ...f, an: y })))
    .filter((f) => f.debut <= limite && (f.fin ?? f.debut) >= auj).sort((a, b) => a.debut - b.debut)
    .map((f) => (f.fin ? (f.debut <= auj ? `${f.nom}, en cours jusqu'au ${enClair(f.fin, f.an !== an)}` : `${f.nom} (du ${enClair(f.debut, false)} au ${enClair(f.fin, f.an !== an)})`) : `${f.nom} (${enClair(f.debut, f.an !== an)})`));
}

/** Quand il a écrit pour la dernière fois avant ce message-ci (`null` : c'est son premier, ou il n'a rien écrit). */
export function messageDAvant(cid: string, runId: string): number | null {
  const siens = filDeConversation(cid).filter((m) => m.role === "user");
  const i = siens.findIndex((m) => m.runId === runId);
  return (i < 0 ? siens.at(-1) : siens[i - 1])?.createdAt ?? null;
}

const n = (x: number, un: string, des: string) => `${x} ${x > 1 ? des : un}`;
const essayer = <T,>(f: () => T, sinon: T): T => { try { return f(); } catch { return sinon; } };

/** Ce qui demande un geste ou mérite un mot, compté dans son projet. Vide quand rien ne bouge. */
export function ceQuiBouge(cid: string, pid: string | null, depuis: number | null, at = Date.now()): string[] {
  if (!pid) return [];
  const out: string[] = [], cal = essayer(() => readCalendar(pid), null);
  if (cal) {
    const tz = cal.settings.timezone || "Europe/Paris", ymd = formatInTimeZone(at, tz, "yyyy-MM-dd"), aFaire = cal.entries.filter((e) => e.mode === "manuel" && e.status === "a_publier");
    const jour = aFaire.filter((e) => e.ymd === ymd), passees = aFaire.filter((e) => e.ymd < ymd), suivante = aFaire.filter((e) => e.ymd > ymd).sort((a, b) => a.at - b.at)[0];
    if (jour.length) out.push(`À publier aujourd'hui : ${jour.map((e) => `${networkLabel(e.network)} à ${e.time.replace(":", " h ")}`).join(", ")} ; l'image et le texte sont prêts dans son calendrier.`);
    if (passees.length) out.push(`${n(passees.length, "publication des jours passés n'est pas cochée", "publications des jours passés ne sont pas cochées")} « publiée${passees.length > 1 ? "s" : ""} » : peut-être postée${passees.length > 1 ? "s" : ""} sans le dire, peut-être oubliée${passees.length > 1 ? "s" : ""}.`);
    if (!jour.length && suivante) out.push(`Prochaine publication prévue : ${networkLabel(suivante.network)}, le ${enClair(Date.parse(`${suivante.ymd}T00:00:00Z`) / JOUR, false)}.`);
    else if (!jour.length && !suivante && cal.entries.length) out.push("Son calendrier de publication est arrivé au bout : plus rien n'est prévu.");
    if (cal.missing > 0) out.push(calendarGapMessage(cal));
  }
  if (depuis) {
    const d = essayer(() => one<{ n: number }>("SELECT COUNT(*) n FROM site_requests WHERE project_id=? AND created_at>=?", pid, depuis)?.n ?? 0, 0);
    if (d) out.push(`Son site a reçu ${n(d, "demande", "demandes")} depuis son message d'avant (onglet Demandes).`);
  }
  const premier = essayer(() => premierResultat(pid, at), null);
  if (premier) out.push(premier);
  // Le constat que le Studio sait faire seul : un prix qui ne correspond plus, un contenu à revoir, deux publications comparées.
  const vu = essayer(() => candidate(pid, cid), undefined)?.card;
  if (vu && vu.kind !== "calendar") out.push(`${vu.title} : ${vu.detail}`);
  return out;
}

/** La rubrique entière, en français. */
export function leMoment(o: { cid: string; pid: string | null; j: Journey; depuis: number | null; at?: number }): string {
  const at = o.at ?? Date.now(), dates = datesQuiArrivent(at, { france: paysDuProjet(o.j) === "FR", fuseau: essayer(() => (o.pid ? loadProject(o.pid).settings.timezone : undefined), undefined) || undefined });
  const rappels = lignesDesRappels(o.cid, at);
  return [
    rappels ? `Ta liste (ce que tu lui as promis ou que tu suis pour lui ; rappel.noter raye ce qui est réglé) :\n${rappels}` : "",
    ...ceQuiBouge(o.cid, o.pid, o.depuis, at),
    dates.length ? `Dates qui arrivent : ${dates.join(" ; ")}. Toutes ne comptent pas pour son métier : à toi de juger.` : "",
  ].filter(Boolean).join("\n");
}

/** « Il ne t'avait pas écrit depuis le 12 décembre » : dit seulement après deux jours de silence. */
export function depuisQuand(avant: number | null, at = Date.now()): string {
  if (!avant || at - avant < 2 * JOUR) return "";
  return `Il ne t'avait pas écrit depuis le ${new Date(avant).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long" })}.`;
}
export const SILENCE_MS = 2 * JOUR;
