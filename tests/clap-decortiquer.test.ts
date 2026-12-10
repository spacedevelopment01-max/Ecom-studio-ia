// Clap 3.17 : « Décortiquer les 5 meilleures » (règle du propriétaire) : avant d'écrire une histoire, les 5 Shorts les plus vus
// sur cette histoire sont trouvés, téléchargés, transcrits, effacés, et leur construction notée côte à côte.
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const KIT = path.join(__dirname, "..", "fabrique-videos", "kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const py = (code: string, ...args: string[]) =>
  JSON.parse(execFileSync("python3", ["-c", `import sys, json; sys.path.insert(0, 'outils'); import decortiquer as D\n${code}`, ...args], { cwd: KIT, encoding: "utf8", timeout: 120000 }).trim().split("\n").pop()!);

describe("La recherche YouTube (filtre Shorts), sans compte", () => {
  it("lit les vues écrites en français et en anglais", () => {
    expect(py(`print(json.dumps([D.vues_texte(x) for x in sys.argv[1:]]))`,
      "Titre, 289 mille vues, il y a 4 ans", "2,7 mille vues", "1,2 million de vues", "3 vues", "1 234 567 vues", "289K views", "Top 5 des 10 pires, 45 mille vues"))
      .toEqual([289000, 2700, 1200000, 3, 1234567, 289000, 45000]);
  });
  it("lit une vraie page de résultats : les Shorts et leurs vues, jamais une vidéo longue", () => {
    const R = py(`print(json.dumps(D.lire_resultats(open(sys.argv[1], encoding='utf-8').read())))`, path.join(__dirname, "clap-fixture-recherche-shorts.html"));
    expect(R.map((x: any) => x.vues)).toEqual([19000, 289000, 2700, 1234]);
    expect(R.some((x: any) => x.id === "AAAAAAAAAAA")).toBe(false);
    expect(R[1].url).toBe("https://www.youtube.com/shorts/CD_2ECusdRc");
    expect(R[1].titre).toMatch(/Les derniers mots du Golden State Killer/);
  });
  it("garde les 5 plus vus, sans doublon ; une vue inconnue passe après", () => {
    const L = [[{ id: "a", vues: 10 }, { id: "b", vues: 500 }, { id: "c", vues: null }], [{ id: "b", vues: 500 }, { id: "d", vues: 90 }, { id: "e", vues: 7 }, { id: "f", vues: 3 }]];
    expect(py(`print(json.dumps([x['id'] for x in D.meilleurs(json.loads(sys.argv[1]))]))`, JSON.stringify(L))).toEqual(["b", "d", "a", "e", "f"]);
  });
  it("cherche avec le filtre Shorts, et ne télécharge jamais avec un compte (ni cookie, ni navigateur)", () => {
    const s = lire("outils/decortiquer.py");
    expect(s).toMatch(/FILTRE_SHORTS = 'EgIQCQ%3D%3D'/);
    const c = py(`print(json.dumps(D.commande_telechargement('https://www.youtube.com/shorts/CD_2ECusdRc', '/tmp/x')))`);
    expect(c.join(" ")).not.toMatch(/cookie|username|password|netrc|browser/i);
    expect(s).not.toMatch(/--cookies|cookiesfrombrowser|--username|--netrc/);
    expect(py(`print(json.dumps(D.raison_refus("ERROR: Sign in to confirm you're not a bot")))`)).toMatch(/demande une connexion/);
  });
});

describe("Regarder une vidéo : changements d'image et images clés, puis l'effacer", () => {
  it("une coupe franche est vue, un mouvement lent non", () => {
    const code = `import numpy as np
a = np.zeros((40, 8, 8)); a[16:] = 200; a[32:] = 40
for i in range(40): a[i, 0, 0] += i   # un petit mouvement continu
print(json.dumps(D.coupes_depuis(a, 8)))`;
    expect(py(code)).toEqual([2, 4]);
  });
  it("une dizaine d'images : 0 s, 1 s, puis juste après les coupes, sur toute la vidéo", () => {
    const T = py(`print(json.dumps(D.instants_images([2.0, 4.0, 6.5, 9.0, 12.0, 15.0, 18.0, 21.0, 24.0, 27.0, 29.0], 31)))`);
    expect(T.length).toBe(10);
    expect(T.slice(0, 3)).toEqual([0, 1, 2.25]);
    expect(Math.max(...T)).toBeGreaterThan(25);
  });
  it("tout le parcours, téléchargement simulé : transcription, coupes, images gardées, vidéo effacée, carte de la demande", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-decort-"));
    const v = path.join(d, "source.mp4");
    execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "color=c=red:s=180x320:d=2", "-f", "lavfi", "-i", "color=c=blue:s=180x320:d=2",
      "-f", "lavfi", "-i", "color=c=white:s=180x320:d=2", "-filter_complex", "[0][1][2]concat=n=3:v=1:a=0", "-r", "24", "-pix_fmt", "yuv420p", v]);
    const code = `import pathlib, shutil
base = pathlib.Path(sys.argv[1]); D.comptes.dossier = lambda c=None: base
D.chercher = lambda q: ([{'id': 'CD_2ECusdRc', 'url': 'https://www.youtube.com/shorts/CD_2ECusdRc', 'titre': 'Essai', 'vues': 289000, 'duree': None}], None)
vues = []
def faux(url, w):
    f = pathlib.Path(w) / 'video.mp4'; shutil.copy(sys.argv[2], f); vues.append(f); return {'duration': 6, 'channel': 'X'}, f
D.telecharger = faux
D.transcrire = lambda f: ([{'t': 0.2, 'fin': 1.5, 'texte': 'Treize meurtres, et personne ne sait qui.'}, {'t': 3.0, 'fin': 5.8, 'texte': 'Sauf que le dernier indice change tout.'}], 'fr')
s = D.decortiquer('essai', 'Golden State Killer', dire=lambda *a: None)
v = s['videos'][0]; carte = json.loads((base / 'demande.json').read_text())
print(json.dumps({'lu': v['lu'], 'coupes': v['coupes'], 'plan': v['plan_moyen'], 'images': len(v['images']), 'efface': not any(f.exists() for f in vues),
  'premiere': v['premiere_seconde'], 'indices': len(v['indices_relances']), 'fin': v['fin'], 'repli': s['repli'],
  'carte': [e.get('decortique') for e in carte['sujets']], 'fichier': (base / 'decortique' / 'golden-state-killer' / 'decortique.json').exists(),
  'images_sur_disque': len(list((base / 'decortique' / 'golden-state-killer' / 'images').glob('*.jpg')))}))`;
    const r = py(code, d, v);
    expect(r.lu).toBe("video");
    // FFmpeg réduit (sans le filtre fps) échantillonne avec -r : la coupe se lit à un quart de seconde près
    expect(r.coupes.length).toBe(2);
    expect(Math.abs(r.coupes[0] - 2)).toBeLessThanOrEqual(0.3);
    expect(Math.abs(r.coupes[1] - 4)).toBeLessThanOrEqual(0.3);
    expect(Math.abs(r.plan - 2)).toBeLessThanOrEqual(0.3);
    expect(r.images).toBeGreaterThanOrEqual(4);
    expect(r.images_sur_disque).toBe(r.images);
    expect(r.efface).toBe(true);
    expect(r.premiere).toMatch(/Treize meurtres/);
    expect(r.indices).toBe(1);
    expect(r.fin).toMatch(/dernier indice/);
    expect(r.repli).toBe(false);
    expect(r.carte).toEqual(["decortique/golden-state-killer/decortique.json"]);
    expect(r.fichier).toBe(true);
  });
  it("si YouTube refuse le téléchargement : repli sur les titres et les vues, et c'est écrit", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-decort-"));
    const code = `import pathlib
base = pathlib.Path(sys.argv[1]); D.comptes.dossier = lambda c=None: base
D.chercher = lambda q: ([{'id': 'CD_2ECusdRc', 'url': 'u', 'titre': 'Essai', 'vues': 5, 'duree': None}], None)
def refus(url, w): raise RuntimeError(D.raison_refus('Sign in to confirm you’re not a bot'))
D.telecharger = refus
s = D.decortiquer('essai', 'Une histoire', dire=lambda *a: None)
print(json.dumps([s['repli'], s['raison_repli'], s['videos'][0]['lu']]))`;
    const [repli, raison, lu] = py(code, d);
    expect(repli).toBe(true);
    expect(raison).toMatch(/refuse le téléchargement/);
    expect(lu).toBe("titre");
  });
});

