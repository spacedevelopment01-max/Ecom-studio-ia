import { body, handle, ok } from "@/lib/http";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { changeVisual, choiceSchema } from "@/lib/syna-agent/visual-memory";

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const { project } = await projectFromCtx(ctx);
  return ok(changeVisual(project, await body(req, choiceSchema)));
});
