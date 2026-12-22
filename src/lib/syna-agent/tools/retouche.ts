import { z } from "zod";
import { HttpError } from "../../auth";
import { devisRetouche, lancerRetouche } from "../../atelier/coeur";
import { gardeFousAtelier } from "../../atelier/service";
import { id, now, one, run, tx } from "../../db";
import { L, uiLang } from "../../i18n-server";
import { nomMontre } from "../../nom-de-fichier";
import { imageBindingHash } from "../../image-v2/request-binding";
import { getAsset } from "../../library";
import { fileMetadataFingerprint } from "../../library-local-change";
import type { AgentTool, ToolContext } from "../types";
import { project } from "./common";

const args = z.object({
  assetId: z.string().min(1).max(40), version: z.string().min(1).max(100), instruction: z.string().trim().min(3).max(400),
}).strict();
type Args = z.infer<typeof args>;
function source(ctx: ToolContext, a: Args) {
  const p = project(ctx), file = getAsset(a.assetId);
  if (!file || file.project_id !== p.id || file.user_id !== ctx.user.id || file.deleted_at || file.kind !== "image" ||
      file.status === "rejected" || fileMetadataFingerprint(file) !== a.version || file.role === "logo-recherche")
    throw new HttpError(409, L("Image indisponible ou modifiée. Relis les fichiers.", "Image unavailable or changed. Check the files again."));
  return { p, file, request: { assetId: file.id, instruction: a.instruction } };
}
const expired = () => new HttpError(409, L("Source ou devis modifié. Demande une nouvelle proposition.", "Source or quote changed. Request a new proposal."));

// Une seule proposition par demande, liée à la source, aux mots, au tarif et au compte par le moteur natif.
// Ni les messages, ni le modèle, ni le navigateur ne reçoivent le jeton signé du Studio.
export const editImage: AgentTool<Args> = {
  name: "images.edit", module: "images", kind: "generate", needsProject: true, args,
  description: "Retouche libre sur une image existante (version de files.list). Nouvelle copie sans remplacement, après accord.",
  async estimate(ctx, a) {
    const { p, file, request } = source(ctx, a);
    await gardeFousAtelier(ctx.user.id, p.id, { texte: a.instruction, assetId: file.id });
    const operationId = id(), q = await devisRetouche(ctx.user, p.id, operationId, request);
    if ("jobId" in q) throw expired();
    tx(() => {
      run("DELETE FROM syna_image_quotes WHERE expires_at < ?", now());
      run("INSERT OR REPLACE INTO syna_image_quotes(run_id,operation_id,request_hash,token,expires_at) VALUES(?,?,?,?,?)",
        ctx.runId, operationId, imageBindingHash(a), q.approvalToken, q.expiresAt);
    });
    return { maxMicro: q.maximumMicro, probableMicro: q.estimateMicro, label: L("retoucher une image", "edit an image") };
  },
  preview(ctx, a) {
    const { file } = source(ctx, a), nom = nomMontre(file, uiLang());
    return L(`Créer une copie de « ${nom} » avec cette retouche ? « ${a.instruction} » L’original est conservé.`, `Create a copy of “${nom}” with this edit? “${a.instruction}” The original is kept.`);
  },
  async run(ctx, a) {
    const { p, file, request } = source(ctx, a);
    const q = one<{ operation_id: string; token: string }>(
      `SELECT q.operation_id,q.token FROM syna_image_quotes q JOIN syna_runs r ON r.id=q.run_id
       WHERE q.run_id=? AND r.conversation_id=? AND r.project_id=? AND r.user_id=? AND q.request_hash=? AND q.expires_at>=?
       AND json_extract(r.pending_json,'$.tool')='images.edit' AND json_extract(r.pending_json,'$.approved')=1`,
      ctx.runId, ctx.conversationId, p.id, ctx.user.id, imageBindingHash(a), now());
    if (!q) throw expired();
    await gardeFousAtelier(ctx.user.id, p.id, { texte: a.instruction, assetId: file.id });
    const job = await lancerRetouche(ctx.user, p.id, q.operation_id, request, q.token);
    run("DELETE FROM syna_image_quotes WHERE run_id=?", ctx.runId);
    return { ok: true, jobs: [job.jobId], summary: L("Retouche lancée. L’original est conservé.", "Edit started. The original is kept.") };
  },
};
