// Clap 2.95 (7 décembre 2026, « oui et incorpore bien la difference de ton, les reglage de la voix dans la description etc etc
// que clap puisse le faire lui meme ») : la voix qui joue le texte (CosyVoice 3, licence Apache 2.0) lit les vidéos avec les
// mêmes voix et joue les tons des indications de jeu ; chaque voix a ses réglages (hauteur, souffle) que Clap change lui-même
// sur une remarque du client ; les 20 voix prêtes refaites remplacent celles des chaînes. Qwen reste là si CosyVoice manque ou
// s'arrête.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const V = lire("outils/voix_libre.py"), S = lire("app/serveur.mjs"), P = lire("app/page.html"), C = (lire("CLAUDE.md") + lire("recettes/voix-creation.md"));
const py = (code: string, env: Record<string, string> = {}) =>
  spawnSync("python3", ["-c", `import sys; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})\n${code}`],
    { encoding: "utf8", env: { ...process.env, CLAP_SERVEUR_PID: "", ...env }, timeout: 180000 });
const json = (r: ReturnType<typeof py>) => {
  if (r.status !== 0) throw new Error(r.stderr || r.stdout);
  return JSON.parse(r.stdout.trim().split("\n").pop() as string);
};

// une copie de Clap à part : ses données dans un dossier temporaire, les 20 voix prêtes du vrai catalogue
const PREPARER = (d: string) => `import json, pathlib, voix_libre as V
D = pathlib.Path(${JSON.stringify(d)}); V.D = D; V.FICHIER = D / 'voix-libre.json'
(D / 'comptes' / 'essai' / 'videos' / 'v1').mkdir(parents=True, exist_ok=True)
V.systeme.tour = lambda *a, **k: None
`;

describe("les tons : les indications de jeu entre crochets", () => {
  it("chaque indication connue donne un ton, les autres ne font rien", () => {
    const r = json(py(`import json, voix_libre as V
print(json.dumps([V.ton_de(x) for x in ['whispers', 'softly', 'shouting', 'angry', 'sad', 'excitedly', 'happy', 'slowly', 'fast', 'deadpan', 'laughs', 'pause', 'silent', 'violently']]))`));
    expect(r).toEqual(["doux", "doux", "fort", "colere", "triste", "joyeux", "joyeux", "lent", "rapide", null, null, null, null, null]);
  });
  it("une indication vaut jusqu'à la suivante ou la fin du paragraphe ; seule sur sa ligne, pour le paragraphe suivant ; un morceau ne mélange jamais deux tons", () => {
    const texte = "[whispers] Approche... Tu entends ? [deadpan] Rien. Absolument rien.\n[shouting] COURS ! [pause] Maintenant !\n\n[sad]\nIl n'est jamais revenu (jamais). Fin.\nEt toi ? Tu restes.";
    const r = json(py(`import json, voix_libre as V
print(json.dumps(V.morceaux_joues(${JSON.stringify(texte)})))`));
    expect(r).toEqual([
      ["Approche... Tu entends ?", 0.25, "doux"],
      ["Rien. Absolument rien.", 0.45, null],
      ["COURS ! Maintenant !", 0.45, "fort"],
      ["Il n'est jamais revenu, jamais. Fin.", 0.45, "triste"],
      ["Et toi ? Tu restes.", 0.0, null],
    ]);
  });
  it("sans indication, le découpage est celui d'avant (mêmes morceaux, mêmes pauses)", () => {
    const texte = "Première phrase. Deuxième phrase un peu plus longue !\nUn autre paragraphe… avec une suite.\nLa fin.";
    const r = json(py(`import json, voix_libre as V
t = ${JSON.stringify(texte)}
print(json.dumps([[list(x[:2]) for x in V.morceaux_joues(t)], [list(x) for x in V.morceaux(V.nettoyer(t))]]))`));
    expect(r[0]).toEqual(r[1]);
  });
  it("le lecteur reçoit le ton, et le dernier essai d'un morceau se lit sans ton (la phrase passe avant le jeu)", () => {
    const L = lire("outils/voix_cosy.py");
    expect(L).toContain("TONS = {'fort': '请大声地、清楚地说一句话。', 'doux': 'Please say a sentence in a very soft voice.'");
    // le ton garde la référence entendue (sinon l'accent glisse) : la consigne s'ajoute devant le texte de la référence
    expect(L).toContain("TONS[ton] + '<|endofprompt|>' + texte_reference)");
    expect(L).not.toContain("mi.pop('llm_prompt_speech_token'");
    expect(V).toContain("k[0] += 1; return S.dire(t, r, rt, ton if k[0] < 3 else None)");
  });
  it("le silence est rogné malgré le petit claquement du début, et un blanc de plus de 0,8 s au milieu passe à 0,5 s", () => {
    const r = json(py(`import json, numpy as np, voix_libre as V
sr = 24000; t = np.arange(sr) / sr; v = (0.2 * np.sin(2 * np.pi * 150 * t)).astype('float32'); z = lambda s: np.zeros(int(s * sr), 'float32')
clic = np.concatenate([0.1 * np.ones(480, 'float32'), z(2), v])
print(json.dumps([round(len(V.rogner(x, sr)) / sr, 2) for x in (clic, np.concatenate([v, z(1.5), v]), np.concatenate([v, z(0.6), v]))]))`));
    expect(r).toEqual([1.06, 2.5, 2.6]);
  });
});

