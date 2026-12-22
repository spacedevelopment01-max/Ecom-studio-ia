/**
 * SA PLANCHE SUIT SON LOGO, SON LOGO SUIT SON NOM (22 décembre 2026). Un autre logo choisi une fois les planches faites laissait la planche
 * avec l'ancien, sans issue ; une marque rebaptisée cherchait son nouveau logo pour l'ancien nom. Faux appels, aucune dépense.
 */
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
process.env.STUDIO_SYNA_AGENT = "1";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
const enVrai: { nom: string; logo: string; demo: string }[] = [];
vi.mock("@/lib/syna-agent/planche-en-vrai-tache", async (orig) => ({ ...(await orig<object>()), vraisAppelsEnVrai: () => ({}), plancheEnVrai: async (o: any) => { enVrai.push({ nom: o.route.name, logo: o.route.board.planche.logo, demo: o.route.board.planche.image.id }); return { key: o.route.key, demo: o.route.board.planche.image.id, logo: o.logoAssetId, laquelle: "standard", at: Date.now(), elements: [], logos: [], favicons: null, palette: [], polices: null, symboleComplet: true, publications: [], issues: [], notes: [], inventaire: { cases: [], couleurs: [] } }; } }));

const carre = (c: string) => sharp({ create: { width: 800, height: 300, channels: 3, background: "#FFFFFF" } }).composite([{ input: { create: { width: 400, height: 120, channels: 3, background: c } }, left: 100, top: 90 }]).png().toBuffer();
const BON = { logoFidele: true, fautes: [], promesses: [], personnes: false, logoFonceSurFondSombre: false, motMaquette: false, copies: [], note: 9, pourquoi: "Nette." };

