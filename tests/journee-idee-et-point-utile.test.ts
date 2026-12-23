/**
 * TA JOURNÉE ET LE POINT DU MOIS, JUSQU'AU BOUT DE CE QUI ÉTAIT PROMIS (engagements 1 et 6, 23 décembre 2026) : une idée du jour pour son
 * métier ; les publications parues comptées même quand il les a datées lui-même ; ce qui a le mieux marché, compté ; trois actions avec
 * leur geste ; le point envoyé par e-mail, une seule fois. Tout par le code : aucun appel à l'IA, aucun e-mail réel.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
process.env.STUDIO_SYNA_AGENT = "1";
import { account, project } from "./conversation209-fixtures";
import { id, one, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { loadProject, saveServices } from "@/lib/projects";
import { createProduct } from "@/lib/products/catalog";
import { noterChiffres } from "@/lib/social-v2/ce-qui-marche";
import { METIERS } from "@/lib/saison/moments";
import { ceQuiAMarche, nomDePage } from "@/lib/suivi/ce-qui-a-marche";
import { courrielDuPoint, courrielDuPointDeps } from "@/lib/suivi/courriel-du-point";
import { ideeDuJour, ideesDuMetier } from "@/lib/suivi/idee-du-jour";
import { actionsDuMois, chiffresDuMois, journeePrete, pointDuMois, publicationsDuMois, runPointDuMoisJob } from "@/lib/syna-agent/rendez-vous";
import { bornesDuMois } from "@/lib/suivi/mois";

const JOUR = 86_400_000, fr = <T,>(f: () => T) => runWithLang({ ui: "fr", content: "fr" }, f), en = <T,>(f: () => T) => runWithLang({ ui: "en", content: "fr" }, f);
const LE = (jour: string, h = 10) => Date.parse(`${jour}T${String(h).padStart(2, "0")}:00:00+01:00`);
type Pub = { titre: string; le?: number; prevue?: number; reseau?: string; groupe?: string; status?: string; format?: string; medias?: number };
function publication(pid: string, x: Pub): string {
  const i = id();
  run("INSERT INTO posts(id,project_id,network,format,title,caption,hashtags,media,status,scheduled_at,published_at,engine,group_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", i, pid, x.reseau ?? "instagram", x.format ?? "feed", x.titre, `${x.titre}, en quelques mots.`, "", JSON.stringify(Array.from({ length: x.medias ?? 1 }, (_, k) => `m${k}`)), x.status ?? (x.le ? "published" : "approved"), x.prevue ?? null, x.le ?? null, "v2", x.groupe ?? null, 1, 1);
  return i;
}
async function boutique(noms: string[] = []) {
  const u = await account(), pid = project(u) as string;
  for (const title of noms) createProduct(pid, { title, price: 2900, status: "active" } as never);
  return { u, pid, p: () => loadProject(pid) };
}
async function services(quoi: { name: string }[]) {
  const u = await account(), pid = project(u, "services") as string;
  run("UPDATE projects SET product_json='{}', sector=NULL WHERE id=?", pid);
  saveServices(pid, { services: quoi.map((x) => ({ name: x.name, description: "", price: "" })) } as never);
  return { u, pid, p: () => loadProject(pid) };
}

describe("l'idée du jour, pour son métier", () => {
  it("chaque métier a assez d'idées pour ne jamais redire la même dans la semaine ; santé, droit et funéraire n'en ont aucune", () => {
    for (const m of METIERS) {
      const l = ideesDuMetier(m.cle);
      if (m.cle === "reserve") { expect(l).toEqual([]); continue; }
      expect(l.length, m.cle).toBeGreaterThanOrEqual(15);
      expect(new Set(l.map((x) => x.dit[0])).size, m.cle).toBe(l.length);
      for (const { dit: [f, e] } of l) {
        expect(f.length, f).toBeLessThan(170); expect(f, f).toMatch(/[.?]$/); expect(e.length, f).toBeGreaterThan(15);
        // Ni mot anglais, ni chiffre d'effet, ni promesse.
        expect(f, f).not.toMatch(/\b(?:story|reel|post|feed|like|hashtag|engagement|algorithme|call|content)\b|%|garanti|booste/i);
      }
    }
  });
  it("la même toute la journée ; jamais deux fois en sept jours ; « ce week-end » jamais un lundi", async () => {
    const s = await services([{ name: "Restaurant de quartier, menu du jour" }]), le = (k: number, h = 9) => fr(() => ideeDuJour(s.p(), LE("2027-01-04", h) + k * JOUR))!;
    expect(le(0, 7)).toEqual(le(0, 21));
    const suite = Array.from({ length: 42 }, (_, k) => le(k));
    for (let k = 0; k < 42; k++) { expect(suite.slice(Math.max(0, k - 6), k).map((x) => x.texte), `jour ${k}`).not.toContain(suite[k].texte); if (/week-end/.test(suite[k].texte)) expect([2, 3, 4]).toContain(k % 7); }
    expect(new Set(suite.map((x) => x.texte)).size).toBeGreaterThanOrEqual(14);
    expect(suite.some((x) => /plat du jour|service|cuisine|carte/.test(x.texte))).toBe(true);
    expect(suite[0].demande).toBe(`On fait ton idée du jour : « ${suite[0].texte} »`);
    expect(en(() => ideeDuJour(s.p(), LE("2027-01-04")))!.texte).toMatch(/^[A-Z][\x20-\x7e’“”é]+$/);
  });
  it("un jour sur deux, ce qui est à lui : un produit que ses publications ne montrent pas ; jamais tant qu'il n'a rien publié", async () => {
    const s = await boutique(["Lampe Aube", "Coussin Dune", "Vase Rive"]), semaine = () => Array.from({ length: 8 }, (_, k) => fr(() => ideeDuJour(s.p(), LE("2027-02-01") + k * JOUR))!);
    expect(semaine().some((x) => x.cle.startsWith("produit:"))).toBe(false);
    publication(s.pid, { titre: "La lampe Aube, le soir", le: LE("2027-01-28") });
    const siens = semaine().filter((x) => x.cle.startsWith("produit:"));
    expect(siens.length).toBe(4);
    expect(siens.map((x) => x.texte).join()).not.toContain("Lampe Aube");
    expect(new Set(siens.map((x) => x.texte)).size).toBe(2);
    expect(siens[0]).toMatchObject({ texte: expect.stringMatching(/^« (?:Coussin Dune|Vase Rive) » n'apparaît dans aucune de tes publications des deux derniers mois\./), demande: expect.stringMatching(/^Prépare une publication sur « /) });
  });
  it("un cabinet médical n'en reçoit jamais ; elle est dans sa journée, et SINA la connaît", async () => {
    const m = await services([{ name: "Cabinet dentaire, soins et prothèses" }]);
    expect(ideeDuJour(m.p(), LE("2027-02-01"))).toBeNull();
    const s = await services([{ name: "Coiffure et coloration" }]), at = LE("2027-02-01"), j = await fr(() => journeePrete(s.p(), at, { construit: true }));
    expect(j.idee).toEqual(fr(() => ideeDuJour(s.p(), at)));
    // Pendant que son projet se monte, la journée n'a pas à lui donner des idées.
    expect((await fr(() => journeePrete(s.p(), at, { construit: false }))).idee).toBeNull();
    const { leMoment } = await import("@/lib/syna-agent/cerveau/moment"), J = await import("@/lib/syna-agent/journey");
    const etape = (k: number) => ({ ...J.emptyJourney(), steps: Object.fromEntries(Array.from({ length: 14 }, (_, n) => [n, { status: n < k ? "done" : "todo" }])) }) as never;
    expect(fr(() => leMoment({ cid: "x", pid: s.pid, j: etape(9), depuis: null, at }))).toContain(j.idee!.texte);
    expect(fr(() => leMoment({ cid: "x", pid: s.pid, j: etape(3), depuis: null, at }))).not.toContain(j.idee!.texte);
  });
});

describe("le point du mois compte juste", () => {
  it("ce qu'il a daté et publié lui-même compte ; la même sur deux réseaux n'en est qu'une ; une vieille ne compte pas", async () => {
    const s = await boutique(), [a, b] = bornesDuMois("2026-11", "Europe/Paris");
    publication(s.pid, { titre: "Un", le: LE("2026-11-04"), prevue: LE("2026-11-04") });
    publication(s.pid, { titre: "Deux", le: LE("2026-11-10"), groupe: "g1" }); publication(s.pid, { titre: "Deux", le: LE("2026-11-10"), groupe: "g1", reseau: "facebook" });
    publication(s.pid, { titre: "Prévue, pas parue", prevue: LE("2026-11-20") }); publication(s.pid, { titre: "Octobre", le: LE("2026-10-20") }); publication(s.pid, { titre: "Brouillon", status: "draft", prevue: LE("2026-11-21") });
    expect(publicationsDuMois(s.pid, "2026-11", a, b)).toEqual({ parues: 2, prevues: 3 });
    const c = await fr(() => chiffresDuMois(s.p(), "2026-11"));
    expect(c.find((x) => x.cle === "publiees")).toMatchObject({ libelle: "publications parues", valeur: 2 });
  });
  it("les vues de ses réseaux : ce qu'il a noté, sinon « non disponible » et comment y remédier", async () => {
    const s = await boutique(), x = publication(s.pid, { titre: "Un", le: LE("2026-11-04") }), lire = async () => (await fr(() => chiffresDuMois(s.p(), "2026-11"))).find((c) => c.cle === "personnes")!;
    expect(await lire()).toMatchObject({ valeur: null, raison: expect.stringMatching(/pas reliés.*Note leurs chiffres/) });
    fr(() => noterChiffres({ id: s.pid }, x, { vues: 320 }));
    expect(await lire()).toMatchObject({ valeur: 320, source: "les chiffres que tu as notés sur 1 publication" });
  });
  it("ce qui a le mieux marché : comparé, avec ce qui la rendait différente ; une seule mesurée n'est jamais « la meilleure »", async () => {
    const s = await boutique(), a = publication(s.pid, { titre: "Dans l'atelier", le: LE("2026-11-04", 9) });
    fr(() => noterChiffres({ id: s.pid }, a, { vues: 100 }));
    expect(ceQuiAMarche(s.p(), "2026-11", [])).toEqual([]);
    const b = publication(s.pid, { titre: "Une place à soi", le: LE("2026-11-12", 20), medias: 4 }), c = publication(s.pid, { titre: "La livraison", le: LE("2026-11-18", 9) });
    fr(() => { noterChiffres({ id: s.pid }, b, { vues: 1_200 }); noterChiffres({ id: s.pid }, c, { vues: 200 }); });
    const [r] = fr(() => ceQuiAMarche(s.p(), "2026-11", []));
    expect(r.phrase.replace(/[\u00a0\u202f]/g, " ")).toBe("Ta publication « Une place à soi » (Instagram) : 1 200 vues, 8 fois la moyenne des autres. C'était la seule avec plusieurs photos et publiée le soir.");
    expect(r.demande).toMatch(/^« Une place à soi » a bien marché sur Instagram : prépare-m'en une autre/);
  });
  it("la page la plus regardée après l'accueil, et ce qui s'est le plus vendu", async () => {
    const s = await boutique(), vue = (page: string, n: number) => run("INSERT INTO visites(project_id,jour,page,vues) VALUES(?,?,?,?)", s.pid, "2026-11-08", page, n);
    vue("/", 90); vue("/pages/about", 24); vue("/pages/legal", 40); vue("/pages/contact", 6);
    const l = fr(() => ceQuiAMarche(s.p(), "2026-11", [{ cle: "vendus", libelle: "ce qui s'est vendu", valeur: 15, texte: "Tapis rose (12), Brique (3)", source: "ta boutique" }]));
    expect(l.map((x) => x.cle)).toEqual(["page", "vente"]);
    expect(l[0].phrase).toMatch(/après l'accueil, c'est la page « .+ » qu'on regarde le plus : 24 vues sur 160\./);
    expect(l[1].phrase).toBe("Ce qui s'est le plus vendu : « Tapis rose », 12 fois.");
    expect(fr(() => nomDePage(s.pid, "/"))).toBe("l'accueil");
  });
  it("trois actions au plus, chacune avec sa demande : ses clients, ce qui a marché, puis le plus utile", () => {
    const chose = (n: number) => ({ cle: `c${n}`, texte: `Chose ${n}.`, demande: `Fais ${n}.`, onglet: n === 1 ? "calendrier" : null });
    const a = fr(() => actionsDuMois({ revient: { lus: 6, sujets: [{ cle: "x", genre: "question", nom: "la livraison", personnes: 3, messages: [], propose: "Écris la réponse sur ton site.", demande: "On écrit la livraison." }] }, reussites: [{ cle: "vente", phrase: "…", demande: "Mets-le en avant." }], aFaire: [chose(1), chose(2)] }));
    expect(a.map((x) => x.texte)).toEqual(["La livraison : Écris la réponse sur ton site.", "Mets en avant ce qui se vend le mieux, sur ton site et dans tes publications.", "Chose 1."]);
    expect(a.map((x) => x.demande)).toEqual(["On écrit la livraison.", "Mets-le en avant.", "Fais 1."]); expect(a[2].onglet).toBe("calendrier");
    expect(actionsDuMois({ revient: null, reussites: [], aFaire: [chose(1), chose(2)] })).toHaveLength(2);
  });
});

describe("le point lui est envoyé", () => {
  afterEach(() => { delete courrielDuPointDeps.sendMail; });
  it("un e-mail, une seule fois, avec les chiffres, ce qui a marché, quoi faire et le lien ; rien sans envoi réglé", async () => {
    const s = await boutique(["Lampe Aube"]), envois: { to: string; subject: string; text: string; html?: string }[] = [], tache = () => fr(() => runPointDuMoisJob({ job: { id: "j", project_id: s.pid }, payload: { month: "2026-11" } }));
    const a = publication(s.pid, { titre: "Une place à soi", le: LE("2026-11-12") }), b = publication(s.pid, { titre: "La livraison", le: LE("2026-11-18") });
    fr(() => { noterChiffres({ id: s.pid }, a, { vues: 900 }); noterChiffres({ id: s.pid }, b, { vues: 100 }); });
    courrielDuPointDeps.sendMail = async (m) => { envois.push(m); };
    await tache(); await tache();
    expect(envois).toHaveLength(1);
    const [m] = envois;
    expect(m.to).toBe(one<{ email: string }>("SELECT email FROM users WHERE id=?", s.u.id)!.email);
    expect(m.subject).toMatch(/^Ton point du mois : novembre 2026 — /);
    for (const x of ["Publications parues : 2", "Ce qui a le mieux marché", "Une place à soi", "Ce que je te propose de faire ce mois-ci", `/studio/${s.pid}/pilote`]) expect(m.text, x).toContain(x);
    expect(`${m.text}${m.html}`).not.toMatch(/undefined|null|\[object|NaN/); expect(m.html).toContain("Une place à soi");
    expect(one<{ n: number }>("SELECT COUNT(*) n FROM ai_calls WHERE project_id=?", s.pid)!.n).toBe(0);
    // Sans envoi réglé, le point se fait quand même : il l'attend dans le Studio.
    delete courrielDuPointDeps.sendMail;
    const t = await boutique(); await expect(fr(() => runPointDuMoisJob({ job: { id: "j", project_id: t.pid }, payload: { month: "2026-11" } }))).resolves.toMatchObject({ month: "2026-11" });
  });
  it("un nom avec un signe étrange ne casse pas l'e-mail ; en anglais, tout est en anglais", async () => {
    const s = await boutique(), point = await fr(() => pointDuMois(s.p(), "2026-11", { ia: false })), m = fr(() => courrielDuPoint({ id: s.pid, name: "Sel & <Mer>" }, point));
    expect(m.html).toContain("Sel &amp; &lt;Mer&gt;"); expect(m.html).not.toContain("<Mer>");
    const p2 = await en(() => pointDuMois(s.p(), "2026-10", { ia: false })), e = en(() => courrielDuPoint({ id: s.pid, name: "Tide" }, p2));
    expect(e.text).not.toMatch(/\b(?:publications parues|Bonjour|mois)\b/);
  });
});
