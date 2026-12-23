/** Ses imprimés et son code à scanner (engagement 14) : l'état de l'écran, ses réglages, l'adresse où mène le code. Gratuit, sans IA. */
import { z } from "zod";
import { HttpError } from "@/lib/auth";
import { body, handle, ok } from "@/lib/http";
import { L } from "@/lib/i18n-server";
import { apercu, composer, demandeSchema, etatDesImprimes, regler, remettre, SUPPORT_IDS, vueDe } from "@/lib/imprimes";
import { donnerLAdresse } from "@/lib/imprimes/code";
import { requirePlan } from "@/lib/plan-gates";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";

export const runtime = "nodejs";

export const GET = handle(async (_req: Request, ctx: Ctx) => ok(await etatDesImprimes((await projectFromCtx(ctx)).project.id)));

const Req = z.discriminatedUnion("action", [
  // `garder: false` : une affiche d'un moment se regarde et se télécharge sans remplacer celle de tous les jours.
  demandeSchema.extend({ action: z.literal("composer"), garder: z.boolean() }),
  z.object({ action: z.literal("remettre"), support: z.enum(SUPPORT_IDS) }),
  z.object({ action: z.literal("adresse"), adresse: z.string().max(300) }),
]);
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx), b = await body(req, Req);
  requirePlan(user, p.id);
  if (b.action === "adresse") { donnerLAdresse(p.id, b.adresse); return ok(await etatDesImprimes(p.id)); }
  if (!p.brand) throw new HttpError(409, L("Votre marque se crée d'abord : vos imprimés la portent.", "Your brand comes first: your prints carry it."), "sans_marque");
  if (b.action === "remettre") remettre(p.id, b.support);
  const { action: _a, ...d } = b.action === "remettre" ? { action: b.action, support: b.support } : b, garder = "garder" in d ? d.garder : false, demande = demandeSchema.parse(d);
  const c = garder ? await regler(p.id, demande) : await composer(p.id, demande, { oublier: b.action !== "remettre" });
  return ok({ vue: vueDe(c), pages: await apercu(c) });
});
