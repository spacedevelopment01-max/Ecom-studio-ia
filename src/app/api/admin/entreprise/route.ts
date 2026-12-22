/** L'entreprise qui tient le Studio : ce que ses pages légales écrivent. Réservé à l'administration, gratuit. */
import { z } from "zod";
import { HttpError, requireAdmin } from "@/lib/auth";
import { body, handle, ok } from "@/lib/http";
import { L } from "@/lib/i18n-server";
import { CHAMPS_DU_STUDIO, enregistrerEntreprise, entrepriseDuStudio, manquesDuStudio } from "@/lib/legal-studio";

const etat = () => { const valeurs = entrepriseDuStudio(); return { valeurs, manques: manquesDuStudio(valeurs) }; };
export const GET = handle(async () => { await requireAdmin(); return ok(etat()); });
export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const { valeurs: v } = await body(req, z.object({ valeurs: z.object(Object.fromEntries(CHAMPS_DU_STUDIO.map((k) => [k, z.string().max(600).optional()])) as Record<(typeof CHAMPS_DU_STUDIO)[number], z.ZodOptional<z.ZodString>>).strict() }));
  if (v.email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email.trim())) throw new HttpError(422, L("Cette adresse e-mail n'est pas valable.", "This email address isn't valid."), "email");
  if (v.phone?.trim() && v.phone.replace(/\D/g, "").length < 8) throw new HttpError(422, L("Ce numéro de téléphone est trop court.", "This phone number is too short."), "phone");
  enregistrerEntreprise(v);
  return ok(etat());
});
