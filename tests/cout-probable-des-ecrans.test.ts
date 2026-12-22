/**
 * Le coût probable, dit une seule fois et de la même façon : les écrans du Studio vouvoient, SINA tutoie (décision du
 * propriétaire). La phrase de SINA reste celle de l'épreuve du 26 novembre 2026 ; celle des écrans n'en change que le « vous ».
 */
import { expect, it } from "vitest";
import fs from "node:fs";
import { coutProbableTexte, coutProbableVous } from "../src/lib/budget-pct";

it("la même phrase, au « vous » sur les écrans, au « tu » quand SINA parle", () => {
  for (const pct of [18.2, 0.05, 4.2, null, Number.NaN]) {
    expect(coutProbableVous(pct, "fr")).toBe(coutProbableTexte(pct, "fr").replace("de ton budget", "de votre budget"));
    expect(coutProbableVous(pct, "fr")).toContain("de votre budget IA du mois");
    expect(coutProbableVous(pct, "en")).toBe(coutProbableTexte(pct, "en"));
  }
  for (const f of ["ad-editor/ad-editor.tsx", "ad-campaigns.tsx", "cost-confirm.tsx"]) {
    expect(fs.readFileSync(`src/components/studio/${f}`, "utf8"), f).toContain("coutProbableVous as coutProbableTexte");
  }
});
