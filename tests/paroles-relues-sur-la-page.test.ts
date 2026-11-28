/**
 * LES PAROLES DE CLIENTS RELUES SUR LEUR PAGE (essai réel de la maroquinerie, 27 novembre 2026 : « 0 parole réelle de
 * clients trouvée » après trois recherches payées). La règle ne change pas : une parole n'est gardée que si le Studio la
 * retrouve mot pour mot dans l'extrait de la recherche, puis sur la page elle-même. Ce qui est corrigé, ce sont des défauts
 * de LECTURE, des deux côtés à la fois, sans qu'aucun mot différent ne passe :
 *  - la forme Unicode des accents (page en lettres décomposées) ;
 *  - les caractères invisibles (trait d'union conditionnel, espace sans chasse) et les ligatures œ, æ ;
 *  - l'espace fine de la typographie française avant « ! ? ; : » ;
 *  - l'adresse de la page écrite autrement (www., http, casse du domaine, accents encodés).
 * Aucun appel : la page est simulée.
 */
import { afterEach, describe, expect, it } from "vitest";

process.env.STUDIO_SYNA_AGENT = "1";

const C = await import("@/lib/syna-agent/brand-chain");

afterEach(() => { delete C.brandPageDeps.read; });

describe("les paroles de clients relues sur leur page", () => {
  it("la typographie française, les accents décomposés et les caractères invisibles ne font plus écarter une parole vraie", () => {
    const page = C.pageText(`<div class="avis"><p>J’ai offert ce portefeuille à mon père${" "}: il le garde depuis cinq ans et le cuir est encore plus beau${" "}!</p><p>${"Une ceinture solide, cousue main, très belle.".normalize("NFD")}</p><p>Un sac qui vieil­lit bien, c'est un vrai cœur d'artisan.</p></div>`);
    expect(C.quoteOnPage("J'ai offert ce portefeuille à mon père: il le garde depuis cinq ans et le cuir est encore plus beau!", page)).toBe(true);
    expect(C.quoteOnPage("Une ceinture solide, cousue main, très belle.", page)).toBe(true);
    expect(C.quoteOnPage("Un sac qui vieillit bien, c'est un vrai coeur d'artisan.", page)).toBe(true);
    // Un mot différent ne passe jamais.
    expect(C.quoteOnPage("J'ai offert ce portefeuille à mon frère : il le garde depuis cinq ans", page)).toBe(false);
    expect(C.quoteOnPage("Une ceinture solide, cousue main, très bele.", page)).toBe(false);
    expect(C.quoteOnPage("Un sac qui vieillit mal, c'est un vrai coeur d'artisan.", page)).toBe(false);
  });

  it("la même page, son adresse écrite autrement : la parole est comparée à son extrait au lieu d'être écartée", () => {
    const findings = [{ url: "https://www.forum-cuir.fr/sujet/ma%C3%AEtre-maroquinier", title: "Forum", category: "customers" as const, excerpt: "Je cherchais un sac qui dure : celui-ci a dix ans et il est toujours aussi beau !" }];
    const r = C.verifiedQuotes([
      { text: "celui-ci a dix ans et il est toujours aussi beau!", url: "http://Forum-Cuir.fr/sujet/maître-maroquinier/" },
      { text: "celui-ci a vingt ans et il est toujours aussi beau", url: "https://forum-cuir.fr/sujet/maître-maroquinier" },
    ], findings);
    expect(r.kept.map((q) => q.text)).toEqual(["celui-ci a dix ans et il est toujours aussi beau!"]);
    expect(C.sameUrl("https://www.exemple.fr/a/", "http://exemple.fr/a")).toBe(true);
    expect(C.sameUrl("https://exemple.fr/a", "https://exemple.fr/b")).toBe(false);
    expect(C.sameUrl("https://exemple.fr/A", "https://exemple.fr/a")).toBe(false);
  });

  it("une page qui refuse la relecture fait toujours écarter ses paroles (la règle ne change pas)", async () => {
    C.brandPageDeps.read = async (url) => (url.includes("refus") ? null : "<p>Le cuir est superbe et la couture parfaite !</p>");
    const r = await C.quotesReadOnPages([
      { text: "Le cuir est superbe et la couture parfaite!", url: "https://avis.exemple.fr/ok" },
      { text: "Le cuir est superbe et la couture parfaite !", url: "https://avis.exemple.fr/refus" },
    ]);
    expect(r.kept.map((q) => q.url)).toEqual(["https://avis.exemple.fr/ok"]);
    expect(r.ecartees).toEqual([{ text: "Le cuir est superbe et la couture parfaite !", url: "https://avis.exemple.fr/refus", pourquoi: "page_illisible" }]);
  });
});
