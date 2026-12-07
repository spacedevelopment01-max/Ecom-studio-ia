// Clap 2.97 (7 décembre 2026, « je veux aussi que tu augmentes le nombre de publications par jour et que tu mettes d'autres
// tranches de temps dans les vidéos jusqu'à 5 minutes », « je veux plusieurs paliers de temps jusqu'à 5 minutes », puis « ok ») :
// sept durées (très courte, courte, moyenne, longue 1 min 30 à 2 min, puis 3, 4 et 5 minutes), une phrase sur la page pour 4 et
// 5 minutes (plus un Short sur YouTube, moins montrées sur Instagram, voix plus longue), et jusqu'à 6 vidéos par jour.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const P = lire("app/page.html"), S = lire("app/serveur.mjs"), C = lire("CLAUDE.md");
const py = (code: string) =>
  spawnSync("python3", ["-c", `import sys; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})\n${code}`],
    { encoding: "utf8", env: { ...process.env, CLAP_SERVEUR_PID: "" }, timeout: 120000 });
const json = (r: ReturnType<typeof py>) => {
  if (r.status !== 0) throw new Error(r.stderr || r.stdout);
  return JSON.parse(r.stdout.trim().split("\n").pop() as string);
};
const IDS = ["tres_courte", "courte", "moyenne", "longue", "min3", "min4", "min5"];

describe("les sept durées, jusqu'à 5 minutes", () => {
  const DUREES = new Function(P.slice(P.indexOf("const DUREES = "), P.indexOf("const NOTE_DUREES_LONGUES")) + "return [DUREES, DUREES_LONGUES];")();
  it("la page les propose dans l'ordre, avec leur temps et des secondes qui montent", () => {
    expect(DUREES[0].map((d: string[]) => d[0])).toEqual(IDS);
    expect(DUREES[0].map((d: string[]) => d[2])).toEqual(["15 à 25 s", "30 à 45 s", "45 à 75 s", "1 min 30 à 2 min", "2 à 3 min", "3 à 4 min", "4 à 5 min"]);
    const sec = DUREES[0].map((d: number[]) => d[3]);
    expect(sec).toEqual([...sec].sort((a, b) => a - b));
    expect(DUREES[1]).toEqual(["min4", "min5"]);
  });
  it("la phrase pour 4 et 5 minutes est sous le choix de la chaîne, et sous celui d'une prise quand une longue est choisie", () => {
    expect(P).toContain("À 4 et 5 minutes, ta vidéo n’est plus un Short sur YouTube (elle y devient une vidéo normale), Instagram la montre moins à ceux qui ne te suivent pas encore, et sa voix est plus longue à fabriquer. Sur TikTok, rien ne change.");
    expect(P).toContain("</button>`).join('')}</div>\n\t\t<p class=\"note\">${NOTE_DUREES_LONGUES}</p></div>");
    expect(P).toContain("${DUREES_LONGUES.includes(val('prise_duree', '') || E.duree_videos) ? `<p class=\"note\">${NOTE_DUREES_LONGUES}</p>` : ''}");
    expect(P).toContain('data-g="prise_duree" data-redessine');
  });
  it("le serveur accepte les sept, et rien d'autre", () => {
    const L = new Function(S.slice(S.indexOf("const DUREES_VIDEOS = "), S.indexOf("/** La mise en route")) + "return DUREES_VIDEOS;")();
    expect(L).toEqual(IDS);
    expect(S).toContain("if (DUREES_VIDEOS.includes(duree)) e.duree_videos = duree;");
  });
  it("l'écriture vise 18 caractères par seconde pour chaque durée, et le contrôle a une plage pour chacune", () => {
    const r = json(py(`import json, ecriture, verifier
print(json.dumps([ecriture.LONGUEUR, ecriture.NOM_DUREE, verifier.DUREES, verifier.NOM_DUREE, list(verifier.LONGUES)]))`));
    expect(Object.keys(r[0])).toEqual(IDS);
    expect(r[0].longue).toEqual([1620, 2160]);
    expect(r[0].min3).toEqual([2160, 3240]);
    expect(r[0].min4).toEqual([3240, 4320]);
    expect(r[0].min5).toEqual([4320, 5400]);
    expect(r[1]).toEqual(r[3]);
    expect(Object.keys(r[2])).toEqual(IDS);
    expect(r[2].longue).toEqual([80, 185]);   // une « longue » écrite avant 2.97 (jusqu'à 3 min) passe encore
    expect(r[2].min5).toEqual([230, 310]);
    expect(r[4]).toEqual(["min4", "min5"]);
  });
  it("plus de 3 minutes n'est bloqué que si la chaîne n'a pas choisi 4 ou 5 minutes ; plus de 5 minutes l'est toujours", () => {
    const V = lire("outils/verifier.py");
    expect(V).toContain("if duree > 310: P.append({'gravite': 'bloquant'");
    expect(V).toContain("elif duree > 190 and voulu not in LONGUES:");
    expect(V).not.toContain("if duree > 180:");
  });
  it("les consignes de Clap décrivent les sept durées", () => {
    for (const x of ["`longue` : 1 min 30 à 2 min (1620 à 2160 caractères)", "`min3` : 2 à 3 min (2160 à 3240 caractères)",
      "`min4` : 3 à 4 min (3240 à 4320 caractères) et `min5` : 4 à 5 min (4320 à 5400 caractères)"]) expect(C).toContain(x);
  });
});

