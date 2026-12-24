import { z } from "zod";
import { annulerLaDemande, confirmerLAdresse, demanderUneAdresse } from "@/lib/adresse-du-compte";
import { HttpError, requireUser } from "@/lib/auth";
import { body, handle, ok } from "@/lib/http";
import { L } from "@/lib/i18n-server";
import { clientIp, LIMITS, rateCount, rateHit, rateTake } from "@/lib/rate-limit";

const trop = () => new HttpError(429, L("Trop de tentatives. Réessayez dans quelques minutes.", "Too many attempts. Please try again in a few minutes."));
/** Demander une nouvelle adresse (compte ouvert, avec son mot de passe). Un mauvais mot de passe compte comme pour le changement de mot de passe. */
export const POST = handle(async (req: Request) => {
  const user = await requireUser(), b = await body(req, z.object({ email: z.string().max(200), password: z.string().max(200) })), essais = `password:user:${user.id}`;
  if (rateCount(essais, LIMITS.passwordChangePerUser.windowMs) >= LIMITS.passwordChangePerUser.max || !rateTake([{ key: `adresse:${user.id}`, ...LIMITS.passwordChangePerUser }])) throw trop();
  try { await demanderUneAdresse(user, b.email, b.password); }
  catch (e) { if (e instanceof HttpError && e.code === "bad_password") rateHit(essais); throw e; }
  return ok({ ok: true });
});
/** « Confirmer », depuis le lien reçu : souvent ouvert sur un autre appareil, sans être connecté. */
export const PUT = handle(async (req: Request) => {
  const ip = clientIp(req);
  if (ip && !rateTake([{ key: `adresse-confirme:${ip}`, max: 20, windowMs: 600_000 }])) throw trop();
  const b = await body(req, z.object({ token: z.string().max(100) }));
  return ok({ email: confirmerLAdresse(b.token) });
});
export const DELETE = handle(async () => { annulerLaDemande((await requireUser()).id); return ok({ ok: true }); });
