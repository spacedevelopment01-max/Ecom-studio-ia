/**
 * DANS LA CARTE DU PROJET, RIEN NE S'ÉCRIT SUR AUTRE CHOSE (24 décembre 2026) : en « Grand écran », le nom de l'étoile « Le site » passait sous le
 * titre « Ton projet ». Le vrai moteur du ciel tourne ici sans navigateur, avec les tailles relevées dans le vrai Studio, pour quarante constellations.
 */
import fs from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import { formeDe, formeUnique, type Forme } from "@/lib/ciel/forme";
import { ETOILES } from "@/lib/ciel/visite";
import { placesAccueil } from "@/lib/ciel/vue";
import { dansLeCadre, decalageLibre, placerDeLoin, zoneDeLaPastille, type NomVuDeLoin, type Zone } from "@/components/studio/ciel/etiquettes";
import { monterCiel } from "@/components/studio/ciel/moteur";

type Cadre = [x: number, y: number, w: number, h: number];
/** La carte, son titre, ses boutons du haut, les boutons de vue, et la taille des noms : relevés sur téléphone, tablette et ordinateur. */
const LARGES = [125, 68, 69, 65, 65, 104, 118, 82, 88], SERRES = [115, 63, 64, 63, 63, 96, 110, 80, 82];
const ECRANS: { ecran: string; W: number; H: number; titre: Cadre; outils: Cadre; vue: [x0: number, y: number, pas: number, h: number]; noms: number[]; h: number }[] = [
  { ecran: "téléphone étroit", W: 340, H: 600, titre: [16, 20, 101, 25], outils: [204, 13, 120, 40], vue: [114, 512, 44, 36], noms: SERRES, h: 36 },
  { ecran: "téléphone", W: 358, H: 600, titre: [16, 20, 101, 25], outils: [222, 13, 120, 40], vue: [132, 512, 44, 36], noms: SERRES, h: 36 },
  { ecran: "petit ordinateur, SINA à côté", W: 524, H: 493, titre: [20, 22, 131, 32], outils: [305, 18, 199, 40], vue: [298, 405, 44, 36], noms: SERRES, h: 36 },
  { ecran: "ordinateur, SINA à côté", W: 684, H: 643, titre: [26, 24, 156, 39], outils: [459, 23, 199, 40], vue: [458, 555, 44, 36], noms: SERRES, h: 36 },
  { ecran: "petit ordinateur, grand écran", W: 723, H: 618, titre: [27, 25, 165, 41], outils: [497, 25, 199, 40], vue: [250, 513, 46, 40], noms: LARGES, h: 38 },
  { ecran: "ordinateur, grand écran", W: 825, H: 704, titre: [31, 28, 189, 47], outils: [594, 31, 199, 40], vue: [300, 590, 46, 40], noms: LARGES, h: 38 },
  { ecran: "grand ordinateur, grand écran", W: 911, H: 752, titre: [35, 31, 208, 52], outils: [677, 37, 199, 40], vue: [343, 630, 46, 40], noms: LARGES, h: 38 },
];
afterEach(() => vi.unstubAllGlobals());

/** Un pinceau qui ne dessine rien : seule la place des noms compte. */
const pinceau = () => new Proxy({} as Record<string, unknown>, {
  get: (o, k: string) => k in o ? o[k] : /^create(Linear|Radial|Conic)Gradient$/.test(k) ? () => ({ addColorStop() {} }) : k === "createImageData" || k === "getImageData" ? (...a: number[]) => { const [w, h] = a.length > 2 ? a.slice(2) : a; return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; } : k === "measureText" ? () => ({ width: 40 }) : () => undefined,
  set: (o, k: string, v) => { o[k] = v; return true; },
});
const toile = () => ({ width: 0, height: 0, getContext: (() => { let p: unknown; return () => (p ??= pinceau()); })(), addEventListener() {}, removeEventListener() {}, setPointerCapture() {} });
const cadre = ([x, y, w, h]: Cadre) => ({ left: x, top: y, right: x + w, bottom: y + h, width: w, height: h });
/** Un élément posé par le moteur : il retient ce que le moteur lui écrit. */
const element = (w: number, h: number, plus: object = {}) => {
  const vars: Record<string, string> = {};
  return { offsetWidth: w, offsetHeight: h, hidden: false, dataset: {} as Record<string, string>, style: { transform: "", opacity: "", setProperty: (k: string, v: string) => { vars[k] = v; }, getPropertyValue: (k: string) => vars[k] ?? "" }, vars, matches: () => false, getBoundingClientRect: () => cadre([0, 0, w, h]), firstElementChild: null as any, ...plus };
};

