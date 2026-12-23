/**
 * LE PRIX DES TROIS TEMPS DU SITE, sans aucun appel (23 décembre 2026) : le travail ne s'arrête jamais pour rien (des appels partis ensemble
 * mettent de côté bien plus qu'ils ne coûteront), il s'arrête vraiment quand la dépense va dépasser le double de l'annonce, et chaque temps
 * va au bout au prix annoncé, puis au pire cas, sous son plafond.
 */
import sharp from "sharp";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { PLAN_BOUTIQUE, PLAN_SERVICES, repondre } from "./site-dessine-atelier";

vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (["anthropic", "openai"].includes(p) ? "cle-de-test-1234567890abcdef" : null) }));
/** Chaque image passe le même contrôle que chez le fournisseur (sa réserve sous le plafond), puis coûte ce que dit l'essai. */
const images = vi.hoisted(() => ({ avant: null as null | ((x: { prompt: string; references: { role: string }[]; aspect: string }) => Promise<void>) }));
vi.mock("@/lib/ai/media-providers", async (orig) => {
  const png = (w: number, h: number) => sharp({ create: { width: w, height: h, channels: 3, background: "#b9a48f" } }).png().toBuffer();
  return { ...(await orig<object>()), aiSitePageMockup: async (_c: unknown, x: never) => { await images.avant?.(x); return png(256, 384); }, aiSitePhoto: async (_c: unknown, x: never) => { await images.avant?.(x); return png(256, 256); } };
});
const { client, E, fr, J, now, one, outil, run, id, T, tache, tr } = await import("./site-dessine-client"), billing = await import("@/lib/billing"), { sonTour } = await import("@/lib/syna-agent/dessin/outils-de-tache"), Q = await import("@/lib/syna-agent/dessin/couts"), { loadProject } = await import("@/lib/projects");
const MP = await import("@/lib/ai/media-providers"), { mockupImageRoute } = await import("@/lib/syna-agent/mockup-code/tools"), { jobSpentMicro } = await import("@/lib/syna-agent/budget");
type Client = import("./site-dessine-client").Client;

describe("plusieurs appels en même temps, chacun à son tour", () => {
  let c: Client;
  beforeAll(async () => { c = await client(false); }, 60_000);
  const travail = () => { const jobId = id(); run("INSERT INTO jobs(id,user_id,project_id,type,label,payload,status,run_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)", jobId, c.uid, c.pid, J.SINA_DESSIN_JOB, "Essai", "{}", "running", now(), now(), now()); return jobId; };
  /** Un appel comme les vrais : il met de côté son maximum, prend son temps, puis se règle à son vrai prix. */
  const appel = (jobId: string, vrai: number, o: { ouverts: { n: number; max: number } }) => async () => { const rid = billing.reserve(c.uid, 400_000, { task: "strategy", provider: "anthropic", model: "essai", projectId: c.pid, jobId } as never); o.ouverts.max = Math.max(o.ouverts.max, ++o.ouverts.n); await new Promise((r) => setTimeout(r, 40)); o.ouverts.n--; billing.settle(rid, vrai, null as never, "essai"); return vrai; };
  const lancer = async (vrai: number, tour: boolean) => { const jobId = travail(), ouverts = { n: 0, max: 0 }, t = { ctx: { job: { id: jobId } }, capMicro: 3_000_000 } as never; const un = appel(jobId, vrai, { ouverts }); const l = await tr.withTrace({ jobId, projectId: c.pid, costCapMicro: 3_000_000, annonceMicro: 500_000 }, () => Promise.allSettled(Array.from({ length: 6 }, () => (tour ? sonTour(t, 400_000, un) : un())))); tr.arretParLAnnonce(jobId); return { l, ouverts, pris: jobSpentMicro(jobId) }; };

  it("six appels à 0,03 € l'un, annoncés 0,50 € : sans tour, le travail s'arrêtait pour rien ; chacun à son tour, tout se fait", async () => {
    const avant = await lancer(30_000, false);
    expect(avant.l.filter((x) => x.status === "rejected").length).toBeGreaterThan(0);
    const { l, ouverts, pris } = await lancer(30_000, true);
    expect(l.map((x) => x.status)).toEqual(Array(6).fill("fulfilled"));
    expect(ouverts.max).toBe(2); // Deux réserves de 0,40 € tiennent sous le double de l'annonce (1 €), pas trois.
    expect(pris).toBe(180_000);
  });
  it("une vraie dépense au-delà du double de l'annonce s'arrête toujours : jamais en silence", async () => {
    const { l, pris } = await lancer(380_000, true), refus = l.filter((x) => x.status === "rejected") as PromiseRejectedResult[];
    expect(refus.length).toBeGreaterThan(0);
    expect(refus[0].reason).toBeInstanceOf(tr.DepassementDeLAnnonce);
    expect(pris).toBeLessThanOrEqual(1_000_000);
  });
});

