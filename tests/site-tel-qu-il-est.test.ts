/**
 * LE SITE SE JUGE TEL QU'IL EST (22 décembre 2026, parcours entier d'une cliente). Un seul texte mal recopié par le rédacteur gardait tout le
 * site « en brouillon », et il fallait repayer un contrôle entier, même une fois la faute corrigée. Ici, sans aucun appel réel :
 *  - un passage recopié avec une autre apostrophe ou une espace insécable trouve sa place ; écrit deux fois, il ne reste nulle part ;
 *  - rien d'exemple ne part : une phrase de la bibliothèque encore sur le site est dite, avec sa page ;
 *  - au moment de valider, seul compte ce qui reste vraiment ; ce que le client ne peut pas donner se retire avec son accord ;
 *  - une information donnée après la création prend la place de son « À compléter », sans rien refaire.
 */
import { describe, expect, it } from "vitest";

process.env.STUDIO_SYNA_AGENT = "1";

describe("le site se juge tel qu'il est", async () => {
  const { run } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { account, project } = await import("./conversation209-fixtures");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { getTool } = await import("@/lib/syna-agent/registry");
  const { loadProject, saveBrand } = await import("@/lib/projects");
  const { saveCompany } = await import("@/lib/syna-agent/activity");
  const J = await import("@/lib/syna-agent/journey");
  const B = await import("@/lib/syna-agent/custom-theme/brand");
  const S = await import("@/lib/syna-agent/custom-theme/theme");
  const SF = await import("@/lib/syna-agent/custom-theme/site-facts");
  const I = await import("@/lib/syna-agent/custom-theme/install");
  const { renderCustomTheme } = await import("@/lib/syna-agent/custom-theme/render");
  const { tenueSection } = await import("@/lib/syna-agent/custom-theme/tenue");
  const { deliveryBlocker } = await import("@/lib/syna-agent/site-checks");
  const F = await import("./tenue-fauteuil-fixtures");
  const { pieceEcrite } = await import("./pieces-ecrites");
  const fr = <R,>(fn: () => Promise<R> | R) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  const call = async (name: string, ctx: any, args: unknown): Promise<any> => fr(() => getTool(name)!.run(ctx, getTool(name)!.args.parse(args)));

  const MONTAGE = { sections: 3, relecture: { reprises: 0, refusees: 0, avis: "Relu." }, regards: { pages: [{ page: "Accueil" }] }, photosFailed: 1, photosLeft: 0, failedEdits: 2 };
  /** Un projet dont le site est créé, relu et regardé, à valider ; `sections` : ses pièces d'accueil, avec leurs textes. */
  async function client(sections: { uid: string; id: string; html: string; clientTexts?: boolean }[]) {
    const user = await account();
    const cid = threadFor(user, null), ctx: any = { user, conversationId: cid, runId: `run-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, projectId: null, attachment: () => null };
    const pid = project(user);
    run("UPDATE agent_conversations SET project_id=? WHERE id=?", pid, cid);
    ctx.projectId = pid;
    saveBrand(pid, F.FAUTEUIL_BRAND as any);
    S.saveCustomTheme(pid, { version: 1, family: "classique", style: "x", header: null, footer: null, search: null, tenue: { ...F.FAUTEUIL_TENUE, cadre: "droit" }, pages: [{ key: "home", label: "Accueil", sections: sections.map((s) => ({ clientTexts: true, ...s })) }] } as any);
    J.updateJourney(cid, (x) => {
      x.siteFirst = true;
      for (const n of [0, 1, 2, 3, 4, 5]) J.setStep(x, n, "done");
      J.setStep(x, 6, "review");
      x.site = { at: Date.now(), report: { pages: ["Accueil (1)"], concept: null, signe: null, aRevoir: [], montage: MONTAGE, controleImage: "", styleEnCoulisses: { famille: null, pourquoi: null }, pret: false, aCompleter: [], photosPagesLimitees: null } } as never;
    });
    return { user, cid, ctx, pid };
  }
  const html = (id: string, change: [string, string][] = []) => change.reduce((h, [a, b]) => { expect(h, `« ${a} » est dans la pièce`).toContain(a); return h.split(a).join(b); }, tenueSection(id)!.html);

  it("un passage recopié autrement trouve sa place ; écrit deux fois, il ne reste nulle part ; ambigu, il n'est pas deviné", () => {
    const h = "<h2>Tout ce qu’il faut&nbsp;savoir</h2><p>Pose ton écran.<br>Respire.</p><a>Voir</a><a>Voir</a><p>Le prix, le prix juste.</p>";
    const edit = (find: string, replace: string) => B.applyWrite(h, { edits: [{ find, replace }] });
    expect(edit("Tout ce qu'il faut savoir", "L'essentiel").html).toContain("<h2>L'essentiel</h2>");
    expect(edit("Pose ton écran.<br/>Respire.", "Assieds-toi.").html).toContain("<p>Assieds-toi.</p>");
    // Le même bouton deux fois, une seule demande : les deux changent ; deux demandes : l'une après l'autre.
    expect(edit("Voir", "Découvrir").html.match(/<a>Découvrir<\/a>/g)).toHaveLength(2);
    expect(B.applyWrite(h, { edits: [{ find: "Voir", replace: "Un" }, { find: "Voir", replace: "Deux" }] }).html).toContain("<a>Un</a><a>Deux</a>");
    // Au milieu d'une phrase, à deux endroits : rien n'est deviné, et c'est rendu pour être redemandé.
    expect(edit("prix", "tarif")).toMatchObject({ html: h, applied: 0, failed: 1, rates: [{ find: "prix", replace: "tarif" }] });
    expect(edit("Absent de la pièce", "x").failed).toBe(1);
    // Ce qui ajouterait du code est toujours refusé.
    expect(edit("Pose ton écran.<br>Respire.", "<script>x</script>").failed).toBe(1);
  });

  it("ce que le rédacteur a mal recopié lui est redemandé une seule fois, sur la pièce telle qu'elle est, et pour ces passages-là seulement", async () => {
    const c = await client([{ uid: "s0000000a", id: "tn-ouverture", html: tenueSection("tn-ouverture")!.html, clientTexts: false }]);
    J.updateJourney(c.cid, (x) => { delete x.siteFirst; });
    const demandes: string[] = [];
    B.customBrandDeps.plan = async () => ({ promesse: "x", voix: "x", menu: [], sections: [] });
    B.customBrandDeps.write = async (prompt) => {
      demandes.push(prompt);
      return demandes.length === 1
        ? { edits: [{ find: "Ce que la marque propose", replace: "Fauteuil en tissu" }, { find: "Le titre que le rédacteur a mal lu", replace: "Le soir tombe." }], links: [], photos: [] }
        : { edits: [{ find: "Le titre qui donne envie,<br>en quelques mots.", replace: "Le soir tombe." }], links: [], photos: [] };
    };
    try {
      const r: any = await fr(() => B.runCustomBrandJob({ job: { id: `job-reste-${Date.now()}` }, payload: { projectId: c.pid, capMicro: 5_000_000, conversationId: null, photos: false, newPhotos: false, pages: null, images: "sina", clientAssets: [], rewrite: false, consigne: null }, checkpoint: {}, progress: () => undefined, step: async (_k: string, fn: () => Promise<unknown>) => fn() } as any));
      expect(demandes).toHaveLength(2);
      expect(demandes[1]).toMatch(/Tes textes sont déjà posés dans cette section, sauf ceux-ci[\s\S]*« Le titre que le rédacteur a mal lu » → « Le soir tombe\. »/);
      expect(demandes[1]).toContain("Fauteuil en tissu"); // la pièce telle qu'elle est maintenant
      expect(r.failedEdits).toBe(0);
      expect(S.sectionHtml(S.loadCustomTheme(c.pid)!.pages[0].sections[0])).toContain("Le soir tombe.");
    } finally { delete B.customBrandDeps.plan; delete B.customBrandDeps.write; }
  });

  it("rien d'exemple ne part : la pièce jamais écrite, la consigne oubliée dans une pièce écrite, et la phrase d'un vieil exemple", async () => {
    const c = await client([
      { uid: "s0000000a", id: "tn-ouverture", html: tenueSection("tn-ouverture")!.html, clientTexts: false },
      { uid: "s0000000b", id: "tn-citation", html: tenueSection("tn-citation")!.html },
      { uid: "s0000000c", id: "tn-panier", html: tenueSection("tn-panier")!.html, clientTexts: false },
      // Un site créé avant le 22 décembre 2026, où une phrase d'une autre marque était restée ; et une pièce vraiment écrite.
      { uid: "s0000000d", id: "tn-404", html: tenueSection("tn-404")!.html.replace("n'est plus là.", "a trop infusé.") },
      { uid: "s0000000e", id: "tn-manifeste", html: pieceEcrite(tenueSection("tn-manifeste")!.html) },
    ]);
    const part = I.customThemeExport(c.pid).spec.customSections, vu = (uid: string) => part[`es-custom-${uid}`]?.liquid ?? null;
    const restes = B.textesDExemple(S.loadCustomTheme(c.pid)!, "Alcôve", vu);
    // Le panier n'a que des mots qui servent à tous : son produit d'exemple est remplacé par le vrai.
    expect(restes.map((x) => x.uid)).toEqual(["s0000000a", "s0000000b", "s0000000d"]);
    expect(restes[0].textes).toContain("Le titre qui donne envie, en quelques mots.");
    expect(restes[1].textes).toEqual(["Une phrase vraie de la marque, celle qu'on retient."]);
    expect(restes[2].textes).toEqual(["Cette page a trop infusé."]);
    expect(I.customThemeExport(c.pid).problems.filter((x) => x.level === "bloquant").map((x) => x.text).join("\n")).toMatch(/Accueil › .+ : (?:un texte|des textes) d'exemple y (?:est|sont) encore \(« /);
  });

  it("valider : ce n'est plus le compte rendu de la création qui décide, c'est le site ; un refus se dit à SINA, jamais au client", async () => {
    const c = await client([{ uid: "s0000000a", id: "tn-citation", html: tenueSection("tn-citation")!.html }]);
    // La création avait noté deux textes et une photo ratés : ce n'est plus ce compte-là qui décide, c'est le site.
    expect(deliveryBlocker(J.journeyOf(c.cid).site!.report as never)).toBeNull();
    const refus = await call("custom.choose", c.ctx, {});
    expect(refus, JSON.stringify(refus)).toMatchObject({ ok: false, internal: true });
    expect(refus.summary).toMatch(/page « Contact » absente/);
    expect(refus.hint).toMatch(/custom\.edit[\s\S]*custom\.structure[\s\S]*sansLesManques:true/);
    expect(J.journeyOf(c.cid).delivery).toBeUndefined();
  });

  it("ce qu'il donne après coup prend sa place tout seul, à l'écran comme dans le site qui part ; au milieu d'une phrase, rien n'est collé", async () => {
    const c = await client([{ uid: "s0000000a", id: "tn-questions", html: "<section class=\"tn tn-questions\"><details><summary>Comment est-il livré ?</summary><p>[À compléter : livraison]</p></details><details><summary>Et s'il ne va pas ?</summary><p>[À compléter : conditions de retour].</p></details><p>Livré en [À compléter : délai de livraison], chez toi.</p><p>[À compléter : dimensions]</p></section>" }]);
    const p = () => loadProject(c.pid), lu = () => renderCustomTheme(p(), S.loadCustomTheme(c.pid)!, { embed: true });
    expect(lu()).toMatch(/À compléter/);
    saveCompany(c.pid, { shipping: "Livraison à domicile en 3 semaines, 49 €", returns: "14 jours pour changer d'avis, retour à ta charge" } as never);
    const apres = SF.avecLesFaitsConnus(p(), S.loadCustomTheme(c.pid)!);
    expect(apres.poses).toBe(2);
    const h = S.sectionHtml(apres.t.pages[0].sections[0]);
    expect(h).toContain("<p>Livraison à domicile en 3 semaines, 49 €</p>");
    expect(h).toContain("<p>14 jours pour changer d'avis, retour à ta charge.</p>");
    expect(h).toContain("Livré en [À compléter : délai de livraison], chez toi.");
    expect(h).toContain("[À compléter : dimensions]");
    expect(lu()).toContain("Livraison à domicile en 3 semaines, 49 €");
    // Lue par SINA, la pièce a déjà le vrai fait ; et rien n'est récrit s'il n'y a rien de nouveau.
    const s = await call("custom.section", c.ctx, { uid: "s0000000a" });
    expect(JSON.stringify(s.data)).toContain("Livraison à domicile en 3 semaines, 49 €");
    expect(SF.avecLesFaitsConnus(p(), S.loadCustomTheme(c.pid)!).poses).toBe(0);
  });
});
