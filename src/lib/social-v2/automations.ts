/**
 * Automatisations sociales persistantes (table `social_automations`, exécutées par le worker, navigateur fermé).
 * Aucune ne dépense d'IA : « préparer la semaine suivante » crée des brouillons LOCAUX (niveau 1) ; « programmer
 * les contenus approuvés » ne programme que des versions approuvées par le client (sa règle vaut consentement) ;
 * les autres préviennent. Chaque règle peut être mise en pause et reprise.
 */
import { all, id, json, now, one, run } from "../db";
import { loadProject, notify } from "../projects";
import { L, runWithLang, userLang } from "../i18n-server";
import { demandeDuRythme, getSettings } from "./autopilot";
import { createPlanV2, type PlanRequest } from "./planner";
import { schedulePosts } from "./scheduler";
import { checkPost } from "./quality";
import { planOfProject } from "../plan-gates";
import { PLANS } from "../plans";

export const AUTOMATION_KINDS = ["prepare_next_week", "schedule_approved", "notify_errors", "require_validation"] as const;
export type AutomationKind = (typeof AUTOMATION_KINDS)[number];
export type Automation = { id: string; project_id: string; kind: AutomationKind; config: string; status: "active" | "paused"; last_run_at: number | null; next_run_at: number | null; last_result: string };

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const EVERY: Record<AutomationKind, number> = { prepare_next_week: 7 * DAY, schedule_approved: HOUR, notify_errors: HOUR, require_validation: DAY };

/** Une règle existe une seule fois par projet : rallumée, jamais doublée (éteindre la première laissait courir la seconde). */
export function createAutomation(projectId: string, kind: AutomationKind, config: Record<string, unknown> = {}): string {
  const deja = one<{ id: string }>("SELECT id FROM social_automations WHERE project_id = ? AND kind = ? ORDER BY created_at LIMIT 1", projectId, kind);
  if (deja) {
    if (Object.keys(config).length) run("UPDATE social_automations SET config = ? WHERE id = ?", JSON.stringify(config), deja.id);
    setAutomationStatus(projectId, deja.id, "active");
    return deja.id;
  }
  const aid = id();
  run("INSERT INTO social_automations (id, project_id, kind, config, status, next_run_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)", aid, projectId, kind, JSON.stringify(config), "active", now(), now(), now());
  return aid;
}

export function setAutomationStatus(projectId: string, automationId: string, status: "active" | "paused") {
  run("UPDATE social_automations SET status = ?, next_run_at = CASE WHEN ? = 'active' THEN ? ELSE next_run_at END, updated_at = ? WHERE id = ? AND project_id = ?", status, status, now(), now(), automationId, projectId);
  // Des doublons d'avant : ils s'éteignent avec elle, et ne se rallument jamais.
  run("UPDATE social_automations SET status = 'paused', updated_at = ? WHERE project_id = ? AND id != ? AND status = 'active' AND kind = (SELECT kind FROM social_automations WHERE id = ? AND project_id = ?)", now(), projectId, automationId, automationId, projectId);
}

export const listAutomations = (projectId: string) => all<Automation>("SELECT * FROM social_automations WHERE project_id = ? ORDER BY created_at", projectId);

const nextMonday = (t: number) => {
  const d = new Date(t);
  const add = ((8 - d.getUTCDay()) % 7) || 7;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + add)).toISOString().slice(0, 10);
};

