/**
 * Les trois angles du projet tels que SINA les a créés (écran « Angles ») : lecture seule, permise pendant la
 * construction avec SINA. Rien n'est créé ni payé ici.
 */
import { ownedProject, requireUser } from "@/lib/auth";
import { one } from "@/lib/db";
import { handle } from "@/lib/http";
import type { Ctx } from "@/lib/route-helpers";
import { anglesViewOf } from "@/lib/syna-agent/angles";
import { journeyOfProject, marquePrete } from "@/lib/syna-agent/construction";

export const runtime = "nodejs";

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  ownedProject(user, id);
  const j = journeyOfProject(id), angles = j ? anglesViewOf(j, id) : null;
  // Étape passée sans angle (choisi, ou sautée) : l'écran dit la même chose que l'étoile, au lieu de tout reproposer comme au premier jour.
  const passee = ["done", "skipped"].includes(j?.steps[4]?.status ?? "");
  return Response.json({ angles, sansAngle: !!j && !j.angleChoice && (!!j.sansAngle || (passee && !angles)), marquePrete: marquePrete(id, j), enCours: !!one("SELECT id FROM jobs WHERE project_id = ? AND type LIKE 'syna.angles%' AND status IN ('queued','running')", id) }, { headers: { "Cache-Control": "private, no-store" } });
});
