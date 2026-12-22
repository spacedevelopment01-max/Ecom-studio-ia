/**
 * LA DEMANDE DÉPOSÉE (Responses API d'OpenAI en arrière-plan, 28 novembre 2026, méthode des angles retenue par le
 * propriétaire : docs/studio/METHODE-ANGLES-RETENUE.md). Une recherche approfondie ou une création longue prend 4 à
 * 6 minutes ; le relais réseau coupe toute connexion de plus de 5 minutes. La demande est donc DÉPOSÉE une seule fois
 * (`background: true`, donc `store: true`), puis relue par de courtes lectures gratuites, toutes les 30 secondes.
 *
 * Mêmes garde-fous que les autres appels d'IA (llm.ts, web-search.ts) : droits du compte, modèle confirmé et tarifs
 * connus, coût MAXIMAL calculé par l'appelant, plafond de la tâche, réservation avant le dépôt, idempotence par clé,
 * facturation exacte de l'usage constaté (jetons, et recherches comptées à l'appel), trace dans le journal des appels.
 *
 * LA DEMANDE N'EST JAMAIS RENVOYÉE (CLAUDE.md : « Un appel au résultat incertain n'est jamais relancé tout seul ») :
 *  - l'identifiant de la réponse est gardé comme reçu dès le dépôt (`saveProviderReceipt`) ;
 *  - une lecture coupée se refait (rien n'est renvoyé ni repayé) ;
 *  - après une coupure du travailleur (ou une attente trop longue), la même clé reprend la LECTURE de la même réponse ;
 *  - un dépôt dont on ne sait pas s'il est parti (erreur réseau, 5xx) : coût maximal retenu, aucune relance.
 */
import { claimOperationRecovery, EUR, existingOperation, finishOperationRecovery, operationPending, reconcileReservation, recordUsage, release, requestHash, reserve, saveOperationResult, saveProviderReceipt, settleUncertain } from "../billing";
import { PermanentError, UserFacingError } from "../jobs";
import { L } from "../i18n-server";
import { getJsonSetting } from "../settings";
import { assertAiAllowed } from "./access";
import { activeProviderKey, FX_SAFETY, requirePrice, usdToEur, type TaskId } from "./config";
import { bearer } from "./gateway";
import { modelStatus, textModel } from "./text-models";
import { ProviderHttpError } from "./text-providers";
import { assertUnderCostCap, chargeDuStudio, recordCall, redact } from "./trace";

const OPENAI = "https://api.openai.com/v1";

/** Réglages du dépôt et de la relecture (remplaçables par les tests : aucun appel réel). */
export const depotDeps: {
  fetch: typeof fetch;
  attendre: (ms: number) => Promise<void>;
  /** Une lecture toutes les 30 s (méthode figée des essais du 28 novembre 2026). */
  intervalleMs: number;
  /** Au-delà, la tâche s'arrête en gardant l'identifiant : une reprise RELIT la même réponse, sans rien renvoyer. */
  patienceMs: number;
  /** Lectures coupées d'affilée tolérées avant d'arrêter (l'identifiant reste gardé). */
  lecturesRatees: number;
} = { fetch: (...a) => fetch(...a), attendre: (ms) => new Promise<void>((r) => setTimeout(r, ms)), intervalleMs: 30_000, patienceMs: 45 * 60_000, lecturesRatees: 10 };

const EN_COURS = new Set(["queued", "in_progress"]);

/** Ce que le Studio garde d'une réponse (sans la réflexion du modèle) : son texte, ses citations, ses recherches. */
export type ReponseGardee = {
  id: string; status: string; model: string;
  usage: { input: number; cachedInput: number; output: number; reasoning: number };
  texte: string;
  citations: { url: string; titre: string; debut: number; fin: number }[];
  recherches: { statut: string; type: string; requete: string | null; url: string | null; sources: string[] }[];
  incomplet: string | null;
};

