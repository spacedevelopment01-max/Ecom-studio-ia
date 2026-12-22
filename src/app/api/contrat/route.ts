import { z } from "zod";
import { body, fail, handle, ok } from "@/lib/http";
import { currentUser, HttpError } from "@/lib/auth";
import { L } from "@/lib/i18n-server";
import { clientIp, rateTake } from "@/lib/rate-limit";
import { confirmerDeclaration, declarationInvalide } from "@/lib/contrat-studio";

/** Résilier ou renoncer, sans avoir à se connecter. La déclaration est toujours gardée et datée. */
export const POST = handle(async (req: Request) => {
  const d = await body(req, z.object({ genre: z.enum(["resiliation", "retractation"]), nom: z.string().max(200), email: z.string().max(200), contrat: z.string().max(300), projectId: z.string().max(80).nullish() }));
  const err = declarationInvalide(d);
  if (err) throw new HttpError(400, err);
  if (!rateTake([{ key: `contrat:${clientIp(req) ?? "?"}`, max: 10, windowMs: 3600_000 }])) return fail(429, L("Trop d'envois : réessayez dans une heure, ou écrivez-nous.", "Too many submissions: try again in an hour, or write to us."));
  return ok(await confirmerDeclaration(d, await currentUser()));
});
