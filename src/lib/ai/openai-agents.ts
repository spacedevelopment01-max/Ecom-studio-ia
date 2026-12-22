import { L } from "@/lib/i18n-server";
import { z } from "zod";
import { setTimeout as wait } from "node:timers/promises";
import { bearer } from "./gateway";
import { ASTRA_MODEL } from "./astra";
import { ProviderHttpError, type TextRequest, type TextResult, type TextUsage } from "./text-providers";

/**
 * Un pas de décision, une session sans machine, réseau, sous-agent ni outil externe.
 * La mémoire persistante, l'exécution et les accords restent dans le Studio. Une correction
 * ou un oubli s'applique dès le pas suivant, même si la suppression distante est retardée.
 */
const BASE = "https://api.openai.com/v1/agents/sessions";
/** Vérifie le droit de lecture sans demander d'inférence ni conserver les agents du compte. */
export async function agentsReadable(key: string) {
  const res = await fetch("https://api.openai.com/v1/agents?limit=1", {
    method: "GET", headers: { ...bearer(key), "OpenAI-Beta": "agents=v1" },
    redirect: "error", cache: "no-store", signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) {
    await res.body?.cancel().catch(() => undefined);
    return false;
  }
  const list = await res.json().catch(() => null);
  return !list?.error && Array.isArray(list?.data);
}

const identifier = z.string().regex(/^[A-Za-z0-9_-]{1,256}$/);
const token = z.number().int().nonnegative().safe();
const usageSchema = z.object({
  input_tokens: token,
  output_tokens: token,
  input_tokens_details: z.object({ cached_tokens: token }),
});
const turns = z.object({ data: z.array(z.object({
  id: identifier, subagent_id: z.string().nullable(), status: z.string(), usage: usageSchema.nullish(),
})) });
const message = z.object({
  role: z.literal("assistant"), type: z.literal("message"), phase: z.literal("final_answer"),
  status: z.literal("completed"), turn_id: identifier,
  content: z.array(z.object({ type: z.literal("output_text"), text: z.string() })).min(1),
});
type Options = {
  limitCents: number;
  receipt: (sessionId: string, deleted: boolean) => void;
  fetcher?: typeof fetch;
  pause?: (ms: number) => Promise<void>;
};

function usageOf(raw: z.infer<typeof usageSchema> | null | undefined): TextUsage | null {
  if (!raw || !raw.input_tokens || raw.input_tokens_details.cached_tokens > raw.input_tokens) return null;
  return { input: raw.input_tokens, cachedInput: raw.input_tokens_details.cached_tokens, output: raw.output_tokens };
}

export function agentRequest(req: TextRequest, limitCents: number) {
  if (req.model !== ASTRA_MODEL || !req.jsonSchema || !Number.isSafeInteger(limitCents) || limitCents < 1)
    throw new ProviderHttpError(400, L("La conversation avec SINA est mal réglée.", "The conversation with SINA is set up incorrectly."));
  const input = req.turns.map(t => ({
    type: "message", role: t.role,
    content: t.parts.map(p => {
      if (p.type === "text") return { type: t.role === "assistant" ? "output_text" : "input_text", text: p.text };
      const image_url = "data:image/jpeg;base64," + p.jpegBase64;
      if (image_url.length > 1_048_576) throw new ProviderHttpError(400, "Image trop lourde pour la session SINA.");
      return { type: "input_image", image_url };
    }),
  }));
  return {
    agent: {
      model: req.model, instructions: req.system, tools: [], multi_agent: { enabled: false },
      ...(req.effort ? { reasoning: { effort: req.effort } } : {}),
      text: { format: { type: "json_schema", schema: req.jsonSchema } },
    },
    input, environment: { type: "none" }, spend_control: { limit: limitCents }, stream: false,
  };
}

export async function openaiAgentSend(req: TextRequest, key: string, opts: Options): Promise<TextResult> {
  const request = opts.fetcher ?? fetch, pause = opts.pause ?? wait;
  const headers = { ...bearer(key), "OpenAI-Beta": "agents=v1", "Content-Type": "application/json" };
  const signal = AbortSignal.timeout(240_000);
  const post = await request(BASE, {
    method: "POST", headers, body: JSON.stringify(agentRequest(req, opts.limitCents)), signal,
    redirect: "error", cache: "no-store",
  });
  // Un refus avant création est le seul cas non facturé. Après acceptation, jamais de second POST.
  if (!post.ok) throw new ProviderHttpError(post.status, "Création de la session OpenAI Agents refusée.");
  const { id } = z.object({ id: identifier }).parse(await post.json());
  const url = BASE + "/" + id;
  const read = async (path: string) => {
    // Une lecture interrompue est récupérable sans recréer de travail facturable.
    for (let attempt = 0; ; attempt++) {
      let res: Response;
      try {
        res = await request(url + path, { method: "GET", headers, cache: "no-store", redirect: "error", signal });
      } catch (e) {
        if (signal.aborted || attempt >= 2) throw e;
        await pause(500 * (attempt + 1));
        continue;
      }
      if (res.ok) return res.json() as Promise<unknown>;
      if (attempt >= 2 || (res.status < 500 && res.status !== 429))
        throw new Error("Lecture de la session Agents impossible (HTTP " + res.status + ").");
      await pause(500 * (attempt + 1));
    }
  };
  try {
    opts.receipt(id, false);
    let completed = 0;
    for (let poll = 0; poll < 240; poll++) {
      if (poll) await pause(1000);
      const page = turns.parse(await read("/turns?order=desc&limit=2"));
      const turn = page.data.find(t => t.subagent_id === null);
      if (!turn || turn.status === "queued" || turn.status === "in_progress") continue;
      if (turn.status === "waiting") throw new Error("Action externe inattendue dans la session SINA.");
      const usage = usageOf(turn.usage);
      // L'usage peut arriver après le dernier message. Seuls des relevés en lecture sont autorisés.
      if (!usage && ++completed < 8) continue;
      if (!usage) throw new Error(L("Impossible de lire ce que la conversation avec SINA a compté.", "What the conversation with SINA counted can't be read."));
      const result = { model: req.model, usage };
      if (turn.status !== "completed") return { ...result, text: "", stop: "other" };
      const items = z.object({ data: z.array(z.unknown()) }).parse(await read("/turns/" + turn.id + "/items?order=desc&limit=100"));
      for (const item of items.data) {
        const parsed = message.safeParse(item);
        if (!parsed.success || parsed.data.turn_id !== turn.id) continue;
        const text = parsed.data.content.map(p => p.text).join("");
        if (text.trim()) return { ...result, text, stop: "end_turn" };
      }
      return { ...result, text: "", stop: "other" };
    }
    throw new Error("Délai de réponse de la session SINA dépassé.");
  } finally {
    // Une coupure ou un refus de suppression ne doit jamais provoquer une nouvelle facturation.
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await request(url, { method: "DELETE", headers, redirect: "error", signal: AbortSignal.timeout(5000) });
        if (res.ok || res.status === 404) { opts.receipt(id, true); break; }
      } catch { /* le reçu reste marqué à supprimer */ }
      if (attempt === 1) console.warn("[sina] Suppression de session Agents à vérifier dans les reçus.");
    }
  }
}
