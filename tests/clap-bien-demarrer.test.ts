// Clap 2.78 (fabrique-videos/kit) : « Bien démarrer », sept vidéos qui guident le client pas à pas (3 décembre 2026 : « le
// guide doit commencer par faire tous les réglages dans coulisse […] dire aussi de créer les réseaux sociaux au nom de la
// chaîne choisie », « ça doit être détaillé, c'est vraiment fait pour guider les clients au maximum », « la chaîne sera déjà
// créée car le client fait ses choix de style à l'ouverture de Clap »). La vidéo 1 se lance à la première arrivée sur le
// plateau après le lancement de la chaîne ; toutes restent derrière le bouton du haut ; ses réseaux, sa première vidéo et
// publier sont proposés une fois, au moment où ils servent ; Pilote après trois vidéos publiées, seulement avec Clap Pilote.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const page = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8");

/** le bloc du guide de la page, exécuté avec un faux navigateur ; l'ouverture du lecteur est remplacée par un témoin */
function guide(E: any, stock: Record<string, string> = {}, vue = "plateau") {
  const bloc = page.slice(page.indexOf("const GUIDE = ["), page.indexOf("document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#guide').hidden)"));
  const ouverts: number[] = [], toasts: any[] = [];
  const z: any = { hidden: true };
  const $ = (s: string) => (s === "#guide" ? z : s === "#toasts" ? { appendChild: (t: any) => toasts.push(t) } : null);
  const document = { createElement: () => ({ innerHTML: "", querySelector: () => ({}), remove() {} }) };
  const f = new Function("E", "G", "lu", "garder", "$", "document", "h", "setTimeout", "route", "temoin",
    bloc + "\nouvrirGuide = (n) => temoin(n);\nreturn {GUIDE, guideListe, proposerGuide, guideSuivant, momentGuide};");
  const r = f(E, { dialogue: null }, (k: string) => stock[k] ?? null, (k: string, v: string) => { stock[k] = v; }, $, document, (s: string) => s, () => 0,
    () => ({ vue, arg: null }), (n: number) => ouverts.push(n));
  return { ...r, proposer: r.proposerGuide, ouverts, toasts, stock };
}

describe("Bien démarrer", () => {
  it("le bouton est dans la barre du haut, le lecteur et les sept vidéos sont livrés avec Clap", () => {
    expect(page).toContain('id="btn_guide" data-a="ouvrirGuide"');
    expect(page).toContain('<div id="guide" hidden></div>');
    expect(page).toContain("/guide/guide-${g.n}.mp4");
    const serveur = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8");
    expect(serveur).toContain("if (u.pathname.startsWith('/guide/')) return servirFichier(req, res, path.join(ICI, 'guide')");
    for (const n of [1, 2, 3, 4, 5, 6, 7]) {
      const f = path.join(KIT, `app/guide/guide-${n}.mp4`);
      expect(fs.existsSync(f), f).toBe(true);
      expect(fs.statSync(f).size).toBeLessThan(12e6);   // un paquet qui reste léger
    }
    expect(fs.existsSync(path.join(KIT, "app/guide/guide-8.mp4"))).toBe(false);
    // les paquets les emportent (rien dans emballer.sh ne les exclut)
    expect(fs.readFileSync(path.join(KIT, "emballer.sh"), "utf8")).not.toMatch(/'app\/guide|'app\/\*'/);
  });
  it("le guide commence par les réglages des Coulisses, puis le téléphone, puis les réseaux", () => {
    const g = guide({ offre: "pilote" });
    expect(g.GUIDE.map((x: any) => x.titre)).toEqual(["Bienvenue : on règle tout", "Étape 1 · Tes réglages", "Étape 2 · Clap sur ton téléphone",
      "Étape 3 · Tes réseaux", "Étape 4 · Ta première vidéo", "Étape 5 · Publier", "Clap Pilote"]);
  });
  it("rien avant le lancement de la chaîne ; la vidéo 1 à la première arrivée sur le plateau, une seule fois", () => {
    const avant = guide({ offre: "createur", lancee: false, videos: {} });
    avant.proposer(); expect(avant.ouverts).toEqual([]); expect(avant.toasts).toHaveLength(0);
    const ailleurs = guide({ offre: "createur", lancee: true, videos: {} }, {}, "coulisses");
    ailleurs.proposer(); expect(ailleurs.ouverts).toEqual([]);
    const g = guide({ offre: "createur", lancee: true, videos: {} });
    g.proposer(); expect(g.ouverts).toEqual([1]);
    g.stock["clap-guide-ouvert"] = "1";   // ouvrirGuide le note
    g.proposer(); expect(g.ouverts).toEqual([1]);
  });
  it("ensuite, chaque vidéo est proposée une fois, au moment où elle sert", () => {
    const vu = { "clap-guide-ouvert": "1" };
    const moment = (E: any, s: Record<string, string> = {}) => { const g = guide(E, { ...vu, ...s }); g.proposer(); return g.toasts.length ? Object.keys(g.stock).find((k) => k.startsWith("clap-guide-propose-") && !(k in s)) : null; };
    const ch = { existe: false }, cree = { youtube: true };
    expect(moment({ lancee: true, chaine: ch, videos: {} })).toBe("clap-guide-propose-4");                                   // ses réseaux d'abord
    expect(moment({ lancee: true, chaine: ch, videos: {} }, { "clap-guide-propose-4": "1" })).toBe("clap-guide-propose-5"); // puis sa première vidéo
    expect(moment({ lancee: true, chaine: { existe: true }, videos: { a: {} } })).toBe("clap-guide-propose-5");              // chaîne qui existe déjà : pas de réseaux
    expect(moment({ lancee: true, chaine: ch, reseaux_crees: cree, videos: { a: { video: { fichier: "x" } } } })).toBe("clap-guide-propose-6");
    const v = { publiee: "x", video: { fichier: "x" } }, pub = { a: v, b: v, c: v };
    expect(moment({ lancee: true, chaine: ch, reseaux_crees: cree, offre: "pilote", pilote: { actif: false }, videos: pub })).toBe("clap-guide-propose-7");
    expect(moment({ lancee: true, chaine: ch, reseaux_crees: cree, offre: "pilote", pilote: { actif: true }, videos: pub })).toBe(null);
    expect(moment({ lancee: true, chaine: ch, reseaux_crees: cree, offre: "createur", videos: pub })).toBe(null);
    // déjà proposée, ou déjà vue : plus rien
    expect(moment({ lancee: true, chaine: { existe: true }, videos: {} }, { "clap-guide-propose-5": "1" })).toBe(null);
    expect(moment({ lancee: true, chaine: { existe: true }, videos: {} }, { "clap-guide-vu-5": "1" })).toBe(null);
  });
  it("la vidéo Pilote n'est montrée qu'avec Clap Pilote", () => {
    expect(guide({ offre: "createur" }).guideListe().map((x: any) => x.n)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(guide({ offre: "pilote" }).guideListe().map((x: any) => x.n)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(guide({ offre: "createur" }).guideSuivant(6)).toBe(1);
  });
  it("sans un clic juste avant, le navigateur refuse le son : un grand bouton « Regarder » prend le relais", () => {
    expect(page).toContain("v.play().catch(() => { bp.hidden = false; bp.focus(); });");
    expect(page).toContain("▶ Regarder · ${h(g.duree || '1 min')}"); // 1 min pour Bien démarrer, la durée de chaque vidéo d'écran (3.12)
  });
});
