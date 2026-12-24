/**
 * Titres jamais coupés au milieu d'une idée (essai ARVEN) : « UNE IDÉE À OFFRIR : CHRONOGRAPHE ACIER ET » sur une
 * publicité, « Comprendre » seul sur une publication.
 */
import { describe, expect, it } from "vitest";
import { words } from "@/lib/ads-v2/copy";
import { enPhrase } from "@/lib/typographie";
import { BANKS } from "@/lib/social-v2/editorial";
import { short, titreDeQuestion } from "@/lib/social-v2/copy";

describe("titres coupés", () => {
  it("accroche de publicité : la partie entière qui tient, jamais « … acier et »", () => {
    expect(words("Une idée à offrir : Chronographe acier et cuir", 7)).toBe("Chronographe acier et cuir");
    expect(words("Partez léger. Voyez grand.", 7)).toBe("Partez léger. Voyez grand.");
    expect(words("Une montre robuste et élégante pour tous les jours de la semaine", 6)).toBe("Une montre robuste et élégante");
  });

  it("titre de publication : jamais un « Comprendre » sans son sujet", () => {
    expect(short("Comprendre : boîtier en acier poli et lunette graduée")).toBe("Boîtier en acier poli et lunette graduée");
    expect(short("Chronographe acier : boîtier poli, lunette graduée, cadran noir à trois compteurs")).toBe("Chronographe acier");
    expect(short("Bouquets du jour")).toBe("Bouquets du jour");
  });

  it("une question trop longue garde sa question, et un nom de ville sa majuscule", () => {
    // Vu sur une publication automatique (24 décembre 2026) : « Café torréfié à nantes : comment ».
    expect(titreDeQuestion("café torréfié à Nantes : comment l'utiliser")).toBe("Comment l'utiliser ?");
    expect(titreDeQuestion("Bougies : quel prix prévoir")).toBe("Bougies : quel prix prévoir");
    expect(titreDeQuestion("How to care for a hand-stitched leather bag: what works")).not.toMatch(/:\s*what$/);
    expect(enPhrase("Café torréfié à Nantes")).toBe("café torréfié à Nantes");
    expect(enPhrase("SOUPLE")).toBe("SOUPLE");
    const x = { key: "q0", a: "café torréfié à Nantes, en grains ou moulu : comment l'utiliser", kind: "q" as const };
    for (const t of BANKS.faq.fr) { const r = t(x, { brand: "Essai" } as never)!; expect(r.headline).toBe("Comment l'utiliser ?"); expect(r.hook).toMatch(/à Nantes, en grains ou moulu : comment l'utiliser \?/); }
  });
});
