/** Un long message du client (une liste envoyée par un bouton, un texte collé) se replie dans la conversation ; un message ordinaire se lit en entier. */
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ usePathname: () => "/studio/p1/pilote", useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }) }));
import { MotDuClient } from "@/components/studio/syna-thread";

const vu = (texte: string) => renderToStaticMarkup(h(MotDuClient, { texte }));
it("court : entier, sans bouton ; long : replié, le texte reste complet dans la page et un bouton l'ouvre", () => {
  expect(vu("Change le prix du fauteuil à 720 €.")).not.toMatch(/line-clamp|<button/);
  const liste = Array.from({ length: 15 }, (_, i) => `Contact › ligne ${i + 1} : une information attend`).join(" ; ");
  const html = vu(liste);
  expect(html).toContain("line-clamp-6");
  expect(html).toContain("Lire tout le message");
  expect(html).toContain("ligne 15");
  expect(vu(Array.from({ length: 12 }, () => "mot").join("\n"))).toContain("Lire tout le message");
});
