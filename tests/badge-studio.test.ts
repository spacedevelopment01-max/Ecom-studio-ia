/**
 * LE BADGE « Fait avec E-COM STUDIO IA » : éteint tant que le client ne l'a pas allumé, sa vraie constellation en dessin fixe, à sa
 * place dans le pied de page (jamais posé sur un bouton), et le même partout : l'aperçu, le site hébergé, le thème envoyé à Shopify,
 * WooCommerce et PrestaShop. Il ne mène à sa constellation que s'il l'a ouverte. Aucune IA, aucun réseau.
 */
import fs from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
let personne: any = null;
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }), headers: async () => new Headers() }));
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<typeof import("@/lib/auth")>()), requireUser: async () => personne }));
vi.mock("next/navigation", async (orig) => ({ ...(await orig<typeof import("next/navigation")>()), redirect: (u: string) => { throw new Error(`vers ${u}`); } }));
import { strFromU8, unzipSync } from "fflate";
import { account, project } from "./conversation209-fixtures";
import { sampleSpec } from "./fixtures";
import { payingUser, servicesSite } from "./sites-fixtures";
import { withAccessScope } from "@/lib/access-scope";
import { one, run } from "@/lib/db";
import { runWithLang } from "@/lib/i18n-server";
import { cmsExport } from "@/lib/cms-v2/export";
import { withContenus } from "@/lib/contenus";
import { cleDuProjet } from "@/lib/ciel/constellations";
import { ouvrirAuxVisites, visiteDepuisLeBadge, visiteDuProjet } from "@/lib/ciel/ciel-commun";
import { loadProject } from "@/lib/projects";
import { allumerLeBadge, avecLeBadge, avecLeBadgeDuTheme, badgeAllume, leBadge } from "@/lib/sites/badge";
import { publishSite, siteFreshness } from "@/lib/sites/publish";
import { serveSite } from "@/lib/sites/serve";
import { studioAddress } from "@/lib/sites/store";
import { validateCustomSection } from "@/lib/theme/ops";
import { POST } from "@/app/api/ciel/badge/route";
import Page, { generateMetadata } from "@/app/ciel/[cle]/page";

