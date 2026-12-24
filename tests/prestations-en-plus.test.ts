/**
 * GAGNER AUTREMENT (engagement 13). Services : un contrat d'entretien, une carte cadeau, comme de vraies prestations, à SON prix, avec leur page et leur
 * demande reçue pour de vrai. Boutiques : plus rien d'annoncé que le site ne porte pas (abonnement, points de fidélité, cadeaux à partir d'un montant).
 * Clients inventés, aucun appel réseau, aucune IA.
 */
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
process.env.STUDIO_SYNA_AGENT = "1";
const jar = { token: "" };
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (jar.token ? { value: jar.token } : undefined), set: () => {}, delete: () => {} }), headers: async () => new Headers() }));
import * as route from "@/app/api/projects/[id]/prestations-en-plus/route";
import { withAccessScope } from "@/lib/access-scope";
import { ajouterEnPlus, vueEnPlus } from "@/lib/contenus/prestations-en-plus";
import { id, now, one, run } from "@/lib/db";
import { composeShop } from "@/lib/engine/shop";
import { runWithLang } from "@/lib/i18n-server";
import { createProduct } from "@/lib/products/catalog";
import { currentTheme, loadProject, saveServices, saveThemeVersion } from "@/lib/projects";
import { sha256 } from "@/lib/secrets";
import { mettreLeSiteEnLigne } from "@/lib/sites/a-jour";
import { relectureDuMois } from "@/lib/sites/relecture";
import { siteRequests } from "@/lib/sites/requests";
import { serveSite } from "@/lib/sites/serve";
import { studioAddress } from "@/lib/sites/store";
import { CAHIERS, cahier } from "@/lib/syna-agent/cerveau/cahiers";
import { NOTICES } from "@/lib/syna-agent/cerveau/notices";
import { customThemeExport } from "@/lib/syna-agent/custom-theme/install";
import * as S from "@/lib/syna-agent/custom-theme/theme";
import { saveShopOffers } from "@/lib/syna-agent/product-features";
import { offersTools } from "@/lib/syna-agent/tools/offers";
import { prestationsEnPlusTools } from "@/lib/syna-agent/tools/prestations-en-plus";
import { compileTheme } from "@/lib/theme/compile";
import { renderPage } from "@/lib/theme/render";
import type { ThemeSpec } from "@/lib/theme/spec";
import { seedHoldout } from "./lot1-holdout-fixtures";
import { siteDeSina } from "./site-de-sina-fixture";
import { completeSite, payingUser, servicesSite } from "./sites-fixtures";

const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn);
beforeEach(() => { vi.stubEnv("SITES_DOMAIN", "sites.test"); vi.stubEnv("APP_URL", "https://studio.test"); vi.stubGlobal("fetch", async () => { throw new Error("Réseau interdit"); }); jar.token = ""; });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const ENTRETIEN = { genre: "entretien", nom: "Contrat d'entretien", prix: "140 € par an", phrase: "une visite chaque automne, et l'hiver passe sans surprise", compris: ["Une visite par an", "Le remplacement des joints"], duree: "Un an, à partir de la signature", fin: "Il s'arrête au bout de l'année, sans rien à faire" };
const CADEAU = { genre: "cadeau", nom: "Carte cadeau", montants: ["40 €", "80 €"], validite: "Un an, à partir de l'achat", reglement: "Sur place, ou par téléphone", remise: "À venir chercher, ou envoyée par la poste" };
const page = async (pid: string, chemin: string) => { const host = studioAddress(pid)!.hostname; return withAccessScope({ kind: "http" }, async () => (await serveSite(new Request(`https://${host}${chemin}`, { headers: { host } }), host, chemin)).text()); };

