/**
 * CE QUE LES CONVERSATIONS JOUÉES ONT APPRIS (22 décembre 2026). Trois clientes inventées ont parlé au nouveau cerveau, sans
 * aucune dépense. Leur verdict : très intelligente au début, « puis une personne gentille coincée derrière un formulaire ».
 * Chaque essai ci-dessous rejoue un de ces moments : un « oui à tout » refusé, une carte acceptée pour rien, un nom choisi
 * puis oublié, « montre-m'en d'autres », une promesse perdue. Aucun appel réel.
 */
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import { dit, fournisseur, geste, type Script } from "./sina-cerveau-fournisseur";

// Une clé fictive : le nouveau cerveau se croit branché, aucun appel ne part (le fournisseur est joué par l'essai).
vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (p === "anthropic" ? "sk-ant-essai-0000000000" : null) }));

process.env.STUDIO_SYNA_AGENT = "1";

describe("SINA — ce que les conversations jouées ont appris", async () => {
  const { all, json, one, run } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { setJsonSetting, setSetting } = await import("@/lib/settings");
  const { saveAsset } = await import("@/lib/library");
  const { account, project } = await import("./conversation209-fixtures");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { runAgent, submitMessage, threadView } = await import("@/lib/syna-agent/loop");
  const { addMessage, getRun } = await import("@/lib/syna-agent/store");
  const { getTool } = await import("@/lib/syna-agent/registry");
  const J = await import("@/lib/syna-agent/journey");
  const G = await import("@/lib/syna-agent/logo-graphistes");
  const A = await import("@/lib/syna-agent/logo-ameliore");
  const B = await import("@/lib/syna-agent/brand-chain");
  const I = await import("@/lib/syna-agent/tools/identity");
  const P = await import("@/lib/syna-agent/cerveau/paroles");
  const R = await import("@/lib/syna-agent/cerveau/rappels");
  const AV = await import("@/lib/syna-agent/cerveau/avant-la-carte");
  const { leMoment } = await import("@/lib/syna-agent/cerveau/moment");
  const { accueillirLeRetour } = await import("@/lib/syna-agent/cerveau/retour");
  const { postsPlanPrompt } = await import("@/lib/syna-agent/posts-plan");
  const { parleDUnePersonne } = await import("@/lib/atelier/garde-fous");

  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  let n = 0;
  const depart = async (business: "products" | "services" = "products") => { const user = await account(), pid = project(user, business) as string, cid = threadFor(user, pid); return { user, pid, cid, ctx: { user, projectId: pid, conversationId: cid, runId: `jouee-${++n}`, natif: true, attachment: () => null } as any }; };
  const lui = (cid: string, text: string) => addMessage(cid, "user", { text });
  const elle = (cid: string, message: string, question?: { text: string; choices?: string[] }) => addMessage(cid, "assistant", { message, question: question ?? null });
  const faire = (nom: string, ctx: any, args: unknown): Promise<any> => fr(async () => getTool(nom)!.run(ctx, getTool(nom)!.args.parse(args)));
  const devis = (nom: string, ctx: any, args: unknown): Promise<any> => fr(async () => getTool(nom)!.estimate!(ctx, getTool(nom)!.args.parse(args)));
  const taches = (pid: string, type?: string) => all<{ id: string; type: string; status: string; payload: string }>(`SELECT id,type,status,payload FROM jobs WHERE project_id=? AND type<>'syna.agent' ${type ? "AND type=?" : ""} ORDER BY created_at, rowid`, ...(type ? [pid, type] : [pid]));
  const parler = (user: any, cid: string, texte: string, script: Script) => fr(async () => {
    const f = fournisseur(script), r = submitMessage(user, cid, { requestId: `jouee-${++n}`, text: texte });
    for (let i = 0; i < 6; i++) { const x = getRun(r.id)!; if (x.status !== "queued" && !(x.status === "waiting_jobs" && i === 0)) break; await runAgent(r.id, x.job_id!, { natif: f.penser }); }
    return { f, r: getRun(r.id)! };
  });
  const dernierResultat = (cid: string) => json<any>(one<{ content_json: string }>("SELECT content_json FROM syna_messages WHERE conversation_id=? AND role='tool' ORDER BY seq DESC LIMIT 1", cid)!.content_json, {});
  afterEach(() => { setSetting("sina.etapes_ouvertes", null); setSetting("sina.retour", null); });

  // ------------------------------------------------------------------------------------------- ce qu'il a dit

  it("« oui à tout », « ni nom ni logo » dit plus tôt : c'est entendu ; une invention, elle, ne passe jamais", async () => {
    const { cid } = await depart();
    lui(cid, "Je fais des bols en grès, je n'ai ni nom ni logo, 32 € pièce");
    elle(cid, "Je vois trois types d'acheteurs : des jeunes couples qui s'installent, des gens qui cherchent un cadeau utile, des amoureux de la cuisine.", { text: "Ça te parle ?", choices: ["Oui, ces trois-là", "Plutôt le premier"] });
    lui(cid, "oui a tout");
    const e = P.entendu(cid);
    expect(P.estDit(e, "ni nom ni logo")).toBe(true);
    expect(P.estDit(e, "des jeunes couples qui s'installent")).toBe(true);
    expect(P.estDit(e, "32 €")).toBe(true);
    // Un nombre jamais dit, une qualité jamais dite : refusés, même avec un mot vrai au milieu.
    expect(P.estDit(e, "38 €")).toBe(false);
    expect(P.estDit(e, "des bols fabriqués en Bretagne depuis trois générations")).toBe(false);
    for (const [t, v] of [["oui a tout", true], ["ok vas-y", true], ["Oui, lance", true], ["non pas du tout", false], ["je préfère le bleu", false]] as const) expect([t, P.estUnAccord(t)]).toEqual([t, v]);
    // Sans accord, ce que SINA propose n'est pas sa parole à lui.
    const autre = await depart();
    lui(autre.cid, "Je fais des bols");
    elle(autre.cid, "Tes clients seraient des jeunes couples qui s'installent ?");
    lui(autre.cid, "je sais pas trop");
    expect(P.estDit(P.entendu(autre.cid), "des jeunes couples qui s'installent")).toBe(false);
  });

  it("sa marque commence dès que SINA en sait assez ; le reste s'enregistre plus tard, au bon moment", async () => {
    const { cid, ctx, pid } = await depart();
    lui(cid, "Je vends des bougies parfumées à la cire de soja pour des femmes qui aiment leur intérieur. Je n'ai rien, ni nom ni logo.");
    expect(await faire("start.confirm", ctx, {})).toMatchObject({ ok: false });
    const rep = await faire("start.answer", ctx, { answers: [{ field: "business", value: "products", status: "answered" }, { field: "offer", value: "des bougies parfumées à la cire de soja", status: "answered" }, { field: "audience", value: "des femmes qui aiment leur intérieur", status: "answered" }, { field: "existing", value: "ni nom ni logo", status: "answered" }] });
    expect(rep.ok, rep.summary).toBe(true);
    const c = await faire("start.confirm", ctx, {});
    expect(c.ok, c.summary).toBe(true);
    expect(J.journeyOf(cid).steps[0]?.status).toBe("done");
    // Donnée après coup, sa plateforme est reportée dans son projet comme si elle avait été dite au début.
    lui(cid, "Au fait je vendrai sur PrestaShop");
    await faire("start.answer", ctx, { answers: [{ field: "platform", value: "PrestaShop", status: "answered" }] });
    expect(one<{ platform: string }>("SELECT platform FROM projects WHERE id=?", pid)!.platform).toBe("prestashop");
  });

  // ------------------------------------------------------------------------------------------- une carte acceptée part toujours

  it("ce que l'outil refuserait après son clic se dit avant : pas de carte, et SINA sait pourquoi", async () => {
    const { user, cid, pid } = await depart();
    const { r } = await parler(user, cid, "Vas-y, crée ma marque", [[geste("identity_propose", { mot_au_client: "Je m'en occupe." })], [dit("Avant de créer, dis-moi ce que tu vends.")]]);
    expect(r.status).toBe("done");
    expect(threadView(user, cid).run?.pending ?? null).toBeNull();
    expect(dernierResultat(cid).summary).toMatch(/fiche de départ n'est pas encore validée/);
    expect(taches(pid)).toEqual([]);
  });

  it("jouer un geste à blanc ne laisse aucune trace, et aucune création n'attend quoi que ce soit avant d'avoir fini", async () => {
    // Une attente avant l'enregistrement laisserait la suite s'exécuter après l'annulation : une création partirait sans accord.
    const sansLaRelance = (s: string) => { const i = s.search(/if \(a\.relancer\) \{/); if (i < 0) return s; let p = 0; for (let k = s.indexOf("{", i); k < s.length; k++) { if (s[k] === "{") p++; if (s[k] === "}" && --p === 0) return s.slice(0, i) + s.slice(k + 1); } return s; };
    for (const nom of AV.A_BLANC) { const t = getTool(nom); expect(t, nom).toBeTruthy(); expect(sansLaRelance(String(t!.run)), `${nom} attend avant d'avoir fini`).not.toMatch(/\bawait\b/); }
    const { cid, ctx, pid } = await depart();
    J.updateJourney(cid, (x) => J.setStep(x, 0, "done"));
    const avant = JSON.stringify(J.journeyOf(cid));
    expect(await fr(() => AV.avantLaCarte(getTool("identity.propose")!, {}, ctx))).toEqual({});
    await new Promise((ok) => setTimeout(ok, 5));
    expect(taches(pid)).toEqual([]);
    expect(JSON.stringify(J.journeyOf(cid))).toBe(avant);
  });

  // ------------------------------------------------------------------------------------------- son nom, ses logos

  const logo = (c = "#0B2545") => sharp({ create: { width: 400, height: 160, channels: 3, background: "#FFFFFF" } }).composite([{ input: { create: { width: 200, height: 60, channels: 3, background: c } }, left: 60, top: 40 }]).png().toBuffer();
  /** Ses noms affichés, après la première recherche de l'étape (son atelier est gardé dans la tâche finie). */
  async function avecDesNoms(o: { choisi?: string; esquisses?: number; choix?: number[] } = {}) {
    const d = await depart(), who = { userId: d.user.id, projectId: d.pid }, atelier = `atelier-${n}`;
    run("INSERT INTO jobs(id,user_id,project_id,type,status,payload,checkpoint,created_at,updated_at,run_at) VALUES(?,?,?,'syna.brand','done','{}',?,?,?,?)", atelier, d.user.id, d.pid, JSON.stringify({ "brand:study": { competitors: [] }, "brand:strategy": { ideas: [] } }), Date.now(), Date.now(), Date.now());
    const esquisses = await Promise.all(Array.from({ length: o.esquisses ?? 0 }, async (_v, i) => ({ numero: i + 1, assetId: (await saveAsset({ ...who, data: await logo(`#${(20 + i * 9).toString(16)}2545`), name: `esquisse-${i + 1}.png`, mime: "image/png", role: "logo-esquisse", origin: "generated", status: "ready" })).id, modele: "m", piste: `piste ${i + 1}`, tour: 1, recherche: 1, requestId: null })));
    J.updateJourney(d.cid, (x) => {
      J.setStep(x, 0, "done"); J.setStep(x, 1, "doing");
      x.accordGraphistes = { count: 2, nomsMicro: 1, rechercheMicro: 1_000_000, finalisationsMicro: 1_000_000, planchesMicro: 1, at: 1 };
      x.nomsVerifies = ["Lueur", "Mèche"];
      x.nomsDeLaMarque = { list: [{ name: "Lueur", why: "la lumière", detail: "", doute: null }, { name: "Mèche", why: "le fil de la bougie", detail: "", doute: null }], verifies: true, verification: "verifie", atelier, count: 2, at: 1, ...(o.choisi ? { choisi: o.choisi } : {}) } as never;
      if (esquisses.length) x.graphistes = { nom: o.choisi ?? "Lueur", metier: { metier: "des bougies", court: "bougies", piste: "lumière" }, max: 4, esquisses, refusees: 0, planches: [], recherches: 1, notes: [], at: 1, ...(o.choix ? { choix: o.choix, logos: [] } : {}) } as never;
    });
    return { ...d, atelier };
  }

  it("« aucun ne me plaît, montre-m'en d'autres » : une petite recherche de noms, pas toute la marque à repayer", async () => {
    const { cid, ctx, pid, atelier } = await avecDesNoms();
    lui(cid, "aucun ne me plaît, je voudrais plus doux");
    const d = await devis("identity.propose", ctx, { guidance: "plus doux" });
    expect(d.label).toMatch(/^d'autres noms pour ta marque ; la suite de l'étape reste comprise dans ton premier accord$/);
    // Ni l'étude du marché, ni les idées, ni les logos, ni les planches ne se repaient.
    expect(d.probableMicro).toBeLessThan(B.devisDesNomsVerifies().probableMicro * 0.7);
    expect(d.probableMicro).toBeLessThan(I.accordGraphistes(2).probableMicro / 4);
    const r = await faire("identity.propose", ctx, { guidance: "plus doux" });
    expect(r.ok, r.summary).toBe(true);
    const job = taches(pid, "syna.brand").at(-1)!;
    expect(json<any>(job.payload, {})).toMatchObject({ jusquAuxNoms: true, autresNoms: true, atelier, guidance: "plus doux" });
    // En attendant, l'accord de l'étape et les noms déjà vus sont toujours là.
    expect(J.journeyOf(cid)).toMatchObject({ accordGraphistes: { count: 2 }, nomsVerifies: ["Lueur", "Mèche"] });
  });

  it("il apporte son propre nom : c'est le sien, il est pris tel quel, et jamais dit vérifié", async () => {
    const { cid, ctx, pid } = await avecDesNoms();
    lui(cid, "En fait je veux l'appeler Bougie d'Élise");
    expect(await faire("identity.nom", ctx, { nom: "Flamme Rousse" })).toMatchObject({ ok: false, summary: expect.stringContaining("n'est ni un des noms montrés, ni un nom qu'il a écrit") });
    expect((await devis("identity.nom", ctx, { nom: "Bougie d'Élise" })).maxMicro).toBe(0);
    const r = await faire("identity.nom", ctx, { nom: "Bougie d'Élise" });
    expect(r.ok, r.summary).toBe(true);
    expect(r.hint).toMatch(/personne n'a vérifié qu'il est libre/);
    expect(J.journeyOf(cid).nomsDeLaMarque).toMatchObject({ choisi: "Bougie d'Élise" });
    expect(J.journeyOf(cid).nomsDeLaMarque!.list.at(-1)).toMatchObject({ name: "Bougie d'Élise", verification: "non_verifie" });
    expect(json<any>(taches(pid, "syna.logo.graphistes").at(-1)!.payload, {})).toMatchObject({ phase: "recherche", nom: "Bougie d'Élise" });
    // L'ancien cerveau, lui, garde sa règle.
    const autre = await avecDesNoms(); lui(autre.cid, "Bougie d'Élise");
    expect(await faire("identity.nom", { ...autre.ctx, natif: false }, { nom: "Bougie d'Élise" })).toMatchObject({ ok: false });
  });

  it("il change de nom après ses esquisses : la nouvelle recherche de logo a un prix, dit avant", async () => {
    const { ctx, cid } = await avecDesNoms({ choisi: "Lueur", esquisses: 3 });
    lui(cid, "finalement je prends Mèche");
    const d = await devis("identity.nom", ctx, { nom: "Mèche" });
    expect(d.maxMicro).toBeGreaterThan(0);
    expect(d.label).toMatch(/nouvelles esquisses de logo pour « Mèche »/);
    // Le même nom ne relance rien.
    expect(await faire("identity.nom", ctx, { nom: "lueur" })).toMatchObject({ ok: true, summary: expect.stringContaining("déjà ton nom") });
    expect((await devis("identity.nom", ctx, { nom: "Lueur" })).maxMicro).toBe(0);
  });

  it("« on part sur le 1 et le 3 » : sa marque continue avec eux, elle ne repart jamais de zéro sans qu'il le demande", async () => {
    const { ctx, cid } = await avecDesNoms({ choisi: "Lueur", esquisses: 4, choix: [1, 3] });
    J.updateJourney(cid, (x) => { x.accordGraphistes = undefined; });
    const d = await devis("identity.propose", ctx, {});
    expect(d.label).toBe("2 identités de marque pour « Lueur », une avec chacun de tes logos (1 et 3)");
    // Le nom et les esquisses, sans son choix : elle lit quelle est la suite, sans carte.
    const seul = await avecDesNoms({ choisi: "Lueur", esquisses: 4 });
    await expect(devis("identity.propose", seul.ctx, {})).rejects.toThrow(/la suite, c'est son choix \(logo\.choisir/);
    expect((await devis("identity.propose", seul.ctx, { recommencer: true })).label).toMatch(/^tout reprendre à zéro : /);
  });

  it("un défaut que SINA a vu se dit à part des mots du client", () => {
    expect(A.texteDAmelioration("Lueur", "plus chaleureux.", "le trait du R disparaît en petit")).toContain("Le client dit : « plus chaleureux ». Un défaut à corriger : le trait du R disparaît en petit. Le nom « Lueur » reste écrit exactement pareil.");
    expect(A.texteDAmelioration("Lueur", "plus chaleureux")).not.toContain("défaut");
  });

  // ------------------------------------------------------------------------------------------- ses promesses, ses créations

  it("elle tient ses promesses : notées, relues, remontées le jour dit, rayées une fois tenues", async () => {
    const { user, pid, cid, ctx } = await depart();
    const jour = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);
    expect((await faire("rappel.noter", ctx, { rappels: [{ quoi: "Écrire son message pour le laboratoire" }, { quoi: "Demander comment s'est passé le marché", quand: jour(-1) }] })).ok).toBe(true);
    const lu = leMoment({ cid, pid, j: J.journeyOf(cid), depuis: null });
    expect(lu).toMatch(/^Ta liste \(ce que tu lui as promis[^\n]*\n\[r2\] Demander comment s'est passé le marché : c'était pour/);
    expect(lu).toContain("[r1] Écrire son message pour le laboratoire");
    // Une promesse arrivée à sa date suffit pour qu'elle parle la première, dès le lendemain (réglage éteint d'office).
    lui(cid, "bonjour");
    run("UPDATE syna_messages SET created_at=? WHERE conversation_id=?", Date.now() - 20 * 3_600_000, cid);
    expect(accueillirLeRetour(user, cid, pid)).toBeNull();
    setJsonSetting("sina.retour", true); setJsonSetting("sina.cerveau", "natif");
    expect(accueillirLeRetour(user, cid, pid)).toBeTruthy();
    expect((await faire("rappel.noter", ctx, { faits: ["r1", "r2"] })).ok).toBe(true);
    expect(R.rappelsDuFil(cid)).toEqual([]);
    expect(await faire("rappel.noter", ctx, { faits: ["r1"] })).toMatchObject({ ok: false });
  });

  it("une création partie de travers s'arrête ; sans numéro, elle retrouve celle qui tourne", async () => {
    const { user, pid, ctx } = await depart();
    expect(await faire("jobs.gerer", ctx, { geste: "arreter" })).toMatchObject({ ok: false, summary: "Aucune création à arrêter dans ce projet." });
    run("INSERT INTO jobs(id,user_id,project_id,type,status,label,payload,created_at,updated_at,run_at) VALUES('a-arreter',?,?,'syna.brand','queued','Les noms de ta marque (SINA)','{}',?,?,?)", user.id, pid, Date.now(), Date.now(), Date.now());
    expect(await faire("jobs.status", ctx, {})).toMatchObject({ ok: true, data: [{ creation: "Les noms de ta marque (SINA)" }] });
    expect(await faire("jobs.gerer", ctx, { geste: "arreter" })).toMatchObject({ ok: true, summary: expect.stringContaining("Arrêté : Les noms de ta marque") });
    expect(taches(pid)[0].status).toBe("cancelled");
  });

  // ------------------------------------------------------------------------------------------- ses publications, ses coordonnées, ses images

  it("ses coordonnées « plus tard » : même celles que la loi demande ; elles restent à demander avant le site", async () => {
    const { ctx, pid, cid } = await depart();
    const r = await faire("activity.company", ctx, { later: ["legalName", "email", "address"] });
    expect(r.ok, r.summary).toBe(true);
    expect(json<any>(one<{ s: string }>("SELECT settings_json s FROM projects WHERE id=?", pid)!.s, {}).companyLater).toEqual(expect.arrayContaining(["legalName", "email", "address"]));
    const { activityGaps, activityPlan } = await import("@/lib/syna-agent/activity");
    expect(activityGaps(await fr(() => activityPlan(pid, J.journeyOf(cid)))).join(" ; ")).toMatch(/e-mail/);
  });

  it("le premier plan de son compte dit en clair ce qu'il vend ; le jour et les dates qui arrivent y sont", () => {
    const angles = [{ id: "a", title: "t", emotion: "e", message: "", audience: "", story: "", main: true }], groupe = { title: "Un titre" } as never;
    const premier = postsPlanPrompt("fiche", angles, [], { people: false, moment: "NOUS SOMMES LE 22 décembre 2026", orientation: "vouvoyer ses clients" });
    expect(premier).toMatch(/PREMIER PLAN DE SON COMPTE : le groupe 1 l'ouvre/);
    expect(premier).toContain("NOUS SOMMES LE 22 décembre 2026");
    expect(premier).toContain("vouvoyer ses clients");
    expect(postsPlanPrompt("fiche", angles, [], { people: false, previous: [groupe] })).not.toMatch(/PREMIER PLAN/);
  });

  it("« aucune personne » n'est pas une demande de personne ; « une femme qui tient le bol » en est une", () => {
    for (const [t, v] of [
      ["Garde l'idée, fond plus clair, aucune personne", false], ["sans personne, ni main ni visage", false], ["Personne n'apparaît dans l'image", false], ["Il n'y a personne", false], ["no people, no hands", false], ["Pas de personnes ou de silhouettes visibles", false], ["un bol sur une table en bois", false],
      ["une femme qui tient le bol", true], ["sans femme mais avec un enfant", true], ["des mains qui tiennent la tasse", true], ["pas de visage, seulement une main", true], ["l’artisan au travail", true],
    ] as const) expect([t, parleDUnePersonne(t)]).toEqual([t, v]);
  });
});
