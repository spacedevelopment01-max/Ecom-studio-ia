/**
 * Routage des générations IMAGES et VIDÉOS entre fournisseurs spécialisés. Les images de SINA sont toujours faites par
 * OpenAI (`routeMedia` le garantit) : ce qui est choisi ici pour une image ne compte que si c'est un modèle d'OpenAI.
 *
 * Manuel (défaut, routage actuel inchangé) : fournisseur et modèle PRINCIPAUX de l'administration (« ai.routes »,
 * tâches image_generation / video_generation), puis le SECOURS choisi par l'administration s'il est compatible avec
 * le besoin et que son tarif est connu (sa génération passe par sa propre réservation : son coût est donc couvert).
 *
 * Automatique (à activer par l'administration, par type) : parmi les modèles utilisables ET activés, celui qui sert
 * le mieux le besoin — qualité d'abord, fidélité au produit, capacités, puis performances observées, coût et budget
 * restant. Jamais « le moins cher » par principe : le coût ne fait que départager des modèles de qualité voisine.
 */
import type { TaskId } from "./config";
import { activeProviderKey, FOURNISSEURS_QUITTES, priceFor, priceValid } from "./config";
import { MEDIA_MODELS, mediaModel, videoNonAccordee, type MediaKind, type MediaModel } from "./media-models";
import { EUR } from "../billing";
import { usdToEur } from "./config";
import { all } from "../db";
import { getJsonSetting } from "../settings";
import { L } from "../i18n-server";
import { estReserveAuxLogos, REQUIRED_LOGO_MODEL, REQUIRED_LOGO_PROVIDER } from "./logo-policy";
import { DEFAULT_SOCIAL_IMAGE_MODEL, REQUIRED_SOCIAL_IMAGE_PROVIDER } from "./social-image-policy";

export const MEDIA_TASK: Record<MediaKind, TaskId> = { image: "image_generation", video: "video_generation" };

/**
 * USAGES : chaque usage a son propre principal, son secours et son mode (manuel ou automatique). Sans réglage propre,
 * un usage suit le réglage général de son type (images / vidéos) — les réglages existants restent donc inchangés.
 */
export const MEDIA_USAGES = ["logo", "product_image", "product_edit", "ad_visual", "social_image", "text_layout", "scene", "product_video", "ugc_video", "text_video"] as const;
export type MediaUsage = (typeof MEDIA_USAGES)[number];
export const isMediaUsage = (v: unknown): v is MediaUsage => typeof v === "string" && (MEDIA_USAGES as readonly string[]).includes(v);

