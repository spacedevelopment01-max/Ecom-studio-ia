import { z } from "zod";
import { publiciteAvecImage } from "@/lib/atelier/placer";
import { one } from "@/lib/db";
import { L } from "@/lib/i18n-server";
import { body, handle, ok } from "@/lib/http";
import { enqueue } from "@/lib/jobs";
import { publicAssetSummary } from "@/lib/library";
import { imageARetoucher, recadrerImage, verifierAvantDeServir } from "@/lib/media/retouche-gratuite";
import { requirePlan } from "@/lib/plan-gates";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";

export const runtime = "nodejs";

const part = z.number().min(0).max(1);
const Req = z.discriminatedUnion("action", [
  z.object({ action: z.literal("recadrer"), assetId: z.string().min(1).max(64), cadre: z.object({ x: part, y: part, w: part, h: part }) }),
  z.object({ action: z.literal("detourer"), assetId: z.string().min(1).max(64) }),
  z.object({ action: z.literal("publicite"), assetId: z.string().min(1).max(64) }),
]);

/** Recadrer, retirer le fond, préparer une publicité avec une image : gratuit, sans aucun appel à l'IA. */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx);
  const b = await body(req, Req);
  requirePlan(user, p.id);
  await verifierAvantDeServir(p.id, [b.assetId]);
  if (b.action === "recadrer") return ok({ asset: publicAssetSummary(await recadrerImage(user, p.id, b.assetId, b.cadre)) });
  const a = imageARetoucher(p.id, b.assetId);
  if (b.action === "publicite") return ok(publiciteAvecImage(p, user, a, L("Publicité avec mon image", "Ad with my image"), {}));
  // Double clic : la même tâche, jamais deux.
  const enCours = one<{ id: string }>("SELECT id FROM jobs WHERE project_id = ? AND type = 'image.detourer' AND status IN ('queued','running') AND json_extract(payload,'$.assetId') = ?", p.id, a.id);
  if (enCours) return ok({ jobId: enCours.id });
  return ok({ jobId: enqueue({ userId: user.id, projectId: p.id, type: "image.detourer", label: L("Retrait du fond", "Background removal"), payload: { projectId: p.id, assetId: a.id, costCapMicro: 0 } }).id });
});
