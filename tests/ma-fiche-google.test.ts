/**
 * L'ÉCRAN DE SA FICHE GOOGLE (engagement 4) : ce qu'il a à coller vient de ses vraies informations, ce qui a changé se voit, ce qui manque est
 * dit ; ses publications gardent leur date, jamais une date passée ; ses avis et leurs réponses restent. Aucun branchement, aucune IA.
 */
import { NextRequest } from "next/server";
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
const jar = { token: "" };
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (jar.token ? { value: jar.token } : undefined), set: () => {}, delete: () => {} }), headers: async () => new Headers() }));
import * as route from "@/app/api/projects/[id]/fiche-google/route";
import { id, now, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { saveAsset } from "@/lib/library";
import { createProduct } from "@/lib/products/catalog";
import { loadProject } from "@/lib/projects";
import { sha256 } from "@/lib/secrets";
import { setSetting } from "@/lib/settings";
import { creerSoiMeme } from "@/lib/social-v2/soi-meme";
import { avisGardes, changerAvis, ficheGoogleDeps, garderAvis, reponseAvis } from "@/lib/suivi/fiche-google";
import { changementsGoogle, defautsDescription, ecrireDescription, morceaux, noterColle, noterPubliee, photosConseillees, publicationsAVenir } from "@/lib/suivi/ma-fiche-google";
import { saveCompany } from "@/lib/syna-agent/activity";
import { chosesAFaire } from "@/lib/syna-agent/choses-a-faire";
import { payingUser } from "./sites-fixtures";

const fr = <T>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn), JOUR = 86_400_000;
afterEach(() => { delete ficheGoogleDeps.ecrire; setSetting("suivi.ficheGoogle", ""); });
async function projet(o: { services?: object | null; produit?: object; histoire?: string } = {}) {
  const u = await payingUser("google"), pid = id(), services = o.services === undefined ? { services: [{ key: "a", name: "Révision complète", price: "45 €", description: "Freins, vitesses et roues, le jour même. Un essai avant de vous le rendre." }, { key: "b", name: "Crevaison", price: "18 €" }], area: "Lyon, Villeurbanne", hours: "Du mardi au samedi, 9 h à 18 h", phone: "", email: "", address: "", bookingUrl: "", contactMode: "call" } : o.services;
  run("INSERT INTO projects(id,user_id,name,status,business_type,product_json,settings_json,business_json,brand_json,created_at,updated_at) VALUES(?,?,'Bécane','draft',?,?,'{}',?,?,?,?)", pid, u.id, services ? "services" : "products", JSON.stringify(o.produit ?? { category: "Réparation de vélos", summary: "Un atelier qui répare tous les vélos, même les plus vieux." }), JSON.stringify(services ?? {}), JSON.stringify({ name: "Bécane", tagline: "", story: o.histoire ?? "Le prix est dit avant de commencer.", palette: {}, fonts: {}, logo: {} }), now(), now());
  await fr(async () => saveCompany(pid, { phone: "04 00 00 03 30", address: "27 quai des Brotteaux, 69006 Lyon" }));
  return { u, pid, p: () => loadProject(pid) };
}
const un = (p: ReturnType<typeof loadProject>, cle: string) => fr(() => morceaux(p)).find((m) => m.cle === cle);

