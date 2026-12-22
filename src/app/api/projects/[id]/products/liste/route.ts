/** La liste des produits : la sortir (tableur), la rentrer (essai puis enregistrement), changer plusieurs prix d'un coup. */
import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { currentTheme } from "@/lib/projects";
import { seedFromTheme } from "@/lib/products/catalog";
import { changerLesPrix, essayerListe, exporterListe, rentrerListe } from "@/lib/products/liste";

export const runtime = "nodejs";

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { project: p } = await projectFromCtx(ctx);
  seedFromTheme(p.id, currentTheme(p.id)?.spec);
  return new Response(exporterListe(p.id), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="mes-produits.csv"', "cache-control": "no-store" } });
});

const prix = z.number().int().min(0).max(100_000_000);
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { project: p } = await projectFromCtx(ctx);
  const b = await body(req, z.discriminatedUnion("action", [
    z.object({ action: z.literal("essai"), texte: z.string().max(4_000_000) }),
    z.object({ action: z.literal("rentrer"), texte: z.string().max(4_000_000) }),
    z.object({ action: z.literal("prix"), liste: z.array(z.object({ id: z.string().max(40), version: z.number().int(), prix, variantes: z.array(z.object({ id: z.string().max(40), prix })).max(500).optional() })).min(1).max(500) }),
  ]));
  if (b.action === "essai") return ok(essayerListe(p.id, b.texte));
  if (b.action === "rentrer") return ok(rentrerListe(p.id, b.texte));
  return ok({ changes: changerLesPrix(p.id, b.liste) });
});
