/** On repart des tâches de ce fil et de leurs fichiers actuels, jamais de la date d'un autre résultat. */
import { json, one } from "../db";
import { getJob } from "../jobs";
import { getAsset } from "../library";
import type { Project } from "../projects";
import type { Journey } from "./journey";
import { adSources, publicationSources } from "./calendar";
import { latestVideo } from "../video-v2/store";
import { delivered } from "./mission-evidence";

export function looseFiles(pid: string) {
  return (
    one<{ n: number }>(
      "SELECT count(*) n FROM assets WHERE project_id=? AND deleted_at IS NULL AND folder_id IS NULL",
      pid,
    )?.n ?? 0
  );
}

export function checkedDelivery(
  p: Project,
  cid: string,
  job: string,
  tool: "ads.create" | "posts.create" | "blog.write" | "video.montage",
) {
  const link = one<{ run_id: string }>(
    "SELECT run_id FROM syna_jobs WHERE job_id=? AND conversation_id=? AND kind='native'",
    job,
    cid,
  );
  if (!link) return null;
  const proof = delivered({ id: link.run_id, conversation_id: cid, project_id: p.id, user_id: p.userId }, tool, [job]);
  return proof.ok && !proof.review ? proof : null;
}

/** Une vidéo est livrée si le MP4 relu est toujours celui du montage demandé et rattaché à sa destination. */
function checkedFilms(p: Project, cid: string, j: Journey, purpose: "ad" | "organic"): string[] | null {
  const jobs = j.films?.[purpose];
  if (!jobs?.length) return [];
  const intended = new Set(
    purpose === "ad"
      ? adSources(p).flatMap((a) => (a.videoId ? [a.videoId] : []))
      : publicationSources(p).units.flatMap((u) => u.posts.flatMap((post) => json<string[]>(post.media, []))),
  );
  const found = new Set<string>();
  for (const id of jobs) {
    const ids = checkedDelivery(p, cid, id, "video.montage")?.assets;
    const { docKey, request } = json<{ docKey?: string; request?: { as?: string } }>(getJob(id)?.payload, {});
    if (!docKey || request?.as !== (purpose === "ad" ? "ad" : "post") || ids?.length !== 1) return null;
    const current = latestVideo(p.id, docKey);
    const aid = ids[0];
    if (
      !current ||
      current.version.renderedAssetId !== aid ||
      (current.doc.meta.intent === "video_ad") !== (purpose === "ad") ||
      !intended.has(aid) ||
      found.has(aid) ||
      getAsset(aid)?.status !== "approved"
    )
      return null;
    found.add(aid);
  }
  return [...found];
}

export function checkedAds(p: Project, cid: string, j: Journey) {
  const films = checkedFilms(p, cid, j, "ad");
  if (!films) return [];
  if (!j.ads) return films;
  const ids = checkedDelivery(p, cid, j.ads.jobId, "ads.create")?.assets;
  if (!ids || ids.length < (j.ads.images ?? j.ads.count) || ids.some((id) => getAsset(id)?.role !== "ad")) return [];
  return [...ids, ...films];
}

export function checkedOrganic(p: Project, cid: string, j: Journey) {
  return checkedFilms(p, cid, j, "organic")?.length ?? 0;
}

export function checkedPosts(p: Project, cid: string, j: Journey) {
  const c = j.posts?.created;
  if (!c?.postIds.length || c.waitingGroups?.length) return false;
  const ids = new Set<string>();
  for (const id of [...(c.previousJobs ?? []), c.jobId]) {
    if (!checkedDelivery(p, cid, id, "posts.create")) return false;
    const batch = json<{ ids?: string[] }>(getJob(id)?.payload, {}).ids;
    if (!Array.isArray(batch) || !batch.length) return false;
    for (const post of batch) {
      if (ids.has(post)) return false;
      ids.add(post);
    }
  }
  return ids.size === c.postIds.length && new Set(c.postIds).size === ids.size && c.postIds.every((id) => ids.has(id));
}

export function checkedArticles(p: Project, cid: string, j: Journey) {
  const jobs = j.blog?.jobs;
  if (!jobs?.length) return 0;
  const ids = new Set<string>();
  for (const id of jobs) {
    if (!checkedDelivery(p, cid, id, "blog.write")) return 0;
    ids.add(json<{ articleId: string }>(getJob(id)?.result, { articleId: "" }).articleId);
  }
  return ids.size === jobs.length ? ids.size : 0;
}
