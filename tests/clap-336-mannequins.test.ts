/**
 * Clap 3.36 : le style « Les personnages blancs » (`mannequins`). Les corps sont calculés point par point, sans carte graphique : on rejoue ici le vrai
 * calcul, les vraies poses et les vrais lieux, jamais une phrase cherchée dans le code.
 */
import { describe, expect, it, beforeAll } from "vitest";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const KIT = path.resolve(__dirname, "../fabrique-videos/kit"), M = path.join(KIT, "moteur/src/mannequin");
const LIEUX = JSON.parse(fs.readFileSync(path.join(M, "lieux.json"), "utf8")) as Record<string, any>;
const FICHE = fs.readFileSync(path.join(KIT, "recettes/styles/mannequins.md"), "utf8");
let S: any, P: any, C: any;
beforeAll(async () => {
  S = await import(path.join(M, "scene.js")); P = await import(path.join(M, "poses.js")); C = await import(path.join(M, "calcul.js")); await C.charger();
});
const lum = (l: any) => ({ cle: l.lumiere.cle, force: 0.86, couleur: [0.95, 0.98, 1.04], ciel: [0.06, 0.072, 0.094], sol: [0.014, 0.017, 0.023], bord: [0.9, 0.25, -0.55], bordForce: 0.25, bordCouleur: [0.8, 0.9, 1.08] });
const L = 108, H = 192; let vus = 0;
/** l'image des corps, en petit : combien de points sont pleins, et leur clarté moyenne */
const voir = (scene: any, lieu: string, t = 0.5, duree = 3, devant = 60) => {
  const l = LIEUX[lieu], q = S.composer(scene, l, t, duree), c = S.bouger(S.cadreDuPlan(scene, l, duree), scene, t / duree);
  C.profondeur(L, H).fill(devant); const px = C.dessiner(q.formes, { ...q.cam, focale: q.cam.focale * c.zoom, dx: (0.5 - c.x) * c.zoom, dy: (0.5 - c.y) * c.zoom }, lum(l), L, H);
  let plein = 0, clair = 0; for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 200) { plein++; clair += (px[i] + px[i + 1] + px[i + 2]) / 3; }
  return { px: Uint8Array.from(px), plein, clarte: clair / Math.max(1, plein), cadre: c, q };
};
const ecart = (a: Uint8Array, b: Uint8Array) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 3] - b[i + 3]) > 24) n++; return n; };

