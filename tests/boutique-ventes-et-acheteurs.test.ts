/**
 * SA BOUTIQUE RELIÉE (23 décembre 2026, engagements 10 et 11) : une seule liste de droits Shopify pour l'écran, la liaison directe et le contrôle ;
 * ce qui s'est vendu, lu avec les commandes, dans sa journée, son point du mois et pour SINA ; la vraie raison quand un chiffre manque ; ses
 * acheteurs rangés dans son carnet, jamais dans celui d'un autre projet. Aucun appel réel : les boutiques sont jouées.
 */
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { account, project } from "./conversation209-fixtures";
import { id, now, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { DROITS_A_COLLER, DROITS_LIAISON_DIRECTE, DROITS_SHOPIFY } from "@/lib/integrations/droits-shopify";
import * as A from "@/lib/integrations/shopify-app";
import { boutiqueDuProjet } from "@/lib/integrations/boutique-du-projet";
import * as V from "@/lib/integrations/ventes";
import { loadProject } from "@/lib/projects";
import { encrypt } from "@/lib/secrets";
import { authorizeUrl, PROVIDER_INFO } from "@/lib/social/oauth";
import { capabilitiesOf } from "@/lib/social/publish";
import { acheteursDeps, etatDesAcheteurs, lireLesAcheteurs, lireLesAcheteursDeTous } from "@/lib/suivi/acheteurs";
import * as C from "@/lib/suivi/carnet";
import { mesuresDeps, mesuresDuProjet } from "@/lib/suivi/mesures";
import { getTool } from "@/lib/syna-agent/registry";
import { journeePrete, nombresInventes, troisLignes } from "@/lib/syna-agent/rendez-vous";
import { threadFor } from "@/lib/syna-agent/thread";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
const JOUR = 86_400_000;
let user: Awaited<ReturnType<typeof account>>, pid = "";
beforeEach(async () => { user = await account(); pid = project(user) as string; });
afterEach(() => { delete A.shopifyAppDeps.fetch; for (const d of [mesuresDeps, acheteursDeps] as Record<string, unknown>[]) for (const k of Object.keys(d)) delete d[k]; });
const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status });
/** Une boutique Shopify reliée, à ce projet ou à aucun. */
const relier = (nom: string, projet: string | null) => { const c = id(); run("INSERT INTO connections(id,user_id,provider,external_id,name,access_token,scopes,meta,status,created_at,updated_at) VALUES(?,?,'shopify',?,?,?,'read_orders,read_all_orders','{}','active',?,?)", c, user.id, `${nom}.myshopify.com`, nom, encrypt("jeton"), now(), now()); if (projet) run("INSERT INTO project_connections(project_id,connection_id) VALUES(?,?)", projet, c); return c; };
const WOO = { url: "https://boutique.test", key: "k", secret: "s" };

