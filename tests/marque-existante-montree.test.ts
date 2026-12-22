/**
 * UNE MARQUE QUI EXISTE SE VOIT (22 décembre 2026) : apportée par le client ou faite avant SINA, l'onglet Marque la montre telle
 * qu'elle est ; il ne dit « se crée avec SINA » que quand rien n'existe. Et une entreprise de services n'a pas de boutique à relier.
 */
import fs from "node:fs";
import { expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
import { account, project } from "./conversation209-fixtures";
import { runWithLang } from "@/lib/i18n-server";
import { saveBrand } from "@/lib/projects";
import { spaceVisible } from "@/lib/studio-nav";
import { brandSheetOf } from "@/lib/syna-agent/brand-sheet";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
const PALETTE = { primary: "#4A1530", secondary: "#EFE1DD", accent: "#C98A55", light: "#FDF8F1", dark: "#35041B" };

it("rien n'existe : « none » ; un nom sans couleur : pas encore une marque ; un nom et ses couleurs : montrée, même sans logo ni parcours", async () => {
  const u = await account(), pid = project(u) as string;
  expect(fr(() => brandSheetOf(pid))).toMatchObject({ stage: "none", name: null, colors: [] });
  saveBrand(pid, { name: "Atelier d'essai", tagline: "", palette: {}, logo: {} } as never);
  expect(fr(() => brandSheetOf(pid)).stage).toBe("none");
  saveBrand(pid, { name: "Atelier d'essai", tagline: "Le cuir, à la main.", palette: PALETTE, fonts: {}, personality: ["franc"], logo: {} } as never);
  const s = fr(() => brandSheetOf(pid));
  expect(s).toMatchObject({ stage: "existing", name: "Atelier d'essai", slogan: "Le cuir, à la main.", logo: null, tone: ["franc"], kit: null });
  expect(s.colors.map((c) => c.role)).toEqual(["light", "dark", "primary", "secondary", "accent"]);
});

it("l'écran la montre au lieu de dire qu'elle manque, et propose de créer le logo absent", () => {
  const tab = fs.readFileSync("src/components/studio/tab-marque.tsx", "utf8");
  expect(tab).toContain("data-brand-existante");
  expect(tab).toContain("Créer mon logo");
  expect(tab).toMatch(/if \(s\.stage === "none"\) return <Empty/);
});

it("Connexions : pour une boutique, dans le menu ; pour une entreprise de services, rien à relier", () => {
  expect(spaceVisible("connexions", { business: "products" })).toBe(true);
  expect(spaceVisible("connexions", { business: "services", direction: "phase" })).toBe(false);
  expect(fs.readFileSync("src/components/studio/tab-connexions.tsx", "utf8")).toContain("data-rien-a-relier");
});
