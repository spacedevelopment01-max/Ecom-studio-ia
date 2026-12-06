// Clap, « Pub de ma boutique » (copie personnelle) : le carnet des pubs, pour que 4 pubs par jour ne se ressemblent pas
// (6 décembre 2026 : « si j'envoie 4 vidéos par jours sur les réseaux ? Ça ne doit pas se ressembler »), et l'accroche dite et
// écrite en grand dès la première image, à chaque nouvelle vidéo.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const carnet = (compte: string, ...a: string[]) => {
  const r = spawnSync("python3", ["modules/boutique/carnet.py", compte, ...a], { cwd: KIT, encoding: "utf8" });
  return { code: r.status, sortie: JSON.parse(r.stdout) };
};
const pub = (o: Record<string, string>) => JSON.stringify({
  boutique: "https://www.exemple-boutique.fr/", video: "pub-1", construction: "bonhomme", client: "le créateur débordé le soir",
  accroche: "Il est deux heures du matin et tu montes encore ta vidéo ?", mecanisme: "galere", voix: "q-flash", musique: "energique",
  decor: "papier clair", premiere_image: "le bonhomme la tête dans les mains, une horloge", ...o,
});

describe("le carnet des pubs d'une boutique", () => {
  const compte = fs.mkdtempSync(path.join(os.tmpdir(), "carnet-"));
  const J = ["--aujourdhui", "2026-12-06"];

  it("note une pub, puis refuse la même accroche, même un peu changée", () => {
    expect(carnet(compte, "noter", pub({}), ...J).code).toBe(0);
    const r = carnet(compte, "verifier", pub({ video: "pub-9", date: "2026-12-20", construction: "presentateur", voix: "q-autre", client: "autre", mecanisme: "question", musique: "douce", decor: "studio", premiere_image: "autre", accroche: "Il est deux heures du matin, et tu montes encore ta vidéo !" }), ...J);
    expect(r.code).toBe(2);
    expect(r.sortie.problemes.join(" ")).toContain("accroche déjà dite");
  });

  it("le même jour : une autre construction, une autre voix, un autre client et une autre façon d'accrocher", () => {
    const r = carnet(compte, "verifier", pub({ video: "pub-2", accroche: "Et si ta vidéo se faisait pendant que tu dors ?", premiere_image: "un présentateur" }), ...J);
    expect(r.code).toBe(2);
    const t = r.sortie.problemes.join(" ");
    for (const m of ["la construction", "la voix", "le type de client", "la façon d'accrocher", "trop proche"]) expect(t).toContain(m);
    const ok = carnet(compte, "noter", pub({ video: "pub-2", construction: "presentateur", voix: "q-animatrice", client: "celui qui veut sa chaîne sans savoir monter", mecanisme: "promesse", musique: "joyeuse", decor: "studio", accroche: "Et si ta vidéo se faisait pendant que tu dors ?", premiere_image: "un présentateur devant son écran" }), ...J);
    expect(ok.code).toBe(0);
  });

  it("sur 7 jours, pas la même première image ; après 7 jours, une combinaison proche redevient possible", () => {
    const proche = { video: "pub-3", construction: "bonhomme", voix: "q-flash", client: "le créateur débordé le soir", mecanisme: "galere", accroche: "Encore une nuit blanche pour une vidéo de trente secondes ?" };
    const r = carnet(compte, "verifier", pub({ ...proche, date: "2026-12-09" }), ...J);
    expect(r.sortie.problemes.join(" ")).toContain("trop proche de « pub-1 »");
    expect(r.sortie.problemes.join(" ")).toContain("même première image");
    expect(carnet(compte, "verifier", pub({ ...proche, date: "2026-12-14" }), ...J).code).toBe(0);
  });

  it("voir : ce qui est pris aujourd'hui, et les constructions qui ont le plus reposé d'abord", () => {
    const v = carnet(compte, "voir", "exemple-boutique.fr", ...J).sortie;
    expect(v.aujourdhui).toBe(2);
    expect(v.pris_aujourdhui.construction).toEqual(["bonhomme", "presentateur"]);
    expect(v.constructions_conseillees).not.toContain("bonhomme");
    expect(v.constructions_conseillees[0]).toBe("demonstration");
    expect(v.accroches_deja_dites).toHaveLength(2);
  });

  it("une construction ou une façon d'accrocher inconnue est refusée", () => {
    const r = carnet(compte, "verifier", pub({ video: "pub-4", construction: "capture", mecanisme: "rien", accroche: "Une toute autre phrase", premiere_image: "x", date: "2026-12-30" }), ...J);
    expect(r.sortie.problemes.join(" ")).toContain("construction inconnue");
    expect(r.sortie.problemes.join(" ")).toContain("façon d'accrocher inconnue");
  });

  it("les consignes de la pub : l'accroche en grand dès l'image 0, un texte par construction, le carnet lu puis noté", () => {
    const c = fs.readFileSync(path.join(KIT, "modules/boutique/consignes.md"), "utf8");
    expect(c).toContain("modules/boutique/carnet.py");
    expect(c).toContain("**écrite en très grand dès la première\n  image**");
    expect(c).toContain("Chaque construction a son propre texte");
  });
});

describe("les sous-titres de la marque ne sautent plus", () => {
  const B = fs.readFileSync(path.join(KIT, "moteur/src/modules/boutique/index.tsx"), "utf8");
  it("des morceaux de phrase d'une ou deux lignes, qui restent jusqu'au suivant, sans rebond", () => {
    expect(B).toContain("|| cur.length >= 8 || long > 42 || !suiv || suiv.s - x.e > 0.7)");
    expect(B).toContain("G[i + 1].de - g.a < 0.8 ? G[i + 1].de - 0.03 : g.a + 0.4");
    expect(B).not.toContain("transform: `translateY(${(1 - a) * 10}px)`");
  });
  it("un plan ne montre que les mots dits pendant lui (la fin de l'accroche ne réapparaît pas en bas)", () => {
    expect(B).toContain("t < x.a && x.de >= debut - 0.35");
  });
});

describe("les polices du site ne se disputent plus le nom de celles de Clap (le texte ne change plus de largeur)", () => {
  const B = fs.readFileSync(path.join(KIT, "moteur/src/modules/boutique/index.tsx"), "utf8");
  it("une police du site prend le nom « … site », et la marque s'en sert", () => {
    expect(B).toContain("const SITE = ' site', nomSite = (f: string, fichiers?: Marque['fichiers']) => (fichiers || []).some((x) => x.famille === f) ? f + SITE : f;");
    expect(B).toContain("titres: nomSite(r.titres, r.fichiers), corps: nomSite(r.corps, r.fichiers), fichiers: r.fichiers.map((x) => ({...x, famille: x.famille + SITE}))");
  });
});
