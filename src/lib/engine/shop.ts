import { canonicalJSON } from "../brain/hash";
import { withSiteStrategy, strategySelection, strategyContent } from "../strategy-consumption";
import { assertStrategyChosen, activeStrategy, recordStrategyContent, strategySourceCompatible, getStrategyState } from "../marketing-strategy";
/**
 * Construction de la boutique : rassemble les créations validées (logo,
 * images, vidéo, textes) et produit une version du thème. La composition de
 * l'accueil est confiée à l'IA lorsqu'elle est disponible ; sinon la
 * direction artistique fournit une composition éprouvée.
 */
import { decide } from "../quality/gate";
import { applyHandoff, handoffCopy } from "../theme/handoff";
import { projectKind } from "../theme/project-kind";
import { sectionIncompatibility } from "../theme/section-compat";
import { sectionGenerationAllowed } from "../theme/custom-access";
import { describeReport, preservation, preserve } from "../theme/carry-over";
import { gateMeta, saveCheck } from "../quality/store";
import { isAutoUsable } from "../quality/usable";
import { sectionSchema } from "../theme/spec";
import { all, json, one } from "../db";
import { getAsset, type Asset } from "../library";
import { currentTheme, listThemeVersions, loadProject, saveThemeVersion, themeVersion, type Project } from "../projects";
import { tradeText } from "../brain/trade";
import { cleanVariants, MAX_PRODUCT_OPTIONS, variantCombinations } from "../project-types";
import { REFERENCE_DIRECTIONS, buildSpec, directionById, type DirectionId, type ImageSlots } from "../theme/directions";
import { libraryFiller } from "../theme/library-fill";
import { contentContext } from "../theme/section-content";
import type { ShopCopy } from "../theme/copy";
import { applyOps, validateSpec, type ThemeOp } from "../theme/ops";
import type { StoreProduct, ThemeSpec } from "../theme/spec";
import { localCopy } from "./local-copy";
import { serviceTermsHtml } from "./services-text";
import { attachVariantMedia, catalogStore, ensureCatalogMedia, ensureVariantMedia } from "./catalog";
import { deliverContent } from "../seo-v2/theme-delivery";
import { bindProductContent } from "../theme/product-content";
import { bindReferenceOffers } from "../theme/reference-delivery";
import { assetsByRole, latestAsset } from "./images";
import { aiDesignHome, aiReviewHome } from "../ai/tasks";
import { snapshotTheme } from "../theme/snapshot";
import { FONT_HANDLES } from "../theme/render";
import { overlayV2Copy } from "../seo-v2/theme-copy";
import { effectivePalette, paletteKey } from "../route-palette";
import { paletteFor } from "../theme/direction-palettes";
import { SHOPIFY_TO_CANVAS } from "../media/fonts";
import { tidyComposition } from "../theme/tidy";
import { llmConfigured } from "../ai/llm";
import { JobCancelled, JobPaused, UserFacingError, type JobContext } from "../jobs";
import { C, L, contentLang, inBothLangs } from "../i18n-server";
import type { Bi } from "../step-notes";
import type { LanguageId } from "../theme-v2/art-direction";

/** Note de relecture visuelle en dessous de laquelle la composition de l'IA n'est pas gardée (défauts visibles). */
export const MIN_DESIGN_SCORE = 5;

const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "produit";

/** Nom de fichier stable dans le dossier assets du thème pour un média. */
export function themeFileName(a: Asset, hint?: string): string {
  const ext = a.kind === "video" ? (/webm/.test(a.mime) ? "webm" : "mp4") : a.mime === "image/png" || a.role === "cutout" || a.role === "logo" ? "png" : "jpg";
  return `es-${slug(hint ?? a.role ?? "media")}-${a.id.slice(0, 6)}.${ext}`;
}

/**
 * Textes de la boutique : le kit de textes de mise en page, complété — et, pour ce qu'ils couvrent, REMPLACÉ — par les
 * documents SEO & Copywriting V2 (fiche produit, page d'accueil). Un seul texte de référence par contenu.
 */
export function savedCopy(projectId: string): ShopCopy | null {
  const row = one<{ value: string }>("SELECT value FROM memory WHERE project_id = ? AND kind = 'artifact' AND key = 'shop_copy'", projectId);
  const kit = row ? json<ShopCopy | null>(row.value, null) : null;
  if (!kit) return null;
  const p = loadProject(projectId);
  return overlayV2Copy(kit, projectId, p.settings.language ?? contentLang(), p.business).copy;
}

