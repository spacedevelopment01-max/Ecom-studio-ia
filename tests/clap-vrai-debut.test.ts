// Clap 3.20 : les accroches, d'après ce que disent les plateformes et les créateurs qui font des milliards de vues.
// Le vrai début jugé sur la vidéo montée (Kallaway : image, voix, texte et son disent la même chose au même moment),
// la fin écrite avant l'accroche (Jenny Hoyos), la fin sèche (jamais une seconde morte), et le seuil de 80 % retiré
// (aucune plateforme n'en publie : repère de Paddy Galloway, 70 à 90 %).
import { describe, it, expect } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, mkdtempSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const KIT = join(__dirname, "..", "fabrique-videos", "kit");
const PY = (code: string) => execFileSync("python3", ["-c", "import sys, json; sys.path.insert(0, 'outils')\n" + code], { cwd: KIT, encoding: "utf8" }).trim();
const lire = (f: string) => readFileSync(join(KIT, f), "utf8");

describe("Clap 3.20 : le vrai début, vu par un spectateur neuf", () => {
  it("la note : 2 points par critère, 0 s'il ne se serait pas arrêté", () => {
    expect(PY("import juge_debut as J; print(J.compter([1,1,1,1,1], 1), J.compter([1,1,0.5,1,1], 1), J.compter([1,1,1,1,1], 0), J.compter([1,1], 1))"))
      .toBe("10.0 9.0 0.0 0.0");
  });
  it("le jugement ne vaut que pour la vidéo jugée", () => {
    const d = mkdtempSync(join(tmpdir(), "clap-debut-"));
    const out = PY(`import juge_debut as J, pathlib
d = pathlib.Path(${JSON.stringify(d)}); V = d / 'video.mp4'; V.write_bytes(b'x' * 10)
print(J.jugement(d, V)[1])
(d / 'debut-jugement.json').write_text(json.dumps({'empreinte': J.empreinte(V), 'note': 9}))
print(J.jugement(d, V)[0]['note'])
V.write_bytes(b'y' * 20)
print(J.jugement(d, V)[1])`);
    const L = out.split("\n");
    expect(L[0]).toContain("pas été jugé");
    expect(L[1]).toBe("9");
    expect(L[2]).toContain("refaite depuis le jugement");
  });
  it("prend les vraies images de 0 à 3 s, avec leur temps", () => {
    const d = mkdtempSync(join(tmpdir(), "clap-debut-"));
    const ff = spawnSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "testsrc=size=360x640:rate=30", "-t", "4", "-pix_fmt", "yuv420p", join(d, "video.mp4")]);
    if (ff.status !== 0) return;   // pas de FFmpeg complet ici : l'essai de l'image ne se fait pas
    PY(`import juge_debut as J, pathlib; d = pathlib.Path(${JSON.stringify(d)}); print(J.planche(d / 'video.mp4', d))`);
    expect(existsSync(join(d, "controle", "debut.jpg"))).toBe(true);
  });
  it("le contrôleur demande le jugement du vrai début aux vidéos de 3.20, et refuse une fin qui traîne", () => {
    const v = lire("outils/verifier.py");
    expect(v).toContain("import juge_debut as JD");
    expect(v).toContain("DATE_320 = '2026-12-12'");
    expect(v).toMatch(/reste > 2\.55 and str\(v\.get\('cree'\) or ''\) >= DATE_320/);
    expect(v).toContain("JD.TOURS_MAX");
  });
  it("le serveur lance ce juge comme un spectateur neuf (sans recherche ni consignes de Clap)", () => {
    const s = lire("app/serveur.mjs");
    expect(s).toContain("'POST /api/juge-debut'");
    expect(s).toContain("const neuf = type === 'clarte' || type === 'debut';");
    expect(lire("outils/juge_debut.py")).toContain("/api/juge-debut");
  });
});

describe("Clap 3.20 : la fin s'écrit avant l'accroche", () => {
  const A = JSON.stringify(Array.from({ length: 10 }, (_, i) => ({ texte: `t${i}`, ecran: "e", image: "i", verrou: "v",
    levier: ["curiosite", "orgueil", "toi", "renversement", "enjeu"][i % 5], sentiment: ["menti", "moi", "la_fin", "envie"][i % 4] })));
  it("une liste sans fin est refusée (seulement quand on la demande)", () => {
    const out = PY(`import juge_accroches as J; A = json.loads(${JSON.stringify(A)})
print(any('la fin manque' in p for p in J.problemes_liste('p', A, 'dessin', '')))
print(any('la fin manque' in p for p in J.problemes_liste('p', A, 'dessin', 'La dernière phrase.')))
print(any('la fin manque' in p for p in J.problemes_liste('p', A, 'dessin')))`);
    expect(out.split("\n")).toEqual(["True", "False", "False"]);
  });
  it("la fin entre dans l'empreinte, et les anciens jugements restent valables", () => {
    const out = PY(`import juge_accroches as J; A = json.loads(${JSON.stringify(A)})
print(J.signature('p', A) == J.signature('p', A, ''), J.signature('p', A) != J.signature('p', A, 'La fin.'))`);
    expect(out).toBe("True True");
  });
  it("le juge vérifie que l'accroche laisse deviner la fin", () => {
    expect(lire("recettes/juge-accroches.md")).toContain("il veut savoir quelque chose que seule la fin de la vidéo (`fin`) lui donnera");
    expect(lire("outils/juge_accroches.py")).toContain("La fin de la vidéo, écrite avant les accroches : {lire_fin(d)");
  });
});

describe("Clap 3.20 : la recette dit vrai", () => {
  const r = lire("recettes/accroche.md");
  it("plus de seuil de 80 % présenté comme une règle de YouTube", () => {
    expect(r).not.toContain("au-delà de 80 %");
    expect(r).toContain("Paddy Galloway");
  });
  it("la fin d'abord, la fin sèche et le vrai début y sont", () => {
    expect(r).toContain("La fin s'écrit en premier");
    expect(r).toContain("**La fin est sèche**");
    expect(r).toContain("`recettes/vrai-debut.md`");
    expect(lire("recettes/vrai-debut.md")).toContain("outils/juge_debut.py");
    expect(lire("CLAUDE.md")).toContain("outils/juge_debut.py");
  });
  it("mesuré sur les Shorts qui cartonnent : deux ouvertures, et la boucle n'est plus obligatoire", () => {
    expect(r).toContain("Deux ouvertures, selon ce que raconte la vidéo");
    expect(r).toContain("commence en pleine action");
    expect(r).toContain("avec son vrai nom");
    expect(r).toContain("jamais une obligation");
    expect(r).not.toContain("la vidéo boucle, et les plateformes comptent les revisionnages");
    expect(lire("recettes/ecriture.md")).not.toContain("une phrase qui boucle sur le début");
    expect(lire("CLAUDE.md")).toContain("**Deux ouvertures**");
    expect(lire("CLAUDE.md")).not.toContain("une chute qui boucle sur\n  le début");
  });
});
