// Clap 3.21 (audit des deux premières secondes, points 6, 8 et 10) : le temps de chaque étape mesuré sur l'ordinateur, la
// fenêtre d'images du début calculée pour toutes les cadences sans jamais lire au-delà de la fin, une vidéo de plus de 3 min
// jamais présentée comme un Short, un premier écran sombre jugé selon le format, et le budget de Pilote séparé de ce qui se
// paie ailleurs.
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const KIT = join(__dirname, "..", "fabrique-videos", "kit");
const PY = (code: string) =>
  execFileSync("python3", ["-c", "import sys, json, tempfile, pathlib; sys.path.insert(0, 'outils')\n" + code], { cwd: KIT, encoding: "utf8" }).trim();
const lire = (f: string) => readFileSync(join(KIT, f), "utf8");

describe("Clap 3.21 : le temps de chaque étape", () => {
  it("médiane, 95e centile, échecs, attente retirée, à froid et à chaud", () => {
    const out = PY(`import temps
f = pathlib.Path(tempfile.mkdtemp()) / 't.jsonl'; t0 = 1_800_000_000
for i, s in enumerate([10, 12, 30, 11, 13]): temps.noter('rendu', s + 2, attente=2, video='v1', appels=1, f=f, maintenant=t0 + i * 60)
temps.noter('rendu', 99, ok=False, video='v1', f=f, maintenant=t0 + 4000)
ms = temps.lire(f); r = temps.rapport(ms)['etapes']['rendu']
print([m['s'] for m in ms][:5], [m['froid'] for m in ms])
print(r['tout']['mediane'], r['tout']['p95'], r['tout']['echecs'], r['tout']['attente_mediane'])
print(r['froid']['n'], r['chaud']['n'], temps.rapport(ms)['appels_par_video'])`);
    const L = out.split("\n");
    expect(L[0]).toBe("[10.0, 12.0, 30.0, 11.0, 13.0] [True, False, False, False, False, True]");
    expect(L[1]).toBe("12.0 26.6 1 2.0");
    expect(L[2]).toBe("2 4 {'videos': 1, 'mediane': 5}");
  });
  it("avant / après un jour, sur la même machine seulement", () => {
    const out = PY(`import temps
f = pathlib.Path(tempfile.mkdtemp()) / 't.jsonl'
import time
avant = time.mktime((2026, 12, 1, 12, 0, 0, 0, 0, -1)); apres = time.mktime((2026, 12, 12, 12, 0, 0, 0, 0, -1))
for k, s in enumerate([100, 120, 110]): temps.noter('rendu', s, f=f, maintenant=avant + k * 3600)
for k, s in enumerate([60, 70]): temps.noter('rendu', s, f=f, maintenant=apres + k * 3600)
r = temps.comparer(temps.lire(f), '2026-12-10')['rendu']
print(r['avant']['n'], r['avant']['mediane'], r['apres']['n'], r['apres']['mediane'])`);
    expect(out).toBe("3 110.0 2 65.0");
  });
  it("chaque outil lourd note son étape ; les juges comptent leurs appels au modèle ; l'attente du tour est retirée", () => {
    for (const [f, e] of [["prepare.py", "'alignement'"], ["verifier.py", "'controle'"], ["decortiquer.py", "'recherche'"], ["juge_debut.py", "'juge:debut'"], ["juge_accroches.py", "'juge:accroches'"], ["juge_clarte.py", "'juge:clarte'"]])
      expect(lire("outils/" + f)).toContain(`temps.mesurer(${e}, main)`);
    expect(lire("outils/rendu.py")).toMatch(/'ouverture' if '--debut' in a else 'brouillon' if '--brouillon' in a else 'rendu'/);
    expect(lire("outils/voix.py")).toMatch(/temps\.mesurer\(lambda a: 'voix' if .*'--oui' in a/);
    for (const f of ["juge_debut.py", "juge_accroches.py", "juge_clarte.py"]) expect(lire("outils/" + f).match(/^\s+_compter_appel\(\)$/gm)?.length).toBe(2);
    expect(lire("outils/systeme.py")).toMatch(/ATTENTE \+= _time\.time\(\) - attente_debut/);
    const out = PY(`import temps, juge_clarte, os
os.environ['PATH'] = ''
juge_clarte.juger_a_la_main('x'); print(temps.APPELS)`);
    expect(out).toBe("1");
  });
});

describe("Clap 3.21 : la fenêtre du début, toutes cadences", () => {
  it("dernière image = min(dernière du film, ceil(D × fps) − 1) à 24, 25, 29,97, 30 et 60 i/s", () => {
    const out = PY(`import systeme as s
print([(f, s.fenetre_images(2, f), s.fenetre_images(5, f)) for f in (24, 25, 29.97, 30, 60)])
print(s.fenetre_images(5, 30, 90), s.fenetre_images(2, 30, 1))`);
    const L = out.split("\n");
    expect(L[0]).toBe("[(24, 47, 119), (25, 49, 124), (29.97, 59, 149), (30, 59, 149), (60, 119, 299)]");
    expect(L[1]).toBe("89 0");
  });
  it("un fichier plus court que la fenêtre : aucun temps lu après sa dernière image", () => {
    const out = PY(`import systeme as s
print(s.temps_lisibles([0, 0.5, 1, 2, 5], 2.0, 24), s.temps_lisibles([0, 1, 1.98, 2], 2.0, 60), s.temps_lisibles([0, 5], 5.0, None))`);
    expect(out).toBe("[0, 0.5, 1] [0, 1, 1.98] [0]");
    expect(lire("outils/juge_debut.py")).toContain("systeme.temps_lisibles(temps, fin, fps)");
    expect(lire("outils/rendu.py")).toContain("systeme.fenetre_images(D_, 30,");
  });
});

describe("Clap 3.21 : ce que le contrôleur bloque en plus", () => {
  const textes = (duree: string, d: number, titre: string) =>
    PY(`import verifier
P = []; verifier.verifier_textes({'duree': ${JSON.stringify(duree)}, 'publication': {'titre': ${JSON.stringify(titre)}, 'description': 'x'}}, P, ${d})
print([p['gravite'] for p in P])`);
  it("une vidéo de plus de 3 min n'est jamais présentée comme un Short", () => {
    expect(textes("min5", 290, "Le mystère #shorts")).toBe("['bloquant']");
    expect(textes("courte", 300, "Le mystère #Shorts")).toBe("['bloquant']");
    expect(textes("courte", 30, "Le mystère #shorts")).toBe("[]");
  });
  it("aucun texte ne promet le programme de récompenses de TikTok", () => {
    expect(textes("moyenne", 65, "Éligible au programme de récompenses")).toBe("['a_corriger']");
  });
  it("un premier écran sombre : permis dans une vidéo qui fait peur si on y voit quelque chose ; une vidéo illisible bloque toujours", () => {
    const out = PY(`import numpy as np, verifier, systeme
def images(noire_vide):
    F = np.full((8, 64, 36), 120, np.uint8)
    F[0] = 3
    if not noire_vide: F[0, 20:40, 10:25] = 60   # une silhouette dans le noir
    for k in range(1, 8): F[k, :, :] = 40 + 20 * k   # la suite bouge
    return F.tobytes()
def essai(premiere_sombre, noire_vide=False, vide=False):
    systeme.images_grises = lambda *a, **k: b'' if vide else images(noire_vide)
    verifier.verifier_ecran_vide = lambda *a, **k: None
    P = []; verifier.verifier_image('x.mp4', P, premiere_sombre=premiere_sombre)
    return any('première image' in p['quoi'] or 'aucune image' in p['quoi'] for p in P if p['gravite'] == 'bloquant')
print(essai(True), essai(False), essai(True, noire_vide=True), essai(True, vide=True))
print(verifier.PREMIERE_SOMBRE)`);
    expect(out.split("\n")).toEqual(["False True True True", "('peur',)"]);
  });
  it("le contrôle est lié au fichier rendu : toute nouvelle police, langue ou retouche refaite au rendu l'invalide", () => {
    const s = lire("app/serveur.mjs");
    expect(s).toMatch(/function signature\(c, v\) \{[\s\S]*?fs\.statSync\(f\)\.mtimeMs[\s\S]*?v\.publication/);
    expect(s).toMatch(/k\.sig_video === s\.video && k\.sig_textes === s\.textes/);
  });
});

describe("Clap 3.21 : avant de vendre Pilote", () => {
  it("le plafond de Pilote dit ce qu'il couvre et ce qui se paie à part", () => {
    const p = lire("app/page.html");
    expect(p).toMatch(/data-budget-separe>.*Ce plafond compte seulement les voix ElevenLabs.*Post for Me.*abonnement Claude.*Modal/);
  });
  it("trois voix lancées en même temps par Pilote ne dépassent jamais son plafond (les voix accordées en route comptent)", () => {
    const P = new Function(lire("app/plateau.js") + "\nreturn {clapDansPlafond, clapEngage};")();
    const mois = new Date().toISOString().slice(0, 7);
    const e: any = { pilote: { actif: true, plafond_mois: 1 }, demandes: [] };
    const depenses = [{ date: mois + "-01", euros_estimes: 0.1 }];
    const lancees: string[] = [];
    for (const id of ["a", "b", "c"]) {
      const v = { id, prix_voix: 0.4 };
      if (P.clapDansPlafond(e, v, depenses)) { lancees.push(id); e.demandes.push({ type: "payer_voix", video: id, prix: 0.4, statut: "en_cours" }); }
    }
    expect(lancees).toEqual(["a", "b"]);
    expect(P.clapEngage(e, depenses)).toBe(0.9);
    // et l'outil de la voix refait lui-même le compte, sous l'accord du mois, avant chaque voix payée par Pilote
    // (3.29 : pour un sketch et pour un long texte en morceaux, le compte porte sur ce qui reste à payer, les morceaux déjà reçus
    // étant déjà dans les dépenses du mois ; pour un texte court, sur le prix entier)
    expect(lire("outils/voix.py")).toMatch(/if '--pilote' in args and reste > 0: plafond\(dossier, reste\)[\s\S]*if '--pilote' in args: plafond\(dossier, prix\)[\s\S]*if '--pilote' in args and reste > 0: plafond\(dossier, reste\)/);
  });
  it("une vidéo envoyée à TikTok est déclarée faite avec l'IA", () => {
    expect(lire("app/auto.mjs")).toMatch(/const tiktok = \{[^}]*is_ai_generated: true/);
  });
});
