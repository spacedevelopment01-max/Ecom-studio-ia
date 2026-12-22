/**
 * SANS ANGLE MARKETING (22 décembre 2026). Le client a le droit de s'en passer, avant ou après en avoir choisi un.
 *  - une entreprise de services qui s'en passe prépare ses publications comme les autres (le Studio les lui refusait) ;
 *  - sans aucun choix de sa part, le choix lui est toujours demandé ;
 *  - s'il en choisit un plus tard, ses publications d'avant se relisent ; s'il y renonce, l'ancien n'est plus suivi nulle part.
 * Aucun appel à l'IA, aucune dépense.
 */
import { expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }), headers: async () => new Headers() }));
import { clientFixture } from "./mission154-fixtures";
import { all, id, now, one, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { loadProject } from "@/lib/projects";
import { grantProjectPlan } from "@/lib/project-subscriptions";
import { activateSinaAngle, activeStrategy, assertContentAlignment, communicationSansAngle, confirmerPublication, getStrategyState, publicationsHorsAngle } from "@/lib/marketing-strategy";
import type { MarketingAngle } from "@/lib/marketing-strategy/types";
import { jobStrategy, withCommunicationStrategy, strategySelection } from "@/lib/strategy-consumption";
import { createPlanV2 } from "@/lib/social-v2/planner";
import { creerSoiMeme } from "@/lib/social-v2/soi-meme";
import { threadFor } from "@/lib/syna-agent/thread";
import { journeyOf, setStep, updateJourney } from "@/lib/syna-agent/journey";
import { getTool } from "@/lib/syna-agent/registry";
import { apresValidation, ferme, registreOf } from "@/lib/syna-agent/verrous";
import { SINA_ANGLE_IDS } from "@/lib/marketing-strategy/types";

process.env.STUDIO_SYNA_AGENT = "1";
const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
const demain = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
const plan = () => ({ startDate: demain(), days: 2, perDay: 1, timezone: "Europe/Paris", platforms: [{ platform: "instagram" as const }], lang: "fr" as const });
const angle = (n = 0): MarketingAngle => ({ id: SINA_ANGLE_IDS[n], title: `Angle ${n + 1}`, audience: "Des gens pressés", situation: "", notPriority: "", tension: "", motivation: "Gagner du temps", benefit: "Du calme", promise: "", rationale: "", proofs: [], objections: [], limits: [], tone: "calme", messages: ["Un moment à vous"], exclusions: [], visualDirection: "", examples: { hero: "", subtext: "", cta: "", advertisement: "" }, source: "creative_hypothesis", sources: [] }) as unknown as MarketingAngle;
async function depart(services: boolean) {
  const f = await clientFixture({ services, strategy: null, copySource: "ai" }), cid = threadFor(f.user as never, f.pid);
  grantProjectPlan(f.pid, "dominer");
  updateJourney(cid, (j) => { j.outside = false; for (const k of [0, 1, 2, 3]) setStep(j, k, "done"); });
  return { ...f, cid, ctx: { user: f.user, projectId: f.pid, conversationId: cid, runId: id(), natif: true, attachment: () => null } as never };
}
const passer = (ctx: never, mots: string) => fr(async () => getTool("angles.passer")!.run(ctx, { mots } as never));
const ecrit = (cid: string, texte: string) => run("INSERT INTO syna_messages(id,conversation_id,seq,role,content_json,created_at) VALUES(?,?,(SELECT COALESCE(MAX(seq),0)+1 FROM syna_messages WHERE conversation_id=?),'user',?,?)", id(), cid, cid, JSON.stringify({ text: texte }), now());

it("une entreprise de services qui se passe d'angle prépare sa communication ; sans choix, il lui est demandé", async () => {
  const t = await depart(true);
  expect(() => createPlanV2(loadProject(t.pid), plan())).toThrowError(expect.objectContaining({ code: "strategy_communication_choice_required" }));
  expect(getStrategyState(t.pid).sansAngle).toBe(false);
  expect((await passer(t.ctx, "je ne veux pas d'angle marketing")).ok).toBe(true);
  expect(communicationSansAngle(t.pid)).toBe(true);
  expect(getStrategyState(t.pid)).toMatchObject({ sansAngle: true, usedAngleIds: [], active: null });
  const p = createPlanV2(loadProject(t.pid), plan());
  const posts = all<{ id: string }>("SELECT id FROM posts WHERE project_id=? AND engine='v2'", t.pid);
  expect(p.planId).toBeTruthy();
  expect(posts.length).toBeGreaterThan(0);
  expect(withCommunicationStrategy(t.pid, () => strategySelection(t.pid))).toBeNull();
  expect(jobStrategy(t.pid, "social.v2.produce", { projectId: t.pid, action: "produce", ids: posts.map((x) => x.id) })).toBeNull();
  for (const x of posts) expect(() => assertContentAlignment(t.pid, "post", x.id, { operation: "publish" })).not.toThrow();
  expect(all("SELECT id FROM ai_calls WHERE project_id=? AND id NOT GLOB 'fixture_research_*'", t.pid)).toHaveLength(0);
});

it("il choisit un angle plus tard : ce qu'il avait validé sans angle se relit, puis convient", async () => {
  const t = await depart(true);
  await passer(t.ctx, "pas d'angle pour moi");
  const { ids } = fr(() => creerSoiMeme(loadProject(t.pid), t.user.id, { cle: `essai-${id()}`, networks: ["instagram"], title: "", caption: "Un atelier de tournage pour deux, un samedi matin.", hashtags: "", link: null, media: [], at: null, brouillon: false }));
  run("UPDATE posts SET status='approved' WHERE id=?", ids[0]);
  expect(publicationsHorsAngle(t.pid).size).toBe(0);
  const a = activateSinaAngle(t.pid, angle(0), id());
  updateJourney(t.cid, (j) => { j.angleChoice = { id: a.angleId, ids: [a.angleId], at: Date.now() }; });
  expect(communicationSansAngle(t.pid)).toBe(false);
  expect([...publicationsHorsAngle(t.pid).keys()]).toEqual(ids);
  confirmerPublication(t.pid, ids[0]);
  expect(publicationsHorsAngle(t.pid).size).toBe(0);
});

it.each([["services", true], ["produits", false]] as const)("%s : il renonce à l'angle choisi, avec ses mots ; l'angle n'est plus suivi, l'étape se rouvre d'elle-même", async (_n, services) => {
  const t = await depart(services), a = activateSinaAngle(t.pid, angle(1), id());
  updateJourney(t.cid, (j) => { j.angleChoice = { id: a.angleId, ids: [a.angleId], at: Date.now() }; setStep(j, 4, "done"); });
  apresValidation(t.cid, "angles.choose", { ok: true, summary: "Angle choisi" });
  expect(ferme(registreOf(t.cid), "angle")).toBe(true);
  // Jamais à sa place : des mots qu'il n'a pas écrits ne retirent rien.
  expect((await passer(t.ctx, "je ne veux plus de cet angle")).ok).toBe(false);
  expect(activeStrategy(t.pid)?.id).toBe(a.id);
  ecrit(t.cid, "Finalement je ne veux plus de cet angle, on continue avec ma marque.");
  const r = await passer(t.ctx, "je ne veux plus de cet angle");
  expect(r.ok, r.summary).toBe(true);
  expect(r.hint).toMatch(/propose de relire/);
  expect(activeStrategy(t.pid)).toBeNull();
  expect(journeyOf(t.cid)).toMatchObject({ sansAngle: { mots: "je ne veux plus de cet angle" } });
  expect(journeyOf(t.cid).angleChoice).toBeFalsy();
  expect(journeyOf(t.cid).steps[4]?.status).toBe("skipped");
  expect(ferme(registreOf(t.cid), "angle")).toBe(false);
  // L'historique reste, et il peut en reprendre un.
  expect(one<{ n: number }>("SELECT COUNT(*) n FROM marketing_strategy_versions WHERE project_id=?", t.pid)!.n).toBeGreaterThan(0);
  expect(activateSinaAngle(t.pid, angle(1), id()).angleId).toBe(a.angleId);
});