describe("un site monté par SINA", () => {
  it("le contrat d'entretien : ses mots, son prix, sa page ; en ligne, la demande arrive pour de vrai dans ses demandes", async () => {
    const { u, pid, rev } = await siteDeSina(), r = fr(() => ajouterEnPlus(loadProject(pid), ENTRETIEN));
    expect(r).toEqual({ nom: "Contrat d'entretien", prix: "140 € par an", page: { nom: "Contrat d'entretien", adresse: "/pages/entretien" }, nouvelle: true });
    const p = loadProject(pid), t = S.loadCustomTheme(pid)!, pg = t.pages.find((x) => x.key === "entretien")!;
    expect(p.services.services.map((s) => [s.name, s.price])).toEqual([["Recherche de fuite", "90 €"], ["Contrat d'entretien", "140 € par an"]]);
    expect(p.services.services[1].description).toBe("Une visite chaque automne, et l'hiver passe sans surprise. Compris : Une visite par an, Le remplacement des joints.");
    expect(t).toMatchObject({ rev: rev + 1, motif: "Page « Contrat d'entretien »", menu: [{ to: "prestations", children: [{ label: "Tout voir", to: "prestations" }, { label: "Contrat d'entretien", to: "entretien" }] }, { to: "about" }, { to: "contact" }] });
    // La page garde la disposition que son site donne déjà à cette pièce, et n'a rien à compléter ni rien d'inventé.
    expect(pg.sections.map((s) => s.id)).toEqual(["tn-presentation", "tn-engagements", "tn-deroule", "tn-questions", "tn-devis"]);
    expect(pg.sections[0].construction).toBe("gauche");
    const dit = pg.sections.map((s) => S.sectionHtml(s).replace(/<[^>]+>/g, " ")).join(" ");
    expect(dit).not.toMatch(/À compléter|renouvel|prélèv|gratuit|garanti/i);
    for (const x of ["140 € par an", "Une visite par an", "Le remplacement des joints", "Un an, à partir de la signature.", "Il s'arrête au bout de l'année, sans rien à faire.", "Rien à payer ici"]) expect(dit).toContain(x);
    expect(await fr(() => mettreLeSiteEnLigne(pid, u.id))).toEqual([]);
    const html = await page(pid, "/pages/entretien"), host = studioAddress(pid)!.hostname;
    // Dans la liste des prestations, son nom mène à sa page ; celle qui n'en a pas reste un simple nom.
    const liste = await page(pid, "/pages/prestations");
    expect(liste).toMatch(/<b><a href="\/pages\/entretien">Contrat d&#0?39;entretien<\/a><\/b>|<b><a href="\/pages\/entretien">Contrat d'entretien<\/a><\/b>/); expect(liste).toContain("<b>Recherche de fuite</b>");
    // Le menu déroulant du formulaire a son trait, comme les autres champs : jamais un cadre autour (celui des tailles d'une boutique).
    const styles = [...compileTheme(customThemeExport(pid)!.spec as ThemeSpec).values()].join(" "); expect(styles).toContain("select.tn-choix{"); expect(styles).not.toMatch(/\.tn \.tn-choix\{/);
    expect(html).toContain("140 € par an"); expect(await page(pid, "/")).toContain('href="/pages/entretien"');
    const champs = [...html.matchAll(/<(?:input|select|textarea)\b[^>]*\sname="(contact\[[^"]+\])"/g)].map((m) => m[1]).filter((n) => n !== "contact[site_web]");
    expect(champs).toEqual(expect.arrayContaining(["contact[La formule]", "contact[ville]", "contact[name]", "contact[phone]"]));
    const corps = Object.fromEntries(champs.map((n) => [n, /formule/i.test(n) ? "Contrat d'entretien, 140 € par an" : /ville/i.test(n) ? "Lyon" : /phone/i.test(n) ? "06 00 00 00 00" : "Claire Dumas"]));
    const envoi = await withAccessScope({ kind: "http" }, () => serveSite(new Request(`https://${host}/contact`, { method: "POST", headers: { host, origin: `https://${host}`, referer: `https://${host}/pages/entretien`, "content-type": "application/json", accept: "application/json", "x-forwarded-for": "203.0.113.9" }, body: JSON.stringify({ form_type: "contact", ...corps }) }), host, "/contact"));
    expect([envoi.status, await envoi.json()]).toEqual([200, { ok: true }]);
    const recue = siteRequests(pid)[0];
    expect(recue.page).toBe("/pages/entretien"); expect(JSON.stringify(recue.fields)).toContain("Contrat d'entretien, 140 € par an");
    // Son site relu : la page neuve a déjà son titre et sa phrase dans Google, rien à y corriger.
    const relu = (await fr(() => relectureDuMois(loadProject(pid), { refaire: true })))!;
    expect(relu.google.map((x) => x.cle)).not.toContain("/pages/entretien"); expect(JSON.stringify(relu.aCorriger)).not.toMatch(/Contrat d'entretien/);
  }, 60_000);

  it("refait, elle se met à jour sans se répéter ; la carte cadeau ne passe pas pour la carte d'un restaurant", async () => {
    const { pid } = await siteDeSina();
    fr(() => ajouterEnPlus(loadProject(pid), CADEAU));
    expect(fr(() => ajouterEnPlus(loadProject(pid), { ...CADEAU, montants: ["50 €"], nom: "Bon cadeau" }))).toMatchObject({ nouvelle: false, prix: "50 €", page: { adresse: "/pages/cadeau" } });
    const t = S.loadCustomTheme(pid)!, dit = t.pages.filter((x) => x.key === "cadeau").map((x) => x.sections.map((s) => S.sectionHtml(s)).join(" "));
    expect(loadProject(pid).services.services.filter((s) => /cadeau/i.test(s.name)).map((s) => [s.name, s.price])).toEqual([["Bon cadeau", "50 €"]]);
    expect(dit).toHaveLength(1); expect(dit[0]).toContain("<option>Bon cadeau, 50 €</option>"); expect(dit[0]).not.toContain("80 €");
    expect(S.missingPages({ ...t, pages: t.pages.filter((x) => x.key !== "prestations") }, { business: "services", products: 0 }).some((x) => x.keys.includes("carte"))).toBe(true);
    expect(fr(() => vueEnPlus(loadProject(pid))).genres.find((g) => g.genre === "cadeau")).toMatchObject({ deja: { nom: "Bon cadeau" }, page: "cadeau" });
  });

  it("ce qu'il a répondu une fois ne se redemande pas : l'écran le remet en place, SINA ne change que le prix, et sa liste l'emporte", async () => {
    const { u, pid } = await siteDeSina(), { genre: _g, ...reponses } = ENTRETIEN, lu = () => fr(() => vueEnPlus(loadProject(pid))).genres.find((g) => g.genre === "entretien")!.reponses;
    expect(lu()).toEqual({});
    fr(() => ajouterEnPlus(loadProject(pid), ENTRETIEN)); expect(lu()).toEqual(reponses);
    const c = { user: u, projectId: pid, conversationId: null, natif: true } as never;
    expect(await fr(() => prestationsEnPlusTools[0].run(c, { genre: "entretien", prix: "160 € par an" }))).toMatchObject({ ok: true, summary: expect.stringContaining("160 € par an") });
    expect(lu()).toEqual({ ...reponses, prix: "160 € par an" });
    const s = loadProject(pid).services; saveServices(pid, { ...s, services: s.services.map((x) => (x.key === "entretien" ? { ...x, name: "Contrat chaudière", price: "175 € par an" } : x)) });
    expect(lu()).toEqual({ ...reponses, nom: "Contrat chaudière", prix: "175 € par an" });
    fr(() => ajouterEnPlus(loadProject(pid), CADEAU));
    const t = loadProject(pid).services, cadeau = () => fr(() => vueEnPlus(loadProject(pid))).genres.find((g) => g.genre === "cadeau")!.reponses.montants; expect(cadeau()).toEqual(CADEAU.montants);
    saveServices(pid, { ...t, services: t.services.map((x) => (x.key === "cadeau" ? { ...x, price: "50 €, 90 € ou un entretien" } : x)) }); expect(cadeau()).toEqual(["50 €", "90 €", "un entretien"]);
  });

  it("les montants se lisent comme une phrase, jamais coupés ; une durée se dit « valable », une phrase à lui reste la sienne", async () => {
    const { pid } = await siteDeSina(), poser = (x: object) => { fr(() => ajouterEnPlus(loadProject(pid), { ...CADEAU, ...x })); const s = loadProject(pid).services.services.find((y) => y.key === "cadeau")!; return [s.price, s.description]; };
    expect(poser({ montants: ["45 €", "90 €", "Une révision complète"] })).toEqual(["45 €, 90 € ou une révision complète", "Valable un an, à partir de l'achat."]);
    expect(S.loadCustomTheme(pid)!.pages.find((x) => x.key === "cadeau")!.sections.map((s) => S.sectionHtml(s)).join(" ")).toContain("<p>45 €, 90 € ou une révision complète.</p>");
    const [long, dit] = poser({ montants: ["Un forfait de trois séances", "Une séance découverte", "Un forfait de dix séances", "50 €"], validite: "Elle n'expire jamais" });
    expect(long).toBe("Un forfait de trois séances, et d'autres"); expect(dit).toBe("Elle n'expire jamais.");
  });
});

describe("la prestation retirée de sa liste", () => {
  const retirer = async (u: { id: string }, pid: string, genre: string) => {
    jar.token = id() + id(); run("INSERT INTO sessions(id,user_id,expires_at,created_at) VALUES(?,?,?,?)", sha256(jar.token), u.id, now() + 86_400_000, now());
    const r = await fr(() => route.DELETE(new NextRequest(`https://studio.test/api/projects/${pid}/prestations-en-plus`, { method: "DELETE", headers: { "content-type": "application/json", origin: "https://studio.test", host: "studio.test" }, body: JSON.stringify({ genre }) }), { params: Promise.resolve({ id: pid }) } as never));
    return [r.status, await r.json()] as const;
  };
  const oter = (pid: string, garder: (k: string | undefined) => boolean) => { const s = loadProject(pid).services; saveServices(pid, { ...s, services: s.services.filter((x) => garder(x.key)) }); };
  const vu = (pid: string, genre: string) => fr(() => vueEnPlus(loadProject(pid))).genres.find((g) => g.genre === genre)!;

  it("site de SINA : sa page restait au menu, elle se retire d'un geste ; jamais tant que la prestation est dans sa liste", async () => {
    const { u, pid } = await siteDeSina(); fr(() => { ajouterEnPlus(loadProject(pid), ENTRETIEN); ajouterEnPlus(loadProject(pid), CADEAU); });
    const [refus, dit] = await retirer(u, pid, "cadeau"); expect(refus).toBe(409); expect(JSON.stringify(dit)).toContain("retirez-la d'abord");
    oter(pid, (k) => k !== "cadeau");
    expect(vu(pid, "cadeau")).toMatchObject({ deja: null, page: "cadeau" }); expect(JSON.stringify(S.loadCustomTheme(pid)!.menu)).toContain('"cadeau"');
    const [fait, rendu] = await retirer(u, pid, "cadeau"); expect(fait).toBe(200); expect(rendu.vue.genres.find((g: { genre: string }) => g.genre === "cadeau")).toMatchObject({ deja: null, page: null });
    const t = S.loadCustomTheme(pid)!; expect(t.pages.some((x) => x.key === "cadeau")).toBe(false); expect(JSON.stringify([t.menu, t.pages])).not.toMatch(/"to":"cadeau"|pages\/cadeau/);
    expect(t.pages.some((x) => x.key === "entretien")).toBe(true); expect(JSON.stringify(t.menu)).toContain('"entretien"');
    // Rien à retirer de plus : redemander ne casse rien, et la carte se prépare à nouveau.
    const rev = t.rev; expect((await retirer(u, pid, "cadeau"))[0]).toBe(200); expect(S.loadCustomTheme(pid)!.rev).toBe(rev);
    expect(fr(() => ajouterEnPlus(loadProject(pid), CADEAU))).toMatchObject({ nouvelle: true, page: { adresse: "/pages/cadeau" } });
  }, 60_000);
  it("site né d'un thème : la page et ses liens au menu et en pied de page partent ensemble", async () => {
    const u = await payingUser("theme-retire"), { pid } = await fr(() => servicesSite(u.id, "aplat")); fr(() => ajouterEnPlus(loadProject(pid), ENTRETIEN));
    oter(pid, (k) => k !== "entretien"); expect(vu(pid, "entretien")).toMatchObject({ deja: null, page: "contrat-d-entretien" });
    expect((await retirer(u, pid, "entretien"))[0]).toBe(200);
    const spec = currentTheme(pid)!.spec as ThemeSpec; expect(spec.store.pages.some((x) => /entretien/.test(x.handle))).toBe(false); expect(JSON.stringify(spec.store.menus)).not.toContain("contrat-d-entretien");
    expect(vu(pid, "entretien")).toMatchObject({ deja: null, page: null });
  }, 60_000);
});

describe("les autres cas", () => {
  it("un site né d'un thème : sa page dans le menu, et la demande par sa page de contact", async () => {
    const u = await payingUser("theme"), { pid } = await fr(() => servicesSite(u.id, "aplat")), r = fr(() => ajouterEnPlus(loadProject(pid), ENTRETIEN));
    expect(r.page).toEqual({ nom: "Contrat d'entretien", adresse: "/pages/contrat-d-entretien" });
    fr(() => ajouterEnPlus(loadProject(pid), { ...ENTRETIEN, prix: "150 € par an" }));
    const spec = currentTheme(pid)!.spec as ThemeSpec, html = (await fr(() => renderPage({ spec, base: "", files: compileTheme(spec), cart: [], publicOrigin: "https://x.test" }, "/pages/contrat-d-entretien", new URLSearchParams()))).html;
    expect(spec.store.pages.filter((x) => /entretien/.test(x.handle))).toHaveLength(1);
    expect(html).toContain("150 € par an"); expect(html.match(/<a class="es-button" style="box-shadow:none" href="\/pages\/(?:contact|devis)">Demander ce contrat<\/a>/g)).toHaveLength(2); expect(html).toContain("depuis la page de contact");
    for (const m of ["main-menu", "footer"]) expect(JSON.stringify(spec.store.menus[m]).split("/pages/contrat-d-entretien")).toHaveLength(2);
  });
  it("sans site, la prestation est gardée et sa page attend ; un prix sans chiffre ou une réponse absente est refusé ; une boutique n'est pas une entreprise de services", async () => {
    const u = await payingUser("sans-site"), pid = seedHoldout(u.id, 2, "Piano");
    expect(fr(() => ajouterEnPlus(loadProject(pid), CADEAU))).toMatchObject({ page: null, prix: "40 € ou 80 €" });
    expect(fr(() => vueEnPlus(loadProject(pid))).genres.find((g) => g.genre === "cadeau")).toMatchObject({ deja: { nom: "Carte cadeau", prix: "40 € ou 80 €" }, page: null });
    expect(() => fr(() => ajouterEnPlus(loadProject(pid), { ...ENTRETIEN, prix: "à voir" }))).toThrow(/c'est vous qui le fixez/);
    expect(() => fr(() => ajouterEnPlus(loadProject(pid), { ...ENTRETIEN, compris: [] }))).toThrow(/Il manque une réponse/);
    const boutique = seedHoldout((await payingUser("boutique")).id, 0, "Halo");
    expect(() => fr(() => ajouterEnPlus(loadProject(boutique), CADEAU))).toThrow(/comme un produit, chez votre plateforme/);
    expect(fr(() => vueEnPlus(loadProject(boutique)))).toEqual({ possible: false, genres: [] });
  });
  it("ce qui va à son métier : la carte seule pour un salon ou une table (rien ne s'y entretient), le contrat puis la carte pour un dépanneur, rien pour une agence immobilière", async () => {
    const pour = async (metier: string) => { const u = await payingUser("metier"), pid = seedHoldout(u.id, 2, "Essai"); run("UPDATE projects SET product_json=json_set(product_json,'$.category',?,'$.name',?,'$.summary','') WHERE id=?", metier, metier, pid); const s = loadProject(pid).services; run("UPDATE projects SET business_json=? WHERE id=?", JSON.stringify({ ...s, services: [] }), pid); return fr(() => vueEnPlus(loadProject(pid))); };
    for (const metier of ["Salon de coiffure", "Restaurant", "Photographe"]) expect((await pour(metier)).genres.map((g) => g.genre), metier).toEqual(["cadeau"]);
    expect((await pour("Plomberie et chauffage")).genres.map((g) => g.genre)).toEqual(["entretien", "cadeau"]);
    expect((await pour("Agence immobilière")).possible).toBe(false);
  });
  it("par l'écran : son forfait, son projet à lui ; par SINA : elle demande ce qui manque, elle ne devine jamais un prix", async () => {
    const { u, pid } = await siteDeSina(), ctx = { params: Promise.resolve({ id: pid }) } as never;
    const poste = (corps: unknown) => fr(() => route.POST(new NextRequest(`https://studio.test/api/projects/${pid}/prestations-en-plus`, { method: "POST", headers: { "content-type": "application/json", origin: "https://studio.test", host: "studio.test" }, body: JSON.stringify(corps) }), ctx));
    const entrer = (uid: string) => { jar.token = id() + id(); run("INSERT INTO sessions(id,user_id,expires_at,created_at) VALUES(?,?,?,?)", sha256(jar.token), uid, now() + 86_400_000, now()); };
    entrer((await payingUser("intrus")).id); expect((await poste(CADEAU)).status).toBeGreaterThanOrEqual(403);
    entrer(u.id); expect(await (await poste(CADEAU)).json()).toMatchObject({ fait: { nom: "Carte cadeau", page: { adresse: "/pages/cadeau" } }, vue: { possible: true } });
    expect((await poste({ ...CADEAU, montants: ["cher"] })).status).toBe(200); // une prestation à offrir se dit sans chiffre
    const outil = prestationsEnPlusTools[0], c = { user: u, projectId: pid, conversationId: null, natif: true } as never, rev = S.loadCustomTheme(pid)!.rev;
    expect(await fr(() => outil.run(c, { genre: "entretien", compris: ["Une visite"] }))).toMatchObject({ ok: false, internal: true, summary: "Demande-lui en une fois : son prix (« 120 € par an ») ; la durée ; comment on y met fin. Rien ne se devine, surtout pas le prix." });
    expect(S.loadCustomTheme(pid)!.rev).toBe(rev);
    const { genre: _g, nom: _n, ...dits } = ENTRETIEN;
    expect(await fr(() => outil.run(c, { genre: "entretien", ...dits }))).toMatchObject({ ok: true, summary: "« Contrat d'entretien » est dans tes prestations (140 € par an), et sa page dans ton site d'aujourd'hui.", hint: expect.stringMatching(/il ne prélève rien et ne renouvelle rien tout seul/) });
  });
});

describe("une boutique : rien d'annoncé que le site ne porte pas", () => {
  const outil = (n: string) => offersTools.find((t) => t.name === n)!;
  async function boutique() {
    const u = await payingUser("offres"), pid = seedHoldout(u.id, 0, "Halo");
    saveThemeVersion(pid, completeSite((await fr(() => composeShop(pid, "fraise", null, false))).spec, "Halo"), "Boutique d'essai", "user");
    await fr(async () => createProduct(pid, { title: "Lampe Halo", price: 4900, status: "active" } as never));
    return { pid, ctx: { user: u, projectId: pid, conversationId: null, natif: true } as never };
  }
  it("abonnement, fidélité, cadeau par paliers : l'outil ne les prend plus, et ce qui était déjà noté est dit invisible", async () => {
    const { pid, ctx } = await boutique(), args = outil("shop.offers").args;
    for (const x of [{ gifts: [{ at: 50, label: "Une trousse" }] }, { loyalty: { pointsPerEuro: 1, rewardPoints: 100, rewardLabel: "5 € offerts" } }, { bundle: { products: ["Lampe Halo"], pct: 10 } }]) expect(args.safeParse(x).success).toBe(false);
    saveShopOffers(pid, { gifts: [{ at: 50, label: "Une trousse" }], loyalty: { pointsPerEuro: 1, rewardPoints: 100, rewardLabel: "5 € offerts" }, subscription: { pct: 10, weeks: [4] } });
    const r = await fr(() => outil("shop.buy_features").run(ctx, {}));
    expect(r.summary).toContain("Noté, mais ton site ne le montre pas : l'abonnement (le site n'ajoute que le lien pour le résilier) ; les points de fidélité ; les cadeaux à partir d'un montant.");
    expect(r.summary).not.toMatch(/abonnement −|fidélité \(|cadeaux par paliers/);
  });
  it("une offre que le site sait porter dit où elle se verra : jamais « elle s'adapte toute seule »", async () => {
    const { pid, ctx } = await boutique(), lots = { quantity: { kind: "lots", tiers: [{ qty: 2, pct: 10 }] } };
    const avant = await fr(() => outil("shop.offers").run(ctx, lots));
    expect(avant).toMatchObject({ ok: true, summary: "Offres enregistrées. Pas encore visible sur ta fiche produit : tes prix par quantité, dès que la remise existe dans ta boutique.", hint: expect.stringMatching(/tn-lots.*custom\.structure/) });
    let t: any = { version: 1, family: "classique", style: "classique", header: null, footer: null, search: null, pages: [], rev: 0, at: Date.now() };
    t = S.applyStructure(t, [{ op: "page", key: "product", label: "Fiche produit" }, { op: "add", page: "product", section: "tn-lots" }] as never);
    S.saveCustomTheme(pid, t);
    const apres = await fr(() => outil("shop.offers").run(ctx, { ...lots, remisesConfirmees: true }));
    expect(apres.summary).toBe("Offres enregistrées. Ton site montre tes prix par quantité."); expect(apres.hint).toBeUndefined();
  });
  it("ce que SINA lit d'elle-même ne promet plus rien de tout cela", () => {
    const lus = [NOTICES["shop.offers"], NOTICES["shop.buy_features"], ...offersTools.map((t) => t.description), ...CAHIERS.map((n) => cahier(n).texte)].join("\n");
    expect(lus).not.toMatch(/s'adapte d'elle-même|lots, abonnement|cadeaux par paliers|programme de fidélité réel/);
    expect(NOTICES["shop.offers"]).toMatch(/ne porte ni abonnement, ni points de fidélité, ni cadeau à partir d'un montant/);
    expect(NOTICES["prestations.vendre"]).toMatch(/ne prélève rien, ne renouvelle rien et ne suit aucun solde/);
  });
});
