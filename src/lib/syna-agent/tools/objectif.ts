/**
 * L'objectif du mois, dans la bouche de SINA (engagement 15, 23 décembre 2026) : voir où il en est, le fixer ou le changer quand il l'a
 * décidé, l'arrêter. Elle propose le nombre que le code tire de ses vrais mois, elle n'en invente pas ; un but que rien ne permet de
 * compter est refusé avec sa raison. Gratuit, se reprend. La même chose se fait d'un geste sur son tableau de bord.
 */
import { z } from "zod";
import { L } from "../../i18n-server";
import { arreterObjectif, BUTS, enMots, estRestaurant, fixerObjectif, objectifDuProjet, objectifEnCours } from "../../suivi/objectif";
import type { AgentTool } from "../types";
import { project } from "./common";

const args = z.object({ quoi: z.enum(["voir", "fixer", "arreter"]), but: z.enum(BUTS).optional(), nombre: z.number().positive().max(1_000_000).optional() }).strict();
export const objectifTool: AgentTool<z.infer<typeof args>> = {
  name: "objectif.mois", module: "objectif", kind: "write", needsProject: true, natif: true,
  description: "Son objectif du mois : voir où il en est et son plan, le fixer ou le changer quand il a décidé (but, nombre ; l'argent en euros), l'arrêter. Gratuit, se reprend.",
  args,
  run: async (ctx, a) => {
    const p = project(ctx);
    if (a.quoi === "arreter") {
      if (!objectifEnCours(p)) return { ok: true, internal: true, summary: L("Il n'a pas d'objectif ce mois-ci.", "He has no goal this month.") };
      arreterObjectif(p);
      const dit = L("Objectif du mois arrêté.", "This month's goal is stopped.");
      return { ok: true, summary: dit, changes: [{ module: "objectif", object: L("objectif du mois", "monthly goal"), summary: dit, verified: !objectifEnCours(p) }], hint: "Ne lui en repropose pas avant le mois prochain." };
    }
    if (a.quoi === "fixer") {
      if (!a.but || !a.nombre) return { ok: false, internal: true, summary: "Il faut le but et le nombre. quoi:\"voir\" donne ceux qui se comptent, avec le nombre à proposer." };
      const cible = a.but === "argent" ? Math.round(a.nombre * 100) : a.nombre;
      await fixerObjectif(p, { but: a.but, cible });
      const l = objectifEnCours(p), dit = L(`Objectif du mois fixé : ${enMots(a.but, cible, estRestaurant(p.id))}.`, `Goal for the month set: ${enMots(a.but, cible, estRestaurant(p.id))}.`), f = (await objectifDuProjet(p))?.fixe;
      return {
        ok: true, summary: dit, changes: [{ module: "objectif", object: L("objectif du mois", "monthly goal"), summary: dit, after: String(l?.cible ?? ""), verified: l?.but === a.but && l?.cible === cible }],
        data: { plan: f?.plan.map((x) => ({ action: x.texte, etat: x.etat })) },
        hint: "Son plan est sur son tableau de bord. Propose-lui la première action, prête à faire ; ne récite pas la liste.",
      };
    }
    const o = await objectifDuProjet(p), f = o?.fixe;
    return {
      ok: true, internal: true, summary: f ? `${f.phrase} ${f.suite}` : L("Pas d'objectif ce mois-ci.", "No goal this month."),
      data: {
        ...(f ? { objectif: f.cibleDite, ouIlEnEst: `${f.phrase} ${f.suite}`, compte: f.pasRelu ?? f.source, plan: f.plan.map((x) => ({ action: x.texte, etat: x.etat === "a_faire" ? "à faire" : x.etat === "fait" ? "fait" : "plus d'actualité", ...(x.suivi ? { suivi: x.suivi } : {}) })) }
          : { possibles: (o?.buts ?? []).filter((b) => !b.empeche).map((b) => ({ but: b.but, nombre: b.propose == null ? null : b.but === "argent" ? b.propose / 100 : b.propose, pourquoi: b.pourquoi })) }),
        pasEncore: (o?.buts ?? []).filter((b) => b.empeche).map((b) => ({ but: b.but, raison: b.empeche })),
        ...(o?.avant.length ? { moisDAvant: o.avant.map((m) => `${m.mois} : ${m.texte}`) } : {}),
      },
      hint: f ? "Dis-lui où il en est avec ces mots, puis l'action du plan qui compte le plus maintenant." : o?.etat === "sans" ? "Il n'en voulait pas ce mois-ci : seulement s'il t'en parle." : "Propose un seul but, avec son nombre et la raison, en une phrase. Il décide, ou donne le sien.",
    };
  },
};
