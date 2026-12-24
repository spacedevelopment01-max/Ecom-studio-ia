/**
 * LA CONSTELLATION ET LE CIEL TIENNENT CE QU'ILS DISENT (24 décembre 2026, le propriétaire : « tu dois impérativement corriger tout ce genre de défauts »).
 * Un bouton dit ce qui se passe vraiment, un choix se retrouve, un lien ne mène jamais à une étape repliée. Aucune IA, aucun réseau.
 */
import fs from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
let personne: any = null;
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<typeof import("@/lib/auth")>()), requireUser: async () => personne }));
import { account, project } from "./conversation209-fixtures";
import { run } from "@/lib/db";
import { ouvrirAuxVisites } from "@/lib/ciel/ciel-commun";
import { projetEtLesAutres } from "@/lib/ciel/projet-et-les-autres";
import { formeDe } from "@/lib/ciel/forme";
import { vieDuProjet } from "@/lib/ciel/vie";
import { createProduct } from "@/lib/products/catalog";
import { PATCH as reglerLeProjet } from "@/app/api/projects/[id]/route";

const lire = (f: string) => fs.readFileSync(f, "utf8");
const envoyer = (id: string, corps: object) => reglerLeProjet(new Request("https://studio.test/api/projects/" + id, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }), { params: Promise.resolve({ id }) } as any);
afterEach(() => vi.unstubAllGlobals());

describe("la musique du ciel", () => {
  /** Un navigateur qui sait jouer du son, sans jouer. */
  class Son {
    static dernier: Son; state = "suspended"; currentTime = 0; sampleRate = 100; destination = {}; onstatechange: (() => void) | null = null;
    constructor() { Son.dernier = this; }
    passer(etat: string) { this.state = etat; this.onstatechange?.(); }
    async resume() { this.passer("running"); }
    async suspend() { this.passer("suspended"); }
    #piece = () => new Proxy({}, { get: (_, k) => (k === "gain" || k === "frequency" || k === "Q" ? { value: 0, setTargetAtTime() {}, linearRampToValueAtTime() {}, setValueAtTime() {}, exponentialRampToValueAtTime() {} } : () => {}), set: () => true });
    createGain = this.#piece; createOscillator = this.#piece; createBiquadFilter = this.#piece; createBufferSource = this.#piece;
    createBuffer = () => ({ getChannelData: () => new Float32Array(4) });
  }

  it("le bouton suit la musique elle-même : allumée sur une page, la page suivante la dit allumée, et un seul appui la coupe", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("window", { AudioContext: Son, setInterval: () => 1, clearInterval() {}, setTimeout: () => 1 });
    const { endormir, musique, musiqueAllumee, suivreLaMusique } = await import("@/components/studio/ciel/son");
    const dits: boolean[] = [], quitter = suivreLaMusique(() => dits.push(musiqueAllumee()));
    expect(musiqueAllumee()).toBe(false);
    expect(await musique(true)).toBe(true);
    expect(musiqueAllumee()).toBe(true);
    expect(dits.at(-1)).toBe(true);
    // Le navigateur la coupe de lui-même (un appel) : le bouton le dit, et l'appui suivant la remet.
    Son.dernier.passer("interrupted");
    expect(dits.at(-1)).toBe(false);
    await musique(true);
    expect(dits.at(-1)).toBe(true);
    await endormir();
    expect(musiqueAllumee()).toBe(false);
    expect(dits.at(-1)).toBe(false);
    quitter();
    vi.useRealTimers();
  });

  it("elle continue d'un ciel à l'autre, et se tait sur un onglet où aucun bouton ne pourrait la couper", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("window", { AudioContext: Son, setInterval: () => 1, clearInterval() {}, setTimeout: () => 1 });
    const { musique, musiqueAllumee, suivreLaMusique } = await import("@/components/studio/ciel/son");
    const accueil = suivreLaMusique(() => {});
    await musique(true);
    accueil();
    await vi.advanceTimersByTimeAsync(1500);
    const projet = suivreLaMusique(() => {});
    await vi.advanceTimersByTimeAsync(10_000);
    expect(musiqueAllumee()).toBe(true);
    projet();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(musiqueAllumee()).toBe(false);
    vi.useRealTimers();
  });

  it("aucun écran ne garde sa propre idée du son", () => {
    for (const f of ["ciel-outils", "ciel-accueil"]) { const s = lire(`src/components/studio/ciel/${f}.tsx`); expect(s, f).toContain("useMusique()"); expect(s, f).not.toMatch(/setSon|onSon/); }
    expect(lire("src/components/studio/project-constellation.tsx")).not.toMatch(/setSon|onSon/);
  });
});

