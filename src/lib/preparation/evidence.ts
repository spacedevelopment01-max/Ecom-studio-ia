import { L } from "@/lib/i18n-server";
import { one } from "../db";
import type { ApiEvidence, Brief } from "./types";
import { routeLlm } from "../ai/llm";
import { activeProviderKey } from "../ai/config";
import { textModel } from "../ai/text-models";
export function assertAnalysisRoute(withPhotos: boolean) {
  const route = routeLlm({ task: "vision_analysis", ...(withPhotos ? { images: [{ data: Buffer.alloc(1), label: "Vérification locale de capacité, aucun appel" }] } : {}) });
  const provider = route.provider;
  if (provider !== "anthropic" && provider !== "openai" && provider !== "google") throw new Error(L("Aucun modèle d'IA ne peut lire ces documents pour l'instant : l'étape attend.", "No AI model can read these documents right now: the step is waiting."));
  const model = textModel(provider, route.model);
  if (!activeProviderKey(provider) || !model || (withPhotos && !model.vision)) throw new Error(L("La lecture par l'IA n'est pas disponible : l'étape attend, vos informations sont gardées.", "AI reading isn't available: the step is waiting, your information is kept."));
}
/** Preuve issue du journal serveur, jamais du simple fournisseur choisi dans l'administration. */
import { budgetPctOf } from "../ai/budget-pct";
export function apiEvidence(projectId: string, usageKey: string, vision = false): ApiEvidence {
  const row = one<{ provider: string; model: string; usage_key: string; created_at: number }>(
    "SELECT provider,COALESCE(served_model,requested_model) model,usage_key,created_at FROM ai_calls WHERE project_id=? AND usage_key IN (?,?,?,?) AND status='ok' ORDER BY created_at DESC,rowid DESC LIMIT 1", projectId, usageKey, `${usageKey}:fix1`, `${usageKey}:fix2`, `${usageKey}:fix3`,
  );
  if (!row) throw new Error(L("La réponse de l'IA n'est pas arrivée correctement : l'étape attend, vos informations sont gardées.", "The AI's answer didn't arrive properly: the step is waiting, your information is kept."));
  // Consommation constatée (#204) : tous les appels de cette demande (reprises internes comprises), coût enregistré.
  const spent = one<{ n: number; cost: number }>("SELECT COUNT(*) n, COALESCE(SUM(cost),0) cost FROM ai_calls WHERE project_id=? AND usage_key IN (?,?,?,?)", projectId, usageKey, `${usageKey}:fix1`, `${usageKey}:fix2`, `${usageKey}:fix3`)!;
  const userId = one<{ user_id: string }>("SELECT user_id FROM projects WHERE id=?", projectId)?.user_id;
  const spentPct = userId ? budgetPctOf(userId, spent.cost, projectId) : null;
  return { provider: row.provider, model: row.model, usageKey: row.usage_key, vision, at: row.created_at, calls: spent.n, spentMicro: spent.cost, spentPct: spentPct != null && Number.isFinite(spentPct) ? spentPct : null };
}
export {analyzed} from "./understanding";