process.env.STUDIO_SYNA_AGENT = "1";
const fr = <T,>(fn: () => T) => runWithLang({ ui: "fr", content: "fr" }, fn), PHRASE = "Fait avec E-COM STUDIO IA";
const client = async (business: "products" | "services" = "products") => {
  const u = await account(), pid = project(u, business) as string;
  run("UPDATE projects SET brand_json=? WHERE id=?", JSON.stringify({ name: "Copeau", tagline: "", palette: { primary: "#D9A066", secondary: "#7A5230", accent: "#C2552D", light: "#F6F1EA", dark: "#241A12" } }), pid);
  return { u, pid };
};
const envoyer = (corps: unknown) => POST(new Request("http://localhost/api", { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost" }, body: JSON.stringify(corps) }));
beforeEach(() => { vi.stubEnv("APP_URL", "https://studio.test"); vi.stubEnv("SITES_DOMAIN", "sites.test"); vi.stubGlobal("fetch", async () => { throw new Error("Réseau interdit"); }); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); personne = null; });

describe("le badge", () => {
  it("éteint par défaut ; lui seul l'allume et l'éteint", async () => {
    const a = await client(), b = await account();
    expect(badgeAllume(a.pid)).toBe(false);
    expect(leBadge(a.pid)).toBe("");
    personne = b;
    expect((await envoyer({ projectId: a.pid, allume: true })).status).toBe(404);
    expect(badgeAllume(a.pid)).toBe(false);
    personne = a.u;
    expect(await (await envoyer({ projectId: a.pid, allume: true })).json()).toEqual({ allume: true });
    expect(badgeAllume(a.pid)).toBe(true);
    expect((await envoyer({ projectId: a.pid, allume: false })).status).toBe(200);
    expect(badgeAllume(a.pid)).toBe(false);
  });

  it("la vraie forme de son projet, le cœur à sa couleur, un dessin fixe et léger, sans script, sans son vrai numéro", async () => {
    const a = await client(), b = await client();
    allumerLeBadge(a.u.id, a.pid, true); allumerLeBadge(b.u.id, b.pid, true);
    const x = leBadge(a.pid), y = leBadge(b.pid), trait = (h: string) => /<path d="([^"]+)"/.exec(h)![1];
    expect(x).toContain(PHRASE);
    expect(leBadge(a.pid, "en")).toContain("Made with E-COM STUDIO IA");
    expect(trait(x).match(/M/g)).toHaveLength(9);
    // Le cœur, sa lueur et neuf étoiles.
    expect(x.match(/<circle/g)).toHaveLength(11);
    expect(trait(x)).not.toBe(trait(y));
    expect(x).toBe(leBadge(a.pid));
    expect(x).toContain(`href="https://studio.test/ciel/${cleDuProjet(a.pid)}"`);
    expect(x).toContain('rel="noopener nofollow"');
    expect(x).not.toContain(a.pid);
    expect(x).not.toMatch(/<script|\son\w+=|url\(|<animate|position:\s*fixed/i);
    // Dans la page, à sa place : la pastille elle-même ne se pose jamais par-dessus autre chose.
    expect(x.split("</style>")[1]).not.toMatch(/position:/i);
    expect(x.length).toBeLessThan(3000);
    // Une couleur douteuse dans sa palette ne s'écrit jamais dans la page.
    run("UPDATE projects SET brand_json=? WHERE id=?", JSON.stringify({ palette: { primary: '"><script>' } }), b.pid);
    expect(leBadge(b.pid)).not.toContain("<script>");
  });

  it("à la fin du pied de page du site monté par SINA, une seule fois, dans l'aperçu comme dans le thème qui part", async () => {
    const S = await import("@/lib/syna-agent/custom-theme/theme"), { renderCustomTheme } = await import("@/lib/syna-agent/custom-theme/render"), { customThemeExport } = await import("@/lib/syna-agent/custom-theme/install");
    const { u, pid } = await client("services");
    const t = S.applyStructure({ version: 1, family: "classique", style: "classique", header: null, footer: null, search: null, pages: [], rev: 0, at: Date.now() } as never, [{ op: "page", key: "accueil", label: "Accueil" }, { op: "add", page: "accueil", section: "tn-ouverture" }, { op: "shell", slot: "header", section: "tn-entete" }, { op: "shell", slot: "footer", section: "tn-pied" }] as never);
    const rendu = () => renderCustomTheme(loadProject(pid), t, { embed: true });
    expect(rendu()).not.toContain(PHRASE);
    allumerLeBadge(u.id, pid, true);
    const html = rendu();
    expect(html.split(PHRASE)).toHaveLength(2);
    expect(html.indexOf(PHRASE)).toBeGreaterThan(html.lastIndexOf("<footer"));
    expect(html.indexOf(PHRASE)).toBeLessThan(html.lastIndexOf("</footer>"));
    S.saveCustomTheme(pid, t);
    const spec = customThemeExport(pid).spec, avec = withContenus(spec, pid);
    const pieds = Object.values(avec.customSections).filter((s) => s.liquid.includes("</footer>"));
    expect(pieds.length).toBeGreaterThan(0);
    for (const s of pieds) { expect(s.liquid.split(PHRASE)).toHaveLength(2); expect(fr(() => validateCustomSection(s.liquid))).toBeNull(); }
    // Rien d'écrit dans le thème enregistré : éteint, il disparaît du prochain envoi.
    expect(JSON.stringify(spec)).not.toContain(PHRASE);
    allumerLeBadge(u.id, pid, false);
    expect(JSON.stringify(withContenus(spec, pid))).not.toContain(PHRASE);
  });

  it("dans un thème du Studio : juste après le pied de page, sans toucher au thème reçu, et jamais deux fois", async () => {
    const { u, pid } = await client(), spec = sampleSpec("atelier", "multi"), avant = JSON.stringify(spec);
    expect(avecLeBadgeDuTheme(spec, pid)).toBe(spec);
    allumerLeBadge(u.id, pid, true);
    const avec = avecLeBadgeDuTheme(spec, pid);
    expect(JSON.stringify(spec)).toBe(avant);
    expect(avec.groups.footer.order.at(-1)).toBe("badge-studio");
    expect(avec.groups.footer.order.slice(0, -1)).toEqual(spec.groups.footer.order);
    expect(fr(() => validateCustomSection(avec.customSections["es-custom-badge-studio"].liquid))).toBeNull();
    expect(avecLeBadgeDuTheme(avec, pid)).toBe(avec);
    // Un témoignage écrit avec une balise de pied de page n'est pas un pied de page.
    const cite = { ...spec, customSections: { "es-custom-avis": { name: "Avis", liquid: "<blockquote><footer>Zoé</footer></blockquote>{% schema %}{\"name\":\"Avis\"}{% endschema %}" } } };
    expect(avecLeBadgeDuTheme(cite, pid).customSections["es-custom-avis"].liquid).toBe(cite.customSections["es-custom-avis"].liquid);
    expect(avecLeBadge("<main></main></body>", pid)).toContain(PHRASE);
  });

  it.each(["shopify", "woocommerce", "prestashop"] as const)("part dans le fichier pour %s", async (cms) => {
    const { u, pid } = await client(), spec = sampleSpec("atelier", "multi");
    allumerLeBadge(u.id, pid, true);
    const texte = async (s: typeof spec) => Object.entries(unzipSync((await fr(() => cmsExport(cms, s, () => null, { projectId: pid }))).zip)).filter(([f]) => /\.(liquid|html|php|tpl|json)$/.test(f)).map(([f, d]) => `${f}\n${strFromU8(d)}`).join("\n");
    expect(await texte(spec)).not.toContain(PHRASE);
    const plein = await texte(withContenus(spec, pid));
    expect(plein).toContain(PHRASE);
    expect(plein).toContain(`https://studio.test/ciel/${cleDuProjet(pid)}`);
    // La petite feuille du badge arrive entière, même là où les accolades sont un langage à part.
    expect(plein.replace(/\{\/?literal\}|\{ldelim\}/g, (x) => (x === "{ldelim}" ? "{" : "")).replace(/\{rdelim\}/g, "}")).toContain("[data-badge-studio] a::after{content:none!important}");
    if (cms === "shopify") expect(JSON.parse(plein.split("footer-group.json\n")[1].split(/\n\w[\w/.-]*\.(?:liquid|json)\n/)[0].replace(/^\s*\/\*[\s\S]*?\*\//, "")).order.at(-1)).toBe("badge-studio");
  }, 120_000);

  it("sur le site de services hébergé : il y est après la publication suivante, et le Studio dit que le site est à mettre à jour", async () => {
    const u = await payingUser(), site = await fr(() => servicesSite(u.id, "aplat"));
    await fr(() => publishSite(site.pid, u.id));
    const hote = studioAddress(site.pid)!.hostname, page = async () => (await withAccessScope({ kind: "http" }, () => serveSite(new Request(`https://${hote}/`, { headers: { host: hote } }), hote, "/"))).text();
    expect(await page()).not.toContain(PHRASE);
    expect(fr(() => siteFreshness(site.pid)).upToDate).toBe(true);
    allumerLeBadge(u.id, site.pid, true);
    expect(fr(() => siteFreshness(site.pid)).upToDate).toBe(false);
    await fr(() => publishSite(site.pid, u.id));
    const html = await page();
    expect(html).toContain(PHRASE);
    expect(html.indexOf(PHRASE)).toBeGreaterThan(html.lastIndexOf("<footer"));
  }, 120_000);

  it("mène à sa constellation s'il l'a ouverte, sinon à l'accueil ; un visiteur venu du site n'est pas noté", async () => {
    const { u, pid } = await client(), cle = cleDuProjet(pid), aller = () => Page({ params: Promise.resolve({ cle }) });
    allumerLeBadge(u.id, pid, true);
    expect(visiteDepuisLeBadge(cle)).toBeNull();
    await expect(aller()).rejects.toThrow("vers /");
    ouvrirAuxVisites(u.id, pid, true);
    expect(visiteDepuisLeBadge(cle)).toMatchObject({ cle, nom: "Copeau" });
    expect((await aller()).props.children.props).toMatchObject({ dehors: true });
    expect(await generateMetadata({ params: Promise.resolve({ cle }) })).toEqual({ title: "Copeau", robots: { index: false, follow: false } });
    expect(one<{ n: number }>("SELECT COUNT(*) n FROM ciel_regards WHERE project_id=?", pid)!.n).toBe(0);
    // Ouvert aux clients du Studio, mais badge éteint : personne n'y entre depuis Internet.
    allumerLeBadge(u.id, pid, false);
    expect(visiteDepuisLeBadge(cle)).toBeNull();
    expect(visiteDuProjet(cle, "un-autre")).not.toBeNull();
    // La constellation s'ouvre tout de suite : l'animation d'arrivée du Studio attend l'accueil.
    expect(fs.readFileSync("src/components/intro/intro-splash.tsx", "utf8")).toContain("if(location.pathname.indexOf('/ciel/')===0)return;");
    for (const faux of ["", "' OR 1=1 --", "0".repeat(20)]) await expect(Page({ params: Promise.resolve({ cle: faux }) })).rejects.toThrow("vers /");
  });
});
