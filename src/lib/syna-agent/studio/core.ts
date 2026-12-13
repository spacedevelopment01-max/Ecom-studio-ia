import { z } from "zod";
import { HttpError } from "../../auth";
import { canonicalJSON } from "../../brain/hash";
import { createHash } from "node:crypto";
import { one } from "../../db";
import { L } from "../../i18n-server";
import { getAsset } from "../../library";
import type { Project } from "../../projects";
import { project } from "../tools/common";
import { isAutoUsable } from "../../quality/usable";
import type { ToolContext, StudioReviewItem } from "../types";

export const key = z.string().trim().min(1).max(100);
// Une mise à jour des instructions du modèle ne doit pas invalider les points de retour du client.
export const hash = (value: unknown) =>
  createHash("sha256")
    .update("sina-studio-v1|" + canonicalJSON(value))
    .digest("hex");
export function requireThat(
  condition: unknown,
  message = L(
    "Ce contenu a changé ou n’est plus disponible. Relis le projet.",
    "This item changed or is no longer available. Review the project.",
  ),
): asserts condition {
  if (!condition) throw new HttpError(409, message);
}
export function scoped(ctx: ToolContext) {
  const p = project(ctx);
  requireThat(
    one("SELECT 1 FROM agent_conversations WHERE id=? AND user_id=? AND project_id=?", ctx.conversationId, ctx.user.id, p.id),
  );
  return p;
}
export function media(p: Project, assetId: string, kind?: "image" | "video" | "logo") {
  const a = getAsset(assetId);
  requireThat(
    a &&
      a.project_id === p.id &&
      a.user_id === p.userId &&
      a.deleted_at == null &&
      (!kind || a.kind === kind || (kind === "logo" && a.kind === "image")),
    L("Fichier indisponible dans ce projet.", "File unavailable in this project."),
  );
  return a;
}
export function usable(p: Project, id: string, kind?: "image" | "logo" | "video") {
  const a = media(p, id, kind);
  requireThat(
    ["image", "video", "logo"].includes(a.kind) &&
      a.role !== "logo-recherche" &&
      isAutoUsable(a) &&
      !one("SELECT 1 FROM syna_visual_choices WHERE project_id=? AND asset_id=? AND choice='exclude'", p.id, id),
    L("Ce média a été écarté ou doit être validé avant réutilisation.", "This file was excluded or needs review before use."),
  );
  return a;
}
export function signed(ctx: ToolContext, action: string, data: unknown) {
  return hash([action, ctx.user.id, ctx.projectId, ctx.conversationId, ctx.runId, data]);
}
export function checkSignature(ctx: ToolContext, value: string) {
  requireThat(
    ctx.approvedState && ctx.approvedState === value,
    L(
      "L’accord manque ou le projet a changé. Demande une nouvelle proposition.",
      "Approval missing or expired. Request a new preview.",
    ),
  );
}
// La valeur de retour n'est jamais lue dans les arguments du modèle. Seul le journal du fil la fournit.
export type Restore = { previous: unknown; revisionId: string; afterHash: string };
export type Target = Pick<StudioReviewItem, "swatches" | "logos"> & {
  key: string;
  source: string;
  module: string;
  label: string;
  detail: string;
  before: unknown;
  after: unknown;
  dependencies?: unknown;
  read: () => { value: unknown; guard?: unknown };
  write: () => void;
};
export function change<T>(
  spec: Omit<Target, "before" | "after" | "read" | "write" | "detail"> & {
    before: T;
    next: () => T;
    restore?: Restore;
    read: () => { value: T; guard?: unknown };
    write: (value: T) => void;
    show?: (v: T) => string;
    describe?: (a: T, b: T) => string;
    validate?: (v: T) => void;
  },
): Target {
  const { before, restore, read, show, write } = spec;
  const after = restore ? (restore.previous as T) : spec.next();
  spec.validate?.(after);
  requireThat(
    hash(before) !== hash(after),
    L("Déjà à jour, retire cet élément de la proposition.", "Already up to date. Remove this item from the proposal.") +
      " " +
      spec.label,
  );
  const describe = show ?? display;
  const detail = spec.describe?.(before, after) ?? describe(before) + " → " + describe(after);
  return {
    swatches: spec.swatches,
    logos: spec.logos,
    key: spec.key,
    source: spec.source,
    module: spec.module,
    label: spec.label,
    detail,
    before,
    after,
    dependencies: spec.dependencies,
    read,
    write: () => write(after),
  };
}
export const display = (v: unknown) => (v == null || v === "" ? "—" : String(v));
export const rows = (pairs: [string, unknown, unknown][]) =>
  pairs
    .filter(([, a, b]) => hash(a) !== hash(b))
    .map(([label, a, b]) => label + " · " + display(a) + " → " + display(b))
    .join("\n");
