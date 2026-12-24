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
import { now, run } from "@/lib/db";
import { sha256 } from "@/lib/secrets";
import { getJsonSetting, setJsonSetting, setSetting } from "@/lib/settings";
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
    createSubscription(u.id, { plan: "creer", source: "stripe", status: "active" });
    const refus = await POST(envoi(`/api/admin/users/${u.id}`, { creditEur: -2 }), pour({ uid: u.id }));
    expect([refus.status, (await refus.json()).error]).toEqual([409, expect.stringContaining("plusieurs abonnements")]);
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
