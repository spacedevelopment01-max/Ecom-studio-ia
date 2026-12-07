// Clap 2.46 (fabrique-videos/kit) : chaque travail montre son avancement, un pourcentage et le temps restant. Le temps prévu
// vient des travaux du même genre déjà faits sur l'ordinateur, l'étape en cours fixe un minimum, et la voix gratuite dit où
// elle en est, morceau par morceau.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const s = lire("app/serveur.mjs"), p = lire("app/page.html");

// le calcul du serveur, isolé avec de faux fichiers
function calcul(fichiers: Record<string, unknown>, gratuite = false) {
  const bloc = s.slice(s.indexOf("const FICHIER_DUREES"), s.indexOf("// ——— le contrôleur :"));
  return new Function("path", "D", "json", "ecrireJson", "dossier", "voixGratuite", "FICHIER_VOIX_LIBRE", "fs",
    bloc + "\nreturn {avancementPoste, dureePrevue, noterDuree, avancementTemps};")(
    path, "/d", (f: string, def: unknown) => (f in fichiers ? fichiers[f] : def), (f: string, v: unknown) => { fichiers[f] = v; },
    (c: string) => "/d/comptes/" + c, () => gratuite, "/d/voix-libre.json", fs);
}
const ilYA = (s: number) => new Date(Date.now() - s * 1000).toISOString();

describe("l'avancement d'un travail", () => {
  it("le temps prévu vient des travaux déjà faits sur cet ordinateur (la médiane), sinon d'une durée habituelle", () => {
    const F: Record<string, unknown> = {};
    const A = calcul(F);
    expect(A.dureePrevue("nouvelle_video")).toBe(480);
    A.noterDuree("nouvelle_video", 300); A.noterDuree("nouvelle_video", 200); A.noterDuree("nouvelle_video", 900);
    expect(A.dureePrevue("nouvelle_video")).toBe(300);
    A.noterDuree("nouvelle_video", 2); // trop court : un travail qui n'a rien fait ne compte pas
    expect((F["/d/durees.json"] as Record<string, number[]>).nouvelle_video).toEqual([300, 200, 900]);
  });
  it("le pourcentage suit le temps, l'étape en cours fixe un minimum, et le temps restant diminue", () => {
    const A = calcul({});
    const p1 = {travail: {type: "payer_voix", compte: "c", video: "v"}, depuis: ilYA(60), derniere: "enregistre la voix"};
    const a1 = A.avancementPoste(p1);
    expect(a1.pct).toBe(8); // 60 s sur 660, sur une échelle de 90 % (2.99 : les 10 derniers % sont pour un travail plus long que prévu)
    expect(Math.abs(a1.restant_s - 600)).toBeLessThanOrEqual(2);
    p1.derniere = "monte la vidéo";
    const a2 = A.avancementPoste(p1);
    expect(a2.pct).toBe(72); // l'étape du montage : au moins 72 %
    expect(a2.restant_s).toBeLessThan(a1.restant_s);
    p1.derniere = "enregistre la voix"; // une étape plus ancienne ne fait jamais reculer la barre
    expect(A.avancementPoste(p1).pct).toBe(72);
  });
  it("la voix gratuite : le morceau en cours, et une durée prévue plus longue", () => {
    const A = calcul({"/d/comptes/c/videos/v/voix_libre_avancement.json": {fait: 2, total: 4}}, true);
    const a = A.avancementPoste({travail: {type: "payer_voix", compte: "c", video: "v"}, depuis: ilYA(30), derniere: "enregistre la voix"});
    expect(a.detail).toBe("voix gratuite : morceau 3 sur 4");
    expect(a.pct).toBe(20); // 4 + 32 × 2/4
  });
  it("un travail plus long que d'habitude reste sous 100 %, le dit, et recalcule le temps qui reste (2.99 : plus de 97 % figé)", () => {
    const A = calcul({});
    const a = A.avancementPoste({travail: {type: "message", compte: "c"}, depuis: ilYA(600), derniere: "travaille"});
    expect(a.pct).toBe(97);
    expect(a.depasse).toBe(true);
    expect(a.restant_s).toBeGreaterThanOrEqual(10); expect(a.restant_s).toBeLessThanOrEqual(60);   // paliers d'au moins une minute
    expect(A.avancementTemps(ilYA(60), 120).pct).toBe(45);
  });
});

