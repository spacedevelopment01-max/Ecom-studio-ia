// Clap : le bilan de la chaîne compare aussi les sujets, les angles, les durées et les styles, et en tire des règles.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const KIT = join(__dirname, "..", "fabrique-videos", "kit");
const PY = (code: string) => execFileSync("python3", ["-c", code], { cwd: KIT, encoding: "utf8" });

const acc = (levier: string) => ({ accroches: [{ texte: "x", levier }], accroche_choisie: 0 });
const ETAT = {
  sujets_libres: [{ id: "s1", texte: "Les phares" }],
  videos: {
    a: { categorie: "crimes", angle: "le détail oublié", duree: "courte", style: "dossier", video: { fichier: "v.mp4", duree: 30 },
      resultats: { vues: "12,4 k", reste: "80 %", fin: 40, depart: 12 }, ...acc("curiosite") },
    b: { categorie: "crimes", angle: "Le  détail oublié ", duree: "courte", style: "dossier", video: { fichier: "v.mp4", duree: 28 },
      resultats: { vues: 8000, reste: 76, fin: 38, depart: "15 s" }, ...acc("curiosite") },
    c: { categorie: "histoire", angle: "série", duree: "moyenne", style: "dessin",
      resultats: { vues: "2 000", reste: 54, fin: 20, depart: 3 }, ...acc("rire") },
    d: { categorie: "histoire", duree: "moyenne", style: "dessin",
      resultats: { vues: 1500, reste: 50, fin: 22, depart: "0:04" }, ...acc("rire") },
    e: { categorie: "libre:s1", angle: "série", duree: "tres_courte", style: "quiz", resultats: { reste: 60 } },
    f: { categorie: "crimes", angle: "série", duree: "courte", style: "quiz" },
  },
};

let DIR = "";
const ecrireCompte = (nom: string, etat: object) => {
  const d = join(DIR, nom);
  mkdirSync(join(d, "videos", "c"), { recursive: true });
  mkdirSync(join(d, "videos", "d"), { recursive: true });
  writeFileSync(join(d, "etat.json"), JSON.stringify(etat));
  writeFileSync(join(d, "videos", "c", "minutage.json"), JSON.stringify({ duree: 50, mots: [] }));
  writeFileSync(join(d, "videos", "d", "config.json"), JSON.stringify({ duree: 55 }));
  return d;
};
const bilan = (d: string) => JSON.parse(PY(`import sys, json, pathlib; sys.path.insert(0, 'outils')
import bilan_accroches as b
d = pathlib.Path(${JSON.stringify(d)})
B = b.bilan_de_etat(json.loads((d / 'etat.json').read_text(encoding='utf-8')), d)
print(json.dumps({k: v for k, v in B.items() if not k.startswith('_')}, ensure_ascii=False))`));
// l'outil lui-même, en ligne de commande, sur ce dossier comme compte
const cli = (d: string, ...opts: string[]) => PY(`import sys, pathlib; sys.path.insert(0, 'outils')
import bilan_accroches as b
b.comptes.dossier = lambda c=None: pathlib.Path(${JSON.stringify(d)})
sys.argv = ['bilan_accroches.py', '--compte', 'essai', ${opts.map((o) => JSON.stringify(o)).join(", ")}]
b.main()`);
const groupe = (L: any[], cle: string) => L.find((g) => g.cle === cle);

beforeAll(() => { DIR = mkdtempSync(join(tmpdir(), "clap-bilan-")); });
afterAll(() => { rmSync(DIR, { recursive: true, force: true }); });

