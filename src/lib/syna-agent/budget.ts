/**
 * Budget autorisé du fil SINA : il couvre les RÉPONSES de SINA (ses pas de réflexion). Chaque création payante (identités,
 * logos, angles, thème, photos…) passe en plus par la carte d'accord du client (prix d'abord, accord écrit) : son coût
 * n'entame pas ce budget, sinon SINA ne pourrait plus répondre après une création approuvée.
 */
import { all, now, one, run } from "../db";
import { depensesDeLaTache, montantsTacheSql } from "../ai/trace";
import { pctBaseFor } from "../ai/budget-pct";
import { pendingSubscriptions } from "../project-billing";
import { pctOfBudget, pctToMicro } from "../budget-pct";
import { authorizedBudget, setAuthorizedBudget } from "./store";

/**
 * Dépense engagée d'une tâche, comptée au CLIENT : mêmes règles que le plafond natif (réservations, usages, appels), sans
 * les reprises à la charge du Studio (deux plafonds, 23 novembre 2026 : elles ne touchent jamais son budget ni le reste de
 * sa carte).
 */
export function jobSpentMicro(jobId: string): number {
  return depensesDeLaTache(jobId).client;
}

export function trackJob(conversationId: string, runId: string, jobId: string, kind: "agent" | "native") {
  run("INSERT OR IGNORE INTO syna_jobs(conversation_id,job_id,run_id,kind,created_at) VALUES(?,?,?,?,?)", conversationId, jobId, runId, kind, now());
}

/** Un seul relevé par décision. Ne jamais le conserver entre deux appels facturables. */
function expenses(conversationId: string, runId?: string) {
  type Row = { run_id: string; kind: "agent" | "native"; total: number; studio: number };
  const rows = all<Row>(
    `SELECT j.run_id, j.kind, ${montantsTacheSql("job_id=j.job_id")}
     FROM syna_jobs j WHERE j.conversation_id=?`, conversationId,
  );
  const totals = { agent: 0, native: 0, currentAgent: 0, currentNative: 0 };
  for (const row of rows) {
    const client = row.total - Math.min(row.total, row.studio);
    totals[row.kind] += client;
    if (row.run_id === runId) totals[row.kind === "agent" ? "currentAgent" : "currentNative"] += client;
  }
  return totals;
}

export function conversationSpentMicro(conversationId: string, kind?: "agent" | "native"): number {
  const spent = expenses(conversationId);
  return kind ? spent[kind] : spent.agent + spent.native;
}

/**
 * Le reste d'un accord donné sur la carte (essai réel du 16 novembre 2026 : juste après un site payé avec l'accord du
 * client, « Budget des réponses de SINA atteint » ; elle n'a pu ni présenter son site ni dire ses défauts).
 * Le client a accepté par écrit une dépense « au plus » : ce que la création n'a pas dépensé de ce plafond sert à en
 * rendre compte, dans la même demande, et rien d'autre. Création + compte rendu ne dépassent donc jamais le plafond
 * accepté ; aucune dépense non accordée n'est permise (sans carte acceptée dans la demande, le reste est nul).
 */
function remainder(conversationId: string, runId: string, spent: ReturnType<typeof expenses>, authorized: number): number {
  const events = all<{ content_json: string }>("SELECT content_json FROM syna_messages WHERE conversation_id=? AND run_id=? AND role='event'", conversationId, runId)
    .map((m) => { try { return JSON.parse(m.content_json) as { kind?: string; pendingId?: string; pending?: { id?: string; reason?: string; costMaxMicro?: number } }; } catch { return {}; } });
  const approved = new Set(events.filter((e) => e.kind === "approved" && e.pendingId).map((e) => e.pendingId!));
  // Une carte peut être réaffichée après une reprise. Un même identifiant ne confère qu'un seul accord.
  const cards = new Map<string, number>();
  for (const { kind, pending: p } of events) {
    if (kind !== "confirmation" || p?.reason !== "cost" || !p.id || !approved.has(p.id)) continue;
    const value = Number(p.costMaxMicro);
    cards.set(p.id, Math.min(cards.get(p.id) ?? Infinity, Number.isSafeInteger(value) && value > 0 ? value : 0));
  }
  const ceiling = [...cards.values()].reduce((sum, value) => sum + value, 0);
  const beyond = Math.min(spent.currentAgent, Math.max(0, spent.agent - authorized));
  return Math.max(0, ceiling - spent.currentNative - beyond);
}

