import { z } from "zod";
import { HttpError, requireAdmin } from "@/lib/auth";
import { body, handle, ok } from "@/lib/http";
import { L } from "@/lib/i18n-server";
import { marquerExemple, PHRASE_MAX } from "@/lib/ciel/exemples";

export const runtime = "nodejs";

/** L'administrateur montre un de SES projets comme « Exemple du Studio », avec sa phrase, ou ne le montre plus (phrase vide). */
export const POST = handle(async (req: Request) => {
  const user = await requireAdmin(), b = await body(req, z.object({ projectId: z.string().min(1).max(64), phrase: z.string().trim().max(PHRASE_MAX).nullable() }).strict());
  if (!marquerExemple(user, b.projectId, b.phrase)) throw new HttpError(404, L("Projet introuvable.", "Project not found."));
  return ok({ exemple: b.phrase || null });
});
