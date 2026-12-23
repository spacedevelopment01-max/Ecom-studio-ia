/**
 * L'OBJECTIF DU MOIS (engagement 15, 23 décembre 2026) : un seul par projet et par mois, compté dans ses vraies données, jamais saisi.
 *  - seuls les buts que le Studio sait compter pour CE projet sont proposés ; les autres disent pourquoi, et ce qui les débloque ;
 *  - le nombre proposé vient de ses mois complets ; sans historique, un premier petit but dit comme tel ;
 *  - le plan a de trois à six actions tirées de son projet, cochées toutes seules par ses vraies données ;
 *  - la journée, le rappel du matin et le point du mois disent la vérité, atteint ou non, avec des faits.
 * Aucun appel à l'IA.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
import { account, emptySpend, project } from "./conversation209-fixtures";
import { all, id, now, one, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { loadProject } from "@/lib/projects";
import { ensureSiteTables } from "@/lib/sites/store";
import { mesuresDeps } from "@/lib/suivi/mesures";
import { arreterObjectif, avancement, butsDuProjet, butsProposes, cloreObjectif, faitsDuMois, fixerObjectif, nombrePropose, objectifDuProjet, objectifEnBref, phrase, suite, suivreLesObjectifs, type ObjectifVue } from "@/lib/suivi/objectif";
import { action, decalage, jour, nouveauClient, nouveauTravail, reglagesDocument, suivi as suiviDuDocument } from "@/lib/gestion/modele";
import { lecture, modifier } from "@/lib/gestion/store";
import { bornesDuMois, moisDecale } from "@/lib/suivi/mois";
import { chosesAFaire } from "@/lib/syna-agent/choses-a-faire";
import { journeePrete, planifierPointsDuMois, pointDuMois, pointDuMoisDeps, pointEnregistre, runPointDuMoisJob, suiviDuProjet } from "@/lib/syna-agent/rendez-vous";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn), en = <T,>(fn: () => T) => runWithLang({ ui: "en", content: "en" }, fn);
const JOUR = 86_400_000, TZ = "Europe/Paris";
/** Le 14 décembre 2026, à midi à Paris : il reste 17 jours. */
const ICI = Date.UTC(2026, 11, 14, 11), MOIS = "2026-12";
const le = (jour: number, mois = 12, annee = 2026, h = 11) => Date.UTC(annee, mois - 1, jour, h);

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"], now: ICI }); mesuresDeps.shopify = () => undefined; mesuresDeps.woo = () => null; });
afterEach(() => { vi.useRealTimers(); delete mesuresDeps.shopify; delete mesuresDeps.woo; delete mesuresDeps.fetch; delete pointDuMoisDeps.ecrire; });

const depart = async (genre: "products" | "services" = "services", depuis = Date.now()) => {
  vi.setSystemTime(depuis);
  const u = await account(), pid = project(u, genre) as string;
  vi.setSystemTime(ICI);
  return { u, pid, p: () => loadProject(pid) };
};
const publierLeSite = (pid: string, userId: string, at: number) => {
  ensureSiteTables();
  run("INSERT INTO site_publications (id, project_id, user_id, number, theme_version_id, spec_hash, theme_fingerprint, code_commit, status, pages, bytes, manifest_sha, origin, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)", id(), pid, userId, 1, "t", "h", "f", "c", "ready", 3, 10, "m", "https://site.test", at);
};
let k = 0;
const demande = (pid: string, at: number, texte = "Bonjour", o: { email?: string; nom?: string } = {}) => { ensureSiteTables(); const x = id(); run("INSERT INTO site_requests (id, project_id, publication_id, hostname, page, fields, email, ip_hash, created_at, notified, kind) VALUES (?,?,?,?,?,?,?,?,?,?,?)", x, pid, "pub", "site.test", "/contact", JSON.stringify({ name: o.nom ?? "Camille", message: texte }), o.email ?? `c${k++}@exemple.test`, "h", at, 0, "contact"); return x; };
const woo = (parMois: Record<string, number>) => {
  mesuresDeps.woo = () => ({ url: "https://boutique.test", key: "k", secret: "s" });
  mesuresDeps.fetch = (async (u: string) => { const mois = /after=(\d{4}-\d{2})/.exec(decodeURIComponent(String(u)))?.[1] ?? "", n = parMois[mois]; return n === undefined ? new Response("", { status: 500 }) : new Response(JSON.stringify(Array.from({ length: n }, () => ({ total: "20.00", currency: "EUR" }))), { status: 200 }); }) as never;
};
const messages = (pid: string) => all<{ title: string; body: string; link: string | null }>("SELECT title, body, lien AS link FROM notifications WHERE project_id=? ORDER BY created_at", pid);

