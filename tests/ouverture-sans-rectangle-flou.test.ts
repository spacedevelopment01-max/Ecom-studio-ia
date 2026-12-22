/**
 * UNE OUVERTURE SANS RECTANGLE FLOU (22 décembre 2026) : dans un thème où le titre est posé à même la photo, le fond de la carte est
 * retiré ; le flou qui allait avec doit partir aussi, sinon un rectangle flou à bords durs traverse la photo (vu sur deux thèmes).
 */
import fs from "node:fs";
import { expect, it } from "vitest";

const css = fs.readdirSync("theme-base/assets").filter((f) => f.endsWith(".css")).map((f) => fs.readFileSync(`theme-base/assets/${f}`, "utf8").replace(/\/\*[\s\S]*?\*\//g, "")).join("\n");
const regles = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [m[1].trim(), m[2]] as const);

it("fond retiré derrière le titre d'une ouverture : le flou l'est aussi, pour chaque thème", () => {
  const sans = regles.filter(([s, r]) => /\.cv-banner--background[^,]*\.cv-banner__copy$/.test(s) && /background:none/.test(r));
  expect(sans.length).toBeGreaterThan(3);
  for (const [s] of sans) {
    const theme = /data-conversion="([\w-]+)"/.exec(s)![1];
    expect(regles.some(([x, r]) => x.includes(`data-conversion="${theme}"`) && x.includes(".cv-banner__copy") && /(^|;)backdrop-filter:none/.test(r)), `flou resté derrière le titre du thème ${theme}`).toBe(true);
  }
});
