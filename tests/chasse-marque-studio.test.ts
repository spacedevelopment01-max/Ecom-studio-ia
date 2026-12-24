/**
 * Chasse aux réglages qui se défont (24 décembre 2026), côté Studio : ce que le client change dans sa marque, ses fichiers, ses demandes et son
 * vocabulaire est gardé en entier, se retrouve partout, et s'annule en entier. Comptes fictifs, aucun appel réseau, aucune IA.
 */
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const jar = { token: "" };
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (jar.token ? { value: jar.token } : undefined), set: (_: string, v: string) => { jar.token = v; }, delete: () => {} }), headers: async () => new Headers() }));
process.env.STUDIO_SYNA_AGENT = "1";
import * as fichier from "@/app/api/files/[fid]/route";
import * as connexion from "@/app/api/connections/[cid]/route";
import * as demande from "@/app/api/prompts/[pid]/route";
import * as charte from "@/app/api/projects/[id]/brand/book/route";
import { startSession, type User } from "@/lib/auth";
import { addWordingRule, applyWording } from "@/lib/client-wording";
import { id, json, now, one, run } from "@/lib/db";
import { demandesDuProjet } from "@/lib/demandes-du-projet";
import { charteAJour } from "@/lib/engine/brand";
import { localBrand } from "@/lib/engine/local";
import { ouPoserLeFichier } from "@/lib/fichiers-utilises";
import { runWithLang } from "@/lib/i18n-server";
import { echangerJeton, shopifyAppDeps } from "@/lib/integrations/shopify-app";
import { getAsset, saveAsset } from "@/lib/library";
import { currentTheme, loadProject, saveBrand } from "@/lib/projects";
import { valeursSaisies } from "@/lib/project-types";
import { brandSheetOf, plancheDuJour, plancheDuProjet } from "@/lib/syna-agent/brand-sheet";
import { fichiersDeLaMarque } from "@/lib/syna-agent/brand-zip";
import { updateJourney } from "@/lib/syna-agent/journey";
import type { EtatPlancheEnVrai } from "@/lib/syna-agent/planche-en-vrai";
import { getTool } from "@/lib/syna-agent/registry";
import { threadFor } from "@/lib/syna-agent/thread";
import { applyOps } from "@/lib/theme/ops";
import { account, project } from "./conversation209-fixtures";
import { payingUser, servicesSite } from "./sites-fixtures";

const fr = <T,>(fn: () => T): T => runWithLang({ ui: "fr", content: "fr" }, fn);
beforeEach(() => { vi.stubGlobal("fetch", async () => { throw new Error("Réseau interdit"); }); });
afterEach(() => { vi.unstubAllGlobals(); jar.token = ""; });
const png = (c = "#336699") => sharp({ create: { width: 64, height: 64, channels: 3, background: c } }).png().toBuffer();
const image = async (pid: string, userId: string, o: Record<string, unknown> = {}) => saveAsset({ projectId: pid, userId, name: `photo-${id()}.png`, mime: "image/png", role: "lifestyle", origin: "upload", data: await png(), ...o } as never);
const appel = async (h: (r: Request, c: never) => Promise<Response>, params: Record<string, string>, methode = "GET", corps?: unknown, suite = "") => {
  const r = await h(new Request(`https://studio.test/api/x${suite}`, { method: methode, ...(corps === undefined ? {} : { body: JSON.stringify(corps), headers: { "content-type": "application/json" } }) }), { params: Promise.resolve(params) } as never);
  return { statut: r.status, adresse: r.headers.get("location"), corps: (await r.json().catch(() => null)) as any };
};
const entrer = async (u: User) => { jar.token = ""; await startSession(u.id); };

