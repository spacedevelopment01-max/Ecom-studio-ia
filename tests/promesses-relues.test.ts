/**
 * LES DIX-SEPT ENGAGEMENTS RELUS À FROID (23 décembre 2026) : ce qui était dit sans être tout à fait vrai, promesse par promesse. Une boutique reçoit
 * ses messages dans son e-mail ; un métier de santé ne demande pas d'avis ; le point du mois ne redemande pas une chose faite ; une boutique qui vend a
 * son point ; les visites se lisent chaque jour ; la relecture regarde vraiment les pages au téléphone ; l'affiche accompagne la campagne ; une question
 * de droit a toujours son professionnel. Clients inventés, aucun appel réseau, aucune IA.
 */
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
process.env.STUDIO_SYNA_AGENT = "1";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
import { ajouterLaDictee } from "@/components/studio/dictee";
import { ajouterEnPlus, vueEnPlus } from "@/lib/contenus/prestations-en-plus";
import { id, now, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { assezFine, FORMATS } from "@/lib/imprimes/formats";
import { assetUrl, saveAsset } from "@/lib/library";
import { loadProject, saveBrand, saveServices } from "@/lib/projects";
import { repondreALOffre, saisonDuProjet } from "@/lib/saison/campagnes";
import { relectureDeps, relectureDuMois, vueDeLaRelecture } from "@/lib/sites/relecture";
import { ensureSiteTables } from "@/lib/sites/store";
import { compterVue } from "@/lib/sites/visites";
import { domaineDe, professionnelPour } from "@/lib/suivi/bras-droit";
import { noter } from "@/lib/suivi/carnet";
import { ficheGoogleDeps, reponseAvis } from "@/lib/suivi/fiche-google";
import { mesuresDeps, mesuresDuProjet } from "@/lib/suivi/mesures";
import { fixerObjectif, objectifDuProjet } from "@/lib/suivi/objectif";
import { sectionHtml } from "@/lib/syna-agent/custom-theme/theme";
import * as S from "@/lib/syna-agent/custom-theme/theme";
import { chosesAFaire } from "@/lib/syna-agent/choses-a-faire";
import { journeePrete, planifierPointsDuMois, pointDuMois, suiviDuProjet } from "@/lib/syna-agent/rendez-vous";
import { account, project } from "./conversation209-fixtures";
import { siteDeSina } from "./site-de-sina-fixture";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn), en = <T,>(fn: () => T) => runWithLang({ ui: "en", content: "en" }, fn), JOUR = 86_400_000;
beforeEach(() => { vi.stubEnv("SITES_DOMAIN", "sites.test"); vi.stubGlobal("fetch", async () => { throw new Error("Réseau interdit"); }); mesuresDeps.shopify = () => undefined; mesuresDeps.woo = () => null; relectureDeps.controler = async () => null; });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers(); delete mesuresDeps.shopify; delete mesuresDeps.woo; delete relectureDeps.controler; delete ficheGoogleDeps.ecrire; });
const client = async (genre: "services" | "products" = "services", activite = "") => {
  const u = await account(), pid = project(u, genre) as string;
  if (activite) { run("UPDATE projects SET product_json=? WHERE id=?", JSON.stringify({ name: activite, summary: "" }), pid); saveServices(pid, { ...loadProject(pid).services, services: [{ key: "a", name: activite, source: "client" }] } as never); }
  return { u, pid, p: () => loadProject(pid) };
};
const publier = (pid: string, userId: string, at: number) => { ensureSiteTables(); run("INSERT INTO site_publications (id, project_id, user_id, number, theme_version_id, spec_hash, theme_fingerprint, code_commit, status, pages, bytes, manifest_sha, origin, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)", id(), pid, userId, 1, "t", "h", "f", "c", "ready", 3, 10, "m", "https://site.test", at); };

describe("ses messages et ses visites", () => {
  it("une boutique : ses messages arrivent dans son e-mail ; un service : son site n'est pas en ligne", async () => {
    const b = await client("products"), s = await client(), lue = async (p: { id: string; userId: string }) => (await fr(() => mesuresDuProjet(p, "2026-12-01", "2026-12-31", 0, now()))).find((c) => c.cle === "demandes")!;
    expect(await lue(b.p())).toMatchObject({ valeur: null, raison: "non disponible : les messages de ta boutique arrivent dans son e-mail, pas dans le Studio" });
    expect((await lue(s.p())).raison).toBe("non disponible : ton site n'est pas en ligne");
  });
  it("les visites se lisent dans la journée après la première semaine aussi ; sans compteur, rien n'est dit", async () => {
    const { u, pid, p } = await client(), at = Date.UTC(2026, 11, 20, 9);
    expect((await fr(() => journeePrete(p(), at))).message).not.toMatch(/visite|page de ton site/);
    publier(pid, u.id, at - 30 * JOUR);
    expect((await fr(() => journeePrete(p(), at))).message).toContain("Aucune visite comptée depuis hier.");
    for (let i = 0; i < 3; i++) compterVue(pid, "/", at - 3_600_000);
    const j = await fr(() => journeePrete(p(), at));
    expect(j.message).toContain("3 pages de ton site ont été vues depuis hier."); expect(j.chiffres.find((c) => c.cle === "visites")!.valeur).toBe(3);
    // La première semaine, « Premier résultat » les dit déjà : jamais deux fois.
    const n = await client(); publier(n.pid, n.u.id, at - 2 * JOUR); compterVue(n.pid, "/", at - 3_600_000);
    const m = (await fr(() => journeePrete(n.p(), at))).message; expect(m).toContain("Premier résultat : 1 page"); expect(m.match(/page/g)).toHaveLength(1);
  });
});

