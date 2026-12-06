// Clap 2.85 : la voix gratuite (VoxCPM2) se charge morceau par morceau sur le processeur. Avant, elle prenait 10,2 Go de mémoire
// au plus fort, et un ordinateur de 8 Go s'arrêtait sur « not enough memory » ; maintenant 5,6 Go, pour le même son (mesuré le
// 5 décembre 2026 sur le vrai modèle : échantillons identiques). Le manque de mémoire est dit en français clair.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");

describe("la voix gratuite tient dans 8 Go", () => {
  const v = lire("outils/voix_libre.py");
  it("sur le processeur, le chargement léger passe avant le chargement d'origine", () => {
    expect(v).toMatch(/def chargement_leger\(\):/);
    expect(v).toMatch(/torch\.set_default_dtype\(lm\)/);
    expect(v).toMatch(/safe_open\(os\.path\.join\(path, 'model\.safetensors'\)/);
    expect(v).toMatch(/if appareil == 'cpu':\n\s+try: chargement_petite_memoire\(\) if petite else chargement_leger\(\)\n\s+except Exception: pass\n\s+try: precision\(grande\)\n\s+except Exception: grande = False\n\s+try: _modele = VoxCPM\(/);
    // en cas de souci autre que la mémoire, la façon d'origine reprend la main
    expect(v).toMatch(/return origine\.__func__\(cls, path/);
  });
  it("le manque de mémoire est reconnu et dit clairement", () => {
    const re = /not enough memory|DefaultCPUAllocator|out of memory|MemoryError|Unable to allocate|bad_alloc/i;
    expect(v).toContain("MANQUE_MEMOIRE = re.compile(r'" + re.source + "', re.I)");
    expect(re.test("[enforce fail at alloc_cpu.cpp:117] data. DefaultCPUAllocator: not enough memory: you tried to allocate 50331648 bytes.")).toBe(true);
    expect(v).toMatch(/msg = \(MSG_MEMOIRE if MANQUE_MEMOIRE\.search\(d\)/);
    expect(v).toMatch(/Ton ordinateur n’a plus assez de mémoire libre pour la voix gratuite/);
  });
  it("le rapport au support dit la mémoire de l'ordinateur", () => {
    expect(lire("app/serveur.mjs")).toContain("(v.ram_go ? ', ' + v.ram_go + ' Go de mémoire' : '')");
  });
});

// Clap 2.86 : le mode « petite mémoire », seulement pour les ordinateurs qui en manquent. Le modèle naît vide et ses poids sont
// lus directement dans le fichier (déjà en bf16) : 1,2 Go de mémoire propre au plus fort au lieu de 5,6 Go (mesuré le 5 décembre
// 2026 sur le vrai modèle), mêmes poids.
describe("le mode petite mémoire", () => {
  const v = lire("outils/voix_libre.py");
  const choix = (env: Record<string, string>, total: string, libre: string) => {
    const script = `
import sys, importlib.util
sys.path.insert(0, sys.argv[1])
spec = importlib.util.spec_from_file_location('vl', sys.argv[1] + '/voix_libre.py'); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
t, l = sys.argv[2], sys.argv[3]
m.memoire_go = lambda: (None if t == 'x' else float(t), None if l == 'x' else float(l))
print(m.petite_memoire_voulue())
`;
    const e: Record<string, string | undefined> = { ...process.env, ...env };
    if (!("CLAP_VOIX_PETITE_MEMOIRE" in env)) delete e.CLAP_VOIX_PETITE_MEMOIRE;
    return execFileSync("python3", ["-c", script, path.join(KIT, "outils"), total, libre], { encoding: "utf8", env: e as NodeJS.ProcessEnv }).trim();
  };
  it("ne s'allume que sur un ordinateur qui manque de mémoire", () => {
    expect(choix({}, "8", "5")).toBe("True");
    expect(choix({}, "16", "4")).toBe("True");
    expect(choix({}, "32", "20")).toBe("False");
    expect(choix({}, "16", "x")).toBe("False");
    expect(choix({}, "x", "x")).toBe("False");
    expect(choix({ CLAP_VOIX_PETITE_MEMOIRE: "1" }, "32", "20")).toBe("True");
    expect(choix({ CLAP_VOIX_PETITE_MEMOIRE: "0" }, "8", "2")).toBe("False");
  });
  it("lit les poids dans le fichier sans les recopier, et vérifie qu'aucun ne manque", () => {
    expect(v).toMatch(/def chargement_petite_memoire\(\):/);
    expect(v).toContain("with torch.device('meta'):");
    expect(v).toContain("np.memmap(f, dtype=np.uint8, mode='r')");
    expect(v).toContain("model.load_state_dict(poids, strict=False, assign=True)");
    expect(v).toContain("if vides: raise RuntimeError");
  });
  it("un ordinateur de 8 Go (qui en affiche 7,4) n'est plus refusé ; en dessous de 3,5 Go, si", () => {
    const script = `
import sys, importlib.util, json
sys.path.insert(0, sys.argv[1])
spec = importlib.util.spec_from_file_location('vl', sys.argv[1] + '/voix_libre.py'); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
m.carte_nvidia = lambda: None
r = {}
for ram in (7.4, 5.8, 3.2, 16):
    m.memoire_vive_go = lambda ram=ram: ram
    M = m.materiel(); r[str(ram)] = [M['impossible'], 'petite mémoire' in M['estimation']]
print(json.dumps(r))
`;
    const r = JSON.parse(execFileSync("python3", ["-c", script, path.join(KIT, "outils")], { encoding: "utf8" }));
    expect(r["7.4"]).toEqual([null, true]);
    expect(r["5.8"]).toEqual([null, true]);
    expect(r["3.2"][0]).toContain("il en faut au moins 4");
    expect(r["16"]).toEqual([null, false]);
  });
  it("prend le relais quand la mémoire manque avec le chargement habituel", () => {
    expect(v).toMatch(/if appareil != 'cpu' or not MANQUE_MEMOIRE\.search[\s\S]{0,1200}if petite: raise\n\s+chargement_petite_memoire\(\); petite = True/);   // 2.89 : après la grande précision
    expect(v).toContain("même en mode petite mémoire");
  });
});
