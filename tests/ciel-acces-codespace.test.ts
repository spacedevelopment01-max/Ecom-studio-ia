import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { middleware } from "@/middleware";
import { assertMutationOrigin } from "@/lib/http";
import { appUrl } from "@/lib/settings";
import { studioCodespaceUrl } from "@/lib/codespace";

const origin = "https://atelier-prive-3000.app.github.dev";
const root = () => new NextRequest("http://localhost:3000/");
const submit = (value: string) => new Request("http://localhost:3000/api/syna/idee", {
  method: "POST", headers: { origin: value, "x-forwarded-host": new URL(value).host },
});
afterEach(() => vi.unstubAllEnvs());

describe("accès privé au Studio", () => {
  it("l'accueil public et les autres branches restent indépendants de l'essai", () => {
    vi.stubEnv("CODESPACES", "false").stubEnv("CODESPACE_NAME", "atelier-prive").stubEnv("STUDIO_CIEL_CODESPACE", origin);
    expect(studioCodespaceUrl()).toBeNull();
    expect(middleware(root()).headers.get("location")).toBeNull();
    vi.stubEnv("CODESPACES", "true").stubEnv("STUDIO_CIEL_CODESPACE", "");
    expect(middleware(root()).headers.get("location")).toBeNull();
  });
  it("renvoie le logo vers l'URL privée, sans appel HTTPS à localhost derrière le proxy GitHub", () => {
    vi.stubEnv("CODESPACES", "true").stubEnv("CODESPACE_NAME", "atelier-prive").stubEnv("STUDIO_CIEL_CODESPACE", origin);
    for (const method of ["GET", "HEAD"]) {
      const req = new NextRequest("https://localhost:3000/?lang=fr&essai=0", {
        method, headers: { "x-forwarded-proto": "https", "x-forwarded-host": "autre.example" },
      });
      const response = middleware(req);
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(origin + "/accueil-ciel?lang=fr&essai=1");
      expect(response.headers.get("x-middleware-rewrite")).toBeNull();
    }
    for (const path of ["/accueil-ciel?essai=1", "/studio", "/admin", "/connexion"]) {
      expect(middleware(new NextRequest(origin + path)).headers.get("location")).toBeNull();
    }
    expect(middleware(new NextRequest(origin + "/", { method: "POST" })).headers.get("location")).toBeNull();
  });
  it("ouvre le nouvel accueil et accepte les formulaires du seul Codespace configuré", () => {
    vi.stubEnv("CODESPACES", "true").stubEnv("CODESPACE_NAME", "atelier-prive").stubEnv("STUDIO_CIEL_CODESPACE", origin);
    expect(appUrl()).toBe(origin);
    expect(middleware(root()).headers.get("location")).toBe(origin + "/accueil-ciel?essai=1");
    expect(middleware(new NextRequest(origin + "/studio")).headers.get("x-middleware-rewrite")).toBeNull();
    expect(() => assertMutationOrigin(submit(origin))).not.toThrow();
    expect(() => assertMutationOrigin(submit("https://autre-3000.app.github.dev"))).toThrow();
    vi.stubEnv("CODESPACE_NAME", "autre");
    expect(studioCodespaceUrl()).toBeNull();
    vi.stubEnv("CODESPACE_NAME", "atelier-prive").stubEnv("STUDIO_CIEL_CODESPACE", origin + ".example.org");
    expect(studioCodespaceUrl()).toBeNull();
  });
});