describe("la lecture d'une vidéo par la voix qui joue le texte", () => {
  const FAUX_COSY = `import numpy as np
APPELS = []
class Faux:
    def __init__(self, *a, **k): self.calcul = 0.0; self.dernier = ''
    def preparer(self, voix): APPELS.append(('preparer', [str(r) for r, t in voix])); return len(voix)
    def dire(self, texte, reference, texte_reference, ton=None):
        APPELS.append(('dire', texte, ton, pathlib.Path(reference).name))
        if PANNE and len([a for a in APPELS if a[0] == 'dire']) >= 2: raise V.CosyErreur('mémoire : essai')
        self.dernier = texte; Faux.dernier = texte
        return (np.random.RandomState(1).randn(int(24000 * len(texte) / 14)) * 0.1).astype('float32'), 24000
    def fermer(self): pass
Faux.dernier = ''
V.Cosy = Faux
V.entendu = lambda w, sr, c: Faux.dernier
V.note_voix = lambda p, w, sr: (1.0, 1.0)   # 3.29 : le faux lecteur rend du bruit, jamais la voix de la référence
V.baisser_souffles = lambda w, sr, c: (APPELS.append(('souffle',)), w)[1]
def copie(textes, r, rt, c):
    Faux.dernier = textes[0]
    return [((np.random.RandomState(2).randn(int(24000 * len(textes[0]) / 14)) * 0.1).astype('float32'), 24000)]
V.generer_copie = copie
V.PY_COSY = pathlib.Path(sys.executable)
`;
  const lancer = (panne: boolean) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-295-"));
    const r = py(PREPARER(d) + FAUX_COSY.replace(/PANNE/g, panne ? "True" : "False") + `
import sys
(D / 'voix-libre.json').write_text(json.dumps({'etat': 'prete', 'moteur': V.MOTEUR, 'modeles': {'copie': 'Qwen/Qwen3-TTS-12Hz-0.6B-Base'}, 'cosy': {'etat': 'prete', 'chemin': str(D)}}))
v = D / 'comptes' / 'essai' / 'videos' / 'v1'
(v / 'texte_joue.txt').write_text("Le phare s'est rallumé tout seul. Personne n'y vivait.\\n[whispers] Le gardien est monté, marche après marche.\\n[shouting] Il a couru jusqu'à la porte !", encoding='utf-8')
V.ranger_catalogue('essai', 'q-epique')   # 3.09 : plus aucune voix prête n'a de réglage ; le client a demandé le souffle effacé
F = V.dossier_voix('essai', 'q-epique') / 'voix.json'
F.write_text(json.dumps({**json.loads(F.read_text()), 'reglages': {'souffle': True}, 'regle_le': '2026-12-09'}))
V.fabriquer(v, 'q-epique')
print(json.dumps({'info': json.loads((v / 'voix_libre.json').read_text()), 'appels': APPELS, 'etat': json.loads((D / 'voix-libre.json').read_text()),
                  'mp3': (v / 'voix.mp3').exists()}))`);
    fs.rmSync(d, { recursive: true, force: true });
    return json(r);
  };
  it("CosyVoice lit chaque morceau dans son ton, avec la voix rangée depuis le catalogue et ses réglages (souffle effacé à la demande du client)", () => {
    const r = lancer(false);
    expect(r.mp3).toBe(true);
    expect(r.info).toMatchObject({ lecteur: "cosy", modele: "FunAudioLLM/Fun-CosyVoice3-0.5B-2512", tons_joues: 2, morceaux: 3, reglages: { "q-epique": { hauteur: 1, souffle: true } } });
    const dits = r.appels.filter((a: any[]) => a[0] === "dire").map((a: any[]) => [a[2], a[3]]);
    expect(dits).toEqual([[null, "reference.flac"], ["doux", "reference.flac"], ["fort", "reference.flac"]]);
    expect(r.appels[0][0]).toBe("preparer");
    expect(r.appels.filter((a: any[]) => a[0] === "souffle")).toHaveLength(3);
  });
  it("si CosyVoice s'arrête en route, Qwen relit toute la voix (sans les tons) et la panne est notée", () => {
    const r = lancer(true);
    expect(r.mp3).toBe(true);
    expect(r.info).toMatchObject({ lecteur: "qwen", modele: "Qwen/Qwen3-TTS-12Hz-0.6B-Base", tons_joues: 0, morceaux: 3 });
    expect(r.etat.cosy.derniere_erreur).toMatch(/mémoire/);
  });
  it("sans CosyVoice (ou avec CLAP_SANS_COSY=1, ou dans une langue qu'il ne parle pas), Qwen lit comme avant", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-295-"));
    const r = json(py(PREPARER(d) + `import sys
V.PY_COSY = pathlib.Path(sys.executable)
(D / 'voix-libre.json').write_text(json.dumps({'etat': 'prete', 'moteur': V.MOTEUR, 'cosy': {'etat': 'prete', 'chemin': str(D)}}))
a = V.lit_avec_cosy('fr'), V.lit_avec_cosy('pt')
V.PY_COSY = D / 'absent'
print(json.dumps([*a, V.lit_avec_cosy('fr')]))`));
    expect(r).toEqual([true, false, false]);
    const r2 = json(py(PREPARER(d) + `import sys
V.PY_COSY = pathlib.Path(sys.executable)
print(json.dumps(V.lit_avec_cosy('fr')))`, { CLAP_SANS_COSY: "1" }));
    expect(r2).toBe(false);
    fs.rmSync(d, { recursive: true, force: true });
  });
});

