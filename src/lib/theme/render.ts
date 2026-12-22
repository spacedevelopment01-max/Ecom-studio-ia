import { purchaseTargetHandles } from "./purchase-offers";
/**
 * Moteur d'aperçu : interprète les fichiers Liquid compilés du thème avec
 * LiquidJS et des objets compatibles Shopify (produit, panier, menus…).
 * Ce sont les mêmes fichiers que ceux du ZIP : l'aperçu ne simule pas un
 * autre rendu, il exécute le thème exporté avec les données de la boutique.
 */
import fs from "node:fs";
import { importedSectionSchema, schemaTranslator } from "./import";
import path from "node:path";
import { Drop, Hash, Liquid, Tokenizer, type Context, type Emitter, type TagToken, type TopLevelToken, type Template } from "liquidjs";
import { compileTheme, type ThemeFiles } from "./compile";
import { parseSchemaBlock, storeProducts, themeLang, withDefaults, type SectionInstance, type StoreProduct, type ThemeSpec, type MenuLink } from "./spec";
import { intlLocale, pick, type Lang } from "../i18n";
import { L } from "../i18n-server";
import { sampleBlogs } from "./preview-samples";
import { bienDrops } from "./biens-drop";

// ---------------------------------------------------------------- polices

/** Correspondance des polices Shopify utilisées par les directions → fichiers locaux. */
export const FONT_FILES: Record<string, { family: string; files: Record<number, string>; italic?: Record<number, string>; fallback: string }> = {
  // Instrument Serif (italique d'accent des profils « conversion ») : fichiers locaux ; à confirmer dans la bibliothèque de polices Shopify à l'export.
  newsreader: { family: "Newsreader", files: { 400: "Newsreader-400.ttf" }, fallback: "serif" },
  // Anton (titres condensés de TRAVERSE, maquettes du 23 octobre) : fichier local sous licence OFL ; présence dans la bibliothèque de polices Shopify à confirmer à l'export.
  anton: { family: "Anton", files: { 400: "Anton-400.ttf" }, fallback: "sans-serif" },
  // Nunito très gras (titres ronds de MUSEAU CLUB, maquettes du 23 octobre) : fichier local sous licence OFL ; présence dans la bibliothèque de polices Shopify à confirmer à l'export.
  nunito: { family: "Nunito", files: { 400: "Nunito-400.ttf", 700: "Nunito-700.ttf", 800: "Nunito-800.ttf", 900: "Nunito-900.ttf" }, fallback: "sans-serif" },
  // APLAT (maquettes du 25 octobre) : titres et textes en Nunito Sans (bibliothèque Shopify), la plus proche du dessin humaniste des planches.
  lato: { family: "Lato", files: { 300: "Lato-300.ttf", 400: "Lato-400.ttf", 700: "Lato-700.ttf", 900: "Lato-900.ttf" }, fallback: "sans-serif" },
  instrument_serif: { family: "Instrument Serif", files: { 400: "InstrumentSerif-400.ttf" }, italic: { 400: "InstrumentSerif-400italic.ttf" }, fallback: "serif" },
  cormorant: { family: "Cormorant", files: { 400: "Cormorant-400.ttf", 500: "Cormorant-500.ttf", 600: "Cormorant-600.ttf" }, italic: { 400: "Cormorant-500italic.ttf", 500: "Cormorant-500italic.ttf" }, fallback: "serif" },
  inter: { family: "Inter", files: { 400: "Inter-400.ttf", 500: "Inter-500.ttf", 600: "Inter-600.ttf", 700: "Inter-700.ttf", 800: "Inter-700.ttf" }, fallback: "sans-serif" },
  jost: { family: "Jost", files: { 300: "Jost-300.ttf", 400: "Jost-400.ttf", 500: "Jost-500.ttf", 600: "Jost-600.ttf", 700: "Jost-600.ttf" }, fallback: "sans-serif" },
  dm_sans: { family: "DM Sans", files: { 400: "DMSans-400.ttf", 500: "DMSans-500.ttf", 700: "DMSans-700.ttf" }, fallback: "sans-serif" },
  archivo: { family: "Archivo", files: { 400: "Archivo-400.ttf", 600: "Archivo-600.ttf", 700: "Archivo-800.ttf", 800: "Archivo-800.ttf" }, fallback: "sans-serif" },
  chivo: { family: "Chivo", files: { 400: "Chivo-400.ttf", 600: "Chivo-600.ttf", 700: "Chivo-800.ttf" }, fallback: "sans-serif" },
  lora: { family: "Lora", files: { 400: "Lora-400.ttf", 600: "Lora-600.ttf", 700: "Lora-600.ttf" }, fallback: "serif" },
  work_sans: { family: "Work Sans", files: { 400: "WorkSans-400.ttf", 500: "WorkSans-500.ttf", 600: "WorkSans-600.ttf", 700: "WorkSans-600.ttf" }, fallback: "sans-serif" },
  space_grotesk: { family: "Space Grotesk", files: { 400: "SpaceGrotesk-400.ttf", 500: "SpaceGrotesk-500.ttf", 700: "SpaceGrotesk-700.ttf" }, fallback: "sans-serif" },
  montserrat: { family: "Montserrat", files: { 400: "Montserrat-400.ttf", 600: "Montserrat-600.ttf", 700: "Montserrat-700.ttf", 800: "Montserrat-800.ttf" }, fallback: "sans-serif" },
  karla: { family: "Karla", files: { 400: "Karla-400.ttf", 600: "Karla-600.ttf", 700: "Karla-600.ttf" }, fallback: "sans-serif" },
  libre_baskerville: { family: "Libre Baskerville", files: { 400: "LibreBaskerville-400.ttf", 700: "LibreBaskerville-700.ttf" }, fallback: "serif" },
  playfair_display: { family: "Playfair Display", files: { 400: "PlayfairDisplay-400.ttf", 600: "PlayfairDisplay-600.ttf", 700: "PlayfairDisplay-700.ttf" }, italic: { 800: "PlayfairDisplay-800italic.ttf" }, fallback: "serif" },
  // FRAISE : titres ronds et gras, italique d'accent (Playfair Display 800 italique) — OFL, bibliothèque de polices Shopify.
  poppins: { family: "Poppins", files: { 400: "Poppins-400.ttf", 500: "Poppins-500.ttf", 600: "Poppins-600.ttf", 700: "Poppins-700.ttf", 800: "Poppins-800.ttf" }, fallback: "sans-serif" },
  // SILLON V2 : grands titres condensés, étiquettes à chasse fixe, signature fine (OFL, bibliothèque de polices Shopify).
  space_mono: { family: "Space Mono", files: { 400: "SpaceMono-400.ttf", 700: "SpaceMono-700.ttf" }, fallback: "monospace" },
  oswald: { family: "Oswald", files: { 200: "Oswald-200.ttf", 300: "Oswald-300.ttf", 500: "Oswald-500.ttf", 700: "Oswald-700.ttf" }, fallback: "sans-serif" },
  // « 50 typographies pour tes thèmes » (document du propriétaire, 7 novembre 2026) : polices libres de Google Fonts
  // (OFL / Apache, licences dans assets/fonts/licenses), figées par graisse avec scripts/fonts/ajouter-polices.py.
  // Présence dans la bibliothèque de polices Shopify à confirmer à l'export, comme les autres polices locales.
  manrope: { family: "Manrope", files: { 400: "Manrope-400.ttf", 600: "Manrope-600.ttf", 800: "Manrope-800.ttf" }, fallback: "sans-serif" },
  plus_jakarta_sans: { family: "Plus Jakarta Sans", files: { 400: "PlusJakartaSans-400.ttf", 600: "PlusJakartaSans-600.ttf", 800: "PlusJakartaSans-800.ttf" }, fallback: "sans-serif" },
  outfit: { family: "Outfit", files: { 400: "Outfit-400.ttf", 600: "Outfit-600.ttf", 800: "Outfit-800.ttf" }, fallback: "sans-serif" },
  sora: { family: "Sora", files: { 400: "Sora-400.ttf", 600: "Sora-600.ttf", 800: "Sora-800.ttf" }, fallback: "sans-serif" },
  urbanist: { family: "Urbanist", files: { 400: "Urbanist-400.ttf", 600: "Urbanist-600.ttf", 800: "Urbanist-800.ttf" }, fallback: "sans-serif" },
  figtree: { family: "Figtree", files: { 400: "Figtree-400.ttf", 600: "Figtree-600.ttf", 800: "Figtree-800.ttf" }, fallback: "sans-serif" },
  geist: { family: "Geist", files: { 400: "Geist-400.ttf", 600: "Geist-600.ttf", 800: "Geist-800.ttf" }, fallback: "sans-serif" },
  raleway: { family: "Raleway", files: { 400: "Raleway-400.ttf", 600: "Raleway-600.ttf", 800: "Raleway-800.ttf" }, fallback: "sans-serif" },
  nunito_sans: { family: "Nunito Sans", files: { 400: "NunitoSans-400.ttf", 600: "NunitoSans-600.ttf", 800: "NunitoSans-800.ttf" }, fallback: "sans-serif" },
  open_sans: { family: "Open Sans", files: { 400: "OpenSans-400.ttf", 600: "OpenSans-600.ttf", 700: "OpenSans-700.ttf" }, fallback: "sans-serif" },
  source_sans_3: { family: "Source Sans 3", files: { 400: "SourceSans3-400.ttf", 600: "SourceSans3-600.ttf", 700: "SourceSans3-700.ttf" }, fallback: "sans-serif" },
  rubik: { family: "Rubik", files: { 400: "Rubik-400.ttf", 500: "Rubik-500.ttf", 700: "Rubik-700.ttf" }, fallback: "sans-serif" },
  barlow: { family: "Barlow", files: { 400: "Barlow-400.ttf", 600: "Barlow-600.ttf", 800: "Barlow-800.ttf" }, fallback: "sans-serif" },
  cormorant_garamond: { family: "Cormorant Garamond", files: { 400: "CormorantGaramond-400.ttf", 500: "CormorantGaramond-500.ttf", 600: "CormorantGaramond-600.ttf" }, fallback: "serif" },
  bodoni_moda: { family: "Bodoni Moda", files: { 400: "BodoniModa-400.ttf", 600: "BodoniModa-600.ttf", 800: "BodoniModa-800.ttf" }, fallback: "serif" },
  dm_serif_display: { family: "DM Serif Display", files: { 400: "DMSerifDisplay-400.ttf" }, fallback: "serif" },
  prata: { family: "Prata", files: { 400: "Prata-400.ttf" }, fallback: "serif" },
  merriweather: { family: "Merriweather", files: { 400: "Merriweather-400.ttf", 700: "Merriweather-700.ttf" }, fallback: "serif" },
  fraunces: { family: "Fraunces", files: { 400: "Fraunces-400.ttf", 600: "Fraunces-600.ttf", 800: "Fraunces-800.ttf" }, fallback: "serif" },
  bebas_neue: { family: "Bebas Neue", files: { 400: "BebasNeue-400.ttf" }, fallback: "sans-serif" },
  archivo_black: { family: "Archivo Black", files: { 400: "ArchivoBlack-400.ttf" }, fallback: "sans-serif" },
  unbounded: { family: "Unbounded", files: { 400: "Unbounded-400.ttf", 600: "Unbounded-600.ttf", 800: "Unbounded-800.ttf" }, fallback: "sans-serif" },
  syne: { family: "Syne", files: { 400: "Syne-400.ttf", 600: "Syne-600.ttf", 800: "Syne-800.ttf" }, fallback: "sans-serif" },
  righteous: { family: "Righteous", files: { 400: "Righteous-400.ttf" }, fallback: "sans-serif" },
  abril_fatface: { family: "Abril Fatface", files: { 400: "AbrilFatface-400.ttf" }, fallback: "serif" },
  alfa_slab_one: { family: "Alfa Slab One", files: { 400: "AlfaSlabOne-400.ttf" }, fallback: "serif" },
  yeseva_one: { family: "Yeseva One", files: { 400: "YesevaOne-400.ttf" }, fallback: "serif" },
  caveat: { family: "Caveat", files: { 400: "Caveat-400.ttf", 700: "Caveat-700.ttf" }, fallback: "cursive" },
  dancing_script: { family: "Dancing Script", files: { 400: "DancingScript-400.ttf", 700: "DancingScript-700.ttf" }, fallback: "cursive" },
  pacifico: { family: "Pacifico", files: { 400: "Pacifico-400.ttf" }, fallback: "cursive" },
  sacramento: { family: "Sacramento", files: { 400: "Sacramento-400.ttf" }, fallback: "cursive" },
  satisfy: { family: "Satisfy", files: { 400: "Satisfy-400.ttf" }, fallback: "cursive" },
  allura: { family: "Allura", files: { 400: "Allura-400.ttf" }, fallback: "cursive" },
  ibm_plex_mono: { family: "IBM Plex Mono", files: { 400: "IBMPlexMono-400.ttf", 700: "IBMPlexMono-700.ttf" }, fallback: "monospace" },
  jetbrains_mono: { family: "JetBrains Mono", files: { 400: "JetBrainsMono-400.ttf", 700: "JetBrainsMono-700.ttf" }, fallback: "monospace" },
  roboto_mono: { family: "Roboto Mono", files: { 400: "RobotoMono-400.ttf", 700: "RobotoMono-700.ttf" }, fallback: "monospace" },
};