describe("les groupes", () => {
  it("par sujet : moyennes, médianes, noms de la page, sujet libre nommé, groupe d'une vidéo signalé", () => {
    const B = bilan(ecrireCompte("groupes", ETAT));
    expect(B.nb_videos_notees).toBe(5);
    const cr = groupe(B.sujets, "crimes");
    expect(cr).toMatchObject({ nom: "Affaires criminelles", videos: 2, reste: 78, fin: 39, depart: 13.5, vues: 10200, assez: true, avis: null });
    expect(groupe(B.sujets, "histoire")).toMatchObject({ nom: "Histoire vraie", videos: 2, reste: 52, fin: 21, depart: 3.5, vues: 1750 });
    const libre = groupe(B.sujets, "libre:s1");
    expect(libre).toMatchObject({ nom: "Les phares", videos: 1, assez: false });
    expect(libre.avis).toContain("trop peu pour conclure");
    expect(B.sujets[0].cle).toBe("crimes");
  });
  it("par angle : sans angle, une vidéo ne compte pas ; les étiquettes s'écrivent un peu différemment", () => {
    const B = bilan(join(DIR, "groupes"));
    expect(B.angles.length).toBe(2);
    expect(groupe(B.angles, "le détail oublié")).toMatchObject({ videos: 2, reste: 78 });
    expect(groupe(B.angles, "série")).toMatchObject({ videos: 2, reste: 57, ids: ["c", "e"] });
  });
  it("par durée : le palier, et la durée réelle quand on la connaît (vidéo, minutage, config)", () => {
    const B = bilan(join(DIR, "groupes"));
    expect(groupe(B.durees, "courte")).toMatchObject({ videos: 2, reste: 78, secondes: 29 });
    expect(groupe(B.durees, "moyenne")).toMatchObject({ videos: 2, reste: 52, secondes: 52.5 });
    expect(groupe(B.durees, "tres_courte").videos).toBe(1);
    expect(groupe(B.durees, "tres_courte").secondes).toBeUndefined();
    expect(groupe(B.tranches, "20_35")).toMatchObject({ nom: "de 20 à 35 s", videos: 2 });
    expect(groupe(B.tranches, "35_60")).toMatchObject({ videos: 2, ids: ["c", "d"] });
    expect(B.tranches.length).toBe(2);
  });
  it("par style", () => {
    const B = bilan(join(DIR, "groupes"));
    expect(groupe(B.styles, "dossier")).toMatchObject({ nom: "Le dossier d’enquête", videos: 2, reste: 78 });
    expect(groupe(B.styles, "dessin")).toMatchObject({ nom: "Dessin animé", videos: 2, reste: 52 });
    expect(groupe(B.styles, "quiz")).toMatchObject({ videos: 1, assez: false });
  });
});

describe("les règles", () => {
  it("un écart net donne des règles en phrases simples, avec leurs chiffres", () => {
    const B = bilan(join(DIR, "groupes"));
    const R: string[] = B.regles;
    expect(R).toContain("Sur cette chaîne, les vidéos « Affaires criminelles » gardent 78 % des gens contre 52 % pour « Histoire vraie », sur 2 vidéos de chaque côté : propose-en plus.");
    expect(R).toContain("Sur cette chaîne, l’angle « le détail oublié » garde 78 % des gens contre 57 % pour « série », sur 2 vidéos de chaque côté : écris plus souvent sous cet angle.");
    expect(R.some((r) => r.includes("vidéos courtes (30 à 45 s)"))).toBe(false);
    expect(R.some((r) => r.includes("le style « Le dossier d’enquête » garde 78 %"))).toBe(true);
    expect(R).toContain("Sur cette chaîne, les vidéos de 20 à 35 s gardent 78 % des gens contre 52 % pour les vidéos de 35 à 60 s, sur 2 vidéos de chaque côté : reste court.");
    expect(R.some((r) => r.includes("les accroches « curiosité »"))).toBe(true);
    for (const r of R) expect(r).toMatch(/\d+ %/);
  });
  it("sans durée réelle connue, la règle de durée se tire du palier", () => {
    const v = ETAT.videos as any;
    const sans = (x: any) => { const { video, ...r } = x; return r; };
    const d = join(DIR, "paliers"); mkdirSync(d, { recursive: true });
    writeFileSync(join(d, "etat.json"), JSON.stringify({ videos: { a: sans(v.a), b: sans(v.b), c: v.c, d: v.d } }));
    const B = bilan(d);
    expect(B.tranches).toEqual([]);
    expect(B.regles).toContain("Sur cette chaîne, les vidéos courtes (20 à 35 s) gardent 78 % des gens contre 52 % pour les vidéos moyennes (45 à 75 s), sur 2 vidéos de chaque côté : reste court.");
  });
  it("aucune règle sous 3 vidéos notées, même avec un grand écart", () => {
    const v = ETAT.videos;
    const d = ecrireCompte("deux", { videos: { a: v.a, c: v.c } });
    const B = bilan(d);
    expect(B.nb_videos_notees).toBe(2);
    expect(B.sujets.length).toBe(2);
    expect(B.regles).toEqual([]);
    expect(cli(d)).toContain("il en faut 3 pour tirer des règles");
  });
  it("pas de règle quand l'écart est faible", () => {
    const v = ETAT.videos as any;
    const proche = (x: any, reste: number) => ({ ...x, resultats: { ...x.resultats, reste, fin: 30 } });
    const d = ecrireCompte("faible", { videos: { a: proche(v.a, 70), b: proche(v.b, 68), c: proche(v.c, 65), d: proche(v.d, 64) } });
    const B = bilan(d);
    expect(B.nb_videos_notees).toBe(4);
    expect(B.regles).toEqual([]);
    expect(cli(d)).toContain("aucun écart net");
  });
  it("pas de règle tirée d'un groupe d'une seule vidéo", () => {
    const v = ETAT.videos as any;
    const d = ecrireCompte("seule", { videos: { a: { ...v.a, angle: "x", resultats: { reste: 95 } }, c: v.c, d: v.d } });
    const B = bilan(d);
    expect(B.nb_videos_notees).toBe(3);
    expect(B.regles.some((r: string) => r.includes("Affaires criminelles"))).toBe(false);
    expect(B.regles).toEqual([]);
  });
  it("sans « reste », l'écart de « fin » peut donner la règle", () => {
    const v = ETAT.videos as any;
    const sansReste = (x: any, fin: number) => ({ ...x, resultats: { fin } });
    const d = ecrireCompte("fin", { videos: { a: sansReste(v.a, 50), b: sansReste(v.b, 46), c: sansReste(v.c, 20), d: sansReste(v.d, 24) } });
    expect(bilan(d).regles).toContain("Sur cette chaîne, les vidéos « Affaires criminelles » gardent jusqu'au bout 48 % des gens contre 22 % pour « Histoire vraie », sur 2 vidéos de chaque côté : propose-en plus.");
  });
});

