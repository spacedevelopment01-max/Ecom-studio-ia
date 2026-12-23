/** La relecture de son site (engagement 5) : ce qu'elle dit, la refaire maintenant, écrire ce que Google montre. Gratuit, sans IA ; rien n'est mis en ligne d'ici. */
import { z } from "zod";
import { HttpError } from "@/lib/auth";
import { body, handle, ok } from "@/lib/http";
import { L } from "@/lib/i18n-server";
import { requirePlan } from "@/lib/plan-gates";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { ecrirePourGoogle, relectureDuMois, TextesGoogleSchema, vueDeLaRelecture } from "@/lib/sites/relecture";

export const runtime = "nodejs";
export const maxDuration = 120;

export const GET = handle(async (_req: Request, ctx: Ctx) => ok(vueDeLaRelecture((await projectFromCtx(ctx)).project)));

const Req = z.discriminatedUnion("action", [z.object({ action: z.literal("relire") }), z.object({ action: z.literal("google"), textes: TextesGoogleSchema })]);
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx), b = await body(req, Req);
  requirePlan(user, p.id);
  if (b.action === "google") ecrirePourGoogle(p, b.textes);
  if (!(await relectureDuMois(p, { refaire: true }))) throw new HttpError(409, L("Il n'y a pas encore de site à relire : il se monte d'abord avec SINA.", "There is no site to read through yet: build it with SINA first."), "sans_site");
  return ok(vueDeLaRelecture(p));
});
