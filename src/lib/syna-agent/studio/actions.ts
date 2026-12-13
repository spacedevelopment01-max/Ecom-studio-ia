import { z } from "zod";
import { id, now, readSnapshot, run, tx } from "../../db";
import { L } from "../../i18n-server";
import { strategyStamp } from "../../strategy-consumption";
import type { Project } from "../../projects";
import { revision } from "../revisions";
import { refusVerrou } from "../verrous";
import type { AgentTool, ToolContext, ToolResult } from "../types";
import { checkSignature, hash, key, requireThat, scoped, signed, type Target, type Restore } from "./core";
import {
  identityEdits,
  identityTarget,
  productEdit,
  productTarget,
  priceEdit,
  priceTarget,
  serviceEdit,
  serviceTarget,
} from "./offer";
import { contentEdits, contentTarget } from "./content";
import { creativeEdits, creativeTarget } from "./creative";
import { campaignEdit, campaignTarget } from "./campaign";

const edit = z.discriminatedUnion("kind", [
  ...identityEdits,
  productEdit,
  priceEdit,
  serviceEdit,
  ...contentEdits,
  ...creativeEdits,
  campaignEdit,
]);
const proposal = z.object({ edits: z.array(edit).min(1).max(24) }).strict();
const selection = z.object({ revisionIds: z.array(key).min(1).max(24) }).strict();
type Edit = z.infer<typeof edit>;
type Proposal = z.infer<typeof proposal>;
type Selection = z.infer<typeof selection>;
type Request = Proposal | Selection;
type Item = { edit: Edit; restore?: Restore };
function resolve(ctx: ToolContext, p: Project, e: Edit, restore?: Restore): Target {
  switch (e.kind) {
    case "brand":
    case "palette":
    case "fonts":
    case "logo":
      return identityTarget(p, e, restore);
    case "product":
      return productTarget(p, e, restore);
    case "price":
      return priceTarget(p, e, restore);
    case "service":
      return serviceTarget(p, e, restore);
    case "video":
    case "visual":
      return creativeTarget(p, e, restore);
    case "campaign":
      return campaignTarget(ctx, p, e, restore);
    default:
      return contentTarget(ctx, p, e, restore);
  }
}
function recover(ctx: ToolContext, revisionId: string): Item {
  const r = revision(ctx, revisionId);
  requireThat(
    r?.tool === "studio.apply",
    L(
      "Sélectionne un point de retour de cette opération dans l’historique.",
      "Choose a restore point for this operation in the history.",
    ),
  );
  const record = JSON.parse(r.before_json);
  requireThat(record.kind === "studio" && record.key === r.target);
  return { edit: edit.parse(record.edit), restore: { revisionId, previous: record.previous, afterHash: r.after_hash } };
}
function prepare(ctx: ToolContext, request: Request) {
  const p = scoped(ctx),
    undo = "revisionIds" in request;
  const items: Item[] = undo ? request.revisionIds.map((id) => recover(ctx, id)) : request.edits.map((edit) => ({ edit }));
  const keys = new Set<string>();
  const plans = items.map(({ edit, restore }) => {
    const target = resolve(ctx, p, edit, restore);
    requireThat(
      !keys.has(target.key),
      L("Regroupe les retouches du même élément.", "Combine edits to the same item.") + " " + target.label,
    );
    keys.add(target.key);
    const lock =
      refusVerrou(ctx.conversationId, target.source) ??
      (target.source === "brand.save" ? refusVerrou(ctx.conversationId, "identity.choose") : null);
    requireThat(!lock, lock?.summary);
    const state = hash(target.read());
    requireThat(
      !restore || state === restore.afterHash,
      L("Cet élément a changé depuis. Aucune restauration.", "This item has changed. Nothing restored.") + " " + target.label,
    );
    requireThat(target.detail.trim(), L("Aucun changement visible à valider.", "No visible change to review."));
    return { edit, restore, target, state };
  });
  const render = plans.some(({ edit: e }) => e.kind === "video" || e.kind === "visual");
  const itemsForReview = plans.map(({ target: { label, detail, module, swatches, logos } }) => ({
    label,
    detail,
    module,
    swatches,
    logos,
  }));
  const lines = plans.map(({ target: t }, i) => i + 1 + ". " + t.module + " · " + t.label + "\n" + t.detail);
  const preview = [
    undo
      ? L("Restaurer uniquement cette sélection ?", "Restore only this selection?")
      : L("Appliquer ensemble ces changements dans le Studio ?", "Apply these changes together in the Studio?"),
    ...lines,
    render
      ? L(
          "Les montages restent modifiables. Leur rendu se fait ensuite.",
          "The designs stay editable. Rendering follows separately.",
        )
      : "",
    L(
      "Aucune publication ni dépense. Si un élément échoue, tout reste en l’état.",
      "No publishing or spending. On failure everything stays as it was.",
    ),
  ]
    .filter(Boolean)
    .join("\n\n");
  requireThat(
    preview.length <= 48000,
    L(
      "La proposition est trop longue pour une seule confirmation. Découpe-la et précise cette limite.",
      "The proposal is too long for one approval. Split it and explain the limit.",
    ),
  );
  const signature = signed(ctx, undo ? "undo" : "apply", [
    request,
    strategyStamp(p.id),
    itemsForReview,
    plans.map(({ target: t, state }) => [t.key, t.source, state, t.dependencies, t.after, t.detail, t.label]),
  ]);
  return { plans, undo, signature, preview, render, itemsForReview };
}
function review(ctx: ToolContext, request: Request) {
  return readSnapshot(() => {
    const { signature, preview, itemsForReview } = prepare(ctx, request);
    return { stateHash: signature, preview, items: itemsForReview };
  });
}
function execute(ctx: ToolContext, request: Request): ToolResult {
  return tx(() => {
    const { plans, signature, undo, render } = prepare(ctx, request);
    checkSignature(ctx, signature);
    // Seules des opérations SQLite synchrones participent à cette transaction. Tous les contrôles finaux ont lieu
    // APRÈS la dernière écriture pour détecter aussi les modifications collatérales.
    for (const { target } of plans) target.write();
    const revisions: string[] = [];
    const changes = plans.map(({ target: t, edit, restore }) => {
      const after = t.read();
      requireThat(
        hash(after.value) === hash(t.after),
        L("La relecture ne correspond pas à la demande. Tout est annulé.", "Readback failed. All changes rolled back.") +
          " " +
          t.label,
      );
      if (restore) {
        requireThat(
          run(
            "UPDATE syna_revisions SET restored_at=? WHERE conversation_id=? AND id=? AND restored_at IS NULL",
            now(),
            ctx.conversationId,
            restore.revisionId,
          ).changes === 1,
        );
      } else {
        const revisionId = id();
        run(
          "INSERT INTO syna_revisions(id,conversation_id,run_id,tool,target,label,before_json,after_hash,created_at) VALUES(?,?,?,?,?,?,?,?,?)",
          revisionId,
          ctx.conversationId,
          ctx.runId,
          "studio.apply",
          t.key,
          (t.module + " · " + t.label).slice(0, 180),
          JSON.stringify({ kind: "studio", key: t.key, edit, previous: t.before }),
          hash(after),
          now(),
        );
        revisions.push(revisionId);
      }
      return {
        module: t.module,
        object: t.label,
        summary: t.detail.length > 260 ? t.detail.slice(0, 256) + "…" : t.detail,
        verified: true,
      };
    });
    const sources = [...new Set(plans.map((x) => x.target.source))];
    const pendingRenders = plans.flatMap(({ edit: e }) =>
      e.kind === "visual" || e.kind === "video" ? [{ kind: e.kind, docKey: e.docKey }] : [],
    );
    return {
      ok: true,
      summary:
        (undo
          ? L("Éléments restaurés et vérifiés", "Items restored and checked")
          : L("Modifications enregistrées et vérifiées", "Changes saved and checked")) +
        " · " +
        plans.length +
        ". " +
        L("Aucune diffusion.", "Nothing published.") +
        (render ? L(" Rendus à produire séparément.", " Render files separately.") : ""),
      data: { sources, revisions, pendingRenders },
      changes,
    };
  });
}
const apply: AgentTool<Proposal> = {
  name: "studio.apply",
  module: "projet",
  kind: "write",
  needsProject: true,
  sensitive: true,
  args: proposal,
  review,
  description:
    "Une carte, puis tout ou rien. Marque, fiches, prix (price en devise ou percent sur la fiche et ses variantes, variantIds pour cibler les seules variantes choisies), prestations, textes de sections, articles, brouillons sociaux, calendrier manuel, fichiers, visuels, vidéos, campagnes. Cibles explicites. Aucune diffusion. Relire avant studio.render.",
  confirmationState: (ctx, a) => readSnapshot(() => prepare(ctx, a).signature),
  preview: (ctx, a) => readSnapshot(() => prepare(ctx, a).preview),
  run: execute,
};
const undo: AgentTool<Selection> = {
  name: "studio.undo",
  module: "projet",
  kind: "write",
  needsProject: true,
  sensitive: true,
  args: selection,
  review,
  description:
    "Restaure ensemble les seules révisions studio.apply choisies dans project.history, si elles sont encore intactes.",
  confirmationState: (ctx, a) => readSnapshot(() => prepare(ctx, a).signature),
  preview: (ctx, a) => readSnapshot(() => prepare(ctx, a).preview),
  run: execute,
};
const preview: AgentTool<Proposal> = {
  name: "studio.preview",
  module: "projet",
  kind: "read",
  needsProject: true,
  args: proposal,
  description: "Simulation des modifications groupées de studio.apply, sans écriture ni réservation.",
  run: (ctx, a) =>
    readSnapshot(() => {
      const plan = prepare(ctx, a);
      return {
        ok: true,
        summary: L("Simulation uniquement. Rien n’a été modifié.", "Preview only. Nothing changed."),
        data: { preview: plan.preview },
      };
    }),
};
export const studioActions = [apply, undo, preview];