export const USAGE_INFO: Record<MediaUsage, { kind: MediaKind; need: Omit<MediaNeed, "kind" | "usage">; label: { fr: string; en: string }; detail: { fr: string; en: string }; canBeOff?: boolean; /** Sans réglage propre : suit cet usage (puis le réglage du type). */ parent?: MediaUsage }> = {
  logo: {
    kind: "image",
    need: {},
    label: { fr: "Logos", en: "Logos" },
    detail: { fr: "Nouveaux logos : modèle imposé par le propriétaire, indépendant des images produit. En attente si clé, coût ou modèle indisponible. Original PNG conservé ; vectorisation vérifiée séparément.", en: "New logos: owner-required model, independent of product images. Pending if key, cost or model is unavailable. Original PNG retained; vectorization checked separately." },
  },
  product_image: {
    kind: "image",
    need: {},
    label: { fr: "Images produit", en: "Product images" },
    detail: { fr: "Le vrai produit dans une scène créée à partir de sa photo ; image de départ des vidéos UGC.", en: "The real product in a scene created from its photo; opening frame of UGC videos." },
  },
  product_edit: {
    kind: "image",
    need: { mask: true },
    label: { fr: "Retouches produit", en: "Product retouching" },
    detail: { fr: "Photos du produit faites avec sa vraie photo, jointe à la demande et relues ensuite, et cadres agrandis dans l'atelier. Passe avant « Images produit ».", en: "Product photos made with its real photo, attached to the request and checked afterwards, and frames extended in the workshop. Used before \"Product images\"." },
    canBeOff: true,
  },
  ad_visual: {
    kind: "image",
    need: {},
    label: { fr: "Publicités visuelles", en: "Visual ads" },
    detail: { fr: "Visuels des publicités : le vrai produit dans une scène créée à partir de sa photo, ou un visuel d'ambiance. Sert aussi aux retouches de l'atelier (fond, détail retiré, catalogue).", en: "Ad visuals: the real product in a scene created from its photo, or a mood visual. Also used for workshop edits (background, removed detail, catalogue)." },
  },
  social_image: {
    kind: "image",
    need: {},
    parent: "ad_visual",
    label: { fr: "Images réseaux sociaux", en: "Social media images" },
    detail: { fr: "Publications entièrement conçues par l'IA pour les réseaux sociaux. OpenAI obligatoire (décision du propriétaire du 14 novembre 2026) : un modèle d'OpenAI seulement, sinon celui des images de SINA ; aucun secours hors d'OpenAI.", en: "Social media posts entirely designed by AI. OpenAI required (owner's decision of 14 November 2026): an OpenAI model only, otherwise SINA's image model; no backup outside OpenAI." },
  },
  text_layout: {
    kind: "image",
    need: { text: true, references: 2 },
    label: { fr: "Texte et logo sur les images", en: "Text and logo on images" },
    detail: { fr: "Deuxième étape facultative des publications et publicités : sur la photo créée sans texte, l'IA choisie ici pose les textes exacts, le bouton et le vrai logo. Sans réglage propre, aucune deuxième étape : OpenAI crée l'image entière.", en: "Optional second step of posts and ads: on the photo created without text, the AI chosen here lays out the exact texts, the button and the real logo. Without its own setting, no second step: OpenAI creates the whole image." },
  },
  scene: {
    kind: "image",
    need: {},
    label: { fr: "Décors et ambiances", en: "Sets and moods" },
    detail: { fr: "Ambiances de marque, images de sections de site, d'articles et de publications, photos d'ambiance des entreprises de services.", en: "Brand moods, site section, article and post images, mood photos for service businesses." },
  },
  product_video: {
    kind: "video",
    need: { imageToVideo: true },
    label: { fr: "Vidéos produit", en: "Product videos" },
    detail: { fr: "Plans vidéo animés à partir d'une scène contenant le produit réel (montages, publicités vidéo).", en: "Video shots animated from a scene containing the real product (edits, video ads)." },
  },
  text_video: {
    kind: "video",
    need: { imageToVideo: false },
    label: { fr: "Texte vers vidéo", en: "Text-to-video" },
    detail: { fr: "Vidéo créée à partir d’une description seule. Le Studio peut utiliser un modèle Wan compatible si vous l’avez activé.", en: "Video from a description alone. The Studio can use a compatible Wan model if you have enabled one." },
  },
  ugc_video: {
    kind: "video",
    need: { imageToVideo: true, people: true },
    label: { fr: "Vidéos UGC", en: "UGC videos" },
    detail: { fr: "Plans avec une personne qui présente le produit (son natif quand le modèle le permet).", en: "Shots with a person presenting the product (native sound when the model allows it)." },
  },
};

export type UsageSetting = { mode?: MediaMode; primary?: string; backup?: string | null; off?: boolean };
export const usageSettings = (): Partial<Record<MediaUsage, UsageSetting>> => getJsonSetting<Partial<Record<MediaUsage, UsageSetting>>>("ai.media.usage", {});
const splitKey = (v: string) => {
  const [provider, ...rest] = v.split(":");
  return { provider, model: rest.join(":") };
};
/**
 * Un réglage qui choisit un fournisseur quitté (Higgsfield) ou une vidéo plus accordée (API Gemini, 23 novembre 2026 :
 * Veo seulement par Vertex) est ignoré : retour au réglage par défaut, sans rien changer à la base.
 */
