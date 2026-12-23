/**
 * Fournisseurs, modèles et routage des tâches.
 * Tout est modifiable dans l'administration ; ces valeurs sont des points de
 * départ. Les clients n'ont jamais besoin de clé : E-COM STUDIO IA fournit l'IA.
 */
import { currentAstraRoute, currentAstraSettings } from "./astra";
import { DEFAULT_PRICES, USD_TO_EUR_REFERENCE, type Price } from "./price-catalogue";
export { DEFAULT_PRICES, PRIX_PAR_IMAGE_GPT_IMAGE_26, type Price } from "./price-catalogue";
import { getJsonSetting, getSetting } from "../settings";
import { UserFacingError } from "../jobs";
import { L } from "../i18n-server";
import { POLICY_ROUTES } from "../orchestrator/policy";
import { GATEWAY_KEY, gatewayProviders } from "./gateway";
export { bearer, falAuth, GATEWAY_KEY, gatewayProviders, isGatewayKey } from "./gateway";

export const PROVIDER_IDS = ["anthropic", "openai", "google", "fal", "alibaba", "pexels", "pixabay", "vertex", "kling", "byteplus", "runware", "bfl"] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

// Libellés affichés dans l'administration : accesseurs évalués à la lecture, dans la langue de l'interface.
const provider = (name: { fr: string; en: string }, role: { fr: string; en: string }, keyHelp: { fr: string; en: string }, docs: string) => ({
  get name() {
    return L(name.fr, name.en);
  },
  get role() {
    return L(role.fr, role.en);
  },
  get keyHelp() {
    return L(keyHelp.fr, keyHelp.en);
  },
  docs,
});

