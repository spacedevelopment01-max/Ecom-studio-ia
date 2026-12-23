/**
 * LES FAITS DU JOUR SUR UN SITE DESSINÉ (23 décembre 2026). Vu à l'écran : le client venait de passer sa prestation de 90 à 110 €, et la page
 * neuve disait encore 90 €. Un prix, un nom ou un numéro changé entre un dessin et sa construction prend sa valeur d'aujourd'hui, même recopié
 * du dessin par celui qui code. Vraies tâches du Studio, fournisseurs imités. Aucun appel payant, aucun navigateur.
 */
import sharp from "sharp";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { planDeLAjout, PLAN_SERVICES, repondre } from "./site-dessine-atelier";

vi.mock("@/lib/ai/config", async (orig) => ({ ...(await orig<object>()), activeProviderKey: (p: string) => (["anthropic", "openai"].includes(p) ? "cle-de-test-1234567890abcdef" : null) }));
const images = vi.hoisted(() => ({ dessins: [] as string[] }));
vi.mock("@/lib/ai/media-providers", async (orig) => {
  const png = (w: number, h: number) => sharp({ create: { width: w, height: h, channels: 3, background: { r: 120 + (images.dessins.length * 37) % 120, g: 110, b: 90 } } }).png().toBuffer();
  return { ...(await orig<object>()), aiSitePageMockup: async (_c: unknown, x: { prompt: string }) => { images.dessins.push(x.prompt); return png(256, 384); }, aiSitePhoto: async () => png(384, 256) };
});
const { client, E, fr, one, outil, T, tache, Th } = await import("./site-dessine-client");
const { loadProject, saveServices } = await import("@/lib/projects"), { faitsDuJour } = await import("@/lib/syna-agent/dessin/faits-du-jour");
type Client = import("./site-dessine-client").Client;
const geste = (c: Client, a: Record<string, unknown>) => fr(async () => T.dessinTool.run(outil(c), a as never)) as Promise<{ ok: boolean; summary: string; jobs?: string[] }>;
async function jouer(c: Client, r: { ok: boolean; summary: string; jobs?: string[] }, atelier: Pick<ReturnType<typeof repondre>, "reponse">) {
  expect(r.ok, r.summary).toBe(true);
  const j = one<{ id: string; payload: string }>("SELECT id, payload FROM jobs WHERE id=?", r.jobs![0])!, { projectId: _p, userId: _u, conversationId: _c, runId: _r, capMicro, ...a } = JSON.parse(j.payload);
  return tache(c, a, atelier, { jobId: j.id, capMicro });
}
const changer = (c: Client, f: (s: { services: { name: string; price?: string }[]; phone?: string }) => void) => { const s = JSON.parse(JSON.stringify(loadProject(c.pid).services)); f(s); saveServices(c.pid, s); };
const lu = (x: unknown) => JSON.stringify(x).replace(/[\u00a0\u202f]/g, " ");
/** L'accueil de l'élagueuse, avec un prix et un numéro écrits dans ses phrases. */
const PLAN = { ...PLAN_SERVICES, sections: PLAN_SERVICES.sections.map((s) => (s.nom === "Une taille douce" ? { ...s, textes: ["Une taille douce se voit à peine.", "180 €, déplacement compris."] } : s.nom === "Me demander de passer" ? { ...s, textes: ["Un arbre vous inquiète ?", "Un mot au 02 00 00 00 00 suffit.", "Me demander de passer"] } : s)) };

let c: Client;
beforeAll(async () => { c = await client(true); await tache(c, { phase: "dessins" }, repondre(PLAN)); await tache(c, { phase: "pages" }, repondre(PLAN)); }, 120_000);

