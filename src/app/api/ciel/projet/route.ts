import { HttpError, requireUser } from "@/lib/auth";
import { handle, ok } from "@/lib/http";
import { L } from "@/lib/i18n-server";
import { projetEtLesAutres } from "@/lib/ciel/projet-et-les-autres";

export const runtime = "nodejs";

/** Son projet et les autres : ce qu'il a réglé (le badge de son site, ses partenaires). À son propriétaire seulement. */
export const GET = handle(async (req: Request) => {
  const user = await requireUser(), v = projetEtLesAutres(user, new URL(req.url).searchParams.get("projet") ?? "");
  if (!v) throw new HttpError(404, L("Projet introuvable.", "Project not found."));
  return ok(v);
});
