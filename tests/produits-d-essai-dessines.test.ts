/**
 * LES IMAGES D'ESSAI DES PRODUITS SANS PHOTO (30 novembre 2026, studio d'essai SEULEMENT ; décision du propriétaire pour
 * les essais : « pour l'instant c'est du test donc oui il faut inventer les produits pas le choix »). Sans aucun appel :
 *  1. au studio d'essai, avec ses deux réglages, avant les photos du vrai site : une image par produit sans photo, d'après
 *     sa fiche (forme, mesures, matière, seulement ses teintes), par le modèle des photos du site, relue contre la fiche par
 *     le relecteur le plus fort, refaite une fois si elle est refusée ; la reprise est comptée au client ;
 *  2. jamais rangée comme une photo du client (rôle à part) ; elle tient la place de « Ta photo ici » sur la carte et la fiche du
 *     produit, et sert à ses mises en scène ; un vrai projet, sans les deux réglages, ne la crée ni ne la voit jamais, même si elle
 *     existe en base et dans son site ;
 *  3. son coût entre dans le devis du vrai site (probable avec une reprise sur quatre, non mesurée ; maximum, reprises comprises).
 */
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PLAN_BOUTIQUE, repondre } from "./site-dessine-atelier";

vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (["anthropic", "openai"].includes(p) ? "cle-de-test-1234567890abcdef" : null) }));
/** Les images : le dessinateur et le photographe imités sur place (rien n'est envoyé) ; chaque demande est notée, avec sa charge. */
const images = vi.hoisted(() => ({ photos: [] as { prompt: string; roles: string[]; aspect: string; studio: boolean }[] }));
vi.mock("@/lib/ai/media-providers", async (orig) => {
  const m = await orig<typeof import("@/lib/ai/media-providers")>();
  const png = () => sharp({ create: { width: 64, height: 64, channels: 3, background: { r: 230, g: 220, b: 200 } } }).png().toBuffer();
  return { ...m, aiSitePageMockup: async () => png(),
    aiSitePhoto: async (_ctx: unknown, input: { prompt: string; references: { role: string }[]; aspect: string }) => {
      const { chargeDuStudio } = await import("@/lib/ai/trace");
      images.photos.push({ prompt: input.prompt, roles: input.references.map((r) => r.role), aspect: input.aspect, studio: chargeDuStudio() });
      return png();
    } };
});
process.env.STUDIO_SYNA_AGENT = "1";

const ESSAIS = /Havane|Braise|Bécane|Becane|Vasco|Écume|Racine|Nadia|Mouture|Poppy|Aplomb|Lunex/i;
const REGLAGES = { STUDIO_ESSAI_PLAFOND_EUROS: "3", STUDIO_ESSAI_PRODUITS_DESSINES: "1" };
const avant: Record<string, string | undefined> = {};
const allumer = () => { for (const [k, v] of Object.entries(REGLAGES)) process.env[k] = v; };
beforeEach(() => { for (const k of Object.keys(REGLAGES)) avant[k] = process.env[k]; for (const k of Object.keys(REGLAGES)) delete process.env[k]; });
afterEach(() => { for (const [k, v] of Object.entries(avant)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } });

