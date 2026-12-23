/**
 * UN LIEN MARCHE MÊME QUAND ON EST DÉJÀ SUR L'ONGLET (23 décembre 2026). « Dans une publication », cliqué depuis les Publications, ne faisait
 * rien ; « Relire et émettre », cliqué depuis la Gestion, non plus : l'adresse n'était lue qu'en ouvrant l'écran.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("un lien suivi sans quitter l'onglet", () => {
  it("chaque écran que des liens ouvrent sur un point précis relit l'adresse à chaque lien, jamais une seule fois", () => {
    const dossier = path.join(process.cwd(), "src/components/studio"), ecran = (f: string) => fs.readFileSync(path.join(dossier, `${f}.tsx`), "utf8");
    // Les clés posées par les liens du Studio, et l'écran qui les ouvre.
    const cles = { "social-studio": ["ouvrir", "post", "photo"], "tab-gestion": ["vue", "document"], "tab-catalogue": ["produit"], "ad-campaigns": ["campaignId"], "custom-theme-boutique": ["poser"] };
    for (const [f, k] of Object.entries(cles)) { const s = ecran(f); expect(s, f).toContain("useAdresse("); for (const x of k) { expect(s, `${f} ${x}`).toContain(`get("${x}")`); expect(s, `${f} ${x}`).not.toMatch(new RegExp(`URLSearchParams\\(window\\.location\\.search\\)[^\\n]{0,60}${x}`)); } }
  });

  it("ce qui a été ouvert est effacé de l'adresse, le reste est gardé : le même lien marche encore la fois d'après", () => {
    const s = fs.readFileSync(path.join(process.cwd(), "src/components/studio/adresse.ts"), "utf8");
    expect(s).toMatch(/useSearchParams\(\)/);
    expect(s).toMatch(/for \(const k of servies\) u\.searchParams\.delete\(k\)/);
    expect(s).toMatch(/history\.replaceState\(null, "", `\$\{u\.pathname\}\$\{u\.search\}\$\{u\.hash\}`\)/);
    expect(s).toMatch(/\[cle, quand\]/);
  });
});
