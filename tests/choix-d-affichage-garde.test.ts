/** Un choix d'affichage se retrouve à la visite d'après (24 décembre 2026) : gardé sur l'appareil, jamais bloqué par un ancien choix disparu. */
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { brouillonValable, garder, lireGarde, poserBrouillon, useGarde } from "@/components/studio/garde";

const range = new Map<string, string>();
const memoire = { getItem: (k: string) => range.get(k) ?? null, setItem: (k: string, v: string) => void range.set(k, v), removeItem: (k: string) => void range.delete(k) };
beforeEach(() => { range.clear(); vi.stubGlobal("window", { localStorage: memoire, sessionStorage: memoire }); });
afterEach(() => vi.unstubAllGlobals());

it("garde le choix sur l'appareil, et l'oublie quand on le retire", () => {
  expect(lireGarde("essai:un")).toBeNull();
  garder("essai:un", "liste");
  expect(lireGarde("essai:un")).toBe("liste");
  expect([...range.keys()]).toEqual(["ecs-vue:essai:un"]);
  garder("essai:un", null);
  expect(lireGarde("essai:un")).toBeNull();
  expect(range.size).toBe(0);
});

it("tient le temps de la visite quand l'appareil ne garde rien (navigation privée)", () => {
  vi.stubGlobal("window", { localStorage: { getItem: () => { throw new Error("refusé"); }, setItem: () => { throw new Error("refusé"); }, removeItem: () => { throw new Error("refusé"); } } });
  garder("essai:deux", "liste");
  expect(lireGarde("essai:deux")).toBe("liste");
});

it("dessine d'abord comme le serveur : la valeur par défaut", () => {
  garder("essai:trois", "liste");
  const Essai = () => createElement("p", null, useGarde("essai:trois", "grille", ["grille", "liste"])[0]);
  expect(renderToString(createElement(Essai))).toBe("<p>grille</p>");
});

it("un texte pas encore enregistré attend le client, sauf si la fiche a changé entre-temps", () => {
  const depart = JSON.stringify({ nom: "Alcôve" });
  poserBrouillon("p1:produit", { depart, valeur: { nom: "Alcôve douce" } });
  expect(brouillonValable("p1:produit", depart)).toEqual({ nom: "Alcôve douce" });
  expect(brouillonValable("p2:produit", depart)).toBeNull();
  expect(brouillonValable("p1:produit", JSON.stringify({ nom: "Changé par SINA" }))).toBeNull();
  expect(brouillonValable("p1:produit", depart)).toBeNull();
});