describe("le moteur du ciel", () => {
  /** Un écran d'ordinateur sans navigateur : une vraie toile, et des images qu'on fait passer soi-même. */
  function ecran(reduit = false) {
    let suite: ((ms: number) => void) | null = null, ms = 0;
    const toile = () => { const c: any = createCanvas(300, 150); return c; }, cv = toile();
    Object.assign(cv, { addEventListener() {}, removeEventListener() {}, setPointerCapture() {} });
    vi.stubGlobal("document", { createElement: toile, addEventListener() {}, removeEventListener() {}, hidden: false });
    vi.stubGlobal("window", { devicePixelRatio: 1, setTimeout: () => 1, clearTimeout() {}, addEventListener() {}, removeEventListener() {} });
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: reduit && q.includes("reduced-motion") }));
    vi.stubGlobal("requestAnimationFrame", (f: (ms: number) => void) => { suite = f; return 1; });
    vi.stubGlobal("cancelAnimationFrame", () => { suite = null; });
    vi.stubGlobal("performance", { now: () => ms });
    for (const n of ["ResizeObserver", "IntersectionObserver"]) vi.stubGlobal(n, class { observe() {} disconnect() {} });
    const racine: any = { dataset: { mise: "projet" }, querySelector: (s: string) => (s === "canvas" ? cv : null), querySelectorAll: () => [], closest: () => null, getBoundingClientRect: () => ({ left: 0, top: 0, width: 900, height: 600 }), toggleAttribute() {}, setAttribute() {}, addEventListener() {}, removeEventListener() {} };
    return { racine, passer: (n: number) => { for (let i = 0; i < n; i++) { ms += 16; const f = suite!; suite = null; f(ms); } } };
  }
  const donnees = { astres: [{ id: "p", type: "moi" as const, x: 0, y: 0, couleurs: null, forme: formeDe("p"), etats: [] }], sina: null };

  it("suspendre puis relancer les animations ne remet pas la vue au départ", async () => {
    const { monterCiel } = await import("@/components/studio/ciel/moteur");
    const e = ecran(), c = monterCiel(e.racine, donnees, { leger: true }), depart = c.ecran({ x: 100, y: 50 });
    e.passer(3); c.zoom(1.35); c.tourner(Math.PI / 8); e.passer(300);
    const vue = c.ecran({ x: 100, y: 50 });
    expect(Math.hypot(vue.x - depart.x, vue.y - depart.y)).toBeGreaterThan(20);
    c.calmer(true); e.passer(60);
    expect(c.ecran({ x: 100, y: 50 }).x).toBeCloseTo(vue.x, 1);
    c.calmer(false); e.passer(4);
    expect(c.ecran({ x: 100, y: 50 }).y).toBeCloseTo(vue.y, 1);
    c.detruire();
    // La page ne remonte donc plus le ciel : ni en suspendant, ni en agrandissant la constellation.
    const s = lire("src/components/studio/ciel/ciel-du-projet.tsx");
    expect(s).toMatch(/c\.detruire\(\); moteur\.current = null; \};\n  \}, \[\]\);/);
    expect(s).toContain("calmer(p.paused ?? undefined)");
  });

  it("un appareil réglé sur « moins de mouvements » reste au calme ; ailleurs, le bouton suspend et relance vraiment", async () => {
    const { monterCiel } = await import("@/components/studio/ciel/moteur");
    // Les étoiles respirent quand le ciel est animé : leur place change d'une image à l'autre.
    const bouge = (c: ReturnType<typeof monterCiel>, e: ReturnType<typeof ecran>) => { e.passer(4); const a = c.point("p", 0)!; e.passer(40); const b = c.point("p", 0)!; return Math.hypot(a.x - b.x, a.y - b.y) > 0.01; };
    const calme = ecran(true), c1 = monterCiel(calme.racine, donnees, { leger: true });
    expect(bouge(c1, calme)).toBe(false);
    c1.calmer(undefined);
    expect(bouge(c1, calme)).toBe(false);
    c1.detruire();
    const e = ecran(), c = monterCiel(e.racine, donnees, { leger: true });
    expect(bouge(c, e)).toBe(true);
    c.calmer(true);
    expect(bouge(c, e)).toBe(false);
    c.calmer(false);
    expect(bouge(c, e)).toBe(true);
    c.detruire();
  });

  it("« Suspendre les animations » se retrouve à la visite d'après, sans jamais passer devant le réglage de l'appareil", () => {
    const s = lire("src/components/studio/project-constellation.tsx");
    expect(s).toContain("localStorage.getItem(CLE_CALME)");
    expect(s).toContain("localStorage.setItem(CLE_CALME");
    expect(s).toContain('pause(garde === "1" || matchMedia("(prefers-reduced-motion: reduce)").matches)');
  });

  it("le planétarium va d'une constellation à l'autre : une relecture du ciel ne le renvoie plus à « Nouveau projet »", () => {
    const s = lire("src/components/studio/ciel/ciel-accueil.tsx"), visite = s.slice(s.indexOf("if (!planetarium) { setLegende(null)"), s.indexOf("const lancerPlanetarium"));
    expect(visite).toContain("etapesDuMoment.current");
    expect(visite).toMatch(/\}, \[planetarium\]\);/);
  });
});