describe("les réglages d'une voix, que Clap change lui-même", () => {
  it("--regler range la hauteur et le souffle dans la fiche de la voix, et refuse une hauteur hors de 0,8 à 1,2", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-295-"));
    const r = json(py(PREPARER(d) + `
V.ranger_catalogue('essai', 'q-conteur')
V.lire_extrait = lambda compte, vid, phrase, code: (__import__('numpy').zeros(24000, dtype='float32'), 24000, 0.97)
import contextlib, io
def regler(*a):
    try:
        with contextlib.redirect_stdout(io.StringIO()) as o: V.regler(*a)
        return [0, o.getvalue()]
    except SystemExit as e: return [e.code, '']
avant = V.fiche('essai', 'q-conteur')
r1 = regler('essai', 'q-conteur', '0,9', None)
r2 = regler('essai', 'q-conteur', None, 'oui')
f = V.fiche('essai', 'q-conteur')
r3 = regler('essai', 'q-conteur', '0.5', None)
r4 = regler('essai', 'q-conteur', None, None)
r5 = regler('essai', 'q-absente', '0.9', None)
print(json.dumps({'avant': avant.get('reglages'), 'r1': r1[0], 'sortie': json.loads(r2[1]), 'fiche': f, 'refus': [r3[0], r4[0], r5[0]]}))`));
    expect(r.avant ?? null).toBeNull();
    expect(r.r1).toBe(0);
    expect(r.sortie).toMatchObject({ id: "q-conteur", reglages: { hauteur: 0.9, souffle: true }, extrait: "voix/q-conteur/extrait.mp3", note_lecture: 0.97 });
    expect(r.fiche.reglages).toEqual({ hauteur: 0.9, souffle: true });
    expect(r.fiche.regle_le).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(r.refus).toEqual([1, 1, 1]);
    fs.rmSync(d, { recursive: true, force: true });
  });
  it("la hauteur s'applique à la référence (copie faite une fois) : 0,9 rend la voix plus grave", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-295-"));
    const r = json(py(PREPARER(d) + `import numpy as np
W = D / 'voix'; W.mkdir()
t = np.arange(24000 * 2) / 24000
V.ecrire_wav(W / 'reference.wav', (0.3 * np.sin(2 * np.pi * 200 * t)).astype('float32'), 24000)
f1 = V.reference_reglee(W, {'reglages': {'hauteur': 0.9}}); f0 = V.reference_reglee(W, {})
w, sr = V.lire_wav(f1)
print(json.dumps({'nom': f1.name, 'sans': f0.name, 'hz': V.hauteur(w, sr), 'borne': V.reglages_de({'reglages': {'hauteur': 3}})}))`));
    expect(r.nom).toBe("reference-h0.90.wav");
    expect(r.sans).toBe("reference.wav");
    expect(r.hz).toBeGreaterThan(170); expect(r.hz).toBeLessThan(190);
    expect(r.borne).toEqual({ hauteur: 1.2, souffle: false });
    fs.rmSync(d, { recursive: true, force: true });
  });
  it("les consignes disent à Clap de régler la voix sur une remarque du client, et d'écrire les descriptions comme les 20 voix", () => {
    expect(C).toContain("**Quand le client fait une remarque sur une voix gratuite, règle-la toi-même**");
    expect(C).toMatch(/« Trop aiguë » → `--hauteur\s+0\.9`/);
    expect(C).toMatch(/`--souffle oui`/);
    expect(C).toMatch(/« voix nette, sans souffle audible entre les phrases »/);
    expect(C).toMatch(/\*\*Avec parcimonie\*\*/);
    expect(C).toMatch(/\[whispers\] ou \[softly\] →/);
  });
});

