import { describe, expect, it } from "vitest";
import { contenusDuMetier } from "@/lib/metier-contenus";
import { ALLERGENES, AUCUN_ALLERGENE, ecrireAllergenes, ligneAllergenes, lireAllergenes } from "@/lib/allergenes";
import { avecBlocObligatoire, BLOC_OBLIGATOIRE_SHOPIFY, blocObligatoire, descriptionComplete, estAlimentaire, lignePrixUnite, manquePourVendre, prixALUnite, sansBloc } from "@/lib/products/infos-obligatoires";
import { avecPrixProuve, type PreuvePrix } from "@/lib/products/prix-prouve";
import { lignesMentions, mentionsManquantes, pourcentageHonoraires, SANS_MENTIONS } from "@/lib/biens-mentions";
import { enHtml, enTexte } from "@/lib/products/texte-description";

// Onglets des métiers (22 décembre 2026) : règles de la loi appliquées sans IA, onglets qui suivent ce que fait le client.
const fiche = { title: "Écharpe", price: 4800, categories: [], tags: [], productType: "", alimentaire: null, contenance: null, securite: null } as never as Parameters<typeof estAlimentaire>[0];

describe("les onglets suivent le métier", () => {
  it.each([
    ["Agence immobilière à Nantes", "biens"], ["Restaurant de quartier", "carte"], ["Plomberie et chauffage", "realisations"],
  ])("%s : l'onglet « %s », et lui seul", (texte, attendu) => {
    const c = contenusDuMetier({ business: "services", texte });
    expect(Object.entries(c).filter(([, v]) => v).map(([k]) => k)).toEqual([attendu]);
  });
  it("une boutique n'en a aucun, sauf si elle a déjà des contenus : rien ne disparaît", () => {
    expect(contenusDuMetier({ business: "products", texte: "Restaurant" })).toEqual({ biens: false, carte: false, realisations: false });
    expect(contenusDuMetier({ business: "products", texte: "", deja: { carte: true } }).carte).toBe(true);
  });
});

describe("les quatorze allergènes", () => {
  it("cochés puis relus à l'identique, avec une précision", () => {
    expect(ALLERGENES).toHaveLength(14);
    const coches = [ALLERGENES[0].cle, ALLERGENES[6].cle];
    const l = lireAllergenes(ecrireAllergenes({ coches, aucun: false, precision: "traces de sésame" }));
    expect(l.coches).toEqual(expect.arrayContaining(coches));
    expect(l.aucun).toBe(false);
  });
  it("rien de coché : la carte dit de demander, jamais « sans allergène »", () => {
    expect(ligneAllergenes("")).toContain("demandez-nous");
    expect(ligneAllergenes(AUCUN_ALLERGENE)).toContain("aucun des 14");
  });
});

describe("prix au kilo ou au litre, fabricant", () => {
  it("se calcule tout seul", () => {
    expect(prixALUnite(600, { quantite: 250, unite: "g" })).toEqual({ centimes: 2400, par: "kg" });
    expect(prixALUnite(1200, { quantite: 75, unite: "cl" })).toEqual({ centimes: 1600, par: "L" });
    expect(lignePrixUnite(600, { quantite: 250, unite: "g" }).replace(/\u00a0/g, " ")).toBe("250 g · 24,00 € le kilo");
  });
  it("le fabricant manque pour un objet, jamais pour un aliment ; le choix du client l'emporte sur les mots", () => {
    expect(manquePourVendre(fiche)).toHaveLength(3);
    expect(manquePourVendre({ ...fiche, alimentaire: true })).toEqual([]);
    expect(estAlimentaire({ ...fiche, title: "Confiture de fraise", alimentaire: false })).toBe(false);
  });
  it("les lignes s'ajoutent une fois à la description, sans code venu du client, et se retirent", () => {
    const d = { ...fiche, description_html: "<p>Douce.</p>", securite: { fabricant: "Atelier <b>Sud</b>", adresse: "1 rue A", courriel: "a@b.test", responsableUE: "", reference: "", avertissements: "" } };
    const une = descriptionComplete(d as never), deux = descriptionComplete({ ...d, description_html: une } as never);
    expect(deux).toBe(une);
    expect(une).toContain("Atelier &lt;b&gt;Sud&lt;/b&gt;");
    expect(sansBloc(une)).toBe("<p>Douce.</p>");
    expect(blocObligatoire(fiche as never)).toBe("");
  });
});

