/**
 * LES IMAGES D'ESSAI DES PRODUITS SANS PHOTO (30 novembre 2026, studio d'essai SEULEMENT ; décision du propriétaire pour
 * les essais : « pour l'instant c'est du test donc oui il faut inventer les produits pas le choix »). Sans aucun appel :
 *  1. au studio d'essai, avec ses deux réglages, avant les photos de la suite : une image par produit sans photo, d'après
 *     sa fiche (forme, mesures, matière, seulement ses teintes), par le modèle des photos du site, relue contre la fiche par
 *     le relecteur le plus fort, refaite une fois si elle est refusée ; la reprise est comptée au client ;
 *  2. jamais rangée comme une photo du client (rôle à part) ; elle remplace « Ta photo ici » sur la carte du produit et dans
 *     ses mises en scène ; un vrai projet, sans les deux réglages, ne la crée ni ne la voit jamais, même si elle existe en
 *     base ;
 *  3. son coût entre dans le devis de la suite (probable avec une reprise sur quatre, non mesurée ; maximum, reprises
 *     comprises) ; le devis de la suite de Havane, poste par poste ;
 *  4. la suite reprend une tâche des dessins plus ancienne, à six écrans de téléphone, sans rien refaire : seul le premier
 *     écran est gardé (le code n'en a jamais reçu qu'un).
 */
import fs from "node:fs";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chargerHavane, compteurPrudent } from "./havane-plan-fixtures";

vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (["anthropic", "openai"].includes(p) ? "cle-de-test-1234567890abcdef" : null) }));
/** Les photos : le photographe imité sur place (rien n'est envoyé) ; chaque demande est notée, avec sa charge. */
const images = vi.hoisted(() => ({ photos: [] as { prompt: string; roles: string[]; aspect: string; studio: boolean }[], dessins: 0 }));
vi.mock("@/lib/ai/media-providers", async (orig) => {
  const m = await orig<typeof import("@/lib/ai/media-providers")>();
  const png = () => sharp({ create: { width: 64, height: 64, channels: 3, background: { r: 230, g: 220, b: 200 } } }).png().toBuffer();
  return {
    ...m,
    aiSitePageMockup: async () => { images.dessins++; return png(); },
    aiSitePhoto: async (_ctx: unknown, input: { prompt: string; references: { role: string }[]; aspect: string }) => {
      const { chargeDuStudio } = await import("@/lib/ai/trace");
      images.photos.push({ prompt: input.prompt, roles: input.references.map((r) => r.role), aspect: input.aspect, studio: chargeDuStudio() });
      return png();
    },
  };
});
process.env.STUDIO_SYNA_AGENT = "1";

const ESSAIS = /Havane|Braise|Bécane|Becane|Vasco|Écume|Racine|Nadia|Mouture|Poppy|Aplomb|Lunex/i;
const REGLAGES = { STUDIO_ESSAI_PLAFOND_EUROS: "3", STUDIO_ESSAI_PRODUITS_DESSINES: "1" };
const avant: Record<string, string | undefined> = {};
const allumer = () => { for (const [k, v] of Object.entries(REGLAGES)) process.env[k] = v; };
beforeEach(() => { for (const k of Object.keys(REGLAGES)) avant[k] = process.env[k]; for (const k of Object.keys(REGLAGES)) delete process.env[k]; });
afterEach(() => { for (const [k, v] of Object.entries(avant)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } });

/** Trois produits sans photo, avec leur fiche (inventés pour le test, jamais un client d'essai). */
const PRODUITS = [
  { titre: "Sac de ville", photo: false, mesure: "38 x 30 cm", teintes: "naturel, noir", matiere: "cuir" },
  { titre: "Porte-cartes", photo: false, mesure: "11 x 9 cm", teintes: null, matiere: "cuir" },
  { titre: "Ceinture large", photo: false, mesure: null, teintes: "cognac", matiere: null },
];
/** Un plan de page avec les cartes des produits (« Ta photo ici » à la place de chaque photo). */
const planDesCartes = (noms: readonly string[] = PRODUITS.map((x) => x.titre)) => ({
  idee: "Une page sobre.",
  sections: [
    { nom: "Ouverture", pourquoi: "x", disposition: "Grande photo pleine, titre dessus.", fond: "photo", textes: ["Le titre", "Voir"], photo: "Une rue calme en fin de journée.", produit: null, format: "paysage" as const },
    { nom: "Les pièces", pourquoi: "x", disposition: "Trois cartes côte à côte. Chaque carte : un cadre vide « Ta photo ici », le nom, le prix.", fond: "clair", textes: ["Les pièces", ...noms.flatMap((n) => ["Ta photo ici", n, "[À compléter : prix exact]"])], photo: null, produit: null, format: null },
    { nom: "L'atelier", pourquoi: "x", disposition: "Deux colonnes, photo à gauche.", fond: "crème", textes: ["L'atelier"], photo: "Un établi en bois.", produit: null, format: "portrait" as const },
  ],
  morceaux: [[1], [2], [3]],
});

