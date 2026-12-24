/**
 * Forfaits (V2) : la seule source de vérité des droits (page d'accueil, abonnement, studio, serveur, worker).
 *
 * UN ABONNEMENT = UN PROJET UNIQUE. Un compte peut avoir plusieurs projets, chacun avec son propre abonnement
 * (et son propre budget IA, ses recharges, ses droits) — voir project-billing.ts.
 * Découverte gratuite : aucun projet réel, démonstration seulement (aucun appel d'IA payant).
 * Le budget IA interne (caché, affiché en %) découle des prix : 50 % du HT du forfait le premier mois, puis 40 % ; à
 * l'année, chaque mois le même budget que la formule au mois du même forfait ; 50 % du HT des recharges.
 * Seul achat complémentaire : la recharge IA à 10 € (par projet).
 *
 * FORFAITS VALIDÉS PAR LE PROPRIÉTAIRE (« Oui je valide comme ça », puis le 15 décembre 2026 « oui » au lot des forfaits et
 * « la formule à l'année je veux ») : 69 €, 99 € et 169 € TTC par mois, ou 690 €, 990 € et 1 690 € à l'année (2 mois
 * offerts), sans prix de création ni engagement ; 2, 3 et 4 identités proposées ; 1, 2 et 3 publications en images par
 * jour, sur un calendrier de 7, 30 et 90 jours ; 0, 3 et 6 vidéos par mois (un seul compteur, Atelier et SINA) ; 0, 1 et 2
 * campagnes préparées par mois ; l'appel de départ (60 €, 30 € ou offert) ; le blog avec Développer et Dominer, sans nombre
 * fixe. Retirés le 15 décembre 2026 : les articles de blog comptés par mois, les directions artistiques (1, 3, 5).
 */

export type PlanId = "creer" | "vendre" | "dominer";
export type Billing = "month" | "year";
/** Anciens quotas en nombre (packs déjà achetés, encore honorés). Depuis les forfaits V2, le budget IA du projet décide. */
export type QuotaKey = "visuals" | "aiVideos" | "ugc";

export type Plan = {
  id: PlanId;
  name: { fr: string; en: string };
  tagline: { fr: string; en: string };
  /** Accroche de la grille tarifaire. */
  pitch: { fr: string; en: string };
  /** Bouton de la grille tarifaire. */
  cta: { fr: string; en: string };
  /** Prix TTC en euros. À l'année : 10 mois payés. */
  price: { month: number; year: number };
  /** Mis en avant sur la page des tarifs (« Notre recommandation »). */
  featured?: boolean;
  /** Anciennes limites en nombre (toutes à 0 : images et vidéos suivent le budget IA du projet). */
  quotas: Record<QuotaKey, number>;
  /** Identités de marque proposées (le client choisit autant d'esquisses de logo). */
  identites: number;
  /** Vidéos par mois, un seul compteur pour l'Atelier et pour SINA. */
  videosParMois: number;
  /** Le blog écrit par l'IA (sans compte d'articles par mois depuis le 15 décembre 2026 : le budget IA décide). */
  blog: boolean;
  /** Niveau de la bibliothèque de sections (8 essentielles, 12 avec les avancées, 20 = toutes), en plus des sections du thème. */
  librarySections: number;
  themeEditing: "basic" | "advanced" | "custom";
  /** Identités d’angles activables sur la durée du projet, jamais un quota mensuel. */
  marketingAngles: number;
  /** Vidéos IA : aucune, courtes, avancées. */
  videos: "none" | "short" | "advanced";
  /** Qualité des vidéos filmées par l'IA. */
  videoQuality: "fast" | "max";
  /** Vidéos UGC (une personne présente le produit) par l'IA. */
  ugc: boolean;
  /** Création, reconstruction et modification avancée des sections par l'IA ; pages personnalisées. */
  aiSections: boolean;
  /** Bibliothèque des modèles de pages, ajout libre de pages, mise en page propre à un produit ou une prestation. */
  pageModels: boolean;
  /** Publicités : essentielles, avancées (variantes), complètes (multivariantes). */
  ads: "none" | "essential" | "advanced" | "full";
  seo: "essential" | "advanced" | "full";
  /** Publications en images programmées par jour (au plus). */
  /** Jours de calendrier de publications (7, 30 ou 90 : gardé le 15 décembre 2026). */
  calendarDays: number;
  postsPerDay: number;
  autopublish: boolean;
  /** Automatisations marketing : essentielles, intermédiaires, avancées. */
  automation: "essential" | "intermediate" | "advanced";
  /** Campagnes publicitaires préparées par mois. */
  campaigns: number;
  adVariants: boolean;
  languages: number;
  theme: "composed" | "custom-sections" | "fully-custom";
  support: "email" | "priority" | "priority-call";
  /** Rendez-vous téléphonique de 60 minutes, prix TTC en euros (null : réglé par l'administration). */
  callPrice: number | null;
  /** Première heure d'accompagnement offerte (une seule fois par compte client). */
  freeFirstCall: boolean;
  /** Quotas non utilisés reportés (anciens forfaits ; plus utilisé). */
  rollover: boolean;
  /** Remise sur les anciens packs (plus vendus). */
  packDiscount: number;
};

