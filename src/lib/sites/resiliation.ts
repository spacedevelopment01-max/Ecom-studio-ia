/**
 * RÉSILIER UN ABONNEMENT EN LIGNE (écart 19, étude des règles du 22 décembre 2026) : sur le modèle de la rétractation. Un lien
 * « Résilier votre contrat » en bas de chaque page d'une boutique qui vend un abonnement, une page où l'abonné se nomme et
 * vérifie sa demande, le bouton « Notification de la résiliation », puis une confirmation datée par courriel.
 */
import { all, id, now, one, run } from "../db";
import { L } from "../i18n-server";
import { mailConfigured, sendMail } from "../mail";
import { notify } from "../projects";
import { appUrl } from "../settings";
import { loadShopOffers } from "../syna-agent/product-features";

export const LIEN_RESILIATION = "Résilier votre contrat", BOUTON_RESILIATION = "Notification de la résiliation";
export const resiliationUrl = (projectId: string) => `${appUrl().replace(/\/$/, "")}/resilier/${encodeURIComponent(projectId)}`;
export const vendUnAbonnement = (projectId: string) => { try { return !!loadShopOffers(projectId).subscription; } catch { return false; } };
export function avecResiliation(html: string, projectId: string): string {
  if (!vendUnAbonnement(projectId) || html.includes("data-tn-resiliation")) return html;
  return html.replace(/<\/footer>/g, `<p class="tn-retractation" data-tn-resiliation><a href="${resiliationUrl(projectId).replace(/"/g, "&quot;")}" rel="nofollow">${LIEN_RESILIATION}</a></p></footer>`);
}
const table = () => run("CREATE TABLE IF NOT EXISTS resiliations (id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE, nom TEXT NOT NULL, contrat TEXT NOT NULL, email TEXT NOT NULL, date_voulue TEXT, created_at INTEGER NOT NULL, confirme_at INTEGER, erreur TEXT)");
export type Resiliation = { nom: string; contrat: string; email: string; date?: string };
export function resiliationValide(d: Partial<Resiliation>): string | null {
  if (!d.nom?.trim() || d.nom.length > 200) return "Votre nom est demandé.";
  if (!d.contrat?.trim() || d.contrat.length > 200) return "Le numéro de commande ou le nom de l'abonnement est demandé.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email?.trim() ?? "") || d.email!.length > 200) return "Une adresse e-mail valable est demandée, pour recevoir la confirmation.";
  if (d.date && !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) return "La date demandée n'est pas valable.";
  return null;
}
const jour = (t: number) => new Date(t).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "long", timeStyle: "short" });
export function texteConfirmation(boutique: string, d: Resiliation, at: number): string {
  return [`Votre demande de résiliation a bien été reçue par ${boutique} le ${jour(at)} (heure de Paris).`, "", `- Nom : ${d.nom.trim()}`, `- Abonnement ou commande : ${d.contrat.trim()}`, `- Adresse e-mail : ${d.email.trim()}`,
    `- Fin demandée : ${d.date ? new Date(`${d.date}T12:00:00Z`).toLocaleDateString("fr-FR", { dateStyle: "long" }) : "au plus tôt"}`, "", `Gardez ce message : il prouve la date de votre demande. ${boutique} vous indiquera la date de fin du contrat et les effets de la résiliation.`].join("\n");
}
export async function resilier(projectId: string, d: Resiliation): Promise<{ ok: true; at: number; confirme: boolean } | { ok: false; erreur: string }> {
  const erreur = resiliationValide(d);
  if (erreur) return { ok: false, erreur };
  const p = one<{ user_id: string; name: string }>("SELECT user_id, name FROM projects WHERE id=?", projectId);
  if (!p) return { ok: false, erreur: "Boutique introuvable." };
  table();
  // La même demande renvoyée (double clic) dans les dix minutes n'en crée pas une seconde.
  const deja = one<{ created_at: number; confirme_at: number | null }>("SELECT created_at, confirme_at FROM resiliations WHERE project_id=? AND email=? AND contrat=? AND created_at>?", projectId, d.email.trim(), d.contrat.trim(), now() - 600_000);
  if (deja) return { ok: true, at: deja.created_at, confirme: !!deja.confirme_at };
  const at = now(), rid = id();
  run("INSERT INTO resiliations(id,project_id,nom,contrat,email,date_voulue,created_at) VALUES(?,?,?,?,?,?,?)", rid, projectId, d.nom.trim(), d.contrat.trim(), d.email.trim(), d.date || null, at);
  let confirme = false;
  if (mailConfigured()) {
    try { await sendMail({ to: d.email.trim(), subject: `Confirmation de votre demande de résiliation — ${p.name}`, text: texteConfirmation(p.name, d, at), fromName: p.name }); confirme = true; run("UPDATE resiliations SET confirme_at=? WHERE id=?", now(), rid); }
    catch (e) { run("UPDATE resiliations SET erreur=? WHERE id=?", String((e as Error)?.message ?? e).slice(0, 300), rid); }
  } else run("UPDATE resiliations SET erreur=? WHERE id=?", "envoi des e-mails non configuré", rid);
  notify(p.user_id, projectId, L("Une résiliation vient d'arriver", "A cancellation just arrived"), L(`${d.nom.trim()} résilie « ${d.contrat.trim()} » (${d.email.trim()}), le ${jour(at)}. ${confirme ? "La confirmation datée lui a été envoyée." : "La confirmation n'a pas pu partir : envoyez-la vous-même aujourd'hui."}`, `${d.nom.trim()} cancels “${d.contrat.trim()}” (${d.email.trim()}).`), confirme ? "info" : "warn");
  return { ok: true, at, confirme };
}
export const resiliationsDuProjet = (projectId: string) => { table(); return all<{ id: string; nom: string; contrat: string; email: string; date_voulue: string | null; created_at: number }>("SELECT id, nom, contrat, email, date_voulue, created_at FROM resiliations WHERE project_id=? ORDER BY created_at DESC LIMIT 200", projectId); };
