/**
 * AUCUN TROU ENTRE DEUX PARTIES DU SITE DESSINÉ, sans IA (23 décembre 2026 ; ses mots : « aucun vide »). Chaque partie porte son espace en
 * haut et en bas : deux voisines de même couleur en montraient le double. Le Studio mesure la couleur de chaque partie sur la page affichée,
 * et la seconde ne remet pas son espace. La règle suit les parties où que le client les déplace, dans l'aperçu comme en boutique.
 */
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { PLAN_BOUTIQUE, repondre } from "./site-dessine-atelier";

vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (["anthropic", "openai"].includes(p) ? "cle-de-test-1234567890abcdef" : null) }));
vi.mock("@/lib/ai/media-providers", async (orig) => {
  const png = (w: number, h: number) => sharp({ create: { width: w, height: h, channels: 3, background: "#b9a48f" } }).png().toBuffer();
  return { ...(await orig<object>()), aiSitePageMockup: async () => png(256, 384), aiSitePhoto: async () => png(256, 256) };
});
const { client, sansDefaut, tache, Th, X } = await import("./site-dessine-client"), D = await import("@/lib/syna-agent/custom-theme/dessinees"), { controlerPages } = await import("@/lib/syna-agent/custom-theme/shots");
const { renderCustomTheme } = await import("@/lib/syna-agent/custom-theme/render"), { customThemeExport } = await import("@/lib/syna-agent/custom-theme/install"), { loadProject } = await import("@/lib/projects");
type Partie = Parameters<typeof D.airDe>[0];
const partie = (uid: string, css = "", classe = "dz partie"): Partie => ({ uid, id: "dz-partie", clientTexts: true, html: `<section class="${classe}"><h2>Titre</h2></section>`, css });

describe("la règle", () => {
  it("une partie mesurée porte sa couleur et son espace ; réécrite ou recolorée depuis, elle n'y est plus soumise", () => {
    const s = D.avecSonAir(partie("s1", `.dz[data-ct="s1"]{padding:80px}`), { fond: "f3ece4", fin: true });
    expect(D.airDe(s)).toBe(` data-dz-f="f3ece4" data-dz-fin`);
    expect(D.airDe(D.avecSonAir(partie("s1"), { fond: "f3ece4", fin: false }))).toBe(` data-dz-f="f3ece4"`);
    // La même partie sur la fiche d'un autre produit : un autre repère, la même allure.
    expect(D.airDe({ ...s, uid: "s9", css: s.css!.split("s1").join("s9") })).toBe(D.airDe(s));
    for (const x of [{ css: `${s.css}.dz[data-ct="s1"]{background:#000}` }, { html: s.html!.replace("dz partie", "dz partie fond-sombre") }, { layout: { bg: "dark" as const } }]) expect(D.airDe({ ...s, ...x })).toBe("");
    // Une photo, un dégradé, deux couleurs : rien d'uni, aucune règle ; une couleur douteuse n'entre pas dans la page.
    for (const fond of [null, `f3"]{}`, "rouge"]) expect(D.avecSonAir(s, { fond, fin: true })).not.toHaveProperty("air");
  });
  it("une règle par couleur, portée par la page : dans l'aperçu et dans une vraie boutique", () => {
    const l = [D.avecSonAir(partie("a"), { fond: "f3ece4", fin: true }), D.avecSonAir(partie("b"), { fond: "f3ece4", fin: true }), D.avecSonAir(partie("c"), { fond: "0a0f3d", fin: true }), partie("d")];
    expect(D.unSeulEspace(l).split("\n")).toEqual([`.ctw .dz[data-dz-f="f3ece4"][data-dz-fin]+.dz[data-dz-f="f3ece4"]{padding-top:0}`, `.ctw .dz[data-dz-f="0a0f3d"][data-dz-fin]+.dz[data-dz-f="0a0f3d"]{padding-top:0}`]);
    expect(D.unSeulEspace(l, true)).toContain(`.shopify-section:has(>.ctw>.dz[data-dz-f="f3ece4"][data-dz-fin])+.shopify-section>.ctw>.dz[data-dz-f="f3ece4"]{padding-top:0}`);
    expect(D.unSeulEspace([partie("d")])).toBe("");
  });
});