/** La forme gardée d'une réponse brute de la Responses API. */
export function reponseGardee(j: any): ReponseGardee {
  let texte = "";
  const citations: ReponseGardee["citations"] = [], recherches: ReponseGardee["recherches"] = [];
  for (const o of j?.output ?? []) {
    if (o?.type === "web_search_call") {
      const a = o.action ?? {};
      const q = a.query ?? (Array.isArray(a.queries) ? a.queries.join(" | ") : null);
      recherches.push({ statut: String(o.status ?? ""), type: String(a.type ?? ""), requete: q ? String(q) : null, url: a.url ? String(a.url) : null, sources: (Array.isArray(a.sources) ? a.sources : []).map((s: any) => String(typeof s === "string" ? s : s?.url ?? "")).filter(Boolean) });
    }
    if (o?.type === "message") for (const c of o.content ?? []) if (c?.type === "output_text") {
      const base = texte.length;
      texte += c.text ?? "";
      for (const an of c.annotations ?? []) if (an?.type === "url_citation" && an.url) citations.push({ url: String(an.url), titre: String(an.title ?? ""), debut: base + Number(an.start_index ?? 0), fin: base + Number(an.end_index ?? 0) });
    }
  }
  const u = j?.usage ?? {};
  return {
    id: String(j?.id ?? ""), status: String(j?.status ?? ""), model: String(j?.model ?? ""),
    usage: { input: Number(u.input_tokens ?? 0), cachedInput: Number(u.input_tokens_details?.cached_tokens ?? 0), output: Number(u.output_tokens ?? 0), reasoning: Number(u.output_tokens_details?.reasoning_tokens ?? 0) },
    texte, citations, recherches, incomplet: j?.incomplete_details?.reason ? String(j.incomplete_details.reason) : null,
  };
}

/** Coût réel d'une réponse (µ€, coefficient compris) : jetons au tarif du modèle, recherches au tarif de l'outil. */
export function coutDeLaReponse(model: string, r: Pick<ReponseGardee, "usage" | "recherches">): number {
  const p = requirePrice("openai", model);
  if (p.unit !== "tokens") throw new PermanentError(L("Le tarif enregistré pour ce modèle n'est pas du bon type : il se compte à la longueur des textes.", "The price saved for this model is of the wrong type: it is counted by text length."));
  const lu = Math.min(r.usage.cachedInput, r.usage.input), tarifLu = p.cachedInputPerM ?? p.inputPerM;
  let usd = ((r.usage.input - lu) * p.inputPerM + lu * tarifLu + r.usage.output * p.outputPerM) / 1e6;
  if (r.recherches.length) {
    const s = requirePrice("openai", "web_search");
    if (s.unit !== "call") throw new PermanentError(L("Le tarif enregistré pour la recherche sur Internet n'est pas correct.", "The price saved for web search isn't correct."));
    usd += r.recherches.length * s.perCall;
  }
  const markup = Math.max(1, getJsonSetting<number>("billing.markup", 1));
  return Math.round(usd * usdToEur() * EUR * markup);
}

/**
 * Borne du coût d'une demande déposée (µ€) : entrée bornée, sortie au plafond envoyé, recherches au plus `appelsMax`, au
 * tarif du modèle, avec la marge de change. Bloquée si le modèle n'est pas confirmé ou si un tarif manque.
 */
export function borneDeLaDemande(model: string, o: { entree: number; sortieMax: number; appelsMax?: number }): number {
  const m = textModel("openai", model);
  if (!m || !modelStatus(m).confirmed) throw new UserFacingError(L(`Le modèle ${model} n'est pas confirmé dans l'administration (nom exact, tarif, limites) : rien n'est lancé.`, `The ${model} model isn't confirmed in the administration (exact name, price, limits): nothing was started.`));
  const p = requirePrice("openai", model);
  if (p.unit !== "tokens") throw new PermanentError(L("Le tarif enregistré pour ce modèle n'est pas du bon type : il se compte à la longueur des textes.", "The price saved for this model is of the wrong type: it is counted by text length."));
  if (o.sortieMax > m.limits.maxOutput) throw new PermanentError(L(`La longueur de réponse permise pour ${model} est mal réglée.`, `The allowed answer length for ${model} is set incorrectly.`));
  if (o.entree > m.limits.flatPriceUpTo) throw new UserFacingError(L("Demande trop longue pour ce modèle : rien n'est lancé.", "Request too long for this model: nothing is started."));
  let usd = (o.entree * p.inputPerM + o.sortieMax * p.outputPerM) / 1e6;
  if (o.appelsMax) {
    const s = requirePrice("openai", "web_search");
    if (s.unit !== "call") throw new PermanentError(L("Le tarif enregistré pour la recherche sur Internet n'est pas correct.", "The price saved for web search isn't correct."));
    usd += o.appelsMax * s.perCall;
  }
  const markup = Math.max(1, getJsonSetting<number>("billing.markup", 1));
  return Math.ceil(usd * usdToEur() * FX_SAFETY * EUR * markup);
}

