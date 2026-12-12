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
    expect(py(`print(json.dumps([x['id'] for x in D.meilleurs(json.loads(sys.argv[1]), vues_min=0)]))`, JSON.stringify(L))).toEqual(["b", "d", "a", "e", "f"]);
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
D.chercher = lambda q: ([{'id': 'CD_2ECusdRc', 'url': 'u', 'titre': 'Essai', 'vues': 500000, 'duree': None}], None)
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

describe("La roue de secours : une panne de YouTube ne bloque jamais la fabrication", () => {
  // une page de recherche vide (page changée, panne) : aucun Short lu
  const pageVide = "<html><head></head><body><div id=\"contents\"></div></body></html>";
  const carte = (liens: unknown[]) => JSON.stringify({ sujets: [
    { sujet: "Golden State Killer", liens },
    { sujet: "Zodiac", liens: [{ url: "https://www.youtube.com/shorts/ZZZZZZZZZZZ", vues: 900000 }] },
  ] });
  const prepare = (liens: unknown[] | null) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-secours-"));
    if (liens) fs.writeFileSync(path.join(d, "demande.json"), carte(liens));
    return d;
  };
  // la vraie fonction de recherche, sur une page vide : rien n'est téléchargé d'Internet
  const avecPageVide = `import pathlib, io
base = pathlib.Path(sys.argv[1]); D.comptes.dossier = lambda c=None: base
class Rep(io.BytesIO):
    def __enter__(self): return self
    def __exit__(self, *a): return False
D.urllib.request.urlopen = lambda req, timeout=0: Rep(sys.argv[2].encode())
`;
  it("une page de recherche vide ne donne aucun Short, et le dit", () => {
    expect(py(`print(json.dumps(D.lire_resultats(sys.argv[1])))`, pageVide)).toEqual([]);
    const [R, raison] = py(`${avecPageVide}print(json.dumps(D.chercher('Golden State Killer')))`, prepare(null), pageVide);
    expect(R).toEqual([]);
    expect(raison).toMatch(/aucun Short lu/);
  });
  it("recherche vide : les liens de preuve du sujet sont pris dans la carte de la demande, et décortiqués", () => {
    const d = prepare([{ url: "https://www.tiktok.com/@x/video/1", vues: 3000000 }, { url: "https://www.youtube.com/shorts/CD_2ECusdRc", vues: 289000 },
      { url: "https://www.youtube.com/watch?v=BBBBBBBBBBB", vues: 1200000 }]);
    const code = `${avecPageVide}vus = []
def faux(url, w):
    vus.append(url); f = pathlib.Path(w) / 'video.mp4'; f.write_bytes(b'x'); return {'title': 'Short ' + url[-3:], 'duration': 20}, f
D.telecharger = faux
D.transcrire = lambda f: ([{'t': 0.1, 'fin': 2, 'texte': 'Il a tué treize fois.'}], 'fr')
D.coupes = lambda f: [2.0]
D.extraire_images = lambda f, T, d, p: []
s = D.decortiquer('essai', 'Golden State Killer arrêté par son ADN', dire=lambda *a: None)
print(json.dumps({'secours': s['secours'], 'vus': vus, 'lu': [v['lu'] for v in s['videos']], 'aucune': s['aucune_video'],
  'verif': D.verifier(base / 'decortique' / D.cle(s['histoire']) / 'decortique.json')}))`;
    const r = py(code, d, pageVide);
    expect(r.secours).toBe("carte");
    // seulement YouTube (TikTok ne se télécharge pas), les plus vus d'abord, et seulement le sujet de l'histoire (pas Zodiac)
    expect(r.vus).toEqual(["https://www.youtube.com/shorts/BBBBBBBBBBB", "https://www.youtube.com/shorts/CD_2ECusdRc"]);
    expect(r.lu).toEqual(["video", "video"]);
    expect(r.aucune).toBe(false);
    expect(r.verif.join(" ")).toMatch(/relances|construction/);   // regardés : Clap les décortique comme d'habitude
  });
  it("le sujet de la carte se donne aussi à la main (--sujet)", () => {
    const d = prepare([{ url: "https://www.youtube.com/shorts/CD_2ECusdRc", vues: 289000 }]);
    const r = py(`base = __import__('pathlib').Path(sys.argv[1]); D.comptes.dossier = lambda c=None: base
print(json.dumps([x['id'] for x in D.liens_de_la_carte('essai', 'Le tueur de Sacramento', 'Zodiac')]))`, d);
    expect(r).toEqual(["ZZZZZZZZZZZ"]);
  });
  it("vraiment rien (recherche vide, rien dans la carte) : c'est écrit, le contrôle passe, l'histoire s'écrit quand même, et elle est retentée la fois suivante", () => {
    const d = prepare(null);
    const code = `${avecPageVide}D.telecharger = lambda url, w: (_ for _ in ()).throw(AssertionError('rien à télécharger'))
s = D.decortiquer('essai', 'Golden State Killer', dire=lambda *a: None)
rel = 'decortique/' + D.cle('Golden State Killer') + '/decortique.json'
print(json.dumps({'aucune': s['aucune_video'], 'raison': s['raison_aucune'], 'verif': D.verifier(base / rel), 'valable': D.valable('essai', rel),
  'panne': D.panne('essai', rel), 'tableau': D.tableau(base / rel)}))`;
    const r = py(code, d, pageVide);
    expect(r.aucune).toBe(true);
    expect(r.raison).toMatch(/aucun Short trouvé sur YouTube, ni dans la carte de la demande/);
    expect(r.verif).toEqual([]);
    expect(r.valable).toEqual([true, null]);
    expect(r.panne).toMatch(/aucun Short/);
    expect(r.tableau).toMatch(/Aucun Short regardé/);
    // la fois suivante (YouTube revenu), l'outil retente sans --refaire
    const s = lire("outils/decortiquer.py");
    expect(s).toMatch(/not \(deja or \{\}\)\.get\('aucune_video'\)/);
    expect(s).toMatch(/dis-le au client dans le mot de fin/);
    expect(lire("recettes/calque.md")).toMatch(/La roue de secours : une panne de YouTube ne bloque jamais la fabrication/);
    expect(lire("CLAUDE.md")).toMatch(/une panne de YouTube ne bloque jamais : l'outil prend alors les liens de preuve de la carte/);
  });
  it("les liens de la carte ne s'ouvrent pas : rien à regarder non plus, et jamais bloqué", () => {
    const d = prepare([{ url: "https://www.youtube.com/shorts/CD_2ECusdRc", vues: 289000 }]);
    const code = `${avecPageVide}def refus(url, w): raise RuntimeError('YouTube ne répond pas')
D.telecharger = refus
s = D.decortiquer('essai', 'Golden State Killer', dire=lambda *a: None)
print(json.dumps([s['secours'], s['aucune_video'], s['raison_aucune']]))`;
    const [secours, aucune, raison] = py(code, d, pageVide);
    expect(secours).toBe("carte");
    expect(aucune).toBe(true);
    expect(raison).toMatch(/n’ont pas pu être regardés.*YouTube ne répond pas/);
  });
  it("ecriture.py ne bloque pas une histoire écrite pendant la panne : une simple remarque, à dire au client", () => {
    const d = prepare(null);
    const vid = path.join(d, "videos", "gsk"); fs.mkdirSync(vid, { recursive: true });
    fs.writeFileSync(path.join(vid, "texte.txt"), "Il a tué treize fois sans laisser de nom. Sauf que son ADN l'attendait.");
    const rel = "decortique/golden-state-killer/decortique.json";
    fs.mkdirSync(path.join(d, "decortique", "golden-state-killer"), { recursive: true });
    fs.writeFileSync(path.join(d, rel), JSON.stringify({ histoire: "Golden State Killer", aucune_video: true, raison_aucune: "aucun Short trouvé sur YouTube, ni dans la carte de la demande", videos: [] }));
    fs.writeFileSync(path.join(d, "etat.json"), JSON.stringify({ videos: { gsk: { titre: "GSK", style: "histoire", duree: "courte", cree: "2026-12-10",
      preuve: { sujet: "Golden State Killer", liens: [], pourquoi: "p", angle: "a" }, decortique: rel } } }));
    const code = `import pathlib; sys.path.insert(0, 'outils'); import ecriture as E
base = pathlib.Path(sys.argv[1]); E.comptes.dossier = lambda c=None: base
P = E.controler('essai', 'gsk')
print(json.dumps([p for p in P if 'calque' in p['quoi'] or 'Short' in p['quoi'] or 'décortiqu' in p['quoi']]))`;
    const P = py(code, d);
    expect(P.length).toBeGreaterThan(0);
    expect(P.every((p: any) => p.gravite === "a_regarder")).toBe(true);
    expect(P.map((p: any) => p.quoi).join(" ")).toMatch(/aucun Short décortiqué .*dis-le au client dans le mot de fin/);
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

describe("Le mode conforme aux conditions de YouTube (3.21) : rien n'est téléchargé ni lu sur ses pages", () => {
  const interdit = `D.chercher = lambda q: (_ for _ in ()).throw(AssertionError('page de YouTube lue'))
D.telecharger = lambda url, w: (_ for _ in ()).throw(AssertionError('vidéo téléchargée'))
`;
  it("lit la durée de l'interface officielle (« PT1M5S »)", () => {
    expect(py(`print(json.dumps([D.duree_iso(x) for x in ['PT1M5S', 'PT45S', 'PT2H', 'P1DT1S', 'rien', None]]))`)).toEqual([65, 45, 7200, 1, null, null]);
  });
  it("avec une clé : l'interface officielle donne les Shorts, leurs vues et leur durée ; rien n'est téléchargé", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-conforme-"));
    const code = `import pathlib
base = pathlib.Path(sys.argv[1]); D.comptes.dossier = lambda c=None: base
${interdit}D.DM.cle_youtube = lambda: 'cle-factice'
appels = []
def appeler(url, cle):
    appels.append(url); assert 'cle-factice' not in url
    if '/search?' in url: return {'items': [{'id': {'videoId': 'AAAAAAAAAAA'}}, {'id': {'videoId': 'BBBBBBBBBBB'}}, {'id': {'kind': 'chaine'}}]}
    return {'items': [{'id': 'AAAAAAAAAAA', 'snippet': {'title': 'Le Golden State Killer arrêté'}, 'statistics': {'viewCount': '1200000'}, 'contentDetails': {'duration': 'PT58S'}},
                      {'id': 'BBBBBBBBBBB', 'snippet': {'title': 'Golden State Killer : la longue'}, 'statistics': {'viewCount': '9000000'}, 'contentDetails': {'duration': 'PT12M'}}]}
D.DM.appeler = appeler
s = D.decortiquer('essai', 'Golden State Killer', dire=lambda *a: None, sans_telechargement=True)
print(json.dumps({'conforme': s['conforme'], 'repli': s['repli'], 'raison': s['raison_repli'], 'aucune': s['aucune_video'],
  'videos': [[v['url'], v['vues'], v['duree'], v['lu']] for v in s['videos']], 'short': 'videoDuration=short' in appels[0]}))`;
    const r = py(code, d);
    expect(r.conforme).toBe(true);
    expect(r.short).toBe(true);
    expect(r.videos).toEqual([["https://www.youtube.com/shorts/AAAAAAAAAAA", 1200000, 58, "titre"]]);   // la vidéo de 12 min est écartée
    expect(r.repli).toBe(true);
    expect(r.raison).toMatch(/mode conforme aux conditions de YouTube/);
    expect(r.aucune).toBe(false);
  });
  it("sans clé : seulement les liens de la carte de la demande, jamais la page de YouTube", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-conforme-"));
    fs.writeFileSync(path.join(d, "demande.json"), JSON.stringify({ sujets: [{ sujet: "Golden State Killer", liens: [{ url: "https://www.youtube.com/shorts/CD_2ECusdRc", vues: 289000 }] }] }));
    const code = `import pathlib
base = pathlib.Path(sys.argv[1]); D.comptes.dossier = lambda c=None: base
${interdit}D.DM.cle_youtube = lambda: None
s = D.decortiquer('essai', 'Golden State Killer', dire=lambda *a: None, sans_telechargement=True)
print(json.dumps([s['secours'], s['aucune_video'], [v['vues'] for v in s['videos']], s['conforme']]))`;
    expect(py(code, d)).toEqual(["carte", false, [289000], true]);
  });
  it("s'allume par la variable, par donnees/conformite.json ou par --conforme ; éteint, rien ne change", () => {
    expect(py(`import os; os.environ['CLAP_YOUTUBE_CONFORME'] = '1'; print(json.dumps(D.conforme()))`)).toBe(true);
    expect(py(`import os; os.environ.pop('CLAP_YOUTUBE_CONFORME', None); D.lire_texte = lambda p: '{"youtube_sans_telechargement": true}'; print(json.dumps(D.conforme()))`)).toBe(true);
    const s = lire("outils/decortiquer.py");
    expect(s).toMatch(/sans_telechargement=True if '--conforme' in a else None/);
    expect(lire("recettes/calque.md")).toMatch(/Le mode conforme/);
  });
  it("le contrôle des noms de chaîne suit le même interrupteur : l'interface officielle de YouTube, aucune page ouverte", () => {
    const r = JSON.parse(execFileSync("python3", ["-c", `import sys, json; sys.path.insert(0, 'outils'); import noms as N, demande as DM
DM.cle_youtube = lambda: 'k'; DM.appeler = lambda u, c: {'items': [1]} if 'prise' in u else {}
N.page = lambda u: (_ for _ in ()).throw(AssertionError(u))
print(json.dumps([N.youtube('prise'), N.youtube('libreici'), N.tiktok('x')]))`], { cwd: KIT, encoding: "utf8", env: { ...process.env, CLAP_YOUTUBE_CONFORME: "1" } }).trim());
    expect(r).toEqual(["pris", "libre", "inconnu"]);
  });
});

describe("La transcription des Shorts téléchargés (3.23)", () => {
  // panne vue chez un client : « open() got an unexpected keyword argument 'metadata_errors' » (faster-whisper ne sait plus
  // ouvrir un fichier avec le module de lecture récent) ; Clap lit lui-même le son et ne lui passe jamais un chemin
  it("le son est lu par le FFmpeg de Clap, jamais un chemin de fichier donné à la transcription", () => {
    const src = lire("outils/decortiquer.py");
    const corps = src.slice(src.indexOf("def transcrire"), src.indexOf("LARGEUR, HAUTEUR"));
    expect(corps).toMatch(/systeme\.pcm16\(\['-i', str\(f\)\], 16000\)/);
    expect(corps).not.toMatch(/transcribe\(str\(f\)/);
  });
  it("une vidéo sans son ne fait pas tomber le décorticage", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-sans-son-"));
    const f = path.join(d, "muet.mp4");
    fs.writeFileSync(f, "");
    expect(py(`D._whisper = object()\nprint(json.dumps(D.transcrire(sys.argv[1])))`, f)).toEqual([[], null]);
  });
  it("une histoire ratée par cette panne se décortique de nouveau ; une histoire réussie, jamais deux fois", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-panne-323-"));
    const essai = (contenu: object) => {
      const f = path.join(d, "decortique.json");
      fs.writeFileSync(f, JSON.stringify(contenu));
      return py(`import pathlib
F = pathlib.Path(sys.argv[1])
D.chemin = lambda c, h: F
D.tableau = lambda f: ''
D.comptes.dossier = lambda c: F.parent
def refait(*a, **k): raise SystemExit('REFAIT')
D.decortiquer = refait
sys.argv = ['decortiquer.py', '--compte', 'x', '--histoire', 'y']
try: D.main(); print(json.dumps('GARDE'))
except SystemExit as e: print(json.dumps(str(e)))`, f);
    };
    expect(essai({ repli: true, raison_repli: "open() got an unexpected keyword argument 'metadata_errors'" })).toBe("REFAIT");
    expect(essai({ repli: false, raison_repli: null, aucune_video: false })).toBe("GARDE");
  });
});

describe("3.24 : jamais un Short peu vu ; « De chaque pays » sans Shorts décortiqués", () => {
  it("un Short sous 50 000 vues n'est jamais pris, même si son titre colle à la recherche ; une vue inconnue reste possible", () => {
    const L = [[{ id: "a", vues: 9300000, titre: "Squid game red light green light in different languages" },
      { id: "b", vues: 1777, titre: "Childhood's Games from different countries part 1" },
      { id: "c", vues: 18900000, titre: "Red light Green light 123!!!" }, { id: "d", vues: null, titre: null }]];
    expect(py(`print(json.dumps([x['id'] for x in D.meilleurs(json.loads(sys.argv[1]), recherches=['games from different countries'])]))`, JSON.stringify(L)))
      .toEqual(["d", "c", "a"]);
  });
  it("tout ce que la recherche donne est trop peu vu : les preuves de la carte à la place, et la raison est dite", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-peu-vu-"));
    const r = py(`import pathlib
base = pathlib.Path(sys.argv[1]); D.comptes.dossier = lambda c=None: base
D.chercher = lambda q: ([{'id': 'AAAAAAAAAAA', 'url': 'https://www.youtube.com/shorts/AAAAAAAAAAA', 'titre': 'Histoire X', 'vues': 1777, 'duree': 30}], None)
D.liens_de_la_carte = lambda *a: []
s = D.decortiquer('essai', 'Histoire X', dire=lambda *a: None)
print(json.dumps([len(s['videos']), s['aucune_video'], s['raison_aucune'], s['remarque']]))`, d);
    expect(r[0]).toBe(0);
    expect(r[1]).toBe(true);
    expect(r[2]).toMatch(/aucun Short à plus de 50 000 vues/);
    expect(r[3]).toMatch(/trop peu vus/);
  });
  const controle = (style: string) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-chaquepays-"));
    const vid = path.join(d, "videos", "v1"); fs.mkdirSync(vid, { recursive: true });
    fs.writeFileSync(path.join(vid, "texte.txt"), "En France, c'est la bûche. En Italie, le panettone et le pandoro.");
    fs.writeFileSync(path.join(d, "etat.json"), JSON.stringify({ videos: { v1: { titre: "Les desserts de Noël de chaque pays", style, duree: "courte", cree: "2026-12-12",
      preuve: { sujet: "desserts de Noël", liens: [], pourquoi: "p", angle: "a" } } } }));
    return py(`import pathlib; sys.path.insert(0, 'outils'); import ecriture as E
base = pathlib.Path(sys.argv[1]); E.comptes.dossier = lambda c=None: base
print(json.dumps([p for p in E.controler('essai', 'v1') if 'calque' in p['quoi'] or 'Short' in p['quoi'] or 'décortiqu' in p['quoi']]))`, d);
  };
  it("« De chaque pays » : ecriture.py ne demande ni calque ni Shorts décortiqués ; une histoire, si", () => {
    expect(controle("chaquepays")).toEqual([]);
    expect(controle("histoire").length).toBeGreaterThan(0);
  });
  it("les consignes le disent", () => {
    expect(lire("recettes/calque.md")).toMatch(/Sauf « De chaque pays »/);
    expect(lire("recettes/calque.md")).toMatch(/jamais un Short sous 50 000 vues/);
    expect(lire("recettes/styles/chaquepays.md")).toMatch(/Pas de Shorts à décortiquer ni de calque/);
    expect(lire("CLAUDE.md")).toMatch(/sauf « De chaque pays », depuis 3\.24/);
  });
});