export const FONT_HANDLES = Object.keys(FONT_FILES).flatMap((k) => [
  ...Object.keys(FONT_FILES[k].files).map((w) => `${k}_n${String(w)[0]}`),
  ...Object.keys(FONT_FILES[k].italic ?? {}).map((w) => `${k}_i${String(w)[0]}`),
]);

class FontDrop extends Drop {
  family: string;
  fallback_families: string;
  weight: number;
  style = "normal";
  key: string;
  constructor(public handle: string, private base: string) {
    super();
    const m = handle.match(/^(.*)_([ni])(\d)$/);
    this.key = m?.[1] ?? "dm_sans";
    const def = FONT_FILES[this.key] ?? FONT_FILES.dm_sans;
    this.family = `"${def.family}"`;
    this.fallback_families = def.fallback;
    this.weight = m ? Number(m[3]) * 100 : 400;
    if (m?.[2] === "i") this.style = "italic";
  }
  file() {
    const def = FONT_FILES[this.key] ?? FONT_FILES.dm_sans;
    const set = this.style === "italic" && def.italic ? def.italic : def.files;
    const weights = Object.keys(set).map(Number).sort((a, b) => Math.abs(a - this.weight) - Math.abs(b - this.weight));
    return `${this.base}/__fonts/${set[weights[0]]}`;
  }
  valueOf() {
    return this.handle;
  }
}

class ColorDrop extends Drop {
  red: number;
  green: number;
  blue: number;
  alpha = 1;
  constructor(public hex: string) {
    super();
    const h = (hex || "#000000").replace("#", "");
    this.red = parseInt(h.slice(0, 2), 16) || 0;
    this.green = parseInt(h.slice(2, 4), 16) || 0;
    this.blue = parseInt(h.slice(4, 6), 16) || 0;
  }
  valueOf() {
    return this.hex;
  }
}

// ---------------------------------------------------------------- données

export type PreviewCartLine = import("./purchase-offers").OfferLine;
export type PreviewOptions = {
  spec: ThemeSpec;
  base: string; // ex. /preview/<projet>/v/<version>
  files?: ThemeFiles;
  cart: PreviewCartLine[];
  injectStudioTools?: boolean;
  /** `request.design_mode` (aperçu de la bibliothèque : emplacements d'application montrés comme dans l'éditeur). */
  designMode?: boolean;
  /**
   * Site publié par le studio (#232) : adresse publique du site (« https://atelier.sites.exemple.fr »). Sans elle, rendu
   * d'aperçu inchangé ; avec elle, ni balise noindex, ni articles « Exemple », ni hôte « apercu », URL canonique absolue.
   */
  publicOrigin?: string;
};

type ImageObj = { src: string; width: number; height: number; alt: string; id: string; aspect_ratio: number; media_type: "image" };

const priceToSet = (lang: Lang) => pick(lang, "Prix à définir", "Price to be set");

/** Prix en euros au format de la langue de la boutique : « 29,90 € » ou « €29.90 ». */
function money(cents: unknown, lang: Lang = "fr") {
  if (cents === null || cents === undefined || cents === "") return priceToSet(lang);
  const n = Number(cents);
  if (!Number.isFinite(n)) return priceToSet(lang);
  const amount = (n / 100).toLocaleString(intlLocale(lang), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\u202f/g, " ");
  return lang === "en" ? `€${amount}` : `${amount} €`;
}

