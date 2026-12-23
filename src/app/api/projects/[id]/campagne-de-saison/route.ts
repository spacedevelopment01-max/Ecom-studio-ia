import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { accepter, ajouterUneDate, changerLeJour, noterLeSite, refuser, repondreALOffre, reprendre, retirerLaDate, saisonDuProjet } from "@/lib/saison/campagnes";

const cle = z.string().min(3).max(60);
const Geste = z.discriminatedUnion("geste", [
  z.object({ geste: z.literal("preparer"), cle }).strict(),
  z.object({ geste: z.literal("refuser"), cle }).strict(),
  z.object({ geste: z.literal("reprendre"), cle }).strict(),
  z.object({ geste: z.literal("jour"), cle, publication: z.union([z.literal(1), z.literal(2), z.literal(3)]), jour: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).strict(),
  z.object({ geste: z.literal("offre"), cle, offre: z.string().trim().max(300).nullable() }).strict(),
  z.object({ geste: z.literal("ajouter"), nom: z.string().trim().min(1).max(80), jour: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), chaqueAnnee: z.boolean() }).strict(),
  z.object({ geste: z.literal("retirer"), date: z.string().min(1).max(64) }).strict(),
  z.object({ geste: z.literal("site"), cle, etat: z.enum(["fait", "remis"]).nullable() }).strict(),
]);

/** La campagne de saison du projet : son plan, fait par le code. Rien ici n'appelle une IA, ne coûte, ni ne publie. */
export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { project: p } = await projectFromCtx(ctx);
  return ok({ saison: saisonDuProjet(p) });
});
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { project: p } = await projectFromCtx(ctx), g = await body(req, Geste);
  if (g.geste === "preparer") accepter(p, g.cle);
  else if (g.geste === "refuser") refuser(p, g.cle);
  else if (g.geste === "reprendre") reprendre(p, g.cle);
  else if (g.geste === "jour") changerLeJour(p, g.cle, g.publication, g.jour);
  else if (g.geste === "offre") repondreALOffre(p, g.cle, g.offre);
  else if (g.geste === "ajouter") ajouterUneDate(p, g);
  else if (g.geste === "retirer") retirerLaDate(p, g.date);
  else noterLeSite(p, g.cle, g.etat);
  return ok({ saison: saisonDuProjet(p) });
});
