// Clap 3.29 (fabrique-videos/kit) : la mise à jour, la licence et la fabrication des paquets, après la relecture indépendante.
// - le paquet de mise à jour (190 Mo) se télécharge en plusieurs essais et reprend où il s'est arrêté ;
// - la copie de la nouvelle version pose chaque fichier d'un seul geste, VERSION en dernier, et la copie de secours reste jusqu'à
//   ce que la nouvelle version ait vraiment démarré (« Lancer Clap » peut revenir en arrière avant de démarrer Clap) ;
// - le service des licences reconnaît un client déjà activé quand la boutique ne montre plus sa commande ou ne répond pas ;
// - Clap dit quand c'est un certificat refusé (et non « vérifie ta connexion »), et une activation faite pendant que
//   l'identifiant de l'ordinateur ne se lisait pas ne reste plus « copié depuis un autre ordinateur » ;
// - emballer.sh s'arrête avant de fabriquer un paquet qui casserait chez les clients.
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import net from "node:net";
import crypto from "node:crypto";
import { execFileSync, spawn, spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const PY_MAJ = path.join(KIT, "outils", "mise_a_jour.py");
const lireKit = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const neuf = (p = "clap-329-") => fs.mkdtempSync(path.join(os.tmpdir(), p));
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

// un port où personne ne répond : les outils lancés ici ne parlent jamais au vrai Clap de l'ordinateur (port 4317)
let FERME = 1;
beforeAll(async () => {
  FERME = await new Promise<number>((ok) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = (s.address() as net.AddressInfo).port; s.close(() => ok(p)); }); });
});
const env = (plus: Record<string, string> = {}) => ({ ...process.env, PYTHONUTF8: "1", CLAP_PORT: String(FERME), ...plus });
const PRELUDE = `
import sys, os, json, pathlib, signal, importlib.util, urllib.request, urllib.error
spec = importlib.util.spec_from_file_location('maj', sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
`;
const py = (script: string, args: string[], plus: Record<string, string> = {}) => execFileSync("python3", ["-c", PRELUDE + script, ...args], { encoding: "utf8", env: env(plus) });

// ——— le téléchargement ———
describe("3.29 : le téléchargement de la mise à jour", () => {
  const FAUX = `
donnees = bytes(range(256)) * 40
appels = []
class R:
    def __init__(s, corps, code, entetes): s.c, s.status, s.headers, s.i = corps, code, entetes, 0
    def read(s, n=-1): b = s.c[s.i:s.i + 4096]; s.i += len(b); return b
    def __enter__(s): return s
    def __exit__(s, *a): return False
m.ATTENTES = (0, 0, 0); m.shutil.which = lambda *a, **k: None   # ni attente ni vrai curl
z = pathlib.Path(sys.argv[2])
`;
  it("une coupure ne fait plus tout recommencer : la suite est demandée (Range) et ajoutée à ce qui est déjà là", () => {
    const j = JSON.parse(py(FAUX + `
def faux(req, timeout=None, context=None):
    rng = req.get_header('Range'); appels.append(rng)
    if rng is None: return R(donnees[:5000], 200, {'Content-Length': str(len(donnees))})   # la connexion se ferme au milieu
    d = int(rng.split('=')[1].rstrip('-'))
    return R(donnees[d:], 206, {'Content-Range': f'bytes {d}-{len(donnees) - 1}/{len(donnees)}', 'Content-Length': str(len(donnees) - d)})
urllib.request.urlopen = faux
import io, contextlib
s = io.StringIO()
with contextlib.redirect_stdout(s): m.telecharger('http://exemple.invalid/clap.zip', z)
print(json.dumps({'appels': appels, 'bon': z.read_bytes() == donnees, 'reprises': m.REPRISES, 'lignes': [l for l in s.getvalue().split('\\n') if l]}))
`, [PY_MAJ, path.join(neuf(), "p.zip")]));
    expect(j.appels).toEqual([null, "bytes=5000-"]);
    expect(j.bon).toBe(true);
    expect(j.reprises).toEqual([5000]);
    // le serveur de Clap ne coupe une mise à jour figée que si sa dernière ligne parle encore du téléchargement
    expect(j.lignes.length).toBeGreaterThan(0);
    for (const l of j.lignes) expect(l.startsWith("Téléchargement")).toBe(true);
    expect(j.lignes.join("\n")).toContain("Téléchargement interrompu : je le reprends (essai 2 sur 4)");
  });

  it("un serveur qui ne sait pas donner la suite (il répond 200 avec tout le paquet) : le paquet est réécrit depuis le début", () => {
    const j = JSON.parse(py(FAUX + `
def faux(req, timeout=None, context=None):
    appels.append(req.get_header('Range'))
    return R(donnees[:5000] if len(appels) == 1 else donnees, 200, {'Content-Length': str(len(donnees))})
urllib.request.urlopen = faux
m.telecharger('http://exemple.invalid/clap.zip', z)
print(json.dumps({'appels': appels, 'bon': z.read_bytes() == donnees, 'reprises': m.REPRISES}))
`, [PY_MAJ, path.join(neuf(), "p.zip")]).trim().split("\n").pop()!);
    expect(j.appels).toEqual([null, "bytes=5000-"]);
    expect(j.bon).toBe(true);
    expect(j.reprises).toEqual([]);
  });

  it("une suite qui ne commence pas où Clap s'est arrêté est refusée : l'essai suivant repart du début", () => {
    const j = JSON.parse(py(FAUX + `
def faux(req, timeout=None, context=None):
    rng = req.get_header('Range'); appels.append(rng)
    if len(appels) == 1: return R(donnees[:5000], 200, {'Content-Length': str(len(donnees))})
    if rng: return R(donnees[100:], 206, {'Content-Range': f'bytes 100-{len(donnees) - 1}/{len(donnees)}'})
    return R(donnees, 200, {'Content-Length': str(len(donnees))})
urllib.request.urlopen = faux
m.telecharger('http://exemple.invalid/clap.zip', z)
print(json.dumps({'appels': appels, 'bon': z.read_bytes() == donnees}))
`, [PY_MAJ, path.join(neuf(), "p.zip")]).trim().split("\n").pop()!);
    expect(j.appels).toEqual([null, "bytes=5000-", null]);
    expect(j.bon).toBe(true);
  });

  it("un paquet absent du serveur (404) n'est pas réessayé, et la phrase ne parle plus de la connexion du client", () => {
    const j = JSON.parse(py(FAUX + `
import ssl
def faux(req, timeout=None, context=None): appels.append(1); raise urllib.error.HTTPError(req.full_url, 404, 'Not Found', {}, None)
urllib.request.urlopen = faux
try: m.telecharger('http://exemple.invalid/clap.zip', z); mot = 'passe'
except Exception as e: mot = m.raison_echec(e)
print(json.dumps({'appels': len(appels), 'mot': mot,
    'certificat': m.raison_echec(urllib.error.URLError(ssl.SSLCertVerificationError(1, 'certificate has expired'))),
    'plein': m.raison_echec(OSError(28, 'No space left on device')),
    'coupe': m.raison_echec(ConnectionError('paquet coupé'))}))
`, [PY_MAJ, path.join(neuf(), "p.zip")]).trim().split("\n").pop()!);
    expect(j.appels).toBe(1);
    expect(j.mot).toContain("réponse 404");
    expect(j.mot).toContain("ce n’est pas ta connexion");
    expect(j.certificat).toContain("certificat refusé");
    expect(j.plein).toContain("Ton disque est plein");
    expect(j.coupe).toContain("Vérifie ta connexion à internet");
    for (const mot of [j.mot, j.certificat, j.plein, j.coupe]) expect(mot).not.toMatch(/Traceback|Error|Exception|errno|urlopen/i);   // motMaj du serveur garde ces phrases
  });

  it("l'adresse des paquets reste celle du service, sans chiffrement (les Clap d'avant 2.86 refusent le certificat du rangement)", () => {
    expect(lireKit("emballer.sh")).toContain("adresse_paquet = lambda nom: ('http://' + re.sub(r'^https?://', '', vente['service'])");
  });
});