export const PROVIDERS: Record<ProviderId, { readonly name: string; readonly role: string; readonly keyHelp: string; docs: string }> = {
  // Fabricants vidéo accordés par le propriétaire (référence, partie 16 : 18 novembre 2026 ; Seedance le 21). Inactifs
  // tant que leur clé n'est pas saisie ici ; chaque modèle attend aussi la confirmation de l'administration.
  vertex: provider({ fr: "Google Vertex AI (vidéo Veo 3.1)", en: "Google Vertex AI (Veo 3.1 video)" }, { fr: "Plans vidéo Veo 3.1 Fast et Lite, image de départ et de fin, personnes interdites sans accord (calcul aux États-Unis)", en: "Veo 3.1 Fast and Lite video shots, start and end frame, people disallowed without consent (computed in the United States)" }, { fr: "Clé d'API Google Cloud (mode express) ; ou jeton d'accès avec l'identifiant du projet ci-dessous", en: "Google Cloud API key (express mode); or access token with the project ID below" }, "https://docs.cloud.google.com/vertex-ai/generative-ai/docs/models/veo/3-1-generate"),
  kling: provider({ fr: "Kling en direct (vidéo)", en: "Kling direct (video)" }, { fr: "Plans vidéo Kling 4.0, durée toujours envoyée, fichiers copiés tout de suite (gardés 30 jours chez Kling)", en: "Kling 4.0 video shots, duration always sent, files copied right away (kept 30 days at Kling)" }, { fr: "Clé API de la console Kling pour les modèles 4.0", en: "API key from the Kling console for 4.0 models" }, "https://kling.ai/document-api/apiReference/commonInfo"),
  byteplus: provider({ fr: "BytePlus ModelArk (vidéo Seedance)", en: "BytePlus ModelArk (Seedance video)" }, { fr: "Plans vidéo Seedance, identifiant haché du client envoyé à chaque appel, brouillon avant la version finale", en: "Seedance video shots, hashed customer ID sent with each call, draft before the final version" }, { fr: "Clé API de la console BytePlus ModelArk (Asie du Sud-Est)", en: "API key from the BytePlus ModelArk console (Southeast Asia)" }, "https://docs.byteplus.com/en/docs/modelark/base-url-and-authentication"),
  // Black Forest Labs (Flux), accordé le 18 novembre 2026 (contrat européen) : seulement au choix du client dans
  // l'atelier (retouche guidée, agrandir le cadre, scène avec référence). Inactif tant que sa clé n'est pas saisie ici.
  bfl: provider({ fr: "Black Forest Labs (images Flux)", en: "Black Forest Labs (Flux images)" }, { fr: "Atelier : retouche guidée (Kontext), version story ou carrée (agrandir le cadre), scène avec la photo du produit (FLUX.2) ; point d'accès européen", en: "Workshop: guided edits (Kontext), story or square version (expand the frame), scene from the product photo (FLUX.2); European endpoint" }, { fr: "Clé d'API de Black Forest Labs (en-tête x-key)", en: "Black Forest Labs API key (x-key header)" }, "https://docs.bfl.ai"),
  runware: provider({ fr: "Runware (secours vidéo)", en: "Runware (video backup)" }, { fr: "Seul intermédiaire accordé, en secours quand un fabricant est en panne ; coût exact de chaque appel", en: "Only approved intermediary, as backup when a maker is down; exact cost of each call" }, { fr: "Clé d'API Runware", en: "Runware API key" }, "https://runware.ai/docs/llms.txt"),
  anthropic: provider(
    { fr: "Anthropic (Claude)", en: "Anthropic (Claude)" },
    { fr: "Compréhension de l’offre, stratégie, rédaction, code des thèmes, contrôle qualité", en: "Offer understanding, strategy, copywriting, theme code, quality control" },
    { fr: "Clé API de la console Anthropic (sk-ant-…)", en: "API key from the Anthropic Console (sk-ant-…)" },
    "https://platform.claude.com/",
  ),
  openai: provider(
    { fr: "OpenAI (images et textes)", en: "OpenAI (images and text)" },
    { fr: "Toutes les images du Studio (logos, planches, sites, publications, atelier), la recherche et la création des angles, le code des sites, la voix des vidéos, la vérification gratuite des photos", en: "All the Studio's images (logos, boards, websites, posts, workshop), the research and creation of the angles, the website code, the videos' voice, the free photo check" },
    { fr: "Clé API OpenAI (sk-…) pour les modèles de texte et d’image", en: "OpenAI API key (sk-…) for text and image models" },
    "https://platform.openai.com/docs/guides/image-generation",
  ),
  google: provider(
    { fr: "Google Gemini API (retouche de l'atelier)", en: "Google Gemini API (workshop edits)" },
    { fr: "Un outil de retouche que le client peut choisir lui-même dans l'atelier. Les vidéos Veo passent par Google Vertex AI.", en: "An editing tool the customer can pick in the workshop. Veo videos go through Google Vertex AI." },
    { fr: "Clé Gemini API (Google AI Studio)", en: "Gemini API key (Google AI Studio)" },
    "https://ai.google.dev/gemini-api/docs/video",
  ),
  fal: provider(
    { fr: "fal.ai (modèles vidéo et image tiers)", en: "fal.ai (third-party video and image models)" },
    { fr: "Alternative pour la vidéo image-vers-vidéo", en: "Alternative for image-to-video generation" },
    { fr: "Clé fal.ai (Key …)", en: "fal.ai key (Key …)" },
    "https://fal.ai/models",
  ),
  alibaba: provider(
    { fr: "Alibaba Cloud (vidéos Wan, Model Studio)", en: "Alibaba Cloud (Wan videos, Model Studio)" },
    { fr: "Vidéos Wan. Ses images Qwen ne servent pas : celles du Studio sont toutes faites par OpenAI.", en: "Wan videos. Its Qwen images aren't used: the Studio's are all made by OpenAI." },
    { fr: "Clé API Model Studio (DashScope, sk-…) de la région choisie ci-dessous", en: "Model Studio (DashScope) API key (sk-…) for the region chosen below" },
    "https://www.alibabacloud.com/help/en/model-studio/",
  ),
  pexels: provider(
    { fr: "Pexels (photos libres de droits)", en: "Pexels (royalty-free photos)" },
    { fr: "Vraies photos du métier, gratuites, avant toute image payante (entreprises de services)", en: "Real trade photos, free, before any paid image (service businesses)" },
    { fr: "Clé API Pexels (gratuite ; nouvelles clés parfois suspendues par Pexels : Pixabay fait aussi photos et vidéos)", en: "Pexels API key (free; Pexels sometimes suspends new keys: Pixabay also provides photos and videos)" },
    "https://www.pexels.com/api/",
  ),
  pixabay: provider(
    { fr: "Pixabay (photos libres de droits)", en: "Pixabay (royalty-free photos)" },
    { fr: "Photos et vidéos libres de droits, gratuites (montages vidéo, visuels)", en: "Free royalty-free photos and videos (video edits, visuals)" },
    { fr: "Clé API Pixabay (gratuite)", en: "Pixabay API key (free)" },
    "https://pixabay.com/api/docs/",
  ),
};

