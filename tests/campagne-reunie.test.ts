/**
 * SES PUBLICITÉS FORMENT UNE CAMPAGNE (22 décembre 2026). Il payait des images et leurs textes, mais les textes à coller chez la régie ne se
 * lisaient nulle part et le dossier à déposer se refaisait à la main. Ce qui est créé ensemble se range ensemble, prêt à lancer. Aucune IA.
 */
import { describe, expect, it, vi } from "vitest";
import type { ToolContext } from "@/lib/syna-agent/types";

process.env.STUDIO_SYNA_AGENT = "1";
const jeton = vi.hoisted(() => ({ token: "" }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (jeton.token ? { value: jeton.token } : undefined) }) }));

describe("les publicités créées ensemble forment une campagne", async () => {
  const { account, project } = await import("./conversation209-fixtures");
  const { id, one, run } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { loadProject } = await import("@/lib/projects");
  const { getAsset, saveAsset } = await import("@/lib/library");
  const { createProduct } = await import("@/lib/products/catalog");
  const { getTool } = await import("@/lib/syna-agent/registry");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { annoncesLibres, remplacerDansLesCampagnes, reunirEnCampagne } = await import("@/lib/campaigns/reunir");
  const sharp = (await import("sharp")).default;
  const fr = <T>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  const STRATEGIE = { summary: "", audiences: [], structure: [], budget: { daily: "", duration: "", total: "", rule: "", note: "" }, tests: [], kpis: [], hooks: [] };

  async function setup() {
    const user = await account(), pid = project(user, "products") as string, cid = threadFor(user, pid), p = loadProject(pid);
    const ctx: ToolContext = { user, projectId: pid, conversationId: cid, runId: id(), attachment: () => null };
    const image = async (meta: Record<string, unknown>, o: { versionOf?: string } = {}) => saveAsset({ userId: user.id, projectId: pid, role: "ad", origin: "generated", status: "ready", mime: "image/png", name: `pub-${id().slice(0, 5)}.png`, data: await sharp({ create: { width: 216, height: 270, channels: 3, background: `#${id().replace(/[^0-9a-f]/g, "0").slice(0, 6).padEnd(6, "0")}` } }).png().toBuffer(), meta: { aiAd: true, ...meta }, ...o });
    /** Ce que rend le moteur des publicités : une idée par type de client, chacune à ses formats. */
    const creation = async (idees: { nom: string; accroche: string; texte: string }[], formats = ["4:5", "1:1"], platform = "meta_feed") => {
      const concepts = idees.map((x, i) => ({ id: `idee${i}`, angle: { type: "detail", lever: "détail qui intrigue", client: { name: x.nom, who: "chez lui, le soir" } }, copy: { hook: x.accroche, primary: x.texte, headline: "La Bougie Figue", description: "Lune", cta: "Découvrir", hookB: null }, copyBy: "ai" }));
      const outcomes = [];
      for (const c of concepts) for (const aspect of formats) outcomes.push({ conceptId: c.id, platform, aspect, assetId: (await image({ adV2: { conceptId: c.id, angle: { type: "detail", client: c.angle.client.name }, copy: c.copy, platform, aspect }, aiPost: { texts: { headline: c.copy.hook } } })).id });
      return { concepts, outcomes, strategy: STRATEGIE, insight: { audience: { declared: null } } } as never;
    };
    const campagnes = () => one<{ n: number }>("SELECT COUNT(*) n FROM campaigns WHERE project_id=?", pid)!.n;
    const plan = (x: string) => JSON.parse(one<{ plan: string }>("SELECT plan FROM campaigns WHERE id=?", x)!.plan).ads as { angle: string; hook: string; primary: string; media: { id: string; meta: { format: string } }[] }[];
    const accepter = (nom: string, args: object) => fr(async () => { const t = getTool(nom)!, a = t.args.parse(args), carte = t.review!(ctx, a); return { carte, r: await t.run({ ...ctx, approvedState: carte.stateHash }, a) }; });
    return { user, pid, p, ctx, image, creation, campagnes, plan, accepter };
  }
  const SOIR = { nom: "Ceux qui rentrent tard", accroche: "Enfin le soir", texte: "Enfin le soir.\n\nBougie Figue, 24 €." }, CADEAU = { nom: "Les nouveaux voisins", accroche: "La première odeur de chez soi", texte: "La première odeur de chez soi." };

  it("une annonce par idée, avec ses formats, ses textes et ses réseaux ; la même tâche relancée ne la crée pas deux fois", async () => {
    const s = await setup(), r = await s.creation([SOIR, CADEAU]);
    const c = (await fr(() => reunirEnCampagne(s.p, r, "campagne-1")))!;
    expect(c).toMatchObject({ id: "campagne-1", annonces: 2, nouvelle: true, nom: expect.stringMatching(/^Publicités du \d/) });
    expect(await fr(() => reunirEnCampagne(s.p, r, "campagne-1"))).toMatchObject({ id: "campagne-1", nouvelle: false });
    expect(s.campagnes()).toBe(1);
    expect(s.plan(c.id).map((a) => [a.angle, a.hook, a.media.map((m) => m.meta.format)])).toEqual([[SOIR.nom, SOIR.accroche, ["4:5", "1:1"]], [CADEAU.nom, CADEAU.accroche, ["4:5", "1:1"]]]);
    const ligne = one<{ networks: string; brief: string; status: string }>("SELECT networks,brief,status FROM campaigns WHERE id=?", c.id)!;
    // Les accroches à essayer sont celles de ses publicités, telles qu'écrites sur ses images.
    expect(JSON.parse(one<{ plan: string }>("SELECT plan FROM campaigns WHERE id=?", c.id)!.plan).strategy.hooks.map((h: { text: string; lever: string }) => [h.text, h.lever])).toEqual([[SOIR.accroche, SOIR.nom], [CADEAU.accroche, CADEAU.nom]]);
    expect([JSON.parse(ligne.networks), ligne.status]).toEqual([["instagram", "facebook"], "draft"]);
    expect(JSON.parse(ligne.brief).audience).toBe(`${SOIR.nom} : chez lui, le soir\n${CADEAU.nom} : chez lui, le soir`);
    // Le dossier à déposer est complet : rien ne manque, sauf l'adresse de son site tant qu'il n'est pas en ligne.
    const { campagneDuPack } = await import("@/lib/campaigns/pack"), { manquesDuPack } = await import("@/lib/campaigns/regies");
    expect(manquesDuPack(campagneDuPack(s.p, c.id))).toEqual([expect.stringMatching(/Votre site n'est pas encore en ligne/)]);
    // Les mêmes images rendues une seconde fois (déjà validées, donc réutilisées) n'en font pas une deuxième campagne.
    expect(await fr(() => reunirEnCampagne(s.p, r, "campagne-2"))).toBeNull();
  });

  it("les campagnes du mois sont prises : les nouvelles publicités rejoignent la dernière ouverte ; sans campagne ouverte, leurs textes restent avec elles", async () => {
    const s = await setup();
    const { PLANS } = await import("@/lib/plans"), { requirePlan } = await import("@/lib/plan-gates");
    const max = PLANS[requirePlan(null, s.pid)].campaigns;
    for (let i = 0; i < max; i++) await fr(async () => reunirEnCampagne(s.p, await s.creation([{ ...SOIR, accroche: `Le soir ${i}` }]), `c${i}`));
    const c = (await fr(async () => reunirEnCampagne(s.p, await s.creation([CADEAU], ["2:3"], "pinterest"), "de-trop")))!;
    expect(c).toMatchObject({ id: `c${max - 1}`, annonces: 1, nouvelle: false });
    expect(s.campagnes()).toBe(max);
    expect(s.plan(c.id).map((a) => a.angle)).toEqual([SOIR.nom, CADEAU.nom]);
    expect(JSON.parse(one<{ networks: string }>("SELECT networks FROM campaigns WHERE id=?", c.id)!.networks)).toEqual(["instagram", "facebook", "pinterest"]);

    run("UPDATE campaigns SET status='archived' WHERE project_id=?", s.pid);
    expect(await fr(async () => reunirEnCampagne(s.p, await s.creation([{ ...SOIR, accroche: "Encore un soir" }]), "seule"))).toBeNull();
    const seule = annoncesLibres(s.pid).find((x) => x.accroche === "Encore un soir")!;
    expect([seule.images.map((i) => i.format), seule.textes.primary]).toEqual([["4:5", "1:1"], SOIR.texte]);
    // SINA la lit quand même, avec ses textes.
    const lu = await fr(() => getTool("ads.list")!.run(s.ctx, {})) as { data: { horsCampagne: { accroche: string }[] } };
    expect(lu.data.horsCampagne.map((x) => x.accroche)).toContain("Encore un soir");
  });

  it("le prix change : le texte d'une publicité sans campagne suit à tous ses formats, et s'annule", async () => {
    const s = await setup(), bougie = createProduct(s.pid, { title: "Bougie Figue", price: 2400, status: "active" });
    await s.creation([SOIR]);
    const fait = { quoi: "prix", produit: bougie.id, ancien: 24, nouveau: 29 };
    const { carte, r } = await s.accepter("studio.apply", { edits: [{ kind: "price", productId: bougie.id, price: 29 }, { kind: "partout", fait }] });
    expect(r.ok, r.summary).toBe(true);
    expect(carte.preview).toMatch(/publicités · Enfin le soir\n[\s\S]*24 €[\s\S]*29 €/);
    const textes = () => annoncesLibres(s.pid).map((x) => [x.images.length, x.textes.primary]);
    expect(textes()).toEqual([[2, SOIR.texte.replace("24 €", "29 €")]]);
    const { all } = await import("@/lib/db"), points = all<{ id: string }>("SELECT id FROM syna_revisions WHERE conversation_id=? AND target LIKE 'publicite:%'", s.ctx.conversationId).map((x) => x.id);
    expect(points).toHaveLength(1);
    await s.accepter("studio.undo", { revisionIds: points });
    expect(textes()).toEqual([[2, SOIR.texte]]);
  });

  it("une image corrigée prend la place de l'ancienne dans sa campagne et dans la galerie, avec la même correction dans son texte", async () => {
    const s = await setup(), r = await s.creation([{ ...SOIR, accroche: "24 € le soir" }]), c = (await fr(() => reunirEnCampagne(s.p, r, "campagne-corrigee")))!;
    const ancienne = getAsset(s.plan(c.id)[0].media[0].id)!, neuve = await s.image(JSON.parse(ancienne.meta), { versionOf: ancienne.id });
    const { corrigerTextes } = await import("@/lib/media/textes-graves");
    expect(remplacerDansLesCampagnes(s.pid, ancienne.id, neuve, (x) => corrigerTextes(x, [{ avant: "24 € le soir", apres: "29 € le soir" }]))).toEqual([c.id]);
    const [a] = s.plan(c.id);
    expect([a.hook, a.media.map((m) => [m.id, m.meta.format])]).toEqual(["29 € le soir", [[neuve.id, "4:5"], [expect.any(String), "1:1"]]]);
    // La galerie et ses fichiers : la nouvelle seulement.
    const { DERNIERE_VERSION } = await import("@/lib/library"), { all } = await import("@/lib/db");
    const vues = all<{ id: string }>(`SELECT id FROM assets WHERE project_id=? AND role='ad' AND ${DERNIERE_VERSION}`, s.pid).map((x) => x.id);
    expect(vues).toContain(neuve.id);
    expect(vues).not.toContain(ancienne.id);
  });
});
