/**
 * TOUS LES MÉTIERS PAR LE MÊME CHEMIN (23 décembre 2026, ses mots : « tous les nouveaux thèmes des clients seront montés grâce aux images et
 * au codage »). Un restaurant, une agence immobilière, une coiffeuse et un artisan qui a de vraies réalisations, inventés ici : les pages
 * de leur métier, leurs pièces qui fonctionnent, leurs vraies données, leurs liens. La vraie tâche du Studio, des fournisseurs imités ;
 * aucun appel payant, aucun navigateur.
 */
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PLAN_SERVICES, repondre, S } from "./site-dessine-atelier";

vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (["anthropic", "openai"].includes(p) ? "cle-de-test-1234567890abcdef" : null) }));
const images = vi.hoisted(() => ({ dessins: [] as string[] }));
vi.mock("@/lib/ai/media-providers", async (orig) => {
  const png = (w: number, h: number, i: number) => sharp({ create: { width: w, height: h, channels: 3, background: { r: 120 + (i * 37) % 120, g: 90 + (i * 53) % 120, b: 80 + (i * 71) % 120 } } }).png().toBuffer();
  return { ...(await orig<object>()),
    aiSitePageMockup: async (_c: unknown, x: { prompt: string }) => { images.dessins.push(x.prompt); return png(256, 384, images.dessins.length); },
    aiSitePhoto: async (_c: unknown, x: { prompt: string; aspect: string }) => png(x.aspect === "2:3" ? 256 : 384, x.aspect === "3:2" ? 256 : 384, x.prompt.length) };
});
const { client, contient, E, fr, outil, run, sansDefaut, tache, Th, X } = await import("./site-dessine-client"), { loadProject, saveServices } = await import("@/lib/projects"), { saveAsset } = await import("@/lib/library");
const { renderCustomTheme } = await import("@/lib/syna-agent/custom-theme/render"), { siteKind } = await import("@/lib/syna-agent/custom-theme/tools"), { journeyOf } = await import("@/lib/syna-agent/journey");
type Client = import("./site-dessine-client").Client;