describe("les calculs, sans rien supposer", () => {
  it("propose un cran au-dessus de ses mois, un petit but sans historique, et jamais un montant inventé", () => {
    const n = (o: Partial<Parameters<typeof nombrePropose>[0]>) => nombrePropose({ argent: false, mois: [], fait: 0, part: 1, ...o });
    expect(n({ mois: [6, 8, 10] })).toEqual({ cible: 10, base: "habitude" });
    expect(n({ mois: [1, 1, 1] })).toEqual({ cible: 2, base: "habitude" });
    // Au milieu du mois : ce qui est déjà là, plus sa part du reste.
    expect(n({ mois: [6, 8, 10], fait: 5, part: 0.5 })).toEqual({ cible: 10, base: "habitude" });
    expect(n({ mois: [0, 0, 0] })).toEqual({ cible: 2, base: "zero" });
    expect(n({})).toEqual({ cible: 3, base: "premier" });
    expect(n({ argent: true, mois: [100_000, 120_000] })).toEqual({ cible: 130_000, base: "habitude" });
    expect(n({ argent: true })).toEqual({ cible: null, base: "aucune" });
    expect(n({ argent: true, du: 84_000 })).toEqual({ cible: 84_000, base: "du" });
  });
  it("juge le rythme depuis le jour où il l'a fixé : à peine fixé, il n'est ni en avance ni en retard", () => {
    const [debut, fin] = bornesDuMois(MOIS, TZ), a = (o: { fait: number; depart?: number; fixeLe?: number; at?: number }) => avancement({ but: "demandes", cible: 10, depart: 0, fixeLe: debut, at: ICI, debut, fin, ...o }).rythme;
    expect(a({ fait: 6 })).toBe("suffit");
    expect(a({ fait: 2 })).toBe("insuffisant");
    expect(a({ fait: 10 })).toBe("atteint");
    expect(a({ fait: 2, depart: 2, fixeLe: ICI })).toBe("debut");
    expect(a({ fait: 2, depart: 2, fixeLe: ICI, at: ICI + 12 * JOUR })).toBe("insuffisant");
  });
  it("se dit en une phrase, juste au singulier comme au pluriel, dans les deux langues", () => {
    const f = (fait: number, cible: number, jours: number | null, but: Parameters<typeof phrase>[0] = "demandes") => fr(() => phrase(but, { fait, cible, jours, resto: false }));
    expect(f(6, 10, 8)).toBe("6 demandes sur 10, il reste 8 jours.");
    expect(f(1, 10, 1)).toBe("1 demande sur 10, il reste 1 jour.");
    expect(f(0, 10, 8)).toBe("Pas encore de demande sur les 10 visées, il reste 8 jours.");
    expect(f(0, 3, null, "rendez-vous")).toBe("Aucun rendez-vous sur les 3 visés.");
    expect(f(12, 10, null)).toBe("12 demandes pour 10 visées.");
    expect(f(124_000, 200_000, 8, "argent").replace(/[\u00a0\u202f]/g, " ")).toBe("1 240 € sur 2 000 €, il reste 8 jours.");
    expect(en(() => phrase("demandes", { fait: 6, cible: 10, jours: 8, resto: false }))).toBe("6 requests out of 10, 8 days left.");
    // Les grands nombres se lisent par paquets de trois, et s'accordent quand même.
    const lu = (x: string) => x.replace(/[\u00a0\u202f]/g, " "), passage = (ici: number, avant: number) => lu(fr(() => faitsDuMois({ atteintLe: null, plan: [], visites: { ici, avant } }))[0]);
    expect(lu(f(1_001, 1_500, 8, "commandes"))).toBe("1 001 commandes sur 1 500, il reste 8 jours.");
    expect([passage(1_001, 1_040), passage(1, 40), passage(0, 40)]).toEqual(["Autant de passage sur ton site : 1 001 pages vues, contre 1 040 le mois d'avant.", "Moins de passage sur ton site : 1 page vue, contre 40 le mois d'avant.", "Moins de passage sur ton site : 0 page vue, contre 40 le mois d'avant."]);
    const s = (reste: number, jours: number) => fr(() => suite("demandes", { reste, jours, rythme: "insuffisant", depasse: false, resto: false }));
    expect(s(4, 8)).toBe("Ce rythme ne suffira pas : il en faut encore 4 en 8 jours, soit une tous les 2 jours.");
    expect(s(1, 8)).toBe("Ce rythme ne suffira pas : il en faut encore une en 8 jours.");
    expect(s(20, 8)).toBe("Ce rythme ne suffira pas : il en faut encore 20 en 8 jours, soit environ 3 par jour.");
  });
});

