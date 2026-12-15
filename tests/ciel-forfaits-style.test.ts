/**
 * Les forfaits du Studio (page connectée, nouvel abonnement) au style des forfaits de l'accueil avec la galaxie
 * (15 décembre 2026, demande du propriétaire) : cartes de nuit, petite constellation dessinée par le moteur du ciel,
 * petite, moyenne, grande. Le contenu ne change pas en attendant que le code applique les chiffres validés.
 */
import fs from "node:fs";
import { describe, expect, it } from "vitest";

describe("le style des forfaits avec la galaxie", () => {
  it("la page du nouvel abonnement montre les cartes au style du ciel ; l'accueil public garde les siennes", () => {
    expect(fs.readFileSync("src/components/studio/new-subscription.tsx", "utf8")).toContain("<PricingCards ciel newSubscription");
    expect(fs.readFileSync("src/app/page.tsx", "utf8")).toContain("<PricingCards loggedIn={!!user} withDiscovery themeRights={themeRights} />");
    const p = fs.readFileSync("src/components/pricing.tsx", "utf8");
    expect(p).toMatch(/if \(ciel\) return \(/);
    expect(p).toContain("<CielDeForfait taille={(PLAN_IDS.indexOf(id) + 1) as 1 | 2 | 3} />");
    // Les noms des forfaits restent, et le contenu des cartes vient toujours de ce que le code applique (planLines).
    expect(p).toMatch(/<h3 className="font-display text-2xl font-semibold">\{p\.name\[lang\]\}<\/h3>/);
    expect(p.match(/planLines\(p, t, rights\)/g)?.length).toBe(2);
  });

  it("la règle « un abonnement = un projet » et l'encart du compte découverte restent", () => {
    expect(fs.readFileSync("src/components/studio/new-subscription.tsx", "utf8")).toContain("Chaque abonnement E-COM STUDIO IA est associé à un seul projet.");
    expect(fs.readFileSync("src/components/studio/home.tsx", "utf8")).toContain('t("Compte Découverte · gratuit", "Discovery account · free")');
  });

  it("une même constellation, dessinée par le moteur, montrée petite (4 étoiles), moyenne (6), grande (9)", async () => {
    const { TAILLES_DU_CIEL_DE_FORFAIT } = await import("@/components/studio/ciel/ciel-forfait");
    expect([1, 2, 3].map((n) => TAILLES_DU_CIEL_DE_FORFAIT[n as 1 | 2 | 3].etoiles)).toEqual([4, 6, 9]);
    const e = [1, 2, 3].map((n) => TAILLES_DU_CIEL_DE_FORFAIT[n as 1 | 2 | 3].echelle);
    expect(e[0]).toBeLessThan(e[1]); expect(e[1]).toBeLessThan(e[2]);
    const src = fs.readFileSync("src/components/studio/ciel/ciel-forfait.tsx", "utf8");
    expect(src).toContain('monterCiel(el, donnees, { fond: true, pilote: true })');
    expect(src).toContain('formeDe("le ciel des forfaits").slice(0, etoiles)');
  });
});
