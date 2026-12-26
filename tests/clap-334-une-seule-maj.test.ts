// Clap 3.34 : une seule mise à jour à la fois. Trouvé en rejouant la mise à jour d'un client de la 3.31 à la 3.34 avec Pilote allumé : pendant
// que Clap posait son travail (deux secondes), le bouton restait à l'écran ; un second clic lançait une deuxième mise à jour, chacune vidait
// le dossier de travail de l'autre, et les deux s'arrêtaient (« Ce paquet n'est pas un paquet Clap »).
// Ici : le vrai outil (deux vrais programmes en même temps, sur un faux dossier de client) et la vraie route du serveur.
import { beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import crypto from "node:crypto";
import { EventEmitter } from "node:events";
import { execFileSync, spawn } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit"), OUTIL = path.join(KIT, "outils", "mise_a_jour.py");
const S = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8");
const entre = (t: string, a: string, b: string) => { const i = t.indexOf(a), j = t.indexOf(b, i); if (i < 0 || j < 0) throw new Error("morceau introuvable : " + a); return t.slice(i, j); };
const neuf = () => fs.mkdtempSync(path.join(os.tmpdir(), "clap-334-maj-"));
let FERME = "1";   // un port où personne ne répond : jamais le vrai Clap de l'ordinateur
beforeAll(async () => { FERME = String(await new Promise<number>((ok) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = (s.address() as net.AddressInfo).port; s.close(() => ok(p)); }); })); });

/** une version de Clap en petit, avec assez de fichiers pour que deux outils lancés ensemble se croisent vraiment */
function arbre(v: string) {
  const f: Record<string, string> = { VERSION: v, "app/serveur.mjs": `// serveur ${v}`, "outils/mise_a_jour.py": fs.readFileSync(OUTIL, "utf8"), "outils/systeme.py": fs.readFileSync(path.join(KIT, "outils/systeme.py"), "utf8"), "moteur/package.json": "{}", "recettes.clap": v, "donnees/etat-depart.json": "{}" };
  for (let i = 0; i < 400; i++) f[`moteur/src/plan-${i}.tsx`] = `// plan ${i} de la ${v}\n`.repeat(40);
  f[".fichiers"] = Object.keys(f).filter((k) => !k.startsWith("donnees/")).sort().join("\n");
  return f;
}
const poser = (R: string, F: Record<string, string>) => { for (const [rel, t] of Object.entries(F)) { const p = path.join(R, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); } };
function client(v: string) {
  const R = path.join(neuf(), ".clap"); poser(R, arbre(v));
  poser(R, { "donnees/comptes/ma-chaine/etat.json": '{"a_moi": 1}', "moteur/public/sons/vent.wav": "x", "moteur/public/sons/vagues.wav": "x" });
  return { R, lire: (rel: string) => (fs.existsSync(path.join(R, rel)) ? fs.readFileSync(path.join(R, rel), "utf8") : null) };
}
function paquet(F: Record<string, string>) {
  const d = neuf(), src = path.join(d, "src"), z = path.join(d, "clap.zip"); poser(path.join(src, "clap"), F);
  execFileSync("python3", ["-c", "import sys, zipfile, pathlib\nS = pathlib.Path(sys.argv[1])\nwith zipfile.ZipFile(sys.argv[2], 'w') as z:\n    for p in sorted(S.rglob('*')):\n        if p.is_file(): z.write(p, p.relative_to(S).as_posix())", src, z]);
  return { url: "file://" + z, sha: crypto.createHash("sha256").update(fs.readFileSync(z)).digest("hex") };
}
const lancer = (R: string, args: string[]) => new Promise<{ code: number | null; dit: string }>((ok) => { let dit = "";
  const p = spawn("python3", [path.join(R, "outils/mise_a_jour.py"), ...args], { cwd: R, env: { ...process.env, PYTHONUTF8: "1", CLAP_PORT: FERME } }); p.stdout.on("data", (b) => (dit += b)); p.stderr.on("data", (b) => (dit += b)); p.on("close", (code) => ok({ code, dit })); });
const toute = (lire: (r: string) => string | null, F: Record<string, string>) => Object.entries(F).filter(([rel, t]) => lire(rel) !== t).map(([rel]) => rel);
const VERROU = "donnees/maj.verrou";

