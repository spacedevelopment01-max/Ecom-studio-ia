import { describe, expect, it, vi } from "vitest";
import type { CustomTheme } from "@/lib/syna-agent/custom-theme/theme";
import type { User } from "@/lib/auth";

let moi: User | null = null;
vi.mock("@/lib/auth", async (vrai) => ({ ...(await vrai<typeof import("@/lib/auth")>()), requireUser: async () => moi, currentUser: async () => moi }));

// Liste importée et exportée, dix prix d'un coup, « corriger partout » (22 décembre 2026). Rien n'appelle l'IA.
describe("catalogue : liste, prix groupés, corriger partout", async () => {
  const { account, project } = await import("./conversation209-fixtures");
  const { id, now, one, run } = await import("@/lib/db");
  const { archiveProduct, createProduct, getProduct, listProducts, moveProduct } = await import("@/lib/products/catalog");
  const { changerLesPrix, essayerListe, exporterListe, lireTableau, rentrerListe } = await import("@/lib/products/liste");
  const { corrigerPartout, ouEstLAncien } = await import("@/lib/corriger-partout");
  const { loadProject, saveProduct } = await import("@/lib/projects");
  const TH = await import("@/lib/syna-agent/custom-theme/theme");
  const route = await import("@/app/api/projects/[id]/products/route");
  const depart = async (genre: "products" | "services" = "products") => { moi = await account(); return project(moi, genre) as string; };
  const sac = (pid: string) => createProduct(pid, { title: "Sac Nord", price: 4900, description_html: "<p>Toile épaisse; doublée</p>", options: [{ name: "Couleur", values: ["Sable", "Nuit"] }], variants: [{ options: ["Sable"], stock: 4, sku: "SN-1" }, { options: ["Nuit"], stock: 2, sku: "SN-2", price: 5200 }] });
  const patch = async (pid: string, b: object) => { const r = await route.PATCH(new Request("http://x/", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }), { params: Promise.resolve({ id: pid }) } as never); return { status: r.status, d: await r.json() }; };

  it("changer le prix d'un produit : la taille au même prix suit, celle qui a son propre prix ne bouge pas", async () => {
    const pid = await depart(), a = sac(pid);
    changerLesPrix(pid, [{ id: a.id, version: a.version, prix: 4900, variantes: [{ id: a.variants[0].id, prix: 4900 }] }]);
    expect(getProduct(pid, a.id).variants.map((v) => v.price)).toEqual([4900, 5200]);
    changerLesPrix(pid, [{ id: a.id, version: getProduct(pid, a.id).version, prix: 5900 }]);
    expect(getProduct(pid, a.id).variants.map((v) => v.price ?? 5900)).toEqual([5900, 5200]);
  });

  it("sortie puis rentrée telle quelle, la liste ne change rien", async () => {
    const pid = await depart(), a = sac(pid);
    createProduct(pid, { title: "=Somme", price: 900 });
    const csv = exporterListe(pid);
    expect(csv).toContain("'=Somme");
    expect(csv).not.toContain("<p>");
    expect(essayerListe(pid, csv)).toEqual({ changements: [], inchanges: 2, refus: [] });
    expect(rentrerListe(pid, csv)).toMatchObject({ crees: 0, modifies: 0 });
    expect(getProduct(pid, a.id).version).toBe(a.version);
  });

  it("un prix, un stock et un nouveau produit : dits avant, puis enregistrés ; une ligne illisible est refusée seule", async () => {
    const pid = await depart(), a = sac(pid), b = createProduct(pid, { title: "Trousse", price: 1500 });
    const liste = `Nom;Prix;Stock\nTrousse;18,50 €;12\nCeinture;29;\nSac Nord;abc;`;
    const e = essayerListe(pid, liste);
    expect(e.changements.map((c) => [c.titre, c.genre])).toEqual([["Trousse", "modifie"], ["Ceinture", "nouveau"]]);
    expect(e.changements[0].details.join()).toContain("18,50");
    expect(e.refus[0].ligne).toBe(4);
    expect(getProduct(pid, b.id).data.price).toBe(1500);
    expect(rentrerListe(pid, liste)).toMatchObject({ crees: 1, modifies: 1 });
    expect(getProduct(pid, b.id)).toMatchObject({ data: { price: 1850 }, variants: [{ stock: 12 }] });
    expect(getProduct(pid, a.id).data.price).toBe(4900);
    expect(listProducts(pid)).toHaveLength(3);
  });

  it("lit une liste sortie de Shopify, guillemets et retours à la ligne compris", async () => {
    const pid = await depart();
    const csv = `Handle,Title,Body (HTML),Option1 Name,Option1 Value,Variant SKU,Variant Inventory Qty,Variant Price\nbougie,"Bougie ""Soir""","<p>Cire,\nmèche</p>",Taille,Petite,B-1,3,12.00\nbougie,,,,Grande,B-2,1,19.00\n`;
    expect(lireTableau(csv)).toHaveLength(3);
    const e = essayerListe(pid, csv);
    expect(e.refus).toEqual([]);
    rentrerListe(pid, csv);
    const p = listProducts(pid)[0];
    expect(p.data).toMatchObject({ title: 'Bougie "Soir"', price: 1200 });
    expect(p.variants.map((v) => [v.options[0], v.price ?? p.data.price, v.stock])).toEqual([["Petite", 1200, 3], ["Grande", 1900, 1]]);
  });

  it("plusieurs prix d'un coup : tous, ou aucun si une fiche a changé entre-temps", async () => {
    const pid = await depart(), l = [1, 2, 3].map((n) => createProduct(pid, { title: `Objet ${n}`, price: n * 1000 }));
    expect(() => changerLesPrix(pid, [{ id: l[0].id, version: l[0].version, prix: 1100 }, { id: l[1].id, version: 99, prix: 2200 }])).toThrow();
    expect(getProduct(pid, l[0].id).data.price).toBe(1000);
    expect(changerLesPrix(pid, l.map((p) => ({ id: p.id, version: p.version, prix: p.data.price! + 100 })))).toHaveLength(3);
    expect(listProducts(pid).map((p) => p.data.price)).toEqual([1100, 2100, 3100]);
  });

  it("l'ordre : un geste, un cran visible, même avec un produit archivé au milieu", async () => {
    const pid = await depart(), [a, b, c] = ["A1", "B1", "C1"].map((title) => createProduct(pid, { title, price: 100 }));
    archiveProduct(pid, b.id);
    moveProduct(pid, c.id, "up");
    expect(listProducts(pid).map((p) => p.data.title)).toEqual(["C1", "A1"]);
    void a;
  });

  it("une seule saisie : le nom et le prix de la fiche deviennent ceux que SINA connaît", async () => {
    const pid = await depart(), p = createProduct(pid, { title: "Lampe Aube", price: 8000 });
    saveProduct(pid, { ...loadProject(pid).product, name: "Lampe Aube", price: { ...loadProject(pid).product.price, amount: 8000 } });
    changerLesPrix(pid, [{ id: p.id, version: p.version, prix: 8500 }]);
    expect(loadProject(pid).product.price).toMatchObject({ amount: 8500, status: "confirmed" });
  });

  it("archives, preuve du prix barré et fabricant repris partout, par l'écran", async () => {
    const pid = await depart(), a = sac(pid), b = createProduct(pid, { title: "Trousse", price: 1500 });
    const securite = { fabricant: "Atelier Sud", adresse: "1 rue A", courriel: "a@b.test", responsableUE: "", reference: "R1", avertissements: "" };
    let r = await patch(pid, { id: a.id, version: a.version, product: { compareAt: 6000, securite }, plusBas30: 5500, securitePartout: true });
    expect(r.d.error ?? "").toBe("");
    expect(r.status).toBe(200);
    const vue = (x: string) => r.d.products.find((p: { id: string }) => p.id === x);
    expect(vue(a.id).barre).toMatchObject({ prouve: true, plusBas: 5500 });
    expect(vue(b.id).data.securite).toMatchObject({ fabricant: "Atelier Sud", reference: "" });
    // « Mettre en vente » ne dit que l'état : le reste de la fiche ne bouge pas.
    r = await patch(pid, { id: a.id, version: vue(a.id).version, product: { status: "draft" } });
    expect(vue(a.id)).toMatchObject({ status: "draft", data: { title: "Sac Nord", price: 4900, compareAt: 6000 }, variants: [{ stock: 4 }, { stock: 2, price: 5200 }] });
    await patch(pid, { id: b.id, archive: true });
    expect(listProducts(pid)).toHaveLength(1);
    r = await patch(pid, { id: b.id, archive: false });
    expect(vue(b.id).status).toBe("draft");
  });

  const site = (pid: string, ...parties: string[]) => TH.saveCustomTheme(pid, { version: 1, family: "classique", style: "x", header: null, footer: null, search: null, pages: [{ key: "home", label: "Accueil", sections: parties.map((html, i) => ({ uid: `s000000${i}a`, id: "tn-bande", html: `<section class="tn-bande">${html}</section>` })) }] } as unknown as CustomTheme);
  const texteDuSite = (pid: string) => TH.allSections(TH.loadCustomTheme(pid)!).map((x) => x.s.html).join("\n");
  const publication = (pid: string, caption: string, status: string) => { const x = id(); run("INSERT INTO posts(id,project_id,network,format,status,title,caption,created_at,updated_at) VALUES(?,?,'instagram','image',?,?,?,?,?)", x, pid, status, "Le sac", caption, now(), now()); return x; };
  const article = (pid: string, body: string, status = "draft") => { const x = id(); run("INSERT INTO blog_articles(id,project_id,user_id,title,body_html,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)", x, pid, moi!.id, "Bien choisir", body, status, now(), now()); return x; };

  it("un prix changé : la liste d'abord, seul ce qui est coché change, une publication partie n'est jamais réécrite", async () => {
    const pid = await depart(), p = createProduct(pid, { title: "Sac Nord", price: 4900 });
    site(pid, `<p>Le Sac Nord à 49 €</p><a href="/49">49 € le Sac Nord</a>`);
    const prevue = publication(pid, "Le Sac Nord est à 49 €.", "draft"), partie = publication(pid, "Sac Nord, 49 €", "published"), blog = article(pid, "<p>Le Sac Nord coûte 49 €.</p>");
    changerLesPrix(pid, [{ id: p.id, version: p.version, prix: 5500 }]);
    const c = { genre: "prix" as const, productId: p.id, avant: 4900 }, ou = ouEstLAncien(pid, c);
    expect(ou.map((e) => [e.zone, e.possible, e.sur]).sort()).toEqual([["blog", true, true], ["publications", false, true], ["publications", true, true], ["site", true, true]]);
    expect(texteDuSite(pid)).toContain("49 €");
    const r = await corrigerPartout(pid, moi!.id, c, ou.filter((e) => e.id !== blog).map((e) => e.cle));
    expect(r.rates).toEqual([]);
    expect(texteDuSite(pid)).toContain("Sac Nord à 55 €");
    expect(texteDuSite(pid)).toContain('href="/49"');
    expect(one<{ caption: string }>("SELECT caption FROM posts WHERE id=?", prevue)!.caption).toBe("Le Sac Nord est à 55 €.");
    expect(one<{ caption: string }>("SELECT caption FROM posts WHERE id=?", partie)!.caption).toBe("Sac Nord, 49 €");
    expect(one<{ body_html: string }>("SELECT body_html FROM blog_articles WHERE id=?", blog)!.body_html).toContain("49 €");
  });

  it("deux produits au même prix : l'autre garde le sien", async () => {
    const pid = await depart(), p = createProduct(pid, { title: "Sac Nord", price: 4900 });
    createProduct(pid, { title: "Lampe Aube", price: 4900 });
    site(pid, "<p>Sac Nord, 49 €</p>", "<p>Lampe Aube, 49 €</p>");
    changerLesPrix(pid, [{ id: p.id, version: p.version, prix: 5500 }]);
    const c = { genre: "prix" as const, productId: p.id, avant: 4900 }, ou = ouEstLAncien(pid, c);
    expect(ou[0].sur).toBe(false);
    await corrigerPartout(pid, moi!.id, c, ou.map((e) => e.cle));
    expect(texteDuSite(pid)).toContain("Sac Nord, 55 €");
    expect(texteDuSite(pid)).toContain("Lampe Aube, 49 €");
  });

  it("un téléphone : retrouvé quels que soient ses espaces, et le lien d'appel suit", async () => {
    const pid = await depart("services");
    site(pid, `<a href="tel:0611223344">06.11.22.33.44</a>`);
    const c = { genre: "texte" as const, avant: "06 11 22 33 44", apres: "07 55 44 33 22" };
    await corrigerPartout(pid, moi!.id, c, ouEstLAncien(pid, c).map((e) => e.cle));
    expect(texteDuSite(pid)).toContain(`<a href="tel:0755443322">07 55 44 33 22</a>`);
    expect(ouEstLAncien(pid, c)).toEqual([]);
  });

  it("le prix d'une prestation : coché d'office seulement là où l'on parle d'elle", async () => {
    const pid = await depart("services");
    publication(pid, "La pose est à 90 €", "draft"); publication(pid, "Le conseil est à 90 €", "draft");
    const ou = ouEstLAncien(pid, { genre: "texte", avant: "90 €", apres: "95 €", autour: "Pose" });
    expect(ou.map((e) => e.sur).sort()).toEqual([false, true]);
  });
});
