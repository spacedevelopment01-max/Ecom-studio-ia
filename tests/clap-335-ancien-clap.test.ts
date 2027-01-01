// Clap 3.35 (une cliente, 1er janvier 2027) : elle choisit « Vinyle » pour ses dessins et Clap répond « Ça n'a pas marché ». Sa mise à jour
// avait posé la nouvelle page, mais l'ancien Clap tournait encore derrière : il ne connaît pas ce choix. Ici : le vrai serveur, lancé dans un
// dossier d'essai (un faux Python qui note ce qu'on lui demande : rien ne se télécharge), et la vraie page.
import { describe, it, expect, afterAll, beforeAll } from "vitest";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const PAGE = fs.readFileSync(path.join(KIT, "app", "page.html"), "utf8"), SRV = fs.readFileSync(path.join(KIT, "app", "serveur.mjs"), "utf8");
const entre = (t: string, a: string, b: string) => { const i = t.indexOf(a), j = t.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error("repère introuvable : " + a); return t.slice(i, j); };
const dors = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const portLibre = () => new Promise<number>((ok) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = (s.address() as net.AddressInfo).port; s.close(() => ok(p)); }); });
const aRanger: (() => void)[] = []; afterAll(() => { for (const f of aRanger.reverse()) try { f(); } catch { /* déjà parti */ } });

async function clap(version: string, prepare: (d: string) => void = () => {}) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-ancien-")); aRanger.push(() => fs.rmSync(d, { recursive: true, force: true }));
  fs.cpSync(path.join(KIT, "app"), path.join(d, "app"), { recursive: true });
  for (const x of ["recettes", "modules", "lanceurs", "outils"]) fs.cpSync(path.join(KIT, x), path.join(d, x), { recursive: true });
  fs.mkdirSync(path.join(d, "moteur", "src"), { recursive: true }); fs.cpSync(path.join(KIT, "moteur", "src", "personnage"), path.join(d, "moteur", "src", "personnage"), { recursive: true });
  fs.writeFileSync(path.join(d, "VERSION"), version + "\n");
  // jamais le vrai Python : il réparerait le moteur et installerait des voix. Le faux ne fait que noter ce qu'on lui demande
  const bin = path.join(d, "bin"); fs.mkdirSync(bin); fs.writeFileSync(path.join(bin, "python3"), `#!/bin/sh\necho "$@" >> "${d}/python.txt"\n`, { mode: 0o755 });
  fs.mkdirSync(path.join(d, "donnees", "comptes", "ma-chaine"), { recursive: true }); fs.writeFileSync(path.join(d, "donnees", "comptes.json"), JSON.stringify({ actif: "ma-chaine", comptes: [{ id: "ma-chaine", nom: "Ma chaîne", cree: "2027-01-01" }] }));
  prepare(d);
  const port = await portLibre();
  const p: ChildProcess = spawn(process.execPath, ["app/serveur.mjs"], { cwd: d, stdio: "ignore", env: { ...process.env, HOME: d, CLAP_PORT: String(port), PORT: String(port), CLAP_SANS_FENETRE: "1", NO_PROXY: "127.0.0.1,localhost", PATH: bin + path.delimiter + process.env.PATH } });
  aRanger.push(() => p.kill("SIGKILL"));
  const u = `http://127.0.0.1:${port}`; for (let i = 0; i < 150; i++) { try { if ((await fetch(u + "/api/ping")).ok) break; } catch { /* il s'ouvre */ } await dors(100); }
  const json = async (r: Response) => ({ code: r.status, ...(await r.json().catch(() => ({}))) });
  return { d, u, ping: async () => json(await fetch(u + "/api/ping")), page: async () => (await fetch(u + "/")).text(), etat: async () => json(await fetch(u + "/api/etat")),
    choisir: async (valeur: string, cle = "matiere") => json(await fetch(u + "/api/preference", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cle, valeur }) })) };
}

