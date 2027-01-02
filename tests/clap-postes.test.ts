// Clap 2.40 (fabrique-videos/kit) : jusqu'à 3 demandes en même temps (3 « postes »), le montage chacun son tour, et l'état
// d'un compte jamais écrit par deux à la fois.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");

describe("le chef d'orchestre a 3 postes", () => {
  const s = lire("app/serveur.mjs");
  it("3 demandes au plus, jamais deux sur la même vidéo, jamais deux paiements, la chaîne entière travaille seule", () => {
    expect(s).toMatch(/const POSTES_MAX = postesPourCetOrdinateur\(\);/);   // 3.04 : 1, 2 ou 3 selon l'ordinateur
    const f = s.slice(s.indexOf("function peutDemarrer(d, photo = ordre.photo())"), s.indexOf("async function boucleChef()"));
    expect(f).toMatch(/x\.cle === p\.cle/);
    expect(f).toMatch(/meme && \(p\.chaine \|\| x\.chaine\)/);
    expect(f).toMatch(/p\.argent && x\.argent/);
    expect(s).toMatch(/argent: d\.type === 'payer_voix' \|\| d\.type === 'extrait_voix'/);
  });
  it("chaque Claude sait quelle demande il sert, et Quitter arrête tous les postes", () => {
    expect(s).toMatch(/CLAP_DEMANDE: String\(id\)/);
    expect(s).toMatch(/for \(const x of chef\.postes\.values\(\)\) if \(x\.processus\) tuer\(x\.processus\);/);
    expect(lire("outils/etat.py")).toMatch(/ici = os\.environ\.get\('CLAP_DEMANDE'\)/);
  });
  it("l'état s'écrit sous verrou, côté serveur comme côté outils", () => {
    expect(s).toMatch(/const modifier = \(c, f\) => sousVerrou\(/);
    expect(lire("outils/etat.py")).toMatch(/with systeme\.verrou\(F\): _main\(\)/);
    expect(lire("outils/attendre.py")).toMatch(/with verrou\(f\):/);
  });
  it("chaque outil de montage attend son tour", () => {
    for (const f of ["outils/rendu.py", "outils/apercu.py", "outils/compilation.py", "outils/illusions/images.py"])
      expect(lire(f), f).toMatch(/systeme\.tour_moteur\(/);
    // 3.29 : le contrôle ne se sert plus du moteur vidéo (ses planches sont faites avec FFmpeg et Pillow) : il n'a plus de tour
    // à attendre. La preuve qu'il ne lance plus le moteur est dans clap-329-montage-controle.test.ts
    const V = lire("outils/verifier.py");
    expect(V).not.toMatch(/systeme\.(remotion|npx|npm)\(|courante|import rendu|rendu\.py'/);
  });
});

describe("le tour de montage, pour de vrai", () => {
  it("deux montages lancés ensemble passent l'un après l'autre", async () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-tour-"));
    fs.mkdirSync(path.join(d, "outils")); fs.mkdirSync(path.join(d, "donnees"));
    fs.copyFileSync(path.join(KIT, "outils", "systeme.py"), path.join(d, "outils", "systeme.py"));
    const script = path.join(d, "essai.py");
    fs.writeFileSync(script, "import sys, time\nsys.path.insert(0, sys.argv[2] + '/outils'); import systeme\nsysteme.tour_moteur(sys.argv[1])\nprint(f'{time.time():.3f} debut'); time.sleep(1.2); print(f'{time.time():.3f} fin')\n");
    const un = (n: string) => new Promise<number[]>((ok) => { let o = ""; const p = spawn("python3", [script, n, d], { env: { ...process.env, CLAP_TOUR_MOTEUR: "" } });
      p.stdout.on("data", (b) => (o += b)); p.on("close", () => ok(o.trim().split("\n").filter((l) => /debut|fin/.test(l)).map((l) => Number(l.split(" ")[0])))); });
    const [a, b] = await Promise.all([un("a"), un("b")]);
    const [premier, second] = a[0] < b[0] ? [a, b] : [b, a];
    expect(second[0]).toBeGreaterThanOrEqual(premier[1]);
    expect(fs.existsSync(path.join(d, "donnees", "moteur-occupe.verrou"))).toBe(false);
    fs.rmSync(d, { recursive: true, force: true });
  }, 30000);
  it("le verrou de l'état laisse passer une seule écriture à la fois", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-verrou-"));
    fs.mkdirSync(path.join(d, "outils")); fs.copyFileSync(path.join(KIT, "outils", "systeme.py"), path.join(d, "outils", "systeme.py"));
    const code = `import sys, json, threading\nsys.path.insert(0, '${d}/outils'); import systeme\nf = '${d}/etat.json'; open(f, 'w').write('{"n": 0}')\ndef ajoute():\n    for _ in range(50):\n        with systeme.verrou(f):\n            n = json.load(open(f))['n']; open(f, 'w').write(json.dumps({'n': n + 1}))\nT = [threading.Thread(target=ajoute) for _ in range(4)]\n[t.start() for t in T]; [t.join() for t in T]\nprint(json.load(open(f))['n'])`;
    expect(execFileSync("python3", ["-c", code]).toString().trim()).toBe("200");
    fs.rmSync(d, { recursive: true, force: true });
  });
});

describe("une licence remboursée bloque Clap", () => {
  it("quand le service des licences dit la commande remboursée ou annulée, la licence est marquée retirée", () => {
    const l = lire("app/licence.mjs");
    expect(l).toMatch(/if \(j\?\.retiree\) \{ L\.revoquee = true; L\.message = j\.message/);
  });
});