export type DemandeDeposee = {
  userId: string; projectId: string | null; jobId?: string | null;
  task: TaskId; usageKey: string; promptKey: string;
  /** Corps Responses complet SAUF `background` et `store`, posés ici. */
  corps: Record<string, unknown> & { model: string };
  /** Coût maximal (borne de la demande), réservé avant le dépôt. */
  maxMicro: number;
};

/** La tâche s'arrête en gardant l'identifiant de la réponse : une reprise la RELIT, rien n'est renvoyé. */
export class ReponseEncoreEnCours extends PermanentError {
  constructor(readonly reponseId: string, why: string) {
    super(L(`Ma recherche est toujours en cours (${why}). Je ne la relance pas : je relis la même réponse quand tu me dis de reprendre, sans rien compter deux fois.`, `My research is still running at the provider (${why}). I won't restart it: I'll read the same answer when you tell me to resume, without counting anything twice.`));
    this.name = "ReponseEncoreEnCours";
  }
}

/**
 * L'adresse de lecture d'une réponse déposée. Les ajouts demandés au dépôt (`include`, par exemple les sources de la
 * recherche web) ne sont rendus que s'ils sont redemandés à la lecture : sans eux, la réponse relue n'avait aucune source
 * (essai réel du 28 novembre 2026, champ `sources` vide sur les deux études).
 */
export function adresseDeLecture(id: string, include: readonly string[] = []): string {
  const q = include.map((x) => `include[]=${encodeURIComponent(x)}`).join("&");
  return `${OPENAI}/responses/${encodeURIComponent(id)}${q ? `?${q}` : ""}`;
}
const ajoutsDemandes = (corps: Record<string, unknown>): string[] => (Array.isArray(corps.include) ? corps.include.filter((x): x is string => typeof x === "string") : []);

async function lire(key: string, id: string, include: readonly string[] = []): Promise<any> {
  const r = await depotDeps.fetch(adresseDeLecture(id, include), { method: "GET", headers: bearer(key) });
  if (!r.ok) throw new ProviderHttpError(r.status, `lecture de ${id} refusée (HTTP ${r.status})`);
  return r.json();
}

/**
 * UNE lecture d'une réponse déjà déposée, par son identifiant (GET, jamais un dépôt) : aucune réservation, aucun usage
 * compté, rien de renvoyé au modèle. Sert au rejeu d'un dossier déjà payé (scripts/syna-recette). Un refus (identifiant
 * expiré ou effacé : la copie du fournisseur est effacée après chaque réponse gardée) lève une ProviderHttpError.
 */
export async function relireUneReponse(id: string, include: readonly string[] = []): Promise<any> {
  const key = activeProviderKey("openai");
  if (!key) throw new UserFacingError(L("La clé OpenAI est absente ou désactivée dans l'administration : rien n'est relu.", "The OpenAI key is missing or disabled: nothing is read."));
  return lire(key, id, include);
}

