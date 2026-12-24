/** Les mots-dièse d'une publication préparée gratuitement disent quelque chose : le métier, la ville, le produit, la marque ; jamais « #produit ». */
import { expect, it } from "vitest";
import { hashtagsFor } from "@/lib/social-v2/copy";

const faits = { category: "Fauteuils", brand: "Marque inventée", area: "", business: "products" } as any;
it("le nom d'une rubrique ne devient un mot-dièse que s'il veut dire quelque chose", () => {
  const de = (title: string) => hashtagsFor(faits, "produit" as any, { id: "x", title, idea: "", objective: "sell" } as any, null).join(" ");
  expect(de("Produit")).not.toMatch(/produit/i);
  expect(de("Le service")).not.toMatch(/service/i);
  expect(de("Coulisses")).toMatch(/coulisses/i);
  // Le nom d'un genre de publication n'aide personne à le trouver : « #frequente », « #idee », « #utilisation ».
  for (const [rubrique, mot] of [["Question fréquente", /fr[eé]quente/i], ["Idée reçue", /id[eé]e|re[cç]ue/i], ["Cas d'utilisation", /utilisation/i], ["Erreur fréquente", /erreur/i], ["La semaine prochaine", /semaine|prochaine/i], ["Zoom sur une caractéristique", /zoom|caract/i]] as const) expect(de(rubrique), rubrique).not.toMatch(mot);
  expect(de("Savoir-faire")).toMatch(/savoirfaire/i);
  expect(de("Produit")).toMatch(/fauteuils/i);
  expect(de("Produit")).toMatch(/marqueinventee/i);
});