function carte(forme: Forme, e: (typeof ECRANS)[number], lune: boolean) {
  let suite: ((ms: number) => void) | null = null, ms = 0;
  const cv = toile(), etoiles = e.noms.map((w, i) => element(0, 0, { firstElementChild: element(w, e.h), dataset: { etoile: String(i) } })), nom = element(0, 0, { firstElementChild: element(76, 30), dataset: { astre: "p", type: "nom" } }), laLune = element(0, 0, { firstElementChild: element(150, 38) });
  const titre = element(e.titre[2], e.titre[3], { getBoundingClientRect: () => cadre(e.titre) }), outils = element(e.outils[2], e.outils[3], { getBoundingClientRect: () => cadre(e.outils) });
  const vues = [0, 1, 2, 3, 4].map((i): Cadre => [e.vue[0] + i * e.vue[2], e.vue[1], 40, e.vue[3]]), boutonsDeVue = vues.map((c) => element(c[2], c[3], { getBoundingClientRect: () => cadre(c) }));
  vi.stubGlobal("document", { createElement: toile, addEventListener() {}, removeEventListener() {}, hidden: false });
  vi.stubGlobal("window", { devicePixelRatio: 1, setTimeout: () => 1, clearTimeout() {}, addEventListener() {}, removeEventListener() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("requestAnimationFrame", (f: (ms: number) => void) => { suite = f; return 1; });
  vi.stubGlobal("cancelAnimationFrame", () => { suite = null; });
  vi.stubGlobal("performance", { now: () => ms });
  for (const n of ["ResizeObserver", "IntersectionObserver"]) vi.stubGlobal(n, class { observe() {} disconnect() {} });
  const racine: any = {
    dataset: { mise: "projet" }, toggleAttribute() {}, setAttribute() {}, addEventListener() {}, removeEventListener() {}, getBoundingClientRect: () => cadre([0, 0, e.W, e.H]),
    closest: (s: string) => (s === ".cs-panorama" ? { querySelectorAll: (q: string) => [...(q.includes("h2") ? [titre] : []), ...(q.includes(".cs-tools") ? [outils] : [])] } : null),
    querySelector: (s: string) => (s === "canvas" ? cv : s === "[data-lune]" && lune ? laLune : null),
    querySelectorAll: (s: string) => (s === "[data-etoile]" ? etoiles : s === "[data-astre]" ? [nom] : s.includes(".ciel-vue") ? boutonsDeVue : []),
  };
  const c = monterCiel(racine, { astres: [{ id: "p", type: "moi" as const, x: 0, y: 0, couleurs: null, forme, etats: [] }], sina: null, ...(lune ? { vie: { lune: { part: 0.6, atteinte: false, dit: "2 168 € encaissés sur 3 000 €" } } } : {}) } as never, { leger: true });
  for (let i = 0; i < 6; i++) { ms += 16; const f = suite!; suite = null; f(ms); }
  const lieu = (b: any): [number, number] => { const m = /translate3d\(([-\d.]+)px,([-\d.]+)px/.exec(b.style.transform)!; return [Number(m[1]), Number(m[2])]; };
  const poses = etoiles.map((b, i): { quoi: string; c: Cadre } => { const [x, y] = lieu(b), s = b.firstElementChild!; return { quoi: `étoile ${i + 1}`, c: [x + parseFloat(s.vars["--dx"]), y + parseFloat(s.vars["--dy"]), s.offsetWidth, s.offsetHeight] }; });
  if (lune) { const [x, y] = lieu(laLune), r = parseFloat(laLune.vars["--r"]); poses.push({ quoi: "lune", c: [x - r, y - r, r * 2, r * 2] }, { quoi: "nom de la lune", c: [x - 75, y + r + 5, 150, 38] }); }
  // Le soleil du projet : son nom s'écrit douze points sous lui.
  const [sx, sy] = lieu(nom), soleil: Cadre = [sx - 9, sy - 34, 18, 18];
  c.detruire();
  return { poses, soleil, fixes: [{ quoi: "titre", c: e.titre }, { quoi: "boutons du haut", c: e.outils }, ...vues.map((v, i) => ({ quoi: `bouton de vue ${i + 1}`, c: v }))] };
}
const dessus = (a: Cadre, b: Cadre) => Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]) > 1;

it.each(ECRANS.flatMap((e) => [false, true].map((lune) => ({ ...e, lune, nom: `${e.ecran}${lune ? ", avec la lune de l'objectif" : ""}` }))))("$nom : aucun nom sur le titre, sur un bouton ou sur un autre nom", (e) => {
  const mal: string[] = [];
  for (let k = 0; k < 40; k++) {
    const { poses, fixes, soleil } = carte(formeUnique(`noms-${k}`, []).forme, e, e.lune);
    poses.forEach((a, i) => {
      for (const f of fixes) if (dessus(a.c, f.c)) mal.push(`${k} : ${a.quoi} sur ${f.quoi}`);
      if (a.quoi.includes("lune") && dessus(a.c, soleil)) mal.push(`${k} : ${a.quoi} sur le soleil`);
      for (const b of poses.slice(0, i)) if (dessus(a.c, b.c) && !(a.quoi.includes("lune") && b.quoi.includes("lune"))) mal.push(`${k} : ${a.quoi} sur ${b.quoi}`);
      if (a.c[0] < 0 || a.c[1] < 0 || a.c[0] + a.c[2] > e.W || a.c[1] + a.c[3] > e.H) mal.push(`${k} : ${a.quoi} hors de la carte`);
    });
  }
  expect(mal).toEqual([]);
}, 60_000);

it("le chiffre d'une petite étoile (« 2 demandes ») garde sa place : aucun nom d'étape ne s'écrit dessous", () => {
  // `.ciel-sat` : trente points autour de l'étoile ; son chiffre est à dix-huit points de sa gauche et quatre au-dessus d'elle.
  const css = fs.readFileSync("src/components/studio/ciel/ciel.css", "utf8"), z = zoneDeLaPastille({ x: 500, y: 300 }, 16);
  expect(css).toContain(".ciel-sat { position: absolute; left: 0; top: 0; width: 30px; height: 30px; margin: -15px 0 0 -15px;");
  expect(css).toContain(".ciel-sat > i { position: absolute; left: 18px; top: -4px; min-width: 16px; height: 16px;");
  const chiffre = { x: 500 - 15 + 18, y: 300 - 15 - 4, w: 16, h: 16 };
  expect(z.x < chiffre.x && z.y < chiffre.y && z.x + z.w > chiffre.x + chiffre.w && z.y + z.h > chiffre.y + chiffre.h).toBe(true);
  expect(fs.readFileSync("src/components/studio/ciel/moteur.ts", "utf8")).toMatch(/zoneAutour\(p, 6\), point: true \}\)\), \.\.\.pastilles,/);
});

