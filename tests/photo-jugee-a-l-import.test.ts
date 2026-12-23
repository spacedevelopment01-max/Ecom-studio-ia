/**
 * UNE PHOTO QU'IL IMPORTE EST JUGÉE TOUT DE SUITE (23 décembre 2026, engagement « le studio photo de poche » : « la photo du téléphone jugée
 * avant »). Sans appel payant : un conseil en une phrase pour la refaire, jamais un refus ; une bonne photo ne dit rien. Le conseil reste avec
 * la photo, là où il la voit.
 */
import fs from "node:fs";
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";

let sessionUser: unknown = null;
vi.mock("@/lib/auth", async (vrai) => { const real = await vrai<typeof import("@/lib/auth")>(); return { ...real, currentUser: async () => sessionUser, requireUser: async () => sessionUser }; });

describe("la photo importée", async () => {
  const { account, project } = await import("./conversation209-fixtures"), { runWithLang } = await import("@/lib/i18n-server"), { POST } = await import("@/app/api/projects/[id]/files/route"), { assetMeta, getAsset } = await import("@/lib/library");
  /** Une photo nette : des carreaux francs, plus ou moins éclairés. */
  const grain = async (w: number, h: number, clair: number) => { const b = Buffer.alloc(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) b.fill(Math.max(0, Math.min(255, clair + ((Math.floor(x / 20) + Math.floor(y / 20)) % 2 ? 40 : -40))), (y * w + x) * 3, (y * w + x) * 3 + 3); return sharp(b, { raw: { width: w, height: h, channels: 3 } }).jpeg({ quality: 95 }).toBuffer(); };
  const envoyer = async (pid: string, photos: [string, Buffer][], role?: string) => { const form = new FormData(); for (const [nom, data] of photos) form.append("files", new File([new Uint8Array(data)], nom, { type: "image/jpeg" })); if (role) form.set("role", role); const r = await runWithLang({ ui: "fr", content: "fr" }, () => POST(new Request("http://studio.test/x", { method: "POST", body: form }), { params: Promise.resolve({ id: pid }) } as never)); expect(r.status).toBe(200); return r.json() as Promise<{ assets: { id: string; meta: Record<string, unknown> }[]; conseils: { id: string; nom: string; conseil: string }[] }>; };

  it("trop sombre : un conseil simple, la photo est gardée quand même ; une bonne photo ne dit rien ; un document n'est pas jugé", async () => {
    const user = await account(), pid = await project(user) as string; sessionUser = user;
    const r = await envoyer(pid, [["fauteuil-le-soir.jpg", await grain(1200, 900, 20)], ["fauteuil.jpg", await grain(1200, 900, 130)]], "original");
    expect(r.assets).toHaveLength(2);
    expect(r.conseils).toEqual([{ id: r.assets[0].id, nom: "fauteuil-le-soir.jpg", conseil: expect.stringMatching(/manque de lumière : mets-toi près d'une fenêtre/) }]);
    expect(assetMeta<{ conseilPhoto?: string }>(getAsset(r.assets[0].id)!).conseilPhoto).toBe(r.conseils[0].conseil);
    expect(r.assets[0].meta.conseilPhoto).toBe(r.conseils[0].conseil);
    expect((await envoyer(pid, [["logo.jpg", await grain(300, 200, 20)]], "logo")).conseils).toEqual([]);
  }, 60_000);
  it("il le lit sous sa photo, et au moment où il choisit une photo dans une fenêtre", () => {
    expect(fs.readFileSync("src/components/studio/tab-produit.tsx", "utf8")).toContain("data-conseil-photo");
    expect(fs.readFileSync("src/components/studio/common.tsx", "utf8")).toContain("data-conseils-photo");
  });
});
