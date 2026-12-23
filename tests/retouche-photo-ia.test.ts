vi.mock("@/lib/public-download",()=>import("./public-download-double"));
/**
 * Retouche par l'IA d'une photo livrée : le client écrit sa demande dans l'éditeur, la photo de la publicité part au
 * modèle d'images AVEC la demande (rien d'autre ne doit bouger), la nouvelle photo garde le cadre de l'ancienne et
 * reste liée à elle (retour possible). L'IA est simulée ici : aucun appel payant.
 */
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";

let sessionUser: any = null;
const sent: any[] = [];
vi.mock("@/lib/auth", async (orig) => {
  const real = await orig<typeof import("@/lib/auth")>();
  return { ...real, currentUser: async () => sessionUser, requireUser: async () => sessionUser ?? (() => { throw new real.HttpError(401, "Connexion requise."); })() };
});
vi.mock("@/lib/plan-gates", async (orig) => ({ ...(await orig<any>()), requireCreationPlan: () => "vendre" }));
vi.mock("@/lib/ai/media-providers", async (orig) => ({
  ...(await orig<any>()),
  // L'outil rend la taille demandée.
  editPhoto: async (ctx: any, input: any) => { sent.push({ ctx, input }); const [width, height] = input.taille.split("x").map(Number); return sharp({ create: { width, height, channels: 3, background: "#c84" } }).png().toBuffer(); },
}));

describe("retouche de la photo livrée par l'IA", async () => {
  const { createUser } = await import("@/lib/auth");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { saveAsset, getAsset, assetData, assetMeta } = await import("@/lib/library");
  const { editProjectPhoto } = await import("@/lib/image-v2/edit-photo");
  const { ecartDeProportion, rapportLePlusProche, tailleLibre, tailleLibrePermise } = await import("@/lib/image-v2/formats");
  const { editPhotoPrompt } = await import("@/lib/ai/media-providers");
  const { JobContext } = await import("@/lib/jobs");
  const { id, now, one, run } = await import("@/lib/db");
  const route = await import("@/app/api/projects/[id]/images/v2/route");
  const { seedImageFixture } = await import("./image-v2-fixtures");
  const fr = <T,>(fn: () => Promise<T>) => runWithLang({ ui: "fr", content: "fr" }, fn);
  const u = await createUser(`retouche-${Date.now()}@test.fr`, "motdepasse-test", "R");
  const pid = seedImageFixture(u.id, "artisan");
  const photo = async (w = 1080, h = 1920) => saveAsset({ projectId: pid, userId: u.id, data: await sharp({ create: { width: w, height: h, channels: 3, background: "#468" } }).jpeg().toBuffer(), name: "bouquet.jpg", mime: "image/jpeg", role: "ad", origin: "generated", meta: {} });
  const post = (b: unknown) => fr(() => route.POST(new Request(`http://localhost:3000/api/projects/${pid}/images/v2`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }), { params: Promise.resolve({ id: pid }) } as any));

  it("la taille demandée suit la vraie proportion de la photo, dans les règles de l'outil ; un autre outil reçoit le rapport le plus proche", () => {
    for (const [w, h] of [[1080, 1920], [1024, 1536], [1080, 1350], [1000, 1000], [1920, 1080], [900, 1200], [4032, 3024], [1013, 1377], [640, 480], [6000, 4000], [2400, 800]] as const) {
      const t = tailleLibre(w, h), [a, b] = t.split("x").map(Number);
      expect(tailleLibrePermise(t), t).toBe(true);
      expect(ecartDeProportion(a, b, w, h), `${w}×${h} → ${t}`).toBeLessThan(0.01);
    }
    // Une bande plus longue que 3 pour 1 : la taille permise la plus proche, jamais une taille refusée.
    expect(tailleLibrePermise(tailleLibre(5000, 500))).toBe(true);
    expect(["1000x1000", "512x512", "4000x2000", "3200x800"].map(tailleLibrePermise)).toEqual([false, false, false, false]);
    expect([[1080, 1920], [1080, 1350], [900, 1200], [1500, 1000], [1000, 1000]].map(([w, h]) => rapportLePlusProche(w, h))).toEqual(["9:16", "4:5", "3:4", "3:2", "1:1"]);
  });

  it("consigne : seule la demande change, produit gardé, aucun texte ajouté", () => {
    const p = editPhotoPrompt("ajoute des pétales sur la table", "9:16");
    expect(p).toContain("ajoute des pétales sur la table");
    expect(p).toMatch(/Appliquer seulement cette modification/);
    expect(p).toMatch(/le même produit/);
    expect(p).toMatch(/N'ajouter aucun texte/);
  });

  it("l'ancien appel sans devis est refusé, comme une demande vide ou une photo d'un autre projet", async () => {
    sessionUser = { ...u, role: "client" };
    const a = await photo();
    const ok = await post({ action: "edit", assetId: a.id, instruction: "lumière plus chaude" });
    expect(ok.status).toBe(409);
    expect(await ok.json()).toMatchObject({code:'image_consent_required'});
    expect(one<any>("SELECT id FROM jobs WHERE project_id=? AND type='image.edit'",pid)).toBeUndefined();
    expect((await post({ action: "edit", assetId: a.id, instruction: "" })).status).toBe(400);
    expect((await post({ action: "edit", assetId: "inconnu", instruction: "plus chaud" })).status).toBe(404);
  });

  it("la nouvelle photo garde le cadre de l'ancienne et lui reste liée", async () => {
    const a = await photo(1080, 1920);
    const jid = id();
    run("INSERT INTO jobs (id, user_id, project_id, type, label, payload, status, run_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)", jid, u.id, pid, "image.edit", "test", "{}", "running", now(), now(), now());
    const r = await fr(() => editProjectPhoto(new JobContext(one<any>("SELECT * FROM jobs WHERE id = ?", jid)), pid, a.id, "ajoute des pétales sur la table"));
    const last = sent.at(-1);
    expect(last.input.instruction).toBe("ajoute des pétales sur la table");
    expect(last.input.aspect).toBe("9:16");
    expect(last.input.image.equals(assetData(getAsset(a.id)!))).toBe(true); // la photo livrée, telle quelle
    const out = getAsset(r.assetId)!;
    expect(out.source_asset_id).toBe(a.id);
    expect(assetMeta<any>(out).photoEdit).toMatchObject({ from: a.id, instruction: "ajoute des pétales sur la table" });
    const m = await sharp(assetData(out)).metadata();
    // Même cadre : la proportion de la photo (les cadrages gardés dans une création sont en parts de l'image).
    expect(ecartDeProportion(m.width!, m.height!, 1080, 1920)).toBeLessThan(0.01);
    expect(out.mime).toBe("image/png");
    expect(getAsset(a.id)!.deleted_at).toBeFalsy(); // l'originale est gardée
  });
});