// ——— la copie de la nouvelle version, et le retour en arrière ———
const LANCEUR = '#!/bin/bash\necho "$@" >> "$(dirname "$0")/../../lancements.txt"\n';
function arbre(v: string, plus: Record<string, string> = {}) {
  const f: Record<string, string> = { VERSION: v, "app/serveur.mjs": `// serveur ${v}\n`.repeat(500), "app/page.html": `<p>${v}</p>`, "outils/mise_a_jour.py": fs.readFileSync(PY_MAJ, "utf8"),
    "outils/moteur.py": `# moteur ${v}`, "lanceurs/lanceur.sh": LANCEUR + `# ${v}\n`, "moteur/package.json": "{}", "moteur/src/scene.tsx": `// scène ${v}`, "recettes.clap": `recettes ${v}`,
    "donnees/etat-depart.json": JSON.stringify({ modele: v }), ...plus };
  f[".fichiers"] = Object.keys(f).filter((k) => !k.startsWith("donnees/")).sort().join("\n");
  return f;
}
function installer(v: string, plus: Record<string, string> = {}) {
  const C = neuf("clap-329-maj-"), R = path.join(C, ".clap");
  const ecrire = (rel: string, t: string) => { const p = path.join(R, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); };
  for (const [rel, t] of Object.entries(arbre(v, plus))) ecrire(rel, t);
  fs.chmodSync(path.join(R, "lanceurs/lanceur.sh"), 0o755);
  ecrire("donnees/comptes/ma-chaine/etat.json", '{"a_moi": 1}'); ecrire("donnees/chef.log", "");
  ecrire("moteur/public/sons/vent.wav", "x"); ecrire("moteur/public/sons/vagues.wav", "x");
  return { C, R, lire: (rel: string) => (fs.existsSync(path.join(R, rel)) ? fs.readFileSync(path.join(R, rel), "utf8") : null) };
}
/** le paquet d'une version (zip sans droits d'exécution, comme ceux d'emballer.sh) : son adresse (file://) et son empreinte */
function paquet(f: Record<string, string>) {
  const d = neuf("clap-329-paquet-"), src = path.join(d, "src"), z = path.join(d, "clap.zip");
  for (const [rel, t] of Object.entries(f)) { const p = path.join(src, "clap", rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); }
  execFileSync("python3", ["-c", "import sys, zipfile, pathlib\nS = pathlib.Path(sys.argv[1])\nwith zipfile.ZipFile(sys.argv[2], 'w', zipfile.ZIP_DEFLATED) as z:\n    for p in sorted(S.rglob('*')):\n        if p.is_file(): z.writestr(p.relative_to(S).as_posix(), p.read_bytes())", src, z]);
  return { url: "file://" + z, sha: crypto.createHash("sha256").update(fs.readFileSync(z)).digest("hex") };
}
const outil = (R: string, args: string[], plus: Record<string, string> = {}) => spawnSync("python3", [path.join(R, "outils", "mise_a_jour.py"), ...args], { cwd: R, encoding: "utf8", env: env(plus) });
/** la mise à jour, avec un piège (du Python qui reçoit le module « m ») qui tue le programme net, comme une coupure de courant */
const tue = (R: string, args: string[], piege: string) => spawnSync("python3", ["-c", PRELUDE + piege + "\nsys.argv = [sys.argv[1]] + sys.argv[2:]\nm.main()\n", path.join(R, "outils", "mise_a_jour.py"), ...args], { cwd: R, encoding: "utf8", env: env() });
const SECOURS = (R: string) => path.join(R, "donnees", "maj-secours");
const restes = (R: string) => (fs.readdirSync(R, { recursive: true }) as string[]).filter((n) => n.endsWith(".maj.tmp"));
const vieillir = (f: string) => { const t = Date.now() / 1000 - 120; fs.utimesSync(f, t, t); };   // le journal date de 2 minutes : la copie n'est plus en cours
const PIEGE_COPIE = `
vrai = m._poser; n = [0]
def piege(src, d):
    if 'maj-secours' not in str(d):
        n[0] += 1
        if n[0] == 4: os.kill(os.getpid(), signal.SIGKILL)
    return vrai(src, d)
m._poser = piege
`;
const PIEGE_FIN = "m.synchroniser_racine = lambda: os.kill(os.getpid(), signal.SIGKILL)\n";

