// Clap, outil du vendeur (décembre 2026) : l'Atelier des sons. Les deux modèles d'écoute font le premier tri, l'oreille du
// propriétaire décide : un son gardé est mis de côté pour de bon, un enregistrement jeté ne revient jamais pour cette situation,
// et seuls les sons gardés entrent dans la banque des clients.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const OUTIL = path.join(KIT, "vendeur/banque_reelle.py");

describe("l'Atelier des sons", () => {
  it("range ses choix, montre les sons à écouter et n'en reproposera jamais un jeté", () => {
    const T = fs.mkdtempSync(path.join(os.tmpdir(), "atelier-"));
    const W = path.join(T, "travail");
    fs.mkdirSync(path.join(W, "choix"), { recursive: true });
    // trois enregistrements inventés (des bruits courts), proposés par les modèles pour « une porte qui claque »
    const py = `
import numpy as np, wave, json, sys
W = sys.argv[1]; M = []
for k, son in enumerate((101, 202, 303)):
    rng = np.random.default_rng(k); y = (rng.standard_normal(48000) * np.exp(-np.arange(48000) / 4000) * 0.5 * 32767).astype(np.int16)
    f = f'{W}/{son}.wav'; w = wave.open(f, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(48000); w.writeframes(y.tobytes()); w.close()
    M.append({'son': son, 'auteur': f'a{k}', 'url': f'https://freesound.org/s/{son}/', 'fichier': f, 'debut': 0.0, 'duree': 0.8})
json.dump({'id': 'porte-claque', 'fr': 'une porte qui claque', 'type': 'action', 'garde': M}, open(f'{W}/choix/porte-claque.json', 'w'))
json.dump({'porte-claque': {'garde': ['101@0.0', '303@0.0'], 'jete': ['202@0.0'], 'autres': True, 'note': '', 'notes': {'303@0.0': 'plutôt quelqu’un qui frappe'}}}, open(f'{W}/avis.json', 'w'))
json.dump({'porte-claque': {'303@0.0': 'porte-frappe'}}, open(f'{W}/reclasse.json', 'w'))
`;
    expect(spawnSync("python3", ["-c", py, W]).status).toBe(0);
    const avis = spawnSync("python3", ["-W", "ignore", OUTIL, "--travail", W, "--avis", path.join(W, "avis.json")], { encoding: "utf8" });
    expect(avis.status, avis.stderr).toBe(0);
    expect(avis.stdout).toContain("d'autres sons pour : porte-claque");
    const G = JSON.parse(fs.readFileSync(path.join(W, "gardes/porte-claque.json"), "utf8"));
    expect(G.map((m: { son: number }) => m.son)).toEqual([101]);
    expect(fs.existsSync(G[0].fichier)).toBe(true);   // sa copie à lui : un nouveau tri ne l'efface pas
    expect(JSON.parse(fs.readFileSync(path.join(W, "rejets.json"), "utf8"))["porte-claque"]).toEqual([202, 303]);
    // son commentaire sous un son (« c'est pas forcément ce que tu dis ») est gardé et redit
    expect(JSON.parse(fs.readFileSync(path.join(W, "commentaires.json"), "utf8"))["porte-claque"].sons["303@0.0"]).toBe("plutôt quelqu’un qui frappe");
    expect(avis.stdout).toContain("303@0.0 : plutôt quelqu’un qui frappe");
    // gardé avec un commentaire qui dit ce qu'il est vraiment : il part dans la bonne situation (« si je n'ai pas mis de
    // commentaire, ce que j'ai gardé allait bien avec ce que tu disais »)
    const F = JSON.parse(fs.readFileSync(path.join(W, "gardes/porte-frappe.json"), "utf8"));
    expect(F.map((m: { son: number; de: string }) => [m.son, m.de])).toEqual([[303, "porte-claque"]]);

    const A = path.join(T, "atelier");
    const at = spawnSync("python3", ["-W", "ignore", OUTIL, "--travail", W, "--atelier", A], { encoding: "utf8" });
    expect(at.status, at.stderr).toBe(0);
    const S = JSON.parse(fs.readFileSync(path.join(A, "sons.json"), "utf8"));
    const p = S.find((s: { id: string }) => s.id === "porte-claque");
    expect(p.sons.map((x: { cle: string }) => x.cle)).toEqual(["101@0.0"]);   // le gardé ; jamais le jeté ni celui parti ailleurs
    const f = S.find((s: { id: string }) => s.id === "porte-frappe");
    expect(f.sons.map((x: { cle: string }) => x.cle)).toEqual(["303@0.0"]);
    expect(p.sons[0].forme).toHaveLength(48);
    expect(fs.statSync(path.join(A, "sons/porte-claque.mp3")).size).toBeGreaterThan(1000);
  });

  it("une nouvelle recherche écarte les enregistrements déjà entendus, et la banque ne prend que les sons gardés", () => {
    const s = fs.readFileSync(OUTIL, "utf8");
    expect(s).toContain("if c['id'] not in vus and c['id'] not in entendus");
    expect(s).toContain("g = a_ecouter(travail, sid) if '--tout' in sys.argv else gardes(travail, sid)");
    expect(fs.readFileSync(path.join(KIT, "vendeur/atelier-sons.html"), "utf8")).toContain("db.collection('avis')");
    expect(fs.readFileSync(path.join(KIT, "vendeur/atelier-sons.html"), "utf8")).toContain("Ajouter un commentaire");
  });
});
