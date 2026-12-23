import { ASTRA_KEY } from "./astra";

/** Catalogue du Studio, dollars US, tarif standard hors remises et contrats spécifiques. */
export const PRICE_CATALOG_DATE = "2026-12-15";
export const FX_SOURCE = "https://www.ecb.europa.eu/stats/exchange/eurofxref/shared/pdf/2026/12/20261214.pdf";
export const USD_TO_EUR_REFERENCE = 0.929887; // 1 EUR = 1,0754 USD, BCE du 14 décembre 2026.

// Les banques d'images gratuites n'ont ni modèle génératif ni fiche tarifaire modifiable.
export const PRICE_SOURCES = {
  openai: "https://developers.openai.com/api/docs/pricing",
  anthropic: "https://platform.claude.com/docs/en/about-claude/pricing",
  google: "https://ai.google.dev/gemini-api/docs/pricing",
  vertex: "https://cloud.google.com/vertex-ai/generative-ai/pricing",
  fal: "https://fal.ai/models",
  alibaba: "https://www.alibabacloud.com/help/en/model-studio/model-pricing",
  byteplus: "https://docs.byteplus.com/en/docs/ModelArk/model-pricing",
  kling: "https://kling.ai/document-api/pricing/base/video",
  bfl: "https://bfl.ai/pricing",
  runware: "https://runware.ai/docs/models-api/pricing",
} as const;

export const SEARCH_TOOLS = ["anthropic:web_search", "openai:web_search"];
export const isPriceKey = (key: string) => {
  const i = key.indexOf(":");
  return i > 0 && Object.hasOwn(PRICE_SOURCES, key.slice(0, i)) && /^[a-zA-Z0-9][a-zA-Z0-9._:/@-]{0,159}$/.test(key.slice(i + 1));
};

/** Tarifs publics (USD) servant au calcul du coût. À vérifier et ajuster dans l'administration. */
export type Price =
  | { unit: "tokens"; inputPerM: number; outputPerM: number; imageInputPerM?: number; imageOutputPerM?: number; /** Entrée déjà lue (en cache), quand le fournisseur la facture moins cher. */ cachedInputPerM?: number; /** Son lu et son produit (la voix des vidéos). */ audioInputPerM?: number; audioOutputPerM?: number }
  /**
   * Image au forfait. `perImage` est la borne de réservation (le plafond de la carte) ; quand le fournisseur rend ses
   * jetons (OpenAI), le coût compté est celui des jetons réels : texte `inputPerM`, image jointe `imageInputPerM`, sortie
   * `outputPerM` (22 novembre 2026 : 0,12 $ comptés par image quand la facture en dit environ deux fois moins).
   */
  | { unit: "image"; perImage: number; perImage2K?: number; perInputImage?: number; perReferenceMP?: number; inputPerM?: number; imageInputPerM?: number; outputPerM?: number }
  | { unit: "video_second"; perSecond: number; outputPerM?: number; draftPerSecond?: number }
  /** Outil facturé à l'appel (ex. recherche web OpenAI : `openai:web_search`). */
  | { unit: "call"; perCall: number };

/** Sortie carrée haute qualité, 1 756 jetons. L'entrée et les aperçus s'ajoutent à la réservation. */
export const PRIX_PAR_IMAGE_GPT_IMAGE_26 = 0.0527;

// Le Studio envoie uniquement du texte et des images, jamais une vidéo de référence.
// 16:9 ou 9:16, 24 images/s : largeur × hauteur × 24 / 1024. Réservation arrondie vers le haut.
// Le décompte final utilise usage.completion_tokens quand BytePlus le fournit.
const seedance = (outputPerM: number, draft = false): Price => ({
  unit: "video_second", outputPerM,
  perSecond: Math.ceil(21600 * outputPerM) / 1e6,
  ...(draft ? { draftPerSecond: Math.ceil(854 * 480 * 24 / 1024 * outputPerM) / 1e6 } : {}),
});
/** Alibaba fixe le seuil 1K à 2 250 000 pixels. Les tarifs personnalisés au forfait gardent leur sens. */
export function imageCostUsd(rate: Extract<Price, { unit: "image" }>,
  units: { images?: number; pixels?: number; references?: number; referenceMP?: number; input?: number }) {
  const output = (units.pixels ?? 0) > 2_250_000 ? rate.perImage2K ?? rate.perImage : rate.perImage;
  return (units.images ?? 1) * output + (units.references ?? 0) * (rate.perInputImage ?? 0)
    + (units.referenceMP ?? 0) * (rate.perReferenceMP ?? 0) + (units.input ?? 0) * (rate.inputPerM ?? 0) / 1e6;
}

export function videoCostUsd(provider: string, rate: Extract<Price, { unit: "video_second" }>,
  units: { seconds?: number; draft?: boolean; videoTokens?: number }) {
  const tokens = units.videoTokens;
  if (provider === "byteplus" && rate.outputPerM != null && tokens != null && Number.isSafeInteger(tokens) && tokens > 0)
    return { usd: tokens * rate.outputPerM / 1e6, estimated: false };
  const perSecond = units.draft ? rate.draftPerSecond ?? rate.perSecond : rate.perSecond;
  return { usd: (units.seconds ?? 0) * perSecond, estimated: true };
}

