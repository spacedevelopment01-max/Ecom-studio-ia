/**
 * L'objectif du mois et le bilan de l'année par leurs adresses (23 décembre 2026) : chacun ne touche qu'à ses projets, un corps mal formé
 * est refusé, un refus dit sa raison en clair, et le bilan n'existe qu'à partir du premier anniversaire.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const jar = { token: "" };
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (jar.token ? { value: jar.token } : undefined), set: () => {}, delete: () => {} }), headers: async () => new Headers() }));
import { id, now, one, run } from "@/lib/db";
import { sha256 } from "@/lib/secrets";
import { ensureSiteTables } from "@/lib/sites/store";
import { mesuresDeps } from "@/lib/suivi/mesures";
import * as objectif from "@/app/api/projects/[id]/objectif/route";
import * as bilan from "@/app/api/projects/[id]/bilan-annee/route";
import { account, project } from "./conversation209-fixtures";

beforeEach(() => { mesuresDeps.shopify = () => undefined; mesuresDeps.woo = () => null; });
afterEach(() => { jar.token = ""; delete mesuresDeps.shopify; delete mesuresDeps.woo; });
const connecter = (u: string) => { jar.token = id(); run("INSERT INTO sessions(id,user_id,expires_at,created_at) VALUES(?,?,?,?)", sha256(jar.token), u, now() + 3_600_000, now()); };
const poster = async (pid: string, corps: unknown) => { const r = await objectif.POST(new Request(`http://localhost/api/projects/${pid}/objectif`, { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost", cookie: "ecs-lang=fr" }, body: JSON.stringify(corps) }), { params: Promise.resolve({ id: pid }) }); return { status: r.status, ...(await r.json()) as { error?: string } }; };
const lire = async (pid: string, q = "") => { const r = await bilan.GET(new Request(`http://localhost/api/projects/${pid}/bilan-annee${q}`, { headers: { cookie: "ecs-lang=fr" } }), { params: Promise.resolve({ id: pid }) }); return { status: r.status, ...(await r.json()) as { annees?: number; prochain?: number; bilan?: { annee: number } | null } }; };
const depart = async () => {
  const u = await account(), pid = project(u, "services") as string;
  ensureSiteTables();
  run("INSERT INTO site_publications (id, project_id, user_id, number, theme_version_id, spec_hash, theme_fingerprint, code_commit, status, pages, bytes, manifest_sha, origin, created_at) VALUES (?,?,?,1,'t','h','f','c','ready',3,10,'m','o',?)", id(), pid, u.id, now());
  return { u, pid };
};
const garde = (pid: string) => one<{ but: string; cible: number; arrete_at: number | null }>("SELECT but,cible,arrete_at FROM objectifs_du_mois WHERE project_id=?", pid);

describe("l'objectif", () => {
  it("se fixe, se change et s'arrête par son propriétaire, et par lui seul", async () => {
    const { u, pid } = await depart(), autre = await account();
    expect((await poster(pid, { action: "fixer", but: "demandes", cible: 5 })).status).toBe(401);
    connecter(autre.id);
    expect([403, 404]).toContain((await poster(pid, { action: "fixer", but: "demandes", cible: 5 })).status);
    expect(garde(pid)).toBeUndefined();
    connecter(u.id);
    expect((await poster(pid, { action: "fixer", but: "demandes", cible: 5 })).status).toBe(200);
    expect((await poster(pid, { action: "fixer", but: "demandes", cible: 9 })).status).toBe(200);
    expect(garde(pid)).toMatchObject({ but: "demandes", cible: 9, arrete_at: null });
    expect((await poster(pid, { action: "arreter" })).status).toBe(200);
    expect(garde(pid)!.arrete_at).toBeTruthy();
  });
  it("refuse avec une raison claire ce qui ne se compte pas ou ne veut rien dire", async () => {
    const { u, pid } = await depart(); connecter(u.id);
    expect(await poster(pid, { action: "fixer", but: "argent", cible: 50_000 })).toMatchObject({ status: 409, error: "Je ne peux pas compter ce but : aucun devis ni aucune facture n'est encore parti de Gestion." });
    expect(await poster(pid, { action: "fixer", but: "demandes", cible: 0 })).toMatchObject({ status: 400, error: "Écris un nombre plus grand que zéro." });
    for (const corps of [{ action: "fixer", but: "gloire", cible: 3 }, { action: "fixer", but: "demandes" }, { action: "autre" }, { action: "arreter", cible: 1 }]) expect((await poster(pid, corps)).status).toBe(400);
    expect(garde(pid)).toBeUndefined();
  });
});

describe("le bilan de l'année", () => {
  it("avant l'anniversaire : la date où il arrivera ; après, le sien seulement", async () => {
    const { u, pid } = await depart(), autre = await account(); connecter(u.id);
    const avant = await lire(pid);
    expect(avant).toMatchObject({ status: 200, annees: 0, bilan: null });
    expect(avant.prochain).toBeGreaterThan(now() + 360 * 86_400_000);
    run("UPDATE projects SET created_at=? WHERE id=?", now() - 800 * 86_400_000, pid);
    expect(await lire(pid)).toMatchObject({ annees: 2, bilan: { annee: 2 } });
    expect(await lire(pid, "?annee=1")).toMatchObject({ bilan: { annee: 1 } });
    // Une année qui n'existe pas rend la dernière, jamais une erreur.
    expect(await lire(pid, "?annee=9")).toMatchObject({ bilan: { annee: 2 } });
    connecter(autre.id);
    expect([403, 404]).toContain((await lire(pid)).status);
  });
});