describe("3.29 : la copie de la nouvelle version", () => {
  const A329 = arbre("3.29", { "outils/retire.py": "# retiré en 3.30" }), A330 = arbre("3.30", { "outils/ajoute.py": "# ajouté en 3.30" });
  const tout = (lire: (r: string) => string | null, A: Record<string, string>) => Object.entries(A).every(([rel, t]) => lire(rel) === t);

  it("une mise à jour normale : tout est remplacé, les données restent, et la copie de secours attend le premier démarrage", () => {
    const { R, lire } = installer("3.29", { "outils/retire.py": "# retiré en 3.30" }), p = paquet(A330);
    const r = outil(R, [p.url, p.sha]);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("Clap 3.30 est installé");
    expect(tout(lire, A330)).toBe(true);                              // le modèle d'un nouveau compte (donnees/etat-depart.json) aussi
    expect(lire("outils/retire.py")).toBeNull();
    expect(lire("donnees/comptes/ma-chaine/etat.json")).toBe('{"a_moi": 1}');
    expect(fs.statSync(path.join(R, "lanceurs/lanceur.sh")).mode & 0o111).not.toBe(0);   // le zip n'a pas les droits : le script reste exécutable
    expect(restes(R)).toEqual([]);
    expect(fs.existsSync(path.join(R, "donnees", "maj"))).toBe(false);
    // avant 3.29, la copie de secours était effacée ici, avant que la nouvelle version ait démarré une seule fois
    expect(fs.existsSync(path.join(SECOURS(R), "fini"))).toBe(true);
    expect(fs.existsSync(path.join(SECOURS(R), "journal.json"))).toBe(true);
  }, 30000);

  it("VERSION est posé en dernier, après la liste des fichiers : « Lancer Clap » ne voit jamais une version à moitié copiée", () => {
    const { R } = installer("3.29"), S = path.join(neuf(), "nouveau");
    for (const [rel, t] of Object.entries(A330)) { const f = path.join(S, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); }
    const j = JSON.parse(py(`
vrai = m._poser; ordre = []
def note(src, d):
    if 'maj-secours' not in str(d): ordre.append(pathlib.Path(d).relative_to(m.RACINE).as_posix())
    return vrai(src, d)
m._poser = note
m.remplacer(pathlib.Path(sys.argv[2]), set())
print(json.dumps(ordre))
`, [path.join(R, "outils", "mise_a_jour.py"), S]));
    expect(j.at(-1)).toBe("VERSION");
    expect(j.at(-2)).toBe(".fichiers");
    expect(j.indexOf("app/serveur.mjs")).toBeLessThan(j.indexOf("VERSION"));
  });

  it("le programme tué net au milieu de la copie : aucun fichier coupé, VERSION encore l'ancienne, et --secours remet tout avant de démarrer Clap", () => {
    const { R, lire } = installer("3.29", { "outils/retire.py": "# retiré en 3.30" }), p = paquet(A330);
    const r = tue(R, [p.url, p.sha], PIEGE_COPIE);
    expect(r.signal).toBe("SIGKILL");
    const etats = Object.keys({ ...A329, ...A330 }).map((rel) => (lire(rel) === null ? "absent" : lire(rel) === A329[rel] ? "ancien" : lire(rel) === A330[rel] ? "neuf" : "coupé"));
    expect(etats).not.toContain("coupé");                              // chaque fichier est l'ancien entier ou le nouveau entier
    expect(etats).toContain("neuf"); expect(etats).toContain("ancien");
    expect(lire("VERSION")).toBe("3.29");
    expect(fs.existsSync(path.join(SECOURS(R), "fini"))).toBe(false);
    vieillir(path.join(SECOURS(R), "journal.json"));
    const s = outil(R, ["--secours"]);                                 // ce que « Lancer Clap » lance juste avant de démarrer Clap
    expect(s.status).toBe(10);
    expect(tout(lire, A329)).toBe(true);
    expect(lire("outils/ajoute.py")).toBeNull();
    expect(restes(R)).toEqual([]);
    expect(fs.existsSync(SECOURS(R))).toBe(false);
    expect(lire("donnees/chef.log")).toContain("retour à la version d’avant (copie coupée en route)");
    expect(JSON.parse(lire("donnees/maj-retour.json")!)).toMatchObject({ version: "3.29", restants: 0 });
    expect(outil(R, ["--secours"]).status).toBe(0);                    // une deuxième fois : plus rien à faire
  }, 30000);

  it("une copie qui tourne encore n'est jamais défaite par un autre programme (journal tout frais, programme vivant)", () => {
    const { R, lire } = installer("3.29"), p = paquet(A330);
    tue(R, [p.url, p.sha], PIEGE_COPIE);
    const J = JSON.parse(fs.readFileSync(path.join(SECOURS(R), "journal.json"), "utf8"));
    expect(J.pid).toBeGreaterThan(0);
    fs.writeFileSync(path.join(SECOURS(R), "journal.json"), JSON.stringify({ ...J, pid: process.pid }));   // un programme vivant
    const avant = lire("app/page.html");
    const sortie = py(`
vrai = m._attendre_copie; m._attendre_copie = lambda maxi=600: vrai(1)
print(json.dumps([m._copie_en_cours(), m.secours(), m.suite_secours()]))
`, [path.join(R, "outils", "mise_a_jour.py")]);
    expect(JSON.parse(sortie.trim().split("\n").pop()!)).toEqual([true, 0, null]);
    expect(lire("app/page.html")).toBe(avant);
    expect(fs.existsSync(path.join(SECOURS(R), "journal.json"))).toBe(true);
  }, 30000);

  it("la nouvelle version ne démarre pas : « Lancer Clap » lui laisse une chance, puis revient à la version d'avant", () => {
    const { R, lire } = installer("3.29", { "outils/retire.py": "# retiré en 3.30" }), p = paquet(A330);
    expect(tue(R, [p.url, p.sha], PIEGE_FIN).signal).toBe("SIGKILL");  // arrêté après la copie, avant la fin de la mise à jour
    expect(tout(lire, A330)).toBe(true);
    expect(fs.existsSync(path.join(SECOURS(R), "fini"))).toBe(true);
    expect(outil(R, ["--secours"]).status).toBe(0);                    // premier lancement : l'heure de l'essai est notée
    expect(fs.existsSync(path.join(SECOURS(R), "essai"))).toBe(true);
    expect(outil(R, ["--secours"]).status).toBe(0);                    // relancé tout de suite : toujours rien (elle démarre peut-être)
    expect(lire("VERSION")).toBe("3.30");
    fs.writeFileSync(path.join(SECOURS(R), "essai"), String(Date.now() / 1000 - 400));   // 5 minutes plus tard, toujours pas démarrée
    expect(outil(R, ["--secours"]).status).toBe(10);
    expect(tout(lire, A329)).toBe(true);                               // VERSION et le modèle d'un nouveau compte compris
    expect(lire("outils/ajoute.py")).toBeNull();
    expect(fs.statSync(path.join(R, "lanceurs/lanceur.sh")).mode & 0o111).not.toBe(0);
    expect(lire("donnees/chef.log")).toContain("la nouvelle version ne démarrait pas");
  }, 30000);

  it("--revenir (le lanceur a vu Clap s'arrêter aussitôt) revient tout de suite ; jamais quand un Clap répond", async () => {
    const a = installer("3.29"), p = paquet(A330);
    tue(a.R, [p.url, p.sha], PIEGE_FIN);
    expect(outil(a.R, ["--revenir"]).status).toBe(10);
    expect(a.lire("VERSION")).toBe("3.29");
    const b = installer("3.29"); tue(b.R, [p.url, p.sha], PIEGE_FIN);
    const clap = http.createServer((_q, r) => r.end(JSON.stringify({ clap: true, version: "3.30", lancee: "3.30" })));
    await new Promise<void>((ok) => clap.listen(0, "127.0.0.1", ok));
    const port = String((clap.address() as net.AddressInfo).port);
    const r = await new Promise<number | null>((ok) => spawn("python3", [path.join(b.R, "outils", "mise_a_jour.py"), "--revenir"], { cwd: b.R, env: env({ CLAP_PORT: port }) }).on("close", ok));
    clap.close();
    expect(r).toBe(0);
    expect(b.lire("VERSION")).toBe("3.30");
  }, 30000);

  // le saut 3.28 → 3.29 : c'est l'ANCIEN outil qui copie, puis il lance « --completer » du NOUVEAU (sans « --suite »)
  it("--completer garde la copie de secours tant que le Clap ouvert est l'ancien, et l'efface quand la nouvelle version a démarré", async () => {
    const { R, lire } = installer("3.29");
    fs.mkdirSync(path.join(SECOURS(R), "fichiers", "app"), { recursive: true });
    fs.writeFileSync(path.join(SECOURS(R), "fichiers", "app", "page.html"), "<p>3.28</p>");
    fs.writeFileSync(path.join(SECOURS(R), "journal.json"), JSON.stringify({ remplaces: ["app/page.html"], ajoutes: [] }));   // journal de l'ancien outil (sans « pid »)
    fs.writeFileSync(path.join(SECOURS(R), "fini"), "1");
    let lancee = "3.28";
    const clap = http.createServer((_q, r) => r.end(JSON.stringify({ clap: true, version: lancee, lancee })));
    await new Promise<void>((ok) => clap.listen(0, "127.0.0.1", ok));
    const port = String((clap.address() as net.AddressInfo).port);
    const completer = () => new Promise<number | null>((ok) => spawn("python3", [path.join(R, "outils", "mise_a_jour.py"), "--completer"], { cwd: R, env: env({ CLAP_PORT: port }) }).on("close", ok));
    expect(await completer()).toBe(0);
    expect(fs.existsSync(path.join(SECOURS(R), "journal.json"))).toBe(true);   // l'ancien Clap (3.28) tourne encore : on garde de quoi revenir
    lancee = "3.29";
    expect(await completer()).toBe(0);
    clap.close();
    expect(fs.existsSync(SECOURS(R))).toBe(false);                             // la nouvelle version a démarré
    expect(lire("app/page.html")).toBe("<p>3.29</p>");
    expect(lireKit("outils/mise_a_jour.py")).toContain("'--suite', '--completer'], check=False)");   // et la mise à jour elle-même ne l'efface plus
  }, 30000);

  it("un fichier qui n'a pas pu revenir (tenu par un autre programme) : la copie de secours reste, pour recommencer au démarrage suivant", () => {
    const { R, lire } = installer("3.29");
    for (const n of ["a.js", "b.js"]) { fs.writeFileSync(path.join(R, "app", n), "nouveau " + n); fs.mkdirSync(path.join(SECOURS(R), "fichiers", "app"), { recursive: true }); fs.writeFileSync(path.join(SECOURS(R), "fichiers", "app", n), "ancien " + n); }
    fs.writeFileSync(path.join(SECOURS(R), "journal.json"), JSON.stringify({ remplaces: ["app/a.js", "app/b.js"], ajoutes: [] }));
    fs.writeFileSync(path.join(SECOURS(R), "fini"), "1");
    const j = JSON.parse(py(`
vrai = m._poser
def tenu(src, d):
    if str(d).endswith('b.js'): raise PermissionError(13, 'tenu par un autre programme')
    return vrai(src, d)
m._poser = tenu; un = m._remettre()
reste = [m.SECOURS.exists(), (m.SECOURS / 'fini').exists(), (m.SECOURS / 'fichiers' / 'app' / 'b.js').exists()]
m._poser = vrai; deux = m._remettre()
print(json.dumps([un, reste, deux, m.SECOURS.exists()]))
`, [path.join(R, "outils", "mise_a_jour.py")]));
    expect(j).toEqual([[1, 1], [true, false, true], [2, 0], false]);
    expect(lire("app/b.js")).toBe("ancien b.js");
  });

  it("un paquet qui n'a pas la bonne empreinte ne change rien et ne laisse rien sur le disque", () => {
    const { R, lire } = installer("3.29"), p = paquet(A330);
    const r = outil(R, [p.url, "0".repeat(64)]);
    expect(r.status).not.toBe(0);
    expect(r.stderr.trim().split("\n").pop()).toContain("empreinte différente");
    expect(lire("VERSION")).toBe("3.29");
    expect(fs.existsSync(path.join(R, "donnees", "maj"))).toBe(false);
    expect(fs.existsSync(SECOURS(R))).toBe(false);
  }, 30000);

  it("un reste d'une ancienne mise à jour dans le dossier de travail (fichier tenu) n'empêche plus la suivante", () => {
    const { R, lire } = installer("3.29"), p = paquet(A330);
    fs.mkdirSync(path.join(R, "donnees", "maj", "nouveau", "clap"), { recursive: true });
    fs.writeFileSync(path.join(R, "donnees", "maj", "nouveau", "clap", "VERSION"), "2.00");   // avant : « T.mkdir » s'arrêtait sur une erreur
    expect(outil(R, [p.url, p.sha]).status).toBe(0);
    expect(lire("VERSION")).toBe("3.30");
  }, 30000);
});

