import { z } from "zod";
import { cookies } from "next/headers";
import { ideaCookie, projectIdea, saveIdea } from "@/lib/syna-agent/idee";
import { startSession, verifyLogin } from "@/lib/auth";
import { requestAdminClaim } from "@/lib/admin-claim";
import { body, fail, handle, ok } from "@/lib/http";
import { accorderLaLangue, L } from "@/lib/i18n-server";
import { LANG_COOKIE } from "@/lib/i18n";
import { clientIp, LIMITS, rateClear, rateTake } from "@/lib/rate-limit";

export const POST = handle(async (req: Request) => {
  const b = await body(req, z.object({ projectIdea: projectIdea.optional(), email: z.string().max(200), password: z.string().max(1024) }));
  // Même normalisation que verifyLogin : des espaces ou des majuscules ne remettent pas le compteur à zéro.
  const emailKey = `login:email:${b.email.trim().toLowerCase()}`;
  const ip = clientIp(req);
  const ipKey = ip ? `login:ip:${ip}` : null;
  if (!rateTake([{ key: emailKey, ...LIMITS.loginPerEmail }, ...(ipKey ? [{ key: ipKey, ...LIMITS.loginPerIp }] : [])])) {
    return fail(429, L("Trop de tentatives. Réessayez dans quelques minutes.", "Too many attempts. Please try again in a few minutes."));
  }
  const u = await verifyLogin(b.email, b.password);
  if (!u) {
    return fail(401, L("Adresse e-mail ou mot de passe incorrect.", "Incorrect email address or password."));
  }
  rateClear(emailKey);
  // La langue du compte sert aussi aux tâches de fond, aux notifications et aux e-mails.
  const langue = accorderLaLangue(req, u.id);
  await startSession(u.id);
  saveIdea(u.id, b.projectIdea);
  requestAdminClaim(u);
  if (b.projectIdea !== undefined) (await cookies()).delete(ideaCookie);
  const res = ok({ user: { id: u.id, email: u.email, role: u.role } });
  if (langue) res.cookies.set(LANG_COOKIE, langue, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  return res;
});