function productDrop(sp: StoreProduct, pi: number, base: string) {
  const media: ImageObj[] = sp.images.map((f, i) => ({
    src: `${base}/assets/${f}`,
    width: sp.imageInfo?.[f]?.width ?? 1600,
    height: sp.imageInfo?.[f]?.height ?? 2000,
    alt: sp.imageInfo?.[f]?.alt ?? sp.title,
    id: `m${pi + 1}-${i + 1}`,
    aspect_ratio: sp.imageInfo?.[f] ? sp.imageInfo[f].width / sp.imageInfo[f].height : 0.8,
    media_type: "image",
  }));
  const withPreview = media.map((m) => ({ ...m, preview_image: m }));
  const url = `${base}/products/${sp.handle}`;
  const variants = (sp.variants.length ? sp.variants : [{ title: "Default Title", options: ["Default Title"], price: sp.price, available: true } as StoreProduct["variants"][number]]).map((v, i) => ({
    id: variantId(pi, i),
    title: v.title,
    options: v.options,
    option1: v.options[0] ?? null,
    option2: v.options[1] ?? null,
    option3: v.options[2] ?? null,
    price: v.price ?? sp.price,
    compare_at_price: sp.compare_at_price,
    available: v.available && (v.inventory_quantity === undefined || v.inventory_quantity > 0),
    sku: v.sku ?? "",
    inventory_quantity: v.inventory_quantity,
    inventory_management: v.inventory_quantity === undefined ? null : "shopify",
    url: `${url}?variant=${variantId(pi, i)}`,
    featured_media: v.image ? withPreview[sp.images.indexOf(v.image)] ?? null : sp.variants.some(x=>!!x.image) ? null : withPreview[0] ?? null,
    unit_price_measurement: null,
  }));
  const hasOnlyDefault = variants.length === 1 && variants[0].title === "Default Title";
  const options = hasOnlyDefault ? ["Title"] : sp.options;
  const prices = variants.map((v) => v.price ?? 0);
  return {
    id: pi + 1,
    es_content_target: sp.contentTarget,
    title: sp.title,
    handle: sp.handle,
    url,
    vendor: sp.vendor,
    type: sp.tags[0] ?? "",
    tags: sp.tags,
    description: sp.description_html,
    content: sp.description_html,
    price: variants[0].price,
    price_min: Math.min(...prices),
    price_max: Math.max(...prices),
    price_varies: new Set(variants.map((v) => v.price)).size > 1,
    compare_at_price: sp.compare_at_price,
    available: variants.some((v) => v.available),
    featured_media: withPreview[0] ?? null,
    featured_image: withPreview[0] ?? null,
    media: withPreview,
    images: withPreview,
    variants,
    selected_or_first_available_variant: variants.find((v) => v.available) ?? variants[0],
    has_only_default_variant: hasOnlyDefault,
    options,
    options_with_values: options.map((name, i) => {
      const values = [...new Set(variants.map((v) => v.options[i]).filter(Boolean))];
      return { name, position: i + 1, values, selected_value: (variants.find((v) => v.available) ?? variants[0]).options[i] };
    }),
  };
}

/** Identifiant de variante unique dans la boutique : 1000 × (rang du produit + 1) + rang de la variante. */
export const variantId = (productIndex: number, variantIndex: number) => 1000 * (productIndex + 1) + variantIndex;

const SORTS = (lang: Lang) => [
  { value: "manual", name: pick(lang, "En vedette", "Featured") },
  { value: "price-ascending", name: pick(lang, "Prix croissant", "Price, low to high") },
  { value: "price-descending", name: pick(lang, "Prix décroissant", "Price, high to low") },
  { value: "created-descending", name: pick(lang, "Nouveautés", "Newest") },
];

function collectionDrop(handle: string, title: string, description: string, products: any[], base: string, image?: string, lang: Lang = "fr") {
  return {
    id: handle,
    title,
    handle,
    url: `${base}/collections/${handle}`,
    description,
    products,
    products_count: products.length,
    all_products_count: products.length,
    filters: [],
    sort_options: SORTS(lang),
    sort_by: "manual",
    default_sort_by: "manual",
    featured_image: image ? { src: `${base}/assets/${image}`, width: 1600, height: 2000, alt: title, aspect_ratio: 0.8 } : products[0]?.featured_image ?? null,
    image: image ? { src: `${base}/assets/${image}`, width: 1600, height: 2000, alt: title, aspect_ratio: 0.8 } : products[0]?.featured_image ?? null,
  };
}

function buildStore(opts: PreviewOptions, current: { product?: string; collection?: string } = {}) {
  const { spec, base } = opts;
  const lang = themeLang(spec);
  const all = storeProducts(spec);
  const products = all.map((sp, pi) => productDrop(sp, pi, base));
  const byHandle = new Map(products.map((p) => [p.handle, p]));
  const product: any = (current.product && byHandle.get(current.product)) || products[0];
  const allCollection = collectionDrop("all", pick(lang, "Tous les produits", "All products"), "", products, base, undefined, lang);
  const extra = (spec.store.collections ?? []).map((c) => collectionDrop(c.handle, c.title, c.description, c.products.map((h) => byHandle.get(h)).filter(Boolean), base, c.image, lang));
  const collections: any = [...extra, allCollection];
  collections.all = allCollection;
  for (const c of extra) collections[c.handle] = c;
  const collection: any = (current.collection && collections[current.collection]) || allCollection;

  const linklists: Record<string, any> = {};
  for (const [handle, menu] of Object.entries(spec.store.menus)) {
    const toLink = (l: MenuLink, depth: number): any => ({
      title: l.title,
      url: l.url.startsWith("/") ? base + (l.url === "/" ? "/" : l.url) : l.url,
      active: false,
      links: depth < 2 ? (l.links ?? []).map((c) => toLink(c, depth + 1)) : [],
    });
    linklists[handle] = { title: menu.title, handle, links: menu.links.map((l) => toLink(l, 0)) };
  }

  // Panier : chaque ligne référence une variante par son identifiant global.
  const variantById = new Map<number, { v: any; p: any }>();
  for (const p of products) for (const v of p.variants) variantById.set(v.id, { v, p });
  const lines = opts.cart
    .map((l) => ({ l, hit: variantById.get(l.variantId) }))
    .filter((x) => x.hit && x.l.quantity > 0)
    .map(({ l, hit }, i) => {
      const { v, p } = hit!;
      const price = v.price ?? 0;
      const finalLine = l.finalLinePrice ?? price * l.quantity;
      return {
        key: l.offerGroup ? `${l.offerGroup}:${v.id}:${l.gift ? "gift" : "item"}` : `${v.id}:${i}`,
        id: v.id,
        quantity: l.quantity,
        title: p.has_only_default_variant ? p.title : `${p.title} - ${v.title}`,
        url: v.url,
        // Visuel de la variante réellement choisie (Dune, Argile, Charbon…) ; sans média propre : image du produit.
        image: v.featured_media?.preview_image ?? v.featured_media ?? p.featured_image ?? null,
        product: p,
        variant: v,
        properties: l.gift ? { _es_gift: true } : {},
        price,
        final_price: l.quantity ? Math.round(finalLine / l.quantity) : price,
        line_price: price * l.quantity,
        final_line_price: finalLine,
        url_to_remove: `${base}/cart/change?line=${i + 1}&quantity=0`,
        options_with_values: ((p.options ?? []) as string[]).map((name, oi) => ({ name, value: v.options?.[oi] ?? "" })),
      };
    });
  const cart = {
    item_count: lines.reduce((s, l) => s + l.quantity, 0),
    items: lines,
    total_price: lines.reduce((s, l) => s + l.final_line_price, 0),
    currency: { iso_code: spec.store.product.currency || "EUR" },
    note: "",
  };

  const policies = spec.store.policies.map((p) => ({ title: p.title, url: `${base}/policies/${p.handle}`, body: p.body_html }));
  const shop = {
    name: spec.store.shopName,
    url: base,
    description: spec.store.shopName,
    money_format: lang === "en" ? "€{{amount}}" : "{{amount_with_comma_separator}} €",
    customer_accounts_enabled: false,
    es_demo_contact: spec.meta?.demo?.isDemo === true && spec.meta.demo.contactTest === true,
    // Démonstration du studio : les formulaires Maison & Horizon n'envoient rien et le disent (jamais de fausse confirmation).
    es_demo: spec.meta?.demo?.isDemo === true,
    policies,
    enabled_payment_types: spec.store.paymentTypes ?? [],
    password_message: "",
    // Biens immobiliers (Maison & Horizon) : `shop.metaobjects.bien.values`, comme les métaobjets de Shopify.
    metaobjects: { bien: { values: bienDrops(spec.store.biens, base) } },
  };
  const routes = {
    root_url: `${base}/`,
    cart_url: `${base}/cart`,
    cart_add_url: `${base}/cart/add`,
    cart_change_url: `${base}/cart/change`,
    cart_update_url: `${base}/cart/update`,
    search_url: `${base}/search`,
    predictive_search_url: `${base}/search/suggest`,
    collections_url: `${base}/collections`,
    all_products_collection_url: `${base}/collections/all`,
    account_url: `${base}/account`,
    account_login_url: `${base}/account/login`,
    account_register_url: `${base}/account/register`,
    account_logout_url: `${base}/account/logout`,
    account_addresses_url: `${base}/account/addresses`,
    product_recommendations_url: `${base}/recommendations/products`,
  };
  // Réglages de type « produit » ou « collection » : l'éditeur Shopify stocke un handle, Liquid reçoit l'objet.
  const resolve = (type: string, v: unknown) => (typeof v !== "string" || !v ? null : type === "collection" ? collections[v] ?? null : type === "product" ? byHandle.get(v) ?? null : v);
  const recommendations = products.filter((p) => p.handle !== product.handle).slice(0, 8);
  return { product, products, collection, collections, linklists, cart, shop, routes, policies, resolve, recommendations };
}