// ——— le service des licences (source ; en ligne seulement quand le vendeur le publie) ———
describe("3.29 : le service des licences quand la boutique ne montre plus la commande, ou ne répond pas", () => {
  const SERVICE = path.join(KIT, "vendeur", "licences", "service.js");
  const MAITRE = "m".repeat(40);
  type Cmd = { name: string; email: string; status?: string; skus: [string, number][] };
  const kv = () => { const m = new Map<string, string>(); return { m, get: async (k: string, t?: string) => (m.has(k) ? (t === "json" ? JSON.parse(m.get(k)!) : m.get(k)) : null), put: async (k: string, v: string) => { m.set(k, v); } }; };
  let panne = false, vues: (string | null)[] = [];
  function boutique(cmds: Cmd[]) {
    vi.stubGlobal("fetch", vi.fn(async (url: string, o: any = {}) => {
      const u = String(url);
      if (u.includes("/admin/")) {
        if (panne) throw new Error("boutique en panne");
        if (u.includes("/admin/oauth/access_token")) return new Response(JSON.stringify({ access_token: "jeton", expires_in: 86399 }));
        const q = JSON.parse(o.body).variables.q as string;
        const L = cmds.filter((c) => (q.startsWith("name:") ? c.name === q.slice(5) : q.startsWith("email:") ? c.email.toLowerCase() === q.slice(7, -1).toLowerCase() : false));
        return new Response(JSON.stringify({ data: { orders: { nodes: L.map((c) => ({ name: c.name, email: c.email, cancelledAt: null, displayFinancialStatus: c.status || "PAID",
          customer: { email: c.email, firstName: "Léa", lastName: "Martin" }, lineItems: { nodes: c.skus.map(([sku, n]) => ({ sku, currentQuantity: n })) } })) } } }));
      }
      if (u.endsWith("maj.json")) return new Response(JSON.stringify({ telechargements: { createur: { windows: { url: "https://fichiers/clap-createur-windows.zip" } } } }));
      if (u.includes("/clap-createur-3.29-maj.zip")) {
        const plage = new Headers(o?.headers || {}).get("Range"); vues.push(plage);
        const tout = "0123456789".repeat(10);
        if (!plage) return new Response(tout, { status: 200, headers: { "Content-Length": "100" } });
        const d = Number(plage.slice(6, -1));
        if (d >= 100) return new Response("", { status: 416, headers: { "Content-Range": "bytes */100" } });
        return new Response(tout.slice(d), { status: 206, headers: { "Content-Length": String(100 - d), "Content-Range": `bytes ${d}-99/100` } });
      }
      return new Response("{}", { status: 404 });
    }));
  }
  async function service() {
    panne = false; vues = [];
    const m = await import(SERVICE + "?t=" + Math.random());
    const e = { BOUTIQUE: "essai.myshopify.com", SHOPIFY_ID: "id", SHOPIFY_SECRET: "s", MAJ_URL: "https://fichiers/maj.json", LICENCES: kv() };
    await e.LICENCES.put("secret_maitre", MAITRE);
    const post = async (chemin: string, corps: object) => { const r = await m.default.fetch(new Request("https://lic.exemple" + chemin, { method: "POST", body: JSON.stringify(corps) }), e); return { code: r.status, j: await r.json() }; };
    const get = (chemin: string, entetes: Record<string, string> = {}) => m.default.fetch(new Request("https://lic.exemple" + chemin, { headers: entetes }), e);
    return { m, e, post, get };
  }
  const ORDI = (n: number) => String(n).repeat(24).slice(0, 24).replace(/\d/g, (x) => "abcdef0123"[Number(x)]);
  const LEA: Cmd = { name: "#1001", email: "lea@exemple.fr", skus: [["CLAP-CREATEUR", 1]] };

  it("un client déjà activé se réactive (nouvel ordinateur) après 60 jours, avec la même adresse e-mail exigée", async () => {
    boutique([LEA]);
    const { post } = await service();
    expect((await post("/activer", { email: "lea@exemple.fr", commande: "1001", ordinateur: ORDI(1) })).code).toBe(200);
    boutique([]);                                                       // 60 jours plus tard : la boutique ne montre plus la commande
    expect((await post("/activer", { email: "voleur@exemple.fr", commande: "1001", ordinateur: ORDI(2) })).code).toBe(404);   // le numéro seul ne suffit toujours pas
    const r = await post("/activer", { email: " Lea@Exemple.fr ", commande: "#1001", ordinateur: ORDI(2), nom_ordinateur: "Nouveau PC" });
    expect(r.code).toBe(200);
    expect(r.j).toMatchObject({ ok: true, licence: "#1001", offre: "createur", ordinateurs: 2 });
    // les places restent comptées : un troisième ordinateur est refusé comme avant
    const r3 = await post("/activer", { email: "lea@exemple.fr", commande: "1001", ordinateur: ORDI(3) });
    expect(r3.code).toBe(403); expect(r3.j.erreur).toContain("déjà activé sur 2 ordinateurs");
    // une commande jamais activée et que la boutique ne montre pas : toujours introuvable (rien n'est donné à un inconnu)
    expect((await post("/activer", { email: "lea@exemple.fr", commande: "1002", ordinateur: ORDI(1) })).code).toBe(404);
  });

  it("une commande remboursée (vue remboursée avant de sortir des 60 jours) ne se réactive pas", async () => {
    boutique([LEA]);
    const { post } = await service();
    await post("/activer", { email: "lea@exemple.fr", commande: "1001", ordinateur: ORDI(1) });
    boutique([{ ...LEA, status: "REFUNDED" }]);
    expect((await post("/verifier", { licence: "#1001", ordinateur: ORDI(1) })).j.retiree).toBe(true);
    boutique([]);
    const r = await post("/activer", { email: "lea@exemple.fr", commande: "1001", ordinateur: ORDI(2) });
    expect(r.code).toBe(403); expect(r.j.erreur).toContain("remboursée");
  });

  it("la boutique en panne : les licences gardent leur dernier état connu (avant : 503, et tous les Clap bloqués au bout de 21 jours)", async () => {
    boutique([LEA]);
    const { post } = await service();
    await post("/activer", { email: "lea@exemple.fr", commande: "1001", ordinateur: ORDI(1) });
    vi.spyOn(console, "log").mockImplementation(() => {});
    panne = true;
    const v = await post("/verifier", { licence: "#1001", ordinateur: ORDI(1) });
    expect(v.code).toBe(200); expect(v.j).toMatchObject({ ok: true, offre: "createur" });
    expect((await post("/activer", { email: "lea@exemple.fr", commande: "1001", ordinateur: ORDI(2) })).code).toBe(200);   // déjà connu : réactivé
    expect((await post("/activer", { email: "voleur@exemple.fr", commande: "1001", ordinateur: ORDI(3) })).code).toBe(503);  // sinon : réessayer plus tard
    expect((await post("/activer", { email: "lea@exemple.fr", commande: "1002", ordinateur: ORDI(3) })).code).toBe(503);
    expect((await post("/verifier", { licence: "#9999", ordinateur: ORDI(1) })).code).toBe(404);
  });

  it("le lien de téléchargement de l'e-mail de commande marche encore après 60 jours, seulement pour l'acheteur", async () => {
    boutique([LEA]);
    const { post, get } = await service();
    expect((await get("/telecharger?commande=1001&email=lea%40exemple.fr")).status).toBe(302);
    await post("/activer", { email: "lea@exemple.fr", commande: "1001", ordinateur: ORDI(1) });
    boutique([]);
    const r = await get("/telecharger?commande=%231001&email=lea%40exemple.fr&systeme=windows");
    expect(r.status).toBe(302); expect(r.headers.get("Location")).toBe("https://fichiers/clap-createur-windows.zip");
    expect((await get("/telecharger?commande=1001&email=x%40y.fr")).status).toBe(404);
    expect((await get("/telecharger?commande=1002&email=lea%40exemple.fr")).status).toBe(404);
  });

  it("/paquet donne la suite d'un paquet (Range) telle que le rangement la donne, et rien ne change sans cet en-tête", async () => {
    boutique([]);
    const { get } = await service();
    const tout = await get("/paquet/clap-createur-3.29-maj.zip");
    expect(tout.status).toBe(200); expect((await tout.text()).length).toBe(100); expect(tout.headers.get("Accept-Ranges")).toBe("bytes");
    const suite = await get("/paquet/clap-createur-3.29-maj.zip", { Range: "bytes=40-" });
    expect(suite.status).toBe(206); expect(suite.headers.get("Content-Range")).toBe("bytes 40-99/100"); expect((await suite.text()).length).toBe(60);
    expect((await get("/paquet/clap-createur-3.29-maj.zip", { Range: "bytes=100-" })).status).toBe(416);
    // une plage que Clap n'envoie jamais (plusieurs morceaux) n'est pas transmise : le paquet entier
    const bizarre = await get("/paquet/clap-createur-3.29-maj.zip", { Range: "bytes=0-10,20-30" });
    expect(bizarre.status).toBe(200);
    expect(vues).toEqual([null, "bytes=40-", "bytes=100-", null]);
    expect((await get("/paquet/secret.txt", { Range: "bytes=0-" })).status).toBe(404);
  });
});

