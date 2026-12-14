// Clap 3.29 (14 décembre 2026, essai du 49.3 : « Il y a un gros problème de voix qui passe d'homme à femme et c'est une voix
// qu'on peut entendre à travers une radio ») : chaque morceau de la voix gratuite est comparé à SA voix (empreinte et hauteur
// de sa référence), et CosyVoice lit directement au débit visé au lieu d'être accéléré de 28 % après coup.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const V = lire("outils/voix_libre.py"), C = lire("outils/voix_cosy.py"), R = lire("outils/rejouer_phrase.py");
const py = (code: string) =>
  spawnSync("python3", ["-c", `import sys, json; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})\n${code}`],
    { encoding: "utf8", cwd: KIT, env: { ...process.env, CLAP_SERVEUR_PID: "" }, timeout: 300000 });
const json = (r: ReturnType<typeof py>) => {
  if (r.status !== 0) throw new Error(r.stderr || r.stdout);
  return JSON.parse(r.stdout.trim().split("\n").pop() as string);
};

describe("chaque morceau est comparé à sa voix elle-même", () => {
  it("la voix de l'enquêteur passe ; la même montée d'une octave en route (voix de femme, plus fine) est refusée", () => {
    const r = json(py(`import numpy as np, soundfile, librosa, voix_libre as V
ref = 'voix-gratuites/q-enqueteur/reference.flac'
P = V.profil_voix(ref)
w, sr = soundfile.read(ref, dtype='float32')
haute = librosa.effects.pitch_shift(w, sr=sr, n_steps=12).astype('float32')
moitie = np.concatenate([w[: len(w) // 2], haute[len(w) // 2:]])   # la voix change au milieu du morceau
print(json.dumps([round(P['hauteur']), V.note_voix(P, w, sr)[0], V.note_voix(P, haute, sr)[0], V.note_voix(P, moitie, sr)[0]]))`));
    expect(r[0]).toBeGreaterThan(70); expect(r[0]).toBeLessThan(130);   // une voix d'homme grave
    expect(r.slice(1)).toEqual([1, 0.3, 0.3]);
  });
  it("le morceau qui n'est plus la même voix est refait jusqu'à 5 fois ; à note égale, le plus ressemblant est gardé", () => {
    expect(V).toContain("profils = {v: profil_voix(refs[v][0]) if refs[v][0] else None for v in refs}");
    const r = json(py(`import voix_libre as V, numpy as np
V.entendu = lambda w, sr, code: 'x'; V.note_morceau = lambda *a: 1.0; V.rogner = lambda w, sr: w; V.nettoyer = lambda t: 'a' * 30
out = []
for suite in ([(0.3, 0.4), (1.0, 0.8)], [(0.3, 0.4)] * 6, [(0.8, 0.6), (0.8, 0.66), (0.8, 0.62)]):
    it = iter(suite); n = [0]; courant = {}
    def fab():
        n[0] += 1; courant['x'] = next(it); return np.full(32000, n[0], 'float32'), 16000
    V.note_voix = lambda p, w, sr: courant['x']
    w, sr, note, k = V.bon_morceau(fab, 'texte', 'fr', profil={'empreinte': None, 'hauteur': 100})
    out.append([n[0], k, note])
print(json.dumps(out))`));
    expect(r).toEqual([[2, 2, 1], [5, 1, 0.3], [3, 2, 0.8]]);
  });
  it("les seuils viennent des mesures : 251 phrases de 28 vidéos", () => {
    expect(V).toMatch(/MEME_VOIX_MINI = 0\.55/);
    expect(V).toMatch(/MEME_VOIX_PASSAGE = 0\.40/);
    expect(V).toMatch(/HAUTEUR_MAXI, HAUTEUR_MINI = 1\.6, 0\.65/);
  });
});

