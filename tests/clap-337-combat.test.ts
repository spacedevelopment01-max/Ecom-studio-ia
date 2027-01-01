/**
 * Clap 3.37 : le style « Le combat » (`combat`). On rejoue le vrai outil (l'histoire, la musique, les sons) et le vrai moteur d'images,
 * jamais une phrase cherchée dans le code.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import sharp from "sharp";

const KIT = path.resolve(__dirname, "../fabrique-videos/kit"), M = path.join(KIT, "moteur/src/combat"), PUB = path.join(KIT, "moteur/public/combat");
const FICHE = fs.readFileSync(path.join(KIT, "recettes/styles/combat.md"), "utf8"), T = fs.mkdtempSync(path.join(os.tmpdir(), "clap-combat-"));
const outil = (dossier: string, ...o: string[]) => { const r = spawnSync("python3", [path.join(KIT, "outils/physique/combat.py"), path.join(T, dossier), ...o], { encoding: "utf8", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } }); return { ...r, lire: () => JSON.parse(fs.readFileSync(path.join(T, dossier, "medias/combat.json"), "utf8")) }; };
const PYTHON = (code: string) => JSON.parse(spawnSync("python3", ["-c", `import sys, json; sys.dont_write_bytecode = True; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils/physique"))}); import combat\n${code}`], { encoding: "utf8" }).stdout);
let A: any, preparer: any, COUPS: any;
const fichier = async (n: string) => { const b = fs.readFileSync(path.join(PUB, n)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const image = async (n: string) => { const { data, info } = await sharp(path.join(PUB, n)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, w: info.width, h: info.height }; };
beforeAll(async () => {
  A = outil("a", "--graine", "7", "--un", "lave", "--deux", "marbre", "--gagnant", "deux", "--lieux", "aube,crepuscule,orage", "--duree", "courte");
  ({ preparer } = await import(path.join(M, "scene.js"))); ({ COUPS } = await import(path.join(M, "coups.js"))); await import(path.join(M, "cascades.js"));
}, 120000);
afterAll(() => fs.rmSync(T, { recursive: true, force: true }));

describe("le combat : l'histoire", () => {
  it("l'outil écrit tout ce que la fiche promet, son compris", () => {
    expect(A.status, A.stderr).toBe(0);
    for (const f of ["medias/combat.json", "voix_finale.wav", "son_tiktok.wav", "plans.tsx", "config.json", "physique.json", "phrases.txt"]) expect(fs.existsSync(path.join(T, "a", f)), f).toBe(true);
    const d = A.lire(); expect(d.duree).toBeGreaterThan(28); expect(d.duree).toBeLessThan(45);
  });
  it("les prises s'enchaînent sans trou, et chaque coup existe dans le moteur", () => {
    const d = A.lire(); let t = 0; for (const p of d.prises) { expect(COUPS[p.coup], p.coup).toBeTypeOf("function"); expect(Math.abs((p.t ?? t) - t)).toBeLessThan(0.02); t += p.d; } expect(Math.abs(t - d.duree)).toBeLessThan(0.1);
    expect(d.prises.map((p: any) => p.coup).slice(0, 2)).toEqual(["charge", "arret"]); expect(d.prises.at(-1)).toMatchObject({ coup: "brise", qui: 0 });
  });
  it("sur beaucoup de graines : celui qui tombe est toujours le perdant, jamais deux fois de suite la même prise, toujours une planète et un silence", () => {
    const R = PYTHON(`import random
R = []
for g in range(60):
    for palier in ('tres_courte', 'courte', 'moyenne'):
        P = g % 2; L = combat.histoire(random.Random(g), palier, P, 1 - P, ['arene', 'aube', 'orage'][:2 if palier == 'tres_courte' else 3]); R.append([palier, P, [[x['coup'], x['qui'], x['lieu'], x['temps']] for x in L]])
print(json.dumps(R))`) as [string, number, [string, number, number, number][]][];
    expect(R).toHaveLength(180); const vus = new Set<string>();
    for (const [palier, P, L] of R) {
      const noms = L.map((x) => x[0]); noms.forEach((n) => { vus.add(n); expect(COUPS[n], n).toBeTypeOf("function"); });
      expect(L.at(-1)!.slice(0, 2)).toEqual(["brise", P]); for (const n of ["arret", "suspendu", "transformation", "planete", "front"]) expect(noms, palier).toContain(n);
      for (let i = 1; i < L.length; i++) expect(noms[i] === noms[i - 1] && L[i][1] === L[i - 1][1], noms.join(" ")).toBe(false);
      for (let i = 1; i < L.length; i++) expect(L[i][2]).toBeGreaterThanOrEqual(L[i - 1][2]);
    }
    for (const n of ["combo", "suspendu", "traverse", "poursuite", "plongeon", "glissade"]) expect(vus, n).toContain(n);
  });
  it("deux combattants identiques ou un lieu inconnu ne cassent rien", () => {
    const r = outil("b", "--graine", "3", "--un", "glace", "--deux", "glace", "--duree", "tres_courte"); expect(r.status, r.stderr).toBe(0); const c = r.lire().combattants; expect(c[0].matiere).not.toBe(c[1].matiere);
    const x = outil("c", "--graine", "3", "--lieux", "la lune en fromage", "--duree", "tres_courte"); expect(x.stderr + x.stdout).not.toMatch(/Traceback/);
  }, 90000);
});

describe("le combat : ce que le client choisit", () => {
  it("la page, la fiche et l'outil proposent les mêmes matières et les mêmes lieux, et chaque lieu a ses fichiers", () => {
    const { mat, lieux } = PYTHON("print(json.dumps({'mat': list(combat.MATIERES), 'lieux': {k: v[0] for k, v in combat.LIEUX.items()}}))") as { mat: string[]; lieux: Record<string, string> };
    const CH = new Function(`${fs.readFileSync(path.join(KIT, "app/choix.js"), "utf8")}; return {CLAP_COMBATTANTS, CLAP_REGLAGES};`)();
    expect(Object.keys(CH.CLAP_REGLAGES.combat.lieux.choix).sort()).toEqual(Object.keys(lieux).sort()); expect(Object.keys(CH.CLAP_COMBATTANTS).sort()).toEqual([...mat].sort());
    for (const x of [...mat, ...Object.keys(lieux)]) expect(FICHE, x).toContain("`" + x + "`");
    for (const [k, n] of Object.entries(lieux)) for (const s of [".webp", "-sol.webp", "-relief.webp", ".json", ".lum"]) expect(fs.existsSync(path.join(PUB, n + s)), `${k} ${n}${s}`).toBe(true);
  });
});

describe("le combat : les images", () => {
  const L = 72, H = 128;
  it("chaque prise du film montre quelque chose, et quelque chose qui bouge", async () => {
    const d = A.lire(), S = await preparer(d, fichier, image); let t = 0;
    for (const p of d.prises) {
      const a = Uint8Array.from(await S.image(t + p.d * 0.15, L, H)), b = Uint8Array.from(await S.image(t + p.d * 0.9, L, H)); let bas = 255, haut = 0, ecart = 0;
      for (let i = 0; i < a.length; i += 4) { const v = (a[i] + a[i + 1] + a[i + 2]) / 3; bas = Math.min(bas, v); haut = Math.max(haut, v); ecart += Math.abs(a[i] - b[i]); }
      expect(haut - bas, `${p.coup} : image vide`).toBeGreaterThan(70); expect(ecart / (L * H), `${p.coup} : rien ne bouge`).toBeGreaterThan(3); t += p.d;
    }
  }, 150000);
  it("la même graine redonne exactement la même image, même après d'autres combats préparés dans la même fenêtre", async () => {
    const d = A.lire(), voir = async (x: any, t: number) => Buffer.from(Uint8Array.from(await x.image(t, L, H))), un = await preparer(d, fichier, image), avant = await voir(un, 3.1);
    for (const [k, [x, y]] of [["glace", "or"], ["eau", "sable"]].entries()) { const r = outil(`d${k}`, "--graine", String(20 + k), "--un", x, "--deux", y, "--duree", "tres_courte"); expect(r.status, r.stderr).toBe(0); const autre = await voir(await preparer(r.lire(), fichier, image), 3.1); expect(Buffer.compare(autre, avant), `${x} contre ${y}`).not.toBe(0); }
    expect(Buffer.compare(await voir(un, 3.1), avant)).toBe(0); expect(Buffer.compare(await voir(await preparer(d, fichier, image), 3.1), avant)).toBe(0);
  }, 90000);
});
