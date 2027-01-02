// Clap 3.37 : la règle de l'ordre du travail (fabrique-videos/kit/app/ordre.mjs), cas par cas, sur la vraie fonction ; et ce que la
// page en dit au client. Le vrai serveur, lui, tourne dans tests/clap-337-ordre.test.ts.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
// @ts-ignore (un fichier de Clap, sans types)
import { installerOrdre, SANS_AVANCER_MAX, ATTENTE_CLIENT_MAX } from "../fabrique-videos/kit/app/ordre.mjs";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const P = new Function(lire("app/plateau.js") + "\nreturn {clapMontee, clapCase, clapPendante, clapDemandesVideo, clapAToi, clapSansVoix, clapReprendre};")();
const PAGE = lire("app/page.html"), S = lire("app/serveur.mjs");
const entre = (t: string, a: string, b: string) => { const i = t.indexOf(a); expect(i, a).toBeGreaterThanOrEqual(0); const j = t.indexOf(b, i + a.length); expect(j, b).toBeGreaterThan(i); return t.slice(i, j); };

/** aujourd'hui = jour 5 du programme */
function monde(E: Record<string, any>, postes: any[] = []) {
  let t = Date.parse("2027-01-05T10:00:00Z"); const ok = new Set<string>();
  for (const e of Object.values(E)) { e.plan_debut ??= "2027-01-01"; e.demandes ??= []; e.videos ??= {}; e.plan ??= []; }
  const o = installerOrdre({ P, lire: (c: string) => E[c], liste: () => ({ comptes: Object.keys(E).map((id) => ({ id })) }), controleOk: (_: string, v: any) => ok.has(v.id) || v.controle?.statut === "ok",
    jourAujourdhui: () => 5, creneauDe: () => ({ jour: 6 }), postes: () => postes.map((travail) => ({ travail })), maintenant: () => t });
  return { ...o, avance: (ms: number) => { t += ms; }, date: (ms = 0) => new Date(t + ms).toISOString() };
}
const nv = (id: string, o = {}) => ({ id, type: "nouvelle_video", statut: "en_attente", compte: "c", quand: "2027-01-05T09:00:00Z", ...o });
const montee = (id: string, o = {}) => ({ id, titre: id, style: "dossier", texte: [1], voix: { fichier: "v" }, video: { fichier: "x.mp4" }, ...o });
const ecrite = (id: string, o = {}) => ({ id, titre: id, style: "dossier", texte: [1], accroche_choisie: 0, prix_voix: 0, ...o });

describe("règle 1 : les vidéos du jour (en retard) et du lendemain, jamais les autres avant", () => {
  it("aujourd'hui et demain partent, après-demain attend sa veille, même si la case a été déplacée depuis", () => {
    const plan = Array.from({ length: 10 }, (_, i) => ({ jour: i + 1, heure: "12h00" })); const m = monde({ c: { plan } });
    for (const j of [4, 5, 6]) expect(m.retient(nv("a", { plan: j - 1, jour: j }))).toBeNull();
    for (const j of [7, 8, 10]) expect(m.retient(nv("a", { plan: j - 1, jour: j }))).toEqual({ quoi: "veille", jour: j });
    plan[8].jour = 5; expect(m.retient(nv("a", { plan: 8, jour: 9 }))).toBeNull();   // la case du 9 avancée à aujourd'hui
    plan[4].jour = 9; expect(m.retient(nv("a", { plan: 4, jour: 5 }))).toEqual({ quoi: "veille", jour: 9 });
  });
  it("la voix et le montage d'une vidéo écrite trop tôt attendent aussi sa veille ; une vidéo déjà montée se termine", () => {
    const m = monde({ c: { videos: { loin: ecrite("loin", { publier: { jour: 9 } }), finie: montee("finie", { publier: { jour: 9 }, controle: { statut: "ok" } }) } } });
    for (const type of ["payer_voix", "monter"]) expect(m.retient({ id: "x", type, video: "loin", statut: "en_attente", compte: "c" })).toEqual({ quoi: "veille", jour: 9 });
    expect(m.peutContinuer("c", ecrite("loin", { publier: { jour: 9 } }))).toBe(false);
    expect(m.retient({ id: "x", type: "corriger", video: "finie", statut: "en_attente", compte: "c" })).toBeNull();
  });
  it("entre deux vidéos qui peuvent partir, celle d'aujourd'hui passe avant celle de demain, quel que soit l'ordre des clics", () => {
    const m = monde({ c: {} }); expect(m.prochaine([nv("demain", { jour: 6 }), nv("jour", { jour: 5 })]).id).toBe("jour");
    expect(m.prochaine([{ id: "b", type: "bilan_stats", compte: "c" }, nv("jour", { jour: 5 })]).id).toBe("b");   // le reste garde l'ordre d'arrivée
  });
  it("une série écrite en entier par un Clap d'avant : chaque partie prend le lendemain de la précédente", () => {
    const s = (k: number, o = {}) => ecrite("p" + k, { serie: { id: "s", partie: k, total: 4 }, ...o });
    const videos = { p1: montee("p1", { serie: { id: "s", partie: 1, total: 4 }, publier: { jour: 5 }, controle: { statut: "ok" } }), p2: s(2), p3: s(3), p4: s(4) }, m = monde({ c: { videos } });
    expect([2, 3, 4].map((k) => m.peutContinuer("c", (videos as any)["p" + k]))).toEqual([true, false, false]);
  });
});