export async function runAutomation(a: Automation, at = now()): Promise<string> {
  const p = loadProject(a.project_id);
  const cfg = json<Record<string, unknown>>(a.config, {});
  switch (a.kind) {
    case "prepare_next_week": {
      // Brouillons de la semaine suivante, avec les réglages du dernier calendrier V2 : gratuit, aucun média payant.
      // Forfait du projet requis ; jamais plus de publications par jour que le forfait, même si la règle le demande.
      const forfait = planOfProject(p.id);
      if (!forfait) return L("Rien n'est préparé : projet sans forfait actif.", "Nothing is prepared: this project has no active plan.");
      // Une publication faite seule n'est pas un calendrier : ni son sujet ni son unique jour ne servent de modèle à une semaine.
      const last = all<{ params: string }>("SELECT params FROM content_plans WHERE project_id = ? AND engine = 'v2' ORDER BY created_at DESC LIMIT 60", p.id).map((x) => json<PlanRequest | null>(x.params, null)).find((x) => x && !x.matiere && x.startDate !== x.endDate);
      const startDate = nextMonday(at), rythme = getSettings(p).config;
      const perDay = Math.min(PLANS[forfait].postsPerDay, Number(cfg.perDay) || last?.perDay || rythme.perDay || 1);
      // L'angle d'alors n'est pas repris : la semaine se prépare avec celui d'aujourd'hui.
      const demande: PlanRequest = last ? { ...last, angleId: undefined, startDate, endDate: null, days: 7, perDay } : demandeDuRythme(p, rythme, { startDate, days: 7, perDay });
      if (!demande.platforms.length) return L("Rien n'est préparé : aucun réseau n'est choisi.", "Nothing is prepared: no network is chosen.");
      // Un jour qui a déjà ses publications reste comme il est.
      const r = createPlanV2(p, demande, { planId: `auto-${a.id}-${startDate}`, completer: true, parJour: perDay });
      if (r.created) notify(p.userId, p.id, L("Semaine suivante préparée", "Next week prepared"), L(`${r.created} brouillon(s) à relire et à approuver (rien n'est publié sans validation).`, `${r.created} draft(s) to review and approve (nothing is posted without your approval).`), "info", "publications");
      return r.created ? L(`${r.created} brouillon(s) préparé(s).`, `${r.created} draft(s) prepared.`) : L("La semaine suivante a déjà ses publications.", "Next week already has its posts.");
    }
    case "schedule_approved": {
      const ids = all<{ id: string }>("SELECT id FROM posts WHERE project_id = ? AND engine = 'v2' AND status = 'approved' AND scheduled_at > ?", p.id, at).map((r) => r.id);
      const r = schedulePosts(ids, (pid) => checkPost(p, pid));
      return L(`${r.scheduled.length} programmée(s)`, `${r.scheduled.length} scheduled`) + (r.refused.length ? L(`, ${r.refused.length} non programmée(s) : ${r.refused[0].reason}`, `, ${r.refused.length} not scheduled: ${r.refused[0].reason}`) : "") + ".";
    }
    case "notify_errors": {
      const since = a.last_run_at ?? at - HOUR;
      const bad = one<{ n: number }>("SELECT COUNT(*) n FROM posts WHERE project_id = ? AND status IN ('failed','uncertain') AND updated_at > ?", p.id, since)?.n ?? 0;
      if (bad) notify(p.userId, p.id, L("Publications à vérifier", "Posts to check"), L(`${bad} publication(s) en échec ou à l'état incertain.`, `${bad} post(s) failed or in an uncertain state.`), "error", "publications");
      return bad ? L(`${bad} à vérifier.`, `${bad} to check.`) : L("Aucun envoi raté.", "No failed send.");
    }
    case "require_validation": {
      const n = one<{ n: number }>("SELECT COUNT(*) n FROM posts WHERE project_id = ? AND engine = 'v2' AND status IN ('planned','review') AND scheduled_at BETWEEN ? AND ?", p.id, at, at + 3 * DAY)?.n ?? 0;
      if (n) notify(p.userId, p.id, L("Publications à valider", "Posts to approve"), L(`${n} publication(s) prévue(s) dans les 3 prochains jours (reste|restent) à valider.`, `${n} post(s) due in the next 3 days (awaits|await) your approval.`), "info", "publications");
      return n ? L(`${n} à relire dans les 3 jours.`, `${n} to review within 3 days.`) : L("Rien à relire dans les 3 jours.", "Nothing to review within 3 days.");
    }
  }
}

/**
 * Exécute les règles actives arrivées à échéance (worker). Une règle en erreur n'arrête pas les autres. « Tout mettre en pause » arrête
 * aussi celles qui préparent ou programment : elles attendent, et passent dès la reprise.
 */
export async function runDueAutomations(at = now()): Promise<number> {
  const due = all<Automation & { user_id: string }>(`SELECT a.*, p.user_id FROM social_automations a JOIN projects p ON p.id = a.project_id WHERE a.status = 'active' AND (a.next_run_at IS NULL OR a.next_run_at <= ?)
    AND NOT (a.kind IN ('prepare_next_week','schedule_approved') AND EXISTS (SELECT 1 FROM social_settings s WHERE s.project_id = a.project_id AND s.paused = 1)) LIMIT 20`, at);
  for (const a of due) {
    // Prise en charge atomique (deux workers ne lancent pas la même règle).
    const claimed = run("UPDATE social_automations SET next_run_at = ?, updated_at = ? WHERE id = ? AND (next_run_at IS NULL OR next_run_at <= ?)", at + EVERY[a.kind], now(), a.id, at);
    if (!claimed.changes) continue;
    const lang = userLang(a.user_id);
    await runWithLang({ ui: lang, content: lang }, async () => {
      let result: string;
      try {
        result = await runAutomation(a, at);
      } catch (e) {
        result = L(`Rien n'a été fait. ${(e as Error).message.slice(0, 200)}`, `Nothing was done. ${(e as Error).message.slice(0, 200)}`);
      }
      run("UPDATE social_automations SET last_run_at = ?, last_result = ? WHERE id = ?", at, result, a.id);
    });
  }
  return due.length;
}