// Le tarif annuel conserve les deux mois offerts. L’accueil, le choix du forfait
// et la préparation du paiement lisent tous cette même grille.
const tarif = (month: number): Plan["price"] => ({ month, year: month * 10 });

export const PLANS: Record<PlanId, Plan> = {
  creer: {
    id: "creer",
    name: { fr: "Créer", en: "Create" },
    tagline: { fr: "Lancer son e-commerce", en: "Launch your e-commerce" },
    pitch: { fr: "Lancez votre e-commerce avec l'intelligence artificielle.", en: "Launch your e-commerce with artificial intelligence." },
    cta: { fr: "Créer mon e-commerce", en: "Build my e-commerce" },
    price: { month: 69, year: 690 },
    quotas: { visuals: 0, aiVideos: 0, ugc: 0 },
    identites: 2,
    videosParMois: 0,
    blog: false,
    librarySections: 8,
    themeEditing: "basic",
    marketingAngles: 1,
    videos: "none",
    videoQuality: "fast",
    ugc: false,
    aiSections: false,
    pageModels: false,
    ads: "none",
    seo: "essential",
    calendarDays: 7,
    postsPerDay: 1,
    autopublish: true,
    automation: "essential",
    campaigns: 0,
    adVariants: false,
    languages: 1,
    theme: "composed",
    support: "email",
    callPrice: 60,
    freeFirstCall: false,
    rollover: false,
    packDiscount: 0,
  },
  vendre: {
    id: "vendre",
    name: { fr: "Développer", en: "Grow" },
    tagline: { fr: "Développer ses ventes", en: "Grow your sales" },
    pitch: { fr: "Créez vos vidéos et contenus pour développer vos ventes.", en: "Create your videos and content to grow your sales." },
    cta: { fr: "Développer mon activité", en: "Grow my business" },
    price: { month: 99, year: 990 },
    featured: true,
    quotas: { visuals: 0, aiVideos: 0, ugc: 0 },
    identites: 3,
    videosParMois: 3,
    blog: true,
    librarySections: 12,
    themeEditing: "advanced",
    marketingAngles: 2,
    videos: "short",
    videoQuality: "fast",
    ugc: false,
    aiSections: false,
    pageModels: true,
    ads: "essential",
    seo: "advanced",
    calendarDays: 30,
    postsPerDay: 2,
    autopublish: true,
    automation: "intermediate",
    campaigns: 1,
    adVariants: false,
    languages: 2,
    theme: "custom-sections",
    support: "priority",
    callPrice: 30,
    freeFirstCall: false,
    rollover: false,
    packDiscount: 0,
  },
  dominer: {
    id: "dominer",
    name: { fr: "Dominer", en: "Dominate" },
    tagline: { fr: "Le studio complet", en: "The complete studio" },
    pitch: { fr: "Automatisez votre marketing et exploitez toute la puissance du studio IA.", en: "Automate your marketing and use the full power of the AI studio." },
    cta: { fr: "Accéder au studio complet", en: "Get the complete studio" },
    price: { month: 169, year: 1690 },
    quotas: { visuals: 0, aiVideos: 0, ugc: 0 },
    identites: 4,
    videosParMois: 6,
    blog: true,
    librarySections: 20,
    themeEditing: "custom",
    marketingAngles: 5,
    videos: "advanced",
    videoQuality: "max",
    ugc: true,
    aiSections: true,
    pageModels: true,
    ads: "full",
    seo: "full",
    calendarDays: 90,
    postsPerDay: 3,
    autopublish: true,
    automation: "advanced",
    campaigns: 2,
    adVariants: true,
    languages: 5,
    theme: "fully-custom",
    support: "priority-call",
    callPrice: null,
    freeFirstCall: true,
    rollover: false,
    packDiscount: 0,
  },
};
/** Recharge IA : seul complément payant avec le rendez-vous, rattachée à un projet précis. */
export const TOPUP_PRICE_EUR = 10;
/** Un projet par abonnement, identique aux trois niveaux. Les anciens projets ne sont jamais supprimés. */
export const PROJECTS_PER_SUBSCRIPTION = 1;
export const PLAN_IDS = Object.keys(PLANS) as PlanId[];

