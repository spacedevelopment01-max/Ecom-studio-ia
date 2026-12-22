import { raisonPourLeClient } from "@/lib/ai/phrase-pour-le-client";
import {stableHash} from "@/lib/brain/hash";
import { publicationReadiness } from "@/lib/social-v2/ai-post";
import { z } from "zod";
import { HttpError } from "@/lib/auth";
import { body, handle, ok } from "@/lib/http";
import { one } from "@/lib/db";
import { enqueue } from "@/lib/jobs";
import { L } from "@/lib/i18n-server";
import { aiActiveFor } from "@/lib/ai/access";
import { assetMeta, getAsset } from "@/lib/library";
import { aiPostCapMicro } from "@/lib/engine/ai-post-image";
import { aiPostProbableMicro } from "@/lib/ai/estimate";
import { budgetPctOf } from "@/lib/ai/budget-pct";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { isAiImage, redoRequest, reformatAiImage } from "@/lib/media/ai-image-variants";

export const runtime = "nodejs";

type ImgCtx = { params: Promise<{ id: string; assetId: string }> };

/**
 * Publication ou publicité faite par l'IA : autre format gratuit (studio) ou nouvelle version par l'IA (autre
 * format recomposé et/ou modification demandée), payante, prix accepté avant, jamais sans IA active.
 */
export const POST = handle(async (req: Request, ctx: ImgCtx) => {
  const { user, project: p } = await projectFromCtx(ctx as unknown as Ctx);
  const { assetId } = await ctx.params;
  const a = getAsset(assetId);
  if (!a || a.project_id !== p.id || a.deleted_at || a.kind !== "image" || !isAiImage(assetMeta(a))) throw new HttpError(404, L("Visuel introuvable.", "Visual not found."));
  const b = await body(
    req,
    z.object({
      operationId:z.string().min(8).max(100).optional(),
      action: z.enum(["reformat", "quote", "redo"]),
      aspect: z.enum(["1:1", "4:5", "2:3", "3:2", "9:16", "16:9", "1.91:1", "3:1", "4:1"]),
      instruction: z.string().max(400).optional(),
      approvedEstimateMicro: z.number().int().min(0).nullable().optional(),
    }),
  );
  if (b.action === "reformat") {
    const copy = await reformatAiImage(p.id, a.id, b.aspect);
    if (!copy) throw new HttpError(400, L("Ce visuel ne peut pas changer de format.", "This visual cannot change format."));
    return ok({ assetId: copy.id, url: `/api/files/${copy.id}` });
  }
  // Ancien accord numérique : aucun devis signé ne fige encore source, demande et reprises.
  const reason=L("Refaire l’image entière n’est pas encore possible ici : son devis n’est pas prêt. L’aperçu gratuit reste disponible ; pour une nouvelle image, demandez-la à SINA.","Redoing the whole image isn’t possible here yet. The free preview is still available; for a new image, ask SINA.");
  if(['quote'].includes(b.action))return ok({ai:false,estimateMicro:0,pct:0,reason,consentBlocked:true});
  if(['redo'].includes(b.action))throw new HttpError(409,reason,'image_edit_complex_consent_unavailable');
  // Devis au coût probable (un essai), dit en % du budget IA ; le plafond de la tâche permet les reprises.
  const estimateMicro = aiPostProbableMicro();
  const readiness=await publicationReadiness(p,1);
  const ai = aiActiveFor(p.userId, p.id) && readiness.ready;
  if (b.action === "quote") return ok({ ai, ...readiness, reason: raisonPourLeClient(readiness.reason, user), estimateMicro, pct: budgetPctOf(p.userId, estimateMicro, p.id) });
  if (!ai) throw new HttpError(402, L("L'IA n'est pas active pour ce projet (pas d'abonnement, budget IA épuisé ou fournisseur désactivé).", "AI isn't active for this project (no subscription, AI budget used up or provider disabled)."));
  if (b.approvedEstimateMicro == null || b.approvedEstimateMicro < estimateMicro) throw new HttpError(409, L("Prix à accepter avant de lancer (il a pu changer) : vérifiez-le puis relancez.", "Price to accept before starting (it may have changed): check it and start again."));
  if (one("SELECT 1 FROM jobs WHERE project_id = ? AND type = 'image.ai_post' AND status IN ('queued','running','paused')", p.id)) throw new HttpError(409, L("Un visuel IA est déjà en préparation.", "An AI visual is already being prepared."));
  const meta = assetMeta<Record<string, any>>(a);
  const request = redoRequest(meta, { aspect: b.aspect, instruction: b.instruction });
  const job = enqueue({ userId: user.id, projectId: p.id, type: "image.ai_post", idempotencyKey:b.operationId?`ad-redo:${p.id}:${a.id}:${b.operationId}:${stableHash("redo-intent",{aspect:b.aspect,instruction:b.instruction})}`:undefined, label: meta.aiAd ? L("Publicité IA : nouvelle version", "AI ad: new version") : L("Publication IA : nouvelle version", "AI post: new version"), payload: { projectId: p.id, costCapMicro: aiPostCapMicro(), request: {...request,sourceAssetId:a.id} } });
  return ok({ jobId: job.id, estimateMicro });
});
