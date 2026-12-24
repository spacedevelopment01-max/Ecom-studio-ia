import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { declarationsDeContrat, marquerTraitee } from "@/lib/contrat-studio";

/** Les résiliations et rétractations reçues en ligne. */
export const GET = handle(async () => { await requireAdmin(); return ok({ declarations: declarationsDeContrat() }); });
export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const b = await body(req, z.object({ id: z.string().max(80), faite: z.boolean().default(true) }));
  marquerTraitee(b.id, b.faite);
  return ok({ declarations: declarationsDeContrat() });
});
