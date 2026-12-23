/** Les messages prêts : les relire, dire « c'est envoyé » (ou s'être trompé), noter la réponse envoyée à une demande. Rien ne part d'ici. */
import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { CANAUX, messageEnvoye, messagePasEnvoye, messagesPrets, noterLaReponse } from "@/lib/suivi/messages";
import { suiviAllume } from "@/lib/suivi/reglages";

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { project: p } = await projectFromCtx(ctx);
  return ok({ messages: messagesPrets(p.id), envoiGeste: suiviAllume("envoiGeste") });
});

const Schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("envoye"), id: z.string().max(40), canal: z.enum(CANAUX), texte: z.string().max(4000).optional() }).strict(),
  z.object({ action: z.literal("pas-envoye"), id: z.string().max(40) }).strict(),
  z.object({ action: z.literal("repondre"), demande: z.string().max(40), objet: z.string().trim().min(1).max(160), texte: z.string().trim().min(1).max(4000), canal: z.enum(CANAUX) }).strict(),
]);
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { project: p } = await projectFromCtx(ctx);
  const b = await body(req, Schema);
  const message = b.action === "envoye" ? messageEnvoye(p.id, b.id, { canal: b.canal, texte: b.texte }) : b.action === "repondre" ? noterLaReponse(p.id, b) : messagePasEnvoye(p.id, b.id);
  return ok({ message, envoiGeste: suiviAllume("envoiGeste") });
});