/** Trois produits sans photo, avec leur fiche (inventés pour le test, jamais un client d'essai). */
const PRODUITS = [
  { titre: "Sac de ville", photo: false, mesure: "38 x 30 cm", teintes: "naturel, noir", matiere: "cuir" },
  { titre: "Porte-cartes", photo: false, mesure: "11 x 9 cm", teintes: null, matiere: "cuir" },
  { titre: "Ceinture large", photo: false, mesure: null, teintes: "cognac", matiere: null },
];
describe("les images d'essai : la méthode et le devis (sans appel)", async () => {
  const J = await import("@/lib/syna-agent/dessin/job");
  const M = await import("@/lib/syna-agent/dessin/methode");
  const R = await import("@/lib/syna-agent/reprises-comptees");

  it("la demande suit la fiche et rien d'autre (forme, mesures, matière, seulement ses teintes), sans personne ni texte ; la relecture compare à la fiche ; aucun nom de client d'essai", () => {
    const d = M.demandeImageDEssai(PRODUITS[0]);
    expect(d).toContain("« Sac de ville »");
    expect(d).toContain("mesures : 38 x 30 cm");
    expect(d).toContain("matière : cuir");
    expect(d).toContain("teintes permises : naturel, noir, et aucune autre couleur sur le produit");
    expect(d).toMatch(/ses proportions suivent exactement ses mesures/);
    expect(d).toMatch(/UN seul exemplaire, entier/);
    expect(d).toMatch(/Aucune personne, aucun visage, aucune main\. Aucun texte/);
    // Sans teinte donnée : la couleur naturelle de sa matière, jamais une couleur inventée.
    expect(M.demandeImageDEssai(PRODUITS[1])).toContain("aucune teinte donnée : la couleur naturelle de sa matière, une seule, sans motif");
    expect(M.demandeRelectureImageDEssai(PRODUITS[0])).toContain(`FICHE DU PRODUIT : ${M.ficheDuProduit(PRODUITS[0])}`);
    for (const r of ["forme", "mesure", "matiere", "teinte", "entier", "exemplaire", "texte", "personne"]) expect(M.RELECTURE_IMAGE_D_ESSAI_SYSTEM).toContain(`- ${r} :`);
    for (const t of [M.RELECTURE_IMAGE_D_ESSAI_SYSTEM, d, M.demandeImageDEssaiCorrigee(d, { defauts: [{ regle: "teinte", detail: "Le sac est rouge." }], avis: "x" })]) expect(t).not.toMatch(ESSAIS);
    // Refusée : refaite en entier, avec au début ce qu'il faut corriger, puis la même demande.
    expect(M.demandeImageDEssaiCorrigee(d, { defauts: [{ regle: "teinte", detail: "Le sac est rouge." }], avis: "x" })).toBe(`CETTE IMAGE EST REFAITE EN ENTIER (le premier essai, refusé, n'est pas joint). Défauts du premier essai, à ne pas refaire : Le sac est rouge.\n${d}`);
    expect(M.ROLE_IMAGE_D_ESSAI).toBe("produit-essai");
  });

  it("le devis du vrai site compte les images d'essai : probable avec une reprise sur quatre (non mesurée), maximum avec chaque image refaite et relue ; aucune pour un vrai projet", () => {
    expect(R.TAUX_DES_REPRISES.imageDEssai).toMatchObject({ taux: 0.25, mesure: false });
    expect(R.TAUX_DES_REPRISES.imageDEssai.source).toMatch(/non mesuré/);
    const p = J.coutsProbables(), une = { probable: p.image + p.relecture, max: J.imageMaxMicro() + J.DESSIN_COUTS.relecture.max }, taille = { pages: 5, photos: 6, mises: 2, autresProduits: 2 };
    expect(J.imagesDEssaiQuote(0)).toEqual({ probableMicro: 0, maxMicro: 0 });
    expect(J.imagesDEssaiQuote(3)).toEqual({ probableMicro: Math.ceil(3 * une.probable + 0.25 * une.probable), maxMicro: Math.ceil(3 * une.max + 3 * une.max) });
    const sans = J.siteCodeQuote(taille), avec = J.siteCodeQuote({ ...taille, imagesDEssai: 3 }), e = J.imagesDEssaiQuote(3);
    expect(avec.probableMicro).toBe(sans.probableMicro! + e.probableMicro);
    expect(avec.maxMicro).toBe(sans.maxMicro + e.maxMicro);
    // Un vrai projet (sans les deux réglages) : aucun produit d'essai, quelle que soit sa fiche.
    expect(J.produitsDEssai(PRODUITS, false)).toEqual([]);
    expect(J.produitsDEssai(PRODUITS)).toEqual([]);
    expect(J.produitsDEssai([...PRODUITS, { titre: "Avec photo", photo: true }], true).map((x) => x.titre)).toEqual(PRODUITS.map((x) => x.titre));
  });
});