describe("ce qui se compte pour ce projet", () => {
  it("sans site ni document : rien n'est proposé, chaque raison est dite avec son geste", async () => {
    const { p } = await depart(), b = fr(() => butsDuProjet(p()));
    expect(b.every((x) => x.empeche)).toBe(true);
    expect(b.find((x) => x.but === "demandes")).toMatchObject({ empeche: "ton site n'est pas encore en ligne : aucune demande ne peut m'arriver", ou: { onglet: "boutique", libelle: "Mettre mon site en ligne" } });
    // Une entreprise de services n'a pas de commandes : on ne lui en parle même pas.
    expect(b.some((x) => x.but === "commandes")).toBe(false);
    const o = (await fr(() => objectifDuProjet(p())))!;
    expect(o).toMatchObject({ etat: "impossible", mois: "décembre 2026", fixe: null });
    await expect(fr(() => fixerObjectif(p(), { but: "demandes", cible: 5 }))).rejects.toThrow(/ton site n'est pas encore en ligne/);
  });
  it("une boutique reliée : ses commandes se comptent ; sans boutique, la raison et où la relier", async () => {
    const { p } = await depart("products");
    expect(fr(() => butsDuProjet(p()))[0]).toMatchObject({ but: "commandes", empeche: "aucune boutique reliée", ou: { onglet: "connexions" } });
    woo({ "2026-11": 7, "2026-12": 3 });
    expect(fr(() => butsDuProjet(p()))[0]).toMatchObject({ but: "commandes", empeche: null, ou: null });
    const [c] = await fr(() => butsProposes(p()));
    expect(c).toMatchObject({ but: "commandes", unite: "commandes" });
    expect(c.pourquoi).toBe("Le mois dernier : 7 commandes. Il reste 17 jours, et tu en es déjà à 3. Je te propose un cran au-dessus : 8 commandes.");
  });
  it("les mois complets servent de repère ; sans mois complet, c'est un premier petit but et c'est dit", async () => {
    const { u, pid, p } = await depart("services", le(1, 8));
    publierLeSite(pid, u.id, le(5, 9)); // le 5 septembre : octobre et novembre sont complets, pas septembre
    for (const [m, n] of [[9, 9], [10, 4], [11, 6]] as const) for (let i = 0; i < n; i++) demande(pid, le(20, m) + i * 1000);
    demande(pid, le(3));
    const b = (await fr(() => butsProposes(p()))).find((x) => x.but === "demandes")!;
    expect(b.pourquoi).toBe("Tes deux derniers mois : 4 et 6 demandes. Il reste 17 jours, et tu en es déjà à 1 : en allant un peu plus vite que d'habitude, tu peux viser 4 demandes.");
    expect(b.propose).toBe(4); // 1 déjà là + 5 par mois, un cran au-dessus, sur 17 jours
    // Le premier jour du mois, il a tout le mois devant lui ; le dernier, on ne dit pas « il reste 0 jour ».
    const dit = async (at: number) => (await fr(() => butsProposes(p(), at))).find((x) => x.but === "demandes")!.pourquoi;
    expect(await dit(le(1, 1, 2027))).toBe("Tes trois derniers mois : 4, 6 et 1 demandes. Je te propose un cran au-dessus de ta moyenne : 4 demandes.");
    expect(await dit(le(31))).toBe("Tes deux derniers mois : 4 et 6 demandes. C'est le dernier jour, et tu en es déjà à 1 : en allant un peu plus vite que d'habitude, tu peux viser 2 demandes.");
    const neuf = await depart(); publierLeSite(neuf.pid, neuf.u.id, le(2));
    const c = (await fr(() => butsProposes(neuf.p()))).find((x) => x.but === "demandes")!;
    expect(c.propose).toBe(2);
    expect(c.pourquoi).toBe("Je n'ai pas encore un mois entier à comparer. Je te propose un premier petit but, pour commencer : 2 demandes.");
    // Rien les mois d'avant, et ça vient d'arriver : ce n'est plus « pour relancer ».
    const calme = await depart("services", le(1, 6)); publierLeSite(calme.pid, calme.u.id, le(5, 6)); for (let i = 0; i < 4; i++) demande(calme.pid, le(5) + i * 1000);
    expect((await fr(() => butsProposes(calme.p()))).find((x) => x.but === "demandes")!.pourquoi).toBe("Rien n'était arrivé les mois d'avant, et tu en es déjà à 4 : ça repart. Il reste 17 jours, je te propose 5 demandes.");
  });
});

describe("il le fixe, le change, l'arrête", () => {
  it("un seul par mois ; le compte vient de ses données et se dit partout avec les mêmes mots", async () => {
    const { u, pid, p } = await depart("services", le(1, 11));
    publierLeSite(pid, u.id, le(2, 11));
    vi.setSystemTime(le(1)); await fr(() => fixerObjectif(p(), { but: "demandes", cible: 10 })); vi.setSystemTime(ICI);
    for (let i = 0; i < 6; i++) demande(pid, le(3 + i));
    await expect(fr(() => fixerObjectif(p(), { but: "demandes", cible: 6 }))).rejects.toThrow("Tu en es déjà à 6 demandes ce mois-ci : vise plus haut.");
    await expect(fr(() => fixerObjectif(p(), { but: "demandes", cible: 0 }))).rejects.toThrow("Écris un nombre plus grand que zéro.");
    await expect(fr(() => fixerObjectif(p(), { but: "demandes", cible: 2.5 }))).rejects.toThrow();
    const o = (await fr(() => objectifDuProjet(p())))!, f = o.fixe!;
    expect(o.etat).toBe("fixe");
    expect(f).toMatchObject({ but: "demandes", cible: 10, fait: 6, part: 0.6, jours: 17, grand: "6", petit: "demandes sur 10", phrase: "6 demandes sur 10, il reste 17 jours.", suite: "Ton rythme suffit.", source: "compté dans les formulaires de ton site", pasRelu: null });
    const j = await fr(() => journeePrete(p()));
    expect(j.message).toContain("Ton objectif du mois : 6 demandes sur 10, il reste 17 jours. Ton rythme suffit.");
    expect(j.objectif).toEqual({ phrase: "6 demandes sur 10, il reste 17 jours.", suite: "Ton rythme suffit.", atteint: false });
    // Changer garde le même mois ; arrêter le retire partout, et il n'est pas reproposé avant le mois prochain.
    await fr(() => fixerObjectif(p(), { but: "demandes", cible: 20 }));
    expect(one<{ n: number }>("SELECT COUNT(*) n FROM objectifs_du_mois WHERE project_id=?", pid)!.n).toBe(1);
    expect(fr(() => objectifEnBref(p()))).toMatchObject({ cible: "20 demandes", atteint: false });
    fr(() => arreterObjectif(p()));
    expect(fr(() => objectifEnBref(p()))).toBeNull();
    expect((await fr(() => journeePrete(p()))).message).not.toContain("objectif");
    expect((await fr(() => objectifDuProjet(p())))).toMatchObject({ etat: "sans", fixe: null });
    expect(fr(() => chosesAFaire(p(), now(), { max: 20 })).some((x) => x.cle === "objectif")).toBe(false);
  });
  it("atteint : dit une seule fois, même sans ouvrir le Studio, avec le moment où la cible a été passée", async () => {
    const { u, pid, p } = await depart("services", le(1, 11));
    publierLeSite(pid, u.id, le(2, 11)); demande(pid, le(4));
    vi.setSystemTime(le(5)); await fr(() => fixerObjectif(p(), { but: "demandes", cible: 3 })); vi.setSystemTime(ICI);
    demande(pid, le(7)); demande(pid, le(9)); demande(pid, le(12));
    expect(await suivreLesObjectifs()).toBeGreaterThanOrEqual(1); await suivreLesObjectifs();
    await fr(() => objectifDuProjet(p()));
    expect(messages(pid)).toEqual([{ title: "Ton objectif du mois est atteint", body: "4 demandes pour 3 visées.", link: "pilote#objectif-du-mois" }]);
    expect(one<{ t: number }>("SELECT atteint_at t FROM objectifs_du_mois WHERE project_id=?", pid)!.t).toBe(le(9));
    const f = (await fr(() => objectifDuProjet(p())))!.fixe!;
    expect([f.rythme, f.part, f.suite]).toEqual(["atteint", 1, "Objectif dépassé."]);
    // Une demande effacée à la demande de quelqu'un : le compte redescend, l'étoile s'éteint, rien n'est redit.
    for (const r of all<{ id: string }>("SELECT id FROM site_requests WHERE project_id=? ORDER BY created_at DESC LIMIT 2", pid)) run("DELETE FROM site_requests WHERE id=?", r.id);
    await fr(() => objectifDuProjet(p()));
    expect(one<{ t: number | null }>("SELECT atteint_at t FROM objectifs_du_mois WHERE project_id=?", pid)!.t).toBeNull();
    expect(messages(pid).length).toBe(1);
  });
  it("de l'argent : ce qu'on lui doit fait un premier but, dit avec ce qu'il a déjà reçu ; chaque règlement noté l'avance", async () => {
    const { pid, p } = await depart(), faire = (x: object) => modifier(pid, action.parse(x)), ici = (x: string) => x.replace(/[\u00a0\u202f]/g, " ");
    faire({ op: "entreprise", id: pid, version: 0, valeur: { ...lecture(pid).entreprise.valeur, nom: "Entreprise fictive", siret: "12345678900000", forme: "EI", adresse: "7 rue de Test, 64000 Pau", email: "pro@example.invalid", tva: "FR00123456789", factureTva: true, conditions: "Virement à 30 jours" } });
    const clientId = faire({ op: "client", id: id(), version: 0, valeur: { ...nouveauClient, nom: "Cliente fictive", adresse: "3 rue de Test, 31000 Toulouse", email: "fictif@example.invalid" } });
    const brouillon = faire({ op: "brouillon", id: id(), version: 0, valeur: { type: "facture", clientId, objet: "Maintenance", operation: "services", commande: "", execution: jour(), echeance: decalage(jour(), 30), livraison: "", notes: "", lignes: [{ libelle: "Intervention", milli: 1000, unite: "h", tva: 2000, prixHT: 100_045, remise: 0 }], travail: nouveauTravail, ...reglagesDocument } });
    const facture = faire({ op: "emettre", id: brouillon, version: 1 }), relue = () => lecture(pid).documents.find((d) => d.id === facture)!, du = suiviDuDocument(relue().valeur, jour()).reste;
    const payer = (montant: number) => faire({ op: "paiement", id: facture, version: relue().version, date: jour(), montant, mode: "virement", reference: "" });
    const argent = async () => { const b = (await fr(() => butsProposes(p()))).find((x) => x.but === "argent")!; return { propose: b.propose, pourquoi: ici(b.pourquoi) }; };
    const e = (c: number) => ici(new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: c % 100 ? 2 : 0 }).format(c / 100));
    expect(await argent()).toEqual({ propose: du, pourquoi: `On te doit ${e(du)} sur des factures déjà parties : les encaisser serait un bon premier but.` });
    payer(30_000);
    expect(await argent()).toEqual({ propose: du, pourquoi: `On te doit ${e(du - 30_000)} sur des factures déjà parties, et tu as déjà reçu 300 € ce mois-ci : tout encaisser te mènerait à ${e(du)}.` });
    await fr(() => fixerObjectif(p(), { but: "argent", cible: du }));
    expect(ici(fr(() => objectifEnBref(p()))!.phrase)).toBe(`300 € sur ${e(du)}, il reste 17 jours.`);
    payer(du - 30_000); await suivreLesObjectifs();
    expect((await fr(() => objectifDuProjet(p())))!.fixe).toMatchObject({ rythme: "atteint", fait: du, part: 1, suite: "Objectif atteint." });
    expect(messages(pid).filter((m) => m.title === "Ton objectif du mois est atteint")).toHaveLength(1);
  });
  it("une boutique muette garde le dernier compte et le dit ; jamais un zéro à sa place", async () => {
    const { p } = await depart("products");
    woo({ "2026-11": 7, "2026-12": 5 });
    await fr(() => fixerObjectif(p(), { but: "commandes", cible: 12 }));
    woo({}); vi.setSystemTime(ICI + 2 * JOUR);
    const f = (await fr(() => objectifDuProjet(p())))!.fixe!;
    expect(f.fait).toBe(5);
    expect(f.pasRelu).toBe("Je n'ai pas pu recompter aujourd'hui (ta boutique WooCommerce n'a pas répondu) : c'est le compte du 14 décembre.");
  });
  it("sans forfait : rien ne se propose, rien ne se fixe", async () => {
    const { u, pid } = await depart(); publierLeSite(pid, u.id, le(2, 11));
    run("UPDATE subscriptions SET status='canceled', current_period_end=? WHERE project_id=?", ICI - JOUR, pid);
    expect(await fr(() => objectifDuProjet(loadProject(pid)))).toBeNull();
    await expect(fr(() => fixerObjectif(loadProject(pid), { but: "demandes", cible: 3 }))).rejects.toThrow();
  });
});

