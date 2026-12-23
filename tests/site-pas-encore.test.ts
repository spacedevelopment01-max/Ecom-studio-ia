/**
 * L'onglet Boutique (ou Site) et le site de SINA : tant qu'il n'existe pas, l'écran dit à quelle étape elle en est et mène à elle ; quand il
 * existe, plus personne ne demande de « composer la boutique ». La même chose sur chaque écran, sans ouvrir tout le site à chaque lecture.
 */
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.STUDIO_SYNA_AGENT = "1";
const state = vi.hoisted(() => ({ user: null as any, data: null as any }));
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<any>()), requireUser: async () => state.user, currentUser: async () => state.user }));
vi.mock("next/navigation", () => ({ usePathname: () => "/studio/p1/boutique", useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }) }));
vi.mock("@/components/studio/project-context", () => ({ useProject: () => ({ id: "p1", data: state.data, reload: async () => {} }), useOptionalProject: () => ({ id: "p1", data: state.data, reload: async () => {} }) }));

import { run } from "@/lib/db";
import { remember } from "@/lib/projects";
import { etapeDeLEspace, projectProgress } from "@/lib/project-progress";
import { SitePasEncore } from "@/components/studio/site-pas-encore";
import { CLE_DU_SITE, creationEnCours, marquePrete, siteDeSina, underConstruction } from "@/lib/syna-agent/construction";
import { THEME_KEY } from "@/lib/syna-agent/custom-theme/theme";
import * as J from "@/lib/syna-agent/journey";
import { threadFor } from "@/lib/syna-agent/thread";
import { GET as unProjet } from "@/app/api/projects/[id]/route";
import { GET as angles } from "@/app/api/projects/[id]/angles/route";
import { account, project } from "./conversation209-fixtures";

const ctx = (id: string) => ({ params: Promise.resolve({ id }) }) as any;
const lire = async (route: typeof unProjet | typeof angles, id: string) => (await (await route(new Request("http://localhost/x"), ctx(id))).json()) as any;
const poser = (pid: string, valeur: unknown) => {
  remember(pid, { kind: "artifact", key: CLE_DU_SITE, value: typeof valeur === "string" ? valeur : JSON.stringify(valeur), source: "local", origin: "system" });
};
const vide = { product: { name: "", questions: [] }, brand: null, theme: null, counts: {}, posts: {} };
const ecran = (data: any) => { state.data = data; return renderToStaticMarkup(h(SitePasEncore, { themes: () => {}, importer: () => {}, langue: null })); };

let user: any, pid = "", cid = "";
beforeEach(async () => { user = await account(); state.user = { ...user, role: "client" }; pid = project(user, "products") as string; cid = threadFor(user, pid); });

describe("où en est la création, d'une seule source", () => {
  it("l'étape du client : la marque, 2 sur 5 pour un projet neuf ; plus rien une fois le site validé", () => {
    J.updateJourney(cid, (j) => { j.siteFirst = true; J.setStep(j, 0, "done"); J.setStep(j, 1, "done"); J.setStep(j, 2, "done"); J.setStep(j, 3, "review"); });
    expect(creationEnCours(pid)).toEqual({ n: 2, sur: 5, nom: ["La marque", "The brand"] });
    expect(underConstruction(pid)).toBe(true);
    J.updateJourney(cid, (j) => { for (const n of [3, 4, 5]) J.setStep(j, n, "done"); });
    expect(creationEnCours(pid)?.n).toBe(5);
    J.updateJourney(cid, (j) => { J.setStep(j, 6, "done"); });
    expect(creationEnCours(pid)).toBeNull();
    expect(underConstruction(pid)).toBe(false);
  });
  it("le site de SINA : absent, en préparation, puis gardé ; un enregistrement abîmé ne casse rien", async () => {
    expect(CLE_DU_SITE).toBe(THEME_KEY);
    expect(siteDeSina(pid)).toBeNull();
    poser(pid, { version: 1, pages: [] });
    expect(siteDeSina(pid)).toEqual({ valide: false });
    expect((await lire(unProjet, pid)).siteDeSina).toEqual({ valide: false });
    poser(pid, { version: 1, pages: [], chosen: true });
    expect(siteDeSina(pid)).toEqual({ valide: true });
    poser(pid, "{ pas du tout du JSON");
    expect(siteDeSina(pid)).toEqual({ valide: false });
  });
});

