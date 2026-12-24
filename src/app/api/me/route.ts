import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { adresseEnAttente, changerDeNom } from "@/lib/adresse-du-compte";

export const GET = handle(async () => {
  const u = await requireUser();
  return ok({ user: { id: u.id, email: u.email, name: u.name, role: u.role, timezone: u.timezone, emailEnAttente: adresseEnAttente(u.id) } });
});
/** Corriger son nom (Mon compte). */
export const PATCH = handle(async (req: Request) => {
  const u = await requireUser(), b = await body(req, z.object({ name: z.string().max(120) }));
  return ok({ name: changerDeNom(u, b.name) });
});