describe("le point du mois reste vrai", () => {
  it("ce qui a été fait depuis n'y est plus demandé, et ce qui reste se dit avec les mots du jour", async () => {
    const { pid, p } = await client("services", "Pose de parquet"), at = Date.UTC(2026, 11, 2, 9);
    run("UPDATE projects SET created_at=? WHERE id=?", Date.UTC(2026, 9, 1), pid);
    ensureSiteTables();
    const demande = (x: string, le: number) => run("INSERT INTO site_requests (id, project_id, publication_id, hostname, page, fields, email, ip_hash, created_at, notified, kind) VALUES (?,?,?,?,?,?,?,?,?,?,?)", x, pid, "pub", "site.test", "/contact", JSON.stringify({ nom: "Ana", message: "Bonjour" }), "ana@essai.test", "h", le, 0, "contact");
    const a = id(), b = id(); demande(a, at - JOUR); demande(b, at - JOUR);
    const point = await fr(() => pointDuMois(p(), "2026-11", { ia: false, at }));
    expect(point.actions!.find((x) => x.cle === "demandes")!.texte).toMatch(/^2 personnes/);
    const vue = async () => (await fr(() => suiviDuProjet(pid, at + JOUR)))!.point!;
    run("UPDATE site_requests SET handled_at=? WHERE id=?", at, a);
    expect((await vue()).actions!.find((x) => x.cle === "demandes")!.texte).toMatch(/^Une personne qui t'a écrit/);
    run("UPDATE site_requests SET handled_at=? WHERE id=?", at, b);
    expect((await vue()).actions!.some((x) => x.cle === "demandes")).toBe(false); expect((await vue()).chiffres).toEqual(point.chiffres);
  });
  it("une boutique reliée qui vend sans calendrier ni facture reçoit son point ; un projet sans rien, non", async () => {
    const b = await client("products"), vide = await client("products"), at = Date.UTC(2026, 11, 1, 9), file: string[] = [];
    for (const x of [b, vide]) run("UPDATE projects SET created_at=? WHERE id=?", Date.UTC(2026, 9, 1), x.pid);
    const c = id();
    run("INSERT INTO connections (id,user_id,provider,external_id,name,scopes,status,created_at,updated_at) VALUES (?,?,?,?,?,?,'active',1,1)", c, b.u.id, "shopify", "essai.myshopify.com", "Essai", "read_orders"); run("INSERT INTO project_connections (project_id,connection_id) VALUES (?,?)", b.pid, c);
    planifierPointsDuMois(at, { enqueue: (i) => file.push(i.projectId), plan: () => "essentiel" });
    expect(file).toContain(b.pid); expect(file).not.toContain(vide.pid);
  });
  it("tant que l'hébergement des sites n'est pas ouvert, on ne lui demande pas de mettre son site en ligne", async () => {
    const { pid } = await siteDeSina(), t = S.loadCustomTheme(pid)!; S.saveCustomTheme(pid, { ...t, chosen: true } as never);
    const cles = () => fr(() => chosesAFaire(loadProject(pid), now(), { max: 40 })).map((x) => x.cle), ouvert = cles();
    vi.stubEnv("SITES_DOMAIN", ""); expect(cles()).toEqual(ouvert.filter((x) => x !== "en-ligne")); expect(cles()).not.toContain("en-ligne");
  });
});

describe("les avis et le droit", () => {
  it("le plan du mois d'un kinésithérapeute ne propose jamais de demander un avis ; celui d'un menuisier, si, à qui n'en a pas laissé", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 11, 14, 11) });
    const plan = async (activite: string, laisse = false) => {
      vi.setSystemTime(Date.UTC(2026, 10, 1)); const { u, pid, p } = await client("services", activite); vi.setSystemTime(Date.UTC(2026, 11, 14, 11));
      publier(pid, u.id, Date.UTC(2026, 10, 2));
      const f = noter(pid, { nom: "Zoé Martel", email: `zoe-${pid}@essai.test`, origine: "chantier", at: now() - 5 * JOUR } as never)!;
      if (laisse) run("UPDATE carnet_clients SET avis_recu_at=? WHERE id=?", now(), f.id);
      await fr(() => fixerObjectif(p(), { but: "demandes", cible: 5 }));
      return (await fr(() => objectifDuProjet(p())))!.fixe!.plan.map((x) => x.cle);
    };
    expect(await plan("Kinésithérapeute")).not.toContain("avis");
    expect(await plan("Menuisier")).toContain("avis");
    expect(await plan("Menuisier", true)).not.toContain("avis");
  });
  it("une réponse à un avis reçoit le ton de sa marque quand elle en a une", async () => {
    const { pid, p } = await client("services", "Menuisier"); let demande = "";
    ficheGoogleDeps.ecrire = async (_s, prompt) => { demande = prompt; return { reponse: "Julie, merci : savoir que la table est arrivée pile à l'heure chez vous nous fait plaisir. Marc" }; };
    const avis = { auteur: "Julie Martin", texte: "La table est magnifique, livrée pile à l'heure.", note: 5 };
    await fr(() => reponseAvis({ id: pid, userId: p().userId, name: "Atelier" }, avis, "Marc")); expect(demande).not.toContain("TON DE SA MARQUE");
    saveBrand(pid, { name: "Atelier", tagline: "", palette: { light: "#FAFAF9", dark: "#1B1B1B", primary: "#8A4B2A", secondary: "#C9A77C", accent: "#2F5D50" }, personality: ["franc", "chaleureux"] } as never);
    ficheGoogleDeps.ecrire = async (_s, prompt) => { demande = prompt; return { reponse: "Sacha, merci d'avoir parlé de la porte qui ferme enfin sans bruit, c'est ce que nous voulions. Marc" }; };
    await fr(() => reponseAvis({ id: pid, userId: p().userId, name: "Atelier" }, { auteur: "Sacha Petit", texte: "Ma porte ferme enfin sans bruit, travail soigné.", note: 5 }, "Marc"));
    expect(demande).toContain("TON DE SA MARQUE : franc, chaleureux");
  });
  it("licenciement, taux de TVA, droit à l'image : chaque question reconnue a son professionnel et ses questions", () => {
    for (const [q, qui] of [["Comment licencier un salarié ?", /droit du travail/], ["Quel taux de TVA pour une pose de parquet ?", /expert-comptable|service des impôts/], ["Ai-je le droit de publier la photo d'un client, le droit à l'image ?", /propriété industrielle|avocat/], ["La garantie décennale est-elle obligatoire pour moi ?", /avocat/]] as const) {
      const p = fr(() => professionnelPour(q))!; expect(domaineDe(q), q).not.toBeNull(); expect(p.qui, q).toMatch(qui); expect(p.questions.length, q).toBeGreaterThanOrEqual(2);
    }
    expect(professionnelPour("Écris un mot à mon fournisseur de bois")).toBeNull();
  });
});

