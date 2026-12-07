// Clap 2.99 (fabrique-videos/kit) : des temps justes pour chaque préparation (« Tu dois impérativement faire le nécessaire pour
// le temps indiqué pour les préparations car les clients vont râler », propriétaire, 7 décembre 2026 : sa troupe annonçait
// 5 minutes et restait à « 97 % · plus long que d'habitude » pendant plus d'une heure).
// - la taille du travail (durée de la vidéo, nombre de voix) ;
// - le rythme de l'ordinateur, appris dès le premier travail, pour les travaux jamais faits ici ;
// - de vraies étapes pour la troupe, les voix créées, la bande-annonce, les images de la chaîne et les mascottes ;
// - plus jamais figée : au-delà du temps prévu, la barre monte encore et le temps restant est recalculé.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const S = lire("app/serveur.mjs"), P = lire("app/page.html");
const entre = (t: string, a: string, b: string) => { const i = t.indexOf(a); expect(i, a).toBeGreaterThanOrEqual(0); const j = t.indexOf(b, i); expect(j, b).toBeGreaterThan(i); return t.slice(i, j); };

/** le calcul du serveur, isolé dans un dossier temporaire (jamais les vraies données) */
function monter(opts: {etats?: Record<string, any>, langue?: string, vitesse?: number} = {}) {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-299-"));
  const json = (f: string, x: any) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return x; } };
  const ecrireJson = (f: string, v: any) => { fs.mkdirSync(path.dirname(f), {recursive: true}); fs.writeFileSync(f, JSON.stringify(v)); };
  const dossier = (c: string) => path.join(D, "comptes", c);
  if (opts.vitesse) ecrireJson(path.join(D, "voix-libre.json"), {vitesse: opts.vitesse});
  const bloc = entre(S, "const FICHIER_DUREES", "// ——— le contrôleur :");
  const A = new Function("path", "D", "json", "ecrireJson", "dossier", "voixGratuite", "FICHIER_VOIX_LIBRE", "fs", "lire", "reglagesDe",
    bloc + "\nreturn {avancementPoste, dureePrevue, noterDuree, avancementTemps, barreTemps, tailleTravail, cleDuree, rythmeOrdi, etapesAtelier, dureeAtelierVoix, noterVoixCreee, avCreation};")(
    path, D, json, ecrireJson, dossier, () => false, path.join(D, "voix-libre.json"), fs,
    (c: string) => (opts.etats || {})[c] || {}, () => ({langue: opts.langue || "fr"}));
  return {A, D, dossier, durees: () => json(path.join(D, "durees.json"), {}), ecrire: ecrireJson};
}
const ilYA = (s: number) => new Date(Date.now() - s * 1000).toISOString();

describe("1. la taille du travail", () => {
  it("une vidéo de 5 minutes s'annonce plus longue qu'une vidéo courte, à l'écriture comme au montage", () => {
    const {A} = monter({etats: {c: {videos: {longue: {duree: "min5"}, courte: {duree: "courte"}}, duree_videos: "moyenne"}}});
    const t = (type: string, video?: string, duree?: string) => A.dureePrevue(A.cleDuree({type, compte: "c", video, duree}), A.tailleTravail({type, compte: "c", video, duree}));
    expect(t("monter", "courte")).toBe(540);
    expect(t("monter", "longue")).toBeGreaterThan(540 * 4);              // 0,4 + 0,6 × 270/38
    expect(t("nouvelle_video", undefined, "min5")).toBeGreaterThan(t("nouvelle_video", undefined, "courte") * 2.5);
    expect(t("nouvelle_video")).toBeGreaterThan(t("nouvelle_video", undefined, "courte"));   // sans palier : celui de la chaîne (moyenne)
    expect(t("message")).toBe(120);                                       // un travail sans vidéo garde sa taille 1
  });
  it("le temps noté l'est pour une taille 1 : une vidéo de 5 minutes ne fausse pas la suivante de 30 secondes", () => {
    const {A, durees} = monter({etats: {c: {videos: {l: {duree: "min5"}}}}});
    const taille = A.tailleTravail({type: "monter", compte: "c", video: "l"});
    A.noterDuree("monter", 540 * taille, taille); A.noterDuree("monter", 540 * taille, taille);
    expect(durees().monter).toEqual([540, 540]);
    expect(A.dureePrevue("monter", 1)).toBe(540);
  });
  it("la troupe : en français, des voix prêtes (quelques minutes) ; pour remplacer, ajouter ou une autre langue, une voix créée", () => {
    const fr = monter({vitesse: 10}), en = monter({vitesse: 10, langue: "en"});
    expect(fr.A.cleDuree({type: "troupe_voix", compte: "c"})).toBe("troupe_voix");
    expect(fr.A.cleDuree({type: "troupe_voix", compte: "c", remplacer: "q-x"})).toBe("troupe_voix:creation");
    expect(en.A.cleDuree({type: "troupe_voix", compte: "c"})).toBe("troupe_voix:creation");
    expect(fr.A.dureePrevue("troupe_voix", 4)).toBe(240 * 4);
    // une voix créée : le temps d'une création mesuré sur cet ordinateur (ici d'après sa vitesse : 350 s), plus 30 s pour la ranger
    expect(fr.A.dureePrevue("troupe_voix:creation", 1)).toBe(380);
    expect(en.A.dureePrevue("troupe_voix:creation", 4)).toBe(380 * 4);
    expect(fr.A.cleDuree({type: "voix_gratuites", compte: "c", nombre: 2})).toBe("voix_gratuites:pretes");
    expect(fr.A.cleDuree({type: "voix_gratuites", compte: "c", idee: "une voix d'enfant"})).toBe("voix_gratuites:creation");
  });
});

