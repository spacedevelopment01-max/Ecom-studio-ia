/**
 * Le carnet au quotidien : l'histoire d'une personne, à qui écrire maintenant, le lien où l'on laisse un avis, « Ne plus contacter ». Rien ne part
 * d'ici : un message préparé s'envoie depuis sa propre messagerie. Noter un refus reste possible sans abonnement : c'est le droit de la personne.
 */
import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { HttpError } from "@/lib/auth";
import { L } from "@/lib/i18n-server";
import { requirePlan } from "@/lib/plan-gates";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { ecarter, garderLeLienDAvis, leverLeRefus, marquerAvisRecu, nePlusEcarter, refuse } from "@/lib/suivi/carnet";
import { histoireParId } from "@/lib/suivi/histoire";
import { avisPasEnvoye } from "@/lib/suivi/messages";
import { aQuiEcrire, preparerLeMot } from "@/lib/suivi/mots-prets";
import { suiviAllume } from "@/lib/suivi/reglages";

const introuvable = (): never => { throw new HttpError(404, L("Cette personne n'est plus dans le carnet.", "This person is no longer in the contacts.")); };
const vue = (id: string) => ({ ...aQuiEcrire(id), envoiGeste: suiviAllume("envoiGeste") });

export const GET = handle(async (req: Request, ctx: Ctx) => {
  const { project: p } = await projectFromCtx(ctx), client = new URL(req.url).searchParams.get("client");
  return ok(client ? { histoire: histoireParId(p.id, client) ?? introuvable() } : vue(p.id));
});

const client = z.string().min(1).max(80), quoi = z.enum(["avis", "relance"]);
const Schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("lien"), lien: z.string().max(600) }).strict(),
  z.object({ action: z.literal("avis-recu"), client, recu: z.boolean() }).strict(),
  z.object({ action: z.literal("avis-pas-envoye"), client }).strict(),
  z.object({ action: z.literal("contact"), client, refuse: z.boolean() }).strict(),
  z.object({ action: z.literal("laisser"), client, quoi, laisse: z.boolean() }).strict(),
  z.object({ action: z.literal("preparer"), client, quoi }).strict(),
]);
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { user, project: p } = await projectFromCtx(ctx), b = await body(req, Schema);
  if (b.action === "lien" || b.action === "preparer") requirePlan(user, p.id);
  if (b.action === "lien") garderLeLienDAvis(p.id, b.lien);
  if (b.action === "avis-recu" && !marquerAvisRecu(p.id, b.client, b.recu)) introuvable();
  if (b.action === "contact" && !(b.refuse ? refuse(p.id, b.client) : leverLeRefus(p.id, b.client))) introuvable();
  if (b.action === "avis-pas-envoye" && !avisPasEnvoye(p.id, b.client)) introuvable();
  if (b.action === "laisser") (b.laisse ? ecarter : nePlusEcarter)(p.id, b.client, b.quoi);
  const message = b.action === "preparer" ? preparerLeMot(p.id, b.client, b.quoi) : null;
  return ok({ ...vue(p.id), message });
});
