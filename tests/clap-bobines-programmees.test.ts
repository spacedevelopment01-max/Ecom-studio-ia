// Clap 2.78 (fabrique-videos/kit) : dans les Bobines, un onglet « Programmées » à part de « Publiées » (4 décembre 2026 :
// « ici il doit y avoir l'onglet programmé » ; avant, « Publiées » comptait aussi les vidéos qui attendent leur jour).
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const page = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8");
const ligne = page.split("\n").find((l) => l.startsWith("const dansFiltre = "))!;

/** dansFiltre, avec une case et un « à toi » donnés par la vidéo d'essai */
const dansFiltre = new Function("aToi", "caseV", ligne + "\nreturn dansFiltre;")(
  (v: any) => v.toi || null, (v: any) => v.c,
) as (k: string, v: any) => boolean;

describe("les onglets des Bobines", () => {
  it("une vidéo programmée est dans « Programmées », pas dans « Publiées »", () => {
    const v = { c: 5, diffusion: { mode: "auto" } };
    expect(dansFiltre("prog", v)).toBe(true);
    expect(dansFiltre("pub", v)).toBe(false);
    expect(dansFiltre("tournage", v)).toBe(false);
    expect(dansFiltre("toutes", v)).toBe(true);
  });
  it("une vidéo partie est dans « Publiées » seulement", () => {
    const v = { c: 5, publiee: "2026-12-03" };
    expect(dansFiltre("pub", v)).toBe(true);
    expect(dansFiltre("prog", v)).toBe(false);
  });
  it("les autres onglets ne changent pas", () => {
    expect(dansFiltre("tournage", { c: 2 })).toBe(true);
    expect(dansFiltre("toi", { c: 4, toi: "publier" })).toBe(true);
    expect(dansFiltre("tournage", { c: 4, toi: "publier" })).toBe(false);
  });
  it("l'onglet est affiché entre « En tournage » et « Publiées »", () => {
    expect(page).toContain("['tournage', 'En tournage'], ['prog', 'Programmées'], ['pub', 'Publiées']");
    expect(page).toContain("const F = L.filter((v) => dansFiltre(f, v));");
  });
});
