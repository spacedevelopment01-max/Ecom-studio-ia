import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { handle, ok, body } from "@/lib/http";
import type { Ctx } from "@/lib/route-helpers";
import { assertSynaAgent } from "@/lib/syna-agent/enabled";
import { respondInitiative, resumeMission, threadView } from "@/lib/syna-agent/loop";

export const runtime = "nodejs";
const Decision = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("resume"),
      runId: z.string().min(1).max(64),
      step: z.number().int().nonnegative(),
      answer: z.string().trim().max(8000).optional(),
      attachmentIds: z.array(z.string().max(40)).max(12).optional(),
    })
    .strict(),
  z.object({ action: z.enum(["hide", "preview"]), key: z.string().regex(/^[a-f0-9]{64}$/) }).strict(),
]);
export const POST = handle(async (req: Request, ctx: Ctx<{ cid: string }>) => {
  assertSynaAgent();
  const user = await requireUser(),
    { cid } = await ctx.params;
  const input = await body(req, Decision);
  if (input.action === "resume") resumeMission(user, cid, input);
  else respondInitiative(user, cid, input.key, input.action === "preview");
  return ok(threadView(user, cid));
});
