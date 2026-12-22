import { handle, ok } from "@/lib/http";
import { HttpError } from "@/lib/auth";
import { L } from "@/lib/i18n-server";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { sitesDomain } from "@/lib/sites/host-match";
import { mettreLeSiteEnLigne, siteEnLigneAJour } from "@/lib/sites/a-jour";

export const runtime = "nodejs";

/** Le site en ligne dit-il encore vrai ? Lu par les onglets où il change une information (Carte, Biens, Activité, Rendez-vous…). */
export const GET = handle(async (_req: Request, ctx: Ctx) => ok(siteEnLigneAJour((await projectFromCtx(ctx)).project.id)));

/** D'un geste, depuis l'onglet où il vient de changer quelque chose. Seulement pour un site déjà en ligne : la première mise en ligne se fait dans l'onglet Site. */
export const POST = handle(async (_req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx);
  if (!sitesDomain() || !siteEnLigneAJour(p.id).enLigne) throw new HttpError(409, L("Votre site n'est pas encore en ligne : mettez-le en ligne depuis l'onglet Site.", "Your site isn't live yet: put it online from the Website tab."), "site_pas_en_ligne");
  const manque = await mettreLeSiteEnLigne(p.id, user.id);
  return ok({ ...siteEnLigneAJour(p.id), manque });
});