const quitte = (v: string | null | undefined) => {
  if (!v) return false;
  if (FOURNISSEURS_QUITTES.has(v.split(":")[0])) return true;
  const { provider, model } = splitKey(v);
  const m = mediaModel(provider, model);
  return !!m && videoNonAccordee(m);
};
/**
 * Modèle principal des images de publications : celui de l'administration s'il est d'OpenAI, sinon celui des images de
 * SINA (`syna.mockup.image_route`) s'il est d'OpenAI, sinon le modèle d'OpenAI par défaut (social-image-policy.ts).
 */
export function socialImagePrimary(): { provider: string; model: string; inherited: boolean } {
  const own = usageSettings().social_image?.primary;
  const ownKey = own ? splitKey(own) : null;
  if (ownKey && ownKey.provider === REQUIRED_SOCIAL_IMAGE_PROVIDER && ownKey.model) return { ...ownKey, inherited: false };
  const sina = splitKey(getJsonSetting<string>("syna.mockup.image_route", `${REQUIRED_SOCIAL_IMAGE_PROVIDER}:${DEFAULT_SOCIAL_IMAGE_MODEL}`));
  if (sina.provider === REQUIRED_SOCIAL_IMAGE_PROVIDER && sina.model) return { ...sina, inherited: true };
  return { provider: REQUIRED_SOCIAL_IMAGE_PROVIDER, model: DEFAULT_SOCIAL_IMAGE_MODEL, inherited: true };
}
/**
 * La route des images de SINA : le réglage `syna.mockup.image_route` s'il désigne un modèle d'OpenAI, sinon le modèle
 * d'OpenAI par défaut. Jamais un autre fournisseur (règle du propriétaire : « Images créées par OpenAI pour tout ce que
 * fait SINA »), même si le réglage en ligne en désigne un.
 */
export function routeDesImagesDeSina(): { provider: string; model: string } {
  const r = splitKey(getJsonSetting<string>("syna.mockup.image_route", `${REQUIRED_SOCIAL_IMAGE_PROVIDER}:${DEFAULT_SOCIAL_IMAGE_MODEL}`));
  return r.provider === REQUIRED_SOCIAL_IMAGE_PROVIDER && r.model ? r : { provider: REQUIRED_SOCIAL_IMAGE_PROVIDER, model: DEFAULT_SOCIAL_IMAGE_MODEL };
}
/** Mode de l'usage (sinon celui de son type). */
export const usageMode = (u: MediaUsage): MediaMode => u === "logo" || u === "social_image" ? "manual" : usageSettings()[u]?.mode ?? (USAGE_INFO[u].parent ? usageMode(USAGE_INFO[u].parent!) : mediaMode(USAGE_INFO[u].kind));
/** Principal de l'usage (sinon celui de son type) et son origine. */
export function usagePrimary(u: MediaUsage): { provider: string; model: string; inherited: boolean } {
  if (u === "logo") return { provider: REQUIRED_LOGO_PROVIDER, model: REQUIRED_LOGO_MODEL, inherited: false };
  if (u === "social_image") return socialImagePrimary();
  const v = usageSettings()[u]?.primary;
  if (v && !quitte(v)) return { ...splitKey(v), inherited: false };
  const parent = USAGE_INFO[u].parent;
  return parent ? { ...usagePrimary(parent), inherited: true } : { ...mediaPrimary(USAGE_INFO[u].kind), inherited: true };
}
/** Secours de l'usage : le sien s'il est réglé (null = aucun, choisi), sinon celui de son type. */
export function usageBackup(u: MediaUsage): { provider: string; model: string } | null {
  if (u === "logo") return null;
  const s = usageSettings()[u];
  // Publications : un secours d'OpenAI seulement, jamais un autre fournisseur.
  if (u === "social_image") { const b = s?.backup ? splitKey(s.backup) : null; return b && b.provider === REQUIRED_SOCIAL_IMAGE_PROVIDER ? b : null; }
  if (s && "backup" in s && !quitte(s.backup)) return s.backup ? splitKey(s.backup) : null;
  const parent = USAGE_INFO[u].parent;
  return parent ? usageBackup(parent) : mediaBackup(USAGE_INFO[u].kind);
}
/**
 * Usage réglé explicitement (principal ou mode choisis pour lui) : son choix est respecté à la lettre — si ni le
 * principal ni le secours ne sont utilisables, rien n'est généré (jamais un autre modèle en silence). Un usage qui
 * suit le réglage général garde le repli historique du Router V2.
 */