export function collectImages(projectId: string): { slots: ImageSlots; files: Record<string, string>; gallery: string[]; variantImages: Record<string, string> } {
  const files: Record<string, string> = {};
  const slots: ImageSlots = {};
  const put = (slot: Exclude<keyof ImageSlots, "reels" | "byService">, a: Asset | undefined, hint?: string) => {
    if (!a) return;
    const f = themeFileName(a, hint ?? slot);
    files[f] = a.id;
    slots[slot] = f;
  };
  // Préférence aux médias validés par le client, sinon les plus récents.
  const brand = loadProject(projectId).brand;
  const pal = effectivePalette(brand);
  // Carte générée dessinée avec d'autres couleurs que celles de la piste retenue : elle n'illustre plus le site
  // (dès qu'une version aux bonnes couleurs existe).
  const stale = (a: Asset) => {
    if (a.origin !== "generated" || !pal) return false;
    const m = json<{ palette?: string; business?: string }>(a.meta, {});
    return m.business === "services" && m.palette !== paletteKey(pal);
  };
  const pick = (role: string, n = 0) => {
    const approved = all<Asset>("SELECT * FROM assets WHERE project_id = ? AND role = ? AND status = 'approved' AND deleted_at IS NULL ORDER BY created_at DESC", projectId, role);
    let list = (approved.length ? [...approved, ...assetsByRole(projectId, role).filter((x) => !approved.some((y) => y.id === x.id))] : assetsByRole(projectId, role)).filter(isAutoUsable);
    if (list.some((x) => stale(x)) && list.some((x) => x.origin === "generated" && !stale(x))) list = list.filter((x) => !stale(x));
    return list[n];
  };
  // Photos en situation (vie de tous les jours) : héros de la boutique et première scène.
  // Celles du marchand passent avant celles générées par l'IA.
  // Photos du produit en situation de l'Image Engine V2 (rangées en « scènes ») comptent aussi comme photos en situation.
  const life = all<Asset>("SELECT * FROM assets WHERE project_id = ? AND (role = 'lifestyle' OR (role = 'scene' AND json_extract(meta, '$.imageV2.brief.kind') IN ('lifestyle','usage_scene'))) AND deleted_at IS NULL AND status != 'rejected' ORDER BY (origin = 'upload') DESC, (origin != 'generated') DESC, (status = 'approved') DESC, (json_extract(meta, '$.qcWarning') IS NULL) DESC, created_at DESC", projectId).filter(isAutoUsable);
  // Ouverture en grand format paysage : une photo horizontale passe devant une verticale (sinon recadrée de trop près).
  const wide = (a: Asset) => !!a.width && !!a.height && a.width >= a.height;
  const heroIdx = Math.max(0, life.slice(0, 4).findIndex(wide));
  if (heroIdx > 0) life.unshift(...life.splice(heroIdx, 1));
  put("lifestyle", life[0], "en-situation-1");
  // Ambiances de l'univers (photos libres, sans le produit) : seulement pour les emplacements d'ambiance encore vides.
  const amb = all<Asset>("SELECT * FROM assets WHERE project_id = ? AND role = 'ambiance' AND deleted_at IS NULL AND status != 'rejected' ORDER BY (status = 'approved') DESC, created_at DESC LIMIT 8", projectId).filter(isAutoUsable).slice(0, 2);
  put("lifestyle2", life[1] ?? amb[0], "en-situation-2");
  put("cutout", pick("cutout"), "produit-detoure");
  // Sans packshot produit (détourage refusé, images non créées) : la photo du client elle-même, quand le tri l'a
  // reconnue comme un packshot sur fond uni — c'est le vrai produit, jamais redessiné. Mieux qu'un cadre vide.
  const clientPack = all<Asset>("SELECT * FROM assets WHERE project_id = ? AND role = 'original' AND deleted_at IS NULL AND json_extract(meta, '$.triage.kind') = 'packshot' AND json_extract(meta, '$.triage.plain') = 1 ORDER BY (json_extract(meta, '$.triage.best') = 1) DESC, created_at ASC", projectId).filter(isAutoUsable)[0];
  const packshot = pick("packshot") ?? clientPack;
  put("packshot", packshot, "packshot");
  put("detail1", pick("detail", 0), "detail-1");
  put("detail2", pick("detail", 1), "detail-2");
  // Scènes : les photos rangées « scène » d'abord ; la seconde photo en situation ne sert de scène que s'il n'y en a aucune
  // (sinon la même image revenait deux fois sur l'accueil : en situation et en scène — défaut constaté sur ORBE).
  put("scene1", pick("scene", 0) ?? life[1], "scene-1");
  put("scene2", pick("scene", 1) ?? life[2], "scene-2");
  put("scene3", pick("scene", 2) ?? amb[1] ?? amb[0], "scene-3");
  put("banner", pick("banner"), "banniere");
  // Ouverture sur téléphone : la première photo verticale en situation ou en scène (le produit entier dans le cadre),
  // jamais un recadrage automatique centré d'une photo horizontale qui ferait disparaître le produit.
  const tall = (a: Asset) => !!a.width && !!a.height && a.height > a.width;
  put("portrait", life.find(tall) ?? [pick("scene", 0), pick("scene", 1), pick("scene", 2)].find((a) => a && tall(a)), "ouverture-telephone");
  put("hero", pick("scene", 0) ?? pick("banner") ?? packshot, "hero");
  const video = all<Asset>("SELECT * FROM assets WHERE project_id = ? AND role = 'video' AND deleted_at IS NULL AND (json_extract(meta, '$.format') = '16:9') ORDER BY created_at DESC LIMIT 6", projectId).filter(isAutoUsable)[0];
  if (video) {
    put("video", video, "video");
    const poster = all<Asset>("SELECT * FROM assets WHERE project_id = ? AND role = 'video-poster' AND source_asset_id = ? LIMIT 1", projectId, video.id)[0];
    put("videoPoster", poster ?? pick("banner"), "video-affiche");
  }
  // Vidéos verticales (9:16) pour la section « Vidéos verticales ».
  const verticals = all<Asset>("SELECT * FROM assets WHERE project_id = ? AND role = 'video' AND deleted_at IS NULL AND status != 'rejected' AND (json_extract(meta, '$.format') = '9:16') ORDER BY created_at DESC LIMIT 12", projectId).filter(isAutoUsable).slice(0, 4);
  if (verticals.length) {
    slots.reels = verticals.map((v, i) => {
      const vf = themeFileName(v, `reel-${i + 1}`);
      files[vf] = v.id;
      const poster = all<Asset>("SELECT * FROM assets WHERE project_id = ? AND role = 'video-poster' AND source_asset_id = ? LIMIT 1", projectId, v.id)[0];
      let pf: string | undefined;
      if (poster) { pf = themeFileName(poster, `reel-affiche-${i + 1}`); files[pf] = poster.id; }
      return { video: vf, poster: pf };
    });
  }
  // Le site prend la version horizontale du logo quand elle existe (l'emblème rond reste pour les étiquettes).
  // Logo de la piste choisie (pas le dernier logo validé d'une piste précédente).
  const chosen = brand?.logo?.assetId ? getAsset(brand.logo.assetId) : undefined;
  const logo = chosen && !chosen.deleted_at && chosen.role === "logo" ? chosen : pick("logo");
  const horizontal = logo ? all<Asset>("SELECT * FROM assets WHERE project_id = ? AND role = 'logo-horizontal' AND source_asset_id = ? AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1", projectId, logo.id)[0] : undefined;
  put("logo", horizontal ?? logo, "logo");
  put("logoLight", pick("logo-light"), "logo-clair");
  put("favicon", pick("favicon"), "favicon");
  // Galerie produit : packshots puis détails puis scènes.
  const gallery: string[] = [];
  for (const a of [packshot, life[0], pick("detail", 0), life[1], pick("scene", 0), pick("detail", 1), pick("scene", 1)]) {
    if (!a) continue;
    const f = themeFileName(a, a.role === "packshot" || a === clientPack ? "galerie-packshot" : `galerie-${a.role}-${a.id.slice(0, 4)}`);
    files[f] = a.id;
    gallery.push(f);
  }
  // Image propre à une variante (finition, coloris…) : un asset dont `meta.variant` porte la valeur de l'option.
  // Elle entre dans la galerie et sert d'image de la variante (sélecteur, finitions, panier). Rien n'est déduit du nom.
  const variantImages: Record<string, string> = {};
  for (const a of all<Asset>("SELECT * FROM assets WHERE project_id = ? AND deleted_at IS NULL AND status != 'rejected' AND json_extract(meta, '$.variant') IS NOT NULL ORDER BY (status = 'approved') DESC, created_at ASC", projectId).filter(isAutoUsable)) {
    const value = json<{ variant?: string }>(a.meta, {}).variant?.trim();
    if (!value || variantImages[value]) continue;
    const f = themeFileName(a, `galerie-variante-${a.id.slice(0, 4)}`);
    const existing = Object.entries(files).find(([, id]) => id === a.id && gallery.includes(files[f] ? f : ""))?.[0];
    const name = gallery.find((g) => files[g] === a.id) ?? existing ?? f;
    files[name] = a.id;
    if (!gallery.includes(name)) gallery.push(name);
    variantImages[value] = name;
  }
  return { slots, files, gallery, variantImages };
}

