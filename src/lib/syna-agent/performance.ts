import { PACK_AI_SHARE, SUBSCRIPTION_AI_SHARE } from "../billing";
import { all } from "../db";
import { L } from "../i18n-server";
import { nomDu } from "./travaux";

export type ServiceStats = {
  tool: string;
  label: string;
  calls: number;
  latencyMs: number | null;
  costMicro: number;
  debitMicro: number;
  pendingMicro: number;
  contributionMicro: number | null;
};

/**
 * Administration uniquement. Cohorte de tâches démarrées depuis « since ».
 * Les appels physiques incluent les reprises, même dédupliquées à la facturation.
 * Les crédits viennent des débits réels. Ni le plafond d'une carte ni une réservation
 * en cours ne constituent une recette. Le montant HT imputé est une hypothèse économique.
 */
export function performanceByService(since: number): ServiceStats[] {
  type Row = {
    tool: string;
    calls: number;
    duration: number;
    timed: number;
    cost: number;
    monthly: number;
    topup: number;
    legacy: number;
    pending: number;
    incomplete: number;
  };
  // Agréger chaque source indépendamment évite le produit cartésien appels × réservations.
  const rows = all<Row>(
    `
    WITH services AS (
      SELECT job_id, tool FROM travaux_payes WHERE created_at >= ?
      UNION ALL
      SELECT j.job_id, CASE WHEN MIN(j.kind)='agent' THEN 'sina.replies' ELSE 'sina.other' END
      FROM syna_jobs j WHERE j.created_at >= ?
        AND NOT EXISTS (SELECT 1 FROM travaux_payes t WHERE t.job_id=j.job_id)
      GROUP BY j.job_id
    ), entries AS (
      SELECT s.tool, 1 calls, c.latency_ms duration, c.cost cost, 0 monthly, 0 topup, 0 legacy, 0 pending,
        CASE WHEN c.estimated=1 OR (c.cost>0 AND c.usage_event_id IS NULL AND c.billing_dedup=0) THEN 1 ELSE 0 END incomplete
      FROM services s JOIN ai_calls c ON c.job_id=s.job_id
      UNION ALL
      SELECT s.tool, 0, NULL,
        CASE WHEN EXISTS (SELECT 1 FROM ai_calls c WHERE c.job_id=s.job_id AND c.usage_event_id=u.id) THEN 0 ELSE u.cost END,
        0, 0, CASE WHEN a.id IS NULL THEN MAX(0,-COALESCE(l.amount,0)) ELSE 0 END, 0,
        CASE WHEN u.estimated=1 OR a.id IS NULL THEN 1 ELSE 0 END
      FROM services s JOIN usage_events u ON u.job_id=s.job_id
        LEFT JOIN ai_reservations a ON a.job_id=s.job_id AND a.usage_event_id=u.id
        LEFT JOIN ledger l ON l.type='usage' AND l.ref='usage:'||u.id
      UNION ALL
      SELECT s.tool, 0, NULL, 0,
        CASE WHEN a.studio=0 AND a.status IN ('settled','reconciled')
          THEN MIN(a.debit_monthly,COALESCE(a.actual,a.debit_monthly)) ELSE 0 END,
        CASE WHEN a.studio=0 AND a.status IN ('settled','reconciled')
          THEN MIN(a.debit_topup,MAX(0,COALESCE(a.actual-a.debit_monthly,a.debit_topup))) ELSE 0 END,
        0, CASE WHEN a.studio=0 AND a.status IN ('held','uncertain') THEN COALESCE(a.actual,a.amount) ELSE 0 END,
        CASE WHEN a.status IN ('held','uncertain') OR (a.usage_event_id IS NULL AND COALESCE(a.actual,a.amount)>0)
          THEN 1 ELSE 0 END
      FROM services s JOIN ai_reservations a ON a.job_id=s.job_id WHERE a.status!='released'
    )
    SELECT tool, SUM(calls) calls, COALESCE(SUM(duration),0) duration, COUNT(duration) timed,
      SUM(cost) cost, SUM(monthly) monthly, SUM(topup) topup, SUM(legacy) legacy, SUM(pending) pending,
      MAX(incomplete) incomplete
    FROM entries GROUP BY tool ORDER BY cost DESC,tool
  `,
    since,
    since,
  );
  return rows.map((r) => ({
    tool: r.tool,
    label:
      r.tool === "sina.replies"
        ? L("Réponses de SINA", "SINA replies")
        : r.tool === "sina.other"
          ? L("Autres créations", "Other creations")
          : nomDu(r.tool),
    calls: r.calls,
    latencyMs: r.timed ? Math.round(r.duration / r.timed) : null,
    costMicro: r.cost,
    debitMicro: r.monthly + r.topup + r.legacy,
    pendingMicro: r.pending,
    contributionMicro: r.incomplete
      ? null
      : Math.round(r.monthly / SUBSCRIPTION_AI_SHARE + r.topup / PACK_AI_SHARE - r.cost),
  }));
}