/** Thèmes entièrement sur mesure par compte et par mois, forfait Dominer (garde-fou : chaque thème mobilise beaucoup d'IA). */
export const CUSTOM_THEMES_PER_MONTH = 2;

/** Découverte gratuite : studio de démonstration (exemples préexistants), aucun projet réel, aucun appel d'IA payant. */
export const DISCOVERY = {
  includes: ["analysis", "brand", "logos", "homePreview"] as const,
  /** Aucun projet réel. */
  perAccount: 0,
};

export type PackId = "visuals" | "videos" | "ugc" | "launch" | "language";
export type Pack = {
  id: PackId;
  name: { fr: string; en: string };
  description: { fr: string; en: string };
  /** Prix TTC en euros (avant remise du forfait). */
  price: number;
  /** Ce que le pack ajoute (n'expire pas). */
  adds: Partial<Record<QuotaKey | "languages", number>>;
  /** Achat unique (pack de lancement). */
  once?: boolean;
  /** Pas encore en vente (la fonction n'est pas construite). */
  soon?: boolean;
};

export const PACKS: Record<PackId, Pack> = {
  visuals: {
    id: "visuals",
    name: { fr: "Pack Visuels", en: "Visuals pack" },
    description: { fr: "20 visuels créés par l'IA : photos mises en scène, bannières, publicités.", en: "20 AI-created visuals: staged photos, banners, ads." },
    price: 14.9,
    adds: { visuals: 20 },
  },
  videos: {
    id: "videos",
    name: { fr: "Pack Vidéos", en: "Videos pack" },
    description: { fr: "5 vidéos avec des plans filmés par l'IA.", en: "5 videos with AI-filmed shots." },
    price: 19.9,
    adds: { aiVideos: 5 },
  },
  ugc: {
    id: "ugc",
    name: { fr: "Pack UGC", en: "UGC pack" },
    description: { fr: "1 vidéo où une personne présente votre produit face caméra.", en: "1 video where a person presents your product on camera." },
    price: 24.9,
    adds: { ugc: 1 },
  },
  launch: {
    id: "launch",
    name: { fr: "Pack Lancement", en: "Launch pack" },
    description: { fr: "20 visuels, 5 vidéos IA, 1 vidéo UGC, une campagne publicitaire et 30 jours de publications prêtes.", en: "20 visuals, 5 AI videos, 1 UGC video, an ad campaign and 30 days of ready-made posts." },
    price: 59.9,
    adds: { visuals: 20, aiVideos: 5, ugc: 1 },
    once: true,
  },
  language: {
    id: "language",
    name: { fr: "Langue en plus", en: "Extra language" },
    description: { fr: "Votre boutique traduite dans une langue de plus : textes, pages et fiches produits.", en: "Your store translated into one more language: copy, pages and product pages." },
    price: 29.9,
    adds: { languages: 1 },
    soon: true,
  },
};
export const PACK_IDS = Object.keys(PACKS) as PackId[];
/**
 * Anciens packs : plus vendus depuis les forfaits V2 (seuls la recharge IA et le rendez-vous restent). Les soldes
 * déjà achetés restent honorés.
 */
