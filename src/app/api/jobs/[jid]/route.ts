import { z } from "zod";
import { body, handle, ok } from "@/lib/http";
import { HttpError, requireUser, requireAdmin } from "@/lib/auth";
import { cancelJob, getJob, pauseJob, publicJob, resumeJob, retryJob } from "@/lib/jobs";
import { L } from "@/lib/i18n-server";
import { reponduDansLeSuivi } from "@/lib/syna-agent/loop";

async function jobOf(ctx: { params: Promise<{ jid: string }> }) {
  const user = await requireUser();
  const { jid } = await ctx.params;
  const j = getJob(jid);
  if (!j || (j.user_id !== user.id && user.role !== "admin")) throw new HttpError(404, L("Tâche introuvable.", "Task not found."));
  if(j.user_id!==user.id)await requireAdmin();
  return j;
}

export const GET = handle(async (_req: Request, ctx: { params: Promise<{ jid: string }> }) => ok({ job: publicJob(await jobOf(ctx)) }));

export const POST = handle(async (req: Request, ctx: { params: Promise<{ jid: string }> }) => {
  const j = await jobOf(ctx);
  const b = await body(req, z.object({ action: z.enum(["cancel", "retry", "pause", "resume"]) }));
  if (b.action === "cancel") cancelJob(j.id);
  else if (b.action === "pause") pauseJob(j.id);
  else if (b.action === "resume") resumeJob(j.id);
  else retryJob(j.id);
  if (b.action === "cancel" || b.action === "resume") reponduDansLeSuivi(j.id);
  return ok({ job: publicJob(getJob(j.id)!) });
});