// ——— la licence dans Clap ———
describe("3.29 : la licence dans Clap", () => {
  const sec = (n: string) => crypto.createHmac("sha256", "m".repeat(40)).update("clap|" + n).digest("hex");
  const MACHINES = ["/etc/machine-id", "/var/lib/dbus/machine-id"];
  /** monte une licence dans un dossier neuf ; « lisible » dit si l'identifiant fixe de l'ordinateur se lit ; « plus » avance l'horloge */
  async function monter(reponse: () => any) {
    const coffre = await import(path.join(KIT, "app", "coffre.mjs"));
    const d = neuf("clap-329-lic-");
    fs.mkdirSync(path.join(d, "app")); fs.mkdirSync(path.join(d, "donnees"));
    fs.writeFileSync(path.join(d, "app", "licence-config.json"), JSON.stringify({ paquet: "createur", service: "https://licences.exemple",
      offres: { createur: coffre.empreinteOffre(sec("offre:createur")), pilote: coffre.empreinteOffre(sec("offre:pilote")) } }));
    const regle = { lisible: true, plus: 0 };
    const vraiLire = fs.readFileSync.bind(fs), vraiMaintenant = Date.now.bind(Date);
    vi.spyOn(fs, "readFileSync").mockImplementation(((f: any, ...a: any[]) => {
      if (MACHINES.includes(String(f))) { if (!regle.lisible) throw new Error("illisible"); return "0123456789abcdef0123456789abcdef\n"; }
      return (vraiLire as any)(f, ...a);
    }) as any);
    vi.spyOn(Date, "now").mockImplementation(() => vraiMaintenant() + regle.plus);
    const appels: any[] = [], journal: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, o: any) => { appels.push({ a: String(url).split("/").pop(), corps: JSON.parse(o.body) });
      const r = reponse(); if (r instanceof Error) throw r; return new Response(JSON.stringify(r.j), { status: r.code || 200 }); }));
    const m = await import(path.join(KIT, "app", "licence.mjs") + "?t=" + Math.random());
    const json = (f: string, x: unknown) => { try { return JSON.parse(String(vraiLire(f, "utf8"))); } catch { return x; } };
    const F = path.join(d, "donnees", "licence.json");
    const lic = m.creerLicence({ RACINE: d, D: path.join(d, "donnees"), json, ecrireJson: (f: string, o: unknown) => fs.writeFileSync(f, JSON.stringify(o)), journal: (...x: unknown[]) => journal.push(x.join(" ")) });
    return { m, lic, appels, journal, regle, coffre, F, lireF: () => JSON.parse(String(vraiLire(F, "utf8"))) };
  }
  const OK = { j: { ok: true, licence: "#1001", offre: "createur", secret: sec("offre:createur"), nouveautes: {}, email: "lea@exemple.fr", nom: "Léa Martin" } };
  const echec = (code: string) => Object.assign(new TypeError("fetch failed"), { cause: Object.assign(new Error("x"), { code }) });

  it("activé pendant que l'identifiant de l'ordinateur ne se lit pas : Clap ne passe plus à « copié depuis un autre ordinateur »", async () => {
    const { lic, m, appels, regle, lireF, coffre } = await monter(() => OK);
    regle.lisible = false;
    expect((await lic.activer("lea@exemple.fr", "1001", m.CONDITIONS)).ok).toBe(true);
    const L = lireF();
    expect(L.v2).toBe(false);                                           // avant 3.29 : « v2 » avec l'empreinte qui change, bloqué pour toujours
    expect(L.empreinte).toBe(appels[0].corps.ordinateur);               // l'empreinte rangée est bien celle envoyée au service
    expect(lic.etat().etat).toBe("ok");
    regle.lisible = true; regle.plus = 31000;                           // 30 secondes plus tard, l'identifiant se lit
    expect(lic.etat().etat).toBe("ok");                                 // … et la licence passe à l'empreinte fixe, sans Internet
    const M = lireF();
    expect(M.v2).toBe(true); expect(M.empreinte).not.toBe(L.empreinte); expect(M.ordinateur).toBe(L.empreinte);   // la place au service reste la même
    expect(lic.cleRecettes()?.equals(coffre.cleOffre(sec("offre:createur")))).toBe(true);
    expect(appels.filter((x) => x.a === "activer").length).toBe(1);     // aucune deuxième place prise
  });

  it("un client déjà bloqué par ce défaut (activé avant 3.29) retrouve Clap tout seul", async () => {
    const { lic, m, regle, lireF, F } = await monter(() => OK);
    regle.lisible = false;
    await lic.activer("lea@exemple.fr", "1001", m.CONDITIONS);
    fs.writeFileSync(F, JSON.stringify({ ...lireF(), v2: true }));       // ce que Clap 3.28 avait écrit
    regle.lisible = true; regle.plus = 31000;
    expect(lic.etat().etat).toBe("ok");                                 // 3.28 : « autre_ordinateur » pour toujours
    expect(lireF().v2).toBe(true);
    expect(lic.cleRecettes()).not.toBeNull();
  });

  it("une vraie copie sur un autre ordinateur reste refusée", async () => {
    const { lic, m, lireF, F } = await monter(() => OK);
    await lic.activer("lea@exemple.fr", "1001", m.CONDITIONS);
    expect(lireF().v2).toBe(true);
    fs.writeFileSync(F, JSON.stringify({ ...lireF(), empreinte: "f".repeat(24) }));   // le fichier d'un autre ordinateur
    expect(lic.etat().etat).toBe("autre_ordinateur");
    expect(lic.cleRecettes()).toBeNull();
  });

  it("l'activation relit tout de suite un identifiant qui venait de ne pas se lire", async () => {
    const { lic, m, regle, lireF } = await monter(() => OK);
    regle.lisible = false; lic.etat();                                  // lecture ratée, gardée 30 secondes
    regle.lisible = true;
    await lic.activer("lea@exemple.fr", "1001", m.CONDITIONS);
    expect(lireF().v2).toBe(true);
    regle.plus = 31000;
    expect(lic.etat().etat).toBe("ok");
  });

  it("un certificat refusé n'est plus dit « vérifie ta connexion à Internet », et le journal garde le code (jamais l'adresse e-mail)", async () => {
    let r: any = echec("SELF_SIGNED_CERT_IN_CHAIN");
    const { lic, m, journal } = await monter(() => r);
    const a = await lic.activer("lea@exemple.fr", "1001", m.CONDITIONS);
    expect(a.erreur).toContain("certificat refusé");
    expect(a.erreur).toContain("ce n’est pas ta connexion à Internet");
    expect(journal.join("\n")).toContain("licence : service injoignable activer certificat SELF_SIGNED_CERT_IN_CHAIN");
    r = echec("ENOTFOUND");
    expect((await lic.activer("lea@exemple.fr", "1001", m.CONDITIONS)).erreur).toBe("Clap n’arrive pas à joindre le service de licence : vérifie ta connexion à Internet.");
    expect(journal.join("\n")).toContain("activer reseau ENOTFOUND");
    expect(journal.join("\n")).not.toContain("lea@exemple.fr"); expect(journal.join("\n")).not.toContain("1001");
    expect(m.raisonEchec(echec("UNABLE_TO_GET_ISSUER_CERT_LOCALLY"))).toEqual({ genre: "certificat", code: "UNABLE_TO_GET_ISSUER_CERT_LOCALLY" });
    expect(m.raisonEchec(echec("CERT_HAS_EXPIRED")).genre).toBe("certificat");
    expect(m.raisonEchec(echec("ECONNRESET")).genre).toBe("reseau");
    expect(m.raisonEchec(Object.assign(new Error("trop long"), { name: "TimeoutError" }))).toEqual({ genre: "reseau", code: "TimeoutError" });
  });

  it("au bout de 3 semaines sans vérification, la phrase dit la vraie raison (le service, un certificat, ou Internet)", async () => {
    let r: any = OK;
    const { lic, m, lireF, F, journal } = await monter(() => r);
    await lic.activer("lea@exemple.fr", "1001", m.CONDITIONS);
    fs.writeFileSync(F, JSON.stringify({ ...lireF(), verifiee_le: new Date(Date.now() - 22 * 864e5).toISOString() }));
    r = { code: 503, j: { erreur: "indisponible" } };
    await lic.verifier(true); await lic.verifier(true);
    expect(lic.etat()).toMatchObject({ etat: "a_verifier", raison: "service" });
    expect(lic.etat().message).toContain("ne répond pas comme il faut (ce n’est pas ta connexion à Internet)");
    expect(journal.filter((l) => l.includes("le service a répondu 503")).length).toBe(1);   // une ligne, pas une par essai
    r = echec("CERT_HAS_EXPIRED"); await lic.verifier(true);
    expect(lic.etat().message).toContain("certificat refusé");
    r = echec("ENOTFOUND"); await lic.verifier(true);
    expect(lic.etat().message).toBe("Clap n’a pas pu vérifier ta licence depuis 3 semaines : connecte l’ordinateur à Internet, puis clique « Vérifier maintenant ».");
    r = OK; await lic.verifier(true);
    expect(lic.etat().etat).toBe("ok");
  });
});

