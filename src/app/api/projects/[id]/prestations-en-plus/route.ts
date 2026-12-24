/** Un contrat d'entretien, une carte cadeau (engagement 13) : ajoutés à ses prestations, à son prix, avec leur page dans son site d'aujourd'hui. Gratuit, sans IA ; rien n'est mis en ligne d'ici. */
import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { ajouterEnPlus, GENRES, retirerSaPage, vueEnPlus } from "@/lib/contenus/prestations-en-plus";
import { requirePlan } from "@/lib/plan-gates";
import { loadProject } from "@/lib/projects";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";

export const runtime = "nodejs";

export const GET = handle(async (_req: Request, ctx: Ctx) => ok(vueEnPlus((await projectFromCtx(ctx)).project)));
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx), b = await body(req, z.record(z.string(), z.unknown()));
  requirePlan(user, p.id);
  const fait = ajouterEnPlus(p, b);
  return ok({ fait, vue: vueEnPlus(loadProject(p.id)) });
});
/** Sa prestation n'est plus dans sa liste : sa page se retire de son site, quand il le demande. */
export const DELETE = handle(async (req: Request, ctx: Ctx) => {
  const { project: p } = await projectFromCtx(ctx), b = await body(req, z.object({ genre: z.enum(GENRES) }));
  retirerSaPage(p, b.genre);
  return ok({ vue: vueEnPlus(loadProject(p.id)) });
});