describe("un mois qui commence sans objectif", () => {
  it("est une des choses à faire, tant qu'il est temps, et seulement si quelque chose se compte", async () => {
    const { u, pid, p } = await depart("services", le(1, 11)), cles = (at = now()) => fr(() => chosesAFaire(p(), at, { max: 20 })).map((x) => x.cle);
    expect(cles()).not.toContain("objectif");
    publierLeSite(pid, u.id, le(2, 11));
    const x = fr(() => chosesAFaire(p(), now(), { max: 20 })).find((c) => c.cle === "objectif")!;
    expect(x).toMatchObject({ onglet: "pilote#objectif-du-mois", texte: "Pas encore d'objectif pour décembre : choisis un but simple, je te propose un nombre et le plan pour y arriver." });
    expect(cles(le(28))).not.toContain("objectif"); // trop tard dans le mois
    await fr(() => fixerObjectif(p(), { but: "demandes", cible: 5 }));
    expect(cles()).not.toContain("objectif");
    expect(cles(Date.UTC(2027, 0, 3, 11))).toContain("objectif"); // janvier commence
    expect(cles(Date.UTC(2027, 0, 14, 11))).not.toContain("objectif"); // il connaît, il n'en a pas voulu : on n'insiste pas
  });
});

describe("le rappel du matin", () => {
  it("dit aussi où il en est, une fois, avec les publications du jour", async () => {
    const { u, pid, p } = await depart("services", le(1, 11));
    publierLeSite(pid, u.id, le(2, 11));
    vi.setSystemTime(le(1)); await fr(() => fixerObjectif(p(), { but: "demandes", cible: 10 })); vi.setSystemTime(ICI);
    for (let i = 0; i < 2; i++) demande(pid, le(3 + i));
    run("INSERT INTO posts(engine,id,project_id,network,format,status,title,caption,hashtags,media,scheduled_at,created_at,updated_at) VALUES('v2',?,?,'instagram','image','approved','Le geste','Le geste du matin.','','[]',?,1,1)", id(), pid, ICI + 5 * 3_600_000);
    const { remindDue, calendarDeps } = await import("@/lib/syna-agent/calendar"), partis: string[] = [];
    calendarDeps.sendMail = (async (m: { text: string }) => { partis.push(m.text); }) as never;
    try { await fr(() => remindDue(ICI)); await fr(() => remindDue(ICI + 600_000)); } finally { delete calendarDeps.sendMail; }
    const l = messages(pid); expect(l).toHaveLength(1);
    expect(l[0].body.split("\n").at(-1)).toBe("Ton objectif du mois : 2 demandes sur 10, il reste 17 jours. Ce rythme ne suffira pas.");
    expect(partis).toHaveLength(1); expect(partis[0]).toContain("Ton objectif du mois : 2 demandes sur 10");
  });
});

