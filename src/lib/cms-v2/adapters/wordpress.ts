/**
 * Adaptateur WordPress / WooCommerce (CMS Engine V2) : thème de blocs installable (Apparence › Thèmes › Téléverser).
 *
 * Architecture (un seul choix, justifié) : thème de BLOCS. Chaque section du site devient un bloc dynamique
 * « Section E-COM STUDIO » dont les réglages sont des attributs (modifiables dans Apparence › Éditeur) et dont le rendu
 * utilise les MÊMES gabarits Liquid que Shopify et l'aperçu du studio (moteur PHP inclus). Le design (variables,
 * typographies, langage visuel, animations) vient des mêmes feuilles que le thème Shopify. Fiche produit, boutique,
 * panier et commande sont les blocs natifs de WooCommerce, habillés aux couleurs du site (aucun faux panier).
 */
import { storeProducts as storeProductsOf } from "../../theme/spec";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { zipSync, strToU8 } from "fflate";
import { compileTheme, themeAssetBinary, type AssetLoader } from "../../theme/compile";
import { themeLang, type SectionInstance, type ThemeSpec } from "../../theme/spec";
import { pick } from "../../i18n";
import { wooProductsCsv } from "../../theme/catalog-export";
import { designLayer, exportStylesheet } from "../design";
import { flatStrings, fontSettingsAsObjects, normalizedSection, phpTemplates, sectionJavascript, sectionSchemaOf, specSectionTypes, themeSettings, type SectionSchema } from "../liquid";
import type { ExportIssue, PlatformExport } from "../types";
import { exportProductHandle } from "../catalog";
import { FEUILLE_ACHAT, aDesPiecesTenue, fichesTenue, offrePourExport, pieceHorsShopify, scriptsAchat } from "../achat";
import type { OffreBoutique } from "../../syna-agent/custom-theme/remises";