describe("la voix payée d'un long texte part en morceaux, sans jamais repayer un morceau reçu", () => {
  it("les morceaux sont coupés entre deux paragraphes ou deux phrases et redonnent tout le texte", () => {
    const texte = ("Une phrase de l’histoire qui avance. ".repeat(18) + "\n").repeat(8);
    const r = json(py(`import json, voix
M = voix.decouper(${JSON.stringify(texte)})
print(json.dumps([len(${JSON.stringify(texte)}), [len(m) for m in M], ''.join(M) == ${JSON.stringify(texte)}, all(m.endswith('\\n') for m in M), voix.decouper('court')]))`));
    expect(r[2]).toBe(true);
    expect(r[3]).toBe(true);
    expect(Math.max(...r[1])).toBeLessThanOrEqual(2500);
    expect(r[1].length).toBeGreaterThan(1);
    expect(r[4]).toEqual(["court"]);
  });
  it("une coupure au 2e morceau : la reprise ne paie que les morceaux manquants, puis la voix est recollée", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-297-"));
    try {
      const v = path.join(d, "comptes", "essai", "videos", "v1");
      fs.mkdirSync(v, { recursive: true });
      fs.writeFileSync(path.join(v, "texte_joue.txt"), ("Il ouvre la porte et la nuit entre avec lui. ".repeat(20) + "\n").repeat(6));
      const code = (panne: boolean) => `import json, sys, pathlib, voix
appels, notes = [], []
def appel(chemin, corps=None):
    appels.append(len(corps['text']))
    if ${panne ? "True" : "False"} and len(appels) == 2: raise SystemExit('coupure')
    return b'X' * 2000
voix.appel = appel; voix.gratuite = lambda d, v: False; voix.garde_fous = lambda d: None
voix.noter = lambda d, n, prix, quoi='voix': notes.append(n)
class R: pass
def run(cmd, **k):
    L = [l.split("'")[1] for l in pathlib.Path(cmd[cmd.index('-i') + 1]).read_text().splitlines()]
    pathlib.Path(cmd[-1]).write_bytes(b''.join((pathlib.Path(${JSON.stringify(v)}) / f).read_bytes() for f in L)); return R()
voix.subprocess.run = run
sys.argv = ['voix.py', ${JSON.stringify(v)}, '--oui']
try: voix.main()
except SystemExit: pass
print(json.dumps([appels, notes, sorted(p.name.split('_')[1] for p in pathlib.Path(${JSON.stringify(v)}).glob('morceau_*'))]))`;
      const a = json(py(code(true)));
      expect(a[0].length).toBe(2);
      expect(a[1]).toEqual([a[0][0]]);          // seul le morceau reçu est noté comme dépense
      expect(a[2]).toEqual(["0"]);              // et gardé
      expect(fs.existsSync(path.join(v, "voix.mp3"))).toBe(false);
      const b = json(py(code(false)));
      const total = fs.readFileSync(path.join(v, "texte_joue.txt"), "utf8").length;
      expect(a[0][0] + b[0].reduce((x: number, y: number) => x + y, 0)).toBe(total);   // le morceau 1 n'est pas redemandé
      expect(b[1].reduce((x: number, y: number) => x + y, 0) + a[1][0]).toBe(total);
      expect(b[2]).toEqual([]);                 // les morceaux sont rangés une fois la voix recollée
      expect(fs.statSync(path.join(v, "voix.mp3")).size).toBe(2000 * (1 + b[0].length));
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  });
});

describe("jusqu'à 6 vidéos par jour", () => {
  it("le programme propose de 1 à 6 par jour, et l'invitation à Pilote le dit", () => {
    expect(P).toContain("${[1, 2, 3, 4, 5, 6].map((n) => `<option ${n === parJour");
    expect(P).toContain("jusqu’à 6 par jour (${c.n} par jour pour l’instant, tu choisis combien)");
  });
  it("les heures conseillées à 5 et 6 par jour gardent au moins 3 h entre deux vidéos", () => {
    const H = lire("recettes/horaires.md");
    const cinq = H.match(/- 5 par jour : .*\(ex\. ([^)]*)\)/)?.[1], six = H.match(/- 6 par jour : .*\(ex\. ([^)]*)\)/)?.[1];
    for (const ex of [cinq, six]) {
      expect(ex).toBeTruthy();
      const m = (ex as string).split(", ").map((x) => { const [h, mn] = x.split("h"); return Number(h) * 60 + (Number(mn) || 0); });
      expect(m.slice(1).every((x, i) => x - m[i] >= 180)).toBe(true);
    }
    expect(cinq!.split(", ")).toHaveLength(5);
    expect(six!.split(", ")).toHaveLength(6);
  });
});
