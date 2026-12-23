/**
 * LES VENTES ET LES VISITES DE LA BOUTIQUE DU CLIENT, LUES (22 novembre 2026, recherche 08 parties 1.2 et 1.3). Des
 * chiffres mesurés, jamais estimés, chacun avec sa source :
 *  - Shopify, par l'application du client (droits `read_orders`, `read_all_orders`, `read_reports`, sans relecture par
 *    Shopify) : les commandes de la période, et les visites par le tableau « sessions » de ShopifyQL ;
 *  - WooCommerce, par la clé que le bouton d'autorisation remet au Studio : les commandes de la période (les visites,
 *    elles, ne sont pas dans WooCommerce).
 *  - ce qui s'est vendu (23 décembre 2026) : les produits et leur nombre, lus sur les lignes de ces mêmes commandes ;
 *  - les commandes nouvelles ou changées depuis un instant, une par une, pour ranger leurs acheteurs (`suivi/acheteurs.ts`).
 * Non vérifié sur une vraie boutique : la forme exacte des réponses (le Studio lit prudemment et dit « non disponible »
 * plutôt que d'inventer un chiffre).
 */
import { hmac } from "../secrets";
import { appUrl } from "../settings";
import { L } from "../i18n-server";
import { jourEnClair } from "../suivi/mois";
import { shopifyAppDeps } from "./shopify-app";
import type { Connection } from "../social/publish";
import { decrypt } from "../secrets";
import { jetonFrais, SHOPIFY_API_VERSION } from "./shopify-app";

/** Un produit vendu et son nombre, sous le nom qu'il a dans la boutique. */
export type Vendu = { nom: string; nombre: number };
export type Ventes = { commandes: number; total: number | null; devise: string | null; source: string; /** Du plus vendu au moins vendu ; absent quand rien n'a été lu. */ vendus?: Vendu[]; /** Trop de commandes pour lire toutes leurs lignes : seulement les plus récentes. */ vendusSur?: number };
/** Une commande telle que la boutique la donne aujourd'hui, avec son acheteur. */
export type Commande = {
  ref: string; le: number; /** Dernier changement. */ changee: number; finie: number | null; montant: number | null; devise: string | null; produits: Vendu[];
  qui: { nom: string; email: string | null; telephone: string | null }; /** « annulee » : annulée ou remboursée en entier. « attente » : pas encore payée. */ etat: "valable" | "annulee" | "attente";
};
export type Visites = { visites: number | null; source: string };

const f = () => shopifyAppDeps.fetch ?? fetch;
/** « commandes de ta boutique Shopify, du 1er décembre au 31 décembre » : la source se lit en mots, dans sa langue. */
const source = (quoi: [string, string], ou: string, du: string, au: string) => L(`${quoi[0]} de ta boutique ${ou}, du ${jourEnClair(du)} au ${jourEnClair(au)}`, `${quoi[1]} from your ${ou} store, ${jourEnClair(du)} to ${jourEnClair(au)}`);
const COMMANDES: [string, string] = ["commandes", "orders"];
/** Une boutique qui ne répond pas ne retient ni l'écran ni la tâche de fond. */
const DELAI = 20_000;
const rangerLesVendus = (m: Map<string, number>): Vendu[] => [...m].map(([nom, nombre]) => ({ nom, nombre })).sort((a, b) => b.nombre - a.nombre || a.nom.localeCompare(b.nom));
const compter = (m: Map<string, number>, nom: unknown, nombre: unknown) => { const x = String(nom ?? "").trim().slice(0, 200), q = Number(nombre ?? 0); if (x && q > 0) m.set(x, (m.get(x) ?? 0) + q); };
const instant = (v: unknown): number | null => { const t = typeof v === "string" && v ? Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/.test(v) ? v : `${v}Z`) : NaN; return Number.isFinite(t) ? t : null; };

