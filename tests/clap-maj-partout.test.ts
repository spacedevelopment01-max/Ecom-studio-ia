// Clap 2.86 (fabrique-videos/kit) : la mise à jour arrive chez tous les clients et se fait toute seule après le clic.
// - le paquet se télécharge par plusieurs chemins (certificat refusé par la liste de l'ordinateur : certifi, puis curl) ;
// - après l'installation, le Clap ouvert (ancienne version) est arrêté et la nouvelle démarre, sans rien demander ;
// - les paquets passent par le service (/paquet/<nom>), joignable sans chiffrement, contrôlés par leur empreinte ;
// - une nouvelle version se voit dans l'heure, et tout de suite quand la page Aide s'ouvre.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { execFileSync, spawn } from "node:child_process";
// @ts-expect-error module JavaScript du kit, sans types
import { nomPaquetOk } from "../fabrique-videos/kit/vendeur/licences/service.js";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const PY_MAJ = path.join(KIT, "outils", "mise_a_jour.py");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const neuf = () => fs.mkdtempSync(path.join(os.tmpdir(), "clap-maj-"));

describe("le téléchargement du paquet", () => {
  it("passe par la liste de certificats tenue à jour quand celle de l'ordinateur refuse le certificat", () => {
    const d = neuf(), z = path.join(d, "clap.zip");
    const script = `
import sys, ssl, urllib.request, urllib.error, importlib.util, pathlib
spec = importlib.util.spec_from_file_location('maj', sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
appels = []
class R:
    def __init__(s): s.d = [b'paquet']
    def read(s, n=-1): return s.d.pop() if s.d else b''
    def __enter__(s): return s
    def __exit__(s, *a): return False
def faux(req, timeout=None, context=None):
    appels.append(context)
    if context is None: raise urllib.error.URLError(ssl.SSLCertVerificationError(1, 'certificate has expired'))
    return R()
urllib.request.urlopen = faux
m.telecharger('https://exemple.invalid/clap.zip', pathlib.Path(sys.argv[2]))
print(len(appels), pathlib.Path(sys.argv[2]).read_bytes().decode())
`;
    const sortie = execFileSync("python3", ["-c", script, PY_MAJ, z], { encoding: "utf8" }).trim();
    expect(sortie).toBe("2 paquet");
  });

  // 3.29 : une adresse sans chiffrement est réessayée comme les autres (4 essais, puis curl) ; avant, un seul essai
  it("ne cache pas l'erreur d'une adresse sans chiffrement, une fois ses essais épuisés", () => {
    const d = neuf();
    const script = `
import sys, urllib.request, urllib.error, importlib.util, pathlib
spec = importlib.util.spec_from_file_location('maj', sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
appels = []
def faux(req, timeout=None, context=None): appels.append(1); raise urllib.error.URLError('hors ligne')
urllib.request.urlopen = faux
m.ATTENTES = (0, 0, 0); m.shutil.which = lambda *a, **k: None   # ni attente ni vrai curl dans ce contrôle
try: m.telecharger('http://exemple.invalid/clap.zip', pathlib.Path(sys.argv[2])); print('passe')
except Exception as e: print('erreur', e, 'essais', len(appels))
`;
    const sortie = execFileSync("python3", ["-c", script, PY_MAJ, path.join(d, "z.zip")], { encoding: "utf8" });
    expect(sortie).toContain("hors ligne");
    expect(sortie).toContain("essais 4");
  });

  it("n'installe jamais un paquet sans contrôler son empreinte", () => {
    const s = lire("outils/mise_a_jour.py");
    expect(s.indexOf("telecharger(url, z)")).toBeGreaterThan(0);
    expect(s.indexOf("if h != attendu")).toBeGreaterThan(s.indexOf("telecharger(url, z)"));
  });
});

