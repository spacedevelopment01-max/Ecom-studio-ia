/** La fiche de l'entreprise : coordonnées du site et de ses pages légales, lue et corrigée par le client. Gratuit, sans IA. */
import { z } from "zod";
import { handle } from "@/lib/http";
import { HttpError, ownedProject, requireUser } from "@/lib/auth";
import { L } from "@/lib/i18n-server";
import { changerDeFuseau } from "@/lib/fuseau-du-projet";
import { FUSEAU_PAR_DEFAUT, fuseauDeLaListe, fuseauValable } from "@/lib/fuseaux";
import { loadProject, saveServices } from "@/lib/projects";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { ficheLegale } from "@/lib/sites/fiche-legale";
import { hebergeurADemander, hebergeurDuSite } from "@/lib/sites/hebergeur";
import { COMPANY_FIELDS, companyOf, corrigerCompany, NOT_FOR_SERVICES } from "@/lib/syna-agent/activity";

export const runtime = "nodejs";
const cles = COMPANY_FIELDS.map((f) => f.key) as [string, ...string[]];

function fiche(projectId: string) {
  const c = ficheLegale(projectId) as Record<string, unknown>, champs = COMPANY_FIELDS.filter((f) => !(c.services && NOT_FOR_SERVICES.includes(f.key)) && (f.key !== "hebergeur" || !!c.hebergeur || hebergeurADemander(projectId))).map((f) => f.key);
  return { champs, hebergeurDe: hebergeurDuSite(projectId, companyOf(projectId).hebergeur)?.de ?? null, valeurs: Object.fromEntries(champs.map((k) => [k, typeof c[k] === "string" ? c[k] : ""])), adresseDiscrete: companyOf(projectId).addressDiscreet === true, fuseau: fuseauDeLaListe(loadProject(projectId).settings.timezone || FUSEAU_PAR_DEFAUT), services: !!c.services };
}
export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser(), { id } = await ctx.params;
  ownedProject(user, id);
  return Response.json(fiche(id), { headers: { "Cache-Control": "private, no-store" } });
});

const CORPS = z.object({ valeurs: z.record(z.string(), z.string().max(600)), adresseDiscrete: z.boolean().optional(), fuseau: z.string().max(60).optional() });
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { project } = await projectFromCtx(ctx), lu = CORPS.safeParse(await req.json().catch(() => null));
  if (!lu.success) throw new HttpError(400, L("Une de vos réponses est trop longue (600 signes au plus).", "One of your answers is too long (600 characters at most)."));
  const v = Object.fromEntries(Object.entries(lu.data.valeurs).filter(([k]) => cles.includes(k)).map(([k, x]) => [k, x.trim()])) as Record<string, string>;
  if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email)) throw new HttpError(422, L("Cette adresse e-mail n'est pas valable.", "This email address isn't valid."), "email");
  if (v.phone && v.phone.replace(/\D/g, "").length < 8) throw new HttpError(422, L("Ce numéro de téléphone est trop court.", "This phone number is too short."), "phone");
  if (v.siret && ![9, 14].includes(v.siret.replace(/\D/g, "").length)) throw new HttpError(422, L("Un SIRET compte 14 chiffres (ou 9 pour le SIREN).", "A SIRET has 14 digits (or 9 for the SIREN)."), "siret");
  if (lu.data.fuseau !== undefined && !fuseauValable(lu.data.fuseau)) throw new HttpError(422, L("Cette heure n'est pas connue : choisissez votre région dans la liste.", "This time isn't known: choose your region from the list."), "fuseau");
  corrigerCompany(project.id, { ...v, ...(lu.data.adresseDiscrete === undefined ? {} : { addressDiscreet: lu.data.adresseDiscrete }) });
  if (lu.data.fuseau) changerDeFuseau(project.id, lu.data.fuseau);
  // Un site de services lit aussi ces coordonnées dans le profil de l'activité : une seule vérité, changée partout. Sauf l'adresse qu'il ne veut que dans
  // ses mentions légales : elle ne remplace pas celle où il reçoit ses clients.
  const p = loadProject(project.id), aPart = companyOf(project.id).addressDiscreet === true;
  if (p.business === "services" && p.services) saveServices(project.id, { ...p.services, ...Object.fromEntries((["phone", "email", "address"] as const).filter((k) => v[k] !== undefined && !(k === "address" && aPart)).map((k) => [k, v[k]])) });
  return Response.json(fiche(project.id));
});
