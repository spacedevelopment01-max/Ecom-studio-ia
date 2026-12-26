// Clap 3.21 (audit des deux premières secondes) : les vrais chiffres des réseaux rangés sans rien deviner, les moments où les
// gens partent reliés à la phrase et au plan, le juge confronté aux chiffres, la diversité des 20 dernières vidéos, et les
// expériences par paires (tirage au sort, médiane, intervalle, jamais « cause »). Rien n'est publié par ces outils.
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const KIT = join(__dirname, "..", "fabrique-videos", "kit");
const PY = (code: string) => execFileSync("python3", ["-c", "import sys, json, tempfile, pathlib; sys.path.insert(0, 'outils')\n" + code], { cwd: KIT, encoding: "utf8" }).trim();
const lire = (f: string) => readFileSync(join(KIT, f), "utf8");

describe("Clap 3.21 : les vrais chiffres", () => {
  it("un chiffre absent reste vide, jamais 0 ; l'empreinte du montage est gardée", () => {
    const out = PY(`import mesures as M
d = pathlib.Path(tempfile.mkdtemp()); (d / 'video.mp4').write_bytes(b'abc')
l = M.ranger(d, 'youtube', {'vues': 1200.0, 'reste': None, 'courbe': M.lire_courbe('0:100,1:80,2:72,x:9,3:101')})
print(l['reste'], l['vues'], l['courbe'], len(l['rendu']))
try: M.ranger(d, 'myspace', {})
except ValueError: print('refus')`);
    expect(out.split("\n")).toEqual(["None 1200.0 [[0.0, 100.0], [1.0, 80.0], [2.0, 72.0], [3.0, 101.0]] 16", "refus"]);
  });
  it("absent, 0 %, au-dessus de 100 % (relectures) et estimé restent quatre situations distinctes", () => {
    const out = PY(`import mesures as M
d = pathlib.Path(tempfile.mkdtemp())
L = [M.ranger(d, 'youtube', {'fin': None}), M.ranger(d, 'youtube', {'fin': 0.0}), M.ranger(d, 'youtube', {'fin': 134.0}), M.ranger(d, 'youtube', {'fin': 60.0}, estime=True)]
print(json.dumps([[l['fin'], l.get('estime', False)] for l in L]))`);
    expect(JSON.parse(out)).toEqual([[null, false], [0, false], [134, false], [60, true]]);
  });
  it("la plus forte chute de la courbe est reliée à la phrase dite et au plan à l'image", () => {
    const out = PY(`import mesures as M
d = pathlib.Path(tempfile.mkdtemp())
(d / 'phrases.txt').write_text('  0.00-  1.50 Première phrase.\\n  1.50-  4.00 Deuxième phrase qui ennuie.\\n')
M.ranger(d, 'tiktok', {'courbe': M.lire_courbe('0:100,1:95,2:60,3:55')})
r = M.causes(d, {'texte': [{'t': 0, 'image': 'plan A'}, {'t': 1.4, 'image': 'plan B'}]})
c = r['chutes'][0]; print(r['reseau'], c['de'], c['perte_par_seconde'], c['phrase'], c['plan'])`);
    expect(out).toBe("tiktok 1.0 35.0 Deuxième phrase qui ennuie. plan B");
  });
  it("le juge n'est comparé aux chiffres qu'à partir de 5 vidéos ; l'accord se mesure au rang", () => {
    const out = PY(`import mesures as M
print(M.MIN_JUGE, M.spearman([1, 2, 3, 4, 5], [10, 20, 30, 40, 50]), M.spearman([1, 2, 3, 4, 5], [50, 40, 30, 20, 10]), M.spearman([1, 2], [1, 2]))`);
    expect(out).toBe("5 1.0 -1.0 None");
  });
  it("les 20 dernières vidéos : un choix qui revient plus de 40 % (et 4 fois) est à varier", () => {
    const m = lire("outils/mesures.py");
    expect(m).toContain("TROP = 0.4");
    expect(m).toContain("DERNIERES = 20");
    expect(m).toContain("if n >= 4 and vals and n / len(vals) > TROP");
  });
});

