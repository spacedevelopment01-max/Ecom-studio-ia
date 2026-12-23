/**
 * UNE SEULE IMAGE DE SA PLANCHE EN VRAI (23 décembre 2026). « Refais la grande image, plus lumineuse » annonçait le prix d'une image, puis
 * refaisait la planche entière : quatorze images payées, toutes différentes. Seules les images nommées se refont maintenant, avec ses mots,
 * relues en sachant ce qu'il veut ; la planche se réassemble sans rien coûter. Vraie tâche du Studio, fournisseurs imités, aucun appel.
 */
import fs from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (["anthropic", "openai"].includes(p) ? "cle-de-test-1234567890abcdef" : null) }));
process.env.STUDIO_SYNA_AGENT = "1";
const { fausseIA, fr, logoFini, photoUnie } = await import("./parcours-client"), { route } = await import("./sina-routes-fixtures"), { account, project } = await import("./conversation209-fixtures");
await (await import("./tarif-logo-fixture")).tarifDuModeleDesLogos();
const { saveAsset } = await import("@/lib/library"), { loadProject, saveBrand } = await import("@/lib/projects"), { threadFor } = await import("@/lib/syna-agent/thread"), J = await import("@/lib/syna-agent/journey"), { getTool } = await import("@/lib/syna-agent/registry");
const Ta = await import("@/lib/syna-agent/planche-en-vrai-tache"), P = await import("@/lib/syna-agent/planche-en-vrai"), I = await import("@/lib/syna-agent/tools/identity"), { getJob, JobContext, completeJob } = await import("@/lib/jobs"), { withTrace } = await import("@/lib/ai/trace"), { runForUser } = await import("@/lib/ai/access"), { run } = await import("@/lib/db"), { handlers } = await import("../worker/handlers");
type Etat = import("@/lib/syna-agent/planche-en-vrai").EtatPlancheEnVrai;

let c: { user: any; pid: string; cid: string }, ia: Awaited<ReturnType<typeof fausseIA>>;
const outil = () => ({ user: c.user, conversationId: c.cid, runId: `une-image-${Math.random().toString(36).slice(2)}`, projectId: c.pid, attachment: () => null }) as never;
const geste = (args: object) => fr(() => getTool("brand.finish")!.run(outil(), args as never)) as Promise<{ ok: boolean; summary: string; jobs?: string[] }>, devis = (args: object) => fr(() => getTool("brand.finish")!.estimate!(outil(), args as never)) as Promise<{ probableMicro: number; maxMicro: number; label: string }>;
/** La tâche, lancée comme le fait le travailleur ; rend ce que SINA en lit, et ce que les fournisseurs ont fait. */
async function faire(args: object) {
  const r = await geste(args); expect(r.ok, r.summary).toBe(true);
  const id = r.jobs![0]; run("UPDATE jobs SET status='running' WHERE id=?", id); ia.journal.length = 0;
  const job = getJob(id)!, res = await fr(() => runForUser(c.user.id, () => withTrace({ jobId: id, projectId: c.pid }, (() => handlers[job.type](new JobContext(job))) as never), "normal", c.pid)) as Record<string, any>;
  await fr(() => completeJob(id, res)); return { res, fait: [...ia.journal], payload: JSON.parse(job.payload) };
}
const etat = (): Etat => J.journeyOf(c.cid).plancheEnVrai!, ids = (e: Etat) => Object.fromEntries(e.elements.map((x) => [x.element, x.id]));

beforeAll(async () => {
  ia = await fausseIA("Alcôve");
  const user = await account(), pid = project(user) as string, cid = threadFor(user, pid); c = { user, pid, cid };
  const ranger = async (data: Buffer, name: string, role: string) => (await saveAsset({ projectId: pid, userId: user.id, data, name, mime: "image/png", role, origin: "generated", status: "ready" })).id;
  const demo = await ranger(fs.readFileSync("assets/planche-de-marque/disposition.png"), "planche.png", "brand-board"), logo = await ranger(await logoFini("Alcôve", 0), "logo.png", "logo"), r = route("A") as any;
  saveBrand(pid, { name: "Alcôve", nameStatus: "validated", alternatives: [], tagline: "", positioning: "", audience: "", personality: [], tone: { voice: "", do: [], dont: [] }, palette: r.palette, fonts: { heading: "playfair_display_n4", body: "work_sans_n4" }, logo: { concept: "", status: "validated", assetId: logo } } as never);
  J.updateJourney(cid, (x) => {
    x.siteFirst = true; J.setStep(x, 0, "done"); J.setStep(x, 1, "done");
    x.identities = { list: [{ ...r, name: "Alcôve", board: { ...r.board, images: { logo: { id: logo, w: 1200, h: 700 } }, planche: { image: { id: demo, w: 1536, h: 2304 }, logo, domaine: "alcove.fr", statut: "disponible", annee: 2026, essais: 1, at: 1 } } }], round: 1, at: 1 } as never;
    x.identityChoice = { key: "A", mix: {}, edits: {}, at: 1 } as never;
  });
}, 60_000);
afterAll(() => ia.remettre());

