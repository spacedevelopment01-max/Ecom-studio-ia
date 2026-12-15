import { one } from "../db";
import { L } from "../i18n-server";
import { CostCapReached } from "./trace";

/** Coût fournisseur d'une création guidée entière. Indépendant du portefeuille, des packs et du mois. */
export const SITE_CAP_MICRO = 15_000_000;
export const SITE_TARGET_MICRO = 12_000_000;

type SiteScope = { cid: string; pid: string | null };

/**
 * Un brouillon n'a pas encore de project_id. Ses premiers appels restent attachés au même fil
 * par syna_jobs, même après sa conversion. La dernière réponse de livraison appartient à la création.
 * L'Atelier et les conversations suivantes conservent leurs propres devis et le budget mensuel.
 */
export function activeSiteScope(projectId?: string | null, jobId?: string | null): SiteScope | undefined {
  if (!projectId && !jobId) return;
  return one<SiteScope>(`SELECT c.id cid, c.project_id pid FROM agent_conversations c
    WHERE (c.project_id=? OR c.id IN (SELECT conversation_id FROM syna_jobs WHERE job_id=?))
    AND (json_extract(c.state_json,'$.parcours.siteFirst')=1 OR
      (c.project_id IS NULL AND json_extract(c.state_json,'$.siteFirstDraft')=1))
    AND (json_extract(c.state_json,'$.parcours.delivery') IS NULL OR EXISTS (
      SELECT 1 FROM syna_jobs j WHERE j.conversation_id=c.id AND j.job_id=?
        AND j.run_id=json_extract(c.state_json,'$.parcours.delivery.runId')))
    ORDER BY c.project_id=? DESC LIMIT 1`, projectId ?? null, jobId ?? null, jobId ?? null, projectId ?? null);
}

/**
 * Le fournisseur facture le coût réel, y compris les reprises offertes. Le lien au reçu
 * évite de compter trois fois la même opération. Les paiements en attente restent engagés.
 */
export function committedSiteMicro({ cid, pid }: SiteScope): number {
  const match = "(project_id=? OR job_id IN (SELECT job_id FROM thread_jobs))";
  return one<{ total: number }>(`WITH thread_jobs AS (SELECT job_id FROM syna_jobs WHERE conversation_id=?)
    SELECT
      COALESCE((SELECT SUM(CASE WHEN status='held' THEN amount ELSE COALESCE(actual,amount) END)
        FROM ai_reservations WHERE ${match} AND status IN ('held','settled','uncertain','reconciled')
        AND usage_event_id IS NULL),0)
      + COALESCE((SELECT SUM(cost) FROM usage_events WHERE ${match}),0)
      + COALESCE((SELECT SUM(cost) FROM ai_calls WHERE ${match}
        AND usage_event_id IS NULL AND billing_dedup=0 AND status='ok'),0) AS total`,
    cid, pid, pid, pid)!.total;
}

export class SiteCapReached extends CostCapReached {
  constructor(spent: number, maximum: number) {
    super(spent, maximum, SITE_CAP_MICRO);
    this.name = "SiteCapReached";
    this.message = L(
      "La création est en pause. Le prochain appel dépasserait le budget prévu pour le site. Le travail réalisé est conservé. Aucune page ni vérification ne sera supprimée.",
      "Creation is paused. The next request would exceed the website budget. Work already completed is saved. No pages or checks will be removed.",
    );
  }
}

/** Appel synchrone sous le verrou IMMEDIATE de reserve(), juste avant l'insertion. */
export function assertSiteCap(amount: number, projectId?: string | null, jobId?: string | null) {
  const scope = activeSiteScope(projectId, jobId);
  if (!scope) return;
  const spent = committedSiteMicro(scope);
  if (!Number.isSafeInteger(amount) || amount <= 0 || !Number.isSafeInteger(spent) || spent < 0 ||
      amount > SITE_CAP_MICRO - spent) throw new SiteCapReached(spent, amount);
}