describe("2. le rythme de l'ordinateur, appris dès le premier travail", () => {
  it("un ordinateur deux fois plus lent : un travail jamais fait ici s'annonce deux fois plus long (calcul et écriture à part)", () => {
    const {A} = monter();
    expect(A.dureePrevue("corriger")).toBe(480);
    A.noterDuree("monter", 1080);                                   // un montage, deux fois plus long que d'habitude
    expect(A.rythmeOrdi("corriger")).toBe(2);
    expect(A.dureePrevue("corriger")).toBe(960);                    // jamais fait ici : au rythme de cet ordinateur
    expect(A.dureePrevue("nouvelle_video")).toBe(480);             // l'écriture (faite par Claude) garde son propre rythme
    A.noterDuree("bande_annonce", 270);                             // une écriture deux fois plus rapide
    expect(A.dureePrevue("tendances")).toBe(150);
  });
  it("un seul travail déjà fait compte tout de suite (mêlé au temps habituel), deux suffisent pour la médiane", () => {
    const {A} = monter();
    A.noterDuree("controle", 900);
    expect(A.dureePrevue("controle")).toBe(Math.round((900 + 300 * 3) / 2));   // le rythme (×3) sert aussi au temps habituel
    A.noterDuree("controle", 600);
    expect(A.dureePrevue("controle")).toBe(900);
  });
  it("un rythme extrême est borné (de 0,3 à 6 fois)", () => {
    const {A} = monter();
    for (let i = 0; i < 3; i++) A.noterDuree("monter", 3.9 * 3600);
    expect(A.rythmeOrdi("monter")).toBe(6);
  });
});

