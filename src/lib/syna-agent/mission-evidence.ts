/** Les preuves viennent des écritures relues et des livraisons du worker. Un lancement et un résultat partiel ne suffisent jamais. */
import { asset, calendarReady } from "./parcours-medias";
import { loadProject } from "../projects";
import { one, json } from "../db";
import { loadGalleries } from "../products/gallery-store";
import { isAutoUsable } from "../quality/usable";
import { strategyContentVisible } from "../marketing-strategy/visibility";
import { getAsset } from "../library";

import { L } from "../i18n-server";
import { getJob } from "../jobs";
import { journeyOf, planchesMontrees } from "./journey";
import { loadCustomTheme } from "./custom-theme/theme";
import { calendarGapMessage, readCalendar } from "./calendar";
import type { SynaRun } from "./store";
import type { ToolResult } from "./types";
type Proof = { ok: boolean; note?: string; review?: boolean; assets?: string[] };
const incomplete = (): Proof => ({
  ok: false,
  note: L("Livraison incomplète. Les éléments obtenus sont conservés.", "Incomplete delivery. Existing work was kept."),
});
const missing = (): Proof => ({
  ok: false,
  note: L(
    "Je ne retrouve pas le résultat attendu dans ce projet.",
    "I cannot find the expected result in this project.",
  ),
});
type RunRef = Pick<SynaRun, "project_id" | "user_id" | "id" | "conversation_id">;
function projectProof(r: RunRef, tool: string): Proof {
  const j = journeyOf(r.conversation_id);
  switch (tool) {
    case "files.tidy":
      return {
        ok: !one("SELECT 1 FROM assets WHERE project_id=? AND deleted_at IS NULL AND folder_id IS NULL", r.project_id),
      };
    case "identity.propose":
      return {
        ok: !!j.identities && j.identities.list.length > 0 && planchesMontrees(j).length === j.identities.list.length,
      };
    case "angles.propose":
      return { ok: !!j.angles?.list.length };
    case "posts.plan":
      return { ok: !!j.posts?.groups.length && !j.posts.nonRelu?.length };
    case "site.create":
      return {
        ok: !!j.site?.report.pages.length && !!loadCustomTheme(r.project_id!)?.pages.length,
        review: true,
        note: L(
          "Site à relire avec le client. Aucune mise en ligne.",
          "Website awaiting client review. Nothing published.",
        ),
      };
    default:
      return missing();
  }
}
export function localResult(
  r: SynaRun,
  v: ToolResult & { tool: string; args?: Record<string, unknown> },
  mutates: boolean,
): Proof {
  if (!mutates) return { ok: v.ok };
  if (!v.changes?.length || !v.changes.every((c) => c.verified === true)) return projectProof(r, v.tool);
  const d = v.data as any;
  switch (v.tool) {
    case "posts.profiles": {
      const current = journeyOf(r.conversation_id).profiles;
      return {
        ok: !!current && current.revision === d?.revision && JSON.stringify(current.list) === JSON.stringify(d.list),
      };
    }
    case "posts.draft": {
      const row = one<{ caption: string; title: string; media: string }>(
        "SELECT title,caption,media FROM posts WHERE project_id=? AND id=? AND status!='cancelled'",
        r.project_id,
        d?.id ?? "",
      );
      const files = json<string[]>(row?.media, []);
      return row &&
        strategyContentVisible(r.project_id!, "post", d.id) &&
        (row.title.trim() || row.caption.trim() || files.length) &&
        files.every((a) => asset(r, a))
        ? { ok: true }
        : missing();
    }
    case "files.folder":
      return { ok: !!one("SELECT id FROM folders WHERE id=? AND project_id=?", d?.folderId ?? "", r.project_id) };
    case "calendar.plan": {
      const cal = readCalendar(r.project_id!);
      if (!cal) return missing();
      if (cal.missing) return { ok: false, note: calendarGapMessage(cal) };
      return calendarReady(loadProject(r.project_id!), cal) ? { ok: true } : incomplete();
    }
    case "studio.render":
    case "export.site":
      return asset(r, d?.assetId, v.tool === "studio.render" ? "image" : undefined)
        ? { ok: true, assets: [d.assetId] }
        : missing();
    case "studio.undo": {
      const ids = v.args?.revisionIds;
      return {
        ok:
          Array.isArray(ids) &&
          ids.length > 0 &&
          ids.every(
            (id) =>
              !!one(
                "SELECT 1 FROM syna_revisions WHERE id=? AND conversation_id=? AND restored_at IS NOT NULL",
                id,
                r.conversation_id,
              ),
          ),
      };
    }
    case "studio.apply":
      return {
        ok:
          !!d?.revisions?.length &&
          d.revisions.every(
            (id: string) =>
              !!one(
                "SELECT 1 FROM syna_revisions WHERE id=? AND conversation_id=? AND run_id=? AND restored_at IS NULL",
                id,
                r.conversation_id,
                r.id,
              ),
          ),
      };
    default:
      return { ok: true };
  }
}
const jobs: Record<string, string[]> = {
  "studio.render": ["video.v2.render"],
  "video.montage": ["video.v2.render"],
  "images.generate": ["image.v2"],
  "images.edit": ["image.edit"],
  "identity.propose": ["syna.brand"],
  "angles.propose": ["syna.angles", "syna.angles.v2"],
  "posts.plan": ["syna.posts.plan"],
  "posts.create": ["social.v2.produce"],
  "ads.create": ["ads.v2"],
  "site.create": ["syna.site"],
  "blog.write": ["blog.write"],
  "files.tidy": ["files.classify"],
  "site.dessiner": ["syna.dessin"],
  "gallery.create": ["syna.product.gallery"],
};
export function delivered(r: RunRef, tool: string, ids: string[]): Proof {
  const assets: string[] = [];
  if (!ids.length) return missing();
  for (const id of ids) {
    const j = getJob(id);
    if (
      !j ||
      !jobs[tool]?.includes(j.type) ||
      j.user_id !== r.user_id ||
      j.project_id !== r.project_id ||
      !one(
        "SELECT 1 FROM syna_jobs WHERE job_id=? AND conversation_id=? AND run_id=? AND kind='native'",
        id,
        r.conversation_id,
        r.id,
      )
    )
      return missing();
    if (j.status !== "done")
      return {
        ok: false,
        note: L(
          "La tâche s’est arrêtée. Aucune relance payante automatique.",
          "Task stopped. No automatic paid retry.",
        ),
      };
    const result = json<any>(j.result, null),
      payload = json<any>(j.payload, {});
    if (
      !result ||
      result.partial ||
      result.stoppedByCostCap ||
      result.delivery?.state === "partial" ||
      result.verdict === "REJECTED"
    )
      return incomplete();
    const delivery = result.delivery;
    if (["video.v2.render", "image.v2", "image.edit", "ads.v2"].includes(j.type)) {
      const video = j.type === "video.v2.render";
      if (
        !delivery ||
        !["delivered", "review"].includes(delivery.state) ||
        !Array.isArray(delivery.assetIds) ||
        !delivery.assetIds.length ||
        new Set(delivery.assetIds).size !== delivery.assetIds.length ||
        delivery.delivered !== delivery.assetIds.length ||
        !(delivery.expected > 0) ||
        delivery.delivered < delivery.expected ||
        !delivery.assetIds.every((aid: string) => asset(r, aid, video ? "video" : "image"))
      )
        return incomplete();
      if (
        video &&
        (delivery.assetIds[0] !== result.videoAssetId ||
          !one(
            "SELECT 1 FROM video_documents WHERE project_id=? AND doc_key=? AND rendered_asset_id=?",
            r.project_id,
            payload.docKey ?? "",
            result.videoAssetId,
          ))
      )
        return missing();
      assets.push(...delivery.assetIds);
      if (
        delivery.assetIds.some((aid: string) => {
          const a = getAsset(aid)!;
          const reviewed = delivery.state === "review" || delivery.review > 0;
          return !isAutoUsable(a) || a.status === "review" || (reviewed && a.status !== "approved");
        })
      )
        return {
          ok: true,
          review: true,
          assets,
          note: L(
            "Fichier disponible. Valide-le dans la bibliothèque avant de le réutiliser.",
            "File available. Approve it in the library before reuse.",
          ),
        };
    } else if (j.type === "syna.site") {
      const site = journeyOf(r.conversation_id).site;
      if (site?.jobId !== id) return missing();
      return projectProof(r, tool);
    } else if (j.type === "social.v2.produce") {
      const plan = journeyOf(r.conversation_id).posts;
      if (
        !plan?.created ||
        (plan.created.jobId !== id && !plan.created.previousJobs?.includes(id)) ||
        !payload.ids?.length ||
        !payload.ids.every((pid: string) => {
          if (!strategyContentVisible(r.project_id!, "post", pid)) return false;
          const post = one(
            "SELECT media FROM posts WHERE project_id=? AND id=? AND status!='cancelled'",
            r.project_id,
            pid,
          );
          const media = json<string[]>(post?.media, []);
          return (
            media.length &&
            media.every((x) => asset(r, x) && isAutoUsable(getAsset(x)!) && getAsset(x)?.status !== "review")
          );
        })
      )
        return incomplete();
    } else if (j.type === "files.classify") {
      if (
        result.mode !== "local_rules" ||
        one(
          "SELECT 1 FROM assets WHERE project_id=? AND user_id=? AND deleted_at IS NULL AND folder_id IS NULL",
          r.project_id,
          r.user_id,
        )
      )
        return incomplete();
    } else if (j.type === "blog.write") {
      if (
        !one(
          "SELECT 1 FROM blog_articles WHERE id=? AND project_id=? AND deleted_at IS NULL AND length(body_html)>0",
          result.articleId ?? "",
          r.project_id,
        )
      )
        return missing();
    } else if (j.type === "syna.dessin") {
      // Le troisième temps rend le vrai site : la preuve est le site lui-même, relu dans le projet.
      if (result.etape === "site") { if (!loadCustomTheme(r.project_id!)?.pages.length) return missing(); continue; }
      if (result.change) return { ok: true, review: true, note: L("Regarde tes dessins à jour.", "Review your updated drawings.") };
      if (
        !["dessins", "pages", "ajout"].includes(result.etape) ||
        !result.dessins?.length ||
        !result.dessins.every((id: string) => asset(r, id, "image"))
      )
        return incomplete();
      return {
        ok: true,
        review: true,
        assets: result.dessins,
        note: L("Regarde tes dessins avant la suite.", "Review your drawings before going on."),
      };
    } else if (j.type === "syna.product.gallery") {
      const count = payload.images?.length;
      if (!count || result.posees !== count || result.aRevoir?.length) return incomplete();
      const recent = loadGalleries(r.project_id!)[payload.productId]?.images.slice(-count);
      if (!recent || recent.length !== count || !recent.every((x) => x.ok && asset(r, x.assetId, "image")))
        return incomplete();
      assets.push(...recent.map((x) => x.assetId));
    } else {
      const result = projectProof(r, tool);
      if (!result.ok) return missing();
      if (result.review) return result;
    }
  }
  return { ok: true, assets };
}