export const usageExplicit = (u: MediaUsage): boolean => {
  // Publications : OpenAI imposé, donc jamais le repli historique vers un autre modèle.
  if (u === "social_image") return true;
  const s = usageSettings()[u];
  return (!!s && ((!!s.primary && !quitte(s.primary)) || !!s.mode)) || (!!USAGE_INFO[u].parent && usageExplicit(USAGE_INFO[u].parent!));
};
/** Les usages d'images en manuel qui appellent encore ce modèle, désactivé ou non : leur principal ou leur secours. Le modèle des logos, lui, s'arrête vraiment. */
export const imagesQuiLAppellent = (key: string): MediaUsage[] => MEDIA_USAGES.filter((u) => u !== "logo" && USAGE_INFO[u].kind === "image" && !usageOff(u) && usageMode(u) === "manual" && [usagePrimary(u), usageBackup(u)].some((r) => !!r && `${r.provider}:${r.model}` === key));
/** Usage coupé par l'administration (retouches produit seulement : les photos passent alors par décor + composition). */
export const usageOff = (u: MediaUsage): boolean => !!USAGE_INFO[u].canBeOff && !!usageSettings()[u]?.off;
/** Besoin complet d'une génération pour un usage. */
export const usageNeed = (u: MediaUsage, extra: Partial<MediaNeed> = {}): MediaNeed => ({ kind: USAGE_INFO[u].kind, ...USAGE_INFO[u].need, ...extra, usage: u });

/** Besoin d'une génération : ce que le modèle DOIT savoir faire. */
export type MediaNeed = {
  kind: MediaKind;
  /** Usage de la génération (logo, image produit…) : ses propres principal, secours et mode. */
  usage?: MediaUsage;
  /** Retouche par masque autour du produit réel (fidélité garantie par construction). */
  mask?: boolean;
  /** Images de référence à transmettre (produit, personne). */
  references?: number;
  /** Logo complet : texte du nom dans l'image. */
  text?: boolean;
  /** Fond transparent souhaité (sinon retiré ensuite par le studio). */
  transparent?: boolean;
  /** Vidéo à partir d'une image (true) ou d'un texte seul (false). */
  imageToVideo?: boolean;
  audio?: boolean;
  people?: boolean;
};

export type MediaAdmin = { enabled?: boolean; confirmedAt?: number };
export const mediaAdmin = (): Record<string, MediaAdmin> => getJsonSetting<Record<string, MediaAdmin>>("ai.media.models", {});
export type MediaMode = "manual" | "auto";
export const mediaMode = (kind: MediaKind): MediaMode => (getJsonSetting<Partial<Record<MediaKind, MediaMode>>>("ai.media.mode", {})[kind] === "auto" ? "auto" : "manual");

/** Principal : route de l'administration (ou défaut du studio). */
export function mediaPrimary(kind: MediaKind): { provider: string; model: string } {
  const r = getJsonSetting<Partial<Record<TaskId, { provider: string; model: string }>>>("ai.routes", {})[MEDIA_TASK[kind]];
  if (r?.provider && r.model && !quitte(`${r.provider}:${r.model}`)) return { provider: r.provider, model: r.model };
  // Une image, sans choix de l'administration : celle de SINA (un seul réglage pour toutes). Avant le 23 décembre 2026, une clé
  // Alibaba active mettait Qwen-Image à cette place, que le code remplaçait ensuite par OpenAI.
  if (kind === "image") return routeDesImagesDeSina();
  // Défaut du studio : le mieux classé qui est UTILISABLE ; sinon le défaut historique, pour qu'une génération ne reste
  // jamais sans modèle.
  const ds = MEDIA_MODELS.filter((m) => m.kind === kind && m.defaultFor === "primary").sort((a, b) => (b.defaultRank ?? 0) - (a.defaultRank ?? 0));
  const d = ds.find((m) => (m.defaultRank ?? 0) > 0 && mediaStatus(m).usable) ?? ds.find((m) => !m.defaultRank) ?? ds[0];
  return { provider: d!.provider, model: d!.model };
}

