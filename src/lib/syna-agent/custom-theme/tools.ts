/**
 * Outils SINA des THÈMES SUR MESURE (étape 6 ; décision du propriétaire du 9 novembre 2026 : « on ne va plus appeler
 * ça maquette mais thème sur mesure » ; « elle doit pouvoir tout faire sur ses thèmes et sections »).
 *  - custom.sections  : sections de la bibliothèque de la famille choisie, par rôle (gratuit) ;
 *  - custom.design    : conçoit le thème de A à Z par le Studio (payant, prix annoncé et accord d'abord) ;
 *  - custom.compose   : monte une composition DICTÉE par le client (sections choisies par lui), règles contrôlées ;
 *  - custom.build     : textes et photos du thème à la marque, en tâche de fond (payant, prix annoncé et accord d'abord) ;
 *  - custom.show      : montre le thème en vrai (pages, téléphone, désignation d'un élément) ;
 *  - custom.section   : lit le HTML d'une section avant de la modifier ;
 *  - custom.structure : ajoute, retire, déplace, remplace des sections ou des pages ;
 *  - custom.edit      : modifie une section sur demande (textes, mise en page, couleurs, élément désigné, photo du client) ;
 *  - custom.photo     : crée une photo pour une section (payant, prix annoncé et accord d'abord) ;
 *  - custom.undo      : annule la dernière modification ;
 *  - custom.choose    : enregistre le thème choisi PAR LE CLIENT.
 * Payants (carte d'accord avant) : custom.design, custom.build et custom.photo ; tout le reste est gratuit ; rien n'est publié.
 */
import { z } from "zod";
import { riskCount } from "./risk";
import { L } from "../../i18n-server";
import { all, one, tx } from "../../db";
import { deliveryBlocker } from "../site-checks";
import { recordDelivery } from "../site-delivery";
import { assetUrl, getAsset, saveAsset } from "../../library";
import { aiSiteImageHd, photoRequestMaxMicro, PUBLICATION_PROMPT_MAX_BYTES, withQuotedImageRoute } from "../../ai/media-providers";
import { budgetPctTu } from "../../ai/budget-pct";
import { peopleAllowed } from "../../people-policy";
import { getRun } from "../store";
import type { AgentTool, ToolResult, ToolContext } from "../types";
import { project } from "../tools/common";
import { loadProject } from "../../projects";
import { nomDeLOnglet } from "../../studio-nav";
import { loadFamilyChoice, saveFamilyChoice, siteArtUniverse } from "../section-families";
import { codePhotoPrompt } from "../mockup-code/code-mockup";
import { hdAspect } from "../mockup-code/prompts";
import { imageReferences, mockupImageRoute } from "../mockup-code/tools";
import { cutoutPhoto, FOND_A_DETOURER } from "./cutout-photo";
import { authenticSection, isCutoutPhoto, familySections, libSection, onlyFor, sectionByRef, isCardSection } from "./library";
import { allSections, applyStructure, BUY_OPTIONS, checkCustomTheme, findSection, loadConcepts, loadCustomTheme, replaceOnce, requiredPages, saveConcepts, saveCustomTheme, scopedCss, sectionHtml, THEME_KEY, titreDe, MAX_PRODUCT_PAGES, undoCustomTheme, type CtSection, type CustomTheme, type MenuItem, type SiteKind, type StructureOp } from "./theme";
import { listProducts } from "../../products/catalog";
import { activityPlan, companyOf } from "../activity";
import { brandBrief, remplacerLePassage, siteCopyModel } from "./brand";
import { type Ambiance, DESIGN_CALLS_MAX, DESIGN_CAP_MICRO, DESIGN_OUTPUT_TOKENS, DESIGN_REVIEW_SYSTEM, DESIGN_SYSTEM, DESIGN_TYPICAL_MICRO, DesignPatchSchema, DesignSchema, applyDesignPatch, designGaps, designPrompt, intentText, varietyGaps, type Design } from "./design";
import { referencesBrief, sectorOf } from "./references";
import { fitFormes, fitRythme, ordreGaps, partitionChoisie, photosAuthentiquesManquantes, pieceTenable, varieteGaps, type OrdreFacts, type SiteMonte } from "./ordre";
import { MIN_SECTIONS_IMPORTANTE, pageKind, partitionsBrief, partitionsPermises, typesAccueilPermis, type AngleRole, type PageKind } from "./partitions";
import { preuvesBrief, preuvesDe, preuvesDemandees, type Preuves } from "./preuves";
import { SECOND_REGARD_CALLS_MAX, SECOND_REGARD_CAP_MICRO, SECOND_REGARD_SYSTEM, SECOND_REGARD_TYPICAL_MICRO, SecondRegardSchema, secondRegardPrompt, secondRegardRefus, type RegardPage, type SecondRegard } from "./second-regard";
import { avecLesFaitsConnus, clientNotes } from "./site-facts";
import { roleOf } from "../angle-roles";
import { built, cardOf, cardOfTheme, conceptGaps, registryGaps, type ThemeCard } from "./identity-card";
import { educated, knowledgeCapMicro, knowledgeTypicalMicro, themeKnowledgeReady } from "./knowledge";
import { proposeMenu, validMenu } from "./menu";
import { choixDeLaFamille, familleGaps, fitFamille } from "./familles";
import { estSignature, fitSignature, fitSigne, signatureGaps, signeGaps } from "./signatures";
import { fitStyle, styleGaps } from "./styles-de-page";
import { dataGaps, tenueMetiers, tenueReseaux, tenueVitrine } from "./tenue-data";
import { achatFacts } from "./buy-block";
import { installCustomTheme } from "./install";
import { preparerLaMiseEnLigne } from "./edition";
import { pieceQuiFonctionne, siteDessine as siteEstDessine } from "./dessinees";
import { sansSonCatalogue } from "./fiches-du-catalogue";
import { siteDuClient, suivreSonCatalogue } from "./site-du-client";
import { menuProducts } from "./render";
import { ORIGINALITY_CALLS_MAX, ORIGINALITY_CAP_MICRO, ORIGINALITY_SYSTEM, ORIGINALITY_TYPICAL_MICRO, OriginalitySchema, originalityNote, originalityPrompt, type Originality, type OriginalityOutcome } from "./originality";
import { LOOK_CAP_MICRO, LOOK_PAGES_MAX, LOOK_TYPICAL_MICRO } from "./looks";
import { DEFAULT_TENUE, TenueRetoucheSchema, constructionsOf, isTenueSection, sansArche, tenueSection, validConstruction } from "./tenue";
import { ecartVariete, estVariete, fitVarietePieces, fitVarieteSites, METIER_COMPARES, SITES_COMPARES, varieteSitesBrief, varieteSitesGaps, type SiteVu } from "./variete-sites";
import { llmJson, plafondDuPremierAppel, routeLlm, type LlmCall } from "../../ai/llm";
import { sansNomDExemple } from "./noms-exemple";
import { FX_SAFETY, requirePrice, usdToEur } from "../../ai/config";
import { EUR } from "../../billing";
import { getJsonSetting } from "../../settings";
import { withTrace } from "../../ai/trace";
import { jobSpentMicro } from "../budget";
import { loadShopOffers } from "../product-features";
import { enqueue, pendingJob } from "../../jobs";
import { siteSeFait } from "../construction";
import { stateOf } from "../../preparation/store";
import { journeyOf, setStep as setJourneyStep, updateJourney as updateJourneyConv } from "../journey";
import { retenirLaVersion, versionDefaite } from "../parcours-actions";
import { compatible } from "./pistes";
import { avecSesPages } from "./pages-obligatoires";
import { galleryCheckMaxMicro } from "./gallery";
import { designPhotos, lignePhotosDeLaPlanche, photoBudgetBrief, photoBudgetGaps } from "./photo-budget";
import { briefUsable, misplacedProductPhotos, productSlotSection, showsProductAlone } from "./brand";
import { clientImages, CUSTOM_BRAND_JOB, examplePhotoCount, productImageIds, photoSlots, photosToCreate, COPY_REVIEW_CAP_MICRO, MAX_COPY_FIXES, MAX_PHOTO_FIXES, MIN_PHOTOS_TO_REVIEW, PHOTO_REVIEW_CAP_MICRO, SECTION_TEXT_CAP_MICRO, SITE_PLAN_CAP_MICRO, siteArtDirection, sitePhotoName, textPlacementLine, type ImagesMode } from "./brand";
import { causePourLeClient } from "../../ai/phrase-pour-le-client";
import { dossierSansLaConsigne, strategieChoisie, strategieEnBref } from "../angles-v2/communication";

/** Ce que le client voit dans le fil : l'aperçu vivant de son thème et sa composition. */
/** La carte du site dans le fil après une modification : l'aperçu et ses pages, sans le détail (custom.show le donne). */
export function carteDuFil(projectId: string, t: CustomTheme) {
  return { href: `/api/projects/${projectId}/custom-theme?studio=1&embed=1&rev=${t.rev}`, boutique: `/studio/${projectId}/boutique`, open: `/api/projects/${projectId}/custom-theme?rev=${t.rev}`, rev: t.rev, choisi: !!t.chosen, pages: suivreSonCatalogue(projectId, t).pages.map((p) => ({ key: p.key, label: p.label })) };
}
/** Les fiches qui suivent son catalogue, dites à SINA : au-delà, elles se ressemblent toutes. */
const FICHES_DITES = 12;

export function themeCard(projectId: string, t: CustomTheme) {
  const desc = (s: CtSection) => ({ uid: s.uid, titre: titreDe(s), role: libSection(s.id)?.role ?? "?" });
  const vu = suivreSonCatalogue(projectId, t).pages, suivies = vu.filter((p) => p.suit && p.product);
  return {
    href: `/api/projects/${projectId}/custom-theme?studio=1&embed=1&rev=${t.rev}`,
    boutique: `/studio/${projectId}/boutique`,
    open: `/api/projects/${projectId}/custom-theme?rev=${t.rev}`,
    rev: t.rev, famille: t.family, style: t.style, choisi: !!t.chosen,
    enTete: t.header ? desc(t.header) : null, piedDePage: t.footer ? desc(t.footer) : null, recherche: t.search ? desc(t.search) : null,
    pages: vu.filter((p) => !suivies.includes(p) || suivies.indexOf(p) < FICHES_DITES).map((p) => (suivies.includes(p) ? { key: p.key, label: p.label, suitLeCatalogue: true, sections: p.sections.map((s) => ({ uid: s.uid, titre: titreDe(s) })) } : { key: p.key, label: p.label, sections: p.sections.map((s) => ({ ...desc(s), textesClient: !!s.clientTexts, retouchee: !!(s.html || s.css) })) })),
    ...(suivies.length ? { fichesQuiSuiventLeCatalogue: `${suivies.length} produit${suivies.length > 1 ? "s ont" : " a"} une fiche simple, faite toute seule : ses photos, son prix, sa description, et les parties vraies pour toute la marque. L'écrire dans la mise en page de sa fiche dessinée : site.dessiner avec fiches.` } : {}),
    aRevoir: checkCustomTheme(t).map((x) => `${x.level} : ${x.text}`),
    // Photos d'exemple encore à remplacer (essai du 9 novembre : SINA les devinait au nom des fichiers, à tort).
    photosExemple: photoSlots(t).slice(0, 60).map((x) => `${x.place} › ${x.section}`),
  };
}
const ref = (r: string) => {
  const l = sectionByRef(r);
  if (!l) throw new Error(`section « ${r} » absente de la bibliothèque (custom.sections pour la liste)`);
  return l.id;
};
/** Genre de site du projet : produits ou services, et nombre de produits (une page Boutique dès qu'il y en a plusieurs). */
/** Ce que vend le client, dans ses mots : sa description de départ, son produit, ses fiches produits, ses prestations. */
export function offerWords(ctx: ToolContext): string {
  const p = project(ctx);
  let list: ReturnType<typeof listProducts> = [];
  try { list = listProducts(p.id); } catch { /* catalogue absent */ }
  let said = "";
  try { said = String(journeyOf(ctx.conversationId).start.offer?.value ?? ""); } catch { said = ""; }
  try { said += " " + String((stateOf(p.id)?.stages as { brief?: { data?: { description?: string } } } | undefined)?.brief?.data?.description ?? ""); } catch { /* fiche absente */ }
  const services = p.business === "services" ? (p.services?.services ?? []).map((x) => x.name) : [];
  return [said, p.product?.name, p.product?.category, p.product?.summary, ...list.map((x) => x.data.title), ...services].filter(Boolean).join(" ").toLowerCase();
}
export function siteKind(ctx: ToolContext): SiteKind {
  const p = project(ctx);
  let list: ReturnType<typeof listProducts> = [];
  try { list = listProducts(p.id); } catch { /* catalogue absent */ }
  const text = offerWords(ctx);
  const word = (list: string) => new RegExp(`(?<!\\p{L})(?:${list})(?!\\p{L})`, "u");
  const genre = word("vêtements?|mode|prêt-à-porter|maroquinerie|sacs?|bijoux|ceintures?|casquettes?|bonnets?|robes?|t-shirts?|tee-shirts?|sweats?|hoodies?|pantalons?|jeans?|vestes?|chemises?|jupes?|chaussures?|baskets?|sneakers?|streetwear|lingerie|maillots?").test(text) ? "mode"
    : word("thés?|infusions?|tisanes?|rooibos|matcha|earl grey").test(text) ? "the" : null;
  return {
    business: p.business === "services" ? "services" : "products", products: list.length || 1, platform: p.platform || "shopify", genre,
    productPhotos: list.flatMap((x) => (x.data.images ?? []).map((im) => im.assetId).filter((id): id is string => !!id)),
    clientImages: (() => { try { return clientImages(p.id).length; } catch { return 0; } })(),
    biensEnPhoto: (() => { try { return p.business === "services" ? (tenueMetiers(p.id).biens ?? []).filter((b) => b.photos.length).length : 0; } catch { return 0; } })(),
  };
}
/** Genre de site pour le classement des photos (produits ou services, vraies photos de produits ou non). */
// Boutique : un emplacement de produit (carte, bloc d'achat, vignette) n'est JAMAIS une photo à créer, que le client ait
// déjà donné ses photos ou non (décision du 17 novembre 2026 : un produit ne s'invente pas ; « Ta photo ici » l'attend).
const photoSite = (ctx: ToolContext) => { const k = siteKind(ctx); return { business: k.business, productPhotos: k.business === "products" || (k.productPhotos?.length ?? 0) > 0, productIds: productImageIds(project(ctx).id) }; };
/**
 * Famille de sections du projet. Depuis le lot 4 (thème unique du Studio, 16 novembre 2026), le client ne la choisit
 * plus : les familles restent en coulisses, jamais montrées ni nommées. Un projet sans choix prend le socle commun.
 */
const familyOrError = (projectId: string) => loadFamilyChoice(projectId) ?? saveFamilyChoice(projectId, { family: "classique" });
/**
 * Enregistre une modification. Un montage complet (`strict`) doit tout respecter ; une retouche n'est refusée que si
 * elle CRÉE un point bloquant (essai Heure Dorée du 9 novembre : un thème qui avait déjà un défaut refusait toute
 * modification, même celle qui le corrigeait). Les points bloquants restants sont dits, et le devis reste refusé
 * tant qu'il en reste (buildPlan).
 */