describe("une seule liste de droits", () => {
  it("ce que l'écran donne à coller, ce que demande la liaison directe et ce que le code vérifie : la même chose, au mot près", () => {
    const code = DROITS_SHOPIFY.map((d) => d.droit);
    expect(code).toEqual(expect.arrayContaining(["read_orders", "read_all_orders", "read_reports", "write_themes", "write_discounts"]));
    expect(A.DROITS_SHOPIFY).toBe(DROITS_SHOPIFY);
    expect(DROITS_A_COLLER.split(", ")).toEqual(code);
    // La liaison directe garde en plus le droit d'écrire les articles, qu'elle demandait déjà ; elle se passe de celui que Shopify ne donne à
    // l'application du Studio qu'après son accord, et ne le réclame pas au client ensuite.
    expect(DROITS_LIAISON_DIRECTE).toEqual(code.filter((x) => x !== "read_all_orders"));
    expect(PROVIDER_INFO.shopify.scopes).toEqual([...DROITS_LIAISON_DIRECTE, "write_content"]);
    const accordes = DROITS_LIAISON_DIRECTE.join(",");
    expect(capabilitiesOf({ provider: "shopify", scopes: accordes, meta: "{}" }).missing).toEqual([]);
    expect(capabilitiesOf({ provider: "shopify", scopes: accordes, meta: '{"mode":"client_credentials"}' }).missing).toEqual(["read_all_orders"]);
    // En suivant l'écran, il ne lit plus « il manque des droits ».
    expect(A.droitsManquants(DROITS_A_COLLER.split(","))).toEqual([]);
    expect(decodeURIComponent(new URL(authorizeUrl("shopify", { state: "s", challenge: "c" }, "b.myshopify.com")).searchParams.get("scope")!)).toBe([...DROITS_LIAISON_DIRECTE, "write_content"].join(","));
    const ecran = readFileSync("src/components/studio/tab-connexions.tsx", "utf8");
    expect(ecran).toContain("copier(DROITS_A_COLLER)");
    // Sans le droit de lire les commandes, l'écran ne dit pas qu'il les lit.
    expect(ecran).toContain('comptes.some((c) => c.linked && !c.missing.includes("read_orders"))');
    expect(ecran + readFileSync("src/lib/social/oauth.ts", "utf8") + readFileSync("src/lib/integrations/shopify-app.ts", "utf8")).not.toMatch(/"write_themes/);
  });
});

describe("ce qui s'est vendu", () => {
  it("WooCommerce : les produits et leur nombre, avec les mêmes commandes ; dans la journée, les lignes du point et pour SINA", async () => {
    let appels = 0;
    const commandes = [{ total: "40.00", currency: "EUR", line_items: [{ name: "Tapis rose - Grand", parent_name: "Tapis rose", quantity: 2 }, { name: "Brique", quantity: 1 }] }, { total: "20.00", currency: "EUR", line_items: [{ name: "Tapis rose - Petit", parent_name: "Tapis rose", quantity: 1 }] }];
    mesuresDeps.shopify = () => undefined; mesuresDeps.woo = () => WOO; mesuresDeps.fetch = (async () => { appels++; return json(commandes); }) as never;
    const p = loadProject(pid), m = await fr(() => mesuresDuProjet(p, "2026-12-01", "2026-12-31", 0, now()));
    expect(appels).toBe(1);
    expect(m.map((x) => x.cle)).toEqual(["demandes", "commandes", "montant", "vendus", "visites"]);
    expect(m[3]).toMatchObject({ libelle: "ce qui s'est vendu", valeur: 4, texte: "Tapis rose (3), Brique (1)", source: expect.stringContaining("WooCommerce") });
    expect(fr(() => troisLignes(m)).map((l) => l.split(" (com")[0])).toEqual(["commandes : 2", "montant des commandes (EUR) : 60", "ce qui s'est vendu : Tapis rose (3), Brique (1)"]);
    // SINA peut citer le nombre d'un produit : il est compté ; un autre nombre reste refusé.
    expect(nombresInventes("3 tapis roses sont partis ce mois.", m)).toEqual([]);
    expect(nombresInventes("27 tapis roses sont partis ce mois.", m)).toEqual(["27"]);
    expect((await fr(() => journeePrete(p))).message).toContain("2 commandes depuis hier : Tapis rose (3), Brique (1).");
    const t = getTool("studio.performance")!, r = await fr(() => t.run({ user, projectId: pid, conversationId: threadFor(user, pid), runId: id(), natif: true, attachment: () => null } as any, t.args.parse({ from: "2026-12-01", to: "2026-12-07" })));
    expect((r.data as any).chiffres.find((x: any) => x.quoi === "ce qui s'est vendu")).toMatchObject({ valeur: 4, detail: "Tapis rose (3), Brique (1)" });
  });

  it("Shopify : lu à part et sans fausser le nombre de commandes ; une vente retirée ne compte pas ; trop de commandes, c'est dit", async () => {
    const demandes: string[] = [];
    let encore = false;
    A.shopifyAppDeps.fetch = (async (_u: string, init: any) => {
      const { query } = JSON.parse(init.body);
      demandes.push(query);
      if (/lineItems/.test(query)) return json({ data: { orders: { nodes: [{ cancelledAt: null, lineItems: { nodes: [{ title: "Bougie", quantity: 3, currentQuantity: 2 }, { title: "Savon", quantity: 1, currentQuantity: 0 }] } }, { cancelledAt: "x", lineItems: { nodes: [{ title: "Bougie", quantity: 9, currentQuantity: 9 }] } }], pageInfo: { hasNextPage: encore, endCursor: "c" } } } });
      return json({ data: { orders: { nodes: [{ cancelledAt: null, totalPriceSet: { shopMoney: { amount: "45.00", currencyCode: "EUR" } } }], pageInfo: { hasNextPage: false, endCursor: null } } } });
    }) as never;
    const c: any = { id: "c", external_id: "b.myshopify.com", access_token: encrypt("jeton"), meta: "{}" };
    expect(await V.ventesShopify(c, "2026-12-01", "2026-12-31", { produits: true })).toMatchObject({ commandes: 1, total: 45, vendus: [{ nom: "Bougie", nombre: 2 }] });
    expect(demandes).toHaveLength(2);
    encore = true;
    expect((await V.ventesShopify(c, "2026-12-01", "2026-12-31", { produits: true })).vendusSur).toBe(20);
  });

  it("la raison juste quand aucune commande ne se lit : PrestaShop reliée, Shopify reliée pour ses produits seulement, ou rien", async () => {
    mesuresDeps.shopify = () => undefined; mesuresDeps.woo = () => null;
    const raison = async (reliees: string[]) => { mesuresDeps.reliees = () => reliees.map((platform) => ({ platform })); return (await fr(() => mesuresDuProjet({ id: pid, userId: user.id }, "2026-12-01", "2026-12-31", 0, now()))).find((x) => x.cle === "commandes")!.raison; };
    expect(await raison(["prestashop"])).toBe("non disponible : ta boutique PrestaShop est reliée pour tes produits, mais le Studio ne sait pas encore lire ses commandes");
    expect(await raison(["shopify"])).toContain("relie-la aussi dans Connexions");
    expect(await raison([])).toBe("non disponible : aucune boutique reliée");
  });
});

describe("ses acheteurs, dans son carnet", () => {
  const commande = (o: object = {}) => ({ id: 7, number: "1024", status: "completed", currency: "EUR", total: "59.00", date_created_gmt: "2026-12-01T10:00:00", date_modified_gmt: "2026-12-05T10:00:00", date_completed_gmt: "2026-12-05T10:00:00", billing: { first_name: "Mina", last_name: "Leroy", email: "Mina@Exemple.fr", phone: "0611223344" }, line_items: [{ name: "Tapis rose", quantity: 1 }], ...o });
  it("WooCommerce : l'acheteur devient un vrai client, une seule fois par jour ; remboursée, la commande s'enlève", async () => {
    const urls: string[] = [];
    let reponse: object[] = [commande(), commande({ id: 8, number: "1025", status: "on-hold", billing: { first_name: "Luc", email: "luc@exemple.fr" } })];
    acheteursDeps.shopify = () => undefined; acheteursDeps.woo = () => WOO; acheteursDeps.fetch = (async (u: string) => { urls.push(u); return json(reponse); }) as never;
    const p = { id: pid, userId: user.id }, t0 = Date.UTC(2026, 11, 20, 9);
    expect(await lireLesAcheteurs(p, t0)).toEqual({ lues: 2, rangees: 1, encore: false });
    expect(urls[0]).toContain(`modified_after=${new Date(t0 - 400 * JOUR).toISOString().slice(0, 19)}&dates_are_gmt=true`);
    expect(C.carnet(pid)).toMatchObject([{ nom: "Mina Leroy", email: "mina@exemple.fr", origine: "achat", accord_offre_at: null }]);
    expect(C.achatsDe(pid)).toMatchObject([{ ref: "1024", montant: 5900, fini_le: Date.UTC(2026, 11, 5, 10), produits: [{ nom: "Tapis rose", nombre: 1 }] }]);
    // La fois suivante repart de la dernière commande changée.
    reponse = [commande({ status: "refunded", date_modified_gmt: "2026-12-21T10:00:00" })];
    await lireLesAcheteurs(p, t0 + 2 * JOUR);
    expect(urls[1]).toContain("modified_after=2026-12-05T10:00:00");
    expect(C.achatsDe(pid)).toEqual([]);
  });

  it("Shopify : la boutique de CE projet seulement ; livrée, la commande dit quand ; sans nom ni e-mail, c'est dit au client", async () => {
    const autre = project(await account()) as string;
    const cid = relier("ma-boutique", pid);
    expect(boutiqueDuProjet(user.id, pid)?.id).toBe(cid);
    // Reliée à un projet, elle n'est jamais lue pour un autre projet du même compte.
    run("UPDATE projects SET user_id=? WHERE id=?", user.id, autre);
    expect(boutiqueDuProjet(user.id, autre)).toBeUndefined();
    // Une liaison d'avant, notée avec aucun projet : elle ne sert que si le compte n'a qu'un projet ; sinon il dit lui-même lequel.
    const vieille = relier("ancienne", null);
    expect(boutiqueDuProjet(user.id, autre)).toBeUndefined();
    run("UPDATE projects SET archived=1 WHERE id=?", pid);
    expect(boutiqueDuProjet(user.id, autre)?.id).toBe(vieille);
    run("UPDATE projects SET archived=0 WHERE id=?", pid);
    let noeud: object = { name: "#77", createdAt: "2026-12-01T10:00:00Z", updatedAt: "2026-12-03T10:00:00Z", cancelledAt: null, displayFinancialStatus: "PAID", email: "awa@exemple.fr", phone: null, billingAddress: { name: "Awa Diop", phone: "+33 6 00 00 00 01" }, shippingAddress: null, currentTotalPriceSet: { shopMoney: { amount: "34.00", currencyCode: "EUR" } }, lineItems: { nodes: [{ title: "Bougie", quantity: 1, currentQuantity: 1 }] }, fulfillments: [{ createdAt: "2026-12-02T10:00:00Z", deliveredAt: "2026-12-04T10:00:00Z" }] };
    A.shopifyAppDeps.fetch = (async () => json({ data: { orders: { nodes: [noeud], pageInfo: { hasNextPage: false, endCursor: null } } } })) as never;
    expect(await lireLesAcheteurs({ id: pid, userId: user.id })).toMatchObject({ rangees: 1 });
    expect(C.carnet(pid)).toMatchObject([{ nom: "Awa Diop", telephone: "+33600000001", origine: "achat" }]);
    expect(C.achatsDe(pid)[0]).toMatchObject({ ref: "#77", fini_le: Date.UTC(2026, 11, 4, 10), montant: 3400 });
    expect(fr(() => etatDesAcheteurs(pid)).souci).toBeNull();
    noeud = { ...noeud, name: "#78", email: null, phone: null, billingAddress: null };
    await lireLesAcheteurs({ id: pid, userId: user.id });
    expect(fr(() => etatDesAcheteurs(pid)).souci).toContain("sans le nom ni l'e-mail des acheteurs");
    expect(C.carnet(pid)).toHaveLength(1);
  });

  it("la tâche de fond : les projets abonnés, une fois par jour ; une boutique en panne n'arrête pas les autres et le dit", async () => {
    relier("ma-boutique", pid);
    let appels = 0, panne = true;
    A.shopifyAppDeps.fetch = (async () => { appels++; return panne ? new Response("", { status: 500 }) : json({ data: { orders: { nodes: [], pageInfo: { hasNextPage: false, endCursor: null } } } }); }) as never;
    acheteursDeps.plan = (x) => (x === pid ? "essentiel" : null);
    const t0 = now();
    expect(await lireLesAcheteursDeTous(t0)).toBe(0);
    expect(fr(() => etatDesAcheteurs(pid))).toEqual({ lueLe: t0, souci: expect.stringContaining("n'a pas répondu") });
    await lireLesAcheteursDeTous(t0 + 3_600_000);
    expect(appels).toBe(1);
    panne = false;
    expect(await lireLesAcheteursDeTous(t0 + JOUR + 1)).toBe(1);
    expect(fr(() => etatDesAcheteurs(pid)).souci).toBeNull();
    acheteursDeps.plan = () => null;
    expect(await lireLesAcheteursDeTous(t0 + 3 * JOUR)).toBe(0);
    expect(readFileSync("worker/index.ts", "utf8")).toContain("lireLesAcheteursDeTous()");
  });
});
