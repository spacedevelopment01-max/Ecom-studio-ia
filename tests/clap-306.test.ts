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
    expect(H).toContain("if (postesPleins()) return enAttenteDe();");   // 3.29 : dans raisonAttente(), avec les autres raisons d'attendre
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
    expect(lire("VERSION").trim()).toMatch(/^3\.(0[6-9]|[1-9])/);
    expect(lire("vendeur/notes.txt")).toContain("3.06 — Correction");
  });
});

// « Ta bibliothèque ElevenLabs est pleine » (8 décembre 2026, « Oui fais ça ») : Clap montre ses voix ElevenLabs, dit celles
// qui servent à ses chaînes, en retire une à sa demande, puis garde la nouvelle voix
describe("3.06 : bibliothèque ElevenLabs pleine", () => {
  const i0 = S.indexOf("function voixElevenUtilisees()"), i1 = S.indexOf("routes['POST /api/voix-proche']");
  function monter() {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-306b-"));
    const ecrire = (f: string, o: any) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), JSON.stringify(o)); };
    const etats: any = {
      a: { chaine: { nom: "Chaîne A" }, troupe: [{ id: "TROUPEaaaa1" }], videos: { v1: {}, v2: {} }, voix_proposees: [{ id: "LIBREbbbb22" }] },
      b: { chaine: { nom: "Chaîne B" }, videos: {} },
    };
    ecrire("comptes/a/reglages.json", { voix: { id: "CHAINEaaaa1" } });
    ecrire("comptes/a/videos/v1/reglages.json", { voix: { id: "VIDEOaaaa11" } });   // pas encore lue : elle sert
    ecrire("comptes/a/videos/v2/reglages.json", { voix: { id: "LUEaaaaaa11" } });   // déjà lue : elle ne sert plus
    const routes: any = {}, res: any = {}, appels: string[][] = [], executees: any[] = [];
    const f = new Function("routes", "liste", "lire", "nomDe", "dossier", "json", "path", "voixSurDisque", "attendreOutil", "PY", "RACINE", "corpsJson", "compteDe", "envoyer", "journal", "modifier", "executer",
      S.slice(i0, i1) + "return {voixElevenUtilisees};")(
      routes, () => ({ comptes: [{ id: "a", nom: "a" }, { id: "b", nom: "b" }] }), (c: string) => etats[c],
      (x: any, e: any) => e.chaine?.nom || x.nom, (c: string) => path.join(d, "comptes", c),
      (f: string, x: any) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return x; } }, path,
      (_c: string, v: string) => (v === "v2" ? "voix.mp3" : null),
      async (_py: string, args: string[]) => { appels.push(args.slice(1)); if (args[1] === "--mes-voix") return JSON.stringify([{ id: "CHAINEaaaa1", nom: "Ma chaîne" }, { id: "LIBREbbbb22", nom: "Vieille voix" }]); return '{"retiree":"x"}'; },
      "python", "/r", async (r: any) => r.corps, (c: string) => c, (_r: any, code: number, corps: string) => { res.code = code; res.corps = JSON.parse(corps); },
      () => {}, (c: string, fn: any) => fn(etats[c]), (c: string, x: any) => { executees.push([c, x]); return { statut: "faite", reponse: "« X » est dans ta bibliothèque ElevenLabs." }; });
    return { d, f, routes, res, appels, executees, etats };
  }
  it("les voix qui servent : voix de la chaîne, troupe, voix d'une vidéo pas encore lue (pas celle d'une vidéo déjà lue)", () => {
    const { f, d } = monter(); const U = f.voixElevenUtilisees();
    expect([...U.keys()].sort()).toEqual(["CHAINEaaaa1", "TROUPEaaaa1", "VIDEOaaaa11"]);
    expect(U.get("CHAINEaaaa1")).toEqual(["Chaîne A"]);
    fs.rmSync(d, { recursive: true, force: true });
  });
  it("la liste dit à quelle chaîne sert chaque voix", async () => {
    const { routes, res, d } = monter();
    await routes["POST /api/voix-eleven"]({ corps: {} }, res);
    expect(res.corps.voix).toEqual([{ id: "CHAINEaaaa1", nom: "Ma chaîne", chaines: ["Chaîne A"] }, { id: "LIBREbbbb22", nom: "Vieille voix", chaines: [] }]);
    fs.rmSync(d, { recursive: true, force: true });
  });
  it("une voix qui sert ne se retire jamais ; une autre se retire, sort des propositions, puis la nouvelle voix est gardée", async () => {
    const { routes, res, appels, executees, etats, d } = monter();
    await routes["POST /api/voix-eleven/retirer"]({ corps: { compte: "a", voix: "CHAINEaaaa1" } }, res);
    expect(res.code).toBe(400); expect(res.corps.erreur).toContain("Chaîne A");
    expect(appels.some((x) => x[0] === "--retirer")).toBe(false);
    await routes["POST /api/voix-eleven/retirer"]({ corps: { compte: "a", voix: "LIBREbbbb22", garder: { voix: "d-20261208150000-2", nom: "Le chef", video: "v1" } } }, res);
    expect(res.code).toBe(200);
    expect(appels).toContainEqual(["--retirer", "LIBREbbbb22"]);
    expect(etats.a.voix_proposees).toEqual([]);
    expect(executees).toEqual([["a", { type: "garder_voix", voix: "d-20261208150000-2", nom: "Le chef", video: "v1" }]]);
    fs.rmSync(d, { recursive: true, force: true });
  });
  it("voix.py ne retire qu'une voix personnelle, jamais une voix d'ElevenLabs, et la page le propose seulement sur cette erreur", () => {
    expect(V.length).toBeGreaterThan(0);
    const VP = lire("outils/voix.py");
    expect(VP).toContain("if f['categorie'] != 'premade']");
    expect(VP).toContain("v.get('voice_id') == i and v.get('category') != 'premade'");
    expect(VP).toContain("method='DELETE'");
    const i = H.indexOf("function bibliothequePleine(err)");
    const G: any = {};
    const f = new Function("G", "h", H.slice(i, H.indexOf("\n}\n", i) + 3) + "return bibliothequePleine;")(G, (x: string) => String(x));
    expect(f({ type: "garder_voix", reponse: "Autre erreur" })).toBe("");
    expect(f({ type: "garder_voix", reponse: "Ta bibliothèque ElevenLabs est pleine : retire…" })).toContain("voirMesVoixEleven");
    G.mesVoixEleven = [{ id: "A1234567", nom: "Sert", chaines: ["Chaîne A"] }, { id: "B1234567", nom: "Libre", chaines: [] }];
    const s = f({ type: "garder_voix", reponse: "Ta bibliothèque ElevenLabs est pleine", voix: "d-1", nom: "N", video: "v" });
    expect(s).toContain("sert à Chaîne A"); expect(s.match(/retirerVoixEleven/g)?.length).toBe(1); expect(s).toContain('data-gv="d-1"');
    expect(H).toContain("${bibliothequePleine(err)}");
  });
});