describe("Le contrôle : décortiqué en entier, sinon refusé", () => {
  const complet = {
    histoire: "H", videos: [1, 2, 3, 4, 5].map((rang) => ({
      rang, lu: "video", duree: 40, premiere_seconde: "Treize meurtres.", relances: [{ t: 9, phrase: "Sauf que…", type: "sauf_que" }],
      rebondissement: { t: 28, quoi: "c'était un policier" }, fin: "Et toi ?", texte_ecran: "13 MEURTRES",
    })),
    construction: { accroche: "le chiffre choc", relances: "toutes les 8 s", rebondissement: "aux deux tiers", fin: "une question", rythme: "un plan toutes les 1,5 s" },
  };
  const verifier = (j: unknown) => {
    const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "clap-decort-")), "decortique.json");
    fs.writeFileSync(f, JSON.stringify(j));
    return py(`print(json.dumps(D.verifier(sys.argv[1])))`, f);
  };
  it("complet : rien à redire", () => {
    expect(verifier(complet)).toEqual([]);
  });
  it("une relance sans sa seconde, un rebondissement manquant, pas de construction : refusé", () => {
    const j = JSON.parse(JSON.stringify(complet));
    j.videos[0].relances = [{ phrase: "Sauf que…" }]; j.videos[1].rebondissement = null; delete j.construction;
    const P = verifier(j).join(" ");
    expect(P).toMatch(/Short 1 : « relances »/);
    expect(P).toMatch(/Short 2 : « rebondissement »/);
    expect(P).toMatch(/construction/);
  });
  it("moins de 5 Shorts : il faut dire pourquoi", () => {
    expect(verifier({ ...complet, videos: complet.videos.slice(0, 3) }).join(" ")).toMatch(/3 Shorts seulement/);
    expect(verifier({ ...complet, videos: complet.videos.slice(0, 3), remarque: "seulement 3 Shorts sur cette histoire" })).toEqual([]);
  });
  it("ecriture.py refuse une histoire écrite depuis la règle sans les 5 meilleures décortiquées", () => {
    const s = lire("outils/ecriture.py");
    expect(s).toMatch(/DC\.valable\(compte, dc\)/);
    expect(s).toMatch(/DATE_DECORTIQUE = '2026-12-10'/);
  });
  it("les consignes le disent", () => {
    expect(lire("recettes/calque.md")).toMatch(/## 1\. Décortiquer les 5 meilleures/);
    expect(lire("recettes/calque.md")).toMatch(/Jamais Instagram ni Facebook/);
    expect(lire("recettes/calque.md")).toMatch(/jamais avec le\s+compte du client/);
    expect(lire("recettes/calque.md")).toMatch(/Une seule fois par histoire/);
    expect(lire("CLAUDE.md")).toMatch(/décortique les 5 Shorts les plus vus sur cette histoire/);
  });
});