export type TaskId =
  | 'agent_conversation'
  | "vision_analysis"
  | "strategy"
  | "copywriting"
  | "theme_design"
  | "theme_edit"
  | "theme_custom"
  | "quality_control"
  | "photo_triage"
  | "cutout_check"
  | "logo_symbol"
  | "social_planning"
  | "social_copy"
  | "classification"
  | "video_direction"
  | "art_direction"
  | "ad_creative"
  | "blog_topics"
  | "blog_writing"
  | "image_generation"
  | "video_generation";

const task = (fr: string, en: string, kind: "llm" | "image" | "video") => ({
  get label() {
    return L(fr, en);
  },
  kind,
});

/** Tâches et libellés (dans la langue de l'interface, évalués à la lecture). */
export const TASKS: Record<TaskId, { readonly label: string; kind: "llm" | "image" | "video" }> = {
  agent_conversation: task('Dialogue de l’agent central', 'Central assistant conversation', 'llm'),
  // Commun aux produits et aux services (#204) : lecture de la description, du lien et des photos éventuelles.
  vision_analysis: task("Compréhension de l’offre (texte et photos)", "Offer understanding (text and photos)", "llm"),
  strategy: task("Direction de marque et stratégie", "Brand direction and strategy", "llm"),
  copywriting: task("Rédaction (fiches, pages, marque)", "Copywriting (product pages, pages, brand)", "llm"),
  theme_design: task("Conception du thème boutique", "Store theme design", "llm"),
  theme_edit: task("Retouches du thème par conversation", "Theme edits via chat", "llm"),
  theme_custom: task("Thème entièrement sur mesure (plan et sections)", "Fully custom theme (plan and sections)", "llm"),
  quality_control: task("Contrôle qualité", "Quality control", "llm"),
  photo_triage: task("Tri des photos du produit avant détourage", "Product photo sorting before cutout", "llm"),
  cutout_check: task("Contrôle visuel des détourages", "Visual check of cutouts", "llm"),
  logo_symbol: task("Symbole de logo sur mesure (dessin vectoriel)", "Custom logo symbol (vector drawing)", "llm"),
  social_planning: task("Planification éditoriale", "Content planning", "llm"),
  social_copy: task("Textes des publications", "Social post copy", "llm"),
  classification: task("Classement des fichiers", "File organization", "llm"),
  video_direction: task("Réalisation vidéo (concept, storyboard)", "Video direction (concept, storyboard)", "llm"),
  art_direction: task("Direction artistique des images (briefs photo)", "Image art direction (photo briefs)", "llm"),
  ad_creative: task("Publicités (audiences, accroches, annonces, plan de test)", "Ads (audiences, hooks, ad copy, test plan)", "llm"),
  blog_topics: task("Sujets d'articles de blog", "Blog post topics", "llm"),
  blog_writing: task("Rédaction des articles de blog", "Blog post writing", "llm"),
  image_generation: task("Génération d'images (décors)", "Image generation (backgrounds)", "image"),
  video_generation: task("Génération vidéo (plans)", "Video generation (shots)", "video"),
};