// ——— les recettes ———
describe("3.29 : un CLAUDE.md apparu dans le dossier de Clap ne ferme plus les recettes", () => {
  const textes = { "CLAUDE.md": "# Les vraies consignes", "recettes/tons.md": "# Tons" };
  it("copie vendue : les recettes restent lues dans le coffre, et les vraies consignes sont toujours passées à Claude", async () => {
    const { sceller, cleOffre, creerRecettes } = await import(path.join(KIT, "app", "coffre.mjs"));
    const d = neuf("clap-329-coffre-");
    fs.mkdirSync(path.join(d, "app")); fs.writeFileSync(path.join(d, "app", "licence-config.json"), JSON.stringify({ paquet: "createur" }));
    fs.writeFileSync(path.join(d, "recettes.clap"), sceller(textes, ["offre"]));
    fs.writeFileSync(path.join(d, "CLAUDE.md"), "# un fichier écrit là par erreur");
    fs.mkdirSync(path.join(d, "recettes")); fs.writeFileSync(path.join(d, "recettes", "notes.md"), "pas une recette");
    const R = creerRecettes({ RACINE: d, cle: () => cleOffre("offre"), modules: () => [], cleModule: () => null });
    expect(R.etat()).toBe("ok");                                        // avant : « clair », et plus aucune recette lisible
    expect(R.texte("tons")).toBe("# Tons");
    expect(R.consignesClaude()).toBe("# Les vraies consignes");
  });
  it("copie sans licence avec son coffre : un CLAUDE.md seul ne passe plus en clair ; la copie du vendeur ne change pas", async () => {
    const { sceller, cleOffre, creerRecettes } = await import(path.join(KIT, "app", "coffre.mjs"));
    const d = neuf("clap-329-coffre-");
    fs.writeFileSync(path.join(d, "recettes.clap"), sceller(textes, [""]));
    fs.writeFileSync(path.join(d, "CLAUDE.md"), "# un fichier écrit là par erreur");
    const R = creerRecettes({ RACINE: d, cle: () => cleOffre(""), modules: () => [], cleModule: () => null });
    expect(R.etat()).toBe("ok"); expect(R.texte("tons")).toBe("# Tons");
    const v = neuf("clap-329-coffre-");                                 // la copie du vendeur : CLAUDE.md et recettes/ en clair, pas de coffre
    fs.writeFileSync(path.join(v, "CLAUDE.md"), "# consignes"); fs.mkdirSync(path.join(v, "recettes")); fs.writeFileSync(path.join(v, "recettes", "tons.md"), "# Tons en clair");
    const V = creerRecettes({ RACINE: v, cle: () => null, modules: () => [], cleModule: () => null });
    expect(V.etat()).toBe("clair"); expect(V.texte("tons")).toBe("# Tons en clair"); expect(V.consignesClaude()).toBe("# consignes");   // 3.33 : passées aussi (à la carte) dans la copie du vendeur
  });
});

