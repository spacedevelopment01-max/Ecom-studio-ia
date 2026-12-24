/**
 * RÉSILIER UN ABONNEMENT EN LIGNE (écart 19, étude des règles du 22 décembre 2026) : sur le modèle de la rétractation. Un lien
 * « Résilier votre contrat » en bas de chaque page d'une boutique qui vend un abonnement, une page où l'abonné se nomme et
 * vérifie sa demande, le bouton « Notification de la résiliation », puis une confirmation datée par courriel.
 */
import { all, id, now, one, run } from "../db";
import { L, runWithLang, userLang } from "../i18n-server";
import { mailConfigured, sendMail } from "../mail";
import { langueDesClients, notify } from "../projects";
import { appUrl } from "../settings";
import { loadShopOffers } from "../syna-agent/product-features";
import { dansLePied, dateHeure as jour, type LangueDuSite } from "./retractation";

export const LIEN_RESILIATION = { fr: "Résilier votre contrat", en: "Cancel your contract" }, BOUTON_RESILIATION = { fr: "Notification de la résiliation", en: "Confirm the cancellation" };
export const resiliationUrl = (projectId: string) => `${appUrl().replace(/\/$/, "")}/resilier/${encodeURIComponent(projectId)}`;
export const vendUnAbonnement = (projectId: string) => { try { return !!loadShopOffers(projectId).subscription; } catch { return false; } };
export function avecResiliation(html: string, projectId: string): string {
  if (!vendUnAbonnement(projectId) || html.includes("data-tn-resiliation")) return html;
  return dansLePied(html, `<p class="tn-retractation" data-tn-resiliation><a href="${resiliationUrl(projectId).replace(/"/g, "&quot;")}" rel="nofollow">${LIEN_RESILIATION[langueDesClients(projectId)]}</a></p>`);
}
export type Resiliation = { nom: string; contrat: string; email: string; date?: string };
export function resiliationValide(d: Partial<Resiliation>, lang: LangueDuSite = "fr"): string | null {
  const dit = (fr: string, en: string) => (lang === "en" ? en : fr);
  if (!d.nom?.trim() || d.nom.length > 200) return dit("Votre nom est demandé.", "Your name is required.");
  if (!d.contrat?.trim() || d.contrat.length > 200) return dit("Le numéro de commande ou le nom de l'abonnement est demandé.", "The order number or the name of the subscription is required.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email?.trim() ?? "") || d.email!.length > 200) return dit("Une adresse e-mail valable est demandée, pour recevoir la confirmation.", "A valid email address is required, to receive the confirmation.");
  if (d.date && !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) return dit("La date demandée n'est pas valable.", "The requested date isn't valid.");
  return null;
}
/** Le jour où il veut que l'abonnement s'arrête, dit dans la langue du site. */
export const finVoulue = (date: string | undefined, lang: LangueDuSite = "fr") => (date ? new Date(`${date}T12:00:00Z`).toLocaleDateString(lang === "en" ? "en-GB" : "fr-FR", { dateStyle: "long" }) : lang === "en" ? "as soon as possible" : "au plus tôt");
export const sujetConfirmation = (boutique: string, lang: LangueDuSite = "fr") => (lang === "en" ? `Confirmation of your cancellation request — ${boutique}` : `Confirmation de votre demande de résiliation — ${boutique}`);
export function texteConfirmation(boutique: string, d: Resiliation, at: number, lang: LangueDuSite = "fr"): string {
  if (lang === "en") return [`Your cancellation request was received by ${boutique} on ${jour(at, "en")} (Paris time).`, "", `- Name: ${d.nom.trim()}`, `- Subscription or order: ${d.contrat.trim()}`, `- Email: ${d.email.trim()}`,
    `- Requested end: ${finVoulue(d.date, "en")}`, "", `Keep this message: it proves the date of your request. ${boutique} will tell you the end date of the contract and what the cancellation changes.`].join("\n");
  return [`Votre demande de résiliation a bien été reçue par ${boutique} le ${jour(at)} (heure de Paris).`, "", `- Nom : ${d.nom.trim()}`, `- Abonnement ou commande : ${d.contrat.trim()}`, `- Adresse e-mail : ${d.email.trim()}`,
    `- Fin demandée : ${finVoulue(d.date)}`, "", `Gardez ce message : il prouve la date de votre demande. ${boutique} vous indiquera la date de fin du contrat et les effets de la résiliation.`].join("\n");
}
export async function resilier(projectId: string, d: Resiliation): Promise<{ ok: true; at: number; confirme: boolean } | { ok: false; erreur: string }> {
  const lang = langueDesClients(projectId), erreur = resiliationValide(d, lang);
  if (erreur) return { ok: false, erreur };
  const p = one<{ user_id: string; name: string }>("SELECT user_id, name FROM projects WHERE id=?", projectId);
  if (!p) return { ok: false, erreur: lang === "en" ? "Shop not found." : "Boutique introuvable." };
  // La même demande renvoyée (double clic) dans les dix minutes n'en crée pas une seconde.
  const deja = one<{ created_at: number; confirme_at: number | null }>("SELECT created_at, confirme_at FROM resiliations WHERE project_id=? AND email=? AND contrat=? AND created_at>?", projectId, d.email.trim(), d.contrat.trim(), now() - 600_000);
  if (deja) return { ok: true, at: deja.created_at, confirme: !!deja.confirme_at };
  const at = now(), rid = id();
  run("INSERT INTO resiliations(id,project_id,nom,contrat,email,date_voulue,created_at) VALUES(?,?,?,?,?,?,?)", rid, projectId, d.nom.trim(), d.contrat.trim(), d.email.trim(), d.date || null, at);
  let confirme = false;
  if (mailConfigured()) {
    try { await sendMail({ to: d.email.trim(), subject: sujetConfirmation(p.name, lang), text: texteConfirmation(p.name, d, at, lang), fromName: p.name }); confirme = true; run("UPDATE resiliations SET confirme_at=? WHERE id=?", now(), rid); }
    catch (e) { run("UPDATE resiliations SET erreur=? WHERE id=?", String((e as Error)?.message ?? e).slice(0, 300), rid); }
  } else run("UPDATE resiliations SET erreur=? WHERE id=?", "envoi des e-mails non configuré", rid);
  runWithLang({ ui: userLang(p.user_id) }, () => notify(p.user_id, projectId, L("Une résiliation vient d'arriver", "A cancellation just arrived"), L(`${d.nom.trim()} résilie « ${d.contrat.trim()} » (${d.email.trim()}), le ${jour(at)}. ${confirme ? "La confirmation datée est partie toute seule." : "La confirmation n'a pas pu partir : elle est déjà rédigée dans Gestion, envoie-la aujourd'hui."}`, `${d.nom.trim()} is ending “${d.contrat.trim()}” (${d.email.trim()}). ${confirme ? "The dated confirmation was sent automatically." : "The confirmation could not be sent: it is already written in Business, send it today."}`), confirme ? "info" : "warn", "gestion?vue=demandes"));
  return { ok: true, at, confirme };
}
export const resiliationsDuProjet = (projectId: string) => all<{ id: string; nom: string; contrat: string; email: string; date_voulue: string | null; created_at: number; confirme_at: number | null }>("SELECT id, nom, contrat, email, date_voulue, created_at, confirme_at FROM resiliations WHERE project_id=? ORDER BY created_at DESC LIMIT 200", projectId);