describe("règle 2 : une vidéo finie avant d'en commencer une autre", () => {
  const E = (v: any, demandes: any[] = []) => ({ c: { videos: { a: v }, demandes } });
  it("montée mais pas encore vérifiée, ou en correction : elle retient les autres, sur toutes les chaînes", () => {
    const m = monde({ ...E(montee("a")), d: {} });
    expect(m.retient(nv("n"))).toEqual({ quoi: "finir", titre: "a", video: "a", compte: "c" });
    expect(m.retient(nv("n", { compte: "d" }))).toMatchObject({ quoi: "finir", compte: "c" });
    expect(m.retient({ id: "k", type: "corriger", video: "a", statut: "en_attente", compte: "c" })).toBeNull();   // elle-même avance
  });
  it("finie, arrêtée, en erreur ou « À revoir » : elle ne retient plus rien", () => {
    for (const v of [montee("a", { controle: { statut: "ok" } }), montee("a", { controle: { statut: "bloquee" } }), montee("a", { controle: { statut: "erreur" } }), ecrite("a", { arretee: true }), montee("a", { publiee: "2027-01-04" })])
      expect(monde(E(v)).retient(nv("n")), JSON.stringify(v)).toBeNull();
    expect(monde(E(ecrite("a"), [{ type: "payer_voix", video: "a", statut: "erreur", quand: "2027-01-05T09:00:00Z" }])).retient(nv("n"))).toBeNull();
  });
  it("écrite, sa voix attend le client : les nouvelles de sa chaîne attendent une journée, pas plus ; une autre chaîne travaille", () => {
    const m = monde({ ...E(ecrite("a"), [nv("z", { statut: "faite", video: "a" })]), d: {} });
    expect(m.retient(nv("n"))).toEqual({ quoi: "toi", video: "a", titre: "a" }); expect(m.retient(nv("n", { compte: "d" }))).toBeNull();
    expect(m.peutContinuer("c", ecrite("a"))).toBe(true);   // et Pilote peut lancer sa voix
    m.avance(ATTENTE_CLIENT_MAX); expect(m.retient(nv("n"))).toBeNull();
  });
  it("une écriture coupée (Clap fermé, limite du forfait) reprend avant une nouvelle vidéo", () => {
    const m = monde({ c: { demandes: [nv("neuve"), nv("coupee", { lancements: 1, sujet: "La coupée" })] } });
    expect(m.retient(nv("neuve"))).toMatchObject({ quoi: "finir", titre: "La coupée" }); expect(m.retient(nv("coupee", { lancements: 1 }))).toBeNull();
  });
  it("le contrôleur ne relit pas une vidéo pendant que Clap en fabrique une autre", () => {
    const m = monde({ c: { videos: { a: montee("a"), b: ecrite("b") }, demandes: [{ id: "m", type: "monter", video: "b", statut: "en_cours" }] } }, [{ id: "m", type: "monter", video: "b", compte: "c" }]);
    expect(m.peutControler("c", "a")).toBe(false); expect(m.peutControler("c", "b")).toBe(true);
  });
  it("le reste du travail (idées, programme, voix à écouter, accroche) n'est jamais retenu", () => {
    const m = monde(E(montee("a"))); for (const type of ["autres_idees", "prolonger_programme", "extrait_voix", "choisir_accroche", "bilan_stats", "publier"]) expect(m.retient({ id: "x", type, compte: "c", video: type === "choisir_accroche" ? "a" : undefined }), type).toBeNull();
  });
  it("jamais toute une chaîne arrêtée : une vidéo qui n'avance plus alors que Clap est libre est mise de côté après un quart d'heure", () => {
    const m = monde(E(montee("a"))); let vu: any = null;
    for (let s = 0; s < SANS_AVANCER_MAX + 60000 && !vu; s += 30000) { vu = m.veiller(true); m.avance(30000); }
    expect(vu).toMatchObject({ video: "a", compte: "c" }); expect(m.retient(nv("n"))).toBeNull();
  });
  it("le temps où Clap ne pouvait pas travailler (limite du forfait, ordinateur en veille) ne compte pas", () => {
    const m = monde(E(montee("a"))); m.veiller(true); m.avance(3 * 3600e3); expect(m.veiller(true)).toBeNull(); m.avance(30000); expect(m.veiller(true)).toBeNull();
    for (let i = 0; i < 100; i++) { m.avance(30000); expect(m.veiller(false)).toBeNull(); }
  });
  it("une suite de série attend la partie d'avant ; si elle est « À revoir », la page demande la décision du client", () => {
    const p1 = (o: any) => ({ c: { videos: { a: montee("a", { serie: { id: "s", partie: 1, total: 2 }, publier: { jour: 5 }, ...o }) } } }), suite = nv("n", { source: "serie", serie: { id: "s", partie: 2, total: 2 } });
    expect(monde(p1({})).retient(suite)).toEqual({ quoi: "partie", titre: "a", id: "a" });
    expect(monde(p1({ controle: { statut: "bloquee" } })).retient(suite)).toMatchObject({ quoi: "partie", decide: true });
    expect(monde(p1({ controle: { statut: "ok" } })).retient(suite)).toBeNull();
  });
});