/** Secours choisi par l'administration (« fournisseur:modèle »), null s'il n'y en a pas. */
export function mediaBackup(kind: MediaKind): { provider: string; model: string } | null {
  const v = getJsonSetting<Partial<Record<MediaKind, string>>>("ai.media.backup", {})[kind];
  if (!v || quitte(v)) return null;
  const [provider, ...rest] = v.split(":");
  return { provider, model: rest.join(":") };
}

export type MediaStatus = { key: string; usable: boolean; confirmed: boolean; enabled: boolean; connected: boolean; reasons: string[] };

/** Mise hors service passée (date d'arrêt annoncée par le fournisseur). */
export const shutDown = (m: MediaModel, now = Date.now()) => !!m.shutdown && Date.parse(m.shutdown) <= now;

/**
 * Un modèle est UTILISABLE seulement si : un adaptateur réel existe dans le studio, sa clé est active, il n'est pas
 * arrêté, son tarif est renseigné et valide (coût maximal borné), et ses informations sont vérifiées (documentation
 * officielle) ou confirmées par l'administration. Activé : retenu par le mode automatique (et comme secours).
 */
export function mediaStatus(m: MediaModel, admin: Record<string, MediaAdmin> = mediaAdmin()): MediaStatus {
  const key = `${m.provider}:${m.model}`;
  const a = admin[key] ?? {};
  const reasons: string[] = [];
  const connected = !!activeProviderKey(m.provider);
  if (!m.adapter) reasons.push(L("pas encore utilisable dans le Studio", "not usable in the Studio yet"));
  if (!connected) reasons.push(L("clé absente ou désactivée", "key missing or disabled"));
  if (shutDown(m)) reasons.push(L(`arrêté par son service d'IA (${m.shutdown})`, `discontinued by its AI service (${m.shutdown})`));
  const p = priceFor(m.provider, m.model);
  if (!p || !priceValid(p)) reasons.push(L("tarif non renseigné", "price not set"));
  else if (!priceUnitFits(m, p.unit)) reasons.push(L(`unité de tarif incompatible (${p.unit})`, `incompatible price unit (${p.unit})`));
  // Vérifié par le fournisseur : confirmé d'office, SAUF un fournisseur payant ajouté récemment (Alibaba), qui attend
  // toujours l'accord explicite de l'administration.
  const confirmed = !shutDown(m) && ((m.verified.id && m.verified.price && !m.adminConfirm) || !!a.confirmedAt);
  if (!confirmed) reasons.push(L("nom exact ou tarif à confirmer", "exact name or price to confirm"));
  const accordee = !videoNonAccordee(m) && !shutDown(m);
  if (videoNonAccordee(m)) reasons.push(L("plus accordé : Veo seulement par Vertex", "no longer approved: Veo only through Vertex"));
  // Activés par défaut : seulement les modèles déjà en service (vérifiés) ; les nouveaux attendent l'administration.
  return { key, usable: reasons.length === 0, confirmed, enabled: accordee && (a.enabled ?? (m.verified.id && m.verified.price && !m.adminConfirm)), connected, reasons };
}

/**
 * Unité de tarif cohérente avec le modèle : une vidéo se paie à la seconde ; une image Gemini ou fal à l'image ;
 * une image OpenAI aux jetons (gpt-image-1) ou à l'image. Une autre unité donnerait un coût maximal faux (jusqu'à
 * 0 € : génération gratuite et illimitée hors enveloppe) — refusée à l'enregistrement et rendue inutilisable.
 */
