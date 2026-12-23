/**
 * LE BLOG, SANS BOUTON POUR RIEN (23 décembre 2026). Vu en appuyant sur chaque bouton de chaque fenêtre : « Autres idées » remontrait toujours les mêmes
 * sujets, et « Réécrire » refusait toujours un article écrit à la main (« Cet article est ancien »). Aucune IA.
 */
import { beforeAll, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
const qui: { user: unknown } = { user: null };
vi.mock("@/lib/auth", async (original) => ({ ...(await original<object>()), currentUser: async () => qui.user, requireUser: async () => qui.user }));

let pid = "", topics: typeof import("@/app/api/projects/[id]/blog/topics/route"), blog: typeof import("@/app/api/projects/[id]/blog/route"), E: typeof import("@/lib/engine/blog"), P: typeof import("@/lib/projects");
const ctx = () => ({ params: Promise.resolve({ id: pid }) });
const idees = async (suite = 0) => await (await topics.GET(new Request(`http://localhost/x${suite ? `?suite=${suite}` : ""}`), ctx())).json() as { topics: { title: string; keyword?: string }[]; pages: number };

beforeAll(async () => {
  const { account, project } = await import("./conversation209-fixtures");
  topics = await import("@/app/api/projects/[id]/blog/topics/route"); blog = await import("@/app/api/projects/[id]/blog/route"); E = await import("@/lib/engine/blog"); P = await import("@/lib/projects");
  const u = await account(); qui.user = u; pid = await project(u, "services") as string;
  const p = P.loadProject(pid);
  P.saveProduct(pid, { ...p.product, name: "Réparation de fuites", category: "Réparation de fuites", summary: "Je me déplace.", sector: "batiment" });
  P.saveServices(pid, { ...p.services, area: "Lyon", services: ["Recherche de fuite", "Remplacement de chauffe-eau", "Débouchage"].map((name) => ({ name, description: "" })) });
}, 60_000);

describe("« Autres idées »", () => {
  it("donne d'autres sujets, puis revient aux premiers ; jamais deux fois le même", async () => {
    const un = await idees();
    expect(un.pages).toBeGreaterThan(1);
    const vus = new Set(un.topics.map((x) => x.title));
    for (let i = 1; i < un.pages; i++) { const l = (await idees(i)).topics; expect(l.length).toBeGreaterThan(0); for (const x of l) { expect(vus.has(x.title), x.title).toBe(false); vus.add(x.title); } }
    expect((await idees(un.pages)).topics.map((x) => x.title)).toEqual(un.topics.map((x) => x.title));
    expect([...vus]).toEqual(expect.arrayContaining(["Recherche de fuite : ce qui fait le prix", "Débouchage : pour qui et comment ça se passe", "Recherche de fuite : ce qu'il faut préparer avant"]));
    for (const x of vus) expect(x).not.toMatch(/\d|cadeau|undefined/i);
  });

  it("un sujet déjà écrit ne se propose plus", async () => {
    await blog.PUT(new Request("http://localhost/x", { method: "PUT", body: JSON.stringify({ titre: "Recherche de fuite : ce qui fait le prix" }) }), ctx());
    const tous = E.sujetsDuProjet(P.loadProject(pid)).map((x) => x.title);
    expect(tous).not.toContain("Recherche de fuite : ce qui fait le prix");
    expect(tous).toContain("Remplacement de chauffe-eau : ce qui fait le prix");
  });
});

describe("réécrire un article", () => {
  it("écrit à la main, il part à SINA au lieu d'être refusé ; écrit par elle, elle le réécrit", async () => {
    const { articles } = await (await blog.GET(new Request("http://localhost/x"), ctx())).json() as { articles: { reecrivable: boolean }[] };
    expect(articles).toHaveLength(1);
    expect(articles[0].reecrivable).toBe(false);
    const { blogIdFor } = await import("@/lib/seo-v2/blog");
    expect(E.articleView({ ...E.listArticles(pid)[0], id: blogIdFor("article-1") }).reecrivable).toBe(true);
    const ecran = readFileSync("src/components/studio/tab-blog.tsx", "utf8");
    const boite = ecran.slice(ecran.indexOf("{a.reecrivable"), ecran.indexOf("{a.reecrivable") + 900);
    expect(boite.indexOf("onClick={rewrite}")).toBeGreaterThan(0);
    expect(boite.indexOf("onClick={parSina}")).toBeGreaterThan(boite.indexOf("onClick={rewrite}"));
  });
});