const photo = async (c: Client, nom: string, i: number) => (await saveAsset({ projectId: c.pid, userId: c.uid, data: await sharp({ create: { width: 900, height: 700, channels: 3, background: { r: 90 + i * 40, g: 120, b: 100 } } }).png().toBuffer(), name: `${nom}.png`, mime: "image/png", role: "original", origin: "upload", status: "approved" } as never)).id;
/** Le même atelier d'essai, avec le nom et les prestations de ce métier. */
async function metier(marque: string, services: Record<string, unknown>): Promise<Client> {
  const c = await client(true);
  run("UPDATE projects SET brand_json=json_set(brand_json,'$.name',?) WHERE id=?", marque, c.pid);
  saveServices(c.pid, { ...loadProject(c.pid).services, ...services } as never);
  return c;
}
/** Les pages de ce métier, pensées par le concepteur imité. */
const PAGES = {
  carte: [S("La carte", "grand titre à gauche, une phrase à droite", "doux", ["On mange quoi, ce soir ?", "Peu de plats, et le marché pour décider."]), S("Le pain", "photo haute à gauche, texte à droite", "clair", ["Le pain se fait ici.", "Il sort du four avant le service."], { photo: "Un pain fendu sur une planche, farine et lumière du matin.", format: "portrait" })],
  biens: [S("Nos biens", "grand titre à gauche, une phrase à droite", "doux", ["Des maisons qu'on a vraiment visitées.", "Chacune avec son prix et sa ville."]), S("Vendre", "bandeau de texte centré avec un bouton", "clair", ["Votre maison, à son juste prix ?", "Nous écrire"])],
  visite: [S("Visiter", "grand titre à gauche, une phrase à droite", "doux", ["Dites-nous laquelle.", "On vous rappelle pour fixer l'heure."])],
  realisations: [S("Le travail fait", "grand titre à gauche, une phrase à droite", "doux", ["Le travail déjà fait.", "Chaque chantier a son avant."]), S("Toutes les réalisations", "cartes de réalisations côte à côte", "clair", ["Chantier après chantier"], { vit: "realisations" })],
};
const aide = [S("Les questions", "questions en volets, une colonne étroite", "clair", ["Avant de venir", "Où vous trouver ?", "L'adresse est en bas de chaque page."]), S("Autre chose ?", "bandeau de texte centré avec un bouton", "doux", ["Votre réponse n'est pas là ?", "Nous écrire"])];
async function sonSite(c: Client) {
  const { PAR_PAGE_ESSAI } = await import("./site-dessine-atelier"), a = repondre({ ...PLAN_SERVICES, sections: PLAN_SERVICES.sections.map((s) => (s.vit === "villes" ? { ...s, vit: null, textes: ["Autour de chez vous", "On se déplace dans tout le pays."] } : s)) } as never, { pages: { ...PAR_PAGE_ESSAI, ...PAGES, aide } });
  await tache(c, { phase: "dessins" }, a);
  const dessinees = (await tache(c, { phase: "pages" }, a), E.siteDessine(c.pid)!.pages!.liste.map((x) => x.cle)), { res } = await tache(c, { phase: "site" }, a);
  const t = Th.loadCustomTheme(c.pid)!, html = renderCustomTheme(loadProject(c.pid), t, { embed: true });
  return { a, t, res, dessinees, html, pieces: (cle: string) => t.pages.find((p) => p.key === cle)?.sections.map((x) => x.id) ?? [], corps: html.slice(html.indexOf("<main")).replace(/<script[\s\S]*?<\/script>/g, " ") };
}
/** Ce que tout site de services doit respecter, quel que soit le métier. */
function justePourTous(c: Client, s: Awaited<ReturnType<typeof sonSite>>) {
  const cles = s.t.pages.map((p) => p.key), lisible = s.corps.replace(/<(style|script|svg)[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  // Chaque lien mène à une page qui existe.
  const perdus = [...new Set([...s.corps.matchAll(/data-go="([^"]+)"/g)].map((m) => m[1].split(":")[0]))].filter((k) => !cles.includes(k) && !["p", "article", "bien"].includes(k));
  expect(perdus).toEqual([]);
  // Ni panier, ni commande, ni boutique ; aucun mot d'un exemple de la bibliothèque, aucune de ses photos.
  expect([...lisible.matchAll(/.{0,60}(?:Ajouter au panier|Suivre ma commande|Toute la boutique|Brindi|infusion).{0,60}/gi)].map((m) => m[0])).toEqual([]);
  expect(s.corps).not.toMatch(/url\(["']?photos\//);
  // Ce que le Studio refuserait de mettre en ligne ; ce qui reste à lui demander tient en quelques lignes.
  expect(Th.checkCustomTheme(s.t, siteKind(outil(c))).filter((x) => x.level === "bloquant").map((x) => x.text)).toEqual([]);
  expect(s.res.reste.filter((x: string) => !/À compléter|photo/i.test(x))).toEqual([]);
}
beforeEach(() => { X.siteDessineDeps.controler = sansDefaut as never; });

describe("les pages, les pièces et les vraies données de chaque métier", () => {
  it("un restaurant : sa carte avec ses prix, sa table à réserver, ses horaires", async () => {
    const c = await metier("Cocotte", { services: [], hours: "Mardi au samedi : 19 h - 22 h", address: "4 rue des Halles, 21000 Dijon", area: "" }), C = await import("@/lib/contenus/carte");
    const plats = C.addCategory(c.pid, "Plats"), desserts = C.addCategory(c.pid, "Desserts");
    for (const [cat, name, price] of [[plats, "Paleron de sept heures", 24], [plats, "Truite et beurre blanc", 26], [desserts, "Tarte aux pralines", 9]] as const) C.setItemStatus(c.pid, C.createItem(c.pid, { categoryId: cat.id, name, price, description: "Du jour, comme le marché.", allergens: "lait" }).id, "published");
    const s = await sonSite(c);
    expect(s.dessinees).toEqual(["carte", "reservation", "about", "contact", "aide"]);
    expect(s.pieces("carte")).toContain("tn-carte"); expect(s.pieces("reservation")).toContain("tn-reserver-table");
    contient(s.html, ["Paleron de sept heures", "24 €", "Tarte aux pralines", "Desserts", "19 h"]);
    justePourTous(c, s);
  }, 120_000);

  it("une agence immobilière : ses biens avec leur prix, la fiche d'un bien, une visite à demander", async () => {
    const c = await metier("Perron", { services: [], address: "2 place du Marché, 14600 Honfleur" }), B = await import("@/lib/biens");
    const MENTIONS = { mentions: { honoraires: { charge: "vendeur", prixHors: null }, energie: { min: 900, max: 1250, annee: 2023, nonSoumis: false }, copropriete: { concerne: false, lots: null, charges: null, procedure: null, detail: "" } } };
    let i = 0;
    for (const [title, city, price] of [["Maison de pêcheur", "Honfleur", 385_000], ["Longère au verger", "Équemauville", 540_000]] as const) { const id = await photo(c, title, i++); B.setBienStatus(c.pid, B.createBien(c.uid, c.pid, { transaction: "vente", data: { title, city, price, surface: 120, rooms: 5, dpe: "C", ges: "B", ...MENTIONS, photos: [{ assetId: id, alt: title }] } }).id, "published"); }
    const s = await sonSite(c);
    expect(s.dessinees).toEqual(["biens", "visite", "about", "contact", "aide"]);
    expect(s.t.pages.map((p) => p.key)).toContain("bien");
    expect(s.pieces("biens").some((x) => /^tn-(?:recherche-)?biens$/.test(x))).toBe(true); expect(s.pieces("visite")).toContain("tn-bien-visite");
    contient(s.html, ["Maison de pêcheur", "Longère au verger", "385 000 €", "Équemauville"]);
    justePourTous(c, s);
  }, 120_000);

  it("une coiffeuse : ses prestations et son rendez-vous ; pas de devis", async () => {
    const c = await metier("Mèche", { contactMode: "booking", services: [{ name: "Coupe et séchage", description: "Après un vrai moment pour en parler.", duration: "45 min", price: "38 €" }, { name: "Couleur végétale", description: "Aux plantes, en deux temps.", duration: "2 h", price: "72 €" }], hours: "Mardi au samedi : 9 h - 19 h" }), s = await sonSite(c);
    expect(s.dessinees).toEqual(["prestations", "reservation", "about", "contact", "aide"]);
    expect(s.pieces("reservation").some((x) => /^tn-(?:rdv-complet|rdv|inscription|disponibilites)$/.test(x))).toBe(true);
    contient(s.html, ["Couleur végétale", "72 €", "Coupe et séchage"]);
    justePourTous(c, s);
  }, 120_000);

  it("un artisan qui a de vraies photos de chantiers : elles ont leur page", async () => {
    const c = await metier("Lambourde", { services: [{ name: "Parquet ancien", description: "Poncer, reboucher, huiler.", duration: "", price: "" }] }), R = await import("@/lib/contenus/realisations");
    for (const [i, title] of ["Salon rue Colbert", "Escalier de chêne", "Chambre sous les toits"].entries()) R.setRealisationStatus(c.pid, R.createRealisation(c.pid, { title, work: "Ponçage, rebouchage, huile.", location: "Tours", category: "Parquet", photos: [{ assetId: await photo(c, title, i), alt: title }] }).id, "published");
    const s = await sonSite(c);
    expect(s.dessinees).toEqual(["prestations", "realisations", "devis", "about", "contact", "aide"]);
    contient(s.html, ["Salon rue Colbert", "Escalier de chêne", "Chambre sous les toits"]);
    justePourTous(c, s);
  }, 120_000);
});

describe("le site n'a pas pu être regardé : il le dit, et le contrôle se refait seul", () => {
  it("le navigateur en panne ne bloque pas le site ; « regarder » reprend seulement ce regard, sans rien redessiner ni recoder", async () => {
    const c = await metier("Mèche", { contactMode: "booking", services: [{ name: "Coupe", description: "", duration: "45 min", price: "38 €" }] });
    X.siteDessineDeps.controler = (async () => null) as never;
    const s = await sonSite(c), avant = journeyOf(c.cid)!;
    expect(avant.site!.report.siteNonRegarde).toBeTruthy(); expect(avant.siteReviewPending).toBeTruthy();
    // Le navigateur est revenu : seul le regard se paie.
    X.siteDessineDeps.controler = sansDefaut as never;
    s.a.appels.length = 0; images.dessins.length = 0;
    const r = await tache(c, { phase: "regard" as never }, s.a), apres = journeyOf(c.cid)!;
    expect([...new Set(s.a.appels.map((x) => x.cle))]).toEqual(["syna-dessin-regard-1"]); expect(images.dessins).toEqual([]);
    expect(r.res.regards.map((x: { page: string }) => x.page)).toEqual(expect.arrayContaining(["Accueil", "Prestations", "Prendre rendez-vous"]));
    expect(apres.site!.report.siteNonRegarde).toBeUndefined(); expect(apres.siteReviewPending).toBeUndefined();
    expect(Th.loadCustomTheme(c.pid)!.rev).toBe(s.t.rev);
  }, 120_000);
  it("sans site construit, « regarder » s'arrête avant toute dépense, avec une phrase simple", async () => {
    const c = await metier("Mèche", {}), a = repondre(PLAN_SERVICES);
    await expect(tache(c, { phase: "regard" as never }, a)).rejects.toThrow(/pas encore construit : rien n'a été dépensé/);
    expect(a.appels).toEqual([]);
    void fr;
  }, 60_000);
});
