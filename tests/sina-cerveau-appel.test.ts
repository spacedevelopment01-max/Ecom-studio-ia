/**
 * L'APPEL DU NOUVEAU CERVEAU (22 décembre 2026) : ce qui part vraiment chez le fournisseur, et l'argent. La vraie
 * bibliothèque du fournisseur est remplacée ; tout le reste est le code du Studio (droits, comptage, réservation, plafond,
 * facturation, reçu). Aucun appel réel.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const faux = vi.hoisted(() => ({ envoyes: [] as any[], comptes: [] as any[], erreurs: [] as any[], reponse: null as any, jetons: 12_000 }));
vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error { constructor(public status: number, m: string) { super(m); } }
  class AuthenticationError extends APIError {}
  class BadRequestError extends APIError {}
  class NotFoundError extends APIError {}
  class Anthropic {
    static AuthenticationError = AuthenticationError; static BadRequestError = BadRequestError; static NotFoundError = NotFoundError;
    private stream = (p: any) => ({
      on(_e: string, f: (d: string, t: string) => void) { for (const b of faux.reponse?.content ?? []) if (b.type === "text") f(b.text, b.text); return this; },
      finalMessage: async () => { faux.envoyes.push(structuredClone(p)); const e = faux.erreurs.shift(); if (e) throw e.status === 400 ? new BadRequestError(400, e.message) : Object.assign(new Error(e.message), e.status ? { status: e.status } : {}); return { model: p.model, stop_reason: "end_turn", ...faux.reponse }; },
    });
    private count = async (p: any) => { faux.comptes.push(structuredClone(p)); return { input_tokens: faux.jetons }; };
    messages = { stream: this.stream, countTokens: this.count };
    beta = { messages: { stream: this.stream, countTokens: this.count } };
  }
  return { default: Anthropic, Anthropic };
});
vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (p === "anthropic" ? "sk-ant-essai-0000000000" : null) }));

describe("SINA — ce qui part chez le fournisseur, et ce que ça coûte", async () => {
  const { appelNatif, cacheReadRatio, FilRefuse, FONCTIONS_EN_ESSAI, oublierLaPanneDesEssais } = await import("@/lib/ai/llm");
  const { all, one } = await import("@/lib/db");
  const { EUR } = await import("@/lib/billing");
  const { withTrace, CostCapReached } = await import("@/lib/ai/trace");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { account, project } = await import("./conversation209-fixtures");
  const { outilNatif } = await import("@/lib/syna-agent/cerveau/outils");
  const { getTool } = await import("@/lib/syna-agent/registry");
  const fr = <T,>(fn: () => Promise<T>) => runWithLang({ ui: "fr", content: "fr" }, fn);
  let n = 0;
  const demande = async (o: object = {}) => { const user = await account(), projectId = project(user) as string; return { userId: user.id, projectId, model: "claude-opus-5-6", effort: "medium", system: "Tu es SINA.", tools: [outilNatif(getTool("cahier.ouvrir")!, false), outilNatif(getTool("blog.write")!, true)], messages: [{ role: "user" as const, content: [{ type: "text" as const, text: "Bonjour", cache_control: { type: "ephemeral" as const, ttl: "1h" as const } }] }], maxTokens: 16_000, usageKey: `essai:${++n}`, promptKey: "sina-natif-1", ...o }; };
  const usage = { input_tokens: 1_000, cache_read_input_tokens: 10_000, cache_creation_input_tokens: 1_000, cache_creation: { ephemeral_1h_input_tokens: 1_000 }, output_tokens: 500 };
  beforeEach(() => { faux.envoyes.length = 0; faux.comptes.length = 0; faux.erreurs.length = 0; faux.jetons = 12_000; faux.reponse = { content: [{ type: "text", text: "Bonjour !" }], usage }; oublierLaPanneDesEssais(); });

  it("la demande est celle que la documentation décrit : outils, consigne en mémoire d'une heure, réflexion permanente, effort choisi", async () => {
    const a = await demande(), r = await fr(() => appelNatif(a));
    expect(r).toMatchObject({ content: [{ type: "text", text: "Bonjour !" }], stop: "end_turn", model: "claude-opus-5-6" });
    const p = faux.envoyes[0];
    expect(p).toMatchObject({ model: "claude-opus-5-6", max_tokens: 16_000, output_config: { effort: "medium" }, betas: [...FONCTIONS_EN_ESSAI], thinking: { type: "adaptive", display: "updates", block_binding: { prefix_mismatch_behavior: "drop_block" } } });
    // Ce que ce modèle refuse n'y est jamais : température, réflexion coupée ou à budget, outil imposé.
    for (const k of ["temperature", "top_p", "top_k", "tool_choice"]) expect(p).not.toHaveProperty(k);
    expect(p.system).toHaveLength(1);
    expect(p.system[0].text).toContain("Tu es SINA.");
    expect(p.system[0].cache_control).toEqual({ type: "ephemeral", ttl: "1h" });
    expect(p.tools.map((t: any) => [t.name, !!t.defer_loading])).toEqual([["cahier_ouvrir", false], ["blog_write", true]]);
    // Compté exactement avant l'envoi, outils compris.
    expect(faux.comptes[0].tools).toHaveLength(2);
  });

  it("l'argent : le vrai prix du modèle (4 $ et 20 $ le million, mémoire relue au vingtième), débité au client, avec son reçu", async () => {
    const a = await demande();
    await fr(() => appelNatif(a));
    expect(cacheReadRatio("claude-opus-5-6")).toBe(0.05);
    const c = one<any>("SELECT * FROM ai_calls WHERE usage_key=?", a.usageKey), usd = (1_000 * 4 + 10_000 * 0.2 + 1_000 * 8 + 500 * 20) / 1e6;
    expect(c).toMatchObject({ status: "ok", requested_model: "claude-opus-5-6", cache_read_tokens: 10_000, output_tokens: 500 });
    // En euros au taux du Studio : l'ordre de grandeur d'un pas de réflexion, moins de trois centimes.
    expect(c.cost / EUR).toBeGreaterThan(usd * 0.7);
    expect(c.cost / EUR).toBeLessThan(usd * 1.2);
    expect(one<any>("SELECT status FROM ai_reservations WHERE user_id=? ORDER BY created_at DESC LIMIT 1", a.userId)!.status).not.toBe("reserved");
    // Le même pas redemandé (un redémarrage) rend la réponse déjà payée : aucun second envoi.
    expect(await fr(() => appelNatif(a))).toMatchObject({ content: [{ type: "text", text: "Bonjour !" }] });
    expect(faux.envoyes).toHaveLength(1);
  });

  // 28 décembre 2026 : chaque réponse réserve au pire près d'un demi-euro et coûte deux centimes. Un essai à 1 € se coupait vers 0,55 €, au milieu de la conversation du propriétaire.
  it("un essai à 1 € va presque au bout de son euro, réponse après réponse, sans jamais le dépasser même au pire", async () => {
    const E = await import("@/lib/ai/plafond-essai"), a = await demande(), debut = Date.now();
    process.env.STUDIO_ESSAI_PLAFOND_EUROS = "1"; process.env.STUDIO_ESSAI_DEBUT = String(debut);
    try {
      // Des réponses un peu chères (dix centimes), pour arriver vite près du plafond.
      faux.reponse.usage = { ...usage, output_tokens: 4_800 };
      const places: number[] = []; let arret: unknown = null;
      for (let i = 0; i < 40 && !arret; i++) {
        const avant = E.depensesDeLEssai(debut);
        try { await fr(() => appelNatif({ ...a, usageKey: `syna:essai:${debut}:${i}` })); places.push(faux.envoyes.at(-1).max_tokens); } catch (e) { arret = e; }
        const r = one<any>("SELECT * FROM ai_reservations WHERE user_id=? ORDER BY rowid DESC LIMIT 1", a.userId)!;
        // Au pire : ce qui était déjà dépensé, plus tout ce que cette réponse pouvait coûter.
        if (!arret) { expect(r.amount).toBeGreaterThan(0.1 * EUR); expect(avant + r.amount).toBeLessThanOrEqual(EUR); }
      }
      expect(arret).toBeInstanceOf(E.PlafondDeLEssaiAtteint);
      expect(places[0]).toBe(16_000);
      expect(places.at(-1)).toBeLessThan(16_000); expect(places.at(-1)).toBeGreaterThanOrEqual(E.PLACE_MINIMALE);
      const total = E.depensesDeLEssai(debut) / EUR;
      expect(total).toBeGreaterThan(0.72); expect(total).toBeLessThanOrEqual(1);
      // Le journal dit la place vraiment donnée, et la mémoire du fil n'y perd rien : seule la place change.
      expect(JSON.parse(one<any>("SELECT details FROM ai_calls WHERE user_id=? ORDER BY rowid DESC LIMIT 1", a.userId)!.details).placeDemandee).toBe(places.at(-1));
      const [x, y] = [faux.envoyes[0], faux.envoyes.at(-1)]; expect({ ...y, max_tokens: 0 }).toEqual({ ...x, max_tokens: 0 });
    } finally { delete process.env.STUDIO_ESSAI_PLAFOND_EUROS; delete process.env.STUDIO_ESSAI_DEBUT; }
    // Sans essai, une réponse a toujours toute sa place.
    faux.envoyes.length = 0; await fr(() => appelNatif({ ...a, usageKey: `syna:apres:${debut}` })); expect(faux.envoyes[0].max_tokens).toBe(16_000);
  });

  it("au-delà du budget de ses réponses, rien ne part", async () => {
    const a = await demande();
    await expect(fr(() => withTrace({ projectId: a.projectId, step: "essai", costCapMicro: 1_000 }, () => appelNatif(a)))).rejects.toThrow(CostCapReached);
    expect(faux.envoyes).toHaveLength(0);
  });

  it("un fil refusé se distingue des autres refus : rien n'est facturé, et SINA peut repartir sur un fil neuf", async () => {
    const a = await demande();
    faux.erreurs.push({ status: 400, message: "messages.4.content.0: Invalid `signature` in `thinking` block" });
    await expect(fr(() => appelNatif(a))).rejects.toThrow(FilRefuse);
    expect(all<any>("SELECT cost FROM ai_calls WHERE usage_key=? AND cost>0", a.usageKey)).toHaveLength(0);
    const b = await demande();
    faux.erreurs.push({ status: 400, message: "max_tokens: must be at most 128000" });
    await expect(fr(() => appelNatif(b))).rejects.toThrow(/service d'IA a refusé la demande/);
  });

  it("une fonction encore en essai chez le fournisseur est refusée : l'appel repart sans elle, une seule fois payé", async () => {
    const a = await demande();
    faux.erreurs.push({ status: 400, message: "Unexpected value(s) `thinking-binding-controls-2026-08-01` for the `anthropic-beta` header" });
    await fr(() => appelNatif(a));
    expect(faux.envoyes).toHaveLength(2);
    expect(faux.envoyes[1]).not.toHaveProperty("betas");
    expect(faux.envoyes[1].thinking).toEqual({ type: "adaptive" });
    expect(all<any>("SELECT 1 FROM ai_calls WHERE usage_key=? AND status='ok'", a.usageKey)).toHaveLength(1);
    // Et les suivants ne la redemandent plus pendant une heure.
    await fr(async () => appelNatif(await demande()));
    expect(faux.envoyes[2]).not.toHaveProperty("betas");
  });

  it("une coupure en plein appel : résultat incertain, jamais relancé tout seul", async () => {
    const a = await demande();
    faux.erreurs.push({ message: "socket hang up" });
    await expect(fr(() => appelNatif(a))).rejects.toThrow(/Résultat incertain/);
    await expect(fr(() => appelNatif(a))).rejects.toThrow();
    expect(faux.envoyes).toHaveLength(1);
  });

  it("un refus du modèle ne laisse rien à relire, et se lit comme tel", async () => {
    faux.reponse = { content: [{ type: "text", text: "partiel" }], stop_reason: "refusal", usage };
    const a = await demande(), r = await fr(() => appelNatif(a));
    expect(r).toMatchObject({ stop: "refusal", content: [] });
    expect(one<any>("SELECT status FROM ai_calls WHERE usage_key=?", a.usageKey)!.status).toBe("refused");
  });
});
