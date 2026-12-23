/**
 * POURQUOI L'IA NE CRÉE RIEN (23 décembre 2026). « Compte sans abonnement, budget utilisé ou IA momentanément indisponible » laissait le
 * client deviner. Le Studio dit laquelle des trois, et ce qu'il peut faire.
 */
import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const projet = vi.hoisted(() => ({ aiBudget: undefined as unknown }));
vi.mock("@/components/studio/project-context", () => ({ useProject: () => ({ id: "p", data: { aiBudget: projet.aiBudget }, reload: async () => {}, error: null }) }));
const usage = (paused: boolean) => ({ usage: { plan: { used: paused ? 100 : 20 }, credits: null, paused }, renewsAt: new Date("2027-01-01T09:00:00Z").getTime() });
const dit = async (aiBudget: unknown) => { projet.aiBudget = aiBudget; const { IaEnPause } = await import("@/components/studio/ia-en-pause"); return renderToStaticMarkup(createElement(IaEnPause, null)); };

describe("pourquoi l'IA ne crée rien en ce moment", () => {
  it("dit la vraie raison, et ce que le client peut faire", async () => {
    const forfait = await dit(null), budget = await dit(usage(true)), panne = await dit(usage(false));
    expect(forfait).toContain("ce projet n&#x27;en a pas encore"); expect(forfait).toContain("/studio/compte#forfaits");
    expect(budget).toContain("Il repart le 1er janvier"); expect(budget).toContain("/studio/compte#ia");
    expect(panne).toContain("ne répond pas pour le moment"); expect(panne).toContain("rien n&#x27;est décompté"); expect(panne).not.toContain("href");
  });

  it("aucun écran ne laisse plus le client deviner entre trois raisons", () => {
    const racine = path.join(process.cwd(), "src/components"), lus: string[] = [];
    const lire = (d: string) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) lire(f); else if (/\.tsx?$/.test(e.name) && !/ia-en-pause/.test(e.name) && /budget (?:d'IA|IA) du mois utilisé(?:,)? ou IA/i.test(fs.readFileSync(f, "utf8"))) lus.push(e.name); } };
    lire(racine);
    expect(lus).toEqual([]);
  });
});