async function gql(c0: Connection, query: string, variables: Record<string, unknown> = {}) {
  const c = await jetonFrais(c0 as Connection & { expires_at?: number | null; meta?: string | null });
  const r = await f()(`https://${c.external_id}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`, { method: "POST", headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": decrypt(c.access_token)! }, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(DELAI) });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok || j?.errors) throw new Error(`Shopify : ${JSON.stringify(j?.errors ?? r.status).slice(0, 200)}`);
  return j.data;
}

/** Les commandes Shopify entre deux dates (AAAA-MM-JJ, comprises), payées ou en cours, annulées exclues ; avec `produits`, ce qui s'y est vendu. */
export async function ventesShopify(c: Connection, du: string, au: string, o: { produits?: boolean } = {}): Promise<Ventes> {
  let after: string | null = null, commandes = 0, total = 0, devise: string | null = null;
  const q = `created_at:>=${du} created_at:<=${au}T23:59:59`;
  for (let page = 0; page < 40; page++) {
    const d: any = await gql(c, `query($q: String!, $after: String){ orders(first: 250, after: $after, query: $q){ nodes{ cancelledAt totalPriceSet{ shopMoney{ amount currencyCode } } } pageInfo{ hasNextPage endCursor } } }`, { q, after });
    for (const o of d?.orders?.nodes ?? []) {
      if (o.cancelledAt) continue;
      commandes++; total += Number(o.totalPriceSet?.shopMoney?.amount ?? 0); devise ??= o.totalPriceSet?.shopMoney?.currencyCode ?? null;
    }
    if (!d?.orders?.pageInfo?.hasNextPage) break;
    after = d.orders.pageInfo.endCursor;
  }
  const v: Ventes = { commandes, total: Math.round(total * 100) / 100, devise, source: source(COMMANDES, "Shopify", du, au) };
  if (!o.produits || !commandes) return v;
  // Les lignes coûtent plus à lire : par petites pages, les cinq cents commandes les plus récentes au plus. Le nombre de commandes, lui, reste entier.
  const vendus = new Map<string, number>();
  let lues = 0, encore = true;
  after = null;
  for (let page = 0; page < 20 && encore; page++) {
    const d: any = await gql(c, `query($q: String!, $after: String){ orders(first: 25, after: $after, query: $q, sortKey: CREATED_AT, reverse: true){ nodes{ cancelledAt lineItems(first: 25){ nodes{ title quantity currentQuantity } } } pageInfo{ hasNextPage endCursor } } }`, { q, after });
    for (const x of d?.orders?.nodes ?? []) { if (x.cancelledAt) continue; lues++; for (const l of x.lineItems?.nodes ?? []) compter(vendus, l.title, l.currentQuantity ?? l.quantity); }
    encore = !!d?.orders?.pageInfo?.hasNextPage; after = d?.orders?.pageInfo?.endCursor ?? null;
  }
  return { ...v, ...(vendus.size ? { vendus: rangerLesVendus(vendus) } : {}), ...(encore ? { vendusSur: lues } : {}) };
}

/** Les visites de la boutique Shopify (tableau « sessions », visites humaines seulement). */
export async function visitesShopify(c: Connection, du: string, au: string): Promise<Visites> {
  const d: any = await gql(c, `query($q: String!){ shopifyqlQuery(query: $q){ tableData{ columns{ name } rows } parseErrors } }`, { q: `FROM sessions SHOW sessions WHERE human_or_bot_session = 'human' SINCE ${du} UNTIL ${au}` });
  const t = d?.shopifyqlQuery?.tableData, i = (t?.columns ?? []).findIndex((x: any) => x?.name === "sessions");
  const rows: any[] = Array.isArray(t?.rows) ? t.rows : [];
  if (i < 0 || !rows.length) return { visites: null, source: L("visites Shopify non disponibles", "Shopify visits not available") };
  const n = rows.reduce((s, r) => s + Number(Array.isArray(r) ? r[i] : r?.sessions ?? 0), 0);
  return { visites: Number.isFinite(n) ? n : null, source: source(["visites", "visits"], "Shopify", du, au) };
}

/** Les commandes WooCommerce entre deux dates (terminées ou en cours), et ce qui s'y est vendu quand elles portent leurs lignes. */
export async function ventesWoo(creds: { url: string; key: string; secret: string }, du: string, au: string, fetcher: typeof fetch = fetch): Promise<Ventes> {
  const base = creds.url.replace(/\/+$/, ""), auth = "Basic " + Buffer.from(`${creds.key}:${creds.secret}`).toString("base64");
  const vendus = new Map<string, number>();
  let commandes = 0, total = 0, devise: string | null = null;
  for (let page = 1; page < 40; page++) {
    const r = await fetcher(`${base}/wp-json/wc/v3/orders?after=${du}T00:00:00&before=${au}T23:59:59&status=completed,processing&per_page=100&page=${page}`, { headers: { Authorization: auth, Accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(DELAI) });
    if (!r.ok) throw new Error(`WooCommerce : ${r.status}`);
    const list: any[] = await r.json();
    for (const o of list) { commandes++; total += Number(o.total ?? 0); devise ??= o.currency ?? null; for (const l of o.line_items ?? []) compter(vendus, l.parent_name || l.name, l.quantity); }
    if (list.length < 100) break;
  }
  return { commandes, total: Math.round(total * 100) / 100, devise, source: source(COMMANDES, "WooCommerce", du, au), ...(vendus.size ? { vendus: rangerLesVendus(vendus) } : {}) };
}

// ------------------------------------------------------------------------------------------------ les commandes changées, une par une
const centimes = (v: unknown): number | null => { const x = Number(v); return v !== null && v !== undefined && v !== "" && Number.isFinite(x) ? Math.round(x * 100) : null; };
const ligneDite = (nom: unknown, nombre: unknown): Vendu[] => { const x = String(nom ?? "").trim().slice(0, 200), q = Number(nombre ?? 0); return x && q > 0 ? [{ nom: x, nombre: q }] : []; };
const joint = (...x: unknown[]) => x.map((v) => String(v ?? "").trim()).filter(Boolean).join(" ");
/** `encore` : il en reste à lire ; la lecture suivante repart de la dernière commande rendue. */
export type Lecture = { commandes: Commande[]; encore: boolean };

/** Les commandes Shopify nouvelles ou changées depuis cet instant, les plus anciennes d'abord. */
export async function commandesShopify(c: Connection, depuis: number, pages = 10): Promise<Lecture> {
  const out: Commande[] = [], q = `updated_at:>='${new Date(depuis).toISOString()}'`;
  let after: string | null = null, encore = true;
  for (let page = 0; page < pages && encore; page++) {
    const d: any = await gql(c, `query($q: String!, $after: String){ orders(first: 25, after: $after, query: $q, sortKey: UPDATED_AT){ nodes{ name createdAt updatedAt cancelledAt displayFinancialStatus email phone billingAddress{ name phone } shippingAddress{ name phone } currentTotalPriceSet{ shopMoney{ amount currencyCode } } lineItems(first: 25){ nodes{ title quantity currentQuantity } } fulfillments(first: 5){ createdAt deliveredAt } } pageInfo{ hasNextPage endCursor } } }`, { q, after });
    for (const o of d?.orders?.nodes ?? []) {
      const le = instant(o.createdAt), changee = instant(o.updatedAt) ?? le, etat = String(o.displayFinancialStatus ?? "").toUpperCase(), livraisons = (o.fulfillments ?? []).map((x: any) => instant(x?.deliveredAt) ?? instant(x?.createdAt)).filter((x: number | null): x is number => x !== null);
      if (le === null || changee === null || !o.name) continue;
      out.push({
        ref: String(o.name), le, changee, finie: livraisons.length ? Math.max(...livraisons) : null, montant: centimes(o.currentTotalPriceSet?.shopMoney?.amount), devise: o.currentTotalPriceSet?.shopMoney?.currencyCode ?? null,
        produits: (o.lineItems?.nodes ?? []).flatMap((l: any) => ligneDite(l.title, l.currentQuantity ?? l.quantity)), qui: { nom: joint(o.billingAddress?.name) || joint(o.shippingAddress?.name), email: o.email || null, telephone: o.phone || o.billingAddress?.phone || o.shippingAddress?.phone || null },
        etat: o.cancelledAt || ["REFUNDED", "VOIDED", "EXPIRED"].includes(etat) ? "annulee" : ["PENDING"].includes(etat) ? "attente" : "valable",
      });
    }
    encore = !!d?.orders?.pageInfo?.hasNextPage; after = d?.orders?.pageInfo?.endCursor ?? null;
  }
  return { commandes: out, encore };
}
/** Les mêmes, dans WooCommerce. « Terminée » y veut dire expédiée ou remise. */
export async function commandesWoo(creds: { url: string; key: string; secret: string }, depuis: number, fetcher: typeof fetch = fetch, pages = 5): Promise<Lecture> {
  const base = creds.url.replace(/\/+$/, ""), auth = "Basic " + Buffer.from(`${creds.key}:${creds.secret}`).toString("base64"), out: Commande[] = [];
  let encore = true;
  for (let page = 1; page <= pages && encore; page++) {
    const r = await fetcher(`${base}/wp-json/wc/v3/orders?modified_after=${new Date(depuis).toISOString().slice(0, 19)}&dates_are_gmt=true&orderby=modified&order=asc&per_page=100&page=${page}&_fields=id,number,status,currency,total,date_created_gmt,date_modified_gmt,date_completed_gmt,billing,line_items`, { headers: { Authorization: auth, Accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(DELAI) });
    if (!r.ok) throw new Error(`WooCommerce : ${r.status}`);
    const list: any[] = await r.json();
    for (const o of list) {
      const le = instant(o.date_created_gmt), changee = instant(o.date_modified_gmt) ?? le, etat = String(o.status ?? "");
      if (le === null || changee === null) continue;
      out.push({
        ref: String(o.number || o.id), le, changee, finie: etat === "completed" ? instant(o.date_completed_gmt) ?? changee : null, montant: centimes(o.total), devise: o.currency ?? null,
        produits: (o.line_items ?? []).flatMap((l: any) => ligneDite(l.parent_name || l.name, l.quantity)), qui: { nom: joint(o.billing?.first_name, o.billing?.last_name) || joint(o.billing?.company), email: o.billing?.email || null, telephone: o.billing?.phone || null },
        etat: ["cancelled", "refunded", "failed", "trash"].includes(etat) ? "annulee" : ["completed", "processing"].includes(etat) ? "valable" : "attente",
      });
    }
    encore = list.length >= 100;
  }
  return { commandes: out, encore };
}

/**
 * Le bouton « relier ma boutique WooCommerce » (recherche 08, 1.3) : le client clique « Approuver » sur son site, et
 * WooCommerce remet lui-même la clé au Studio ; rien à recopier. `user_id` porte, signés, le projet et la boutique.
 */
export function lienAutorisationWoo(projectId: string, userId: string, storeUrl: string): string {
  const base = storeUrl.replace(/\/+$/, ""), etat = Buffer.from(JSON.stringify({ p: projectId, u: userId, s: base })).toString("base64url");
  const q = new URLSearchParams({ app_name: "Studio", scope: "read_write", user_id: `${etat}.${hmac(`woo:${etat}`).slice(0, 32)}`, return_url: `${appUrl()}/studio/${projectId}`, callback_url: `${appUrl()}/api/connections/woo-callback` });
  return `${base}/wc-auth/v1/authorize?${q.toString()}`;
}
/** Le retour de WooCommerce, vérifié : le projet, le client et la boutique signés au départ. */
export function etatAutorisationWoo(userIdField: string): { projectId: string; userId: string; storeUrl: string } | null {
  const [etat, sig] = String(userIdField).split(".");
  if (!etat || !sig || hmac(`woo:${etat}`).slice(0, 32) !== sig) return null;
  try { const o = JSON.parse(Buffer.from(etat, "base64url").toString("utf8")); return { projectId: String(o.p), userId: String(o.u), storeUrl: String(o.s) }; } catch { return null; }
}
