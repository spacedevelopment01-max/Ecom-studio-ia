/**
 * DESSINER PUIS CODER, EN DEUX TEMPS (29 novembre 2026, demande du propriétaire : « Il faut commencer par juste demander à
 * sina qu'elle nous fasse les images maquette de l'accueil »). Sans aucun appel payant :
 *  1. site.dessiner fait le plan, le juge et les cinq dessins, puis s'arrête (ni photo du site, ni code) ;
 *  2. site.dessin.voir montre les cinq dessins en grand, ordinateur et téléphone, sans le mot « maquette » ;
 *  3. sa réponse lance la suite sur une nouvelle carte : photos et code, sans repayer le plan, le juge ni les dessins ;
 *  4. le devis du premier temps compte tout au client : le plan, le juge, les dessins (trois d'ordinateur, le premier écran
 *     du téléphone), leur première relecture, et les dessins refaits avec leur seconde relecture (30 novembre 2026 : « c'est
 *     sur le compte des clients ») ; rien n'est à la charge du Studio ;
 *  5. le plan lit la stratégie choisie (Havane : « L'appartenance ») et ses limites ; les dessins portent les règles ;
 *  6. le premier appel de chaque étape (plan, juge, chaque dessin, chaque relecture) part sous son plafond, fiche de Havane
 *     enrichie.
 */
import fs from "node:fs";
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { usdToEur } from "@/lib/ai/config";
import { auChangeDuJourDeLEssai, chargerHavane, compteurPrudent, long } from "./havane-plan-fixtures";

vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (["anthropic", "openai"].includes(p) ? "cle-de-test-1234567890abcdef" : null) }));
/** Les images : le dessinateur et le photographe imités sur place (rien n'est envoyé) ; chaque demande est notée. */
const images = vi.hoisted(() => ({ dessins: [] as { prompt: string; roles: string[]; aspect: string; plafond: number | null; reserve: number }[], photos: 0, avant: null as null | ((prompt: string, roles: string[], aspect: string) => void) }));
vi.mock("@/lib/ai/media-providers", async (orig) => {
  const m = await orig<typeof import("@/lib/ai/media-providers")>();
  const png = () => sharp({ create: { width: 64, height: 96, channels: 3, background: { r: 230, g: 220, b: 200 } } }).png().toBuffer();
  return {
    ...m,
    aiSitePageMockup: async (_ctx: unknown, input: { prompt: string; references: { role: string }[]; aspect?: string }) => {
      const roles = input.references.map((r) => r.role);
      images.avant?.(input.prompt, roles, input.aspect ?? "2:3");
      return png();
    },
    aiSitePhoto: async () => { images.photos++; return png(); },
  };
});
process.env.STUDIO_SYNA_AGENT = "1";

const ESSAIS = /Havane|Braise|Bécane|Becane|Vasco|Écume|Racine|Nadia|Mouture|Poppy|Aplomb|Lunex/i;

/** Un plan de dix sections, au plus long que sa réponse permet (12 000 jetons de sortie, environ 45 000 signes). */
const planLong = () => ({
  idee: long("Toulouse qu'on garde avec soi, du matin au soir.", 380),
  sections: Array.from({ length: 10 }, (_x, i) => ({ nom: long(`Section ${i + 1}`, 70), pourquoi: long("La question du visiteur.", 280), disposition: long(`Disposition numéro ${i + 1}, précise et différente de la précédente.`, 680), fond: i % 2 ? "sombre" : "crème", textes: Array.from({ length: 8 }, (_y, k) => long(`Texte ${k + 1} de la section ${i + 1} à écrire tel quel.`, 380)), photo: i === 3 ? null : long(`La photo de la section ${i + 1}.`, 390), produit: null, format: "paysage" as const })),
  morceaux: [[1, 2, 3], [4, 5, 6, 7], [8, 9, 10]],
});

