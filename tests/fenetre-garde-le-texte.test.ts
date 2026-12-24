/**
 * Un doigt à côté d'une fenêtre ne jette plus ce que le client vient d'écrire (24 décembre 2026). La première fois, la fenêtre le dit et reste ; la croix ferme.
 */
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { texteDuClient } from "@/components/ui";

const champ = (balise: string, attributs: Record<string, string> = {}) => ({
  matches: () => balise === "textarea" || (balise === "input" && !["search", "checkbox", "radio", "range", "color", "file"].includes(attributs.type ?? "text")),
  getAttribute: (n: string): string | null => attributs[n] ?? null,
});

describe("ce qui compte comme un texte du client", () => {
  it("un champ, un grand texte, un prix", () => {
    expect(texteDuClient(champ("textarea"))).toBe(true);
    expect(texteDuClient(champ("input"))).toBe(true);
    expect(texteDuClient(champ("input", { type: "number", "aria-label": "Prix" }))).toBe(true);
  });
  it("pas une recherche, une case, un curseur", () => {
    expect(texteDuClient(champ("input", { type: "search" }))).toBe(false);
    expect(texteDuClient(champ("input", { placeholder: "Chercher un bien, une ville" }))).toBe(false);
    expect(texteDuClient(champ("input", { "aria-label": "Rechercher par nom" }))).toBe(false);
    expect(texteDuClient(champ("input", { type: "checkbox" }))).toBe(false);
    expect(texteDuClient(champ("select"))).toBe(false);
  });
});

it("le clic à côté et la touche Échap préviennent ; un enregistrement réussi lève l'avertissement", () => {
  const s = fs.readFileSync("src/components/ui.tsx", "utf8"), f = s.slice(s.indexOf("export function Modal("), s.indexOf("export function ThemeToggle("));
  expect(f).toMatch(/onMouseDown=\{\(e\) => e\.target === e\.currentTarget && quitter\.current\(\)\}/);
  expect(f).toMatch(/auDessus\(\)\) \{ e\.preventDefault\(\); quitter\.current\(\); \}/);
  expect(f).toContain('window.addEventListener("studio:ecrit", garde)');
});
