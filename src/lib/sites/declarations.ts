/**
 * CE QU'UN ACHETEUR A DÉCLARÉ (23 décembre 2026) : il renonce à sa commande (« Renoncer au contrat ici »), ou il met fin à son
 * abonnement (« Résilier votre contrat »). Les deux étaient enregistrés et annoncés dans la cloche, puis plus rien ne les
 * montrait : le marchand pouvait oublier un remboursement qu'il doit sous quatorze jours. Ils restent maintenant dans Gestion ›
 * Demandes jusqu'à ce qu'il les note comme réglés, et SINA les lui rappelle. Aucune IA, rien n'est envoyé tout seul.
 */
import { all, now, run } from "../db";
import { langueDesClients, loadProject } from "../projects";
import { resiliationsDuProjet, sujetConfirmation, texteConfirmation } from "./resiliation";
import { retractationsDuProjet, sujetAccuse, texteAccuse } from "./retractation";

/** Rembourser « au plus tard dans les quatorze jours » qui suivent la déclaration (code de la consommation, article L. 221-24). */
export const DELAI_DE_REMBOURSEMENT = 14 * 86_400_000;
export type DeclarationRecue = {
  id: string; sorte: "retractation" | "resiliation"; nom: string; /** La commande ou l'abonnement, tel que l'acheteur l'a écrit. */ objet: string; email: string;
  recueLe: number; /** L'écrit daté que l'acheteur doit recevoir : parti tout seul, ou à envoyer soi-même. */ ecritEnvoye: boolean; ecrit: { sujet: string; texte: string };
  /** Le dernier jour pour rembourser (une rétractation seulement). */ avant: number | null; finVoulue: string | null; regleeLe: number | null;
};

export function declarationsRecues(projectId: string): DeclarationRecue[] {
  const boutique = loadProject(projectId).name, lang = langueDesClients(projectId);
  const reglees = new Map([...reglements("retractations", projectId), ...reglements("resiliations", projectId)]);
  return [
    ...retractationsDuProjet(projectId).map((r): DeclarationRecue => ({
      id: r.id, sorte: "retractation", nom: r.nom, objet: r.commande, email: r.email, recueLe: r.created_at, ecritEnvoye: !!r.accuse_at,
      ecrit: { sujet: sujetAccuse(boutique, lang), texte: texteAccuse(boutique, r, r.created_at, lang) },
      avant: r.created_at + DELAI_DE_REMBOURSEMENT, finVoulue: null, regleeLe: reglees.get(r.id) ?? null,
    })),
    ...resiliationsDuProjet(projectId).map((r): DeclarationRecue => ({
      id: r.id, sorte: "resiliation", nom: r.nom, objet: r.contrat, email: r.email, recueLe: r.created_at, ecritEnvoye: !!r.confirme_at,
      ecrit: { sujet: sujetConfirmation(boutique, lang), texte: texteConfirmation(boutique, { nom: r.nom, contrat: r.contrat, email: r.email, date: r.date_voulue ?? undefined }, r.created_at, lang) },
      avant: null, finVoulue: r.date_voulue, regleeLe: reglees.get(r.id) ?? null,
    })),
  ].sort((a, b) => b.recueLe - a.recueLe);
}
const reglements = (table: "retractations" | "resiliations", projectId: string) => all<{ id: string; regle_at: number | null }>(`SELECT id, regle_at FROM ${table} WHERE project_id=?`, projectId).map((r) => [r.id, r.regle_at] as const);

/** Celles qui attendent encore un geste, la plus pressée d'abord. */
export const declarationsARegler = (projectId: string) => declarationsRecues(projectId).filter((d) => !d.regleeLe).sort((a, b) => a.recueLe - b.recueLe);

/** Une déclaration en une ligne, pour SINA : qui, quoi, jusqu'à quand, et l'écrit qui n'est pas parti. */
export function declarationEnMots(d: DeclarationRecue): string {
  const jour = (t: number) => new Date(t).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long" });
  return `${d.nom}, ${d.sorte === "retractation" ? `commande « ${d.objet} », à rembourser au plus tard le ${jour(d.avant!)}` : `abonnement « ${d.objet} », fin demandée ${d.finVoulue ? `le ${jour(Date.parse(`${d.finVoulue}T12:00:00Z`))}` : "au plus tôt"}`}${d.ecritEnvoye ? "" : ` (${d.sorte === "retractation" ? "l'accusé de réception" : "la confirmation"} n'est pas parti${d.sorte === "retractation" ? "" : "e"} : à envoyer aujourd'hui, le texte est prêt dans Gestion, à « Demandes »)`}`;
}

/** « C'est réglé » (remboursé, ou abonnement arrêté), et le retour en arrière. */
export function noterReglee(projectId: string, id: string, reglee: boolean): boolean {
  const t = reglee ? now() : null;
  return (["retractations", "resiliations"] as const).some((table) => run(`UPDATE ${table} SET regle_at=? WHERE id=? AND project_id=?`, t, id, projectId).changes > 0);
}