describe("chaque temps va au bout sous son prix", () => {
  const PRIX: Record<string, keyof typeof Q.DESSIN_COUTS> = { "syna-dessin-plan-1": "plan", "syna-dessin-juge-1": "juge", "syna-dessin-relecture-1": "relecture", "syna-dessin-plan-pages-1": "planPages", "syna-dessin-planche-1": "planchePhotos", "syna-dessin-photo-relecture-1": "relecturePhoto", "syna-dessin-code-accueil-1": "code", "syna-dessin-code-page-1": "codePage", "syna-dessin-corriger-1": "corriger", "syna-dessin-mots-1": "mots", "syna-dessin-fiches-1": "fiches", "syna-dessin-juge-fiches-1": "jugeFiches", "syna-dessin-regard-1": "regard", "syna-dessin-ajout-1": "planAjout", "syna-dessin-juge-ajout-1": "juge", "syna-dessin-retouche-1": "retouche", "syna-dessin-juge-retouche-1": "juge" };
  type Appel = { cle: string; deja: number; reserve: number };
  /** Un temps, chaque appel inscrit à son prix (`fois` : le probable, ou plus cher) ; chaque départ vérifie sa réserve comme le vrai Studio. */
  async function temps(c: Client, phase: "dessins" | "pages" | "site", atelier: Pick<ReturnType<typeof repondre>, "reponse">, o: { fois: number; annonce: boolean }) {
    return compter(c, { phase }, T.quoteDuTemps(loadProject(c.pid), phase === "dessins" ? "accueil" : phase, { conversationId: c.cid }), id(), atelier, o);
  }
  async function compter(c: Client, demande: Parameters<typeof tache>[1], q: { probableMicro?: number; maxMicro: number }, jobId: string, atelier: Pick<ReturnType<typeof repondre>, "reponse">, o: { fois: number; annonce: boolean }) {
    const p = Q.coutsProbables(), appels: Appel[] = [], refus: string[] = [];
    const depense = (cle: string, cout: number, reserve: number) => { appels.push({ cle, deja: jobSpentMicro(jobId), reserve }); tr.recordCall({ userId: c.uid, projectId: c.pid, jobId, task: "strategy", provider: "anthropic", requestedModel: "essai", unit: "tokens", costMicro: Math.round(cout * o.fois), status: "ok", promptKey: cle }); };
    images.avant = async (x) => { const reserve = MP.photoRequestMaxMicro(mockupImageRoute(), { prompt: MP.imageReferencePrompt(x.prompt, x.references.map((r) => r.role)), references: x.references.length, aspect: x.aspect as never, quality: "high" }); tr.assertUnderCostCap(reserve); depense("image", /Photo de site pour la marque/.test(x.prompt) ? p.image : p.dessin, reserve); };
    const reponse = (m: Parameters<typeof atelier.reponse>[0]) => { if (m.refus) { refus.push(`${m.promptKey} : ${m.refus.message}`); return undefined; } const r = atelier.reponse(m); depense(m.promptKey!, p[PRIX[m.promptKey!]], m.detail.totalMicro); return r; };
    try { const { res } = await tache(c, demande, { reponse }, { jobId, capMicro: q.maxMicro, ...(o.annonce ? { annonceMicro: q.probableMicro! } : {}) }); return { q, res, appels, refus, pris: jobSpentMicro(jobId) }; } finally { images.avant = null; }
  }
  const eur = (m: number) => Math.round(m / 1e4) / 100;

  for (const [nom, services] of [["une boutique", false], ["une entreprise de services", true]] as const) it(`${nom} : au prix annoncé, les trois temps se font sans jamais s'arrêter ; ce qu'ils prennent ressemble à l'annonce`, async () => {
    const c = await client(services), plan = services ? PLAN_SERVICES : PLAN_BOUTIQUE;
    for (const phase of ["dessins", "pages", "site"] as const) {
      const r = await temps(c, phase, repondre(plan), { fois: 1, annonce: true });
      expect(r.refus, phase).toEqual([]);
      for (const a of r.appels) expect(a.deja + a.reserve, `${phase}, ${a.cle}`).toBeLessThanOrEqual(Math.min(r.q.maxMicro, 2 * r.q.probableMicro!));
      // Ni trop peu (le client croirait le site plus cher qu'il n'est), ni trop : de la moitié à l'annonce entière, sans reprise.
      expect(r.pris / r.q.probableMicro!, `${phase} : pris ${eur(r.pris)} € pour ${eur(r.q.probableMicro!)} € annoncés`).toBeGreaterThan(0.5);
      expect(r.pris / r.q.probableMicro!, phase).toBeLessThanOrEqual(1.05);
    }
    expect(E.tempsSuivant(E.siteDessine(c.pid))).toBe("fini");
  }, 240_000);

  it("au pire cas (chaque dessin et chaque photo refusés une fois, chaque page à reprendre, chaque appel un cinquième plus cher), le plafond laisse partir le dernier appel", async () => {
    const c = await client(false);
    const partout = () => { const a = repondre(PLAN_BOUTIQUE, { regard: () => [{ partie: 1, quoi: "La photo touche le texte.", corriger: "Plus d'espace." }] }), vus = new Set<string>(); return { appels: a.appels, reponse: (m: Parameters<typeof a.reponse>[0]) => { const r = a.reponse(m), cle = `${m.promptKey}:${(m.prompt ?? "").slice(0, 600)}`; if (m.promptKey === "syna-dessin-relecture-1" && !vus.has(cle)) { vus.add(cle); return { defauts: [{ regle: "texte", detail: "Le titre est mal écrit." }], avis: "À refaire." }; } if (m.promptKey === "syna-dessin-photo-relecture-1" && !vus.has(cle)) { vus.add(cle); return { note: 6, fidele: true, grave: false, defauts: ["Trop sombre."], avis: "À refaire." }; } return r; } } as ReturnType<typeof repondre>; };
    for (const phase of ["dessins", "pages", "site"] as const) {
      const r = await temps(c, phase, partout(), { fois: 1.2, annonce: false });
      expect(r.refus, phase).toEqual([]);
      expect(r.pris, `${phase} : pris ${eur(r.pris)} € sur ${eur(r.q.maxMicro)} €`).toBeLessThanOrEqual(r.q.maxMicro);
    }
    expect(E.tempsSuivant(E.siteDessine(c.pid))).toBe("fini");
  }, 240_000);

  it("un petit travail ne s'arrête pas pour rien non plus : une page, une partie ou une fiche de plus, un changement, même avec une reprise de chaque chose", async () => {
    const c = await client(false), a = repondre(PLAN_BOUTIQUE); for (const phase of ["dessins", "pages", "site"] as const) await tache(c, { phase }, a);
    /** Le geste de SINA, à son prix annoncé ; `reprises` : le dessin et la photo refusés une fois, et une partie à reprendre après le regard. */
    const geste = async (args: Record<string, unknown>, reprises: boolean) => {
      const q = (await fr(async () => T.dessinTool.estimate!(outil(c), args as never)))!, r = await fr(async () => T.dessinTool.run(outil(c), args as never)) as { ok: boolean; summary: string; jobs?: string[] };
      expect(r.ok, r.summary).toBe(true);
      const { projectId: _p, userId: _u, conversationId: _c, runId: _r, capMicro: _m, ...demande } = JSON.parse(one<{ payload: string }>("SELECT payload FROM jobs WHERE id=?", r.jobs![0])!.payload), vus = new Set<string>();
      const b = repondre(PLAN_BOUTIQUE, { retouche: { compris: "Il veut un titre plus court.", changements: [{ page: "les-ateliers", section: 1, nouvelle: { ...PLAN_BOUTIQUE.sections[3], textes: ["Le samedi, à l'atelier."] } }], ajouts: null, dessins: [] }, ...(reprises ? { regard: () => [{ partie: 1, quoi: "La photo touche le texte.", corriger: "Plus d'espace." }] } : {}) });
      const x = await compter(c, demande, q, r.jobs![0], { reponse: (m) => { const y = b.reponse(m), cle = `${m.promptKey}:${(m.prompt ?? "").slice(0, 600)}`; if (!reprises || m.refus || vus.has(cle)) return y; vus.add(cle); return m.promptKey === "syna-dessin-relecture-1" ? { defauts: [{ regle: "texte", detail: "Le titre est mal écrit." }], avis: "À refaire." } : m.promptKey === "syna-dessin-photo-relecture-1" ? { note: 6, fidele: true, grave: false, defauts: ["Trop sombre."], avis: "À refaire." } : y; } }, { fois: 1, annonce: true });
      const nom = `${JSON.stringify(args).slice(0, 60)}${reprises ? ", avec reprises" : ""} : pris ${eur(x.pris)} € pour ${eur(q.probableMicro!)} € annoncés`;
      expect(x.refus, nom).toEqual([]);
      // Le premier appel part toujours ; chacun des suivants tient sous le double de l'annonce, sa réserve entière comprise.
      for (const y of x.appels.filter((z) => z.deja)) expect(y.deja + y.reserve, `${nom}, ${y.cle}`).toBeLessThanOrEqual(2 * q.probableMicro!);
      if (!reprises) expect(x.pris / q.probableMicro!, nom).toBeGreaterThan(0.5);
    };
    const { createProduct } = await import("@/lib/products/catalog");
    for (const reprises of [false, true]) {
      await geste({ ajout: { quoi: "une page pour mes ateliers", nom: reprises ? "Les ateliers du soir" : "Les ateliers" } }, reprises);
      if (!reprises) await geste({ retouches: "un titre plus court" }, reprises);
      await geste({ temps: "site" }, reprises);
      await geste({ ajout: { quoi: "mes délais de livraison", page: "home", nom: "La livraison" } }, reprises); await geste({ temps: "site" }, reprises);
      const titre = reprises ? "Vase haut" : "Vase bas"; createProduct(c.pid, { title: titre, price: 4100, status: "active", images: [], categories: ["Maison"], description_html: "<p>Grès brut.</p>" } as never);
      await geste({ fiches: [titre] }, reprises);
    }
  }, 240_000);

  it("coupé en route puis relancé : ce qui est fait est repris tel quel, seul le reste est payé, et le prix de la reprise le dit", async () => {
    const c = await client(false), a = repondre(PLAN_BOUTIQUE), p = loadProject(c.pid);
    const q = T.quoteDuTemps(p, "accueil"); let jobId = "";
    await expect(tache(c, { phase: "dessins" }, a, { capMicro: q.maxMicro, etape: (k) => { if (k === "dessin:2-milieu") throw new Error("La machine a redémarré."); } }).then((x) => { jobId = x.jobId; })).rejects.toThrow("redémarré");
    const coupe = T.dessinCoupe(c.pid)!; jobId = coupe.id;
    expect(coupe.etapes).toEqual(expect.arrayContaining(["plan", "juge", "dessin:1-haut"]));
    expect(T.ouArrete(coupe.etapes)).toMatch(/le plan des pages, sa relecture, des dessins/);
    const est = await fr(async () => T.dessinTool.estimate!(outil(c), { relancer: true }));
    expect(est!.probableMicro!).toBeLessThanOrEqual(q.probableMicro!);
    const avant = a.appels.length, cp = JSON.parse((await import("@/lib/db")).one<{ checkpoint: string }>("SELECT checkpoint FROM jobs WHERE id=?", jobId)!.checkpoint);
    const { res } = await tache(c, { phase: "dessins" }, a, { jobId, checkpoint: cp });
    expect(res.dessins).toHaveLength(4);
    expect(a.appels.slice(avant).map((x) => x.cle)).not.toContain("syna-dessin-plan-1");
    expect(a.appels.filter((x) => x.cle === "syna-dessin-juge-1")).toHaveLength(1);
  }, 120_000);
});
