/**
 * La chasse aux défauts, partie « administration » (24 décembre 2026, le propriétaire : « tu dois impérativement corriger tout ce genre de défauts, tu dois
 * donc les trouver et les corrigés tous ») : un choix qui revient en arrière, un « enregistré » pour rien, une saisie perdue, un client payant compté à zéro.
 */
import fs from "node:fs";
import { createElement as h, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";

const jar = { token: "" };
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (jar.token ? { value: jar.token } : undefined), set: () => {}, delete: () => {} }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }), useSearchParams: () => null }));

import { createUser } from "@/lib/auth";
import { all, now, run } from "@/lib/db";
import { sha256 } from "@/lib/secrets";
import { getJsonSetting, getSetting, setJsonSetting, setSetting } from "@/lib/settings";
import { balance, EUR, getSubscription } from "@/lib/billing";
import { runWithLang } from "@/lib/i18n-server";
import { createSubscription } from "@/lib/project-subscriptions";
import { PLANS } from "@/lib/plans";
import { Attente, tenirLeChoix } from "@/components/ui";
import { LangProvider } from "@/components/i18n";

const lire = (f: string) => fs.readFileSync(f, "utf8");
const uniq = () => `${Date.now()}${Math.random().toString(36).slice(2, 8)}`;
const compte = () => createUser(`chasse-admin-${uniq()}@test.fr`, "motdepasse-test", "Chasse");
const envoi = (url: string, corps: unknown) => new Request(`http://localhost${url}`, { method: "POST", body: JSON.stringify(corps), headers: { "Content-Type": "application/json" } });
const pour = (params: Record<string, string>) => ({ params: Promise.resolve(params) }) as never;
const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr" }, fn);
const ecran = (e: ReactElement, lang: "fr" | "en" = "fr") => renderToStaticMarkup(h(LangProvider, { initial: lang, children: e }));

beforeAll(async () => {
  const patron = await compte();
  run("UPDATE users SET role='admin' WHERE id=?", patron.id);
  jar.token = `tok-${uniq()}`;
  run("INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?,?,?,?)", sha256(jar.token), patron.id, now() + 3600_000, now());
});

