/**
 * LA RELECTURE DU SITE (engagement 5) : chaque mois, le site entier relu par le code. Chaque défaut posé exprès est trouvé, sur sa page, avec sa demande
 * prête ; un site propre s'entend dire qu'il est bon, et reçoit quand même une amélioration ; rien ne change sans lui ; ce que le Studio ne sait pas
 * lire est dit. Clients inventés, aucun appel réseau, aucune IA.
 */
import { NextRequest } from "next/server";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
process.env.STUDIO_SYNA_AGENT = "1";
const jar = { token: "" };
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (jar.token ? { value: jar.token } : undefined), set: () => {}, delete: () => {} }), headers: async () => new Headers() }));
import * as route from "@/app/api/projects/[id]/relecture/route";
import { all, id, now, one, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { assetUrl, saveAsset } from "@/lib/library";
import { currentTheme, loadProject, saveServices, saveThemeVersion } from "@/lib/projects";
import { sha256 } from "@/lib/secrets";
import { aCompleter, publishSite } from "@/lib/sites/publish";
import { descriptionDepuis, ecrirePourGoogle, lireLaPage, LOURD, planifierRelectures, relectureDite, relectureDuMois, retoursContraires, runRelectureJob, vueDeLaRelecture, type Relecture } from "@/lib/sites/relecture";
import { compterVue } from "@/lib/sites/visites";
import { customThemeExport } from "@/lib/syna-agent/custom-theme/install";
import { pageName } from "@/lib/syna-agent/custom-theme/to-shopify";
import * as S from "@/lib/syna-agent/custom-theme/theme";
import { pointDuMois } from "@/lib/syna-agent/rendez-vous";
import { relectureTools } from "@/lib/syna-agent/tools/relecture";
import { composeShop } from "@/lib/engine/shop";
import { compileTheme, themeAssetBinary } from "@/lib/theme/compile";
import { libraryLoader } from "@/lib/theme/loader";
import { renderPage } from "@/lib/theme/render";
import type { ThemeSpec } from "@/lib/theme/spec";
import { HANDLER_TYPES } from "../worker/handlers";
import { FICHE_COMPLETE } from "./fiche-entreprise-essai";
import { pieceEcrite } from "./pieces-ecrites";
import { seedHoldout } from "./lot1-holdout-fixtures";
import { completeSite, payingUser, servicesSite } from "./sites-fixtures";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn), JOUR = 86_400_000, NOEL = Date.UTC(2026, 11, 23, 9);
beforeEach(() => { vi.stubEnv("SITES_DOMAIN", "sites.test"); vi.stubGlobal("fetch", async () => { throw new Error("Réseau interdit"); }); jar.token = ""; });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

/** Une partie de plus dans son site, écrite comme un client pourrait l'avoir. */
function poser(pid: string, html: string, page = "index") {
  const spec = structuredClone(currentTheme(pid)!.spec) as ThemeSpec, type = `es-custom-${id().slice(0, 8)}`;
  spec.customSections[type] = { name: "Essai", liquid: `<div>${html}</div>\n{% schema %}\n{"name":"Essai","settings":[]}\n{% endschema %}` };
  spec.templates[page].sections[type] = { type, settings: {} }; spec.templates[page].order.push(type);
  saveThemeVersion(pid, spec, "Partie d'essai", "user");
  return type;
}
const enlever = (pid: string, type: string, page = "index") => { const spec = structuredClone(currentTheme(pid)!.spec) as ThemeSpec; delete spec.templates[page].sections[type]; spec.templates[page].order = spec.templates[page].order.filter((x) => x !== type); saveThemeVersion(pid, spec, "Partie retirée", "user"); };
const relire = async (pid: string, at = NOEL) => (await fr(() => relectureDuMois(loadProject(pid), { refaire: true, at })))!;
const dits = (r: Relecture, genre?: string) => r.aCorriger.filter((x) => !genre || x.genre === genre).map((x) => x.dit);
/** Un site de services complet, et ses textes pour Google écrits avec ses propres phrases : plus rien à corriger. */
async function sitePropre() {
  const u = await payingUser("relecture"), { pid } = await fr(() => servicesSite(u.id, "aplat")), r = await relire(pid);
  fr(() => ecrirePourGoogle(loadProject(pid), r.google.map((x) => ({ cle: x.cle, titre: x.propose.titre, description: x.propose.description || `Une phrase à lui pour la page ${x.nom}, écrite pour Google.` }))));
  return { u, pid, avant: r };
}