describe("les voix prêtes refaites (2.95, puis les 50 voix de 3.09) remplacent celles des chaînes", () => {
  it("une voix du catalogue rangée avant 2.95 est reprise à sa prochaine vidéo ; l'empreinte et les copies d'avant partent", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-295-"));
    const r = json(py(PREPARER(d) + `
W = V.dossier_voix('essai', 'q-epique'); W.mkdir(parents=True)
(W / 'voix.json').write_text(json.dumps({'moteur': 'qwen', 'id': 'q-epique', 'nom': 'Ancienne', 'catalogue': True, 'modele': V.MOTEUR}))
for f in ('reference.flac', 'reference.txt', 'reference-prete.wav', 'reference.flac-cosy.pt', 'reference-h0.90.wav'): (W / f).write_text('vieux')
ok = V.preparer_voix('essai', 'q-epique')
x = V.fiche('essai', 'q-epique')
print(json.dumps({'ok': ok, 'fiche': x, 'fichiers': sorted(p.name for p in W.iterdir()),
                  'meme': (W / 'reference.flac').read_bytes() == (V.CATALOGUE / 'q-epique' / 'reference.flac').read_bytes()}))`));
    expect(r.ok).toBe(true);
    expect(r.fiche).toMatchObject({ nom: "La voix épique", version: 4, catalogue: true });
    expect(r.fiche.reglages).toBeUndefined();
    expect(r.fichiers).toEqual(["extrait.mp3", "reference.flac", "reference.txt", "voix.json"]);
    expect(r.meme).toBe(true);
    fs.rmSync(d, { recursive: true, force: true });
  });
  it("un réglage demandé par le client reste quand la voix prête est mise à jour", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-295-"));
    const r = json(py(PREPARER(d) + `
W = V.dossier_voix('essai', 'q-epique'); W.mkdir(parents=True)
(W / 'voix.json').write_text(json.dumps({'moteur': 'qwen', 'id': 'q-epique', 'catalogue': True, 'modele': V.MOTEUR, 'version': 2,
    'reglages': {'hauteur': 0.92}, 'regle_le': '2026-12-08'}))
V.preparer_voix('essai', 'q-epique')
print(json.dumps(V.fiche('essai', 'q-epique')))`));
    expect(r).toMatchObject({ version: 4, reglages: { hauteur: 0.92 }, regle_le: "2026-12-08" });
    fs.rmSync(d, { recursive: true, force: true });
  });
  it("le serveur range les voix prêtes de la même façon, sans montrer leurs consignes de fabrication", () => {
    expect(S).toContain("map(({creation, creation_eleven, ...x}) => x)");
    expect(S).toContain("for (const f of fs.readdirSync(V)) if (f.startsWith('reference')) fs.rmSync(path.join(V, f), {force: true});");
    expect(S).toContain("const reglages = avant.regle_le ? avant.reglages : x.reglages;");
  });
});

