/**
 * DANS LA CARTE DU PROJET, RIEN NE S'ÉCRIT SUR AUTRE CHOSE (24 décembre 2026) : en « Grand écran », le nom de l'étoile « Le site » passait sous le
 * titre « Ton projet ». Le vrai moteur du ciel tourne ici sans navigateur, avec les tailles relevées dans le vrai Studio, pour quarante constellations.
 */
import { afterEach, expect, it, vi } from "vitest";
import { formeUnique, type Forme } from "@/lib/ciel/forme";
import { monterCiel } from "@/components/studio/ciel/moteur";

type Cadre = [x: number, y: number, w: number, h: number];
/** La carte, son titre, ses boutons du haut, les boutons de vue, et la taille des noms : relevés sur téléphone, tablette et ordinateur. */
const LARGES = [125, 68, 69, 65, 65, 104, 118, 82, 88], SERRES = [115, 63, 64, 63, 63, 96, 110, 80, 82];
const ECRANS: { ecran: string; W: number; H: number; titre: Cadre; outils: Cadre; vue: [x0: number, y: number, pas: number, h: number]; noms: number[]; h: number }[] = [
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
  const cv = toile(), etoiles = e.noms.map((w, i) => element(0, 0, { firstElementChild: element(w, e.h), dataset: { etoile: String(i) } })), nom = element(0, 0, { firstElementChild: element(76, 30), dataset: { astre: "p", type: "moi" } }), laLune = element(0, 0, { firstElementChild: element(150, 38) });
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
  c.detruire();
  return { poses, fixes: [{ quoi: "titre", c: e.titre }, { quoi: "boutons du haut", c: e.outils }, ...vues.map((v, i) => ({ quoi: `bouton de vue ${i + 1}`, c: v }))] };
}
const dessus = (a: Cadre, b: Cadre) => Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]) > 1;

it.each(ECRANS.flatMap((e) => [false, true].map((lune) => ({ ...e, lune, nom: `${e.ecran}${lune ? ", avec la lune de l'objectif" : ""}` }))))("$nom : aucun nom sur le titre, sur un bouton ou sur un autre nom", (e) => {
  const mal: string[] = [];
  for (let k = 0; k < 40; k++) {
    const { poses, fixes } = carte(formeUnique(`noms-${k}`, []).forme, e, e.lune);
    poses.forEach((a, i) => {
      for (const f of fixes) if (dessus(a.c, f.c)) mal.push(`${k} : ${a.quoi} sur ${f.quoi}`);
      for (const b of poses.slice(0, i)) if (dessus(a.c, b.c) && !(a.quoi.includes("lune") && b.quoi.includes("lune"))) mal.push(`${k} : ${a.quoi} sur ${b.quoi}`);
      if (a.c[0] < 0 || a.c[1] < 0 || a.c[0] + a.c[2] > e.W || a.c[1] + a.c[3] > e.H) mal.push(`${k} : ${a.quoi} hors de la carte`);
    });
  }
  expect(mal).toEqual([]);
}, 60_000);