describe("l'outil", () => {
  it("garde l'ancienne sortie par levier", () => {
    const t = cli(join(DIR, "groupes"));
    expect(t).toContain("Les leviers de cette chaîne, du plus efficace au moins efficace");
    expect(t).toContain("  curiosite : 2 vidéo(s), 78.0 % restent, 39.0 % jusqu'au bout");
    expect(t).toContain("  rire : 2 vidéo(s), 52.0 % restent, 21.0 % jusqu'au bout, 2 vidéo(s) où ils partent avant 5 s");
    expect(t).toContain("Garde la variété");
    expect(t).toContain("Par sujet");
    expect(t).toContain("Les phares : 1 vidéo(s)");
    expect(t).toContain("10 200 vues (médiane)");
    expect(t).toContain("trop peu pour conclure");
    expect(t).toContain("Ce que disent les 5 vidéos notées de cette chaîne");
  });
  it("sans résultats, le dit comme avant", () => {
    const d = ecrireCompte("vide", { videos: { f: ETAT.videos.f } });
    expect(cli(d).trim()).toBe("Pas encore de résultats rangés avec leur levier sur cette chaîne : choisis les leviers d’après la recette (fiches du style et du sujet), et varie-les.");
  });
  it("--json donne un objet avec tous les groupes et les règles", () => {
    const o = JSON.parse(cli(join(DIR, "groupes"), "--json"));
    for (const k of ["leviers", "sujets", "angles", "durees", "styles", "regles"]) expect(o).toHaveProperty(k);
    expect(o.leviers[0]).toEqual({ levier: "curiosite", videos: 2, reste: 78, fin: 39, partent_avant_5s: 0 });
    expect(o.regles.length).toBeGreaterThan(0);
  });
  it("--ecrire range apprentissage.json dans le dossier du compte", () => {
    const d = join(DIR, "groupes");
    expect(existsSync(join(d, "apprentissage.json"))).toBe(false);
    expect(cli(d, "--ecrire")).toContain("apprentissage.json");
    const a = JSON.parse(readFileSync(join(d, "apprentissage.json"), "utf8"));
    expect(Object.keys(a).sort()).toEqual(["chaine", "date", "ecarts", "groupes", "nb_videos_notees", "regles"]);
    expect(a.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(a.nb_videos_notees).toBe(5);
    expect(a.regles).toEqual(bilan(d).regles);
    for (const k of ["sujets", "angles", "durees", "styles", "leviers"]) expect(Array.isArray(a.groupes[k])).toBe(true);
  });
});
