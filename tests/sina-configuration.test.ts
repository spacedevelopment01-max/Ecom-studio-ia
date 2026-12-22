import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { account, project, emptySpend } from "./conversation209-fixtures";
import { id } from "@/lib/db";
import { getSetting, setSetting, setJsonSetting } from "@/lib/settings";
import { runWithLang } from "@/lib/i18n-server";
import { assertPricesFresh, PRICE_REVIEW_DAYS } from "@/lib/ai/config";
import { sinaConversationStatus } from "@/lib/syna-agent/diagnostic";
import { threadFor } from "@/lib/syna-agent/thread";
import { submitMessage, runAgent } from "@/lib/syna-agent/loop";
import { getRun, lastMessages } from "@/lib/syna-agent/store";

describe("Conversation SINA, diagnostic local et blocages avant dépense", () => {
  const keys = ["ai.prices.checkedAt", "provider.anthropic.disabled", "sina.brand_chain", "sina.cerveau"];
  let saved: (string | null)[];
  beforeEach(() => {
    saved = keys.map(getSetting);
    for (const key of keys) setSetting(key, null);
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("AI_PRICES_CHECKEDAT", "");
    vi.stubEnv("AI_GATEWAY_PROVIDERS", "");
    vi.stubEnv("STUDIO_SYNA_AGENT", "1");
  });
  afterEach(() => {
    keys.forEach((key, index) => setSetting(key, saved[index]));
    vi.unstubAllEnvs();
  });

  it("montre simultanément les deux blocages, sans appel ni secret", () => {
    const before = emptySpend();
    expect(sinaConversationStatus()).toMatchObject({ enabled: true, access: "missing", validPrice: true, pricesFresh: false, knownLimits: true });
    vi.stubEnv("ANTHROPIC_API_KEY", "marqueur-fictif-non-utilisable");
    const configured = sinaConversationStatus();
    expect(configured.access).toBe("configured");
    expect(JSON.stringify(configured)).not.toContain("marqueur-fictif");
    setSetting("provider.anthropic.disabled", "1");
    vi.stubEnv("STUDIO_SYNA_AGENT", "0");
    // Le modèle de la conversation se règle avec le nouveau cerveau (22 décembre 2026) ; l'ancien garde son réglage.
    setJsonSetting("sina.cerveau", { model: "claude-inconnu" });
    expect(sinaConversationStatus()).toMatchObject({ cerveau: "natif", enabled: false, access: "disabled", knownLimits: false, validPrice: false });
    setJsonSetting("sina.cerveau", { mode: "formulaire" }); setJsonSetting("sina.brand_chain", { strong: { model: "modele-inconnu" } });
    expect(sinaConversationStatus()).toMatchObject({ cerveau: "formulaire", enabled: false, access: "disabled", knownLimits: false, validPrice: false });
    expect(emptySpend()).toEqual(before);
  });

  it("signale un tarif périmé sans attendre le lendemain du blocage", () => {
    setSetting("ai.prices.checkedAt", String(Date.now()));
    expect(sinaConversationStatus().pricesFresh).toBe(true);
    expect(() => assertPricesFresh()).not.toThrow();
    setSetting("ai.prices.checkedAt", String(Date.now() - PRICE_REVIEW_DAYS * 86400_000 - 1000));
    expect(sinaConversationStatus().pricesFresh).toBe(false);
    expect(() => assertPricesFresh()).toThrow();
  });

  it.each([
    { withProject: false, accessOnly: false, lang: "fr" },
    { withProject: true, accessOnly: false, lang: "en" },
    { withProject: false, accessOnly: true, lang: "fr" },
  ] as const)("garde le message sans consigne technique pour le client %j", async ({ withProject, accessOnly, lang }) => {
    await runWithLang({ ui: lang, content: lang }, async () => {
      if (accessOnly) setSetting("ai.prices.checkedAt", String(Date.now()));
      const user = await account();
      const cid = threadFor(user, withProject ? project(user) : null);
      const before = emptySpend();
      const r = submitMessage(user, cid, { requestId: id(), text: "Je prépare ma marque de confitures. Comment démarrer ?", discussion: true });
      await expect(runAgent(r.id, r.job_id!)).rejects.toMatchObject({ code: accessOnly ? "AI_ACCESS_MISSING" : "AI_PRICE_UNVERIFIED" });
      const result = getRun(r.id);
      expect(result?.status).toBe("failed");
      expect(result?.error).toContain(lang === "fr" ? "Ton message est enregistré" : "Your message has been saved");
      expect(result?.error).not.toMatch(/anthropic|tarif|pricing|admin/i);
      expect(lastMessages(cid, 10).filter(m => m.role === "user")).toHaveLength(1);
      expect(emptySpend()).toMatchObject({ calls: before.calls, ledger: before.ledger, usage: before.usage });
    });
  });
});