it("un nom ancré près du bord glisse vers l'intérieur au lieu d'être coupé, sans jamais sauter, et part avec son étoile", () => {
  for (const [largeur, demi] of [[390, 113], [390, 75], [820, 140], [1440, 118]] as const) {
    let avant = dansLeCadre(-260, demi, largeur);
    for (let x = -259; x <= largeur + 260; x++) {
      const y = dansLeCadre(x, demi, largeur);
      if (x >= 0 && x <= largeur) { expect(y - demi, `${x} sur ${largeur}`).toBeGreaterThanOrEqual(8); expect(y + demi, `${x} sur ${largeur}`).toBeLessThanOrEqual(largeur - 8); }
      expect(Math.abs(y - avant)).toBeLessThanOrEqual(2);
      avant = y;
    }
    // L'étoile sortie de l'écran, son nom n'y reste pas collé.
    expect(dansLeCadre(-200, demi, largeur) + demi).toBeLessThan(0); expect(dansLeCadre(largeur + 200, demi, largeur) - demi).toBeGreaterThan(largeur);
    // Au milieu, il reste sous son étoile.
    expect(dansLeCadre(largeur / 2, demi, largeur)).toBe(largeur / 2);
  }
  expect(dansLeCadre(20, 0, 390)).toBe(20);
});