/** Relit la réponse toutes les `intervalleMs`, jusqu'à sa fin ou la patience. Rien n'est jamais renvoyé. */
async function releverJusquAuBout(key: string, id: string, premiere: any | null, include: readonly string[] = []): Promise<any> {
  let j = premiere, ratees = 0;
  const debut = Date.now();
  while (!j || EN_COURS.has(String(j?.status))) {
    if (Date.now() - debut > depotDeps.patienceMs) throw new ReponseEncoreEnCours(id, L(`toujours en cours après ${Math.round(depotDeps.patienceMs / 60_000)} minutes`, "still running"));
    await depotDeps.attendre(depotDeps.intervalleMs);
    try { j = await lire(key, id, include); ratees = 0; }
    catch (e) {
      // Lecture refusée net (identifiant inconnu, clé refusée) : on s'arrête, l'identifiant reste gardé.
      if (e instanceof ProviderHttpError && e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429) throw new ReponseEncoreEnCours(id, L(`lecture refusée (HTTP ${e.status})`, `read refused (HTTP ${e.status})`));
      if (++ratees > depotDeps.lecturesRatees) throw new ReponseEncoreEnCours(id, L("lectures coupées par le réseau", "reads cut by the network"));
    }
  }
  return j;
}

/**
 * Dépose une demande (une seule fois), la relit jusqu'au bout et la facture au réel. Une demande déjà acquise sous la même
 * clé est rendue sans rien payer ; une demande déjà déposée (reçu gardé) est relue, jamais renvoyée.
 */