function wrapSettings(values: Record<string, unknown>, base: string, schemaTypes: Map<string, string>, resolve?: (type: string, v: unknown) => unknown) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(values)) {
    const t = schemaTypes.get(k);
    if (t === "color" && typeof v === "string") out[k] = new ColorDrop(v);
    else if (t === "font_picker" && typeof v === "string") out[k] = new FontDrop(v, base);
    else if ((t === "product" || t === "collection") && resolve) out[k] = resolve(t, v);
    else if (t === "image_picker" || t === "video" || t === "product" || t === "collection" || t === "page") out[k] = v ? v : null;
    else out[k] = v;
  }
  return out;
}

// ---------------------------------------------------------------- moteur

export type RenderResult = { html: string; status: number; template: string };

/** Traductions du thème : langue de la boutique d'abord, puis la langue par défaut du thème (thèmes importés). */
const LOCALE = (files: ThemeFiles, lang: Lang) => {
  const own = (l: Lang) => [`locales/${l}.default.json`, `locales/${l}.json`, ...[...files.keys()].filter((k) => new RegExp(`^locales/${l}-[A-Za-z]+(\\.default)?\\.json$`).test(k))];
  const key = [...own(lang), ...[...files.keys()].filter((k) => /^locales\/[a-z-]+\.default\.json$/.test(k)), ...own(lang === "fr" ? "en" : "fr")].find((k) => files.has(k));
  try {
    return key ? JSON.parse(stripComment(files.get(key)!)) : {};
  } catch {
    return {};
  }
};

function translate(locale: any, key: string, vars: Record<string, unknown>) {
  let v: any = key.split(".").reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), locale);
  if (v && typeof v === "object") v = "count" in vars ? (Number(vars.count) === 1 ? v.one : v.other) : (v.other ?? v.one);
  if (typeof v !== "string") return key;
  return v.replace(/\{\{\s*(\w+)\s*\}\}/g, (_: string, name: string) => String(vars[name] ?? ""));
}

function placeholderSvg(name: string, cls: string) {
  return `<svg class="${cls}" viewBox="0 0 525 525" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="525" height="525" fill="none"/><path d="M180 330l60-80 50 60 35-40 70 60H180z" fill="currentColor" opacity=".35"/><circle cx="215" cy="215" r="24" fill="currentColor" opacity=".35"/><title>${name}</title></svg>`;
}

function imageSrc(input: unknown): string | null {
  if (!input) return null;
  if (typeof input === "string") return input;
  if (typeof input === "object" && "src" in (input as any)) return (input as any).src;
  return null;
}

function withWidth(url: string, w: number) {
  return url.includes("?") ? `${url}&width=${w}` : `${url}?width=${w}`;
}

/** Limites du moteur d'aperçu (exportées pour les tests). */
export const LIQUID_LIMITS = { renderLimit: 5_000, memoryLimit: 64_000_000, parseLimit: 4_000_000 } as const;

/** Erreur d'une limite de rendu Liquid (temps, mémoire, taille). */
export const isLiquidLimitError = (e: unknown) => /limit exceeded/i.test(String((e as Error)?.message ?? e));

