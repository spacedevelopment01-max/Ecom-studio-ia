/** LE fil SINA : un par projet (la conversation existante du projet est réutilisée), un brouillon par compte sans projet. */
import { HttpError, type User } from "../auth";
import { id, now, one, run, tx } from "../db";
import { requirePlan } from "../plan-gates";
import { pendingSubscriptions } from "../project-billing";
import { L } from "../i18n-server";
import { readIdea } from "./idee";
import { threadView } from "./loop";
import { activeRun, authorizedBudget } from "./store";
import { authorizeBudgetPct, budgetState, conversationSpentMicro, DEFAULT_BUDGET_PCT } from "./budget";
import { poserLaProposition } from "./devants";
import { accueillirLeRetour } from "./cerveau/retour";

export function threadFor(user: User, projectId: string | null, subscriptionKey?: string): string {
  if (projectId) {
    const p = one<{ user_id: string }>("SELECT user_id FROM projects WHERE id=?", projectId);
    if (!p || p.user_id !== user.id) throw new HttpError(404, L("Projet introuvable.", "Project not found."));
    requirePlan(user, projectId);
  } else if (!pendingSubscriptions(user.id).length) throw new HttpError(402, L("Un abonnement en attente de projet est nécessaire pour démarrer un nouveau projet avec SINA.", "A subscription awaiting a project is required to start a new project with SINA."), "subscription_required");
  const cid = tx(() => {
    const existing = projectId
      ? one<{ id: string }>("SELECT id FROM agent_conversations WHERE project_id=? AND user_id=?", projectId, user.id)
      : one<{ id: string }>("SELECT id FROM agent_conversations WHERE user_id=? AND project_id IS NULL", user.id);
    const cid = existing?.id ?? id(), t = now();
    if (!existing) run("INSERT INTO agent_conversations (id,user_id,project_id,state_json,created_at,updated_at) VALUES (?,?,?,?,?,?)", cid, user.id, projectId, JSON.stringify({ synaAgent: 1 }), t, t);
    if (!projectId) {
      // Enregistrer le choix avant de calculer les 10 % du fil, même avec un seul forfait libre.
      const prior = one<{ key: string | null }>("SELECT json_extract(state_json,'$.subscriptionKey') AS key FROM agent_conversations WHERE id=?", cid)?.key;
      const free = pendingSubscriptions(user.id);
      const selected = subscriptionKey || prior || free[0]?.user_id;
      if (!selected || !free.some((s) => s.user_id === selected))
        throw new HttpError(402, L("Cet abonnement n’est plus disponible pour ce projet.", "This subscription is no longer available for this project."), "subscription_required");
      // Avant la correction, le calcul utilisait le compte général (sans forfait). La conversion
      // en pourcentage donnait alors zéro, enregistré à la création même du fil. Seuls ces
      // brouillons encore vides sont réparés, une seule fois. Un choix manuel à 0 % reste à 0 %.
      const wrongDefault = existing && selected !== user.id && one(`SELECT 1 FROM agent_conversations c
        JOIN syna_budgets b ON b.conversation_id=c.id
        WHERE c.id=? AND b.authorized_micro=0 AND b.updated_at BETWEEN c.created_at AND c.created_at+50
        AND json_extract(c.state_json,'$.draftBudgetBound') IS NULL
        AND NOT EXISTS (SELECT 1 FROM syna_messages WHERE conversation_id=c.id)
        AND NOT EXISTS (SELECT 1 FROM syna_jobs WHERE conversation_id=c.id)
        AND NOT EXISTS (SELECT 1 FROM subscriptions WHERE user_id=c.user_id AND status IN ('active','manual'))`, cid);
      if (selected !== prior) {
        if (prior && (activeRun(cid) || conversationSpentMicro(cid) > 0))
          throw new HttpError(409, L("Cette conversation utilise déjà un autre abonnement.", "This conversation already uses another subscription."));
        const previousPct = prior && authorizedBudget(cid) != null ? budgetState(user.id, null, cid).authorizedPct : null;
        run("UPDATE agent_conversations SET state_json=json_set(state_json,'$.subscriptionKey',?) WHERE id=?", selected, cid);
        if (previousPct != null && !wrongDefault) authorizeBudgetPct(user.id, null, cid, Math.min(100, previousPct));
      }
      if (wrongDefault) authorizeBudgetPct(user.id, null, cid, DEFAULT_BUDGET_PCT);
      run("UPDATE agent_conversations SET state_json=json_set(state_json,'$.draftBudgetBound',1) WHERE id=? AND json_extract(state_json,'$.draftBudgetBound') IS NULL", cid);
    }
    return cid;
  });
  // Budget autorisé par défaut (modifiable dans le fil) : SINA travaille sans devis à chaque message.
  if (authorizedBudget(cid) == null) { try { authorizeBudgetPct(user.id, projectId, cid, DEFAULT_BUDGET_PCT); } catch { /* sans budget mesurable : SINA demandera l'accord */ } }
  return cid;
}

export function openThread(user: User, projectId: string | null, subscriptionKey?: string) {
  const cid = threadFor(user, projectId, subscriptionKey);
  // Ouvrir un fil vide ne démarre pas le chantier. Son premier message engage le parcours
  // dans la même transaction que la mise en file, avant tout appel au fournisseur.
  run(`UPDATE agent_conversations SET state_json=json_set(state_json, '$.siteFirstDraft', json('true'))
    WHERE id=? AND user_id=? AND project_id IS NULL AND json_extract(state_json,'$.parcours') IS NULL
    AND json_extract(state_json,'$.siteFirstDraft') IS NULL
    AND COALESCE(json_extract(state_json,'$.horsParcours'),0)=0`, cid, user.id);
  // Reprendre un ancien brouillon ou une création encore en cours, sans rouvrir un site livré.
  run(`UPDATE agent_conversations SET state_json=json_set(state_json, '$.parcours.siteFirst', json('true'))
    WHERE id=? AND user_id=? AND json_extract(state_json,'$.parcours.version')=1
    AND json_extract(state_json,'$.parcours.siteFirst') IS NULL
    AND COALESCE(json_extract(state_json,'$.horsParcours'),0)=0
    AND COALESCE(json_extract(state_json,'$.parcours.outside'),0)=0
    AND (project_id IS NULL OR (json_extract(state_json,'$.parcours.customChosenAt') IS NULL
      AND COALESCE(json_extract(state_json,'$.parcours.steps."6".status'),'todo') IN ('todo','doing','review')))`, cid, user.id);
  // Le projet s'ouvre : s'il a des planches incomplètes, SINA prend les devants (message écrit par le code, aucun appel à
  // l'IA ; posé une fois pour un même état des planches, jamais pendant une reprise). Une panne ici n'empêche jamais
  // d'ouvrir le fil.
  if (projectId) { try { poserLaProposition(cid, projectId); } catch { /* le fil s'ouvre quand même */ } }
  // Il revient après quelques jours : SINA parle la première (éteint tant que le propriétaire n'a pas dit oui).
  if (projectId) { try { accueillirLeRetour(user, cid, projectId); } catch { /* le fil s'ouvre quand même */ } }
  const view = threadView(user, cid);
  // On ne propose jamais une phrase de l’accueil dans un projet existant.
  const idea = !projectId && !view.projectId && !view.run && !view.messages.some((m) => m.role === "user")
    ? readIdea(user.id) : undefined;
  return idea ? { ...view, projectIdea: idea } : view;
}
