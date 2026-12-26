// Clap 3.21 (12 décembre 2026, « les voix sont trop lente, les gens ne regarde pas quand ca manque de rythme », puis, à l'écoute
// des versions « milieu », « on est bien la », et « ca c'est le debit de base mais le client doit pouvoir chosir si il veux plus
// lent ou pas ») : chaque voix est mesurée puis réglée sur le rythme de la chaîne (outils/rythme.py) ; le client choisit
// Rythmée (de base), Un peu plus posée ou Posée dans Coulisses.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");
const py = (code: string) =>
  spawnSync("python3", ["-c", `import sys, json; sys.path.insert(0, ${JSON.stringify(path.join(KIT, "outils"))})\n${code}`],
    { encoding: "utf8", env: { ...process.env, CLAP_SERVEUR_PID: "", CLAP_SANS_MODAL: "1" }, timeout: 120000 });
const json = (r: ReturnType<typeof py>) => {
  if (r.status !== 0) throw new Error(r.stderr || r.stdout);
  return JSON.parse(r.stdout.trim().split("\n").pop() as string);
};

describe("le calcul de la vitesse", () => {
  it("retrouve les deux voix validées à l'écoute, ralentit peu une voix vive et n'accélère jamais trop", () => {
    const r = json(py(`import rythme as R
print(json.dumps([R.facteur(17.13, 'vif'), R.facteur(21.09, 'vif'), R.facteur(10, 'vif'), R.facteur(21.09, 'lent'),
  R.facteur(16.04, 'pose'), R.facteur(None, 'vif'), R.facteur(19, 'nimporte'), R.ecrit('vif'), R.ecrit('pose'), R.ecrit('lent')]))`));
    expect(r[0]).toBeCloseTo(1.109, 3);   // le conteur : 34,5 s, comme la version validée (34,7 s)
    expect(r[1]).toBe(0.93);              // la pétillante : ralentie de 7 % au plus (33,6 s, comme la version validée)
    expect(r[2]).toBe(1.3);               // jamais plus de 1,3 fois plus vite
    expect(r[3]).toBe(0.85);              // posée : jamais plus lente que 0,85
    expect(r[4]).toBeCloseTo(1.06, 2);
    expect(r[5]).toBe(1);
    expect(r[6]).toBe(1);                 // un rythme inconnu vaut le rythme de base
    expect(r.slice(7)).toEqual([18, 16, 14]);
  });

  it("prend le rythme de la vidéo, sinon celui de la chaîne, sinon le rythme de base", () => {
    const t = fs.mkdtempSync(path.join(os.tmpdir(), "clap-rythme-"));
    const v = path.join(t, "videos", "x"); fs.mkdirSync(v, { recursive: true });
    const lu = () => json(py(`import rythme as R\nprint(json.dumps(R.de_video(${JSON.stringify(v)})))`));
    expect(lu()).toBe("vif");
    fs.writeFileSync(path.join(t, "etat.json"), JSON.stringify({ rythme_voix: "pose" }));
    expect(lu()).toBe("pose");
    fs.writeFileSync(path.join(v, "reglages.json"), JSON.stringify({ voix: { id: "q-a" }, rythme_voix: "lent" }));
    expect(lu()).toBe("lent");
    fs.writeFileSync(path.join(v, "reglages.json"), JSON.stringify({ voix: { id: "q-a" } }));
    expect(lu()).toBe("pose");
    fs.writeFileSync(path.join(t, "etat.json"), JSON.stringify({ rythme_voix: "turbo" }));
    expect(lu()).toBe("vif");
    fs.rmSync(t, { recursive: true, force: true });
  });
});