describe("3. de vraies étapes", () => {
  it("la troupe en voix prêtes : voix 1 sur 4, puis chaque voix rangée fait avancer la barre", () => {
    const {A, dossier, ecrire} = monter();
    const p: any = {travail: {type: "troupe_voix", compte: "c"}, depuis: ilYA(20), derniere: "choisit des voix"};
    let a = A.avancementPoste(p);
    expect(a.detail).toBe("voix 1 sur 4");
    for (const id of ["q-a", "q-b"]) ecrire(path.join(dossier("c"), "voix", id, "voix.json"), {id});
    a = A.avancementPoste(p);
    expect(a.detail).toBe("voix 3 sur 4"); expect(a.pct).toBe(5 + Math.round(85 * 2 / 4));
    for (const id of ["q-c", "q-d"]) ecrire(path.join(dossier("c"), "voix", id, "voix.json"), {id});
    expect(A.avancementPoste(p).detail).toBe("je range ta troupe");
  });
  it("une voix qui se crée pour la troupe : son étape, et un temps restant tiré des étapes mesurées ici", () => {
    const {A, dossier, ecrire} = monter({vitesse: 10});
    const p: any = {travail: {type: "troupe_voix", compte: "c", remplacer: "q-x"}, depuis: ilYA(400), derniere: "crée une voix"};
    const t0 = Date.now() / 1000;
    ecrire(path.join(dossier("c"), "voix_creation_avancement.json"), {pid: 7, etape: "essai", essai: 2, essais: 5, quand: t0 - 10});
    const a = A.avancementPoste(p);
    expect(a.detail).toMatch(/nouvel essai \(2 sur 5\)/);
    // vitesse 10 : chargement 110, premier essai 190, essai suivant 40, relecture 50 ; il reste 30 s d'essai, la relecture, 20 s pour finir
    expect(Math.abs(a.restant_s - (40 - 10 + 50 + 20))).toBeLessThanOrEqual(2);
    expect(a.depasse).toBeUndefined();
    // en attente de son tour : pas de compte à rebours qu'on ne peut pas tenir
    ecrire(path.join(dossier("c"), "voix_creation_avancement.json"), {pid: 8, etape: "attente", quand: t0});
    expect(A.avancementPoste(p)).toMatchObject({texte: "en attente", restant_s: null});
  });
  it("une voix créée finie : ses étapes sont notées une seule fois, et servent aux suivantes", () => {
    const {A, durees} = monter({vitesse: 10});
    const now = Date.now() / 1000, p: any = {};
    const et = {pid: 9, etape: "fini", quand: now, etapes: [["chargement", now - 500, null], ["essai", now - 300, 1], ["relecture", now - 60, null], ["fini", now, null]]};
    A.noterVoixCreee(p, et); A.noterVoixCreee(p, et);
    expect(durees()["atelier:chargement"]).toEqual([200]); expect(durees()["atelier:essai1"]).toEqual([240]); expect(durees()["atelier:relecture"]).toEqual([60]);
    expect(A.dureeAtelierVoix()).toBe(500);
  });
  it("la bande-annonce : les couvertures des 3 idées, une à une ; les images de la chaîne : 6 images ; les mascottes : 3", () => {
    const {A, dossier, ecrire} = monter();
    const b: any = {travail: {type: "bande_annonce", compte: "c"}, depuis: ilYA(60), derniere: "dessine"};
    expect(A.avancementPoste(b).detail).toBe("couverture de l’idée 1 sur 3");
    fs.mkdirSync(path.join(dossier("c"), "idees", "i1"), {recursive: true}); fs.writeFileSync(path.join(dossier("c"), "idees", "i1", "couverture.png"), "x");
    let a = A.avancementPoste(b); expect(a.detail).toBe("couverture de l’idée 2 sur 3"); expect(a.pct).toBe(70);
    const r: any = {travail: {type: "images_reseaux", compte: "c"}, depuis: ilYA(60), derniere: "dessine"};
    expect(A.avancementPoste(r).detail).toBe("image 1 sur 6");
    for (const f of ["profil-1.png", "profil-2.png", "banniere-1.png"]) ecrire(path.join(dossier("c"), "reseaux", f), {});
    a = A.avancementPoste(r); expect(a.detail).toBe("image 4 sur 6"); expect(a.pct).toBe(50);
    const m: any = {travail: {type: "creer_style", compte: "c"}, depuis: ilYA(60), derniere: "dessine"};
    ecrire(path.join(dossier("c"), "style", "propositions", "apercu1.png"), {});
    expect(A.avancementPoste(m).detail).toBe("mascotte 2 sur 3");
  });
  it("les commandes qui donnent ces étapes sont reconnues, et la voix créée écrit son étape pendant la troupe", () => {
    expect(S).toMatch(/\[\/noms\\\.py\/, 'vérifie les noms'\], \[\/voix_libre\\\.py\.\*--creer\/, 'crée une voix'\], \[\/voix_libre\\\.py\/, 'choisit des voix'\]/);
    expect(S).toMatch(/if \(d\.type === 'troupe_voix' \|\| d\.type === 'voix_gratuites'\) \{ poste\.avVoix = avCreation\(d\.compte\);/);
    expect(S).toMatch(/CLAP_AVANCEMENT_VOIX: poste\.avVoix/);
    expect(S).toMatch(/noterDuree\(cleDuree\(d\), \(Date\.now\(\) - debut\) \/ 1000, tailleTravail\(d\)\)/);
    expect(lire("outils/voix_libre.py")).toMatch(/avancer\('fini'\)/);
  });
});

describe("4. plus jamais figée", () => {
  it("jusqu'au temps prévu : 2 à 90 % ; au-delà : elle monte encore, sans dépasser 97 %, et le temps restant est recalculé", () => {
    const {A} = monter();
    expect(A.barreTemps(150, 300)).toEqual({pct: 45, restant_s: 150});
    let avant = 0;
    for (const t of [301, 330, 380, 450, 600, 900, 1500]) {
      const b = A.barreTemps(t, 300);
      expect(b.depasse).toBe(true);
      expect(b.pct).toBeGreaterThanOrEqual(avant); expect(b.pct).toBeLessThanOrEqual(97); avant = b.pct;
      expect(b.restant_s).toBeGreaterThanOrEqual(10); expect(b.restant_s).toBeLessThanOrEqual(75);   // paliers d'un quart (75 s)
    }
    expect(A.barreTemps(1500, 300).pct).toBeGreaterThan(A.barreTemps(301, 300).pct);
  });
  it("avec des étapes : au rythme des étapes déjà faites", () => {
    const {A} = monter();
    // un montage prévu à 540 s : l'étape « monte la vidéo » (58 %) atteinte à 600 s, on en est à 650 s
    const p: any = {travail: {type: "monter", compte: "c", video: "v"}, depuis: ilYA(650), derniere: "monte la vidéo", plancher: 58, plancherA: Date.now() - 50000};
    const a = A.avancementPoste(p);
    expect(a.depasse).toBe(true);
    expect(Math.abs(a.restant_s - Math.round(600 / 58 * 42 - 50))).toBeLessThanOrEqual(2);
    expect(a.pct).toBeGreaterThanOrEqual(90); expect(a.pct).toBeLessThanOrEqual(97);
  });
  it("une barre ne recule jamais, même quand une étape plus ancienne revient", () => {
    const {A} = monter();
    const p: any = {travail: {type: "payer_voix", compte: "c", video: "v"}, depuis: ilYA(60), derniere: "monte la vidéo"};
    const a = A.avancementPoste(p).pct; p.derniere = "enregistre la voix";
    expect(A.avancementPoste(p).pct).toBe(a);
  });
  it("la page : même calcul (avTemps), et « plus long que prévu sur cet ordinateur, encore environ N min »", () => {
    const pageAv = new Function(entre(P, "function avTemps(depuis, prevue) {", "\nconst TOURS_CONTROLE") + "\nreturn avTemps;")();
    const {A} = monter();
    for (const t of [10, 150, 299, 320, 700, 2000]) {
      const x = pageAv(new Date(Date.now() - t * 1000).toISOString(), 300), y = A.barreTemps(t, 300);
      expect(Math.abs(x.pct - y.pct)).toBeLessThanOrEqual(1); expect(Math.abs(x.restant_s - y.restant_s)).toBeLessThanOrEqual(2); expect(!!x.depasse).toBe(!!y.depasse);
    }
    const txt = new Function(entre(P, "const restantTxt =", "function barreAv(") + "\nreturn restantAv;")();
    expect(txt({restant_s: 300, depasse: true})).toBe("plus long que prévu sur cet ordinateur, encore environ 5 min");
    expect(txt({restant_s: 300})).toBe("encore 5 min");
    expect(P).toMatch(/\$\{av\.texte \|\| restantAv\(av\)\}/);
  });
  it("le moteur vidéo : son temps est mesuré sur cet ordinateur et envoyé à la page", () => {
    expect(S).toMatch(/noterDuree\(essai \? 'reparation:essai' : 'reparation', \(Date\.now\(\) - new Date\(moteur\.depuis\)\.getTime\(\)\) \/ 1000\)/);
    expect(S).toMatch(/prevu_s: moteur\.travail \? dureePrevue\(moteur\.essai \? 'reparation:essai' : 'reparation'\) : null/);
    expect(P.match(/barreAv\(avTemps\(m\.depuis, m\.prevu_s \|\| 300\)\)/g)?.length).toBe(2);
  });
});
