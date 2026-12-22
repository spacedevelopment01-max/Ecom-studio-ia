/** Le blog du client, de bout en bout et sans IA : écrire soi-même, voir l'article sur son site, le retirer. */
import { beforeAll, describe, expect, it } from "vitest";
import { compileTheme } from "@/lib/theme/compile";
import { renderPage } from "@/lib/theme/render";
import { sampleSpec, serviceSpec } from "./fixtures";

describe("les articles du client sur son site", () => {
  let pid = "", uid = "", A: typeof import("@/lib/contenus/articles"), run: typeof import("@/lib/db").run;
  const lire = async (spec: any, chemin: string) => renderPage({ spec, base: "/p", files: compileTheme(spec), cart: [] }, chemin, new URLSearchParams());
  const article = (id: string, slug: string, status: string) => run("INSERT INTO blog_articles (id, project_id, user_id, title, slug, excerpt, body_html, tags, language, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,'[]','fr',?,?,?)", id, pid, uid, `Titre ${slug}`, slug, "Un extrait.", "<p>Le texte de l'article, écrit par le client.</p>", status, Date.now(), Date.now());
  beforeAll(async () => {
    const { account, project } = await import("./conversation209-fixtures");
    ({ run } = await import("@/lib/db")); A = await import("@/lib/contenus/articles");
    const u = await account(); uid = u.id; pid = await project(u);
  });
  it("sans article, le site ne change pas", () => { const s = serviceSpec("atelier"); expect(A.withArticles(s, pid)).toBe(s); });
  for (const [nom, faire] of [["services", () => serviceSpec("atelier")], ["boutique", () => sampleSpec("atelier", "multi")]] as const) it(`${nom} : l'article prêt se lit, le brouillon jamais, le menu y mène`, async () => {
    if (nom === "services") { article("a-pret", "article-pret", "ready"); article("a-brouillon", "article-brouillon", "draft"); }
    const spec = A.withArticles(faire(), pid);
    const liste = await lire(spec, "/blogs/journal"), un = await lire(spec, "/blogs/journal/article-pret");
    expect(liste.html).toContain("Titre article-pret"); expect(liste.html).not.toContain("Titre article-brouillon");
    expect(un.status).toBe(200); expect(un.html).toContain("Le texte de l'article, écrit par le client."); expect(un.html).toMatch(/<title>\s*Titre article-pret/);
    expect((await lire(spec, "/blogs/journal/article-brouillon")).status).toBe(404);
    expect((await lire(spec, "/")).html).toContain("/p/blogs/journal");
    expect((await lire(A.withArticles(faire(), pid, { brouillon: "article-brouillon" }), "/blogs/journal/article-brouillon")).status).toBe(200);
  });
  it("le site publié contient la page du journal et de l'article", async () => {
    const { renderSite } = await import("@/lib/sites/publish");
    const r = await renderSite(A.withArticles(serviceSpec("atelier"), pid), "https://essai.test");
    expect([...r.pages.keys()]).toEqual(expect.arrayContaining(["/blogs/journal", "/blogs/journal/article-pret"]));
  });
  it("une boutique aussi montre un article écrit soi-même sur l'aperçu de son site, sans annoncer une mise en ligne", async () => {
    const fs = await import("node:fs"), route = fs.readFileSync("src/app/api/projects/[id]/blog/[aid]/site/route.ts", "utf8"), ecran = fs.readFileSync("src/components/studio/tab-blog.tsx", "utf8");
    expect(route).toContain("const live = boutique ? null : livePublication(p.id)");
    expect(route).toContain("if (boutique && a.published_url)");
    expect(ecran).toContain("Montrer sur l'aperçu de mon site");
    expect(ecran).toContain("Pour vos visiteurs, l'article part avec Shopify");
  });
});