describe("ce que l'onglet demande", () => {
  const action = (d: object) => etapeDeLEspace(projectProgress({ ...vide, ...d } as any), "boutique")?.action[0] ?? null;
  it("aucun site : le créer avec SINA ; site en préparation : le valider ; site gardé ou installé : plus rien", () => {
    expect(action({})).toBe("Créer la boutique avec SINA");
    expect(action({ business: "services" })).toBe("Créer le site avec SINA");
    expect(action({ siteDeSina: { valide: false } })).toBe("Valider la boutique");
    expect(action({ business: "services", siteDeSina: { valide: false } })).toBe("Valider le site");
    expect(action({ siteDeSina: { valide: true } })).toBeNull();
    expect(action({ theme: { versionId: "v" } })).toBeNull();
  });
  it("en pleine création de la marque, l'écran dit l'étape et mène à SINA ; les thèmes restent à côté, jamais en premier", () => {
    const html = ecran({ business: "products", brand: { name: "Marque inventée" }, creation: { n: 2, sur: 5, nom: ["La marque", "The brand"] } });
    expect(html).toContain("SINA crée votre boutique à l&#x27;étape 5");
    expect(html).toContain("étape 2 sur 5");
    expect(html.indexOf("Continuer avec SINA")).toBeGreaterThan(-1);
    expect(html.indexOf("Continuer avec SINA")).toBeLessThan(html.indexOf("Voir les thèmes du Studio"));
    expect(html).toContain("Importer mon thème Shopify");
  });
  it("au moment du site, et pour un projet déjà lancé : le bouton le demande à SINA ; sans marque, on commence par elle", () => {
    expect(ecran({ business: "services", brand: { name: "X" }, creation: { n: 5, sur: 5, nom: ["Le site", "The site"] } })).toMatch(/C&#x27;est le moment de votre site[^]*Créer mon site avec SINA/);
    expect(ecran({ business: "products", brand: { name: "X" }, creation: null })).toContain("Créer ma boutique avec SINA");
    expect(ecran({ business: "products", brand: null, creation: null })).toMatch(/Commencez par votre marque[^]*\/studio\/p1\/marque/);
  });
});

it("étape des angles passée sans angle : l'écran Angles dit la même chose que l'étoile", async () => {
  expect((await lire(angles, pid)).sansAngle).toBe(false);
  J.updateJourney(cid, (j) => { for (const n of [0, 1, 2, 3]) J.setStep(j, n, "done"); });
  expect((await lire(angles, pid)).sansAngle).toBe(false);
  J.updateJourney(cid, (j) => { J.setStep(j, 4, "skipped"); });
  expect((await lire(angles, pid)).sansAngle).toBe(true);
});

it("un projet d'avant SINA qui a sa marque peut demander ses angles tout de suite ; sans marque, on commence par elle", async () => {
  const autre = await account(), seul = project(autre, "services") as string;
  state.user = { ...autre, role: "client" };
  run("UPDATE projects SET brand_json='{}' WHERE id=?", seul);
  expect(marquePrete(seul, null)).toBe(false);
  run("UPDATE projects SET brand_json=? WHERE id=?", JSON.stringify({ name: "Marque inventée" }), seul);
  expect(marquePrete(seul, null)).toBe(true);
  expect((await lire(angles, seul)).marquePrete).toBe(true);
  // Dans un parcours avec SINA, c'est la validation du client qui compte.
  state.user = { ...user, role: "client" };
  run("UPDATE projects SET brand_json=? WHERE id=?", JSON.stringify({ name: "Marque inventée" }), pid);
  J.updateJourney(cid, (j) => { for (const n of [0, 1, 2]) J.setStep(j, n, "done"); J.setStep(j, 3, "review"); });
  expect((await lire(angles, pid)).marquePrete).toBe(false);
  J.updateJourney(cid, (j) => { J.setStep(j, 3, "done"); });
  expect((await lire(angles, pid)).marquePrete).toBe(true);
});
