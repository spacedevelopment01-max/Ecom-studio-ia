/** Le client modifie lui-même son site monté par SINA (edition.ts) : lire un élément, un geste, ce qui manque, préparer la mise en ligne. */
import { z } from "zod";
import { handle } from "@/lib/http";
import { HttpError, ownedProject, requireUser } from "@/lib/auth";
import { L } from "@/lib/i18n-server";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { avantLaMiseEnLigne, CHEMIN, decrire, etatDuSite, GESTE, modifierSonSite, sectionsAjoutables } from "@/lib/syna-agent/custom-theme/edition";
import { ceSiteMeVa } from "@/lib/syna-agent/site-delivery";
import { siteDuClient } from "@/lib/syna-agent/custom-theme/site-du-client";
import { siteVuEnLigne } from "@/lib/sites/a-jour";

export const runtime = "nodejs";
const sansCache = { headers: { "Cache-Control": "private, no-store" } };

export const GET = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser(), { id } = await ctx.params;
  ownedProject(user, id);
  const quoi = new URL(req.url).searchParams.get("quoi");
  if (quoi === "sections") return Response.json({ sections: sectionsAjoutables(id) }, sansCache);
  if (quoi === "manques") return Response.json(avantLaMiseEnLigne(id), sansCache);
  const etat = etatDuSite(id);
  return Response.json(etat && { ...etat, enLigne: etat.services ? siteVuEnLigne(id) : null }, sansCache);
});

const LIRE = z.object({ action: z.literal("lire"), uid: z.string().regex(/^s[0-9a-f]{8}$/), path: z.string().regex(CHEMIN).nullish(), tag: z.string().max(20).nullish(), text: z.string().max(400).nullish(), src: z.string().max(4000).nullish() });
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { user, project } = await projectFromCtx(ctx);
  const b = (await req.json().catch(() => ({}))) as { action?: string; rev?: unknown };
  const rev = typeof b.rev === "number" ? b.rev : -1;
  if (b.action === "lire") {
    const v = LIRE.parse(b), t = siteDuClient(project.id);
    if (!t) throw new HttpError(404, L("Aucun site à modifier pour l'instant.", "No site to edit yet."));
    return Response.json(decrire(project.id, t, v.uid, v), sansCache);
  }
  if (b.action === "preparer") return Response.json(ceSiteMeVa(project.id, user.id, rev), sansCache);
  const g = GESTE.safeParse(b);
  if (!g.success) throw new HttpError(400, L("Ce changement n'est pas valable. Vérifiez ce que vous avez écrit.", "This change isn't valid. Check what you typed."));
  return Response.json(modifierSonSite(project.id, g.data, rev), sansCache);
});
