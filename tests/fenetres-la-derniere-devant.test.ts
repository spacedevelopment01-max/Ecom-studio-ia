/** La fenêtre ouverte en dernier passe devant : une carte d'accord ne se cache jamais derrière la fenêtre qui l'a demandée. */
import fs from "node:fs";
import { expect, it } from "vitest";
import { celleDuDessus, hauteurDuRang, prendreRang } from "@/components/fenetres";

it("la dernière ouverte est la plus haute ; une fois fermée, sa place revient ; jamais au-dessus des messages du bas", () => {
  const retouche = prendreRang(), accord = prendreRang();
  expect(hauteurDuRang(retouche.rang)).toBe(90);
  expect(hauteurDuRang(accord.rang)).toBeGreaterThan(hauteurDuRang(retouche.rang));
  accord.fermer();
  const image = prendreRang();
  expect(image.rang).toBe(accord.rang);
  // La première se ferme avant la seconde : la suivante passe quand même devant celle qui reste.
  retouche.fermer();
  const autre = prendreRang();
  expect(autre.rang).toBeGreaterThan(image.rang);
  image.fermer(); autre.fermer();
  expect(prendreRang().rang).toBe(1);
  expect(hauteurDuRang(60)).toBeLessThan(100);
});
it("Échap ferme celle du dessus, quel que soit l'ordre d'écriture dans la page", () => {
  const accord = { nom: "accord", rang: 2, z: 0 }, retouche = { nom: "retouche", rang: 1, z: 0 }, demo = { nom: "démo", rang: null, z: 120 };
  expect(celleDuDessus([accord, retouche])?.nom).toBe("accord");
  expect(celleDuDessus([accord, retouche, demo])?.nom).toBe("démo");
  expect(celleDuDessus([{ nom: "a", rang: 1, z: 0 }, { nom: "b", rang: 1, z: 0 }])?.nom).toBe("b");
  expect(celleDuDessus([])).toBeUndefined();
});
it("toutes les fenêtres du Studio passent par cette règle", () => {
  const ui = fs.readFileSync("src/components/ui.tsx", "utf8"), modale = ui.slice(ui.indexOf("export function Modal("), ui.indexOf("export function ThemeToggle"));
  expect(modale).toContain("prendreRang()");
  expect(modale).toContain("zIndex: hauteurDuRang(rang)");
  expect(modale).not.toMatch(/z-\[90\]/);
});