describe("le serveur et l'outil d'état", () => {
  const f = new Function("nouvelId", "P", entre(S, "function suitesDeSerie(e, id) {", "/** ce qu'une demande occupe") + "\nreturn {suitesDeSerie, annulerSuitesOrphelines};")(() => "n" + Math.random(), P);
  const serie = (k: number) => ({ id: "s", partie: k, total: 3 });
  it("la partie 1 écrite : une demande par suite, une seule fois, jamais en double du programme", () => {
    const e: any = { videos: { a: ecrite("a", { titre: "L'affaire (partie 1/3)", serie: serie(1) }) }, demandes: [{ id: "d", type: "nouvelle_video", video: "a", parties: 3, statut: "faite", compte: "c" }] };
    expect(f.suitesDeSerie(e, "d")).toBe(2); expect(f.suitesDeSerie(e, "d")).toBe(0);
    expect(e.demandes.slice(1).map((d: any) => [d.sujet, d.serie, d.source, d.statut])).toEqual([["L'affaire (partie 2/3)", serie(2), "serie", "en_attente"], ["L'affaire (partie 3/3)", serie(3), "serie", "en_attente"]]);
    const g: any = { videos: e.videos, plan: [{ jour: 2, serie: serie(2) }, { jour: 3, serie: serie(3) }], demandes: [e.demandes[0]] }; expect(f.suitesDeSerie(g, "d")).toBe(0);
  });
  it("la partie d'avant supprimée ou annulée : les suites qui l'attendaient partent avec elle", () => {
    const suite = (k: number) => nv("p" + k, { source: "serie", serie: serie(k) }); const e: any = { videos: {}, demandes: [suite(2), suite(3)] };
    f.annulerSuitesOrphelines(e); expect(e.demandes.map((d: any) => d.statut)).toEqual(["annulee", "annulee"]);
    const g: any = { videos: { a: ecrite("a", { serie: serie(1) }) }, demandes: [suite(2), suite(3)] };
    f.annulerSuitesOrphelines(g); expect(g.demandes.map((d: any) => d.statut)).toEqual(["en_attente", "en_attente"]);
  });
  it("etat.py : une demande crée une seule vidéo ; la deuxième est refusée avec la marche à suivre", () => {
    const d = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "clap-337-")); fs.cpSync(path.join(KIT, "outils"), path.join(d, "outils"), { recursive: true }); fs.cpSync(path.join(KIT, "recettes"), path.join(d, "recettes"), { recursive: true });
    const c = path.join(d, "donnees", "comptes", "c"); fs.mkdirSync(c, { recursive: true }); fs.writeFileSync(path.join(d, "donnees", "comptes.json"), JSON.stringify({ actif: "c", comptes: [{ id: "c", nom: "c" }] }));
    fs.writeFileSync(path.join(c, "etat.json"), JSON.stringify({ version_etat: 2, chaine: {}, idees: [], videos: {}, ordre_videos: [], demandes: [{ id: "d", type: "nouvelle_video", statut: "en_cours", parties: 2, sujet: "x" }] }));
    const video = (id: string) => { try { return execFileSync("python3", ["outils/etat.py", "--compte", "c", "video", id, JSON.stringify({ titre: id, style: "dossier" })], { cwd: d, encoding: "utf8", env: { ...process.env, CLAP_DEMANDE: "d" } }); } catch (x: any) { return "refus : " + x.stdout; } };
    expect(video("un")).toContain("ok"); expect(video("un")).toContain("ok"); expect(video("deux")).toMatch(/^refus : Rien n’est écrit : cette demande fait déjà la vidéo « un »/);
    expect(Object.keys(JSON.parse(fs.readFileSync(path.join(c, "etat.json"), "utf8")).videos)).toEqual(["un"]); fs.rmSync(d, { recursive: true, force: true });
  });
  it("la règle part dans les deux offres (elle n'est pas dans la partie Pilote), et la demande note quand elle a vraiment commencé", () => {
    expect(lire("emballer.sh").match(/^AUTO = .*$/m)?.[0] || "").not.toContain("ordre.mjs"); expect(S).toContain("x.lancee = new Date().toISOString();");
  });
});

