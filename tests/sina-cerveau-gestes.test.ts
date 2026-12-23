/**
 * CE QUE SINA SAIT FAIRE DE PLUS (22 décembre 2026) : améliorer un logo aimé, porter une demande d'image, corriger une
 * publication, chercher et lire sur Internet, regarder une image, dire un prix. Aucun appel réel, aucune dépense : les
 * fournisseurs sont remplacés, les règles d'argent et de vérité sont vérifiées par le code.
 */
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import { dit, fournisseur, geste, type Script } from "./sina-cerveau-fournisseur";

process.env.STUDIO_SYNA_AGENT = "1";

const uni = (c: string, w = 400, h = 300) => sharp({ create: { width: w, height: h, channels: 3, background: c } }).png().toBuffer();
const logo = (c = "#0B2545") => sharp({ create: { width: 800, height: 300, channels: 3, background: "#FFFFFF" } }).composite([{ input: { create: { width: 400, height: 120, channels: 3, background: c } }, left: 100, top: 90 }, { input: { create: { width: 120, height: 120, channels: 3, background: "#13A8E0" } }, left: 560, top: 90 }]).png().toBuffer();

describe("SINA — ses nouveaux gestes", async () => {
  const { all, json, one, run } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { setJsonSetting, setSetting } = await import("@/lib/settings");
  const { JobContext } = await import("@/lib/jobs");
  const { assetData, getAsset, saveAsset } = await import("@/lib/library");
  const { account, project } = await import("./conversation209-fixtures");
  const { threadFor } = await import("@/lib/syna-agent/thread");
  const { decidePending, runAgent, submitMessage, threadView } = await import("@/lib/syna-agent/loop");
  const { getRun } = await import("@/lib/syna-agent/store");
  const { allTools, getTool, toolVisible } = await import("@/lib/syna-agent/registry");
  const J = await import("@/lib/syna-agent/journey");
  const G = await import("@/lib/syna-agent/logo-graphistes");
  const T = await import("@/lib/syna-agent/logo-graphistes-tache");
  const A = await import("@/lib/syna-agent/logo-ameliore");
  const I = await import("@/lib/syna-agent/cerveau/images-demandees");
  const W = await import("@/lib/syna-agent/cerveau/gestes");
  const { CAHIERS, cahier } = await import("@/lib/syna-agent/cerveau/cahiers");
  const { MANDAT } = await import("@/lib/syna-agent/cerveau/mandat");
  const { enNatif, listeNative, nomDuRegistre, nomNatif, noticeDe, outilsDOffice, outilsOfferts, TOUS_LES_JOURS, trouverDesOutils } = await import("@/lib/syna-agent/cerveau/outils");
  const { MOTS, NOTICES } = await import("@/lib/syna-agent/cerveau/notices");
  const { remplacerModeration } = await import("@/lib/atelier/moderation");
  const fr = <T,>(fn: () => Promise<T> | T) => runWithLang({ ui: "fr", content: "fr" }, async () => fn());
  const natif = { inJourney: true, legacyMockups: false, natif: true };
  let n = 0;
  const depart = async () => { const user = await account(), pid = project(user) as string, cid = threadFor(user, pid); return { user, pid, cid, ctx: { user, projectId: pid, conversationId: cid, runId: `run-${++n}`, natif: true, attachment: () => null } as any }; };
  const faire = (nom: string, ctx: any, args: unknown) => fr(async () => getTool(nom)!.run(ctx, getTool(nom)!.args.parse(args)));
  const parler = (user: any, cid: string, texte: string, script: Script) => fr(async () => { const f = fournisseur(script), r = submitMessage(user, cid, { requestId: `gestes-${++n}`, text: texte }); await tourner(r.id, f); return { f, r: getRun(r.id)! }; });
  const tourner = async (id: string, f: ReturnType<typeof fournisseur>) => { for (let i = 0; i < 6; i++) { const r = getRun(id)!; if (r.status !== "queued" && !(r.status === "waiting_jobs" && i === 0)) return; await runAgent(id, r.job_id!, { natif: f.penser }); } };
  /** La tâche de fond, exécutée comme le ferait le worker, avec les faux fournisseurs. */
  const executer = async (jobId: string, fn: (c: any) => Promise<unknown>) => { run("UPDATE jobs SET status='running' WHERE id=?", jobId); const out = await fr(() => fn(new JobContext(one<any>("SELECT * FROM jobs WHERE id=?", jobId)))); run("UPDATE jobs SET status='done', result=? WHERE id=?", JSON.stringify(out), jobId); return out as any; };
  afterEach(() => { G.graphistesDeps.ai = undefined; delete I.imagesDemandeesDeps.creer; delete W.webDeps.page; delete W.webDeps.recherche; remplacerModeration(null); setSetting("sina.etapes_ouvertes", null); });

  // -------------------------------------------------------------------------------------------- ses outils et ses cahiers

  it("ses cahiers et son mandat ne citent que des outils qui existent, avec le nom qu'elle voit", () => {
    const connus = new Set(allTools().map((t) => t.name)), natifs = new Set(outilsOfferts({ ...natif }).map((t) => nomNatif(t.name)));
    for (const nom of CAHIERS) for (const o of [...cahier(nom).outils, ...(cahier(nom).aussi ?? [])]) expect(connus.has(o), `${nom} : ${o}`).toBe(true);
    // Chaque outil que cite un cahier vient avec lui, ou se demande par son nom : jamais cité sans moyen de l'avoir.
    for (const nom of CAHIERS) for (const [m] of cahier(nom).texte.matchAll(/\b[a-z]+\.[a-z_]+\b/g)) if (connus.has(m)) expect([...cahier(nom).outils, ...(cahier(nom).aussi ?? []), ...TOUS_LES_JOURS], `${nom} cite « ${m} »`).toContain(m);
    for (const [ou, texte] of [["mandat", MANDAT], ...CAHIERS.map((c) => [c, cahier(c).texte] as const)]) {
      // Tout « module.outil » cité existe…
      for (const [m] of texte.matchAll(/\b[a-z]+\.[a-z_]+\b/g)) if (!/^(www|exemple)\./.test(m)) expect(connus.has(m), `${ou} cite « ${m} »`).toBe(true);
      // … et une fois écrit avec les noms qu'elle voit, il n'en reste aucun avec un point.
      expect([...enNatif(texte).matchAll(/\b[a-z]+\.[a-z_]+\b/g)].map((m) => m[0]), ou).toEqual([]);
    }
    for (const t of allTools()) expect(nomDuRegistre(nomNatif(t.name)), t.name).toBe(t.name);
    expect(natifs.size).toBe(outilsOfferts({ ...natif }).length);
  });

  it("elle lit peu de règles : un mandat court, un seul cahier à la fois, et les anciennes façons n'existent plus pour elle", () => {
    // Avant : 24 468 signes de consigne générale, et de 43 000 à 62 000 signes relus à chaque message selon l'étape.
    expect(MANDAT.length).toBeLessThan(10_000);
    for (const nom of CAHIERS) expect(cahier(nom).texte.length, nom).toBeLessThan(3_600);
    const offerts = outilsOfferts({ ...natif }).map((t) => t.name);
    for (const ancien of ["theme.propose", "theme.choose", "custom.concepts", "site.mockups", "site.build", "tools.open"]) expect(offerts).not.toContain(ancien);
    setJsonSetting("sina.etapes_ouvertes", [9, 10, 11, 12, 13]);
    for (const nom of CAHIERS) {
      const d = outilsDOffice(nom, { ...natif }), liste = listeNative({ ...natif }, d), dejaLa = liste.filter((t) => !t.defer_loading);
      expect(dejaLa.length, nom).toBeLessThanOrEqual(28);
      // Tout compris : son mandat, les notices complètes de ses outils (arguments compris) et le cahier de l'étape.
      expect(JSON.stringify(dejaLa).length + MANDAT.length + cahier(nom).texte.length, nom).toBeLessThan(36_000);
    }
  });

  it("ses notices sont en français clair, sans l'ancienne façon de travailler", () => {
    setJsonSetting("sina.etapes_ouvertes", [9, 10, 11, 12, 13]);
    const offerts = outilsOfferts({ ...natif }), noms = new Set(offerts.map((t) => t.name));
    for (const n of [...Object.keys(NOTICES), ...Object.keys(MOTS)]) expect(noms.has(n), `${n} n'est plus offert`).toBe(true);
    for (const t of offerts) {
      const notice = noticeDe(t);
      // « Étape 6 PAYANTE. Annonce le prix et attends l'accord écrit » : la carte du Studio s'en charge.
      expect(notice, t.name).not.toMatch(/Étape \d|PAYANT|accord écrit|attends l.accord|custom\.(design|compose|build)|theme\./);
      // Un outil cité dans une notice existe pour elle.
      for (const [m] of notice.matchAll(/\b[a-z]+\.[a-z_]+\b/g)) if (allTools().some((x) => x.name === m)) expect(noms.has(m), `${t.name} cite « ${m} »`).toBe(true);
    }
  });

  it("elle trouve un outil avec des mots de tous les jours, et n'en invente pas quand il n'y en a pas", () => {
    setJsonSetting("sina.etapes_ouvertes", [9, 10, 11, 12, 13]);
    const trouve = (q: string) => trouverDesOutils(q, { ...natif }).map((t) => t.name);
    for (const [q, attendu] of [["changer le prix d'un produit", "catalogue.update"], ["répondre à un avis google", "google.avis"], ["le calendrier de mes publications", "calendar.plan"], ["ranger mes fichiers", "files.tidy"], ["faire une vidéo", "atelier.video"], ["supprimer une page du site", "custom.structure"], ["écrire un article", "blog.write"], ["combien j'ai de ventes", "studio.performance"], ["remettre comme avant", "custom.undo"], ["ajouter un produit", "catalogue.create"], ["remise de noël", "shop.offers"], ["augmenter tous mes prix de 10 %", "studio.apply"], ["gallery_plan", "gallery.plan"]] as const) expect(trouve(q), q).toContain(attendu);
    for (const q of ["xyzzy", "recette de cuisine"]) expect(trouve(q), q).toEqual([]);
  });

  // -------------------------------------------------------------------------------------------- « le 3 et le 6, mais améliore-les »

  /** Un projet avec douze esquisses montrées, comme après la vraie recherche. */
  async function avecEsquisses() {
    const d = await depart(), who = { userId: d.user.id, projectId: d.pid };
    const esquisses = await Promise.all(Array.from({ length: 12 }, async (_v, i) => ({ numero: i + 1, assetId: (await saveAsset({ ...who, data: await logo(`#0B${(20 + i * 5).toString(16).padStart(2, "0")}45`), name: `esquisse-${i + 1}.png`, mime: "image/png", role: "logo-esquisse", origin: "generated", status: "ready" })).id, modele: "gpt-image-2.6-flare", piste: `piste ${i + 1}`, tour: 1, recherche: 1, requestId: null })));
    J.updateJourney(d.cid, (x) => {
      J.setStep(x, 0, "done"); J.setStep(x, 1, "doing");
      x.graphistes = { nom: "Lueur", metier: { metier: "des bougies coulées à la main", court: "les bougies", piste: "lumière" }, max: 4, esquisses, refusees: 0, planches: [], recherches: 1, notes: [], at: Date.now(), finalisationsAccordees: G.devisDesFinalisations(4).maxMicro } as never;
    });
    return d;
  }
  const envois: { texte: string; jointe: Buffer }[] = [];
  const graphistes = (note = 9) => ({
    metier: async () => { throw new Error("non"); }, planche: async () => { throw new Error("non"); }, relireEsquisses: async () => { throw new Error("non"); }, rediger: async () => ({ idee_centrale: "x", texte: "Transforme cette esquisse en véritable logo contemporain pour Lueur, des bougies coulées à la main. Fais évoluer l'idée vers une identité plus aboutie. style vectoriel, fond blanc uni, pas de maquette, pas d'ombre, pas d'effet 3D, pas de texture réaliste, pas de dégradé excessif" }),
    finaliser: async (jointe: Buffer, texte: string) => { envois.push({ texte, jointe }); return { png: await logo("#7A3E12"), recu: null }; },
    relireLogo: async () => ({ nomLu: "Lueur", ideeConservee: true, arche: false, phrase: "", phraseDitLeMetier: false, note, pourquoi: note < 8 ? "le trait tremble" : "" }),
  }) as unknown as import("@/lib/syna-agent/logo-graphistes").GraphistesAi;

  it("« j'aime le 3 et le 6, mais améliore-les » : l'idée part avec ses mots, rien d'autre ; deux nouveaux numéros, les anciens gardés", async () => {
    const { user, pid, cid } = await avecEsquisses();
    envois.length = 0; G.graphistesDeps.ai = () => graphistes();
    const g = geste("logo_ameliorer", { esquisses: [6, 3], demande: "j'aime bien le logo 3 et 6 mais améliore-les", mot_au_client: "Je garde l'idée de ton 3 et de ton 6, et je les pousse plus loin." });
    const { r } = await parler(user, cid, "J'aime bien le logo 3 et 6 mais améliore-les", [[g]]);
    expect(r.status).toBe("waiting_confirmation");
    const p = threadView(user, cid).run!.pending!;
    expect(p.preview).toMatch(/Améliorer les logos 6 et 3 en gardant leurs idées\.\nCoût probable : environ/);
    const f = fournisseur([[dit("Je les pousse plus loin. Pendant ce temps : ton fournisseur de cire est français ?")], [dit("Le 13 est plus net que ton 3, et le 14 garde toute la chaleur du 6. Je prendrais le 14.")]]);
    await fr(async () => {
      const x = decidePending(user, cid, { pendingId: p.id, approve: true });
      await runAgent(x.id, getRun(x.id)!.job_id!, { natif: f.penser });
      const job = one<{ id: string }>("SELECT id FROM jobs WHERE project_id=? AND type=? ORDER BY created_at DESC LIMIT 1", pid, T.LOGO_GRAPHISTES_JOB)!;
      const out = await executer(job.id, T.runLogoGraphistesJob as never);
      expect(out.ameliores).toEqual([{ de: 3, numero: 13, noteDuRelecteur: "9/10" }, { de: 6, numero: 14, noteDuRelecteur: "9/10" }]);
      expect(out.notice).toBe("Le 3 amélioré porte le numéro 13. Le 6 amélioré porte le numéro 14.");
      await runAgent(x.id, getRun(x.id)!.job_id!, { natif: f.penser });
    });
    // Ce qui est envoyé : l'idée à garder, ses mots, le nom ; aucun style de notre cru.
    expect(envois[0].texte).toBe("Garde l'idée de ce logo et améliore-le. Le client dit : « j'aime bien le logo 3 et 6 mais améliore-les ». Le nom « Lueur » reste écrit exactement pareil. style vectoriel, fond blanc uni, pas de maquette, pas d'ombre, pas d'effet 3D, pas de texture réaliste, pas de dégradé excessif");
    const e = J.journeyOf(cid).graphistes!;
    expect(envois[0].jointe.equals(assetData(getAsset(e.esquisses[2].assetId)!))).toBe(true);
    expect(e.esquisses.map((x) => x.numero)).toEqual(Array.from({ length: 14 }, (_v, i) => i + 1));
    expect(e.esquisses.slice(12).map((x) => x.amelioreDe)).toEqual([3, 6]);
    // Elle les voit avant d'en parler (la planche numérotée, puis les logos finis), et le client aussi.
    expect(f.appels[1].messages.at(-1)!.content).toEqual(expect.arrayContaining([expect.objectContaining({ type: "image" })]));
    expect(threadView(user, cid).journey!.esquisses!.list.find((x) => x.numero === 13)).toMatchObject({ amelioreDe: 3 });
  });

  it("un logo amélioré est déjà fini : le choisir ne le refait pas et ne se repaie pas ; le poser sur une planche est gratuit", async () => {
    const { user, pid, cid, ctx } = await avecEsquisses();
    G.graphistesDeps.ai = () => graphistes();
    await fr(() => A.ameliorerLesLogos(graphistes(), { userId: user.id, projectId: pid }, cid, { numeros: [3], demande: "plus épais", versions: 2 }));
    expect(J.journeyOf(cid).graphistes!.logos!.map((l) => [l.numero, l.ok, l.ameliore])).toEqual([[13, true, true], [14, true, true]]);
    envois.length = 0;
    const c = await faire("logo.choisir", ctx, { esquisses: [13, 5] }) as any;
    expect(c.ok).toBe(true);
    await executer(c.jobs[0], T.runLogoGraphistesJob as never);
    // Seul le 5 est fini maintenant ; le 13 l'était.
    expect(envois).toHaveLength(1);
    expect((await getTool("logo.autre")!.estimate!(ctx, { esquisse: 13 })).maxMicro).toBe(0);
    expect((await getTool("logo.autre")!.estimate!(ctx, { esquisse: 7 })).maxMicro).toBeGreaterThan(0);
    // Une autre phrase sous le nom, elle, demande un nouveau dessin.
    J.updateJourney(cid, (x) => { x.graphistes!.phrases = { "13": { aucune: true } } as never; });
    expect((await getTool("logo.autre")!.estimate!(ctx, { esquisse: 13 })).maxMicro).toBeGreaterThan(0);
  });

  it("un logo que l'amélioration abîme n'est jamais montré : celui d'avant est gardé, et c'est dit", async () => {
    const { user, pid, cid } = await avecEsquisses();
    const out = await fr(() => A.ameliorerLesLogos(graphistes(4), { userId: user.id, projectId: pid }, cid, { numeros: [2], demande: "plus rond", versions: 1 }));
    expect(out.logos).toBe(0);
    expect(out.notice).toMatch(/^Le 2 : je n'ai pas réussi à l'améliorer sans l'abîmer/);
    expect(J.journeyOf(cid).graphistes!.esquisses).toHaveLength(12);
  });

  // -------------------------------------------------------------------------------------------- le messager des images

  it("une demande d'image part telle quelle avec l'image dont il parle ; l'original est gardé, elle la regarde, il la voit", async () => {
    const { user, pid, cid } = await avecEsquisses();
    remplacerModeration(async () => ({ results: [{ flagged: false, categories: {} }] }));
    const envoi: any[] = []; I.imagesDemandeesDeps.creer = (async (_c: unknown, x: any) => { envoi.push(x); return uni("#C08040", 512, 640); }) as never;
    const { r } = await parler(user, cid, "Prends le logo 6 et mets-le sur un sac en papier", [[geste("images_demander", { images: ["logo 6"], demande: "Prends le logo 6 et mets-le sur un sac en papier", mot_au_client: "Je le pose sur un sac, pour que tu te rendes compte." })]]);
    expect(r.status).toBe("waiting_confirmation");
    const p = threadView(user, cid).run!.pending!;
    expect(p.preview).toContain("L'original est gardé.");
    const f = fournisseur([[dit("Il tient très bien sur le papier.")]]);
    await fr(async () => {
      const x = decidePending(user, cid, { pendingId: p.id, approve: true });
      await runAgent(x.id, getRun(x.id)!.job_id!, { natif: f.penser });
      await executer(one<{ id: string }>("SELECT id FROM jobs WHERE project_id=? AND type='syna.image'", pid)!.id, I.runSinaImageJob as never);
      await runAgent(x.id, getRun(x.id)!.job_id!, { natif: f.penser });
    });
    expect(envoi[0]).toMatchObject({ demande: "Prends le logo 6 et mets-le sur un sac en papier", images: [{ nom: "L'esquisse 6 (son logo n'est pas encore fini)" }] });
    const nouvelle = one<any>("SELECT * FROM assets WHERE project_id=? AND role='creation'", pid);
    expect(nouvelle.source_asset_id).toBe(J.journeyOf(cid).graphistes!.esquisses[5].assetId);
    expect(getAsset(nouvelle.source_asset_id)!.deleted_at).toBeFalsy();
    expect(JSON.stringify(f.appels[0].messages.at(-1))).toContain("est-ce bien ça");
    const ecran = threadView(user, cid).messages.findLast((m: any) => m.role === "tool" && m.content.tool === "images.demander") as any;
    expect(ecran.content.data.images[0].href).toContain(nouvelle.id);
  });

  it("jamais une personne sans accord, jamais une demande refusée par la vérification : rien n'est proposé ni payé", async () => {
    const { ctx } = await avecEsquisses();
    remplacerModeration(async () => ({ results: [{ flagged: false, categories: {} }] }));
    const devis = (a: unknown) => fr(async () => getTool("images.demander")!.estimate!(ctx, getTool("images.demander")!.args.parse(a) as never));
    await expect(devis({ demande: "Une femme souriante qui tient ma bougie" })).rejects.toThrow(/jamais de personne/i);
    await expect(devis({ images: ["logo 99"], demande: "Mets-le en bleu" })).rejects.toThrow(/n'existe pas encore/);
    await expect(devis({ images: ["site"], demande: "Change le haut" })).rejects.toThrow();
    expect((await devis({ demande: "Une bougie allumée sur une table en bois" })).maxMicro).toBeGreaterThan(0);
    remplacerModeration(async () => null);
    await expect(devis({ demande: "Une bougie allumée" })).rejects.toThrow();
    expect(I.formatDe(1080, 1350)).toBe("4:5");
    expect(I.formatDe(1000, 1000)).toBe("1:1");
    expect(I.formatDe(1920, 1080)).toBe("16:9");
  });

  // -------------------------------------------------------------------------------------------- Internet, regarder, dire un prix

  it("elle cherche sur Internet pendant la conversation et cite ce qu'elle a lu ; sans rien trouver, elle le sait", async () => {
    const { user, cid } = await depart(), demandes: any[] = [];
    W.webDeps.recherche = (async (c: any, q: string) => { demandes.push([c, q]); return demandes.length === 1 ? { findings: [{ url: "https://exemple.fr/prix", title: "Prix des bougies", excerpt: "Une bougie artisanale se vend entre 18 et 34 euros en 2026.", category: "sector" }], searches: 1, rejected: [] } : { findings: [], searches: 1, rejected: [] }; }) as never;
    const { f } = await parler(user, cid, "Mes bougies à 24 €, c'est trop cher ?", [[geste("web_chercher", { question: "Quel est le prix d'une bougie artisanale en France en 2026 ?" })], [dit("Non : une bougie artisanale se vend entre 18 et 34 €, tu es au milieu.")], ]);
    expect(f.dernier()).toContain("Une bougie artisanale se vend entre 18 et 34 euros en 2026.");
    expect(f.dernier()).toContain("https://exemple.fr/prix");
    // Bornée, et comptée à une seule clé par question : la même question ne se paie pas deux fois dans la même demande.
    expect(demandes[0][0]).toMatchObject({ maxSearches: 2, sortieMax: 4000, reprisesMax: 1, pays: "FR" });
    expect(demandes[0][0].usageKey).toMatch(/^syna:[^:]+:web:[0-9a-f]{16}$/);
    const b = await parler(user, cid, "Et à Oulan-Bator ?", [[geste("web_chercher", { question: "Prix d'une bougie artisanale à Oulan-Bator ?" })], [dit("Je n'ai rien trouvé de sûr là-dessus.")]]);
    expect(b.f.dernier()).toContain("n'a rien rendu de sûr");
  });

  it("à l'écran, ses recherches se disent en une ligne avec leurs pages ; ses lectures du projet et ses outils restent en coulisses", async () => {
    const { user, cid } = await depart();
    W.webDeps.recherche = (async () => ({ findings: [{ url: "https://exemple.fr/prix", title: "Prix des bougies", excerpt: "Entre 18 et 34 euros.", category: "sector" }], searches: 1, rejected: [] })) as never;
    await parler(user, cid, "Mes bougies à 24 €, c'est trop cher ?", [
      [geste("cahier_ouvrir", { etape: "communication" }), geste("outils_chercher", { mots: "changer le prix d'un produit" }), geste("fichiers_lister", {}), geste("web_chercher", { question: "Quel est le prix d'une bougie artisanale en France en 2026 ?" })],
      [geste("fiche_noter", { notes: [{ genre: "fait", sujet: "prix des bougies", value: "Mes bougies à 24 €" }] })], [dit("Tu es au milieu des prix.")]]);
    const lignes = (threadView(user, cid).messages as any[]).filter((m) => m.role === "tool" && !m.content.internal).map((m) => m.content);
    expect(lignes.map((c) => c.tool)).toEqual(["web.chercher", "start.note"]);
    expect(lignes[0]).toMatchObject({ discret: true, summary: "J'ai cherché : « Quel est le prix d'une bougie artisanale en France en 2026 ? »", pages: [{ titre: "Prix des bougies", url: "https://exemple.fr/prix" }] });
    // Rien du passage lu ni de ses arguments ne part à l'écran en plus.
    expect(JSON.stringify(lignes[0])).not.toContain("Entre 18 et 34 euros");
  });

  it("pendant qu'il attend, il voit ce qu'elle fait, en quelques mots", async () => {
    const { ceQuElleFait } = await import("@/lib/syna-agent/cerveau/ecran");
    const { user, cid } = await depart(), r = submitMessage(user, cid, { requestId: `gestes-${++n}`, text: "Mes bougies à 24 €, c'est trop cher ?" });
    expect((threadView(user, cid).run as any).fait).toBe("SINA réfléchit…");
    const apres = (tool: string) => ceQuElleFait([{ role: "assistant", runId: r.id, content: { natif: true, actions: [{ tool }] } }], r.id);
    expect([apres("web.chercher"), apres("images.regarder"), apres("posts.corriger"), apres("start.note"), apres("cahier.ouvrir")]).toEqual(["SINA cherche sur Internet…", "SINA regarde de près…", "SINA retravaille le texte…", "SINA note ce que tu viens de dire…", "SINA réfléchit…"]);
  });

  it("la recherche d'une question coûte au plus une petite part, jamais le prix d'une étude", async () => {
    const { webSearchMaxMicro } = await import("@/lib/ai/web-search");
    const { EUR } = await import("@/lib/billing");
    setJsonSetting("ai.prices", { ...(await import("@/lib/settings")).getJsonSetting<object>("ai.prices", {}), "anthropic:web_search": { unit: "call", perCall: 0.01, source: "essai", checkedAt: Date.now() } });
    try {
      const question = webSearchMaxMicro("anthropic", "claude-sonnet-5-5", 700, W.RECHERCHES_D_UNE_QUESTION, { sortie: W.SORTIE_D_UNE_QUESTION, reprises: 1 }), etude = webSearchMaxMicro("anthropic", "claude-sonnet-5-5", 700);
      expect(question).toBeLessThan(0.4 * EUR);
      expect(question).toBeLessThan(etude / 3);
    } finally { setSetting("ai.prices", null); }
  });

  it("elle ouvre une page et va droit au passage ; une page fermée ou illisible n'est jamais racontée", async () => {
    const { ctx } = await depart();
    const long = `<html><head><title>Conditions de livraison</title></head><body><p>${"Bienvenue dans notre boutique. ".repeat(300)}</p><p>La livraison est offerte dès 60 euros d'achat en France.</p><p>${"Merci de votre visite. ".repeat(300)}</p></body></html>`;
    W.webDeps.page = async (u) => ({ url: u, status: u.includes("absent") ? 404 : 200, type: "text/html", body: Buffer.from(long) });
    const r = await faire("web.lire", ctx, { url: "exemple.fr/livraison", cherche: "livraison offerte euros" }) as any;
    expect(r.ok).toBe(true);
    expect(r.summary).toBe("Page lue : Conditions de livraison");
    expect(r.data).toContain("La livraison est offerte dès 60 euros");
    expect(r.data.length).toBeLessThan(5_800);
    expect((await faire("web.lire", ctx, { url: "https://exemple.fr/absent" }) as any)).toMatchObject({ ok: false, hint: expect.stringContaining("Ne parle pas de son contenu") });
    expect((await faire("web.lire", ctx, { url: "https://www.reddit.com/r/bougies" }) as any)).toMatchObject({ ok: false, hint: expect.stringContaining("capture d'écran") });
    // Sans mot à chercher, une longue page se lit depuis son début ; une courte, en entier.
    expect(W.passages("a ".repeat(4000), undefined)).toMatchObject({ entier: false });
    expect(W.passages("Tout petit.", "rien")).toEqual({ texte: "Tout petit.", entier: true });
  });

  it("elle regarde ce qu'elle veut de près, sans payer ; une image écartée par le client ne lui est jamais remontrée", async () => {
    const { user, pid, cid } = await avecEsquisses();
    const { f } = await parler(user, cid, "Le 4 et le 9, tu en penses quoi ?", [[geste("images_regarder", { images: ["esquisse 4", "esquisse 9", "planche B"] })], [dit("Le 4 est plus franc.")]]);
    const res = (f.appels[1].messages.at(-1)!.content as any[])[0].content;
    expect(res.filter((b: any) => b.type === "image")).toHaveLength(2);
    expect(res[0].text).toContain("cette planche n'est pas montrée au client");
    const id = J.journeyOf(cid).graphistes!.esquisses[3].assetId;
    run("INSERT INTO syna_visual_choices(project_id,asset_id,choice,reason,digest,version,updated_at) VALUES(?,?,'exclude','','x',1,?)", pid, id, Date.now());
    const ctx = { user, projectId: pid, conversationId: cid, runId: "r", natif: true, attachment: () => null } as any;
    expect((await faire("images.regarder", ctx, { images: ["esquisse 4"] }) as any)).toMatchObject({ ok: false, summary: expect.stringContaining("ne plus se servir de cette image") });
    expect((await faire("images.regarder", ctx, { images: ["la photo de mamie"] }) as any).summary).toContain("ne désigne aucune image");
  });

  it("elle dit un prix sans rien lancer, en part de son budget, jamais en euros", async () => {
    const { ctx } = await avecEsquisses();
    const avant = one<{ n: number }>("SELECT COUNT(*) n FROM jobs")!.n;
    const r = await faire("prix.demander", ctx, { outil: "logo_ameliorer", arguments: { esquisses: [3], demande: "plus épais" } }) as any;
    expect(r.summary).toMatch(/^Améliorer le logo 3 en gardant son idée : environ .*% de ton budget IA du mois\. Rien n'est lancé\.$/);
    expect(r.summary).not.toMatch(/€|euro/);
    expect(one<{ n: number }>("SELECT COUNT(*) n FROM jobs")!.n).toBe(avant);
    expect((await faire("prix.demander", ctx, { outil: "logo_ameliorer", arguments: {} }) as any)).toMatchObject({ ok: false, internal: true });
    expect((await faire("prix.demander", ctx, { outil: "fiche_noter" }) as any).summary).toBe("C'est gratuit.");
  });

  // -------------------------------------------------------------------------------------------- corriger une publication

  const groupe = (o: object = {}) => ({ angleId: "marque", subject: "conseil", title: "Ta bougie : trois gestes simples", points: ["Coupe la mèche avant chaque soir", "Laisse fondre toute la surface"], cta: "À garder pour ce soir", caption: "Le soir tombe, la cire devient liquide jusqu'au bord et la pièce change de couleur. Trois gestes suffisent pour que ta bougie dure.", hashtags: ["#bougie"], visual: "Photographie d'ambiance vue de trois quarts : une table en bois près d'une fenêtre, lumière dorée du soir, la partie gauche reste calme pour le titre.", look: "Plan rapproché, tons chauds et dorés.", product: null, ...o });
  async function avecPlan() {
    const d = await depart();
    setJsonSetting("sina.etapes_ouvertes", [9]);
    J.updateJourney(d.cid, (x) => {
      x.outside = false; for (const k of [0, 1, 2, 3]) J.setStep(x, k, "done"); J.setStep(x, 4, "skipped"); x.sansAngle = { at: 1, mots: "sans" } as never;
      x.posts = { round: 1, judged: "juges", overall: "", notes: [], at: 1, nonRelu: [2], groups: [groupe(), groupe({ subject: "coulisses", title: "Dans l'atelier : la coulée du matin", doubt: "Le titre ne dit pas ce qui est vendu." }), groupe({ subject: "question", title: "Vanille ou cèdre : ton camp ?" })] } as never;
    });
    return d;
  }

  it("un doute du relecteur ne revient plus au client : elle réécrit la phrase elle-même, gratuitement, et le Studio vérifie", async () => {
    const { user, cid } = await avecPlan();
    const { f } = await parler(user, cid, "Montre-moi mes publications.", [
      [geste("cahier_ouvrir", { etape: "communication" })],
      [geste("posts_corriger", { groupe: 2, titre: "Dans l'atelier : une bougie coulée à la main", garder: true }), geste("posts_corriger", { groupe: 3, garder: true })],
      [dit("Tes trois publications sont prêtes.")],
    ]);
    // Elle avait sous les yeux le plan entier, doute compris.
    expect(f.lu(0)).toContain("Doute du relecteur : Le titre ne dit pas ce qui est vendu.");
    const p = J.journeyOf(cid).posts!;
    expect(p.groups[1].title).toBe("Dans l'atelier : une bougie coulée à la main");
    expect(p.groups.some((g) => g.doubt)).toBe(false);
    expect(p.nonRelu).toBeUndefined();
    expect(J.journeyOf(cid).steps[9]?.status).toBe("review");
    expect(all("SELECT 1 FROM jobs WHERE type='syna.posts.plan' AND user_id=?", user.id)).toHaveLength(0);
  });

  it("une correction qui ment, qui donne un ordre ou qui répète un sujet n'est pas enregistrée", async () => {
    const { ctx, cid } = await avecPlan(), avant = JSON.stringify(J.journeyOf(cid).posts);
    const r = await faire("posts.corriger", ctx, { groupe: 1, appel: "Achète ta bougie maintenant", texte: "Notre bougie est certifiée biologique et brûle deux fois plus longtemps que toutes les autres du marché, garanti à vie. Commande vite !" }) as any;
    expect(r).toMatchObject({ ok: false, internal: true });
    expect(r.summary).toMatch(/ordre au lecteur/);
    expect(JSON.stringify(J.journeyOf(cid).posts)).toBe(avant);
    expect((await faire("posts.corriger", ctx, { groupe: 1 }) as any).ok).toBe(false);
    // Corriger sans dire « garder » laisse le doute ouvert : elle doit y répondre.
    const d = await faire("posts.corriger", ctx, { groupe: 2, points: ["Une coulée le matin, quand l'air est frais"] }) as any;
    expect(d.hint).toContain("Le titre ne dit pas ce qui est vendu.");
    expect(J.journeyOf(cid).posts!.groups[1].doubt).toBe("Le titre ne dit pas ce qui est vendu.");
  });

  it("ses publications avant son site : possible dès que sa marque est finie (essai réel de Havane)", async () => {
    const { ctx, cid } = await avecPlan();
    J.updateJourney(cid, (x) => { delete x.posts; });
    const r = await faire("posts.plan", ctx, {}) as any;
    expect(r.ok, r.summary).toBe(true);
    expect(r.jobs).toHaveLength(1);
    // L'ancien cerveau garde son ordre.
    expect((await faire("posts.plan", { ...ctx, natif: false }, {}) as any).summary).toMatch(/Le site doit être validé/);
    // Sa marque n'est pas finie : elle dit ce qui manque, au lieu de dire non.
    J.updateJourney(cid, (x) => { J.setStep(x, 3, "doing"); });
    expect((await faire("posts.plan", ctx, {}) as any)).toMatchObject({ ok: false, hint: expect.stringContaining("mène-le jusque-là") });
    // Fermée par le propriétaire, l'étape reste fermée : le cahier le lui dit.
    setJsonSetting("sina.etapes_ouvertes", []);
    expect(toolVisible("posts.plan", { ...natif })).toBe(false);
    expect(W.texteDuCahier("communication", cid, ctx.projectId)).toMatch(/Pas encore ouvert dans le Studio pour lui : .*posts_plan/);
  });
  void json;
});
