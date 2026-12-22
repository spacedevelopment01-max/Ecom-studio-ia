/** Aucun nom de fichier d'un ancien essai n'arrive à celui qui écrit un site : il lit un repère neutre, et sa réponse retrouve la vraie photo. */
import fs from "node:fs";
import { expect, it } from "vitest";
import { sansNomDExemple } from "@/lib/syna-agent/custom-theme/noms-exemple";
import { TENUE_SECTIONS } from "@/lib/syna-agent/custom-theme/tenue";

it("chaque photo d'exemple de la bibliothèque a son repère, et sa réponse retrouve le vrai nom, seul ou dans un passage entier", () => {
  for (const s of TENUE_SECTIONS) {
    const { texte, rendre } = sansNomDExemple(s.html), vraies = [...s.html.matchAll(/photos\/([\w-]+\.(?:webp|png|jpe?g))/g)].map((m) => m[1]).filter((f) => !/^(carte|map|plan)-/.test(f));
    for (const f of vraies) expect(texte, s.id).not.toContain(f);
    expect(rendre(texte), s.id).toBe(s.html);
    expect(sansNomDExemple(texte).texte, s.id).toBe(texte);
  }
  const html = `<div style="background-image:url(photos/infusion.jpg)"></div><i style="background-image:url(photos/sachet-bois.jpg)"></i><img src="photos/carte-contact.jpg"><img src="/api/files/a1/infusion.jpg">`;
  const { texte, rendre } = sansNomDExemple(html), [un, deux] = [...texte.matchAll(/photos\/photo-[0-9a-f]{8}\.jpg/g)].map((m) => m[0]);
  expect(texte).toContain("photos/carte-contact.jpg");
  expect(texte).toContain("/api/files/a1/infusion.jpg");
  expect(un).not.toBe(deux);
  expect(rendre({ edits: [{ find: `<div style="background-image:url(${un})"></div>`, replace: "" }], photos: [{ find: deux, description: "Une scène calme" }], image: { find: un.slice("photos/".length) } }))
    .toEqual({ edits: [{ find: '<div style="background-image:url(photos/infusion.jpg)"></div>', replace: "" }], photos: [{ find: "photos/sachet-bois.jpg", description: "Une scène calme" }], image: { find: "infusion.jpg" } });
  // Le même repère d'une demande à l'autre : ce qu'il a lu hier vaut encore.
  expect(sansNomDExemple("photos/infusion.jpg").texte).toBe(un);
});

it("toutes les demandes du montage passent par là", () => {
  const code = fs.readFileSync("src/lib/syna-agent/custom-theme/brand.ts", "utf8");
  expect(code.match(/llmJson\(/g)).toHaveLength(1);
  expect(code.match(/demander\(/g)!.length).toBeGreaterThan(8);
});
