/**
 * Le ciel du Studio : la forme des constellations (jamais symétrique, aucune ne ressemble à une autre, gardée pour
 * toujours) et les couleurs du soleil.
 * Aucun appel d'IA ni réseau.
 */
import { describe, expect, it } from "vitest";
import { asymetrique, ecart, ECART_MIN, estForme, formeDe, formeUnique, NB_ETOILES, PORTEE, silhouette, type Forme } from "@/lib/ciel/forme";
import { soleilDe } from "@/lib/ciel/vue";

it("les ondes gardent un rayon positif sur la gauche du ciel, même à l’arrêt", async () => {
  const { phaseLumineuse } = await import("@/components/studio/ciel/moteur");
  for (const x of [-12500, -2916, -2500, -1700, 0, 2000]) {
    const k = phaseLumineuse(x * 0.0003);
    expect(k).toBeGreaterThanOrEqual(0);
    expect(k).toBeLessThan(1);
    expect(1.15 + k * 1.6).toBeGreaterThan(0);
  }
  expect(phaseLumineuse(-0.2)).toBeCloseTo(0.8);
});

const DEG = Math.PI / 180;
const tourne = (p: { x: number; y: number }, a: number) => ({ x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a) });
/** La même forme, tournée autour du cœur. */
const tour = (f: Forme, a: number): Forme => f.map((b) => ({ ...b, dx: tourne({ x: b.dx, y: b.dy }, a).x, dy: tourne({ x: b.dx, y: b.dy }, a).y }));
const miroir = (f: Forme): Forme => f.map((b) => ({ ...b, dy: -b.dy }));
/** Une forme faite de branches qui partent toutes du cœur, à ces angles (degrés) et ces longueurs. */
const rayons = (angles: number[], l: (i: number) => number): Forme => angles.map((d, i) => ({ parent: -1, dx: Math.cos(d * DEG) * l(i), dy: Math.sin(d * DEG) * l(i), s: 1, tw: 0 }));

describe("Ciel — la forme d'une constellation", () => {
  it("neuf branches, une par étape ; les étoiles ne sont jamais collées et tiennent dans le cadre", () => {
    for (let k = 0; k < 80; k++) {
      const f = formeDe(`projet-${k}`);
      expect(estForme(f)).toBe(true);
      expect(f).toHaveLength(NB_ETOILES);
      const pts = silhouette(f);
      for (let i = 0; i < pts.length; i++) {
        expect(Math.hypot(pts[i].x, pts[i].y)).toBeLessThanOrEqual(PORTEE + 0.3);
        expect(Math.hypot(pts[i].x, pts[i].y)).toBeGreaterThan(0.3);
        // Chaque nom a la place de s'écrire : deux étoiles sont toujours écartées.
        for (let j = 0; j < i; j++) expect(Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y)).toBeGreaterThan(0.2);
      }
      // Les branches n'ont jamais toutes la même longueur.
      expect(new Set(f.map((b) => Math.hypot(b.dx, b.dy).toFixed(2))).size).toBeGreaterThan(4);
      expect(f.every((b) => b.parent === -1)).toBe(true);
      const angles = pts.map((p) => Math.atan2(p.y, p.x)).sort((a, b) => a - b);
      expect(new Set(angles.slice(1).map((a, i) => (a - angles[i]).toFixed(2))).size).toBeGreaterThan(2);
    }
  });

  it("la même graine donne toujours la même forme", () => {
    expect(formeDe("abc", 2)).toEqual(formeDe("abc", 2));
    expect(formeDe("abc", 2)).not.toEqual(formeDe("abc", 3));
  });

  it("jamais symétrique : une roue régulière est refusée, une forme tirée est acceptée", () => {
    const roue = rayons([0, 40, 80, 120, 160, 200, 240, 280, 320], () => 0.8);
    expect(asymetrique(roue)).toBe(false);
    const papillon = rayons([-80, -60, -40, -20, 0, 20, 40, 60, 80], (i) => 0.6 + Math.abs(i - 4) * 0.1);
    expect(asymetrique(papillon)).toBe(false);
    expect(asymetrique(formeUnique("un projet", []).forme)).toBe(true);
  });

  it("une forme tournée ou vue en miroir reste la même forme : l'écart le voit", () => {
    const f = formeDe("fleuriste");
    expect(ecart(f, tour(f, 40 * DEG))).toBeLessThan(0.02);
    expect(ecart(f, miroir(tour(f, 130 * DEG)))).toBeLessThan(0.02);
    expect(ecart(f, formeDe("menuisier"))).toBeGreaterThan(0.05);
  });

  it("aucune constellation ne ressemble à une autre : trois cents projets, tous différents, même en tournant le ciel", () => {
    const faites: Forme[] = [];
    for (let k = 0; k < 300; k++) {
      const { forme } = formeUnique(`p${k}`, faites);
      for (const o of faites) expect(ecart(forme, o)).toBeGreaterThanOrEqual(ECART_MIN);
      expect(asymetrique(forme)).toBe(true);
      expect(forme.filter((b) => b.parent === -1)).toHaveLength(9);
      faites.push(forme);
    }
  }, 120_000);

  it("une forme trop proche d'une autre est refaite", () => {
    const prise = formeDe("jumeau", 0);
    const { forme, essai } = formeUnique("jumeau", [tour(prise, 25 * DEG)]);
    expect(essai).toBeGreaterThan(0);
    expect(ecart(forme, prise)).toBeGreaterThanOrEqual(ECART_MIN);
  });
});

