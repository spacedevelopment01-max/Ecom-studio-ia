import { all } from "@/lib/db";
import { handle, ok } from "@/lib/http";
import { publicJob, type Job } from "@/lib/jobs";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { ETATS_FINIS, HORS_HISTORIQUE } from "@/lib/suivi-taches";

const PAR_PAGE = 15;

export const GET = handle(async (req: Request, ctx: Ctx) => {
  const { project: p } = await projectFromCtx(ctx);
  const q = new URL(req.url).searchParams, type = q.get("type");
  // L'historique du suivi : les tâches finies, sans leurs sous-tâches ni les tours de conversation, page par page.
  if (q.get("historique")) {
    const page = Math.min(500, Math.max(0, Math.floor(Number(q.get("page")) || 0)));
    const rows = all<Job>(`SELECT * FROM jobs WHERE project_id=? AND user_id=? AND parent_id IS NULL AND status IN (${ETATS_FINIS.map(() => "?").join(",")}) AND type NOT IN (${HORS_HISTORIQUE.map(() => "?").join(",")})
      ORDER BY COALESCE(finished_at, updated_at) DESC, id DESC LIMIT ? OFFSET ?`, p.id, p.userId, ...ETATS_FINIS, ...HORS_HISTORIQUE, PAR_PAGE + 1, page * PAR_PAGE);
    return ok({ suite: rows.length > PAR_PAGE, jobs: rows.slice(0, PAR_PAGE).map((j) => { const { result: _r, ...vue } = publicJob(j); return vue; }) });
  }
  const rows = type
    ? all<Job>("SELECT * FROM jobs WHERE project_id = ? AND user_id=? AND type LIKE ? ORDER BY created_at DESC LIMIT 30", p.id,p.userId, `${type}%`)
    : all<Job>("SELECT * FROM jobs WHERE project_id = ? AND user_id=? ORDER BY created_at DESC LIMIT 40", p.id,p.userId);
  return ok({ jobs: rows.map(publicJob) });
});
