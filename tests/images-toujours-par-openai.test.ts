/**
 * TOUTES LES IMAGES DE SINA PAR OPENAI, ET L'ADMINISTRATION LE DIT (23 décembre 2026). Le code l'imposait déjà, mais l'administration
 * présentait encore Qwen-Image comme le modèle d'images du Studio, disait « clé Alibaba absente » quand c'est celle d'OpenAI qui manque, et
 * levait une alerte « Qwen inutilisable » à chaque client qui choisissait un autre outil dans l'atelier. Avec une clé Alibaba active, une
 * retouche à trois photos jointes était même refusée à tort. Fournisseurs joués : aucun appel réel.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ usePathname: () => "/admin", useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push: () => {}, refresh: () => {} }) }));
let cles: Record<string, string | null> = {};
vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => cles[p] ?? null }));

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

describe("les images de SINA et l'administration", async () => {
  const { all, run } = await import("@/lib/db");
  const { createUser } = await import("@/lib/auth");
  const { grantProjectPlan } = await import("@/lib/project-subscriptions");
  const { seedImageFixture } = await import("./image-v2-fixtures");
  const { setJsonSetting, setSetting } = await import("@/lib/settings");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { runForUser } = await import("@/lib/ai/access");
  const { avecLOutilDuClient } = await import("@/lib/ai/social-image-policy");
  const mp = await import("@/lib/ai/media-providers");
  const { mediaPrimary, usagePrimary, MEDIA_USAGES, USAGE_INFO } = await import("@/lib/ai/media-routing");
  const { mediaRoutingOverview, mediaUsageOverview } = await import("@/lib/ai/media-routing-admin");
  const { PROVIDERS } = await import("@/lib/ai/config");
  const fr = <T,>(f: () => T) => runWithLang({ ui: "fr", content: "fr" }, f);
  const FLARE = "openai:gpt-image-2.6-flare", QWEN = { provider: "alibaba", model: "qwen-image-3.0-pro" };
  beforeEach(() => { setSetting("ai.prices.checkedAt", String(Date.now())); cles = { openai: "x", alibaba: "x", google: "x" }; });
  afterEach(() => { for (const k of ["ai.routes", "ai.media.usage", "ai.media.models", "ai.media.mode", "syna.mockup.image_route"]) setSetting(k, null); vi.unstubAllGlobals(); });
  const routee = (need: object = {}) => { const d = mp.routeMedia("image_generation", undefined, need); return d && `${d.provider}:${d.model}`; };

  it("sans réglage, une clé Alibaba ne change rien : le principal est celui des images de SINA, et son réglage vaut partout", () => {
    expect(mediaPrimary("image")).toEqual({ provider: "openai", model: "gpt-image-2.6-flare" });
    for (const u of MEDIA_USAGES.filter((x) => USAGE_INFO[x].kind === "image" && x !== "logo")) expect(usagePrimary(u), u).toMatchObject({ provider: "openai", model: "gpt-image-2.6-flare" });
    setJsonSetting("syna.mockup.image_route", "openai:gpt-image-2.6-sunburst");
    expect([routee({ usage: "scene" }), routee({ usage: "product_edit", references: 1 }), routee({ usage: "ad_visual" })]).toEqual(Array(3).fill("openai:gpt-image-2.6-sunburst"));
  });

  it("une retouche à trois photos jointes passe, même quand un ancien réglage désigne un modèle qui n'en prend que deux", () => {
    setJsonSetting("ai.routes", { image_generation: QWEN });
    for (const need of [{ usage: "ad_visual", references: 3 }, { usage: "scene" }, { usage: "text_layout", text: true, references: 3 }]) expect(routee(need), JSON.stringify(need)).toBe(FLARE);
    // Un modèle d'OpenAI choisi pour un usage et inutilisable reste respecté : rien d'autre à sa place, en silence.
    setJsonSetting("ai.media.usage", { ad_visual: { primary: "openai:gpt-image-1" } });
    expect(routee({ usage: "ad_visual" })).toBeNull();
    cles = { alibaba: "x", google: "x" };
    expect(routee({ usage: "scene" })).toBeNull();
    expect(fr(() => mp.imageUnavailableReason())).toMatch(/la clé OpenAI, qui fait toutes les images du Studio/);
    expect(fr(() => mp.imageUnavailableReason())).not.toMatch(/Alibaba|Qwen/);
  });

  it("l'administration montre le modèle vraiment appelé, et dit quand un ancien choix n'est pas suivi", async () => {
    const image = () => fr(mediaRoutingOverview).find((x) => x.kind === "image")!;
    expect(image()).toMatchObject({ primary: FLARE, nonSuivi: null, studioDefault: null });
    expect(fr(mediaUsageOverview).filter((u) => u.kind === "image" && u.usage !== "logo").map((u) => [u.current?.key, u.nonSuivi])).toEqual(Array(6).fill([FLARE, false]));
    setJsonSetting("ai.routes", { image_generation: QWEN });
    expect(image().nonSuivi).toEqual({ choisi: "alibaba:qwen-image-3.0-pro", appele: FLARE });
    const usages = fr(mediaUsageOverview).filter((u) => u.kind === "image" && !["logo", "social_image"].includes(u.usage));
    expect(usages.map((u) => [u.current?.key, u.nonSuivi])).toEqual(Array(5).fill([FLARE, true]));
    // Un autre fournisseur ne se choisit plus pour une image (il ne servirait à rien) ; celui déjà écrit reste visible.
    for (const u of usages) expect(u.options.filter((o) => !o.key.startsWith("openai:")).map((o) => o.key)).toEqual(["alibaba:qwen-image-3.0-pro"]);
    expect(image().models.filter((m) => !m.deSina).every((m) => m.provider !== "openai")).toBe(true);
    const { MediaRoutingPanel } = await import("@/components/admin-media-routing"), { MediaUsagesPanel } = await import("@/components/admin-media-usages"), { LangProvider } = await import("@/components/i18n");
    const texte = (lang: "fr" | "en") => renderToStaticMarkup(h(LangProvider, { initial: lang, children: h("div", null, h(MediaRoutingPanel, { data: runWithLang({ ui: lang, content: lang }, mediaRoutingOverview) as never, post: async () => {} }), h(MediaUsagesPanel, { data: runWithLang({ ui: lang, content: lang }, mediaUsageOverview), post: async () => {} })) })).replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
    expect(texte("fr")).toContain("alibaba:qwen-image-3.0-pro est choisi ici, mais ce choix n'est pas suivi : toutes les images de SINA sont faites par OpenAI");
    expect(texte("en")).toContain("this choice isn't followed");
    setSetting("ai.routes", null);
    expect(texte("fr")).not.toMatch(/Qwen[^.]{0,40}(modèle du studio|le meilleur)|modèle du studio[^.]{0,40}Qwen|n'est pas suivi/i);
    expect(fr(() => PROVIDERS.alibaba.role)).toMatch(/Ses images Qwen ne servent pas/);
    expect(fr(() => PROVIDERS.openai.role)).toMatch(/Toutes les images du Studio/);
  });

  it("un client qui prend un autre outil dans l'atelier ne déclenche plus aucune alerte chez l'administrateur", async () => {
    const admin = await createUser(`admin-${crypto.randomUUID()}@essai.test`, "Essai-invente-1", "Admin"); run("UPDATE users SET role='admin' WHERE id=?", admin.id);
    const u = await createUser(`outil-${crypto.randomUUID()}@essai.test`, "Essai-invente-1", "Client inventé"), pid = seedImageFixture(u.id, "cosmetic"); grantProjectPlan(pid, "dominer");
    setJsonSetting("ai.media.models", { "google:gemini-3.1-flash-image": { enabled: true, confirmedAt: Date.now() } }); setJsonSetting("ai.media.usage", { scene: { primary: "google:gemini-3.1-flash-image" } });
    const appels: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => { appels.push(String(url)); return Response.json({ candidates: [{ content: { parts: [{ inlineData: { data: PNG } }] } }] }); }));
    await fr(() => runForUser(u.id, () => avecLOutilDuClient(() => mp.ambianceImage({ userId: u.id, projectId: pid, jobId: null, usageKey: `k-${crypto.randomUUID()}` }, { prompt: "atelier lumineux", aspect: "1:1" })), "normal", pid));
    expect(appels[0]).toContain("gemini-3.1-flash-image");
    expect(all("SELECT title FROM notifications WHERE user_id=?", admin.id)).toEqual([]);
  });

  it("le diagnostic : une clé OpenAI absente ou coupée se voit dès le tableau de bord, avec ce qu'elle empêche", async () => {
    const { SinaDiagnostic } = await import("@/components/admin"), { LangProvider } = await import("@/components/i18n");
    const s = { model: "claude-opus-5-6", provider: "anthropic", agents: false, cerveau: "natif", enabled: true, access: "configured", knownLimits: true, validPrice: true, pricesFresh: true };
    const vue = (openai: object, o: object = {}, lang: "fr" | "en" = "fr") => renderToStaticMarkup(h(LangProvider, { initial: lang, children: h(SinaDiagnostic, { data: { sinaConversation: { ...s, ...o }, worker: { alive: true, lastBeat: 0, info: {} }, providers: [{ id: "openai", name: "OpenAI", configured: true, disabled: false, ...openai }] } as never, dashboard: true, onSwitch: async () => {}, onPlafond: async () => {}, onProviders: () => {}, onPrices: () => {} }) })).replace(/&#x27;/g, "'").replace(/\u00a0/g, " ");
    expect(vue({})).toBe("");
    expect(vue({ configured: false })).toContain("La clé OpenAI manque : sans elle, SINA ne peut créer ni logo, ni planche, ni angles, ni site, ni image de publication.");
    expect(vue({ configured: false })).toContain("Fournisseurs IA");
    expect(vue({ disabled: true })).toContain("OpenAI est désactivé");
    expect(vue({ configured: false }, {}, "en")).toContain("The OpenAI key is missing");
    // SINA par OpenAI Agents : le manque est déjà dit par sa propre ligne, pas deux fois.
    expect(vue({ configured: false }, { agents: true, provider: "openai", access: "missing" })).not.toContain("La clé OpenAI manque");
  });
});
