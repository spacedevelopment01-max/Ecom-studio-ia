/** Modèle de données d'un projet (une boutique) : produit, marque, stratégie. */
import type { BrandPalette, DirectionId } from "./theme/directions";

export const SECTORS = [
  { id: "beaute", label: "Beauté & cosmétique", labelEn: "Beauty & cosmetics", kind: "products" },
  { id: "mode", label: "Mode & accessoires", labelEn: "Fashion & accessories", kind: "products" },
  { id: "bijoux", label: "Bijoux & montres", labelEn: "Jewelry & watches", kind: "products" },
  { id: "maison", label: "Maison & décoration", labelEn: "Home & decor", kind: "products" },
  { id: "hightech", label: "High-tech & gadgets", labelEn: "Tech & gadgets", kind: "products" },
  { id: "sport", label: "Sport & plein air", labelEn: "Sports & outdoors", kind: "products" },
  { id: "alimentation", label: "Alimentation & boissons", labelEn: "Food & drinks", kind: "products" },
  { id: "enfants", label: "Bébé & enfants", labelEn: "Baby & kids", kind: "products" },
  { id: "animaux", label: "Animaux", labelEn: "Pets", kind: "products" },
  { id: "artisanat", label: "Artisanat & papeterie", labelEn: "Crafts & stationery", kind: "products" },
  // Entreprises de services (project.business === "services").
  { id: "batiment", label: "Artisan & bâtiment", labelEn: "Trades & home improvement", kind: "services" },
  { id: "bienetre", label: "Beauté & bien-être (salon, institut)", labelEn: "Beauty & wellness (salon, spa)", kind: "services" },
  { id: "sante", label: "Santé & paramédical", labelEn: "Health & allied health", kind: "services" },
  { id: "coaching", label: "Sport & coaching", labelEn: "Fitness & coaching", kind: "services" },
  { id: "conseil", label: "Conseil, juridique & comptable", labelEn: "Consulting, legal & accounting", kind: "services" },
  { id: "restauration", label: "Restauration & traiteur", labelEn: "Restaurants & catering", kind: "services" },
  { id: "immobilier", label: "Immobilier", labelEn: "Real estate", kind: "services" },
  { id: "formation", label: "Formation & enseignement", labelEn: "Training & tutoring", kind: "services" },
  { id: "evenementiel", label: "Événementiel & photographie", labelEn: "Events & photography", kind: "services" },
  { id: "domicile", label: "Services à la personne", labelEn: "Home & personal care services", kind: "services" },
  { id: "agence", label: "Agence & services numériques", labelEn: "Agencies & digital services", kind: "services" },
] as const;
export type SectorId = (typeof SECTORS)[number]["id"];
/** Secteurs d'une boutique de produits / d'une entreprise de services. */
export type ProductSectorId = Extract<(typeof SECTORS)[number], { kind: "products" }>["id"];
export type ServiceSectorId = Extract<(typeof SECTORS)[number], { kind: "services" }>["id"];
export const SECTOR_IDS = SECTORS.map((s) => s.id) as [SectorId, ...SectorId[]];
export const PRODUCT_SECTOR_IDS = SECTORS.filter((s) => s.kind === "products").map((s) => s.id) as ProductSectorId[];
export const SERVICE_SECTOR_IDS = SECTORS.filter((s) => s.kind === "services").map((s) => s.id) as ServiceSectorId[];
/** Le secteur est-il celui d'une entreprise de services ? */
export const isServiceSector = (id?: string | null): id is ServiceSectorId => !!id && (SERVICE_SECTOR_IDS as string[]).includes(id);
/** Libellé du secteur dans la langue demandée (français par défaut). Fichier partagé navigateur/serveur : la langue est un paramètre. */
export const sectorLabel = (id?: string | null, lang: "fr" | "en" = "fr") => {
  const s = SECTORS.find((x) => x.id === id);
  return s ? (lang === "en" ? s.labelEn : s.label) : lang === "en" ? "Not determined" : "Non déterminé";
};