describe("dessiner puis coder en deux temps : le devis, les consignes", async () => {
  const J = await import("@/lib/syna-agent/dessin/job");
  const M = await import("@/lib/syna-agent/dessin/methode");

  it("le premier temps est tout au compte du client : le plan, le juge, les dessins (trois d'ordinateur, le premier écran du téléphone), leur première relecture et les dessins refaits avec leur seconde relecture ; le second, les photos, leur contrôle, le code et sa relecture ; les deux font l'accueil d'une traite", async () => {
    // Les mesures sont en euros du jour de l'essai (0,86) ; les devis les comptent au change en vigueur (`coutsProbables`).
    const c = J.DESSIN_COUTS, p = J.coutsProbables(), d = J.dessinsQuote(), s = J.suiteQuote(J.PHOTOS_ACCUEIL), tout = J.dessinQuote(J.PHOTOS_ACCUEIL);
    // Un seul écran du téléphone dessiné (30 novembre 2026) ; la répartition en écrans reste pour lui.
    expect(M.ECRANS_DESSINES).toBe(1);
    expect(J.DESSINS_DE_L_ACCUEIL).toBe(4);
    // Probable : les coûts réels du dernier essai (havane-3) : plan 0,1816 €, juge 0,0583 €, un dessin d'ordinateur
    // 0,0479 €, le premier écran du téléphone 0,054 €, une relecture 0,0279 €.
    expect([c.plan.probable, c.juge.probable, c.dessin.probable, c.ecran.probable, c.relecture.probable]).toEqual([182_000, 58_000, 48_000, 55_000, 28_000]);
    // Les reprises au compte du client, à leur part mesurée dans havane-3 : aucun dessin d'ordinateur refusé, cinq écrans
    // du téléphone sur six.
    expect(J.PART_DES_DESSINS_REFAITS).toEqual({ ordinateur: 0, telephone: 5 / 6 });
    const ordi = 3 * (p.dessin + p.relecture), tel = p.ecran + p.relecture;
    expect(J.probableDesReprises()).toBe(Math.round((5 / 6) * tel));
    expect(d.probableMicro).toBe(p.plan + p.juge + ordi + tel + J.probableDesReprises());
    // Au change du jour de l'essai, le montant relevé ce jour-là ; au change en vigueur (0,929887), 8 % de plus, comme la facture.
    expect(await auChangeDuJourDeLEssai(() => J.dessinsQuote().probableMicro)).toBe(620_167);
    expect(d.probableMicro! / 620_167).toBeCloseTo(usdToEur() / 0.86, 4);
    // Le plafond, en coulisses : toutes les reprises (chaque dessin refait et relu deux fois, chaque appel à son plus cher
    // mesuré), plus la réserve entière de la dernière relecture ; jamais moins que le double du probable.
    const w = J.piresCouts();
    expect(J.pireCasDesDessins()).toBe(w.plan + w.juge + 8 * w.dessin + 7 * w.relecture + c.relecture.max);
    expect(await auChangeDuJourDeLEssai(() => [J.pireCasDesDessins(), J.dessinsQuote().maxMicro])).toEqual([1_489_483, 1_489_483]);
    expect(d.maxMicro).toBe(Math.max(J.pireCasDesDessins(), 2 * d.probableMicro!));
    // Rien à la charge du Studio.
    expect(d.studioMaxMicro).toBe(0);
    expect(d.studioProbableMicro).toBe(0);
    expect(tout.studioMaxMicro).toBe(0);
    expect(fs.readFileSync("src/lib/syna-agent/dessin/job.ts", "utf8")).not.toMatch(/aLaChargeDuStudio|repriseDesDessins/);
    expect(s.probableMicro).toBe(J.PHOTOS_ACCUEIL * (p.image + p.fidele) + p.code + p.juge);
    expect(d.probableMicro! + s.probableMicro!).toBe(tout.probableMicro);
    expect(tout.maxMicro).toBeGreaterThanOrEqual(d.maxMicro);
    for (const q of [d, s]) { expect(q.label).not.toMatch(/€|maquette|au plus|plafond/i); expect(q.maxMicro).toBeGreaterThanOrEqual(q.probableMicro!); }
    expect(J.quoteDeLaPhase("dessins", 8)).toEqual(d);
    expect(J.quoteDeLaPhase("suite", 8)).toEqual(s);
    expect(J.quoteDeLaPhase(undefined, 8)).toEqual(tout);
  });

  it("chaque dessin porte les règles du propriétaire, dites en positif ; aucun nom de client d'essai", () => {
    const plan = planLong(), id = { boutique: true, marque: "Marque", couleurs: "couleur principale #C4672B", polices: "Titres en Playfair Display", menu: ["Sacs", "Contact"], liensPied: ["Mentions légales"] };
    const r = M.REGLES_DES_DESSINS;
    expect(r).toMatch(/l'ouverture \(la première section de la page\) est une grande photo pleine, bord à bord, avec le titre posé dessus/);
    expect(r).toMatch(/deux sections qui se suivent ont chacune leur propre disposition/);
    expect(r).toMatch(/chaque photo est dans un cadre droit et rectangulaire/);
    expect(r).toMatch(/chaque bouton se voit en entier, avec son bord et son ombre, sur ordinateur comme sur téléphone/);
    expect(r).toMatch(/les photos montrent des lieux, des matières et des objets, sans personne/);
    expect(r).toMatch(/un produit de la marque n'est dessiné que d'après sa vraie photo jointe/);
    expect(r).toMatch(/un cadre sobre où est écrit « Ta photo ici »/);
    expect(r).not.toMatch(/arche|demi-lune/i);
    const c = M.consignesDessins(plan, id);
    expect(c).toHaveLength(4);
    for (const x of c) expect(x.prompt, x.nom).toContain(r);
    for (const t of [M.PLAN_SYSTEM, M.JUGE_SYSTEM, r, ...c.map((x) => x.prompt)]) expect(t).not.toMatch(ESSAIS);
    // Le plan les tient aussi (ouverture, dispositions, personne).
    expect(M.PLAN_SYSTEM).toMatch(/jamais deux dispositions pareilles à la suite ; la première est une ouverture en grande photo pleine avec le titre dessus/);
    expect(M.PLAN_SYSTEM).toMatch(/Aucune personne sur les photos/);
  });

  it("les retouches du client vont au code, mot pour mot ; sans retouche, rien ne s'ajoute", () => {
    const id = { marque: "Marque", couleurs: "x", polices: "y", menu: ["A"], liensPied: ["B"] };
    const o = { photos: [], logo: "l.png", logoClair: "lc.png", liens: "x" };
    expect(M.demandeCode(planLong(), id, { ...o, retouches: "Le titre plus grand, et le bouton en vert." })).toContain("RETOUCHES DU CLIENT APRÈS AVOIR VU LES DESSINS (ses mots, prioritaires sur les dessins et sur le plan pour ce qu'elles touchent ; tout le reste suit les dessins) : « Le titre plus grand, et le bouton en vert. »");
    expect(M.demandeCode(planLong(), id, o)).not.toContain("RETOUCHES");
    // L'écran du téléphone joint au code : l'allure seulement, jamais la mise en page (30 novembre 2026).
    expect(M.demandeCode(planLong(), id, o)).toContain("4 = le premier écran de la page sur téléphone (l'en-tête du téléphone et l'ouverture) : il donne seulement l'ALLURE sur téléphone (la taille réelle des textes, des titres et des boutons, l'en-tête replié), JAMAIS la mise en page ; tout le reste du téléphone suit le plan et la règle du responsive, tout empilé en une seule colonne à 390 px.");
    expect(fs.readFileSync("src/lib/syna-agent/dessin/job.ts", "utf8")).toContain('retouches: a.phase === "suite" ? a.retouches : null');
  });
});

describe("dessiner puis coder en deux temps : la tâche, sur la fiche enrichie de Havane (sans appel)", async () => {
  const llm = await import("@/lib/ai/llm");
  const tr = await import("@/lib/ai/trace");
  const J = await import("@/lib/syna-agent/dessin/job");
  const M = await import("@/lib/syna-agent/dessin/methode");
  const T = await import("@/lib/syna-agent/dessin/tools");
  const MP = await import("@/lib/ai/media-providers");
  const { mockupImageRoute } = await import("@/lib/syna-agent/mockup-code/tools");
  const { saveAsset } = await import("@/lib/library");
  const { createProduct } = await import("@/lib/products/catalog");
  const { loadProject } = await import("@/lib/projects");
  const { journeyOf } = await import("@/lib/syna-agent/journey");
  const { run, id, now, one } = await import("@/lib/db");
  const { runWithLang } = await import("@/lib/i18n-server");
  const { jobSpentMicro } = await import("@/lib/syna-agent/budget");
  const billing = await import("@/lib/billing");
  const { borneDuStudioDe } = await import("@/lib/ai/borne-du-studio");
  const fr = <R,>(fn: () => Promise<R>) => runWithLang({ ui: "fr", content: "fr" } as never, fn);

  /** Havane, enrichie, avec son logo et deux produits photographiés (les dessins reçoivent alors leurs vraies photos). */
  async function havane() {
    const t = await chargerHavane({ enrichir: true });
    const png = await sharp({ create: { width: 120, height: 120, channels: 4, background: { r: 13, g: 59, b: 46, alpha: 1 } } }).png().toBuffer();
    const logo = await saveAsset({ projectId: t.pid, userId: t.user.id, data: png, name: "logo.png", mime: "image/png", role: "logo", origin: "upload" } as never);
    const brand = { ...JSON.parse(one<{ brand_json: string }>("SELECT brand_json FROM projects WHERE id = ?", t.pid)!.brand_json), logo: { status: "provided", assetId: logo.id } };
    run("UPDATE projects SET brand_json = ? WHERE id = ?", JSON.stringify(brand), t.pid);
    for (const titre of ["Le sac Garonne", "Le portefeuille Capitole"]) {
      const ph = await saveAsset({ projectId: t.pid, userId: t.user.id, data: png, name: `${titre}.png`, mime: "image/png", role: "product", origin: "upload" } as never);
      createProduct(t.pid, { title: titre, price: 12_000, images: [{ assetId: ph.id, alt: "" }] });
    }
    return t;
  }
  /** Le contexte d'une tâche, comme le travailleur la lance (points de reprise gardés en mémoire). */
  function contexte(t: Awaited<ReturnType<typeof havane>>, jobId: string, payload: Record<string, unknown>) {
    let cp: Record<string, unknown> = {};
    return { job: { id: jobId, project_id: t.pid }, payload, get checkpoint() { return cp; }, save(k: string, v: unknown) { cp = { ...cp, [k]: v }; }, progress() {},
      async step(k: string, fn: () => Promise<unknown>) { if (k in cp) return cp[k]; const v = await tr.withTrace({ jobId, projectId: t.pid, step: k }, fn); cp = { ...cp, [k]: v }; return v; },
      etapes: () => cp } as never as import("@/lib/jobs").JobContext & { etapes: () => Record<string, unknown> };
  }
  const reserveDuDessin = (prompt: string, roles: string[], aspect: string) => MP.photoRequestMaxMicro(mockupImageRoute(), { prompt: MP.imageReferencePrompt(prompt, roles), references: roles.length, aspect, quality: "high" });

  /** Le premier temps entier, comme le travailleur le lance, chaque appel mesuré (rien n'est réservé ni envoyé). */
  async function premierTemps(compter: (d: unknown) => number, relecture?: () => { defauts: { regle: string; detail: string }[]; avis: string }, o: { reserver?: boolean; sansAnnonce?: boolean } = {}) {
    const t = await havane();
    const jobId = id(), q = J.dessinsQuote();
    // `sansAnnonce` : seul le plafond de la tâche est regardé (la pause au double de l'annonce est vérifiée à part).
    const payload = { projectId: t.pid, userId: t.user.id, conversationId: t.cid, runId: `run-${jobId}`, capMicro: q.maxMicro, studioCapMicro: q.studioMaxMicro, ...(o.sansAnnonce ? {} : { annonceMicro: q.probableMicro }), consigne: null, phase: "dessins" };
    run("INSERT INTO jobs(id,user_id,project_id,type,label,payload,status,run_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)", jobId, t.user.id, t.pid, J.SINA_DESSIN_JOB, "Dessins", JSON.stringify(payload), "running", now(), now(), now());
    const appels: (import("@/lib/ai/llm").AppelMesure & { deja: number })[] = [];
    // Ce que chaque étape a coûté pour de vrai, inscrit après sa réponse (le déjà dépensé compte pour les suivantes) : le
    // plus cher mesuré dans les essais réels des dessins de Havane (plan 0,2268 €, juge 0,0604 €, un dessin 0,0594 €, une
    // relecture 0,0438 €).
    const W = J.PIRES_COUTS_MESURES;
    // `reserver` : le vrai circuit du budget (réservé puis réglé), au client ou au Studio selon la charge de l'appel.
    const charges: { promptKey: string; studio: boolean }[] = [];
    const depense = (cout: number, promptKey: string) => {
      charges.push({ promptKey, studio: billing.chargeDuStudio() });
      // Une reprise à la charge du Studio passe toujours par le vrai circuit : c'est lui qui la met à part du client.
      if (o.reserver || billing.chargeDuStudio()) { const rid = billing.reserve(t.user.id, cout, { task: "image_generation", provider: "openai", model: "rejeu", projectId: t.pid, jobId } as never); billing.settle(rid, cout, null, promptKey); return; }
      tr.recordCall({ userId: t.user.id, projectId: t.pid, jobId, task: "strategy", provider: "anthropic", requestedModel: "rejeu", unit: "tokens", costMicro: cout, status: "ok", promptKey });
    };
    llm.mesureDesAppels.compter = compter;
    llm.mesureDesAppels.repondre = (m) => {
      appels.push({ ...m, deja: jobSpentMicro(jobId) });
      if (m.refus) return undefined;
      if (m.promptKey === "syna-dessin-plan-1") { depense(W.plan, m.promptKey); return planLong(); }
      if (m.promptKey === "syna-dessin-juge-1") { depense(W.juge, m.promptKey); return { corrections: [], avis: "Rien d'inventé." }; }
      if (m.promptKey === "syna-dessin-relecture-1") { depense(W.relecture, m.promptKey); return relecture ? relecture() : { defauts: [], avis: "Rien à reprendre." }; }
      throw new Error(`appel inattendu : ${m.promptKey}`);
    };
    images.dessins = []; images.photos = 0;
    const deja: number[] = [];
    images.avant = (prompt, roles, aspect) => {
      const reserve = reserveDuDessin(prompt, roles, aspect);
      images.dessins.push({ prompt, roles, aspect, plafond: tr.currentTrace().costCapMicro ?? null, reserve });
      deja.push(jobSpentMicro(jobId));
      // La même vérification que le Studio fait avant d'envoyer un dessin (gate, media-providers.ts).
      tr.assertUnderCostCap(reserve);
      depense(W.dessin, "dessin");
    };
    const ctx = contexte(t, jobId, payload);
    try {
      const res = await fr(() => tr.withTrace({ jobId, projectId: t.pid, costCapMicro: payload.capMicro, studioCapMicro: borneDuStudioDe(payload), annonceMicro: payload.annonceMicro }, () => J.runDessinJob(ctx))) as { etape?: string; dessins: string[] };
      return { res, appels, charges, dessins: images.dessins.map((d, i) => ({ ...d, deja: deja[i] })), photos: images.photos, etapes: ctx.etapes(), payload, ctx, t, jobId };
    } finally { delete llm.mesureDesAppels.compter; delete llm.mesureDesAppels.repondre; images.avant = null; }
  }

  it("le premier temps : le plan, le juge, les dessins (trois d'ordinateur, le premier écran du téléphone) et leurs relectures partent chacun sous son plafond, puis la tâche s'arrête (ni photo, ni code)", async () => {
    const eur = (m: number) => Math.round(m / 10) / 1e5;
    const lignes: Record<string, unknown>[] = [];
    // Une image jointe à une relecture compte pour sa borne d'image, jamais pour ses octets encodés (comme jetonsAuPlus).
    const prudentImages = (d: unknown) => { let n = 0; const sans = JSON.parse(JSON.stringify(d ?? "", (k, v) => ((k === "data" || k === "jpegBase64") && typeof v === "string" && v.length > 256 ? (n++, "") : v))); return compteurPrudent(sans) + n * llm.IMAGE_JETONS_AU_PLUS; };
    for (const [comptage, compter] of [["un jeton pour deux signes", prudentImages], ["un jeton par octet", llm.jetonsAuPlus]] as const) {
      const r = await premierTemps(compter);
      // Le plan et le juge, et rien d'autre ; chacun sous son plafond d'appel et sous celui de la tâche.
      expect(r.appels.map((a) => a.promptKey)).toEqual(["syna-dessin-plan-1", "syna-dessin-juge-1", ...Array(4).fill("syna-dessin-relecture-1")]);
      for (const a of r.appels) { expect(a.refus, a.promptKey!).toBeNull(); expect(a.detail.totalMicro, a.promptKey!).toBeLessThanOrEqual(Math.min(a.plafondDeLAppel!, r.payload.capMicro) - a.deja); }
      // Les quatre dessins, chacun sous son plafond (même vérification que le Studio), avec le logo et les vraies photos.
      expect(r.dessins).toHaveLength(4);
      for (const d of r.dessins) { expect(d.reserve).toBeLessThanOrEqual(d.plafond! - d.deja); expect(d.roles.length).toBeLessThanOrEqual(7); expect(d.prompt).toContain(M.REGLES_DES_DESSINS); }
      // Chaque morceau reçoit le morceau d'avant pour la continuité (« suite » : jamais redessiné), jamais tous ceux d'avant.
      expect(r.dessins[2].roles).toEqual(["logo", "suite", "scene", "scene"]);
      // Le seul écran du téléphone : le logo et le haut de l'ordinateur (« allure ») ; les photos des produits seulement là
      // où ses sections les nomment (aucune ici).
      expect(r.dessins.slice(3).map((d) => d.roles)).toEqual([["logo", "allure"]]);
      // L'ordinateur en 2:3, l'écran du téléphone en 9:16.
      expect(r.dessins.map((d) => d.aspect)).toEqual(["2:3", "2:3", "2:3", "9:16"]);
      // Puis la tâche s'arrête : aucune photo du site, aucun code, aucun contrôle.
      expect(r.photos).toBe(0);
      expect(r.res.etape).toBe("dessins");
      expect(r.res.dessins).toHaveLength(4);
      const noms = ["1-haut", "2-milieu", "3-bas", "tel-1"];
      expect(Object.keys(r.etapes).sort()).toEqual([...noms.map((n) => `dessin:${n}`), "juge", "plan", ...noms.map((n) => `relecture:${n}`)].sort());
      lignes.push(...r.appels.map((a) => ({ etape: a.promptKey, comptage, coutMaxCalcule: eur(a.detail.totalMicro), plafondRestant: eur(a.plafondDeLAppel! - a.deja), dejaDepense: eur(a.deja), signes: a.detail.signes })), ...r.dessins.map((d, i) => ({ etape: `dessin ${i + 1}`, comptage, coutMaxCalcule: eur(d.reserve), plafondRestant: eur(d.plafond! - d.deja), dejaDepense: eur(d.deja), signes: d.prompt.length, imagesJointes: d.roles.length })));
    }
    const q = J.dessinsQuote(), s = J.suiteQuote(J.PHOTOS_ACCUEIL);
    fs.writeFileSync("docs/studio/plafonds-des-dessins-de-l-accueil.json", `${JSON.stringify({
      note: "Mesuré sans appel par tests/site-dessins-d-abord.test.ts (30 novembre 2026 : trois dessins d'ordinateur et le premier écran du téléphone, tout au compte du client), fiche de Havane portée à la taille maximale, plan de dix sections au plus long, deux produits photographiés. Euros. coutMaxCalcule : la réserve que le Studio prend avant l'appel ; plafondRestant : ce que l'étape peut encore engager (son plafond, dans celui de la tâche) ; dejaDepense : le plus cher mesuré dans les essais réels des dessins de Havane (havane-2 et havane-3) pour les étapes d'avant (plan 0,2268 €, juge 0,0604 €, dessin 0,0594 €, relecture 0,0438 €). Dessins 1 à 3 : l'ordinateur ; 4 : le premier écran du téléphone. Devis du client : probable d'après l'essai réel havane-3 (plan 0,182 €, juge 0,058 €, un dessin d'ordinateur 0,048 €, l'écran du téléphone 0,055 €, une relecture 0,028 €), les quatre dessins et leur première relecture, plus les dessins refaits et leur seconde relecture à la part mesurée dans havane-3 (ordinateur : 0 sur 3 ; téléphone : 5 sur 6) ; maximum : chaque dessin refait et relu deux fois, chaque appel à son plus cher mesuré, plus la réserve entière de la dernière relecture (0,42 €), jamais moins que le double du probable. Rien n'est à la charge du Studio (borne 0). pireCas : chaque dessin refusé, le dernier appel de chaque scénario.",
      devisDesDessins: { probable: q.probableMicro! / 1e6, maximum: q.maxMicro / 1e6, arretAuDouble: (2 * q.probableMicro!) / 1e6, studioMaximum: q.studioMaxMicro! / 1e6, partDesDessinsRefaits: J.PART_DES_DESSINS_REFAITS, reprisesProbables: J.probableDesReprises() / 1e6 },
      devisDeLaSuite: { probable: s.probableMicro! / 1e6, maximum: s.maxMicro / 1e6, photos: J.PHOTOS_ACCUEIL },
      appels: lignes,
    }, null, 1)}\n`);
  }, 180_000);

  it("la relecture : un dessin refusé est refait UNE fois, refait en entier avec au début les défauts du premier essai et, après le premier, les sections déjà dessinées à ne jamais reprendre ; refusé encore, il est montré avec son défaut dit honnêtement ; rien n'est repayé à la reprise", async () => {
    // Le relecteur refuse le haut de l'ordinateur deux fois, le milieu une fois, l'écran du téléphone une fois.
    const reponses = [["Le portefeuille est dessiné en vert."], ["Le portefeuille est encore vert."], ["L'ouverture est redessinée en haut."], [], [], ["Deux cartes sont côte à côte."], []];
    let k = 0;
    const r = await premierTemps(compteurPrudent, () => ({ defauts: (reponses[k++] ?? []).map((detail) => ({ regle: "produit", detail })), avis: "x" }));
    expect(k).toBe(7);
    expect(r.dessins).toHaveLength(7);
    const ENTIER = "CE DESSIN EST REFAIT EN ENTIER, d'après la consigne qui suit (le premier essai, refusé, n'est pas joint).";
    expect(r.dessins[1].prompt).toBe(`${ENTIER} Défauts du premier essai, à ne pas refaire : Le portefeuille est dessiné en vert.\n${r.dessins[0].prompt}`);
    // Le milieu refait : jamais l'ouverture ni les sections du haut (essai réel du 29 novembre 2026).
    const plan = r.etapes.plan as ReturnType<typeof planLong>, haut = (plan.morceaux[0] as number[]).map((n) => `${n} « ${plan.sections[n - 1].nom} »`).join(", ");
    expect(r.dessins[3].prompt).toBe(`${ENTIER} Défauts du premier essai, à ne pas refaire : L'ouverture est redessinée en haut. Les images jointes ne sont ni corrigées ni recopiées : aucune des sections déjà dessinées (${haut}) n'apparaît ici, même en partie ; le dessin COMMENCE directement par la section 4.\n${r.dessins[2].prompt}`);
    expect(r.dessins[3].roles).toEqual(r.dessins[2].roles);
    // L'écran du téléphone refait : la même consigne, ses défauts au début (il porte l'ouverture : rien n'est déjà dessiné).
    expect(r.dessins[6].prompt).toBe(`${ENTIER} Défauts du premier essai, à ne pas refaire : Deux cartes sont côte à côte.\n${r.dessins[5].prompt}`);
    expect(r.dessins[6].aspect).toBe("9:16");
    for (const d of r.dessins) expect(d.prompt).not.toMatch(/garde tout le reste à l'identique/);
    // Chaque reprise a son point de reprise ; le dessin montré est le dernier fait.
    expect(Object.keys(r.etapes)).toEqual(expect.arrayContaining(["dessin:1-haut:reprise", "relecture:1-haut:reprise", "dessin:2-milieu:reprise", "dessin:tel-1:reprise", "relecture:tel-1:reprise"]));
    expect(r.res.dessins[0]).toBe(r.etapes["dessin:1-haut:reprise"]);
    expect(r.res.dessins[3]).toBe(r.etapes["dessin:tel-1:reprise"]);
    expect((r.res as any).relecture).toEqual([
      { nom: "1-haut", refait: true, defauts: ["Le portefeuille est encore vert."] }, { nom: "2-milieu", refait: true, defauts: [] }, { nom: "3-bas", refait: false, defauts: [] },
      { nom: "tel-1", refait: true, defauts: [] },
    ]);
    // Relancée avec ses points de reprise : aucun dessin ni aucune relecture ne repart.
    llm.mesureDesAppels.repondre = () => { throw new Error("une relecture a été repayée"); };
    images.avant = () => { throw new Error("un dessin a été repayé"); };
    try {
      const encore = await fr(() => tr.withTrace({ jobId: r.jobId, projectId: r.t.pid, costCapMicro: r.payload.capMicro }, () => J.runDessinJob(r.ctx))) as { dessins: string[] };
      expect(encore.dessins).toEqual(r.res.dessins);
    } finally { delete llm.mesureDesAppels.repondre; images.avant = null; }
    // SINA le dit au client : le dessin qui garde son défaut est montré avec lui ; le reste du téléphone, sur le vrai site.
    run("UPDATE jobs SET status = 'done', finished_at = ?, result = ? WHERE id = ?", now(), JSON.stringify(r.res), r.jobId);
    const v: any = await fr(async () => T.dessinVoirTool.run({ user: r.t.user, conversationId: r.t.cid, runId: "r", projectId: r.t.pid, project: loadProject(r.t.pid) } as any, {}));
    expect(v.summary).toContain("Un dessin garde un défaut après une reprise : Le portefeuille est encore vert.");
    expect(v.summary).toContain(T.PHRASE_DU_TELEPHONE);
    expect(v.hint.startsWith(`${T.CONSIGNE_DU_TELEPHONE} Le relecteur a refusé un dessin, refait une fois, et il garde un défaut : dis-le-lui honnêtement`)).toBe(true);
    expect(v.data.images[0].label).toContain("encore à reprendre : Le portefeuille est encore vert.");
    expect(v.data.images[3].label).not.toContain("à reprendre");
    expect(v.data.images.slice(3).map((i: any) => [i.label, i.appareil])).toEqual([["Téléphone : le premier écran (le reste du téléphone est vérifié sur le vrai site)", "telephone"]]);
    for (const x of [v.summary, ...v.data.images.map((i: any) => i.label)]) expect(x).not.toMatch(/maquette|€/i);
  }, 180_000);

  it("un dessin refait et sa seconde relecture sont au compte du client : comptés sur son budget d'IA comme le premier essai, toujours sous le plafond de la tâche, rien à la charge du Studio", async () => {
    // Le relecteur refuse les quatre dessins (le pire cas) : chacun est refait et relu une fois.
    let k = 0;
    const r = await premierTemps(compteurPrudent, () => ({ defauts: k++ % 2 === 0 ? [{ regle: "produit", detail: "Le produit est déformé." }] : [], avis: "x" }), { reserver: true, sansAnnonce: true });
    expect(r.dessins).toHaveLength(8);
    // Chaque dépense est au client : le plan, le juge, les quatre dessins, leurs reprises et leurs deux relectures.
    expect(r.charges.every((x) => !x.studio)).toBe(true);
    expect(r.charges.map((x) => x.promptKey)).toEqual(["syna-dessin-plan-1", "syna-dessin-juge-1", ...Array(8).fill(["dessin", "syna-dessin-relecture-1"]).flat()]);
    const W = J.PIRES_COUTS_MESURES, d = tr.depensesDeLaTache(r.jobId);
    expect(d.client).toBe(W.plan + W.juge + 8 * (W.dessin + W.relecture));
    expect(d.studio).toBe(0);
    expect(jobSpentMicro(r.jobId)).toBe(d.client);
    // Le client n'a jamais engagé plus que le plafond de la tâche ; aucune borne du Studio.
    expect(r.payload.studioCapMicro).toBe(0);
    expect(borneDuStudioDe(r.payload)).toBe(0);
    expect(d.client).toBeLessThanOrEqual(r.payload.capMicro);
    expect(one<{ s: number | null }>("SELECT -SUM(amount) s FROM ledger WHERE user_id=? AND type='studio'", r.t.user.id)!.s ?? 0).toBe(0);
    for (const x of r.dessins.filter((_d, i) => i % 2 === 1)) expect(x.prompt.startsWith("CE DESSIN EST REFAIT EN ENTIER, d'après la consigne qui suit (le premier essai, refusé, n'est pas joint). Défauts du premier essai, à ne pas refaire : Le produit est déformé.")).toBe(true);
  }, 180_000);

  it("chaque premier appel part sous le plafond de la tâche au pire cas, la dernière seconde relecture comprise ; la pause au double de l'annonce ne vient qu'au pire cas", async () => {
    const prudentImages = (d: unknown) => { let n = 0; const sans = JSON.parse(JSON.stringify(d ?? "", (k, v) => ((k === "data" || k === "jpegBase64") && typeof v === "string" && v.length > 256 ? (n++, "") : v))); return compteurPrudent(sans) + n * llm.IMAGE_JETONS_AU_PLUS; };
    const defaut = { defauts: [{ regle: "produit", detail: "Le produit est déformé." }], avis: "x" }, rien = { defauts: [], avis: "x" };
    const W = J.PIRES_COUTS_MESURES, q = J.dessinsQuote();
    const eur = (m: number) => Math.round(m / 10) / 1e5;
    // Les relectures, dans l'ordre : 0 à 2 l'ordinateur, 3 l'écran du téléphone (sans reprise d'avant).
    const scenarios: [string, (k: number) => boolean, number][] = [["l'écran du téléphone refait", (k) => k === 3, 5], ["chaque dessin refait", (k) => k % 2 === 0, 8]];
    const pire: Record<string, unknown>[] = [];
    for (const [comptage, compter] of [["un jeton pour deux signes", prudentImages], ["un jeton par octet", llm.jetonsAuPlus]] as const) for (const [nom, refuse, n] of scenarios) {
      // 1) Le plafond de la tâche seul : chaque appel part, la toute dernière seconde relecture comprise.
      let k = 0;
      const r = await premierTemps(compter, () => (refuse(k++) ? defaut : rien), { sansAnnonce: true });
      const relectures = r.appels.filter((a) => a.promptKey === "syna-dessin-relecture-1");
      expect(relectures, `${comptage}, ${nom}`).toHaveLength(n);
      expect(r.dessins, `${comptage}, ${nom}`).toHaveLength(n);
      for (const a of r.appels) { expect(a.refus, `${comptage}, ${nom}, ${a.promptKey}`).toBeNull(); expect(a.detail.totalMicro, `${comptage}, ${nom}, ${a.promptKey}`).toBeLessThanOrEqual(r.payload.capMicro - a.deja); }
      for (const x of r.dessins) expect(x.reserve, `${comptage}, ${nom}`).toBeLessThanOrEqual(r.payload.capMicro - x.deja);
      const derniere = relectures.at(-1)!;
      expect(derniere.deja, `${comptage}, ${nom}`).toBe(W.plan + W.juge + n * W.dessin + (n - 1) * W.relecture);
      const d = tr.depensesDeLaTache(r.jobId);
      expect(d.client).toBe(W.plan + W.juge + n * (W.dessin + W.relecture));
      expect(d.studio).toBe(0);
      // 2) Avec la dépense annoncée (le coût probable de la carte) : la tâche s'arrête-t-elle avant de dépasser son double ?
      let k2 = 0;
      const avecAnnonce = await premierTemps(compter, () => (refuse(k2++) ? defaut : rien)).then(() => null, (e: Error) => e);
      const arret = avecAnnonce instanceof tr.DepassementDeLAnnonce ? { avant: (avecAnnonce as InstanceType<typeof tr.DepassementDeLAnnonce>).spentMicro, appel: (avecAnnonce as InstanceType<typeof tr.DepassementDeLAnnonce>).estimateMicro } : null;
      if (avecAnnonce && !arret) throw avecAnnonce;
      pire.push({ scenario: nom, comptage, derniereRelecture: { coutMaxCalcule: eur(derniere.detail.totalMicro), dejaDepense: eur(derniere.deja), plafondDeLaTache: eur(r.payload.capMicro), doubleDeLAnnonce: eur(2 * q.probableMicro!) }, pauseAuDoubleDeLAnnonce: arret ? { dejaDepense: eur(arret.avant), appelSuivant: eur(arret.appel) } : null });
      // Le scénario mesuré le plus courant (l'écran du téléphone refait, cinq fois sur six dans havane-3) ne s'arrête jamais.
      if (nom === "l'écran du téléphone refait") expect(arret, `${comptage}, ${nom}`).toBeNull();
      // Au pire cas (les quatre dessins refusés, chaque appel à son plus cher mesuré), la tâche ne dépasse jamais en
      // silence le double de l'annonce : elle s'arrête avant une relecture du téléphone (sept dessins faits) et SINA demande
      // au client. À l'entrée comptée au plus (un jeton par octet), un dessin plus tôt depuis le 15 décembre 2026, avant la
      // seconde relecture du troisième dessin d'ordinateur : le change (0,929887 au lieu de 0,86) porte sa réserve de 0,376 €
      // à 0,407 €, l'annonce, mesurée en euros le 29 novembre, ne bouge pas (0,863 € déjà dépensés, arrêt à 1,240 €).
      else {
        const faits = comptage === "un jeton par octet" ? 6 : 7;
        expect(arret, `${comptage}, ${nom}`).not.toBeNull();
        expect(arret!.avant, `${comptage}, ${nom}`).toBeGreaterThanOrEqual(W.plan + W.juge + faits * W.dessin + (faits - 1) * W.relecture);
        expect(arret!.avant + arret!.appel).toBeGreaterThan(2 * q.probableMicro!);
      }
    }
    const doc = JSON.parse(fs.readFileSync("docs/studio/plafonds-des-dessins-de-l-accueil.json", "utf8"));
    fs.writeFileSync("docs/studio/plafonds-des-dessins-de-l-accueil.json", `${JSON.stringify({ ...doc, pireCas: pire }, null, 1)}\n`);
  }, 300_000);

  it("la carte ne montre au client que le coût probable des dessins, reprises comprises, en pourcentage de son budget : jamais d'euros, jamais le plafond", async () => {
    const t = await havane();
    const { confirmationText, annonceDuDevis } = await import("@/lib/syna-agent/loop");
    const { coutProbableTu } = await import("@/lib/ai/budget-pct");
    const ctxOutil: any = { user: t.user, conversationId: t.cid, runId: "r", projectId: t.pid, project: loadProject(t.pid) };
    const est = await T.dessinTool.estimate!(ctxOutil, {});
    expect(est).toEqual(J.dessinsQuote());
    expect(annonceDuDevis(est)).toBe(est.probableMicro);
    const carte = await fr(() => confirmationText(T.dessinTool, {}, ctxOutil, t.user.id, t.pid, est));
    expect(carte).toContain(`Coût probable : ${await fr(async () => coutProbableTu(t.user.id, est.probableMicro!, t.pid))}.`);
    expect(carte).toMatch(/de ton budget IA du mois/);
    expect(carte).not.toMatch(/€|au plus|plafond|fourchette|À ma charge/i);
  }, 60_000);

  it("le plan lit la stratégie choisie (« L'appartenance ») et ses limites", async () => {
    const t = await havane();
    const d = J.dossierDuDessin(loadProject(t.pid), journeyOf(t.cid));
    expect(d).toContain("STRATÉGIE MARKETING CHOISIE PAR LE CLIENT");
    expect(d).toMatch(/- L'angle : L’appartenance/);
    expect(d).toContain("LIMITES DE CETTE STRATÉGIE");
    expect(d).toContain("Aucune personne dans une image sans photo fournie par le client ou son accord écrit.");
    expect(d).toContain("Aucun ordre donné au lecteur dans les accroches.");
    expect(d).toMatch(/« Le sac Garonne » : a sa vraie photo/);
    const src = fs.readFileSync("src/lib/syna-agent/dessin/job.ts", "utf8");
    expect(src).toContain('const dossier = dossierDuDessin(p, j, { consigne: a.consigne, retouches: a.phase === "suite" ? a.retouches : null });');
    expect(src).toMatch(/promptKey: "syna-dessin-plan-1", prompt: dossier,/);
    expect(src).toMatch(/promptKey: "syna-dessin-juge-1", prompt: `DOSSIER DU PROJET :\\n\$\{dossier\}/);
  }, 60_000);

  // La suite reprend telles quelles les tâches des dessins d'aujourd'hui (le seul premier écran du téléphone) et les plus
  // anciennes (six écrans, ou deux dessins du téléphone).
  for (const [quoi, telephone] of [["le premier écran du téléphone", ["tel-1"]], ["six écrans (tâche plus ancienne)", ["tel-1", "tel-2", "tel-3", "tel-4", "tel-5", "tel-6"]], ["deux dessins du téléphone (tâche plus ancienne)", ["4-tel-haut", "5-tel-bas"]]] as const)
  it(`la suite part des dessins validés (${quoi}) : le plan, le juge et les dessins ne repartent pas ; les photos et le code, oui`, async () => {
    const t = await havane();
    const src = id(), suite = id();
    const asset = async (n: string) => (await saveAsset({ projectId: t.pid, userId: t.user.id, data: await sharp({ create: { width: 64, height: 96, channels: 3, background: { r: 200, g: 190, b: 170 } } }).png().toBuffer(), name: `${n}.png`, mime: "image/png", role: "dessin", origin: "generated" } as never)).id;
    const cp: Record<string, unknown> = { plan: planLong(), juge: { corrections: [], avis: "Rien d'inventé." } };
    for (const n of ["1-haut", "2-milieu", "3-bas", ...telephone]) cp[`dessin:${n}`] = await asset(n);
    const resultat = { etape: "dessins", plan: { idee: "x", sections: ["a"] }, juge: { corrections: 0, avis: "x" }, dessins: Object.values(cp).slice(2) };
    run("INSERT INTO jobs(id,user_id,project_id,type,label,payload,status,run_at,created_at,updated_at,finished_at,checkpoint,result) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)", src, t.user.id, t.pid, J.SINA_DESSIN_JOB, "Dessins", JSON.stringify({ projectId: t.pid, phase: "dessins", consigne: "Plus chaleureux" }), "done", now(), now(), now(), now(), JSON.stringify(cp), JSON.stringify(resultat));
    // SINA voit les dessins qui attendent sa réponse ; la carte de la suite ne compte que les photos et le code.
    expect(T.dessinsAValider(t.pid)).toMatchObject({ id: src, payload: { consigne: "Plus chaleureux" } });
    const ctxOutil: any = { user: t.user, conversationId: t.cid, runId: `run-${suite}`, projectId: t.pid, project: loadProject(t.pid) };
    expect(T.dessinTool.estimate!(ctxOutil, { suite: true })).toEqual(J.suiteQuote(J.PHOTOS_ACCUEIL));
    expect(T.dessinTool.estimate!(ctxOutil, {})).toEqual(J.dessinsQuote());

    const q = J.suiteQuote(J.PHOTOS_ACCUEIL);
    const payload = { projectId: t.pid, userId: t.user.id, conversationId: t.cid, runId: `run-${suite}`, capMicro: q.maxMicro, annonceMicro: q.probableMicro, consigne: "Plus chaleureux", phase: "suite", depuis: src, retouches: "Le titre plus grand." };
    const vus: string[] = [];
    llm.mesureDesAppels.compter = compteurPrudent;
    llm.mesureDesAppels.repondre = (m) => {
      vus.push(m.promptKey ?? "");
      if (m.promptKey === "syna-dessin-fidele-1") return { fidele: true, defaut: "" };
      if (m.promptKey === "syna-dessin-relecture-1") throw new Error("un dessin a été relu dans la suite");
      throw new Error("ARRET_DE_MESURE");
    };
    images.dessins = []; images.photos = 0;
    images.avant = () => { throw new Error("un dessin a été refait"); };
    const ctx = contexte(t, suite, payload);
    try {
      const e = await fr(() => tr.withTrace({ jobId: suite, projectId: t.pid, costCapMicro: payload.capMicro, annonceMicro: payload.annonceMicro }, () => J.runDessinJob(ctx))).then(() => null, (x: Error) => x);
      expect(e?.message).toBe("ARRET_DE_MESURE");
      // Ni plan, ni juge, ni dessin : repris de la tâche des dessins.
      expect(vus).not.toContain("syna-dessin-plan-1");
      expect(vus).not.toContain("syna-dessin-juge-1");
      expect(images.dessins).toHaveLength(0);
      expect(ctx.etapes().plan).toEqual(cp.plan);
      expect(ctx.etapes()["dessin:3-bas"]).toBe(cp["dessin:3-bas"]);
      expect(J.dessinsDuTelephone(ctx.etapes())).toEqual([...telephone]);
      for (const n of telephone) expect(ctx.etapes()[`dessin:${n}`]).toBe(cp[`dessin:${n}`]);
      // Les photos et le code, oui.
      expect(images.photos).toBe(J.PHOTOS_ACCUEIL);
      expect(vus).toContain("syna-dessin-code-1");
    } finally { delete llm.mesureDesAppels.compter; delete llm.mesureDesAppels.repondre; images.avant = null; }
  }, 120_000);

  it("site.dessin.voir, tâche d'aujourd'hui : les trois dessins de l'ordinateur et, à côté, le seul écran du téléphone dans son cadre ; SINA dit en une phrase que le reste du téléphone est vérifié sur le vrai site", async () => {
    const t = await havane();
    const src = id();
    const ids: string[] = [];
    for (const n of ["1-haut", "2-milieu", "3-bas", "tel-1"]) ids.push((await saveAsset({ projectId: t.pid, userId: t.user.id, data: await sharp({ create: { width: 64, height: 96, channels: 3, background: { r: 200, g: 190, b: 170 } } }).png().toBuffer(), name: `${n}.png`, mime: "image/png", role: "dessin", origin: "generated" } as never)).id);
    run("INSERT INTO jobs(id,user_id,project_id,type,label,payload,status,run_at,created_at,updated_at,finished_at,result) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)", src, t.user.id, t.pid, J.SINA_DESSIN_JOB, "Dessins", JSON.stringify({ projectId: t.pid, phase: "dessins" }), "done", now(), now(), now(), now(), JSON.stringify({ etape: "dessins", plan: { idee: "x", sections: ["Ouverture", "Les sacs"] }, juge: { corrections: 0, avis: "x" }, dessins: ids }));
    const ctxOutil: any = { user: t.user, conversationId: t.cid, runId: "r", projectId: t.pid, project: loadProject(t.pid) };
    const r: any = await fr(async () => T.dessinVoirTool.run(ctxOutil, {}));
    expect(r.data.images.map((x: any) => x.appareil)).toEqual(["ordinateur", "ordinateur", "ordinateur", "telephone"]);
    expect(r.data.images[3].label).toBe("Téléphone : le premier écran (le reste du téléphone est vérifié sur le vrai site)");
    // La phrase, une seule, dans le résultat joint par le Studio (résumé et consigne) et dans la consigne de fin de tâche.
    expect(r.summary).toContain(T.PHRASE_DU_TELEPHONE);
    expect(r.hint.startsWith(T.CONSIGNE_DU_TELEPHONE)).toBe(true);
    expect(T.PHRASE_DU_TELEPHONE).toMatch(/vérifie sur le vrai site/);
    const { AVANT_LA_SUITE_DES_DESSINS } = await import("@/lib/syna-agent/loop");
    expect(AVANT_LA_SUITE_DES_DESSINS).toContain("si un seul écran du téléphone est dessiné, dis-lui en une phrase que le reste du téléphone sera vérifié sur le vrai site, une fois codé");
    for (const x of [r.summary, ...r.data.images.map((i: any) => i.label)]) expect(x).not.toMatch(/maquette|€/i);
    // SINA voit l'écran du téléphone avec les trois de l'ordinateur.
    const A = await import("@/lib/syna-agent/attachments");
    expect((await A.accueilDessineImages(t.pid)).map((x) => x.label).at(-1)).toMatch(/téléphone, le premier écran seul/);
    // L'écran : le seul écran du téléphone dans son cadre, à côté des dessins de l'ordinateur (en dessous sur téléphone).
    const ui = fs.readFileSync("src/components/studio/syna-thread.tsx", "utf8");
    const bloc = ui.slice(ui.indexOf("function DessinsDeLAccueil"), ui.indexOf("function EventLine"));
    expect(bloc).toContain('{groupe("telephone").length === 1 ? <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_280px] sm:items-start" data-syna-dessins-cote-a-cote>');
    expect(bloc).toContain('t("Sur téléphone, le premier écran", "On phone, the first screen")');
    expect(bloc).toContain('t("Le reste du téléphone est vérifié sur le vrai site, une fois codé.", "The rest of the phone is checked on the real site, once coded.")');
    expect(bloc).toContain('tous.length === 1 ? t("Le premier écran", "The first screen")');
    expect(bloc).toContain("rounded-[2.2rem] border-[10px] border-neutral-900");
  }, 60_000);

  it("site.dessin.voir, tâche plus ancienne à six écrans : les dessins en grand, ordinateur puis téléphone, sans « maquette » ; SINA attend la réponse avant la suite", async () => {
    const t = await havane();
    const src = id();
    const ids: string[] = [];
    for (const n of ["1-haut", "2-milieu", "3-bas", "tel-1", "tel-2", "tel-3", "tel-4", "tel-5", "tel-6"]) ids.push((await saveAsset({ projectId: t.pid, userId: t.user.id, data: await sharp({ create: { width: 64, height: 96, channels: 3, background: { r: 200, g: 190, b: 170 } } }).png().toBuffer(), name: `${n}.png`, mime: "image/png", role: "dessin", origin: "generated" } as never)).id);
    run("INSERT INTO jobs(id,user_id,project_id,type,label,payload,status,run_at,created_at,updated_at,finished_at,result) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)", src, t.user.id, t.pid, J.SINA_DESSIN_JOB, "Dessins", JSON.stringify({ projectId: t.pid, phase: "dessins" }), "done", now(), now(), now(), now(), JSON.stringify({ etape: "dessins", plan: { idee: "x", sections: ["Ouverture", "Les sacs"] }, juge: { corrections: 0, avis: "x" }, dessins: ids }));
    const ctxOutil: any = { user: t.user, conversationId: t.cid, runId: "r", projectId: t.pid, project: loadProject(t.pid) };
    const r: any = await fr(async () => T.dessinVoirTool.run(ctxOutil, {}));
    expect(r.ok).toBe(true);
    expect(r.data.etape).toBe("dessins");
    expect(r.data.images.map((x: any) => x.appareil)).toEqual(["ordinateur", "ordinateur", "ordinateur", ...Array(6).fill("telephone")]);
    expect(r.data.images.every((x: any) => typeof x.href === "string" && x.href.length > 0)).toBe(true);
    for (const x of [r.summary, ...r.data.images.map((i: any) => i.label)]) expect(x).not.toMatch(/maquette/i);
    expect(r.summary).toMatch(/^Les dessins de ton accueil : 2 sections/);
    expect(r.summary).toMatch(/Rien n'est encore codé : dis-moi si c'est bon, ou ce que tu veux changer, avec tes mots\./);
    expect(r.hint).toMatch(/site\.dessiner avec suite:true/);
    expect(r.hint).toMatch(/Ne dis jamais « maquette »/);
    expect(r.summary).not.toContain(T.PHRASE_DU_TELEPHONE);
    // SINA voit tous les dessins (chaque écran du téléphone aussi) avant d'en parler ; un écran réduit à 768 px de haut.
    const A = await import("@/lib/syna-agent/attachments");
    const vus = await A.accueilDessineImages(t.pid);
    expect(vus.map((x) => x.label)).toEqual([expect.stringMatching(/dessin 1\/3 sur ordinateur/), expect.stringMatching(/dessin 2\/3/), expect.stringMatching(/dessin 3\/3/), ...Array.from({ length: 6 }, (_x, k) => expect.stringMatching(new RegExp(`téléphone, écran ${k + 1}/6`)))]);
    expect(A.ECRAN_DU_TELEPHONE_POUR_SINA).toBe(768);
    expect(fs.readFileSync("src/lib/syna-agent/attachments.ts", "utf8")).toContain("resize(ECRAN_DU_TELEPHONE_POUR_SINA, ECRAN_DU_TELEPHONE_POUR_SINA, { fit: \"inside\" })");
    // À la fin de la tâche des dessins, le Studio lui dit d'attendre la réponse du client.
    const { AVANT_LA_SUITE_DES_DESSINS } = await import("@/lib/syna-agent/loop");
    expect(AVANT_LA_SUITE_DES_DESSINS).toMatch(/Rien n'est codé : seulement après sa réponse, site\.dessiner avec suite:true/);
    expect(fs.readFileSync("src/lib/syna-agent/loop.ts", "utf8")).toContain("? AVANT_LA_SUITE_DES_DESSINS : \"\"");
    // L'écran : les dessins entiers (jamais rognés), ordinateur puis téléphone, à agrandir, en français et en anglais.
    const ui = fs.readFileSync("src/components/studio/syna-thread.tsx", "utf8");
    expect(ui).toContain('c.data?.etape === "dessins" && Array.isArray(c.data?.images) && c.data.images.length > 0 && <DessinsDeLAccueil images={c.data.images} />');
    expect(ui).toContain('t("Les dessins de ton accueil", "Your home page drawings")');
    expect(ui).toContain('t("Agrandir", "Enlarge")');
    expect(ui).toContain("data-syna-dessin-agrandi");
    const bloc = ui.slice(ui.indexOf("function DessinsDeLAccueil"), ui.indexOf("function EventLine"));
    expect(bloc).not.toMatch(/maquette|object-cover/i);
    // Les écrans du téléphone : chacun dans un cadre de téléphone, côte à côte et dans l'ordre, en défilement horizontal
    // sur téléphone, à une taille lisible ; chacun s'agrandit.
    expect(bloc).toContain('t("Sur téléphone, écran par écran, dans l\'ordre", "On phone, screen by screen, in order")');
    expect(bloc).toContain('className="-mx-1 flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-2 sm:snap-none sm:flex-wrap sm:overflow-visible" data-syna-ecrans-telephone');
    expect(bloc).toContain('className="w-[260px] shrink-0 snap-start sm:w-[280px]" data-syna-ecran-telephone');
    expect(bloc).toContain("rounded-[2.2rem] border-[10px] border-neutral-900");
    expect(bloc).toContain('{groupe("telephone").map(ecran)}');
    expect(bloc).toContain("onClick={() => setGrand(x)}");
  }, 60_000);

  it("la notice : le premier temps s'arrête après les dessins ; la suite seulement après sa réponse, sur une nouvelle carte", () => {
    expect(T.dessinTool.description).toMatch(/et ça S'ARRÊTE : aucune photo du site ni code/);
    expect(T.dessinTool.description).toMatch(/SECOND TEMPS \(suite:true\), seulement après sa réponse aux dessins/);
    expect(T.dessinTool.description).toMatch(/le plan, le juge et les dessins ne sont ni refaits ni repayés/);
    expect(T.dessinTool.description).toMatch(/le dessin n'est pas redessiné, le code prend ses retouches/);
  });
});
