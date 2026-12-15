import {vi} from "vitest";
vi.mock("@/lib/public-download",()=>import("./public-download-double"));
import { describe, expect, it } from "vitest";
import { createUser } from "@/lib/auth";
import { run } from "@/lib/db";
import { assertCanSpend, balance, creditTopup, EUR, getSubscription, monthlyAllowanceMicro, monthlyPriceEur, recordUsage, syncAllowance } from "@/lib/billing";

describe("forfaits et budget IA caché", () => {
  it("prix mensuel du forfait (équivalent mensuel en annuel) et budget IA caché du forfait", () => {
    expect(monthlyPriceEur({ plan: "creer", billing: "month" })).toBe(69);
    // À l'année : le même budget par mois que la formule au mois (15 décembre 2026).
    expect(monthlyPriceEur({ plan: "vendre", billing: "year" })).toBe(99);
    expect(monthlyPriceEur({ plan: null, billing: null })).toBe(69); // ancien abonnement → « Créer »
    // Ancien abonné : budget calculé sur le prix qu'il paie encore (79,90 €) jusqu'au renouvellement.
    expect(monthlyPriceEur({ plan: "vendre", billing: "month", price_cents: 7990 })).toBe(79.9);
    // Budget = 40 % du prix mensuel HT (TVA 20 %) après le premier mois : Dominer 169 € TTC → 140,83 € HT → 56,33 €.
    expect(monthlyAllowanceMicro({ status: "active", plan: "dominer", billing: "month" } as any) / EUR).toBeCloseTo(56.333333, 5);
    expect(monthlyAllowanceMicro({ status: "none", plan: "dominer" } as any)).toBe(0);
  });

  it("découverte gratuite : aucun budget IA ; une consommation n'est jamais débitée deux fois", async () => {
    const u = await createUser(`b${Date.now()}@test.fr`, "motdepasse-test", "B");
    run("UPDATE users SET role = 'client' WHERE id = ?", u.id); // le premier compte de la base est administrateur
    expect(balance(u.id).available).toBe(0);
    expect(() => assertCanSpend(u.id, 2 * EUR)).toThrow(/utilisée à 100 %/);
    creditTopup(u.id, 24, "pay_1"); // ancienne recharge : 50 % de son prix HT (24 € TTC → 20 € HT → 10 €)
    expect(balance(u.id).available).toBe(10 * EUR);
    recordUsage({ userId: u.id, task: "copywriting", provider: "anthropic", model: "m", unit: "tokens", inputUnits: 1, outputUnits: 1, costMicro: 8.5 * EUR, estimated: false, idempotencyKey: "u1" });
    recordUsage({ userId: u.id, task: "copywriting", provider: "anthropic", model: "m", unit: "tokens", inputUnits: 1, outputUnits: 1, costMicro: 8.5 * EUR, estimated: false, idempotencyKey: "u1" });
    expect(balance(u.id).available).toBe(1.5 * EUR);
  });

  it("l'activation d'un forfait ajoute son budget du premier mois (50 % du HT), sans enveloppe de création en plus", async () => {
    const u = await createUser(`c${Date.now()}@test.fr`, "motdepasse-test", "C");
    const before = balance(u.id).available;
    run("UPDATE subscriptions SET status = 'manual', plan = 'vendre' WHERE user_id = ?", u.id);
    syncAllowance(u.id);
    const vendre = Math.floor(0.5 * (99 / 1.2) * EUR);
    expect(balance(u.id).available).toBe(before + vendre);
    syncAllowance(u.id);
    expect(balance(u.id).available).toBe(before + vendre);
    expect(getSubscription(u.id).plan).toBe("vendre");
  });
});