// Types seulement : les schémas de validation (zod) sont dans project-schemas.ts, côté serveur — ce fichier est aussi
// lu par l'interface, qui n'a pas à embarquer la bibliothèque de validation (≈ 25 Ko compressés).
/**
 * Rubrique de la fiche d'activité (#204) à laquelle se rattache un fait ou une question : présentation, prestations,
 * personnalisation, déroulement d'une demande, besoins du devis, ou informations pratiques (coordonnées, horaires),
 * qui peuvent attendre les étapes de livraison.
 */
export type BriefTopic = "activity" | "services" | "customization" | "process" | "quote" | "practical";
export const BRIEF_TOPICS: BriefTopic[] = ["activity", "services", "customization", "process", "quote", "practical"];
/** `later` : point laissé « à préciser plus tard » par le client ; il reste inconnu, jamais affirmé. */
export type Fact = { key: string; label: string; value: string; status: "confirmed" | "inferred" | "unknown"; source: "user" | "photo" | "link" | "ai" | "description"; topic?: BriefTopic; later?: boolean };
/** `label` : intitulé court du champ de la fiche que la réponse complète (« Travaux réalisés »), distinct de la question. */
export type Question = { id: string; question: string; why: string; required: boolean; factKey: string; answer?: string; topic?: BriefTopic; label?: string; later?: boolean };

export type ProductProfile = {
  contentAliases?: string[];
  name: string;
  nameStatus: "provided" | "detected" | "proposed" | "unknown";
  category: string;
  sector: SectorId | null;
  summary: string;
  /** « provided » : présentation corrigée par le client ; sinon proposition de l'analyse, à vérifier. */
  summaryStatus?: "proposed" | "provided";
  facts: Fact[];
  visual: {
    colors: { hex: string; name: string; share: number }[];
    shape?: string;
    materials?: string[];
    labelText?: string[];
    hasLogo?: boolean;
    description?: string;
  };
  price: { amount: number | null; currency: string; status: "confirmed" | "unknown" };
  variants: { name: string; values: string[] }[];
  questions: Question[];
  claimsToAvoid: string[];
  sources: { type: "photo" | "link" | "description"; ref: string; summary: string }[];
  analyzedBy: "ai" | "local";
};

export type Brand = {
  artIdentity?: import("./logo-v2/direction-series").DirectionIdentity & { directionId: string; seriesId: string };
  name: string;
  nameStatus: "provided" | "proposed" | "validated";
  alternatives: string[];
  tagline: string;
  positioning: string;
  audience: string;
  personality: string[];
  tone: { voice: string; do: string[]; dont: string[] };
  palette: BrandPalette;
  /**
   * Origine de la palette : « direction » = palette verrouillée de la direction choisie ; « client » = vraies couleurs
   * du client (site existant, logo fourni), gardées dans `clientPalette` et jamais effacées. Absent : ancienne marque.
   */
  paletteMode?: "direction" | "client";
  /** Fond de page de l'identité choisie (SINA, étape 1) : blanc, dégradé de couleurs ou sombre (texte clair). */
  ground?: "blanc" | "degrade" | "sombre" | "uni";
  /** Fond en dégradé : ses deux couleurs. */
  gradient?: { from: string; to: string };
  /**
   * Rôles de la palette d'une identité SINA (« sina-2026 », palettes du propriétaire du 7 novembre) : primary = bouton
   * (couleur de marque), accent = détails graphiques, titres dans la couleur du texte. Absent : rôles historiques.
   */
  paletteRoles?: "sina-2026";
  clientPalette?: BrandPalette;
  fonts: { heading: string; body: string };
  logo: {
    assetId?: string;
    markAssetId?: string;
    concept: string;
    status: "proposed" | "validated" | "provided";
    /** Logo de remplacement technique (version du studio, aucune proposition validée par la barrière de qualité). */
    provisional?: boolean;
    /** Piste créative retenue (produit, concept, typo) ; anciennes propositions : logotype, symbole, emblème. */
    proposal?: "logotype" | "symbole" | "embleme" | "produit" | "concept" | "typo";
    /** Fichier de la piste choisie (plusieurs pistes peuvent avoir la même famille). */
    proposalId?: string;
    /** Moteur qui a produit le logo appliqué (« v2 » : Brand & Logo Engine V2 ; absent : ancien moteur). */
    engine?: "v2";
    /** Typographies et couleurs de la piste retenue (kit réseaux sociaux, charte, visuels). */
    route?: { key: string; name: string; heading: string; headingWeight: number; body: string; colors: { ink: string; accent: string; ground: string; tint: string }; roles?: { ink: keyof Brand["palette"]; accent: keyof Brand["palette"]; ground: keyof Brand["palette"]; tint: keyof Brand["palette"] }; source: "ai" | "local" };
  };
  /** Ligne éditoriale des réseaux sociaux (approche community manager). */
  social?: SocialVoice;
  /** Autres signatures proposées (au choix du client). */
  taglineAlternatives?: string[];
  /** Points que le contrôle qualité n'a pas pu corriger seul : à vérifier par le client (nom, signature, palette…). */
  checks?: string[];
  story: string;
  values: { title: string; text: string }[];
  direction: DirectionId;
  validated: string[];
  generatedBy: "ai" | "local";
};

