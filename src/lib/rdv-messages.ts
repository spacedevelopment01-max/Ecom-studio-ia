/**
 * Qui apprend quoi quand un rendez-vous change. Le professionnel le déplace ou l'annule : son client reçoit un e-mail
 * (s'il en a donné un et si l'envoi est réglé). Le client réserve, déplace ou annule : le professionnel a une
 * notification dans son Studio, et sa fiche client se remplit seule.
 */
import { one } from "./db";
import { mailConfigured, sendMail } from "./mail";
import { L, runWithLang, userLang } from "./i18n-server";
import { loadProject, notify } from "./projects";
import { listBookings, rdvSource, type RdvKind } from "./rendez-vous";
import { accordParLaPersonne, noter } from "./suivi/carnet";
import { core } from "./salon/booking";

const quand = (date: string, heure: string) => `${core.formatDate(date)} à ${core.formatTime(heure)}`;
/** Le rendez-vous vient d'être changé par le professionnel. Rend « envoye » seulement si le message est parti. */
export async function prevenirLeClient(pid: string, kind: RdvKind, number: string, quoi: "deplace" | "annule", envoyer: typeof sendMail = sendMail, configure = mailConfigured()): Promise<"envoye" | "sans-email" | "non-regle" | "echec"> {
  const r = listBookings(pid, kind, "2000-01-01", "2999-12-31").find((x) => x.number === number);
  if (!r?.client.email) return "sans-email";
  if (!configure) return "non-regle";
  const p = loadProject(pid), nom = p.brand?.name || p.name, tel = p.services?.phone?.trim(), pro = String(rdvSource(pid)?.section.settings?.notify_email ?? "").trim();
  try {
    if (p.settings.language === "en") await envoyer({
      to: r.client.email, fromName: nom, ...(pro ? { replyTo: pro } : {}),
      subject: quoi === "annule" ? `Your appointment at ${nom} is cancelled` : `Your appointment at ${nom} has changed`,
      text: [`Hello ${r.client.name},`, "", quoi === "annule" ? `Your appointment on ${core.formatDate(r.date, "en")} at ${core.formatTime(r.start, "en")} is cancelled.` : `Your appointment is now on ${core.formatDate(r.date, "en")} at ${core.formatTime(r.start, "en")}.`, ...(r.service ? [`Service: ${r.service}`] : []), "", tel ? `Any question? Call us on ${tel}.` : "Any question? Just reply to this message.", `Reference: ${r.number}`, "", nom].join("\n"),
    });
    else await envoyer({
      to: r.client.email, fromName: nom, ...(pro ? { replyTo: pro } : {}),
      subject: quoi === "annule" ? `Votre rendez-vous chez ${nom} est annulé` : `Votre rendez-vous chez ${nom} a changé`,
      text: [`Bonjour ${r.client.name},`, "", quoi === "annule" ? `Votre rendez-vous du ${quand(r.date, r.start)} est annulé.` : `Votre rendez-vous est maintenant le ${quand(r.date, r.start)}.`, ...(r.service ? [`Prestation : ${r.service}`] : []), "", tel ? `Une question ? Appelez-nous au ${tel}.` : "Une question ? Répondez simplement à ce message.", `Référence : ${r.number}`, "", nom].join("\n"),
    });
    return "envoye";
  } catch { return "echec"; }
}
type Vu = { number: string; first_name?: string; last_name?: string; email?: string; phone?: string | null; date: string; time?: string; start_min?: number; service_name?: string; serviceName?: string; /** Une table : le nombre de personnes. */ party?: number; /** Elle a coché « recevoir les nouvelles ». */ newsletter?: number };
/** Le client déplace ou annule depuis son lien : la réponse publique ne porte pas son nom, le planning du professionnel le connaît. */
const nomDe = (pid: string, a: Vu): string => {
  const dit = `${a.first_name ?? ""} ${a.last_name ?? ""}`.trim();
  if (dit) return dit;
  const s = rdvSource(pid);
  return (s && listBookings(pid, s.kind, a.date, a.date).find((x) => x.number === a.number)?.client.name) || "";
};
/** Un client vient de réserver, déplacer ou annuler lui-même. Ne fait jamais échouer sa demande. */
export function prevenirLeProfessionnel(pid: string, a: Vu, quoi: "nouveau" | "deplace" | "annule") {
  try {
    const u = one<{ user_id: string }>("SELECT user_id FROM projects WHERE id=?", pid);
    // Dans la langue du professionnel : celle du visiteur (un client anglais) écrivait la notification à sa place.
    runWithLang({ ui: userLang(u?.user_id) }, () => {
    const table = a.party != null, heure = a.time ?? core.toTime(a.start_min ?? 0), nom = nomDe(pid, a), service = table ? L(`${a.party} personne(s)`, `${a.party} guest(s)`) : a.service_name ?? a.serviceName ?? "";
    const titre = (table
      ? { nouveau: L("Nouvelle réservation", "New booking"), deplace: L("Réservation changée par le client", "Booking changed by the customer"), annule: L("Réservation annulée par le client", "Booking canceled by the customer") }
      : { nouveau: L("Nouveau rendez-vous", "New appointment"), deplace: L("Rendez-vous déplacé par le client", "Appointment moved by the customer"), annule: L("Rendez-vous annulé par le client", "Appointment canceled by the customer") })[quoi];
    if (u) notify(u.user_id, pid, titre, [nom, service, quand(a.date, heure)].filter(Boolean).join(" · "), "info", "rendez-vous");
    if (quoi === "nouveau" && nom && (a.email || a.phone)) {
      noter(pid, { nom, email: a.email, telephone: a.phone ?? undefined, origine: "reservation" });
      if (a.newsletter && a.email) accordParLaPersonne(pid, { email: a.email }, true, L("case cochée en réservant sur le site", "box ticked when booking on the site"));
    }
    });
  } catch { /* la réservation est faite : une notification manquée ne la défait pas */ }
}