describe("les fichiers", () => {
  it("« Placer » ne propose que les parties du site qui prennent l'image, et chacune la prend", async () => {
    const u = await payingUser("placer"), { pid } = await fr(() => servicesSite(u.id, "aplat")), a = await image(pid, u.id);
    await entrer(u);
    const { corps } = await appel(fichier.GET as never, { fid: a.id }, "GET", undefined, "?info=1"), spec = currentTheme(pid)!.spec;
    expect(corps.places.length).toBeGreaterThan(0);
    for (const p of corps.places) {
      const r = fr(() => applyOps(spec, [{ op: "use_media", template: p.template, section: p.section, key: "image", assetId: a.id }], { targeted: new Set([`${p.template}:${p.section}`]), mediaFile: () => ({ filename: "x.png" }) }));
      expect(r.rejected, `${p.template} ${p.section}`).toEqual([]);
    }
    // Une partie sans place pour une image refusait en mots de machine : elle n'est plus proposée.
    const refusees = ["index", "product", "page.about"].flatMap((t) => (spec.templates[t]?.order ?? []).filter((s) => !corps.places.some((p: any) => p.template === t && p.section === s)));
    expect(refusees.length).toBeGreaterThan(0);
    expect(fr(() => ouPoserLeFichier({ id: pid }, "document"))).toEqual([]);
  });

  it("un fichier à la corbeille le dit, et une image remise sert de nouveau partout, sans peser sur les prochaines", async () => {
    const u = await account(), pid = project(u) as string, a = await image(pid, u.id, { meta: { subject: "Atelier au matin" } }), b = await image(pid, u.id, { meta: { subject: "Atelier au matin" } });
    await entrer(u);
    const refus = () => one<{ state: string; evidence_json: string }>("SELECT state, evidence_json FROM memory WHERE project_id=? AND kind='rejection'", pid);
    const changer = (x: { id: string }, corps: unknown) => appel(fichier.PATCH as never, { fid: x.id }, "PATCH", corps);
    await changer(a, { status: "rejected" }); await changer(b, { status: "rejected" });
    expect(json<{ count: number }>(refus()!.evidence_json, { count: 0 }).count).toBe(2);
    // Remise : son refus à elle ne compte plus ; celui de l'autre, si.
    await changer(a, { status: "ready" });
    expect([refus()!.state, json<{ count: number }>(refus()!.evidence_json, { count: 0 }).count]).toEqual(["active", 1]);
    await changer(b, { status: "approved" });
    expect(refus()!.state).toBe("superseded");
    // Refusée depuis une création : la marque du refus partait avec le statut, l'image restait interdite partout.
    run("UPDATE assets SET status='rejected', meta=json_set(meta,'$.userRejected',1) WHERE id=?", a.id);
    await changer(a, { status: "ready" });
    expect(json<Record<string, unknown>>(getAsset(a.id)!.meta, {})).not.toHaveProperty("userRejected");
    run("UPDATE assets SET deleted_at=? WHERE id=?", now(), a.id);
    expect((await appel(fichier.GET as never, { fid: a.id }, "GET", undefined, "?info=1")).corps.asset.corbeille).toBe(true);
    expect((await changer(a, { folderId: null, restore: true })).corps.asset).not.toHaveProperty("corbeille");
  });
});

describe("les demandes prêtes et les comptes reliés", () => {
  it("une favorite supprimée quitte aussi « Mes favorites », comme une favorite d'un autre métier", async () => {
    const u = await account(), pid = project(u) as string, mienne = id();
    await entrer(u);
    run("INSERT INTO user_prompts (id,user_id,title,sector,category,target,body,based_on,created_at,updated_at) VALUES (?,?,'La mienne','','mes','marque','Une demande à moi.',NULL,?,?)", mienne, u.id, now(), now());
    const vue = () => fr(() => demandesDuProjet(u, loadProject(pid)));
    await appel(demande.PATCH as never, { pid: `u:${mienne}` }, "PATCH", { favorite: true });
    run("INSERT INTO prompt_favorites (user_id,prompt_id,created_at) VALUES (?,?,?)", u.id, "une-demande-de-restaurant", now());
    expect(vue().favorites).toEqual([`u:${mienne}`]);
    await appel(demande.DELETE as never, { pid: `u:${mienne}` }, "DELETE");
    expect(vue().favorites).toEqual([]);
    expect(one("SELECT 1 FROM prompt_favorites WHERE user_id=? AND prompt_id=?", u.id, `u:${mienne}`)).toBeUndefined();
  });

  it("le tableau Pinterest vidé reste vide", async () => {
    const u = await account(), cid = id();
    await entrer(u);
    run("INSERT INTO connections(id,user_id,provider,external_id,name,access_token,meta,status,created_at,updated_at) VALUES(?,?,'pinterest','x','x','x','{\"boardId\":\"b1\",\"privacy\":\"public\"}','active',?,?)", cid, u.id, now(), now());
    await appel(connexion.PATCH as never, { cid }, "PATCH", { boardId: "" });
    expect(json(one<{ meta: string }>("SELECT meta FROM connections WHERE id=?", cid)!.meta, {})).toEqual({ boardId: null, privacy: "public" });
  });

  it("Shopify injoignable se dit en clair", async () => {
    shopifyAppDeps.fetch = (async () => { throw new TypeError("fetch failed"); }) as never;
    try { await expect(fr(() => echangerJeton("ma-boutique.myshopify.com", "a", "b"))).rejects.toThrow("Shopify ne répond pas à cette adresse."); } finally { shopifyAppDeps.fetch = undefined; }
  });
});

