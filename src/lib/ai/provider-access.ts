import { randomUUID } from "node:crypto";
import { z } from "zod";
import { L } from "../i18n-server";
import { getSetting, setSetting } from "../settings";
import { usesOpenAIAgents } from "../syna-agent/models";
import { alibabaBase, alibabaHeaders } from "./alibaba";
import { ASTRA_MODEL } from "./astra";
import { BFL_BASE } from "./bfl";
import { checkBytePlusAccess } from "./byteplus-access";
import { activeProviderKey, bearer, falAuth, type ProviderId } from "./config";
import { agentsReadable } from "./openai-agents";
import { KLING_BASE, RUNWARE_URL, VERTEX_LOCATION, vertexHeaders } from "./video-direct";

type Result = { ok: boolean; message: string };
const pass = (fr: string, en: string): Result => ({ ok: true, message: L(fr, en) });
const fail = (fr: string, en: string): Result => ({ ok: false, message: L(fr, en) });
const unreadable = () => fail("Réponse inattendue. Impossible de valider la clé.", "Unexpected response. The key could not be verified.");

function refusal(id: ProviderId, status: number, code: unknown): Result {
  if (id === "kling" && (status === 401 || (typeof code === "number" && code >= 1000 && code <= 1004))) {
    return fail("Kling refuse l’authentification. Utilise la clé API de la console Kling 4.0. Les anciennes paires Access Key et Secret Key ne conviennent pas.",
      "Kling rejected authentication. Use an API key from the Kling 4.0 console. Legacy Access Key and Secret Key pairs are unsupported.");
  }
  if (id === "alibaba" && (status === 401 || code === "InvalidApiKey")) {
    return fail("Alibaba Cloud refuse la clé. Vérifie la région et l’espace de travail de Model Studio.", "Alibaba Cloud rejected the key. Check your Model Studio region and workspace.");
  }
  if (status === 402 || code === "Arrearage" || (id === "kling" && code === 1101)) {
    return fail("Vérifie le solde et la facturation du compte fournisseur.", "Check the provider account balance and billing.");
  }
  if (status === 401 || code === "invalidApiKey" || code === "API_KEY_INVALID") {
    const suffix = status === 401 ? " (401)" : "";
    return fail(`Authentification refusée${suffix}. Vérifie la clé et sa date de validité.`, `Authentication rejected${suffix}. Check the key and its expiration date.`);
  }
  if (status === 403) return fail("Accès refusé (403). Vérifie les droits de la clé et du projet.", "Access denied (403). Check key and project permissions.");
  if (status === 429) return fail("Limite de requêtes ou de quota atteinte (429). Réessaie plus tard.", "Request or quota limit reached (429). Try again later.");
  if (status >= 500 || status === 408) return fail(`Service indisponible (${status}). Réessaie plus tard.`, `Service unavailable (${status}). Try again later.`);
  if (id === "vertex" && (status === 400 || status === 404)) {
    return fail("Comptage indisponible. Vérifie le mode Express ou le projet Google Cloud et l’accès à Gemini.", "Token counting unavailable. Check Express mode or your Google Cloud project and Gemini access.");
  }
  if (id === "pixabay" && status === 400) return fail("Pixabay refuse la requête (400). Vérifie la clé API.", "Pixabay rejected the request (400). Check the API key.");
  return status >= 400 ? fail(`Test non concluant (HTTP ${status}).`, `Inconclusive check (HTTP ${status}).`) : unreadable();
}

