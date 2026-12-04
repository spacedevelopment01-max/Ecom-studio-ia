// Le thème Shopify de Clap (fabrique-videos/theme-shopify) : l'accueil du site de vente, découpé en parties modifiables
// dans l'éditeur de Shopify, avec les offres branchées sur les vrais produits (4 décembre 2026 : « tu peux me faire
// l'accueil pour shopify ? donc en vrai theme »).
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const T = path.resolve(import.meta.dirname, "../fabrique-videos/theme-shopify");
const lire = (f: string) => fs.readFileSync(path.join(T, f), "utf8");

describe("le thème Shopify de Clap", () => {
  it("a les fichiers obligatoires d'un thème Shopify", () => {
    for (const f of ["layout/theme.liquid", "config/settings_schema.json", "templates/index.json", "templates/product.json",
      "templates/cart.json", "templates/page.conditions.json", "templates/page.mentions.json", "locales/fr.default.json"])
      expect(fs.existsSync(path.join(T, f)), f).toBe(true);
    const l = lire("layout/theme.liquid");
    expect(l).toContain("{{ content_for_header }}");
    expect(l).toContain("{{ content_for_layout }}");
  });
  it("l'accueil range ses parties dans l'ordre de la page, et chacune existe", () => {
    const idx = JSON.parse(lire("templates/index.json"));
    expect(idx.order.length).toBeGreaterThanOrEqual(16);
    expect(idx.order.slice(0, 3)).toEqual(["ouverture", "demo", "machine"]);
    expect(idx.order.at(-1)).toBe("final");
    for (const k of idx.order) expect(fs.existsSync(path.join(T, "sections", idx.sections[k].type + ".liquid")), k).toBe(true);
  });
  it("les offres prennent le prix et le paiement du vrai produit", () => {
    const s = fs.readdirSync(path.join(T, "sections")).map((f) => lire("sections/" + f)).join("\n");
    expect(s).toMatch(/"type": ?"product"/);
    expect(s).toContain("/cart/");
    expect(s).toContain("request.design_mode");
  });
  it("le client ne lit jamais « démo du site » ni « maquette »", () => {
    const tout = ["templates/index.json", ...fs.readdirSync(path.join(T, "sections")).map((f) => "sections/" + f)].map(lire).join("\n");
    expect(tout).not.toMatch(/démo du site|maquette|page de démonstration/i);
  });
  it("les aperçus des 26 styles sont dans le thème, les vidéos complètes se choisissent dans les Fichiers", () => {
    const a = fs.readdirSync(path.join(T, "assets"));
    expect(a.filter((f) => /^v-.+-apercu\.mp4$/.test(f)).length).toBe(26);
    expect(lire("sections/clap-styles.liquid")).toMatch(/"type": ?"video"/);
  });
});