describe("lire une page comme un visiteur la reçoit", () => {
  it("les liens cachés n'existent pas pour lui, ceux d'un script non plus ; le haut et le bas du site ne sont pas la page", () => {
    const p = lireLaPage(`<head><title>Contact &ndash; Bécane</title><meta name="description" content="Pour nous joindre, d&#39;un coup."></head><body>
      <div data-es-section="group:header:x"><a href="/">Accueil</a><a href="#" data-menu-open>Menu</a></div>
      <main><h1>Nous joindre</h1><p>Le mieux, c'est <b>d'appeler</b> le matin.</p><a href="tel:0400000330">04 00 00 03 30</a><a href="">Découvrir</a><a href="/tarifs?x=1#prix" aria-label="Nos tarifs"><img src="/assets/a.jpg?width=640" alt="Une roue"></a>
      <template><a href="/cache">caché</a></template><div hidden><a href="/ferme">fermé</a></div><div class="tn-ph" style="background-image:url(/assets/b.png)"></div><form></form></main>
      <cart-drawer><a href="/collections/all">Continuer mes achats</a></cart-drawer><div data-es-section="group:footer:y"><a href="https://www.instagram.com/"><svg><title>Instagram</title></svg></a></div></body>`);
    expect(p).toMatchObject({ titre: "Contact – Bécane", description: "Pour nous joindre, d'un coup.", titres: ["Nous joindre"], phrases: ["Le mieux, c'est d'appeler le matin."], formulaire: true, photos: [{ nom: "a.jpg", largeur: 640 }, { nom: "b.png", largeur: 0 }] });
    expect(p.liens.map((l) => [l.zone, l.href, l.dit, l.script])).toEqual([["haut", "/", "Accueil", false], ["haut", "#", "Menu", true], ["page", "tel:0400000330", "04 00 00 03 30", false], ["page", "", "Découvrir", false], ["page", "/tarifs?x=1#prix", "Nos tarifs", false], ["bas", "https://www.instagram.com/", "", false]]);
    // Une boutique vend : son panier s'ouvre, ses liens comptent.
    expect(lireLaPage(`<main></main><cart-drawer><a href="/collections/all">Continuer mes achats</a></cart-drawer>`, true).liens).toHaveLength(1);
  });
  it("ce qui manque est dit par son nom, même quand la page n'écrit que « À renseigner »", () => {
    expect(fr(() => aCompleter(`<p>Jours de fermeture : [À renseigner]</p><p><b>DPE</b><span>À renseigner</span></p><p>[À compléter : ta réponse]</p><p>[À compléter : ta réponse]</p><p>Depuis le lien « Gérer ». Honoraires à préciser par l'agence.</p>`))).toEqual(["Jours de fermeture", "ta réponse", "DPE", "Honoraires"]);
    // L'hébergeur, c'est au Studio de l'ajouter : ce n'est jamais demandé au client.
    expect(fr(() => aCompleter(`<p>[À compléter : hébergeur du site, le Studio s'en charge]</p><style>.a:before{content:"[À compléter : x]"}</style>`))).toEqual([]);
  });
  it("une phrase pour Google est faite des siennes, entières, jamais deux fois la même", () => {
    const page = { phrases: ["Court.", "Nous accordons les pianos droits et les pianos à queue. Chez vous, en une visite.", "Un devis écrit avant de commencer, et rien de plus à payer ensuite."] };
    const une = descriptionDepuis(page);
    expect(une).toBe("Nous accordons les pianos droits et les pianos à queue. Chez vous, en une visite. Un devis écrit avant de commencer, et rien de plus à payer ensuite.");
    expect(descriptionDepuis(page, new Set([une]))).toBe("Chez vous, en une visite. Un devis écrit avant de commencer, et rien de plus à payer ensuite.");
    expect(descriptionDepuis({ phrases: ["Trop court.", "[À compléter : ce que tu fais, en une ou deux phrases]"] })).toBe("");
  });
});

