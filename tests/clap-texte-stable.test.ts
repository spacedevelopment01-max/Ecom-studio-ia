// Clap 2.77 (fabrique-videos/kit) : le texte des vidéos tremblait (3 décembre 2026). Inter est chargée en deux fichiers par
// graisse (latin, et latin étendu) qui ont des signes en commun ; sans plage de signes, chaque fenêtre du rendu (4 à la fois)
// pouvait prendre ces signes dans un fichier différent selon l'ordre de chargement, et les lettres bougeaient d'une image à
// l'autre (mesuré : 3,2 de différence moyenne entre les deux ordres, 0 avec la plage).
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const film = fs.readFileSync(path.join(KIT, "moteur/src/Film.tsx"), "utf8");

describe("le texte ne tremble plus", () => {
  it("le latin étendu d'Inter ne sert qu'à ses propres signes", () => {
    const plage = film.match(/export const LATIN_ETENDU = '([^']+)'/)?.[1] || "";
    expect(plage).toBeTruthy();
    const dans = (c: number) => plage.split(",").some((p) => { const [a, b] = p.trim().replace(/U\+/g, "").split("-").map((x) => parseInt(x, 16)); return c >= a && c <= (b ?? a); });
    for (const ch of "AZaz éèàùçÉÀ0123456789?!.,'’«»-") expect(dans(ch.codePointAt(0)!)).toBe(false);
    for (const ch of "āłőŁĀ€") if (ch !== "€") expect(dans(ch.codePointAt(0)!)).toBe(true);
    expect(film).toContain("['Inter', `polices/Inter-ext-${w}.woff2`, w, LATIN_ETENDU]");
    expect(film).toContain("unicodeRange: plage");
  });
  it("les polices s'ajoutent toutes ensemble, dans l'ordre de la liste (jamais dans l'ordre où elles finissent de se charger)", () => {
    const bloc = film.slice(film.indexOf("export const chargerPolices"), film.indexOf("// une série"));
    expect(bloc).toContain(".then((L) => { L.forEach((ff) => { if (ff) (document.fonts as any).add(ff); }); policesPretes = true; })");   // 3.33 : puis les sous-titres se mesurent avec elles
    expect(bloc).not.toMatch(/\.load\(\)\.then\(\(ff\) =>/);
  });
});
