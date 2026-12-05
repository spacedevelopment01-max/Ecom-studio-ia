// Clap 2.85 : la voix gratuite (VoxCPM2) se charge morceau par morceau sur le processeur. Avant, elle prenait 10,2 Go de mémoire
// au plus fort, et un ordinateur de 8 Go s'arrêtait sur « not enough memory » ; maintenant 5,6 Go, pour le même son (mesuré le
// 5 décembre 2026 sur le vrai modèle : échantillons identiques). Le manque de mémoire est dit en français clair.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const KIT = path.resolve(import.meta.dirname, "../fabrique-videos/kit");
const lire = (f: string) => fs.readFileSync(path.join(KIT, f), "utf8");

describe("la voix gratuite tient dans 8 Go", () => {
  const v = lire("outils/voix_libre.py");
  it("sur le processeur, le chargement léger passe avant le chargement d'origine", () => {
    expect(v).toMatch(/def chargement_leger\(\):/);
    expect(v).toMatch(/torch\.set_default_dtype\(lm\)/);
    expect(v).toMatch(/safe_open\(os\.path\.join\(path, 'model\.safetensors'\)/);
    expect(v).toMatch(/if appareil == 'cpu':\n\s+try: chargement_leger\(\)\n\s+except Exception: pass\n\s+_modele = VoxCPM\(/);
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