describe("une image de sa planche, refaite seule", () => {
  it("avant sa planche en haute définition : c'est dit, rien n'est lancé", async () => {
    await expect(devis({ redo: ["hero"] })).rejects.toThrow(/pas encore faite en haute définition/);
    expect(await geste({ redo: ["hero"] })).toMatchObject({ ok: false });
  });

  it("sa planche se fait en entier, puis « la grande image, plus lumineuse » ne refait qu'elle, avec ses mots, au prix d'elle seule", async () => {
    const tout = await devis({}); await faire({});
    const avant = etat(), planche = avant.planche!.id; expect(avant.elements).toHaveLength(14); expect(avant.elements.every((x) => x.id)).toBe(true);
    const envoyes: string[] = [], demandes: string[] = [], vraies = Ta.plancheEnVraiDeps.ai!("x");
    Ta.plancheEnVraiDeps.ai = () => ({ ...vraies, refaire: async (d, k) => { envoyes.push(d.texte); return vraies.refaire(d, k); }, relire: async (i, d, k) => { demandes.push(d); return vraies.relire(i, d, k); } });
    const q = await devis({ redo: ["hero"], guidance: "plus lumineuse, comme un matin d'été." });
    expect(q.label).toBe("« Ouverture du site » et « Bandeau de la planche » à refaire sur ta planche ; le reste ne bouge pas");
    expect(q.probableMicro).toBeLessThan(tout.probableMicro / 5); expect(q.probableMicro).toBeGreaterThan(80_000);
    const { res, fait } = await faire({ redo: ["hero"], guidance: "plus lumineuse, comme un matin d'été." });
    expect(fait).toEqual(["en vrai:ouverture-site", "en vrai:ouverture-planche", "en vrai:juge"]);
    expect(res).toMatchObject({ refaites: ["ouverture-site", "ouverture-planche"], ratees: [], issues: [] });
    const apres = etat(), a = ids(avant), b = ids(apres);
    expect(Object.keys(a).filter((k) => a[k] !== b[k]).sort()).toEqual(["ouverture-planche", "ouverture-site"]);
    // Le reste de sa marque ne bouge pas : ses logos, ses couleurs ; la planche entière est réassemblée avec les nouvelles.
    expect(apres.logos).toEqual(avant.logos); expect(apres.palette).toEqual(avant.palette); expect(apres.planche!.id).not.toBe(planche);
    for (const t of envoyes) { expect(t).toContain(P.REGLE_APERCU); expect(t).toContain("Le client demande un changement sur cette image, avec ses mots : « plus lumineuse, comme un matin d'été »."); }
    expect(demandes[0]).toMatch(/Le client a demandé un changement sur ces cases, avec ses mots : « plus lumineuse, comme un matin d'été »\. Il est voulu/);
    Ta.plancheEnVraiDeps.ai = () => vraies;
  }, 120_000);

  it("une image nommée ; refusée deux fois, celle d'avant reste et c'est dit ; un nom inconnu : les siennes sont données", async () => {
    const vraies = Ta.plancheEnVraiDeps.ai!("x"), avant = etat();
    Ta.plancheEnVraiDeps.ai = () => ({ ...vraies, relire: async (i, d, k) => { const r = await vraies.relire(i, d, k); return { images: r.images.map((x) => ({ ...x, identique: false, note: 4, pourquoi: "Le changement n'y est pas." })) }; } });
    const { res, fait } = await faire({ redo: ["reference-3"], guidance: "sans la plante" });
    expect(fait).toEqual(["en vrai:reference-3", "en vrai:juge", "en vrai:reference-3", "en vrai:juge"]);
    expect(ids(etat())).toEqual(ids(avant)); expect(res).toMatchObject({ refaites: [], ratees: ["reference-3"] });
    expect(res.issues.join(" ")).toMatch(/« Image de référence 3 » : je n'ai pas réussi le changement, même en la refaisant ; ta planche garde l'image d'avant/);
    Ta.plancheEnVraiDeps.ai = () => vraies;
    await faire({ redo: ["reference-3"], guidance: "sans la plante" }); expect(etat().issues.join(" ")).not.toMatch(/je n'ai pas réussi le changement/); expect(ids(etat())["reference-3"]).not.toBe(ids(avant)["reference-3"]);
    await expect(devis({ redo: ["signs"] })).rejects.toThrow(/Rien de ce nom sur sa planche\. Ses images : ouverture-site \(Ouverture du site/);
  }, 120_000);

  it("ses photos arrivent : le produit imaginé qu'il fait changer devient le sien ; « tous mes produits » ne refait qu'eux", async () => {
    await saveAsset({ projectId: c.pid, userId: c.user.id, data: await photoUnie("#7A4B2E", 1200, 1200), name: "fauteuil.jpg", mime: "image/jpeg", role: "original", origin: "upload", status: "ready", meta: { verification: { etat: "acceptee" } } } as never);
    expect(etat().elements.find((x) => x.element === "produit-2")!.ambiance).toBe(true);
    const n = I.produitsEnVraiARefaire(J.journeyOf(c.cid), c.pid); expect(n).toBe(3);
    await faire({ redo: ["produit-2"], guidance: "de face" });
    expect(etat().elements.find((x) => x.element === "produit-2")!.ambiance).toBeUndefined(); expect(etat().elements.find((x) => x.element === "produit-1")!.ambiance).toBe(true);
    // Les deux qui restent, d'un geste : la précision « ses produits » était effacée à la lecture de la tâche, et toute la planche se refaisait (23 décembre 2026).
    const avant = etat(), { fait } = await faire({ redo: ["produits"] }), a = ids(avant), b = ids(etat());
    expect(fait).toEqual(["en vrai:produit-1", "en vrai:produit-3", "en vrai:juge"]);
    expect(Object.keys(a).filter((k) => a[k] !== b[k]).sort()).toEqual(["produit-1", "produit-3"]); expect(I.produitsEnVraiARefaire(J.journeyOf(c.cid), c.pid)).toBe(0);
  }, 60_000);
});

describe("dans la conversation", () => {
  it("« refais la grande image, plus lumineuse » : une carte à son prix, son oui, et seules les images refaites sont montrées, à elle et à lui", async () => {
    const { decidePending, submitMessage, threadView } = await import("@/lib/syna-agent/loop"), { travailler } = await import("./parcours-client"), { dit, fournisseur, geste } = await import("./sina-cerveau-fournisseur");
    const vue = () => fr(() => threadView(c.user, c.cid)) as Promise<any>, avant = etat();
    let f = fournisseur([[dit("Je la refais dans une lumière plus claire."), geste("brand_finish", { redo: ["hero"], guidance: "plus lumineuse", mot_au_client: "Une lumière plus claire lui ira bien. Le reste de ta planche ne bouge pas." })]]);
    await fr(() => submitMessage(c.user, c.cid, { requestId: "une-image-1", text: "Refais la grande image de ma planche, plus lumineuse" })); await travailler(f.penser);
    const v = await vue(), carte = v.pending ?? v.run?.pending; expect(JSON.stringify(carte)).toMatch(/« Ouverture du site » et « Bandeau de la planche » à refaire sur ta planche ; le reste ne bouge pas/);
    ia.journal.length = 0; f = fournisseur([[dit("Voilà ta grande image, bien plus claire. C'est ce que tu voulais ?")]]);
    await fr(() => decidePending(c.user, c.cid, { pendingId: carte.id, approve: true })); await travailler(f.penser);
    expect(ia.journal).toEqual(["en vrai:ouverture-site", "en vrai:ouverture-planche", "en vrai:juge"]);
    // Ce que SINA reçoit : ce qui a changé, à regarder d'abord ; jamais « marque finie » ni un nom de case.
    const recu = JSON.stringify(f.appels.at(-1)!.messages.at(-1)); expect(recu).toMatch(/Regarde-les avant d'en parler, à côté de ce qu'il a demandé \(« plus lumineuse »\)/); expect(recu).toMatch(/Rien d'autre n'a changé/); expect(recu).toMatch(/"type":"image"/); expect(recu).not.toMatch(/finished/);
    // Ce que lui voit : les deux images refaites, avec leur nom.
    const montre = (await vue()).messages.filter((m: any) => m.role === "tool" && m.content?.tool === "brand.finish" && m.content?.data?.images).at(-1).content;
    expect(montre.summary).toBe("2 images de ta planche sont refaites ; le reste n'a pas bougé."); expect(montre.data.images.map((x: any) => x.label)).toEqual(["Ouverture du site", "Bandeau de la planche"]);
    expect(Object.keys(ids(avant)).filter((k) => ids(avant)[k] !== ids(etat())[k]).sort()).toEqual(["ouverture-planche", "ouverture-site"]);
  }, 120_000);
});

describe("ce que le client demande n'est jamais une faute", () => {
  const inv = { case: "reference-1", logo: false, logoVu: null, textes: ["Le soir venu"], produit: false, personne: false, comprehensible: true, description: "" } as never, bon = { case: "reference-1", identique: true, textesLus: ["Le soir venu"], logoPresent: false, personne: false, logoFonceSurFondSombre: false, produitFidele: null, texteCoupe: false, note: 9, pourquoi: "", inventes: [], aussiSurLApercu: [] } as any;
  const raisons = (v: object, changement?: string) => P.raisonsDuRefusEnVrai({ ...bon, ...v }, { inventaire: inv, personnes: false, photo: false, element: "reference-1", ...(changement ? { changement } : {}) });
  it("un texte qu'il fait changer remplace celui de l'aperçu ; sans rapport avec sa demande, un texte abîmé reste refusé", () => {
    expect(raisons({ textesLus: ["Bonsoir"] })).toHaveLength(1);
    expect(raisons({ textesLus: ["Bonsoir"] }, "écris « Bonsoir » à la place du texte")).toEqual([]);
    expect(raisons({ textesLus: ["Bonsoir"] }, "une lumière plus chaude").join(" ")).toMatch(/lettre pour lettre/);
    expect(raisons({ logoPresent: true }, "ajoute mon logo sur le coussin")).toEqual([]); expect(raisons({ logoPresent: true }, "plus sombre").join(" ")).toMatch(/un logo a été ajouté/);
    expect(raisons({ identique: false }, "plus sombre")).toEqual(["le changement demandé par le client n'y est pas, ou autre chose a bougé"]); expect(raisons({ personne: true }, "avec quelqu'un assis").join(" ")).toMatch(/une personne est visible sans l'accord/);
  });
});

describe("les prix annoncés de la marque", () => {
  it("refaire une planche s'annonce au prix d'une planche ; une liste vide ne se lit plus « toutes les images »", async () => {
    const { devisDesPlanchesDeMarque } = await import("@/lib/syna-agent/planche-de-marque-tache"), j = J.journeyOf(c.cid);
    expect(I.devisDesImages(j, ["A"], ["planche"]).probableMicro).toBe(devisDesPlanchesDeMarque(1).probableMicro);
    expect(I.devisDesImages(j, ["A"], ["planche", "hero"]).probableMicro!).toBe(devisDesPlanchesDeMarque(1).probableMicro + I.devisDesImages(j, ["A"], ["hero"]).probableMicro!);
  });
  it("un petit travail de la marque va au bout de sa reprise sans redemander un accord : un logo amélioré, une image de la planche", async () => {
    const { callCostBoundMicro } = await import("@/lib/ai/llm"), { SEUIL_DE_L_ANNONCE } = await import("@/lib/ai/trace"), G = await import("@/lib/syna-agent/logo-graphistes");
    // Un logo, au plus cher des prix mesurés (0,061 €) : refusé une fois, donc deux images et une relecture payées, puis la place entière de la seconde relecture.
    const v = G.devisDUnAppel("logo"), logo = 61_000, place = callCostBoundMicro(v.modele.provider, v.modele.model, 5_900, v.jetons.max, v.modele.effort, true)!;
    for (const n of [1, 2, 3]) expect(n * (2 * logo + v.probable) + place, `${n} logo(s)`).toBeLessThanOrEqual(SEUIL_DE_L_ANNONCE * G.devisDesAmeliorations(n).probableMicro);
    // Une image de la planche, de la plus chère à la moins chère : refaite, relue, refaite, puis la place de sa seconde relecture.
    const m = Ta.modeleDe("relecture");
    for (const e of ["emballage", "publication-1x1", "ouverture-planche"] as const) {
      const image = Ta.prixOrdinaire(e), relecture = callCostBoundMicro(m.provider, m.model, 7_300, Ta.jetonsDeLaRelecture(1), m.effort, true)!, lue = 35_000;
      expect(2 * image + lue + relecture, e).toBeLessThanOrEqual(SEUIL_DE_L_ANNONCE * Ta.devisDesImagesEnVrai([e]).probableMicro);
    }
    expect(Ta.jetonsDeLaRelecture(1)).toBeLessThan(Ta.APPELS_EN_VRAI.relecture.max); expect(Ta.jetonsDeLaRelecture(6)).toBe(Ta.APPELS_EN_VRAI.relecture.max);
  });
  it("répondre à un avis s'annonce au prix d'une réponse, pas du pire cas", async () => {
    const q = await fr(() => getTool("google.avis")!.estimate!(outil(), { auteur: "Léa", texte: "Merci", note: 5, signature: "L'équipe" } as never)) as { probableMicro: number; maxMicro: number };
    expect(q.probableMicro).toBeLessThan(40_000); expect(q.maxMicro).toBeGreaterThan(q.probableMicro); expect(loadProject(c.pid).brand?.name).toBe("Alcôve");
  });
});