describe("les images d'essai : la méthode et le devis (sans appel)", async () => {
  const J = await import("@/lib/syna-agent/dessin/job");
  const M = await import("@/lib/syna-agent/dessin/methode");
  const R = await import("@/lib/syna-agent/reprises-comptees");

  it("la demande suit la fiche et rien d'autre (forme, mesures, matière, seulement ses teintes), sans personne ni texte ; la relecture compare à la fiche ; aucun nom de client d'essai", () => {
    const d = M.demandeImageDEssai(PRODUITS[0]);
    expect(d).toContain("« Sac de ville »");
    expect(d).toContain("mesures : 38 x 30 cm");
    expect(d).toContain("matière : cuir");
    expect(d).toContain("teintes permises : naturel, noir, et aucune autre couleur sur le produit");
    expect(d).toMatch(/ses proportions suivent exactement ses mesures/);
    expect(d).toMatch(/UN seul exemplaire, entier/);
    expect(d).toMatch(/Aucune personne, aucun visage, aucune main\. Aucun texte/);
    // Sans teinte donnée : la couleur naturelle de sa matière, jamais une couleur inventée.
    expect(M.demandeImageDEssai(PRODUITS[1])).toContain("aucune teinte donnée : la couleur naturelle de sa matière, une seule, sans motif");
    expect(M.demandeRelectureImageDEssai(PRODUITS[0])).toContain(`FICHE DU PRODUIT : ${M.ficheDuProduit(PRODUITS[0])}`);
    for (const r of ["forme", "mesure", "matiere", "teinte", "entier", "exemplaire", "texte", "personne"]) expect(M.RELECTURE_IMAGE_D_ESSAI_SYSTEM).toContain(`- ${r} :`);
    for (const t of [M.RELECTURE_IMAGE_D_ESSAI_SYSTEM, d, M.demandeImageDEssaiCorrigee(d, { defauts: [{ regle: "teinte", detail: "Le sac est rouge." }], avis: "x" })]) expect(t).not.toMatch(ESSAIS);
    // Refusée : refaite en entier, avec au début ce qu'il faut corriger, puis la même demande.
    expect(M.demandeImageDEssaiCorrigee(d, { defauts: [{ regle: "teinte", detail: "Le sac est rouge." }], avis: "x" })).toBe(`CETTE IMAGE EST REFAITE EN ENTIER (le premier essai, refusé, n'est pas joint). Défauts du premier essai, à ne pas refaire : Le sac est rouge.\n${d}`);
    expect(M.ROLE_IMAGE_D_ESSAI).toBe("produit-essai");
  });

  it("le plan donné au code perd ses cadres « Ta photo ici » seulement si chaque produit sans photo a son image d'essai ; la demande de code le dit, seulement alors", () => {
    const plan = planDesCartes(), tous = PRODUITS.map((x) => x.titre);
    const avec = M.planAvecImagesDEssai(plan, tous, tous);
    expect(avec.sections[1].textes).toEqual(["Les pièces", "Sac de ville", "[À compléter : prix exact]", "Porte-cartes", "[À compléter : prix exact]", "Ceinture large", "[À compléter : prix exact]"]);
    expect(avec.sections[1].disposition).not.toContain("Ta photo ici");
    // Une image manque : le cadre reste partout (il tient la place de celui qui n'en a pas).
    expect(M.planAvecImagesDEssai(plan, tous, tous.slice(0, 2))).toBe(plan);
    expect(M.planAvecImagesDEssai(plan, [], [])).toBe(plan);
    const id = { marque: "Marque", couleurs: "x", polices: "y", menu: ["A"], liensPied: ["B"] }, o = { photos: [], logo: "l.png", logoClair: "lc.png", liens: "x" };
    expect(M.demandeCode(avec, id, { ...o, imagesDEssai: tous })).toContain("IMAGES D'ESSAI (studio d'essai) : « Sac de ville », « Porte-cartes », « Ceinture large » n'ont pas de vraie photo mais une IMAGE D'ESSAI listée plus bas : elle va sur la carte ou le bloc de ce produit, avec son nom et son prix exacts, à la place du cadre « Ta photo ici » (même là où le dessin montre ce cadre), et nulle part ailleurs.");
    expect(M.demandeCode(plan, id, o)).not.toContain("IMAGE D'ESSAI");
  });

  it("le devis de la suite compte les images d'essai : probable avec une reprise sur quatre (non mesurée), maximum avec chaque image refaite et relue ; aucune pour un vrai projet", () => {
    expect(R.TAUX_DES_REPRISES.imageDEssai).toMatchObject({ taux: 0.25, mesure: false });
    expect(R.TAUX_DES_REPRISES.imageDEssai.source).toMatch(/non mesuré/);
    const c = J.DESSIN_COUTS, une = { probable: c.image.probable + c.relecture.probable, max: J.imageMaxMicro() + c.relecture.max };
    expect(J.imagesDEssaiQuote(0)).toEqual({ probableMicro: 0, maxMicro: 0 });
    expect(J.imagesDEssaiQuote(3)).toEqual({ probableMicro: Math.ceil(3 * une.probable + 0.25 * une.probable), maxMicro: Math.ceil(3 * une.max + 3 * une.max) });
    const sans = J.suiteQuote(J.PHOTOS_ACCUEIL), avec = J.suiteQuote(J.PHOTOS_ACCUEIL, 3), e = J.imagesDEssaiQuote(3);
    expect(avec.probableMicro).toBe(sans.probableMicro! + e.probableMicro);
    expect(avec.maxMicro).toBe(sans.maxMicro + e.maxMicro);
    expect(avec.label).toMatch(/image d'essai/);
    expect(sans.label).not.toMatch(/essai/);
    for (const q of [sans, avec]) expect(q.label).not.toMatch(/€|maquette|au plus|plafond/i);
    expect(J.quoteDeLaPhase("suite", 8, 3)).toEqual(avec);
    expect(J.quoteDeLaPhase(undefined, 8, 3).probableMicro).toBe(J.dessinsQuote().probableMicro! + avec.probableMicro!);
    // Un vrai projet (sans les deux réglages) : aucun produit d'essai, quelle que soit sa fiche.
    expect(J.produitsDEssai(PRODUITS, false)).toEqual([]);
    expect(J.produitsDEssai(PRODUITS)).toEqual([]);
    expect(J.produitsDEssai([...PRODUITS, { titre: "Avec photo", photo: true }], true).map((x) => x.titre)).toEqual(PRODUITS.map((x) => x.titre));
  });

  it("la suite reprend une tâche des dessins plus ancienne à six écrans de téléphone en gardant le seul premier écran ; les deux dessins d'avant le 29 novembre restent", () => {
    const cp = (n: string[]) => Object.fromEntries(["plan", "juge", "dessin:1-haut", "dessin:2-milieu", "dessin:3-bas", ...n.flatMap((x) => [`dessin:${x}`, `relecture:${x}`, `dessin:${x}:reprise`])].map((k) => [k, "x"]));
    expect(J.ecransDeLaSuite(cp(["tel-1", "tel-2", "tel-3", "tel-4", "tel-5", "tel-6"]))).toEqual(["tel-1"]);
    expect(J.ecransDeLaSuite(cp(["tel-1"]))).toEqual(["tel-1"]);
    expect(J.ecransDeLaSuite(cp(["4-tel-haut", "5-tel-bas"]))).toEqual(["4-tel-haut", "5-tel-bas"]);
    expect(fs.readFileSync("src/lib/syna-agent/dessin/job.ts", "utf8")).toContain('const aDessiner = a.phase === "suite" ? [...DESSINS_ORDINATEUR, ...ecransDeLaSuite(ctx.checkpoint)].map((nom) => ({ nom })) : consignes;');
  });
});

describe("les images d'essai dans la suite des dessins (sans appel)", async () => {
  const llm = await import("@/lib/ai/llm");
  const tr = await import("@/lib/ai/trace");
  const J = await import("@/lib/syna-agent/dessin/job");
  const M = await import("@/lib/syna-agent/dessin/methode");
  const T = await import("@/lib/syna-agent/dessin/tools");
  const { saveAsset, getAsset } = await import("@/lib/library");
  const { listProducts } = await import("@/lib/products/catalog");
  const { loadProject } = await import("@/lib/projects");
  const { run, id, now, one, all } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const billing = await import("@/lib/billing");
  const fr = <R,>(fn: () => Promise<R>) => runWithLang({ ui: "fr", content: "fr" } as never, fn);
  /** Les trois produits nommés sur la fiche du client d'essai (aucun dans son catalogue, aucun avec une photo). */
  const NOMS = ["Sac cabas", "Portefeuille", "Ceinture"];

  /** Un projet du studio d'essai : la fiche d'un client d'essai (trois produits nommés, sans photo), son logo. */
  async function projet() {
    const t = await chargerHavane({ enrichir: true });
    const png = await sharp({ create: { width: 120, height: 120, channels: 4, background: { r: 13, g: 59, b: 46, alpha: 1 } } }).png().toBuffer();
    const logo = await saveAsset({ projectId: t.pid, userId: t.user.id, data: png, name: "logo.png", mime: "image/png", role: "logo", origin: "upload" } as never);
    const brand = { ...JSON.parse(one<{ brand_json: string }>("SELECT brand_json FROM projects WHERE id = ?", t.pid)!.brand_json), logo: { status: "provided", assetId: logo.id } };
    run("UPDATE projects SET brand_json = ? WHERE id = ?", JSON.stringify(brand), t.pid);
    expect(listProducts(t.pid)).toHaveLength(0);
    expect(J.produitsDuDessin(loadProject(t.pid), t.cid).map((x) => [x.titre, x.photo])).toEqual(NOMS.map((n) => [n, false]));
    return t;
  }
  function contexte(t: { pid: string }, jobId: string, payload: Record<string, unknown>, depart: Record<string, unknown> = {}) {
    let cp: Record<string, unknown> = { ...depart };
    return { job: { id: jobId, project_id: t.pid }, payload, get checkpoint() { return cp; }, save(k: string, v: unknown) { cp = { ...cp, [k]: v }; }, progress() {},
      async step(k: string, fn: () => Promise<unknown>) { if (k in cp) return cp[k]; const v = await tr.withTrace({ jobId, projectId: t.pid, step: k }, fn); cp = { ...cp, [k]: v }; return v; },
      etapes: () => cp } as never as import("@/lib/jobs").JobContext & { etapes: () => Record<string, unknown> };
  }
  /** Les dessins validés d'une tâche des dessins (le premier écran du téléphone), rangés comme le travailleur les range. */
  async function dessinsValides(t: Awaited<ReturnType<typeof projet>>) {
    const src = id();
    const asset = async (n: string) => (await saveAsset({ projectId: t.pid, userId: t.user.id, data: await sharp({ create: { width: 64, height: 96, channels: 3, background: { r: 200, g: 190, b: 170 } } }).png().toBuffer(), name: `${n}.png`, mime: "image/png", role: "dessin", origin: "generated" } as never)).id;
    const cp: Record<string, unknown> = { plan: planDesCartes(NOMS), juge: { corrections: [], avis: "Rien d'inventé." } };
    for (const n of ["1-haut", "2-milieu", "3-bas", "tel-1"]) cp[`dessin:${n}`] = await asset(n);
    run("INSERT INTO jobs(id,user_id,project_id,type,label,payload,status,run_at,created_at,updated_at,finished_at,checkpoint,result) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)", src, t.user.id, t.pid, J.SINA_DESSIN_JOB, "Dessins", JSON.stringify({ projectId: t.pid, phase: "dessins" }), "done", now(), now(), now(), now(), JSON.stringify(cp), JSON.stringify({ etape: "dessins", plan: { idee: "x", sections: ["a"] }, juge: { corrections: 0, avis: "x" }, dessins: Object.values(cp).slice(2) }));
    return src;
  }
  /**
   * La suite, comme le travailleur la lance, jusqu'au code (la demande de code est gardée, puis la mesure s'arrête).
   * `refus` : combien de fois la relecture refuse l'image d'essai de chaque produit.
   */
  async function suite(t: Awaited<ReturnType<typeof projet>>, o: { refus?: Record<string, number>; depart?: Record<string, unknown> } = {}) {
    const src = await dessinsValides(t), jobId = id();
    const ctxOutil: any = { user: t.user, conversationId: t.cid, runId: `run-${jobId}`, projectId: t.pid, project: loadProject(t.pid) };
    const q = T.dessinTool.estimate!(ctxOutil, { suite: true }) as import("@/lib/syna-agent/types").CostEstimate;
    const payload = { projectId: t.pid, userId: t.user.id, conversationId: t.cid, runId: `run-${jobId}`, capMicro: q.maxMicro, annonceMicro: q.probableMicro, consigne: null, phase: "suite", depuis: src, retouches: null };
    run("INSERT INTO jobs(id,user_id,project_id,type,label,payload,status,run_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)", jobId, t.user.id, t.pid, J.SINA_DESSIN_JOB, "Suite", JSON.stringify(payload), "running", now(), now(), now());
    const vus: { promptKey: string; studio: boolean }[] = [];
    let derniere = "", code = "";
    const refus = { ...(o.refus ?? {}) };
    llm.mesureDesAppels.compter = (d) => { derniere = JSON.stringify(d ?? ""); return compteurPrudent(d); };
    llm.mesureDesAppels.repondre = (m) => {
      vus.push({ promptKey: m.promptKey ?? "", studio: billing.chargeDuStudio() });
      if (m.promptKey === "syna-dessin-fidele-1") return { fidele: true, defaut: "" };
      if (m.promptKey === "syna-dessin-image-d-essai-relecture-1") {
        const n = NOMS.find((x) => derniere.includes(`FICHE DU PRODUIT : « ${x} »`))!;
        if ((refus[n] ?? 0) > 0) { refus[n]--; return { defauts: [{ regle: "teinte", detail: `La teinte de « ${n} » sort de sa fiche.` }], avis: "Refusée." }; }
        return { defauts: [], avis: "Conforme à la fiche." };
      }
      if (m.promptKey === "syna-dessin-code-1") { code = derniere; throw new Error("ARRET_DE_MESURE"); }
      throw new Error(`appel inattendu : ${m.promptKey}`);
    };
    images.photos = []; images.dessins = 0;
    const ctx = contexte(t, jobId, payload, o.depart);
    try {
      const e = await fr(() => tr.withTrace({ jobId, projectId: t.pid, costCapMicro: payload.capMicro, annonceMicro: payload.annonceMicro }, () => J.runDessinJob(ctx))).then(() => null, (x: Error) => x);
      expect(e?.message).toBe("ARRET_DE_MESURE");
      return { q, vus, code, photos: [...images.photos], etapes: ctx.etapes(), jobId };
    } finally { delete llm.mesureDesAppels.compter; delete llm.mesureDesAppels.repondre; }
  }
  const planDuCode = (code: string) => code.slice(code.indexOf("PLAN DE LA PAGE"), code.indexOf("IDENTITÉ :"));
  const resultatAvec = (t: { pid: string; user: { id: string } }, imagesDEssai: unknown[]) => {
    const job = id();
    run("INSERT INTO jobs(id,user_id,project_id,type,label,payload,status,run_at,created_at,updated_at,finished_at,result) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)", job, t.user.id, t.pid, J.SINA_DESSIN_JOB, "Suite", "{}", "done", now(), now(), now(), now(), JSON.stringify({ plan: { idee: "x", sections: ["a"] }, juge: { corrections: 0, avis: "x" }, dessins: [], photosCreees: 0, notes: "", controle: { erreurs: 0, avertissements: 0, exemples: [], captures: [] }, imagesDEssai }));
    return job;
  };

  it("au studio d'essai : avant les photos du site, une image par produit sans photo, d'après sa fiche, relue, refaite une fois si refusée, la reprise comptée au client ; jamais une photo du client ; elle remplace « Ta photo ici » sur les cartes", async () => {
    allumer();
    const t = await projet();
    const fiche = J.produitsDuDessin(loadProject(t.pid), t.cid);
    const r = await suite(t, { refus: { Portefeuille: 1 } });
    // Le devis de la carte compte les trois images d'essai.
    expect(r.q).toEqual(J.suiteQuote(J.PHOTOS_ACCUEIL, 3));
    // Quatre images d'essai (trois, plus la reprise du portefeuille), créées AVANT les photos du site, par le modèle des
    // photos du site, carrées, sans image jointe, chacune d'après sa fiche.
    const essais = r.photos.filter((x) => /^(CETTE IMAGE EST REFAITE EN ENTIER[^\n]*\n)?Photo de produit pour une boutique en ligne, d'après sa FICHE/.test(x.prompt));
    expect(essais).toHaveLength(4);
    expect(r.photos.slice(0, 4)).toEqual(essais);
    expect(r.photos).toHaveLength(4 + 2);
    for (const x of essais) { expect(x.aspect).toBe("1:1"); expect(x.roles).toEqual([]); }
    expect(essais.map((x) => x.prompt)).toEqual([M.demandeImageDEssai(fiche[0]), M.demandeImageDEssai(fiche[1]), M.demandeImageDEssaiCorrigee(M.demandeImageDEssai(fiche[1]), { defauts: [{ regle: "teinte", detail: "La teinte de « Portefeuille » sort de sa fiche." }], avis: "" }), M.demandeImageDEssai(fiche[2])]);
    expect(essais[0].prompt).toContain("teintes permises : naturel, cognac et noir, et aucune autre couleur sur le produit");
    expect(essais[0].prompt).toContain("mesures : 38 x 30 cm");
    // Relues par le relecteur le plus fort (quatre relectures : trois, plus la seconde du portefeuille).
    expect(r.vus.filter((x) => x.promptKey === "syna-dessin-image-d-essai-relecture-1")).toHaveLength(4);
    expect(fs.readFileSync("src/lib/syna-agent/dessin/job.ts", "utf8")).toMatch(/promptKey: "syna-dessin-image-d-essai-relecture-1",[\s\S]{0,400}prefer: \{ provider: sinaFort\.provider, model: sinaFort\.model, effort: "high" \}/);
    expect(Object.keys(r.etapes).filter((k) => /produit-essai/.test(k)).sort()).toEqual(["produit-essai:1", "produit-essai:2", "produit-essai:2:reprise", "produit-essai:3", "relecture-produit-essai:1", "relecture-produit-essai:2", "relecture-produit-essai:2:reprise", "relecture-produit-essai:3"]);
    // Tout au compte du client, la reprise comprise (rien à la charge du Studio).
    expect(r.photos.every((x) => !x.studio)).toBe(true);
    expect(r.vus.every((x) => !x.studio)).toBe(true);
    // Rangées à part, jamais comme une photo du client : le catalogue n'a toujours aucune photo.
    const rangees = all<{ id: string; role: string; origin: string; meta: string }>("SELECT id, role, origin, meta FROM assets WHERE project_id = ? AND role = ?", t.pid, M.ROLE_IMAGE_D_ESSAI);
    expect(rangees).toHaveLength(4);
    for (const a of rangees) { expect(a.origin).toBe("generated"); expect(JSON.parse(a.meta).imageDEssai.jobId).toBe(r.jobId); }
    expect(listProducts(t.pid)).toHaveLength(0);
    expect(one("SELECT 1 FROM assets WHERE project_id = ? AND role IN ('product','original')", t.pid)).toBeUndefined();
    expect(getAsset(r.etapes["produit-essai:2:reprise"] as string)?.role).toBe(M.ROLE_IMAGE_D_ESSAI);
    // Le code reçoit les trois images d'essai, dites telles, à la place des cadres « Ta photo ici » (retirés du plan).
    for (const n of NOMS) expect(r.code).toContain(`IMAGE D'ESSAI DU PRODUIT « ${n} » (créée d'après sa fiche pour l'essai, ce n'est pas sa vraie photo`);
    expect(r.code).toContain("IMAGES D'ESSAI (studio d'essai) : « Sac cabas », « Portefeuille », « Ceinture »");
    expect(planDuCode(r.code)).not.toContain("Ta photo ici");
    expect(fs.readdirSync(`${J.dossierTheme(loadProject(t.pid), r.jobId)}/assets`).filter((f) => /-produit-essai-\d\.webp$/.test(f))).toHaveLength(3);
  }, 180_000);

  it("refusée deux fois : l'image d'essai n'est pas posée, le cadre « Ta photo ici » reste, et elle se montre dite refusée", async () => {
    allumer();
    const t = await projet();
    const r = await suite(t, { refus: { Ceinture: 2 } });
    expect(r.photos.filter((x) => x.prompt.includes("d'après sa FICHE"))).toHaveLength(4);
    expect(r.code).toContain("IMAGE D'ESSAI DU PRODUIT « Sac cabas »");
    expect(r.code).toContain("IMAGE D'ESSAI DU PRODUIT « Portefeuille »");
    expect(r.code).not.toContain("IMAGE D'ESSAI DU PRODUIT « Ceinture »");
    // Une image manque : les cadres restent dans le plan (ils tiennent la place de celui qui n'en a pas).
    expect(planDuCode(r.code)).toContain("Ta photo ici");
    const job = resultatAvec(t, [{ titre: "Ceinture", id: r.etapes["produit-essai:3:reprise"], gardee: false, refait: true, defauts: ["La teinte sort de sa fiche."] }]);
    expect(J.resultatDessin(t.pid, job)!.images.map((x) => x.label)).toContain("Image d'essai de « Ceinture » refusée : La teinte sort de sa fiche. — le cadre « Ta photo ici » est resté");
  }, 180_000);

  it("un vrai projet, sans les deux réglages, ne crée ni ne voit jamais d'image d'essai, même si elle existe en base et dans les étapes de la tâche", async () => {
    const t = await projet();
    // Une image d'essai déjà en base (d'un essai passé), et même dans les étapes de la tâche relancée.
    const ancienne = await saveAsset({ projectId: t.pid, userId: t.user.id, data: await sharp({ create: { width: 64, height: 64, channels: 3, background: { r: 90, g: 60, b: 30 } } }).png().toBuffer(), name: "image-d-essai.png", mime: "image/png", role: M.ROLE_IMAGE_D_ESSAI, origin: "generated", meta: { imageDEssai: { jobId: "ancienne", produit: "Sac cabas", reprise: false } } } as never);
    // Un seul des deux réglages ne suffit pas.
    for (const seul of [{ STUDIO_ESSAI_PRODUITS_DESSINES: "1" }, { STUDIO_ESSAI_PLAFOND_EUROS: "3" }, {}]) {
      for (const k of Object.keys(REGLAGES)) delete process.env[k];
      Object.assign(process.env, seul);
      expect(M.produitsDessinesALEssai()).toBe(false);
      expect(T.imagesDEssaiACreer(loadProject(t.pid), t.cid)).toBe(0);
    }
    for (const k of Object.keys(REGLAGES)) delete process.env[k];
    const r = await suite(t, { depart: { "produit-essai:1": ancienne.id, "relecture-produit-essai:1": { defauts: [], avis: "Conforme." } } });
    // La carte : les photos et le code seulement.
    expect(r.q).toEqual(J.suiteQuote(J.PHOTOS_ACCUEIL));
    // Aucune image d'essai créée ni relue ; seules les deux photos du site.
    expect(r.photos.some((x) => x.prompt.includes("d'après sa FICHE"))).toBe(false);
    expect(r.photos).toHaveLength(2);
    expect(r.vus.map((x) => x.promptKey)).not.toContain("syna-dessin-image-d-essai-relecture-1");
    expect(all("SELECT id FROM assets WHERE project_id = ? AND role = ?", t.pid, M.ROLE_IMAGE_D_ESSAI)).toHaveLength(1);
    // Le code ne la voit pas : les cadres « Ta photo ici » restent, aucune image d'essai listée.
    expect(r.code).not.toContain("IMAGE D'ESSAI");
    expect(r.code).not.toContain("produit-essai");
    expect(planDuCode(r.code)).toContain("Ta photo ici");
    expect(fs.readdirSync(`${J.dossierTheme(loadProject(t.pid), r.jobId)}/assets`).some((f) => f.includes("essai"))).toBe(false);
    // Le résultat d'une tâche d'essai qui en garde : jamais montré sans les deux réglages ; montré avec.
    const job = resultatAvec(t, [{ titre: "Sac cabas", id: ancienne.id, gardee: true, refait: false, defauts: [] }]);
    const cache = J.resultatDessin(t.pid, job)!;
    expect((cache as Record<string, unknown>).imagesDEssai).toBeUndefined();
    expect(JSON.stringify(cache)).not.toContain(ancienne.id);
    allumer();
    expect(J.resultatDessin(t.pid, job)!.images.map((x) => x.label)).toContain("Image d'essai de « Sac cabas » (créée d'après sa fiche, ce n'est pas une vraie photo)");
  }, 180_000);
});
