/** Panneau d'une section : les mots, les boutons et les images d'abord ; le reste sous « Plus de réglages ». */
import { describe, expect, it } from "vitest";
import { essentiels, texteRicheNet } from "@/components/studio/section-settings";
import { sansCoulisses } from "@/components/studio/theme-gallery";
import { readFileSync } from "node:fs";
import { produitsVivants } from "@/lib/products/catalog";

describe("réglages d'une section", () => {
  it("montre d'abord ce que le client voit, jamais le fil d'Ariane ni les tailles", () => {
    const S = [{ type: "header", label: "Fil" }, { type: "text", id: "crumb_label" }, { type: "text", id: "heading" }, { type: "text", id: "heading_mobile" }, { type: "textarea", id: "text" }, { type: "text", id: "button_label" }, { type: "url", id: "button_link" }, { type: "url", id: "button2_link" }, { type: "text", id: "image_asset" }, { type: "range", id: "title_size" }, { type: "text", id: "eyebrow" }];
    const vus = essentiels(S as never, { crumb_label: "Vous êtes ici", heading: "Un titre", text: "Un texte", button_label: "Réserver", button_link: "/contact", image_asset: "a.webp", eyebrow: "" }).map((s) => s.id);
    expect(vus).toEqual(["heading", "text", "button_label", "button_link", "image_asset"]);
  });
  it("un texte se modifie sans balise : ce que tape le client redevient un texte de site propre", () => {
    expect(texteRicheNet("Bonjour<div>Suite <b>forte</b></div>")).toBe("<p>Bonjour</p><p>Suite <strong>forte</strong></p>");
    expect(texteRicheNet('<p style="color:red" onclick="x()">Salut<br></p><p><br></p>')).toBe("<p>Salut<br></p>");
    expect(texteRicheNet('<p>Voir <a href="/pages/contact">ici</a><script>alert(1)</script></p>')).toBe('<p>Voir <a href="/pages/contact">ici</a>alert(1)</p>');
    expect(texteRicheNet("<div>Un</div><div>Deux</div>", true)).toBe("Un<br>Deux");
    expect(texteRicheNet("<p><br></p>")).toBe("");
  });
  it("la galerie ne dit jamais comment le thème a été fabriqué", () => {
    const textes = [...readFileSync("src/lib/theme/reference-themes.ts", "utf8").matchAll(/^\s*description: "([^"]+)"/gm)].map((m) => sansCoulisses(m[1]));
    expect(textes.length).toBeGreaterThan(5);
    for (const x of textes) { expect(x).not.toMatch(/d'après|maquette|octobre/i); expect(x).not.toMatch(/\S:\s/); }
  });
  it("un produit retiré du catalogue laisse sa place à un vrai produit, sans garder les mots de l'ancien", () => {
    const t = { index: { order: ["s"], sections: { s: { type: "x", settings: {}, block_order: ["a", "b", "c"], blocks: { a: { type: "p", settings: { product: "parti", title: "Ancien titre", style: "card" } }, b: { type: "p", settings: { product: "un" } }, c: { type: "p", settings: { product: "parti-aussi" } } } } } } } as never;
    const s = (produitsVivants(t, ["un", "deux"]) as never as { index: { sections: { s: { block_order: string[]; blocks: Record<string, { settings: unknown }> } } } }).index.sections.s;
    expect(s.block_order).toEqual(["a", "b"]);
    expect(s.blocks.a.settings).toEqual({ product: "deux", style: "card" });
    expect(produitsVivants(t, ["un", "parti", "parti-aussi"])).toBe(t);
  });
});
