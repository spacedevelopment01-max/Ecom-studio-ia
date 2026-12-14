import { describe, expect, it, vi } from "vitest";
import type { StepOutput } from "@/lib/syna-agent/loop";

process.env.STUDIO_SYNA_AGENT = "1";

describe("SINA, décisions, contrôles et crédits", async () => {
  const { account, project } = await import("./conversation209-fixtures");
  const { id, now, run, one, db } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { remember } = await import("@/lib/projects");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { addMessage, getRun, lastMessages, setAuthorizedBudget } = await import("@/lib/syna-agent/store");
  const { submitMessage, runAgent, toolContext } = await import("@/lib/syna-agent/loop");
  const { updateJourney } = await import("@/lib/syna-agent/journey");
  const { notesDuProjet, corrigerFiche, addNotes } = await import("@/lib/syna-agent/fiche");
  const { projectSnapshot } = await import("@/lib/syna-agent/snapshot");
  const { directReply } = await import("@/lib/syna-agent/direct-reply");
  const { budgetState, trackJob, approvedRemainderMicro, replyAllowanceMicro, jobSpentMicro, conversationSpentMicro } =
    await import("@/lib/syna-agent/budget");
  const { performanceByService } = await import("@/lib/syna-agent/performance");
  const fr = <T>(fn: () => Promise<T>) => runWithLang({ ui: "fr", content: "fr" }, fn);
  const done = (message: string): StepOutput => ({ message, actions: [], done: true });
  async function setup() {
    const user = await account();
    const pid = project(user) as string,
      cid = threadFor(user, pid);
    const start = (text: string) => submitMessage(user, cid, { requestId: id(), text });
    const last = () => lastMessages(cid, 30).findLast((m) => m.role === "assistant")!.content;
    return { user, pid, cid, start, last };
  }

  it("répond localement à une question exacte, respecte la langue et ne débite rien", async () => {
    const { user, pid, cid, start, last } = await setup();
    const reason = vi.fn(async () => done("Modèle"));
    for (const [text, expected] of [
      ["Combien de fichiers ai-je ?", /bibliothèque/],
      ["How many ads do I have?", /Ad creatives/],
      ["Quel est mon budget de réponses restant ?", /10.*%/],
    ] as const) {
      const r = start(text);
      await fr(() => runAgent(r.id, r.job_id!, { reason }));
      expect(last()).toMatchObject({ local: true, actions: [], done: true });
      expect(last().message).toMatch(expected);
      expect(getRun(r.id)?.status).toBe("done");
      expect(await runAgent(r.id, r.job_id!, { reason })).toMatchObject({ skipped: true });
    }
    expect(reason).not.toHaveBeenCalled();
    expect(budgetState(user.id, pid, cid).spentMicro).toBe(0);
    const r = start("Combien de fichiers ai-je ? Et lequel est le meilleur ?");
    await fr(() => runAgent(r.id, r.job_id!, { reason }));
    expect(reason).toHaveBeenCalledTimes(1);
    expect(last().message).toBe("Modèle");
  });
  it("ne court-circuite ni les missions, ni les fichiers, ni un tour appartenant à un autre fil", async () => {
    const { start, cid } = await setup(),
      r = start("Combien de vidéos ai-je ?");
    const m = lastMessages(cid, 1)[0];
    expect(directReply(r, m)).toContain("vidéo");
    for (const delta of [{ mission: true }, { attachments: ["x"] }, { resume: true }])
      expect(directReply(r, { ...m, content: { ...m.content, ...delta } })).toBeNull();
    expect(directReply(r, { ...m, runId: id() })).toBeNull();
  });
  it("conserve un refus ciblé, une décision et la date d'une correction répétée", async () => {
    const { pid, cid } = await setup();
    addNotes(cid, [
      { sujet: "Graphisme", value: "Rouge", genre: "refuse", portee: "logo" },
      { sujet: "Marché", value: "Lyon", decision: true },
    ]);
    corrigerFiche(pid, { type: "note", sujet: "Marché", value: "Barcelone" });
    const corrected = notesDuProjet(pid).find((x) => x.sujet === "Marché")!;
    expect(corrected.corrigeLe).toBeTruthy();
    addNotes(cid, [
      { sujet: "Graphisme", value: "Rouge", genre: "fait", portee: "tout" },
      { sujet: "Marché", value: "Barcelone" },
    ]);
    expect(notesDuProjet(pid)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ genre: "refuse", portee: "logo", value: "Rouge" }),
        expect.objectContaining({ value: "Barcelone", decision: true, corrigeLe: corrected.corrigeLe }),
      ]),
    );
    addNotes(cid, [{ sujet: "Marché", value: "Madrid" }]);
    expect(notesDuProjet(pid).find((x) => x.sujet === "Marché")).not.toHaveProperty("decision");
  });
  it("une ancienne décision corrigée ne revient ni par la synthèse ni par la relecture", async () => {
    const { user, pid, cid, start } = await setup();
    updateJourney(cid, (j) => {
      j.steps[0] = { status: "done" };
    });
    remember(pid, { kind: "decision", key: "syna.emballage", value: "BambouAzur", source: "user" });
    addMessage(cid, "user", { text: "BambouAzur" });
    addMessage(cid, "user", { text: "Maintenant carton recyclé." });
    addNotes(cid, [{ sujet: "Emballage", value: "carton recyclé", decision: true }]);
    const r = start("C'est nul, ça ne me ressemble pas du tout.");
    const ctx = toolContext(user, r);
    expect(await projectSnapshot(ctx)).not.toContain("BambouAzur");
    const calls: string[] = [];
    await fr(() =>
      runAgent(r.id, r.job_id!, {
        reason: async (call) => {
          calls.push(JSON.stringify(call));
          return done("Je peux revoir cette proposition en repartant du matériau choisi.");
        },
        review: async (call) => {
          calls.push(JSON.stringify(call));
          return { verdict: "ok", issues: [] };
        },
      }),
    );
    expect(calls).toHaveLength(2);
    expect(calls.join("")).not.toContain("BambouAzur");
    expect(calls[0]).toContain("carton recyclé");
  });
  it("une question de départ déjà traitée est reformulée une seule fois", async () => {
    const user = await account(),
      cid = threadFor(user, null);
    updateJourney(cid, (j) => {
      j.start.offer = { status: "answered", source: "client", value: "Confitures", at: now() };
    });
    const r = submitMessage(user, cid, { text: "On avance.", requestId: id() });
    const reason = vi.fn(async () => ({ ...done(""), askField: "offer", question: { text: "Tu vends quoi ?" } }));
    await fr(() => runAgent(r.id, r.job_id!, { reason }));
    expect(reason).toHaveBeenCalledTimes(2);
    expect(lastMessages(cid, 1)[0].content).toMatchObject({ actions: [], done: true });
    expect(lastMessages(cid, 1)[0].content.message).not.toContain("vends quoi");
  });
  it("la relectrice ne peut pas laisser passer une nouvelle fausse annonce de lancement", async () => {
    const { start, last, cid } = await setup();
    updateJourney(cid, (j) => {
      j.steps[0] = { status: "done" };
    });
    const r = start("C'est nul, ça ne me ressemble pas du tout.");
    const reason = vi.fn(async () => done("Je peux reprendre ce brouillon en conservant ce que tu as déjà choisi."));
    reason
      .mockResolvedValueOnce(done("Je peux reprendre ce brouillon en conservant ce que tu as déjà choisi."))
      .mockResolvedValueOnce(done("C'est parti !"));
    const review = vi.fn(async () => ({ verdict: "reprendre", issues: ["Réponds au problème."] }));
    await fr(() => runAgent(r.id, r.job_id!, { reason, review }));
    expect(reason).toHaveBeenCalledTimes(2);
    expect(review).toHaveBeenCalledTimes(1);
    expect(last().message).toContain("vérifier");
    expect(last().message).not.toContain("parti");
  });
  it("refuse un succès inventé après échec et conserve une correction valide", async () => {
    const { start, cid, last } = await setup(),
      r = start("Corrige le brouillon.");
    addMessage(cid, "tool", { tool: "studio.apply", ok: false, summary: "Brouillon introuvable." }, r.id);
    const reason = vi.fn(async () => done("Je n’ai pas retrouvé le brouillon. Indique-moi le titre."));
    reason.mockResolvedValueOnce(done("C’est fait !"));
    await fr(() => runAgent(r.id, r.job_id!, { reason }));
    expect(reason).toHaveBeenCalledTimes(2);
    expect(last().message).toContain("retrouvé");
  });
  it("n'accorde le reste d'une carte qu'une fois et seulement dans la bonne demande", async () => {
    const { cid, user, pid } = await setup(),
      rid = id(),
      pending = { id: id(), reason: "cost", costMaxMicro: 700 };
    setAuthorizedBudget(cid, 100);
    for (let i = 0; i < 2; i++) {
      addMessage(cid, "event", { kind: "confirmation", pending }, rid);
      addMessage(cid, "event", { kind: "approved", pendingId: pending.id }, rid);
    }
    expect(replyAllowanceMicro(user.id, pid, cid, rid)).toBe(800);
    expect(approvedRemainderMicro(cid, id())).toBe(0);
    for (const [kind, amount] of [
      ["agent", 130],
      ["native", 220],
    ] as const) {
      const job = id();
      trackJob(cid, rid, job, kind);
      run(
        "INSERT INTO ai_reservations(id,user_id,job_id,amount,status,created_at) VALUES(?,?,?,?,'held',?)",
        id(),
        user.id,
        job,
        amount,
        now(),
      );
    }
    expect(replyAllowanceMicro(user.id, pid, cid, rid)).toBe(450);
    expect(budgetState(user.id, pid, cid)).toMatchObject({ spentMicro: 350, remainingMicro: 0 });
  });
  it("relevé unique identique aux plafonds natifs pour 120 tâches, y compris les reprises du Studio", async () => {
    const { cid, user, pid } = await setup(),
      rid = id();
    const jobs = Array.from({ length: 120 }, (_, i) => {
      const job = id();
      trackJob(cid, rid, job, i % 2 ? "agent" : "native");
      run(
        "INSERT INTO ai_reservations(id,user_id,job_id,amount,actual,status,studio,created_at) VALUES(?,?,?,?,?,?,?,?)",
        id(),
        user.id,
        job,
        20 + i,
        10 + i,
        ["held", "reconciled", "released", "uncertain", "settled"][i % 5],
        i % 3 === 0 ? 1 : 0,
        now(),
      );
      return job;
    });
    const expected = jobs.map(jobSpentMicro);
    const spy = vi.spyOn(db(), "prepare");
    try {
      const b = budgetState(user.id, pid, cid);
      expect(b.spentMicro).toBe(expected.reduce((a, x) => a + x, 0));
      expect(spy.mock.calls.filter(([sql]) => String(sql).includes("FROM syna_jobs"))).toHaveLength(1);
      expect(b.repliesPct! + b.creationsPct!).toBeCloseTo(b.spentPct!, 8);
    } finally {
      spy.mockRestore();
    }
    expect(conversationSpentMicro(cid, "agent")).toBe(expected.filter((_, i) => i % 2).reduce((a, x) => a + x, 0));
  });

  it("crédits par service, coûts physiques dédupliqués, reprises, remboursements et dossiers incomplets", async () => {
    const { user, pid, cid } = await setup(),
      rid = id(),
      job = id(),
      service = "test." + id();
    const since = now();
    trackJob(cid, rid, job, "native");
    run("INSERT INTO travaux_payes(job_id,tool,user_id,created_at) VALUES(?,?,?,?)", job, service, user.id, since);
    function usage(cost: number, monthly: number, topup: number, studio = 0) {
      const uid = id();
      run(
        "INSERT INTO usage_events(id,user_id,job_id,task,provider,model,unit,cost,billed,created_at) VALUES(?,?,?,'test','test','test','tokens',?,?,?)",
        uid,
        user.id,
        job,
        cost,
        cost,
        since,
      );
      run(
        "INSERT INTO ai_reservations(id,user_id,job_id,amount,actual,status,studio,debit_monthly,debit_topup,usage_event_id,created_at) VALUES(?,?,?,?,?,'settled',?,?,?,?,?)",
        id(),
        user.id,
        job,
        cost + 5,
        cost,
        studio,
        monthly,
        topup,
        uid,
        since,
      );
      run(
        "INSERT INTO ai_calls(id,user_id,job_id,task,provider,requested_model,unit,cost,status,latency_ms,usage_event_id,created_at) VALUES(?,?,?,'test','test','test','tokens',?,'ok',300,?,?)",
        id(),
        user.id,
        job,
        cost,
        uid,
        since,
      );
    }
    usage(110, 80, 30);
    usage(20, 0, 0, 1);
    run(
      "INSERT INTO ai_calls(id,user_id,job_id,task,provider,requested_model,unit,cost,status,latency_ms,billing_dedup,created_at) VALUES(?,?,?,'test','test','test','tokens',10,'ok',120,1,?)",
      id(),
      user.id,
      job,
      since,
    );
    const line = () => performanceByService(since).find((row) => row.tool === service)!;
    expect(line()).toMatchObject({
      calls: 3,
      latencyMs: 240,
      costMicro: 140,
      debitMicro: 110,
      contributionMicro: 120,
      pendingMicro: 0,
    });
    expect(performanceByService(since + 1).find((row) => row.tool === service)).toBeUndefined();
    expect(budgetState(user.id, pid, cid).spentMicro).toBe(110);
    expect(jobSpentMicro(job)).toBe(110);
    run(
      "INSERT INTO ai_reservations(id,user_id,job_id,amount,status,created_at) VALUES(?,?,?,50,'held',?)",
      id(),
      user.id,
      job,
      since,
    );
    expect(line()).toMatchObject({ debitMicro: 110, pendingMicro: 50, contributionMicro: null });
    run(
      "UPDATE ai_reservations SET status='uncertain',actual=40,debit_monthly=20,debit_topup=20 WHERE job_id=? AND status='held'",
      job,
    );
    expect(line()).toMatchObject({ debitMicro: 110, pendingMicro: 40, contributionMicro: null });
    run("UPDATE ai_reservations SET status='reconciled',actual=12 WHERE job_id=? AND status='uncertain'", job);
    expect(line()).toMatchObject({ debitMicro: 122, pendingMicro: 0, contributionMicro: null });
    run("UPDATE ai_reservations SET status='released' WHERE job_id=? AND status='reconciled'", job);
    expect(line()).toMatchObject({ debitMicro: 110, pendingMicro: 0, contributionMicro: 120 });
    expect(JSON.stringify(line())).not.toContain(user.id);
  });

  it("une hausse du budget publicitaire rappelle les preuves nécessaires et le prix devenu faux", async () => {
    const { pid, cid } = await setup();
    const { companyContext } = await import("@/lib/syna-agent/company-memory");
    const { createProduct, updateProduct } = await import("@/lib/products/catalog");
    const product = createProduct(pid, { title: "Coffret du verger", price: 2300 });
    run(
      "INSERT INTO posts(id,project_id,network,format,status,title,caption,created_at,updated_at) VALUES(?,?,'instagram','image','draft','Atelier','Coffret du verger à 23 €',?,?)",
      id(),
      pid,
      now(),
      now(),
    );
    updateProduct(pid, product.id, { price: 2900 });
    const context = companyContext(
      pid,
      "Double le budget de mes campagnes publicitaires, ma vidéo fait beaucoup de vues.",
      id(),
    );
    expect(context).toContain("coût d’acquisition");
    expect(context).toContain("essai limité");
    expect(context).toContain("prix périmé");
    expect(context).toContain("2900");
    expect(context).toContain("2300");
    expect(companyContext(pid, "Je voudrais un nouveau slogan", id())).not.toContain("Hausse de dépenses");
    expect(conversationSpentMicro(cid)).toBe(0);
  });
  it("corriger une question sur un logo ne permet pas de lancer une écriture ni de grouper des actions", async () => {
    const { start, cid, last } = await setup();
    updateJourney(cid, (j) => {
      j.steps[0] = { status: "done" };
    });
    for (const actions of [
      [{ tool: "files.folder", args: { name: "Dossier non demandé" } }],
      [{ tool: "logo.pistes", args: { planche: "B" } }, { tool: "files.folder", args: { name: "Ajout" } }],
    ]) {
      const r = start("Je veux un autre logo.");
      const reason = vi.fn(async () => done("Tu préfères quelle couleur pour le logo ?"))
        .mockResolvedValueOnce(done("Tu préfères quelle couleur pour le logo ?"))
        .mockResolvedValueOnce({ message: "", actions, done: false });
      await fr(() => runAgent(r.id, r.job_id!, { reason }));
      expect(reason).toHaveBeenCalledTimes(2);
      expect(last()).toMatchObject({ actions: [], done: true });
      expect(getRun(r.id)?.pending_json).toBeNull();
      expect(lastMessages(cid, 30).some((m) => m.role === "tool" && m.runId === r.id)).toBe(false);
    }
  });
  it("une réécriture après relecture ne peut pas inventer une action", async () => {
    const { start, cid, last, pid } = await setup();
    updateJourney(cid, (j) => {
      j.steps[0] = { status: "done" };
    });
    const r = start("C'est nul, ça ne me ressemble pas du tout.");
    const reason = vi.fn(async () => done("Je peux expliquer comment retrouver les fichiers dans le Studio."));
    reason
      .mockResolvedValueOnce(done("Je peux expliquer comment retrouver les fichiers dans le Studio."))
      .mockResolvedValueOnce({
        message: "",
        actions: [{ tool: "files.folder", args: { name: "Ajout non demandé" } }],
        done: false,
      });
    await fr(() =>
      runAgent(r.id, r.job_id!, {
        reason,
        review: async () => ({ verdict: "reprendre", issues: ["Précise où les trouver."] }),
      }),
    );
    expect(reason).toHaveBeenCalledTimes(2);
    expect(last().actions).toEqual([]);
    expect(lastMessages(cid, 30).filter((m) => m.role === "tool" && m.runId === r.id)).toHaveLength(0);
    expect(budgetState(getRun(r.id)!.user_id, pid, cid).spentMicro).toBe(0);
  });
});