describe("Clap 3.35 : le vrai serveur de Clap", () => {
  let c: Awaited<ReturnType<typeof clap>>;
  beforeAll(async () => { c = await clap("3.35"); }, 40000);
  it("accepte les quatre matières, et l'état les rend", async () => {
    for (const m of ["papier", "vinyle", "plat", "pate"]) { expect((await c.choisir(m)).code, m).toBe(200); expect((await c.etat()).matiere, m).toBe(m); }
  }, 30000);
  it("un choix ou un réglage inconnu : une vraie phrase, jamais une réponse vide", async () => {
    expect(await c.choisir("bois")).toEqual({ code: 400, erreur: "Clap ne connaît pas ce choix." });
    expect(await c.choisir("oui", "nimporte")).toEqual({ code: 400, erreur: "Clap ne connaît pas ce réglage." });
  });
  it("une mise à jour copie ses fichiers : tant qu'il n'a pas redémarré, Clap garde SA page, et dit quelle version tourne", async () => {
    const avant = await c.page(); expect(avant).toBe(PAGE);
    fs.writeFileSync(path.join(c.d, "app", "page.html"), "<p>la page de la 9.99</p>"); fs.writeFileSync(path.join(c.d, "VERSION"), "9.99\n");
    expect(await c.page()).toBe(avant);
    expect(await c.ping()).toMatchObject({ version: "9.99", lancee: "3.35" });
    expect(await c.etat()).toMatchObject({ version: "9.99", lancee: "3.35" });
  });
});

describe("Clap 3.35 : la liste des matières bloquée un instant au démarrage", () => {
  it("la réponse le dit, puis elle est relue toute seule (avant : refusée jusqu'à la fermeture de Clap)", async () => {
    const f = (d: string) => path.join(d, "moteur", "src", "personnage", "options.json"); let garde = "";
    const c = await clap("3.35", (d) => { garde = fs.readFileSync(f(d), "utf8"); fs.writeFileSync(f(d), garde.slice(0, 40)); });
    expect(await c.choisir("vinyle")).toEqual({ code: 400, erreur: "Clap finit de s’ouvrir : réessaie dans quelques secondes." });
    fs.writeFileSync(f(c.d), garde); let code = 0; for (let i = 0; i < 40 && code !== 200; i++) { code = (await c.choisir("vinyle")).code; if (code !== 200) await dors(150); }
    expect(code).toBe(200);
  }, 40000);
});

describe("Clap 3.35 : un Clap resté sur l'ancienne version se redémarre lui-même", () => {
  const garde = (disque: () => string, travail: () => any = () => null) => new Function("versionClap", "VERSION_LANCEE", "maj", "journal", "PY", "path", "RACINE", "ENV_CLAUDE", "spawn",
    entre(SRV, "const GARDE_VERSION", "\nfunction moteurPret") + "\nreturn surveillerVersion;")(disque, "3.35", { get travail() { return travail(); } }, () => {}, "", path, "", {}, () => ({ on() {} }));
  it("même version : rien ; une autre version installée depuis plus d'une minute : il appelle le lanceur, cinq fois au plus, toutes les cinq minutes", () => {
    let disque = "3.35", n = 0; const s = garde(() => disque), f = () => { n++; };
    expect(s(0, f)).toBe(false); disque = "3.36"; expect(s(1000, f)).toBe(false); expect(s(40000, f)).toBe(false); expect(s(62000, f)).toBe(true); expect(s(82000, f)).toBe(false); expect(n).toBe(1);
    for (let t = 82000; t < 82000 + 3600e3; t += 20000) s(t, f);
    expect(n).toBe(5);
  });
  it("jamais pendant la mise à jour elle-même : la minute se compte après", () => {
    let travail: any = { statut: "en_cours" }, n = 0; const s = garde(() => "3.36", () => travail);
    for (let t = 0; t < 1800e3; t += 20000) expect(s(t, () => { n++; })).toBe(false);
    travail = { statut: "faite" }; expect(s(1800e3, () => { n++; })).toBe(false); expect(s(1865e3, () => { n++; })).toBe(true); expect(n).toBe(1);
  });
});

