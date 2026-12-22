import { priceFor, priceValid, pricesCheckedAt, pricesFresh, providerEnabled, providerKey, TEXT_MODEL_LIMITS } from "../ai/config";
import { synaAgentEnabled } from "./enabled";
import { SINA_AGENT, sinaModels } from "./models";
import { cerveauChoisi, cerveauDeSina } from "./cerveau/reglage";
import { modelStatus, textModel } from "../ai/text-models";

/** Diagnostic réservé à l'administration. Aucun test réseau, secret ou changement de réglage. */
export function sinaConversationStatus() {
  const cerveau = cerveauChoisi(), agents = cerveau === "agents";
  const { model, provider } = agents ? SINA_AGENT : cerveau === "natif" ? { provider: "anthropic" as const, model: cerveauDeSina().model } : sinaModels().strong;
  const entry = textModel(provider, model);
  const price = priceFor(provider, model);
  const access = (!agents && provider !== "anthropic") || (agents && (!entry || !modelStatus(entry).enabled)) ? "unsupported"
    : !providerKey(provider) ? "missing" : providerEnabled(provider) ? "configured" : "disabled";
  return {
    model, provider, agents, cerveau, enabled: synaAgentEnabled(), access,
    knownLimits: agents ? !!entry : Object.hasOwn(TEXT_MODEL_LIMITS, model),
    validPrice: price?.unit === "tokens" && priceValid(price),
    pricesFresh: pricesFresh(pricesCheckedAt()),
  } as const;
}
