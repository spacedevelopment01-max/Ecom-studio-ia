/**
 * SINA MET LE SITE EN LIGNE (22 décembre 2026) : elle voit ce qui manque, page par page ; elle ne publie qu'avec la carte ; ce que le
 * public voit ne change pas tout seul ; elle revient à une version d'avant et retire le site. Une boutique ne s'héberge pas ici.
 * Clients inventés, aucun appel réseau, aucune IA.
 */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
import { id, now, one, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { currentTheme, saveThemeVersion } from "@/lib/projects";
import { livePublication } from "@/lib/sites/store";
import { getTool, toolVisible } from "@/lib/syna-agent/registry";
import { account, project } from "./conversation209-fixtures";
import { completeSite, payingUser, servicesSite } from "./sites-fixtures";
import type { ThemeSpec } from "@/lib/theme/spec";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
beforeEach(() => { vi.stubEnv("SITES_DOMAIN", "sites.test"); vi.stubEnv("APP_URL", "https://studio.test"); vi.stubGlobal("fetch", async () => { throw new Error("Réseau interdit"); }); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const T = () => getTool("site.enligne")!;
const faire = (uid: string, pid: string, a: unknown) => fr(async () => (await T().run({ user: { ...one<any>("SELECT * FROM users WHERE id=?", uid) }, projectId: pid, conversationId: id(), runId: "r", natif: true, attachment: () => null } as any, T().args.parse(a))) as any);

it("voir est libre ; publier, revenir et retirer demandent une carte ; l'outil n'existe que pour la nouvelle SINA", () => {
  const s = T().sensitive as (a: unknown, c: unknown) => boolean;
  expect(["voir", "publier", "revenir", "retirer"].map((action) => s({ action }, {}))).toEqual([false, true, true, true]);
  expect(fr(() => T().preview!({} as any, { action: "publier" } as never))).toBe("Mettre ton site en ligne : tout le monde pourra le voir.");
  expect(toolVisible("site.enligne", { inJourney: true, legacyMockups: false, natif: true } as never)).toBe(true);
  expect(toolVisible("site.enligne", { inJourney: true, legacyMockups: false } as never)).toBe(false);
});

it("elle nomme ce qui manque, publie quand tout y est, dit que le public ne voit pas encore un changement, revient en arrière et retire", async () => {
  const u = await payingUser("enligne"), { pid, spec } = await fr(() => servicesSite(u.id, "aplat"));
  const pret = await faire(u.id, pid, {});
  expect(pret).toMatchObject({ ok: true, summary: "Ton site n'est pas encore en ligne, et rien ne manque." });
  // Une information manque : elle la nomme avec sa page, et rien ne part.
  const s = one<{ settings_json: string }>("SELECT settings_json FROM projects WHERE id=?", pid)!.settings_json, c = JSON.parse(s);
  run("UPDATE projects SET settings_json=? WHERE id=?", JSON.stringify({ ...c, company: { ...c.company, legalName: "" } }), pid);
  const manque = await faire(u.id, pid, {});
  expect(manque.summary).toMatch(/^Ton site n'est pas encore en ligne : (1 chose manque|\d+ choses manquent) avant\.$/);
  expect(manque.data.manque.join(" ")).toMatch(/(« Mentions légales »|« Confidentialité ») .*nom de l'entreprise/);
  expect(await faire(u.id, pid, { action: "publier" })).toMatchObject({ ok: false, summary: expect.stringMatching(/Rien n'a changé pour tes visiteurs/) });
  expect(livePublication(pid)).toBeNull();
  // Donnée : elle publie.
  run("UPDATE projects SET settings_json=? WHERE id=?", s, pid);
  const fait = await faire(u.id, pid, { action: "publier" });
  expect(fait.ok, fait.summary).toBe(true);
  expect(fait.data.adresse).toMatch(/^https:\/\/.+\.sites\.test\/$/);
  expect((await faire(u.id, pid, {})).summary).toMatch(/^Ton site est en ligne : https:\/\/.+, à jour\.$/);
  // Un changement dans le Studio ne se voit en ligne qu'une fois publié de nouveau.
  const autre = structuredClone(currentTheme(pid)!.spec) as ThemeSpec; autre.store.shopName = "Atelier renommé";
  saveThemeVersion(pid, completeSite(autre, "Atelier musical"), "retouche", "user"); void spec;
  expect((await faire(u.id, pid, {})).summary).toContain("le public ne voit pas encore tes derniers changements");
  expect((await faire(u.id, pid, { action: "publier" })).data.version).toBe(2);
  expect((await faire(u.id, pid, { action: "revenir" })).summary).toBe("La version 1 de ton site est de nouveau en ligne.");
  expect(await faire(u.id, pid, { action: "revenir", version: 9 })).toMatchObject({ ok: false, internal: true });
  expect((await faire(u.id, pid, { action: "retirer" })).summary).toBe("Ton site n'est plus visible. Tout est gardé.");
  expect(livePublication(pid)).toBeNull();
  expect(one("SELECT 1 FROM ai_calls WHERE project_id=?", pid)).toBeUndefined();
}, 60_000);

it("l'adresse des sites pas encore ouverte : dit simplement, rien ne casse ; une boutique va chez Shopify", async () => {
  const u = await payingUser("ferme"), { pid } = await fr(() => servicesSite(u.id, "aplat"));
  vi.stubEnv("SITES_DOMAIN", "");
  expect((await faire(u.id, pid, {})).hint).toContain("n'est pas encore ouverte");
  expect(await faire(u.id, pid, { action: "publier" })).toMatchObject({ ok: false, summary: expect.stringMatching(/prêt et gardé/) });
  const v = await account(), boutique = project(v, "products") as string;
  expect(await faire(v.id, boutique, {})).toMatchObject({ ok: false, internal: true, hint: expect.stringContaining("custom.install") });
  void now;
}, 60_000);
