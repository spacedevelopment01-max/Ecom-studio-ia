import { handle, ok } from "@/lib/http";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { runForUser, withAiDisabled } from "@/lib/ai/access";
import { SUJETS_PAR_LISTE, sujetsDuProjet, suggestTopics } from "@/lib/engine/blog";
import { gateBlogPlan } from "../gate";

/** Sujets d'articles proposés (léger, ne consomme aucun article du forfait). */
export const GET = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx);
  gateBlogPlan(user.id, p.id);
  const q = new URL(req.url).searchParams, refresh = q.get("refresh") === "1", suite = Math.max(0, Math.trunc(Number(q.get("suite")) || 0));
  // « Autres idées » : la suite de la liste, gratuite ; après la dernière, on revient à la première.
  const tous = sujetsDuProjet(p), pages = Math.max(1, Math.ceil(tous.length / SUJETS_PAR_LISTE)), ici = suite % pages;
  if (ici) return ok({ topics: tous.slice(ici * SUJETS_PAR_LISTE, (ici + 1) * SUJETS_PAR_LISTE), ai: false, pages });
  // Opening this free suggestion list is not financial consent. Reuse acquired ideas or native local suggestions.
  return ok({ ...(await runForUser(user.id, () => withAiDisabled("Free blog-topic suggestions without paid confirmation", () => suggestTopics(p, { refresh })), "normal", p.id)), ...(pages > 1 ? { pages } : {}) });
});
