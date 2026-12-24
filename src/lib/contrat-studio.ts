/**
 * RÉSILIER, OU RENONCER À SON ABONNEMENT AU STUDIO, EN LIGNE (22 décembre 2026). Un abonnement pris en ligne par un
 * particulier s'arrête en ligne, sans avoir à se connecter ni à écrire : une page, une vérification, une confirmation,
 * puis un accusé daté. Les mots des boutons sont ceux que la règle impose ; ils ne se réécrivent pas.
 * Si la personne est connectée et choisit son projet, l'arrêt du renouvellement part aussitôt au service de paiement (la
 * même fonction que « Gérer mon abonnement »). Le remboursement d'une rétractation reste un geste de l'administration.
 */
import { all, id, logError, now, one, run } from "./db";
import { L } from "./i18n-server";
import { mailConfigured, sendMail } from "./mail";
import { notify } from "./projects";
import { subscriptionOfProject } from "./project-billing";
import { setProjectCancellation } from "./payments-v2";

export type Genre = "resiliation" | "retractation";
export const MOTS: Record<Genre, { lien: [string, string]; confirmer: [string, string] }> = {
  resiliation: { lien: ["Résilier votre contrat", "Cancel your contract"], confirmer: ["Notification de la résiliation", "Notify cancellation"] },
  retractation: { lien: ["Renoncer au contrat ici", "Withdraw from the contract here"], confirmer: ["Confirmer la rétractation", "Confirm the withdrawal"] },
};
export type Declaration = { genre: Genre; nom: string; email: string; contrat: string; projectId?: string | null };

export function declarationInvalide(d: Declaration): string | null {
  if (!d.nom.trim()) return L("Indiquez votre nom.", "Enter your name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email.trim())) return L("Indiquez une adresse e-mail valide, pour recevoir l'accusé de réception.", "Enter a valid email address, to receive the acknowledgement.");
  if (!d.contrat.trim()) return L("Indiquez le projet ou l'abonnement concerné.", "Enter the project or subscription concerned.");
  return null;
}

/** Les abonnements en cours d'une personne connectée, pour choisir au lieu de recopier. */
export const contratsDe = (userId: string) =>
  all<{ id: string; name: string }>("SELECT id, name FROM projects WHERE user_id=? AND archived=0 ORDER BY updated_at DESC", userId)
    .filter((p) => { const s = subscriptionOfProject(p.id); return !!s && s.status !== "canceled" && !s.cancel_at_period_end; });

const quand = (t: number) => new Date(t).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "long", timeStyle: "short" });
const jour = (t: number) => new Date(t).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "long" });

export function texteAccuseContrat(d: Declaration, at: number, fin: number | null, arrete: boolean): string {
  const r = d.genre === "resiliation";
  return [
    r ? "Votre résiliation a bien été reçue" : "Votre rétractation a bien été reçue", "",
    `Reçue le ${quand(at)} (heure de Paris).`,
    `Nom : ${d.nom.trim()}`, `Adresse e-mail : ${d.email.trim()}`, `Abonnement : ${d.contrat.trim()}`, "",
    r
      ? arrete && fin ? `Votre abonnement ne sera pas renouvelé. Il reste ouvert jusqu'au ${jour(fin)}, fin de la période déjà payée, puis s'arrête.`
        : "Votre abonnement prend fin à la fin de la période déjà payée. Nous vous écrivons la date exacte et l'arrêt du paiement."
      : "Nous revenons vers vous pour le remboursement, au plus tard quatorze jours après cette date.",
    "Vos créations déjà téléchargées restent à vous.", "", "Conservez ce message : il prouve la date de votre demande.",
  ].join("\n");
}

export async function confirmerDeclaration(d: Declaration, user: { id: string } | null, deps = { arreter: setProjectCancellation }): Promise<{ at: number; fin: number | null; arrete: boolean; accuse: boolean }> {
  const at = now(), rid = id();
  // Un projet ne compte que s'il est à la personne connectée ; sinon la déclaration reste ce qu'elle a écrit.
  const p = d.projectId && user ? one<{ id: string; name: string }>("SELECT id, name FROM projects WHERE id=? AND user_id=?", d.projectId, user.id) : undefined;
  const decl = { ...d, contrat: p?.name ?? d.contrat };
  run("INSERT INTO declarations_contrat(id,genre,nom,email,contrat,user_id,project_id,created_at) VALUES(?,?,?,?,?,?,?,?)", rid, d.genre, d.nom.trim(), d.email.trim(), decl.contrat.trim(), user?.id ?? null, p?.id ?? null, at);
  let arrete = false, fin: number | null = null;
  const sub = p ? subscriptionOfProject(p.id) : null;
  if (p && sub?.stripe_subscription_id) {
    try { const s = await deps.arreter(p.id, true); arrete = !!s.cancel_at_period_end || s.status === "canceled"; fin = s.current_period_end ?? null; }
    catch (e) { logError("contrat:arret", e); }
  }
  let accuse = false, erreur: string | null = null;
  if (mailConfigured()) {
    try { await sendMail({ to: d.email.trim(), subject: d.genre === "resiliation" ? "Accusé de réception de votre résiliation — E-COM STUDIO IA" : "Accusé de réception de votre rétractation — E-COM STUDIO IA", text: texteAccuseContrat(decl, at, fin, arrete) }); accuse = true; }
    catch (e) { erreur = String((e as Error)?.message ?? e).slice(0, 300); }
  } else erreur = "envoi des e-mails non configuré";
  run("UPDATE declarations_contrat SET fin_at=?, arrete=?, accuse_at=?, accuse_erreur=? WHERE id=?", fin, arrete ? 1 : 0, accuse ? now() : null, erreur, rid);
  const reste = [!arrete && d.genre === "resiliation" ? "arrêter le renouvellement" : "", d.genre === "retractation" ? "rembourser sous quatorze jours" : "", accuse ? "" : "envoyer l'accusé de réception aujourd'hui"].filter(Boolean);
  for (const a of all<{ id: string }>("SELECT id FROM users WHERE role='admin'"))
    notify(a.id, null, d.genre === "resiliation" ? "Une résiliation vient d'arriver" : "Une rétractation vient d'arriver", `${d.nom.trim()} (${d.email.trim()}), abonnement : ${decl.contrat.trim()}. ${reste.length ? `À faire : ${reste.join(", ")}. ` : "Rien à faire. "}Détail dans Administration › Abonnements.`, reste.length ? "warn" : "info");
  return { at, fin, arrete, accuse };
}

export type DeclarationLue = { id: string; genre: Genre; nom: string; email: string; contrat: string; created_at: number; fin_at: number | null; arrete: number; accuse_at: number | null; traite_at: number | null };
export const declarationsDeContrat = () => all<DeclarationLue>("SELECT id,genre,nom,email,contrat,created_at,fin_at,arrete,accuse_at,traite_at FROM declarations_contrat ORDER BY traite_at IS NOT NULL, created_at DESC LIMIT 100");
/** « C'est fait », et le retour en arrière : une déclaration notée par erreur se remet à traiter. */
export const marquerTraitee = (rid: string, faite = true) => run(`UPDATE declarations_contrat SET traite_at=? WHERE id=? AND traite_at IS ${faite ? "" : "NOT "}NULL`, faite ? now() : null, rid);
