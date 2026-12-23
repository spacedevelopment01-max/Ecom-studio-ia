vi.mock("@/lib/public-download",()=>import("./public-download-double"));
/**
 * Garde-fou budgétaire de l'IA (correctifs post-audit) — aucun appel réel :
 *  - budget = 40 % du prix mensuel HT du forfait (annuel compris), sans enveloppe de création en plus ;
 *  - packs et recharges : budget distinct = 50 % de leur prix HT payé ;
 *  - réservation atomique du coût maximal avant tout appel, appels simultanés, estimation trop basse,
 *    délai dépassé, refus du fournisseur, appel facturé après une erreur, budget épuisé, reprise d'un worker,
 *    changement de forfait, séparation des comptes, mise en conformité des anciens portefeuilles ;
 *  - jamais de solde négatif ; aucun passe-droit pour l'administrateur.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { avecLOutilDuClient } from "@/lib/ai/social-image-policy";

type Mode = "ok" | "slow" | "status429" | "status500" | "status529" | "timeout" | "huge" | "midstream" | "otherModel" | "unknownModel";
const llm: { mode: Mode; calls: number; waiting: (() => void)[]; counted: number | null; countStatus: number | null; counts: any[]; sent: any[] } = { mode: "ok", calls: 0, waiting: [], counted: null, countStatus: null, counts: [], sent: [] };
vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error {}
  class Anthropic {
    static AuthenticationError = class extends APIError {};
    static BadRequestError = class extends APIError {};
    static NotFoundError = class extends APIError {};
    constructor(public opts: any) {}
    private stream(params: any) {
      llm.calls++;
      llm.sent.push(params);
      const done = { model: params.model, stop_reason: "end_turn", content: [{ type: "text", text: "ok" }], usage: { input_tokens: 1000, output_tokens: 500 } };
      const finalMessage = async () => {
        if (llm.mode === "slow") await new Promise<void>((r) => llm.waiting.push(r));
        if (llm.mode === "status429") throw Object.assign(new Error("rate limited"), { status: 429 });
        if (llm.mode === "status500") throw Object.assign(new Error("internal server error"), { status: 500 });
        if (llm.mode === "status529") throw Object.assign(new Error("overloaded"), { status: 529 });
        if (llm.mode === "timeout") throw new Error("Request timed out.");
        // Estimation trop basse : le fournisseur facture bien plus que le maximum réservé (cas anormal).
        if (llm.mode === "huge") return { ...done, usage: { input_tokens: 40_000_000, output_tokens: 10 } };
        // Coupure après le début de la réponse (événement d'erreur dans le flux : pas de code HTTP).
        if (llm.mode === "midstream") throw new Error("overloaded_error (stream)");
        // Réponse d'un autre modèle, plus cher que celui demandé.
        if (llm.mode === "otherModel") return { ...done, model: "claude-fable-5-1" };
        if (llm.mode === "unknownModel") return { ...done, model: "synthetic-unpriced-served-model" };
        return done;
      };
      return { finalMessage };
    }
    // Comptage officiel des jetons (gratuit) simulé : par défaut ~1 jeton pour 3 caractères de la requête.
    private count(p: any) {
      llm.counts.push(p);
      if (llm.countStatus) return Promise.reject(Object.assign(new Error("count failed"), { status: llm.countStatus }));
      return Promise.resolve({ input_tokens: llm.counted ?? Math.ceil(JSON.stringify(p).length / 3) });
    }
    messages = { stream: (p: any) => this.stream(p), countTokens: (p: any) => this.count(p) };
    beta = { messages: { stream: (p: any) => this.stream(p), countTokens: (p: any) => this.count(p) } };
  }
  return { default: Anthropic, Anthropic };
});
vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (p === "openai" ? null : "cle-de-test-1234567890abcdef") }));

let fetchImpl: (url: string, init?: RequestInit) => Promise<Response> = async () => new Response("{}", { status: 500 });
let fetchCalls = 0;
beforeEach(() => {
  llm.mode = "ok";
  llm.calls = 0;
  llm.counted = null;
  llm.countStatus = null;
  llm.counts = [];
  llm.sent = [];
  fetchCalls = 0;
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    fetchCalls++;
    return fetchImpl(String(url), init);
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("budget IA : règle des 40 % / 50 % et réservations", async () => {
  const { createUser } = await import("@/lib/auth");
  const { all, one, run } = await import("@/lib/db");
  const billing = await import("@/lib/billing");
  const { EUR, balance, monthlyAllowanceMicro, syncAllowance, alignPeriod, reserve, settle, release, settleUncertain, sweepStaleReservations, reconcileReservation, creditPackBudget, adminAdjust, RESERVATION_TTL_MS } = billing;
  const { llmText } = await import("@/lib/ai/llm");
  const { ambianceImage } = await import("@/lib/ai/media-providers");
  const { runForUser } = await import("@/lib/ai/access");
  const { handleStripeEvent } = await import("@/lib/payments");

  async function client(plan: "creer" | "vendre" | "dominer" | null, billingMode: "month" | "year" = "month") {
    const u = await createUser(`budget${Date.now()}${Math.random().toString(36).slice(2, 7)}@test.fr`, "motdepasse-test", "B");
    run("UPDATE users SET role = 'client' WHERE id = ?", u.id);
    billing.getSubscription(u.id);
    run("UPDATE subscriptions SET status = ?, plan = ?, billing = ? WHERE user_id = ?", plan ? "active" : "none", plan, billingMode, u.id);
    alignPeriod(u.id, Date.now());
    syncAllowance(u.id);
    return u;
  }
  const wallet = (uid: string) => one<{ monthly_allowance: number; monthly_used: number; topup_balance: number; reserved: number; period_start: number }>("SELECT * FROM wallets WHERE user_id = ?", uid)!;
  const reservations = (uid: string) => all<{ id: string; amount: number; status: string; actual: number | null }>("SELECT * FROM ai_reservations WHERE user_id = ? ORDER BY created_at", uid);
  const text = (uid: string, usageKey?: string) => runForUser(uid, () => llmText({ task: "copywriting", userId: uid, system: "Rédige.", prompt: "Une phrase sur le produit.", usageKey }));
  /** Disponible fixé à `micro` (budget mensuel seul). */
  const setAvailable = (uid: string, micro: number) => run("UPDATE wallets SET monthly_used = monthly_allowance - ?, topup_balance = 0 WHERE user_id = ?", micro, uid);

  it("règle du propriétaire : une reprise du Studio (image ratée refaite, réponse réécrite ou coupée) n'est jamais débitée au client", async () => {
    const u = await client("vendre");
    const avant = wallet(u.id);
    const rid = billing.aLaChargeDuStudio(() => reserve(u.id, 50_000, { task: "image_generation", provider: "openai", model: "gpt-image-2.6-flare" }));
    expect(wallet(u.id).reserved).toBe(avant.reserved); // rien de réservé sur son budget
    settle(rid, 40_000, "test", "image refaite");
    const apres = wallet(u.id);
    expect(apres.monthly_used).toBe(avant.monthly_used);
    expect(apres.topup_balance).toBe(avant.topup_balance);
    // Le coût réel reste inscrit, à la charge du Studio.
    expect(one<{ amount: number }>("SELECT amount FROM ledger WHERE user_id=? AND type='studio'", u.id)!.amount).toBe(-40_000);
    // Même quand son budget du mois est épuisé, le Studio corrige son erreur.
    run("UPDATE wallets SET monthly_used = monthly_allowance, topup_balance = 0 WHERE user_id = ?", u.id);
    expect(() => reserve(u.id, 50_000, { task: "t", provider: "p", model: "m" })).toThrow();
    const r2 = billing.aLaChargeDuStudio(() => reserve(u.id, 50_000, { task: "t", provider: "p", model: "m" }));
    settleUncertain(r2, "coupure");
    expect(wallet(u.id).monthly_used).toBe(wallet(u.id).monthly_allowance);
    // Une réponse redemandée (coupée, mal formée) est marquée reprise du Studio dans le moteur.
    const fs = await import("node:fs");
    // (23 novembre 2026, deux plafonds : la même marque sert à la borne du Studio et au budget du mois non regardé.)
    expect(fs.readFileSync("src/lib/ai/llm.ts", "utf8")).toContain("const reprisDuStudio = callTry > 0 || chargeDuStudio();");
    expect(fs.readFileSync("src/lib/ai/llm.ts", "utf8")).toContain("jobId: call.jobId, studio: reprisDuStudio });");
  });

  it("budget mensuel = 40 % du prix HT après le premier mois ; à l'année, le même budget par mois qu'au mois (15 décembre 2026)", () => {
    const cases = [
      ["creer", "month", 69], ["creer", "year", 69], ["vendre", "month", 99], ["vendre", "year", 99], ["dominer", "month", 169], ["dominer", "year", 169],
    ] as const;
    for (const [plan, b, ttc] of cases) {
      const m = monthlyAllowanceMicro({ status: "active", plan, billing: b });
      // Équivalent mensuel arrondi au centime (prix affiché), jamais au-dessus du prix réel.
      expect(m).toBe(Math.floor(0.4 * (billing.monthlyPriceEur({ plan, billing: b }) / 1.2) * EUR));
      expect(m / EUR).toBeLessThanOrEqual(0.4 * (ttc / 1.2));
    }
    expect(monthlyAllowanceMicro({ status: "none", plan: "dominer", billing: "month" })).toBe(0);
  });

  it("première création : aucune enveloppe en plus du budget mensuel ; découverte : 0 €", async () => {
    const u = await client("vendre");
    // Le premier mois de l'abonnement : 50 % du HT (15 décembre 2026), sans enveloppe en plus.
    expect(balance(u.id).available).toBe(Math.floor(0.5 * (99 / 1.2) * EUR));
    expect(one("SELECT 1 FROM ledger WHERE user_id = ? AND type IN ('creation','discovery')", u.id)).toBeFalsy();
    const free = await client(null);
    expect(balance(free.id).available).toBe(0);
    await expect(text(free.id)).rejects.toThrow(/découverte gratuite/);
    expect(llm.calls).toBe(0);
  });

  it("abonnement annuel : chaque mois le même budget que la formule au mois du même forfait (15 décembre 2026)", async () => {
    const m = await client("vendre", "month");
    const y = await client("vendre", "year");
    expect(wallet(y.id).monthly_allowance).toBe(wallet(m.id).monthly_allowance);
  });

  it("appel réussi : coût maximal réservé avant l'envoi, puis réglé au coût réel ; réservation rendue", async () => {
    const u = await client("creer");
    const before = balance(u.id).available;
    await text(u.id);
    const [r] = reservations(u.id);
    expect(r.status).toBe("settled");
    expect(r.actual!).toBeLessThan(r.amount); // le maximum couvrait le coût réel
    expect(wallet(u.id).reserved).toBe(0);
    expect(balance(u.id).available).toBe(before - r.actual!);
  });

  it("appels simultanés : seuls ceux dont le coût maximal tient dans le reste partent ; jamais de dépassement", async () => {
    const u = await client("creer");
    await text(u.id);
    const max = reservations(u.id)[0].amount;
    // Reste = 3 maximums − 1 µ€ : tous passent le pré-contrôle, mais la réservation atomique n'en laisse partir que deux.
    expect(3 * max - 1).toBeGreaterThan(500_000);
    setAvailable(u.id, 3 * max - 1);
    llm.mode = "slow";
    llm.calls = 0;
    const runs = Array.from({ length: 5 }, () => text(u.id).then(() => "ok", (e) => String(e.message)));
    await new Promise((r) => setTimeout(r, 50));
    expect(llm.calls).toBe(2); // deux réservations seulement : les trois autres refusées avant l'envoi
    expect(reservations(u.id).filter((r) => r.status === "held")).toHaveLength(2);
    expect(balance(u.id).available).toBeLessThan(500_000); // sous le seuil minimal : plus aucun appel ne part
    for (const r of llm.waiting.splice(0)) r();
    const out = await Promise.all(runs);
    expect(out.filter((o) => o === "ok")).toHaveLength(2);
    expect(out.filter((o) => /engagé.*génération en cours/.test(o))).toHaveLength(3);
    expect(wallet(u.id).reserved).toBe(0);
    expect(wallet(u.id).monthly_used).toBeLessThanOrEqual(wallet(u.id).monthly_allowance);
  });

  it("réservations concurrentes : le reste ne peut jamais être réservé deux fois", async () => {
    const u = await client("creer");
    setAvailable(u.id, 2_500_000);
    const got = Array.from({ length: 5 }, () => {
      try {
        return reserve(u.id, 1_000_000, { task: "t", provider: "p", model: "m" });
      } catch {
        return null;
      }
    });
    expect(got.filter(Boolean)).toHaveLength(2);
    expect(wallet(u.id).reserved).toBe(2_000_000);
    expect(balance(u.id).available).toBe(500_000);
    for (const r of got) if (r) settle(r, 1_000_000, `ref-${r}`, "test");
    expect(balance(u.id).available).toBe(500_000);
    expect(wallet(u.id).reserved).toBe(0);
  });

  it("budget épuisé : l'appel est bloqué avant l'envoi (coût maximal non couvert)", async () => {
    const u = await client("creer");
    setAvailable(u.id, 1000); // 0,001 €
    await expect(text(u.id)).rejects.toThrow(/plus assez de budget IA.*Rien n'a été lancé/);
    expect(llm.calls).toBe(0);
    expect(llm.calls).toBe(0);
    expect(reservations(u.id)).toHaveLength(0);
  });

  it("refus du fournisseur (429) : rien n'est facturé, la réservation est rendue", async () => {
    const u = await client("creer");
    const before = balance(u.id).available;
    llm.mode = "status429";
    await expect(text(u.id)).rejects.toThrow();
    expect(reservations(u.id).every((r) => r.status === "released")).toBe(true);
    expect(balance(u.id).available).toBe(before);
  });

  it("délai dépassé : résultat incertain, coût maximal retenu par prudence ; réconciliation avec la facture", async () => {
    const u = await client("creer");
    const before = balance(u.id).available;
    llm.mode = "timeout";
    await expect(text(u.id)).rejects.toThrow(/timed out/);
    const [r] = reservations(u.id);
    expect(r.status).toBe("uncertain");
    expect(balance(u.id).available).toBe(before - r.amount);
    expect(one("SELECT 1 FROM ledger WHERE user_id = ? AND ref = ?", u.id, `uncertain:${r.id}`)).toBeTruthy();
    // La facture du fournisseur montre 0,01 € : la différence est rendue.
    reconcileReservation(r.id, 10_000);
    expect(balance(u.id).available).toBe(before - 10_000);
    expect(reservations(u.id)[0].status).toBe("reconciled");
  });

  it("estimation trop basse : débit limité au disponible (jamais négatif), dépassement inscrit à part", async () => {
    const u = await client("creer");
    llm.mode = "huge";
    await text(u.id);
    const w = wallet(u.id);
    expect(w.monthly_used).toBeLessThanOrEqual(w.monthly_allowance);
    expect(w.topup_balance).toBeGreaterThanOrEqual(0);
    expect(balance(u.id).available).toBe(0);
    expect(one("SELECT 1 FROM ledger WHERE user_id = ? AND type = 'overrun'", u.id)).toBeTruthy();
    // Budget épuisé : plus aucun appel ne part.
    llm.mode = "ok";
    const calls = llm.calls;
    await expect(text(u.id)).rejects.toThrow();
    expect(llm.calls).toBe(calls);
  });

  it("image : refus du fournisseur → rendu ; image facturée mais inexploitable (réponse sans image) → coût maximal retenu", async () => {
    const u = await client("creer");
    const ctx = { userId: u.id, projectId: "p-test" };
    // Réponses au format Gemini : le routage des images est fixé sur Gemini (Qwen-Image 3.0 Pro est sinon le défaut).
    (await import("@/lib/settings")).setJsonSetting("ai.routes", { image_generation: { provider: "google", model: "gemini-2.5-flash-image" } });
    const before = balance(u.id).available;
    fetchImpl = async () => new Response("quota", { status: 429 });
    await expect(runForUser(u.id, () => avecLOutilDuClient(() => ambianceImage(ctx, { prompt: "atelier", aspect: "1:1" })))).rejects.toThrow();
    expect(reservations(u.id).at(-1)!.status).toBe("released");
    expect(balance(u.id).available).toBe(before);
    // Réponse 200 sans image : le fournisseur a travaillé (et facturé) — résultat incertain, maximum retenu.
    fetchImpl = async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [] } }] }), { status: 200 });
    await expect(runForUser(u.id, () => avecLOutilDuClient(() => ambianceImage(ctx, { prompt: "atelier", aspect: "1:1" })))).rejects.toThrow(/pas renvoyé d'image/);
    const r = reservations(u.id).at(-1)!;
    expect(r.status).toBe("uncertain");
    expect(balance(u.id).available).toBe(before - r.amount);
    (await import("@/lib/settings")).setJsonSetting("ai.routes", {});
  });

  it("reprise de worker : réservation orpheline traitée comme incertaine ; la tâche relancée réserve à nouveau", async () => {
    const u = await client("creer");
    const rid = reserve(u.id, 200_000, { task: "copywriting", provider: "anthropic", model: "m" });
    expect(wallet(u.id).reserved).toBe(200_000);
    run("UPDATE ai_reservations SET created_at = ? WHERE id = ?", Date.now() - RESERVATION_TTL_MS - 1000, rid);
    sweepStaleReservations(u.id);
    expect(reservations(u.id)[0].status).toBe("uncertain");
    expect(wallet(u.id).reserved).toBe(0);
    await text(u.id);
    expect(reservations(u.id).at(-1)!.status).toBe("settled");
    // Même action rejouée : réutiliser le résultat, pas une nouvelle requête masquée par la déduplication comptable.
    await text(u.id, "cle-reprise");
    const after = balance(u.id).available;
    const requests = llm.calls, count = reservations(u.id).length;
    const {withTrace}=await import("@/lib/ai/trace");
    await withTrace({recoveryOnly:true},()=>text(u.id, "cle-reprise"));
    await expect(withTrace({recoveryOnly:true},()=>text(u.id,"nouvelle-action-interdite-pendant-reprise"))).rejects.toThrow(/demande votre accord sur son coût/);
    expect(balance(u.id).available).toBe(after);
    expect(llm.calls).toBe(requests);
    expect(reservations(u.id)).toHaveLength(count);
  });

  it("recharge / pack : budget distinct de 50 % du prix HT payé, une seule fois par paiement", async () => {
    const u = await client("creer");
    const before = balance(u.id).available;
    const evt = { id: `evt_${Date.now()}`, type: "checkout.session.completed", created: Math.floor(Date.now() / 1000), data: { object: { id: `cs_${Date.now()}`, client_reference_id: u.id, payment_status: "paid", amount_total: 1490, metadata: { kind: "pack", pack: "visuals" } } } };
    await handleStripeEvent(evt);
    await handleStripeEvent({ ...evt, id: `${evt.id}b` }); // même paiement relivré sous un autre événement
    expect(balance(u.id).available - before).toBe(Math.floor(0.5 * (14.9 / 1.2) * EUR));
    expect(wallet(u.id).topup_balance).toBe(Math.floor(0.5 * (14.9 / 1.2) * EUR));
    creditPackBudget(u.id, 14.9, "ref-x", "test");
    creditPackBudget(u.id, 14.9, "ref-x", "test");
    expect(wallet(u.id).topup_balance).toBe(2 * Math.floor(0.5 * (14.9 / 1.2) * EUR));
  });

  it("doubles clics concurrents : une seule demande fournisseur et une réservation ; résultat repris après fin", async () => {
    const u = await client("dominer");
    llm.mode = "slow";
    const first = text(u.id, "same-action-in-flight");
    await vi.waitFor(() => expect(llm.calls).toBe(1));
    await expect(text(u.id, "same-action-in-flight")).rejects.toThrow(/déjà été lancée/);
    expect(llm.calls).toBe(1);
    llm.waiting.splice(0).forEach(resolve => resolve());
    expect(await first).toBe("ok");
    expect(await text(u.id, "same-action-in-flight")).toBe("ok");
    expect(llm.calls).toBe(1);
    expect(reservations(u.id)).toHaveLength(1);
  });

  it("modèle servi sans tarif : coût retenu et demande bloquée, jamais un usage gratuit", async () => {
    const u = await client("dominer");
    llm.mode = "unknownModel";
    await expect(text(u.id, "unpriced-reply")).rejects.toThrow(/tarif.*n'est pas connu/);
    const before = wallet(u.id).monthly_used;
    expect(before).toBeGreaterThan(0);
    expect(reservations(u.id)[0].status).toBe("uncertain");
    await expect(text(u.id, "unpriced-reply")).rejects.toThrow(/déjà été lancée/);
    expect(llm.calls).toBe(1);
    expect(wallet(u.id).monthly_used).toBe(before);
  });

  it("changement de forfait en cours de période : budget au prorata ; résiliation : plus d'IA", async () => {
    const u = await client("creer");
    const w = wallet(u.id);
    // Moitié de la période écoulée.
    const span = 30 * 86_400_000;
    run("UPDATE wallets SET period_start = ?, period_end = ? WHERE user_id = ?", Date.now() - span / 2, Date.now() + span / 2, u.id);
    run("UPDATE subscriptions SET plan = 'dominer' WHERE user_id = ?", u.id);
    syncAllowance(u.id);
    // La cible est celle de la période en cours (le premier mois de l'abonnement : 50 %).
    const target = monthlyAllowanceMicro(billing.getSubscription(u.id), wallet(u.id).period_start);
    const got = wallet(u.id).monthly_allowance;
    expect(got).toBeGreaterThan(w.monthly_allowance);
    expect(got).toBeLessThan(target);
    expect(Math.abs(got - (w.monthly_allowance + (target - w.monthly_allowance) / 2))).toBeLessThan(EUR / 100);
    run("UPDATE subscriptions SET status = 'canceled' WHERE user_id = ?", u.id);
    syncAllowance(u.id);
    await expect(text(u.id)).rejects.toThrow();
    expect(llm.calls).toBe(0);
  });

  it("séparation des comptes : la réservation et le débit d'un compte ne touchent jamais un autre", async () => {
    const a = await client("creer");
    const b = await client("creer");
    const bBefore = wallet(b.id);
    const rid = reserve(a.id, 300_000, { task: "t", provider: "p", model: "m" });
    expect(wallet(b.id).reserved).toBe(0);
    settle(rid, 120_000, "ref-a", "test");
    expect(wallet(b.id)).toEqual(bBefore);
    expect(wallet(a.id).monthly_used).toBe(120_000);
    // Une réservation déjà réglée n'est jamais rejouée.
    settle(rid, 999_999, "ref-a2", "test");
    release(rid);
    settleUncertain(rid, "x");
    expect(wallet(a.id).monthly_used).toBe(120_000);
  });

  it("anciens portefeuilles : budget ramené à 40 % du HT et enveloppe de création retirée (relevé conservé)", async () => {
    const u = await client("vendre");
    // Un ancien abonnement : son premier mois est passé depuis longtemps.
    run("UPDATE subscriptions SET created_at = ? WHERE user_id = ?", Date.now() - 120 * 86_400_000, u.id);
    run("UPDATE wallets SET monthly_allowance = ?, topup_balance = ?, rule_version = 0 WHERE user_id = ?", 34 * EUR, 12 * EUR, u.id);
    const b = balance(u.id);
    expect(wallet(u.id).monthly_allowance).toBe(Math.floor(0.4 * (99 / 1.2) * EUR));
    expect(wallet(u.id).topup_balance).toBe(0);
    expect(b.available).toBeLessThanOrEqual(0.4 * (99 / 1.2) * EUR);
    expect(all("SELECT 1 FROM ledger WHERE user_id = ? AND type = 'adjustment'", u.id).length).toBe(2);
  });

  it("administrateur : aucun passe-droit (sans forfait, pas d'IA ; pas de budget ajouté à la main)", async () => {
    const admin = await client(null);
    run("UPDATE users SET role = 'admin' WHERE id = ?", admin.id);
    await expect(text(admin.id)).rejects.toThrow(/découverte gratuite/);
    expect(llm.calls).toBe(0);
    expect(() => adminAdjust(admin.id, 5 * EUR, "geste")).toThrow(/ne peut pas être augmenté/);
    const u = await client("creer");
    const before = balance(u.id).available;
    adminAdjust(u.id, -1 * EUR, "retrait");
    expect(balance(u.id).available).toBe(before - EUR);
  });
});