describe("le site relu au téléphone", () => {
  it("chaque page affichée : ce qui déborde ou se coupe est dit pour elle, avec sa demande ; sans navigateur, la carte ne prétend rien", async () => {
    const { pid } = await siteDeSina(), t = S.loadCustomTheme(pid)!; S.saveCustomTheme(pid, { ...t, chosen: true } as never);
    const relire = (l: "fr" | "en" = "fr") => (l === "fr" ? fr : en)(() => relectureDuMois(loadProject(pid), { refaire: true }));
    expect((await relire())!).not.toHaveProperty("telephone");
    const page = S.loadCustomTheme(pid)!.pages[0]; let vues: readonly string[] = [], ecrans: readonly string[] | undefined;
    relectureDeps.controler = async (_h, l, o) => { vues = l; ecrans = o?.ecrans; return { vues: [], airs: [], defauts: [
      { page: page.key, ecran: "téléphone", uid: "x", quoi: "« Demander un devis » sort de l'écran" }, { page: page.key, ecran: "téléphone", uid: "x", quoi: "« Nos horaires » est écrit trop petit (11 px)" },
      { page: page.key, ecran: "téléphone", uid: "x", quoi: "un grand vide de 400 px" }, { page: page.key, ecran: "ordinateur", uid: "x", quoi: "« Autre » sort de l'écran" }] }; };
    const r = (await relire())!, x = r.aCorriger.filter((y) => y.genre === "telephone");
    expect(vues).toEqual(S.loadCustomTheme(pid)!.pages.map((y) => y.key)); expect(ecrans).toEqual(["téléphone"]); expect(r.telephone).toBe(vues.length);
    expect(x).toHaveLength(1);
    expect(x[0].dit).toBe(`Sur un téléphone, page « ${page.label} » : « Demander un devis » sort de l'écran ; « Nos horaires » est écrit trop petit.`);
    expect(x[0].demande).toContain("Corrige l'affichage au téléphone de ma page"); expect(x[0].dit).not.toMatch(/px|contraste/);
    expect((await relire("en"))!.aCorriger.find((y) => y.genre === "telephone")!.dit).toMatch(/^On a phone, page “.+”: “Demander un devis” runs off the screen; “Nos horaires” is too small to read\.$/);
    await relire(); relectureDeps.controler = async () => ({ defauts: [], vues: [], airs: [] });
    expect((await relire())!.regle.join(" ")).toContain("Sur un téléphone"); expect(fr(() => vueDeLaRelecture(loadProject(pid)))).toMatchObject({ etat: "lue", telephone: vues.length });
  }, 60_000);
});

