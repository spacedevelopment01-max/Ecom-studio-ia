/** Un bouton éteint pour une raison la dit quand on appuie dessus (24 décembre 2026) : un `title` ne se lit pas au doigt. */
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, it } from "vitest";
import { Button } from "@/components/ui";

const dessin = (p: Record<string, unknown>) => renderToString(createElement(Button, p, "Créer"));

it("reste pressable quand il a une raison à dire, et n'envoie jamais un formulaire", () => {
  const h = dessin({ disabled: true, title: "Créez d'abord votre marque.", type: "submit" });
  expect(h).toContain('aria-disabled="true"');
  expect(h).toContain('type="button"');
  expect(h).not.toMatch(/ disabled=""/);
  expect(h).toContain("opacity-50");
});

it("reste vraiment éteint sans raison, pendant un travail, ou quand le titre ne fait que répéter son nom", () => {
  expect(dessin({ disabled: true })).toMatch(/ disabled=""/);
  expect(dessin({ disabled: true, loading: true, title: "Créez d'abord votre marque." })).toMatch(/ disabled=""/);
  expect(dessin({ disabled: true, title: "Actualiser", "aria-label": "Actualiser" })).toMatch(/ disabled=""/);
  expect(dessin({ title: "Créez d'abord votre marque." })).not.toMatch(/aria-disabled|disabled=""/);
});
