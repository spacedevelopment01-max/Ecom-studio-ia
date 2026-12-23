/**
 * SINA SUR LE LONG TERME (22 décembre 2026) : une fois la création finie, elle continue. Autant d'articles que son forfait le permet,
 * chaque article mis sur son site ou retiré depuis la conversation, une nouvelle série de publications qui ne répète rien, un produit
 * ressorti des archives. Clients inventés, aucun appel réseau, aucune IA.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
import { id, now, one, run } from "@/lib/db";
import { getArticle } from "@/lib/engine/blog";
import { runWithLang } from "@/lib/i18n-server";
import { createProduct, getProduct } from "@/lib/products/catalog";
import { currentTheme, saveThemeVersion } from "@/lib/projects";
import { publishSite } from "@/lib/sites/publish";
import { journeyOf, setStep, updateJourney } from "@/lib/syna-agent/journey";
import { planTermine, postsPlanPrompt } from "@/lib/syna-agent/posts-plan";
import { getTool, toolVisible } from "@/lib/syna-agent/registry";
import { threadFor } from "@/lib/syna-agent/thread";
import type { ThemeSpec } from "@/lib/theme/spec";
import { account, project } from "./conversation209-fixtures";
import { payingUser, servicesSite } from "./sites-fixtures";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
beforeEach(() => { vi.stubEnv("SITES_DOMAIN", "sites.test"); vi.stubEnv("APP_URL", "https://studio.test"); vi.stubGlobal("fetch", async () => { throw new Error("Réseau interdit"); }); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const ctxDe = (uid: string, pid: string, cid = id()) => ({ user: { ...one<any>("SELECT * FROM users WHERE id=?", uid) }, projectId: pid, conversationId: cid, runId: id(), natif: true, attachment: () => null }) as any;
const faire = (outil: string, ctx: any, a: unknown) => fr(async () => { const t = getTool(outil)!; return await t.run(ctx, t.args.parse(a) as never); }) as Promise<any>;
const article = (pid: string, uid: string, titre: string, texte = "Un vrai texte, écrit pour ses clients, assez long pour être montré sur son site.") => {
  const x = id();
  run("INSERT INTO blog_articles (id, project_id, user_id, title, slug, excerpt, body_html, tags, language, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,'[]','fr','draft',?,?)", x, pid, uid, titre, `art-${x}`, "Un extrait.", `<p>${texte}</p>`, now(), now());
  return x;
};

describe("les articles", () => {
  it("deux pendant l'étape ; l'étape finie, elle en écrit d'autres sans rouvrir l'étape, un à la fois", async () => {
    const u = await account(), pid = project(u) as string, cid = threadFor(one<any>("SELECT * FROM users WHERE id=?", u.id), pid), ctx = ctxDe(u.id, pid, cid);
    updateJourney(cid, (j) => { for (let n = 0; n <= 11; n++) setStep(j, n, "done"); setStep(j, 12, "doing"); j.blog = { at: 1, jobs: ["a", "b"], topics: ["Un premier sujet", "Un second sujet"] }; });
    const non = await faire("blog.write", ctx, { topic: "Comment entretenir le cuir en hiver" });
    expect(non).toMatchObject({ ok: false, hint: expect.stringContaining("blog.validate") });
    expect(non.summary).not.toMatch(/onglet Blog/);
    updateJourney(cid, (j) => setStep(j, 12, "done"));
    const oui = await faire("blog.write", ctx, { topic: "Comment entretenir le cuir en hiver" });
    expect(oui).toMatchObject({ ok: true, jobs: [expect.any(String)], summary: "Article en cours d'écriture : « Comment entretenir le cuir en hiver » (quelques minutes)." });
    expect(journeyOf(cid).steps[12]?.status).toBe("done");
    expect(await faire("blog.write", ctx, { topic: "Choisir la bonne taille" })).toMatchObject({ ok: true, summary: expect.stringMatching(/déjà en cours/) });
  });

  it("les gestes de l'ancien moteur du site ne viennent que pour un thème préfait d'avant : jamais pour un site qu'elle a dessiné, même après la livraison", async () => {
    const { porteeDuFil } = await import("@/lib/syna-agent/cerveau/portee"), { CLE_DU_SITE } = await import("@/lib/syna-agent/construction"), { listeNative, outilsDOffice, outilsOfferts, trouverDesOutils } = await import("@/lib/syna-agent/cerveau/outils"), { remember } = await import("@/lib/projects");
    const anciens = ["site.edit", "site.outline", "site.pages", "site.use_version", "site.versions"], vus = (cid: string, pid: string) => outilsOfferts(porteeDuFil(cid, pid)).map((t) => t.name).filter((n) => anciens.includes(n)).sort();
    const u = await payingUser("prefait"), user = one<any>("SELECT * FROM users WHERE id=?", u.id), { pid } = await fr(() => servicesSite(u.id, "aplat")), cid = threadFor(user, pid);
    const livre = (c: string) => updateJourney(c, (j) => { for (let n = 0; n <= 13; n++) setStep(j, n, "done"); j.delivery = { at: 1 } as never; });
    livre(cid);
    expect(vus(cid, pid)).toEqual(anciens);
    // SINA a fait son site : l'ancien thème n'est plus le sien.
    remember(pid, { kind: "artifact", key: CLE_DU_SITE, value: JSON.stringify({ chosen: 1 }), source: "local", origin: "system" });
    expect(vus(cid, pid)).toEqual([]);
    expect(trouverDesOutils("modifier un texte du site, revenir à une version d'avant", porteeDuFil(cid, pid)).map((t) => t.name).filter((n) => anciens.includes(n))).toEqual([]);
    // Un nouveau client, avant et après la livraison : la même liste de gestes, donc le même fil de conversation gardé en mémoire.
    const v = await account(), pid2 = project(v) as string, cid2 = threadFor(one<any>("SELECT * FROM users WHERE id=?", v.id), pid2), noms = () => listeNative(porteeDuFil(cid2, pid2), outilsDOffice("site", porteeDuFil(cid2, pid2))).map((t) => t.name);
    const avant = noms(); livre(cid2);
    expect(vus(cid2, pid2)).toEqual([]);
    expect(noms()).toEqual(avant);
  });

  it("elle montre un article sur son site hébergé, donne l'adresse, prévient si d'autres changements partent avec lui, et le retire", async () => {
    const u = await payingUser("article"), { pid } = await fr(() => servicesSite(u.id, "aplat")), ctx = ctxDe(u.id, pid), t = getTool("blog.enligne")!;
    expect(toolVisible("blog.enligne", { inJourney: true, legacyMockups: false, natif: true } as never)).toBe(true);
    expect(toolVisible("blog.enligne", { inJourney: true, legacyMockups: false } as never)).toBe(false);
    const s = t.sensitive as (a: unknown) => boolean;
    expect(["voir", "montrer", "retirer"].map((action) => s({ action }))).toEqual([false, true, true]);
    expect(await faire("blog.enligne", ctx, {})).toMatchObject({ ok: true, summary: "Aucun article pour l'instant.", hint: expect.stringContaining("blog.topics") });
    const bon = article(pid, u.id, "Bien choisir son cours"), creux = article(pid, u.id, "À finir", "[À compléter : le prix] et un texte assez long pour être montré.");
    // Site pas encore publié : l'article est prêt, elle ne dit pas qu'il est en ligne.
    const pret = await faire("blog.enligne", ctx, { action: "montrer", articleId: bon });
    expect(pret).toMatchObject({ ok: true, summary: "« Bien choisir son cours » est prêt : on le voit déjà sur l'aperçu de ton site.", hint: expect.stringContaining("site.enligne") });
    expect(await faire("blog.enligne", ctx, { action: "montrer", articleId: creux })).toMatchObject({ ok: false, internal: true, summary: expect.stringContaining("[À compléter") });
    expect(await faire("blog.enligne", ctx, { action: "montrer", articleId: "inconnu" })).toMatchObject({ ok: false, internal: true });
    // Site en ligne : l'adresse est donnée, et relue.
    await fr(() => publishSite(pid, u.id));
    expect(fr(() => t.preview!(ctx, { action: "montrer", articleId: bon } as never))).toBe("Montrer l'article « Bien choisir son cours » sur ton site.");
    const ligne = await faire("blog.enligne", ctx, { action: "montrer", articleId: bon });
    expect(ligne).toMatchObject({ ok: true, summary: expect.stringMatching(/^« Bien choisir son cours » est en ligne : https?:\/\/.+\/blogs\/journal\/art-/), changes: [expect.objectContaining({ verified: true })] });
    expect(getArticle(pid, bon)).toMatchObject({ status: "published", published_url: ligne.data.adresse });
    expect((await faire("blog.enligne", ctx, {})).data.find((x: any) => x.articleId === bon)).toMatchObject({ etat: "en ligne", adresse: ligne.data.adresse });
    // Son site a changé depuis : la carte le dit avant son accord.
    const cur = currentTheme(pid)!, spec = structuredClone(cur.spec) as ThemeSpec;
    (spec.settings as any).es_essai = "changé"; saveThemeVersion(pid, spec, "un changement", "user", undefined, cur.version.id);
    expect(fr(() => t.preview!(ctx, { action: "retirer", articleId: bon } as never))).toContain("Il reste gardé en brouillon.");
    expect(fr(() => t.preview!(ctx, { action: "montrer", articleId: bon } as never))).toContain("Les autres changements de ton site, pas encore en ligne, partiront avec lui.");
    expect(await faire("blog.enligne", ctx, { action: "retirer", articleId: bon })).toMatchObject({ ok: true, summary: "« Bien choisir son cours » n'est plus visible. Il reste dans tes brouillons." });
    expect(getArticle(pid, bon)).toMatchObject({ status: "draft", published_url: null });
    expect(one<{ n: number }>("SELECT COUNT(*) n FROM ai_calls WHERE project_id=?", pid)!.n).toBe(0);
  });
});

describe("une nouvelle série de publications", () => {
  const o = { people: false }, angle = [{ id: "generalist", title: "Le geste", emotion: "calme", message: "", audience: "Marcheurs", story: "", main: true }];
  it("le plan suivant connaît ce qui est déjà fait et ne le traite pas comme un plan refusé", () => {
    const suite = postsPlanPrompt("FICHE", angle, [], { ...o, deja: ["Le geste du matin", "Trois coups de brosse"], guidance: "Une série pour janvier" });
    expect(suite).toMatch(/SES PUBLICATIONS DÉJÀ FAITES[^\n]*suite[\s\S]*- Le geste du matin\n- Trois coups de brosse/);
    expect(suite).not.toMatch(/PLAN PRÉCÉDENT|n'en veut plus|PREMIER PLAN DE SON COMPTE/);
    expect(postsPlanPrompt("FICHE", angle, [], o)).toContain("PREMIER PLAN DE SON COMPTE");
  });
  it("son plan entièrement créé, elle peut lancer la suite sans qu'il ait à en refuser un ; sinon le plan prêt reste le sien", () => {
    const g = [{}, {}, {}] as never[];
    expect(planTermine({ posts: { groups: g, created: { networks: ["instagram"], postIds: ["a"], jobId: "j", at: 1 } } as never })).toBe(true);
    expect(planTermine({ posts: { groups: g, created: { networks: ["instagram"], postIds: ["a"], jobId: "j", at: 1, waitingGroups: [2] } } as never })).toBe(false);
    expect(planTermine({ posts: { groups: g } as never })).toBe(false);
    expect(planTermine({ posts: undefined })).toBe(false);
  });
});

it("un produit archivé revient en brouillon, jamais remis en vente à sa place ; la carte dit lequel", async () => {
  const u = await account(), pid = project(u) as string, ctx = ctxDe(u.id, pid);
  const prod = createProduct(pid, { title: "Ceinture d'essai", price: 4900, status: "active" } as any);
  const t = getTool("catalogue.archive")!;
  expect(fr(() => t.preview!(ctx, { productId: prod.id } as never))).toBe("Retirer « Ceinture d'essai » de ta boutique. Il reste gardé dans les archives.");
  expect(await faire("catalogue.archive", ctx, { productId: prod.id })).toMatchObject({ ok: true });
  expect(getProduct(pid, prod.id).status).toBe("archived");
  expect(await faire("catalogue.archive", ctx, { productId: prod.id, remettre: true })).toMatchObject({ ok: true, summary: "« Ceinture d'essai » est ressorti des archives, en brouillon.", hint: expect.stringContaining("catalogue.update") });
  expect(getProduct(pid, prod.id).status).toBe("draft");
  expect(await faire("catalogue.archive", ctx, { productId: prod.id, remettre: true })).toMatchObject({ ok: true, summary: expect.stringMatching(/pas dans les archives/) });
});