const text = (inputPerM: number, cachedInputPerM: number, outputPerM: number): Price =>
  ({ unit: "tokens", inputPerM, cachedInputPerM, outputPerM });
const video = (perSecond: number): Price => ({ unit: "video_second", perSecond });
const image = (perImage: number, inputPerM?: number): Price =>
  ({ unit: "image", perImage, ...(inputPerM == null ? {} : { inputPerM }) });
const gpt25 = (): Price => ({ unit: "tokens", inputPerM: 5, outputPerM: 30, imageInputPerM: 8, imageOutputPerM: 30 });
const gpt26 = (): Price => ({ unit: "image", perImage: PRIX_PAR_IMAGE_GPT_IMAGE_26, inputPerM: 5, imageInputPerM: 8, outputPerM: 30 });

export function geminiFlashPrice(at: number): Price {
  // La promotion de Google se termine le 31 décembre. Pas de prix promotionnel permanent en base.
  return at < Date.UTC(2027, 0, 1) ? text(0.75, 0.075, 3.75) : text(1.5, 0.15, 7.5);
}

export const DEFAULT_PRICES: Record<string, Price> = {
  "anthropic:claude-fable-5-2": text(8, 0.2, 40),
  "anthropic:claude-fable-5-1": text(10, 0.25, 50),
  "anthropic:claude-opus-5-6": text(4, 0.2, 20),
  "anthropic:claude-opus-5-5": text(4, 0.2, 20),
  "anthropic:claude-sonnet-5-6": text(2, 0.1, 10),
  "anthropic:claude-sonnet-5-5": text(2, 0.1, 10),
  "anthropic:claude-haiku-5-5": text(0.1, 0.01, 0.5),
  "anthropic:claude-haiku-4-5": text(1, 0.1, 5),
  "anthropic:web_search": { unit: "call", perCall: 0.01 },
  "openai:web_search": { unit: "call", perCall: 0.01 },
  [ASTRA_KEY]: text(8, 0.4, 40),
  "openai:gpt-6.2-sol": text(2, 0.10, 10),
  "openai:gpt-6.1-terra": text(1, 0.05, 5),
  "openai:gpt-6-luna": text(0.10, 0.01, 0.50),
  "openai:gpt-5.6-sol": text(5, 0.50, 30),
  "openai:gpt-5.6-terra": text(2, 0.20, 12),
  "openai:gpt-5.6-luna": text(0.20, 0.02, 1.20),
  "openai:gpt-image-2.6-flare": gpt26(),
  "openai:gpt-image-2.6-sunburst": gpt26(),
  "openai:gpt-image-2.5-flare": gpt25(),
  "openai:gpt-image-2.5-sunburst": gpt25(),
  "openai:gpt-image-2": gpt25(),
  // La voix des vidéos (page du modèle lue le 23 décembre 2026) : texte lu et écrit, son lu et son produit.
  "openai:gpt-audio-1.5": { unit: "tokens", inputPerM: 2.5, outputPerM: 10, audioInputPerM: 32, audioOutputPerM: 64 },
  // Les prix historiques restent consultables pour les anciennes créations, hors routage.
  "openai:gpt-image-1": { unit: "tokens", inputPerM: 5, outputPerM: 40, imageInputPerM: 10, imageOutputPerM: 40 },
  get "google:gemini-3.8-flash"() { return geminiFlashPrice(Date.now()); },
  "google:gemini-3.5-flash-lite": text(0.30, 0.03, 2.50),
  // Image 1K, coût des jetons d'entrée en plus.
  "google:gemini-2.5-flash-image": image(0.039, 0.30),
  "google:gemini-3.1-flash-image": image(0.0672, 0.50),
  "google:gemini-3.1-flash-lite-image": image(0.0336, 0.25),
  "google:gemini-3-pro-image": image(0.1344, 2),
  "google:veo-3.0-generate-001": video(0.40),
  "google:veo-3.0-fast-generate-001": video(0.15),
  "vertex:veo-3.1-generate-001": video(0.20),
  "vertex:veo-3.1-fast-generate-001": video(0.08),
  "vertex:veo-3.1-lite-generate-001": video(0.03),
  // 720p, sans entrée vidéo, 1 et 0,6 unité/s au tarif de référence de 0,157 USD/unité.
  "kling:kling-4.0": video(0.157),
  "kling:kling-4.0-flash": video(0.0942),
  "byteplus:dreamina-seedance-2-0-mini-260615": seedance(3.50),
  "byteplus:dreamina-seedance-2-0-fast-260128": seedance(5.60),
  "byteplus:dreamina-seedance-2-0-260128": seedance(7),
  "byteplus:dreamina-seedance-2-5-260628": seedance(10.70, true),
  "byteplus:dreamina-seedance-2-5-flash-261115": seedance(7),
  "fal:fal-ai/kling-video/v2.1/pro/image-to-video": video(0.098),
  "fal:fal-ai/kling-video/v3/pro/image-to-video": video(0.112),
  "fal:fal-ai/kling-video/v3/standard/image-to-video": video(0.084),
  "fal:fal-ai/nano-banana-2/edit": image(0.08),
  // Quatre références de 1 MP au plus, une sortie de 1 MP.
  "fal:fal-ai/flux-2/klein/9b/edit": { unit: "image", perImage: 0.011, perReferenceMP: 0.011 },
  "bfl:flux-kontext-pro": image(0.04),
  "bfl:flux-2-pro": { unit: "image", perImage: 0.03, perReferenceMP: 0.015 },
  // FLUX Expand (ancienne API, tarif non publié) reste verrouillé sans saisie manuelle.
  "bfl:flux-pro-1.0-fill": image(0.05),
  "runware:alibaba:wan@2.6-flash": video(0.025),
  "runware:google:veo@3.1-lite": video(0.03),
  "runware:klingai:6@1": video(0.07),
  "runware:bytedance:seedance@2.0-mini": video(0.0817),
  // Alibaba international. Le prix d'entrée s'ajoute pour chaque référence effectivement envoyée.
  "alibaba:qwen-image-3.0-pro": { unit: "image", perImage: 0.04, perImage2K: 0.075, perInputImage: 0.003 },
  "alibaba:qwen-image-3.0": { unit: "image", perImage: 0.03, perInputImage: 0.003 },
  "alibaba:qwen-image-2.1-turbo": image(0.016),
  "alibaba:qwen-image-2.1-pro": image(0.04),
  "alibaba:qwen-image-2.0": image(0.035),
  "alibaba:qwen-image-2.0-pro": image(0.075),
  "alibaba:wan2.2-i2v-flash": video(0.036),
  "alibaba:wan2.6-i2v-flash": video(0.0375),
  "alibaba:wan2.6-i2v": video(0.10),
  "alibaba:wan2.6-t2v": video(0.10),
  "alibaba:wan2.7-i2v": video(0.10),
  "alibaba:wan2.7-t2v": video(0.10),
  "alibaba:wan3.0-video": video(0.10),
  "alibaba:wan3.0-video-prime": video(0.14),
};

