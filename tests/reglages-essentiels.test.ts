/** Panneau d'une section : les mots, les boutons et les images d'abord ; le reste sous « Plus de réglages ». */
import { describe, expect, it } from "vitest";
import { essentiels } from "@/components/studio/section-settings";

describe("réglages d'une section", () => {
  it("montre d'abord ce que le client voit, jamais le fil d'Ariane ni les tailles", () => {
    const S = [{ type: "header", label: "Fil" }, { type: "text", id: "crumb_label" }, { type: "text", id: "heading" }, { type: "text", id: "heading_mobile" }, { type: "textarea", id: "text" }, { type: "text", id: "button_label" }, { type: "url", id: "button_link" }, { type: "url", id: "button2_link" }, { type: "text", id: "image_asset" }, { type: "range", id: "title_size" }, { type: "text", id: "eyebrow" }];
    const vus = essentiels(S as never, { crumb_label: "Vous êtes ici", heading: "Un titre", text: "Un texte", button_label: "Réserver", button_link: "/contact", image_asset: "a.webp", eyebrow: "" }).map((s) => s.id);
    expect(vus).toEqual(["heading", "text", "button_label", "button_link", "image_asset"]);
  });
});