/**
 * Effort : valeur propre au fournisseur et au modèle (Anthropic `output_config.effort`, OpenAI `reasoning.effort`,
 * Gemini `thinkingLevel`), validée par le catalogue des modèles de texte (text-models.ts).
 */
export type Route = { provider: ProviderId; model: string; effort?: string };

/**
 * Routage par défaut de chaque tâche : dérivé de la politique centrale (src/lib/orchestrator/policy.ts), seul
 * endroit qui décrit capacité, niveau et effort par tâche. Le réglage « ai.routes » de l'administration prime.
 */
export const DEFAULT_ROUTES: Record<TaskId, Route> = POLICY_ROUTES;

/**
 * Fournisseurs quittés par le propriétaire (22 novembre 2026 : Higgsfield, remplacé par Runware comme seul intermédiaire
 * de secours). Un réglage déjà enregistré en base qui en choisit un est ignoré : le Studio retombe sur le réglage par
 * défaut, sans rien changer à la base.
 */
export const FOURNISSEURS_QUITTES: ReadonlySet<string> = new Set(["higgsfield"]);

export function routeFor(task: TaskId): Route {
  const custom = getJsonSetting<Partial<Record<TaskId, Route>>>("ai.routes", {});
  const own = custom[task];
  return currentAstraRoute({ ...DEFAULT_ROUTES[task], ...(own && !FOURNISSEURS_QUITTES.has(String(own.provider ?? "")) ? own : {}) });
}

export function priceFor(provider: string, model: string): Price | null {
  const custom = currentAstraSettings(getJsonSetting<Record<string, Price>>("ai.prices", {}));
  return custom[`${provider}:${model}`] ?? DEFAULT_PRICES[`${provider}:${model}`] ?? null;
}

/** Tarifs à revérifier au-delà de ce délai (alerte dans l'administration). */
export const PRICE_REVIEW_DAYS = 90;

/** Date de la dernière vérification des tarifs par l'administration (null : jamais confirmés). */
export function pricesCheckedAt(): number | null {
  const v = Number(getSetting("ai.prices.checkedAt"));
  return Number.isFinite(v) && v > 0 ? v : null;
}

/** Une seule échéance pour le contrôle avant dépense et pour l'administration. */
export function pricesFresh(at: number | null): boolean {
  return !!at && Date.now() - at <= PRICE_REVIEW_DAYS * 86400_000;
}

/**
 * Tarif obligatoire avant toute génération payante : un modèle sans tarif connu serait compté 0 €
 * et contournerait l'enveloppe IA des clients. La génération est donc refusée.
 */
export function requirePrice(provider: string, model: string): Price {
  const p = priceFor(provider, model);
  if (!p || !priceValid(p)) throw new UserFacingError(L(`Tarif inconnu pour ${provider}:${model} : renseignez-le dans l'administration (Modèles et tarifs) avant d'utiliser ce modèle.`, `Unknown price for ${provider}:${model}. Enter it in the admin settings (Models and pricing) before using this model.`), "AI_PRICE_MISSING");
  assertPricesFresh();
  return p;
}

/**
 * Tarifs (et taux USD → EUR) jamais confirmés ou confirmés il y a plus de PRICE_REVIEW_DAYS jours : un tarif
 * périmé pourrait sous-estimer la dépense réelle chez le fournisseur. Toute génération payante est alors refusée
 * (jamais d'estimation optimiste) jusqu'à la confirmation dans l'administration (« J'ai vérifié les tarifs »).
 */