describe("Clap 3.35 : la fin de la mise à jour attend un Clap trop occupé pour répondre", () => {
  const essai = async (retard: number, patience: number, ferme = false) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-lent-")); aRanger.push(() => fs.rmSync(d, { recursive: true, force: true }));
    for (const x of ["outils", "lanceurs"]) fs.mkdirSync(path.join(d, ".clap", x), { recursive: true });
    fs.copyFileSync(path.join(KIT, "outils", "mise_a_jour.py"), path.join(d, ".clap", "outils", "mise_a_jour.py")); fs.writeFileSync(path.join(d, ".clap", "VERSION"), "3.35\n");
    const marque = path.join(d, "relance.txt"); fs.writeFileSync(path.join(d, ".clap", "lanceurs", "lanceur.sh"), `echo "$@" > "${marque}"\n`);
    const t0 = Date.now(), s = http.createServer((_q, r) => { const rep = () => { r.setHeader("Content-Type", "application/json"); r.end(JSON.stringify({ clap: true, version: "3.35", lancee: "3.33" })); }; if (Date.now() - t0 > retard) rep(); /* sinon : il ne répond pas */ });
    await new Promise<void>((ok) => s.listen(0, "127.0.0.1", ok)); const port = (s.address() as net.AddressInfo).port; if (ferme) { s.closeAllConnections(); await new Promise((ok) => s.close(ok)); }
    const p = spawn("python3", ["-c", `
import sys, importlib.util
spec = importlib.util.spec_from_file_location('maj', sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
print(m.relancer_si_ancienne('http://127.0.0.1:' + sys.argv[2] + '/api/ping', attente=0, patience=int(sys.argv[3])))`, path.join(d, ".clap", "outils", "mise_a_jour.py"), String(port), String(patience)]);
    let out = ""; p.stdout.on("data", (b) => (out += b)); await new Promise((ok) => p.on("close", ok)); const duree = Date.now() - t0;
    if (out.trim() === "True") for (let i = 0; i < 40 && !fs.existsSync(marque); i++) await dors(100);
    if (!ferme) { s.closeAllConnections(); s.close(); } return { out: out.trim(), relance: fs.existsSync(marque), duree };
  };
  it("il ne répond qu'au bout de cinq secondes : il est quand même redémarré (avant : une seule question, trois secondes, et plus rien)", async () => {
    const [patient, avant] = await Promise.all([essai(5000, 60), essai(5000, 0)]);
    expect(patient).toMatchObject({ out: "True", relance: true }); expect(avant).toMatchObject({ out: "False", relance: false });
  }, 40000);
  it("Clap est fermé : on n'attend pas", async () => { const r = await essai(0, 60, true); expect(r.out).toBe("False"); expect(r.duree).toBeLessThan(8000); }, 20000);
  it("la fin d'une mise à jour est patiente, et « --relancer » existe pour le serveur", () => {
    const s = fs.readFileSync(path.join(KIT, "outils", "mise_a_jour.py"), "utf8");
    expect(s).toContain("relancer_si_ancienne(patience=PATIENCE if '--suite' in sys.argv else 0)"); expect(SRV).toContain("'mise_a_jour.py'), '--relancer']");
  });
});

