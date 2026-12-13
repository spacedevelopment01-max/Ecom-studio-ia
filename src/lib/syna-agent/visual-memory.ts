import { createHash } from "node:crypto";
import sharp from "sharp";
import { z } from "zod";
import { HttpError } from "../auth";
import { all, json, now, one, run, tx } from "../db";
import { isAutoUsable } from "../quality/usable";
import { assetData, type Asset } from "../library";
import { ORIGINES_CLIENT, verificationDe } from "../atelier/verification-photos";
import type { LlmImage } from "../ai/llm";
import type { Project } from "../projects";
import { L } from "../i18n-server";
import { listProducts } from "../products/catalog";
import { mentionsOneOf } from "./recalled-messages";
import { faitsDuProjet } from "./faits-a-montrer";

export const choiceSchema = z
  .object({
    assetId: z.string().min(1).max(100),
    version: z.number().int().positive(),
    choice: z.enum(["reference", "inspiration", "exclude", "reset"]),
    reason: z.string().trim().max(300).default(""),
  })
  .strict();
type Input = z.infer<typeof choiceSchema>;
type Choice = Exclude<Input["choice"], "reset">;
type Row = Asset & {
  choice: Choice | null;
  reason: string | null;
  digest: string | null;
  pinned: number | null;
  chosenAt: number | null;
};
export type Visual = {
  id: string;
  name: string;
  version: number;
  choice: Choice | "official" | "available" | "stale";
  reason: string;
  at: number;
};
const select =
  "SELECT a.*, v.choice, v.reason, v.digest, v.version pinned, v.updated_at chosenAt FROM assets a JOIN projects p ON p.id=a.project_id AND p.user_id=a.user_id LEFT JOIN syna_visual_choices v ON v.project_id=a.project_id AND v.asset_id=a.id WHERE a.project_id=? AND a.deleted_at IS NULL";