describe("Ciel — la forme est gardée pour toujours", async () => {
  const { run, one } = await import("@/lib/db");
  const { formeDuProjet } = await import("@/lib/ciel/constellations");
  it("relie aussi les anciens projets au cœur sans déplacer leurs étoiles ni effacer leurs ramifications", () => {
    const avant = formeDe("ancienne-forme");
    avant[1].parent = 0;
    avant[2].parent = 1;
    avant[7].parent = 2;
    const ancien = JSON.stringify(avant);
    run("INSERT INTO constellations(project_id, essai, forme_json, created_at) VALUES(?,?,?,?)", "ciel-avant", 2, ancien, 1);
    const apres = formeDuProjet("ciel-avant");
    expect(apres.every((b) => b.parent === -1)).toBe(true);
    expect(silhouette(apres)).toEqual(silhouette(avant));
    expect(apres.map((b) => [b.s, b.tw])).toEqual(avant.map((b) => [b.s, b.tw]));
    expect(one<{ forme_json: string }>("SELECT forme_json FROM constellations WHERE project_id=?", "ciel-avant")!.forme_json).toBe(ancien);
    expect(formeDuProjet("ciel-avant")).toEqual(apres);
  });

  it("enregistrée à la première demande, relue ensuite, différente des autres, et inchangée quand un autre projet disparaît", () => {
    const a = formeDuProjet("ciel-test-a"), b = formeDuProjet("ciel-test-b");
    expect(ecart(a, b)).toBeGreaterThanOrEqual(ECART_MIN);
    expect(one<{ n: number }>("SELECT COUNT(*) n FROM constellations WHERE project_id IN ('ciel-test-a','ciel-test-b')")!.n).toBe(2);
    run("DELETE FROM constellations WHERE project_id='ciel-test-a'");
    expect(formeDuProjet("ciel-test-b")).toEqual(b);
  });
});

describe("Ciel — le soleil aux couleurs de la marque", () => {
  it("sans marque : pas de couleurs (le cœur reste bleu comme SINA)", () => {
    expect(soleilDe(null)).toBeNull();
    expect(soleilDe([])).toBeNull();
    expect(soleilDe(["pas une couleur"])).toBeNull();
  });
  it("trois teintes tirées de la palette : une claire, la plus vive, une sombre", () => {
    const [clair, moyen, sombre] = soleilDe(["#F4EFE6", "#9DB08A", "#4E5B3C", "#222222"])!;
    expect(clair).toBe("#f4efe6");
    expect(moyen).toBe("#9db08a");
    expect(sombre).toMatch(/^#[0-9a-f]{6}$/);
  });
  it("une marque très sombre brille quand même : sa teinte est éclaircie", () => {
    const [clair, moyen] = soleilDe(["#1B2A4A"])!;
    const lum = (h: string) => [1, 3, 5].reduce((s, i) => s + parseInt(h.slice(i, i + 2), 16), 0) / 765;
    expect(lum(moyen)).toBeGreaterThan(lum("#1B2A4A"));
    expect(lum(clair)).toBeGreaterThan(0.75);
  });
});

