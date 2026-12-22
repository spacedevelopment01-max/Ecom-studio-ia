import type { PlanId } from "../plans";
export const ANGLE_IDS = [
  "usage",
  "reassurance",
  "expression",
  "discovery",
  "generalist",
] as const;
/**
 * Les trois angles de SINA (lot 3, 16 novembre 2026) : un sûr, un d'émotion, un audacieux. Puis les trois stratégies de la
 * méthode retenue le 28 novembre 2026 (réglage « sina.angles.v2 ») : trois clientèles, aucun rôle imposé.
 */
export const SINA_ANGLE_IDS = ["sur", "emotion", "audacieux", "strategie-1", "strategie-2", "strategie-3"] as const;
export type AngleId = (typeof ANGLE_IDS)[number] | (typeof SINA_ANGLE_IDS)[number];
export type StrategySource = {
  kind: "client" | "confirmed_fact" | "dated_source" | "creative_hypothesis";
  label: string;
  value: string;
  date?: string;
  ref?: string;
};
export type MarketingAngle = {
  id: AngleId;
  title: string;
  audience: string;
  situation: string;
  notPriority: string;
  tension: string;
  motivation: string;
  benefit: string;
  promise: string;
  rationale: string;
  proofs: string[];
  objections: { objection: string; answer: string }[];
  limits: string[];
  tone: string;
  messages: string[];
  exclusions: string[];
  visualDirection: string;
  examples: {
    hero: string;
    subtext: string;
    cta: string;
    advertisement: string;
  };
  communicationChange?: string;
  researchDigest?: string;
  source: "creative_hypothesis";
  sources: StrategySource[];
};
export type ActiveStrategy = {
  id: string;
  projectId: string;
  version: number;
  angleId: AngleId;
  angle: MarketingAngle;
  inputDigest: string;
  activatedAt: number;
};
export type StrategyModule =
  | "theme"
  | "seo"
  | "blog"
  | "image"
  | "video"
  | "advertisement"
  | "campaign"
  | "social"
  | "calendar"
  | "identity"
  | string;
export type StrategyContent = {
  module: StrategyModule;
  contentId: string;
  strategyId: string | null;
  version: number | null;
  angleId: AngleId | null;
  inputDigest: string;
  protected: boolean;
  published: boolean;
  scheduled: boolean;
  aligned: boolean;
  contentFingerprint?:string;
  retainedPaths?: string[];
  reason:
    | "aligned"
    | "legacy_unreviewed"
    | "previous_angle"
    | "project_changed"
    | "protected_unreviewed";
};
export type StrategyImpact = {
  module: string;
  total: number;
  reusable: number;
  protected: number;
  published: number;
  scheduled: number;
  needsReview: number;
};
export type StrategyPreparation = {
  researchDigest?: string;
  scope?:"project"|"service_communication";
  id: string;
  projectId: string;
  angleId: AngleId;
  inputDigest: string;
  baseStrategyId: string | null;
  inventoryDigest: string;
  status: "prepared" | "failed" | "activated";
  impact: StrategyImpact[];
  contents: StrategyContent[];
  createdAt: number;
  failure?: string;
  cost: { localPercent: 0; paidWork: "none_authorized"; explanation: string };
};
export type StrategyState = {
  scope: "project" | "service_communication";
  projectId: string;
  offerLabel?: string;
  plan: PlanId | null;
  limit: number;
  angles: MarketingAngle[];
  legacyAngles?: MarketingAngle[];
  authorizedAngles?: MarketingAngle[];
  research?: { status: "understanding_required" | "research_required" | "research_ready" | "ready" | "partial" | "stale"; message: string; sourceCount: number; simulation: boolean; job?: {id:string;status:string;progress:number;message:string} | null };
  usedAngleIds: AngleId[];
  /** Il a choisi, avec SINA, de se passer d'angle. */
  sansAngle?: boolean;
  active: ActiveStrategy | null;
  missingQuestions: { key: string; question: string }[];
  recommendation: { angleId: AngleId; reason: string } | null;
  generalistExplanation: string;
  analysis: {
    method: "local_project_evidence" | "sourced_ai_research";
    researchDigest?: string;
    simulation?: boolean;
    recommendation?: {angleId:AngleId;reason:string} | null;
    currentInputDigest?: string;
    inputDigest: string;
    sources: StrategySource[];
    marketSourcesVerified: boolean;
    limits: string[];
  };
  alignment: StrategyContent[];
  pending: StrategyPreparation | null;
};