describe("les mots du client", () => {
  const R = [{ avoid: "chronographe", use: "montre" }];
  it("un mot corrigé deux fois dans la même phrase est corrigé deux fois, et la phrase reste entière", () => {
    expect(applyWording("Le chronographe et le chronographe.", R)).toBe("La montre et la montre.");
    expect(applyWording("Un chronographe noir, un chronographe blanc, posés là.", R)).toBe("Une montre noire, une montre blanche, posées là.");
    expect(applyWording("Ce chronographe est garanti deux ans et ce chronographe est livré.", R)).toBe("Cette montre est garantie deux ans et cette montre est livrée.");
    expect(applyWording("Un atelier de luxe, vraiment luxe.", [{ avoid: "luxe", use: "" }])).toBe("Un atelier de, vraiment.");
  });
  it("il change d'avis : la consigne inverse s'en va au lieu de contredire la nouvelle", async () => {
    const pid = project(await account()) as string;
    addWordingRule(pid, { avoid: "chronographe", use: "montre" }); addWordingRule(pid, { avoid: "sac", use: "cabas" });
    expect(addWordingRule(pid, { avoid: "montre", use: "chronographe" }).map((r) => `${r.avoid} > ${r.use}`)).toEqual(["sac > cabas", "montre > chronographe"]);
  });
  it("la virgule d'un nombre ne coupe pas une taille en deux", () => {
    expect(valeursSaisies("0,5 L, 1 L,1,5 L")).toEqual(["0,5 L", "1 L", "1,5 L"]);
    expect(valeursSaisies("40,42,44")).toEqual(["40", "42", "44"]);
    expect(valeursSaisies(" Bleu,Vert ,, Lin")).toEqual(["Bleu", "Vert", "Lin"]);
  });
});

