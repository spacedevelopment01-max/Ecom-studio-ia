/**
 * UN ONGLET SUIT SA PROPRE PLACE, PAS CELLE DE L'ÉCRAN (23 décembre 2026). SINA à côté sur un ordinateur de 1280 px ne laisse que 590 px à l'onglet : les
 * mises en page réglées sur l'écran s'y croyaient au large. Le texte du blog tombait mot par mot, les boutons « Copier » étaient coupés, deux colonnes de
 * marges se serraient. Et une fenêtre ouverte depuis un onglet qui se mesure restait enfermée dedans sur les iPhone d'avant avril 2025.
 */
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { caseDeCouleur, grilleDesCouleurs } from "@/components/studio/tab-marque";

const lu = (f: string) => fs.readFileSync(`src/components/${f}`, "utf8");
const DE_L_ECRAN = /(?<![@\w-])(?:md|lg|xl|2xl):(?:grid-cols|columns|flex-row|col-span)[^\s"'`]*/g;

describe("Chaque onglet à sa place", () => {
  it("les onglets de contenu règlent leurs colonnes sur leur propre largeur", () => {
    const gestion = fs.readdirSync("src/components/studio/gestion").map((f) => `studio/gestion/${f}`);
    for (const f of [...gestion, "studio/tab-gestion.tsx", "studio/tab-images.tsx", "studio/tab-produit.tsx", "studio/tab-activite.tsx", "studio/tab-atelier.tsx", "studio/tab-fichiers.tsx", "studio/tab-prompts.tsx"])
      expect([f, lu(f).match(DE_L_ECRAN) ?? []]).toEqual([f, []]);
    // La galerie de la marque garde sa ligne d'origine (tenue par une épreuve scellée) : la boîte qui l'entoure la resserre.
    expect(lu("studio/tab-marque.tsx").match(DE_L_ECRAN)).toEqual(["md:columns-3", "lg:columns-4"]);
    expect(lu("studio/tab-marque.tsx")).toContain("@max-2xl:[&>[data-brand-envrai-images]]:columns-3");
  });

  it("les couleurs de la marque remplissent toujours leur ligne : jamais une case vide", () => {
    for (let n = 2; n <= 6; n++) {
      const cases = Array.from({ length: n }, (_, i) => caseDeCouleur(i, n)), large = cases.reduce((s, c) => s + Number(c.match(/@md:col-span-(\d)/)![1]), 0);
      expect([n, large % 6]).toEqual([n, 0]);
      expect([n, cases.reduce((s, c) => s + (/(?<!:)col-span-2/.test(c) ? 2 : 1), 0) % 2]).toEqual([n, 0]);
      expect(grilleDesCouleurs(n)).toContain("@2xl:grid-flow-col");
    }
  });

  it("le texte du blog passe au-dessus de ses boutons quand la place manque", () => {
    expect(lu("studio/tab-blog.tsx")).toMatch(/<Card className="flex flex-wrap items-center justify-between gap-4 p-5">\s*<div className="flex min-w-0 flex-1 basis-80 items-start gap-3">/);
  });

  it("une fenêtre se pose dans la page, jamais dans l'onglet qui l'ouvre", () => {
    const ui = lu("ui.tsx");
    expect(ui).toMatch(/export function Modal[\s\S]*?<Portail>\s*<div style=\{\{ zIndex: hauteurDuRang\(rang\) \}\} className="fixed inset-0/);
    for (const f of ["studio/ad-editor/ad-editor.tsx", "studio/brand-boards.tsx", "studio/syna-thread.tsx", "studio/tab-fichiers.tsx"]) for (const m of lu(f).matchAll(/(.{0,60})<div (?:[a-zA-Z-]+=(?:"[^"]*"|\{[^}]*\}) )*className="fixed (?:inset-0|inset-x-4)/g)) expect([f, m[1]]).toEqual([f, expect.stringMatching(/<Portail>$/)]);
  });
});
