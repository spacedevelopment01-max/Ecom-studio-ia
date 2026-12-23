/**
 * Recette #292 : la coquille Encre / Plein cadre autour du fil de SINA.
 * - Plein cadre sur tablette : la feuille SINA s'arrête au-dessus de la barre de commande (défaut trouvé par la recette).
 * - Une seule conversation : la coquille rend le fil de SINA (`SynaThread`), et lui seul.
 */
import { hauteurDuRang } from "@/components/fenetres";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const read = (p: string) => fs.readFileSync(path.join(root, p), "utf8");

describe("recette d'intégration #292", () => {
  it("Plein cadre, tablette : la feuille SINA laisse la place de la barre de commande", () => {
    const css = read("src/components/studio/syna-shell.css");
    const rule = css.match(/\.syna-ui\[data-syna-mode="plein"\] \.ss-panel\.is-overlay \{[^}]*\}/)?.[0] ?? "";
    expect(rule).toMatch(/bottom: calc\(96px \+ env\(safe-area-inset-bottom, 0px\)\)/);
    // Le téléphone garde sa propre règle (au-dessus de la zone de commande et du clavier virtuel).
    expect(css).toMatch(/@media \(max-width: 1023px\)[\s\S]*?\.ss-panel\.is-overlay \{ top: auto;[^}]*bottom: calc\(var\(--ss-kb, 0px\) \+ 72px/);
  });
  it("une seule conversation : le fil de SINA, sans repli sur l'ancienne conversation", () => {
    const shell = read("src/components/studio/syna-shell.tsx");
    expect(shell.match(/<SynaThread /g)?.length).toBe(1);
    expect(shell).not.toMatch(/ConversationPanel|conversation-panel/);
  });
});

describe("recette #301 : la coquille ne recouvre jamais les fenêtres natives du Studio", () => {
  it("barre du téléphone et feuilles Espaces / Suivi sous les modales natives (z 90), au-dessus de la conversation SINA (45)", () => {
    const css = read("src/components/studio/syna-shell.css");
    const z = (sel: string) => Number(css.match(new RegExp(sel.replace(/[.]/g, "\\.") + " \\{[^}]*?z-index: (\\d+)"))?.[1]);
    const ui = read("src/components/ui.tsx");
    // Depuis le 23 décembre 2026, la hauteur suit l'ordre d'ouverture (fenetres.ts) : la première est à 90, chaque suivante passe devant.
    expect(ui).toMatch(/style=\{\{ zIndex: hauteurDuRang\(rang\) \}\} className="fixed inset-0 flex items-end justify-center/);
    expect(hauteurDuRang(1)).toBe(90);
    expect(hauteurDuRang(2)).toBeGreaterThan(hauteurDuRang(1));
    for (const sel of [".syna-ui .ss-tabbar", ".syna-ui .ss-sheet-layer"]) {
      expect(z(sel)).toBeGreaterThan(45);
      expect(z(sel)).toBeLessThan(60);
    }
    expect(z(".syna-ui .ss-tabbar")).toBeGreaterThan(z(".syna-ui .ss-sheet-layer"));
  });
});

describe("recette #301 : l'aperçu du site n'est jamais recréé quand SINA s'ouvre ou se replie", () => {
  it("une seule iframe d'aperçu, dans une enveloppe stable ; seul son style dépend de l'agrandissement", () => {
    const tab = read("src/components/studio/tab-boutique.tsx");
    // Avant : deux branches (réduit / pleine largeur) → franchir le seuil, par ex. replier SINA en Plein cadre à 1440 px,
    // recréait l'iframe (page blanche, rechargement, défilement perdu ; recette composition-ui 2 échecs sur 2).
    expect(tab.match(/<iframe ref=\{iframe\}/g)?.length).toBe(1);
    expect(tab).toMatch(/<div data-preview-frame className=\{desktopScale < 1 \? [^}]+ : "contents"\}/);
    expect(tab).not.toMatch(/desktopScale < 1 \? \(\s*<div/);
    // Changer de format recharge volontairement la page à la bonne largeur (désignation initialisée pour ce format) :
    // sans cela, une page chargée en largeur téléphone puis agrandie ne répondait plus à « Désigner » (CI #299, B1).
    // `maj` : la fiche de l'entreprise ou une retouche enregistrée vient de changer, l'aperçu le montre tout de suite ; jamais l'ouverture de SINA.
    expect(tab).toContain('const cleApercu = `${versionId ?? ""}:${device}:${maj}`');
    expect(tab).toContain("<iframe ref={iframe} key={cleApercu}");
  });
});