describe("prepare.py règle la voix", () => {
  // une fausse voix : 12 mots de 0,5 s séparés de 0,1 s, avec 0,9 s de blanc toutes les 3 mots
  const fabriquer = (dossier: string) => py(`import numpy as np, wave, pathlib
d = pathlib.Path(${JSON.stringify(dossier)}); sr = 44100; x = []; mots = []; t = 0.0
rng = np.random.default_rng(1)
for i in range(12):
    x.append((rng.standard_normal(int(sr * 0.5)) * 3000).astype(np.int16)); mots.append({'w': f'mot{i}', 's': round(t, 3), 'e': round(t + 0.5, 3)}); t += 0.5
    g = 0.9 if i % 3 == 2 else 0.1; x.append(np.zeros(int(sr * g), dtype=np.int16)); t += g
y = np.concatenate(x)
with wave.open(str(d / 'voix.wav'), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(y.tobytes())
(d / 'mots.json').write_text(json.dumps(mots)); (d / 'texte.txt').write_text(' '.join(m['w'] for m in mots))
print('{}')`);
  const vitesse = (dossier: string, args: string[] = []) =>
    json(py(`import prepare, pathlib\nK, R = prepare.vitesse(pathlib.Path(${JSON.stringify(dossier)}), ${JSON.stringify(args)})\nprint(json.dumps(R))`));

  it("mesure, accélère, garde la vitesse pour une voix retouchée, et suit le choix du client", () => {
    const t = fs.mkdtempSync(path.join(os.tmpdir(), "clap-prepare-"));
    const v = path.join(t, "videos", "x"); fs.mkdirSync(v, { recursive: true });
    json(fabriquer(v));
    const a = vitesse(v);
    expect(a.rythme).toBe("vif"); expect(a.source).toBe("mesuree");
    expect(a.debit_brut).toBeGreaterThan(5); expect(a.debit_brut).toBeLessThan(15);
    expect(a.K).toBe(1.3);                             // voix très lente : accélérée au plus de 1,3
    expect(fs.existsSync(path.join(v, "vitesse_voix.json"))).toBe(true);
    const m = JSON.parse(fs.readFileSync(path.join(v, "minutage.json"), "utf8"));
    expect(m.mots[m.mots.length - 1].e).toBeLessThan(10 / 1.3);   // les temps sont ceux de la voix accélérée
    expect(vitesse(v).source).toBe("gardee");          // même voix : même vitesse (la suite reste calée à l'image)
    fs.writeFileSync(path.join(t, "etat.json"), JSON.stringify({ rythme_voix: "lent" }));
    const b = vitesse(v);
    expect(b.rythme).toBe("lent"); expect(b.source).toBe("mesuree"); expect(b.garde).toBe(0.4);
    expect(b.K).toBeLessThanOrEqual(a.K);
    expect(vitesse(v, ["--vitesse", "1.1"])).toMatchObject({ K: 1.1, source: "demandee" });
    fs.rmSync(t, { recursive: true, force: true });
  });

  it("n'a plus la vitesse fixe d'avant", () => {
    const p = lire("outils/prepare.py");
    expect(p).not.toContain("K = min(K, 1.12)");
    expect(p).toContain("K, R = vitesse(d, args)");
    expect(lire("outils/ecriture.py")).toContain("RY.ecrit(RY.de_video(d))");
  });
});

/** la vraie route des préférences du serveur, jouée sur un état d'essai */
const preference = async (cle: string, valeur: unknown, etat: any = {}) => { const s = lire("app/serveur.mjs"), i = s.indexOf("async 'POST /api/preference'(req, res) {"), rep: any = {}; await new Function("corpsJson", "envoyer", "modifier", "compteDe", "OPTIONS_PERSO", `return {${s.slice(i, s.indexOf("\n\t},", i) + 3)}}['POST /api/preference'];`)(async (x: any) => x, (x: any, code: number) => { x.code = code; }, (_: string, f: (e: any) => void) => f(etat), () => "c", {})({ compte: "c", cle, valeur }, rep); return { code: rep.code, etat }; };
describe("le choix du client", () => {
  it("la page propose les trois rythmes, Rythmée par défaut, et le serveur n'accepte que ceux-là", async () => {
    const P = lire("app/page.html");
    expect(P).toContain("<h2>Le rythme de la voix</h2>");
    for (const x of ['data-cle="rythme_voix" data-v="null"', 'data-cle="rythme_voix" data-v="pose"', 'data-cle="rythme_voix" data-v="lent"'])
      expect(P).toContain(x);
    expect(P).toContain("<span>Rythmée</span>"); expect(P).toContain("<span>Un peu plus posée</span>"); expect(P).toContain("<span>Posée</span>");
    for (const v of ["pose", "lent"]) expect(await preference("rythme_voix", v)).toEqual({ code: 200, etat: { rythme_voix: v } });
    expect(await preference("rythme_voix", null, { rythme_voix: "lent" })).toEqual({ code: 200, etat: {} }); expect(await preference("rythme_voix", "turbo", { rythme_voix: "lent" })).toEqual({ code: 400, etat: { rythme_voix: "lent" } });
    expect(lire("CLAUDE.md")).toContain("`rythme_voix`");
  });
});