describe("entre le dessin et la construction", () => {
  it("un prix et un numéro changés : le vrai site porte ceux d'aujourd'hui, même quand celui qui code les recopie du dessin ; et c'est dit", async () => {
    expect(lu(E.siteDessine(c.pid)!.accueil.plan)).toContain("180 €, déplacement compris.");
    changer(c, (s) => { s.services[0].price = "210 €"; s.phone = "02 11 22 33 44"; });
    const a = repondre(PLAN), demandes: string[] = [];
    const { res } = await tache(c, { phase: "site" }, { reponse: (m) => {
      const r = a.reponse(m) as { parties?: { html: string }[] };
      if (/code-/.test(m.promptKey ?? "")) { demandes.push(m.prompt ?? ""); for (const x of r.parties ?? []) x.html = x.html.replace(/210(?=[ \u00a0\u202f]€)/g, "180").replace(/02 11 22 33 44/g, "02 00 00 00 00"); }
      return r;
    } });
    // Celui qui code lit déjà le bon prix ; et s'il recopie l'ancien, le Studio le corrige avant de le poser.
    expect(lu(demandes[0])).toContain("210 €, déplacement compris."); expect(lu(demandes[0])).not.toContain("180 €");
    const site = lu(Th.loadCustomTheme(c.pid)!.pages);
    expect(site).toContain("210 €, déplacement compris."); expect(site).toContain("Un mot au 02 11 22 33 44 suffit."); expect(site).not.toMatch(/180 €|02 00 00 00 00/);
    expect(lu(res.depuisLeDessin)).toContain("« 180 €, déplacement compris. » est devenu « 210 €, déplacement compris. »");
    const vu = await fr(async () => T.dessinVoirTool.run(outil(c), {})) as { hint?: string; data?: Record<string, unknown> };
    expect(vu.hint).toMatch(/c'est la valeur d'aujourd'hui qui est écrite, dis-le-lui/); expect(lu(vu.data!.depuisLeDessin)).toContain("02 11 22 33 44");
  }, 120_000);

  it("une page ajoutée ensuite : l'ancien prix ne se dessine même pas ; ce qu'il écrit lui-même reste écrit", async () => {
    const plan = (p: string) => { const x = planDeLAjout(p); return { ...x, sections: x.sections.map((s, i) => (i ? s : { ...s, textes: ["La taille douce.", "180 €, déplacement compris."] })) }; };
    images.dessins.length = 0;
    await jouer(c, await geste(c, { ajout: { quoi: "une page pour la taille douce, avec son prix", nom: "La taille douce" } }), repondre(PLAN, { ajout: plan }));
    expect(lu(images.dessins)).toContain("210 €, déplacement compris."); expect(lu(images.dessins)).not.toContain("180 €"); expect(lu(E.siteDessine(c.pid)!.ajout!.page)).not.toContain("180 €");
    images.dessins.length = 0;
    await jouer(c, await geste(c, { ajout: { quoi: "une page pour la taille des petits arbres, à 180 €", nom: "Les petits arbres" } }), repondre(PLAN, { ajout: plan }));
    expect(lu(images.dessins)).toContain("180 €, déplacement compris.");
  }, 120_000);
});

describe("dans le doute, rien n'est touché", () => {
  const jour = (dossier: string, mots?: string[]) => faitsDuJour(loadProject(c.pid), { dossier, mots });
  it("un montant sans nom n'est changé que si plus rien ne vaut ce prix-là ; un montant qui nomme sa prestation l'est toujours", () => {
    expect(jour("Taille douce, 210 €").texte("180 €, déplacement compris.")).toBe("210 €, déplacement compris.");
    expect(jour("Déplacement offert dès 180 €").texte("Offert dès 180 €")).toBe("Offert dès 180 €");
    expect(jour("Déplacement offert dès 180 €").texte("La taille douce : 180 €")).toBe("La taille douce : 210 €");
    expect(jour("", ["mets 180 € pour les petits arbres"]).texte("La taille douce : 180 €")).toBe("La taille douce : 180 €");
    changer(c, (s) => { s.services[1].price = "180 €"; });
    expect(jour("Abattage, 180 €").texte("180 €, déplacement compris.")).toBe("180 €, déplacement compris.");
    expect(jour("Abattage, 180 €").texte("L'abattage : 180 €")).toBe("L'abattage : 180 €");
    // Deux prestations ont quitté le même prix : seul le nom écrit à côté du montant dit laquelle ; sans nom, ou avec les deux, rien ne bouge.
    changer(c, (s) => { s.services[1].price = "260 €"; });
    expect(jour("x").texte("La taille douce : 180 €")).toBe("La taille douce : 210 €"); expect(jour("x").texte("L'abattage : 180 €")).toBe("L'abattage : 260 €");
    for (const t of ["180 €, déplacement compris.", "Taille douce ou abattage : 180 €"]) expect(jour("x").texte(t)).toBe(t);
  });
  it("un ancien prix montré exprès reste ; le code d'une page n'est jamais touché, seulement ce qui s'y lit ; aucun changement : rien ne bouge", async () => {
    expect(jour("x").texte("Taille douce : 210 € au lieu de 180 €")).toBe("Taille douce : 210 € au lieu de 180 €");
    const h = `<section data-prix="180 €"><p>La taille douce : 180&nbsp;€</p><img alt="Taille douce, 180 €"><a href="tel:0200000000">02 00 00 00 00</a></section>`, x = jour("x").html(h);
    expect(x.replace(/[\u00a0\u202f]/g, " ").replace(/&nbsp;/g, " ")).toBe(`<section data-prix="180 €"><p>La taille douce : 210 €</p><img alt="Taille douce, 210 €"><a href="tel:0211223344">02 11 22 33 44</a></section>`);
    const autre = await client(true), plan = { ...PLAN }; expect(faitsDuJour(loadProject(autre.pid), { dossier: "" }).plan(plan)).toBe(plan); expect(faitsDuJour(loadProject(autre.pid), { dossier: "" }).dits()).toEqual([]);
  });
});
