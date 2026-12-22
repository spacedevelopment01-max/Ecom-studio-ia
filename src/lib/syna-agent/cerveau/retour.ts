/**
 * QUAND IL REVIENT, SINA PARLE LA PREMIÈRE (22 décembre 2026). Les mots du propriétaire : « je veux que sina prenne les
 * devants ». Il rouvre son projet après quelques jours : au lieu d'un écran muet qui attend, elle lui dit en quelques
 * phrases où vous en étiez, ce qui a bougé ou ce qui approche, et la chose la plus utile à faire maintenant.
 *
 * C'est une vraie réflexion, payée dans le budget de ses réponses sans qu'il ait écrit. Elle est donc ÉTEINTE tant que le
 * propriétaire n'a pas dit oui (réglage « sina.retour » à vrai), et bornée : jamais pendant un travail, une carte ou une
 * proposition déjà affichée ; une fois par silence de deux jours ; une fois par semaine s'il ne répond pas ; jamais quand
 * il reste peu de budget.
 */
import { id as newId, json, one, run, tx } from "../../db";
import type { User } from "../../auth";
import { requirePlan } from "../../plan-gates";
import { getJsonSetting } from "../../settings";
import { budgetState } from "../budget";
import { propositionOuverte } from "../devants";
import { schedule } from "../loop";
import { activeRun, addMessage, createRun, filDeConversation, type SynaRun } from "../store";
import { depuisQuand, SILENCE_MS } from "./moment";
import { cerveauNatif } from "./reglage";
import { rappelsDus } from "./rappels";

export const RETOUR_SETTING = "sina.retour";
const UNE_SEMAINE = 7 * 86_400_000, UNE_DEMI_JOURNEE = 12 * 3_600_000;
/** En dessous de cette part du budget des réponses, elle attend qu'il parle. */
const BUDGET_MIN = 0.25;

const dernierRetour = (cid: string): number => json<{ retourLe?: number }>(one<{ state_json: string | null }>("SELECT state_json FROM agent_conversations WHERE id=?", cid)?.state_json ?? "{}", {}).retourLe ?? 0;

/** Ouvre une demande au nom de SINA si c'est le bon moment ; sinon ne fait rien. N'appelle aucune IA lui-même. */
export function accueillirLeRetour(user: User, cid: string, projectId: string | null, at = Date.now()): SynaRun | null {
  if (!projectId || getJsonSetting<unknown>(RETOUR_SETTING, false) !== true || !cerveauNatif()) return null;
  const siens = filDeConversation(cid).filter((m) => m.role === "user"), dernier = siens.at(-1)?.createdAt;
  // Deux jours de silence ; ou une promesse arrivée à sa date (« demander samedi comment s'est passé le marché »).
  const du = rappelsDus(cid, at);
  if (!dernier || at - dernier < (du.length ? UNE_DEMI_JOURNEE : SILENCE_MS)) return null;
  // Déjà accueilli depuis son dernier message : elle n'insiste pas avant une semaine.
  const le = dernierRetour(cid);
  if (le > dernier && at - le < UNE_SEMAINE && !du.some((r) => Date.parse(`${r.quand}T00:00:00Z`) > le)) return null;
  if (activeRun(cid) || propositionOuverte(cid, projectId)?.ouverte) return null;
  try { requirePlan(user, projectId); } catch { return null; }
  const b = budgetState(user.id, projectId, cid);
  if (!(b.authorizedMicro && b.authorizedMicro > 0) || b.remainingMicro / b.authorizedMicro < BUDGET_MIN) return null;
  const r = tx(() => {
    if (activeRun(cid)) return null;
    const nouvelle = createRun({ conversationId: cid, userId: user.id, projectId, requestId: `retour:${newId()}` });
    addMessage(cid, "event", { kind: "etat", texte: `Il vient de rouvrir son projet et n'a encore rien écrit. ${depuisQuand(dernier, at)} Accueille-le la première, en quelques phrases : où vous en étiez, ce qui a bougé ou ce qui approche si ça compte pour lui, et la seule chose que tu ferais maintenant à sa place, avec ta raison. Si une promesse de ta liste est arrivée à sa date, commence par elle. Ne lui résume pas tout et n'ouvre pas de carte de dépense : une proposition, qu'il accepte d'un mot.` }, nouvelle.id);
    const st = json<Record<string, unknown>>(one<{ state_json: string | null }>("SELECT state_json FROM agent_conversations WHERE id=?", cid)?.state_json ?? "{}", {});
    run("UPDATE agent_conversations SET state_json=? WHERE id=?", JSON.stringify({ ...st, retourLe: at }), cid);
    return nouvelle;
  });
  if (r) schedule(r);
  return r;
}