describe("les réglages du ciel", () => {
  it("« Fêter ma première vente » est un réglage du projet : il se retrouve partout, et se défait", async () => {
    const u = await account(), pid = project(u) as string;
    personne = u;
    expect(vieDuProjet(pid)!.feteVente).toBeNull();
    for (const oui of [true, false]) {
      expect((await envoyer(pid, { settings: { feteVente: oui } })).status).toBe(200);
      expect(vieDuProjet(pid)!.feteVente).toBe(oui);
    }
    const s = lire("src/components/studio/project-constellation.tsx");
    expect(s).toContain("settings: { feteVente: oui }");
    expect(s).toContain("fete ?? vie?.feteVente ?? ancienneFete");
  });

  it("« Ouvert aux visites » est relu avec le reste, juste après le geste", async () => {
    const u = await account(), pid = project(u) as string;
    expect(projetEtLesAutres(u, pid)!.ouvert).toBe(false);
    ouvrirAuxVisites(u.id, pid, true);
    expect(projetEtLesAutres(u, pid)!.ouvert).toBe(true);
    ouvrirAuxVisites(u.id, pid, false);
    expect(projetEtLesAutres(u, pid)!.ouvert).toBe(false);
    expect(lire("src/components/studio/ciel/ciel-et-les-autres.tsx")).toContain("data?.ouvert ?? ouvertAuDepart");
  });

  it("une entreprise de services n'a pas d'étoile de produit : elle menait à un écran vide", async () => {
    const u = await account(), pid = project(u) as string;
    createProduct(pid, { title: "Bougie" });
    expect(vieDuProjet(pid)!.produits.map((x) => x.nom)).toEqual(["Bougie"]);
    run("UPDATE projects SET business_type='services' WHERE id=?", pid);
    expect(vieDuProjet(pid)!).toMatchObject({ produits: [], produitsTotal: 0 });
  });
});