export function assertPricesFresh() {
  const at = pricesCheckedAt();
  if (pricesFresh(at)) return;
  throw new UserFacingError(
    at
      ? L(`Les créations payantes sont en pause au Studio : ses tarifs n'ont pas été vérifiés depuis plus de ${PRICE_REVIEW_DAYS} jours. Rien n'est compté.`, `Paid creations are paused in the Studio: its prices haven't been checked for over ${PRICE_REVIEW_DAYS} days. Nothing is counted.`)
      : L("Les créations payantes sont en pause au Studio : ses tarifs n'ont jamais été confirmés. Rien n'est compté.", "Paid creations are paused in the Studio: its prices were never confirmed. Nothing is counted."),
    "AI_PRICE_UNVERIFIED",
  );
}

/**
 * Limites réelles des modèles de texte (documentation Anthropic) : fenêtre d'entrée, sortie maximale, et seuil
 * au-delà duquel un autre barème peut s'appliquer (au-delà, l'appel est refusé : barème non garanti).
 * Modèle absent de cette table : refusé (limites inconnues = coût non borné).
 */
export const TEXT_MODEL_LIMITS: Record<string, { context: number; maxOutput: number; flatPriceUpTo: number }> = {
  "claude-fable-5-2": { context: 1_000_000, maxOutput: 128_000, flatPriceUpTo: 200_000 },
  "claude-fable-5-1": { context: 1_000_000, maxOutput: 128_000, flatPriceUpTo: 200_000 },
  "claude-opus-5-6": { context: 1_000_000, maxOutput: 128_000, flatPriceUpTo: 200_000 },
  "claude-opus-5-5": { context: 1_000_000, maxOutput: 128_000, flatPriceUpTo: 200_000 },
  "claude-sonnet-5-6": { context: 1_000_000, maxOutput: 128_000, flatPriceUpTo: 200_000 },
  "claude-sonnet-5-5": { context: 1_000_000, maxOutput: 128_000, flatPriceUpTo: 200_000 },
  "claude-haiku-5-5": { context: 1_000_000, maxOutput: 128_000, flatPriceUpTo: 100_000 },
  "claude-haiku-4-5": { context: 200_000, maxOutput: 64_000, flatPriceUpTo: 200_000 },
};

/** Marge de change appliquée au coût MAXIMAL réservé (le fournisseur facture en dollars). */
export const FX_SAFETY = 1.05;

export function priceValid(p: Price): boolean {
  const pos = (n: unknown) => typeof n === "number" && Number.isFinite(n) && n > 0;
  const optional = (n: unknown) => n === undefined || pos(n);
  if (!p || typeof p !== "object") return false;
  if (p.unit === "tokens") return pos(p.inputPerM) && pos(p.outputPerM) && optional(p.imageInputPerM) && optional(p.imageOutputPerM) && optional(p.cachedInputPerM) && optional(p.audioInputPerM) && optional(p.audioOutputPerM);
  if (p.unit === "image") return pos(p.perImage) && optional(p.perImage2K) && optional(p.perInputImage) && optional(p.perReferenceMP) && optional(p.inputPerM) && optional(p.imageInputPerM) && optional(p.outputPerM);
  if (p.unit === "video_second") return pos(p.perSecond) && optional(p.outputPerM) && optional(p.draftPerSecond);
  if (p.unit === "call") return pos(p.perCall);
  return false;
}

export function usdToEur(): number {
  return getJsonSetting<number>("billing.usdToEur", USD_TO_EUR_REFERENCE);
}
/** Le change du Studio (euros pour un dollar) le jour des essais réels de novembre 2026, où les coûts ont été relevés en euros. */
export const CHANGE_DES_ESSAIS = 0.86;
/**
 * Un coût relevé en euros dans un essai réel, remis au change en vigueur, comme la facture et comme chaque réserve : le même
 * appel coûte plus d'euros quand le dollar monte. Laissé à l'ancien change, le prix annoncé au client était trop bas (8 %
 * depuis le 15 décembre 2026) et une création pouvait s'arrêter au double de l'annonce avant sa dernière vérification.
 */
