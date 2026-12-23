/**
 * LES ANNONCES DE DÉPART D'UN MÉTIER DE SERVICES (23 décembre 2026). Vu dans la fiche d'une campagne : l'objectif disait « Demandes de devis »
 * et la première annonce « Prendre rendez-vous » ; une accroche finissait par « : », coupée de sa liste. Gratuit, sans IA.
 */
import { describe, expect, it } from "vitest";
import { localAds, localAdStrategy } from "@/lib/engine/ads";
import { runWithLang } from "@/lib/i18n-server";
import type { Project } from "@/lib/projects";

const metier = (contactMode: "booking" | "quote" | "call" | "contact", services = ["Réparation de meubles anciens", "WC et salles d'eau", "Pose de parquet et de plinthes"], area = "Nantes et ses environs") => ({
  id: "p", business: "services", settings: { language: "fr" }, brand: { name: "Atelier Test", audience: "" },
  product: { name: "Menuiserie", category: "Menuiserie", facts: [], sector: "artisan", price: { amount: null } },
  services: { contactMode, phone: "", email: "", area, services: services.map((name, i) => ({ id: `s${i}`, name, description: "" })) },
}) as unknown as Project;
const fr = <T>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);

describe("les annonces de départ d'un métier", () => {
  it("portent le bouton qui va avec sa façon d'être contacté", () => {
    const premiere = (m: Parameters<typeof metier>[0]) => { const a = fr(() => localAds(metier(m), "fr", 1))[0]; return [a.angle, a.cta]; };
    expect(premiere("quote")).toEqual(["Demander un devis", "Demander un devis"]);
    expect(premiere("booking")).toEqual(["Prendre rendez-vous", "Prendre rendez-vous"]);
    expect(premiere("call")).toEqual(["Appeler", "Appeler"]);
    expect(premiere("contact")).toEqual(["Nous contacter", "Nous contacter"]);
  });

  it("ont une accroche qui se lit seule : dix mots au plus, jamais une phrase qui attend la suite", () => {
    const hooks = fr(() => localAdStrategy(metier("quote"), "fr", { count: 3 })).hooks.map((h) => h.text);
    expect(hooks).toEqual(["Réparation de meubles anciens", "Réparation de meubles anciens, WC et salles d'eau", "Nous intervenons : Nantes et ses environs"]);
    for (const h of hooks) { expect(h.split(/\s+/).length).toBeLessThanOrEqual(10); expect(h).not.toMatch(/[:,;·]$| (?:de|et|à|pour|en)$/); }
  });

  it("sans prestation ni zone, rien n'est inventé et rien ne reste vide", () => {
    const vide = metier("quote", [], "");
    for (const a of fr(() => localAds(vide, "fr", 4))) { expect(a.hook ?? a.primary.split("\n")[0]).toBeTruthy(); expect(a.primary).toBeTruthy(); }
    expect(fr(() => localAds(vide, "fr", 1))[0].hook).toBe("Menuiserie");
  });

  it("le plan d'essai dit les réglages avec des mots simples, et garde le nom que le client cherchera chez la régie", () => {
    const large = fr(() => localAdStrategy(metier("quote"), "fr", { count: 2 })).audiences.at(-1)!;
    expect(large.signals).toBe("Ciblage automatique (« Advantage+ » chez Meta) : la régie cherche elle-même, d'après l'image et le texte, qui a des chances de vous contacter");
    expect(JSON.stringify(fr(() => localAdStrategy(metier("quote"), "fr", { count: 2 })))).not.toMatch(/algorithme|créations 9:16/);
  });
});