describe("ce qu'il a à coller", () => {
  it("vient de sa fiche, dans la longueur de Google, en phrases entières, sans prix ni numéro dans la description", async () => {
    const { p } = await projet(), d = un(p(), "description")!;
    expect(d.texte).toBe("Bécane : réparation de vélos. Un atelier qui répare tous les vélos, même les plus vieux. Le prix est dit avant de commencer. Nos prestations : Révision complète, Crevaison. Nous intervenons à Lyon, Villeurbanne.");
    expect(await fr(async () => defautsDescription(d.texte))).toEqual([]);
    expect(d).toMatchObject({ max: 750, aLui: true, etat: "jamais" });
    expect(un(p(), "nom")!.texte).toBe("Bécane");
    expect(un(p(), "categorie")!.texte).toBe("Réparation de vélos");
    expect(un(p(), "horaires")!.texte).toBe("Du mardi au samedi, 9 h à 18 h");
    expect(un(p(), "offre")!.lignes).toEqual([{ nom: "Révision complète", prix: "45 €", texte: "Freins, vitesses et roues, le jour même. Un essai avant de vous le rendre." }, { nom: "Crevaison", prix: "18 €", texte: "" }]);
    // Une très longue histoire : coupée à une phrase, jamais au milieu d'un mot.
    const long = await projet({ histoire: Array.from({ length: 40 }, (_, i) => `Phrase numéro ${i + 1} de son histoire.`).join(" ") }), t = un(long.p(), "description")!.texte;
    expect(t.length).toBeLessThanOrEqual(750); expect(t).toMatch(/\.$/); expect(t).not.toMatch(/…/);
  });
  it("ce que le Studio ne sait pas n'est pas inventé : il dit où l'ajouter", async () => {
    const { pid, p } = await projet({ services: null, produit: {}, histoire: "" });
    run("UPDATE projects SET settings_json='{}' WHERE id=?", pid);
    const vides = fr(() => morceaux(p())).filter((m) => m.manque);
    expect(vides.map((m) => [m.cle, m.texte, m.manque!.onglet])).toEqual([["categorie", "", "produit"], ["description", "", "produit"], ["telephone", "", "gestion?vue=entreprise"], ["adresse", "", "gestion?vue=entreprise"], ["site", "", "boutique"], ["offre", "", "catalogue"]]);
    // Les horaires d'une boutique n'ont pas de case dans le Studio : on ne l'envoie pas vers un écran qui ne les demande pas. Un métier de services, lui, les écrit dans « Activité ».
    const s = await projet({ services: { services: [], hours: "", area: "", phone: "", email: "", address: "", bookingUrl: "" } });
    expect(un(s.p(), "horaires")).toMatchObject({ texte: "", manque: { onglet: "produit" } });
  });
  it("une adresse discrète ne part jamais sur Google : sa zone, et comment masquer l'adresse", async () => {
    const { pid, p } = await projet();
    await fr(async () => saveCompany(pid, { addressDiscreet: true }));
    expect(un(p(), "adresse")).toBeUndefined();
    expect(JSON.stringify(fr(() => morceaux(p())))).not.toMatch(/Brotteaux/);
    expect(un(p(), "zone")).toMatchObject({ texte: "Lyon, Villeurbanne", aide: expect.stringMatching(/masquez-la/) });
  });
  it("une boutique : ses produits, leurs vrais prix, sans description tronquée", async () => {
    const { pid, p } = await projet({ services: null });
    createProduct(pid, { title: "Sonnette en laiton", price: 1950, status: "active", description_html: "<p>Un son clair, qui porte loin. Se fixe sans outil.</p>", variants: [{ options: [], price: 1950 }] } as never);
    expect(un(p(), "offre")).toMatchObject({ nom: "Les produits", lignes: [{ nom: "Sonnette en laiton", prix: "19,50 €", texte: "Un son clair, qui porte loin. Se fixe sans outil." }] });
  });
});