describe("un site propre, puis chaque défaut trouvé", () => {
  it("un site déjà bon le dit, reçoit quand même une amélioration, et rien n'a changé", async () => {
    const { pid, avant } = await sitePropre(), version = currentTheme(pid)!.version.id, r = await relire(pid);
    expect(avant.aCorriger.map((x) => x.cle)).toEqual(["google"]);
    expect(dits(r)).toEqual([]);
    expect(fr(() => relectureDite(r))).toBe(`${r.pages} pages et ${r.liens} liens relus. Rien à corriger : ton site est bon.`);
    expect(r.pages).toBeGreaterThanOrEqual(8); expect(r.liens).toBeGreaterThan(20);
    expect(r.idees.length).toBeGreaterThanOrEqual(1); expect(r.idees[0].demande).toMatch(/\p{L}/u);
    // Ce qui était à corriger et ne l'est plus se voit.
    expect(r.regle).toEqual(avant.aCorriger.map((x) => x.dit));
    expect(currentTheme(pid)!.version.id).toBe(version);
    expect(all("SELECT 1 FROM site_publications WHERE project_id=?", pid)).toEqual([]);
  });

  it("un bouton sans issue, une page qui n'existe pas, un réseau sans compte, un mot « à compléter » : chacun sur sa page, avec sa demande", async () => {
    const { pid } = await sitePropre(), page = Object.keys((currentTheme(pid)!.spec as ThemeSpec).templates).find((k) => /^page\..*devis/.test(k))!;
    const morceau = poser(pid, `<a href="">Découvrir</a><a href="/pages/nos-tarifs">Nos tarifs</a><a href="/pages/nos-tarifs">Nos tarifs</a><a href="https://www.instagram.com/">Instagram</a><a href="#" data-ouvre>Un menu</a><a href="/cart">Mon panier</a><a href="https://exemple.fr/chez-nous">Un ami</a>`);
    poser(pid, `<p>Délai : [À compléter : combien de jours]</p><p>[À compléter : combien de jours ouvrés, si c'est plus précis]</p>`, page); // la même chose, demandée deux fois : dite une fois
    const r = await relire(pid);
    expect(dits(r, "lien")).toEqual(["Sur « Accueil », « Découvrir » ne mène nulle part.", "Sur « Accueil », « Nos tarifs » mène à une page qui n'existe pas (2 fois).", "Sur « Accueil », le lien Instagram ouvre l'accueil d'Instagram, pas ta page.", "Sur « Accueil », « Mon panier » mène à une page qui n'existe pas."]);
    expect(r.aCorriger[1].demande).toBe("Sur ma page « Accueil », « Nos tarifs » mène à une page qui n'existe pas : fais-le mener au bon endroit.");
    expect(dits(r, "manque")).toEqual([expect.stringMatching(/^Sur « .+ », il manque : combien de jours\.$/)]);
    expect(r.dehors).toBeGreaterThanOrEqual(2); // « Un ami » n'est pas essayé, et l'écran le dit
    enlever(pid, morceau);
    const apres = await relire(pid);
    expect(dits(apres, "lien")).toEqual([]); expect(apres.regle).toHaveLength(5);
  });

  it("une photo est pesée à la taille où la page la demande : 3 Mo en entier, c'est trop ; la même en petit, non", async () => {
    const { u, pid } = await sitePropre(), l = 1400, h = 1000, bruit = await sharp({ create: { width: l, height: h, channels: 3, background: "#808080", noise: { type: "gaussian", mean: 128, sigma: 60 } } }).png().toBuffer();
    const a = await saveAsset({ projectId: pid, userId: u.id, data: bruit, mime: "image/png", name: "atelier.png", origin: "upload", role: "scene", status: "approved" } as never);
    expect(bruit.length).toBeGreaterThan(2 * LOURD);
    const mettre = (html: string) => { const t = poser(pid, html), spec = structuredClone(currentTheme(pid)!.spec) as ThemeSpec; spec.files["atelier.png"] = a.id; saveThemeVersion(pid, spec, "photo", "user"); return t; };
    const petite = mettre(`<img src="/assets/atelier.png?width=200" alt="L'atelier">`);
    expect(dits(await relire(pid), "photo")).toEqual([]);
    enlever(pid, petite); mettre(`<div style="background-image:url(/assets/atelier.png)"></div><img src="/assets/partie.webp" alt="">`);
    const r = await relire(pid);
    expect(dits(r, "photo")).toEqual(["Sur « Accueil », une photo ne s'affiche plus.", expect.stringMatching(/^Une photo est trop lourde pour un téléphone : \d,\d Mo, sur « Accueil »\. La page se fait attendre\.$/)]);
    expect(r.plusLourde).toBeGreaterThan(LOURD);
  }, 60_000);

  it("deux réponses sur les frais de retour se disent ; une page qui explique la règle et son exception, non", () => {
    // Vu sur l'exemple de la visite (24 décembre 2026) : la fiche disait « à notre charge », la page Questions « à ta charge ».
    const lire = (o: Record<string, string>) => fr(() => retoursContraires(new Map(Object.entries(o).map(([k, texte]) => [k, { texte }])), (k) => k));
    const fiche = "690 € Ajouter au panier Livraison à domicile en 3 semaines, 49 € Retours sous 14 jours, à notre charge Fabricant et sécurité";
    const [x] = lire({ Fiche: fiche, Questions: "Qui paie le retour ? Le retour est à ta charge. Ta réponse n'est pas là ?" });
    expect(x.dit).toBe("Ton site donne deux réponses sur les frais de retour : « Fiche » les prend à ta charge, « Questions » les laisse à ton client. Il peut exiger la première.");
    expect(lire({ Fiche: fiche, Questions: "Qui paie le retour ? C'est nous, pendant 14 jours." })).toEqual([]);
    expect(lire({ Conditions: "Le retour est à votre charge, sauf si l'article a un défaut : le retour est alors à notre charge.", Questions: "Le retour est à votre charge." })).toEqual([]);
    expect(lire({ Fiche: "Livraison offerte dès 60 €. Retours sous 14 jours.", Questions: "Le retour est à votre charge." })).toEqual([]);
  });
  it("une page que la loi demande et qui a disparu, un numéro qu'on ne peut pas toucher", async () => {
    const { pid } = await sitePropre(), spec = structuredClone(currentTheme(pid)!.spec) as ThemeSpec;
    spec.store.pages = spec.store.pages.filter((x) => !/mentions|confidentialite|cookies/.test(x.handle)); spec.store.policies = [];
    const texte = JSON.stringify(spec).replace(/\/pages\/(?:mentions-legales|confidentialite|cookies)/g, "/pages/contact").replace(/tel:[+\d ]+/g, "/pages/contact").replace(/mentions l[ée]gales|informations l[ée]gales|confidentialit[ée]|donn[ée]es personnelles/gi, "Nos informations");
    saveThemeVersion(pid, JSON.parse(texte), "Sans mentions", "user");
    poser(pid, "<p>Appelez-moi au 04 00 00 00 00.</p>");
    const r = await relire(pid);
    expect(dits(r, "page")).toEqual(expect.arrayContaining([expect.stringMatching(/^Il manque une page « Mentions légales » : la loi/)]));
  });
});