describe("les images d'essai dans le vrai site (sans appel)", async () => {
  const { client, E, one, T, tache, Th } = await import("./site-dessine-client"), M = await import("@/lib/syna-agent/dessin/methode");
  const { loadProject } = await import("@/lib/projects"), { all } = await import("@/lib/db"), { listProducts } = await import("@/lib/products/catalog"), { renderCustomTheme } = await import("@/lib/syna-agent/custom-theme/render"), { customThemeExport } = await import("@/lib/syna-agent/custom-theme/install");
  /** Une vaisselle inventée dont aucun produit n'a de photo. */
  const SANS_PHOTO = [{ titre: "Assiette plate", prix: 3200, photo: false, famille: "Table", fiche: "Grès, 26 cm de large. Teintes : sable, ardoise." }, { titre: "Bol du matin", prix: 2400, photo: false, famille: "Table" }, { titre: "Carafe", prix: 5800, photo: false, famille: "Service" }];
  /** Les deux premiers temps, puis le vrai site ; la relecture refuse l'image d'essai d'un produit autant de fois que dit. */
  async function site(refus: Record<string, number> = {}, avant?: (c: Awaited<ReturnType<typeof client>>) => Promise<Record<string, unknown> | void>) {
    const c = await client(false, SANS_PHOTO), a = repondre(PLAN_BOUTIQUE), vus: string[] = [], reste = { ...refus };
    await tache(c, { phase: "dessins" }, a); await tache(c, { phase: "pages" }, a);
    const checkpoint = (await avant?.(c)) ?? undefined, quote = T.quoteDuTemps(loadProject(c.pid), "site", { conversationId: c.cid });
    images.photos.length = 0;
    const r = await tache(c, { phase: "site" }, { reponse: (m) => {
      vus.push(m.promptKey ?? "");
      if (m.promptKey !== "syna-dessin-image-d-essai-relecture-1") return a.reponse(m);
      const n = SANS_PHOTO.find((x) => (m.prompt ?? "").includes(`« ${x.titre} »`))!.titre;
      if ((reste[n] ?? 0) > 0) { reste[n]--; return { defauts: [{ regle: "teinte", detail: `La teinte de « ${n} » sort de sa fiche.` }], avis: "Refusée." }; }
      return { defauts: [], avis: "Conforme à la fiche." };
    } }, { checkpoint });
    return { c, quote, vus, cp: r.cp, photos: [...images.photos], t: Th.loadCustomTheme(c.pid)! };
  }

  it("au studio d'essai : avant les photos du site, une image par produit sans photo, d'après sa fiche, relue, refaite une fois si refusée ; jamais une photo du client ; elle tient sa place sur sa carte et sur sa fiche", async () => {
    allumer();
    const r = await site({ "Bol du matin": 1 });
    const essais = r.photos.filter((x) => /d'après sa FICHE/.test(x.prompt));
    // Trois images, plus la reprise du bol, AVANT les photos du site ; carrées, sans image jointe.
    expect(essais).toHaveLength(4);
    expect(r.photos.slice(0, 4)).toEqual(essais);
    for (const x of essais) { expect(x.aspect).toBe("1:1"); expect(x.roles).toEqual([]); expect(x.studio).toBe(false); }
    expect(essais[2].prompt).toMatch(/^CETTE IMAGE EST REFAITE EN ENTIER[^\n]*La teinte de « Bol du matin » sort de sa fiche\./);
    expect(r.vus.filter((x) => x === "syna-dessin-image-d-essai-relecture-1")).toHaveLength(4);
    expect(r.quote.probableMicro).toBeGreaterThanOrEqual((await import("@/lib/syna-agent/dessin/job")).imagesDEssaiQuote(3).probableMicro);
    // Rangées à part : le catalogue n'a toujours aucune photo.
    const rangees = all<{ role: string; origin: string }>("SELECT role, origin FROM assets WHERE project_id=? AND role=?", r.c.pid, M.ROLE_IMAGE_D_ESSAI);
    expect(rangees).toHaveLength(4); expect(rangees.every((x) => x.origin === "generated")).toBe(true);
    expect(listProducts(r.c.pid).every((x) => !x.data.images.length)).toBe(true);
    // Une scène du site met le vrai produit en scène d'après son image d'essai, dite telle au photographe.
    expect(r.photos.some((x) => x.roles.includes("product") && /fidèle à son image jointe/.test(x.prompt))).toBe(true);
    // Sur sa carte et sur sa fiche, à la place de « Ta photo ici ».
    expect(Object.keys(r.t.dessin!.imagesDEssai!).sort()).toEqual(["assiette-plate", "bol-du-matin", "carafe"]);
    const html = renderCustomTheme(loadProject(r.c.pid), r.t);
    expect(html).not.toContain("Ta photo ici");
    for (const id of Object.values(r.t.dessin!.imagesDEssai!)) expect(html.includes(id)).toBe(true);
    // Les deux réglages éteints : le même site, tel qu'un vrai client le verrait. Elles ne se voient plus, et ne partent jamais en boutique.
    for (const k of Object.keys(REGLAGES)) delete process.env[k];
    const vrai = renderCustomTheme(loadProject(r.c.pid), r.t), part = JSON.stringify(customThemeExport(r.c.pid, { dropMissing: true }).spec);
    expect(vrai).toContain("Ta photo ici");
    for (const id of Object.values(r.t.dessin!.imagesDEssai!)) { expect(vrai.includes(id)).toBe(false); expect(part.includes(id)).toBe(false); }
  }, 180_000);

  it("refusée deux fois : l'image d'essai n'est pas posée, « Ta photo ici » reste pour ce produit", async () => {
    allumer();
    const r = await site({ Carafe: 2 });
    expect(r.photos.filter((x) => /d'après sa FICHE/.test(x.prompt))).toHaveLength(4);
    expect(Object.keys(r.t.dessin!.imagesDEssai!).sort()).toEqual(["assiette-plate", "bol-du-matin"]);
    expect(renderCustomTheme(loadProject(r.c.pid), r.t)).toContain("Ta photo ici");
  }, 180_000);

  it("un vrai projet, sans les deux réglages, ne crée ni ne voit jamais d'image d'essai, même si elle existe en base et dans les étapes de la tâche", async () => {
    const { saveAsset } = await import("@/lib/library");
    let ancienne = "";
    for (const seul of [{ STUDIO_ESSAI_PRODUITS_DESSINES: "1" }, { STUDIO_ESSAI_PLAFOND_EUROS: "3" }, {}]) { for (const k of Object.keys(REGLAGES)) delete process.env[k]; Object.assign(process.env, seul); expect(M.produitsDessinesALEssai()).toBe(false); }
    const r = await site({}, async (c) => {
      ancienne = (await saveAsset({ projectId: c.pid, userId: c.uid, data: await sharp({ create: { width: 64, height: 64, channels: 3, background: { r: 90, g: 60, b: 30 } } }).png().toBuffer(), name: "image-d-essai.png", mime: "image/png", role: M.ROLE_IMAGE_D_ESSAI, origin: "generated" } as never)).id;
      expect(T.imagesDEssaiACreer(loadProject(c.pid), c.cid)).toBe(0);
      return { "produit-essai:1": ancienne, "relecture-produit-essai:1": { defauts: [], avis: "Conforme." } };
    });
    expect(r.photos.some((x) => /d'après sa FICHE/.test(x.prompt))).toBe(false);
    expect(r.vus).not.toContain("syna-dessin-image-d-essai-relecture-1");
    expect(all("SELECT id FROM assets WHERE project_id=? AND role=?", r.c.pid, M.ROLE_IMAGE_D_ESSAI)).toHaveLength(1);
    // Aucun produit n'est mis en scène sans sa vraie photo ; ses cartes attendent la sienne.
    expect(r.photos.every((x) => !x.roles.includes("product"))).toBe(true);
    expect(r.t.dessin!.imagesDEssai).toBeUndefined();
    const html = renderCustomTheme(loadProject(r.c.pid), r.t);
    expect(html).toContain("Ta photo ici"); expect(html.includes(ancienne)).toBe(false);
    expect(E.tempsSuivant(E.siteDessine(r.c.pid))).toBe("fini");
    expect(one("SELECT 1 FROM assets WHERE project_id=? AND role IN ('product','original')", r.c.pid)).toBeUndefined();
  }, 180_000);
});
