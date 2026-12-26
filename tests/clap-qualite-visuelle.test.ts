// Clap 3.18 : « améliore au maximum la qualité visuelle de toutes les styles de vidéos »
import {describe, it, expect} from "vitest";
import {readFileSync, existsSync} from "fs";
import {join} from "path";
const K = join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => readFileSync(join(K, f), "utf-8");

describe("Qualité visuelle de toutes les vidéos (3.18)", () => {
  it("le rendu final : JPEG 95, couleurs BT.709, encodeur soigné", () => {
    const r = lire("outils/rendu.py");
    expect(r).toContain("FINITION = ['--crf=17', '--jpeg-quality=95', '--color-space=bt709', '--x264-preset=slow']");
    expect(r).toContain("'Video', brut, *nav, *rythme, *FINITION");
    expect(r).not.toContain("'--crf=18'");
  });
  it("un grain fin sur toute l'image, sous les sous-titres, jamais sur une illusion", () => {
    const f = lire("moteur/src/Film.tsx");
    expect(f).toContain("useImages(['grain.png'])");
    expect(f).toContain("{C.grain !== false && <Grain />}");
    expect(f.indexOf("<Grain />")).toBeLessThan(f.indexOf("<SousTitres />}"));
    expect(existsSync(join(K, "moteur/public/grain.png"))).toBe(true);
    expect(lire("outils/rendu.py")).toContain("cfg['grain'] = 'formats/illusion' not in");
  });
  it("les vraies images : étalonnage léger, milieu moins assombri, vignette", () => {
    const m = lire("moteur/src/formats/media.tsx");
    expect(m).toContain("export const ETALONNAGE = 'saturate(1.12) contrast(1.06)'");
    expect(m).toContain("rgba(0,0,0,${assombrir * 0.25}) 32%");
    expect(m).toContain("radial-gradient(120% 80% at 50% 45%, transparent 55%, rgba(0,0,0,.35) 100%)");
  });
  it("émojis : le bouton « Ta réponse en commentaire » arrive après les sous-titres de la question", () => {
    const e = lire("moteur/src/formats/emojis.tsx");
    expect(e).toContain("opacity: entre(t, compteA + 0.65, compteA + 0.95)");
    expect(e).not.toContain("opacity: entre(t, compteA + 0.1, compteA + 0.4)");
  });
  it("pub de boutique : produit entier et produit en studio (Vitrine), dits dans la recette", () => {
    const b = lire("moteur/src/modules/boutique/index.tsx");
    expect(b).toContain("export const Vitrine: React.FC<");
    expect(b).toContain("objectFit: 'contain'");
    expect(b).toMatch(/entier\?: boolean/);
    const c = lire("modules/boutique/consignes.md");
    expect(c).toContain("<Vitrine m={M} src=… legende=… />");
    expect(c).toContain("`<Photo … entier />`");
  });
});
