import { z } from "zod";
import { requireUser, ownedProject, HttpError } from "@/lib/auth";
import { id as newId } from "@/lib/db";
import { body, handle, ok } from "@/lib/http";
import { L } from "@/lib/i18n-server";
import { requirePlan } from "@/lib/plan-gates";
import { projectFromCtx, type Ctx } from "@/lib/route-helpers";
import { stableHash } from "@/lib/brain/hash";
import { underConstruction } from "@/lib/syna-agent/construction";
import { aCorriger, chercherPartout, faitSchema, laisserCommeCa, type Endroit, type Partout } from "@/lib/syna-agent/partout";
import { getTool } from "@/lib/syna-agent/registry";
import { threadFor } from "@/lib/syna-agent/thread";
import type { ToolContext, ToolResult } from "@/lib/syna-agent/types";
export const runtime = "nodejs";

/**
 * Un fait a changé dans un onglet : où l'ancien est-il encore écrit ? Même recherche et même correction que SINA
 * (`partout.ts`, `studio.apply`) : une seule façon de faire, un seul historique, le même retour en arrière. Aucune IA.
 */
const empreinte = (es: Endroit[]) => stableHash("partout-vu", es.map((e) => [e.cle, e.extraits]));
const vue = (r: Partout) => ({
  sujet: r.sujet, fait: r.fait, aRefaire: r.aRefaire, aSavoir: r.aSavoir, empreinte: empreinte(r.endroits),
  endroits: r.endroits.map(({ edit: _e, ...e }) => e),
});
export type PartoutVu = ReturnType<typeof vue> & { changements: string[] };

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser(), { id } = await ctx.params;
  ownedProject(user, id);
  // Pendant la création avec SINA, c'est elle qui tient tout ensemble : rien à proposer ici.
  if (underConstruction(id)) return ok({ aCorriger: [] });
  return ok({ aCorriger: aCorriger(id).map((r) => ({ ...vue(r), changements: r.changements })) });
});

const demande = z.discriminatedUnion("action", [
  z.object({ action: z.literal("corriger"), fait: faitSchema, endroits: z.array(z.string().min(1).max(260)).min(1).max(80), empreinte: z.string().max(100) }).strict(),
  z.object({ action: z.literal("annuler"), revisions: z.array(z.string().min(1).max(100)).min(1).max(80) }).strict(),
  z.object({ action: z.literal("laisser"), changements: z.array(z.string().min(1).max(200)).min(1).max(80) }).strict(),
]);
export const POST = handle(async (req: Request, c: Ctx) => {
  const { user, project: p } = await projectFromCtx(c), b = await body(req, demande);
  if (b.action === "laisser") { laisserCommeCa(p.id, b.changements); return ok({ ok: true }); }
  requirePlan(user, p.id);
  if (b.action === "corriger" && empreinte(chercherPartout(p.id, b.fait).endroits) !== b.empreinte)
    throw new HttpError(409, L("Un de ces textes vient de changer. La liste est à jour : vérifiez-la, puis corrigez.", "One of these texts just changed. The list is up to date: check it, then fix."), "partout_change");
  const ctx: ToolContext = { user, projectId: p.id, conversationId: threadFor(user, p.id), runId: `onglet:${newId()}`, attachment: () => null };
  const outil = getTool(b.action === "corriger" ? "studio.apply" : "studio.undo")!;
  const args = outil.args.parse(b.action === "corriger" ? { edits: [{ kind: "partout", fait: b.fait, endroits: b.endroits }] } : { revisionIds: b.revisions });
  const carte = outil.review!(ctx, args), fait = await outil.run({ ...ctx, approvedState: carte.stateHash }, args);
  const r: ToolResult = (await outil.apres?.(ctx, args, fait).catch(() => null)) ?? fait;
  return ok({ ok: r.ok, corriges: r.changes?.length ?? 0, revisions: (r.data as { revisions?: string[] } | undefined)?.revisions ?? [], message: r.summary });
});