describe("la planche et le logo qui suivent", async () => {
  const { account, project } = await import("./conversation209-fixtures");
  const { route } = await import("./sina-routes-fixtures");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const J = await import("@/lib/syna-agent/journey");
  const G = await import("@/lib/syna-agent/logo-graphistes");
  const L = await import("@/lib/syna-agent/logo-graphistes-tache");
  const P = await import("@/lib/syna-agent/planche-de-marque-tache");
  const S = await import("@/lib/syna-agent/planche-qui-suit");
  const C = await import("@/lib/syna-agent/brand-chain");
  const { getTool } = await import("@/lib/syna-agent/registry");
  const { brandSheetOf } = await import("@/lib/syna-agent/brand-sheet");
  const { chosenRoute } = await import("@/lib/syna-agent/logos");
  const { getAsset, saveAsset } = await import("@/lib/library");
  const { loadProject, saveBrand } = await import("@/lib/projects");
  const { localBrand } = await import("@/lib/engine/local");
  const { one, run } = await import("@/lib/db");
  const { JobContext } = await import("@/lib/jobs");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { setJsonSetting } = await import("@/lib/settings");
  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn()) as Promise<T>;
  P.plancheDeps.domaines = async () => ({ taken: [], free: ["reflet.fr"], unknown: [], at: 1 });
  afterEach(() => { setJsonSetting("sina.planche.envrai", false); G.graphistesDeps.ai = undefined; P.plancheDeps.ai = undefined; enVrai.length = 0; });

  /** Une marque choisie, avec sa planche faite par OpenAI et ses esquisses numérotées ; `choisie: false` : les planches attendent son choix. */
  async function depart(o: { choisie?: boolean } = {}) {
    const user = await account(), pid = project(user) as string, cid = threadFor(user, pid), who = { projectId: pid, userId: user.id };
    const image = async (name: string, c: string, role = "brand-board") => (await saveAsset({ ...who, data: await carre(c), name, mime: "image/png", role, origin: "generated", status: "ready" })).id;
    const logo2 = await image("logo-2.png", "#0B2545"), logo7 = await image("logo-7.png", "#7A1F1F"), planche = await image("planche-A.png", "#EEEEEE");
    const esquisses = await Promise.all(Array.from({ length: 12 }, async (_v, i) => ({ numero: i + 1, assetId: await image(`e${i + 1}.png`, "#224466", "logo-esquisse"), modele: "m", piste: `p${i}`, tour: 1, recherche: 1, requestId: null })));
    const planchee = (key: "A" | "B", logo: string) => ({ ...route(key), name: "Reflet", board: { ...route(key).board, images: { logo: { id: logo, w: 800, h: 300 } }, planche: { image: { id: planche, w: 1536, h: 2304 }, logo, domaine: "reflet.fr", statut: "disponible", annee: 2026, essais: 1, at: 1 } } });
    J.updateJourney(cid, (j) => {
      j.steps[0] = { status: "done" }; j.start.offer = { value: "Je nettoie les voitures à domicile, dedans et dehors.", status: "answered", source: "client", at: 1 };
      j.graphistes = { nom: "Reflet", metier: { metier: "une entreprise de nettoyage de voitures", court: "le nettoyage automobile", piste: "éclat" } as never, max: 4, esquisses, refusees: 0, planches: [], recherches: 1, choix: [2, 7], logos: [{ numero: 2, ok: true, assetId: logo2, detoureAssetId: logo2, essais: 1 }, { numero: 7, ok: true, assetId: logo7, detoureAssetId: logo7, essais: 1 }], notes: [], at: 1 };
      j.identities = { list: [planchee("A", logo2), planchee("B", logo7)] as never, issues: [], comparison: "", at: 1, round: 1 };
      if (o.choisie !== false) { j.identityChoice = { key: "A", mix: {}, at: 1 }; j.steps[1] = { status: "done" }; j.brandFinish = { prepaidMicro: 0, at: 1, logoFrom: logo2 }; }
    });
    if (o.choisie !== false) saveBrand(pid, { ...localBrand(loadProject(pid).product, "Reflet", loadProject(pid) as never).brand, name: "Reflet" });
    const ctx = { user, projectId: pid, conversationId: cid, runId: `run-${Date.now()}-${Math.random()}`, attachment: () => null, natif: true } as never;
    const outil = (n: string, a: object = {}) => fr(async () => { const t = getTool(n)!; return (await t.run(ctx, t.args.parse(a) as never)) as { ok: boolean; summary: string; hint?: string; internal?: boolean; jobs?: string[] }; });
    const prix = (n: string, a: object = {}) => fr(async () => (await getTool(n)!.estimate!(ctx, a as never)) as { maxMicro: number; probableMicro?: number; label?: string });
    const charge = (jid: string) => JSON.parse(one<{ payload: string }>("SELECT payload FROM jobs WHERE id=?", jid)!.payload);
    const jouer = async (jid: string) => { run("UPDATE jobs SET status='running' WHERE id=?", jid); const row = one<any>("SELECT * FROM jobs WHERE id=?", jid)!, c = new JobContext(row); const r = await fr<unknown>(() => (row.type === L.LOGO_GRAPHISTES_JOB ? L.runLogoGraphistesJob(c) : C.runSinaBrandJob(c))); run("UPDATE jobs SET status='done' WHERE id=?", jid); return r as any; };
    return { user, pid, cid, logo2, logo7, planche, outil, prix, charge, jouer, j: () => J.journeyOf(cid), marque: () => loadProject(pid).brand! };
  }
  const textes: string[] = [];
  /** Le relecteur lit sur le logo le nom demandé en dernier. */
  const graphistes = (nom: () => string) => () => ({ finaliser: async (_e: Buffer, t: string) => { textes.push(t); return { png: await carre("#1F6B4A"), recu: null }; }, rediger: async () => ({ idee_centrale: "un éclat", texte: `Transforme cette esquisse en véritable logo contemporain pour ${nom()}, une entreprise de nettoyage de voitures. Fais évoluer l'idée vers une identité plus aboutie. style vectoriel, fond blanc uni, pas de maquette, pas d'ombre, pas d'effet 3D, pas de texture réaliste, pas de dégradé excessif` }), relireLogo: async () => ({ nomLu: nom(), ideeConservee: true, arche: false, phrase: "", phraseDitLeMetier: false, note: 9, pourquoi: "" }) }) as never;
  const dessins: { logo: string; texte: string }[] = [];
  const dessinateur = () => ({
    valeurs: async (demande: string) => ({ nom: /« ([^»]+) »/.exec(demande)?.[1] ?? "", traits: ["nette", "soignée", "proche"], emotion: "le plaisir d'une voiture propre", images: ["voiture qui brille", "gros plan carrosserie", "intérieur propre", "produits de soin", "gouttes d'eau", "lumière du matin"], produits: ["voitures"], appel: "devis" }),
    dessiner: async (l: { assetId: string }, _d: unknown, texte: string) => { dessins.push({ logo: l.assetId, texte }); return { png: await sharp({ create: { width: 1536, height: 2304, channels: 3, background: "#EEE" } }).png().toBuffer(), recu: null }; },
    relire: async (_b: Buffer[], _l: Buffer, _d: Buffer, demande: string) => { const nom = /Marque : « (.+?) »/.exec(demande)![1], domaine = /« (\S+ — [^»]+) »/.exec(demande)?.[1] ?? ""; return { ...BON, nomLu: nom, copyrightLu: /« (©[^»]+) »/.exec(demande)?.[1] ?? "", domaineLu: domaine }; },
  }) as never;

  it("« prends le 7 » une fois les planches faites : une seule carte, son logo posé, puis sa planche refaite AVEC LUI", async () => {
    const t = await depart({ choisie: false });
    G.graphistesDeps.ai = graphistes(() => "Reflet"); P.plancheDeps.ai = dessinateur; dessins.length = 0;
    const devis = await t.prix("logo.autre", { esquisse: 5, planche: "A" });
    expect(devis.maxMicro).toBe(G.devisDUneAutreEsquisse().maxMicro + P.devisDesPlanchesDeMarque(1).maxMicro);
    expect(devis.label).toBe("un autre logo, tiré d'une esquisse déjà vue, et ta planche de marque refaite avec lui");
    const r = await t.outil("logo.autre", { esquisse: 5, planche: "A" });
    const fin = await t.jouer(r.jobs![0]);
    expect(fin.notice).toBe("Le logo de « Reflet » est fini et relu. Je refais maintenant ta planche avec lui.");
    const nouveau = t.j().graphistes!.logos!.find((l) => l.numero === 5)!.assetId!;
    expect(S.plancheAuVieuxLogo(t.j().identities!.list[0] as never)).toBe(true);
    expect(t.charge(fin.planchesJob)).toMatchObject({ imagesOnly: true, redo: ["A"], slots: ["planche"], capMicro: P.devisDesPlanchesDeMarque(1).maxMicro });
    await t.jouer(fin.planchesJob);
    expect(dessins.map((d) => d.logo)).toEqual([nouveau]);
    const a = t.j().identities!.list[0].board!;
    expect(a.planche).toMatchObject({ logo: nouveau }); expect(a.planche!.image!.id).not.toBe(t.planche);
    expect(S.plancheAuVieuxLogo(t.j().identities!.list[0] as never)).toBe(false);
    expect(t.j().identities!.list[1].board!.planche!.image!.id).toBe(t.planche); // l'autre planche ne bouge pas
  });

  it("une planche restée avec l'ancien logo se refait avec le nouveau, jamais avec celui de sa vieille image", async () => {
    const t = await depart({ choisie: false });
    P.plancheDeps.ai = dessinateur; dessins.length = 0;
    await L.poserSurLaPlanche({ userId: t.user.id, projectId: t.pid }, t.cid, "A", t.logo7, t.logo7);
    const r = await t.outil("identity.images", { keys: ["A"], images: ["planche"] });
    await t.jouer(r.jobs![0]);
    expect(dessins.map((d) => d.logo)).toEqual([t.logo7]);
  });

  it("changer les couleurs d'un logo déjà posé : la planche suit, sur la même carte", async () => {
    const t = await depart({ choisie: false });
    G.graphistesDeps.ai = graphistes(() => "Reflet"); P.plancheDeps.ai = dessinateur;
    expect((await t.prix("logo.couleurs", { esquisse: 2, demande: "en vert" })).label).toBe("changer les couleurs de ton logo, et refaire ta planche de marque avec lui");
    const fin = await t.jouer((await t.outil("logo.couleurs", { esquisse: 2, demande: "en vert" })).jobs![0]);
    expect(fin.planchesJob).toBeTruthy();
    expect(t.j().identities!.list[0].board!.images!.logo!.id).not.toBe(t.logo2);
    run("UPDATE jobs SET status='done' WHERE id=?", fin.planchesJob);
  });

  it("la marque choisie avec un autre logo se finit : la planche est refaite d'abord, dans la même tâche et le même prix", async () => {
    const t = await depart(), E = await import("@/lib/syna-agent/planche-en-vrai-tache");
    setJsonSetting("sina.planche.envrai", true);
    P.plancheDeps.ai = dessinateur; dessins.length = 0;
    await L.poserSurLaPlanche({ userId: t.user.id, projectId: t.pid }, t.cid, "A", t.logo7, t.logo7);
    expect((await t.prix("brand.finish")).maxMicro).toBe(E.devisDeLaPlancheEnVrai([], !!t.j().siteFirst).maxMicro + P.devisDesPlanchesDeMarque(1).maxMicro);
    const r = await t.outil("brand.finish"), fin = await t.jouer(r.jobs![0]);
    expect(dessins.map((d) => d.logo)).toEqual([t.logo7]);
    expect(enVrai).toHaveLength(1); expect(enVrai[0]).toMatchObject({ nom: "Reflet", logo: t.logo7 }); expect(enVrai[0].demo).not.toBe(t.planche);
    expect(fin.issues.join(" ")).not.toMatch(/je la refais d'abord/);
    expect(t.j().plancheEnVrai).toBeTruthy();
    expect((await t.prix("brand.finish")).maxMicro).toBe(E.devisDeLaPlancheEnVrai([], !!t.j().siteFirst).maxMicro);
  });

  it("la marque change de nom : SINA sait que son logo et sa planche portent l'ancien, et le nouveau logo se fait avec le nouveau", async () => {
    const t = await depart();
    const r = await t.outil("brand.save", { name: "Miroir" });
    expect(r.hint).toMatch(/Son logo est dessiné avec « Reflet », et sa planche aussi/); expect(r.hint).toMatch(/logo\.ameliorer, son logo est le 2/); expect(r.hint).toMatch(/partout\.chercher/);
    expect(chosenRoute(t.j())!.name).toBe("Miroir");
    expect(brandSheetOf(t.pid).vieuxLogo).toEqual({ ecrit: "Reflet", nom: "Miroir" });
    // Finir la marque écrirait l'ancien nom partout ; une esquisse d'avant aussi ; une nouvelle recherche se fait pour « Miroir ».
    await expect(t.prix("brand.finish")).rejects.toThrow(/porte|dessiné avec « Reflet »/);
    expect(await t.outil("logo.autre", { esquisse: 5 })).toMatchObject({ ok: false, internal: true, summary: expect.stringContaining("logo.ameliorer") });
    expect(await t.outil("identity.images", { keys: ["A"], images: ["planche"] })).toMatchObject({ ok: false, internal: true });
    // Le logo de sa marque, sans qu'il ait à dire son numéro.
    G.graphistesDeps.ai = graphistes(() => "Miroir"); P.plancheDeps.ai = dessinateur; textes.length = 0; dessins.length = 0;
    expect((await t.prix("logo.ameliorer", { demande: "le même avec le nouveau nom" })).label).toBe("refaire ton logo avec le nom « Miroir », en gardant son idée");
    const am = await t.outil("logo.ameliorer", { demande: "le même avec le nouveau nom" });
    expect(t.charge(am.jobs![0])).toMatchObject({ phase: "amelioration", numeros: [2], nom: "Miroir" });
    await t.jouer(am.jobs![0]);
    expect(textes[0]).toBe("Garde l'idée de ce logo et écris le nom « Miroir » à la place de « Reflet ». Le client dit : « le même avec le nouveau nom ». Aucun autre nom ne reste écrit. " + textes[0].split("Aucun autre nom ne reste écrit. ")[1]);
    const g = t.j().graphistes!;
    expect(g).toMatchObject({ nom: "Miroir", nomDuDepart: "Reflet" });
    expect([S.nomDessine(g, 2), S.nomDessine(g, 13)]).toEqual(["Reflet", "Miroir"]);
    // Posé : déjà fini, seule sa planche se paie, et elle porte le nouveau nom avec le nouveau logo.
    expect(await t.prix("logo.autre", { esquisse: 13 })).toMatchObject({ maxMicro: P.devisDesPlanchesDeMarque(1).maxMicro, label: "ta planche de marque refaite avec ce logo, déjà fini" });
    const pose = await t.jouer((await t.outil("logo.autre", { esquisse: 13 })).jobs![0]);
    await t.jouer(pose.planchesJob);
    expect(dessins).toHaveLength(1); expect(dessins[0].texte).toContain("Miroir"); expect(dessins[0].texte).not.toContain("Reflet");
    expect(S.logoAuVieuxNom(t.pid, t.j(), t.marque())).toBeNull();
    expect(brandSheetOf(t.pid).vieuxLogo).toBeNull();
    await expect(t.prix("brand.finish")).resolves.toMatchObject({ maxMicro: expect.any(Number) });
  });

  it("sans la planche en vrai, la planche se refait aussi avec le nouveau logo, dans le même prix que la fin de la marque", async () => {
    const t = await depart(), F = await import("@/lib/syna-agent/brand-finish");
    const sans = (await t.prix("brand.finish")).maxMicro;
    await L.poserSurLaPlanche({ userId: t.user.id, projectId: t.pid }, t.cid, "A", t.logo7, t.logo7);
    expect(F.finishSlots(t.j())).not.toHaveLength(0);
    const avec = (await t.prix("brand.finish")).maxMicro;
    expect(avec).toBeGreaterThan(P.devisDesPlanchesDeMarque(1).maxMicro);
    expect(avec - sans).toBeGreaterThanOrEqual(P.devisDesPlanchesDeMarque(1).maxMicro);
    expect(t.charge((await t.outil("brand.finish")).jobs![0]).capMicro).toBeGreaterThanOrEqual(avec);
  });

  it("une nouvelle recherche de logo part pour le nouveau nom ; revenir à l'ancien nom efface tout doute", async () => {
    const t = await depart();
    await t.outil("brand.save", { name: "Miroir" });
    const r = await t.outil("logo.pistes", { planche: "A" });
    expect(t.charge(r.jobs![0])).toMatchObject({ phase: "recherche", nom: "Miroir", planche: "A" });
    const u = await depart();
    await u.outil("brand.save", { name: "Miroir" });
    await u.outil("brand.save", { name: "Reflet" });
    expect(u.j().identityChoice!.edits).toBeUndefined();
    expect(S.logoAuVieuxNom(u.pid, u.j(), u.marque())).toBeNull();
  });

  it("« je prends la A, mais appelle-la Miroir » : la marque n'est pas finie avec deux noms", async () => {
    const t = await depart({ choisie: false });
    J.updateJourney(t.cid, (j) => { j.brandFinish = { prepaidMicro: 1e12 }; });
    const r = await t.outil("identity.choose", { key: "A", name: "Miroir" });
    expect(r.ok).toBe(true); expect(r.jobs).toBeUndefined();
    expect(r.summary).toContain("Ton logo porte encore « Reflet » : il se refait avec ton nom avant de finir ta marque.");
    expect(r.hint).toMatch(/logo\.ameliorer/);
    // Sans changer le nom, tout part sous l'accord déjà donné.
    const u = await depart({ choisie: false });
    J.updateJourney(u.cid, (j) => { j.brandFinish = { prepaidMicro: 1e12 }; });
    expect((await u.outil("identity.choose", { key: "A" })).jobs).toHaveLength(1);
  });

  it("un projet sans identité de SINA : le journal des changements dit avec quel nom son logo a été fait", async () => {
    const user = await account(), pid = project(user) as string;
    const a = await saveAsset({ projectId: pid, userId: user.id, data: await carre("#333333"), name: "logo.png", mime: "image/png", role: "logo", origin: "generated", status: "ready" });
    saveBrand(pid, { ...localBrand(loadProject(pid).product, "Ondine", loadProject(pid) as never).brand, name: "Ondine", logo: { assetId: a.id } as never });
    expect(S.logoAuVieuxNom(pid, null, loadProject(pid).brand)).toBeNull();
    run("UPDATE assets SET created_at=created_at-1000 WHERE id=?", a.id);
    saveBrand(pid, { ...loadProject(pid).brand!, name: "Marée" });
    expect(S.logoAuVieuxNom(pid, null, loadProject(pid).brand)).toEqual({ ecrit: "Ondine", nom: "Marée" });
    expect(getAsset(a.id)).toBeTruthy();
  });
});
