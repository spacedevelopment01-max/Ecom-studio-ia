import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { adresseEnAttente, changerDeNom } from "@/lib/adresse-du-compte";
import { emailsReguliers, reglerLesEmails } from "@/lib/emails-reguliers";

export const GET = handle(async () => {
  const u = await requireUser();
  return ok({ user: { id: u.id, email: u.email, name: u.name, role: u.role, timezone: u.timezone, emailEnAttente: adresseEnAttente(u.id), emails: emailsReguliers(u.id) } });
});
/** Corriger son nom, ou choisir les e-mails réguliers qu'il reçoit (Mon compte). */
export const PATCH = handle(async (req: Request) => {
  const u = await requireUser(), b = await body(req, z.union([z.object({ emails: z.object({ matin: z.boolean().optional(), mois: z.boolean().optional() }) }), z.object({ name: z.string().max(120) })]));
  return "emails" in b ? ok({ emails: reglerLesEmails(u.id, b.emails) }) : ok({ name: changerDeNom(u, b.name) });
});