describe("l'installation de la voix qui joue le texte", () => {
  it("seulement sur un ordinateur d'au moins 8 Go de mémoire ; ailleurs, elle est dite impossible et Qwen continue", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "clap-295-"));
    const r = json(py(PREPARER(d) + `
V.carte_nvidia = lambda: None
res = {}
for ram in (4, 7.7, 16):
    V.memoire_vive_go = lambda ram=ram: ram
    res[str(ram)] = V.materiel()['cosy_possible']
V.memoire_vive_go = lambda: 6
try: V.installer_cosy()
except SystemExit as e: res['code'] = e.code
res['etat'] = json.loads((D / 'voix-libre.json').read_text())['cosy']
print(json.dumps(res))`));
    expect([r["4"], r["7.7"], r["16"]]).toEqual([false, true, true]);
    expect(r.code).toBe(2);
    expect(r.etat).toMatchObject({ etat: "impossible", pid: null });
    expect(r.etat.erreur).toMatch(/il en faut 8 .*Ta voix gratuite continue comme avant/);
    fs.rmSync(d, { recursive: true, force: true });
  });
  it("le modèle est téléchargé à une version fixée, sans les fichiers qui ne servent pas à lire, dans son propre Python", () => {
    expect(V).toContain("COSY_MODELE, COSY_REVISION = 'FunAudioLLM/Fun-CosyVoice3-0.5B-2512', '29e01c4e8d000f4bcd70751be16fa94bf3d85a18'");
    expect(V).not.toMatch(/COSY_FICHIERS = \[[^\]]*safetensors/);
    expect(V).toContain("PY_COSY = RACINE / 'systeme' / 'python-cosy'");
    const inst = V.slice(V.indexOf("def installer_cosy():"), V.indexOf("class CosyErreur"));
    expect(inst).toContain("if libre < besoin: raise RuntimeError");
    expect(inst.indexOf("v = essai_cosy(chemin)")).toBeGreaterThan(inst.indexOf("chemin = _telecharger_cosy()"));
    expect(V.slice(V.indexOf("def _telecharger_cosy():"), V.indexOf("def retirer_ancien_cerveau"))).toContain("snapshot_download");
    expect(V).toContain("systeme.tour('voix', 'essai de la voix qui joue le texte')");
  });
  it("le serveur l'installe tout seul une fois la voix gratuite prête, une seule fois par démarrage si elle échoue ; rien ne l'attend", () => {
    expect(S).toContain("installVoix = null; lireMaterielVoix().then(() => installerCosy()); });");
    expect(S).toContain("else installerCosy(); }), 4000);");
    expect(S).toContain("if (x.etat === 'erreur' && !forcer && cosyEssaye) return;");
    // 3.10 : une installation de voix ne bloque plus la mise à jour (coupée, puis reprise : tests/clap-310)
    const att = S.slice(S.indexOf("function voixEnChangement()"), S.indexOf("function attendVoixGratuite"));
    expect(att).not.toMatch(/installCosy|cosy/);
  });
  it("la page montre son avancement et, en cas d'échec, un bouton pour reprendre ; une ligne de l'aide nomme le logiciel", () => {
    expect(P).toContain("Ta voix gratuite apprend à jouer le texte…");
    expect(P).toContain('data-a="installerCosy"');
    expect(P).toContain("Voix gratuite : CosyVoice 3 lit tes vidéos et joue le ton, Qwen3-TTS crée les voix");
    expect(P).not.toMatch(/elle chuchote, crie, rit/);
  });
  it("le code de CosyVoice est livré avec ses licences, et ce qui se refait sur chaque ordinateur ne part pas dans les paquets", () => {
    expect(fs.existsSync(path.join(KIT, "outils/cosy/LICENCE-CosyVoice.txt"))).toBe(true);
    expect(fs.existsSync(path.join(KIT, "outils/cosy/LICENCE-Matcha-TTS.txt"))).toBe(true);
    expect(lire("outils/cosy/LICENCE-CosyVoice.txt")).toMatch(/Apache License/);
    expect(lire("emballer.sh")).toContain("'voix-gratuites/*/*-cosy.pt', 'voix-gratuites/*/reference-h*.wav'");
    expect(lire(".gitignore")).toContain("voix-gratuites/*/*-cosy.pt");
  });
});