const ROOT = process.cwd();
const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "site";
/** Texte placé dans un commentaire PHP ou CSS : la fin de commentaire ne doit jamais pouvoir s'y glisser. */
const commentSafe = (s: unknown) => String(s ?? "").replace(/\*\//g, "* /").replace(/\?>/g, "? >").replace(/[\r\n]+/g, " ");

/** Attributs d'un bloc sérialisés comme le fait WordPress (aucune séquence pouvant fermer le commentaire). */
export function blockAttrs(attrs: Record<string, unknown>): string {
  return JSON.stringify(attrs)
    .replace(/--/g, "\\u002d\\u002d")
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\\"/g, "\\u0022");
}

function sectionBlock(id: string, s: SectionInstance, schema: SectionSchema | null, onlyFor = ""): string {
  const n = normalizedSection(id, s, schema);
  const attrs: Record<string, unknown> = { type: s.type, sectionId: id, settings: n.settings, blocks: n.blocks.map((b) => ({ type: b.type, settings: b.settings })) };
  if (onlyFor) attrs.onlyFor = onlyFor;
  return `<!-- wp:es/section ${blockAttrs(attrs)} /-->`;
}

const part = (slugName: string) => `<!-- wp:template-part {"slug":"${slugName}","tagName":"div"} /-->`;
const main = (inner: string, cls = "es-main") => `<!-- wp:group {"tagName":"main","className":"${cls}","layout":{"type":"default"}} -->\n<main class="wp-block-group ${cls}" id="MainContent">${inner}</main>\n<!-- /wp:group -->`;
const page = (inner: string, cls = "es-main") => `${part("header")}\n${main(inner, cls)}\n${part("footer")}\n`;

/**
 * Ce que la loi demande sur chaque page : « Renoncer au contrat ici », « Résilier votre contrat », la phrase sur l'alcool
 * (extrait « liens-obligatoires » du thème). Shopify le pose par sa mise en page, sous le pied de page ; WordPress n'a pas
 * cette mise en page : sans ce bloc, la boutique exportée partait sans ces liens. Mêmes réglages, mêmes mots, mêmes styles.
 * Un site dessiné par SINA les porte déjà dans son propre pied de page (ses réglages sont alors vides, rien en double).
 */
function blocDesLiensObligatoires(spec: ThemeSpec, files: ReadonlyMap<string, string>): string {
  const reglages = spec.settings as Record<string, unknown>;
  const lu = (cle: string) => String(reglages[cle] ?? "").trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const renoncer = lu("withdrawal_url"), resilier = lu("cancel_url"), alcool = lu("alcohol_notice");
  if (!renoncer && !resilier && !alcool) return "";
  const mots = (JSON.parse(files.get(`locales/${themeLang(spec) === "en" ? "en" : "fr"}.default.json`) ?? files.get("locales/fr.default.json") ?? files.get("locales/en.default.json") ?? "{}") as { legal_links?: Record<string, string> }).legal_links ?? {};
  const fond = "line-height:1.5;background:var(--c-bg);color:var(--c-text)", lien = (href: string, mot: string) => href ? `<a href="${href}" rel="nofollow" style="color:inherit;text-decoration:underline;text-underline-offset:3px">${mot}</a>` : "";
  return `<!-- wp:html -->\n${alcool ? `<p class="es-lois" style="margin:0;text-align:center;padding:14px 16px 0;font-size:14px;${fond}">${alcool}</p>` : ""}${renoncer || resilier ? `<nav class="es-lois" aria-label="${mots.label ?? ""}" style="display:flex;flex-wrap:wrap;gap:6px 22px;justify-content:center;padding:14px 16px;font-size:14px;${fond}">${lien(renoncer, mots.withdrawal ?? "Renoncer au contrat ici")}${lien(resilier, mots.cancel ?? "Résilier votre contrat")}</nav>` : ""}\n<!-- /wp:html -->`;
}

export async function exportWordPress(spec: ThemeSpec, load: AssetLoader, o: { offre?: OffreBoutique | null } = {}): Promise<PlatformExport> {
  const lang = themeLang(spec);
  const t = (fr: string, en: string) => pick(lang, fr, en);
  const files = compileTheme(spec);
  const design = await designLayer(spec, files);
  const services = spec.store.business === "services";
  const themeSlug = `es-${slug(spec.store.shopName)}`;
  const issues: ExportIssue[] = [];
  const out: Record<string, Uint8Array> = {};
  const put = (p: string, data: string | Uint8Array | Buffer) => (out[p] = typeof data === "string" ? strToU8(data) : new Uint8Array(data));

  // ------------------------------------------------------------ sections exportées (gabarits utilisés)
  const used = new Set<string>();
  const adapted = new Set<string>();
  const schemas: Record<string, SectionSchema & { class?: string; hidden?: boolean }> = {};
  const schemaOf = (type: string) => {
    const src = files.get(`sections/${type}.liquid`);
    if (!src) return null;
    if (!schemas[type]) {
      const sc = sectionSchemaOf(src);
      if (!sc) return null;
      const cls = (src.match(/"class"\s*:\s*"([^"]+)"/) ?? [])[1];
      schemas[type] = { ...sc, ...(cls ? { class: cls } : {}), ...(type === "header" || type === "footer" ? { hidden: true } : {}) };
    }
    used.add(type);
    return schemas[type];
  };
  const render = (container: { order: string[]; sections: Record<string, SectionInstance> }, where: string, keep: (s: SectionInstance) => boolean = () => true, onlyFor = "") =>
    container.order
      .filter((id) => container.sections[id] && !container.sections[id].disabled && keep(container.sections[id]))
      .map((id) => {
        const s = container.sections[id];
        // Produit à acheter sur une page : le bloc d'achat natif de WooCommerce (galerie, déclinaisons, stock, quantité,
        // panier réels), retrouvé par le SKU du produit importé (= son adresse dans le studio). Le formulaire d'achat
        // Shopify ne fonctionnerait pas dans WordPress.
        if (s.type === "featured-product") {
          const handle = exportProductHandle(spec, s);
          if (services) return "";
          if (!handle || !storeProductsOf(spec).some(p => p.handle === handle)) {
            issues.push({ code: "product_target_missing", severity: "blocking", detail: `${where}/${id} : produit cible absent, aucun produit de remplacement.` });
            return "";
          }
          adapted.add("featured-product");
          return `<!-- wp:group {"className":"es-wc es-wc-featured","layout":{"type":"default"}} -->\n<div class="wp-block-group es-wc es-wc-featured"><!-- wp:shortcode -->\n[es_product handle="${handle.replace(/[^a-z0-9-]/gi, "")}"]\n<!-- /wp:shortcode --></div>\n<!-- /wp:group -->`;
        }
        // Sélection de produits de la bibliothèque : la grille de produits native de WooCommerce (vrais prix, stock,
        // panier), avec les mêmes produits — le moteur PHP n'a pas les fiches produits de Shopify (cartes vides sinon).
        if (s.type === "fs-products") {
          if (services) return "";
          adapted.add(s.type);
          const source = String(s.settings.source ?? "manual");
          const handles = source === "manual" ? (s.block_order ?? Object.keys(s.blocks ?? {})).map((b) => s.blocks?.[b]).filter((b) => b && !b.disabled).map((b) => String(b!.settings?.product ?? "")).filter(Boolean) : null;
          const settings = { ...s.settings, ...(handles ? { handles } : {}), ...(source === "collection" ? {} : { collection: "all" }) };
          return `<!-- wp:es/catalog ${blockAttrs({ sectionId: id, originalType: s.type, settings, onlyFor })} /-->`;
        }
        if (s.type === "featured-collection" || (s.type === "ref-offers" && s.settings.layout === "shop")) {
          if (services) return "";
          adapted.add(s.type);
          return `<!-- wp:es/catalog ${blockAttrs({ sectionId: id, originalType: s.type, settings: s.settings, onlyFor })} /-->`;
        }
        const schema = schemaOf(s.type);
        if (!schema) {
          issues.push({ code: "section_not_exported", severity: "blocking", detail: `${where} : section « ${s.type} » sans gabarit exportable` });
          return "";
        }
        return sectionBlock(id, s, schema, onlyFor);
      })
      .filter(Boolean)
      .join("\n");

  // Toutes les sections V2 restent proposées dans l'éditeur, même celles que la page d'accueil n'utilise pas.
  for (const f of files.keys()) {
    const m = f.match(/^sections\/(v2-[a-z0-9-]+)\.liquid$/);
    if (m) schemaOf(m[1]);
  }

  put("parts/header.html", render(spec.groups.header, "en-tête"));
  put("parts/footer.html", [render(spec.groups.footer, "pied de page"), blocDesLiensObligatoires(spec, files)].filter(Boolean).join("\n"));
  put("templates/front-page.html", page(render(spec.templates.index, "accueil")));
  // Brouillons du studio : pas créés dans WordPress (ils n'apparaissent pas sur le site publié).
  const drafts = spec.store.pages.filter((p) => p.status === "draft");
  if (drafts.length) issues.push({ code: "draft_pages_skipped", severity: "warning", detail: t(`pages en brouillon non exportées : ${drafts.map((p) => p.title).join(", ")}`, `draft pages not exported: ${drafts.map((p) => p.title).join(", ")}`) });
  // Site monté par SINA : sa fiche produit est faite de pièces à tenue, elle part telle quelle (voir plus bas).
  const tenue = fichesTenue(spec);
  const custom = storeProductsOf(spec).filter((p) => p.template_suffix && spec.templates[`product.${p.template_suffix}`]);
  if (custom.length && !services && !tenue) issues.push({ code: "product_layouts_shared", severity: "warning", detail: t(`WooCommerce : une seule fiche produit pour tous les produits ; les mises en page propres à ${custom.map((p) => p.title).join(", ")} ne sont pas reprises (elles le sont dans l'export Shopify)`, `WooCommerce: one product page for all products; the layouts specific to ${custom.map((p) => p.title).join(", ")} aren't carried over (they are in the Shopify export)`) });
  const pages = spec.store.pages.filter((p) => p.status !== "draft").map((p) => ({ handle: p.handle, title: p.title, body_html: p.template_suffix ? "" : p.body_html, template: p.template_suffix ? `page.${p.template_suffix}` : "page" }));
  for (const p of pages) {
    if (p.template === "page") continue;
    const tpl = spec.templates[p.template];
    if (!tpl) {
      issues.push({ code: "missing_page", severity: "blocking", detail: `page « ${p.title} » : gabarit ${p.template} absent` });
      continue;
    }
    put(`templates/page-${p.handle}.html`, page(render(tpl, `page ${p.title}`)));
  }
  const simple = `<!-- wp:group {"className":"es-page","layout":{"type":"default"}} -->\n<div class="wp-block-group es-page"><!-- wp:post-title {"level":1} /--><!-- wp:post-content {"layout":{"type":"default"}} /--></div>\n<!-- /wp:group -->`;
  put("templates/page.html", page(simple));
  put("templates/single.html", page(simple));
  put("templates/index.html", page(`<!-- wp:group {"className":"es-page","layout":{"type":"default"}} -->\n<div class="wp-block-group es-page"><!-- wp:query-title {"type":"archive"} /--><!-- wp:query {"queryId":1,"query":{"inherit":true}} --><div class="wp-block-query"><!-- wp:post-template --><!-- wp:post-title {"isLink":true,"level":2} /--><!-- wp:post-excerpt /--><!-- /wp:post-template --><!-- wp:query-pagination /--></div><!-- /wp:query --></div>\n<!-- /wp:group -->`));
  put("templates/404.html", page(`<!-- wp:group {"className":"es-page","layout":{"type":"default"}} -->\n<div class="wp-block-group es-page"><!-- wp:heading {"level":1} -->\n<h1 class="wp-block-heading">${t("Cette page est introuvable.", "This page could not be found.")}</h1>\n<!-- /wp:heading --><!-- wp:search {"label":"${t("Rechercher", "Search")}","buttonText":"${t("Rechercher", "Search")}"} /--></div>\n<!-- /wp:group -->`));

  if (!services && tenue) {
    // Fiche produit d'un site monté par SINA : SES pièces d'achat (bloc d'achat, tailles et couleurs, lots, packs, barre
    // d'achat), rendues par le moteur PHP avec le VRAI produit WooCommerce (prix, déclinaisons, stock, identifiants :
    // inc/es-achat.php). La fiche commune va à tous les produits, sauf ceux qui ont leur fiche propre.
    const sauf = tenue.propres.map((p) => p.handle);
    const blocs = (list: { id: string; section: SectionInstance }[], onlyFor: string) => list.map(({ id, section }) => {
      const schema = schemaOf(section.type);
      if (!schema) { issues.push({ code: "section_not_exported", severity: "blocking", detail: `fiche produit : section « ${section.type} » sans gabarit exportable` }); return ""; }
      return sectionBlock(id, section, schema, onlyFor);
    }).filter(Boolean).join("\n");
    const fiche = [`<!-- wp:woocommerce/store-notices /-->`, blocs(tenue.commune.sections, sauf.length ? `!${sauf.join(",")}` : ""), ...tenue.propres.map((p) => blocs(p.fiche.sections, p.handle))].filter(Boolean).join("\n");
    put("templates/single-product.html", page(fiche, "es-main es-product es-fiche-tenue"));
  }
  if (!services) {
    // Fiche produit : blocs natifs de WooCommerce (prix, déclinaisons, stock, ajout au panier réels) + sections V2
    // propres au produit (caractéristiques, questions) affichées sur sa fiche seulement.
    const extra = spec.templates.product ? render(spec.templates.product, "fiche produit", (s) => s.type.startsWith("v2-"), spec.store.product.handle) : "";
    if (!tenue) put("templates/single-product.html", page(`<!-- wp:group {"className":"es-wc product","layout":{"type":"default"}} -->\n<div class="wp-block-group es-wc product"><!-- wp:columns {"align":"wide"} -->\n<div class="wp-block-columns alignwide"><!-- wp:column {"width":"55%"} -->\n<div class="wp-block-column" style="flex-basis:55%"><!-- wp:woocommerce/product-image-gallery /--></div>\n<!-- /wp:column --><!-- wp:column -->\n<div class="wp-block-column"><!-- wp:post-title {"level":1,"__woocommerceNamespace":"woocommerce/product-query/product-title"} /--><!-- wp:woocommerce/product-price /--><!-- wp:post-excerpt {"__woocommerceNamespace":"woocommerce/product-query/product-summary"} /--><!-- wp:woocommerce/add-to-cart-form /--><!-- wp:woocommerce/product-meta /--></div>\n<!-- /wp:column --></div>\n<!-- /wp:columns --><!-- wp:woocommerce/product-details {"align":"wide"} /--></div>\n<!-- /wp:group -->\n${extra}\n<!-- wp:group {"className":"es-wc","layout":{"type":"default"}} -->\n<div class="wp-block-group es-wc"><!-- wp:woocommerce/related-products {"align":"wide"} /--></div>\n<!-- /wp:group -->`, "es-main es-product"));
    put("templates/archive-product.html", page(`<!-- wp:group {"className":"es-wc","layout":{"type":"default"}} -->\n<div class="wp-block-group es-wc"><!-- wp:query-title {"type":"archive"} /--><!-- wp:woocommerce/product-collection {"query":{"perPage":12,"pages":0,"offset":0,"postType":"product","order":"asc","orderBy":"title","search":"","exclude":[],"inherit":true,"taxQuery":{},"isProductCollectionBlock":true,"woocommerceAttributes":[],"woocommerceStockStatus":["instock","outofstock","onbackorder"]},"displayLayout":{"type":"flex","columns":3}} -->\n<div class="wp-block-woocommerce-product-collection"><!-- wp:woocommerce/product-template -->\n<!-- wp:woocommerce/product-image /--><!-- wp:post-title {"textAlign":"center","level":3,"isLink":true,"__woocommerceNamespace":"woocommerce/product-collection/product-title"} /--><!-- wp:woocommerce/product-price {"isDescendentOfQueryLoop":true,"textAlign":"center"} /--><!-- wp:woocommerce/product-button {"isDescendentOfQueryLoop":true,"textAlign":"center"} /-->\n<!-- /wp:woocommerce/product-template --></div>\n<!-- /wp:woocommerce/product-collection --></div>\n<!-- /wp:group -->`));
  }

  // ------------------------------------------------------------ gabarits Liquid + moteur PHP
  for (const [p, src] of phpTemplates(files, [...used])) put(`inc/${p}`, /^sections\/es-custom-/.test(p) ? pieceHorsShopify(src) : src);
  const phpDir = path.join(ROOT, "assets/cms/php");
  const walk = (dir: string, rel: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) walk(path.join(dir, e.name), `${rel}/${e.name}`);
      else if (e.name !== "render-cli.php") put(`inc/php${rel}/${e.name}`, fs.readFileSync(path.join(dir, e.name)));
    }
  };
  walk(phpDir, "");
  put("inc/es-theme.php", fs.readFileSync(path.join(ROOT, "assets/cms/wordpress/es-theme.php")));
  // Intégration e-commerce : seulement pour une boutique (un site vitrine ne contient aucune trace de WooCommerce).
  if (!services) {
    put("inc/es-woo.php", fs.readFileSync(path.join(ROOT, "assets/cms/wordpress/es-woo.php")));
    put("inc/es-catalog-import.php", fs.readFileSync(path.join(ROOT, "assets/cms/wordpress/es-catalog-import.php")));
    put("assets/js/es-woo.js", fs.readFileSync(path.join(ROOT, "assets/cms/wordpress/es-woo.js")));
    put("assets/css/es-woo.css", fs.readFileSync(path.join(ROOT, "assets/cms/wordpress/es-woo.css")));
  }
  // Achat d'un site monté par SINA : le vrai produit dans les pièces, le script commun des pièces d'achat, l'adaptateur
  // du contrat « tnBoutique » (API de la boutique WooCommerce) et les remises RÉELLES de l'offre, appliquées par le thème
  // dans le panier de WooCommerce d'après le fichier de données exporté (inc/offre.json).
  // Fiche à tenue : le contenu va d'un bord à l'autre, comme dans le Studio (les pièces portent leurs marges).
  if (tenue && !services) put("assets/css/es-woo.css", `${new TextDecoder().decode(out["assets/css/es-woo.css"])}\n/* Fiche produit d'un site monté par SINA : pièces à tenue pleine largeur. */\n.es-fiche-tenue{max-width:none;padding:0;margin:0}\n.es-fiche-tenue>.wc-block-store-notices{max-width:1100px;margin:0 auto;padding:0 20px}\n`);
  const offre = services ? { offre: null, ecartes: [] as string[] } : offrePourExport(o.offre, spec);
  if (!services && (aDesPiecesTenue(spec) || offre.offre)) {
    const scripts = scriptsAchat("woocommerce");
    put("inc/es-achat.php", fs.readFileSync(path.join(ROOT, "assets/cms/wordpress/es-achat.php")));
    put("assets/css/es-woo.css", `${new TextDecoder().decode(out["assets/css/es-woo.css"])}\n${FEUILLE_ACHAT}`);
    put("assets/js/boutique-woocommerce.js", scripts.adaptateur);
    if (scripts.commun) put("assets/js/tenue-achat.js", scripts.commun);
    if (offre.offre) {
      put("inc/offre.json", JSON.stringify(offre.offre, null, 1));
      issues.push({ code: "offer_rules_delivered", severity: "warning", detail: t(`Les remises de l'offre sont livrées dans le thème et s'appliquent dans le panier. Après l'import et la publication des produits, faites un achat d'essai (l'état des remises se lit à l'adresse /?rest_route=/es/v1/offre).`, `The offer's discounts are delivered in the theme and apply in the cart. After importing and publishing the products, make a test purchase (the discounts' status can be read at /?rest_route=/es/v1/offre).`) });
    }
    for (const e of offre.ecartes) issues.push({ code: "offer_rule_dropped", severity: "warning", detail: t(`Offre : règle non livrée (${e}).`, `Offer: rule not delivered (${e}).`) });
  }

  // ------------------------------------------------------------ design (mêmes feuilles que Shopify)
  for (const css of design.stylesheets) {
    const src = files.get(`assets/${css}`);
    if (src) put(`assets/css/${css}`, exportStylesheet(src));
    else issues.push({ code: "missing_stylesheet", severity: "blocking", detail: `feuille ${css} absente` });
  }
  put("assets/css/es-design.css", `/* ${commentSafe(spec.store.shopName)} — design extrait du studio (E-COM STUDIO IA) */\n${exportStylesheet(design.css)}\n`);
  put("assets/css/es-wp.css", fs.readFileSync(path.join(ROOT, "assets/cms/wordpress/es-wp.css")));
  // Mêmes scripts que la mise en page Shopify (dont family.js et conversion.js), dans le même ordre, puis ceux des sections.
  const js = [...design.scripts.map((name) => files.get(`assets/${name}`)), sectionJavascript(files, specSectionTypes(spec))].filter(Boolean).join("\n;\n");
  if (js) put("assets/js/theme.js", js);
  // Scripts et feuilles propres au thème qu'une section appelle elle-même (ex. phase.js, sillon.css, *-core.js des
  // réservations) : leur contenu est déjà livré (assets/js/theme.js, assets/css/). Un fichier neutre à l'adresse attendue
  // évite la page 404 (lue comme du JavaScript : « Unexpected token '<' », constaté à l'installation, mission #190), sans
  // double exécution.
  for (const name of design.scripts) put(`assets/es/${name}`, `/* ${commentSafe(name)} : inclus dans assets/js/theme.js */\n`);
  for (const name of design.stylesheets) put(`assets/es/${name}`, `/* ${commentSafe(name)} : chargée par le thème (assets/css/${commentSafe(name)}) */\n`);
  put("assets/js/es-editor.js", fs.readFileSync(path.join(ROOT, "assets/cms/wordpress/es-editor.js")));
  for (const f of design.fonts) {
    const p = path.join(ROOT, "assets/fonts", f);
    if (fs.existsSync(p)) put(`assets/fonts/${f}`, fs.readFileSync(p));
    else issues.push({ code: "missing_font", severity: "warning", detail: `police ${f} absente` });
  }

  // ------------------------------------------------------------ médias
  const media: string[] = [];
  for (const f of Object.keys(spec.files)) {
    const bin = await themeAssetBinary(spec, f, load);
    if (!bin) {
      issues.push({ code: "missing_media", severity: "warning", detail: `média ${f} introuvable dans la bibliothèque` });
      continue;
    }
    put(`assets/es/${f}`, bin.data);
    media.push(f);
  }

  // ------------------------------------------------------------ données du site, réglages, fichiers WordPress
  const assetHash = createHash("sha256");
  for (const name of Object.keys(out).filter(p => p.startsWith("assets/")).sort()) assetHash.update(name).update(out[name]);
  const site = {
    version: `1.0.0-${assetHash.digest("hex").slice(0,12)}`,
    generator: "E-COM STUDIO IA — CMS Engine V2",
    shopName: spec.store.shopName,
    lang,
    business: services ? "services" : "products",
    settings: fontSettingsAsObjects(files, themeSettings(files, spec.settings)),
    body: design.body,
    stylesheets: design.stylesheets,
    menus: spec.store.menus,
    policies: (spec.store.policies ?? []).map((p) => ({ handle: p.handle, title: p.title, body_html: p.body_html })),
    pages: pages.map((p) => ({ handle: p.handle, title: p.title, body_html: p.body_html, template: p.template === "page" ? "" : `page-${p.handle}` })),
    product: services ? null : { handle: spec.store.product.handle, title: spec.store.product.title },
    catalogCollections: services ? [] : spec.store.collections ?? [],
    catalogHandles: services ? [] : storeProductsOf(spec).map(p => p.handle),
    schemas,
    strings: flatStrings(files, lang),
    themeStrings: { addToCart: t("Ajouter au panier", "Add to cart"), soldOut: t("Épuisé", "Sold out"), unavailable: t("Indisponible", "Unavailable"), added: t("Ajouté", "Added"), error: t("Une erreur est survenue", "Something went wrong") },
  };
  put("inc/site.json", JSON.stringify(site, null, 1));
  // (Un site monté par SINA sans thème de départ n'a pas de schémas de couleurs : la palette vient alors de sa tenue.)
  const s1 = (spec.settings.color_schemes as Record<string, { settings: Record<string, string> }> | undefined)?.["scheme-1"]?.settings ?? {};
  put("theme.json", JSON.stringify({
    $schema: "https://schemas.wp.org/wp/6.6/theme.json",
    version: 3,
    settings: {
      appearanceTools: false,
      useRootPaddingAwareAlignments: false,
      layout: { contentSize: "860px", wideSize: `${spec.settings.page_width ?? 1320}px` },
      color: { palette: [
        { slug: "base", name: t("Fond", "Background"), color: s1.background ?? "#ffffff" },
        { slug: "contrast", name: t("Texte", "Text"), color: s1.text ?? "#111111" },
        { slug: "accent", name: "Accent", color: s1.accent ?? "#111111" },
        { slug: "surface", name: "Surface", color: s1.surface ?? "#f5f5f5" },
      ] },
    },
    styles: { spacing: { blockGap: "0px", padding: { top: "0px", right: "0px", bottom: "0px", left: "0px" } }, color: { background: "var(--c-bg)", text: "var(--c-text)" }, typography: { fontFamily: "var(--font-body)" } },
    templateParts: [{ name: "header", title: t("En-tête", "Header"), area: "header" }, { name: "footer", title: t("Pied de page", "Footer"), area: "footer" }],
    customTemplates: pages.filter((p) => p.template !== "page").map((p) => ({ name: `page-${p.handle}`, title: p.title, postTypes: ["page"] })),
  }, null, 2));
  put("style.css", `/*
Theme Name: ${commentSafe(spec.store.shopName)}
Author: E-COM STUDIO IA
Description: ${commentSafe(services ? t("Site vitrine conçu dans E-COM STUDIO IA. Sections modifiables dans Apparence › Éditeur. Aucune extension requise.", "Website designed in E-COM STUDIO IA. Sections editable in Appearance › Editor. No plugin required.") : t("Boutique conçue dans E-COM STUDIO IA, compatible WooCommerce. Sections modifiables dans Apparence › Éditeur.", "Store designed in E-COM STUDIO IA, WooCommerce compatible. Sections editable in Appearance › Editor."))}
Requires at least: 6.5
Tested up to: 6.6
Requires PHP: 8.0
Version: 1.0.0
License: GNU General Public License v2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html
Text Domain: es-theme
*/
`);
  put("functions.php", `<?php\n/** ${commentSafe(spec.store.shopName)} — thème généré par E-COM STUDIO IA (CMS Engine V2). */\nrequire_once __DIR__ . '/inc/es-theme.php';\n${services ? "" : "require_once __DIR__ . '/inc/es-catalog-import.php';\n"}`);
  if (!services) {
    try { put("import/produits-woocommerce.csv", "﻿" + wooProductsCsv(spec)); }
    catch (error) {
      if (!(error instanceof Error) || !/^catalog_(?:attribute_collision|csv_value_collision)/.test(error.message)) throw error;
      issues.push({ code: "csv_requires_local_import", severity: "warning", detail: t("Certains noms de variantes se confondent dans le fichier CSV de WooCommerce. Passez par Outils › Catalogue E-COM STUDIO, qui les garde tous.", "Some variant names get mixed up in WooCommerce's CSV file. Use Tools › E-COM STUDIO Catalog, which keeps them all.") });
    }
  }
  put(t("LISEZMOI.txt", "README.txt"), installGuide(spec, services, lang, pages));
  const shot = media.find((f) => /hero|scene|packshot|detoure/.test(f));
  if (shot) {
    const sharp = (await import("sharp")).default;
    const bin = await themeAssetBinary(spec, shot, load);
    if (bin) put("screenshot.png", await sharp(bin.data).resize(1200, 900, { fit: "contain", background: s1.background ?? "#ffffff" }).png().toBuffer());
  }

  const rooted: Record<string, Uint8Array> = {};
  for (const [k, v] of Object.entries(out)) rooted[`${themeSlug}/${k}`] = v;
  return {
    platform: "woocommerce",
    zip: Buffer.from(zipSync(rooted, { level: 6, mtime: new Date("2026-01-01T00:00:00Z") })),
    name: `${themeSlug}-${services ? "wordpress" : "woocommerce"}.zip`,
    kind: "theme",
    files: Object.keys(rooted),
    issues,
    sections: [...used],
    media,
  };
}

