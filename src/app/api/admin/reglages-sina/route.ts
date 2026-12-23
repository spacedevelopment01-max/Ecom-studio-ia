import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { HttpError, requireAdmin } from "@/lib/auth";
import { L } from "@/lib/i18n-server";
import { CHAMPS, reglagesDeSina, reglerSina, revenirAuReglageDuStudio } from "@/lib/reglages-sina";

/** Les réglages de SINA et leur valeur d'aujourd'hui. La lecture n'écrit rien. */
export const GET = handle(async () => {
  await requireAdmin();
  return ok({ reglages: reglagesDeSina() });
});

/** Changer un réglage pour tous les clients, ou revenir à celui du Studio. */
export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const b = await body(req, z.union([
    z.object({ id: z.string().max(40), champ: z.enum(CHAMPS), valeur: z.string().max(80) }).strict(),
    z.object({ id: z.string().max(40), revenir: z.literal(true) }).strict(),
  ]));
  const refus = "revenir" in b ? (revenirAuReglageDuStudio(b.id) ? null : "inconnu") : reglerSina(b.id, b.champ, b.valeur);
  if (refus === "inconnu") throw new HttpError(400, L("Ce choix n'existe pas ici : rien n'a changé.", "This choice doesn't exist here: nothing changed."));
  if (refus) throw new HttpError(409, L(`Ce modèle ne répondrait pas aujourd'hui (${refus.ferme}) : rien n'a changé.`, `This model wouldn't answer today (${refus.ferme}): nothing changed.`));
  return ok({ reglages: reglagesDeSina() });
});
