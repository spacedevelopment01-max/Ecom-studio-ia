/** « Corriger partout » : où l'ancien prix, nom ou coordonnée est encore écrit, puis la correction des endroits cochés. */
import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { corrigerPartout, ouEstLAncien } from "@/lib/corriger-partout";

export const runtime = "nodejs";

const changement = z.discriminatedUnion("genre", [
  z.object({ genre: z.literal("prix"), productId: z.string().max(40), avant: z.number().int().min(0) }),
  z.object({ genre: z.literal("texte"), avant: z.string().min(3).max(300), apres: z.string().min(1).max(300), autour: z.string().max(200).optional() }),
]);

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx);
  const b = await body(req, z.object({ changements: z.array(changement).min(1).max(30), corriger: z.array(z.array(z.string().max(200)).max(60)).max(30).optional() }));
  if (!b.corriger) return ok({ endroits: b.changements.map((c) => ouEstLAncien(p.id, c)) });
  const corriges: string[] = [], rates: { titre: string; raison: string }[] = [];
  for (const [i, c] of b.changements.entries()) {
    if (!b.corriger[i]?.length) continue;
    const r = await corrigerPartout(p.id, user.id, c, b.corriger[i]);
    corriges.push(...r.corriges); rates.push(...r.rates);
  }
  return ok({ corriges, rates });
});
