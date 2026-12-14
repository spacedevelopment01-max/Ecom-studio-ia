/** Identifiant de la Responses API. Ne convertir que les réglages de travail, jamais les reçus ni l'historique. */
export const ASTRA_MODEL = "gpt-6.3-astra";
export const ASTRA_KEY = `openai:${ASTRA_MODEL}`;
const previousModel = "gpt-6.2-astra";
const previousKey = `openai:${previousModel}`;

export function currentAstraRoute<T extends { provider: string; model: string }>(route: T): T {
  return route.provider === "openai" && route.model === previousModel ? { ...route, model: ASTRA_MODEL } : route;
}

/** Lecture des anciennes installations. Un choix explicite pour 6.3 prime, y compris une désactivation. */
export function currentAstraSettings<T>(entries: Record<string, T>): Record<string, T> {
  if (!Object.hasOwn(entries, previousKey)) return entries;
  const { [previousKey]: previous, ...current } = entries;
  return { [ASTRA_KEY]: previous, ...current };
}
