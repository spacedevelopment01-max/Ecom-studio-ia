/** Règles 2 et 27 : une réalisation créée porte « Image d'illustration », jamais une photo du client ; la vente d'alcool dit l'interdiction aux mineurs. */
import { beforeAll, describe, expect, it } from "vitest";
import { serviceSpec } from "./fixtures";
import { estAlcoolise } from "@/lib/products/alcool";

describe("image créée, image du client", () => {
  let I: typeof import("@/lib/contenus/illustrations");
  beforeAll(async () => {
    const { account, project } = await import("./conversation209-fixtures"), { run } = await import("@/lib/db"), u = await account(), pid = await project(u);
    I = await import("@/lib/contenus/illustrations");
    const a = (id: string, origin: string, source: string | null = null) => run("INSERT INTO assets (id, project_id, user_id, name, kind, mime, size, storage_key, origin, source_asset_id, created_at) VALUES (?,?,?,?,'image','image/jpeg',1,?,?,?,1)", id, pid, u.id, id, id, origin, source);
    a("ill-creee", "generated"); a("ill-client", "upload"); a("ill-retouchee", "generated", "ill-client"); a("ill-variante", "generated", "ill-creee");
  });
  it("lit l'origine de l'image, retouche du client comprise", () => {
    expect(["ill-creee", "ill-variante", "ill-client", "ill-retouchee"].map((x) => I.photoCreee(x))).toEqual([true, true, false, false]);
  });
  it("site de SINA : la mention ferme la bonne légende, une seule fois, et seulement sur les réalisations", () => {
    const f = (id: string) => `<figure><div style="background-image:url(/api/files/${id})"></div><figcaption><b>Séjour</b></figcaption></figure>`, html = f("ill-creee") + f("ill-client"), un = I.avecIllustrations("tn-realisations", html);
    expect(un).toBe(f("ill-creee").replace("</figcaption>", `<small data-illustration>Image d'illustration</small></figcaption>`) + f("ill-client"));
    expect(I.avecIllustrations("tn-realisations", un)).toBe(un); expect(I.avecIllustrations("tn-ouverture", html)).toBe(html);
  });
  it("thèmes : la légende de la réalisation créée, et elle seule ; le thème enregistré reste intact", () => {
    const s = serviceSpec("atelier"), b = (image_asset: string, caption: string) => ({ type: "project", settings: { image_asset, caption } });
    const spec: any = { ...s, files: { ...s.files, "a.jpg": "ill-creee", "b.jpg": "ill-client" }, templates: { ...s.templates, index: { order: ["r"], sections: { r: { type: "portfolio", settings: {}, blocks: { a: b("a.jpg", "Lyon."), b: b("b.jpg", "Lyon"), c: b("a.jpg", "") }, block_order: ["a", "b", "c"] } } } } }, avant = JSON.stringify(spec);
    const out = I.withIllustrations(spec).templates.index.sections.r.blocks as any;
    expect([out.a, out.b, out.c].map((x) => x.settings.caption)).toEqual(["Lyon · Image d'illustration", "Lyon", "Image d'illustration"]);
    expect(JSON.stringify(spec)).toBe(avant);
  });
  it("reconnaît une boisson alcoolisée, jamais l'objet qui la sert", () => {
    for (const title of ["Vin rouge nature", "Bière blonde 33 cl", "Gin du Jura"]) expect(estAlcoolise({ title }), title).toBe(true);
    for (const title of ["Verre à vin", "Bière sans alcool", "Vinaigre de cidre", "Tire-bouchon", "Pull rouge", "Café en grains"]) expect(estAlcoolise({ title }), title).toBe(false);
  });
});
