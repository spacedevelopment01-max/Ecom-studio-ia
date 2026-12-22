import { requireUser } from "@/lib/auth";
import { handle, ok } from "@/lib/http";
import type { Ctx } from "@/lib/route-helpers";
import { assertSynaAgent } from "@/lib/syna-agent/enabled";
import { pouls } from "@/lib/syna-agent/loop";
export const runtime = "nodejs";
/** Ce que SINA fait et écrit en ce moment (sans IA, lecture très courte). */
export const GET = handle(async (_req: Request, ctx: Ctx<{ cid: string }>) => {
  assertSynaAgent(); const user = await requireUser(), { cid } = await ctx.params;
  return ok(pouls(user, cid));
});
