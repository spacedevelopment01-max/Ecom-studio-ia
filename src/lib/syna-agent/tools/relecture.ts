/**
 * SON SITE, RELU PAR LE CODE (23 décembre 2026, engagement 5) : la même relecture que son tableau de bord, faite tout de suite. SINA y lit ce qui est à
 * corriger et l'amélioration à proposer, puis corrige avec ses gestes de tous les jours ; elle écrit aussi ce que Google montre de ses pages. Aucune IA
 * ici, aucune dépense, rien en ligne sans son accord.
 */
import { z } from "zod";
import { L } from "../../i18n-server";
import { ecrirePourGoogle, relectureDite, relectureDuMois, TextesGoogleSchema } from "../../sites/relecture";
import type { AgentTool } from "../types";
import { project } from "./common";

const args = z.object({ google: z.array(z.object({ page: z.string().trim().min(1).max(160), titre: z.string().trim().min(3).max(70), phrase: z.string().trim().min(20).max(170) }).strict()).min(1).max(40).optional() }).strict();
const siteRelecture: AgentTool<z.infer<typeof args>> = {
  name: "site.relecture", module: "site", kind: "write", needsProject: true, natif: true,
  description: "Relit son site entier par le code (gratuit, rien ne change) : liens sans issue, informations qui manquent, photos lourdes, pages absentes, ce que Google en montre, pages lues ou jamais ouvertes, et une amélioration à proposer. google : enregistre le titre (60 signes) et la phrase (155) que Google montre d'une page ; page : le nom ou l'adresse rendus par la relecture.",
  args,
  run: async (ctx, a) => {
    const p = project(ctx), avant = await relectureDuMois(p, { refaire: !a.google });
    if (!avant) return { ok: false, summary: L("Ton site n'est pas encore monté : il n'y a rien à relire.", "Your site isn't built yet: there is nothing to read through.") };
    let faites: string[] = [];
    if (a.google) {
      // Une page se dit par son nom ; deux pages du même nom, par leur adresse. Une page inconnue n'est jamais devinée.
      const connues = avant.pagesGoogle, textes = a.google.map((x) => { const k = x.page.toLowerCase(), l = connues.filter((y) => y.cle.toLowerCase() === k || y.nom.toLowerCase() === k); return { cle: l.length === 1 ? l[0].cle : "", titre: x.titre, description: x.phrase, page: x.page }; }), perdues = textes.filter((x) => !x.cle).map((x) => x.page);
      if (perdues.length) return { ok: false, internal: true, summary: `Page inconnue ou en double : ${perdues.join(", ")}. Pages possibles : ${connues.map((y) => `${y.nom} (${y.cle})`).join(", ")}.` };
      faites = ecrirePourGoogle(p, TextesGoogleSchema.parse(textes.map(({ page: _p, ...x }) => x)));
    }
    const r = a.google ? (await relectureDuMois(p, { refaire: true }))! : avant;
    return {
      ok: true, summary: faites.length ? L(`Ce que Google montre est enregistré pour ${faites.join(", ")}.`, `What Google shows is saved for ${faites.join(", ")}.`) : relectureDite(r),
      data: {
        a_corriger: r.aCorriger.map((x) => x.dit), ...(r.regle.length ? { regle_depuis: r.regle } : {}), a_proposer: r.idees.map((x) => x.dit), visites: r.visites,
        ...(r.google.length ? { google: r.google.map((x) => ({ page: x.nom, adresse: x.cle, titre: x.titre, phrase: x.description, defaut: x.mal.join(", "), ...(x.propose.description ? { ses_propres_phrases: x.propose.description } : {}) })) } : {}), tableau: `/studio/${p.id}/pilote#relecture`,
      },
      ...(faites.length ? { changes: [{ module: "site", object: L("ce que Google montre", "what Google shows"), summary: faites.join(", "), after: r.marque, verified: true }] } : {}),
      hint: faites.length ? "Son site en ligne ne change qu'à la prochaine mise en ligne : dis-le-lui, et propose-la (site.enligne)." : "Dis-lui l'essentiel en deux phrases, en commençant par ce qui empêche un client de le joindre ou d'acheter. Corrige ce qu'il accepte, une chose à la fois. Si tout est bon, dis-le franchement et propose une seule amélioration. Tu ne vois d'ici ni la vitesse chez ses visiteurs ni sa place dans Google : ne la promets pas.",
    };
  },
};
export const relectureTools: AgentTool[] = [siteRelecture as AgentTool];
