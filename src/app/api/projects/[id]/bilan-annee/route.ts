/** Le bilan de l'année d'un projet (suivi/bilan-annee.ts) : ?annee=2 pour la deuxième. Avant le premier anniversaire, la date où il arrivera. */
import { handle, ok } from "@/lib/http";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { anniversaire } from "@/lib/ciel/vie";
import { bilanDeLAnnee } from "@/lib/suivi/bilan-annee";

export const runtime = "nodejs";

export const GET = handle(async (req: Request, ctx: Ctx) => {
  const { project: p } = await projectFromCtx(ctx), { annees, prochain } = anniversaire(p.row.created_at);
  const annee = Math.min(annees, Math.max(1, Math.trunc(Number(new URL(req.url).searchParams.get("annee"))) || annees));
  return ok({ annees, prochain, bilan: await bilanDeLAnnee(p, annee) });
});
