/**
 * UNE VIDÉO DEMANDÉE EST FAITE POUR CETTE PUBLICATION (23 décembre 2026). Vu en jouant le client : « Plans filmés par l'IA », prix accepté, et
 * le Studio ressortait le plan brut de six secondes de la banque, sans titre ni marque. Et deux réseaux au même format payaient deux vidéos.
 * Fournisseurs simulés : aucun appel, aucune dépense.
 */
import { describe, expect, it } from "vitest";
import { createUser } from "@/lib/auth";
import { loadProject } from "@/lib/projects";
import { one } from "@/lib/db";
import { saveAsset } from "@/lib/library";
import { seedImageFixture } from "./image-v2-fixtures";
import { videoByteFixture } from "./video-byte-fixture";
import { grantProjectPlan } from "./communication-choice-fixture";
import { mockSocialDeps } from "./social-v2-mock";
import { createOnePost, creationsDistinctes, quoteOne } from "@/lib/social-v2/single";
import { estimateProduction, produceBatch } from "@/lib/social-v2/production";

const DATE = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
async function client(role: "clip" | "video") {
  const u = await createUser(`video-${crypto.randomUUID()}@essai.test`, "Essai-invente-1", "Client inventé"), id = seedImageFixture(u.id, "hightech");
  grantProjectPlan(id, "dominer");
  const ancienne = await saveAsset({ projectId: id, userId: u.id, data: videoByteFixture(), name: "deja-la.mp4", mime: "video/mp4", role, origin: "generated", status: "approved", meta: {} });
  const p = loadProject(id), creer = (reseaux: ("instagram" | "tiktok" | "facebook")[]) => createOnePost(p, { kind: "video", date: DATE, time: "11:30", timezone: "Europe/Paris", platforms: reseaux.map((platform) => ({ platform })) } as Parameters<typeof createOnePost>[1]).ids;
  const { deps, log } = mockSocialDeps({ aiActive: true }), faites: { paye: boolean }[] = [];
  deps.video = async (pr, _post, o) => { faites.push({ paye: o.allowPaid }); const a = await saveAsset({ projectId: pr.id, userId: pr.userId, data: videoByteFixture(), name: `faite-${faites.length}.mp4`, mime: "video/mp4", role: "video", origin: "generated", status: "ready", meta: {} }); return { assetId: a.id, costMicro: o.allowPaid ? 100_000 : 0, by: "video_v2" }; };
  const media = (pid: string) => (JSON.parse(one<{ media: string }>("SELECT media FROM posts WHERE id = ?", pid)!.media) as string[])[0];
  return { p, creer, deps, log, faites, media, ancienne: ancienne.id };
}

describe("une vidéo demandée", () => {
  it("payée : créée pour elle, une seule fois pour les réseaux qui prennent le même format", async () => {
    const c = await client("video"), ids = c.creer(["instagram", "tiktok"]);
    const e = estimateProduction(c.p, ids, c.deps, { allowPaid: true });
    expect([e.paid, e.free]).toEqual([1, 1]);
    const r = await produceBatch(c.p, ids, c.deps, { allowPaid: true, maxCostEur: 5, approvedEstimateMicro: 5_000_000 });
    expect(r.produced, r.notes.join(" ")).toBe(2);
    expect(c.faites).toEqual([{ paye: true }]);
    expect(c.media(ids[0])).not.toBe(c.ancienne);
    expect(c.media(ids[1])).toBe(c.media(ids[0]));
  });

  it("un autre format (le fil de Facebook) a la sienne", async () => {
    const c = await client("video"), ids = c.creer(["instagram", "facebook"]);
    await produceBatch(c.p, ids, c.deps, { allowPaid: true, maxCostEur: 5, approvedEstimateMicro: 5_000_000 });
    expect(c.faites).toHaveLength(2);
    expect(c.media(ids[0])).not.toBe(c.media(ids[1]));
  });

  it("gratuite : montée pour elle quand le client la demande ; un lot peut reprendre une vidéo déjà montée, jamais un plan brut", async () => {
    const c = await client("video"), [demandee] = c.creer(["instagram"]);
    await produceBatch(c.p, [demandee], c.deps, { allowPaid: false, maxCostEur: 0, neuf: true });
    expect(c.faites).toEqual([{ paye: false }]); expect(c.media(demandee)).not.toBe(c.ancienne);
    const lot = await client("video"), [x] = lot.creer(["instagram"]);
    await produceBatch(lot.p, [x], lot.deps, { allowPaid: false, maxCostEur: 0 });
    expect(lot.faites).toEqual([]); expect(lot.media(x)).toBe(lot.ancienne);
    const brut = await client("clip"), [y] = brut.creer(["instagram"]);
    await produceBatch(brut.p, [y], brut.deps, { allowPaid: false, maxCostEur: 0 });
    expect(brut.faites).toEqual([{ paye: false }]); expect(brut.media(y)).not.toBe(brut.ancienne);
  });

  it("le prix annoncé compte ce qui est vraiment créé", () => {
    const cout = () => 100;
    expect(creationsDistinctes("video", ["instagram", "tiktok", "youtube"])).toBe(1);
    expect(creationsDistinctes("image", ["instagram", "facebook"])).toBe(1);
    expect(creationsDistinctes("image", ["instagram", "linkedin"])).toBe(2);
    expect(quoteOne("video", "ai_video", ["instagram", "tiktok", "facebook"], cout)).toBe(200);
    expect(quoteOne("image", "ai_post", ["instagram", "facebook"], cout)).toBe(100);
    expect(quoteOne("carousel", "ai_post", ["instagram", "facebook"], cout, 3)).toBe(600);
    expect(quoteOne("video", "free", ["instagram"], cout)).toBe(0);
  });
});
