import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { HttpError, requireAdmin } from "@/lib/auth";
import { L } from "@/lib/i18n-server";
import { fonctionsDuStudio, reglerFonction } from "@/lib/fonctions-studio";

/** Les fonctions du Studio et leur état. La lecture n'écrit rien. */
export const GET = handle(async () => {
  await requireAdmin();
  return ok({ fonctions: fonctionsDuStudio() });
});

/** Allumer ou éteindre une fonction, pour tous les clients. */
export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const b = await body(req, z.object({ cle: z.string().max(60), allumer: z.boolean() }));
  if (!reglerFonction(b.cle, b.allumer)) throw new HttpError(400, L("Cette fonction ne se règle pas ici.", "This feature can't be changed here."));
  return ok({ fonctions: fonctionsDuStudio() });
});
