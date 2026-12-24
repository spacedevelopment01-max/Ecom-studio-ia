/** Mon compte : supprimer un projet arrête son abonnement ; la carte se change sur la page du service de paiement. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
let qui: any = null;
vi.mock("@/lib/settings", async (o) => { const r = await o<typeof import("@/lib/settings")>(); return { ...r, getSetting: (k: string) => (k === "stripe.secretKey" ? (cle ? "sk_test_isole_compte" : null) : r.getSetting(k)) }; });
vi.mock("@/lib/auth", async (o) => ({ ...(await o<typeof import("@/lib/auth")>()), currentUser: async () => qui, requireUser: async () => qui }));
import { createUser } from "@/lib/auth";
import { id, now, one, run } from "@/lib/db";
import { grantProjectPlan } from "@/lib/project-subscriptions";
import { subscriptionOfProject } from "@/lib/project-billing";
import { DELETE } from "@/app/api/projects/[id]/route";
import { GET as cartes, POST as portail } from "@/app/api/billing/portail/route";
import { GET as abonnement } from "@/app/api/projects/[id]/subscription/route";
import { stripeFixture } from "./mission169-stripe-fixture";

let cle = true, banque: ReturnType<typeof stripeFixture>;
beforeEach(() => { cle = true; banque = stripeFixture(); vi.stubGlobal("fetch", banque.fetch); });
afterEach(() => { vi.unstubAllGlobals(); });
async function abonne(payant = true) {
  qui = await createUser(`compte-${id()}@example.test`, "mot-de-passe-fictif", "Compte fictif");
  const pid = id();
  run("INSERT INTO projects(id,user_id,name,created_at,updated_at) VALUES(?,?,?,?,?)", pid, qui.id, "Projet fictif", now(), now());
  const k = grantProjectPlan(pid, "creer"), sid = banque.subscription("creer", qui.id);
  if (payant) run("UPDATE subscriptions SET status='active',source='stripe',stripe_subscription_id=?,stripe_customer_id=? WHERE user_id=?", sid, `cus_${qui.id}`, k);
  return { pid, sid };
}
const supprimer = (pid: string) => DELETE(new Request("http://studio.test/api", { method: "DELETE", headers: { origin: "http://studio.test" } }), { params: Promise.resolve({ id: pid }) });
const archive = (pid: string) => one<{ archived: number }>("SELECT archived FROM projects WHERE id=?", pid)!.archived;

it("supprimer un projet programme l'arrêt de son abonnement", async () => {
  const { pid, sid } = await abonne();
  expect((await supprimer(pid)).status).toBe(200);
  expect(archive(pid)).toBe(1);
  expect(banque.state.subscriptions[sid].cancel_at_period_end).toBe(true);
  expect(subscriptionOfProject(pid)?.cancel_at_period_end).toBe(1);
});
it("si l'arrêt n'est pas confirmé, le projet n'est pas supprimé", async () => {
  const { pid } = await abonne();
  vi.stubGlobal("fetch", async () => { throw new Error("coupure"); });
  expect((await supprimer(pid)).status).toBe(502);
  expect(archive(pid)).toBe(0);
});
it("un abonnement offert ne demande rien au service de paiement", async () => {
  const { pid } = await abonne(false);
  expect((await supprimer(pid)).status).toBe(200);
  expect(banque.state.requests).toHaveLength(0);
});
it("changer sa carte : la bonne personne, une adresse contrôlée, un refus clair sans service de paiement", async () => {
  await abonne();
  const demande = () => portail(new Request("http://studio.test/api", { method: "POST" }));
  let corps = "", url = "https://billing.stripe.com/p/session/x";
  vi.stubGlobal("fetch", async (_u: string, o: any) => { corps = String(o.body); return new Response(JSON.stringify({ url }), { status: 200 }); });
  expect(await (await demande()).json()).toEqual({ url });
  expect(new URLSearchParams(corps).get("customer")).toBe(`cus_${qui.id}`);
  url = "https://ailleurs.example/x";
  expect((await demande()).status).toBe(502);
  cle = false;
  expect((await demande()).status).toBe(503);
});
it("deux projets abonnés : chacun change sa carte, celui en retard d'abord, un projet étranger jamais", async () => {
  const a = await abonne(), moi = qui, b = id();
  run("INSERT INTO projects(id,user_id,name,created_at,updated_at) VALUES(?,?,?,?,?)", b, moi.id, "Second projet", now(), now());
  run("UPDATE subscriptions SET status='past_due',source='stripe',stripe_customer_id='cus_second' WHERE user_id=?", grantProjectPlan(b, "vendre"));
  expect((await (await cartes()).json()).cartes).toEqual([{ projectId: b, nom: "Second projet", enRetard: true }, { projectId: a.pid, nom: "Projet fictif", enRetard: false }]);
  const demande = async (projectId?: string) => { let corps = ""; vi.stubGlobal("fetch", async (_u: string, o: any) => { corps = String(o.body); return new Response(JSON.stringify({ url: "https://billing.stripe.com/p/session/x" }), { status: 200 }); }); const r = await portail(new Request("http://studio.test/api", { method: "POST", body: JSON.stringify(projectId ? { projectId } : {}) })); return { etat: r.status, client: new URLSearchParams(corps).get("customer") }; };
  expect(await demande(a.pid)).toEqual({ etat: 200, client: `cus_${moi.id}` });
  expect(await demande(b)).toEqual({ etat: 200, client: "cus_second" });
  expect(await demande()).toEqual({ etat: 200, client: "cus_second" });
  await abonne();
  expect((await demande(b)).etat).toBe(404);
});
it("une ancienne écriture de la période se lit comme un mois, avec son prix", async () => {
  const { pid } = await abonne();
  run("UPDATE subscriptions SET billing='monthly' WHERE project_id=?", pid);
  const r = await abonnement(new Request("http://studio.test/api"), { params: Promise.resolve({ id: pid }) });
  expect((await r.json()).subscription.billing).toBe("month");
});
