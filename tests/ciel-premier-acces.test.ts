import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { all, DATA_DIR, one, run } from "@/lib/db";
import { approveBrowser, browserApproved, localStudioDatabase, setupFormProof, validSetupPasswords } from "@/lib/codespace-access";
import { SESSION_COOKIE, userFromToken, verifyLogin } from "@/lib/auth";
import { readIdea } from "@/lib/syna-agent/idee";
import { POST } from "@/app/api/auth/premier-acces/route";

const values = new Map<string, string>();
const put = vi.fn((name: string, value: string, _flags: object) => { values.set(name, value); });
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => ({ value: values.get(name) }), set: put, delete: (name: string) => values.delete(name) }),
}));

const origin = "https://atelier-prive-3000.app.github.dev";
const send = (payload: object, from = origin, host = "http://localhost:3000") => POST(new Request(host + "/api/auth/premier-acces", {
  method: "POST", headers: { origin: from, "Content-Type": "application/json" }, body: JSON.stringify({ proof: setupFormProof(origin), ...payload }),
}));
const create = { action: "create", clientPassword: "fictif-client-uniquement", adminPassword: "fictif-admin-uniquement" };
const prepare = () => send({ action: "prepare" }).then(r => r.json());
beforeEach(() => {
  vi.stubEnv("CODESPACES", "true").stubEnv("CODESPACE_NAME", "atelier-prive").stubEnv("STUDIO_CIEL_CODESPACE", origin);
  vi.stubEnv("SMTP_HOST", "").stubEnv("ADMIN_EMAIL", "");
  // Le seul chemin de base autorisé est redirigé vers la copie privée que le lanceur de tests a créée.
  const resolve = path.resolve;
  vi.spyOn(path, "resolve").mockImplementation((...args) =>
    args.length === 2 && args[0] === "data" && args[1] === "studio.db" ? resolve(DATA_DIR, "studio.db") : resolve(...args));
  values.clear();
  put.mockClear();
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

it("refuse les autres installations, la base externe, le SMTP et les formulaires non signés ou étrangers", async () => {
  expect(localStudioDatabase()).toBe(true);
  expect((await send({ action: "prepare" }, "https://autre-3000.app.github.dev")).status).toBe(403);
  for (const from of ["", origin, "http://localhost:3000"]) {
    expect((await send({ action: "prepare", proof: undefined }, from)).status).toBe(403);
    expect((await send({ action: "prepare", proof: setupFormProof("https://autre-3000.app.github.dev") }, from)).status).toBe(403);
  }
  for (const [k,v] of [["CODESPACES","false"], ["STUDIO_CIEL_CODESPACE",""], ["DATABASE_FILE","ailleurs.db"], ["ADMIN_EMAIL","admin@example.test"]]) {
    const saved = process.env[k];
    vi.stubEnv(k,v);
    expect((await send({ action: "prepare" }, origin, origin)).status).toBe(404);
    vi.stubEnv(k,saved);
  }
  vi.stubEnv("SMTP_HOST", "test.invalid").stubEnv("SMTP_FROM","a@example.test");
  expect((await send({ action: "prepare" })).status).toBe(404);
  expect(put).not.toHaveBeenCalled();
  vi.restoreAllMocks();
  expect(localStudioDatabase()).toBe(false);
});

it("accepte le formulaire signé via le relais et refuse un formulaire périmé ou une requête intersites", async () => {
  const proof = setupFormProof(origin);
  expect((await send({ action: "prepare", proof }, "http://localhost:3000")).status).toBe(200);
  const proxied = (site: string) => POST(new Request("http://localhost:3000/api/auth/premier-acces", {
    method: "POST", headers: { "Content-Type": "application/json", "Sec-Fetch-Site": site },
    body: JSON.stringify({ action: "prepare", proof }),
  }));
  expect((await proxied("same-origin")).status).toBe(200);
  expect((await proxied("same-site")).status).toBe(403);
  expect((await proxied("cross-site")).status).toBe(403);
  expect((await send(create, "http://localhost:3000")).status).toBe(403);
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + 7200_001);
  expect((await proxied("same-origin")).status).toBe(403);
});

it("refuse la création sans autorisation et ne renvoie que l'empreinte publique", async () => {
  expect((await send(create)).status).toBe(403);
  const a = await prepare();
  expect(a).toEqual({ approved: false, fingerprint: expect.stringMatching(/^[a-f0-9]{24}$/) });
  expect(put).toHaveBeenCalledWith("__Host-ecs-first-access", expect.any(String), expect.objectContaining({ httpOnly:true, secure:true, sameSite:"strict", path:"/" }));
  expect((await send(create)).status).toBe(403);
  expect((await send({ ...create, via:"terminal" })).status).toBe(400);
  expect(() => approveBrowser(origin, "")).toThrow();
  expect(one("SELECT 1 FROM users")).toBeUndefined();
});

it("limite l’autorisation au navigateur choisi pour une heure, avec remplacement et expiration", async () => {
  const a = await prepare();
  approveBrowser(origin, a.fingerprint);
  expect((await prepare()).approved).toBe(true);
  values.clear();
  const b = await prepare();
  expect(b.approved).toBe(false);
  expect((await send(create)).status).toBe(403);
  approveBrowser(origin, b.fingerprint);
  expect(browserApproved(origin, a.fingerprint)).toBe(false);
  expect(browserApproved("https://autre-3000.app.github.dev", b.fingerprint)).toBe(false);
  const now = Date.now();
  vi.spyOn(Date, "now").mockReturnValue(now + 3600_001);
  expect((await send(create)).status).toBe(403);
  expect(one("SELECT 1 FROM users")).toBeUndefined();
});

it("protège les réglages existants et les inscriptions en attente", async () => {
  const a = await prepare();
  approveBrowser(origin, a.fingerprint);
  run("INSERT INTO settings (key, value, secret, updated_at) VALUES ('existant','test',0,1)");
  expect((await send(create)).status).toBe(409);
  expect(one("SELECT value FROM settings WHERE key='existant'").value).toBe("test");
  run("DELETE FROM settings WHERE key='existant'");
  run("INSERT INTO pending_registrations (email,name,password_hash,token_hash,expires_at,language,next_path,created_at) VALUES ('a@example.test','A','a','b',1,'fr','/studio',1)");
  try {
    expect((await send(create)).status).toBe(409);
    expect(() => approveBrowser(origin, a.fingerprint)).toThrow();
  } finally { run("DELETE FROM pending_registrations WHERE email='a@example.test'"); }
});

it("refuse les mots de passe identiques, trop courts et ceux que bcrypt tronquerait", async () => {
  const a = await prepare();
  approveBrowser(origin, a.fingerprint);
  for (const p of ["court", " ".repeat(12), "é".repeat(37), create.adminPassword]) {
    expect(validSetupPasswords(p, create.adminPassword)).toBe(false);
    expect((await send({ ...create, clientPassword:p })).status).toBe(400);
  }
  expect(one("SELECT 1 FROM users")).toBeUndefined();
});

it("ne crée les deux rôles et le forfait qu’une fois et ouvre seulement la session client", async () => {
  const a = await prepare();
  approveBrowser(origin, a.fingerprint);
  const submit = () => send({ ...create, projectIdea: "Un café de quartier" });
  const result = await Promise.all([submit(), submit()]);
  expect(result.map(r => r.status).sort()).toEqual([200,409]);
  expect(all("SELECT role FROM users ORDER BY role")).toEqual([{role:"admin"},{role:"client"}]);
  expect(all("SELECT plan, status, source FROM subscriptions")).toEqual([{plan:"dominer",status:"manual",source:"admin"}]);
  expect(one("SELECT 1 FROM projects")).toBeUndefined();
  const user = userFromToken(values.get(SESSION_COOKIE));
  expect(user?.role).toBe("client");
  expect(readIdea(user!.id)?.text).toBe("Un café de quartier");
  expect((await verifyLogin("client@studio.test", create.clientPassword))?.id).toBe(user!.id);
  expect((await verifyLogin("admin@studio.test", create.adminPassword))?.role).toBe("admin");
  expect(browserApproved(origin,a.fingerprint)).toBe(false);
  expect(values.get("__Host-ecs-first-access")).toBe("");
  expect((await submit()).status).toBe(409);
  expect(() => approveBrowser(origin, a.fingerprint)).toThrow();
});