describe("protection de la marge", () => {
  it("refuse toute génération avec un modèle sans tarif (sinon comptée 0 € hors enveloppe)", async () => {
    const { requirePrice, priceValid } = await import("@/lib/ai/config");
    expect(() => requirePrice("google", "modele-inconnu")).toThrow(/Tarif inconnu/);
    expect(requirePrice("google", "veo-3.0-generate-001")).toMatchObject({ unit: "video_second" });
    expect(priceValid({ unit: "tokens", inputPerM: 3, outputPerM: 0 } as any)).toBe(false);
    expect(priceValid({ unit: "image", perImage: 0.04 })).toBe(true);
  });

  it("refuse un tarif incomplet saisi dans l'administration", async () => {
    const { setJsonSetting } = await import("@/lib/settings");
    const { requirePrice } = await import("@/lib/ai/config");
    setJsonSetting("ai.prices", { "fal:modele-gratuit": { unit: "video_second" } });
    expect(() => requirePrice("fal", "modele-gratuit")).toThrow(/Tarif inconnu/);
    setJsonSetting("ai.prices", {});
  });
});

describe("découverte gratuite, forfait et budget épuisé", () => {
  it("découverte : aucun appel à l'IA (moteur local), ni images ni vidéos ; avec un forfait, tout est ouvert ; budget épuisé : moteur local", async () => {
    const { setSetting } = await import("@/lib/settings");
    const { runForUser } = await import("@/lib/ai/access");
    const { llmConfigured } = await import("@/lib/ai/llm");
    const { imageProviderAvailable } = await import("@/lib/ai/media-providers");
    setSetting("provider.anthropic.apiKey", "sk-test", true);
    setSetting("provider.google.apiKey", "g-test", true);
    // Images de SINA par OpenAI (23 novembre 2026) : la clé d'OpenAI ouvre les images.
    setSetting("provider.openai.apiKey", "sk-openai-test", true);
    const free = await createUser(`essai${Date.now()}@test.fr`, "motdepasse-test", "Essai");
    expect(await runForUser(free.id, async () => llmConfigured())).toBe(false);
    expect(await runForUser(free.id, async () => imageProviderAvailable())).toBe(null);
    run("UPDATE subscriptions SET status = 'manual', plan = 'creer' WHERE user_id = ?", free.id);
    syncAllowance(free.id);
    expect(await runForUser(free.id, async () => llmConfigured())).toBe(true);
    expect(await runForUser(free.id, async () => imageProviderAvailable())).not.toBe(null);
    run("UPDATE wallets SET monthly_used = monthly_allowance, topup_balance = 0 WHERE user_id = ?", free.id);
    expect(await runForUser(free.id, async () => llmConfigured())).toBe(false);
    expect(await runForUser(free.id, async () => imageProviderAvailable())).toBe(null);
    setSetting("provider.anthropic.apiKey", null, true);
    setSetting("provider.google.apiKey", null, true);
  });
});

describe("avertissement avant une action IA gourmande", () => {
  it("estime la part des crédits et classe l'action (légère, gourmande, insuffisante)", async () => {
    const { estimateFor, estimateMicro } = await import("@/lib/ai/estimate");
    const u = await createUser(`estim${Date.now()}@test.fr`, "motdepasse-test", "Estimation");
    creditTopup(u.id, 40, "pay_estim"); // 20 € de budget IA
    expect(estimateMicro("ugc", { beats: 3 })).toBeGreaterThan(estimateMicro("image"));
    expect(estimateMicro("ugc", { beats: 5 })).toBeGreaterThan(estimateMicro("ugc", { beats: 2 }));
    const ugc = estimateFor(u.id, "ugc", { beats: 3 });
    expect(["heavy", "very-heavy"]).toContain(ugc.level);
    // Avant le 23 novembre 2026 : plus de 25 %, au prix de Veo 3.0 (0,40 $ la seconde). Le modèle vidéo par défaut est
    // désormais Veo 3.1 Lite par Vertex (0,03 $ la seconde) : l'action reste « gourmande » (au moins 5 %).
    expect(ugc.pctOfAvailable).toBeGreaterThan(5);
    expect(estimateFor(u.id, "ugc", { beats: 5 }).leftAfterPct).toBeLessThan(ugc.leftAfterPct);
    const poor = await createUser(`pauvre${Date.now()}@test.fr`, "motdepasse-test", "Sans crédit"); // découverte seule (aucun budget IA)
    expect(estimateFor(poor.id, "ugc", { beats: 3 }).level).toBe("insufficient");
  });
});
