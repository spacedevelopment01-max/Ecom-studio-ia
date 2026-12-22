import { one } from "../db";
import { L } from "../i18n-server";
import { getJsonSetting } from "../settings";
import { CostCapReached } from "./trace";

/**
 * LE PLAFOND FIXE D'UNE CRÉATION, de la fiche au site (euros), posé par le propriétaire dans Administration. Sans lui, la limite est le
 * budget d'IA du forfait, qu'il a validé (la moitié du prix hors taxes le premier mois, justement pour la création). Du 15 au 22 décembre 2026,
 * 15 € valaient pour tous : une marque, ses angles et un site en coûtent 13 à 23, et SINA s'arrêtait au milieu du site, sans issue.
 */
export const REGLAGE_PLAFOND_DE_CREATION = "sina.creation.plafond";
export function plafondDeCreation(): number | null {
  const v = getJsonSetting<unknown>(REGLAGE_PLAFOND_DE_CREATION, null);
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v * 1_000_000) : null;
}
/** À partir d'ici, l'Administration le signale. */
export const ALERTE_DU_PLAFOND = 0.8;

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
  constructor(spent: number, maximum: number, cap: number) {
    super(spent, maximum, cap);
    this.name = "SiteCapReached";
    this.message = L(
      "Je m'arrête ici : la suite dépasserait ce que le Studio a prévu pour ta création. Tout ce qui est fait est gardé, rien n'est perdu. L'équipe du Studio peut la rouvrir : écris-lui depuis Mon compte, « Assistance ».",
      "I'm stopping here: the next step would go beyond what the Studio planned for your creation. Everything done is kept, nothing is lost. The Studio team can reopen it: write to them from My account, “Support”.",
    );
  }
}

/** Appel synchrone sous le verrou IMMEDIATE de reserve(), juste avant l'insertion. */
export function assertSiteCap(amount: number, projectId?: string | null, jobId?: string | null) {
  const cap = plafondDeCreation(), scope = cap === null ? undefined : activeSiteScope(projectId, jobId);
  if (cap === null || !scope) return;
  const spent = committedSiteMicro(scope);
  if (!Number.isSafeInteger(amount) || amount <= 0 || !Number.isSafeInteger(spent) || spent < 0 ||
      amount > cap - spent) throw new SiteCapReached(spent, amount, cap);
}