function installGuide(spec: ThemeSpec, services: boolean, lang: "fr" | "en", pages: { handle: string; title: string; template: string }[]): string {
  const t = (fr: string, en: string) => pick(lang, fr, en);
  // Un site monté par SINA : ses pièces n'ont pas de réglages dans WordPress, elles se changent dans le Studio ; le guide ne promet rien d'autre.
  const pieces = Object.entries(spec.customSections ?? {}), deSina = pieces.some(([k]) => k.startsWith("es-custom-"));
  const manque = /\[(?:À compléter|To complete)/.test(JSON.stringify(spec.templates) + pieces.map(([, x]) => x.liquid.split("{% schema %}")[0]).join(""));
  const lines = [
    t(`${spec.store.shopName} — thème WordPress généré par E-COM STUDIO IA`, `${spec.store.shopName} — WordPress theme generated by E-COM STUDIO IA`),
    "",
    t("Installation", "Installation"),
    t("1. Apparence › Thèmes › Ajouter › Téléverser un thème : choisissez ce fichier ZIP, puis « Activer ».", "1. Appearance › Themes › Add New › Upload Theme: choose this ZIP file, then « Activate »."),
    t("2. À l'activation, le thème crée les pages du site (si elles n'existent pas) et prérègle les menus (Apparence › Menus).", "2. On activation, the theme creates the site's pages (if missing) and pre-fills the menus (Appearance › Menus)."),
    ...(services ? [] : [
      t("3. Installez et activez WooCommerce (Extensions › Ajouter).", "3. Install and activate WooCommerce (Plugins › Add New)."),
      t("4. Outils › Catalogue E-COM STUDIO : cliquez sur « Importer / mettre à jour les brouillons ». Les produits arrivent avec leurs images et leurs variantes. Vérifiez les prix, les taxes et les stocks, puis publiez les produits vous-même. Importer à nouveau met à jour ce qui existe déjà ; les produits retirés passent en brouillon et les anciennes variantes sont cachées, sans suppression. Ce que le Studio ne connaît pas (certains prix ou photos) garde la valeur de votre site.", "4. Tools › E-COM STUDIO Catalog: click \"Import / update drafts\". Products arrive with their images and variants. Check prices, taxes and stock, then publish the products yourself. Importing again updates what already exists; removed products become drafts and old variants are hidden, without deletion. What the Studio doesn't know (some prices or photos) keeps your site's value."),
      t("Autre façon : le fichier import/produits-woocommerce.csv, s'il est présent, contient toutes les variantes et leurs références. Pour un premier import, choisissez l'un ou l'autre, jamais les deux. Pour réimporter ce fichier, cochez « Mettre à jour les produits existants ». Si des noms de variantes se confondent, passez par l'import du point 4.", "Another way: the import/produits-woocommerce.csv file, if present, contains all variants and their references. For a first import, choose one or the other, never both. To import this file again, tick \"Update existing products\". If variant names get mixed up, use the import in step 4."),
      t("5. Réglez les paiements et la livraison dans WooCommerce › Réglages : le thème ne gère aucun paiement.", "5. Set up payments and shipping in WooCommerce › Settings: the theme handles no payment."),
    ]),
    "",
    t("Mise à jour : téléversez le nouveau ZIP et choisissez le remplacement du thème. Conservez l’ancien ZIP pour revenir en arrière. Les pages et menus déjà modifiés dans WordPress sont conservés ; l’import du catalogue reste une action séparée.", "Update: upload the new ZIP and replace the theme. Keep the previous ZIP for rollback. Pages and menus edited in WordPress are preserved; catalog import remains a separate action."),
    t("Modifier le site", "Editing the site"),
    deSina
      ? t("- Textes et photos : changez-les dans votre Studio, en cliquant dessus dans l'aperçu ou en le demandant à SINA, puis téléversez le nouveau fichier. Ils ne se modifient pas un par un dans WordPress.", "- Text and photos: change them in your Studio, by clicking them in the preview or asking SINA, then upload the new file. They can't be edited one by one in WordPress.")
      : t("- Apparence › Éditeur › Modèles : chaque section est un bloc « Section E-COM STUDIO » ; ses textes, liens, images, disposition, couleurs et marges se modifient dans la barre latérale.", "- Appearance › Editor › Templates: each section is an « E-COM STUDIO Section » block; edit its text, links, images, layout, colours and spacing in the sidebar."),
    ...(deSina ? [] : [t("- Menus : Apparence › Menus. Nom du site : Réglages › Général.", "- Menus: Appearance › Menus. Site name: Settings › General.")]),
    t("- Messages reçus par les formulaires (contact, inscription) : Outils › Messages du site.", "- Messages from the forms (contact, sign-up): Tools › Site messages."),
    "",
    t("Pages créées (adresse → modèle)", "Pages created (address → template)"),
    ...pages.map((p) => `- /${p.handle}/ → ${p.template === "page" ? t("page simple (contenu modifiable dans l'éditeur de page)", "simple page (content editable in the page editor)") : `page-${p.handle}`}`),
    ...(manque ? ["", t("Remplacez chaque « [À compléter : …] » par vos informations réelles.", "Replace every « [To complete: …] » with your real information.")] : []),
  ];
  return lines.join("\n") + "\n";
}
