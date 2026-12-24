/**
 * « SINA À CÔTÉ » ET « GRAND ÉCRAN » SE VOIENT TOUT DE SUITE, PARTOUT (24 décembre 2026 : « Il y a un gros bug sur SINA à côté, SINA grand écran »). Le vrai cadre du
 * Studio vit ici à cinq largeurs, sans navigateur : chaque bouton est pressé, puis on regarde ce que le client voit. Avant : entre 1024 et 1279 px, « SINA à côté »
 * n'ouvrait rien ; refermée à la croix, le bouton restait enfoncé et ne la rouvrait plus ; au téléphone, « à côté » ne voulait rien dire.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const etat = vi.hoisted(() => ({ data: null as unknown, path: "/studio/p1/gestion" }));
vi.mock("next/navigation", () => ({ usePathname: () => etat.path, useSearchParams: () => new URLSearchParams(), useParams: () => ({ id: "p1" }), useRouter: () => ({ push() {}, refresh() {}, replace() {} }) }));
vi.mock("@/components/studio/project-context", () => ({ useProject: () => ({ id: "p1", data: etat.data, reload() {} }), useOptionalProject: () => ({ id: "p1", data: etat.data, reload() {} }) }));
vi.mock("@/components/billing-client", () => ({ useBilling: () => ({ billing: null }), AiUsageBar: () => null, PlanLink: () => null, QuotaBanner: () => null }));
vi.mock("@/components/studio/syna-thread", async () => { const { createElement: h } = await import("react"); return { SynaThread: () => h("div", { "data-fil": "" }, h("textarea", { "aria-label": "Écris à SINA" })) }; });
vi.mock("@/components/studio/corriger-partout", () => ({ CorrigerPartout: () => null }));
import { afficher, cliquer, oublierLAppareil, pause, toutFermer } from "./ecran-sans-navigateur";
import { createElement as h } from "react";
import { SynaStudioShell } from "@/components/studio/syna-shell";
import { AgentUiProvider } from "@/components/studio/agent-ui-context";
import { convoMax } from "@/lib/syna-ui/preferences";
import { vus } from "@/components/apparence";
import fs from "node:fs";

etat.data = {
  project: { id: "p1", name: "Projet", status: "draft", platform: "shopify", storeUrl: null, createdAt: 1, updatedAt: 1, sectorLabel: "Essai", business: "products" }, business: "products", product: { questions: [] }, services: {},
  brand: { name: "SILLON" }, strategy: null, settings: {}, pipeline: null, active: [], counts: {}, posts: { review: 0 }, theme: null, logoUrl: null, coverUrl: null, cutoutUrl: null, ai: { llm: false, image: false, video: false }, credits: { usedPct: 0, alert: false, paused: false },
};
/** Un écran de cette largeur ; « doigt » : une tablette. */
const ecran = (largeur: number, doigt = false) => Object.assign(globalThis, {
  innerWidth: largeur, scrollY: 0, scrollBy() {},
  matchMedia: (q: string) => ({ matches: /pointer: coarse/.test(q) ? doigt : /min-width/.test(q) ? largeur >= Number(/(\d+)px/.exec(q)?.[1]) : false, addEventListener() {}, removeEventListener() {} }),
});
type Prefs = Record<string, unknown>;
/** Le serveur des réglages : il garde ce qu'on lui envoie, comme le vrai. */
let compte: Prefs = {};
beforeEach(() => {
  oublierLAppareil(); vus.account = null; vus.projets.clear(); etat.path = "/studio/p1/gestion"; compte = {};
  vi.stubGlobal("BroadcastChannel", class { postMessage() {} close() {} });
  vi.stubGlobal("fetch", async (u: string, o?: { method?: string; body?: string }) => {
    if (String(u).includes("/ui-prefs")) { if (o?.method === "PUT") { const b = JSON.parse(o.body!) as { prefs: Prefs; fusion?: boolean }; compte = b.fusion ? { ...compte, ...b.prefs } : b.prefs; } return Response.json({ account: compte, project: null, updatedAt: 1 }); }
    return Response.json({ user: { role: "user", email: "x@example.invalid" } });
  });
});
/** Referme tout, laisse le curseur être rendu, puis repart sans curseur nulle part. */
const refermer = async () => { await toutFermer(); await pause(10); (document.activeElement as HTMLElement | null)?.blur(); };
afterEach(async () => { await refermer(); vi.unstubAllGlobals(); });

