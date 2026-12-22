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
    const page = fs.readFileSync("src/app/accueil-ciel/page.tsx", "utf8");
    expect(page).toContain('<AccueilCiel lang={lang} essai={(await searchParams).essai === "1"} />');
    const contenu = fs.readFileSync("src/components/home/accueil-ciel.tsx", "utf8");
    expect(contenu).toContain('href={essai ? "/connexion" : "#forfaits"}');
    expect(contenu).toContain('href={essai ? `/inscription?plan=$' + '{f.plan}&billing=month` : "#haut"}');
  });

  it("identique à l'ébauche : les sept étapes mot pour mot, dont celle des angles telle qu'elle était", async () => {
    const A = await import("@/components/home/accueil-ciel");
    expect(A.ETAPES_DU_VOYAGE).toHaveLength(7);
    expect(A.ETAPES_DU_VOYAGE.map((e) => e.titre[0])).toEqual(["Elle fait connaissance", "Elle crée votre marque", "Elle trouve vos trois angles", "Elle monte votre site", "Elle prépare vos publications", "Elle prépare vos publicités", "Et elle continue"]);
    expect(A.ETAPES_DU_VOYAGE[2].texte[0]).toBe("Trois types de clients à séduire, trois façons de leur parler. Elle vous dit lequel elle recommande, et pourquoi.");
    expect(A.VISITE).toEqual([null, 0, 1, 2, 4, 6, 7, 8, null]);
    // Le projet qu'on voit naître garde les neuf branches de l'ébauche.
    expect(A.FORME_DE_L_EBAUCHE).toHaveLength(9);
    expect(A.FORME_DE_L_EBAUCHE.every((b) => b.parent === -1)).toBe(true);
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

  it("identique à l'ébauche : les forfaits, l'étiquette et sa mention, les avis, les liens et le pied de page", async () => {
    const { FORFAITS_DE_L_ACCUEIL } = await import("@/components/home/accueil-ciel");
    expect(FORFAITS_DE_L_ACCUEIL.map((f) => f.prix)).toEqual([69, 99, 169]);
    const texte = (i: number) => FORFAITS_DE_L_ACCUEIL[i].lignes.map((l) => l[0] + l[2]).join(" | ");
    expect(texte(0)).toBe("2 identités de marque proposées | 1 publication en image par jour | Votre site sur mesure, et SINA chaque jour");
    expect(texte(1)).toBe("3 identités de marque proposées | 2 publications en image par jour | 3 vidéos par mois | 1 campagne de publicité préparée");
    expect(texte(2)).toBe("4 identités de marque proposées | 3 publications en image par jour | 6 vidéos par mois | 2 campagnes de publicité préparées");
    const src = fs.readFileSync("src/components/home/accueil-ciel.tsx", "utf8");
    expect(src).toContain('t("Le plus choisi", "Most chosen")');
    expect(src).toContain("L'étiquette « Le plus choisi » est un exemple : elle ne s'affichera qu'avec de vrais chiffres.");
    expect(src).toContain("Nous n'en inventerons jamais : cette partie attend les vrais.");
    expect(src).toContain("Ébauche : rien n'est en ligne. La fleuriste et les constellations d'exemple sont inventées pour la démonstration.");
    expect(src).toContain("Emplacement de votre vidéo n° ${videoN} (15 à 30 secondes)");
    // Aucune décision visible ajoutée : ni lien vers d'autres pages, ni message inventé.
    expect(src).not.toMatch(/href="\/|href=\{`\//);
    expect(src).not.toMatch(/n'a pas été enregistrée/);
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

  it("vouvoiement partout (« oui vouvoiement partout », 15 décembre 2026) : aucun texte français de la page ne tutoie", async () => {
    const A = await import("@/components/home/accueil-ciel");
    const src = fs.readFileSync("src/components/home/accueil-ciel.tsx", "utf8");
    const code = src.slice(src.indexOf("import { PLANS }"));
    // Le français de chaque t("…", "…"), des étapes, des repères et des forfaits.
    const francais = [
      ...[...code.matchAll(/\bt\(\s*(["`])((?:\\.|(?!\1).)*)\1/g)].map((m) => m[2]),
      ...A.ETAPES_DU_VOYAGE.flatMap((e) => [e.titre[0], e.texte[0], e.video[0]]),
      ...A.FORFAITS_DE_L_ACCUEIL.flatMap((f) => f.lignes.map((l) => l[0] + l[2])),
      ...[...code.matchAll(/\[\s*"([^"]+)",\s*"[^"]+"\s*\]/g)].map((m) => m[1]),
    ];
    expect(francais.length).toBeGreaterThan(60);
    const tu = /(?<!\p{L})(tu|te|toi|ton|ta|tes|tien|tienne|tiens|tiennes)(?!\p{L})|(?<!\p{L})t['’]/iu;
    const ordreAuTu = /(^|[.:!?]\s+)(Raconte|Écris|Fais|Choisis|Découvre|Commence)\b/;
    for (const f of francais) { expect(f, f).not.toMatch(tu); expect(f, f).not.toMatch(ordreAuTu); }
    expect(src).toContain('t("Racontez votre projet. "');
  });
});