/**
 * Site de services : les vraies photos du marchand (rôle « lifestyle », dossier « Scènes & usages »)
 * passent avant les scènes générées dans les emplacements de la composition (méthode, réalisations…).
 */
/** Nom de prestation comparable (casse, accents et espaces ignorés). */
export const serviceKey = (name: string) => name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

function serviceSlots(projectId: string, slots: ImageSlots, files: Record<string, string>) {
  const life = all<Asset>("SELECT * FROM assets WHERE project_id = ? AND role = 'lifestyle' AND deleted_at IS NULL AND status != 'rejected' ORDER BY (origin = 'upload') DESC, (origin != 'generated') DESC, (status = 'approved') DESC, (json_extract(meta, '$.qcWarning') IS NULL) DESC, created_at DESC LIMIT 36", projectId).filter(isAutoUsable).slice(0, 12);
  const order: Exclude<keyof ImageSlots, "reels" | "byService">[] = ["lifestyle", "scene1", "scene2", "scene3", "detail1", "detail2", "lifestyle2"];
  // Toutes les photos (jusqu'à 12) sont jointes au thème : les 7 premières ont un emplacement, les suivantes vont dans
  // la galerie « En images » du site (Theme V2).
  life.forEach((a, i) => {
    const f = themeFileName(a, `photo-${i + 1}`);
    files[f] = a.id;
    if (i < order.length) slots[order[i]] = f;
  });
  // Photo propre à chaque prestation (votre photo d'abord, puis photo libre, puis image IA) : la carte « Carrelage » montre du
  // carrelage, jamais la photo d'une autre prestation.
  const tagged = all<Asset>("SELECT * FROM assets WHERE project_id = ? AND role IN ('lifestyle','original') AND kind = 'image' AND deleted_at IS NULL AND status != 'rejected' AND (json_extract(meta, '$.service') IS NOT NULL OR json_extract(meta, '$.serviceKey') IS NOT NULL) ORDER BY (origin IN ('upload','site')) DESC, (json_extract(meta, '$.stock') IS NOT NULL) DESC, (status = 'approved') DESC, (json_extract(meta, '$.qcWarning') IS NULL) DESC, created_at DESC", projectId).filter(isAutoUsable);
  const services = loadProject(projectId).services.services;
  for (const a of tagged) {
    const meta = json<{ service?: string; serviceKey?: string }>(a.meta, {});
    const key = serviceKey(meta.service ?? "");
    if (!key && !meta.serviceKey) continue;
    const f = themeFileName(a, `prestation-${a.id.slice(0, 6)}`);
    files[f] = a.id;
    slots.byService ??= {};
    if (key) slots.byService[key] ??= f;
    // Les références nouvelles utilisent l'identité stable. Un ancien nom n'est utilisable que s'il
    // désigne une seule offre ; les homonymes restent sans image plutôt que recevoir celle d'une autre.
    const candidates = services.filter((s) => meta.serviceKey ? s.key === meta.serviceKey : [s.name, ...(s.contentAliases ?? [])].some((name) => serviceKey(name) === key));
    if (candidates.length === 1 && candidates[0].key) slots.byService[`service:${candidates[0].key}`] ??= f;
  }
  if (!slots.hero && slots.lifestyle) slots.hero = slots.lifestyle;
}

