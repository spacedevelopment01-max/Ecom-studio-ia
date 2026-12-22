import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { requirePlan } from "@/lib/plan-gates";
import { articleSurShopify } from "@/lib/engine/article-en-ligne";

export const runtime = "nodejs";

/** Envoi dans le blog de la boutique Shopify connectée, en brouillon ou publié. */
export const POST = handle(async (req: Request, ctx: Ctx<{ id: string; aid: string }>) => {
  const { user, project: p } = await projectFromCtx(ctx);
  requirePlan(user, p.id);
  const { aid } = await ctx.params;
  const b = await body(req, z.object({ publish: z.boolean(), unpublish: z.boolean().optional() }));
  const r = await articleSurShopify(p.id, user.id, aid, { publier: b.publish, retirer: b.unpublish });
  return ok({ article: r.article, url: r.url, published: b.publish, hasCover: r.hasCover, coverSent: r.coverSent });
});
