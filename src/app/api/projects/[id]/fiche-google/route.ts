/** Sa fiche Google (engagement 4) : ce qu'il a à coller, ce qui a changé, ses publications et ses avis. Gratuit, sans aucun branchement ni IA. */
import { z } from "zod";
import { HttpError } from "@/lib/auth";
import { body, handle, ok } from "@/lib/http";
import { L } from "@/lib/i18n-server";
import { requirePlan } from "@/lib/plan-gates";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { avisInterdits } from "@/lib/suivi/avis-interdits";
import { changerAvis, garderAvis, guideFicheGoogle } from "@/lib/suivi/fiche-google";
import { ecrireDescription, maFicheGoogle, noterColle, noterPubliee, type VueFicheGoogle } from "@/lib/suivi/ma-fiche-google";
import { suiviAllume } from "@/lib/suivi/reglages";

export const runtime = "nodejs";

const vue = (p: Parameters<typeof maFicheGoogle>[0]): VueFicheGoogle => ({ ouvert: true, ...maFicheGoogle(p), guide: guideFicheGoogle(true, !!avisInterdits(p.id)) });
export const GET = handle(async (_req: Request, ctx: Ctx) => { const { project: p } = await projectFromCtx(ctx); return ok(suiviAllume("ficheGoogle") ? vue(p) : { ouvert: false }); });

const cle = z.string().min(1).max(80);
const Req = z.discriminatedUnion("action", [
  z.object({ action: z.literal("colle"), cles: z.array(cle).min(1).max(30) }),
  z.object({ action: z.literal("description"), texte: z.string().max(3000) }),
  z.object({ action: z.literal("publiee"), ref: cle, faite: z.boolean() }),
  z.object({ action: z.literal("avis"), auteur: z.string().trim().min(1).max(80), note: z.number().int().min(1).max(5).nullable(), texte: z.string().trim().min(1).max(4000) }),
  z.object({ action: z.literal("reponse"), id: cle, reponse: z.string().trim().max(4000) }),
  z.object({ action: z.literal("repondu"), id: cle, fait: z.boolean() }),
  z.object({ action: z.literal("retirer_avis"), id: cle }),
]);
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx), b = await body(req, Req);
  requirePlan(user, p.id);
  if (!suiviAllume("ficheGoogle")) throw new HttpError(409, L("La fiche Google est fermée dans les réglages du Studio.", "The Google profile is turned off in the Studio settings."));
  if (b.action === "colle") noterColle(p, b.cles);
  else if (b.action === "description") ecrireDescription(p, b.texte);
  else if (b.action === "publiee") noterPubliee(p, b.ref, b.faite);
  else if (b.action === "avis") garderAvis(p.id, { auteur: b.auteur, texte: b.texte, note: b.note });
  else if (b.action === "reponse") changerAvis(p.id, b.id, { reponse: b.reponse });
  else if (b.action === "repondu") changerAvis(p.id, b.id, { repondu: b.fait });
  else changerAvis(p.id, b.id, { supprimer: true });
  return ok(vue(p));
});