describe("ce qui s'imprime et ce qui s'offre", () => {
  it("la campagne de saison a son affiche : le moment, sa date et son offre, déjà posés", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2027, 0, 26, 9) });
    const { pid, p } = await client("services", "Fleuriste, bouquets"); saveBrand(pid, { name: "Essai", tagline: "", palette: {} } as never);
    const c = fr(() => saisonDuProjet(p()))!.campagnes[0], u = new URL(c.affiche, "https://studio.test");
    expect(u.pathname).toBe(`/studio/${pid}/imprimes`); expect(Object.fromEntries(u.searchParams)).toEqual({ support: "affiche", titre: c.nom, date: c.quand.charAt(0).toUpperCase() + c.quand.slice(1) });
    const apres = new URL(fr(() => repondreALOffre(p(), c.cle, "Le ruban offert")).affiche, "https://studio.test"); expect(apres.searchParams.get("phrase")).toBe("Le ruban offert");
  });
  it("une photo de 1 080 points de large, la taille des réseaux, tient sur l'affichette d'étal", () => {
    expect(assezFine({ l: 1080, h: 1080 }, FORMATS.etal)).toBe(true); expect(assezFine({ l: 800, h: 800 }, FORMATS.etal)).toBe(false);
  });
  it("sa carte cadeau montre sa photo à lui, jamais celle d'un autre ; elle reste quand il ne change qu'un montant, et s'enlève", async () => {
    const { u, pid } = await siteDeSina(), image = async (projectId: string, userId: string) => (await saveAsset({ projectId, userId, data: await sharp({ create: { width: 1200, height: 800, channels: 3, background: "#7A5C3E" } }).jpeg().toBuffer(), name: "atelier.jpg", mime: "image/jpeg", role: "original", kind: "image", origin: "upload" } as never)).id;
    const mienne = await image(pid, u.id), autre = await client(), sienne = await image(autre.pid, autre.u.id);
    const carte = { genre: "cadeau", nom: "Carte cadeau", montants: ["40 €", "80 €"], validite: "Un an", reglement: "Sur place", remise: "À venir chercher" }, page = () => S.loadCustomTheme(pid)!.pages.find((x) => x.key === "cadeau")!.sections;
    fr(() => ajouterEnPlus(loadProject(pid), { ...carte, photo: mienne }));
    expect(page().map((x) => x.id)).toEqual(["tn-presentation", "tn-bande", "tn-deroule", "tn-questions", "tn-devis"]); expect(sectionHtml(page()[1])).toContain(assetUrl({ id: mienne }));
    fr(() => ajouterEnPlus(loadProject(pid), { ...carte, montants: ["50 €"] })); expect(sectionHtml(page()[1])).toContain(mienne);
    expect(fr(() => vueEnPlus(loadProject(pid))).genres.find((x) => x.genre === "cadeau")!.reponses.photo).toBe(mienne);
    fr(() => ajouterEnPlus(loadProject(pid), { ...carte, photo: sienne })); expect(page().map((x) => x.id)).not.toContain("tn-bande");
    fr(() => ajouterEnPlus(loadProject(pid), { ...carte, photo: mienne })); fr(() => ajouterEnPlus(loadProject(pid), { ...carte, photo: null })); expect(JSON.stringify(page())).not.toContain(mienne);
  });
  it("dicter s'ajoute à ce qu'il a écrit, avec une majuscule en début de phrase", () => {
    expect(ajouterLaDictee("", "  refaire une salle de bain ")).toBe("Refaire une salle de bain");
    expect(ajouterLaDictee("Un devis pour", "six mètres de gouttière")).toBe("Un devis pour six mètres de gouttière");
    expect(ajouterLaDictee("Bonjour.", "il faut deux jours")).toBe("Bonjour. Il faut deux jours");
    expect(ajouterLaDictee("Bonjour,\n", "il faut deux jours")).toBe("Bonjour,\nIl faut deux jours"); expect(ajouterLaDictee("Déjà écrit", " ")).toBe("Déjà écrit");
  });
});