// ——— les appels au Clap de l'ordinateur ———
describe("3.29 : les outils parlent au Clap de l'ordinateur sans passer par le proxy du réseau", () => {
  it("recette.py reçoit sa recette même quand l'ordinateur a un proxy réglé (ici, un proxy qui ne répond pas)", async () => {
    const clap = http.createServer((q, r) => { r.setHeader("content-type", "text/plain"); r.end(q.headers["x-clap-jeton"] === "jeton-essai" ? "LA RECETTE" : "refusé"); });
    await new Promise<void>((ok) => clap.listen(0, "127.0.0.1", ok));
    const port = String((clap.address() as net.AddressInfo).port), mort = `http://127.0.0.1:${FERME}`;
    const p = spawn("python3", [path.join(KIT, "outils", "recette.py"), "tons"], { env: { ...process.env, CLAP_JETON: "jeton-essai", CLAP_PORT: port, http_proxy: mort, HTTP_PROXY: mort, no_proxy: "", NO_PROXY: "" } });
    let sortie = ""; p.stdout.on("data", (b) => (sortie += b)); p.stderr.on("data", (b) => (sortie += b));
    await new Promise((ok) => p.on("close", ok));
    clap.close();
    expect(sortie).toContain("LA RECETTE");
  }, 30000);
  it("les juges appellent le serveur de Clap de la même façon", () => {
    for (const f of ["outils/juge_accroches.py", "outils/juge_clarte.py", "outils/juge_debut.py"]) {
      const s = lireKit(f);
      expect(s).toContain("urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req, timeout=3600)");
      expect(s).not.toContain("urllib.request.urlopen(req, timeout=3600)");
    }
  });
});