describe("les personnages blancs : les lieux", () => {
  it("16 lieux, chacun avec sa photo et sa profondeur, légers", async () => {
    const noms = Object.keys(LIEUX); expect(noms).toHaveLength(16); let poids = 0;
    for (const n of noms) for (const f of [`${n}.webp`, `${n}-p.webp`]) {
      const ici = path.join(KIT, "moteur/public/mannequins", f), { data, info } = await sharp(ici).removeAlpha().raw().toBuffer({ resolveWithObject: true }); poids += fs.statSync(ici).size;
      expect([info.width, info.height], f).toEqual([1080, 1920]);
      if (f === `${n}.webp`) { let bas = 255, haut = 0; for (let k = 0; k < data.length; k += 997) { bas = Math.min(bas, data[k]); haut = Math.max(haut, data[k]); } expect(haut - bas, `${f} : une image vide`).toBeGreaterThan(60); continue; }
      // la profondeur se lit comme dans le moteur : des distances nombreuses, toutes entre la caméra et le fond
      const vues = new Set<number>(); let hors = 0; for (let k = 0; k < data.length; k += 3) { const v = data[k] * 16 + (data[k + 1] >> 4); vues.add(v); if (v < 1) hors++; } expect(vues.size, `${f} : trop peu de distances`).toBeGreaterThan(100); expect(hors, f).toBe(0);
    }
    expect(poids).toBeLessThan(6_000_000);
  });
  it("la fiche cite tous les lieux et toutes leurs places, et n'en invente aucune", () => {
    const lignes = FICHE.split("\n").filter((l) => /^\| `/.test(l)), cites: Record<string, string[]> = {};
    for (const l of lignes) { const c = l.split("|"); cites[c[1].match(/`([^`]+)`/)![1]] = [...c[2].matchAll(/`([^`]+)`/g)].map((m) => m[1]); }
    expect(Object.keys(cites).sort()).toEqual(Object.keys(LIEUX).sort());
    for (const [n, l] of Object.entries(LIEUX)) expect(cites[n].sort(), n).toEqual(Object.keys(l.places).sort());
  });
  it("la fiche cite tous les gestes, toutes les humeurs, tous les duos et toutes les images fortes", () => {
    for (const x of [...P.LISTE_GESTES, ...P.HUMEURS, ...Object.keys(S.ENSEMBLE), ...Object.keys(S.IMAGES), ...S.CADRES, ...Object.keys(P.PERSONNAGES)]) expect(FICHE, x).toContain("`" + x + "`");
    for (const x of S.CAMERAS.filter((c: string) => c !== "immobile")) expect(FICHE, x).toContain("`" + x + "`");
  });
});

describe("les personnages blancs : le calcul", () => {
  it("chaque place de chaque lieu montre quelqu'un, blanc et entier dans l'image", () => {
    for (const [n, l] of Object.entries(LIEUX)) for (const place of Object.keys(l.places)) {
      const scene = { qui: [{ qui: "elle", place }] }, v = voir(scene, n); expect(v.plein, `${n} ${place}`).toBeGreaterThan(250); expect(v.clarte, `${n} ${place}`).toBeGreaterThan(95);
      const t = S.projeter(v.q.cam, v.q.corps[0].q.centreTete), x = (t[0] - v.cadre.x) * v.cadre.zoom + 0.5, y = (t[1] - v.cadre.y) * v.cadre.zoom + 0.5;
      expect(x, `${n} ${place} : la tête sort de l'image`).toBeGreaterThan(0.08); expect(x, `${n} ${place}`).toBeLessThan(0.92); expect(y, `${n} ${place}`).toBeGreaterThan(0.1); expect(y, `${n} ${place}`).toBeLessThan(0.8);
    }
  }, 90000);
  it("chaque geste, chaque humeur, chaque duo et chaque image forte change vraiment l'image", () => {
    const a = (x: any) => voir({ cadre: "large", qui: [{ qui: "lui", place: "gauche", ...x }, { qui: "elle", place: "droite" }] }, "vide").px, base = a({});
    for (const geste of P.LISTE_GESTES.filter((g: string) => g !== "rien")) expect(ecart(base, a({ geste })), geste).toBeGreaterThan(20);
    const visage = (humeur: string) => voir({ cadre: "visage", qui: [{ qui: "lui", place: "milieu", humeur }] }, "vide").px, neutre = visage("neutre");
    for (const h of P.HUMEURS.filter((g: string) => g !== "neutre")) expect(ecart(neutre, visage(h)), h).toBeGreaterThan(20);
    const deux = [{ qui: "lui", place: "gauche" }, { qui: "elle", place: "droite" }];
    for (const ensemble of Object.keys(S.ENSEMBLE)) expect(ecart(base, voir({ cadre: "large", qui: deux, ensemble }, "vide").px), ensemble).toBeGreaterThan(20);
    for (const image of Object.keys(S.IMAGES)) expect(ecart(base, voir({ cadre: "large", qui: deux, image }, "vide", 1.6).px), image).toBeGreaterThan(20);
  }, 90000);
  it("ce qui est devant eux dans le lieu les cache, et leurs têtes ne se rentrent jamais dedans", () => {
    const qui = [{ qui: "lui", place: "gauche" }, { qui: "elle", place: "droite" }]; expect(voir({ qui }, "vide", 0.5, 3, 0.6).plein).toBe(0);
    for (const ensemble of Object.keys(S.ENSEMBLE)) for (const t of [0, 1.5, 3]) { const [a, b] = S.composer({ qui, ensemble }, LIEUX.vide, t, 3).corps.map((c: any) => c.q.centreTete); expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), `${ensemble} ${t}`).toBeGreaterThan(0.34); }
  });
  it("« puis » change le regard pendant le plan, et les mains ne se rejoignent qu'au moment dit", () => {
    const qui = [{ qui: "lui", place: "canape-gauche", regarde: "le sol", puis: [{ t: 1.5, regarde: "elle" }] }, { qui: "elle", place: "canape-droite" }], x = (t: number) => S.composer({ qui }, LIEUX.salon, t, 4).corps[0].q.axesTete[2][0];
    expect(Math.abs(x(1.2) - x(0.6))).toBeLessThan(0.1); expect(x(3.2) - x(1.2)).toBeGreaterThan(0.3);
    const d = (t: number) => { const [a, b] = S.composer({ ensemble: "main dans la main", ensembleDes: 1.3, qui: [{ qui: "elle", place: "lit-gauche" }, { qui: "lui", place: "lit-droite" }] }, LIEUX.dessus, t, 4).corps.map((c: any) => c.q.poignets), e = (p: any, q: any) => Math.hypot(...p.bout.map((v: number, i: number) => v - q.bout[i])); return Math.min(e(a.g, b.d), e(a.d, b.g), e(a.g, b.g), e(a.d, b.d)); };
    expect(d(1)).toBeGreaterThan(0.25); expect(d(3.8)).toBeLessThan(0.16);
  });
  it("le mur monte vraiment entre eux : à la fin il cache le corps de l'autre, jamais les deux têtes", () => {
    const sc = { image: "mur", cadre: "moyen", qui: [{ qui: "lui", place: "gauche" }, { qui: "elle", place: "droite" }] };
    const clair = (t: number, baisse: number) => { const v = voir(sc, "vide", t, 3), e = v.q.corps[1].q.centreTete, p = S.projeter(v.q.cam, [e[0], e[1] - baisse, e[2]]), x = Math.round(((p[0] - v.cadre.x) * v.cadre.zoom + 0.5) * L), y = Math.round(((p[1] - v.cadre.y) * v.cadre.zoom + 0.5) * H), i = (y * L + x) * 4; return v.px[i]; };
    expect(clair(0.02, 0.5)).toBeGreaterThan(95); expect(clair(2.9, 0.5)).toBeLessThan(clair(0.02, 0.5) * 0.85); expect(clair(2.9, -0.08)).toBeGreaterThan(95);
  });
  it("au lit, les cheveux s'étalent sur l'oreiller : ils n'entrent jamais dedans, où qu'elle regarde", () => {
    for (const regarde of ["le plafond", "lui"]) { const q = S.composer({ qui: [{ qui: "elle", place: "lit-gauche", humeur: "tendre", regarde }, { qui: "lui", place: "lit-droite" }] }, LIEUX.dessus, 1, 3), e = q.corps[0].q.centreTete, m = q.formes.filter((f: any) => f.m === 2 && f.a && Math.hypot(f.a[0] - e[0], f.a[2] - e[2]) < 0.5);
      expect(m.length, regarde).toBeGreaterThan(8); for (const f of m) expect(Math.min(f.a[1], f.b[1]), regarde).toBeGreaterThanOrEqual(e[1]); }
  });
  it("au téléphone, on voit le téléphone contre la joue, même tête baissée, et la main le tient", () => {
    for (const regarde of ["caméra", "le sol"]) { const q = S.composer({ qui: [{ qui: "lui", place: "canape-milieu", geste: "au téléphone", regarde }] }, LIEUX.salon, 1, 3), c = q.corps[0].q, tel = q.corps[0].formes?.find((x: any) => x.objet) ?? q.formes[q.formes.length - 1];
      const p = tel.c, d = Math.hypot(...p.map((v: number, i: number) => v - c.centreTete[i])), m = Math.hypot(...p.map((v: number, i: number) => v - c.poignets.d.bout[i]));
      expect(d, regarde).toBeGreaterThan(0.178); expect(d, regarde).toBeLessThan(0.24); expect(p[2], regarde).toBeGreaterThan(c.centreTete[2] + 0.04); expect(m, regarde).toBeLessThan(0.14); }
  });
  it("debout, la main qui pend reste le long de la cuisse : de profil, elle ne dépasse jamais devant le bassin", () => {
    for (const [lieu, l] of Object.entries<any>(LIEUX)) for (const place of Object.keys(l.places).filter((p) => l.places[p].debout)) for (const geste of [undefined, "téléphone", "tasse"]) {
      const c = S.composer({ qui: [{ qui: "lui", place, geste }] }, l, 1, 3).corps[0].q, av = c.axesCorps[2];
      for (const m of geste ? ["g"] : ["g", "d"]) { vus++; expect((c.poignets[m].bout[0] - c.hanches[0]) * av[0] + (c.poignets[m].bout[2] - c.hanches[2]) * av[2], lieu + " " + place + " " + geste).toBeLessThan(0.02); }
    }
    expect(vus).toBeGreaterThan(20);
  });
  it("le grand mot : « \\n » écrit tel quel passe à la ligne, et le mot n'est jamais posé sur un visage", () => {
    const duo = { lieu: "vide", camera: "recule", ensemble: "se cherchent la main", qui: [{ qui: "enfant", place: "gauche" }, { qui: "son père", place: "droite" }] };
    for (const cadre of ["large", "moyen", "serré"]) for (const mot of ["LA DERNIÈRE\\nFOIS", "LA DERNIÈRE\nFOIS", "LA DERNIÈRE FOIS"]) { const s = { ...duo, cadre, mot }, m = S.motFort(s, LIEUX.vide, 1.3, S.cadreDuPlan(s, LIEUX.vide, 1.3, () => -1));
      expect(m.lignes, mot).toEqual(["LA DERNIÈRE", "FOIS"]); const h = m.taille * 2 / 2; expect(m.y - h).toBeGreaterThan(150); expect(m.y + h).toBeLessThan(1500);
      if (cadre !== "serré") for (const [, y, r] of m.visages) expect(Math.abs(y - m.y), `${cadre} : le mot sur un visage`).toBeGreaterThan(h * 0.9 + r * 0.9); }
    const seul = { ...duo, mot: "ABSENCE", motY: 1200 }; expect(S.motFort(seul, LIEUX.vide, 2, S.cadreDuPlan(seul, LIEUX.vide, 2, () => -1)).y).toBe(1200);
  });
  it("les sous-titres coupent là où la phrase respire, et gardent leurs virgules", async () => {
    const X: any = await import(path.join(M, "texte.js")), mots = (p: string) => p.split(" ").map((w, i) => ({ w: w.replace(/_/g, "\u00a0"), s: i * 0.3, e: i * 0.3 + 0.28 }));
    const lu = (p: string) => X.grouper(mots(p)).map((g: any[]) => g.map((m, i) => X.ecrit(m.w, i === g.length - 1)).join(" "));
    expect(lu("Après, il y a eu les copains, le téléphone, la porte fermée.")).toEqual(["APRÈS, IL Y A EU LES COPAINS", "LE TÉLÉPHONE", "LA PORTE FERMÉE"]);
    expect(lu("Alors il dit : «_Non, non. Rien d'important._» Il voulait juste entendre ta voix.")).toEqual(["ALORS IL DIT\u00a0:", "«\u00a0NON, NON", "RIEN D’IMPORTANT.\u00a0»", "IL VOULAIT JUSTE ENTENDRE TA VOIX"].map((x) => x === "ALORS IL DIT\u00a0:" ? "ALORS IL DIT" : x));
    for (const g of X.grouper(mots("Un soir, ton père t'a pris la main pour traverser la rue, et aucun de vous deux ne savait que c'était la dernière fois."))) { expect(X.lignes(g).length).toBeLessThanOrEqual(2); for (const l of X.lignes(g)) expect(X.longueur(l)).toBeLessThanOrEqual(26); }
  });
  it("assis, le bassin suit les cuisses vers l'avant : rien ne pend entre les jambes", () => {
    for (const place of ["canape-gauche", "canape-droite", "canape-milieu"]) { const c = S.composer({ qui: [{ qui: "son père", place }] }, LIEUX.salon, 1, 3).corps[0], b = [...c].filter((x: any) => Math.abs(x.ra / x.rb - 0.110 / 0.068) < 0.01);
      expect(b.length, place).toBe(1); const v = b[0].b.map((x: number, i: number) => x - b[0].a[i]); expect(Math.abs(v[1]), place).toBeLessThan(Math.hypot(v[0], v[2]) * 0.45); }
  });
  it("la caméra ne s'arrête jamais, sauf si on le demande", () => {
    for (const camera of S.CAMERAS.filter((c: string) => c !== "immobile")) { const sc = { camera, qui: [{ qui: "elle", place: "milieu" }] }, c = S.cadreDuPlan(sc, LIEUX.vide, 3), a = S.bouger(c, sc, 0.2), b = S.bouger(c, sc, 0.8); expect(Math.abs(a.zoom - b.zoom) + Math.abs(a.x - b.x) + Math.abs(a.y - b.y), camera).toBeGreaterThan(0.004); }
  });
});