describe("une boutique", () => {
  it("son panier, son compte et ses fiches existent chez sa plateforme ; un produit disparu, non ; ses visites se lisent là-bas", async () => {
    const u = await payingUser("boutique"), pid = seedHoldout(u.id, 0, "Halo");
    saveThemeVersion(pid, completeSite((await fr(() => composeShop(pid, "fraise", null, false))).spec, "Halo"), "Boutique d'essai", "user");
    const fiche = (currentTheme(pid)!.spec as ThemeSpec).store.product.handle;
    poser(pid, `<a href="/cart">Mon panier</a><a href="/account">Mon compte</a><a href="/collections/all">Tout voir</a><a href="/products/${fiche}">Le produit</a><a href="/products/plus-vendu">L'ancien modèle</a>`);
    const r = await relire(pid);
    expect(r).toMatchObject({ vue: "boutique", visites: { lues: false, pourquoi: "Ta boutique est chez sa plateforme : ses visites page par page se lisent là-bas." } });
    expect(dits(r, "lien").filter((x) => /panier|compte|Tout voir|Le produit|L'ancien modèle/.test(x))).toEqual(["Sur « Accueil », « L'ancien modèle » mène à une page qui n'existe pas."]);
    expect(dits(r, "en-ligne")).toEqual([]);
  }, 60_000);
});

describe("ce que Google montre", () => {
  it("trop long, copié ou absent : dit, puis écrit par lui dans son site, et vu dans la page", async () => {
    const u = await payingUser("google-site"), { pid } = await fr(() => servicesSite(u.id, "aplat")), r = await relire(pid), accueil = r.google.find((x) => x.cle === "/")!;
    expect(accueil).toMatchObject({ mal: ["titre-absent", "description-commune"], propose: { titre: "Atelier musical 2 | Accord de piano à Lyon" } });
    expect(new Set(r.google.map((x) => x.propose.description).filter(Boolean)).size).toBe(r.google.filter((x) => x.propose.description).length);
    expect(dits(r, "google")[0]).toMatch(/^Dans Google : ton accueil n'y dit que ton nom, pas ce que tu fais ; \d pages n'ont pas leur phrase à elles/);
    const phrase = "Accord et réparation de pianos à domicile, à Lyon. Un devis écrit, une visite, un piano juste.";
    fr(() => ecrirePourGoogle(loadProject(pid), [{ cle: "/", titre: "Atelier musical | Accord de piano à Lyon", description: phrase }, { cle: "/pages/contact", titre: "Contact", description: `${"Une phrase bien trop longue pour Google, qui la coupera avant la fin. ".repeat(3)}`.slice(0, 170) }]));
    const spec = currentTheme(pid)!.spec as ThemeSpec, html = (await fr(() => renderPage({ spec, base: "", files: compileTheme(spec), cart: [], publicOrigin: "https://x.test" }, "/", new URLSearchParams()))).html;
    expect(lireLaPage(html)).toMatchObject({ titre: "Atelier musical | Accord de piano à Lyon – Atelier musical 2", description: phrase });
    const apres = await relire(pid);
    expect(apres.google.find((x) => x.cle === "/")).toBeUndefined();
    expect(apres.google.find((x) => x.cle === "/pages/contact")!.mal).toEqual(["description-longue"]);
    expect(() => fr(() => ecrirePourGoogle(loadProject(pid), [{ cle: "/pages/inconnue", titre: "Titre", description: phrase }]))).toThrow(/n'est plus dans votre site/);
  });

  it("le site de SINA : le texte de l'accueil part avec lui, et une photo créée part douze fois plus légère", async () => {
    const u = await payingUser("site-sina"), { pid } = await fr(() => servicesSite(u.id, "aplat")), bruit = await sharp({ create: { width: 1200, height: 800, channels: 3, background: "#808080", noise: { type: "gaussian", mean: 128, sigma: 12 } } }).png().toBuffer();
    run("UPDATE projects SET settings_json=? WHERE id=?", JSON.stringify({ ...JSON.parse(one<{ s: string }>("SELECT settings_json s FROM projects WHERE id=?", pid)!.s), company: { ...FICHE_COMPLETE } }), pid);
    saveServices(pid, { ...loadProject(pid).services, phone: "04 65 71 00 12", email: "bonjour@essai.test", address: "12 rue des Essais, 69003 Lyon", area: "Lyon", hours: "Du lundi au vendredi, de 9 h à 18 h", services: [{ key: "a", name: "Recherche de fuite", description: "Sans casser", price: "90 €", duration: "1 h" }] } as never);
    const photo = (await saveAsset({ projectId: pid, userId: u.id, data: bruit, name: "scene.png", mime: "image/png", role: "scene", kind: "image", origin: "ai" } as never)).id;
    let t: any = S.applyStructure({ version: 1, family: "classique", style: "classique", header: null, footer: null, search: null, pages: [], rev: 0, at: Date.now() } as never, [
      { op: "page", key: "home", label: "Accueil" }, { op: "add", page: "home", section: "tn-ouverture-metier", construction: "appel" }, { op: "page", key: "about", label: "Notre histoire" }, { op: "add", page: "about", section: "tn-presentation" },
      { op: "page", key: "contact", label: "Contact" }, { op: "add", page: "contact", section: "tn-acces", construction: "horaires" }, { op: "shell", slot: "header", section: "tn-entete" }, { op: "shell", slot: "footer", section: "tn-pied" }] as never);
    t.menu = [{ label: "Notre histoire", to: "about" }, { label: "Contact", to: "contact" }]; t.chosen = true;
    for (const { s } of S.allSections(t)) s.clientTexts = true, s.html = pieceEcrite(S.sectionHtml(s)).replace(/\[À compléter[^\]]*\]/g, "Un texte écrit").replace(/photos\/[\w-]+\.\w+/g, assetUrl({ id: photo })).replace(/__[A-Z_]+__/g, "");
    S.saveCustomTheme(pid, t);
    const r = await relire(pid);
    expect(r.google.map((x) => x.cle)).toEqual(expect.arrayContaining(["/", `/pages/${pageName("about")}`]));
    fr(() => ecrirePourGoogle(loadProject(pid), [{ cle: "/", titre: "Fuite d'eau à Lyon | Atelier", description: "Une fuite trouvée sans casser, réparée le jour même, à Lyon et autour." }, { cle: `/pages/${pageName("about")}`, titre: "Notre histoire", description: "Un atelier de famille, à Lyon, qui trouve les fuites sans casser vos murs." }]));
    expect(S.loadCustomTheme(pid)).toMatchObject({ rev: r.marque.startsWith("1/") ? 2 : expect.any(Number), motif: "Ce que Google montre de ses pages" });
    const spec = fr(() => customThemeExport(pid)).spec;
    expect(spec.store.seo).toEqual({ title: "Fuite d'eau à Lyon | Atelier", description: "Une fuite trouvée sans casser, réparée le jour même, à Lyon et autour." });
    expect(spec.store.pages.find((x) => x.handle === pageName("about"))!.seo!.title).toBe("Notre histoire");
    const nom = Object.keys(spec.files).find((x) => x.startsWith("tn-"))!, bin = (await themeAssetBinary(spec, nom, libraryLoader))!;
    expect(nom).toMatch(/\.webp$/); expect(bin.mime).toBe("image/webp"); expect((await sharp(bin.data).metadata()).width).toBe(1200);
    expect(bin.data.length * 4).toBeLessThan(bruit.length);
    const apres = await relire(pid);
    expect(apres.google.map((x) => x.cle)).not.toContain("/"); expect(dits(apres, "photo")).toEqual([]);
  }, 60_000);
});

describe("ses visites", () => {
  it("rien de compté tant qu'il n'est pas en ligne : c'est dit ; puis la page la plus lue, et celle que personne n'ouvre", async () => {
    const { u, pid } = await sitePropre();
    expect((await relire(pid)).visites).toEqual({ lues: false, pourquoi: "Tes visites se compteront page par page dès que ton site sera en ligne." });
    const pub = await fr(() => publishSite(pid, u.id));
    // En ligne depuis hier : « jamais ouverte » n'aurait aucun sens.
    run("UPDATE site_publications SET created_at=? WHERE id=?", NOEL - JOUR, pub.id);
    expect((await relire(pid)).visites).toMatchObject({ lues: true, jours: 1, vues: 0, jamais: [] });
    run("UPDATE site_publications SET created_at=? WHERE id=?", NOEL - 40 * JOUR, pub.id);
    for (let i = 0; i < 12; i++) compterVue(pid, "/", NOEL - (i % 6) * JOUR);
    for (let i = 0; i < 7; i++) compterVue(pid, "/pages/prestations", NOEL - i * JOUR);
    compterVue(pid, "/pages/contact", NOEL - 35 * JOUR); // trop ancien : hors des trente jours
    const r = await relire(pid);
    expect(r).toMatchObject({ vue: "en-ligne", visites: { lues: true, jours: 30, vues: 19, pages: [{ nom: "Accueil", vues: 12 }, { nom: "Prestations", vues: 7 }] } });
    const jamais = (r.visites as { jamais: string[] }).jamais;
    expect(jamais).toContain("Contact"); expect(jamais.join()).not.toMatch(/Mentions|Confidentialité|Cookies|Demande envoyée/);
  }, 60_000);

  it("ses visiteurs voient encore l'ancienne version : dit, et réglé dès la mise en ligne", async () => {
    const { u, pid } = await sitePropre();
    await fr(() => publishSite(pid, u.id));
    expect(dits(await relire(pid), "en-ligne")).toEqual([]);
    poser(pid, "<p>Une phrase de plus, ajoutée après la mise en ligne.</p>");
    expect(dits(await relire(pid), "en-ligne")).toEqual(["Tes visiteurs voient encore ton site d'avant : tes derniers changements attendent d'être mis en ligne."]);
    await fr(() => publishSite(pid, u.id));
    expect(dits(await relire(pid))).toEqual([]);
  }, 60_000);
});

describe("chaque mois, sans qu'il le demande", () => {
  it("une relecture par mois et par projet abonné dont le site est monté, à partir de 8 h, avec un mot dans ses notifications", async () => {
    const { u, pid } = await sitePropre();
    run("DELETE FROM relectures_du_site WHERE project_id=?", pid);
    const file: any[] = [], enqueue = (i: any) => file.push(i), aLui = () => file.filter((x) => x.projectId === pid);
    planifierRelectures(Date.UTC(2027, 0, 1, 5), { enqueue, plan: () => "vendre" }); expect(aLui()).toEqual([]); // 6 h à Paris
    planifierRelectures(Date.UTC(2027, 0, 1, 9), { enqueue, plan: () => null }); expect(aLui()).toEqual([]); // sans forfait
    planifierRelectures(Date.UTC(2027, 0, 1, 9), { enqueue, plan: () => "vendre" });
    expect(aLui()).toEqual([expect.objectContaining({ type: "site.relecture", userId: u.id, payload: { mois: "2027-01" }, idempotencyKey: `relecture:${pid}:2027-01` })]);
    expect(HANDLER_TYPES).toContain("site.relecture");
    const fait = await fr(() => runRelectureJob({ job: { project_id: pid } }));
    expect(fait.aCorriger).toBe(0);
    expect(one("SELECT title, body, lien FROM notifications WHERE project_id=? ORDER BY created_at DESC LIMIT 1", pid)).toEqual({ title: "Ton site est relu", body: expect.stringMatching(/Rien à corriger : ton site est bon\.\n.+/), lien: `/studio/${pid}/pilote#relecture` });
    // Déjà relu ce mois-ci : aucune deuxième tâche.
    file.length = 0; planifierRelectures(now(), { enqueue, plan: () => "vendre" }); expect(aLui()).toEqual([]);
  });

  it("le point du mois la porte, avec l'amélioration ; l'idée proposée le mois dernier laisse la place à une autre", async () => {
    const { pid } = await sitePropre(), p = loadProject(pid), dec = await relire(pid, NOEL), jan = await relire(pid, Date.UTC(2027, 0, 1, 9));
    expect(jan.mois).toBe("2027-01"); expect(jan.idees[0].cle).not.toBe(dec.idees[0].cle);
    const point = await fr(() => pointDuMois(p, "2026-12", { ia: false, at: Date.UTC(2027, 0, 1, 9) }));
    expect(point.relecture).toEqual({ dit: fr(() => relectureDite(jan)), aCorriger: 0, idee: jan.idees[0] });
    // Un projet sans site : le point arrive quand même, sans cette ligne.
    const u = await payingUser("sans-site"), vide = id();
    run("INSERT INTO projects(id,user_id,name,status,business_type,product_json,settings_json,business_json,brand_json,created_at,updated_at) VALUES(?,?,'Rien','draft','services','{}','{}','{}','{}',?,?)", vide, u.id, now(), now());
    expect((await fr(() => pointDuMois(loadProject(vide), "2026-12", { ia: false }))).relecture).toBeUndefined();
    expect(fr(() => vueDeLaRelecture(loadProject(vide)))).toEqual({ etat: "rien" });
  });
});

describe("son écran et SINA", () => {
  const ctx = (pid: string) => ({ params: Promise.resolve({ id: pid }) }) as never;
  const poste = (pid: string, corps: unknown) => fr(() => route.POST(new NextRequest(`https://studio.test/api/projects/${pid}/relecture`, { method: "POST", headers: { "content-type": "application/json", origin: "https://studio.test", host: "studio.test" }, body: JSON.stringify(corps) }), ctx(pid)));
  const entrer = (uid: string) => { jar.token = id() + id(); run("INSERT INTO sessions(id,user_id,expires_at,created_at) VALUES(?,?,?,?)", sha256(jar.token), uid, now() + JOUR, now()); };
  it("il relit quand il veut, écrit ses textes pour Google, et voit que son site a changé ; un autre compte n'y entre pas", async () => {
    const u = await payingUser("ecran"), { pid } = await fr(() => servicesSite(u.id, "aplat"));
    entrer(u.id);
    expect(await (await fr(() => route.GET(new Request("http://x/"), ctx(pid)))).json()).toMatchObject({ etat: "a-lire", dit: expect.stringMatching(/gratuit, et rien ne change sans ton accord/) });
    const vu = await (await poste(pid, { action: "relire" })).json();
    expect(vu).toMatchObject({ etat: "lue", change: false, aCorriger: [{ cle: "google" }] });
    const ecrit = await (await poste(pid, { action: "google", textes: vu.google.map((x: any) => ({ cle: x.cle, titre: x.propose.titre, description: x.propose.description || "Une phrase à lui, écrite pour cette page." })) })).json();
    expect(ecrit).toMatchObject({ etat: "lue", aCorriger: [], regle: [vu.aCorriger[0].dit] });
    poser(pid, "<p>Un mot de plus.</p>");
    expect(await (await fr(() => route.GET(new Request("http://x/"), ctx(pid)))).json()).toMatchObject({ etat: "lue", change: true });
    expect((await poste(pid, { action: "google", textes: [{ cle: "/", titre: "x", description: "court" }] })).status).toBe(400);
    const autre = await payingUser("intrus"); entrer(autre.id);
    expect((await poste(pid, { action: "relire" })).status).toBeGreaterThanOrEqual(403);
  }, 60_000);

  it("SINA relit, propose, écrit pour Google ; une page qu'elle invente est refusée, un site absent est dit", async () => {
    const u = await payingUser("sina-relit"), { pid } = await fr(() => servicesSite(u.id, "aplat")), outil = relectureTools[0], c = { user: u, projectId: pid, conversationId: null, natif: true } as never;
    const r: any = await fr(() => outil.run(c, {}));
    expect(r).toMatchObject({ ok: true, data: { a_corriger: [expect.stringMatching(/^Dans Google/)], google: expect.arrayContaining([expect.objectContaining({ page: "Contact", adresse: "/pages/contact" })]) } });
    expect(r.data.a_proposer.length).toBeGreaterThan(0);
    const phrase = "Un mot, un numéro, une adresse : tout pour nous joindre à Lyon, le jour même.";
    expect(await fr(() => outil.run(c, { google: [{ page: "Nos secrets", titre: "Titre", phrase }] }))).toMatchObject({ ok: false, internal: true, summary: expect.stringMatching(/Page inconnue ou en double : Nos secrets.*Contact \(\/pages\/contact\)/) });
    expect(await fr(() => outil.run(c, { google: [{ page: "contact", titre: "Nous joindre à Lyon", phrase }] }))).toMatchObject({ ok: true, summary: "Ce que Google montre est enregistré pour Contact." });
    expect((currentTheme(pid)!.spec as ThemeSpec).store.pages.find((x) => x.handle === "contact")!.seo).toEqual({ title: "Nous joindre à Lyon", description: phrase });
    const v = await payingUser("sans-site"), vide = id(); run("INSERT INTO projects(id,user_id,name,status,business_type,product_json,settings_json,business_json,brand_json,created_at,updated_at) VALUES(?,?,'Rien','draft','services','{}','{}','{}','{}',?,?)", vide, v.id, now(), now());
    expect(await fr(() => outil.run({ user: v, projectId: vide, conversationId: null, natif: true } as never, {}))).toMatchObject({ ok: false, summary: "Ton site n'est pas encore monté : il n'y a rien à relire." });
  }, 60_000);
});
