import { priceFor, priceValid, pricesCheckedAt, pricesFresh, providerEnabled, providerKey, TEXT_MODEL_LIMITS } from "../ai/config";
import { synaAgentEnabled } from "./enabled";
import { sinaModels } from "./models";

/** Diagnostic réservé à l'administration. Aucun test réseau, secret ou changement de réglage. */
export function sinaConversationStatus() {
  const { model, provider } = sinaModels().strong;
  const price = priceFor(provider, model);
  const access = provider !== "anthropic" ? "unsupported"
    : !providerKey(provider) ? "missing" : providerEnabled(provider) ? "configured" : "disabled";
  return {
    model, provider, enabled: synaAgentEnabled(), access,
    knownLimits: Object.hasOwn(TEXT_MODEL_LIMITS, model),
    validPrice: price?.unit === "tokens" && priceValid(price),
    pricesFresh: pricesFresh(pricesCheckedAt()),
  } as const;
}