describe("sur la page du produit faite par SINA", () => {
  it("les lignes suivent la livraison et les retours, une seule fois ; Shopify les relit dans la description", () => {
    const html = '<section class="tn tn-achat" data-tn-achat><ul class="tn-reperes"><li>Livraison</li></ul><i></i></section>';
    const bloc = blocObligatoire({ ...fiche, contenance: { quantite: 250, unite: "g" } } as never);
    const une = avecBlocObligatoire(html, bloc);
    expect(une.indexOf("le kilo")).toBeGreaterThan(une.indexOf("Livraison"));
    expect(avecBlocObligatoire(une, bloc)).toBe(une);
    expect(avecBlocObligatoire(html, "")).toBe(html);
    expect(avecBlocObligatoire(html, BLOC_OBLIGATOIRE_SHOPIFY)).toContain("product.description contains");
  });
});

describe("prix barré", () => {
  const p = { id: "p", data: { price: 2000, compareAt: 3000 }, variants: [] } as unknown as Parameters<typeof avecPrixProuve>[1];
  const preuve = (plusBas: number): Record<string, PreuvePrix> => ({ p: { compareAt: 3000, plusBas, at: 1, mots: "" } });
  it("sans preuve, rien n'est barré ; avec elle, c'est le plus bas des 30 jours qui l'est", () => {
    expect(avecPrixProuve("x", p, {}).data.compareAt).toBeNull();
    expect(avecPrixProuve("x", p, preuve(2600)).data.compareAt).toBe(2600);
    expect(avecPrixProuve("x", p, preuve(1900)).data.compareAt).toBeNull();
  });
});

describe("annonces de biens", () => {
  const bien = { type: "appartement", demo: false, price: 210000, fees: "", dpe: "", ges: "", mentions: SANS_MENTIONS } as never;
  it("ce qui manque se dit en clair ; un bien d'exemple en est dispensé", () => {
    const m = mentionsManquantes("vente", bien);
    expect(m).toContain("qui paie les honoraires");
    expect(m).toContain("si le bien est en copropriété");
    expect(mentionsManquantes("vente", { ...(bien as object), demo: true } as never)).toEqual([]);
  });
  it("le pourcentage d'honoraires et la phrase sur les risques", () => {
    expect(pourcentageHonoraires(210000, 200000)).toBe(5);
    expect(lignesMentions("location", bien).join()).toContain("georisques.gouv.fr");
  });
});

describe("la description en texte simple", () => {
  it("ne montre jamais de code, et revient sans rien perdre", () => {
    const html = "<p>Laine douce.</p><ul><li>Lavable</li><li>Fait main &amp; solide</li></ul>";
    expect(enTexte(html)).toBe("Laine douce.\n\n- Lavable\n- Fait main & solide");
    expect(enHtml(enTexte(html))).toBe(html);
    expect(enHtml("<script>x</script>")).toBe("<p>&lt;script&gt;x&lt;/script&gt;</p>");
  });
});

describe("offres et promesses", () => {
  it("un aliment : 34 % de remise au plus, « 2 achetés, 1 offert » permis, « 1 acheté, 1 offert » refusé ; un objet n'est pas concerné", async () => {
    const { offresRefusees } = await import("@/lib/syna-agent/product-features");
    const the = [{ data: { title: "Thé vert en vrac" } }] as never, tasse = [{ data: { title: "Tasse à thé" } }] as never;
    const bogo = (buy: number, free: number) => ({ quantity: { kind: "bogo", buy, free } }) as never;
    expect(offresRefusees(bogo(2, 1), the)).toEqual([]);
    expect(offresRefusees(bogo(1, 1), the)).toHaveLength(1);
    expect(offresRefusees({ promo: { pct: 40 } } as never, the)).toHaveLength(1);
    expect(offresRefusees({ promo: { pct: 40 } } as never, tasse)).toEqual([]);
  });

  it("« écologique » est refusé même si le client l'a écrit ; un fait précis passe", async () => {
    const { lintClaims } = await import("@/lib/ai/tasks");
    const { account, project } = await import("./conversation209-fixtures");
    const { loadProject } = await import("@/lib/projects");
    const p = loadProject(await project(await account()));
    expect(lintClaims({ a: "Une toile écologique." }, p, { facts: ["toile écologique"] }).map((x) => x.term)).toContain("écologique");
    expect(lintClaims({ a: "Une toile à 80 % de coton recyclé." }, p, { facts: ["80 % de coton recyclé"] })).toEqual([]);
  });
});