/**
 * Validation finale du plafond fournisseur (aucun appel réel) : coût maximal calculé sur le comptage officiel des
 * jetons, modèles plus chers, aucun repli serveur, relances, tarifs périmés, durées vidéo facturées, budgets séparés.
 */
describe("plafond fournisseur : coût maximal réellement borné", async () => {
  const { createUser } = await import("@/lib/auth");
  const { all, one, run } = await import("@/lib/db");
  const billing = await import("@/lib/billing");
  const { EUR, balance, syncAllowance, alignPeriod, reserve, settle, release } = billing;
  const { llmText } = await import("@/lib/ai/llm");
  const { directClip, falClip, ambianceImage, veoBilledSeconds, falBilledSeconds, openaiImageMax, openaiSize, cost: coutMedia } = await import("@/lib/ai/media-providers");
  const { runForUser } = await import("@/lib/ai/access");
  const { setSetting, setJsonSetting } = await import("@/lib/settings");
  const { DEFAULT_PRICES, FX_SAFETY, usdToEur } = await import("@/lib/ai/config");
  const sharp = (await import("sharp")).default;

  async function client(plan: "creer" | "vendre" | "dominer") {
    const u = await createUser(`plafond${Date.now()}${Math.random().toString(36).slice(2, 7)}@test.fr`, "motdepasse-test", "P");
    run("UPDATE users SET role = 'client' WHERE id = ?", u.id);
    billing.getSubscription(u.id);
    run("UPDATE subscriptions SET status = 'active', plan = ?, billing = 'month' WHERE user_id = ?", plan, u.id);
    alignPeriod(u.id, Date.now());
    syncAllowance(u.id);
    return u;
  }
  const reservations = (uid: string) => all<{ id: string; amount: number; res_monthly: number; res_topup: number; status: string; model: string }>("SELECT * FROM ai_reservations WHERE user_id = ? ORDER BY created_at, rowid", uid);
  const wallet = (uid: string) => one<{ monthly_allowance: number; monthly_used: number; topup_balance: number; reserved: number; reserved_topup: number }>("SELECT * FROM wallets WHERE user_id = ?", uid)!;
  const text = (uid: string, prompt = "Une phrase sur le produit.") => runForUser(uid, () => llmText({ task: "copywriting", userId: uid, system: "Rédige.", prompt }));
  const route = (model: string | null) => setJsonSetting("ai.routes", model ? { copywriting: { provider: "anthropic", model } } : {});
  /** Coût maximal attendu (µ€) pour `inTok` jetons comptés et `maxTokens` en sortie. */
  const expectedMax = (model: string, inTok: number, maxTokens: number) => {
    const p = DEFAULT_PRICES[`anthropic:${model}`] as { inputPerM: number; outputPerM: number };
    const tok = Math.ceil(inTok * 1.02) + 512;
    return Math.ceil(((tok * 1.25 * p.inputPerM + maxTokens * p.outputPerM) / 1e6) * usdToEur() * FX_SAFETY * EUR);
  };

  afterEach(() => {
    route(null);
    setSetting("ai.prices.checkedAt", String(Date.now()));
  });

  it("entrée très dense : la réservation suit le nombre EXACT de jetons compté par le fournisseur (pas les caractères)", async () => {
    const u = await client("dominer");
    // Texte court mais très dense (ex. caractères rares) : 150 000 jetons pour quelques dizaines de caractères.
    llm.counted = 150_000;
    await text(u.id, "株式会社🙂🙂🙂 ∑∫√ 𝔘𝔫𝔦𝔠𝔬𝔡𝔢");
    const [r] = reservations(u.id);
    const sent = llm.sent.at(-1);
    expect(r.amount).toBe(expectedMax(sent.model, 150_000, sent.max_tokens));
    // L'ancienne estimation (1 jeton pour 2,5 caractères) aurait réservé près de 10 fois moins pour l'entrée.
    expect(r.amount).toBeGreaterThan(expectedMax(sent.model, 1_000, sent.max_tokens) * 2);
    // Le comptage porte sur le même modèle, le même système et les mêmes messages que l'appel envoyé.
    const c = llm.counts.at(-1);
    expect(c.model).toBe(sent.model);
    expect(c.messages).toEqual(sent.messages);
    expect(c.system).toEqual(sent.system);
  });

  it("entrée au-delà du seuil où le barème n'est plus garanti (200 000 jetons) : bloquée, aucun envoi ni réservation", async () => {
    const u = await client("dominer");
    llm.counted = 250_000;
    await expect(text(u.id)).rejects.toThrow(/trop longue/);
    expect(llm.calls).toBe(0);
    expect(reservations(u.id)).toHaveLength(0);
  });

  it("comptage impossible : bloqué (aucune estimation de repli) ; saturation passagère : erreur relançable, rien n'est envoyé", async () => {
    const u = await client("dominer");
    llm.countStatus = 400;
    await expect(text(u.id)).rejects.toThrow(/Impossible de mesurer cette demande/);
    llm.countStatus = 529;
    await expect(text(u.id)).rejects.toThrow(/count failed/);
    expect(llm.calls).toBe(0);
    expect(reservations(u.id)).toHaveLength(0);
  });

  it("modèle plus cher choisi dans l'administration : la réservation suit SON tarif ; modèle sans limites connues : bloqué", async () => {
    const u = await client("dominer");
    llm.counted = 2_000;
    await text(u.id);
    const base = reservations(u.id)[0];
    route("claude-fable-5-1");
    await text(u.id);
    const fable = reservations(u.id)[1];
    expect(fable.model).toBe("claude-fable-5-1");
    expect(fable.amount).toBe(expectedMax("claude-fable-5-1", 2_000, llm.sent.at(-1).max_tokens));
    expect(fable.amount).toBeGreaterThan(base.amount * 4);
    // Modèle tarifé par l'administration mais aux limites inconnues : coût non borné → bloqué.
    setJsonSetting("ai.prices", { "anthropic:claude-opus-4-8": { unit: "tokens", inputPerM: 5, outputPerM: 25 } });
    route("claude-opus-4-8");
    const calls = llm.calls;
    await expect(text(u.id)).rejects.toThrow(/Limites du modèle claude-opus-4-8 inconnues/);
    expect(llm.calls).toBe(calls);
    setJsonSetting("ai.prices", {});
  });

  it("aucun repli serveur ni relance automatique du SDK ; réponse d'un autre modèle comptée au plus cher, jamais au-delà de la réservation", async () => {
    const u = await client("dominer");
    await text(u.id);
    const sent = llm.sent.at(-1);
    expect(sent.fallbacks).toBeUndefined();
    expect(sent.betas).toBeUndefined();
    llm.mode = "otherModel";
    await text(u.id);
    const ev = one<{ model: string }>("SELECT model FROM usage_events WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1", u.id)!;
    expect(ev.model).toBe("claude-fable-5-1");
    const r = reservations(u.id).at(-1)!;
    expect(r.status).toBe("settled");
    expect(wallet(u.id).monthly_used).toBeLessThanOrEqual(wallet(u.id).monthly_allowance);
  });

  it("relances : uniquement sur une réponse d'erreur HTTP, dans la même réservation ; coupure en cours de réponse : incertain, jamais relancée", async () => {
    const u = await client("dominer");
    llm.mode = "status429";
    await expect(text(u.id)).rejects.toThrow(/rate limited/);
    expect(llm.calls).toBe(3); // 1 envoi + 2 relances
    expect(reservations(u.id)).toHaveLength(1);
    expect(reservations(u.id)[0].status).toBe("released");
    llm.calls = 0;
    llm.mode = "midstream";
    const err = await text(u.id).catch((e: unknown) => e);
    expect(String((err as Error).message)).toMatch(/overloaded/);
    // Résultat incertain : arrêt net (PermanentError), la file de tâches ne relance pas un appel déjà payé au maximum.
    expect((err as { permanent?: boolean }).permanent).toBe(true);
    expect(llm.calls).toBe(1);
    expect(reservations(u.id).at(-1)!.status).toBe("uncertain");
    // Un 5xx ne prouve pas l'absence de coût : retenue prudente et aucune relance automatique.
    for (const mode of ["status500", "status529"] as const) {
      llm.calls = 0;
      llm.mode = mode;
      const e5 = await text(u.id).catch((x: unknown) => x);
      expect(String((e5 as Error).message)).toMatch(/rien n'est relancé tout seul/);
      expect((e5 as { permanent?: boolean }).permanent).toBe(true);
      expect(llm.calls).toBe(1);
      expect(reservations(u.id).at(-1)!.status).toBe("uncertain");
      // Rendue avant toute réponse : seul le coût de l'envoi est retenu, jamais le plafond entier (22 novembre 2026).
      const r5 = reservations(u.id).at(-1)!;
      expect((r5 as any).actual).toBeLessThan(r5.amount);
      expect((r5 as any).actual).toBeGreaterThan(0);
    }
    // Coupure après le début de la réponse : la sortie est inconnue, le plafond reste retenu (réconcilié ensuite).
    const coupee = reservations(u.id).find((x) => x.status === "uncertain") as any;
    expect(coupee.actual).toBe(coupee.amount);
  }, 30_000);

  it("tarifs jamais confirmés ou vérifiés il y a plus de 90 jours : toute génération payante bloquée (texte et image)", async () => {
    const u = await client("dominer");
    setSetting("ai.prices.checkedAt", String(Date.now() - 91 * 86_400_000));
    await expect(text(u.id)).rejects.toThrow(/plus de 90 jours/);
    await expect(runForUser(u.id, () => avecLOutilDuClient(() => ambianceImage({ userId: u.id, projectId: "p" }, { prompt: "atelier", aspect: "1:1" })))).rejects.toThrow(/plus de 90 jours/);
    setSetting("ai.prices.checkedAt", "0");
    await expect(text(u.id)).rejects.toThrow(/n'ont jamais été confirmés/);
    expect(llm.calls).toBe(0);
    expect(fetchCalls).toBe(0);
    expect(reservations(u.id)).toHaveLength(0);
  });

  it("vidéo Veo par Vertex : 7 s arrondies à 8 s, coût intégral réservé puis libéré en cas de refus", async () => {
    const u = await client("dominer");
    const image = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#cccccc" } }).png().toBuffer();
    fetchImpl = async () => new Response("refus", { status: 400 });
    const model = "veo-3.1-lite-generate-001";
    setJsonSetting("ai.media.models", { [`vertex:${model}`]: { confirmedAt: Date.now(), enabled: true } });
    try {
      await expect(runForUser(u.id, () => directClip({ userId: u.id, projectId: "p" }, { provider: "vertex", model, image, prompt: "plan", aspect: "9:16", seconds: 7 }))).rejects.toThrow();
    } finally { setJsonSetting("ai.media.models", {}); }
    const r = reservations(u.id).at(-1)!;
    const perSecond = (DEFAULT_PRICES[`vertex:${r.model}`] as { perSecond: number }).perSecond;
    expect(veoBilledSeconds(4)).toBe(8);
    expect(r.amount).toBe(Math.ceil(Math.round(8 * perSecond * usdToEur() * EUR) * 1.25 * FX_SAFETY));
    expect(r.status).toBe("released");
  });

  it("vidéo fal (Kling) : durée arrondie à 5 ou 10 s, la même durée est demandée et réservée ; autre modèle fal : bloqué", async () => {
    const u = await client("dominer");
    setJsonSetting("ai.routes", { video_generation: { provider: "fal", model: "fal-ai/kling-video/v2.1/pro/image-to-video" } });
    const image = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#cccccc" } }).png().toBuffer();
    let body: any = null;
    fetchImpl = async (_url, init) => {
      body = JSON.parse(String(init?.body ?? "{}"));
      return new Response("refus", { status: 422 });
    };
    await expect(runForUser(u.id, () => falClip({ userId: u.id, projectId: "p" }, { image, prompt: "plan", seconds: 6 }))).rejects.toThrow();
    expect(body.duration).toBe("10");
    const r = reservations(u.id).at(-1)!;
    expect(r.amount).toBe(Math.ceil(Math.round(10 * 0.098 * usdToEur() * EUR) * 1.25 * FX_SAFETY));
    expect(falBilledSeconds("fal-ai/kling-video/v2.1/pro/image-to-video", 3)).toBe(5);
    expect(() => falBilledSeconds("fal-ai/autre-modele", 5)).toThrow(/sans borne de durée/);
  });

  it("images OpenAI : borne documentée par taille et qualité ; taille inconnue : bloquée", () => {
    const high = openaiImageMax("gpt-image-1", { prompt: "x".repeat(1000), images: 2, size: "1024x1536", quality: "high" });
    const medium = openaiImageMax("gpt-image-1", { prompt: "x".repeat(1000), images: 2, size: "1024x1536", quality: "medium" });
    // 6 240 jetons de sortie (haute qualité, 1024×1536) ; plus aucun aperçu payé (22 novembre 2026).
    expect(high).toBe(Math.round(((1000 * 5 + 3000 * 10 + 6240 * 40) / 1e6) * usdToEur() * EUR));
    expect(medium).toBeLessThan(high);
    expect(() => openaiImageMax("gpt-image-1", { prompt: "x", images: 0, size: "2048x2048", quality: "high" })).toThrow(/sans borne de coût/);
  });

  it("GPT Image 2.6 : compté à ses jetons réels (30 $ le million en sortie), la carte réserve la formule officielle ; 16:9, 9:16 et 4:5 natifs", () => {
    // Le 22 novembre 2026 : une image coûtait 0,12 $ au forfait ; comptée à ses jetons, elle coûte ce qu'OpenAI facture.
    const reel = coutMedia("openai", "gpt-image-2.6-sunburst", { input: 400, imageIn: 1000, imageOut: 3000 });
    expect(reel.estimated).toBe(false);
    expect(reel.micro).toBe(Math.round(((400 * 5 + 1000 * 8 + 3000 * 30) / 1e6) * usdToEur() * EUR));
    // Sans jetons rendus (fournisseur muet) : le prix par image (le carré « high », 0,0527 $) est compté, marqué estimé.
    expect(coutMedia("openai", "gpt-image-2.6-sunburst", { images: 1 })).toMatchObject({ estimated: true, micro: Math.round(0.0527 * usdToEur() * EUR) });
    // La carte de dépense réserve la formule officielle : 1 254 jetons en 1824 × 1024 « high », deux images jointes (au plus
    // 1 500 jetons chacune), et les aperçus du flux s'il y en a (au plus deux fois 100 jetons).
    const borne = openaiImageMax("gpt-image-2.6-sunburst", { prompt: "", images: 2, size: "1824x1024", quality: "high" });
    expect(borne).toBeGreaterThanOrEqual(Math.round(((3000 * 8 + 1254 * 30) / 1e6) * usdToEur() * EUR) - 1);
    expect(borne).toBeLessThanOrEqual(Math.round(((3000 * 8 + 1454 * 30) / 1e6) * usdToEur() * EUR) + 1);
    expect(openaiSize("gpt-image-2.6-sunburst", "16:9")).toBe("1824x1024");
    expect(openaiSize("gpt-image-2.6-flare", "9:16")).toBe("1152x2048");
    // Le 4:5 aussi depuis le 23 décembre 2026 : dessiné en 2:3, il perdait un sixième de sa hauteur au recadrage.
    expect(openaiSize("gpt-image-2.6-flare", "4:5")).toBe("1088x1360");
    expect(openaiSize("gpt-image-2.5-sunburst", "16:9")).toBe("1536x1024");
  });

  it("budgets séparés : la réservation prend l'abonnement puis les packs, chacun rendu ou débité sur son propre budget", async () => {
    const u = await client("creer");
    run("UPDATE wallets SET monthly_used = monthly_allowance - ?, topup_balance = ? WHERE user_id = ?", 1 * EUR, 2 * EUR, u.id);
    const rid = reserve(u.id, 2.5 * EUR, { task: "t", provider: "p", model: "m" });
    let r = reservations(u.id).at(-1)!;
    expect([r.res_monthly, r.res_topup]).toEqual([1 * EUR, 1.5 * EUR]);
    expect([wallet(u.id).reserved, wallet(u.id).reserved_topup]).toEqual([1 * EUR, 1.5 * EUR]);
    expect(balance(u.id).available).toBe(0.5 * EUR);
    // Le reste des packs (0,5 €) ne peut pas couvrir une seconde réservation de 0,6 €.
    expect(() => reserve(u.id, 0.6 * EUR, { task: "t", provider: "p", model: "m" })).toThrow();
    settle(rid, 1.2 * EUR, "ref-sep", "test");
    const w = wallet(u.id);
    expect(w.monthly_used).toBe(w.monthly_allowance); // 1 € pris sur l'abonnement
    expect(w.topup_balance).toBe(1.8 * EUR); // 0,2 € sur les packs
    expect([w.reserved, w.reserved_topup]).toEqual([0, 0]);
    // Libération : chaque budget retrouve exactement sa part.
    const rid2 = reserve(u.id, 1 * EUR, { task: "t", provider: "p", model: "m" });
    r = reservations(u.id).at(-1)!;
    expect([r.res_monthly, r.res_topup]).toEqual([0, 1 * EUR]);
    release(rid2);
    expect([wallet(u.id).reserved, wallet(u.id).reserved_topup, wallet(u.id).topup_balance]).toEqual([0, 0, 1.8 * EUR]);
  });
});
