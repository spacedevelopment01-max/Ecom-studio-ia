/**
 * SINA et l'objectif du mois (engagement 15) : un seul geste, gratuit. Elle propose le nombre que le code tire de ses vrais mois, le fixe
 * quand il a décidé, dit où il en est avec les mêmes mots que son tableau de bord, et l'arrête. Et ce qui revient dans les demandes
 * reçues (engagement 16) lui arrive avec sa boîte des demandes, compté par le code.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
import { account, emptySpend, project } from "./conversation209-fixtures";
import { id, one, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { ensureSiteTables } from "@/lib/sites/store";
import { mesuresDeps } from "@/lib/suivi/mesures";
import { getTool, toolVisible } from "@/lib/syna-agent/registry";
import { ceQuiBouge } from "@/lib/syna-agent/cerveau/moment";
import type { ToolContext } from "@/lib/syna-agent/types";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
const ICI = Date.UTC(2026, 11, 8, 11);
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"], now: ICI }); mesuresDeps.shopify = () => undefined; mesuresDeps.woo = () => null; });
afterEach(() => { vi.useRealTimers(); delete mesuresDeps.shopify; delete mesuresDeps.woo; });

const depart = async (genre: "products" | "services" = "services") => {
  const user = await account(), pid = project(user, genre) as string;
  ensureSiteTables();
  run("INSERT INTO site_publications (id, project_id, user_id, number, theme_version_id, spec_hash, theme_fingerprint, code_commit, status, pages, bytes, manifest_sha, origin, created_at) VALUES (?,?,?,1,'t','h','f','c','ready',3,10,'m','o',?)", id(), pid, user.id, Date.UTC(2026, 11, 2));
  const ctx = { user, projectId: pid, conversationId: "fil" } as unknown as ToolContext;
  return { user, pid, geste: (args: Record<string, unknown>) => fr(async () => { const t = getTool("objectif.mois")!; return t.run(ctx, t.args.parse(args)); }), demandes: (args: Record<string, unknown>) => fr(async () => { const t = getTool("demandes.lire")!; return t.run(ctx, t.args.parse(args)); }) };
};
let k = 0;
const demande = (pid: string, texte: string, at = ICI - 3_600_000) => run("INSERT INTO site_requests (id, project_id, publication_id, hostname, page, fields, email, ip_hash, created_at, notified, kind) VALUES (?,?,?,?,?,?,?,?,?,?,?)", id(), pid, "pub", "s", "/contact", JSON.stringify({ name: `P${k}`, message: texte }), `p${k++}@exemple.test`, "h", at, 0, "contact");

describe("l'objectif du mois, par SINA", () => {
  it("est un geste du nouveau cerveau : l'ancien catalogue ne grossit pas", () => {
    expect(toolVisible("objectif.mois")).toBe(false);
    expect(toolVisible("objectif.mois", { natif: true } as never)).toBe(true);
  });
  it("voir, fixer, changer, arrêter : avec les mots et les nombres du code, sans rien dépenser", async () => {
    const { pid, geste } = await depart(), avant = emptySpend();
    demande(pid, "Bonjour, un renseignement.");
    const vu = await geste({ quoi: "voir" });
    expect(vu).toMatchObject({ ok: true, internal: true, summary: "Pas d'objectif ce mois-ci." });
    expect(vu.data).toMatchObject({ possibles: [{ but: "demandes", nombre: 3 }], pasEncore: [{ but: "argent", raison: "aucun devis ni aucune facture n'est encore parti de Gestion" }] });
    expect(await geste({ quoi: "fixer", but: "demandes" })).toMatchObject({ ok: false, internal: true });
    const fixe = await geste({ quoi: "fixer", but: "demandes", nombre: 5 });
    expect(fixe).toMatchObject({ ok: true, summary: "Objectif du mois fixé : 5 demandes.", changes: [{ verified: true, after: "5" }] });
    expect((fixe.data as { plan: unknown[] }).plan.length).toBeGreaterThanOrEqual(3);
    expect(await geste({ quoi: "fixer", but: "demandes", nombre: 8 })).toMatchObject({ summary: "Objectif du mois fixé : 8 demandes." });
    expect((await geste({ quoi: "voir" })).data).toMatchObject({ objectif: "8 demandes", ouIlEnEst: "1 demande sur 8, il reste 23 jours. C'est parti : rien à rattraper pour l'instant." });
    expect(ceQuiBouge("fil", pid, null, ICI)).toContain("Son objectif du mois : 1 demande sur 8, il reste 23 jours. C'est parti : rien à rattraper pour l'instant.");
    await expect(geste({ quoi: "fixer", but: "argent", nombre: 500 })).rejects.toThrow(/aucun devis ni aucune facture/);
    expect(await geste({ quoi: "arreter" })).toMatchObject({ ok: true, summary: "Objectif du mois arrêté.", changes: [{ verified: true }] });
    expect(one<{ n: number }>("SELECT COUNT(*) n FROM objectifs_du_mois WHERE project_id=? AND arrete_at IS NULL", pid)!.n).toBe(0);
    expect(ceQuiBouge("fil", pid, null, ICI).join("\n")).not.toContain("objectif");
    expect(emptySpend()).toEqual(avant);
  });
  it("un mois qui commence sans objectif : elle le voit, et peut en proposer un", async () => {
    const { pid } = await depart();
    expect(ceQuiBouge("fil", pid, null, ICI).join("\n")).toContain("Il n'a pas encore d'objectif pour décembre : tu peux lui en proposer un (objectif.mois).");
  });
});

describe("ce qui revient, avec la boîte des demandes", () => {
  it("elle reçoit les sujets cités par deux personnes au moins, jamais un seul message pris pour une tendance", async () => {
    const { pid, demandes } = await depart("products");
    demande(pid, "Bonjour, livrez-vous en Belgique ?"); demande(pid, "Quels sont vos délais ?");
    expect((await demandes({})).data).not.toHaveProperty("quiRevientDepuisTroisMois");
    demande(pid, "Quel est le délai pour une livraison ?");
    expect((await demandes({})).data).toMatchObject({ quiRevientDepuisTroisMois: [{ sujet: "la livraison", personnes: 2 }, { sujet: "tes délais", personnes: 2 }] });
  });
});
