import { uiLang } from "../i18n-server";
import { nomMontre } from "../nom-de-fichier";
import { all, json } from "../db";
import { currentTheme } from "../projects";
import { listProducts, type StudioProduct } from "../products/catalog";
import { strategyVisibilitySql } from "../marketing-strategy/visibility";
import { loadCustomTheme } from "./custom-theme/theme";
import { readCalendar } from "./calendar";
import { loadShopOffers } from "./product-features";

type Location = {
  area: "site" | "blog" | "publications" | "publicites" | "videos" | "fichiers";
  id: string;
  label: string;
  status?: string;
  date?: string;
  product?: string;
  text: string;
};
export type PriceHit = Omit<Location, "text" | "product"> & {
  linked: boolean;
  productId: string;
  previous: number;
  current: number;
  currency: string;
  title: string;
};
function words(value: unknown, depth = 0): string {
  if (depth > 14) return "";
  if (typeof value === "string") {
    if (/^(?:data:|https?:\/\/)/i.test(value)) return "";
    return value
      .replace(/<[^>]{1,2048}>/g, " ")
      .replace(/&(?:nbsp|#160);/gi, " ")
      .replace(/&(?:euro|#8364);/gi, "€");
  }
  if (!value || typeof value !== "object") return "";
  return Object.entries(value)
    .filter(([k]) => !/^(?:meta|history|source|url|src|prompt|css|script|dataUrl|binary|base64)$/i.test(k))
    .map(([, v]) => words(v, depth + 1))
    .filter(Boolean)
    .join("\n");
}
/** Les centimes, la devise et les bornes du montant comptent. 149 € ne doit pas trouver 1149 €, 1 149 € ou 149,90 €. */
export function pricePattern(cents: number, currency: string) {
  const part = cents % 100;
  const integer = String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, "[ \\u00a0\\u202f]?");
  const amount = integer + (part ? "[.,]" + String(part).padStart(2, "0") + (part % 10 ? "" : "?") : "(?:[.,]00?)?");
  const unit = currency === "EUR" ? "(?:€|EUR\\b|euros?\\b)" : currency + "\\b";
  return new RegExp(
    "(?<![\\d.,])(?<!\\d[ \\u00a0\\u202f])" + amount + "\\s*" + unit + "|(?<!\\w)" + unit + "\\s*" + amount + "(?!\\d|[.,]\\d)",
    "i",
  );
}
function locations(pid: string): Location[] {
  const rows: Location[] = [];
  const schedule = readCalendar(pid)?.entries ?? [];
  const posts = all<{ id: string; title: string; caption: string; status: string; network: string; scheduled_at: number | null }>(
    "SELECT id,title,caption,status,network,scheduled_at FROM posts WHERE project_id=? AND status!='cancelled' AND " +
      strategyVisibilitySql(pid, "post", "posts.id") +
      " ORDER BY updated_at DESC",
    pid,
  );
  for (const p of posts) {
    const date =
      schedule.find((e) => e.kind === "publication" && e.ref === p.id)?.ymd ??
      (p.scheduled_at && Number.isFinite(new Date(p.scheduled_at).valueOf())
        ? new Date(p.scheduled_at).toISOString().slice(0, 10)
        : undefined);
    rows.push({
      area: "publications",
      id: p.id,
      label: (p.title || p.network).slice(0, 100),
      status: p.status,
      date,
      text: p.title + "\n" + p.caption,
    });
  }
  for (const b of all<{
    id: string;
    title: string;
    body_html: string;
    excerpt: string;
    meta_title: string;
    meta_description: string;
    status: string;
  }>(
    "SELECT id,title,body_html,excerpt,meta_title,meta_description,status FROM blog_articles WHERE project_id=? AND deleted_at IS NULL AND " +
      strategyVisibilitySql(pid, "seo", "blog_articles.id"),
    pid,
  )) {
    rows.push({
      area: "blog",
      id: b.id,
      label: b.title.slice(0, 100),
      status: b.status,
      text: words([b.title, b.body_html, b.excerpt, b.meta_title, b.meta_description]),
    });
  }
  for (const [table, area] of [
    ["ad_documents", "publicites"],
    ["video_documents", "videos"],
  ] as const) {
    const visible = strategyVisibilitySql(pid, area === "videos" ? "video" : "ad", "d.id");
    const docs = all<{ doc_key: string; doc_json: string; id: string }>(
      `SELECT id,doc_key,doc_json FROM (
        SELECT d.id,d.doc_key,d.doc_json,row_number() OVER(PARTITION BY d.doc_key ORDER BY d.version DESC) position
        FROM ${table} d WHERE d.project_id=? AND ${visible}
      ) WHERE position=1`,
      pid,
    );
    for (const d of docs) {
      const doc = json<{ title?: unknown; name?: unknown }>(d.doc_json, {});
      const label = [doc?.title, doc?.name].find((s) => typeof s === "string") as string | undefined;
      const date = schedule.find((e) => e.kind === "publicite" && (e.ref === d.doc_key || e.docs?.includes(d.doc_key)))?.ymd;
      rows.push({ area, id: d.doc_key, label: (label || d.doc_key).slice(0, 100), date, text: words(doc) });
    }
  }
  const pages = loadCustomTheme(pid)?.pages;
  if (pages?.length) for (const p of pages) rows.push({ area: "site", id: p.key, label: p.label, product: p.product, text: words(p) });
  else {
    const spec = currentTheme(pid)?.spec;
    if (spec) rows.push({ area: "site", id: "site", label: "Site", text: words(spec) });
  }
  for (const f of all<{ id: string; name: string; role: string | null; origin: string; meta: string | null }>(
    "SELECT id,name,role,origin,meta FROM assets WHERE project_id=? AND deleted_at IS NULL AND status!='rejected' AND COALESCE(role,'') != 'logo-recherche' AND name GLOB '*[0-9]*' AND " +
      strategyVisibilitySql(pid, "asset", "assets.id"),
    pid,
  ))
    rows.push({ area: "fichiers", id: f.id, label: nomMontre(f, uiLang()).slice(0, 100), text: f.name });
  return rows;
}
function hits(rows: Location[], product: StudioProduct, previous: number, current: number): PriceHit[] {
  const { title, currency } = product.data;
  const pattern = pricePattern(previous, currency);
  const titlePattern = new RegExp(
    "(?<![\\p{L}\\d])" + title.trim().replace(/[.*+?^\x24{}()|[\]\\]/g, "\\$&") + "(?![\\p{L}\\d])",
    "iu",
  );
  return rows.flatMap(({ text, product: target, ...location }) => {
    if ((target && target !== product.handle) || !pattern.test(text)) return [];
    const linked = target === product.handle || (title.trim().length >= 3 && titlePattern.test(text));
    return [{ ...location, linked, productId: product.id, previous, current, currency, title }];
  });
}

export function simulatePrice(pid: string, product: StudioProduct, cents: number) {
  const before = product.data.price;
  if (before == null || product.projectId !== pid || product.status === "archived") return null;
  const offers = loadShopOffers(pid);
  const packs = [
    ...offers.packs,
    ...(offers.quantity?.kind === "lots"
      ? offers.quantity.tiers.map((x) => ({ nom: "× " + x.qty, quantite: x.qty, remisePct: x.pct, prixCentimes: undefined }))
      : []),
  ];
  return {
    productId: product.id,
    title: product.data.title,
    currency: product.data.currency,
    previous: before,
    current: cents,
    delta: cents - before,
    percent: before ? Math.round(((cents - before) * 10000) / before) / 100 : null,
    variants: product.variants.filter((v) => v.price != null && v.price !== before).length,
    discountsConfirmed: offers.remisesConfirmees,
    packs: packs.map((p) => {
      const total = (unit: number) => p.prixCentimes ?? Math.round((unit * p.quantite * (100 - (p.remisePct ?? 0))) / 100);
      return {
        name: p.nom,
        quantity: p.quantite,
        fixed: p.prixCentimes != null,
        previous: total(before),
        current: total(cents),
        savings: p.quantite * cents - total(cents),
      };
    }),
    mentions: before === cents ? [] : hits(locations(pid), product, before, cents).slice(0, 30),
    scope:
      "Simulation en centimes. Tarifs de base et packs configurés. Contrôler variantes et coûts avant de parler de marge. Textes et noms de fichiers seulement, sans lecture des pixels ni du son. Vérifier le contexte, notamment les anciens prix barrés.",
  };
}

/** Aucune copie des textes. Les alertes disparaissent quand le support est corrigé ou le tarif rétabli. */
export function priceAlerts(pid: string): PriceHit[] {
  const changes = all<{ product_id: string; previous: number; price: number; currency: string }>(
    "SELECT product_id,previous,price,currency FROM syna_price_changes WHERE project_id=? ORDER BY changed_at DESC, version DESC LIMIT 60",
    pid,
  );
  if (!changes.length) return [];
  const products = new Map(listProducts(pid).map((p) => [p.id, p]));
  const rows = locations(pid),
    seen = new Set<string>(),
    alerts: PriceHit[] = [];
  for (const c of changes) {
    const p = products.get(c.product_id);
    const key = c.product_id + ":" + c.previous;
    if (!p || p.data.price == null || p.data.price === c.previous || p.data.currency !== c.currency || seen.has(key)) continue;
    seen.add(key);
    alerts.push(...hits(rows, p, c.previous, p.data.price).filter((h) => h.status !== "published"));
    if (alerts.length >= 30) break;
  }
  return alerts.sort((a, b) => Number(b.linked) - Number(a.linked)).slice(0, 30);
}
