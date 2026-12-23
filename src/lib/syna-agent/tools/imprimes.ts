/**
 * SES IMPRIMÉS, PRÉPARÉS AVEC SINA (23 décembre 2026, engagement 14) : sa carte, une étiquette, une affiche, un véhicule, son code à scanner. Le
 * même moteur que l'onglet « Imprimés » : elle change un mot ou une photo, elle REGARDE la page finie, et il télécharge le fichier de
 * l'imprimeur. Aucune IA, aucune dépense, aucune commande passée.
 */
import { z } from "zod";
import { L } from "../../i18n-server";
import { apercu, champsDe, composer, demandeSchema, etatDesImprimes, imageAEnvoyer, lienAffiche, regler, SUPPORTS, SUPPORT_IDS, type Demande } from "../../imprimes";
import { garderUneVue } from "../cerveau/fil";
import type { AgentTool } from "../types";
import { project } from "./common";

const args = z.object({ support: z.enum(SUPPORT_IDS).optional(), modele: z.string().max(20).optional(), taille: z.string().max(20).optional(), mots: z.record(z.string().max(30), z.string().max(400)).optional(), photo: z.string().trim().min(1).max(100).optional(), moment: z.boolean().optional() }).strict();
const imprimesPreparer: AgentTool<z.infer<typeof args>> = {
  name: "imprimes.preparer", module: "imprimés", kind: "write", needsProject: true, natif: true,
  description: "Ses imprimés à sa marque (gratuit) : carte, étiquette, affiche, affichette de comptoir, véhicule, et son code à scanner. Sans support : où mène le code, ses passages, les mises en page et les champs. Avec : change ses mots, sa photo ou la mise en page, et tu regardes la page. moment:true : une affiche d'un jour (fête, marché), sans toucher à celle de tous les jours.",
  args,
  run: async (ctx, a) => {
    const p = project(ctx), onglet = `/studio/${p.id}/imprimes`;
    if (!p.brand) return { ok: false, summary: L("Tes imprimés portent ta marque : elle se crée d'abord.", "Your prints carry your brand: it comes first.") };
    if (!a.support) {
      const e = await etatDesImprimes(p.id);
      return {
        ok: true, summary: e.code.pret ? L(`Code à scanner prêt (${e.code.passages.total} passages), cinq supports composés.`, `Scan code ready (${e.code.passages.total} visits), five prints composed.`) : L("Cinq supports composés ; le code à scanner attend son site en ligne.", "Five prints composed; the scan code is waiting for the site."),
        data: { onglet, code: { pret: e.code.pret, mene: e.code.mene, pourquoi: e.code.pourquoi, passages: e.code.passages }, supports: e.supports.map((s) => ({ support: s.id, nom: s.nom, mises_en_page: s.modeles.map((m) => `${m.id} (${m.nom}${m.photo ? ", avec une photo" : ""})`), tailles: s.tailles.map((x) => x.id), champs: SUPPORTS[s.id].champs.map((c) => `${c.cle} (${c.max} signes au plus)`), actuel: Object.fromEntries(s.champs.map((c) => [c.cle, c.valeur])), ...(s.soucis.length ? { a_regler: s.soucis.map((x) => x.texte) } : {}) })) },
        hint: "Propose-lui le support qui lui sert vraiment (un marché : l'affichette ; un camion : le véhicule), jamais les cinq. Les mots viennent de sa fiche : rien d'inventé.",
      };
    }
    const S = SUPPORTS[a.support], inconnus = Object.keys(a.mots ?? {}).filter((k) => !S.champs.some((c) => c.cle === k));
    if (inconnus.length || (a.modele && !S.modeles.some((m) => m.id === a.modele)) || (a.taille && !S.tailles.some((t) => t.id === a.taille))) return { ok: false, internal: true, summary: `Pour « ${a.support} » : modele parmi ${S.modeles.map((m) => m.id).join(", ")} ; taille parmi ${S.tailles.map((t) => t.id).join(", ")} ; mots parmi ${S.champs.map((c) => c.cle).join(", ")}.` };
    const d: Demande = demandeSchema.parse({ support: a.support, modele: a.modele, taille: a.taille, mots: a.mots, ...(a.photo ? { photo: ctx.attachment(a.photo)?.assetId ?? a.photo } : {}) }), affiche = !!a.moment && a.support === "affiche";
    const c = affiche ? await composer(p.id, d, { oublier: true }) : await regler(p.id, d), nom = `${S.nom[0]}, ${S.modeles.find((m) => m.id === c.modele.id)!.nom[0].toLowerCase()}`, bloque = c.soucis.filter((s) => s.bloque);
    const fichier = (format: string, plus: Record<string, string> = {}) => `/api/projects/${p.id}/imprimes/fichier?${new URLSearchParams({ format, d: JSON.stringify(affiche ? d : { support: a.support! }), ...(affiche ? { moment: "1" } : {}), ...plus })}`;
    const vues = await apercu(c, 20), ecran = affiche ? lienAffiche(p.id, { titre: c.mots.titre, phrase: c.mots.phrase, date: c.mots.date, photo: c.photo?.asset.id, format: c.taille.id as "A4" | "A3", modele: c.modele.id as "photo" }) : `${onglet}?support=${a.support}`;
    return {
      ok: true, summary: L(`${nom} : ${bloque.length ? "à régler avant l'imprimeur" : "prête pour l'imprimeur"}.`, `${S.nom[1]}: ${bloque.length ? "to fix before printing" : "ready for the printer"}.`),
      data: {
        ecran, mots: Object.fromEntries(champsDe(c.support, c.modele).map((x) => [x.cle, c.mots[x.cle]])), ...(c.soucis.length ? { a_regler: c.soucis.map((s) => s.texte) } : {}), code: c.code.pret ? "posé" : "absent : rien n'est en ligne",
        images: vues.map((v, i) => ({ href: fichier("apercu", { face: String(i) }), label: v.nom ? `${S.nom[0]}, ${v.nom}` : S.nom[0] })), ...(bloque.length ? {} : { href: fichier("pdf"), name: S.nom[0] }),
      },
      images: [{ empreinte: await garderUneVue(ctx.conversationId, (await imageAEnvoyer(p.id, c)).data, 1400), label: nom }],
      ...(affiche ? {} : { changes: [{ module: "imprimés", object: S.nom[0], summary: L("préparé", "prepared"), after: c.modele.id, verified: true }] }),
      hint: `${c.modele.id !== a.modele && a.modele ? "La mise en page demandée a besoin d'une photo à lui : demande-la-lui. " : ""}Regarde la page : se comprend-elle de loin par quelqu'un qui ne le connaît pas, tout est-il vrai ? Corrige avant de la lui montrer. L'imprimeur, c'est lui qui le choisit et le paie : le fichier est à la vraie taille, avec fond perdu et traits de coupe.`,
    };
  },
};
export const imprimesTools: AgentTool[] = [imprimesPreparer as AgentTool];
