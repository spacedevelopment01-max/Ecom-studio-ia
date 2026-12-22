import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SESSION_COOKIE, userFromToken } from "@/lib/auth";
import { codespaceProof } from "@/lib/codespace-request";
import { setupFormProof } from "@/lib/codespace-access";
import { id, now, one, run } from "@/lib/db";
import { assertMutationOrigin } from "@/lib/http";
import { studioFetch } from "@/lib/studio-fetch";
import { POST as check } from "@/app/api/auth/liaison/route";
import { POST as login } from "@/app/api/auth/login/route";
import bcrypt from "bcryptjs";

const origin = "https://atelier-prive-3000.app.github.dev";
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => ({ value: jar.get(name) }),
    set: (name: string, value: string) => jar.set(name, value),
    delete: (name: string) => jar.delete(name),
  }),
}));

function post(proof: string, extra: Record<string, string> = {}, payload?: object) {
  const token = jar.get(SESSION_COOKIE);
  const headers = new Headers({ origin: "https://localhost:3000", "content-type": "application/json",
    "sec-fetch-site": "same-origin", "x-ecs-codespace": proof, ...extra });
  if (token) headers.set("cookie", "ecs-lang=fr; " + SESSION_COOKIE + "=" + token + "; autre=1");
  return new Request("http://127.0.0.1:3000/api/auth/" + (payload ? "login" : "liaison"), {
    method: "POST", headers, body: JSON.stringify(payload ?? {}),
  });
}

beforeEach(() => {
  vi.stubEnv("CODESPACES","true").stubEnv("CODESPACE_NAME","atelier-prive").stubEnv("STUDIO_CIEL_CODESPACE", origin);
  vi.stubEnv("ADMIN_EMAIL", "");
  jar.clear();
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("accepte la page privée servie via le relais et ne crée aucune session de contrôle", async () => {
  const proof = codespaceProof(origin);
  expect((await check(post(proof))).status).toBe(200);
  expect((await check(post(proof, { origin: "null", "sec-fetch-site": "" }))).status).toBe(200);
  expect((await check(post(proof, { origin: "http://localhost:3000" }))).status).toBe(200);
  expect(one("SELECT 1 FROM sessions")).toBeUndefined();
  expect(jar.size).toBe(0);
});

it("refuse les requêtes sans preuve valide, les autres installations, les sites tiers et le rejeu hors délai", async () => {
  const proof = codespaceProof(origin);
  for (const bad of ["", proof + "1", codespaceProof(origin + ".example.org"), setupFormProof(origin), codespaceProof(origin, "autre")]) {
    expect(() => assertMutationOrigin(post(bad, { "x-forwarded-host": new URL(origin).host }))).toThrow();
  }
  for (const site of ["cross-site", "same-site"]) {
    for (const from of ["null", "", origin, "https://ailleurs.example"]) {
      expect(() => assertMutationOrigin(post(proof, { "sec-fetch-site": site, origin: from }))).toThrow();
    }
  }
  vi.stubEnv("CODESPACES","false");
  expect(() => assertMutationOrigin(post(proof))).toThrow();
  expect((await check(post(proof, { origin: "http://127.0.0.1:3000" }))).status).toBe(404);
  vi.stubEnv("CODESPACES","true");
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + 86400_001);
  expect((await check(post(proof))).status).toBe(403);
});

it("passe de client à admin uniquement avec le bon mot de passe et lie chaque preuve à sa session", async () => {
  const password = "fictif-relais-admin";
  for (const role of ["client", "admin"]) {
    const hash = await bcrypt.hash(role === "admin" ? password : "fictif-relais-client", 4);
    run("INSERT INTO users (id,email,name,password_hash,role,created_at) VALUES (?,?,?,?,?,?)", id(), role+"@studio.test", role, hash, role, now());
  }
  const access = (proof: string, email: string, password: string) => login(post(proof, {}, {email, password}));
  const anon = codespaceProof(origin);
  expect((await access("", "admin@studio.test", password)).status).toBe(403);
  expect((await access(anon, "client@studio.test", "fictif-relais-client")).status).toBe(200);
  const previous = jar.get(SESSION_COOKIE);
  expect(userFromToken(previous)?.role).toBe("client");
  expect((await access(anon, "admin@studio.test", password)).status).toBe(403);
  const proof = codespaceProof(origin, previous);
  expect((await access(proof, "admin@studio.test", "fictif-erreur")).status).toBe(401);
  expect(userFromToken(jar.get(SESSION_COOKIE))?.role).toBe("client");
  expect((await access(proof, "admin@studio.test", password)).status).toBe(200);
  expect(userFromToken(previous)).toBeNull();
  expect(userFromToken(jar.get(SESSION_COOKIE))?.role).toBe("admin");
  expect((await check(post(proof))).status).toBe(403);
  expect((await check(post(codespaceProof(origin, jar.get(SESSION_COOKIE))))).status).toBe(200);
});

it("réserve la preuve du navigateur aux écritures du Studio configuré et conserve les autres en-têtes", async () => {
  const meta = { content: "preuve-test", dataset: { origin } };
  vi.stubGlobal("document", { head: { querySelector: () => meta } });
  vi.stubGlobal("window", { location: new URL(origin + "/connexion") });
  const spy = vi.fn(async (_url: string, _init: RequestInit) => new Response(null));
  vi.stubGlobal("fetch", spy);
  for (const [url, method, attach] of [
    ["/api/auth/login", "POST", true], ["/api/studio/ui-prefs","PUT",true], ["/api/projects/a","PATCH",true],
    ["/api/projects/a","DELETE",true], ["/api/projects","GET",false], ["/accueil-ciel","POST",false],
    [origin+".example.org/api/auth/login","POST",false], ["//autre-3000.app.github.dev/api/test","POST",false],
  ] as const) {
    await studioFetch(url, { method, headers: { "content-type": "application/json" } });
    const options = spy.mock.calls.at(-1)![1];
    expect(new Headers(options.headers).get("x-ecs-codespace")).toBe(attach ? meta.content : null);
    expect(new Headers(options.headers).get("content-type")).toBe("application/json");
    if (attach) expect(options.mode).toBe("same-origin");
  }
  meta.dataset.origin = "https://autre-3000.app.github.dev";
  await studioFetch("/api/auth/login", {method:"POST"});
  expect(spy.mock.calls.at(-1)![1].headers).toBeUndefined();
});
