import { z } from "zod";
import { handle } from "@/lib/http";
import { HttpError } from "@/lib/auth";
import { projectFromCtx } from "@/lib/route-helpers";
import { packDeRegie } from "@/lib/campaigns/pack";
import { REGIE_IDS } from "@/lib/campaigns/regies";
import { L } from "@/lib/i18n-server";

export const runtime = "nodejs";

/** Le pack d'une régie (créations, textes, mode d'emploi). Gratuit : aucune IA, aucun compte ouvert, aucune dépense. */
export const GET = handle(async (req: Request, ctx: { params: Promise<{ id: string; cid: string }> }) => {
  const { project } = await projectFromCtx(ctx);
  const { cid } = await ctx.params;
  const regie = z.enum(REGIE_IDS).safeParse(new URL(req.url).searchParams.get("regie"));
  if (!regie.success) throw new HttpError(400, L("Choisissez le réseau du pack.", "Choose the pack's network."));
  const { zip, name } = packDeRegie(project, cid, regie.data);
  return new Response(new Uint8Array(zip), { headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name)}` } });
});
