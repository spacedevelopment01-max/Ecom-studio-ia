import { describe, expect, it } from "vitest";
import { hypothese, initial, rentabilite } from "@/lib/gestion/marges";
import { action, calcul, decalage, jour } from "@/lib/gestion/modele";

describe("Gestion · seuils et rentabilité en centimes", () => {
  const cas = {
    ...initial,
    nom: "Coffret",
    prix: 12000,
    achat: 3500,
    port: 600,
    emballage: 150,
    autres: 200,
    fraisFixes: 50,
    commission: 250,
    taxes: 200,
    publicite: 1300,
    charges: 100000,
    objectif: 200000,
    ventes: 100,
  };
  it("sépare les coûts sur le HT et sur le TTC, le plafond de pub, le prix et le volume", () => {
    const r = rentabilite(cas);
    expect(r).toMatchObject({
      ttc: 12000,
      ht: 10000,
      tva: 2000,
      commission: 300,
      taxes: 200,
      cout: 5000,
      avantPub: 5000,
      marge: 3700,
      cacMax: 5000,
      cacCible: 2000,
      apresCharges: 270000,
      revient: 7300,
      pointMort: 28,
      ventesCible: 82,
    });
    expect(rentabilite({ ...cas, prix: r.conseille! }).apresCharges).toBeGreaterThanOrEqual(cas.objectif);
    expect(rentabilite({ ...cas, remise: r.promotion! }).apresCharges).toBeGreaterThanOrEqual(cas.objectif);
    expect(rentabilite({ ...cas, publicite: r.cacCible }).apresCharges).toBe(cas.objectif);
    expect(rentabilite({ ...cas, publicite: r.cacMax }).marge).toBe(0);
  });
  it("la remise est appliquée hors port et les frais sont prélevés après remise", () => {
    const r = rentabilite({ ...cas, portFacture: 600, remise: 2500 });
    expect(r).toMatchObject({ ttc: 9600, ht: 8000, commission: 240, taxes: 160, marge: 1800 });
  });
  it("un volume supérieur ne compense pas une perte par vente", () => {
    expect(rentabilite({ ...cas, prix: 1000 })).toMatchObject({ pointMort: null, ventesCible: null, promotion: null });
    expect(rentabilite({ ...cas, commission: 10000 })).toMatchObject({ seuil: null, conseille: null });
    expect(
      rentabilite({
        ...cas,
        prix: 10000,
        achat: 10000,
        tva: 0,
        port: 0,
        emballage: 0,
        autres: 0,
        fraisFixes: 0,
        commission: 0,
        taxes: 0,
        publicite: 0,
      }),
    ).toMatchObject({ marge: 0, ventesCible: null });
  });
  it("ne conseille jamais un prix insuffisant, même près des sauts d’arrondi", () => {
    for (let i = 1; i <= 180; i++) {
      const p = {
        ...cas,
        prix: 37000 + i,
        portFacture: i * 3,
        commission: (i * 11) % 2500,
        ventes: i,
        tva: [0, 550, 1000, 2000][i % 4],
        taxes: (i * 17) % 2300,
      };
      const r = rentabilite(p);
      expect(r.conseille).not.toBeNull();
      for (let j = 0; j < 4; j++)
        expect(rentabilite({ ...p, prix: r.conseille! + j }).apresCharges).toBeGreaterThanOrEqual(p.objectif);
      if (r.promotion !== null)
        expect(rentabilite({ ...p, remise: r.promotion }).apresCharges).toBeGreaterThanOrEqual(p.objectif);
      expect(rentabilite({ ...p, prix: r.seuil! }).marge).toBeGreaterThanOrEqual(0);
    }
  });
  it("refuse les prix négatifs, les ventes nulles et les fractions de centime", () => {
    for (const x of [{ prix: -1 }, { port: 2.5 }, { ventes: 0 }, { commission: 10001 }, { nom: " " }])
      expect(hypothese.safeParse({ ...cas, ...x }).success).toBe(false);
  });
  it("arrondit une seule fois la TVA par taux, après conversion des millièmes et remise", () => {
    const l = { libelle: "test", unite: "kg", prixHT: 101, tva: 550, milli: 1500, remise: 1000 };
    expect(
      calcul([
        l,
        { ...l, milli: 1000, prixHT: 3, remise: 0, tva: 2000 },
        { ...l, milli: 1000, prixHT: 3, remise: 0, tva: 2000 },
      ]),
    ).toMatchObject({
      ht: 143,
      tva: [
        { taux: 5.5, montant: 8 },
        { taux: 20, montant: 1 },
      ],
      ttc: 152,
    });
  });
  it("utilise le jour français et refuse les dates inexistantes", () => {
    expect(jour(Date.parse("2026-07-14T22:05:00Z"))).toBe("2026-07-15");
    expect(decalage("2028-02-28", 1)).toBe("2028-02-29");
    expect(
      action.safeParse({ op: "convertir", id: "a", version: 1, execution: "2026-02-29", echeance: "2026-03-10" }).success,
    ).toBe(false);
  });
});
