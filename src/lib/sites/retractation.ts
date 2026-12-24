/**
 * LA FONCTION DE RÉTRACTATION EN LIGNE (22 novembre 2026, recherches 02 partie 4.1 et 04 partie 5.1). Directive (UE)
 * 2023/2673, article 11 bis de la directive 2011/83, en vigueur depuis le 19 juin 2026 ; en France, articles L. 221-21
 * et D. 221-5 du code de la consommation. Pour tout contrat conclu en ligne :
 *  - un lien « Renoncer au contrat ici », bien visible, disponible pendant tout le délai (le pied de chaque page) ;
 *  - une déclaration où l'acheteur donne son nom, ce qui identifie la commande et son adresse électronique ;
 *  - un second bouton « Confirmer la rétractation » ;
 *  - un accusé de réception sur support durable (un e-mail), sans retard, avec le contenu, la date et l'heure.
 * Le Studio porte la page lui-même (`/renoncer/<projet>`), pour les sites qu'il héberge comme pour Shopify, WooCommerce
 * et PrestaShop : le thème seul ne peut pas envoyer l'accusé. Le client (le marchand) est prévenu de chaque déclaration.
 */
import { all, id, now, one, run } from "../db";
import { L, runWithLang, userLang } from "../i18n-server";
import { mailConfigured, sendMail } from "../mail";
import { langueDesClients, notify } from "../projects";
import { appUrl } from "../settings";

export const LIEN_RETRACTATION = { fr: "Renoncer au contrat ici", en: "Withdraw from the contract here" };
export const BOUTON_CONFIRMER = { fr: "Confirmer la rétractation", en: "Confirm the withdrawal" };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** L'adresse de la page de rétractation d'un projet (hébergée par le Studio). */
export const retractationUrl = (projectId: string) => `${appUrl().replace(/\/$/, "")}/renoncer/${encodeURIComponent(projectId)}`;

/** Pose un lien obligatoire dans chaque pied de page : en dernière ligne, au-dessus du grand nom de la marque quand le pied en a un. */
export const dansLePied = (html: string, bloc: string): string => html.replace(/(<footer\b(?:(?!<\/footer>)[\s\S])*?)(?=<p class="tn-geant"|<\/footer>)/g, (_m, avant: string) => avant + bloc);

/** Le lien, posé dans chaque pied de page du site (jamais deux fois). */
export function avecRetractation(html: string, url: string, lang: "fr" | "en" = "fr"): string {
  if (html.includes("data-tn-retractation")) return html;
  const a = `<p class="tn-retractation" data-tn-retractation><a href="${url.replace(/"/g, "&quot;")}" rel="nofollow">${LIEN_RETRACTATION[lang]}</a></p>`;
  return dansLePied(html, a);
}

export type Declaration = { nom: string; commande: string; email: string };
export function declarationValide(d: Partial<Declaration>): string | null {
  if (!d.nom?.trim() || d.nom.length > 200) return L("Votre nom est demandé.", "Your name is required.");
  if (!d.commande?.trim() || d.commande.length > 200) return L("Le numéro de commande (ou ce qui identifie votre achat) est demandé.", "The order number is required.");
  if (!d.email?.trim() || !EMAIL.test(d.email.trim()) || d.email.length > 200) return L("Une adresse e-mail valide est demandée, pour recevoir l'accusé de réception.", "A valid email is required.");
  return null;
}

export type LangueDuSite = "fr" | "en";
/** La date et l'heure d'une déclaration, à l'heure de Paris. */
export const dateHeure = (t: number, lang: LangueDuSite = "fr") => new Date(t).toLocaleString(lang === "en" ? "en-GB" : "fr-FR", { timeZone: "Europe/Paris", dateStyle: "long", timeStyle: "short" });
export const sujetAccuse = (boutique: string, lang: LangueDuSite = "fr") => (lang === "en" ? `Acknowledgement of your withdrawal — ${boutique}` : `Accusé de réception de votre rétractation — ${boutique}`);