describe("la fin du mois, honnêtement", () => {
  const avecObjectif = async (cible: number, arrivees: number) => {
    const d = await depart("services", le(1, 10));
    publierLeSite(d.pid, d.u.id, le(2, 10));
    vi.setSystemTime(le(3, 11)); await fr(() => fixerObjectif(d.p(), { but: "demandes", cible }));
    for (let i = 0; i < arrivees; i++) demande(d.pid, le(5 + i * 2, 11));
    vi.setSystemTime(Date.UTC(2026, 11, 1, 9));
    return d;
  };
  it("atteint : le compte, le jour où c'est passé, et ce qui a été fait", async () => {
    const { p } = await avecObjectif(4, 6), b = (await fr(() => cloreObjectif(p(), "2026-11")))!;
    expect(b).toMatchObject({ atteint: true, fait: 6, phrase: "Objectif atteint : 6 demandes pour 4 visées." });
    expect(b.faits[0]).toBe("La cible a été passée le 11 novembre.");
    expect(b.faits.some((x) => /^Ton plan : \d actions? faites? sur \d\.$/.test(x))).toBe(true);
  });
  it("pas atteint : dit tel quel, avec ce qui n'a pas été fait ; jamais une excuse ni une prévision", async () => {
    const { p } = await avecObjectif(10, 3), b = (await fr(() => cloreObjectif(p(), "2026-11", { visites: { ici: 40, avant: 90 } })))!;
    expect(b).toMatchObject({ atteint: false, fait: 3, phrase: "Objectif pas atteint : 3 demandes sur 10." });
    expect(b.faits.filter((x) => x.startsWith("Pas fait : ")).length).toBeGreaterThan(0);
    expect(b.faits.at(-1)).toBe("Moins de passage sur ton site : 40 pages vues, contre 90 le mois d'avant.");
  });
  it("le point du mois l'ouvre, le garde, et l'annonce ; un mois sans objectif ne change pas", async () => {
    const { pid, p, u } = await avecObjectif(4, 6);
    const file: { projectId: string; payload: { month: string } }[] = [];
    planifierPointsDuMois(now(), { enqueue: (i) => file.push(i as never), plan: (x) => (x === pid ? "essentiel" : null) });
    expect(file.map((x) => x.projectId)).toEqual([pid]);
    await fr(() => runPointDuMoisJob({ job: { id: "j", project_id: pid }, payload: file[0].payload }));
    const point = pointEnregistre(pid, "2026-11")!;
    expect(point.objectif).toMatchObject({ atteint: true, phrase: "Objectif atteint : 6 demandes pour 4 visées." });
    expect(messages(pid).at(-1)!.body.split("\n")[0]).toBe("Objectif atteint : 6 demandes pour 4 visées.");
    const vue = (await fr(() => suiviDuProjet(pid)))!;
    expect(vue.point?.objectif?.atteint).toBe(true);
    expect(vue.objectif?.avant).toEqual([{ month: "2026-11", mois: "novembre 2026", texte: "6 demandes pour 4 visées.", atteint: true, part: 1 }]);
    expect((await fr(() => pointDuMois(p(), "2026-10", { ia: false }))).objectif).toBeNull();
    // Le texte écrit par SINA peut reprendre les nombres comptés de l'objectif, jamais un autre.
    pointDuMoisDeps.ecrire = async (prompt) => { expect(prompt).toContain("OBJECTIF QU'IL AVAIT FIXÉ (jugé par le code) : Objectif atteint : 6 demandes pour 4 visées."); return { bilan: "Tu visais 4 demandes et tu en as reçu 6 : c'est un très beau mois de novembre pour toi.", mieux: "", actions: ["Publier deux fois par semaine", "Relancer les devis en attente", "Demander un avis aux clients"] }; };
    expect((await fr(() => pointDuMois(p(), "2026-11"))).ecrit?.bilan).toContain("4 demandes");
    expect(u.id).toBeTruthy();
  });
});

