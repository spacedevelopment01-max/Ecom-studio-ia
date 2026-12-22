/** La recherche du Studio : comme on la tape, sans accents ni majuscules, les mots dans n'importe quel ordre, dans les écrans comme dans la base. */
import { describe, expect, it, vi } from "vitest";
const jar = { token: "" };
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (jar.token ? { value: jar.token } : undefined), set: () => {}, delete: () => {} }), headers: async () => new Headers() }));
import { contient, motsCherches, sansAccents } from "@/lib/recherche";

describe("la recherche", () => {
  it("trouve sans accents, sans majuscules, dans n'importe quel ordre ; une recherche vide garde tout", () => {
    expect(sansAccents("Crème Brûlée")).toBe("creme brulee");
    expect(sansAccents("Sœur d’été")).toBe("soeur d'ete");
    expect(motsCherches("  Crème   BRÛLÉE ")).toEqual(["creme", "brulee"]);
    expect(contient(["Crème brûlée", null, undefined, 12], "brulee creme")).toBe(true);
    expect(contient("Crème brûlée", "tarte")).toBe(false);
    expect(contient("Crème brûlée", "   ")).toBe(true);
    // Un numéro se retrouve avec ou sans ses espaces.
    expect(contient(["04 72 00 11 22", "0472001122"], "0472001122")).toBe(true);
    expect(contient(["04 72 00 11 22", "0472001122"], "04 72")).toBe(true);
  });

  it("l'onglet Fichiers cherche de la même façon, dans la base", async () => {
    const { account, project } = await import("./conversation209-fixtures");
    const { saveAsset } = await import("@/lib/library");
    const { run, now } = await import("@/lib/db");
    const { sha256 } = await import("@/lib/secrets");
    const route = await import("@/app/api/projects/[id]/files/route");
    const u = await account(), pid = project(u);
    jar.token = `essai-recherche-${pid}`;
    run("INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?,?,?,?)", sha256(jar.token), u.id, now() + 3600_000, now());
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
    for (const name of ["Crème brûlée.png", "Tarte aux pommes.png"]) await saveAsset({ projectId: pid, userId: u.id, data: png, mime: "image/png", name, origin: "upload" } as never);
    const cherche = async (q: string) => {
      const r = await route.GET(new Request(`https://studio.test/api/projects/${pid}/files?q=${encodeURIComponent(q)}`), { params: Promise.resolve({ id: pid }) } as never);
      expect(r.status).toBe(200);
      return ((await r.json()) as { assets: { name: string }[] }).assets.map((x) => x.name);
    };
    expect(await cherche("creme")).toEqual(["Crème brûlée.png"]);
    expect(await cherche("BRULEE crème")).toEqual(["Crème brûlée.png"]);
    expect(await cherche("chocolat")).toEqual([]);
  });
});
