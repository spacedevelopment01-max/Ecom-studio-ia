/** L'assistante IA de son site (engagement 7) : il l'allume pour son site, répond aux questions qu'elle n'a pas su traiter, et relit ce qu'il lui a appris. Aucune IA ici. */
import { z } from "zod";
import { HttpError } from "@/lib/auth";
import { budgetPctText } from "@/lib/ai/budget-pct";
import { estimateCallMicro } from "@/lib/ai/llm";
import { body, handle, ok } from "@/lib/http";
import { L } from "@/lib/i18n-server";
import { TEXT_MODEL_BY_TIER } from "@/lib/orchestrator/policy";
import { requirePlan } from "@/lib/plan-gates";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { adressePubliqueDuSite } from "@/lib/sites/store";
import { allumerLAssistante, assistanteAllumee, laisserLaQuestion, PART_DU_MOIS, PLAFOND_JOUR, questionsSansReponse, repondreALaQuestion, reponsesApprises, retirerLaReponse } from "@/lib/suivi/assistante";
import { suiviAllume } from "@/lib/suivi/reglages";

export const runtime = "nodejs";

export type VueAssistante = {
  /** Le propriétaire du Studio l'a ouverte. */ ouverte: boolean; /** Il l'a voulue pour son site. */ allumee: boolean; enLigne: boolean;
  plafond: number; part: number; cout: string;
  questions: ReturnType<typeof questionsSansReponse>; reponses: ReturnType<typeof reponsesApprises>;
};
/**
 * Une réponse, au probable : ce qu'elle sait relu, deux ou trois phrases écrites. Dit en part de son budget d'IA du mois, jamais en euros.
 * 23 décembre 2026 : la moitié du pire cas annonçait près de six fois son vrai prix (le pire cas compte une longue réflexion).
 */
const coutDUneReponse = () => estimateCallMicro("anthropic", TEXT_MODEL_BY_TIER.strong, 2_500, 300) ?? 15_000;
const vue = (p: { id: string; userId: string }): VueAssistante => ({
  ouverte: suiviAllume("assistante"), allumee: assistanteAllumee(p.id), enLigne: !!adressePubliqueDuSite(p.id), plafond: PLAFOND_JOUR, part: PART_DU_MOIS,
  cout: budgetPctText(p.userId, coutDUneReponse(), p.id), questions: questionsSansReponse(p.id), reponses: reponsesApprises(p.id),
});
export const GET = handle(async (_req: Request, ctx: Ctx) => { const { project: p } = await projectFromCtx(ctx); return ok(vue(p)); });

const cle = z.string().min(1).max(80);
const Req = z.discriminatedUnion("action", [
  z.object({ action: z.literal("allumer"), oui: z.boolean() }),
  z.object({ action: z.literal("repondre"), id: cle, reponse: z.string().trim().min(2).max(700) }),
  z.object({ action: z.literal("laisser"), id: cle }),
  z.object({ action: z.literal("retirer"), id: cle }),
]);
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx), b = await body(req, Req);
  if (b.action === "allumer") {
    // L'éteindre reste toujours possible ; l'allumer demande un forfait, et que le Studio l'ait ouverte.
    if (b.oui) { requirePlan(user, p.id); if (!suiviAllume("assistante")) throw new HttpError(409, L("L'assistante du site n'est pas encore ouverte dans le Studio.", "The site assistant isn't open in the Studio yet.")); }
    allumerLAssistante(p.id, b.oui);
  } else if (b.action === "repondre") repondreALaQuestion(p.id, b.id, b.reponse);
  else if (b.action === "laisser") laisserLaQuestion(p.id, b.id);
  else retirerLaReponse(p.id, b.id);
  return ok(vue(p));
});
