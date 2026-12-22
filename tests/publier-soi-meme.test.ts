/** Publier soi-même, sans IA (22 décembre 2026) : écrire, dire « c'est publié », revenir en arrière, copier, retirer et remettre. */
import { describe, expect, it } from "vitest";

describe("Publier soi-même", async () => {
  const { createUser } = await import("@/lib/auth");
  const { id, now, one, run, all } = await import("@/lib/db");
  const { grantProjectPlan } = await import("./communication-choice-fixture");
  const { loadProject } = await import("@/lib/projects");
  const { seedImageFixture } = await import("./image-v2-fixtures");
  const s = await import("@/lib/social-v2/soi-meme");
  const { saveAsset } = await import("@/lib/library"); const sharp = (await import("sharp")).default;
  const { runWithLang } = await import("@/lib/i18n-server");
  const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
  const JOUR = 86_400_000;
  const projet = async () => { const u = await createUser(`soi-${Date.now()}-${Math.random()}@test.fr`, "motdepasse-test", "A"); const pid = seedImageFixture(u.id, "cosmetic"); grantProjectPlan(pid, "dominer"); const a = await saveAsset({ projectId: pid, userId: u.id, data: await sharp({ create: { width: 900, height: 1100, channels: 3, background: "#b98a5a" } }).jpeg().toBuffer(), name: "ma-photo.jpg", mime: "image/jpeg", origin: "upload", role: "original" }); return { u, p: Object.assign(loadProject(pid), { photo: a.id }) }; };
  const etat = (x: string) => one<any>("SELECT * FROM posts WHERE id=?", x);
  // La photo du client, importée comme il le fait : elle doit pouvoir partir telle quelle.
  const saisie = (p: { id: string; photo?: string }, plus: object = {}) => ({ cle: id() + "abcd", networks: ["facebook"] as any, title: "Un moment pour soi", caption: "Le soir, la lumière baisse et la peau se repose.", hashtags: "peau, soir  douceur", link: null, media: [p.photo!], at: null, brouillon: false, ...plus });

  it("deux réseaux, un seul contenu, et un double envoi ne crée rien de plus", async () => {
    const { u, p } = await projet(), x = saisie(p, { networks: ["facebook", "pinterest"] });
    const a = fr(() => s.creerSoiMeme(p, u.id, x)), b = fr(() => s.creerSoiMeme(p, u.id, x));
    expect(b.ids).toEqual(a.ids); expect(a.ids).toHaveLength(2);
    expect(all("SELECT id FROM posts WHERE project_id=? AND caption LIKE '%la peau se repose%'", p.id)).toHaveLength(2);
    expect(a.aCorriger).toEqual([]); expect(a.ids.map((y) => etat(y).status)).toEqual(["approved", "approved"]);
    expect(new Set(a.ids.map((y) => etat(y).group_id)).size).toBe(1);
    expect(etat(a.ids[0]).hashtags).toMatch(/^#peau #soir/);
    expect(one<{ n: number }>("SELECT COUNT(*) n FROM ai_calls WHERE project_id=?", p.id)!.n).toBe(0);
  });
  it("un brouillon reste un brouillon", async () => {
    const { u, p } = await projet(), r = fr(() => s.creerSoiMeme(p, u.id, saisie(p, { brouillon: true, caption: "" })));
    expect(["draft", "review"]).toContain(etat(r.ids[0]).status);
  });
  it("« c'est publié » puis « je ne l'ai pas publiée » : l'état d'avant revient", async () => {
    const { u, p } = await projet(), { ids: [x] } = fr(() => s.creerSoiMeme(p, u.id, saisie(p))), avant = etat(x).status;
    fr(() => s.marquerPubliee(p, x, "https://exemple.test/p/1"));
    expect(etat(x)).toMatchObject({ status: "published", remote_url: "https://exemple.test/p/1" }); expect(etat(x).published_at).toBeGreaterThan(now() - 60_000);
    fr(() => s.annulerPubliee(p, x));
    expect(etat(x)).toMatchObject({ status: avant, remote_url: null });
  });
  it("copier pour un autre réseau : une seconde fiche, la première intacte", async () => {
    const { u, p } = await projet(), { ids: [x] } = fr(() => s.creerSoiMeme(p, u.id, saisie(p, { at: now() + 2 * JOUR }))), avant = etat(x);
    const c = fr(() => s.copierPourReseau(p, x, "instagram"));
    expect(etat(c.id)).toMatchObject({ network: "instagram", caption: avant.caption }); expect(etat(x)).toEqual(avant);
  });
  it("planifier deux fois les mêmes jours ne double rien, et ne dépasse jamais le forfait", async () => {
    const { p } = await projet(), { createPlanV2 } = await import("@/lib/social-v2/planner"), { PLANS } = await import("@/lib/plans"), { planOfProject } = await import("@/lib/plan-gates");
    const max = PLANS[planOfProject(p.id)!].postsPerDay, jour = new Date(now() + 2 * JOUR).toISOString().slice(0, 10);
    const demande = (slots: string[]) => fr(() => createPlanV2(p, { startDate: jour, days: 3, perDay: slots.length, slots, timezone: "Europe/Paris", platforms: [{ platform: "instagram" }, { platform: "facebook" }] }, { completer: true }));
    const heures = ["09:00", "12:00", "18:00"].slice(0, max), un = demande(heures), deux = demande(heures), trois = demande(["21:00"]);
    expect(un.created).toBe(3 * max); expect(deux.created).toBe(0); expect(deux.warnings.join(" ")).toMatch(/rien n'a été ajouté/);
    expect(trois.created).toBe(0); // autre heure, mais le jour a déjà son compte
    expect(one<{ n: number }>("SELECT COUNT(*) n FROM posts WHERE project_id=? AND plan_id IS NOT NULL AND engine='v2' AND status='planned'", p.id)!.n).toBe(3 * max);
  });
  it("supprimer, puis remettre : tout revient comme avant", async () => {
    const { u, p } = await projet(), { ids: [x] } = fr(() => s.creerSoiMeme(p, u.id, saisie(p, { at: now() + 3 * JOUR }))), avant = etat(x);
    fr(() => s.retirerPublication(p, x)); expect(etat(x).status).toBe("cancelled");
    fr(() => s.remettrePublication(p, x)); expect(etat(x)).toMatchObject({ status: avant.status, scheduled_at: avant.scheduled_at });
  });
  it("l'angle change : elle le dit, « Elle convient toujours » la remet d'aplomb, une par une ou toutes, sans rien envoyer", async () => {
    const { chooseAngleForTest } = await import("./strategy-choice-fixture"), m = await import("@/lib/marketing-strategy");
    const { u, p } = await projet(); chooseAngleForTest(p.id, "usage");
    const textes = ["Le soir, la lumière baisse et la peau se repose.", "Au réveil, une noisette suffit pour toute la journée.", "Dans le sac de voyage, le flacon tient debout."];
    const ids = textes.map((caption, j) => fr(() => s.creerSoiMeme(p, u.id, saisie(p, { title: caption.slice(0, 14), caption, at: now() + (j + 2) * JOUR }))).ids[0]);
    expect(ids.map((x) => etat(x).status)).toEqual(["approved", "approved", "approved"]);
    expect(m.publicationsHorsAngle(p.id).size).toBe(0);
    chooseAngleForTest(p.id, "expression");
    const avant = ids.map(etat), envoi = (x: string) => () => m.assertContentAlignment(p.id, "post", x, { operation: "publish" });
    expect([...m.publicationsHorsAngle(p.id).keys()].sort()).toEqual([...ids].sort()); for (const x of ids) expect(envoi(x)).toThrow();
    // Une seule : les autres attendent toujours ; un double clic ne fait rien de plus.
    expect(fr(() => s.elleConvient(p, [ids[0]], u.id))).toEqual({ confirmees: [ids[0]], refusees: [] });
    expect(fr(() => s.elleConvient(p, [ids[0]], u.id)).confirmees).toEqual([]);
    expect(envoi(ids[0])).not.toThrow(); expect(envoi(ids[1])).toThrow();
    // Celle que l'envoi avait déjà retenue est validée de nouveau ; toutes les autres d'un coup.
    run("UPDATE posts SET status='review', approved_hash=NULL, error='ancien angle' WHERE id=?", ids[1]);
    expect(fr(() => s.elleConvient(p, ids, u.id)).confirmees.sort()).toEqual([ids[1], ids[2]].sort());
    expect(m.publicationsHorsAngle(p.id).size).toBe(0); for (const x of ids) expect(envoi(x)).not.toThrow();
    expect(ids.map((x) => { const e = etat(x); return [e.status, e.caption, e.scheduled_at, e.error]; })).toEqual(avant.map((e) => ["approved", e.caption, e.scheduled_at, null]));
    // L'angle de départ reste dans l'historique, avec la nouvelle relecture à côté.
    const angles = all<{ a: string }>("SELECT v.angle_id a FROM marketing_strategy_reviews r JOIN marketing_strategy_versions v ON v.id=r.strategy_id WHERE r.content_id=?", ids[0]).map((x) => x.a);
    expect(new Set(angles)).toEqual(new Set(["usage", "expression"]));
  });
  it("la publication d'un autre projet ne se touche pas", async () => {
    const a = await projet(), b = await projet(), { ids: [x] } = fr(() => s.creerSoiMeme(a.p, a.u.id, saisie(a.p)));
    expect(() => fr(() => s.marquerPubliee(b.p, x))).toThrow(); expect(() => fr(() => s.retirerPublication(b.p, x))).toThrow();
  });
  it("où aller et quoi coller, pour chaque réseau", async () => {
    const { ouPublier, texteAColler } = await import("@/lib/social-v2/ouvrir-reseau");
    for (const n of ["instagram", "facebook", "tiktok", "pinterest", "youtube", "linkedin"]) { const o = ouPublier(n); expect(o.adresse).toMatch(/^https:\/\//); expect(o.gestes.fr.length).toBe(o.gestes.en.length); expect(o.gestes.fr.length).toBeGreaterThan(0); }
    expect(texteAColler({ caption: "Bonjour", hashtags: "#a #b", link: null })).toBe("Bonjour\n\n#a #b");
  });
});

describe("Ce que l'écran montre", async () => {
  const { etatDe, refusDuFichier } = await import("@/components/studio/publications-commun");
  const t = (a: string) => a, p = (o: object) => ({ status: "approved", blocking: [], scheduledAt: null, ...o }) as any;
  it("sans compte relié, une publication validée est prête, puis à publier ; rien ne se dit programmé", () => {
    expect(etatDe(p({ scheduledAt: 2000 }), false, 1000).cle).toBe("prete"); expect(etatDe(p({ scheduledAt: 500 }), false, 1000).cle).toBe("publier");
    expect(etatDe(p({ status: "scheduled", scheduledAt: 2000 }), false, 1000).cle).toBe("prete"); expect(etatDe(p({ status: "scheduled", scheduledAt: 2000 }), true, 1000).cle).toBe("programmee");
    expect(etatDe(p({ blocking: ["un prix a changé"] }), false).cle).toBe("corriger");
  });
  it("un fichier refusé dit pourquoi", () => {
    const f = (name: string, size: number, type = "") => ({ name, size, type });
    expect(refusDuFichier(f("a.jpg", 0), t)).toMatch(/vide/); expect(refusDuFichier(f("a.mp4", 300 * 1048576, "video/mp4"), t)).toMatch(/200 Mo/);
    expect(refusDuFichier(f("a.exe", 10), t)).toMatch(/pas accepté/); expect(refusDuFichier(f("a.pdf", 10, "application/pdf"), t, true)).toMatch(/ni une photo ni une vidéo/); expect(refusDuFichier(f("a.jpg", 10, "image/jpeg"), t, true)).toBeNull();
  });
});