/** Libellé de lecture. L’éditeur conserve toutes les unités de la fiche du fournisseur. */
export function priceLabel(p: Price, lang: string) {
  const fr = lang === "fr";
  const fmt = new Intl.NumberFormat(fr ? "fr-FR" : "en-US", { maximumFractionDigits: 8 });
  const usd = (n: number) => fr ? fmt.format(n) + " $" : "$" + fmt.format(n);
  const perM = fr ? "par million de jetons" : "per million tokens";
  if (p.unit === "call") return usd(p.perCall) + (fr ? " par appel" : " per call");
  const parts: string[] = [];
  if (p.unit === "video_second") {
    parts.push(usd(p.perSecond) + " / s");
    if (p.draftPerSecond) parts.push((fr ? "brouillon " : "draft ") + usd(p.draftPerSecond) + " / s");
    if (p.outputPerM) parts.push(usd(p.outputPerM) + " " + perM);
  } else {
    if (p.unit === "image" && !p.outputPerM) parts.push(usd(p.perImage) + " / image");
    if (p.unit === "image" && p.perImage2K) parts.push(usd(p.perImage2K) + " / image 2K");
    if (p.unit === "image" && p.perInputImage) parts.push(usd(p.perInputImage) + (fr ? " / référence" : " / reference"));
    if (p.unit === "image" && p.perReferenceMP) parts.push(usd(p.perReferenceMP) + (fr ? " / MP en entrée" : " / input MP"));
    if (p.inputPerM) parts.push((fr ? "entrée " : "input ") + usd(p.inputPerM));
    if (p.imageInputPerM) parts.push((fr ? "image jointe " : "input image ") + usd(p.imageInputPerM));
    if (p.unit === "tokens" && p.cachedInputPerM) parts.push("cache " + usd(p.cachedInputPerM));
    if (p.outputPerM) parts.push((fr ? "sortie " : "output ") + usd(p.outputPerM));
    if (p.unit === "tokens" && p.imageOutputPerM && p.imageOutputPerM !== p.outputPerM)
      parts.push((fr ? "image produite " : "image output ") + usd(p.imageOutputPerM));
    if (p.unit === "tokens" && p.audioInputPerM) parts.push((fr ? "son lu " : "audio input ") + usd(p.audioInputPerM));
    if (p.unit === "tokens" && p.audioOutputPerM) parts.push((fr ? "son produit " : "audio output ") + usd(p.audioOutputPerM));
    if (p.inputPerM || p.outputPerM) parts.push(perM);
  }
  return parts.join(" · ");
}
