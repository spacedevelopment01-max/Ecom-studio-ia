/**
 * GAGNER AUTREMENT, POUR UNE ENTREPRISE DE SERVICES (23 décembre 2026, engagement 13) : un contrat d'entretien ou une carte cadeau, proposés par SINA,
 * au prix qu'IL fixe, et posés sur son site comme de vraies prestations. Le même geste que dans l'onglet Activité. Gratuit, rien en ligne sans lui.
 */
import { z } from "zod";
import { HttpError } from "../../auth";
import { ajouterEnPlus, dejaRepondu } from "../../contenus/prestations-en-plus";
import { L } from "../../i18n-server";
import type { AgentTool } from "../types";
import { project } from "./common";

const mot = (n: number) => z.string().trim().min(2).max(n);
const args = z.object({
  genre: z.enum(["entretien", "cadeau"]), nom: mot(60).optional(), phrase: z.string().trim().max(200).optional(),
  prix: mot(40).optional(), compris: z.array(mot(120)).min(1).max(8).optional(), duree: mot(160).optional(), fin: mot(300).optional(),
  montants: z.array(mot(40)).min(1).max(8).optional(), validite: mot(120).optional(), reglement: mot(200).optional(), remise: mot(200).optional(),
  photo: z.string().trim().min(1).max(100).nullable().optional(),
}).strict();
const DEMANDER: Record<"entretien" | "cadeau", [cle: string, quoi: string][]> = {
  entretien: [["prix", "son prix (« 120 € par an »)"], ["compris", "ce qui est compris"], ["duree", "la durée"], ["fin", "comment on y met fin"]],
  cadeau: [["montants", "les montants, ou les prestations à offrir"], ["validite", "sa durée de validité"], ["reglement", "comment on la règle"], ["remise", "comment on la reçoit"]],
};
const vendre: AgentTool<z.infer<typeof args>> = {
  name: "prestations.vendre", module: "services", kind: "write", needsProject: true, natif: true,
  description: "Ajoute à une entreprise de services un contrat d'entretien ou une carte cadeau (gratuit) : une vraie prestation dans sa liste, avec sa page et sa demande sur son site d'aujourd'hui. Tout vient de lui, mot pour mot : entretien veut prix, compris, duree, fin ; cadeau veut montants, validite, reglement, remise. photo : une image à lui (pièce jointe ou Fichiers), montrée en grand sur la page. Rappelé avec le même genre, met à jour.",
  args,
  run: (ctx, dit) => {
    // Ce qu'il a déjà répondu ne se redemande pas : « passe mon contrat à 160 € » ne change que le prix.
    const p = project(ctx), a = { ...dejaRepondu(p, dit.genre), ...dit, ...(dit.photo ? { photo: ctx.attachment(dit.photo)?.assetId ?? dit.photo } : {}) }, manque = DEMANDER[a.genre].filter(([k]) => { const v = (a as Record<string, unknown>)[k]; return !v || (Array.isArray(v) && !v.length); });
    if (p.business !== "services") return { ok: false, summary: L("Dans une boutique, une carte cadeau se crée comme un produit, chez ta plateforme.", "In a shop, a gift card is created as a product, on your platform.") };
    if (manque.length) return { ok: false, internal: true, summary: `Demande-lui en une fois : ${manque.map(([, quoi]) => quoi).join(" ; ")}. Rien ne se devine, surtout pas le prix.` };
    try {
      const nom = a.nom ?? (a.genre === "entretien" ? L("Contrat d'entretien", "Maintenance plan") : L("Carte cadeau", "Gift card"));
      const r = ajouterEnPlus(p, a.genre === "entretien" ? { genre: a.genre, nom, prix: a.prix, photo: a.photo, phrase: a.phrase ?? "", compris: a.compris, duree: a.duree, fin: a.fin } : { genre: a.genre, nom, montants: a.montants, photo: a.photo, phrase: a.phrase ?? "", validite: a.validite, reglement: a.reglement, remise: a.remise });
      return {
        ok: true, summary: r.page ? L(`« ${r.nom} » est dans tes prestations (${r.prix}), et sa page dans ton site d'aujourd'hui.`, `“${r.nom}” is in your services (${r.prix}), and its page in your site as it is today.`) : L(`« ${r.nom} » est dans tes prestations (${r.prix}). Sa page se posera quand ton site sera monté.`, `“${r.nom}” is in your services (${r.prix}). Its page will be added once your site is built.`),
        data: { ...r, onglet: `/studio/${p.id}/${r.page ? "boutique" : "produit"}` }, changes: [{ module: "services", object: r.nom, summary: r.nouvelle ? L("ajoutée", "added") : L("mise à jour", "updated"), after: r.prix, verified: true }],
        hint: `Ses visiteurs la verront après la prochaine mise en ligne : propose-la. Dis-lui aussi ce que le Studio ne fait pas : ${a.genre === "entretien" ? "il ne prélève rien et ne renouvelle rien tout seul ; le contrat signé et la facture de chaque année se préparent avec ses devis et ses factures (gestion.preparer). S'il se renouvelle tout seul avec un particulier, la loi demande de le prévenir par écrit avant l'échéance : droit.informer." : "il n'encaisse pas la carte et n'en suit pas le solde ; il la vend, la remet et la note lui-même."}`,
      };
    } catch (e) { if (e instanceof HttpError) return { ok: false, summary: e.message }; throw e; }
  },
};
export const prestationsEnPlusTools: AgentTool[] = [vendre as AgentTool];
