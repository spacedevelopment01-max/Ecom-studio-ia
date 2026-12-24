/**
 * « BLEU D'ACCENT » VAUT POUR TOUT LE STUDIO (24 décembre 2026, le propriétaire : « aucun réglage dans les paramètres n'est faisable dans le studio d'affichage »). Seuls le
 * menu et la conversation changeaient de bleu : au téléphone, un réglage choisi ne changeait que 0,15 % de l'écran. Aucun réseau, aucune IA.
 */
import fs from "node:fs";
import vm from "node:vm";
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useParams: () => ({}) }));
import { poserLeBleu } from "@/components/apparence";
import { contrastRatio, SYNA_ACCENTS, SYNA_ACCENT_SETS } from "@/lib/syna-ui/tokens";

const lire = (f: string) => fs.readFileSync(f, "utf8"), memoire = new Map<string, string>(), page = { documentElement: { dataset: {} as Record<string, string> } };
beforeEach(() => {
  memoire.clear(); page.documentElement.dataset = {};
  vi.stubGlobal("document", page); vi.stubGlobal("localStorage", { getItem: (k: string) => memoire.get(k) ?? null, setItem: (k: string, v: string) => void memoire.set(k, v), removeItem: (k: string) => void memoire.delete(k) });
});
/** Le premier dessin d'une page, avec ce que l'appareil a retenu. */
const premierDessin = (chemin: string) => {
  const r = { classList: { add: () => {} }, dataset: {} as Record<string, string> };
  vm.runInNewContext(/const themeScript = `([\s\S]*?)`;/.exec(lire("src/app/layout.tsx"))![1], { document: { documentElement: r }, localStorage: { getItem: (k: string) => memoire.get(k) ?? null }, location: { pathname: chemin } });
  return r.dataset;
};

describe("le bleu choisi se voit partout, et se retrouve au premier dessin", () => {
  it("choisi pour le compte : tout le Studio, jamais l'accueil public ; le bleu d'encre rend les bleus du Studio", () => {
    poserLeBleu("prusse", { id: "p1", choix: undefined });
    expect(page.documentElement.dataset.bleu).toBe("prusse");
    expect(["/studio", "/studio/compte", "/studio/p1/images", "/studio/p2"].map((c) => premierDessin(c).bleu)).toEqual(["prusse", "prusse", "prusse", "prusse"]);
    expect(["/", "/connexion", "/themes"].map((c) => premierDessin(c).bleu)).toEqual([undefined, undefined, undefined]);
    poserLeBleu("encre"); expect(page.documentElement.dataset.bleu).toBeUndefined(); expect(premierDessin("/studio").bleu).toBeUndefined();
    poserLeBleu("cobalt"); poserLeBleu(null); expect(page.documentElement.dataset.bleu).toBeUndefined(); expect(premierDessin("/studio").bleu).toBeUndefined();
  });
  it("« ce projet seulement » reste dans son projet ; les autres réglages du premier dessin n'ont pas bougé", () => {
    poserLeBleu("cobalt", { id: "p1", choix: "encre" });
    expect(page.documentElement.dataset.bleu).toBeUndefined(); expect([premierDessin("/studio/p1").bleu, premierDessin("/studio/p2").bleu]).toEqual([undefined, "cobalt"]);
    memoire.set("ecs-theme", "dark"); memoire.set("ecs-theme:p1", "light"); memoire.set("ecs-texte", "large");
    expect([premierDessin("/studio/p1"), premierDessin("/studio/p2"), premierDessin("/")]).toEqual([{ theme: "light", texte: "large" }, { theme: "dark", texte: "large", bleu: "cobalt" }, { theme: "dark" }]);
  });
  it("posé par le cadre du Studio et par chaque projet ; quitter le Studio le retire", () => {
    expect(lire("src/app/studio/layout.tsx")).toContain("bleu={accent}");
    expect(lire("src/components/studio/syna-prefs.tsx")).toContain("poserLeBleu(bleuDuCompte, { id: projectId, choix: bleuDuProjet });");
    expect(lire("src/components/apparence.ts")).toContain("delete r.dataset.texte; delete r.dataset.bleu;");
  });
});

describe("chaque bleu se lit aussi bien que celui du Studio", () => {
  const css = lire("src/app/globals.css");
  /** Les couleurs posées par une règle, d'après son sélecteur écrit tel quel. */
  const regle = (selecteur: string): Record<string, string> => { const i = css.indexOf(`${selecteur} {`); expect(i, selecteur).toBeGreaterThan(-1); return Object.fromEntries([...css.slice(i, css.indexOf("}", i)).matchAll(/--([\w-]+): (#[0-9A-F]{6})/gi)].map((m) => [m[1], m[2]])); };
  const clair = regle(":root"), sombre = { ...clair, ...regle(':root[data-theme="dark"]') };
  it.each(["cobalt", "prusse"])("%s : le texte sur un bouton, un lien sur chaque fond, un mot sur une pastille", (bleu) => {
    const c = { ...clair, ...regle(`:root[data-bleu="${bleu}"]`) }, s = { ...sombre, ...regle(`:root[data-bleu="${bleu}"][data-theme="dark"]`) };
    for (const [nom, base, choisi] of [["clair", clair, c], ["sombre", sombre, s]] as const) {
      expect(choisi.signal, nom).not.toBe(base.signal);
      for (const fond of ["signal-ink", "paper", "paper-2", "card", "signal-soft"]) expect(contrastRatio(choisi.signal, choisi[fond]), `${nom}, ${fond}`).toBeGreaterThanOrEqual(contrastRatio(base.signal, base[fond]) - 0.06);
    }
    // Le même bleu que le cadre, en clair ; le sombre de l'appareil et le sombre choisi sont les mêmes.
    expect(c.signal).toBe(SYNA_ACCENT_SETS[bleu as "cobalt"].light.accent);
    expect(regle(`:root[data-bleu="${bleu}"]:not([data-theme="light"])`)).toEqual(regle(`:root[data-bleu="${bleu}"][data-theme="dark"]`));
  });
  it("aucun bleu oublié, et le logo du Studio garde le sien", () => {
    expect([...SYNA_ACCENTS].sort()).toEqual(["cobalt", "encre", "prusse"]);
    expect(regle(":root[data-bleu]").marque).toBe(clair.signal); expect(regle(':root[data-bleu][data-theme="dark"]').marque).toBe(sombre.signal);
    expect(lire("src/components/ui.tsx")).toContain('fill="var(--marque, var(--signal))"');
  });
});
