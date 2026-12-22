/** Une coordonnée donnée ou changée après la composition se voit partout sur un site au thème du Studio, tout de suite. */
import { describe, expect, it } from "vitest";
import { avecCoordonnees, remplaceCoordonnees, remplacePrestations } from "@/lib/sites/coordonnees-du-theme";
import type { ThemeSpec } from "@/lib/theme/spec";

const spec = (texte: string) => ({ templates: { index: { sections: { a: { type: "x", settings: { text: texte }, blocks: { b: { type: "y", settings: { label: texte } } } } }, order: ["a"] } }, store: { pages: [{ handle: "contact", title: "Contact", body_html: `<p>${texte}</p>` }], policies: [] } }) as unknown as ThemeSpec;
const lu = (s: ThemeSpec) => JSON.stringify(s);

describe("les coordonnées du thème suivent la fiche", () => {
  it("ce qui manquait se remplit ; ce qu'on ne sait pas reste à compléter", () => {
    const s = spec("[À compléter : adresse d'accueil] · [À compléter : zone d'intervention de l'entreprise] · [À compléter : tarifs des prestations]");
    const out = avecCoordonnees(s, { address: "3 rue du Port, 44000 Nantes", area: "Nantes & environs" });
    expect(lu(out)).toContain("3 rue du Port, 44000 Nantes");
    expect(lu(out)).toContain("Nantes &amp; environs</p>".slice(0, 12));
    expect(lu(out)).not.toMatch(/adresse d'accueil|zone d'intervention/);
    expect(lu(out)).toContain("tarifs des prestations");
  });
  it("une adresse discrète ne s'écrit jamais ; l'adresse du médiateur ou du siège n'est pas la sienne", () => {
    const s = spec("[À compléter : adresse d'accueil] [À compléter : médiateur de la consommation, son adresse et son site]");
    expect(avecCoordonnees(s, { address: "3 rue du Port", addressDiscreet: true })).toBe(s);
    expect(lu(avecCoordonnees(s, { address: "3 rue du Port" }))).toContain("médiateur");
  });
  it("un téléphone changé est remplacé sous toutes ses écritures, y compris le lien d'appel ; un autre numéro reste", () => {
    const s = spec('<a href=\\"tel:+33612345678\\">06 12 34 56 78</a> ou 01 02 03 04 05');
    const out = lu(remplaceCoordonnees(s, [["06.12.34.56.78", "07 00 00 00 01"]]));
    expect(out).toContain("tel:0700000001");
    expect(out).toContain("07 00 00 00 01");
    expect(out).not.toContain("06 12 34 56 78");
    expect(out).toContain("01 02 03 04 05");
  });
  it("une zone changée ne touche pas la même ville écrite dans une adresse", () => {
    expect(lu(remplaceCoordonnees(spec("Nantes"), [["Nantes", "Nantes et Rezé", "entier"]]))).toContain("Nantes et Rezé");
    const s = spec("3 rue du Port, 44000 Nantes");
    expect(remplaceCoordonnees(s, [["Nantes", "Nantes et Rezé", "entier"]])).toBe(s);
  });
  it("un prix changé suit sa prestation seulement, même si une autre a le même prix", () => {
    const s = { templates: { index: { sections: { a: { type: "x", settings: {}, blocks: { un: { type: "y", settings: { title: "Coupe", price: "À partir de 30 €" } }, deux: { type: "y", settings: { title: "Couleur", price: "30 €" } } } } }, order: ["a"] } }, store: {} } as unknown as ThemeSpec;
    const avant = [{ key: "1", name: "Coupe", price: "30 €" }, { key: "2", name: "Couleur", price: "30 €" }];
    const out = remplacePrestations(s, avant, [{ key: "1", name: "Coupe et soin", price: "35 €" }, avant[1]]) as never as { templates: { index: { sections: { a: { blocks: Record<string, { settings: Record<string, string> }> } } } } };
    const b = out.templates.index.sections.a.blocks;
    expect(b.un.settings).toEqual({ title: "Coupe et soin", price: "À partir de 35 €" });
    expect(b.deux.settings.price).toBe("30 €");
    expect(remplacePrestations(s, avant, avant)).toBe(s);
  });
  it("sans changement, le thème est rendu tel quel (aucune version inutile)", () => {
    const s = spec("Bonjour");
    expect(remplaceCoordonnees(s, [["ancien@exemple.test", "nouveau@exemple.test"]])).toBe(s);
  });
  it("tous les thèmes : le mot devant le trou, le trou qui se nomme, et les champs restés vides", () => {
    const c = { phone: "06 12 34 56 78", email: "a@exemple.test", address: "3 rue du Port, 44000 Nantes" };
    const t = lu(avecCoordonnees(spec("<p>Adresse : [À renseigner]<br>Téléphone : [À renseigner]</p>"), c));
    expect(t).toContain("Adresse : 3 rue du Port, 44000 Nantes<br>Téléphone : 06 12 34 56 78");
    expect(lu(avecCoordonnees(spec("<p>[Adresse à renseigner]<br>[Ville]<br>Tél. : [À renseigner]</p>"), c))).toContain("<p>3 rue du Port, 44000 Nantes<br>Tél. : 06 12 34 56 78</p>");
    expect(lu(avecCoordonnees(spec("contactez-nous à [À renseigner]."), c))).toContain("contactez-nous à a@exemple.test.");
    expect(lu(avecCoordonnees(spec("Jours de fermeture : [À renseigner]"), c))).toContain("[À renseigner]");
    const vide = { templates: { contact: { sections: { a: { type: "ts-contact", settings: { address: "", phone: "01 02 03 04 05", todo_label: "[À renseigner]" } }, b: { type: "practical-info", settings: { phone: "" } } }, order: ["a", "b"] } }, store: {} } as unknown as ThemeSpec;
    const r = avecCoordonnees(vide, c).templates as unknown as { contact: { sections: Record<string, { settings: Record<string, string> }> } };
    expect(r.contact.sections.a.settings).toMatchObject({ address: c.address, phone: "01 02 03 04 05", email: c.email });
    expect(r.contact.sections.b.settings.phone).toBe("");
    const discret = avecCoordonnees(vide, { ...c, area: "Nantes et alentours", addressDiscreet: true }).templates as unknown as typeof r;
    expect(discret.contact.sections.a.settings.address).toBe("Nantes et alentours");
  });
  it("les mentions écrites sans crochets suivent aussi la fiche", () => {
    const c = { phone: "06 12 34 56 78", email: "a@exemple.test" };
    expect(lu(avecCoordonnees(spec("Téléphone à renseigner"), c))).toContain('"text":"06 12 34 56 78"');
    expect(lu(avecCoordonnees(spec("E-mail : à renseigner"), c))).toContain("E-mail : a@exemple.test");
    expect(lu(avecCoordonnees(spec("Coordonnées à renseigner"), c))).toContain("06 12 34 56 78 · a@exemple.test");
    expect(lu(avecCoordonnees(spec("Horaires à renseigner"), c))).toContain("Horaires à renseigner");
    expect(lu(avecCoordonnees(spec("Dites-nous l'adresse à préciser dans votre message"), c))).toContain("l'adresse à préciser dans votre message");
  });
  it("la page Contact de l'immobilier suit la fiche ; une consigne sur les visuels devient une mention pour le visiteur", () => {
    const c = { phone: "06 12 34 56 78", email: "a@exemple.test", address: "3 rue du Port, 44000 Nantes" };
    const re = { templates: { c: { sections: { a: { type: "re-form", settings: { address: "", hours: "" } } }, order: ["a"] } }, store: {} } as unknown as ThemeSpec;
    const r = (avecCoordonnees(re, c).templates as unknown as { c: { sections: { a: { settings: Record<string, string> } } } }).c.sections.a.settings;
    expect(r).toMatchObject({ address: c.address, phone: c.phone, email: c.email, hours: "" });
    expect(lu(avecCoordonnees(spec("Visuels de démonstration à remplacer<br>par vos réalisations."), c))).toContain("\"Images d'illustration.\"");
  });
});