export function storeProduct(p: Project, copy: { product: Pick<ShopCopy["product"], "title" | "description_html"> }, gallery: string[], variantImages: Record<string, string> = {}): StoreProduct {
  // Toutes les options du produit (Coloris, Taille…), combinées comme dans Shopify ; image de la variante quand un asset la porte.
  const combos = variantCombinations(p.product.variants);
  const variants = combos.length
    ? combos.map((o) => { const image = o.map((v) => variantImages[v]).find(Boolean); return { title: o.join(" / "), options: o, price: p.product.price.amount, available: true, ...(image ? { image } : {}) }; })
    : [{ title: "Default Title", options: ["Default Title"], price: p.product.price.amount, available: true }];
  const variantFirst = [...new Set(variants.map((v) => v.image).filter((x): x is string => !!x && gallery.includes(x)))];
  const images = variantFirst.length ? [...variantFirst, ...gallery.filter((g) => !variantFirst.includes(g))] : gallery;
  return {
    title: copy.product.title || p.product.name || p.name,
    handle: slug(copy.product.title || p.product.name || p.name),
    vendor: p.brand?.name ?? p.name,
    description_html: copy.product.description_html,
    price: p.product.price.amount,
    compare_at_price: null,
    currency: p.product.price.currency || "EUR",
    options: combos.length ? cleanVariants(p.product.variants).slice(0, MAX_PRODUCT_OPTIONS).map((v) => v.name) : [],
    variants,
    images,
    tags: [],
  };
}

/** Police Shopify (identifiant « famille_nN ») la plus proche d'une famille locale et d'une graisse, si le thème la connaît. */
function fontHandle(family: string, weight: number): string | null {
  // Familles du logo sans équivalent dans les polices Shopify du thème : la plus proche en esprit.
  const NEAREST: Record<string, string> = { "Bricolage Grotesque": "Archivo", "Instrument Serif": "Cormorant", Inter: "Inter" };
  const fam = SHOPIFY_TO_CANVAS[family.toLowerCase().replace(/ /g, "_")] ? family : NEAREST[family] ?? family;
  const key = Object.entries(SHOPIFY_TO_CANVAS).find(([, v]) => v === fam)?.[0] ?? (fam === "Inter" ? "inter" : null);
  if (!key) return null;
  const weights = FONT_HANDLES.filter((h) => h.startsWith(`${key}_n`)).map((h) => Number(h.slice(-1)) * 100);
  if (!weights.length) return null;
  const w = weights.sort((a, b) => Math.abs(a - weight) - Math.abs(b - weight))[0];
  return `${key}_n${w / 100}`;
}

/** Typographies du site tirées de la piste de logo retenue (titres et texte), ou null si le thème ne les a pas. */
export function routeFonts(route: { heading: string; headingWeight: number; body: string } | null | undefined): { heading: string; body: string } | null {
  if (!route) return null;
  const heading = fontHandle(route.heading, route.headingWeight);
  const body = fontHandle(route.body, 400);
  return heading && body ? { heading, body } : null;
}

/**
 * Boutique composée dans une direction, avec le contenu du projet (marque, textes, photos, prestations).
 * `ctx` présent : les médias manquants (variantes, catalogue) sont préparés d'abord ; sans `ctx` (vignettes
 * d'aperçu des directions), on compose avec ce qui existe déjà, sans rien générer.
 */
