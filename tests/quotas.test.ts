import { describe, expect, it } from "vitest";
import { createUser } from "@/lib/auth";
import { id, now, run } from "@/lib/db";
import { getSubscription, syncAllowance } from "@/lib/billing";
import { consumeQuota, quotaView, userPlan } from "@/lib/quotas";
import { PACKS_FOR_SALE, PLANS } from "@/lib/plans";
import { grantProjectPlan } from "@/lib/project-subscriptions";

async function subscriber(plan: "creer" | "vendre" | "dominer") {
  const u = await createUser(`q${plan}${Date.now()}${Math.random()}@test.fr`, "motdepasse-test", "Q");
  getSubscription(u.id);
  run("UPDATE subscriptions SET status = 'active', plan = ? WHERE user_id = ?", plan, u.id);
  syncAllowance(u.id);
  return u.id;
}
const project = (userId: string) => {
  const pid = id();
  run("INSERT INTO projects (id, user_id, name, created_at, updated_at) VALUES (?,?,?,?,?)", pid, userId, "Q", now(), now());
  return pid;
};

describe("quotas des forfaits : plus aucun nombre limite en quota (15 décembre 2026 : le blog non plus)", () => {
  it("sans forfait : aucun quota", async () => {
    const u = await createUser(`qfree${Date.now()}@test.fr`, "motdepasse-test", "Q");
    expect(userPlan(u.id)).toBe(null);
    expect(quotaView(u.id, "visuals").left).toBe(0);
  });

  it("images, vidéos et UGC : plus de nombre limite (budget IA du projet seulement) ; plus d'articles de blog comptés par mois", () => {
    for (const p of ["creer", "vendre", "dominer"] as const) {
      expect(PLANS[p].quotas.visuals).toBe(0);
      expect(PLANS[p].quotas.aiVideos).toBe(0);
      expect(PLANS[p].quotas.ugc).toBe(0);
      expect(PLANS[p].quotas).not.toHaveProperty("blog");
    }
    // Seul achat complémentaire : la recharge IA — plus aucun pack en vente.
    expect(PACKS_FOR_SALE).toEqual([]);
  });

  it("deux projets d'un même compte : compteurs indépendants, sans double décompte (anciens packs encore honorés)", async () => {
    const u = await subscriber("vendre");
    const a = project(u);
    const b = project(u);
    grantProjectPlan(a, "vendre");
    grantProjectPlan(b, "dominer");
    expect(quotaView(u, "visuals", a).used).toBe(0);
    expect(quotaView(u, "visuals", b).used).toBe(0);
  });
});
