// Clap 2.47 (fabrique-videos/kit) : moins de forfait Claude, la même qualité. Chaque demande reçoit seulement les parties de
// ses consignes qui la concernent (l'outil « recette » donne le reste), les demandes simples se font sans Claude, et quand la
// limite du forfait est atteinte, Clap se met en pause et reprend tout seul à l'heure dite.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const s = lire("app/serveur.mjs"), p = lire("app/page.html"), C = lire("CLAUDE.md");
const extrait = (debut: string, fin: string, rend: string) => new Function(s.slice(s.indexOf(debut), s.indexOf(fin)) + `\nreturn ${rend};`)();

describe("les consignes à la carte", () => {
  const consignesPour = extrait("const PARTIES =", "// Lance Claude en coulisses", "consignesPour");
  it("une demande reçoit ses parties et sa ligne du tableau, pas celles des autres", () => {
    const r = consignesPour(C, "monter");
    expect(r.length).toBeLessThan(C.length);
    expect(r).toMatch(/\| `monter` \{video/);
    expect(r).not.toMatch(/\| `bande_annonce` \{phrase/);
    expect(r).toMatch(/## Fabriquer la vidéo/);
    expect(r).toMatch(/## L'argent/);
    expect(r).toMatch(/## Écrire \(lire d'abord/);   // le montage écrit aussi : jamais sans les règles d'écriture (2.61)
    expect(r).toMatch(/## Les catégories/);
    expect(r).toMatch(/l'outil « recette » avec le nom « CLAUDE\.md » te donne toutes tes consignes/);
  });
  it("3.34 : « En 3D ou en 2D » arrive à celui qui monte, à celui qui corrige et au contrôleur (sinon il prendrait un dessin à plat pour un défaut), pas à celui qui cherche une voix", () => {
    for (const t of ["monter", "payer_voix", "corriger", "refaire_debut", "controle"]) expect(consignesPour(C, t, "quiz"), t).toContain("## En 3D ou en 2D : le client choisit");
    expect(consignesPour(C, "autres_voix")).not.toContain("## En 3D ou en 2D : le client choisit");
  });
  it("payer la voix garde aussi la ligne de monter (il enchaîne le montage), et les règles de la voix gratuite", () => {
    const r = consignesPour(C, "payer_voix");
    expect(r).toMatch(/\| `payer_voix` \{video/);
    expect(r).toMatch(/\| `monter` \{video/);
    expect(r).toMatch(/## La voix gratuite/);
    expect(r).toMatch(/## Le contrôleur/);
  });
  it("une nouvelle vidéo garde l'écriture, les thématiques et les styles", () => {
    const r = consignesPour(C, "nouvelle_video");
    for (const t of ["## Écrire", "## Thématiques et styles", "## Les styles de vidéo", "## Les catégories"]) expect(r).toContain(t);
  });
  it("une discussion libre ou une demande inconnue gardent tout", () => {
    for (const t of ["message", "inconnue"]) expect(consignesPour(C, t)).toBe(C);
    expect(consignesPour(null, "monter")).toBe(null); // copie du vendeur : CLAUDE.md est sur le disque, Claude le lit lui-même
  });
  it("3.33 : une vidéo avec voix s'écrit sans emporter le montage ; sans voix, ou style inconnu, elle le garde", () => {
    const dessin = consignesPour(C, "nouvelle_video", "dessin"), course = consignesPour(C, "nouvelle_video", "course"), inconnu = consignesPour(C, "nouvelle_video");
    expect(dessin).not.toMatch(/\n## Fabriquer la vidéo/); expect(dessin).not.toMatch(/\n## Le contrôleur/); expect(dessin).not.toMatch(/\| `monter` \{video/);
    expect(dessin).toMatch(/## Demande `nouvelle_video`/); expect(dessin).toMatch(/## Écrire/);
    for (const r of [course, inconnu]) { expect(r).toMatch(/\n## Fabriquer la vidéo/); expect(r).toMatch(/\| `monter` \{video/); }
    expect(dessin.length).toBeLessThan(55000);
  });
  it("3.33 : seulement les règles du style de la vidéo, quand on le connaît ; toutes quand Clap propose", () => {
    const pays = consignesPour(C, "payer_voix", "chaquepays"), idees = consignesPour(C, "autres_idees");
    expect(pays).toContain("(`chaquepays`, `cheztoi`, `dossier`)"); expect(pays).not.toContain("(`miniserie`)"); expect(pays).not.toContain("(`decryptage`)");
    for (const t of ["(`chaquepays`, `cheztoi`, `dossier`)", "(`miniserie`)", "(`decryptage`)", "(`motion`)"]) expect(idees).toContain(t);
  });
  it("3.33 : chaque longue demande a sa partie, et elle seule ; le relecteur ne reçoit ni le tableau ni l'argent", () => {
    const longues = ["nouvelle_video", "bande_annonce", "troupe_voix", "images_reseaux"];
    for (const t of longues) { const r = consignesPour(C, t); expect(r).toContain("## Demande `" + t + "`"); for (const u of longues) if (u !== t) expect(r).not.toContain("\n## Demande `" + u + "`"); }
    const relecteur = consignesPour(C, "controle"); expect(relecteur).not.toMatch(/\n## Les demandes que la page/); expect(relecteur).not.toMatch(/\n## L'argent/);
    // le juge des accroches n'a que sa consigne, avec ses recettes dedans (tests/clap-333-consignes)
    for (const t of ["payer_voix", "monter", "corriger"]) expect(consignesPour(C, t)).not.toMatch(/\n## À la main/);
  });
  it("3.33 : chaque partie citée par le serveur existe vraiment dans les consignes, et chaque titre est rangé quelque part", () => {
    const parties = extrait("const PARTIES =", "// Lance Claude en coulisses", "PARTIES") as Record<string, string>;
    const titres = C.split("\n").filter((l) => /^## /.test(l));
    for (const [k, t] of Object.entries(parties)) if (k !== "intro") expect(titres.some((x) => x.startsWith(t)), t).toBe(true);
    for (const x of titres) expect(Object.values(parties).some((t) => x.startsWith(t)) || /^## Demande `/.test(x), x).toBe(true);
  });
  it("le serveur s'en sert pour chaque demande et pour la relecture", () => {
    expect(s).toContain("const C = neuf || type === 'juge' ? null : consignesPour(RECETTES.consignesClaude(), type, poste?.style || null);");
    expect(s).toContain("const styleD = styleDemande(d);"); expect(s).toContain("poste.style = styleD;");
    expect(s).toMatch(/claudeTache\(consigne, d\.id, poste, d\.type\)/);
    expect(s).toMatch(/'controle-' \+ v\.id, poste, 'controle'\)/);
  });
});

describe("les demandes simples se font sans Claude", () => {
  const H = extrait("const pad2", "const minutesDe", "{heuresDe}");
  it("les heures se lisent quand elles s'écrivent « 12h30, 18h »", () => {
    expect(H.heuresDe("18h, 12h30 et 21 h 15")).toEqual([750, 1080, 1275]);
    expect(H.heuresDe("midi et le soir")).toBe(null);
  });
  it("gout, garder_style et horaires sont faits par le serveur ; des heures illisibles vont à Claude", () => {
    for (const t of ["gout(c, d)", "garder_style(c, d)", "horaires(c, d)"]) expect(s).toContain(t);
    expect(s).toMatch(/if \(EXECUTEES\[d\.type\] && !\(d\.type === 'horaires' && !heuresDe\(d\.heures\)\)\)/);
    expect(C).not.toMatch(/^\| `gout` \{texte, tous\}/m);
    expect(C).not.toMatch(/^\| `garder_style` \{index\}/m);
    expect(C).toMatch(/`horaires` quand ses heures se lisent/);
  });
});

describe("la limite du forfait Claude : pause, puis reprise toute seule", () => {
  const repriseLimite = extrait("function repriseLimite(", "/** ce que chaque demande", "repriseLimite");
  it("l'heure de reprise est lue dans le message de Claude, sinon dans une heure", () => {
    expect(repriseLimite("Claude AI usage limit reached|1900000000").getTime()).toBe(1900000000 * 1000);
    const d = repriseLimite("You've hit your limit · resets 5pm (Europe/Paris)");
    expect(d.getHours()).toBe(17);
    expect(d.getTime()).toBeGreaterThan(Date.now());
    const x = repriseLimite("Usage limit reached").getTime() - Date.now();
    expect(x).toBeGreaterThan(59 * 60000);
  });
  it("la demande attend (rien n'est perdu), Clap ne lance rien avant l'heure, et la page le dit", () => {
    expect(s).toMatch(/if \(ctx\.deconnecte \|\| chef\.arret \|\| chef\.coupe \|\| ctx\.limite\) y\.statut = 'en_attente'/);
    expect(s).toMatch(/if \(chef\.pauseJusqua\) \{ if \(Date\.now\(\) < new Date\(chef\.pauseJusqua\)\.getTime\(\)\)/);
    expect(p).toMatch(/Ton forfait Claude a atteint sa limite pour l’instant\.<\/b> Je reprends tout seul \$\{heureReprise\(true\)\}/);
  });
  it("ce que chaque demande consomme est noté (les 300 dernières)", () => {
    expect(s).toMatch(/const FICHIER_CONSO = path\.join\(D, 'consommation\.json'\)/);
    expect(s).toMatch(/noterConso\(d\.type, ctx, debut\)/);
  });
});
