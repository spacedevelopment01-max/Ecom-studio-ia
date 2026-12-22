/** Vérifications locales sur deux métiers, sans API de génération. */
import { describe, it, expect, afterEach } from "vitest";
import { account, project, emptySpend } from "./conversation209-fixtures";
import { seedCutout } from "./image-v2-fixtures";
import { one, run } from "@/lib/db";
import { loadProject } from "@/lib/projects";
import { setSetting, setJsonSetting } from "@/lib/settings";
import { runWithLang } from "@/lib/i18n-server";
import { createManualPost } from "@/lib/social-v2/manual";
import { calendarText, calendarView, planCalendar, readCalendar } from "@/lib/syna-agent/calendar";
import { localResult } from "@/lib/syna-agent/mission-evidence";
import type { SynaRun } from "@/lib/syna-agent/store";
import { currentStep, updateJourney, journeyOf, setStep } from "@/lib/syna-agent/journey";
import { threadFor } from "@/lib/syna-agent/thread";
import { getTool, toolVisible } from "@/lib/syna-agent/registry";
import { threadView } from "@/lib/syna-agent/loop";
import { decideParcours } from "@/lib/syna-agent/parcours-actions";
import { nextContext } from "@/lib/syna-agent/parcours";
import { calendarReady } from "@/lib/syna-agent/parcours-medias";
import { trackJob } from "@/lib/syna-agent/budget";
import { enqueue } from "@/lib/jobs";