describe("3.34 : l'outil n'installe qu'une chose à la fois", () => {
  it("deux mises à jour lancées en même temps : la première s'installe en entier, la deuxième attend puis ne touche à rien", async () => {
    const { R, lire } = client("3.31"), A = arbre("3.34"), p = paquet(A);
    const r = await Promise.all([lancer(R, [p.url, p.sha]), lancer(R, [p.url, p.sha]), lancer(R, [p.url, p.sha])]);
    expect(r.map((x) => x.code).sort()).toEqual([0, 1, 1]); expect(r.map((x) => x.dit).join("\n")).not.toMatch(/pas un paquet Clap|abîmé|arrêtée en route|Traceback/);
    for (const x of r.filter((y) => y.code)) { expect(x.dit).toContain("j’attends mon tour"); expect(x.dit).toContain("Clap n’a pas encore redémarré"); }
    expect(toute(lire, A)).toEqual([]); expect(lire("donnees/comptes/ma-chaine/etat.json")).toBe('{"a_moi": 1}');
    expect(fs.existsSync(path.join(R, "donnees/maj"))).toBe(false); expect(lire(VERROU)).toBe(null);
  }, 60000);
  it("une nouveauté achetée pendant la mise à jour attend son tour, puis s'installe : les deux y sont", async () => {
    const { R, lire } = client("3.31"), A = arbre("3.34"), p = paquet(A), N = { "modules/essai/module.json": '{"nom": "Essai"}', "modules/essai/consignes.clap": "x", "moteur/src/modules/essai/index.tsx": "// essai" }, n = paquet(N);
    const r = await Promise.all([lancer(R, [p.url, p.sha]), lancer(R, [n.url, n.sha, "--module", "essai"])]);
    expect(r.map((x) => [x.code, /Traceback/.test(x.dit)])).toEqual([[0, false], [0, false]]); expect(toute(lire, A)).toEqual([]); expect(toute(lire, N)).toEqual([]); expect(lire(VERROU)).toBe(null);
  }, 60000);
  it("un verrou oublié (ordinateur éteint en route, ou numéro repris par un autre logiciel) ne bloque pas la mise à jour", async () => {
    const mort = Number(execFileSync("python3", ["-c", "import os; print(os.getpid())"], { encoding: "utf8" })), A = arbre("3.34"), p = paquet(A);
    for (const v of [JSON.stringify({ pid: mort, ne: "123" }), JSON.stringify({ pid: process.pid, ne: "né à un autre moment" })]) {
      const { R, lire } = client("3.31"); poser(R, { [VERROU]: v }); const t = Date.now(), r = await lancer(R, [p.url, p.sha]);
      expect(r.code).toBe(0); expect(r.dit).not.toContain("j’attends mon tour"); expect(Date.now() - t).toBeLessThan(15000); expect(toute(lire, A)).toEqual([]); expect(lire(VERROU)).toBe(null);
    }
  }, 60000);
  it("un programme figé qui garde la place ne bloque jamais pour toujours : au bout du délai, on passe quand même", () => {
    const { R, lire } = client("3.31"); poser(R, { [VERROU]: JSON.stringify({ pid: process.pid }) });   // ce programme tourne vraiment
    const dit = execFileSync("python3", ["-c", `import sys, time, importlib.util
s = importlib.util.spec_from_file_location('maj', sys.argv[1]); m = importlib.util.module_from_spec(s); s.loader.exec_module(m)
t = time.time(); print(m.prendre_tour(maxi=2), 1.5 < time.time() - t < 8, str(__import__('os').getpid()) in m.TOUR.read_text())`, path.join(R, "outils/mise_a_jour.py")], { cwd: R, encoding: "utf8" });
    expect(dit).toContain("j’attends mon tour"); expect(dit).toContain("True True True"); expect(lire(VERROU)).toBe(null);
  }, 30000);
});

