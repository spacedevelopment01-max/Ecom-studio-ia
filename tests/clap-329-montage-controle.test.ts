// Clap 3.29, relecture du montage et du contrôle (« trois vidéos finies restent sur En attente du contrôleur », un ordinateur
// ancien et lent) : les planches du contrôle ne passent plus par le moteur vidéo, le contrôle écrit toujours son résultat,
// un rapport de juge mal écrit ne fait plus perdre le jugement, le moteur dit vrai sur ce qui se charge sur cet ordinateur,
// et un tour de montage n'est ni perdu par un programme qui travaille encore, ni gardé par un programme arrêté.
import { describe, it, expect } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const PY = (code: string, env: Record<string, string> = {}, timeout = 180000) =>
  execFileSync("python3", ["-c", "import sys, json; sys.path.insert(0, 'outils'); sys.dont_write_bytecode = True\n" + code],
    { cwd: KIT, encoding: "utf8", env: { ...process.env, ...env }, timeout }).trim();
const J = (x: unknown) => JSON.stringify(x);
const FIN = (s: string) => s.split("\n").pop() as string;   // la dernière ligne (les outils écrivent aussi leur résumé)
// le FFmpeg réduit du moteur vidéo : le seul FFmpeg de bien des clients (Windows surtout)
const REMOTION_FF = path.join(KIT, "moteur/node_modules/@remotion/compositor-linux-x64-gnu/ffmpeg");
const ENV_FF: Record<string, string> = fs.existsSync(REMOTION_FF) ? { LD_LIBRARY_PATH: path.dirname(REMOTION_FF), BOBINE_FFMPEG: REMOTION_FF } : {};
const video = (d: string, secondes: number) => {
  fs.mkdirSync(d, { recursive: true });
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=size=180x320:rate=30", "-f", "lavfi", "-i", "sine=frequency=330",
    "-t", String(secondes), "-pix_fmt", "yuv420p", "-c:a", "aac", path.join(d, "video.mp4")]);
  expect(r.status).toBe(0);
};
// une fausse chaîne, hors de Clap : rien ne s'écrit dans donnees/
const chaine = (secondes = 14) => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "clap-329-mc-"));
  const d = path.join(base, "videos", "x");
  video(d, secondes);
  fs.writeFileSync(path.join(base, "etat.json"), J({ videos: { x: { titre: "Essai", style: "dessin", sans_voix: true, duree: "tres_courte" } } }));
  return { base, d };
};
const AVEC_CHAINE = (base: string) => `import pathlib, comptes
BASE = pathlib.Path(${J(base)}); D = BASE / 'videos' / 'x'; comptes.dossier = lambda c=None: BASE
import verifier
sys.argv = ['verifier.py', '--compte', 'essai', '--video', 'x']
def lancer():
    try: verifier.main()
    except SystemExit as x: return 'SORTIE ' + str(x)
    return json.loads((D / 'verification.json').read_text(encoding='utf-8'))
`;

