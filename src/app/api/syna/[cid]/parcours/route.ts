import { requireUser } from "@/lib/auth";
import { handle, ok, body } from "@/lib/http";
import type { Ctx } from "@/lib/route-helpers";
import { assertSynaAgent } from "@/lib/syna-agent/enabled";
import { threadView } from "@/lib/syna-agent/loop";
import { decideParcours, ParcoursDecision } from "@/lib/syna-agent/parcours-actions";
export const runtime = "nodejs";
export const POST = handle(async (req: Request, ctx: Ctx<{ cid: string }>) => {
  assertSynaAgent();
  const user = await requireUser(),
    { cid } = await ctx.params;
  decideParcours(user, cid, await body(req, ParcoursDecision));
  return ok(threadView(user, cid));
});
