/**
 * LES PHOTOS D'UN SITE DE SINA CHEZ SHOPIFY (23 décembre 2026) : en WebP partout où le Studio les sert, elles partent en JPEG dans le fichier du
 * thème, ou en PNG quand elles ont du transparent ; leur nom suit partout. Rien d'officiel ne garantit le WebP dans un thème Shopify.
 */
import { unzipSync, strFromU8 } from "fflate";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { assetUrl, saveAsset } from "@/lib/library";
import { runWithLang } from "@/lib/i18n-server";
import { exportShopify } from "@/lib/cms-v2/adapters/shopify";
import { customThemeExport } from "@/lib/syna-agent/custom-theme/install";
import * as S from "@/lib/syna-agent/custom-theme/theme";
import { createProduct } from "@/lib/products/catalog";
import { libraryLoader } from "@/lib/theme/loader";
import { account, project } from "./conversation209-fixtures";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
describe("les photos chez Shopify", () => {
  it("opaque : JPEG ; avec du transparent : PNG ; plus un seul WebP cité, et l'aperçu du Studio garde le sien", async () => {
    const u = await account(), pid = project(u, "products") as string;
    createProduct(pid, { title: "Vase Brume", price: 4900, status: "active" } as never);
    const poser = async (nom: string, alpha: number) => (await saveAsset({ projectId: pid, userId: u.id, data: await sharp({ create: { width: 1200, height: 900, channels: 4, background: { r: 190, g: 140, b: 90, alpha } } }).png().toBuffer(), name: nom, mime: "image/png", role: "scene", kind: "image", origin: "ai" } as never)).id;
    const scene = await poser("scene.png", 1), detoure = await poser("detoure.png", 0.4);
    const t: any = S.applyStructure({ version: 1, family: "classique", style: "classique", header: null, footer: null, search: null, pages: [], rev: 0, at: Date.now() } as never, [{ op: "page", key: "home", label: "Accueil" }, { op: "add", page: "home", section: "tn-presentation" }] as never);
    const s = t.pages[0].sections[0];
    s.clientTexts = true; s.html = `<section class="tn tn-presentation"><h1>Des vases tournés à la main.</h1><img src="${assetUrl({ id: scene })}" alt="Un vase"><img src="${assetUrl({ id: detoure })}" alt="Un vase détouré"></section>`;
    S.saveCustomTheme(pid, t);
    const spec = fr(() => customThemeExport(pid)).spec, noms = Object.keys(spec.files).filter((f) => f.startsWith("tn-"));
    expect(noms.length).toBeGreaterThanOrEqual(2); expect(noms.every((f) => f.endsWith(".webp"))).toBe(true);
    const r = await fr(() => exportShopify(spec, libraryLoader)), z = unzipSync(new Uint8Array(r.zip)), images = Object.keys(z).filter((p) => /^assets\/tn-/.test(p) && /\.(jpg|png|webp)$/.test(p));
    expect(images.map((p) => p.split(".").pop()).sort()).toEqual(["jpg", "png"]);
    for (const p of images) expect((await sharp(z[p]).metadata()).format, p).toBe(p.endsWith("jpg") ? "jpeg" : "png");
    const textes = Object.entries(z).filter(([p]) => /\.(liquid|json|css|js)$/.test(p)).map(([, d]) => strFromU8(d)).join("\n");
    expect(textes).not.toMatch(/tn-[\w-]+\.webp/);
    for (const p of images) expect(textes, p).toContain(p.replace("assets/", ""));
    expect(r.media).toEqual(expect.arrayContaining(noms));
  }, 60_000);
});