export async function composeShop(projectId: string, directionOpt?: DirectionId, ctx?: JobContext | null, prepare = ctx !== undefined, clientAdaptation = false) {
  const p = loadProject(projectId);
  const brand = p.brand;
  const preparedIdentity=(await import("../preparation/store")).stateOf(projectId)?.stages.brand?.status==="approved";
  if (!brand) throw new Error(L("La marque doit être définie avant la boutique.", "The brand must be defined before the store."));
  // Rédaction : celle du contrat amont quand il la dit prête, sinon celle enregistrée pour le projet, sinon locale.
  const copy = (await import("../theme/strategic-copy")).strategicCopy(projectId, handoffCopy(projectId) ?? savedCopy(projectId) ?? localCopy(p.product, brand, p));
  if (prepare) await ensureVariantMedia(ctx ?? null, projectId);
  const { slots, files, gallery, variantImages } = collectImages(projectId);
  // Médias du contrat amont (10 images + vidéo d'ouverture, ou 10 photos + 2 vidéos) : affectés explicitement aux
  // emplacements du thème ; un média sans emplacement est listé « non placé », un emplacement sans média reste vide.
  const handoff = applyHandoff(projectId, slots, files, (assetId, hint) => {
    const a = getAsset(assetId);
    return a && a.project_id === projectId && !a.deleted_at ? { filename: themeFileName(a, hint) } : null;
  });
  const services = p.business === "services";
  // Entreprise de services : les photos du marchand (rôle « lifestyle ») illustrent ouverture, prestations, méthode et réalisations.
  if (services) serviceSlots(projectId, slots, files);
  const main = storeProduct(p, copy, gallery, variantImages);
  main.contentTarget = "product:main";
  attachVariantMedia(projectId, main, files, themeFileName);
  // Boutique multi-produit ou niche : les autres produits sont détourés, mis en packshot et rangés en collections.
  let catalog: ReturnType<typeof catalogStore> | null = null;
  if (!services && p.storeType !== "mono" && p.catalog.length) {
    if (prepare) await ensureCatalogMedia(ctx ?? null, projectId);
    catalog = catalogStore(loadProject(projectId), main, themeFileName);
    Object.assign(files, catalog.files);
  }
  const direction = directionOpt ?? brand.direction;
  ctx?.progress(0.2, L(`Composition de la boutique (direction ${directionById(direction).name})`, `Composing the store (${directionById(direction).name} direction)`));
  // Sections de la bibliothèque des thèmes du catalogue : remplies avec les textes et les photos du projet.
  const fill = libraryFiller(files, contentContext(p, { language: contentLang(), store: { shopName: brand.name, product: main, collections: catalog?.collections ?? [], products: catalog?.products } } as unknown as ThemeSpec, false), p.settings.socialLinks);
  const spec = buildSpec({
    fill,
    direction,
    shopName: brand.name,
    // Palette verrouillée par la direction (ou « Vos couleurs » du client) ; ancienne marque dans sa direction
    // actuelle : couleurs de la piste de logo retenue, comme avant.
    palette: preparedIdentity?brand.palette:clientAdaptation&&REFERENCE_DIRECTIONS.some(d=>d.id===direction)&&brand.paletteMode!=="direction"?(effectivePalette(brand)??brand.palette):brand.paletteMode || direction !== brand.direction ? paletteFor(brand, direction) : (effectivePalette(brand) ?? brand.palette),
    // Typographies de la piste de logo retenue (logo, site et réseaux parlent d'une seule voix), quelle que soit la
    // direction ; à défaut, celles de la marque si elles ont été choisies (IA ou client), pas recopiées d'une direction.
    fonts: preparedIdentity||brand.validated?.includes("fonts")?brand.fonts:routeFonts(brand.logo?.route) ?? ((directionOpt && directionOpt !== brand.direction) || brand.generatedBy === "local" ? undefined : brand.fonts),
    copy,
    images: slots,
    files,
    product: main,
    social: p.settings.socialLinks,
    language: contentLang(),
    ...(services ? { business: "services" as const, services: p.services, servicesTermsHtml: serviceTermsHtml(p.services), activity: tradeText(p) } : {}),
    ...(catalog ? { storeType: p.storeType, products: catalog.products, collections: catalog.collections } : {}),
  });
  if (handoff) spec.meta = { ...spec.meta, handoff: handoff as unknown as Record<string, unknown> };
  if(clientAdaptation) await (await import("../theme/client-adaptation")).adaptClientReference(spec,p,copy,ctx);
  const strategy=strategySelection(projectId);
  if (clientAdaptation && strategy) spec.meta={...spec.meta, strategy: { id:strategy.id, version:strategy.version, angleId:strategy.angleId }};
  if(clientAdaptation && strategy && getStrategyState(projectId).alignment.some(c=>c.module==="copy"&&!c.aligned))spec.meta={...spec.meta,strategy:{...spec.meta!.strategy!,retainedPaths:["upstream:shop_copy"],alignment:"mixed"}};
  const delivered = deliverContent(spec, p, spec.language ?? contentLang());
  if(clientAdaptation&&strategy){
    const retained=delivered.filter(trace=>{const row=one<{id:string}>('SELECT id FROM content_documents WHERE project_id=? AND doc_key=? AND version=?',projectId,trace.docKey,trace.version);return !row||!strategySourceCompatible(projectId,'seo',row.id,strategy);}).map(trace=>`upstream:seo:${trace.docKey}:${trace.version}`);
    if(retained.length)spec.meta={...spec.meta,strategy:{...spec.meta!.strategy!,retainedPaths:[...(spec.meta?.strategy?.retainedPaths??[]),...retained],alignment:'mixed'}};
  }
  bindReferenceOffers(spec, p, new Set(delivered.map((d) => d.target)));
  if (!services) bindProductContent(spec, p);
  if(clientAdaptation)(await import("../theme/adaptation-preservation")).bindAdaptationProductTargets(spec);
  return { p, direction, services, catalog, spec };
}

