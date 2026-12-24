/**
 * LE SITE D'UNE MARQUE NE PART JAMAIS DANS LA BOUTIQUE D'UNE AUTRE (24 décembre 2026). Un client qui a deux projets et une seule boutique Shopify : le second
 * projet prenait, à défaut, la boutique du premier. Il dit maintenant lui-même lequel s'en sert, et ce choix se retrouve. Aucun réseau, clients inventés.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
let personne: any = null;
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<typeof import("@/lib/auth")>()), requireUser: async () => personne }));
import fs from "node:fs";
import { account, project } from "./conversation209-fixtures";
import { id as neuf, run } from "@/lib/db";
import { boutiqueDuProjet } from "@/lib/integrations/boutique-du-projet";
import { GET as lireConnexions } from "@/app/api/connections/route";
import { PATCH as regler } from "@/app/api/connections/[cid]/route";

let u: any, a = "", b = "", cid = "";
const vues = async (pid: string) => (await (await lireConnexions(new Request(`https://studio.test/api/connections?project=${pid}`), {} as any)).json()) as { connections: { id: string; linked: boolean }[]; plusieursProjets: boolean };
const dire = (projectId: string, linked: boolean) => regler(new Request("https://studio.test/", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId, linked }) }), { params: Promise.resolve({ cid }) } as any);

beforeEach(async () => {
  u = personne = await account(); a = project(u) as string; b = neuf(); cid = neuf();
  run("INSERT INTO projects(id,user_id,name,settings_json,business_type,created_at,updated_at) VALUES(?,?,'Seconde marque','{}','products',1,1)", b, u.id);
  run("INSERT INTO connections(id,user_id,provider,external_id,name,access_token,scopes,meta,status,created_at,updated_at) VALUES(?,?,'shopify','premiere.myshopify.com','Première','x','write_themes','{}','active',1,1)", cid, u.id);
  run("INSERT INTO project_connections(project_id,connection_id) VALUES(?,?)", a, cid);
});

describe("une boutique, celle de ce projet", () => {
  it("la boutique du premier projet n'est jamais prise pour le second, et l'écran le dit comme le serveur", async () => {
    expect(boutiqueDuProjet(u.id, a)?.id).toBe(cid);
    expect(boutiqueDuProjet(u.id, b)).toBeUndefined();
    expect(await vues(a)).toMatchObject({ plusieursProjets: true, connections: [{ id: cid, linked: true }] });
    expect(await vues(b)).toMatchObject({ plusieursProjets: true, connections: [{ id: cid, linked: false }] });
  });

  it("« Utiliser pour ce projet » vaut dès qu'il le dit, et se défait vraiment", async () => {
    expect((await dire(b, true)).status).toBe(200);
    expect(boutiqueDuProjet(u.id, b)?.id).toBe(cid);
    expect((await vues(b)).connections[0].linked).toBe(true);
    await dire(b, false); await dire(a, false);
    for (const p of [a, b]) { expect(boutiqueDuProjet(u.id, p)).toBeUndefined(); expect((await vues(p)).connections[0].linked).toBe(false); }
  });

  it("avec un seul projet, une liaison d'avant sert toujours, et l'écran la dit utilisée", async () => {
    run("DELETE FROM project_connections WHERE connection_id=?", cid);
    run("UPDATE projects SET archived=1 WHERE id=?", b);
    expect(boutiqueDuProjet(u.id, a)?.id).toBe(cid);
    expect(await vues(a)).toMatchObject({ plusieursProjets: false, connections: [{ linked: true }] });
  });

  it("une seule règle dans tout le Studio", () => {
    const code = fs.readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f)).map((f) => `src/${f}`).concat("worker/handlers.ts");
    expect(code.filter((f) => fs.readFileSync(f, "utf8").includes("shopifyConnection"))).toEqual([]);
    expect(fs.readFileSync("src/components/studio/export-modal.tsx", "utf8")).toContain('c.status === "active" && c.linked');
    expect(fs.readFileSync("src/components/studio/tab-connexions.tsx", "utf8")).toContain('(p.key === "shopify" && data.plusieursProjets)');
  });
});