describe("un choix de l'administration tient pendant qu'il s'enregistre", () => {
  const pause = () => { let finir!: () => void, rater!: (e: Error) => void; const p = new Promise<void>((ok, non) => { finir = ok; rater = non; }); return { p, finir, rater }; };

  it("reste montré jusqu'à la relecture, et rend l'ancien si l'enregistrement a échoué", async () => {
    const vus: (string | null)[] = [], tenir = tenirLeChoix<string>((c) => vus.push(c ? c.v : null)), a = pause();
    const fait = tenir("vendre", () => a.p);
    expect(vus).toEqual(["vendre"]);
    a.finir(); await fait;
    expect(vus).toEqual(["vendre", null]);
    const b = pause(), rate = tenir("dominer", () => b.p);
    b.rater(new Error("refusé")); await expect(rate).rejects.toThrow("refusé");
    expect(vus).toEqual(["vendre", null, "dominer", null]);
  });

  it("de deux choix faits de suite, le premier qui répond n'efface pas le second", async () => {
    const vus: (string | null)[] = [], tenir = tenirLeChoix<string>((c) => vus.push(c ? c.v : null)), a = pause(), b = pause();
    const un = tenir("creer", () => a.p), deux = tenir("vendre", () => b.p);
    a.finir(); await un;
    expect(vus).toEqual(["creer", "vendre"]);
    b.finir(); await deux;
    expect(vus).toEqual(["creer", "vendre", null]);
  });

  it("aucune liste de l'administration n'enregistre un choix sans le tenir", () => {
    for (const f of ["admin", "admin-media-usages", "admin-alibaba", "admin-reglages-sina"]) {
      const s = lire(`src/components/${f}.tsx`);
      expect(s, f).toContain("ListeGardee");
      expect(s, f).not.toMatch(/<Select[^>]*onChange=\{\(e\) => (?:act|send|set|post|onChoisir)\(/);
    }
    const s = lire("src/components/admin.tsx");
    expect(s).toMatch(/toast\("ok", msg\);\s+await reload\(\);\s+return true;/);
    expect(s).toMatch(/await reload\(\);\s+return true;\s+\} catch \(e\) \{\s+toast\("bad", \(e as Error\)\.message\);\s+return false;\s+\}\s+\};\s+const subscribed/);
  });

  it("deux styles touchés de suite sur un morceau sont gardés tous les deux", () => {
    const s = lire("src/components/admin-music.tsx");
    expect(s).toContain("setData((d) => d && { ...d, tracks: d.tracks.map((x) => (x.id === id ? { ...x, ...b } : x)) });");
    expect(s).toMatch(/enregistrements\.current\.then\(\(\) => api\("\/api\/admin\/music"/);
  });
});

describe("une saisie de l'administration", () => {
  const s = lire("src/components/admin.tsx");
  it("n'est effacée que si elle est gardée", () => {
    expect(s).toContain('if (await onSave(v.trim())) { setV(""); onEditing?.(false); }');
    expect(s).toMatch(/if \(await post\(\{ route: \{ task: k\.id, \.\.\.edit\[k\.id\] \} \}[^\n]*\)\) setEdit\(\(\{ \[k\.id\]: _, \.\.\.n \}\) => n\);/);
    expect(lire("src/components/admin-waitlist.tsx")).toContain("then((r) => { if (r) setTo(null); })");
  });
  it("accepte la virgule, et dit pourquoi un bouton reste éteint", () => {
    expect(s).toContain('usdToEur: Number(fx.replace(",", "."))');
    expect(s).toContain('markup: Number(markup.replace(",", "."))');
    expect(s).toContain("Un nombre entre 1 et 500 euros.");
  });
  it("« Budget IA » retire le montant écrit, avec ou sans le signe moins, et ne se tait jamais", () => {
    expect(s).toContain('const n = -Math.abs(Number(credit.value.replace(",", ".")));');
    expect(s).toMatch(/if \(!credit\.value\.trim\(\) \|\| !n\) return toast\("bad"/);
  });
  it("« Copié » ne se dit que si la copie a marché", () => {
    for (const f of ["admin", "admin-waitlist"]) expect(lire(`src/components/${f}.tsx`), f).not.toContain("navigator.clipboard");
  });
  it("une dépense dont le justificatif est refusé n'est pas créée deux fois, et une date vidée reste vide", () => {
    const c = lire("src/components/admin-accounting.tsx");
    expect(c).toMatch(/if \(deja\.current\) await api\(`\/api\/admin\/accounting\/expenses\/\$\{deja\.current\}`, \{ method: "PATCH"[^\n]*\n\s+else deja\.current = \(await api/);
    expect(c).not.toMatch(/useEffect\(\(\) => \{\s+if \(data && preset === "custom"/);
  });
  it("marquer une dépense payée ne renvoie pas à la première page du journal", () => {
    const c = lire("src/components/admin-accounting.tsx");
    expect(c).toContain("useEffect(() => setPage(0), [type, cat, status, q, d.range.from, d.range.to]);");
    expect(c).toContain("page = Math.min(voulue, pages - 1);");
  });
  it("une clé enregistrée par erreur se retire seule : les autres restent, et les paiements s'arrêtent sans la leur", async () => {
    const { POST } = await import("@/app/api/admin/settings/route"), { paymentsLive } = await import("@/lib/payments"), poser = (set: { key: string; value: string | null }[]) => fr(() => (POST as (r: Request) => Promise<Response>)(envoi("/api/admin/settings", { set })));
    await poser([{ key: "oauth.pinterest.clientId", value: "identifiant" }, { key: "oauth.pinterest.clientSecret", value: "secret" }, { key: "smtp.host", value: "smtp.exemple.test" }, { key: "smtp.user", value: "studio" }, { key: "stripe.secretKey", value: "sk_test_essai" }, { key: "stripe.webhookSecret", value: "whsec_essai" }]);
    setSetting("stripe.verifiedAt", String(now())); expect(paymentsLive()).toBe(true);
    for (const key of ["oauth.pinterest.clientSecret", "smtp.host", "stripe.secretKey"]) expect((await poser([{ key, value: null }])).status).toBe(200);
    expect([getSetting("oauth.pinterest.clientId"), getSetting("oauth.pinterest.clientSecret"), getSetting("smtp.host"), getSetting("smtp.user"), getSetting("stripe.secretKey"), getSetting("stripe.webhookSecret")]).toEqual(["identifiant", null, null, "studio", null, "whsec_essai"]);
    expect(paymentsLive()).toBe(false);
    await poser([{ key: "oauth.pinterest.clientId", value: null }, { key: "smtp.user", value: null }, { key: "stripe.webhookSecret", value: null }]);
    // Chaque ligne de clé des plateformes, des paiements et des e-mails a son « Retirer ».
    const lignes = s.split("\n").filter((l) => /<SecretRow /.test(l) && /oauth\.|stripe\.|smtp\./.test(l)); expect(lignes).toHaveLength(9); for (const l of lignes) expect(l).toContain("onRemove=");
  });
  it("une adresse du Studio incomplète se refuse, au lieu de casser les liens des e-mails", async () => {
    const { POST } = await import("@/app/api/admin/settings/route"), { appUrl } = await import("@/lib/settings"), avant = appUrl();
    const r = await POST(envoi("/api/admin/settings", { set: [{ key: "app.url", value: "studio.exemple.fr" }] }));
    expect([r.status, (await r.json()).error, appUrl()]).toEqual([400, expect.stringContaining("https://studio.exemple.fr"), avant]);
    // Une adresse complète mais fausse ne ferme pas le Studio : depuis l'adresse du serveur, elle se corrige encore.
    const { assertMutationOrigin } = await import("@/lib/http"), de = (origin: string) => () => assertMutationOrigin(new Request("http://localhost:3000/api/admin/settings", { method: "POST", headers: { origin } })), env = process.env.APP_URL;
    try {
      process.env.APP_URL = "https://studio.exemple.fr"; setSetting("app.url", "https://studio.exmple.fr");
      expect(de("https://studio.exemple.fr")).not.toThrow();
      expect(de("https://ailleurs.exemple")).toThrow(/Origine/);
    } finally { if (env === undefined) delete process.env.APP_URL; else process.env.APP_URL = env; setSetting("app.url", null); }
  });
  it("le code secret d'une plateforme se montre enregistré même sans son identifiant", async () => {
    setSetting("oauth.canva.clientSecret", "secret-inventé", true);
    try {
      const { GET } = await import("@/app/api/admin/overview/route");
      const canva = (await (await GET()).json()).oauth.find((o: { key: string }) => o.key === "canva");
      expect(canva).toMatchObject({ configured: false, secretConfigured: true });
      expect(JSON.stringify(canva)).not.toContain("secret-inventé");
    } finally { setSetting("oauth.canva.clientSecret", null); }
  });
});

describe("les abonnements vus par l'administration", () => {
  it("un client qui paie un abonnement par projet est compté, avec ce qu'il rapporte", async () => {
    const { clientRows, dashboard } = await import("@/lib/admin-stats"), { report } = await import("@/lib/accounting-store"), { periodRange } = await import("@/lib/accounting");
    const u = await compte(); getSubscription(u.id); // la ligne vide du compte, comme après une inscription
    const avant = { mrr: fr(() => dashboard()).mrrEur, abonnes: fr(() => dashboard()).plans.abonne, compta: fr(() => report(periodRange("month", "2026-12-24"))).mrr.ttc };
    createSubscription(u.id, { plan: "dominer", source: "stripe", status: "active" });
    createSubscription(u.id, { plan: "vendre", billing: "year", source: "stripe", status: "active" });
    const attendu = PLANS.dominer.price.month + PLANS.vendre.price.year / 12;
    const ligne = fr(() => clientRows()).find((c) => c.id === u.id)!;
    expect(ligne).toMatchObject({ segment: "abonne", subscription: "active", stores: 2, parProjet: true });
    expect(ligne.monthlyEur).toBeCloseTo(attendu, 2);
    expect(ligne.availableEur).toBeGreaterThan(0);
    const d = fr(() => dashboard());
    expect(d.plans.abonne - avant.abonnes).toBe(1);
    expect(d.mrrEur - avant.mrr).toBeCloseTo(attendu, 2);
    expect(Math.abs(fr(() => report(periodRange("month", "2026-12-24"))).mrr.ttc - avant.compta - attendu * 100)).toBeLessThanOrEqual(1);
    // Le même revenu que l'onglet « Abonnements ».
    const { billingOverview } = await import("@/lib/admin-billing");
    expect(billingOverview().accounts.find((a) => a.id === u.id)!.monthlyEur).toBeCloseTo(attendu, 2);
    expect(lire("src/components/admin.tsx").match(/disabled=\{u\.parProjet\}/g)).toHaveLength(2);
  });

  it("« Budget IA » baisse le budget qui sert vraiment, et refuse quand il ne sait pas lequel", async () => {
    const { POST } = await import("@/app/api/admin/users/[uid]/route"), u = await compte();
    const cle = createSubscription(u.id, { plan: "vendre", source: "stripe", status: "active" }), avant = balance(cle).available;
    expect((await POST(envoi(`/api/admin/users/${u.id}`, { creditEur: -2 }), pour({ uid: u.id }))).status).toBe(200);
    expect(avant - balance(cle).available).toBe(2 * EUR);
    const seconde = createSubscription(u.id, { plan: "creer", source: "stripe", status: "active" });
    const refus = await POST(envoi(`/api/admin/users/${u.id}`, { creditEur: -2 }), pour({ uid: u.id }));
    expect([refus.status, (await refus.json()).error]).toEqual([409, expect.stringContaining("plusieurs abonnements")]);
    // Le projet choisi : son budget seul baisse ; celui d'un autre compte n'est jamais touché.
    const { GET } = await import("@/app/api/admin/users/[uid]/route"), un = balance(cle).available, deux = balance(seconde).available;
    expect((await (await GET(new Request("http://studio.test/x"), pour({ uid: u.id }))).json()).budgets.map((b: { cle: string }) => b.cle)).toEqual([cle, seconde]);
    expect((await POST(envoi(`/api/admin/users/${u.id}`, { creditEur: -1, budget: seconde }), pour({ uid: u.id }))).status).toBe(200);
    expect([un - balance(cle).available, deux - balance(seconde).available]).toEqual([0, EUR]);
    const autre = await compte(), chezLui = createSubscription(autre.id, { plan: "creer", source: "stripe", status: "active" });
    expect((await POST(envoi(`/api/admin/users/${u.id}`, { creditEur: -1, budget: chezLui }), pour({ uid: u.id }))).status).toBe(404);
  });

  it("un geste garde la période choisie", async () => {
    const { GET, POST } = await import("@/app/api/admin/billing/overview/route"), u = await compte();
    expect((await (await GET(new Request("http://localhost/api/admin/billing/overview?jours=90"))).json()).days).toBe(90);
    expect((await (await POST(envoi("/api/admin/billing/overview?jours=90", { action: "offer", userId: u.id, plan: "creer" }))).json()).days).toBe(90);
    expect(lire("src/components/admin-plans.tsx")).toContain("api<Overview>(`/api/admin/billing/overview?jours=${days}`, { body })");
  });

  it("un abonnement offert par erreur se change ou se retire avant que le client ait créé son projet ; un abonnement payé, jamais", async () => {
    const { POST } = await import("@/app/api/admin/billing/overview/route"), { pendingSubscriptions } = await import("@/lib/project-billing"), u = await compte();
    await POST(envoi("/api/admin/billing/overview", { action: "offer", userId: u.id, plan: "dominer" }));
    const [offert] = pendingSubscriptions(u.id);
    expect((await POST(envoi("/api/admin/billing/overview", { action: "pending", key: offert.user_id, plan: "creer" }))).status).toBe(200);
    expect(pendingSubscriptions(u.id)).toMatchObject([{ plan: "creer", status: "manual" }]);
    expect((await POST(envoi("/api/admin/billing/overview", { action: "pending", key: offert.user_id, plan: null }))).status).toBe(200);
    expect(pendingSubscriptions(u.id)).toEqual([]);
    expect(balance(offert.user_id).available).toBe(0);
    const paye = createSubscription(u.id, { plan: "vendre", source: "stripe", status: "active", stripeSubscriptionId: `sub_test_${uniq()}` });
    expect((await POST(envoi("/api/admin/billing/overview", { action: "pending", key: paye, plan: null }))).status).toBe(409);
    expect(pendingSubscriptions(u.id)).toMatchObject([{ user_id: paye, status: "active" }]);
  });

  it("une déclaration notée « C'est fait » par erreur se remet à traiter", async () => {
    const { POST } = await import("@/app/api/admin/contrats/route"), id = `d-${uniq()}`;
    run("INSERT INTO declarations_contrat(id,genre,nom,email,contrat,created_at) VALUES(?,?,?,?,?,?)", id, "resiliation", "Léa Martin", "lea@test.fr", "Forfait Créer", now());
    const lue = async (corps: object) => (await (await POST(envoi("/api/admin/contrats", { id, ...corps }))).json()).declarations.find((d: { id: string }) => d.id === id).traite_at;
    expect(await lue({})).toBeGreaterThan(0);
    expect(await lue({ faite: false })).toBeNull();
    expect(lire("src/components/admin-contrats.tsx")).toContain("traiter(d.id, !d.traite_at)");
  });

  it("les rendez-vous de l'équipe disent leur état en français", () => {
    const s = lire("src/components/admin-plans.tsx");
    expect(s).not.toContain("{b.status}</Badge>");
    for (const etat of ["pending_payment", "confirmed", "done", "canceled"]) expect(s).toMatch(new RegExp(`${etat}: \\["`));
  });
});

describe("les modèles d'images et de vidéos", () => {
  const regler = async (corps: unknown) => { const { POST } = await import("@/app/api/admin/settings/route"); const r = await POST(envoi("/api/admin/settings", corps)); return { status: r.status, error: (await r.json()).error as string }; };

  it("ce que les logos et les publications ne suivent pas se refuse, au lieu de dire « enregistré »", async () => {
    const { mediaUsageOverview } = await import("@/lib/ai/media-routing-admin");
    const avant = getJsonSetting("ai.media.usage", {});
    for (const corps of [{ usage: "logo", inheritBackup: true }, { usage: "logo", primary: null }, { usage: "social_image", mode: "auto" }]) expect(await regler({ mediaUsage: corps }), JSON.stringify(corps)).toMatchObject({ status: 400, error: expect.stringContaining("Rien n'a changé") });
    expect(getJsonSetting("ai.media.usage", {})).toEqual(avant);
    const vue = fr(() => mediaUsageOverview()), de = (u: string) => vue.find((x) => x.usage === u)!;
    expect([de("logo").impose, de("logo").sansAuto, de("social_image").impose, de("social_image").sansAuto, de("scene").sansAuto]).toEqual([true, true, false, true, false]);
  });

  it("« Désactiver » coupe vraiment une vidéo choisie à la main, et se refuse pour l'image qui serait encore appelée", async () => {
    const { imagesQuiLAppellent, selectMedia, usagePrimary, usageNeed } = await import("@/lib/ai/media-routing");
    const pret = () => ({ key: "", usable: true, confirmed: true, enabled: true, connected: true, reasons: [] });
    const p = usagePrimary("product_video"), cle = `${p.provider}:${p.model}`, image = usagePrimary("scene"), cleImage = `${image.provider}:${image.model}`;
    const avant = getJsonSetting<Record<string, unknown>>("ai.media.models", {});
    try {
      expect(selectMedia(usageNeed("product_video"), { status: pret, stats: {} })).toMatchObject(p.model ? { provider: p.provider, model: p.model } : {});
      expect((await regler({ mediaModel: { key: cle, enabled: false } })).status).toBe(200);
      expect(selectMedia(usageNeed("product_video"), { status: pret, stats: {} })?.model).not.toBe(p.model);
      expect(imagesQuiLAppellent(cleImage)).toContain("scene");
      expect(await regler({ mediaModel: { key: cleImage, enabled: false } })).toMatchObject({ status: 409, error: expect.stringContaining("Rien n'a changé") });
      expect(getJsonSetting<Record<string, { enabled?: boolean }>>("ai.media.models", {})[cleImage]?.enabled).not.toBe(false);
    } finally { setJsonSetting("ai.media.models", avant); }
  });
});

describe("chaque réglage de l'administration", () => {
  it("se garde, se relit, et se remet comme avant", async () => {
    const { POST } = await import("@/app/api/admin/settings/route"), { GET } = await import("@/app/api/admin/overview/route");
    const lireTout = async () => (await GET()).json();
    const regler = async (corps: unknown) => { const r = await POST(envoi("/api/admin/settings", corps)); expect(r.status, `${JSON.stringify(corps)} → ${JSON.stringify(await r.clone().json())}`).toBe(200); };
    const avant = await lireTout();
    const tache = avant.tasks.find((k: { id: string }) => k.id === "copywriting"), texte = avant.textRouting.models.find((m: { usable: boolean; key: string }) => m.usable && m.key !== `${tache.route.provider}:${tache.route.model}`) ?? avant.textRouting.models[0];
    const videos = avant.mediaRouting.find((k: { kind: string }) => k.kind === "video"), prets = videos.models.filter((m: { confirmed: boolean; price: unknown; adapter: boolean; key: string }) => m.confirmed && m.price && m.adapter && m.key !== videos.primary);
    expect(prets.length).toBeGreaterThan(0);
    const video = (o: Awaited<ReturnType<typeof lireTout>>) => o.mediaRouting.find((k: { kind: string }) => k.kind === "video"), usage = (o: Awaited<ReturnType<typeof lireTout>>, u: string) => o.mediaUsages.find((x: { usage: string }) => x.usage === u);
    type Tout = Awaited<ReturnType<typeof lireTout>>;
    /** [ce qu'on règle, où ça se relit, la valeur attendue, le retour en arrière, la valeur d'avant] */
    const CAS: [unknown, (o: Tout) => unknown, unknown, unknown, unknown][] = [
      [{ routingMode: "auto" }, (o) => o.textRouting.mode, "auto", { routingMode: "manual" }, "manual"],
      [{ pinTask: { task: "copywriting", pinned: true } }, (o) => o.textRouting.tasks.find((k: { task: string }) => k.task === "copywriting").pinned, true, { pinTask: { task: "copywriting", pinned: false } }, false],
      [{ textModel: { key: texte.key, enabled: !texte.enabled } }, (o) => o.textRouting.models.find((m: { key: string }) => m.key === texte.key).enabled, !texte.enabled, { textModel: { key: texte.key, enabled: texte.enabled } }, texte.enabled],
      [{ effortParMessage: !avant.memoire.effortParMessage.allume }, (o) => o.memoire.effortParMessage.allume, !avant.memoire.effortParMessage.allume, { effortParMessage: avant.memoire.effortParMessage.allume }, avant.memoire.effortParMessage.allume],
      [{ sinaOpenAIAgents: true }, (o) => o.sinaConversation.agents, true, { sinaOpenAIAgents: false }, false],
      [{ plafondDeCreation: 12.5 }, (o) => o.siteBudget.cap, 12_500_000, { plafondDeCreation: null }, null],
      [{ mediaMode: { kind: "video", mode: "auto" } }, (o) => video(o).mode, "auto", { mediaMode: { kind: "video", mode: "manual" } }, "manual"],
      [{ mediaBackup: { kind: "video", key: prets[0].key } }, (o) => video(o).backup, prets[0].key, { mediaBackup: { kind: "video", key: null } }, null],
      [{ mediaUsage: { usage: "ugc_video", mode: "auto" } }, (o) => [usage(o, "ugc_video").mode, usage(o, "ugc_video").modeInherited], ["auto", false], { mediaUsage: { usage: "ugc_video", reset: true } }, ["manual", true]],
      [{ mediaUsage: { usage: "product_edit", off: true } }, (o) => usage(o, "product_edit").off, true, { mediaUsage: { usage: "product_edit", off: false } }, false],
      [{ mediaUsage: { usage: "scene", backup: null } }, (o) => usage(o, "scene").backupInherited, false, { mediaUsage: { usage: "scene", inheritBackup: true } }, true],
      [{ price: { key: "openai:modele-invente", value: { unit: "tokens", inputPerM: 1, outputPerM: 2 } } }, (o) => [o.prices["openai:modele-invente"]?.outputPerM, o.pricing.custom.includes("openai:modele-invente")], [2, true], { price: { key: "openai:modele-invente", value: null } }, [undefined, false]],
      [{ usdToEur: 0.93 }, (o) => o.usdToEur, 0.93, { usdToEur: avant.usdToEur }, avant.usdToEur],
      [{ markup: 1.2 }, (o) => o.markup, 1.2, { markup: 1 }, 1],
      [{ set: [{ key: "provider.kling.apiKey", value: "clé-inventée-pour-l-essai" }] }, (o) => o.providers.find((x: { id: string }) => x.id === "kling").configured, true, { set: [{ key: "provider.kling.apiKey", value: null }] }, false],
      [{ set: [{ key: "provider.anthropic.disabled", value: "1" }] }, (o) => o.providers.find((x: { id: string }) => x.id === "anthropic").disabled, true, { set: [{ key: "provider.anthropic.disabled", value: null }] }, false],
      [{ set: [{ key: "provider.alibaba.region", value: "us" }] }, (o) => o.alibaba.region, "us", { set: [{ key: "provider.alibaba.region", value: null }] }, avant.alibaba.region],
      [{ set: [{ key: "provider.alibaba.workspace", value: "ws-essai" }] }, (o) => o.alibaba.workspace, "ws-essai", { set: [{ key: "provider.alibaba.workspace", value: null }] }, ""],
      [{ set: [{ key: "provider.vertex.project", value: "projet-essai" }] }, (o) => o.vertexProject, "projet-essai", { set: [{ key: "provider.vertex.project", value: null }] }, ""],
      [{ set: [{ key: "oauth.meta.clientId", value: "123456789012" }] }, (o) => o.oauth.find((x: { key: string }) => x.key === "meta").clientIdMasked, "1234••••9012", { set: [{ key: "oauth.meta.clientId", value: null }] }, ""],
      [{ set: [{ key: "smtp.host", value: "smtp.essai.invalid" }, { key: "smtp.port", value: "465" }, { key: "smtp.from", value: "studio@essai.invalid" }] }, (o) => [o.smtp.configured, o.smtp.port], [true, "465"], { set: ["smtp.host", "smtp.port", "smtp.from"].map((key) => ({ key, value: null })) }, [false, ""]],
      [{ set: [{ key: "app.url", value: "https://studio.essai.invalid" }] }, (o) => o.appUrl, "https://studio.essai.invalid", { set: [{ key: "app.url", value: null }] }, avant.appUrl],
    ];
    for (const [corps, ou, attendu, retour, depart] of CAS) {
      await regler(corps); expect(ou(await lireTout()), JSON.stringify(corps)).toEqual(attendu);
      await regler(retour); expect(ou(await lireTout()), `retour ${JSON.stringify(retour)}`).toEqual(depart);
    }
    // Le modèle d'une tâche n'a pas de « par défaut » : on remet celui d'avant.
    const route = { task: "copywriting", provider: texte.provider, model: texte.model };
    if (texte.usable) { await regler({ route }); expect((await lireTout()).tasks.find((k: { id: string }) => k.id === "copywriting").route).toMatchObject({ provider: texte.provider, model: texte.model }); setJsonSetting("ai.routes", {}); }
  });
});

describe("les paiements", () => {
  it("« Actif et vérifié » ne survit pas à un autre code de signature ni au passage de l'essai au réel", async () => {
    const { POST } = await import("@/app/api/admin/settings/route"), { paymentsLive } = await import("@/lib/payments");
    const regler = (key: string, value: string | null) => POST(envoi("/api/admin/settings", { set: [{ key, value }] })), prouver = () => setSetting("stripe.verifiedAt", String(now()));
    try {
      await regler("stripe.secretKey", "sk_test_essai_un"); await regler("stripe.webhookSecret", "whsec_un"); prouver();
      expect(paymentsLive()).toBe(true);
      await regler("stripe.webhookSecret", "whsec_un"); expect(paymentsLive()).toBe(true); // la même valeur : rien ne change
      await regler("stripe.webhookSecret", "whsec_deux"); expect(paymentsLive()).toBe(false);
      prouver(); await regler("stripe.secretKey", "sk_live_essai_un"); expect(paymentsLive()).toBe(false);
      prouver(); await regler("stripe.secretKey", "sk_live_essai_deux"); expect(paymentsLive()).toBe(true); // une clé réelle remplacée par une autre : la preuve tient
    } finally { for (const k of ["stripe.secretKey", "stripe.webhookSecret", "stripe.verifiedAt"]) setSetting(k, null); }
    expect(lire("src/components/admin.tsx")).not.toContain("Stripe : ${s.verifiedAt}");
  });
  it("l'écran fait cocher dans Stripe tous les messages que le Studio sait lire", () => {
    const lus = [...new Set(["payments", "payments-v2"].flatMap((f) => [...lire(`src/lib/${f}.ts`).matchAll(/case\s+["']((?:checkout|customer|invoice|charge)\.[\w.]+)["']/g)].map((m) => m[1])))].sort();
    expect(lus).toHaveLength(8);
    expect([...lire("src/components/admin.tsx").matchAll(/\((?:événements : |events: )([^)]+)\)/g)].map((m) => m[1].split(", ").sort())).toEqual([lus, lus]);
  });
  it("un remboursement se déduit des recettes, au jour où il est rendu, et du tableau de bord", async () => {
    const { applyV2Event } = await import("@/lib/payments-v2"), { entriesFor } = await import("@/lib/accounting-store"), { summarize, ymd } = await import("@/lib/accounting"), { clientRows, dashboard } = await import("@/lib/admin-stats");
    const client = await compte(), p = `pay-${uniq()}`, pi = `pi_${uniq()}`, avant = now() - 20 * 86400_000, recu = () => fr(() => dashboard()).money30.paidEur, depart = recu();
    run("INSERT INTO payments (id, user_id, kind, amount_cents, status, stripe_id, payment_intent, created_at) VALUES (?,?,?,?,?,?,?,?)", p, client.id, "call", 6000, "paid", `cs_${uniq()}`, pi, avant);
    expect(await applyV2Event({ type: "charge.refunded", created: Math.floor(now() / 1000), data: { object: { id: "ch_essai", payment_intent: pi, amount_refunded: 2400 } } })).toBe(true);
    const lignes = (ms: number) => { const jour = ymd(new Date(ms)); return fr(() => entriesFor({ from: jour, to: jour })).filter((e) => e.id.endsWith(p)); };
    expect(lignes(avant).map((e) => [e.label, e.ttc])).toEqual([["Accompagnement téléphonique (Stripe)", 6000]]);
    expect(lignes(now()).map((e) => [e.source, e.ttc, e.vat])).toEqual([["refund", -2400, -400]]);
    expect(summarize(lignes(now())).refundsTtc).toBe(2400);
    expect(Math.round((recu() - depart) * 100)).toBe(3600);
    expect(fr(() => clientRows()).find((r) => r.id === client.id)!.paidEur).toBe(36);
  });
  it("le premier paiement d'un abonnement se compte une fois, les suivants aussi", async () => {
    const { stripeFixture } = await import("./mission169-stripe-fixture"), { applyV2Event } = await import("@/lib/payments-v2"), banque = stripeFixture(), client = await compte();
    const message = (type: string, object: unknown) => applyV2Event({ id: `evt_${uniq()}`, type, created: Math.floor(now() / 1000), data: { object } }), payes = () => all("SELECT id FROM payments WHERE user_id=?", client.id).length;
    vi.stubGlobal("fetch", banque.fetch); setSetting("stripe.secretKey", "sk_test_essai");
    try {
      const sid = banque.subscription("creer", client.id), facture = (billing_reason: string) => message("invoice.paid", { id: `in_${uniq()}`, subscription: sid, amount_paid: 6900, billing_reason });
      await message("checkout.session.completed", { id: `cs_${uniq()}`, client_reference_id: client.id, payment_status: "paid", amount_total: 6900, currency: "eur", customer: "cus_essai", subscription: sid, metadata: { kind: "subscription_v2", user_id: client.id, plan: "creer", billing: "month" } });
      await facture("subscription_create"); expect(payes()).toBe(1);
      await facture("subscription_cycle"); expect(payes()).toBe(2);
    } finally { vi.unstubAllGlobals(); setSetting("stripe.secretKey", null); }
  });
  it("un abonnement remboursé depuis Stripe se déduit aussi : la facture retrouve son paiement, nommée ou non dans le message", async () => {
    const { stripeFixture } = await import("./mission169-stripe-fixture"), { applyV2Event } = await import("@/lib/payments-v2"), banque = stripeFixture(), client = await compte(), sid = banque.subscription("creer", client.id), premiere = `in_${uniq()}`, seconde = `in_${uniq()}`, pi = `pi_${uniq()}`;
    const message = (type: string, object: unknown) => applyV2Event({ id: `evt_${uniq()}`, type, created: Math.floor(now() / 1000), data: { object } }), rendus = () => all<{ refunded_cents: number }>("SELECT refunded_cents FROM payments WHERE user_id=? ORDER BY created_at, rowid", client.id).map((x) => x.refunded_cents);
    // Les comptes Stripe récents ne nomment plus la facture dans un remboursement : elle se demande, avec le paiement.
    vi.stubGlobal("fetch", async (u: string, o?: RequestInit) => { const x = new URL(String(u)); return x.pathname === "/v1/invoice_payments" ? new Response(JSON.stringify({ data: x.searchParams.get("payment[payment_intent]") === pi ? [{ invoice: seconde }] : [] })) : banque.fetch(u, o); });
    setSetting("stripe.secretKey", "sk_test_essai");
    try {
      await message("checkout.session.completed", { id: `cs_${uniq()}`, client_reference_id: client.id, payment_status: "paid", amount_total: 6900, currency: "eur", customer: "cus_essai", subscription: sid, invoice: premiere, metadata: { kind: "subscription_v2", user_id: client.id, plan: "creer", billing: "month" } });
      await message("invoice.paid", { id: seconde, subscription: sid, amount_paid: 6900, billing_reason: "subscription_cycle" });
      expect(await message("charge.refunded", { id: `ch_${uniq()}`, payment_intent: `pi_${uniq()}`, invoice: premiere, amount_refunded: 6900 })).toBe(true);
      expect(rendus()).toEqual([6900, 0]);
      expect(await message("charge.refunded", { id: `ch_${uniq()}`, payment_intent: pi, amount_refunded: 2000 })).toBe(true);
      expect(rendus()).toEqual([6900, 2000]);
      // Un remboursement qui n'est pas à nous ne touche à rien.
      expect(await message("charge.refunded", { id: `ch_${uniq()}`, payment_intent: `pi_${uniq()}`, amount_refunded: 100 })).toBe(false);
      expect(rendus()).toEqual([6900, 2000]);
    } finally { vi.unstubAllGlobals(); setSetting("stripe.secretKey", null); }
  });
});

describe("une lecture qui échoue", () => {
  it("dit pourquoi et propose de réessayer, dans les deux langues", () => {
    expect(ecran(h(Attente, { error: null, reload: () => {} }))).toMatch(/^<div class="skeleton/);
    const html = ecran(h(Attente, { error: "La connexion a coupé.", reload: () => {} }));
    expect(html).toContain("La connexion a coupé.");
    expect(html).toContain("Réessayer");
    expect(ecran(h(Attente, { error: "x", reload: () => {} }), "en")).toContain("Try again");
  });
  it("aucun écran de l'administration, ni « Gérer » un abonnement, n'attend sans fin", () => {
    for (const f of [...fs.readdirSync("src/components").filter((x) => /^admin.*\.tsx$/.test(x)), "studio/project-subscription.tsx", "account.tsx"]) {
      const s = lire(`src/components/${f}`);
      // Un squelette nu n'est permis que si l'écran dit déjà le refus de sa lecture.
      if (/if \(!data\b[^)]*\) return <div className="skeleton/.test(s)) expect(s, f).toMatch(/if \(error && !data\) return/);
      expect(s, f).not.toMatch(/\{!data \? \(?\s*<div className="skeleton/);
    }
  });
});