export function approvedRemainderMicro(conversationId: string, runId: string): number {
  return remainder(conversationId, runId, expenses(conversationId, runId), authorizedBudget(conversationId) ?? 0);
}

/** Ce que SINA peut encore dépenser pour répondre dans cette demande : le budget des réponses, plus le reste d'un accord. */
export function replyAllowanceMicro(_userId: string, _projectId: string | null, conversationId: string, runId: string): number {
  const spent = expenses(conversationId, runId);
  const authorized = authorizedBudget(conversationId) ?? 0;
  return Math.max(0, authorized - spent.agent) + remainder(conversationId, runId, spent, authorized);
}

/** Budget par défaut des réponses de SINA : 10 % du budget IA du forfait, modifiable par le client dans le fil. */
export const DEFAULT_BUDGET_PCT = 10;

/** Le brouillon a son propre abonnement, souvent distinct de l'identifiant du compte.
 * On relit le propriétaire et la disponibilité avant chaque exécution, y compris après un redémarrage.
 * Si un choix enregistré disparaît, on ne bascule jamais sur le budget d'un autre projet. */
export function draftSubscriptionKey(userId: string, conversationId: string): string | null {
  const draft = one<{ selected: string | null }>(
    "SELECT json_extract(state_json,'$.subscriptionKey') selected FROM agent_conversations WHERE id=? AND user_id=? AND project_id IS NULL",
    conversationId, userId);
  if (!draft) return null;
  const free = pendingSubscriptions(userId);
  return (draft.selected ? free.find((s) => s.user_id === draft.selected) : free[0])?.user_id ?? null;
}

function threadBase(userId: string, projectId: string | null, conversationId: string): number {
  if (projectId) return pctBaseFor(userId, projectId);
  const key = draftSubscriptionKey(userId, conversationId);
  return key ? pctBaseFor(key) : 0;
}

export function budgetState(userId: string, projectId: string | null, conversationId: string) {
  const authorized = authorizedBudget(conversationId);
  const { agent, native } = expenses(conversationId);
  const remainingMicro = Math.max(0, (authorized ?? 0) - agent);
  const base = threadBase(userId, projectId, conversationId);
  const pct = (m: number | null) => {
    if (m == null) return null;
    const value = pctOfBudget(m, base);
    if (value == null) return null;
    // Rendre le pourcentage saisi (10 au lieu de 9,9999994) uniquement si sa conversion
    // redonne exactement le même montant, au micro-euro près.
    const short = Math.round(value * 100) / 100;
    return pctToMicro(short, base) === m ? short : value;
  };
  return {
    authorizedMicro: authorized, spentMicro: agent + native, remainingMicro,
    authorizedPct: pct(authorized), spentPct: pct(agent + native),
    repliesPct: pct(agent), creationsPct: pct(native), remainingPct: pct(remainingMicro),
  };
}

/** Le client fixe son budget en % du budget IA de son forfait (conversion par le barème natif). */
export function authorizeBudgetPct(userId: string, projectId: string | null, conversationId: string, pct: number) {
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) throw new Error("budget_pct_invalid");
  const base = threadBase(userId, projectId, conversationId);
  if (!projectId && !base) throw new Error("budget_unavailable");
  const micro = pctToMicro(pct, base);
  if (micro == null || !Number.isFinite(micro)) throw new Error("budget_unavailable");
  setAuthorizedBudget(conversationId, micro);
  return budgetState(userId, projectId, conversationId);
}
