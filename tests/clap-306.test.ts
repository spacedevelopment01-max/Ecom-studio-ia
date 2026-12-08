// Clap 3.06 (fabrique-videos/kit) : « Ma cliente a réussi à installer la 3.05 sauf que maintenant rien se lance et ça dit en
// attente je travaille sur une autre vidéo alors qu'il ne fait rien », puis « Et ça lui annonce 468 minutes pour enregistrer une
// voix » (propriétaire, 8 décembre 2026).
// 1. Un tour (verrou) laissé par un Clap arrêté brutalement ne bloque plus rien : vidé au démarrage du serveur, et un verrou posé
//    par un autre serveur est périmé (sous Windows, un numéro de programme se réutilise : le verrou paraissait vivant).
// 2. « En attente » dit quelle vidéo passe avant.
// 3. Le temps restant d'une voix gratuite ne compte plus le premier morceau (chargement du modèle) ; la vitesse retenue est la
//    médiane des dernières voix, pas la dernière seule.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const S = lire("app/serveur.mjs"), H = lire("app/page.html"), V = lire("outils/voix_libre.py");

describe("3.06 : aucun tour fantôme", () => {
  it("le serveur vide les verrous et les files d'attente à son démarrage", () => {
    const i = S.indexOf("function nettoyerTours()");
    expect(i).toBeGreaterThan(0);
    const corps = S.slice(i, S.indexOf("\n}\n", i));
    for (const f of ["travail-lourd.verrou", "moteur-occupe.verrou", "voix-occupee.verrou", "lourd-file", "moteur-file", "voix-file"]) expect(corps).toContain(f);
    const l = S.indexOf(".listen(PORT, '127.0.0.1', () => {");
    expect(S.slice(l, l + 400)).toContain("nettoyerTours();");
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-306-"));
    fs.mkdirSync(path.join(d, "voix-file")); fs.writeFileSync(path.join(d, "voix-file", "1"), "x");
    fs.writeFileSync(path.join(d, "voix-occupee.verrou"), "{}");
    new Function("fs", "path", "D", S.slice(i, S.indexOf("\n}\n", i) + 3) + "nettoyerTours();")(fs, path, d);
    expect(fs.existsSync(path.join(d, "voix-occupee.verrou"))).toBe(false);
    expect(fs.readdirSync(path.join(d, "voix-file"))).toEqual([]);
    fs.rmSync(d, { recursive: true, force: true });
  });
  it("un verrou posé par un autre serveur (encore « vivant ») ne fait pas attendre", async () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-306t-"));
    fs.mkdirSync(path.join(d, "outils")); fs.mkdirSync(path.join(d, "donnees"));
    fs.copyFileSync(path.join(KIT, "outils", "systeme.py"), path.join(d, "outils", "systeme.py"));
    // le verrou d'un Clap précédent, avec le numéro d'un programme bien vivant (ce test lui-même)
    const vieux = { pid: process.pid, quand: Date.now() / 1000, qui: "ancienne", serveur: "111" };
    for (const f of ["voix-occupee.verrou", "travail-lourd.verrou"]) fs.writeFileSync(path.join(d, "donnees", f), JSON.stringify(vieux));
    const script = path.join(d, "essai.py");
    fs.writeFileSync(script, `import sys, time\nsys.path.insert(0, sys.argv[1] + '/outils'); import systeme\nt = time.time(); systeme.tour('voix', 'v'); print(round(time.time() - t, 1))\n`);
    const t = await new Promise<number>((ok) => { let o = "";
      const p = spawn("python3", [script, d], { env: { ...process.env, CLAP_SERVEUR_PID: "222", CLAP_TOUR_MOTEUR: "", CLAP_TOUR_VOIX: "", CLAP_TOUR_LOURD: "" } });
      p.stdout.on("data", (b) => (o += b)); p.on("close", () => ok(Number(o.trim().split("\n").pop()))); });
    expect(t).toBeLessThan(5);
    fs.rmSync(d, { recursive: true, force: true });
  }, 30000);
  it("le verrou porte le serveur qui l'a posé", () => {
    expect(lire("outils/systeme.py")).toContain("'serveur': serveur");
    expect(lire("outils/systeme.py")).toContain("str(h.get('serveur')) != serveur");
  });
});

describe("3.06 : « en attente » dit ce qui passe avant", () => {
  it("nomme la vidéo en cours de la même chaîne, sinon dit « un autre travail »", () => {
    const i = H.indexOf("function enAttenteDe()");
    const f = new Function("E", "postes", H.slice(i, H.indexOf("\n}\n", i) + 3) + "return enAttenteDe;");
    const E = { compte: "a", videos: { v1: { titre: "Le pont" } } };
    expect(f(E, () => [{ travail: { video: "v1", compte: "a" } }])()).toContain("« Le pont »");
    expect(f(E, () => [{ travail: { video: "x", compte: "b" } }])()).toBe("En attente : je finis d’abord un autre travail");
    expect(f(E, () => [{ travail: { compte: "b" } }, { travail: { compte: "c" } }])()).toContain("2 autres travaux");
    expect(H).toContain("postesPleins() ? enAttenteDe() :");
  });
});

describe("3.06 : le temps annoncé pour une voix gratuite", () => {
  const debut = S.indexOf("/** le temps restant d'une voix gratuite");
  const restantMorceaux = new Function(S.slice(debut, S.indexOf("const pctMorceaux", debut)) + "return restantMorceaux;")();
  it("ne compte pas le premier morceau (chargement du modèle) dès le deuxième", () => {
    // 1er morceau fini à 1600 (600 s, dont le chargement), puis 100 signes en 100 s : 1 s par signe ; 1000 signes restants
    const a = { fait: 3, total: 10, car_fait: 300, car_total: 1300, debut: 1000, dernier: 1700, premier: 1600, car_premier: 200 };
    expect(restantMorceaux(a, 1700)).toBe(1000);
    // avant : (1700 - 1000) / 300 × 1000 = 2333 s
    expect(restantMorceaux({ ...a, premier: undefined }, 1700)).toBe(2333);
    // un seul morceau fait : rien d'autre à mesurer
    expect(restantMorceaux({ fait: 1, total: 10, car_fait: 200, car_total: 1300, debut: 1000, dernier: 1600, premier: 1600, car_premier: 200 }, 1600)).toBe(3300);
  });
  it("la voix note la fin du premier morceau, et la vitesse retenue est la médiane des 5 dernières", () => {
    expect(V).toContain("x['premier'] = premier['t']; x['car_premier'] = premier['car']");
    expect(V).toContain("L = [x for x in (X.get('vitesses_lecture') or []) if isinstance(x, (int, float)) and x > 0][-4:] + [v]");
    expect(V).toContain("m = sorted(L)[len(L) // 2]");
  });
  it("version 3.06 et sa note", () => {
    expect(lire("VERSION").trim()).toBe("3.06");
    expect(lire("vendeur/notes.txt")).toContain("3.06 — Correction");
  });
});
