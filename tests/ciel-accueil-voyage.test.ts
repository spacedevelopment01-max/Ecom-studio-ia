/**
 * L'accueil avec le ciel (14 décembre 2026) : l'ébauche aimée du propriétaire, sur une page à part (/accueil-ciel), avec
 * le moteur du ciel du Studio piloté par le défilement. L'accueil actuel (« / ») reste tel quel, sans l'ancienne ouverture.
 */
import fs from "node:fs";
import { describe, expect, it } from "vitest";

describe("l'accueil avec le ciel", () => {
  it("l'accueil actuel n'a plus l'ouverture « Votre future constellation » ; le nouvel accueil est sur /accueil-ciel", () => {
    const home = fs.readFileSync("src/app/page.tsx", "utf8");
    expect(home).not.toMatch(/CielOuverture|ciel-ouverture/);
    expect(fs.existsSync("src/components/home/ciel-ouverture.tsx")).toBe(false);
    expect(fs.readFileSync("src/app/accueil-ciel/page.tsx", "utf8")).toMatch(/<AccueilCiel lang=\{lang\} \/>/);
  });

  it("le voyage : sept étapes, l'étape des angles dit trois clientèles ou aucune, sans recommandation imposée", async () => {
    const A = await import("@/components/home/accueil-ciel");
    expect(A.ETAPES_DU_VOYAGE).toHaveLength(7);
    const angles = A.ETAPES_DU_VOYAGE[2];
    expect(angles.texte[0]).toMatch(/Trois clientèles différentes/);
    expect(angles.texte[0]).toMatch(/Ou aucune/);
    expect(angles.texte[0]).not.toMatch(/recommande/);
    expect(A.VISITE).toEqual([null, 0, 1, 2, 4, 6, 7, 8, null]);
  });

  it("les étoiles s'allument au fil du défilement, jamais en arrière", async () => {
    const { allumeesA } = await import("@/components/home/accueil-ciel");
    expect(allumeesA(0)).toBe(0);
    expect(allumeesA(0.4)).toBe(0);
    expect(allumeesA(0.6)).toBe(1);
    expect(allumeesA(3.6)).toBe(6);
    expect(allumeesA(8)).toBe(9);
    let avant = 0;
    for (let c = 0; c <= 8; c += 0.05) { const n = allumeesA(c); expect(n).toBeGreaterThanOrEqual(avant); avant = n; }
  });

  it("les forfaits validés (69, 99, 169 €, leur contenu) ; aucune étiquette « Le plus choisi » ni faux avis", async () => {
    const { FORFAITS_DE_L_ACCUEIL } = await import("@/components/home/accueil-ciel");
    expect(FORFAITS_DE_L_ACCUEIL.map((f) => f.prix)).toEqual([69, 99, 169]);
    const texte = (i: number) => FORFAITS_DE_L_ACCUEIL[i].lignes.map((l) => l[0] + l[2]).join(" | ");
    expect(texte(0)).toMatch(/2 identités.*1 publication en image par jour/);
    expect(texte(1)).toMatch(/3 identités.*2 publications.*3 vidéos par mois.*1 campagne/);
    expect(texte(2)).toMatch(/4 identités.*3 publications.*6 vidéos par mois.*2 campagnes/);
    const src = fs.readFileSync("src/components/home/accueil-ciel.tsx", "utf8");
    expect(src).not.toMatch(/Le plus choisi/);
    expect(src).toMatch(/Nous n'en inventerons jamais/);
    // La lettre n'enregistre rien : elle le dit, sans faire croire à une inscription.
    expect(src).toMatch(/ton adresse n'a pas été enregistrée/);
  });

  it("le moteur du ciel du Studio est piloté par le défilement : aucun geste, aucune rotation, caméra posée de l'extérieur", () => {
    const m = fs.readFileSync("src/components/studio/ciel/moteur.ts", "utf8");
    expect(m).toMatch(/pilote\?: boolean/);
    expect(m).toMatch(/if \(!options\.fond && !options\.pilote\)/);
    expect(m).toMatch(/if \(!options\.pilote && !cible/);
    for (const api of ["poser(c)", "point(id, i)", "ecran(p)", "viser(wx, wy, k, ax, ay)", "mesures()", "photo(c)"]) expect(m).toContain(api);
    const a = fs.readFileSync("src/components/home/accueil-ciel.tsx", "utf8");
    expect(a).toMatch(/monterCiel\(el, donnees\(0, 1, null\), \{ fond: true, pilote: true, calme \}\)/);
    // La toile laisse défiler la page au doigt.
    expect(fs.readFileSync("src/components/home/accueil-ciel.css", "utf8")).toMatch(/touch-action: pan-y/);
  });
});
