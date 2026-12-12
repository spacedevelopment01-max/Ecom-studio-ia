// Clap 3.21 (audit de ChatGPT) : « Rejouer la première phrase » (voix gratuite seulement, recollée dans le vrai silence qui la
// suit, à la même force et à la même durée, la suite jamais décalée) et le petit corpus pour comparer les voix (les mêmes
// phrases, mesurées toujours pareil). Rien de payant.
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const KIT = join(__dirname, "..", "fabrique-videos", "kit");
const PY = (code: string) => execFileSync("python3", ["-c", "import sys, json, tempfile, pathlib; sys.path.insert(0, 'outils')\n" + code], { cwd: KIT, encoding: "utf8" }).trim();
const lire = (f: string) => readFileSync(join(KIT, f), "utf8");

describe("Clap 3.21 : rejouer la première phrase", () => {
  it("la coupe se fait dans le vrai silence posé entre deux morceaux, jamais dans une respiration", () => {
    const out = PY(`import numpy as np, rejouer_phrase as R
sr = 1000; bruit = lambda n: (np.random.default_rng(1).standard_normal(n) * 0.05).astype('float32')
w = np.concatenate([bruit(1500), np.full(200, 0.002, 'float32'), bruit(800), np.zeros(450, 'float32'), bruit(1000)])
print(R.silences(w, sr))`);
    // le blanc « respiré » (0,002, au-dessus du seuil) n'est pas un silence ; les zéros de 0,45 s en sont un
    expect(out).toBe("[(2500, 2950)]");
  });
  it("la force se mesure sur la parole seulement : le silence ne la fait pas baisser", () => {
    const out = PY(`import numpy as np, rejouer_phrase as R
sr = 1000; x = np.full(1000, 0.2, 'float32')
print(round(R.energie(x, sr), 3), round(R.energie(np.concatenate([x, np.zeros(3000, 'float32')]), sr), 3))`);
    expect(out).toBe("0.2 0.2");
  });
  it("seule une voix gratuite se rejoue, jamais une voix ElevenLabs (payante) ni une conversation à plusieurs voix", () => {
    const out = PY(`import rejouer_phrase as R
d = pathlib.Path(tempfile.mkdtemp())
print(R.possible(d)[0])
(d / 'voix.mp3').write_bytes(b'x'); (d / 'texte_joue.txt').write_text('Une phrase. Une autre.')
print(R.possible(d)[0])   # pas de voix_libre.json : voix ElevenLabs
(d / 'voix_libre.json').write_text(json.dumps({'moteur': 'qwen', 'lecteur': 'cosy'}))
print(R.possible(d)[0])
(d / 'dialogue.json').write_text('[]'); print(R.possible(d)[0])`);
    expect(out.split("\n")).toEqual(["False", "False", "True", "False"]);
  });
  it("les débuts de phrase se relisent dans phrases.txt pour vérifier que rien n'a bougé", () => {
    const out = PY(`import rejouer_phrase as R
d = pathlib.Path(tempfile.mkdtemp())
(d / 'phrases.txt').write_text('  0.00-  2.64 Première.\\n  2.93-  3.36 Pourtant,\\n 12.10- 14.00 Fin.\\n')
print(R.debuts_phrases(d))`);
    expect(out).toBe("[0.0, 2.93, 12.1]");
  });
  it("la suite à vérifier commence à la ligne qui suit la phrase rejouée, comptée en mots (jamais d'après les temps de la voix brute)", () => {
    const out = PY(`import rejouer_phrase as R
d = pathlib.Path(tempfile.mkdtemp())
(d / 'phrases.txt').write_text('  0.00-  1.20 Le chat dort,\\n  1.20-  2.64 sous la table.\\n  2.93-  3.36 Pourtant,\\n  3.80-  5.00 Il pleut.\\n')
m = R.mots_phrases(d); print(m)
print(R.premiere_ligne_apres(m, '[softly] Le chat dort, sous la table.'))
print(R.premiere_ligne_apres(m, 'Le chat dort, sous la table. Pourtant, il pleut.'))`);
    expect(out.split("\n")).toEqual(["[3, 3, 1, 2]", "2", "None"]);
  });
  it("garde-fous écrits dans l'outil : même durée (8 % au plus), même force, suite décalée de 0,1 s au plus sinon retour arrière", () => {
    const t = lire("outils/rejouer_phrase.py");
    expect(t).toContain("ECART_MAXI = 0.10");
    expect(t).toContain("ETIREMENT_MAXI = 0.08");
    expect(t).toContain("shutil.copyfile(garde, d / 'voix.mp3')");   // la voix d'avant revient si la suite a bougé
    expect(t).toContain("SAUVE = 'voix-avant-rejeu.mp3'");
  });
  it("chaque prise part d'une graine neuve : sans elle, la voix qui joue le texte refaisait exactement la même prise", () => {
    expect(lire("outils/rejouer_phrase.py")).toContain("graine=random.randrange(1, 2**30)");
    expect(lire("outils/voix_cosy.py")).toContain("if graine is not None: torch.manual_seed(int(graine))");
    expect(lire("outils/voix_libre.py")).toContain("{'graine': self.graine + self.n} if self.graine is not None else {}");
    // le même lecteur que toute la voix, jamais l'autre en secours : la couture s'entendrait
    expect(lire("outils/rejouer_phrase.py")).toContain("{'modal': 'cosy'}.get(info.get('lecteur'), info.get('lecteur'))");
  });
  it("la salle de montage propose le bouton seulement pour une voix gratuite, et le serveur ne passe jamais par une voix payante", () => {
    const s = lire("app/serveur.mjs"), p = lire("app/page.html");
    expect(s).toContain("'POST /api/rejouer-phrase'");
    expect(s).toMatch(/info\.moteur !== 'qwen'/);
    expect(p).toContain("Rejouer la première phrase · gratuit");
    expect(p).toContain("Remettre la voix d’avant");
  });
});

describe("Clap 3.21 : le petit corpus pour comparer les voix", () => {
  it("dix phrases fixes, chacune avec l'épreuve qu'elle met à l'essai, des identifiants uniques", () => {
    const c = JSON.parse(lire("voix-gratuites/corpus.json"));
    expect(c.phrases.length).toBe(10);
    expect(new Set(c.phrases.map((p: { id: string }) => p.id)).size).toBe(10);
    for (const p of c.phrases) { expect(p.texte.length).toBeGreaterThan(3); expect(p.epreuve.length).toBeGreaterThan(10); }
  });
  it("les moyennes comptent les prises sous 0,88 et le genre reconnu, sans mélanger vrai/faux et nombres", () => {
    const out = PY(`import corpus_voix as C
L = [{'note': 0.95, 'vitesse': 15, 'langue': 0.99, 'genre_ok': True, 'blanc_debut': 0.1, 'calcul_s': 4},
     {'note': 0.71, 'vitesse': 17, 'langue': 0.97, 'genre_ok': None, 'blanc_debut': 0.3, 'calcul_s': 6}]
print(json.dumps(C.moyennes(L), sort_keys=True))`);
    expect(JSON.parse(out)).toEqual({ note: 0.83, vitesse: 16, langue: 0.98, genre_ok: "1/1", blanc_debut: 0.2, calcul_s: 5, sous_088: 1 });
  });
});