export async function demandeDeposee(d: DemandeDeposee): Promise<ReponseGardee> {
  const operation = { task: d.task, projectId: d.projectId, usageKey: d.usageKey, requestHash: requestHash(d.corps) };
  const previous = existingOperation(d.userId, operation);
  if (previous?.result) return JSON.parse(previous.result) as ReponseGardee;
  const key = activeProviderKey("openai");
  if (!key) throw new UserFacingError(L("La clé OpenAI est absente ou désactivée dans l'administration : rien n'est lancé.", "The OpenAI key is missing or disabled in the admin settings: nothing is started."));
  const recu = (() => { try { return previous?.provider_receipt ? JSON.parse(previous.provider_receipt) as { reponse?: string } : null; } catch { return null; } })();
  const studio = chargeDuStudio();
  const trace = { userId: d.userId, projectId: d.projectId, jobId: d.jobId, task: d.task, provider: "openai", requestedModel: d.corps.model, unit: "tokens" as const, effort: String((d.corps.reasoning as { effort?: string } | undefined)?.effort ?? "") || null, usageKey: d.usageKey, promptKey: d.promptKey, callTry: 0 };
  const started = Date.now();
  let reservation: string, id: string, premiere: any = null, reprise = false;
  if (previous) {
    // Déjà déposée : on RELIT la même réponse (lecture seule), sans nouvelle réservation ni nouveau dépôt.
    if (!recu?.reponse || !claimOperationRecovery(previous.id)) operationPending();
    reservation = previous.id; id = recu.reponse; reprise = true;
  } else {
    assertAiAllowed(d.userId, d.projectId, studio);
    assertUnderCostCap(d.maxMicro, studio);
    reservation = reserve(d.userId, d.maxMicro, { ...operation, provider: "openai", model: d.corps.model, jobId: d.jobId, studio });
    try {
      const r = await depotDeps.fetch(`${OPENAI}/responses`, { method: "POST", headers: { "content-type": "application/json", ...bearer(key) }, body: JSON.stringify({ ...d.corps, background: true, store: true }) });
      const text = await r.text();
      if (!r.ok) { let msg = text.slice(0, 300); try { msg = String(JSON.parse(text)?.error?.message ?? msg).slice(0, 300); } catch {} throw new ProviderHttpError(r.status, msg); }
      premiere = JSON.parse(text);
      id = String(premiere?.id ?? "");
      if (!id) throw new Error("dépôt sans identifiant");
    } catch (e) {
      const code = e instanceof ProviderHttpError ? e.status : null, refuse = code != null && code >= 400 && code < 500 && code !== 408 && code !== 429;
      const why = redact(`${code != null ? `HTTP ${code} — ` : ""}${String((e as Error)?.message ?? e)}`).slice(0, 200);
      if (refuse) release(reservation, `refus du fournisseur (${code})`); else settleUncertain(reservation, why.slice(0, 160));
      recordCall({ ...trace, latencyMs: Date.now() - started, httpAttempts: 1, status: "error", errorKind: why });
      if (refuse) throw new PermanentError(L(`Le service d'IA a refusé la demande : ${why}`, `The AI service refused the request: ${why}`));
      throw Object.assign(new PermanentError(L(`Résultat incertain du dépôt (${why}) : coût maximal retenu par prudence, aucune relance automatique.`, `Uncertain result of the deposit (${why}): maximum cost kept, no automatic retry.`)), { uncertain: true as const, nature: "texte" as const });
    }
    // L'identifiant gardé dès le dépôt : après une coupure, la réponse est relue au lieu d'être redemandée.
    saveProviderReceipt(reservation, { reponse: id });
  }
  let j: any;
  // La lecture est réservée à ce travail le temps du relevé, puis libérée : une reprise peut relire la même réponse.
  // Les ajouts demandés au dépôt (les sources de la recherche) sont redemandés à chaque lecture.
  try { j = await releverJusquAuBout(key, id, premiere, ajoutsDemandes(d.corps)); }
  finally { finishOperationRecovery(reservation); }
  const r = reponseGardee(j);
  if (r.status === "failed" || r.status === "cancelled") {
    // Rien d'exploitable : le coût réel n'est connu que si l'usage est rendu ; sinon le maximum reste retenu.
    if (r.usage.input || r.usage.output) { try { const c = coutDeLaReponse(d.corps.model, r); recordUsage({ userId: d.userId, projectId: d.projectId, jobId: d.jobId, task: d.task, provider: "openai", model: d.corps.model, unit: "tokens", inputUnits: r.usage.input, outputUnits: r.usage.output, quantity: r.recherches.length, costMicro: c, estimated: false, idempotencyKey: d.usageKey }, { reservationId: reservation }); } catch { settleUncertain(reservation, `réponse ${r.status}`); } }
    else settleUncertain(reservation, `réponse ${r.status} sans usage`);
    recordCall({ ...trace, servedModel: r.model, latencyMs: Date.now() - started, httpAttempts: 1, status: "error", errorKind: `réponse ${r.status} : ${redact(String(j?.error?.message ?? "sans détail")).slice(0, 160)}` });
    throw Object.assign(new PermanentError(L(`Ma recherche n'a pas abouti (${r.status}) : je ne la relance pas d'office.`, `My search didn't succeed (${r.status}): I won't restart it on my own.`)), { uncertain: true as const, nature: "texte" as const });
  }
  let costMicro: number;
  try {
    costMicro = coutDeLaReponse(d.corps.model, r);
    if (previous?.status === "uncertain") reconcileReservation(reservation, costMicro);
    else {
      const b = recordUsage({ userId: d.userId, projectId: d.projectId, jobId: d.jobId, task: d.task, provider: "openai", model: d.corps.model, unit: "tokens", inputUnits: r.usage.input, outputUnits: r.usage.output, quantity: r.recherches.length, costMicro, estimated: false, idempotencyKey: d.usageKey }, { reservationId: reservation });
      recordCall({ ...trace, servedModel: r.model, inputTokens: Math.max(0, r.usage.input - r.usage.cachedInput), cacheReadTokens: r.usage.cachedInput, cacheWriteTokens: 0, outputTokens: r.usage.output, quantity: r.recherches.length, latencyMs: Date.now() - started, httpAttempts: 1, stopReason: r.incomplet ?? r.status, costMicro, estimated: false, usageEventId: b.eventId, billingDedup: b.dedup, status: "ok", details: { depose: true, reprise, recherches: r.recherches.length } });
    }
  } catch (e) {
    settleUncertain(reservation, `comptabilisation impossible : ${String((e as Error)?.message ?? e).slice(0, 120)}`);
    throw Object.assign(new PermanentError(redact(String((e as Error)?.message ?? e))), { uncertain: true as const, nature: "texte" as const });
  }
  saveOperationResult(reservation, r);
  // Gardée chez nous : la copie du fournisseur est effacée (un effacement raté ne change rien).
  try { await depotDeps.fetch(`${OPENAI}/responses/${encodeURIComponent(id)}`, { method: "DELETE", headers: bearer(key) }); } catch { /* effacement facultatif */ }
  return r;
}