export function priceUnitFits(m: Pick<MediaModel, "kind" | "provider">, unit: string): boolean {
  if (m.kind === "video") return unit === "video_second";
  return m.provider === "openai" ? unit === "tokens" || unit === "image" : unit === "image";
}

/** Capacité manquante pour ce besoin (null : compatible). */
export function incompatibility(m: MediaModel, n: MediaNeed): string | null {
  // Seul 2.5 Sunburst est verrouillé (logo-policy.ts) : 2.6 Flare sert aussi aux publications et à l'atelier.
  if (estReserveAuxLogos(m.provider, m.model) && n.usage !== "logo") return L("réservé aux logos et à leur planche", "reserved for logos and their board");
  if (m.kind !== n.kind) return L("autre type de média", "other media type");
  const c = m.caps;
  if (n.mask && !c.maskEdit) return L("pas de retouche par masque", "no mask editing");
  // Retouche par masque : branchée dans le studio pour l'API Images d'OpenAI seulement (pixels du produit remis ensuite).
  if (n.mask && m.adapter !== "openai_image") return L("retouche par masque branchée pour OpenAI seulement", "mask editing wired for OpenAI only");
  if (m.needsReference && !(n.references && n.references > 0)) return L("exige une image de référence", "requires a reference image");
  if ((n.references ?? 0) > (c.references ?? 0)) return L(`${n.references} image(s) de référence non acceptée(s)`, `${n.references} reference image(s) not accepted`);
  if (n.text && !c.textInImage) return L("texte dans l'image non fiable", "unreliable text in image");
  if (n.kind === "video") {
    const expected = n.usage ? USAGE_INFO[n.usage].need.imageToVideo : undefined;
    if (expected != null && n.imageToVideo != null && n.imageToVideo !== expected)
      return L("source incompatible avec cet usage vidéo", "input does not match this video use");
    const fromImage = n.imageToVideo ?? expected ?? true;
    if (fromImage && !c.imageToVideo) return L("pas d'image vers vidéo", "no image-to-video");
    if (!fromImage && !c.textToVideo) return L("pas de texte vers vidéo", "no text-to-video");
  }
  if (n.audio && !c.audio) return L("sans son", "no sound");
  if (n.people && !c.people) return L("personnes non prises en charge", "people not supported");
  return null;
}

/** Coût d'une génération typique (micro-euros) au tarif de l'administration, null si inconnu. */
export function typicalCostMicro(m: Pick<MediaModel, "provider" | "model" | "kind" | "typical">): number | null {
  const p = priceFor(m.provider, m.model);
  if (!p || !priceValid(p)) return null;
  let usd: number;
  if (p.unit === "image") usd = p.perImage;
  else if (p.unit === "video_second") usd = p.perSecond * (m.typical.seconds ?? 8);
  else if (p.unit === "call") return null;
  else usd = ((m.typical.inputTokens ?? 2000) * (p.imageInputPerM ?? p.inputPerM) + (m.typical.outputTokens ?? 4160) * (p.imageOutputPerM ?? p.outputPerM)) / 1e6;
  return Math.round(usd * usdToEur() * EUR);
}

export type MediaStats = { calls: number; failures: number; avgCostMicro: number; avgLatencyMs: number | null; avgScore: number | null };

/** Performances observées (90 jours) par modèle : appels, échecs, coût, latence, note de qualité moyenne. */
export function mediaStats(kind: MediaKind): Record<string, MediaStats> {
  try {
    const rows = all<{ m: string; n: number; f: number; c: number | null; l: number | null; s: number | null }>(
      `SELECT a.provider || ':' || a.requested_model m, COUNT(*) n, SUM(CASE WHEN a.status = 'ok' THEN 0 ELSE 1 END) f,
              AVG(CASE WHEN a.status = 'ok' THEN a.cost END) c, AVG(a.latency_ms) l, AVG(q.score) s
         FROM ai_calls a LEFT JOIN quality_checks q ON q.id = a.quality_check_id
        WHERE a.task = ? AND a.created_at > ? GROUP BY m`,
      MEDIA_TASK[kind],
      Date.now() - 90 * 86_400_000,
    );
    return Object.fromEntries(rows.map((r) => [r.m, { calls: r.n, failures: r.f ?? 0, avgCostMicro: Math.round(r.c ?? 0), avgLatencyMs: r.l == null ? null : Math.round(r.l), avgScore: r.s == null ? null : Math.round(r.s * 10) / 10 }]));
  } catch {
    return {};
  }
}