const hash = (data: Buffer) => createHash("sha256").update(data).digest("hex");
function eligible(a: Asset, strict = true) {
  if (!["ready", "approved"].includes(a.status) || !isAutoUsable(a) || a.role === "logo-recherche") return false;
  const meta = json<{ gate?: { verdict?: string } }>(a.meta, {});
  const v = verificationDe(meta);
  if (v && v.etat !== "verifiee") return false;
  if (!strict) return true; // Les références historiques suivent en plus les contrôles du moteur concerné.
  if (!["image", "logo"].includes(a.kind) || !["image/png", "image/jpeg", "image/webp"].includes(a.mime)) return false;
  if (ORIGINES_CLIENT.has(a.origin) && !v) return false;
  return !meta.gate || meta.gate.verdict === "FINAL" || a.status === "approved";
}
function official(p: Project) {
  const logo = p.brand?.logo;
  return logo && !logo.provisional && (logo.status === "provided" || logo.status === "validated") ? logo.assetId : undefined;
}
function current(a: Row) {
  if (a.pinned !== a.version || !a.digest) return false;
  try {
    return hash(assetData(a)) === a.digest;
  } catch {
    return false;
  }
}
function visual(p: Project, a: Row): Visual {
  const choice = official(p) === a.id ? "official" : !a.choice ? "available" : current(a) ? a.choice : "stale";
  return {
    id: a.id,
    name: a.name.slice(0, 120),
    version: a.version,
    choice,
    reason: choice === "stale" ? "" : (a.reason ?? ""),
    at: a.chosenAt ?? a.created_at,
  };
}
export function visualLibrary(p: Project, selectedOnly = false) {
  const hidden = mentionsOneOf(
    faitsDuProjet(p.id)
      .filter((f) => f.etat === "ne_montre_pas")
      .flatMap((f) => [f.valeur ?? "", ...(f.noms ?? [])]),
  );
  const rows = all<Row>(
    select +
      " AND a.user_id=? AND a.kind IN ('image','logo') AND a.status IN ('ready','approved')" +
      (selectedOnly ? " AND (v.choice IS NOT NULL OR a.id=?)" : "") +
      " ORDER BY (a.id=?) DESC, v.updated_at DESC, a.starred DESC, a.created_at DESC LIMIT 96",
    p.id,
    p.userId,
    ...(selectedOnly ? [official(p) ?? ""] : []),
    official(p) ?? "",
  );
  return rows
    .filter((a) => !hidden(a.name + " " + (a.reason ?? "")) && eligible(a))
    .slice(0, 24)
    .map((a) => visual(p, a));
}
export function visualState(p: Project, assetId: string) {
  const a = one<Row>(select + " AND a.user_id=? AND a.id=?", p.id, p.userId, assetId);
  if (!a || !eligible(a) || a.id === official(p)) return "";
  try {
    return hash(Buffer.from(JSON.stringify([hash(assetData(a)), a.version, a.name, a.choice, a.reason, a.chosenAt])));
  } catch {
    return "";
  }
}
export function changeVisual(p: Project, input: Input) {
  const b = choiceSchema.parse(input);
  return tx(() => {
    const row = one<Row>(select + " AND a.id=? AND a.user_id=?", p.id, b.assetId, p.userId);
    if (!row || row.version !== b.version || !eligible(row) || row.id === official(p))
      throw new HttpError(409, L("Cette référence a changé ou ne peut pas être utilisée.", "Reference unavailable or changed."));
    if (b.choice === "reset") run("DELETE FROM syna_visual_choices WHERE project_id=? AND asset_id=?", p.id, row.id);
    else {
      const digest = hash(assetData(row));
      const v = verificationDe(json(row.meta, {}));
      if (v?.sha && v.sha !== digest) throw new HttpError(409, L("Photo à vérifier de nouveau.", "Photo needs a new check."));
      run(
        "INSERT OR REPLACE INTO syna_visual_choices(project_id,asset_id,version,digest,choice,reason,updated_at) VALUES(?,?,?,?,?,?,?)",
        p.id,
        row.id,
        row.version,
        digest,
        b.choice,
        b.reason,
        now(),
      );
    }
    const saved = one<{ choice: Choice; reason: string }>(
      "SELECT choice,reason FROM syna_visual_choices WHERE project_id=? AND asset_id=?",
      p.id,
      row.id,
    );
    if (b.choice === "reset" ? !!saved : saved?.choice !== b.choice || saved?.reason !== b.reason)
      throw new HttpError(409, L("Enregistrement impossible.", "Could not save this choice."));
    return { id: row.id, choice: b.choice };
  });
}
/** Ne peut que trier ou réduire les candidats du moteur. Une inspiration ne devient jamais un produit. */
export function orderReferences(pid: string, ids: string[], subject?: string) {
  if (!ids.length) return [];
  const targets = subject === undefined ? null : matchingAssets(pid, subject);
  const candidates = new Map<string, number>();
  for (const id of new Set(ids)) {
    const a = one<Row>(select + " AND a.id=?", pid, id);
    if (!a || !eligible(a, !!a.choice) || (a.choice && (a.choice !== "reference" || !current(a)))) continue;
    if (targets && !targets.has(a.id) && !(a.source_asset_id && targets.has(a.source_asset_id))) continue;
    if (a.source_asset_id) {
      const source = one<Row>(select + " AND a.id=?", pid, a.source_asset_id);
      if (
        !source ||
        !eligible(source, false) ||
        (source.choice && source.choice !== "reference") ||
        (source.choice && !current(source))
      )
        continue;
    }
    candidates.set(id, a.chosenAt ?? 0);
  }
  return [...candidates.keys()].sort((a, b) => candidates.get(b)! - candidates.get(a)!);
}
/** Ne pas appliquer la photo d'une référence à une autre sur une boutique multi-produit. */
function matchingAssets(pid: string, subject: string) {
  const items = listProducts(pid);
  if (items.length <= 1) return null;
  const found = items.filter((item) => mentionsOneOf([item.data.title, item.handle])(subject));
  if (found.length !== 1) return new Set<string>();
  const target = found[0];
  return new Set([...target.data.images.map((i) => i.assetId), ...target.variants.flatMap((v) => (v.image ? [v.image] : []))]);
}
export async function referenceImages(p: Project, limit: number, subject = ""): Promise<LlmImage[]> {
  const result: LlmImage[] = [];
  if (limit <= 0) return result;
  const targets = p.business === "products" ? matchingAssets(p.id, subject) : null;
  const refs = visualLibrary(p, true).filter(
    (v) => v.choice === "official" || v.choice === "inspiration" || (v.choice === "reference" && (!targets || targets.has(v.id))),
  );
  for (const ref of refs) {
    if (result.length >= Math.min(2, limit)) break;
    const a = one<Row>(select + " AND a.id=? AND a.user_id=?", p.id, ref.id, p.userId);
    if (!a || !eligible(a)) continue;
    try {
      const bytes = assetData(a);
      const digest = hash(bytes),
        v = verificationDe(json(a.meta, {}));
      if (
        (v?.sha && v.sha !== digest) ||
        (ref.choice === "official" ? official(p) !== a.id : a.choice !== ref.choice || a.version !== a.pinned || digest !== a.digest)
      )
        continue;
      const data = await sharp(bytes).rotate().resize(512, 512, { fit: "inside", withoutEnlargement: true }).png().toBuffer();
      const label =
        ref.choice === "official"
          ? "Logo officiel à conserver"
          : ref.choice === "inspiration"
            ? "Inspiration de style uniquement"
            : "Référence du client";
      result.push({ data, label: label + " · " + ref.name });
    } catch {
      /* Ne pas remplacer un fichier manquant par un visuel arbitraire. */
    }
  }
  return result;
}
