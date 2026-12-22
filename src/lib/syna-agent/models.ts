/**
 * Les modèles de SINA, à un seul endroit. « fort » : partout où elle décide, conseille ou juge, donc toute sa
 * conversation et le cœur de ses créations ; « métier » : le travail de fond plus répétitif (études, vérifications).
 * Le niveau ne dépend jamais du forfait du client. Modifiable sans code par le réglage « sina.brand_chain » (strong,
 * craft), le même que celui de la chaîne de la marque : un seul réglage pour tout SINA.
 */
import { getJsonSetting } from "../settings";
import { studioCodespaceUrl } from "../codespace";
import { ASTRA_MODEL } from "../ai/astra";

/** Le mode Agents est présélectionné uniquement dans l'essai privé, réglable par l'administration. */
export const SINA_AGENT_SETTING = "sina.openaiAgents";
export const usesOpenAIAgents = () => getJsonSetting<unknown>(SINA_AGENT_SETTING, !!studioCodespaceUrl()) === true;
export const SINA_AGENT = { provider: "openai", model: ASTRA_MODEL } as const;

export type SinaModel = { provider: "anthropic"; model: string; effort: "low" | "medium" | "high" };

export const DEFAULT_MODELS: { strong: SinaModel; craft: SinaModel } = {
  strong: { provider: "anthropic", model: "claude-opus-5-5", effort: "medium" },
  craft: { provider: "anthropic", model: "claude-sonnet-5-5", effort: "medium" },
};

/**
 * La nouvelle chaîne des angles (méthode retenue le 28 novembre 2026, réglage figé, docs/studio/METHODE-ANGLES-RETENUE.md) :
 * la recherche et la création chez OpenAI, en arrière-plan. Toute modification passe par un essai côte à côte avec ce
 * réglage (décision du propriétaire : « Ne modifie pas cette configuration sans test comparatif »). Les deux vérifications
 * sont faites par d'autres modèles (sinaModels : « métier » pour l'étude, « fort » pour les stratégies).
 */
// Correction du propriétaire (28 novembre 2026) : « La recherche par sol pas par astra ». Même modèle pour la recherche et
// la création, tous les autres réglages de la recherche gardés ; jamais encore essayé ainsi : à mesurer à l'essai réel.
export const ANGLES_V2_MODELS = {
  recherche: { provider: "openai", model: "gpt-6.2-sol", effort: "high" },
  creation: { provider: "openai", model: "gpt-6.2-sol", effort: "max" },
} as const;

export function sinaModels(): { strong: SinaModel; craft: SinaModel } {
  const s = getJsonSetting<Partial<{ strong: Partial<SinaModel>; craft: Partial<SinaModel> }>>("sina.brand_chain", {});
  return { strong: { ...DEFAULT_MODELS.strong, ...(s?.strong ?? {}) }, craft: { ...DEFAULT_MODELS.craft, ...(s?.craft ?? {}) } };
}
