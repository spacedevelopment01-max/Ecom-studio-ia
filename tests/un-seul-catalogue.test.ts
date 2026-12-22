/**
 * UN SEUL CATALOGUE (22 décembre 2026) : ce que le client écrit dans « Catalogue » est ce que lisent ses publications, ses
 * articles, ses publicités et sa stratégie. L'ancienne liste ne sert plus qu'à ce qui n'a pas encore de fiche.
 */
import { beforeEach, expect, it, vi } from "vitest";
const session = vi.hoisted(() => ({ user: null as any }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<any>()), currentUser: async () => session.user, requireUser: async () => session.user }));
import { account, project } from "./conversation209-fixtures";
import { one } from "@/lib/db";
import { loadProject, saveCatalog, saveProduct } from "@/lib/projects";
import { archiveProduct, createProduct, getProduct, listProducts, updateProduct } from "@/lib/products/catalog";
import { inputDigest, inputDigestV1, sameStrategyInputs } from "@/lib/marketing-strategy/proposals";
import { brainIssues } from "@/lib/social-v2/brain-check";
import { offerItems } from "@/lib/social-v2/planner";
import { produitsCites } from "@/lib/social-v2/soi-meme";
import { subjectOptions } from "@/lib/creative-subject";
import { plannedPages } from "@/lib/seo-v2/pages";
import { PATCH } from "@/app/api/projects/[id]/catalog/route";
import type { CatalogItem } from "@/lib/project-types";

const ancien = (key: string, name: string, price: number): CatalogItem => ({ key, name, category: "Bougies", price, compareAt: null, description: `${name}, coulée à la main.`, features: ["Mèche en coton"], originalAssetId: null });
async function depart() {
  const u = await account(), pid = project(u) as string;
  session.user = u;
  saveProduct(pid, { ...loadProject(pid).product, name: "Coffret découverte", price: { amount: 4900, currency: "EUR", status: "confirmed" } });
  saveCatalog(pid, [ancien("figue", "Bougie figue", 2400), ancien("cedre", "Bougie cèdre", 2600)]);
  return pid;
}
let pid = "";
beforeEach(async () => { pid = await depart(); });
const noms = () => loadProject(pid).catalog.map((c) => c.name);

it("sans fiche, l'ancienne liste ; avec des fiches, les vraies, à leur prix d'aujourd'hui, sans rien perdre de ce qui n'en a pas", () => {
  expect(noms()).toEqual(["Bougie figue", "Bougie cèdre"]);
  const figue = createProduct(pid, { title: "Bougie figue mûre", price: 2900, categories: ["Automne"], description_html: "<p>Un soir de septembre.</p>", contentTarget: "product:catalog:figue" } as never);
  const p = loadProject(pid);
  expect(p.catalog[0]).toMatchObject({ key: "figue", name: "Bougie figue mûre", price: 2900, category: "Automne", description: "Un soir de septembre.", features: ["Mèche en coton"] });
  expect(p.catalog[0].contentAliases).toEqual(["Bougie figue", "Bougie figue mûre"]);
  expect(noms()).toEqual(["Bougie figue mûre", "Bougie cèdre"]);
  const neuf = createProduct(pid, { title: "Bougie fleur de sel", price: 3100 });
  expect(loadProject(pid).catalog.find((c) => c.key === neuf.id)).toMatchObject({ price: 3100 });
  updateProduct(pid, neuf.id, { price: 3300 });
  expect(loadProject(pid).catalog.find((c) => c.key === neuf.id)?.price).toBe(3300);
  // Un brouillon ou un produit retiré ne se vend plus dans aucun texte.
  updateProduct(pid, neuf.id, { status: "draft" }); archiveProduct(pid, figue.id);
  expect(noms()).toEqual(["Bougie cèdre"]);
});

it("le produit principal garde sa place à part, et tourne avec les autres dans ses publications ; ses pages prévues suivent", () => {
  createProduct(pid, { title: "Coffret découverte", price: 4900 }); const sel = createProduct(pid, { title: "Bougie fleur de sel", price: 3100 });
  const p = loadProject(pid);
  expect(p.principalAuCatalogue).toBe(true);
  expect(p.catalog.map((c) => c.name)).toEqual(["Bougie fleur de sel", "Bougie figue", "Bougie cèdre"]);
  expect(offerItems(p, { offerName: "Coffret découverte", facts: [], services: [] } as never).map((x) => x.key)).toEqual(["offer", sel.id, "figue", "cedre"]);
  expect(subjectOptions(p).map((x) => x.name)).toEqual(["Coffret découverte", "Bougie fleur de sel", "Bougie figue", "Bougie cèdre"]);
  expect(plannedPages(p).filter((x) => x.kind === "product").map((x) => x.title)).toEqual(["Coffret découverte", "Bougie fleur de sel", "Bougie figue", "Bougie cèdre"]);
});

it("un prix changé ou un produit retiré se voit dans la publication qui en parle, le produit principal compris", () => {
  const sel = createProduct(pid, { title: "Bougie fleur de sel", price: 3100 }), principal = createProduct(pid, { title: "Coffret découverte", price: 4900 });
  const items = produitsCites(loadProject(pid), "Le coffret découverte et la bougie fleur de sel, réunis.");
  expect(items.map((x) => [x.key, x.price])).toEqual([["offer", 4900], [sel.id, 3100]]);
  const brief = JSON.stringify({ items });
  expect(brainIssues(loadProject(pid), brief)).toEqual({ removed: [], priceChanged: [] });
  updateProduct(pid, principal.id, { price: 5200 }); updateProduct(pid, sel.id, { price: 3300 });
  expect(brainIssues(loadProject(pid), brief).priceChanged).toEqual(["Coffret découverte", "Bougie fleur de sel"]);
  archiveProduct(pid, sel.id);
  expect(brainIssues(loadProject(pid), brief).removed).toEqual(["Bougie fleur de sel"]);
});

it("ajouter une fiche ne périme aucun angle, ni d'aujourd'hui ni d'avant", () => {
  const v1 = inputDigestV1(loadProject(pid)), v2 = inputDigest(loadProject(pid));
  createProduct(pid, { title: "Bougie fleur de sel", price: 3100 });
  expect(sameStrategyInputs(v1, loadProject(pid))).toBe(true);
  expect(sameStrategyInputs(v2, loadProject(pid))).toBe(true);
});

it("changé depuis l'ancien panneau, un produit qui a sa fiche change dans sa fiche ; retiré, il est archivé", async () => {
  const f = createProduct(pid, { title: "Bougie figue", price: 2400, contentTarget: "product:catalog:figue" } as never);
  const envoyer = (b: object) => PATCH(new Request(`http://localhost/api/projects/${pid}/catalog`, { method: "PATCH", headers: { "content-type": "application/json", origin: "http://localhost" }, body: JSON.stringify(b) }), { params: Promise.resolve({ id: pid }) } as never);
  const r = await envoyer({ item: { key: "figue", price: 2700, description: "Un soir de septembre." } });
  expect(r.status, await r.clone().text()).toBe(200);
  expect(getProduct(pid, f.id).data).toMatchObject({ price: 2700, description_html: "<p>Un soir de septembre.</p>" });
  expect(one<{ n: number }>("SELECT COUNT(*) n FROM syna_price_changes WHERE project_id=? AND product_id=?", pid, f.id)!.n).toBe(1);
  await envoyer({ remove: "figue" });
  expect(listProducts(pid).some((x) => x.id === f.id)).toBe(false);
});
