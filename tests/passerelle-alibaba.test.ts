/**
 * Clé Alibaba fournie par la passerelle réseau (comme OpenAI et fal.ai) : le studio n'envoie alors aucune autorisation.
 * Qwen-Image 3.0 Pro au catalogue, tarif borné (sortie 2K + images d'entrée), verrouillé jusqu'à l'accord de
 * l'administration.
 */
import { afterEach, describe, expect, it } from "vitest";
import { GATEWAY_KEY, gatewayProviders } from "../src/lib/ai/gateway";

const saved = process.env.AI_GATEWAY_PROVIDERS;
afterEach(() => {
  if (saved === undefined) delete process.env.AI_GATEWAY_PROVIDERS;
  else process.env.AI_GATEWAY_PROVIDERS = saved;
});

describe("Alibaba : clé de la passerelle et Qwen-Image 3.0", async () => {
  const { alibabaHeaders, QWEN_SIZES } = await import("@/lib/ai/alibaba");
  const { mediaModel } = await import("@/lib/ai/media-models");
  const { DEFAULT_PRICES, FX_SAFETY, usdToEur } = await import("@/lib/ai/config");
  const { photoRequestMaxMicro } = await import("@/lib/ai/media-providers");
  const routing = await import("@/lib/ai/media-routing");

  it("alibaba est accepté dans AI_GATEWAY_PROVIDERS", () => {
    process.env.AI_GATEWAY_PROVIDERS = "openai, alibaba";
    expect(gatewayProviders()).toEqual(["openai", "alibaba"]);
  });

  it("clé de la passerelle : aucun en-tête d'autorisation ; clé saisie : « Bearer … »", () => {
    expect(alibabaHeaders(GATEWAY_KEY)).not.toHaveProperty("Authorization");
    expect(alibabaHeaders("sk-test")).toMatchObject({ Authorization: "Bearer sk-test" });
  });

  it("Qwen-Image 3.0 Pro : tarif borné (0,075 $ en 2K + 2 images d'entrée), confirmé d'office ; Qwen-Image 3.0 reste verrouillé", () => {
    const m = mediaModel("alibaba", "qwen-image-3.0-pro")!;
    expect(m).toBeTruthy();
    // Prix détaillé depuis le 15 décembre 2026 : 0,04 $ jusqu'à 2 250 000 points, 0,075 $ au-delà, plus 0,003 $ par image
    // d'entrée (avant, un seul chiffre pour tout : 0,081 $).
    expect(DEFAULT_PRICES["alibaba:qwen-image-3.0-pro"]).toEqual({ unit: "image", perImage: 0.04, perImage2K: 0.075, perInputImage: 0.003 });
    // La borne d'un devis suit la taille et les images jointes, comme la réservation prise avant l'envoi : jamais moins.
    expect(m.caps.references).toBe(2);
    const borne = (aspect: string, references: number) => photoRequestMaxMicro({ provider: "alibaba", model: "qwen-image-3.0-pro" }, { prompt: "x", references, aspect });
    const plafond = (usd: number) => Math.ceil(Math.round(usd * usdToEur() * 1e6) * 1.25 * FX_SAFETY);
    for (const [aspect, taille] of Object.entries(QWEN_SIZES)) for (const references of [0, 1, 2]) {
      const [w, h] = taille.split("*").map(Number);
      expect(borne(aspect, references), `${aspect}, ${references} image(s)`).toBe(plafond((w * h > 2_250_000 ? 0.075 : 0.04) + references * 0.003));
    }
    expect(borne("4:1", 2)).toBe(plafond(0.075 + 2 * 0.003));
    expect(m.adminConfirm).toBe(false);
    expect(routing.mediaStatus(m, {}).confirmed).toBe(true);
    const std = routing.mediaStatus(mediaModel("alibaba", "qwen-image-3.0")!, {});
    expect(std.confirmed).toBe(false);
    expect(std.usable).toBe(false);
  });
});
