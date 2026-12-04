// Clap 2.78 (fabrique-videos/kit) : la musique et les bruitages ne passent plus presque au niveau de la voix.
// - L'ambiance des histoires qui font peur (vent, vagues, en boucle) était à 4 ou 5 dB seulement sous la voix : elle est
//   maintenant bien plus bas avec une voix, et baisse encore quand la voix parle.
// - En salle de montage, le client règle « Musique » et « Bruitages » de la vidéo (et, s'il le coche, de toutes ses
//   prochaines vidéos) ; Clap remonte la vidéo, gratuit (4 décembre 2026 : « pouvoir régler le son musique et voix dans Clap »).
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");

/** sousLaVoix de moteur/src/niveau-sons.ts, rejouée avec des mots donnés */
function sousLaVoixAvec(mots: { s: number; e: number }[]) {
  const n = lire("moteur/src/niveau-sons.ts");
  const bloc = n.slice(n.indexOf("const PAROLE"), n.indexOf("return k;\n};") + "return k;\n};".length)
    .replace(/: \[number, number\]\[\]/g, "").replace(/export const/g, "const").replace(/\(t: number, bas: number\)/g, "(t, bas)");
  return new Function("MOTS", bloc + "\nreturn sousLaVoix;")(mots) as (t: number, bas: number) => number;
}

describe("l'ambiance des histoires qui font peur", () => {
  it("passe bien sous la voix et baisse encore quand la voix parle", () => {
    const n = lire("moteur/src/niveau-sons.ts");
    expect(n).toContain("export const NIVEAU_AMBIANCE = AVEC_VOIX ? 0.14 : 1;");   // environ -17 dB de plus qu'avant
    const p = lire("moteur/src/formats/peur.tsx");
    expect(p).toContain("Math.min(volume, 0.6) * NIVEAU_AMBIANCE * REGLAGE_BRUITAGES * sousLaVoix(decalage + t, 0.5)");
    expect(p.match(/volume=\{\(f\) => niveau\(/g)?.length).toBe(2);   // la première boucle et les suivantes
  });
  it("la baisse suit la parole, avec des pentes douces", () => {
    const k = sousLaVoixAvec([{ s: 1, e: 1.5 }, { s: 1.6, e: 2 }, { s: 5, e: 5.5 }]);
    expect(k(0, 0.5)).toBe(1);
    expect(k(1.7, 0.5)).toBeCloseTo(0.5);
    expect(k(3.5, 0.5)).toBe(1);
    expect(k(2.25, 0.5)).toBeGreaterThan(0.5); expect(k(2.25, 0.5)).toBeLessThan(1);
    expect(sousLaVoixAvec([])(1, 0.5)).toBe(1);   // sans voix, rien ne baisse
  });
});

describe("le son réglé par le client", () => {
  it("le moteur applique les deux réglages, bornés entre 0 et 1,5", () => {
    const n = lire("moteur/src/niveau-sons.ts");
    expect(n).toContain("Math.max(0, Math.min(1.5, x))");
    expect(n).toContain("export const REGLAGE_MUSIQUE = borne(N.musique);");
    expect(n).toContain("export const REGLAGE_BRUITAGES = borne(N.bruitages);");
    const f = lire("moteur/src/Film.tsx");
    expect(f).toContain("const mus = mus1 && REGLAGE_MUSIQUE > 0 ? {...mus1, volume: mus1.volume * REGLAGE_MUSIQUE} : null;");
  });
  it("le montage prend le réglage de la vidéo, sinon celui de la chaîne, sinon normal", () => {
    const r = lire("outils/rendu.py");
    expect(r).toContain("nv = {**{'musique': 1, 'bruitages': 1}, **rg, **(cfg.get('niveaux') or {})}");
    expect(r).toContain("(D.parent.parent / 'reglages.json')");
  });
  it("le serveur n'accepte que les cinq crans et ne touche pas une vidéo déjà partie", () => {
    const s = lire("app/serveur.mjs");
    expect(s).toContain("const NIVEAUX_PERMIS = [0, 0.35, 0.6, 1, 1.4];");
    expect(s).toContain("async 'POST /api/regler-son'");
    expect(s).toContain("x.son_possible = !!(v.video?.fichier && !v.publiee && !v.diffusion && !STYLES_SON_MELE.has(v.style))");
    expect(s).toContain("r.niveaux = {musique: m, bruitages: b}");   // « pour toutes mes prochaines vidéos »
  });
  it("la salle de montage montre les deux réglages, en mots simples", () => {
    const p = lire("app/page.html");
    expect(p).toContain("const NIVEAUX_SON = [[0, 'Coupée', 'Coupés'], [0.35, 'Très basse', 'Très bas'], [0.6, 'Basse', 'Bas'], [1, 'Normale', 'Normaux'], [1.4, 'Plus forte', 'Plus forts']];");
    expect(p).toContain("Pour toutes mes prochaines vidéos aussi");
    expect(p).toContain("s += blocSon(v);");
  });
});
