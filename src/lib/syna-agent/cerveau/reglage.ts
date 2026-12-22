/**
 * LE CERVEAU DE SINA, ses réglages (22 décembre 2026). Un seul réglage d'administration, « sina.cerveau » :
 *  - mode « natif » (par défaut) : la conversation libre, avec de vrais outils et sa réflexion gardée d'un pas à l'autre ;
 *  - mode « formulaire » : l'ancien cerveau (un objet à remplir à chaque pas), gardé comme secours tant que le nouveau n'a
 *    pas réussi son essai réel, puis retiré.
 *  - model, effort : le modèle qui pense, le même pour tous les forfaits (décision du propriétaire).
 *
 * Opus 5.6 remplace Opus 5.5 au même prix. Son fournisseur garde les échanges 30 jours pour ce modèle (condition
 * d'accès, dite au propriétaire). L'effort ne change jamais en cours de conversation : le changer effacerait la mémoire du
 * fil chez le fournisseur et la ferait repayer.
 */
import { getJsonSetting } from "../../settings";
import { activeProviderKey } from "../../ai/config";
import { SINA_AGENT_SETTING, usesOpenAIAgents } from "../models";

export const CERVEAU_SETTING = "sina.cerveau";
export type Effort = "low" | "medium" | "high" | "xhigh" | "max";
export type Cerveau = { mode: "natif" | "formulaire"; model: string; effort: Effort };
export const CERVEAU: Cerveau = { mode: "natif", model: "claude-opus-5-6", effort: "medium" };
const EFFORTS: Effort[] = ["low", "medium", "high", "xhigh", "max"];

export function cerveauDeSina(): Cerveau {
  const s = getJsonSetting<Partial<Cerveau> | null>(CERVEAU_SETTING, null) ?? {};
  return {
    mode: s.mode === "formulaire" ? "formulaire" : "natif",
    model: typeof s.model === "string" && /^claude-[\w.-]+$/.test(s.model) ? s.model : CERVEAU.model,
    effort: EFFORTS.includes(s.effort as Effort) ? s.effort as Effort : CERVEAU.effort,
  };
}

/**
 * Le cerveau choisi : le nouveau par défaut ; « agents » si l'administration a écrit exprès OpenAI Agents (le choix écrit
 * l'emporte) ; « formulaire » si l'ancien est remis comme secours.
 */
export function cerveauChoisi(): "natif" | "agents" | "formulaire" {
  if (getJsonSetting<unknown>(SINA_AGENT_SETTING, null) === true) return "agents";
  if (cerveauDeSina().mode === "natif") return "natif";
  return usesOpenAIAgents() ? "agents" : "formulaire";
}

/** Le nouveau cerveau répond-il ? Sans clé Anthropic active, l'ancien chemin répond et dit ce qui manque. */
export const cerveauNatif = (): boolean => cerveauChoisi() === "natif" && !!activeProviderKey("anthropic");