describe("Clap 3.35 : la page devant un ancien Clap", () => {
  const page = (o: { lancee?: string; version?: string; ici?: string; fenetre?: boolean; travail?: any; ecrit?: string } = {}) => {
    const corps: any[] = [], messages: string[] = [], dits: string[] = [], etat = { lancee: "3.33", version: "3.35", ...o }; let t = 1e6;
    const document = { activeElement: o.ecrit ? { tagName: "TEXTAREA", value: o.ecrit } : null, getElementById: (id: string) => corps.find((x) => x.id === id) || null, body: { appendChild: (x: any) => corps.push(x) },
      createElement: () => { const el: any = { style: {}, setAttribute() {}, textContent: "", remove() { corps.splice(corps.indexOf(el), 1); } }; return el; } };
    const fetchFaux = async (u: string) => u === "/api/ping" ? { ok: true, json: async () => ({ clap: true, version: etat.version, lancee: etat.lancee }) } : { ok: false, json: async () => ({}) };
    const E = { ici: o.ici || "ordinateur", compte: "a", maj: { travail: o.travail || null } }, window = o.fenetre ? { chrome: { webview: { postMessage: (m: string) => messages.push(m) } } } : {};
    const f = new Function("document", "window", "E", "fetch", "setTimeout", "Date", "AbortSignal", "quitte", "dire", "charger",
      entre(PAGE, "let ancien = null;", "/** 3.29 : un champ rangé") + entre(PAGE, "const poster1 = async", "\nfunction dire(") + "\nreturn {voirAncien, poster1};")(
      document, window, E, fetchFaux, (fn: () => void) => fn(), { now: () => t }, {}, false, (m: string) => dits.push(m), async () => {});
    return { ...f, etat, messages, dits, avance: (ms: number) => { t += ms; }, bandeau: () => corps.find((x) => x.id === "clap_ancien")?.textContent || "" };
  };
  it("dans la fenêtre de Clap : le clic refusé dit pourquoi, et la fenêtre est priée de redémarrer Clap ; puis tout s'efface", async () => {
    const p = page({ fenetre: true }); await p.poster1("/api/preference", { cle: "matiere", valeur: "vinyle" });
    expect(p.dits).toEqual(["Clap a été mis à jour : je le redémarre tout seul, la page revient dans un instant. Rien n’est perdu."]); expect(p.messages).toEqual(["reessayer"]); expect(p.bandeau()).toBe(p.dits[0]);
    p.etat.lancee = "3.35"; await p.voirAncien(); expect(p.bandeau()).toBe("");
  });
  it("sans aucun clic : 45 secondes pour que la mise à jour redémarre Clap elle-même, puis la page s'en occupe, trois fois au plus", async () => {
    const p = page({ fenetre: true }); await p.voirAncien(); p.avance(30000); await p.voirAncien(); expect(p.messages).toEqual([]); expect(p.bandeau()).toBe("");
    p.avance(20000); await p.voirAncien(); expect(p.messages).toEqual(["reessayer"]); p.avance(20000); await p.voirAncien(); expect(p.messages.length).toBe(1);
    for (let i = 0; i < 60; i++) { p.avance(20000); await p.voirAncien(); } expect(p.messages.length).toBe(3); expect(p.bandeau()).toContain("Clique une fois sur l’icône Clap");
  });
  it("jamais au milieu d'un texte qu'il écrit, ni pendant la mise à jour", async () => {
    const e = page({ fenetre: true, ecrit: "mon idée" }); await e.voirAncien(); e.avance(90000); await e.voirAncien(); expect(e.messages).toEqual([]);
    const m = page({ fenetre: true, travail: { statut: "en_cours" } }); await m.poster1("/api/preference", {}); m.avance(600000); await m.voirAncien();
    expect(m.messages).toEqual([]); expect(m.bandeau()).toBe(""); expect(m.dits[0]).toContain("La mise à jour se termine");
  });
  it("dans un navigateur et sur le téléphone : le geste à faire, sans rien redémarrer", async () => {
    const n = page(); await n.poster1("/api/preference", {}); expect(n.dits[0]).toContain("Clique une fois sur l’icône Clap (Bureau"); expect(n.messages).toEqual([]);
    const t = page({ ici: "telephone", fenetre: true }); await t.poster1("/api/preference", {}); expect(t.dits[0]).toContain("Sur l’ordinateur, clique une fois"); expect(t.messages).toEqual([]);
  });
  it("le bon Clap tourne : un vrai refus garde sa phrase, et aucun bandeau", async () => {
    const p = page({ lancee: "3.35", fenetre: true }); await p.poster1("/api/preference", {}); expect(p.dits).toEqual(["Ça n’a pas marché."]); expect(p.bandeau()).toBe(""); expect(p.messages).toEqual([]);
  });
});
