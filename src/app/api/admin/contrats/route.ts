import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { declarationsDeContrat, marquerTraitee } from "@/lib/contrat-studio";

/** Les résiliations et rétractations reçues en ligne. */
export const GET = handle(async () => { await requireAdmin(); return ok({ declarations: declarationsDeContrat() }); });
export const POST = handle(async (req: Request) => {
  await requireAdmin();
  marquerTraitee((await body(req, z.object({ id: z.string().max(80) }))).id);
  return ok({ declarations: declarationsDeContrat() });
});
