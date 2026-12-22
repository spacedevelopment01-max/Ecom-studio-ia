import { handle, ok } from "@/lib/http";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { demandesDuProjet } from "@/lib/demandes-du-projet";

export const runtime = "nodejs";

/** Les demandes prêtes de ce projet, déjà écrites avec ses noms. Lecture seule, sans IA. */
export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { user, project } = await projectFromCtx(ctx);
  return ok(demandesDuProjet(user, project));
});
