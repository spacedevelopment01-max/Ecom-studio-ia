import { cookies } from "next/headers";
import { z } from "zod";
import { startSession } from "@/lib/auth";
import { studioCodespaceUrl } from "@/lib/codespace";
import { browserApproved, browserFingerprint, emptyStudio, initializeStudio, localStudioDatabase, validSetupPasswords } from "@/lib/codespace-access";
import { body, fail, handle, ok } from "@/lib/http";
import { L, setUserLang, uiLang } from "@/lib/i18n-server";
import { mailConfigured } from "@/lib/mail";
import { randomToken } from "@/lib/secrets";
import { ideaCookie, projectIdea, saveIdea } from "@/lib/syna-agent/idee";

const cookieName = "__Host-ecs-first-access";
const request = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("prepare") }),
  z.strictObject({ action: z.literal("create"), clientPassword: z.string().max(72), adminPassword: z.string().max(72), projectIdea: projectIdea.optional() }),
]);

export const POST = handle(async (req: Request) => {
  const origin = studioCodespaceUrl();
  if (!origin || process.env.ADMIN_EMAIL?.trim() || !localStudioDatabase() || mailConfigured()) {
    return fail(404, L("Première connexion indisponible.", "First sign-in unavailable."));
  }
  if (req.headers.get("origin") !== origin || !/^application\/json(?:;|$)/i.test(req.headers.get("content-type") ?? "")) {
    return fail(403, L("Ouvre la page du Studio privé.", "Open the private Studio page."));
  }
  if (!emptyStudio()) return fail(409, L("Accès déjà configurés. Recharge la page pour te connecter.", "Already set up. Reload to sign in."));
  const input = await body(req, request);
  const jar = await cookies();
  const existing = jar.get(cookieName)?.value;
  const token = existing && /^[A-Za-z0-9_-]{43}$/.test(existing) ? existing : null;
  if (input.action === "prepare") {
    const value = token ?? randomToken(32);
    jar.set(cookieName, value, { path: "/", httpOnly: true, secure: true, sameSite: "strict", maxAge: 7200 });
    const fingerprint = browserFingerprint(origin, value);
    return ok({ fingerprint, approved: browserApproved(origin, fingerprint) });
  }
  const fingerprint = token && browserFingerprint(origin, token);
  if (!fingerprint || !browserApproved(origin, fingerprint)) {
    return fail(403, L("Ce navigateur doit être autorisé. Recharge la page.", "Authorize this browser first. Reload the page."));
  }
  if (!validSetupPasswords(input.clientPassword, input.adminPassword)) {
    return fail(400, L("Choisis deux mots de passe différents, de 12 caractères minimum et 72 octets maximum chacun.",
      "Choose two different passwords, each at least 12 characters and at most 72 bytes."));
  }
  const uid = await initializeStudio(input.clientPassword, input.adminPassword, { via: "browser", origin, fingerprint });
  if (!uid) return fail(409, L("L’accès a changé. Recharge la page.", "Access has changed. Reload the page."));
  jar.set(cookieName, "", { path: "/", httpOnly: true, secure: true, sameSite: "strict", maxAge: 0 });
  setUserLang(uid, uiLang());
  saveIdea(uid, input.projectIdea);
  if (input.projectIdea !== undefined) jar.delete(ideaCookie);
  await startSession(uid);
  return ok();
});
