import { withCommunicationStrategy, strategyContent, strategyStamp } from "../strategy-consumption";
import { reviewServiceCommunication } from '../marketing-strategy';
/**
 * Une publication à la fois (Publications › Créer une publication image / vidéo) : même moteur que le calendrier
 * (textes à partir des informations vérifiées, adaptation à chaque réseau, contrôles), pour un seul créneau.
 * Le visuel se fait ensuite avec la production habituelle (gratuite, ou payante après le prix accepté).
 */
import { run } from "../db";
import { L } from "../i18n-server";
import type { Project } from "../projects";
import { createPlanV2 } from "./planner";
import { postsOfPlan } from "./production";
import type { SocialDeps } from "./deps";
import type { Platform } from "./platforms";
import { resolveSubject, type CreativeSubject } from "../creative-subject";
import type { Atom } from "./copy";
import { EditorialSchema, type Editorial } from "./creative-contract";
import { nativeFormatFor, platformSpec } from "./platforms";
import { postVisualAspect } from "./post-aspect";

export type OneKind = "image" | "carousel" | "video";
/** Image : gratuit, image par l'IA (mise en page du studio) ou tout par l'IA. Vidéo : montage gratuit ou plans filmés par l'IA. */
export type OneMode = "free" | "ai_image" | "ai_post" | "ai_video";

export type OneRequest = {
  angleId?:import("../marketing-strategy").AngleId;
  kind: OneKind;
  date: string;
  time: string;
  timezone: string;
  platforms: { platform: Platform; connectionId?: string | null }[];
  /** Thème (pilier de la stratégie) voulu. */
  pillar?: string;
  /** Titre écrit par le client (sinon proposé par le studio). */
  headline?: string;
  lang?: "fr" | "en";
  /** Produit (principal ou du catalogue) ou service choisi par le client pour ce visuel. */
  subject?: CreativeSubject | null;
  /** Création gratuite : le sujet n'est pas demandé à l'écran, c'est le premier de la liste. Le thème choisi passe donc avant lui. */
  sujetParDefaut?: boolean;
  /** Demande du client écrite librement (« comme en conversation ») : l'idée du visuel. */
  request?: string | null;
  caption?: string;
  editorial?: Editorial;
  /** Publication entièrement par l'IA, sans texte du client : la légende s'écrit avec l'image, dans le même appel (`ai-post.ts`). */
  legendeParIA?: boolean;
};

/** La matière d'un sujet choisi : son nom, ce que le client en a dit, son prix. */
function matiereDuSujet(p: Project, s: CreativeSubject | null | undefined): Atom[] | undefined {
  if (!s) return undefined;
  const x = resolveSubject(p, s); if (!x) return undefined;
  const premiere = (t: string) => (t.split(/(?<=[.!?])\s/)[0] ?? "").trim(), service = x.kind === "service" ? p.services.services.find((v) => v.name.trim() === x.key) : null;
  return [{ key: `sujet:${x.key}`.slice(0, 80), a: x.name, b: premiere(x.summary) || service?.price || "", kind: x.kind === "service" ? "svc" : "item" }];
}

/** Mode payant ? (gratuit : aucune dépense, jamais d'IA). */
export const paidMode = (m: OneMode) => m !== "free";

/**
 * Combien d'images ou de vidéos sont vraiment créées : les réseaux qui prennent le même format (Instagram et Facebook en portrait, Instagram et
 * TikTok en vertical) reçoivent la même, payée une fois. Un carrousel est composé pour chaque réseau.
 */
export const creationsDistinctes = (kind: OneKind, networks: readonly string[]): number =>
  kind === "carousel" ? networks.length : new Set(networks.map((n) => postVisualAspect({ network: n, format: nativeFormatFor(n as Platform, kind) }))).size;

/** Coût avant création (micro-euros) : une production par format demandé (`networks` : les réseaux, ou un nombre déjà compté). `cost` : coût probable (devis) ou plafond. */
export function quoteOne(kind: OneKind, mode: OneMode, networks: number | readonly string[], cost: SocialDeps["estimate"], pages=1): number {
  if (!paidMode(mode)) return 0;
  // Image : toujours une publication entière par l'IA (l'ancien « ai_image » est traité de la même façon).
  const unit = kind === "video" ? cost("video") : cost("ai_post");
  return unit * Math.max(1, typeof networks === "number" ? networks : creationsDistinctes(kind, networks)) * (kind==="carousel"?Math.max(2,pages):1);
}