/** Le texte de l'accusé de réception : le contenu de la déclaration, la date et l'heure de l'envoi, dans la langue du site (un site anglais écrivait en français). */
export function texteAccuse(boutique: string, d: Declaration, at: number, lang: LangueDuSite = "fr"): string {
  if (lang === "en") return [
    `Acknowledgement of your withdrawal — ${boutique}`,
    "",
    `Your withdrawal was received on ${dateHeure(at, "en")} (Paris time).`,
    "",
    "What you declared:",
    `- Name: ${d.nom.trim()}`,
    `- Order: ${d.commande.trim()}`,
    `- Email: ${d.email.trim()}`,
    "",
    `Keep this message: it proves the date and time of your withdrawal. ${boutique} will get back to you about the refund.`,
  ].join("\n");
  return [
    `Accusé de réception de votre rétractation — ${boutique}`,
    "",
    `Votre déclaration de rétractation a bien été reçue le ${dateHeure(at)} (heure de Paris).`,
    "",
    "Contenu de votre déclaration :",
    `- Nom : ${d.nom.trim()}`,
    `- Commande : ${d.commande.trim()}`,
    `- Adresse e-mail : ${d.email.trim()}`,
    "",
    `Conservez ce message : il prouve la date et l'heure de votre rétractation. ${boutique} reviendra vers vous pour le remboursement.`,
  ].join("\n");
}

/** Enregistre une déclaration confirmée, envoie l'accusé daté à l'acheteur et prévient le marchand. */
export async function confirmerRetractation(projectId: string, d: Declaration): Promise<{ ok: true; at: number; accuse: boolean } | { ok: false; erreur: string }> {
  const lang = langueDesClients(projectId), err = runWithLang({ ui: lang }, () => declarationValide(d));
  if (err) return { ok: false, erreur: err };
  const p = one<{ user_id: string; name: string }>("SELECT user_id, name FROM projects WHERE id=?", projectId);
  if (!p) return { ok: false, erreur: lang === "en" ? "Shop not found." : "Boutique introuvable." };
  const at = now(), rid = id(), decl = { nom: d.nom.trim(), commande: d.commande.trim(), email: d.email.trim() };
  run("INSERT INTO retractations(id,project_id,nom,commande,email,created_at) VALUES(?,?,?,?,?,?)", rid, projectId, decl.nom, decl.commande, decl.email, at);
  let accuse = false;
  if (mailConfigured()) {
    try { await sendMail({ to: decl.email, subject: sujetAccuse(p.name, lang), text: texteAccuse(p.name, decl, at, lang), fromName: p.name }); accuse = true; run("UPDATE retractations SET accuse_at=? WHERE id=?", now(), rid); }
    catch (e) { run("UPDATE retractations SET accuse_erreur=? WHERE id=?", String((e as Error)?.message ?? e).slice(0, 300), rid); }
  } else run("UPDATE retractations SET accuse_erreur=? WHERE id=?", "envoi des e-mails non configuré", rid);
  runWithLang({ ui: userLang(p.user_id) }, () => notify(p.user_id, projectId, L("Une rétractation vient d'arriver", "A withdrawal just arrived"),
    L(`${decl.nom} renonce à la commande ${decl.commande} (${decl.email}), le ${dateHeure(at)}. À rembourser au plus tard le ${new Date(at + 14 * 86_400_000).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long" })}. ${accuse ? "L'accusé de réception daté est parti tout seul." : "L'accusé de réception n'a pas pu partir : il est déjà rédigé dans Gestion, envoie-le aujourd'hui."}`, `${decl.nom} is withdrawing from order ${decl.commande} (${decl.email}). Refund due within 14 days. ${accuse ? "The dated acknowledgement was sent automatically." : "The acknowledgement could not be sent: it is already written in Business, send it today."}`),
    accuse ? "info" : "warn", "gestion?vue=demandes"));
  return { ok: true, at, accuse };
}

export const retractationsDuProjet = (projectId: string) => all<{ id: string; nom: string; commande: string; email: string; created_at: number; accuse_at: number | null; accuse_erreur: string | null }>("SELECT id, nom, commande, email, created_at, accuse_at, accuse_erreur FROM retractations WHERE project_id=? ORDER BY created_at DESC", projectId);