export async function buildShop(ctx: JobContext | null, projectId: string, opts: { direction?: DirectionId; useAi?: boolean; summary?: Bi; engine?: "v1" | "v2"; language?: LanguageId; prepareOnly?: boolean } = {}) {
  return withSiteStrategy(projectId,()=>buildShopInScope(ctx,projectId,opts));
}
async function buildShopInScope(ctx:JobContext|null,projectId:string,opts:Parameters<typeof buildShop>[2]={}) {
  if(!strategySelection(projectId))assertStrategyChosen(projectId);
  const {assertThemeAllowed}=await import("../plan-gates");
  const chosen=opts.direction??loadProject(projectId).brand?.direction;
  if(chosen)assertThemeAllowed(projectId,chosen,currentTheme(projectId)?.spec.direction??null);

  if((await import("../preparation/store")).stateOf(projectId)){
    const target=opts.direction??currentTheme(projectId)?.spec.direction;
    const selected=REFERENCE_DIRECTIONS.find(d=>d.id===target);
    if(!selected||opts.engine==="v2")throw new UserFacingError(L("Choisissez un thème disponible dans la galerie avant de composer ce projet. Aucun gabarit générique n’est substitué.","Choose an available gallery theme before building this project. No generic template is substituted."));
    opts={...opts,direction:selected.id,engine:"v1"};
  }

  // Projet déjà dans l'un des quatre thèmes de référence : recomposé dans ce thème (bibliothèque de sa famille), jamais
  // remplacé par des sections V2 hors bibliothèque (catalogue, « recomposer », nouveau site).
  {
    const existing = currentTheme(projectId);
    // A historical V2 theme can share a direction id without being that reference composition.
    // Only an explicit choice may replace it; reading/rebuilding it must preserve its engine.
    const installed = REFERENCE_DIRECTIONS.find((d) => d.id === (opts.direction ?? (existing?.spec.meta?.engine === "v2" ? null : existing?.spec.direction)));
    if (installed) {
      if (opts.engine === "v2") throw new UserFacingError(L(`Ce projet utilise le thème ${installed.name} : il se recompose dans ce thème, pas dans un langage visuel V2.`, `This project uses the ${installed.name} theme: it is rebuilt in that theme, not in a V2 visual language.`));
      opts = { ...opts, direction: installed.id, engine: "v1" };
    }
  }

  const parent = currentTheme(projectId)?.version.id ?? null;
  // Theme Engine V2 (phase 10A) par défaut pour toute nouvelle composition ; une direction V1 explicitement choisie
  // (galerie des thèmes, « change de direction ») ou un projet réglé sur l'ancien moteur garde le moteur V1.
  const engine = opts.engine ?? (opts.direction || (loadProject(projectId).settings as { themeEngine?: string }).themeEngine === "v1" ? "v1" : "v2");
  if (engine === "v2") {
    const { buildShopV2 } = await import("../theme-v2/engine");
    const r = await buildShopV2(ctx, projectId, { language: opts.language, summary: opts.summary });
    return { versionId: r.versionId, number: r.number, delivery: r.delivery };
  }
  const { p, direction, services, catalog, spec: built } = await composeShop(projectId, opts.direction, ctx, !REFERENCE_DIRECTIONS.some(d=>d.id===(opts.direction??loadProject(projectId).brand?.direction)), true);
  let spec = built;
  let author: "ai" | "system" = "system";
  // Résumé de la version enregistré dans les deux langues : affiché ensuite dans celle de l'interface.
  let summary: Bi = opts.summary ?? inBothLangs(() => (services ? L(`Site créé — direction ${directionById(direction).name}`, `Website created — ${directionById(direction).name} direction`) : L(`Boutique créée — direction ${directionById(direction).name}`, `Store created — ${directionById(direction).name} direction`)));
  const append = (b: Bi) => (summary = { fr: summary.fr + b.fr, en: summary.en + b.en });
  // Composition éprouvée de la direction : reprise si la composition de l'IA est jugée ratée à la relecture visuelle.
  const directionSpec = spec;
  const directionSummary = summary;
  let designedByAi = false;
  // Relecture visuelle (si elle a lieu) : sert au verdict de qualité de la version enregistrée.
  let reviewed: { score: number } | null = null;
  let reviewedKept = true;
  if (!REFERENCE_DIRECTIONS.some(d=>d.id===direction) && opts.useAi !== false && llmConfigured() && ctx) {
    try {
      const design = await ctx.step(`design:${direction}`, () => aiDesignHome({ userId: p.userId, projectId, jobId: ctx.job.id, usageKey: `${ctx.job.id}:design:${direction}` }, p, spec));
      const ops: ThemeOp[] = [];
      // Section entièrement écrite par l'IA : forfait Dominer seulement (même règle que le chat et les opérations).
      const owner = one<{ id: string; role: "client" | "admin" }>("SELECT id, role FROM users WHERE id = ?", p.userId);
      const customAllowed = !!owner && sectionGenerationAllowed(owner, projectId);
      if (customAllowed && design.custom && /^es-custom-[a-z0-9-]{2,40}$/.test(design.custom.type)) ops.push({ op: "custom_section", type: design.custom.type, name: design.custom.name.slice(0, 25), liquid: design.custom.liquid });
      const fresh: ThemeSpec = { ...spec, settings: { ...spec.settings, ...Object.fromEntries(Object.entries(design.globals ?? {}).filter(([, v]) => v !== undefined)) }, templates: { ...spec.templates, index: { sections: {}, order: [] } } };
      // Site de services : aucune section de vente, même si l'IA en propose.
      const SALES = /^(featured-product|featured-collection|collection-list|product-|shipping-journey|featured-offer|countdown|main-)/;
      // Section d'un type inconnu proposée par l'IA : retirée seule (le reste de la composition payée est gardé).
      for (const s of design.index) if (!(services && SALES.test(s.type)) && sectionSchema(fresh, s.type)) ops.push({ op: "add_section", template: "index", type: s.type, settings: s.settings, blocks: s.blocks });
      // Catalogue : la grille de produits figure toujours juste après l'ouverture (celle de la bibliothèque du projet).
      const kind = projectKind(p);
      const grid = sectionIncompatibility(fresh, "featured-collection", kind) ? "fs-products" : "featured-collection";
      if (catalog && !design.index.some((s) => s.type === "featured-collection" || s.type === "fs-products")) {
        const first = ops.findIndex((o) => o.op === "add_section");
        const heading = p.storeType === "multi" ? C("Les incontournables", "Best sellers") : C("La sélection", "The selection");
        ops.splice(first + 1, 0, { op: "add_section", template: "index", type: grid, settings: grid === "fs-products" ? { heading, layout: "grid", source: "collection", collection: "all", limit: 8 } : { heading, collection: "all", limit: 8, columns: 4 } });
      }
      // Finitions d'agence (doublons, sections d'espaces réservés, images inexistantes…) avant tout contrôle.
      // Bibliothèque de la famille du projet : une section d'une autre famille proposée par l'IA est refusée seule.
      const r = applyOps(fresh, ops, { storeKind: kind });
      r.spec = tidyComposition(r.spec, { strictAssets: true });
      if (r.spec.templates.index.order.length >= 4 && !validateSpec(r.spec).length) {
        spec = r.spec;
        author = "ai";
        designedByAi = true;
        summary = inBothLangs(() => L(`Boutique conçue par l'IA — ${design.reasoning.slice(0, 160)}`, `Store designed by AI — ${design.reasoning.slice(0, 160)}`));
      }
    } catch (e) {
      if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
      console.warn("[shop] composition IA indisponible, direction conservée :", (e as Error).message);
    }
    // Relecture visuelle : l'IA regarde la boutique rendue (ordinateur et téléphone) et corrige ce qui se voit.
    try {
      ctx.progress(0.7, L("Relecture visuelle de la boutique", "Visual review of the store"));
      const review = (reviewed = await ctx.step(`review:${direction}`, async () => {
        const shots = await snapshotTheme(spec);
        // La fiche produit est relue avec l'accueil (galerie, bloc d'achat, sections sous l'achat) ; jamais pour un site de services.
        const product = shots && !services ? await snapshotTheme(spec, `/products/${spec.store.product.handle}`, { desktopSheets: 2, mobileSheets: 1 }).catch(() => null) : null;
        return shots ? aiReviewHome({ userId: p.userId, projectId, jobId: ctx.job.id, usageKey: `${ctx.job.id}:review:${direction}` }, p, spec, { ...shots, product }) : null;
      }));
      if (review && designedByAi && review.score < MIN_DESIGN_SCORE) {
        reviewedKept = false;
        // Défauts visibles sur la composition de l'IA : on ne la montre pas, la composition de la direction est gardée.
        spec = directionSpec;
        author = "system";
        summary = directionSummary;
        append(inBothLangs(() => L(` · composition de l'IA écartée à la relecture visuelle (${review.score}/10)`, ` · AI layout discarded at visual review (${review.score}/10)`)));
      } else if (review?.ops.length) {
        const r = applyOps(spec, services ? review.ops.filter((o) => !("type" in o && typeof o.type === "string" && /^(featured-product|featured-collection|collection-list|product-|shipping-journey|featured-offer|countdown)/.test(o.type))) : review.ops, { storeKind: projectKind(p) });
        r.spec = tidyComposition(r.spec, { strictAssets: true });
        // Une relecture qui viderait l'accueil (moins de 4 sections) ou en retirerait l'ouverture n'est pas appliquée.
        const opening = (t: ThemeSpec) => t.templates.index.sections[t.templates.index.order[0]]?.type ?? "";
        const keepsOpening = !/^(hero-|video-|slideshow)/.test(opening(spec)) || /^(hero-|video-|slideshow)/.test(opening(r.spec));
        if (r.applied.length && r.spec.templates.index.order.length >= 4 && keepsOpening && !validateSpec(r.spec).length) {
          spec = r.spec;
          author = "ai";
          append(inBothLangs(() => L(` · relue sur captures (${review.score}/10, ${r.applied.length} correction${r.applied.length > 1 ? "s" : ""})`, ` · reviewed on screenshots (${review.score}/10, ${r.applied.length} fix${r.applied.length > 1 ? "es" : ""})`)));
        }
      } else if (review) append(inBothLangs(() => L(` · relue sur captures (${review.score}/10)`, ` · reviewed on screenshots (${review.score}/10)`)));
    } catch (e) {
      if (e instanceof JobCancelled || e instanceof JobPaused) throw e;
      console.warn("[shop] relecture visuelle indisponible :", (e as Error).message);
    }
  }
  // Changement de thème ou nouveau remplissage : les sections ajoutées par le client et ses réglages sont reportés sur
  // la nouvelle composition (une section incompatible avec le thème ou la catégorie reste masquée, jamais supprimée ;
  // en cas de conflit avec une nouvelle valeur automatique, la valeur du client gagne et le conflit est signalé).
  const clientCompositionBaseline = spec.meta?.adaptation ? structuredClone(spec) : null;
  if (opts.direction) {
    const prev = currentTheme(projectId);
    if (prev && !prev.spec.imported) {
      const kind = projectKind(p);
      const lang = (spec.language ?? "fr") as "fr" | "en";
      const baseline = compositionBaseline(projectId, prev.version.number);
      const kept = preserve(spec, preservation(baseline, prev.spec), baseline, kind, lang);
      const problemsAfter = validateSpec(kept.spec);
      if (!problemsAfter.length) {
        spec = kept.spec;
        (await import("../theme/adaptation-preservation")).preserveClientRecords(spec,prev.spec,baseline);
        spec.meta = { ...spec.meta, carryOver: kept.report as unknown as Record<string, unknown> };
        if(spec.meta.strategy && prev.spec.meta?.strategy?.angleId !== spec.meta.strategy.angleId){const retained=[...(spec.meta.strategy.retainedPaths??[]),...kept.report.reapplied.filter(x=>/text|heading|title|label|button|image|video|@blocks/.test(x.key)).map(x=>`${x.template}:${x.id}:${x.key}`)];spec.meta.strategy={...spec.meta.strategy,retainedPaths:retained,alignment:retained.length?"mixed":"prepared"};}
        const text = describeReport(kept.report, lang);
        if (text) append(inBothLangs(() => L(` · ${describeReport(kept.report, "fr")}`, ` · ${describeReport(kept.report, "en")}`)));
      } else console.warn("[shop] report des retouches du client impossible :", problemsAfter.join(" ; "));
    }
  }
  if(spec.meta?.adaptation)await (await import("../theme/client-adaptation")).verifyAdaptationFiles(spec,p);
  ctx?.progress(.82, L("Vérification des pages, des médias et de la sauvegarde", "Checking pages, media and persistence"));
  const problems = validateSpec(spec);
  if (problems.length) throw new Error(L(`Thème invalide : ${problems.join(" ; ")}`, `Invalid theme: ${problems.join("; ")}`));
  // Niveau de qualité dit honnêtement (Phase 1 : comportement technique inchangé). 8/10 et plus : FINAL ; de 5 à
  // moins de 8 : PROVISOIRE, à améliorer (utilisable, jamais présenté comme un résultat final) ; sous 5 : refusé
  // (la composition de l'IA est alors écartée, celle de la direction gardée, non relue). Sans relecture : non contrôlé.
  const checked = decide("theme_home", reviewed && reviewedKept ? { checker: "ai", score: reviewed.score } : { checker: "none", score: null });
  const quality = checked.verdict === "RETRY" && checked.action === "recheck" ? { ...checked, verdict: "PROVISIONAL" as const, action: "none" as const, reason: L("Le Studio a contrôlé ses pages. Parcourez-les vous-même avant de le mettre en ligne : personne n'a encore relu les images et les textes.", "The Studio checked its pages. Go through them yourself before going live: nobody has reviewed the pictures and texts yet."), provisional: { use: "manual" as const, label: "needs_improvement" as const } } : checked;
  const acquired=currentTheme(projectId);
  if(spec.meta?.adaptation&&acquired?.spec.direction===spec.direction&&acquired.spec.meta?.adaptation?.inputHash===spec.meta.adaptation.inputHash){
    return{versionId:acquired.version.id,number:acquired.version.number,delivery:{state:acquired.spec.meta.adaptation.status==="partial"?"partial":"to_verify",active:true,message:L("Version existante réutilisée, sans nouvelle génération ni double version.","Existing version reused, without new generation or duplicate version."),reasons:acquired.spec.meta.adaptation.issues.map(i=>i.code)}};
  }
  if(opts.prepareOnly && spec.meta?.adaptation){
    const comparable=(s:ThemeSpec)=>canonicalJSON({direction:s.direction,settings:s.settings,groups:s.groups,templates:s.templates,store:s.store,files:s.files,customSections:s.customSections,locks:s.locks,language:s.language});
    const compatible=listThemeVersions(projectId).filter(v=>v.author!=="user").map(v=>themeVersion(projectId,v.id)).find(v=>v && v.spec.meta?.adaptation?.inputHash===spec.meta?.adaptation?.inputHash && comparable(v.spec)===comparable(spec));
    if(compatible)return{versionId:compatible.version.id,number:compatible.version.number,delivery:{state:"to_verify",active:false,message:L("Version compatible déjà acquise réutilisée pour la bascule, sans génération ni nouvelle version.","An acquired compatible version is reused for the switch, without generation or a new version."),reasons:[]}};
  }
  const qcId = saveCheck(quality, { userId: p.userId, projectId, jobId: ctx?.job.id ?? null, candidateId: `theme:${projectId}:${direction}` });
  if (reviewed && !reviewedKept) saveCheck(decide("theme_home", { checker: "ai", score: reviewed.score }), { userId: p.userId, projectId, jobId: ctx?.job.id ?? null, candidateId: `theme-ai-layout:${projectId}:${direction}` });
  if (quality.verdict === "PROVISIONAL") append(inBothLangs(() => L(" · niveau provisoire, à vérifier et améliorer", " · provisional level, review and improve")));
  const conflict = (currentTheme(projectId)?.version.id ?? null) !== parent;
  const v = saveThemeVersion(projectId, spec, JSON.stringify(summary), author, { checks: L(["structure", "schémas des sections", "contraste des couleurs"], ["structure", "section schemas", "color contrast"]), problems, gate: gateMeta(quality, qcId), ...(clientCompositionBaseline ? { clientCompositionBaseline } : {}) }, parent, { activate: !conflict && !opts.prepareOnly });
  strategyContent(projectId,"theme",v.id);
  ctx?.progress(0.95, L("Boutique enregistrée", "Store saved"));
  const active = currentTheme(projectId)?.version.id === v.id;
  return { versionId: v.id, number: v.number, delivery: { state: active ? spec.meta?.adaptation?.status === "partial" ? "partial" : quality.verdict === "FINAL" ? "ready" : "to_verify" : "blocked", active, message: active ? spec.meta?.adaptation?.status === "partial" ? L("Adaptation partielle enregistrée : des médias ou informations restent à compléter.", "Partial adaptation saved: some media or information still need completion.") : L("Thème enregistré ; consultez son contrôle avant utilisation.", "Theme saved; review its check before use.") : L("Tentative conservée en brouillon ; version courante protégée.", "Attempt saved as a draft; current version protected."), reasons: [...(spec.meta?.adaptation?.issues.map(i=>`${i.page} / ${i.section}: ${i.code}`)??[]),quality.reason] } };
}