/** Paramètres de production correspondant au mode choisi. */
export function produceParams(kind: OneKind, mode: OneMode): { allowPaid: boolean; aiBackground?: boolean; aiImages?: number } {
  if (!paidMode(mode)) return { allowPaid: false };
  if (kind === "video") return { allowPaid: true };
  return { allowPaid: true, aiImages: 60 };
}

/** Crée la publication (une par réseau choisi, même idée adaptée à chacun) ; renvoie ses identifiants. */
export function createOnePost(p: Project, r: OneRequest): { planId: string; ids: string[]; warnings: string[] } {
  return withCommunicationStrategy(p.id,()=>createOneInScope(p,r),{angleId:r.angleId});
}
function createOneInScope(p:Project,r:OneRequest):ReturnType<typeof createOnePost>{
  if(r.kind==="carousel" && r.platforms.some(x=>!platformSpec(x.platform).formats.includes("carousel")))throw new Error(L("Choisissez un réseau compatible avec les carrousels.", "Choose a network that accepts carousels."));
  if(r.editorial)EditorialSchema.parse(r.editorial);
  const res = createPlanV2(p, {
    startDate: r.date,
    endDate: r.date,
    perDay: 1,
    slots: [r.time],
    timezone: r.timezone,
    platforms: r.platforms,
    distribution: "all",
    formatMix: r.kind === "video" ? { video: 100 } : r.kind==="carousel"?{carousel:100}:{ image: 100 },
    theme: r.pillar,
    lang: r.lang,
    ...(r.caption == null && r.subject ? { [r.sujetParDefaut && r.pillar ? "repli" : "matiere"]: matiereDuSujet(p, r.subject) } : {}),
  });
  const ids = postsOfPlan(res.planId);
  if (r.legendeParIA && r.caption == null && ids.length) run(`UPDATE posts SET brief = json_set(COALESCE(brief, '{}'), '$.legendeAEcrire', json('true')) WHERE plan_id = ?`, res.planId);
  const head = r.headline?.trim();
  if (head && ids.length) run(`UPDATE posts SET title = ?, brief = json_set(COALESCE(brief, '{}'), '$.headline', ?, '$.titreDuClient', json('true')) WHERE plan_id = ?`, head.slice(0, 120), head.slice(0, 120), res.planId);
  if (r.subject && ids.length) run(`UPDATE posts SET brief = json_set(COALESCE(brief, '{}'), '$.subject', json(?)) WHERE plan_id = ?`, JSON.stringify(r.subject), res.planId);
  const ask = r.request?.trim();
  if (ask && ids.length) run(`UPDATE posts SET brief = json_set(COALESCE(brief, '{}'), '$.request', ?) WHERE plan_id = ?`, ask, res.planId);
  if (r.caption!=null) run("UPDATE posts SET caption=? WHERE plan_id=?",r.caption,res.planId);
  if (r.editorial) run("UPDATE posts SET brief=json_set(COALESCE(brief,'{}'),'$.editorial',json(?)) WHERE plan_id=?",JSON.stringify(r.editorial),res.planId);
  if(r.pillar)run("UPDATE posts SET pillar=? WHERE plan_id=?",r.pillar,res.planId);
  // Le sujet, la demande ou le thème posés après coup changent la publication : sans nouvelle trace, elle était refusée à la création de son
  // image (« relève d'un ancien angle », 23 décembre 2026, en choisissant simplement un service).
  if (!head && r.caption == null) for (const postId of ids) strategyContent(p.id, "post", postId, { stamp: strategyStamp(p.id) });
  if (head || r.caption != null) for (const postId of ids) {
    // The explicit creation request attaches this exact client copy to its chosen communication angle.
    // Keep it protected without erasing its provenance. Publishing still requires native approval.
    // Une boutique aussi : sans cela, une publication écrite par le client avec son angle du moment était refusée à la création de son
    // image (« relève d'un ancien angle », 22 décembre 2026).
    strategyContent(p.id, "post", postId, { stamp: strategyStamp(p.id), protected: true });
    reviewServiceCommunication(p.id,'post',postId,r.angleId);
  }
  return { planId: res.planId, ids, warnings: res.warnings };
}
