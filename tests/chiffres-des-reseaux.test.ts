/**
 * CE QUI A MARCHÉ SUR SES RÉSEAUX, D'APRÈS SES CHIFFRES À LUI (23 décembre 2026, engagement du point du mois). Ses réseaux ne sont pas
 * reliés au Studio : il lit les chiffres dans l'application et les note, ou les dit à SINA. Rien n'est estimé. Aucune IA.
 */
import { describe, expect, it, vi } from "vitest";
const session = vi.hoisted(() => ({ user: null as unknown }));
process.env.STUDIO_SYNA_AGENT = "1";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<object>()), currentUser: async () => session.user, requireUser: async () => session.user }));
import { account, project } from "./conversation209-fixtures";
import { id, one, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { ceQuiMarche, chiffresDe, noterChiffres } from "@/lib/social-v2/ce-qui-marche";
import { getTool } from "@/lib/syna-agent/registry";
import { threadFor } from "@/lib/syna-agent/thread";
import type { ToolContext } from "@/lib/syna-agent/types";
import { POST } from "@/app/api/projects/[id]/social/v2/posts/[postId]/route";

const JOUR = 86_400_000, fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
async function depart() {
  const u = await account(), pid = project(u) as string;
  session.user = u;
  /** Une publication posée telle quelle, en ligne depuis « il y a » jours (null : pas encore publiée). */
  const pub = (titre: string, ilYA: number | null, network = "instagram") => {
    const x = id(), t = Date.now();
    run("INSERT INTO posts(id,project_id,network,format,title,caption,hashtags,media,status,published_at,engine,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)", x, pid, network, "feed", titre, `${titre}, en quelques mots.`, "", "[]", ilYA === null ? "approved" : "published", ilYA === null ? null : t - ilYA * JOUR, "v2", t, t);
    return x;
  };
  return { u, pid, pub, mois: () => ceQuiMarche(pid, Date.now() - 30 * JOUR, Date.now() + 1) };
}

describe("il note ce qu'il a lu, rien d'autre n'est compté", () => {
  it("noter, corriger, effacer ; un chiffre qui n'en est pas un est refusé avec une phrase simple", async () => {
    const { pid, pub } = await depart(), a = pub("Le banc près de la fenêtre", 3);
    expect(chiffresDe(a)).toEqual({ vues: null, reactions: null, clics: null });
    expect(fr(() => noterChiffres({ id: pid }, a, { vues: 420, reactions: 31 }))).toEqual({ vues: 420, reactions: 31, clics: null });
    expect(fr(() => noterChiffres({ id: pid }, a, { vues: 460 }))).toEqual({ vues: 460, reactions: 31, clics: null });
    expect(fr(() => noterChiffres({ id: pid }, a, { reactions: null }))).toEqual({ vues: 460, reactions: null, clics: null });
    // Zéro est un vrai chiffre, pas un manque.
    expect(fr(() => noterChiffres({ id: pid }, a, { clics: 0 })).clics).toBe(0);
    for (const x of [-1, 2.5, 5e9]) expect(() => fr(() => noterChiffres({ id: pid }, a, { vues: x }))).toThrow(/nombre entier/);
    expect(one<{ n: number }>("SELECT COUNT(*) n FROM ai_calls WHERE project_id=?", pid)!.n).toBe(0);
  });

  it("jamais avant qu'elle soit en ligne, jamais sur la publication d'un autre", async () => {
    const { pid, pub } = await depart(), attend = pub("Pas encore partie", null), ailleurs = await depart(), autre = ailleurs.pub("Chez un autre", 1);
    expect(() => fr(() => noterChiffres({ id: pid }, attend, { vues: 10 }))).toThrow(/une fois la publication en ligne/);
    expect(() => fr(() => noterChiffres({ id: pid }, autre, { vues: 10 }))).toThrow(/n'est plus là/);
  });

  it("la meilleure du mois, comparée à la moyenne des autres ; sans chiffre, rien n'est dit", async () => {
    const { pid, pub, mois } = await depart(), a = pub("Le tissu, de tout près", 20), b = pub("Une place à soi", 9), c = pub("La livraison", 2), vieille = pub("Le mois d'avant", 45); pub("Sans chiffre", 5);
    expect(mois()).toMatchObject({ publiees: 4, mesurees: 0, vues: null, meilleure: null });
    fr(() => noterChiffres({ id: pid }, a, { vues: 300 }));
    // Une seule mesurée : c'est la meilleure connue, sans comparaison inventée.
    expect(mois().meilleure).toMatchObject({ titre: "Le tissu, de tout près", fois: null });
    fr(() => { noterChiffres({ id: pid }, b, { vues: 900, reactions: 40 }); noterChiffres({ id: pid }, c, { vues: 100, clics: 3 }); noterChiffres({ id: pid }, vieille, { vues: 90_000 }); });
    expect(mois()).toMatchObject({ publiees: 4, mesurees: 3, vues: 1_300, reactions: 40, clics: 3, meilleure: { id: b, titre: "Une place à soi", reseau: "Instagram", vues: 900, fois: 4.5 } });
  });
});

describe("depuis son écran et en le disant à SINA", () => {
  const route = async (pid: string, postId: string, body: object) => {
    const r = await POST(new Request("http://localhost/x", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), { params: Promise.resolve({ id: pid, postId }) } as never);
    return { status: r.status, json: await r.json() as { post?: { chiffres?: unknown }; error?: string } };
  };
  it("son écran garde ce qu'il écrit, et le relit", async () => {
    const { pid, pub } = await depart(), a = pub("Le banc", 2);
    const r = await route(pid, a, { action: "chiffres", vues: 420, reactions: null, clics: 5 });
    expect(r.status, JSON.stringify(r.json)).toBe(200);
    expect(chiffresDe(a)).toEqual({ vues: 420, reactions: null, clics: 5 });
    expect((await route(pid, a, { action: "chiffres", vues: "beaucoup" })).status).toBe(400);
  });
  it("« mon post d'hier a fait 1 200 vues » : SINA le note, et sait dire laquelle marche le mieux", async () => {
    const { u, pid, pub } = await depart(), a = pub("Le banc", 1), b = pub("La table", 6);
    const ctx = { user: u, projectId: pid, conversationId: threadFor(u, pid), runId: id(), natif: true, attachment: () => null } as unknown as ToolContext;
    const outil = (nom: string, args: object) => runWithLang({ ui: "fr", content: "fr" }, async () => { const t = getTool(nom)!; return t.run(ctx, t.args.parse(args)); });
    expect(await outil("publications.gerer", { action: "chiffres", ids: [a] })).toMatchObject({ ok: false, internal: true });
    await outil("publications.gerer", { action: "chiffres", ids: [b], vues: 300 });
    const r = await outil("publications.gerer", { action: "chiffres", ids: [a], vues: 1_200, reactions: 48 });
    expect(r.ok, r.summary).toBe(true);
    expect(r.summary).toMatch(/1200 vues, 48 réactions/);
    expect(r.hint).toMatch(/« Le banc ».*4/);
    const liste = await outil("posts.list", {});
    expect(JSON.stringify(liste.data)).toContain('"chiffresNotes":{"vues":1200,"reactions":48,"clics":null}');
  });
});