const ouvrir = async (largeur: number, prefs: Prefs = {}, plus: { building?: boolean; doigt?: boolean } = {}) => {
  ecran(largeur, plus.doigt); compte = prefs;
  const e = await afficher(h(AgentUiProvider, { enabled: true, children: h(SynaStudioShell, { projectId: "p1", building: plus.building, initialPrefs: { account: prefs, project: null, updatedAt: 1 }, children: h("p", null, "Mon travail") }) }));
  await pause(20);
  /** Ce que le client a sous les yeux. */
  const vu = () => {
    const p = e.un('aside[id="syna-panel"]'), visible = !!p && !p.hasAttribute("hidden"), col = String(e.un("div[data-studio-workspace]").getAttribute("class"));
    return { sina: !visible ? "fermée" : p.getAttribute("role") === "complementary" ? "à côté" : "par-dessus", menu: col.includes("[72px") ? "icônes" : "entier", barre: !!e.un("input[data-syna-command]"), enfonces: e.tous("button[aria-pressed=\"true\"]").map((b) => b.getAttribute("aria-label")).filter((x) => /SINA à côté|Grand écran/.test(String(x))) };
  };
  return { ...e, vu };
};

describe("sur un ordinateur, chaque choix se voit dès qu'on le presse", () => {
  it.each([[1440, "entier"], [1280, "entier"], [1279, "icônes"], [1100, "icônes"], [1024, "icônes"]])("à %i px : SINA à côté, puis Grand écran, puis SINA à côté", async (largeur, menu) => {
    const e = await ouvrir(largeur);
    expect(e.vu()).toEqual({ sina: "à côté", menu, barre: false, enfonces: ["SINA à côté"] });
    await cliquer(e.bouton("Grand écran"));
    expect(e.vu()).toEqual({ sina: "fermée", menu: "icônes", barre: true, enfonces: ["Grand écran"] });
    expect(compte.mode).toBe("plein");
    await cliquer(e.bouton("SINA à côté"));
    expect(e.vu()).toEqual({ sina: "à côté", menu, barre: false, enfonces: ["SINA à côté"] });
    expect(compte.mode).toBe("encre");
  });
  it.each([1440, 1100])("à %i px : refermée à la croix, le menu revient entier et « SINA à côté » la rouvre", async (largeur) => {
    const e = await ouvrir(largeur);
    await cliquer(e.bouton("Replier SINA"));
    expect(e.vu()).toEqual({ sina: "fermée", menu: "entier", barre: false, enfonces: [] });
    await cliquer(e.bouton("SINA à côté"));
    expect(e.vu().sina).toBe("à côté");
  });
  it.each([1440, 1100])("à %i px : repliée à l'arrivée, elle s'ouvre quand il le demande ; « Grand écran » la range toujours", async (largeur) => {
    const e = await ouvrir(largeur, { panel: "collapsed" });
    expect(e.vu()).toEqual({ sina: "fermée", menu: "entier", barre: false, enfonces: [] });
    await cliquer(e.bouton("SINA à côté")); expect(e.vu().sina).toBe("à côté");
    await cliquer(e.bouton("Grand écran")); expect(e.vu()).toMatchObject({ sina: "fermée", barre: true });
  });
  it.each([1440, 1100])("à %i px : la page rouverte montre le choix gardé", async (largeur) => {
    const e = await ouvrir(largeur, { mode: "plein" });
    expect(e.vu()).toEqual({ sina: "fermée", menu: "icônes", barre: true, enfonces: ["Grand écran"] });
  });
  it("aucun bouton sans effet : le menu tenu en icônes n'offre pas de se déplier, et le raccourci ne change rien en cachette", async () => {
    const e = await ouvrir(1100);
    expect(e.aLeBouton(/Déplier le menu|Replier le menu/)).toBe(false);
    dispatchEvent({ type: "keydown", key: "[", code: "BracketLeft", target: null, preventDefault() {} } as unknown as Event); await pause(5);
    await cliquer(e.bouton("Replier SINA"));
    expect(e.vu().menu).toBe("entier");
    expect(e.aLeBouton("Replier le menu")).toBe(true);
  });
  it("le raccourci du clavier fait la même chose que les boutons", async () => {
    const e = await ouvrir(1100), touches = async () => { dispatchEvent({ type: "keydown", key: "M", code: "KeyM", ctrlKey: true, shiftKey: true, target: null, preventDefault() {} } as unknown as Event); await pause(10); };
    await touches(); expect(e.vu()).toMatchObject({ sina: "fermée", barre: true });
    await touches(); expect(e.vu()).toMatchObject({ sina: "à côté", barre: false });
  });
  it("à la souris, le curseur attend dans la conversation ; sur une tablette, le clavier de l'écran ne s'ouvre pas tout seul", async () => {
    await ouvrir(1100); expect(document.activeElement?.nodeName).toBe("TEXTAREA");
    await refermer();
    await ouvrir(1100, {}, { doigt: true }); expect(document.activeElement?.nodeName).not.toBe("TEXTAREA");
  });
});

