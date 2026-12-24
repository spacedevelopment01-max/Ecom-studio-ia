import { z } from "zod";
import { body, handle, ok, safeInternalPath } from "@/lib/http";
import { startSession, HttpError } from "@/lib/auth";
import { requestAdminClaim } from "@/lib/admin-claim";
import { confirmRegistration } from "@/lib/registration";
import { clientIp, rateTake } from "@/lib/rate-limit";
import { accorderLaLangue } from "@/lib/i18n-server";
import { LANG_COOKIE } from "@/lib/i18n";

export const POST = handle(async (req: Request) => {
  const ip = clientIp(req);
  if (ip && !rateTake([{ key: `registration-confirm:${ip}`, max: 20, windowMs: 600000 }])) throw new HttpError(429, "Trop de demandes / Too many requests");
  const b = await body(req, z.object({ token: z.string().max(100), password: z.string().min(8).max(200), fuseau: z.string().max(60).optional() }));
  const { user, next } = await confirmRegistration(b.token, b.password, b.fuseau);
  await startSession(user.id);
  requestAdminClaim(user);
  // Le lien s'ouvre souvent sur un autre appareil (le téléphone) : il prend la langue choisie à l'inscription.
  const langue = accorderLaLangue(req, user.id), res = ok({ ok: true, next: safeInternalPath(next) });
  if (langue) res.cookies.set(LANG_COOKIE, langue, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  return res;
});