describe("la constellation et le tableau de bord", () => {
  beforeEach(() => vi.stubGlobal("HTMLDetailsElement", class { open = false; constructor(public parentElement: unknown = null) {} }));

  it("un lien vers une étape ouvre ce qui la cache", async () => {
    const { deplier, voirEtape } = await import("@/components/studio/constellation-navigation");
    const repli = new (HTMLDetailsElement as any)({ parentElement: null }), etape = { parentElement: { parentElement: repli }, focus() {}, scrollIntoView() {} };
    vi.stubGlobal("document", { getElementById: (x: string) => (x === "sina-phase-5" ? etape : null) });
    vi.stubGlobal("requestAnimationFrame", (f: () => void) => f());
    voirEtape({ button: 0, currentTarget: { hash: "#sina-phase-5" }, preventDefault() {} } as any);
    expect(repli.open).toBe(true);
    const fiche = new (HTMLDetailsElement as any)(null);
    deplier(fiche);
    expect(fiche.open).toBe(true);
    expect(() => deplier(null)).not.toThrow();
    expect(lire("src/components/studio/company-memory.tsx")).toContain('deplier(document.querySelector("[data-dashboard-fiche]"))');
    // Sans fiche (un projet monté sans SINA), le lien « Relire et corriger ma fiche » ne se montre pas : il ne menait à rien.
    const { lignesDeSaFiche } = await import("@/components/studio/constellation-state");
    expect(lignesDeSaFiche({ fiche: [], notes: [], savoir: null })).toBe(0);
    expect(lignesDeSaFiche({ fiche: [{}, {}], notes: [{}], savoir: null } as any)).toBe(3);
    expect(lignesDeSaFiche({ fiche: [{}], notes: [{}], savoir: { notes: [{}, {}], choix: ["a"], mots: [], faits: undefined } } as any)).toBe(4);
  });

  it("agrandie, la constellation se dit ouverte par-dessus : SINA, posée derrière, ne prend plus la touche Échap pour elle", () => {
    const s = lire("src/components/studio/project-constellation.tsx");
    expect(s).toContain('role={expanded ? "dialog" : undefined}');
    expect(s).toContain("aria-modal={expanded || undefined}");
  });

  it("la mémoire de l'entreprise reste ouverte quand SINA change d'étoile, et ses boutons attendent le nouvel état", () => {
    expect(lire("src/components/studio/project-constellation.tsx")).toContain("<CompanyPanel phase={selected.step.n} choisie={picked} data={data} />");
    const s = lire("src/components/studio/company-memory.tsx");
    expect(s).toContain("setPicked((lue) => lue && rubriqueDe(choisie))");
    expect(s).toContain("relire(() => router.refresh())");
  });

  it("« Corriger » part du texte d'aujourd'hui, se referme avec le nouveau, et un refus se lit toujours", () => {
    const s = lire("src/components/studio/project-dashboard.tsx"), ligne = s.slice(s.indexOf("function Line("), s.indexOf("function Brand("));
    expect(ligne).toContain('const corriger = () => { setText(edit?.value ?? "");');
    expect(ligne).toContain("onClick={corriger}");
    expect(ligne).toContain("relire(() => { router.refresh(); setEditing(false); })");
    // Écrite après les deux états de la ligne : « Effacer » et « Ne pas le montrer » échouaient sans un mot.
    expect(ligne.indexOf("{err && ")).toBeGreaterThan(ligne.indexOf("Ne pas le montrer"));
  });

  it("les textes pour Google ne se perdent pas d'un clic à côté : ils s'écrivent dans la fenêtre commune, qui prévient avant de jeter un texte", () => {
    expect(lire("src/components/studio/relecture-du-site.tsx")).toContain("<Modal open onClose={fermer} wide");
    expect(lire("src/components/ui.tsx")).toContain("e.target === e.currentTarget && quitter.current()");
  });

  it("un bouton pas encore prêt dit pourquoi, et une image qui ne peut pas se faire aussi", () => {
    const s = lire("src/components/studio/ciel/ciel-outils.tsx");
    expect(s).toContain('onClick={p.peutRejouer ? p.onRejouer : () => toast("info", pasEncore)}');
    expect(s).toMatch(/try \{ telecharger\(await enImage\(dessiner\(\)\)[\s\S]{0,120}catch \{ toast\("bad"/);
    expect(lire("src/components/studio/ciel/ciel-et-les-autres.tsx")).toContain("{error && !data && ");
  });
});