// ——— la fabrication des paquets ———
describe("3.29 : emballer.sh s'arrête avant de fabriquer un paquet qui casserait chez les clients", () => {
  const FACTICE = "secret-factice-pour-ce-controle-0123456789abcdef";   // jamais le vrai secret : il n'est ni lu ni affiché ici
  function copie(version = "3.29", notes = "3.28 — Avant.\n\n3.29 — Les corrections.\n") {
    const d = neuf("clap-329-emb-");
    for (const x of ["app", "vendeur", "lanceurs/windows"]) fs.mkdirSync(path.join(d, x), { recursive: true });
    for (const f of ["emballer.sh", "app/coffre.mjs", "vendeur/secret.py"]) fs.copyFileSync(path.join(KIT, f), path.join(d, f));
    fs.writeFileSync(path.join(d, "app", "conditions.html"), "<p>conditions</p>");
    fs.writeFileSync(path.join(d, "VERSION"), version); fs.writeFileSync(path.join(d, "vendeur", "notes.txt"), notes);
    fs.writeFileSync(path.join(d, "vendeur", "vente.json"), JSON.stringify({ service: "https://lic.exemple.invalid", maj: "https://f.exemple.invalid/maj.json", adresse_fichiers: "https://f.exemple.invalid" }));
    fs.writeFileSync(path.join(d, "lanceurs", "lanceur.ps1"), Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from("# é\n")]));
    return d;
  }
  const controler = (d: string, args: string[] = []) => spawnSync("bash", [path.join(d, "emballer.sh"), ...args, "--controler"], { encoding: "utf8", env: { ...process.env, CLAP_SECRET_MAITRE: FACTICE } });
  const rien = (d: string) => !fs.existsSync(path.join(d, "dist")) || fs.readdirSync(path.join(d, "dist")).length === 0;

  it("un secret maître qui n'est pas celui du service en ligne (variable ou fichier anciens) : aucun paquet", () => {
    const d = copie(), r = controler(d);
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain("n’est pas celui que le service des licences en ligne donne aux clients");
    expect(r.stderr).toContain("la variable CLAP_SECRET_MAITRE");
    expect(r.stdout + r.stderr).not.toContain(FACTICE);
    expect(rien(d)).toBe(true);
    // les empreintes de référence sont celles des paquets 3.28 publiés ; ce ne sont pas des secrets
    expect(lireKit("vendeur/secret.py")).toMatch(/OFFRES_EN_LIGNE = \{'createur': '[0-9a-f]{64}',\s+'pilote': '[0-9a-f]{64}'\}/);
    const e = lireKit("emballer.sh");
    expect(e.indexOf("S.controler_offres(base['offres'], ou_secret)")).toBeGreaterThan(0);
    expect(e.indexOf("S.controler_offres(base['offres'], ou_secret)")).toBeLessThan(e.indexOf("for nom, auto in (('createur', False), ('pilote', True)):"));
  }, 30000);

  it("avec le bon secret, les contrôles passent, et --controler ne fabrique rien", () => {
    const d = copie();
    const o = JSON.parse(execFileSync("python3", ["-c", "import sys, json; sys.path.insert(0, sys.argv[1]); sys.dont_write_bytecode = True\nimport secret as S; print(json.dumps(S.offres_du_secret(sys.argv[2])))", path.join(d, "vendeur"), FACTICE], { encoding: "utf8" }));
    const f = path.join(d, "vendeur", "secret.py");
    fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace(/OFFRES_EN_LIGNE = \{[^}]*\}/, `OFFRES_EN_LIGNE = {'createur': '${o.createur}', 'pilote': '${o.pilote}'}`));
    fs.rmSync(path.join(d, "vendeur", "__pycache__"), { recursive: true, force: true });
    const r = controler(d);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("Contrôles passés pour la 3.29");
    expect(rien(d)).toBe(true);
  }, 30000);

  it("la note de version d'une autre version, un VERSION illisible, un .ps1 sans sa marque d'encodage : aucun paquet", () => {
    let d = copie("3.29", "3.28 — Avant.\n"), r = controler(d);
    expect(r.status).not.toBe(0); expect(r.stderr).toContain("elle doit commencer par « 3.29 — »"); expect(rien(d)).toBe(true);
    d = copie("trois"); r = controler(d);
    expect(r.status).not.toBe(0); expect(r.stderr).toContain("n’est pas un numéro de version");
    d = copie(); fs.writeFileSync(path.join(d, "lanceurs", "lanceur.ps1"), "# é\n"); r = controler(d, ["--perso"]);
    expect(r.status).not.toBe(0); expect(r.stderr).toContain("marque d’encodage (BOM UTF-8)");
    d = copie(); r = controler(d, ["--perso"]);                        // la copie personnelle : ni note ni secret demandés
    expect(r.status).toBe(0); expect(rien(d)).toBe(true);
  }, 30000);

  it("chaque .bat part avec des fins de ligne CRLF, même enregistré en LF", () => {
    const e = lireKit("emballer.sh"), d = neuf();
    fs.writeFileSync(path.join(d, "Lancer Clap.bat"), "@echo off\necho a\r\ngoto fin\n:fin\n"); fs.writeFileSync(path.join(d, "lanceur.sh"), "a\nb\n");
    const fonction = e.slice(e.indexOf("def lire(p):"), e.indexOf("def controler_avant(perso):"));
    const sortie = execFileSync("python3", ["-c", "import pathlib, sys, json\n" + fonction + "\nprint(json.dumps([lire(pathlib.Path(sys.argv[1]) / n).decode() for n in ('Lancer Clap.bat', 'lanceur.sh')]))", d], { encoding: "utf8" });
    expect(JSON.parse(sortie)).toEqual(["@echo off\r\necho a\r\ngoto fin\r\n:fin\r\n", "a\nb\n"]);
    // les trois endroits où un .bat part dans un paquet passent par elle
    expect(e).toContain("lire(pathlib.Path('lanceurs') / systeme / n)");
    expect(e).toContain("lancer = lire(pathlib.Path('lanceurs') / s / f'Lancer Clap.{ext}')");
    expect(e).toMatch(/def contenu\(p, compresser\):\n    r = p\.as_posix\(\)\n    if not compresser: return lire\(p\)/);
    // et ceux du dépôt le sont aujourd'hui
    for (const f of ["lanceurs/windows/Lancer Clap.bat", "lanceurs/autonome/Installer Clap.bat"]) {
      const b = fs.readFileSync(path.join(KIT, f)); expect(b.toString("latin1").split("\n").length - 1).toBe(b.toString("latin1").split("\r\n").length - 1);
    }
  });
});
