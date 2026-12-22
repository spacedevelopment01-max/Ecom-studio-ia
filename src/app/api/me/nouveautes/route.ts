import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { marquerNouveauteVue } from "@/lib/ciel/nouveautes-vues";
import { NOUVEAUTES } from "@/lib/ciel/nouveautes";

/** Une nouveauté vue ne revient plus, sur aucun appareil. */
export const POST = handle(async (req: Request) => {
  const u = await requireUser(), { id } = await body(req, z.object({ id: z.string().max(80) }));
  if (NOUVEAUTES.some((n) => n.id === id)) marquerNouveauteVue(u.id, id);
  return ok({});
});
