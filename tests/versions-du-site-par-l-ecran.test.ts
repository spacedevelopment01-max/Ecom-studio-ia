/**
 * « REVENIR À CELLE-CI » MARCHE DEPUIS L'ÉCRAN (23 décembre 2026). Vu en appuyant sur chaque bouton de chaque fenêtre : le geste était toujours refusé
 * (« Votre site vient de changer ailleurs »), parce que le numéro de la version à remettre prenait la place de celui de la version affichée. L'essai
 * d'avant appelait la fonction directement et ne le voyait pas : celui-ci passe par l'adresse que l'écran appelle, avec ce qu'il envoie. Aucune IA.
 */
import { beforeAll, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
process.env.STUDIO_SYNA_AGENT = "1";
const qui: { user: unknown } = { user: null };
vi.mock("@/lib/auth", async (original) => ({ ...(await original<object>()), currentUser: async () => qui.user, requireUser: async () => qui.user }));

let pid = "", E: typeof import("@/lib/syna-agent/custom-theme/edition"), S: typeof import("@/lib/syna-agent/custom-theme/theme"), route: typeof import("@/app/api/projects/[id]/custom-theme/edit/route");
/** Ce que fait `agir` dans l'onglet : le geste, puis toujours la version affichée. */
const envoie = async (action: string, extra: object = {}) => {
  const r = await route.POST(new Request("http://localhost/x", { method: "POST", body: JSON.stringify({ ...extra, action, rev: E.etatDuSite(pid)!.rev }) }), { params: Promise.resolve({ id: pid }) } as never);
  return { status: r.status, lu: await r.json() as { rev: number; dit: string } };
};
const titres = () => S.loadCustomTheme(pid)!.pages.map((p) => p.label);

beforeAll(async () => {
  const { account, project } = await import("./conversation209-fixtures");
  E = await import("@/lib/syna-agent/custom-theme/edition"); S = await import("@/lib/syna-agent/custom-theme/theme"); route = await import("@/app/api/projects/[id]/custom-theme/edit/route");
  const u = await account(); qui.user = u; pid = await project(u, "services");
  let t = { version: 1, family: "classique", style: "classique", header: null, footer: null, search: null, pages: [], menu: [], rev: 0, at: Date.now() } as never;
  t = S.applyStructure(t, [{ op: "page", key: "home", label: "Accueil" }, { op: "add", page: "home", section: "tn-prestations" }, { op: "page", key: "contact", label: "Contact" }, { op: "add", page: "contact", section: "tn-acces" }] as never) as never;
  S.saveCustomTheme(pid, t);
}, 120_000);

describe("les versions du site, depuis l'onglet", () => {
  it("une version d'avant se remet d'un geste, et celle qu'on quitte reste dans la liste", async () => {
    expect((await envoie("page-ajouter", { label: "Nos tarifs" })).status).toBe(200);
    expect(titres()).toContain("Nos tarifs");
    const avant = E.etatDuSite(pid)!, ancienne = avant.versions[0];
    const r = await envoie("restaurer", { version: ancienne.rev });
    expect(r.status, JSON.stringify(r.lu)).toBe(200);
    expect(r.lu.dit).toMatch(/de retour/);
    expect(titres()).not.toContain("Nos tarifs");
    const apres = E.etatDuSite(pid)!;
    expect(apres.rev).toBeGreaterThan(avant.rev);
    expect(apres.versions.map((v) => v.rev)).toContain(avant.rev);
  });

  it("un changement fait ailleurs entre-temps se dit toujours, rien n'est écrasé", async () => {
    const vieux = E.etatDuSite(pid)!;
    expect((await envoie("page-ajouter", { label: "Galerie" })).status).toBe(200);
    const r = await route.POST(new Request("http://localhost/x", { method: "POST", body: JSON.stringify({ action: "restaurer", version: vieux.versions[0].rev, rev: vieux.rev }) }), { params: Promise.resolve({ id: pid }) } as never);
    expect(r.status).toBe(409);
    expect(titres()).toContain("Galerie");
  });

  it("vingt retouches n'effacent pas le travail de SINA : sa version reste dans la liste, et se remet", async () => {
    const deSina = S.loadCustomTheme(pid)!;
    S.saveCustomTheme(pid, { ...deSina, menu: [{ label: "Le menu de SINA", to: "contact" }] } as never); // un travail de SINA : sans motif
    for (let i = 0; i < 20; i++) expect((await envoie("page-renommer", { page: "contact", label: `Contact ${i}` })).status).toBe(200);
    const v = E.etatDuSite(pid)!.versions;
    expect(v.length).toBeLessThanOrEqual(15);
    const sienne = v.find((x) => x.quoi === null);
    expect(sienne, JSON.stringify(v.map((x) => x.quoi))).toBeTruthy();
    expect((await envoie("restaurer", { version: sienne!.rev })).status).toBe(200);
    expect(S.loadCustomTheme(pid)!.menu?.[0]?.label).toBe("Le menu de SINA");
    expect(titres()).not.toContain("Contact 19");
  });

  it("aucun geste ne s'approprie le numéro de la version affichée, et l'écran l'envoie en dernier", () => {
    for (const g of E.GESTE.options) expect(Object.keys((g as unknown as { shape: object }).shape), JSON.stringify(Object.keys((g as unknown as { shape: object }).shape))).not.toContain("rev");
    const ecran = readFileSync("src/components/studio/custom-theme-boutique.tsx", "utf8");
    // La version du dernier geste répondu : deux gestes de suite partent chacun de la leur (24 décembre 2026).
    expect(ecran).toContain("{ ...extra, action, rev: version.current }");
  });
});
