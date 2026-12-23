/**
 * LE PIED DE PAGE SUIT LE SITE (23 décembre 2026, vu à l'écran : « Toute la boutique » pour un seul fauteuil, « Paiement : à
 * compléter » que rien ne demande au client, et une livraison déjà donnée redemandée dans le panier). Aucune IA.
 */
import { describe, expect, it } from "vitest";
import { PIEDS } from "@/lib/syna-agent/custom-theme/tenue-coque";
import { libSection } from "@/lib/syna-agent/custom-theme/library";
import { withTenueCart, withTenuePaiements, withTenueSite } from "@/lib/syna-agent/custom-theme/tenue-data";
import { markMissing } from "@/lib/syna-agent/custom-theme/tenue";
import { sansLiensMorts } from "@/lib/syna-agent/custom-theme/destination-probable";
import { liensDuPied, piedDuSite } from "@/lib/syna-agent/dessin/pied";
import { pagesDuSite, type Metier } from "@/lib/syna-agent/dessin/pages";

const metier = (x: Partial<Metier>): Metier => ({ boutique: false, produits: 0, biens: 0, plats: 0, realisations: 0, rendezVous: false, ...x });
const pages = (m: Metier) => { const p = pagesDuSite(m); return [{ key: "home", label: "Accueil" }, ...p.dessinees.map((x) => ({ key: x.cle, label: x.nom })), ...p.pretes.map((x) => ({ key: x.cle, label: x.nom }))]; };
const lisible = (html: string) => html.replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
const pied = (cle: string) => libSection(PIEDS.find((x) => x.cle === cle)!.piece)!.html;
const vers = (html: string) => [...html.matchAll(/data-go="([^"]+)"/g)].map((m) => m[1]);

describe("les liens du pied sont ceux des pages de ce site", () => {
  it("un seul produit : son nom, jamais « Toute la boutique »", () => {
    const p = pages(metier({ boutique: true, produits: 1, produitSeul: "Alcôve terracotta" }));
    for (const cle of ["colonnes", "grand-nom", "lettre", "reassurance"]) {
      const html = piedDuSite(pied(cle), p, true);
      expect(lisible(html), cle).toContain("Alcôve terracotta");
      expect(lisible(html), cle).not.toMatch(/Toute la boutique|\bBoutique\b/);
      for (const go of vers(html)) expect(p.some((x) => x.key === go.split(":")[0]), `${cle} : ${go}`).toBe(true);
      expect(sansLiensMorts(html, p.map((x) => x.key))).toBe(html);
    }
  });

  it("plusieurs produits : toute la boutique, et jamais un lien vers un journal qui n'existe pas", () => {
    const p = pages(metier({ boutique: true, produits: 8 })), html = piedDuSite(pied("colonnes"), p, true);
    expect(lisible(html)).toMatch(/Toute la boutique.*Notre histoire.*Suivre ma commande.*Conditions de vente/);
    expect(lisible(html)).not.toContain("journal");
    expect(vers(html)).toContain("legal:cgv");
  });

  it("un métier de services : ses pages, sa façon de demander, ni commande, ni boutique, ni paiement", () => {
    for (const [m, attendu] of [[metier({}), /Prestations.*Demander un devis/], [metier({ rendezVous: true }), /Prestations.*Prendre rendez-vous/], [metier({ plats: 12 }), /La carte.*Réserver/], [metier({ biens: 4 }), /Nos biens.*Demander une visite/]] as const) {
      const p = pages(m);
      for (const cle of ["colonnes", "lettre"]) {
        const html = piedDuSite(pied(cle), p, false);
        expect(lisible(html), cle).toMatch(attendu);
        expect(lisible(html), cle).not.toMatch(/boutique|commande|Conditions de vente|Paiement|À compléter : moyens/i);
        for (const go of vers(html)) expect(p.some((x) => x.key === go.split(":")[0]), go).toBe(true);
      }
    }
    // Le pied fait pour les services ne parlait déjà que de ce qu'il a.
    expect(piedDuSite(pied("services"), pages(metier({})), false)).toBe(pied("services"));
  });

  it("de vraies réalisations ont leur lien", () => {
    expect(liensDuPied(pages(metier({ realisations: 5 })), false).offre.map((x) => x[0])).toEqual(["Prestations", "Réalisations", "Notre histoire"]);
  });
});

describe("rien n'est redemandé de ce que le client a déjà donné, ni de ce qu'il n'a pas à donner", () => {
  const site = { paiementShopify: true, shipping: "Livraison à domicile en 3 semaines, 49 €", products: [{ title: "Alcôve terracotta", price: "690 €", cents: 69_000 }] } as never;

  it("la livraison du panier est remplie, même quand le manque est déjà marqué en jaune", () => {
    const brut = libSection("tn-panier")!.html;
    for (const html of [brut, markMissing(brut)]) {
      const out = withTenueCart(html, site);
      expect(lisible(out)).toMatch(/à domicile en 3 semaines, 49 €/);
      expect(out).not.toContain("tn-manque");
    }
  });

  it("les moyens de paiement sont ceux de sa boutique Shopify : l'aperçu le dit, il ne les réclame pas ; ailleurs, le manque reste dit", () => {
    for (const cle of ["grand-nom", "reassurance"]) {
      const out = withTenueSite(markMissing(pied(cle)), site);
      expect(lisible(out), cle).toMatch(cle === "grand-nom" ? /Paiement sécurisé/ : /Paiement\s+Sécurisé, au moment de commander/);
      expect(lisible(out), cle).not.toContain("moyens de paiement acceptés");
    }
    expect(lisible(withTenueSite(markMissing(pied("grand-nom")), { ...(site as object), paiementShopify: false } as never))).toContain("À compléter : moyens de paiement acceptés");
    // Écrits par le client : ils restent les siens.
    const ecrits = `<footer class="tn tn-pied-complet"><span data-tn-paiements>Carte et virement</span></footer>`;
    expect(withTenuePaiements(ecrits, site)).toBe(ecrits);
  });
});
