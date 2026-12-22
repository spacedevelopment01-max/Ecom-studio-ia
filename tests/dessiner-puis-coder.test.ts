/**
 * Essai « dessiner puis coder » (19 novembre 2026) : une page du site dessinée par OpenAI en plusieurs images qui se
 * suivent, par le circuit normal du Studio (réservation, comptage), avec le logo, les photos du site et les morceaux
 * déjà dessinés en références. Sans IA.
 */
import fs from "node:fs";
import { describe, expect, it } from "vitest";

describe("le dessin d'une page en plusieurs images", async () => {
  const M = await import("@/lib/ai/media-providers");
  it("passe par le circuit des images à texte du Studio, chaque référence jointe comme essentielle", () => {
    expect(typeof M.aiSitePageMockup).toBe("function");
    const src = fs.readFileSync("src/lib/ai/media-providers.ts", "utf8");
    expect(src).toContain('references: input.references.map((r) => ({ ...r, essential: true })), quality: "high", strictQuality: true, usage: "text_layout"');
    // Un morceau déjà dessiné est joint comme « style » : il guide l'allure, il n'est pas recopié comme une photo.
    expect(M.imageReferencePrompt("x", ["logo", "style"])).toContain("image 2: style");
  });
});

describe("Sol 6.2 (OpenAI), qui écrit le code des sites", async () => {
  const T = await import("@/lib/ai/text-models");
  const { DEFAULT_PRICES } = await import("@/lib/ai/price-catalogue");
  const { otherMaxCostMicro } = await import("@/lib/ai/llm");
  const { CODE_OUTPUT_TOKENS } = await import("@/lib/syna-agent/dessin/job");
  it("est déclaré, tarif et limites notés vérifiés au catalogue du 15 décembre 2026 ; sans cette vérification, verrouillé tant que l'administration ne les a pas confirmés ; jamais allumé tout seul", () => {
    const m = T.textModel("openai", "gpt-6.2-sol")!;
    expect(m).toBeTruthy();
    expect(m.verified).toBe(true);
    expect(m.source).toBe("https://developers.openai.com/api/docs/models/gpt-6.2-sol");
    expect(DEFAULT_PRICES["openai:gpt-6.2-sol"]).toMatchObject({ unit: "tokens", inputPerM: 2, outputPerM: 10 });
    // Le verrou reste : la même fiche, non vérifiée, attend l'administration.
    const st = T.modelStatus({ ...m, verified: false }, {});
    expect(st.confirmed).toBe(false);
    expect(st.usable).toBe(false);
    expect(T.modelStatus({ ...m, verified: false }, { "openai:gpt-6.2-sol": { confirmedAt: 1 } }).confirmed).toBe(true);
    // Sans réglage de l'administration, il n'est pas pris par le routage automatique.
    expect(T.modelStatus(m, {}).enabled).toBe(false);
  });
  it("jamais une demande au tarif long : au-delà de 272 000 jetons d'entrée, le code d'un site n'est pas demandé, même si la fenêtre du modèle est plus grande", async () => {
    expect(T.textModel("openai", "gpt-6.2-sol")!.limits.flatPriceUpTo).toBeLessThanOrEqual(272_000);
    // Le coût maximal est calculé avant l'envoi, sur le comptage du fournisseur (donné ici, aucun appel), marge comprise.
    const demande = { model: "gpt-6.2-sol", system: "s", turns: [], maxOutput: CODE_OUTPUT_TOKENS, effort: "high", jsonSchema: null };
    expect(await otherMaxCostMicro("openai", demande, async () => 260_000)).toBeGreaterThan(0);
    await expect(otherMaxCostMicro("openai", demande, async () => 272_000)).rejects.toThrow(/trop longue/);
  });
});
