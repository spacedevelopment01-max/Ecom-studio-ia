/**
 * IL CHANGE D'ANGLE EN ROUTE (23 décembre 2026). Son plan de publications est écrit pour une clientèle ; il en choisit une autre, ou y renonce.
 * Avant : la création de ses images était refusée sans issue (« recharger la page »), et SINA ne disait pas que son site et son plan parlaient
 * encore aux clients d'avant. Un nom d'angle écrit de travers par la stratège ne fait plus rien repayer. Aucun appel à l'IA, aucune dépense.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { StrategieV2 } from "@/lib/syna-agent/angles-v2/dossier";

vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (["anthropic", "openai"].includes(p) ? "cle-de-test-1234567890abcdef" : null) }));
process.env.STUDIO_SYNA_AGENT = "1";

describe("il change d'angle en route", async () => {
  const { all, id } = await import("@/lib/db"), { setJsonSetting } = await import("@/lib/settings"), { runWithLang } = await import("@/lib/i18n-server");
  const { account, project } = await import("./conversation209-fixtures"), { threadFor } = await import("@/lib/syna-agent/thread"), { getTool } = await import("@/lib/syna-agent/registry");
  const J = await import("@/lib/syna-agent/journey"), C = await import("@/lib/syna-agent/angles-v2/chaine"), P = await import("@/lib/syna-agent/posts-plan"), { strategySelection } = await import("@/lib/strategy-consumption");
  const fr = <T,>(f: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => f());
  const NOMS = ["Le coin à soi", "La maison qu'on garde", "Le geste de l'atelier"], NOUVEAUX = ["Le premier chez-soi", "Le grand rangement", "Le week-end long"];
  const strategie = (i: 1 | 2 | 3, noms = NOMS): StrategieV2 => ({ id: `strategie-${i}`, titre: noms[i - 1], clientele: "Des personnes qui rentrent tard et veulent souffler.", psychologie: "Elles cherchent le calme.", pourquoi: "La forme enveloppe.", emotion: "Le calme.", positionnement: "La marque du soir.", signature: "Le soir commence ici.", accroche: "Enfin assis.", campagne: "Une série d'affiches à la tombée du jour.", conditions: [], controles: [] });
  const groupe = (o: object = {}) => ({ angleId: "strategie-1", subject: "conseil" as const, title: "Le bon angle pour lire le soir", points: ["Une lampe à hauteur d'épaule"], cta: "À garder pour ce soir", caption: "Le soir, une seule lampe suffit. Posée à hauteur d'épaule, elle éclaire la page et laisse le reste de la pièce au calme.", hashtags: ["#lecturedusoir"], visual: "Photographie d'ambiance vue de trois quarts : une lampe allumée près d'une fenêtre, un livre ouvert posé sur une table en bois, lumière chaude du soir, la partie gauche reste calme.", look: "Plan rapproché, tons chauds, photo d'ambiance.", product: null, ...o });
  const trois = (angleId = "strategie-1") => [groupe({ angleId }), groupe({ angleId, subject: "coulisses", title: "Dans l'atelier, le choix du tissu", hashtags: [] }), groupe({ angleId, subject: "question", title: "Thé ou tisane, le soir ?", hashtags: [] })];
  const garde = { groups: [1, 2, 3].map((n) => ({ groupe: n, verdict: "garde", why: "Elle tient.", fixes: [] })), overall: "Un plan net." };
  let reprises = 0;
  async function depart() {
    const user = await account(), pid = project(user) as string, cid = threadFor(user, pid), ctx = () => ({ user, conversationId: cid, runId: id(), projectId: pid, natif: true, attachment: () => null }) as never;
    const list = [strategie(1), strategie(2), strategie(3)].map(C.angleDeLaStrategie);
    J.updateJourney(cid, (x) => { x.outside = false; for (let n = 0; n <= 3; n++) J.setStep(x, n, "done"); x.anglesExpliques = { at: Date.now() }; x.angles = { methode: "v2", list, shown: list.map((a) => ({ id: a.id })), recommendedId: null, recommendation: "", sourceCount: 2, at: Date.now(), round: 1 } as never; });
    const geste = (nom: string, args: object = {}) => fr(() => getTool(nom)!.run(ctx(), getTool(nom)!.args.parse(args) as never)) as Promise<{ ok: boolean; summary: string; hint?: string; jobs?: string[] }>, devis = (nom: string, args: object = {}) => fr(() => getTool(nom)!.estimate!(ctx(), args as never)) as Promise<{ probableMicro: number; label: string }>;
    const plan = async (groupes = trois()) => {
      P.postsPlanDeps.plan = async () => ({ groups: groupes }); P.postsPlanDeps.judge = async () => garde; P.postsPlanDeps.fix = async () => { reprises++; return { groups: [] }; };
      await fr(() => P.runPostsPlanJob({ job: { id: id() }, payload: { projectId: pid, conversationId: cid, capMicro: 2_000_000 }, progress: () => undefined, step: async (_k: string, f: () => Promise<unknown>) => f() } as never)); return J.journeyOf(cid).posts!;
    };
    return { user, pid, cid, geste, devis, plan, j: () => J.journeyOf(cid) };
  }
  beforeAll(() => { setJsonSetting("sina.angles.v2", true); setJsonSetting("sina.etapes_ouvertes", [9, 10, 11, 12, 13]); });
  afterEach(() => { for (const k of ["plan", "judge", "fix"] as const) delete P.postsPlanDeps[k]; reprises = 0; });

  it("un angle nommé de travers par la stratège est ramené au sien par le code : rien n'est réécrit ni repayé", async () => {
    const t = await depart(); expect((await t.geste("angles.choose", { angleId: "strategie-1" })).ok).toBe(true);
    const p = await t.plan([groupe({ angleId: "Le coin à soi" }), groupe({ angleId: "angle principal", subject: "coulisses", title: "Dans l'atelier, le choix du tissu", hashtags: [] }), groupe({ subject: "question", title: "Thé ou tisane, le soir ?", hashtags: [] })]);
    expect(p.groups.map((g) => [g.angleId, g.pour, g.doubt])).toEqual(Array(3).fill(["strategie-1", "Le coin à soi", undefined])); expect(reprises).toBe(0);
    expect((await t.devis("posts.create", { networks: ["instagram"] })).label).toMatch(/les 3 publications créées/);
  });

  it("il choisit un autre angle après son plan : SINA apprend ce qui parle encore aux clients d'avant, et la création propose deux issues", async () => {
    const t = await depart(); expect((await t.geste("angles.choose", { angleId: "strategie-1" })).hint).toBeUndefined(); await t.plan();
    const c = await t.geste("angles.choose", { angleId: "strategie-2" });
    expect(c.ok, c.summary).toBe(true); expect(c.hint).toMatch(/Ce qui est déjà fait ne parle pas encore à ces clients-là \(il visait « Le coin à soi »\) : son plan de publications\. Dis-le-lui .* rien ne se refait sans son accord\. Son plan de publications se réécrit \(posts\.plan\) ou se reprend, gratuitement/);
    await expect(t.devis("posts.create", { networks: ["instagram"] })).rejects.toThrow(/Les publications 1, 2, 3 de ce plan sont écrites pour « Le coin à soi » ; depuis, c'est « La maison qu'on garde »\. Dis-le-lui/);
    expect(await t.geste("posts.create", { networks: ["instagram"], groups: [2] })).toMatchObject({ ok: false, summary: expect.stringMatching(/La publication 2 de ce plan est écrite pour/) });
    // Première issue : un nouveau plan, sans qu'il ait à trouver les mots (avant : « le plan est déjà prêt »).
    expect((await t.devis("posts.plan")).label).toMatch(/le plan de tes trois prochaines publications/); const r = await t.geste("posts.plan"); expect(r.jobs).toHaveLength(1);
    // Seconde issue : elle les relit pour ces clients-là, reprend un titre, garde les autres ; tout peut être créé, pour le nouvel angle.
    expect((await t.geste("posts.corriger", { groupe: 1, titre: "Une lampe qui reste, soir après soir" })).ok).toBe(true); for (const groupe of [2, 3]) expect((await t.geste("posts.corriger", { groupe, garder: true })).ok).toBe(true);
    expect(t.j().posts!.groups.map((g) => [g.angleId, g.pour])).toEqual(Array(3).fill(["strategie-2", "La maison qu'on garde"]));
    // La première pour Instagram, les deux autres pour Instagram et Facebook : chaque publication a ses réseaux (avant : « reprends les mêmes réseaux »).
    const une = await t.geste("posts.create", { networks: ["instagram"], groups: [1] }); expect(une.ok, une.summary).toBe(true); expect(une.jobs).toHaveLength(1);
    const deux = await t.geste("posts.create", { networks: ["instagram", "facebook"], groups: [2, 3] }); expect(deux.ok, deux.summary).toBe(true); expect(t.j().posts!.created).toMatchObject({ networks: ["instagram", "facebook"], groupes: [1, 2, 3], previousJobs: une.jobs });
    expect(all("SELECT id FROM posts WHERE project_id=?", t.pid)).toHaveLength(5); expect(strategySelection(t.pid)?.angleId).toBe("strategie-2");
  });

  it("une nouvelle proposition reprend les mêmes numéros : c'est le nom de l'angle qui compte ; y renoncer se dit aussi", async () => {
    const t = await depart(); await t.geste("angles.choose", { angleId: "strategie-1" }); await t.plan();
    J.updateJourney(t.cid, (x) => { const list = ([1, 2, 3] as const).map((i) => C.angleDeLaStrategie(strategie(i, NOUVEAUX))); x.angles = { ...x.angles!, list, shown: list.map((a) => ({ id: a.id })), round: 2 } as never; x.angleChoice = undefined; });
    const c = await t.geste("angles.choose", { angleId: "strategie-1" }); expect(c.hint).toMatch(/il visait « Le coin à soi »/);
    await expect(t.devis("posts.create", { networks: ["instagram"], groups: [1] })).rejects.toThrow(/écrite pour « Le coin à soi » ; depuis, c'est « Le premier chez-soi »/);
    const u = await depart(); await u.geste("angles.choose", { angleId: "strategie-3" }); await u.plan(trois("strategie-3"));
    J.updateJourney(u.cid, (x) => { x.angleChoice = undefined; x.sansAngle = { at: Date.now(), mots: "sans angle" }; });
    await expect(u.devis("posts.create", { networks: ["instagram"] })).rejects.toThrow(/écrites pour « Le geste de l'atelier » ; depuis, c'est « Sa marque, sans angle marketing »/);
  });
});