export type SocialVoice = {
  pillars: { title: string; idea: string }[];
  say: string[];
  dontSay: string[];
  emoji: "none" | "sparing" | "free";
  emojis: string[];
  captions: { pillar: string; text: string }[];
  /** Séries récurrentes (rendez-vous hebdomadaires reconnaissables) : nom, idée, jour conseillé (0 = dimanche). */
  series?: { name: string; idea: string; weekday?: number }[];
  generatedBy: "ai" | "local";
};

export type Strategy = {
  audience: { label: string; needs: string[]; objections: string[] }[];
  angles: { title: string; idea: string }[];
  pillars: string[];
  keyMessages: string[];
  /** Plateforme de marque (stratège) : persona, problème, concurrence typique, preuves, objections et réponses. */
  platform?: BrandPlatform;
  generatedBy: "ai" | "local";
};

/**
 * Plateforme de marque, base de toute la rédaction : pour qui (persona), quel problème, face à quoi
 * (alternatives et codes de la concurrence typique), quelle différence crédible, quelles preuves
 * (disponibles ou manquantes : une preuve manquante n'est jamais affirmée), quelles objections et leurs réponses.
 */
export type BrandPlatform = {
  persona: string;
  problem: string;
  alternatives: string;
  difference: string;
  proofs: { claim: string; proof: string; status: "available" | "missing" }[];
  objections: { objection: string; answer: string }[];
};

/**
 * Nature du projet : une boutique qui vend des produits, ou le site d'une entreprise de services
 * (artisan, coach, salon, cabinet, agence, restaurant…). Pour les services, `product` décrit
 * l'activité (nom, résumé, secteur, faits confirmés) et `services` détaille l'offre.
 */
export type BusinessType = "products" | "services";
/** `source` : « client » quand le client a lui-même décrit la prestation ; « analysis » pour une proposition à vérifier. */
export type ServiceItem = { key?: string; contentAliases?: string[]; name: string; description: string; price?: string; duration?: string; source?: "client" | "analysis" };
export type ServiceProfile = {
  /** Prestations proposées (texte fourni par le client ; prix et durées seulement s'il les donne). */
  services: ServiceItem[];
  /** Zone d'intervention ou adresse d'accueil. */
  area: string;
  address: string;
  phone: string;
  email: string;
  /** Horaires, en texte libre (« Lun–Ven 9 h–18 h »). */
  hours: string;
  /** Lien de prise de rendez-vous (Calendly, Planity, Doctolib…), facultatif. */
  bookingUrl: string;
  /** Façon de contacter PRINCIPALE (bouton principal du site) : appel, formulaire, rendez-vous en ligne, devis. */
  contactMode: ContactMode;
  /** Toutes les façons de contacter acceptées (la principale en premier). Absent sur les anciens projets. */
  contactModes?: ContactMode[];
};
export type ContactMode = "booking" | "quote" | "call" | "form";
export const CONTACT_MODES: ContactMode[] = ["booking", "quote", "call", "form"];
/** Façons de contacter d'un profil, la principale en premier, sans doublon. */
export function contactModesOf(s: Pick<ServiceProfile, "contactMode" | "contactModes"> | null | undefined): ContactMode[] {
  if (!s) return ["form"];
  return [...new Set([s.contactMode, ...(s.contactModes ?? [])])].filter((m): m is ContactMode => CONTACT_MODES.includes(m as ContactMode));
}
export const emptyServiceProfile = (): ServiceProfile => ({ services: [], area: "", address: "", phone: "", email: "", hours: "", bookingUrl: "", contactMode: "form" });