describe("3.29 : les planches du contrôle se font sans le moteur vidéo", () => {
  const V = lire("outils/verifier.py");
  it("le contrôle n'attend plus le tour du moteur et ne le lance plus ; seulement trim et scale, que le FFmpeg réduit connaît", () => {
    expect(V).not.toMatch(/tour_moteur\(|systeme\.tour\(|systeme\.(remotion|npx|npm)\(|remotion|npx|import rendu|courante/i);
    expect(V).toMatch(/systeme\.priorite_basse\(\)/);   // il peut tourner pendant un montage : sans le ralentir
    const cmd = V.slice(V.indexOf("def image_a("), V.indexOf("def planche_de("));
    expect(cmd).toContain("'-vf', f'trim=start={depuis:.2f},scale={CASE_L}:-2'");
    expect(cmd).toContain("'-vf', f'scale={CASE_L}:-2'");
    expect([...cmd.matchAll(/systeme\.ffmpeg\(\)/g)].length).toBe(2);
    expect(cmd).not.toMatch(/fps=|drawtext|overlay|tile|lavfi|rawvideo|s16le|'ffmpeg'/);
    // la même planche que celle du moteur (moteur/src/Planche.tsx) : 6 × 2 images de 240 × 427, une police de Clap
    expect(V).toMatch(/PLANCHE_COLONNES, PLANCHE_LIGNES, CASE_L, CASE_H = 6, 2, 240, 427/);
    expect(V).toMatch(/POLICES_PLANCHE = \('Bricolage-800\.ttf'/);
    expect(fs.existsSync(path.join(KIT, "moteur/public/polices/Bricolage-800.ttf"))).toBe(true);
  });

  it("pour de vrai : 12 images par planche, mêmes noms, chaque image à sa seconde, sans aucun autre programme que FFmpeg", () => {
    const { base, d } = chaine(14);
    try {
      fs.mkdirSync(path.join(d, "controle"));
      for (const f of ["planche-9.jpg", "004.png", "image-1-00.png", "debut.jpg"]) fs.writeFileSync(path.join(d, "controle", f), "x");
      const r = JSON.parse(PY(`import pathlib, os, subprocess, systeme, verifier
from PIL import Image, ImageOps, ImageChops, ImageStat
d = pathlib.Path(${J(d)}); V = d / 'video.mp4'
lances = []; vrai = subprocess.run; vraiP = subprocess.Popen
class Note(vraiP):   # tout programme lancé, par quelque chemin que ce soit, est noté
    def __init__(self, cmd, *a, **k): lances.append(pathlib.Path(str(cmd[0])).name); super().__init__(cmd, *a, **k)
def interdit(*a, **k): raise AssertionError('le contrôle a demandé le tour du moteur')
subprocess.Popen = Note; systeme.tour = interdit; systeme.tour_moteur = interdit
P = []; pl = verifier.planches(V, d, 14.0, P)
subprocess.Popen = vraiP
p1, p2 = Image.open(d / 'controle' / 'planche-1.jpg').convert('RGB'), Image.open(d / 'controle' / 'planche-2.jpg').convert('RGB')
def case(p, i): return p.crop(((i % 6) * 240, (i // 6) * 427, (i % 6) * 240 + 240, (i // 6) * 427 + 427))
def jaune(im): o = im.crop((6, 6, 120, 36)).tobytes(); return sum(1 for i in range(0, len(o), 3) if o[i] > 200 and o[i + 1] > 160 and o[i + 2] < 130)
def ecart(im, t):   # l'image de la case comparée à l'image de la vidéo à t secondes (sous l'étiquette du temps)
    f = d / 'ref.png'; vrai(['ffmpeg', '-v', 'error', '-y', '-ss', str(t), '-i', str(V), '-frames:v', '1', '-vf', 'scale=240:-2', str(f)], check=True)
    ref = ImageOps.fit(Image.open(f).convert('RGB'), (240, 427))
    return sum(ImageStat.Stat(ImageChops.difference(im.crop((0, 60, 240, 427)), ref.crop((0, 60, 240, 427)))).mean) / 3
c5 = case(p1, 5)
print(json.dumps({'pl': pl, 'P': P, 'lances': sorted(set(lances)), 'n': len(lances), 'tailles': [p1.size, p2.size],
    'jaune': [jaune(case(p1, 0)), jaune(case(p1, 11)), jaune(case(p2, 1))], 'noir': max(max(hi for lo, hi in case(p2, i).crop((20, 20, 220, 407)).getextrema()) for i in (2, 6, 11)),
    'ecarts': [round(ecart(c5, 4), 2), round(ecart(c5, 5), 2), round(ecart(c5, 6), 2)],
    'reste': sorted(x.name for x in (d / 'controle').iterdir())}))`, ENV_FF));
      expect(r.pl).toEqual(["videos/x/controle/planche-1.jpg", "videos/x/controle/planche-2.jpg"]);
      expect(r.P).toEqual([]);
      expect(r.lances.every((x: string) => /^ffmpeg(\.exe)?$/.test(x))).toBe(true);
      expect(r.n).toBe(2);   // un seul lancement par planche : la vidéo n'est décodée qu'une fois pour ses 12 images
      expect(r.tailles).toEqual([[1440, 854], [1440, 854]]);
      for (const n of r.jaune) expect(n).toBeGreaterThan(30);   // le temps écrit en jaune, en haut à gauche de chaque image
      expect(r.noir).toBeLessThan(12);   // après la dernière image (13 s), les cases restent noires
      expect(r.ecarts[1]).toBeLessThan(6);   // la case « 5 s » est bien l'image de 5 s…
      expect(r.ecarts[1]).toBeLessThan(r.ecarts[0]); expect(r.ecarts[1]).toBeLessThan(r.ecarts[2]);   // … ni celle de 4 s, ni celle de 6 s
      // les planches d'un ancien montage et les images d'un contrôle arrêté en route sont retirées ; rien d'autre
      expect(r.reste).toEqual(["debut.jpg", "planche-1.jpg", "planche-2.jpg"]);
    } finally { fs.rmSync(base, { recursive: true, force: true }); }
  }, 120000);

  it("une image que FFmpeg ne donne pas garde sa case grise et son temps : signalée au relecteur, sans bloquer", () => {
    const { base, d } = chaine(8);
    try {
      const r = JSON.parse(PY(`import pathlib, verifier
from PIL import Image
d = pathlib.Path(${J(d)}); V = d / 'video.mp4'; vrai = verifier.image_a
verifier.images_du_lot = lambda *a: None   # le lancement groupé ne donne rien : chaque image est reprise seule
verifier.image_a = lambda V, t, s: 'essai : image refusée' if abs(t - 5) < 0.01 else vrai(V, t, s)
P = []; pl = verifier.planches(V, d, 8.0, P)
p = Image.open(d / 'controle' / 'planche-1.jpg').convert('RGB')
print(json.dumps({'pl': pl, 'P': P, 'gris': p.getpixel((5 * 240 + 120, 400)), 'voisine': p.getpixel((4 * 240 + 120, 400)) != (40, 40, 40)}))`, ENV_FF));
      expect(r.pl).toEqual(["videos/x/controle/planche-1.jpg"]);
      expect(r.P.length).toBe(1);
      expect(r.P[0].gravite).toBe("a_regarder");
      expect(r.P[0].quoi).toMatch(/^planches : 1 image\(s\) de la vidéo n’ont pas pu être lues \(à 5 s\)/);
      expect(r.gris.every((x: number) => Math.abs(x - 40) < 8)).toBe(true);
      expect(r.voisine).toBe(true);
    } finally { fs.rmSync(base, { recursive: true, force: true }); }
  }, 120000);
});

describe("3.29 : le contrôle écrit toujours son résultat", () => {
  it("les planches échouent : verification.json est écrit quand même, avec tout ce qui a été trouvé et ce problème en plus", () => {
    const { base, d } = chaine(14);
    try {
      fs.mkdirSync(path.join(d, "controle"));
      fs.writeFileSync(path.join(d, "controle", "planche-1.jpg"), "celle d'un ancien montage");
      const [sans, avec] = JSON.parse(FIN(PY(AVEC_CHAINE(base) + `
verifier.images_du_lot = lambda *a: None
verifier.image_a = lambda V, t, s: 'FFmpeg ne se lance pas (essai)'
sans = lancer(); reste = sorted(x.name for x in (D / 'controle').glob('planche-*'))
import importlib; importlib.reload(verifier); comptes.dossier = lambda c=None: BASE
avec = lancer()
print(json.dumps([{**sans, 'reste': reste}, avec]))`)));
      expect(sans.ok).toBe(false);
      expect(sans.planches).toEqual([]);
      expect(sans.reste).toEqual([]);   // jamais les planches d'un ancien montage à la place de celles de cette vidéo
      const p = sans.problemes.filter((x: any) => x.quoi.startsWith("planches : "));
      expect(p.length).toBe(1);
      expect(p[0].gravite).toBe("a_corriger");
      expect(p[0].quoi).toMatch(/^planches : les images de contrôle n’ont pas pu être préparées \(FFmpeg ne se lance pas \(essai\)\) : la vidéo elle-même n’est pas en cause, ne refais pas le rendu pour ça/);
      // les autres contrôles sont tous là : les mêmes problèmes que le contrôle qui réussit ses planches
      const autres = (r: any) => r.problemes.filter((x: any) => !x.quoi.startsWith("planches : ")).map((x: any) => x.gravite + " " + x.quoi);
      expect(autres(sans)).toEqual(autres(avec));
      expect(autres(avec).length).toBeGreaterThan(0);
      expect(avec.planches).toEqual(["videos/x/controle/planche-1.jpg", "videos/x/controle/planche-2.jpg"]);
      expect(avec.duree).toBeCloseTo(14, 0);
    } finally { fs.rmSync(base, { recursive: true, force: true }); }
  }, 180000);

  it("un contrôle qui plante devient un problème « à corriger » avec sa raison : les autres contrôles et les planches sont faits", () => {
    const { base } = chaine(14);
    try {
      const [r, sansOutil] = JSON.parse(FIN(PY(AVEC_CHAINE(base) + `
def casse(*a, **k): raise KeyError('duree')
verifier.verifier_son = casse
r = lancer()
def absent(*a, **k): raise FileNotFoundError(2, 'No such file or directory', 'ffprobe')
verifier.systeme.duree = absent
print(json.dumps([r, lancer()]))`)));
      const p = r.problemes.filter((x: any) => x.quoi.startsWith("contrôle impossible ("));
      expect(p.length).toBe(1);
      expect(p[0].gravite).toBe("a_corriger");
      expect(p[0].quoi).toMatch(/^contrôle impossible \(le son\) : il manque la valeur « duree »\. Si un fichier de la vidéo est cité, corrige-le ; si c’est un outil de Clap qui manque, lance outils\/moteur\.py --reparer ; puis relance outils\/verifier\.py$/);
      expect(r.ok).toBe(false);   // jamais une vidéo validée sans un de ses contrôles
      expect(r.planches.length).toBe(2);
      // sans l'outil qui lit la vidéo : le résultat est écrit quand même, et dit quoi faire
      expect(sansOutil.ok).toBe(false);
      expect(sansOutil.problemes.length).toBe(1);
      expect(sansOutil.problemes[0].quoi).toMatch(/^contrôle impossible \(la durée de la vidéo\) : fichier ou programme introuvable : ffprobe\. La vidéo elle-même n’est pas en cause/);
    } finally { fs.rmSync(base, { recursive: true, force: true }); }
  }, 180000);

  it("chaque contrôle passe par essayer(), et la raison d'une panne se dit en français simple", () => {
    const V = lire("outils/verifier.py");
    const m = V.slice(V.indexOf("def main():"));
    for (const f of ["verifier_voix", "verifier_pauses", "fin_tenue", "verifier_image", "verifier_rythme", "verifier_debut", "verifier_son", "verifier_textes",
      "verifier_serie", "verifier_style", "verifier_bruitages", "verifier_sujet", "relances.controler", "verifier_fin"])
      expect(m, f).toMatch(new RegExp(`essayer\\(P, '[^']+', ${f.replace(".", "\\.")}, `));
    // rien ne se lance plus hors de essayer() (sauf les planches, dans leur propre try, en dernier)
    expect(m.replace(/essayer\(P, '[^']+', [a-z_.]+, /g, "")).not.toMatch(/\b(verifier_[a-z_]+|fin_tenue|relances\.controler)\(/);
    expect(m.indexOf("pl = planches(V, d, duree, P)")).toBeGreaterThan(m.indexOf("verifier_fin"));
    const r = JSON.parse(PY(`import verifier, subprocess
R = verifier.raison
try: json.loads('{"a": 1,\\n "b": }')
except Exception as x: j = R(x)
print(json.dumps([R(FileNotFoundError(2, 'x', '/a/b/config.json')), R(PermissionError(13, 'x', 'C:/v/video.mp4')), j, R(subprocess.TimeoutExpired('ffmpeg', 3)),
    R(KeyError('duree')), R(ValueError("could not convert string to float: ''")), R(MemoryError()), R(RuntimeError('autre chose'))]))`));
    expect(r).toEqual(["fichier ou programme introuvable : config.json", "accès refusé au fichier video.mp4 (il est peut-être ouvert dans un autre programme)",
      "un fichier JSON est mal écrit (ligne 2)", "un outil n’a pas répondu à temps", "il manque la valeur « duree »",
      "une valeur n’a pas la forme attendue (could not convert string to float: '')", "l’ordinateur n’a plus assez de mémoire", "autre chose"]);
  });
});

describe("3.29 : un rapport de juge mal écrit ne fait plus perdre le jugement", () => {
  it("le rapport se lit entouré de ```, sous un autre nom de fichier, ou dans le mot de fin ; jamais un fichier d'avant l'appel", () => {
    const r = JSON.parse(PY(`import juge_debut as JD, pathlib, tempfile, time, os
T = pathlib.Path(tempfile.mkdtemp(prefix='clap-aveugle-')); f = T / 'rapport.json'; t0 = time.time()
R = []
f.write_text('Voici mon rapport :\\n\`\`\`json\\n{"vu": "un soleil", "envie_2s": 1}\\n\`\`\`\\nBonne journée', encoding='utf-8')
R.append(JD.lire_rapport(f, t0, JD.CLES_SPECTATEUR))
f.unlink(); (T / 'Rapport final.txt').write_text('{"criteres": [1, 1, 0.5, 1, 1]}', encoding='utf-8')
R.append(JD.lire_rapport(f, t0, ('criteres',)))
R.append(JD.lire_rapport(f, t0, JD.CLES_SPECTATEUR))   # un objet qui n'a aucune des clés attendues n'est pas le rapport
(T / 'Rapport final.txt').unlink(); JD.DERNIER['texte'] = 'Je n’ai pas pu écrire le fichier. {"choix": "B", "pourquoi": "plus clair"}'
R.append(JD.lire_rapport(f, t0, ('choix',)))
JD.DERNIER['texte'] = ''; f.write_text('{"vu": "ancien"}', encoding='utf-8'); os.utime(f, (t0 - 600, t0 - 600))
R.append(JD.lire_rapport(f, t0, JD.CLES_SPECTATEUR))
R.append(JD.json_dans('{pas du json} puis {"a": {"b": 2}}')); R.append(JD.json_dans('rien ici')); R.append(JD.json_dans('[1, 2]'))
print(json.dumps(R))`));
    expect(r).toEqual([{ vu: "un soleil", envie_2s: 1 }, { criteres: [1, 1, 0.5, 1, 1] }, null, { choix: "B", pourquoi: "plus clair" }, null, { a: { b: 2 } }, null, null]);
  });

  it("un juge qui répond sans rapport lisible est rappelé une fois, pas plus ; un juge en erreur n'est jamais rappelé", () => {
    const r = JSON.parse(PY(`import juge_debut as JD, pathlib, tempfile
T = pathlib.Path(tempfile.mkdtemp(prefix='clap-aveugle-')); f = T / 'rapport.json'
def cas(reponses):
    appels = []
    def faux(compte, vid, texte, dossier=None):
        appels.append(texte.endswith(JD.REDIS)); r = reponses[min(len(appels), len(reponses)) - 1]
        if f.exists(): f.unlink()
        if r.get('ecrit') is not None: f.write_text(r['ecrit'], encoding='utf-8')
        return r.get('erreur')
    JD.appeler = faux; dit = []
    j, err = JD.demander('c', 'x', 'CONSIGNE', T, f, ('vu',), dit.append)
    return [j, err, appels, len(dit)]
print(json.dumps([cas([{'ecrit': 'pas de json'}, {'ecrit': '{"vu": "un pont"}'}]), cas([{'ecrit': '{"vu": "du premier coup"}'}]),
    cas([{'erreur': 'forfait en pause'}]), cas([{'ecrit': 'rien'}, {'ecrit': 'toujours rien'}, {'ecrit': '{"vu": "trop tard"}'}])]))`));
    expect(r[0]).toEqual([{ vu: "un pont" }, null, [false, true], 1]);   // redemandé une fois, avec la phrase qui le dit
    expect(r[1]).toEqual([{ vu: "du premier coup" }, null, [false], 0]);
    expect(r[2]).toEqual([null, "forfait en pause", [false], 0]);   // c'est Clap qui décide quand réessayer
    expect(r[3]).toEqual([null, null, [false, true], 1]);   // deux appels au plus
    const JDt = lire("outils/juge_debut.py");
    expect(JDt).toMatch(/demander\(compte, vid, consigne_spectateur\(ici\(img\), ici\(sortie\), M, sans_voix\), T, sortie, CLES_SPECTATEUR, dire\)/);
    expect(JDt).toMatch(/demander\(compte, vid, consigne_relecteur\(ici\(img\), ici\(sortie\), /);
    expect(lire("outils/debuts.py")).toMatch(/JD\.demander\(compte, vid, consigne_comparer\(JD\.ici\(imgs\[0\]\), JD\.ici\(imgs\[1\]\), JD\.ici\(sortie\), mots\), T, sortie, \('choix',\)\)/);
  });

  it("le juge reçoit le nom de ses fichiers, jamais leur chemin complet (écrit autrement par Windows et par le Mac)", () => {
    const r = JSON.parse(PY(`import juge_debut as JD, pathlib, tempfile
T = pathlib.Path(tempfile.mkdtemp(prefix='clap-aveugle-'))
a, b = JD.ici(T / 'debut.jpg'), JD.ici(T / 'rapport.json')
c = JD.consigne_spectateur(a, b, None, False)
print(json.dumps([a, b, str(T) in c, 'debut.jpg' in c and 'rapport.json' in c]))`));
    expect(r).toEqual(["« debut.jpg », dans ton dossier de travail", "« rapport.json », dans ton dossier de travail", false, true]);
  });

  it("après un jugement réussi, l'outil ne s'arrête plus en erreur : mot sans temps, montage impossible à mettre de côté", () => {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), "clap-329-jd-"));
    try {
      const d = path.join(base, "videos", "x"); fs.mkdirSync(d, { recursive: true });
      fs.writeFileSync(path.join(d, "video.mp4"), "une vidéo"); fs.writeFileSync(path.join(d, "plans.tsx"), "export const PLANS = [];");
      const out = PY(`import juge_debut as JD, pathlib
base = pathlib.Path(${J(base)}); d = base / 'videos' / 'x'; V = d / 'video.mp4'
faux = {'version': 2, 'note': 9.0, 'arret': 0.9, 'ressenti': 'curieux', 'criteres': dict(zip(JD.CRITERES, [1, 1, 1, 0.5, 1])), 'compris': 1.0, 'compris_muet': 0.5,
        'attente_coherente': 1.0, 'premiere_preuve': 1.0, 'flou_2s': '', 'manque_5s': '', 'contradiction': '', 'defaut': '', 'a_changer': 'rien', 'mieux': '',
        'spectateurs': {'muet': {'vu': 'un soleil'}, 'son': {'vu': 'la lumière'}}, 'mesures': {'mot_porteur': {'mot': 'lumière', 't': None, 'dit': None, 'ecrit': None}}, 'limite': ''}
faux['valide'] = JD.valide(faux)
JD.infos = lambda c, vid: (base, {'style': 'dessin'}, d, V); JD.planche = lambda *a, **k: 'debut.jpg'; JD.juger_aveugle = lambda *a, **k: (dict(faux), None)
vrai = JD.shutil.copy2
def plein(src, dst, *a, **k):
    if pathlib.Path(dst).name == 'plans.tsx': raise OSError(28, 'No space left on device')
    return vrai(src, dst, *a, **k)
JD.shutil.copy2 = plein
sys.argv = ['juge_debut.py', '--compte', 'c', '--video', 'x']
JD.main()
print('CODE 0', json.loads((d / 'debut-jugement.json').read_text(encoding='utf-8'))['note'], sorted(x.name for x in (d / 'versions').iterdir()))`);
      expect(out).toMatch(/le mot qui donne le sens : « lumière » ni dit, ni écrit avant 5 s/);
      expect(out).toMatch(/ce montage n’a pas pu être mis de côté : OSError, le disque est peut-être plein ; le jugement, lui, est bien noté/);
      expect(out).toMatch(/CODE 0 9\.0 \[\]$/);   // le jugement est écrit ; aucune version à moitié rangée
    } finally { fs.rmSync(base, { recursive: true, force: true }); }
  });
});

describe("3.29 : les bruitages se mesurent aussi sous Windows", () => {
  it("le son est lu par le FFmpeg de Clap, dans un fichier temporaire refermé puis effacé", () => {
    const B = lire("outils/bruitages.py");
    const f = B.slice(B.indexOf("def lire_mono("), B.indexOf("_ATTAQUE = {}"));
    expect(f).toMatch(/fd, nom = tempfile\.mkstemp\(suffix='\.wav'\); os\.close\(fd\)/);
    expect(f).toMatch(/import systeme; ff = systeme\.ffmpeg\(\)/);
    expect(B).toMatch(/lire_mono\(BANQUE\.parent \/ fichier, 3\)/);
    expect(B).toMatch(/lire_mono\(BANQUE\.parent \/ fichier, du\)/);
    expect(B).not.toMatch(/subprocess\.run\(\['ffmpeg'/);
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-329-br-"));
    try {
      const r = JSON.parse(PY(`import bruitages, tempfile, pathlib, wave, struct, math, os
d = pathlib.Path(${J(d)}); tempfile.tempdir = str(d / 'tmp'); (d / 'tmp').mkdir()
with wave.open(str(d / 'son.wav'), 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(44100)
    w.writeframes(b''.join(struct.pack('<hh', *[int(12000 * math.sin(2 * math.pi * 440 * i / 44100))] * 2) for i in range(88200)))
ouverts = lambda: len(os.listdir('/proc/self/fd')) if os.path.isdir('/proc/self/fd') else 0
avant = ouverts()
y = bruitages.lire_mono(d / 'son.wav', 1); z = bruitages.lire_mono(d / 'son.wav')
print(json.dumps([len(y), len(z), round(float(abs(y).max()), 2), os.listdir(d / 'tmp'), ouverts() - avant]))`, ENV_FF));
      expect(r).toEqual([22050, 44100, 0.37, [], 0]);
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  });

  it("un son posé avant 3.29 sous Windows, qui passait le contrôle, est signalé au relecteur ; partout ailleurs, « trop fort » reste à corriger", () => {
    const r = JSON.parse(PY(`import verifier, bruitages, pathlib, tempfile
catal = verifier.lire_json(verifier.M / 'public' / 'bruitages' / 'catalogue.json', [])
x = catal[0]; n = x['fichier']; cat = n.split('/')[1]; cata = max(0.25, min(8.0, float(x.get('egal') or 1))); plafond = verifier.volume_max(cat)
bruitages.egal_joue = lambda fichier, du=None: cata * 0.5   # la vraie mesure : ce son est deux fois plus fort que ne le dit le catalogue
d = pathlib.Path(tempfile.mkdtemp())
def cas(win, v, mesure=None):
    (d / 'config.json').write_text(json.dumps({'duree': 30, 'sons': [[3, n, round(v, 3)]], **({'sons_mesure': mesure} if mesure else {})}), encoding='utf-8')
    verifier.systeme.WIN = win; P = []; verifier.verifier_bruitages(d, 'dessin', P); verifier.systeme.WIN = False
    return [[p['gravite'], p['quoi'][:18]] for p in P]
print(json.dumps([cas(False, plafond * cata * 0.9), cas(True, plafond * cata * 0.9), cas(True, plafond * cata * 1.5), cas(False, plafond * cata * 0.45), cas(True, plafond * cata * 0.45), cas(True, plafond * cata * 0.9, 'reelle')]))`));
    expect(r[0]).toEqual([["a_corriger", "bruitage trop fort"]]);   // Mac, Linux : rien ne change
    expect(r[1]).toEqual([["a_regarder", "bruitage peut-être"]]);   // Windows, réglé d'après le catalogue comme avant 3.29
    expect(r[2]).toEqual([["a_corriger", "bruitage trop fort"]]);   // Windows, trop fort même d'après le catalogue
    expect(r[3]).toEqual([]); expect(r[4]).toEqual([]);
    expect(r[5]).toEqual([["a_corriger", "bruitage trop fort"]]);   // Windows, posé depuis la 3.29 avec de vraies mesures : aucune tolérance
  });
});

describe("3.29 : le rendu reconnaît la 3D et rend sa couverture comme la vidéo", () => {
  const R = lire("outils/rendu.py");
  it("un import écrit avec des guillemets doubles est reconnu comme un import en 3D (rendu logiciel)", () => {
    const m = R.match(/trois_d = bool\(re\.search\((r""".*?"""), pt\)\)/);
    expect(m).not.toBeNull();
    const r = JSON.parse(PY(`import re
motif = ${m![1]}
print(json.dumps([bool(re.search(motif, pt)) for pt in ("import {Decoupe} from '../formats/decoupe';", 'import {Decoupe} from "../formats/decoupe";', 'import {Pixels} from "../formats/pixels"',
    "import {Scene3D} from '../modules/3d'", 'import {Scene3D} from "../modules/3d";', "import {Quiz} from '../formats'", 'import {x} from "../modules/3dimensions"')]))`));
    // 3.34 : la découpe et les pixels sont photographiés dans l'atelier et peints point par point ; il ne reste que la nouveauté « Explications en 3D »
    expect(r).toEqual([false, false, false, true, true, false, false]);
  });
  it("l'image de couverture reçoit les mêmes réglages de rendu que la vidéo (la 3D logicielle comprise)", () => {
    expect(R).toMatch(/'still', 'src\/index\.ts', 'Video', D \/ 'couverture\.jpg', [^\n]*\*nav, \*rythme\[1:\], '--image-format=jpeg', '--jpeg-quality=92'/);
  });
});

describe("3.29 : le moteur vidéo dit vrai sur cet ordinateur", () => {
  const M = lire("outils/moteur.py");
  it("les modules Python sont chargés pour de vrai, dans un autre Python : absent, refusé par le processeur, ou Python qui s'arrête net", () => {
    const c = M.slice(M.indexOf("def controles():"), M.indexOf("ESSAI_INDEX"));
    expect(c).toMatch(/for cle, txt in essai_python\(\): manque\.append\(cle\); details\.append\(txt\)/);
    expect(c).not.toMatch(/find_spec\('(faster_whisper|numpy|PIL)'\)/);
    // le premier geste d'une vraie transcription (un processeur sans SSE4.1 charge faster-whisper mais s'arrête là)
    expect(M).toMatch(/ctranslate2\.StorageView\.from_array\(numpy\.ones\(\(2, 3\), numpy\.float32\)\)/);
    expect(M).toMatch(/'calcul': "Les outils de calcul et d’image de Clap \(numpy, Pillow\) ne se chargent pas sur cet ordinateur\."/);
    expect(M).toMatch(/if manque & \{'transcription', 'calcul'\}: reparer_transcription\(faites\)/);
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-329-py-"));
    try {
      fs.writeFileSync(path.join(d, "faux_vieux.py"), "raise RuntimeError(\"NumPy was built with baseline optimizations: (X86_V2) but your machine doesn't support: (X86_V2).\")\n");
      fs.writeFileSync(path.join(d, "faux_arret.py"), "import os, signal\nos.kill(os.getpid(), signal.SIGILL)\n");
      fs.writeFileSync(path.join(d, "faux_bon.py"), "x = 1\n");
      const r = JSON.parse(PY(`import moteur
moteur.ENV = {**moteur.ENV, 'PYTHONPATH': ${J(d)}}
print(json.dumps([moteur.essai_python(), moteur.essai_python((('faux_bon', 'calcul', 'A'), ('module_absent_329', 'calcul', 'B'), ('numpy_absent_329', 'transcription', 'C'))),
    moteur.essai_python((('faux_vieux', 'calcul', 'numpy (les calculs de Clap)'), ('faux_bon', 'calcul', 'A'))),
    moteur.essai_python((('faux_arret', 'calcul', 'numpy (les calculs de Clap)'), ('faux_vieux', 'transcription', 'faster-whisper'), ('faux_bon', 'calcul', 'A'))),
    moteur.essai_python((('faux_bon', 'calcul', 'A'),), python='/nulle/part/python')]))`));
      expect(r[0]).toEqual([]);   // ici, numpy, Pillow et faster-whisper se chargent et le premier geste de la transcription passe
      expect(r[1]).toEqual([["calcul", "module Python absent : module_absent_329"], ["transcription", "module Python absent : numpy_absent_329"]]);
      expect(r[2].length).toBe(1);
      expect(r[2][0][0]).toBe("calcul");
      expect(r[2][0][1]).toMatch(/^numpy \(les calculs de Clap\) ne se charge pas sur cet ordinateur : son processeur est trop ancien pour cette version \(RuntimeError : NumPy was built with baseline/);
      // Python arrêté net par le premier module : il est nommé, et les suivants sont essayés quand même
      expect(r[3].length).toBe(2);
      expect(r[3][0][1]).toMatch(/^numpy \(les calculs de Clap\) ne se charge pas sur cet ordinateur : Python s’arrête net en le chargeant \(code -?\d+\)\. Le processeur est sans doute trop ancien pour cette version\.$/);
      expect(r[3][1][0]).toBe("transcription");
      expect(r[4]).toEqual([["calcul", expect.stringMatching(/^A : Python ne se lance pas \(/)]]);
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  }, 120000);

  it("un outil arrêté à sa limite de temps n'en laisse aucun autre derrière lui", () => {
    expect(M).toMatch(/if WIN: [^\n]*import arreter; arreter\.arreter_arbre\(p\.pid\)/);   // Windows : lui et tout ce qu'il a lancé (outils/arreter.py, essayé dans clap-333-arret)
    expect(M).toMatch(/tuer_arbre\(p\); p\.wait\(\); noter\(f'   arrêté après \{minutes\} min'\)/);
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-329-arbre-"));
    try {
      const r = JSON.parse(FIN(PY(`import moteur, pathlib, time, os
f = pathlib.Path(${J(path.join(d, "enfant.pid"))})
moteur.toucher_verrou = lambda: None   # rien ne s'écrit dans donnees/ pendant cet essai
code = "import subprocess, sys, time; p = subprocess.Popen([sys.executable, '-c', 'import time; time.sleep(120)']); open(sys.argv[1], 'w').write(str(p.pid)); time.sleep(120)"
t0 = time.time(); c, _ = moteur.executer([sys.executable, '-c', code, f], minutes=0.05, quoi='essai')
pid = int(f.read_text()); time.sleep(0.5)
def vivant(p):
    try:
        os.kill(p, 0); return 'zombie' not in open(f'/proc/{p}/status').read() if os.path.exists(f'/proc/{p}/status') else True
    except OSError: return False
print(json.dumps([c != 0, vivant(pid), time.time() - t0 < 30]))`)));
      expect(r).toEqual([true, false, true]);
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  }, 60000);

  it("l'image d'essai en 3D dit si les styles en 3D se montent, sans jamais changer « le moteur est prêt »", () => {
    expect(M).toMatch(/ESSAI_VERSION = '2'/);
    expect(M).toMatch(/\{version\(\)\}\|\{ESSAI_VERSION\}\|/);   // l'essai se refait une fois avec cette version
    expect(M).toMatch(/'still', 'essai\/index3d\.tsx', 'Essai3D', image, '--scale=0\.25', '--gl=swangle'/);
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-329-3d-"));
    try {
      const r = JSON.parse(PY(`import moteur, pathlib
from PIL import Image
T = pathlib.Path(${J(d)}); moteur.D = T; moteur.SORTIE = T / 'moteur.json'; moteur.noter = lambda *a, **k: None
moteur.controles = lambda: ([], []); moteur.signature = lambda: 'sig'
def essai_qui(trois):
    def f(): moteur.ESSAI_3D.clear(); moteur.ESSAI_3D.update(trois); return True, ''
    return f
R = []
for trois in ({'ok': False, 'duree_s': 3, 'erreur': 'La 3D a rendu une image vide'}, {'ok': None, 'duree_s': 900, 'erreur': 'pas finie'}, {'ok': True, 'duree_s': 4}):
    moteur.essai = essai_qui(trois); r = moteur.verifier(forcer_essai=True); R.append([r['ok'], r['styles_3d'], r['manque'], r['essai']['trois_d']['ok']])
# déjà essayé avec cette installation : rien n'est refait, la réponse est gardée
moteur.essai = essai_qui({'ok': False, 'duree_s': 3, 'erreur': 'x'}); moteur.enregistrer(moteur.verifier(forcer_essai=True))
def jamais(): raise AssertionError('le rendu d’essai ne se refait pas')
moteur.essai = jamais; r = moteur.verifier(); R.append([r['ok'], r['styles_3d'], json.loads(moteur.SORTIE.read_text(encoding='utf-8'))['styles_3d']])
# une installation qui a changé depuis : on ne sait plus
moteur.signature = lambda: 'autre'; r = moteur.verifier(rapide=True); R.append([r['ok'], r['styles_3d']])
# l'image elle-même : une erreur du moteur, une image vide, une image où le cube se voit
E = T / 'essai'; E.mkdir()
def rend(couleur):
    def ex(cmd, **k):
        if couleur: Image.new('RGB', (270, 480), couleur).save(cmd[cmd.index('Essai3D') + 1])
        return (0 if couleur else 1), 'Error: WebGL context could not be created'
    return ex
I = []
for couleur in (None, (10, 14, 30), (224, 122, 58)):
    moteur.executer = rend(couleur); x = moteur.essai_3d(E, T, []); I.append([x['ok'], x.get('erreur', '')[:60]])
print(json.dumps([R, I]))`));
      expect(r[0][0]).toEqual([true, false, [], false]);   // la 3D ne se monte pas : le moteur reste prêt pour tout le reste
      expect(r[0][1]).toEqual([true, null, [], null]);     // pas finie en 15 minutes : ni oui, ni non
      expect(r[0][2]).toEqual([true, true, [], true]);
      expect(r[0][3]).toEqual([true, false, false]);
      expect(r[0][4]).toEqual([false, null]);
      expect(r[1][0]).toEqual([false, "Error: WebGL context could not be created"]);
      expect(r[1][1][0]).toBe(false);
      expect(r[1][1][1]).toMatch(/^La 3D a rendu une image vide : le rendu logiciel ne démarre/);
      expect(r[1][2]).toEqual([true, ""]);
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  });

  it("3.34 : plus aucun style livré à tous n'est en 3D, l'image d'essai en 3D ne se fait donc plus ; elle revient dès qu'un style en a besoin", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-334-sans-3d-"));
    try {
      const r = JSON.parse(PY(`import moteur, pathlib, types
T = pathlib.Path(${J(d)}); moteur.D = T; moteur.SORTIE = T / 'moteur.json'; moteur.M = T / 'moteur'; (moteur.M / 'public').mkdir(parents=True); moteur.noter = lambda *a, **k: None
moteur.controles = lambda: ([], []); moteur.signature = lambda: 'sig'; moteur.trois_d = lambda: False; moteur.remotion_cmd = lambda: ['remotion']; moteur.ffmpeg = lambda: ('ffmpeg', 'ffprobe')
faits = []
def executer(cmd, **k):
    faits.append(k['quoi']); pathlib.Path(str([x for x in cmd if str(x).endswith(('.mp4', '.png'))][-1])).write_bytes(b'x'); return 0, ''
moteur.executer = executer
moteur.subprocess = types.SimpleNamespace(run=lambda *a, **k: types.SimpleNamespace(stdout=json.dumps({'streams': [{'codec_type': 'video'}, {'codec_type': 'audio'}], 'format': {'duration': '1.0'}})))
def trois(*a): faits.append('3D'); return {'ok': False, 'duree_s': 1, 'erreur': 'x'}
moteur.essai_3d = trois; R = [list(moteur.STYLES_3D)]
for styles in (moteur.STYLES_3D, ('un-futur-style',)):
    faits.clear(); moteur.STYLES_3D = styles; r = moteur.verifier(forcer_essai=True); R.append([r['ok'], r['styles_3d'], 'trois_d' in r['essai'], faits[:]])
print(json.dumps(R))`));
      expect(r[0]).toEqual([]); expect(r[1]).toEqual([true, null, false, ["rendu d’essai", "son de l’essai", "image de l’essai"]]);   // rien n'est refusé, rien n'est attendu
      expect(r[2]).toEqual([true, false, true, ["rendu d’essai", "son de l’essai", "image de l’essai", "3D"]]);
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
    // les trois listes disent la même chose : aucun style
    expect(lire("app/page.html").match(/const STYLES_3D = [^\n;]*/)![0]).toBe("const STYLES_3D = []"); expect(lire("app/serveur.mjs").match(/const STYLES_3D = [^\n;]*/)![0]).toBe("const STYLES_3D = new Set([])");
  });

  it("une réparation écrit moteur.json au fur et à mesure, sans jamais se dire ratée tant qu'elle travaille", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-329-rep-"));
    try {
      const r = JSON.parse(PY(`import moteur, pathlib
T = pathlib.Path(${J(d)}); moteur.D = T; moteur.SORTIE = T / 'moteur.json'; moteur.noter = lambda *a, **k: None; moteur.raccourcis_bash = lambda: None
tours = []
def faux_verifier(rapide=False, forcer_essai=False):
    tours.append(1); ok = len(tours) > 1
    return {'ok': ok, 'date': '2026-12-15T10:00:0%d' % len(tours), 'manque': [] if ok else ['sons', 'musiques'], 'details': [] if ok else ['bruitages absents'], 'erreur': ''}
moteur.verifier = faux_verifier
vus = []
lire = lambda: json.loads(moteur.SORTIE.read_text(encoding='utf-8'))
def sons(faites): vus.append(lire()); faites.append('bruitages')
def musiques(faites): vus.append(lire()); faites.append('musiques')
moteur.reparer_sons = sons; moteur.reparer_musiques = musiques
r = moteur.reparer()
print(json.dumps([[[x['ok'], x['manque'], x['reparation']] for x in vus], r['ok'], r['reparation']]))`));
      // avant la première réparation : ce qui manque est déjà écrit ; après chacune : ce qui est fait
      expect(r[0][0]).toEqual([false, ["sons", "musiques"], { date: "2026-12-15T10:00:01", faite: [], ok: null, en_cours: true }]);
      expect(r[0][1]).toEqual([false, ["sons", "musiques"], { date: "2026-12-15T10:00:01", faite: ["bruitages"], ok: null, en_cours: true }]);
      expect(r[1]).toBe(true);
      expect(r[2]).toEqual({ date: "2026-12-15T10:00:02", faite: ["bruitages", "musiques"], ok: true });
      // le serveur ne dit « réparation ratée » que pour ok === false : jamais pendant qu'elle travaille
      expect(lire("app/serveur.mjs")).toMatch(/m\.reparation\?\.ok === false && m\.reparation\.date === m\.date/);
      // et un simple contrôle ne recopie jamais la trace d'une réparation arrêtée en route
      expect(M).toMatch(/if 'reparation' not in r and isinstance\(precedent\.get\('reparation'\), dict\) and not precedent\['reparation'\]\.get\('en_cours'\): r\['reparation'\] = precedent\['reparation'\]/);
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  });
});

describe("3.29 : un tour de montage ni perdu en route, ni gardé par un programme arrêté", () => {
  it("le tour note le moment où son programme a démarré ; lui seul le garde, quelle que soit la durée", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-329-tour-"));
    try {
      fs.mkdirSync(path.join(d, "outils")); fs.mkdirSync(path.join(d, "donnees"));
      fs.copyFileSync(path.join(KIT, "outils", "systeme.py"), path.join(d, "outils", "systeme.py"));
      const r = JSON.parse(execFileSync("python3", ["-c", `import sys, json, os, subprocess, time, pathlib
D = pathlib.Path(${J(d)}); sys.path.insert(0, str(D / 'outils')); sys.dont_write_bytecode = True
import systeme
V = D / 'donnees' / 'moteur-occupe.verrou'
env = {**os.environ, 'CLAP_TOUR_MOTEUR': '', 'CLAP_SERVEUR_PID': ''}
prendre = "import sys, time; sys.path.insert(0, sys.argv[1] + '/outils'); sys.dont_write_bytecode = True; import systeme, json; systeme.tour('moteur', 'b'); print('PRIS', json.dumps(json.loads(open(sys.argv[1] + '/donnees/moteur-occupe.verrou').read()).get('ne')), flush=True)"
def essai(verrou, attente=5):
    """un autre montage demande le tour : l'a-t-il en « attente » secondes ?"""
    V.write_text(json.dumps(verrou), encoding='utf-8')
    p = subprocess.Popen([sys.executable, '-c', prendre, str(D)], stdout=subprocess.PIPE, text=True, env=env)
    try: out = p.communicate(timeout=attente)[0]
    except subprocess.TimeoutExpired: p.kill(); out = p.communicate()[0]
    try: V.unlink()
    except OSError: pass
    return 'PRIS' in out
tenant = subprocess.Popen([sys.executable, '-c', 'import time; time.sleep(120)'])
ne = systeme._naissance(tenant.pid); h = 3600
R = {'ne': [bool(ne), ne == systeme._naissance(tenant.pid), ne != systeme._naissance(os.getpid()), systeme._naissance(999999999), systeme._naissance('x')],
     'ps': [bool(systeme._naissance_ps(tenant.pid)), systeme._naissance_ps(tenant.pid) == systeme._naissance_ps(tenant.pid)],
     'vivant': [systeme._vivant(tenant.pid), systeme._vivant(tenant.pid, ne), systeme._vivant(tenant.pid, 'l1')],
     # le même programme, qui travaille depuis 10 heures (un montage très long sur un ordinateur lent) : il garde son tour
     'meme_10h': essai({'pid': tenant.pid, 'jeton': 'a', 'depuis': time.time() - 10 * h, 'serveur': '', 'ne': ne}),
     # son numéro redonné à un autre logiciel (un autre moment de démarrage) : le tour est repris tout de suite
     'numero_redonne': essai({'pid': tenant.pid, 'jeton': 'a', 'depuis': time.time() - 60, 'serveur': '', 'ne': 'l1'}),
     # un tour pris par un Clap d'avant 3.29 (sans « ne ») : la règle d'avant, à l'âge
     'ancien_10min': essai({'pid': tenant.pid, 'jeton': 'a', 'depuis': time.time() - 600, 'serveur': ''}),
     'ancien_2h': essai({'pid': tenant.pid, 'jeton': 'a', 'depuis': time.time() - 2 * h, 'serveur': ''})}
tenant.kill(); tenant.wait()
R['arrete'] = essai({'pid': tenant.pid, 'jeton': 'a', 'depuis': time.time() - 5, 'serveur': '', 'ne': ne})
# et le tour qu'on prend porte bien ce moment
p = subprocess.run([sys.executable, '-c', prendre, str(D)], capture_output=True, text=True, env=env, timeout=30)
R['ecrit'] = p.stdout.strip()
print(json.dumps(R))`], { encoding: "utf8", timeout: 90000 }).trim());
      expect(r.ne).toEqual([true, true, true, null, null]);
      expect(r.ps).toEqual([true, true]);   // la façon du Mac (ps), qui marche aussi ici
      expect(r.vivant).toEqual([true, true, false]);
      expect(r.meme_10h).toBe(false);
      expect(r.numero_redonne).toBe(true);
      expect(r.ancien_10min).toBe(false);
      expect(r.ancien_2h).toBe(true);
      expect(r.arrete).toBe(true);
      expect(r.ecrit).toMatch(/^PRIS "[lwp].+"$/);
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  }, 120000);

  it("Windows et Mac : le moment de démarrage se lit sans rien installer, et sans lui on s'en tient au numéro, comme avant", () => {
    const S = lire("outils/systeme.py");
    const n = S.slice(S.indexOf("def _naissance(pid):"), S.indexOf("def _tourne(pid):"));
    expect(n).toMatch(/k\.OpenProcess\(0x1000, False, pid\)/);
    expect(n).toMatch(/k\.GetProcessTimes\(ctypes\.c_void_p\(h\), /);
    expect(n).toMatch(/\['ps', '-o', 'lstart=', '-p', str\(int\(pid\)\)\]/);
    expect(n).toMatch(/'LC_ALL': 'C', 'LANG': 'C', 'TZ': 'UTC'/);
    expect(n).toMatch(/if n is not None and n != str\(ne\): return False/);
    expect(S).not.toMatch(/import psutil/);
    expect(S).toMatch(/'ne': _naissance\(os\.getpid\(\)\)/);
    expect(S).toMatch(/perime = not vivant or \(not lui_meme and _time\.time\(\) - float\(h\.get\('depuis', 0\)\) > \(5 \* 3600 if quoi in \('voix', 'lourd'\) else 90 \* 60\)\)/);
  });
});
