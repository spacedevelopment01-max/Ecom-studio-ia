/** Les messages que SINA a préparés : les relire, dire « c'est envoyé » (ou s'être trompé). Rien ne part d'ici. */
import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { CANAUX, messageEnvoye, messagePasEnvoye, messagesPrets } from "@/lib/suivi/messages";
import { suiviAllume } from "@/lib/suivi/reglages";

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { project: p } = await projectFromCtx(ctx);
  return ok({ messages: messagesPrets(p.id), envoiGeste: suiviAllume("envoiGeste") });
});

const Schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("envoye"), id: z.string().max(40), canal: z.enum(CANAUX), texte: z.string().max(4000).optional() }).strict(),
  z.object({ action: z.literal("pas-envoye"), id: z.string().max(40) }).strict(),
]);
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { project: p } = await projectFromCtx(ctx);
  const b = await body(req, Schema);
  return ok({ message: b.action === "envoye" ? messageEnvoye(p.id, b.id, { canal: b.canal, texte: b.texte }) : messagePasEnvoye(p.id, b.id), envoiGeste: suiviAllume("envoiGeste") });
});