describe("sur un site entier", () => {
  it("mesuré avant le regard, posé sur chaque partie, gardé sur les fiches des autres produits, envoyé en boutique", async () => {
    const c = await client(false), a = repondre(PLAN_BOUTIQUE), demandes: { ecrans?: readonly string[]; images?: boolean }[] = [];
    await tache(c, { phase: "dessins" }, a); await tache(c, { phase: "pages" }, a);
    X.siteDessineDeps.controler = (async (html: string, pages: readonly string[], o: { ecrans?: readonly string[]; images?: boolean } = {}) => {
      demandes.push(o);
      const airs = pages.flatMap((page) => { const bout = new RegExp(`<main class="tb-pg" data-pg="${page}"[\\s\\S]*?</main>`).exec(html)?.[0] ?? ""; return [...bout.matchAll(/<section data-ct="(s[0-9a-f]{8})"[^>]*class="([^"]*)"/g)].flatMap(([, uid, classe]) => (["téléphone", "ordinateur"] as const).map((ecran) => ({ page, ecran, uid, fond: /fond-|pleine/.test(classe) ? null : "faf7f2", fin: true }))); });
      return { ...(await sansDefaut(html, pages)), airs };
    }) as never;
    try { await tache(c, { phase: "site" }, a); } finally { X.siteDessineDeps.controler = sansDefaut as never; }
    // La couleur d'abord (deux écrans, sans image), puis le vrai contrôle, avec ses vues.
    expect(demandes[0]).toEqual({ ecrans: ["téléphone", "ordinateur"] }); expect(demandes[1]).toEqual({ images: true });
    const t = Th.loadCustomTheme(c.pid)!, dessinees = Th.allSections(t).map((x) => x.s).filter((s) => D.estDessinee(s)), avec = dessinees.filter((s) => D.airDe(s));
    expect(avec.length).toBeGreaterThan(8); expect(avec.length).toBeLessThan(dessinees.length);
    expect(t.pages.filter((p) => p.product && p.key !== "product").flatMap((p) => p.sections).some((s) => D.airDe(s))).toBe(true);
    const regle = `.ctw .dz[data-dz-f="faf7f2"][data-dz-fin]+.dz[data-dz-f="faf7f2"]{padding-top:0}`, html = renderCustomTheme(loadProject(c.pid), t);
    expect(html.includes(regle)).toBe(true); expect(html).toMatch(/<section data-ct="s[0-9a-f]{8}"[^>]* data-dz-f="faf7f2" data-dz-fin/);
    const envoi = JSON.stringify(customThemeExport(c.pid).spec.customSections);
    expect(envoi).toContain(".shopify-section:has(>.ctw>.dz[data-dz-f="); expect(envoi).toMatch(/<section data-ct=\\"s[0-9a-f]{8}\\" data-dz-f=\\"faf7f2\\" data-dz-fin/);
  }, 120_000);

  it("dans un vrai navigateur : le trou est vu, la règle le referme, deux couleurs différentes gardent chacune leur espace", async () => {
    const css = `.dz{box-sizing:border-box;padding:120px 40px;background:#fff}h2{margin:0}.ctw .sombre{background:#101010;color:#fff}`;
    const page = (l: Partie[]) => `<!doctype html><html><head><style>body{margin:0}${css}${D.unSeulEspace(l)}</style></head><body class="ctw"><main class="tb-pg">${l.map((s) => s.html!.replace("<section", `<section data-ct="${s.uid}"${D.airDe(s)}`).replace("Titre", `Titre ${s.uid}`)).join("")}</main></body></html>`;
    const l = [partie("s00000001"), partie("s00000002"), partie("s00000003", "", "dz sombre")], vu = await controlerPages(page(l), ["home"], { ecrans: ["ordinateur"] });
    if (!vu) return; // Aucun navigateur sur cette machine : rien à mesurer.
    expect(vu.defauts.filter((x) => /un vide de \d+ px/.test(x.quoi)).map((x) => [x.uid, x.quoi])).toEqual([["s00000002", expect.stringMatching(/^un vide de 240 px la sépare de la partie d'avant, de la même couleur/)]]);
    expect(vu.airs.map((x) => [x.fond, x.fin])).toEqual([["ffffff", true], ["ffffff", true], ["101010", true]]);
    const mesurees = l.map((s, i) => D.avecSonAir(s, vu.airs[i])), apres = (await controlerPages(page(mesurees), ["home"], { ecrans: ["ordinateur"], images: true }))!;
    expect(apres.defauts.filter((x) => /vide/.test(x.quoi))).toEqual([]);
    const [un, deux, trois] = apres.vues[0].parties.map((x) => x.hauteur);
    expect(un - deux).toBe(120); expect(trois).toBe(un);
  }, 60_000);
});
