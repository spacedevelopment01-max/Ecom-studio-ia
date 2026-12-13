import { requirePrice } from "../ai/config";
import { modelStatus, textModel } from "../ai/text-models";
import { modelInfo } from "../orchestrator/capabilities";
import { sinaModels, type SinaModel } from "./models";
import type { SynaMessage } from "./store";

const lists = new Set(["files.list", "files.folders", "videos.list", "posts.list", "catalogue.list"]);

/** Uniquement la restitution finale d'une courte liste déjà lue. La décision appartient au modèle principal.
 * Le serveur contrôle les outils effectivement exécutés. Aucun classifieur ni appel supplémentaire. */
export function simpleInventory(history: SynaMessage[], runId: string) {
  const turn = history.filter((m) => m.runId === runId);
  const [user, plan, ...results] = turn;
  if (user?.role !== "user" || !user.content.text || user.content.text.length > 450 || user.content.attachments?.length ||
      plan?.role !== "assistant" || plan.content.inventoryOnly !== true || plan.content.question || !results.length ||
      results.length > 3 || results.length !== plan.content.actions?.length) return null;
  if (!results.every((r, i) => r.role === "tool" && lists.has(r.content.tool) && r.content.tool === plan.content.actions[i].tool &&
    r.content.ok === true && !r.content.jobs && !r.content.changes && Array.isArray(r.content.data))) return null;
  const data = JSON.stringify(results.map((m) => ({ liste: m.content.tool, donnees: m.content.data })));
  if (data.length > 4800) return null;
  return { request: String(user.content.text), data };
}

type Rate = { inputPerM: number; outputPerM: number };
export function economical(a: Rate, b: Rate) {
  return [a.inputPerM, a.outputPerM, b.inputPerM, b.outputPerM].every((x) => Number.isFinite(x) && x > 0) &&
    b.inputPerM < a.inputPerM && b.outputPerM < a.outputPerM;
}
export function inventoryModel(): SinaModel | null {
  const { strong, craft } = sinaModels();
  if (craft.provider !== strong.provider || craft.model === strong.model || !modelInfo(craft.provider, craft.model)) return null;
  const m = textModel(craft.provider, craft.model);
  if (!m || !modelStatus(m).autoEligible) return null;
  try {
    const a = requirePrice(strong.provider, strong.model), b = requirePrice(craft.provider, craft.model);
    return a.unit === "tokens" && b.unit === "tokens" && economical(a, b) ? craft : null;
  } catch { return null; }
}