describe("la création en cours garde sa disposition", () => {
  it.each([1440, 1100])("à %i px, sur le tableau de bord : SINA en grand, menu entier ; ailleurs, elle reste à côté", async (largeur) => {
    etat.path = "/studio/p1/pilote";
    const e = await ouvrir(largeur, {}, { building: true });
    expect(e.vu()).toMatchObject({ sina: "à côté", menu: "entier", barre: false });
  });
});

describe("au téléphone et sur une tablette debout", () => {
  it.each([390, 820])("à %i px : le travail d'abord ; les deux choix portent le nom de ce qu'on y voit, et rien de ce qui n'y sert pas", async (largeur) => {
    const e = await ouvrir(largeur);
    expect(e.vu()).toMatchObject({ sina: "fermée", barre: false });
    await cliquer(e.bouton("Personnaliser l'interface"));
    const panneau = e.un('div[id="ss-customize"]').textContent;
    for (const m of ["En bas de l'écran", "Quatre boutons", "La barre de SINA", "Apparence", "Bleu d'accent", "Densité", "Taille du texte"]) expect(panneau).toContain(m);
    for (const m of ["à côté", "Grand écran", "Raccourci", "Largeur de la conversation", "Ouverte à l'arrivée"]) expect(panneau).not.toContain(m);
    await cliquer(e.bouton(/^La barre de SINA/));
    expect(e.vu()).toMatchObject({ sina: "fermée", barre: true }); expect(compte.mode).toBe("plein");
    await cliquer(e.bouton(/^Quatre boutons/));
    expect(e.vu()).toMatchObject({ sina: "fermée", barre: false }); expect(compte.mode).toBe("encre");
  });
});

describe("« Personnaliser », sur un ordinateur", () => {
  it("les deux choix agissent derrière le panneau, même quand le mode était déjà le sien ; « Réglages par défaut » la rouvre", async () => {
    const e = await ouvrir(1100);
    await cliquer(e.bouton("Replier SINA"));
    await cliquer(e.bouton("Personnaliser l'interface"));
    await cliquer(e.tous('div[id="ss-customize"] button[data-mode="encre"]')[0]); expect(e.vu().sina).toBe("à côté");
    await cliquer(e.tous('div[id="ss-customize"] button[data-mode="plein"]')[0]); expect(e.vu()).toMatchObject({ sina: "fermée", barre: true });
    await cliquer(e.bouton("Réglages par défaut")); expect(e.vu()).toMatchObject({ sina: "à côté", barre: false });
  });
  it("la largeur proposée est celle que cet écran peut montrer : chaque cran se voit", async () => {
    const e = await ouvrir(1100, { convoWidth: 560 });
    await cliquer(e.bouton("Personnaliser l'interface"));
    const curseur = e.un('div[id="ss-customize"] input[type="range"]');
    expect([curseur.getAttribute("max"), String(curseur.value)]).toEqual(["440", "440"]);
  });
});

describe("la règle de place", () => {
  it("le travail garde au moins 588 px, et la feuille de style suit la même règle", () => {
    for (let l = 1024; l < 1280; l++) { const c = convoMax(l); expect(c).toBeGreaterThanOrEqual(360); expect(l - 72 - c, String(l)).toBeGreaterThanOrEqual(588); }
    expect([convoMax(1280), convoMax(1920)]).toEqual([560, 560]);
    const css = fs.readFileSync("src/components/studio/syna-shell.css", "utf8");
    expect(css).toMatch(/\(min-width: 1024px\) and \(max-width: 1279px\) \{[^}]*\.ss-panel\.is-docked \{ width: clamp\(360px, var\(--sy-convo-w\), max\(360px, calc\(100vw - 660px\)\)\); \}/);
  });
});