export type MediaChoice = { provider: string; model: string; role: "primary" | "backup" | "auto"; reason: string };

export type SelectOptions = {
  /** Fournisseurs:modèles à écarter (ex. le principal vient d'échouer). */
  exclude?: string[];
  budgetLeftMicro?: number | null;
  /** Remplaçables dans les tests. */
  status?: (m: MediaModel) => MediaStatus;
  stats?: Record<string, MediaStats>;
  mode?: MediaMode;
};

/** Note d'un modèle pour un besoin (mode automatique) : qualité et fidélité d'abord, puis observé, puis coût. */
export function mediaScore(m: MediaModel, n: MediaNeed, est: number | null, maxEst: number, s?: MediaStats): number {
  let score = m.quality * 30;
  if (n.mask && m.caps.maskEdit) score += 10;
  if (n.text && m.caps.textInImage) score += 10;
  if (n.transparent && m.caps.transparent) score += 5;
  if (n.audio && m.caps.audio) score += 10;
  if (s && s.calls >= 3) {
    score -= (s.failures / s.calls) * 40;
    if (s.avgScore != null) score += (s.avgScore - 70) / 2;
  }
  // Coût : départage seulement (au plus 12 points, bien moins qu'un niveau de qualité).
  if (est != null && maxEst > 0) score -= (est / maxEst) * 12;
  if (m.status === "preview") score -= 4;
  return Math.round(score * 10) / 10;
}

/** Classement automatique (premier = choisi) avec la raison d'exclusion des autres. */
export function rankMedia(n: MediaNeed, o: SelectOptions = {}): { model: MediaModel; score: number; est: number | null; excluded: string | null }[] {
  const status = o.status ?? ((m: MediaModel) => mediaStatus(m));
  const stats = o.stats ?? mediaStats(n.kind);
  const cands = MEDIA_MODELS.filter((m) => m.kind === n.kind).map((m) => {
    const st = status(m);
    const s = stats[st.key];
    let excluded: string | null = null;
    if (videoNonAccordee(m)) excluded = L("plus accordé : Veo seulement par Vertex", "no longer approved: Veo only through Vertex");
    else if (!st.usable) excluded = st.reasons[0] ?? "inutilisable";
    else if (!st.enabled) excluded = L("désactivé", "disabled");
    else excluded = incompatibility(m, n);
    if (!excluded && o.exclude?.includes(st.key)) excluded = L("vient d'échouer", "just failed");
    if (!excluded && s && s.calls >= 5 && s.failures / s.calls > 0.3) excluded = L(`trop d'échecs (${s.failures}/${s.calls})`, `too many failures (${s.failures}/${s.calls})`);
    return { model: m, est: typicalCostMicro(m), excluded, s };
  });
  const ok = cands.filter((c) => !c.excluded);
  // Budget restant : un modèle dont la génération dépasse le quart du reste est évité s'il existe une autre option.
  const affordable = ok.filter((c) => o.budgetLeftMicro == null || c.est == null || c.est <= o.budgetLeftMicro / 4);
  const pool = affordable.length ? affordable : ok;
  for (const c of ok) if (!pool.includes(c)) c.excluded = L("trop cher pour le budget restant", "too expensive for the remaining budget");
  const maxEst = Math.max(0, ...pool.map((c) => c.est ?? 0));
  const scored = cands.map((c) => ({ model: c.model, est: c.est, excluded: c.excluded, score: c.excluded ? -Infinity : mediaScore(c.model, n, c.est, maxEst, c.s) }));
  return scored.sort((a, b) => b.score - a.score || (a.est ?? 0) - (b.est ?? 0));
}

