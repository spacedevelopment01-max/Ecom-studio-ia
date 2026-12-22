import { z } from "zod";
import { one } from "@/lib/db";
import { L } from "@/lib/i18n-server";
import { body, handle, ok } from "@/lib/http";
import { enqueue } from "@/lib/jobs";
import { SONG_STYLES } from "@/lib/media/song-styles";
import { verifierAvantDeServir } from "@/lib/media/retouche-gratuite";
import { requirePlan } from "@/lib/plan-gates";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { cleDuMontage, imagesDuMontage } from "@/lib/video-v2/montage-photos";

export const runtime = "nodejs";

const Req = z.object({
  images: z.array(z.object({ assetId: z.string().min(1).max(64), titre: z.string().trim().max(60).optional() })).min(2).max(6),
  aspect: z.enum(["9:16", "4:5", "1:1", "16:9"]),
  secondes: z.number().int().min(6).max(30),
  musique: z.enum(SONG_STYLES).nullable(),
  fin: z.string().trim().max(70).optional(),
});

/** Monter une vidéo avec ses images : gratuit, sans aucun appel à l'IA. */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx);
  const demande = await body(req, Req);
  requirePlan(user, p.id);
  await verifierAvantDeServir(p.id, demande.images.map((x) => x.assetId));
  imagesDuMontage(p.id, demande.images.map((x) => x.assetId));
  const cle = cleDuMontage(demande);
  const enCours = one<{ id: string }>("SELECT id FROM jobs WHERE project_id = ? AND type = 'video.montage' AND status IN ('queued','running') AND json_extract(payload,'$.cle') = ?", p.id, cle);
  if (enCours) return ok({ jobId: enCours.id });
  return ok({ jobId: enqueue({ userId: user.id, projectId: p.id, type: "video.montage", label: L("Montage de vos images", "Edit of your images"), payload: { projectId: p.id, cle, demande, costCapMicro: 0 } }).id });
});