/** « Tes constellations » (24 décembre 2026) : la phrase du mois s'écrivait sur le nom d'un projet, un autre nom était coupé par le bord du téléphone, un troisième passait sous les boutons. */
const zone = ([x, y, w, h]: Cadre): Zone => ({ x, y, w, h }), sur = (a: Zone, b: Zone) => dessus([a.x, a.y, a.w, a.h], [b.x, b.y, b.w, b.h]);
/** Ce qui est posé sur le ciel de l'accueil : le titre, « Liste de mes projets », « À la une », l'annonce du moment et les boutons, relevés dans le vrai Studio. */
const ACCUEILS: { ecran: string; W: number; H: number; vue: Cadre; fixes: Cadre[] }[] = [
  { ecran: "téléphone", W: 390, H: 735, vue: [32, 515, 326, 133], fixes: [[16, 14, 230, 126], [206, 16, 168, 40], [16, 152, 358, 44], [16, 206, 292, 18], [53, 515, 38, 38], [98, 515, 38, 38], [143, 515, 38, 38], [188, 515, 38, 38], [235, 515, 100, 38], [32, 561, 219, 38], [257, 561, 102, 38], [98, 610, 38, 38], [145, 610, 146, 38]] },
  { ecran: "petit ordinateur", W: 1024, H: 703, vue: [784, 270, 220, 409], fixes: [[24, 20, 260, 110], [840, 16, 168, 40], [822, 70, 182, 100], [24, 661, 294, 18], [964, 270, 40, 40], [964, 316, 40, 40], [964, 362, 40, 40], [964, 408, 40, 40], [903, 455, 101, 40], [784, 501, 220, 40], [808, 547, 196, 40], [964, 593, 40, 40], [856, 639, 148, 40]] },
  { ecran: "ordinateur", W: 1440, H: 835, vue: [1200, 403, 220, 409], fixes: [[24, 20, 260, 110], [1256, 16, 168, 40], [1238, 70, 182, 100], [24, 793, 294, 18], [1380, 403, 40, 40], [1380, 449, 40, 40], [1380, 495, 40, 40], [1380, 541, 40, 40], [1319, 587, 101, 40], [1200, 633, 220, 40], [1224, 679, 196, 40], [1380, 725, 40, 40], [1272, 771, 148, 40]] },
];

