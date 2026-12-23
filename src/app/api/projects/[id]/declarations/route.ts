import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { HttpError } from "@/lib/auth";
import { L } from "@/lib/i18n-server";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { declarationsRecues, noterReglee } from "@/lib/sites/declarations";

/** Les acheteurs qui renoncent à une commande ou mettent fin à un abonnement (Gestion › Demandes). Ouvert même sans abonnement : le remboursement reste dû. */
export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { project: p } = await projectFromCtx(ctx);
  return ok({ declarations: declarationsRecues(p.id) });
});
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { project: p } = await projectFromCtx(ctx);
  const b = await body(req, z.object({ id: z.string().min(1).max(60), reglee: z.boolean() }).strict());
  if (!noterReglee(p.id, b.id, b.reglee)) throw new HttpError(404, L("Cette déclaration n'existe plus.", "This declaration no longer exists."));
  return ok({ declarations: declarationsRecues(p.id) });
});