/** Type de boutique : un produit phare, un catalogue varié, ou une niche (plusieurs produits d'un même univers). */
export type StoreType = "mono" | "multi" | "niche";
export const STORE_TYPES: Record<StoreType, { label: string; hint: string; en: { label: string; hint: string } }> = {
  mono: { label: "Mono-produit", hint: "Un produit phare, toute la boutique raconte son histoire.", en: { label: "Single product", hint: "One hero product: the whole store tells its story." } },
  multi: { label: "Multi-produit", hint: "Un catalogue varié, organisé en collections.", en: { label: "Multi-product", hint: "A varied catalog, organized into collections." } },
  niche: { label: "Niche", hint: "Plusieurs produits d'un même univers, pour une communauté précise.", en: { label: "Niche", hint: "Several products from the same world, for a specific community." } },
};
/** Libellé et explication d'un type de boutique dans la langue demandée. */
export const storeTypeInfo = (t: StoreType, lang: "fr" | "en" = "fr") => (lang === "en" ? STORE_TYPES[t].en : { label: STORE_TYPES[t].label, hint: STORE_TYPES[t].hint });

/** Produit du catalogue (en plus du produit principal analysé en détail). */
export type CatalogItem = {
  key: string;
  contentAliases?: string[];
  name: string;
  category: string;
  price: number | null; // centimes
  compareAt: number | null;
  description: string;
  features: string[];
  /** Photo d'origine (rôle « catalog-original »). */
  originalAssetId: string | null;
  /** Provenance déclarée (fournisseur en marque blanche), affichée dans le studio seulement. */
  source?: { supplier: string; url: string; ref?: string };
};

export type ProjectSettings = {
  mode: "autopilot" | "guided";
  timezone: string;
  autopublish: { enabled: boolean; networks: string[]; requireApprovalFor: string[] };
  socialLinks?: Partial<Record<"instagram" | "tiktok" | "facebook" | "youtube" | "pinterest", string>>;
  /** Langue des contenus créés pour ce projet (boutique, images, vidéos, publications…). Français par défaut. */
  language?: "fr" | "en";
  /** « J'ai déjà mon site et mon logo » : résumé de la lecture du site du client (le détail est dans la mémoire, artefact « site_import »). */
  existingSite?: ExistingSiteSummary;
  /**
   * Accord explicite du client pour des personnes dans les visuels créés (images, vidéos, publicités, photos de banque).
   * Sans cet accord (ni photo du client montrant une personne), le studio n'en ajoute aucune (voir people-policy.ts).
   */
  peopleAllowed?: boolean;
  /**
   * Catégorie d'activité confirmée ou corrigée par le client (modèles de pages proposés, boutons principaux).
   * Absente : déduite du projet (voir activityOf dans theme/page-templates.ts), jamais imposée.
   */
  activity?: ActivityCategory;
  /**
   * Catégorie du projet confirmée ou corrigée par le client (prestations de services, e-commerce, boutique spécialisée).
   * Absente : déduite du projet (voir theme/project-kind.ts), jamais imposée ; une ambiguïté pose une question.
   */
  storeKind?: "services" | "catalog" | "specialty";
  /** L'assistante IA de son site : il l'a voulue (`suivi/assistante.ts`). Absent ou faux : aucune bulle sur son site. */
  assistante?: boolean;
  /** Il veut une aurore dans sa constellation la semaine de sa première vente (`ciel-outils.tsx`). Absent : il n'a rien choisi. */
  feteVente?: boolean;
};

