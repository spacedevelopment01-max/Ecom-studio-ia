/**
 * L'objectif du mois (engagement 15), depuis sa carte du tableau de bord : il le fixe, le change ou l'arrête. Le nombre est le sien ;
 * `cible` est un nombre, ou des centimes pour l'argent. Ce que le Studio ne sait pas compter est refusé avec sa raison. Aucun appel à l'IA.
 */
import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { arreterObjectif, BUTS, fixerObjectif } from "@/lib/suivi/objectif";

export const runtime = "nodejs";

const Corps = z.discriminatedUnion("action", [
  z.object({ action: z.literal("fixer"), but: z.enum(BUTS), cible: z.number() }).strict(),
  z.object({ action: z.literal("arreter") }).strict(),
]);
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { project: p } = await projectFromCtx(ctx), a = await body(req, Corps);
  if (a.action === "fixer") await fixerObjectif(p, a);
  else arreterObjectif(p);
  return ok();
});