export const PACKS_FOR_SALE: PackId[] = [];

/** Prix d'un pack pour un forfait (remise comprise), arrondi au centime. */
export const packPrice = (pack: PackId, plan?: PlanId | null) => Math.round(PACKS[pack].price * (1 - (plan ? PLANS[plan].packDiscount : 0)) * 100) / 100;

/** Prix mensuel équivalent d'un abonnement annuel. */
export const monthlyEquivalent = (plan: PlanId) => Math.round((PLANS[plan].price.year / 12) * 100) / 100;

/** Garantie : satisfait ou remboursé (jours). */
export const REFUND_DAYS = 14;

/** Réponse de GET /api/billing (vue client : jamais de crédits ni de coûts, seulement des quotas). */
export type QuotaView = {
  /** Inclus dans le forfait ce mois-ci. */
  included: number;
  /** Report du mois précédent (forfaits avec report). */
  rollover: number;
  /** Ajouté par des packs (n'expire pas). */
  pack: number;
  used: number;
  /** Ce qu'il reste : included + rollover + pack − used (jamais négatif). */
  left: number;
};
export type BillingView = {
  /** Forfait en cours (null : pas d'abonnement — découverte gratuite). */
  plan: PlanId | null;
  /** Création d'images, de vidéos et d'UGC ouverte (forfait, ou compte administrateur). */
  canCreate?: boolean;
  billing: Billing | null;
  status: "none" | "trial" | "active" | "past_due" | "canceled" | "manual";
  /** Fin de la période en cours (renouvellement des quotas), en ms. */
  periodEnd: number;
  quotas: Record<QuotaKey, QuotaView>;
  /** Langues de la boutique : incluses dans le forfait + ajoutées par des packs. */
  languages: { included: number; extra: number };
  /** Découverte gratuite (comptes sans abonnement). */
  discovery: { available: boolean; used: boolean };
  /** Prix des packs pour ce compte (remise du forfait comprise). */
  packPrices: Record<PackId, number>;
  /** Le pack Lancement a déjà été acheté (achat unique). */
  launchPackBought: boolean;
  paymentsLive: boolean;
  paymentMode?: 'test'|'live'|'unconfigured'|'unknown';
  /** Utilisation de l'IA en % seulement : forfait du mois et crédits achetés (null s'il n'y en a pas) ; null sans forfait. */
  ai: { plan: { used: number }; credits: { used: number } | null; paused: boolean; pending?: boolean; /** Base des % de coût (jamais affichée). */ baseMicro?: number } | null;
  /** Derniers paiements (abonnement, packs). */
  history: { kind: "subscription" | "pack" | "topup" | "call"; label: string; amountEur: number; refundedEur: number; at: number }[];
};

/** Corps de POST /api/billing/checkout. Réponse : { url } (page de paiement Stripe). */
export type CheckoutBody =
  | { kind: "plan"; plan: PlanId; billing: Billing }
  | { kind: "pack"; pack: PackId }
  /** Forfaits V2 : nouvel abonnement (= un nouveau projet), réactivation d'un projet résilié, recharge IA d'un projet. */
  | { kind: "subscription"; plan: PlanId; billing: Billing }
  | { kind: "reactivate"; projectId: string; plan: PlanId; billing: Billing }
  | { kind: "topup"; projectId: string };

/** Code d'erreur (champ `code` des réponses API et des tâches) quand un quota est épuisé : l'écran propose le pack adapté. */
export const QUOTA_ERROR = "quota_exhausted";
