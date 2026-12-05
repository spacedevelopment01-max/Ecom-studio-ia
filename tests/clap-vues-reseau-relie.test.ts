// Clap 2.82 (fabrique-videos/kit) : « Je n'arrive pas à lire les vues de TikTok : relie ce réseau de nouveau » restait affiché
// après avoir relié TikTok trois fois (5 décembre 2026) : les vidéos d'avant gardaient l'ancien compte, que Post for Me ne
// connaît plus. Désormais : seul un compte que la chaîne a aujourd'hui fait dire ce message ; enregistrer un nouveau compte
// l'efface ; un compte relié mais pas encore enregistré fait dire « Enregistrer les changements ».
import { afterEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");

function videoPubliee(compteTikTok: string): any {
  return {id: "v1", titre: "Agatha", publiee: new Date(Date.now() - 3 * 86400e3).toISOString(),
    publication_auto: {statut: "publiee", post_id: "sp_1", comptes: [{id: "yt-un", platform: "youtube"}, {id: compteTikTok, platform: "tiktok"}],
      resultats: [{reseau: "youtube", ok: true}, {reseau: "tiktok", ok: true}]}};
}

async function monter(etat: any, reponses: Record<string, number>) {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), "clap-vues-"));
  fs.writeFileSync(path.join(D, "cle-postforme.txt"), "cle-essai-1234567890");
  const lus: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    const m = String(url).match(/social-account-feeds\/([^?]+)/);
    if (m) { lus.push(m[1]); const code = reponses[m[1]] ?? 200;
      return code === 200 ? new Response(JSON.stringify({data: [{social_post_id: "sp_1", metrics: {view_count: 42}}]})) : new Response("{}", {status: code}); }
    return new Response("{}");
  }));
  const m = await import(path.join(KIT, "app", "auto.mjs") + "?t=" + Math.random());
  const res: any = {}, routes: Record<string, any> = {};
  const A = m.installer({fs, path, D, RACINE: KIT, PY: "python3", ENV_CLAUDE: {}, execFileSync: () => "", json: (_f: string, d: any) => d,
    lire: () => etat, modifier: (_c: string, f: any) => { f(etat); return etat; }, liste: () => ({actif: "a", comptes: [{id: "a"}]}), dossier: () => D, compteDe: () => "a",
    journal: () => {}, nouvelId: () => "x", corpsJson: async (req: any) => req.corps, envoyer: (_r: any, code: number, corps: string) => { res.code = code; res.corps = JSON.parse(corps); },
    controleOk: () => true, routes, P: {}, executer: () => ({})});
  A.arreter();
  return {A, lus, routes, res};
}
afterEach(() => { vi.unstubAllGlobals(); });

describe("les vues d'un réseau relié de nouveau", () => {
  it("l'ancien compte d'une vieille vidéo ne fait plus dire « relie ce réseau » ; le compte d'aujourd'hui lit ses vues", async () => {
    const etat: any = {publication_auto: {actif: true, service: "postforme", comptes: [{id: "yt-un", platform: "youtube"}, {id: "tt-neuf", platform: "tiktok"}]},
      stats_auto: {manque: ["tiktok"]}, demandes: [], videos: {v1: videoPubliee("tt-vieux")}};
    const {A, lus} = await monter(etat, {"tt-vieux": 404});
    await A.suivreStats();
    expect(lus).toEqual(["yt-un", "tt-vieux", "tt-neuf"]);
    expect(etat.stats_auto.manque).toEqual([]);
    expect(etat.videos.v1.stats.par_reseau.tiktok.vues).toBe(42);
  });
  it("un réseau qui n'est plus sur la chaîne : plus de message", async () => {
    const etat: any = {publication_auto: {actif: true, service: "postforme", comptes: [{id: "yt-un", platform: "youtube"}]},
      stats_auto: {manque: ["tiktok"]}, demandes: [], videos: {v1: videoPubliee("tt-vieux")}};
    const {A} = await monter(etat, {"tt-vieux": 404});
    await A.suivreStats();
    expect(etat.stats_auto.manque).toEqual([]);
  });
  it("le compte d'aujourd'hui refuse l'accès : là, oui, il faut le relier", async () => {
    const etat: any = {publication_auto: {actif: true, service: "postforme", comptes: [{id: "yt-un", platform: "youtube"}, {id: "tt-un", platform: "tiktok"}]},
      demandes: [], videos: {v1: videoPubliee("tt-un")}};
    const {A} = await monter(etat, {"tt-un": 403});
    await A.suivreStats();
    expect(etat.stats_auto.manque).toEqual(["tiktok"]);
  });
  it("enregistrer un nouveau compte TikTok efface le message", async () => {
    const etat: any = {publication_auto: {actif: true, service: "postforme", comptes: [{id: "yt-un", platform: "youtube"}, {id: "tt-vieux", platform: "tiktok"}]},
      stats_auto: {manque: ["tiktok", "youtube"]}, videos: {}};
    const {routes, res} = await monter(etat, {});
    await routes["POST /api/publication-auto"]({corps: {compte: "a", actif: true, comptes: [{id: "yt-un", platform: "youtube"}, {id: "tt-neuf", platform: "tiktok"}]}}, {});
    expect(res.code).toBe(200);
    expect(etat.stats_auto.manque).toEqual(["youtube"]);
  });
  it("la page : un compte relié mais pas enregistré fait dire « Enregistrer les changements »", () => {
    const p = fs.readFileSync(path.join(KIT, "app/page.html"), "utf8");
    expect(p).toMatch(/function messageVues\(Z\)/);
    expect(p).toMatch(/n’est pas encore pris par cette chaîne : clique « Enregistrer les changements », en bas\./);
  });
});