describe("le plan du mois", () => {
  const plan = (o: ObjectifVue) => o.fixe!.plan;
  it("de trois à six actions, chacune avec son geste ; une action vue faite reste cochée", async () => {
    const { u, pid, p } = await depart("services", le(1, 11));
    publierLeSite(pid, u.id, le(2, 11));
    const avant = emptySpend();
    await fr(() => fixerObjectif(p(), { but: "demandes", cible: 8 }));
    const l = plan((await fr(() => objectifDuProjet(p())))!);
    expect(l.length).toBeGreaterThanOrEqual(3); expect(l.length).toBeLessThanOrEqual(6);
    for (const a of l) { expect(a.texte.length).toBeGreaterThan(20); expect(a.demande.length).toBeGreaterThan(10); expect(a.etat).toBe("a_faire"); }
    // Il est en ligne : jamais « mets ton site en ligne ». Il ne vend pas de produits : ni catalogue, ni stock.
    expect(l.map((a) => a.cle)).not.toEqual(expect.arrayContaining(["en-ligne"]));
    expect(l.some((a) => ["fiches", "stock", "offre"].includes(a.cle))).toBe(false);
    const pub = l.find((a) => a.cle === "publications")!;
    expect(pub.texte).toBe("Publie 3 fois par semaine jusqu'au 31 décembre, soit 8 publications dans le mois.");
    const photo = () => run("INSERT INTO assets(id,project_id,user_id,name,storage_key,mime,size,kind,role,origin,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)", id(), pid, u.id, "p.jpg", "p.jpg", "image/jpeg", 10, "image", "original", "upload", now());
    if (l.some((a) => a.cle === "photos")) {
      photo(); photo();
      expect(plan((await fr(() => objectifDuProjet(p())))!).find((a) => a.cle === "photos")).toMatchObject({ etat: "a_faire", suivi: "2 sur 3" });
      photo();
      expect(plan((await fr(() => objectifDuProjet(p())))!).find((a) => a.cle === "photos")).toMatchObject({ etat: "fait" });
      run("UPDATE assets SET deleted_at=? WHERE project_id=?", now(), pid);
      expect(plan((await fr(() => objectifDuProjet(p())))!).find((a) => a.cle === "photos")).toMatchObject({ etat: "fait" });
    }
    expect(emptySpend()).toEqual(avant);
  });
  it("ce qui est écrit dans son plan n'est pas répété à côté, dans sa journée ; une personne qui attend sa réponse y reste toujours", async () => {
    const { u, pid, p } = await depart("services", le(1, 11));
    publierLeSite(pid, u.id, le(2, 11)); demande(pid, le(10));
    run("INSERT INTO posts(engine,id,project_id,network,format,status,title,caption,hashtags,media,created_at,updated_at) VALUES('v2',?,?,'instagram','image','draft','Brouillon','','','[]',1,1)", id(), pid);
    const cles = async () => (await fr(() => suiviDuProjet(pid)))!.journee!.aFaire.map((x) => x.cle);
    expect(fr(() => chosesAFaire(p(), now(), { max: 20 })).map((x) => x.cle)).toEqual(expect.arrayContaining(["demandes", "vide", "objectif"]));
    expect(await cles()).toEqual(["demandes", "objectif", "vide"]);
    await fr(() => fixerObjectif(p(), { but: "demandes", cible: 8 }));
    expect(plan((await fr(() => objectifDuProjet(p())))!).map((a) => a.cle)).toContain("publications");
    expect(await cles()).toContain("demandes"); expect(await cles()).not.toContain("vide");
    // SINA, elle, garde la liste entière.
    expect((await fr(() => journeePrete(p()))).aFaire.map((x) => x.cle)).toContain("vide");
  });
  it("tout est déjà en ordre chez lui : le plan a quand même trois actions", async () => {
    const { u, pid, p } = await depart("services", le(1, 11));
    publierLeSite(pid, u.id, le(2, 11));
    // Des photos et une vidéo récentes, un article ce mois-ci : rien de cela ne manque.
    for (const kind of ["image", "image", "image", "image", "video"]) run("INSERT INTO assets(id,project_id,user_id,name,storage_key,mime,size,kind,role,origin,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)", id(), pid, u.id, "p", "p", kind === "image" ? "image/jpeg" : "video/mp4", 10, kind, "original", "upload", le(5));
    run("INSERT INTO blog_articles(id,project_id,user_id,title,status,created_at,updated_at) VALUES(?,?,?,'Un article','published',?,?)", id(), pid, u.id, le(6), le(6));
    await fr(() => fixerObjectif(p(), { but: "demandes", cible: 8 }));
    const l = plan((await fr(() => objectifDuProjet(p())))!);
    expect(l.length).toBeGreaterThanOrEqual(3);
    expect(new Set(l.map((a) => a.cle)).size).toBe(l.length);
    expect(l.every((a) => a.etat === "a_faire")).toBe(true);
  });
  it("les mois se comptent dans son fuseau, d'une année à l'autre", () => {
    expect(moisDecale("2027-01", -1)).toBe("2026-12"); expect(moisDecale("2026-11", 3)).toBe("2027-02");
    expect(bornesDuMois("2026-12", TZ)).toEqual([Date.UTC(2026, 10, 30, 23), Date.UTC(2026, 11, 31, 23)]);
  });
});