describe("la voix lue directement au bon débit", () => {
  it("CosyVoice reçoit la vitesse et la passe au modèle (jamais en continu, toujours entre 0,8 et 1,4)", () => {
    expect(C).toContain("self.m.model.tts(**mi, stream=False, speed=v)");
    expect(C).toContain("d.get('vitesse'))");
    expect(V).toContain("**({'vitesse': self.vitesse} if self.vitesse and abs(self.vitesse - 1) > 0.01 else {})");
    expect(V).toContain("if vitesses and hasattr(S, 'vitesse'): S.vitesse = vitesses.get(v)");
  });
  it("la vitesse va du débit de la référence au débit visé, jamais plus lente, au plus 1,25", () => {
    const r = json(py(`import voix_libre as V, pathlib, tempfile
d = pathlib.Path(tempfile.mkdtemp()) / 'videos' / 'essai'; d.mkdir(parents=True)
out = []
for debit in (14.2, 16.5, 22, None):
    V.debit_reference = lambda r, t, debit=debit: debit
    out.append(V.vitesse_de_lecture(d, ('ref.flac', 'texte')))
V.debit_reference = lambda r, t: 14.2
(d / 'reglages.json').write_text('{"rythme_voix": "lent"}')
out.append(V.vitesse_de_lecture(d, ('ref.flac', 'texte')))
print(json.dumps(out))`));
    expect(r).toEqual([1.25, 1.152, 1, 1, 1.056]);
  });
  it("le débit de la référence de l'enquêteur est mesuré (environ 14 caractères par seconde)", () => {
    const r = json(py(`import voix_libre as V
print(json.dumps(V.debit_reference('voix-gratuites/q-enqueteur/reference.flac', open('voix-gratuites/q-enqueteur/reference.txt', encoding='utf-8').read())))`));
    expect(r).toBeGreaterThan(12); expect(r).toBeLessThan(17);
  });
  it("la vitesse est notée dans voix_libre.json, et « Rejouer la phrase » relit la première phrase à la même vitesse", () => {
    expect(V).toContain("'vitesses': {v: x for v, x in vitesses.items() if x and abs(x - 1) > 0.01} if lecteur == 'cosy' else None}");
    expect(R).toContain("vitesses=info.get('vitesses') if lecteur == 'cosy' else None)");
  });
});

describe("les sous-titres sont calés lettre par lettre sur ce que la voix dit", () => {
  const P = lire("outils/prepare.py");
  const temps = (A: string[], B: [string, number, number][]) => json(py(`import re
src = open('outils/prepare.py', encoding='utf-8').read(); ns = {}
exec('def temps_des_mots' + src.split('def temps_des_mots')[1].split('def caler_mots')[0], ns)
B = [{'w': w, 's': s, 'e': e} for w, s, e in ${JSON.stringify(B)}]
r = ns['temps_des_mots'](${JSON.stringify(A)}, B, [re.sub(r'[\\W_]', '', x['w'].lower()) for x in B])
print(json.dumps([r[k] for k in range(len(r))]))`));
  it("« 49.3 », « l'article » et « alinéa » coupés en morceaux par la transcription prennent le temps où ils sont dits", () => {
    expect(P).toContain("tps = temps_des_mots(A, B, Bn)");
    const r = temps(["le", "493", "larticle", "49", "alinéa", "3", "le"],
      [["le", 5.9, 6.07], ["49", 6.07, 6.4], ["3", 6.4, 6.69], ["l", 7.0, 7.05], ["article", 7.05, 7.29], ["49", 7.29, 7.74],
       ["aliné", 7.99, 8.2], ["à", 8.2, 8.3], ["3", 8.4, 8.57], ["le", 8.86, 8.94]]);
    expect(r.map((x: number[]) => x[0])).toEqual([5.9, 6.07, 7.0, 7.29, 7.99, 8.4, 8.86]);
    expect(r[4][1]).toBeLessThan(8.4);   // « alinéa » ne déborde plus sur deux secondes
  });
  it("un mot entendu avec une lettre d'un autre ne lui est pas donné ; un nombre écrit en chiffres prend sa place", () => {
    const r = temps(["élisabeth", "borne", "trois", "différences"],
      [["Elizabeth", 20.8, 21.0], ["Bourne", 21.0, 21.49], ["3", 21.6, 21.8], ["différences", 21.8, 22.2]]);
    expect(r.map((x: number[]) => x[0])).toEqual([20.8, 21.0, 21.6, 21.8]);
  });
});
