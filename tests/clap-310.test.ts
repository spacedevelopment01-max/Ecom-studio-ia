// Clap 3.10 (9 décembre 2026) : chez une cliente, « la mise à jour ne peut pas se faire car il installe le logiciel voix », et
// l'installation « bouge pas de 93 % ». La mise à jour n'attend plus une installation de voix (coupée, puis reprise toute seule),
// et l'essai qui finit l'installation de CosyVoice a une limite de temps.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const V = lire("outils/voix_libre.py"), S = lire("app/serveur.mjs");
const py = (code: string) =>
  spawnSync("python3", ["-c", `import sys, json; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})\n${code}`],
    { encoding: "utf8", env: { ...process.env, CLAP_SERVEUR_PID: "" }, timeout: 60000 });

describe("une installation de voix ne bloque plus la mise à jour", () => {
  it("installer la voix n'est plus une raison de refuser la mise à jour, ni d'empêcher « Mettre à jour quand même »", () => {
    const occ = S.slice(S.indexOf("function occupation()"), S.indexOf("function occupation()") + 400);
    expect(occ).not.toMatch(/installVoix|installSecours|installCosy/);
    const forcable = S.match(/const forcable = ([^;]+);/)![1];
    expect(forcable).not.toMatch(/install/);
  });
  it("les installations en cours sont coupées et notées avant le téléchargement, puis reprises au redémarrage ou si la mise à jour échoue", () => {
    const route = S.slice(S.indexOf("async 'POST /api/maj'"), S.indexOf("// ——— la vidéo longue faite toute seule"));
    expect(route.indexOf("couperInstallations()")).toBeGreaterThan(0);
    expect(route.indexOf("couperInstallations()")).toBeLessThan(route.indexOf("maj.travail = {statut: 'en_cours', message: 'Téléchargement"));
    expect(route).toMatch(/code !== 0\) \{ chef\.coupe = false; reprendreInstallations\(\);/);
    expect(S).toMatch(/lireMaterielVoix\(\)\.then\(\(\) => \{ if \(reprendreInstallations\(\)\) return;/);
    const couper = S.slice(S.indexOf("function couperInstallations()"), S.indexOf("function reprendreInstallations()"));
    expect(couper).toMatch(/ecrireJson\(FICHIER_REPRENDRE/);
    expect(couper).toMatch(/tuer\(p\)/);
  });
  it("aucune installation ne démarre pendant une mise à jour", () => {
    for (const f of ["function installerSecours()", "function installerCosy(", "function installerVoixLibre()"]) {
      const debut = S.slice(S.indexOf(f), S.indexOf(f) + 120);
      expect(debut).toMatch(/if \(majEnCours\(\) \|\|/);
    }
  });
});

describe("l'essai de fin d'installation ne tourne plus sans fin", () => {
  it("au-delà de la limite, le programme de la voix est coupé et l'erreur dit « trop lente »", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "clap-310-"));
    const faux = path.join(dir, "faux-python.sh");
    fs.writeFileSync(faux, "#!/bin/sh\nsleep 60\n"); fs.chmodSync(faux, 0o755);
    const r = py(`import pathlib, time, voix_libre as V
V.PY_COSY = pathlib.Path(${JSON.stringify(faux)}); V.D = pathlib.Path(${JSON.stringify(dir)})
t = time.time()
try:
    V.Cosy('modele', limite=1); print('pas coupé')
except V.CosyTropLente: print('trop lente', round(time.time() - t))
except V.CosyErreur as e: print('autre', e)`);
    fs.rmSync(dir, { recursive: true, force: true });
    expect(r.stderr).toBe("");
    const m = r.stdout.trim().split("\n").pop()!.match(/^trop lente (\d+)$/);
    expect(m, r.stdout).not.toBeNull();
    expect(Number(m![1])).toBeLessThan(10);
  });
  it("l'essai de l'installation a 20 minutes au plus, sans compter l'attente de son tour", () => {
    const essai = V.slice(V.indexOf("def essai_cosy("), V.indexOf("def essai():"));
    expect(essai.indexOf("systeme.tour('voix'")).toBeLessThan(essai.indexOf("Cosy(chemin, limite=ESSAI_COSY_MAX)"));
    expect(V).toMatch(/ESSAI_COSY_MAX = 20 \* 60/);
  });
  it("trop lente : un message clair, et jamais relancée toute seule à chaque démarrage", () => {
    expect(V).toMatch(/except CosyTropLente as x:[^\n]*\n\s+ecrire_cosy\(etat='erreur', erreur=MSG_COSY_LENTE, detail=str\(x\), trop_lente=True, pid=None\)/);
    expect(V).toMatch(/essai_debut=None, trop_lente=None/);
    expect(S).toMatch(/if \(x\.etat === 'erreur' && !forcer && x\.trop_lente\) return;/);
    expect(V).toMatch(/MSG_COSY_LENTE = \('La voix qui joue le texte est trop lente sur cet ordinateur/);
  });
});

describe("la version", () => {
  it("3.10, avec sa note pour les clients", () => {
    expect(Number(lire("VERSION").trim())).toBeGreaterThanOrEqual(3.1);
    expect(lire("vendeur/notes.txt")).toMatch(/\n3\.10 — La mise à jour n’attend plus la fin de l’installation d’une voix/);
  });
});
