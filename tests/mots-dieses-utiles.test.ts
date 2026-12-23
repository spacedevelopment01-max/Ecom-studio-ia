/** Les mots-dièse d'une publication préparée gratuitement disent quelque chose : le métier, la ville, le produit, la marque ; jamais « #produit ». */
import { expect, it } from "vitest";
import { hashtagsFor } from "@/lib/social-v2/copy";

const faits = { category: "Fauteuils", brand: "Marque inventée", area: "", business: "products" } as any;
it("le nom d'une rubrique ne devient un mot-dièse que s'il veut dire quelque chose", () => {
  const de = (title: string) => hashtagsFor(faits, "produit" as any, { id: "x", title, idea: "", objective: "sell" } as any, null).join(" ");
  expect(de("Produit")).not.toMatch(/produit/i);
  expect(de("Le service")).not.toMatch(/service/i);
  expect(de("Coulisses")).toMatch(/coulisses/i);
  expect(de("Produit")).toMatch(/fauteuils/i);
  expect(de("Produit")).toMatch(/marqueinventee/i);
});