describe("la voix gratuite : le temps prévu suit la vitesse de l'ordinateur", () => {
  it("créer 3 voix sur un ordinateur lent prend plus longtemps, et la barre dit quelle voix se crée", () => {
    const lent = calcul({"/d/voix-libre.json": {vitesse: 40}}), vif = calcul({"/d/voix-libre.json": {vitesse: 2}});
    expect(lent.dureePrevue("voix_gratuites")).toBeGreaterThan(vif.dureePrevue("voix_gratuites") * 3);
    expect(lent.dureePrevue("voix_gratuites")).toBeGreaterThan(1800);
    const a = lent.avancementPoste({travail: {type: "voix_gratuites", compte: "inconnu"}, depuis: ilYA(60), derniere: "travaille"});
    expect(a.detail).toBe("je choisis tes voix (1 sur 3)");   // 2.99 : en français, sans idée, ce sont des voix prêtes
  });
  it("le client choisit 1, 2 ou 3 voix : le temps prévu et la barre suivent ce nombre (2.49)", () => {
    const A = calcul({"/d/voix-libre.json": {vitesse: 20}});
    expect(A.dureePrevue("voix_gratuites:1")).toBeLessThan(A.dureePrevue("voix_gratuites:2"));
    expect(A.dureePrevue("voix_gratuites:2")).toBeLessThan(A.dureePrevue("voix_gratuites:3"));
    expect(A.dureePrevue("voix_gratuites:3")).toBe(A.dureePrevue("voix_gratuites"));
    const un = A.avancementPoste({travail: {type: "voix_gratuites", nombre: 1, compte: "inconnu"}, depuis: ilYA(60), derniere: "travaille"});
    expect(un.detail).toBe("je choisis ta voix");
    const deux = A.avancementPoste({travail: {type: "voix_gratuites", nombre: 2, compte: "inconnu"}, depuis: ilYA(60), derniere: "travaille"});
    expect(deux.detail).toBe("je choisis tes voix (1 sur 2)");
    expect(s).toMatch(/if \(d\.type === 'voix_gratuites'\) d\.nombre = nombreVoix\(d\);/);
    expect(p).toMatch(/function choixNombreVoix\(\)/);
    expect(p).toMatch(/demander\('voix_gratuites', \{nombre:/);
    expect(p).toMatch(/Crée-moi 1 voix gratuite/);
  });
  it("la voix se calcule sur la carte graphique quand elle est assez forte, sinon sur le processeur", () => {
    const v = lire("outils/voix_libre.py");
    expect(v).toMatch(/if E\.get\('appareil'\) == 'carte' and torch\.cuda\.is_available\(\):/);
    expect(v).toMatch(/Qwen3TTSModel\.from_pretrained\(chemin, device_map=dm, dtype=dt\)/);
  });
});

describe("la page montre la barre, le pourcentage et le temps restant", () => {
  it("dans les attentes, sur les cartes, en salle de montage, à l'installation et pour sa propre voix", () => {
    expect(p).toMatch(/function barreAv\(av, petit\)/);
    expect(p).toMatch(/\$\{av\.pct\} % · \$\{av\.texte \|\| restantAv\(av\)\}/);
    expect(p).toMatch(/\$\{d\.statut === 'en_cours' \? barreAv\(ici\?\.avancement\) : ''\}/);
    expect(p).toMatch(/barreAv\(avVideo\(v\), true\)/);
    expect(p).toMatch(/barreAv\(avDemande\(d\.id\), true\)/);
    expect(p).toMatch(/barreAv\(mv\.avancement\)/);
    expect(p).toMatch(/barreAv\(avTemps\(m\.depuis, m\.prevu_s \|\| 300\)\)/);
    expect(s).toMatch(/avancement: avancementPoste\(x\)/);
    expect(lire("outils/voix_libre.py")).toMatch(/voix_libre_avancement\.json/);
  });
});