describe("la page dit ce qui retient une vidéo", () => {
  const corps = entre(PAGE, "const jourLong = ", "const pourquoiAttend = ");
  const txt = (r: any, pilote = false) => new Function("dateDuJour", "piloteActif", corps + "\nreturn retenueTxt;")((j: number) => { const d = new Date(); d.setDate(d.getDate() + j - 5); return d; }, () => pilote)(r);
  it("en mots simples", () => {
    expect(txt({ quoi: "veille", jour: 7 })).toBe("Je m’y mets la veille de sa sortie : demain");
    expect(txt({ quoi: "veille", jour: 10 })).toMatch(/^Je m’y mets la veille de sa sortie : \S+ \d{1,2} \S+$/);
    expect(txt({ quoi: "finir", titre: "Le phare" })).toBe("En attente : je finis d’abord « Le phare »");
    expect(txt({ quoi: "finir", titre: "Le phare", chaine: "Autre" })).toContain("(chaîne « Autre »)");
    expect(txt({ quoi: "toi", titre: "Le phare" })).toBe("En attente : « Le phare » n’est pas finie. Lance sa voix, et je commence celle-ci après");
    expect(txt({ quoi: "toi", titre: "Le phare" }, true)).toBe("En attente : je finis d’abord « Le phare »");
    expect(txt({ quoi: "partie", decide: true })).toContain("attend ta décision"); expect(txt(null)).toBeNull();
  });
});
