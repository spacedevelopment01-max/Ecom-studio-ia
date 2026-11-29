/**
 * Le rejeu des deux vérifications des angles v2 sur un dossier déjà payé (scripts/syna-recette/rejeu-angles-v2-verifications.mts),
 * avec des appels SIMULÉS : aucun appel payant, aucun téléchargement. Le dossier est fait des vrais fichiers de l'essai réel
 * du 28 novembre 2026 (tests/fixtures/angles-v2-essai) : l'étude, ses affirmations et leurs verdicts, le texte de création
 * et les conditions montrées.
 *
 * Il vérifie : aucun appel au modèle de la création ni aucun dépôt (POST /v1/responses), seul un GET de relecture ;
 * l'étude retrouve ses sources après la relecture avec include ; sans identifiant ou avec un 404, le rejeu continue sans
 * sources et le dit ; DEVIS_SEULEMENT ne fait aucun appel ; le dossier d'avant est gardé ; un appel au résultat incertain
 * n'est jamais relancé.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { Affirmation, DossierDesAngles, VerdictDocumentaire } from "@/lib/syna-agent/angles-v2/dossier";

const FIX = "tests/fixtures/angles-v2-essai";

describe("le rejeu des deux vérifications des angles v2 (appels simulés)", async () => {
  const billing = await import("@/lib/billing");
  const { one } = await import("@/lib/db");
  const { remember } = await import("@/lib/projects");
  const { setSetting } = await import("@/lib/settings");
  const { account, project } = await import("./conversation209-fixtures");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const J = await import("@/lib/syna-agent/journey");
  const D = await import("@/lib/ai/reponse-differee");
  const C = await import("@/lib/syna-agent/angles-v2/chaine");
  const DO = await import("@/lib/syna-agent/angles-v2/dossier");
  const VE = await import("@/lib/syna-agent/angles-v2/verification-etude");
  const VS = await import("@/lib/syna-agent/angles-v2/verification-strategies");
  const AS = await import("@/lib/syna-agent/angles-v2/affirmations-simples");
  const R =await import("../scripts/syna-recette/rejeu-angles-v2-verifications-outil");
  await (await import("../scripts/syna-recette/tarifs-verifies")).appliquerTarifsVerifies();
  setSetting("provider.openai.apiKey", "sk-faux-pour-les-tests", true);

  const essai = JSON.parse(fs.readFileSync(`${FIX}/havane.json`, "utf8")) as { texte: string; conditionsMontrees: string[][]; affirmations: Affirmation[]; verificationALEssai: { verdict: VerdictDocumentaire }[] };
  const ETUDE = fs.readFileSync(`${FIX}/etude-havane.md`, "utf8");
  const SOURCE = "https://source.example/maroquinerie";

  /** Le dossier tel que l'essai réel l'a gardé : sources vides, 22 verdicts sans aucun « confirmé », les conditions montrées. */
  const dossierDeLEssai = (reponseId: string): DossierDesAngles => {
    const champs = VS.decouperLesStrategies(essai.texte)!;
    return {
      version: 1,
      etude: { texte: ETUDE, affirmations: essai.affirmations, recherches: [{ type: "search", requete: "maroquinerie", url: null }], sources: [], reponseId, modele: "modele-de-recherche", at: 1 },
      verification: { lignes: essai.affirmations.map((a, i) => ({ affirmation: a.texte, url: a.url, verdict: essai.verificationALEssai[i].verdict, portee: "", note: "", parLeCode: false })), at: 2 },
      tours: [{ round: 1, texte: essai.texte, reponseId: "resp_creation", issues: [], at: 3, strategies: champs.map((c, i) => ({ id: `strategie-${i + 1}`, ...c, conditions: essai.conditionsMontrees[i], controles: [] })) }],
    };
  };

  async function clientDeLEssai(nom: string, reponseId: string) {
    const u = await account();
    const pid = project(u) as string;
    billing.syncAllowance(u.id);
    (await import("@/lib/db")).run("UPDATE projects SET name=? WHERE id=?", nom, pid);
    const cid = threadFor(u, pid);
    const dossier = dossierDeLEssai(reponseId);
    remember(pid, { kind: "artifact", key: DO.CLE_DU_DOSSIER, value: JSON.stringify(dossier), source: "ai", origin: "system" });
    J.updateJourney(cid, (x) => {
      x.start = { business: { value: "products", status: "answered", source: "client", at: 1 }, offer: { value: "maroquinerie : cabas, portefeuille, ceinture", status: "answered", source: "client", at: 1 } } as never;
      const list = dossier.tours[0].strategies.map((s) => C.angleDeLaStrategie(s));
      x.angles = { methode: "v2", list, shown: list.map((a: { id: string }) => ({ id: a.id })), recommendedId: null, recommendation: "", sourceCount: 0, quoteCount: 0, at: 3, judged: "juges", issues: [], round: 1 } as never;
    });
    return { u, pid, cid, dossier };
  }

  /** La réponse de recherche relue : le même texte, une citation, et les sources rendues par l'outil (avec include). */
  // Chaque lien de l'étude est une citation de la réponse (annotations), à sa place dans le texte, comme l'API les rend.
  const annotations = AS.citationsDuTexte(ETUDE).map((c) => ({ type: "url_citation", url: c.url, title: c.titre, start_index: c.debut, end_index: c.fin }));
  const reponseRelue = (id: string) => ({
    id, status: "completed", model: "modele-de-recherche", usage: { input_tokens: 110_602, output_tokens: 7_007 },
    output: [
      { type: "web_search_call", status: "completed", action: { type: "search", query: "maroquinerie France", sources: [{ type: "url", url: SOURCE }] } },
      { type: "message", content: [{ type: "output_text", text: ETUDE, annotations }] },
    ],
  });

  type Journal = { fetch: string[]; juges: string[]; deposes: number };
  const avantDepot = { ...D.depotDeps };
  const dossiers: string[] = [];
  const sortie = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "rejeu-angles-")); dossiers.push(d); return d; };
  afterEach(() => {
    Object.assign(D.depotDeps, avantDepot); VE.pagesDeps.lire = undefined; C.anglesV2Deps.ai = undefined;
    for (const d of dossiers.splice(0)) fs.rmSync(d, { recursive: true, force: true });
    delete process.env.STUDIO_ESSAI_PLAFOND_EUROS; delete process.env.STUDIO_ESSAI_DEBUT;
  });

  /** Les appels simulés : le réseau du fournisseur (relecture), les pages, le modèle de la création (jamais appelé), le juge. */
  function simuler(o: { relecture: "ok" | "404" } = { relecture: "ok" }, juge?: (d: any) => unknown): Journal {
    const log: Journal = { fetch: [], juges: [], deposes: 0 };
    D.depotDeps.fetch = (async (url: string, init: any) => {
      log.fetch.push(`${init?.method ?? "GET"} ${url}`);
      if ((init?.method ?? "GET") !== "GET") return new Response("{}", { status: 500 });
      if (o.relecture === "404") return new Response(JSON.stringify({ error: { message: "Response not found" } }), { status: 404 });
      return new Response(JSON.stringify(reponseRelue(decodeURIComponent(url.split("/responses/")[1].split("?")[0]))), { status: 200 });
    }) as never;
    // Les pages citées : le texte de l'étude (chaque chiffre s'y retrouve), sans téléchargement.
    VE.pagesDeps.lire = async () => ({ texte: ETUDE });
    C.anglesV2Deps.ai = () => ({ deposer: async () => { log.deposes++; throw new Error("interdit : aucune création"); }, juger: async () => { throw new Error("interdit"); } }) as never;
    (log as any).juger = (who: { userId: string }) => async (d: any) => {
      log.juges.push(d.etape);
      const rid = billing.reserve(who.userId, 30_000, { task: "strategy", provider: "anthropic", model: "simule" });
      billing.settle(rid, 15_000, null, "strategy");
      if (juge) return d.schema.parse(await juge(d));
      if (d.etape === "etude") return d.schema.parse({ lignes: [...String(d.prompt).matchAll(/^\[([^\]]+)\]/gm)].map((m) => ({ id: m[1], verdict: "confirme", portee: "2025, France", note: "" })) });
      const ok = { ok: true, detail: "" };
      return d.schema.parse({ strategies: [0, 1, 2].map((i) => ({ controles: Object.fromEntries(Object.keys(VS.REGLES).map((r) => [r, ok])), conditions: [`Nouvelle condition de la carte ${i + 1}, relue sur l'étude vérifiée.`] })) });
    };
    return log;
  }
  const rejouer = (log: Journal, clients: Awaited<ReturnType<typeof R.clientsDuRejeu>>, dir: string, extra: { rejeu?: number } = {}) =>
    R.rejeuDesVerifications({ clients, sortie: dir, plafondEuros: "0,50", juger: (log as any).juger, ...extra });

  it("seul un GET de relecture part (avec include), aucune création ni aucun dépôt ; l'étude retrouve ses sources ; le dossier d'avant est gardé", async () => {
    const c = await clientDeLEssai("Havane", "resp_havane");
    const log = simuler();
    const dir = sortie();
    const clients = await R.clientsDuRejeu("havane");
    expect(clients.map((x) => x.projectId)).toEqual([c.pid]);
    const r = await rejouer(log, clients, dir);
    expect(r.arret).toBeUndefined();

    // Le réseau : une seule lecture, avec les sources ; aucun POST /v1/responses ; le modèle de la création jamais appelé.
    expect(log.fetch).toEqual(["GET https://api.openai.com/v1/responses/resp_havane?include[]=web_search_call.action.sources"]);
    expect(log.deposes).toBe(0);
    expect(log.juges).toEqual(["etude", "strategies"]);

    // L'étude retrouve ses sources (rendues par l'outil, et la page citée), son texte inchangé.
    const apres = DO.lireDossier(c.pid);
    expect(apres.etude!.texte).toBe(ETUDE);
    expect(apres.etude!.sources).toContain(SOURCE);
    expect(apres.etude!.sources).toContain(AS.citationsDuTexte(ETUDE)[0].url);
    expect(r.clients[0].sourcesAvant).toBe(0);
    expect(r.clients[0].sourcesApres).toBeGreaterThanOrEqual(2);

    // La nouvelle vérification (affirmations simples, jugées) et les nouvelles conditions, dans le dossier et sur les cartes.
    expect(r.clients[0].verdictsAvant.confirme).toBe(0);
    expect(r.clients[0].verdictsApres!.confirme).toBeGreaterThan(0);
    expect(apres.verification!.lignes.some((l) => l.verdict === "confirme")).toBe(true);
    expect(apres.tours[0].texte).toBe(essai.texte);
    expect(apres.tours[0].reponseId).toBe("resp_creation");
    expect(apres.tours[0].strategies.map((s) => s.conditions[0])).toEqual([1, 2, 3].map((i) => `Nouvelle condition de la carte ${i}, relue sur l'étude vérifiée.`));
    expect(J.journeyOf(c.cid).angles!.list[0].proofsToConfirm[0]).toBe("Nouvelle condition de la carte 1, relue sur l'étude vérifiée.");

    // Le dossier d'avant, gardé à côté et dans la mémoire du projet.
    const garde = JSON.parse(fs.readFileSync(path.join(dir, "havane", "dossier.avant-rejeu.json"), "utf8"));
    expect(garde).toEqual(c.dossier);
    expect(JSON.parse(one<{ value: string }>("SELECT value FROM memory WHERE project_id=? AND key=?", c.pid, `${DO.CLE_DU_DOSSIER}.avant-rejeu`)!.value)).toEqual(c.dossier);
    expect(JSON.parse(fs.readFileSync(path.join(dir, "havane", "dossier.json"), "utf8")).etude.sources).toContain(SOURCE);

    // Le rapport : verdicts avant et après, conditions avant et après par carte, dépense comptée.
    const rapport = fs.readFileSync(path.join(dir, "havane", "rapport-rejeu-1.txt"), "utf8");
    expect(rapport).toMatch(/Confirmé\s+0\s+\d+/);
    expect(rapport).toContain(essai.conditionsMontrees[0][1]);
    expect(rapport).toContain("Nouvelle condition de la carte 3");
    expect(rapport).toMatch(/Dépense comptée par le Studio pour ce client : 0,0300 €/);
    expect(r.depenseMicro).toBe(30_000);
    expect(fs.readFileSync(path.join(dir, "rapport-rejeu-1.txt"), "utf8")).toContain("Havane");

    // La même commande, une seconde fois : rien n'est relu ni rejugé (rien n'est payé deux fois), l'ancien dossier reste.
    const r2 = await rejouer(log, await R.clientsDuRejeu("havane"), dir);
    expect(r2.clients[0].dejaFait).toBe(true);
    expect(log.fetch).toHaveLength(1);
    expect(log.juges).toHaveLength(2);
    expect(JSON.parse(fs.readFileSync(path.join(dir, "havane", "dossier.avant-rejeu.json"), "utf8"))).toEqual(c.dossier);
  });

  it("sans identifiant gardé : aucune lecture, le rejeu continue sans les sources et le dit", async () => {
    const c = await clientDeLEssai("Sans Identifiant", "");
    const log = simuler();
    const dir = sortie();
    const r = await rejouer(log, await R.clientsDuRejeu(c.pid), dir);
    expect(log.fetch).toEqual([]);
    expect(log.juges).toEqual(["etude", "strategies"]);
    expect(r.clients[0].relecture).toMatch(/identifiant de la réponse de recherche n'a pas été gardé/);
    expect(r.clients[0].relecture).toMatch(/continue sans les sources/);
    expect(DO.lireDossier(c.pid).etude!.sources).toEqual([]);
    expect(fs.readFileSync(path.join(dir, "sans-identifiant", "rapport-rejeu-1.txt"), "utf8")).toMatch(/n'a pas été gardé/);
  });

  it("identifiant expiré (404) : le rejeu le dit clairement et continue sans les sources", async () => {
    const c = await clientDeLEssai("Fil d'Or", "resp_efface");
    const log = simuler({ relecture: "404" });
    const dir = sortie();
    const clients = await R.clientsDuRejeu("fil-dor");
    expect(clients.map((x) => x.projectId)).toEqual([c.pid]);
    const r = await rejouer(log, clients, dir);
    expect(log.fetch).toEqual(["GET https://api.openai.com/v1/responses/resp_efface?include[]=web_search_call.action.sources"]);
    expect(r.clients[0].relecture).toMatch(/HTTP 404 : identifiant expiré, ou effacé/);
    expect(r.arret).toBeUndefined();
    expect(log.juges).toEqual(["etude", "strategies"]);
    expect(DO.lireDossier(c.pid).etude!.sources).toEqual([]);
    expect(DO.lireDossier(c.pid).verification!.lignes.some((l) => l.verdict === "confirme")).toBe(true);
  });

  it("un appel au résultat incertain arrête le rejeu ; il n'est jamais relancé, et rien n'est rangé", async () => {
    const c = await clientDeLEssai("Incertain", "resp_incertain");
    const log = simuler({ relecture: "ok" }, (d) => { if (d.etape === "etude") throw Object.assign(new Error("coupure réseau en plein appel"), { uncertain: true }); return {}; });
    const dir = sortie();
    const r = await rejouer(log, await R.clientsDuRejeu("incertain"), dir);
    expect(r.incertain).toBe(true);
    expect(r.arret).toMatch(/résultat incertain, jamais relancé/);
    expect(log.juges).toEqual(["etude"]);
    expect(DO.lireDossier(c.pid)).toEqual(c.dossier);
    // La même commande : refusée avant tout appel.
    const r2 = await rejouer(log, await R.clientsDuRejeu("incertain"), dir);
    expect(r2.incertain).toBe(true);
    expect(r2.arret).toMatch(/jamais relancé.*REJEU=2/);
    expect(log.juges).toEqual(["etude"]);
    expect(log.fetch).toHaveLength(1);
  });

  it("sans plafond, rien ne part", async () => {
    await clientDeLEssai("Sans Plafond", "resp_x");
    const log = simuler();
    await expect(R.rejeuDesVerifications({ clients: await R.clientsDuRejeu("sans-plafond"), sortie: sortie(), plafondEuros: "", juger: (log as any).juger })).rejects.toThrow(/PLAFOND_ESSAI_EUR/);
    expect(log.fetch).toEqual([]);
    expect(log.juges).toEqual([]);
  });

  it("le devis : les deux vérifications par client, et le plafond conseillé (deux fois le probable, arrondi)", async () => {
    const d = await R.devisDuRejeu(2);
    expect(d.probableMicro).toBe(2 * (d.etude.probableMicro + d.strategies.probableMicro));
    expect(d.maxMicro).toBe(2 * (d.etude.maxMicro + d.strategies.maxMicro));
    expect(d.plafondConseilleMicro).toBeGreaterThanOrEqual(2 * d.probableMicro);
    expect(R.devisEnTexte(d).join("\n")).toMatch(/pour 2 clients/);
  });

  it("DEVIS_SEULEMENT=1 : le script ne fait aucun appel (réseau coupé : il ne le remarque pas)", () => {
    const base = sortie();
    const garde = path.join(base, "garde-reseau.mjs"), journal = path.join(base, "appels.txt");
    fs.writeFileSync(garde, `import fs from "node:fs";\nglobalThis.fetch = async (u) => { fs.appendFileSync(${JSON.stringify(journal)}, String(u) + "\\n"); throw new Error("réseau interdit"); };\n`);
    const sortieDuScript = execFileSync(path.resolve("node_modules/.bin/tsx"), ["scripts/syna-recette/rejeu-angles-v2-verifications.mts"], {
      env: { ...process.env, DEVIS_SEULEMENT: "1", DATA_DIR: path.join(base, "studio"), NODE_OPTIONS: `--import ${garde}`, PLAFOND_ESSAI_EUR: "", STUDIO_ANTHROPIC_KEY: "" },
      encoding: "utf8", timeout: 120_000,
    });
    expect(sortieDuScript).toMatch(/Devis du rejeu des deux vérifications/);
    expect(sortieDuScript).toMatch(/pour 2 clients/);
    expect(fs.existsSync(journal)).toBe(false);
  });
});