describe("ce qui a changé depuis", () => {
  it("il dit avoir collé ; un numéro change chez lui, la fiche le signale et montre ce qui est encore sur Google", async () => {
    const { pid, p } = await projet();
    fr(() => noterColle(p(), ["nom", "telephone", "horaires"]));
    expect(un(p(), "telephone")).toMatchObject({ etat: "a-jour", avant: null });
    expect(un(p(), "adresse")!.etat).toBe("jamais");
    expect(fr(() => changementsGoogle(p()))).toEqual([]);
    await fr(async () => saveCompany(pid, { phone: "04 00 00 99 99" }));
    expect(fr(() => changementsGoogle(p())).map((m) => [m.cle, m.avant, m.texte])).toEqual([["telephone", "04 00 00 03 30", "04 00 00 99 99"]]);
    expect(fr(() => chosesAFaire(p(), now(), { max: 9 })).find((x) => x.cle === "google")).toMatchObject({ onglet: "publications#google", texte: "Ta fiche Google n'est plus à jour : le téléphone. Tout est prêt à recopier." });
    fr(() => noterColle(p(), ["telephone"]));
    expect(fr(() => changementsGoogle(p()))).toEqual([]);
  });
  it("sa description à lui reste ; un lien, un numéro ou une promotion est refusé avec la raison", async () => {
    const { p } = await projet();
    fr(() => ecrireDescription(p(), "Je répare votre vélo le jour même, au prix annoncé."));
    expect(un(p(), "description")!.texte).toBe("Je répare votre vélo le jour même, au prix annoncé.");
    for (const [t, raison] of [["Appelez le 04 00 00 03 30", /téléphone/], ["Tout est sur becane.fr", /adresse de site/], ["-20 % en juin", /promotions/], ["a".repeat(751), /751 signes/]] as const) expect(() => fr(() => ecrireDescription(p(), t))).toThrow(raison);
    fr(() => ecrireDescription(p(), ""));
    expect(un(p(), "description")!.texte).toMatch(/^Bécane : réparation de vélos\./);
  });
});

describe("ses publications", () => {
  it("une par semaine, à leur propre date, jamais une date ni une heure passée ; faite, elle le reste", async () => {
    const { u, pid, p } = await projet(), lundi = Date.UTC(2027, 0, 4, 8, 0); // lundi 4 janvier 2027, 9 h à Paris
    const pub = (texte: string, at: number) => fr(() => creerSoiMeme(p(), u.id, { cle: id(), networks: ["facebook"], title: "", caption: texte, hashtags: "", link: null, media: [], at, brouillon: false }));
    vi.useFakeTimers({ now: lundi - 20 * JOUR, toFake: ["Date"] });
    try {
      pub("Une date passée.", lundi - 5 * JOUR); pub("Ce matin, trop tôt.", lundi - 3_600_000); pub("L'atelier rouvre ce mercredi. Appelez le 04 00 00 03 30 #velo", lundi + 2 * JOUR); pub("La même semaine.", lundi + 3 * JOUR); pub("Semaine d'après.", lundi + 8 * JOUR);
      // Une publication qu'il n'a pas encore acceptée n'est jamais proposée ; l'accord lui-même a son essai (soi-meme).
      vi.setSystemTime(lundi);
      expect(fr(() => publicationsAVenir(p(), lundi))).toEqual([]);
      run("UPDATE posts SET status='approved' WHERE project_id=?", pid);
      const l = fr(() => publicationsAVenir(p(), lundi));
      expect(l.map((x) => [x.ymd, x.jour, x.texte])).toEqual([["2027-01-06", "mercredi 6 janvier", "L'atelier rouvre ce mercredi. Appelez le"], ["2027-01-12", "mardi 12 janvier", "Semaine d'après."]]);
      fr(() => noterPubliee(p(), l[0].ref, true, lundi));
      expect(fr(() => publicationsAVenir(p(), lundi)).map((x) => x.faite)).toEqual([true, false]);
      expect(fr(() => publicationsAVenir(p(), lundi + 30 * JOUR))).toEqual([]);
    } finally { vi.useRealTimers(); }
  });
});