export function saved(ctx: ToolContext, t: CustomTheme, what: string, o: { strict?: boolean; /** Une retouche : seulement ce qui a changé dans le fil. */ retouche?: boolean; /** Ce que le client lit : la partie touchée et ce qui y change. */ dit?: { quoi: string; detail?: string } } = {}) {
  const p = project(ctx);
  const site = siteKind(ctx);
  // Ce qui se montre sans s'enregistrer (la fiche d'un produit ajouté depuis, sa page boutique) : un lien peut y mener.
  const montrees = t.pages.map((x) => x.key), montreesAvant = siteDuClient(p.id)?.pages.map((x) => x.key) ?? [];
  t = sansSonCatalogue(t, loadCustomTheme(p.id));
  const problems = checkCustomTheme(t, site, montrees);
  // Un site enregistré avant le minimum de dix sections (16 novembre 2026) garde ses pages : une fiche de plus, copie de
  // sa fiche commune, n'est pas un défaut NOUVEAU (le message est le même, au nom de la page près).
  const key = (x: string) => x.replace(/^« [^»]+ » (?=n'a que \d+ section)/, "").replace(/\d+/g, "#");
  const before = o.strict ? null : loadCustomTheme(p.id);
  const known = new Set(before ? checkCustomTheme(before, site, montreesAvant).filter((x) => x.level === "bloquant").map((x) => key(x.text)) : []);
  const all = problems.filter((x) => x.level === "bloquant");
  const blocking = all.filter((x) => !known.has(key(x.text)));
  if (blocking.length) return { ok: false, internal: true, summary: L(`Rien n'est enregistré : ${blocking.map((x) => x.text).join(" ; ")}.`, "Not saved: rule broken."), hint: "Corrige la composition (règles du propriétaire) puis relance, en UN SEUL appel (op « replace », ou retirer et ajouter dans les mêmes ops) ; ne dis jamais au client que c'est fait." };
  const still = all.filter((x) => known.has(key(x.text))).map((x) => x.text);
  const next = saveCustomTheme(p.id, t);
  const verified = loadCustomTheme(p.id)?.rev === next.rev;
  // Seulement ce qui a changé (audit de la conversation, 22 novembre 2026) : la version, les pages pour la carte du fil, et
  // les points à revoir nouveaux. La carte entière du site reste dans custom.show.
  const card = o.retouche ? carteDuFil(p.id, next) : themeCard(p.id, next);
  const review = problems.filter((x) => x.level === "à revoir").map((x) => x.text);
  const avantARevoir = new Set(before ? checkCustomTheme(before, site, montreesAvant).filter((x) => x.level === "à revoir").map((x) => x.text) : []);
  const nouveaux = review.filter((x) => !avantARevoir.has(x));
  return {
    ok: verified,
    // Le client lit ce qui a changé sur son site ; les points à revoir, avec leurs noms de pièces, sont pour SINA.
    summary: L(o.dit ? `${o.dit.quoi}.` : `Site ${what}.`, "Your site is saved."),
    hint: [
      still.length ? `Encore à corriger avant le montage à la marque : ${still.join(" ; ")}.` : "",
      nouveaux.length ? `Ce changement a créé un défaut : ${nouveaux.join(" ; ")}. Corrige-le, ou annule (custom.undo).` : review.length && !o.retouche ? `À revoir : ${review.join(" ; ")}.` : "",
      o.retouche ? "Dis-lui en une phrase ce qui a changé ; il le voit dans l'aperçu." : `Le thème est en place dans l'onglet ${nomDeLOnglet("boutique", p.business, "fr")} (aperçu en grand, « Désigner un élément ») ; un aperçu et son lien s'affichent dans le fil. Dis au client ce qui a changé, en deux phrases. Textes et photos d'exemple : dis-le tant qu'ils ne sont pas remplacés (textesClient).`,
    ].filter(Boolean).join(" "),
    data: { customTheme: card, version: next.rev, ...(nouveaux.length ? { nouveauxARevoir: nouveaux } : {}) },
    changes: [{ module: "site", object: "site", summary: L(o.dit?.detail ?? what, o.dit?.detail ?? what), after: { rev: next.rev }, verified }],
  };
}

const sectionsTool: AgentTool<{ role?: string; query?: string }> = {
  name: "custom.sections", module: "site", kind: "read", needsProject: true,
  description: "Étape 6 gratuite. Lis avant custom.compose ou custom.structure. Sections de la famille choisie par le client, par rôle et fonction. Filtre role ou query (titre, description). Choisis selon métier, marque, angle, émotion et contenu réel.",
  args: z.object({ role: z.string().max(40).optional(), query: z.string().max(80).optional() }).strict(),
  run: (ctx, a) => {
    const p = project(ctx);
    let f;
    try { f = familyOrError(p.id); } catch (e) { return { ok: false, summary: (e as Error).message, hint: "Montre d'abord les familles au client (theme.families)." }; }
    const q = a.query?.toLowerCase();
    const dessine = siteEstDessine(loadCustomTheme(p.id)), list = familySections(f.family).filter((s) => (!dessine || pieceQuiFonctionne(s.id)) && (!a.role || s.role === a.role.toLowerCase()) && (!q || `${s.title} ${s.does} ${s.kind}`.toLowerCase().includes(q)));
    const byRole: Record<string, { id: string; titre: string; place: string; fait: string; cartes?: true; seulementPour?: string; aTenue?: true; constructions?: string[] }[]> = {};
    for (const s of list) (byRole[s.role] ??= []).push({ id: s.id, titre: s.title, place: s.kind, fait: s.does.slice(0, 260), ...(isCardSection(s) ? { cartes: true as const } : {}), ...(onlyFor(s.tags) ? { seulementPour: onlyFor(s.tags)! } : {}),
      // Section à tenue : elle prend l'allure de la marque ; ses constructions se choisissent (custom.structure, op « construction »).
      ...(isTenueSection(s) ? { aTenue: true as const } : {}), ...(constructionsOf(s.id).length ? { constructions: constructionsOf(s.id).map((c) => `${c.key} : ${c.label}`) } : {}) });
    return {
      ok: true,
      summary: L(`${list.length} section(s) de la famille ${f.family}${a.role ? ` (rôle ${a.role})` : ""}.`, `${list.length} sections.`),
      hint: dessine ? "Son site est dessiné pour lui : seules les pièces qui fonctionnent se posent d'ici (custom.structure). Une page ou une partie neuve se dessine : site.dessiner avec ajout." : "Pour monter le site, utilise custom.design (conception complète par le Studio, payante, prix annoncé). Cette liste sert à comprendre la bibliothèque et à choisir une section précise pour une retouche (custom.structure). Monte le site de A à Z avec les MEILLEURES sections pour SON produit ou SON service (jamais une section pour prendre une section ; « seulementPour » : jamais ailleurs, ex. tailles, tenues et looks seulement pour des vêtements). Pages obligatoires (clés) : " + requiredPages(siteKind(ctx)).map((r) => `${r.keys[0]} (${r.label})`).join(", ") + ". Règles : l'accueil a AU MOINS 8 sections et la fiche produit AU MOINS 7 (hors en-tête et pied de page), chacune avec son rôle dans l'histoire de la page, jamais une section pour en ajouter une : pas d'offre en section à part (les offres sont dans « Produit vedette »), jamais la même section sur deux pages, et une section de preuves (presse, photos de clients, avis, chiffres) seulement si le client a ces preuves (sinon elle ne montrerait que du faux ou des « [À compléter] ») ; une seule section de cartes (cartes:true) par page ; « Produit vedette » seulement en haut de la fiche produit ou une fois sur l'accueil ; jamais la même section deux fois de suite ; chaque section a un rôle dans l'histoire de la page ; ouverture de l'accueil = grande photo pleine avec le titre dessus.",
      data: { famille: f.family, style: f.style, roles: byRole },
    };
  },
};

/** Reprend dans le nouveau montage le travail des sections déjà présentes (même section, de préférence sur la même page). */
export function keepWork(t: CustomTheme, cur: CustomTheme | null): number {
  if (!cur) return 0;
  const pool = allSections(cur).filter((x) => x.s.html || x.s.css || x.s.clientTexts).map((x) => ({ key: x.page?.key ?? x.place, s: x.s }));
  let n = 0;
  const take = (id: string, key: string) => {
    let i = pool.findIndex((x) => x.s.id === id && x.key === key);
    if (i < 0) i = pool.findIndex((x) => x.s.id === id);
    if (i < 0) return null;
    n++;
    return pool.splice(i, 1)[0].s;
  };
  for (const pg of t.pages) pg.sections = pg.sections.map((s) => take(s.id, pg.key) ?? s);
  for (const [k, place] of [["header", "en-tête"], ["footer", "pied de page"], ["search", "recherche"]] as const) { const s = t[k]; if (s) t[k] = take(s.id, place) ?? s; }
  return n;
}

type PageArg = { key: string; label: string; sections: string[] };
const composeTool: AgentTool<{ header: string; footer: string; search?: string | null; pages: PageArg[] }> = {
  name: "custom.compose", module: "site", kind: "write", needsProject: true,
  description: "Étape 6 gratuite. Seulement si le client dicte les sections, sinon custom.design. Lis custom.sections, choisis dans sa famille selon son métier. Monte à sa marque sans thème de départ, sections dans l’ordre narratif, search plein écran en Moderne. Pages imposées par custom.sections dont home, about, contact, aide, legal, 404 et, pour les services, prestations et reservation ou devis. Produits, ajoute product, cart, compte et shop si plusieurs. Shopify gère commande et confirmation. Blocage sans enregistrement si non conforme. Remplace le thème, conserve textes et photos des sections reprises, retour via custom.undo. Thème déjà monté, utilise custom.structure.",
  args: z.object({
    header: z.string().max(80), footer: z.string().max(80), search: z.string().max(80).nullable().optional(),
    pages: z.array(z.object({ key: z.string().regex(/^[a-z0-9-]{1,40}$/), label: z.string().min(1).max(40), sections: z.array(z.string().max(80)).min(1).max(16) }).strict()).min(1).max(16),
  }).strict(),
  run: (ctx, a) => {
    const p = project(ctx);
    try {
      const f = familyOrError(p.id);
      let t: CustomTheme = { version: 1, family: f.family, style: f.style, header: null, footer: null, search: null, pages: [], rev: 0, at: Date.now() };
      t = applyStructure(t, a.pages.flatMap((pg) => [{ op: "page", key: pg.key, label: pg.label } as StructureOp, ...pg.sections.map((s) => ({ op: "add", page: pg.key, section: ref(s) }) as StructureOp)]));
      t = applyStructure(t, [{ op: "shell", slot: "header", section: ref(a.header) }, { op: "shell", slot: "footer", section: ref(a.footer) }]);
      if (a.search) t = applyStructure(t, [{ op: "shell", slot: "search", section: ref(a.search) }]);
      // Thème déjà monté : chaque section gardée garde son travail (textes, photos, retouches). Essai Heure Dorée du
      // 9 novembre : pour ajouter des sections, SINA a tout remonté et jeté les textes et les photos déjà faits.
      const kept = keepWork(t, loadCustomTheme(p.id));
      return saved(ctx, { ...t, chosen: false }, `monté de A à Z : ${t.pages.map((x) => x.label).join(", ")}${kept ? ` (${kept} section(s) gardée(s) avec leurs textes et photos)` : ""}`, { strict: true });
    } catch (e) { return { ok: false, summary: (e as Error).message, internal: true }; }
  },
};

/** Remplaçable par les tests (aucun appel réel). */
/** Remplaçables par les tests (aucun appel réel). Concepteur simulé sans juge simulé : le juge de l'originalité ne passe pas. */
/** Concepteur simulé sans second regard simulé : le second regard ne passe pas non plus. */
export const customDesignDeps: { call?: (system: string, prompt: string, usageKey: string) => Promise<Design>; judge?: (prompt: string, usageKey: string) => Promise<unknown>; second?: (prompt: string, usageKey: string) => Promise<unknown> } = {};

/**
 * Les preuves RÉELLES du dossier (preuves.ts) : ce que le client a dit à SINA (ses notes), les faits confirmés de la
 * carte « Ton activité », et ce que le Studio constate lui-même (une vraie source d'avis). Sans IA.
 */
export function dossierPreuves(ctx: ToolContext): Preuves {
  const p = project(ctx);
  const lines: { title?: string; value: string }[] = [];
  try { lines.push(...clientNotes(p.id)); } catch { /* mémoire absente */ }
  try { const j = journeyOf(ctx.conversationId); lines.push(...activityPlan(p.id, j).offer.facts.map((value) => ({ value }))); } catch { /* fil ou activité absents */ }
  const extra: Parameters<typeof preuvesDe>[1] = {};
  try { const n = tenueVitrine(p.id).avis?.liste.length ?? 0; if (n) extra.avis = `${n} avis d'une vraie source`; } catch { /* aucune source d'avis */ }
  // Ce que les pièces de la page contact demandent, constaté dans les données du Studio : ses comptes sur les réseaux,
  // ses horaires, une adresse qu'il veut montrer.
  try { const r = tenueReseaux(p.id); if (r.length) extra.reseaux = r.map((x) => `${x.nom} ${x.compte}`).join(", "); } catch { /* aucun compte connu */ }
  try {
    const co = companyOf(p.id);
    if (p.services?.hours?.trim()) extra.horaires = p.services.hours.trim().slice(0, 120);
    const address = (p.services?.address || co.address || "").trim();
    if (address && co.addressDiscreet !== true && p.business === "services") extra.adresse = address.slice(0, 120);
  } catch { /* fiche absente */ }
  return preuvesDe(lines, extra);
}
/**
 * Le client a-t-il déjà RÉPONDU à la question des preuves ? (sans IA) Vrai dès qu'une de ses réponses est notée dans
 * la mémoire du projet : une preuve qu'il a, ou une preuve qu'il a dit ne pas avoir (« avis : aucun pour l'instant »,
 * « preuves : aucune »). C'est la trace durable de la question : elle ne se repose pas.
 */
export function preuvesRepondues(ctx: ToolContext): boolean {
  const p = project(ctx);
  try { return preuvesDemandees(clientNotes(p.id)); } catch { return false; }
}
/** Ce que le Studio sait du site pour l'ordre et la variété : son métier, ses types d'accueil permis, s'il se déplace. */
export function ordreContext(ctx: ToolContext, site: SiteKind, families = 0): { metier: string; types: string[]; mobile: boolean; zoneConnue: boolean; telConnu: boolean; angle: AngleRole | null } {
  const p = project(ctx);
  const sector = (() => { try { return sectorOf(offerWords(ctx), site.business); } catch { return null; } })();
  const co = (() => { try { return companyOf(p.id); } catch { return {} as ReturnType<typeof companyOf>; } })();
  const area = (p.services?.area ?? "").trim(), address = (p.services?.address || co.address || "").trim(), hours = (p.services?.hours ?? "").trim();
  const shown = !!address && co.addressDiscreet !== true;
  const mobile = site.business === "services" && !!area && !shown;
  const plats = (() => { try { return (tenueMetiers(p.id).carte ?? []).reduce((n, r) => n + r.items.length, 0); } catch { return 0; } })();
  const types = typesAccueilPermis({ business: site.business, products: site.products, families, secteur: sector?.key ?? null, mobile, lieu: plats > 0 || (shown && !!hours) });
  const angle = (() => { try { const j = journeyOf(ctx.conversationId); const id = j.angleChoice?.ids?.[0] ?? j.angleChoice?.id; return id && j.angles ? roleOf(j.angles, id) : null; } catch { return null; } })();
  return { metier: sector?.key ?? types[0], types, mobile, zoneConnue: !!area, telConnu: !!(p.services?.phone || co.phone || "").trim(), angle: (angle as AngleRole | null) ?? null };
}

/** Ce que la marque a réellement, et ce qu'elle n'a pas (aucune section qui en dépend). */
function brandAssets(projectId: string): { has: string[]; lacks: string[] } {
  const has: string[] = [], lacks: string[] = ["avis clients et note", "parutions dans la presse", "photos publiées par des clients", "vidéo"];
  try { const n = listProducts(projectId).length; if (n) has.push(`${n} produit(s) avec leurs vraies photos`); } catch { /* catalogue absent */ }
  try { const c = companyOf(projectId); if (c.shipping) has.push(`livraison : ${c.shipping}`); if (c.returns) has.push(`retours : ${c.returns}`);
    // Adresse discrète (demande du client) : aucune pièce qui la mette en avant (accès, plan, itinéraire).
    if (c.address && c.addressDiscreet === true) lacks.push("adresse à montrer (le client la veut seulement dans les informations légales : aucune pièce d'accès, de plan ni d'itinéraire ; sa zone desservie à la place)"); else if (c.address) has.push(`adresse : ${c.address}`); } catch { /* fiche absente */ }
  const o = loadShopOffers(projectId);
  // Seulement ce qu'une pièce du site sait montrer : annoncer un abonnement, des points ou des cadeaux par paliers ferait écrire une promesse vide.
  const offers = [o.quantity ? "offre sur la quantité (tn-lots)" : "", o.packs.length ? "packs (tn-packs)" : "", o.promo ? "promotion datée (tn-offre-moment)" : "", o.fenetreOffre ? "fenêtre d'offre (tn-fenetre-offre)" : ""].filter(Boolean);
  if (offers.length) has.push(`offres : ${offers.join(", ")}`); else lacks.push("offres (lots, packs, promotions)");
  lacks.push("abonnement, points de fidélité, cadeaux à partir d'un montant");
  return { has, lacks };
}

export type DesignArgs = { consigne?: string; ambiance?: Ambiance; /** Tâche de fond qui porte la conception (création du site en une fois) : ses appels lui sont comptés. */ jobId?: string; /** Nombre de photos à créer que le prix annoncé permet (site créé en une fois) : dit au concepteur, recompté après lui. */ photoBudget?: number; /** Photos déjà faites sur la planche en vrai (comprises dans photoBudget) : reprises, jamais créées. */ photosDeLaPlanche?: number };
/**
 * Conception d'un site sur mesure, en trois façons (décision du propriétaire du 10 novembre 2026 : « tu peux lui proposer
 * page d'accueil et page produit sur 2 concepts complètement différents, le client choisit et après SINA finit de monter
 * le thème ») : « concept » (accueil et page principale seulement, l'un des deux concepts montrés au client),
 * « complete » (tout le site à partir du concept choisi, ses deux pages gardées telles quelles), « full » (tout le site
 * d'un coup, pour un client qui veut tout refaire).
 */
export type DesignMode = { kind: "full" } | { kind: "concept"; label: "A" | "B"; other?: Design } | { kind: "complete"; fixed: Design };
/** Pages d'un concept : l'accueil et la page qui vend (fiche produit, ou prestations pour un service). */
const conceptKeys = (site: SiteKind) => (site.business === "services" ? ["home", "prestations"] : ["home", "product"]);
export type DesignRun = { ok: true; d: Design; t: CustomTheme; left: string[]; calls: number; originality: OriginalityOutcome | null; references: { sector: string | null; near: number; far: number } } | { ok: false; result: { ok: false; summary: string; hint?: string; internal?: boolean } };
export async function runDesign(ctx: ToolContext, a: DesignArgs, mode: DesignMode): Promise<DesignRun> {
  const p = project(ctx);
  let f;
  try { f = familyOrError(p.id); } catch (e) { return { ok: false, result: { ok: false, summary: (e as Error).message, hint: "Montre d'abord les familles au client (theme.families) et enregistre SON choix (theme.family)." } }; }
  // Les cahiers de métier des spécialistes doivent être lisibles AVANT tout appel payant.
  const ready = themeKnowledgeReady();
  if (!ready.ok) return { ok: false, result: { ok: false, summary: L(`Conception impossible pour l'instant : ${ready.reason} Rien n'est payé.`, "Design unavailable: a knowledge file is missing."), hint: "Dis au client, simplement, qu'un réglage du Studio manque et que rien n'a été payé ; ne relance rien.", internal: true } };
  const j = (() => { try { return journeyOf(ctx.conversationId); } catch { return null; } })();
  const site = siteKind(ctx), assets = brandAssets(p.id), keys = conceptKeys(site);
  // La stratégie choisie (méthode retenue) : le second regard la lit en une ligne, à la place d'un rôle d'angle d'avant.
  const strategieV2 = strategieChoisie(j);
  const products = (() => { try { return listProducts(p.id).map((x) => `- ${x.data.title}${x.data.price != null ? ` · ${(x.data.price / 100).toFixed(2).replace(".", ",")} €` : ""}${x.data.options.length ? ` · options : ${x.data.options.map((o) => `${o.name} (${o.values.join(", ")})`).join(" ; ")}` : ""}${x.data.description_html ? ` · ${x.data.description_html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 500)}` : ""}`); } catch { return []; } })();
  const ambiance = a.ambiance ?? f.ambiance ?? null;
  const summary = (d: Design) => JSON.stringify({ concept: d.concept, header: d.header, footer: d.footer, pages: d.pages.map((pg) => ({ key: pg.key, label: pg.label, sections: pg.sections.map((x) => x.section) })) });
  const modeText = mode.kind === "concept"
    ? `\n\nCETTE FOIS, UN CONCEPT SEULEMENT : conçois uniquement ces deux pages : ${keys.map((k) => `« ${k} »`).join(" et ")} (mêmes exigences de richesse : accueil ${MIN_SECTIONS_TEXT}). Ignore les autres pages obligatoires : elles seront conçues après le choix du client. Ce concept sera montré au client à côté d'un second concept : il doit avoir une idée forte, lisible au premier regard.${mode.other ? `\nUN PREMIER CONCEPT EXISTE DÉJÀ (ci-dessous). Le tien doit être COMPLÈTEMENT DIFFÉRENT : une autre idée de site, une autre émotion de l'angle mise en avant, une autre ouverture, un autre parcours, d'autres sections (au plus 3 sections en commun par page avec lui), un autre en-tête si la bibliothèque en propose un autre. PREMIER CONCEPT : ${summary(mode.other)}` : ""}`
    : mode.kind === "complete"
      ? `\n\nLE CLIENT A CHOISI CE CONCEPT : ses pages ${keys.map((k) => `« ${k} »`).join(" et ")}, son en-tête, son pied de page et sa recherche sont GARDÉS EXACTEMENT (mêmes sections, même ordre). Conçois toutes les AUTRES pages obligatoires (et une page utile en plus seulement si le parcours le demande), dans le MÊME concept et la même émotion, sans reprendre une section déjà posée. Rends la conception complète : toutes les pages, les siennes inchangées. CONCEPT CHOISI (JSON) : ${JSON.stringify(mode.fixed)}`
      : "";
  // Variété (retour du propriétaire du 11 novembre 2026) : les sections des derniers thèmes des autres projets, et un ordre
  // de la bibliothèque propre à ce projet (et à chaque concept, pour que A et B ne partent pas de la même liste).
  const recent = recentThemeSections(p.id);
  const counts = new Map<string, number>();
  for (const r of recent) for (const id of new Set(r)) counts.set(id, (counts.get(id) ?? 0) + 1);
  const overused = [...counts].filter(([, n]) => n >= 2 || recent.length === 1).sort((x, y) => y[1] - x[1]).slice(0, 20).map(([id]) => id);
  // Le numéro de variation suit l'heure du DÉBUT de la tâche, jamais l'heure courante : une reprise plus d'une heure
  // après envoyait sinon une demande différente, donc repayée (essai réel du 18 novembre 2026).
  const debut = (() => { if (!a.jobId) return Date.now(); try { return one<{ created_at: number }>("SELECT created_at FROM jobs WHERE id=?", a.jobId)?.created_at ?? Date.now(); } catch { return Date.now(); } })();
  const seed = `${p.id}:${mode.kind === "concept" ? mode.label : "site"}:${debut >> 22}`;
  // La documentaliste (sans IA) : références proches et lointaines, constats du secteur, sections propres au secteur.
  const refs = (() => { try { return referencesBrief({ offer: offerWords(ctx), business: site.business, seed }); } catch { return { sector: null, near: 0, far: 0, text: "" }; } })();
  // Cartes d'identité des thèmes déjà montés pour d'autres marques : aucun client ne reçoit le site d'un autre.
  const sites = recentSites(p.id), registry = sites.map((x) => x.card);
  const brief = brandBrief(p, j);
  // Le second regard lit le dossier dans sa fenêtre d'avant (6 000 signes) : la consigne de la stratégie n'y prend pas la
  // place des faits ; il lit la stratégie en une ligne (son angle).
  const briefDuRegard = dossierSansLaConsigne(brief, p.id, j);
  // L'ordre et la variété (cahier du 16 novembre 2026) : le métier, les types d'accueil permis, les preuves réelles du
  // dossier, et les partitions prises par les derniers sites du même métier (à ne pas reprendre).
  const families = (() => { try { return new Set(listProducts(p.id).flatMap((x) => x.data.categories.map((c) => c.trim()).filter(Boolean))).size; } catch { return 0; } })();
  const oc = ordreContext(ctx, site, families), preuves = dossierPreuves(ctx);
  // La variété entre les sites du Studio (règle du propriétaire du 17 novembre 2026) : les 12 derniers, tous métiers, et
  // les 30 derniers du même métier, même anciens.
  // Refaire le site (essai réel du 18 novembre 2026 : le site refait d'Atelier Vasco reprenait 7 pièces sur 10 de son
  // accueil, le propriétaire : « tout ça pour me refaire le même thème que le premier ») : le site actuel du client
  // compte comme un site déjà fait, en tête de liste. Le concepteur le voit, ses partitions sont à ne pas reprendre, et
  // le Studio le contrôle comme les autres.
  const ancien = mode.kind === "full" ? siteActuelDuClient(p.id) : null;
  const vus = [...(ancien ? [ancien.vu] : []), ...sitesVus(p.id, oc.metier)];
  const facts: OrdreFacts = { business: site.business, products: site.products, types: oc.types, mobile: oc.mobile, zoneConnue: oc.zoneConnue, preuves: preuves.ids, clientImages: site.clientImages ?? 0, ...(site.business === "services" ? { profil: { zone: oc.zoneConnue, telephone: oc.telConnu } } : {}) };
  const kindOfKey = (key: string) => { const k = pageKind(key, site.business); return k && k !== "utilitaire" ? k : null; };
  const memes = sites.filter((x) => x.site.metier === oc.metier);
  const prises: Partial<Record<PageKind, string[]>> = {};
  for (const x of memes) for (const [key, id] of Object.entries(x.site.partitions)) { const k = kindOfKey(key); if (k) (prises[k] ??= []).push(id); }
  if (ancien) for (const [key, id] of Object.entries(ancien.partitions)) { const k = kindOfKey(key); if (k) (prises[k] ??= []).push(id); }
  const sellKind: PageKind = site.business === "services" ? "prestation" : "fiche";
  const preuvesText = preuvesBrief(preuves);
  const partitionsText = partitionsBrief({ business: site.business, types: oc.types, dossier: { preuves: preuves.ids, products: site.products }, angle: oc.angle, prises, ...(mode.kind === "concept" ? { kinds: ["accueil", sellKind] as PageKind[] } : {}) });
  // Le budget de photos (17 novembre 2026) : le concepteur sait combien de photos il peut demander et les répartit.
  const photoSiteOf = { business: site.business, products: site.products };
  const photosText = a.photoBudget != null && mode.kind === "full" ? [photoBudgetBrief(a.photoBudget, photoSiteOf), lignePhotosDeLaPlanche(a.photosDeLaPlanche ?? 0)].filter(Boolean).join(" ") : "";
  // Boutique dont des produits n'ont pas encore de photo du client : dit au concepteur (les pièces qui ne vivent que de la photo du produit attendent).
  const sansPhoto = site.business === "products" ? (() => { try { return listProducts(p.id).filter((x) => !x.data.images.some((i) => !!i.assetId)).map((x) => x.data.title); } catch { return []; } })() : [];
  const sansPhotoText = sansPhoto.length ? `PRODUITS SANS PHOTO DU CLIENT POUR L'INSTANT (il les importera après la création) : ${sansPhoto.map((x) => `« ${x} »`).join(", ")}. Un produit ne s'invente jamais : aucune photo créée ne le montrera. Ses emplacements de produit (bloc d'achat, cartes) afficheront « Ta photo ici ». Dans le champ « photos » de chaque section, prévois des scènes SANS ce produit : la matière, l'outil, l'atelier, le lieu, le geste sans personne, le moment d'usage sans lui. Ne choisis pas une pièce qui n'a de sens qu'avec la photo du produit lui-même.` : "";
  const prompt = designPrompt({ brief, family: f.family, site, has: assets.has, lacks: assets.lacks, consigne: a.consigne, ambiance, products, seed, overused, references: refs.text, preuves: [preuvesText, sansPhotoText, photosText].filter(Boolean).join("\n"), partitions: partitionsText }) + (vus.length ? `\n\n${varieteSitesBrief(vus)}` : "") + modeText;
  const jobId = a.jobId ?? getRun(ctx.runId)?.job_id ?? null;
  const tag = mode.kind === "concept" ? `custom-concept-${mode.label}` : mode.kind === "complete" ? "custom-design-complete" : "custom-design";
  // Chaque spécialiste lit ses cahiers de métier (knowledge.ts) : le concepteur ceux des pages, des ouvertures et de la
  // mise en page ; le directeur commercial ceux des pages, de l'achat et du catalogue.
  /** `sur` : la conception relue ; l'appel ne rend que ses changements (`DesignPatchSchema`), appliqués par le Studio. */
  const call = async (text: string, key: string, role = DESIGN_SYSTEM, sur?: Design): Promise<Design> => { const system = educated(role, role === DESIGN_SYSTEM ? "concepteur" : "relecteur"); if (customDesignDeps.call) { const r = await customDesignDeps.call(system, text, key); return sur ? applyDesignPatch(sur, DesignPatchSchema.parse(r)) : r; }
    if (sur) return applyDesignPatch(sur, DesignPatchSchema.parse(await withTrace({ jobId, projectId: p.id, step: tag, costCapMicro: (jobId ? jobSpentMicro(jobId) : 0) + (DESIGN_CAP_MICRO * DESIGN_CALLS_MAX + designKnowledge(false).max) * (mode.kind === "concept" ? 2 : 1) }, () =>
        llmJson({ nouvelleSiChangee: true, task: "strategy", userId: ctx.user.id, projectId: p.id, jobId, system, ...(role === DESIGN_SYSTEM ? {} : { teteUnique: true }), promptKey: role === DESIGN_SYSTEM ? "syna-custom-design-fix-4" : "syna-custom-design-review-3", prompt: text, maxTokens: DESIGN_OUTPUT_TOKENS, maxOutputTokens: DESIGN_OUTPUT_TOKENS * 1.5, usageKey: key, routing: { difficulty: "complex", prefer: siteCopyModel() } }, DesignPatchSchema, { strict: true }))));
    return DesignSchema.parse(await withTrace({ jobId, projectId: p.id, step: tag, costCapMicro: (jobId ? jobSpentMicro(jobId) : 0) + (DESIGN_CAP_MICRO * DESIGN_CALLS_MAX + designKnowledge(false).max) * (mode.kind === "concept" ? 2 : 1) }, () =>
        llmJson({ nouvelleSiChangee: true, task: "strategy", userId: ctx.user.id, projectId: p.id, jobId, system, ...(role === DESIGN_SYSTEM ? {} : { teteUnique: true }), promptKey: role === DESIGN_SYSTEM ? "syna-custom-design-3" : "syna-custom-design-review-2", prompt: text, maxTokens: DESIGN_OUTPUT_TOKENS, maxOutputTokens: DESIGN_OUTPUT_TOKENS * 1.5, usageKey: key, routing: { difficulty: "complex", prefer: siteCopyModel() } }, DesignSchema, { strict: true }))); };
  // Concept choisi : ses pages et sa coque restent celles que le client a vues, quoi que rende le concepteur.
  const pin = (d: Design): Design => mode.kind !== "complete" ? d : { ...d, concept: mode.fixed.concept, header: mode.fixed.header, headerConstruction: mode.fixed.headerConstruction, tenue: mode.fixed.tenue, footer: mode.fixed.footer, search: mode.fixed.search,
    pages: [...mode.fixed.pages.filter((pg) => keys.includes(pg.key)), ...d.pages.filter((pg) => !keys.includes(pg.key))],
    partitions: [...(mode.fixed.partitions ?? []).filter((x) => keys.includes(x.page)), ...(d.partitions ?? []).filter((x) => !keys.includes(x.page))] };
  const only = (d: Design): Design => mode.kind !== "concept" ? d : { ...d, pages: d.pages.filter((pg) => keys.includes(pg.key)), objections: d.objections.filter((o) => keys.includes(o.page)), partitions: (d.partitions ?? []).filter((x) => keys.includes(x.page)) };
  /** La partition de chaque page importante, telle que le contrôle la reconnaît (clé de page → identifiant). */
  const chosen = (d: Design): Record<string, string> => Object.fromEntries(d.pages.flatMap((pg) => { const k = kindOfKey(pg.key); const id = k ? partitionChoisie(d, pg, k, facts).partition?.id : null; return id ? [[pg.key, id] as const] : []; }));
  const build = (d: Design): CustomTheme => {
    let t: CustomTheme = { version: 1, family: f.family, style: f.style, header: null, footer: null, search: null, pages: [], rev: 0, at: Date.now(), concept: d.concept };
    t = applyStructure(t, d.pages.flatMap((pg) => [{ op: "page", key: pg.key, label: pg.label } as StructureOp, ...pg.sections.map((s) => ({ op: "add", page: pg.key, section: ref(s.section), ...(s.construction ? { construction: s.construction } : {}) }) as StructureOp)]));
    t = applyStructure(t, [{ op: "shell", slot: "header", section: ref(d.header), ...(d.headerConstruction ? { construction: d.headerConstruction } : {}) }, { op: "shell", slot: "footer", section: ref(d.footer), ...(d.footerConstruction ? { construction: d.footerConstruction } : {}) }]);
    // Une page d'arrivée de publicité a toujours SA coque : son en-tête et son pied minimaux remplacent ceux du site
    // (rien ne détourne le visiteur de l'offre). Posée ici, sans le demander au concepteur : c'est une règle, pas un choix.
    for (const pg of d.pages) if (isArrivee(pg.key)) t = applyStructure(t, [{ op: "page_shell", page: pg.key, slot: "header", section: ref("tn-entete-arrivee") }, { op: "page_shell", page: pg.key, slot: "footer", section: ref("tn-pied-arrivee") }]);
    if (d.famille) { t.famille = d.famille; t.familleWhy = d.familleWhy ?? null; }
    // Les réglages de chaque pièce (fond, alignement, titre : signatures.ts), gardés avec elle.
    for (const pg of d.pages) { const tp = t.pages.find((x) => x.key === pg.key); pg.sections.forEach((x, i) => { const ts = tp?.sections[i]; if (ts && x.reglages && Object.keys(x.reglages).length && ts.id === ref(x.section)) ts.reglages = x.reglages; }); }
    if (d.pageStyle) t.pageStyle = d.pageStyle;
    // Gardés avec le site pour les suivants : son métier et la partition de chaque page importante (jamais la même deux fois de suite).
    t.metier = oc.metier; t.partitions = chosen(d);
    // La tenue de la marque (sections à tenue) : choisie par le concepteur, gardée dans le thème.
    if (d.tenue) t = applyStructure(t, [{ op: "tenue", tenue: { ...d.tenue, cadre: sansArche(d.tenue.cadre) } }]); // jamais de photo dans une arche (goût du propriétaire)
    if (d.search) t = applyStructure(t, [{ op: "shell", slot: "search", section: ref(d.search) }]);
    return t;
  };
  const blocking = (t: CustomTheme) => checkCustomTheme(t, site).filter((x) => x.level === "bloquant").map((x) => x.text)
    // Un concept n'a que deux pages : les autres pages obligatoires viennent après le choix du client.
    .filter((x) => mode.kind !== "concept" || !/^page « .* » absente/.test(x));
  const research = (() => { try { return j ? activityPlan(p.id, j).objections.map((o) => o.objection) : []; } catch { return []; } })();
  const catalogueFacts = (() => { try { const list = listProducts(p.id); const m = (() => { try { return tenueMetiers(p.id); } catch { return {}; } })() as { biens?: unknown[]; carte?: { items?: unknown[] }[] }; return { products: list.length, families: new Set(list.flatMap((x) => x.data.categories.map((c) => c.trim()).filter(Boolean))).size, couleurs: Math.max(0, ...list.map((x) => { try { return (achatFacts(p.id, x.handle)?.coloris ?? []).filter((c) => c.nom.trim() && c.image).length; } catch { return 0; } })), biens: m.biens?.length ?? 0, plats: (m.carte ?? []).reduce((n, r) => n + (r.items?.length ?? 0), 0) }; } catch { return { products: 0, families: 0 }; } })();
  // Les remplaçants d'une pièce pour la règle de variété entre sites (variete-sites.ts).
  const candidats = (x: Design, id: string): string[] => {
    const moments = x.pages.flatMap((pg) => { const k = kindOfKey(pg.key); if (!k) return []; const part = partitionChoisie(x, pg, k, facts).partition; return part ? part.moments.filter((m) => m.pieces.includes(id)).flatMap((m) => m.pieces) : []; });
    // Une pièce d'un moment de la partition : seulement les autres pièces de ce moment (même sens). Sinon (pages
    // pratiques) : les pièces de la même catégorie de la bibliothèque.
    const role = moments.length ? null : sectionByRef(id)?.role;
    const memeRole = role ? familySections(f.family).filter((s) => isTenueSection(s) && s.role === role).map((s) => s.id) : [];
    // Les mêmes vérifications que pour le concepteur : la pièce va à ce genre de site, sa preuve est au dossier.
    return [...new Set([...moments, ...memeRole])].filter((x2) => x2 === id || pieceTenable(x2, facts));
  };
  /** Une pièce sans autre pièce libre pour son moment : la règle de variété ne la compte pas (jamais d'impasse). */
  const seuleDans = (x: Design) => { const posee = new Set(Object.values(siteVuDe(x).pages).flat().map((y) => y.split(":")[0])); return (id: string) => { try { return !candidats(x, id).some((c2) => c2 !== id && !posee.has(c2)); } catch { return false; } }; };
  const check = (d: Design) => {
    let t: CustomTheme | null = null, rules: string[];
    try { t = build(d); rules = blocking(t); } catch (e) { rules = [(e as Error).message]; }
    // Concept : seules les objections dont la réponse est sur l'une de ses deux pages sont contrôlées.
    const g = designGaps(d, research);
    g.pages.push(...varietyGaps(d, recent));
    g.pages.push(...varieteSitesGaps({ ...siteVuDe(d), metier: oc.metier }, vus, { seule: seuleDans(d) }));
    // Une section qui lit le catalogue n'est gardée que si le catalogue a de quoi la remplir.
    g.pages.push(...dataGaps(d.pages.flatMap((pg) => pg.sections.map((s) => ref(s.section))), catalogueFacts));
    // Comparaison contre les doublons (sans IA) : avec les thèmes des autres marques, et entre les deux concepts.
    const card = designCard(d);
    if (mode.kind !== "complete") g.pages.push(...registryGaps(card, registry, (i) => sites[i]?.site.metier === oc.metier));
    // L'ordre (les dix règles d'or, la partition de chaque page, dix sections) et la variété entre sites du même métier.
    const og = ordreGaps(d, facts);
    g.pages.push(...og.refus);
    if (mode.kind !== "complete") {
      const opening = d.pages.find((pg) => pg.key === "home")?.sections[0];
      const wide = (list: string[]) => list.flatMap((r) => (r.includes(":") || !constructionsOf(r).length ? [r] : constructionsOf(r).map((c) => `${r}:${c.key}`)));
      const choix = choixDeLaFamille(d.famille, { business: site.business, families: catalogueFacts.families });
      g.pages.push(...varieteGaps({ famille: d.famille, partitions: chosen(d), header: built(d.header, validConstruction(d.header, d.headerConstruction)), footer: built(d.footer, validConstruction(d.footer, d.footerConstruction)), opening: opening ? built(opening.section, validConstruction(opening.section, opening.construction)) : "",
        pages: Object.fromEntries(d.pages.filter((pg) => kindOfKey(pg.key)).map((pg) => [pg.key, pg.sections.map((x) => built(x.section, validConstruction(x.section, x.construction)))])) },
        sites.map((x) => x.site), oc.metier, { kinds: Object.fromEntries(d.pages.map((pg) => [pg.key, kindOfKey(pg.key)])), plusieurs: (k) => partitionsPermises(k, { types: oc.types, pageStyle: d.pageStyle, business: site.business }).length > 1, ...(choix ? { choix: { entete: wide(choix.entete), pied: wide(choix.pied), ouvertures: wide(choix.ouvertures) } } : {}) }));
    }
    if (mode.kind === "concept" && mode.other) g.pages.push(...conceptGaps(designCard(mode.other), card));
    // Lot 4 : la conception reste dans les choix de la famille du Studio qu'elle annonce (contrôle sans IA) ; et le site
    // n'est fait que des pièces du thème unique.
    g.pages.push(...familleGaps(d, { business: site.business, families: catalogueFacts.families }));
    // La signature de la famille (ses fonds de section) et le signe de la marque, contrôlés sans IA.
    g.pages.push(...signatureGaps(d, (x) => { try { return ref(x); } catch { return x; } }), ...(d.famille ? signeGaps(d.tenue) : []));
    if (mode.kind !== "concept") g.pages.push(...styleGaps(d, site.business));
    const foreign = [d.header, d.footer, ...d.pages.flatMap((pg) => pg.sections.map((x) => x.section))].filter((id) => { const l = sectionByRef(id); return !!l && !isTenueSection(l); });
    // Le budget de photos : ce que la conception demande de créer, recompté sans IA (la fiche produit compte une fois par fiche).
    if (a.photoBudget != null && mode.kind === "full") g.pages.push(...photoBudgetGaps(designPhotos(d.pages.map((pg) => ({ key: pg.key, label: pg.label, sections: pg.sections.map((x) => { try { return ref(x.section); } catch { return x.section; } }) })), photoSiteOf), a.photoBudget, photoSiteOf));
    if (foreign.length) g.pages.push(`pièces hors du thème du Studio, à remplacer par une pièce de la bibliothèque donnée : ${[...new Set(foreign)].join(", ")}`);
    const objections = mode.kind === "concept" ? g.blocking.filter((x) => keys.some((k) => x.includes(`page « ${k} »`))) : g.blocking;
    return { t, rules, objections, rhythm: g.rhythm, pages: g.pages, notes: og.notes };
  };
  const base = `syna:${ctx.runId}:${tag}`;
  // Le juge ne passe pas sur la suite d'un concept déjà choisi : ses deux pages ont été jugées avant d'être montrées.
  const judgeRaw = mode.kind === "complete" ? null : customDesignDeps.judge ?? (customDesignDeps.call ? null
    : async (text: string, key: string) => { const c = appelDuJugeDeLOriginalite({ userId: ctx.user.id, projectId: p.id, jobId, prompt: text, usageKey: key }); return withTrace({ jobId, projectId: p.id, step: `${tag}-judge`, costCapMicro: (jobId ? jobSpentMicro(jobId) : 0) + await plafondDeLAvis(c, OriginalitySchema) }, () => llmJson(c, OriginalitySchema)); });
  const judge = judgeRaw ? async (x: Design, key: string): Promise<Originality> => OriginalitySchema.parse(await judgeRaw(originalityPrompt({ brief, design: x, references: refs.text, first: mode.kind === "concept" ? mode.other ?? null : null }), key)) : null;
  // Le second regard (séparé du concepteur ET du juge de l'ordre) : il ne corrige rien, il dit page par page « conforme »
  // ou « non conforme ». Celui qui corrige n'est jamais celui qui valide.
  const regardRaw = customDesignDeps.second ?? (customDesignDeps.call ? null
    : async (text: string, key: string) => { const c = appelDuSecondRegard({ userId: ctx.user.id, projectId: p.id, jobId, prompt: text, usageKey: key }); return withTrace({ jobId, projectId: p.id, step: `${tag}-second`, costCapMicro: (jobId ? jobSpentMicro(jobId) : 0) + await plafondDeLAvis(c, SecondRegardSchema) }, () => llmJson(c, SecondRegardSchema)); });
  const regard = regardRaw ? async (x: Design, key: string): Promise<SecondRegard> => {
    const pages: RegardPage[] = x.pages.flatMap((pg) => { const k = kindOfKey(pg.key); if (!k) return []; const r = partitionChoisie(x, pg, k, facts); return [{ key: pg.key, partition: r.partition, why: r.why }]; });
    return SecondRegardSchema.parse(await regardRaw(secondRegardPrompt({ brief: briefDuRegard, preuves: preuvesText, business: site.business, angle: oc.angle ?? (strategieV2 ? strategieEnBref(strategieV2) : null), design: x, pages }), key));
  } : null;
  let originality: OriginalityOutcome | null = null;
  let d: Design, c: ReturnType<typeof check>, calls = 0;
  /** Ce que le second regard laisse au compte rendu : ses refus encore là après la reprise, ou le fait qu'il n'a pas pu relire. */
  let secondLeft: string[] = [];
  /**
   * Les correcteurs sans IA (photos introuvables, famille, style, variété entre sites, rythme, allures, signature). Ils
   * passent AVANT de décider la reprise payée du concepteur, et les juges lisent la version corrigée (audit du site du
   * 22 novembre 2026, 6.2) : la reprise ne se paie plus que pour ce que le code ne sait pas réparer. Ils repassent après
   * la reprise. Rend le refus de la conception quand la variété entre sites reste impossible à tenir.
   */
  const sansIA = (): Extract<DesignRun, { ok: false }> | null => {
    // Dernier recours sans IA (essai réel du 18 novembre 2026 : « La personne derrière la marque » posée sans le portrait du
    // client, conception refusée et payée pour rien). Une pièce qui demande des photos impossibles à inventer que le client
    // n'a pas envoyées est remplacée par une autre pièce qui sert le même moment ; s'il n'y en a aucune, elle est retirée.
    // Gardé seulement si rien ne casse. Aucune porte de sortie : le Studio remplace lui-même ce qui ne tient pas.
    {
      const idOf = (x: string) => { try { return ref(x); } catch { return x; } };
      const x: Design = JSON.parse(JSON.stringify(d));
      let n = 0;
      for (const pg of x.pages) for (let i = pg.sections.length - 1; i >= 0; i--) {
        const s = pg.sections[i], id = idOf(s.section);
        if (!photosAuthentiquesManquantes(id, facts)) continue;
        const posees = new Set(x.pages.flatMap((q) => q.sections.map((y) => idOf(y.section))));
        const autre = (() => { try { return candidats(x, id).find((k) => k !== id && !posees.has(k) && pieceTenable(k, facts)); } catch { return undefined; } })();
        if (autre) { s.section = autre; delete (s as { construction?: string | null }).construction; } else pg.sections.splice(i, 1);
        n++;
      }
      if (n) { const again = check(x); if (!again.rules.length && again.t) { d = x; c = again; } }
    }
    // Dernier recours sans IA : ce qui sort encore des choix de la famille y est ramené ; le site est fait dans son style.
    { const fit = fitFamille(d, { business: site.business, families: catalogueFacts.families }); if (fit.changed.length) { const again = check(fit.d); if (!again.rules.length && again.t) { d = fit.d; c = again; } } }
    { const fit = fitStyle(d, site.business); if (fit.changed.length) { const again = check(fit.d); if (!again.rules.length && again.t) { d = fit.d; c = again; } } }
    // La variété entre les sites : une disposition encore prise par un autre site devient une disposition libre (sans IA).
    // Aucune porte de sortie : chaque changement n'est gardé que s'il ne casse rien ; une pièce de trop est remplacée par une
    // autre qui sert le même moment ; une conception qui ne tient toujours pas la règle est refusée.
    {
      const idOf = (s: string) => { try { return ref(s); } catch { return s; } };
      const autres = (r: ReturnType<typeof check>) => r.objections.length + r.rhythm.length + r.pages.filter((g) => !estVariete(g) && !estSignature(g)).length;
      const base = autres(c);
      const accepte = (x: Design) => { const r = check(x); return !r.rules.length && !!r.t && autres(r) <= base; };
      const garder = mode.kind === "complete" ? keys : [];
      const resolve = (id: string, cc: string | null | undefined) => { try { return validConstruction(ref(id), cc); } catch { return cc ?? null; } };
      let fit = fitVarieteSites(d, vus, { resolve, id: idOf, garder, accepte, metier: oc.metier });
      const pieces = fitVarietePieces(fit.d, vus, { siteVu: siteVuDe, candidats, accepte, id: idOf, garder, metier: oc.metier });
      if (pieces.changed.length) fit = fitVarieteSites(pieces.d, vus, { resolve, id: idOf, garder, accepte, metier: oc.metier });
      if (fit.changed.length || pieces.changed.length) { const again = check(fit.d); if (!again.rules.length && again.t) { d = fit.d; c = again; } }
      // Second passage, seulement si la règle n'est toujours pas tenue (essai réel du 18 novembre 2026 : trois conceptions
      // payées refusées parce que chaque remplacement possible ajoutait une remarque d'ordre). La variété est la règle
      // absolue du propriétaire : un remplacement est gardé dès qu'il ne casse aucune règle du thème ET qu'il rapproche
      // de la règle ; la remarque d'ordre qu'il peut ajouter n'est pas bloquante (dite dans « à revoir », puis reprise par
      // les passages du rythme et des allures).
      if (varieteSitesGaps({ ...siteVuDe(d), metier: oc.metier }, vus, { seule: seuleDans(d) }).length) {
        const ecart = (x: Design) => ecartVariete({ ...siteVuDe(x), metier: oc.metier }, vus, { seule: seuleDans(x) });
        let courant = ecart(d);
        const rapproche = (x: Design) => { const r = check(x); if (r.rules.length || !r.t) return false; const e = ecart(x); if (e >= courant) return false; courant = e; return true; };
        let fit2 = fitVarieteSites(d, vus, { resolve, id: idOf, garder, accepte: rapproche, metier: oc.metier });
        const pieces2 = fitVarietePieces(fit2.d, vus, { siteVu: siteVuDe, candidats, accepte: rapproche, id: idOf, garder, metier: oc.metier, tours: 80 });
        if (pieces2.changed.length) fit2 = { d: pieces2.d, changed: [...fit2.changed, ...pieces2.changed] };
        if (fit2.changed.length) { const again = check(fit2.d); if (!again.rules.length && again.t) { d = fit2.d; c = again; } }
      }
      const reste = varieteSitesGaps({ ...siteVuDe(d), metier: oc.metier }, vus, { seule: seuleDans(d) });
      if (reste.length) return { ok: false, result: { ok: false, summary: L(`Conception refusée : le site ressemblerait trop à un site déjà fait par le Studio (${reste.join(" ; ").slice(0, 400)}). Rien n'est enregistré.`, "Design refused: too close to an existing site."), hint: "Dis-le honnêtement au client avec le coût réel ; ne relance rien de payant sans son accord." } };
    }
    // Refaire le site : l'ouverture de l'accueil ne reprend jamais la disposition de l'actuelle (essai réel du 18 novembre
    // 2026 : même pièce, même disposition, même premier écran). Une autre disposition de la même pièce, sinon c'est dit.
    if (ancien) {
      const home = d.pages.find((pg) => pg.key === "home"), avant = ancien.vu.pages.home?.[0];
      const premier = home?.sections[0];
      if (home && premier && avant) {
        const id = (() => { try { return ref(premier.section); } catch { return premier.section; } })();
        const meme = () => `${id}:${(() => { try { return validConstruction(id, home.sections[0].construction) ?? ""; } catch { return home.sections[0].construction ?? ""; } })()}` === avant;
        if (meme()) {
          for (const cc of (() => { try { return constructionsOf(id).map((x) => x.key); } catch { return []; } })()) {
            if (`${id}:${cc}` === avant) continue;
            const x: Design = JSON.parse(JSON.stringify(d));
            x.pages.find((pg) => pg.key === "home")!.sections[0].construction = cc;
            const r = check(x);
            if (!r.rules.length && r.t) { d = x; c = r; break; }
          }
        }
      }
    }
    // Le rythme : deux dispositions pareilles à la suite, réglé par un échange de place quand il ne crée aucun autre défaut.
    { const fit = fitRythme(d, facts); if (fit.changed.length) { const again = check(fit.d); if (!again.rules.length && again.t) { d = fit.d; c = again; } } }
    // Une même allure jamais deux fois sur une page (18 novembre 2026) : la seconde est remplacée par une pièce du même
    // moment d'une autre allure, puis le rythme est revu. Aucune porte de sortie.
    {
      const fit = fitFormes(d, facts, { candidats, accepte: (x) => { const r = check(x); return !r.rules.length && !!r.t; } });
      if (fit.changed.length) { const again = check(fit.d); if (!again.rules.length && again.t) { d = fit.d; c = again; } }
      const r2 = fitRythme(d, facts); if (r2.changed.length) { const again = check(r2.d); if (!again.rules.length && again.t) { d = r2.d; c = again; } }
    }
    // Dernier passage sans IA, après tout ce qui déplace ou remplace des pièces : chaque page prend la signature de sa
    // famille (fonds, alignement) et le signe de la marque est complet. Aucune porte de sortie.
    {
      const sig = fitSignature(d, (x) => { try { return ref(x); } catch { return x; } });
      const sg = sig.d.tenue && sig.d.famille ? fitSigne(sig.d.tenue, sig.d.famille, p.brand?.name || p.name || "") : null;
      const x = sg?.changed.length ? { ...sig.d, tenue: sg.t } : sig.d;
      if (sig.changed.length || sg?.changed.length) { const again = check(x); if (!again.rules.length && again.t) { d = x; c = again; } }
    }
    return null;
  };
  try {
    // 1) conception (stratégie, parcours, partitions, sections), 2) relecture du juge de l'ordre (le directeur commercial),
    //    qui rend la version corrigée.
    d = only(pin(await call(prompt, base))); calls++;
    d = only(pin(await call(`${prompt}\n\nCONCEPTION À RELIRE (JSON) :\n${JSON.stringify(d)}`, `${base}-review`, DESIGN_REVIEW_SYSTEM, d))); calls++;
    c = check(d);
    sansIA();
    // 3) le juge de l'originalité (séparé du concepteur) : ses refus rejoignent la seule reprise ci-dessous.
    //    3 bis) le second regard relit la même version. Les deux lisent la même conception et ne dépendent pas l'un de
    //    l'autre : ils partent en même temps (une seule attente, en différé comme en direct ; audit du site, partie 5).
    let refused = null as Originality | null;
    let second: string[] = [];
    const dj = d;
    await Promise.all([
      judge ? (async () => {
        try {
          const v = await judge(dj, `${base}-judge`);
          if (v.verdict === "reprendre" && v.fixes.length) refused = v; else originality = { status: "garde", why: v.why };
        } catch (e) { originality = { status: "non_juge", why: causePourLeClient(e).slice(0, 160) }; }
      })() : null,
      regard ? (async () => {
        try { second = secondRegardRefus(await regard(dj, `${base}-second`)); }
        catch (e) { secondLeft = [`second regard sur l'ordre des pages non fait (${causePourLeClient(e).slice(0, 120)})`]; }
      })() : null,
    ]);
    // 4) UNE seule reprise, par le CONCEPTEUR, si le contrôle du Studio, le juge de l'originalité ou le second regard
    //    refuse quelque chose ; puis les contrôles sans IA. Jamais de boucle : ce qui reste est dit dans « à revoir ».
    const todo = [...c.rules, ...c.objections, ...c.rhythm, ...c.pages, ...(refused ? refused.fixes.map((x) => `juge de l'originalité : ${x}`) : []), ...second];
    if (todo.length) {
      d = only(pin(await call(`${prompt}\n\nTA CONCEPTION, RELUE PAR LE DIRECTEUR COMMERCIAL (JSON) :\n${JSON.stringify(d)}\n\nPOINTS REFUSÉS PAR LE CONTRÔLE DU STUDIO ET PAR LES JUGES (à corriger, en gardant ta logique et ce qui n'est pas en cause ; rends SEULEMENT ce que tu changes : chaque page que tu modifies, entière, et seulement les autres champs que tu changes, les partitions des pages changées comprises ; une page que tu ne touches pas n'est pas recopiée ; liste dans corrections ce que tu changes) :\n- ${todo.join("\n- ")}`, `${base}-fix`, DESIGN_SYSTEM, d))); calls++;
      c = check(d);
      // Le juge relit la reprise : rien n'est montré sans avoir été relu ; un doute qui reste est dit au client.
      // Le second regard relit la reprise seulement s'il avait refusé quelque chose : ce qu'il refuse encore reste écrit.
      // Les deux secondes lectures partent en même temps.
      const dr = d, avant = refused;
      await Promise.all([
        avant && judge ? (async () => {
          try { const v = await judge(dr, `${base}-judge-2`); originality = v.verdict === "reprendre" && v.fixes.length ? { status: "doute", why: v.why } : { status: "repris", why: v.why }; }
          catch { originality = { status: "doute", why: avant.why }; }
        })() : null,
        second.length && regard ? (async () => {
          try { secondLeft = secondRegardRefus(await regard(dr, `${base}-second-2`)).map((x) => `${x} (encore là après la reprise)`); }
          catch { secondLeft = second.map((x) => `${x} (reprise non relue)`); }
        })() : null,
      ]);
    }
  } catch (e) {
    // Coût réel, même d'un passage raté (essai du 10 novembre 2026 : « 0 passage payé » alors que 0,34 € l'avaient été).
    const spent = all<{ c: number | null }>("SELECT SUM(cost) c FROM ai_calls WHERE project_id=? AND usage_key LIKE ?", p.id, `${base}%`)[0]?.c ?? 0;
    return { ok: false, result: { ok: false, summary: L(`Conception non faite (${calls} passage(s) réussi(s) ; coût réel : ${budgetPctTu(ctx.user.id, spent, p.id)}) : ${(e as Error).message.slice(0, 200)}.`, "Design failed."), hint: "Dis-le au client avec le coût réel ; ne relance rien sans son accord écrit (jamais après une erreur 5xx)." } };
  }
  // Une page obligatoire oubliée malgré la relecture et la reprise : le Studio l'ajoute, au lieu de perdre toute la conception.
  if (mode.kind !== "concept" && c.rules.some((x) => /^page « .* » absente/.test(x))) {
    const metiers = (() => { try { return tenueMetiers(p.id) as { biens?: unknown[]; carte?: { items?: unknown[] }[] }; } catch { return {}; } })();
    const complete = avecSesPages(d, site, p, { biens: !!metiers.biens?.length, carte: !!metiers.carte?.some((x) => x.items?.length) });
    if (complete) { const again = check(complete.d); if (again.rules.length < c.rules.length) { d = complete.d; c = again; } }
  }
  { const refus = sansIA(); if (refus) return refus; }
  if (c.rules.length || !c.t) return { ok: false, result: { ok: false, summary: L(`Conception refusée par le contrôle : ${c.rules.join(" ; ")}. Rien n'est enregistré.`, "Design refused."), hint: "Dis-le honnêtement au client avec le coût réel ; propose de corriger avec custom.structure (gratuit) à partir de la conception, sans rien relancer de payant sans son accord." } };
  // Conception gardée dans le thème : parcours de chaque page et intention de chaque section.
  for (const pg of c.t.pages) {
    const src = d.pages.find((x) => x.key === pg.key);
    if (!src) continue;
    pg.journey = src.journey;
    pg.sections.forEach((s, i) => { const pick = src.sections[i]; if (pick) s.intent = intentText(pick.why, pick.says, pick.photos); });
  }
  // Un juge qui n'a pas pu rendre son avis n'est jamais passé sous silence (comme le second regard).
  const doubt = originality && (originality as OriginalityOutcome).status === "doute" ? [`originalité : ${(originality as OriginalityOutcome).why}`]
    : originality && (originality as OriginalityOutcome).status === "non_juge" ? [`originalité du site non jugée (${(originality as OriginalityOutcome).why.slice(0, 120)})`] : [];
  return { ok: true, d, t: c.t, left: [...c.objections, ...c.rhythm, ...c.pages, ...secondLeft, ...c.notes, ...doubt], calls, originality, references: { sector: refs.sector, near: refs.near, far: refs.far } };
}
const MIN_SECTIONS_TEXT = `au moins ${MIN_SECTIONS_IMPORTANTE} sections, page qui vend au moins ${MIN_SECTIONS_IMPORTANTE}, sans remplissage`;
/**
 * Lecture des cahiers de métier pendant une conception (knowledge.ts) : le concepteur à sa conception (et à l'éventuelle
 * reprise), le juge de l'ordre (le directeur commercial) à sa relecture, le second regard et le juge de l'originalité
 * à chacun de leurs avis. Compté dans le devis.
 */
export const designKnowledge = (judge: boolean) => ({
  max: knowledgeCapMicro("concepteur", "strategy", DESIGN_CALLS_MAX - 1) + knowledgeCapMicro("relecteur", "strategy", 1) + knowledgeCapMicro("secondRegard", "quality_control", SECOND_REGARD_CALLS_MAX) + (judge ? knowledgeCapMicro("juge", "quality_control", ORIGINALITY_CALLS_MAX) : 0),
  usual: knowledgeTypicalMicro("concepteur", "strategy", 1) + knowledgeTypicalMicro("relecteur", "strategy", 1) + knowledgeTypicalMicro("secondRegard", "quality_control", 1) + (judge ? knowledgeTypicalMicro("juge", "quality_control", 1) : 0),
});
/**
 * LA PLACE DES DEUX RELECTEURS DE LA CONCEPTION (second regard, juge de l'originalité), 17 novembre 2026.
 * Deuxième essai réel : « second regard sur l'ordre des pages non fait (plafond de dépense atteint : l'appel suivant
 * n'a pas été envoyé) ». Chaque relecteur a SA part, comptée à partir de ce que la tâche a déjà dépensé au moment de
 * son appel : les appels d'avant ne peuvent pas la manger. Mais cette part était un montant fixe (0,15 €), plus petit
 * que le prix le plus haut de son propre appel : le fournisseur réserve toujours au moins 8 000 jetons de sortie, et
 * l'avis relit le site entier (plus long depuis « dix sections par page »). L'appel n'était donc jamais envoyé.
 * La part se calcule maintenant sur le vrai tarif de la route du relecteur : sa consigne et ses cahiers, la demande
 * la plus longue d'un site entier, la sortie réservée, et une marge. Le devis (designCost) compte la même somme.
 */
export const AVIS_OUTPUT_RESERVE_TOKENS = 8000;
/** Qui fait l'appel et sa clé : le reste de la demande des relecteurs est fixé ici. */
type QuiAppelle = { userId: string; projectId: string; jobId: string | null; prompt: string; usageKey: string };
/** L'appel du juge de l'originalité, tel qu'il part (lu aussi par le test des plafonds des premiers appels). */
export const appelDuJugeDeLOriginalite = (o: QuiAppelle): LlmCall => ({ nouvelleSiChangee: true, task: "quality_control", userId: o.userId, projectId: o.projectId, jobId: o.jobId, system: educated(ORIGINALITY_SYSTEM, "juge"), promptKey: "syna-custom-originality-2", prompt: o.prompt, maxTokens: 2500, maxOutputTokens: 5000, usageKey: o.usageKey, routing: { difficulty: "complex" } });
/** L'appel du second regard, tel qu'il part. */
export const appelDuSecondRegard = (o: QuiAppelle): LlmCall => ({ nouvelleSiChangee: true, task: "quality_control", userId: o.userId, projectId: o.projectId, jobId: o.jobId, system: educated(SECOND_REGARD_SYSTEM, "secondRegard"), promptKey: "syna-custom-second-regard-1", prompt: o.prompt, maxTokens: 3000, maxOutputTokens: 6000, usageKey: o.usageKey, routing: { difficulty: "complex" } });
/**
 * La part d'UN avis au moment de l'appel (29 novembre 2026) : le coût maximal de SA vraie demande, par la formule de la
 * réservation (`plafondDuPremierAppel` : même route, même schéma, mémoire d'une heure en différé, entrée comptée au plus).
 * La part fixe d'avant (signes / 3, mémoire à 1,25, schéma non compté) pouvait rester
 * sous le prix au pire de sa propre demande : l'avis n'aurait jamais été envoyé (le plan des publications l'a montré).
 */
export async function plafondDeLAvis(call: LlmCall, schema: z.ZodType): Promise<number> {
  return (await plafondDuPremierAppel(call, schema)).totalMicro;
}
/** Jetons d'entrée au plus de la demande : le dossier, les preuves et toutes les sections des pages importantes. */
export const SECOND_REGARD_PROMPT_TOKENS = 36_000;
/** Le dossier, les références du secteur, l'accueil et la page qui vend. */
export const ORIGINALITY_PROMPT_TOKENS = 20_000;
const AVIS_MARGIN = 1.15;
export function avisCapMicro(system: string, promptTokens: number, floor: number): number {
  try {
    const r = routeLlm({ task: "quality_control", routing: { difficulty: "complex" } });
    const price = requirePrice(r.provider, r.model);
    if (price.unit !== "tokens") return floor;
    const input = Math.ceil((system.length / 3 + promptTokens) * 1.02) + 512;
    const markup = Math.max(1, getJsonSetting<number>("billing.markup", 1));
    return Math.max(floor, Math.ceil(((input * 1.25 * price.inputPerM + AVIS_OUTPUT_RESERVE_TOKENS * price.outputPerM) / 1e6) * usdToEur() * FX_SAFETY * EUR * markup * AVIS_MARGIN));
  } catch { return floor; }
}
/** La part d'UN second regard (jamais moins que son ancien plafond fixe). */
export const secondRegardCapMicro = () => avisCapMicro(educated(SECOND_REGARD_SYSTEM, "secondRegard"), SECOND_REGARD_PROMPT_TOKENS, SECOND_REGARD_CAP_MICRO);
/** La part d'UN avis du juge de l'originalité : même défaut, même calcul. */
export const originalityCapMicro = () => avisCapMicro(educated(ORIGINALITY_SYSTEM, "juge"), ORIGINALITY_PROMPT_TOKENS, ORIGINALITY_CAP_MICRO);
/** Coût habituel d'un avis : sa demande lue une fois, une réponse courte (environ trois dixièmes de sa part). */
const avisTypicalMicro = (cap: number, floor: number) => Math.max(floor, Math.round(cap * 0.3));

/**
 * Appels d'une conception, pour le devis : le concepteur, le juge de l'ordre et, au plus, une reprise (DESIGN_CALLS_MAX) ;
 * le second regard (deux au plus) ; avec `judge`, le juge de l'originalité (deux au plus) ; et la lecture des cahiers.
 */
export const designCost = (judge: boolean) => ({
  max: DESIGN_CAP_MICRO * DESIGN_CALLS_MAX + secondRegardCapMicro() * SECOND_REGARD_CALLS_MAX + (judge ? originalityCapMicro() * ORIGINALITY_CALLS_MAX : 0) + designKnowledge(judge).max,
  usual: DESIGN_TYPICAL_MICRO + avisTypicalMicro(secondRegardCapMicro(), SECOND_REGARD_TYPICAL_MICRO) + (judge ? avisTypicalMicro(originalityCapMicro(), ORIGINALITY_TYPICAL_MICRO) : 0) + designKnowledge(judge).usual,
  calls: { max: DESIGN_CALLS_MAX + SECOND_REGARD_CALLS_MAX + (judge ? ORIGINALITY_CALLS_MAX : 0), usual: 2 + 1 + (judge ? 1 : 0) },
});
/** Lecture des cahiers pendant le montage à la marque : le rédacteur (plan, chaque section, reprises), le relecteur des textes, la directrice artistique. */
export const buildKnowledge = (o: { sections: number; fixes: number; fixesUsual: number; review: boolean; briefCalls: number; artReview: boolean; artFixes: number }) => ({
  max: knowledgeCapMicro("redacteur", "strategy", 1 + o.sections + o.fixes) + (o.review ? knowledgeCapMicro("relecteurTextes", "quality_control", 1) : 0) + knowledgeCapMicro("directriceArtistique", "strategy", o.briefCalls + (o.artReview ? o.artFixes : 0)) + (o.artReview ? knowledgeCapMicro("directriceArtistique", "quality_control", 1) : 0),
  usual: knowledgeTypicalMicro("redacteur", "strategy", 1 + o.sections + o.fixesUsual) + (o.review ? knowledgeTypicalMicro("relecteurTextes", "quality_control", 1) : 0) + knowledgeTypicalMicro("directriceArtistique", "strategy", o.briefCalls) + (o.artReview ? knowledgeTypicalMicro("directriceArtistique", "quality_control", 1) : 0),
});
type DesignDone = Extract<DesignRun, { ok: true }>;
/** Carte d'identité d'une conception (comparaison contre les doublons). */
/** Une page d'arrivée de publicité : clé « arrivee » ou « arrivee-<nom> ». */
export const isArrivee = (key: string) => /^arrivee(-[a-z0-9-]+)?$/.test(key);
const designCard = (d: Design): ThemeCard => cardOf(d.pages.map((pg) => ({ key: pg.key, sections: pg.sections.map((x) => built(x.section, x.construction)) })), { header: built(d.header, d.headerConstruction), footer: d.footer, tenue: d.tenue });
const designData = (r: DesignDone) => { const d = r.d, calls = r.calls; return { visiteur: d.visitor, leviers: d.levers, objections: d.objections.map((o) => `« ${o.objection} » → ${o.answer} (${o.page} › ${libSection(o.section)?.title ?? o.section})`), relecture: d.corrections, concept: d.concept, parcours: d.pages.map((pg) => ({ page: pg.label, parcours: pg.journey, sections: pg.sections.map((s) => `${libSection(s.section)?.title ?? s.section} — ${s.why}`) })), passages: calls,
  // Ce que la documentaliste a donné au concepteur, et l'avis du juge de l'originalité (à dire au client s'il doute).
  references: r.references.near || r.references.far ? `${r.references.sector ? `secteur reconnu : ${r.references.sector} ; ` : ""}${r.references.near} référence(s) proche(s) et ${r.references.far} lointaine(s) étudiées, sans en copier aucune` : "aucune référence pour ce secteur",
  originalite: originalityNote(r.originality) }; };

const designTool: AgentTool<DesignArgs> = {
  name: "custom.design", module: "site", kind: "generate", needsProject: true,
  description: "Étape 6 PAYANTE, prix annoncé et accord écrit préalable. Refonte complète uniquement à sa demande sans concepts, sinon custom.concepts puis custom.concept. consigne reprend ses mots. Garde textes et photos des sections conservées. Nouvelles sections via custom.build sur devis séparé.",
  args: z.object({ consigne: z.string().max(1500).optional(), ambiance: z.enum(["clair", "sombre", "alterne"]).optional() }).strict(),
  estimate: () => ({ maxMicro: designCost(true).max, probableMicro: designCost(true).usual, label: L("conception de tout ton site sur mesure (stratégie, parcours de chaque page, choix de chaque section), sa relecture et l'avis d'un juge sur son originalité", "full custom site design and review") }),
  run: async (ctx, a) => {
    const p = project(ctx);
    const r = await runDesign(ctx, a, { kind: "full" });
    if (!r.ok) return r.result;
    const kept = keepWork(r.t, loadCustomTheme(p.id));
    const out = saved(ctx, { ...r.t, chosen: false }, `conçu de A à Z : ${r.t.pages.map((x) => `${x.label} (${x.sections.length})`).join(", ")}${kept ? ` ; ${kept} section(s) gardée(s) avec leurs textes et photos` : ""}${r.left.length ? `. À revoir : ${r.left.join(" ; ")}` : ""}`, { strict: true });
    return { ...out, data: { ...(out as { data?: object }).data, ...designData(r) },
      hint: "Montre au client l'idée du site et, page par page, le parcours et pourquoi chaque section est là (court). Puis custom.images, la galerie de chaque produit (gallery.plan) et le devis de custom.build pour écrire les textes et créer les photos (jamais sans son accord)." };
  },
};

/** Deux concepts complètement différents (accueil et page qui vend), montrés au client avant tout le reste. */
const conceptsTool: AgentTool<{ consigne?: string }> = {
  name: "custom.concepts", module: "site", kind: "generate", needsProject: true,
  description: "Étape 6 PAYANTE après theme.family et theme.ambiance. Prix et accord écrit préalables. Deux concepts distincts par idée, émotion et sections, chacun avec accueil et fiche produit ou prestations. Signale les photos d’exemple. Le client choisit avant custom.concept. consigne reprend ses mots.",
  args: z.object({ consigne: z.string().max(1500).optional() }).strict(),
  estimate: () => ({ maxMicro: designCost(true).max * 2, probableMicro: CONCEPTS_TYPICAL_MICRO + (avisTypicalMicro(originalityCapMicro(), ORIGINALITY_TYPICAL_MICRO) + avisTypicalMicro(secondRegardCapMicro(), SECOND_REGARD_TYPICAL_MICRO)) * 2 + designKnowledge(true).usual * 2, label: L("deux concepts complètement différents de ton site sur mesure (page d'accueil et page produit), à comparer avant de choisir", "two different custom-site concepts") }),
  run: async (ctx, a) => {
    const p = project(ctx);
    const f = loadFamilyChoice(p.id);
    if (!f?.ambiance) return { ok: false, summary: L("Ambiance pas encore choisie par le client : demande-lui « sombre ou clair ? », puis theme.ambiance.", "Ambiance not chosen yet."), hint: "Pose la question au client, en deux choix ; ne choisis jamais à sa place." };
    const A = await runDesign(ctx, a, { kind: "concept", label: "A" });
    if (!A.ok) return A.result;
    const B = await runDesign(ctx, a, { kind: "concept", label: "B", other: A.d });
    if (!B.ok) return { ...B.result, summary: `${B.result.summary} (le concept A, lui, est prêt.)` };
    const saved2 = saveConcepts(p.id, { A: { design: A.d, theme: A.t }, B: { design: B.d, theme: B.t }, at: Date.now() });
    const view = (k: "A" | "B") => ({ href: `/api/projects/${p.id}/custom-theme?concept=${k}&embed=1&at=${saved2.at}`, open: `/api/projects/${p.id}/custom-theme?concept=${k}&at=${saved2.at}`, idee: saved2[k].design.concept, pages: saved2[k].theme.pages.map((pg) => ({ key: pg.key, label: pg.label, sections: pg.sections.map((s) => libSection(s.id)?.title ?? s.id) })) });
    return {
      ok: true,
      summary: L(`Deux concepts conçus : A (${A.t.pages.map((x) => `${x.label} ${x.sections.length}`).join(", ")}) et B (${B.t.pages.map((x) => `${x.label} ${x.sections.length}`).join(", ")}).`, "Two concepts designed."),
      hint: "Présente au client les DEUX concepts côte à côte (ils s'affichent dans le fil) : pour chacun, l'idée en une phrase, l'émotion mise en avant, et en quoi ils diffèrent. Dis-lui que les photos sont encore celles de la bibliothèque (exemples) : ses vraies images viendront sur le concept choisi. Si un concept porte un doute du juge de l'originalité (originalite, aRevoir), dis-le au client simplement, sans jargon. Demande-lui lequel il préfère (A ou B), puis custom.concept avec SON choix (payant : la suite du site). Ne choisis jamais à sa place.",
      data: { concepts: { A: view("A"), B: view("B") }, A: { ...designData(A), aRevoir: A.left }, B: { ...designData(B), aRevoir: B.left } },
    };
  },
};

/** Tout le site sur le concept choisi par le client (ses deux pages gardées telles quelles). */
const conceptTool: AgentTool<{ choice: "A" | "B"; consigne?: string }> = {
  name: "custom.concept", module: "site", kind: "generate", needsProject: true,
  description: "Étape 6, THÈME SUR MESURE (PAYANT : prix annoncé, accord écrit du client d'abord), APRÈS custom.concepts : enregistre le concept CHOISI PAR LE CLIENT (choice A ou B) et monte TOUT le site dans ce concept : ses deux pages gardées telles quelles, toutes les autres pages conçues dans la même idée. Ensuite : custom.images, la galerie de chaque produit (gallery.plan) et custom.build (textes, SEO et photos).",
  args: z.object({ choice: z.enum(["A", "B"]), consigne: z.string().max(1500).optional() }).strict(),
  estimate: () => ({ maxMicro: designCost(false).max, probableMicro: designCost(false).usual, label: L("la suite de ton site sur le concept choisi (toutes les autres pages)", "the rest of the site on the chosen concept") }),
  run: async (ctx, a) => {
    const p = project(ctx);
    const all2 = loadConcepts(p.id);
    const chosen = all2?.[a.choice];
    if (!chosen) return { ok: false, summary: L("Aucun concept à choisir : conçois d'abord les deux concepts (custom.concepts).", "No concepts yet.") };
    const r = await runDesign(ctx, { consigne: a.consigne }, { kind: "complete", fixed: chosen.design });
    if (!r.ok) return r.result;
    const out = saved(ctx, { ...r.t, chosen: false }, `concept ${a.choice} choisi, tout le site monté : ${r.t.pages.map((x) => `${x.label} (${x.sections.length})`).join(", ")}${r.left.length ? `. À revoir : ${r.left.join(" ; ")}` : ""}`, { strict: true });
    if (out.ok) saveConcepts(p.id, { ...all2!, chosen: a.choice });
    return { ...out, data: { ...(out as { data?: object }).data, ...designData(r) },
      hint: "Montre au client tout le site (le thème s'affiche) : les pages ajoutées et pourquoi. Puis custom.images (« tes images ou je les crée ? », le nombre exact), la galerie de chaque produit (gallery.plan : ses questions) et le devis de custom.build (textes, SEO et photos ; jamais sans son accord)." };
  },
};
const CONCEPTS_TYPICAL_MICRO = 900_000;

/** Accueil et fiche des derniers thèmes sur mesure des AUTRES projets (au plus 8), pour la variété des conceptions. */
/** Cartes d'identité des derniers thèmes sur mesure des AUTRES projets (au plus 24) : le registre contre les doublons. */
export function recentThemeCards(projectId: string): ThemeCard[] {
  const rows = all<{ value: string }>("SELECT value FROM memory WHERE kind='artifact' AND key=? AND state='active' AND project_id<>? ORDER BY rowid DESC LIMIT 24", THEME_KEY, projectId);
  const out: ThemeCard[] = [];
  for (const r of rows) { try { const c = cardOfTheme(JSON.parse(r.value) as CustomTheme); if (c.homeSections.length) out.push(c); } catch { /* thème illisible : ignoré */ } }
  return out;
}
/**
 * Les derniers sites montés pour d'AUTRES projets (au plus 24, les plus récents d'abord) : leur carte d'identité, leur
 * métier, la partition de chaque page importante, leur en-tête, leur pied de page, leur ouverture et leurs dispositions.
 * C'est ce que le concepteur ne doit pas reprendre (règles de variété 2, 5, 6 et 7 du cahier « ordre et variété »).
 */
export function recentSites(projectId: string): { card: ThemeCard; site: SiteMonte }[] {
  const rows = all<{ value: string }>("SELECT value FROM memory WHERE kind='artifact' AND key=? AND state='active' AND project_id<>? ORDER BY rowid DESC LIMIT 24", THEME_KEY, projectId);
  const out: { card: ThemeCard; site: SiteMonte }[] = [];
  for (const r of rows) {
    try {
      const t = JSON.parse(r.value) as CustomTheme, card = cardOfTheme(t);
      if (!card.homeSections.length) continue;
      const pages = Object.fromEntries(t.pages.filter((pg) => { const k = pageKind(pg.key, "products") ?? pageKind(pg.key, "services"); return !!k && k !== "utilitaire"; }).map((pg) => [pg.key, pg.sections.map((x) => built(x.id, x.construction))]));
      out.push({ card, site: { metier: t.metier ?? null, partitions: t.partitions ?? {}, header: card.header, footer: t.footer ? built(t.footer.id, t.footer.construction) : "", opening: card.opening, pages } });
    } catch { /* thème illisible : ignoré */ }
  }
  return out;
}
/** Les derniers sites montés pour d'autres marques, toutes pages, pour la règle de variété entre sites (variete-sites.ts). */
export function sitesVus(projectId: string, metier?: string | null): SiteVu[] {
  const rows = all<{ value: string }>("SELECT value FROM memory WHERE kind='artifact' AND key=? AND state='active' AND project_id<>? ORDER BY rowid DESC LIMIT 400", THEME_KEY, projectId);
  const out: SiteVu[] = [];
  let recents = 0, memes = 0;
  for (const r of rows) {
    try {
      const t = JSON.parse(r.value) as CustomTheme;
      const pages = Object.fromEntries(t.pages.map((pg) => [pg.key, pg.sections.map((x) => `${x.id}:${validConstruction(x.id, x.construction) ?? ""}`)]));
      const utiles = t.pages.filter((pg) => { const k = pageKind(pg.key, "products") ?? pageKind(pg.key, "services"); return !!k && k !== "utilitaire"; }).map((pg) => pg.key);
      if (!Object.keys(pages).length) continue;
      const meme = !!metier && t.metier === metier;
      // Les 12 plus récents, tous métiers ; puis, plus anciens, ceux du même métier jusqu'à 30.
      if (recents < SITES_COMPARES) { recents++; if (meme) memes++; out.push({ pages, utiles, metier: t.metier ?? null }); }
      else if (meme && memes < METIER_COMPARES) { memes++; out.push({ pages, utiles, metier: t.metier ?? null }); }
    } catch { /* thème illisible : ignoré */ }
  }
  return out;
}
/** Le site actuel du client, s'il a déjà été écrit pour lui (et pas seulement un modèle) : ce qu'une nouvelle version ne doit pas reprendre. */
export function siteActuelDuClient(projectId: string): { vu: SiteVu; partitions: Record<string, string> } | null {
  try {
    const t = loadCustomTheme(projectId);
    if (!t || !allSections(t).some((x) => x.s.clientTexts)) return null;
    const pages = Object.fromEntries(t.pages.map((pg) => [pg.key, pg.sections.map((x) => `${x.id}:${validConstruction(x.id, x.construction) ?? ""}`)]));
    const utiles = t.pages.filter((pg) => { const k = pageKind(pg.key, "products") ?? pageKind(pg.key, "services"); return !!k && k !== "utilitaire"; }).map((pg) => pg.key);
    return { vu: { pages, utiles, metier: t.metier ?? null, ancien: true }, partitions: t.partitions ?? {} };
  } catch { return null; }
}
/** Une conception vue par la règle de variété entre sites. */
function siteVuDe(d: Pick<Design, "pages">): SiteVu {
  const id = (s: string) => { try { return ref(s); } catch { return s; } };
  const pages = Object.fromEntries(d.pages.map((pg) => [pg.key, pg.sections.map((x) => { const i = id(x.section); return `${i}:${validConstruction(i, x.construction) ?? ""}`; })]));
  const utiles = d.pages.filter((pg) => { const k = pageKind(pg.key, "products") ?? pageKind(pg.key, "services"); return !!k && k !== "utilitaire"; }).map((pg) => pg.key);
  return { pages, utiles };
}
export function recentThemeSections(projectId: string): string[][] {
  const rows = all<{ value: string }>("SELECT value FROM memory WHERE kind='artifact' AND key=? AND state='active' AND project_id<>? ORDER BY rowid DESC LIMIT 8", THEME_KEY, projectId);
  const out: string[][] = [];
  for (const r of rows) { try { const t = JSON.parse(r.value) as CustomTheme; out.push(t.pages.filter((pg) => pg.key === "home" || /^product/.test(pg.key)).flatMap((pg) => pg.sections.map((x) => x.id))); } catch { /* thème illisible : ignoré */ } }
  return out.filter((x) => x.length);
}

/** Coût probable d'une écriture de section (mesuré sur les textes du site : environ 0,06 € avec le modèle des textes). */
export const SECTION_TEXT_TYPICAL_MICRO = 60_000;
export const SITE_PLAN_TYPICAL_MICRO = 450_000; // mesuré : 0,42 € en moyenne (17 et 18 novembre 2026)
/** Relecture de tous les textes par le directeur de création : son coût habituel, et deux sections reprises en moyenne. */
export const COPY_REVIEW_TYPICAL_MICRO = 180_000; // mesuré : 0,18 € en moyenne
export const COPY_FIXES_TYPICAL = 2;
/** Relecture de toutes les photos prévues par la directrice artistique : son coût habituel, et une section revue en moyenne. */
export const PHOTO_REVIEW_TYPICAL_MICRO = 180_000; // mesuré : 0,18 € en moyenne
export const PHOTO_FIX_TYPICAL_MICRO = 30_000;
export type BuildArgs = { resumeReview?: boolean; photos?: boolean; newPhotos?: boolean; images?: ImagesMode; clientAssets?: string[]; rewrite?: boolean; consigne?: string; pages?: string[] };
/** Thème à monter à la marque : celui que le Studio a conçu de A à Z (custom.design), toutes ses pages comprises. */
function buildPlan(ctx: ToolContext): CustomTheme {
  const p = project(ctx);
  const fam = familyOrError(p.id).family;
  const cur = loadCustomTheme(p.id);
  if (!cur) throw new Error(L("Aucun thème sur mesure monté : conçois d'abord toutes les pages avec les meilleures sections pour ce produit ou ce service.", "No custom theme composed yet."));
  // Famille changée après le montage (audit du 10 novembre 2026) : jamais un thème d'une famille avec les images de l'autre.
  if (cur.family !== fam) throw new Error(L(`Le client a choisi la famille ${fam === "moderne" ? "Moderne" : "Classique"}, mais le thème monté est de la famille ${cur.family === "moderne" ? "Moderne" : "Classique"} : il faut d'abord concevoir un nouveau thème dans sa famille.`, "Family changed: design a new theme first."));
  // Un seul montage payant à la fois (deux tâches écrivaient les mêmes sections et payaient deux fois).
  if (pendingJob(p.id, CUSTOM_BRAND_JOB)) throw new Error(L("Un montage de ton thème est déjà en cours : attends-le.", "A build is already running."));
  // Toutes les règles AVANT le devis (essai réel du 9 novembre : un devis affiché pour un thème que le lancement refusait).
  const blocking = checkCustomTheme(cur, siteKind(ctx)).filter((x) => x.level === "bloquant");
  if (blocking.length) throw new Error(L(`Thème à corriger avant le devis : ${blocking.map((x) => x.text).join(" ; ")} (custom.structure).`, "Theme to fix before the quote."));
  return cur;
}
export const buildTool: AgentTool<BuildArgs> = {
  name: "custom.build", module: "site", kind: "generate", needsProject: true,
  description: "Étape 6, thème sur mesure PAYANT. Devis en % du budget puis accord écrit. Après custom.design et choix des images via custom.images. images client exige une par emplacement, mix complète les siennes, sina crée tout. clientAssets dans l’ordre des emplacements. Textes personnalisés avec ses seuls faits, consigne MOT POUR MOT dès qu’il précise émotion, scène ou mots. Vraies photos produit, autres images selon la famille. photos:false pour les textes seuls. pages limite les créations de photos, signale les exemples restants. newPhotos:false pose textes et images disponibles sans créer de photo. Relance sans cette option pour compléter sans réécrire. Sur demande, rewrite:true avec photos:false refait plan et textes entiers après devis. Tâche de fond, résultat en place dans Boutique, retouches par désignation.",
  args: z.object({
    photos: z.boolean().optional(),
    newPhotos: z.boolean().optional(),
    pages: z.array(z.string().regex(/^[a-z0-9-]{1,40}$/)).min(1).max(16).optional(),
    images: z.enum(["sina", "client", "mix"]).optional(),
    clientAssets: z.array(z.string().max(60)).max(80).optional(),
    rewrite: z.boolean().optional(),
    consigne: z.string().max(1500).optional(),
  }).strict(),
  estimate: (ctx, a) => {
    const t = buildPlan(ctx);
    // Sections à écrire : toutes avec rewrite, sinon seulement celles encore en texte d'exemple (le devis comptait tout le site).
    // Pages choisies (photos de certaines pages d'abord) : seules leurs sections comptent pour les photos.
    const inPages = (place: string, key?: string) => !a.pages?.length || (!!key && a.pages.includes(key)) || a.pages.includes(place);
    const keyOf = new Map(t.pages.map((pg) => [pg.label, pg.key]));
    const sections = a.rewrite ? allSectionsCount(t) : allSections(t).filter((x) => !x.s.clientTexts).length, slots = photoSlots(t, photoSite(ctx)).filter((x) => inPages(x.place, keyOf.get(x.place))), none = a.photos === false || a.newPhotos === false, photos = none ? 0 : photosToCreate(slots.filter((x) => x.kind === "ambiance").length, a.images ?? "sina", a.clientAssets?.length ?? 0);
    // Plafond : les photos de produits aussi, au cas où une scène doive être créée avec le produit en référence. Textes
    // déjà écrits (montage en deux fois) : chaque photo à créer est connue par sa description, le devis est exact.
    const written = allSections(t).every((x) => x.s.clientTexts) && allSections(t).some((x) => x.s.photoBriefs?.length);
    // Photos d'exemple sans description (rédacteur qui n'en a pas écrit) : décrites puis créées au montage, comptées aussi.
    const undescribed = (x: ReturnType<typeof allSections>[number]) => { const l = libSection(x.s.id); if (!l || productSlotSection(l)) return 0; return [...new Set([...sectionHtml(x.s).matchAll(/photos\/[\w-]+\.(?:webp|png|jpg)/g)].map((m) => m[0]))].filter((f) => !(x.s.photoBriefs ?? []).some((b) => b.find === f && briefUsable(b.description))).length; };
    const known = written ? allSections(t).filter((x) => inPages(x.place, x.page?.key)).reduce((n, x) => { const l = libSection(x.s.id), h = sectionHtml(x.s); return n + (x.s.photoBriefs ?? []).filter((b) => h.includes(b.find) && briefUsable(b.description) && !(l && showsProductAlone(l, b.description))).length + undescribed(x); }, 0) : null;
    const briefCalls = written ? allSections(t).filter((x) => inPages(x.place, x.page?.key) && undescribed(x) > 0).length : 0;
    // Photos de produits mal placées (remplacées par une scène au montage) : comptées par photoSlots, pas par les
    // descriptions (essai du 10 novembre 2026 : devis de 4 photos pour 13 à créer, montage arrêté au plafond).
    const site = photoSite(ctx);
    const misplaced = written ? allSections(t).filter((x) => inPages(x.place, x.page?.key)).reduce((n, x) => n + misplacedProductPhotos(libSection(x.s.id), x.s.photoBriefs ?? [], sectionHtml(x.s), site.productIds), 0) : 0;
    // Les emplacements de produit ne comptent plus au plafond : rien n'y est jamais créé (la vraie photo, ou « Ta photo ici »).
    const photosMax = none ? 0 : known != null ? known + misplaced : photos;
    // Photos annoncées : le nombre exact quand les descriptions sont connues, sinon le nombre d'emplacements.
    const shown = none ? 0 : known != null ? photosMax : photos;
    const unit = (customPhotoDeps.unit ?? photoUnit)();
    if (shown && unit == null) throw new Error(L("Aucun modèle d'images utilisable pour les photos du site.", "No usable image model."));
    // + le plan des textes de tout le site (un appel, avant les sections)
    // + le contrôle de chaque photo créée (décision du 10 novembre 2026).
    const check = galleryCheckMaxMicro();
    // + la relecture de tous les textes et la reprise des sections refusées (13 novembre 2026), dès qu'un texte est écrit.
    const reviewed = a.resumeReview ? allSectionsCount(t) : sections;
    const reviewMax = reviewed ? COPY_REVIEW_CAP_MICRO + Math.min(MAX_COPY_FIXES, reviewed) * SECTION_TEXT_CAP_MICRO : 0, reviewUsual = reviewed ? COPY_REVIEW_TYPICAL_MICRO + Math.min(COPY_FIXES_TYPICAL, reviewed) * SECTION_TEXT_TYPICAL_MICRO : 0;
    // + la relecture de toutes les photos prévues, avant leur création, et la reprise des descriptions refusées
    //   (13 novembre 2026) : seulement quand SINA crée au moins deux photos.
    const artReview = photosMax >= MIN_PHOTOS_TO_REVIEW && (a.images ?? "sina") !== "client";
    const artMax = artReview ? PHOTO_REVIEW_CAP_MICRO + Math.min(MAX_PHOTO_FIXES, photosMax) * SECTION_TEXT_CAP_MICRO : 0, artUsual = artReview && shown >= MIN_PHOTOS_TO_REVIEW ? PHOTO_REVIEW_TYPICAL_MICRO + PHOTO_FIX_TYPICAL_MICRO : 0;
    // + les regards en image sur l'accueil et la page qui vend, une fois le site fini (13 novembre 2026) : seulement sur
    //   le montage qui pose les photos.
    const looksOn = a.photos !== false && a.newPhotos !== false;
    const looksMax = looksOn ? LOOK_CAP_MICRO * LOOK_PAGES_MAX : 0, looksUsual = looksOn ? LOOK_TYPICAL_MICRO * LOOK_PAGES_MAX : 0;
    // + la lecture de leurs cahiers de métier par le rédacteur, le relecteur et la directrice artistique (13 novembre 2026).
    const books = buildKnowledge({ sections, fixes: reviewed ? Math.min(MAX_COPY_FIXES, reviewed) : 0, fixesUsual: reviewed ? Math.min(COPY_FIXES_TYPICAL, reviewed) : 0, review: reviewed > 0, briefCalls, artReview, artFixes: Math.min(MAX_PHOTO_FIXES, photosMax) });
    return { maxMicro: SITE_PLAN_CAP_MICRO + sections * SECTION_TEXT_CAP_MICRO + reviewMax + briefCalls * SECTION_TEXT_CAP_MICRO + artMax + looksMax + books.max + photosMax * ((unit ?? 0) + check), probableMicro: SITE_PLAN_TYPICAL_MICRO + sections * SECTION_TEXT_TYPICAL_MICRO + reviewUsual + artUsual + looksUsual + books.usual + Math.round(Math.min(shown, photosMax) * ((unit ?? 0) * 0.8 + check * 0.5)), label: a.newPhotos === false && a.photos !== false ? L(`ton site monté à ta marque en deux fois : ${sections} sections écrites et les vraies photos de tes produits posées, aucune photo créée pour l'instant`, "custom theme built, no new photos yet") : a.rewrite && !shown ? L(`textes de tout ton site réécrits : plan des textes puis ${sections} sections`, "all site copy rewritten") : L(`ton site monté à ta marque : ${sections} sections écrites${shown ? `, ${shown} photos créées` : ""}${a.clientAssets?.length ? `, ${a.clientAssets.length} de tes images posées` : ""}`, "custom theme built for the brand") };
  },
  run: async (ctx, a) => {
    const p = project(ctx);
    let t: CustomTheme;
    try { t = buildPlan(ctx); } catch (e) { return { ok: false, summary: (e as Error).message, hint: "Le client choisit d'abord sa famille (theme.families puis theme.family) et son ambiance, puis le Studio conçoit toutes les pages (custom.design, carte d'accord)." }; }
    const blocking = checkCustomTheme(t, siteKind(ctx)).filter((x) => x.level === "bloquant");
    if (blocking.length) return { ok: false, internal: true, summary: `Composition refusée : ${blocking.map((x) => x.text).join(" ; ")}.` };
    // Images du client : seulement les siennes (Fichiers du projet), et le bon nombre quand il veut n'utiliser que les siennes.
    const mode = a.images ?? "sina", own = new Set(clientImages(p.id).map((x) => x.id));
    const foreign = (a.clientAssets ?? []).filter((id) => !own.has(id));
    if (foreign.length) return { ok: false, internal: true, summary: `Images inconnues ou qui ne viennent pas du client : ${foreign.join(", ")} (custom.images donne ses images).` };
    if (mode !== "sina" && a.newPhotos !== false && !a.clientAssets?.length) return { ok: false, summary: L("Aucune image du client à poser : demande-lui d'abord ses images (custom.images dit combien il en faut).", "No client images yet.") };
    const needed = examplePhotoCount(t, photoSite(ctx));
    if (mode === "client" && a.newPhotos !== false && (a.clientAssets?.length ?? 0) < needed) return { ok: false, summary: L(`Il faut ${needed} images et le client en a donné ${a.clientAssets!.length} : rien n'est lancé.`, "Not enough client images."), hint: `Dis-le au client simplement et propose-lui : m'envoyer les ${needed - a.clientAssets!.length} qui manquent, que tu crées les autres (images:\"mix\", prix annoncé), ou que tu crées toutes les images (images:\"sina\").` };
    const est = await buildTool.estimate!(ctx, a);
    const job = enqueue({ userId: ctx.user.id, projectId: p.id, type: CUSTOM_BRAND_JOB, label: L("Ton site monté à ta marque (SINA)", "Custom theme built for your brand (SINA)"), payload: { projectId: p.id, capMicro: est.maxMicro, conversationId: ctx.conversationId, photos: a.photos !== false, newPhotos: a.newPhotos !== false, pages: a.pages?.length ? a.pages : null, images: mode, clientAssets: a.clientAssets ?? [], rewrite: !!a.rewrite, consigne: a.consigne?.trim() || null }, maxAttempts: 2, idempotencyKey: `syna:${ctx.runId}:custom-brand${a.rewrite ? "-rewrite" : ""}:${t.rev}` });
    try { updateJourneyConv(ctx.conversationId, (x) => setJourneyStep(x, 6, "doing")); } catch { /* fil sans parcours */ }
    return {
      ok: true, jobs: [job.id],
      summary: L(`Montage de ton site à ta marque lancé (${allSectionsCount(t)} sections, ${a.photos === false ? "textes seulement" : a.newPhotos === false ? "textes et vraies photos des produits, aucune photo créée" : `${needed} photos : ${a.clientAssets?.length ? `${Math.min(needed, a.clientAssets.length)} de ses images, ` : ""}${photosToCreate(needed, mode, a.clientAssets?.length ?? 0)} créées`}).`, "Custom theme build started."),
      hint: `Quand la tâche est finie, dis au client que son site est en place dans l'onglet ${nomDeLOnglet("boutique", p.business, "fr")} (le lien est sur la carte), qu'il peut le regarder en grand et désigner un élément pour demander un changement. Dis honnêtement ce que le rapport signale (textes non remplacés, photos non créées).`,
      data: { customTheme: themeCard(p.id, t) },
    };
  },
};
const allSectionsCount = (t: CustomTheme) => (t.header ? 1 : 0) + (t.footer ? 1 : 0) + (t.search ? 1 : 0) + t.pages.reduce((n, pg) => n + pg.sections.length, 0);

/** Photos déjà créées pour le site du projet (réutilisables gratuitement à un autre emplacement, avec custom.edit image). */
export function sitePhotos(projectId: string): { id: string; description: string }[] {
  return all<{ id: string; name: string; meta: string | null }>("SELECT id, name, meta FROM assets WHERE project_id=? AND deleted_at IS NULL AND kind='image' AND origin='generated' AND role='site' ORDER BY created_at DESC LIMIT 40", projectId)
    .map((x) => { let d = x.name; try { d = (JSON.parse(x.meta ?? "{}") as { synaPhoto?: { description?: string } }).synaPhoto?.description?.slice(0, 160) || x.name; } catch { /* méta illisible */ } return { id: x.id, description: d }; });
}

const imagesTool: AgentTool<Record<string, never>> = {
  name: "custom.images", module: "site", kind: "read", needsProject: true,
  description: "Étape 6 (gratuit), APRÈS custom.design et AVANT custom.build : combien d'images il faut pour le thème sur mesure monté (un emplacement par photo, page par page) et quelles images le client a déjà envoyées (identifiants pour clientAssets). Sert à lui demander s'il veut monter son site avec SES images ou si tu les crées, et à lui dire le nombre exact d'images à envoyer.",
  args: z.object({}).strict(),
  run: (ctx) => {
    const p = project(ctx);
    let t: CustomTheme;
    try { t = buildPlan(ctx); } catch (e) { return { ok: false, summary: (e as Error).message, hint: "Fais d'abord concevoir toutes les pages par le Studio (custom.design, carte d'accord), puis compte les images." }; }
    const all = photoSlots(t, photoSite(ctx)), mine = clientImages(p.id);
    // Le nombre exact (audit du 10 novembre 2026) : seules les photos d'ambiance sont à envoyer ou à créer ; les photos
    // de produits sont ses vraies photos de produits ; les photos impossibles à inventer, seulement les siennes.
    const slots = all.filter((x) => x.kind === "ambiance"), products = all.filter((x) => x.kind === "produit"), toProvide = all.filter((x) => x.kind === "a-fournir");
    const byPage: Record<string, number> = {};
    for (const s of slots) byPage[s.place] = (byPage[s.place] ?? 0) + 1;
    const provide = toProvide.length ? ` ${toProvide.length} photo(s) ne peuvent venir QUE de lui (${[...new Set(toProvide.map((x) => x.authentic))].join(", ")}) : tu ne les crées jamais ; ses images envoyées y vont en premier, sinon un cadre « Photo à fournir » reste à leur place.` : "";
    return {
      ok: true,
      summary: L(`Il faut ${slots.length} images d'ambiance pour ce thème (${Object.entries(byPage).map(([k, n]) => `${k} : ${n}`).join(", ") || "aucune"})${products.length ? `, plus ${products.length} photo(s) de produits (ses vraies photos de produits)` : ""}${toProvide.length ? `, plus ${toProvide.length} photo(s) à fournir par lui (${[...new Set(toProvide.map((x) => x.authentic))].join(", ")})` : ""}. Images déjà envoyées par le client : ${mine.length}.`, `${slots.length} images needed.`),
      hint: `Demande au client, en une question à choix : « Tu montes ton site avec tes images, ou je les crée ? ». S'il prend les siennes : dis-lui qu'il en faut ${slots.length} (par page : ${Object.entries(byPage).map(([k, n]) => `${k} ${n}`).join(", ")}) et qu'il les envoie avec le trombone (📎) ; s'il en a moins, propose de créer celles qui manquent (images:"mix", prix annoncé) ou de toutes les créer (images:"sina"). Les vraies photos de ses produits servent toujours aux cartes et au bloc d'achat ; ailleurs, une scène est créée avec elles en référence.${provide}`,
      data: { imagesNecessaires: slots.length, photosDeProduits: products.length, aFournirParLeClient: toProvide.length, parPage: byPage, emplacements: slots.map((s) => `${s.place} › ${s.section}`), imagesDuClient: mine.map((x) => ({ id: x.id, nom: x.name })), photosDejaCreees: sitePhotos(p.id) },
    };
  },
};

/** Ce qu'il a donné depuis la création de son site prend sa place dans ses textes (gratuit) ; jamais pendant qu'une création y écrit. */
function leSiteAJour(projectId: string): CustomTheme | null {
  const t = loadCustomTheme(projectId);
  if (!t || pendingJob(projectId, CUSTOM_BRAND_JOB) || siteSeFait(projectId)) return t;
  const r = (() => { try { return avecLesFaitsConnus(loadProject(projectId), t); } catch { return { t, poses: 0 }; } })();
  return r.poses ? saveCustomTheme(projectId, r.t, { history: false }) : t;
}

const showTool: AgentTool<Record<string, never>> = {
  name: "custom.show", module: "site", kind: "read", needsProject: true,
  description: "Étape 6 (gratuit) : montre au client son thème sur mesure EN VRAI dans le fil (toutes les pages, vue téléphone, bouton « Désigner un élément ») et te donne sa composition (uid de chaque section, textes du client ou d'exemple, points à revoir).",
  args: z.object({}).strict(),
  run: (ctx) => {
    const p = project(ctx), t = leSiteAJour(p.id);
    if (!t) return { ok: false, summary: L("Aucun site encore : il faut d'abord le dessiner, puis le construire (site.dessiner).", "No custom theme yet.") };
    return { ok: true, summary: L(`Site affiché (version ${t.rev}, ${t.pages.length} pages).`, "Custom theme shown."), data: { customTheme: themeCard(p.id, t) } };
  },
};

const readTool: AgentTool<{ uid: string }> = {
  name: "custom.section", module: "site", kind: "read", needsProject: true,
  description: "Étape 6 (gratuit) : lit une section du thème (uid de custom.show ou de l'élément désigné par le client) : son HTML actuel, ses règles CSS propres et les coordonnées déjà enregistrées de la marque (raison sociale, adresse, e-mail, téléphone : jamais redemandées au client), à lire AVANT custom.edit pour recopier les passages exacts à changer.",
  args: z.object({ uid: z.string().regex(/^s[0-9a-f]{8}$/) }).strict(),
  run: (ctx, a) => {
    const p = project(ctx), jour = leSiteAJour(p.id), t = jour && suivreSonCatalogue(p.id, jour), x = t ? findSection(t, a.uid) : null;
    if (!t || !x) return { ok: false, summary: L(`Section ${a.uid} introuvable dans le thème.`, "Section not found."), internal: true };
    const l = libSection(x.s.id);
    const html = sectionHtml(x.s);
    // Coordonnées déjà enregistrées : jamais redemandées au client (essai Heure Dorée : l'adresse était redemandée).
    const co = (() => { try { return companyOf(p.id); } catch { return {}; } })() as Record<string, string | undefined>;
    const coordonnees = Object.fromEntries(["legalName", "address", "email", "phone"].filter((k) => co[k]).map((k) => [k, co[k]]));
    return { ok: true, summary: L(`Section « ${titreDe(x.s)} » (${x.place}) lue.`, "Section read."), data: { uid: a.uid, titre: titreDe(x.s), role: l?.role, place: x.place, fait: l?.does, textesClient: !!x.s.clientTexts, ...(Object.keys(coordonnees).length ? { coordonneesEnregistrees: coordonnees } : {}), css: x.s.css ?? "", html: sansNomDExemple(html.length > 30000 ? html.slice(0, 30000) + "…[coupé]" : html).texte } };
  },
};

/** L'endroit touché, comme il le lit : sa page, et le titre de la partie dans l'onglet de son site. */
const ouSurLeSite = (t: CustomTheme, x: NonNullable<ReturnType<typeof findSection>>) => {
  const titre = titreDe(x.s);
  return `${x.page ? `page « ${x.page.label} »` : x.place === "en-tête" || x.s === t.header ? "en haut de toutes les pages" : x.s === t.footer ? "en bas de toutes les pages" : "sur toutes les pages"}${titre ? `, partie « ${titre} »` : ""}`;
};
/** Un geste sur la composition, dit au client. */
const GESTE_EN_CLAIR: Record<StructureOp["op"], string> = {
  add: "une partie ajoutée", remove: "une partie retirée", move: "une partie déplacée", replace: "une partie remplacée", construction: "la disposition d'une partie", layout: "la disposition d'une partie",
  tenue: "l'allure des titres, des boutons et des photos", extra: "un élément posé sur tout le site", shell: "l'en-tête ou le pied de page", page_shell: "l'en-tête ou le pied d'une page",
  page: "une page ajoutée", drop_page: "une page retirée", product_pages: "une page par produit", rename_page: "le nom d'une page", settings: "les réglages de l'achat et du panier", menu: "le menu",
};
type Geste = Exclude<StructureOp, { op: "tenue" }> | { op: "tenue"; tenue: Partial<typeof DEFAULT_TENUE> };
/** Sur un site dessiné, ce qui se dessinerait ne se prend pas dans la bibliothèque : la partie ou la page refusée, sinon null. */
function aDessinerPlutot(t: CustomTheme, ops: readonly StructureOp[]): string | null {
  if (!siteEstDessine(t)) return null;
  for (const o of ops) {
    if ((o.op === "add" || o.op === "replace") && !pieceQuiFonctionne(o.section)) return `« ${libSection(o.section)?.title ?? o.section} »`;
    if (o.op === "page" && !ops.some((x) => x.op === "add" && x.page === o.key)) return `la page « ${o.label} »`;
  }
  return null;
}
const structureTool: AgentTool<{ ops: Geste[] }> = {
  name: "custom.structure", module: "site", kind: "write", needsProject: true,
  description: "Étape 6 gratuite. Modifie la composition dans l’ordre des ops. Identifiants, titres et clés de construction via custom.sections. replace conserve le rôle. shell règle le site, page_shell remplace en-tête ou pied sur la seule page indiquée. construction change la variante d’une section à tenue. tenue modifie tout le site uniquement sur demande. Le client choisit layout et coche settings lui-même. buy concerne le Produit vedette, barre fixe l’achat, seules les options réelles s’affichent. header règle les boutons. cart drawer ouvre le panier latéral. Propose tout retrait de section ou page visible avant d’agir, attends l’accord. Règles du propriétaire contrôlées.",
  args: z.object({ ops: z.array(z.union([
    z.object({ op: z.literal("add"), page: z.string().max(40), section: z.string().max(80), at: z.number().int().min(0).max(30).optional(), construction: z.string().max(40).optional() }).strict(),
    z.object({ op: z.literal("construction"), uid: z.string().max(12), construction: z.string().max(40) }).strict(),
    z.object({ op: z.literal("tenue"), tenue: TenueRetoucheSchema }).strict(),
    z.object({ op: z.literal("extra"), section: z.string().max(80).optional(), uid: z.string().max(12).optional(), construction: z.string().max(40).optional() }).strict().refine((o) => !!o.section !== !!o.uid, "section (à poser) ou uid (à retirer)"),
    z.object({ op: z.literal("remove"), uid: z.string().max(12) }).strict(),
    z.object({ op: z.literal("move"), uid: z.string().max(12), page: z.string().max(40).optional(), at: z.number().int().min(0).max(30) }).strict(),
    z.object({ op: z.literal("replace"), uid: z.string().max(12), section: z.string().max(80), construction: z.string().max(40).optional() }).strict(),
    z.object({ op: z.literal("shell"), slot: z.enum(["header", "footer", "search"]), section: z.string().max(80).nullable(), construction: z.string().max(40).optional() }).strict(),
    z.object({ op: z.literal("page_shell"), page: z.string().max(40), slot: z.enum(["header", "footer"]), section: z.string().max(80).nullable(), construction: z.string().max(40).optional() }).strict(),
    z.object({ op: z.literal("page"), key: z.string().regex(/^[a-z0-9-]{1,40}$/), label: z.string().min(1).max(40), at: z.number().int().min(0).max(12).optional() }).strict(),
    z.object({ op: z.literal("drop_page"), key: z.string().max(40) }).strict(),
    z.object({ op: z.literal("rename_page"), key: z.string().max(40), label: z.string().min(1).max(40) }).strict(),
    z.object({ op: z.literal("layout"), uid: z.string().max(12), flip: z.boolean().optional(), align: z.enum(["left", "center"]).optional(), frame: z.enum(["frame", "full"]).optional(), bg: z.enum(["light", "soft", "dark"]).optional() }).strict(),
    z.object({ op: z.literal("settings"),
      buy: z.object(Object.fromEntries(Object.keys(BUY_OPTIONS).map((k) => [k, z.boolean().optional()])) as Record<keyof typeof BUY_OPTIONS, z.ZodOptional<z.ZodBoolean>>).strict().optional(),
      header: z.object({ search: z.boolean().optional(), account: z.boolean().optional(), cart: z.boolean().optional() }).strict().optional(),
      cart: z.enum(["page", "drawer"]).optional() }).strict(),
  ])).min(1).max(20) }).strict(),
  run: (ctx, a) => {
    const p = project(ctx), t = siteDuClient(p.id);
    if (!t) return { ok: false, summary: L("Aucun site encore : il faut d'abord le dessiner, puis le construire (site.dessiner).", "No custom theme yet.") };
    try {
      const ops = a.ops.map((o) => ("section" in o && o.section ? { ...o, section: ref(o.section) } : o.op === "tenue" ? { ...o, tenue: { ...DEFAULT_TENUE, ...(t.tenue ?? {}), ...o.tenue } } : o)) as StructureOp[];
      const dessiner = aDessinerPlutot(t, ops);
      if (dessiner) return { ok: false, internal: true, summary: `Rien n'est changé. Son site est dessiné pour lui : ${dessiner} ne vient pas d'une bibliothèque, elle se dessine dans l'allure de son site (site.dessiner avec ajout : quoi, et page pour une partie). Ici se posent seulement les pièces qui fonctionnent (acheter, réserver, écrire, ses avis, sa carte). Un mot, une question ou un bouton de plus dans une partie qui existe : custom.edit, gratuit.` };
      const gestes = [...new Set(a.ops.map((o) => GESTE_EN_CLAIR[o.op]))];
      return saved(ctx, applyStructure(t, ops), `modifié (${a.ops.map((o) => o.op).join(", ")})`, { retouche: true, dit: { quoi: `Ton site a changé : ${gestes.join(", ")}`, detail: gestes.join(", ") } });
    } catch (e) { return { ok: false, summary: (e as Error).message, internal: true }; }
  },
};

/** Contenu permis dans une section retouchée : aucun script ni ressource extérieure (lot 9 : aucun script dans les sections d'un projet). */
/**
 * HTML d'une section refusé s'il pourrait exécuter du code ou sortir de la section. Contrôlé sur le HTML FINAL (deux
 * remplacements pouvaient reformer « <script> » ensemble ; « <svg/onload=… » passait : audit du 10 novembre 2026).
 * Commun à custom.edit et à l'écriture du montage (applyWrite).
 */
export function assertSafeHtml(html: string): void {
  if (/<\s*(script|iframe|frame|object|embed|link|meta|base|style|form)\b/i.test(html)) throw new Error("balise refusée dans la section (script, cadre, feuille ou formulaire) : le style passe par css");
  if (/[\s/"']on[a-z]+\s*=/i.test(html.replace(/onclick="return false"/g, ""))) throw new Error("attribut d'événement refusé (onclick…) dans la section");
  if (/(?:href|src|action|formaction|xlink:href)\s*=\s*["']?\s*(?:javascript:|vbscript:|data:text)/i.test(html)) throw new Error("lien refusé (javascript:) dans la section");
}
const PATH = /^[a-z0-9]+:nth-child\(\d{1,3}\)(?: > [a-z0-9]+:nth-child\(\d{1,3}\)){0,24}$/;

type EditArgs = { uid: string; edits?: { find: string; replace: string }[]; css?: string; hide?: string[]; show?: string[]; image?: { find: string; assetId: string }; clientTexts?: boolean };
const editTool: AgentTool<EditArgs> = {
  name: "custom.edit", module: "site", kind: "write", needsProject: true,
  description: "Étape 6 gratuite. Sur demande, lis custom.section, modifie uniquement cette section. edits remplace chaque extrait HTML exact et unique (texte, ordre, ajout, retrait). Mots du client à la lettre. Aucun texte modèle, avis, chiffre, délai ou certificat inventé, indique [À compléter]. css limité à :scope, hide/show par sélecteur. Aucun script ni lien externe. image.find est la photo actuelle, assetId provient de ses Fichiers ou de custom.images/photosDejaCreees. S’il en manque une, propose en une question une photo existante identifiée (gratuite) ou custom.photo (annonce le prix). clientTexts:true si tous les textes sont les siens.",
  args: z.object({
    uid: z.string().regex(/^s[0-9a-f]{8}$/),
    edits: z.array(z.object({ find: z.string().min(1).max(8000), replace: z.string().max(16000) }).strict()).max(40).optional(),
    css: z.string().max(12000).optional(), hide: z.array(z.string().max(400)).max(10).optional(), show: z.array(z.string().max(400)).max(10).optional(),
    image: z.object({ find: z.string().min(3).max(300), assetId: z.string().max(60) }).strict().optional(), clientTexts: z.boolean().optional(),
  }).strict(),
  run: (ctx, a) => {
    const p = project(ctx), t = siteDuClient(p.id);
    if (!t) return { ok: false, summary: L("Aucun site encore : il faut d'abord le dessiner, puis le construire (site.dessiner).", "No custom theme yet.") };
    const next: CustomTheme = JSON.parse(JSON.stringify(t));
    const x = findSection(next, a.uid);
    if (!x) return { ok: false, summary: L(`Section ${a.uid} introuvable.`, "Section not found."), internal: true };
    try {
      let html = sectionHtml(x.s);
      a = sansNomDExemple(html).rendre(a);
      const done: string[] = [];
      for (const e of a.edits ?? []) {
        assertSafeHtml(e.replace);
        // Texte vu à l'écran (apostrophe typographique, espace insécable, & encodé) : retrouvé dans le HTML s'il n'y est pas tel quel.
        const souple = html.includes(e.find) ? null : remplacerLePassage(html, e.find, e.replace, { unique: true });
        html = souple ?? replaceOnce(html, e.find, e.replace);
        done.push(`« ${e.find.replace(/<[^>]+>/g, "").slice(0, 40)} » → « ${e.replace.replace(/<[^>]+>/g, "").slice(0, 40)} »`);
      }
      if (a.image) {
        const asset = getAsset(a.image.assetId);
        if (!asset || asset.project_id !== p.id || asset.deleted_at || asset.kind !== "image") throw new Error("image introuvable dans les Fichiers de ce projet");
        const file = a.image.find.replace(/^.*\//, "");
        // Photo déjà posée (adresse complète /api/files/…) : remplacée telle quelle, jamais coupée au milieu de l'adresse.
        const m = a.image.find.includes("/") && html.includes(a.image.find) ? [a.image.find] : html.match(new RegExp(`(?:photos/)?${file.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
        if (!m) throw new Error(`photo « ${a.image.find} » absente du HTML de la section (photo posée par un script : modifie la donnée du script avec edits)`);
        html = html.split(m[0]).join(assetUrl({ id: asset.id }));
        done.push(`photo remplacée par ${asset.name}`);
      }
      if (html !== sectionHtml(x.s)) { if (riskCount(html) > riskCount(sectionHtml(x.s))) throw new Error("modification refusée : elle ajouterait du code à la section (script, attribut d'événement ou lien javascript:)"); x.s.html = html; }
      let css = x.s.css ?? "";
      for (const h of a.hide ?? []) { if (!PATH.test(h)) throw new Error(`adresse d'élément invalide : ${h}`); css += `\n[data-ct="${a.uid}"] > ${h}{display:none!important}`; done.push(`élément masqué (${h})`); }
      for (const h of a.show ?? []) { const rule = `[data-ct="${a.uid}"] > ${h}{display:none!important}`; if (!css.includes(rule)) throw new Error(`élément ${h} n'est pas masqué`); css = css.split(rule).join("").replace(/\n{2,}/g, "\n"); done.push(`élément réaffiché (${h})`); }
      if (a.css) { css += "\n" + scopedCss(a.uid, a.css); done.push("mise en forme de la section"); }
      if (css.trim() !== (x.s.css ?? "").trim()) x.s.css = css.trim() || undefined;
      if (a.clientTexts !== undefined) x.s.clientTexts = a.clientTexts;
      if (!done.length && a.clientTexts === undefined) return { ok: false, summary: L("Aucune modification demandée.", "Nothing to change."), internal: true };
      return saved(ctx, next, `: section « ${titreDe(x.s)} » (${x.place}) modifiée — ${done.join(" ; ") || "textes marqués comme ceux du client"}`, { retouche: true, dit: { quoi: `Ton site a changé, ${ouSurLeSite(t, x)}`, detail: done.join(" ; ") || "ces textes sont les tiens" } });
    } catch (e) { return { ok: false, summary: L(`Rien n'est modifié : ${(e as Error).message}.`, "Nothing changed."), hint: "Relis la section (custom.section) et recopie le passage exact ; ne dis pas au client que c'est fait." }; }
  },
};

const RATIO = z.enum(["1:1", "4:5", "2:3", "16:9", "9:16"]);
type PhotoArgs = { uid: string; find: string; description: string; ratio: z.infer<typeof RATIO>; product?: boolean; background?: string };
export const photoUnit = () => { try { return photoRequestMaxMicro(mockupImageRoute(), { prompt: "x".repeat(PUBLICATION_PROMPT_MAX_BYTES), references: 2, aspect: "2:3", quality: "high" }); } catch { return null; } };
export const customPhotoDeps: { make?: (prompt: string, refs: { product: Buffer | null }, aspect: string) => Promise<Buffer>; unit?: () => number | null } = {};
/** Ce qui empêche de créer cette photo : vérifié avant la carte d'accord (nouveau cerveau), et encore avant de créer. */
export function refusDeLaPhoto(ctx: ToolContext, a: { uid: string; find: string }): ToolResult | null {
  const p = project(ctx), t = siteDuClient(p.id), x = t ? findSection(t, a.uid) : null;
  if (!t || !x) return { ok: false, summary: L(`Section ${a.uid} introuvable.`, "Section not found."), internal: true };
  const file = sansNomDExemple(sectionHtml(x.s)).rendre(a.find).replace(/^.*\//, "");
  if (!sectionHtml(x.s).includes(file)) return { ok: false, summary: L(`Photo « ${a.find} » absente de la section : rien n'est créé ni payé.`, "Photo not in section."), internal: true };
  const authentic = authenticSection(x.s.id, p.business === "services" ? "services" : "products");
  if (authentic) return { ok: false, summary: L(`Cette photo montre ${authentic} : je ne peux pas l'inventer. Seule ta vraie photo va là (envoie-la avec le trombone 📎) ; rien n'est créé ni payé.`, "This photo cannot be invented."), hint: "Dis-le au client ; quand il envoie sa photo, pose-la avec custom.edit (image : { find, assetId })." };
  const fam = loadFamilyChoice(p.id);
  if (fam && fam.family !== t.family) return { ok: false, summary: L("Le thème monté n'est pas de la famille choisie par le client : rien n'est créé ni payé. Il faut d'abord concevoir un thème dans sa famille.", "Theme family differs from the client's choice.") };
  return null;
}

const photoTool: AgentTool<PhotoArgs> = {
  name: "custom.photo", module: "site", kind: "generate", needsProject: true,
  description: "Étape 6 PAYANTE. Annonce le prix et attends l’accord écrit. Remplace l’exemple find du HTML par une photo conforme à sa marque et à la charte de sa famille. Décris cadrage, ratio, fond, surface, lumière, espaces libres, nombre exact d’objets, places, formes, matières et couleurs. Aucun texte, logo ou personne sans autorisation. Produit visible, product:true avec vraie photo, jamais d’emballage générique vide. background uni seulement pour produit isolé sur aplat. Ouverture et ambiance en scène pleine, émotion de l’angle. Si exemple détouré, sujet entier sans décor sur uni puis détourage gratuit du Studio. Contrôle avant présentation.",
  args: z.object({ uid: z.string().regex(/^s[0-9a-f]{8}$/), find: z.string().min(3).max(300), description: z.string().min(40).max(3000), ratio: RATIO, product: z.boolean().optional(), background: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional() }).strict(),
  estimate: (ctx) => {
    const u = (customPhotoDeps.unit ?? photoUnit)();
    if (u == null) throw new Error(L("Aucun modèle d'images utilisable pour les photos du site.", "No usable image model."));
    return { maxMicro: u, probableMicro: Math.round(u * 0.8), label: L("une photo de ton site", "one custom theme photo") };
  },
  run: async (ctx, a) => {
    const p = project(ctx), t = siteDuClient(p.id), x = t ? findSection(t, a.uid) : null, refus = refusDeLaPhoto(ctx, a);
    if (refus) return refus;
    if (!t || !x) return { ok: false, summary: L(`Section ${a.uid} introuvable.`, "Section not found."), internal: true };
    a = sansNomDExemple(sectionHtml(x.s)).rendre(a);
    const file = a.find.replace(/^.*\//, "");
    const refs = a.product ? imageReferences(p) : { product: null, logo: null, problem: null };
    const fam = loadFamilyChoice(p.id), people = peopleAllowed(p.id), fu = siteArtUniverse(fam, { people });
    const direction = siteArtDirection(p, fu, (() => { try { return journeyOf(ctx.conversationId); } catch { return null; } })());
    const place = textPlacementLine(sectionHtml(x.s), a.find, libSection(x.s.id)?.does ?? "", x.s.construction);
    // Photo d'exemple détourée (ouverture Moderne) : créée sur fond uni, puis détourée par le Studio (gratuit).
    const cut = isCutoutPhoto(a.find);
    const prompt = codePhotoPrompt({ id: `ct-${a.uid}`, description: [a.description, place].filter(Boolean).join("\n"), ratio: a.ratio, background: cut ? FOND_A_DETOURER : a.background ?? null, product: !!a.product }, { name: p.brand?.name ?? p.name, logo: false, product: !!(a.product && refs.product), direction, people: !!fu && people });
    const jobId = getRun(ctx.runId)?.job_id ?? null;
    const usageKey = `syna:${ctx.runId}:custom-photo:${a.uid}:${file}`;
    let data: Buffer;
    try {
      data = customPhotoDeps.make ? await customPhotoDeps.make(prompt, { product: refs.product }, a.ratio)
        : await withQuotedImageRoute(mockupImageRoute(), () => aiSiteImageHd({ userId: ctx.user.id, projectId: p.id, jobId, usageKey }, { prompt, product: a.product ? refs.product : null, aspect: hdAspect(a.ratio) }));
    } catch (e) { return { ok: false, summary: L(`Photo non créée : ${causePourLeClient(e).slice(0, 200)}.`, "Photo not created."), hint: "Dis-le au client avec le coût réel ; ne relance rien sans son accord écrit (jamais après une erreur 5xx)." }; }
    let cutProblem: string | undefined;
    if (cut) { const done = await cutoutPhoto(data); data = done.data; cutProblem = done.problem; }
    const asset = await saveAsset({ projectId: p.id, userId: ctx.user.id, data, name: sitePhotoName(x.page?.label ?? x.place, a.description), mime: "image/png", role: "site", origin: "generated", meta: { synaPhoto: { description: a.description, ratio: a.ratio, page: x.place, direction: "custom", background: a.background ?? null, product: !!a.product } } });
    const res = editTool.run(ctx, { uid: a.uid, image: { find: a.find, assetId: asset.id } }) as Awaited<ReturnType<typeof editTool.run>>;
    const spent = all<{ c: number | null }>("SELECT SUM(cost) c FROM ai_calls WHERE project_id=? AND usage_key LIKE ?", p.id, `${usageKey}%`)[0]?.c ?? 0;
    const spentText = budgetPctTu(ctx.user.id, spent, p.id);
    return {
      ...res,
      summary: L(`Photo créée${cut ? (cutProblem ? " (détourage impossible : photo pleine posée)" : " et détourée") : ""} et posée dans la section (${res.ok ? "enregistré" : "NON posée : " + res.summary}). Coût réel : ${spentText}.`, "Photo created."),
      hint: "La photo t'est jointe à ta prochaine réponse : vérifie-la toi-même (sujet entier, rien de coupé, aucun texte ni logo, fidèle au produit) et dis honnêtement au client si elle est réussie ou ratée.",
      data: { ...(res.data as object), assetId: asset.id, href: assetUrl({ id: asset.id }) },
    };
  },
};

/** Le menu principal, calculé depuis le catalogue et les pages, proposé au client puis corrigé par lui. */
const menuItem = z.object({ label: z.string().min(1).max(40), to: z.string().min(1).max(80) }).strict();
const menuTool: AgentTool<{ menu?: MenuItem[]; remove?: boolean }> = {
  name: "custom.menu", module: "site", kind: "write", needsProject: true,
  description: "Étape 6 gratuite. Sans argument, calcule et enregistre le menu depuis pages et catalogue, du menu simple au grand menu par famille. Présente-le, demande noms, ordre et retraits. menu applique ses corrections, to désigne une page ou shop:Famille. Signale les liens absents retirés. remove:true rétablit le menu de l’en-tête. Le client décide.",
  args: z.object({ menu: z.array(menuItem.extend({ grand: z.boolean().optional(), children: z.array(menuItem.extend({ items: z.array(menuItem).max(8).optional() }).strict()).max(14).optional() }).strict()).min(1).max(9).optional(), remove: z.boolean().optional() }).strict(),
  run: (ctx, a) => {
    const p = project(ctx), t = siteDuClient(p.id);
    if (!t) return { ok: false, summary: L("Aucun site encore : il faut d'abord le dessiner, puis le construire (site.dessiner).", "No custom theme yet.") };
    if (!isTenueSection(t.header ? libSection(t.header.id) : null)) return { ok: false, summary: L("Le menu calculé demande l'en-tête à la tenue de la marque : ce thème en a un autre, son menu se change en désignant ses liens.", "Computed menu needs the brand header."), internal: true };
    if (a.remove) return saved(ctx, applyStructure(t, [{ op: "menu", menu: null }]), "menu : celui écrit dans l'en-tête", { retouche: true, dit: { quoi: "Le menu de ton site est revenu à celui d'origine" } });
    const wanted = a.menu ?? proposeMenu(t, menuProducts(p.id), p.business === "services" ? "services" : "products");
    const { menu, dropped } = validMenu(t, wanted);
    if (!menu.length) return { ok: false, summary: L("Aucune entrée de menu ne mène à une page du site : rien n'est changé.", "No valid menu entry."), internal: true };
    const out = saved(ctx, applyStructure(t, [{ op: "menu", menu }]), a.menu ? "menu corrigé par le client" : "menu calculé depuis le catalogue", { retouche: true, dit: { quoi: "Le menu de ton site est à jour" } });
    const grand = menu.some((m) => m.grand);
    return { ...out, data: { ...(out as { data?: object }).data, menu, ...(dropped.length ? { retires: dropped } : {}) },
      hint: `${a.menu ? "Dis au client ce qui a changé dans son menu." : `Montre le menu au client en une ligne par entrée (${grand ? "c'est un grand menu : une colonne par famille de produits, avec quelques produits dessous" : "ses sous-menus viennent de ses familles de produits"}), et demande-lui s'il veut renommer, déplacer ou retirer une entrée.`}${dropped.length ? ` Entrées retirées parce qu'elles ne menaient à aucune page : ${dropped.join(", ")}.` : ""} Le menu suit le catalogue : après un ajout de produits ou de familles, recalcule-le (sans argument).` };
  },
};

/** Une fiche par produit : chaque produit du catalogue reçoit sa page, bâtie comme la fiche commune. */
const productPagesTool: AgentTool<Record<string, never>> = {
  name: "custom.products", module: "site", kind: "write", needsProject: true,
  description: "Étape 6 gratuite après montage, pour plusieurs produits. Décline la fiche commune avec mêmes sections, photos, prix, stock et liens propres à chaque produit. Signale la fiche commune au-delà de 12. Textes individuels via custom.build, devis payant incluant ces sections.",
  args: z.object({}).strict(),
  run: (ctx) => {
    const p = project(ctx), t = loadCustomTheme(p.id);
    if (!t) return { ok: false, summary: L("Aucun site encore : il faut d'abord le dessiner, puis le construire (site.dessiner).", "No custom theme yet.") };
    const products = (() => { try { return listProducts(p.id); } catch { return []; } })();
    if (products.length < 2) return { ok: false, summary: L("Un seul produit au catalogue : la fiche produit du site est déjà la sienne.", "Single product: nothing to do."), internal: true };
    if (siteEstDessine(t)) {
      const suivies = suivreSonCatalogue(p.id, t).pages.filter((pg) => pg.suit && pg.product);
      return { ok: true, summary: L("Chaque produit de ton catalogue a déjà sa fiche sur ton site.", "Every product in your catalogue already has its page."), data: { fichesEcrites: t.pages.filter((pg) => pg.product).map((pg) => pg.label), fichesSimples: suivies.slice(0, 40).map((pg) => ({ cle: pg.key, produit: pg.label })) },
        hint: suivies.length ? "Les fiches simples se font toutes seules : photos, prix, description, et les parties vraies pour toute la marque. Pour qu'un produit ait une fiche écrite pour lui, dans la mise en page de sa fiche dessinée : site.dessiner avec fiches (son nom) ; la carte dit le prix." : "Rien à faire : un produit ajouté plus tard aura la sienne tout de suite." };
    }
    try {
      const next = applyStructure(t, [{ op: "product_pages", products: products.map((x) => ({ handle: x.handle, title: x.data.title })) }]);
      const added = next.pages.filter((pg) => pg.product && !t.pages.some((o) => o.key === pg.key));
      if (!added.length) return { ok: true, summary: L("Chaque produit a déjà sa fiche.", "Every product already has its page."), data: { fiches: next.pages.filter((pg) => pg.product).map((pg) => pg.label) } };
      const out = saved(ctx, next, `une fiche par produit : ${added.length} fiche(s) ajoutée(s)`);
      const toWrite = added.reduce((n, pg) => n + pg.sections.length, 0), beyond = Math.max(0, products.length - MAX_PRODUCT_PAGES);
      return { ...out, data: { ...(out as { data?: object }).data, fichesAjoutees: added.map((pg) => pg.label), sectionsAEcrire: toWrite, ...(beyond ? { produitsSurLaFicheCommune: beyond } : {}) },
        hint: `Dis au client que chaque produit a maintenant sa fiche (${added.map((pg) => pg.label).join(", ")}), avec ses photos et son prix, et que leurs textes sont encore ceux de l'exemple : propose de les écrire avec custom.build (payant : donne le devis d'abord, ${toWrite} sections).${beyond ? ` ${beyond} produit(s) gardent la fiche commune (au-delà de ${MAX_PRODUCT_PAGES}) : dis-le-lui.` : ""} Puis custom.menu pour recalculer le menu.` };
    } catch (e) { return { ok: false, summary: (e as Error).message, internal: true }; }
  },
};

const undoTool: AgentTool<Record<string, never>> = {
  name: "custom.undo", module: "site", kind: "write", needsProject: true,
  description: "Étape 6 (gratuit) : annule la DERNIÈRE modification du thème sur mesure (le client n'aime pas le changement) ; plusieurs appels remontent plusieurs modifications.",
  args: z.object({}).strict(),
  run: (ctx) => {
    const p = project(ctx), avant = loadCustomTheme(p.id), back = undoCustomTheme(p.id);
    if (!back) return { ok: false, summary: L("Aucune modification à annuler.", "Nothing to undo.") };
    versionDefaite(p.id, avant, back);
    return { ok: true, summary: L(`Dernière modification annulée (ton site est revenu à la version d'avant).`, "Last change undone."), data: { customTheme: carteDuFil(p.id, back) }, changes: [{ module: "site", object: "thème sur mesure", summary: L("modification annulée", "undone"), after: { rev: back.rev }, verified: true }] };
  },
};

const versionTool: AgentTool<{ version: "A" | "B" | "C" }> = {
  name: "site.version", module: "site", kind: "write", needsProject: true, natif: true,
  description: "Garde une des trois versions de son site (A l'originale, B épurée, C contrastée), quand il dit laquelle. Gratuit ; il peut en changer tant qu'il n'a pas validé.",
  args: z.object({ version: z.enum(["A", "B", "C"]) }).strict(),
  run: (ctx, a) => {
    const p = project(ctx), t = leSiteAJour(p.id), j = journeyOf(ctx.conversationId);
    if (!t) return { ok: false, internal: true, summary: "Son site n'est pas encore construit : site.dessiner." };
    if (pendingJob(p.id, CUSTOM_BRAND_JOB) || siteSeFait(p.id)) return { ok: false, internal: true, summary: "Son site est en train de se faire : attends la fin, puis enregistre son choix." };
    if (j.delivery || t.chosen) return { ok: false, internal: true, summary: "Son site est déjà validé. Pour en changer l'allure, retouche-le (custom.edit, custom.structure) ; son accord d'abord s'il est en ligne." };
    if (!j.site?.comparaison || (!j.site.choix && !compatible(t))) return { ok: false, internal: true, summary: "Ce site n'a pas trois versions à comparer. Change son allure avec custom.edit ou custom.structure." };
    if (j.site.choix === a.version) return { ok: true, summary: `C'est déjà la version ${a.version} qui est gardée.`, data: { version: a.version } };
    const change = !!j.site.choix, next = retenirLaVersion(ctx.conversationId, p.id, a.version);
    return {
      ok: true, summary: L(`La version ${a.version} de ton site est gardée. Rien n'est en ligne.`, `Version ${a.version} kept. Nothing is live.`),
      data: { version: a.version, customTheme: carteDuFil(p.id, next) },
      hint: `${change ? "Ses textes, ses photos et les parties ajoutées depuis sont restés ; seule la mise en page change. " : ""}Dis-lui en une phrase que c'est noté, puis ce qui reste à régler sur son site, ou demande-lui s'il valide.`,
    };
  },
};

const chooseTool: AgentTool<{ sansLesManques?: boolean }> = {
  name: "custom.choose", module: "site", kind: "write", needsProject: true,
  description: "Étape 6 (gratuit) : enregistre que le client CHOISIT ce thème sur mesure (seulement s'il le dit ; jamais à sa place). Refusé tant qu'un point bloquant reste. sansLesManques:true, avec son accord, retire les lignes « À compléter » qu'il ne peut pas donner.",
  args: z.object({ sansLesManques: z.boolean().optional() }).strict(),
  preview: () => "Ton site, validé par toi.",
  run: async (ctx, a) => {
    const p = project(ctx), t = leSiteAJour(p.id);
    if (!t) return { ok: false, summary: L("Aucun site encore : il faut d'abord le dessiner, puis le construire (site.dessiner).", "No custom theme yet.") };
    const journey = journeyOf(ctx.conversationId);
    if (journey.delivery && t.chosen) {
      const d = journey.delivery;
      return { ok: true, summary: p.business === "services" ? L("Ton site est déjà validé.", "Your site is already approved.") : L("Ton site est déjà validé, prêt à partir dans ta boutique.", "Your site is already approved, ready for your store."),
        data: { pret: true, versionId: d.versionId, sorted: d.sorted,
          export: `/api/projects/${p.id}/theme/export?version=du-jour&platform=shopify` } };
    }
    if (!journey.outside && journey.steps[6]?.status==="review" && journey.site?.comparaison && !journey.site.choix)
      return {ok:false, internal:true, summary:L("Pas encore validé : il n'a pas dit laquelle des trois versions de son site il garde.", "Not approved yet: the client has not picked one of the three versions."), hint:"S'il a déjà retouché son site, ou parle de celui qu'il voit dans son onglet, c'est l'originale : site.version avec A, puis valide dans la foulée. Sinon demande-lui simplement laquelle il garde, A, B ou C."};
    // Décision du propriétaire du 10 novembre 2026 : aucune image ne reste vide ni avec la photo de démonstration.
    const left = photoSlots(t, photoSite(ctx)).filter((x) => x.kind !== "produit");
    if (left.length) return { ok: false, internal: true, summary: `Pas encore validé : il manque ${left.length} photo${left.length > 1 ? "s" : ""} d'exemple à remplacer sur son site (${[...new Set(left.map((x) => `${x.place} › ${x.section}`))].join(" ; ")}).`,
      data: { photos: left.slice(0, 12).map((x) => ({ uid: x.uid, find: sansNomDExemple(`photos/${x.file}`).texte, partie: x.section, page: x.place })) },
      hint: "Un cadre vide tient sa place pour l'instant. Propose-lui, simplement : une photo créée pour cet endroit (custom.photo avec cet uid et ce find, sa carte donne le prix), une photo à lui, ou retirer cette partie (custom.structure, gratuit)." };
    // Un site refait après la livraison se valide comme la première fois, et prend sa place.
    if (journey.siteFirst && (!journey.delivery || (!t.chosen && journey.steps[6]?.status === "review"))) {
      if (journey.siteReviewPending || !journey.site || journey.steps[6]?.status !== "review") {
        return { ok: false, summary: journey.siteReviewPending || L("La vérification du site doit être terminée avant le choix.", "Finish reviewing this site before approval.") };
      }
      const blocked = deliveryBlocker(journey.site.report);
      if (blocked) return { ok: false, summary: blocked };
      // Le thème validé, le classement et la fin du parcours forment un seul engagement local.
      // Aucun envoi vers une boutique, aucune génération, aucun passage en ligne.
      try {
        const livre = tx(() => {
          if (loadCustomTheme(p.id)?.rev !== t.rev) throw new Error(L("Cette version a changé. Relis le site.", "This version has changed. Review the site."));
          const selected = saved(ctx, { ...t, chosen: true }, "choisi par le client", { strict: true });
          if (!selected.ok) throw new Error(selected.summary);
          // Le même geste que « ce site est prêt » dans l'onglet : la version préparée est celle qui partira en ligne ou en boutique.
          const ins = preparerLaMiseEnLigne(p.id, loadCustomTheme(p.id)!.rev, { sansLesManques: a.sansLesManques });
          if (!ins.ok) throw new PasEncorePret(ins.bloquants);
          const d = recordDelivery(ctx.conversationId, p.id, ctx.user.id, ins.versionId, ctx.runId);
          return { ...selected,
            summary: p.business === "services" ? L("Ton site est validé, et tes fichiers sont rangés. Personne ne le voit encore : il part en ligne quand tu le décides.", "Your site is approved and your files are sorted. Nobody sees it yet: it goes online when you decide.")
              : L("Ton site est validé, prêt à partir dans ta boutique, et tes fichiers sont rangés. Personne ne le voit encore : il part quand tu le décides.", "Your site is approved, ready for your store, and your files are sorted. Nobody sees it yet: it goes out when you decide."),
            data: { ...selected.data, pret: true, versionId: d.versionId, sorted: d.sorted, aSavoir: ins.aSavoir,
              export: `/api/projects/${p.id}/theme/export?version=du-jour&platform=shopify` },
            hint: p.business === "services" ? "La création est finie. Propose-lui la mise en ligne, que le Studio fait lui-même (site.enligne : voir dit s'il manque quelque chose, publier demande son accord). Ne parle ni de thème, ni de fichier à télécharger."
              : "La création est finie. Propose-lui la suite : installer son site dans sa boutique Shopify, avec toi, geste par geste (custom.install lui donne le fichier) ; s'il n'a pas encore de boutique, préparer déjà ses premières publications. Dis-lui aussi les notes utiles. Rien ne part tout seul." };
        });
        // Son geste suivant est la mise en ligne : ses outils arrivent avec la validation. (Chargé ici : ces gestes lisent tous les outils, dont celui-ci.)
        const { gestesQuiSuivent } = await import("../cerveau/gestes");
        return { ...livre, ...gestesQuiSuivent(ctx, p.business === "services" ? ["site.enligne"] : ["custom.install", "shop.discounts_check"]) };
      } catch (e) {
        // Ce qui reste se règle tout de suite, gratuitement, dans la conversation : la liste entière, et comment.
        if (e instanceof PasEncorePret) return { ok: false, internal: true, summary: `Pas encore validé : ${e.reste.length} point${e.reste.length > 1 ? "s" : ""} à régler d'abord sur son site. Rien n'est perdu.`, data: { aRegler: e.reste.slice(0, 30) }, hint: A_REGLER_AVANT,
          // Sa fiche d'entreprise se remplit d'un geste, et ses mentions suivent partout : ce geste arrive avec la liste.
          ...(e.reste.some((l) => /informations? légales?|mentions? légales?|SIRET|médiateur/i.test(l)) ? (await import("../cerveau/gestes")).gestesQuiSuivent(ctx, ["activity.company"]) : {}) };
        return { ok: false, internal: true, summary: L("Le site reste en brouillon. ", "Site kept as draft. ") + (e as Error).message.slice(0, 900), hint: A_REGLER_AVANT };
      }
    }
    const r = saved(ctx, { ...t, chosen: true }, "choisi par le client", { strict: true });
    // Essai réel du 9 novembre : le choix ne fermait pas l'étape 6 dans le parcours.
    // Audit du 10 novembre : l'étape 7 renvoyait ensuite vers les anciennes maquettes. Elle devient la mise en boutique du
    // thème sur mesure (pas encore disponible) ; l'étape 8 (un thème du Studio) est sans objet.
    if (r.ok) { try { updateJourneyConv(ctx.conversationId, (x) => { setJourneyStep(x, 6, "done", L("site validé par le client", "site approved")); x.customChosenAt = Date.now(); setJourneyStep(x, 8, "skipped", L("Thème sur mesure choisi : pas de thème du Studio à monter.", "Custom theme chosen.")); }); } catch { /* fil sans parcours */ } }
    const sample = t.pages.flatMap((pg) => pg.sections).some((s) => !s.clientTexts);
    // Lot 4 : le site validé devient la version active du moteur des thèmes (celle que le Studio met en ligne ou envoie
    // en boutique), si rien d'inventé ni d'exemple n'y reste ; sinon la liste de ce qui manque est rendue.
    let ready: { pret: boolean; aCompleter: string[] } | null = null;
    if (r.ok) { try { const ins = installCustomTheme(p.id, { activate: true }); ready = ins.ok ? { pret: true, aCompleter: [] } : { pret: false, aCompleter: ins.blocking.slice(0, 30) }; } catch (e) { ready = { pret: false, aCompleter: [(e as Error).message.slice(0, 200)] }; } }
    return { ...r, ...(ready ? { data: { ...(r as { data?: object }).data, ...ready } } : {}), hint: `${sample ? "Des textes ou photos d'exemple restent : dis-le au client et propose de les remplacer. " : ""}${ready?.pret ? "Son site est validé et prêt pour la suite (la mise en ligne). Ne dis pas qu'il est en ligne." : ready ? "Son site est validé, mais il reste des informations à compléter avant la mise en ligne (aCompleter) : demande-les-lui, une à la fois, et pose-les avec custom.edit ; n'invente rien." : ""}` };
  },
};

/** Ce qui reste à régler sur le site avant de le valider : la liste, page par page. */
class PasEncorePret extends Error { constructor(readonly reste: string[]) { super(reste.slice(0, 4).join(" · ")); } }
const A_REGLER_AVANT = "Dis-lui simplement ce qui manque, en une fois : les informations « à compléter » se demandent ensemble. Celles de son entreprise (SIRET, forme, responsable, adresse, médiateur) se notent avec activity.company, qui les écrit partout où elles se lisent, ses factures comprises ; le reste se pose avec custom.edit. Un texte d'exemple ou une photo ratée, c'est ton travail : corrige-le toi-même (custom.edit, gratuit ; custom.photo a sa carte). Une page ou une partie qui manque se remet avec custom.structure. S'il ne peut pas donner une information, propose de la retirer de son site : custom.choose avec sansLesManques:true, seulement s'il est d'accord. Jamais un mot technique ni un nom de pièce.";

/** Étape 7 : le thème sur mesure choisi devient un thème prêt pour la boutique du client. */
const installTool: AgentTool<{ sansLesManques?: boolean }> = {
  name: "custom.install", module: "site", kind: "write", needsProject: true,
  description: "Étape 7 gratuite après custom.choose. Prépare le thème Shopify téléchargeable, pages et fiches produit fonctionnelles, catalogue réel, panier, recherche, liens et formulaire. Aucun exemple ni fait inventé. Si photos exemples ou [À compléter] bloquent, donne la liste et demande les éléments. sansLesManques:true uniquement avec accord de retrait, signale lignes et sections vides retirées. Boutique inchangée. Donne le lien export, jamais d’annonce de mise en ligne. Le client installe via Shopify › Boutique en ligne › Thèmes › Ajouter un thème › Importer le fichier.",
  args: z.object({ sansLesManques: z.boolean().optional() }).strict(),
  run: (ctx, a) => {
    const p = project(ctx), t = loadCustomTheme(p.id);
    if (!t) return { ok: false, summary: L("Aucun site encore : il faut d'abord le dessiner, puis le construire (site.dessiner).", "No custom theme yet.") };
    const guided = journeyOf(ctx.conversationId);
    if (guided.siteFirst && !guided.delivery) return { ok: false, summary: L("Valide d'abord ton site : il se prépare ensuite pour ta boutique.", "Approve your site first; it is then prepared for your store.") };
    if (!t.chosen) return { ok: false, summary: L("Le client n'a pas encore choisi son thème : la mise en boutique vient après son choix (custom.choose, quand il dit que le thème lui plaît).", "Theme not chosen yet."), hint: "Ne choisis jamais à sa place." };
    // Le même geste que « Ce site me va : le préparer » dans l'onglet : la version prête est celle du jour, partout dans le Studio.
    let r: ReturnType<typeof preparerLaMiseEnLigne>;
    try { r = preparerLaMiseEnLigne(p.id, t.rev, { sansLesManques: a.sansLesManques }); } catch (e) { return { ok: false, summary: (e as Error).message, internal: true }; }
    if (!r.ok) return { ok: false, summary: L(`Mise en boutique pas encore possible : ${r.bloquants.length} point(s) à régler d'abord. Rien n'est créé.`, "Not ready for the store yet."), data: { aRegler: r.bloquants, aSavoir: r.aSavoir },
      hint: "Donne au client la liste (aRegler), page par page, en mots simples. Pour chaque information « à compléter », demande-la-lui et pose-la avec custom.edit ; une photo d'exemple se remplace (custom.build ou ses images). S'il préfère retirer du site ce qu'il ne peut pas donner, relance avec sansLesManques:true, seulement avec son accord écrit. N'invente jamais une information pour débloquer." };
    try { updateJourneyConv(ctx.conversationId, (x) => { setJourneyStep(x, 7, "done", L("site prêt pour la boutique", "site ready for the store")); }); } catch { /* fil sans parcours */ }
    return { ok: true, summary: L(`Ton site est prêt pour ta boutique (version ${r.numero}).`, "Your site is ready for the store."),
      data: { version: r.numero, versionId: r.versionId, export: `/api/projects/${p.id}/theme/export?version=${r.versionId}&platform=shopify`, aSavoir: r.aSavoir },
      hint: `Dis au client que son thème est prêt à être installé, donne-lui le lien de téléchargement (export) et le chemin dans Shopify : Boutique en ligne › Thèmes › Ajouter un thème › Importer le fichier. Dis-lui aussi, simplement, chaque point de « aSavoir » (ce qui a été retiré, ce que Shopify tient lui-même : le compte client, la fenêtre des cookies). Ses produits partent par l'onglet Catalogue (envoi vers Shopify). Ne dis jamais que sa boutique est en ligne ni que tu l'as publiée.`,
      changes: [{ module: "site", object: L("site", "site"), summary: L("prêt pour la boutique", "ready for the store"), after: { version: r.numero }, verified: true }] };
  },
};

export const customThemeTools: AgentTool[] = [sectionsTool, imagesTool, buildTool, designTool, conceptsTool, conceptTool, composeTool, showTool, readTool, structureTool, menuTool, productPagesTool, editTool, photoTool, undoTool, versionTool, chooseTool, installTool];