/** Vente en ligne, prestations sur rendez-vous, artisan sur devis, commerce de proximité, ou activité mixte. */
export type ActivityCategory = "products" | "booking" | "quote" | "local" | "mixed";

/** Résumé du site existant du client, affiché dans le studio (Pilote, Boutique, Marque). Tout vient du site lui-même. */
export type ExistingSiteSummary = {
  url: string;
  /** pending : lecture à venir ; read : site lu ; failed : lecture impossible (error). */
  status: "pending" | "read" | "failed";
  finalUrl?: string;
  /** Plateforme reconnue (shopify, wix, webflow, custom…) et son nom lisible. */
  platform?: string;
  platformLabel?: string;
  evidence?: string[];
  /** keep : site conservé tel quel ; reproduce : reproduit à l'identique sur la plateforme conseillée (target). */
  decision?: "keep" | "reproduce";
  target?: string;
  business?: BusinessType;
  name?: string;
  pages?: number;
  products?: number;
  images?: number;
  logoAssetId?: string;
  /** Logo envoyé par le client (sinon repris du site). */
  logoProvided?: boolean;
  colors?: string[];
  palette?: BrandPalette;
  fonts?: string[];
  warnings?: string[];
  /** Reproduction : ce qui est fidèle et ce qui est approché. */
  notes?: string[];
  readAt?: number;
  error?: string;
  /** Le client a demandé au studio de créer un nouveau site malgré tout. */
  newSiteRequested?: boolean;
};

export const emptyProduct = (): ProductProfile => ({
  name: "",
  nameStatus: "unknown",
  category: "",
  sector: null,
  summary: "",
  facts: [],
  visual: { colors: [] },
  price: { amount: null, currency: "EUR", status: "unknown" },
  variants: [],
  questions: [],
  claimsToAvoid: [],
  sources: [],
  analyzedBy: "local",
});

/** Shopify : 3 options au plus par produit, 100 combinaisons au plus. */
export const MAX_PRODUCT_OPTIONS = 3;
export const MAX_PRODUCT_VARIANTS = 100;

/** Variantes réellement utilisables : nom et au moins une valeur, sans doublon de valeur. */
export function cleanVariants(variants: { name: string; values: string[] }[]): { name: string; values: string[] }[] {
  return variants
    .map((v) => ({ name: v.name.trim(), values: [...new Set(v.values.map((x) => x.trim()).filter(Boolean))] }))
    .filter((v) => v.name && v.values.length);
}

/**
 * Les valeurs écrites à la suite : « Bleu, Vert ». La virgule d'un nombre n'en sépare pas deux (« 0,5 L, 1 L »), sauf dans une liste écrite sans espace
 * (« 40,42,44 »).
 */
export function valeursSaisies(texte: string): string[] {
  const collee = /^\s*[1-9]\d*(,\d+)+\s*$|\d,\d+,\d/.test(texte);
  return (collee ? texte : texte.replace(/(\d),(?=\d)/g, "$1\u0000")).split(",").map((x) => x.replace(/\u0000/g, ",").trim()).filter(Boolean);
}

/**
 * Toutes les combinaisons des options du produit (« Noir / 40 mm », « Noir / 42 mm »…), dans l'ordre saisi, limitées
 * aux 3 premières options et à 100 combinaisons (limites de Shopify).
 */
export function variantCombinations(variants: { name: string; values: string[] }[]): string[][] {
  let out: string[][] = [[]];
  for (const v of cleanVariants(variants).slice(0, MAX_PRODUCT_OPTIONS)) out = out.flatMap((c) => v.values.map((x) => [...c, x])).slice(0, MAX_PRODUCT_VARIANTS);
  return out.filter((c) => c.length);
}

/** Déplace un produit du catalogue d'un cran (« monter » / « descendre ») ; aux extrémités, rien ne change. */
export function moveCatalogItem<T extends { key: string }>(items: T[], key: string, dir: "up" | "down"): T[] {
  const i = items.findIndex((x) => x.key === key);
  const j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= items.length) return items;
  const out = [...items];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
