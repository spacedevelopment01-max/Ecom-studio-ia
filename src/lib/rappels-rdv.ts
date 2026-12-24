/**
 * Le rappel de la veille : un e-mail au client qui a un rendez-vous demain, entre 9 h et 20 h (heure de Paris), une seule
 * fois par rendez-vous et par date. Sans envoi d'e-mails configuré, rien ne part et la rubrique le dit. Un client qui a
 * refusé les rappels dans son espace n'en reçoit pas ; un rendez-vous pris le jour même ou annulé n'en a pas.
 */
import { all, now, one, run } from "./db";
import { mailConfigured, sendMail } from "./mail";

const TABLES = {
  salon: { table: "salon_appointments", heure: "start_min" },
  cabinet: { table: "cabinet_appointments", heure: "start_min" },
  restaurant: { table: "restaurant_reservations", heure: "time" },
} as const;
let pret = false;
function preparer() {
  if (pret) return;
  run("CREATE TABLE IF NOT EXISTS rappels_rdv (rdv TEXT NOT NULL, date TEXT NOT NULL, project_id TEXT NOT NULL, at INTEGER NOT NULL, etat TEXT NOT NULL, PRIMARY KEY (rdv, date))");
  pret = true;
}
const existe = (t: string) => !!one("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", t);
export function rappelsDe(pid: string) {
  preparer();
  return all<{ rdv: string; date: string; etat: string }>("SELECT rdv, date, etat FROM rappels_rdv WHERE project_id=? ORDER BY at DESC LIMIT 200", pid);
}
const paris = (at: number) => Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(at).map((p) => [p.type, p.value]));

export async function envoyerLesRappels(at = now(), envoyer: typeof sendMail = sendMail, configure = mailConfigured()) {
  const p = paris(at), h = Number(p.hour);
  if (!configure || h < 9 || h >= 20) return 0;
  preparer();
  const auj = `${p.year}-${p.month}-${p.day}`, demain = new Date(Date.parse(`${auj}T12:00:00Z`) + 86400_000).toISOString().slice(0, 10);
  const { rdvSource, listBookings } = await import("./rendez-vous");
  const { loadProject } = await import("./projects");
  const { core } = await import("./salon/booking");
  let n = 0;
  for (const [kind, { table }] of Object.entries(TABLES) as [keyof typeof TABLES, (typeof TABLES)[keyof typeof TABLES]][]) {
    if (!existe(table)) continue;
    // Pris dans les dernières vingt-quatre heures : la confirmation vient de partir, un rappel n'apprendrait rien.
    const projets = all<{ project_id: string }>(`SELECT DISTINCT project_id FROM ${table} WHERE date=? AND status='confirmed' AND email<>'' AND created_at<?`, demain, at - 86400_000);
    for (const { project_id: pid } of projets) {
      const vivant = one<{ archived: number }>("SELECT archived FROM projects WHERE id=?", pid);
      if (!vivant || vivant.archived) continue;
      const src = rdvSource(pid);
      // Réservations fermées dans l'agenda du Studio : les rendez-vous déjà pris sont gardés, leur rappel aussi. Un thème en démonstration, lui, n'en a pas de vrais.
      if (src?.kind !== kind || (src.origine === "site" && src.section.settings?.booking_mode !== "live")) continue;
      const projet = loadProject(pid), nom = projet.brand?.name || projet.name, adresse = String(src.section.settings?.address ?? "").trim(), tel = projet.services?.phone?.trim();
      const email = String(src.section.settings?.notify_email ?? "").trim();
      for (const r of listBookings(pid, kind, demain, demain)) {
        if (r.status !== "confirmed" || !r.client.email || r.createdAt >= at - 86400_000) continue;
        if (kind === "salon") {
          const c = one<{ prefs: string }>("SELECT prefs FROM salon_clients WHERE project_id=? AND email=?", pid, r.client.email.toLowerCase());
          if (c && /"reminders":\s*false/.test(c.prefs)) continue;
        }
        const cle = `${kind}:${pid}:${r.number}`;
        // La place est prise AVANT l'envoi : deux passages en même temps n'envoient jamais deux rappels.
        if (run("INSERT OR IGNORE INTO rappels_rdv (rdv, date, project_id, at, etat) VALUES (?,?,?,?,'en-cours')", cle, r.date, pid, at).changes !== 1) continue;
        const quand = `${core.formatDate(r.date)} à ${core.formatTime(r.start)}`;
        try {
          const en = projet.settings.language === "en";
          if (en) await envoyer({
            to: r.client.email, fromName: nom, ...(email ? { replyTo: email } : {}), subject: `Reminder: your appointment tomorrow at ${nom}`,
            text: [`Hello ${r.client.name},`, "", `We look forward to seeing you tomorrow, ${core.formatDate(r.date, "en")} at ${core.formatTime(r.start, "en")}${r.service ? `, for “${r.service}”` : ""}${r.party ? `, ${r.party} guest${r.party > 1 ? "s" : ""}` : ""}.`, ...(adresse ? [adresse] : []), "", `Can't make it? ${tel ? `Call us on ${tel}.` : "Just reply to this message."}`, `Reference: ${r.number}`, "", nom].join("\n"),
          });
          else await envoyer({
            to: r.client.email, fromName: nom, ...(email ? { replyTo: email } : {}), subject: `Rappel : votre rendez-vous de demain chez ${nom}`,
            text: [`Bonjour ${r.client.name},`, "", `Nous vous attendons demain, ${quand}${r.service ? `, pour « ${r.service} »` : ""}${r.party ? `, ${r.party} couvert(s)` : ""}.`, ...(adresse ? [adresse] : []), "", `Un empêchement ? ${tel ? `Appelez-nous au ${tel}.` : "Répondez simplement à ce message."}`, `Référence : ${r.number}`, "", nom].join("\n"),
          });
          run("UPDATE rappels_rdv SET etat='envoye' WHERE rdv=? AND date=?", cle, r.date);
          n++;
        } catch { run("UPDATE rappels_rdv SET etat='echec' WHERE rdv=? AND date=?", cle, r.date); }
      }
    }
  }
  return n;
}
