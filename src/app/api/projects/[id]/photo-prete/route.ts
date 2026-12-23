/** Le dossier d'une photo (engagement 2) : le relire, et son clic qui met tout en ligne. Rien ne part vers un réseau d'ici : il l'envoie lui-même. */
import { z } from "zod";
import { HttpError } from "@/lib/auth";
import { body, handle, ok } from "@/lib/http";
import { L } from "@/lib/i18n-server";
import { loadProject } from "@/lib/projects";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { mettreEnLigne, voirLaPhoto } from "@/lib/suivi/photo-prete";

const Schema = z.object({ action: z.literal("en-ligne"), id: z.string().max(60), prix: z.number().min(0).max(100_000_000).optional() }).strict();
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx), b = await body(req, Schema);
  const r = await mettreEnLigne(p.id, user.id, b.id, { prix: b.prix }), dossier = voirLaPhoto(loadProject(p.id), b.id);
  if (!dossier) throw new HttpError(404, L("Ce dossier n'est plus là.", "This item is no longer here."));
  return ok({ dossier, ...r });
});