export const auChangeEnVigueur = (mesure: number, change: number = CHANGE_DES_ESSAIS): number => mesure * (usdToEur() / change);

/**
 * Clés lues aussi dans l'environnement (ex. secrets GitHub Codespaces) : elles survivent à un codespace recréé,
 * sans passer par la base. La clé saisie dans l'administration reste prioritaire.
 */
const ENV_KEYS: Record<ProviderId, string[]> = { vertex: [], kling: [], byteplus: [], runware: [], bfl: [], anthropic: ["ANTHROPIC_API_KEY"], openai: ["OPENAI_API_KEY"], google: ["GOOGLE_API_KEY", "GEMINI_API_KEY"], fal: ["FAL_KEY", "FAL_API_KEY"], alibaba: ["DASHSCOPE_API_KEY", "ALIBABA_MODEL_STUDIO_API_KEY"], pexels: ["PEXELS_API_KEY"], pixabay: ["PIXABAY_API_KEY"] };
export const providerEnvKey = (p: ProviderId): string | null => ENV_KEYS[p].map((k) => process.env[k]?.trim()).find(Boolean) ?? null;

export function providerKey(p: ProviderId): string | null {
  // Espaces ou retour à la ligne copiés avec la clé : retirés (sinon le fournisseur la refuse).
  const key = getSetting(`provider.${p}.apiKey`)?.trim() || providerEnvKey(p) || (gatewayProviders().includes(p) ? GATEWAY_KEY : null);
  // Accepter aussi l'en-tête copié depuis la documentation. Le test et le moteur lisent la même clé.
  if (!key) return null;
  switch (p) {
    case "kling": case "byteplus": case "runware": case "openai": case "alibaba":
      return key.replace(/^(?:Authorization:[ \t]*)?Bearer[ \t]+/i, "");
    case "vertex": return key.replace(/^(?:(?:Authorization:[ \t]*)?Bearer[ \t]+|x-goog-api-key:[ \t]*)/i, "");
    case "google": return key.replace(/^x-goog-api-key:[ \t]*/i, "");
    case "bfl": return key.replace(/^x-key:[ \t]*/i, "");
    case "fal": return key.replace(/^(?:Authorization:[ \t]*)?Key[ \t]+/i, "");
    case "anthropic": return key.replace(/^x-api-key:[ \t]*/i, "");
    case "pexels": return key.replace(/^Authorization:[ \t]*/i, "");
    default: return key;
  }
}

export function providerEnabled(p: ProviderId): boolean {
  return !!providerKey(p) && getSetting(`provider.${p}.disabled`) !== "1";
}

/**
 * Clé à utiliser pour un appel : aucune si le fournisseur est désactivé dans l'administration
 * (le bouton « Désactiver » coupe vraiment les appels, y compris avec une clé venant de l'environnement).
 */
export function activeProviderKey(p: ProviderId): string | null {
  return providerEnabled(p) ? providerKey(p) : null;
}

/** Le moteur local fonctionne sans fournisseur : il ne remplace pas l'IA, il l'outille. */
export function aiAvailability() {
  const llm = providerEnabled("anthropic");
  // Toutes les images sont faites par OpenAI ; Veo passe par Vertex, plus par l'API Gemini (23 novembre 2026). Avant, une clé
  // Google ou Alibaba seule annonçait des créations qui ne pouvaient pas partir.
  const image = providerEnabled("openai");
  const video = providerEnabled("fal") || providerEnabled("alibaba") || providerEnabled("vertex") || providerEnabled("kling") || providerEnabled("byteplus") || providerEnabled("runware");
  // Vidéo UGC : une personne générée (images) puis animée (vidéo) ; sa voix venait de Veo 3 par l'API Google.
  const ugc = image && video;
  const ugcVoice = ugc && providerEnabled("google");
  return { llm, image, video, ugc, ugcVoice };
}
