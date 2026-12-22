/**
 * Budget autorisé du fil SINA : il couvre les RÉPONSES de SINA (ses pas de réflexion). Chaque création payante (identités,
 * logos, angles, thème, photos…) passe en plus par la carte d'accord du client (prix d'abord, accord écrit) : son coût
 * n'entame pas ce budget, sinon SINA ne pourrait plus répondre après une création approuvée.
 *
 * AU MOIS (22 décembre 2026). Le projet n'a qu'un fil pour toute sa vie, et ses réponses étaient comptées depuis le premier
 * jour : après quelques semaines de conversation, SINA se serait tue pour toujours. Elles se comptent maintenant depuis le
 * début du mois du client (la même période que son budget d'IA, `currentPeriod`), et repartent de zéro avec lui.
 */
import { all, now, one, run } from "../db";
import { depensesDeLaTache, montantsTacheSql } from "../ai/trace";
import { pctBaseFor } from "../ai/budget-pct";
import { accountKeyFor, pendingSubscriptions } from "../project-billing";
import { currentPeriod } from "../billing";
import { pctOfBudget, pctToMicro } from "../budget-pct";
import { setAuthorizedBudget } from "./store";
import { cerveauNatif } from "./cerveau/reglage";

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

/** À qui est ce fil, et le début de son mois (0 : aucun abonnement, donc aucune période). */
function mois(conversationId: string): { userId: string; projectId: string | null; debut: number; fin: number | null } | null {
  const c = one<{ user_id: string; project_id: string | null }>("SELECT user_id,project_id FROM agent_conversations WHERE id=?", conversationId);
  if (!c) return null;
  const key = c.project_id ? accountKeyFor(c.user_id, c.project_id) : draftSubscriptionKey(c.user_id, conversationId);
  const p = key ? currentPeriod(key) : null;
  return { userId: c.user_id, projectId: c.project_id, debut: p?.start ?? 0, fin: p?.end ?? null };
}

/** Un seul relevé par décision. Ne jamais le conserver entre deux appels facturables. `depuis` : le début du mois du client. */
function expenses(conversationId: string, runId?: string, depuis = 0) {
  type Row = { run_id: string; kind: "agent" | "native"; created_at: number; total: number; studio: number };
  const rows = all<Row>(
    `SELECT j.run_id, j.kind, j.created_at, ${montantsTacheSql("job_id=j.job_id")}
     FROM syna_jobs j WHERE j.conversation_id=? AND (j.created_at>=? OR j.run_id=?)`, conversationId, depuis, runId ?? "",
  );
  const totals = { agent: 0, native: 0, currentAgent: 0, currentNative: 0 };
  for (const row of rows) {
    const client = row.total - Math.min(row.total, row.studio);
    if (row.created_at >= depuis) totals[row.kind] += client;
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
  const m = mois(conversationId);
  return remainder(conversationId, runId, expenses(conversationId, runId, m?.debut), autorise(conversationId, m) ?? 0);
}

/** Ce que SINA peut encore dépenser pour répondre dans cette demande : le budget des réponses, plus le reste d'un accord. */
export function replyAllowanceMicro(_userId: string, _projectId: string | null, conversationId: string, runId: string): number {
  const m = mois(conversationId), spent = expenses(conversationId, runId, m?.debut);
  const authorized = autorise(conversationId, m) ?? 0;
  return Math.max(0, authorized - spent.agent) + remainder(conversationId, runId, spent, authorized);
}

/** Budget par défaut des réponses de SINA : 10 % du budget IA du forfait, modifiable par le client dans le fil. */
export const DEFAULT_BUDGET_PCT = 10;
/**
 * Avec le nouveau cerveau, parler avec elle EST le service : trois dixièmes de son mois lui sont réservés tant qu'il n'a rien
 * choisi, et le reste va à ses créations. Arrivée là, elle demande une fois, et « oui » lui en laisse un dixième de plus,
 * pour ce mois-ci seulement.
 */
export const PART_DES_REPONSES_PCT = 30, RALLONGE_PCT = 10;

/** Ce que ses réponses peuvent prendre ce mois-ci : sa part, ou celle qu'il a choisie, et ses « oui, continue » du mois. */
function autorise(conversationId: string, m = mois(conversationId)): number | null {
  const b = one<{ authorized_micro: number; choisi: number; plus_micro: number; plus_periode: number | null }>("SELECT authorized_micro,choisi,plus_micro,plus_periode FROM syna_budgets WHERE conversation_id=?", conversationId);
  if (!b) return null;
  const plus = m && b.plus_micro > 0 && b.plus_periode === m.debut ? b.plus_micro : 0;
  if (b.choisi || !m || !cerveauNatif()) return b.authorized_micro + plus;
  return Math.max(b.authorized_micro, pctToMicro(PART_DES_REPONSES_PCT, threadBase(m.userId, m.projectId, conversationId))) + plus;
}

/** « Oui, continue » : un dixième de plus pour ses réponses, ce mois-ci. Rend faux quand tout son budget y est déjà. */
export function prolongerLesReponses(conversationId: string): boolean {
  const m = mois(conversationId), actuel = autorise(conversationId, m);
  if (!m || actuel == null) return false;
  const base = threadBase(m.userId, m.projectId, conversationId), depense = expenses(conversationId, undefined, m.debut).agent;
  // La rallonge part de ce qui est déjà dépensé : elle suffit toujours à répondre, même après un léger dépassement.
  const voulu = Math.min(base, Math.max(actuel, depense) + pctToMicro(RALLONGE_PCT, base));
  if (voulu <= depense) return false;
  run("UPDATE syna_budgets SET plus_micro=(CASE WHEN plus_periode=? THEN plus_micro ELSE 0 END)+?, plus_periode=?, updated_at=? WHERE conversation_id=?", m.debut, voulu - actuel, m.debut, now(), conversationId);
  return true;
}

/** Le jour où son mois recommence (null sans abonnement). */
export const reprendLe = (conversationId: string): number | null => mois(conversationId)?.fin ?? null;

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
  const m = mois(conversationId), authorized = autorise(conversationId, m);
  const { agent, native } = expenses(conversationId, undefined, m?.debut);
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

/** Le budget de ses réponses en % du budget IA de son forfait (barème natif). `choisi` : c'est lui qui l'a fixé, on n'y touche plus. */
export function authorizeBudgetPct(userId: string, projectId: string | null, conversationId: string, pct: number, choisi = false) {
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) throw new Error("budget_pct_invalid");
  const base = threadBase(userId, projectId, conversationId);
  if (!projectId && !base) throw new Error("budget_unavailable");
  const micro = pctToMicro(pct, base);
  if (micro == null || !Number.isFinite(micro)) throw new Error("budget_unavailable");
  setAuthorizedBudget(conversationId, micro);
  if (choisi) run("UPDATE syna_budgets SET choisi=1, plus_micro=0, plus_periode=NULL WHERE conversation_id=?", conversationId);
  return budgetState(userId, projectId, conversationId);
}
