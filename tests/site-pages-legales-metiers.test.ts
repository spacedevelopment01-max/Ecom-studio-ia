/** Pages légales des thèmes de métier : la fiche de l'entreprise les remplit, un texte du client reste, rien n'est inventé. */
import { describe, expect, it } from "vitest";
import { avecPagesLegales, rubriques } from "@/lib/sites/pages-legales";
import type { ThemeSpec } from "@/lib/theme/spec";

const c = { services: true, legalName: "Atelier d'essai", forme: "SARL", capital: "1 000 €", address: "3 rue du Port, 44000 Nantes", email: "a@exemple.test", phone: "06 12 34 56 78", siret: "12345678900012", directeur: "Camille Essai", hebergeur: "Hébergeur d'essai, Paris, 01 00 00 00 00", mediateur: "Médiateur d'essai, Paris, mediateur.test" };
const rendu = (type: string, settings: object, blocks: Record<string, object> = {}, qui: object = c) => ((avecPagesLegales({ language: "fr", templates: { "page.x": { sections: { a: { type, settings, blocks, block_order: Object.keys(blocks) } }, order: ["a"] } }, store: {} } as unknown as ThemeSpec, qui as typeof c).templates as never as Record<string, { sections: Record<string, { settings: Record<string, string>; blocks: Record<string, { settings: Record<string, string> }>; block_order: string[] }> }>)["page.x"]).sections.a;
const TROU = /renseigner|compléter|préciser/i;

describe("pages légales des thèmes de métier", () => {
  it("salon et cabinet : le texte s'écrit, l'encadré provisoire s'en va", () => {
    for (const t of ["an-legal", "pa-legal"]) for (const [i, mot] of [[1, "SIREN 123 456 789"], [2, "CNIL"], [3, "prestations"], [4, "cookies"]] as const) {
      const r = rendu(t, { current: i, heading: "x", body: "<p>[À renseigner]</p>", notice_title: "Contenu à compléter avant publication", notice_text: "<p>à renseigner</p>" });
      expect(r.settings.body, `${t} ${i}`).toContain(mot); expect(r.settings.notice_title).toBe("");
      expect(r.settings.body).not.toMatch(TROU);
    }
  });
  it("un texte rédigé par le client garde ses mots", () => {
    expect(rendu("an-legal", { current: 3, body: "<p>Mes conditions à moi.</p>", notice_title: "Contenu à compléter avant publication" }).settings).toMatchObject({ body: "<p>Mes conditions à moi.</p>", notice_title: "" });
    const r = rendu("ts-legal", { current: 4 }, { a: { type: "item", settings: { title: "Mesure", value: "[À renseigner]", text: "<p>Désactivée sans accord.</p>" } } });
    expect(r.block_order).toEqual(["a"]); expect(r.blocks.a.settings).toMatchObject({ value: "", text: "<p>Désactivée sans accord.</p>" });
  });
  it("restaurant, artisan, électricien, agence : toutes les rubriques sont remplies", () => {
    const item = { type: "item", settings: { title: "Éditeur", value: "[À renseigner]", text: "<p>Contenu à compléter avant publication.</p>" } };
    const part = { type: "part", settings: { title: "Éditeur du site", anchor: "editeur", items: "Nom : À renseigner" } }, row = { type: "row", settings: { label: "Éditeur", value: "À renseigner" } }, tab = { type: "tab", settings: { title: "Mentions légales", body: "<p><em>[À renseigner]</em></p>" } };
    for (const [t, s, b] of [["ts-legal", { current: 1 }, item], ["ap-legal", { kind: "mentions", notice_title: "Structure à compléter avant publication" }, part], ["ph-legal", { heading: "Mentions [y]légales[/y]" }, row], ["re-legal", { notice: "à compléter" }, tab]] as const) {
      const r = rendu(t, s, { x: b }), tout = JSON.stringify(r);
      expect(tout, t).toContain("Atelier d'essai"); expect(tout, t).toContain("Médiateur d'essai"); expect(tout, t).not.toMatch(TROU);
    }
  });
  it("ce que la fiche ne dit pas reste à compléter, jamais inventé", () => {
    expect(rubriques("Mentions légales", { services: true, legalName: "X" }).map((x) => x.texte).join("")).toContain("[À compléter : numéro SIRET]");
  });
  it("un accès non décrit se cache", () => expect(rendu("ts-contact", { address: "x" }).settings.hide_empty).toBe(true));
  it("le lien de rétractation n'est jamais pris pour un secret, et l'export reste possible", async () => {
    const { secretValues } = await import("@/lib/cms-v2/checks");
    process.env.__NEXT_PRIVATE_ORIGIN = "http://localhost:3500"; process.env.ESSAI_API_KEY = "une-vraie-cle-privee";
    expect(secretValues()).not.toContain("http://localhost:3500"); expect(secretValues()).toContain("une-vraie-cle-privee");
    delete process.env.__NEXT_PRIVATE_ORIGIN; delete process.env.ESSAI_API_KEY;
  });
  it("une phrase provisoire sans crochets bloque la mise en ligne", async () => {
    const { publishBlockers } = await import("@/lib/sites/publish");
    const page = (x: string) => publishBlockers({ pages: new Map([["/", `<title>A</title><p>${x}</p>`]]) } as never);
    expect(page("Téléphone à renseigner")).toHaveLength(1); expect(page("Structure à compléter avant publication.")).toHaveLength(1); expect(page("À préciser par le restaurant.")).toHaveLength(1);
    expect(page("Dites-nous ce qui reste à préciser, nous vous rappelons.")).toHaveLength(0);
  });
});
