/**
 * UNE BOUTIQUE SHOPIFY SE RELIE UNE SEULE FOIS (23 décembre 2026, engagement 2) : reliée dans Connexions, elle reçoit aussi les produits, sans
 * seconde clé ; un produit créé est mis sur la boutique en ligne, ou le client sait quel geste il reste. Shopify est simulé, clients inventés.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
let faux: (url: string, init: any) => Promise<Response>;
vi.mock("@/lib/products/connectors/transport", async (vrai) => ({ ...(await vrai<object>()), storeFetch: () => (url: string, init: any) => faux(url, init) }));
import { all, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { DROITS_SHOPIFY, relierAppShopify, shopifyAppDeps } from "@/lib/integrations/shopify-app";
import { createProduct } from "@/lib/products/catalog";
import { connectorOf, disconnectStore, listStores, syncStore } from "@/lib/products/sync";
import { account, project } from "./conversation209-fixtures";

const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn()), DROITS = DROITS_SHOPIFY.map((d) => d.droit).join(",");
let user: any, pid = "", appels: { jeton: string; q: string; variables: any }[] = [], canaux: "tout" | "refuse" | "aucun" = "tout";
const relier = (projet: string, shop: string, scope = DROITS) => { shopifyAppDeps.fetch = (async () => new Response(JSON.stringify({ access_token: `jeton-de-${shop.split(".")[0]}`, scope, expires_in: 86399 }))) as never; return relierAppShopify(user.id, projet, { shop, clientId: "a", clientSecret: "b" }); };
beforeEach(async () => {
  user = await account(); pid = project(user) as string; appels = []; canaux = "tout";
  faux = async (_url, init) => {
    const { query: q, variables } = JSON.parse(init.body); appels.push({ jeton: init.headers["X-Shopify-Access-Token"], q, variables });
    if (/publications\(/.test(q)) return canaux === "refuse" ? new Response(JSON.stringify({ errors: [{ message: "Access denied" }] })) : new Response(JSON.stringify({ data: { publications: { nodes: canaux === "aucun" ? [] : [{ id: "pub-caisse", name: "Point of Sale" }, { id: "pub-ligne", name: "Online Store" }] } } }));
    if (/publishablePublish/.test(q)) return new Response(JSON.stringify({ data: { publishablePublish: { userErrors: [] } } }));
    if (/locations/.test(q)) return new Response(JSON.stringify({ data: { locations: { nodes: [{ id: "loc" }] } } }));
    if (/productSet/.test(q)) return new Response(JSON.stringify({ data: { productSet: { userErrors: [], product: { id: "gid://shopify/Product/9", variants: { nodes: [{ id: "gid://shopify/ProductVariant/1", selectedOptions: [{ name: "Title", value: "Default Title" }] }] } } } } }));
    if (/products\(/.test(q)) return new Response(JSON.stringify({ data: { products: { pageInfo: { hasNextPage: false }, nodes: [] } } }));
    return new Response(JSON.stringify({ data: { product: null, productByHandle: null, productVariants: { nodes: [] } } }));
  };
});
afterEach(() => { delete shopifyAppDeps.fetch; });
const produit = () => createProduct(pid, { title: "Bougie Lueur", price: 2900, status: "active" } as never);

describe("une seule liaison", () => {
  it("reliée dans Connexions, elle est là pour les produits, une seule fois, sans que son jeton soit recopié ; débranchée là-bas, elle part", async () => {
    expect(listStores(pid)).toEqual([]);
    const { connectionId } = await relier(pid, "Lueur-Bougies.myshopify.com".toLowerCase());
    for (let i = 0; i < 3; i++) expect(listStores(pid)).toMatchObject([{ platform: "shopify", store: "lueur-bougies.myshopify.com", parConnexion: true, linked: 0 }]);
    const [s] = listStores(pid);
    expect(JSON.stringify(all("SELECT * FROM platform_stores WHERE project_id=?", pid))).not.toContain("jeton-de");
    await fr(async () => expect(() => disconnectStore(pid, s.id)).toThrow("c'est là qu'elle se retire"));
    // Un autre de ses projets ne prend pas la boutique de celui-ci.
    run("INSERT INTO projects(id,user_id,name,settings_json,business_type,created_at,updated_at) VALUES(?,?,'Autre','{}','products',1,1)", `autre-${pid}`, user.id);
    expect(listStores(`autre-${pid}`)).toEqual([]);
    run("UPDATE connections SET status='revoked' WHERE id=?", connectionId);
    expect(listStores(pid)).toEqual([]);
  });
  it("sans le droit d'écrire les produits, elle n'est pas proposée pour eux ; une clé déjà donnée pour la même boutique reste la sienne", async () => {
    await relier(pid, "lecture.myshopify.com", "read_orders,write_themes");
    expect(listStores(pid)).toEqual([]);
    const { connectStore } = await import("@/lib/products/sync");
    await connectStore(pid, user.id, { platform: "shopify", url: "lueur.myshopify.com", token: "cle-a-lui" });
    await relier(pid, "lueur.myshopify.com");
    expect(listStores(pid).map((x) => [x.store, x.parConnexion ?? false])).toEqual([["lueur.myshopify.com", false]]);
  });
  it("le produit part avec un jeton frais, et se met sur la boutique en ligne", async () => {
    await relier(pid, "lueur.myshopify.com"); const x = produit(), [s] = listStores(pid);
    const r = await fr(() => syncStore(pid, s.id, { productIds: [x.id] }));
    expect(r.lines).toMatchObject([{ action: "created", title: "Bougie Lueur", warnings: [] }]);
    expect(new Set(appels.map((a) => a.jeton))).toEqual(new Set(["jeton-de-lueur"]));
    expect(appels.find((a) => /publishablePublish/.test(a.q))!.variables).toEqual({ id: "gid://shopify/Product/9", input: [{ publicationId: "pub-ligne" }] });
    expect(listStores(pid)[0]).toMatchObject({ linked: 1, lastSyncAt: expect.any(Number) });
    // Périmé, le jeton est redemandé avant l'envoi.
    run("UPDATE connections SET expires_at=1 WHERE user_id=?", user.id);
    shopifyAppDeps.fetch = (async () => new Response(JSON.stringify({ access_token: "jeton-neuf", scope: DROITS, expires_in: 86399 }))) as never;
    appels = []; await (await connectorOf(pid, s.id)).get("gid://shopify/Product/9");
    expect(appels[0].jeton).toBe("jeton-neuf");
  });
  it("s'il ne peut pas se montrer, c'est dit, avec le geste qui le règle", async () => {
    await relier(pid, "lueur.myshopify.com"); const [s] = listStores(pid);
    for (const c of ["refuse", "aucun"] as const) {
      canaux = c; const x = createProduct(pid, { title: `Bougie ${c}`, price: 2900, status: "active" } as never), r = await fr(() => syncStore(pid, s.id, { productIds: [x.id] }));
      expect(r.lines[0].warnings, c).toEqual(["Créé dans Shopify, mais pas encore visible dans la boutique : dans Shopify, sur sa fiche, il reste à cocher « Boutique en ligne » dans Publication."]);
    }
  });
});
