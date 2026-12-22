import { describe, it, expect } from "vitest";
import { DEFAULT_PRICES, DEFAULT_ROUTES, priceValid, PROVIDER_IDS } from "@/lib/ai/config";
import { imageCostUsd, geminiFlashPrice, isPriceKey, PRICE_CATALOG_DATE, PRICE_SOURCES, priceLabel, SEARCH_TOOLS, USD_TO_EUR_REFERENCE, videoCostUsd } from "@/lib/ai/price-catalogue";
import { MEDIA_MODELS } from "@/lib/ai/media-models";
import { TEXT_MODELS } from "@/lib/ai/text-models";
import { byteplusRead } from "@/lib/ai/video-direct";

describe("Catalogue des coûts des fournisseurs", () => {
  it("couvre les modèles en service à la date du catalogue, sans inventer le prix de FLUX Expand", () => {
    const current = MEDIA_MODELS.filter(m => !m.shutdown || m.shutdown > PRICE_CATALOG_DATE);
    const keys = [...TEXT_MODELS, ...current].map(m => m.provider + ":" + m.model).concat(SEARCH_TOOLS);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.filter(k => !priceValid(DEFAULT_PRICES[k]))).toEqual(["bfl:flux-pro-1.0-expand"]);
    for (const key of keys) expect(isPriceKey(key), key).toBe(true);
    for (const [k,p] of Object.entries(DEFAULT_PRICES)) {
      expect(priceValid(p), k).toBe(true);
      expect(priceLabel(p, "fr"), k).not.toMatch(/NaN|undefined/);
    }
    for (const m of TEXT_MODELS) expect(DEFAULT_PRICES[m.provider + ":" + m.model].unit).toBe("tokens");
    for (const m of current.filter(m => m.kind === "video")) expect(DEFAULT_PRICES[m.provider + ":" + m.model].unit).toBe("video_second");
    expect(DEFAULT_ROUTES.image_generation.model).toBe("gpt-image-2.6-flare");
    expect(USD_TO_EUR_REFERENCE).toBeCloseTo(1 / 1.0754, 6);
  });
  it("garde les nouveaux modèles en dehors du routage automatique", () => {
    for (const id of ["claude-fable-5-2", "claude-fable-5-1", "gpt-6.1-terra", "gpt-6-luna"])
      expect(TEXT_MODELS.find(m => m.model === id)?.enabledByDefault).toBe(false);
    for (const id of ["dreamina-seedance-2-5-flash-261115", "dreamina-seedance-2-0-260128", "gemini-3-pro-image", "veo-3.1-generate-001"])
      expect(MEDIA_MODELS.find(m => m.model === id)?.adminConfirm, id).toBe(true);
  });
  it("autorise les identifiants complets, y compris les identifiants Runware, sans accepter de fournisseur inconnu", () => {
    expect(Object.keys(PRICE_SOURCES).sort()).toEqual(PROVIDER_IDS.filter(p => p !== "pexels" && p !== "pixabay").sort());
    expect(isPriceKey("runware:alibaba:wan@2.6-flash")).toBe(true);
    for (const bad of ["inconnu:any", "constructor:a", "kling:", "byteplus: a", "kling:a\nb", "pixabay:a"]) expect(isPriceKey(bad)).toBe(false);
    expect(priceValid({ unit: "video_second", perSecond: 0.1, outputPerM: 0 })).toBe(false);
    expect(priceValid({ unit: "tokens", inputPerM: 1, cachedInputPerM: -1, outputPerM: 2 })).toBe(false);
  });
  it("applique le barème de Gemini hors promotion dès janvier", () => {
    expect(geminiFlashPrice(Date.UTC(2026, 11, 31, 23, 59, 59))).toMatchObject({ inputPerM: 0.75, outputPerM: 3.75 });
    expect(geminiFlashPrice(Date.UTC(2027, 0, 1))).toMatchObject({ inputPerM: 1.5, outputPerM: 7.5 });
  });
  it("calcule Qwen selon la surface et les images jointes, et FLUX selon les mégapixels", () => {
    const p = DEFAULT_PRICES["alibaba:qwen-image-3.0-pro"];
    if (p.unit !== "image") throw Error("unité incorrecte");
    expect(imageCostUsd(p, { pixels: 2_250_000 })).toBe(0.04);
    expect(imageCostUsd(p, { pixels: 1328 * 1328, references: 1 })).toBeCloseTo(0.043, 6);
    expect(imageCostUsd(p, { pixels: 3072 * 768, references: 2 })).toBeCloseTo(0.081, 6);
    expect(imageCostUsd({ unit: "image", perImage: 0.1 }, { references: 2, pixels: 3_000_000 })).toBe(0.1);
    const flux = DEFAULT_PRICES["bfl:flux-2-pro"];
    if (flux.unit !== "image") throw Error("unité incorrecte");
    expect(imageCostUsd(flux, { referenceMP: 3 })).toBeCloseTo(0.075, 6);
  });
  it("utilise les jetons effectivement produits par Seedance, sinon une estimation distinguant le brouillon", () => {
    const p = DEFAULT_PRICES["byteplus:dreamina-seedance-2-5-260628"];
    if (p.unit !== "video_second") throw Error("unité incorrecte");
    const result = (n: unknown) => byteplusRead({ status: "succeeded", content: { video_url: "https://example.test/clip" }, usage: { completion_tokens: n } });
    const bill = result(100000);
    if (bill.state !== "done") throw Error("reçu illisible");
    expect(videoCostUsd("byteplus", p, { seconds: 5, videoTokens: bill.outputTokens })).toEqual({ usd: 1.07, estimated: false });
    expect(videoCostUsd("byteplus", p, { seconds: 5 }).usd).toBeCloseTo(1.1556, 6);
    expect(videoCostUsd("byteplus", p, { seconds: 5, draft: true }).usd).toBeLessThan(0.52);
    for (const n of [null, 0, -1, 0.2, "1000"]) expect(result(n)).not.toHaveProperty("outputTokens");
    expect(videoCostUsd("kling", p, { seconds: 5, videoTokens: 10 }).estimated).toBe(true);
    expect(videoCostUsd("byteplus", { unit: "video_second", perSecond: 0.25 }, { seconds: 5, videoTokens: 10 })).toEqual({ usd: 1.25, estimated: true });
  });
});
