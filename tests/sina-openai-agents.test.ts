/** Transport simulé de bout en bout. Aucune clé réelle, aucun accès réseau. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { account, project } from "./conversation209-fixtures";
import { id, all, one } from "@/lib/db";
import { getSetting, setSetting, setJsonSetting } from "@/lib/settings";
import { ASTRA_MODEL } from "@/lib/ai/astra";
import { agentRequest, agentsReadable, openaiAgentSend } from "@/lib/ai/openai-agents";
import { llmJson, type LlmCall } from "@/lib/ai/llm";
import type { TextRequest } from "@/lib/ai/text-providers";
import { SINA_AGENT, SINA_AGENT_SETTING } from "@/lib/syna-agent/models";
import { sinaConversationStatus } from "@/lib/syna-agent/diagnostic";
import { threadFor } from "@/lib/syna-agent/thread";
import { decidePending, runAgent, submitMessage } from "@/lib/syna-agent/loop";
import { addMessage, getRun, pendingOf, lastMessages } from "@/lib/syna-agent/store";
import { addNotes, corrigerFiche, ficheDuFil, ficheOf } from "@/lib/syna-agent/fiche";
import { adDecisions, realAdDeps } from "@/lib/ads-v2/deps";
import { loadProject } from "@/lib/projects";
import { enregistrerLesFaits } from "@/lib/syna-agent/faits-a-montrer";
import * as llm from "@/lib/ai/llm";
import sharp from "sharp";
import { clientNotesBrief } from "@/lib/syna-agent/custom-theme/site-facts";

const session = "https://api.openai.com/v1/agents/sessions";
const usage = { input_tokens: 1000, input_tokens_details: { cached_tokens: 200 }, output_tokens: 120 };
const req: TextRequest = {
  system: "Décide.", model: ASTRA_MODEL, maxOutput: 4000, effort: "medium", jsonSchema: { type: "object" },
  turns: [{ role: "user", parts: [{ type: "text", text: "Bonjour" }, { type: "image", jpegBase64: "YWJj" }] }],
};
const ok = { message: "Je t’écoute.", actions: [], done: true, intent: "discussion",
  mission: null, inventoryOnly: null, askField: null, question: null };
const fixture = async () => {
  const user = await account(), pid = project(user) as string;
  return { user, pid, cid: threadFor(user, pid) };
};
const keys = [SINA_AGENT_SETTING, "provider.openai.disabled", "ai.prices.checkedAt"];
let saved: (string | null)[];
beforeEach(() => {
  saved = keys.map(getSetting);
  setJsonSetting(SINA_AGENT_SETTING, true);
  setSetting("provider.openai.disabled", null);
  setSetting("ai.prices.checkedAt", String(Date.now()));
  vi.stubEnv("OPENAI_API_KEY", "marqueur-fictif-sans-acces");
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  vi.stubEnv("AI_GATEWAY_PROVIDERS", "");
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("Appel réseau interdit."); }));
});
afterEach(() => {
  keys.forEach((key, index) => setSetting(key, saved[index]));
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function simulate(opts: { reply?: unknown; reject?: number; turnsError?: number; missing?: number; output?: number; status?: string } = {}) {
  const bodies: Record<string, any>[] = [];
  let reads = 0, deletes = 0;
  const fetcher = vi.fn(async (url: string, init: RequestInit) => {
    if (url.endsWith("/responses/input_tokens")) return Response.json({ input_tokens: 9000 });
    if (url === session && init.method === "POST") {
      bodies.push(JSON.parse(String(init.body)));
      if (opts.reject) return new Response("à ne pas recopier", { status: opts.reject });
      return Response.json({ id: "sess_" + bodies.length });
    }
    const root = session + "/sess_" + bodies.length;
    if (url === root && init.method === "DELETE") { deletes++; return Response.json({ deleted: true }); }
    if (url === root + "/turns?order=desc&limit=2") {
      if (opts.turnsError) return new Response("", { status: opts.turnsError });
      const late = ++reads <= (opts.missing ?? 0);
      return Response.json({ data: [{ id: "turn_test", subagent_id: null, status: opts.status ?? "completed",
        usage: late ? null : { ...usage, output_tokens: opts.output ?? usage.output_tokens } }] });
    }
    if (url === root + "/turns/turn_test/items?order=desc&limit=100") {
      const item = (turn_id: string, phase: string, text: string) => ({
        type: "message", role: "assistant", turn_id, phase, status: "completed", content: [{ type: "output_text", text }],
      });
      return Response.json({ data: [
        item("turn_autre", "final_answer", "autre demande"), item("turn_test", "commentary", "brouillon"),
        item("turn_test", "final_answer", JSON.stringify(opts.reply ?? ok)),
      ] });
    }
    throw new Error("Route inattendue " + url);
  });
  vi.stubGlobal("fetch", fetcher);
  return { bodies, fetcher, deletes: () => deletes };
}

describe("SINA avec OpenAI Agents", () => {
  it("présélectionne Agents seulement dans le Codespace privé et respecte le choix du propriétaire", () => {
    setSetting(SINA_AGENT_SETTING, null);
    vi.stubEnv("CODESPACES", "true");
    vi.stubEnv("CODESPACE_NAME", "essai-sina");
    vi.stubEnv("STUDIO_CIEL_CODESPACE", "");
    expect(sinaConversationStatus().provider).toBe("anthropic");
    vi.stubEnv("STUDIO_CIEL_CODESPACE", "https://essai-sina-3000.app.github.dev");
    // Le nouveau cerveau répond partout, Codespace compris (22 décembre 2026) ; l'ancien, remis exprès comme secours, y garde
    // sa présélection d'OpenAI Agents.
    expect(sinaConversationStatus()).toMatchObject({ agents: false, provider: "anthropic" });
    setJsonSetting("sina.cerveau", { mode: "formulaire" });
    expect(sinaConversationStatus()).toMatchObject({ agents: true, ...SINA_AGENT, access: "configured", validPrice: true, knownLimits: true });
    expect(JSON.stringify(sinaConversationStatus())).not.toContain("marqueur-fictif");
    setJsonSetting(SINA_AGENT_SETTING, false);
    expect(sinaConversationStatus().provider).toBe("anthropic");
    setSetting("sina.cerveau", null);
  });
  it("limite le contrôle de disponibilité à une lecture, sans lancement de session", async () => {
    const read = vi.fn(async () => Response.json({ data: [] }));
    vi.stubGlobal("fetch", read);
    expect(await agentsReadable("fictif")).toBe(true);
    expect(read).toHaveBeenCalledExactlyOnceWith("https://api.openai.com/v1/agents?limit=1", expect.objectContaining({ method: "GET" }));
  });
  it("garde les images, attend le relevé, ignore les commentaires et supprime la session", async () => {
    const api = simulate({ missing: 2 });
    const receipt = vi.fn();
    const res = await openaiAgentSend(req, "fictif", { limitCents: 25, receipt, pause: async () => {} });
    expect(res).toMatchObject({ text: JSON.stringify(ok), stop: "end_turn", usage: { input: 1000, cachedInput: 200, output: 120 } });
    expect(api.bodies).toHaveLength(1);
    expect(api.bodies[0]).toMatchObject({
      agent: { model: ASTRA_MODEL, tools: [], multi_agent: { enabled: false }, text: { format: { type: "json_schema", schema: req.jsonSchema } } },
      environment: { type: "none" }, spend_control: { limit: 25 },
    });
    expect(api.bodies[0].input[0].content[1]).toEqual({ type: "input_image", image_url: "data:image/jpeg;base64,YWJj" });
    expect(api.fetcher.mock.calls.every(([, init]) => new Headers(init.headers).get("OpenAI-Beta") === "agents=v1")).toBe(true);
    expect(receipt.mock.calls).toEqual([["sess_1", false], ["sess_1", true]]);
    expect(api.deletes()).toBe(1);
    expect(() => agentRequest(req, 0)).toThrow();
  });
  it("utilise le vrai parcours, le schéma strict et un seul débit pour un message rejoué", async () => {
    const { user, pid, cid } = await fixture(), api = simulate();
    const input = { text: "Bonjour, que propose le studio ?", requestId: id(), discussion: true };
    const r = submitMessage(user, cid, input);
    await runAgent(r.id, r.job_id!);
    expect(getRun(r.id)?.status).toBe("done");
    expect(lastMessages(cid, 8).some(m => m.content?.message === ok.message)).toBe(true);
    expect(submitMessage(user, cid, input).id).toBe(r.id);
    await runAgent(r.id, r.job_id!);
    expect(api.bodies).toHaveLength(1);
    const schema = api.bodies[0].agent.text.format.schema;
    const action = schema.properties.actions.items;
    expect((action.$ref ? schema.$defs[action.$ref.split("/").pop()] : action).properties.args.type).toBe("string");
    expect(api.bodies[0].spend_control.limit).toBeGreaterThan(0);
    expect(JSON.stringify(api.bodies)).not.toContain("marqueur-fictif");
    expect(all("SELECT model,input_units,output_units FROM usage_events WHERE project_id=?", pid)).toEqual([
      { model: ASTRA_MODEL, input_units: 1000, output_units: 120 },
    ]);
    expect(api.deletes()).toBe(1);
  });
  it("exige l’accord du client avant de mémoriser une décision proposée par Astra", async () => {
    const { user, cid } = await fixture();
    const note = { sujet: "Palette", value: "bleu nuit", decision: true, portee: "tout" };
    const api = simulate({ reply: { ...ok, intent: "decision", message: "", done: false,
      actions: [{ tool: "start.note", args: JSON.stringify({ notes: [note] }), why: null }] } });
    const r = submitMessage(user, cid, { requestId: id(), text: "Je valide le bleu nuit." });
    await runAgent(r.id, r.job_id!);
    const pending = getRun(r.id)!;
    expect(pending.status).toBe("waiting_confirmation");
    expect(ficheOf(cid).notes).toEqual([]);
    expect(api.deletes()).toBe(1);
    decidePending(user, cid, { pendingId: pendingOf(pending)!.id, approve: true });
    const next = simulate();
    await runAgent(r.id, getRun(r.id)!.job_id!);
    expect(ficheOf(cid).notes).toContainEqual(expect.objectContaining(note));
    expect(JSON.stringify(next.bodies[0].input)).toContain(note.value);
  });
  it("accepte une question libre dont les choix facultatifs sont nuls", async () => {
    const { user, cid } = await fixture();
    const text = "Quelle matière utilises-tu ?";
    const api = simulate({ reply: { ...ok, message: "", question: { text, choices: null }, done: false } });
    const r = submitMessage(user, cid, { requestId: id(), text: "Aide-moi à préciser mon offre", discussion: true });
    await runAgent(r.id, r.job_id!);
    expect(lastMessages(cid, 6).some(m => m.content?.question?.text === text)).toBe(true);
    expect(api.bodies).toHaveLength(1);
  });
  it("bloque un argument illisible avant toute modification sans seconde facturation", async () => {
    const { user, cid } = await fixture();
    const api = simulate({ reply: { ...ok, intent: "decision", actions: [{ tool: "start.note", args: "{", why: null }] } });
    const r = submitMessage(user, cid, { requestId: id(), text: "Je valide ma palette." });
    await expect(runAgent(r.id, r.job_id!)).rejects.toThrow();
    expect(api.bodies).toHaveLength(1);
    expect(api.deletes()).toBe(1);
    expect(ficheOf(cid).notes).toEqual([]);
  });
  it("n'invente aucun décompte si le fournisseur ne le fournit jamais", async () => {
    const api = simulate({ missing: 20 });
    await expect(openaiAgentSend(req, "fictif", { limitCents: 25, receipt: vi.fn(), pause: async () => {} })).rejects.toThrow(/Impossible de lire ce que/);
    expect(api.bodies).toHaveLength(1);
    expect(api.deletes()).toBe(1);
  });
  it("bloque une clé désactivée sans repli vers Claude", async () => {
    const { user, cid } = await fixture(), api = simulate();
    vi.stubEnv("ANTHROPIC_API_KEY", "marqueur-autre");
    setSetting("provider.openai.disabled", "1");
    const r = submitMessage(user, cid, { requestId: id(), text: "Bonjour", discussion: true });
    await expect(runAgent(r.id, r.job_id!)).rejects.toMatchObject({ code: "AI_ACCESS_MISSING" });
    expect(api.fetcher).not.toHaveBeenCalled();
    expect(sinaConversationStatus().access).toBe("disabled");
  });
  it.each([{ reject: 403, status: "released", deletes: 0 }, { turnsError: 429, status: "uncertain", deletes: 1 }])(
    "ne recrée pas une session après un échec $status", async ({ reject, turnsError, status, deletes }) => {
      const { user, cid, pid } = await fixture(), api = simulate({ reject, turnsError });
      const r = submitMessage(user, cid, { requestId: id(), text: "Comment démarrer ?", discussion: true });
      await expect(runAgent(r.id, r.job_id!)).rejects.toThrow();
      expect(api.bodies).toHaveLength(1);
      expect(api.deletes()).toBe(deletes);
      expect(one("SELECT status FROM ai_reservations WHERE project_id=?", pid)).toEqual({ status });
    });
  it("même si le fournisseur dépasse la limite, le débit est borné et la réponse acquise est rejouable", async () => {
    const { user, pid } = await fixture(), api = simulate({ reply: { checked: true }, output: 25000 });
    const call: LlmCall = { task: "agent_conversation", userId: user.id, projectId: pid, usageKey: id(),
      system: "Contrôle", prompt: "Texte", routing: { prefer: SINA_AGENT }, sinaAgent: true, maxTokens: 4000 };
    const check = () => llmJson(call, z.object({ checked: z.boolean() }), { strict: true });
    expect(await check()).toEqual({ checked: true });
    expect(await check()).toEqual({ checked: true });
    expect(api.bodies).toHaveLength(1);
    const row = one<{ amount: number; actual: number }>("SELECT amount, actual FROM ai_reservations WHERE project_id=?", pid)!;
    expect(row.actual).toBe(row.amount);
    expect(one<{ cost: number }>("SELECT cost FROM usage_events WHERE project_id=?", pid)!.cost).toBeGreaterThan(row.amount);
  });
  it("relit les décisions au moment de rédiger et de vérifier une publicité, sans dévoiler un fait masqué", async () => {
    const { pid, cid } = await fixture();
    const hidden = "atelier du vieux quai";
    addNotes(cid, [
      { sujet: "Adresse", value: hidden, decision: true, portee: "tout" },
      { sujet: "Message", value: "Privilégier la simplicité", decision: true, portee: "publicites" },
    ]);
    enregistrerLesFaits(cid, [{ sujet: "adresse", valeur: hidden, etat: "ne_montre_pas" }]);
    expect(ficheDuFil(cid, pid, { text: "Ma pub", phase: 8 })).not.toContain(hidden);
    expect(clientNotesBrief(pid)).not.toContain(hidden);
    const ad = realAdDeps(null, loadProject(pid), false);
    const writer = vi.spyOn(llm, "llmJson").mockResolvedValue({});
    try {
      await ad.writeCopy("Rédige", "Brouillon", id());
      corrigerFiche(pid, { type: "note", sujet: "Message", value: "Parler du confort" });
      const photo = await sharp({ create: { width: 16, height: 16, channels: 3, background: "white" } }).png().toBuffer();
      await ad.review(photo, "Vérifie", id());
      expect(writer.mock.calls[0][0].prompt).toContain("Privilégier la simplicité");
      expect(writer.mock.calls[1][0].prompt).toContain("Parler du confort");
      expect(writer.mock.calls[1][0].prompt).not.toContain("Privilégier la simplicité");
      for (const [call] of writer.mock.calls) expect(call.prompt).not.toContain(hidden);
    } finally { writer.mockRestore(); }
  });
  it("retrouve les choix de la bonne marque après 430 messages et 30 décisions sur un autre support", async () => {
    const { user, pid, cid } = await fixture(), other = await fixture();
    addNotes(cid, [
      { sujet: "Symbole", value: "Boussole argentée", decision: true, portee: "tout", domaine: "identite" },
      { sujet: "Angle", value: "Montrer le vélo au lever du jour", decision: true, portee: "publicites", domaine: "communication" },
      { sujet: "Publications", value: "Chronique du samedi", decision: true, portee: "publications" },
      { sujet: "Teinte", value: "Reflet fluorescent", genre: "refuse", portee: "images" },
    ]);
    addNotes(other.cid, [{ sujet: "Séparation", value: "Marque voisine", decision: true }]);
    for (let i=0; i<430; i++) addMessage(cid, i%2 ? "assistant" : "user", i%2 ? { message: "D’accord" } : { text: "Colis " + i });
    addNotes(cid, Array.from({ length: 30 }, (_, i) => ({
      sujet: "Gamme " + i, value: "Emballage spécial " + i, portee: "site" as const, decision: true, domaine: "offre" as const,
    })));
    const text = "Fais pareil pour la pub.";
    const api = simulate(), r = submitMessage(user, cid, { text, requestId: id(), discussion: true });
    await runAgent(r.id, r.job_id!);
    for (const data of [JSON.stringify(api.bodies[0].input), ficheDuFil(cid,pid,{ text, phase: 5 }), adDecisions(pid)]) {
      expect(data).toContain("Boussole argentée");
      expect(data).toContain("vélo au lever du jour");
      expect(data).toContain("Reflet fluorescent");
      expect(data).not.toContain("Marque voisine");
    }
    expect(adDecisions(pid)).not.toMatch(/Emballage spécial|Chronique du samedi/);
    expect(clientNotesBrief(pid)).toContain("Boussole argentée");
    expect(clientNotesBrief(pid)).not.toContain("vélo au lever du jour");
    expect(clientNotesBrief(pid,"publications")).toContain("Chronique du samedi");
    expect(clientNotesBrief(pid,"publications")).not.toMatch(/Emballage spécial|vélo au lever du jour/);
    corrigerFiche(pid, { type: "note", sujet: "Symbole", value: "Girouette dorée" });
    expect(adDecisions(pid)).toContain("Girouette dorée");
    expect(adDecisions(pid)).not.toContain("Boussole argentée");
    corrigerFiche(pid, { type: "note", sujet: "Symbole", value: null });
    expect(adDecisions(pid)).not.toMatch(/Girouette|Boussole/);
  });
});
