/**
 * GPT Image 2.6 (demande du propriétaire du 10 novembre 2026) : modèles connus du Studio, tarif officiel inscrit ; le 2.6
 * Flare est le modèle des images des thèmes (décision du 10 novembre 2026, après la comparaison réelle 2.5 / 2.6) et,
 * depuis le 15 décembre 2026, le modèle de repli du Studio (GPT Image 1, arrêté par OpenAI, l'était avant lui). Le 2.6
 * Sunburst n'est jamais choisi par défaut.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MEDIA_MODELS, mediaModel } from "@/lib/ai/media-models";
import { shutDown } from "@/lib/ai/media-routing";
import { DEFAULT_PRICES } from "@/lib/ai/config";

describe("GPT Image 2.6", () => {
  it("connus du Studio, tarif inscrit, 2.6 Flare pour les images des thèmes", () => {
    for (const id of ["gpt-image-2.6-flare", "gpt-image-2.6-sunburst"]) {
      const m = mediaModel("openai", id)!;
      expect(m, id).toBeTruthy();
      expect(m.verified.price).toBe(true);
      // Compté à ses jetons réels (formule officielle) ; le prix par image, quand seul lui est lu : le carré « high », 0,0527 $.
      expect(DEFAULT_PRICES[`openai:${id}`]).toEqual({ unit: "image", perImage: 0.0527, inputPerM: 5, imageInputPerM: 8, outputPerM: 30 });
    }
    // Le repli du Studio (sans rang : Qwen passe devant quand il est utilisable) : un seul modèle d'OpenAI, en service, le
    // 2.6 Flare depuis l'arrêt de GPT Image 1 (23 octobre 2026) ; jamais le 2.6 Sunburst.
    const replis = MEDIA_MODELS.filter((m) => m.kind === "image" && m.defaultFor === "primary" && !m.defaultRank);
    expect(replis.map((m) => `${m.provider}:${m.model}`)).toEqual(["openai:gpt-image-2.6-flare"]);
    expect(shutDown(replis[0])).toBe(false);
    expect(mediaModel("openai", "gpt-image-2.6-sunburst")!.defaultFor).toBeUndefined();
    expect(shutDown(mediaModel("openai", "gpt-image-1")!)).toBe(true);
    // Les images de SINA : toujours OpenAI, 2.6 Flare par défaut (route commune depuis le 23 novembre 2026).
    expect(fs.readFileSync(path.join(process.cwd(), "src/lib/syna-agent/mockup-code/tools.ts"), "utf8")).toContain("return routeDesImagesDeSina();");
    expect(fs.readFileSync(path.join(process.cwd(), "src/lib/ai/social-image-policy.ts"), "utf8")).toContain('export const DEFAULT_SOCIAL_IMAGE_MODEL = "gpt-image-2.6-flare";');
  });
});