describe("la marque changée se retrouve partout", () => {
  const PALETTE = { primary: "#640B29", secondary: "#EDDECB", accent: "#A1B89B", light: "#F7F3EC", dark: "#25583B" }, POLICES = { heading: "playfair_display_n7", body: "montserrat_n4" };
  const planche = (o: Partial<EtatPlancheEnVrai> = {}): EtatPlancheEnVrai => ({
    key: "A", demo: "d", logo: "l", laquelle: "standard", at: now(), planche: { id: "planche", w: 10, h: 10 }, elements: [], logos: [], symboleComplet: false, publications: [], issues: [], notes: [],
    palette: [{ hex: "#640B29", nom: "Bordeaux", mots: [] }, { hex: "#25583B", nom: "Vert forêt", mots: [] }, { hex: "#F7F3EC", nom: "Lin", mots: [] }, { hex: "#FFFFFF", nom: "Craie", mots: [] }],
    polices: { titres: { cle: "playfair_display", famille: "Playfair Display", fichier: "PlayfairDisplay-700.ttf", poids: 700, handle: "playfair_display_n7", lue: "Playfair", remplacee: true }, textes: { cle: "montserrat", famille: "Montserrat", fichier: "Montserrat-400.ttf", poids: 400, handle: "montserrat_n4", lue: "Montserrat", remplacee: false } }, ...o,
  });
  async function marque() {
    const u = await account(), pid = project(u) as string, cid = threadFor(u, pid);
    const logo = await image(pid, u.id, { role: "logo", name: "logo.png" });
    saveBrand(pid, { ...localBrand(loadProject(pid).product, "Racine", loadProject(pid) as never).brand, name: "Racine", tagline: "Le lin qui respire toute l'année.", palette: PALETTE, fonts: POLICES, validated: [], logo: { concept: "", assetId: logo.id, status: "validated" } } as never);
    const outil = (a: Record<string, unknown>) => fr(async () => { const t = getTool("brand.save")!; return (await t.run({ user: u, projectId: pid, conversationId: cid, runId: id(), attachment: () => null, carte: true } as never, t.args.parse(a) as never)) as { ok: boolean; summary: string; hint?: string }; });
    return { u, pid, cid, outil };
  }

  it("une couleur ou une police changée avec SINA prend la place de l'ancienne dans l'onglet et dans « Tout télécharger » ; le reste de la planche ne bouge pas", async () => {
    const { pid, cid, outil } = await marque();
    updateJourney(cid, (j) => { j.identityChoice = { key: "A", mix: {}, at: 1 }; j.plancheEnVrai = planche(); });
    const vue = () => fr(() => brandSheetOf(pid)).enVrai!;
    expect([vue().couleurs.map((c) => c.hex), vue().changee]).toEqual([["#640B29", "#25583B", "#F7F3EC", "#FFFFFF"], undefined]);
    await outil({ palette: { primary: "#1f3a5f" }, fonts: { heading: "Lora", body: "montserrat_n4" } });
    expect(vue().couleurs.map((c) => [c.hex, c.nom, c.roles])).toEqual([["#1F3A5F", "", ["primary"]], ["#25583B", "Vert forêt", ["dark"]], ["#F7F3EC", "Lin", ["light"]], ["#FFFFFF", "Craie", []]]);
    expect(vue().polices.map((p) => p.famille)).toEqual(["Lora", "Montserrat"]);
    expect(vue().changee).toBe(true);
    const zip = fichiersDeLaMarque(plancheDuProjet(pid)!, "Racine", () => null, () => null), texte = (k: string) => new TextDecoder().decode(zip[k]);
    expect(texte("couleurs.txt")).toContain("#1F3A5F");
    expect(texte("couleurs.txt")).not.toContain("#640B29");
    expect(texte("polices.txt")).toContain("Titres : Lora");
    // Rien de changé : la planche telle quelle, avec ses noms de couleurs.
    expect(plancheDuJour(planche(), { palette: PALETTE, fonts: POLICES } as never, PALETTE)).toMatchObject({ palette: planche().palette, polices: planche().polices });
  });

  it("une autre identité choisie : la planche et les fichiers de la première ne passent plus pour les siens, et reviennent avec elle", async () => {
    const { pid, cid } = await marque();
    updateJourney(cid, (j) => { j.identityChoice = { key: "A", mix: {}, at: 1 }; j.plancheEnVrai = planche(); });
    expect(fr(() => brandSheetOf(pid)).enVrai).not.toBeNull();
    updateJourney(cid, (j) => { j.identityChoice = { key: "B", mix: {}, at: 2 }; });
    expect(fr(() => brandSheetOf(pid)).enVrai).toBeNull();
    expect(plancheDuProjet(pid)).toBeUndefined();
    updateJourney(cid, (j) => { j.identityChoice = { key: "A", mix: {}, at: 3 }; });
    expect(fr(() => brandSheetOf(pid)).enVrai).not.toBeNull();
  });

  it("SINA ne garde jamais une police que le Studio n'a pas ; un nom de police du catalogue est compris", async () => {
    const { pid, outil } = await marque();
    const r = await outil({ fonts: { heading: "Helvetica Neue Maison", body: "montserrat_n4" } });
    expect(r).toMatchObject({ ok: false, summary: "La police « Helvetica Neue Maison » n'est pas dans le catalogue du Studio : rien n'a changé." });
    expect(r.hint).toContain("Playfair Display");
    expect(loadProject(pid).brand!.fonts).toEqual(POLICES);
    expect((await outil({ fonts: { heading: "Lora", body: "Montserrat" } })).ok).toBe(true);
    expect(loadProject(pid).brand!.fonts).toEqual({ heading: "lora_n7", body: "montserrat_n4" });
  });

  it("« Votre charte » s'ouvre toujours à jour : refaite si sa phrase ou une couleur a changé, la même sinon", async () => {
    const { u, pid, outil } = await marque();
    const premiere = (await fr(() => charteAJour(pid)))!;
    expect(premiere.role).toBe("brand-book");
    expect((await fr(() => charteAJour(pid)))!.id).toBe(premiere.id);
    await outil({ tagline: "Le lin, été comme hiver." });
    const seconde = (await fr(() => charteAJour(pid)))!;
    expect(seconde.id).not.toBe(premiere.id);
    // Une charte d'avant cette règle ne dit pas de quelle marque elle est : les changements datés du projet répondent.
    run("UPDATE assets SET meta=json_remove(meta,'$.marque') WHERE id=?", seconde.id);
    expect((await fr(() => charteAJour(pid)))!.id).toBe(seconde.id);
    await outil({ palette: { primary: "#1F3A5F" } });
    await entrer(u);
    const { statut, adresse } = await appel(charte.GET as never, { id: pid }, "GET", undefined, "?ouvrir=1");
    expect([statut, adresse?.startsWith("/api/files/"), adresse?.endsWith(seconde.id)]).toEqual([302, true, false]);
  }, 120_000);
});
