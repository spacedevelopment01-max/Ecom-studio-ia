import { z } from "zod";
import { HttpError, requireUser } from "@/lib/auth";
import { body, handle, ok } from "@/lib/http";
import { L } from "@/lib/i18n-server";
import { allumerLeBadge } from "@/lib/sites/badge";

export const runtime = "nodejs";

/** Le propriétaire allume ou éteint le badge « Fait avec E-COM STUDIO IA » en bas de son site. */
export const POST = handle(async (req: Request) => {
  const user = await requireUser(), b = await body(req, z.object({ projectId: z.string().min(1).max(64), allume: z.boolean() }).strict());
  if (!allumerLeBadge(user.id, b.projectId, b.allume)) throw new HttpError(404, L("Projet introuvable.", "Project not found."));
  return ok({ allume: b.allume });
});
