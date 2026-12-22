/**
 * UN PROJET QUI EXISTAIT AVANT SINA (22 décembre 2026). Ce qu'elle y créait (une marque, un angle, un plan de publications) se
 * payait puis se perdait : rien ne s'écrivait hors du parcours. Maintenant tout s'y range, sans chemin imposé : aucune étape
 * ne s'ouvre toute seule, le Studio ne se ferme pas, et le client n'est jamais ramené à « Étape 1 ». Aucune IA.
 */
import { describe, expect, it, vi } from "vitest";
import type { ToolContext } from "@/lib/syna-agent/types";

process.env.STUDIO_SYNA_AGENT = "1";
vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (p === "anthropic" ? "sk-ant-essai-0000000000" : null) }));

describe("SINA — un projet qui existait avant elle", async () => {
  const { account, project } = await import("./conversation209-fixtures");
  const { id, now, one, run } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const J = await import("@/lib/syna-agent/journey");
  const { underConstruction } = await import("@/lib/syna-agent/construction");
  const { threadView } = await import("@/lib/syna-agent/loop");
  const { getTool } = await import("@/lib/syna-agent/registry");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { cahierDuMoment } = await import("@/lib/syna-agent/cerveau/cahiers");
  const { ouEnEtesVous } = await import("@/lib/syna-agent/cerveau/etape");
  const fr = <T>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  /** Un projet créé il y a une semaine, et une conversation ouverte aujourd'hui. */
  async function ancien(o: { recent?: boolean; site?: boolean } = {}) {
    const user = await account(), pid = project(user) as string;
    run("UPDATE projects SET created_at=?, product_json=? WHERE id=?", now() - (o.recent ? 5_000 : 7 * 86_400_000), JSON.stringify({ name: "Bougies coulées à la main", category: "Bougies", summary: "Des bougies parfumées, en petite série.", audience: "Des gens qui offrent" }), pid);
    run("DELETE FROM theme_versions WHERE project_id=?", pid);
    if (o.site) run("INSERT INTO theme_versions(id,project_id,number,spec,author,created_at) VALUES(?,?,1,'{}','user',?)", id(), pid, now() - 4_000);
    const cid = threadFor(user, pid), ctx: ToolContext = { user, projectId: pid, conversationId: cid, runId: id(), natif: true, attachment: () => null };
    return { user, pid, cid, ctx, outil: (nom: string, args: object = {}) => fr(async () => { const t = getTool(nom)!; return t.run(ctx, t.args.parse(args)); }) };
  }
  const enBase = (cid: string) => JSON.parse(one<{ s: string }>("SELECT state_json s FROM agent_conversations WHERE id=?", cid)!.s).parcours;

  it("elle connaît déjà son activité, et rien ne lui est présenté comme un retard", async () => {
    const s = await ancien(), j = J.journeyOf(s.cid);
    expect(j).toMatchObject({ outside: true, start: { business: { value: "products" }, offer: { value: "Bougies coulées à la main. Bougies. Des bougies parfumées, en petite série." }, audience: { value: "Des gens qui offrent" } } });
    expect(J.JOURNEY_STEPS.every((x) => J.acquis(j, x.n))).toBe(true);
    expect(cahierDuMoment(j)).toBe("duree");
    expect(ouEnEtesVous(j)).toMatch(/^Son projet existait avant votre conversation : il n'a pas de chemin de création à suivre/);
    const v = threadView(s.user, s.cid);
    expect(v.journey).toMatchObject({ libre: true });
    expect(v.parcours).toBeNull();
    // Lire n'écrit rien ; un changement sans effet non plus.
    J.updateJourney(s.cid, () => undefined);
    expect(enBase(s.cid)).toBeUndefined();
  });

  it("ce qu'elle y crée reste : le travail se range, l'étape suivante ne s'ouvre pas, le Studio ne se ferme pas", async () => {
    const s = await ancien();
    J.updateJourney(s.cid, (x) => { x.posts = { round: 1, groups: [], judged: true } as never; J.setStep(x, 9, "review"); });
    let j = J.journeyOf(s.cid);
    expect(j).toMatchObject({ libre: true, posts: { round: 1 } });
    expect(j.outside).toBeUndefined();
    expect(J.currentStep(j)).toBe(9);
    expect(cahierDuMoment(j)).toBe("communication");
    expect(underConstruction(s.pid)).toBe(false);
    // Sa marque se termine : l'outil ouvre d'ordinaire l'étape des angles ; ici, c'est lui qui la demandera s'il en veut.
    J.updateJourney(s.cid, (x) => { J.setStep(x, 9, "done"); J.setStep(x, 3, "done"); J.setStep(x, 4, "todo"); });
    j = J.journeyOf(s.cid);
    expect([j.steps[3].status, j.steps[4].status]).toEqual(["done", "skipped"]);
    expect(J.currentStep(j)).toBe(13);
    // Une étape que personne n'a commencée n'est ni « passée » ni « en retard ».
    expect(J.phaseStatus(j, J.PHASES[0])).toBe("todo");
    expect(threadView(s.user, s.cid).journey).toMatchObject({ libre: true });
    expect(threadView(s.user, s.cid).parcours).toBeNull();
  });

  it("une marque se lance sans repasser par « Faire connaissance » ; un site dit ce qui lui manque avant toute carte", async () => {
    const s = await ancien();
    const devis = await fr(async () => getTool("identity.propose")!.estimate!(s.ctx, {}));
    expect(devis.maxMicro).toBeGreaterThan(0);
    const r = await s.outil("site.create", {});
    expect(r.ok).toBe(false);
    expect(r.summary).toMatch(/Avant de créer son site, il manque : .*(coordonnée|nom|e-mail)/i);
    const lance = await s.outil("identity.propose", {});
    expect(lance.ok, lance.summary).toBe(true);
    expect(lance.jobs).toHaveLength(1);
    expect(J.journeyOf(s.cid)).toMatchObject({ libre: true, steps: { 1: { status: "doing" } } });
    expect(cahierDuMoment(J.journeyOf(s.cid))).toBe("marque");
  });

  it("un projet qui a déjà son site n'est jamais pris pour un projet neuf, même tout récent", async () => {
    expect(J.journeyOf((await ancien({ recent: true, site: true })).cid).outside).toBe(true);
    expect(J.journeyOf((await ancien({ recent: true })).cid).outside).toBeUndefined();
  });
});
