import { timingSafeEqual } from "node:crypto";
import { SESSION_COOKIE } from "./auth";
import { hmac, randomToken } from "./secrets";

// Le relais privé peut remplacer Origin. La preuve lie la page à cette installation et à
// la session en cours. Elle ne contient pas le cookie et ne donne aucun droit de connexion.
function signature(origin: string, session: string | undefined, challenge: string) {
  return hmac(JSON.stringify(["studio-codespace-request-v1", origin, session ?? "", challenge]));
}

export function codespaceProof(origin: string, session?: string) {
  const challenge = Date.now() + "." + randomToken(16);
  return challenge + "." + signature(origin, session, challenge);
}

export function validCodespaceRequest(req: Request, origin: string) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  const proof = req.headers.get("x-ecs-codespace") ?? "";
  if (!/^\d{13}\.[A-Za-z0-9_-]{22}\.[a-f0-9]{64}$/.test(proof)) return false;
  const [stamp, nonce, mac] = proof.split(".");
  const age = Date.now() - Number(stamp);
  if (age < 0 || age >= 24 * 3600_000) return false;
  const prefix = SESSION_COOKIE + "=";
  const session = req.headers.get("cookie")?.split(";").map(c => c.trim()).find(c => c.startsWith(prefix))?.slice(prefix.length);
  const expected = signature(origin, session, stamp + "." + nonce);
  return timingSafeEqual(Buffer.from(mac), Buffer.from(expected));
}
