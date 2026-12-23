/**
 * UNE ÉTAPE FINIE NE RECULE JAMAIS (23 décembre 2026). Trouvé en rejouant à l'écran « Refais la grande image de ma planche » chez un client
 * dont le site attendait sa validation : la marque, validée de nouveau après cette image, remettait ses angles « à faire ». SINA les aurait
 * reproposés (payants), et son site ne pouvait plus être validé : « Relis la version actuelle du site… », sans rien à relire. Même faute à la
 * fiche de départ et à l'activité. Aucun appel d'IA.
 */
import { describe, expect, it } from "vitest";

process.env.STUDIO_SYNA_AGENT = "1";

describe("une étape déjà faite ne recule jamais", async () => {
  const { id, json, now, one, run } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { account, project } = await import("./conversation209-fixtures");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { getTool } = await import("@/lib/syna-agent/registry");
  const { finishSiteJourney, recordDelivery } = await import("@/lib/syna-agent/site-delivery");
  const J = await import("@/lib/syna-agent/journey");
  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  const call = async (name: string, ctx: any, args: unknown) => {
    ctx.projectId = one<{ project_id: string | null }>("SELECT project_id FROM agent_conversations WHERE id=?", ctx.conversationId)?.project_id ?? null;
    return fr(() => getTool(name)!.run(ctx, getTool(name)!.args.parse(args)));
  };
  const etats = (cid: string) => { const j = J.journeyOf(cid); return [0, 1, 2, 3, 4, 5, 6].map((n) => j.steps[n]?.status).join(" "); };
  const rapport = { pages: ["home"], montage: { sections: 12, relecture: { reprises: 0 }, regards: { pages: ["home"] } }, concept: null, signe: null, aRevoir: [], aCompleter: [], pret: true, photosPagesLimitees: null };

  /** Un client dont tout est fait, et dont le site attend sa validation. */
  async function siteAValider() {
    const user = await account(), pid = project(user) as string, cid = id();
    const j = J.emptyJourney();
    j.siteFirst = true;
    for (let n = 0; n < 6; n++) J.setStep(j, n, "done");
    J.setStep(j, 6, "review");
    j.angleChoice = { id: "a1", ids: ["a1"], at: 1 } as never;
    j.brandKit = { at: now(), items: [], pageIds: [], notes: [] } as never;
    j.site = { at: now(), comparaison: false, report: rapport } as never;
    run("INSERT INTO agent_conversations(id,user_id,project_id,state_json,created_at,updated_at) VALUES(?,?,?,?,?,?)", cid, user.id, pid, JSON.stringify({ synaAgent: 1, parcours: j }), now(), now());
    return { user, pid, cid, ctx: { user, conversationId: cid, runId: "r", projectId: pid, attachment: () => null } as any };
  }

  it("sa marque validée de nouveau, après une image refaite : ses angles et son site gardent leur place, et son site se valide", async () => {
    const { user, pid, cid, ctx } = await siteAValider();
    // Une image de sa planche vient d'être refaite : la marque attend de nouveau son avis.
    J.updateJourney(cid, (j) => J.setStep(j, 3, "review"));
    // Tant qu'il n'a rien dit, c'est cette étape-là qui se dit, jamais « relis ton site ».
    await fr(() => expect(() => finishSiteJourney(J.journeyOf(cid), { at: now(), versionId: "v", sorted: 0 } as never)).toThrow(/« Image de marque complète », à lui montrer et à valider avec lui/));
    const r = await call("brand.kit_validate", ctx, {});
    expect(r).toMatchObject({ ok: true });
    expect(r.summary).toBe("Ta marque est validée, avec ce qui vient de changer. Le reste n'a pas bougé.");
    expect(etats(cid)).toBe("done done done done done done review");
    expect(J.currentStep(J.journeyOf(cid))).toBe(6);
    expect(() => recordDelivery(cid, pid, user.id, "version-1", "run-1")).not.toThrow();
    expect(J.journeyOf(cid).delivery).toBeTruthy();
    // Livré, il change encore une image : rien de ce qui est fait ne redevient « à faire ».
    J.updateJourney(cid, (j) => J.setStep(j, 3, "review"));
    await call("brand.kit_validate", ctx, {});
    expect(etats(cid)).toBe("done done done done done done done");
  });

  it("une image refaite ne lance aucune alerte « site à vérifier » ; un vrai changement de logo, si", async () => {
    const { noteImpact, checks } = await import("@/lib/syna-agent/impact");
    const { pid, cid, ctx } = await siteAValider(), comptes = { marque: 1, angles: 3, offre: 1, site: 5, publications: 0, publicites: 0, videos: 0, calendrier: 0, fichiers: 9 };
    // Son site existe : c'est lui qui recevrait l'alerte.
    run("INSERT INTO theme_versions(id,project_id,number,spec,author,created_at) VALUES(?,?,1,'{}','ai',?)", `tv-${cid}`, pid, now());
    run("UPDATE projects SET current_theme_version_id=? WHERE id=?", `tv-${cid}`, pid);
    const memes = await call("brand.kit_validate", ctx, {});
    expect(memes.data).toEqual({ memeMarque: true });
    expect(noteImpact(pid, cid, "brand.kit_validate", memes)).toBe("");
    expect(noteImpact(pid, cid, "activity.validate", { ok: true, summary: "", changes: [{ module: "activité", object: "", summary: "", verified: true }] })).toBe("");
    expect(checks(pid, comptes)).toEqual([]);
    // Un nouveau logo a remis sa marque à finir : là, son site se relit.
    J.updateJourney(cid, (j) => J.setStep(j, 3, "review"));
    const change = await call("brand.kit_validate", ctx, {});
    expect(change.data).toBeUndefined();
    expect(noteImpact(pid, cid, "brand.kit_validate", change)).toMatch(/^À contrôler si pertinent/);
    expect(checks(pid, comptes).map((x) => x.zone)).toContain("site");
  });

  it("la première fois, la validation ouvre bien l'étape suivante", async () => {
    const { cid, ctx } = await siteAValider();
    J.updateJourney(cid, (j) => { J.setStep(j, 3, "review"); for (const n of [4, 5, 6]) J.setStep(j, n, "todo"); j.angleChoice = undefined; });
    expect((await call("brand.kit_validate", ctx, {})).summary).toBe("Ta marque est validée. Prochaine étape : les angles.");
    expect(etats(cid)).toBe("done done done done todo todo todo");
  });

  it("sa fiche de départ et son activité validées une seconde fois : sa marque et son site ne repartent pas de zéro", async () => {
    const user = await account(), cid = threadFor(user, null), ctx: any = { user, conversationId: cid, runId: `run-${Date.now()}`, projectId: null, attachment: () => null };
    await call("start.answer", ctx, { answers: [
      { field: "business", value: "products" }, { field: "offer", value: "Des tabourets en chêne faits à la main." }, { field: "existing", value: "Rien." }, { field: "audience", value: "Des gens qui cuisinent." },
      { field: "image", value: "Solide." }, { field: "setup", value: "un seul modèle" }, { field: "market", value: "En ligne, France." }, { field: "price", value: "140 €" }, { field: "difference", value: "Il se répare." },
      { field: "taste", status: "none" }, { field: "photos", value: "Pas encore." }, { field: "language", value: "Français seulement" }, { field: "contact", status: "later" }, { field: "platform", value: "shopify" },
    ] });
    const { avecLesFaitsDemandes } = await import("./faits-fixtures");
    expect((await avecLesFaitsDemandes(ctx, () => call("start.confirm", ctx, {}))).summary).toMatch(/Prochaine étape : tes identités de marque\.$/);
    J.updateJourney(cid, (j) => { for (const n of [1, 2, 3, 4]) J.setStep(j, n, "done"); J.setStep(j, 5, "doing"); J.setStep(j, 6, "review"); j.angleChoice = { id: "a1", ids: ["a1"], at: 1 } as never; j.angles = { list: [{ id: "a1", title: "Un tabouret qui se répare", goal: "", why: "", message: "", story: "", show: "", organicExample: "", cta: "", audience: "", motivation: "", emotion: "", proofsToConfirm: [], arguments: [], sources: [] }], recommendedId: "a1", recommendation: "", sourceCount: 0, at: 1 } as never; });
    const encore = await avecLesFaitsDemandes(ctx, () => call("start.confirm", ctx, {}));
    expect(encore).toMatchObject({ ok: true });
    expect(encore.summary).toMatch(/Ce qui est déjà fait garde sa place\.$/);
    expect(etats(cid)).toBe("done done done done done doing review");
    // Son activité, validée après un produit de plus : son site garde sa place.
    await call("activity.company", ctx, { fields: { legalName: "Atelier Tabouret", email: "bonjour@tabouret.test", address: "4 rue du Bois, 25000 Besançon", shipping: "Colissimo, 9 €", returns: "14 jours", mediateur: "CM2C, 49 rue de Ponthieu, 75008 Paris, cm2c.net" }, later: ["phone", "siret"] });
    await call("catalogue.create", ctx, { title: "Tabouret en chêne", price: 140 });
    const validee = await call("activity.validate", ctx, {});
    expect(validee, validee.summary).toMatchObject({ ok: true });
    expect(validee.summary).toBe("Ton activité est validée, avec ce qui vient de changer. Ton site garde sa place.");
    expect(etats(cid)).toBe("done done done done done done review");
  });

  it("un parcours d'avant, dont l'angle choisi était reparti « à faire », se lit comme il est vraiment", async () => {
    const { cid } = await siteAValider();
    const st = json<any>(one<{ state_json: string }>("SELECT state_json FROM agent_conversations WHERE id=?", cid)!.state_json, {});
    st.parcours.steps[4] = { status: "todo", at: 2 };
    run("UPDATE agent_conversations SET state_json=? WHERE id=?", JSON.stringify(st), cid);
    expect(etats(cid)).toBe("done done done done done done review");
    // Des angles qu'il redemande, eux, sont bien « en cours » : seul « à faire » se corrige.
    J.updateJourney(cid, (j) => J.setStep(j, 4, "doing"));
    expect(J.journeyOf(cid).steps[4].status).toBe("doing");
  });
});