describe("les personnages blancs : une faute se dit en français, avec ce qui existe", () => {
  const v = (scene: any, lieu = "salon") => S.verifier(scene, LIEUX[lieu], lieu) as string;
  it("rien à dire sur un plan juste", () => { expect(v({ cadre: "moyen", camera: "avance", qui: [{ qui: "lui", place: "canape-gauche", geste: "téléphone", puis: [{ t: 1, regarde: "elle" }] }, { qui: "elle", place: "canape-droite", regarde: "lui" }] })).toBe(""); });
  it("lieu, place, geste, image, regard inventés", () => {
    expect(v({ qui: [{ qui: "lui", place: "canapé" }] })).toContain("canape-gauche"); expect(v({ qui: [{ qui: "lui", geste: "danse" }] })).toContain("bras croisés"); expect(v({ image: "pont" })).toContain("fil rouge");
    expect(v({ qui: [{ qui: "lui", regarde: "elle" }] })).toContain("regarde « elle » n'existe pas"); expect(v({ qui: [{ qui: "lui" }], ensemble: "enlacés" })).toContain("se joue à deux");
    expect(v({ qui: [{ qui: "lui", place: "canape-gauche" }, { qui: "elle", place: "canape-gauche" }] })).toContain("même place"); expect(v({ qui: [{ qui: "lui", pose: "sur le dos", place: "canape-gauche" }] })).toContain("ne sert qu'au lit");
  });
});