describe("après l'installation, Clap redémarre tout seul", () => {
  const essai = async (lancee: string, version: string) => {
    const d = neuf(), clap = path.join(d, ".clap");
    fs.mkdirSync(path.join(clap, "outils"), { recursive: true });
    fs.mkdirSync(path.join(clap, "lanceurs"), { recursive: true });
    fs.copyFileSync(PY_MAJ, path.join(clap, "outils", "mise_a_jour.py"));
    fs.writeFileSync(path.join(clap, "VERSION"), version + "\n");
    const marque = path.join(d, "relance.txt");
    fs.writeFileSync(path.join(clap, "lanceurs", "lanceur.sh"), `echo "$@" > "${marque}"\n`);
    const serveur = http.createServer((_q, r) => { r.setHeader("Content-Type", "application/json"); r.end(JSON.stringify({ clap: true, version: lancee, lancee })); });
    await new Promise<void>((ok) => serveur.listen(0, "127.0.0.1", ok));
    const port = (serveur.address() as { port: number }).port;
    const script = `
import sys, importlib.util
spec = importlib.util.spec_from_file_location('maj', sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
print(m.relancer_si_ancienne('http://127.0.0.1:' + sys.argv[2] + '/api/ping', attente=0))
`;
    const p = spawn("python3", ["-c", script, path.join(clap, "outils", "mise_a_jour.py"), String(port)]);
    let sortie = ""; p.stdout.on("data", (b) => (sortie += b));
    await new Promise((ok) => p.on("close", ok));
    for (let i = 0; i < 40 && !fs.existsSync(marque); i++) await new Promise((ok) => setTimeout(ok, 100));
    serveur.close();
    return { sortie: sortie.trim(), relance: fs.existsSync(marque) ? fs.readFileSync(marque, "utf8").trim() : null };
  };

  it("relance le lanceur en arrière-plan quand le Clap ouvert est l'ancienne version", async () => {
    const r = await essai("2.83", "2.86");
    expect(r.sortie).toBe("True");
    expect(r.relance).toBe("--fond");
  });

  it("ne fait rien au démarrage normal (la version ouverte est celle du disque)", async () => {
    const r = await essai("2.86", "2.86");
    expect(r.sortie).toBe("False");
    expect(r.relance).toBeNull();
  });

  it("est lancé après chaque mise à jour, par l'outil de la nouvelle version", () => {
    const s = lire("outils/mise_a_jour.py");
    expect(s).toMatch(/def completer\(\):[\s\S]*?relancer_si_ancienne\(patience=PATIENCE if '--suite' in sys\.argv else 0\)/);
    expect(s).toContain("'--completer'], check=False)");
    expect(lire("app/serveur.mjs")).toContain("Clap redémarre tout seul");
  });
});

describe("les paquets passent par le service", () => {
  it("le service ne donne que des paquets de mise à jour ou de nouveauté", () => {
    expect(nomPaquetOk("clap-createur-2.86-maj.zip")).toBe(true);
    expect(nomPaquetOk("clap-pilote-2.86-maj.zip")).toBe(true);
    expect(nomPaquetOk("nouveaute-3d-2.86.zip")).toBe(true);
    for (const n of ["maj.json", "../maj.json", "clap-createur-2.86-windows.zip", "secret.txt", ""]) expect(nomPaquetOk(n)).toBe(false);
  });

  it("emballer.sh écrit l'adresse du service pour les paquets, et garde le rangement public pour les téléchargements", () => {
    const s = lire("emballer.sh");
    expect(s).toContain("liste['paquets'][nom] = {'url': adresse_paquet(z.name)");
    expect(s).toContain("'paquet': {'url': adresse_paquet(z.name)");
    expect(s).toContain("liste['telechargements'][nom][s] = {'url': adresse(z.name)");
    expect(s).toContain("'/paquet/' + nom");
  });
});

describe("une nouvelle version se voit vite", () => {
  it("Clap regarde toutes les heures, et la page Aide le fait regarder tout de suite", () => {
    const s = lire("app/serveur.mjs");
    expect(s).toContain("setInterval(() => listeMaj().catch(() => {}), 3600e3)");
    expect(s).not.toContain("listeMaj().catch(() => {}), 6 * 3600e3)");
    const p = lire("app/page.html");
    expect(p).toMatch(/function coulAide\(\) \{[\s\S]{0,400}fetch\('\/api\/maj'\)/);
    expect(p).toContain("const qui = E.lancee || E.version; if (qui && versionVue && qui !== versionVue) { location.reload()");
  });
});