const envelope = z.looseObject({ error: z.unknown().optional(), errors: z.unknown().optional(), code: z.unknown().optional() });
/** Pas de cache ni de redirection. Seuls les messages locaux sont affichés ou enregistrés. */
async function probe(id: ProviderId, url: string, headers: Record<string, string>, body?: unknown) {
  const post = body !== undefined;
  const r = await fetch(url, {
    method: post ? "POST" : "GET",
    headers: post ? { ...headers, "Content-Type": "application/json" } : headers,
    ...(post ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(12_000), redirect: "error", cache: "no-store",
  });
  const result = envelope.safeParse(await r.json().catch(() => null));
  const data = result.data;
  const firstError = Array.isArray(data?.errors) ? data.errors[0] : data?.errors;
  if (!r.ok || !data || data.error || firstError || (data.code != null && data.code !== 0 && data.code !== "200")) {
    // Ne jamais recopier dans le résultat le corps, l'URL, les en-têtes ou le texte d'une exception.
    const code = data?.code ?? firstError?.code;
    return { failure: refusal(id, r.status, code) } as const;
  }
  return { data } as const;
}

const checks = {
  byteplus: checkBytePlusAccess,
  async kling(key: string) {
    if (key.includes(":")) return refusal("kling", 401, null);
    // GET /account/costs, consultation d'une minute. Ni vidéo, ni stockage du solde.
    const end = Date.now();
    const res = await probe("kling", `${KLING_BASE}/account/costs?start_time=${end - 60_000}&end_time=${end}`,
      { Authorization: `Bearer ${key}`, "Content-Type": "application/json" });
    if (res.failure) return res.failure;
    const info = z.object({ code: z.number().optional(), resource_pack_subscribe_infos: z.array(z.unknown()).nullish() }).safeParse(res.data.data);
    if (res.data.code !== 0 || !info.success || (info.data.code === undefined && !info.data.resource_pack_subscribe_infos)) return unreadable();
    if (info.data.code) return refusal("kling", 200, info.data.code);
    return pass("Kling accepte la clé pour la consultation du compte. Aucune vidéo créée.", "Kling accepted the key for account access. No video was created.");
  },
  async runware(key: string) {
    const taskUUID = randomUUID();
    const res = await probe("runware", RUNWARE_URL, { Authorization: `Bearer ${key}` },
      [{ taskType: "accountManagement", operation: "getDetails", taskUUID }]);
    if (res.failure) return res.failure;
    const row = z.object({ taskType: z.literal("accountManagement"), operation: z.literal("getDetails"), taskUUID: z.literal(taskUUID) });
    return Array.isArray(res.data.data) && res.data.data.some(x => row.safeParse(x).success)
      ? pass("Runware accepte la clé pour la lecture du compte.", "Runware accepted the key for account access.") : unreadable();
  },
  async bfl(key: string) {
    const res = await probe("bfl", `${BFL_BASE}/credits`, { "x-key": key });
    if (res.failure) return res.failure;
    return typeof res.data.credits === "number"
      ? pass("Black Forest Labs accepte la clé sur le serveur européen.", "Black Forest Labs accepted the key on the EU endpoint.") : unreadable();
  },
  async vertex(key: string) {
    const project = getSetting("provider.vertex.project")?.trim() || null;
    const base = project
      ? `https://${VERTEX_LOCATION}-aiplatform.googleapis.com/v1/projects/${encodeURIComponent(project)}/locations/${VERTEX_LOCATION}`
      : "https://aiplatform.googleapis.com/v1";
    const res = await probe("vertex", `${base}/publishers/google/models/gemini-3.1-flash-lite:countTokens`, vertexHeaders(key, project),
      { contents: [{ role: "user", parts: [{ text: "OK" }] }] });
    if (res.failure) return res.failure;
    return typeof res.data.totalTokens === "number" && res.data.totalTokens > 0
      ? pass("Comptage Vertex autorisé. L’accès à Veo reste à vérifier.", "Vertex token counting is authorized. Veo access remains unverified.") : unreadable();
  },
  async anthropic(key: string) {
    const res = await probe("anthropic", "https://api.anthropic.com/v1/messages/count_tokens",
      { "x-api-key": key, "anthropic-version": "2023-06-01" },
      { model: "claude-haiku-4-5", messages: [{ role: "user", content: "OK" }] });
    if (res.failure) return res.failure;
    return typeof res.data.input_tokens === "number" && res.data.input_tokens > 0
      ? pass("Anthropic accepte la clé pour compter les jetons de Claude Haiku.", "Anthropic accepted the key for Claude Haiku token counting.") : unreadable();
  },
  async openai(key: string) {
    const res = await probe("openai", "https://api.openai.com/v1/models", bearer(key));
    if (res.failure) return res.failure;
    const models = res.data.data;
    if (!Array.isArray(models)) return unreadable();
    if (!models.some(m => m?.id === ASTRA_MODEL)) {
      return fail(`Clé OpenAI acceptée. Le modèle ${ASTRA_MODEL} ne figure pas dans le catalogue du projet.`,
        `OpenAI accepted the key. The project does not list ${ASTRA_MODEL}.`);
    }
    if (!usesOpenAIAgents()) return pass(`Clé OpenAI acceptée. ${ASTRA_MODEL} figure dans le catalogue.`, `OpenAI accepted the key. ${ASTRA_MODEL} is listed.`);
    if (!await agentsReadable(key)) {
      return fail("Astra est disponible. La lecture des agents a échoué. Vérifie le droit api.agents.read.",
        "Astra is listed. Agent lookup failed. Check api.agents.read permission.");
    }
    return pass("Astra est disponible et la lecture des agents est autorisée. La première réponse de SINA vérifiera les droits d’écriture.",
      "Astra is listed and agent read access is enabled. SINA’s first reply will check write access.");
  },
  async google(key: string) {
    const res = await probe("google", "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", { "x-goog-api-key": key });
    if (res.failure) return res.failure;
    return Array.isArray(res.data.models) ? pass("Accès au catalogue Gemini confirmé.", "Gemini model list access confirmed.") : unreadable();
  },
  async fal(key: string) {
    const res = await probe("fal", "https://api.fal.ai/v1/models?limit=1", falAuth(key));
    if (res.failure) return res.failure;
    return Array.isArray(res.data.models) ? pass("Accès au catalogue fal.ai confirmé.", "fal.ai model list access confirmed.") : unreadable();
  },
  async alibaba(key: string) {
    const { base, problem } = alibabaBase();
    if (problem) return { ok: false, message: problem };
    const res = await probe("alibaba", `${base}/models?page_no=1&page_size=1`, alibabaHeaders(key));
    if (res.failure) return res.failure;
    const d = res.data;
    const output = z.object({ models: z.array(z.unknown()) });
    if (!Array.isArray(d.data) && !Array.isArray(d.models) && !output.safeParse(d.output).success && !output.safeParse(d.data).success) return unreadable();
    return pass("Clé Alibaba Cloud acceptée, aucune génération facturée.", "Alibaba Cloud key accepted, no billed generation.");
  },
  async pexels(key: string) {
    const res = await probe("pexels", "https://api.pexels.com/v1/search?query=paint&per_page=1", { Authorization: key });
    if (res.failure) return res.failure;
    return Array.isArray(res.data.photos) ? pass("Pexels accepte la clé pour la recherche.", "Pexels accepted the key for search.") : unreadable();
  },
  async pixabay(key: string) {
    const res = await probe("pixabay", `https://pixabay.com/api/?key=${encodeURIComponent(key)}&q=paint&per_page=3`, {});
    if (res.failure) return res.failure;
    return Array.isArray(res.data.hits) ? pass("Pixabay accepte la clé pour la recherche.", "Pixabay accepted the key for search.") : unreadable();
  },
} satisfies Record<ProviderId, (key: string) => Promise<Result>>;

export async function checkProviderAccess(id: ProviderId, options: { recordAlibaba?: boolean } = {}): Promise<Result> {
  const key = activeProviderKey(id);
  if (!key) return getSetting(`provider.${id}.disabled`) === "1"
    ? fail("Ce fournisseur est désactivé.", "This provider is disabled.")
    : fail("Enregistre une clé avant le test.", "Save an API key before testing.");
  if (/[^\x21-\x7e]/.test(key)) return fail("Colle uniquement la clé API, sans espaces.", "Paste only the API key without spaces.");
  const workspace = () => [alibabaBase().base, getSetting("provider.alibaba.workspace")].join("|");
  const target = id === "alibaba" ? workspace() : null;
  let result: Result;
  try {
    result = await checks[id](key);
  } catch {
    result = fail("Fournisseur injoignable ou délai dépassé. Test non concluant.", "Service unreachable or timed out. The check was inconclusive.");
  }
  if (activeProviderKey(id) !== key || (target && target !== workspace())) {
    return fail("Configuration modifiée pendant le test. Relance la vérification.", "Settings changed during the check. Test again.");
  }
  if (id === "alibaba" && options.recordAlibaba !== false) {
    setSetting("provider.alibaba.lastTest", JSON.stringify({ ...result, at: Date.now() }));
  }
  return result;
}