/** la vraie route des préférences du serveur, jouée sur un état d'essai */
const preference = async (cle: string, valeur: unknown, etat: any = {}) => { const s = lire("app/serveur.mjs"), i = s.indexOf("async 'POST /api/preference'(req, res) {"), rep: any = {}; await new Function("corpsJson", "envoyer", "modifier", "compteDe", "OPTIONS_PERSO", `return {${s.slice(i, s.indexOf("\n\t},", i) + 3)}}['POST /api/preference'];`)(async (x: any) => x, (x: any, code: number) => { x.code = code; }, (_: string, f: (e: any) => void) => f(etat), () => "c", {})({ compte: "c", cle, valeur }, rep); return { code: rep.code, etat }; };
describe("Clap 3.21 : les chiffres au même âge (J+3, J+7) et l'objectif de la chaîne", () => {
  it("l'âge de la vidéo est noté ; le bilan d'une paire ne compare que des vidéos mesurées à J+7", () => {
    const out = PY(`import mesures as M
d = pathlib.Path(tempfile.mkdtemp())
for dt, v in [('2026-12-04', 50), ('2026-12-08', 62), ('2026-12-15', 70)]: M.ranger(d, 'youtube', {'reste': v}, date=dt, publiee='2026-12-01')
m = M.lire(d); print(json.dumps([[l['age_jours'] for l in m['reseaux']['youtube']], M.a_age(m, 3)[1]['reste'], M.a_age(m, 7)[1]['reste'], M.a_age(m, 30)[1]]))`);
    expect(JSON.parse(out)).toEqual([[3, 7, 14], 50, 62, null]);
    expect(lire("outils/experience.py")).toMatch(/AGE = 7/);
  });
  it("le client choisit « Me faire connaître » ou « Être payé par TikTok » ; la durée suit, sans rien promettre", async () => {
    const page = lire("app/page.html"), regles = lire("CLAUDE.md");
    expect(page).toMatch(/data-cle="objectif_chaine" data-v="remuneration"/);
    expect(await preference("objectif_chaine", "remuneration")).toEqual({ code: 200, etat: { objectif_chaine: "remuneration" } }); expect(await preference("objectif_inconnu", "x")).toEqual({ code: 400, etat: {} });
    expect(regles).toMatch(/jamais moins de 61 secondes/);
    expect(regles).toMatch(/ne promets jamais au client qu'une vidéo y est admise/);
  });
});

describe("Clap 3.21 : les expériences par paires", () => {
  it("l'ordre de chaque paire est tiré au sort avec une graine écrite (refaisable)", () => {
    const e = lire("outils/experience.py");
    expect(e).toContain("rnd = random.Random(graine)");
    expect(e).toContain("'premiere': rnd.choice(['A', 'B'])");
    expect(e).toContain("PAIRES = 12");
    expect(e).toContain("MIN_PAIRES = 6");
  });
  it("le bilan donne la médiane et son intervalle, et ne dit jamais qu'un choix cause un résultat", () => {
    const out = PY(`import experience as X
print(X.intervalle([5, 6, 7, 8, 6, 7, 5, 9], 1), X.intervalle([-3, 2, -1, 4, 0, -2, 1, 3], 1))`);
    const [a, b] = out.split(") (");
    expect(Number(a.replace("(", "").split(",")[0])).toBeGreaterThan(0);
    const [bas, haut] = b.replace(")", "").split(",").map(Number);
    expect(bas).toBeLessThanOrEqual(0); expect(haut).toBeGreaterThanOrEqual(0);
    const e = lire("outils/experience.py");
    expect(e).toContain("Pas de différence sûre");
    expect(e).toContain("est associée à");
    expect(e.replace(/ne disent jamais\s+qu'un choix « cause »/, "")).not.toMatch(/caus/);
  });
  it("chaque ligne de chiffres dit de quelle expérience, de quelle paire et de quel groupe (A ou B) elle vient", () => {
    const out = PY(`import experience as X, mesures as M
d = pathlib.Path(tempfile.mkdtemp())
for v in ('va', 'vb', 'vc'): (d / 'videos' / v).mkdir(parents=True)
X.comptes.dossier = lambda c=None: d
M.ranger(d / 'videos' / 'va', 'youtube', {'reste': 70.0})          # rangée AVANT d'entrer dans la paire
e = X.preparer('c', 'accroche', 'question ?', 12, 7)
X.associer('c', e['id'], 1, 'va', 'vb')
lb = M.ranger(d / 'videos' / 'vb', 'tiktok', {'reste': 75.0})        # rangée APRÈS
la = M.lire(d / 'videos' / 'va')['reseaux']['youtube'][0]
print(la['experience'] == e['id'], la['paire'], la['groupe'], lb['groupe'], lb['variable'])
try: X.associer('c', e['id'], 2, 'va', 'vc')
except ValueError: print('refus : une seule paire')
X.associer('c', e['id'], 1, 'vc', 'vb')                               # la paire refaite : va n'en fait plus partie
print(M.etiquette(d / 'videos' / 'va'), 'experience' in M.lire(d / 'videos' / 'va')['reseaux']['youtube'][0], M.etiquette(d / 'videos' / 'vc')['groupe'])`);
    expect(out.split("\n")).toEqual(["True 1 A B accroche", "refus : une seule paire", "None False A"]);
  });
  it("aucun de ces outils ne publie ni n'appelle un service payant", () => {
    for (const f of ["outils/mesures.py", "outils/experience.py"]) {
      const t = lire(f);
      expect(t).not.toMatch(/urllib|requests|publier\(|api\.|claude -p|subprocess/);
    }
  });
});