export function createEngine(files: ThemeFiles, base: string, lang: Lang = "fr") {
  const locale = LOCALE(files, lang);
  const norm = (p: string) => p.replace(/^\/+/, "");
  const liquid = new Liquid({
    fs: {
      exists: async (f) => files.has(norm(f)),
      existsSync: (f) => files.has(norm(f)),
      readFile: async (f) => files.get(norm(f)) ?? "",
      readFileSync: (f) => files.get(norm(f)) ?? "",
      resolve: (dir, file, ext) => path.posix.join(dir, file.endsWith(ext) ? file : file + ext),
      contains: async () => true,
      containsSync: () => true,
      dirname: (f) => path.posix.dirname(f),
      sep: "/",
    },
    root: ["/"],
    partials: ["/snippets"],
    layouts: ["/layout"],
    extname: ".liquid",
    cache: true,
    dynamicPartials: true,
    strictFilters: false,
    strictVariables: false,
    ownPropertyOnly: false,
    lenientIf: true,
    jsTruthy: false,
    timezoneOffset: "Europe/Paris",
    // Bornes de rendu (une section écrite à la main ne doit jamais bloquer le serveur) : temps par rendu,
    // allocations (boucles, plages, chaînes) et taille des gabarits analysés.
    ...LIQUID_LIMITS,
  });

  // ----- balises Shopify
  // {% doc %} … {% enddoc %} (documentation des extraits, thèmes Shopify récents) : ignoré au rendu.
  liquid.registerTag("doc", {
    parse(_token: TagToken, remain: TopLevelToken[]) {
      while (remain.length) {
        const t = remain.shift() as any;
        if (t.name === "enddoc") return;
      }
    },
    render() {
      return "";
    },
  } as any);
  liquid.registerTag("schema", {
    parse(_token: TagToken, remain: TopLevelToken[]) {
      while (remain.length) {
        const t = remain.shift() as any;
        if (t.name === "endschema") return;
      }
    },
    render() {
      return "";
    },
  } as any);
  for (const raw of ["stylesheet", "javascript"]) {
    liquid.registerTag(raw, {
      parse(_token: TagToken, remain: TopLevelToken[]) {
        const parts: string[] = [];
        while (remain.length) {
          const t = remain.shift() as any;
          if (t.name === `end${raw}`) break;
          parts.push(t.getText());
        }
        (this as any).content = parts.join("");
      },
      render(ctx: Context) {
        const content = (this as any).content as string;
        const bag = (ctx.getAll() as any).__collected as { css: string[]; js: string[] } | undefined;
        if (bag) (raw === "stylesheet" ? bag.css : bag.js).push(content);
        return "";
      },
    } as any);
  }
  liquid.registerTag("style", {
    parse(this: any, _token: TagToken, remain: TopLevelToken[]) {
      this.tpls = [] as Template[];
      const stream = this.liquid.parser.parseStream(remain);
      stream
        .on("tag:endstyle", () => stream.stop())
        .on("template", (tpl: Template) => this.tpls.push(tpl))
        .on("end", () => {
          throw new Error(L("La balise style n'est pas fermée.", "The style tag isn't closed."));
        });
      stream.start();
    },
    *render(this: any, ctx: Context, emitter: Emitter) {
      emitter.write("<style data-shopify>");
      yield this.liquid.renderer.renderTemplates(this.tpls, ctx, emitter);
      emitter.write("</style>");
    },
  } as any);

  liquid.registerTag("form", {
    parse(this: any, token: TagToken, remain: TopLevelToken[]) {
      const m = token.args.match(/^\s*('[^']*'|"[^"]*")\s*(?:,\s*([A-Za-z_][\w.]*)\s*(?=,|$))?\s*,?\s*([\s\S]*)$/);
      this.formType = m ? m[1].slice(1, -1) : "form";
      this.objectExpr = m?.[2] ?? null;
      this.hash = new Hash(m?.[3] ?? "");
      this.tpls = [] as Template[];
      const stream = this.liquid.parser.parseStream(remain);
      stream
        .on("tag:endform", () => stream.stop())
        .on("template", (tpl: Template) => this.tpls.push(tpl))
        .on("end", () => {
          throw new Error(L("La balise form n'est pas fermée.", "The form tag isn't closed."));
        });
      stream.start();
    },
    *render(this: any, ctx: Context, emitter: Emitter) {
      const attrs: Record<string, unknown> = yield this.hash.render(ctx);
      const actions: Record<string, string> = {
        product: `${base}/cart/add`,
        contact: `${base}/contact#contact_form`,
        customer: `${base}/contact#newsletter`,
        customer_login: `${base}/account/login`,
        create_customer: `${base}/account`,
        recover_customer_password: `${base}/account/recover`,
        customer_address: `${base}/account/addresses`,
        storefront_password: `${base}/password`,
        activate_customer_password: `${base}/account/activate`,
        reset_customer_password: `${base}/account/reset`,
      };
      const html = Object.entries(attrs)
        .filter(([, v]) => v !== undefined && v !== null && v !== false)
        .map(([k, v]) => ` ${k}="${String(v).replace(/"/g, "&quot;")}"`)
        .join("");
      emitter.write(`<form method="post" action="${actions[this.formType] ?? base}" accept-charset="UTF-8"${this.formType === "product" ? ' enctype="multipart/form-data"' : ""}${html}><input type="hidden" name="form_type" value="${this.formType}"><input type="hidden" name="utf8" value="✓">`);
      // Site publié uniquement : retour d'un envoi sans script (?contact_posted=true, comme Shopify) → état « envoyé » du thème.
      const posted = this.formType === "contact" && !!(ctx.globals as Record<string, unknown> | undefined)?.__contactPosted;
      ctx.push({ form: { errors: null, "posted_successfully?": posted, posted_successfully: posted, password_needed: true, email: "", name: "", body: "", phone: "", set_as_default_checkbox: '<input type="checkbox" name="address[default]" value="1">' } });
      yield this.liquid.renderer.renderTemplates(this.tpls, ctx, emitter);
      ctx.pop();
      emitter.write("</form>");
    },
  } as any);

  liquid.registerTag("paginate", {
    parse(this: any, token: TagToken, remain: TopLevelToken[]) {
      this.tpls = [] as Template[];
      const stream = this.liquid.parser.parseStream(remain);
      stream
        .on("tag:endpaginate", () => stream.stop())
        .on("template", (tpl: Template) => this.tpls.push(tpl))
        .on("end", () => {
          throw new Error(L("La balise paginate n'est pas fermée.", "The paginate tag isn't closed."));
        });
      stream.start();
      this.args = token.args;
    },
    *render(this: any, ctx: Context, emitter: Emitter) {
      ctx.push({ paginate: { current_page: 1, pages: 1, items: 0, parts: [], previous: null, next: null, page_size: 16 } });
      yield this.liquid.renderer.renderTemplates(this.tpls, ctx, emitter);
      ctx.pop();
    },
  } as any);

  const renderSection = function* (this: any, ctx: Context, emitter: Emitter, id: string, inst: SectionInstance, where: string) {
    const engine = this.liquid as Liquid;
    yield* renderSectionGen(engine, ctx, emitter, files, id, inst, where);
  };

  liquid.registerTag("section", {
    parse(this: any, token: TagToken) {
      this.name = new Tokenizer(token.args).readValue()?.getText().replace(/^['"]|['"]$/g, "") ?? "";
    },
    *render(this: any, ctx: Context, emitter: Emitter) {
      yield* renderSection.call(this, ctx, emitter, this.name, { type: this.name, settings: {} }, "static");
    },
  } as any);
  liquid.registerTag("sections", {
    parse(this: any, token: TagToken) {
      this.name = new Tokenizer(token.args).readValue()?.getText().replace(/^['"]|['"]$/g, "") ?? "";
    },
    *render(this: any, ctx: Context, emitter: Emitter) {
      const raw = files.get(`sections/${this.name}.json`);
      if (!raw) return;
      const group = JSON.parse(stripComment(raw));
      for (const id of group.order as string[]) {
        const inst = group.sections[id];
        if (!inst || inst.disabled) continue;
        yield* renderSection.call(this, ctx, emitter, id, inst, `group:${this.name.replace(/-group$/, "")}`);
      }
    },
  } as any);

  // ----- filtres Shopify
  const f = (name: string, fn: (...args: any[]) => unknown) => liquid.registerFilter(name, fn);
  f("asset_url", (name: string) => `${base}/assets/${name}`);
  f("shopify_asset_url", (name: string) => `${base}/assets/${name}`);
  f("stylesheet_tag", (url: string) => `<link href="${url}" rel="stylesheet" type="text/css" media="all">`);
  f("script_tag", (url: string) => `<script src="${url}" defer></script>`);
  f("image_url", (input: unknown, ...args: any[]) => {
    const src = imageSrc(input);
    if (!src) return "";
    const opts = Object.fromEntries(args.filter(Array.isArray));
    return opts.width ? withWidth(src, Number(opts.width)) : src;
  });
  f("img_url", (input: unknown) => imageSrc(input) ?? "");
  f("image_tag", (url: string, ...args: any[]) => {
    if (!url) return "";
    const o: Record<string, any> = Object.fromEntries(args.filter(Array.isArray));
    const clean = url.replace(/[?&]width=\d+/, "");
    const widths = String(o.widths ?? "").split(",").map((w) => Number(w.trim())).filter(Boolean);
    const srcset = widths.length ? ` srcset="${widths.map((w) => `${withWidth(clean, w)} ${w}w`).join(", ")}"` : "";
    const attr = (k: string, v: unknown) => (v === undefined || v === null || v === "" ? "" : ` ${k}="${String(v).replace(/"/g, "&quot;")}"`);
    return `<img src="${url}"${srcset}${attr("sizes", o.sizes)} alt="${String(o.alt ?? "").replace(/"/g, "&quot;")}"${attr("class", o.class)}${attr("loading", o.loading ?? "lazy")}${attr("fetchpriority", o.fetchpriority)} decoding="async">`;
  });
  f("placeholder_svg_tag", (name: string, cls = "") => placeholderSvg(name, cls));
  f("money", (c: unknown) => money(c, lang));
  // Comme Shopify : « 129 € » pour un montant rond, « 12,50 € » sinon.
  f("money_without_trailing_zeros", (c: unknown) => money(c, lang).replace(/[.,]00(?=\D*$)/, ""));
  f("money_with_currency", (c: unknown) => (c === null || c === undefined ? priceToSet(lang) : `${money(c, lang)} EUR`));
  f("money_without_currency", (c: unknown) => (c === null || c === undefined ? "" : lang === "en" ? (Number(c) / 100).toFixed(2) : (Number(c) / 100).toFixed(2).replace(".", ",")));
  f("t", (key: string, ...args: any[]) => translate(locale, key, Object.fromEntries(args.filter(Array.isArray))));
  f("font_face", (font: unknown) => {
    if (!(font instanceof FontDrop)) return "";
    return `@font-face { font-family: ${font.family}; font-weight: ${font.weight}; font-style: ${font.style}; font-display: swap; src: url("${font.file()}") format("truetype"); }`;
  });
  f("font_modify", (font: unknown, prop: string, value: string) => {
    if (!(font instanceof FontDrop)) return font;
    if (prop === "weight") {
      const w = value === "bold" ? 7 : value === "bolder" ? Math.min(9, font.weight / 100 + 3) : Number(value) / 100;
      return new FontDrop(`${font.key}_${font.style === "italic" ? "i" : "n"}${Math.round(w)}`, base);
    }
    if (prop === "style") return new FontDrop(`${font.key}_${value === "italic" ? "i" : "n"}${Math.round(font.weight / 100)}`, base);
    return font;
  });
  f("font_url", (font: unknown) => (font instanceof FontDrop ? font.file() : ""));
  f("default_errors", (e: unknown) => (e ? `<ul><li>${String(e)}</li></ul>` : ""));
  f("payment_type_svg_tag", (type: string, ...args: any[]) => {
    const o: Record<string, any> = Object.fromEntries(args.filter(Array.isArray));
    const label: Record<string, string> = { visa: "VISA", master: "MC", american_express: "AMEX", paypal: "PayPal", apple_pay: "Pay", google_pay: "GPay" };
    return `<svg class="${o.class ?? ""}" viewBox="0 0 38 24" width="38" height="24" role="img" aria-label="${type}"><rect x=".5" y=".5" width="37" height="23" rx="3" fill="#fff" stroke="#ccc"/><text x="19" y="15.5" text-anchor="middle" font-size="7" font-family="Arial" font-weight="700" fill="#333">${label[type] ?? type}</text></svg>`;
  });
  // Aperçu : Shopify ajoute lui-même ses boutons de paiement accéléré sur la boutique en ligne ; ici une simple mention, jamais un faux bouton.
  f("payment_button", () => `<p class="shopify-payment-button es-express-note">${pick(lang, "Paiement accéléré (Shop Pay, Apple Pay…) : ajouté par Shopify sur la boutique en ligne.", "Express checkout (Shop Pay, Apple Pay…): added by Shopify on the live store.")}</p>`);
  f("handleize", (s: string) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
  f("handle", (s: string) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-"));
  f("link_to", (text: string, url: string) => `<a href="${url}">${text}</a>`);
  f("within", (url: string) => url);
  f("time_tag", (d: unknown) => {
    const date = d ? new Date(String(d)) : new Date();
    return `<time datetime="${date.toISOString()}">${date.toLocaleDateString(lang === "en" ? "en-US" : intlLocale(lang), { day: "numeric", month: "long", year: "numeric" })}</time>`;
  });
  f("format_address", () => "");
  f("format_code", (s: string) => s);
  f("video_tag", () => "");
  f("external_video_tag", () => "");
  f("media_tag", () => "");
  f("structured_data", () => "");
  f("color_modify", (c: unknown) => c);
  // Filtres Shopify courants des thèmes importés (Dawn et dérivés).
  const hexOf = (c: unknown) => (c instanceof ColorDrop ? c : new ColorDrop(String(c ?? "#000000")));
  const toHex = (r: number, g: number, b: number) => "#" + [r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0")).join("");
  f("color_brightness", (c: unknown) => { const d = hexOf(c); return Math.round((d.red * 299 + d.green * 587 + d.blue * 114) / 1000); });
  f("color_mix", (a: unknown, b: unknown, w: unknown) => { const x = hexOf(a), y = hexOf(b), k = Number(w ?? 50) / 100; return toHex(x.red * k + y.red * (1 - k), x.green * k + y.green * (1 - k), x.blue * k + y.blue * (1 - k)); });
  f("color_lighten", (c: unknown, n: unknown) => { const d = hexOf(c), k = Number(n ?? 0) / 100; return toHex(d.red + (255 - d.red) * k, d.green + (255 - d.green) * k, d.blue + (255 - d.blue) * k); });
  f("color_darken", (c: unknown, n: unknown) => { const d = hexOf(c), k = 1 - Number(n ?? 0) / 100; return toHex(d.red * k, d.green * k, d.blue * k); });
  // Rapport de contraste WCAG entre deux couleurs (filtre Shopify `color_contrast`) : sert au thème pour dériver des accents lisibles.
  const lum = (d: { red: number; green: number; blue: number }) => [d.red, d.green, d.blue].map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }).reduce((acc, x, i) => acc + x * [0.2126, 0.7152, 0.0722][i], 0);
  f("color_contrast", (a: unknown, b: unknown) => { const l1 = lum(hexOf(a)), l2 = lum(hexOf(b)); return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100; });
  for (const n of ["color_saturate", "color_desaturate", "color_to_hex"]) f(n, (c: unknown) => hexOf(c).hex);
  f("color_to_hsl", (c: unknown) => { const d = hexOf(c); const r = d.red / 255, g = d.green / 255, b = d.blue / 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); const l = (mx + mn) / 2; let h = 0, s2 = 0; if (mx !== mn) { const dd = mx - mn; s2 = l > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn); h = mx === r ? (g - b) / dd + (g < b ? 6 : 0) : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4; h *= 60; } return `hsl(${Math.round(h)}, ${Math.round(s2 * 100)}%, ${Math.round(l * 100)}%)`; });
  f("inline_asset_content", (name: string) => files.get(`assets/${name}`) ?? "");
  f("payment_terms", () => "");
  // Données d'événement Shopify (analytics) : JSON minimal, inutile dans l'aperçu.
  f("standard_event_data", (v: any, kind?: string) => JSON.stringify({ event: kind ?? "view", id: v?.id ?? null }));
  f("item_count_for_variant", (cart: any, vid: unknown) => (cart?.items ?? []).filter((i: any) => String(i.id) === String(vid)).reduce((n: number, i: any) => n + Number(i.quantity || 0), 0));
  f("weight_with_unit", (w: unknown) => (w ? `${Number(w) / 1000} kg` : ""));
  f("unit_price_with_measurement", () => "");
  f("highlight", (s: unknown) => s);
  f("pluralize", (n: unknown, one: string, many: string) => (Number(n) === 1 ? one : many));
  f("link_to_tag", (tag: unknown) => `<a href="#">${tag}</a>`);
  f("customer_login_link", (t: unknown) => `<a href="/account/login">${t}</a>`);
  f("metafield_tag", () => "");
  f("metafield_text", () => "");
  f("preload_tag", () => "");
  f("global_asset_url", (n: string) => `${base}/assets/${n}`);
  f("file_url", (n: string) => `${base}/assets/${n}`);
  f("file_img_url", (n: string) => `${base}/assets/${n}`);
  f("asset_img_url", (n: string) => `${base}/assets/${n}`);
  f("color_to_rgb", (c: unknown) => {
    const d = c instanceof ColorDrop ? c : new ColorDrop(String(c));
    return `rgb(${d.red}, ${d.green}, ${d.blue})`;
  });

  return liquid;
}

function stripComment(s: string) {
  return s.replace(/^\s*\/\*[\s\S]*?\*\/\s*/, "");
}

/** Schéma d'une section, valeurs par défaut « t:… » traduites avec les fichiers de langue du thème (comme Shopify). */
const translators = new WeakMap<ThemeFiles, Map<Lang, (v: unknown) => unknown>>();
function sectionSchemaOf(files: ThemeFiles, source: string, lang: Lang) {
  let byLang = translators.get(files);
  if (!byLang) translators.set(files, (byLang = new Map()));
  let tr = byLang.get(lang);
  if (!tr) byLang.set(lang, (tr = schemaTranslator(files, lang)));
  return importedSectionSchema(source, tr);
}

function* renderSectionGen(engine: Liquid, ctx: Context, emitter: Emitter, files: ThemeFiles, id: string, inst: SectionInstance, where: string): Generator<any, void, any> {
  const source = files.get(`sections/${inst.type}.liquid`);
  if (!source) {
    emitter.write(`<!-- section introuvable : ${inst.type} -->`);
    return;
  }
  const schema = sectionSchemaOf(files, source, ((ctx.getAll() as any).__lang as Lang | undefined) ?? "fr") ?? { name: inst.type, settings: [], blocks: [] };
  const base = (ctx.getAll() as any).__base as string;
  const resolve = (ctx.getAll() as any).__resolve as ((type: string, v: unknown) => unknown) | undefined;
  const types = new Map<string, string>();
  for (const s of schema.settings) if (s.id) types.set(s.id, s.type);
  const sectionSettings = { ...inst.settings };
  if (["purchase-offers","ed-finishes","featured-purchase"].includes(inst.type) && sectionSettings.product_target) sectionSettings.product = (ctx.getAll() as any).__purchaseTargets?.[String(sectionSettings.product_target)] ?? "";
  const settings = wrapSettings(withDefaults(schema.settings, sectionSettings), base, types, resolve);
  const blocks = (inst.block_order ?? Object.keys(inst.blocks ?? {}))
    .map((bid) => ({ bid, b: inst.blocks?.[bid] }))
    .filter((x) => x.b && !x.b.disabled)
    .map(({ bid, b }) => {
      const bs = schema.blocks.find((x) => x.type === b!.type);
      const blockSettings = { ...b!.settings };
      if (b!.type === "threshold_gift") blockSettings.gift_handle = (ctx.getAll() as any).__purchaseTargets?.[String(b!.settings.gift_target)] ?? "";
      const btypes = new Map<string, string>();
      for (const s of bs?.settings ?? []) if (s.id) btypes.set(s.id, s.type);
      return {
        id: bid,
        type: b!.type,
        settings: wrapSettings(withDefaults(bs?.settings, blockSettings), base, btypes, resolve),
        shopify_attributes: `data-es-block="${bid}"`,
      };
    });
  const sectionId = where === "static" ? id : `template--es__${id}`;
  const tpl = engine.parse(source, `sections/${inst.type}.liquid`);
  const cls = (source.match(/"class"\s*:\s*"([^"]+)"/) ?? [])[1] ?? "";
  emitter.write(`<div id="shopify-section-${sectionId}" class="shopify-section ${cls}" data-es-section="${where}:${id}" data-es-type="${inst.type}">`);
  const sectionDrop = { id: sectionId, settings, blocks, location: where };
  ctx.push({ section: sectionDrop });
  // Comme sur Shopify, « section » (et les objets globaux) restent visibles dans les extraits {% render %}.
  const g = ctx.globals as Record<string, unknown>;
  const prevSection = g.section;
  g.section = sectionDrop;
  yield engine.renderer.renderTemplates(tpl, ctx, emitter);
  g.section = prevSection;
  ctx.pop();
  emitter.write(`</div>`);
}

// ---------------------------------------------------------------- routage

export type Route = { template: string; status: number; handle?: string; pageSuffix?: string; search?: string };

export function routeFor(spec: ThemeSpec, pathname: string, search: URLSearchParams): Route {
  const p = pathname.replace(/\/+$/, "") || "/";
  if (p === "/") return { template: "index", status: 200 };
  let m = p.match(/^\/products\/([^/]+)$/);
  if (m) {
    const prod = storeProducts(spec).find((x) => x.handle === m![1]);
    if (!prod) return { template: "404", status: 404 };
    // Mise en page propre au produit si elle existe encore ; sinon la fiche produit commune.
    const t = prod.template_suffix && spec.templates[`product.${prod.template_suffix}`] ? `product.${prod.template_suffix}` : "product";
    return { template: t, status: 200, handle: m[1] };
  }
  if (p === "/collections") return { template: "list-collections", status: 200 };
  m = p.match(/^\/collections\/([^/]+)(?:\/products\/([^/]+))?$/);
  if (m) {
    if (m[2]) return routeFor(spec, `/products/${m[2]}`, search);
    const known = m[1] === "all" || (spec.store.collections ?? []).some((c) => c.handle === m![1]);
    return known ? { template: "collection", status: 200, handle: m[1] } : { template: "404", status: 404 };
  }
  if (p === "/search") return { template: "search", status: 200, search: search.get("q") ?? "" };
  if (p === "/cart") return { template: "cart", status: 200 };
  // Fiche d'un bien immobilier (Maison & Horizon) : page du métaobjet « bien », comme dans Shopify.
  m = p.match(/^\/pages\/bien\/([^/]+)$/);
  if (m) {
    const bien = (spec.store.biens ?? []).find((b) => b.handle === m![1]);
    return bien && spec.templates["metaobject/bien"] ? { template: "metaobject/bien", status: 200, handle: bien.handle } : { template: "404", status: 404 };
  }
  m = p.match(/^\/pages\/([^/]+)$/);
  if (m) {
    const page = spec.store.pages.find((x) => x.handle === m![1]);
    if (!page) return { template: "404", status: 404 };
    const t = page.template_suffix && spec.templates[`page.${page.template_suffix}`] ? `page.${page.template_suffix}` : "page";
    return { template: t, status: 200, handle: page.handle };
  }
  m = p.match(/^\/policies\/([^/]+)$/);
  if (m) return !spec.templates["404"] || (spec.store.policies ?? []).some((p) => p.handle === m![1]) ? { template: "page", status: 200, handle: `policy:${m[1]}` } : { template: "404", status: 404 };
  // Les vrais articles du client (contenus/articles.ts) : une adresse inconnue n'affiche jamais une page vide.
  m = p.match(/^\/blogs\/[^/]+\/([^/]+)$/);
  if (m && spec.store.articles) return spec.store.articles.some((a) => a.handle === m![1]) ? { template: "article", status: 200, handle: m[1] } : { template: "404", status: 404 };
  if (p.startsWith("/blogs")) return { template: p.split("/").length > 3 ? "article" : "blog", status: 200 };
  if (p === "/password") return { template: "password", status: 200 };
  return { template: "404", status: 404 };
}

/** Réglages globaux du thème (défauts du schéma + settings_data) : les mêmes pour la page entière et les sections rechargées (tiroir du panier). */
function globalSettingsFor(files: ThemeFiles, base: string): Record<string, any> {
  const settingsSchemaRaw = JSON.parse(files.get("config/settings_schema.json") || "[]");
  const gtypes = new Map<string, string>();
  for (const g of settingsSchemaRaw) for (const s of g.settings ?? []) if (s.id) gtypes.set(s.id, s.type);
  const settingsData = JSON.parse(stripComment(files.get("config/settings_data.json") || "{}")).current ?? {};
  const defaults: Record<string, unknown> = {};
  for (const g of settingsSchemaRaw) for (const s of g.settings ?? []) if (s.id && s.default !== undefined) defaults[s.id] = s.default;
  const globalSettings = wrapSettings({ ...defaults, ...settingsData }, base, gtypes);
  const schemes = (settingsData.color_schemes ?? {}) as Record<string, { settings: Record<string, string> }>;
  globalSettings.color_schemes = Object.entries(schemes).map(([sid, sc]) => ({
    id: sid,
    settings: Object.fromEntries(Object.entries(sc.settings).map(([k, v]) => [k, new ColorDrop(v)])),
  }));
  return globalSettings;
}

export async function renderPage(opts: PreviewOptions, pathname: string, search: URLSearchParams): Promise<RenderResult> {
  const files = opts.files ?? compileTheme(opts.spec);
  const lang = themeLang(opts.spec);
  const engine = createEngine(files, opts.base, lang);
  const route = routeFor(opts.spec, pathname, search);
  const tplKey = route.template;
  const store = buildStore(opts, { product: tplKey === "product" || tplKey.startsWith("product.") ? route.handle : undefined, collection: tplKey === "collection" ? route.handle : undefined });
  const templateRaw = files.get(`templates/${tplKey}.json`);
  const template = templateRaw ? JSON.parse(stripComment(templateRaw)) : { sections: {}, order: [] };

  const globalSettings = globalSettingsFor(files, opts.base);

  let page: any = null;
  let metaobject: any = null;
  // Accueil : titre pour Google (Theme V2) quand il existe, sinon le nom de la boutique.
  let pageTitle = tplKey === "index" && opts.spec.store.seo?.title ? opts.spec.store.seo.title : opts.spec.store.shopName;
  let seoDescription: string | null = tplKey === "index" ? opts.spec.store.seo?.description || null : null;
  if (route.handle?.startsWith("policy:")) {
    const pol = store.policies.find((p) => p.url.endsWith(route.handle!.slice(7)));
    page = { title: pol?.title ?? pick(lang, "Politique", "Policy"), content: pol?.body ?? "", handle: route.handle };
    pageTitle = page.title;
  } else if (tplKey.startsWith("page")) {
    const sp = opts.spec.store.pages.find((x) => x.handle === route.handle);
    if (sp) page = { title: sp.title, content: sp.body_html, handle: sp.handle, url: `${opts.base}/pages/${sp.handle}`, template_suffix: sp.template_suffix };
    pageTitle = sp?.seo?.title || sp?.title || pageTitle;
    seoDescription = sp?.seo?.description || null;
  } else if (tplKey === "metaobject/bien") {
    metaobject = (store.shop.metaobjects.bien.values as any[]).find((b) => b.system.handle === route.handle) ?? null;
    if (metaobject) {
      pageTitle = `${metaobject.titre.value} | ${opts.spec.store.shopName}`;
      seoDescription = String(metaobject.accroche.value || metaobject.description.value).slice(0, 160) || null;
    }
  } else if (tplKey === "product" || tplKey.startsWith("product.")) {
    const product = storeProducts(opts.spec).find((p) => p.handle === route.handle);
    pageTitle = product?.seo?.title || store.product.title;
    seoDescription = product?.seo?.description || null;
  }
  else if (tplKey === "collection") {
    pageTitle = store.collection.title;
    // Description propre de la collection quand elle existe (sinon la description du produit principal, comme avant).
    seoDescription = String(store.collection.description ?? "").replace(/<[^>]+>/g, " ").trim() || null;
  }
  const articles = (opts.spec.store.articles ?? []).map((a) => ({
    id: a.id, title: a.title, handle: a.handle, url: `${opts.base}/blogs/journal/${a.handle}`, image: a.image ? `${opts.base}/assets/${a.image}` : null, published_at: new Date(a.publishedAt).toISOString(), created_at: new Date(a.publishedAt).toISOString(),
    author: opts.spec.store.shopName, tags: a.tags, excerpt: a.excerpt, excerpt_or_content: a.excerpt || a.content, content: a.content, comments_enabled: false, comments: [], comments_count: 0,
  }));
  const blog = { id: 1, title: "Journal", handle: "journal", articles, articles_count: articles.length, all_tags: [...new Set(articles.flatMap((a) => a.tags))], url: `${opts.base}/blogs/journal` };
  const article = tplKey === "article" ? articles.find((a) => a.handle === route.handle) ?? null : null;
  if (tplKey === "blog" && articles.length) pageTitle = `${blog.title} | ${opts.spec.store.shopName}`;
  if (article) {
    const seo = opts.spec.store.articles!.find((a) => a.handle === route.handle)!.seo;
    pageTitle = seo.title || article.title;
    seoDescription = seo.description || article.excerpt || null;
  }
  if (tplKey === "404") pageTitle = pick(lang, "Page introuvable", "Page not found");

  const q = route.search ?? "";
  const results = q ? store.products.filter((p: any) => `${p.title} ${p.description}`.toLowerCase().includes(q.toLowerCase())).map((p: any) => ({ ...p, object_type: "product" })) : [];
  const collected = { css: [] as string[], js: [] as string[] };
  const scope: Record<string, unknown> = {
    __base: opts.base,
    __lang: lang,
    __collected: collected,
    __resolve: store.resolve,
    settings: globalSettings,
    shop: store.shop,
    routes: store.routes,
    linklists: store.linklists,
    collections: store.collections,
    collection: tplKey === "collection" ? store.collection : null,
    product: tplKey === "product" || tplKey.startsWith("product.") ? store.product : null,
    cart: store.cart,
    page,
    metaobject,
    blog,
    // Articles « Exemple » pour l'aperçu du studio uniquement (section featured-blog) ; jamais dans le thème exporté.
    blogs: articles.length ? { news: blog, journal: blog } : opts.publicOrigin ? {} : sampleBlogs(opts.spec, opts.base, lang),
    article,
    search: { performed: !!q, terms: q, results, results_count: results.length },
    recommendations: { performed: store.recommendations.length > 0, products: store.recommendations, products_count: store.recommendations.length },
    all_products: Object.fromEntries(store.products.map((p: any) => [p.handle, p])),
    __purchaseTargets: purchaseTargetHandles(opts.spec),
    customer: null,
    request: { page_type: tplKey.split(".")[0], locale: { iso_code: lang }, origin: opts.publicOrigin ?? "", design_mode: !!opts.designMode, path: pathname, host: opts.publicOrigin ? new URL(opts.publicOrigin).host : "apercu" },
    template: { name: tplKey.split(".")[0], suffix: tplKey.includes(".") ? tplKey.split(".")[1] : null, directory: null },
    canonical_url: `${opts.publicOrigin ?? opts.base}${pathname}`,
    page_title: pageTitle,
    page_description: seoDescription ?? (tplKey === "product" || tplKey.startsWith("product.") ? store.product.description : opts.spec.store.product.description_html).replace(/<[^>]+>/g, " ").slice(0, 160),
    page_image: null,
    // Objet global attendu par les scripts des thèmes Shopify (Dawn : global.js, cart, animations).
    content_for_header: `<script>window.Shopify=window.Shopify||{designMode:false,locale:"${lang}",country:"FR",currency:{active:"EUR",rate:"1.0"},routes:{root:"${opts.base}/"},shop:${opts.publicOrigin ? JSON.stringify(new URL(opts.publicOrigin).host).replace(/</g, "\\u003c") : '"apercu"'},theme:{name:"${opts.publicOrigin ? "site" : pick(lang, "aperçu", "preview")}"}};</script>`,
    current_page: 1,
    current_tags: null,
    additional_checkout_buttons: false,
    all_country_option_tags: '<option value="France">France</option>',
    "powered_by_link": "",
    __contactPosted: !!opts.publicOrigin && search.get("contact_posted") === "true",
  };

  // Contenu de la page : sections du gabarit JSON.
  const ctxRender = async (source: string, file: string, extra: Record<string, unknown> = {}) => engine.parseAndRender(source, { ...scope, ...extra }, { globals: { ...scope, ...extra } } as any);
  const parts: string[] = [];
  for (const id of template.order as string[]) {
    const inst = template.sections[id];
    if (!inst || inst.disabled) continue;
    try {
      parts.push(await renderSectionStandalone(engine, files, scope, id, inst, tplKey));
    } catch (e) {
      // Section trop lourde (boucles démesurées…) : elle est omise de l'aperçu, le reste de la page s'affiche.
      if (!isLiquidLimitError(e)) throw e;
      parts.push(`<!-- section ${String(id).replace(/--/g, "")} : rendu interrompu (trop lourd) -->`);
    }
  }
  const content = parts.join("\n");
  if (template.layout === false) return { html: content, status: route.status, template: tplKey };
  const layoutName = typeof template.layout === "string" ? template.layout : "theme";
  const layoutSrc = files.get(`layout/${layoutName}.liquid`) ?? files.get("layout/theme.liquid")!;
  let html = await ctxRender(layoutSrc, `layout/${layoutName}.liquid`, { content_for_layout: content });
  // Aperçu du studio : page privée, jamais indexée (le thème exporté vers la plateforme n'a pas cette balise, le site publié non plus).
  if (!opts.publicOrigin) html = html.replace("</head>", '<meta name="robots" content="noindex, nofollow"></head>');
  // Remplacement par fonction : le code des sections peut contenir « $$ » ou « $' », motifs spéciaux de String.replace.
  if (collected.css.length) html = html.replace("</head>", () => `<style data-section-styles>${collected.css.join("\n")}</style></head>`);
  if (collected.js.length) html = html.replace("</body>", () => `<script>${collected.js.join("\n")}</script></body>`);
  html = rewriteLinks(html, opts.base);
  // Sources dynamiques des réglages (« {{ product.vendor }} » saisi dans l'éditeur Shopify) : résolues pour l'aperçu.
  html = html.replace(/\{\{\s*((?:product|shop|collection|page)(?:\.[a-z_]+)+)\s*\}\}/g, (all: string, path: string) => {
    let v: any = scope;
    for (const k of path.split(".")) v = v?.[k];
    return v == null || typeof v === "object" ? all : String(v);
  });
  return { html, status: route.status, template: tplKey };
}

export async function renderSectionStandalone(engine: Liquid, files: ThemeFiles, scope: Record<string, unknown>, id: string, inst: SectionInstance, where: string): Promise<string> {
  const ctxModule = await import("liquidjs");
  const ctx = new ctxModule.Context(scope, engine.options as any, { globals: { ...scope } } as any);
  const chunks: string[] = [];
  const emitter: any = {
    buffer: "",
    write(html: unknown) {
      chunks.push(typeof html === "string" ? html : html === undefined || html === null ? "" : String((html as any).valueOf?.() ?? html));
    },
  };
  const gen = renderSectionGen(engine, ctx, emitter, files, id, inst, where);
  await ctxModule.toPromise(gen as any);
  return chunks.join("");
}

/** Section seule (API de rendu de sections utilisée par le panier latéral). */
export async function renderNamedSections(opts: PreviewOptions, names: string[], pathname: string): Promise<Record<string, string>> {
  const files = opts.files ?? compileTheme(opts.spec);
  const lang = themeLang(opts.spec);
  const engine = createEngine(files, opts.base, lang);
  const store = buildStore(opts);
  const out: Record<string, string> = {};
  // Mêmes réglages globaux que la page : le tiroir rechargé garde son titre, ses bandeaux et ses totaux.
  const scope: Record<string, unknown> = { __base: opts.base, __lang: lang, __collected: { css: [], js: [] }, __resolve: store.resolve, settings: globalSettingsFor(files, opts.base), shop: store.shop, routes: store.routes, cart: store.cart, linklists: store.linklists, request: { page_type: "cart", locale: { iso_code: lang }, origin: "", design_mode: !!opts.designMode, path: pathname, host: "apercu" } };
  for (const name of names) {
    out[name] = await renderSectionStandalone(engine, files, scope, name, { type: name, settings: {} }, "static");
  }
  return out;
}

/** Préfixe les liens absolus du thème par l'adresse de l'aperçu (et les destinations des formulaires d'exemple : page
 * de confirmation de la commande, compte après connexion). */
export function rewriteLinks(html: string, base: string): string {
  return html.replace(/(href|action|data-confirm|data-success)="\/(?!\/)([^"]*)"/g, (all, attr, rest) => {
    const full = `/${rest}`;
    if (full.startsWith(base + "/") || full === base) return all;
    return `${attr}="${base}${full === "/" ? "/" : full}"`;
  // Liens d'un texte riche gardé dans un attribut (ex. ONDE, « data-texts » des étapes de la commande, posé par le script) :
  // mêmes adresses, guillemets échappés (mission #190 : « Conditions de vente » menait hors de l'aperçu).
  }).replace(/href=(&quot;|&#34;)\/(?!\/)(.*?)\1/g, (all, q: string, rest: string) => {
    const full = `/${rest}`;
    if (full.startsWith(base + "/") || full === base || !base) return all;
    return `href=${q}${base}${full}${q}`;
  });
}

export function fontFilePath(name: string): string | null {
  if (!/^[A-Za-z0-9-]+\.ttf$/.test(name)) return null;
  const p = path.join(process.cwd(), "assets", "fonts", name);
  return fs.existsSync(p) ? p : null;
}