process.env.STUDIO_SYNA_AGENT = "1";
async function fixture(n: number, business: "products" | "services" = "services") {
  const user = await account(),
    pid = project(user, business),
    cid = threadFor(user, pid);
  updateJourney(cid, (j) => {
    j.outside = false;
    for (let i = 0; i < n; i++) setStep(j, i, "done");
    if (n === 7) {
      setStep(j, 8, "skipped");
      j.customChosenAt = Date.now();
    }
    setStep(j, n, "todo");
  });
  const ctx = { user, projectId: pid, conversationId: cid, runId: "control-" + pid, attachment: () => null };
  const call = (tool: string, input: unknown = {}) =>
    runWithLang({ ui: "fr", content: "fr" }, async () => {
      const t = getTool(tool)!;
      return t.run(ctx, t.args.parse(input));
    });
  return { user, pid, cid, ctx, call };
}
afterEach(() => setSetting("sina.etapes_ouvertes", null));
describe("SINA, parcours de création privé", () => {
  it("permet de reporter la publication, la publicité et le blog, sans ouvrir de moteur ni lancer de tâche", async () => {
    setJsonSetting("sina.etapes_ouvertes", []);
    const { user, pid, cid } = await fixture(7);
    const before = emptySpend();
    expect(threadView(user, cid).parcours?.defer).toBe(7);
    expect(() => decideParcours(user, cid, { action: "later", step: 10 })).toThrow();
    decideParcours(user, cid, { action: "later", step: 7 });
    expect(threadView(user, cid).parcours).toMatchObject({ step: 9, open: false });
    expect(() => decideParcours(user, cid, { action: "later", step: 7 })).toThrow();
    updateJourney(cid, (j) => setStep(j, 9, "done"));
    decideParcours(user, cid, { action: "later", step: 10 });
    expect(currentStep(journeyOf(cid))).toBe(11);
    updateJourney(cid, (j) => setStep(j, 11, "done"));
    decideParcours(user, cid, { action: "later", step: 12 });
    expect(currentStep(journeyOf(cid))).toBe(13);
    expect(emptySpend()).toEqual(before);
    expect(nextContext(pid, journeyOf(cid))).toBe("");
    updateJourney(cid, (j) => {
      j.outside = true;
    });
    expect(threadView(user, cid).parcours).toBeNull();
  });

  it("conserve des profils adaptés au réseau, sans écraser un changement concurrent", async () => {
    const { user, pid, cid, call } = await fixture(9);
    const scope = { inJourney: true, legacyMockups: false };
    const ig = {
      network: "instagram",
      formats: ["story", "reel"],
      audience: "Cyclistes de quartier",
      bio: "Réparation de vélos chez toi.",
      topics: ["Repérer une crevaison", "Une journée en atelier mobile"],
      perWeek: 2,
    };
    const args = { revision: 0, profiles: [ig] };
    setJsonSetting("sina.etapes_ouvertes", []);
    expect(toolVisible("posts.profiles", scope)).toBe(false);
    expect((await call("posts.profiles", args)).ok).toBe(false);
    setJsonSetting("sina.etapes_ouvertes", [9]);
    const before = emptySpend();
    expect(toolVisible("posts.profiles", scope)).toBe(true);
    expect((await call("posts.profiles", { revision: 0, profiles: [{ ...ig, network: "youtube" }] })).ok).toBe(false);
    expect((await call("posts.profiles", args)).ok).toBe(true);
    expect((await call("posts.profiles", args)).ok).toBe(false);
    const yt = { ...ig, network: "youtube", formats: ["short"] };
    expect((await call("posts.profiles", { revision: 1, profiles: [yt] })).ok).toBe(true);
    expect(threadView(user, cid).parcours?.profiles).toEqual([ig, yt]);
    expect(nextContext(pid, journeyOf(cid))).toContain(ig.bio);
    expect(emptySpend()).toEqual(before);
    expect(one("SELECT 1 FROM connections WHERE user_id=?", user.id)).toBeUndefined();
  });

  it.each([[7, 0], [7, 6], [15, 14], [30, 29]])(
    "vérifie chaque déclinaison sur %i jours avec %i publications Facebook, y compris les anciens calendriers",
    async (days, facebook) => {
      setJsonSetting("sina.etapes_ouvertes", [9, 10, 11, 12, 13]);
      const { user, pid, cid, call } = await fixture(11, "products");
      const p = loadProject(pid), before = emptySpend();
      const add = async (i: number, network: "instagram" | "facebook") => {
        const color = (network === "instagram" ? 0x251000 : 0x147100) + 32 * i;
        const media = [await seedCutout(user.id, pid, "#" + color.toString(16))];
        const post = createManualPost(p, user.id, { network, format: "image", title: "Recette " + i, caption: "Conseil " + i, hashtags: "", media });
        run("UPDATE posts SET group_id=? WHERE id=?", "jour-" + i, post.id);
      };
      for (let i = 0; i < days; i++) {
        await add(i, "instagram");
        if (i < facebook) await add(i, "facebook");
      }
      const request = { days, networks: ["instagram", "facebook"] };
      const plan = await call("calendar.plan", request);
      expect(plan.ok).toBe(true); // le brouillon reste disponible
      expect(plan.summary).toContain("Facebook");
      const cal = readCalendar(pid)!;
      expect(cal.missing).toBe(days - facebook);
      expect(cal.entries).toHaveLength(days + facebook);
      expect(cal.warnings.join(" ")).toContain("Facebook");
      expect(calendarText(p, calendarView(p, cal))).toContain("Facebook");
      expect(localResult({ project_id: pid } as SynaRun, { ...plan, tool: "calendar.plan" }, true))
        .toMatchObject({ ok: false, note: expect.stringContaining("Facebook") });
      const legacy = { ...cal, missing: 0, warnings: [] };
      delete legacy.expectedSlots;
      run("UPDATE syna_calendars SET plan_json=? WHERE project_id=?", JSON.stringify(legacy), pid);
      expect(calendarReady(p, legacy)).toBe(false);
      expect(readCalendar(pid)!.missing).toBe(days - facebook);
      expect(await call("calendar.validate")).toMatchObject({ ok: false, summary: expect.stringContaining("Facebook") });
      expect(nextContext(pid, journeyOf(cid))).toContain("Facebook");
      expect(currentStep(journeyOf(cid))).toBe(11);
      const read = await call("calendar.read");
      expect(read.summary).toContain("Facebook");
      expect(readCalendar(pid)!.warnings.filter(w => w.includes("Facebook"))).toHaveLength(1);
      const { gaps } = read.data as { gaps: { sourcePostId: string; networks: string[] }[] };
      expect(gaps).toHaveLength(days - facebook);
      for (const gap of gaps) {
        expect(gap.networks).toEqual(["facebook"]);
        const source = cal.entries.find((e) => e.ref === gap.sourcePostId)!;
        const data = { sourcePostId: source.ref, network: "facebook", format: "image", media: source.assetIds, caption: "Une recette à partager" };
        expect((await call("posts.draft", { ...data, network: "instagram" })).ok).toBe(false);
        expect((await call("posts.draft", { ...data, sourcePostId: "autre-projet" })).ok).toBe(false);
        expect((await call("posts.draft", { ...data, media: [] })).ok).toBe(false);
        const draft = await call("posts.draft", data);
        expect(draft.ok, draft.summary).toBe(true);
        expect((await call("posts.draft", data)).ok).toBe(false);
      }
      expect((await call("calendar.validate")).ok).toBe(false);
      await call("calendar.plan", { days }); // reprendre les réseaux déjà choisis
      const fixed = readCalendar(pid)!;
      expect(fixed.entries).toHaveLength(days * 2);
      expect(fixed.entries.every((e) => e.mode === "manuel" && e.status === "a_publier")).toBe(true);
      expect(fixed.entries.filter((e) => e.network === "instagram").map((e) => e.id).sort())
        .toEqual(cal.entries.filter((e) => e.network === "instagram").map((e) => e.id).sort());
      expect(fixed.missing).toBe(0);
      expect((await call("calendar.validate")).ok).toBe(true);
      expect(currentStep(journeyOf(cid))).toBe(12);
      expect(emptySpend()).toEqual(before);
    },
  );

  it("contrôle les médias du lot, toutes les dates et les fichiers encore disponibles dans le calendrier", async () => {
    const { ctx, user, pid, cid, call } = await fixture(9, "products");
    const p = loadProject(pid);
    setJsonSetting("sina.etapes_ouvertes", [9, 10, 11, 12, 13]);
    const ids: string[] = [],
      media: string[] = [];
    for (let i = 0; i < 7; i++) {
      const aid = await seedCutout(user.id, pid, "#4159a" + i);
      media.push(aid);
      const post = createManualPost(p, user.id, {
        network: "instagram",
        format: "image",
        title: "Recette " + i,
        caption: "Idée du jour " + i,
        hashtags: "fruits",
        media: [aid],
      });
      ids.push(post.id);
      if (!i) {
        const c = planCalendar(p, { days: 7, perDay: 1, networks: ["instagram"] });
        expect(c.missing).toBe(6);
        expect((await call("calendar.validate")).ok).toBe(false);
      }
    }
    const job = enqueue({
      userId: user.id,
      projectId: pid,
      type: "social.v2.produce",
      payload: { projectId: pid, ids },
    });
    trackJob(cid, ctx.runId, job.id, "native");
    updateJourney(cid, (j) => {
      j.posts = {
        groups: [],
        judged: "juges",
        overall: "",
        notes: [],
        round: 1,
        at: 1,
        created: { networks: ["instagram"], postIds: ids, jobId: job.id, at: 1 },
      };
    });
    expect((await call("posts.validate")).ok).toBe(false);
    run("UPDATE jobs SET status='done',result='{}' WHERE id=?", job.id);
    run("UPDATE posts SET media='[]' WHERE id=?", ids[4]);
    expect((await call("posts.validate")).ok).toBe(false);
    run("UPDATE posts SET media=? WHERE id=?", JSON.stringify([media[4]]), ids[4]);
    updateJourney(cid, (j) => {
      j.posts!.created!.waitingGroups = [2];
    });
    expect((await call("posts.validate")).ok).toBe(false);
    const extra = enqueue({
      userId: user.id,
      projectId: pid,
      type: "social.v2.produce",
      payload: { projectId: pid, ids: ids.slice(-1) },
    });
    trackJob(cid, ctx.runId, extra.id, "native");
    run("UPDATE jobs SET status='done',result='{}' WHERE id=?", extra.id);
    updateJourney(cid, (j) => {
      const current = j.posts!.created!;
      delete current.waitingGroups;
      current.previousJobs = [current.jobId];
      current.jobId = extra.id;
    });
    expect((await call("posts.validate")).ok).toBe(false); // doublon entre deux tâches
    run("UPDATE jobs SET payload=? WHERE id=?", JSON.stringify({ projectId: pid, ids: ids.slice(0, -1) }), job.id);
    run("UPDATE posts SET media='[]' WHERE id=?", ids[0]);
    expect((await call("posts.validate")).ok).toBe(false); // la première série est revérifiée aussi
    run("UPDATE posts SET media=? WHERE id=?", JSON.stringify([media[0]]), ids[0]);
    // Son accord vaut dans tout le Studio : validées dans l'onglet Publications aussi. Une publication qui a un défaut n'est pas
    // dite prête : SINA la nomme, avec la raison, et ne l'arrête pas en chemin.
    const legende = one<{ caption: string }>("SELECT caption FROM posts WHERE id=?", ids[6])!.caption;
    run("UPDATE posts SET caption='' WHERE id=?", ids[6]);
    const valide = await call("posts.validate");
    expect(valide.ok).toBe(true);
    expect((valide.data as any).aCorriger).toEqual([{ postId: ids[6], titre: expect.any(String), raison: expect.stringMatching(/Il manque le texte/) }]);
    expect(valide.summary).toMatch(/1 reste à corriger avant de partir : « .+ » \(Il manque le texte/);
    const etats = () => ids.map((x) => one<{ status: string }>("SELECT status FROM posts WHERE id=?", x)!.status);
    expect(etats().slice(0, 6)).toEqual(Array(6).fill("approved"));
    expect(etats()[6]).not.toBe("approved");
    run("UPDATE posts SET caption=? WHERE id=?", legende, ids[6]);
    expect((await call("posts.validate")).ok).toBe(true);
    expect(etats()).toEqual(Array(7).fill("approved"));
    decideParcours(user, cid, { action: "later", step: 10 });
    await call("calendar.plan", { days: 7, perDay: 1, networks: ["instagram"], includeAds: true });
    const c = readCalendar(pid)!;
    expect(c.entries).toHaveLength(7);
    expect(c.settings.includeAds).toBe(false);
    expect(calendarReady(p, c)).toBe(true);
    const other = await seedCutout(user.id, pid, "#ad12ca");
    run("UPDATE posts SET media=? WHERE id=?", JSON.stringify([other]), ids[2]);
    expect((await call("calendar.validate")).ok).toBe(false); // même une image valide ne remplace pas celle du planning
    const { calendarView } = await import("@/lib/syna-agent/calendar");
    expect(
      calendarView(p, c)
        .days.flatMap((day) => day.items)
        .find((it) => it.entryId === "pub:" + ids[2]),
    ).toMatchObject({ status: "introuvable", files: [] });
    run("UPDATE posts SET media=? WHERE id=?", JSON.stringify([media[2]]), ids[2]);
    run("UPDATE assets SET deleted_at=? WHERE id=?", Date.now(), media[5]);
    expect((await call("calendar.validate")).ok).toBe(false);
    run("UPDATE assets SET deleted_at=NULL WHERE id=?", media[5]);
    run("UPDATE posts SET scheduled_at=scheduled_at+10 WHERE id=?", ids[3]);
    expect((await call("calendar.validate")).ok).toBe(false);
    run("UPDATE posts SET scheduled_at=scheduled_at-10 WHERE id=?", ids[3]);
    expect((await call("calendar.validate")).ok).toBe(true);
    expect(currentStep(journeyOf(cid))).toBe(12);
    expect(
      one(
        "SELECT 1 FROM posts WHERE project_id=? AND (remote_id IS NOT NULL OR status IN ('published','scheduled'))",
        pid,
      ),
    ).toBeUndefined();
  });
  it("sépare les rendus MP4 organiques et publicitaires, sans jamais les diffuser ni les substituer", async () => {
    const { user, pid, call, ctx, cid } = await fixture(9, "products");
    const { videoDelivery } = await import("@/lib/media/delivery-check");
    setJsonSetting("sina.etapes_ouvertes", [9, 10, 11]);
    const { renderLatest } = await import("@/lib/video-v2/engine");
    const { adSources, calendarView } = await import("@/lib/syna-agent/calendar");
    const { getJob } = await import("@/lib/jobs");
    const { getAsset } = await import("@/lib/library");
    const p = loadProject(pid);
    const image = await seedCutout(user.id, pid, "#345f28");
    const before = emptySpend().calls;
    const draft = {
      title: "Le bon geste",
      network: "instagram",
      format: "reel",
      caption: "Garde cette astuce pour la prochaine fois.",
      media: [image],
    };
    expect((await call("posts.draft", draft)).ok).toBe(false);
    expect((await call("posts.draft", { ...draft, network: "youtube", format: "image" })).ok).toBe(false);
    expect((await call("posts.draft", { ...draft, network: "linkedin", format: "image" })).ok).toBe(true);
    const films: string[] = [];
    for (const purpose of ["organic", "ad"]) {
      const r = await call("video.montage", {
        purpose,
        aspect: purpose === "ad" ? "1:1" : "9:16",
        scenes: [{ assetId: image, durationS: 2, title: "Le bon geste" }],
        music: "none",
      });
      expect(r.ok, r.summary).toBe(true);
      const { docKey, expectedVersionId } = JSON.parse(getJob(r.jobs![0])!.payload);
      const film = await renderLatest(null, pid, docKey, { scale: 0.25, fps: 6, expectedVersionId });
      const aid = film.videoAssetId;
      films.push(aid);
      expect(getAsset(aid)).toMatchObject({ mime: "video/mp4", kind: "video", status: "review" });
      expect(adSources(p)).toHaveLength(0);
      const validate = purpose === "organic" ? "posts.validate" : "ads.validate";
      const jid = r.jobs![0];
      trackJob(cid, ctx.runId, jid, "native");
      expect((await call(validate)).ok).toBe(false); // pas encore livré
      const delivery = await videoDelivery(pid, aid);
      run("UPDATE jobs SET status='done',result=? WHERE id=?", JSON.stringify({ ...film, delivery }), jid);
      expect((await call(validate)).ok).toBe(false); // pas encore approuvé
      // Décision du client simulée en base sur ce compte de test. L'encodeur et les fichiers sont réels.
      run("UPDATE assets SET status='approved' WHERE id=?", aid);
      if (purpose === "organic") {
        expect(adSources(p)).toHaveLength(0);
        expect((await call(validate)).ok).toBe(false); // le MP4 doit aussi être dans son brouillon
        expect((await call("posts.draft", { ...draft, media: [aid] })).ok).toBe(true);
      } else {
        expect((await call("calendar.plan", { includeAds: true })).ok).toBe(false);
        updateJourney(cid, (j) => {
          j.films!.ad = ["autre-campagne"];
        });
        expect((await call(validate)).ok).toBe(false);
        updateJourney(cid, (j) => {
          j.films!.ad = [jid];
        });
      }
      const accepted = await call(validate);
      expect(accepted.ok, accepted.summary).toBe(true);
      expect(currentStep(journeyOf(cid))).toBe(purpose === "organic" ? 10 : 11);
    }
    expect(adSources(p).map((x) => x.videoId)).toEqual([films[1]]);
    expect((await call("calendar.plan", { days: 7, perDay: 1, includeAds: true })).ok).toBe(true);
    const cal = readCalendar(pid)!;
    const items = () => calendarView(p, cal).days.flatMap((d) => d.items);
    const ad = () => items().find((i) => i.kind === "publicite");
    expect(ad()?.files[0].assetId).toBe(films[1]);
    expect(items().find((i) => i.format === "reel")?.files[0].assetId).toBe(films[0]);
    expect(planCalendar(p, { days: 7, perDay: 1, includeAds: false }).entries.some((e) => e.kind === "publicite")).toBe(
      false,
    );
    run("UPDATE assets SET deleted_at=? WHERE id=?", Date.now(), films[1]);
    expect(ad()?.status).toBe("introuvable");
    expect(adSources(p)).toHaveLength(0);
    expect(emptySpend().calls).toBe(before);
  }, 120000);
});
