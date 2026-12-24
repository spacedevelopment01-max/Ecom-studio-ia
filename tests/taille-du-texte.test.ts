/**
 * « TAILLE DU TEXTE » VAUT POUR TOUT LE STUDIO (24 décembre 2026, le propriétaire : « aucun réglage dans les paramètres n'est faisable dans le studio d'affichage »). Elle
 * n'agrandissait que le menu et la conversation avec SINA : les onglets et les fenêtres restaient petits. Aucun réseau, aucune IA.
 */
import fs from "node:fs";
import vm from "node:vm";
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useParams: () => ({}) }));
import { poserLeTexte } from "@/components/apparence";

const lire = (f: string) => fs.readFileSync(f, "utf8"), memoire = new Map<string, string>(), page = { documentElement: { dataset: {} as Record<string, string> } };
beforeEach(() => {
  memoire.clear(); page.documentElement.dataset = {};
  vi.stubGlobal("document", page); vi.stubGlobal("localStorage", { getItem: (k: string) => memoire.get(k) ?? null, setItem: (k: string, v: string) => void memoire.set(k, v), removeItem: (k: string) => void memoire.delete(k) });
});
/** Le premier dessin d'une page, avec ce que l'appareil a retenu. */
const premierDessin = (chemin: string) => {
  const r = { classList: { add: () => {} }, dataset: {} as Record<string, string> };
  vm.runInNewContext(/const themeScript = `([\s\S]*?)`;/.exec(lire("src/app/layout.tsx"))![1], { document: { documentElement: r }, localStorage: { getItem: (k: string) => memoire.get(k) ?? null }, location: { pathname: chemin } });
  return r.dataset.texte;
};

describe("grande partout, retrouvée au premier dessin", () => {
  it("choisie pour le compte : tout le Studio, jamais l'accueil public", () => {
    poserLeTexte("large", { id: "p1", choix: undefined });
    expect(page.documentElement.dataset.texte).toBe("large");
    expect(["/studio", "/studio/compte", "/studio/p1/images", "/studio/p2"].map(premierDessin)).toEqual(["large", "large", "large", "large"]);
    expect(["/", "/connexion", "/themes"].map(premierDessin)).toEqual([undefined, undefined, undefined]);
    poserLeTexte("normal"); expect(page.documentElement.dataset.texte).toBeUndefined(); expect(premierDessin("/studio")).toBeUndefined();
  });
  it("« ce projet seulement » reste dans son projet, dans les deux sens", () => {
    poserLeTexte(undefined, { id: "p1", choix: "large" });
    expect(page.documentElement.dataset.texte).toBe("large"); expect([premierDessin("/studio/p1"), premierDessin("/studio/p2"), premierDessin("/studio")]).toEqual(["large", undefined, undefined]);
    poserLeTexte("large", { id: "p1", choix: "normal" });
    expect(page.documentElement.dataset.texte).toBeUndefined(); expect([premierDessin("/studio/p1"), premierDessin("/studio/p2")]).toEqual([undefined, "large"]);
    poserLeTexte("large"); expect(page.documentElement.dataset.texte).toBe("large"); // il quitte le projet
  });
  it("chaque petite taille écrite dans un écran du Studio grandit aussi", () => {
    const ecrans = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? ecrans(`${d}/${x.name}`) : x.name.endsWith(".tsx") ? [`${d}/${x.name}`] : [])), css = lire("src/app/globals.css"), vues = new Set<string>();
    for (const f of [...ecrans("src/components/studio"), "src/components/ui.tsx", "src/components/account.tsx"]) for (const [, n] of lire(f).matchAll(/(?<![\w:])text-\[([0-9.]+(?:px|rem))\]/g)) vues.add(n);
    const petites = [...vues].filter((n) => { const px = parseFloat(n) * (n.endsWith("rem") ? 16 : 1); return px >= 10 && px < 16; });
    expect(petites.length).toBeGreaterThan(5);
    for (const n of petites) expect(css, n).toContain(`html[data-texte="large"] .text-\\[${n.replace(".", "\\.")}\\]`);
    for (const v of ["xs", "sm", "base", "lg", "xl", "2xl"]) expect(css).toMatch(new RegExp(`html\\[data-texte="large"\\] \\{[^}]*--text-${v}: `));
  });
  it("posée par le cadre du Studio et par chaque projet ; quitter le Studio la retire", () => {
    expect(lire("src/app/studio/layout.tsx")).toContain("texte={textSize}");
    expect(lire("src/components/studio/syna-prefs.tsx")).toContain("poserLeTexte(texteDuCompte, { id: projectId, choix: texteDuProjet });");
    expect(lire("src/components/apparence.ts")).toContain("useEffect(() => () => { const r = document.documentElement; delete r.dataset.texte; delete r.dataset.bleu; }, []);");
  });
});