describe("3.34 : le serveur prend la place dès le premier clic", () => {
  /** la vraie route « Mettre à jour », avec un faux Clap autour : ce qu'elle lance se compte */
  function route({ poste = true, casse = false } = {}) {
    const lances: any[] = [], reprises: number[] = [], maj: any = { travail: null, liste: { paquets: { createur: { url: "http://x/y.zip", sha256: "a".repeat(64) } } } };
    const chef: any = { postes: new Map(poste ? [["a", { travail: { type: "monter" }, processus: { pid: 1 } }]] : []), juges: [], coupe: false };
    const X: Record<string, any> = { maj, chef, path, PY: "python3", RACINE: "/clap", ENV_CLAUDE: {}, MAJ_FIGEE: 1e9, MAJ_FIGEE_MOT: "", atelierEnCours: null, maVoixEnCours: new Map(), reparationEnCours: null,
      etatMaj: () => ({ disponible: true, paquet: "createur", travail: maj.travail }), corpsJson: async (q: any) => q, paiementEnCours: () => false, journal: () => {}, tuer: () => chef.postes.clear(), pause: () => new Promise((k) => setTimeout(k, 60)),
      occupation: () => (chef.postes.size ? "travaille sur tes vidéos" : ""), couperInstallations: () => casse, reprendreInstallations: () => reprises.push(1), motMaj: (s: string) => s, setInterval: () => 0, clearInterval: () => {}, setTimeout: () => 0,
      envoyer: (res: any, code: number, corps: string) => { res.code = code; res.j = JSON.parse(corps); },
      spawn: (...a: any[]) => { if (casse) throw new Error("EMFILE"); lances.push(a[1]); return Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter() }); } };
    const f = new Function(...Object.keys(X), "return ({" + entre(S, "async 'POST /api/maj'(req, res) {", "\n});\n// ——— la vidéo longue faite toute seule") + "})['POST /api/maj'];")(...Object.values(X));
    return { maj, chef, lances, reprises, clic: async (forcer: boolean) => { const res: any = {}; await f({ forcer }, res); return res; } };
  }
  it("deux clics pendant que Clap pose son travail : un seul outil lancé, et la page sait tout de suite que ça se prépare", async () => {
    const r = route(), un = r.clic(true); await new Promise((k) => setTimeout(k, 5));
    expect(r.maj.travail).toMatchObject({ statut: "en_cours", message: "Je prépare la mise à jour…" }); expect(r.lances.length).toBe(0);
    const deux = await r.clic(true), trois = await r.clic(false); expect([deux.code, trois.code]).toEqual([200, 200]); expect(deux.j.travail.message).toBe("Je prépare la mise à jour…");
    expect((await un).code).toBe(200); expect(r.lances.length).toBe(1); expect(r.maj.travail.message).toBe("Téléchargement de la nouvelle version…"); expect(r.chef.coupe).toBe(true);
  });
  it("refusée parce que Clap travaille, ou outil impossible à lancer : la place est rendue, et tout repart", async () => {
    const r = route(), x = await r.clic(false); expect(x.code).toBe(409); expect(x.j.forcable).toBe(true); expect(r.maj.travail).toBe(null); expect(r.chef.coupe).toBe(false); expect(r.lances.length).toBe(0);
    expect((await r.clic(true)).code).toBe(200); expect(r.lances.length).toBe(1);
    const c = route({ casse: true }); await expect(c.clic(true)).rejects.toThrow("EMFILE"); expect(c.maj.travail).toBe(null); expect(c.chef.coupe).toBe(false); expect(c.reprises.length).toBe(1);
  });
  it("une nouveauté ne s'installe ni deux fois en même temps, ni pendant une mise à jour ; un outil qui ne se lance pas ne fait pas tomber Clap", async () => {
    const lances: any[] = []; let occupe = false;
    const X: Record<string, any> = { maj: { liste: { nouveautes: [{ id: "essai", paquet: { url: "u", sha256: "s" } }] } }, installations: {} as any, majEnCours: () => occupe, MAJ_OCCUPE: "Clap se met à jour", PY: "python3", RACINE: "/clap", ENV_CLAUDE: {}, path, journal: () => {},
      motMaj: () => "La mise à jour n’a pas marché.", chargerModules: async () => {}, spawn: () => { const p = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter() }); lances.push(p); return p; } };
    const f = new Function(...Object.keys(X), entre(S, "function installerModule(id) {", "Object.assign(routes, {\n\tasync 'GET /api/nouveautes'") + "\nreturn installerModule;")(...Object.values(X));
    occupe = true; expect(await f("essai")).toEqual({ erreur: "Clap se met à jour" }); expect(X.installations.essai).toBe(undefined); occupe = false;   // rien n'est marqué « en erreur » : elle s'installera au redémarrage
    const un = f("essai"); expect((await f("essai")).erreur).toContain("s’installe déjà"); expect(lances.length).toBe(1);
    lances[0].emit("error", new Error("ENOENT")); expect((await un).erreur).toBe("L’installation n’a pas marché."); lances[0].emit("close", 0); expect(X.installations.essai.statut).toBe("erreur");
  });
});
