import { z } from "zod";
import { requireUser, HttpError } from "@/lib/auth";
import { body, handle, ok, readForm } from "@/lib/http";
import type { Ctx } from "@/lib/route-helpers";
import { assertSynaAgent } from "@/lib/syna-agent/enabled";
import { retirerPiece, saveAttachment, MAX_ATTACHMENT_BYTES, verificationActuelle } from "@/lib/syna-agent/attachments";
import { phraseVerification } from "@/lib/atelier/verification-photos";
import { L } from "@/lib/i18n-server";
export const runtime = "nodejs";
export const POST = handle(async (req: Request, ctx: Ctx<{ cid: string }>) => {
  assertSynaAgent(); const user = await requireUser(), { cid } = await ctx.params;
  const form = await readForm(req, MAX_ATTACHMENT_BYTES.video + 1048576), files = form.getAll("file");
  if (files.length !== 1 || typeof files[0] === "string" || !files[0].size) throw new HttpError(400, L("Il manque le fichier.", "The file is missing."));
  const f = files[0];
  const a = await saveAttachment(user, cid, { name: f.name, type: f.type, data: Buffer.from(await f.arrayBuffer()) }, form.get("discussion") === "1");
  return ok({ id: a.id, kind: a.kind, name: a.name, analysis: a.kind === "document" ? { characters: a.analysis?.characters } : { ...a.analysis, frames: a.analysis?.frames?.length }, avertissements: [phraseVerification(verificationActuelle(a), L("fr", "en") as "fr" | "en")].filter(Boolean) });
});
/** Une pièce retirée avant l'envoi. */
export const DELETE = handle(async (req: Request, ctx: Ctx<{ cid: string }>) => {
  assertSynaAgent(); const user = await requireUser(), { cid } = await ctx.params;
  retirerPiece(user, cid, (await body(req, z.object({ id: z.string().min(1).max(40) }).strict())).id);
  return ok();
});
