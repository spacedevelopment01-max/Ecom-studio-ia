/** L'article sur le site hébergé par le Studio : le montrer, ou le retirer. Le site public est remis à jour dans le même geste. */
import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { articleSurLeSite } from "@/lib/engine/article-en-ligne";

export const runtime = "nodejs";
export const maxDuration = 300;

export const POST = handle(async (req: Request, ctx: Ctx<{ id: string; aid: string }>) => {
  const { user, project: p } = await projectFromCtx(ctx), { aid } = await ctx.params;
  const b = await body(req, z.object({ visible: z.boolean(), avecLesAutres: z.boolean().optional() }));
  return ok(await articleSurLeSite(p.id, user.id, aid, b));
});
