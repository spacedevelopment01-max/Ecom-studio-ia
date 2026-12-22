import { describe, expect, it, vi } from "vitest";
import type { User } from "@/lib/auth";

let moi: User | null = null;
vi.mock("@/lib/auth", async (vrai) => ({ ...(await vrai<typeof import("@/lib/auth")>()), requireUser: async () => moi, currentUser: async () => moi }));

// Liste importée et exportée, dix prix d'un coup (22 décembre 2026) ; l'ancien prix encore écrit ailleurs : `partout.test.ts`. Rien n'appelle l'IA.
describe("catalogue : liste, prix groupés", async () => {
  const { account, project } = await import("./conversation209-fixtures");
  const { id, now, one, run } = await import("@/lib/db");
  const { archiveProduct, createProduct, getProduct, listProducts, moveProduct } = await import("@/lib/products/catalog");
  const { changerLesPrix, essayerListe, exporterListe, lireTableau, rentrerListe } = await import("@/lib/products/liste");
  const { aCorriger } = await import("@/lib/syna-agent/partout");
  const { loadProject, saveProduct, saveServices } = await import("@/lib/projects");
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

  it("une hausse groupée : l'ancien prix resté dans une publication est proposé une seule fois, même quand les tailles suivent", async () => {
    const pid = await depart(), p = sac(pid), x = id();
    changerLesPrix(pid, [{ id: p.id, version: p.version, prix: 4900, variantes: [{ id: p.variants[0].id, prix: 4900 }] }]);
    run("INSERT INTO posts(engine,id,project_id,network,format,status,title,caption,created_at,updated_at) VALUES('v2',?,?,'instagram','image','draft','Le sac','Le Sac Nord est à 49 €.',?,?)", x, pid, now(), now());
    changerLesPrix(pid, [{ id: p.id, version: getProduct(pid, p.id).version, prix: 5500 }]);
    const reste = aCorriger(pid);
    expect(reste).toHaveLength(1);
    expect(reste[0].endroits.map((e) => [e.module, e.sur])).toEqual([["publications", true]]);
  });

  const publication = (pid: string, caption: string, status: string) => { const x = id(); run("INSERT INTO posts(engine,id,project_id,network,format,status,title,caption,created_at,updated_at) VALUES('v2',?,?,'instagram','image',?,?,?,?,?)", x, pid, status, "Le sac", caption, now(), now()); return x; };

  it("plusieurs prix changés d'un coup : chaque ancien prix encore écrit ailleurs est proposé à la correction", async () => {
    const pid = await depart(), l = [["Sac Nord", 4900], ["Lampe Aube", 8000]].map(([title, price]) => createProduct(pid, { title: String(title), price: Number(price) }));
    publication(pid, "Le Sac Nord est à 49 €.", "draft"); publication(pid, "La Lampe Aube est à 80 €.", "draft");
    changerLesPrix(pid, l.map((p) => ({ id: p.id, version: p.version, prix: p.data.price! + 600 })));
    const vus = aCorriger(pid);
    expect(vus.flatMap((x) => x.endroits.map((e) => e.extraits[0].apres)).sort()).toEqual(["La Lampe Aube est à 86 €.", "Le Sac Nord est à 55 €."]);
    // Rien n'est changé tant que le client n'a rien dit.
    expect(one<{ n: number }>("SELECT COUNT(*) n FROM posts WHERE project_id=? AND caption LIKE '%49 €%'", pid)!.n).toBe(1);
  });

  it("trente prix changés d'un coup : le seul encore écrit ailleurs est proposé, et la recherche reste rapide", async () => {
    const pid = await depart(), l = Array.from({ length: 30 }, (_, i) => createProduct(pid, { title: `Objet ${String.fromCharCode(65 + (i % 26))}${i}`, price: 1000 + i * 100 }));
    publication(pid, `${l[0].data.title} est à 10 €.`, "draft");
    changerLesPrix(pid, l.map((p) => ({ id: p.id, version: p.version, prix: p.data.price! + 50 })));
    const debut = Date.now(), vus = aCorriger(pid);
    expect(vus.flatMap((x) => x.endroits.filter((e) => e.sur).map((e) => e.extraits[0].apres))).toEqual([`${l[0].data.title} est à 10,50 €.`]);
    expect(Date.now() - debut).toBeLessThan(4000);
  });

  it("téléphone et courriel changés dans « Activité » : l'ancien numéro écrit dans une publication est proposé ; une publication d'ancien format, jamais", async () => {
    const pid = await depart(), avant = loadProject(pid).services;
    saveServices(pid, { ...avant, phone: "06 11 22 33 44", email: "ancien@exemple.fr" });
    publication(pid, "Une panne ? Appelez le 06 11 22 33 44.", "draft");
    run("INSERT INTO posts(engine,id,project_id,network,format,status,title,caption,created_at,updated_at) VALUES('v1',?,?,'instagram','image','draft','','Ancien format : 06 11 22 33 44',?,?)", id(), pid, now(), now());
    expect(aCorriger(pid)).toEqual([]);
    saveServices(pid, { ...loadProject(pid).services, phone: "06 55 66 77 88" });
    const vus = aCorriger(pid);
    expect(vus.flatMap((x) => x.endroits.flatMap((e) => e.extraits.map((y) => y.apres)))).toEqual(["Une panne ? Appelez le 06 55 66 77 88."]);
  });
});