describe("ses photos", () => {
  it("seulement ses vraies photos : jamais une image créée, refusée ou mise de côté", async () => {
    const { u, pid, p } = await projet(), photo = async (o: { origin?: string; role?: string; l?: number; h?: number }) => saveAsset({ projectId: pid, userId: u.id, name: "x.jpg", mime: "image/jpeg", role: o.role ?? "lifestyle", origin: (o.origin ?? "upload") as never, data: await sharp({ create: { width: o.l ?? 1600, height: o.h ?? 1000, channels: 3, background: "#789" } }).jpeg().toBuffer() });
    const vraie = await photo({}), carree = await photo({ l: 900, h: 900 }), creee = await photo({ origin: "generated" }), refusee = await photo({}), deCote = await photo({});
    run("UPDATE assets SET status='rejected' WHERE id=?", refusee.id); run("UPDATE assets SET meta=json_set(meta,'$.verification.etat','a_verifier') WHERE id=?", deCote.id);
    const l = fr(() => photosConseillees(p()));
    expect(l.map((x) => x.id)).toEqual([vraie.id, carree.id]);
    expect(l[0].dit).toMatch(/couverture/);
    expect(l.map((x) => x.id)).not.toContain(creee.id);
  });
});

describe("ses avis", () => {
  it("un avis collé deux fois n'en fait qu'un ; la réponse de SINA rejoint l'avis collé ; publié, il passe à la fin", async () => {
    const { u, pid } = await projet(), avis = { auteur: "Julie Martin", texte: "Mon vélo est revenu comme neuf, le soir même.", note: 5 };
    garderAvis(pid, avis); garderAvis(pid, avis);
    const mauvais = garderAvis(pid, { auteur: "Paul", texte: "Une heure de retard.", note: 2 });
    expect(avisGardes(pid).map((x) => [x.auteur, x.note, x.reponse])).toEqual([["Paul", 2, ""], ["Julie Martin", 5, ""]]);
    ficheGoogleDeps.ecrire = async () => ({ reponse: "Julie, merci : un vélo revenu comme neuf le soir, c'est ce que j'aime. Théo" });
    await fr(() => reponseAvis({ id: pid, userId: u.id, name: "Bécane" }, avis, "Théo"));
    expect(avisGardes(pid)).toHaveLength(2);
    expect(avisGardes(pid).find((x) => x.auteur === "Julie Martin")!.reponse).toMatch(/^Julie, merci/);
    fr(() => changerAvis(pid, mauvais, { reponse: "Paul, vous avez raison pour le retard." })); fr(() => changerAvis(pid, mauvais, { repondu: true }));
    expect(avisGardes(pid).map((x) => [x.auteur, !!x.reponduLe])).toEqual([["Julie Martin", false], ["Paul", true]]);
    expect(() => fr(() => changerAvis("ailleurs", mauvais, { supprimer: true }))).toThrow(/plus là/);
  });
});

describe("la route", () => {
  it("le propriétaire seul, avec un forfait ; éteinte dans les réglages, elle le dit", async () => {
    const { u, pid } = await projet(), connecter = (userId: string) => { jar.token = id(); run("INSERT INTO sessions(id,user_id,expires_at,created_at) VALUES(?,?,?,?)", sha256(jar.token), userId, now() + JOUR, now()); };
    const get = () => route.GET(new NextRequest(`https://studio.test/api/projects/${pid}/fiche-google`), { params: Promise.resolve({ id: pid }) }), post = (b: object) => route.POST(new NextRequest(`https://studio.test/api/projects/${pid}/fiche-google`, { method: "POST", headers: { origin: "https://studio.test" }, body: JSON.stringify(b) }), { params: Promise.resolve({ id: pid }) });
    connecter((await payingUser("intrus")).id);
    expect((await get()).status).toBeGreaterThanOrEqual(403);
    connecter(u.id);
    expect(await (await get()).json()).toMatchObject({ ouvert: true, jamaisCollee: true, changements: 0, guide: expect.any(Array) });
    expect(await (await post({ action: "colle", cles: ["nom"] })).json()).toMatchObject({ jamaisCollee: false });
    expect((await post({ action: "avis", auteur: "", texte: "x", note: null })).status).toBe(400);
    setSetting("suivi.ficheGoogle", "0");
    expect(await (await get()).json()).toEqual({ ouvert: false });
    expect((await post({ action: "colle", cles: ["nom"] })).status).toBe(409);
  });
});