/**
 * Dernière composition automatique (version enregistrée avec son contrôle de qualité « gate ») au plus tard à la
 * version donnée : c'est la base de comparaison pour reconnaître les ajouts et réglages du client.
 */
export function compositionBaseline(projectId: string, upToNumber: number): ThemeSpec | null {
  const versions = listThemeVersions(projectId).filter((v) => v.number <= upToNumber);
  for (const v of versions) {
    const qc = json<{ gate?: unknown; clientCompositionBaseline?: ThemeSpec }>((v as { qc?: string }).qc ?? "{}", {});
    if (qc && typeof qc === "object" && "gate" in qc) return qc.clientCompositionBaseline ?? themeVersion(projectId, v.id)?.spec ?? null;
  }
  // Legacy automatic first composition: its provenance is server-owned. A later manual version is not a baseline.
  const first = versions.find(v=>v.number===1&&v.author==='system'&&v.parent_id===null);
  const initial = first ? themeVersion(projectId,first.id)?.spec : null;
  return initial && !initial.imported ? initial : null;
}

/** Change de direction : nouvelle version complète (l'ancienne reste restaurable), ajouts et réglages du client reportés. */
export async function switchDirection(ctx: JobContext | null, projectId: string, direction: DirectionId) {
  // Thèmes ouverts au forfait du projet (droits par thème, mission #190) — revérifié ici, dans le worker, quel que soit le chemin (écran, chat).
  const { assertThemeAllowed } = await import("../plan-gates");
  try {
    assertThemeAllowed(projectId, direction, currentTheme(projectId)?.spec.direction ?? null);
  } catch (e) {
    throw new UserFacingError((e as Error).message);
  }
  assertStrategyChosen(projectId);
  // La marque prend la direction et ses couleurs (logo, charte) avant la construction du site.
  const { adoptDirection } = await import("./brand-direction");
  // Le choix de mise en page ne recolore pas une identité déjà approuvée dans le parcours amont.
  if(REFERENCE_DIRECTIONS.some(d=>d.id===direction)){const p=loadProject(projectId);if(p.brand)(await import("../projects")).saveBrand(projectId,{...p.brand,direction});}
  else if((await import("../preparation/store")).stateOf(projectId)?.stages.brand?.status!=="approved")await adoptDirection(projectId, direction);
  return buildShop(ctx, projectId, { direction, useAi: false, summary: inBothLangs(() => L(`Thème ${directionById(direction).name} appliqué`, `${directionById(direction).name} theme applied`)) });
}

export function hasTheme(projectId: string) {
  return !!currentTheme(projectId);
}
