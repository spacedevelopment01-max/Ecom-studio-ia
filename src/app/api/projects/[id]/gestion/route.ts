import { body, handle, ok } from "@/lib/http";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { requirePlan } from "@/lib/plan-gates";
import { action } from "@/lib/gestion/modele";
import { lecture, modifier, obtenir } from "@/lib/gestion/store";
import { imprimer, journal } from "@/lib/gestion/export";

export const runtime = "nodejs";
export const GET = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx);
  const q = new URL(req.url).searchParams;
  if (q.has("document")) return imprimer(obtenir(p.id, q.get("document")!));
  const vue = lecture(p.id);
  if (q.get("format") === "csv") {
    requirePlan(user, p.id);
    return journal(vue);
  }
  return ok(vue);
});
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx);
  requirePlan(user, p.id);
  const cle = modifier(p.id, await body(req, action));
  return ok({ id: cle });
});
