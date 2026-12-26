// Clap 2.61 (fabrique-videos/kit) : chaque compte à rebours (quiz, vrai ou faux, émojis, « Tu préfères ») joue son propre
// tic-tac, calé sur les secondes, et la musique composée baisse pendant le temps de réponse sans jamais se taire (un trou de
// silence faisait croire que la vidéo avait coupé).
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");

describe("le tic-tac des comptes à rebours", () => {
  it("TicTac joue un coup par seconde (tic, tac…) à partir du début du compte à rebours", () => {
    const b = lire("moteur/src/formats/base.tsx");
    expect(b).toContain("export const TicTac: React.FC<{debut: number; duree: number; volume?: number}>");
    expect(b).toContain("from={Math.max(0, Math.round((debut + i) * fps))}");
    expect(b).toContain("staticFile(`sons/${i % 2 ? 'tac' : 'tic'}.wav`)");
    expect(b).toContain("const tictac = son ? <TicTac debut={debut} duree={duree} /> : null;");
  });
  it("les comptes à rebours des émojis et de « Tu préfères » le jouent aussi", () => {
    // depuis le 26 décembre 2026, le compte à rebours des jeux est un seul chronomètre en 3D (jeu.tsx), qui porte son tic-tac
    expect(lire("moteur/src/formats/jeu.tsx")).toContain("{son && <TicTac debut={debut} duree={duree} />}");
    for (const f of ["quiz", "emojis", "intrus"]) { expect(lire(`moteur/src/formats/${f}.tsx`), f).toMatch(/import \{[^}]*\bChrono\b[^}]*\} from '\.\/jeu';/); expect(lire(`moteur/src/formats/${f}.tsx`), f).toMatch(/<Chrono t=\{t\} debut=\{compteA\} duree=\{reflexion\}/); }
    expect(lire("moteur/src/formats/preferes.tsx")).toContain("<TicTac debut={compteA} duree={reflexion} />");
  });
  it("les sons tic et tac sont fabriqués avec les sons de base, et réparés s'ils manquent", () => {
    expect(lire("outils/sons.py")).toContain("save('tic', bois(1850),0.7)");
    expect(lire("outils/sons.py")).toContain("save('tac', bois(1480),0.7)");
    expect(lire("outils/moteur.py")).toContain("'rafale', 'tic', 'tac'");
  });
  it("les consignes ne demandent plus d'ajouter un tic-tac à la main", () => {
    expect(lire("CLAUDE.md")).toContain("le tic-tac de chaque compte à rebours");
    expect(lire("recettes/styles/emojis.md")).not.toContain("catégorie\n  `horloge`");
    expect(lire("recettes/styles/preferes.md")).not.toContain("catégorie `horloge`");
  });
});
describe("la musique pendant le temps de réponse", () => {
  it("elle baisse sans se taire, et une musique d'avant (muette) se recompose", () => {
    const m = lire("outils/musique.py");
    expect(m).toContain("BAS = 0.45");
    expect(m).toContain("g[i0:min(i1, len(g))] = BAS");
    expect(m).not.toContain("g[i0:min(i1, len(g))] = 0.0");
    expect(m).toContain("m.get('calmes_niveau') == 0.45");
    expect(lire("CLAUDE.md")).toContain("baisse (sans jamais se taire) pendant les temps de réponse des quiz");
  });
});