describe("les voix des chaînes passent à la nouvelle voix gratuite", () => {
  it("une voix prête de Clap d'avant 2.81 reprend sa nouvelle version, et son ancienne référence part", () => {
    const compte = "essai-renouveler-" + process.pid, V = path.join(KIT, "donnees", "comptes", compte, "voix", "q-conteur");
    fs.mkdirSync(V, {recursive: true});
    try {
      fs.writeFileSync(path.join(V, "voix.json"), JSON.stringify({moteur: "qwen", id: "q-conteur", nom: "Le conteur", catalogue: true}));
      for (const f of ["extrait.mp3", "reference.wav", "reference-prete.wav"]) fs.writeFileSync(path.join(V, f), "ancien");
      const { execFileSync } = require("node:child_process");
      const o = execFileSync("python3", ["outils/voix_libre.py", "--renouveler", "--compte", compte, "--catalogue-seulement"], {cwd: KIT, encoding: "utf8"});
      expect(o).toMatch(/"fait": "catalogue"/);
      expect(fs.readFileSync(path.join(V, "extrait.mp3")).equals(fs.readFileSync(path.join(KIT, "voix-gratuites/q-conteur/extrait.mp3")))).toBe(true);
      expect(fs.existsSync(path.join(V, "reference.wav"))).toBe(false);
      expect(fs.existsSync(path.join(V, "reference-prete.wav"))).toBe(false);
      expect(JSON.parse(fs.readFileSync(path.join(V, "voix.json"), "utf8")).modele).toBe("voxcpm2");
    } finally { fs.rmSync(path.join(KIT, "donnees", "comptes", compte), {recursive: true, force: true}); }
  });
  it("une voix créée est refaite par la nouvelle voix (même recopiée en 2.82) ; la propre voix reste copiée sur l'enregistrement", () => {
    const code = `import json, voix_libre as V
F = {'cree': {'moteur': 'qwen', 'description': 'Voix de femme', 'cree': '2026-11-30'},
     'copiee282': {'moteur': 'qwen', 'description': 'Voix de femme', 'modele': 'voxcpm2', 'renouvelee': '2026-12-05'},
     'refaite': {'moteur': 'qwen', 'description': 'Voix de femme', 'modele': 'voxcpm2', 'renouvelee': '2026-12-05', 'refaite': True},
     'propre': {'moteur': 'qwen', 'propre': True, 'modele': 'voxcpm2', 'renouvelee': '2026-12-05'},
     'neuve': {'moteur': 'qwen', 'description': 'Voix de femme', 'modele': 'voxcpm2'}}
V.fiche = lambda c, v: F[v]
print(json.dumps({k: V.a_renouveler('c', k) for k in F}))`;
    const { execFileSync } = require("node:child_process");
    const r = JSON.parse(execFileSync("python3", ["-c", code], {cwd: path.join(KIT, "outils"), encoding: "utf8"}));
    expect(r).toEqual({cree: "copie", copiee282: "copie", refaite: null, propre: null, neuve: null});
    const v = fs.readFileSync(path.join(KIT, "outils/voix_libre.py"), "utf8");
    expect(v).toMatch(/bon_morceau\(lambda: generer_design\(phrase, consigne\(x\['description'\], g\)\), phrase, code/);
    expect(v).toMatch(/A = V \/ 'avant-2\.81'/);
  });
  it("le serveur le lance au démarrage, et après l'installation de la nouvelle voix", () => {
    const s = fs.readFileSync(path.join(KIT, "app/serveur.mjs"), "utf8");
    expect(s).toMatch(/installerVoixLibre\(\); renouvelerVoix\(\); \}\), 4000\);/);
    expect(s).toMatch(/lireMaterielVoix\(\); renouvelerVoix\(\); \}\);/);
    expect(s).toMatch(/'--renouveler', \.\.\.\(tout \? \[\] : \['--catalogue-seulement'\]\)/);
  });
});
