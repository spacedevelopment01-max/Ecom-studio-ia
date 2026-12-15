import { describe, expect, it } from "vitest";
import { id, now, one, run } from "@/lib/db";
import { aiPctBaseMicro, balance, release, reserve } from "@/lib/billing";
import { assertAiAllowed, runForUser } from "@/lib/ai/access";
import { accountKeyFor } from "@/lib/project-billing";
import { createSubscription } from "@/lib/project-subscriptions";
import { authorizeBudgetPct, draftSubscriptionKey } from "@/lib/syna-agent/budget";
import { openThread } from "@/lib/syna-agent/thread";
import { runAgent, submitMessage, threadView } from "@/lib/syna-agent/loop";
import { getRun } from "@/lib/syna-agent/store";
import { account } from "./conversation209-fixtures";

describe("Le forfait de la conversation avant le premier projet", () => {
  it("affiche le budget Dominer et réserve la première réponse sur le seul forfait choisi", async () => {
    const u = await account(false);
    const other = createSubscription(u.id, { plan: "creer", source: "admin", status: "manual" });
    const key = createSubscription(u.id, { plan: "dominer", source: "admin", status: "manual" });
    const v = openThread(u, null, key);
    const cid = v.conversationId;
    expect(v.journey.steps.map((s) => s.fr)).toEqual(["Faire connaissance", "La marque", "Les angles", "L'activité", "Le site"]);
    const started = () => one<{ started: number | null }>("SELECT json_extract(state_json,'$.parcours.siteFirst') started FROM agent_conversations WHERE id=?", cid)!.started;
    expect(started()).toBeNull();
    expect(v.budget).toMatchObject({ repliesPct: 0, creationsPct: 0, spentPct: 0, authorizedPct: 10 });
    expect(v.budget.authorizedMicro).toBe(Math.round(aiPctBaseMicro(key) / 10));
    expect(draftSubscriptionKey(u.id, cid)).toBe(key);
    expect(openThread(u, null).budget.authorizedPct).toBe(10);
    const task = submitMessage(u, cid, { requestId: id(), text: "Bonjour, je réfléchis à une boutique de poterie.", discussion: true });
    expect(started()).toBe(1);
    expect(() => openThread(u, null, other)).toThrow();
    const seen: string[] = [];
    await runForUser(u.id, () => runAgent(task.id, task.job_id!, { reason: async () => {
      assertAiAllowed(u.id, null);
      const rid = reserve(u.id, 1000, { jobId: task.job_id!, task: "agent_conversation", provider: "openai", model: "test" });
      seen.push(one<{ user_id: string }>("SELECT user_id FROM ai_reservations WHERE id=?", rid)!.user_id);
      release(rid);
      return { message: "Bonjour, parlons de ta poterie.", actions: [], done: true };
    } }));
    expect(seen).toEqual([key]);
    expect(getRun(task.id)?.status).toBe("done");
    expect(threadView(u, cid).budget.authorizedPct).toBe(10);
    expect(balance(other).reserved).toBe(0);
    expect(balance(key).reserved).toBe(0);
    expect(accountKeyFor(u.id)).toBe(u.id);
  });

  it("répare le zéro initial d’un ancien brouillon vide et garde ensuite un zéro choisi", async () => {
    const u = await account(false);
    const key = createSubscription(u.id, { plan: "dominer", source: "admin", status: "manual" });
    const cid = id(), t = now();
    run("INSERT INTO agent_conversations(id,user_id,project_id,state_json,created_at,updated_at) VALUES(?,?,NULL,?,?,?)",
      cid, u.id, JSON.stringify({ synaAgent: 1, subscriptionKey: key }), t, t);
    run("INSERT INTO syna_budgets(conversation_id,authorized_micro,updated_at) VALUES(?,0,?)", cid, t + 1);
    expect(openThread(u, null, key).budget.authorizedPct).toBe(10);
    authorizeBudgetPct(u.id, null, cid, 0);
    expect(openThread(u, null).budget.authorizedPct).toBe(0);
    authorizeBudgetPct(u.id, null, cid, 5);
    expect(openThread(u, null).budget.authorizedPct).toBe(5);
  });

  it("refuse un forfait étranger puis un forfait résilié en file, sans utiliser le second", async () => {
    const u = await account(false), outsider = await account(false);
    const key = createSubscription(u.id, { plan: "dominer", source: "admin" });
    createSubscription(u.id, { plan: "creer", source: "admin" });
    const foreign = createSubscription(outsider.id, { plan: "dominer", source: "admin" });
    expect(() => openThread(u, null, foreign)).toThrow();
    const cid = openThread(u, null, key).conversationId;
    const task = submitMessage(u, cid, { requestId: id(), text: "Une boutique de céramique." });
    run("UPDATE subscriptions SET status='canceled' WHERE user_id=?", key);
    let calls = 0;
    await runAgent(task.id, task.job_id!, { reason: async () => { calls++; return { message: "", actions: [], done: true }; } });
    expect(getRun(task.id)?.status).toBe("failed");
    expect(calls).toBe(0);
    expect(draftSubscriptionKey(u.id, cid)).toBeNull();
    expect(draftSubscriptionKey(outsider.id, cid)).toBeNull();
  });
});