/**
 * Modèle d'une génération. Manuel : principal s'il convient, sinon secours compatible ; automatique : meilleur
 * classement. null : aucun modèle utilisable (l'appelant garde alors le comportement historique du Router V2).
 */
export function selectMedia(n0: MediaNeed, o: SelectOptions = {}): MediaChoice | null {
  const u = n0.usage;
  if (u && usageOff(u)) return null;
  const n: MediaNeed = u ? { ...USAGE_INFO[u].need, ...n0 } : n0;
  const mode = o.mode ?? (u ? usageMode(u) : mediaMode(n.kind));
  const status = o.status ?? ((m: MediaModel) => mediaStatus(m));
  if (u === "logo") {
    const m = mediaModel(REQUIRED_LOGO_PROVIDER, REQUIRED_LOGO_MODEL);
    return m && status(m).usable && status(m).enabled && !incompatibility(m, n) && !o.exclude?.includes(`${m.provider}:${m.model}`) ? { provider: m.provider, model: m.model, role: "primary", reason: "modèle logo imposé par le propriétaire" } : null;
  }
  if (mode === "auto") {
    const best = rankMedia(n, o).find((r) => !r.excluded);
    if (best) return { provider: best.model.provider, model: best.model.model, role: "auto", reason: `auto${u ? ` [${u}]` : ""}: ${best.model.label}, score ${best.score}` };
  }
  const fits = (r: { provider: string; model: string } | null, role: "primary" | "backup"): MediaChoice | null => {
    if (!r) return null;
    const m = mediaModel(r.provider, r.model);
    if (!m || videoNonAccordee(m)) return null;
    const key = `${r.provider}:${r.model}`;
    // « Désactiver » vaut aussi pour la vidéo choisie à la main ; une image est toujours faite par OpenAI, l'administration refuse donc de l'éteindre là.
    if (m.kind === "video" && mediaAdmin()[key]?.enabled === false) return null;
    if (o.exclude?.includes(key)) return null;
    const st = status(m);
    if (!st.connected || shutDown(m) || !m.adapter) return null;
    // Le secours doit être utilisable (tarif connu, vérifié) : sa réservation couvre alors son coût.
    if (role === "backup" && !st.usable) return null;
    // Le principal doit être vérifié ou confirmé par l'administration (verrou des nouveaux modèles), quel que soit
    // l'écran qui l'a désigné.
    if (role === "primary" && !st.confirmed) return null;
    if (incompatibility(m, n)) return null;
    return { provider: r.provider, model: r.model, role, reason: `${role === "primary" ? "admin primary" : "admin backup (compatible, price covered)"}${u ? ` [${u}]` : ""}` };
  };
  return fits(u ? usagePrimary(u) : mediaPrimary(n.kind), "primary") ?? fits(u ? usageBackup(u) : mediaBackup(n.kind), "backup");
}

/**
 * Modèle à appeler chez un fournisseur donné : celui choisi pour ce fournisseur (principal ou secours), sinon le
 * modèle historique du studio pour ce fournisseur (comportement inchangé).
 */
export function modelForProvider(provider: string, kind: MediaKind, chosen?: { provider: string; model: string } | null, usage?: MediaUsage): string {
  if (chosen?.provider === provider) return chosen.model;
  const p = usage ? usagePrimary(usage) : mediaPrimary(kind);
  if (p.provider === provider) return p.model;
  // Secours : seulement s'il est utilisable (confirmé, tarifé) — sinon le modèle historique de ce fournisseur.
  const b = usage ? usageBackup(usage) : mediaBackup(kind);
  const bm = b ? mediaModel(b.provider, b.model) : null;
  if (b?.provider === provider && bm && mediaStatus(bm).usable) return b.model;
  const available = MEDIA_MODELS.filter((m) => m.kind === kind && m.provider === provider && !shutDown(m));
  const result = available.find(m => m.legacyDefault) ?? available[0];
  if (!result) throw new Error(L("Aucun modèle utilisable pour ce service d'IA.", "No usable model for this AI service."));
  return result.model;
}
