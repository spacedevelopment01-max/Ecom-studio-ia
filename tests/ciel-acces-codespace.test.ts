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
    expect(middleware(root()).headers.get("x-middleware-rewrite")).toBeNull();
    vi.stubEnv("CODESPACES", "true").stubEnv("STUDIO_CIEL_CODESPACE", "");
    expect(middleware(root()).headers.get("x-middleware-rewrite")).toBeNull();
  });
  it("ouvre le nouvel accueil et accepte les formulaires du seul Codespace configuré", () => {
    vi.stubEnv("CODESPACES", "true").stubEnv("CODESPACE_NAME", "atelier-prive").stubEnv("STUDIO_CIEL_CODESPACE", origin);
    expect(appUrl()).toBe(origin);
    expect(middleware(root()).headers.get("x-middleware-rewrite")).toBe("http://localhost:3000/accueil-ciel?essai=1");
    expect(middleware(new NextRequest(origin + "/studio")).headers.get("x-middleware-rewrite")).toBeNull();
    expect(() => assertMutationOrigin(submit(origin))).not.toThrow();
    expect(() => assertMutationOrigin(submit("https://autre-3000.app.github.dev"))).toThrow();
    vi.stubEnv("CODESPACE_NAME", "autre");
    expect(studioCodespaceUrl()).toBeNull();
    vi.stubEnv("CODESPACE_NAME", "atelier-prive").stubEnv("STUDIO_CIEL_CODESPACE", origin + ".example.org");
    expect(studioCodespaceUrl()).toBeNull();
  });
});