function accueil(e: (typeof ACCUEILS)[number], n: number, tirage: number, grande: boolean) {
  let suite: ((ms: number) => void) | null = null, ms = 0;
  const ids = Array.from({ length: n }, (_, i) => `projet-${tirage}-${i}`), places = placesAccueil(ids), largeurs = [96, 121, 78, 262, 143, 88, 176, 104, 70, 210];
  const nom = (id: string, type: string, w: number) => element(0, 0, { firstElementChild: element(w, 24), dataset: { astre: id, type } }), noms = [nom("nouveau", "nouveau", 116), ...ids.map((id, i) => nom(id, "mien", largeurs[(i + tirage) % largeurs.length]))];
  const mois = element(240, 42, { textContent: "La constellation de décembre", childNodes: [{ nodeType: 3 }], dataset: { x: "310", y: "-520" } });
  const cv = toile(), boutons = e.fixes.map((c) => element(c[2], c[3], { getBoundingClientRect: () => cadre(c) }));
  vi.stubGlobal("document", { createElement: toile, addEventListener() {}, removeEventListener() {}, hidden: false, createRange: () => ({ selectNodeContents() {}, getClientRects: () => [{ width: 226 }] }) });
  vi.stubGlobal("window", { devicePixelRatio: 1, setTimeout: () => 1, clearTimeout() {}, addEventListener() {}, removeEventListener() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("requestAnimationFrame", (f: (ms: number) => void) => { suite = f; return 1; });
  vi.stubGlobal("cancelAnimationFrame", () => { suite = null; });
  vi.stubGlobal("performance", { now: () => ms });
  for (const x of ["ResizeObserver", "IntersectionObserver"]) vi.stubGlobal(x, class { observe() {} disconnect() {} });
  const racine: any = {
    dataset: { accueil: "projets" }, toggleAttribute() {}, setAttribute() {}, addEventListener() {}, removeEventListener() {}, getBoundingClientRect: () => cadre([0, 0, e.W, e.H]), closest: () => null, parentElement: null,
    querySelector: (s: string) => (s === "canvas" ? cv : s === ".ciel-vue" ? { getBoundingClientRect: () => cadre(e.vue) } : null),
    querySelectorAll: (s: string) => (s === "[data-astre]" ? noms : s === "[data-monde]" ? (grande ? [mois] : []) : s.includes(".ciel-vue") ? boutons : []),
  };
  const c = monterCiel(racine, { astres: [{ id: "nouveau", type: "nouveau" as const, x: 0, y: 0, couleurs: null, forme: formeUnique("nouveau", []).forme, etats: [] }, ...ids.map((id) => ({ id, type: "mien" as const, ...places[id], couleurs: null, forme: formeUnique(id, []).forme, etats: [] }))], sina: null } as never, {} as never);
  for (let i = 0; i < 4; i++) { ms += 16; const f = suite!; suite = null; f(ms); }
  const lieu = (b: any): [number, number] => { const m = /translate3d\(([-\d.]+)px,([-\d.]+)px/.exec(b.style.transform)!; return [Number(m[1]), Number(m[2])]; };
  const ecrits = noms.filter((x: any) => !x.hidden && x.style.visibility !== "hidden").map((x: any) => { const [X, Y] = lieu(x), s = x.firstElementChild; return { quoi: x.dataset.astre as string, z: { x: X + 8 - s.offsetWidth / 2, y: Y + 4, w: s.offsetWidth, h: s.offsetHeight } }; });
  if (grande && !mois.hidden) { const [X, Y] = lieu(mois); ecrits.push({ quoi: "constellation du mois", z: { x: X - 113, y: Y, w: 226, h: 42 } }); }
  c.detruire();
  return ecrits;
}

it.each(ACCUEILS)("Tes constellations, $ecran : aucun nom sur un autre, sur le titre ou sur un bouton, aucun coupé, de un à dix projets", (e) => {
  const mal: string[] = []; let ecrits = 0, prevus = 0;
  for (const n of [1, 2, 3, 5, 9, 10]) for (let tirage = 0; tirage < 8; tirage++) for (const grande of [false, true]) {
    const l = accueil(e, n, tirage, grande);
    prevus += n + 1; ecrits += l.filter((x) => x.quoi !== "constellation du mois").length;
    l.forEach((a, i) => {
      if (a.z.x < 0 || a.z.y < 0 || a.z.x + a.z.w > e.W || a.z.y + a.z.h > e.H) mal.push(`${n}/${tirage} : ${a.quoi} coupé`);
      for (const f of e.fixes) if (sur(a.z, zone(f))) mal.push(`${n}/${tirage} : ${a.quoi} sur ${f}`);
      for (const b of l.slice(0, i)) if (sur(a.z, b.z)) mal.push(`${n}/${tirage} : ${a.quoi} sur ${b.quoi}`);
    });
  }
  expect(mal).toEqual([]);
  // Presque tous se lisent dès l'arrivée ; un nom sans place attend qu'on s'approche.
  expect(ecrits / prevus).toBeGreaterThan(e.W < 720 ? 0.8 : 0.97);
}, 120_000);

it("un nom garde son côté tant qu'il y tient, et le nom du mois descend ou monte pour ne rien recouvrir", () => {
  const n: NomVuDeLoin = { x: 200, y: 200, rayon: 8, w: 100, h: 24 };
  expect(placerDeLoin([n], [], 800, 600)[0]).toEqual({ x: 150, y: 224, cote: "dessous" });
  expect(placerDeLoin([n], [{ x: 100, y: 215, w: 200, h: 60 }], 800, 600)[0]!.cote).toBe("dessus");
  expect(placerDeLoin([{ ...n, cote: "dessus" }], [], 800, 600)[0]!.cote).toBe("dessus");
  // Tout est pris autour : il attend ; hors de l'écran aussi.
  expect(placerDeLoin([n], [{ x: 0, y: 0, w: 800, h: 600 }], 800, 600)).toEqual([null]); expect(placerDeLoin([{ ...n, x: -20 }], [], 800, 600)).toEqual([null]);
  expect(decalageLibre({ x: 0, y: 100, w: 200, h: 40 }, [], 600)).toBe(0); expect(decalageLibre({ x: 0, y: 100, w: 200, h: 40 }, [{ x: 50, y: 90, w: 80, h: 24 }], 600)).toBe(20);
  expect(decalageLibre({ x: 0, y: 100, w: 200, h: 40 }, [{ x: 0, y: 0, w: 300, h: 600 }], 600)).toBeNull();
});

/**
 * LE CIEL D'UN NOUVEAU CLIENT (27 décembre 2026) : à 360×640 et 375×667, « La publicité » s'écrivait sous « Nouveau projet » et « La communication » sur « Dans la durée »,
 * dès le premier écran. Tailles et places relevées dans le vrai Studio, pendant la visite guidée puis après elle.
 */
const UNE_LIGNE = [115, 63, 64, 53, 39, 96, 110, 69, 82], DEUX_LIGNES = [115, 68, 68, 68, 68, 96, 110, 69, 82];
const ARRIVEES: { ecran: string; W: number; H: number; noms: number[]; h: number; centre: [number, number]; fixes: Cadre[]; serre: boolean }[] = [
  { ecran: "320×568, la visite", W: 320, H: 503, noms: UNE_LIGNE, h: 15, centre: [133, 31], serre: true, fixes: [[16, 14, 241, 67], [16, 293, 288, 200]] },
  { ecran: "320×568, après elle", W: 320, H: 503, noms: UNE_LIGNE, h: 15, centre: [133, 31], serre: true, fixes: [[16, 14, 241, 67], [16, 424, 288, 63], [18, 329, 40, 40], [64, 329, 40, 40], [110, 329, 80, 40], [196, 329, 107, 40], [63, 375, 40, 40], [109, 375, 148, 40]] },
  { ecran: "360×640, la visite", W: 360, H: 575, noms: UNE_LIGNE, h: 15, centre: [133, 31], serre: true, fixes: [[16, 14, 241, 67], [16, 430, 328, 135]] },
  { ecran: "360×640, après elle", W: 360, H: 575, noms: UNE_LIGNE, h: 15, centre: [133, 31], serre: true, fixes: [[16, 14, 241, 67], [16, 496, 328, 63], [15, 401, 40, 40], [61, 401, 40, 40], [107, 401, 80, 40], [193, 401, 107, 40], [305, 401, 40, 40], [106, 447, 148, 40]] },
  { ecran: "375×667, la visite", W: 375, H: 602, noms: UNE_LIGNE, h: 15, centre: [133, 31], serre: true, fixes: [[16, 14, 241, 67], [16, 457, 343, 135]] },
  { ecran: "375×667, après elle", W: 375, H: 602, noms: UNE_LIGNE, h: 15, centre: [133, 31], serre: true, fixes: [[16, 14, 241, 67], [16, 523, 343, 63], [22, 428, 40, 40], [68, 428, 40, 40], [114, 428, 80, 40], [200, 428, 107, 40], [313, 428, 40, 40], [114, 474, 148, 40]] },
  { ecran: "844×390, téléphone couché, la visite", W: 844, H: 440, noms: [125, 68, 69, 57, 42, 104, 118, 74, 88], h: 16, centre: [133, 31], serre: true, fixes: [[24, 20, 243, 74], [142, 313, 560, 117]] },
  { ecran: "1024×600, la visite", W: 1024, H: 535, noms: [125, 68, 69, 57, 42, 104, 118, 74, 88], h: 16, centre: [133, 31], serre: true, fixes: [[24, 20, 243, 74], [232, 408, 560, 117]] },
  { ecran: "1280×720, la visite", W: 1280, H: 655, noms: [125, 70, 70, 70, 70, 104, 118, 74, 88], h: 38, centre: [133, 31], serre: false, fixes: [[24, 20, 243, 74], [360, 496, 560, 135]] },
  { ecran: "390×844, la visite", W: 390, H: 779, noms: DEUX_LIGNES, h: 36, centre: [133, 31], serre: false, fixes: [[16, 14, 241, 67], [16, 616, 358, 149]] },
  { ecran: "390×844, après elle", W: 390, H: 779, noms: DEUX_LIGNES, h: 36, centre: [160, 57], serre: false, fixes: [[16, 14, 241, 67], [16, 700, 358, 63], [30, 605, 40, 40], [76, 605, 40, 40], [122, 605, 80, 40], [208, 605, 107, 40], [320, 605, 40, 40], [121, 651, 148, 40]] },
];

it.each(ARRIVEES)("un nouveau client, $ecran : aucun nom sur un autre, sur « Nouveau projet », sur le titre ou sur la bulle de SINA", (e) => {
  let suite: ((ms: number) => void) | null = null, ms = 0;
  const cv = toile(), marques: Record<string, boolean> = {}, etoiles = e.noms.map((w, i) => element(0, 0, { firstElementChild: element(w, e.h), dataset: { etoile: String(i + 1) } })), centre = element(0, 0, { firstElementChild: element(...e.centre), dataset: { astre: "nouveau", type: "nouveau" } });
  const poses = e.fixes.map((c) => element(c[2], c[3], { getBoundingClientRect: () => cadre(c) }));
  vi.stubGlobal("document", { createElement: toile, addEventListener() {}, removeEventListener() {}, hidden: false });
  vi.stubGlobal("window", { devicePixelRatio: 1, setTimeout: () => 1, clearTimeout() {}, addEventListener() {}, removeEventListener() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("requestAnimationFrame", (f: (ms: number) => void) => { suite = f; return 1; });
  vi.stubGlobal("cancelAnimationFrame", () => { suite = null; });
  vi.stubGlobal("performance", { now: () => ms });
  for (const n of ["ResizeObserver", "IntersectionObserver"]) vi.stubGlobal(n, class { observe() {} disconnect() {} });
  const racine: any = {
    dataset: { accueil: "nouveau" }, toggleAttribute: (n: string, v: boolean) => { marques[n] = v; }, setAttribute() {}, addEventListener() {}, removeEventListener() {}, getBoundingClientRect: () => cadre([0, 0, e.W, e.H]), closest: () => null, parentElement: null,
    querySelector: (s: string) => (s === "canvas" ? cv : null), querySelectorAll: (s: string) => (s === "[data-etoile]" ? etoiles : s === "[data-astre]" ? [centre] : s.includes(".ciel-vue") ? poses : []),
  };
  const c = monterCiel(racine, { astres: [{ id: "nouveau", type: "nouveau" as const, x: 0, y: 0, couleurs: null, forme: formeDe("nouveau projet"), etats: ETOILES.map(() => "avenir" as const), grand: true }], sina: null }), mal = new Set<string>();
  const lieu = (b: any): [number, number] => { const m = /translate3d\(([-\d.]+)px,([-\d.]+)px/.exec(b.style.transform)!; return [Number(m[1]), Number(m[2])]; };
  // Le ciel bouge doucement : on le regarde pendant une demi-minute.
  for (let i = 0; i < 90; i++) {
    ms += i < 6 ? 16 : 350; const f = suite!; suite = null; f(ms); if (i < 6) continue;
    const [cx, cy] = lieu(centre), nom: Cadre = [cx - e.centre[0] / 2, cy, e.centre[0], e.centre[1]];
    const l = etoiles.map((b, k): { n: string; c: Cadre } => { const [x, y] = lieu(b), s = b.firstElementChild!; return { n: ETOILES[k][0], c: [x + parseFloat(s.vars["--dx"]), y + parseFloat(s.vars["--dy"]), s.offsetWidth, s.offsetHeight] }; });
    l.forEach((a, k) => {
      if (dessus(a.c, nom)) mal.add(`${a.n} sur « Nouveau projet »`);
      for (const f of e.fixes) if (dessus(a.c, f)) mal.add(`${a.n} sur ${f}`);
      for (const b of l.slice(0, k)) if (dessus(a.c, b.c)) mal.add(`${a.n} sur ${b.n}`);
      if (a.c[0] < 0 || a.c[0] + a.c[2] > e.W || a.c[1] < 0 || a.c[1] + a.c[3] > e.H) mal.add(`${a.n} hors de l'écran`);
    });
  }
  c.detruire();
  expect([...mal]).toEqual([]); expect(marques["data-serre"]).toBe(e.serre);
  // Peu de hauteur : « À allumer », dit neuf fois, s'efface ; le titre et SINA le disent déjà.
  expect(fs.readFileSync("src/components/studio/ciel/ciel.css", "utf8")).toContain('.ciel[data-serre] .ciel-etoile small, .ciel[data-serre] .ciel-astre[data-appel] small { display: none; }');
}, 60_000);
